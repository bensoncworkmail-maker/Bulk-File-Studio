'use strict';
const {contextBridge,ipcRenderer,webUtils}=require('electron');
contextBridge.exposeInMainWorld('captureAPI',Object.freeze({get:()=>ipcRenderer.invoke('floating-capture-get'),onChoicesChanged:callback=>{const listener=()=>callback();ipcRenderer.on('floating-capture-choices-changed',listener);return ()=>ipcRenderer.removeListener('floating-capture-choices-changed',listener);},preview:input=>ipcRenderer.invoke('floating-capture-preview',input),save:input=>ipcRenderer.invoke('floating-capture-save',input),choose:kind=>ipcRenderer.invoke('floating-capture-choose',kind),pathForFile:file=>webUtils.getPathForFile(file),addAttachments:paths=>ipcRenderer.invoke('floating-capture-attach',paths),clearAttachments:()=>ipcRenderer.invoke('floating-capture-clear'),commit:token=>ipcRenderer.invoke('floating-capture-commit',token),close:()=>ipcRenderer.invoke('floating-capture-close')}));

contextBridge.exposeInMainWorld('diagnosticsAPI',Object.freeze({report:entry=>ipcRenderer.invoke('diagnostics-report',entry)}));

contextBridge.exposeInMainWorld('studioResize',Object.freeze({adjust:(dx,dy)=>ipcRenderer.invoke('studio-resize-window',dx,dy)}));
