'use strict';
const path=require('node:path'),fs=require('node:fs'),{ZipUpdate,MAX_BATCH,within}=require('./zip-update'),{assertLocalPath,assertSafeOpen}=require('./offline-policy');
const {randomUUID}=require('node:crypto'),zipCreate=require('./zip-create');
function existing(filepath){
 try{return fs.lstatSync(filepath);}catch(error){if(error.code!=='ENOENT')throw error;return null;}
}
function register({handle,icon,reveal,copyArchives,root,downloads,dialog,parent,fileOperation,progress,openPath,locate,pickMenu,trash,onTrashed,tracking,textCompare}){
 const service=new ZipUpdate(path.join(root,'zip-updates'),{progress,protectedRoot:root}),{FolderBrowser}=require('./zip-update-browser'),browsers={source:new FolderBrowser('source'),target:new FolderBrowser('target',{forbiddenRoot:root})};
 let batchBrowser=new FolderBrowser('source',{forbiddenRoot:root});
 let lockedZip,batchTarget='',lastBatchTarget='',temporaryEmpty=false;
 let lastCreatedZip='';
 const recentOutputs=new Set();
 const createProfiles=()=>Array.isArray(service.history.createProfiles)?service.history.createProfiles:[];
 function saveCreateProfiles(profiles){
  const previous=service.history.createProfiles;
  service.history.createProfiles=profiles;
  try{service.save();}catch(error){service.history.createProfiles=previous;throw error;}
  return profiles;
 }
 const rememberedPaths=value=>Array.isArray(value)?[...new Set(value.filter(item=>typeof item==='string'&&item.length<2000))].slice(0,MAX_BATCH):[];
 const sourceSets=()=> (Array.isArray(service.history.batchSourceSets)?service.history.batchSourceSets:[]).filter(item=>item&&typeof item.name==='string'&&item.name.length<=80).slice(0,50).map(item=>({name:item.name,paths:rememberedPaths(item.paths)}));
 const targetState=()=>({savedTargets:[...service.history.savedTargets],targetDetails:service.history.targetDetails.map(item=>({...item})),createTarget:service.history.createTarget||''});
 const batchTargetState=()=>{
  if(!batchTarget&&!temporaryEmpty){
   const remembered=service.history.batchTarget;
   if(remembered)try{validateBatchTarget(remembered);batchTarget=remembered;}catch{}
  }
  return {target:batchTarget,...targetState(),batchLimit:MAX_BATCH,sourceFolder:service.history.batchSourceFolder||'',sourceFolders:[...service.history.batchSourceFolders],sourceBrowser:batchBrowser.snapshot(),sourceSets:sourceSets().map(({name,paths})=>({name,count:paths.length})),recentCount:rememberedPaths(service.history.batchRecentSources).length};
 };
 async function browseBatchFolder(folder,{keepRoot=false,save=false,remember=true}={}){
  const next=new FolderBrowser('source',{forbiddenRoot:root});
  next.root=batchBrowser.root;
  next.select(folder,{keepRoot});await next.read();
  if(remember){service.history.batchSourceFolder=next.folder;if(save)service.remember('batchSourceFolders',next.folder);else service.save();}
  batchBrowser=next;return batchTargetState();
 }
 async function refreshBatchFolder(){
  if(batchBrowser.folder)try{await batchBrowser.read();return batchTargetState();}catch{batchBrowser.clear();}
  for(const folder of new Set([service.history.batchSourceFolder,...service.history.batchSourceFolders].filter(Boolean))){
   try{return await browseBatchFolder(folder,{remember:false});}catch{}
  }
  return batchTargetState();
 }
 function validateBatchTarget(folder){
  assertLocalPath(folder);
  if(within(root,folder)||!fs.statSync(folder).isDirectory())throw Error('請選擇應用程式資料以外的目標資料夾');
  return path.resolve(folder);
 }
 function setBatchTarget(folder){
  batchTarget=validateBatchTarget(folder);temporaryEmpty=false;
  service.history.batchTarget=batchTarget;service.save();
  return batchTargetState();
 }
 function batchSources(paths){
  if(!Array.isArray(paths)||!paths.length||paths.length>MAX_BATCH)throw Error(`請選擇 1–${MAX_BATCH} 個 ZIP 檔案`);
  const rows=[],errors=[];
  for(const input of paths){
   try{
    assertLocalPath(input);
    const file=path.resolve(input),stat=fs.lstatSync(file);
    if(!/\.zip$/i.test(file)||!stat.isFile()||within(root,file))throw Error('請選擇應用程式資料以外的 ZIP 檔案');
    rows.push({path:file,name:path.basename(file),size:stat.size,modifiedMs:stat.mtimeMs,type:'file'});
   }catch(error){errors.push((typeof input==='string'?input:'')+'：'+(error.code==='ENOENT'?'找不到 ZIP 檔案':error.message));}
  }
  return {rows,errors};
 }
 const state=()=>({...service.state(),batchLimit:MAX_BATCH,browsers:{source:browsers.source.snapshot(),target:browsers.target.snapshot()}});
 async function readLocation(kind,folder,keepRoot){
  const next=new FolderBrowser(kind,{forbiddenRoot:browsers[kind].forbiddenRoot});
  next.root=browsers[kind].root;
  next.select(folder,{keepRoot});
  await next.read();
  return next;
 }
 async function loadZip(filename,listing,password){
  lockedZip=null;
  const next=listing||await readLocation('source',path.dirname(filename),true);
  try{await service.openZip(filename,password);}
  catch(error){
   if(error.code!=='ZIP_PASSWORD')throw error;
   lockedZip={filename,listing:next};
   return {passwordRequired:true,name:path.basename(filename),message:error.message};
  }
  browsers.source=next;
  return state();
 }
 async function target(folder,keepRoot=false){
  const next=await readLocation('target',folder,keepRoot);
  service.setTarget(folder);
  browsers.target=next;
  return state();
 }
 const index=(rows,value)=>{if(!Number.isInteger(value)||value<0||value>=rows.length)throw Error('常用位置已變更，請重新選擇');const folder=rows[value];assertLocalPath(folder);if(!fs.statSync(folder).isDirectory())throw Error('常用資料夾已不存在，請重新選擇');return folder;};
 const choose=async options=>dialog.showOpenDialog(parent(),options);
 const batchDefaultPath=()=>{for(const folder of [batchBrowser.folder,service.history.batchSourceFolder,downloads]){if(!folder)continue;try{batchBrowser.check(folder);return folder;}catch{}}};
 const open=async filepath=>{const error=await openPath(filepath);if(error)throw Error(error);return {opened:true};};
 function menuEntry(value){
  const {panel,id,kind,folder,sourceRoot='',target:expectedTarget}=value||{};
  let file,category=kind;
  if(panel==='source'||panel==='target'){
   if(!['file','folder','zip'].includes(kind))throw Error('位置類型無效');
   file=browsers[panel].resolve(id,kind);
  }else if(panel==='compare'){
   const row=service.files.find(item=>item.id===id);
   if(!row||expectedTarget!==(service.selected.target||'')||typeof sourceRoot!=='string'||sourceRoot&&(!service.roots.includes(sourceRoot)||!row.name.startsWith(sourceRoot+'/')))throw Error('ZIP 或目標已變更，請重新選擇項目');
   if(expectedTarget){
    const relative=sourceRoot?row.name.slice(sourceRoot.length+1):row.name;
    if(folder!==undefined&&(typeof folder!=='string'||!folder||!relative.startsWith(folder+'/')))throw Error('ZIP 資料夾項目無效');
    category=folder?'folder':'file';file=service.destination(folder||relative);
   }else{category='zip';file=service.selected.zipPath;}
  }else throw Error('ZIP 清單無效');
  assertLocalPath(file);
  const stat=existing(file);
  let canOpen=category==='folder'?Boolean(stat?.isDirectory()):Boolean(stat?.isFile());
  if(canOpen&&category!=='folder')try{assertSafeOpen(file);}catch{canOpen=false;}
  let parentFolder=path.dirname(file);
  if(!stat){
   if(panel!=='compare'||!expectedTarget)throw Error('檔案或資料夾已移除，請重新整理');
   while(parentFolder!==service.selected.target&&!existing(parentFolder)?.isDirectory())parentFolder=path.dirname(parentFolder);
   if(!existing(parentFolder)?.isDirectory())throw Error('目標資料夾已不存在');
  }
  return {file,category,stat,canOpen,parentFolder};
 }
 async function refreshLocations(){
  // Re-read the open listings on entry. Invalid remembered paths fall back to
  // the next accessible location without changing an already selected target.
  const source=browsers.source;
  if(source.folder){
   try{await source.read();}catch{source.clear();}
  }
  if(!source.folder){
   for(const folder of new Set([...service.history.sourceFolders,downloads].filter(Boolean))){
    try{source.select(folder);await source.read();break;}catch{source.clear();}
   }
  }
  const destination=browsers.target;
  if(destination.folder){
   try{await destination.read();}catch{destination.clear();}
  }
  if(!destination.folder&&!service.selected.target){
   for(const folder of service.history.targetFolders){
    try{await target(folder);break;}catch{destination.clear();}
   }
  }
  return state();
 }

 handle('zip-update',async(_,action,value)=>{
  if(action==='type-icon')return typeof value==='string'&&/^[a-z0-9]{1,12}$/.test(value)?icon?.(value):'';
  if(action==='state')return state();
  if(action==='cancel')return service.cancel();
  if(service.busy)throw Error('ZIP 操作仍在執行，請稍候或取消');
  if(action==='job-folder'||action==='job-file'){
   const folder=action==='job-folder';
   const r=await choose(folder?{properties:['openDirectory']}:{properties:['openFile'],filters:[{name:'ZIP',extensions:['zip']}]});
   return r.canceled?'':assertLocalPath(r.filePaths[0]);
  }
  if(action==='job-check-target'){
   assertLocalPath(value);
   if(within(root,value)||!fs.statSync(value).isDirectory())throw Error('目標位置無效或受保護');
   await fs.promises.access(value,fs.constants.R_OK);return true;
  }
  if(action==='job-temporary'){
   if(service.busy)throw Error('請等待目前操作完成');
   lockedZip=null;service.selected.zipPath='';service.selected.target='';service.files=[];service.roots=[];service.plan=null;
   browsers.source=value?.source?await readLocation('source',value.source):new FolderBrowser('source');
   browsers.target=new FolderBrowser('target',{forbiddenRoot:root});
   if(value?.target)await target(value.target);
   return state();
  }
  if(action==='job-load'){
   if(service.busy)throw Error('請等待目前操作完成');
   const source=value.source?await readLocation('source',value.source):null;
   await target(value.target);
   if(source)browsers.source=source;
   lockedZip=null;service.selected.zipPath='';service.files=[];service.roots=[];service.plan=null;
   return state();
  }
  if(action==='job-target')return target(value);
  if(action==='job-extract-target'){
   if(value===''){batchTarget='';temporaryEmpty=true;return batchTargetState();}
   return setBatchTarget(value);
  }
  if(action==='job-open'){
   assertLocalPath(value);
   if(!fs.statSync(value).isDirectory())throw Error('請選擇資料夾');
   return open(value);
  }
  if(action==='job-list'){
   const {source,paths}=value;
   let list=paths;
   if(!list){
    const scan=await readLocation('source',source),snapshot=scan.snapshot();
    if(snapshot.truncated)throw Error('來源過多，請手動指定 ZIP');
    list=snapshot.rows.filter(x=>x.kind==='zip').map(x=>scan.resolve(x.id,'zip'));
   }
   if(!Array.isArray(list)||list.length>10000)throw Error('結果過多，請縮小搜尋範圍');
   const rows=[];
   for(const file of new Set(list)){
    if(typeof file!=='string'||!(/\.zip$/i.test(file)))continue;
    try{
     assertLocalPath(file);
     const st=await fs.promises.lstat(file);
     if(st.isFile())rows.push({path:file,name:path.basename(file),size:st.size,modified:st.mtimeMs,created:st.birthtimeMs});
    }catch(error){if(error.code!=='ENOENT')throw error;}
   }
   return require('./zip-jobs').candidates(rows,value);
  }
  if(action==='text-compare'){
   const token=value?.token,id=value?.id;
   const {plan,rows:[row]}=service.getPlan(token,[id],{allowKept:true});
   if(row.status!=='changed'||!textCompare)throw Error('請選擇有內容差異的檔案。');
   const review=await service.textReviewState(token,id);
   service.getPlan(token,[id],{allowKept:true});
   return (textCompare.issueComparisonPair||textCompare.issueZipPair)([
    {name:path.posix.basename(row.name),location:plan.zipPath+' → '+row.name,review,read:()=>service.readTextSource(token,id,0)},
    {name:path.basename(row.destination),location:row.destination,read:()=>service.readTextSource(token,id,1)}
   ]);
  }
  if(action==='text-review')return service.stageTextReview(value?.token,value?.id,value);
  if(action==='create-profiles')return createProfiles();
  if(action==='target-state')return targetState();
  if(action==='create-select-target'){
   const folder=zipCreate.folder(index(service.history.savedTargets,value),root);
   service.history.createTarget=folder;service.save();return {folder};
  }
  if(action==='create-save-target'){
   const folder=zipCreate.folder(value?.folder,root);service.saveTarget(folder,value?.name);return targetState();
  }
  if(action==='create-remember-target'){
   const folder=zipCreate.folder(value,root);service.history.createTarget=folder;service.save();return {folder};
  }
  if(action==='create-source-items')return zipCreate.sourceItems(value,root);
  if(action==='create-choose-source'||action==='create-choose-target'){
   const source=action==='create-choose-source';
   const picked=await choose({title:source?'選擇來源資料夾':'選擇 ZIP 輸出資料夾',
    defaultPath:value?assertLocalPath(value):source?undefined:downloads,
    properties:source?['openDirectory']:['openDirectory','createDirectory']});
   if(picked.canceled)return {canceled:true};
   const folder=zipCreate.folder(picked.filePaths[0],root);
   if(!source){service.history.createTarget=folder;service.save();}
   return {folder};
  }
  if(action==='create-save-profile'){
   const profiles=createProfiles(),id=value?.id,name=typeof value?.name==='string'?value.name.trim():'';
   if(!name||name.length>80)throw Error('請輸入打包設定名稱（最多 80 字）');
   if(id&&!profiles.some(item=>item.id===id))throw Error('打包設定已變更，請重新選擇');
   if(!id&&profiles.length>=zipCreate.profileLimit)throw Error('已達可儲存的打包設定上限');
   if(profiles.some(item=>item.id!==id&&item.name.toLowerCase()===name.toLowerCase()))throw Error('已有同名打包設定，請使用其他名稱');
   const profile={id:id||randomUUID(),name,...zipCreate.settings(value)};
   return {profile,profiles:saveCreateProfiles([profile,...profiles.filter(item=>item.id!==id)])};
  }
  if(action==='create-remove-profile'){
   const profile=createProfiles().find(item=>item.id===value);
   if(!profile)throw Error('打包設定已變更，請重新選擇');
   const confirmation=await dialog.showMessageBox(parent(),{type:'question',title:'移除打包設定',
    message:'移除「'+profile.name+'」？',detail:'已建立的 ZIP 會保留。',
    buttons:['取消','移除設定'],defaultId:0,cancelId:0,noLink:true});
   return confirmation.response===1?saveCreateProfiles(createProfiles().filter(item=>item.id!==value)):{canceled:true};
  }
  if(action==='create-preview')return service.guard(()=>zipCreate.preview(value,root,service));
  if(action==='create-run')return fileOperation(()=>service.guard(async()=>{
   const result=await zipCreate.create(value,root,service);
   lastCreatedZip=result.path;
   recentOutputs.add(result.path);
   if(recentOutputs.size>500)recentOutputs.delete(recentOutputs.values().next().value);
   return result;
  }));
  if(action==='create-copy'){
   if(!Array.isArray(value)||!value.length||value.length>500)throw Error('請選擇已建立的 ZIP');
   for(const f of value)if(!recentOutputs.has(f)||!fs.lstatSync(assertLocalPath(f)).isFile())throw Error('ZIP 已移動，請重新建立');
   await copyArchives(value);return {copied:value.length};
  }
  if(action==='create-reveal'){
   const files=value?.files;
   if(!Array.isArray(files)||!files.length||files.length>500||files.some(f=>!recentOutputs.has(f)))throw Error('請選擇本次建立的 ZIP');
   const folder=path.resolve(value.root||path.dirname(files[0])),items=new Set();
   let missing=0;
   for(const file of files){
    const parent=path.dirname(file),child=path.relative(folder,parent)?parent:file;
    if(path.relative(folder,path.dirname(child)))throw Error('輸出位置不一致');
    try{if(!fs.lstatSync(assertLocalPath(file)).isFile())throw Error();items.add(child);}catch{missing++;}
   }
   if(!items.size)throw Error('ZIP 已移動或不存在');
   assertLocalPath(folder);
   if(items.size===1&&files.some(file=>items.has(file))&&locate){
    locate([...items][0]);return {selected:1,missing};
   }
   if(reveal){
    try{
     const state=await reveal(folder,[...items]);
     const verified=state?.reason==='verified'&&state.foreground===true&&state.selected===items.size;
     return {selected:verified?items.size:0,missing,...(verified?{}:{background:!state?.foreground,reason:state?.reason||'unconfirmed'})};
    }catch{/* Open the verified directory below. */}
   }else if(items.size===1){locate([...items][0]);return {selected:1,missing};}
   await open(folder);return {selected:0,missing};
  }
  if(action==='create-locate'||action==='create-open'){
   const file=value||lastCreatedZip;
   if(!recentOutputs.has(file))throw Error('請先建立 ZIP');
   assertLocalPath(file);
   if(!fs.lstatSync(file).isFile())throw Error('已建立的 ZIP 不在原位置');
   if(action==='create-open'){assertSafeOpen(file);return open(file);}
   locate(file);
   return {opened:true};
  }
  if(action==='refresh-locations')return refreshLocations();
  if(action==='choose-latest'){
   const source=browsers.source;
   const latestBrowser=await readLocation('source',source.folder,true),listing=latestBrowser.snapshot();
   if(listing.truncated)throw Error('來源清單已達上限，請直接指定 ZIP，以免選錯檔案');
   const latest=listing.rows.filter(row=>row.kind==='zip').sort((a,b)=>b.modified.localeCompare(a.modified)||a.name.localeCompare(b.name))[0];
   if(!latest)throw Error('目前來源資料夾沒有 ZIP，請選擇其他位置');
   return loadZip(latestBrowser.resolve(latest.id,'zip'),latestBrowser);
  }
  if(action==='choose-zip'){
   const defaultPath=value===undefined?(browsers.source.folder||service.history.sourceFolders[0]||downloads):index(service.history.sourceFolders,value),r=await choose({title:'選擇要更新的 ZIP',defaultPath,properties:['openFile'],filters:[{name:'ZIP 壓縮檔',extensions:['zip']}]});return r.canceled?{canceled:true}:loadZip(r.filePaths[0]);
  }
  if(action==='drop-zip')return loadZip(value);
  if(action==='unlock-zip'){
   if(!lockedZip||typeof value!=='string'||!value||value.length>1024)throw Error('請輸入有效的 ZIP 密碼');
   const {filename,listing}=lockedZip;lockedZip=null;
   return loadZip(filename,listing,value);
  }
  if(action==='skip-zip-password'){lockedZip=null;return {canceled:true};}
  if(action==='batch-state')return refreshBatchFolder();
  if(action==='batch-choose-folder'){
   const defaultPath=batchDefaultPath();
   const picked=await choose({title:'選擇 ZIP 來源資料夾',defaultPath,properties:['openDirectory']});
   return picked.canceled?{canceled:true}:browseBatchFolder(picked.filePaths[0],{save:true});
  }
  if(action==='batch-browse-folder')return browseBatchFolder(index(service.history.batchSourceFolders,value));
  if(action==='batch-source-enter')return browseBatchFolder(batchBrowser.resolve(value,'folder'),{keepRoot:true});
  if(action==='batch-source-up')return browseBatchFolder(batchBrowser.parent(),{keepRoot:true});
  if(action==='batch-source-refresh'){await batchBrowser.read();return batchTargetState();}
  if(action==='batch-save-folder'){
   batchBrowser.check(batchBrowser.folder);service.remember('batchSourceFolders',batchBrowser.folder);return batchTargetState();
  }
  if(action==='batch-forget-folder'){
   const locations=service.history.batchSourceFolders;
   if(!Number.isInteger(value)||value<0||value>=locations.length)throw Error('來源位置已變更，請重新選擇');
   service.history.batchSourceFolders=locations.filter((_,index)=>index!==value);service.save();return batchTargetState();
  }
  if(action==='batch-source-add'){
   if(!Array.isArray(value)||!value.length||value.length>MAX_BATCH||new Set(value).size!==value.length)throw Error('請勾選要加入的 ZIP');
   return batchSources(value.map(id=>batchBrowser.resolve(id,'zip')));
  }
  if(action==='batch-remember-sources'||action==='batch-save-source-set'){
   const paths=rememberedPaths(value?.paths);
   if(!Array.isArray(value?.paths)||paths.length!==value.paths.length)throw Error('ZIP 來源清單無效');
   if(paths.length){const checked=batchSources(paths);if(checked.errors.length)throw Error(checked.errors.join('；'));}
   if(action==='batch-remember-sources'){service.history.batchRecentSources=paths;if(paths.length&&!service.history.batchSourceFolder)service.history.batchSourceFolder=path.dirname(paths.at(-1));}
   else {
    const name=typeof value.name==='string'?value.name.trim():'';
    if(!name||name.length>80||!paths.length)throw Error('請輸入 1–80 字的名稱並加入 ZIP');
    const sets=sourceSets();
    if(sets.length>=50&&!sets.some(item=>item.name===name))throw Error('最多儲存 50 個來源清單');
    service.history.batchSourceSets=[{name,paths},...sets.filter(item=>item.name!==name)];
   }
   service.save();return batchTargetState();
  }
  if(action==='batch-load-source-set'){
   const paths=value===null?rememberedPaths(service.history.batchRecentSources):sourceSets().find(item=>item.name===value)?.paths;
   if(!paths?.length)throw Error('來源清單不存在或為空');
   return batchSources(paths);
  }
  if(action==='batch-remove-source-set'){
   service.history.batchSourceSets=sourceSets().filter(item=>item.name!==value);service.save();return batchTargetState();
  }
  if(action==='batch-choose-files'){
   const picked=await choose({title:'選擇要解壓的 ZIP',defaultPath:batchDefaultPath(),properties:['openFile','multiSelections'],filters:[{name:'ZIP 壓縮檔',extensions:['zip']}]});
   if(picked.canceled)return {canceled:true};
   const result=batchSources(picked.filePaths);
   if(result.rows.length){service.history.batchSourceFolder=path.dirname(result.rows[0].path);service.save();}
   return result;
  }
  if(action==='batch-add-paths')return batchSources(value);
  if(action==='batch-add-tracking'){
   if(!Array.isArray(value?.indices)||!value.indices.length||value.indices.length>MAX_BATCH)throw Error('請勾選 ZIP 檔案');
   return batchSources(tracking().selection(value.id,value.token,value.indices).paths);
  }
  if(action==='batch-choose-target'){
   const picked=await choose({title:'選擇解壓目標資料夾',defaultPath:batchTargetState().target||undefined,properties:['openDirectory','createDirectory']});
   return picked.canceled?{canceled:true}:setBatchTarget(picked.filePaths[0]);
  }
  if(action==='batch-select-target')return setBatchTarget(index(service.history.savedTargets,value));
  if(action==='batch-save-target'){service.saveTarget(validateBatchTarget(batchTarget),value);return batchTargetState();}
  if(action==='batch-preview'){
   const {rows,errors}=batchSources(value?.paths);
   if(errors.length)throw Error(errors.join('\n'));
   return service.previewBatch([...new Map(rows.map(row=>[process.platform==='win32'?row.path.toLowerCase():row.path,row.path])).values()],validateBatchTarget(batchTarget),value?.mode);
  }
  if(action==='batch-run')return fileOperation(async()=>{
   const result=await service.extractBatch(value?.token,value?.passwords);
   lastBatchTarget=result.target;
   return result;
  });
  if(action==='batch-open-target'){
   const folder=value==='result'?lastBatchTarget:batchTarget;
   return open(validateBatchTarget(folder));
  }
  if(action==='batch-recycle')return fileOperation(async()=>{
   const completed=service.completedBatch(value);
   if(!completed.length)return {rows:[]};
   const confirmation=await dialog.showMessageBox(parent(),{type:'question',title:'回收已解壓的來源 ZIP',
    message:`將 ${completed.length} 個已完整解壓的 ZIP 移到資源回收筒？`,
    detail:completed.map(row=>row.archive).join('\n'),buttons:['保留 ZIP','移到資源回收筒'],defaultId:0,cancelId:0,noLink:true});
   if(confirmation.response!==1)return {canceled:true};
   const rows=await service.recycleBatch(value,file=>{
    if(within(root,file))throw Error('應用程式資料會保留');
    return trash(file);
   });
   const paths=rows.filter(row=>row.recycled).map(row=>row.archive);
   if(paths.length)onTrashed?.(paths);
   return {rows};
  });
  if(action==='choose-source-folder'){const r=await choose({title:'加入常用 ZIP 來源資料夾',defaultPath:service.history.sourceFolders[0],properties:['openDirectory']});if(r.canceled)return {canceled:true};const next=await readLocation('source',r.filePaths[0]);service.rememberSource(r.filePaths[0]);browsers.source=next;return state();}
  if(action==='choose-target'){const r=await choose({title:'選擇接收更新的資料夾',defaultPath:service.selected.target||service.history.targetFolders[0],properties:['openDirectory']});return r.canceled?{canceled:true}:target(r.filePaths[0]);}
  if(action==='save-target'){service.saveTarget(undefined,value);return state();}
  if(action==='forget-target'){service.forgetTarget(value?.kind,value?.index);return state();}
  if(action==='select-saved-target')return target(index(service.history.savedTargets,value));
  if(action==='select-target')return target(index(service.history.targetFolders,value));
  if(action==='browse-source'){browsers.source=await readLocation('source',index(service.history.sourceFolders,value));return state();}
  if(action==='source-open')return loadZip(browsers.source.resolve(value,'zip'));
  if(action==='source-enter'){browsers.source=await readLocation('source',browsers.source.resolve(value,'folder'),true);return state();}
  if(action==='source-up'){browsers.source=await readLocation('source',browsers.source.parent(),true);return state();}
  if(action==='target-enter')return target(browsers.target.resolve(value,'folder'),true);
  if(action==='target-up')return target(browsers.target.parent(),true);
  if(action==='refresh-browser'){if(!['source','target'].includes(value))throw Error('瀏覽位置無效');await browsers[value].read();return state();}
  if(action==='entry-menu'){
   const entry=menuEntry(value);
   const choice=await pickMenu([
    {id:'open',label:entry.category==='folder'?'開啟資料夾':entry.category==='zip'?'開啟 ZIP':'開啟檔案',enabled:entry.canOpen},
    {id:'locate',label:entry.stat?'開啟所在位置':'開啟已存在的上層資料夾'}
   ]);
   if(!choice)return {canceled:true};
   const current=menuEntry(value);
   if(choice==='open'&&current.canOpen)return open(current.file);
   if(choice==='locate'){
    if(!current.stat)return open(current.parentFolder);
    locate(current.file);return {opened:true};
   }
   throw Error('項目已變更或不可直接開啟');
  }
  if(action==='preview')return service.preview(value);
  if(action==='target-only')return service.targetOnly(value?.token,value?.page,value?.refresh===true,value||{});
  if(action==='extra-file'){
   const plan=service.plan;
   if(!plan?.targetOnly||plan.token!==value?.token||plan.target!==service.selected.target||
      !plan.targetOnly.rows.some(item=>item.relative===value.relative))throw Error('請重新讀取目標');
   await service.targetOnly(plan.token);
   const file=service.destination(value.relative);
   if(!fs.lstatSync(file).isFile())throw Error('檔案已變更');
   if(value.locate){locate(file);return {opened:true};}
   assertSafeOpen(file);return open(file);
  }
  if(action==='apply')return fileOperation(async()=>{
   const {plan,rows}=service.getPlan(value?.token,value?.ids);
   const revision=plan.revision;
   if(value.revision!==undefined&&value.revision!==revision)throw Error('審查結果已變更，請重新確認套用。');
   const warning=plan.structureWarning;
   const merged=rows.filter(row=>row.review?.kind==='merged').length;
   const unreviewed=rows.filter(row=>row.status==='changed'&&!row.review).length;
   const detail=[
    '目標資料夾：'+plan.target,
    'ZIP 來源層級：'+(plan.sourceRoot?plan.sourceRoot+'/':'保留 ZIP 完整層級'),
    warning,
    '新增 '+rows.filter(row=>row.status==='added').length+' 個，採用 ZIP 覆寫 '+(rows.filter(row=>row.status==='changed').length-merged)+' 個（其中 '+unreviewed+' 個未逐段審查），套用合併內容 '+merged+' 個。覆寫前會備份原檔，ZIP 以外的目標檔案會保留。',
    rows.slice(0,15).map(row=>row.destination+(row.review?.kind==='merged'?'（合併內容）':'')).join('\n')+(rows.length>15?'\n…其餘項目已列於預覽。':'')
   ].filter(Boolean).join('\n\n');
   const choice=await dialog.showMessageBox(parent(),{
    type:warning?'warning':'question',title:'確認 ZIP 更新',message:`套用 ${rows.length} 個檔案至所選資料夾？`,detail,
    buttons:[warning?'仍要套用':'確認套用','取消'],defaultId:1,cancelId:1,noLink:true
   });
   return choice.response===0?service.apply(value.token,value.ids,revision):{canceled:true};
  });
  if(action==='undo')return fileOperation(async()=>{const {run}=service.readRun(value),choice=await dialog.showMessageBox(parent(),{type:'warning',title:'還原 ZIP 更新',message:'還原這次更新？',detail:run.target+'\n覆寫檔案會還原備份；這次新增的檔案會移除。更新後再次修改的檔案會保留並列為衝突。',buttons:['確認還原','取消'],defaultId:1,cancelId:1,noLink:true});return choice.response===0?service.undo(value):{canceled:true};});
  if(action==='open-target'){const folder=value?service.readRun(value).run.target:service.selected.target;assertLocalPath(folder);const error=await openPath(folder);if(error)throw Error(error);return {opened:true};}
  if(action==='undo-preview')return service.undoPreview(value);
  if(action==='history-details'){
   const {run}=service.readRun(value);
   return run.items.map(({id,relative,state,error,before,after})=>({id,relative,state,error,overwrite:!!before,oldSize:before?.size,size:after?.size}));
  }
  if(action==='history-file'){
   const {run,dir}=service.readRun(value.id),item=run.items.find(x=>x.id===value.item);
   if(!item)throw Error('找不到更新項目');
   const dest=service.historyDestination(run,item);
   if(!fs.lstatSync(dest).isFile())throw Error('檔案已移動');
   if(value.mode==='compare')return service.historyDiff(dir,item,dest);
   if(value.mode==='open'){assertSafeOpen(dest);return open(dest);}
   locate(dest);return {opened:true};
  }
  if(action==='details'){const {dir,run}=service.readRun(value);return service.result(run,dir);}
  if(action==='open-backup'){const {dir}=service.readRun(value);assertLocalPath(dir);const error=await openPath(dir);if(error)throw Error(error);return {opened:true};}
  throw Error('ZIP 更新操作無效');
 });return service;
}
module.exports={register};
