'use strict';
const {contextBridge,ipcRenderer}=require('electron');
const read=(...args)=>ipcRenderer.invoke('notes-gallery-content',...args);
contextBridge.exposeInMainWorld('draftAPI',{
 ready:()=>read('ready'),gallery:()=>read('images'),dismiss:()=>read('dismiss'),
 scanAssets:()=>read('assets'),recognize:(lang,data)=>read('recognize',lang,data),
 onSurface(){},onSelect(){},onClose(){},onSettings(){},onStickerPins(){},onStickerBodySaved(){}
});
