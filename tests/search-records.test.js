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
