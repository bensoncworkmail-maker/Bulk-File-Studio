'use strict';

// A renderer may own a newer revision than SQLite. Keep every editor locked
// between its acknowledgement and the synchronous commit of the whole group.
class StickerCloseGuard {
 constructor(manager,timeout=10000){
  this.manager=manager;
  this.timeout=timeout;
  this.serial=0;
 }
 // The paint fallback can show a window before the editor has subscribed
 // to unpin. Only an owned renderer's explicit ready IPC may release a request.
 editorReady(entry){
  entry.editorReady=true;
  entry.awaitingUnpin?.();
 }
 cancelUnpin(entry){
  entry?.awaitingUnpin?.(Error('便條狀態已變更，請重新確認。'));
 }
 waitForEditor(entry){
  if(entry.editorReady)return Promise.resolve();
  if(entry.awaitingUnpin)return Promise.reject(Error('正在等待便條就緒，請稍候。'));
  return new Promise((resolve,reject)=>{
   const closed=()=>this.cancelUnpin(entry);
   const timer=setTimeout(()=>finish(Error('便條未回應，已保留釘選。請稍後重試。')),this.timeout);
   const finish=error=>{
    clearTimeout(timer);
    entry.window.off?.('closed',closed);
    delete entry.awaitingUnpin;
    if(error)reject(error);else resolve();
   };
   entry.awaitingUnpin=finish;
   entry.window.once('closed',closed);
  });
 }
 editors(){
  return [...this.manager.windows.values()].filter(entry=>entry.detail.kind==='draft');
 }
 reply(entry,token,ready){
  const batch=this.pending;
  if(!batch||batch.token!==token||!batch.waiting.delete(entry))return false;
  if(ready!==true)batch.reject(Error('請先完成便條輸入、附件或處理儲存衝突。所有釘選均已保留。'));
  else if(!batch.waiting.size)batch.resolve();
  return true;
 }
 run(commit){
  if(this.pending)return Promise.reject(Error('正在確認便條儲存狀態，請稍候。'));
  const editors=this.editors();
  if(!editors.length)return commit();
  return this.prepare(editors,commit);
 }
 async prepare(editors,commit){
  const token=++this.serial;
  let timer;
  try{
   await new Promise((resolve,reject)=>{
    this.pending={token,waiting:new Set(editors),resolve,reject};
    timer=setTimeout(()=>reject(Error('便條未回應，已保留所有釘選。請檢查便條後重試。')),this.timeout);
    for(const {window} of editors){
     if(window.isDestroyed()||window.webContents.isLoadingMainFrame?.())throw Error('便條尚未就緒，請稍後重試。');
     window.webContents.send('log-sticker-prepare-close',token);
    }
   });
   if(this.editors().length!==editors.length||editors.some(entry=>
    this.manager.windows.get(entry.id)!==entry||entry.window.isDestroyed()||entry.window.webContents.isLoadingMainFrame?.()))
    throw Error('便條視窗已變更，請重新確認。');
   return commit();
  }finally{
   clearTimeout(timer);
   this.pending=null;
   for(const {window} of editors){
    try{if(!window.isDestroyed())window.webContents.send('log-sticker-release-close',token);}
    catch(error){this.manager.onError?.(error);}
   }
  }
 }
}
module.exports={StickerCloseGuard};
