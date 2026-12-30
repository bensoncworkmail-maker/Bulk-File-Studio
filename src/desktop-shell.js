'use strict';
const path=require('node:path');
const shortcutInventory=require('./shortcut-inventory-model');
const {DEFAULTS:favoriteShortcutDefaults}=require('./shortcuts');
// Native lifecycle only. No file operations or renderer-provided launch commands.
class DesktopShell {
 constructor(options){Object.assign(this,options);this.tray=null;this.quitting=false;this.recoverableShortcuts=[];}
 ensureTray(){
  if(this.tray)return true;
  try{
   if(!this.Tray||!this.Menu||!this.nativeImage)throw new Error('此環境無法使用系統匣');
   const image=this.nativeImage.createFromDataURL(TRAY_ICON);
   if(image.isEmpty())throw new Error('系統匣圖示無法載入');
   const tray=new this.Tray(image);this.tray=tray;
   tray.setToolTip('Bulk File Studio');
   this.refreshTrayMenu();
   tray.on('click',()=>this.showMain());tray.on('double-click',()=>this.showMain());return true;
  }catch(e){this.tray?.destroy();this.tray=null;this.onWarning('無法建立系統匣，主視窗會保持可見：'+e.message);return false;}
 }
 refreshTrayMenu(){
  if(!this.tray)return;
  const stickers=this.stickerMenu?.()||[];
  this.tray.setContextMenu(this.Menu.buildFromTemplate([
   {label:'開啟 Bulk File Studio',click:()=>this.showMain()},
   {label:'顯示浮動工具',click:()=>this.showFloating()},
   ...(this.showPromptBuilder?[{label:'開發提示詞產生器',click:()=>this.showPromptBuilder()}]:[]),
   ...(stickers.length?[{label:'桌面便條',submenu:stickers}]:[]),
   {label:'隱藏至系統匣',click:()=>this.hideToTray()},
   ...(this.toggleFocusMode?[{label:'切換專注模式',click:()=>this.toggleFocusMode()}]:[]),
   {type:'separator'},
   {label:'結束程式',click:()=>{this.quitting=true;this.app.quit();}}
  ]));
 }
 syncTray(){
  const settings=this.getSettings();
  if(settings.trayAlwaysVisible||settings.closeToTray||settings.startHidden)return this.ensureTray();
  if(this.tray&&this.isMainVisible?.()){this.tray.destroy();this.tray=null;}
  return Boolean(this.tray);
 }
 openTraySettings(){
  if(this.platform!=='win32')throw Error('此選項僅適用於 Windows');
  return this.openTaskbarSettings();
 }
 hideFloatingForTray(){const settings=this.getSettings();if(!(settings.floatingKeepPinnedOnTray&&settings.floatingOnTop))this.hideFloating();}
 hideToTray(){if(!this.ensureTray())return false;this.hideMain();this.hideFloatingForTray();return true;}
 onClose(event){if(this.quitting||!this.getSettings().closeToTray)return false;if(!this.ensureTray())return false;event.preventDefault();this.hideMain();this.hideFloatingForTray();return true;}
 registerShortcuts(settings=this.getSettings()){
  this.globalShortcut.unregisterAll();
  const warnings=[],registered=new Map();
  this.registeredShortcuts=registered;this.recoverableShortcuts=[];
  // Older profiles could save hidden actions with keys reserved by the app.
  const localKeys=new Set(shortcutInventory.rows(settings,[],settings.favoriteShortcuts||favoriteShortcutDefaults)
   .filter(row=>row.scope!=='global'&&row.enabled&&row.shortcut)
   .map(row=>shortcutInventory.canonical(row.shortcut)));
  for(const [key,label,callback,actionId=key,recover=false] of [['mainShortcut','主視窗',()=>this.showMain()],['floatingShortcut','浮動工具',()=>this.showFloating(true)],['collapseShortcut','浮動工具替代快捷鍵',()=>this.showFloating(true)],['searchShortcut','浮動搜尋面板',()=>this.showSearch?.()],['draftShortcut','草稿筆記',()=>this.showDrafts?.()],['promptBuilderShortcut','開發提示詞產生器',()=>this.showPromptBuilder?.()],['snippetsShortcut','常用文字片段',()=>this.showSnippets?.()],['snippetNewShortcut','新增常用文字片段',()=>this.newSnippet?.()],['calendarShortcut','小月曆',()=>this.showCalendar?.()],['focusShortcut','專注模式切換',()=>this.toggleFocusMode?.()],...(this.extraShortcuts?.(settings)||[]) ]){
   const accelerator=key.startsWith('accelerator:')?key.slice(12):settings[key];if(!accelerator)continue;
   if(key!=='focusShortcut'&&settings.focusMode===true&&!settings.focusShortcutIds?.includes(actionId)){
    if(recover)this.onShortcutStatus?.(accelerator,'focus-mode');
    continue;
   }
   const chord=shortcutInventory.canonical(accelerator);
   if(registered.has(chord)||actionId.startsWith('action:')&&localKeys.has(chord)){
    warnings.push(label+'快捷鍵與本程式的其他快捷鍵相同。');
    if(recover)this.onShortcutStatus?.(accelerator,'conflict');
    continue;
   }
   const binding={actionId,accelerator,chord,callback,unavailable:false};
   if(recover)this.recoverableShortcuts.push(binding);
   try{
    if(this.globalShortcut.register(accelerator,callback))registered.set(chord,binding);
    else warnings.push(label+'快捷鍵已被其他程式使用，請在設定選擇另一組。');
   }
   catch(e){warnings.push('無法註冊'+label+'快捷鍵：'+e.message);}
   if(recover){
    binding.unavailable=!registered.has(chord);
    this.onShortcutStatus?.(accelerator,binding.unavailable?'unavailable':'registered');
   }
  }
  return warnings.join('\n');
 }
 recoverShortcuts({refresh=false}={}){
  if(!this.globalShortcut.isRegistered)return;
  for(const binding of this.recoverableShortcuts){
   const {accelerator,chord,callback}=binding,owner=this.registeredShortcuts.get(chord);
   if(owner&&owner!==binding)continue;
   let registered=false;
   try{
    const active=this.globalShortcut.isRegistered(accelerator);
    if(active&&!refresh)continue;
    if(active)this.globalShortcut.unregister(accelerator);
    registered=this.globalShortcut.register(accelerator,callback);
   }catch{/* A later check can retry a failed registration. */}
   if(registered){
    this.registeredShortcuts.set(chord,binding);
    binding.unavailable=false;
    this.onShortcutStatus?.(accelerator,'recovered');
   }else if(!binding.unavailable){
    binding.unavailable=true;
    this.onShortcutStatus?.(accelerator,'unavailable');
   }
  }
 }
 loginSupported(){return this.platform==='win32'&&this.packaged&&!this.portable;}
 loginOptions(){return {name:'BulkFileStudio',path:this.executable,args:['--login-startup']};}
 loginStatus(){
  if(!this.loginSupported())return {supported:false,enabled:false,reason:'開機啟動僅適用於 Windows 安裝版；可攜版及原始碼模式不會註冊。'};
  const options=this.loginOptions(),read=executable=>this.app.getLoginItemSettings({path:executable,args:options.args}),samePath=value=>typeof value==='string'&&path.win32.normalize(value.replace(/^"|"$/g,'')).toLowerCase()===path.win32.normalize(this.executable).toLowerCase();
  const matches=item=>item&&typeof item.name==='string'&&require('./startup-registration').NAMES.some(name=>name.toLowerCase()===item.name.toLowerCase())&&item.scope==='user'&&samePath(item.path)&&Array.isArray(item.args)&&item.args.length===options.args.length&&item.args.every((arg,index)=>arg===options.args[index]);
  let result;try{result=read(this.executable);}catch(error){if(!this.readLoginRegistration)throw error;result={};}let ownResult=result,own=Array.isArray(result.launchItems)?result.launchItems.find(matches):null;
  if(!own&&/\s/.test(this.executable)){try{const fallback=read('"'+this.executable+'"');own=Array.isArray(fallback.launchItems)?fallback.launchItems.find(matches):null;if(own)ownResult=fallback;}catch(error){if(!this.readLoginRegistration)throw error;}}
  // openAtLogin reads Electron's default AppUserModelId; our named Run entry is in launchItems.
  let registry=null;if(!own&&this.readLoginRegistration)registry=this.readLoginRegistration(this.executable);
  const registered=own?true:registry?registry.registered:Array.isArray(result.launchItems)?false:result.openAtLogin===true,disabledBySystem=registered&&(own?ownResult.launchItems.filter(matches).every(item=>item.enabled===false):registry?registry.disabledBySystem===true:result.executableWillLaunchAtLogin===false);
  return {supported:true,registered,enabled:registered,disabledBySystem,willLaunch:registry?.approvalUnknown?null:registered&&!disabledBySystem,verifiedBy:registry?'registry':'electron',entryNames:registry?.entryNames||(Array.isArray(ownResult.launchItems)?ownResult.launchItems.filter(matches).map(item=>item.name):[]),...(registry?.otherLocation&&!registry.registered?{reason:'啟動項指向另一個安裝位置，請重新勾選以登記目前版本。'}:{}),...(registry?.approvalUnknown?{reason:'本程式已登記啟動，但無法判定 Windows 核准狀態；請查看系統啟動設定。'}:{})};
 }
 setLogin(enabled){
  if(typeof enabled!=='boolean'||!this.loginSupported())throw new Error('請使用 Windows 安裝版設定開機啟動');
  const before=this.loginStatus();for(const name of before.entryNames||[])if(name!=='BulkFileStudio')this.app.setLoginItemSettings({...this.loginOptions(),name,openAtLogin:false,enabled:false});this.app.setLoginItemSettings({...this.loginOptions(),openAtLogin:enabled,enabled});
  const result=this.loginStatus();if(result.enabled!==enabled){const error=new Error('無法驗證 Windows 啟動項，請按重新檢查，或查看 Windows 的啟動應用程式設定');error.code='STARTUP_VERIFY_FAILED';throw error;}return result;
 }
 openLoginSettings(){if(this.platform!=='win32'||typeof this.openStartupSettings!=='function')throw new Error('此環境無法開啟 Windows 啟動設定');return this.openStartupSettings();}
 destroy(){this.globalShortcut.unregisterAll();this.tray?.destroy();this.tray=null;}
}
// Embedded local PNG; no network or external icon dependency.
const TRAY_ICON='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAAOUlEQVR4nO3OwQkAIAwEwXRtIzaaCvQvCAYfgszCvW8iJC31luN0AP8BKuc3AwAAAAAAAADYAqQXTdZrqM7gF0lGAAAAAElFTkSuQmCC';
module.exports={DesktopShell};
