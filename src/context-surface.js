'use strict';
// Privileged menus live in a separate sandbox. The application renderer cannot
// click a command, choose a clipboard grant or provide markup for this surface.
const path=require('node:path');
const active=new WeakMap(),secured=new WeakSet();
const keys={'搜尋':'Ctrl+F','搜尋選取文字':'Ctrl+F','跳至行號':'Ctrl+G','複製選取文字':'Ctrl+C',
 '上一處差異':'Alt+↑','下一處差異':'Alt+↓','套用至左側':'Alt+←','套用至右側':'Alt+→'};
const validCaption=s=>typeof s==='string'&&/^(左側|右側)( · (目標現有|ZIP 新版))? · (第 \d{1,9} 行|無對應行|已選 \d{1,9} 行)( · 區塊 \d{1,9})?$/.test(s)?s:'文字比較';
function popup(Menu,items,win,point={},caption='更多操作',done=()=>{}){
 const {WebContentsView}=require('electron');
 const native=()=>{
  const menu=Menu.buildFromTemplate(items);
  menu.popup({window:win,callback:done});
  return menu;
 };
 if(!WebContentsView||!win.contentView)return native();
 active.get(win)?.closePopup();
 const view=new WebContentsView({webPreferences:{partition:'bfs-context-surface',sandbox:true,contextIsolation:true,nodeIntegration:false,devTools:false}});
 const web=view.webContents;
 if(!secured.has(web.session)){
  require('./offline-policy').installOfflinePolicy(web.session,__dirname);
  secured.add(web.session);
 }
 view.setBackgroundColor('#00000000');
 web.setWindowOpenHandler(()=>({action:'deny'}));
 web.on('will-navigate',e=>e.preventDefault());
 web.on('will-attach-webview',e=>e.preventDefault());
 const [width,height]=win.getContentSize(),zoom=win.webContents.getZoomFactor();
 view.setBounds({x:0,y:0,width,height});
 let settled=false,added=false;
 const closePopup=()=>finish(-1);
 const menu={closePopup};
 function finish(i){
  if(settled)return;
  settled=true;
  const command=Number.isInteger(i)&&i>=0&&added&&web.isFocused()&&win.isFocused()?items[i]:null;
  for(const key of ['blur','resize','closed','hide'])win.removeListener(key,closePopup);
  win.webContents.removeListener('did-start-navigation',closePopup);
  active.delete(win);
  if(!win.isDestroyed()&&added){
   win.contentView.removeChildView(view);
   if(win.isFocused())win.webContents.focus();
  }
  if(!web.isDestroyed())web.close();
  try{if(command&&command.enabled!==false)command.click?.();}finally{done();}
 }
 active.set(win,menu);
 for(const key of ['blur','resize','closed','hide'])win.once(key,closePopup);
 win.webContents.once('did-start-navigation',closePopup);
 web.once('render-process-gone',closePopup);
 web.once('destroyed',closePopup);
 const coordinate=value=>Number.isFinite(value)?Math.round(value):12;
 const model={x:coordinate(point.x),y:coordinate(point.y),caption,items:items.map(item=>item.type==='separator'?null:{
  label:item.label,disabled:item.enabled===false,checked:item.checked,shortcut:keys[item.label]
 })};
 // Only computed colour values cross from the host, never HTML or command IDs.
 const theme=win.webContents.executeJavaScript(`['--panel','--line','--muted','--text','--accent','--surface-2','--tint'].map(k=>getComputedStyle(document.body).getPropertyValue(k).trim())`);
 Promise.all([web.loadFile(path.join(__dirname,'context-surface.html')),theme]).then(async([,colors])=>{
  if(settled)return;
  if(!win.isFocused())return closePopup();
  web.setZoomFactor(zoom);
  model.colors=Array.isArray(colors)?colors.map(c=>typeof c==='string'&&/^(#[0-9a-f]{3,8}|rgba?\([\d., %]+\))$/i.test(c)?c:null):[];
  win.contentView.addChildView(view);added=true;
  web.focus();web.once('blur',closePopup);
  const choice=await web.executeJavaScript('showActions('+JSON.stringify(model)+')');
  finish(choice);
 }).catch(closePopup);
 return menu;
}
module.exports={popup,validCaption};
