'use strict';
const path=require('node:path');
const {pageURL,ownsPage}=require('./ipc-sender');
const ocr=require('./windows-ocr');

// A read-only surface uses the same preview, zoom and OCR controls as drafts.
// No draft owner, file-opening channel or filesystem capability is granted.
function register({handle,ipcMain,WebContentsView,main,secure,settings,assets}){
 let current;
 function dispose(entry){
  if(current!==entry)return;
  current=null;clearTimeout(entry.timer);
  const {host,view}=entry;
  host.removeListener('resize',entry.fit);
  host.removeListener('closed',entry.dispose);
  if(!host.isDestroyed()){
   if(entry.shown){host.contentView.removeChildView(view);host.webContents.focus();}
  }
  if(!view.webContents.isDestroyed())view.webContents.close();
 }
 handle('notes-gallery',async(_,frames,index,scan=false)=>{
  if(current||!Array.isArray(frames)||!frames.length||frames.length>48||!Number.isInteger(index)||!frames[index])throw Error('請重新開啟預覽');
  let total=0;
  const images=frames.map(({source,name})=>{
   if(!ocr.imageData(source)||typeof name!=='string'||name.length>512||(total+=source.length)>128*1024*1024||
    !/^data:image\/(?:png|jpeg|webp|gif|bmp);base64,[a-zA-Z0-9+/]+=*$/.test(source))throw Error('無效的圖片或超過預覽大小限制');
   return {name,source};
  });
  const host=main(),view=new WebContentsView({webPreferences:{preload:path.join(__dirname,'workspace-gallery-preload.js'),contextIsolation:true,nodeIntegration:false,sandbox:true,devTools:false,backgroundThrottling:false}});
  const entry=current={host,view,webContents:view.webContents,isDestroyed:()=>view.webContents.isDestroyed(),
   data:{images,index,scan:scan===true,theme:settings().theme,fontSize:settings().fontSize}};
  entry.fit=()=>{const [width,height]=host.getContentSize();view.setBounds({x:0,y:0,width,height});};
  entry.dispose=()=>dispose(entry);
  view.host=host;view.isDestroyed=entry.isDestroyed;
  secure(view);
  view.setBackgroundColor('#00000000');
  host.once('closed',entry.dispose);host.on('resize',entry.fit);
  view.webContents.once('render-process-gone',entry.dispose);
  try{
   entry.fit();entry.timer=setTimeout(entry.dispose,30000);
   await view.webContents.loadURL(pageURL('draft-notes.html'));
  }catch(e){dispose(entry);throw e;}
 });
 ipcMain.handle('notes-gallery-content',(event,action,lang,data)=>{
  if(!current||!ownsPage(event,current,'draft-notes.html'))throw Error('不受信任的操作來源');
  if(action==='ready'){
   const entry=current;
   if(!entry.shown&&!entry.host.isDestroyed()){
    clearTimeout(entry.timer);entry.fit();entry.host.contentView.addChildView(entry.view);
    entry.shown=true;entry.webContents.focus();
   }
   return;
  }
  if(action==='images')return current.data;
  if(action==='dismiss'){setImmediate(current.dispose);return;}
  if(action==='assets')return assets();
  if(action!=='recognize'||!['auto','eng','chi_tra','chi_sim'].includes(lang)||ocr.imageData(data)?.[1]!=='png')throw Error('OCR 圖片或語言無效');
  const language={auto:'',eng:'en-US',chi_tra:'zh-Hant',chi_sim:'zh-Hans'}[lang];
  return ocr.recognizeData(data,{language,lineBreaks:true});
 });
}
module.exports={register};
