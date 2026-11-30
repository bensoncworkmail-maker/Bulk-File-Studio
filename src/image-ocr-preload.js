'use strict';
const {ipcRenderer}=require('electron');

if(process.isMainFrame&&!location.pathname.endsWith('/log-sticker.html')){
 window.addEventListener('contextmenu',event=>{
  const image=event.target;
  if(event.defaultPrevented||!(image instanceof HTMLImageElement)||image.hasAttribute('data-result-index')||!image.naturalWidth)return;
  const source=image.currentSrc||image.src;
  if(!/^data:image\/(png|jpeg|bmp|gif|webp);base64,/.test(source))return;
  event.preventDefault();
  ipcRenderer.invoke('image-ocr-menu',source,{x:event.clientX,y:event.clientY}).catch(()=>{});
 });
}
