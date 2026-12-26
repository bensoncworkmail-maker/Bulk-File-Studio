'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const JSZip = require('jszip');
const { register } = require('../src/zip-update-ipc');
const { documentFromHTML } = require('./helpers/dom');

function fixture(t, { inSource = false } = {}) {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'bfs-create-test-'));
  t.after(() => fs.rmSync(temp, { recursive: true, force: true }));
  const source = path.join(temp, 'source');
  const target = inSource ? source : path.join(temp, 'output');
  const root = path.join(temp, 'app');
  const write = (relative, content = relative) => {
    const filename = path.join(source, relative);
    fs.mkdirSync(path.dirname(filename), { recursive: true });
    fs.writeFileSync(filename, content);
  };
  write('lib/main.dart', 'original');
  write('lib/ui/中文.dart');
  write('lib/debug.log');
  write('lib/ui/.env', 'excluded');
  write('pubspec.yaml', 'name: test');
  fs.mkdirSync(target, { recursive: true });
  const config = {
    source, target, filename: 'Project.zip', name: '專案原始碼',
    include: 'lib/**/*.dart\npubspec.yaml', exclude: '**/.env\n**/*.log'
  };
  const start = (overrides = {}) => {
    let invoke;
    const service = register({
      handle: (_, handler) => { invoke = (action, value) => handler({}, action, value); },
      root, parent: () => null, fileOperation: task => task(),
      dialog: { showMessageBox: async () => ({ response: 1 }) },
      ...overrides
    });
    return { invoke, service };
  };
  return { config, source, target, write, start };
}

test('ZIP creation saves settings across restart and recreates current files under relative paths', async t => {
  const { config, source, target, write, start } = fixture(t);
  const { profile } = await start().invoke('create-save-profile', { ...config, include: 'lib/\npubspec.yaml' });
  const located = [];
  const { invoke } = start({ locate: filename => located.push(filename) });
  assert.deepEqual(await invoke('create-profiles'), [profile]);

  const plan = await invoke('create-preview', profile);
  assert.equal(plan.filename, 'Project.zip');
  assert.deepEqual(plan.files.map(item => item.name), ['lib/main.dart', 'lib/ui/中文.dart', 'pubspec.yaml']);
  assert.deepEqual(plan.excluded.map(item => item.name), ['lib/debug.log', 'lib/ui/.env']);
  assert.deepEqual(fs.readdirSync(target), []);

  const first = await invoke('create-run', profile);
  const previous = fs.readFileSync(first.path);
  fs.unlinkSync(path.join(source, 'lib', 'ui', '中文.dart'));
  write('lib/main.dart', 'current');
  write('lib/ui/new.dart', '');
  const second = await invoke('create-run', profile);
  assert.equal(second.filename, 'Project (2).zip');
  assert.equal(second.renamed, true);
  assert.deepEqual(fs.readFileSync(first.path), previous);
  const zip = await JSZip.loadAsync(fs.readFileSync(second.path), { checkCRC32: true });
  assert.deepEqual(Object.keys(zip.files), ['lib/main.dart', 'lib/ui/new.dart', 'pubspec.yaml']);
  assert.equal(await zip.file('lib/main.dart').async('string'), 'current');
  await invoke('create-locate');
  assert.deepEqual(located, [second.path]);
  await invoke('create-remove-profile', profile.id);
  assert.deepEqual(await invoke('create-profiles'), []);
  assert.equal(fs.existsSync(second.path), true);
});

test('ZIP creation retries an exclusive output collision and excludes its earlier ZIPs from the source', async t => {
  const { config, target, start } = fixture(t, { inSource: true });
  const { invoke, service } = start();
  service.now = () => new Date(2026, 11, 3, 10, 30, 0).getTime();
  const options = { ...config, timestamp: true, include: '**' };
  const { filename } = await invoke('create-preview', options);
  assert.equal(filename, 'Project_20261203-103000.zip');

  const link = fs.promises.link;
  let collision = false;
  t.mock.method(fs.promises, 'link', async (temporary, destination) => {
    if (!collision) {
      collision = true;
      fs.writeFileSync(destination, 'created by a concurrent writer', { flag: 'wx' });
    }
    return link(temporary, destination);
  });
  const first = await invoke('create-run', options);
  assert.equal(first.filename, 'Project_20261203-103000 (2).zip');
  assert.equal(fs.readFileSync(path.join(target, filename), 'utf8'), 'created by a concurrent writer');
  const preview = await invoke('create-preview', options);
  assert.deepEqual(preview.excluded.filter(item => item.name.endsWith('.zip')).map(item => item.name),
    [first.filename, filename]);
  const next = await invoke('create-run', options);
  assert.equal(next.filename, 'Project_20261203-103000 (3).zip');
  assert.equal(fs.readdirSync(target).some(name => name.startsWith('.bfs-create-zip-')), false);
});

test('Missing literal paths abort ZIP creation and cancellation leaves no partial output', async t => {
  const { config, target, start } = fixture(t);
  const { invoke, service } = start({ progress: event => { if (event.phase === 'create') service.cancel(); } });
  const invalid = { ...config, include: 'lib/**\nmissing.yaml\nother/*.txt' };
  const preview = await invoke('create-preview', invalid);
  assert.deepEqual(preview.missing, [{ rule: 'missing.yaml', required: true }, { rule: 'other/*.txt', required: false }]);
  await assert.rejects(invoke('create-run', invalid), /missing\.yaml/);
  await assert.rejects(invoke('create-run', config), { code: 'CANCELED' });
  assert.deepEqual(fs.readdirSync(target), []);
});

async function openCreate(invoke) {
  const document = documentFromHTML(fs.readFileSync(require.resolve('../src/index.html'), 'utf8'));
  const window = {
    zipUpdateView: require('../src/zip-update-view'),
    zipUpdateTree: require('../src/zip-update-tree'),
    zipUpdateAPI: { command: invoke },
    settingsUI: { get: () => ({ zipStartMode: 'create' }) }
  };
  for (const script of ['location-options', 'zip-create-ui', 'zip-update-ui']) {
    vm.runInNewContext(fs.readFileSync(require.resolve('../src/' + script), 'utf8'), { window, document, console });
  }
  window.zipUpdateUI.activate();
  while (window.zipUpdateUI.isBusy()) await new Promise(setImmediate);
  return id => document.getElementById(id);
}

test('ZIP creation mode filters source entries and preview outcomes and shows the actual renamed output', async t => {
  const { config, write, start } = fixture(t);
  const { invoke } = start();
  await invoke('create-save-profile', config);
  await invoke('create-run', config);
  const $ = await openCreate(invoke);
  assert.equal($('zip-update-mode-create').getAttribute('aria-pressed'), 'true');
  assert.equal($('zip-update-compare-actions').hidden, true);
  assert.equal($('zip-update-normal-actions').hidden, true);
  assert.equal($('zip-create-name').value, config.name);
  const sourceQuery = $('zip-create-source-query');
  sourceQuery.value = 'lib';
  await sourceQuery.dispatch('input');
  assert.equal($('zip-create-source-items').querySelectorAll('label').filter(label => !label.hidden).length, 1);
  assert.match($('zip-create-source-summary').textContent, /顯示 1 項/);
  sourceQuery.value = 'README';
  await sourceQuery.dispatch('input');
  assert.equal($('zip-create-source-items').hidden, true);
  write('README.md');
  await $('zip-create-source-refresh').dispatch('click');
  assert.equal($('zip-create-source-items').hidden, false);
  assert.match($('zip-create-source-summary').textContent, /顯示 1 項/);

  await $('zip-create-preview-button').dispatch('click');
  assert.match($('zip-create-preview-summary').textContent, /Project \(2\)\.zip/);
  assert.match($('zip-create-preview-rows').textContent, /lib\/main\.dart/);
  const filter = $('zip-create-preview-filter');
  filter.value = 'excluded';
  await filter.dispatch('change');
  assert.match($('zip-create-preview-rows').textContent, /lib\/debug\.log/);
  assert.doesNotMatch($('zip-create-preview-rows').textContent, /lib\/main\.dart/);
  const previewQuery = $('zip-create-preview-query');
  previewQuery.value = '.env';
  await previewQuery.dispatch('input');
  assert.match($('zip-create-preview-rows').textContent, /lib\/ui\/\.env/);
  assert.doesNotMatch($('zip-create-preview-rows').textContent, /lib\/debug\.log/);
  await $('zip-create-run').dispatch('click');
  assert.equal($('zip-create-result').hidden, false);
  assert.equal($('zip-create-result-path').textContent, path.join(config.target, 'Project (2).zip'));
  assert.match($('zip-create-result-summary').textContent, /3 個檔案/);
  assert.match($('zip-update-status').textContent, /同名 ZIP 已保留/);
});

test('ZIP creation quick profiles sync with saved settings and switching invalidates the old preview', async t => {
  const { config, source, target, start } = fixture(t);
  const { invoke } = start();
  const { profile: original } = await invoke('create-save-profile', config);
  const { profile: alternate } = await invoke('create-save-profile', {
    ...config, name: 'Web', filename: 'Web.zip', source: path.join(source, 'lib'),
    target: source, include: 'main.dart', exclude: '*.log', timestamp: true
  });
  const $ = await openCreate(invoke);
  const quick = $('zip-create-quick-profile');
  const choices = () => quick.querySelectorAll('option').map(option => option.textContent);
  const choose = async profile => {
    quick.value = profile.id;
    await quick.dispatch('change');
    assert.equal(quick.value, '');
  };

  assert.equal(quick.parentElement, $('zip-create-run').parentElement);
  assert.equal(quick.disabled, false);
  assert.deepEqual(choices(), ['常用打包設定', 'Web（目前）', config.name]);
  await $('zip-create-preview-button').dispatch('click');
  assert.equal($('zip-create-preview-panel').hidden, false);
  await choose(alternate);
  assert.equal($('zip-create-preview-panel').hidden, false);
  await choose(original);
  assert.equal($('zip-create-preview-panel').hidden, true);
  assert.deepEqual(choices(), ['常用打包設定', 'Web', config.name + '（目前）']);
  assert.equal($('zip-create-profiles').value, original.id);
  assert.equal($('zip-create-source-path').textContent, source);
  assert.equal($('zip-create-target-path').textContent, target);
  assert.equal($('zip-create-include').value, config.include);
  assert.equal($('zip-create-filename').value, config.filename);
  assert.equal($('zip-create-timestamp').checked, false);
  assert.deepEqual(fs.readdirSync(target), []);

  $('zip-create-name').value = '更新後的設定';
  await $('zip-create-save').dispatch('click');
  assert.deepEqual(choices(), ['常用打包設定', '更新後的設定（目前）', 'Web']);
  await $('zip-create-remove').dispatch('click');
  assert.deepEqual(choices(), ['常用打包設定', 'Web']);
  await choose(alternate);
  assert.equal($('zip-create-filename').value, 'Web.zip');
  assert.equal($('zip-create-timestamp').checked, true);
  await $('zip-create-remove').dispatch('click');
  assert.equal(quick.disabled, true);
  assert.deepEqual(choices(), ['常用打包設定']);
});

test('creating ZIP can switch just its named output location and remembers it without changing profile rules',async t=>{
 const {config,source,target,start}=fixture(t);
 const {invoke}=start();
 const {profile}=await invoke('create-save-profile',config);
 await invoke('create-save-target',{folder:target,name:'補丁'});
 await invoke('create-save-target',{folder:source,name:'其他位置'});
 const $=await openCreate(invoke);
 await $('zip-create-preview-button').dispatch('click');
 assert.equal($('zip-create-preview-panel').hidden,false);
 const quick=$('zip-create-quick-target');
 assert.equal(quick.value,'');assert.notEqual(quick.parentElement,$('zip-create-run').parentElement);
 assert.equal(quick.parentElement.parentElement,$('zip-create-output-fields'));
 quick.value='0';await quick.dispatch('change');assert.equal(quick.value,'');
 assert.equal($('zip-create-target-path').textContent,source);
 assert.equal($('zip-create-source-path').textContent,profile.source);
 assert.equal($('zip-create-include').value,profile.include);
 assert.equal($('zip-create-filename').value,profile.filename);
 assert.equal($('zip-create-preview-panel').hidden,true);
 assert.deepEqual(await invoke('create-profiles'),[profile]);
 const reopened=await openCreate(start().invoke);
 assert.equal(reopened('zip-create-target-path').textContent,source);
});

test('batch subfolders are previewed without writes and created only on publish', async t => {
  const { config, target, start } = fixture(t);
  const copied = [], { invoke } = start({ copyArchives: list => copied.push(...list) });
  const value = { ...config, batchSubfolder: 'HR API' };
  await invoke('create-preview', value);
  assert.deepEqual(fs.readdirSync(target), []);
  const result = await invoke('create-run', value);
  assert.equal(path.dirname(result.path), path.join(target, 'HR API'));
  await invoke('create-copy', [result.path]);
  assert.deepEqual(copied, [result.path]);
  await assert.rejects(invoke('create-copy', [config.source]));
  for (const batchSubfolder of ['..', 'x/y', 'CON', 'x\\y', 'x.', '/tmp']) {
    await assert.rejects(invoke('create-run', { ...config, batchSubfolder }));
  }
});
test('Explorer selects only successful output files or their direct subfolders', async t => {
  const {config,target,start}=fixture(t);
  const calls=[];
  const {invoke}=start({reveal:(root,items)=>calls.push({root,items})});
  const a=await invoke('create-run',config),b=await invoke('create-run',config);
  const files=[a.path,b.path];
  await invoke('create-reveal',{files});
  assert.deepEqual(calls[0],{root:target,items:files});
  await invoke('create-reveal',{root:path.dirname(target),files});
  assert.deepEqual(calls[1].items,[target]);
  await assert.rejects(invoke('create-reveal',{root:path.dirname(path.dirname(target)),files}),/不一致/);
  await assert.rejects(invoke('create-reveal',{files:[path.join(target,'old.zip')]}),/本次/);
  fs.unlinkSync(a.path);
  assert.equal((await invoke('create-reveal',{files})).missing,1);
  assert.deepEqual(calls[2].items,[b.path]);
});

test('Batch reveal routes a single file through locate and reports background Explorer for multi-select',async t=>{
 const {config,start}=fixture(t),located=[];
 const {invoke}=start({locate:file=>located.push(file),reveal:async()=>'background'});
 const a=await invoke('create-run',config),b=await invoke('create-run',config);
 assert.equal((await invoke('create-reveal',{files:[a.path]})).selected,1);
 assert.deepEqual(located,[a.path]);
 assert.deepEqual(await invoke('create-reveal',{files:[a.path,b.path]}),{selected:0,missing:0,background:true,reason:'unconfirmed'});
 fs.unlinkSync(a.path);
 assert.deepEqual(await invoke('create-reveal',{files:[a.path,b.path]}),{selected:1,missing:1});
 assert.deepEqual(located,[a.path,b.path]);
});
