'use strict';
const path=require('node:path');
const {imageData,recognizeData}=require('./windows-ocr');

function imageOcrMenu({clipboard,dialog,Menu,ipcMain,platform=process.platform,recognize=recognizeData,onSettled}){
 let pending=false;
 const windows=new WeakMap(),sessions=new WeakSet();
 function message(window,options){
  if(!window.isDestroyed())return dialog.showMessageBox(window.host||window,options);
 }
 function item(window,source){
  return {label:'文字辨識並複製',enabled:platform==='win32',click:async()=>{
   try{
    if(pending){await message(window,{message:'正在辨識另一張圖片，請稍候。'});return;}
    pending=true;
    try{
     const {text}=await recognize(await source());
     if(!text.trim()){await message(window,{message:'這張圖片沒有辨識到文字。'});return;}
     await clipboard.writeText(text);
     await message(window,{message:'已複製辨識文字',detail:text.slice(0,700)});
    }finally{pending=false;}
   }catch(error){await message(window,{type:'error',message:'文字辨識未完成',detail:String(error.message||error).slice(0,600)});}
  }};
 }
 ipcMain.handle('image-ocr-menu',(event,source,point)=>{
  const window=windows.get(event.sender);
  if(!window||window.isDestroyed()||!event.senderFrame||event.senderFrame!==event.sender.mainFrame||
   !imageData(source)||!Number.isFinite(point?.x)||!Number.isFinite(point?.y))return;
  if(window.host)return void require('./context-surface').popup(Menu,[item(window,()=>source)],window.host,point,'圖片預覽',onSettled);
  if(window.contentView)return void require('./context-surface').popup(Menu,[item(window,()=>source)],window,point,'圖片預覽',onSettled);
  Menu.buildFromTemplate([item(window,()=>source)]).popup({window,x:Math.round(point.x),y:Math.round(point.y),callback:onSettled});
 });
 function install(window){
  const {session}=window.webContents;
  windows.set(window.webContents,window);
  if(sessions.has(session))return;
  session.registerPreloadScript?.({type:'frame',filePath:path.join(__dirname,'image-ocr-preload.js')});
  sessions.add(session);
 }
 return {item,install};
}
module.exports={imageOcrMenu};
