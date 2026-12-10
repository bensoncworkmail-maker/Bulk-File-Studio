'use strict';
const {randomUUID}=require('node:crypto');
const {readStableBytes}=require('./bounded-file-read');
const {writeWorkspaceFile}=require('./notes-files');
const M=require('./prompt-builder-model');

function create(filename,notify){
 let state=M.defaultState(),library=[],preferences={autosave:false,theme:null},legacyImported=false;
 let revision=0,hasProfile=false,editedDraft=false,readError=false,issue='',timer;
 let viewGroups=M.normalizeViewGroups(),viewAppearance=M.normalizeAppearance(),rememberedGitUrl=null;
 const stateKeys=Object.keys(state);
 const hydrate=raw=>M.readBackup(raw);
 try{
  const raw=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(readStableBytes(filename,{maxBytes:M.backupLimit,label:'提示詞資料'})));
  const saved=hydrate(raw);
  ({library,preferences}=saved);
  state=preferences.autosave?saved.state:M.setupOnly(saved.state);
  legacyImported=raw.legacyImported===true;
  viewGroups=M.normalizeViewGroups(raw.viewGroups);
  viewAppearance=M.normalizeAppearance(raw.viewAppearance);
  rememberedGitUrl=M.rememberableGitUrl(raw.rememberedGitUrl);
  hasProfile=raw.layoutOnly!==true;
 }catch(error){
  if(error.code!=='ENOENT'){
   readError=true;
   issue='無法讀取原有提示詞資料。可以匯出目前內容。';
  }
 }

 function persist({
  draft:nextState=state,library:nextLibrary=library,preferences:nextPreferences=preferences,
  migrated=legacyImported,groups=viewGroups,appearance=viewAppearance,gitUrl=rememberedGitUrl,promptProfile=true
 }={}){
  if(readError)throw Error(issue);
  const saved={...M.backup(nextPreferences.autosave?nextState:M.setupOnly(nextState),nextLibrary,nextPreferences),
   legacyImported:migrated,viewGroups:groups,viewAppearance:appearance,rememberedGitUrl:gitUrl,...(promptProfile?{}:{layoutOnly:true})};
  const text=JSON.stringify(saved);
  if(Buffer.byteLength(text)>M.backupLimit)throw Error('提示詞資料超過 10 MB。可匯出或刪除部分範本。');
  writeWorkspaceFile(filename,text);
  hasProfile=promptProfile;
 }
 function publish(change){
  const data={...change,revision:++revision,issue};
  notify(data);
  return data;
 }
 function flush(){
  if(!timer)return;
  clearTimeout(timer);
  timer=null;
  const previous=issue;
  try{persist();issue='';}
  catch(error){issue=readError?issue:'草稿未能儲存。可匯出備份保留目前內容。';}
  if(issue!==previous)publish({});
 }
 function saveDraft(){
  clearTimeout(timer);
  timer=setTimeout(flush,350);
  timer.unref?.();
 }
 function replace(next,{migrated=legacyImported}={}){
  persist({draft:next.state,library:next.library,preferences:next.preferences,migrated});
  clearTimeout(timer);
  timer=null;
  ({state,library,preferences}=next);
  legacyImported=migrated;
  issue='';
 }
 function saveLocal(change,id){
  // Saving local preferences must still allow migration of the old draft.
  persist({groups:change.viewGroups,appearance:change.viewAppearance,gitUrl:change.rememberedGitUrl,promptProfile:hasProfile});
  clearTimeout(timer);
  timer=null;
  viewGroups=change.viewGroups??viewGroups;
  viewAppearance=change.viewAppearance??viewAppearance;
  if(Object.hasOwn(change,'rememberedGitUrl'))rememberedGitUrl=change.rememberedGitUrl;
  issue='';
  return publish({...change,id});
 }
 function apply(command){
  if(!command||typeof command!=='object'||Array.isArray(command))throw Error('提示詞操作無效');
  const {type,value,id}=command;
  if(type==='remember-git-url'){
   const url=M.rememberableGitUrl(value);
   if(value!==null&&url===null)throw Error('請使用完整的 HTTP／HTTPS 網址，並移除帳密、查詢參數及片段。');
   if(rememberedGitUrl===url)return null;
   return saveLocal({rememberedGitUrl:url},id);
  }
  if(type==='draft'){
   if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(key=>!stateKeys.includes(key)))throw Error('提示詞欄位無效');
   const next=M.normalize({...state,...value});
   const draft=Object.fromEntries(Object.keys(value).map(key=>[key,next[key]]));
   const setupChanged=M.setupFields.some(key=>next[key]!==state[key]);
   if(setupChanged){
    persist({draft:next});
    clearTimeout(timer);
    timer=null;
    issue='';
    // Changing the applied preset can also normalize the pending selection.
    draft.presetChoice=next.presetChoice;
   }
   state=next;
   editedDraft=true;
   if(!setupChanged&&preferences.autosave)saveDraft();
   return publish({draft,id});
  }
  if(type==='view-group'){
   const {mode,key,open}=value??{};
   if(!Object.hasOwn(M.viewGroupDefaults,mode)||!Object.hasOwn(M.viewGroupDefaults[mode],key)||typeof open!=='boolean')
    throw Error('提示詞分組設定無效');
   if(M.isGroupOpen(viewGroups,mode,key)===open)return null;
   const groups={...viewGroups,[mode]:{...viewGroups[mode],[key]:open}};
   return saveLocal({viewGroups:groups},id);
  }
  if(['view-size','view-background','view-reset-sizes'].includes(type)){
   const {mode,key,size,background}=value??{};
   if(!Object.hasOwn(viewAppearance,mode))throw Error('提示詞版面模式無效');
   const current=viewAppearance[mode];
   let next;
   if(type==='view-size'){
    if(!Object.hasOwn(M.viewSizes,key)||!(size===null||Number.isFinite(size)))throw Error('提示詞區塊尺寸無效');
    const sizes={...current.sizes};
    if(size===null)delete sizes[key];else sizes[key]=M.viewSize(key,size);
    next={...current,sizes};
   }else if(type==='view-background'){
    if(background!==null&&!M.validBackground(background))throw Error('請輸入有效的六位十六進位色碼');
    next={...current,background:background?.toLowerCase()??null};
   }else{
    next={...current,sizes:{}};
   }
   if(JSON.stringify(current)===JSON.stringify(next))return null;
   const appearance={...viewAppearance,[mode]:next};
   return saveLocal({viewAppearance:appearance},id);
  }
  if(type==='preferences'){
   if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(key=>!['autosave','theme'].includes(key)))throw Error('提示詞設定無效');
   const next={...preferences,...value};
   if(typeof next.autosave!=='boolean'||![null,'light','dark','graphite'].includes(next.theme))throw Error('提示詞設定無效');
   replace({state,library,preferences:next});
   return publish({preferences,id});
  }
  if(type==='save-template'){
   const {name:input,includeTask,replaceId,replaceDate}=value??{};
   const name=typeof input==='string'?input.trim():'';
   if(!name||name.length>80||typeof includeTask!=='boolean')throw Error('請輸入有效的範本名稱及儲存方式');
   if(includeTask&&!state.objective.trim())throw Error('請填寫任務目標，再儲存含任務文字的範本');
   if(M.gitUrl(state)===null||M.gitBase(state)===null)throw Error('請修正 Git 儲存庫網址或 PR 目標分支');
   const existing=library.find(item=>item.name===name);
   if((existing?.id??null)!==replaceId)throw Error('同名範本已變更。請確認後再儲存。');
   if(replaceDate!==undefined&&existing?.date!==replaceDate)throw Error('範本已在另一個視窗更新，請核對後再取代。');
   if(!existing&&library.length>=M.templateLimit)throw Error('已達範本數量上限');
   const item={id:existing?.id||randomUUID(),name,date:new Date().toISOString(),includeTask,state:M.templateState(state,includeTask)};
   replace({state,preferences,library:[item,...library.filter(entry=>entry.id!==item.id)]});
   return publish({library,id});
  }
  if(type==='delete-template'){
   replace({state,preferences,library:library.filter(item=>item.id!==value)});
   return publish({library,id});
  }
  if(type==='import'){
   replace(hydrate(value),{migrated:legacyImported});
   return publish({draft:state,library,preferences,id});
  }
  if(type==='legacy'){
   if(legacyImported)return null;
   const old=hydrate(value);
   const takeLegacyDraft=!hasProfile&&!editedDraft;
   const hasPresetIds=new Set(library.map(item=>item.id));
   replace({state:takeLegacyDraft?old.state:state,preferences:takeLegacyDraft?old.preferences:preferences,
    library:[...library,...old.library.filter(item=>!hasPresetIds.has(item.id))].slice(0,M.templateLimit)},{migrated:true});
   return publish({draft:state,library,preferences,id});
  }
  throw Error('提示詞操作無效');
 }
 return {get:()=>({draft:state,library,preferences,viewGroups,viewAppearance,rememberedGitUrl,revision,issue,legacyImported}),apply,flush};
}
module.exports={create};
