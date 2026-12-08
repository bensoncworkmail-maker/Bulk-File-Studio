'use strict';
(() => {
 const $=id=>document.getElementById(id),model=window.promptBuilderModel,api=window.promptBuilderAPI;
 const draftKey='development-prompt-builder.draft.v1',libraryKey='development-prompt-builder.templates.v1';
 const platformCopy=navigator.platform.startsWith('Mac')?'⌘+Enter':'Ctrl+Enter';
 const actions=Array.from(document.querySelectorAll('[data-export]'));
 let state=model.defaultState(),library=[],preferences={autosave:false,theme:null},appTheme='light',noticeTimer;
 let draftIssue=false,libraryIssue=false,migrating=false;

 function notice(message){
  const status=$('notice');
  status.textContent=message;
  status.hidden=false;
  clearTimeout(noticeTimer);
  noticeTimer=setTimeout(()=>status.hidden=true,3500);
 }
 function storageStatus(){
  $('storage-status').textContent=draftIssue||libraryIssue?'本機儲存有問題，可匯出備份保留目前內容。':
   preferences.autosave?'草稿會儲存在這部裝置。':'草稿記憶已關閉。';
 }
 function storeDraft(){
  try{
   localStorage.setItem(draftKey,JSON.stringify({...preferences,draft:preferences.autosave?state:null}));
   draftIssue=false;
  }catch{draftIssue=true;}
  storageStatus();
 }
 function storeLibrary(){
  try{
   localStorage.setItem(libraryKey,JSON.stringify(library));
   libraryIssue=false;
  }catch{libraryIssue=true;}
  storageStatus();
  return !libraryIssue;
 }
 function load(){
  try{
   const saved=JSON.parse(localStorage.getItem(draftKey));
   if(saved){
    preferences={autosave:saved.autosave===true,theme:['light','dark','graphite'].includes(saved.theme)?saved.theme:null};
    if(preferences.autosave)state=model.normalize(saved.draft);
   }
  }catch{draftIssue=true;}
  try{library=model.normalizeLibrary(JSON.parse(localStorage.getItem(libraryKey)));}
  catch{libraryIssue=true;}
  storageStatus();
 }
 function refresh(){
  const hasObjective=Boolean(state.objective.trim()),valid=model.gitUrl(state)!==null;
  const text=model.generate(state);
  $('preview').value=text;
  $('char-count').textContent=text.length.toLocaleString()+' 字元';
  $('validation-count').textContent=state.validation.length+' 項';
  $('deliverables-count').textContent=state.deliverables.length+' 項';
  $('git-field').hidden=!state.deliverables.includes('git');
  $('git-error').hidden=valid;
  $('gitUrl').setAttribute('aria-invalid',String(!valid));
  for(const control of [$('copy'),$('save-template'),...actions])control.disabled=!hasObjective||!valid;
  const conflict=state.principles.includes('minimal')&&state.deliverables.some(item=>['zip','git','version'].includes(item));
  $('preview-notice').classList.toggle('warning',conflict);
  $('preview-notice').textContent=!hasObjective?'填寫任務目標後即可複製或匯出。':!valid?'請先修正「交付內容」中的 Git 儲存庫網址。':
   conflict?'「只分析，不修改」與目前選取的交付項目可能衝突。':'可按 '+platformCopy+' 複製提示詞。';
 }
 function changed(){
  refresh();
  if(preferences.autosave)storeDraft();
 }
 function setTheme(){
  document.documentElement.dataset.theme=preferences.theme||appTheme;
  $('theme').textContent=document.documentElement.dataset.theme==='light'?'深色主題':'淺色主題';
 }
 function sync(){
  for(const field of [...Object.keys(model.fields),'language','format','preset'])$(field).value=state[field];
  for(const checkbox of document.querySelectorAll('[data-group]'))checkbox.checked=state[checkbox.dataset.group].includes(checkbox.value);
  $('autosave').checked=preferences.autosave;
  setTheme();
  refresh();
 }
 function appendField(id,value){
  const current=state[id];
  const next=[current,value].filter(Boolean).join('\n');
  if(next.length>model.fields[id]){
   notice('欄位字數已達上限，請先縮短內容。');
   return false;
  }
  state[id]=next;
  $(id).value=next;
  changed();
  return true;
 }
 function usePreset(id){
  const next=model.applyPreset(state,id);
  const replacesText=state.objective.trim()&&state.objective!==next.objective;
  const replacesGit=state.deliverables.includes('git')&&!next.deliverables.includes('git');
  if((replacesText||replacesGit)&&!confirm('套用範本會更新目標與勾選項目。要繼續嗎？')){
   $('preset').value=state.preset;
   return;
  }
  state=next;
  sync();
  if(preferences.autosave)storeDraft();
  $('objective').focus();
 }
 function chooseDelivery(id){
  state.deliverables=[...new Set([...state.deliverables.filter(item=>!['zip','git'].includes(item)),id,'summary'])];
  sync();
  if(id==='git')$('gitUrl').focus();
  if(preferences.autosave)storeDraft();
 }
 function renderOptions(){
  for(const [id,label] of model.presets)$('preset').add(new Option(label,id));
  for(const [group,items] of Object.entries(model.options)){
   for(const [id,label,hint] of items){
    const wrapper=document.createElement('label'),check=document.createElement('input'),text=document.createElement('span'),detail=document.createElement('small');
    wrapper.className='check';
    check.type='checkbox';
    check.value=id;
    check.dataset.group=group;
    detail.textContent=hint;
    text.append(label,detail);
    wrapper.append(check,text);
    $(group).append(wrapper);
    check.addEventListener('change',()=>{
     const selected=new Set(state[group]);
     if(check.checked)selected.add(id);else selected.delete(id);
     state[group]=[...selected];
     changed();
    });
   }
  }
  for(const [label,english,chinese] of model.chips){
   $('context-chips').append(button(label,()=>{
    const line=state.language==='zh'?chinese:english;
    if(!state.context.split('\n').includes(line))appendField('context',line);
   }));
  }
 }
 function button(text,action){
  const control=document.createElement('button');
  control.type='button';
  control.textContent=text;
  control.addEventListener('click',action);
  return control;
 }
 function renderLibrary(){
  const list=$('template-list');
  list.replaceChildren();
  $('saved-count').textContent=library.length+' 筆';
  for(const item of library){
   const row=document.createElement('li'),name=document.createElement('strong');
   name.className='template-name';
   name.textContent=item.name;
   const apply=button('套用',()=>{
    if(!confirm('套用此範本會取代目前表單。要繼續嗎？'))return;
    state=model.normalize(item.state);
    sync();
    if(preferences.autosave)storeDraft();
    notice('已套用範本');
   });
   const remove=button('刪除',()=>{
    if(!confirm('刪除「'+item.name+'」？'))return;
    library=library.filter(entry=>entry.id!==item.id);
    notice(storeLibrary()?'已刪除範本':'此變更尚未寫入本機，請匯出備份。');
    renderLibrary();
   });
   apply.setAttribute('aria-label','套用範本 '+item.name);
   remove.setAttribute('aria-label','刪除範本 '+item.name);
   row.append(name,apply,remove);
   list.append(row);
  }
 }
 async function run(operation){
  try{await operation();}
  catch(error){notice(String(error.message||error));}
 }
 function copy(){
  if($('copy').disabled)return;
  return run(async()=>{
   await api.copy($('preview').value);
   notice('已複製提示詞');
  });
 }
 function chooseFile(extension,value){
  return run(async()=>{
   const result=await api.exportFile(extension,value);
   if(!result.canceled)notice('已匯出'+(extension==='json'?'備份':'提示詞'));
  });
 }
 for(const [id,limit] of Object.entries(model.fields)){
  $(id).maxLength=limit;
  $(id).addEventListener('input',()=>{
   state[id]=$(id).value;
   changed();
  });
 }
 $('apply-preset').addEventListener('click',()=>usePreset($('preset').value));
 for(const control of document.querySelectorAll('[data-preset]'))control.addEventListener('click',()=>usePreset(control.dataset.preset));
 for(const control of document.querySelectorAll('[data-delivery]'))control.addEventListener('click',()=>chooseDelivery(control.dataset.delivery));
 $('language').addEventListener('change',()=>{
  state=model.changeLanguage(state,$('language').value);
  $('objective').value=state.objective;
  changed();
 });
 $('format').addEventListener('change',()=>{
  state.format=$('format').value;
  changed();
 });
 $('autosave').addEventListener('change',()=>{
  preferences.autosave=$('autosave').checked;
  storeDraft();
 });
 $('theme').addEventListener('click',()=>{
  preferences.theme=document.documentElement.dataset.theme==='light'?'dark':'light';
  setTheme();
  storeDraft();
 });
 $('reset').addEventListener('click',()=>{
  if(!confirm('重設目前表單？已儲存的常用範本會保留。'))return;
  state=model.defaultState();
  sync();
  if(preferences.autosave)storeDraft();
  $('objective').focus();
 });
 $('paste').addEventListener('click',()=>run(async()=>{
  const text=(await api.readClipboard()).trim();
  if(!text){notice('剪貼簿沒有可貼上的文字。');return;}
  if(appendField('req',text)){$('req').focus();notice('已加到具體需求');}
 }));
 $('copy').addEventListener('click',copy);
 $('select').addEventListener('click',()=>{$('preview').focus();$('preview').select();});
 $('jump-preview').addEventListener('click',()=>$('preview').focus());
 for(const control of actions)control.addEventListener('click',()=>chooseFile(control.dataset.export,$('preview').value));
 $('backup').addEventListener('click',()=>chooseFile('json',JSON.stringify(model.backup(state,library,preferences),null,2)));
 $('import').addEventListener('click',()=>run(async()=>{
  if(migrating)return;
  migrating=true;
  try{
   const text=await api.importFile();
   if(text===null)return;
   const backup=model.readBackup(JSON.parse(text));
   if(!confirm('匯入會取代目前表單、設定與常用範本。要繼續嗎？'))return;
   ({state,library,preferences}=backup);
   sync();
   renderLibrary();
   storeDraft();
   storeLibrary();
   notice(draftIssue||libraryIssue?'已匯入目前視窗，本機有資料未能寫入。':'已匯入備份');
  }finally{migrating=false;}
 }));
 $('template-form').addEventListener('submit',event=>{
  event.preventDefault();
  if($('save-template').disabled)return;
  const field=$('template-name'),name=field.value.trim();
  if(!name){field.focus();notice('請輸入範本名稱。');return;}
  const existing=library.find(item=>item.name===name);
  if(existing&&!confirm('更新同名範本「'+name+'」？'))return;
  if(!existing&&library.length>=model.templateLimit){notice('範本已達 '+model.templateLimit+' 筆上限。');return;}
  const entry={id:existing?.id||crypto.randomUUID(),name,date:new Date().toISOString(),state:model.normalize(state)};
  library=[entry,...library.filter(item=>item.id!==entry.id)];
  notice(storeLibrary()?'已儲存範本':'已保留於目前視窗，請匯出備份。');
  field.value='';
  renderLibrary();
 });
 document.addEventListener('keydown',event=>{
  if(event.key==='Enter'&&(event.ctrlKey||event.metaKey)&&!event.altKey&&!event.shiftKey&&!event.isComposing&&!event.repeat){
   event.preventDefault();
   copy();
  }
 });
 load();
 renderOptions();
 renderLibrary();
 sync();
 run(async()=>{appTheme=await api.theme();setTheme();});
})();
