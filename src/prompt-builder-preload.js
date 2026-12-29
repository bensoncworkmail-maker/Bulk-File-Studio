'use strict';
const {contextBridge,ipcRenderer}=require('electron');
const invoke=(channel,...args)=>ipcRenderer.invoke('prompt-builder-'+channel,...args);
contextBridge.exposeInMainWorld('promptBuilderAPI',Object.freeze({
 prepared:()=>invoke('prepared'),pickSnippet:()=>invoke('pick-snippet'),
 onDesign:callback=>ipcRenderer.on('prompt-builder-design',(_,value)=>callback(value)),
 get:()=>invoke('data'),update:command=>invoke('update',command),
 onChanged:callback=>ipcRenderer.on('prompt-builder-changed',(_,value)=>callback(value)),
 onTheme:callback=>ipcRenderer.on('prompt-builder-theme-changed',(_,value)=>callback(value)),
 close:()=>invoke('close'),openOther:()=>invoke('page','page'),openSettings:()=>invoke('page','settings'),
 copy:text=>invoke('copy',text),readClipboard:()=>invoke('read-clipboard'),
 chooseRules:(scope,ids)=>invoke('choose-rules',scope,ids),reloadRules:ids=>invoke('reload-rules',ids),
 importFile:()=>invoke('import'),exportFile:(extension,text)=>invoke('export',extension,text)
}));
