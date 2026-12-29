'use strict';

(() => {
 const api=window.logSticker,$=id=>document.getElementById(id),header=$('sticker-header'),heading=$('heading');
 let updated=false,changing=false,drag=null,lastTap=null,lastPointerToggle=-Infinity,finishedDrag=Promise.resolve();
 let current,editSession=null,writing=null,saveTimer,composing=false,conflict=false,closing=false,allowClose=false,attaching=false;
 let imageSignature,imageObserver;
 const draftBody=$('draft-body'),recoverDraft=$('recover-draft');
 const normalizeLines=value=>value.replace(/\r\n?/g,'\n');
 const draftDirty=()=>editSession&&normalizeLines(editSession.body)!==draftBody.value;
 function error(message){const status=$('status');status.hidden=false;status.textContent=message;}
 const report=failure=>error(failure.message);
 function text(tag,label){
  const node=document.createElement(tag);
  node.textContent=label;
  return node;
 }
 function linkButton(label,action){
  const control=text('button',label);
  control.type='button';control.className='sticker-link';control.title=label;
  if(action)control.addEventListener('click',action);
  return control;
 }
 function attachmentGesture(target,control,action,mode){
  control.addEventListener('click',event=>{if(event.detail===0)return action();});
  if(mode==='single')target.addEventListener('click',event=>{if(event.detail===1)return action();});
  else target.addEventListener('dblclick',action);
 }
 function fileCell(label,action,mode,type){
  const cell=document.createElement('td');
  const parentName=!type&&label.length>48&&label.match(/[^\\/]+[\\/]*$/)?.[0];
  const display=parentName&&parentName!==label?'…'+(label.includes('\\')?'\\':'/')+parentName:label;
  const control=linkButton(display);
  control.title=label;
  control.setAttribute('aria-label',(type?'開啟'+type+' ':'在檔案總管定位 ')+label);
  if(type){
   const badge=text('span',type);
   badge.className='sticker-attachment-type';badge.dataset.type=type;badge.setAttribute('aria-hidden','true');
   const name=document.createElement('div');
   name.className='sticker-attachment-name';name.append(badge,control);cell.append(name);
  }else cell.append(control);
  attachmentGesture(cell,control,action,mode);
  return cell;
 }
 function attachmentIcon(type,label,showName,location,action,mode){
  const control=linkButton('');
  control.className='sticker-attachment-icon';
  control.dataset.type=type;
  control.setAttribute('aria-label','開啟'+type+' '+label);
  control.title=location?label+'\n'+location:label;
  if(showName){
   const name=text('span',label);
   name.className='sticker-icon-label';
   control.append(name);
  }
  attachmentGesture(control,control,action,mode);
  return control;
 }
 function imageArgs(index){
  const link=current.links[index];
  return [index,link.ref??current.version,link.location];
 }
 function attachmentContext(target,controls,args){
  const show=(event,point)=>{
   event.preventDefault();
   return api.attachmentMenu(...args(),point).catch(report);
  };
  target.addEventListener('contextmenu',event=>{
   if(event.clientX||event.clientY||event.button===2)return show(event,{x:event.clientX,y:event.clientY});
   const {left,bottom}=(controls.includes(document.activeElement)?document.activeElement:controls[0]).getBoundingClientRect();
   return show(event,{x:left,y:bottom});
  });
  for(const control of controls){
   control.setAttribute('aria-haspopup','menu');
   control.addEventListener('keydown',event=>{
    if(event.key!=='ContextMenu'&&!(event.shiftKey&&event.key==='F10'))return;
    const {left,bottom}=control.getBoundingClientRect();
    return show(event,{x:left,y:bottom});
   });
  }
 }
 function renderImages(data,show,showName){
  const entries=!show||data.collapsed?[]:data.links
   .map(({kind,image,label,location,imageKey},index)=>({kind,image,label,location,imageKey,index}))
   .filter(link=>link.image&&link.location!==undefined);
  const signature=JSON.stringify([data.imageOpen,showName,data.attachmentMenuEnabled,data.imageOcrEnabled,entries]);
  if(signature===imageSignature)return;
  imageSignature=signature;imageObserver?.disconnect();
  const root=$('image-previews'),loaders=new Map();
  root.replaceChildren();root.hidden=!entries.length;
  const actionLabel=data.imageOpen==='internal'?'在程式內放大':'以系統預設應用程式開啟';
  for(const {index,label} of entries){
   const figure=document.createElement('figure'),image=document.createElement('img');
   const button=linkButton(label,()=>{
    const [i,version,location]=imageArgs(index);
    return api.openLink(i,version,'enlarge',location).catch(report);
   });
   button.className='sticker-image-button';
   button.setAttribute('aria-label',actionLabel+' '+label);
   button.title=actionLabel;
   image.alt='';image.decoding='async';image.addEventListener('error',()=>{figure.hidden=true;});
   button.replaceChildren(image);
   figure.append(button);
   if(showName)figure.append(text('figcaption',label));
   if(data.attachmentMenuEnabled||data.imageOcrEnabled)attachmentContext(figure,[button],()=>imageArgs(index));
   figure.dataset.linkIndex=String(index);
   root.append(figure);
   loaders.set(figure,async()=>{
    const [i,version,location]=imageArgs(index);
    try{
     let source;
     try{source=await api.openLink(i,version,'preview',location);}
     catch(failure){
      if(signature!==imageSignature||imageArgs(index)[1]===version)throw failure;
      const [,nextVersion,nextLocation]=imageArgs(index);
      source=await api.openLink(i,nextVersion,'preview',nextLocation);
     }
     if(signature===imageSignature)image.src=source;
    }catch{if(signature===imageSignature)figure.hidden=true;}
   });
  }
  if(!entries.length)return;
  if(!window.IntersectionObserver){
   for(const load of loaders.values())void load();
   return;
  }
  imageObserver=new window.IntersectionObserver(observed=>{
   for(const entry of observed)if(entry.isIntersecting&&loaders.has(entry.target)){
    imageObserver.unobserve(entry.target);
    const load=loaders.get(entry.target);loaders.delete(entry.target);void load();
   }
  },{root:$('record'),rootMargin:'64px'});
  for(const figure of loaders.keys())imageObserver.observe(figure);
 }
 function render(data){
  if(data.draft&&current?.draft?.version>data.draft.version)data={...data,draft:current.draft};
  updated=true;current=data;
  document.body.dataset.design=data.design||'improved';
  const style=document.documentElement.style;
  style.setProperty('--sticker-background',data.background);
  style.setProperty('--sticker-foreground',data.foreground);
  style.setProperty('--sticker-header-background',data.headerBackground||'#d5eaf8');
  style.setProperty('--sticker-header-foreground',data.headerForeground||'#203749');
  style.setProperty('--sticker-header-height',(data.size?.collapsedHeight||36)+'px');
  $('sticker-grip').hidden=data.showGrip!==true;
  style.setProperty('--sticker-radius',(data.radius??8)+'px');
  $('draft-length').hidden=data.showCount===false;
  $('draft-bar').classList.toggle('persistent',data.statusMode==='always');
  document.body.classList.toggle('folded',!!data.collapsed);
  document.body.classList.toggle('header-at-bottom',data.headerAtBottom===true);
  if(heading.textContent!==data.heading)heading.textContent=data.heading;
  heading.title=data.heading+' ／ 雙擊'+(data.collapsed?'展開':'收合')+' · 拖曳移動 · 右鍵選單';
  heading.setAttribute('aria-expanded',String(!data.collapsed));
  const title=$('title'),source=$('go-source');
  source.hidden=!data.visit||data.design!=='v2211';
  source.title=data.visit||'開啟來源';source.setAttribute('aria-label',source.title);
  title.hidden=!!data.draft&&!!data.visit&&data.heading.includes(data.title);
  const label=data.visit?linkButton(data.title,()=>api.visit().catch(report)):text('span',data.title);
  if(data.visit){label.className='sticker-title-link';label.title=data.visit;label.setAttribute('aria-label',data.title+' · '+data.visit);}
  title.replaceChildren(label);
  $('notes').textContent=data.notes;
  $('draft-editor').hidden=!data.draft;
  $('notes').hidden=!data.notes;
  if(data.draft&&!draftDirty()&&!writing&&!composing)adoptDraft(data.draft);
  $('fields').hidden=!data.fields.length;
  $('fields').replaceChildren(...data.fields.flatMap(({label,value})=>[text('dt',label),text('dd',value)]));
  const items=data.items||[];
  $('tag-items').replaceChildren(...items.map(label=>text('li',label)));
  $('tag-items').hidden=!items.length;
  $('record').hidden=data.collapsed;
  renderAttachments(data);
 }
 const attachmentSearch=$('attachment-search');
 let manualSearch=false;
 function smallList(){
  return Number($('attachment-count').textContent)<(current?.design==='v2211'?4:8);
 }
 function findAttachments(event){
  if(event.isComposing||!current||current.collapsed||$('attachments').hidden)return;
  if((event.ctrlKey||event.metaKey)&&!event.altKey&&!event.shiftKey&&event.key?.toLowerCase()==='f'){
   event.preventDefault();manualSearch=true;
   $('attachment-tools').hidden=false;
   attachmentSearch.focus();attachmentSearch.select?.();
  }
 }
 document.addEventListener?.('keydown',findAttachments);
 let itemsForFilter=[];
 function filterAttachments(){
  // Filter the rendered controls, keeping the original link index, revision and location guards.
  const query=attachmentSearch.value?.trim().toLocaleLowerCase()||'';
  const visible=new Set();
  for(const {element,key,index} of itemsForFilter){
   element.hidden=Boolean(query&&!key.includes(query));
   if(!element.hidden)visible.add(String(index));
  }
  for(const figure of $('image-previews').children){
   figure.classList.toggle('sticker-filtered',!visible.has(figure.dataset.linkIndex));
  }
  const empty=Boolean(query&&!visible.size);
  $('attachment-empty').hidden=!empty;
  $('attachment-matches').textContent=visible.size+' / '+itemsForFilter.length;
  $('attachment-hint').hidden=empty||current.showAttachmentHint!==true;
  $('attachment-table').hidden=empty||!$('attachment-rows').children.length;
  $('attachment-icons').hidden=empty||!$('attachment-icons').children.length;
 }
 attachmentSearch.addEventListener('input',filterAttachments);
 attachmentSearch.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&!event.isComposing){
   event.preventDefault();event.stopPropagation?.();attachmentSearch.value='';filterAttachments();
   manualSearch=false;
   if(smallList()){
    $('attachment-tools').hidden=true;
    heading.focus?.({preventScroll:true});
   }
  }
 });
 function renderAttachments(data){
  const attachments=data.links;
  const showName=data.showAttachmentName!==false,showLocation=data.showAttachmentLocation!==false;
  const iconsWithPreviews=data.attachmentView==='icons-preview';
  const icons=iconsWithPreviews||data.attachmentView==='icons'||(!showName&&!showLocation);
  const rows=[],iconButtons=[],links=[];
  itemsForFilter=[];
  for(const [index,{kind,label,location,ref,type,image}] of attachments.entries()){
   if(location!==undefined){
    const open=()=>kind==='item'?api.openItem().catch(report):api.openLink(index,ref??data.version,'open',location).catch(report);
    const locate=()=>kind==='item'?api.locate().catch(report):api.openLink(index,ref??data.version,'show',location).catch(report);
    const labelType=type==='folder'?'資料夾':image?'圖片':'檔案';
    const args=()=>[index,ref??data.version,location];
    if(icons){
     const control=attachmentIcon(labelType,label,showName,showLocation?location:'',open,data.openClick);
     if(data.attachmentMenuEnabled||image&&data.imageOcrEnabled)attachmentContext(control,[control],args);
     iconButtons.push(control);
    }else{
     const row=document.createElement('tr');
     if(showName)row.append(fileCell(label,open,data.openClick,labelType));
     if(showLocation)row.append(fileCell(location,locate,data.locationClick));
     if(data.attachmentMenuEnabled||image&&data.imageOcrEnabled)attachmentContext(row,[...row.querySelectorAll('button')],args);
     rows.push(row);
    }
    const key=[showName?label:'',showLocation?location:''].join(' ').toLocaleLowerCase();
    itemsForFilter.push({index,key,element:icons?iconButtons.at(-1):rows.at(-1)});
   }else links.push(linkButton(label,()=>api.openLink(index,data.version).catch(report)));
  }
  const openGesture=data.openClick==='single'?'單擊':'雙擊',locateGesture=data.locationClick==='single'?'單擊':'雙擊';
  const gestures=[];
  if(icons||showName)gestures.push(openGesture+(icons?'圖示':'名稱')+'開啟');
  if(!icons&&showLocation)gestures.push(locateGesture+'位置在檔案總管定位');
  if(data.attachmentMenuEnabled)gestures.push('右鍵查看更多操作');
  $('attachment-hint').textContent=gestures.join('，')+'。';
  $('attachment-hint').hidden=data.showAttachmentHint!==true;
  $('attachment-name-column').hidden=!showName;
  $('attachment-location-column').hidden=!showLocation;
  $('attachment-table').hidden=icons;
  $('attachment-rows').replaceChildren(...rows);
  $('attachment-icons').replaceChildren(...iconButtons);
  $('attachment-icons').hidden=!icons;
  const count=attachments.filter(link=>link.location!==undefined).length;
  $('attachment-count').textContent=String(count);
  $('attachments').hidden=!count;
  $('links').replaceChildren(...links);
  $('links').hidden=!links.length;
  renderImages({...data,links:attachments},iconsWithPreviews||!icons,showName);
  if(!count)manualSearch=false;
  $('attachments-title').title='搜尋附件（Ctrl+F）';
  $('attachment-tools').hidden=!count||(!manualSearch&&!attachmentSearch.value&&(smallList()||(!showName&&!showLocation)));
  if($('attachment-tools').hidden)attachmentSearch.value='';
  filterAttachments();
 }
 let barTimer;
 function draftStatus(message,recovery=''){
  clearTimeout(barTimer);
  const bar=$('draft-bar');
  bar.classList.toggle('active',!!message||!!recovery);
  $('copy-draft').hidden=!conflict;
  if(!recovery&&['已自動儲存','附件已儲存','已載入最新正文','已另存正文副本，原稿已更新'].includes(message)){
   barTimer=setTimeout(()=>bar.classList.remove('active'),1700);
  }
  $('draft-status').textContent=message;
  recoverDraft.textContent=recovery;
  recoverDraft.hidden=!recovery;
 }
 function draftLength(){
  const value=draftBody.value||'';
  $('draft-length').textContent=value.length+' 字元';
 }
 function adoptDraft(draft){
  editSession=draft;
  const body=normalizeLines(draft.body);
  if(draftBody.value!==body)draftBody.value=body;
  draftLength();
  if(draft.maxLength===null)draftBody.removeAttribute('maxlength');
  else draftBody.maxLength=draft.maxLength;
 }
 function flushDraft(){
  clearTimeout(saveTimer);
  if(writing)return writing;
  if(!draftDirty()||conflict||composing)return Promise.resolve(!draftDirty());
  writing=(async()=>{
   try{
    while(!composing&&draftDirty()){
     draftStatus('正在儲存…');
     const data=await api.saveDraft(editSession.version,draftBody.value);
     editSession=data.draft;
     // A save can finish after a newer update from the full draft window.
     if(data.draft.version>=current.draft.version)render(data);
    }
    if(!draftDirty())draftStatus('已自動儲存');
    return !draftDirty();
   }catch(failure){
    conflict=/草稿已變更/.test(failure.message);
    if(conflict)draftStatus('草稿在另一個視窗更新。此處未儲存的文字已保留，可先複製再重新載入。','載入最新正文');
    else draftStatus('未能自動儲存。'+failure.message,'重試');
    return false;
   }
  })().finally(()=>{
   writing=null;
   if(!draftDirty()&&current?.draft&&current.draft.version>editSession.version)adoptDraft(current.draft);
  });
  return writing;
 }
 function queueDraft(){
  clearTimeout(saveTimer);
  if(conflict||composing)return;
  if(!draftDirty()){if(!writing)draftStatus('');return;}
  draftStatus('等候自動儲存…');
  saveTimer=setTimeout(()=>void flushDraft(),350);
 }
 const draftCanAttach=()=>current?.draft&&!current.collapsed&&!attaching&&!closing;
 async function addDraftAttachment(task){
  if(!draftCanAttach())return;
  attaching=true;draftBody.readOnly=true;
  try{
   if(!await flushDraft())return;
   draftStatus('正在加入附件…');
   const result=await task(editSession.version);
   if(result.draft.version>=current.draft.version)render(result);
   draftStatus('附件已儲存');
  }catch(failure){draftStatus(failure.message);}
  finally{attaching=false;draftBody.readOnly=false;}
 }
 window.addEventListener?.('paste',event=>{
  if(!draftCanAttach())return;
  const images=[...(event.clipboardData?.items||[])].filter(item=>item.kind==='file'&&item.type.startsWith('image/'));
  if(!images.length)return;
  event.preventDefault();
  const image=images.find(item=>item.type==='image/png')?.getAsFile();
  if(!image||image.size>5*1024*1024){draftStatus('請貼上 5 MB 以下的 PNG 圖片。');return;}
  void addDraftAttachment(async version=>api.pasteDraft(version,new Uint8Array(await image.arrayBuffer())));
 });
 window.addEventListener?.('dragover',event=>{
  if(!event.dataTransfer.types.includes('Files'))return;
  event.preventDefault();
  const active=Boolean(draftCanAttach());
  event.dataTransfer.dropEffect=active?'copy':'none';
  document.body.classList.toggle('dropping-draft-files',active);
 });
 window.addEventListener?.('dragleave',event=>{
  if(!event.relatedTarget)document.body.classList.remove('dropping-draft-files');
 });
 window.addEventListener?.('drop',event=>{
  if(!event.dataTransfer.types.includes('Files'))return;
  event.preventDefault();
  document.body.classList.remove('dropping-draft-files');
  if(!draftCanAttach())return;
  try{
   const paths=[...event.dataTransfer.files].map(file=>api.pathForFile(file)).filter(Boolean);
   if(!paths.length)throw Error('找不到檔案路徑，請從檔案總管拖入。');
   void addDraftAttachment(version=>api.attachDraft(version,paths));
  }catch(failure){draftStatus(failure.message);}
 });
 draftBody.addEventListener('input',()=>{draftLength();queueDraft();});
 draftBody.addEventListener('compositionstart',()=>{composing=true;clearTimeout(saveTimer);});
 draftBody.addEventListener('compositionend',()=>{composing=false;queueDraft();});
 draftBody.addEventListener('blur',()=>void flushDraft());
 $('copy-draft').addEventListener('click',async()=>{
  if(!conflict||composing||writing||recoverDraft.disabled)return;
  const button=$('copy-draft'),text=draftBody.value;
  button.disabled=recoverDraft.disabled=draftBody.readOnly=true;
  try{
   const latest=await api.copyDraft(editSession.version,text);
   if(text!==draftBody.value)return;
   adoptDraft(current.draft?.version>latest.version?current.draft:latest);
   conflict=false;draftStatus('已另存正文副本，原稿已更新');draftBody.focus();
  }catch(failure){draftStatus(failure.message,'載入最新正文');}
  finally{button.disabled=recoverDraft.disabled=draftBody.readOnly=false;}
 });
 recoverDraft.addEventListener('click',async()=>{
  if(!conflict){await flushDraft();return;}
  if(!window.confirm('載入最新正文並放棄此便條未儲存的修改？'))return;
  recoverDraft.disabled=true;
  try{
   const draft=await api.readDraft();
   adoptDraft(current.draft?.version>draft.version?current.draft:draft);
   conflict=false;draftStatus('已載入最新正文');draftBody.focus();
  }catch(failure){draftStatus(failure.message,'載入最新正文');}
  finally{recoverDraft.disabled=false;}
 });
 async function finishClose(action){
  if(closing||attaching)return;
  closing=true;
  try{
   if(!await flushDraft()){
    if(!window.confirm('關閉便條並放棄未儲存的正文？'))return;
    if(editSession)adoptDraft(editSession);
   }
   allowClose=true;await action();
  }catch(failure){report(failure);}
  finally{allowClose=false;closing=false;}
 }

 async function toggle(point){
  if(changing)return;
  changing=true;
  try{void flushDraft();render(await api.toggle(point));}
  catch(failure){report(failure);}
  finally{changing=false;}
 }

 $('go-source').addEventListener('click',()=>api.visit().catch(report));
 const headerAction=event=>Boolean(event.target?.closest?.('#go-source')||event.target?.closest?.('#close')||event.target?.closest?.('#sticker-menu'));
 $('sticker-menu').addEventListener('click',event=>{
  const {left,bottom}=$('sticker-menu').getBoundingClientRect();
  return openHeaderMenu(event,{x:left,y:bottom});
 });
 function openHeaderMenu(event,point){
  event.preventDefault();lastTap=null;
  return api.menu(point).catch(report);
 }
 header.addEventListener('contextmenu',event=>openHeaderMenu(event,{x:event.clientX,y:event.clientY}));
 header.addEventListener('dblclick',event=>{
  if(headerAction(event)||event.timeStamp-lastPointerToggle<100)return;
  return toggleAt(event);
 });
 heading.addEventListener('keydown',event=>{
  if(event.repeat)return;
  if(event.key==='ContextMenu'||event.shiftKey&&event.key==='F10'){
   const {left,bottom}=heading.getBoundingClientRect();
   return openHeaderMenu(event,{x:left,y:bottom});
  }
  if(!['Enter',' '].includes(event.key))return;
  event.preventDefault();return toggle();
 });
 header.addEventListener('pointerdown',event=>{
  if(headerAction(event))lastTap=null;
  if(event.button!==0||event.isPrimary===false||headerAction(event)||drag)return;
  drag={id:event.pointerId,x:event.screenX,y:event.screenY,moved:false,queue:finishedDrag};
 });
 function moveDrag(session,dx,dy){
  session.pending=[dx,dy];
  if(session.moving)return;
  session.moving=true;
  session.queue=session.queue.then(async()=>{
   while(session.pending){
    const position=session.pending;session.pending=null;
    await api.drag('move',...position);
   }
  }).catch(report).finally(()=>{session.moving=false;});
 }
 header.addEventListener('pointermove',event=>{
  if(!drag||drag.id!==event.pointerId)return;
  const dx=event.screenX-drag.x,dy=event.screenY-drag.y;
  if(!drag.moved){
   if(Math.hypot(dx,dy)<4)return;
   drag.moved=true;lastTap=null;
   header.setPointerCapture?.(event.pointerId);
   drag.queue=drag.queue.then(()=>api.drag('start')).catch(report);
  }
  moveDrag(drag,dx,dy);
 });
 function toggleAt(event){return toggle({x:event.screenX,y:event.screenY,clientX:event.clientX,clientY:event.clientY});}
 function finishDrag(event){
  if(!drag||drag.id!==event.pointerId)return;
  const session=drag;drag=null;
  if(session.moved){
   if(event.type==='pointerup')moveDrag(session,event.screenX-session.x,event.screenY-session.y);
   finishedDrag=session.queue.then(()=>api.drag('end')).catch(report);
   lastPointerToggle=event.timeStamp; // Ignore any trailing native double-click after a drag.
  }else if(event.type==='pointerup'&&!headerAction(event)){
   const tap={x:event.screenX,y:event.screenY,time:event.timeStamp};
   if(lastTap&&tap.time-lastTap.time<=500&&Math.hypot(tap.x-lastTap.x,tap.y-lastTap.y)<=6){
    lastTap=null;lastPointerToggle=tap.time;
    return toggleAt(event);
   }
   lastTap=tap;
  }else lastTap=null;
 }
 for(const type of ['pointerup','pointercancel','lostpointercapture'])header.addEventListener(type,finishDrag);
 header.addEventListener('pointerleave',event=>{if(!drag?.moved){lastTap=null;finishDrag(event);}});
 $('close').addEventListener('click',()=>finishClose(()=>api.close()));
 window.addEventListener?.('blur',()=>{lastTap=null;void flushDraft();});
 window.addEventListener?.('beforeunload',event=>{
  if(allowClose||(!draftDirty()&&!writing&&!attaching))return;
  event.returnValue=false;
  void finishClose(()=>window.close());
 });
 api.onChanged(render);
 api.onError(error);
 api.get().then(data=>{if(!updated)render(data);}).catch(report);
})();
