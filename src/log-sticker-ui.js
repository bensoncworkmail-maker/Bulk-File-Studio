'use strict';

(() => {
 const api=window.logSticker,$=id=>document.getElementById(id),header=$('sticker-header'),heading=$('heading');
 let updated=false,changing=false,drag=null,lastTap=null,lastPointerToggle=-Infinity,finishedDrag=Promise.resolve();
 let current,editSession=null,writing=null,saveTimer,composing=false,conflict=false,closing=false,allowClose=false,attaching=false;
 let imageSignature,imageObserver,preparedToken;
 const draftBody=$('draft-body'),recoverDraft=$('recover-draft');
 const normalizeLines=value=>value.replace(/\r\n?/g,'\n');
 const rich=window.createStickerEditor?.({api,$,current:()=>current,args:imageArgs,name:displayName,status:draftStatus,
  flush:flushDraft,composition:value=>{composing=value;if(value)clearTimeout(saveTimer);else queueDraft();},
  changed:body=>{
   draftBody.value=body;reading=false;draftLength();queueDraft();
   renderAttachments(current);contentMode();
  }});
 const draftDirty=()=>editSession&&(rich?.dirty||normalizeLines(editSession.body)!==draftBody.value);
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
 function displayName(link,improved){
  if(!improved||link.kind!=='draft-file'||!link.image)return link.label;
  const match=link.label.match(/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}[-_](\d{1,9})\.(png|jpe?g|webp)$/i);
  return match?'貼上的圖片 '+Number(match[1])+'.'+match[2]:link.label;
 }
 function renderImages(data,show,showName){
  const improved=data.design==='improved',showLocation=data.showAttachmentLocation!==false;
  const inline=rich?.visible?rich.indices():new Set();
  const entries=!show||data.collapsed?[]:data.links
   .map(({kind,image,label,location,imageKey},index)=>({kind,image,label,location,imageKey,index}))
   .filter(link=>link.image&&link.location!==undefined&&!inline.has(link.index));
  const signature=JSON.stringify([!!rich?.active,data.design,data.attachmentView,data.openClick,data.locationClick,showLocation,data.imageOpen,showName,data.attachmentMenuEnabled,data.imageOcrEnabled,entries]);
  if(signature===imageSignature)return;
  imageSignature=signature;imageObserver?.disconnect();
  const root=$('image-previews'),loaders=new Map();
  root.replaceChildren();root.hidden=!entries.length;
  const actionLabel=data.imageOpen==='internal'?'在程式內放大':'以系統預設應用程式開啟';
  root.dataset.tiles=entries.length<3?String(entries.length):entries.length<=6?'grid':'dense';
  for(const entry of entries){
   const {index,location,kind}=entry;
   const name=displayName(entry,improved);
   const label=improved&&!showName?'圖片 '+(index+1):name;
   const figure=document.createElement('figure'),image=document.createElement('img');
   const button=linkButton(label,()=>{
    const [i,version,location]=imageArgs(index);
    return api.openLink(i,version,'enlarge',location).catch(report);
   });
   button.className='sticker-image-button';
   button.setAttribute('aria-label',actionLabel+' '+label);
   button.title=improved?actionLabel+' · '+label:actionLabel;
   if(improved&&kind==='draft-file'&&/^貼上的圖片 [0-9]+\.(?:png|jpe?g|webp)$/i.test(label))figure.classList.add('generated-name');
   const unavailable=()=>{
    if(!improved){figure.hidden=true;return;}
    button.textContent='無法預覽';
    button.classList.add('sticker-unavailable');
    button.disabled=true;
   };
   image.alt='';image.decoding='async';image.addEventListener('error',unavailable);
   button.replaceChildren(image);
   figure.append(button);
   const controls=[button];
   if(improved){
    const add=(value,action,gesture)=>{
     const caption=linkButton(value);
     caption.setAttribute('aria-label',(action==='show'?'在檔案總管定位 ':'開啟圖片 ')+value);
     caption.className='sticker-caption';
     if(action==='open'&&showLocation)caption.title=value+'\n'+location;
     attachmentGesture(caption,caption,()=>{
      const [i,version,path]=imageArgs(index);
      const task=kind==='item'?(action==='open'?api.openItem():api.locate()):api.openLink(i,version,action,path);
      return task.catch(report);
     },gesture);
     controls.push(caption);figure.append(caption);
    };
    add(label,'open',data.openClick);
    if(showLocation&&data.attachmentView!=='icons-preview')add(location,'show',data.locationClick);
    if(rich?.active&&kind==='draft-file'){
     const insert=linkButton('插入正文',()=>{
      if(conflict||attaching||composing)return;
      reading=false;contentMode();rich.insert(index);
     });
     insert.className='sticker-insert';insert.title='在上次游標位置插入圖片';
     figure.append(insert);
    }
   }else if(showName)figure.append(text('figcaption',label));
   if(data.attachmentMenuEnabled||data.imageOcrEnabled)attachmentContext(figure,controls,()=>imageArgs(index));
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
    }catch{if(signature===imageSignature)unavailable();}
   });
  }
  if(!entries.length)return;
  // Limit concurrent preview decodes, including on an unusually tall display.
  let jobs=0;
  const queue=[];
  function pump(){
   if(signature!==imageSignature){queue.length=0;return;}
   while(queue.length&&jobs<3){
    const load=queue.shift();jobs++;
    void load().finally(()=>{jobs--;pump();});
   }
  }
  if(!window.IntersectionObserver){
   queue.push(...loaders.values());pump();
   return;
  }
  imageObserver=new window.IntersectionObserver(observed=>{
   for(const entry of observed)if(entry.isIntersecting&&loaders.has(entry.target)){
    imageObserver.unobserve(entry.target);
    queue.push(loaders.get(entry.target));loaders.delete(entry.target);pump();
   }
  },{root:$('record'),rootMargin:'64px'});
  for(const figure of loaders.keys())imageObserver.observe(figure);
 }

 const modeButton=$('draft-mode'),reader=$('draft-reader');
 let reading=null,readerVersion=null,displayBusy=false;
 const linkDialog=$('link-name');
 const linksIn=body=>window.stickerContent.inlineLinks(body,window.webLinkModel,current.display?.styles);
 function renderReader(body,links,version){
  reader.replaceChildren();
  let pos=0;
  const plain=value=>{if(value)reader.append(text('span',value));};
  for(const item of links){
   const {text:raw,start,index,kind,style}=item;
   plain(body.slice(pos,start));pos=start+raw.length;
   const call=kind==='path'?api.draftPath:api.draftLink;
   const act=(action,point)=>call(version,index,action,point).catch(report);
   const group=document.createElement('span');group.className='draft-url';
   const {title,detail}=window.stickerContent.shortName(item);
   const open=style?.plain?text('span',raw):linkButton(title,()=>act('open'));
   if(!style?.plain){
    if(detail){
     const tail=text('span',detail);tail.className='draft-url-tail';
     open.replaceChildren(text('span',title),tail);
    }
    open.title=raw;open.setAttribute('aria-label','開啟 '+raw);
    open.setAttribute('aria-haspopup','menu');
   }else open.tabIndex=0;
   group.addEventListener('contextmenu',event=>{event.preventDefault();act('menu',{x:event.clientX,y:event.clientY});});
   open.addEventListener('keydown',event=>{
    if(event.ctrlKey&&event.key.toLowerCase()==='c'&&!window.getSelection()?.toString()){
     event.preventDefault();void call(version,index,'copy').then(()=>draftStatus('已複製完整連結')).catch(report);return;
    }
    if(event.key!=='ContextMenu'&&!(event.shiftKey&&event.key==='F10'))return;
    event.preventDefault();
    const {left,bottom}=open.getBoundingClientRect();
    act('menu',{x:left,y:bottom});
   });
   group.append(open);reader.append(group);
  }
  plain(body.slice(pos));
 }
 function contentMode(){
  const improved=current?.design==='improved';
  const body=draftBody.value||'';
  const available=improved&&!!current.draft&&!draftDirty()&&!conflict&&!composing&&!(rich?.active&&rich.count);
  const empty=available&&!body.trim()&&current.links.some(item=>item.location!==undefined);
  if(reading===null&&available)reading=empty&&document.activeElement!==draftBody&&!rich?.focused;
  // A list containing only links still opens as the original editable text.
  const links=available&&!empty&&current.display?.compact?linksIn(body):[];
  const collapsedBody=empty&&reading;
  draftBody.hidden=!!(collapsedBody||links.length||rich?.active);
  rich?.show(!collapsedBody&&!links.length);
  reader.hidden=!links.length;
  if(!reader.hidden){
   const key=JSON.stringify([editSession.version,current.display]);
   if(readerVersion!==key){renderReader(body,links,editSession.version);readerVersion=key;}
  }
  modeButton.hidden=!empty;
  modeButton.disabled=!!conflict||!!composing;
  modeButton.textContent=collapsedBody?'＋ 文字':'收合正文';
  $('content-actions').hidden=modeButton.hidden;
  $('record').classList.toggle('no-body',!!collapsedBody);
 }
 function focusBody(){
  if(rich?.visible)rich.focus();
  else if(!draftBody.hidden)draftBody.focus();
  else if(!reader.hidden)reader.querySelector('button,[tabindex]')?.focus();
 }
 modeButton.addEventListener('click',async()=>{
  if(composing||conflict||!await flushDraft())return;
  reading=rich?.active?rich.visible:!draftBody.hidden;
  contentMode();renderAttachments(current);focusBody();
 });
 function displayAllowed(){
  return current?.design==='improved'&&!!current.draft&&!current.collapsed&&!composing&&!conflict&&!attaching&&!closing;
 }
 async function setCompact(value){
  if(!displayAllowed()||displayBusy||rich?.count)return;
  displayBusy=true;
  try{
   if(!await flushDraft()||!displayAllowed()||draftDirty())return;
   if(value&&!linksIn(draftBody.value).length)return;
   const version=editSession.version;
   const data=await api.setDisplay(version,'compact',0,value);
   if(editSession.version!==version||!displayAllowed()||draftDirty())return;
   render(data);focusBody();
  }catch(failure){report(failure);}
  finally{displayBusy=false;}
 }
 let naming=null;
 api.onLinkCommand?.(async(version,kind,index,command)=>{
  if(!displayAllowed()||linkDialog.open||editSession.version!==version||draftDirty())return;
  if(command==='toggle')return setCompact(!current.display?.compact);
  const link=linksIn(draftBody.value).find(l=>l.kind===kind&&l.index===index);
  if(!link)return;
  if(command==='edit'){
   if(!reader.hidden)await setCompact(false);
   if(!displayAllowed()||editSession.version!==version||draftDirty()||!reader.hidden)return;
   if(rich?.visible)rich.selectLink(kind,index);
   else{draftBody.focus();draftBody.setSelectionRange(link.start,link.start+link.text.length);}
  }else if(command==='label'){
   naming={version,kind,index};
   $('link-name-error').hidden=true;
   $('link-label').value=link.style?.label||'';
   linkDialog.showModal();$('link-label').select();
  }
 });
 $('link-cancel').addEventListener('click',()=>linkDialog.close());
 linkDialog.addEventListener('close',()=>{naming=null;});
 $('link-name-form').addEventListener('submit',async e=>{
  e.preventDefault();
  if(!naming||displayBusy)return;
  displayBusy=true;
  const target=naming;
  try{
   const {version,kind,index}=target;
   if(!displayAllowed()||draftDirty()||editSession.version!==version)throw Error('草稿已變更，請重新選取連結');
   const data=await api.setDisplay(version,kind,index,$('link-label').value);
   if(target!==naming)return;
   render(data);linkDialog.close();focusBody();draftStatus('已更新精簡顯示名稱');
  }catch(error){
   $('link-name-error').textContent=error.message;$('link-name-error').hidden=false;
  }finally{displayBusy=false;}
 });
 document.addEventListener?.('keydown',event=>{
  if(event.key==='Tab')document.body.classList.add('key-nav');
  if(event.key!=='F2'||event.isComposing||event.repeat||event.ctrlKey||event.altKey||event.shiftKey||
     linkDialog.open||!displayAllowed()||event.target===attachmentSearch||rich?.count)return;
  event.preventDefault();void setCompact(!current.display?.compact);
 });
 document.addEventListener?.('pointerdown',()=>document.body.classList.remove('key-nav'),true);
 // Blank paper below the last paragraph is an editing surface. Do not steal
 // selection drags, thumbnail clicks, resize gestures or scrollbar presses.
 const paper=$('record');
 let press=null,scrollTimer;
 paper.addEventListener('scroll',()=>{
  if(current?.design!=='improved')return;
  paper.classList.add('scrolling');clearTimeout(scrollTimer);
  scrollTimer=setTimeout(()=>paper.classList.remove('scrolling'),850);
 });
 paper.addEventListener('pointerdown',e=>{
  press=e.button===0&&e.isPrimary!==false&&(e.target===paper||e.target===$('draft-editor'))&&
   e.offsetX<e.target.clientWidth?{x:e.clientX,y:e.clientY,id:e.pointerId}:null;
 });
 paper.addEventListener('pointercancel',()=>{press=null;});
 paper.addEventListener('pointerup',e=>{
  const p=press;press=null;
  if(!p||e.pointerId!==p.id||Math.hypot(p.x-e.clientX,p.y-e.clientY)>4||
    !displayAllowed()||!reader.hidden||linkDialog.open||!['record','draft-editor'].includes(e.target.id))return;
  if(reading){reading=false;contentMode();}
  if(rich?.visible)rich.focusEnd();
  else if(!draftBody.hidden){draftBody.focus();draftBody.setSelectionRange(draftBody.value.length,draftBody.value.length);}
 });
 function render(data){
  if(data.draft&&current?.draft?.version>data.draft.version)return;
  if(rich?.active&&data.draft&&current?.draft&&data.draft.version!==current.draft.version&&
    (draftDirty()||composing)&&!writing&&!attaching){
   conflict=true;clearTimeout(saveTimer);
   draftStatus('草稿在另一個視窗更新。此處未儲存的修改已保留。','載入最新正文');
   return;
  }
  if(data.design==='improved'&&data.draft&&!data.draft.body.trim()&&!draftDirty()&&
    !current?.links?.length&&data.links.length&&document.activeElement!==draftBody)reading=null;
  if(linkDialog.open&&(data.collapsed||data.design!=='improved'))linkDialog.close();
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
  const bar=$('draft-bar'),improved=data.design==='improved'&&!!data.draft;
  // Keep recovery actions in view even when the body contains many pictures.
  if(improved&&bar.parentElement!==document.body)$('record').after?.(bar);
  if(!improved&&bar.parentElement===document.body)$('draft-editor').append(bar);
  if(!improved||data.statusMode==='always')bar.classList.remove('quiet');
  bar.hidden=!!data.collapsed||!data.draft;
  bar.classList.toggle('persistent',data.statusMode==='always');
  bar.classList.toggle('editing-count',data.statusMode==='editing'&&data.showCount!==false);
  document.body.classList.toggle('folded',!!data.collapsed);
  document.body.classList.toggle('header-at-bottom',data.headerAtBottom===true);
  if(heading.textContent!==data.heading)heading.textContent=data.heading;
  heading.title=data.heading+' ／ 雙擊'+(data.collapsed?'展開':'收合')+' · 拖曳移動 · 右鍵選單';
  heading.setAttribute('aria-expanded',String(!data.collapsed));
  const title=$('title'),source=$('go-source');
  source.hidden=!data.visit||data.design!=='v2211';
  source.title=data.visit||'開啟來源';source.setAttribute('aria-label',source.title);
  title.hidden=!!data.draft&&!!data.visit&&data.heading.includes(data.title)||
   data.design==='improved'&&(data.heading===data.title||data.heading.endsWith(' · '+data.title));
  const label=data.visit?linkButton(data.title,()=>api.visit().catch(report)):text('span',data.title);
  if(data.visit){label.className='sticker-title-link';label.title=data.visit;label.setAttribute('aria-label',data.title+' · '+data.visit);}
  title.replaceChildren(label);
  $('notes').textContent=data.notes;
  $('draft-editor').hidden=!data.draft;
  $('notes').hidden=!data.notes;
  if(data.draft&&!draftDirty()&&!writing&&!composing&&!attaching)adoptDraft(data.draft);
  else if(data.draft)draftLength();
  $('fields').hidden=!data.fields.length;
  $('fields').replaceChildren(...data.fields.flatMap(({label,value})=>[text('dt',label),text('dd',value)]));
  const items=data.items||[];
  $('tag-items').replaceChildren(...items.map(label=>text('li',label)));
  $('tag-items').hidden=!items.length;
  $('record').hidden=data.collapsed;
  contentMode();
  renderAttachments(data);
 }
 const attachmentSearch=$('attachment-search');
 function toggleSearch(open){
  manualSearch=open;
  const hide=!open&&(current.design==='improved'||smallList());
  $('attachment-tools').hidden=hide;
  if(open){
   attachmentSearch.focus();attachmentSearch.select?.();
  }else{
   attachmentSearch.value='';filterAttachments();
   if(hide)heading.focus?.({preventScroll:true});
  }
 }
 let manualSearch=false;
 function smallList(){
  return Number($('attachment-count').textContent)<(current?.design==='v2211'?4:8);
 }
 function canFind(){
  return current&&!current.collapsed&&!$('attachments').hidden&&
    (current.showAttachmentName!==false||current.showAttachmentLocation!==false);
 }
 api.onFind?.(()=>{if(canFind())toggleSearch(true);});
 function findAttachments(event){
  if(linkDialog.open||event.isComposing||!canFind())return;
  if((event.ctrlKey||event.metaKey)&&!event.altKey&&!event.shiftKey&&event.key?.toLowerCase()==='f'){
   event.preventDefault();toggleSearch(true);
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
  if(rich?.visible)for(const figure of rich.figures()){
   figure.classList.toggle('filtered',!!query&&!visible.has(figure.dataset.linkIndex));
  }
  const empty=Boolean(query&&!visible.size);
  $('attachment-empty').hidden=!empty;
  $('attachment-matches').textContent=visible.size+' / '+itemsForFilter.length;
  $('attachment-hint').hidden=empty||current.showAttachmentHint!==true||!!(rich?.visible&&rich.count&&!$('attachment-rows').children.length&&!$('attachment-icons').children.length);
  $('attachment-table').hidden=empty||!$('attachment-rows').children.length;
  $('attachment-icons').hidden=empty||!$('attachment-icons').children.length;
 }
 attachmentSearch.addEventListener('input',filterAttachments);
 attachmentSearch.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&!event.isComposing){
   event.preventDefault();event.stopPropagation?.();toggleSearch(false);
  }
 });
 function renderAttachments(data){
  const attachments=data.links;
  const showName=data.showAttachmentName!==false,showLocation=data.showAttachmentLocation!==false;
  const iconsWithPreviews=data.attachmentView==='icons-preview';
  const icons=iconsWithPreviews||data.attachmentView==='icons'||(!showName&&!showLocation);
  const rows=[],iconButtons=[],links=[];
  itemsForFilter=[];
  const improved=data.design==='improved';
  renderImages(data,iconsWithPreviews||!icons,showName);
  const tiles=new Map();
  if(improved)for(const figure of $('image-previews').children)tiles.set(Number(figure.dataset.linkIndex),figure);
  if(rich?.visible)for(const f of rich.figures())tiles.set(+f.dataset.linkIndex,f);
  for(const [index,link] of attachments.entries()){
   const {kind,location,ref,type,image}=link;
   const label=displayName(link,improved);
   if(location!==undefined){
    const key=[showName?label:'',showLocation?location:''].join(' ').toLocaleLowerCase();
    if(tiles.has(index)){
     itemsForFilter.push({index,key,element:tiles.get(index)});
     continue;
    }
    const open=()=>kind==='item'?api.openItem().catch(report):api.openLink(index,ref??data.version,'open',location).catch(report);
    const locate=()=>kind==='item'?api.locate().catch(report):api.openLink(index,ref??data.version,'show',location).catch(report);
    const labelType=type==='folder'?'資料夾':image?'圖片':'檔案';
    const args=()=>[index,ref??data.version,location];
    if(icons){
     const control=attachmentIcon(labelType,improved&&!showName?labelType+' '+(index+1):label,showName,showLocation?location:'',open,data.openClick);
     if(data.attachmentMenuEnabled||image&&data.imageOcrEnabled)attachmentContext(control,[control],args);
     iconButtons.push(control);
    }else{
     const row=document.createElement('tr');
     if(showName)row.append(fileCell(label,open,data.openClick,labelType));
     if(showLocation)row.append(fileCell(location,locate,data.locationClick));
     if(data.attachmentMenuEnabled||image&&data.imageOcrEnabled)attachmentContext(row,[...row.querySelectorAll('button')],args);
     rows.push(row);
    }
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
  $('attachments-title').classList.toggle('sticker-sr',improved&&(
   tiles.size===count||!data.notes&&!data.fields.length&&!data.items?.length&&!data.draft?.body&&$('title').hidden));
  $('links').replaceChildren(...links);
  $('links').hidden=!links.length;
  if(!count||(!showName&&!showLocation)){
   manualSearch=false;attachmentSearch.value='';
  }
  $('attachments-title').title='搜尋附件（Ctrl+F）';
  $('attachment-tools').hidden=!count||(!manualSearch&&!attachmentSearch.value&&(improved||smallList()||(!showName&&!showLocation)));
  if($('attachment-tools').hidden)attachmentSearch.value='';
  filterAttachments();
 }
 let barTimer,slowTimer;
 function draftStatus(message,recovery=''){
  clearTimeout(barTimer);clearTimeout(slowTimer);
  const bar=$('draft-bar');
  const auto=current?.design==='improved'&&current.statusMode!=='always';
  const quiet=auto&&!recovery&&['已自動儲存','等候自動儲存…','正在儲存…','正在加入附件…','附件已儲存'].includes(message);
  bar.classList.toggle('quiet',quiet);
  bar.classList.toggle('problem',!!recovery||!!message&&!quiet&&!message.startsWith('已')&&!message.startsWith('正在')&&!message.startsWith('等候'));
  bar.classList.toggle('temporary',!recovery&&['已複製完整連結','已更新精簡顯示名稱','已載入最新正文','已另存正文副本，原稿已更新'].includes(message));
  if(quiet&&message.startsWith('正在'))slowTimer=setTimeout(()=>{
   bar.classList.remove('quiet');bar.classList.add('temporary');
  },700);
  bar.classList.toggle('active',!!message||!!recovery);
  $('copy-draft').hidden=!conflict;
  if(!recovery&&['已自動儲存','已複製完整連結','已更新精簡顯示名稱','已複製網址','附件已儲存','已載入最新正文','已另存正文副本，原稿已更新'].includes(message)){
   barTimer=setTimeout(()=>bar.classList.remove('active'),1700);
  }
  $('draft-status').textContent=message.replace(/^Error invoking remote method '[^']+': (?:Error: )?/,'');
  recoverDraft.textContent=recovery;
  recoverDraft.hidden=!recovery;
 }
 function draftLength(){
  const value=draftBody.value||'';
  const improved=current?.design==='improved',limit=editSession?.maxLength;
  const near=improved&&limit>0&&value.length>=limit*.9;
  $('draft-length').textContent=near?'剩餘 '+Math.max(0,limit-value.length)+' 字元':value.length+' 字元';
  $('draft-length').hidden=current?.showCount===false||!!(improved&&!value.length);
  $('draft-bar').classList.toggle('near-limit',!!near&&current?.showCount!==false);
 }
 function adoptDraft(draft,force=false){
  editSession=draft;
  rich?.update(draft,force);
  const body=normalizeLines(draft.body);
  if(draftBody.value!==body)draftBody.value=body;
  draftLength();
  if(draft.maxLength===null)draftBody.removeAttribute('maxlength');
  else draftBody.maxLength=draft.maxLength;
 }
 function flushDraft(){
  clearTimeout(saveTimer);
  if(writing)return writing;
  if(!draftDirty()||conflict||composing)return Promise.resolve(!draftDirty()&&!composing&&!conflict);
  writing=(async()=>{
   try{
    while(!composing&&draftDirty()){
     draftStatus('正在儲存…');
     const revision=rich?.rev;
     const data=await api.saveDraft(editSession.version,draftBody.value,rich?.payload());
     rich?.ack(data.draft.version,revision);
     editSession=data.draft;
     // A save can finish after a newer update from the full draft window.
     if(data.draft.version>=current.draft.version)render(data);
    }
    if(!draftDirty()){
     if(rich&&rich.active!==(current.design==='improved'&&!!current.draft.content))adoptDraft(current.draft);
     draftStatus('已自動儲存');contentMode();
    }
    return !draftDirty();
   }catch(failure){
    conflict=/草稿已變更/.test(failure.message);
    if(conflict)draftStatus('草稿在另一個視窗更新。此處未儲存的文字已保留，可先複製再重新載入。','載入最新正文');
    else draftStatus('未能自動儲存。'+failure.message,'重試');
    return false;
   }
  })().finally(()=>{
   writing=null;
   if(!draftDirty()&&current?.draft&&current.draft.version>editSession.version)render(current);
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
 const draftCanAttach=()=>!linkDialog.open&&current?.draft&&!current.collapsed&&!attaching&&!closing&&!composing&&!conflict;
 // Retain File objects at paste time. Read one PNG at a time and use the
 // revision and insertion point returned by the previous successful write.
 let pasteQueue;
 function lockDraft(value){
  draftBody.readOnly=value;rich?.lock(value);
 }
 async function addDraftAttachment(task,point,images){
  if(!draftCanAttach())return;
  pasteQueue=images;
  attaching=true;lockDraft(true);
  try{
   if(!await flushDraft())return;
   draftStatus('正在加入附件…');
   do{
    const old=rich?.beforeAttachment();
    const result=await task(editSession.version,point);
    if(result.draft.version<current.draft.version)throw Error('草稿已變更，請重新確認附件。');
    current=result;editSession=result.draft;
    if(point)reading=false;
    if(!images||images.length===1)rich?.lock(false);
    point=rich?.attached(old,point,result.draft);
    render(result);
    images?.shift();
   }while(images?.length);
   draftStatus(images?.overflow?'已達 24 張貼圖排隊上限，多出的圖片未加入。':'附件已儲存');
  }catch(failure){
   if(/草稿已變更/.test(failure.message)&&draftDirty())conflict=true;
   draftStatus(failure.message+(images?.length>1?' 後續貼圖已停止。':''),conflict?'載入最新正文':'');
  }finally{
   pasteQueue=undefined;attaching=false;lockDraft(false);
   if(current?.draft&&!draftDirty()&&current.draft.version>editSession.version)render(current);
  }
 }
 window.addEventListener?.('paste',event=>{
  if(!current?.draft||current.collapsed||linkDialog.open)return;
  const images=[...(event.clipboardData?.items||[])].filter(item=>item.kind==='file'&&item.type.startsWith('image/'));
  if(!images.length)return;
  event.preventDefault();
  const image=images.find(item=>item.type==='image/png')?.getAsFile();
  if(!image||image.size>5*1024*1024){draftStatus('請貼上 5 MB 以下的 PNG 圖片。');return;}
  if(pasteQueue){
   if(pasteQueue.length>=24)pasteQueue.overflow=true;
   else pasteQueue.push(image);
   return;
  }
  if(!draftCanAttach()){
   draftStatus('便條忙碌或有衝突，圖片未加入。請稍後再貼上。',conflict?'載入最新正文':'');return;
  }
  const queue=[image];
  void addDraftAttachment(async (version,point)=>api.pasteDraft(version,new Uint8Array(await queue[0].arrayBuffer()),point),rich?.anchor(event),queue);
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
   void addDraftAttachment((version,point)=>api.attachDraft(version,paths,point),rich?.anchor(event));
  }catch(failure){draftStatus(failure.message);}
 });
 draftBody.addEventListener('input',()=>{reading=false;draftLength();queueDraft();});
 draftBody.addEventListener('compositionstart',()=>{composing=true;clearTimeout(saveTimer);});
 draftBody.addEventListener('compositionend',()=>{composing=false;queueDraft();});
 draftBody.addEventListener('blur',async()=>{
  if(await flushDraft()&&current?.design==='improved'&&!draftBody.value.trim()&&document.activeElement!==modeButton){
   reading=null;contentMode();
  }
 });
 $('copy-draft').addEventListener('click',async()=>{
  if(closing||!conflict||composing||writing||recoverDraft.disabled)return;
  const button=$('copy-draft'),text=draftBody.value;
  button.disabled=recoverDraft.disabled=draftBody.readOnly=true;rich?.lock(true);
  try{
   const detail=rich?.payload();
   if(detail)detail.keys=current.links.map(link=>link.imageKey);
   const latest=await api.copyDraft(editSession.version,text,detail);
   if(text!==draftBody.value)return;
   adoptDraft(current.draft?.version>latest.version?current.draft:latest,true);
   conflict=false;render(await api.get());draftStatus('已另存正文副本，原稿已更新');if(rich?.visible)rich.focus();else draftBody.focus();
  }catch(failure){draftStatus(failure.message,'載入最新正文');}
  finally{button.disabled=recoverDraft.disabled=draftBody.readOnly=false;rich?.lock(false);}
 });
 recoverDraft.addEventListener('click',async()=>{
  if(closing||recoverDraft.disabled)return;
  if(!conflict){await flushDraft();return;}
  if(!window.confirm('載入最新正文並放棄此便條未儲存的修改？'))return;
  recoverDraft.disabled=true;
  try{
   const draft=await api.readDraft();
   adoptDraft(current.draft?.version>draft.version?current.draft:draft,true);
   conflict=false;render(await api.get());draftStatus('已載入最新正文');if(rich?.visible)rich.focus();else draftBody.focus();
  }catch(failure){draftStatus(failure.message,'載入最新正文');}
  finally{recoverDraft.disabled=false;}
 });
 function startClose(){
  if(closing)return false;
  if(composing||attaching||recoverDraft.disabled||linkDialog.open||conflict){
   draftStatus(conflict?'請先處理版本衝突，修改已保留。':'請先完成輸入或附件操作，再關閉便條。',conflict?'載入最新正文':'');
   return false;
  }
  closing=true;
  if(current?.draft)lockDraft(true);
  return true;
 }
 function releaseClose(){
  preparedToken=undefined;closing=false;allowClose=false;
  if(current?.draft)lockDraft(false);
 }
 async function savedForClose(){
  return await flushDraft()&&!composing&&!attaching&&!conflict&&!draftDirty();
 }
 async function finishClose(action){
  if(!startClose())return;
  try{
   if(!await savedForClose())return;
   allowClose=true;await action();
  }catch(failure){report(failure);}
  finally{releaseClose();}
 }
 api.onPrepareClose?.(async token=>{
  let ready=false;
  try{
   if(startClose()){
    preparedToken=token;
    ready=await savedForClose()&&preparedToken===token;
   }
   if(!await api.closeReady(token,ready)&&preparedToken===token)releaseClose();
  }catch(failure){
   if(preparedToken===token)releaseClose();
   report(failure);
  }
 });
 api.onReleaseClose?.(token=>{if(preparedToken===token)releaseClose();});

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
 const unpin=()=>finishClose(()=>api.close());
 api.onUnpin?.(unpin);
 $('close').addEventListener('click',unpin);
 window.addEventListener?.('blur',()=>{lastTap=null;void flushDraft();});
 window.addEventListener?.('beforeunload',event=>{
  if(allowClose||(!closing&&!conflict&&!draftDirty()&&!writing&&!attaching&&!composing))return;
  event.returnValue=false;
  void finishClose(()=>window.close());
 });
 api.onChanged(render);
 api.onError(error);
 api.get().then(data=>{
  if(!updated)render(data);
  if(api.ready)requestAnimationFrame(()=>requestAnimationFrame(()=>api.ready().catch(report)));
 }).catch(report);
})();
