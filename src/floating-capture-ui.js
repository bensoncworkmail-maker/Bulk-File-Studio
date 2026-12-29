'use strict';
(() => {
 const $=id=>document.getElementById(id),api=window.captureAPI;let data,token=null,busy=false,completed=false;const getters=[];const favoriteChecks=[],tagChecks=[],favoriteIds=new Set();let saveAndAdd=false,choicesRequest=0;
 const node=(tag,text)=>{const item=document.createElement(tag);if(text!==undefined)item.textContent=text;return item;},tags=()=>$('capture-tags').value.split(/[,，\n]/).map(tag=>tag.trim()).filter(Boolean);
 function status(message,error=false){if(error)window.studioDiagnostics?.report('capture-status',message);$('capture-status').textContent=message;$('capture-status').className=error?'error':'';}
 function lock(value){busy=value;if(!busy)showMode();$('capture-spinner').hidden=!value;$('capture-form').setAttribute('aria-busy',String(value));for(const input of $('capture-form').querySelectorAll('input,select,textarea'))input.disabled=value||completed;$('capture-check').disabled=value||!data||completed;$('capture-confirm').disabled=value||(!token&&data?.kind!=='new-record')||completed;$('capture-close').disabled=value;$('capture-save-add').disabled=value||(!token&&data?.kind!=='new-record')||completed;for(const button of $('capture-fields').querySelectorAll('button'))button.disabled=value||completed;}
 function showMode(){
  const direct=data?.kind==='new-record';
  $('capture-mode').textContent=completed?'已完成':token?'確認預覽':direct?'快速新增':data?.kind==='import-paths'?'匯入收藏':'批次新增';
  $('capture-check').classList.toggle('primary',!direct&&!token);
  $('capture-confirm').classList.toggle('primary',direct||Boolean(token));
  if(data?.kind==='import-paths'){
   const count=($('capture-text').value||'').match(/^[^\S\r\n]*\S.*$/gm)?.length||0;
   $('capture-lines').textContent=count+' 行非空白輸入 · Ctrl + Enter 預覽或確認';
  }
 }
 function invalidate(event){
  if(busy||completed||['capture-tag-search','capture-favorite-search','capture-keep-values'].includes(event?.target?.id))return;
  token=null;showMode();$('capture-preview').hidden=true;$('capture-confirm').disabled=data?.kind!=='new-record';$('capture-save-add').disabled=data?.kind!=='new-record';status(data?.kind==='new-record'?'可儲存並關閉，或先預覽。':'內容已更新，請先預覽再確認。');}
 function field(item){
  if(window.structuredNoteModel?.isType(item.type)){
   const group=node('div'),caption=node('strong',item.label);
   const editor=window.structuredNoteUI.editor(item.type,[],invalidate);
   group.append(caption,editor.element);$('capture-fields').append(group);
   getters.push({id:item.id,get:editor.value,clear:editor.clear});
   return;
  }
  const label=node('label'),caption=node('span',item.label);label.append(caption);let control;
  if(['select','multiselect','relation'].includes(item.type)){
   control=node('select');control.multiple=item.type==='multiselect'||item.type==='relation'&&item.id!==data.parentId;
   if(!control.multiple){const empty=node('option','請選擇');empty.value='';control.append(empty);}
   const choices=item.type==='relation'?(data.relations[item.id]||[]):item.options.map(value=>({id:value,title:value}));for(const option of choices){const entry=node('option',option.title);entry.value=option.id;if(item.id===data.parentId&&option.id===data.masterId)entry.selected=true;control.append(entry);}if(item.id===data.parentId){control.value=data.masterId||'';control.required=true;caption.textContent=item.label+' *';}
   getters.push({id:item.id,control,get:()=>control.multiple?Array.from(control.options).filter(option=>option.selected).map(option=>option.value):item.type==='relation'?(control.value?[control.value]:[]):control.value});
   if(item.type==='relation'&&choices.length>8){const search=node('input');search.type='search';search.placeholder='搜尋'+item.label;search.setAttribute('aria-label','搜尋'+item.label);search.addEventListener('input',()=>{const query=search.value.toLocaleLowerCase();for(const option of control.options)option.hidden=Boolean(option.value)&&!option.textContent.toLocaleLowerCase().includes(query);});label.append(search);}
   if(control.multiple)label.append(node('small','可按 Ctrl／Command 選擇多項。'));
  }else{
   control=node(item.type==='longtext'?'textarea':'input');
   // HTMLTextAreaElement.type is readonly; only input controls accept a type.
   if(item.type==='longtext'){control.rows=3;control.maxLength=20000;}
   else{control.type=item.type==='checkbox'?'checkbox':item.type==='number'?'number':item.type==='date'?'date':item.type==='email'?'email':item.type==='url'?'url':'text';if(item.type==='number')control.step='any';control.maxLength=2000;}
   getters.push({id:item.id,control,get:()=>item.type==='checkbox'?control.checked:item.type==='number'?(control.value===''?'':Number(control.value)):control.value});
  }
  const initial=data.form?.defaults?.[item.id];if(initial!==undefined&&item.id!==data.parentId){if(item.type==='checkbox')control.checked=initial===true;else if(control.multiple)for(const option of control.options)option.selected=Array.isArray(initial)&&initial.includes(option.value);else control.value=String(initial);}
  if(item.type==='date'){const tools=node('div');tools.className='capture-date-tools';for(const [labelText,offset] of [['今天',0],['明天',1],['清除',null]]){const button=node('button',labelText);button.type='button';button.addEventListener('click',()=>{if(offset===null)control.value='';else{const date=new Date();date.setDate(date.getDate()+offset);control.value=date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0')+'-'+String(date.getDate()).padStart(2,'0');}invalidate();});tools.append(button);}label.append(tools);}
  control.id='capture-field-'+item.id;label.htmlFor=control.id;control.setAttribute('aria-label',item.label);label.append(control);$('capture-fields').append(label);
 }
 function renderTags(){const root=$('capture-tag-options'),query=$('capture-tag-search').value.toLocaleLowerCase(),options=(data.tagOptions||[]).filter(tag=>tag.toLocaleLowerCase().includes(query));root.replaceChildren();tagChecks.length=0;$('capture-tag-empty').hidden=Boolean(options.length);$('capture-tag-empty').textContent=query?'沒有符合搜尋的現有標籤。':'目前沒有現有標籤，可直接輸入新標籤。';for(const tag of options.slice(0,200)){const label=node('label'),check=node('input');check.type='checkbox';check.checked=tags().some(value=>value.toLocaleLowerCase()===tag.toLocaleLowerCase());check.disabled=busy||completed;check.addEventListener('change',()=>{const values=tags().filter(value=>value.toLocaleLowerCase()!==tag.toLocaleLowerCase());if(check.checked)values.push(tag);$('capture-tags').value=values.join(', ');invalidate();});label.append(check,node('span',tag));root.append(label);tagChecks.push({tag,check});}}
 async function refreshChoices(){if(!data||completed)return;const request=++choicesRequest;try{const next=await api.get();if(request!==choicesRequest||completed)return;data.tagOptions=next.tagOptions;data.favoriteOptions=next.favoriteOptions;renderTags();renderFavorites();}catch(error){if(request===choicesRequest&&!busy&&!completed)status('無法更新選項：'+String(error.message||error),true);}}
 function renderFavorites(){const root=$('capture-favorite-options'),query=$('capture-favorite-search').value.toLocaleLowerCase();root.replaceChildren();favoriteChecks.length=0;for(const item of (data.favoriteOptions||[]).filter(item=>(item.label+' '+item.path).toLocaleLowerCase().includes(query)).slice(0,200)){const label=node('label'),check=node('input');check.type='checkbox';check.checked=favoriteIds.has(item.id);check.disabled=busy||completed;check.addEventListener('change',()=>{check.checked?favoriteIds.add(item.id):favoriteIds.delete(item.id);invalidate();});label.append(check,node('span',(item.type==='folder'?'▸ ':'')+item.label));label.title=item.path;root.append(label);favoriteChecks.push({item,check,label});}}
 async function init(){
  try{data=await api.get();document.documentElement.dataset.theme=data.theme;document.documentElement.style.fontSize=(data.fontSize||'13')+'px';$('capture-heading').title=$('capture-heading').textContent=data.label;$('capture-tags').value=data.tags.join(', ');const imports=data.kind==='import-paths',drop=data.kind==='drop-records';$('capture-repeat-options').hidden=imports||drop;$('capture-save-add').hidden=imports||drop;$('capture-keep-values').checked=data.keepValues!==false;$('capture-import').hidden=!imports;$('capture-record').hidden=imports;$('capture-context').textContent=imports?'每行一個完整路徑，預覽後才加入收藏。':'新增至：'+data.sheet.name+(drop?' · 每個位置建立一筆紀錄':'');
   if(imports){$('capture-text').value=data.text;$('capture-confirm').textContent='確認匯入';}else{const fields=[...data.sheet.fields].sort((a,b)=>{const order=data.form?.fieldOrder||[];return (order.includes(a.id)?order.indexOf(a.id):100)-(order.includes(b.id)?order.indexOf(b.id):100);});for(const item of fields)if(!data.form?.hiddenFields?.includes(item.id)||item.id===data.parentId&&!data.masterId)field(item);$('capture-title').required=!drop;$('capture-title-label').textContent=drop?'名稱前綴（選填，後接原檔案／資料夾名稱）':'紀錄名稱 *';}
   $('capture-drop-zone').hidden=data.kind!=='new-record';$('capture-locations').hidden=data.kind!=='new-record';document.documentElement.dataset.columns=String(data.form?.columns||2);renderTags();renderFavorites();api.onChoicesChanged?.(refreshChoices);window.addEventListener?.('focus',refreshChoices);
   $('capture-paths').hidden=!data.paths.length;$('capture-path-count').textContent='拖放位置 · '+data.paths.length+' 項';for(const item of data.paths)$('capture-path-list').append(node('li',item.path));if(data.kind==='new-record')$('capture-confirm').textContent='儲存並關閉';status(data.kind==='new-record'?'填寫後可直接儲存；預覽為選用。':'請填寫後預覽；確認前不會新增資料。');lock(false);(imports?$('capture-text'):$('capture-title')).focus();
  }catch(error){status(String(error.message||error),true);lock(false);}
 }
 $('capture-form').addEventListener('input',invalidate);$('capture-form').addEventListener('change',invalidate);
 $('capture-form').addEventListener('submit',async event=>{event.preventDefault();if(busy||!data||completed)return;token=null;lock(true);status('正在檢查與產生預覽…');try{const result=await api.preview(data.kind==='import-paths'?{text:$('capture-text').value,tags:tags()}:{title:$('capture-title').value,notes:$('capture-notes').value,tags:tags(),values:Object.fromEntries(getters.map(item=>[item.id,item.get()])),favoriteIds:[...favoriteIds]});token=result.token;$('capture-summary').textContent=result.summary;const list=$('capture-preview-list');list.replaceChildren();for(const row of result.rows){const item=node('li'),title=node('strong',row.title),detail=node('small',row.detail);item.append(title,detail);list.append(item);}$('capture-preview').hidden=false;status('請核對預覽，再按確認。');
  $('capture-preview').focus?.({preventScroll:true});
  $('capture-preview').scrollIntoView?.({block:'start'});}catch(error){$('capture-preview').hidden=true;status(String(error.message||error),true);}finally{lock(false);}});
 const collect=()=>({title:$('capture-title').value,notes:$('capture-notes').value,tags:tags(),values:Object.fromEntries(getters.map(item=>[item.id,item.get()])),favoriteIds:[...favoriteIds]});
 const confirmSave=async()=>{if(busy||completed||(!token&&data?.kind!=='new-record'))return;let nextRecord=false;lock(true);status('正在儲存，請稍候…');try{let result;if(data.kind==='new-record'&&!token){if(saveAndAdd){const preview=await api.preview(collect());result=await api.commit(preview.token);}else result=await api.save(collect());}else result=await api.commit(token);completed=true;token=null;if(saveAndAdd&&data.kind==='new-record'){completed=false;$('capture-title').value='';$('capture-notes').value='';if(!$('capture-keep-values').checked){$('capture-tags').value=data.tags.join(', ');for(const item of getters){if(item.clear){item.clear();continue;}if(item.id===data.parentId){item.control.value=data.masterId||'';continue;}const initial=data.form?.defaults?.[item.id];item.control.value=Array.isArray(initial)?'':initial??'';item.control.checked=initial===true;for(const option of item.control.options||[])option.selected=Array.isArray(initial)&&initial.includes(option.value);}}await api.clearAttachments?.();data.attachments=[];$('capture-attachments').replaceChildren();favoriteIds.clear();await refreshChoices();$('capture-preview').hidden=true;status(result.message+' 可繼續新增下一筆。');nextRecord=true;return;}status(result.message+(result.issues?.length?' '+result.issues.join('；'):''),Boolean(result.issues?.length));$('capture-close').textContent='完成／關閉';if(data.kind==='new-record')try{await api.close();}catch(error){status(result.message+'；關閉視窗失敗：'+String(error.message||error),true);}}catch(error){token=null;$('capture-preview').hidden=true;status(String(error.message||error),true);}finally{saveAndAdd=false;lock(false);if(nextRecord)$('capture-title').focus();}};$('capture-confirm').addEventListener('click',()=>{saveAndAdd=false;return confirmSave();});
 $('capture-save-add').addEventListener('click',()=>{if(!busy&&(token||data?.kind==='new-record')&&!completed){saveAndAdd=true;return confirmSave();}});
 $('capture-form').addEventListener('keydown',event=>{if(event.isComposing||!(event.ctrlKey||event.metaKey)||event.key!=='Enter')return;event.preventDefault();if(event.repeat||busy||completed)return;if(token||data?.kind==='new-record'){saveAndAdd=event.shiftKey&&data.kind==='new-record';confirmSave();}else $('capture-form').requestSubmit();});
 $('capture-tags').addEventListener('input',()=>{const keys=tags().map(tag=>tag.toLocaleLowerCase());for(const item of tagChecks)item.check.checked=keys.includes(item.tag.toLocaleLowerCase());});
 $('capture-favorite-search').addEventListener('input',renderFavorites);$('capture-tag-search').addEventListener('input',renderTags);
 for(const [id,kind] of [['capture-add-file','file'],['capture-add-folder','folder'],['capture-clear-paths','clear']])$(id).addEventListener('click',async()=>{if(busy||completed)return;lock(true);try{const result=await(kind==='clear'?api.clearAttachments():api.choose(kind));renderAttachments(result);status(data.attachments.length?'已附加 '+data.attachments.length+' 個位置。':'未新增位置。');}catch(error){status(String(error.message||error),true);}finally{lock(false);}});
 function renderAttachments(result){data.attachments=result.attachments||[];$('capture-attachments').replaceChildren(...data.attachments.map(item=>node('p',item.path)));$('capture-locations').open=true;token=null;$('capture-preview').hidden=true;}
 for(const name of ['dragenter','dragover'])$('capture-form').addEventListener(name,event=>{if(!Array.from(event.dataTransfer?.types||[]).includes('Files'))return;event.preventDefault();if(data?.kind==='new-record'&&!busy&&!completed){event.dataTransfer.dropEffect='link';$('capture-drop-zone').classList.add('drag-over');}});
 $('capture-form').addEventListener('dragleave',event=>{if(!$('capture-form').contains(event.relatedTarget))$('capture-drop-zone').classList.remove('drag-over');});
 $('capture-form').addEventListener('drop',async event=>{
  event.preventDefault();$('capture-drop-zone').classList.remove('drag-over');
  if(busy||completed||data?.kind!=='new-record')return;
  const files=Array.from(event.dataTransfer?.files||[]);if(!files.length)return;
  lock(true);try{const paths=files.map(file=>api.pathForFile(file));if(paths.some(path=>!path))throw new Error('無法讀取拖放位置，請從檔案總管拖放或使用選取位置');renderAttachments(await api.addAttachments(paths));status('已附加位置；原有欄位已保留，儲存後才建立紀錄。');}catch(error){status(String(error.message||error),true);}finally{lock(false);}
 });
 // Prevent a file dropped outside the form from navigating away from the draft.
 window.addEventListener?.('dragover',event=>{if(Array.from(event.dataTransfer?.types||[]).includes('Files'))event.preventDefault();});
 window.addEventListener?.('drop',event=>event.preventDefault());
 $('capture-close').addEventListener('click',()=>{if(!busy)api.close().catch(error=>status(String(error.message||error),true));});init();
})();
