'use strict';

const fs = require('./physical-fs');
const fsp = fs.promises;
const path = require('node:path');
const { Readable, Writable, Transform } = require('node:stream');
const { pipeline } = require('node:stream/promises');
const { crc32 } = require('node:zlib');
const { ZipWriter, ZipReader, Reader } = require('@zip.js/zip.js');
const { assertLocalPath } = require('./offline-policy');
const { readStableBytesAsync } = require('./bounded-file-read');
const { entryPath, inspectArchive, within, reserveName, zipNameKey } = require('./zip-update');

// Only local creation may use ZIP64. Never relax inbound archive or comparison limits.
const GiB = 2 ** 30;
const creationLimits = Object.freeze({ file: 8 * GiB, total: 20 * GiB, archive: 21 * GiB, entries: 100000 });
function creationService(service) {
  return { limits: creationLimits, check: () => service.check(), now: () => service.now(),
    emit: (...args) => service.emit(...args) };
}
function checkSize(size, total, name, limits) {
  const single = size > limits.file;
  if (!single && total <= limits.total) return;
  const format = bytes => (bytes / 2 ** 20).toFixed(2) + ' MiB';
  throw Error((single ? '單一來源檔案' : '來源檔案合計') + '超過上限（' +
    format(single ? size : total) + '，上限 ' + format(single ? limits.file : limits.total) + '） · ' + name);
}
const profileLimit = 50;
const windows = process.platform === 'win32';
const diskKey = value => windows ? value.toLowerCase() : value;
const escapeRegex = value => value.replace(/[.*+?$^{}()|[\]\\]/g, '\\$&');

function rules(value) {
  if (typeof value !== 'string' || value.length > 12000) throw Error('打包規則格式無效或過長');
  const lines = [...new Set(value.split(/\r?\n/).map(line => line.trim()).filter(Boolean))];
  if (lines.length > 100) throw Error('包含與排除規則各最多 100 條');
  return lines.map(line => {
    const relative = line.replaceAll('\\', '/').replace(/^\.\//, '').replace(/\/$/, '');
    if (!relative || relative.length > 1000 || relative.split('/').some(part => !part || part === '.' || part === '..') ||
        /[:<>"|\x00-\x1f\x7f]/.test(relative)) throw Error('請使用來源資料夾內的相對路徑：' + line);
    const wildcard = relative.search(/[*?]/);
    const prefix = wildcard < 0 ? relative : relative.slice(0, wildcard).split('/').slice(0, -1).join('/');
    const segments = relative.split('/');
    const pattern = wildcard < 0 ? null : new RegExp('^' + segments.map((segment, index) => {
      if (segment === '**') return index === segments.length - 1 ? '.*' : '(?:[^/]+/)*';
      const part = segment.split(/(\*+|\?)/).map(value =>
        value.startsWith('*') ? '[^/]*' : value === '?' ? '[^/]' : escapeRegex(value)).join('');
      return part + (index === segments.length - 1 ? '' : '/');
    }).join('') + '$', windows ? 'i' : '');
    return { line, prefix: diskKey(prefix), literal: !pattern, matches: name =>
      pattern ? pattern.test(name) : diskKey(name) === diskKey(relative) };
  });
}

function settings(value) {
  const { source, target, include, exclude, filename, timestamp } = value || {};
  assertLocalPath(source);
  assertLocalPath(target);
  const includes = rules(include);
  rules(exclude);
  if (!includes.length) throw Error('請勾選檔案／資料夾或輸入至少一條包含規則');
  const stem = typeof filename === 'string' ? filename.trim().replace(/\.zip$/i, '') : '';
  if (!stem || stem.length > 120 || /[. ]$/.test(stem) || entryPath(stem).includes('/')) {
    throw Error('請輸入有效的 ZIP 檔名（最多 120 字，無需輸入副檔名）');
  }
  return { source: path.resolve(source), target: path.resolve(target), include: include.trim(), exclude: exclude.trim(),
    filename: stem + '.zip', timestamp: timestamp === true };
}

function folder(value, protectedRoot) {
  const absolute = path.resolve(assertLocalPath(value));
  if (within(protectedRoot, absolute)) throw Error('請選擇應用程式資料以外的位置');
  if (!fs.lstatSync(absolute).isDirectory()) throw Error('請選擇資料夾');
  return absolute;
}

async function sourceItems(value, protectedRoot) {
  const entries = await fsp.readdir(folder(value, protectedRoot), { withFileTypes: true });
  const items = entries.filter(entry => entry.isDirectory() || entry.isFile())
    .sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant', { numeric: true }));
  return { items: items.slice(0, 200).map(entry => ({ name: entry.name, directory: entry.isDirectory() })),
    total: items.length };
}

function outputBase(config, now) {
  if (!config.timestamp) return config.filename;
  const time = new Date(now);
  const pad = value => String(value).padStart(2, '0');
  const stamp = [time.getFullYear(), pad(time.getMonth() + 1), pad(time.getDate())].join('') + '-' +
    [time.getHours(), time.getMinutes(), time.getSeconds()].map(pad).join('');
  return config.filename.slice(0, -4) + '_' + stamp + '.zip';
}

const identity = stat => [stat.dev, stat.ino, stat.size, stat.mtimeNs, stat.ctimeNs].join(':');
const reservedNames = async target => new Set((await fsp.readdir(target)).map(zipNameKey));

async function scan(value, protectedRoot, service) {
  const config = settings(value);
  const source = folder(config.source, protectedRoot);
  const base = folder(config.target, protectedRoot);
  let target = base, pending = false;
  if (value.batchSubfolder != null) {
    const leaf = value.batchSubfolder;
    if (entryPath(leaf) !== leaf || leaf.includes('/') || leaf.length > 120) throw Error('工作名稱不是有效的子資料夾名稱');
    target = path.join(base, leaf);
    assertLocalPath(target);
    if (within(protectedRoot, target) || diskKey(target) === diskKey(source)) throw Error('輸出子資料夾與來源或應用程式資料衝突');
    try { folder(target, protectedRoot); } catch (e) { if (e.code !== 'ENOENT') throw e; pending = true; }
  }
  const include = rules(config.include);
  const exclude = rules(config.exclude);
  const seen = new Set();
  const files = [];
  const excluded = [];
  const prior = new Set((value.batchOutputs || []).map(file => diskKey(path.resolve(file))));
  const outputFamily = new RegExp('^' + escapeRegex(config.filename.slice(0, -4)) +
    '(?:_\\d{8}-\\d{6})?(?: \\(\\d+\\))?\\.zip$', 'i');
  const nestedTarget = diskKey(source) !== diskKey(target) && within(source, target);
  let totalSize = 0;
  let excludedCount = 0;

  function skip(name, reason) {
    excludedCount++;
    if (excluded.length < service.limits.entries) excluded.push({ name, reason });
  }

  async function walk(directory, relative = '', inherited = false) {
    assertLocalPath(directory);
    const names = (await fsp.readdir(directory)).sort();
    for (const name of names) {
      service.check();
      const archivePath = relative ? relative + '/' + name : name;
      const key = diskKey(archivePath);
      const matched = include.filter(rule => rule.matches(archivePath));
      const selected = inherited || matched.length > 0;
      const relevant = include.filter(rule => !rule.prefix || rule.prefix.startsWith(key + '/') ||
        !rule.literal && (rule.prefix === key || key.startsWith(rule.prefix + '/')));
      if (!selected && !relevant.length) continue;
      for (const rule of matched) seen.add(rule);
      const absolute = path.join(directory, name);
      const excludedRule = exclude.find(rule => rule.matches(archivePath));
      const output = /^\.bfs-create-zip-/.test(name) ||
        diskKey(directory) === diskKey(target) && outputFamily.test(name);
      const reason = excludedRule ? '符合排除規則 ' + excludedRule.line :
        prior.has(diskKey(absolute)) ? '本批次已建立的 ZIP' :
        within(protectedRoot, absolute) ? '應用程式資料' :
        nestedTarget && diskKey(absolute) === diskKey(target) ? 'ZIP 輸出資料夾' :
        output ? '此設定的 ZIP 輸出' : '';
      if (reason) {
        for (const rule of relevant) if (rule.literal) seen.add(rule);
        skip(archivePath, reason);
        continue;
      }
      const stat = await fsp.lstat(absolute, { bigint: true });
      if (stat.isDirectory()) {
        await walk(absolute, archivePath, selected);
      } else if (!stat.isFile()) {
        skip(archivePath, '連結或特殊檔案');
      } else if (selected) {
        if (entryPath(archivePath) !== archivePath) throw Error('ZIP 路徑無法保留：' + archivePath);
        if (files.length >= service.limits.entries) throw Error('打包檔案超過 ' + service.limits.entries + ' 個');
        const size = Number(stat.size);
        totalSize += size;
        checkSize(size, totalSize, archivePath, service.limits);
        files.push({ name: archivePath, absolute, size, stat: identity(stat) });
      }
    }
  }

  await walk(source);
  const missingRules = include.filter(rule => !seen.has(rule)).map(rule => ({ rule: rule.line, required: rule.literal }));
  const basename = outputBase(config, service.now());
  return { target, pending, files, excluded, excludedCount, missingRules, totalSize, basename };
}

async function preview(value, protectedRoot, original) {
  const service = creationService(original);
  const plan = await scan(value, protectedRoot, service);
  service.check();
  const filename = reserveName(plan.pending ? new Set() : await reservedNames(plan.target), plan.basename, false);
  return { files: plan.files.map(({ name, size }) => ({ name, size })), excluded: plan.excluded,
    excludedCount: plan.excludedCount, missing: plan.missingRules, totalSize: plan.totalSize,
    filename, renamed: filename !== plan.basename };
}

async function addFile(writer, file, service) {
  assertLocalPath(file.absolute);
  const handle = await fsp.open(file.absolute, 'r');
  let crc = 0;
  const digest = file.hash ? require('node:crypto').createHash('sha256') : null;
  let length = 0;
  try {
    const initial = await handle.stat({ bigint: true });
    if (!initial.isFile() || identity(initial) !== file.stat) throw Error('來源檔案已變更：' + file.name);
    async function* chunks() {
      for await (const chunk of handle.createReadStream({ autoClose: false })) {
        service.check();
        length += chunk.length;
        if (length > file.size) throw Error('來源檔案在打包期間變更：' + file.name);
        digest?.update(chunk);
        crc = crc32(chunk, crc);
        yield chunk;
      }
    }
    const input = Readable.toWeb(Readable.from(chunks(), { objectMode: false }), {
      strategy: { highWaterMark: 64 * 1024, size: chunk => chunk.byteLength }
    });
    await writer.add(file.name, input, {
      lastModDate: new Date(Number(initial.mtimeMs)), level: 5
    });
    if ((digest && digest.digest('hex') !== file.hash) || length !== file.size || identity(await fsp.lstat(file.absolute, { bigint: true })) !== file.stat) {
      throw Error('來源檔案在打包期間變更：' + file.name);
    }
    assertLocalPath(file.absolute);
    return crc;
  } finally {
    await handle.close();
  }
}

// Read only the central directory of our own large outputs, with bounded positional reads.
async function verifyLarge(temp, size, plan, crc, service) {
  const handle = await fsp.open(temp, 'r');
  class LocalReader extends Reader {
    async readUint8Array(offset, length) {
      service.check();
      if (offset < 0 || length < 0 || offset + length > size) throw Error('ZIP 目錄範圍無效');
      const result = Buffer.alloc(length);
      for (let pos = 0; pos < length;) {
        const {bytesRead} = await handle.read(result, pos, length - pos, offset + pos);
        if (!bytesRead) throw Error('ZIP 目錄不完整');
        pos += bytesRead;
      }
      return new Uint8Array(result.buffer, result.byteOffset, length);
    }
  }
  try {
    const before = await handle.stat({bigint:true});
    if (Number(before.size) !== size) throw Error('ZIP 大小已變更');
    const input = new LocalReader();
    input.size = size;
    const reader = new ZipReader(input, {useWebWorkers:false});
    const remaining = new Map(plan.files.map(f => [f.name, f.size]));
    try {
      for await (const entry of reader.getEntriesGenerator()) {
        service.check();
        if (entry.directory || remaining.get(entry.filename) !== entry.uncompressedSize ||
            crc.get(entry.filename) !== entry.signature) throw Error('ZIP 檔案清單或 CRC 校驗不一致');
        remaining.delete(entry.filename);
      }
    } finally { await reader.close(); }
    if (remaining.size || identity(before) !== identity(await fsp.lstat(temp,{bigint:true}))) throw Error('ZIP 校驗失敗');
  } finally { await handle.close(); }
}

async function writeArchive(temp, plan, service) {
  let size = 0;
  const meter = new Transform({
    transform(chunk, encoding, callback) {
      size += chunk.length;
      if (size > service.limits.archive) return callback(Error('ZIP 超過 ZIP 工具支援的壓縮檔大小'));
      callback(null, chunk);
    }
  });
  const writing = pipeline(meter, fs.createWriteStream(temp, { flags: 'wx', mode: 0o600 }));
  writing.catch(() => {});
  const zip64 = plan.files.length >= 65535 || plan.totalSize >= 3 * GiB;
  const writer = new ZipWriter(Writable.toWeb(meter), { useWebWorkers: false, zip64 });
  const crc = new Map();
  try {
    for (const [index, file] of plan.files.entries()) {
      service.check();
      service.emit('create', index + 1, plan.files.length, file.name);
      crc.set(file.name, await addFile(writer, file, service));
    }
    await writer.close();
    await writing;
  } catch (error) {
    meter.destroy();
    await writing.catch(() => {});
    throw error;
  }
  if (zip64 || size > 128 * 2 ** 20) {
    await verifyLarge(temp, size, plan, crc, service);
    return size;
  }
  const central = inspectArchive(await readStableBytesAsync(temp, { maxBytes: service.limits.archive, label: 'ZIP' }), service.limits);
  const sizes = new Map(plan.files.map(file => [file.name, file.size]));
  if (central.length !== plan.files.length || central.some(row => row.directory || sizes.get(row.name) !== row.size ||
      crc.get(row.name) !== row.crc)) throw Error('ZIP 檔案清單或 CRC 校驗不一致');
  return size;
}

async function publish(temp, target, basename, check) {
  const reserved = await reservedNames(target);
  for (;;) {
    check();
    const filename = reserveName(reserved, basename, false);
    const destination = path.join(target, filename);
    assertLocalPath(target);
    try {
      try {
        await fsp.link(temp, destination);
      } catch (error) {
        if (!['EPERM', 'EACCES', 'ENOTSUP', 'EOPNOTSUPP', 'ENOSYS', 'EXDEV'].includes(error.code)) throw error;
        await fsp.copyFile(temp, destination, fs.constants.COPYFILE_EXCL);
      }
      return { filename, path: destination, renamed: filename !== basename };
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
    }
  }
}

async function create(value, protectedRoot, original) {
  const service = creationService(original);
  const plan = await scan(value, protectedRoot, service);
  const required = plan.missingRules.filter(row => row.required);
  if (required.length) throw Error('找不到指定的來源：' + required.map(row => row.rule).join('、'));
  if (!plan.files.length) throw Error('沒有符合規則的檔案可打包');
  service.check();
  if (plan.pending) {
    folder(path.dirname(plan.target), protectedRoot);
    await fsp.mkdir(plan.target);
  }
  folder(plan.target, protectedRoot);
  const work = await fsp.mkdtemp(path.join(plan.target, '.bfs-create-zip-'));
  const temp = path.join(work, 'archive.tmp');
  try {
    const size = await writeArchive(temp, plan, service);
    const result = await publish(temp, plan.target, plan.basename, () => service.check());
    return { ...result, size, count: plan.files.length, originalSize: plan.totalSize };
  } finally {
    await fsp.rm(work, { force: true, recursive: true, maxRetries: 3 });
  }
}

module.exports = { creationLimits, checkSize, create, preview, settings, folder, sourceItems, profileLimit, rules, identity, writeArchive };
