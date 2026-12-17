'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{EventEmitter}=require('node:events'),{pathToFileURL}=require('node:url'),{SnippetPicker}=require('../src/snippet-picker');
test('the parameter form stays in the picker and retries safely if the captured window cannot receive the text',async()=>{
 const target={handle:'123',pid:11},keys=new Map(),calls=[];
 class Window extends EventEmitter{
  constructor(){super();this.webContents={};}loadFile(){}showInactive(){}show(){this.visible=true;}hide(){this.visible=false;}
  focus(){this.focused=true;}setAlwaysOnTop(){}setFocusable(value){this.focusable=value;}isDestroyed(){return !!this.dead;}
  destroy(){this.dead=true;this.emit('closed');}
 }
 const picker=new SnippetPicker({platform:'win32',BrowserWindow:Window,screen:{getAllDisplays:()=>[{workArea:{x:0,y:0,width:800,height:600}}]},
  globalShortcut:{register:(key,fn)=>(keys.set(key,fn),true),unregister:key=>keys.delete(key)},secureWindow(){},settings:()=>({})});
 let fail=true;
 picker.open([{id:'one',title:'範本',parameters:true}],target,()=>assert.fail('ordinary selection'),{parameters:{
  fields:()=>({title:'範本',fields:[{key:'subject',label:'subject'}],needsRecord:true,records:[{id:'r1',name:'紀錄'}]}),
  render:(id,args,record,copy)=>(calls.push({id,args,record,copy}),{text:args.subject}),
  paste:async value=>{calls.push(value);if(fail)throw Error('原視窗不再可用');}
 }});
 const win=picker.window;picker.ready();const form=await picker.select('one');
 assert.equal(form.canPaste,true);assert.equal(win.focusable,true);assert.equal(win.focused,true);assert.equal(keys.size,0);
 assert.equal((await picker.fill({subject:'測試'},'r1','preview')).text,'測試');
 await assert.rejects(picker.fill({subject:'測試'},'other','paste'),/工作區紀錄/);
 await assert.rejects(picker.fill({subject:'測試'},'r1','paste'),/文字已複製/);
 assert.equal(win.visible,true);assert.equal(win.dead,undefined);
 fail=false;await picker.fill({subject:'測試'},'r1','paste');
 assert.deepEqual(calls.at(-1),{...target,noActivate:false});
 assert.equal(win.dead,true);
});
test('picker uses showInactive with focusable false, validates own frame and allows one selection without focus restoration',async()=>{
 const windows=[],keys=new Map(),selected=[],commands=[];class Window extends EventEmitter{constructor(options){super();this.options=options;this.webContents={send:(...args)=>commands.push(args)};windows.push(this);}loadFile(file){this.url=pathToFileURL(file).href;}setAlwaysOnTop(){}showInactive(){this.shown=true;}focus(){throw new Error('must never activate');}show(){throw new Error('must never activate');}isDestroyed(){return !!this.dead;}destroy(){this.dead=true;this.emit('closed');}}
 const picker=new SnippetPicker({BrowserWindow:Window,screen:{getAllDisplays:()=>[{workArea:{x:0,y:0,width:800,height:600}}]},globalShortcut:{register:(key,fn)=>(keys.set(key,fn),true),unregister:key=>keys.delete(key)},secureWindow(){},settings:()=>({theme:'light'}),onError:error=>{throw error;}}),target={handle:'5',pid:6};picker.open([{id:'one',title:'Hello',detail:'Work',summary:'text'}],target,(id,value)=>selected.push({id,value}));const win=windows[0];picker.ready();assert.equal(win.shown,true);assert.equal(picker.data().keyboard,true);keys.get('Down')();keys.get('Enter')();assert.deepEqual(commands,[['snippet-picker-key','Down'],['snippet-picker-key','Enter']]);assert.equal(win.options.focusable,false);assert.equal(win.options.skipTaskbar,true);assert.equal(picker.owns({sender:win.webContents,senderFrame:{url:win.url}}),true);assert.equal(picker.owns({sender:win.webContents,senderFrame:{url:'file:///wrong'}}),false);await assert.rejects(picker.select('forged'),/失效/);await picker.select('one');assert.equal(selected.length,1);assert.equal(selected[0].value.noActivate,true);assert.equal(win.dead,true);assert.equal(keys.size,0);await assert.rejects(picker.select('one'),/失效/);picker.open([],target,()=>{});keys.get('Escape')();assert.equal(windows[1].dead,true);assert.equal(keys.size,0);
});
test('picker reads custom geometry, clamps it to the display and only persists existing categories when memory is enabled',()=>{
 const saved=[];let remember=true;class Window extends EventEmitter{constructor(options){super();this.options=options;this.webContents={};}loadFile(){}isDestroyed(){return !!this.dead;}destroy(){this.dead=true;this.emit('closed');}}
 const picker=new SnippetPicker({BrowserWindow:Window,screen:{getCursorScreenPoint:()=>({x:550,y:490}),getDisplayNearestPoint:()=>({workArea:{x:100,y:50,width:500,height:450}})},globalShortcut:{register:()=>false},secureWindow(){},settings:()=>({theme:'light',snippetPicker:{width:700,height:800,rememberGroups:remember}}),groupStates:()=>[['Work',false]],saveGroups:changes=>{saved.push(changes);return {saved:true};},onError(){}});
 picker.open([{id:'1',title:'Hello',detail:'Work',summary:'text'}],{},()=>{});assert.equal(picker.window.options.width,500);assert.equal(picker.window.options.height,450);assert.equal(picker.window.options.x,100);assert.equal(picker.window.options.y,50);assert.equal(picker.data().groupStates[0][1],false);
 assert.throws(()=>picker.setGroups([['forged',true]]),/狀態無效/);assert.equal(picker.setGroups([['Work',true]]).saved,true);remember=false;assert.equal(picker.setGroups([['Work',false]]).saved,false);assert.equal(saved.length,1);picker.close();
});

test('picker waits for content, raises above Windows pins, and reports presentation errors',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const keys=new Set(),status=[],errors=[],stacking=[];
 let fail=false;
 class Window extends EventEmitter{
  constructor(){super();this.webContents=new EventEmitter();this.shows=0;}
  loadFile(){return Promise.resolve();}
  showInactive(){if(fail)throw Error('display unavailable');this.shows++;}
  setAlwaysOnTop(...args){stacking.push(args);}
  moveTop(){stacking.push('top');}
  isDestroyed(){return !!this.dead;}
  destroy(){this.dead=true;this.emit('closed');}
 }
 const picker=new SnippetPicker({BrowserWindow:Window,platform:'win32',screen:{getAllDisplays:()=>[{workArea:{x:0,y:0,width:800,height:600}}]},globalShortcut:{register:key=>(keys.add(key),true),unregister:key=>keys.delete(key)},secureWindow(){},settings:()=>({}),onError:error=>errors.push(error.message)});
 const open=()=>picker.open([],null,()=>{},{onStatus:event=>status.push(event)});
 open();const first=picker.window;
 await Promise.resolve();first.emit('ready-to-show');
 assert.equal(picker.raise(),false);
 assert.equal(first.shows,0);
 assert.deepEqual(status,[]);
 picker.ready();
 assert.equal(first.shows,1);
 assert.deepEqual(stacking,[[true,'pop-up-menu'],'top']);
 picker.ready();assert.equal(first.shows,1);
 assert.deepEqual(status,['shown']);
 fail=true;open();const second=picker.window;
 picker.ready();
 assert.equal(first.dead,true);assert.equal(second.dead,true);
 assert.equal(picker.window,null);assert.equal(keys.size,0);
 assert.deepEqual(status,['shown','open-failed']);
 assert.deepEqual(errors,['display unavailable']);
 open();await Promise.resolve();
 t.mock.timers.tick(5000);
 assert.equal(picker.window,null);assert.equal(keys.size,0);
 assert.deepEqual(status,['shown','open-failed','open-failed']);
 assert.match(errors.at(-1),/未完成初始化/);
});
test('transient probe failure leaves the picker visible while confirmed focus loss closes it',async t=>{
 t.mock.timers.enable({apis:['setInterval']});
 const probes=[null,false,null,false,false],events=[];
 class Window extends EventEmitter{
  constructor(){super();this.webContents=new EventEmitter();}
  loadFile(){}
  showInactive(){}
  setAlwaysOnTop(){}
  isDestroyed(){return !!this.dead;}
  destroy(){this.dead=true;this.emit('closed');}
 }
 const picker=new SnippetPicker({BrowserWindow:Window,screen:{getAllDisplays:()=>[{workArea:{x:0,y:0,width:800,height:600}}]},globalShortcut:{register:()=>false},secureWindow(){},settings:()=>({}),isCurrentTarget:()=>probes.shift()});
 picker.open([],{pid:42,handle:'100'},()=>{},{onStatus:event=>events.push(event)});
 const owner=picker.window;picker.ready();
 for(let step=0;step<4;step++){t.mock.timers.tick(250);await Promise.resolve();assert.equal(picker.window,owner);}
 t.mock.timers.tick(250);await Promise.resolve();
 assert.equal(picker.window,null);
 assert.deepEqual(events,['shown','target-changed']);
});

test('keyboard navigation skips closed categories and activates the highlighted snippet',async()=>{
 const fs=require('node:fs'),vm=require('node:vm'),{documentFromHTML}=require('./helpers/dom');
 const doc=documentFromHTML(fs.readFileSync(require.resolve('../src/snippet-picker.html'),'utf8'));
 const selected=[];
 let navigate,ready=false;
 const rows=[
  {id:'a',title:'First',groupKey:'A',summary:'one'},
  {id:'b',title:'Second',groupKey:'B',summary:'two'}
 ];
 const window={
  snippetPickerModel:require('../src/snippet-picker-model'),
  snippetPicker:{
   onKey:callback=>navigate=callback,
   get:async()=>({rows,keyboard:true,escape:true,prefs:{defaultExpanded:false},copyOnly:true,copyFallback:true}),
   ready:async()=>{ready=Boolean(doc.getElementById('items').querySelector('details'));},
   close:async()=>{},groups:async()=>{},select:async id=>selected.push(id)
  }
 };
 await vm.runInNewContext(fs.readFileSync(require.resolve('../src/snippet-picker-ui'),'utf8'),{window,document:doc});
 assert.equal(ready,true);
 assert.equal(doc.getElementById('picker-action').textContent,'選取複製');
 assert.equal(doc.getElementById('copy-notice').hidden,false);
 assert.match(doc.getElementById('hint').textContent,/Enter 複製/);
 const active=()=>doc.querySelector('[data-active]');
 assert.equal(active().tagName,'SUMMARY');
 navigate('Down');assert.match(active().textContent,/^B/);
 navigate('Right');assert.equal(active().parentElement.open,true);
 navigate('Right');assert.equal(active().textContent,'Second');
 navigate('Left');assert.match(active().textContent,/^B/);
 navigate('Left');assert.equal(active().parentElement.open,false);
 navigate('Up');navigate('Right');navigate('Down');
 assert.equal(active().textContent,'First');
 active().click=()=>active().dispatch('click');
 navigate('Enter');
 assert.deepEqual(selected,['a']);
});

test('slow capture falls back after a short budget and ignores a delayed target',async t=>{
 const {captureForPicker}=require('../src/snippet-picker'),reasons=[];
 t.mock.timers.enable({apis:['setTimeout']});
 let finish;
 const result=captureForPicker(({waitForRelease})=>{
  assert.equal(waitForRelease,false);
  return new Promise(resolve=>{finish=resolve;});
 },{onFallback:reason=>reasons.push(reason)});
 await Promise.resolve();
 t.mock.timers.tick(349);
 assert.deepEqual(reasons,[]);
 t.mock.timers.tick(1);
 assert.equal(await result,null);
 finish({handle:'7'});
 await Promise.resolve();
 assert.deepEqual(reasons,['capture-timeout']);
 assert.equal(await captureForPicker(async()=>({handle:'9'})).then(target=>target.handle),'9');
});
