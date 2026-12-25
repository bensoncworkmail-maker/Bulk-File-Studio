'use strict';
const {contextBridge,ipcRenderer,webUtils}=require('electron');
const invoke=(name,...args)=>ipcRenderer.invoke('draft-'+name,...args);
contextBridge.exposeInMainWorld('draftAPI',{
 panelRead:id=>invoke('panelRead',id),
 savePanel:(id,version,patch)=>invoke('savePanel',id,version,patch),
 duplicate:(id,version,patch)=>invoke('duplicate',id,version,patch),
 choose:(id,version,folder,method,index)=>invoke('choose',id,version,folder,method,index),
 inspect:(id,version,index,action)=>invoke('inspect',id,version,index,action),
 output:(id,version,options)=>invoke('output',id,version,options),
 setPanel:patch=>invoke('setPanel',patch),
 recordReminder:id=>invoke('recordReminder',id),
 schedule:()=>invoke('schedule'),
 updateReminder:(id,patch)=>invoke('updateReminder',id,patch),
 onSelect:callback=>ipcRenderer.on('draft-select',(_,id)=>callback(id)),
 data:()=>invoke('data'),configure:patch=>invoke('configure',patch),export:(id,version,extension)=>invoke('export',id,version,extension),preview:(id,index)=>invoke('preview',id,index),remind:(id,version,input)=>invoke('remind',id,version,input),
 read:id=>invoke('read',id),
 pinSticker:(id,version,pinned)=>invoke('sticker-pin',id,version,pinned),
 onStickerBodySaved:callback=>ipcRenderer.on('draft-sticker-body-saved',(_,value)=>callback(value)),
 onStickerPins:callback=>ipcRenderer.on('draft-stickers-changed',(_,ids)=>callback(ids)),
 newDraft:()=>invoke('new'),
 save:(id,version,text)=>invoke('save',id,version,text),
 attach:(id,version,paths,mode)=>invoke('attach',id,version,paths,mode),
 paste:(id,version,bytes)=>invoke('paste',id,version,bytes),
 image:(id,index)=>invoke('image',id,index),
 remove:(id,version,index)=>invoke('remove',id,version,index),
 deleteDraft:(id,version)=>invoke('delete',id,version),
 masters:sheetId=>invoke('masters',sheetId),
 send:(id,version,sheetId,masterId,withReminder,mapping,attachmentMode,after)=>invoke('send',id,version,sheetId,masterId,withReminder,mapping,attachmentMode,after),
 close:()=>invoke('close'),
 cancelClose:()=>invoke('cancel-close'),
 onClose:callback=>ipcRenderer.on('draft-close-request',()=>callback()),onSettings:callback=>ipcRenderer.on('draft-settings-changed',(_,settings)=>callback(settings)),
 pathForFile:file=>webUtils.getPathForFile(file)
});
