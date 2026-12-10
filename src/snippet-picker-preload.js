'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('snippetPicker',Object.freeze({onKey:callback=>ipcRenderer.on('snippet-picker-key',(_,key)=>callback(key)),get:()=>ipcRenderer.invoke('snippet-picker-get'),ready:()=>ipcRenderer.invoke('snippet-picker-ready'),select:id=>ipcRenderer.invoke('snippet-picker-select',id),fill:(values,recordId,mode)=>ipcRenderer.invoke('snippet-picker-fill',values,recordId,mode),close:()=>ipcRenderer.invoke('snippet-picker-close'),groups:changes=>ipcRenderer.invoke('snippet-picker-groups',changes)}));
