'use strict';
const {openFileInput}=require('./open-file-input');
const {inspectPath}=require('./favorites-store');
const {withIntranetPaths,isUNC}=require('./intranet-path');
const {locationPath,inspectLocation,inspectIntranetLocation,assertOpenableLocation}=require('./notes-location-links');
const fs=require('node:fs'),path=require('node:path'),M=require('./notes-model'),{ProductivityStore,writeJSON}=require('./productivity-store'),{ProfileService,readJSON}=require('./profile-service'),{PathRepair}=require('./path-repair'),{FileRules}=require('./file-rules'),{DocumentPreview}=require('./document-preview'),{assertLocalPath}=require('./offline-policy');
function registerProductivity(options){
 const {handle,root,notes,favorites,tools,desktop,reminders,dialog,parent,clipboard,BrowserWindow,fileOperation,changed,notifyFavorites,navigate,openPath,blocked,pauseSharing,reload}=options;
 const store=new ProductivityStore(path.join(root,'productivity.json')),profile=new ProfileService({root,notes,favorites,tools,productivity:store,desktop,reminders,onIncomplete:options.onIncomplete,reload:()=>{store.reload();reload();}}),repair=new PathRepair(profile),rules=new FileRules({store,favorites}),preview=new DocumentPreview({BrowserWindow,root:path.join(root,'document-preview-cache'),parent,screen:options.screen,size:options.previewSize,remember:options.rememberPreview,setupImageMenu:options.setupImageMenu});let chooser=0;
 const destinations=new(require('./workflow-store').WorkflowStore)(path.join(root,'workflow-state.json'));const recent=()=>destinations.read().recentFolders[0];const remember=folder=>{if(inspectPath(folder).type!=='folder')throw Error('請選擇資料夾');destinations.change(data=>{data.recentFolders=[folder,...data.recentFolders.filter(value=>value!==folder)].slice(0,12);});return folder;};
 function ensure(ignoreBusy=false){if(blocked(ignoreBusy))throw new Error('另一項操作或浮動表單仍在使用，請先完成');}
 const schedule=new(require('./scheduled-backup').ScheduledBackup)({filename:path.join(root,'backup-schedule.json'),settings:()=>desktop().settings,backup:(ui,label)=>profile.backup(ui,label)});
 function state(){return {preferences:desktop().settings,backupFolder:profile.folder,backupScheduleLast:schedule.last,data:store.get(),workspace:notes().get(),favorites:favorites.list(),reminders:reminders().list(),backups:profile.history(),worksetPins:(tools().get().fileStickerPins||[]).filter(pin=>pin.kind==='workset').map(pin=>pin.id)};}
 const confirm=async(title,message,detail,owner=parent())=>{const result=await dialog.showMessageBox(owner,{type:'warning',title,message,detail,buttons:['確認','取消'],defaultId:1,cancelId:1,noLink:true});return result.response===0&&!owner.isDestroyed();};
 handle('productivity-get',()=>state());
 function saveSnippet(input){
  ensure();
  const result=store.save('snippets',{name:input.name,category:input.category,body:input.body});
  options.overlayChanged?.();
  return result;
 }
 handle('productivity-save',(_,kind,input)=>{ensure();if(kind==='worksets'){const doc=notes().get().document;for(const id of input.recordIds||[])if(!doc.records.some(record=>record.id===id&&M.live(doc,record)))throw new Error('工作集紀錄已移除');for(const id of input.favoriteIds||[])favorites.get(id);}if(kind==='worksets')for(const p of input.paths||[])locationPath(p);const before=store.get();if(kind==='snippets')options.validateShortcuts?.([...before.snippets.filter(value=>value.id!==input.id),{...input}]);const result=store.save(kind,input);if(kind==='worksets'&&input.id)options.worksetChanged?.(input.id);try{if(kind==='snippets'){options.shortcutsChanged?.();options.overlayChanged?.();}}catch(error){store.replace(before);options.shortcutsChanged?.();throw error;}return result;});
 handle('productivity-remove',(_,kind,id)=>{ensure();const before=store.get(),result=store.remove(kind,id);try{if(kind==='worksets')options.worksetChanged?.(id,true);if(kind==='snippets'){options.shortcutsChanged?.();options.overlayChanged?.();}}catch(error){store.replace(before);if(kind==='snippets')options.shortcutsChanged?.();throw error;}return result;});
 handle('productivity-snippets-bulk',(_,ids,action,category)=>{ensure();if(!Array.isArray(ids)||!ids.length||ids.length>500||new Set(ids).size!==ids.length)throw new Error('請選取 1–500 個文字片段');const before=store.get();if(ids.some(id=>!before.snippets.some(item=>item.id===id)))throw new Error('文字片段已變更，請重新整理');if(!['delete','category'].includes(action))throw new Error('批次動作無效');const next=structuredClone(before);next.snippets=action==='delete'?next.snippets.filter(item=>!ids.includes(item.id)):next.snippets.map(item=>ids.includes(item.id)?{...item,category}:item);store.replace(next);try{options.shortcutsChanged?.();options.overlayChanged?.();}catch(error){store.replace(before);options.shortcutsChanged?.();throw error;}return store.get();});
 handle('productivity-folder',async(_,dropped)=>{const filepath=await openFileInput(dialog,parent(),{title:'選取本機／已對應磁碟資料夾',defaultPath:recent(),properties:['openDirectory']},dropped);if(filepath&&dropped!==undefined&&inspectPath(filepath).type!=='folder')throw new Error('請拖放一個資料夾');return !filepath?null:remember(assertLocalPath(filepath));});
 handle('productivity-repair-preview',(_,from,to)=>{ensure();return repair.preview(from,to);});
 handle('productivity-repair-apply',(_,token,keys,ui)=>{ensure();return fileOperation(async()=>{if(!await confirm('批次修復路徑','更新 '+(keys?.length||0)+' 個收藏／紀錄位置？','只改連結與獨立路徑欄位，不搬移原始檔案。修復前會自動建立完整備份。'))return {canceled:true};ensure(true);const result=await repair.apply(token,keys,ui);changed(notes().get());notifyFavorites();return result;});});
 handle('productivity-backup-folder',async()=>{assertLocalPath(profile.folder);fs.mkdirSync(profile.folder,{recursive:true});const error=await openPath(profile.folder);if(error)throw new Error(error);return {opened:true};});
 handle('productivity-backup-trial',(_,name,token)=>{ensure();if(name)return profile.trial(readJSON(profile.historyPath(name)));const pending=profile.pending;if(!pending||pending.token!==token||pending.kind!=='restore'||pending.expires<Date.now())throw Error('請先重新預覽備份');return profile.trial(pending.data);});
 handle('productivity-backup-create',(_,ui,options)=>{ensure();return profile.backup(ui,'手動備份',options||{});});
 handle('productivity-backup-tick',(_,ui)=>{if(blocked())return {created:false,skipped:true,reason:'busy',last:schedule.last};return schedule.tick(ui);});
 function backupNames(names){if(!Array.isArray(names)||!names.length||names.length>500||new Set(names).size!==names.length)throw new Error('請選取 1–500 份備份');return names.map(name=>({name,path:profile.historyPath(name)}));}
 handle('productivity-backup-delete',async(_,names)=>{ensure();const files=backupNames(names);if(!await confirm('刪除完整備份','永久刪除 '+files.length+' 份所選備份？',files.map(item=>item.name).join('\n')))return {canceled:true};ensure();return profile.deleteHistory(names);});
 handle('productivity-backup-export-many',async(_,names)=>{const files=backupNames(names);const choice=await dialog.showOpenDialog(parent(),{title:'選取備份匯出資料夾',defaultPath:recent(),properties:['openDirectory']});if(choice.canceled)return {canceled:true};const destination=remember(assertLocalPath(choice.filePaths[0])),failures=[];let count=0;for(const file of files){try{const data=readJSON(file.path),target=path.join(destination,file.name);assertLocalPath(target);fs.writeFileSync(target,JSON.stringify(data),{flag:'wx',mode:0o600});count++;}catch(error){failures.push(file.name+'：'+error.message);}}return {count,failures,path:destination};});
 handle('productivity-backup-export',async(_,name)=>{const source=profile.historyPath(name),data=readJSON(source),result=await dialog.showSaveDialog(parent(),{title:'匯出完整備份',defaultPath:recent()?path.join(recent(),name):name,filters:[{name:'Studio 完整備份',extensions:['bfsbackup']}]});if(result.canceled)return {canceled:true};if(path.extname(result.filePath).toLowerCase()!=='.bfsbackup')throw new Error('完整備份請使用 .bfsbackup 副檔名');writeJSON(assertLocalPath(result.filePath),data);remember(path.dirname(result.filePath));return {path:result.filePath};});
 handle('productivity-backup-preview',async(_,name,dropped)=>{ensure();const request=++chooser;profile.pending=null;if(name)return profile.preview(readJSON(profile.historyPath(name)));const filepath=await openFileInput(dialog,parent(),{title:'選取完整備份',filters:[{name:'Studio 完整備份',extensions:['bfsbackup']}],properties:['openFile']},dropped);if(request!==chooser)throw new Error('備份選擇已變更');if(!filepath)return {canceled:true};if(dropped!==undefined&&path.extname(filepath).toLowerCase()!=='.bfsbackup')throw new Error('請拖放 .bfsbackup 完整備份');return profile.preview(readJSON(filepath));});
 handle('productivity-backup-restore',(_,token,ui)=>{ensure();return fileOperation(async()=>{if(!await confirm('完整還原','以預覽的備份取代目前資料？','會先備份目前狀態。共享將停用，請還原後核對路徑並手動重新啟用；原始文件不會被覆蓋。'))return {canceled:true};if(blocked(true))throw new Error('浮動表單或共享作業仍在執行');pauseSharing();const result=profile.restore(token,ui);changed(notes().get());notifyFavorites();return result;});});
 handle('productivity-restored-ui',()=>{try{return readJSON(path.join(root,'restored-ui.json'));}catch(error){if(error.code==='ENOENT')return null;throw error;}});
 handle('productivity-restored-ack',()=>{try{fs.unlinkSync(assertLocalPath(path.join(root,'restored-ui.json')));}catch(error){if(error.code!=='ENOENT')throw error;}return true;});
 handle('productivity-rules-choose',async(_,kind='files')=>{
  ensure();if(!['files','folders'].includes(kind))throw Error('來源類型無效');
  const folders=kind==='folders',result=await dialog.showOpenDialog(parent(),{title:folders?'加入整理來源資料夾':'加入整理來源檔案',properties:[folders?'openDirectory':'openFile','multiSelections']});
  return result.canceled?[]:result.filePaths;
 });
 handle('productivity-rules-preview',async(_,id,paths)=>{ensure();if(!Array.isArray(paths)||!paths.length||paths.length>1000)throw new Error('請拖放 1–1000 個檔案或資料夾');const expanded=[];for(const raw of paths){const filepath=require('./notes-location-links').locationPath(raw);await require('./intranet-path').withIntranetPaths([filepath],()=>{});const stat=await fs.promises.lstat(filepath);if(stat.isDirectory()&&!stat.isSymbolicLink()){const dir=await fs.promises.opendir(filepath);for await(const child of dir){if(child.isFile())expanded.push(path.join(filepath,child.name));if(expanded.length>1000)throw new Error('一次最多 1,000 個檔案，資料夾只讀取第一層');}}else expanded.push(filepath);if(expanded.length>1000)throw new Error('一次最多 1,000 個檔案');}const target=store.get().rules.find(rule=>rule.id===id)?.folder;return require('./intranet-path').withIntranetPaths([...expanded,...(target?[target]:[])],()=>rules.preview(id,[...new Set(expanded)]));});
 handle('productivity-rules-action',(_,token,paths,action)=>{ensure();if(action==='tag'){const result=rules.tag(token,paths);notifyFavorites();return result;}if(!['rename','move'].includes(action))throw new Error('整理動作無效');const selected=rules.selected(token,paths);return {paths:selected.rows.map(row=>row.source),prefix:selected.rule.prefix,folder:selected.rule.folder};});
 function snippetText(id,customer){
  const snippet=store.get().snippets.find(item=>item.id===id);
  if(!snippet)throw new Error('文字片段已移除');
  const model=require('./productivity-model'),name=model.text(customer||'',200,'客戶名稱');
  return model.expandSnippet(snippet.body,{customer:name});
 }
 function recordSnippetUse(id){
  try{
   const usage=store.recordSnippetUse(id);
   if(usage)options.snippetUsed?.({id,usage});
  }catch(error){options.onUsageError?.(error);}
 }
 async function copySnippet(id,customer){
  await clipboard.writeText(snippetText(id,customer));
  recordSnippetUse(id);
  return {copied:true};
 }
 function viewData(config,filters,logPins){
  const doc=config.kind==='snippets'?null:notes().get().document;
  const dates=config.kind==='planning'?reminders().list().items:[];
  return require('./tool-views-model').viewData(doc,dates,config.kind==='snippets'?store.get().snippets:[],config,filters,desktop().settings.logView,logPins);
 }
 handle('productivity-snippet-shortcut',(_,id,shortcut)=>{ensure();const before=store.get(),item=before.snippets.find(item=>item.id===id);if(!item)throw new Error('文字片段已移除');const candidate=require('./productivity-model').entry('snippets',{...item,shortcut});options.validateShortcuts?.(before.snippets.map(item=>item.id===id?candidate:item));store.save('snippets',candidate);try{options.shortcutsChanged?.();options.overlayChanged?.();}catch(error){store.replace(before);options.shortcutsChanged?.();throw error;}return {id,shortcut:candidate.shortcut||''};});
 let snippetPending=null;
 handle('productivity-snippet-import-file',async(_,dropped)=>{ensure();snippetPending=null;const filepath=await openFileInput(dialog,parent(),{title:'匯入文字片段',filters:[{name:'Excel／CSV',extensions:['xlsx','csv']}],properties:['openFile']},dropped);if(!filepath)return {canceled:true};if(/\.xlsx$/i.test(filepath))return require('./notes-xlsx').readSpreadsheetFile(filepath);if(!/\.csv$/i.test(filepath))throw new Error('請選擇 .xlsx 或 UTF-8 .csv');const stat=fs.statSync(assertLocalPath(filepath));if(stat.size>2*1024*1024)throw new Error('CSV 最多 2 MB');return {sheets:[{name:path.basename(filepath),rows:require('./snippet-import').csv(new TextDecoder('utf-8',{fatal:true}).decode(require('./bounded-file-read').readStableBytes(filepath,{maxBytes:2*1024*1024,label:'CSV'})))}]};});
 handle('productivity-snippet-import-preview',(_,input)=>{ensure();snippetPending=null;const before=store.get().snippets,result=require('./snippet-import').preview(typeof input==='string'?require('./snippet-import').csv(input):input,before),token=require('node:crypto').randomUUID();if(!result.errors.length&&result.items.length)snippetPending={token,before:JSON.stringify(before),items:result.items,expires:Date.now()+600000};return {token:snippetPending?token:null,count:result.items.length,skipped:result.skipped,errors:result.errors,rows:result.items.slice(0,50).map(({name,category,body})=>({name,category,body:body.slice(0,200)}))};});
 handle('productivity-snippet-import-commit',(_,token)=>{ensure();const pending=snippetPending;snippetPending=null;const before=store.get();if(!pending||pending.token!==token||pending.expires<Date.now()||pending.before!==JSON.stringify(before.snippets))throw new Error('片段或預覽已變更，請重新預覽');const folder=path.join(root,'snippet-import-backups');fs.mkdirSync(folder,{recursive:true});writeJSON(path.join(folder,require('node:crypto').randomUUID()+'.json'),before);store.replace({...before,snippets:[...before.snippets,...pending.items]});options.overlayChanged?.();return {count:pending.items.length};});
 let snippetPasting=false;
 async function pasteSnippet(id,target,customer='',{countUsage=true}={}){
  if(snippetPasting)throw new Error('上一個貼上仍在處理，請稍後再試');
  snippetPasting=true;let copied=false;
  try{
   await clipboard.writeText(snippetText(id,customer));
   copied=true;
   if(countUsage)recordSnippetUse(id);
   return {copied:true,...await require('./snippet-paste').paste({target})};
  }catch(error){
   if(!copied){error.copied=false;throw error;}
   const failure=new Error('文字已複製；自動貼上未完成：'+error.message+'。請在目標欄位按 Ctrl+V。');
   failure.copied=true;throw failure;
  }finally{snippetPasting=false;}
 }

 handle('productivity-snippet-copy',(_,id,customer)=>copySnippet(id,customer));
 handle('productivity-snippet-list',()=>store.get().snippets.map(({id,name,category,shortcut})=>({id,name,category,shortcut:shortcut||''})));
 handle('productivity-snippet-text',(_,id,customer)=>snippetText(id,customer));
 handle('productivity-snippet-used',(_,id)=>recordSnippetUse(id));
 handle('tool-view-data',(_,input,filters)=>viewData(require('./tool-views-model').configuration(input),filters));
 handle('tool-view-log-detail',(_,input,id)=>{
  const model=require('./tool-views-model'),config=model.configuration(input),doc=notes().get().document;
  if(config.kind!=='logs')throw new Error('紀錄操作無效');
  return model.logDetail(doc,model.logRecord(doc,config,desktop().settings.logView,id));
 });

 function workset(id){
  const value=store.get().worksets.find(value=>value.id===id);
  if(!value)throw Error('工作集已移除');
  return value;
 }
 async function withWorksetPath(id,index,expectedPath,task){
  if(!Number.isSafeInteger(index)||index<0)throw Error('工作集位置無效');
  const match=()=>{
   const raw=workset(id).paths?.[index];
   if(!raw||locationPath(raw)!==locationPath(expectedPath))throw Error('工作集位置已變更，請重新整理');
   return locationPath(raw);
  };
  const filepath=match();
  return withIntranetPaths([filepath],async()=>{
   const actual=await (isUNC(filepath)?inspectIntranetLocation(filepath):inspectLocation(filepath));
   match();
   return task(actual);
  });
 }
 async function openWorkset(id,owner=parent()){ensure();const value=workset(id);return fileOperation(async()=>{
  const doc=notes().get().document,records=value.recordIds.filter(id=>doc.records.some(record=>record.id===id&&M.live(doc,record))),available=[];for(const id of value.favoriteIds)try{const item=favorites.get(id);if(await require('./intranet-path').withIntranetPaths([item.path],()=>favorites.get(id,true).status==='ready'))available.push(id);}catch{}
  const direct=[],failures=value.favoriteIds.filter(id=>!available.includes(id)).map(id=>'收藏位置暫時無法使用：'+(favorites.list().find(item=>item.id===id)?.path||id)),seen=new Set(available.map(id=>process.platform==='win32'?favorites.get(id).path.toLowerCase():favorites.get(id).path));
  for(const raw of value.paths||[])try{const filepath=require('./notes-location-links').locationPath(raw),key=process.platform==='win32'?filepath.toLowerCase():filepath;if(seen.has(key))continue;await require('./notes-location-links').safeLocationOpen(filepath);const stat=await fs.promises.lstat(filepath);if(stat.isSymbolicLink()||!stat.isFile()&&!stat.isDirectory())throw new Error('不是一般檔案或資料夾');seen.add(key);direct.push(filepath);}catch(error){failures.push(raw+'：'+error.message);}
  if(!available.length&&!direct.length&&!records.length)throw new Error('工作集位置暫時無法使用：'+failures.join('；'));
  const batch=available.length?await require('./intranet-path').withIntranetPaths(available.map(id=>favorites.get(id).path),()=>require('./favorites-batch').prepareBatch(favorites,available,'open')):null;
  if(!await confirm('開啟工作集','開啟「'+value.name+'」？',(available.length+direct.length)+' 個可用檔案／資料夾；'+records.length+' 筆紀錄（先開啟第一筆，其餘可從工作集進入）；略過 '+(value.recordIds.length-records.length)+' 筆已移除紀錄。\n'+failures.join('\n'),owner))return {canceled:true};
  if(JSON.stringify(store.get().worksets.find(item=>item.id===id))!==JSON.stringify(value))throw new Error('工作集已變更');
  const result=available.length?await require('./intranet-path').withIntranetPaths(batch.targets.map(item=>item.path),()=>require('./favorites-batch').executeBatch(favorites,batch,openPath)):{opened:0,failures:[]};result.failures.push(...failures);
  for(const filepath of direct)try{await require('./notes-location-links').safeLocationOpen(filepath);const error=await openPath(filepath);if(error)throw new Error(error);result.opened++;}catch(error){result.failures.push(filepath+'：'+error.message);}
  return {...result,records:records.length,recordId:records[0]||null};
 });}
 handle('productivity-workset-pick',async(_,kind)=>{
  ensure();
  if(!['files','folders'].includes(kind))throw Error('工作集位置類型無效');
  const result=await dialog.showOpenDialog(parent(),{
   title:kind==='folders'?'選擇要加入工作集的資料夾':'選擇要加入工作集的檔案',
   properties:[kind==='folders'?'openDirectory':'openFile','multiSelections']
  });
  return result.canceled?[]:result.filePaths.map(require('./notes-location-links').locationPath);
 });
 handle('productivity-workset-open',(_,id)=>openWorkset(id));
 handle('productivity-workset-path',(_,id,index,expectedPath)=>{
  ensure();
  return fileOperation(()=>withWorksetPath(id,index,expectedPath,async({path:filepath,type})=>{
   if(type==='file')assertOpenableLocation(filepath);
   const error=await openPath(filepath);
   if(error)throw Error(error);
  }));
 });
 async function previewFile(filepath,mode=desktop().settings.workspacePreviewMode||'inline',owner=parent()){if(!['inline','window','system'].includes(mode))throw new Error('預覽方式無效');if(mode==='system'){const target=require('./notes-location-links').locationPath(filepath);await require('./notes-location-links').safeLocationOpen(target);const error=await openPath(target);if(error)throw new Error(error);return {type:'system',name:path.basename(target),path:target,opened:true};}return preview.show(filepath,mode,owner);}
 handle('productivity-preview-choose',async(_,dropped)=>{const filepath=await openFileInput(dialog,parent(),{title:'選取文件預覽',filters:[{name:'可預覽文件',extensions:['pdf','png','jpg','jpeg','gif','webp','bmp','txt','html','htm','md','csv','log','json','xml','yaml','yml','ini']}],properties:['openFile']},dropped);return !filepath?{canceled:true}:previewFile(filepath);});
 handle('productivity-preview-link',(_,recordId,index)=>{const doc=notes().get().document,record=doc.records.find(value=>value.id===recordId&&M.live(doc,value));if(!record||!Number.isSafeInteger(index)||index<0||!record.fileLinks[index])throw new Error('文件連結已移除');const link=record.fileLinks[index],favorite=link.favoriteId?favorites.read().items.find(value=>value.id===link.favoriteId):null;return previewFile(favorite?favorites.get(favorite.id,true).path:link.path);});
 handle('productivity-board-move',(_,recordId,fieldId,value,revision)=>{ensure();const state=notes().get(),record=state.document.records.find(record=>record.id===recordId&&M.live(state.document,record)),field=state.document.sheets.find(sheet=>sheet.id===record?.sheetId)?.fields.find(field=>field.id===fieldId&&field.type==='select');if(!field||value!==''&&!field.options.includes(value)||state.revision!==revision)throw new Error('看板資料已變更，請重新整理');return changed(notes().updateCells([{recordId,fieldId,value}],revision));});
 return {close:()=>preview.close(),store,profile,repair,rules,viewData,copySnippet,previewFile,
  showImage:(data,owner,onClosed)=>preview.showContent(data,owner,onClosed),openWorkset,withWorksetPath,pasteSnippet,saveSnippet,recordSnippetUse};
}
module.exports={registerProductivity};
