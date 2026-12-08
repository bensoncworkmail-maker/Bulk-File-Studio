'use strict';
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {TextDecoder}=require('node:util');
const {readStableBytes}=require('./bounded-file-read');
const {assertLocalPath}=require('./offline-policy');
const {writeWorkspaceFile}=require('./notes-files');
const {backupLimit,fields}=require('./prompt-builder-model');

const html=path.join(__dirname,'prompt-builder.html');
const exportFormats=Object.freeze({
 txt:{name:'文字檔',basename:'Prompt'},
 md:{name:'Markdown',basename:'Prompt'},
 json:{name:'提示詞備份',basename:'PromptBuilder_Backup'}
});
function register({handle,ipcMain,BrowserWindow,screen,secureWindow,dialog,clipboard,settings,onError,log}){
 let window,exporting=false,importing=false;

 function open(){
  if(window&&!window.isDestroyed()){
   if(window.isMinimized())window.restore();
   if(window.isVisible())window.focus();
   return {opened:true,popup:true};
  }
  const bounds=require('./desktop-state').fitBounds(null,screen.getAllDisplays(),
   {width:1100,height:800,minWidth:450,minHeight:400});
  const owner=new BrowserWindow({...bounds,title:'開發提示詞產生器 · Bulk File Studio',autoHideMenuBar:true,show:false,
   webPreferences:{preload:path.join(__dirname,'prompt-builder-preload.js'),contextIsolation:true,sandbox:true,nodeIntegration:false,devTools:false}});
  window=owner;
  secureWindow(owner);
  owner.once('closed',()=>{if(window===owner)window=null;});
  owner.once('ready-to-show',()=>{if(window===owner){owner.show();owner.focus();}});
  owner.webContents.on('render-process-gone',()=>{if(!owner.isDestroyed())owner.destroy();});
  owner.loadFile(html).catch(error=>{onError(error);if(!owner.isDestroyed())owner.destroy();});
  return {opened:true,popup:true};
 }
 function checkText(text){
  if(typeof text!=='string'||Buffer.byteLength(text,'utf8')>backupLimit)throw Error('匯出內容必須在 10 MB 以內');
 }
 const handlers={
  theme:()=>settings().theme,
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
 handle('prompt-builder-open',()=>open());
 for(const [action,handler] of Object.entries(handlers)){
  const channel='prompt-builder-'+action;
  ipcMain.handle(channel,(event,...args)=>log('prompt-builder',channel,()=>{
   if(!window||window.isDestroyed()||event.sender!==window.webContents||event.senderFrame?.url!==pathToFileURL(html).href)
    throw Error('不受信任的操作來源');
   return handler(window,...args);
  }));
 }
 return {open,close:()=>window?.destroy()};
}

module.exports={register};
