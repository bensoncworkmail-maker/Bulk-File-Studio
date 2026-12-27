'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
const tick=async()=>{for(let i=0;i<8;i++)await new Promise(setImmediate);};
// Exercise the production renderer with an IPC boundary. Actual layout, zoom, keyboard and
// focus are checked in build/draft-electron.cjs against the packaged page and real preload.
function fixture(){
 const calls=[],events=new Map(),elements={},warnings=[];
 const document={body:{},getElementById:id=>elements[id]??={hidden:true,addEventListener(){}},querySelector:()=>null,querySelectorAll:()=>[],
  addEventListener:(name,handler)=>events.set(name,handler)};
 const draft={id:crypto.randomUUID(),version:1,title:'Note',body:'Text',type:'text',items:[],attachments:[]};
 let settings,stickerUpdate;
 const api={onSurface(){},tagSnapshot:async()=>({records:[],others:[]}),data:async()=>({drafts:[draft],sheets:[],preferences:{draftDropMode:'link'}}),schedule:async()=>[],
  panelRead:async()=>structuredClone(draft),pathForFile:file=>file.path,onClose(){},onSelect(){},onStickerPins(){},
  onSettings:fn=>settings=fn,onStickerBodySaved:fn=>stickerUpdate=fn,inspect:async()=>({size:30}),
  attach:async(...args)=>{calls.push(args);draft.version++;draft.attachments=[{key:'a',path:'/managed/a.txt',type:'file',managed:true,originalPath:args[2][0]}];return structuredClone(draft);}};
 const window={draftContent:require('../src/draft-content'),draftAPI:api,addEventListener(){}};
 const context=vm.createContext({studioPages:require('../src/studio-pages'),innerWidth:1366,innerHeight:860,localStorage:{getItem(){},setItem(){}},structuredClone,window,document,ResizeObserver:class{observe(){}},pics:{},icons:{File:''},setTimeout,clearTimeout,console});
 const run=script=>vm.runInContext(script,context);
 for(const f of ['ui-base','editor','attachments','flows','scenarios','actions','smart','ocr','extra','reading','layout','canvas','code','proof','tours','advanced','rich','grid','selection','controls','modules','examples','native-pages','ui-2144','pick-2144','tag-2144','work-2144','gallery-2144','cases-2144','header','output','sample-pages','cases-2145'])run(fs.readFileSync(require.resolve('../src/draft-'+f+'.js'),'utf8'));
 context.drawCoast=context.scheduleArt=()=>'';context.raster=async()=>'';
 run('loadImage=async()=>({})');
 context.warn=(...m)=>warnings.push(m);
 run('render=list=toolbar=rightPane=status=split=panel=toast=showConflict=()=>{};problem=warn');
 run(fs.readFileSync(require.resolve('../src/draft-notes-ui.js'),'utf8'));
 return {calls,draft,api,run,warnings,events,settings:s=>settings(s),stickerUpdate:value=>{Object.assign(draft,value);stickerUpdate(draft);}};
}
test('draft drop selector defaults to links and forwards the explicit copy or move choice',async()=>{
 const h=fixture();await tick();assert.equal(h.run('fmode()'),'link');
 h.run("act('dm:copy')");assert.match(h.run("dropHint(fmode())"),/保留原位置/);
 const transfer={types:['Files'],files:[{path:'/source/a.txt'}]};
 h.events.get('dragover')({dataTransfer:transfer,preventDefault(){}});assert.equal(transfer.dropEffect,'copy');
 h.events.get('drop')({dataTransfer:transfer,preventDefault(){}});await tick();
 assert.equal(h.calls[0][3],'copy');assert.deepEqual(Array.from(h.calls[0][2]),['/source/a.txt']);
 assert.match(h.run('fileRow(doc.files[0])'),/草稿儲存位置：.*\n原位置：/);
 h.settings({draftDropMode:'move'});assert.equal(h.run('fmode()'),'move');assert.match(h.run("dropHint(fmode())"),/確認/);
});
test('draft attachment warnings remain visible after a completed file transfer',async()=>{
 const h=fixture();await tick();const attach=h.api.attach;
 h.api.attach=async(...args)=>({...await attach(...args),attachmentWarning:'部分來源未移除'});
 h.run("act('dm:move')");h.events.get('drop')({dataTransfer:{types:['Files'],files:[{path:'/source/a.txt'}]},preventDefault(){}});await tick();
 assert.equal(h.calls[0][3],'move');assert.equal(h.warnings[0][1],'部分來源未移除');
});
test('draft editor receives sticker saves and preserves local text on a conflict until reloading',async()=>{
 const h=fixture();await tick();
 h.stickerUpdate({body:'便條儲存',version:2});await tick();assert.equal(h.run('doc.body'),'便條儲存');
 h.stickerUpdate({version:3,attachments:[{key:'a',path:'/source/便條附件.txt',type:'file'}]});await tick();
 assert.match(h.run('fileRow(doc.files[0])'),/便條附件.txt/);
 h.run("doc.body='另一段未儲存的文字';doc.rev++");
 h.stickerUpdate({body:'後來內容',version:4});await tick();
 assert.equal(h.run('doc.body'),'另一段未儲存的文字');assert.equal(h.run('conflict.body'),'後來內容');
 await h.run("resolveNative('confirmed')");
 assert.equal(h.run('doc.body'),'後來內容');assert.equal(h.run('conflict'),null);
});
test('inline image references are offset metadata, not sticker text or a free path',async()=>{
 const h=fixture();await tick();
 const data=h.run("doc.files=[{kind:'image',id:'img1',path:'/a.png',name:'a.png'}];doc.body='A'+marker('img1')+'B'+marker('img1');toStore(doc)");
 assert.equal(data.body,'AB');assert.equal(data.layout.refs[1].offset,2);assert.doesNotMatch(JSON.stringify(data),/\/a.png/);
});
