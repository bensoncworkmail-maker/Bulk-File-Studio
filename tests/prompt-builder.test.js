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
  loadURL(url){this.url=url;this.webContents.mainFrame={url:this.url};return Promise.resolve();}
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
 main.webContents.mainFrame={url:pathToFileURL(require.resolve('../src/index.html')).href};
 const mainFrame={sender:main.webContents,senderFrame:main.webContents.mainFrame};
 const desktopState=new desktop.DesktopState(path.join(root,'desktop.json'));
 desktopState.update({promptBuilderWindowWidth:730,promptBuilderWindowHeight:560});
 const bindings=new Map(),bind=(name,callback)=>bindings.set(name,callback);
 const prompt=require('../src/prompt-builder').register({handle:bind,ipcMain:{handle:bind},BrowserWindow:Window,
  screen:{getAllDisplays:()=>[{workArea:{x:0,y:0,width:1250,height:900}}]},secureWindow:()=>{},settings:()=>desktopState.settings,
  desktop:desktopState,mainWindow:()=>main,showPage:target=>{route=target;},filename:path.join(root,'prompt-builder.json'),
  clipboard:{writeText:async text=>copied=text,readText:async()=>copied},log:(_,__,task)=>task(),onError:error=>{throw error;},
  dialog:{showSaveDialog:async()=>({filePath:selected}),showOpenDialog:async()=>({filePaths:[selected]})}
 });
 bindings.get('prompt-builder-open')();
 const first=owner;
 first.emit('ready-to-show');
 prompt.open();
 assert.equal(owner,first);
 const frame={sender:owner.webContents,senderFrame:owner.webContents.mainFrame};
 const invoke=(action,...args)=>bindings.get('prompt-builder-'+action)(frame,...args);
 assert.ok(!first.visible);
 assert.throws(()=>bindings.get('prompt-builder-prepared')(mainFrame),/不受信任/);
 assert.throws(()=>bindings.get('prompt-builder-pick-snippet')(mainFrame),/不受信任/);
 invoke('prepared');
 assert.ok(first.visible&&first.focused);
 assert.equal(invoke('data').theme,'dark');
 assert.equal(first.bounds.width,730);
 invoke('page','page');
 assert.equal(route,'prompt-builder');
 invoke('update',{type:'draft',value:{objective:'調整提示詞視窗'},id:'popup'});
 bindings.get('prompt-builder-update')(mainFrame,{type:'draft',value:{req:'驗證快捷面板'},id:'main'});
 assert.equal(invoke('data').draft.req,'驗證快捷面板');
 assert.equal(bindings.get('prompt-builder-data')(mainFrame).draft.objective,'調整提示詞視窗');
 assert.equal(broadcasts.filter(item=>item.channel==='prompt-builder-changed').length,4);
 const remember={type:'remember-git-url',value:'https://example.com/team/repo.git'};
 const update=bindings.get('prompt-builder-update');
 assert.throws(()=>update({...frame,senderFrame:{url:'file:///index.html'}},remember),/不受信任/);
 update(mainFrame,remember);
 assert.equal(invoke('data').rememberedGitUrl,remember.value);
 invoke('update',{...remember,value:null});
 assert.deepEqual(broadcasts.slice(-4).map(({value,window})=>[value.rememberedGitUrl,window===main]),[
  [remember.value,true],[remember.value,false],[null,true],[null,false]
 ]);
 assert.throws(()=>bindings.get('prompt-builder-copy')({...frame,senderFrame:{url:'file:///index.html'}},'wrong frame'),/不受信任/);
 assert.equal(copied,'');
 await invoke('copy','測試內容');
 assert.equal(await invoke('read-clipboard'),'測試內容');
 await assert.rejects(invoke('export','exe','bad'),/格式無效/);
 await invoke('export','md','## 交付內容');
 const markdown=selected;
 selected=path.join(root,'prompt.html');
 await invoke('export','html','任務 </pre><script>example()</script> & 內容');
 const html=fs.readFileSync(selected,'utf8');
 assert.match(html,/default-src 'none'/);
 assert.ok(html.includes('&lt;/pre&gt;&lt;script&gt;example()&lt;/script&gt; &amp;'));
 assert.doesNotMatch(html,/<script>/);
 selected=markdown;
 assert.equal(fs.readFileSync(selected,'utf8'),'## 交付內容');
 selected=path.join(root,'prompt.txt');
 await assert.rejects(invoke('export','md','another file'),/副檔名/);
 assert.equal(fs.existsSync(selected),false);
 selected=path.join(root,'backup.json');
 fs.writeFileSync(selected,JSON.stringify(model.backup(model.defaultState(),[],{})));
 assert.equal(model.readBackup(JSON.parse(await invoke('import'))).state.gitUrl,'');
 const close=bindings.get('prompt-builder-close');
 assert.throws(()=>close(mainFrame),/不受信任/);
 assert.throws(()=>close({...frame,senderFrame:null}),/不受信任/);
 assert.equal(first.isDestroyed(),undefined);
 first.bounds={width:810,height:700};
 invoke('update',{type:'preferences',value:{autosave:true}});
 invoke('update',{type:'draft',value:{req:'在關閉前輸入的需求'}});
 invoke('close');
 assert.equal(first.isDestroyed(),true);
 assert.equal(JSON.parse(fs.readFileSync(path.join(root,'prompt-builder.json'),'utf8')).state.req,'在關閉前輸入的需求');
 assert.throws(()=>invoke('read-clipboard'),/不受信任/);
 prompt.open();
 assert.notEqual(owner,first);
 assert.throws(()=>close(frame),/不受信任/);
 assert.equal(owner.isDestroyed(),undefined);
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

test('task preset selection, language and format survive a restart without saving task text',t=>{
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'prompt-setup-test-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const file=path.join(root,'prompt-builder.json'),{create}=require('../src/prompt-builder-store');
 const store=create(file,()=>{});
 const draft=value=>store.apply({type:'draft',value});
 draft({objective:'Private objective',req:'Private requirement',context:'Current context'});
 draft({presetChoice:'review',language:'zh',format:'compact'});
 const disk=fs.readFileSync(file,'utf8');
 assert.doesNotMatch(disk,/Private objective|Private requirement|Current context/);
 const saved=create(file,()=>{}).get().draft;
 assert.equal(saved.preset,'custom');
 assert.equal(saved.presetChoice,'review');
 assert.equal(saved.language,'zh');
 assert.equal(saved.format,'compact');
 assert.equal(saved.objective,'');
 assert.equal(saved.req,'');
 assert.equal(store.get().draft.objective,'Private objective');
 assert.equal(draft({preset:'review'}).draft.presetChoice,null);
 assert.equal(create(file,()=>{}).get().draft.preset,'review');
 assert.equal(create(file,()=>{}).get().draft.presetChoice,null);
 store.apply({type:'preferences',value:{autosave:true}});
 draft({presetChoice:'bug'});
 assert.equal(create(file,()=>{}).get().draft.req,'Private requirement');
 store.apply({type:'preferences',value:{autosave:false}});
 assert.equal(create(file,()=>{}).get().draft.presetChoice,'bug');
 assert.equal(create(file,()=>{}).get().draft.req,'');
});

test('settings-only templates omit task text and do not replace the active task',t=>{
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'prompt-templates-test-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const file=path.join(root,'prompt-builder.json'),{create}=require('../src/prompt-builder-store');
 const store=create(file,()=>{});
 const save=(name,includeTask,replaceId=null)=>store.apply({type:'save-template',value:{name,includeTask,replaceId}});
 assert.throws(()=>save('含任務文字',true),/填寫任務目標/);
 assert.equal(save('只有設定',false).library[0].includeTask,false);
 store.apply({type:'draft',value:{objective:'Task A',req:'Request A',context:'Electron',language:'zh',presetChoice:'bug'}});
 const settings=save('平日設定',false).library[0];
 assert.equal(settings.state.objective,'');
 assert.equal(settings.state.req,'');
 assert.equal(settings.state.context,'Electron');
 assert.equal(settings.state.presetChoice,'bug');
 assert.equal(settings.state.language,'zh');
 const current={...model.defaultState(),objective:'Task B',req:'Request B'};
 assert.deepEqual(model.applyTemplate(current,settings),{...settings.state,objective:'Task B',req:'Request B'});
 const full=save('含任務文字',true).library[0];
 assert.equal(model.applyTemplate(current,full).objective,'Task A');
 assert.equal(model.applyTemplate(current,full).req,'Request A');
 assert.throws(()=>save('平日設定',true),/範本已變更/);
 assert.throws(()=>save('平日設定',true,full.id),/範本已變更/);
 assert.throws(()=>store.apply({type:'save-template',value:{name:settings.name,includeTask:false,replaceId:settings.id,replaceDate:'stale'}}),/另一個視窗/);
 assert.equal(save('平日設定',false,settings.id).library[0].id,settings.id);
 const legacy={id:'old',name:'舊版範本',state:full.state};
 const data=model.backup(current,[legacy,{...settings,state:full.state}],{});
 const restored=model.readBackup(data).library;
 assert.equal(restored[0].includeTask,true);
 assert.equal(restored[0].state.req,'Request A');
 assert.equal(restored[1].includeTask,false);
 assert.equal(restored[1].state.req,'');
 assert.equal(create(file,()=>{}).get().library[0].state.objective,'');
});

test('a failed setup write does not publish an unsaved preference',t=>{
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'prompt-setup-write-test-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const file=path.join(root,'prompt-builder.json'),{create}=require('../src/prompt-builder-store');
 const changes=[],store=create(file,change=>changes.push(change));
 fs.mkdirSync(file);
 const command={type:'draft',value:{language:'zh'}};
 assert.throws(()=>store.apply(command));
 assert.equal(store.get().draft.language,'en');
 assert.equal(changes.length,0);
 fs.rmdirSync(file);
 assert.equal(store.apply(command).draft.language,'zh');
 assert.equal(create(file,()=>{}).get().draft.language,'zh');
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

test('remembered Git URL survives restart independently of drafts, backups, and legacy migration',t=>{
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'prompt-git-test-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const file=path.join(root,'prompt-builder.json'),{create}=require('../src/prompt-builder-store');
 const changes=[],store=create(file,change=>changes.push(change));
 const remember=(target,value)=>target.apply({type:'remember-git-url',value});
 const first='https://example.com/team/first.git',second='http://git.example.com/team/second.git';
 assert.equal(store.get().rememberedGitUrl,null);
 assert.equal(remember(store,null),null);
 for(const invalid of ['',false,undefined,{},'git@example.com:repo.git','https://name:pass@example.com/repo',
  'https://example.com/repo?token=secret','https://example.com/repo#secret','https://example.com/'+ 'x'.repeat(2000)]){
  assert.throws(()=>remember(store,invalid),/HTTP／HTTPS/);
 }
 assert.equal(fs.existsSync(file),false);
 assert.equal(remember(store,'  '+first+'  ').rememberedGitUrl,first);
 assert.equal(remember(store,first),null);
 store.apply({type:'draft',value:{gitUrl:'https://example.com/current',objective:'Current draft'}});
 remember(store,second);
 assert.deepEqual(changes.filter(change=>Object.hasOwn(change,'rememberedGitUrl')).map(change=>change.rememberedGitUrl),[first,second]);
 assert.equal(store.get().draft.gitUrl,'https://example.com/current');
 const reopened=create(file,()=>{});
 assert.equal(reopened.get().draft.objective,'');
 assert.equal(reopened.get().draft.gitUrl,'');
 assert.equal(reopened.get().rememberedGitUrl,second);

 const legacy=model.backup({...model.defaultState(),objective:'Legacy draft'},[],{autosave:true});
 reopened.apply({type:'legacy',value:legacy});
 assert.equal(reopened.get().draft.objective,'Legacy draft');
 reopened.apply({type:'draft',value:{req:'Pending draft write'}});
 remember(reopened,first);
 assert.equal(create(file,()=>{}).get().draft.req,'Pending draft write');
 const backup=model.backup(model.defaultState(),[],{});
 assert.equal(Object.hasOwn(backup,'rememberedGitUrl'),false);
 reopened.apply({type:'import',value:{...backup,rememberedGitUrl:second}});
 assert.equal(reopened.get().rememberedGitUrl,first);
 remember(reopened,null);
 assert.equal(create(file,()=>{}).get().rememberedGitUrl,null);
});

test('a failed Git URL write preserves the last confirmed value and can be retried',t=>{
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'prompt-git-write-test-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const file=path.join(root,'prompt-builder.json'),{create}=require('../src/prompt-builder-store');
 const changes=[],store=create(file,change=>changes.push(change));
 const value='https://example.com/team/repo.git';
 store.apply({type:'remember-git-url',value});
 fs.renameSync(file,file+'.saved');
 fs.mkdirSync(file);
 assert.throws(()=>store.apply({type:'remember-git-url',value:null}));
 assert.equal(store.get().rememberedGitUrl,value);
 assert.equal(changes.length,1);
 fs.rmdirSync(file);
 fs.renameSync(file+'.saved',file);
 store.apply({type:'remember-git-url',value:null});
 assert.equal(create(file,()=>{}).get().rememberedGitUrl,null);
});

test('Git merge instructions respect the selected base branch and stay opt-in',()=>{
 const draft={...model.defaultState(),objective:'Update the prompt builder',deliverables:['git']};
 const legacy=model.normalize({objective:draft.objective,deliverables:draft.deliverables});
 assert.equal(legacy.gitBase,'main');
 assert.match(model.generate(draft),/open a draft pull request/);
 assert.match(model.generate(draft),/Pull request base branch: main/);
 assert.doesNotMatch(model.generate(draft),/merge it into/);
 const selected={...draft,gitBase:'release/v2',gitMerge:true};
 assert.match(model.generate(selected),/Pull request base branch: release\/v2/);
 assert.match(model.generate(selected),/mark it as ready for review/);
 assert.match(model.generate(selected),/After required reviews and checks pass, merge it into the specified base branch/);
 assert.match(model.generate({...selected,language:'zh'}),/PR 目標分支：release\/v2[\s\S]*合併到指定目標分支/);
 assert.doesNotMatch(model.generate({...selected,deliverables:['zip']}),/release\/v2|merge it into/);
 for(const gitBase of ['feature..test','-main','HEAD','/main','foo//bar','@{1}','a/.b','a/b.lock','feature branch','feature\\invalid'])
  assert.equal(model.gitBase({...selected,gitBase}),null,gitBase);
 assert.equal(model.gitBase({...selected,gitBase:'  '}),'main');
 assert.equal(model.gitBase({...selected,gitBase:'發布/第二版'}),'發布/第二版');
 const restored=model.readBackup(model.backup(selected,[],{})).state;
 assert.equal(restored.gitBase,'release/v2');
 assert.equal(restored.gitMerge,true);
});

test('pane sizes and background are validated, bounded, resettable and saved per view',t=>{
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'prompt-appearance-test-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const file=path.join(root,'prompt-builder.json'),{create}=require('../src/prompt-builder-store');
 const storage=create(file,()=>{});
 const apply=(type,value)=>storage.apply({type,value});
 apply('view-size',{mode:'full',key:'split',size:90});
 apply('view-size',{mode:'full',key:'templates',size:330});
 apply('view-size',{mode:'quick',key:'objective',size:129.6});
 apply('view-background',{mode:'full',background:'#3E496F'});
 apply('view-background',{mode:'quick',background:'#86DB01'});
 assert.deepEqual(create(file,()=>{}).get().viewAppearance,{
  full:{sizes:{split:66,templates:330},background:'#3e496f'},
  quick:{sizes:{objective:130},background:'#86db01'}
 });
 assert.throws(()=>apply('view-size',{mode:'quick',key:'preview',size:'999px'}),/尺寸無效/);
 assert.throws(()=>apply('view-size',{mode:'full',key:'unknown',size:150}),/尺寸無效/);
 assert.throws(()=>apply('view-background',{mode:'quick',background:'url(https://example.com/bg.png)'}),/色碼/);
 assert.throws(()=>apply('view-reset-sizes',{mode:'unknown'}),/模式無效/);
 apply('view-size',{mode:'full',key:'templates',size:null});
 apply('view-reset-sizes',{mode:'quick'});
 apply('view-background',{mode:'quick',background:null});
 assert.deepEqual(create(file,()=>{}).get().viewAppearance,{
  full:{sizes:{split:66},background:'#3e496f'},quick:{sizes:{},background:null}
 });
 const old=model.backup({...model.defaultState(),objective:'Restore my draft'},[],{autosave:true});
 storage.apply({type:'legacy',value:old});
 assert.equal(storage.get().draft.objective,'Restore my draft');
 assert.equal(storage.get().viewAppearance.full.sizes.split,66);
});

test('scoped Markdown rules retain original headings and fences in the prompt only',()=>{
 const model=require('../src/prompt-builder-model');
 const state={...model.defaultState(),language:'zh',objective:'修正測試'};
 const original='# 規範\n```js\nexample();\n```';
 const output=model.generate(state,[{name:'DEVELOPMENT_RULES.md',scope:'api',text:original}]);
 assert.match(output,/## 開發規範/);
 assert.match(output,/後端 API · DEVELOPMENT_RULES\.md/);
 assert.ok(output.includes('````markdown\n'+original+'\n````'));
 assert.doesNotMatch(model.generate(state),/DEVELOPMENT_RULES/);
 assert.ok(model.chips.deployment.some(([name])=>name==='S3＋CloudFront'));
});

test('visual deliveries generate optional instructions in both prompt languages',()=>{
 const draft={...model.defaultState(),deliverables:['diagram','illustration','visual-html']};
 assert.match(model.generate(draft),/Mermaid/);
 assert.match(model.generate(draft),/SVG or PNG/);
 assert.match(model.generate({...draft,language:'zh'}),/內嵌 SVG/);
 assert.doesNotMatch(model.generate(model.defaultState()),/Mermaid/);
});
