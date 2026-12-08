'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {DesktopShell}=require('../src/desktop-shell');
const desktop=require('../src/desktop-state');
const shortcuts=require('../src/global-shortcuts');
const quickActions=require('../src/quick-actions-model');
const model=require('../src/prompt-builder-model');

test('Git delivery adds branch and draft PR links in both languages, and may be combined with ZIP',()=>{
 const state={...model.defaultState(),objective:'Adjust the app',gitUrl:'https://git.example.com/team/studio.git',deliverables:['zip','git','summary']};
 const english=model.generate(state);
 assert.match(english,/## Deliverables\n- Provide a downloadable ZIP/);
 assert.match(english,/open a draft pull request, and provide links to the branch and pull request/);
 assert.match(english,/- Git repository: https:\/\/git\.example\.com\/team\/studio\.git/);
 const chinese=model.generate({...state,language:'zh',format:'compact'});
 assert.match(chinese,/交付內容:\n- 提供只包含新增及修改檔案/);
 assert.match(chinese,/建立草稿 PR，並提供分支及 PR 連結/);
 assert.match(chinese,/Git 儲存庫：https:\/\/git\.example\.com\/team\/studio\.git/);
 assert.doesNotMatch(model.generate({...state,deliverables:['zip']}),/git\.example|pull request/);
 assert.doesNotMatch(model.generate({...state,gitUrl:''}),/Git repository/);
});

test('invalid Git URLs cannot become delivery links',()=>{
 const state={...model.defaultState(),deliverables:['git']};
 for(const gitUrl of ['javascript:alert(1)','git@server:studio.git','https:example.com','https://user:password@example.com','https://example.com\nNew task']){
  const input={...state,gitUrl};
  assert.equal(model.gitUrl(input),null);
  assert.ok(!model.generate(input).includes(gitUrl));
 }
});

test('HTML v1 backups and presets keep custom requirements, with Git retained in saved templates',()=>{
 const legacy={
  schema:'development-prompt-builder',version:1,state:{objective:'Original',language:'zh',context:'Electron',req:'Request',extra:'Extra'},
  library:[{id:'first',name:'Original template',state:{objective:'From backup',deliverables:['zip','unknown','summary']}}],
  preferences:{theme:'dark',autosave:true}
 };
 const original=model.readBackup(legacy);
 assert.equal(original.state.gitUrl,'');
 assert.deepEqual(original.library[0].state.deliverables,['zip','summary']);
 assert.deepEqual(original.preferences,legacy.preferences);
 const preset=model.applyPreset(original.state,'bug');
 assert.equal(preset.req,'Request');
 assert.equal(preset.context,'Electron');
 assert.notEqual(model.changeLanguage(preset,'en').objective,preset.objective);
 assert.equal(model.changeLanguage({...preset,objective:'Keep my own words'},'en').objective,'Keep my own words');
 const state={...preset,gitUrl:'https://example.com/repo',deliverables:['git']};
 const restored=model.readBackup(model.backup(state,[{...original.library[0],state}],original.preferences));
 assert.deepEqual(restored.state,state);
 assert.deepEqual(restored.library[0].state,state);
 assert.throws(()=>model.readBackup({...legacy,version:2}),/不支援/);
});

test('the prompt shortcut is opt-in, shares validation and honors Focus Mode',()=>{
 assert.equal(desktop.normalize({}).promptBuilderShortcut,'');
 const chord='CommandOrControl+Alt+P',callbacks=new Map();
 const settings=desktop.normalize({promptBuilderShortcut:'Ctrl+Alt+P'});
 assert.equal(settings.promptBuilderShortcut,chord);
 assert.throws(()=>shortcuts.validatePair({...settings,promptBuilderShortcut:settings.draftShortcut}),/草稿筆記|開發提示詞產生器/);
 let opened=0;
 const shell=new DesktopShell({globalShortcut:{
  unregisterAll:()=>callbacks.clear(),
  register:(key,callback)=>{callbacks.set(key,callback);return true;}
 },showPromptBuilder:()=>opened++});
 assert.equal(shell.registerShortcuts(settings),'');
 callbacks.get(chord)();
 assert.equal(opened,1);
 shell.registerShortcuts({...settings,focusMode:true});
 assert.ok(!callbacks.has(chord));
 shell.registerShortcuts(desktop.normalize({...settings,focusMode:true,focusShortcutIds:['promptBuilderShortcut']}));
 assert.ok(callbacks.has(chord));
 const supplied={id:'df44812c-357a-43f2-ab5c-0f7d13e8e4e6',type:'open-prompt-builder',label:'產生提示詞',enabled:true};
 assert.deepEqual(quickActions.normalize([supplied],true),[supplied]);
});

test('the native panel is reused and only the two trusted frames can share builder data',async t=>{
 const {EventEmitter}=require('node:events'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
 const {pathToFileURL}=require('node:url');
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'prompt-builder-test-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 let owner,copied='',selected=path.join(root,'prompt.md'),route;
 const broadcasts=[];
 class Window extends EventEmitter{
  constructor(options){
   super();
   assert.equal(options.webPreferences.sandbox,true);
   assert.equal(options.webPreferences.nodeIntegration,false);
   this.webContents=new EventEmitter();
   this.webContents.send=(channel,value)=>broadcasts.push({channel,value,window:this});
   this.bounds=options;
   owner=this;
  }
  loadFile(filename){this.url=pathToFileURL(filename).href;return Promise.resolve();}
  show(){this.visible=true;}
  focus(){this.focused=true;}
  isMinimized(){return false;}
  isVisible(){return this.visible;}
  isDestroyed(){return this.destroyed;}
  isFocused(){return this.focused;}
  getNormalBounds(){return {x:10,y:10,width:this.bounds.width,height:this.bounds.height};}
  isMaximized(){return false;}
  setMinimumSize(){}
  setBounds(value){this.bounds=value;}
  close(){this.emit('close');this.destroy();}
  destroy(){this.destroyed=true;this.emit('closed');}
 }
 const main={isDestroyed:()=>false,webContents:{send:(channel,value)=>broadcasts.push({channel,value,window:main})}};
 const mainFrame={sender:main.webContents,senderFrame:{url:pathToFileURL(require.resolve('../src/index.html')).href}};
 const desktopState=new desktop.DesktopState(path.join(root,'desktop.json'));
 desktopState.update({promptBuilderWindowWidth:730,promptBuilderWindowHeight:560});
 const bindings=new Map(),bind=(name,callback)=>bindings.set(name,callback);
 const prompt=require('../src/prompt-builder').register({handle:bind,ipcMain:{handle:bind},BrowserWindow:Window,
  screen:{getAllDisplays:()=>[{workArea:{x:0,y:0,width:1250,height:900}}]},secureWindow:()=>{},settings:()=>desktopState.settings,
  desktop:desktopState,mainWindow:()=>main,showPage:target=>{route=target;},filename:path.join(root,'prompt-builder.json'),
  clipboard:{writeText:text=>copied=text,readText:()=>copied},log:(_,__,task)=>task(),onError:error=>{throw error;},
  dialog:{showSaveDialog:async()=>({filePath:selected}),showOpenDialog:async()=>({filePaths:[selected]})}
 });
 bindings.get('prompt-builder-open')();
 const first=owner;
 first.emit('ready-to-show');
 prompt.open();
 assert.equal(owner,first);
 const frame={sender:owner.webContents,senderFrame:{url:owner.url}};
 const invoke=(action,...args)=>bindings.get('prompt-builder-'+action)(frame,...args);
 assert.equal(invoke('data').theme,'dark');
 assert.equal(first.bounds.width,730);
 invoke('page','page');
 assert.equal(route,'prompt-builder');
 invoke('update',{type:'draft',value:{objective:'調整提示詞視窗'},id:'popup'});
 bindings.get('prompt-builder-update')(mainFrame,{type:'draft',value:{req:'驗證快捷面板'},id:'main'});
 assert.equal(invoke('data').draft.req,'驗證快捷面板');
 assert.equal(bindings.get('prompt-builder-data')(mainFrame).draft.objective,'調整提示詞視窗');
 assert.equal(broadcasts.filter(item=>item.channel==='prompt-builder-changed').length,4);
 assert.throws(()=>bindings.get('prompt-builder-copy')({...frame,senderFrame:{url:'file:///index.html'}},'wrong frame'),/不受信任/);
 assert.equal(copied,'');
 invoke('copy','測試內容');
 assert.equal(invoke('read-clipboard'),'測試內容');
 await assert.rejects(invoke('export','exe','bad'),/格式無效/);
 await invoke('export','md','## 交付內容');
 assert.equal(fs.readFileSync(selected,'utf8'),'## 交付內容');
 selected=path.join(root,'prompt.txt');
 await assert.rejects(invoke('export','md','another file'),/副檔名/);
 assert.equal(fs.existsSync(selected),false);
 selected=path.join(root,'backup.json');
 fs.writeFileSync(selected,JSON.stringify(model.backup(model.defaultState(),[],{})));
 assert.equal(model.readBackup(JSON.parse(await invoke('import'))).state.gitUrl,'');
 first.bounds={width:810,height:700};
 prompt.close();
 assert.throws(()=>invoke('read-clipboard'),/不受信任/);
 prompt.open();
 assert.notEqual(owner,first);
 assert.equal(owner.bounds.width,810);
 bindings.get('prompt-builder-reset-size')();
 assert.equal(owner.bounds.width,730);
 prompt.close();
});

test('the development checklist keeps the requested wording and leaves custom text and Git delivery intact',()=>{
 const state=model.addDevelopmentChecklist({...model.defaultState(),objective:'Improve the panel',req:'Keep focus',deliverables:['git']});
 const prompt=model.generate(state);
 for(const phrase of [
  'Before making any changes, review the latest source code and understand the existing implementation.',
  'Identify the root cause and affected components.',
  'Follow the existing architecture, coding conventions, and naming standards.',
  'Prioritize security, performance, reliability, maintainability, and user experience.',
  'Preserve unrelated functionality and avoid unnecessary changes or over-engineering.',
  'Verify the implementation against all requirements and perform available regression tests.',
  'Clearly disclose assumptions, limitations, incomplete implementations, and any tests that could not be executed.',
  'Provide a downloadable ZIP containing only new and modified files, preserving their original directory structure. Include a summary of changes and list any files that must be deleted separately.'
 ])assert.ok(prompt.includes(phrase),phrase);
 assert.equal(state.req,'Keep focus');
 assert.deepEqual(state.deliverables,['git','zip']);
 assert.deepEqual(model.addDevelopmentChecklist(state),state);
 assert.ok(model.generate(model.applyPreset({...state,language:'zh'},'development')).includes('找出根本原因及受影響的元件。'));
});

test('builder drafts are shared for the session and persisted only when enabled, with one-time legacy templates migration',t=>{
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'prompt-store-test-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const file=path.join(root,'prompt-builder.json'),{create}=require('../src/prompt-builder-store');
 const store=create(file,()=>{});
 store.apply({type:'draft',value:{objective:'Only in memory'}});
 store.flush();
 assert.equal(fs.existsSync(file),false);
 store.apply({type:'preferences',value:{autosave:true}});
 store.apply({type:'draft',value:{req:'Durable'}});
 store.flush();
 const restored=create(file,()=>{});
 assert.equal(restored.get().draft.req,'Durable');
 const legacy=model.backup({...model.defaultState(),objective:'Old draft'},[
  {id:'legacy-template',name:'Old template',state:model.defaultState()}
 ],{autosave:true});
 restored.apply({type:'legacy',value:legacy});
 assert.equal(restored.get().draft.objective,'Only in memory');
 assert.equal(restored.get().library[0].name,'Old template');
 assert.equal(restored.apply({type:'legacy',value:legacy}),null);
 restored.apply({type:'preferences',value:{autosave:false}});
 assert.equal(restored.get().draft.objective,'Only in memory');
 const reloaded=create(file,()=>{}).get();
 assert.equal(reloaded.draft.objective,'');
 assert.equal(reloaded.library[0].id,'legacy-template');
 assert.equal(reloaded.legacyImported,true);
});

test('builder group layout is saved per view without enabling draft persistence or blocking legacy migration',t=>{
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'prompt-groups-test-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const file=path.join(root,'prompt-builder.json'),{create}=require('../src/prompt-builder-store');
 const changes=[],store=create(file,change=>changes.push(change));
 const set=(target,mode,key,open)=>target.apply({type:'view-group',value:{mode,key,open}});
 assert.equal(model.isGroupOpen(store.get().viewGroups,'full','setup'),true);
 assert.equal(model.isGroupOpen(store.get().viewGroups,'quick','setup'),false);
 assert.equal(set(store,'quick','setup',false),null);
 assert.equal(fs.existsSync(file),false);
 set(store,'full','setup',false);
 set(store,'full','validation',true);
 set(store,'quick','context',true);
 set(store,'quick','templates',false);
 assert.equal(changes.length,4);
 assert.equal(store.get().preferences.autosave,false);
 assert.throws(()=>set(store,'popup','setup',true),/分組設定無效/);
 assert.throws(()=>set(store,'full','menu',true),/分組設定無效/);
 assert.throws(()=>set(store,'full','setup','false'),/分組設定無效/);

 const reopened=create(file,()=>{});
 assert.deepEqual(reopened.get().viewGroups,{full:{setup:false,validation:true},quick:{context:true,templates:false}});
 assert.equal(model.isGroupOpen(reopened.get().viewGroups,'quick','validation'),false);
 const old=model.backup({...model.defaultState(),objective:'舊版草稿'},[],{autosave:true});
 reopened.apply({type:'legacy',value:old});
 assert.equal(reopened.get().draft.objective,'舊版草稿');
 assert.equal(create(file,()=>{}).get().draft.objective,'舊版草稿');
 reopened.apply({type:'import',value:model.backup(model.defaultState(),[],{autosave:false})});
 assert.deepEqual(create(file,()=>{}).get().viewGroups,reopened.get().viewGroups);
});

test('a persisted disclosure preference does not save a volatile draft',t=>{
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'prompt-volatile-test-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const file=path.join(root,'prompt-builder.json'),{create}=require('../src/prompt-builder-store');
 const store=create(file,()=>{});
 store.apply({type:'draft',value:{objective:'Keep in memory'}});
 store.apply({type:'view-group',value:{mode:'full',key:'context',open:true}});
 assert.equal(store.get().draft.objective,'Keep in memory');
 const restored=create(file,()=>{}).get();
 assert.equal(restored.draft.objective,'');
 assert.equal(restored.viewGroups.full.context,true);
});
