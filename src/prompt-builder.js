'use strict';
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {TextDecoder}=require('node:util');
const {readStableBytes}=require('./bounded-file-read');
const {assertLocalPath}=require('./offline-policy');
const {writeWorkspaceFile}=require('./notes-files');
const {backupLimit,fields}=require('./prompt-builder-model');

const html=path.join(__dirname,'prompt-builder.html'),popupUrl=pathToFileURL(html).href;
const mainUrl=pathToFileURL(path.join(__dirname,'index.html')).href;
const exportFormats=Object.freeze({
 txt:{name:'文字檔',basename:'Prompt'},
 md:{name:'Markdown',basename:'Prompt'},
 json:{name:'提示詞備份',basename:'PromptBuilder_Backup'}
});
function register({handle,ipcMain,BrowserWindow,screen,secureWindow,dialog,clipboard,settings,desktop,mainWindow,showPage,filename,onError,log}){
 let window,store,exporting=false,importing=false;
 function send(target,channel,value){
  if(target&&!target.isDestroyed())target.webContents.send(channel,value);
 }
 function broadcast(channel,value){
  send(mainWindow(),channel,value);
  send(window,channel,value);
 }
 function dataStore(){
  return store??=require('./prompt-builder-store').create(filename,value=>broadcast('prompt-builder-changed',value));
 }
 function defaults(){
  const {promptBuilderWindowWidth:width,promptBuilderWindowHeight:height}=settings();
  return {width,height,minWidth:420,minHeight:360};
 }
 function resetSize(){
  desktop.forgetWindow('promptBuilder');
  if(!window||window.isDestroyed())return;
  const {minWidth,minHeight,...bounds}=desktop.bounds('promptBuilder',screen.getAllDisplays(),defaults());
  if(window.isMaximized())window.unmaximize();
  window.setMinimumSize(minWidth,minHeight);
  window.setBounds(bounds);
 }

 function open(){
  if(window&&!window.isDestroyed()){
   if(window.isMinimized())window.restore();
   if(window.isVisible())window.focus();
   return {opened:true,popup:true};
  }
  const bounds=desktop.bounds('promptBuilder',screen.getAllDisplays(),defaults());
  const owner=new BrowserWindow({...bounds,title:'提示詞產生器 · 快捷面板',autoHideMenuBar:true,show:false,
   webPreferences:{preload:path.join(__dirname,'prompt-builder-preload.js'),contextIsolation:true,sandbox:true,nodeIntegration:false,devTools:false}});
  window=owner;
  secureWindow(owner);
  desktop.attach('promptBuilder',owner,onError);
  owner.once('closed',()=>{if(window===owner)window=null;});
  owner.once('ready-to-show',()=>{if(window===owner){owner.show();owner.focus();}});
  owner.webContents.on('render-process-gone',()=>{if(!owner.isDestroyed())owner.destroy();});
  owner.loadFile(html).catch(error=>{onError(error);if(!owner.isDestroyed())owner.destroy();});
  return {opened:true,popup:true};
 }
 function close(){
  store?.flush();
  if(window&&!window.isDestroyed())window.close();
 }
 function checkText(text){
  if(typeof text!=='string'||Buffer.byteLength(text,'utf8')>backupLimit)throw Error('匯出內容必須在 10 MB 以內');
 }
 const handlers={
  data:()=>({...dataStore().get(),theme:settings().theme}),
  update:(_,command)=>dataStore().apply(command),
  copy:(_,text)=>{checkText(text);clipboard.writeText(text);},
  'read-clipboard':owner=>{
   if(!owner.isFocused())throw Error('請先選取提示詞產生器視窗');
   const text=clipboard.readText();
   if(text.length>fields.req)throw Error('剪貼簿文字超過需求欄位上限');
   return text;
  },
  import:async owner=>{
   if(importing)return null;
   importing=true;
   try{
    const result=await dialog.showOpenDialog(owner,{title:'匯入提示詞備份',properties:['openFile'],
     filters:[{name:'提示詞備份',extensions:['json']}]});
    if(result.canceled||owner.isDestroyed())return null;
    const filename=assertLocalPath(result.filePaths[0]);
    return new TextDecoder('utf-8',{fatal:true}).decode(readStableBytes(filename,{maxBytes:backupLimit,label:'提示詞備份'}));
   }finally{importing=false;}
  },
  export:async(owner,extension,text)=>{
   if(!Object.hasOwn(exportFormats,extension))throw Error('匯出格式無效');
   checkText(text);
   if(exporting)return {canceled:true};
   exporting=true;
   try{
    const {name,basename}=exportFormats[extension];
    const result=await dialog.showSaveDialog(owner,{title:'匯出'+name,defaultPath:basename+'.'+extension,
     filters:[{name,extensions:[extension]}]});
    if(result.canceled||owner.isDestroyed())return {canceled:true};
    const filename=result.filePath,ext=path.extname(filename);
    if(ext.toLowerCase()!=='.'+extension)throw Error('請使用 .'+extension+' 副檔名');
    writeWorkspaceFile(filename,text);
    return {canceled:false};
   }finally{exporting=false;}
  }
 };
 function matches(event,owner,url){
  return owner&&!owner.isDestroyed()&&event?.sender===owner.webContents&&event.senderFrame?.url===url;
 }
 handle('prompt-builder-open',()=>open());
 handle('prompt-builder-reset-size',()=>resetSize());
 for(const [action,handler] of Object.entries(handlers)){
  const channel='prompt-builder-'+action;
  ipcMain.handle(channel,(event,...args)=>log('prompt-builder',channel,()=>{
   if(matches(event,window,popupUrl))return handler(window,...args);
   const owner=mainWindow();
   if(matches(event,owner,mainUrl))return handler(owner,...args);
   throw Error('不受信任的操作來源');
  }));
 }
 ipcMain.handle('prompt-builder-close',event=>log('prompt-builder','prompt-builder-close',()=>{
  if(!matches(event,window,popupUrl))throw Error('不受信任的操作來源');
  close();
 }));
 ipcMain.handle('prompt-builder-page',(event,target)=>log('prompt-builder','prompt-builder-page',()=>{
  if(!matches(event,window,popupUrl))throw Error('不受信任的操作來源');
  if(!['page','settings'].includes(target))throw Error('提示詞入口無效');
  return showPage(target==='settings'?{settingsTab:'prompt-builder'}:'prompt-builder');
 }));
 return {
  open,close,flush:()=>store?.flush(),
  updateSettings:previous=>{
   const next=settings();
   try{
    if(next.promptBuilderWindowWidth!==previous.promptBuilderWindowWidth||next.promptBuilderWindowHeight!==previous.promptBuilderWindowHeight)resetSize();
    if(next.theme!==previous.theme)broadcast('prompt-builder-theme-changed',next.theme);
   }catch(error){onError(error);}
  }
 };
}

module.exports={register};
