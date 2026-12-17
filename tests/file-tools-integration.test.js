'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {documentFromHTML}=require('./helpers/dom');
const {create}=require('../src/app-navigation');
const {category,importer}=require('../src/compare-settings');
const {normalize,comparisonPatch}=require('../src/settings-model');
const {FileRules,collectRuleSources}=require('../src/file-rules');
function fixture(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'file-tools-'));
 t.after(()=>fs.rmSync(dir,{force:true,recursive:true}));
 const file=path.join(dir,'a.txt');fs.writeFileSync(file,'same');
 const store={get:()=>({rules:[{id:'r',name:'text',extensions:'txt',prefix:'new_',folder:'',tags:[]}]})};
 return {dir,file,engine:new FileRules({store})};
}
const html=fs.readFileSync(require.resolve('../src/index.html'),'utf8');
test('file modes share the same toolbar, blocked navigation preserves current mode',()=>{
 const document=documentFromHTML(html);let allow=true;
 const nav=create({document,canNavigate:()=>allow}),bar=document.getElementById('file-tool-modes');
 nav.configure();nav.show('rename');assert.equal(bar.classList.contains('hidden'),false);
 allow=false;assert.equal(nav.show('rules'),false);assert.equal(nav.current(),'rename');
 allow=true;nav.show('rules');assert.equal(bar.classList.contains('hidden'),false);
 assert.equal(document.getElementById('file-compare-rules-link').getAttribute('aria-pressed'),'true');
 nav.show('home');assert.ok(bar.classList.contains('hidden'));
});
test('More filters only collapsed controls, preserving custom order and pinned tabs',async()=>{
 const document=documentFromHTML(html),nav=create({document}),get=id=>document.getElementById(id);
 nav.configure({order:['rules','zip','search'],collapsed:['rules','zip','search']});
 const menu=document.querySelector('.app-nav-menu'),order=menu.children.map(x=>x.id);
 await get('more-filters').children[1].dispatch('click');
 assert.ok(get('tab-search').hidden);assert.equal(get('tab-zip').hidden,false);
 assert.equal(get('tab-home').hidden,false);
 await get('more-filters').children[0].dispatch('click');
 assert.deepEqual(menu.children.map(x=>x.id),order);
 assert.equal(get('tab-search').hidden,false);
});
test('switching away revokes rule approvals, partial scans cannot act on even valid rows',async t=>{
 const {file,engine}=fixture(t),ok=await engine.preview('r',[file]);
 assert.equal(engine.selected(ok.token,[file]).rows.length,1);
 engine.invalidate();assert.throws(()=>engine.selected(ok.token,[file]),/過期/);
 const bad=await engine.preview('r',[file,file+'.missing']);
 assert.throws(()=>engine.selected(bad.token,[file]),/不完整/);
 assert.equal(fs.readFileSync(file,'utf8'),'same');
});
test('selected file replaced by a directory does not expand to its children',async t=>{
 const {file,engine}=fixture(t);fs.renameSync(file,file+'.old');fs.mkdirSync(file);fs.writeFileSync(path.join(file,'private.txt'),'x');
 const paths=await collectRuleSources([file],[file]);assert.deepEqual(paths,[file]);
 assert.ok((await engine.preview('r',paths)).rows[0].error);
});
const profile={name:'local',mode:'folder',paths:['a','b'],exclude:''};
const current=normalize({compareWorkspace:{width:40,tree:true,profiles:[profile]}}).compareWorkspace;
const data={format:'BulkFileStudio.Settings',schemaVersion:1,settings:{compareWorkspace:{width:22,tree:false,profiles:[{...profile,paths:['c','d']},{...profile,name:'other',password:'x',token:'y'}]}}};
test('selective restore accepts previous exports, preserves names and is idempotent',()=>{
 const incoming=category(data),next=comparisonPatch(current,incoming,'profiles');
 assert.equal(next.width,40);assert.equal(next.tree,true);
 assert.deepEqual(next.profiles,[profile,{...profile,name:'other'}]);
 assert.deepEqual(comparisonPatch(next,incoming,'profiles'),next);
 assert.deepEqual(comparisonPatch(current,incoming,'layout'),{...current,width:22,tree:false});
 assert.deepEqual(category({format:'BulkFileStudio.Profile',schemaVersion:1,ui:data}),incoming);
 assert.throws(()=>category({...data,settings:{}}),/沒有比較設定/);
 assert.throws(()=>category({...data,schemaVersion:2}));
});
test('comparison import rechecks contents and consumes approval once',async t=>{
 const {file}=fixture(t),api=importer();
 fs.writeFileSync(file,JSON.stringify(data));const one=await api.preview(file);
 fs.appendFileSync(file,' ');await assert.rejects(api.confirm(one.token),/已變更/);
 const two=await api.preview(file);assert.equal(await api.confirm(two.token),true);
 await assert.rejects(api.confirm(two.token),/失效/);
});
test('validate original ZIP roots before normalization in both backup formats',async t=>{
 const {file}=fixture(t),api=importer();
 const settings=structuredClone(data.settings),archive={...profile,mode:'archive'};
 settings.compareWorkspace.profiles=[archive];
 for(const input of [{...data,settings},{format:'BulkFileStudio.Profile',schemaVersion:1,ui:{settings}}]){
  delete archive.prefixes;
  assert.deepEqual(category(input).profiles,[archive]);
  for(const roots of [['',''],['release/sub',''],['','x'.repeat(1000)]]){
   archive.prefixes=roots;
   assert.deepEqual(category(input).profiles,[archive]);
  }
  fs.writeFileSync(file,JSON.stringify(input));const {token}=await api.preview(file);
  for(const roots of [null,'folder',[],['a'],['a','',''],['',42],[null,''],['','x'.repeat(1001)],['../bad',''],['','C:/bad']]){
   archive.prefixes=roots;
   fs.writeFileSync(file,JSON.stringify(input));await assert.rejects(api.preview(file),/根目錄|ZIP/);
  }
  archive.prefixes=['','x'.repeat(1000)];
  fs.writeFileSync(file,JSON.stringify(input));await assert.rejects(api.confirm(token),/失效/);
 }
});
