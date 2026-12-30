'use strict';
const { contextBridge, ipcRenderer, webUtils } = require('electron');
// The sandboxed preload keeps this bridge self-contained (no local requires).
const operationListeners=new Set(),activeOperations=new Map();let operationSequence=0;
const operationLabels={
 'move-sources':'核對搬移來源','move-preview':'檢查搬移預覽','move-files':'搬移檔案／資料夾','rename':'批次重新命名','undo':'檢查及復原上一批',
 'preview':'產生命名預覽','add-paths':'讀取來源檔案','choose-files':'選擇及讀取檔案','choose-folder':'讀取資料夾檔案',
 'favorites-import-preview':'檢查路徑與標籤','favorites-import-paths':'匯入收藏連結','favorites-list':'讀取收藏狀態','favorites-remove':'處理收藏移除要求','favorites-manage-tag':'更新標籤與收藏',
 'favorites-add':'加入收藏','favorites-update':'儲存收藏','favorites-add-tags':'更新收藏標籤','floating-collect':'加入收藏位置',
 'favorites-to-rename':'讀取收藏檔案','notes-get':'讀取資料工作區','notes-favorites':'讀取連結位置','studio-search':'搜尋應用程式資料','studio-home':'載入工作台',
 'favorites-choose':'讀取選取位置','favorites-open-locations':'定位檔案位置','favorites-batch-open-confirmed':'開啟已確認檔案','notes-tabular-file':'讀取試算表檔案','notes-tabular-export':'匯出 Excel','floating-quick-action':'開啟快捷動作','export-csv':'匯出檔案預覽','export-settings':'匯出設定','everything-search':'搜尋本機檔案','everything-favorite':'加入搜尋結果','everything-to-rename':'讀取搜尋結果'
};
function notifyOperation(event){for(const listener of operationListeners)try{listener(event);}catch{/* A UI listener must not prevent an operation or its completion. */}}
async function invoke(channel,...args){
 const title=operationLabels[channel]||(/^notes-/.test(channel)&&!/^notes-share-/.test(channel)&&/(?:save|commit|preview|restore|batch|trash|remove|duplicate|template|client-details)/.test(channel)?'處理資料工作區操作':null);
 if(!title)return ipcRenderer.invoke(channel,...args);
 const id=++operationSequence,event={type:'start',id,channel,title,detail:channel==='move-files'?'正在檢查、搬移及校驗，完成後自動關閉。':'處理中，請稍候。完成後自動關閉。'};
 activeOperations.set(id,event);notifyOperation(event);
 try{return await ipcRenderer.invoke(channel,...args,...(['rename','undo'].includes(channel)?[{operationId:id}]:[]));}finally{activeOperations.delete(id);notifyOperation({type:'end',id});}
}
ipcRenderer.on('rename-progress',(_,value)=>{
 if(!value||!Number.isSafeInteger(value.id)||typeof value.title!=='string'||typeof value.detail!=='string')return;const current=activeOperations.get(value.id);if(!current||!['rename','undo'].includes(current.channel))return;
 const next={...current,title:value.title.slice(0,200),detail:value.detail.slice(0,1000)};activeOperations.set(value.id,next);notifyOperation({...next,type:'update'});
});
contextBridge.exposeInMainWorld('operationAPI',Object.freeze({onChange:callback=>{if(typeof callback!=='function')throw new Error('操作監聽無效');operationListeners.add(callback);for(const event of activeOperations.values())try{callback(event);}catch{/* Ignore a failing UI subscriber. */}return ()=>operationListeners.delete(callback);}}));

contextBridge.exposeInMainWorld('renameAPI', Object.freeze({
  exportSettings:input=>invoke('export-settings',input),
  appInfo:()=>invoke('app-info'),
  chooseMoveFolder:filepath=>invoke('choose-move-folder',filepath),
  chooseMoveSources:paths=>invoke('choose-move-sources',paths),
  movePreview:(paths,folder,options)=>invoke('move-preview',paths,folder,options),
  moveSources:(paths,scope)=>invoke('move-sources',paths,scope),
  moveFiles:(paths,folder,expected,options)=>invoke('move-files',paths,folder,expected,options),
  chooseFiles: () => invoke('choose-files'),
  chooseFolder: (recursive) => invoke('choose-folder', recursive),
  addPaths: (paths, recursive) => invoke('add-paths', paths, recursive),
  preview: (paths, rules) => invoke('preview', paths, rules),
  rename: (paths, rules, plan,verification) => invoke('rename', paths, rules, plan,verification),
  undo: () => invoke('undo'),
  history: () => invoke('history'),
  setTheme: (theme) => invoke('set-theme', theme),
  dataLocation:()=>invoke('data-location'),
  openDataLocation:()=>invoke('open-data-location'),
  exportCSV: (paths, rules) => invoke('export-csv', paths, rules),
  showInFolder: (p) => invoke('show-in-folder', p),
  pathForFile: (file) => webUtils.getPathForFile(file)
}));
contextBridge.exposeInMainWorld('favoritesAPI', Object.freeze({
  previewImport:(text,tags)=>invoke('favorites-import-preview',text,tags),
  importPaths:(text,tags,token)=>invoke('favorites-import-paths',text,tags,token),
  copyFloatingPaths:ids=>invoke('floating-copy-paths',ids),
  collectFloating:(paths,tag)=>invoke('floating-collect',paths,tag),
  manageTag:(name,replacement,count,options)=>invoke('favorites-manage-tag',name,replacement,count,options),
  addTags:(ids,tags)=>invoke('favorites-add-tags',ids,tags),
  acknowledgeTags:ids=>invoke('favorites-tags-ack',ids),
  list:()=>invoke('favorites-list'),
  icons:ids=>invoke('favorites-icons',ids),
  add:(paths,tags=[])=>invoke('favorites-add',paths,tags),
  choose:kind=>invoke('favorites-choose',kind),
  update:(ids,changes)=>invoke('favorites-update',ids,changes),
  remove:(ids,options)=>invoke('favorites-remove',ids,options),
  openLocations:ids=>invoke('favorites-open-locations',ids),
  batchOpenConfirmed:ids=>invoke('favorites-batch-open-confirmed',ids),
  bulkOpen:ids=>invoke('favorites-bulk-open',ids),
  copyMany:ids=>invoke('favorites-copy-many',ids),
  open:(id,expectedPath)=>invoke('favorites-open',id,expectedPath),
  show:(id,expectedPath)=>invoke('favorites-show',id,expectedPath),
  copy:id=>invoke('favorites-copy',id),
  chooseLink:(id,filepath)=>invoke('favorites-choose-link',id,filepath),
  toRename:(ids,recursive)=>invoke('favorites-to-rename',ids,recursive),
  contextStatus:()=>invoke('context-menu-status'),
  setContext:enabled=>invoke('context-menu-set',enabled),
  onChanged:callback=>{
    const listener=(_,payload)=>callback(payload);
    ipcRenderer.on('favorites-changed',listener);
    return ()=>ipcRenderer.removeListener('favorites-changed',listener);
  }
}));

contextBridge.exposeInMainWorld('desktopAPI',Object.freeze({openPromptBuilder:()=>invoke('prompt-builder-open'),retryShortcuts:()=>invoke('shortcuts-retry'),toolData:(kind,filters)=>invoke('floating-tool-data',kind,filters),toolAction:(kind,action,value)=>invoke('floating-tool-action',kind,action,value),onMainTool:callback=>ipcRenderer.on('floating-main-tool-open',(_,kind)=>callback(kind)),captureShortcuts:enabled=>invoke('shortcuts-recording',enabled),
 dropFiles:paths=>invoke('floating-drop',paths),
 bulkPreview:(input,revision)=>invoke('notes-bulk-preview',input,revision),bulkCommit:token=>invoke('notes-bulk-commit',token),openDrafts:()=>invoke('draft-open'),quickActionOptions:()=>invoke('quick-action-options'),
 favoritesQuickTags:()=>invoke('favorites-quick-tags'),favoritesQuickPreview:()=>invoke('favorites-quick-preview'),manageFavoriteAction:request=>invoke('favorites-quick-manage',request),saveFavoriteAction:(input,previous)=>invoke('favorites-quick-save',input,previous),
 runQuickAction:(id,anchor)=>invoke('floating-quick-action',id,anchor),
 defaults:()=>invoke('desktop-settings-defaults'),
 runFloatingCommand:id=>invoke('floating-directory-run',id),
 fitFloatingWidth:width=>invoke('floating-content-width',width),
 openFloatingHeaderMenu:anchor=>invoke('floating-header-menu',anchor),
 reorderFloating:(from,to)=>invoke('floating-reorder',from,to),
 patchToolLayout:(kind,patch)=>invoke('desktop-tool-layout-patch',kind,patch),
 toggleFocusMode:()=>invoke('focus-mode-toggle'),
 beginFloatingDrag:mode=>invoke('floating-drag-start',mode),moveFloatingDrag:(token,dx,dy)=>invoke('floating-drag-move',token,dx,dy),endFloatingDrag:token=>invoke('floating-drag-end',token),
 floatingTagOptions:()=>invoke('floating-tag-options'),
 openTraySettings:()=>invoke('tray-open-settings'),openStartupSettings:()=>invoke('startup-open-settings'),startup:()=>invoke('startup-get'),setStartup:enabled=>invoke('startup-set',enabled),hideToTray:()=>invoke('app-hide-to-tray'),
 openFloatingTool:kind=>invoke('floating-open-tool',kind),
 copyLaunchItem:(kind,id)=>invoke('desktop-copy-launch-item',kind,id),
 onLaunchTarget:callback=>ipcRenderer.on('desktop-launch-target',(_,target)=>callback(target)),launchReady:()=>invoke('desktop-launch-ready'),
 diagnosticsStatus:recent=>invoke('diagnostics-status',recent),openDiagnostics:()=>invoke('diagnostics-open'),exportDiagnostics:()=>invoke('diagnostics-export'),clearDiagnostics:()=>invoke('diagnostics-clear'),
 resizeMain:(width,height)=>invoke('desktop-main-size',width,height),onOpenPage:callback=>ipcRenderer.on('open-app-page',(_,page)=>callback(page)),get:()=>invoke('desktop-settings-get'),configure:patch=>invoke('desktop-settings-set',patch),resetSnippetPickerGroups:()=>invoke('snippet-picker-reset-groups'),
 resetWindow:()=>invoke('desktop-reset-window'),showFloating:()=>invoke('floating-show'),hideFloating:()=>invoke('floating-hide'),
 onChanged:callback=>{const listener=(_,payload)=>callback(payload);ipcRenderer.on('desktop-settings-changed',listener);return ()=>ipcRenderer.removeListener('desktop-settings-changed',listener);}
}));

contextBridge.exposeInMainWorld('everythingAPI',Object.freeze({trackingManageTag:input=>invoke('everything-tracking-manage-tag',input),saveFileType:input=>invoke('everything-file-type-save',input),removeFileType:name=>invoke('everything-file-type-remove',name),copyQuery:id=>invoke('everything-copy-query',id),trackingIcons:(id,token,indices)=>invoke('everything-tracking-icons',id,token,indices),trackingList:()=>invoke('everything-tracking-list'),chooseFolders:defaultPath=>invoke('everything-choose-folders',defaultPath),trackingPreview:input=>invoke('everything-tracking-preview',input),copyExpression:input=>invoke('everything-copy-expression',input),trackingSave:input=>invoke('everything-tracking-save',input),trackingRemove:id=>invoke('everything-tracking-remove',id),trackingConfigure:seconds=>invoke('everything-tracking-configure',seconds),trackingRefresh:id=>invoke('everything-tracking-refresh',id),trackingAction:(id,token,indices,action,input)=>invoke('everything-tracking-action',id,token,indices,action,input),onTrackingChanged:callback=>ipcRenderer.on('everything-tracking-changed',()=>callback()),status:()=>invoke('everything-status'),configure:(enabled,instance)=>invoke('everything-configure',enabled,instance),choose:filepath=>invoke('everything-choose',filepath),search:input=>invoke('everything-search',input),cancel:()=>invoke('everything-cancel'),cancelTracking:id=>invoke('everything-cancel',String(id)),favorite:(token,indices,tags)=>invoke('everything-favorite',token,indices,tags),toRename:(token,indices)=>invoke('everything-to-rename',token,indices)}));

contextBridge.exposeInMainWorld('appSearchAPI',Object.freeze({openFloating:query=>invoke('studio-search-floating',query),search:(query,options,transient)=>invoke('studio-search',query,options,transient),copyPath:value=>invoke('studio-search-copy',value),targetOpened:requestId=>invoke('studio-search-target-opened',requestId),onTarget:callback=>{const listener=(_,item)=>callback(item);ipcRenderer.on('studio-search-target',listener);return ()=>ipcRenderer.removeListener('studio-search-target',listener);}}));
contextBridge.exposeInMainWorld('workspaceAPI',Object.freeze({
 onDraftTransition:fn=>ipcRenderer.on('draft-transition',(_,state)=>fn(state)),
 cancelDraftTransition:serial=>invoke('draft-transition-cancel',serial),
 gallery:(frames,index,ocr)=>invoke('notes-gallery',frames,index,ocr),prepareImage:bytes=>invoke('notes-image-prepare',bytes),recordImage:(id,index)=>invoke('notes-record-image',id,index),
 bulkPreview:(input,revision)=>invoke('notes-bulk-preview',input,revision),bulkCommit:token=>invoke('notes-bulk-commit',token),openDrafts:()=>invoke('draft-open'),draftPage:()=>invoke('draft-page'),tagsPage:()=>invoke('draft-tags-page'),checkPackage:filepath=>invoke('notes-check-package',filepath),chooseTableFile:filepath=>invoke('notes-tabular-file',filepath),exportTable:(sheetId,ids,revision)=>invoke('notes-tabular-export',sheetId,ids,revision),tablePreview:input=>invoke('notes-tabular-preview',input),tableCommit:token=>invoke('notes-tabular-commit',token),
 manageBookmarkTag:(name,replacement,expectedCount)=>invoke('notes-bookmark-manage-tag',name,replacement,expectedCount),bookmarks:options=>invoke('notes-bookmarks',options),batchBookmarks:(targets,action,tags,options)=>invoke('notes-bookmark-batch',targets,action,tags,options),setBookmark:(kind,id,enabled)=>invoke('notes-bookmark-set',kind,id,enabled),setBookmarkTags:(kind,id,tags)=>invoke('notes-bookmark-tags',kind,id,tags),
 tools:()=>invoke('notes-tools-get'),renameView:(id,name)=>invoke('notes-view-rename',id,name),saveView:(name,state)=>invoke('notes-view-save',name,state),removeTool:(kind,id)=>invoke('notes-tool-remove',kind,id),saveTemplate:(name,areaId)=>invoke('notes-template-save',name,areaId),applyTemplate:(id,revision)=>invoke('notes-template-apply',id,revision),pin:id=>invoke('notes-pin',id),batchSheets:(entries,revision)=>invoke('notes-batch-sheets',entries,revision),batchAreas:(ids,revision)=>invoke('notes-batch-areas',ids,revision),saveCells:(entries,revision)=>invoke('notes-grid-save',entries,revision),navigation:()=>invoke('notes-navigation'),onNavigate:callback=>ipcRenderer.on('notes-navigate',()=>callback()),onToolsChanged:callback=>ipcRenderer.on('notes-tools-changed',(_,value)=>callback(value)),

 onShareOpenRequest:callback=>ipcRenderer.on('notes-share-open-request',()=>callback()),cancelPreview:token=>invoke('notes-preview-cancel',token),importDetails:(token,key)=>invoke('notes-import-details',token,key),
 shareIgnore:name=>invoke('notes-share-ignore',name),replyShareIdle:(id,idle)=>ipcRenderer.invoke('notes-share-idle',id,idle),onShareIdleQuery:callback=>ipcRenderer.on('notes-share-idle-query',(_,id)=>callback(id)),
 shareInspect:name=>invoke('notes-share-inspect',name),shareStatus:()=>invoke('notes-share-status'),shareSelect:id=>invoke('notes-share-select',id),shareChoose:(profileId,filepath)=>invoke('notes-share-choose',profileId,filepath),shareConfigure:(patch,profileId)=>invoke('notes-share-configure',patch,profileId),shareCheck:profileId=>invoke('notes-share-check',profileId),sharePublish:profileId=>invoke('notes-share-publish',profileId),shareLoad:(name,profileId)=>invoke('notes-share-load',name,profileId),onShareChanged:callback=>{const listener=(_,payload)=>callback(payload);ipcRenderer.on('notes-share-changed',listener);return ()=>ipcRenderer.removeListener('notes-share-changed',listener);},
 chooseLinks:kind=>invoke('notes-choose-links',kind),draftLocation:(filepath,action)=>invoke('notes-draft-location',filepath,action),
 contextMenu:(kind,id,point)=>invoke('notes-context-menu',kind,id,point),addPaths:paths=>invoke('notes-add-paths',paths),choosePaths:kind=>invoke('notes-choose-paths',kind),onContextAction:callback=>{const listener=(_,payload)=>callback(payload);ipcRenderer.on('notes-context-action',listener);return ()=>ipcRenderer.removeListener('notes-context-action',listener);},
 chooseBackup:filepath=>invoke('notes-backup-choose',filepath),restoreBackup:token=>invoke('notes-backup-restore',token),
 get:()=>invoke('notes-get'),template:kind=>invoke('notes-template',kind),saveArea:input=>invoke('notes-area-save',input),removeArea:(id,revision)=>invoke('notes-area-remove',id,revision),duplicateRecord:(id,version)=>invoke('notes-record-duplicate',id,version),copy:input=>invoke('notes-copy',input),sheetPreview:input=>invoke('notes-sheet-preview',input),sheetCommit:(token,confirmRemoval)=>invoke('notes-sheet-commit',token,confirmRemoval),saveSheet:input=>invoke('notes-sheet-save',input),saveRecord:input=>invoke('notes-record-save',input),completeClientDetails:(areaId,revision)=>invoke('notes-client-details',areaId,revision),trashReferences:(entries,includeDetails,revision)=>invoke('notes-trash-references',entries,includeDetails,revision),batchTrash:(entries,includeDetails,revision)=>invoke('notes-batch-trash',entries,includeDetails,revision),trash:(kind,id,version,restore)=>invoke('notes-trash',kind,id,version,restore),
 history:id=>invoke('notes-history',id),restoreHistory:(id,historyId,version)=>invoke('notes-history-restore',id,historyId,version),favorites:()=>invoke('notes-favorites'),openWebsite:(id,fieldId,action,selected)=>invoke('notes-open-website',id,fieldId,action,selected),openLink:(id,index,action)=>invoke('notes-open-link',id,index,action),inspectLinks:paths=>invoke('notes-inspect-links',paths),
 exportPreview:options=>invoke('notes-export-preview',options),exportSave:token=>invoke('notes-export-save',token),chooseImport:filepath=>invoke('notes-import-choose',filepath),importPreview:(mode,resolution)=>invoke('notes-import-preview',mode,resolution),importCommit:(token,options)=>invoke('notes-import-commit',token,options),
 onChanged:callback=>{const listener=(_,payload)=>callback(payload);ipcRenderer.on('notes-changed',listener);return ()=>ipcRenderer.removeListener('notes-changed',listener);}
}));

contextBridge.exposeInMainWorld('homeAPI',Object.freeze({snapshot:()=>invoke('studio-home')}));
contextBridge.exposeInMainWorld('productivityAPI',Object.freeze({
 setupBrowserSnippets:()=>invoke('snippet-browser-setup'),
 get:()=>invoke('productivity-get'),save:(kind,input)=>invoke('productivity-save',kind,input),remove:(kind,id)=>invoke('productivity-remove',kind,id),folder:filepath=>invoke('productivity-folder',filepath),
 repairLocations:(query,filters)=>invoke('productivity-repair-locations',query,filters),repairPreview:(from,to)=>invoke('productivity-repair-preview',from,to),repairApply:(token,keys,ui)=>invoke('productivity-repair-apply',token,keys,ui),
 backupEstimate:documents=>invoke('productivity-backup-estimate',documents),
 backupInspect:name=>invoke('productivity-backup-inspect',name),
 backupTrial:(name,token)=>invoke('productivity-backup-trial',name,token),backupOpenFolder:()=>invoke('productivity-backup-folder'),backupTick:ui=>invoke('productivity-backup-tick',ui),backupDelete:names=>invoke('productivity-backup-delete',names),backupExportMany:names=>invoke('productivity-backup-export-many',names),backupCreate:(ui,options)=>invoke('productivity-backup-create',ui,options),backupExport:name=>invoke('productivity-backup-export',name),backupPreview:(name,filepath)=>invoke('productivity-backup-preview',name,filepath),backupRestore:(token,ui)=>invoke('productivity-backup-restore',token,ui),restoredUI:()=>invoke('productivity-restored-ui'),ackRestored:()=>invoke('productivity-restored-ack'),
 rulesInvalidate:()=>invoke('productivity-rules-invalidate'),rulesChoose:kind=>invoke('productivity-rules-choose',kind),rulesPreview:(id,paths,fileOnly)=>invoke('productivity-rules-preview',id,paths,fileOnly),rulesSearch:(query,page)=>invoke('everything-organize-search',query,page),rulesAction:(token,paths,action)=>invoke('productivity-rules-action',token,paths,action),
 viewData:(config,filters)=>invoke('tool-view-data',config,filters),logDetail:(config,id)=>invoke('tool-view-log-detail',config,id),openOverlay:config=>invoke('tool-view-open',config),onToolOpen:callback=>ipcRenderer.on('tool-view-open',(_,config)=>callback(config)),
 snippetShortcut:(id,shortcut)=>invoke('productivity-snippet-shortcut',id,shortcut),onShortcutSources:callback=>ipcRenderer.on('shortcut-sources-changed',()=>callback()),snippetsBulk:(ids,action,category)=>invoke('productivity-snippets-bulk',ids,action,category),snippetList:()=>invoke('productivity-snippet-list'),snippetText:(id,customer)=>invoke('productivity-snippet-text',id,customer),
 commitSnippets:(before,items,backup)=>invoke('productivity-snippets-commit',before,items,backup),
 exportSnippets:(name,data)=>invoke('productivity-snippets-export',name,data),
 snippetSheet:file=>invoke('productivity-snippet-import-file',webUtils.getPathForFile(file)),
 snippetImportFile:filepath=>invoke('productivity-snippet-import-file',filepath),snippetImportPreview:input=>invoke('productivity-snippet-import-preview',input),snippetImportCommit:token=>invoke('productivity-snippet-import-commit',token),
 recordSnippetUse:id=>invoke('productivity-snippet-used',id),
 onSnippetUsed:callback=>ipcRenderer.on('snippet-usage-changed',(_,value)=>callback(value)),
 snippetCopy:(id,customer)=>invoke('productivity-snippet-copy',id,customer),previewChoose:filepath=>invoke('productivity-preview-choose',filepath),previewLink:(recordId,index)=>invoke('productivity-preview-link',recordId,index),boardMove:(recordId,fieldId,value,revision)=>invoke('productivity-board-move',recordId,fieldId,value,revision)
}));

contextBridge.exposeInMainWorld('stickersAPI',Object.freeze({
 get:()=>invoke('desktop-stickers-get'),
 control:action=>invoke('desktop-stickers-control',action),
 pin:(source,input)=>invoke('desktop-stickers-pin',source,input),
 onChanged:callback=>ipcRenderer.on('desktop-stickers-changed',()=>callback())
}));

contextBridge.exposeInMainWorld('diagnosticsAPI',Object.freeze({report:entry=>ipcRenderer.invoke('diagnostics-report',entry)}));

contextBridge.exposeInMainWorld('remindersAPI',Object.freeze({canPresent:automatic=>invoke('reminders-ready',automatic),list:()=>invoke('reminders-list'),save:input=>invoke('reminders-save',input),remove:id=>invoke('reminders-remove',id),ack:id=>invoke('reminders-ack',id),snooze:(id,minutes)=>invoke('reminders-snooze',id,minutes),onOpen:callback=>ipcRenderer.on('record-reminders-open',(_,value)=>callback(value?.recordId,value?.reminderId,value?.date)),onChanged:callback=>ipcRenderer.on('record-reminders-changed',(_,value)=>callback(value))}));

contextBridge.exposeInMainWorld('workflowAPI',Object.freeze({
 pasteResult:text=>invoke("workflow-snippet-result",text),
 ocrDraft:input=>invoke('workflow-ocr-draft',input),ocrCopy:text=>invoke('workflow-ocr-copy',text),state:()=>invoke('workflow-state'),select:source=>invoke('workflow-select',source),snippetPaste:(id,values,recordId,token)=>invoke('workflow-snippet-paste',id,values,recordId,token),onMove:callback=>{const listener=(_,value)=>callback(value);ipcRenderer.on('workflow-move-state',listener);return ()=>ipcRenderer.removeListener('workflow-move-state',listener);},snippet:(id,values,recordId,copy)=>invoke('workflow-snippet',id,values,recordId,copy),clipboard:(complete=false)=>invoke('workflow-clipboard',complete===true),ocr:(token,language)=>invoke('workflow-ocr',token,language),previewFile:(token,index)=>invoke('workflow-preview-file',token,index),rulesPreview:source=>invoke('workflow-rules-preview',source),rulesDetail:(token,index)=>invoke('workflow-rules-detail',token,index),cancel:()=>invoke('workflow-operation-cancel'),onProgress:callback=>{const listener=(_,value)=>callback(value);ipcRenderer.on('workflow-analysis-progress',listener);ipcRenderer.on('workflow-operation-progress',listener);return ()=>{ipcRenderer.removeListener('workflow-analysis-progress',listener);ipcRenderer.removeListener('workflow-operation-progress',listener);};}
}));


contextBridge.exposeInMainWorld('textCompareAPI',Object.freeze({
 rowMenu:(entries,point)=>invoke('row-context-menu',entries,point),
 copyRow:text=>invoke('row-context-copy',text),
 pick:(slot,location)=>invoke('text-compare-pick',slot,location),
 folder:(side,keepId,lastFolder)=>invoke('text-compare-folder',side,keepId,lastFolder),
 restoreSources:sources=>invoke('text-compare-restore-sources',sources),
 folderFile:(id,name,slot)=>invoke('text-compare-folder-file',id,name,slot),
 usePath:(slot,location,side,keepId)=>invoke('text-compare-path',slot,location,side,keepId),
 drop:(slots,files)=>invoke('text-compare-drop',slots,files.map(file=>webUtils.getPathForFile(file))),
 readClipboard:()=>invoke('text-compare-read-clipboard'),
 cancel:()=>invoke('text-compare-cancel'),
 compare:(sources,ignoreEol,modes,options,inspect=false)=>invoke('text-compare-run',sources,ignoreEol,modes,true,options,inspect),
 startReview:(sources,threeWay=false)=>invoke('text-compare-review-start',sources,threeWay),
 endReview:token=>invoke('text-compare-review-end',token),
 reviewOutput:(token,action,request)=>invoke('text-compare-review-output',token,action,request)
}));

contextBridge.exposeInMainWorld('fileCompareAPI',Object.freeze({
 command:(action,value)=>invoke('file-compare',action,value),
 dropPair:files=>invoke('file-compare','sources',files.map(file=>webUtils.getPathForFile(file))),
 drop:(side,file)=>invoke('file-compare','source',{side,path:webUtils.getPathForFile(file)}),
 onProgress:callback=>{const listener=(_,value)=>callback(value);ipcRenderer.on('file-compare-progress',listener);return ()=>ipcRenderer.removeListener('file-compare-progress',listener);}
}));

contextBridge.exposeInMainWorld('zipUpdateAPI',Object.freeze({
 command:(action,value)=>invoke('zip-update',action,value).catch(error=>{
  throw new Error(error.message.replace(/^Error invoking remote method 'zip-update': (?:Error: )?/,''));
 }),
 drop:file=>invoke('zip-update','drop-zip',webUtils.getPathForFile(file)),
 addDropped:files=>invoke('zip-update','batch-add-paths',files.map(file=>webUtils.getPathForFile(file))),
 onProgress:callback=>{const listener=(_,value)=>callback(value);ipcRenderer.on('zip-update-progress',listener);return ()=>ipcRenderer.removeListener('zip-update-progress',listener);}
}));

contextBridge.exposeInMainWorld('promptBuilderAPI',Object.freeze({
 get:()=>invoke('prompt-builder-data'),update:command=>invoke('prompt-builder-update',command),
 onChanged:callback=>ipcRenderer.on('prompt-builder-changed',(_,value)=>callback(value)),
 onTheme:callback=>ipcRenderer.on('prompt-builder-theme-changed',(_,value)=>callback(value)),
 openOther:()=>invoke('prompt-builder-open'),resetSize:()=>invoke('prompt-builder-reset-size'),
 copy:text=>invoke('prompt-builder-copy',text),readClipboard:()=>invoke('prompt-builder-read-clipboard'),
 chooseRules:(scope,ids)=>invoke('prompt-builder-choose-rules',scope,ids),reloadRules:ids=>invoke('prompt-builder-reload-rules',ids),
 importFile:()=>invoke('prompt-builder-import'),exportFile:(extension,text)=>invoke('prompt-builder-export',extension,text)
}));
