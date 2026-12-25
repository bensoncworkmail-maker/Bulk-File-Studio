'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {NotesStore}=require('../src/notes-store');
const {DraftNotes}=require('../src/draft-notes');
const {handlers}=require('../src/draft-workspace');
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64');

async function fixture(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'draft-214-')),profile=path.join(dir,'profile');
 fs.mkdirSync(profile);
 const store=new NotesStore(path.join(profile,'workspace.sqlite'));
 t.after(()=>{store.close();fs.rmSync(dir,{recursive:true,force:true,maxRetries:5});});
 const dialog={showSaveDialog:async()=>({filePath:dialog.dest})};
 const app=new DraftNotes({store:()=>store,profile,dialog,imageDir:path.join(profile,'draft-images'),
  settings:()=>({draftAfterTransfer:'keep'}),onSent(){},onError(e){throw e;}});
 const service=handlers(()=>app,{}),initial=store.createDraft(),source=path.join(dir,'img.png');
 fs.writeFileSync(source,png);
 await app.attach(initial.id,initial.version,[source],'link');
 const row=service.panelRead(initial.id),input={title:'圖片',type:'text',body:'',items:[],keys:[row.attachments[0].key],
  layout:{tags:['草稿','草稿'],md:true,names:['photo.png'],refs:[{index:0,offset:0}]}};
 const d=service.savePanel(row.id,row.version,input);
 return {dir,profile,store,dialog,app,service,source,d,input};
}

test('DN01 image-only export roundtrips the image and package, refuses text, source and profile',async t=>{
 const {dir,profile,dialog,service,source,d}=await fixture(t);
 const save=(kind,file)=>{dialog.dest=file;return service.output(d.id,d.version,{kind,index:0,name:'測試'});};
 const file=path.join(dir,'save.png'),zip=path.join(dir,'archive.zip');
 await assert.rejects(save('txt',file),/沒有可匯出/);
 await assert.rejects(save('pic',source),/以外/);
 await assert.rejects(save('pic',path.join(profile,'out.png')),/以外/);
 await assert.rejects(save('pic',zip),/格式不符/);
 await save('pic',file);
 assert.deepEqual(fs.readFileSync(file),png);
 assert.equal((await save('zip',zip)).omitted,0);
 const data=await require('jszip').loadAsync(fs.readFileSync(zip));
 assert.deepEqual(await data.file('attachments/photo.png').async('nodebuffer'),png);
 assert.match(await data.file('note.md').async('string'),/attachments\/photo\.png/);
 assert.deepEqual(JSON.parse(await data.file('draft.json').async('string')).layout.tags,['草稿']);
 fs.unlinkSync(source);assert.equal((await save('zip',zip)).omitted,1);
});

test('DN02 link and copy go to the selected sheet, missing attachment never deletes the draft',async t=>{
 const {app,store,source,d}=await fixture(t);
 const sheet=store.saveSheet({name:'轉入測試',fields:[]}).document.sheets.at(-1);
 const send=(mode,after='keep')=>app.send(d.id,d.version,sheet.id,'',false,{},mode,after);
 const original=await send('link'),duplicate=await send('copy');
 assert.equal(original.copiedAttachments,0);
 assert.equal(duplicate.copiedAttachments,1);
 const records=store.get().document.records;
 const location=id=>records.find(r=>r.id===id).fileLinks[0].path;
 assert.equal(location(original.id),source);
 assert.notEqual(location(duplicate.id),source);
 fs.unlinkSync(source);
 assert.deepEqual(fs.readFileSync(location(duplicate.id)),png);
 await assert.rejects(send('copy','delete'));
 assert.equal(store.draft(d.id).version,d.version);
 assert.equal(store.get().document.records.length,2);
});

test('DN03 and DN05 preserve opaque attachment handles only for the originating draft and window',async t=>{
 const {app,service,store,d,input,source}=await fixture(t);
 const other=store.createDraft();
 assert.throws(()=>service.savePanel(other.id,other.version,input),/附件已變更/);
 assert.throws(()=>service.savePanel(d.id,d.version,{...input,keys:[source]}),/附件已變更/);
 assert.throws(()=>service.savePanel(d.id,d.version,{...input,layout:{refs:[{index:0,offset:9}]}}),/圖片引用/);
 const duplicate=service.duplicate(d.id,d.version,input);
 assert.notEqual(duplicate.attachments[0].key,d.attachments[0].key);
 const updated=app.save(d.id,d.version,{title:'調整',body:'便條'});
 assert.throws(()=>service.savePanel(d.id,d.version,input),/變更/);
 assert.deepEqual(updated.layout.refs,d.layout.refs);
 app.window={};assert.throws(()=>service.savePanel(d.id,updated.version,input),/附件已變更/);
 assert.equal(store.draft(d.id).body,'便條');
});

test('S11 an unsaved editor can export a local recovery without changing the stored revision',async t=>{
 const {dialog,dir,store,d,service,input}=await fixture(t);
 dialog.dest=path.join(dir,'recovery.txt');
 const recovery={...input,body:'尚未寫入的編輯'};
 await service.output(d.id,d.version,{kind:'txt',name:'復原',suffix:'txt',recovery});
 assert.equal(fs.readFileSync(dialog.dest,'utf8'),recovery.body);
 assert.equal(store.draft(d.id).body,'');
 assert.equal(store.draft(d.id).version,d.version);
 await assert.rejects(service.output(d.id,d.version,{kind:'zip',recovery:{...recovery,keys:['other']}}),/附件已變更/);
});
