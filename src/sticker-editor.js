'use strict';

window.createStickerEditor=function({api,$,current,args,name,changed,status,flush,composition}){
 const model=window.stickerContent,root=$('draft-rich'),toolbar=$('note-format'),indicator=$('note-caret'),scroll=$('record');
 const doc=root.ownerDocument;
 let rulesKey;
 let rows=[],rich=false,active=false,locked=false,ime=null,selected=-1,drag=null,lastRange;
 let rev=0,saved=0,lastVersion,limit,coalesce=0,lastKey='',pictures=new Map(),pending=0;
 const undo=[],redo=[],queue=[];
 const el=(tag,txt)=>{const n=doc.createElement(tag);if(txt)n.textContent=txt;return n;};
 const point=(row,at=0)=>({row,at});
 const end=row=>point(row,rows[row].s.length);
 const same=(a,b)=>a.row===b.row&&a.at===b.at;
 const view=()=>model.pack(rows,rich);
 const dirty=()=>active&&saved!==rev;
 const showError=e=>status(e.message);
 const canEdit=()=>active&&!root.hidden&&!locked&&!ime&&!current().collapsed;
 const rowNode=i=>root.querySelector('[data-line="'+i+'"]');
 function locate(node,offset){
  if(node===root){
   const child=root.children[offset];
   if(!child)return end(rows.length-1);
   return child.dataset.line!==undefined?point(+child.dataset.line):end(+child.dataset.picture);
  }
  const line=(node.nodeType===1?node:node.parentElement)?.closest('[data-line]');
  if(!line||!root.contains(line))return;
  const r=doc.createRange();
  r.selectNodeContents(line);r.setEnd(node,offset);
  const row=+line.dataset.line;
  return point(row,Math.min(rows[row].s.length,r.toString().length));
 }
 function selection(){
  const s=getSelection();
  if(!s.rangeCount)return;
  const r=s.getRangeAt(0);
  const a=locate(r.startContainer,r.startOffset),b=locate(r.endContainer,r.endOffset);
  if(a&&b)return {a,b};
 }
 function getRange(){
  const p=end(rows.length-1);
  return (toolbar.contains(doc.activeElement)&&lastRange)||selection()||lastRange||{a:p,b:p};
 }
 function domPoint({row,at}){
  const line=rowNode(row),w=doc.createTreeWalker(line,NodeFilter.SHOW_TEXT);
  let n;
  while((n=w.nextNode())){
   if(at<=n.length)return [n,at];
   at-=n.length;
  }
  return [line,line.firstChild?.tagName==='INPUT'?1:0];
 }
 function restore(a,b=a){
  if(!active||root.hidden||locked)return;
  root.focus({preventScroll:true});
  const range=doc.createRange();
  range.setStart(...domPoint(a));range.setEnd(...domPoint(b));
  const s=getSelection();s.removeAllRanges();s.addRange(range);
  lastRange={a,b};
  if(same(a,b)){
   const box=range.getBoundingClientRect(),bounds=scroll.getBoundingClientRect();
   const target=box.height?box:rowNode(a.row).getBoundingClientRect();
   if(target.bottom>bounds.bottom-10)scroll.scrollTop+=target.bottom-bounds.bottom+10;
   else if(target.top<bounds.top+5)scroll.scrollTop+=target.top-bounds.top-5;
  }
 }
 function drawSpans(parent,spans){
  for(const part of spans){
   if(typeof part==='string'){parent.append(part);continue;}
   const child=el(part.tag);
   Object.assign(child.style,part.style);
   if(part.title)child.title=part.title;
   drawSpans(child,part.children);parent.append(child);
  }
 }
 function linkAction(node,action,event){
  const {link,index}=node.dataset;
  if(node.dataset.plain&&action!=='menu')return;
  const point=event&&{x:event.clientX,y:event.clientY};
  if(dirty()||lastVersion!==current().draft.version){status('請先完成儲存再開啟連結。');return;}
  const call=link==='path'?api.draftPath:api.draftLink;
  void call(lastVersion,+index,action,point).catch(showError);
 }
 function drawText(line,row,links,offset){
  let at=0;
  function append(target,start,end){
   if(start===end)return;
   if(rich&&row.mark.spans)drawSpans(target,model.segment(row,start,end));
   else target.append(row.s.slice(start,end));
  }
  for(const l of links){
   const pos=l.start-offset,next=pos+l.text.length;
   if(pos<at||next>row.s.length)continue;
   append(line,at,pos);
   const span=el('span');
   span.dataset.link=l.kind;span.dataset.index=l.index;
   if(l.style?.plain){
    span.dataset.plain='true';span.title='右鍵恢復連結格式';
   }else{
    span.setAttribute('role','link');span.setAttribute('aria-keyshortcuts','Control+Enter');
    span.setAttribute('aria-description',linkHint());
   }
   append(span,pos,next);
   // WBR has zero text length. Selection, copy, IME and the saved offsets
   // therefore still use the exact original characters, including query strings.
   const nodes=[],w=doc.createTreeWalker(span,NodeFilter.SHOW_TEXT);
   while(w.nextNode())nodes.push(w.currentNode);
   for(const n of nodes){
    const parts=n.data.split(/(?<=[/\\?&])(?=[^/\\?&])/);
    if(parts.length>1)n.replaceWith(...parts.flatMap((part,i)=>i?[el('wbr'),part]:[part]));
   }
   line.append(span);
   at=next;
  }
  append(line,at,row.s.length);
  if(!row.s)line.append(el('br'));
 }
 // Bound concurrent decodes. Reuse the same image nodes through typing,
 // focus changes and saves. The source never comes from the note's text.
 const observer=new IntersectionObserver(entries=>{
  for(const entry of entries)if(entry.isIntersecting){
   observer.unobserve(entry.target);queue.push(entry.target);
  }
  pump();
 },{root:scroll,rootMargin:'100px'});
 function pump(){
  while(!locked&&pending<2&&queue.length){
   const figure=queue.shift();
   if(!figure.isConnected)continue;
   pending++;
   void load(figure).finally(()=>{pending--;pump();});
  }
 }
 async function load(figure){
  const image=figure.firstChild,index=+figure.dataset.linkIndex;
  const valid=()=>figure.isConnected&&current().links[index]?.imageKey===figure.dataset.key;
  if(!valid())return;
  try{
   let [i,v,path]=args(index),src;
   try{src=await api.openLink(i,v,'preview',path);}
   catch(e){
    if(!valid()||args(index)[1]===v)throw e;
    [i,v,path]=args(index);src=await api.openLink(i,v,'preview',path);
   }
   if(valid()){image.src=src;await image.decode();}
  }catch{
   if(valid()){image.removeAttribute('src');image.alt='無法預覽 · '+figure.getAttribute('aria-label');}
  }
 }
 function picture(ref,row,used){
  const {index}=ref,link=current().links[index];
  const key=link?.imageKey||String(index);
  let n=0;while(used.has(key+':'+n))n++;
  const id=key+':'+n;
  let f=pictures.get(id);
  if(!f){
   f=el('figure');f.contentEditable='false';f.tabIndex=0;
   f.setAttribute('role','button');f.setAttribute('aria-haspopup','menu');
   f.dataset.key=key;
   const img=el('img');img.draggable=false;img.decoding='async';
   img.alt='正在載入圖片…';f.append(img);
   for(const corner of ['nw','ne','sw','se']){
    const handle=el('span');handle.dataset.corner=corner;
    handle.title='等比例縮放';handle.setAttribute('aria-hidden','true');f.append(handle);
   }
   observer.observe(f);
  }
  used.set(id,f);
  const title=link&&current().showAttachmentName!==false?name(link,true):'圖片 '+(index+1);
  f.setAttribute('aria-label',title);f.title=title+' · 雙擊預覽 · 拖曳移動 · Delete 移除引用';
  f.dataset.picture=row;f.dataset.linkIndex=index;f.dataset.align=ref.align||'center';
  f.style.width=(ref.width>0?ref.width:100)+'%';
  f.classList.toggle('selected',selected===row);
  return f;
 }
 function draw(){
  toolbar.hidden=true;
  const data=view(),used=new Map(),nodes=[];
  const links=model.inlineLinks(data.body,window.webLinkModel,current().display?.styles);
  let offset=0,num=0,linkAt=0;
  for(const [i,row] of rows.entries()){
   const line=el('div'),mark=rich?row.mark:{};
   line.dataset.line=i;
   if(mark.block)line.dataset.block=mark.block;
   if(mark.align)line.style.textAlign=mark.align;
   if(mark.indent)line.style.marginInlineStart='min(40%,'+mark.indent*16+'px)';
   if(mark.line)line.style.lineHeight=mark.line;
   if(mark.block==='num')line.dataset.list=++num+'.';
   else num=0;
   if(mark.block==='li')line.dataset.list='•';
   if(mark.block==='task'){
    line.dataset.list='';line.dataset.done=!!mark.done;
    const box=el('input');box.type='checkbox';box.checked=!!mark.done;box.disabled=locked;
    box.setAttribute('aria-label','完成項目');box.contentEditable='false';line.append(box);
   }
   const start=linkAt;
   while(linkAt<links.length&&links[linkAt].start<offset+row.s.length)linkAt++;
   drawText(line,row,links.slice(start,linkAt),offset);
   nodes.push(line);
   offset+=row.s.length+(row.after?0:1);
   if(row.after)nodes.push(picture(row.after,i,used));
  }
  for(const [key,f] of pictures)if(!used.has(key))observer.unobserve(f);
  pictures=used;
  const top=scroll.scrollTop;
  // Keep decoded images mounted while ordinary typing replaces a text row.
  if(root.children.length===nodes.length&&nodes.every((n,i)=>!n.matches('figure')||root.children[i]===n)){
   nodes.forEach((n,i)=>{
    const old=root.children[i];
    if(old!==n&&!old.isEqualNode(n))old.replaceWith(n);
   });
  }else root.replaceChildren(...nodes);
  scroll.scrollTop=top;
 }
 function snapshot(){return {rows,rich,range:getRange(),selected};}
 function remember(old,key=''){
  const time=performance.now();
  if(!key||key!==lastKey||time-coalesce>750)undo.push(old);
  lastKey=key;coalesce=time;redo.length=0;
  if(undo.length>60)undo.shift();
 }
 function commit(next,a,b=a,{style=false,key='',pick=-1}={}){
  if(!canEdit())return;
  const v=model.pack(next,rich||style);
  if((limit&&v.body.length>limit&&v.body.length>view().body.length)||v.body.includes('\0')||
     v.refs.length>4096||v.marks.length>10000||next.length>20000){
   status('超過草稿容量，已保留原文。');return;
  }
  remember(snapshot(),key);
  rows=next;rich=v.rich;rev++;selected=pick;
  draw();changed(v.body);
  if(pick>=0)selectPicture(pick);
  else restore(a,b);
 }
 function history(back){
  const from=back?undo:redo,to=back?redo:undo;
  if(!canEdit()||!from.length)return;
  lastKey='';to.push(snapshot());
  const item=from.pop();
  rows=item.rows;rich=item.rich;selected=item.selected;rev++;
  draw();changed(view().body);
  if(selected>=0)selectPicture(selected);
  else restore(item.range.a,item.range.b);
 }
 function type(value,range=getRange(),key=''){
  if(!canEdit())return;
  const {a,b}=range;
  value=value.replace(/\r\n?/g,'\n');
  if(value.length>Math.max(500000,limit||0)||value.split('\n',20001).length>20000){
   status('貼上內容太長，請分段或使用草稿筆記。');return;
  }
  const lines=value.split('\n');
  const target=point(a.row+lines.length-1,(lines.length===1?a.at:0)+lines.at(-1).length);
  const next=model.replace(rows,a,b,value);

  commit(next,target,target,{key});
 }
 function block(kind,value,range=getRange()){
  const {a,b}=range;
  const next=rows.map((row,i)=>{
   if(i<a.row||i>b.row)return row;
   const mark={...row.mark};
   if(kind==='done')mark.done=value;
   else if(kind==='align')mark.align=value;
   else{
    mark.block=value===row.mark.block?'p':value;
    if(mark.block!=='task')delete mark.done;
   }
   return {...row,mark};
  });
  commit(next,a,b,{style:true});
 }
 function format(style){
  const {a,b}=getRange();
  if(same(a,b)){status('請先選取要套用格式的文字。');return;}
  const next=model.formatRange(rows,a,b,style);
  commit(next,a,b,{style:true});
 }
 function selectPicture(i){
  selected=i;toolbar.hidden=true;
  getSelection().removeAllRanges();
  lastRange={a:end(i),b:end(i)};
  for(const f of pictures.values()){
   f.classList.toggle('selected',+f.dataset.picture===i);
   if(+f.dataset.picture===i)f.focus({preventScroll:true});
  }
 }
 function deselect(){
  if(selected<0)return;
  selected=-1;for(const f of pictures.values())f.classList.remove('selected');
  toolbar.hidden=true;
 }
 function removePicture(i){
  if(!rows[i]?.after)return;
  const a=end(i);
  commit(model.replace(rows,a,point(i+1),''),a);
 }
 function resize(i,props){
  const next=rows.slice();
  const {x,group,even,...rest}=rows[i].after;
  next[i]={...rows[i],after:{...rest,...props}};
  commit(next,end(i),end(i),{pick:i});
 }
 function move(i,dest){
  if(same(dest,end(i))||same(dest,point(i+1)))return;
  const ref=rows[i].after;
  const base=model.replace(rows,end(i),point(i+1),'');
  const target=dest.row<=i?dest:point(dest.row-1,dest.at+(dest.row===i+1?rows[i].s.length:0));
  commit(model.replace(base,target,target,[ref]),target,target,{pick:target.row});
 }
 function tool(label,title,cmd,action){
  const btn=el('button',label);
  btn.type='button';btn.title=title;btn.setAttribute('aria-label',title);btn.dataset.cmd=cmd;
  btn.addEventListener('mousedown',e=>e.preventDefault());
  btn.onclick=()=>{if(canEdit())action();};
  toolbar.append(btn);
 }
 function choices(label,options,action){
  const menu=el('select');menu.title=label;menu.setAttribute('aria-label',label);
  menu.append(new Option(label,''));
  for(const [id,text] of options)menu.append(new Option(text,id));
  menu.onchange=()=>{const value=menu.value;menu.value='';if(value&&canEdit())action(value);};
  toolbar.append(menu);
 }
 const commands={
  bold:{fontWeight:'700'},italic:{fontStyle:'italic'},underline:{textDecorationLine:'underline'},
  strike:{textDecorationLine:'line-through'},mark:{backgroundColor:'#ffe577',color:'#262136'},
  ink:{color:'#c33950'},clear:null
 };
 function place(rect){
  const area=scroll.getBoundingClientRect();
  toolbar.hidden=false;
  const h=toolbar.offsetHeight;
  toolbar.style.left=Math.max(5,Math.min(innerWidth-toolbar.offsetWidth-5,rect.left))+'px';
  const above=rect.top-7-h;
  toolbar.style.top=Math.max(area.top+3,Math.min(area.bottom-h-3,above>=area.top?above:rect.bottom+6))+'px';
 }
 function openTools(rect,focus=false){
  if(!canEdit())return;
  toolbar.replaceChildren();
  if(selected>=0){
   const i=selected;
   for(const w of [25,50,75,100])tool(w+'%','圖片寬度 '+w+'%','width',()=>resize(i,{width:w}));
   choices('對齊',[['left','靠左'],['center','置中'],['right','靠右']],align=>resize(i,{align}));
   tool('移除','從正文移除，保留附件','remove',()=>removePicture(i));
  }else{
   for(const [cmd,label,title] of [['bold','B','粗體 Ctrl+B'],['italic','I','斜體 Ctrl+I'],['underline','U','底線 Ctrl+U'],
    ['strike','S','刪除線'],['mark','標','螢光標記'],['ink','A','紅色文字']])
    tool(label,title,cmd,()=>format(commands[cmd]));
   choices('字級',[12,14,16,18,20,24,28,32,40,48].map(n=>[n+'px',n]),fontSize=>format({fontSize}));
   tool('⋯','其他格式與清單','more',()=>{
    const limit=toolbar.getBoundingClientRect();
    toolbar.replaceChildren();
    choices('文字色',[['#202030','黑'],['#ffffff','白'],['#1855c0','藍'],['#16805b','綠'],['#7541bb','紫'],['#c33950','紅']],color=>format({color}));
    choices('標記',[['#ffeb80','黃'],['#bcf4d6','綠'],['#bfe3ff','藍'],['#ffcfde','粉紅']],backgroundColor=>format({backgroundColor,color:'#242431'}));
    choices('段落',[['p','正文'],['h1','標題 1'],['h2','標題 2'],['quote','引用'],['li','項目清單'],['num','編號清單'],['task','核取方塊']],kind=>block('block',kind));
    choices('對齊',[['left','靠左'],['center','置中'],['right','靠右']],align=>block('align',align));
    tool('清除','清除字元格式','clear',()=>format(null));
    place(limit);toolbar.firstChild.focus({preventScroll:true});
   });
  }
  place(rect);
  if(focus)toolbar.firstChild.focus({preventScroll:true});
 }
 function selectedRect(){
  return selected>=0?root.querySelector('figure.selected').getBoundingClientRect():
   selection()?getSelection().getRangeAt(0).getBoundingClientRect():root.getBoundingClientRect();
 }
 function showSelection(){
  const s=selection();
  if(s&&selected<0)lastRange=s;
  if(!s||same(s.a,s.b)||!canEdit()||selected>=0){toolbar.hidden=true;return;}
  openTools(selectedRect());
 }
 toolbar.addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.preventDefault();toolbar.hidden=true;if(selected>=0)selectPicture(selected);else restore(lastRange.a,lastRange.b);}
  if(e.target.tagName==='BUTTON'&&['ArrowLeft','ArrowRight'].includes(e.key)){
   e.preventDefault();
   const buttons=[...toolbar.children],n=buttons.indexOf(e.target);
   buttons[(buttons.length+n+(e.key==='ArrowLeft'?-1:1))%buttons.length].focus();
  }
 });
 const placePoint=(x,y,drawMarker=false)=>{
  const p=doc.caretPositionFromPoint(x,y);
  let target=p&&locate(p.offsetNode,p.offset);
  if(!target){
   const line=Array.from(root.querySelectorAll('[data-line]')).find(n=>n.getBoundingClientRect().bottom>y);
   target=line?point(+line.dataset.line):end(rows.length-1);
  }
  if(drawMarker){
   const r=doc.createRange();r.setStart(...domPoint(target));r.collapse(true);
   let box=r.getBoundingClientRect();
   if(!box.height)box=rowNode(target.row).getBoundingClientRect();
   Object.assign(indicator.style,{left:box.left+'px',top:box.top+'px',height:box.height+'px'});
   indicator.hidden=false;
  }
  return target;
 };
 // Only the inline fragments belong to a link. No line-wide click targets.
 const linkAt=e=>e.target.closest('[data-link]:not([data-plain])');
 const linkHint=()=>current().linkGesture==='ctrl'?'Ctrl + 點擊或 Ctrl + Enter 開啟 · 右鍵更多操作':'單擊編輯 · 雙擊開啟 · 右鍵更多操作';
 let press,previousHit,tipTimer,tip,lastLaunch;
 function clearTip(){
  clearTimeout(tipTimer);tip?.remove();tip=null;
 }
 root.addEventListener('pointerover',e=>{
  const node=linkAt(e);
  if(!node||node.contains(e.relatedTarget)||e.buttons)return;
  clearTip();
  tipTimer=setTimeout(()=>{
   if(!node.isConnected||!node.matches(':hover')||!canEdit()||!doc.getSelection().isCollapsed)return;
   tip=el('div');tip.className='draft-link-hint';tip.setAttribute('role','tooltip');
   tip.textContent=linkHint();doc.body.append(tip);
   const max=doc.documentElement.clientHeight-tip.offsetHeight-3;
   tip.style.top=Math.max(3,e.clientY+20<=max?e.clientY+20:e.clientY-tip.offsetHeight-6)+'px';
  },600);
 });
 root.addEventListener('pointerout',e=>{if(!linkAt(e)?.contains(e.relatedTarget))clearTip();});
 scroll.addEventListener('scroll',clearTip);
 doc.addEventListener('keydown',clearTip);
 function resetPoint(){press=null;root.classList.remove('selecting-text');clearTip();}
 const moved=e=>press&&press.id===e.pointerId&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>3;
 doc.addEventListener('pointerup',e=>{
  // Fast drags can reach the release point before a coalesced move is delivered.
  if(moved(e))press.moved=true;
  root.classList.remove('selecting-text');
 });
 doc.addEventListener('pointercancel',resetPoint);
 doc.defaultView.addEventListener('blur',resetPoint);
 doc.addEventListener('pointermove',e=>{
  if(e.buttons&&moved(e)){
   press.moved=true;root.classList.add('selecting-text');
  }
 });
 function launch(node){
  if(!canEdit()||press?.moved||!node)return;
  const now=performance.now();
  if(lastLaunch?.node===node&&now-lastLaunch.time<550)return;
  lastLaunch={node,time:now};
  toolbar.hidden=true;clearTip();linkAction(node,'open');
 }
 root.addEventListener('pointerdown',e=>{
  resetPoint();
  const target=linkAt(e);
  if(e.button===0)press={node:target,id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
  const f=e.target.closest('figure');
  toolbar.hidden=true;
  if(!f){lastKey='';deselect();return;}
  if(!canEdit())return;
  const i=+f.dataset.picture;
  selectPicture(i);
  if(e.button!==0)return;
  e.preventDefault();
  drag={i,f,x:e.clientX,y:e.clientY,id:e.pointerId,corner:e.target.dataset.corner,
   w:f.getBoundingClientRect().width,original:f.style.width};
  f.setPointerCapture(e.pointerId);
 });
 root.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(!drag.moved&&Math.hypot(dx,dy)<4)return;
  drag.moved=true;
  if(drag.corner){
   const factor=drag.corner.endsWith('e')?1:-1;
   drag.width=Math.min(100,Math.max(15,Math.round(100*(drag.w+dx*factor)/root.clientWidth)));
   drag.f.style.width=drag.width+'%';
  }else{
   const bounds=scroll.getBoundingClientRect();
   if(e.clientY<bounds.top+15)scroll.scrollTop-=15;
   if(e.clientY>bounds.bottom-15)scroll.scrollTop+=15;
   drag.dest=placePoint(e.clientX,e.clientY,true);
  }
 });
 function stopDrag(e){
  if(!drag||e.pointerId!==drag.id)return;
  const d=drag;drag=null;indicator.hidden=true;
  d.f.style.width=d.original;
  if(!d.moved||e.type!=='pointerup'||!root.contains(d.f)||!canEdit())return;
  if(d.corner)resize(d.i,{width:d.width});
  else if(d.dest&&root.contains(doc.elementFromPoint(e.clientX,e.clientY)))move(d.i,d.dest);
 }
 for(const t of ['pointerup','pointercancel','lostpointercapture'])root.addEventListener(t,stopDrag);
 root.addEventListener('pointerup',e=>{if(!e.target.closest('figure')&&e.button===0)requestAnimationFrame(showSelection);});
 root.addEventListener('dblclick',e=>{
  const f=e.target.closest('figure');
  if(f){e.preventDefault();void api.openLink(...openArgs(f)).catch(showError);return;}
  const link=linkAt(e);
  if(!link||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||current().linkGesture==='ctrl'||
     press?.moved||previousHit!==link||press?.node!==link)return;
  e.preventDefault();
  const range=doc.caretRangeFromPoint?.(e.clientX,e.clientY);
  if(range&&link.contains(range.startContainer)){
   const s=doc.getSelection();s.removeAllRanges();s.addRange(range);
  }
  launch(link);
 });
 function openArgs(f){const [i,v,path]=args(+f.dataset.linkIndex);return [i,v,'enlarge',path];}
 root.addEventListener('change',e=>{
  if(e.target.type==='checkbox'){
   const p=point(+e.target.closest('[data-line]').dataset.line);
   block('done',e.target.checked,{a:p,b:p});
  }
 });
 root.addEventListener('click',e=>{
  const link=linkAt(e);
  if(e.detail<=1)previousHit=press?.moved?null:link;
  if(link&&!e.shiftKey&&!e.altKey&&(e.ctrlKey||e.metaKey)&&e.detail<=1){e.preventDefault();launch(link);}
 });
 async function imageMenu(i,x,y){
  selectPicture(i);
  if(!await flush()||i!==selected||!rows[i]?.after)return;
  await api.attachmentMenu(...args(rows[i].after.index),{x,y,inline:true});
 }
 api.onImageCommand?.((index,version,key)=>{
  if(selected<0||rows[selected]?.after?.index!==index||args(index)[1]!==version)return;
  if(key==='remove')removePicture(selected);
  if(key==='size')openTools(selectedRect(),true);
 });
 root.addEventListener('contextmenu',e=>{
  e.preventDefault();
  const f=e.target.closest('figure'),link=e.target.closest('[data-link]');
  if(f)return void imageMenu(+f.dataset.picture,e.clientX,e.clientY).catch(showError);
  if(link)return linkAction(link,'menu',e);
  lastRange=getRange();openTools({top:e.clientY,left:e.clientX,bottom:e.clientY});
 });
 root.addEventListener('keydown',e=>{
  if(!canEdit()||e.isComposing)return;
  if(e.target.type==='checkbox'&&[' ','Enter'].includes(e.key))return;
  const key=e.key.toLowerCase(),ctrl=e.ctrlKey||e.metaKey;
  if(ctrl&&['z','y'].includes(key)){
   e.preventDefault();history(key==='z'&&!e.shiftKey);return;
  }
  if(e.altKey&&key==='f10'){
   e.preventDefault();lastRange=getRange();openTools(selectedRect(),true);return;
  }
  if(key==='escape'){
   toolbar.hidden=true;
   if(selected>=0){const p=end(selected);deselect();restore(p);}
   return;
  }
  if(selected>=0){
   const i=selected,f=root.querySelector('figure.selected');
   if(key==='delete'||key==='backspace'){e.preventDefault();removePicture(i);}
   if(ctrl&&key==='a'){e.preventDefault();deselect();restore(point(0),end(rows.length-1));return;}
   if(key==='enter'){e.preventDefault();void api.openLink(...openArgs(f)).catch(showError);}
   if(key==='contextmenu'||e.shiftKey&&key==='f10'){
    e.preventDefault();const box=f.getBoundingClientRect();void imageMenu(i,box.left,box.bottom).catch(showError);
   }
   if(['arrowleft','arrowright','arrowup','arrowdown'].includes(key)){
    e.preventDefault();const p=['arrowleft','arrowup'].includes(key)?end(i):point(i+1);deselect();restore(p);
   }
   return;
  }
  if(ctrl&&key==='a'){e.preventDefault();restore(point(0),end(rows.length-1));return;}
  if(ctrl&&['b','i','u'].includes(key)){
   e.preventDefault();format(commands[{b:'bold',i:'italic',u:'underline'}[key]]);return;
  }
  if(ctrl&&e.shiftKey&&['7','8','9'].includes(e.code.replace('Digit',''))){
   e.preventDefault();block('block',{Digit7:'num',Digit8:'li',Digit9:'task'}[e.code]);return;
  }
  if(ctrl&&key==='enter'||key==='contextmenu'||e.shiftKey&&key==='f10'){
   const s=getSelection(),node=s.anchorNode;
   const link=(node?.nodeType===1?node:node?.parentElement)?.closest('[data-link]');
   if(link&&root.contains(link)){
    e.preventDefault();
    const box=s.rangeCount?s.getRangeAt(0).getBoundingClientRect():link.getBoundingClientRect();
    linkAction(link,key==='enter'?'open':'menu',{clientX:box.left,clientY:box.bottom});
   }
  }
 });
 root.addEventListener('keyup',e=>{if(e.shiftKey||e.key==='Shift'||e.key.startsWith('Arrow')||e.key==='a'&&e.ctrlKey)showSelection();});
 root.addEventListener('focusin',e=>{if(e.target.matches('figure')&&selected!==+e.target.dataset.picture)selectPicture(+e.target.dataset.picture);});
 root.addEventListener('focusout',e=>{
  if(root.contains(e.relatedTarget)||toolbar.contains(e.relatedTarget))return;
  toolbar.hidden=true;void flush();
 });
 toolbar.addEventListener('focusout',e=>{if(!toolbar.contains(e.relatedTarget)&&!root.contains(e.relatedTarget))toolbar.hidden=true;});
 scroll.addEventListener('scroll',()=>{if(!toolbar.contains(doc.activeElement))toolbar.hidden=true;});
 window.addEventListener('resize',()=>{toolbar.hidden=true;});
 root.addEventListener('dragstart',e=>e.preventDefault());
 root.addEventListener('drop',e=>{indicator.hidden=true;if(!e.dataTransfer.types.includes('Files'))e.preventDefault();});
 root.addEventListener('dragover',e=>{if(canEdit()&&e.dataTransfer.types.includes('Files'))placePoint(e.clientX,e.clientY,true);});
 root.addEventListener('dragleave',()=>{indicator.hidden=true;});
 root.addEventListener('compositionstart',()=>{
  if(!canEdit())return;
  ime=getRange();toolbar.hidden=true;composition(true);
 });
 root.addEventListener('compositionend',e=>{
  if(!ime)return;
  const range=ime;ime=null;
  // One undo step per IME commit. Never persist intermediate candidates.
  composition(false);
  if(e.data)type(e.data,range);
  else{draw();restore(range.a,range.b);}
 });
 root.addEventListener('paste',e=>{
  e.preventDefault();
  if(!canEdit()||[...e.clipboardData.items].some(x=>x.kind==='file'&&x.type.startsWith('image/')))return;
  const s=e.clipboardData.getData('text/plain');
  if(s)type(s.replace(/\r\n?/g,'\n'));
 });
 for(const kind of ['cut','copy'])root.addEventListener(kind,e=>{
  const range=selection();
  if(!range||!canEdit())return;
  const {a,b}=range;
  if(same(a,b))return;
  e.preventDefault();
  const copy=rows.slice(a.row,b.row+1).map((r,i)=>r.s.slice(i?0:a.at,i===b.row-a.row?b.at:undefined)).join('\n');
  e.clipboardData.setData('text/plain',copy);
  if(kind==='cut')type('',range);
 });
 root.addEventListener('beforeinput',e=>{
  if(e.isComposing||ime)return;
  e.preventDefault();
  if(!canEdit()||selected>=0)return;
  const kind=e.inputType;
  if(kind==='historyUndo'||kind==='historyRedo'){history(kind==='historyUndo');return;}
  let {a,b}=getRange();
  const range=e.getTargetRanges?.()[0];
  if(range){
   const x=locate(range.startContainer,range.startOffset),y=locate(range.endContainer,range.endOffset);
   if(x&&y){a=x;b=y;}
  }
  if(kind==='insertText'||kind==='insertReplacementText'){
   const s=e.data??e.dataTransfer?.getData('text/plain');
   if(s)type(s,{a,b},'typing-'+a.row);
  }else if(['insertParagraph','insertLineBreak'].includes(kind)){
   if(!rows[a.row].s&&['li','num','task'].includes(rows[a.row].mark.block))block('block','p');
   else type('\n',{a,b});
  }else if(kind.startsWith('delete')){
   if(same(a,b)){
    const row=rows[a.row],back=kind.endsWith('Backward');
    if(back&&a.at===0){
     if(!a.row)return;
     a=end(a.row-1);
    }else if(!back&&b.at===row.s.length){
     if(b.row===rows.length-1)return;
     b=point(b.row+1);
    }else if(back)a=point(a.row,a.at-(/[\udc00-\udfff]/.test(row.s[a.at-1])?2:1));
    else b=point(b.row,b.at+(row.s.codePointAt(b.at)>65535?2:1));
   }
   type('',{a,b});
  }
 });
 function reset(draft){
  lastVersion=draft.version;limit=draft.maxLength;
  active=current().design==='improved'&&!!draft.content;
  root.hidden=!active;toolbar.hidden=true;
  if(!active){observer.disconnect();root.replaceChildren();pictures.clear();rows=[];undo.length=redo.length=0;return;}
  rows=model.unpack({body:draft.body,...draft.content});rich=draft.content.rich;
  selected=-1;lastRange=null;lastKey='';rev=saved=0;drag=null;
  undo.length=redo.length=0;
  draw();
 }
 return {
  get active(){return active;},
  get visible(){return active&&!root.hidden;},
  get focused(){return root.contains(doc.activeElement);},
  get dirty(){return dirty();},
  get rev(){return rev;},
  get version(){return lastVersion;},
  get count(){return pictures.size;},
  indices:()=>new Set([...pictures.values()].map(f=>+f.dataset.linkIndex)),
  figures:()=>[...pictures.values()],
  payload:()=>active?view():undefined,
  update(draft,force=false){
   const enabled=current().design==='improved'&&!!draft.content;
   limit=draft.maxLength;
   root.classList.toggle('open-on-double',current().linkGesture!=='ctrl');
   const rules=JSON.stringify([current().linkGesture,current().display?.styles]);
   if(force||enabled!==active||lastVersion!==draft.version)reset(draft);
   else if(active&&rulesKey!==rules){
    const keep=root.contains(doc.activeElement)&&selection();
    draw();
    if(keep)restore(keep.a,keep.b);
   }
   rulesKey=rules;
  },
  ack(version,revision){saved=revision;lastVersion=version;},
  show(visible){root.hidden=!(active&&visible);if(root.hidden||current().collapsed)toolbar.hidden=true;},
  focus(){if(active)root.focus();},
  focusEnd(){
   if(!canEdit())return;
   deselect();lastKey='';restore(end(rows.length-1));
  },
  selectLink(kind,index){
   const node=root.querySelector('[data-link="'+kind+'"][data-index="'+index+'"]');
   if(!canEdit()||!node)return;
   deselect();
   const a=locate(node,0),b=locate(node,node.childNodes.length);
   node.scrollIntoView({block:'nearest'});restore(a,b);
  },
  lock(value){
   locked=value;root.contentEditable=String(!value);
   for(const box of root.querySelectorAll('input[type=checkbox]'))box.disabled=value;
   if(!value)pump();
  },
  insert(index){
   if(!canEdit())return;
   const a=getRange().a;
   commit(model.replace(rows,a,a,[{index}]),point(a.row+1));
  },
  anchor(e){
   if(!canEdit())return;
   if(e.type==='drop')return root.contains(e.target)?placePoint(e.clientX,e.clientY):undefined;
   if(e.target===$('attachment-search')||e.target===$('draft-body'))return;
   return getRange().a;
  },
  beforeAttachment(){return active?snapshot():null;},
  attached(old,at,draft){
   if(!old||!active||!draft.content){if(active)reset(draft);return;}
   const next=model.unpack({body:draft.body,...draft.content});
   const count=next.length-old.rows.length;
   if(at&&count>0)remember(old);
   rows=next;selected=-1;lastVersion=draft.version;rich=draft.content.rich;
   draw();
   if(at){const nextPoint=point(at.row+count,count===0?at.at:0);restore(nextPoint);return nextPoint;}
  }
 };
};
