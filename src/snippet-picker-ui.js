'use strict';
(async()=>{
 const api=window.snippetPicker,M=window.snippetPickerModel,$=id=>document.getElementById(id),groups=[];
 let selecting=false,active;
 const activate=node=>{
  if(!node)return;
  active?.removeAttribute('data-active');
  active=node;active.setAttribute('data-active','');
  active.scrollIntoView?.({block:'nearest'});
 };
 function navigate(key){
  if(selecting||!groups.length)return;
  const group=groups.find(group=>group.node===active?.parentElement);
  if(key==='Enter'){active?.click();return;}
  if(group&&key==='Right'&&active===group.title){
   if(group.node.open)activate(group.buttons[0]);else group.node.open=true;
   return;
  }
  if(group&&key==='Left'){
   if(active!==group.title)activate(group.title);else group.node.open=false;
   return;
  }
  if(key==='Down'||key==='Up'){
   const visible=groups.flatMap(group=>group.node.open?[group.title,...group.buttons]:[group.title]);
   const index=visible.indexOf(active);
   activate(visible[Math.max(0,Math.min(visible.length-1,index+(key==='Down'?1:-1)))]);
  }
 }
 api.onKey?.(navigate);
 function editParameters(data){
  $('parameter-title').textContent=data.title;
  $('parameter-form').hidden=false;
  $('parameter-hint').hidden=false;
  $('picker-action').textContent='填寫參數';
  for(const root of [$('items'),$('hint'),$('copy-notice'),$('expand-all').parentElement])root.hidden=true;
  const form=$('parameter-form'),fields=$('parameter-fields'),record=$('parameter-record'),filter=$('parameter-record-filter');
  const preview=$('parameter-preview'),paste=$('parameter-paste'),copy=$('parameter-copy'),generate=$('parameter-generate');
  const inputs=data.fields.map(({key,label,def})=>{
   const wrapper=document.createElement('label'),text=document.createElement('span');
   const type=def?.type,options=type==='選單'?def.choices.split(','):type==='是／否'?['是','否']:null;
   const input=document.createElement(options?'select':type==='多行'?'textarea':'input');
   if(options)for(const value of ['',...options])input.append(new Option(value,value));
   else if(type==='日期'||type==='數值')input.type=type==='日期'?'date':'number';
   if(def){input.required=!def.optional;input.value=def.value;}
   text.textContent=label;input.maxLength=20000;wrapper.append(text,input);fields.append(wrapper);
   return [key,input];
  });
  paste.hidden=!data.canPaste;
  $('parameter-records').hidden=!data.needsRecord;
  const invalidate=()=>{
   copy.disabled=paste.disabled=true;preview.value='';
   generate.disabled=data.needsRecord&&!record.value;
  };
  let rows=[];
  const records=()=>{
   const previous=record.value,query=filter.value.trim().toLocaleLowerCase();
   rows=data.records.filter(row=>row.name.toLocaleLowerCase().includes(query));
   const placeholder=document.createElement('option');placeholder.textContent=rows.length?'選擇紀錄':'找不到符合的紀錄';placeholder.value='';
   record.replaceChildren(placeholder);
   for(const row of rows){const option=document.createElement('option');option.value=row.id;option.textContent=row.name;record.append(option);}
   record.value=rows.some(row=>row.id===previous)?previous:'';
   invalidate();
  };
  filter.addEventListener('input',records);record.addEventListener('change',invalidate);
  for(const [,input] of inputs)input.addEventListener('input',invalidate);
  records();
  let busy=false;
  async function submit(mode){
   if(busy||data.needsRecord&&!record.value)return;
   busy=true;$('status').hidden=true;form.inert=true;
   try{
    const result=await api.fill(Object.fromEntries(inputs.map(([key,input])=>[key,input.value])),record.value,mode);
    if(mode==='preview'){preview.value=result.text;copy.disabled=paste.disabled=false;}
   }catch(error){failure(error);}
   finally{busy=false;form.inert=false;if(mode==='preview'&&!copy.disabled)copy.focus();}
  }
  form.addEventListener('submit',event=>{event.preventDefault();void submit('preview');});
  copy.addEventListener('click',()=>submit('copy'));paste.addEventListener('click',()=>submit('paste'));
  if(data.canPaste)$('parameter-hint').textContent+=' · Ctrl+Shift+Enter 貼回';
  form.addEventListener('keydown',event=>{
   if(event.isComposing||event.keyCode===229)return;
   if(event.key==='Escape'){event.preventDefault();void api.close();return;}
   if(event.key==='Enter'&&(event.ctrlKey||event.metaKey)){
    event.preventDefault();
    if(event.shiftKey){if(data.canPaste&&!paste.disabled)void submit('paste');}
    else if(!generate.disabled)void submit('preview');
    return;
   }
   if(event.target!==filter||event.altKey||event.ctrlKey||event.metaKey||!['ArrowUp','ArrowDown','Enter'].includes(event.key))return;
   event.preventDefault();
   if(!rows.length)return;
   const current=rows.findIndex(row=>row.id===record.value);
   if(event.key==='Enter'){
    if(current===-1){record.value=rows[0].id;invalidate();}
    (inputs[0]?.[1]||generate).focus();
    return;
   }
   const step=event.key==='ArrowUp'?-1:1;
   const index=current===-1?(step<0?rows.length-1:0):Math.max(0,Math.min(rows.length-1,current+step));
   record.value=rows[index].id;invalidate();
  });
  (data.needsRecord?filter:inputs[0]?.[1]||generate).focus();
 }
 async function selectRow(id){
  if(selecting)return;
  selecting=true;$('status').hidden=true;
  try{const result=await api.select(id);if(result?.editing)editParameters(result);}
  catch(error){selecting=false;failure(error);}
 }
 function failure(error){$('status').hidden=false;$('status').textContent=error.message||String(error);}
 function persist(changes){return api.groups(changes).catch(failure);}
 $('close').addEventListener('click',()=>api.close().catch(failure));
 try{
  const data=await api.get(),prefs=M.normalize(data.prefs);
  document.documentElement.dataset.theme=data.theme;document.body.dataset.density=prefs.density;document.body.dataset.groupTone=prefs.groupTone;
  document.body.style.setProperty('--picker-font-size',prefs.fontSize+'px');document.body.style.setProperty('--picker-preview-lines',String(prefs.previewLines));
  if(prefs.accent){
   document.body.style.setProperty('--picker-accent',prefs.accent);
   document.body.style.setProperty('--picker-on-accent',M.accentForeground(prefs.accent));
  }
  const verb=data.copyOnly?'複製':'貼上';
  $('picker-action').textContent='選取'+verb;
  $('copy-notice').hidden=!data.copyFallback;
  $('hint').hidden=!prefs.showHint;
  $('hint').textContent=(data.keyboard?'↑ ↓ 移動 · ← → 收合／展開 · Enter '+verb:'點選片段即'+verb)+(data.escape?' · Esc 關閉':' · 點擊 × 關閉');
  const grouped=M.grouped(data.rows,prefs,data.groupStates);
  $('count').textContent=new Set(data.rows.map(row=>row.id)).size+' 個片段';$('count').hidden=!prefs.showCounts;
  $('empty').hidden=Boolean(grouped.length);
  $('expand-all').disabled=$('collapse-all').disabled=!grouped.length;
  for(const entry of grouped){
   const group=document.createElement('details'),title=document.createElement('summary'),name=document.createElement('span'),count=document.createElement('span');
   group.className='picker-group';group.open=entry.open;
   name.className='picker-group-name';name.textContent=entry.label;name.title=entry.label;
   count.className='picker-group-count';count.textContent=String(entry.rows.length);count.hidden=!prefs.showCounts;
   title.append(name,count);group.append(title);
   const state={key:entry.key,node:group,title,buttons:[],open:entry.open};groups.push(state);
   title.addEventListener('click',()=>activate(title));
   group.addEventListener('toggle',()=>{if(!group.open&&state.buttons.includes(active))activate(title);if(state.open===group.open)return;state.open=group.open;if(prefs.rememberGroups)persist([[state.key,state.open]]);});
   for(const row of entry.rows){
    const button=document.createElement('button'),label=document.createElement('span');
    button.type='button';button.className='picker-row';label.className='picker-row-title';label.textContent=row.title;
    button.title=row.title+'\n'+row.summary;button.append(label);
    if(prefs.previewLines){const preview=document.createElement('span');preview.className='picker-row-preview';preview.textContent=row.summary;button.append(preview);}
    button.addEventListener('click',()=>selectRow(row.id));
    state.buttons.push(button);group.append(button);
   }
   $('items').append(group);
  }
  activate(groups[0]?.title);
  for(const [id,open] of [['expand-all',true],['collapse-all',false]])$(id).addEventListener('click',()=>{
   const changes=[];for(const group of groups)if(group.open!==open){group.open=open;group.node.open=open;changes.push([group.key,open]);}
   if(prefs.rememberGroups&&changes.length)persist(changes);
  });
  await api.ready();
  if(data.editId)await selectRow(data.editId);
 }catch(error){failure(error);}
})();
