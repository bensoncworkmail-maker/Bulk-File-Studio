'use strict';
const {collectRuleSources,scanRuleConflicts,explainRuleConflicts,CONFLICT_LIMIT}=require('./file-rules');
const {locationPath}=require('./notes-location-links');
const {withIntranetPaths}=require('./intranet-path');
function registerWorkflow(options){
 const {handle,dialog,parent,tracking,favorites,productivity,clipboard}=options;
 const service=new(require('./workflow-service').WorkflowService)(options);
 function ensure(){if(options.blocked())throw Error('另一項操作仍在處理，請稍候');}
 handle('workflow-ocr-draft',(_,input)=>{ensure();return service.saveOcrDraft(input);});
 handle('workflow-state',()=>service.state());
 handle('workflow-select',async(_,source)=>{
  ensure();if(source?.kind==='tracking')return service.select(tracking.selection(source.id,source.token,source.indices).paths);
  if(source?.kind==='favorites'){if(!Array.isArray(source.ids)||source.ids.length>1000)throw Error('收藏選取無效');return service.select(source.ids.map(id=>favorites.get(id,true).path));}
  if(!['files','folders','image'].includes(source?.kind))throw Error('來源類型無效');const value=await dialog.showOpenDialog(parent(),{title:source.kind==='image'?'選擇一張圖片':'選擇來源',properties:source.kind==='image'?['openFile']:[source.kind==='folders'?'openDirectory':'openFile','multiSelections'],...(source.kind==='image'?{filters:[{name:'圖片',extensions:['png','jpg','jpeg','bmp','gif','webp']}]}:{})});return value.canceled?{canceled:true}:service.select(value.filePaths);
 });
 handle('workflow-snippet',(_,id,values,recordId,copy)=>service.snippet(id,values,recordId,copy===true));
 handle('workflow-snippet-paste',async(_,id,values,recordId,token)=>{
  ensure();
  const original=token===undefined?null:service.take(token,'snippet-target');
  if(original&&original.id!==id)throw Error('貼上目標與片段不符，請重新開啟外部選單');
  await service.snippet(id,values,recordId,true);
  if(process.platform!=='win32')throw Error('文字已複製；立即貼上需要 Windows');
  const paste=require('./snippet-paste'),window=parent();
  if(original){
   service.take(token,'snippet-target',true);
   if(Date.now()-original.target.at>60000)throw Error('原視窗的貼上目標已逾時，文字已複製');
   window.hide();
   try{return await paste.paste({target:{...original.target,noActivate:false}});}
   catch(error){window.show();throw Error(error.message+'。文字已複製，可手動貼上。');}
  }
  await paste.warm();window.hide();await new Promise(resolve=>setTimeout(resolve,250));
  const target=await paste.capture();
  if(!target){window.show();throw Error('文字已複製，無法確定前一視窗；請切換至目標後手動貼上');}
  try{return await paste.paste({target:{...target,noActivate:true}});}
  catch(error){window.show();throw error;}
 });
 handle('workflow-snippet-result',async(_,text)=>{
  ensure();
  if(typeof text!=='string'||!text||text.length>100000||text.includes('\0'))throw Error('代入內容無效');
  await clipboard.writeText(text);
  if(process.platform!=='win32')throw Error('已複製文字，立即貼上需要 Windows');
  const paste=require('./snippet-paste'),window=parent();
  await paste.warm();window.hide();await new Promise(resolve=>setTimeout(resolve,250));
  const target=await paste.capture();
  if(!target){window.show();throw Error('文字已複製，無法確定前一視窗；請切換至目標後手動貼上');}
  try{return await paste.paste({target:{...target,noActivate:true}});}
  catch(error){window.show();throw error;}
 });
 handle('workflow-clipboard',async(_,complete)=>{
  const text=await clipboard.readText();
  // Quick capture must never offer a truncated snippet for saving.
  if(complete===true&&text.length>100000)return null;
  return text.slice(0,100000);
 });
 handle('workflow-ocr-copy',async(_,text)=>{
  const value=require('./workflow-model').text(text,100000);
  if(!value.trim())throw Error('沒有辨識文字可複製');
  await clipboard.writeText(value);return {notice:'已複製辨識文字。'};
 });
 handle('workflow-ocr',async(_,token,language)=>{ensure();const paths=service.selection(token);if(paths.length!==1)throw Error('OCR 請只選取一張圖片');return require('./windows-ocr').recognize(paths[0],{language});});
 handle('workflow-preview-file',(_,token,index)=>{const paths=service.selection(token);if(!Number.isSafeInteger(index)||!paths[index])throw Error('請選取一個來源');return productivity.previewFile(paths[index],'window');});
 handle('workflow-rules-preview',async(_,input)=>{
  ensure();
  const selected=typeof input==='string'?service.selection(input):input?.paths;
  if(!Array.isArray(selected)||!selected.length||selected.length>CONFLICT_LIMIT)throw Error('請加入 1–1,000 個來源位置');
  const paths=selected.map(locationPath);
  const rules=productivity.store.get().rules;
  if(!rules.length)throw Error('請先儲存至少一條整理規則');
  const rows=await withIntranetPaths(paths,async()=>{
   const expanded=await collectRuleSources(paths,typeof input==='string'?[]:input.indexed,CONFLICT_LIMIT);
   return scanRuleConflicts(expanded,rules);
  });
  const token=service.token({kind:'rule-analysis',rules,rows});
  return {token,rows:rows.map(({facts,...row},index)=>({...row,index}))};
 });
 handle('workflow-rules-detail',(_,token,index)=>{
  const {rows,rules}=service.take(token,'rule-analysis');
  if(!Number.isSafeInteger(index)||!rows[index])throw Error('請選取一筆比對結果');
  return explainRuleConflicts(rows[index],rules);
 });
 return service;
}
module.exports={registerWorkflow};
