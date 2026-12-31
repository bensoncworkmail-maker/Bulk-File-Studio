'use strict';

const {contextBridge,ipcRenderer,webUtils}=require('electron');

contextBridge.exposeInMainWorld('logSticker',Object.freeze({
 ready:()=>ipcRenderer.invoke('log-sticker-ready'),
 draftPath:(version,index,action,point)=>ipcRenderer.invoke('log-sticker-draft-path',version,index,action,point),
 get:()=>ipcRenderer.invoke('log-sticker-get'),
 draftLink:(version,index,action,point)=>ipcRenderer.invoke('log-sticker-draft-link',version,index,action,point),
 readDraft:()=>ipcRenderer.invoke('log-sticker-draft-read'),
 copyDraft:(version,body,detail)=>ipcRenderer.invoke('log-sticker-draft-copy',version,body,detail),
 saveDraft:(version,body,detail)=>ipcRenderer.invoke('log-sticker-draft-save',version,body,detail),
 attachDraft:(version,paths,detail)=>ipcRenderer.invoke('log-sticker-draft-attach',version,paths,detail),
 pasteDraft:(version,bytes,detail)=>ipcRenderer.invoke('log-sticker-draft-paste',version,bytes,detail),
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
 setDisplay:(version,kind,index,value)=>ipcRenderer.invoke('log-sticker-draft-display',version,kind,index,value),
 onLinkCommand:callback=>ipcRenderer.on('log-sticker-link-command',(_,version,kind,index,command)=>callback(version,kind,index,command)),
 onImageCommand:callback=>ipcRenderer.on('log-sticker-image-command',(_,index,version,action)=>callback(index,version,action)),
 onFind:callback=>ipcRenderer.on('log-sticker-find',()=>callback()),
 onPrepareClose:callback=>ipcRenderer.on('log-sticker-prepare-close',(_,token)=>callback(token)),
 onReleaseClose:callback=>ipcRenderer.on('log-sticker-release-close',(_,token)=>callback(token)),
 closeReady:(token,ready)=>ipcRenderer.invoke('log-sticker-close-ready',token,ready),
 onUnpin:callback=>ipcRenderer.on('log-sticker-request-unpin',()=>callback()),
 onChanged:callback=>ipcRenderer.on('log-sticker-changed',(_,data)=>callback(data)),
 onError:callback=>ipcRenderer.on('log-sticker-error',(_,message)=>callback(message))
}));

contextBridge.exposeInMainWorld('studioResize',Object.freeze({adjust:(dx,dy)=>ipcRenderer.invoke('studio-resize-window',dx,dy)}));
