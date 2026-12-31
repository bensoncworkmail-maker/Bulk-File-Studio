'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { read } = require('../src/settings-layout');
const { workspaceLayout } = require('../src/notes-table-state');
const { normalize } = require('../src/settings-model');
const studio = require('../src/studio-pages');

const sections = [['一般', 'appearance', 'home'], ['工作區與檔案', 'notes']];
const stored = (data) => read({ getItem: () => JSON.stringify(data) }, sections);
test('SC layout accepts only known section positions and bounded sidebar dimensions', () => {
  const data = stored({
    width: 888,
    folded: ['appearance', 'appearance', 'home', 'others'],
    hideRail: true,
    positions: { notes: 3, appearance: -1, home: '0', other: 5 },
    query: 'private',
  });
  assert.deepEqual(data, { width: 360, folded: ['appearance'], positions: { notes: 3 }, hideRail: true });
  assert.equal(stored({ width: 120 }).width, 224);
  assert.equal(stored({ width: 312 }).width, 312);
  for (const value of ['not JSON', null, 1]) {
    assert.deepEqual(read({ getItem: () => value }, sections), stored({}));
  }
  assert.deepEqual(read({ getItem() { throw new Error('unavailable'); } }, sections), stored({}));
});
test('SC a sheet with only density or display overrides keeps following global width', () => {
  const sheet = { id: '776c337f-e875-4bf0-8a02-45890a1d09ff' };
  for (const profile of ['new', 'classic']) {
    const options = (width, overrides) => normalize({
      notesWorkspace: { profile, tables: { [sheet.id]: { d: 0, expand: true, ...overrides } } },
      notesCardWidthMode: 'fixed', notesCardMaxWidth: width,
    });
    for (const width of [240, 420, 720]) {
      const state = workspaceLayout(options(width), sheet);
      assert.equal(state.width, width);
      assert.equal(state.d, 0);
      assert.equal(state.expand, true);
      assert.equal(state.layout, 'fixed');
      const custom = workspaceLayout(options(width, { width: 368, layout: 'auto' }), sheet);
      assert.equal(custom.width, 368);
      assert.equal(custom.layout, 'auto');
      assert.equal(workspaceLayout(options(width, { width: 99 }), sheet).width, width);
    }
  }
});
test('SC the default menu uses a single tools entry and keeps the direct pin registry', () => {
  const keys = studio.menuGroups.flatMap(([, pages]) => pages);
  assert.ok(studio.menuGroups.every(([, pages]) => pages.length));
  assert.deepEqual(keys.filter((k) => ['tools', 'repair', 'rules'].includes(k)), ['tools']);
  for (const k of ['tools', 'rules', 'repair']) assert.ok(studio.tabs[k]);
  assert.equal(studio.preferredTool({ getItem: () => '{"lastTab":"repair"}' }), 'tools');
  assert.equal(studio.preferredTool({ getItem: () => '{"lastTab":"rules"}' }), 'rules');
});

test('splitting a previously collapsed group respects the existing layout, then lets both groups move independently',()=>{
  const {sections}=require('../src/settings-catalog');
  const previous={folded:['notes'],width:287,positions:{favorites:3,workspace:2}};
  const layout=(data)=>read({getItem:()=>JSON.stringify(data)},sections);
  assert.deepEqual(layout(previous),{...previous,folded:['notes','workspace'],hideRail:false});
  assert.deepEqual(layout({...previous,grouping:2}).folded,['notes']);
  assert.deepEqual(layout({...previous,grouping:2,folded:['workspace']}).folded,['workspace']);
});

test('a malformed layout cannot replace sibling preferences or write back on read',()=>{
  const {layoutObject,readLayout}=require('../src/settings-model');
  for(const bad of [null,42,[],true,'text'])assert.deepEqual(layoutObject(bad),{});
  const input={jobs:'bad',recent:['a'],drafts:[],filters:{one:true},density:2,unknown:1};
  const snapshot=JSON.stringify(input);
  const clean=layoutObject(input,['jobs','recent'],['drafts','filters']);
  assert.deepEqual(clean,{recent:['a'],filters:{one:true},density:2,unknown:1});
  assert.equal(JSON.stringify(input),snapshot);
  assert.deepEqual(readLayout('unavailable'),{});
});
