'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {NotesStore}=require('../src/notes-store');
const {DraftNotes}=require('../src/draft-notes');
const {layout,handlers}=require('../src/draft-workspace');
const {positions,cut,caption}=require('../src/draft-content');
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64');
function fixture(t){
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'draft-view-'));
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
test('DN07/12 Q01 adjacent anchors, unrelated insertions and supplementary characters',()=>{
 assert.deepEqual(positions('甲乙丙','前甲乙丙',[1,1,2,3]),[2,2,3,4]);
 assert.deepEqual(positions('甲乙丙丁','首甲乙中丙丁末',[1,3]),[2,5]);
 assert.deepEqual(positions('甲乙','😀甲乙',[1]),[3]);
 assert.deepEqual(positions('甲乙','',[0,1,2]),[0,0,0]);
 assert.equal(caption('','\n# 會議\n內容','','',false,''),'會議');
 assert.equal(caption('','',null,Date.now(),false,'附件.pdf'),'附件.pdf');
});
test('DN07/11/12/22 Q02 formats and source survive sticker edits, conversion and database reopen',t=>{
 const {panel,app,d,input,store,file}=fixture(t);
 const copy=panel.duplicate(d.id,d.version,{...input,layout:{...input.layout,backupOf:d.id,originTitle:'原稿'}});
 assert.notEqual(copy.attachments[0].path,d.attachments[0].path);
 const saved=app.save(d.id,d.version,{title:'',body:'前甲乙'});
 const other=new NotesStore(file);
 try{
  assert.deepEqual(other.draft(d.id).layout.refs,input.layout.refs.map(r=>({...r,offset:r.offset+1})));
  assert.deepEqual(other.draft(copy.id).layout.refs,input.layout.refs);
  assert.equal(other.draft(copy.id).layout.backupOf,d.id);
  assert.equal(other.draft(copy.id).layout.originTitle,'原稿');
 }finally{other.close();}
 assert.throws(()=>panel.savePanel(d.id,d.version,input),/變更/);
 assert.equal(store.draft(d.id).version,saved.version);
 assert.deepEqual(fs.readFileSync(copy.attachments[0].path),png);
});
test('I01–I06 old image metadata remains optional, invalid coordinates and fabricated labels fail closed',()=>{
 const ref={index:0,offset:0},check=v=>layout({refs:[{...ref,...v}]},'😀',[{path:'測試.png'}]);
 assert.deepEqual(check({}).refs,[ref]);
 for(const v of [{width:14},{width:101},{width:15.5},{width:'25'},{align:'auto'},{offset:1},{index:1}])assert.throws(()=>check(v));
 assert.throws(()=>layout({backupOf:'bogus',originTitle:'fake'},'',[]));
 assert.throws(()=>layout({refs:[ref]},'',[{path:'測試.txt'}]));
});
test('DN09 Q05/06 reminder preserves initial spaces and does not split a UTF-16 pair',t=>{
 const {app,d}=fixture(t);
 const before='  '+'文'.repeat(3997);
 let row=d;
 for(const tail of ['界','界外','😀']){
  row=app.save(d.id,row.version,{title:'',body:before+tail});
  const data=app.remind(row.id,row.version,{fromPanel:true}).standalone;
  assert.equal(data.body,before+(tail==='😀'?'':'界'));
  assert.ok(data.body.isWellFormed());
  assert.equal(cut(row.body,4000),data.body);
 }
});
test('DN08 Q03/04 reject stale preview, undo failed copies, retry commits exactly once',async t=>{
 const {app,store,d,profile}=fixture(t);
 const sheet=store.saveSheet({name:'收件匣',fields:[]}).document.sheets.at(-1);
 const row=app.save(d.id,d.version,{title:'',body:'# 報告\n摘要'});
 const review={title:'報告',notes:row.body,revision:store.get().revision};
 const send=preview=>app.send(row.id,row.version,sheet.id,'',false,{},'copy','keep',preview);
 await assert.rejects(send({...review,title:'過期'}),/重新預覽/);
 store.saveSheet({name:'其他',fields:[]});
 await assert.rejects(send(review),/工作區已變更/);
 const files=()=>fs.readdirSync(profile,{recursive:true}).filter(f=>f.endsWith('.png'));
 const current=files(),save=store.saveRecord;
 review.revision=store.get().revision;
 store.saveRecord=()=>{throw Error('模擬失敗');};
 try{await assert.rejects(send(review),/模擬失敗/);}finally{store.saveRecord=save;}
 assert.deepEqual(files(),current);
 assert.equal(store.get().document.records.length,0);
 assert.equal(store.draft(d.id).version,row.version);
 const saved=await send(review);
 assert.equal(saved.record.title,review.title);assert.equal(saved.record.notes,row.body);
 assert.deepEqual(fs.readFileSync(saved.record.files[0]),png);
 await assert.rejects(send(review),/工作區已變更/);
 assert.equal(store.get().document.records.length,1);
});
test('DN10/13 O08 source bytes, selection whitelist, local assets and isolated storage',async t=>{
 const {panel,d,store}=fixture(t);
 const read=(op,args)=>panel.inspect(d.id,d.version,0,op,args);
 const source=await read('source');
 assert.deepEqual(Buffer.from(source.data.split(',')[1],'base64'),png);
 await assert.rejects(read('ocr',{lang:'invalid',data:source.data}),/語言/);
 await assert.rejects(read('ocr',{lang:'eng',data:'file:///not-a-crop'}),/圖片/);
 await assert.rejects(panel.inspect(d.id,d.version+1,0,'source'),/變更/);
 const {wasm,model}=panel.scanAssets();
 assert.ok(WebAssembly.validate(wasm)&&model.byteLength>100000);
 const v=store.get().revision;
 assert.equal(panel.probe(),true);assert.equal(store.get().revision,v);
});

test('UD56–75 24 pasted PNGs survive panel save, undo, reopen and workspace copy, with both caps enforced',async t=>{
 const {app,panel,store,d,file,profile}=fixture(t);
 let row=panel.panelRead(d.id);
 while(row.attachments.length<24)row=app.paste(d.id,row.version,png);
 const files=()=>fs.readdirSync(profile,{recursive:true}).filter(f=>f.endsWith('.png'));
 assert.equal(files().length,24);
 assert.throws(()=>app.paste(d.id,row.version,png),/24 張/);
 assert.equal(files().length,24);
 assert.equal(store.draft(d.id).version,row.version);
 const all=panel.panelRead(d.id),keys=all.attachments.map(a=>a.key);
 const save=(version,ids)=>panel.savePanel(d.id,version,{keys:ids,title:'圖集',body:'交付',items:[],type:'text',layout:{refs:[],tags:[],names:ids.map((_,i)=>'圖'+i+'.png')}});
 const reduced=save(all.version,keys.slice(0,23));
 assert.equal(reduced.attachments.length,23);
 const restored=save(reduced.version,keys);
 assert.equal(restored.attachments.length,24);
 assert.throws(()=>save(restored.version,keys.with(-1,'unknown')),/附件/);
 const other=new NotesStore(file);
 try{assert.deepEqual(other.draft(d.id).attachments,store.draft(d.id).attachments);}finally{other.close();}
 const sheet=store.saveSheet({name:'圖集',fields:[]}).document.sheets.at(-1);
 const result=await app.send(d.id,restored.version,sheet.id,'',false,{},'copy','keep',{title:'圖集',notes:'交付',revision:store.get().revision});
 assert.equal(result.copiedAttachments,24);
 assert.equal(new Set(result.record.files).size,24);
 for(const link of result.record.files)assert.deepEqual(fs.readFileSync(link),png);
 const paths=Array.from({length:25},(_,i)=>{const name=path.join(profile,'file'+i+'.txt');fs.writeFileSync(name,'x');return name;});
 const full=await app.attach(d.id,restored.version,paths.slice(0,24),'link');
 assert.equal(full.attachments.length,48);
 await assert.rejects(app.attach(d.id,full.version,paths.slice(-1),'link'),/48/);
 assert.equal(store.draft(d.id).attachments.length,48);
});
