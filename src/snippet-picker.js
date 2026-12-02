'use strict';
const path=require('node:path'),{pathToFileURL}=require('node:url'),model=require('./snippet-picker-model');
const normalCaptureFailures=new Set(['SNIPPET_NO_TARGET','SNIPPET_TARGET_CHANGED','SNIPPET_SHORTCUT_HELD','SNIPPET_WORKER_BUSY','SNIPPET_WORKER_STARTING']);
async function captureForPicker(capture,{wait=350,onUnexpected,onFallback}={}){
 let timer,reason='no-target',finished=false;
 const report=error=>{
  if(finished)return;
  const expected=normalCaptureFailures.has(error.code);
  reason=expected?error.code:'capture-error';
  if(!expected)onUnexpected?.(error);
 };
 try{
  const target=await Promise.race([
   Promise.resolve().then(()=>capture({onError:report,waitForRelease:false})),
   new Promise(resolve=>{timer=setTimeout(()=>{reason='capture-timeout';resolve(null);},wait);})
  ]);
  if(!target)onFallback?.(reason);
  return target;
 }catch(error){report(error);onFallback?.(reason);return null;}
 finally{finished=true;clearTimeout(timer);}
}
class SnippetPicker {
 constructor(options){Object.assign(this,options);this.window=null;}
 isLoading(){return Boolean(this.window&&!this.shown);}
 owns(event){return Boolean(this.window&&!this.window.isDestroyed()&&event?.sender===this.window.webContents&&event.senderFrame?.url===pathToFileURL(path.join(__dirname,'snippet-picker.html')).href);}
 open(rows,target,onSelect,{copyFallback=!target,onStatus}={}){
  this.close();this.target=target;this.copyFallback=copyFallback;this.rows=rows;this.onSelect=onSelect;this.used=false;
  this.prefs=model.normalize(this.settings().snippetPicker);
  const point=this.screen.getCursorScreenPoint?.()||{x:100,y:100},area=(this.screen.getDisplayNearestPoint?.(point)||this.screen.getAllDisplays()[0]).workArea;
  const width=Math.min(this.prefs.width,area.width),height=Math.min(this.prefs.height,area.height);
  // No parent, focus(), show(), or native popup: keep the external text field active.
  const owner=new this.BrowserWindow({width,height,x:Math.round(Math.max(area.x,Math.min(point.x,area.x+area.width-width))),y:Math.round(Math.max(area.y,Math.min(point.y,area.y+area.height-height))),frame:false,show:false,focusable:false,skipTaskbar:true,alwaysOnTop:true,resizable:false,webPreferences:{preload:path.join(__dirname,'snippet-picker-preload.js'),sandbox:true,contextIsolation:true,nodeIntegration:false,devTools:false}});
  this.window=owner;this.secureWindow(owner);
  owner.on('closed',()=>{if(this.window===owner)this.close();});
  this.timer=setTimeout(()=>this.close(),60000);this.timer.unref?.();
  this.keys=[];
  const bind=(key,action)=>{
   try{if(this.globalShortcut.register(key,action)){this.keys.push(key);return true;}}catch{/* Mouse selection is still available. */}
   return false;
  };
  this.escape=bind('Escape',()=>this.close());
  const firstNavigationKey=this.keys.length;
  this.keyboard=['Up','Down','Left','Right','Enter'].every(key=>bind(key,()=>{
   if(this.window===owner&&!owner.isDestroyed())owner.webContents.send('snippet-picker-key',key);
  }));
  if(!this.keyboard)for(const key of this.keys.splice(firstNavigationKey))this.globalShortcut.unregister(key);
  this.shown=false;
  const active=()=>this.window===owner&&!owner.isDestroyed();
  const failed=error=>{
   if(!active())return;
   this.close();
   this.onError?.(error);
   onStatus?.('open-failed');
  };
  const show=()=>{
   if(this.shown||!active())return;
   clearTimeout(this.showTimer);
   try{
    owner.showInactive();
    if(owner.isVisible?.()===false)throw new Error('片段選擇窗未能顯示');
   }catch(error){failed(error);return;}
   this.shown=true;
   onStatus?.('shown');
   if(!target||!this.isCurrentTarget)return;
   let checking=false,changed=false;
   this.targetTimer=setInterval(async()=>{
    if(checking)return;
    checking=true;
    let current;
    try{current=await this.isCurrentTarget(target);}
    catch{/* A failed probe cannot confirm a focus change. */}
    finally{checking=false;}
    if(!active())return;
    if(current===false&&changed){onStatus?.('target-changed');this.close();}
    changed=current===false;
   },250);
   this.targetTimer.unref?.();
  };
  owner.once('ready-to-show',show);
  owner.webContents.on?.('render-process-gone',(_,details)=>failed(new Error('片段選擇窗停止回應（'+details.reason+'）')));
  this.loadTimer=setTimeout(()=>failed(new Error('載入片段選擇窗逾時')),5000);
  this.loadTimer.unref?.();
  try{
   Promise.resolve(owner.loadFile(path.join(__dirname,'snippet-picker.html'))).then(()=>{
    if(!active())return;
    clearTimeout(this.loadTimer);
    if(!this.shown){this.showTimer=setTimeout(show,150);this.showTimer.unref?.();}
   },failed);
  }catch(error){failed(error);}
  return {opened:true,popup:true,nonActivating:true};
 }
 data(){return {copyOnly:!this.target,copyFallback:this.copyFallback,keyboard:this.keyboard,escape:this.escape,rows:this.rows.map(({id,title,detail,groupKey,summary})=>({id,title,groupKey:groupKey??detail??'',summary})),theme:this.settings().theme,prefs:this.prefs,groupStates:model.history(this.groupStates?.())};}
 setGroups(changes){
  model.updateGroups([],changes,this.rows.map(row=>row.groupKey??row.detail??''));
  if(!this.prefs.rememberGroups||!model.normalize(this.settings().snippetPicker).rememberGroups)return {saved:false};
  return this.saveGroups(changes);
 }
 async select(id){if(this.used||!this.window||!this.rows.some(row=>row.id===id))throw new Error('片段選擇已失效');this.used=true;const target=this.target,select=this.onSelect;this.close();return select(id,target?{...target,noActivate:true}:null);}
 close(){const owner=this.window;this.window=null;clearTimeout(this.timer);clearTimeout(this.loadTimer);clearTimeout(this.showTimer);clearInterval(this.targetTimer);for(const key of this.keys||[])this.globalShortcut.unregister?.(key);this.keys=[];this.rows=[];this.target=null;this.onSelect=null;if(owner&&!owner.isDestroyed())owner.destroy();}
}
module.exports={SnippetPicker,captureForPicker};
