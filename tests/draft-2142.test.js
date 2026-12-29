'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {NotesStore}=require('../src/notes-store');
const {DraftNotes}=require('../src/draft-notes');
const {layout,handlers}=require('../src/draft-workspace');
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64');
function fixture(t){
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'draft-layout-'));
 const file=path.join(profile,'data.db'),store=new NotesStore(file);
 t.after(()=>{store.close();fs.rmSync(profile,{recursive:true,force:true,maxRetries:5});});
 const app=new DraftNotes({store:()=>store,profile,nativeImage:{createFromBuffer:bytes=>({isEmpty:()=>false,toPNG:()=>bytes})},imageDir:path.join(profile,'draft-images'),onStandaloneReminder:x=>x,
  settings:()=>({draftAfterTransfer:'keep'}),onSent(){},onError(e){throw e;}});
 const panel=handlers(()=>app,{}),first=store.createDraft();
 app.paste(first.id,first.version,png);
 const row=panel.panelRead(first.id);
 const input={title:'',type:'text',body:'甲乙',keys:[row.attachments[0].key],items:[],
  layout:{names:['map.png'],tags:['資料'],md:true,refs:[
   {index:0,offset:1,width:45,align:'right'},{index:0,offset:1,width:-1},{index:0,offset:2,width:90,align:'left'}]}};
 const d=panel.savePanel(row.id,row.version,input);
 return {panel,app,store,d,file,input,profile};
}
const {reconcile}=require('../src/draft-workspace');
const board={bg:'#ffffff',grid:true,snap:false,items:[
 {kind:'note',x:18,y:22,w:190,h:124,rot:9,color:'#443311',text:'海岸',size:20},
 {kind:'image',name:'圖',x:350,y:50,w:192,h:321,rot:-90,color:'#ffffff',src:'rail'}]};
function insert(input){
 const next=structuredClone(input);
 next.canvas={at:1,png};
 next.keys.push(null);
 next.layout.names.push('畫布.png');
 next.layout.refs.push({index:1,offset:2,width:40,x:20,fold:false});
 next.layout.boards=[{index:1,board:structuredClone(board)}];
 return next;
}
test('DN30–36, LP reference grouping, prior fold and relative position survive text sync',t=>{
 const {panel,d,input}=fixture(t);
 const v=input.layout;
 Object.assign(v,{packing:'single',picMode:'thumb',gap:20});
 for(let i=0;i<2;i++)Object.assign(v.refs[i],{width:41,x:4,group:'pair',even:2,priorFold:!!i,fold:false,solo:false});
 const next=panel.savePanel(d.id,d.version,input);
 const x=reconcile(next,'港甲乙',next.attachments);
 assert.equal(x.packing,'single');assert.equal(x.picMode,'thumb');assert.equal(x.gap,20);
 assert.deepEqual(x.refs,v.refs.map(r=>({...r,offset:r.offset+1})));
 assert.deepEqual(reconcile(next,'甲乙',[]).refs,[]);
});
test('LP invalid positions, flags or groups fail before storing an edit',t=>{
 const {panel,d,input}=fixture(t);
 for(const patch of [{x:56},{x:1.5},{x:-1},{x:4,width:-1},{fold:'false'},{group:'../file',even:2},{group:'test',even:4},{solo:1},{priorFold:null}]){
  const next=structuredClone(input);Object.assign(next.layout.refs[0],patch);
  assert.throws(()=>panel.savePanel(d.id,d.version,next),/排版/);
 }
 assert.equal(panel.panelRead(d.id).version,d.version);
});
test('DN44–50 DN58 code mode accepts only declared languages and excludes Markdown',t=>{
 const {panel,d,input}=fixture(t);
 for(const patch of [{code:true},{lang:'plsql/txt'},{picMode:'invalid'},{gap:40},{packing:'free'}])
  assert.throws(()=>layout({...input.layout,...patch},input.body,d.attachments),/排版/);
 Object.assign(input.layout,{md:false,code:true,lang:'plsql'});
 const row=panel.savePanel(d.id,d.version,input);
 assert.equal(row.layout.lang,'plsql');assert.equal(row.layout.code,true);
 assert.equal(reconcile(row,row.body,row.attachments).code,true);
});
test('CV draft write stores managed PNG and retains editable layers when remapping',t=>{
 const {panel,app,d,input}=fixture(t),payload=insert(input);
 const saved=panel.savePanel(d.id,d.version,payload);
 assert.deepEqual(saved.layout.boards[0].board,board);
 const file=saved.attachments[1].path;
 assert.ok(file.startsWith(app.imageDir+path.sep));assert.deepEqual(fs.readFileSync(file),png);
 assert.deepEqual(reconcile(saved,saved.body,saved.attachments.slice(1)).boards,[{index:0,board}]);
 assert.equal(reconcile(saved,saved.body,saved.attachments.slice(0,1)).boards,undefined);
 assert.throws(()=>panel.savePanel(d.id,d.version,payload));
 const copy=panel.duplicate(d.id,saved.version,{...input,layout:saved.layout,keys:saved.attachments.map(f=>f.key)});
 assert.deepEqual(copy.layout.boards,saved.layout.boards);
 assert.notEqual(copy.attachments[1].path,file);
});
test('CV invalid image sources, out-of-bounds layers and unowned images are rejected',t=>{
 const {panel,d,input}=fixture(t);
 for(const patch of [{kind:'script'},{src:'file:///source.png'},{src:'https://invalid.test/image'},{src:'data:image/svg+xml;base64,AA=='},{x:999},{w:1001},{rot:181},{color:'red;'}]){
  const next=insert(input);Object.assign(next.layout.boards[0].board.items[1],patch);
  assert.throws(()=>panel.savePanel(d.id,d.version,next),/排版/);
 }
 const other=insert(input);other.keys[0]='invented';
 assert.throws(()=>panel.savePanel(d.id,d.version,other),/不相符/);
 const next=insert(input);next.canvas.png=Buffer.from('plain');
 assert.throws(()=>panel.savePanel(d.id,d.version,next));
 assert.equal(panel.panelRead(d.id).attachments.length,1);
});
test('CV failed commit discards only the attempted image revision',t=>{
 const {panel,d,input,store}=fixture(t),next=insert(input);
 const folder=path.dirname(d.attachments[0].path),before=fs.readdirSync(folder);
 const original=store.saveDraft;
 try{
  store.saveDraft=()=>{throw Error('rollback');};
  assert.throws(()=>panel.savePanel(d.id,d.version,next),/rollback/);
 }finally{store.saveDraft=original;}
 assert.deepEqual(fs.readdirSync(folder),before);
 assert.deepEqual(fs.readFileSync(d.attachments[0].path),png);
});
test('DN57 selected image archive includes only the requested images, never duplicate or stale indices',async t=>{
 const {panel,d,input,app}=fixture(t),next=insert(input);
 const row=panel.savePanel(d.id,d.version,next);
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'draft-export-'));
 t.after(()=>fs.rmSync(dir,{force:true,recursive:true}));
 const filePath=path.join(dir,'gallery.zip');
 app.dialog={showSaveDialog:async()=>({filePath})};
 const save=selection=>panel.output(row.id,row.version,{selection,kind:'zip',name:'圖片'});
 for(const bad of [[],[1,1],[3],[-1],['0']])await assert.rejects(()=>save(bad),/所選圖片無效/);
 assert.ok(!fs.existsSync(filePath));
 await save([1]);
 const zip=await require('jszip').loadAsync(fs.readFileSync(filePath));
 assert.deepEqual(Object.keys(zip.files),['畫布.png']);
 assert.deepEqual(await zip.files['畫布.png'].async('nodebuffer'),png);
 app.dialog={showSaveDialog:async()=>({filePath:row.attachments[0].path})};
 await assert.rejects(()=>save([0]),/原始附件/);
});
