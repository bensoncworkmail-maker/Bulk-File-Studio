'use strict';
const {pageURL,ownsPage}=require('./ipc-sender');
const path=require('node:path'),{randomUUID}=require('node:crypto');
const {TextDecoder}=require('node:util');
const {readStableBytes}=require('./bounded-file-read');
const {assertLocalPath}=require('./offline-policy');
const {writeWorkspaceFile}=require('./notes-files');
const {backupLimit,fields,ruleScopes,ruleLimit,ruleBytes}=require('./prompt-builder-model');

const html=pageURL('prompt-builder.html');
const exportFormats=Object.freeze({
 txt:{name:'文字檔',basename:'Prompt'},
 md:{name:'Markdown',basename:'Prompt'},
 html:{name:'離線 HTML',basename:'Prompt'},
 json:{name:'提示詞備份',basename:'PromptBuilder_Backup'}
});
function renderPromptHtml(text){
 const escaped=text.replace(/[&<>]/g,value=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[value]));
 return `<!doctype html>
<html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><title>開發提示詞</title>
<style>body{margin:0;background:#f4f6fa;color:#17202f;font:16px/1.65 system-ui}main{max-width:960px;margin:auto;padding:clamp(16px,5vw,56px)}h1{font-size:1.55rem}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#fff;border:1px solid #d8dfe9;border-radius:10px;padding:clamp(12px,3vw,30px);font:inherit}</style>
</head><body><main><h1>開發提示詞</h1><pre>${escaped}</pre></main></body></html>`;
}
function register({handle,ipcMain,pickSnippet,BrowserWindow,screen,secureWindow,dialog,clipboard,settings,desktop,mainWindow,showPage,filename,onError,log}){
 let window,store,exporting=false,importing=false;
 const ruleCaches=new WeakMap(),pickingRules=new WeakSet();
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
  let painted=false,prepared=false;
  const reveal=()=>{
   if(window===owner&&painted&&prepared&&!owner.isDestroyed()&&!owner.isVisible()){
    owner.show();owner.focus();
   }
  };
  owner.once('ready-to-show',()=>{painted=true;reveal();});
  owner.promptReady=()=>{clearTimeout(fallback);prepared=true;reveal();};
  const fallback=setTimeout(owner.promptReady,4000);
  owner.once('closed',()=>clearTimeout(fallback));
  owner.webContents.on('render-process-gone',()=>{if(!owner.isDestroyed())owner.destroy();});
  owner.loadURL(html).catch(error=>{onError(error);if(!owner.isDestroyed())owner.destroy();});
  return {opened:true,popup:true};
 }
 function close(){
  store?.flush();
  if(window&&!window.isDestroyed())window.close();
 }
 function checkText(text){
  if(typeof text!=='string'||Buffer.byteLength(text,'utf8')>backupLimit)throw Error('匯出內容必須在 10 MB 以內');
 }
 function rulesFor(owner,ids) {
  const cache=ruleCaches.get(owner)||new Map();
  if(!Array.isArray(ids)||ids.length>ruleLimit||new Set(ids).size!==ids.length||ids.some(id=>!cache.has(id)))
   throw Error('規範選取已失效，請重新選擇。');
  return ids.map(id=>cache.get(id));
 }
 function readRule(entry) {
  const bytes=readStableBytes(assertLocalPath(entry.filename),{maxBytes:ruleBytes,label:'規範檔案'});
  let text;
  try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}
  catch{throw Error('請使用 UTF-8 規範：'+entry.name);}
  if(!text.trim()||text.includes('\0'))throw Error('規範內容無效：'+entry.name);
  return {id:entry.id,name:entry.name,scope:entry.scope,text};
 }
 const handlers={
  'choose-rules':async(owner,scope,ids)=>{
   if(!Object.hasOwn(ruleScopes,scope))throw Error('請選擇規範的適用範圍。');
   if(pickingRules.has(owner))return null;
   pickingRules.add(owner);
   try{
    const previous=rulesFor(owner,ids);
    const result=await dialog.showOpenDialog(owner,{title:'選擇開發規範',properties:['openFile','multiSelections'],
     filters:[{name:'Markdown',extensions:['md','markdown']}]});
    if(result.canceled||owner.isDestroyed())return null;
    const entries=[...previous],added=[];
    for(const file of new Set(result.filePaths)){
     const filename=assertLocalPath(file);
     if(!/\.(?:md|markdown)$/i.test(filename))throw Error('請選擇 Markdown 規範檔案。');
     if(entries.some(entry=>entry.filename===filename&&entry.scope===scope))continue;
     const name=path.basename(filename).replace(/[\u0000-\u001f\u007f]/g,' ');
     const entry={id:randomUUID(),filename,name,scope};
     entries.push(entry);
     added.push(entry);
    }
    if(entries.length>ruleLimit)throw Error('最多可選擇 '+ruleLimit+' 份規範。');
    const documents=added.map(readRule);
    ruleCaches.set(owner,new Map(entries.map(entry=>[entry.id,entry])));
    return documents;
   }finally{pickingRules.delete(owner);}
  },
  'reload-rules':(owner,ids)=>rulesFor(owner,ids).map(readRule),
  data:()=>({...dataStore().get(),theme:settings().theme,toolDesign:settings().toolDesign}),
  update:(_,command)=>dataStore().apply(command),
  copy:(_,text)=>{checkText(text);return clipboard.writeText(text);},
  'read-clipboard':async owner=>{
   if(!owner.isFocused())throw Error('請先選取提示詞產生器視窗');
   const text=await clipboard.readText();
   if(owner.isDestroyed()||!owner.isFocused())throw Error('請先選取提示詞產生器視窗');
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
    writeWorkspaceFile(filename,extension==='html'?renderPromptHtml(text):text);
    return {canceled:false};
   }finally{exporting=false;}
  }
 };
 handle('prompt-builder-open',()=>open());
 handle('prompt-builder-reset-size',()=>resetSize());
 for(const [action,handler] of Object.entries(handlers)){
  const channel='prompt-builder-'+action;
  ipcMain.handle(channel,(event,...args)=>log('prompt-builder',channel,()=>{
   if(ownsPage(event,window,'prompt-builder.html'))return handler(window,...args);
   const owner=mainWindow();
   if(ownsPage(event,owner,'index.html'))return handler(owner,...args);
   throw Error('不受信任的操作來源');
  }));
 }
 for(const [action,task] of [['prepared',owner=>owner.promptReady()],['pick-snippet',pickSnippet]]){
  ipcMain.handle('prompt-builder-'+action,event=>log('prompt-builder','prompt-builder-'+action,()=>{
   if(!ownsPage(event,window,'prompt-builder.html'))throw Error('不受信任的操作來源');
   return task(window);
  }));
 }
 ipcMain.handle('prompt-builder-close',event=>log('prompt-builder','prompt-builder-close',()=>{
  if(!ownsPage(event,window,'prompt-builder.html'))throw Error('不受信任的操作來源');
  close();
 }));
 ipcMain.handle('prompt-builder-page',(event,target)=>log('prompt-builder','prompt-builder-page',()=>{
  if(!ownsPage(event,window,'prompt-builder.html'))throw Error('不受信任的操作來源');
  if(!['page','settings'].includes(target))throw Error('提示詞入口無效');
  return showPage(target==='settings'?{settingsTab:'prompt-builder'}:'prompt-builder');
 }));
 return {
  open,close,flush:()=>store?.flush(),
  updateSettings:previous=>{
   const next=settings();
   try{
    if(next.promptBuilderWindowWidth!==previous.promptBuilderWindowWidth||next.promptBuilderWindowHeight!==previous.promptBuilderWindowHeight)resetSize();
    if(next.toolDesign!==previous.toolDesign)send(window,'prompt-builder-design',next.toolDesign);
    if(next.theme!==previous.theme)broadcast('prompt-builder-theme-changed',next.theme);
   }catch(error){onError(error);}
  }
 };
}

module.exports={register};
