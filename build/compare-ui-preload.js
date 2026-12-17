'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('benchCommand',(action,value)=>ipcRenderer.invoke('benchmark',action,value));
