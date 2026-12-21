'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {normalize}=require('../src/settings-model');
const {workspaceLayout,workspaceProfile}=require('../src/notes-table-state');
const a='aaaaaaaa-0000-4000-b000-000000000000',b='bbbbbbbb-0000-4000-b000-000000000000';
const before=normalize({notesCardWidthMode:'title',notesPanelWidth:256,notesMasterToolsExpanded:false,
 notesTableViews:{[a]:'grid',[b]:'list'},notesCardFields:{[b]:[a]},notesCardHeight:180,notesDetailView:'grid'});
const change=(settings,profile)=>normalize({...settings,...workspaceProfile(settings,profile)});
test('keeping the old profile does not apply a new layout or capture an early snapshot',()=>{
 const kept=change(before,'legacy');
 assert.deepEqual(kept.notesWorkspace.snapshot,{});
 assert.deepEqual({...kept,notesWorkspace:{}},before);
});
test('upgrade and restore round trip including per-table views and user-selected fields',()=>{
 const current=change(before,'new');
 assert.equal(current.notesCardWidthMode,'auto');
 assert.deepEqual(current.notesTableViews,{});
 assert.deepEqual(current.notesCardFields,before.notesCardFields);
 const restored=change(normalize(JSON.parse(JSON.stringify(current))),'legacy');
 assert.deepEqual({...restored,notesWorkspace:{}},before);
 const later={...restored,notesPanelWidth:302};
 assert.equal(change(change(later,'new'),'legacy').notesPanelWidth,302);
});
test('three densities, per-table overrides, and defaults for empty tables',()=>{
 const prefs=change(before,'new');
 for(const [name,d,min,gap] of [['參考資料',0,220,8],['客戶',1,260,10],['專案',2,320,14]]){
  const cfg=workspaceLayout(prefs,{id:a,name});
  assert.deepEqual([cfg.d,cfg.min,cfg.gap],[d,min,gap]);
 }
 prefs.notesWorkspace.tables={[a]:{d:0,width:365,layout:'fixed',expand:true},[b]:{d:2}};
 const loaded=normalize(prefs);
 assert.deepEqual(workspaceLayout(loaded,{id:a,name:'專案'}),{d:0,min:220,gap:8,width:365,layout:'fixed',expand:true});
 assert.equal(workspaceLayout(loaded,{id:b,name:'參考資料'}).d,2);
 assert.equal(workspaceLayout(loaded,null).layout,'auto');
});
test('malformed imported preferences cannot overwrite unrelated settings on restore',()=>{
 const value=normalize({notesWorkspace:{profile:'new',snapshot:{theme:'dark',notesCardWidthMode:'unknown'},
  tables:{bad:{d:1},[a]:{d:4,width:9999,layout:'bad'}},pins:['tab-notes','tab-notes','other'],last:{[a]:b,[b]:'missing'}}});
 assert.deepEqual(value.notesWorkspace.tables,{[a]:{}});
 assert.deepEqual(value.notesWorkspace.last,{[a]:b});
 assert.deepEqual(value.notesWorkspace.pins,['tab-notes']);
 assert.deepEqual(value.notesWorkspace.snapshot,{});
});

const {headerPins,toolbarExpanded}=require('../src/notes-table-state');
const standard=['tab-notes','tab-favorites','tab-tracking','tab-zip','tab-snippets'];
const available=[...standard,'tab-search','tab-settings','tab-planning'];
test('shortcut defaults, migrated pins and explicit empty rail are distinct',()=>{
 assert.deepEqual(headerPins({},available),standard);
 const old=normalize({notesWorkspace:{profile:'new',pins:['tab-zip','tab-notes']}});
 assert.deepEqual(headerPins(old.notesWorkspace,available),['tab-zip','tab-notes']);
 const empty=normalize({notesWorkspace:{profile:'new',pinsConfigured:true,pins:[]}});
 assert.deepEqual(headerPins(empty.notesWorkspace,available),[]);
 assert.deepEqual(headerPins({},['tab-zip']),['tab-zip']);
});
test('more than four shortcuts round trip in user order, independently of visibility',()=>{
 const order=available.slice().reverse();
 const saved=normalize({notesWorkspace:{profile:'new',pinsConfigured:true,pins:[...order,'tab-zip','tab-removed','invalid'],hideQuick:true}});
 const restored=normalize(JSON.parse(JSON.stringify(saved)));
 assert.deepEqual(headerPins(restored.notesWorkspace,available),order);
 assert.equal(restored.notesWorkspace.hideQuick,true);
 assert.deepEqual(headerPins(change(change(restored,'legacy'),'new').notesWorkspace,available),order);
});
test('each table remembers folding, falling back to original master and detail preferences',()=>{
 const settings=normalize({notesMasterToolsExpanded:true,notesDetailToolsExpanded:false,
  notesWorkspace:{profile:'new',tables:{[a]:{expanded:false,d:0,expand:true},[b]:{expanded:true,layout:'title'}}}});
 assert.equal(toolbarExpanded(settings,a,false),false);
 assert.equal(toolbarExpanded(settings,b,true),true);
 assert.equal(toolbarExpanded(settings,null,false),true);
 assert.equal(toolbarExpanded(settings,null,true),false);
 assert.equal(workspaceLayout(settings,{id:a}).expand,true);
 assert.equal(toolbarExpanded(change(settings,'legacy'),a,false),true);
 assert.equal(normalize({notesWorkspace:{profile:'new',tables:{[a]:{expanded:'false'}}}}).notesWorkspace.tables[a].expanded,undefined);
});
