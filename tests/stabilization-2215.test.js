'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {NotesStore}=require('../src/notes-store');
const {stageRollback}=require('../src/upgrade-snapshot');
const {remap,withImages}=require('../src/draft-content');
const zip=require('../src/zip-preferences');
const {packAssets}=require('../src/profile-extra');

function directory(t){
 const root=fs.mkdtempSync(path.join(fs.realpathSync.native(os.tmpdir()),'bfs-sv-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true,maxRetries:5}));
 return root;
}
function profile(t){
 const root=directory(t),db=path.join(root,'workspace.sqlite'),store=new NotesStore(db);
 assert.equal(store.upgradeSnapshot,undefined);
 const id=store.createDraft().id;
 store.db.exec('PRAGMA user_version=3');store.close();
 fs.mkdirSync(path.join(root,'draft-images'));
 fs.writeFileSync(path.join(root,'draft-images','memo.png'),'copy me');
 fs.writeFileSync(path.join(root,'external.png'),'external');
 return {root,db,id};
}
test('SV01–10 upgrade once, verify rollback into a clean directory with managed files, leave live DB untouched',t=>{
 const {root,db,id}=profile(t),store=new NotesStore(db);
 const before=store.upgradeSnapshot;
 try{
  assert.equal(store.db.prepare('PRAGMA user_version').get().user_version,4);
  assert.equal(store.draft(id).id,id);
  const to=path.join(root,'check');
  assert.ok(stageRollback(before,to)>=3);
  const prior=new(require('node:sqlite').DatabaseSync)(path.join(to,'workspace.sqlite'),{readOnly:true});
  try{
   assert.equal(prior.prepare('PRAGMA user_version').get().user_version,3);
   assert.equal(prior.prepare('SELECT id FROM note_drafts').get().id,id);
  }finally{prior.close();}
  assert.equal(fs.readFileSync(path.join(to,'draft-images','memo.png'),'utf8'),'copy me');
  assert.ok(!fs.existsSync(path.join(to,'external.png')));
  assert.throws(()=>stageRollback(before,to),/新/);
  fs.appendFileSync(path.join(before,'draft-images','memo.png'),'changed');
  const other=path.join(root,'tampered');
  assert.throws(()=>stageRollback(before,other),/快照/);
  assert.ok(!fs.existsSync(other));
 }finally{store.close();}
 const next=new NotesStore(db);try{assert.equal(next.upgradeSnapshot,undefined);}finally{next.close();}
});
test('SV11 inconsistent snapshot destination prevents the upgrade',t=>{
 const {root,db}=profile(t);
 fs.writeFileSync(path.join(root,'upgrade-snapshots'),'blocked');
 assert.throws(()=>new NotesStore(db));
 const before=new(require('node:sqlite').DatabaseSync)(db,{readOnly:true});
 try{assert.equal(before.prepare('PRAGMA user_version').get().user_version,3);}finally{before.close();}
});
test('SV12 rollback refuses non-managed paths and incomplete copies',t=>{
 const {root,db}=profile(t),s=new NotesStore(db);
 const dir=s.upgradeSnapshot;s.close();
 const file=path.join(dir,'manifest.json'),m=JSON.parse(fs.readFileSync(file));
 m.entries.push({key:'draft-images/../external.png',dir:true});
 fs.writeFileSync(file,JSON.stringify(m));
 assert.throws(()=>stageRollback(dir,path.join(root,'out')),/位置/);
});
test('SV16–25 identical paragraphs keep independent formatting after editing headings or moving a whole paragraph',()=>{
 const old='一\nTitle\nTitle',mark={from:8,s:'Title',kind:'h1',spans:[{style:{fontSize:'22px'},children:['Title']}]};
 const [changed]=remap(old,'一\nTitle\nTitle 2',[mark]);
 assert.equal(changed.s,'Title 2');assert.equal(changed.spans[0].children[0],changed.s);
 assert.equal(changed.spans[0].style.fontSize,'22px');
 assert.equal(remap(old,'新\n'+old,[mark])[0].from,10);
 assert.equal(remap(old,'Title\nTitle',[mark])[0].from,6);
 assert.equal(mark.spans[0].children[0],'Title');
});
test('SV26–35 image offsets, emoji, explicit deletion, and ambiguous edits',()=>{
 const old=withImages('a😀b',[{offset:1}]),after=withImages('ba🥲b',[{offset:2}]);
 const mark={from:41,s:'😀b',spans:['😀','b']};
 const [mapped]=remap(old,after,[mark]);
 assert.equal(mapped.from,42);assert.equal(mapped.spans.join(''),'🥲b');
 assert.deepEqual(remap('a\nb\nc','a\nc',[{s:'b',from:2}]),[]);
 assert.throws(()=>remap('a\nb','a\ny\nz',[{s:'b',from:2}]),/原稿/);
 assert.throws(()=>remap('a','b',[{s:'a',from:0,spans:['stale']}]),/原稿/);
});
test('SV56–63 root groups suggest one exact match without changing the source or selecting an option',()=>{
 const values=['T10/src','T2/src','API','T2','T10','API/v10','API/v2','API/v2/extra','API'],copy=values.slice();
 const groups=zip.rootGroups(values,'C:\\work\\api\\');
 assert.deepEqual(groups,[['建議來源',['API']],['第一層',['T2','T10']],['其他目錄',['API/v2','API/v2/extra','API/v10','T2/src','T10/src']]]);
 assert.deepEqual(copy,values);
 assert.ok(!zip.rootGroups(values,'/root/MyAPI').some(([g])=>g==='建議來源'));
});
test('SV81–95 display cache never crosses source commands or includes an apply token',()=>{
 const job={id:'A',source:'a',target:'b',cmd:'*.zip',track:'first'},cache=zip.snapshots();
 cache.put(job,{token:'secret',rows:[{relative:'file',review:{kind:'merged'}}]},2);
 assert.equal(cache.read({...job,cmd:'other'}),undefined);
 assert.equal(cache.read({...job,track:'second'}),undefined);
 assert.ok(!JSON.stringify(cache.read(job)).match(/secret|merged/));
});
test('SV126–140 estimate 24 images without reading their bytes, report folder links and oversize files',t=>{
 const root=directory(t),attachments=[];
 for(let i=0;i<24;i++){
  const file=path.join(root,i+'.png');fs.writeFileSync(file,'');fs.truncateSync(file,2*1024*1024);
  attachments.push({type:'file',image:true,path:file});
 }
 const data={drafts:[{data:{attachments}}]},doc={records:[]};
 assert.deepEqual(packAssets(doc,data,false,true),{bytes:24*1024*1024,packed:12,omitted:12});
 attachments.splice(1,23,{type:'folder',path:root});
 fs.truncateSync(attachments[0].path,8*1024*1024+1);
 assert.equal(packAssets(doc,data,false,true).omitted,2);
 assert.equal(packAssets(doc,data).omitted.length,2);
});
