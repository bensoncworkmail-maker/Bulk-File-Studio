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
 constructor(options){Object.assign(this,{platform:process.platform},options);this.window=null;}
 isLoading(){return Boolean(this.window&&!this.shown);}
 owns(event){return Boolean(this.window&&!this.window.isDestroyed()&&event?.sender===this.window.webContents&&event.senderFrame?.url===pathToFileURL(path.join(__dirname,'snippet-picker.html')).href);}
 open(rows,target,onSelect,{copyFallback=!target,onStatus,parameters,editId}={}){
  this.close();this.parameters=parameters;this.editId=editId;this.target=target;this.copyFallback=copyFallback;this.rows=rows;this.onSelect=onSelect;this.onStatus=onStatus;this.used=false;this.shown=false;
  this.prefs=model.normalize(this.settings().snippetPicker);
  const point=this.screen.getCursorScreenPoint?.()||{x:100,y:100},area=(this.screen.getDisplayNearestPoint?.(point)||this.screen.getAllDisplays()[0]).workArea;
  const width=Math.min(this.prefs.width,area.width),height=Math.min(this.prefs.height,area.height);
  // The list opens inactive to keep the external text field active until parameters need input.
  const owner=new this.BrowserWindow({width,height,x:Math.round(Math.max(area.x,Math.min(point.x,area.x+area.width-width))),y:Math.round(Math.max(area.y,Math.min(point.y,area.y+area.height-height))),frame:false,show:false,focusable:this.platform==='linux'&&rows.some(row=>row.parameters),skipTaskbar:true,alwaysOnTop:true,resizable:false,webPreferences:{preload:path.join(__dirname,'snippet-picker-preload.js'),sandbox:true,contextIsolation:true,nodeIntegration:false,devTools:false}});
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
  owner.webContents.on?.('render-process-gone',(_,details)=>this.fail(owner,new Error('片段選擇窗停止回應（'+details.reason+'）')));
  this.loadTimer=setTimeout(()=>this.fail(owner,new Error('片段選擇窗未完成初始化')),5000);
  this.loadTimer.unref?.();
  try{
   Promise.resolve(owner.loadFile(path.join(__dirname,'snippet-picker.html'))).catch(error=>this.fail(owner,error));
  }catch(error){this.fail(owner,error);}
  return {opened:true,popup:true,nonActivating:true};
 }
 fail(owner,error){
  if(this.window!==owner)return;
  const onStatus=this.onStatus;
  this.close();
  this.onError?.(error);
  onStatus?.('open-failed');
 }
 raise(){
  const owner=this.window;
  if(!this.shown||!owner||owner.isDestroyed()||owner.isVisible?.()===false)return false;
  // Use the same Windows topmost level as desktop stickers before adjusting z-order.
  if(this.platform==='win32')owner.setAlwaysOnTop(true,'pop-up-menu');
  owner.moveTop?.();
  return true;
 }
 ready(){
  const owner=this.window;
  if(!owner||owner.isDestroyed()||this.shown)return;
  clearTimeout(this.loadTimer);
  try{
   owner.showInactive();
   this.shown=true;
   if(!this.raise())throw new Error('片段選擇窗未能顯示');
  }catch(error){this.fail(owner,error);return;}
  this.onStatus?.('shown');
  const target=this.target;
  if(!target||!this.isCurrentTarget)return;
  let checking=false,changed=false;
  this.targetTimer=setInterval(async()=>{
   if(checking)return;
   checking=true;
   let current;
   try{current=await this.isCurrentTarget(target);}
   catch{/* A failed probe cannot confirm a focus change. */}
   finally{checking=false;}
   if(this.window!==owner||owner.isDestroyed())return;
   if(current===false&&changed){this.onStatus?.('target-changed');this.close();}
   changed=current===false;
  },250);
  this.targetTimer.unref?.();
 }
 data(){return {copyOnly:!this.target,copyFallback:this.copyFallback,keyboard:this.keyboard,escape:this.escape,rows:this.rows.map(({id,title,detail,groupKey,summary})=>({id,title,groupKey:groupKey??detail??'',summary})),editId:this.editId,theme:this.settings().theme,prefs:this.prefs,groupStates:model.history(this.groupStates?.())};}
 setGroups(changes){
  model.updateGroups([],changes,this.rows.map(row=>row.groupKey??row.detail??''));
  if(!this.prefs.rememberGroups||!model.normalize(this.settings().snippetPicker).rememberGroups)return {saved:false};
  return this.saveGroups(changes);
 }
 async select(id){
  const row=this.rows.find(row=>row.id===id),owner=this.window;
  if(this.used||this.editing||!owner||!row)throw Error('片段選擇已失效');
  if(row.parameters&&this.parameters){
   const data=this.parameters.fields(id);this.parameterData=data;
   clearTimeout(this.timer);clearInterval(this.targetTimer);
   for(const key of this.keys)this.globalShortcut.unregister?.(key);
   this.keys=[];this.editing=id;
   if(this.platform!=='linux')owner.setFocusable(true);
   owner.show();owner.focus();
   return {...data,editing:true,canPaste:Boolean(this.target)};
  }
  this.used=true;const target=this.target,select=this.onSelect;this.close();
  return select(id,target?{...target,noActivate:true}:null);
 }
 async fill(values,recordId,mode){
  const owner=this.window,id=this.editing;
  if(!owner||!id||this.used||!['preview','copy','paste'].includes(mode)||mode==='paste'&&!this.target)throw Error('片段填寫已失效');
  const {fields,records,needsRecord}=this.parameterData;
  if(!values||typeof values!=='object'||Array.isArray(values)||Object.keys(values).length>50||
    Object.entries(values).some(([key,value])=>!fields.some(field=>field.key===key)||typeof value!=='string'))
   throw Error('範本欄位已變更，請重新開啟片段');
  if(needsRecord&&!records.some(row=>row.id===recordId)||!needsRecord&&recordId)throw Error('請選擇符合範本的工作區紀錄');
  this.used=true;
  try{
   const result=this.parameters.render(id,values,recordId,mode!=='preview');
   if(mode==='preview')return result;
   if(mode==='paste'){
    owner.hide();
    try{await this.parameters.paste({...this.target,noActivate:false});}
    catch(error){if(this.window===owner){owner.show();owner.focus();}throw Error(error.message+'。文字已複製，可手動貼上。');}
   }
   if(this.window===owner)this.close();
   return {copied:true};
  }finally{if(this.window===owner)this.used=false;}
 }
 close(){const owner=this.window;this.window=null;clearTimeout(this.timer);clearTimeout(this.loadTimer);clearInterval(this.targetTimer);for(const key of this.keys||[])this.globalShortcut.unregister?.(key);this.keys=[];this.rows=[];this.target=null;this.editing=null;this.parameterData=null;this.parameters=null;this.editId=undefined;this.onSelect=null;this.onStatus=null;if(owner&&!owner.isDestroyed())owner.destroy();}
}
module.exports={SnippetPicker,captureForPicker};
