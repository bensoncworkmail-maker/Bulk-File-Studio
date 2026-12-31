'use strict';
// Native adapter. The scenario gallery swaps out the entire state and never calls the write queue.
const api=window.draftAPI,versions=new Map(),pendingSelection=[],pendingStickers=new Set();
const emptyPicture='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 32"><path fill="#e6e7ef" d="M0 0H48V32H0Z"/><path fill="#a5aec6" d="m7 26 10-13 8 10 6-8 9 11Z"/></svg>');
const localKeys=['spacing43','blank43','margin43','remember45','canvas45','navVersion45','all45','hideQuick45','pinTags44','nav44','guide44','tagL44','tagR44','hideTL44','tagSort44','new43','bar43','image43','quick43','fmt43','pin43',...Object.keys(pref42),'splitOCR','theme','density','font','rw','left','right','manual','inline','sort','wrap','mono','thumb','md'];
const prefKeys={lw:'draftListWidth',height:'draftBodyHeight',im:'draftImageHeight',limit:'draftBodyLimit',shortcuts:'draftLocalShortcuts',rem:'draftReminders',remember:'draftRememberWindow',ww:'draftWindowWidth',wh:'draftWindowHeight',after:'draftAfterTransfer',drop:'draftDropMode',preview:'draftPreviewMode',hot:'draftShortcut'};
let pins=[],nativeBusy=false,closing=false,writeQueue=Promise.resolve(),lastPrefs={},initializing=true,externalSettings=null;
const safeMessage=e=>String(e?.message||e).replace(/^Error invoking remote method .*?: Error: /,'');
function nativeFailure(e){toast(safeMessage(e),'CircleAlert','',7500)}
async function runNative(task,saveFirst=true,lock=document.body){
 if(nativeBusy||scene||initializing)return false;
 nativeBusy=true;
 const focused=document.activeElement;
 lock.inert=true;
 try{
  if(saveFirst&&!await flush()){if(conflict)showConflict();return false;}
  await task();return true;
 }catch(e){nativeFailure(e);return false;}
 finally{
  lock.inert=false;nativeBusy=false;
  if(document.activeElement===document.body){
   const target=!$('veil').hidden?$('dialog'):focused?.isConnected?focused:q('#body .text');
   target?.focus({preventScroll:true});
  }
  processEvents();
 }
}
function panelPrefs(settings,initial=false){
 let out=initial?{...defaults}:{...p};
 for(const [k,name] of Object.entries(prefKeys))if(settings[name]!==undefined)out[k]=settings[name];
 out.toolDesign=settings.toolDesign||'improved';
 out.stickers=settings.desktopStickers?.sources?.draft!==false;
 out.hot=out.hot.replace('CommandOrControl','Ctrl');
 out.lw=Math.max(156,out.lw);
 if(initial){
  out.theme=settings.theme==='dark'?'dark':'light';out.font=clamp(+settings.fontSize||14,13,18);
  try{
   const pref=JSON.parse(localStorage.getItem('draft-view-214')||'{}');
   for(const k of localKeys)if(typeof pref[k]===typeof defaults[k])out[k]=pref[k];
   Object.assign(out,studioPages.config(studioPages.pins(pref,settings.notesWorkspace)));
   out.hideQuick45=typeof pref.hideQuick45==='boolean'?pref.hideQuick45:!!settings.notesWorkspace?.hideQuick;
   out.canvas45=out.remember45&&pref.canvas45&&typeof pref.canvas45==='object'?normal45(pref.canvas45):copy(opt45);
   if(!Object.hasOwn(pref,'spacing43')&&(out.para!==pref42.para||out.heightText!==pref42.heightText))out.spacing43='custom';
   const choices={spacing43:Object.keys(textSpacing43),tagSort44:['use','name','scope','time'],new43:Object.keys(modes43),bar43:Object.keys(bars43),fmt43:Object.keys(fmt43),image43:['open','select'],face:Object.keys(fontList),weight:[400,500,600,700],alignText:['left','right','center'],
    codeFace:['Consolas','Cascadia Code','Courier New','monospace'],tabSize:[2,4,8],thumbCols:['auto','1','2','3'],fitThumb:['cover','contain'],contentW:[0,760,920,1080,1320]};
   for(const [k,options] of Object.entries(choices))if(!options.includes(out[k]))out[k]=defaults[k];
   for(const [k,min,max] of [['quick43',1,10080],['size',12,32],['heightText',1.2,2.4],['spaceText',0,3],['para',4,32],['codeSize',11,28],['splitOCR',35,65]])out[k]=clamp(out[k],min,max);
   if(pref.ask&&out.preview==='inline')out.preview='ask';
   if(!Object.hasOwn(themes,out.theme))out.theme='light';
   if(!Object.hasOwn(densities,out.density))out.density='normal';
   out.rw=clamp(out.rw,275,640);out.font=clamp(out.font,13,18);
  }catch{}
 }else if(p.preview==='ask'&&out.preview==='inline')out.preview='ask';
 return out;
}
async function storePrefs(next){
 const patch={};
 for(const [key,name] of Object.entries(prefKeys))if(lastPrefs[key]!==next[key])patch[name]=key==='preview'&&next.preview==='ask'?'inline':next[key];
 if(lastPrefs.stickers!==next.stickers)patch.stickers=next.stickers;
 if(Object.keys(patch).length){
  if(Object.keys(patch).every(key=>['draftListWidth','draftBodyHeight'].includes(key)))await api.configure(patch);
  else await api.setPanel(patch);
 }
 localStorage.setItem('draft-view-214',JSON.stringify({...Object.fromEntries(localKeys.map(k=>[k,next[k]])),ask:next.preview==='ask'}));
 lastPrefs={...next};
}
const leaf=path=>path.split(/[\\/]/).pop();
function fromStore(data){
 const view=data.layout||{},files=data.attachments.map((a,i)=>({
  id:a.key,name:view.names?.[i]||leaf(a.path),kind:a.type==='folder'?'folder':/\.(png|jpe?g|webp|gif|bmp)$/i.test(a.path)?'image':'file',
  pasted:!!a.image,mode:a.image?'paste':a.mode||(a.managed?'copy':'link'),src:a.key,path:a.path,origin:a.originalPath,size:0
 }));
 const seen={},views={},restored={};
 for(const item of view.boards||[])if(files[item.index]?.pasted)files[item.index].board=item.board;
 for(const ref of view.refs||[]){
  const f=files[ref.index];
  if(!f||!isImg(f))continue;
  const key=refKey(f.id,seen);
  const {width=0,align='center',x,group,even,solo,fold,priorFold}=ref;
  views[key]={w:width,align,x,group,even,solo,fold};
  if(priorFold!==undefined)restored[key]=priorFold;
 }
 let body=data.body;
 for(const r of [...(view.refs||[])].reverse())if(isImg(files[r.index]))body=body.slice(0,r.offset)+marker(files[r.index].id)+body.slice(r.offset);
 const updated=Date.parse(data.updatedAt)||Date.now();
 versions.set(data.id,{version:data.version,rev:1});
 return blank({id:data.id,updated,views,rich:!!view.rich,marks:restoreStyles(view.marks),tagRefs:view.tagRefs||[],code:!!view.code,lang:view.lang||'auto',
  beforeFold:Object.keys(restored).length?restored:null,picMode:view.picMode||'auto',packing:view.packing||'auto',gap:view.gap??14,
  backupOf:view.backupOf||'',originTitle:view.originTitle||'',created:Date.parse(data.createdAt)||updated,title:data.title,body,tags:view.tags||[],md:!!view.md,files,type:data.type,pin:pins.includes(data.id),
  items:data.items.map(item=>rowItem(item.label,item.status||(item.done?'done':'pending'),item.date||''))});
}
function toStore(d){
 const refs=[],seen={};let removed=0;
 const body=d.body.replace(refsFor(d),(token,key,at)=>{
  const rid=refKey(key,seen);
  const {w:width,align,x,group,even,solo,fold}=d.views?.[rid]||{};
  refs.push({index:d.files.findIndex(f=>f.id===key),offset:at-removed,width,align,x,group,even,solo,fold,priorFold:d.beforeFold?.[rid]});
  removed+=token.length;return '';});
 return {title:d.title,body,type:d.type,keys:d.files.map(f=>f.id),layout:{refs,rich:!!d.rich,marks:storeStyles(d.marks),tagRefs:d.tagRefs||[],code:d.code,lang:d.lang,picMode:d.picMode,packing:d.packing,gap:d.gap,
   boards:d.files.flatMap((f,index)=>f.board?[{index,board:f.board}]:[]),...(d.backupOf?{backupOf:d.backupOf,originTitle:d.originTitle}:{}),names:d.files.map(f=>f.name===leaf(f.path)?'':f.name),tags:d.tags,md:d.md},
  items:d.items.filter(r=>r.name.trim()).map(r=>({label:r.name,done:r.status==='done',status:r.status,date:r.date}))};
}
const versionOf=d=>versions.get(d.id).version;
function dirty(d){return versions.get(d.id)?.rev!==d.rev;}
function persist(){
 const token=++epoch;saveStatus='busy';status();
 async function write(){
  if(scene||conflict||!db)return false;
  await writeTagLinks43();
  for(const d of docs().filter(dirty)){
   const rev=d.rev;
   try{
    const saved=await api.savePanel(d.id,versionOf(d),toStore(d));
    versions.set(d.id,{version:saved.version,rev});
    if(rev===d.rev&&saved.updatedAt){
     d.updated=Date.parse(saved.updatedAt);
     if(doc===d)updateMetaTime();
    }
   }catch(e){
    if(safeMessage(e).includes('草稿已變更'))await compareRemote(d);
    throw e;
   }
  }
  if(JSON.stringify(lastPrefs)!==JSON.stringify(p))await storePrefs({...p});
  if(!scene)persistLocal43();
  return true;
 }
 writeQueue=writeQueue.then(write).catch(e=>{nativeFailure(e);return false;}).then(ok=>{
  if(epoch===token&&!scene){saveStatus=ok?'ok':'error';status();updateNotice();}
  return ok;
 });
 return writeQueue;
}
async function loadThumbs(d){
 const version=versionOf(d);
 for(const [index,file] of d.files.entries()){
  if(scene||doc!==d||versionOf(d)!==version)return;
  if(pics[file.id]&&file.size)continue;
  try{
   const result=await api.inspect(d.id,version,index,isImg(file)?'thumb':'stat');
   if(doc!==d||scene||version!==versionOf(d)||file!==d.files[index])return;
   file.size=result.size;file.lost=false;
   if(result.data){
    pics[file.id]=result.data;
    for(const img of qa('[data-file="'+file.id+'"] img,img[data-file="'+file.id+'"]'))if(img.id!=='pic')img.src=result.data;
    const keys=Object.keys(pics).filter(key=>key.length===32);
    if(keys.length>64)delete pics[keys[0]];
   }
  }catch(e){if(!safeMessage(e).includes('草稿已變更'))file.lost=true;}
 }
 if(!scene&&doc===d&&versionOf(d)===version&&d.files.length){
  const top=$('attachments')?.scrollTop||0;
  rightPane();if($('attachments'))$('attachments').scrollTop=top;
 }
}
// New code always starts in a separate database row. File paths never travel
// from the editor to a formatter, shell or write destination.
async function openCodeCopy(text,lang,name){
 if(!room()||conflict)return;
 if(typeof text!=='string'||text.includes('\0')||text.length>(p.limit||10000000))return toast('檔案格式無效或內容超出文字上限。','Info');
 const saved=await runNative(async()=>{
  const d=fromStore(await api.newDraft());
  Object.assign(d,{body:text,lang:lang||'auto',code:true,md:false,title:window.draftContent.cut(name,200),tags:['開發']});
  d.rev++;closeDialog();addDoc(d);await flush();
 });
 if(saved&&doc?.code)locate(0);
}
function boardReady(){
 if(!boardState?.items.length){toast('請先加入可見圖層');return false;}
 if(boardState.items.some(o=>o.kind==='image'&&!boardMedia[o.src])){
  toast('圖層圖片尚未完成載入，請稍候再試。','Info');return false;
 }
 if(!output45(boardState).ink){toast('請先加入可見圖層');return false;}
 return true;
}
async function canvasAttachment(file){
 const owner=doc,b=boardState;
 await runNative(async()=>{
  const image=await api.inspect(owner.id,versionOf(owner),owner.files.indexOf(file),'source');
  if(owner===doc&&b===boardState&&$('artCanvas'))await addArtPhoto(image.data,file.name);
 });
}
async function exportCanvas(){
 if(!boardReady())return;
 return runNative(async()=>{
  const canvas=new Uint8Array(await decode(boardDraw()).arrayBuffer());
  const out=await api.output(doc.id,versionOf(doc),{kind:'pic',name:'自由畫布',canvas});
  if(!out.canceled){commitPref45();toast('已儲存畫布 PNG','Download');}
 });
}
async function exportBatch(files){
 return runNative(async()=>{
  const selection=files.map(f=>doc.files.indexOf(f));
  const out=await api.output(doc.id,versionOf(doc),{kind:'zip',name:'所選圖片',selection});
  if(!out.canceled){batchSet=null;rightPane();toast('已匯出 '+selection.length+' 張圖片。','Download');}
 });
}
// Stage the entire change without touching the live draft. The main process
// owns the new PNG and commits the layout and the attachment together.
async function applyCanvas(){
 if(!boardReady())return;
 const owner=doc,model=boardState,prior=att(artId);
 await runNative(async()=>{
  if(owner!==doc||boardState!==model||!$('artCanvas'))return;
  const at=prior?doc.files.indexOf(prior):doc.files.length;
  const pos=clamp(cursor,0,doc.body.length),d={...doc,files:doc.files.slice()};
  const id=prior?.id||uid(),name=prior?.name||uniqueName('自由畫布.png',doc.files);
  const data=boardDraw(model),png=new Uint8Array(await decode(data).arrayBuffer());
  d.files[at]={id,kind:'image',path:'',name,board:model};
  if(!prior&&canvas44){
   const {rows}=canvas44,replace=val('out44')==='replace',ids=rows.filter(z=>z.file).map(z=>z.ix);
   const index=replace?ids[0]:rows.at(-1).ix+1,parts=readParts().filter((z,i)=>!replace||!ids.includes(i));
   parts.splice(index,0,{kind:'img',s:marker(id),file:id,view:{w:0,align:'center',solo:true}});
   writeParts(d,parts);
   if(lim(d.body))throw Error('已超過字數上限，原稿仍保留。');
  }else if(!prior)d.body=d.body.slice(0,pos)+marker(id)+d.body.slice(pos);
  const patch=toStore(d);patch.keys[at]=null;
  const fresh=await api.savePanel(doc.id,versionOf(doc),{...patch,canvas:{at,png}});
  commitPref45();
  checkpoint();
  Object.assign(doc,fromStore(fresh));
  pics[doc.files[at].id]=data;doc.files[at].size=png.length;
  isMDPreview=false;closeDialog();canvas44=null;
  cursor=prior?Math.min(cursor,doc.body.length):doc.body.indexOf(marker(doc.files[at].id))+marker(doc.files[at].id).length;
  render(true);loadThumbs(doc);jump42(q('#body [data-pic="'+doc.files[at].id+'"]'));
  toast(prior?'畫布已更新':'已插入自由畫布','Check',B('undo','Undo2','復原','tiny'));
 });
}


async function newNative(){
 if(!room())return;
 await runNative(async()=>{
  const d=fromStore(await api.newDraft());d.md=p.md||p.new43==='markdown';d.rich=!d.md&&p.new43==='rich';d.code=!d.md&&p.new43==='code';if(d.md||d.rich||d.code)d.rev++;
  addDoc(d);
  q('#body .text')?.focus();
 });
}
async function makeCopy(d,label='副本',select=true,remoteVersion){
 if(!room())return false;
 return runNative(async()=>{
  const data=toStore(d);
  delete data.layout.backupOf;delete data.layout.originTitle;
  if(label==='轉換前'){
   const {title,backupOf,originTitle}=backupMeta(d);
   data.title=title;Object.assign(data.layout,{backupOf,originTitle});
  }else data.title=label==='還原'?window.draftContent.cut(d.originTitle||title(d),194)+' · 還原':cloneNote(d,label).title;
  const clone=fromStore(await api.duplicate(d.id,remoteVersion??versionOf(d),data));
  if(select){closeDialog();addDoc(clone);}else state.docs.push(clone);
 },!remoteVersion);
}
function deleteNative(d){
 return runNative(async()=>{
  await api.deleteDraft(d.id,versionOf(d));deleteDoc(d);versions.delete(d.id);toast('已刪除草稿');
 });
}
function importNative(set,pasted,method,choose='',replaceFile=null){
 const d=doc,pos=cursor;
 return runNative(async()=>{
  const version=versionOf(d);
  let result;
  if(choose)result=await api.choose(d.id,version,choose==='folder',method,replaceFile?d.files.indexOf(replaceFile):undefined);
  else if(pasted){
   if(set[0].size>5*1024*1024)throw Error('請貼上 5 MB 以下的 PNG 圖片');
   result=await api.paste(d.id,version,new Uint8Array(await set[0].arrayBuffer()));
  }else{
   const paths=set.map(file=>api.pathForFile(file)).filter(Boolean);
   if(!paths.length)throw Error('無法讀取拖入路徑，請按「加入附件」。');
   result=await api.attach(d.id,version,paths,method);
  }
  if(result.canceled||result.attachmentCanceled)return;
  const previous=d.files.length,added=result.attachments.length-previous;
  if(!added&&!replaceFile)return toast('已略過重複連結','Info');
  const fresh=await api.panelRead(d.id);
  checkpoint();
  const next=fromStore(fresh);Object.assign(d,next);
  let refs='';
  if(p.inline&&!replaceFile)refs=d.files.slice(previous).filter(isImg).map(f=>marker(f.id)).join('');
  if(refs){d.body=d.body.slice(0,pos)+refs+d.body.slice(pos);isMDPreview=false;changed();}
  attFilter='all';render(true);if(refs)locate(pos+refs.length);else panel('right',true);loadThumbs(d);
  if(result.attachmentWarning)problem('附件已儲存，部分來源未移除',result.attachmentWarning);
  else toast(replaceFile?'已重新連結來源':'已加入 '+added+' 個附件。','Paperclip');
 });
}
function inspectNative(f,how,confirmed=false){
 if(!f)return;
 if(folder(f)&&how!=='system')return fileInfo(f);
 if(how==='system'&&!confirmed)return ask('使用預設程式開啟',meta([['檔案位置',E(f.path)]])+hint('外部程式可能修改原始檔案。原始碼維持唯讀預覽。','warn'),'開啟',()=>inspectNative(f,how,true));
 return runNative(async()=>{
  const r=await api.inspect(doc.id,versionOf(doc),doc.files.indexOf(f),how);
  if(how!=='inline')return;
  if(r?.type==='image'){
   pics[f.id]=r.data;f.size=r.size;preview(f,'inline',true);
  }else if(typeof r?.text==='string'){
   f.text=r.text;f.partial=!!r.partial;
   return codePreview(f,false,how);
  }
 });
}
function nativeOCR(f,toNote){
 if(!isImg(f)||!doc.files.includes(f))return;
 const d=doc;
 return runNative(async()=>{
  const data=await api.inspect(d.id,versionOf(d),d.files.indexOf(f),'source');
  if(doc!==d||!d.files.includes(f))throw Error('草稿已變更，請重新選擇圖片。');
  runOCR(f,toNote,{source:data.data});
 });
}
function outputNative(kind,file){
 const f=file||att(val('oneImg')),name=file?file.name.replace(/\.[^.]+$/,''):val('outfile').trim();
 const suffix=val('ext')==='other'?val('suffix'):val('ext')||kind;
 if(!name)return toast('請輸入檔名。','CircleAlert');
 const recovery=saveStatus==='error'&&dirty(doc)&&!conflict;
 return runNative(async()=>{
  const result=await api.output(doc.id,versionOf(doc),{kind:kind==='pic'||kind==='zip'?kind:suffix==='md'?'md':'txt',name,suffix,index:doc.files.indexOf(f),recovery:recovery?toStore(doc):undefined});
  if(result.canceled)return;closeDialog();
  toast(result.omitted?'已匯出，'+result.omitted+' 個項目只列入清單，請核對 ZIP。':'已儲存至 '+result.path,'Download','',6000);
 },!recovery);
}
function syncPins(ids){
 pins=ids;
 const set=scene?orig?.state:state;
 for(const d of set?.docs||[])d.pin=ids.includes(d.id);
 if(!scene&&doc){list();toolbar();}
}
async function pinNative(on){
 const target=doc,wasPinned=target.pin;
 if(conflict)return showConflict();
 return runNative(async()=>{
  if(doc!==target||target.pin!==wasPinned)return;
  const ids=await api.pinSticker(target.id,versionOf(target),on);
  syncPins(ids);
  if(on)toast(wasPinned?'已顯示桌面便條':'已釘選至桌面','Pin',B('managePin','Settings','管理便條','sm'));
  else{
   closeDialog();
   if(!ids.includes(target.id))toast('已取消桌面便條釘選');
  }
 });
}
async function compareRemote(d){
 const remote=await api.panelRead(d.id);
 if(remote.version<=versionOf(d))return;
 if(!dirty(d)){
  const pinned=d.pin;Object.assign(d,fromStore(remote),{pin:pinned});undoMap.delete(d.id);
  if(d===doc){render(true);loadThumbs(d);}else list();return;
 }
 if(doc!==d){state.id=d.id;live();mode='';}
 conflict={id:d.id,body:remoteBody(remote.body),remote};render(true);showConflict();
}
async function resolveNative(choice){
 if(choice==='remoteVersion')return ask('載入最新便條版本？','未儲存的正文會被取代。可先返回並選擇保留兩份。','載入最新版本',()=>resolveNative('confirmed'),true,showConflict);
 const {remote}=conflict;
 if(choice==='bothVersion'&&!await makeCopy(doc,'本機副本',false,remote.version))return;
 if(choice==='localVersion'){
  const previous=versions.get(doc.id);
  for(const file of remote.attachments)if(!doc.files.some(x=>x.id===file.key)){
   const extra=fromStore(remote).files.find(x=>x.id===file.key);doc.files.push(extra);
  }
  versions.set(doc.id,{version:remote.version,rev:previous.rev});
 }else {Object.assign(doc,fromStore(remote));undoMap.delete(doc.id);}
 conflict=null;closeDialog();render(true);loadThumbs(doc);await flush();
}
function readSchedule(items){
 state.rem=items.map(r=>({id:r.id,doc:r.standalone.draftId,kind:'草稿',body:r.standalone.body,title:r.standalone.title,repeat:({daily:'day',weekly:'week'})[r.repeat]||'none',at:Date.parse(r.at)}));
}
function scheduleNative(r){
 return runNative(async()=>{
  const input={at:new Date(r.at).toISOString(),title:r.title,repeat:({day:'daily',week:'weekly'})[r.repeat]||'none',fromPanel:true};
  if(state.rem.some(x=>x.id===r.id))await api.updateReminder(r.id,input);
  else await api.remind(doc.id,versionOf(doc),input);
  readSchedule(await api.schedule());closeDialog();render(true);toast('已儲存提醒。','Bell',B('remList','','檢視','on sm'));
 });
}
let workspaceRevision;
function realTables(sheets){
 tables=Object.fromEntries(sheets.map(t=>[t.id,{name:[t.group,t.name].filter(Boolean).join(' ／ '),fields:Object.fromEntries(t.fields.map(f=>[f.id,f.label])),spec:Object.fromEntries(t.fields.map(f=>[f.id,f])),parent:t.parentSheetId?{}:null}]));
}
function itemFields(key){
 return Object.fromEntries(Object.values(tables[key]?.spec||{}).filter(f=>doc.type!=='text'&&f.type===doc.type).map(f=>[f.id,f.label]));
}
function defaultTarget(key){const ids=Object.keys(itemFields(key));return ids.length===1?ids[0]:'';}
function nativeExtra(field,value){
 if(!field)return html('extraWrap','');
 const type=field.type,opts=type==='select'?field.options:type==='checkbox'?['是','否']:null;
 const control=opts?S('extraVal',{'':'留空',...Object.fromEntries(opts.map(o=>[o,o]))},value):
 type==='longtext'?'<textarea id="extraVal" rows="4" maxlength="20000">'+E(value)+'</textarea>':
 '<input id="extraVal" type="'+(type==='date'?'date':type==='number'?'number" step="any':'text" maxlength="2000')+'" value="'+E(value)+'">';
 html('extraWrap',F('輸入值',control));
}
async function loadTables(reload){
 await runNative(async()=>{
  const old=reload?val('table'):'';
  const workspace=await api.data();workspaceRevision=workspace.revision;
  realTables(workspace.sheets);
  if(old&&!tables[old])toast('表格已移除，請重新選擇。','Info');
  sendOpen(tables[old]?old:'');
  if(tables[old])await loadParents(old);
 });
}
async function loadParents(key){
 const target=tables[key];
 if(!target?.parent)return;
 try{
  const list=await api.masters(key);
  if(scene||sendData?.key!==key||!$('master'))return;
  target.parent=Object.fromEntries(list.map(r=>[r.id,r.title]));
  html('master',O({'':'請選擇主紀錄',...target.parent},sendData.master));
 }catch(e){nativeFailure(e);}
}
async function nativeSend(){
 const s=sendData;if(!s?.record||s.docId!==doc?.id||s.revision!==doc.rev||s.source!==sourceSignature(doc)||s.version!==versionOf(doc))return toast('內容已變更，請重新預覽。','CircleAlert');
 return runNative(async()=>{
  if(s!==sendData||s.version!==versionOf(doc)||s.revision!==doc.rev)throw Error('草稿已變更，請重新核對');
  const saved=await api.send(doc.id,versionOf(doc),s.key,s.master,s.remind,{title:s.title,body:s.body,items:s.items,extraField:s.extra,extraValue:s.value,extra:s.extra43||[],carryTags:!!s.carry},s.attachments,s.after,
   {title:s.record.title,notes:s.record.body,revision:workspaceRevision});
  if(saved.record){
   s.record.title=saved.record.title;s.record.body=saved.record.notes;
   s.record.files.forEach((f,i)=>f.path=saved.record.files[i]||f.path);
  }
  state.records.unshift({...s.record,id:saved.id});sendData=null;closeDialog();
  if(saved.draftDeleted)deleteDoc(doc);
  toast(saved.draftWarning||'已建立「'+saved.sheet+'」紀錄。','CircleCheck',B('visit43:'+saved.id,'Table2','開啟紀錄','on sm'));
 });
}
function dispatchNative(k,d,f,v){
 switch(k){
 case 'retryLoad':closeDialog();restartDraft46(pendingSurface44);break;
 case 'new':newNative();break;
 case 'clone':makeCopy(d);break;
 case 'chooseFiles':case 'chooseFolder':{const method=val('dropChoice');closeDialog();importNative([],false,method,k==='chooseFolder'?'folder':'file');break;}
 case 'relink':closeDialog();importNative([],false,'link',folder(f)?'folder':'file',f);break;
 case 'openDir':inspectNative(f,'reveal');break;
 case 'system':inspectNative(f,'system');break;
 case 'savePic':outputNative('pic',f);break;
 case 'copyPic':runNative(async()=>{const r=await api.inspect(doc.id,versionOf(doc),doc.files.indexOf(f),'inline');await clipboard(r.data,true);});break;
 case 'pin':pinNative(!doc.pin);break;
 case 'showPin':if(doc.pin)pinNative(true);break;
 case 'managePin':if(conflict)showConflict();else if(doc.pin)sticky(doc);break;
 case 'unpin':pinNative(false);break;
 case 'syncSticky':{const body=remoteBody(val('stBody'));if(lim(body))return toast('已超過正文上限。','CircleAlert')||true;let marks;
  try{
   const mask=s=>s.replace(refsFor(doc),m=>'\n'+'\0'.repeat(m.length-2)+'\n');
   marks=restoreStyles(window.draftContent.remap(mask(doc.body),mask(body),storeStyles(doc.marks)));
  }catch(error){nativeFailure(error);return true;}
  closeDialog();edit(d=>{d.body=body;d.marks=marks});flush();break;}
 case 'send':case 'reloadTables':loadTables(k==='reloadTables');break;
 case 'recordRem':runNative(async()=>{await api.recordReminder(v);closeDialog();});break;
 case 'delRem':ask('取消這個提醒？','只會移除排程，原草稿仍保留。','確定取消提醒',()=>runNative(async()=>{readSchedule(await api.updateReminder(v,null));render(true);reminderList();}),true,reminderList);break;
 case 'snooze':{const r=state.rem.find(r=>r.id===v);scheduleNative({...r,at:Date.now()+600000});break;}
 case 'applyPrefs':if(captureSettings())runNative(async()=>{await storePrefs(tmpPrefs);p=state.p={...tmpPrefs};mode=overlay='';closeDialog();render(true);toast('已套用草稿設定');});break;
 case 'tryOCR':prepareSamples().then(()=>{if(!scene)runOCR(newImage('time'),true,{sample:true});}).catch(nativeFailure);break;
 case 'sample':case 'tryConflict':case 'resetAll':case 'sysDone':break;
 default:return false;
 }
 return true;
}
let preparing;
async function prepareSamples(){
 if(preparing)return preparing;
 return preparing=(async()=>{
 if(!pics.light)[pics.light,pics.rail,pics.time]=await Promise.all([raster(drawCoast()),raster(drawCoast(true)),raster(scheduleArt())]);
 await cacheMedia();
 })();
}
async function go(sc){
 if(nativeBusy)return;
 if(!scene){
  if(!await flush())return;
  await prepareSamples();
  if(scene||conflict||saveStatus!=='ok')return;
  tables=demoTables;
 }
 enterScene(sc);
 if(!sc){restoreDemo45();tables={};await writeQueue;processEvents();if(doc)loadThumbs(doc);}
}
async function closeNative(){
 if(nativeBusy||initializing){api.cancelClose();return;}
 if(!db){closing=true;api.close();return;}
 if(!scene&&!$('veil').hidden&&(modeGuard||($('ocrText')&&ocrSession?.dirty))){
  api.cancelClose();if(!$('exitGuard'))askClose();return;
 }
 if(scene)await go(null);
 if(conflict||!await flush()||docs().some(dirty)||saveStatus!=='ok'){
  api.cancelClose();if(conflict)showConflict();else problem('草稿尚未儲存','請保留視窗並重試。',B('export','Download','匯出備份')+primary('save','重試儲存'));return;
 }
 closing=true;api.close();
}
// Keep the previous page on screen until the requested layout is ready.
async function reveal45(serial){
 if(!serial||serial<=cancelled46)return;
 await window.draftLoading.layoutReady(document);
 if(serial<=cancelled46||latestSurface46>serial)return;
 if(await api.present(serial))restorePlace46();
}
async function processEvents(){
 if(initializing||scene||nativeBusy||closing||conflict)return;
 if(pendingNav44){
  Object.assign(p,pendingNav44);Object.assign(lastPrefs,pendingNav44);pendingNav44=null;topbar();
 }
 if(pendingSurface44&&$('veil').hidden){
  const {where,serial}=pendingSurface44;pendingSurface44=null;
  const current=()=>serial>cancelled46&&latestSurface46<=serial;
  const wasMain=inMain43;
  inMain43=where!=='win';
  if(where==='tags'){
   const alreadyOpen=surface==='tags';
   if(!alreadyOpen){
    const cancelled=new Promise(resolve=>{surfaceRead46={serial,cancel:()=>resolve(null)};});
    const ok=await runNative(async()=>{
     if(!current()||!await refreshLinks43(current,cancelled))return;
     t44.undo=null;chosen44=null;back44=null;tagLibrary(!tagPlace46);
     if(surface==='tags')returnTag44.page='ws';
    });
    if(surfaceRead46?.serial===serial)surfaceRead46=null;
    if(!current())return;
    if(!ok&&!conflict){await api.present(serial,true);return;}
   }else if(!wasMain)topbar();
   await reveal45(serial);
   if(alreadyOpen&&current())refreshVisibleTags46(current);
   return;
  }
  if(surface==='tags'){
   rememberPlace46();chosen44=null;back44=null;hide('tagPage44');hide('frame',false);
   surface='draft';layout();status();
  }
  topbar();await reveal45(serial);
 }
 if(externalSettings){
  const settings=externalSettings;externalSettings=null;
  const next=panelPrefs(settings);
  for(const key of Object.keys(next))if(next[key]!==lastPrefs[key])p[key]=lastPrefs[key]=next[key];
  mode='';render(true);
 }
 for(const id of pendingStickers){
  pendingStickers.delete(id);
  const d=docs().find(x=>x.id===id);
  if(d){await writeQueue;await compareRemote(d).catch(nativeFailure);}
  if(conflict)return;
 }
 if(pendingSelection.length){
  const id=pendingSelection.pop();pendingSelection.length=0;
  try{
   if(!await flush())return;
   const fresh=fromStore(await api.panelRead(id)),i=docs().findIndex(d=>d.id===id);
   if(i<0)state.docs.push(fresh);else state.docs[i]=fresh;
   undoMap.delete(id);switchDraft(id,true);
  }catch(e){nativeFailure(e);}
 }
}
api.onSelect(id=>{pendingSelection.push(id);processEvents();});
api.onClose(closeNative);
api.onSettings(s=>{externalSettings=s;processEvents();});
api.onStickerPins(syncPins);
api.onStickerBodySaved(({id})=>{pendingStickers.add(id);processEvents();});
function restartDraft46(request){
 if(initializing||closing)return;
 initializing=true;failedStart46=false;pendingSurface44=request;
 start();
}
async function start(){
 let first;
 try{
  const data=await api.data();
  if(data.target&&!pendingSurface44&&data.target.serial>cancelled46)pendingSurface44=data.target;
  if(data.startFailed)throw Error('無法讀取草稿');
  pins=data.stickerIds||[];
  const drafts=[];
  for(let i=0;i<data.drafts.length;i+=6){
   const batch=await Promise.all(data.drafts.slice(i,i+6).map(item=>api.panelRead(item.id)));
   for(const row of batch)drafts.push(fromStore(row));
  }
  const preferences=panelPrefs(data.preferences,true);
  if(!drafts.length){
   const d=fromStore(await api.newDraft());
   d.md=preferences.md||preferences.new43==='markdown';d.rich=!d.md&&preferences.new43==='rich';d.code=!d.md&&preferences.new43==='code';
   drafts.push(d);
  }
  state={docs:drafts,p:preferences,rem:[],records:[],id:drafts[0].id};
  readSchedule(await api.schedule());
  await prepareNative43(data);
  live();lastPrefs={...p};cursor=doc.body.length;db=true;saveStatus='ok';
  split('sl','lw');split('sr','rw');render();window.addEventListener('resize',layout);window.addEventListener('resize',resize44);init44();
  first=pendingSurface44;
  if(first?.where==='tags'){
   pendingSurface44=null;inMain43=true;tagLibrary();returnTag44.page='ws';
   await reveal45(first.serial);
  }
  initializing=false;loadThumbs(doc);await processEvents();
 }catch(e){
  initializing=false;saveStatus='error';db=false;
  const target=pendingSurface44||first;
  if(target&&target.where!=='win'){
   failedStart46=true;pendingSurface44=null;
   await api.present(target.serial,true);return;
  }
  dialog('草稿無法載入',hint(E(safeMessage(e)),'warn'),primary('retryLoad','重新載入'),460,'CircleAlert');
  await reveal45(pendingSurface44?.serial||0);
 }
}
if(api.gallery)openGallery43();else start();
