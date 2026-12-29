'use strict';

const {contextBridge,ipcRenderer,webUtils}=require('electron');

contextBridge.exposeInMainWorld('logSticker',Object.freeze({
 get:()=>ipcRenderer.invoke('log-sticker-get'),
 draftLink:(version,index,action,point)=>ipcRenderer.invoke('log-sticker-draft-link',version,index,action,point),
 readDraft:()=>ipcRenderer.invoke('log-sticker-draft-read'),
 copyDraft:(version,body)=>ipcRenderer.invoke('log-sticker-draft-copy',version,body),
 saveDraft:(version,body)=>ipcRenderer.invoke('log-sticker-draft-save',version,body),
 attachDraft:(version,paths)=>ipcRenderer.invoke('log-sticker-draft-attach',version,paths),
 pasteDraft:(version,bytes)=>ipcRenderer.invoke('log-sticker-draft-paste',version,bytes),
 pathForFile:file=>webUtils.getPathForFile(file),
 menu:point=>ipcRenderer.invoke('log-sticker-menu',point),
 attachmentMenu:(index,version,location,point)=>ipcRenderer.invoke('log-sticker-attachment-menu',index,version,location,point),
 toggle:point=>ipcRenderer.invoke('log-sticker-toggle',point),
 drag:(phase,dx,dy)=>ipcRenderer.invoke('log-sticker-drag',phase,dx,dy),
 close:()=>ipcRenderer.invoke('log-sticker-close'),
 visit:()=>ipcRenderer.invoke('log-sticker-visit'),
 openItem:()=>ipcRenderer.invoke('log-sticker-open-item'),
 locate:()=>ipcRenderer.invoke('log-sticker-locate'),
 openLink:(index,version,action,location)=>ipcRenderer.invoke('log-sticker-open-link',index,version,action,location),
 onFind:callback=>ipcRenderer.on('log-sticker-find',()=>callback()),
 onUnpin:callback=>ipcRenderer.on('log-sticker-request-unpin',()=>callback()),
 onChanged:callback=>ipcRenderer.on('log-sticker-changed',(_,data)=>callback(data)),
 onError:callback=>ipcRenderer.on('log-sticker-error',(_,message)=>callback(message))
}));

contextBridge.exposeInMainWorld('studioResize',Object.freeze({adjust:(dx,dy)=>ipcRenderer.invoke('studio-resize-window',dx,dy)}));
