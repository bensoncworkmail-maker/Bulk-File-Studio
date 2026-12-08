'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('promptBuilderAPI',Object.freeze({
 theme:()=>ipcRenderer.invoke('prompt-builder-theme'),
 copy:text=>ipcRenderer.invoke('prompt-builder-copy',text),
 readClipboard:()=>ipcRenderer.invoke('prompt-builder-read-clipboard'),
 importFile:()=>ipcRenderer.invoke('prompt-builder-import'),
 exportFile:(extension,text)=>ipcRenderer.invoke('prompt-builder-export',extension,text)
}));
