'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {NotesStore}=require('../src/notes-store');
const {DraftNotes}=require('../src/draft-notes');
const {handlers,layout}=require('../src/draft-workspace');
const m=require('../src/sticker-content');
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64');
const at=(row,at)=>({row,at});
const sample={type:'text',body:'Testing',layout:{rich:true,refs:[],tags:['demo'],marks:[
 {s:'Testing',from:0,align:'right',block:'task',done:true,spans:[{tag:'b',title:'',style:{},children:['Testing']}]}
]}};
function fixture(t){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'bfs-content-'));
 const db=new NotesStore(path.join(root,'data.db'));
 t.after(()=>{db.close();fs.rmSync(root,{recursive:true,force:true,maxRetries:5});});
 const app=new DraftNotes({store:()=>db,imageDir:path.join(root,'draft-images'),settings:()=>({}),
  nativeImage:{createFromBuffer:bytes=>({isEmpty:()=>false,toPNG:()=>bytes})}});
 const draft=db.createDraft(),d=db.saveDraft(draft.id,draft.version,sample);
 return {root,app,db,d,panel:handlers(()=>app,{})};
}
test('panel image tokens count 40 UTF-16 units, while storage offsets exclude every token',()=>{
 const result=m.insert(sample,at(0,1),[1,0]);
 assert.deepEqual(result.refs,[{index:1,offset:1},{index:0,offset:1}]);
 assert.equal(result.marks.at(-1).from,81);
 assert.equal(result.marks.at(-1).s,'esting');
 const rows=m.unpack({...result,body:sample.body});
 const joined=m.replace(rows,at(0,1),at(2,0),'');
 assert.deepEqual(m.pack(joined,true),{body:'Testing',refs:[],marks:sample.layout.marks,rich:true});
});
test('nested spans remain bounded text through paragraph edits and partial highlight',()=>{
 const r=m.unpack({body:'😀中文\n第二行'});
 assert.throws(()=>m.replace(r,at(0,1),at(0,1),[{index:0}]),/圖文/);
 const style={color:'#000000',backgroundColor:'#ffeb80'};
 r[0]=m.format(r[0],2,4,style);
 assert.equal(r[0].mark.spans[0],'😀');
 const inserted=m.replace(r,at(0,3),at(0,3),'插入');
 const edited=m.pack(inserted,true);
 assert.equal(edited.body,'😀中插入文\n第二行');
 assert.deepEqual(edited.marks[0].spans[1].children,['中插入文']);
 const split=m.replace(inserted,at(0,3),at(0,3),'\n');
 assert.deepEqual(m.pack(split,true).marks.map(x=>x.from),[0,4]);
 const clear=m.format(inserted[0],2,6,null);
 assert.equal(clear.mark.spans,undefined);
});
test('special drafts retain their existing editor and no hidden metadata enters the projection',()=>{
 for(const d of [{layout:{md:true}},{layout:{code:true}},{type:'list'},{body:'one\r\ntwo'},
   {layout:{marks:[{s:'different',from:0}]}},{body:'|a|b|\n|---|---|'}])
  assert.equal(m.project({...sample,...d}),null);
 assert.deepEqual(Object.keys(m.project(sample)),['rich','refs','marks']);
 assert.throws(()=>m.insert(sample,at(0,99),[0]),/圖文/);
});
test('24 native PNG inserts round trip through the real panel and stale or invalid writes leave no file',t=>{
 const {app,d,db,panel}=fixture(t);
 let saved=d;
 for(let i=0;i<24;i++)saved=app.paste(d.id,saved.version,png,(draft,indices)=>m.insert(draft,at(i,i?0:1),indices));
 const fresh=panel.panelRead(d.id),files=()=>fs.readdirSync(path.join(app.imageDir,d.id));
 assert.equal(fresh.version,d.version+24);
 assert.ok(fresh.attachments.every(f=>f.key.length===32));
 assert.equal(fresh.layout.refs.length,24);
 assert.ok(fresh.layout.refs.every(r=>r.offset===1));
 assert.deepEqual(fresh.layout.tags,['demo']);
 assert.equal(fresh.layout.marks.at(-1).from,961);
 assert.equal(files().length,24);
 assert.throws(()=>app.paste(d.id,fresh.version,png),/24 張/);
 assert.throws(()=>app.paste(d.id,d.version,png),/已變更/);
 assert.equal(db.draft(d.id).version,fresh.version);
 assert.equal(files().length,24);
});
test('failed atomic insertion removes only its newly created file',t=>{
 const {app,d,db}=fixture(t);
 assert.throws(()=>app.paste(d.id,d.version,png,()=>({refs:[{index:1,offset:1}]})),/引用/);
 assert.deepEqual(fs.readdirSync(path.join(app.imageDir,d.id)),[]);
 assert.deepEqual(db.draft(d.id),d);
});
test('mixed local drop links pictures at the caret and leaves other files in the gallery',async t=>{
 const {app,d,root}=fixture(t);
 const img=path.join(root,'sample.png'),text=path.join(root,'sample.txt');
 fs.writeFileSync(img,png);fs.writeFileSync(text,'sample');
 const s=await app.attach(d.id,d.version,[text,img,img],'link',(draft,indices)=>m.insert(draft,at(0,1),indices));
 assert.deepEqual(s.layout.refs,[{offset:1,index:1}]);
 assert.equal(s.attachments.length,2);assert.ok(fs.existsSync(img));
 assert.throws(()=>layout({refs:[{index:0,offset:1}]},d.body,s.attachments),/引用/);
});
test('file and UNC locations are limited to whole lines or quoted paths and retain source positions',()=>{
 const body='https://example.org\nC:\\My Files\\note.txt\n\\\\server\\share\\Project Team\\report.pdf\nsee "D:\\a b.png" here\n\\\\?\\C:\\data\nnot E:\\Test\n';
 const paths=m.paths(body);
 assert.deepEqual(paths.map(x=>x.text),['C:\\My Files\\note.txt','\\\\server\\share\\Project Team\\report.pdf','D:\\a b.png']);
 for(const l of paths)assert.equal(body.slice(l.start,l.start+l.text.length),l.text);
 assert.equal(m.paths('C:\\A\n'.repeat(205)).length,200);
});

test('Plan C preserves mixed links, query strings, drive and UNC text and per-kind indices',()=>{
 const web=require('../src/web-link-model');
 const first='https://example.org/p/one?x=one&y=two#last',second='https://example.org/g/team-notes/c/abcdef0123456789-ab1';
 const unc='\\\\server\\group folder\\report.pdf',drive='D:\\file notes\\spec.txt';
 const body='查閱 '+first+'\n'+unc+'\n請讀 "'+drive+'"\n'+second;
 const found=m.inlineLinks(body,web);
 assert.deepEqual(found.map(l=>[l.kind,l.index,l.text]),[['url',0,first],['path',0,unc],['path',1,drive],['url',1,second]]);
 for(const l of found)assert.equal(body.slice(l.start,l.start+l.text.length),l.text);
 assert.equal(m.shortName(found[3]).title,'team notes · example.org');
 assert.equal(m.shortName(found[1]).title,'report.pdf');
 assert.deepEqual(m.inlineLinks('javascript:noop()\nhttps://me:secret@example.org\n\\\\?\\C:\\test',web),[]);
 assert.equal(m.pack(m.unpack({body}),false).body,body);
});

test('labels and plain text apply to the exact target, not the row, and survive reopening just that pin',t=>{
 const display=require('../src/sticker-link-display');
 const {NotesToolsStore}=require('../src/notes-tools-store');
 const file=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'bfs-label-')),'workspace-tools.json');
 t.after(()=>fs.rmSync(path.dirname(file),{recursive:true,force:true}));
 const a='https://example.org/p/?a=123456',b='https://example.org/p/?a=123457',body=a+'\n'+b;
 const {randomUUID}=require('node:crypto'),id=randomUUID(),second=randomUUID();
 const store=new NotesToolsStore(file);
 for(const pin of [id,second])store.setFileStickerPin({kind:'draft',id:pin},true);
 const named=display.change({compact:true},body,a,{label:'  研發文件  '});
 const rule=display.change(named,body,b,{plain:true});
 store.setStickerDisplay(id,rule);
 const pins=new NotesToolsStore(file).get().fileStickerPins;
 assert.deepEqual(pins[0],{kind:'draft',id:second});
 assert.equal(pins[1].display.compact,true);
 assert.equal(fs.readFileSync(file,'utf8').includes('example.org'),false);
 assert.deepEqual(display.view(pins[1].display,b+'\n'+a).styles,[{text:b,plain:true,label:''},{text:a,plain:false,label:'研發文件'}]);
 assert.deepEqual(display.view(rule,'https://example.org/p/?a=123458').styles,[]);
 assert.equal(display.change({...named,compact:false},body,a,{label:''}),undefined);
 assert.throws(()=>display.change(rule,body,'not supplied',{label:'replacement'}),/變更/);
 for(const value of ['x'.repeat(81),true,'fake\nlabel','text\u202eexe'])assert.throws(()=>display.change(rule,body,a,{label:value}),/顯示名稱/);
 store.setFileStickerPin(pins[1],false);
 assert.throws(()=>store.setStickerDisplay(id,rule),/取消釘選/);
 assert.equal(new NotesToolsStore(file).get().fileStickerPins.length,1);
});
test('compact labels are optional and the default and existing footer preferences round-trip',()=>{
 const {settings,filePins}=require('../src/desktop-sticker-model');
 const id=require('node:crypto').randomUUID();
 assert.deepEqual(filePins([{kind:'draft',id,display:{compact:'bad',rules:[{}]}}]),[{kind:'draft',id}]);
 for(const statusMode of ['auto','editing','always']){
  const prefs=settings({statusMode,showCount:false},true);
  assert.equal(settings(prefs,true).statusMode,statusMode);
  assert.equal(settings(prefs,true).showCount,false);
 }
});
