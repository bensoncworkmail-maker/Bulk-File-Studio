'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID: id } = require('node:crypto');
const display = require('../src/search-display');
const { normalize: criteria } = require('../src/search-criteria');
const { normalize: desktop } = require('../src/desktop-state');
const table = () => ({
  id: id(),
  name: '聯絡人',
  fields: ['電話', 'Email', '地址', '狀態'].map((label) => ({ id: id(), label, type: 'text' }))
});

test('FS04/17 new install gets the reading size, old dimensions and controls survive settings changes', () => {
  const old = desktop({
    floatingSearchWidth: 640,
    floatingSearchHeight: 560,
    floatingSearchCloseOnVisit: false,
    rememberWindow: false
  });
  const next = desktop({
    ...old,
    searchDisplay: { query: 'discard me', tables: [], custom: { sources: ['records'] } }
  });
  assert.equal(desktop().floatingSearchWidth, 1100);
  assert.equal(desktop().floatingSearchHeight, 720);
  assert.equal(next.floatingSearchWidth, 640);
  assert.equal(next.floatingSearchHeight, 560);
  assert.equal(next.rememberWindow, false);
  assert.equal(next.floatingSearchCloseOnVisit, false);
  assert.deepEqual(next.searchDisplay.custom.sources, ['records']);
  assert.doesNotMatch(JSON.stringify(next.searchDisplay), /discard me/);
});
test('FS09–11 fields are ordered by ID, show copy controls only on complete permitted values', () => {
  const s = table(),
    p = display.profile(s);
  const [phone, mail, address, state] = p.order;
  assert.deepEqual(p.copy, [phone, mail]);
  const prefs = display.normalize(
    {
      tables: [
        {
          ...p,
          order: [state, phone, mail, address],
          hideEmpty: false,
          summary: p.order,
          details: [phone, mail, address],
          copy: [mail, phone, state],
          lines: 3
        }
      ]
    },
    true
  );
  const data = display.project(
    s,
    prefs,
    (f) => ({ 電話: '0123', Email: 'abc@example.com', 地址: 'C:\\secret', 狀態: '' })[f.label],
    { allow: (v) => !v.startsWith('C:'), limit: 10 }
  );
  assert.equal(data.lines, 3);
  assert.deepEqual(
    data.fields.map((f) => f.id),
    [phone, mail]
  );
  assert.deepEqual(
    data.preview.map((f) => f.id),
    [state, phone, mail]
  );
  assert.deepEqual(
    data.preview.map((f) => f.copy),
    [false, true, false]
  );
  assert.doesNotMatch(JSON.stringify(data), /secret|example.com/);
  const replacement = { id: id(), label: '電話', type: 'text' };
  const next = display.profile({ ...s, fields: [s.fields[2], replacement] }, prefs);
  assert.deepEqual(next.details, [address, replacement.id]);
  assert.deepEqual(next.copy, []);
  assert.deepEqual(next.summary, [address]);
});
test('FS15 temporary presets keep feature exclusions and intersect the selected table and source sets', () => {
  const client = table(),
    doc = { id: id(), name: '文件 / 位置' },
    tables = [client, doc];
  const base = {
    criteria: criteria({
      modifiedFrom: '2026-02-01',
      includePaths: false,
      tableMode: 'selected',
      sheetIds: [client.id],
      sources: ['records', 'tags']
    }),
    sort: 'az',
    kind: 'tags',
    datePresetId: 'custom',
    includeRelated: false
  };
  const saved = structuredClone(base);
  const select = (mode) =>
    display.quickMode(
      mode,
      base,
      tables,
      { period: 'today', sources: ['paths'], sheetIds: [], tableMode: 'selected', sort: 'default' },
      new Date(2027, 0, 2, 10)
    );
  assert.equal(select('clients').criteria.modifiedFrom, '');
  assert.deepEqual(select('clients').criteria.sheetIds, [client.id]);
  assert.deepEqual(select('docs').criteria.sheetIds, []);
  assert.deepEqual(select('docs').criteria.sources, ['records']);
  assert.equal(select('docs').criteria.includePaths, false);
  assert.equal(select('recent').criteria.modifiedFrom, '2026-12-27');
  assert.equal(select('recent').criteria.modifiedTo, '2027-01-02');
  assert.deepEqual(select('custom').criteria.sources, []);
  assert.deepEqual(select('general'), saved);
  assert.deepEqual(base, saved);
});
test('FS19 reject malformed field and preset IDs without accepting extra actions or text', () => {
  const s = table(),
    p = display.profile(s);
  for (const value of [
    { tables: [{ ...p, copy: [id()] }] },
    { tables: [p, p] },
    { tables: [{ ...p, lines: 4 }] },
    { custom: { sources: ['execute'] } },
    { tables: new Array(101).fill(p) },
    { custom: { sheetIds: ['x'] } }
  ])
    assert.throws(() => display.normalize(value, true), /無效/);
  const normalized = display.normalize({
    tables: [{ ...p, label: 'discard', path: 'discard' }],
    custom: { query: 'discard' }
  });
  assert.doesNotMatch(JSON.stringify(normalized), /discard/);
});
test('FS20 only active rows and pins get projection, with the same profile as search', () => {
  const sheet = table(),
    doc = { sheets: [sheet], records: ['a', 'b', 'c'].map((id) => ({ id, sheetId: sheet.id })) };
  const prefs = display.normalize({ tables: [{ ...display.profile(sheet), lines: 1 }] });
  const result = { rows: [{ id: 'a' }], pinned: [{ id: 'b' }] };
  const seen = new Set();
  display.logRows(doc, result, prefs, (_, r, f) => {
    seen.add(r.id);
    return f.label;
  });
  assert.deepEqual([...seen], ['a', 'b']);
  for (const row of [...result.rows, ...result.pinned]) {
    assert.equal(row.lines, 1);
    assert.deepEqual(row.preview, display.project(sheet, prefs, (f) => f.label).preview);
  }
});
