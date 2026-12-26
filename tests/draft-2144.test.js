'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {EventEmitter}=require('node:events');
const {pageURL}=require('../src/ipc-sender');
const {register}=require('../src/workspace-gallery');
const {relink}=require('../src/draft-tags');
const {layout}=require('../src/draft-workspace');
const table=require('../src/notes-table-state');
const html=readFileSync(require.resolve('../src/draft-notes.html'),'utf8');

test('V01–30 matrix retains every earlier ID and four examples per improvement',()=>{
 const doc=readFileSync(require.resolve('../docs/ui/DRAFT_2144.md'),'utf8');
 const prior=readFileSync(require.resolve('../docs/ui/DRAFT_2143.md'),'utf8');
 const ids=s=>s.split('## 情境矩陣').at(-1).trim().split('\n').filter(x=>x.startsWith('|')).slice(2).map(x=>x.split('|')[1]);
 const result=ids(doc);
 assert.equal(result.length,450);assert.equal(new Set(result).size,450);
 assert.deepEqual(result.slice(0,330),ids(prior));
 for(let k=1;k<=60;k++)assert.ok(result.includes('DN'+String(k).padStart(2,'0')));
 assert.ok(result.includes('UI16'));
 for(let k=1;k<=30;k++)for(const j of 'ABCD')assert.ok(result.includes('V'+String(k).padStart(2,'0')+j));
 for(const n of ['ui','pick','tag','work','gallery','cases'])assert.ok(html.includes('draft-'+n+'-2144.js'));
 assert.ok(html.includes("script-src 'self'")&&!html.includes('unsafe-inline'));
});

test('V02/V18 previously customized and empty orders remain distinguishable',()=>{
 const pages=['draft-page-tab','tags-page-tab','tab-notes','tab-favorites'];
 const pins=['tags-page-tab','tab-favorites','draft-page-tab'];
 assert.deepEqual(table.headerPins({pins:[...pins,pins[0],'stale']},pages),pins);
 assert.deepEqual(table.headerPins({pinsConfigured:true,pins:[]},pages),[]);
});

test('V07/V08 reject external layer sources even during selected image import',()=>{
 const item={kind:'image',x:0,y:0,w:320,h:240,rot:0,name:'旅程',color:'#ffffff'};
 const parse=src=>layout({boards:[{index:0,board:{grid:false,snap:true,bg:'#ffffff',items:[{...item,src}]}}]},'',[{image:true}]);
 for(const src of ['file:///c:/img.png','https://example.invalid/i','data:image/svg+xml,abc','data:image/webp;base64,AA=='])assert.throws(()=>parse(src));
});

test('V19/V23 roll back both external tag edits if the workspace revision changes',()=>{
 const data={items:[{id:'F',tags:['海岸']}],everythingSearches:[{id:'T',tags:['海岸'],revision:4}]};
 let current=structuredClone(data),notify=0;
 const store={get:()=>({revision:3,document:{records:[{id:'W',tags:['海岸']}]}}),change(){throw Error('stale');}};
 const deps={store,favorites:{read:()=>structuredClone(current),write:x=>{current=x;}},tracking:{cache:new Map([['T',true]])},notesChanged(){notify++;},notifyFavorites(){notify++;}};
 const changes=['workspace','fav','track'].map((scope,i)=>({id:'WFT'[i],scope,before:['海岸'],tags:['旅行']}));
 assert.throws(()=>relink(changes,deps),/stale/);
 assert.deepEqual(current,data);assert.equal(notify,0);assert.equal(deps.tracking.cache.size,1);
});

test('V03/V15 only the verified read-only gallery can expose a prepared image and only once',async()=>{
 const channels={},children=new Set();
 const host=Object.assign(new EventEmitter(),{isDestroyed:()=>false,getContentSize:()=>[800,600],webContents:{focus(){}},contentView:{
  addChildView(view){assert.ok(!children.has(view));children.add(view);},removeChildView:view=>children.delete(view)
 }});
 let created;
 class View{
  constructor({webPreferences}){
   assert.ok(webPreferences.sandbox&&webPreferences.contextIsolation&&!webPreferences.nodeIntegration);
   created=this;
   this.webContents=Object.assign(new EventEmitter(),{mainFrame:{url:pageURL('draft-notes.html')},loadURL:async()=>{},focus(){},isDestroyed:()=>false,close(){}});
  }
  setBackgroundColor(){}
  setBounds(rect){this.bounds=rect;}
 }
 const handle=(key,fn)=>{channels[key]=fn;};
 register({handle,ipcMain:{handle},WebContentsView:View,main:()=>host,secure(){},settings:()=>({}),assets(){}});
 const read=channels['notes-gallery-content'];
 await assert.rejects(channels['notes-gallery']({},[{source:'file:///invalid',name:'x'}],0));
 await channels['notes-gallery']({},[{source:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMB/WhBZnYAAAAASUVORK5CYII=',name:'時刻.png'}],0);
 try{
  const event={sender:created.webContents,senderFrame:created.webContents.mainFrame};
  assert.equal(children.size,0);
  assert.throws(()=>read({...event,senderFrame:{...event.senderFrame}},'ready'));
  assert.throws(()=>read(event,'write'));
  read(event,'ready');read(event,'ready');assert.ok(children.has(created));
  assert.equal(created.bounds.width,800);
  read(event,'dismiss');await new Promise(setImmediate);
  assert.equal(children.size,0);assert.throws(()=>read(event,'images'));
 }finally{host.emit('closed');}
});
