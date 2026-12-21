'use strict';
const fs=require('node:fs'),path=require('node:path');
const delivery=require('./compare-delivery'),{assertLocalPath}=require('./offline-policy');
const {FileCompare}=require('./file-compare-core');
const {safePath}=require('./file-compare-source');
function register({handle,root,dialog,parent,fileOperation,textCompare,progress,favorites,tracking,zipUpdate,previewDocument,locate}){
 const service=new FileCompare(root,{progress});
 const settingsImport=require('./compare-settings').importer();
 function locations(){
  // Read the existing ZIP location records without rewriting or migrating their roles.
  const value=zipUpdate?.history||{};
  const results=[];for(const role of ['savedTargets','sourceFolders','batchSourceFolders','targetFolders'])for(const folder of Array.isArray(value[role])?value[role]:[]){
   if(typeof folder!=='string')continue;
   try{const checked=safePath(folder,root);if(!fs.lstatSync(checked).isDirectory())continue;results.push({path:checked,name:(value.targetDetails||[]).find?.(x=>x?.path===folder)?.name||'',role});}catch{}
  }
  return results.slice(0,250);
 }
 function location(value){
  const entry=locations().find(x=>x.path===value?.path&&x.role===value.role);
  if(!entry)throw Error('常用位置已變更，請重新整理');return entry;
 }
 async function backups(){
  const base=path.join(root,'text-compare-backups'),items=[];
  assertLocalPath(base);
  if(!fs.existsSync(base))return items;
  for(const dir of await fs.promises.readdir(base,{withFileTypes:true})){
   if(!dir.isDirectory()||!/^[a-f0-9-]{36}$/i.test(dir.name))continue;
   const folder=path.join(base,dir.name);assertLocalPath(folder);
   for(const file of await fs.promises.readdir(folder,{withFileTypes:true})){
    if(!file.isFile())continue;
    const name=file.name,full=path.join(folder,name);assertLocalPath(full);
    const stat=await fs.promises.lstat(full);
    if(stat.isFile()&&stat.nlink===1)items.push({id:dir.name,name,date:stat.mtime.toISOString()});
   }
  }
  return items;
 }
 const state=()=>({...service.state(),locations:locations()});
 const idle=()=>service.assertIdle();
 const select=async(side,mode)=>{
  idle();const properties=[mode==='folder'?'openDirectory':'openFile'];const defaultPath=service.sources[side]?.path;
  const picked=await dialog.showOpenDialog(parent(),{title:'選擇'+(side===0?'左側':'右側')+'比較來源',properties,defaultPath,...(mode==='archive'?{filters:[{name:'ZIP',extensions:['zip']}]}:{})});
  if(picked.canceled)return {canceled:true};await service.setSource(side,picked.filePaths[0]);return state();
 };
 handle('file-compare',async(_,action,value)=>{
  switch(action){
   case 'settings-preview':{
    idle();
    const picked=await dialog.showOpenDialog(parent(),{title:'選擇設定匯出或完整備份（只讀取比較設定）',properties:['openFile'],filters:[{name:'設定或完整備份',extensions:['json','bfsbackup']}]});
    if(picked.canceled)return {canceled:true};
    return settingsImport.preview(picked.filePaths[0]);
   }
   case 'settings-confirm':idle();return settingsImport.confirm(value);
   case 'delivery-preview':{
    service.writable(value?.token,value?.revision);
    idle();const picked=await dialog.showOpenDialog(parent(),{title:'選擇獨立交付資料夾',properties:['openDirectory','createDirectory']});
    if(picked.canceled)return {canceled:true};
    return service.guard(()=>delivery.prepare(service,value,picked.filePaths[0]));
   }
   case 'delivery-page':{
    const d=delivery.get(service,value?.token),page=value?.page;
    if(!Number.isInteger(page)||page<0||page*100>=d.total)throw Error('頁碼無效');
    return d.items.slice(page*100,page*100+100);
   }
   case 'delivery-apply':{
    idle();const d=delivery.get(service,value);
    const answer=await dialog.showMessageBox(parent(),{type:'warning',title:'確認差異交付',message:'新增 '+d.names.join('、')+'？',detail:d.target.path+'\n新版在'+(d.from==='left'?'左':'右')+'側，變更 '+d.count+' 個，人工核對 '+d.candidates.length+' 個。只列出相對路徑，不刪除檔案。',buttons:['取消','確認匯出'],defaultId:0,cancelId:0});
    if(answer.response!==1)return {canceled:true};
    return fileOperation(()=>service.guard(()=>delivery.apply(service,value)));
   }
   case 'locations':return locations().filter(x=>x.role==='savedTargets');
   case 'audit-backup':{
    idle();const store=value?.zip===true?zipUpdate:service.update;
    if(!store||typeof value?.zip!=='boolean')throw Error('無效紀錄類別');
    return store.guard(()=>store.auditBackup(value.id));
   }
   case 'library':return {zip:zipUpdate.history.runs,text:await backups()};
   case 'locate-backup':{
    const item=(await backups()).find(x=>x.id===value);
    if(!item)throw Error('備份已失效');
    const file=path.join(root,'text-compare-backups',item.id,item.name);
    assertLocalPath(file);locate(file);return true;
   }
   case 'location-name':{
    idle();const entry=location(value);zipUpdate.saveTarget(entry.path,value.name);return state();
   }
   case 'location-forget':{
    idle();const entry=location(value),list=zipUpdate.history[entry.role];
    if(!list.includes(entry.path))throw Error('位置已變更');
    zipUpdate.history[entry.role]=list.filter(x=>x!==entry.path);
    if(entry.role==='savedTargets')zipUpdate.history.targetDetails=zipUpdate.history.targetDetails.filter(x=>x.path!==entry.path);
    zipUpdate.save();return state();
   }
   case 'location-output':await service.setOutput('new',location(value).path);return state();
   case 'profile-import':{
    idle();if(!Array.isArray(value)||!value.length||value.length>50)throw Error('範本清單無效');
    const next=service.profiles().slice();
    for(const item of value){
     if(!['folder','file','archive'].includes(item?.mode)||typeof item.name!=='string'||!item.name.trim()||item.name.length>80||!Array.isArray(item.paths)||item.paths.length!==2)throw Error('範本格式無效');
     const paths=item.paths.map(x=>safePath(x,root));require('./zip-create').rules(item.exclude);
     if(next.some(x=>x.name===item.name))continue;
     next.push({name:item.name,mode:item.mode,...require('./compare-archive').mappings(item.mode,item.prefixes),paths,exclude:item.exclude,...(['left','right'].includes(item.output)?{output:item.output}:{})});
    }
    if(next.length>50)throw Error('合併後超過 50 個範本');
    service.update.history.compareProfiles=next;service.update.save();return state();
   }
   case 'duplicates':return service.duplicates(value);
   case 'inspect-content':return service.guard(()=>require('./compare-content').inspectPair(service));
   case 'state':return state();case 'cancel':return service.cancel();case 'mode':service.setMode(value);return state();
   case 'choose-folder':if(service.mode!=='archive'||![0,1].includes(value))throw Error('無效來源');return select(value,'folder');
   case 'choose':if(![0,1].includes(value))throw Error('無效來源欄位');return select(value,service.mode);
   case 'source':await service.setSource(value?.side,value?.path);return state();
   case 'location-save':{idle();const item=service.sources[value];if(!item||item.kind!=='folder'||!zipUpdate)throw Error('請選擇資料夾');const checked=safePath(item.path,root);zipUpdate.saveTarget(checked);return state();}
   case 'location':{const entry=location(value);if(!entry||service.mode==='file')throw Error('常用位置已變更');await service.setSource(value.side,entry.path);return state();}
   case 'favorites':{if(!Array.isArray(value)||!value.length||value.length>2)throw Error('請選擇一或兩筆收藏');const store=favorites(),items=store.selection(store.read(),value);for(const item of items){safePath(item.path,root);const checked=store.state(item);if(checked.status!=='ready')throw Error('收藏位置已變更，請重新連結後使用');}await service.setPair(items.map(x=>x.path));return state();}
   case 'tracking':{if(!Array.isArray(value?.indices)||!value.indices.length||value.indices.length>2)throw Error('請選擇一或兩筆追蹤項目');await service.setPair(tracking().selection(value.id,value.token,value.indices).paths);return state();}
   case 'swap':service.swap();return state();
   case 'compare':return service.compare(value?.exclude,value?.archives,value?.method);
   case 'list':return service.list(value||{});
   case 'decision-counts':return service.decisionRows(value||{}).counts;
   case 'decide':return service.decide(value||{});
   case 'output':{
    idle();if(value==='new'){
     const picked=await dialog.showOpenDialog(parent(),{title:'選擇差異輸出資料夾',properties:['openDirectory','createDirectory']});if(picked.canceled)return {canceled:true};await service.setOutput('new',picked.filePaths[0]);
    }else await service.setOutput(value);return state();
   }
   case 'preview':return service.preview(value||{});case 'preview-page':return service.previewPage(value?.token,value?.page);
   case 'document':{const file=await service.documentPath(value?.token,value?.id,value?.side);if(value.action==='preview'&&previewDocument)return previewDocument(file);if(value.action==='locate'&&locate){locate(file);return {opened:true};}throw Error('不支援的文件操作');}
   case 'review':{
    idle();if(!Number.isInteger(value?.revision))throw Error('缺少比較決定版本');const p=service.writable(value?.token,value?.revision),row=p.byId.get(value?.id);if(!row||row.status!=='different'||row.left?.kind!=='file'||row.right?.kind!=='file')throw Error('此項目不可進行文字審查');
    // Use the existing read-only pair authorization; no original file write permission is granted.
    return (textCompare.issueComparisonPair||textCompare.issueZipPair)(['left','right'].map(side=>({name:path.posix.basename(row[side].relative),location:row[side].archive?row[side].archive.path+' → '+row[side].member:row[side].file,review:side==='left'&&row.review?{choices:row.review.choices,whole:row.review.whole,manual:row.review.manual,customText:row.review.customText}:null,read:()=>service.readReview(p.token,row.id,side)})),service.mode!=='archive'&&!row.left.archive&&!row.right.archive);
   }
   case 'stage-review':return service.stageReview(value||{});
   case 'apply':{
    idle();const prepared=service.preparedPlan(value);if(!prepared.rows.length)throw Error('沒有需要寫入的檔案');
    const confirmed=await dialog.showMessageBox(parent(),{type:'warning',title:prepared.bidirectional?'確認雙向同步':'確認檔案比較更新',message:`將 ${prepared.rows.length} 個檔案寫入以下輸出位置？`,detail:prepared.target+'\n覆寫 '+prepared.rows.filter(x=>x.before).length+' 個；新增 '+prepared.rows.filter(x=>!x.before).length+' 個。覆寫前備份，不刪除額外檔案。',buttons:['取消',prepared.bidirectional?'確認雙向同步':'確認寫入'],defaultId:0,cancelId:0,noLink:true});
    if(confirmed.response!==1)return {canceled:true};return fileOperation(()=>service.apply(value));
   }
   case 'history':return service.result(value);
   case 'undo':{idle();const run=service.result(value);const confirmed=await dialog.showMessageBox(parent(),{type:'warning',title:'確認還原比較更新',message:'還原本次更新的 '+run.applied+' 個檔案？',detail:'更新後曾被修改的檔案將保留；新建檔案只有在內容未變時才會移除。',buttons:['取消','還原'],defaultId:0,cancelId:0,noLink:true});return confirmed.response===1?fileOperation(()=>service.undo(value)):{canceled:true};}
   case 'profile-save':service.saveProfile(value?.name,value?.exclude,value?.prefixes);return state();case 'profile-remove':service.removeProfile(value);return state();
   case 'profile-load':await service.loadProfile(value);return state();case 'recent-load':await service.loadRecent(value);return state();
   default:throw Error('不支援的檔案比較操作');
  }
 });
 return service;
}
module.exports={register};
