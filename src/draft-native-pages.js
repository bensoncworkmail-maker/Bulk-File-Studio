'use strict';
// Persist a bounded tree of text and presentation properties, never executable markup.
const inlineTags43=new Set('span b i em strong u s strike code mark br'.split(' '));
const styleNames43=['fontFamily','fontSize','fontStyle','fontWeight','textDecorationLine','textDecoration','color','backgroundColor'];
function spans43(markup){
 const template=document.createElement('template');
 template.innerHTML=markup.replace(/ style="/g,' data-paint="');
 function collect(node){
  if(node.nodeType===3)return node.data;
  const tag=node.localName;
  if(!inlineTags43.has(tag))return node.textContent||'';
  const style={},temp=document.createElement('span');
  for(const part of (node.getAttribute('data-paint')||'').split(';')){
   const [key,value]=part.split(':');if(value)temp.style.setProperty(key.trim(),value.trim());
  }
  for(const k of styleNames43)if(temp.style[k])style[k]=temp.style[k];
  return {tag,style,title:node.title||'',children:Array.from(node.childNodes,collect)};
 }
 return Array.from(template.content.childNodes,collect);
}
function compose43(nodes){
 const fragment=document.createDocumentFragment();
 for(const n of nodes){
  if(typeof n==='string'){fragment.append(n);continue;}
  if(!inlineTags43.has(n.tag))continue;
  const el=document.createElement(n.tag);
  for(const k of styleNames43)if(n.style?.[k])el.style[k]=n.style[k];
  if(n.title)el.title=n.title;
  el.append(compose43(n.children||[]));fragment.append(el);
 }
 return fragment;
}
function storeStyles(marks=[]){
 return marks.map(({html,...m})=>html?{...m,spans:spans43(html)}:m);
}
function restoreStyles(marks=[]){
 return marks.map(({spans,...m})=>{
  if(spans){const tmp=document.createElement('div');tmp.append(compose43(spans));if(tmp.textContent===m.s)m.html=tmp.innerHTML;}
  return m;
 });
}
function applyVisualStyles(root,parts){
 for(const row of qa('[data-unit]',root)){
  const z=parts[Number(row.dataset.unit)],m=z.mark;
  const el=q('.rt43',row);
  if(el){
   row.style.textAlign=m.align||'inherit';row.style.paddingInlineStart=(m.indent||0)*18+'px';row.style.lineHeight=m.line||'inherit';
   if(doc.rich&&m.html){const view=compose43(spans43(m.html));if(view.textContent===z.s)el.replaceChildren(view);}
  }
  if(row.matches('.grid43')){
   const {align,widths,rows}=unpackGrid(z);
   q('table',row).style.minWidth=(widths.length?widths.reduce((a,b)=>a+b,0):rows[0].length*90)+'px';
   qa('col',row).forEach((col,i)=>{if(widths[i])col.style.width=widths[i]+'px';});
   for(const cell of qa('[data-rc]',row))cell.style.textAlign=align[cell.cellIndex]||'left';
  }
 }
}
let inMain43=false,linkedTags43=new Map(),pendingTags43=[];
const linkKey43=({scope,item})=>scope+'/'+item.id;
function captureTags43(){
 linkedTags43=new Map(tagTargets().map(o=>[linkKey43(o),JSON.stringify(o.item.tags||[])]));
}
async function refreshLinks43(valid=()=>true,cancel){
 const data=await (cancel?Promise.race([api.tagSnapshot(),cancel]):api.tagSnapshot());
 if(!data||!valid())return false;
 state.library43=data.records.filter(r=>!state.records.some(s=>s.id===r.id));state.other43=data.others;
 try{
  const refs=new Map(JSON.parse(localStorage.getItem('bfs-tag-refs-2144')||'[]'));
  for(const o of tagTargets()){
   const ids=refs.get(linkKey43(o));
   if(o.scope!=='draft'&&Array.isArray(ids))o.item.tagRefs=ids.filter(id=>o.item.tags?.includes(byTag(id)?.name));
  }
 }catch{}
 tagEnsure();captureTags43();
 return true;
}
// Returning from the workspace may bring updated record links. Keep the
// catalogue visible and ignore a late response while editing or navigating.
async function refreshVisibleTags46(current){
 const owner=state,token=navId45;
 const valid=()=>current()&&owner===state&&navId45===token&&surface==='tags'&&!nativeBusy&&!scene&&!closing&&$('veil').hidden&&!pendingTags43.length;
 if(!valid())return;
 try{
  if(!await refreshLinks43(valid)||!valid())return;
  const list=$('tagList44'),side=$('tRight44'),top=list.scrollTop,right=side.scrollTop;
  const focused=document.activeElement;
  const key=focused?.dataset?.a;
  tagDraw44();list.scrollTop=top;side.scrollTop=right;
  if(key&&!focused.isConnected)qa('#tagPage44 [data-a]').find(b=>b.dataset.a===key)?.focus({preventScroll:true});
 }catch(e){if(valid())nativeFailure(e);}
}
async function prepareNative43(data){
 draftVersionLabel=data.appVersion?'v'+data.appVersion:'';
 inMain43=!!data.inMain;
 state.tags43=[];state.other43=[];state.library43=[];
 try{
  const saved=JSON.parse(localStorage.getItem('bfs-tag-library')||'[]');
  if(Array.isArray(saved))state.tags43=saved.filter(t=>t&&/^[a-z0-9_-]{1,48}$/i.test(t.id)&&typeof t.name==='string'&&t.name.length<=64&&Object.hasOwn(scopes43,t.scope)&&[0,1,2,3,4].includes(t.color));
 }catch{}
 await refreshLinks43();
}
function persistLocal43(){
 localStorage.setItem('bfs-tag-library',JSON.stringify(state.tags43));
 const refs=tagTargets().filter(o=>o.scope!=='draft'&&o.item.tagRefs?.length).map(o=>[linkKey43(o),o.item.tagRefs]);
 localStorage.setItem('bfs-tag-refs-2144',JSON.stringify(refs));
}
function commitTagEdits43(){
 for(const entry of tagTargets()){
  const {scope,item}=entry,was=linkedTags43.get(linkKey43(entry));
  if(was===undefined||was===JSON.stringify(item.tags||[]))continue;
  if(scope==='draft'){item.rev++;item.updated=Date.now();}
  else pendingTags43.push({scope,id:item.id,before:JSON.parse(was),tags:item.tags});
 }
 captureTags43();
}
async function writeTagLinks43(){
 if(!pendingTags43.length)return;
 const batch=pendingTags43.slice();
 await api.linkTags(batch);
 pendingTags43.splice(0,batch.length);
}
function nativeValue43(field,value,j){
 const type=field.type,id='ev'+j,options=type==='select'?field.options:type==='checkbox'?['是','否']:null;
 if(options)return S(id,{'':'留空',...Object.fromEntries(options.map(o=>[o,o]))},value);
 if(type==='longtext')return '<textarea id="'+id+'" rows="2" maxlength="20000">'+E(value)+'</textarea>';
 return '<input id="'+id+'" type="'+(type==='date'?'date':type==='number'?'number" step="any':'text" maxlength="2000')+'" value="'+E(value)+'">';
}
// The original DOM remains mounted. Save only positions belonging to that
// exact document, never copy text or restore a range into a different note.
let draftPlace46=null,tagPlace46=null;
function rememberPlace46(){
 if(scene)return;
 if(surface==='tags'){
  tagPlace46={top:$('tagList44')?.scrollTop||0,side:$('tRight44')?.scrollTop||0};
  return;
 }
 if(surface!=='draft')return;
 const field=lastCursor?.isConnected?lastCursor:null,sel=window.getSelection();
 const range=sel?.rangeCount&&field?.contains(sel.anchorNode)&&field.contains(sel.focusNode)?sel.getRangeAt(0).cloneRange():null;
 const input=typeof field?.selectionStart==='number'?[field.selectionStart,field.selectionEnd,field.selectionDirection]:null;
 draftPlace46={doc,rev:doc.rev,field,input,range,paper:$('paper').scrollTop,list:$('list')?.scrollTop||0};
}
function restorePlace46(){
 if(scene||!$('veil').hidden||conflict)return;
 if(surface==='tags'&&tagPlace46){
  $('tagList44').scrollTop=tagPlace46.top;$('tRight44').scrollTop=tagPlace46.side;
  tagPlace46=null;return;
 }
 if(surface!=='draft'||!draftPlace46)return;
 const place=draftPlace46;draftPlace46=null;
 if(doc!==place.doc||doc.rev!==place.rev)return;
 const {field,input,range}=place;
 if(field?.isConnected&&!selectMode){
  field.focus({preventScroll:true});
  if(input)field.setSelectionRange(...input);
  if(range&&field.contains(range.commonAncestorContainer)){
   const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);
  }
 }
 $('paper').scrollTop=place.paper;
 if($('list'))$('list').scrollTop=place.list;
}
function navigateNative43(where,id=''){
 rememberPlace46();
 return runNative(async()=>{
  const active=lastCursor;
  await api.navigate(where,id);
  if(active?.isConnected)active.focus({preventScroll:true});
 });
}
function nativeAction43(k,v,a){
 if(api.gallery)return galleryAction43(k,v,att(v),a);
 if(k==='nav43'&&v!=='more'){
  if(v==='draft'&&surface==='tags'&&inMain43){rememberPlace46();nav44('draft');restorePlace46();chosen44=null;back44=null;}
  else navigateNative43(v);
  return true;
 }
 if(k==='visit43'){closeDialog();navigateNative43('ws',v);return true;}
 if(k==='snips43'){navigateNative43('snips');return true;}
 if(k==='linked44'){navigateNative43(v.split(':')[0]);return true;}
 if(k==='library43'){runNative(async()=>{
  if(surface==='tags')return;
  if($('tagInput'))chosen44={...tagPick,entry:val('tagInput')};
  await refreshLinks43();t44.undo=null;tagLibrary();
 });return true;}
 if(k==='use43'){
  const [scope,id]=v.split(':');closeDialog();
  if(scope==='draft')switchDraft(id,true);else navigateNative43(scope==='workspace'?'ws':scope,id);
  return true;
 }
 return false;
}
// Changes to the shared header flow in both directions. Keep non-navigation
// preferences in the renderer that owns them, even with a scenario active.
window.addEventListener('storage',e=>{
 if(api.gallery||initializing||e.key!=='draft-view-214'||!e.newValue)return;
 try{
  const next=JSON.parse(e.newValue);
  if(!Array.isArray(next.nav44))return;
  const config={...studioPages.config(studioPages.pins(next)),hideQuick45:!!next.hideQuick45,all45:next.all45===true};
  if(scene){pendingNav44=config;return;}
  Object.assign(p,config);Object.assign(lastPrefs,config);topbar();
 }catch{}
});
let pendingNav44=null,pendingSurface44=null,cancelled46=0,latestSurface46=0,failedStart46=false;
let surfaceRead46=null;
window.draftAPI.onSurface(request=>{
 if(surfaceRead46&&(request.serial>surfaceRead46.serial||request.cancelled&&request.serial===surfaceRead46.serial))surfaceRead46.cancel();
 if(request.cancelled){
  cancelled46=Math.max(cancelled46,request.serial);
  if(pendingSurface44?.serial===request.serial)pendingSurface44=null;
  return;
 }
 if(request.serial<=cancelled46||request.serial===pendingSurface44?.serial)return;
 if(request.serial<latestSurface46)return;
 latestSurface46=request.serial;
 if(failedStart46){restartDraft46(request);return;}
 if(scene||!initializing&&!$('veil').hidden||conflict)reveal45(request.serial);
 pendingSurface44=request;
 processEvents();
});

async function openGallery43(){
 try{
  document.documentElement.classList.add('galleryOnly');
  const payload=await api.gallery();
  const files=payload.images.map(({source,name},i)=>{
   const id='work'+i;
   pics[id]=source;
   return {id,src:id,name,kind:'image',size:Math.floor((source.length-source.indexOf(',')-1)*.75)};
  });
  doc=blank({files});p=panelPrefs(payload,true);
  state={docs:[doc],p,records:[],other43:[],library43:[],tags43:[],rem:[]};
  document.documentElement.dataset.theme=p.theme;
  document.documentElement.style.setProperty('--fs',p.font+'px');
  versions.set(doc.id,{version:1,rev:1});
  surface='ws';wsFiles=files;initializing=false;
  await preview(files[payload.index],'inline',true);
  if(!$('pic'))return;
  await new Promise(resolve=>{requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()));setTimeout(resolve,80);});
  await api.ready();
  if(payload.scan)act('ocr:'+files[payload.index].id);
 }catch(e){console.error(safeMessage(e));api.dismiss();}
}
function galleryAction43(k,v,f,a){
 if(['ocr','ocrIn'].includes(k)){
  runOCR(f,false,{source:getSrc(f)});
  qa('[data-a=ocrInsert],[data-a=tryOCR]').forEach(button=>button.remove());
  return true;
 }
 if(k==='am'||k==='rightClick'){
  menu(a,'附件操作',[['galleryInfo43:'+f.id,'Info','附件資訊'],['copyPic:'+f.id,'Copy','複製圖片']]);return true;
 }
 if(k==='galleryInfo43'){
  dialog('附件資訊',meta([['實際檔名',E(f.name)],['大小',mb(f.size)]]),primary('close','返回'),440,'Paperclip','readOnly',()=>preview(f,'inline',true));
  return true;
 }
 if(k==='copyPic'){clipboard(getSrc(f),true);return true;}
 return ['insertSelection','ocrInsert','send','savePic','new','tryOCR','delete','remove','system','settings','guide','window','focus','openDir','pin','toCode','export','remind','tags','insert','undo','redo'].includes(k);
}
