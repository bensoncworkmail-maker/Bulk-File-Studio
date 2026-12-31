'use strict';

const crypto=require('node:crypto');
const M=require('./notes-model');
const model=require('./desktop-sticker-model');
const web=require('./web-link-model');
const content=require('./sticker-content');
const display=require('./sticker-link-display');
const network=require('./intranet-path');
const {inspectPath,sameIdentity}=require('./favorites-store');
const {assertOpenableLocation,inspectLocation,openRecordLink}=require('./notes-location-links');
const {workspaceBookmarks}=require('./workspace-bookmark-model');
const {LogStickers}=require('./log-stickers');
const {StickerCloseGuard}=require('./sticker-close-guard');
const {FloatingMenu}=require('./floating-menu');
const {readSelectedPreview,isPreviewImage}=require('./document-preview');

function register({handle,ipcMain,Menu,dialog,nativeImage,imageOcrItem,onMenuSettled,invokeOwned,notes,tools,favorites,tracking,preferences,changed,visitRecord,visitTag,visitDraft,attachDraft,pasteDraft,copyStickerContent,onDraftCopy,onDraftBodySaved,visitFavorite,visitTracking,openFavorite,showImage,shell,clipboard,...windowOptions}){
 const document=()=>notes().get().document;
 const config=()=>preferences().desktopStickers;
 const filePinByKey=(list,key)=>list.find(pin=>model.fileKey(pin.kind,pin.id)===key);
 const sourceEnabled=source=>{if(config().sources[source]!==true)throw Error('此來源的桌面便條已在設定停用');};
 const manager=new LogStickers({...windowOptions,linkRef,appearance:()=>{
  const {radius,statusMode,headerPosition,showCount,background,headerBackground,opacity,showGrip,size,linkGesture,openClick,locationClick,showAttachmentHint,imageOpen,
   attachmentView,showAttachmentName,showAttachmentLocation,attachmentMenu}=config();
  const design=preferences().toolDesign||'improved';
  const corner=design==='legacy'?0:design==='v2211'?radius:config().improvedRadius??0;
  return {design,radius:corner,statusMode,headerPosition,showCount,background,foreground:model.colorText(background),headerBackground,headerForeground:model.colorText(headerBackground),
   opacity,showGrip,size,linkGesture,openClick,locationClick,showAttachmentHint,imageOpen,attachmentView,showAttachmentName,showAttachmentLocation,
   attachmentMenuEnabled:Object.values(attachmentMenu).some(Boolean),imageOcrEnabled:Boolean(imageOcrItem&&process.platform==='win32')};
 },read,pinnedIds:()=>{
  const {logPins=[],fileStickerPins=[]}=tools().get();
  return new Set([...logPins,...fileStickerPins.filter(pin=>pin.kind!=='workset').map(pin=>model.fileKey(pin.kind,pin.id))]);
 }});

 const closeGuard=new StickerCloseGuard(manager);

 function linkRef(link){
  if(!['file','url'].includes(link.kind))return crypto.createHash('sha256').update(JSON.stringify(link)).digest('hex');
 }
 function* tagAttachments(scope,items,records,favoritesById,prefs){
  for(const item of items){
   if(scope==='favorites'){
    yield {...model.attachmentRow('tag-favorite',item.path,model.attachmentLabel(prefs,item.path,item)),type:item.type,id:item.id};
   }else if(scope==='workspace'){
    const record=item.kind==='record'&&item.available?records.get(item.id):null;
    for(const [index,link] of (record?.fileLinks||[]).entries()){
     const favorite=favoritesById.get(link.favoriteId),filepath=favorite?.path||link.path;
     yield {...model.attachmentRow('tag-record',filepath,model.attachmentLabel(prefs,filepath,favorite,link.label)),type:favorite?.type||link.type,id:record.id,version:record.version,index};
    }
   }else{
    const snapshot=tracking().snapshot(item);
    for(const [index,row] of (snapshot?.rows||[]).entries()){
     yield {...model.attachmentRow('tag-tracking',row.path),type:row.type,id:item.id,token:snapshot.token,index};
    }
   }
  }
 }
 function tagPreview(pin,items,records,catalog,prefs){
  const links=[],seen=new Set();
  for(const link of tagAttachments(pin.scope,items,records,catalog,prefs)){
   const key=process.platform==='win32'?link.path.toLowerCase():link.path;
   if(seen.has(key))continue;
   if(links.length===100)return model.tagDetail(pin,items,links,true,prefs.showStickerType);
   seen.add(key);links.push(link);
  }
  return model.tagDetail(pin,items,links,false,prefs.showStickerType);
 }
 function tagItems(scope,catalog,doc,saved){
  if(scope==='favorites')return catalog;
  if(scope==='workspace')return workspaceBookmarks(doc,saved);
  return tracking().read().queries;
 }
 function matchingTag(items,tag){
  const key=tag.toLocaleLowerCase();
  return items.filter(item=>item.tags.some(value=>value.toLocaleLowerCase()===key));
 }
 function pinTag(scope,value){
  if(!model.TAG_SCOPES.includes(scope))throw Error('便條標籤來源無效');
  sourceEnabled(scope==='tracking'?'tracking':'favorites');
  const tag=model.tagName(value),store=tools().get();
  const items=tagItems(scope,scope==='favorites'?favorites.read().items:[],scope==='workspace'?document():null,store);
  const found=matchingTag(items,tag);
  if(!found.length)throw Error('標籤已移除或沒有項目');
  const label=found[0].tags.find(name=>name.toLocaleLowerCase()===tag.toLocaleLowerCase());
  const existing=(store.fileStickerPins||[]).find(pin=>pin.kind==='tag'&&pin.scope===scope&&pin.tag.toLocaleLowerCase()===tag.toLocaleLowerCase());
  return pinFile(existing||{kind:'tag',id:crypto.randomUUID(),scope,tag:label});
 }
 function read(ids){
  const selected=ids?new Set(ids):null,wanted=id=>!selected||selected.has(id),saved=tools().get(),prefs=config(),result=new Map();
  const targets=new Set((saved.logPins||[]).filter(wanted));
  const files=(saved.fileStickerPins||[]).filter(pin=>pin.kind!=='workset'&&wanted(model.fileKey(pin.kind,pin.id)));
  const doc=targets.size||files.some(pin=>pin.scope==='workspace')?document():null;
  const catalog=targets.size||files.some(pin=>pin.kind==='favorite'||['favorites','workspace'].includes(pin.scope))?favorites.read().items:[];
  const favoritesById=new Map(catalog.map(item=>[item.id,item]));
  const records=new Map(doc?.records.map(record=>[record.id,record]));
  const sheets=new Map(doc?.sheets.filter(sheet=>!sheet.deletedAt).map(sheet=>[sheet.id,sheet]));
  if(targets.size){
   for(const id of targets){
    const record=records.get(id);
    if(record&&M.live(doc,record))result.set(id,model.recordDetail(doc,record,prefs,records,sheets,favoritesById));
   }
  }
  const tagged=new Map();
  const draftIds=files.some(pin=>pin.kind==='draft')?new Set(notes().draftList().map(item=>item.id)):null;
  for(const pin of files){
   const key=model.fileKey(pin.kind,pin.id);
   if(pin.kind==='tag'){
    if(!tagged.has(pin.scope))tagged.set(pin.scope,tagItems(pin.scope,catalog,doc,saved));
    result.set(key,tagPreview(pin,matchingTag(tagged.get(pin.scope),pin.tag),records,favoritesById,prefs));
   }else if(pin.kind==='draft'){
    if(draftIds.has(pin.id)){
     const draft=notes().draft(pin.id);
     const detail=model.draftDetail(draft,preferences().draftBodyLimit??100000,prefs.showStickerType);
     if(pin.display)detail.display=display.view(pin.display,draft.body);
     result.set(key,detail);
    }
   }else result.set(key,model.locationDetail(pin,pin.kind==='favorite'?favoritesById.get(pin.id):pin,prefs));
  }
  return result;
 }

 function changedPins(){changed();return counts();}
 function counts(){
  const saved=tools().get();
  return {records:(saved.logPins||[]).length,files:(saved.fileStickerPins||[]).filter(pin=>pin.kind!=='workset').length,visible:manager.visibleCount(),hidden:manager.hidden};
 }
 function changeRecord(doc,id,pinned){
  tools().setLogPin(doc,id,pinned);
  if(pinned)manager.reveal(id);else manager.remove(id,{forget:true});
  changedPins();
 }
 function remove(key){
  if(!key.includes(':'))return changeRecord(document(),key,false);
  const store=tools();
  store.setFileStickerPin(filePinByKey(store.get().fileStickerPins||[],key),false);
  manager.remove(key,{forget:true});
  changedPins();
 }

 function pinFavorite(value){
  sourceEnabled('favorites');
  const id=M.id(value);
  favorites.get(id);
  return pinFile({kind:'favorite',id});
 }
 function pinFile(pin){
  const valid=model.filePins([pin])[0];
  tools().setFileStickerPin(valid,true);
  manager.reveal(model.fileKey(valid.kind,valid.id));
  return changedPins();
 }

 function draftPins(){return (tools().get().fileStickerPins||[]).filter(pin=>pin.kind==='draft').map(pin=>pin.id);}
 async function requestUnpin(key,version){
  const entry=manager.windows.get(key);
  if(entry?.detail.kind!=='draft')return remove(key);
  if(closeGuard.pending||entry.window.isDestroyed())throw Error('便條尚未就緒，請稍後重試。');
  if(!entry.editorReady)await closeGuard.waitForEditor(entry);
  if(closeGuard.pending||manager.windows.get(key)!==entry||entry.window.isDestroyed()||entry.window.webContents.isLoadingMainFrame?.())
   throw Error('便條狀態已變更，請重新確認。');
  if(version!==undefined&&notes().draft(editableDraft(entry)).version!==version)
   throw Error('草稿已變更，請重新開啟');
  if(!entry.window.isVisible())manager.reveal(key);
  entry.window.webContents.send('log-sticker-request-unpin');
 }
 function changeDraft(id,version,pinned){
  if(typeof pinned!=='boolean')throw Error('釘選狀態無效');
  if(notes().draft(id).version!==version)throw Error('草稿已變更，請重新開啟');
  const key=model.fileKey('draft',id);
  if(!pinned)return requestUnpin(key,version);
  sourceEnabled('draft');
  closeGuard.cancelUnpin(manager.windows.get(key));
  return pinFile(filePinByKey(tools().get().fileStickerPins||[],model.fileKey('draft',id))||{kind:'draft',id});
 }
 function draftChanged(id,deleted){
  const key=model.fileKey('draft',id);
  if(deleted){if(draftPins().includes(id))remove(key);}
  else if(manager.windows.has(key))manager.refresh([key]);
 }
 function trackingRefreshed(){
  const ids=[...manager.windows].filter(([,entry])=>entry.detail.kind==='tag'&&entry.detail.scope==='tracking').map(([id])=>id);
  if(ids.length)manager.refresh(ids);
 }
 function control(action){
  if(action==='show')manager.showAll();
  else if(action==='hide')manager.setHidden(true);
  else if(action==='expand'||action==='collapse'){manager.restore();manager.setAllCollapsed(action==='collapse');}
  else if(action==='clear'){
   const pins=[...manager.pinnedIds()].sort();
   return closeGuard.run(()=>invokeOwned('clear',()=>{
    const live=[...manager.pinnedIds()].sort();
    if(live.length!==pins.length||live.some((key,i)=>key!==pins[i]))throw Error('釘選清單已變更，請重新確認。');
    tools().clearStickerPins();manager.clear();return changedPins();
   }));
  }
  else throw Error('便條操作無效');
  return changedPins();
 }

 function recordFor(id){
  const doc=document(),record=doc.records.find(row=>row.id===id&&M.live(doc,row));
  if(!record)throw Error('紀錄已移除');
  return {doc,record};
 }
 function editableDraft(entry){
  if(entry.detail.kind!=='draft')throw Error('只有草稿筆記便條可以編輯正文');
  const pin=filePinByKey(tools().get().fileStickerPins||[],entry.id);
  if(!pin||pin.kind!=='draft')throw Error('便條已取消釘選');
  return pin.id;
 }
 function readDraftBody(entry){
  const draft=notes().draft(editableDraft(entry)),{body,version}=draft;
  const limit=preferences().draftBodyLimit??100000;
  return {body,version,content:content.project(draft),maxLength:limit?Math.max(limit,body.length):null};
 }
 function displayTarget(entry,version,kind,index){
  if(entry.collapsed||entry.appearance.design!=='improved'||!Number.isSafeInteger(version))
   throw Error('便條狀態已變更');
  const id=editableDraft(entry),source=notes().draft(id);
  if(source.version!==version||entry.detail.draft?.version!==version)throw Error('草稿已變更，請重新選取連結');
  const presentation=filePinByKey(tools().get().fileStickerPins||[],entry.id)?.display;
  if(kind==='compact')return {id,source,presentation};
  if(!Number.isSafeInteger(index)||index<0||index>=200)throw Error('草稿連結無效');
  const target=kind==='url'?web.links(source.body)[index]:kind==='path'?content.paths(source.body)[index]:null;
  if(!target)throw Error('草稿連結無效');
  return {id,source,presentation,text:target.text};
 }
 function setDisplay(entry,version,kind,index,value){
  const {id,source,presentation,text}=displayTarget(entry,version,kind,index);
  if(kind==='compact'&&typeof value!=='boolean')throw Error('無效的連結顯示方式');
  const next=kind==='compact'?{...presentation,compact:value}:
   display.change(presentation,source.body,text,{label:value});
  tools().setStickerDisplay(id,next);
  manager.refresh([entry.id]);
  return manager.payload(entry);
 }
 function styleMenu(entry,version,kind,index,text){
  const plain=!!entry.detail.display?.styles.find(s=>s.text===text)?.plain;
  const send=command=>()=>{
   displayTarget(entry,version,kind,index);
   entry.window.webContents.send('log-sticker-link-command',version,kind,index,command);
  };
  return [
   {type:'separator'},
   {label:'編輯連結原文',action:'edit-link',task:send('edit')},
   {label:'設定精簡顯示名稱…',action:'label-link',task:send('label')},
   {label:plain?'恢復連結格式':'移除連結格式',action:'style-link',task:()=>{
    const {id,source,presentation}=displayTarget(entry,version,kind,index);
    tools().setStickerDisplay(id,display.change(presentation,source.body,text,{plain:!plain}));
    manager.refresh([entry.id]);
   }}
  ];
 }
 // Never accept a URL or clipboard value from the renderer. A menu command
 // can run after a sync, unpin, or collapse, so resolve it again at execution.
 function draftLink(entry,version,index,action,point){
  if(entry.collapsed||entry.appearance.design!=='improved'||!Number.isSafeInteger(version)||
     !Number.isSafeInteger(index)||index<0||index>=200)throw Error('草稿連結無效');
  const source=readDraftBody(entry);
  if(source.version!==version||entry.detail.draft?.version!==version)throw Error('草稿已變更，請重新選取連結');
  const link=web.links(source.body)[index];
  if(!link)throw Error('草稿連結無效');
  if(action==='copy')return clipboard.writeText(link.text);
  const snapshot=process.env.BFS_SNAPSHOT_ONLY==='1';
  if(action==='open'&&snapshot)throw Error('隔離預覽已停用外部程式。');
  if(action==='open')return shell.openExternal(web.normalize(link.url));
  if(action!=='menu')throw Error('草稿連結操作無效');
  showMenu(entry,point,[{label:'開啟網址',enabled:!snapshot,action:'open-link',task:()=>draftLink(entry,version,index,'open')},
   {label:'複製完整網址',action:'copy-link',task:()=>draftLink(entry,version,index,'copy')},
   ...styleMenu(entry,version,'url',index,link.text)]);
 }
 function pathSource(entry,version,index){
  if(entry.collapsed||entry.appearance.design!=='improved'||!Number.isSafeInteger(index)||index<0||index>=200)
   throw Error('草稿位置無效');
  const source=notes().draft(editableDraft(entry));
  if(source.version!==version||entry.detail.draft?.version!==version)throw Error('草稿已變更，請重新選取位置');
  const item=content.paths(source.body)[index];
  if(!item)throw Error('草稿位置無效');
  return item.text;
 }
 async function draftPath(entry,version,index,action,point){
  const value=pathSource(entry,version,index);
  const snapshot=process.env.BFS_SNAPSHOT_ONLY==='1';
  if(action==='copy')return clipboard.writeText(value);
  if(action==='menu'){
   const actions=[['open','開啟位置'],['show','在檔案總管定位'],['copy','複製完整路徑']]
    .map(([key,label])=>({label,enabled:!snapshot||key==='copy',action:'draft-path-'+key,task:()=>draftPath(entry,version,index,key)}));
   return showMenu(entry,point,actions.concat(styleMenu(entry,version,'path',index,value)));
  }
  if(!['open','show'].includes(action))throw Error('草稿位置操作無效');
  if(snapshot)throw Error('隔離預覽已停用存取外部位置。');
  const {locationPath,safeLocationOpen,inspectIntranetLocation}=require('./notes-location-links');
  const file=locationPath(value);
  const result=await dialog.showMessageBox(entry.window,{type:'question',buttons:['取消',action==='open'?'開啟':'定位'],
   defaultId:0,cancelId:0,noLink:true,message:'存取便條內的位置？',detail:file});
  if(result.response!==1)return;
  const check=()=>{
   if(manager.windows.get(entry.id)!==entry||manager.hidden||entry.window.isDestroyed()||
    pathSource(entry,version,index)!==value)throw Error('草稿已變更，請重新選取位置');
  };
  check();
  if(action==='show'){
   const item=await network.withIntranetPaths([file],()=>network.isUNC(file)?inspectIntranetLocation(file):inspectLocation(file));
   check();return shell.showItemInFolder(item.path);
  }
  return network.withIntranetPaths([file],async()=>{
   const target=await safeLocationOpen(file);
   check();assertOpenableLocation(target);
   const error=await shell.openPath(target);if(error)throw Error(error);
  });
 }
 function saveDraftBody(entry,version,body,detail){
  const id=editableDraft(entry);
  if(!Number.isSafeInteger(version)||typeof body!=='string')throw Error('草稿正文無效');
  const patch={body};
  if(detail!==undefined){
   const draft=notes().draft(id);
   if(draft.version!==version)throw Error('草稿已變更，請重新開啟');
   if(!content.project(draft)||typeof detail?.rich!=='boolean'||!Array.isArray(detail.refs)||!Array.isArray(detail.marks))
    throw Error('草稿圖文格式無效');
   // Only these three fields belong to the sticky editor. Attachment paths,
   // tags, canvases, backups and panel preferences always come from storage.
   const {refs,marks,rich}=detail;
   patch.layout=require('./draft-workspace').layout({...draft.layout,refs,marks,rich},body,draft.attachments);
   content.unpack({body,...patch.layout});
  }
  const saved=notes().saveDraft(id,version,patch,preferences().draftBodyLimit??100000);
  return publishDraft(entry,version,saved);
 }
 // A conflict copy is a new draft. Resolve references by stable identity
 // against the current source. Do not accept attachment paths from IPC.
 function copyContent(source,body,detail){
  const {rich,marks,refs,keys}=detail;
  if(!Array.isArray(refs)||refs.length>4096||!Array.isArray(keys)||keys.length>48||
     !Array.isArray(marks)||typeof rich!=='boolean')throw Error('草稿圖文格式無效');
  const available=source.attachments.map(f=>crypto.createHash('sha256').update(f.path).digest('hex'));
  const indices=[];
  const remapped=refs.map(ref=>{
   if(!Number.isSafeInteger(ref.index))throw Error('圖片引用位置無效');
   const i=available.indexOf(keys[ref.index]);
   if(i<0)throw Error('有圖片已從來源移除。已保留本機修改，請先複製正文。');
   if(!indices.includes(i))indices.push(i);
   return {...ref,index:indices.indexOf(i)};
  });
  const boards=(source.layout?.boards||[]).filter(b=>indices.includes(b.index)).map(b=>({...b,index:indices.indexOf(b.index)}));
  const names=indices.map(i=>source.layout?.names?.[i]||'');
  const layout=require('./draft-workspace').layout({rich,marks,refs:remapped,boards,names},body,indices.map(i=>source.attachments[i]));
  content.unpack({body,...layout});
  return copyStickerContent(source,{title:(source.title||'草稿').slice(0,190)+'（正文副本）',body,layout},indices);
 }
 function publishDraft(entry,version,saved,attachmentsChanged=false){
  if(saved.version!==version){
   draftChanged(saved.id,false);
   onDraftBodySaved?.({id:saved.id,version:saved.version,previousVersion:version,body:saved.body,
    title:saved.title,summary:(saved.body.trim()||saved.items[0]?.label||'').slice(0,80),
    ...(attachmentsChanged?{attachments:saved.attachments}:{})});
  }
  return manager.payload(entry);
 }
 async function addDraftAttachment(entry,version,input,add,point){
  const id=editableDraft(entry);
  if(entry.collapsed)throw Error('請先展開草稿便條');
  const place=point==null?undefined:(draft,indices)=>{
   if(editableDraft(entry)!==id||entry.collapsed||entry.appearance.design!=='improved')throw Error('請重新選擇圖片位置');
   return content.insert(draft,point,indices);
  };
  return publishDraft(entry,version,await add(id,version,input,place),true);
 }
 async function openTitle(entry){
  if(entry.detail.kind==='record'){recordFor(entry.id);return visitRecord(entry.id);}
  const pin=filePinByKey(tools().get().fileStickerPins||[],entry.id);
  if(!pin)throw Error('便條已取消釘選');
  if(pin.kind==='tag')return visitTag(pin.scope,pin.tag.toLocaleLowerCase());
  if(pin.kind==='draft'){notes().draft(pin.id);return visitDraft(pin.id);}
  if(pin.kind==='favorite'){favorites.get(pin.id);return visitFavorite(pin.id);}
  tracking().query(pin.queryId);
  return visitTracking(pin.queryId);
 }
 function showMenu(entry,anchor,items){
  const {window,id}=entry;
  if(!items.length||manager.hidden||!window.isVisible())return;
  entry.menu??=new FloatingMenu({Menu,getWindow:()=>window,showWindow:()=>{},settings:preferences,
   onError:windowOptions.onError,onSettled:onMenuSettled});
  entry.menu.popup(items.map(({action,task,...item})=>task?{...item,click:async()=>{
    if(manager.hidden||manager.windows.get(id)!==entry||window.isDestroyed()||!window.isVisible())return;
    try{await invokeOwned(action,task);}
    catch(error){if(!window.isDestroyed())window.webContents.send('log-sticker-error',error.message);}
   }}:item),{anchor});
 }
 function showHeaderMenu(entry,anchor){
  const {window,id}=entry;
  const collapsed=entry.collapsed;
  showMenu(entry,anchor,[
   {label:'在程式內開啟原項目',enabled:Boolean(entry.detail.visit),action:'visit',task:()=>openTitle(entry)},
   ...(!collapsed&&entry.appearance.design==='improved'&&entry.detail.kind==='draft'&&
      !entry.detail.draft.content?.refs.length&&
      (entry.detail.display?.compact||web.links(entry.detail.draft.body).length||content.paths(entry.detail.draft.body).length)
     ?[{label:entry.detail.display?.compact?'顯示完整原文（F2）':'精簡連結顯示（F2）',action:'link-display',
        task:()=>window.webContents.send('log-sticker-link-command',entry.detail.draft.version,'compact',0,'toggle')}]:[]),
   ...(!collapsed&&entry.appearance.design==='improved'&&entry.detail.links?.length&&
      (entry.appearance.showAttachmentName!==false||entry.appearance.showAttachmentLocation!==false)
     ?[{label:'篩選附件（Ctrl+F）',action:'find',task:()=>window.webContents.send('log-sticker-find')}]:[]),
   {label:'複製內文標題',action:'copy-title',task:()=>clipboard.writeText(entry.detail.title)},
   {type:'separator'},
   {label:collapsed?'展開這張便條':'收合這張便條',action:'toggle',task:()=>{
    window.webContents.send('log-sticker-changed',manager.setCollapsed(entry,!collapsed));
   }},
   {label:'暫時隱藏這張便條',action:'hide',task:()=>window.close()},
   {type:'separator'},
   {label:'取消釘選這張便條',action:'close',task:()=>requestUnpin(id)}
  ]);
 }
 function showAttachmentMenu(entry,index,version,location,anchor){
  if(entry.collapsed)return;
  const enabled=config().attachmentMenu;
  const link=attachmentAt(entry.detail);
  if(!link)throw Error('附件清單已更新，請重新選取');
  function attachmentAt(detail){
   const candidate=Number.isSafeInteger(index)&&index>=0&&detail?.links[index];
   return candidate?.path&&candidate.location===location&&(linkRef(candidate)??detail.version)===version?candidate:null;
  }
  const selection=JSON.stringify(link),type=link.type==='folder'?'資料夾':isPreviewImage(link.path)?'圖片':'檔案';
  const labels={open:'開啟'+type,show:'在檔案總管定位','copy-name':'複製名稱','copy-path':'複製完整路徑','copy-location':'複製所在位置'};
  const actions=Object.entries(labels).filter(([action])=>enabled[action]).map(([action,label])=>({
   label,action:'attachment-'+action,task:()=>{
    if(entry.collapsed||!config().attachmentMenu[action])return;
    const fresh=attachmentAt(read([entry.id]).get(entry.id));
    if(JSON.stringify(fresh)!==selection)throw Error('附件清單已更新，請重新選取');
    if(action==='open'||action==='show')return resolveLink(entry,index,version,action,location);
    const value=action==='copy-name'?model.pathName(fresh.path):action==='copy-path'?fresh.path:fresh.location;
    return clipboard.writeText(value);
   }
  }));
  if(type==='圖片'&&link.kind==='draft-file'&&entry.appearance.design==='improved'&&anchor?.inline===true){
   const check=()=>{
    if(entry.collapsed||manager.windows.get(entry.id)!==entry||entry.window.isDestroyed()||
      JSON.stringify(attachmentAt(read([entry.id]).get(entry.id)))!==selection)throw Error('圖片已變更，請重新選取');
   };
   const image=async()=>{
    check();
    const src=await openLink(entry,index,version,'preview',location);
    check();
    const decoded=nativeImage.createFromDataURL(src);
    if(decoded.isEmpty())throw Error('無法讀取圖片');
    return decoded;
   };
   actions.unshift(
    {label:'放大預覽',action:'enlarge',task:()=>{check();return openLink(entry,index,version,'enlarge',location);}},
    {label:'複製圖片',action:'copy-image',task:async()=>{
     const bytes=(await image()).toPNG();
     check();
     const {ClipboardItem}=require('electron');
     const png=new Blob([bytes],{type:'image/png'});
     await clipboard.write([new ClipboardItem({'image/png':png})]);
    }},
    {label:'另存圖片為 PNG…',action:'save-image',task:async()=>{
     check();
     const choice=await dialog.showSaveDialog(entry.window,{title:'另存圖片',defaultPath:'便條圖片.png',filters:[{name:'PNG',extensions:['png']}]});
     if(choice.canceled)return;
     const file=require('./offline-policy').assertLocalPath(require('./notes-location-links').locationPath(choice.filePath));
     if(!/\.png$/i.test(file))throw Error('請使用 .png 副檔名');
     const bytes=(await image()).toPNG();
     check();
     try{require('node:fs').writeFileSync(require('./offline-policy').assertLocalPath(file),bytes,{flag:'wx',mode:0o600});}
     catch(e){if(e.code==='EEXIST')throw Error('檔案已存在，請另選名稱。');throw e;}
    }},
    ...[['size','大小與對齊'],['remove','從正文移除（保留附件）']].map(([key,label])=>({label,action:'picture-'+key,task:()=>{
     check();entry.window.webContents.send('log-sticker-image-command',index,version,key);
    }}))
   );
  }
  if(type==='圖片'&&imageOcrItem&&process.platform==='win32'){
   const ocr=imageOcrItem(entry.window,async()=>{
    if(entry.collapsed||JSON.stringify(attachmentAt(read([entry.id]).get(entry.id)))!==selection)throw Error('附件清單已更新，請重新選取');
    return openLink(entry,index,version,'preview',location);
   });
   actions.push({label:ocr.label,enabled:ocr.enabled,action:'attachment-ocr',task:ocr.click});
  }
  if(actions.length)showMenu(entry,anchor,actions);
 }
 async function previewImage(filepath,type){
  if(type!=='file')throw Error('只支援預覽圖片檔案');
  return readSelectedPreview(filepath,{imageOnly:true});
 }
 async function previewFavorite(id,expectedPath){
  return network.withIntranetPaths([expectedPath],()=>{
   const item=favorites.get(id,true);
   if(item.path!==expectedPath)throw Error('收藏位置已變更');
   return previewImage(item.path,item.type);
  });
 }
 async function openLocation(entry,action='open',expectedPath){
  const pin=filePinByKey(tools().get().fileStickerPins||[],entry.id);
  if(!pin)throw Error('便條已取消釘選');
  if(!['favorite','tracking'].includes(pin.kind))throw Error('便條沒有單一檔案位置');
  if(pin.kind==='favorite')return action==='preview'?previewFavorite(pin.id,expectedPath):openFavorite(pin.id,action);
  if(action==='preview'&&pin.path!==expectedPath)throw Error('追蹤位置已變更');
  return network.withIntranetPaths([pin.path],async()=>{
   const current=inspectPath(pin.path);
   if(current.type!==pin.type||!sameIdentity(current.identity,pin.identity))throw Error('追蹤位置已變更，請回 Everything 重新釘選');
   if(action==='open'&&pin.type==='folder')assertOpenableLocation(pin.path);
   return openPathAction(pin.path,pin.type,action);
  });
 }
 async function openPathAction(filepath,type,action){
  if(action==='preview')return previewImage(filepath,type);
  if(action==='show'){shell.showItemInFolder(filepath);return;}
  if(type==='file')assertOpenableLocation(filepath);
  const error=await shell.openPath(filepath);
  if(error)throw Error(error);
 }
 async function openAttachment(entry,link,action){
  if(link.kind==='item')return openLocation(entry,action,link.path);
  if(link.kind==='tag-favorite'){
   if(favorites.get(link.id).path!==link.path)throw Error('收藏位置已變更');
   return action==='preview'?previewFavorite(link.id,link.path):openFavorite(link.id,action);
  }
  if(link.kind==='tag-tracking'){
   const service=tracking(),indices=[link.index],selection=service.entries(link.id,link.token,indices);
   if(selection.paths[0]!==link.path)throw Error('追蹤結果已更新，請重新選取');
   return network.withIntranetPaths(selection.paths,()=>{
    const row=service.selection(link.id,link.token,indices).rows[0];
    return openPathAction(row.path,row.type,action);
   });
  }
  if(link.kind==='draft-file'){
   const draft=notes().draft(entry.id.slice('draft:'.length)),item=draft.attachments[link.index];
   if(draft.version!==link.version||item?.path!==link.path)throw Error('草稿附件已變更，請重新選取');
   return network.withIntranetPaths([item.path],()=>{
    const current=inspectLocation(item.path);
    if(current.type!==item.type)throw Error('附件位置類型已變更');
    return openPathAction(item.path,item.type,action);
   });
  }
  return openRecordAttachment(link.id,link,link.version,action);
 }
 async function openRecordAttachment(id,link,version,action){
  const {doc,record}=recordFor(id);
  const current=record.fileLinks[link.index],favorite=current?.favoriteId&&favorites.read().items.find(row=>row.id===current.favoriteId);
  if(record.version!==version||link.path!==(favorite?.path||current?.path))throw Error('連結位置已更新，請重新選取');
  if(action==='preview'){
   if(current?.type!=='file')throw Error('只支援預覽圖片檔案');
   return favorite?previewFavorite(favorite.id,link.path):previewImage(link.path,current.type);
  }
  return openRecordLink({document:doc,recordId:id,index:link.index,action,favorites,shell,clipboard});
 }
 async function openLink(entry,index,version,action='open',displayedLocation){
  if(!['preview','enlarge'].includes(action))return resolveLink(entry,index,version,action,displayedLocation);
  if(action==='enlarge'&&entry.appearance.imageOpen==='external'){
   const link=entry.detail.links[index];
   if(!link?.path||link.type==='folder'||!isPreviewImage(link.path))throw Error('只支援開啟圖片預覽');
   // Use the same Shell launch and topmost recovery as opening an attachment by name.
   return resolveLink(entry,index,version,'open',displayedLocation);
  }
  const image=await resolveLink(entry,index,version,'preview',displayedLocation);
  if(action==='preview')return image.data;
  const {window}=entry;
  if(manager.windows.get(entry.id)!==entry||window.isDestroyed()||manager.hidden||!window.isVisible())return;
  await showImage(image,window);
 }
 async function resolveLink(entry,index,version,action,displayedLocation){
  if(!Number.isSafeInteger(index)||index<0||!['open','show','preview'].includes(action))throw Error('位置無效');
  const link=entry.detail.links[index];
  const ref=link&&linkRef(link);
  if(ref){
   if(version!==ref||displayedLocation!==link.location)throw Error('附件清單已更新，請重新選取');
   return openAttachment(entry,link,action);
  }
  if(entry.detail.kind!=='record')throw Error('位置無效');
  const {record}=recordFor(entry.id);
  if(!link||version!==entry.detail.version||version!==record.version)throw Error('紀錄已更新，請重新選取連結');
  if(link.kind==='file'){
   if(displayedLocation!==undefined&&displayedLocation!==link.location)throw Error('連結位置已更新，請重新選取');
   return openRecordAttachment(entry.id,link,version,action);
  }
  if(action!=='open')throw Error('網址沒有檔案位置');
  return shell.openExternal(link.url);
 }

 handle('desktop-stickers-get',()=>({preferences:config(),tables:model.tableOptions(document()),counts:counts()}));
 handle('desktop-stickers-control',(_,action)=>control(action));
 handle('desktop-stickers-pin',async(_,source,input)=>{
  if(input?.kind==='tag'){
   if(source!==(input.scope==='tracking'?'tracking':'favorites'))throw Error('便條標籤來源不符');
   return pinTag(input.scope,input.tag);
  }
  sourceEnabled(source);
  if(source==='workspace'||source==='favorites'&&input?.kind==='record'){
   const id=M.id(input?.id);
   changeRecord(document(),id,true);
   return counts();
  }
  if(source==='favorites')return pinFavorite(input?.id);
  const service=tracking(),{id,token,index}=input||{},indices=[index];
  const selection=service.entries(id,token,indices);
  return network.withIntranetPaths(selection.paths,()=>{
   sourceEnabled(source);
   const row=service.selection(id,token,indices).rows[0],query=service.query(id);
   const existing=(tools().get().fileStickerPins||[]).find(pin=>pin.kind==='tracking'&&pin.path===row.path&&sameIdentity(pin.identity,row.identity));
   return pinFile(existing||{kind:'tracking',id:crypto.randomUUID(),path:row.path,identity:row.identity,type:row.type,queryId:id,queryName:query.name});
  });
 });

 for(const [action,task] of [
  ['get',entry=>manager.payload(entry)],
  ['menu',showHeaderMenu],
  ['attachment-menu',showAttachmentMenu],
  ['draft-read',readDraftBody],
  ['draft-link',draftLink],
  ['draft-display',setDisplay],
  ['draft-path',draftPath],
  ['ready',entry=>{manager.contentReady(entry);closeGuard.editorReady(entry);}],
  ['draft-save',saveDraftBody],
  ['draft-copy',(entry,version,body,detail)=>{
   const store=notes(),source=store.draft(editableDraft(entry));
   if(!Number.isSafeInteger(version)||version>=source.version||typeof body!=='string')throw Error('草稿版本無效，請重新檢查');
   const saved=detail?copyContent(source,body,detail):store.copyDraftText(source.title,body,preferences().draftBodyLimit??100000);
   onDraftCopy?.(saved.id);
   return readDraftBody(entry);
  }],
  ['draft-attach',(entry,version,paths,point)=>addDraftAttachment(entry,version,paths,attachDraft,point)],
  ['draft-paste',(entry,version,bytes,point)=>addDraftAttachment(entry,version,bytes,pasteDraft,point)],
  ['toggle',(entry,point)=>manager.toggle(entry,point)],
  ['drag',(entry,...args)=>manager.drag(entry,...args)],
  ['close-ready',(entry,token,ready)=>closeGuard.reply(entry,token,ready)],
  ['close',entry=>{
   if(closeGuard.pending)throw Error('正在確認便條儲存狀態，請稍候。');
   return remove(entry.id);
  }],
  ['visit',openTitle],
  ['open-item',entry=>openLocation(entry)],
  ['locate',entry=>openLocation(entry,'show')],
  ['open-link',openLink]
 ])ipcMain.handle('log-sticker-'+action,(event,...args)=>invokeOwned(action,()=>{
  const entry=manager.owner(event);
  if(!entry)throw Error('不受信任的便條操作來源');
  return task(entry,...args);
 }));

 return {manager,closeGuard,changeRecord,changeDraft,draftPins,draftChanged,trackingRefreshed,control,counts,pinTag,pinFavorite};
}

module.exports={register};
