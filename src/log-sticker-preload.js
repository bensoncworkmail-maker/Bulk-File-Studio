'use strict';

const {contextBridge,ipcRenderer,webUtils}=require('electron');

contextBridge.exposeInMainWorld('logSticker',Object.freeze({
 get:()=>ipcRenderer.invoke('log-sticker-get'),
 worksetRecordSummary:id=>ipcRenderer.invoke('log-sticker-workset-record-summary',id),
 openWorksetRecordUrl:(id,fieldId,ref)=>ipcRenderer.invoke('log-sticker-workset-record-url',id,fieldId,ref),
 openWorkset:()=>ipcRenderer.invoke('log-sticker-workset-open'),
 copyWorksetPaths:()=>ipcRenderer.invoke('log-sticker-workset-copy-paths'),
 openWorksetRecord:id=>ipcRenderer.invoke('log-sticker-workset-record-open',id),
 worksetPathTypes:()=>ipcRenderer.invoke('log-sticker-workset-path-types'),
 readDraft:()=>ipcRenderer.invoke('log-sticker-draft-read'),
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
 onChanged:callback=>ipcRenderer.on('log-sticker-changed',(_,data)=>callback(data)),
 onError:callback=>ipcRenderer.on('log-sticker-error',(_,message)=>callback(message))
}));
