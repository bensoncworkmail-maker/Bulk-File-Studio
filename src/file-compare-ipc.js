'use strict';
const fs=require('node:fs'),path=require('node:path');
const {FileCompare}=require('./file-compare-core');
const {safePath}=require('./file-compare-source');
function register({handle,root,dialog,parent,fileOperation,textCompare,progress,favorites,tracking,zipUpdate,previewDocument,locate}){
 const service=new FileCompare(root,{progress});
 function locations(){
  // Read the existing ZIP location records without rewriting or migrating their roles.
  const value=zipUpdate?.history||{};
  const results=[];for(const role of ['sourceFolders','batchSourceFolders','targetFolders','savedTargets'])for(const folder of Array.isArray(value[role])?value[role]:[]){
   if(typeof folder!=='string'||results.some(x=>x.path===folder))continue;
   try{const checked=safePath(folder,root);if(!fs.lstatSync(checked).isDirectory())continue;results.push({path:checked,name:(value.targetDetails||[]).find?.(x=>x?.path===folder)?.name||'',role});}catch{}
  }
  return results.slice(0,80);
 }
 const state=()=>({...service.state(),locations:locations()});
 const idle=()=>service.assertIdle();
 const select=async(side,mode)=>{
  idle();const properties=[mode==='folder'?'openDirectory':'openFile'];const defaultPath=service.sources[side]?.path;
  const picked=await dialog.showOpenDialog(parent(),{title:'選擇'+(side===0?'左側':'右側')+'比較來源',properties,defaultPath});
  if(picked.canceled)return {canceled:true};await service.setSource(side,picked.filePaths[0]);return state();
 };
 handle('file-compare',async(_,action,value)=>{
  switch(action){
   case 'state':return state();case 'cancel':return service.cancel();case 'mode':service.setMode(value);return state();
   case 'choose':if(![0,1].includes(value))throw Error('無效來源欄位');return select(value,service.mode);
   case 'source':await service.setSource(value?.side,value?.path);return state();
   case 'location-save':{idle();const item=service.sources[value];if(!item||item.kind!=='folder'||!zipUpdate)throw Error('請選擇資料夾');const checked=safePath(item.path,root);zipUpdate.saveTarget(checked);return state();}
   case 'location':{const entry=locations()[value?.index];if(!entry||service.mode!=='folder')throw Error('常用位置已變更');await service.setSource(value.side,entry.path);return state();}
   case 'favorites':{if(!Array.isArray(value)||!value.length||value.length>2)throw Error('請選擇一或兩筆收藏');const store=favorites(),items=store.selection(store.read(),value);for(const item of items){safePath(item.path,root);const checked=store.state(item);if(checked.status!=='ready')throw Error('收藏位置已變更，請重新連結後使用');}await service.setPair(items.map(x=>x.path));return state();}
   case 'tracking':{if(!Array.isArray(value?.indices)||!value.indices.length||value.indices.length>2)throw Error('請選擇一或兩筆追蹤項目');await service.setPair(tracking().selection(value.id,value.token,value.indices).paths);return state();}
   case 'swap':service.swap();return state();
   case 'compare':return service.compare(value?.exclude);
   case 'list':return service.list(value||{});
   case 'decide':return service.decide(value||{});
   case 'output':{
    idle();if(value==='new'){
     const picked=await dialog.showOpenDialog(parent(),{title:'選擇差異輸出資料夾',properties:['openDirectory','createDirectory']});if(picked.canceled)return {canceled:true};await service.setOutput('new',picked.filePaths[0]);
    }else await service.setOutput(value);return state();
   }
   case 'preview':return service.preview(value||{});case 'preview-page':return service.previewPage(value?.token,value?.page);
   case 'document':{const file=await service.documentPath(value?.token,value?.id,value?.side);if(value.action==='preview'&&previewDocument)return previewDocument(file);if(value.action==='locate'&&locate){locate(file);return {opened:true};}throw Error('不支援的文件操作');}
   case 'review':{
    idle();if(!Number.isInteger(value?.revision))throw Error('缺少比較決定版本');const p=service.get(value?.token,value?.revision),row=p.byId.get(value?.id);if(!row||row.status!=='different'||row.left?.kind!=='file'||row.right?.kind!=='file')throw Error('此項目不可進行文字審查');
    // Use the existing read-only pair authorization; no original file write permission is granted.
    return textCompare.issueZipPair(['left','right'].map(side=>({name:path.basename(row[side].file),location:row[side].file,review:side==='left'&&row.review?{choices:row.review.choices,whole:row.review.whole,manual:row.review.manual,customText:row.review.customText}:null,read:()=>service.readReview(p.token,row.id,side)})));
   }
   case 'stage-review':return service.stageReview(value||{});
   case 'apply':{
    idle();const prepared=service.preparedPlan(value);if(!prepared.rows.length)throw Error('沒有需要寫入的檔案');
    const confirmed=await dialog.showMessageBox(parent(),{type:'warning',title:'確認檔案比較更新',message:`將 ${prepared.rows.length} 個檔案寫入以下輸出位置？`,detail:prepared.target+'\n覆寫 '+prepared.rows.filter(x=>x.before).length+' 個；新增 '+prepared.rows.filter(x=>!x.before).length+' 個。覆寫前備份，不刪除額外檔案。',buttons:['取消','確認寫入'],defaultId:0,cancelId:0,noLink:true});
    if(confirmed.response!==1)return {canceled:true};return fileOperation(()=>service.apply(value));
   }
   case 'history':return service.result(value);
   case 'undo':{idle();const run=service.result(value);const confirmed=await dialog.showMessageBox(parent(),{type:'warning',title:'確認還原比較更新',message:'還原本次更新的 '+run.applied+' 個檔案？',detail:'更新後曾被修改的檔案將保留；新建檔案只有在內容未變時才會移除。',buttons:['取消','還原'],defaultId:0,cancelId:0,noLink:true});return confirmed.response===1?fileOperation(()=>service.undo(value)):{canceled:true};}
   case 'profile-save':service.saveProfile(value?.name,value?.exclude);return state();case 'profile-remove':service.removeProfile(value);return state();
   case 'profile-load':await service.loadProfile(value);return state();case 'recent-load':await service.loadRecent(value);return state();
   default:throw Error('不支援的檔案比較操作');
  }
 });
 return service;
}
module.exports={register};
