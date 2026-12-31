'use strict';
const {pageURL,ownsPage}=require('./ipc-sender');
const path=require('node:path'),crypto=require('node:crypto'),{captureBounds}=require('./floating-capture'),{fitBounds}=require('./desktop-state');
class FloatingSearch{
 constructor(options){Object.assign(this,options);this.window=null;this.current=null;this.query='';this.version=0;this.anchor=null;this.visitRequest=null;}
 owns(event){return ownsPage(event,this.window,'floating-search.html');}
 open(query='',{anchor=null}={}){
  if(!this.settings().floatingGlobalSearch)throw new Error('浮動全域搜尋已停用，請至設定啟用');if(typeof query!=='string'||query.length>256)throw new Error('搜尋文字最多 256 字元');this.query=query;this.current=null;
  this.anchor=anchor;++this.version;
  if(this.window&&!this.window.isDestroyed()){if(this.anchor)this.window.setBounds(this.anchoredBounds());this.window.webContents.send('floating-search-query',this.data());this.window.show();this.window.focus();return {opened:true};}
  const prefs=this.settings(),parent=this.parent(),win=new this.BrowserWindow({...(this.anchor?this.anchoredBounds():captureBounds(parent.getNormalBounds(),this.screen.getAllDisplays(),{width:prefs.floatingSearchWidth,height:prefs.floatingSearchHeight})),parent,modal:false,show:false,skipTaskbar:true,alwaysOnTop:prefs.floatingOnTop,autoHideMenuBar:true,title:'Bulk File Studio · 全域搜尋',backgroundColor:prefs.theme==='light'?'#f7f9fe':'#11192a',webPreferences:{preload:path.join(__dirname,'floating-search-preload.js'),contextIsolation:true,sandbox:true,nodeIntegration:false,devTools:false}});this.window=win;
  try{this.secureWindow(win);this.remember?.(win);win.on('ready-to-show',()=>{if(this.window===win){win.show();win.focus();}});win.on('closed',()=>{if(this.window===win){this.window=null;this.current=null;++this.version;}});win.loadURL(pageURL('floating-search.html'));return {opened:true};}catch(error){this.destroy();throw error;}
 }
 data(){const prefs=this.settings();return {query:this.query,theme:prefs.theme,fontSize:prefs.fontSize,version:this.version,anchored:Boolean(this.anchor),rememberConditions:prefs.floatingSearchRememberConditions!==false,customMode:require('./search-display').normalize(prefs.searchDisplay).custom,lastState:require('./floating-search-state').normalize(prefs.floatingSearchLastState),tablePresets:require('./floating-search-state').tablePresets(prefs.floatingSearchTablePresets),filtersExpanded:prefs.floatingSearchFiltersExpanded===true,datePresets:require('./search-date-presets').normalize(prefs.floatingSearchDatePresets),criteria:require('./search-criteria').normalize(prefs.globalSearchCriteria),tables:this.tables?.()||[]};}
 saveState(value){const clean=require('./floating-search-state').normalize(value,true);return this.saveConditions?.(clean)||{saved:false};}
 anchoredBounds(){const prefs=this.settings(),anchor=this.anchor,displays=this.screen.getAllDisplays(),area=displays.find(display=>anchor.x>=display.workArea.x&&anchor.x<display.workArea.x+display.workArea.width&&anchor.y>=display.workArea.y&&anchor.y<display.workArea.y+display.workArea.height)?.workArea||displays[0].workArea,width=prefs.floatingSearchWidth,height=prefs.floatingSearchHeight,y=anchor.y+height>area.y+area.height?Math.max(area.y,anchor.y-height-anchor.height):anchor.y;return fitBounds({x:anchor.x,y,width,height},displays,{width,height,minWidth:340,minHeight:170});}
 close(){const focus=this.window?.isFocused?.();this.destroy();if(focus)this.returnFocus?.();}
 search(query,options={}){
  if(!options||typeof options!=='object'||Array.isArray(options))throw new Error('搜尋選項無效');if(options.version!==undefined&&options.version!==this.version)throw new Error('搜尋文字已更新，請稍候');this.current=null;if(!this.settings().floatingGlobalSearch)throw new Error('浮動全域搜尋已停用');
  const sources=['records','paths','favorites','tags','structure'],kind=sources.includes(options.kind)?options.kind:null,offset=Number.isSafeInteger(options.offset)&&options.offset>=0?options.offset:0;
  const criteria=require('./search-criteria').normalize(options.criteria??this.settings().globalSearchCriteria,true);
  const result=this.run(query,{floating:true,criteria,...(['relevance','recent','az','za'].includes(options.sort)?{sort:options.sort}:{}),sources:kind?[kind]:sources,limit:25,offsets:kind?{[kind]:offset}:{},includeRelated:options.includeRelated===true,includeAreas:false,showEmpty:Boolean(criteria.modifiedFrom||criteria.modifiedTo||criteria.tableMode==='selected'||sources.some(source=>!criteria.sources.includes(source))),snippetLength:120});this.query=query;const token=crypto.randomUUID();this.current={token,result,expires:Date.now()+600000};return {...result,token,limit:25};
 }
 async action(token,section,index,action){
  const current=this.current;if(!this.settings().floatingGlobalSearch||!current||token!==current.token||current.expires<Date.now())throw new Error('搜尋結果已更新，請重新搜尋');if(!Number.isSafeInteger(index)||index<0)throw new Error('搜尋項目無效');const item=current.result.sections.find(value=>value.kind===section)?.items[index];if(!item)throw new Error('搜尋項目無效');
  if(item.kind==='record'&&action&&typeof action==='object'&&Number.isSafeInteger(action.index)&&action.index>=0){
   const key=action.copy;
   if(!['fields','preview','files'].includes(key))throw new Error('欄位無效');
   const field=item[key]?.[action.index];
   const text=key==='files'?field?.path:field?.copy===true?field.value:null;
   if(typeof text!=='string'||!text||text.length>4096)throw new Error('欄位不可複製或已移除');
   await this.copy(text);return {message:key==='files'?'已複製路徑。':'已複製欄位。'};
  }
  if(action==='visit'&&['record','sheet','favorite','tag'].includes(item.kind)){
   const requestId=this.settings().floatingSearchCloseOnVisit===true?crypto.randomUUID():null;
   this.visitRequest=null;
   this.visit(item,requestId);
   if(requestId)this.visitRequest={id:requestId,current};
   return {message:'已要求主視窗開啟；若有未儲存內容，請先完成或取消編輯。'};
  }
  if(action==='copy'&&['path','favorite'].includes(item.kind)){await this.copy(item.path);return {message:'已複製路徑。'};}
  if(!['open','show'].includes(action)||!['favorite','path'].includes(item.kind))throw new Error('此結果不支援這個操作');const id=item.kind==='favorite'?item.id:item.favoriteId;if(!id)throw new Error('文字位置須先連結收藏，才能開啟或定位');
  const favorite=this.favorites.get(id,true);if(favorite.path!==item.path)throw new Error('收藏位置已變更，請重新搜尋');await this.fileAction(action,favorite);return {message:action==='open'?'已開啟。':'已定位。'};
 }
 targetOpened(requestId){
  const pending=this.visitRequest;
  if(!pending||pending.id!==requestId||pending.current!==this.current)return false;
  this.visitRequest=null;
  if(this.settings().floatingSearchCloseOnVisit!==true)return false;
  this.destroy();
  return true;
 }
 invalidate(){this.visitRequest=null;this.current=null;if(this.window&&!this.window.isDestroyed())this.window.webContents.send('floating-search-invalidated',{});}
 updateSettings(){if(!this.settings().floatingGlobalSearch){this.destroy();return;}if(this.window&&!this.window.isDestroyed()){this.window.setAlwaysOnTop(this.settings().floatingOnTop);this.window.webContents.send('floating-search-theme',this.data());}}
 destroy(){const win=this.window;this.visitRequest=null;this.window=null;this.current=null;++this.version;if(win&&!win.isDestroyed())win.destroy();}
}
module.exports={FloatingSearch};
