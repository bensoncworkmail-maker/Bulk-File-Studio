'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const vm = require('node:vm');
const { createRequire } = require('node:module');

function harness(t, overrides = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'brs-main-test-'));
  const connections=[];
  t.after(() => {events.get('will-quit')?.();for(const store of connections)store.close();fs.rmSync(dir, { recursive:true, force:true,maxRetries:5 });});
  overrides.prepareProfile?.(dir);
  const handlers = new Map();
  const main = path.resolve(__dirname, '../src/main.js');
  const realRequire = createRequire(main);
  const nativeTheme = {};
  const events=new Map();
  let contents;const windows=[],registered=new Map();const rawHandlers=new Map(),opened=[],shown=[];let copied='',popup;let popupClosed=0;
  const network={},messages=[];
  class Window {
    static getFocusedWindow(){return overrides.focusedWindow?.()??null;}
    constructor(options) { this.options=options;this.bounds={x:options.x||0,y:options.y||0,width:options.width,height:options.height};this.events=new Map();this.visible=true;this.destroyed=false;windows.push(this);this.webContents = contents = { on:(name,callback)=>network[name]=callback,setWindowOpenHandler:callback=>network.windowOpen=callback,send(...args){messages.push(args);},session:{webRequest:{onBeforeRequest:callback=>network.request=callback},setPermissionRequestHandler:callback=>network.permission=callback,setPermissionCheckHandler:callback=>network.check=callback,on:(name,callback)=>network[name]=callback} }; }
    loadFile(file){return this.loadURL(require("node:url").pathToFileURL(file).href);}
    loadURL(url){this.url=url;this.webContents.mainFrame={url:this.url};}
    on(name,callback){const callbacks=this.events.get(name)||[];callbacks.push(callback);this.events.set(name,callbacks);return this;}
    once(name,callback){let called=false;return this.on(name,(...args)=>{if(!called){called=true;callback(...args);}});}
    emit(name,...args){for(const callback of this.events.get(name)||[])callback(...args);}
    close(){let canceled=false;this.emit('close',{preventDefault(){canceled=true;}});if(!canceled)this.destroy();}
    isDestroyed(){return this.destroyed;}isVisible(){return this.visible;}hide(){this.visible=false;}destroy(){this.destroyed=true;this.emit('closed');}
    setMinimumSize(width,height){this.minimum=[width,height];}setResizable(value){this.resizable=value;}setOpacity(value){this.opacity=value;}isFocused(){return false;}
    getContentBounds(){return {...this.bounds};}setContentBounds(bounds){this.bounds={...bounds};}getNormalBounds(){return this.bounds;}isMaximized(){return Boolean(this.maximized);}maximize(){this.maximized=true;}unmaximize(){this.maximized=false;}setBounds(bounds){this.bounds=bounds;}setAlwaysOnTop(flag){this.onTop=flag;}setParentWindow(parent){this.parent=parent;}
    flashFrame(value){this.flashing=value;}setTitle(value){this.title=value;}
    setBackgroundColor(value) { this.background = value; }
    isMinimized(){return false;}show(){this.visible=true;}showInactive(){this.visible=true;this.inactiveShown=true;}focus(){}restore(){}
  }
  const electron = {
    app: {commandLine:{appendSwitch(){}},getVersion:()=>require('../package.json').version, getPath:()=>dir, requestSingleInstanceLock:()=>true, whenReady:()=>({ then:callback=>callback() }), on:(name,callback)=>events.set(name,callback), isPackaged:false },
    powerMonitor:overrides.powerMonitor,Tray:overrides.Tray,nativeImage:overrides.nativeImage,Notification:overrides.Notification,utilityProcess:overrides.utilityProcess,Menu:{buildFromTemplate:template=>({template,popup:options=>{popup={template,options};},closePopup:()=>popupClosed++})},BrowserWindow:Window, nativeTheme,screen:overrides.screen||{getAllDisplays:()=>[{workArea:{x:0,y:0,width:1920,height:1080}}]},globalShortcut:{unregisterAll:()=>registered.clear(),unregister:key=>registered.delete(key),isRegistered:key=>registered.has(key),register:(key,callback)=>{if(registered.has(key)||overrides.shortcutOccupied?.(key))return false;registered.set(key,callback);return true;}},
    ipcMain:{ handle:(name,handler)=>{rawHandlers.set(name,handler);handlers.set(name,(_, ...args)=>handler({sender:windows[0].webContents,senderFrame:windows[0].webContents.mainFrame},...args));} }, dialog:{}, clipboard:{writeText:text=>{copied=text;}},shell:{openPath:async filepath=>{opened.push(filepath);return '';},showItemInFolder:filepath=>shown.push(filepath)}
  };
  vm.runInNewContext(fs.readFileSync(main, 'utf8'), {
    require:name=>name === 'electron' ? electron : (overrides[name] || realRequire(name)),
    __dirname:path.dirname(main), process:overrides.argv?Object.create(process,{argv:{value:overrides.argv}}):process, setTimeout:overrides.setTimeoutFn??setTimeout,
    clearTimeout:overrides.clearTimeoutFn??clearTimeout, setImmediate
  }, { filename:main });
  return {connections,app:electron.app,clipboard:electron.clipboard,shell:electron.shell,messages,popup:()=>popup,popupClosed:()=>popupClosed,shortcuts:electron.globalShortcut, dir, dialog:electron.dialog, handlers, windows, registered, rawHandlers, network, opened, shown, getCopied:()=>copied, events, nativeTheme, historyPath:path.join(dir, 'last-rename.json') };
}

test('startup navigation waits for the trusted renderer and forwarded commands reuse it',t=>{
 const h=harness(t,{argv:['Studio.exe','--open-page','snippets']}),main=h.windows[0];
 const targets=()=>h.messages.filter(message=>message[0]==='desktop-launch-target').map(message=>({...message[1]}));
 assert.deepEqual(targets(),[]);
 assert.throws(()=>h.rawHandlers.get('desktop-launch-ready')({sender:main.webContents,senderFrame:{url:'file:///other.html'}}),/不受信任/);
 h.handlers.get('desktop-launch-ready')();
 assert.deepEqual(targets(),[{page:'snippets'}]);
 const id='11111111-2222-3333-4444-555555555555';
 h.handlers.get('desktop-copy-launch-item')(null,'record',id);
 assert.equal(h.getCopied(),'--open-item record '+id);
 assert.throws(()=>h.handlers.get('desktop-copy-launch-item')(null,'record',id+' & whoami'),/UUID/);
 main.hide();
 h.events.get('second-instance')({},['reordered','argv'],h.dir,{launchArgs:['--open-item','record',id]});
 assert.equal(main.isVisible(),true);assert.equal(h.windows.length,1);
 assert.deepEqual(targets().at(-1),{kind:'record',id});
 h.network['did-start-loading']();
 h.events.get('second-instance')({},['Studio.exe','--open-page','favorites'],h.dir);
 assert.equal(targets().length,2);
 h.handlers.get('desktop-launch-ready')();
 assert.deepEqual(targets().at(-1),{page:'favorites'});
 h.events.get('second-instance')({},['Studio.exe','--open-item','tracking',id],h.dir);
 assert.match(targets().at(-1).error,/追蹤/);
 h.events.get('second-instance')({},['Studio.exe','--open-item','record',id,'extra'],h.dir);
 assert.match(targets().at(-1).error,/--open-item/);
 const count=targets().length;
 h.events.get('second-instance')({},['Studio.exe','--favorite','--','--open-page','notes'],h.dir);
 assert.equal(targets().length,count);
 assert.deepEqual(h.opened,[]);
});

test('tracking launch commands route a saved UUID, expression or tag and leave unmatched expressions unsaved',t=>{
 const h=harness(t),H=h.handlers;
 H.get('desktop-launch-ready')();
 const text=String.raw`dm:last7days !C:\Users\Example\AppData\Local\Temp size:>200mb`;
 const saved=H.get('everything-tracking-save')(null,{name:'大型檔案',text,mode:'syntax',type:'file',tags:['Work Files'],enabled:false});
 const open=(...args)=>{
  h.events.get('second-instance')({},['Studio.exe',...args],h.dir);
  return {...h.messages.findLast(message=>message[0]==='desktop-launch-target')[1]};
 };
 assert.deepEqual(open('--open-item','tracking',saved.id),{kind:'tracking',id:saved.id});
 assert.deepEqual(open('--open-tracking-tag','work files'),{kind:'tracking-tag',tag:'work files'});
 assert.match(open('--open-tracking-tag','不存在').error,/找不到/);
 const expression='file: <'+text+'>';
 assert.deepEqual(open('--open-tracking-query',expression),{kind:'tracking',id:saved.id});
 assert.deepEqual(open('--open-tracking-query',text),{kind:'tracking',id:saved.id});
 assert.deepEqual(open('--open-tracking-query','regex:^Report_[0-9]+$'),{kind:'tracking-query',text:'regex:^Report_[0-9]+$'});
 assert.match(open('--open-tracking-query','x'.repeat(4097)).error,/4096/);
 assert.equal(H.get('everything-tracking-list')().queries.length,1);
 H.get('everything-tracking-save')(null,{name:'另一筆搜尋',text:expression,mode:'syntax',type:'all',tags:[],enabled:false});
 assert.match(open('--open-tracking-query',expression).error,/UUID/);
});

test('productivity IPC is restricted to the main renderer and supports persistent snippets',async t=>{
 const h=harness(t),floating=new h.windows[0].constructor({width:320,height:400});floating.loadURL(require('node:url').pathToFileURL(path.resolve(__dirname,'../src/floating.html')).href);
 assert.throws(()=>h.rawHandlers.get('productivity-get')({sender:floating.webContents,senderFrame:floating.webContents.mainFrame}),/不受信任/);
 assert.throws(()=>h.rawHandlers.get('productivity-get')({sender:h.windows[0].webContents,senderFrame:{url:'file:///other.html'}}),/不受信任/);
 h.handlers.get('productivity-save')(null,'snippets',{name:'回覆',body:'你好 {{customer}}',category:'工作'});
 const state=h.handlers.get('productivity-get')(),snippet=state.data.snippets[0];assert.equal(snippet.name,'回覆');
 h.handlers.get('productivity-snippet-copy')(null,snippet.id,'陳先生');assert.equal(h.getCopied(),'你好 陳先生');
 h.handlers.get('productivity-remove')(null,'snippets',snippet.id);assert.equal(h.handlers.get('productivity-get')().data.snippets.length,0);
});

test('selected text opens an owned snippet editor and is only persisted on save', t=>{
 const h=harness(t),main=h.windows[0],body='  寄給陳小姐 📝\r\n第二行  ';
 const read=event=>h.rawHandlers.get('snippet-capture-get')(event);
 const snippets=()=>h.handlers.get('productivity-get')().data.snippets;
 h.handlers.get('productivity-save')(null,'snippets',{name:'範例',body:'舊片段',category:'工作'});
 h.network['context-menu']({}, {selectionText:'密碼',formControlType:'input-password'});
 assert.equal(h.popup(),undefined);
 h.network['context-menu']({}, {pageURL:main.url,selectionText:body,isEditable:true,editFlags:{canCut:true,canPaste:true},x:12,y:26});
 const popup=h.popup();
 assert.equal(popup.options.window,main);
 assert.deepEqual(popup.template.map(item=>item.role).filter(Boolean),['cut','copy','paste']);
 popup.template.find(item=>item.label==='加入常用文字片段…').click();
 const editor=h.windows[1],event={sender:editor.webContents,senderFrame:editor.webContents.mainFrame};
 assert.match(editor.url,/snippet-capture\.html$/);
 assert.equal(read(event).body,body);
 assert.deepEqual(Array.from(read(event).categories),['工作']);
 assert.throws(()=>read({sender:main.webContents,senderFrame:main.webContents.mainFrame}),/不受信任/);
 assert.throws(()=>read({...event,senderFrame:{url:'file:///other.html'}}),/不受信任/);
 assert.equal(snippets().length,1);
 const commit=h.rawHandlers.get('snippet-capture-save');
 assert.throws(()=>commit(event,{name:'',body}),/名稱無效/);
 assert.equal(editor.isDestroyed(),false);
 assert.equal(commit(event,{name:'新片段',category:'工作',body}).saved,true);
 assert.equal(snippets()[1].body,body);
 assert.equal(h.messages.at(-1)[0],'shortcut-sources-changed');
 assert.equal(editor.isDestroyed(),true);
 assert.throws(()=>commit(event,{name:'重複',body}),/不受信任/);
});

test('browser capture opens independently of the main window and cancel keeps the snippet list unchanged', t=>{
 const h=harness(t),main=h.windows[0];
 const inbox=require('../src/snippet-selection-inbox'),folder=path.join(h.dir,inbox.INBOX_DIR);
 const receipt=inbox.stageSelection(folder,'瀏覽器的選取文字');
 const snippetSelection=inbox.receiveSelection(folder,receipt);
 main.hide();
 h.events.get('second-instance')({},[],h.dir,{snippetSelection,snippetReceipt:receipt});
 const editor=h.windows[1],event={sender:editor.webContents,senderFrame:editor.webContents.mainFrame};
 assert.equal(main.isVisible(),false);
 assert.equal(inbox.isShown(folder,receipt),false);
 editor.emit('ready-to-show');
 assert.equal(inbox.isShown(folder,receipt),true);
 assert.equal(h.rawHandlers.get('snippet-capture-get')(event).body,'瀏覽器的選取文字');
 h.rawHandlers.get('snippet-capture-close')(event);
 assert.equal(editor.isDestroyed(),true);
 assert.equal(h.handlers.get('productivity-get')().data.snippets.length,0);
});
test('the configurable global shortcut opens one empty editor from an external program and preserves browser capture',async t=>{
 let externalReads=0;
 const h=harness(t,{'./snippet-selection-reader':{
  readWindowsSelection:()=>{externalReads++;return '外部選取文字';}
 }}),H=h.handlers,raw=h.rawHandlers,main=h.windows[0];
 const key='CommandOrControl+Alt+Shift+J';
 assert.equal(H.get('desktop-settings-get')().snippetNewShortcut,'');
 H.get('desktop-settings-set')(null,{snippetNewShortcut:'Ctrl+Alt+Shift+J'});
 assert.throws(()=>H.get('desktop-settings-set')(null,{snippetNewShortcut:'Ctrl+Alt+D'}),/相同/);
 assert.equal(H.get('desktop-settings-get')().snippetNewShortcut,key);
 main.hide();
 const launch=h.registered.get(key);
 await Promise.all([launch(),launch()]);
 assert.equal(h.windows.length,2);
 const editor=h.windows[1],event={sender:editor.webContents,senderFrame:editor.webContents.mainFrame};
 assert.match(editor.url,/snippet-capture\.html$/);
 editor.emit('ready-to-show');
 await launch();
 assert.equal(h.windows.length,2);
 assert.equal(main.isVisible(),false);
 assert.equal(raw.get('snippet-capture-get')(event).body,'');
 assert.equal(externalReads,0);
 assert.equal(h.getCopied(),'');
 h.events.get('second-instance')({},[],h.dir,{snippetSelection:'瀏覽器選取文字'});
 const browser=h.windows[2];
 assert.equal(raw.get('snippet-capture-get')({sender:browser.webContents,senderFrame:browser.webContents.mainFrame}).body,'瀏覽器選取文字');
 assert.equal(raw.get('snippet-capture-save')(event,{name:'快捷新增',category:'工作',body:'測試內容'}).saved,true);
 assert.equal(H.get('productivity-get')().data.snippets[0].body,'測試內容');
 await launch();
 const next=h.windows[3],nextEvent={sender:next.webContents,senderFrame:next.webContents.mainFrame};
 assert.equal(raw.get('snippet-capture-get')(nextEvent).body,'');
 raw.get('snippet-capture-close')(nextEvent);
 H.get('desktop-settings-set')(null,{focusMode:true});
 assert.equal(h.registered.has(key),false);
 H.get('desktop-settings-set')(null,{focusShortcutIds:['snippetNewShortcut']});
 assert.equal(h.registered.has(key),true);
 H.get('desktop-settings-set')(null,{snippetNewShortcut:''});
 assert.equal(h.registered.has(key),false);
});
test('the shortcut reads the focused app renderer and skips passwords and lost focus',async t=>{
 let focused;
 const h=harness(t,{focusedWindow:()=>focused}),main=h.windows[0];
 focused=main;
 main.isFocused=()=>focused===main;
 class HTMLInputElement{}
 const input=Object.assign(new HTMLInputElement(),{type:'text',value:'prefix 選取的文字 suffix',selectionStart:7,selectionEnd:12});
 const document={hasFocus:()=>true,activeElement:input};
 const window={getSelection:()=>({toString:()=>'頁面選取文字'})};
 main.webContents.executeJavaScriptInIsolatedWorld=(_,scripts)=>vm.runInNewContext(scripts[0].code,{document,window,HTMLInputElement,HTMLTextAreaElement:class{}});
 h.handlers.get('desktop-settings-set')(null,{snippetNewShortcut:'Ctrl+Alt+Shift+J'});
 const launch=h.registered.get('CommandOrControl+Alt+Shift+J');
 async function verify(expected){
  await launch();
  const editor=h.windows.at(-1),event={sender:editor.webContents,senderFrame:editor.webContents.mainFrame};
  assert.equal(h.rawHandlers.get('snippet-capture-get')(event).body,expected);
  h.rawHandlers.get('snippet-capture-close')(event);
 }
 await verify('選取的文字');
 input.type='password';
 await verify('');
 document.activeElement=null;
 await verify('頁面選取文字');
 main.webContents.executeJavaScriptInIsolatedWorld=async()=>{focused=null;return '已離開的選取文字';};
 await verify('');
});
test('an unfinished profile journal blocks further renderer writes until restart recovery',t=>{const h=harness(t);fs.writeFileSync(path.join(h.dir,'profile-transaction.json'),'{}');assert.throws(()=>h.handlers.get('productivity-save')(null,'snippets',{name:'x',body:'x',category:''}),/重新啟動/);assert.throws(()=>h.handlers.get('notes-template')(),/重新啟動/);assert.equal(fs.existsSync(path.join(h.dir,'productivity.json')),false);});
test('backup export requires its own extension and cannot replace a selected profile JSON',async t=>{const h=harness(t),file=path.join(h.dir,'a.txt');fs.writeFileSync(file,'a');h.handlers.get('favorites-add')(null,[file],[]);const backup=h.handlers.get('productivity-backup-create')(null,{}),target=path.join(h.dir,'favorites.json'),before=fs.readFileSync(target,'utf8');h.dialog.showSaveDialog=async()=>({canceled:false,filePath:target});await assert.rejects(h.handlers.get('productivity-backup-export')(null,backup.name),/副檔名/);assert.equal(fs.readFileSync(target,'utf8'),before);const exported=path.join(h.dir,'export.bfsbackup');h.dialog.showSaveDialog=async()=>({canceled:false,filePath:exported});await h.handlers.get('productivity-backup-export')(null,backup.name);assert.equal(JSON.parse(fs.readFileSync(exported,'utf8')).format,'BulkFileStudio.Profile');});
test('productivity repairs only the confirmed captured rows and blocks other file jobs during confirmation',async t=>{
 const h=harness(t),old=path.join(h.dir,'old'),next=path.join(h.dir,'next');fs.mkdirSync(old);fs.mkdirSync(next);const source=path.join(old,'a.txt'),target=path.join(next,'a.txt');fs.writeFileSync(source,'a');fs.writeFileSync(target,'a');h.handlers.get('favorites-add')(null,[source],[]);const preview=h.handlers.get('productivity-repair-preview')(null,old,next);let decide;h.dialog.showMessageBox=()=>new Promise(resolve=>decide=resolve);const pending=h.handlers.get('productivity-repair-apply')(null,preview.token,preview.rows.map(row=>row.key),{});assert.throws(()=>h.handlers.get('rename')(null,[source],{prefix:'x'}),/仍在執行/);decide({response:0});const result=await pending;assert.equal(result.updated,1);assert.equal(h.handlers.get('favorites-list')().items[0].path,target);assert.equal(fs.existsSync(source),true);
});
test('full restore preview and confirmation retain original files and pause existing sharing',async t=>{
 const h=harness(t),state=h.handlers.get('notes-template')(),root=state.document.sheets[0],folder=path.join(h.dir,'share');fs.mkdirSync(folder);h.dialog.showOpenDialog=async()=>({canceled:false,filePaths:[folder]});await h.handlers.get('notes-share-choose')(null,'default');h.handlers.get('notes-share-configure')(null,{enabled:true,autoPublish:true},'default');
 const backup=h.handlers.get('productivity-backup-create')(null,{rules:{prefix:'saved_'}});h.handlers.get('productivity-save')(null,'snippets',{name:'temporary',body:'temporary',category:''});const preview=await h.handlers.get('productivity-backup-preview')(null,backup.name);assert.deepEqual(preview.counts.snippets,[1,0]);h.dialog.showMessageBox=async()=>({response:0});const result=await h.handlers.get('productivity-backup-restore')(null,preview.token,{});assert.equal(result.ui.naming.activeRules.prefix,'saved_');assert.equal(h.handlers.get('notes-share-status')().enabled,false);assert.equal(h.handlers.get('productivity-get')().data.snippets.length,0);assert.ok(h.handlers.get('notes-get')().document.sheets.some(sheet=>sheet.id===root.id));assert.ok(h.handlers.get('productivity-restored-ui')());h.handlers.get('productivity-restored-ack')();assert.equal(h.handlers.get('productivity-restored-ui')(),null);
});
for(const deletion of ['single','batch'])test('workspace '+deletion+' table deletion immediately stops and persists its share profile',async t=>{
 const h=harness(t),state=h.handlers.get('notes-template')(),root=state.document.sheets[0];
 h.handlers.get('notes-share-select')(null,root.id);
 const folder=path.join(h.dir,'shared');fs.mkdirSync(folder);
 h.dialog.showOpenDialog=async()=>({canceled:false,filePaths:[folder]});
 await h.handlers.get('notes-share-choose')(null,root.id);
 h.handlers.get('notes-share-configure')(null,{enabled:true,autoPublish:true},root.id);
 const filename=path.join(h.dir,'workspace-share-profiles',root.id+'.json');
 assert.equal(JSON.parse(fs.readFileSync(filename,'utf8')).enabled,true);
 if(deletion==='single')h.handlers.get('notes-trash')(null,'sheet',root.id,root.version,false);
 else h.handlers.get('notes-batch-sheets')(null,[{id:root.id,version:root.version}],state.revision);
 // No status request or restart is needed to release the removed owner's folder.
 const saved=JSON.parse(fs.readFileSync(filename,'utf8'));
 assert.equal(saved.enabled,false);assert.equal(saved.autoPublish,false);assert.equal(saved.folder,folder);
 const event=h.messages.filter(([name])=>name==='notes-share-changed').at(-1)[1];
 assert.equal(event.profileId,'default');assert.equal(event.profiles.some(profile=>profile.id===root.id),false);
});

test('IPC persists verified history, blocks edited files, and allows retry', async t => {
  const { dir, handlers, historyPath } = harness(t);handlers.get('desktop-settings-set')(null,{renameVerification:'full'});
  const source = path.join(dir, 'a.txt');
  fs.writeFileSync(source, 'AAAA');
  fs.utimesSync(source, 1700000000, 1700000000);
  const result = await handlers.get('rename')(null, [source], { prefix:'new_' });
  const renamed = result.moves[0].destination;
  const saved = JSON.parse(fs.readFileSync(historyPath));
  assert.equal(saved.version, 2);
  assert.equal(saved.state, 'completed');
  fs.writeFileSync(renamed, 'BBBB');
  await assert.rejects(handlers.get('undo')(), /修改或替換/);
  assert.equal(JSON.parse(fs.readFileSync(historyPath)).state, 'completed');
  assert.equal(fs.existsSync(source), false);
  fs.writeFileSync(renamed, 'AAAA');
  fs.utimesSync(renamed, 1700000000, 1700000000);
  assert.equal((await handlers.get('undo')()).changed, 1);
  assert.equal(fs.readFileSync(source, 'utf8'), 'AAAA');
  assert.equal(fs.existsSync(historyPath), false);
});

test('history write failure stops rename before touching source files', t => {
  const failWrites = new Proxy(fs, { get(target, key) {
    if (key === 'writeFileSync') return () => { throw new Error('history disk unavailable'); };
    return target[key];
  } });
  const { dir, handlers } = harness(t, { 'node:fs':failWrites });
  const source = path.join(dir, 'a.txt');
  fs.writeFileSync(source, 'AAAA');
  assert.throws(() => handlers.get('rename')(null, [source], {prefix:'new_'}), /history disk unavailable/);
  assert.equal(fs.readFileSync(source, 'utf8'), 'AAAA');
  assert.equal(fs.existsSync(path.join(dir, 'new_a.txt')), false);
});

test('an interrupted rename leaves a pending record and cannot replay undo', async t => {
  const core = require('../src/rename-core');
  const { dir, handlers, historyPath } = harness(t, {
    './rename-core': { ...core, executeMoves:()=>{ throw new Error('injected operation failure'); } }
  });
  const source = path.join(dir, 'a.txt'); fs.writeFileSync(source, 'A');
  assert.throws(() => handlers.get('rename')(null, [source], {prefix:'new_'}), /injected/);
  assert.equal(JSON.parse(fs.readFileSync(historyPath)).state, 'pending');
  await assert.rejects(handlers.get('undo')(), /未完整完成/);
  assert.equal(fs.readFileSync(source, 'utf8'), 'A');
});

test('theme IPC accepts only light or dark', t => {
  const { handlers, nativeTheme } = harness(t);
  handlers.get('set-theme')(null, 'light'); assert.equal(nativeTheme.themeSource, 'light');
  handlers.get('set-theme')(null, 'dark'); assert.equal(nativeTheme.themeSource, 'dark');
  assert.throws(() => handlers.get('set-theme')(null, 'unknown'), /不支援/);
});

test('a stale displayed preview cancels rename before writing history or files', t => {
  const {dir,handlers,historyPath}=harness(t);
  const source=path.join(dir,'a.txt');fs.writeFileSync(source,'A');
  const rules={nameTemplate:'{n}_{name}'};
  const plan=[{source,destination:path.join(dir,'outdated.txt')}];
  assert.throws(()=>handlers.get('rename')(null,[source],rules,plan),/預覽結果已變更/);
  assert.equal(fs.readFileSync(source,'utf8'),'A');assert.equal(fs.existsSync(historyPath),false);
  const preview=handlers.get('preview')(null,[source],rules);
  const correct=preview.rows.map(({source,destination})=>({source,destination}));
  assert.equal(handlers.get('rename')(null,[source],rules,correct).changed,1);
});

test('favorites IPC keeps collections independent and updates paths on rename and undo',async t=>{
  const {dir,handlers}=harness(t),source=path.join(dir,'a.txt');fs.writeFileSync(source,'A');
  handlers.get('favorites-add')(null,[source],['工作']);
  const original=handlers.get('favorites-list')().items[0];
  handlers.get('rename')(null,[source],{prefix:'new_'});
  const changed=handlers.get('favorites-list')().items[0];
  assert.equal(changed.path,path.join(dir,'new_a.txt'));assert.equal(changed.status,'ready');assert.equal(changed.id,original.id);
  await handlers.get('undo')();assert.equal(handlers.get('favorites-list')().items[0].path,source);
  assert.equal(handlers.get('favorites-remove')(null,[original.id]).removed,1);assert.equal(fs.readFileSync(source,'utf8'),'A');
});
test('folder bookmarks expand contents only when added to rename, respecting recursion',t=>{
  const {dir,handlers}=harness(t),folder=path.join(dir,'folder');fs.mkdirSync(folder);fs.mkdirSync(path.join(folder,'nested'));
  fs.writeFileSync(path.join(folder,'one.txt'),'1');fs.writeFileSync(path.join(folder,'nested','two.txt'),'2');
  handlers.get('favorites-add')(null,[folder]);const items=handlers.get('favorites-list')().items;
  assert.equal(items.length,1);assert.equal(items[0].type,'folder');
  assert.equal(handlers.get('favorites-to-rename')(null,[items[0].id],false).paths.length,1);
  assert.equal(handlers.get('favorites-to-rename')(null,[items[0].id],true).paths.length,2);
});
test('second-instance Explorer requests collect files once and activate favorites',t=>{
  const {dir,handlers,events}=harness(t),source=path.join(dir,'報表 & notes.txt');fs.writeFileSync(source,'A');
  const argv=['Studio.exe','--favorite','--',source];
  events.get('second-instance')(null,argv);events.get('second-instance')(null,argv);
  const result=handlers.get('favorites-list')();assert.equal(result.items.length,1);assert.equal(result.activate,true);
  assert.equal(handlers.get('favorites-list')().activate,false);
  const second=path.join(dir,'transferred.txt');fs.writeFileSync(second,'B');
  events.get('second-instance')(null,['reordered-argv'],dir,{favoritePaths:[second,'relative.txt']});
  assert.equal(handlers.get('favorites-list')().items.length,2);
});

test('IPC rejects other windows, frames and missing sender identity',t=>{
 const {rawHandlers}=harness(t);for(const event of [null,{}, {sender:{},senderFrame:{url:'https://example.com'}}])assert.throws(()=>rawHandlers.get('history')(event),/不受信任/);
});
test('window session blocks network, permissions, navigation and external windows',t=>{
 const {network}=harness(t);let canceled;network.request({url:'https://example.com'},result=>canceled=result.cancel);assert.equal(canceled,true);
 let permission;network.permission(null,'camera',result=>permission=result);assert.equal(permission,false);assert.equal(network.check(),false);assert.equal(network.windowOpen({url:'https://example.com'}).action,'deny');let prevented=false;network['will-navigate']({preventDefault:()=>prevented=true});assert.ok(prevented);
});
test('move IPC persists verified journal and synchronizes favorites through undo',async t=>{
 const {dir,handlers,historyPath}=harness(t);const source=path.join(dir,'a.txt'),folder=path.join(dir,'out');fs.writeFileSync(source,'A');fs.mkdirSync(folder);handlers.get('favorites-add')(null,[source],['saved']);
 const preview=handlers.get('move-preview')(null,[source],folder);assert.throws(()=>handlers.get('move-files')(null,[source],folder,[]),/預覽已變更/);assert.equal(fs.existsSync(historyPath),false);
 const result=await handlers.get('move-files')(null,[source],folder,preview);assert.equal(result.changed,1);assert.equal(handlers.get('history')().kind,'move');assert.equal(handlers.get('favorites-list')().items[0].path,path.join(folder,'a.txt'));
 await handlers.get('undo')();assert.equal(fs.readFileSync(source,'utf8'),'A');assert.equal(handlers.get('favorites-list')().items[0].path,source);
});
test('bulk open validates the entire selection, limits volume, and copies paths',async t=>{
 const {dir,handlers,opened,getCopied}=harness(t);const paths=Array.from({length:21},(_,i)=>path.join(dir,`item-${i}.txt`));paths.forEach(p=>fs.writeFileSync(p,'A'));handlers.get('favorites-add')(null,paths);const ids=handlers.get('favorites-list')().items.map(item=>item.id);
 await assert.rejects(()=>handlers.get('favorites-bulk-open')(null,ids),/最多開啟 20/);assert.equal(opened.length,0);
 assert.equal((await handlers.get('favorites-bulk-open')(null,ids.slice(0,2))).opened,2);handlers.get('favorites-copy-many')(null,ids.slice(0,2));assert.equal(getCopied(),paths.slice(0,2).join('\r\n'));
 const executable=path.join(dir,'danger.exe');fs.writeFileSync(executable,'data');handlers.get('favorites-add')(null,[executable]);const executableId=handlers.get('favorites-list')().items.find(item=>item.path===executable).id;await assert.rejects(()=>handlers.get('favorites-bulk-open')(null,[ids[0],executableId]),/自行開啟/);assert.equal(opened.length,2);
});

function configureQuickAction(h, type, options = {}) {
 const action = {id:require('node:crypto').randomUUID(),type,label:type,...options};
 h.handlers.get('desktop-settings-set')(null,{floatingQuickActions:[action]});
 return (event, anchor) => event?h.rawHandlers.get('floating-quick-action')(event,action.id,anchor):h.handlers.get('floating-quick-action')(null,action.id);
}

test('floating window has offline policy, limited IPC and can focus a tag in the main window',t=>{
 const h=harness(t),{handlers,rawHandlers,windows,registered,dir}=h;assert.ok(registered.has('CommandOrControl+Alt+B'));handlers.get('floating-show')();assert.equal(windows.length,2);const mini=windows[1];assert.equal(mini.options.alwaysOnTop,true);assert.equal(mini.options.webPreferences.sandbox,true);const event={sender:mini.webContents,senderFrame:mini.webContents.mainFrame};
 assert.ok(rawHandlers.get('desktop-settings-get')(event).floatingOnTop);for(const channel of ['rename','move-files','undo','favorites-add','favorites-update','favorites-add-tags','favorites-manage-tag','everything-status','everything-configure','everything-choose','everything-search','everything-cancel','everything-favorite','everything-to-rename','everything-tracking-list','everything-tracking-save','everything-tracking-remove','everything-tracking-configure','everything-tracking-refresh','everything-tracking-icons','everything-tracking-action','favorites-remove','context-menu-set','export-csv'])assert.throws(()=>rawHandlers.get(channel)(event),/不受信任/);assert.throws(()=>rawHandlers.get('desktop-settings-set')(event,{floatingOnTop:false}),/不受信任/);
 const source=path.join(dir,'work.txt');fs.writeFileSync(source,'work');handlers.get('favorites-add')(null,[source],['Work']);
 configureQuickAction(h,'open-tag-menu',{tag:'work'})(event);{const {template,options}=h.popup();template.find(item=>item.label==='在主視窗顯示此分類').click();options.callback();}assert.equal(handlers.get('favorites-list')().filterTag.tag,'work');assert.equal(handlers.get('favorites-list')().filterTag,null);
 registered.get('CommandOrControl+Alt+B')();assert.equal(mini.visible,false);registered.get('CommandOrControl+Alt+B')();assert.equal(mini.visible,true);
 handlers.get('desktop-settings-set')(null,{floatingOnTop:false,floatingShortcut:''});assert.equal(mini.onTop,false);assert.deepEqual([...registered.keys()],['CommandOrControl+Alt+S','CommandOrControl+Alt+D','CommandOrControl+Alt+Shift+F']);assert.ok(fs.existsSync(path.join(dir,'desktop-state.json')));
});
test('Explorer quick-tag requests survive reads by the floating tool and acknowledge only handled IDs',t=>{
 const {dir,events,handlers,rawHandlers,windows}=harness(t);const paths=['a.txt','b.txt'].map(name=>path.join(dir,name));paths.forEach(p=>fs.writeFileSync(p,'A'));events.get('second-instance')(null,['Studio.exe','--favorite','--',paths[0]]);events.get('second-instance')(null,['Studio.exe','--favorite','--',paths[1]]);
 handlers.get('floating-show')();const mini=windows[1];rawHandlers.get('desktop-settings-get')({sender:mini.webContents,senderFrame:mini.webContents.mainFrame});const result=handlers.get('favorites-list')();assert.equal(result.promptIds.length,2);handlers.get('favorites-tags-ack')(null,[result.promptIds[0]]);assert.equal(handlers.get('favorites-list')().promptIds.length,1);handlers.get('desktop-settings-set')(null,{explorerTagPrompt:false});assert.equal(handlers.get('favorites-list')().promptIds.length,0);
});

test('main-window close flushes the latest normal geometry and maximize state',t=>{
 const {dir,windows}=harness(t),main=windows[0];main.bounds={x:140,y:90,width:1180,height:740};main.maximized=true;main.emit('close');const saved=JSON.parse(fs.readFileSync(path.join(dir,'desktop-state.json'),'utf8'));assert.deepEqual(saved.windows.main.bounds,{x:140,y:90,width:1180,height:740});assert.equal(saved.windows.main.maximized,true);
});

test('path-list import IPC requires a current preview and merges tags through the catalog',t=>{
 const {dir,handlers}=harness(t),a=path.join(dir,'a.txt'),b=path.join(dir,'b.txt');fs.writeFileSync(a,'A');fs.writeFileSync(b,'B');handlers.get('favorites-add')(null,[a],['old']);const text=`"${a}"\n${b}\n${b}\nrelative.txt`,preview=handlers.get('favorites-import-preview')(null,text,['new']);assert.equal(preview.counts.duplicate,1);assert.throws(()=>handlers.get('favorites-import-paths')(null,text,['changed'],preview.token),/預覽已變更/);const result=handlers.get('favorites-import-paths')(null,text,['new'],preview.token);assert.equal(result.added,1);assert.equal(result.existing,1);assert.deepEqual(handlers.get('favorites-list')().items.find(i=>i.path===a).tags,['old','new']);
});
test('settings export IPC supports cancel and writes only a normalized configuration snapshot',async t=>{const {dir,handlers,dialog}=harness(t);dialog.showSaveDialog=async()=>({canceled:true});assert.equal((await handlers.get('export-settings')(null,{})).canceled,true);const filename=path.join(dir,'chosen.json');dialog.showSaveDialog=async()=>({canceled:false,filePath:filename});const result=await handlers.get('export-settings')(null,{settings:{rulesWidth:'630'},rules:{prefix:'new_'},favorites:['/private/file']});assert.equal(result.path,filename);const saved=JSON.parse(fs.readFileSync(filename,'utf8'));assert.equal(saved.settings.rulesWidth,'630');assert.equal(saved.naming.activeRules.prefix,'new_');assert.equal(saved.application.version,require('../package.json').version);assert.equal(JSON.stringify(saved).includes('/private/file'),false);});

test('custom global shortcuts reject duplicates and restore previous binding after registration failure',t=>{const h=harness(t),before=h.handlers.get('desktop-settings-get')();assert.throws(()=>h.handlers.get('desktop-settings-set')(null,{mainShortcut:before.floatingShortcut}),/相同/);assert.throws(()=>h.handlers.get('desktop-settings-set')(null,{mainShortcut:'A'}),/格式/);const original=h.shortcuts.register;h.shortcuts.register=(key,callback)=>key==='CommandOrControl+Shift+Q'?false:original(key,callback);assert.throws(()=>h.handlers.get('desktop-settings-set')(null,{mainShortcut:'Ctrl+Shift+Q'}),/保留原設定/);assert.equal(h.handlers.get('desktop-settings-get')().mainShortcut,before.mainShortcut);assert.ok(h.registered.has(before.mainShortcut));h.handlers.get('desktop-settings-set')(null,{mainShortcut:'Ctrl+Alt+9'});assert.ok(h.registered.has('CommandOrControl+Alt+9'));assert.equal(h.handlers.get('desktop-settings-get')().mainShortcut,'CommandOrControl+Alt+9');});

test('tag rename/delete IPC updates catalog without deleting bookmarks or files',t=>{const {dir,handlers}=harness(t),file=path.join(dir,'tagged.txt');fs.writeFileSync(file,'bytes');handlers.get('favorites-add')(null,[file],['Old']);assert.equal(handlers.get('favorites-manage-tag')(null,'Old','New',1).updated,1);assert.deepEqual(handlers.get('favorites-list')().items[0].tags,['New']);handlers.get('favorites-manage-tag')(null,'New',null,1);assert.equal(handlers.get('favorites-list')().items.length,1);assert.equal(fs.readFileSync(file,'utf8'),'bytes');});

test('Everything IPC gates selected result actions and preserves actual file contents',async t=>{let chosen,enabled=true;class Bridge{status(){return {supported:true,enabled,configured:true};}selection(token,indices){if(!enabled||token!=='valid'||JSON.stringify(indices)!=='[0]')throw Error('搜尋結果已過期');return [chosen];}configure(value){enabled=value;return this.status();}cancel(){}}const h=harness(t,{'./everything-bridge':{EverythingBridge:Bridge}});chosen=path.join(h.dir,'everything-result.txt');fs.writeFileSync(chosen,'original');assert.throws(()=>h.handlers.get('everything-favorite')(null,'fake',[0],[]),/過期/);assert.equal(h.handlers.get('everything-favorite')(null,'valid',[0],['工作']).added,1);assert.deepEqual(h.handlers.get('favorites-list')().items[0].tags,['工作']);assert.deepEqual(Array.from(h.handlers.get('everything-to-rename')(null,'valid',[0]).paths),[chosen]);assert.equal(fs.readFileSync(chosen,'utf8'),'original');h.handlers.get('everything-configure')(null,false,'');assert.throws(()=>h.handlers.get('everything-to-rename')(null,'valid',[0]),/過期/);});

test('settings tag choices read does not consume main activation or queued filters',t=>{const h=harness(t),a=path.join(h.dir,'a');fs.writeFileSync(a,'a');h.handlers.get('favorites-add')(null,[a],['Work']);configureQuickAction(h,'open-tag-menu',{tag:'work'})(null);{const {template,options}=h.popup();template.find(item=>item.label==='在主視窗顯示此分類').click();options.callback();}assert.equal(h.handlers.get('floating-tag-options')()[0].name,'Work');assert.equal(h.handlers.get('favorites-list')().filterTag.tag,'work');});

test('compact toolbar applies window preferences and only its own window can move or resize',t=>{
 const h=harness(t);h.handlers.get('floating-show')();
 const strip=h.windows[1],event={sender:strip.webContents,senderFrame:strip.webContents.mainFrame};
 const invoke=(channel,...args)=>h.rawHandlers.get(channel)(event,...args);
 const set=patch=>h.handlers.get('desktop-settings-set')(null,patch);
 assert.equal(strip.bounds.height,40);
 set({floatingOnTop:false,floatingOpacity:65});
 assert.equal(strip.onTop,false);
 assert.equal(strip.opacity,undefined);
 assert.equal(h.messages.at(-1)[1].settings.floatingOpacity,65);
 const before=strip.bounds.x,move=invoke('floating-drag-start');
 invoke('floating-drag-move',move.token,100,50);invoke('floating-drag-end',move.token);
 assert.equal(strip.bounds.x,before+100);
 const resize=invoke('floating-drag-start','resize-right');
 invoke('floating-drag-move',resize.token,50,100);
 assert.equal(invoke('floating-drag-end',resize.token).settings.floatingCollapsedWidth,610);
 assert.equal(strip.bounds.height,40);
 assert.throws(()=>invoke('floating-drag-move',resize.token,0,0),/結束/);
 for(const channel of ['floating-drag-start','floating-drag-move','floating-drag-end']){
  assert.throws(()=>h.rawHandlers.get(channel)({sender:{},senderFrame:strip.webContents.mainFrame}),/不受信任/);
 }
 set({collapseShortcut:'Ctrl+Alt+Space'});h.windows[0].hide();
 const toggle=h.registered.get('CommandOrControl+Alt+Space');
 toggle();assert.equal(strip.isVisible(),false);
 toggle();assert.equal(strip.isVisible(),true);assert.equal(h.windows[0].isVisible(),false);
 assert.equal(strip.bounds.height,40);
});

test('tag batch menu confirms once, opens folders and deduplicates locations; cancel has no effects',async t=>{const h=harness(t),a=path.join(h.dir,'a.txt'),folder=path.join(h.dir,'folder');fs.writeFileSync(a,'content');fs.mkdirSync(folder);h.handlers.get('favorites-add')(null,[a,folder],['Work']);h.handlers.get('floating-show')();const mini=h.windows[1],event={sender:mini.webContents,senderFrame:mini.webContents.mainFrame};const action={id:require('node:crypto').randomUUID(),type:'open-tag-menu',label:'Work',tag:'work'};h.handlers.get('desktop-settings-set')(null,{floatingQuickActions:[action]});let confirmed=0;h.dialog.showMessageBox=async(parent,options)=>{assert.equal(parent,mini);assert.equal(options.defaultId,1);confirmed++;return {response:0};};h.rawHandlers.get('floating-quick-action')(event,action.id);await h.popup().template.find(item=>item.label?.startsWith('批次開啟檔案')).click();assert.deepEqual(h.opened,[a,folder]);assert.equal(confirmed,1);h.opened.length=0;h.rawHandlers.get('floating-quick-action')(event,action.id);await h.popup().template.find(item=>item.label?.startsWith('批次開啟所在')).click();assert.deepEqual(h.opened,[h.dir]);h.opened.length=0;h.dialog.showMessageBox=async()=>({response:1});h.rawHandlers.get('floating-quick-action')(event,action.id);await h.popup().template.find(item=>item.label?.startsWith('批次開啟檔案')).click();assert.deepEqual(h.opened,[]);assert.throws(()=>h.rawHandlers.get('favorites-open-locations')(event,[]),/不受信任/);});
test('workspace IPC exports directly openable paths and keeps notes routes off the floating bridge',async t=>{const h=harness(t);const state=h.handlers.get('notes-template')(),sheet=state.document.sheets[0],file=path.join(h.dir,'source.txt');fs.writeFileSync(file,'content');const saved=h.handlers.get('favorites-add')(null,[file],[]),input={sheetId:sheet.id,title:'CLIENT_1',notes:'<script>not executed</script>',tags:[],values:{},favoriteIds:saved.ids,keepUnlinked:[]};const result=h.handlers.get('notes-record-save')(null,input),record=result.document.records[0];await h.handlers.get('notes-open-link')(null,record.id,0,'open');assert.deepEqual(h.opened,[file]);assert.throws(()=>h.handlers.get('notes-record-save')(null,{...input,favoriteIds:['not-a-favorite']}));h.handlers.get('floating-show')();const mini=h.windows[1],event={sender:mini.webContents,senderFrame:mini.webContents.mainFrame};for(const channel of ['notes-share-status','notes-share-choose','notes-share-configure','notes-share-check','notes-share-publish','notes-share-load','notes-context-menu','notes-add-paths','notes-choose-paths','notes-client-details','notes-batch-trash','notes-area-save','notes-area-remove','notes-record-duplicate','notes-copy','notes-get','notes-template','notes-sheet-save','notes-record-save','notes-trash','notes-history','notes-history-restore','notes-favorites','notes-open-link','notes-inspect-links','notes-export-preview','notes-export-save','notes-import-choose','notes-import-preview','notes-import-commit','notes-backup-choose','notes-backup-restore'])assert.throws(()=>h.rawHandlers.get(channel)(event),/不受信任/);const preview=h.handlers.get('notes-export-preview')(null,{scope:'all'}),out=path.join(h.dir,'share.json');h.dialog.showSaveDialog=async()=>({canceled:false,filePath:out});await h.handlers.get('notes-export-save')(null,preview.token);const packageData=JSON.parse(fs.readFileSync(out,'utf8'));assert.equal(packageData.document.records[0].fileLinks[0].favoriteId,null);h.dialog.showOpenDialog=async()=>({canceled:false,filePaths:[out]});await h.handlers.get('notes-import-choose')();const incoming=h.handlers.get('notes-import-preview')(null,'copy');const imported=h.handlers.get('notes-import-commit')(null,incoming.token),copy=imported.document.records.find(item=>item.id!==record.id);await h.handlers.get('notes-open-link')(null,copy.id,0,'open');assert.deepEqual(h.opened,[file,file]);assert.equal(fs.readFileSync(file,'utf8'),'content');});
test('workspace group and quick-action IPC copies sanitized tables and duplicates local records',t=>{
 const h=harness(t),state=h.handlers.get('notes-template')(null,'projects'),sheet=state.document.sheets[0],area=state.document.areas[0];assert.equal(area.name,'專案管理');const created=h.handlers.get('notes-record-save')(null,{sheetId:sheet.id,title:'=1+1',notes:'Notes',tags:[],values:{},favoriteIds:[],keepUnlinked:[]}),record=created.document.records[0];h.handlers.get('notes-copy')(null,{kind:'table',ids:[record.id],sheetId:sheet.id});assert.match(h.getCopied(),/'=1\+1/);const copied=h.handlers.get('notes-record-duplicate')(null,record.id,record.version);assert.equal(copied.document.records.length,2);const renamed=h.handlers.get('notes-area-save')(null,{...area,name:'New group',baseRevision:copied.revision});assert.equal(renamed.document.areas[0].name,'New group');const removed=h.handlers.get('notes-area-remove')(null,area.id,renamed.revision);assert.equal(removed.document.records.length,2);assert.equal(removed.document.sheets[0].areaId,null);
});
test('workspace batch trash is main-only, checks revisions and keeps source files intact',t=>{
 const h=harness(t),state=h.handlers.get('notes-template')(),root=state.document.sheets[0],contacts=state.document.sheets[1],source=path.join(h.dir,'keep.txt');fs.writeFileSync(source,'keep');const favorite=h.handlers.get('favorites-add')(null,[source],[]),client=h.handlers.get('notes-record-save')(null,{sheetId:root.id,title:'Client',notes:'',tags:[],values:{},favoriteIds:[],keepUnlinked:[]}),id=client.result.id;h.handlers.get('notes-record-save')(null,{sheetId:contacts.id,title:'Name only',notes:'',tags:[],values:{[contacts.fields[0].id]:[id]},favoriteIds:favorite.ids,keepUnlinked:[]});const next=h.handlers.get('notes-get')(),record=next.document.records.find(record=>record.id===id);assert.throws(()=>h.handlers.get('notes-batch-trash')(null,[{id,version:record.version}],true,next.revision-1),/已變更/);const result=h.handlers.get('notes-batch-trash')(null,[{id,version:record.version}],true,next.revision);assert.equal(result.result.count,2);assert.equal(fs.readFileSync(source,'utf8'),'keep');
});
test('workspace direct paths and explicit tag links are locally authorized and cannot be forged on import',async t=>{
 const h=harness(t),state=h.handlers.get('notes-template')(),sheet=state.document.sheets[0],source=path.join(h.dir,'doc.txt');fs.writeFileSync(source,'keep');const files=h.handlers.get('notes-add-paths')(null,[source]);h.handlers.get('favorites-add-tags')(null,files.ids,['Docs']);const input={sheetId:sheet.id,title:'Client',notes:'',tags:[],values:{},favoriteIds:files.ids,keepUnlinked:[],favoriteTags:['Docs'],keepPendingTags:[]},result=h.handlers.get('notes-record-save')(null,input);assert.equal(result.document.records[0].favoriteTagLinks[0].authorized,true);assert.throws(()=>h.handlers.get('notes-record-save')(null,{...input,favoriteTags:['Unknown']}),/標籤已變更/);const forged=h.handlers.get('notes-record-save')(null,{...input,title:'Forged',favoriteTags:undefined,keepPendingTags:undefined,favoriteTagLinks:[{tag:'Unknown',authorized:true}]});assert.deepEqual(forged.document.records[1].favoriteTagLinks,[]);assert.throws(()=>h.handlers.get('notes-record-save')(null,{...input,favoriteTags:[],keepPendingTags:['Unknown']}),/分享標籤/);h.dialog.showOpenDialog=async()=>({canceled:false,filePaths:[source]});const chosen=await h.handlers.get('notes-choose-paths')(null,'file');assert.ok(chosen.ids.length);h.dialog.showOpenDialog=async()=>({canceled:true});assert.equal((await h.handlers.get('notes-choose-paths')(null,'folder')).canceled,true);assert.equal(fs.readFileSync(source,'utf8'),'keep');
});
test('workspace native menus offer master and table actions without group management',t=>{
 const h=harness(t),state=h.handlers.get('notes-template')(),area=state.document.areas[0],sheet=state.document.sheets[1];h.handlers.get('notes-context-menu')(null,'area',area.id);const entries=h.popup().template;assert.ok(!entries.some(item=>item.label?.includes('群組')));entries.find(item=>item.label==='匯出主表及明細').click();const message=h.messages.find(item=>item[0]==='notes-context-action');assert.equal(message[1].id,area.id);assert.equal(message[1].command,'export-area');h.handlers.get('notes-context-menu')(null,'sheet',sheet.id);assert.ok(!h.popup().template.some(item=>item.label?.includes('群組')));assert.throws(()=>h.handlers.get('notes-context-menu')(null,'sheet','unknown'),/表格已變更/);
});
test('shared workspace snapshots require opt-in and import through the existing preview workflow',async t=>{
 const {fork}=require('node:child_process'),h=harness(t,{utilityProcess:{fork(modulePath){const child=fork(modulePath,{silent:true});child.postMessage=value=>child.send(value);return child;}}}),folder=path.join(h.dir,'share');fs.mkdirSync(folder);const initial=h.handlers.get('notes-share-status')();assert.equal(initial.enabled,false);assert.equal(h.handlers.get('app-info')().offline,true);h.dialog.showOpenDialog=async()=>({canceled:false,filePaths:[folder]});await h.handlers.get('notes-share-choose')();assert.equal(fs.readdirSync(folder).length,0);h.handlers.get('notes-template')();h.handlers.get('notes-share-configure')(null,{enabled:true});assert.equal(h.handlers.get('app-info')().offline,false);const published=await h.handlers.get('notes-share-publish')();assert.ok(published.name);const checked=await h.handlers.get('notes-share-check')();assert.equal(checked.total,1);await h.handlers.get('notes-share-load')(null,checked.files[0].name);const preview=h.handlers.get('notes-import-preview')(null,'copy');assert.ok(preview.token);h.handlers.get('notes-share-configure')(null,{enabled:false});assert.equal(h.handlers.get('app-info')().offline,true);assert.equal(fs.readdirSync(folder).length,1);
});

test('release history and all visible version surfaces use the app version; floating quick create remains curated',async t=>{
 const h=harness(t),info=h.handlers.get('app-info')();assert.equal(info.version,require('../package.json').version);assert.equal(info.history[0].version,info.version);for(const version of ['1.26.0','1.27.0','1.28.0'])assert.ok(info.history.some(item=>item.version===version));const html=fs.readFileSync(path.join(__dirname,'../src/index.html'),'utf8');assert.match(html,/id="app-version"/);assert.match(html,/id="info-history"/);assert.doesNotMatch(html,/class="version">v1\.25/);
 const state=h.handlers.get('notes-template')(),root=state.document.sheets[0],id=h.handlers.get('notes-record-save')(null,{sheetId:root.id,title:'Acme',notes:'Not copied',tags:[],values:{},favoriteIds:[],keepUnlinked:[]}).result.id;h.handlers.get('floating-show')();const mini=h.windows[1],event={sender:mini.webContents,senderFrame:mini.webContents.mainFrame};assert.equal(configureQuickAction(h,'new-master')(event).menu,true);h.popup().template[0].click();assert.equal(h.handlers.get('notes-navigation')().newMasterSheetId,root.id);for(const channel of ['notes-tabular-file','notes-tabular-preview','notes-tabular-commit'])assert.throws(()=>h.rawHandlers.get(channel)(event),/不受信任/);
});

test('native Excel choose, mapping preview and confirmed commit create details with no changes before confirmation',async t=>{
 const h=harness(t),JSZip=require('jszip'),zip=new JSZip();zip.file('xl/workbook.xml','<workbook xmlns:r="urn:r"><sheets><sheet name="Contacts" r:id="r1"/></sheets></workbook>');zip.file('xl/_rels/workbook.xml.rels','<Relationships><Relationship Id="r1" Target="worksheets/sheet1.xml"/></Relationships>');zip.file('xl/worksheets/sheet1.xml','<worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>Name</t></is></c><c r="B1" t="inlineStr"><is><t>Phone</t></is></c></row><row r="2"><c r="A2" t="inlineStr"><is><t>Alice</t></is></c><c r="B2" t="inlineStr"><is><t>00123</t></is></c></row></sheetData></worksheet>');const file=path.join(h.dir,'contacts.xlsx');fs.writeFileSync(file,await zip.generateAsync({type:'nodebuffer',compression:'DEFLATE'}));h.dialog.showOpenDialog=async()=>({canceled:false,filePaths:[file]});const source=await h.handlers.get('notes-tabular-file')();assert.equal(source.name,'contacts.xlsx');const template=h.handlers.get('notes-template')(),[root,contacts]=template.document.sheets,id=h.handlers.get('notes-record-save')(null,{sheetId:root.id,title:'Acme',notes:'',tags:[],values:{},favoriteIds:[],keepUnlinked:[]}).result.id,current=h.handlers.get('notes-get')(),M=require('../src/notes-model'),preview=h.handlers.get('notes-tabular-preview')(null,{sheetId:contacts.id,masterId:id,revision:current.revision,rows:source.sheets[0].rows,header:true,dateFormat:'ymd',mapping:M.suggestMapping(contacts,source.sheets[0].rows,true)});assert.equal(preview.count,1);assert.equal(h.handlers.get('notes-get')().document.records.length,1);const result=h.handlers.get('notes-tabular-commit')(null,preview.token),record=result.document.records.find(record=>record.title==='Alice');assert.equal(record.values[contacts.fields.find(field=>field.type==='phone').id],'00123');assert.deepEqual(record.values[contacts.fields[0].id],[id]);assert.ok(fs.existsSync(result.result.backup));
});

test('app-wide search uses stored metadata and clipboard only, and rejects floating-window IPC',t=>{
 const h=harness(t),state=h.handlers.get('notes-template')(),root=state.document.sheets[0];h.handlers.get('notes-record-save')(null,{sheetId:root.id,title:'SearchClient',notes:'Search note',tags:[],values:{},favoriteIds:[],keepUnlinked:[]});const r=h.handlers.get('studio-search')(null,'SearchClient',{sources:['records']},{});assert.equal(r.sections[0].items[0].title,'SearchClient');assert.equal(h.opened.length,0);h.handlers.get('studio-search-copy')(null,'C:\\Pending\\path.txt');assert.equal(h.getCopied(),'C:\\Pending\\path.txt');h.handlers.get('floating-show')();const mini=h.windows[1],event={sender:mini.webContents,senderFrame:mini.webContents.mainFrame};for(const channel of ['studio-search','studio-search-copy'])assert.throws(()=>h.rawHandlers.get(channel)(event,'SearchClient'),/不受信任/);assert.throws(()=>h.handlers.get('studio-search')(null,'x'.repeat(257)),/搜尋文字/);
});

test('native preference defaults are complete, detached and restricted to the main window',t=>{const h=harness(t),defaults=h.handlers.get('desktop-settings-defaults')();assert.deepEqual(JSON.parse(JSON.stringify(defaults)),JSON.parse(JSON.stringify(require('../src/desktop-state').DEFAULTS)));defaults.floatingQuickActions.push({type:'open-page'});assert.equal(h.handlers.get('desktop-settings-defaults')().floatingQuickActions.length,4);h.handlers.get('floating-show')();const mini=h.windows[1],event={sender:mini.webContents,senderFrame:mini.webContents.mainFrame};assert.throws(()=>h.rawHandlers.get('desktop-settings-defaults')(event),/不受信任/);});

test('home returns local overview metadata and only the main window can request the snapshot',t=>{const h=harness(t),state=h.handlers.get('notes-template')(),root=state.document.sheets[0];h.handlers.get('notes-record-save')(null,{sheetId:root.id,title:'DashboardClient',notes:'Hidden note',tags:[],values:{},favoriteIds:[],keepUnlinked:[]});const snapshot=h.handlers.get('studio-home')();assert.equal(snapshot.counts.groups,1);assert.equal(snapshot.counts.masters,1);assert.equal(snapshot.recentRecords[0].title,'DashboardClient');assert.doesNotMatch(JSON.stringify(snapshot),/Hidden note/);assert.equal(h.opened.length,0);h.handlers.get('floating-show')();const mini=h.windows[1],event={sender:mini.webContents,senderFrame:mini.webContents.mainFrame};assert.throws(()=>h.rawHandlers.get('studio-home')(event),/不受信任/);});

test('folder move IPC journals destination identities and keeps folder and child bookmarks ready through undo',async t=>{
 const {dir,handlers,historyPath}=harness(t),root=path.join(dir,'Client'),child=path.join(root,'a.txt'),target=path.join(dir,'out');fs.mkdirSync(root);fs.mkdirSync(path.join(root,'Empty'));fs.mkdirSync(target);fs.writeFileSync(child,'content');handlers.get('favorites-add')(null,[root,child],['Work']);const preview=handlers.get('move-preview')(null,[root],target);const result=await handlers.get('move-files')(null,[root],target,preview);assert.equal(result.changed,3);const journal=JSON.parse(fs.readFileSync(historyPath));assert.equal(journal.version,3);assert.equal(journal.state,'completed');assert.ok(journal.moves.every(move=>move.destinationFingerprint));assert.ok(handlers.get('favorites-list')().items.every(item=>item.status==='ready'&&item.path.startsWith(target+path.sep)));await handlers.get('undo')();assert.equal(fs.readFileSync(child,'utf8'),'content');assert.ok(handlers.get('favorites-list')().items.every(item=>item.status==='ready'&&[root,child].includes(item.path)));
});
test('copy fallback IPC synchronizes new bookmark identities in movement, undo and failure recovery',async t=>{
 const coreFile=path.resolve(__dirname,'../src/move-core.js'),module={exports:{}},actual=createRequire(coreFile);let failUnlink=null;const mockedFs=new Proxy(fs,{get:(target,key)=>key==='linkSync'?()=>{throw Object.assign(new Error('cross device'),{code:'EXDEV'});}:key==='unlinkSync'?filepath=>{if(filepath===failUnlink){failUnlink=null;throw new Error('locked source');}return fs.unlinkSync(filepath);}:target[key]});vm.runInNewContext(fs.readFileSync(coreFile,'utf8'),{module,require:name=>name==='node:fs'?mockedFs:actual(name)},{filename:coreFile});const {dir,handlers}=harness(t,{'./move-core':module.exports,'./relocation-job':{run:input=>({result:Promise.resolve().then(()=>require('../src/relocation-perform').perform(input,{executeRelocation:module.exports.executeRelocation})),cancel(){}})}}),a=path.join(dir,'a.txt'),b=path.join(dir,'b.txt'),target=path.join(dir,'out');fs.writeFileSync(a,'alpha');fs.writeFileSync(b,'beta');fs.mkdirSync(target);handlers.get('favorites-add')(null,[a,b],['Work']);const first=handlers.get('move-preview')(null,[a,b],target);await handlers.get('move-files')(null,[a,b],target,first);assert.ok(handlers.get('favorites-list')().items.every(item=>item.status==='ready'));await handlers.get('undo')();assert.ok(handlers.get('favorites-list')().items.every(item=>item.status==='ready'));failUnlink=b;const second=handlers.get('move-preview')(null,[a,b],target);await assert.rejects(handlers.get('move-files')(null,[a,b],target,second),/已還原來源/);assert.ok(handlers.get('favorites-list')().items.every(item=>item.status==='ready'&&[a,b].includes(item.path)));assert.equal(fs.readFileSync(a,'utf8'),'alpha');assert.equal(fs.readFileSync(b,'utf8'),'beta');
});
test('tag delete IPC optionally removes bookmark links while keeping the actual file and unrelated bookmarks',t=>{
 const {dir,handlers}=harness(t),a=path.join(dir,'a.txt'),b=path.join(dir,'b.txt');fs.writeFileSync(a,'a');fs.writeFileSync(b,'b');const saved=handlers.get('favorites-add')(null,[a],['Work','Other']);handlers.get('favorites-add')(null,[b],['Other']);assert.throws(()=>handlers.get('favorites-manage-tag')(null,'Work',null,1,{removeFavorites:true,expectedIds:['wrong']}),/項目已變更/);assert.equal(handlers.get('favorites-list')().items.length,2);const result=handlers.get('favorites-manage-tag')(null,'work',null,1,{removeFavorites:true,expectedIds:saved.ids});assert.equal(result.removed,1);assert.equal(handlers.get('favorites-list')().items.length,1);assert.equal(fs.readFileSync(a,'utf8'),'a');assert.equal(fs.readFileSync(b,'utf8'),'b');
});

test('physical removal requires a cancel-default native second confirmation',async t=>{
 const {dir,handlers,dialog,shell,messages}=harness(t),source=path.join(dir,'trash.txt');fs.writeFileSync(source,'keep');const ids=handlers.get('favorites-add')(null,[source],['Work']).ids;let confirmations=0,called=0;
 dialog.showMessageBox=async(_,options)=>{confirmations++;assert.equal(options.defaultId,1);assert.equal(options.cancelId,1);assert.match(options.detail,/trash\.txt/);assert.match(options.title,/第二次確認/);return {response:1};};shell.trashItem=async()=>called++;
 const canceled=await handlers.get('favorites-remove')(null,ids,{trashFiles:true});assert.equal(canceled.canceled,true);assert.equal(confirmations,1);assert.equal(called,0);assert.ok(fs.existsSync(source));assert.equal(handlers.get('favorites-list')().items.length,1);
 dialog.showMessageBox=async()=>({response:0});shell.trashItem=async p=>{called++;fs.unlinkSync(p);};const result=await handlers.get('favorites-remove')(null,ids,{trashFiles:true});assert.equal(result.trashed,1);assert.equal(called,1);assert.equal(handlers.get('favorites-list')().items.length,0);assert.ok(messages.some(([channel,payload])=>channel==='favorites-changed'&&payload.trashedPaths?.includes(source)));
});
test('tag recycling catches membership changes during second confirmation and keeps every file',async t=>{
 const {dir,handlers,dialog,shell}=harness(t),a=path.join(dir,'a.txt'),b=path.join(dir,'b.txt');fs.writeFileSync(a,'a');fs.writeFileSync(b,'b');const ids=handlers.get('favorites-add')(null,[a],['Work']).ids;
 dialog.showMessageBox=async()=>{handlers.get('favorites-add')(null,[b],['Work']);return {response:0};};shell.trashItem=async()=>assert.fail('must not trash');await assert.rejects(handlers.get('favorites-manage-tag')(null,'Work',null,1,{removeFavorites:true,expectedIds:ids,trashFiles:true}),/已變更/);assert.equal(fs.readFileSync(a,'utf8'),'a');assert.equal(handlers.get('favorites-list')().items.length,2);
});
test('numbering move IPC rejects a stale target without silently allocating a new name',t=>{
 const {dir,handlers,historyPath}=harness(t),source=path.join(dir,'a.txt'),target=path.join(dir,'target');fs.writeFileSync(source,'source');fs.mkdirSync(target);fs.writeFileSync(path.join(target,'a.txt'),'existing');const options={conflict:'number'},plan=handlers.get('move-preview')(null,[source],target,options);assert.match(plan[0].destination,/a\(1\)\.txt$/);fs.writeFileSync(plan[0].destination,'racing');assert.throws(()=>handlers.get('move-files')(null,[source],target,plan,options),/預覽已變更/);assert.equal(fs.readFileSync(source,'utf8'),'source');assert.equal(fs.existsSync(historyPath),false);
});
test('move scope IPC resolves sources without pickers and rejects a changed complete-folder preview',t=>{
 const {dir,handlers,historyPath}=harness(t),root=path.join(dir,'Client'),target=path.join(dir,'target');fs.mkdirSync(root);fs.mkdirSync(target);const a=path.join(root,'a.txt');fs.writeFileSync(a,'a');const resolved=handlers.get('move-sources')(null,[a],'folders');assert.deepEqual(resolved,[root]);const options={scope:'folders'},plan=handlers.get('move-preview')(null,[a],target,options);assert.equal(plan[0].kind,'folder');fs.writeFileSync(path.join(root,'new.txt'),'new');assert.throws(()=>handlers.get('move-files')(null,[a],target,plan,options),/預覽已變更/);assert.equal(fs.existsSync(historyPath),false);assert.equal(fs.readFileSync(a,'utf8'),'a');assert.deepEqual(fs.readdirSync(target),[]);
});

test('floating quick capture validates stored targets, queues forms without saving, and prevents pending request replacement',t=>{
 const h=harness(t);h.handlers.get('desktop-settings-set')(null,{floatingQuickMode:'main'});const state=h.handlers.get('notes-template')(),[root,detail]=state.document.sheets;
 const created=h.handlers.get('notes-record-save')(null,{sheetId:root.id,title:'Acme',notes:'',tags:[],values:{},favoriteIds:[],keepUnlinked:[]}),master=created.result.id;
 const action={id:require('node:crypto').randomUUID(),type:'new-record',label:'新增聯絡人',sheetId:detail.id,masterId:master,enabled:true};h.handlers.get('desktop-settings-set')(null,{floatingQuickActions:[action]});
 const options=h.handlers.get('quick-action-options')();assert.equal(options.sheets.find(s=>s.id===detail.id).parentSheetId,root.id);assert.equal(options.masters[0].id,master);
 h.handlers.get('floating-show')();const mini=h.windows[1],event={sender:mini.webContents,senderFrame:mini.webContents.mainFrame};
 for(const channel of ['quick-action-options','desktop-settings-set'])assert.throws(()=>h.rawHandlers.get(channel)(event),/不受信任/);
 assert.equal(h.rawHandlers.get('floating-quick-action')(event,action.id).opened,true);assert.equal(h.handlers.get('notes-get')().document.records.length,1);assert.throws(()=>h.rawHandlers.get('floating-quick-action')(event,action.id),/仍待開啟/);
 const target=h.handlers.get('notes-navigation')();assert.equal(target.newRecordSheetId,detail.id);assert.equal(target.masterId,master);assert.equal(h.handlers.get('notes-navigation')(),null);
 h.handlers.get('notes-trash')(null,'record',master,created.document.records[0].version,false);assert.throws(()=>h.rawHandlers.get('floating-quick-action')(event,action.id),/主紀錄/);
 h.handlers.get('desktop-settings-set')(null,{floatingQuickActions:[{...action,type:'open-sheet',masterId:undefined}]});h.rawHandlers.get('floating-quick-action')(event,action.id);assert.equal(h.handlers.get('notes-navigation')().openSheetId,detail.id);
 assert.throws(()=>h.handlers.get('desktop-settings-set')(null,{floatingQuickActions:[{...action,type:'command'}]}),/無效/);
 h.handlers.get('desktop-settings-set')(null,{floatingQuickActions:[{...action,sheetId:require('node:crypto').randomUUID(),masterId:undefined}]});assert.throws(()=>h.rawHandlers.get('floating-quick-action')(event,action.id),/表格已移除/);
});
test('tagged clipboard shortcut queues a review without importing files and respects clipboard opt-in and size bounds',async t=>{
 const h=harness(t);h.handlers.get('desktop-settings-set')(null,{floatingQuickMode:'main'});const file=path.join(h.dir,'original.txt');fs.writeFileSync(file,'original');let reads=0;h.clipboard.readText=async()=>{reads++;return file;};
 const action={id:require('node:crypto').randomUUID(),type:'import-paths',label:'匯入合約',enabled:true,tags:['合約'],useClipboard:true};h.handlers.get('desktop-settings-set')(null,{floatingQuickActions:[action]});await h.handlers.get('floating-quick-action')(null,action.id);assert.throws(()=>h.handlers.get('floating-quick-action')(null,action.id),/仍待開啟/);
 const result=h.handlers.get('favorites-list')();assert.equal(result.items.length,0);assert.deepEqual(Array.from(result.importRequest.tags),['合約']);assert.equal(result.importRequest.text,file);assert.equal(fs.readFileSync(file,'utf8'),'original');assert.equal(reads,1);assert.equal(h.handlers.get('favorites-list')().importRequest,null);
 h.handlers.get('desktop-settings-set')(null,{floatingQuickActions:[{...action,useClipboard:false}]});h.handlers.get('floating-quick-action')(null,action.id);assert.equal(h.handlers.get('favorites-list')().importRequest.text,'');assert.equal(reads,1);
 h.clipboard.readText=async()=> 'x'.repeat(2*1024*1024+1);h.handlers.get('desktop-settings-set')(null,{floatingQuickActions:[action]});await assert.rejects(h.handlers.get('floating-quick-action')(null,action.id),/2 MB/);assert.equal(h.handlers.get('favorites-list')().items.length,0);
});

test('a delayed clipboard read cannot redirect paths after a shortcut or its destination changes',async t=>{
 const h=harness(t),update=h.handlers.get('desktop-settings-set');
 const action={id:require('node:crypto').randomUUID(),type:'import-paths',label:'匯入',enabled:true,tags:['原始'],useClipboard:true};
 for(const next of [{...action,tags:['已調整']},{...action,useClipboard:false},null]){
  update(null,{floatingQuickMode:'main',floatingQuickActions:[action]});
  let resolve;
  h.clipboard.readText=()=>new Promise(done=>{resolve=done;});
  const request=h.handlers.get('floating-quick-action')(null,action.id);
  update(null,next?{floatingQuickActions:[next]}:{floatingQuickMode:'popup'});
  resolve('private path');
  await assert.rejects(request,/快捷動作已變更/);
  assert.ok(!h.handlers.get('favorites-list')().importRequest);
 }
});

test('async quick capture preserves the snippet limit and reports clipboard failures',async t=>{
 const h=harness(t),read=h.handlers.get('workflow-clipboard');
 h.clipboard.readText=async()=> '字'.repeat(100001);
 assert.equal(await read(null,true),null);
 assert.equal((await read(null,false)).length,100000);
 h.clipboard.readText=async()=>{throw Error('clipboard busy');};
 await assert.rejects(read(null,true),/clipboard busy/);
 h.clipboard.writeText=async()=>{throw Error('clipboard locked');};
 await assert.rejects(h.handlers.get('workflow-ocr-copy')(null,'copy me'),/clipboard locked/);
});

test('quick popup imports remain beside pinned floating tools, keep main hidden and allow only their own IPC',async t=>{
 const h=harness(t),file=path.join(h.dir,'contract.txt');fs.writeFileSync(file,'content');const action={id:require('node:crypto').randomUUID(),type:'import-paths',label:'合約',tags:['合約'],useClipboard:true,enabled:true};h.clipboard.readText=async()=>file;h.handlers.get('desktop-settings-set')(null,{floatingQuickActions:[action]});h.handlers.get('floating-show')();const main=h.windows[0],mini=h.windows[1];main.hide();const event={sender:mini.webContents,senderFrame:mini.webContents.mainFrame};assert.equal((await h.rawHandlers.get('floating-quick-action')(event,action.id)).popup,true);const popup=h.windows[2],popupEvent={sender:popup.webContents,senderFrame:popup.webContents.mainFrame};assert.equal(main.visible,false);assert.equal(mini.visible,true);assert.equal(popup.options.parent,mini);assert.equal(popup.options.alwaysOnTop,true);assert.equal(h.rawHandlers.get('floating-capture-get')(popupEvent).text,file);
 for(const source of [event,{sender:mini.webContents,senderFrame:popup.webContents.mainFrame},{sender:{},senderFrame:popup.webContents.mainFrame}])assert.throws(()=>h.rawHandlers.get('floating-capture-get')(source),/不受信任/);
 for(const channel of ['notes-get','notes-record-save','favorites-list','desktop-settings-set','floating-quick-action'])assert.throws(()=>h.rawHandlers.get(channel)(popupEvent),/不受信任/);
 const preview=h.rawHandlers.get('floating-capture-preview')(popupEvent,{text:file,tags:['合約']});assert.equal(h.handlers.get('favorites-list')().items.length,0);h.rawHandlers.get('floating-capture-commit')(popupEvent,preview.token);assert.equal(h.handlers.get('favorites-list')().items.length,1);assert.equal(main.visible,false);assert.equal(mini.visible,true);h.rawHandlers.get('floating-capture-close')(popupEvent);assert.equal(popup.destroyed,true);
 h.handlers.get('desktop-settings-set')(null,{floatingQuickMode:'main'});await h.rawHandlers.get('floating-quick-action')(event,action.id);assert.equal(main.visible,true);assert.equal(mini.visible,true);assert.equal(h.handlers.get('favorites-list')().importRequest.text,file);
});
test('configured file drops route to record previews or an outside native choice menu without opening main',t=>{
 const h=harness(t),state=h.handlers.get('notes-template')(),sheet=state.document.sheets[0],file=path.join(h.dir,'item.txt');fs.writeFileSync(file,'unchanged');const action={id:require('node:crypto').randomUUID(),type:'new-record',label:'建立檔案紀錄',sheetId:sheet.id,enabled:true};h.handlers.get('desktop-settings-set')(null,{floatingQuickActions:[action],floatingDropMode:'records',floatingDropActionId:action.id});h.handlers.get('floating-show')();const main=h.windows[0],mini=h.windows[1],event={sender:mini.webContents,senderFrame:mini.webContents.mainFrame};main.hide();assert.equal(h.rawHandlers.get('floating-drop')(event,[file],null).popup,true);let popup=h.windows[2],pe={sender:popup.webContents,senderFrame:popup.webContents.mainFrame};const data=h.rawHandlers.get('floating-capture-get')(pe);assert.equal(data.kind,'drop-records');const p=h.rawHandlers.get('floating-capture-preview')(pe,{title:'',notes:'',tags:[],values:{}});assert.equal(h.handlers.get('notes-get')().document.records.length,0);h.rawHandlers.get('floating-capture-commit')(pe,p.token);assert.equal(h.handlers.get('notes-get')().document.records.length,1);assert.equal(main.visible,false);h.rawHandlers.get('floating-capture-close')(pe);
 h.handlers.get('desktop-settings-set')(null,{floatingDropMode:'ask'});assert.equal(h.rawHandlers.get('floating-drop')(event,[file],null).menu,true);assert.equal(h.popup().options.window,mini);assert.match(h.popup().template[2].label,/建立表格紀錄/);h.popup().template[2].click();popup=h.windows[3];assert.ok(popup);assert.equal(main.visible,false);assert.equal(mini.visible,true);assert.equal(fs.readFileSync(file,'utf8'),'unchanged');
});

test('fast mode is the default and history retains it after settings change; mismatched confirmation never renames',async t=>{
 const h=harness(t),source=path.join(h.dir,'a.txt');fs.writeFileSync(source,'A');assert.equal(h.handlers.get('desktop-settings-get')().renameVerification,'fast');assert.throws(()=>h.handlers.get('rename')(null,[source],{prefix:'x_'},undefined,'full'),/模式已變更/);assert.equal(fs.existsSync(source),true);const result=h.handlers.get('rename')(null,[source],{prefix:'x_'}),saved=JSON.parse(fs.readFileSync(h.historyPath));assert.equal(saved.version,4);assert.equal(saved.verification,'fast');assert.equal(saved.moves[0].expectedFingerprint.sha256,undefined);h.handlers.get('desktop-settings-set')(null,{renameVerification:'full'});assert.equal(h.handlers.get('history')().verification,'fast');assert.equal((await h.handlers.get('undo')()).changed,1);assert.equal(fs.readFileSync(source,'utf8'),'A');assert.equal(result.changed,1);
});
test('full-mode IPC reports progress, blocks simultaneous file mutations and shutdown, and releases the lock on completion',async t=>{
 const h=harness(t),source=path.join(h.dir,'a.bin');fs.writeFileSync(source,Buffer.alloc(1024*1024,65));h.handlers.get('desktop-settings-set')(null,{renameVerification:'full'});const pending=h.handlers.get('rename')(null,[source],{prefix:'x_'},undefined,'full',{operationId:71});assert.throws(()=>h.handlers.get('rename')(null,[source],{prefix:'y_'}),/仍在執行/);assert.throws(()=>h.handlers.get('move-files')(),/仍在執行/);let prevented=false;h.events.get('before-quit')({preventDefault(){prevented=true;}});assert.equal(prevented,true);assert.equal((await pending).changed,1);assert.ok(h.messages.some(([channel,value])=>channel==='rename-progress'&&value.id===71&&value.detail.includes('MB')));h.handlers.get('desktop-settings-set')(null,{renameVerification:'fast'});assert.equal(h.handlers.get('history')().verification,'full');await h.handlers.get('undo')();assert.equal(fs.existsSync(source),true);assert.equal(h.handlers.get('rename')(null,[source],{prefix:'z_'}).changed,1);
});

test('diagnostic IPC records sync and async failures without saving arguments or altering errors',async t=>{
 const h=harness(t);assert.throws(()=>h.handlers.get('desktop-settings-set')(null,{renameVerification:'secret-input'}),/模式無效/);
 h.shell.openPath=async()=> 'open failure';await assert.rejects(h.handlers.get('diagnostics-open')(),/open failure/);
 const status=h.handlers.get('diagnostics-status')(null,true);assert.ok(status.recent.some(row=>row.action==='desktop-settings-set'));assert.ok(status.recent.some(row=>row.action==='diagnostics-open'));assert.ok(!JSON.stringify(status.recent).includes('secret-input'));
 h.handlers.get('desktop-settings-set')(null,{diagnosticsEnabled:false});const count=h.handlers.get('diagnostics-status')(null,true).recent.length;assert.throws(()=>h.handlers.get('desktop-settings-set')(null,{renameVerification:'another-invalid'}));assert.equal(h.handlers.get('diagnostics-status')(null,true).recent.length,count);
});
test('diagnostic renderer reports are bounded and management operations require main frame',async t=>{
 const h=harness(t);h.handlers.get('floating-show')();const mini=h.windows[1],event={sender:mini.webContents,senderFrame:mini.webContents.mainFrame};
 assert.equal(h.rawHandlers.get('diagnostics-report')(event,{context:'test',message:'problem '+ 'x'.repeat(10000),clipboard:'PRIVATE-FORM',path:'PRIVATE-PATH'}).recorded,true);
 assert.throws(()=>h.rawHandlers.get('diagnostics-status')(event,true),/不受信任/);assert.throws(()=>h.rawHandlers.get('diagnostics-clear')(event),/不受信任/);
 const recent=h.handlers.get('diagnostics-status')(null,true).recent;assert.ok(recent.some(row=>row.source==='floating'&&row.message.length===6000));assert.ok(!JSON.stringify(recent).includes('PRIVATE-'));
 assert.throws(()=>h.rawHandlers.get('diagnostics-report')({sender:mini.webContents,senderFrame:{url:'https://evil.example'}},{message:'injected'}),/不受信任/);assert.ok(!JSON.stringify(h.handlers.get('diagnostics-status')(null,true)).includes('injected'));
});
test('diagnostic export and clearing are explicit and cancellation preserves logs',async t=>{
 const h=harness(t);h.handlers.get('diagnostics-report')(null,{message:'example'});const file=path.join(h.dir,'report.json');h.dialog.showSaveDialog=async()=>({canceled:true});assert.equal((await h.handlers.get('diagnostics-export')()).canceled,true);assert.equal(fs.existsSync(file),false);
 h.dialog.showSaveDialog=async()=>({canceled:false,filePath:file});const exported=await h.handlers.get('diagnostics-export')();assert.equal(exported.count,1);const data=JSON.parse(fs.readFileSync(file));assert.equal(data.format,'BulkFileStudio.Diagnostics');assert.equal(data.entries[0].message,'example');assert.equal(data.environment.version,require('../package.json').version);
 h.dialog.showMessageBox=async(_,options)=>{assert.equal(options.defaultId,1);return {response:1};};assert.equal((await h.handlers.get('diagnostics-clear')()).canceled,true);assert.equal(h.handlers.get('diagnostics-status')(null,true).recent.length,1);
 h.dialog.showMessageBox=async()=>({response:0});assert.equal((await h.handlers.get('diagnostics-clear')()).removed,1);assert.equal(h.handlers.get('diagnostics-status')(null,true).recent.length,0);assert.equal(fs.existsSync(file),true);
});

test('shared updates establish baseline only after confirmed update import, require renderer idle and back up before auto apply',async t=>{
 const {fork}=require('node:child_process'),crypto=require('node:crypto'),M=require('../src/notes-model'),{perform,packageIdentity}=require('../src/notes-share-worker');
 const h=harness(t,{utilityProcess:{fork(modulePath){const child=fork(modulePath,{silent:true});child.postMessage=value=>child.send(value);return child;}}}),folder=path.join(h.dir,'shared');fs.mkdirSync(folder);h.dialog.showOpenDialog=async()=>({canceled:false,filePaths:[folder]});await h.handlers.get('notes-share-choose')();
 const source=crypto.randomUUID(),document=M.template(()=>crypto.randomUUID(),'2026-11-02T00:00:00Z');let remoteRevision=0,publicationTime=Date.now();const publish=()=>{const result=perform({action:'publish',folder,deviceId:source,revision:++remoteRevision,data:M.exportPackage(document,{scope:'all'})});const name=result.name.replace('-'+packageIdentity(result.name).published+'-','-'+(publicationTime++)+'-');if(name!==result.name)fs.renameSync(path.join(folder,result.name),path.join(folder,name));return name;};
 h.handlers.get('notes-share-configure')(null,{enabled:true,followSource:source,receiveMode:'auto'});const first=publish();await h.handlers.get('notes-share-check')();assert.equal(h.handlers.get('notes-share-status')().lastAccepted,null);await h.handlers.get('notes-share-load')(null,first);const preview=h.handlers.get('notes-import-preview')(null,'update');h.handlers.get('notes-import-commit')(null,preview.token);assert.equal(h.handlers.get('notes-share-status')().lastAccepted.name,first);
 let idle=false;h.windows[0].webContents.send=(channel,id)=>{if(channel==='notes-share-idle-query')h.handlers.get('notes-share-idle')(null,id,idle);};document.areas[0].name='Changed remotely';const next=publish();await h.handlers.get('notes-share-check')();assert.equal(h.handlers.get('notes-share-status')().lastAccepted.name,first);idle=true;await h.handlers.get('notes-share-check')();const received=h.handlers.get('notes-share-status')();assert.equal(received.lastAccepted.name,next);assert.ok(fs.existsSync(received.lastAutoBackup));assert.equal(h.handlers.get('notes-get')().document.areas[0].name,'Changed remotely');
 h.handlers.get('notes-template')();document.areas[0].name='Second remote update';publish();await h.handlers.get('notes-share-check')();assert.equal(h.handlers.get('notes-share-status')().notice,null);const merged=h.handlers.get('notes-get')().document;assert.equal(merged.areas[0].name,'Second remote update');assert.equal(merged.areas.length,2);
});

test('shared reminders show one local desktop notification, open the app on click, and honour ignore and notification switches',async t=>{
 const {fork}=require('node:child_process'),crypto=require('node:crypto'),M=require('../src/notes-model'),{perform}=require('../src/notes-share-worker'),notices=[];
 class Notification{static isSupported(){return true;}constructor(options){this.options=options;this.events={};notices.push(this);}on(event,callback){this.events[event]=callback;}show(){this.shown=true;}close(){this.closed=true;}}
 const h=harness(t,{Notification,utilityProcess:{fork(modulePath){const child=fork(modulePath,{silent:true});child.postMessage=value=>child.send(value);return child;}}}),folder=path.join(h.dir,'share');fs.mkdirSync(folder);h.dialog.showOpenDialog=async()=>({canceled:false,filePaths:[folder]});await h.handlers.get('notes-share-choose')();h.handlers.get('notes-share-configure')(null,{enabled:true});
 const source=crypto.randomUUID(),doc=M.template(()=>crypto.randomUUID(),'2026-11-02T00:00:00Z');perform({action:'publish',folder,deviceId:source,revision:1,data:M.exportPackage(doc,{scope:'all'})});await h.handlers.get('notes-share-check')();assert.equal(notices.length,1);assert.equal(notices[0].shown,true);assert.ok(!notices[0].options.body.includes(source));notices[0].events.click();assert.ok(h.messages.some(message=>message[0]==='notes-share-open-request'));await h.handlers.get('notes-share-check')();assert.equal(notices.length,1);
 h.handlers.get('notes-share-configure')(null,{desktopNotifications:false});await h.handlers.get('notes-share-check')();assert.equal(notices.length,1);h.handlers.get('notes-share-configure')(null,{receiveMode:'ignore',desktopNotifications:true});await h.handlers.get('notes-share-check')();assert.equal(notices.length,1);
});
test('import differences and audit sources stay main-only and preview cancellation does not write data',async t=>{
 const {fork}=require('node:child_process'),h=harness(t,{utilityProcess:{fork(modulePath){const child=fork(modulePath,{silent:true});child.postMessage=value=>child.send(value);return child;}}}),state=h.handlers.get('notes-template')(),folder=path.join(h.dir,'share');fs.mkdirSync(folder);h.dialog.showOpenDialog=async()=>({canceled:false,filePaths:[folder]});const {perform}=require('../src/notes-share-worker'),M=require('../src/notes-model'),source=require('node:crypto').randomUUID();perform({action:'publish',folder,deviceId:source,revision:5,data:M.exportPackage(state.document,{scope:'all'})});await h.handlers.get('notes-share-choose')();h.handlers.get('notes-share-configure')(null,{enabled:true});const checked=await h.handlers.get('notes-share-check')();await h.handlers.get('notes-share-load')(null,checked.files[0].name);const preview=h.handlers.get('notes-import-preview')(null,'update');assert.equal(preview.context.sourceRevision,5);assert.equal(preview.context.source,source);h.handlers.get('floating-show')();const mini=h.windows[1],event={sender:mini.webContents,senderFrame:mini.webContents.mainFrame};assert.throws(()=>h.rawHandlers.get('notes-import-details')(event,preview.token,'id'),/不受信任/);h.handlers.get('notes-preview-cancel')(null,preview.token);assert.equal(h.handlers.get('notes-get')().revision,state.revision);assert.throws(()=>h.handlers.get('notes-import-commit')(null,preview.token),/失效/);
});

test('new page shortcuts stay within the app and reminder IPC schedules data without changing workspace revision',async t=>{const h=harness(t),id=require('node:crypto').randomUUID(),action={id,type:'open-page',label:'首頁',page:'home'};h.handlers.get('desktop-settings-set')(null,{floatingQuickActions:[action]});h.handlers.get('floating-show')();const mini=h.windows[1],event={sender:mini.webContents,senderFrame:mini.webContents.mainFrame};h.rawHandlers.get('floating-quick-action')(event,id);assert.ok(h.messages.some(message=>message[0]==='open-app-page'&&message[1]==='home'));const sheet=h.handlers.get('notes-sheet-save')(null,{name:'Tasks',fields:[]}).document.sheets[0],state=h.handlers.get('notes-record-save')(null,{sheetId:sheet.id,title:'Call',values:{},notes:'',tags:[],favoriteIds:[],keepUnlinked:[]}),record=state.document.records[0];const result=h.handlers.get('reminders-save')(null,{recordId:record.id,at:new Date(Date.now()+3600000).toISOString(),repeat:'none',delivery:'overlay'});assert.equal(result.items.length,1);assert.equal(h.handlers.get('notes-get')().revision,state.revision);assert.throws(()=>h.rawHandlers.get('reminders-list')(event),/不受信任/);h.handlers.get('desktop-settings-set')(null,{remindersEnabled:false});assert.equal(h.handlers.get('reminders-ready')(null,true),false);});
test('package compatibility inspection is read-only and does not consume the workspace import preview',async t=>{const h=harness(t),before=h.handlers.get('notes-get')(),packet=require('../src/notes-model').exportPackage(before.document,{scope:'all'}),file=path.join(h.dir,'check.json');fs.writeFileSync(file,JSON.stringify(packet));h.dialog.showOpenDialog=async()=>({canceled:false,filePaths:[file]});const result=await h.handlers.get('notes-check-package')();assert.equal(result.packageVersion,3);assert.equal(h.handlers.get('notes-get')().revision,before.revision);assert.equal(fs.existsSync(path.join(h.dir,'workspace-backups')),false);});

test('favorite and workspace changes refresh the open quick form catalog and stop after it closes',t=>{
 const h=harness(t),state=h.handlers.get('notes-template')(),sheet=state.document.sheets[0],file=path.join(h.dir,'linked.txt');fs.writeFileSync(file,'Keep');const action={id:require('node:crypto').randomUUID(),type:'new-record',label:'Quick',sheetId:sheet.id,enabled:true};h.handlers.get('desktop-settings-set')(null,{floatingQuickActions:[action]});h.handlers.get('floating-show')();const mini=h.windows[1],event={sender:mini.webContents,senderFrame:mini.webContents.mainFrame};h.rawHandlers.get('floating-quick-action')(event,action.id);const popup=h.windows[2],pe={sender:popup.webContents,senderFrame:popup.webContents.mainFrame},count=()=>h.messages.filter(([channel])=>channel==='floating-capture-choices-changed').length;
 let before=count();h.handlers.get('notes-add-paths')(null,[file]);assert.equal(count(),before+1);const items=h.handlers.get('favorites-list')().items;h.handlers.get('favorites-add-tags')(null,[items[0].id],['RemoveMe']);assert.ok(h.rawHandlers.get('floating-capture-get')(pe).tagOptions.includes('RemoveMe'));before=count();h.handlers.get('favorites-manage-tag')(null,'RemoveMe',null,1,{});assert.equal(count(),before+1);assert.ok(!h.rawHandlers.get('floating-capture-get')(pe).tagOptions.includes('RemoveMe'));
 before=count();h.handlers.get('notes-record-save')(null,{sheetId:sheet.id,title:'New',notes:'',tags:['Current'],values:{},favoriteIds:[],keepUnlinked:[]});assert.equal(count(),before+1);assert.ok(h.rawHandlers.get('floating-capture-get')(pe).tagOptions.includes('Current'));h.rawHandlers.get('floating-capture-close')(pe);before=count();h.handlers.get('notes-add-paths')(null,[file]);assert.equal(count(),before);assert.equal(fs.readFileSync(file,'utf8'),'Keep');
});

test('strong reminder IPC isolates its window, persists snooze and leaves workspace revision unchanged',t=>{
 const Actual=require('../src/record-reminders').RecordReminders;let store,clock=Date.now();const h=harness(t,{'./record-reminders':{RecordReminders:class extends Actual{constructor(file,options){super(file,{...options,now:()=>clock});store=this;}}}});let beeps=0;h.shell.beep=()=>beeps++;const sheet=h.handlers.get('notes-sheet-save')(null,{name:'Tasks',fields:[]}).document.sheets[0],state=h.handlers.get('notes-record-save')(null,{sheetId:sheet.id,title:'Strong',values:{},notes:'',tags:[],favoriteIds:[],keepUnlinked:[]}),record=state.document.records[0];h.handlers.get('reminders-save')(null,{recordId:record.id,at:new Date(clock+60000).toISOString(),repeat:'none',delivery:'attention'});clock+=61000;store.tick();const popup=h.windows.find(win=>win.url.endsWith('/reminder-attention.html'));assert.ok(popup);popup.emit('ready-to-show');assert.equal(beeps,1);const pe={sender:popup.webContents,senderFrame:popup.webContents.mainFrame},main={sender:h.windows[0].webContents,senderFrame:h.windows[0].webContents.mainFrame};assert.equal(h.rawHandlers.get('reminder-attention-get')(pe).items[0].title,'Strong');assert.throws(()=>h.rawHandlers.get('reminder-attention-get')(main),/不受信任/);assert.throws(()=>h.rawHandlers.get('notes-get')(pe),/不受信任/);const id=store.list().items[0].id;h.rawHandlers.get('reminder-attention-snooze')(pe,id);assert.equal(store.list().items[0].status,'pending');assert.equal(popup.destroyed,true);assert.equal(h.handlers.get('notes-get')().revision,state.revision);assert.throws(()=>h.rawHandlers.get('reminder-attention-ack')(pe,id),/不受信任/);
});

test('floating global search uses an outside owned panel, guards tokens and preserves the hidden main window until requested',async t=>{
 const h=harness(t),file=path.join(h.dir,'Readable.txt');fs.writeFileSync(file,'unchanged');h.handlers.get('notes-add-paths')(null,[file]);h.handlers.get('floating-show')();const main=h.windows[0],mini=h.windows[1],event={sender:mini.webContents,senderFrame:mini.webContents.mainFrame};main.hide();configureQuickAction(h,'open-search',{query:'Readable'})(event);const panel=h.windows[2],pe={sender:panel.webContents,senderFrame:panel.webContents.mainFrame};assert.equal(main.visible,false);assert.equal(mini.visible,true);assert.equal(panel.options.parent,mini);assert.equal(panel.options.modal,false);assert.throws(()=>h.rawHandlers.get('floating-search-get')(event),/不受信任/);assert.throws(()=>h.rawHandlers.get('notes-record-save')(pe,{}),/不受信任/);let result=h.rawHandlers.get('floating-search-run')(pe,'Readable',{kind:'favorites'});assert.equal(result.total,1);await h.rawHandlers.get('floating-search-action')(pe,result.token,'favorites',0,'copy');assert.equal(h.getCopied(),file);await h.rawHandlers.get('floating-search-action')(pe,result.token,'favorites',0,'open');assert.equal(h.opened.at(-1),file);assert.equal(main.visible,false);
 h.handlers.get('favorites-update')(null,[result.sections[0].items[0].id],{label:'Changed'});await assert.rejects(h.rawHandlers.get('floating-search-action')(pe,result.token,'favorites',0,'open'),/已更新/);result=h.rawHandlers.get('floating-search-run')(pe,'Changed',{kind:'favorites'});await h.rawHandlers.get('floating-search-action')(pe,result.token,'favorites',0,'visit');assert.equal(main.visible,true);assert.ok(h.messages.some(([channel,item])=>channel==='studio-search-target'&&item.kind==='favorite'));mini.emit('hide');assert.equal(panel.destroyed,true);configureQuickAction(h,'open-search',{query:'Changed'})(event);const nextPanel=h.windows.at(-1);h.handlers.get('desktop-settings-set')(null,{floatingGlobalSearch:false});assert.equal(nextPanel.destroyed,true);assert.throws(()=>configureQuickAction(h,'open-search',{query:''})(event),/停用/);assert.equal(fs.readFileSync(file,'utf8'),'unchanged');
});

test('main search omits retired workspace group actions even if the caller requests them',t=>{const h=harness(t);h.handlers.get('notes-template')();const result=h.handlers.get('studio-search')(null,'客戶',{sources:['structure'],includeAreas:true});assert.ok(result.sections.some(section=>section.items.length));assert.ok(result.sections.flatMap(section=>section.items).every(item=>item.kind!=='area'));});

test('new floating quick actions open catalog-backed menus, copy paths and route search/reminders without editing data',async t=>{
 const h=harness(t),crypto=require('node:crypto'),file=path.join(h.dir,'contract.txt');fs.writeFileSync(file,'intact');const added=h.handlers.get('favorites-add')(null,[file]),favorite=h.handlers.get('favorites-list')().items[0];h.handlers.get('favorites-add-tags')(null,[favorite.id],['Legal']);const types=['open-tag-menu','copy-tag-paths','open-search','open-reminders'],actions=types.map(type=>({id:crypto.randomUUID(),type,label:type,tag:'Legal',query:''}));h.handlers.get('desktop-settings-set')(null,{floatingQuickActions:actions});h.handlers.get('floating-show')();const mini=h.windows[1],event={sender:mini.webContents,senderFrame:mini.webContents.mainFrame};h.windows[0].hide();assert.equal(h.rawHandlers.get('floating-quick-action')(event,actions[0].id).menu,true);assert.ok(h.popup().template.some(item=>item.toolTip===file));assert.equal(h.windows[0].visible,false);
 const copyPaths=()=>h.rawHandlers.get('floating-quick-action')(event,actions[1].id);
 const write=h.clipboard.writeText;
 h.clipboard.writeText=async()=>{throw Error('clipboard busy');};
 await assert.rejects(copyPaths(),/clipboard busy/);
 h.clipboard.writeText=write;
 assert.equal((await copyPaths()).copied,1);
 assert.equal(h.getCopied(),file);
 h.rawHandlers.get('floating-quick-action')(event,actions[2].id);assert.ok(h.windows.at(-1).url.endsWith('/floating-search.html'));assert.equal(h.windows[0].visible,false);h.rawHandlers.get('floating-quick-action')(event,actions[3].id);assert.ok(h.messages.some(([channel])=>channel==='record-reminders-open'));assert.equal(fs.readFileSync(file,'utf8'),'intact');h.handlers.get('favorites-manage-tag')(null,'Legal',null,1);assert.throws(()=>h.rawHandlers.get('floating-quick-action')(event,actions[0].id),/不存在/);
});
test('shared search criteria apply on the main and floating search and revoke old result actions on change',t=>{
 const h=harness(t),state=h.handlers.get('notes-template')(),[root,contacts]=state.document.sheets;const a=h.handlers.get('notes-record-save')(null,{sheetId:root.id,title:'ScopeMatch',values:{},notes:'',tags:[],favoriteIds:[],keepUnlinked:[]}).result.id;h.handlers.get('notes-record-save')(null,{sheetId:contacts.id,title:'Person',values:{[contacts.fields[0].id]:[a]},notes:'',tags:[],favoriteIds:[],keepUnlinked:[]});h.handlers.get('desktop-settings-set')(null,{globalSearchCriteria:{tableMode:'selected',sheetIds:[contacts.id],sources:['records']}});let r=h.handlers.get('studio-search')(null,'ScopeMatch',{includeRelated:true});assert.equal(r.sections.length,1);assert.ok(r.sections[0].items.every(item=>item.title==='Person'));h.handlers.get('floating-show')();const mini=h.windows[1],event={sender:mini.webContents,senderFrame:mini.webContents.mainFrame};configureQuickAction(h,'open-search',{query:'ScopeMatch'})(event);const panel=h.windows[2],pe={sender:panel.webContents,senderFrame:panel.webContents.mainFrame};r=h.rawHandlers.get('floating-search-run')(pe,'ScopeMatch',{});assert.ok(r.sections[0].items.every(item=>item.title==='Person'));h.handlers.get('desktop-settings-set')(null,{globalSearchCriteria:{sources:[]}});assert.equal(h.handlers.get('studio-search')(null,'ScopeMatch',{}).total,0);assert.throws(()=>h.handlers.get('desktop-settings-set')(null,{globalSearchCriteria:{modifiedFrom:'2026-11-03',modifiedTo:'2026-11-01'}}),/起日/);
});

test('Windows reminders include only explicitly configured message contents, resolved at delivery time',t=>{
 const Actual=require('../src/record-reminders').RecordReminders;let store,clock=Date.now(),notices=[];class Notification{static isSupported(){return true;}constructor(value){notices.push(value);}on(){}show(){}close(){}}
 const h=harness(t,{Notification,'./record-reminders':{RecordReminders:class extends Actual{constructor(file,options){super(file,{...options,now:()=>clock});store=this;}}}}),field=require('node:crypto').randomUUID(),sheet=h.handlers.get('notes-sheet-save')(null,{name:'Tasks',fields:[{id:field,label:'備註',type:'text'}]}).document.sheets[0];for(const [title,custom] of [['Custom',true],['PrivateDefault',false]]){const record=h.handlers.get('notes-record-save')(null,{sheetId:sheet.id,title,values:{[field]:'備註內容'},notes:'私人筆記',tags:[],favoriteIds:[],keepUnlinked:[]}).result;h.handlers.get('reminders-save')(null,{recordId:record.id,at:new Date(clock+60000).toISOString(),repeat:'none',delivery:'notification',...(custom?{message:'請跟進',fieldIds:[field]}:{})});}clock+=61000;store.tick();assert.equal(notices.length,1);assert.match(notices[0].body,/請跟進\n備註：備註內容/);assert.doesNotMatch(notices[0].body,/PrivateDefault|私人筆記/);
});
test('shared profile IPC scopes source cloning to A, preserves B and revokes previews on profile switch',async t=>{
 const {fork}=require('node:child_process'),M=require('../src/notes-model'),{perform}=require('../src/notes-share-worker'),crypto=require('node:crypto');const h=harness(t,{utilityProcess:{fork(modulePath){const child=fork(modulePath,{silent:true});child.postMessage=value=>child.send(value);return child;}}});h.handlers.get('notes-template')();const state=h.handlers.get('notes-template')(null,'projects'),roots=M.masterTableTree(state.document).map(branch=>branch.master);for(const root of roots)h.handlers.get('notes-record-save')(null,{sheetId:root.id,title:root.name,notes:'local',tags:[],values:{},favoriteIds:[],keepUnlinked:[]});
 const folder=path.join(h.dir,'shared-a');fs.mkdirSync(folder);h.dialog.showOpenDialog=async()=>({canceled:false,filePaths:[folder]});h.handlers.get('notes-share-select')(null,roots[0].id);await h.handlers.get('notes-share-choose')();h.handlers.get('notes-share-configure')(null,{enabled:true});const current=h.handlers.get('notes-get')(),remote=M.clone(current.document),b=current.document.records.find(record=>record.sheetId===roots[1].id);remote.records.find(record=>record.sheetId===roots[0].id).title='Remote A';remote.records.find(record=>record.id===b.id).title='Must not write B';const name=perform({action:'publish',folder,deviceId:crypto.randomUUID(),revision:1,data:M.exportPackage(remote,{scope:'all'})}).name;
 await h.handlers.get('notes-share-check')();await h.handlers.get('notes-share-load')(null,name);let preview=h.handlers.get('notes-import-preview')(null,'clone');h.handlers.get('notes-share-select')(null,roots[1].id);assert.throws(()=>h.handlers.get('notes-import-commit')(null,preview.token,{confirmClone:true}),/失效/);assert.equal(h.handlers.get('notes-get')().revision,current.revision);
 h.handlers.get('notes-share-select')(null,roots[0].id);await h.handlers.get('notes-share-load')(null,name);preview=h.handlers.get('notes-import-preview')(null,'clone');h.handlers.get('notes-import-commit')(null,preview.token,{confirmClone:true});const result=h.handlers.get('notes-get')();assert.equal(result.document.records.find(record=>record.sheetId===roots[0].id).title,'Remote A');assert.deepEqual(result.document.records.find(record=>record.id===b.id),b);h.handlers.get('notes-share-select')(null,roots[1].id);assert.equal(h.handlers.get('notes-share-status')().receivedNames.length,0);assert.equal(h.handlers.get('app-info')().offline,false);
});

test('floating panel sends temporary table filters through real IPC without rewriting saved defaults',t=>{
 const h=harness(t),state=h.handlers.get('notes-template')(),root=state.document.sheets[0];h.handlers.get('notes-record-save')(null,{sheetId:root.id,title:'Filtered record',notes:'',tags:[],values:{},favoriteIds:[],keepUnlinked:[]});h.handlers.get('desktop-settings-set')(null,{globalSearchCriteria:{sources:[]}});h.handlers.get('floating-show')();configureQuickAction(h,'open-search',{query:'Filtered'})();const panel=h.windows[2],event={sender:panel.webContents,senderFrame:panel.webContents.mainFrame};const data=h.rawHandlers.get('floating-search-get')(event);assert.ok(data.tables.some(table=>table.id===root.id));assert.deepEqual(data.criteria.sources,[]);const result=h.rawHandlers.get('floating-search-run')(event,'',{kind:'records',criteria:{sources:['records'],tableMode:'selected',sheetIds:[root.id]}});assert.equal(result.total,1);assert.deepEqual(h.handlers.get('desktop-settings-get')().globalSearchCriteria.sources,[]);
});

test('floating date preferences reject invalid writes, reach the panel and preserve global date defaults',t=>{
 const h=harness(t),presets=[{id:'fortnight',label:'最近 14 天',type:'last-days',days:14,enabled:true}],initial=h.handlers.get('desktop-settings-get')();assert.throws(()=>h.handlers.get('desktop-settings-set')(null,{floatingSearchDatePresets:[{...presets[0],days:0}]}),/1–3650/);assert.deepEqual(h.handlers.get('desktop-settings-get')().floatingSearchDatePresets,initial.floatingSearchDatePresets);h.handlers.get('desktop-settings-set')(null,{floatingSearchDatePresets:presets,floatingSearchFiltersExpanded:true});h.handlers.get('floating-show')();configureQuickAction(h,'open-search')();const panel=h.windows[2],event={sender:panel.webContents,senderFrame:panel.webContents.mainFrame},data=h.rawHandlers.get('floating-search-get')(event);assert.equal(data.filtersExpanded,true);assert.deepEqual(data.datePresets,presets);assert.equal(data.criteria.modifiedFrom,'');h.handlers.get('desktop-settings-set')(null,{floatingSearchDatePresets:[]});assert.deepEqual(h.handlers.get('desktop-settings-get')().globalSearchCriteria,initial.globalSearchCriteria);
});

test('search panel saves only filter memory through owned IPC and custom global shortcut opens it without expanding the tool',async t=>{
 const h=harness(t),id=require('node:crypto').randomUUID();h.handlers.get('desktop-settings-set')(null,{searchShortcut:'CommandOrControl+Alt+F',floatingCollapsed:true,floatingSearchTablePresets:[{id:'clients',label:'Clients',tableMode:'selected',sheetIds:[id],enabled:true}]});assert.ok(h.registered.has('CommandOrControl+Alt+F'));assert.throws(()=>h.handlers.get('desktop-settings-set')(null,{searchShortcut:'CommandOrControl+Alt+B'}),/相同/);await h.registered.get('CommandOrControl+Alt+F')();const panel=h.windows.at(-1),event={sender:panel.webContents,senderFrame:panel.webContents.mainFrame};assert.match(panel.url,/floating-search.html$/);assert.equal(panel.options.parent.getContentBounds().height,40);const criteria={tableMode:'selected',sheetIds:[id],modifiedFrom:'2026-11-01'};h.rawHandlers.get('floating-search-state-save')(event,{criteria,query:'secret',searchShortcut:'bad',kind:'records',includeRelated:true});const prefs=h.handlers.get('desktop-settings-get')();assert.deepEqual(prefs.globalSearchCriteria.sheetIds,[]);assert.deepEqual(prefs.floatingSearchLastState.criteria.sheetIds,[id]);assert.doesNotMatch(JSON.stringify(prefs.floatingSearchLastState),/secret|searchShortcut/);assert.equal(prefs.searchShortcut,'CommandOrControl+Alt+F');assert.throws(()=>h.rawHandlers.get('floating-search-state-save')({sender:h.windows[0].webContents,senderFrame:h.windows[0].webContents.mainFrame},{criteria}),/不受信任/);h.rawHandlers.get('floating-search-state-save')(event,null);assert.equal(h.handlers.get('desktop-settings-get')().floatingSearchLastState,null);h.handlers.get('desktop-settings-set')(null,{floatingSearchRememberConditions:false});assert.equal(h.rawHandlers.get('floating-search-state-save')(event,{criteria}).saved,false);
});

test('direct path IPC stores locations without favorites, reopens after export, and rejects invalid additions atomically',async t=>{
 const h=harness(t),sheet=h.handlers.get('notes-template')().document.sheets[0],file=path.join(h.dir,'direct.pdf');fs.writeFileSync(file,'content');const input={sheetId:sheet.id,title:'Shared link',notes:'',tags:[],values:{},favoriteIds:[],keepUnlinked:[],directPaths:[file]};
 const inspected=h.handlers.get('notes-inspect-links')(null,[file,file]);assert.equal(inspected.length,1);const result=h.handlers.get('notes-record-save')(null,input),record=result.document.records[0];assert.equal(record.fileLinks[0].favoriteId,null);assert.equal(h.handlers.get('favorites-list')().items.length,0);await h.handlers.get('notes-open-link')(null,record.id,0,'open');assert.deepEqual(h.opened,[file]);
 const selected=h.handlers.get('favorites-add')(null,[file],[]),updated=h.handlers.get('notes-record-save')(null,{...input,id:record.id,expectedVersion:record.version,favoriteIds:selected.ids,keepUnlinked:[file]});assert.equal(updated.document.records[0].fileLinks.length,1);assert.equal(updated.document.records[0].fileLinks[0].favoriteId,selected.ids[0]);
 assert.throws(()=>h.handlers.get('notes-record-save')(null,{...input,title:'Invalid',directPaths:[file,path.join(h.dir,'missing')]}),/位置不存在/);assert.equal(h.handlers.get('notes-get')().document.records.length,1);assert.throws(()=>h.handlers.get('notes-record-save')(null,{...input,directPaths:'bad'}));assert.equal(fs.readFileSync(file,'utf8'),'content');
});
test('only the owned capture popup can attach a path to its draft, with no write before saving',t=>{
 const h=harness(t),sheet=h.handlers.get('notes-template')().document.sheets[0],file=path.join(h.dir,'attachment.pdf');fs.writeFileSync(file,'content');const action={id:require('node:crypto').randomUUID(),type:'new-record',label:'Quick entry',sheetId:sheet.id,enabled:true};h.handlers.get('desktop-settings-set')(null,{floatingQuickActions:[action]});h.handlers.get('floating-show')();const mini=h.windows[1],event={sender:mini.webContents,senderFrame:mini.webContents.mainFrame};h.rawHandlers.get('floating-quick-action')(event,action.id);const popup=h.windows[2],pe={sender:popup.webContents,senderFrame:popup.webContents.mainFrame};
 assert.throws(()=>h.rawHandlers.get('floating-capture-attach')(event,[file]),/不受信任/);assert.equal(h.rawHandlers.get('floating-capture-attach')(pe,[file]).attachments[0].path,file);assert.equal(h.handlers.get('notes-get')().document.records.length,0);h.rawHandlers.get('floating-capture-save')(pe,{title:'Attached',notes:'',tags:[],values:{}});assert.equal(h.handlers.get('notes-get')().document.records[0].fileLinks[0].favoriteId,null);assert.equal(h.handlers.get('favorites-list')().items.length,0);
});

test('manual import and compatibility checks accept a selected network package without writing workspace data before confirmation',async t=>{
 const M=require('../src/notes-model'),packet=M.exportPackage(M.template(()=>require('node:crypto').randomUUID(),'2026-11-03T00:00:00Z'),{scope:'all'}),selected='\\\\Server\\Share\\source.json',reads=[];
 const h=harness(t,{'./notes-import-files':{readImportPackageFile:async filename=>{reads.push(filename);return packet;},packageImportName:require('../src/notes-import-files').packageImportName}});h.dialog.showOpenDialog=async()=>({canceled:false,filePaths:[selected]});const revision=h.handlers.get('notes-get')().revision,result=await h.handlers.get('notes-import-choose')();assert.equal(result.name,'source.json');const preview=h.handlers.get('notes-import-preview')(null,'copy');assert.ok(preview.token);assert.equal(h.handlers.get('notes-get')().revision,revision);assert.equal((await h.handlers.get('notes-check-package')()).packageVersion,3);assert.deepEqual(reads,[selected,selected]);assert.equal(h.handlers.get('notes-get')().revision,revision);
});
test('a late asynchronous package read cannot overwrite the latest selected source',async t=>{
 const M=require('../src/notes-model'),base=M.template(()=>require('node:crypto').randomUUID(),'2026-11-03T00:00:00Z'),old=M.exportPackage(base,{scope:'all'}),latest=structuredClone(old);latest.document.sheets[0].name='Latest selected';let resolveOld;
 const h=harness(t,{'./notes-import-files':{readImportPackageFile:filename=>filename==='old.json'?new Promise(resolve=>resolveOld=resolve):Promise.resolve(latest),packageImportName:filename=>filename}});let name='old.json';h.dialog.showOpenDialog=async()=>({canceled:false,filePaths:[name]});const first=h.handlers.get('notes-import-choose')();await new Promise(setImmediate);name='latest.json';await h.handlers.get('notes-import-choose')();resolveOld(old);await assert.rejects(first,/最新選擇/);const preview=h.handlers.get('notes-import-preview')(null,'copy');assert.ok(preview.sheets.some(sheet=>sheet.name.includes('Latest selected')));
});

async function sharedPreviewFixture(t){
 const {fork}=require('node:child_process'),M=require('../src/notes-model'),crypto=require('node:crypto'),{perform}=require('../src/notes-share-worker');
 const h=harness(t,{utilityProcess:{fork(modulePath){const child=fork(modulePath,{silent:true});child.postMessage=value=>child.send(value);return child;}}});
 h.handlers.get('notes-template')();const state=h.handlers.get('notes-template')(null,'projects'),roots=M.masterTableTree(state.document).map(branch=>branch.master);
 const folders=roots.map((_,i)=>{const folder=path.join(h.dir,'shared-'+i);fs.mkdirSync(folder);return folder;});
 for(let i=0;i<2;i++){h.dialog.showOpenDialog=async()=>({canceled:false,filePaths:[folders[i]]});await h.handlers.get('notes-share-choose')(null,roots[i].id);h.handlers.get('notes-share-configure')(null,{enabled:true},roots[i].id);}
 h.handlers.get('notes-share-select')(null,roots[0].id);
 const packet=M.exportPackage(state.document,{scope:'masters',masterIds:[roots[0].id]});
 packet.document.sheets.find(sheet=>sheet.id===roots[0].id).name='Remote change';
 const name=perform({action:'publish',folder:folders[0],deviceId:crypto.randomUUID(),revision:1,data:packet,scope:{mode:'masters',masterIds:[roots[0].id]}}).name;
 await h.handlers.get('notes-share-check')(null,roots[0].id);await h.handlers.get('notes-share-load')(null,name,roots[0].id);
 return {...h,roots,folders,preview:h.handlers.get('notes-import-preview')(null,'update'),revision:state.revision};
}

for(const change of ['folder','disable'])test('shared '+change+' change revokes the old loaded package and confirmation',async t=>{
 const h=await sharedPreviewFixture(t);
 if(change==='folder'){h.dialog.showOpenDialog=async()=>({canceled:false,filePaths:[h.folders[1]]});await h.handlers.get('notes-share-choose')(null,h.roots[0].id);}
 else h.handlers.get('notes-share-configure')(null,{enabled:false},h.roots[0].id);
 assert.throws(()=>h.handlers.get('notes-import-commit')(null,h.preview.token),/失效|變更|停用/);
 assert.throws(()=>h.handlers.get('notes-import-preview')(null,'update'),/選取|變更|停用/);
 assert.equal(h.handlers.get('notes-get')().revision,h.revision);
});

test('changing another master share configuration preserves the current master import preview',async t=>{
 const h=await sharedPreviewFixture(t);
 h.handlers.get('notes-share-configure')(null,{followSource:require('node:crypto').randomUUID()},h.roots[1].id);
 h.handlers.get('notes-import-commit')(null,h.preview.token);
 assert.equal(h.handlers.get('notes-get')().document.sheets.find(sheet=>sheet.id===h.roots[0].id).name,'Remote change');
 assert.equal(h.handlers.get('notes-share-status')().receivedNames.length,1);
});

test('an older backup chooser cannot replace a newer import preview',async t=>{
 const h=harness(t),state=h.handlers.get('notes-template')(),packet=require('../src/notes-model').exportPackage(state.document,{scope:'all'});
 const backup=path.join(h.dir,'irrelevant.sqlite'),file=path.join(h.dir,'source.json');fs.writeFileSync(file,JSON.stringify(packet));
 let finishBackup;h.dialog.showOpenDialog=()=>new Promise(resolve=>finishBackup=resolve);
 const choosing=h.handlers.get('notes-backup-choose')();
 h.dialog.showOpenDialog=async()=>({canceled:false,filePaths:[file]});await h.handlers.get('notes-import-choose')();
 const preview=h.handlers.get('notes-import-preview')(null,'copy');finishBackup({canceled:false,filePaths:[backup]});
 await assert.rejects(choosing,/最新|變更/);h.handlers.get('notes-import-commit')(null,preview.token);
});

test('floating publication confirms and publishes the captured profile even if the management selection changes',async t=>{
 const h=await sharedPreviewFixture(t),id=require('node:crypto').randomUUID();
 h.handlers.get('desktop-settings-set')(null,{floatingQuickActions:[{id,type:'share-publish',label:'Publish',enabled:true}]});h.handlers.get('floating-show')();
 const mini=h.windows[1],event={sender:mini.webContents,senderFrame:mini.webContents.mainFrame};let finish;
 h.dialog.showMessageBox=(_,options)=>{assert.match(options.detail,new RegExp('shared-0'));return new Promise(resolve=>finish=resolve);};
 const countA=fs.readdirSync(h.folders[0]).length,pending=h.rawHandlers.get('floating-quick-action')(event,id);
 h.handlers.get('notes-share-select')(null,h.roots[1].id);finish({response:1});await pending;
 assert.equal(fs.readdirSync(h.folders[0]).length,countA+1);assert.deepEqual(fs.readdirSync(h.folders[1]),[]);
});

test('changing a confirmed publication folder requires a new confirmation before writing a package',async t=>{
 const h=await sharedPreviewFixture(t),id=require('node:crypto').randomUUID();
 h.handlers.get('desktop-settings-set')(null,{floatingQuickActions:[{id,type:'share-publish',label:'Publish',enabled:true}]});h.handlers.get('floating-show')();
 const mini=h.windows[1],event={sender:mini.webContents,senderFrame:mini.webContents.mainFrame};let finish;
 h.dialog.showMessageBox=()=>new Promise(resolve=>finish=resolve);const pending=h.rawHandlers.get('floating-quick-action')(event,id);
 const folder=path.join(h.dir,'new-share');fs.mkdirSync(folder);h.dialog.showOpenDialog=async()=>({canceled:false,filePaths:[folder]});
 await h.handlers.get('notes-share-choose')(null,h.roots[0].id);h.handlers.get('notes-share-configure')(null,{enabled:true},h.roots[0].id);
 finish({response:1});await assert.rejects(pending,/設定已變更/);assert.deepEqual(fs.readdirSync(folder),[]);
});

test('closing or quitting during an in-flight OS recycle operation is deferred until bookmark cleanup finishes',async t=>{
 const h=harness(t),file=path.join(h.dir,'recycle.txt');fs.writeFileSync(file,'keep');const added=h.handlers.get('favorites-add')(null,[file],[]);
 let finish;h.shell.trashItem=()=>new Promise(resolve=>finish=resolve);h.dialog.showMessageBox=async()=>({response:0});
 const pending=h.handlers.get('favorites-remove')(null,added.ids,{trashFiles:true});await new Promise(setImmediate);
 let closeBlocked=false,quitBlocked=false;
 h.windows[0].emit('close',{preventDefault(){closeBlocked=true;}});h.events.get('before-quit')({preventDefault(){quitBlocked=true;}});
 assert.equal(closeBlocked,true);assert.equal(quitBlocked,true);finish();await pending;
 quitBlocked=false;h.events.get('before-quit')({preventDefault(){quitBlocked=true;}});assert.equal(quitBlocked,false);
 assert.equal(h.handlers.get('favorites-list')().items.length,0);
});

test('BF18–20 legacy floating snippets open the restricted external picker and leave calendar independent',async t=>{
 const h=harness(t);
 h.handlers.get('productivity-save')(null,'snippets',{name:'回覆',body:'您好 {{customer}}',category:'工作'});
 const id=h.handlers.get('productivity-snippet-list')()[0].id;
 h.handlers.get('tool-view-open')(null,{kind:'snippets'});
 const picker=h.windows.at(-1);
 const event={sender:picker.webContents,senderFrame:picker.webContents.mainFrame};
 const data=h.rawHandlers.get('snippet-picker-get')(event);
 assert.equal(data.rows[0].id,id);
 assert.equal(data.copyOnly,true);
 assert.throws(()=>h.rawHandlers.get('tool-overlay-data')(event,'snippets',{}),/不受信任/);
 assert.throws(()=>h.rawHandlers.get('tool-overlay-action')(event,'snippets','visit',id),/不受信任/);
 h.handlers.get('tool-view-open')(null,{kind:'planning'});
 const calendar=h.windows.at(-1);assert.notEqual(calendar,picker);assert.match(calendar.url,/tool-overlay.html$/);
 calendar.setBounds({...calendar.getNormalBounds(),width:675,height:590});calendar.emit('resized');
 assert.deepEqual(h.handlers.get('desktop-settings-get')().toolWindowSizes.planning,{width:675,height:590});
 calendar.destroy();
 h.handlers.get('tool-view-open')(null,{kind:'planning'});
 assert.equal(h.windows.at(-1).options.width,675);
});

test('log preferences persist, validate and belong to the calendar and logs settings reset',t=>{
 const h=harness(t),sheetId=h.handlers.get('notes-template')().document.sheets[0].id;
 const logView={scope:'selected',sheetIds:[sheetId],layout:'cards',sort:'oldest',dateSource:'modified',previewLines:3,showCount:true,showEmptyPins:true,showWindowPin:false};
 const save=h.handlers.get('desktop-settings-set');
 save(null,{logView});
 assert.deepEqual(JSON.parse(fs.readFileSync(path.join(h.dir,'desktop-state.json'),'utf8')).settings.logView,logView);
 assert.throws(()=>save(null,{logView:{...logView,sheetIds:['wrong']}}),/設定無效/);
 assert.throws(()=>save(null,{logView:{...logView,dateSource:'other'}}),/設定無效/);
 assert.deepEqual(h.handlers.get('desktop-settings-get')().logView,logView);
 const {resetPatch}=require('../src/settings-catalog');
 const {DEFAULTS}=require('../src/desktop-state');
 assert.deepEqual(resetPatch('native','planning',DEFAULTS).logView,DEFAULTS.logView);
});

test('floating external menus copy snippets and open only the requested calendar day',async t=>{
 const h=harness(t),{randomUUID}=require('node:crypto'),today=new Date().toLocaleDateString('sv-SE');
 const state=h.handlers.get('notes-template')(null,'clients');
 const root=state.document.sheets[0],logs=state.document.sheets.find(sheet=>sheet.name==='紀錄');
 const parent=logs.fields.find(field=>field.type==='relation'),date=logs.fields.find(field=>field.type==='date');
 const save=(sheet,title,values)=>h.handlers.get('notes-record-save')(null,{sheetId:sheet.id,title,values,notes:'',tags:[],favoriteIds:[],keepUnlinked:[]});
 const master=save(root,'甲客戶',{}).document.records[0];
 const eventRecord=save(logs,'日曆紀錄',{[parent.id]:[master.id],[date.id]:today}).document.records.at(-1);
 h.handlers.get('productivity-save')(null,'snippets',{name:'跟進回覆',body:'已收到，謝謝。',category:'工作'});
 h.handlers.get('productivity-save')(null,'snippets',{name:'安排會議',body:'請選時間。',category:'工作'});
 h.handlers.get('productivity-save')(null,'snippets',{name:'通用回覆',body:'收到。',category:''});
 const [snippet,planning]=['open-snippets','open-planning'].map(type=>({id:randomUUID(),type,label:type,display:'menu'}));
 h.handlers.get('desktop-settings-set')(null,{floatingQuickActions:[snippet,planning],floatingCollapsed:true});
 h.handlers.get('floating-show')();
 const mini=h.windows.at(-1),event={sender:mini.webContents,senderFrame:mini.webContents.mainFrame};
 const quick=h.rawHandlers.get('floating-quick-action');
 mini.setBounds({...mini.bounds,x:400,y:100});
 mini.webContents.getZoomFactor=()=>1.25;
 assert.equal(quick(event,snippet.id,{x:20,y:32}).menu,true);
 assert.equal(h.popup().options.window,mini);
 assert.equal(h.popup().options.x,25);
 assert.equal(h.popup().options.y,40);
 const menu=h.popup().template;
 const work=menu.find(item=>item.label==='工作 · 2 項');
 assert.equal(menu.find(item=>item.label==='未分類 · 1 項').submenu[0].label,'通用回覆');
 await work.submenu.find(item=>item.label==='跟進回覆').click();
 assert.equal(h.getCopied(),'已收到，謝謝。');
 assert.equal(h.windows.length,2);
 assert.equal(quick(event,planning.id).menu,true);
 await h.popup().template.find(item=>item.label?.startsWith(today)).click();
 assert.ok(h.popup().template.some(item=>item.label?.includes('日曆紀錄')));

});

test('filtered Excel export round trips through the native import dialog and creates fresh record IDs',async t=>{
 const h=harness(t),M=require('../src/notes-model');
 const template=h.handlers.get('notes-template')(),[root,contacts]=template.document.sheets;
 const relation=M.parentField(template.document,contacts),phone=contacts.fields.find(field=>field.type==='phone');
 const save=(sheet,title,values,notes='')=>h.handlers.get('notes-record-save')(null,{
  sheetId:sheet.id,title,notes,tags:['a,b','工作'],values,favoriteIds:[],keepUnlinked:[]
 }).result.id;
 const master=save(root,'原主檔',{}),destination=save(root,'目標主檔',{});
 const filepath=path.join(h.dir,'附件.txt'),folder=path.join(h.dir,'文件');
 fs.writeFileSync(filepath,'test');fs.mkdirSync(folder);
 const contact=h.handlers.get('notes-record-save')(null,{sheetId:contacts.id,title:'=文字',notes:'首行\n次行',tags:['a,b','工作'],
  values:{[relation.id]:[master],[phone.id]:'00123'},favoriteIds:[],keepUnlinked:[],directPaths:[filepath,folder]}).result.id;
 save(contacts,'不在篩選結果',{[relation.id]:[master]});
 const before=h.handlers.get('notes-get')();
 const exportFile=h.handlers.get('notes-tabular-export'),file=path.join(h.dir,'contacts.xlsx');
 let dialogs=0;
 h.dialog.showSaveDialog=async()=>{dialogs++;return {canceled:false,filePath:file};};
 await assert.rejects(exportFile(null,contacts.id,[master],before.revision),/紀錄已變更/);
 await assert.rejects(exportFile(null,contacts.id,[contact],before.revision-1),/重新整理/);
 assert.equal(dialogs,0);
 h.handlers.get('floating-show')();
 const mini=h.windows.at(-1),event={sender:mini.webContents,senderFrame:mini.webContents.mainFrame};
 assert.throws(()=>h.rawHandlers.get('notes-tabular-export')(event,contacts.id,[contact],before.revision),/不受信任/);
 assert.equal((await exportFile(null,contacts.id,[contact],before.revision)).count,1);
 h.dialog.showOpenDialog=async()=>({canceled:false,filePaths:[file]});
 const {sheets,warnings}=await h.handlers.get('notes-tabular-file')(),rows=sheets[0].rows;
 assert.equal(rows.length,2);
 assert.equal(warnings.length,0);
 const preview=h.handlers.get('notes-tabular-preview')(null,{sheetId:contacts.id,masterId:destination,
  revision:before.revision,rows,header:true,mapping:M.suggestMapping(contacts,rows,true)});
 assert.equal(preview.count,1);
 assert.deepEqual(preview.records[0].paths,[filepath,folder]);
 assert.equal(h.handlers.get('notes-get')().revision,before.revision);
 const saved=h.handlers.get('notes-tabular-commit')(null,preview.token);
 const record=saved.document.records.find(item=>item.title==='=文字'&&item.id!==contact);
 assert.equal(record.values[phone.id],'00123');
 assert.deepEqual(record.values[relation.id],[destination]);
 assert.deepEqual(record.tags,['a,b','工作']);
 assert.equal(record.notes,'首行\n次行');
 assert.deepEqual(record.fileLinks.map(({path,type})=>[path,type]),[[filepath,'file'],[folder,'folder']]);
});

test('draft window opens from the global shortcut and creates a detail record with saved text and attachments',async t=>{
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aSOkAAAAASUVORK5CYII=','base64');
 const h=harness(t,{nativeImage:{createFromBuffer:()=>({isEmpty:()=>false,toPNG:()=>png})}});
 const workspace=h.handlers.get('notes-template')(),M=require('../src/notes-model');
 const root=workspace.document.sheets[0],detail=workspace.document.sheets.find(item=>M.parentField(workspace.document,item));
 const parent=h.handlers.get('notes-record-save')(null,{sheetId:root.id,title:'客戶 A',notes:'',tags:[],values:{},favoriteIds:[],keepUnlinked:[]}).result.id;
 await h.registered.get('CommandOrControl+Alt+D')();
 const window=h.windows.at(-1),event={sender:window.webContents,senderFrame:window.webContents.mainFrame};
 const draft=(name,...args)=>h.rawHandlers.get('draft-'+name)(event,...args);
 assert.match(window.url,/draft-notes.html$/);
 assert.throws(()=>h.handlers.get('draft-data')(),/不受信任/);
 assert.equal(draft('data').sheets.find(item=>item.id===detail.id).parentSheetId,root.id);
 assert.deepEqual(draft('masters',detail.id),[{id:parent,title:'客戶 A'}]);
 const initial=draft('new'),saved=draft('save',initial.id,initial.version,{title:'',body:'第一行\n第二行'});
 assert.throws(()=>draft('save',initial.id,initial.version,{title:'',body:'過期'}),/草稿已變更/);
 const file=path.join(h.dir,'note.txt'),folder=path.join(h.dir,'附件');
 fs.writeFileSync(file,'file');fs.mkdirSync(folder);
 const linked=await draft('attach',saved.id,saved.version,[file,folder,file]);
 assert.deepEqual(linked.attachments.map(item=>item.type),['file','folder']);
 const pictured=draft('paste',linked.id,linked.version,png);
 assert.match(draft('image',pictured.id,2),/^data:image\/png;base64,/);
 const geometry={x:150,y:80,width:710,height:650};
 window.setBounds(geometry);
 h.windows[0].close();
 assert.equal(h.windows[0].isDestroyed(),false);
 draft('cancel-close');
 window.close();
 assert.equal(window.isDestroyed(),false);
 assert.ok(h.messages.some(([name])=>name==='draft-close-request'));
 draft('close');await new Promise(setImmediate);
 assert.equal(window.isDestroyed(),true);
 await h.registered.get('CommandOrControl+Alt+D')();
 const reopened=h.windows.at(-1);
 assert.deepEqual({...reopened.getNormalBounds()},geometry);
 event.sender=reopened.webContents;event.senderFrame=reopened.webContents.mainFrame;
 assert.equal(draft('data').drafts.length,1);
 assert.equal(draft('read',pictured.id).body,saved.body);
 await assert.rejects(draft('send',pictured.id,pictured.version,detail.id,''),/主紀錄/);
 assert.equal(draft('read',pictured.id).version,pictured.version);
 await assert.rejects(draft('send',pictured.id,pictured.version,detail.id,parent,'invalid'),/提醒選項/);
 h.dialog.showMessageBox=async(owner,options)=>{
  assert.equal(owner,reopened);
  assert.equal(options.buttons[options.defaultId],'保留草稿');
  assert.equal(options.cancelId,options.defaultId);
  assert.equal(draft('read',pictured.id).version,pictured.version);
  assert.ok(h.handlers.get('notes-get')().document.records.some(item=>item.sheetId===detail.id));
  assert.equal(h.messages.some(([name])=>name==='record-reminders-open'),false);
  return {response:1};
 };
 const sent=await draft('send',pictured.id,pictured.version,detail.id,parent,true);
 assert.equal(sent.draftDeleted,true);
 assert.equal(sent.reminderRequested,true);
 assert.ok(h.messages.some(([name,payload])=>name==='record-reminders-open'&&payload?.recordId===sent.id));
 assert.deepEqual(h.handlers.get('reminders-list')().items,[]);
 assert.throws(()=>draft('read',pictured.id),/草稿已移除/);
 await assert.rejects(draft('send',pictured.id,pictured.version,detail.id,parent),/草稿已移除/);
 const records=h.handlers.get('notes-get')().document.records.filter(item=>item.sheetId===detail.id);
 assert.equal(records.length,1);
 assert.equal(records[0].id,sent.id);
 assert.equal(records[0].title,'第一行');
 assert.equal(records[0].notes,'第一行\n第二行');
 assert.deepEqual(records[0].values[M.parentField(workspace.document,detail).id],[parent]);
 assert.deepEqual(records[0].fileLinks.map(item=>item.path),pictured.attachments.map(item=>item.path));
 const imagePath=records[0].fileLinks[2].path;
 assert.equal(path.basename(path.dirname(imagePath)),pictured.id);
 assert.equal(path.basename(path.dirname(path.dirname(imagePath))),'draft-images');
 assert.deepEqual(fs.readFileSync(imagePath),png);
});

test('dropped paths use the same read and folder validation without opening native pickers',async t=>{
 const h=harness(t),folder=path.join(h.dir,'target'),xlsx=path.join(h.dir,'input.xlsx');
 fs.mkdirSync(folder);
 fs.writeFileSync(xlsx,await require('../src/notes-xlsx').writeXlsx([['Title'],['Dropped']]));
 h.dialog.showOpenDialog=async()=>{throw new Error('Unexpected native picker');};
 const sheet=await h.handlers.get('notes-tabular-file')(null,xlsx);
 assert.deepEqual(sheet.sheets[0].rows,[['Title'],['Dropped']]);
 await assert.rejects(h.handlers.get('notes-tabular-file')(null,path.join(h.dir,'other.txt')),/xlsx/);
 assert.equal(await h.handlers.get('choose-move-folder')(null,folder),folder);
 await assert.rejects(h.handlers.get('choose-move-folder')(null,xlsx),/搬移目標須為資料夾/);
});

test('main window resize and reset lower the native minimum on a smaller display',t=>{
 let workArea={x:0,y:0,width:1920,height:1080};
 const h=harness(t,{screen:{getAllDisplays:()=>[{workArea}]}});
 workArea={x:-780,y:0,width:780,height:480};
 const resized=h.handlers.get('desktop-main-size')(null,1200,800);
 assert.deepEqual(h.windows[0].minimum,[780,480]);
 assert.equal(resized.x,-780);
 assert.equal(resized.width,780);
 assert.equal(resized.height,480);
 workArea={x:0,y:0,width:1920,height:1080};
 h.handlers.get('desktop-reset-window')();
 assert.deepEqual(h.windows[0].minimum,[920,650]);
 assert.equal(h.windows[0].bounds.width,1520);
});

test('floating toolbox and sharing shortcuts open the configured destination without editing workspace data',t=>{
 const h=harness(t),before=h.handlers.get('notes-get')().revision,makeId=require('node:crypto').randomUUID;
 const tool={id:makeId(),type:'open-tool',label:'文件預覽',tool:'preview'};
 const sharing={id:makeId(),type:'open-share',label:'共享管理'};
 h.handlers.get('desktop-settings-set')(null,{floatingQuickActions:[tool,sharing]});
 h.handlers.get('floating-show')();
 const mini=h.windows[1],event={sender:mini.webContents,senderFrame:mini.webContents.mainFrame};
 const run=h.rawHandlers.get('floating-quick-action');
 assert.equal(run(event,tool.id).opened,true);
 assert.ok(h.messages.some(([channel,payload])=>channel==='open-app-page'&&payload?.tool==='preview'));
 assert.equal(run(event,sharing.id).opened,true);
 assert.ok(h.messages.some(([channel])=>channel==='notes-share-open-request'));
 assert.equal(h.handlers.get('notes-get')().revision,before);
});

test('floating logs keep all search filters on disk and isolate shortcut contexts',t=>{
 const h=harness(t);
 const doc=h.handlers.get('notes-template')().document;
 const table=doc.sheets.find(sheet=>sheet.name==='紀錄');
 const config={kind:'logs',sheetId:table.id,scope:'master',query:'預設關鍵字'};
 const open=()=>h.handlers.get('tool-view-open')(null,config);
 open();
 const first=h.windows.at(-1),event={sender:first.webContents,senderFrame:first.webContents.mainFrame};
 const get=h.rawHandlers.get('tool-overlay-get'),save=h.rawHandlers.get('tool-overlay-log-filters');
 const {logContext}=get(event);
 const filters={query:'實際搜尋',sheetId:table.id,masterId:require('node:crypto').randomUUID(),
  dateField:table.fields.find(field=>field.type==='date').id,stateField:table.fields.find(field=>field.type==='checkbox').id,
  from:'2026-10-01',to:'2026-11-30',value:'true',sort:'oldest',layout:'cards',advanced:true};
 save(event,logContext,{...filters,page:4,extra:'ignore'});
 const {DesktopState}=require('../src/desktop-state');
 assert.deepEqual(new DesktopState(path.join(h.dir,'desktop-state.json')).logFilters(config),filters);
 h.handlers.get('tool-view-open')(null,{kind:'logs'});
 assert.equal(get(event).logFilters,null);
 assert.throws(()=>save(event,logContext,{}),/已切換/);
 assert.throws(()=>save({...event,sender:h.windows[0].webContents},logContext,{}),/不受信任/);
 h.rawHandlers.get('tool-overlay-close')(event);
 open();
 const reopened=h.windows.at(-1);
 assert.notEqual(reopened,first);
 assert.deepEqual(get({sender:reopened.webContents,senderFrame:reopened.webContents.mainFrame}).logFilters,filters);
});

test('new panel and per-action global shortcuts stay disabled by default and register the configured action',async t=>{
 const h=harness(t);const defaults=h.handlers.get('desktop-settings-get')();assert.equal(defaults.snippetsShortcut,'');assert.equal(defaults.calendarShortcut,'');
 h.handlers.get('desktop-settings-set')(null,{snippetsShortcut:'Ctrl+Alt+J',calendarShortcut:'Ctrl+Alt+K'});
 await h.registered.get('CommandOrControl+Alt+J')();let owner=h.windows.at(-1),event={sender:owner.webContents,senderFrame:owner.webContents.mainFrame};
 assert.equal(h.rawHandlers.get('snippet-picker-get')(event).copyOnly,true);
 await h.registered.get('CommandOrControl+Alt+K')();owner=h.windows.at(-1);event={sender:owner.webContents,senderFrame:owner.webContents.mainFrame};
 assert.equal(h.rawHandlers.get('tool-overlay-get')(event).config.kind,'planning');
 const action={id:require('node:crypto').randomUUID(),label:'返回首頁',type:'open-page',page:'home',shortcut:'Ctrl+Alt+H',buttonDisplay:'icon',icon:'⌕'};
 h.handlers.get('desktop-settings-set')(null,{floatingQuickActions:[action],floatingKeepAfterQuick:false,floatingOnTop:true});
 h.handlers.get('floating-show')();const floating=h.windows.at(-1);await h.registered.get('CommandOrControl+Alt+H')();
 assert.equal(floating.isVisible(),true);assert.equal(floating.onTop,true);assert.ok(h.messages.some(([name,value])=>name==='open-app-page'&&value==='home'));
 assert.throws(()=>h.handlers.get('desktop-settings-set')(null,{calendarShortcut:'Ctrl+Alt+H'}),/相同/);
});

test('snippet global copy shortcuts register, expand text, detect conflicts and are removed with the snippet',async t=>{
 const h=harness(t);const saved=h.handlers.get('productivity-save')(null,'snippets',{name:'問候',category:'工作',body:'今天 {{today}}',shortcut:'Ctrl+Alt+G'}),snippet=saved.snippets[0];
 assert.ok(h.registered.has('CommandOrControl+Alt+G'));await h.registered.get('CommandOrControl+Alt+G')();assert.match(h.getCopied(),/^今天 \d{4}-\d{2}-\d{2}$/);
 assert.throws(()=>h.handlers.get('desktop-settings-set')(null,{calendarShortcut:'Ctrl+Alt+G'}),/相同/);
 h.handlers.get('productivity-remove')(null,'snippets',snippet.id);assert.equal(h.registered.has('CommandOrControl+Alt+G'),false);
});

test('draft reminders and export work without creating workspace records, and own data files are protected',async t=>{
 const h=harness(t);h.handlers.get('desktop-settings-set')(null,{draftBodyLimit:0});await h.registered.get('CommandOrControl+Alt+D')();
 const owner=h.windows.at(-1),event={sender:owner.webContents,senderFrame:owner.webContents.mainFrame},draft=(name,...args)=>h.rawHandlers.get('draft-'+name)(event,...args);
 draft('data');let value=draft('new');value=draft('save',value.id,value.version,{title:'草稿待辦',body:'獨立提醒內容'});
 const reminder=draft('remind',value.id,value.version,{at:new Date(Date.now()+60000).toISOString(),repeat:'none'});
 assert.equal(reminder.items[0].recordId,null);assert.equal(reminder.items[0].available,true);assert.equal(h.handlers.get('notes-get')().document.records.length,0);
 draft('delete',value.id,value.version);assert.equal(h.handlers.get('reminders-list')().items[0].title,'草稿待辦');
 value=draft('new');value=draft('save',value.id,value.version,{title:'另存',body:'UTF-8 測試'});
 const out=fs.mkdtempSync(path.join(os.tmpdir(),'bfs-draft-export-'));t.after(()=>fs.rmSync(out,{recursive:true,force:true}));
 const target=path.join(out,'note.md');h.dialog.showSaveDialog=async()=>({canceled:false,filePath:target});await draft('export',value.id,value.version,'md');assert.equal(fs.readFileSync(target,'utf8'),'UTF-8 測試');
 h.dialog.showSaveDialog=async()=>({canceled:false,filePath:path.join(h.dir,'favorites.json')});await assert.rejects(draft('export',value.id,value.version,'json'),/資料目錄/);
 h.handlers.get('desktop-settings-set')(null,{draftReminders:false});assert.throws(()=>draft('remind',value.id,value.version,{at:new Date(Date.now()+60000).toISOString()}),/啟用/);
});

test('backup center deletes only selected files, exports a batch without overwrites and schedules a backup',async t=>{
 const h=harness(t),first=h.handlers.get('productivity-backup-create')(null,{}),second=h.handlers.get('productivity-backup-create')(null,{}),out=fs.mkdtempSync(path.join(os.tmpdir(),'bfs-batch-backup-'));t.after(()=>fs.rmSync(out,{recursive:true,force:true}));
 h.dialog.showMessageBox=async()=>({response:0});h.dialog.showOpenDialog=async()=>({canceled:false,filePaths:[out]});let result=await h.handlers.get('productivity-backup-export-many')(null,[first.name,second.name]);assert.equal(result.count,2);assert.equal(fs.readdirSync(out).length,2);
 result=await h.handlers.get('productivity-backup-export-many')(null,[first.name]);assert.equal(result.count,0);assert.equal(result.failures.length,1);
 await assert.rejects(h.handlers.get('productivity-backup-delete')(null,['../favorites.json']),/不存在/);
 result=await h.handlers.get('productivity-backup-delete')(null,[first.name]);assert.equal(result.count,1);assert.ok(h.handlers.get('productivity-get')().backups.some(item=>item.name===second.name));
 h.handlers.get('desktop-settings-set')(null,{backupIntervalHours:1});const scheduled=await h.handlers.get('productivity-backup-tick')(null,{});assert.equal(scheduled.created,true);assert.equal((await h.handlers.get('productivity-backup-tick')(null,{})).created,false);
 assert.match(h.handlers.get('productivity-get')().backupFolder,/profile-backups$/);
});

test('configurable document previews show escaped snapshots and bounded folder listings without running HTML',async t=>{
 const h=harness(t),source=path.join(h.dir,'document.html'),folder=path.join(h.dir,'assets');fs.writeFileSync(source,'<script>alert(1)</script><b>Literal</b>');fs.mkdirSync(folder);for(let i=0;i<205;i++)fs.writeFileSync(path.join(folder,'item'+i+'.txt'),'x');
 h.handlers.get('desktop-settings-set')(null,{workspacePreviewMode:'window'});
 const result=await h.handlers.get('productivity-preview-choose')(null,source),owner=h.windows.at(-1),html=fs.readFileSync(require('node:url').fileURLToPath(owner.url),'utf8');assert.equal(result.opened,true);assert.match(html,/&lt;script&gt;alert\(1\)&lt;\/script&gt;/);assert.equal(html.includes('<script>'),false);assert.equal(owner.options.webPreferences.nodeIntegration,false);assert.equal(owner.options.webPreferences.sandbox,true);
 h.handlers.get('desktop-settings-set')(null,{workspacePreviewMode:'inline'});const data=await h.handlers.get('productivity-preview-choose')(null,folder);assert.equal(data.type,'folder');assert.match(data.text,/200/);assert.equal(data.text.split('\n').length,201);
 h.handlers.get('desktop-settings-set')(null,{workspacePreviewMode:'system'});const external=await h.handlers.get('productivity-preview-choose')(null,source);assert.equal(external.type,'system');assert.ok(h.opened.includes(source));
});

test('copy picker opens from the tray without a floating owner and records trigger and display',async t=>{
 const h=harness(t,{'./snippet-paste':{warm(){},close(){},capture:()=>assert.fail('copy must not capture')}});
 const {snippets:[snippet]}=h.handlers.get('productivity-save')(null,'snippets',{name:'Reply',category:'Work',body:'private sample'});
 const key='CommandOrControl+Alt+Shift+Q',main=h.windows[0],initialWindows=h.windows.length;
 h.handlers.get('desktop-settings-set')(null,{floatingQuickActions:[{id:require('node:crypto').randomUUID(),type:'open-snippets',label:'Copy',display:'menu',snippetAction:'copy',shortcut:key}]});
 main.hide();
 await h.registered.get(key)();
 assert.equal(h.windows.length,initialWindows+1);
 const picker=h.windows.at(-1),event={sender:picker.webContents,senderFrame:picker.webContents.mainFrame},data=h.rawHandlers.get('snippet-picker-get')(event);
 assert.equal(picker.options.focusable,false);
 assert.equal(data.copyOnly,true);
 assert.equal(data.copyFallback,false);
 assert.equal(main.isVisible(),false);
 assert.equal(h.popup(),undefined);
 picker.emit('ready-to-show');
 assert.equal(picker.inactiveShown,undefined);
 assert.throws(()=>h.rawHandlers.get('snippet-picker-ready')({sender:main.webContents,senderFrame:picker.webContents.mainFrame}),/不受信任/);
 h.rawHandlers.get('snippet-picker-ready')(event);
 assert.equal(picker.inactiveShown,true);
 await h.rawHandlers.get('snippet-picker-select')(event,snippet.id);
 assert.equal(h.getCopied(),'private sample');
 const recent=h.handlers.get('diagnostics-status')(null,true).recent;
 for(const code of ['registered','triggered','shown'])assert.ok(recent.some(row=>row.level==='info'&&row.code===code));
 assert.ok(!JSON.stringify(recent).includes('private sample'));
});
test('a missing snippet binding is retried without opening the main window or replacing unrelated bindings',async t=>{
 const powerMonitor=new(require('node:events').EventEmitter)(),key='CommandOrControl+Alt+Shift+Q';
 let busy=false,check;
 const h=harness(t,{powerMonitor,shortcutOccupied:value=>busy&&key===value,'node:timers':{setInterval:fn=>{check=fn;return {unref(){}};},clearInterval(){}}});
 const action={id:require('node:crypto').randomUUID(),type:'open-snippets',label:'Copy',display:'menu',shortcut:key};
 h.handlers.get('desktop-settings-set')(null,{floatingQuickActions:[action]});
 const main=h.windows[0];main.hide();
 const other=[...h.registered].find(([accelerator])=>accelerator!==key);
 h.registered.delete(key);busy=true;check();
 assert.equal(h.registered.has(key),false);
 busy=false;check();
 assert.equal(h.registered.has(key),true);
 assert.equal(h.registered.get(other[0]),other[1]);
 const previous=h.registered.get(key);
 powerMonitor.emit('resume');
 assert.equal(h.registered.get(key),previous);
 await h.registered.get(key)();
 assert.equal(h.windows.at(-1).options.focusable,false);
 assert.equal(main.isVisible(),false);
 const recent=h.handlers.get('diagnostics-status')(null,true).recent;
 assert.ok(recent.some(row=>row.code==='unavailable'&&row.level==='warn'));
 assert.ok(recent.some(row=>row.code==='recovered'));
 h.handlers.get('desktop-settings-set')(null,{focusMode:true,focusShortcutIds:[]});
 powerMonitor.emit('unlock-screen');check();
 assert.equal(h.registered.has(key),false);
});
test('shortcut recording temporarily suspends app bindings and restores the latest assignments on blur',t=>{
 const h=harness(t),owner=h.windows[0];owner.isFocused=()=>true;assert.ok(h.registered.size>0);assert.equal(h.handlers.get('shortcuts-recording')(null,true).capturing,true);assert.equal(h.registered.size,0);
 h.handlers.get('desktop-settings-set')(null,{mainShortcut:'Ctrl+Alt+H'});assert.equal(h.registered.size,0);owner.emit('blur');assert.ok(h.registered.has('CommandOrControl+Alt+H'));
 assert.equal(h.handlers.get('shortcuts-recording')(null,true).capturing,true);owner.emit('minimize');assert.ok(h.registered.has('CommandOrControl+Alt+H'));
 owner.isFocused=()=>false;assert.equal(h.handlers.get('shortcuts-recording')(null,true).capturing,false);assert.ok(h.registered.size>0);
 const stranger=new owner.constructor({width:320,height:400});stranger.loadURL(require('node:url').pathToFileURL(path.resolve(__dirname,'../src/floating.html')).href);assert.throws(()=>h.rawHandlers.get('shortcuts-recording')({sender:stranger.webContents,senderFrame:stranger.webContents.mainFrame},true),/不受信任/);
});

test('each global, quick-action, snippet and favorite shortcut entry checks overlapping local contexts',t=>{
 const h=harness(t),favorites={...require('../src/shortcuts').DEFAULTS,search:'Ctrl+Alt+G'};h.handlers.get('desktop-settings-set')(null,{favoriteShortcuts:favorites});assert.deepEqual(h.handlers.get('desktop-settings-get')().favoriteShortcuts,favorites);
 assert.throws(()=>h.handlers.get('desktop-settings-set')(null,{calendarShortcut:'Ctrl+Alt+G'}),/搜尋收藏/);
 assert.throws(()=>h.handlers.get('productivity-save')(null,'snippets',{name:'Copy',category:'',body:'text',shortcut:'Ctrl+Alt+G'}),/搜尋收藏/);
 assert.throws(()=>h.handlers.get('desktop-settings-set')(null,{calendarShortcut:'Ctrl+N'}),/新草稿/);
 assert.throws(()=>h.handlers.get('desktop-settings-set')(null,{favoriteShortcuts:{...favorites,search:'Ctrl+Shift+F'}}),/全域搜尋頁/);
 assert.deepEqual(h.handlers.get('desktop-settings-get')().favoriteShortcuts,favorites);
 const saved=h.handlers.get('productivity-save')(null,'snippets',{name:'Untouched',category:'work',body:'Retain body'}),item=saved.snippets[0];h.handlers.get('productivity-snippet-shortcut')(null,item.id,'Ctrl+Alt+8');assert.ok(h.registered.has('CommandOrControl+Alt+8'));assert.equal(h.handlers.get('productivity-get')().data.snippets[0].body,'Retain body');assert.equal(h.handlers.get('productivity-snippet-list')()[0].shortcut,'CommandOrControl+Alt+8');
});

test('cross-master creation and schema removal IPC keep stable parent IDs and require a fresh confirmed preview',t=>{
 const h=harness(t),doc=h.handlers.get('notes-template')().document,master=doc.sheets[0],detail=doc.sheets[1],add=(sheetId,title)=>h.handlers.get('notes-record-save')(null,{sheetId,title,notes:'',tags:[],values:{},favoriteIds:[],keepUnlinked:[]}).result.id,a=add(master.id,'A'),b=add(master.id,'B');
 let result=h.handlers.get('notes-record-save')(null,{sheetId:detail.id,title:'Batch',notes:'body',tags:[],values:{},masterIds:[a,b],copies:2,favoriteIds:[],keepUnlinked:[]});const parent=require('../src/notes-model').parentField(result.document,detail),records=result.document.records.filter(record=>record.sheetId===detail.id);assert.equal(records.length,4);assert.deepEqual(records.map(record=>record.values[parent.id]),[[a],[a],[b],[b]]);
 const sheet=result.document.sheets.find(sheet=>sheet.id===detail.id),field=sheet.fields.find(field=>field.id!==parent.id),input={...sheet,expectedVersion:sheet.version,baseRevision:result.revision,fields:sheet.fields.filter(item=>item.id!==field.id)},preview=h.handlers.get('notes-sheet-preview')(null,input);assert.equal(preview.requiresConfirmation,true);assert.throws(()=>h.handlers.get('notes-sheet-commit')(null,preview.token,false),/確認/);result=h.handlers.get('notes-sheet-commit')(null,preview.token,true);assert.ok(fs.existsSync(result.result.backup));assert.ok(result.document.records.filter(record=>record.sheetId===detail.id).every(record=>record.values[parent.id].length===1));
});

test('draft export offers named formats and accepts a different chosen filename suffix without changing content',async t=>{
 const h=harness(t);await h.registered.get('CommandOrControl+Alt+D')();const owner=h.windows.at(-1),event={sender:owner.webContents,senderFrame:owner.webContents.mainFrame},draft=(name,...args)=>h.rawHandlers.get('draft-'+name)(event,...args);draft('data');let item=draft('new');item=draft('save',item.id,item.version,{title:'Formats',body:'plain text'});
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),'bfs-export-formats-'));t.after(()=>fs.rmSync(folder,{recursive:true,force:true}));const target=path.join(folder,'note.md');let options;h.dialog.showSaveDialog=async(_,config)=>(options=config,{canceled:false,filePath:target});await draft('export',item.id,item.version,'txt');assert.ok(options.filters.some(filter=>filter.extensions.includes('md')));assert.ok(options.filters.some(filter=>filter.extensions.includes('*')));assert.equal(fs.readFileSync(target,'utf8'),'plain text');
});
test('snippet CSV import previews without writes, rejects stale tokens, backs up and commits once',t=>{
 const h=harness(t),preview=h.handlers.get('productivity-snippet-import-preview'),commit=h.handlers.get('productivity-snippet-import-commit'),get=()=>h.handlers.get('productivity-get')().data.snippets;
 let result=preview(null,'name,category,body\nOne,Work,"hello, world"');assert.equal(result.count,1);assert.equal(get().length,0);h.handlers.get('productivity-save')(null,'snippets',{name:'Other',body:'x',category:''});assert.throws(()=>commit(null,result.token),/變更/);assert.equal(get().length,1);result=preview(null,'name,category,body\nOne,Work,"hello, world"');const done=commit(null,result.token);assert.equal(done.count,1);assert.equal(get().length,2);assert.equal(fs.readdirSync(path.join(h.dir,'snippet-import-backups')).length,1);assert.throws(()=>commit(null,result.token),/變更/);assert.equal(preview(null,'name,category,body\nOne,Work,"hello, world"').skipped,1);const invalid=preview(null,'name,body\nInvalid,');assert.equal(invalid.token,null);assert.equal(get().length,2);
});
test('unexpected capture failure keeps a copy-only picker and logs the original error',async t=>{
 const h=harness(t,{'./snippet-paste':{warm(){},close(){},capture:async()=>{throw new Error('Target still activating');}}});
 h.handlers.get('desktop-settings-set')(null,{floatingQuickActions:[{id:require('node:crypto').randomUUID(),type:'open-snippets',label:'Paste picker',display:'menu',snippetAction:'paste',shortcut:'Ctrl+Alt+Shift+Q'}]});
 await h.registered.get('CommandOrControl+Alt+Shift+Q')();
 const owner=h.windows.at(-1),data=h.rawHandlers.get('snippet-picker-get')({sender:owner.webContents,senderFrame:owner.webContents.mainFrame});
 assert.equal(data.copyOnly,true);
 const rows=h.handlers.get('diagnostics-status')(null,true).recent;
 assert.ok(rows.some(row=>row.action==='snippet-target-capture'&&row.message==='Target still activating'));
});
test('paste shortcut without an external target opens a copy-only picker and never sends paste',async t=>{
 let pasteCalls=0;
 const h=harness(t,{'./snippet-paste':{warm(){},close(){},capture:async({onError})=>{
  onError(Object.assign(new Error('請先將游標放到目標程式，再按快捷鍵'),{code:'SNIPPET_NO_TARGET'}));
  return null;
 },paste:async()=>{pasteCalls++;}}});
 const {snippets:[snippet]}=h.handlers.get('productivity-save')(null,'snippets',{name:'Reply',category:'Work',body:'Copy this reply'});
 h.handlers.get('desktop-settings-set')(null,{floatingQuickActions:[{id:require('node:crypto').randomUUID(),type:'open-snippets',label:'Paste',display:'menu',snippetAction:'paste',shortcut:'Ctrl+Alt+Shift+Q'}]});
 await h.registered.get('CommandOrControl+Alt+Shift+Q')();
 const owner=h.windows.at(-1),event={sender:owner.webContents,senderFrame:owner.webContents.mainFrame};
 assert.equal(owner.options.focusable,false);
 assert.equal(h.rawHandlers.get('snippet-picker-get')(event).copyOnly,true);
 assert.equal(h.getCopied(),'');
 assert.equal((await h.rawHandlers.get('snippet-picker-select')(event,snippet.id)).copied,true);
 assert.equal(h.getCopied(),'Copy this reply');
 assert.equal(pasteCalls,0);
 assert.equal(owner.destroyed,true);
 assert.equal(h.handlers.get('productivity-get')().data.snippetUsage[snippet.id].count,1);
 const recent=h.handlers.get('diagnostics-status')(null,true).recent;
 assert.equal(recent.some(row=>['snippet-target-capture','native-menu'].includes(row.action)),false);
 assert.ok(recent.some(row=>row.code==='SNIPPET_NO_TARGET'&&row.level==='info'));
});
test('snippet paste uses a nonactivating picker without opening or focusing a native menu',async t=>{
 const target={handle:'123',pid:456,at:Date.now(),released:true,workerEpoch:'test'},pasted=[];const real=require('../src/productivity-ipc');const h=harness(t,{'./snippet-paste':{warm(){},close(){},capture:async()=>target},'./shortcut-menu-trigger':{ShortcutMenuTrigger:class{run(task){return task();}}},'./productivity-ipc':{registerProductivity:options=>({...real.registerProductivity(options),pasteSnippet:async(id,selected)=>{pasted.push({id,selected});return {pasted:true};}})}});
 const snippet=h.handlers.get('productivity-save')(null,'snippets',{name:'Hello',category:'Work',body:'Hello'}).snippets[0];h.handlers.get('desktop-settings-set')(null,{floatingQuickActions:[{id:require('node:crypto').randomUUID(),type:'open-snippets',label:'Paste',display:'menu',snippetAction:'paste',shortcut:'Ctrl+Alt+Shift+Q'}]});await h.registered.get('CommandOrControl+Alt+Shift+Q')();const owner=h.windows.at(-1);assert.equal(owner.options.focusable,false);assert.equal(owner.options.frame,false);assert.equal(h.popup(),undefined);const event={sender:owner.webContents,senderFrame:owner.webContents.mainFrame};assert.equal(h.rawHandlers.get('snippet-picker-get')(event).rows[0].title,'Hello');assert.throws(()=>h.rawHandlers.get('snippet-picker-get')({sender:h.windows[0].webContents,senderFrame:owner.webContents.mainFrame}),/不受信任/);assert.throws(()=>h.rawHandlers.get('snippet-picker-groups')({sender:h.windows[0].webContents,senderFrame:owner.webContents.mainFrame},[['Work',false]]),/不受信任/);h.rawHandlers.get('snippet-picker-groups')(event,[['Work',false]]);assert.equal(h.rawHandlers.get('snippet-picker-get')(event).groupStates[0][1],false);h.handlers.get('snippet-picker-reset-groups')(null);assert.equal(h.rawHandlers.get('snippet-picker-get')(event).groupStates.length,0);await h.rawHandlers.get('snippet-picker-select')(event,snippet.id);assert.equal(owner.destroyed,true);assert.equal(pasted.length,1);assert.equal(pasted[0].id,snippet.id);assert.equal(pasted[0].selected.noActivate,true);assert.equal(pasted[0].selected.handle,target.handle);
});
test('snippet external menus share stored sorting and frequent groups, and ignore repeated presses during capture and window loading',async t=>{
 const target={handle:'123',pid:456,at:Date.now(),released:false};
 let finishCapture,captures=0;
 const h=harness(t,{'./snippet-paste':{warm(){},close(){},capture:({waitForRelease})=>{assert.equal(waitForRelease,false);captures++;return new Promise(resolve=>{finishCapture=resolve;});}}});
 const handlers=h.handlers,save=(name,category)=>handlers.get('productivity-save')(null,'snippets',{name,category,body:name}).snippets.at(-1);
 const high=save('Alpha','Work'),low=save('Zulu','Work'),other=save('Unsorted','');
 for(const id of [high.id,high.id,low.id])handlers.get('productivity-snippet-used')(null,id);
 const action={id:require('node:crypto').randomUUID(),type:'open-snippets',label:'Picker',display:'menu',snippetAction:'paste',shortcut:'Ctrl+Alt+Shift+Q'};
 handlers.get('desktop-settings-set')(null,{floatingQuickActions:[action],snippetSort:'name-desc',snippetFrequentMinUses:2});
 const shortcut=h.registered.get('CommandOrControl+Alt+Shift+Q'),opening=shortcut();
 await shortcut();
 assert.equal(captures,1);
 finishCapture(target);
 await opening;
 const owner=h.windows.at(-1),event={sender:owner.webContents,senderFrame:owner.webContents.mainFrame},get=()=>h.rawHandlers.get('snippet-picker-get')(event);
 await shortcut();
 assert.equal(captures,1);
 assert.equal(h.windows.at(-1),owner);
 assert.equal(owner.isDestroyed(),false);
 h.rawHandlers.get('snippet-picker-ready')(event);
 const recent=handlers.get('diagnostics-status')(null,true).recent;
 assert.ok(recent.some(row=>row.code==='opening-pending'));
 assert.ok(recent.some(row=>row.code==='target-captured'&&/\d+ ms/.test(row.message)));
 assert.ok(recent.some(row=>row.code==='shown'&&/開窗 \d+ ms，總計 \d+ ms/.test(row.message)));
 const {FREQUENT}=require('../src/snippet-list-model');
 assert.deepEqual(Array.from(get().rows,({id,groupKey})=>[id,groupKey]),[[high.id,FREQUENT],[low.id,'Work'],[high.id,'Work'],[other.id,'']]);
 h.rawHandlers.get('snippet-picker-groups')(event,[[FREQUENT,false]]);
 assert.deepEqual(Array.from(get().groupStates,pair=>Array.from(pair)),[[FREQUENT,false]]);
 handlers.get('desktop-settings-set')(null,{floatingQuickActions:[{...action,snippetAction:'copy',shortcut:''}]});
 handlers.get('floating-quick-action')(null,action.id);
 const categories=()=>Array.from(h.popup().template).filter(item=>item.submenu);
 assert.deepEqual(categories().map(item=>item.label),['常用（自動） · 1 項','Work · 2 項','未分類 · 1 項']);
 assert.deepEqual(Array.from(categories()[1].submenu,item=>item.label),['Zulu','Alpha']);
 handlers.get('desktop-settings-set')(null,{snippetFrequent:false,snippetSort:'frequent'});
 handlers.get('floating-quick-action')(null,action.id);
 assert.deepEqual(categories().map(item=>item.label),['Work · 2 項','未分類 · 1 項']);
 assert.deepEqual(Array.from(categories()[0].submenu,item=>item.label),['Alpha','Zulu']);
});
test('foreground change during capture opens copy mode and a new shortcut can capture again',async t=>{
 let captures=0;const target={handle:'123',pid:456,at:Date.now(),released:true};
 const h=harness(t,{'./snippet-paste':{warm(){},close(){},capture:async({onError})=>{
  if(++captures===1){onError(Object.assign(new Error('目標視窗已切換'),{code:'SNIPPET_TARGET_CHANGED'}));return null;}
  return target;
 }}});
 h.handlers.get('desktop-settings-set')(null,{floatingQuickActions:[{id:require('node:crypto').randomUUID(),type:'open-snippets',label:'Paste',display:'menu',snippetAction:'paste',shortcut:'Ctrl+Alt+Shift+Q'}]});
 const shortcut=h.registered.get('CommandOrControl+Alt+Shift+Q');
 const picker=()=>{const owner=h.windows.at(-1);return h.rawHandlers.get('snippet-picker-get')({sender:owner.webContents,senderFrame:owner.webContents.mainFrame});};
 await shortcut();
 assert.equal(picker().copyOnly,true);
 const initial=h.windows.at(-1);
 h.rawHandlers.get('snippet-picker-ready')({sender:initial.webContents,senderFrame:initial.webContents.mainFrame});
 await shortcut();
 assert.equal(initial.destroyed,true);
 assert.equal(picker().copyOnly,false);
 assert.equal(h.windows.at(-1).options.focusable,false);
});
test('scheduled backup quietly skips busy work without advancing its schedule while manual backup stays blocked',async t=>{
 const real=require('../src/productivity-ipc'),h=harness(t,{'./productivity-ipc':{registerProductivity:options=>real.registerProductivity({...options,blocked:()=>true})}});const value=await h.handlers.get('productivity-backup-tick')(null,{});assert.equal(value.created,false);assert.equal(value.skipped,true);assert.equal(value.reason,'busy');assert.equal(value.last,0);assert.equal(fs.existsSync(path.join(h.dir,'backup-schedule.json')),false);assert.throws(()=>h.handlers.get('productivity-backup-create')(null,{}),/另一項操作/);
});


test('floating log shortcut persists detail pins, limits scope and keeps a pinned window independent',t=>{
 const h=harness(t),doc=h.handlers.get('notes-template')().document;
 const {randomUUID}=require('node:crypto'),M=require('../src/notes-model');
 const master=doc.sheets[0],logs=doc.sheets.find(sheet=>sheet.name==='紀錄'),parentField=M.parentField(doc,logs);
 const save=h.handlers.get('notes-record-save');
 const add=(sheet,title,values={},notes='')=>save(null,{sheetId:sheet.id,title,notes,tags:[],values,favoriteIds:[],keepUnlinked:[]}).result.id;
 const parent=add(master,'客戶 A'),date=logs.fields.find(field=>field.type==='date'),done=logs.fields.find(field=>field.type==='checkbox');
 const id=add(logs,'跟進報價',{[parentField.id]:[parent],[date.id]:'2026-11-09',[done.id]:false},'要在星期一確認');
 const action={id:randomUUID(),type:'view-logs',label:'查 LOG',sheetId:logs.id,scope:'all',display:'overlay',query:'',enabled:true};
 h.handlers.get('desktop-settings-set')(null,{floatingQuickActions:[action],floatingOnTop:false,floatingAutoCollapse:true});
 h.handlers.get('floating-show')();
 const floating=h.windows.at(-1);
 const run=()=>h.rawHandlers.get('floating-quick-action')({sender:floating.webContents,senderFrame:floating.webContents.mainFrame},action.id);
 const open=()=>{assert.equal(run().popup,true);const owner=h.windows.at(-1);return {owner,event:{sender:owner.webContents,senderFrame:owner.webContents.mainFrame}};};
 let {owner,event}=open();
 const call=(name,...args)=>h.rawHandlers.get('tool-overlay-'+name)(event,...args);
 let {logContext}=call('get');
 assert.deepEqual(call('data','logs',{}).rows.map(row=>row.id),[id]);
 assert.equal(owner.options.parent,undefined);
 owner.emit('blur');
 assert.equal(call('get').collapsed,false);
 assert.equal(call('control','collapse',true).collapsed,false);
 assert.throws(()=>call('log-record',logContext,'pin',parent,true),/不在選定表格/);
 assert.throws(()=>call('log-record','stale','pin',id,true),/已切換/);
 assert.match(call('log-record',logContext,'detail',id).notes,/星期一確認/);
 assert.throws(()=>call('log-record',logContext,'edit',id),/取消釘選/);
 assert.throws(()=>call('action','logs','reminder',parent),/不在選定表格/);
 call('action','logs','reminder',id);
 assert.ok(h.messages.some(([channel,value])=>channel==='record-reminders-open'&&value.recordId===id));
 call('log-record',logContext,'pin',id,true);
 const sticker=h.windows.at(-1),stickerEvent={sender:sticker.webContents,senderFrame:sticker.webContents.mainFrame};
 assert.match(sticker.url,/log-sticker.html$/);
 assert.equal(sticker.options.alwaysOnTop,true);
 sticker.emit('ready-to-show');
 assert.equal(sticker.inactiveShown,true);
 const count=h.windows.length;
 call('log-record',logContext,'pin',id,true);
 assert.equal(h.windows.length,count);
 assert.equal(h.rawHandlers.get('log-sticker-get')(stickerEvent).notes,'要在星期一確認');
 assert.throws(()=>h.rawHandlers.get('log-sticker-get')(event),/不受信任/);
 assert.equal(h.rawHandlers.get('log-sticker-toggle')(stickerEvent).collapsed,true);
 assert.equal(sticker.getNormalBounds().height,36);
 assert.equal(h.rawHandlers.get('log-sticker-toggle')(stickerEvent).collapsed,false);
 const data=call('data','logs',{query:'無符合',from:'2027-01-01',to:'2026-12-31'});
 assert.equal(data.total,0);
 assert.match(data.filterError,/開始日期/);
 assert.deepEqual(data.pinned.map(row=>row.id),[id]);
 assert.deepEqual(data.pinned[0].markers.map(field=>field.value),['2026-11-09','未勾選']);
 assert.equal(call('log-record',logContext,'detail',id).notes,'要在星期一確認');
 assert.ok(call('log-record',logContext,'detail',id).fields.some(field=>field.value==='客戶 A'));
 call('log-record',logContext,'edit',id);
 assert.equal(h.handlers.get('notes-navigation')().editRecord,true);
 assert.equal(call('log-window',logContext,true),true);
 assert.equal(owner.options.parent,undefined);
 assert.equal(owner.onTop,true);
 floating.emit('hide');
 assert.equal(owner.isDestroyed(),false);
 call('log-window',logContext,false);
 assert.equal(owner.options.parent,undefined);
 assert.equal(owner.onTop,false);
 call('close');
 ({owner,event}=open());
 ({logContext}=call('get'));
 assert.deepEqual(call('data','logs',{}).pinned.map(row=>row.id),[id]);
 const {NotesToolsStore,normalizeTools}=require('../src/notes-tools-store');
 const stored=new NotesToolsStore(path.join(h.dir,'workspace-tools.json')).get();
 assert.deepEqual(normalizeTools(stored).logPins,[id]);
 assert.deepEqual(stored.pins,[]);
 h.rawHandlers.get('log-sticker-close')(stickerEvent);
 assert.equal(sticker.isDestroyed(),true);
 assert.deepEqual(call('data','logs',{}).pinned,[]);
 assert.deepEqual(call('data','logs',{}).rows.map(row=>row.id),[id]);
 const second=add(logs,'第二筆跟進',{[parentField.id]:[parent]});
 call('log-record',logContext,'pin',id,true);
 const firstWindow=h.windows.at(-1);
 call('log-record',logContext,'pin',second,true);
 const secondWindow=h.windows.at(-1);
 assert.notDeepEqual(firstWindow.getNormalBounds(),secondWindow.getNormalBounds());
 assert.equal(firstWindow.isDestroyed(),false);
 h.windows[0].close();
 assert.equal(firstWindow.isDestroyed(),true);
 assert.equal(secondWindow.isDestroyed(),true);
 assert.deepEqual(new NotesToolsStore(path.join(h.dir,'workspace-tools.json')).get().logPins,[second,id]);
});

test('floating search closes only after a trusted acknowledgement for the current result',async t=>{
 const h=harness(t),file=path.join(h.dir,'Visit.txt');
 fs.writeFileSync(file,'example');
 h.handlers.get('notes-add-paths')(null,[file]);
 h.handlers.get('floating-show')();
 const eventFor=window=>({sender:window.webContents,senderFrame:window.webContents.mainFrame});
 const main=eventFor(h.windows[0]),mini=eventFor(h.windows[1]);
 configureQuickAction(h,'open-search',{query:'Visit'})(mini);
 const panel=h.windows.at(-1),pe=eventFor(panel);
 const search=()=>h.rawHandlers.get('floating-search-run')(pe,'Visit',{kind:'favorites'});
 const visit=async result=>{
  await h.rawHandlers.get('floating-search-action')(pe,result.token,'favorites',0,'visit');
  return h.messages.filter(([channel])=>channel==='studio-search-target').at(-1)[1].requestId;
 };
 const first=await visit(search());
 assert.equal(typeof first,'string');
 assert.equal(panel.destroyed,false);
 const ack=h.rawHandlers.get('studio-search-target-opened');
 assert.throws(()=>ack(pe,first),/不受信任/);
 assert.equal(ack(main,'wrong'),false);
 const result=search();
 assert.equal(ack(main,first),false);
 h.handlers.get('desktop-settings-set')(null,{floatingSearchCloseOnVisit:false});
 assert.equal(await visit(result),undefined);
 assert.equal(panel.destroyed,false);
 h.handlers.get('desktop-settings-set')(null,{floatingSearchCloseOnVisit:true});
 const latest=await visit(search());
 assert.equal(ack(main,latest),true);
 assert.equal(panel.destroyed,true);
 assert.equal(ack(main,latest),false);
});

test('focus mode unregisters excluded global shortcuts and restores them when turned off',t=>{
 const h=harness(t),quickId=require('node:crypto').randomUUID();
 const snippet=h.handlers.get('productivity-save')(null,'snippets',{name:'Focus snippet',body:'Text'}).snippets[0];
 h.handlers.get('productivity-snippet-shortcut')(null,snippet.id,'Ctrl+Alt+8');
 const configure=patch=>h.handlers.get('desktop-settings-set')(null,patch);
 configure({floatingQuickActions:[{id:quickId,type:'open-drafts',label:'Drafts',enabled:true,shortcut:'Ctrl+Alt+7'}]});
 const normal=[...h.registered.keys()].sort();
 assert.ok(normal.includes('CommandOrControl+Alt+7'));
 assert.ok(normal.includes('CommandOrControl+Alt+8'));
 configure({focusMode:true,focusShortcutIds:['draftShortcut','action:'+quickId,'snippet:'+snippet.id]});
 assert.deepEqual([...h.registered.keys()].sort(),['CommandOrControl+Alt+7','CommandOrControl+Alt+8','CommandOrControl+Alt+D','CommandOrControl+Alt+Shift+F']);
 configure({focusShortcutIds:[]});
 assert.deepEqual([...h.registered.keys()],['CommandOrControl+Alt+Shift+F']);
 configure({focusMode:false});
 assert.deepEqual([...h.registered.keys()].sort(),normal);
});

test('focus hotkey and trusted floating toggle share persisted state and broadcasts, with a usable exit hotkey',async t=>{
 const h=harness(t),get=()=>h.handlers.get('desktop-settings-get')(),key='CommandOrControl+Alt+Shift+F';
 h.handlers.get('floating-show')();const mini=h.windows[1],event={sender:mini.webContents,senderFrame:mini.webContents.mainFrame},normal=[...h.registered.keys()];
 await h.registered.get(key)();assert.equal(get().focusMode,true);assert.deepEqual([...h.registered.keys()],[key]);
 assert.ok(h.messages.some(([channel,value])=>channel==='desktop-settings-changed'&&value.settings?.focusMode===true));
 const off=h.rawHandlers.get('focus-mode-toggle')(event);assert.equal(off.settings.focusMode,false);assert.deepEqual([...h.registered.keys()],normal);
 h.rawHandlers.get('focus-mode-toggle')(event);assert.equal(get().focusMode,true);await h.registered.get(key)();assert.equal(get().focusMode,false);
 assert.equal(new (require('../src/desktop-state').DesktopState)(path.join(h.dir,'desktop-state.json')).settings.focusMode,false);
 assert.throws(()=>h.rawHandlers.get('focus-mode-toggle')({sender:{},senderFrame:mini.webContents.mainFrame}),/不受信任/);
 assert.throws(()=>h.rawHandlers.get('desktop-settings-set')(event,{focusMode:true}),/不受信任/);
 h.handlers.get('desktop-settings-set')(null,{focusShortcut:'Ctrl+Alt+Shift+Q'});assert.ok(h.registered.has('CommandOrControl+Alt+Shift+Q'));assert.ok(!h.registered.has(key));
 assert.throws(()=>h.handlers.get('desktop-settings-set')(null,{focusShortcut:'Ctrl+Alt+B'}),/相同/);
 assert.equal(get().focusShortcut,'CommandOrControl+Alt+Shift+Q');
 h.handlers.get('desktop-settings-set')(null,{focusShortcut:''});assert.equal(get().focusShortcut,'');assert.ok(!h.registered.has('CommandOrControl+Alt+Shift+Q'));
});

test('workspace favorites persist tagged records and master/detail tables separately from log pins',async t=>{
 const h=harness(t),state=h.handlers.get('notes-template')(),[master,detail]=state.document.sheets;
 const save=h.handlers.get('notes-record-save');
 const record=(await save(null,{sheetId:master.id,title:'Workspace bookmark',notes:'',tags:[],values:{},favoriteIds:[],keepUnlinked:[]})).result.id;
 const set=h.handlers.get('notes-bookmark-set'),tags=h.handlers.get('notes-bookmark-tags'),list=h.handlers.get('notes-bookmarks');
 set(null,'sheet',master.id,true);set(null,'sheet',detail.id,true);
 set(null,'record',record,true);set(null,'record',record,true);
 tags(null,'record',record,['Follow','follow','Urgent']);
 assert.deepEqual(list().map(item=>item.type),['record','detail','master']);
 assert.deepEqual(list()[0].tags,['follow','Urgent']);
 const {NotesToolsStore,workspaceBookmarks}=require('../src/notes-tools-store');
 const store=new NotesToolsStore(path.join(h.dir,'workspace-tools.json'));
 assert.equal(store.get().bookmarks.length,3);
 const document=h.handlers.get('notes-get')().document;
 store.setLogPin(document,record,true);
 assert.equal(workspaceBookmarks(document,store.get()).filter(item=>item.id===record).length,1);
 store.setBookmark(document,'record',record,false);
 const onlyPinned=workspaceBookmarks(document,store.get()).find(item=>item.id===record);
 assert.equal(onlyPinned.logPinned,true);
 assert.equal(onlyPinned.saved,false);
 assert.throws(()=>set(null,'file',record,true),/類型無效/);
});


test('workspace bookmark batch IPC saves targets and tags together and broadcasts updates',t=>{
 const h=harness(t),state=h.handlers.get('notes-template')(),sheet=state.document.sheets[0];
 const targets=[{kind:'sheet',id:sheet.id}],batch=h.handlers.get('notes-bookmark-batch');
 const result=batch(null,targets,'save',['Batch']);
 assert.equal(result.bookmarks.length,1);assert.deepEqual(result.bookmarks[0].tags,['Batch']);
 assert.equal(h.handlers.get('notes-bookmarks')()[0].id,sheet.id);
 assert.deepEqual(batch(null,targets,'clearTags').bookmarks[0].tags,[]);
 assert.deepEqual(batch(null,targets,'remove').bookmarks,[]);
});

test('draft attachment IPC forwards managed copy mode and calendar scope is configurable',async t=>{
 const h=harness(t),scope={scope:'selected',sheetIds:[],includeStandalone:false};
 h.handlers.get('desktop-settings-set')(null,{calendarScope:scope,draftDropMode:'link'});assert.deepEqual(h.handlers.get('desktop-settings-get')().calendarScope,scope);
 await h.registered.get('CommandOrControl+Alt+D')();const owner=h.windows.at(-1),event={sender:owner.webContents,senderFrame:owner.webContents.mainFrame},invoke=(name,...args)=>h.rawHandlers.get('draft-'+name)(event,...args);
 invoke('data');const draft=invoke('new'),external=fs.mkdtempSync(path.join(os.tmpdir(),'bfs-draft-source-'));t.after(()=>fs.rmSync(external,{recursive:true,force:true}));const source=path.join(external,'copy.txt');fs.writeFileSync(source,'managed copy');
 const result=await invoke('attach',draft.id,draft.version,[source],'copy');assert.equal(result.attachments[0].managed,true);assert.notEqual(result.attachments[0].path,source);assert.equal(fs.readFileSync(result.attachments[0].path,'utf8'),'managed copy');assert.equal(fs.readFileSync(source,'utf8'),'managed copy');
});

test('workspace bookmark IPC follows whole tables and carries exclusions and tag inheritance',async t=>{
 const h=harness(t),state=h.handlers.get('notes-template')(),master=state.document.sheets[0],batch=h.handlers.get('notes-bookmark-batch'),list=h.handlers.get('notes-bookmarks');
 const id=h.handlers.get('notes-record-save')(null,{sheetId:master.id,title:'Auto favorite',notes:'',tags:[],values:{},favoriteIds:[],keepUnlinked:[]}).result.id;
 batch(null,[{kind:'sheet',id:master.id}],'save',['Auto'],{followRecords:true});const row=list().find(item=>item.id===id);assert.equal(row.tracked,true);assert.equal(row.manual,false);assert.deepEqual(row.tags,['Auto']);assert.deepEqual(list(null,{inheritTags:false}).find(item=>item.id===id).tags,[]);
 batch(null,[{kind:'record',id}],'remove');assert.ok(!list().some(item=>item.id===id));batch(null,[{kind:'sheet',id:master.id}],'save',['Auto'],{followRecords:true,resetExclusions:true});assert.equal(list().filter(item=>item.id===id).length,1);
});


test('workspace bookmark tag management IPC updates table tags and derived rows without deleting favorites',t=>{
 const h=harness(t),state=h.handlers.get('notes-template')(),master=state.document.sheets[0],batch=h.handlers.get('notes-bookmark-batch'),list=h.handlers.get('notes-bookmarks'),manage=h.handlers.get('notes-bookmark-manage-tag');
 const id=h.handlers.get('notes-record-save')(null,{sheetId:master.id,title:'Inherited row',notes:'',tags:[],values:{},favoriteIds:[],keepUnlinked:[]}).result.id;
 batch(null,[{kind:'sheet',id:master.id}],'save',['Old'],{followRecords:true});assert.deepEqual(manage(null,'Old','New',1),{updated:1});assert.deepEqual(list().find(item=>item.id===id).tags,['New']);
 manage(null,'New',null,1);assert.deepEqual(list().find(item=>item.id===id).tags,[]);assert.equal(list().find(item=>item.id===master.id).followRecords,true);
});


test('Everything tracked-search IPC derives current files, validates actions and preserves manual favorites on removal',async t=>{
 let file;class Bridge{status(){return {supported:true,configured:true,enabled:true};}async search(input,options){assert.equal(input.mode,'syntax');assert.equal(options.publish,false);return {rows:[{path:file,name:'large.txt'}],truncated:false,skipped:0};}cancel(){}}
 const h=harness(t,{'./everything-bridge':{EverythingBridge:Bridge}});file=path.join(h.dir,'large.txt');fs.writeFileSync(file,'content');const query=h.handlers.get('everything-tracking-save')(null,{name:'Large files',text:'dm:last7days size:>200mb',mode:'syntax',type:'file',tags:['Large'],enabled:true});
 const value=await h.handlers.get('everything-tracking-refresh')(null,query.id),snapshot=value.queries[0].snapshot;assert.equal(snapshot.rows.length,1);
 const action=h.handlers.get('everything-tracking-action');await assert.rejects(action(null,query.id,'forged',[0],'copy'),/已更新/);await action(null,query.id,snapshot.token,[0],'copy');assert.equal(h.getCopied(),file);const saved=await action(null,query.id,snapshot.token,[0],'favorite');assert.equal(saved.added,1);
 await action(null,query.id,snapshot.token,[0],'copy-names');assert.equal(h.getCopied(),'large.txt');
 await action(null,query.id,snapshot.token,[0],'copy-folders');assert.equal(h.getCopied(),h.dir);
 assert.deepEqual((await action(null,query.id,snapshot.token,[0],'move')).paths,[file]);
 assert.deepEqual((await action(null,query.id,snapshot.token,[0],'rename')).paths,[file]);
 await assert.rejects(action(null,query.id,snapshot.token,[0],'delete'),/操作無效/);
 h.handlers.get('everything-tracking-remove')(null,query.id);assert.equal(h.handlers.get('everything-tracking-list')().queries.length,0);assert.equal(h.handlers.get('favorites-list')().items.length,1);assert.equal(fs.readFileSync(file,'utf8'),'content');
});

function trackedResults(t,recycleWindowsBatch=()=>null){
 let paths=[];class Bridge{status(){return {supported:true,configured:true,enabled:true};}async search(){return {rows:paths.map(file=>({path:file,name:path.basename(file)})),truncated:false,skipped:0};}cancel(){}}
 const h=harness(t,{'./everything-bridge':{EverythingBridge:Bridge},
  './windows-file-icons':{WindowsFileIcons:class{constructor({getFileIcon}){this.get=getFileIcon;}close(){}}},
  './windows-trash':{recycleWindowsBatch}
 }),query=h.handlers.get('everything-tracking-save')(null,{name:'All',text:'*',mode:'syntax',type:'all',tags:[],enabled:true});
 return {...h,setPaths:value=>paths=value,refresh:async()=> (await h.handlers.get('everything-tracking-refresh')(null,query.id)).queries[0].snapshot,action:(token,indices,kind,input)=>h.handlers.get('everything-tracking-action')(null,query.id,token,indices,kind,input)};
}
test('tracked bulk opening confirms, opens files and folders, and deduplicates locations without adding favorites',async t=>{
 const h=trackedResults(t),file=path.join(h.dir,'a.txt'),folder=path.join(h.dir,'album');fs.writeFileSync(file,'a');fs.mkdirSync(folder);h.setPaths([file,folder]);const snapshot=await h.refresh();
 let prompts=0;h.dialog.showMessageBox=async()=>{prompts++;return {response:0};};
 const opened=await h.action(snapshot.token,[0,1],'bulk-open');assert.equal(opened.opened,2);assert.deepEqual(h.opened,[file,folder]);
 const locations=await h.action(snapshot.token,[0,1],'bulk-locations');assert.equal(locations.opened,1);assert.equal(h.opened.at(-1),h.dir);assert.equal(prompts,2);assert.equal(h.handlers.get('favorites-list')().items.length,0);
 h.dialog.showMessageBox=async()=>({response:1});assert.equal((await h.action(snapshot.token,[0],'bulk-open')).canceled,true);assert.equal(h.opened.length,3);
 h.dialog.showMessageBox=async()=>{fs.renameSync(file,file+'.old');fs.writeFileSync(file,'replacement');return {response:0};};
 await assert.rejects(h.action(snapshot.token,[0,1],'bulk-open'),/已替換/);assert.equal(h.opened.length,3);
});
test('tracked bulk opening enforces distinct-target limits and blocks scripts before any prompt',async t=>{
 const h=trackedResults(t),files=Array.from({length:21},(_,i)=>path.join(h.dir,i+'.txt'));files.forEach(file=>fs.writeFileSync(file,'text'));h.setPaths(files);let snapshot=await h.refresh(),prompts=0;
 h.dialog.showMessageBox=async()=>{prompts++;return {response:0};};
 await assert.rejects(h.action(snapshot.token,files.map((_,i)=>i),'bulk-open'),/20/);assert.equal(prompts,0);
 assert.equal((await h.action(snapshot.token,files.map((_,i)=>i),'bulk-locations')).opened,1);
 const script=path.join(h.dir,'run.cmd');fs.writeFileSync(script,'echo test');h.setPaths([script]);snapshot=await h.refresh();
 await assert.rejects(h.action(snapshot.token,[0],'bulk-open'),/腳本/);assert.equal(prompts,1);assert.equal(h.opened.length,1);
});
test('tracked single file rename validates names and tokens, syncs favorites and supports undo',async t=>{
 const h=trackedResults(t),file=path.join(h.dir,'original.txt'),other=path.join(h.dir,'other.txt');fs.writeFileSync(file,'original bytes');fs.writeFileSync(other,'keep');h.setPaths([file,other]);let snapshot=await h.refresh();
 for(const name of ['../outside.txt','CON','other.txt'])await assert.rejects(h.action(snapshot.token,[0],'rename-item',{name}));
 await assert.rejects(h.action(snapshot.token,[0,1],'rename-item',{name:'multi.txt'}),/一個/);
 await h.action(snapshot.token,[0],'favorite');const result=await h.action(snapshot.token,[0],'rename-item',{name:'new name.txt'}),target=path.join(h.dir,'new name.txt');
 assert.equal(result.changed,1);assert.equal(fs.readFileSync(target,'utf8'),'original bytes');assert.equal(h.handlers.get('favorites-list')().items[0].path,target);
 await assert.rejects(h.action(snapshot.token,[0],'rename-item',{name:'stale.txt'}),/已更新/);
 await h.handlers.get('undo')(null);assert.equal(fs.readFileSync(file,'utf8'),'original bytes');assert.equal(h.handlers.get('favorites-list')().items[0].path,file);assert.equal(fs.readFileSync(other,'utf8'),'keep');
 snapshot=await h.refresh();assert.equal((await h.action(snapshot.token,[0],'rename-item',{name:'original.txt'})).changed,0);
});
test('tracked folder rename preserves descendants and favorite links and restores them on undo',async t=>{
 const h=trackedResults(t),folder=path.join(h.dir,'old folder'),child=path.join(folder,'child.txt');fs.mkdirSync(folder);fs.writeFileSync(child,'nested');h.setPaths([folder,child]);const snapshot=await h.refresh();
 await h.action(snapshot.token,[0,1],'favorite');await h.action(snapshot.token,[0],'rename-item',{name:'renamed folder'});const target=path.join(h.dir,'renamed folder');
 assert.equal(fs.readFileSync(path.join(target,'child.txt'),'utf8'),'nested');assert.deepEqual(h.handlers.get('favorites-list')().items.map(item=>item.path).sort(),[target,path.join(target,'child.txt')].sort());
 await h.handlers.get('undo')(null);assert.equal(fs.readFileSync(child,'utf8'),'nested');assert.deepEqual(h.handlers.get('favorites-list')().items.map(item=>item.path).sort(),[folder,child].sort());
});

test('Everything profiles and command copying are main-only, include type filters and appear in the home summary',async t=>{
 const h=harness(t),save=h.handlers.get('everything-tracking-save'),query=save(null,{name:'工作 PDF',text:'dm:today | dm:yesterday',type:'custom',extensions:'.pdf,docx',mode:'syntax',tags:[],enabled:true});
 h.handlers.get('everything-file-type-save')(null,{name:'工作文件',extensions:'pdf;docx'});assert.equal(h.handlers.get('everything-tracking-list')().fileTypes[0].name,'工作文件');
 h.handlers.get('everything-copy-query')(null,query.id);assert.equal(h.getCopied(),'file: ext:docx;pdf <dm:today | dm:yesterday>');
 const home=h.handlers.get('studio-home')();assert.equal(home.tracking.queries[0].id,query.id);assert.equal(home.tracking.queries[0].checkedAt,null);assert.equal(home.tracking.queries[0].snapshot,undefined);
 const options=h.handlers.get('quick-action-options')();assert.equal(options.trackingQueries[0].id,query.id);
 h.handlers.get('floating-show')();const mini=h.windows[1],event={sender:mini.webContents,senderFrame:mini.webContents.mainFrame};
 for(const channel of ['everything-copy-query','everything-file-type-save','everything-file-type-remove'])assert.throws(()=>h.rawHandlers.get(channel)(event,query.id),/不受信任/);
 h.handlers.get('everything-file-type-remove')(null,'工作文件');assert.equal(h.handlers.get('everything-tracking-list')().queries[0].extensions,'docx;pdf');
});
test('floating Everything shortcuts open, copy, refresh and revalidate stale native menu targets',async t=>{
 let queries=0;class Bridge{cancel(){}status(){return {supported:true,enabled:true,configured:true};}async search(){queries++;return {rows:[],truncated:false};}}
 const h=harness(t,{'./everything-bridge':{EverythingBridge:Bridge}}),query=h.handlers.get('everything-tracking-save')(null,{name:'大型檔案',text:'size:>1gb | dm:today',mode:'syntax',type:'file',tags:[],enabled:true}),id=require('node:crypto').randomUUID();
 const set=(trackingAction,trackingId=query.id)=>h.handlers.get('desktop-settings-set')(null,{floatingQuickActions:[{id,type:'everything-tracking',label:'追蹤',trackingId,trackingAction,shortcut:'Ctrl+Alt+Shift+9'}]});
 h.handlers.get('floating-show')();const mini=h.windows[1],event={sender:mini.webContents,senderFrame:mini.webContents.mainFrame},run=()=>h.rawHandlers.get('floating-quick-action')(event,id);
 set('copy');await run();assert.equal(h.getCopied(),'file: <size:>1gb | dm:today>');
 set('open');await run();assert.deepEqual(JSON.parse(JSON.stringify(h.messages.at(-1))),['open-app-page',{everything:query.id}]);
 set('refresh');assert.equal((await run()).refreshed,0);assert.equal(queries,1);
 set('menu',null);assert.equal(run().menu,true);const entry=h.popup().template[0];assert.equal(entry.label,'大型檔案');assert.equal(entry.submenu.length,3);
 set('copy');h.registered.get('CommandOrControl+Alt+Shift+9')();await new Promise(setImmediate);assert.equal(h.getCopied(),'file: <size:>1gb | dm:today>');
 h.handlers.get('everything-tracking-remove')(null,query.id);await assert.rejects(run(),/移除/);assert.equal(h.getCopied(),'file: <size:>1gb | dm:today>');
 set('menu',null);assert.equal(run().menu,true);assert.match(h.popup().template[0].label,/尚無/);
});

test('in-app guide chapter clicks preserve the exact trusted URL and subsequent favorites IPC access',async t=>{
 const h=harness(t),{documentFromHTML}=require('./helpers/dom'),document=documentFromHTML('<html><body><main id="guide"></main></body></html>'),window={userGuideModel:require('../src/user-guide-model')};
 vm.runInNewContext(fs.readFileSync(require.resolve('../src/user-guide-ui'),'utf8'),{window,document});window.userGuideUI.mount(document.getElementById('guide'),{storage:{getItem:()=>null},openFeature(){}});
 let url=h.windows[0].url;const original=url;
 for(const link of document.querySelectorAll('a')){let prevented=false;await link.dispatch('click',{preventDefault(){prevented=true;}});if(!prevented)url=new URL(link.href,url).href;assert.equal(url,original);assert.ok(h.rawHandlers.get('favorites-list')({sender:h.windows[0].webContents,senderFrame:h.windows[0].webContents.mainFrame}).items);}
 const sender=h.windows[0].webContents;sender.mainFrame.url=original+'#guide-workspace';
 assert.throws(()=>h.rawHandlers.get('favorites-list')({sender,senderFrame:sender.mainFrame}),/不受信任/);
});


test('tracked trash requires native confirmation, deduplicates nested selections and removes affected favorites only after success',async t=>{
 const h=trackedResults(t),folder=path.join(h.dir,'folder'),child=path.join(folder,'child.txt'),other=path.join(h.dir,'other.txt');fs.mkdirSync(folder);fs.writeFileSync(child,'nested');fs.writeFileSync(other,'keep');h.setPaths([folder,child,other]);const snapshot=await h.refresh();await h.action(snapshot.token,[0,1,2],'favorite');
 const calls=[];h.shell.trashItem=async filepath=>{calls.push(filepath);fs.rmSync(filepath,{recursive:true});};
 h.dialog.showMessageBox=async(_,options)=>{assert.equal(options.defaultId,1);assert.equal(options.cancelId,1);assert.match(options.detail,/folder/);assert.match(options.detail,/2 項相關收藏/);return {response:1};};
 assert.equal((await h.action(snapshot.token,[0,1],'trash')).canceled,true);assert.equal(calls.length,0);assert.ok(fs.existsSync(child));
 h.dialog.showMessageBox=async()=>({response:0});const result=await h.action(snapshot.token,[0,1],'trash');assert.equal(result.trashed,1);assert.equal(result.removed,2);assert.deepEqual(calls,[folder]);assert.equal(fs.existsSync(child),false);assert.deepEqual(h.handlers.get('favorites-list')().items.map(item=>item.path),[other]);
 await assert.rejects(h.action(snapshot.token,[2],'trash'),/已更新/);assert.ok(h.messages.some(([channel])=>channel==='everything-tracking-changed'));
});

test('tracked trash rejects replacement, changed descendants and stale tokens and keeps failures without permanent deletion',async t=>{
 const h=trackedResults(t),folder=path.join(h.dir,'folder'),child=path.join(folder,'child.txt'),file=path.join(h.dir,'file.txt');fs.mkdirSync(folder);fs.writeFileSync(child,'old');fs.writeFileSync(file,'original');h.setPaths([folder,file]);let snapshot=await h.refresh(),calls=0;
 h.shell.trashItem=async()=>{calls++;throw Error('無法回收');};h.dialog.showMessageBox=async()=>{fs.writeFileSync(child,'changed contents');return {response:0};};
 await assert.rejects(h.action(snapshot.token,[0],'trash'),/已變更/);assert.equal(calls,0);
 h.dialog.showMessageBox=async()=>{fs.renameSync(file,file+'.old');fs.writeFileSync(file,'replacement');return {response:0};};await assert.rejects(h.action(snapshot.token,[1],'trash'),/已替換/);assert.equal(calls,0);
 snapshot=await h.refresh();h.dialog.showMessageBox=async()=>({response:0});await h.action(snapshot.token,[1],'favorite');const result=await h.action(snapshot.token,[1],'trash');assert.equal(result.trashed,0);assert.match(result.failures[0],/無法回收/);assert.equal(fs.readFileSync(file,'utf8'),'replacement');assert.equal(h.handlers.get('favorites-list')().items.length,1);
 await assert.rejects(h.action('forged',[1],'trash'),/已更新/);assert.equal(calls,1);
});

test('tracked trash confirmation holds the file-operation lock and revalidates edited query scope',async t=>{
 const h=trackedResults(t),file=path.join(h.dir,'a.txt');fs.writeFileSync(file,'a');h.setPaths([file]);const snapshot=await h.refresh();let decide;
 h.dialog.showMessageBox=()=>new Promise(resolve=>decide=resolve);h.shell.trashItem=async()=>assert.fail('must not recycle after scope changes');
 const pending=h.action(snapshot.token,[0],'trash');await new Promise(setImmediate);assert.throws(()=>h.handlers.get('rename')(null,[file],{prefix:'x'}),/仍在執行/);
 const query=h.handlers.get('everything-tracking-list')().queries[0];h.handlers.get('everything-tracking-save')(null,{...query,text:'other'});decide({response:0});await assert.rejects(pending,/已更新/);assert.ok(fs.existsSync(file));
});


test('tracked icon IPC never accepts renderer paths or outdated result tokens',async t=>{
 const h=trackedResults(t),file=path.join(h.dir,'icon.txt');fs.writeFileSync(file,'icon');h.setPaths([file]);const query=h.handlers.get('everything-tracking-list')().queries[0],snapshot=await h.refresh(),calls=[];
 h.app.getFileIcon=async(filepath,options)=>{calls.push([filepath,options.size]);return {isEmpty:()=>false,toDataURL:()=> 'data:image/png;base64,aWNvbg=='};};
 const icons=h.handlers.get('everything-tracking-icons');await assert.rejects(icons(null,query.id,'forged',[0]),/已更新/);await assert.rejects(icons(null,query.id,snapshot.token,[file]),/已更新/);assert.equal(calls.length,0);
 const result=await icons(null,query.id,snapshot.token,[0]);assert.equal(result[0].index,0);assert.equal(result[0].dataURL,'data:image/png;base64,aWNvbg==');assert.deepEqual(calls,[[file,'small']]);
});

test('tracked icons use the generic fallback only for replaced and missing snapshot files',async t=>{
 const h=trackedResults(t),files=['replaced.txt','ok.txt','removed.txt'].map(name=>path.join(h.dir,name));
 files.forEach(file=>fs.writeFileSync(file,'data'));h.setPaths(files);
 const snapshot=await h.refresh(),query=h.handlers.get('everything-tracking-list')().queries[0];
 const [replaced,ok,removed]=files.map(file=>snapshot.rows.findIndex(row=>row.path===file));
 fs.renameSync(files[0],files[0]+'.previous');fs.writeFileSync(files[0],'replacement');fs.unlinkSync(files[2]);
 const calls=[],dataURL='data:image/png;base64,aWNvbg==';
 h.app.getFileIcon=async filepath=>{calls.push(filepath);return {isEmpty:()=>false,toDataURL:()=>dataURL};};
 const icons=await h.handlers.get('everything-tracking-icons')(null,query.id,snapshot.token,[replaced,ok,removed]);
 assert.deepEqual(Array.from(icons,icon=>[icon.index,icon.dataURL]),[[replaced,''],[ok,dataURL],[removed,'']]);
 assert.deepEqual(calls,[files[1]]);
 const recent=h.handlers.get('diagnostics-status')(null,true).recent;
 assert.equal(recent.some(row=>row.action==='everything-tracking-icons'),false);
 await assert.rejects(h.action(snapshot.token,[replaced],'open'),/檔案已替換/);
 assert.deepEqual(h.opened,[]);
});
test('tracked recycling reports partial failures, keeps failed favorites and invalidates deleted snapshots',async t=>{
 const h=trackedResults(t),files=['ok.txt','locked.txt'].map(name=>path.join(h.dir,name));files.forEach(file=>fs.writeFileSync(file,'data'));h.setPaths(files);const snapshot=await h.refresh();await h.action(snapshot.token,[0,1],'favorite');
 h.dialog.showMessageBox=async()=>({response:0});h.shell.trashItem=async filepath=>{if(filepath===files[1])throw Error('檔案正在使用');fs.unlinkSync(filepath);};
 const result=await h.action(snapshot.token,[0,1],'trash');assert.equal(result.trashed,1);assert.equal(result.failures.length,1);assert.match(result.failures[0],/正在使用/);assert.deepEqual(h.handlers.get('everything-tracking-list')().queries[0].snapshot.rows.map(row=>row.path),[files[1]]);assert.deepEqual(h.handlers.get('favorites-list')().items.map(item=>item.path),[files[1]]);assert.equal(fs.existsSync(files[1]),true);await assert.rejects(h.action(snapshot.token,[1],'copy'),/已更新/);
});

test('operation history supports three sequential moves and ordered undo after journal reload',async t=>{
 const h=harness(t),source=path.join(h.dir,'file.txt'),folders=['one','two','three'].map(name=>path.join(h.dir,name));fs.writeFileSync(source,'unchanged');folders.forEach(folder=>fs.mkdirSync(folder));let current=source;
 for(const folder of folders){const preview=h.handlers.get('move-preview')(null,[current],folder);await h.handlers.get('move-files')(null,[current],folder,preview);current=path.join(folder,'file.txt');}
 const {OperationJournal}=require('../src/operation-journal'),persisted=new OperationJournal(path.join(h.dir,'file-operation-journal.json'));assert.equal(persisted.list().filter(row=>row.canUndo).length,3);assert.throws(()=>persisted.undoable(persisted.list().at(-1).id),/較新/);h.dialog.showMessageBox=async()=>({response:1});for(const item of persisted.list()){assert.equal((await h.handlers.get('undo')()).changed,1);}assert.equal(fs.readFileSync(source,'utf8'),'unchanged');assert.ok(new(require('../src/operation-journal').OperationJournal)(path.join(h.dir,'file-operation-journal.json')).list().every(row=>row.state==='undone'));assert.equal(h.handlers.get('history')(),null);
});
test('cross-volume undo rebases an earlier rename only through its verified identity chain',async t=>{
 const coreFile=path.resolve(__dirname,'../src/move-core.js'),module={exports:{}},actual=createRequire(coreFile),mockedFs=new Proxy(fs,{get:(target,key)=>key==='linkSync'?()=>{throw Object.assign(Error('EXDEV'),{code:'EXDEV'});}:target[key]});vm.runInNewContext(fs.readFileSync(coreFile,'utf8'),{module,require:name=>name==='node:fs'?mockedFs:actual(name)},{filename:coreFile});const h=harness(t,{'./move-core':module.exports,'./relocation-job':{run:input=>({result:Promise.resolve().then(()=>require('../src/relocation-perform').perform(input,{executeRelocation:module.exports.executeRelocation})),cancel(){}})}}),source=path.join(h.dir,'a.txt'),renamed=path.join(h.dir,'x_a.txt'),folder=path.join(h.dir,'out');fs.writeFileSync(source,'verified content');fs.mkdirSync(folder);h.handlers.get('desktop-settings-set')(null,{renameVerification:'full'});await h.handlers.get('rename')(null,[source],{prefix:'x_'},undefined,'full');const preview=h.handlers.get('move-preview')(null,[renamed],folder);await h.handlers.get('move-files')(null,[renamed],folder,preview);await h.handlers.get('undo')();await h.handlers.get('undo')();assert.equal(fs.readFileSync(source,'utf8'),'verified content');assert.ok(new(require('../src/operation-journal').OperationJournal)(path.join(h.dir,'file-operation-journal.json')).list().every(row=>row.state==='undone'));
});
test('output dialogs start in the selected recent folder and remember the export destination',async t=>{const h=harness(t),folder=path.join(h.dir,'exports');fs.mkdirSync(folder);h.dialog.showSaveDialog=async()=>({canceled:false,filePath:path.join(folder,'settings.json')});await h.handlers.get('export-settings')(null,{settings:{},shortcuts:{},rules:{},presets:[]});let options;h.dialog.showSaveDialog=async(_,input)=>{options=input;return {canceled:true};};await h.handlers.get('export-settings')(null,{settings:{},shortcuts:{},rules:{},presets:[]});assert.equal(path.dirname(options.defaultPath),folder);});

test('imported backup preview can be trial-restored without consuming the restore token or changing notes',async t=>{const h=harness(t),bundle=h.handlers.get('productivity-backup-create')(null,{}),preview=await h.handlers.get('productivity-backup-preview')(null,bundle.name),before=h.handlers.get('notes-get')();assert.equal(h.handlers.get('productivity-backup-trial')(null,undefined,preview.token).verified,true);assert.equal(h.handlers.get('notes-get')().revision,before.revision);assert.throws(()=>h.handlers.get('productivity-backup-trial')(null,undefined,'invalid'),/預覽/);});
test('cross-volume round trip preserves the original fast verification mode for multi-step undo',async t=>{
 const coreFile=path.resolve(__dirname,'../src/move-core.js'),module={exports:{}},actual=createRequire(coreFile),mockedFs=new Proxy(fs,{get:(target,key)=>key==='linkSync'?()=>{throw Object.assign(Error('EXDEV'),{code:'EXDEV'});}:target[key]});vm.runInNewContext(fs.readFileSync(coreFile,'utf8'),{module,require:name=>name==='node:fs'?mockedFs:actual(name)},{filename:coreFile});const h=harness(t,{'./move-core':module.exports,'./relocation-job':{run:input=>({result:Promise.resolve().then(()=>require('../src/relocation-perform').perform(input,{executeRelocation:module.exports.executeRelocation})),cancel(){}})}}),source=path.join(h.dir,'a.txt'),renamed=path.join(h.dir,'x_a.txt'),folder=path.join(h.dir,'out');fs.writeFileSync(source,'fast content');fs.mkdirSync(folder);h.handlers.get('rename')(null,[source],{prefix:'x_'});const preview=h.handlers.get('move-preview')(null,[renamed],folder);await h.handlers.get('move-files')(null,[renamed],folder,preview);await h.handlers.get('undo')();assert.equal(h.handlers.get('history')().verification,'fast');await h.handlers.get('undo')();assert.equal(fs.readFileSync(source,'utf8'),'fast content');
});
test('three renames remain separately reversible after reloading persistent operation history',async t=>{const h=harness(t),source=path.join(h.dir,'a.txt');fs.writeFileSync(source,'original');let current=source;for(const prefix of ['one_','two_','three_']){h.handlers.get('rename')(null,[current],{prefix});current=path.join(h.dir,prefix+path.basename(current));}const {OperationJournal}=require('../src/operation-journal'),reloaded=new OperationJournal(path.join(h.dir,'file-operation-journal.json'));assert.equal(reloaded.list().length,3);h.dialog.showMessageBox=async()=>({response:1});for(const row of reloaded.list())assert.equal((await h.handlers.get('undo')()).changed,1);assert.equal(fs.readFileSync(source,'utf8'),'original');});
test('OCR image source chooser filters supported formats and permits one file only',async t=>{
 const h=harness(t),file=path.join(h.dir,'receipt.png');fs.writeFileSync(file,'image');let options;
 h.dialog.showOpenDialog=async(_,input)=>{options=input;return {canceled:false,filePaths:[file]};};
 const selected=await h.handlers.get('workflow-select')(null,{kind:'image'});assert.deepEqual(options.properties,['openFile']);assert.deepEqual(options.filters[0].extensions,['png','jpg','jpeg','bmp','gif','webp']);assert.equal(selected.rows.length,1);assert.equal(selected.rows[0].path,file);
 h.dialog.showOpenDialog=async()=>({canceled:true,filePaths:[]});assert.deepEqual(await h.handlers.get('workflow-select')(null,{kind:'image'}),{canceled:true});
});

test('retired workflow and context IPC channels are unavailable',t=>{
 const h=harness(t);
 for(const name of ['workflow-summary','workflow-capture','workflow-convert','workflow-dismiss','workflow-automation-preview','workflow-automation-apply','workflow-analyze','workflow-duplicates-trash','workflow-analysis-cancel','workflow-context','workflow-context-state','workflow-save','workflow-remove','context-desktop-open','desktop-context-get'])
  assert.equal(h.rawHandlers.has(name),false,name);
 const saved=h.handlers.get('desktop-settings-get')();
 assert.equal(saved.contextDisplayMode,undefined);
 assert.equal(saved.floatingToolLayout.contexts,undefined);
});

test('legacy enabled automations remain readable but never execute on record writes',t=>{const h=harness(t),state=h.handlers.get('notes-template')(),sheet=state.document.sheets[0],crypto=require('node:crypto'),store=new(require('../src/workflow-store').WorkflowStore)(path.join(h.dir,'workflow-state.json'));store.change(data=>data.automations.push(require('../src/workflow-model').definition('automations',{id:crypto.randomUUID(),name:'Legacy',sheetId:sheet.id,trigger:'created',enabled:true,action:'draft',value:'must not run'})));h.handlers.get('notes-record-save')(null,{sheetId:sheet.id,title:'No events',notes:'',tags:[],values:{},favoriteIds:[],keepUnlinked:[]});assert.equal(h.handlers.get('workflow-state')().drafts.length,0);assert.equal(store.read().automations.length,1);assert.equal(h.handlers.has('workflow-save'),false);});
test('showing the floating tool clears stale menu suppression and explicitly repairs topmost state',t=>{const h=harness(t);h.handlers.get('floating-show')();const floating=h.windows.at(-1),calls=[];floating.setAlwaysOnTop=(value,level)=>{calls.push([value,level]);floating.onTop=value;};floating.moveTop=()=>calls.push(['moveTop']);floating.nativeMenuOpen=true;h.handlers.get('floating-show')();assert.equal(floating.nativeMenuOpen,false);assert.deepEqual(calls.slice(-2),[[true,process.platform==='win32'?'pop-up-menu':'floating'],['moveTop']]);assert.equal(h.windows.length,2);});
test('operation-center list and queue IPCs are gone while ordinary file cancellation remains',t=>{const h=harness(t);for(const name of ['workflow-operation-list','workflow-operation-undo','workflow-queue-add','workflow-queue-remove','workflow-queue-run','workflow-folder'])assert.equal(h.rawHandlers.has(name),false,name);assert.equal(h.rawHandlers.has('workflow-operation-cancel'),true);});

test('four retained tool panes reuse canonical records, drafts and favorites with owned IPC and independent topmost',async t=>{
 const h=harness(t),source=path.join(h.dir,'reference.txt');fs.writeFileSync(source,'keep');h.handlers.get('favorites-add')(null,[source],[]);h.handlers.get('productivity-save')(null,'snippets',{name:'Reply',body:'Existing reply',category:'Work'});
 await h.handlers.get('floating-tool-action')(null,'drafts','new');assert.equal(h.handlers.get('floating-tool-data')(null,'drafts').rows.length,1);assert.equal(h.handlers.get('floating-tool-data')(null,'files').rows[0].path,source);assert.equal(h.handlers.get('floating-tool-data')(null,'snippets',{}).rows[0].title,'Reply');assert.throws(()=>h.handlers.get('floating-tool-data')(null,'contexts'),/類型無效/);
 const owned=new Map();for(const kind of ['planning','files','drafts','clipboard']){await h.handlers.get('floating-open-tool')(null,kind);const owner=h.windows.at(-1),event={sender:owner.webContents,senderFrame:owner.webContents.mainFrame};owned.set(kind,{owner,event});assert.equal(h.rawHandlers.get('tool-overlay-get')(event).config.kind,kind);}
 const count=h.windows.length,{owner,event}=owned.get('files');await h.handlers.get('floating-open-tool')(null,'files');assert.equal(h.windows.length,count);h.rawHandlers.get('tool-overlay-control')(event,'topmost',false);assert.equal(owner.onTop,false);h.rawHandlers.get('tool-overlay-control')(event,'pin',true);assert.equal(h.rawHandlers.get('tool-overlay-get')(event).pinnedWindow,true);const calendar=owned.get('planning').owner,before={...calendar.getNormalBounds()};h.handlers.get('desktop-settings-set')(null,{floatingCollapsedWidth:610});assert.deepEqual(calendar.getNormalBounds(),before);assert.equal(calendar.destroyed,false);
 assert.throws(()=>h.rawHandlers.get('floating-tool-data')(owned.get('clipboard').event,'files'),/來源不符/);assert.throws(()=>h.rawHandlers.get('floating-tool-data')({sender:{},senderFrame:owner.webContents.mainFrame},'files'),/不受信任/);
 h.rawHandlers.get('tool-overlay-control')(event,'close');assert.equal(owner.isDestroyed(),true);await h.handlers.get('floating-open-tool')(null,'files');assert.equal(h.windows.length,count+1);assert.equal(h.windows.at(-1).isVisible(),true);
});
test('paste waits for the clipboard write, separates copy/paste failures and rejects rapid duplicate requests',async t=>{
 const main=path.resolve(__dirname,'../src/productivity-ipc.js'),actual=createRequire(main),module={exports:{}},pasteCalls=[];let failPaste=false;
 vm.runInNewContext(fs.readFileSync(main,'utf8'),{module,require:name=>name==='./snippet-paste'?{paste:async input=>{pasteCalls.push(input);if(failPaste)throw Error('target closed');return {pasted:true};}}:actual(name)},{filename:main});
 const h=harness(t,{'./productivity-ipc':module.exports});h.handlers.get('productivity-save')(null,'snippets',{name:'Async paste',body:'clipboard content',category:''});const id=h.handlers.get('productivity-snippet-list')()[0].id;let finish,writes=0;h.clipboard.writeText=text=>{writes++;assert.equal(text,'clipboard content');return new Promise(resolve=>finish=resolve);};
 const actionId=require('node:crypto').randomUUID();h.handlers.get('desktop-settings-set')(null,{floatingQuickActions:[{id:actionId,type:'paste-snippet',label:'貼上',snippetId:id}]});
 const paste=()=>h.handlers.get('floating-quick-action')(null,actionId);
 const pending=paste();assert.equal(writes,1);assert.equal(pasteCalls.length,0);await assert.rejects(paste(),/上一個貼上/);finish();const result=await pending;assert.equal(result.copied,true);assert.equal(result.pasted,true);assert.equal(pasteCalls.length,1);
 failPaste=true;h.clipboard.writeText=async()=>{};await assert.rejects(paste(),error=>error.copied===true&&/Ctrl\+V/.test(error.message));const before=pasteCalls.length;h.clipboard.writeText=async()=>{throw Error('clipboard locked');};await assert.rejects(paste(),error=>error.copied===false&&/clipboard locked/.test(error.message));assert.equal(pasteCalls.length,before);
});

test('workspace image IPC saves PNG links with records, rolls back failed saves and rejects floating access',async t=>{
 const png=Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000b49444154789c636000020000050001a5f645400000000049454e44ae426082','hex'),h=harness(t,{nativeImage:{createFromBuffer:bytes=>({isEmpty:()=>false,toPNG:()=>bytes})}}),sheet=h.handlers.get('notes-template')().document.sheets[0];
 const data=h.handlers.get('notes-image-prepare')(null,png),input={sheetId:sheet.id,title:'Clipboard screenshot',notes:'Text with a screenshot',tags:[],values:{},favoriteIds:[],keepUnlinked:[],directPaths:[],pastedImages:[data]};
 let result=await h.handlers.get('notes-record-save')(null,input);const record=result.document.records[0],link=record.fileLinks[0],folder=path.dirname(link.path);assert.equal(folder,path.join(h.dir,'workspace-files',sheet.id));assert.equal(link.label,'貼上的圖片');assert.equal(link.type,'file');assert.equal(h.handlers.get('notes-record-image')(null,record.id,0),data);assert.equal(fs.readdirSync(folder).length,1);
 await assert.rejects(async()=>h.handlers.get('notes-record-save')(null,{...input,id:record.id,expectedVersion:record.version+1,keepUnlinked:[link.path]}),/變更/);assert.equal(fs.readdirSync(folder).length,1);assert.equal(h.handlers.get('notes-get')().document.records[0].fileLinks.length,1);
 h.handlers.get('floating-show')();const floating=h.windows[1],event={sender:floating.webContents,senderFrame:floating.webContents.mainFrame};assert.throws(()=>h.rawHandlers.get('notes-image-prepare')(event,png),/不受信任/);assert.throws(()=>h.rawHandlers.get('notes-record-image')(event,record.id,0),/不受信任/);
 result=await h.handlers.get('notes-record-save')(null,{...input,id:record.id,expectedVersion:record.version,pastedImages:[],keepUnlinked:[]});assert.equal(result.document.records[0].fileLinks.length,0);assert.equal(fs.existsSync(link.path),true);assert.throws(()=>h.handlers.get('notes-record-image')(null,record.id,0),/不存在/);
 const otherSheet=h.handlers.get('notes-sheet-save')(null,{name:'Another image table',fields:[]}).result.id;
 const oldImage=path.join(h.dir,'workspace-images','original.png');
 fs.mkdirSync(path.dirname(oldImage));fs.writeFileSync(oldImage,png);
 const different=await h.handlers.get('notes-record-save')(null,{...input,sheetId:otherSheet,directPaths:[oldImage]});
 const newer=different.document.records.find(row=>row.id===different.result.id);
 assert.equal(path.dirname(newer.fileLinks[1].path),path.join(h.dir,'workspace-files',otherSheet));
 assert.equal(h.handlers.get('notes-record-image')(null,newer.id,0),data);
 assert.equal(h.handlers.get('notes-record-image')(null,newer.id,1),data);
});

test('record and reference file recycling uses the native second confirmation and protects shared files', async t=>{
 const h=harness(t);
 const external=fs.mkdtempSync(path.join(os.tmpdir(),'bfs-note-files-'));
 t.after(()=>fs.rmSync(external,{recursive:true,force:true}));
 const [exclusive,shared,favorite,locked]=['only.txt','shared.txt','favorite.txt','locked.txt'].map(name=>path.join(external,name));
 for(const file of [exclusive,shared,favorite,locked])fs.writeFileSync(file,'original');
 h.handlers.get('favorites-add')(null,[favorite],[]);
 const sheet=h.handlers.get('notes-sheet-save')(null,{name:'Reference tests',fields:[]}).result.id;
 const save=(title,directPaths)=>h.handlers.get('notes-record-save')(null,{sheetId:sheet,title,notes:'',values:{},tags:[],favoriteIds:[],keepUnlinked:[],directPaths}).result.id;
 const id=save('Remove',[exclusive,shared,favorite,locked]),other=save('Keep',[shared]);
 const before=h.handlers.get('notes-get')(),record=before.document.records.find(row=>row.id===id);
 const recycle=()=>h.handlers.get('notes-trash-references')(null,[{id,version:record.version}],false,before.revision);
 const recycled=[];
 h.shell.trashItem=async file=>{if(file===locked)throw Error('locked');recycled.push(file);fs.unlinkSync(file);};
 h.dialog.showMessageBox=async(_,options)=>{
  assert.match(options.title,/第二次確認/);
  assert.equal(options.defaultId,1);
  assert.ok(options.detail.includes(exclusive));
  assert.ok(options.detail.includes(locked));
  const [toRecycle,retained]=options.detail.split('保留 2 個位置：');
  assert.ok(!toRecycle.includes(shared));
  assert.ok(!toRecycle.includes(favorite));
  assert.ok(retained.includes('其他紀錄仍有引用（包含工作區回收筒）：'+shared));
  assert.ok(retained.includes('仍在「我的收藏」：'+favorite));
  return {response:1};
 };
 assert.equal((await recycle()).canceled,true);
 assert.equal(h.handlers.get('notes-get')().revision,before.revision);
 assert.deepEqual(recycled,[]);
 h.dialog.showMessageBox=async()=>{fs.writeFileSync(exclusive,'changed during confirmation');return {response:0};};
 await assert.rejects(recycle(),/已變更/);
 assert.equal(h.handlers.get('notes-get')().revision,before.revision);
 h.dialog.showMessageBox=async()=>({response:0});
 const result=await recycle();
 assert.deepEqual(recycled,[exclusive]);
 assert.equal(result.result.skipped,2);
 assert.match(result.result.failures[0],/locked/);
 assert.ok(result.document.records.find(row=>row.id===id).deletedAt);
 assert.equal(result.document.records.find(row=>row.id===other).deletedAt,null);
 assert.ok([shared,favorite,locked].every(file=>fs.existsSync(file)));
});


test('workspace recycle explains retained paths and offers record-only confirmation if nothing can move',async t=>{
 const h=harness(t);
 const restored=path.join(h.dir,'restored-assets'),file=path.join(restored,'313c09dc-68d3-470b-96bf-ddc011c58280.png');
 fs.mkdirSync(restored);fs.writeFileSync(file,'asset');
 const sheet=h.handlers.get('notes-sheet-save')(null,{name:'Restored documents',fields:[]}).result.id;
 const state=h.handlers.get('notes-record-save')(null,{sheetId:sheet,title:'Restored',notes:'',values:{},tags:[],favoriteIds:[],keepUnlinked:[],directPaths:[file]});
 const record=state.document.records[0];
 const recycle=()=>h.handlers.get('notes-trash-references')(null,[{id:record.id,version:record.version}],false,state.revision);
 const store=new(require('../src/notes-store').NotesStore)(path.join(h.dir,'workspace.sqlite'));
 h.connections.push(store);
 const draft=store.createDraft();
 const withLink=store.saveDraft(draft.id,draft.version,{attachments:[{path:file,type:'file'}]});
 const recycled=[];
 h.shell.trashItem=async file=>{recycled.push(file);fs.unlinkSync(file);};
 h.dialog.showMessageBox=async(_,options)=>{
  assert.equal(options.buttons[0],'只回收紀錄');
  assert.equal(options.defaultId,1);
  assert.ok(options.detail.includes('草稿仍有引用：'+file));
  return {response:1};
 };
 assert.equal((await recycle()).canceled,true);
 assert.deepEqual(recycled,[]);
 store.saveDraft(draft.id,withLink.version,{attachments:[]});
 h.dialog.showMessageBox=async(_,options)=>{
  assert.equal(options.buttons[0],'回收紀錄與檔案');
  assert.ok(options.detail.startsWith(file));
  return {response:0};
 };
 const result=await recycle();
 assert.equal(result.result.skipped,0);
 assert.deepEqual(recycled,[file]);
 assert.ok(result.document.records[0].deletedAt);
});

test('workspace drop transfers commit destination links and remove originals only after a confirmed move',async t=>{
 const h=harness(t),root=fs.mkdtempSync(path.join(os.tmpdir(),'bfs-workspace-drop-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const source=path.join(root,'source'),folder=path.join(source,'documents');
 fs.mkdirSync(folder,{recursive:true});
 const file=path.join(source,'example.pdf'),related=path.join(source,'linked.txt');
 fs.writeFileSync(file,'source');fs.writeFileSync(related,'link');
 fs.writeFileSync(path.join(folder,'nested.txt'),'inside');
 const sheetId=h.handlers.get('notes-sheet-save')(null,{name:'Dropped files',fields:[]}).result.id;
 const otherSheet=h.handlers.get('notes-sheet-save')(null,{name:'Different table',fields:[]}).result.id;
 const target=path.join(h.dir,'workspace-files',sheetId),otherTarget=path.join(h.dir,'workspace-files',otherSheet);
 fs.mkdirSync(target,{recursive:true});fs.writeFileSync(path.join(target,'example.pdf'),'existing');
 let confirm=0;
 h.dialog.showOpenDialog=async()=>assert.fail('managed transfers should not open a picker');
 h.dialog.showMessageBox=async(_,options)=>{assert.equal(options.defaultId,0);assert.ok(options.detail.includes(target));return {response:confirm};};
 const save=(mode,paths,title='Transfer',tableId=sheetId,edit={})=>h.handlers.get('notes-record-save')(null,{sheetId:tableId,title,notes:'',tags:[],values:{},favoriteIds:[],keepUnlinked:[],directPaths:[related],fileTransfer:{mode,paths},...edit});
 assert.equal((await save('move',[folder])).canceled,true);
 assert.equal(h.handlers.get('notes-get')().document.records.length,0);
 assert.equal(fs.existsSync(path.join(target,'documents')),false);
 await assert.rejects(save('copy',[target]),/程式資料目錄以外/);
 await assert.rejects(save('copy',[file],'Transfer','other-path'),/表格已刪除/);
 await assert.rejects(save('copy',[file],''),/標題/);
 assert.deepEqual(fs.readdirSync(target),['example.pdf']);
 const copy=await save('copy',[file]);
 assert.deepEqual(copy.document.records[0].fileLinks.map(link=>link.path),[related,path.join(target,'example (2).pdf')]);
 assert.equal(fs.readFileSync(path.join(target,'example.pdf'),'utf8'),'existing');
 assert.equal(fs.readFileSync(file,'utf8'),'source');
 const isolated=await save('copy',[file],'Second table',otherSheet);
 const isolatedRecord=isolated.document.records.find(row=>row.id===isolated.result.id);
 assert.equal(isolatedRecord.fileLinks[1].path,path.join(otherTarget,'example.pdf'));
 const first=copy.document.records[0];
 const edit=await save('copy',[file],'Edit original',otherSheet,{id:first.id,expectedVersion:first.version});
 assert.equal(edit.document.records.find(row=>row.id===first.id).fileLinks[1].path,path.join(target,'example (3).pdf'));
 confirm=1;
 const move=await save('move',[folder]);
 const record=move.document.records.find(row=>row.id===move.result.id);
 assert.deepEqual(record.fileLinks.map(link=>link.path),[related,path.join(target,'documents')]);
 assert.equal(fs.existsSync(folder),false);
 assert.equal(fs.readFileSync(path.join(target,'documents','nested.txt'),'utf8'),'inside');
 const recycled=[];
 h.shell.trashItem=async value=>recycled.push(value);
 h.dialog.showMessageBox=async()=>({response:0});
 const current=h.handlers.get('notes-get')();
 await h.handlers.get('notes-trash-references')(null,[{id:isolatedRecord.id,version:isolatedRecord.version}],false,current.revision);
 assert.deepEqual(recycled,[path.join(otherTarget,'example.pdf')]);
});

test('workspace recycles a draft image after references are removed and retains other app data',async t=>{
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aSOkAAAAASUVORK5CYII=','base64');
 const h=harness(t,{nativeImage:{createFromBuffer:()=>({isEmpty:()=>false,toPNG:()=>png})}});
 const sheetId=h.handlers.get('notes-sheet-save')(null,{name:'草稿附件',fields:[]}).result.id;
 await h.registered.get('CommandOrControl+Alt+D')();
 const window=h.windows.at(-1),event={sender:window.webContents,senderFrame:window.webContents.mainFrame};
 const draft=(name,...args)=>h.rawHandlers.get('draft-'+name)(event,...args);
 const initial=draft('new'),pictured=draft('paste',initial.id,initial.version,png),image=pictured.attachments[0].path;
 h.dialog.showMessageBox=async()=>({response:0}); // Keep the draft when sending it to the workspace.
 const {id}=await draft('send',pictured.id,pictured.version,sheetId,'');
 const internal=path.join(h.dir,'workspace.sqlite'),loose=path.join(h.dir,'draft-images','loose.txt');
 fs.writeFileSync(loose,'not a draft attachment');
 const other=h.handlers.get('notes-record-save')(null,{sheetId,title:'其他引用',notes:'',tags:[],values:{},favoriteIds:[],keepUnlinked:[],directPaths:[image,internal,loose]}).result.id;
 const current=()=>h.handlers.get('notes-get')();
 const entry=id=>({id,version:current().document.records.find(row=>row.id===id).version});
 const recycle=(ids=[id])=>h.handlers.get('notes-trash-references')(null,ids.map(entry),false,current().revision);
 const recycled=[];
 h.shell.trashItem=async file=>{recycled.push(file);fs.unlinkSync(file);};
 h.dialog.showMessageBox=async(_,options)=>{
  assert.ok(options.detail.includes('草稿仍有引用：'+image));
  return {response:1};
 };
 assert.equal((await recycle([id,other])).canceled,true);
 assert.ok(fs.existsSync(path.dirname(image)));
 draft('delete',pictured.id,pictured.version);
 h.dialog.showMessageBox=async(_,options)=>{
  assert.ok(options.detail.includes('其他紀錄仍有引用（包含工作區回收筒）：'+image));
  return {response:1};
 };
 assert.equal((await recycle()).canceled,true);
 h.dialog.showMessageBox=async(_,options)=>{
  assert.equal(options.buttons[0],'回收紀錄與檔案');
  assert.ok(options.detail.startsWith(image));
  assert.match(options.detail,/草稿附件資料夾會一併清理/);
  for(const file of [internal,loose])assert.ok(options.detail.includes('受保護的應用程式資料：'+file));
  return {response:0};
 };
 const result=await recycle([id,other]);
 assert.deepEqual(recycled,[image]);
 assert.equal(result.result.skipped,2);
 assert.equal(fs.existsSync(path.dirname(image)),false);
 assert.ok([internal,loose].every(file=>fs.existsSync(file)));
});

test('workspace retains emptied draft folders still in use, and never cleans external folders',async t=>{
 const h=harness(t),draftRoot=path.join(h.dir,'draft-images'),uuid=require('node:crypto').randomUUID;
 const store=new(require('../src/notes-store').NotesStore)(path.join(h.dir,'workspace.sqlite'));
 h.connections.push(store);
 const active=path.join(draftRoot,store.createDraft().id);
 const linked=path.join(draftRoot,uuid()),nonempty=path.join(draftRoot,uuid()),unrelated=path.join(draftRoot,uuid());
 const external=fs.mkdtempSync(path.join(os.tmpdir(),'bfs-recycle-folder-'));
 t.after(()=>fs.rmSync(external,{recursive:true,force:true}));
 for(const folder of [active,linked,nonempty,unrelated])fs.mkdirSync(folder,{recursive:true});
 const files=[active,linked,nonempty,external].map(folder=>path.join(folder,'attachment.txt'));
 for(const file of files)fs.writeFileSync(file,'attachment');
 const hidden=path.join(nonempty,'.keep');fs.writeFileSync(hidden,'keep');
 const sheetId=h.handlers.get('notes-sheet-save')(null,{name:'Folder references',fields:[]}).result.id;
 const before=h.handlers.get('notes-record-save')(null,{sheetId,title:'Attachments',notes:'',tags:[],values:{},favoriteIds:[],keepUnlinked:[],directPaths:[...files,linked]});
 const [{id,version}]=before.document.records;
 h.dialog.showMessageBox=async()=>({response:0});
 h.shell.trashItem=async file=>fs.unlinkSync(file);
 const result=await h.handlers.get('notes-trash-references')(null,[{id,version}],false,before.revision);
 assert.deepEqual(result.result.trashedPaths,files);
 for(const folder of [active,linked,nonempty,unrelated,external])assert.ok(fs.existsSync(folder),folder);
 assert.equal(fs.readFileSync(hidden,'utf8'),'keep');
});

test('desktop stickers share management across records, favorites and verified tracking results',async t=>{
 const h=trackedResults(t),handlers=h.handlers,raw=h.rawHandlers;
 const image=path.join(h.dir,'image.png'),folder=path.join(h.dir,'資料夾'),tracked=path.join(h.dir,'tracked.txt');
 fs.writeFileSync(image,'sample');fs.mkdirSync(folder);fs.writeFileSync(tracked,'tracked');
 h.setPaths([tracked]);
 const doc=handlers.get('notes-template')().document,{parentField}=require('../src/notes-model');
 const master=doc.sheets[0],detail=doc.sheets.find(sheet=>sheet.name==='紀錄'),relation=parentField(doc,detail);
 const masterField=master.fields.find(field=>field.type==='text'),itemField=detail.fields.find(field=>field.type==='date'),itemValue='2026-11-15';
 const save=handlers.get('notes-record-save');
 const masterId=save(null,{sheetId:master.id,title:'主紀錄',notes:'',values:{[masterField.id]:'客戶代號'},tags:[],favoriteIds:[],keepUnlinked:[]}).result.id;
 const recordInput={sheetId:detail.id,title:'顯示原始標題',notes:'請查 https://example.test/notes',values:{[relation.id]:[masterId],[itemField.id]:itemValue},tags:[],favoriteIds:[],keepUnlinked:[],directPaths:[image,folder]};
 const recordId=save(null,recordInput).result.id;
 const initial=handlers.get('desktop-stickers-get')();
 const table=initial.tables.find(table=>table.id===detail.id);
 assert.ok(table.masterFields.some(field=>field.id===masterField.id));
 assert.ok(table.itemFields.some(field=>field.id===itemField.id));
 assert.equal(initial.preferences.background,'#ffffff');
 const pin=(source,input)=>handlers.get('desktop-stickers-pin')(null,source,input);
 const eventFor=window=>({sender:window.webContents,senderFrame:window.webContents.mainFrame});
 const get=window=>raw.get('log-sticker-get')(eventFor(window));
 const call=action=>handlers.get('desktop-stickers-control')(null,action);
 await pin('workspace',{id:recordId});const sticker=h.windows.at(-1),event=eventFor(sticker);
 assert.equal(sticker.options.backgroundColor,'#ffffff');
 assert.equal(get(sticker).heading,'主紀錄 · 顯示原始標題');
 handlers.get('desktop-settings-set')(null,{desktopStickers:{...initial.preferences,background:'#204060',headers:{[detail.id]:{master:masterField.id,item:itemField.id}}}});
 const updated=get(sticker);
 assert.equal(updated.heading,'客戶代號 · '+itemValue);
 assert.equal(updated.background,'#204060');assert.equal(updated.foreground,'#ffffff');
 assert.deepEqual(updated.links.map(link=>link.label),['image.png','資料夾','https://example.test/notes']);
 const openLink=(index,version=updated.version,...args)=>raw.get('log-sticker-open-link')(event,index,version,...args);
 const openedUrls=[];h.shell.openExternal=async url=>openedUrls.push(url);
 await assert.rejects(openLink(0,updated.version+1),/紀錄已更新/);
 await assert.rejects(openLink(0,updated.version,'show','old location'),/連結位置已更新/);
 await openLink(0);await openLink(1);await openLink(2);await openLink(0,updated.version,'show',h.dir);
 assert.deepEqual(h.shown,[image]);assert.deepEqual(h.opened,[image,folder]);assert.deepEqual(openedUrls,['https://example.test/notes']);
 await pin('favorites',{kind:'record',id:recordId});assert.equal(h.windows.at(-1),sticker);
 const saved=handlers.get('favorites-add')(null,[image],[]);
 await pin('favorites',{kind:'favorite',id:saved.ids[0]});const favorite=h.windows.at(-1);
 await raw.get('log-sticker-visit')(eventFor(favorite));
 assert.equal(h.messages.findLast(([channel])=>channel==='studio-search-target')[1].id,saved.ids[0]);
 await raw.get('log-sticker-open-item')(eventFor(favorite));
 assert.equal(h.opened.at(-1),image);
 const snapshot=await h.refresh(),query=handlers.get('everything-tracking-list')().queries[0];
 await assert.rejects(pin('tracking',{id:query.id,token:'stale',index:0}),/追蹤結果已更新/);
 await pin('tracking',{id:query.id,token:snapshot.token,index:0});const file=h.windows.at(-1);
 await raw.get('log-sticker-visit')(eventFor(file));
 assert.equal(h.messages.findLast(([channel])=>channel==='open-app-page')[1].everything,query.id);
 await raw.get('log-sticker-open-item')(eventFor(file));assert.equal(h.opened.at(-1),tracked);
 fs.renameSync(tracked,tracked+'.old');fs.writeFileSync(tracked,'replacement');
 await assert.rejects(raw.get('log-sticker-open-item')(eventFor(file)),/追蹤位置已變更/);
 assert.equal(call('collapse').visible,3);
 assert.deepEqual([sticker,favorite,file].map(window=>get(window).collapsed),[true,true,true]);
 call('expand');assert.deepEqual([sticker,favorite,file].map(window=>get(window).collapsed),[false,false,false]);
 assert.equal(call('clear').visible,0);
 assert.ok([sticker,favorite,file].every(window=>window.isDestroyed()));
 assert.equal(handlers.get('notes-tools-get')().logPins.length,0);
 assert.equal(handlers.get('notes-tools-get')().fileStickerPins.length,0);
 assert.equal(handlers.get('favorites-list')().items.length,1);
 assert.equal(fs.existsSync(image),true);
 handlers.get('desktop-settings-set')(null,{desktopStickers:{...initial.preferences,sources:{workspace:false,tracking:false,favorites:false}}});
 await assert.rejects(pin('workspace',{id:recordId}),/已在設定停用/);
 await assert.rejects(pin('tracking',{id:query.id,token:snapshot.token,index:0}),/已在設定停用/);
 await assert.rejects(pin('favorites',{id:saved.ids[0]}),/已在設定停用/);
});

test('favorite display labels refresh pinned items and tags without changing native file identity',async t=>{
 const h=harness(t),{handlers,rawHandlers}=h;
 const file=path.join(h.dir,'physical.txt'),folder=path.join(h.dir,'physical folder');
 fs.writeFileSync(file,'original');fs.mkdirSync(folder);
 const {ids:[fileId,folderId]}=handlers.get('favorites-add')(null,[file,folder],['API']);
 const pin=input=>handlers.get('desktop-stickers-pin')(null,'favorites',input);
 const event=()=>({sender:h.windows.at(-1).webContents,senderFrame:h.windows.at(-1).webContents.mainFrame});
 await pin({kind:'favorite',id:fileId});const single=event();
 await pin({kind:'tag',scope:'favorites',tag:'API'});const tag=event();
 const get=event=>rawHandlers.get('log-sticker-get')(event),names=event=>get(event).links.map(link=>link.label);
 await handlers.get('favorites-update')(null,[fileId],{label:'Release notes'});
 await handlers.get('favorites-update')(null,[folderId],{label:'Back end'});
 assert.equal(get(single).heading,'Release notes');
 assert.deepEqual(names(single),['Release notes']);
 assert.deepEqual(new Set(names(tag)),new Set(['Release notes','Back end']));
 assert.deepEqual(handlers.get('favorites-list')().items.map(item=>[item.path,item.tags]),[[file,['API']],[folder,['API']]]);
 assert.equal(fs.readFileSync(file,'utf8'),'original');
 assert.equal(fs.statSync(folder).isDirectory(),true);
 handlers.get('desktop-settings-set')(null,{desktopStickers:{favoriteAttachmentLabel:false}});
 assert.equal(get(single).heading,'Release notes');
 assert.deepEqual(names(single),['physical.txt']);
 assert.deepEqual(new Set(names(tag)),new Set(['physical.txt','physical folder']));
 await handlers.get('favorites-update')(null,[fileId],{label:''});
 assert.equal(get(single).heading,'physical.txt');
});
test('sticker attachment menus honor action preferences and reject stale selections',async t=>{
 const h=harness(t),{handlers,rawHandlers}=h;
 const file=path.join(h.dir,'test image.png'),folder=path.join(h.dir,'Test folder');
 fs.writeFileSync(file,'image');fs.mkdirSync(folder);
 handlers.get('favorites-add')(null,[file,folder],['API']);
 await handlers.get('desktop-stickers-pin')(null,'favorites',{kind:'tag',scope:'favorites',tag:'API'});
 const sticker=h.windows.at(-1),event={sender:sticker.webContents,senderFrame:sticker.webContents.mainFrame};
 const get=()=>rawHandlers.get('log-sticker-get')(event);
 const configure=desktopStickers=>handlers.get('desktop-settings-set')(null,{desktopStickers});
 configure({favorite:{prefix:'none',title:'label'}});
 assert.equal(get().heading,'檔案／資料夾收藏 · API');
 configure({showStickerType:false,attachmentView:'icons',showAttachmentName:false,attachmentMenu:{'copy-location':false}});
 const data=get(),fileIndex=data.links.findIndex(link=>link.label==='test image.png'),link=data.links[fileIndex];
 assert.equal(data.heading,'API');
 assert.equal(data.attachmentView,'icons');assert.equal(data.showAttachmentName,false);
 const popup=(index,ref,location)=>rawHandlers.get('log-sticker-attachment-menu')(event,index,ref,location,{x:12,y:14});
 assert.throws(()=>popup(fileIndex,'stale',link.location),/附件清單已更新/);
 popup(fileIndex,link.ref,link.location);
 const {template,options}=h.popup(),action=label=>template.find(item=>item.label===label).click();
 assert.equal(options.window,sticker);
 assert.deepEqual(template.map(item=>item.label),['開啟圖片','在檔案總管定位','複製名稱','複製完整路徑',...(process.platform==='win32'?['文字辨識並複製']:[])]);
 await action('開啟圖片');await action('在檔案總管定位');
 assert.equal(h.opened.at(-1),file);assert.equal(h.shown.at(-1),file);
 await action('複製名稱');assert.equal(h.getCopied(),'test image.png');
 await action('複製完整路徑');assert.equal(h.getCopied(),file);
 const fileId=handlers.get('favorites-list')().items.find(item=>item.path===file).id;
 await handlers.get('favorites-update')(null,[fileId],{tags:[]});
 await action('複製名稱');
 assert.equal(h.getCopied(),file);
 assert.match(h.messages.findLast(([channel])=>channel==='log-sticker-error')[1],/附件清單已更新/);
 configure({attachmentMenu:{open:false,show:false,'copy-name':false,'copy-path':false,'copy-location':false}});
 assert.equal(get().attachmentMenuEnabled,false);
 const before=h.popup(),remaining=get().links[0];popup(0,remaining.ref,remaining.location);
 assert.equal(h.popup(),before);
});

test('different sticker sizes keep the same header point near the lower screen edge',async t=>{
 const h=harness(t),handlers=h.handlers,raw=h.rawHandlers;
 const file=path.join(h.dir,'source.txt');fs.writeFileSync(file,'test');
 const {ids:[id]}=handlers.get('favorites-add')(null,[file],[]);
 const size={width:460,height:310,collapsedWidth:215,collapsedHeight:44};
 assert.throws(()=>handlers.get('desktop-settings-set')(null,{desktopStickers:{size:{collapsedHeight:15}}}),/桌面便條設定無效/);
 handlers.get('desktop-settings-set')(null,{desktopStickers:{size,showGrip:false}});
 await handlers.get('desktop-stickers-pin')(null,'favorites',{id});
 const window=h.windows.at(-1),event={sender:window.webContents,senderFrame:window.webContents.mainFrame};
 const toggle=point=>raw.get('log-sticker-toggle')(event,point);
 const drag=(...args)=>raw.get('log-sticker-drag')(event,...args);
 assert.equal(window.bounds.width,460);
 assert.equal(window.bounds.height,310);
 assert.equal(toggle().showGrip,false);
 assert.equal(window.bounds.width,215);assert.equal(window.bounds.height,44);
 window.setBounds({...window.bounds,width:330});
 drag('start');drag('move',0,1000);drag('end');
 const bottom=window.bounds.y+44,point={x:window.bounds.x+80,y:window.bounds.y+22};
 const expanded=toggle(point);
 assert.equal(expanded.collapsed,false);assert.equal(expanded.headerAtBottom,true);
 assert.equal(window.bounds.width,460);assert.equal(window.bounds.height,310);
 assert.equal(window.bounds.y+window.bounds.height,bottom);
 assert.equal(toggle(point).collapsed,true);
 assert.equal(window.bounds.width,330);
 assert.equal(window.bounds.y+window.bounds.height,bottom);
 assert.equal(toggle(point).collapsed,false);
 assert.equal(window.bounds.y+window.bounds.height,bottom);
 handlers.get('desktop-settings-set')(null,{desktopStickers:{size:{...size,collapsedWidth:265}}});
 assert.equal(toggle(point).collapsed,true);
 assert.equal(window.bounds.width,265);
});

test('named tags are pinned by scope, refresh from source records and reopen their category',async t=>{
 const h=trackedResults(t),handlers=h.handlers,raw=h.rawHandlers;
 const file=path.join(h.dir,'first.png'),second=path.join(h.dir,'second.png');
 fs.writeFileSync(file,'image');fs.writeFileSync(second,'image');
 handlers.get('favorites-add')(null,[file],['專案']);
 const {id:sheetId}=handlers.get('notes-sheet-save')(null,{name:'文件',fields:[]}).result;
 const {id:recordId}=handlers.get('notes-record-save')(null,{sheetId,title:'工作區紀錄',notes:'',tags:[],values:{},favoriteIds:[],keepUnlinked:[],directPaths:[file]}).result;
 handlers.get('notes-bookmark-batch')(null,[{kind:'record',id:recordId}],'save',['專案']);
 const taggedQuery=handlers.get('everything-tracking-save')(null,{name:'圖檔規則',text:'*.png',mode:'syntax',type:'all',tags:['專案'],enabled:true});
 const pin=(scope,tag='專案',source=scope==='tracking'?'tracking':'favorites')=>handlers.get('desktop-stickers-pin')(null,source,{kind:'tag',scope,tag});
 const eventFor=window=>({sender:window.webContents,senderFrame:window.webContents.mainFrame});
 const get=window=>raw.get('log-sticker-get')(eventFor(window));
 await assert.rejects(pin('favorites','不存在'),/標籤已移除/);
 await assert.rejects(pin('tracking','專案','favorites'),/來源不符/);
 await pin('favorites');const favorite=h.windows.at(-1);
 await pin('workspace');const workspace=h.windows.at(-1);
 await pin('tracking');const tracking=h.windows.at(-1);
 await pin('favorites',' 專案 ');assert.equal(h.windows.at(-1),tracking);
 assert.equal(handlers.get('desktop-stickers-get')().counts.files,3);
 assert.deepEqual(get(favorite).links.map(link=>link.label),['first.png']);
 assert.deepEqual(get(workspace).links.map(link=>link.label),['first.png']);
 assert.equal(get(tracking).links.length,0);
 h.setPaths([file]);await handlers.get('everything-tracking-refresh')(null,taggedQuery.id);
 assert.deepEqual(get(tracking).links.map(link=>link.label),['first.png']);
 for(const window of [favorite,workspace,tracking]){
  const [link]=get(window).links;
  const open=(ref,action)=>raw.get('log-sticker-open-link')(eventFor(window),0,ref,action,link.location);
  await assert.rejects(open('stale','open'),/附件清單已更新/);
  await open(link.ref,'open');await open(link.ref,'show');
 }
 assert.deepEqual(h.opened,[file,file,file]);assert.deepEqual(h.shown,[file,file,file]);
 assert.deepEqual(get(workspace).items,['工作區紀錄']);
 assert.deepEqual(get(tracking).items,['圖檔規則']);
 handlers.get('favorites-add')(null,[second],['專案']);
 assert.deepEqual(get(favorite).fields,[]);
 assert.equal(get(favorite).links.length,2);
 for(const [scope,window] of [['favorites',favorite],['workspace',workspace],['tracking',tracking]]){
  await raw.get('log-sticker-visit')(eventFor(window));
  const args=h.messages.findLast(([channel])=>channel==='open-app-page');
  assert.equal(args[1].stickerTag.scope,scope);assert.equal(args[1].stickerTag.tag,'專案');
 }
 assert.equal(handlers.get('desktop-stickers-control')(null,'clear').visible,0);
 assert.equal(handlers.get('favorites-list')().items.length,2);
 assert.equal(handlers.get('notes-bookmarks')().length,1);
});


test('draft stickers follow edits, reopen the editor, verify attachments and unpin on deletion',async t=>{
 const h=harness(t),handlers=h.handlers,raw=h.rawHandlers;
 handlers.get('draft-open')();
 const owner=h.windows.at(-1),eventFor=window=>({sender:window.webContents,senderFrame:window.webContents.mainFrame});
 const draft=(action,...args)=>raw.get('draft-'+action)(eventFor(owner),...args);
 const created=draft('new'),saved=draft('save',created.id,created.version,{title:'我的草稿',body:'內容'});
 assert.throws(()=>handlers.get('draft-sticker-pin')(null,saved.id,saved.version,true),/不受信任/);
 await assert.rejects(draft('sticker-pin',saved.id,created.version,true),/草稿已變更/);
 const file=path.join(h.dir,'draft-image.png'),image=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR9sAAAAASUVORK5CYII=','base64');fs.writeFileSync(file,image);
 const linked=await draft('attach',saved.id,saved.version,[file]);
 assert.deepEqual(await draft('sticker-pin',linked.id,linked.version,true),[linked.id]);
 const window=h.windows.at(-1),event=eventFor(window),get=()=>raw.get('log-sticker-get')(event);
 assert.equal(get().title,'我的草稿');
 const [link]=get().links;
 const open=(ref,action)=>raw.get('log-sticker-open-link')(event,0,ref,action,link.location);
 assert.equal(link.image,true);
 assert.equal(await open(link.ref,'preview'),'data:image/png;base64,'+image.toString('base64'));
 await open(link.ref,'open');await open(link.ref,'show');
 assert.deepEqual(h.opened,[file]);assert.deepEqual(h.shown,[file]);
 const edited=draft('save',linked.id,linked.version,{title:'草稿已更新',body:'新正文'});
 await new Promise(setImmediate);
 assert.equal(get().title,'草稿已更新');assert.equal(get().draft.body,'新正文');
 await assert.rejects(open(link.ref,'open'),/附件清單已更新/);
 await assert.rejects(open(link.ref,'preview'),/附件清單已更新/);
 await raw.get('log-sticker-visit')(event);
 assert.deepEqual(h.messages.findLast(([channel])=>channel==='draft-select'),['draft-select',edited.id]);
 draft('delete',edited.id,edited.version);await new Promise(setImmediate);
 assert.equal(window.isDestroyed(),true);
 assert.deepEqual(draft('data').stickerIds,[]);assert.equal(fs.existsSync(file),true);
});


test('desktop sticker menu hides and restores existing windows and preserves native close pins',async t=>{
 const h=harness(t),H=h.handlers,raw=h.rawHandlers;
 const eventFor=window=>({sender:window.webContents,senderFrame:window.webContents.mainFrame});
 H.get('floating-show')();const floating=h.windows.at(-1);
 const filepath=path.join(h.dir,'picked.png');fs.writeFileSync(filepath,'test');
 const {ids:[id]}=H.get('favorites-add')(null,[filepath],[]);
 await H.get('desktop-stickers-pin')(null,'favorites',{id});
 const sticker=h.windows.at(-1);sticker.emit('ready-to-show');
 const control=action=>H.get('desktop-stickers-control')(null,action);
 const get=()=>H.get('desktop-stickers-get')().counts;
 const openMenu=configureQuickAction(h,'sticker-controls');
 const menu=()=>openMenu(eventFor(floating),{x:15,y:20});
 const find=label=>h.popup().template.find(item=>item.label===label);
 const choice=async label=>{const {options}=h.popup();await find(label).click();options.callback();};
 menu();assert.ok(find('隱藏全部便條').enabled);
 assert.ok(find('顯示全部便條').enabled);
 let raised=false;
 sticker.moveTop=()=>{raised=true;};
 await choice('顯示全部便條');
 assert.equal(raised,true);
 assert.equal(menu().menu,true);
 assert.ok(find('展開全部便條').enabled);assert.ok(find('收合全部便條').enabled);
 H.get('desktop-settings-set')(null,{desktopStickers:{headerBackground:'#102030',opacity:72,openClick:'single',locationClick:'double'}});
 const appearance=raw.get('log-sticker-get')(eventFor(sticker));
 assert.equal(sticker.opacity,0.72);assert.equal(appearance.headerForeground,'#ffffff');
 assert.equal(appearance.openClick,'single');assert.equal(appearance.locationClick,'double');
 raw.get('log-sticker-toggle')(eventFor(sticker));sticker.setBounds({x:120,y:80,width:335,height:36});
 await choice('隱藏全部便條');
 assert.equal(sticker.isVisible(),false);assert.equal(sticker.isDestroyed(),false);
 assert.equal(get().hidden,true);assert.equal(get().visible,0);assert.equal(get().files,1);
 const saved=new(require('../src/desktop-state').DesktopState)(path.join(h.dir,'desktop-state.json')).stickerLayout();
 assert.equal(saved.hidden,true);
 assert.deepEqual(saved.layouts['favorite:'+id].bounds,{x:120,y:80,width:335,height:36});
 menu();await choice('顯示全部便條');assert.equal(sticker.isVisible(),true);
 assert.equal(sticker.bounds.x,120);assert.equal(sticker.bounds.width,335);
 assert.equal(raw.get('log-sticker-get')(eventFor(sticker)).collapsed,true);
 control('hide');control('expand');assert.equal(sticker.isVisible(),false);
 assert.equal(raw.get('log-sticker-get')(eventFor(sticker)).collapsed,false);
 control('show');assert.equal(sticker.isVisible(),true);
 sticker.close();assert.equal(sticker.isDestroyed(),true);assert.equal(get().files,1);
 control('show');const restored=h.windows.at(-1);restored.emit('ready-to-show');
 assert.notEqual(restored,sticker);assert.equal(restored.isVisible(),true);
 raw.get('log-sticker-close')(eventFor(restored));assert.equal(get().files,0);
});

test('sticker startup modes restore saved visibility without clearing individually hidden stickers',async t=>{
 const h=harness(t),H=h.handlers,files=['hidden.txt','visible.txt'].map(name=>path.join(h.dir,name));
 for(const file of files)fs.writeFileSync(file,file);
 const {ids}=H.get('favorites-add')(null,files,[]);
 for(const id of ids){
  await H.get('desktop-stickers-pin')(null,'favorites',{id});
  h.windows.at(-1).emit('ready-to-show');
 }
 const [hidden,visible]=h.windows.slice(-2),bounds={x:90,y:105,width:311,height:211};
 hidden.setBounds(bounds);
 hidden.close();
 assert.equal(visible.isVisible(),true);
 const {DesktopState}=require('../src/desktop-state'),savedName='desktop-state.json',layoutKey='favorite:'+ids[0];
 const savedLayout=dir=>new DesktopState(path.join(dir,savedName)).stickerLayout();
 assert.equal(savedLayout(h.dir).layouts[layoutKey].hidden,true);
 H.get('desktop-stickers-control')(null,'hide');
 for(const [mode,restore,hiddenAll,expected] of [
  ['hide',true,true,[]],['visible',false,true,['visible.txt']],['show',false,true,['hidden.txt','visible.txt']],
  ['previous',true,true,[]],['previous',false,true,[]],['previous',false,false,['visible.txt']]
 ]){
  await t.test(mode+' / '+restore+' / all hidden '+hiddenAll,async t=>{
   const next=harness(t,{prepareProfile:dir=>{
    for(const file of [savedName,'favorites.json','workspace-tools.json'])fs.copyFileSync(path.join(h.dir,file),path.join(dir,file));
    const state=new DesktopState(path.join(dir,savedName));
    state.update({floatingRestorePanels:restore,desktopStickers:{...state.settings.desktopStickers,startupVisibility:mode}});
    if(!hiddenAll)state.saveStickerLayout({...state.stickerLayout(),hidden:false});
   }});
   const active=()=>next.windows.filter(w=>w.url?.endsWith('/log-sticker.html')&&!w.isDestroyed());
   const actual=()=>active().filter(w=>w.isVisible()).map(w=>w.options.title).sort();
   for(const w of active()){w.hide();w.emit('ready-to-show');}
   assert.deepEqual(actual(),expected);
   const control=action=>next.handlers.get('desktop-stickers-control')(null,action);
   assert.equal(next.handlers.get('desktop-stickers-get')().counts.files,2);
   if(mode==='visible'){
    control('expand');
    assert.deepEqual(actual(),expected);
    assert.equal(active().length,1);
    control('show');
    active().at(-1).emit('ready-to-show');
    assert.equal(actual().length,2);
    assert.equal(savedLayout(next.dir).layouts[layoutKey].hidden,undefined);
   }else{
    next.events.get('before-quit')({preventDefault(){assert.fail('quit should proceed');}});
    assert.equal(savedLayout(next.dir).hidden,hiddenAll);
    assert.equal(savedLayout(next.dir).layouts[layoutKey].hidden,true);
    assert.deepEqual(savedLayout(next.dir).layouts[layoutKey].bounds,bounds);
   }
  });
 }
});

test('closing a sticker image preview leaves other windows pinned and can open the next sticker',async t=>{
 const h=harness(t),H=h.handlers,raw=h.rawHandlers;
 const files=['preview.png','peer.txt','next.txt'].map(name=>path.join(h.dir,name));
 fs.writeFileSync(files[0],Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jkjwAAAAASUVORK5CYII=','base64'));
 for(const file of files.slice(1))fs.writeFileSync(file,'keep');
 const {ids}=H.get('favorites-add')(null,files,[]);
 H.get('desktop-settings-set')(null,{floatingOnTop:true});
 H.get('desktop-settings-set')(null,{desktopStickers:{imageOpen:'internal'}});
 H.get('floating-show')();
 const floating=h.windows.at(-1);
 const pin=async id=>{
  await H.get('desktop-stickers-pin')(null,'favorites',{id});
  const window=h.windows.at(-1);window.emit('ready-to-show');return window;
 };
 const sticker=await pin(ids[0]),peer=await pin(ids[1]);
 const count=()=>H.get('desktop-stickers-get')().counts;
 const event={sender:sticker.webContents,senderFrame:sticker.webContents.mainFrame};
 const {links:[link]}=raw.get('log-sticker-get')(event);
 const bounds={...sticker.bounds};
 const open=(action,ref=link.ref)=>raw.get('log-sticker-open-link')(event,0,ref,action,link.location);
 await assert.rejects(open('enlarge','invalid'),/附件清單已更新/);
 assert.equal(h.windows.at(-1),peer);
 await open('enlarge');
 const viewer=h.windows.at(-1);
 assert.equal(viewer.options.parent,sticker);
 assert.match(viewer.url,/document-preview-cache\/[^/]+\/preview.html$/);
 assert.deepEqual(h.opened,[]);
 assert.equal(count().files,2);
 // Windows can disturb native topmost state during a window transition.
 for(const window of [floating,sticker,peer])window.onTop=false;
 viewer.close();
 await new Promise(setImmediate);
 for(const window of [floating,sticker,peer]){
  assert.equal(window.isDestroyed(),false);
  assert.equal(window.isVisible(),true);
  assert.equal(window.onTop,true);
 }
 assert.deepEqual(sticker.bounds,bounds);
 assert.equal(count().files,2);
 const next=await pin(ids[2]);
 assert.equal(next.onTop,true);
 assert.equal(count().files,3);
 await open('open');
 assert.deepEqual(h.opened,[files[0]]);
});

test('logs keep pin when closed and isolated layout updates preserve other tools',async t=>{
 const h=harness(t),H=h.handlers,raw=h.rawHandlers,settings=()=>H.get('desktop-settings-get')();
 H.get('desktop-settings-set')(null,{floatingOnTop:false});
 const {document}=H.get('notes-template')(),sheetId=document.sheets[0].id;
 const eventFor=window=>({sender:window.webContents,senderFrame:window.webContents.mainFrame});
 const open=()=>{H.get('tool-view-open')(null,{kind:'logs',sheetId});return h.windows.at(-1);};
 let logs=open(),data=raw.get('tool-overlay-get')(eventFor(logs));
 raw.get('tool-overlay-log-window')(eventFor(logs),data.logContext,true);
 assert.equal(logs.onTop,true);assert.equal(settings().floatingLogsPinned,true);
 logs.close();logs=open();data=raw.get('tool-overlay-get')(eventFor(logs));
 assert.equal(data.pinnedWindow,true);assert.equal(logs.options.alwaysOnTop,true);
 await H.get('desktop-tool-layout-patch')(null,'drafts',{placement:'pinned',pinned:true,visible:true});
 H.get('desktop-tool-layout-patch')(null,'files',{opacity:80});
 assert.equal(settings().floatingToolLayout.drafts.pinned,true);
 assert.equal(settings().floatingToolLayout.files.opacity,80);
 const draft=h.windows.at(-1),calls=[];
 draft.setAlwaysOnTop=(...args)=>calls.push(args);
 draft.isAlwaysOnTop=()=>true;
 draft.moveTop=()=>assert.fail('Peer recovery must not raise healthy windows explicitly');
 logs.close();await new Promise(setImmediate);
 assert.deepEqual(calls,[[true,process.platform==='win32'?'pop-up-menu':'floating']]);
});


test('sticker header menu opens and copies the source, hides one pin and can restore it while other stickers stay visible',async t=>{
 const h=harness(t),H=h.handlers,raw=h.rawHandlers;
 const event=window=>({sender:window.webContents,senderFrame:window.webContents.mainFrame});
 const paths=['brief.md','other.txt'].map(name=>path.join(h.dir,name));
 for(const file of paths)fs.writeFileSync(file,'keep');
 const {ids:[id,otherId]}=H.get('favorites-add')(null,paths,[]);
 for(const favoriteId of [id,otherId]){
  await H.get('desktop-stickers-pin')(null,'favorites',{id:favoriteId});
  h.windows.at(-1).emit('ready-to-show');
 }
 const [sticker,other]=h.windows.slice(-2),handler=raw.get('log-sticker-menu');
 assert.throws(()=>handler(event(h.windows[0]),{x:20,y:10}),/不受信任/);
 let current=sticker;
 const popup=()=>{handler(event(current),{x:20,y:10});return h.popup();};
 const pick=async label=>{
  const active=h.popup(),item=active.template.find(entry=>entry.label===label);
  assert.ok(item,label);await item.click();active.options.callback();
 };
 assert.equal(popup().options.window,sticker);assert.equal(h.popup().options.x,20);
 await pick('在程式內開啟原項目');
 assert.equal(h.messages.findLast(([channel])=>channel==='studio-search-target')[1].id,id);
 popup();await pick('複製內文標題');assert.equal(h.getCopied(),'brief.md');
 popup();await pick('收合這張便條');
 assert.equal(raw.get('log-sticker-get')(event(sticker)).collapsed,true);
 assert.equal(raw.get('log-sticker-get')(event(other)).collapsed,false);
 sticker.setBounds({x:115,y:90,width:330,height:36});
 const before=popup(),stale=before.template.find(item=>item.label==='取消釘選這張便條');
 await pick('暫時隱藏這張便條');await stale.click();
 assert.equal(sticker.isDestroyed(),true);assert.equal(other.isVisible(),true);
 const counts=()=>H.get('desktop-stickers-get')().counts;
 assert.equal(counts().files,2);assert.equal(counts().visible,1);
 H.get('floating-show')();
 configureQuickAction(h,'sticker-controls')(event(h.windows.at(-1)),{x:20,y:10});
 assert.ok(h.popup().template.some(item=>item.label==='隱藏全部便條'));
 await pick('顯示全部便條');
 current=h.windows.at(-1);current.emit('ready-to-show');
 assert.equal(current.bounds.x,115);assert.equal(current.bounds.width,330);
 assert.equal(raw.get('log-sticker-get')(event(current)).collapsed,true);
 popup();await pick('展開這張便條');
 assert.equal(raw.get('log-sticker-get')(event(current)).collapsed,false);
 popup();await pick('取消釘選這張便條');
 assert.equal(counts().files,1);assert.equal(other.isVisible(),true);
 assert.equal(fs.readFileSync(paths[0],'utf8'),'keep');
});


test('only the current draft sticker can edit its source body and stale versions cannot overwrite it',async t=>{
 const h=harness(t),H=h.handlers,raw=h.rawHandlers;
 const eventFor=window=>({sender:window.webContents,senderFrame:window.webContents.mainFrame});
 H.get('draft-open')();const editor=h.windows.at(-1),draft=(method,...args)=>raw.get('draft-'+method)(eventFor(editor),...args);
 const created=draft('new'),longBody='記錄'.repeat(7000),saved=draft('save',created.id,created.version,{title:'保留標題',body:longBody});
 const file=path.join(h.dir,'attachment.png');fs.writeFileSync(file,'keep');
 const linked=await draft('attach',saved.id,saved.version,[file]);
 draft('sticker-pin',linked.id,linked.version,true);
 const sticker=h.windows.at(-1),event=eventFor(sticker);
 const read=raw.get('log-sticker-draft-read'),save=raw.get('log-sticker-draft-save');
 assert.throws(()=>read(eventFor(editor)),/不受信任/);
 assert.equal(read(event).body,longBody);
 assert.equal(raw.get('log-sticker-get')(event).draft.body,longBody);
 assert.throws(()=>save(event,linked.version,'invalid\0body'),/格式無效/);
 assert.equal(save(event,linked.version,'從便條儲存').draft.body,'從便條儲存');
 const result=draft('read',linked.id);
 assert.equal(result.version,linked.version+1);
 assert.equal(result.title,linked.title);
 assert.deepEqual(result.attachments,linked.attachments);
 assert.throws(()=>save(event,linked.version,'過期文字'),/草稿已變更/);
 assert.equal(read(event).body,'從便條儲存');
 assert.equal(h.messages.findLast(([channel])=>channel==='draft-sticker-body-saved')[1].body,'從便條儲存');
 const {ids:[id]}=H.get('favorites-add')(null,[file],[]);
 await H.get('desktop-stickers-pin')(null,'favorites',{id});
 const favoriteEvent=eventFor(h.windows.at(-1));
 assert.throws(()=>read(favoriteEvent),/只有草稿/);
 assert.throws(()=>save(favoriteEvent,result.version,'禁止編輯'),/只有草稿/);
});

test('an immediate draft unpin waits for its own renderer and rejects repins or newer saved versions',async t=>{
 const h=harness(t),raw=h.rawHandlers;
 const eventFor=w=>({sender:w.webContents,senderFrame:w.webContents.mainFrame});
 h.handlers.get('draft-open')();
 const owner=eventFor(h.windows.at(-1)),draft=raw.get('draft-new')(owner);
 const pin=on=>raw.get('draft-sticker-pin')(owner,draft.id,draft.version,on);
 await pin(true);
 const sticker=eventFor(h.windows.at(-1));
 const queued=pin(false);
 assert.throws(()=>raw.get('log-sticker-ready')(owner),/不受信任/);
 await pin(true);
 await assert.rejects(queued,/狀態已變更/);
 const stale=pin(false);
 raw.get('draft-save')(owner,draft.id,draft.version,{title:'newer',body:'keep'});
 raw.get('log-sticker-ready')(sticker);
 await assert.rejects(stale,/草稿已變更/);
 assert.ok(!h.messages.some(([channel])=>channel==='log-sticker-request-unpin'));
 assert.equal(raw.get('draft-read')(owner,draft.id).body,'keep');
 assert.ok(h.handlers.get('floating-tool-data')(null,'drafts').rows.find(d=>d.id===draft.id).sticker);
});

test('compact draft stickers link files and folders and paste PNG into the original draft',async t=>{
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aSOkAAAAASUVORK5CYII=','base64');
 const h=harness(t,{nativeImage:{createFromBuffer:()=>({isEmpty:()=>false,toPNG:()=>png})}}),H=h.handlers,raw=h.rawHandlers;
 const eventFor=window=>({sender:window.webContents,senderFrame:window.webContents.mainFrame});
 H.get('desktop-settings-set')(null,{draftDropMode:'move',desktopStickers:{size:{width:120,height:100,collapsedWidth:120,collapsedHeight:24}}});
 H.get('draft-open')();const editor=h.windows.at(-1);
 const draft=raw.get('draft-new')(eventFor(editor));
 raw.get('draft-sticker-pin')(eventFor(editor),draft.id,draft.version,true);
 const sticker=h.windows.at(-1),event=eventFor(sticker);
 assert.equal(sticker.bounds.width,120);assert.equal(sticker.bounds.height,100);
 raw.get('log-sticker-toggle')(event);
 assert.equal(sticker.bounds.width,120);assert.equal(sticker.bounds.height,24);
 const folder=path.join(h.dir,'Folder'),file=path.join(h.dir,'report.txt');
 fs.mkdirSync(folder);fs.writeFileSync(file,'retain');
 const attach=raw.get('log-sticker-draft-attach'),paste=raw.get('log-sticker-draft-paste');
 await assert.rejects(attach(event,draft.version,[file]),/先展開/);
 raw.get('log-sticker-toggle')(event);
 await assert.rejects(attach(event,draft.version-1,[file]),/草稿已變更/);
 const linked=await attach(event,draft.version,[file,folder]);
 assert.deepEqual(linked.links.map(link=>link.type),['file','folder']);
 const saved=await paste(event,linked.draft.version,png);
 assert.equal(saved.links.length,3);assert.equal(saved.links.at(-1).image,true);
 const updated=raw.get('draft-read')(eventFor(editor),draft.id);
 assert.deepEqual(updated.attachments.slice(0,2),[{path:file,type:'file'},{path:folder,type:'folder'}]);
 assert.equal(fs.readFileSync(file,'utf8'),'retain');assert.ok(fs.existsSync(folder));
 assert.ok(fs.existsSync(updated.attachments[2].path));
 assert.deepEqual(h.messages.findLast(([channel])=>channel==='draft-sticker-body-saved')[1].attachments,updated.attachments);
});

test('snippet use persists after copy and insertion and does not alter its category',async t=>{
 const h=harness(t),H=h.handlers;
 const save=H.get('productivity-save'),copy=H.get('productivity-snippet-copy');
 const item=save(null,'snippets',{name:'Common reply',category:'Original',body:'Hello'}).snippets[0];
 const get=()=>H.get('productivity-get')().data;
 assert.equal(get().snippetUsage,undefined);
 await copy(null,item.id,'');
 H.get('productivity-snippet-used')(null,item.id);
 H.get('productivity-snippet-used')(null,'missing-snippet');
 assert.equal(get().snippetUsage[item.id].count,2);
 assert.equal(get().snippets[0].category,'Original');
 const {ProductivityStore}=require('../src/productivity-store');
 assert.equal(new ProductivityStore(path.join(h.dir,'productivity.json')).get().snippetUsage[item.id].count,2);
 H.get('productivity-remove')(null,'snippets',item.id);
 assert.equal(get().snippetUsage,undefined);
});

test('system tray manages every sticker without opening the main or floating window', async t => {
 const trays=[];
 class Tray {
  constructor(){trays.push(this);}
  setToolTip(){}
  setContextMenu(menu){this.menu=menu;}
  on(){}
  destroy(){this.destroyed=true;}
 }
 const h=harness(t,{Tray,nativeImage:{createFromDataURL:()=>({isEmpty:()=>false})}});
 const H=h.handlers,main=h.windows[0],tray=trays[0];
 const commands=()=>tray.menu.template.find(item=>item.label==='桌面便條').submenu;
 const button=label=>commands().find(item=>item.label===label);
 assert.equal(button('取消全部釘選').enabled,false);
 H.get('desktop-settings-set')(null,{trayAlwaysVisible:false});
 assert.equal(tray.destroyed,true);
 H.get('desktop-settings-set')(null,{trayAlwaysVisible:true});
 const active=trays.at(-1);
 const item=label=>active.menu.template.find(row=>row.label==='桌面便條').submenu.find(row=>row.label===label);
 const source=path.join(h.dir,'reference.txt');fs.writeFileSync(source,'keep');
 const {ids:[id]}=H.get('favorites-add')(null,[source],[]);
 await H.get('desktop-stickers-pin')(null,'favorites',{id});
 const sticker=h.windows.at(-1);sticker.emit('ready-to-show');main.hide();
 const event={sender:sticker.webContents,senderFrame:sticker.webContents.mainFrame};
 const collapsed=()=>h.rawHandlers.get('log-sticker-get')(event).collapsed;
 await item('收合全部便條').click();assert.equal(collapsed(),true);
 sticker.setBounds({x:75,y:90,width:260,height:36});
 await item('隱藏全部便條').click();assert.equal(sticker.isVisible(),false);
 await item('展開全部便條').click();assert.equal(collapsed(),false);assert.equal(sticker.isVisible(),false);
 await item('收合全部便條').click();assert.equal(collapsed(),true);
 await item('顯示全部便條').click();assert.equal(sticker.isVisible(),true);
 assert.equal(sticker.bounds.x,75);assert.equal(sticker.bounds.y,90);
 h.dialog.showMessageBox=async options=>{assert.equal(options.cancelId,0);return {response:0};};
 await item('取消全部釘選').click();assert.equal(sticker.isDestroyed(),false);
 h.dialog.showMessageBox=async()=>({response:1});
 await item('取消全部釘選').click();assert.equal(sticker.isDestroyed(),true);
 assert.equal(item('取消全部釘選').enabled,false);
 assert.equal(main.isVisible(),false);assert.equal(h.windows.length,2);
 assert.equal(H.get('favorites-list')().items[0].id,id);
 assert.equal(fs.readFileSync(source,'utf8'),'keep');
});

test('the compact tool collects a dropped file and folder with its configured tag', t => {
 const h=harness(t),H=h.handlers,template=path.join(h.dir,'tag.txt'),file=path.join(h.dir,'item.txt'),folder=path.join(h.dir,'folder');
 fs.writeFileSync(template,'tag');fs.writeFileSync(file,'keep');fs.mkdirSync(folder);
 H.get('favorites-add')(null,[template],['Work']);
 H.get('desktop-settings-set')(null,{floatingDropTag:'Work'});
 H.get('floating-show')();
 const strip=h.windows[1],event={sender:strip.webContents,senderFrame:strip.webContents.mainFrame};
 assert.equal(h.rawHandlers.get('floating-drop')(event,[file,folder]).added,2);
 assert.equal(strip.bounds.height,40);
 for(const source of [file,folder])assert.deepEqual(H.get('favorites-list')().items.find(item=>item.path===source).tags,['Work']);
 assert.equal(fs.readFileSync(file,'utf8'),'keep');
 assert.equal(fs.statSync(folder).isDirectory(),true);
});

test('legacy inline shortcut choices launch standalone windows and retain their configured names', t => {
 const h=harness(t),H=h.handlers;
 const actions=['open-snippets','open-planning'].map(type=>({id:require('node:crypto').randomUUID(),type,label:type,display:'overlay'}));
 H.get('desktop-settings-set')(null,{floatingQuickActions:actions,floatingCollapsed:false});
 H.get('floating-show')();
 const strip=h.windows[1],event={sender:strip.webContents,senderFrame:strip.webContents.mainFrame};
 for(const [index,action] of actions.entries()){
  assert.equal(h.rawHandlers.get('floating-quick-action')(event,action.id).popup,true);
  const overlay=h.windows.at(-1);
  const owner={sender:overlay.webContents,senderFrame:overlay.webContents.mainFrame};
  if(index===0)assert.equal(h.rawHandlers.get('snippet-picker-get')(owner).copyOnly,true);
  else assert.equal(h.rawHandlers.get('tool-overlay-get')(owner).config.kind,'planning');
  assert.equal(strip.bounds.height,40);
 }
 assert.deepEqual(Array.from(H.get('desktop-settings-get')().floatingQuickActions,item=>item.label),actions.map(item=>item.label));
 for(const name of ['floating-panel-open','floating-panel-action','floating-collapse'])assert.equal(h.rawHandlers.has(name),false);
});

test('the floating context menu shows toolbar controls and keeps custom actions on their buttons', async t => {
 const h=harness(t),H=h.handlers,raw=h.rawHandlers;
 H.get('floating-show')();
 const main=h.windows[0],strip=h.windows[1],event={sender:strip.webContents,senderFrame:strip.webContents.mainFrame};
 const menu=()=>raw.get('floating-header-menu')(event,{x:40,y:20});
 const labels=()=>Array.from(h.popup().template).flatMap(item=>item.label?[item.label]:[]);
 const choose=async label=>{
  const {template,options}=h.popup();
  await template.find(item=>item.label===label).click();
  options.callback();
 };
 assert.equal(menu().menu,true);
 assert.equal(h.popup().options.x,40);
 assert.equal(h.popup().options.y,20);
 const controls=labels();
 assert.deepEqual(controls,['保持置頂','靠近頂端時自動收合','專注模式','顯示專注模式按鈕','顯示快捷按鈕','開啟主視窗','浮動工具設定…','隱藏浮動工具']);

 const action={id:require('node:crypto').randomUUID(),type:'open-floating-tool',label:'剪貼簿',tool:'clipboard'};
 H.get('desktop-settings-set')(null,{floatingQuickActions:[action]});
 menu();
 assert.deepEqual(labels(),controls);
 assert.equal(h.popup().template.find(item=>item.label==='保持置頂').checked,true);
 await choose('保持置頂');
 assert.equal(H.get('desktop-settings-get')().floatingOnTop,false);

 menu();await choose('專注模式');
 assert.equal(H.get('desktop-settings-get')().focusMode,true);
 menu();await choose('顯示專注模式按鈕');
 assert.equal(H.get('desktop-settings-get')().floatingShowFocusButton,false);
 assert.equal(H.get('desktop-settings-get')().focusMode,true);
 menu();await choose('顯示快捷按鈕');
 assert.equal(H.get('desktop-settings-get')().floatingShowQuickActions,false);
 menu();assert.deepEqual(labels(),controls);
 await choose('顯示快捷按鈕');

 main.hide();
 menu();await choose('浮動工具設定…');
 assert.equal(main.isVisible(),true);
 assert.equal(h.messages.at(-1)[0],'open-app-page');
 assert.equal(h.messages.at(-1)[1].settingsTab,'floating');
 main.hide();
 menu();await choose('開啟主視窗');
 assert.equal(main.isVisible(),true);
 raw.get('floating-quick-action')(event,action.id);
 assert.match(h.windows.at(-1).url,/floating-tool-panel.html$/);
 menu();await choose('隱藏浮動工具');
 assert.equal(strip.isVisible(),false);
});

test('desktop stickers apply saved opacity on blur and stay opaque while focused during settings changes', async t => {
 const h=harness(t),H=h.handlers;
 const files=['first.txt','second.txt'].map(name=>path.join(h.dir,name));
 for(const file of files)fs.writeFileSync(file,'keep');
 const {ids}=H.get('favorites-add')(null,files,[]);
 H.get('desktop-settings-set')(null,{desktopStickers:{opacity:65}});
 for(const id of ids){
  await H.get('desktop-stickers-pin')(null,'favorites',{id});
  h.windows.at(-1).emit('ready-to-show');
 }
 const [first,second]=h.windows.slice(-2);
 assert.equal(first.opacity,0.65);
 assert.equal(second.opacity,0.65);
 let focused=true;
 first.isFocused=()=>focused;
 first.emit('focus');
 const settle=()=>new Promise(resolve=>setTimeout(resolve,120));
 await settle();
 assert.equal(first.opacity,1);
 assert.equal(second.opacity,0.65);

 H.get('desktop-settings-set')(null,{desktopStickers:{opacity:50}});
 assert.equal(first.opacity,1);
 assert.equal(second.opacity,0.5);
 focused=false;
 first.emit('blur');
 assert.equal(first.opacity,1);
 focused=true;
 first.emit('focus');
 await settle();
 assert.equal(first.opacity,1);
 focused=false;
 first.emit('blur');
 await settle();
 assert.equal(first.opacity,0.5);
 focused=true;
 first.emit('focus');
 await settle();
 assert.equal(first.opacity,1);
});

test('paste picker stays above a draft sticker during attachment launch recovery without taking browser focus',async t=>{
 const timers=new Set(),order=[];
 const target={handle:'123',pid:456,at:Date.now(),workerEpoch:'browser'};
 const h=harness(t,{
  setTimeoutFn:(callback,ms)=>{const timer={callback,ms};timers.add(timer);return timer;},
  clearTimeoutFn:timer=>timers.delete(timer),
  './snippet-paste':{warm(){},close(){},capture:async()=>target}
 }),H=h.handlers,raw=h.rawHandlers;
 const eventFor=window=>({sender:window.webContents,senderFrame:window.webContents.mainFrame});
 const key='CommandOrControl+Alt+Shift+E',id=require('node:crypto').randomUUID();
 H.get('desktop-settings-set')(null,{floatingQuickActions:[{id,type:'open-snippets',label:'Paste picker',display:'menu',snippetAction:'paste',shortcut:'Ctrl+Alt+Shift+E'}]});
 H.get('draft-open')();
 const editor=eventFor(h.windows.at(-1)),draft=raw.get('draft-new')(editor);
 const file=path.join(h.dir,'attachment.txt');fs.writeFileSync(file,'draft attachment');
 const linked=await raw.get('draft-attach')(editor,draft.id,draft.version,[file]);
 raw.get('draft-sticker-pin')(editor,linked.id,linked.version,true);
 const sticker=h.windows.at(-1);
 const track=(window,label)=>{
  window.moveTop=()=>order.push(label);
  window.isAlwaysOnTop=()=>window.onTop;
  window.focus=()=>assert.fail('External paste must keep the browser focused');
 };
 track(sticker,'sticker');
 sticker.emit('ready-to-show');
 const [link]=raw.get('log-sticker-get')(eventFor(sticker)).links;
 await raw.get('log-sticker-open-link')(eventFor(sticker),0,link.ref,'open',link.location);
 assert.deepEqual(h.opened,[file]);
 await h.registered.get(key)();
 const picker=h.windows.at(-1);
 track(picker,'picker');
 assert.equal(picker.options.focusable,false);
 const ready=()=>raw.get('snippet-picker-ready')(eventFor(picker));
 const codes=()=>H.get('diagnostics-status')(null,true).recent.map(row=>row.code);
 assert.ok(!codes().includes('shown'));
 ready();
 assert.equal(picker.inactiveShown,true);
 assert.equal(order.at(-1),'picker');
 for(const ms of [250,1000]){
  const timer=[...timers].find(entry=>entry.ms===ms);
  assert.ok(timer);
  timers.delete(timer);
  timer.callback();
  await new Promise(setImmediate);
  assert.deepEqual(order.slice(-2),['sticker','picker']);
  assert.equal(raw.get('snippet-picker-get')(eventFor(picker)).copyOnly,false);
 }
 assert.ok(codes().includes('shown'));
 assert.ok(codes().includes('raised-after-pin-recovery'));
 assert.equal(picker.isDestroyed(),false);
});

test('opening a sticker thumbnail externally and locating a folder restore the native stacking order without reclaiming focus',async t=>{
 const timers=new Set();
 const h=harness(t,{
  setTimeoutFn:(callback,ms)=>{const timer={callback,ms};timers.add(timer);return timer;},
  clearTimeoutFn:timer=>timers.delete(timer)
 }),H=h.handlers,raw=h.rawHandlers;
 async function fireTimer(ms){
  const due=[...timers].filter(timer=>timer.ms===ms);
  assert.equal(due.length,1);
  timers.delete(due[0]);due[0].callback();
  await new Promise(setImmediate);
 }
 const [image,folder,next]=['picture.png','folder','next.txt'].map(name=>path.join(h.dir,name));
 fs.writeFileSync(image,'image');fs.mkdirSync(folder);fs.writeFileSync(next,'next');
 const {ids}=H.get('favorites-add')(null,[image,folder,next],[]);
 H.get('desktop-settings-set')(null,{floatingOpacity:55,desktopStickers:{opacity:65}});
 H.get('floating-show')();
 const strip=h.windows.at(-1);
 const pin=async index=>{
  await H.get('desktop-stickers-pin')(null,'favorites',{id:ids[index]});
  const window=h.windows.at(-1);window.emit('ready-to-show');return window;
 };
 const imageSticker=await pin(0),folderSticker=await pin(1);
 H.get('desktop-tool-layout-patch')(null,'files',{placement:'pinned',pinned:true,topmost:true,visible:true});
 const panel=h.windows.at(-1);panel.emit('ready-to-show');
 H.get('desktop-tool-layout-patch')(null,'planning',{placement:'pinned',pinned:true,topmost:false,visible:true});
 const normal=h.windows.at(-1);normal.emit('ready-to-show');
 const windows=[strip,imageSticker,folderSticker,panel];
 for(const window of [...windows,normal]){
  window.isAlwaysOnTop=()=>window.onTop;
  window.focus=()=>assert.fail('External file actions must leave focus with the destination');
  window.moveTop=()=>{window.front=true;};
 }
 const displace=()=>{
  for(const window of [...windows,normal]){window.front=false;window.emit('blur');}
 };
 let imageFocused=true,finishLaunch,launched;
 imageSticker.isFocused=()=>imageFocused;
 const launchStarted=new Promise(resolve=>{launched=resolve;});
 h.shell.openPath=filepath=>{
  h.opened.push(filepath);imageFocused=false;displace();
  return new Promise(resolve=>{finishLaunch=resolve;launched();});
 };
 h.shell.showItemInFolder=filepath=>{h.shown.push(filepath);displace();};
 const act=(window,action,...args)=>raw.get('log-sticker-'+action)({sender:window.webContents,senderFrame:window.webContents.mainFrame},...args);
 imageSticker.emit('focus');
 await new Promise(resolve=>setTimeout(resolve,120));
 assert.equal(imageSticker.opacity,1);
 const {imageOpen,links:[thumbnail]}=act(imageSticker,'get');
 assert.equal(imageOpen,'external');
 assert.equal(thumbnail.image,true);
 const opening=act(imageSticker,'open-link',0,thumbnail.ref,'enlarge',thumbnail.location);
 await launchStarted;
 await new Promise(resolve=>setTimeout(resolve,120));
 assert.equal(imageSticker.opacity,1);
 assert.ok(windows.every(window=>!window.front));
 finishLaunch('');
 await opening;
 await fireTimer(250);
 assert.equal(imageSticker.opacity,0.65);
 assert.deepEqual(h.opened,[image]);
 assert.equal(h.windows.at(-1),normal);
 assert.ok(windows.every(window=>window.onTop===true&&window.front&&window.isVisible()&&!window.isDestroyed()));
 assert.equal(normal.front,false);
 displace();
 await fireTimer(1000);
 assert.ok(windows.every(window=>window.front));
 strip.hide();
 panel.isMinimized=()=>true;
 await act(folderSticker,'locate');
 await fireTimer(250);
 await fireTimer(1000);
 assert.deepEqual(h.shown,[folder]);
 assert.equal(strip.isVisible(),false);
 assert.equal(strip.front,false);
 assert.equal(panel.front,false);
 assert.equal(normal.front,false);
 assert.ok([imageSticker,folderSticker].every(window=>window.onTop===true&&window.front&&window.isVisible()&&!window.isDestroyed()));
 assert.equal(H.get('desktop-settings-get')().floatingToolLayout.files.pinned,true);
 assert.equal(H.get('desktop-stickers-get')().counts.files,2);
 assert.equal((await pin(2)).onTop,true);
 assert.equal(H.get('desktop-stickers-get')().counts.files,3);
});

test('hiding the Tags button retains its global shortcut and clearing the key unregisters it', async t => {
 const h=harness(t,{'./shortcut-menu-trigger':{ShortcutMenuTrigger:class {
  run(task){return task();}
 }}});
 const H=h.handlers,id=require('node:crypto').randomUUID(),key='Alt+F9';
 const file=path.join(h.dir,'catalog.txt');fs.writeFileSync(file,'keep');
 H.get('favorites-add')(null,[file],['Work']);
 const action={id,label:'Tags',type:'open-tag-menu',tag:'work',shortcut:key};
 const save=patch=>H.get('desktop-settings-set')(null,{floatingQuickActions:[{...action,...patch}]});
 save({});
 const invoke=h.registered.get(key);
 assert.equal(typeof invoke,'function');
 save({enabled:false});
 assert.equal(H.get('desktop-settings-get')().floatingQuickActions[0].enabled,false);
 assert.equal(h.registered.get(key),invoke);
 await invoke();
 assert.ok(h.popup().template.some(item=>item.toolTip===file));
 save({enabled:false,shortcut:''});
 assert.equal(h.registered.has(key),false);
});

test('a legacy hidden binding leaves the previously active shortcut in control when keys conflict', async t => {
 const state=require('../src/desktop-state'),uuid=require('node:crypto').randomUUID,key='Alt+F9';
 const h=harness(t,{'./desktop-state':{...state,DesktopState:class extends state.DesktopState{
  constructor(filename){
   super(filename);
   this.update({floatingQuickActions:[
    {id:uuid(),type:'open-page',page:'settings',label:'Hidden',enabled:false,shortcut:key},
    {id:uuid(),type:'open-page',page:'home',label:'Previously active',shortcut:key},
    {id:uuid(),type:'open-page',page:'settings',label:'Reserved',enabled:false,shortcut:'Ctrl+C'}
   ]});
  }
 }}});
 await h.registered.get(key)();
 assert.ok(h.messages.some(([name,page])=>name==='open-app-page'&&page==='home'));
 assert.equal(h.registered.has('CommandOrControl+C'),false);
 const {shortcutWarning}=h.handlers.get('desktop-settings-get')();
 assert.match(shortcutWarning,/Hidden快捷鍵與本程式的其他快捷鍵相同/);
 assert.match(shortcutWarning,/Reserved快捷鍵與本程式的其他快捷鍵相同/);
});

test('workset operations are retired while the current profile retains archived worksets and pins',async t=>{
 const h=harness(t),id=require('node:crypto').randomUUID(),store=new(require('../src/productivity-store').ProductivityStore)(path.join(h.dir,'productivity.json'));
 const item={id,name:'Archived',favoriteIds:[],recordIds:[],paths:[path.join(h.dir,'old.txt')]};
 store.replace({version:1,rules:[],worksets:[item],snippets:[]});
 assert.equal(h.handlers.has('productivity-workset-open'),false);
 assert.equal(h.rawHandlers.has('log-sticker-workset-open'),false);
 assert.throws(()=>h.handlers.get('productivity-save')(null,'worksets',item),/停用/);
 assert.throws(()=>h.handlers.get('productivity-remove')(null,'worksets',id),/停用/);
 await assert.rejects(h.handlers.get('desktop-stickers-pin')(null,'worksets',{kind:'workset',id,pinned:true}),/停用/);
 assert.deepEqual(new store.constructor(store.filename).get().worksets,[item]);
});

test('prompt rules bind native dialog selections to the owning window and reload edited Markdown',async t=>{
 const h=harness(t),filename=path.join(h.dir,'DEVELOPMENT_RULES.md');
 fs.writeFileSync(filename,'# 規範\n第一版');
 h.dialog.showOpenDialog=async(_,options)=>{assert.deepEqual(options.properties,['openFile','multiSelections']);return {filePaths:[filename]};};
 const choose=h.handlers.get('prompt-builder-choose-rules'),reload=h.handlers.get('prompt-builder-reload-rules');
 const rows=await choose(null,'frontend',[]);
 assert.equal(rows.length,1);
 assert.equal(rows[0].name,'DEVELOPMENT_RULES.md');
 assert.equal(rows[0].scope,'frontend');
 assert.equal(rows[0].text,'# 規範\n第一版');
 assert.equal('filename' in rows[0],false);
 await assert.rejects(choose(null,'unknown',[]),/適用範圍/);
 assert.throws(()=>reload(null,[filename]),/選取已失效/);
 fs.writeFileSync(filename,'# 規範\n第二版');
 assert.equal(reload(null,[rows[0].id])[0].text,'# 規範\n第二版');
 fs.writeFileSync(filename,Buffer.from([0xff]));
 assert.throws(()=>reload(null,[rows[0].id]),/UTF-8/);
});

test('tracked Windows batch reports mixed outcomes without a second recycle attempt',async t=>{
 let called=0;
 const h=trackedResults(t,verify=>{
  const targets=verify();called++;
  return targets.map(file=>{if(file===files[1])return 'locked';fs.unlinkSync(file);return null;});
 });
 const files=['ok.txt','busy.txt'].map(name=>path.join(h.dir,name));
 for(const file of files)fs.writeFileSync(file,'unchanged');
 h.setPaths(files);const snapshot=await h.refresh();
 await h.action(snapshot.token,[0,1],'favorite');
 h.dialog.showMessageBox=async()=>({response:0});
 h.shell.trashItem=()=>assert.fail('no single-item retry');
 const result=await h.action(snapshot.token,[0,1],'trash');
 assert.equal(called,1);assert.equal(result.trashed,1);assert.equal(result.failures.length,1);
 assert.deepEqual(h.handlers.get('favorites-list')().items.map(item=>item.path),[files[1]]);
 assert.equal(fs.readFileSync(files[1],'utf8'),'unchanged');
});

test('UX107–UX109 overflow only exposes hidden commands and revalidates them before dispatch',async t=>{
 const h=harness(t),H=h.handlers,raw=h.rawHandlers;
 H.get('floating-show')();
 const bar=h.windows.at(-1),event={sender:bar.webContents,senderFrame:bar.webContents.mainFrame};
 const settings=H.get('desktop-settings-get')();
 const visible=['focus',settings.floatingQuickActions[0].id];
 assert.equal(raw.get('floating-header-menu')(event,{x:5,y:5,visible}).menu,true);
 const {template,options}=h.popup(),labels=template.map(item=>item.label);
 assert.ok(!labels.includes('專注模式')&&!labels.includes('文字片段'));
 for(const label of ['草稿筆記','快速選擇草稿','收藏檔案','暫存剪貼簿','快捷新增'])assert.equal(labels.filter(v=>v===label).length,1);
 await template.find(item=>item.label==='全部工具…').click();
 options.callback();
 const all=h.messages.findLast(([name])=>name==='open-app-page')[1].floatingDirectory;
 assert.ok(all.some(row=>row.id===visible[1]));
 assert.throws(()=>raw.get('floating-directory-run')(event,'files'),/不受信任/);
 assert.throws(()=>H.get('floating-directory-run')(null,'unknown'),/設定已變更/);
 H.get('desktop-settings-set')(null,{floatingQuickActions:[]});
 assert.throws(()=>H.get('floating-directory-run')(null,visible[1]),/設定已變更/);
 assert.throws(()=>raw.get('studio-resize-window')(event,400,300),/不受信任/);
});

test('UX47–UX53, UX87–UX90 draft version, conflict copy, pin ownership and source are preserved',async t=>{
 const h=harness(t),H=h.handlers,raw=h.rawHandlers;
 const eventFor=w=>({sender:w.webContents,senderFrame:w.webContents.mainFrame});
 H.get('draft-open')();
 const editor=eventFor(h.windows.at(-1)),draft=(op,...args)=>raw.get('draft-'+op)(editor,...args);
 const created=draft('new'),original=draft('save',created.id,created.version,{title:'合約',body:'原稿'});
 const list=()=>H.get('floating-tool-data')(null,'drafts').rows;
 const pin=(version,pinned)=>H.get('floating-tool-action')(null,'drafts','sticker',{id:original.id,version,pinned});
 await assert.rejects(pin(created.version,true),/草稿已變更/);
 await pin(original.version,true);
 assert.equal(list()[0].sticker,true);
 const sticker=eventFor(h.windows.at(-1));
 const copy=raw.get('log-sticker-draft-copy');
 assert.throws(()=>copy(editor,1,'x'),/不受信任/);
 assert.throws(()=>copy(sticker,original.version,'x'),/版本無效/);
 const next=draft('save',original.id,original.version,{title:original.title,body:'另一個視窗'});
 assert.throws(()=>copy(sticker,original.version,'\0'),/格式無效/);
 assert.equal(list().length,1);
 assert.equal(copy(sticker,original.version,'保留修改').body,next.body);
 const saved=list().find(row=>row.id!==original.id);
 assert.equal(saved.summary,'保留修改');
 assert.equal(saved.sticker,false);
 const unpin=pin(next.version,false);
 assert.ok(!h.messages.some(([channel])=>channel==='log-sticker-request-unpin'));
 raw.get('log-sticker-ready')(sticker);
 await unpin;
 assert.ok(h.messages.some(([channel])=>channel==='log-sticker-request-unpin'));
 assert.equal(list().find(row=>row.id===original.id).sticker,true);
 raw.get('log-sticker-close')(sticker);
 assert.equal(list().find(row=>row.id===original.id).sticker,false);
 assert.equal(draft('read',original.id).body,next.body);
 assert.equal(list().length,2);
});

test('UX55–UX61 a clipboard item must still exist before an editable snippet is opened',async t=>{
 const h=harness(t),act=(action,id)=>h.handlers.get('floating-tool-action')(null,'clipboard',action,id);
 h.clipboard.readText=()=> '手動擷取';
 const [item]=await act('capture');
 await assert.rejects(act('snippet','not-an-id'),/已移除/);
 assert.equal((await act('snippet',item.id)).opened,true);
 assert.equal(h.handlers.get('productivity-get')().data.snippets.length,0);
 await act('clear');
 await assert.rejects(act('snippet',item.id),/已移除/);
});

test('rich sticky IPC saves approved fields, rejects foreign images and copies conflicting edits with independent PNGs',async t=>{
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aSOkAAAAASUVORK5CYII=','base64');
 const h=harness(t,{nativeImage:{createFromBuffer:()=>({isEmpty:()=>false,toPNG:()=>png})}}),raw=h.rawHandlers;
 const eventFor=w=>({sender:w.webContents,senderFrame:w.webContents.mainFrame});
 h.handlers.get('draft-open')();
 const editor=eventFor(h.windows.at(-1)),draft=(cmd,...args)=>raw.get('draft-'+cmd)(editor,...args);
 const d=draft('new'),original=draft('save',d.id,d.version,{title:'Test',body:'Testing'});
 draft('sticker-pin',d.id,original.version,true);
 const window=h.windows.at(-1),event=eventFor(window);
 const note=(cmd,...args)=>raw.get('log-sticker-'+cmd)(event,...args);
 window.emit('ready-to-show');
 assert.equal(window.options.show,false);assert.ok(!window.inactiveShown);
 note('ready');assert.equal(window.inactiveShown,true);
 const a=await note('draft-paste',original.version,png,{row:0,at:1});
 assert.deepEqual(a.draft.content.refs,[{offset:1,index:0}]);
 const detail={rich:true,marks:[{s:'esting',from:41,block:'task',done:true}],refs:[{offset:1,index:0,width:50}],
  attachments:[],tags:['untrusted'],title:'bad',boards:[{}]};
 assert.throws(()=>note('draft-save',a.draft.version,'Testing',{...detail,refs:[{index:5,offset:1}]}),/引用/);
 assert.throws(()=>note('draft-save',a.draft.version,'Testing',{...detail,marks:[{s:'T',from:0,spans:[{tag:'img',children:[],style:{}}]}]}),/格式|圖層/);
 const b=note('draft-save',a.draft.version,'Testing',detail);
 const stored=draft('read',d.id);
 assert.deepEqual(stored.layout.tags,[]);assert.equal(stored.title,'Test');
 assert.equal(stored.attachments.length,1);assert.equal(stored.layout.refs[0].width,50);
 assert.equal(stored.layout.marks[0].done,true);
 assert.throws(()=>note('draft-save',a.draft.version,'Testing',detail),/草稿已變更/);
 assert.throws(()=>note('draft-copy',a.draft.version,'Testing',{...detail,keys:['replaced']}),/移除/);
 note('draft-copy',a.draft.version,'Testing',{...detail,keys:[b.links[0].imageKey]});
 const second=h.handlers.get('floating-tool-data')(null,'drafts').rows.find(x=>x.id!==d.id);
 const copy=draft('read',second.id);
 assert.notEqual(copy.attachments[0].path,stored.attachments[0].path);
 assert.deepEqual(copy.layout.refs,stored.layout.refs);assert.deepEqual(copy.layout.marks,stored.layout.marks);
 assert.equal(draft('read',d.id).version,stored.version);
});

test('sticker paths are resolved from stored text, cancelled before file access and refused after a revision or unpin',async t=>{
 const h=harness(t),raw=h.rawHandlers,eventFor=w=>({sender:w.webContents,senderFrame:w.webContents.mainFrame});
 h.handlers.get('draft-open')();
 const editor=eventFor(h.windows.at(-1)),draft=(op,...args)=>raw.get('draft-'+op)(editor,...args);
 const first=draft('new'),body='C:\\My Files\\sample.txt',d=draft('save',first.id,first.version,{title:'Links',body});
 draft('sticker-pin',d.id,d.version,true);
 const sticker=eventFor(h.windows.at(-1)),action=raw.get('log-sticker-draft-path');
 let count=0;
 h.dialog.showMessageBox=async(_,options)=>{count++;assert.equal(options.cancelId,0);assert.equal(options.defaultId,0);assert.equal(options.detail,body);return {response:0};};
 assert.throws(()=>action(editor,d.version,0,'copy'),/不受信任/);
 await assert.rejects(action(sticker,d.version,'0','open'),/無效/);
 await assert.rejects(action(sticker,d.version,0,'run'),/無效/);
 await action(sticker,d.version,0,'open');
 assert.equal(count,1);
 await action(sticker,d.version,0,'copy');
 assert.equal(h.getCopied(),body);
 const next=draft('save',d.id,d.version,{title:'Links',body:body+'2'});
 await assert.rejects(action(sticker,d.version,0,'open'),/草稿已變更/);
 raw.get('log-sticker-close')(sticker);
 assert.throws(()=>action(sticker,next.version,0,'copy'),/不受信任|取消釘選/);
 assert.equal(count,1);
});

test('sticker display commands revalidate the owner and stored revision without modifying draft text',async t=>{
 const h=harness(t),raw=h.rawHandlers,eventFor=w=>({sender:w.webContents,senderFrame:w.webContents.mainFrame});
 h.handlers.get('draft-open')();
 const owner=eventFor(h.windows.at(-1)),draft=(op,...args)=>raw.get('draft-'+op)(owner,...args);
 const url='https://example.org/project/123?q=one&b=two';
 const a=draft('new'),d=draft('save',a.id,a.version,{title:'Test',body:url});
 draft('sticker-pin',d.id,d.version,true);
 const event=eventFor(h.windows.at(-1)),set=raw.get('log-sticker-draft-display'),get=()=>raw.get('log-sticker-get')(event);
 assert.throws(()=>set(owner,d.version,'url',0,'x'),/不受信任/);
 assert.throws(()=>set(event,d.version,'url',1,'x'),/無效/);
 assert.throws(()=>set(event,d.version,'compact',0,'true'),/無效/);
 assert.throws(()=>set(event,d.version,'bogus',0,'x'),/無效/);
 assert.throws(()=>set(event,d.version,'url',0,'a\nb'),/顯示名稱/);
 assert.equal(set(event,d.version,'compact',0,true).display.compact,true);
 assert.equal(set(event,d.version,'url',0,'待辦').display.styles[0].label,'待辦');
 assert.equal(get().draft.body,url);
 assert.equal(draft('read',a.id).version,d.version);
 raw.get('log-sticker-draft-link')(event,d.version,0,'copy');
 assert.equal(h.getCopied(),url);
 const next=await draft('save',a.id,d.version,{body:url+'2',title:'Test'});
 assert.throws(()=>set(event,d.version,'url',0,'wrong row'),/草稿已變更/);
 assert.deepEqual(get().display.styles,[]);
 raw.get('log-sticker-close')(event);
 assert.throws(()=>set(event,next.version,'compact',0,false),/不受信任|取消釘選/);
});

test('sticker snapshot mode still permits full link copy but blocks all launches before location checks',async t=>{
 const h=harness(t),raw=h.rawHandlers,owner=w=>({sender:w.webContents,senderFrame:w.webContents.mainFrame});
 h.handlers.get('draft-open')();
 const editor=owner(h.windows.at(-1)),draft=(kind,...args)=>raw.get('draft-'+kind)(editor,...args);
 const a=draft('new'),url='https://example.org/?test=1',location='\\\\test-host\\shared docs\\one.txt';
 const d=draft('save',a.id,a.version,{title:'Links',body:url+'\n'+location});
 draft('sticker-pin',d.id,d.version,true);
 const event=owner(h.windows.at(-1)),invoke=(kind,action)=>raw.get('log-sticker-draft-'+kind)(event,d.version,0,action);
 const old=process.env.BFS_SNAPSHOT_ONLY;
 try{
  process.env.BFS_SNAPSHOT_ONLY='1';
  let confirmations=0;
  h.dialog.showMessageBox=async()=>{confirmations++;return {response:0};};
  assert.throws(()=>invoke('link','open'),/隔離預覽/);
  await assert.rejects(invoke('path','open'),/隔離預覽/);
  await assert.rejects(invoke('path','show'),/隔離預覽/);
  assert.equal(confirmations,0);
  invoke('link','copy');assert.equal(h.getCopied(),url);
  await invoke('path','copy');assert.equal(h.getCopied(),location);
 }finally{
  if(old===undefined)delete process.env.BFS_SNAPSHOT_ONLY;else process.env.BFS_SNAPSHOT_ONLY=old;
 }
});

test('search, workspace and Everything IPC return asynchronous clipboard failures',async t=>{
 const h=harness(t),sheet=h.handlers.get('notes-template')().document.sheets[0];
 const row=h.handlers.get('notes-record-save')(null,{sheetId:sheet.id,title:'Receipt',notes:'item',tags:[],values:{},favoriteIds:[],keepUnlinked:[]}).document.records[0];
 const query=h.handlers.get('everything-tracking-save')(null,{name:'Invoices',text:'invoice',type:'file',mode:'syntax',tags:[],enabled:true});
 h.clipboard.writeText=async()=>{throw Error('clipboard busy');};
 for(const [channel,value] of [['studio-search-copy','path'],['notes-copy',{kind:'table',ids:[row.id],sheetId:sheet.id}],['everything-copy-query',query.id],['everything-copy-expression',query]]){
  await assert.rejects(h.handlers.get(channel)(null,value),/clipboard busy/,channel);
 }
});
