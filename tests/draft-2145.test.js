'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {EventEmitter}=require('node:events');
const menu=require('../src/studio-pages');
const {DraftSurface}=require('../src/draft-surface');
const {editor}=require('../src/draft-layout-model');
const source=name=>fs.readFileSync(require.resolve('../'+name),'utf8');

test('X06–12 every shortcut and overflow page is accessible and can only route to a real tab',()=>{
 const html=source('src/index.html');
 assert.deepEqual(menu.groups.flatMap(([,keys])=>keys).sort(),menu.keys.slice().sort());
 const known=require('../src/quick-actions-model').PAGES;
 for(const k of menu.keys){
  const id=menu.tabs[k];
  assert.ok(html.includes('id="'+id+'"'),id);
  assert.equal(menu.fromTab.get(id),k);
  if(!['tags','draft'].includes(k))assert.ok(Object.hasOwn(known,menu.route(k)),k);
 }
 for(const bad of ['__proto__','prototype','constructor','file:///x','',null,[],{}])assert.equal(menu.route(bad),null);
});

test('X08 restores v5 partial order, keeps ZIP, and respects explicit hidden or empty v6 lists',()=>{
 const workspace={pinsConfigured:true,pins:['tab-notes','tab-zip','tab-tracking','tab-snippets']};
 assert.deepEqual(menu.pins({nav44:['ws','draft','snip','track']},workspace),['ws','zip','draft','snip','track']);
 assert.deepEqual(menu.pins({nav44:['ws','draft','fav','track','snip']}),menu.defaults);
 assert.ok(source('src/index.html').includes('id="'+menu.tabs.calendar+'"'));
 assert.equal(menu.route('calendar'),null);
 assert.equal(menu.route('boardday'),'planning');
 assert.ok(menu.pins({nav44:['ws','calendar']}).includes('calendar'));
 assert.ok(!menu.pins({nav44:['ws','calendar']}).includes('boardday'));
 assert.ok(source('src/draft-scenarios.js').includes("dialog('跨模組導覽、首次載入及自由畫布體驗改善'"));
 for(const desired of [[],['calendar','boardday'],menu.shortcuts,['zip'],['draft','tags','boardday','zip'],menu.keys]){
  assert.deepEqual(menu.pins(menu.config(desired),workspace),desired);
 }
 assert.deepEqual(menu.pins(menu.config(['draft','__proto__','draft','none','tags'])),['draft','tags']);
});

test('X01–03 mounts hidden, reveals on ready, preserves the same editor and cancels a stale reveal',()=>{
 class Host extends EventEmitter{
  constructor(){super();this.visible=false;this.contentView={addChildView:v=>this.child=v,removeChildView:()=>this.child=null};}
  show(){this.visible=true;} hide(){this.visible=false;} focus(){} getContentSize(){return [1366,860];}
  isDestroyed(){return false;} isMinimized(){return false;}
 }
 class View{
  constructor(){this.webContents={focus(){}};}
  setBounds(b){this.bounds=b;} setVisible(v){this.visible=v;}
 }
 const main=new Host();
 const editor=new DraftSurface({BrowserWindow:Host,WebContentsView:View,main:()=>main,secure(){},options:{},page:true});
 const view=main.child;
 assert.equal(view.visible,false);assert.equal(view.bounds.width,1366);
 editor.leave();editor.reveal();assert.equal(view.visible,false);assert.equal(main.listenerCount('resize'),0);
 editor.mount(false);assert.equal(editor.popup.visible,false);
 editor.reveal();assert.ok(editor.popup.visible&&view.visible);
 editor.mount(true);assert.equal(view.visible,false);assert.equal(main.child,view);assert.equal(editor.popup.visible,false);
 editor.reveal();assert.ok(view.visible);assert.equal(main.listenerCount('resize'),1);
});

test('X13–19 validates output settings while retaining untouched pre-v6 drawings',()=>{
 const old={bg:'#f5f6fa',grid:true,snap:false,items:[{kind:'box',x:0,y:10,w:80,h:62,rot:-40,color:'#442288'}]};
 const parse=board=>editor({boards:[{index:0,board}]},[{image:true}]).boards[0].board;
 assert.deepEqual(parse(old),old);
 for(const mode of ['smart','trim','full'])for(const pad of [0,16,160])for(const bg of ['board','white','clear']){
  const output45={mode,pad,bg};
  assert.deepEqual(parse({...old,output45:{...output45,path:'/outside'}}),{...old,output45});
 }
 for(const invalid of [null,{},[],{pad:-1},{pad:1.25},{pad:161},{pad:'20'},{mode:'inject'},{bg:'url(x)'}]){
  const output45=invalid&&Object.keys(invalid).length?{mode:'smart',pad:16,bg:'board',...invalid}:invalid;
  assert.throws(()=>parse({...old,output45}),/圖層/);
 }
});

test('v6 traceability covers all 550 IDs, the prior 450, DN01–DN60 and both dividers',()=>{
 const ids=file=>source('docs/ui/'+file+'.md').split('\n').map(x=>/^\|([A-Z]+\d+[A-Z]?)\|/.exec(x)?.[1]).filter(Boolean);
 const prev=ids('DRAFT_2144'),now=ids('DRAFT_2145');
 assert.equal(prev.length,450);assert.equal(new Set(now).size,550);assert.deepEqual(now.slice(0,450),prev);
 assert.ok(now.includes('UI16'));
 for(let n=1;n<=60;n++)assert.ok(now.includes('DN'+String(n).padStart(2,'0')));
 for(let n=1;n<=25;n++)for(const s of 'ABCD')assert.ok(now.includes('X'+String(n).padStart(2,'0')+s));
});

test('X01–03 repeated mounts share one effective download guard per session',()=>{
 const {installOfflinePolicy}=require('../src/offline-policy');
 for(let j=0;j<2;j++){
  const s=Object.assign(new EventEmitter(),{webRequest:{onBeforeRequest(){}},setPermissionRequestHandler(){},setPermissionCheckHandler(){}});
  for(let n=0;n<20;n++)installOfflinePolicy(s,__dirname);
  assert.equal(s.listenerCount('will-download'),1);
  let blocked=false;s.emit('will-download',{preventDefault(){blocked=true;}});
  assert.equal(blocked,true);
 }
});
