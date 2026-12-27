'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const M = require('../src/notes-model');
const { search } = require('../src/app-search-model');
const { viewData, logRecord } = require('../src/tool-views-model');
function example() {
  const now = '2026-12-28T00:00:00Z';
  const doc = M.template(randomUUID, now, 'clients');
  const sheet = doc.sheets[0];
  const add = (title, options = {}) => {
    const row = {
      id: randomUUID(),
      title,
      updatedAt: now,
      createdAt: now,
      tags: [],
      sheetId: sheet.id,
      fileLinks: [],
      notes: '',
      values: {},
      ...options
    };
    doc.records.push(row);
    return row;
  };
  const logs = (query = {}, prefs = {}) =>
    viewData(doc, [], [], { kind: 'logs', query: '' }, { sheetId: sheet.id, ...query }, prefs);
  const run = (q, criteria = {}, options = {}) =>
    search({ document: doc }, q, {
      floating: true,
      limit: 25,
      sources: ['records'],
      criteria,
      ...options
    }).sections.find((s) => s.kind === 'records');
  return { doc, sheet, add, logs, run };
}
test('record browsing respects table scope and optional counts, without changing the planning board', () => {
  const { doc, sheet, add, logs } = example();
  const live = add('One'),
    other = add('Two', { sheetId: doc.sheets[1].id });
  add('Removed', { deletedAt: live.updatedAt });
  const prefs = { scope: 'selected', sheetIds: [sheet.id], showCount: true };
  const info = logs({}, prefs);
  assert.equal(info.tables.length, 1);
  assert.equal(info.tables[0].count, 1);
  assert.equal(info.tables[0].master, true);
  assert.equal(info.tables[0].area, doc.areas[0].name);
  assert.equal('count' in logs().tables[0], false);
  assert.throws(() => logRecord(doc, { kind: 'logs', query: '' }, prefs, other.id), /選定表格/);
  const board = viewData(doc, [], [], { kind: 'planning', query: '' }, { mode: 'board' });
  assert.deepEqual(
    board.tables.find((s) => s.id === sheet.id),
    { id: sheet.id, name: sheet.name }
  );
});
test('follow-up labels reflect the configured date source, and a date alone filters before paging', () => {
  const { sheet, add, logs } = example();
  const field = { id: randomUUID(), type: 'date', label: '跟進日期' };
  sheet.fields.push(field);
  for (let i = 0; i < 31; i++) add('案' + i, { values: { [field.id]: '2026-11-30' } });
  add('Fallback');
  const query = { from: '2026-11-30', to: '2026-11-30' };
  const info = logs(query);
  assert.equal(info.followUp, field.label);
  assert.equal(info.total, 31);
  assert.equal(info.rows.length, 30);
  assert.equal(logs({ ...query, page: 1 }).rows.length, 1);
  const modified = logs(query, { dateSource: 'modified' });
  assert.equal(modified.followUp, '');
  assert.equal(modified.total, 0);
  assert.equal(logs({ ...query, dateField: field.id }, { dateSource: 'modified' }).total, 31);
});
test('floating snippets show the matching field, tag or note in context and honour exclusions', () => {
  const { sheet, run, add } = example();
  const [code, , address] = sheet.fields;
  add('Client 97', {
    values: { [code.id]: 'Benson', [address.id]: 'C:\\private\\hidden' },
    notes: '  first line \n'.repeat(100) + '報價資料',
    tags: ['12月核對'],
    fileLinks: [{ path: 'C:\\private\\linked', label: '附件' }]
  });
  const one = (q) => run(q).items[0];
  assert.equal(one('bEnSoN').matchedField, code.label);
  assert.equal(one('12月核對').matchedField, '標籤');
  assert.match(one('報價資料').summary, /報價資料/);
  assert.ok(one('報價資料').summary.length <= 122);
  const guarded = run('Client 97', { includePaths: false, includeNotes: false, includeTags: false }).items[0];
  assert.doesNotMatch(JSON.stringify(guarded), /private|報價資料|first line|12月核對|附件/);
  assert.deepEqual(guarded.tags, []);
  assert.equal(guarded.notes, '');
});
test('floating decoration preserves page-relative action targets and does not expose off-page notes', () => {
  const { run, add } = example();
  for (let i = 1; i <= 31; i++) add('Ref ' + i, { notes: 'number ' + i });
  const last = { offsets: { records: 25 } };
  const bare = run('Ref', {}, { ...last, floating: false }),
    decorated = run('Ref', {}, last);
  assert.equal(decorated.offset, 25);
  assert.equal(decorated.total, 31);
  assert.equal(decorated.items.length, 6);
  assert.deepEqual(
    decorated.items.map((r) => r.id),
    bare.items.map((r) => r.id)
  );
  assert.equal(bare.items[0].fields, undefined);
  assert.equal(decorated.items[0].notes, 'number 26');
});

test('relevance is optional and stable across all pages, including path-only hits and case-sensitive search', () => {
  const { add, sheet, run } = example();
  for (let i = 0; i < 28; i++)
    add('A ' + i, { fileLinks: [{ path: 'C:\\Users\\Benson\\' + i + '.pdf', label: i + '.pdf' }] });
  const note = add('Z note', { notes: 'Ask Benson to call back.' });
  const field = add('Z field', { values: { [sheet.fields[0].id]: 'Benson' } });
  const partial = add('Benson Group'),
    exact = add('Benson');
  const normal = run('Benson').items;
  assert.equal(normal[0].matchedField, '路徑');
  assert.ok(!normal.some((r) => r.id === exact.id));
  for (const floating of [false, true]) {
    const options = { floating, overview: !floating, sort: 'relevance' };
    const first = run('Benson', {}, options);
    assert.equal(first.total, 32);
    assert.deepEqual(
      first.items.slice(0, 4).map((r) => r.id),
      [exact, partial, field, note].map((r) => r.id)
    );
    assert.equal(first.items[2].matchedField, sheet.fields[0].label);
    const next = run('Benson', {}, { ...options, offsets: { records: 25 } });
    assert.equal(next.items.length, 7);
    assert.equal(new Set([...first.items, ...next.items].map((r) => r.id)).size, 32);
    assert.deepEqual(
      first.items.slice(4).map((r) => r.id),
      normal.slice(0, 21).map((r) => r.id)
    );
    assert.equal(run('benson', {}, { ...options, caseSensitive: true }).total, 0);
    assert.equal(run('Benson', { includePaths: false, includeNotes: false }, options).total, 3);
  }
});
test('reasons distinguish a filename from a path and ignore disabled fields', () => {
  const { doc, add } = example();
  add('Repeat', {
    notes: 'No sharing',
    tags: ['HiddenTag'],
    fileLinks: [{ label: 'Report', path: 'C:\\Users\\Benson\\Report.pdf' }]
  });
  const paths = (term) =>
    search({ document: doc }, term, { sources: ['paths'], overview: true, sort: 'relevance' }).sections[0].items;
  assert.equal(paths('Benson')[0].matchedField, '路徑');
  assert.match(paths('Benson')[0].excerpt, /Benson/);
  assert.equal(paths('Report.pdf')[0].matchedField, '檔案名稱');
  for (const text of ['Repeat', '']) {
    const r = search({ document: doc }, text, {
      showEmpty: true,
      sources: ['records'],
      overview: true,
      sort: 'relevance',
      criteria: { includePaths: false, includeNotes: false, includeTags: false }
    });
    assert.doesNotMatch(JSON.stringify(r.sections), /sharing|Users|HiddenTag|Report/);
    if (!text) assert.equal(r.sections[0].items[0].matchedField, '');
  }
});
test('floating table details contain field types and scoped recent titles without off-page notes', () => {
  const { doc, add, sheet } = example();
  add('New', { notes: 'Private text' });
  add('Old', { updatedAt: '2024-10-01T01:00:00Z' });
  const result = search({ document: doc }, sheet.name, {
    floating: true,
    includeAreas: false,
    sources: ['structure'],
    criteria: { modifiedFrom: '2026-10-01' }
  }).sections[0].items.find((r) => r.id === sheet.id);
  assert.equal(result.fields[0].value, sheet.fields[0].type);
  assert.deepEqual(
    result.records.map((r) => r.title),
    ['New']
  );
  assert.doesNotMatch(JSON.stringify(result), /Private text/);
});

test('disabled floating sources do not contribute extra related previews or action identifiers', () => {
  const { sheet, add, doc } = example();
  const row = add('Private title', {
    tags: ['DX'],
    fileLinks: [{ path: 'C:\\demo\\only-in-path.txt', label: 'Link' }]
  });
  const favorites = [
    {
      id: randomUUID(),
      path: 'C:\\demo\\only-in-path.txt',
      type: 'file',
      label: 'Private bookmark',
      tags: ['DX'],
      updatedAt: row.updatedAt
    }
  ];
  const results = (sources) =>
    search({ document: doc, favorites }, '', {
      showEmpty: true,
      floating: true,
      includeAreas: false,
      criteria: { sources }
    }).sections;
  const [schema] = results(['structure']);
  assert.deepEqual(schema.items.find((t) => t.id === sheet.id).records, []);
  const [tags] = results(['tags']);
  assert.deepEqual(tags.items[0].files, []);
  assert.deepEqual(tags.items[0].records, []);
  assert.doesNotMatch(JSON.stringify(tags), /Private|only-in-path/);
  const [records] = results(['records']);
  assert.deepEqual(records.items[0].files, []);
  const [paths] = results(['paths']);
  assert.deepEqual(paths.items[0].records, []);
  const all = results(['records', 'structure']);
  const ref = all.find((t) => t.kind === 'structure').items.find((t) => t.id === sheet.id).records[0];
  assert.equal(ref.title, row.title);
  assert.equal('id' in ref, false);
});
