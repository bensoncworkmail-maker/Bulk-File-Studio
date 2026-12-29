'use strict';
(() => {
 const $=id=>document.getElementById(id),M=window.notesModel,T=window.notesTableState,api=window.workspaceAPI;
 const el=(tag,text,className)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(className)node.className=className;return node;};
 const button=(text,handler,kind='btn btn-ghost')=>{const node=el('button',text,kind);node.type='button';node.addEventListener('click',handler);return node;};
 let state={revision:0,document:{sheets:[],records:[]}},favorites=[],sheetId=null,recordId=null,page=0,trash=false,busy=false,loaded=false,callbacks;
 let longTextObserver,longTextSaveTimer;
 const longTextSizes=new Map();
 let sheetDraft,editingRecord,fieldGetters=[],selectedFavorites=new Set(),unlinkedPaths=[],directLinks=[],favoritePicker,confirmAction,transferKind,transferImportKind='general',transferToken=null,transferData=null,transferPage=0,importChosen=false,transferRequest=0;
 let focusedRecordId=null,recordRows=new Map(),selectedFavoriteTags=new Set(),pendingFavoriteTags=[],favoriteTagPicker=null,linkMode='paths',refreshPromise=null,searchReturn=null,formTab='basic',saveAndNew=false,cardChecks=[];
 let recordImages=null;
 const droppedRecordPaths=new Set();
 // The outgoing page stays usable until the requested surface is ready.
 let transition=null;
 function dismissTransition(cancel=false){
  if(!transition)return;
  const {serial,stop,banner,failed}=transition;
  transition=null;stop();banner.remove();
  if(cancel&&!failed)api.cancelDraftTransition(serial).catch(e=>status(e.message));
 }
 api.onDraftTransition?.(({name,serial,done,failed})=>{
  if(done){
   if(transition?.serial!==serial)return;
   if(!failed){dismissTransition();return;}
   const current=transition;
   current.stop();current.failed=true;
   current.banner.setAttribute('role','alert');
   current.banner.replaceChildren(el('span',current.name+'暫時無法開啟'),button('重試',()=>{
    if(current!==transition||navigationBlocked())return;
    dismissTransition();
    run(()=>current.name==='標籤管理'?api.tagsPage():api.draftPage());
   }),button('關閉',()=>dismissTransition()));
   document.body.append(current.banner);
   return;
  }
  dismissTransition();
  const banner=el('div',undefined,'studio-transition');
  banner.setAttribute('role','status');
  banner.append(el('span','正在開啟'+name+'…'),button('取消',()=>dismissTransition(true)));
  const stop=window.draftLoading.begin(document,name,()=>document.body.append(banner));
  transition={serial,name,banner,stop};
 });
 document.addEventListener?.('keydown',e=>{
  if(transition&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();dismissTransition(true);}
 },true);
 document.addEventListener?.('click',e=>{
  if(transition&&e.target.closest?.('.studio-tab,#w-pins button,#w-menu button'))dismissTransition(true);
 },true);
 let shareState=null,previewTransfer,scopeDirty=false,scopeChecks={publish:[],receive:[]},inspectedShare=null;
 const shareView=window.shareViewModel;
 let searchUsesDefault=true;
 let columnSort=null,cardAnchor=null,masterListReturn=null,sidebarSheetButtons=new Map(),sidebarCategory='';
 let tools={views:[],templates:[],pins:[]},organizeChecks=[],organizeRevision=0,organizeDocument=null,gridCells=[],gridEditing=false,activeGridEditor=null,tabularContext=null,tabularSource=[],tabularMap=[],tabularSheets=[],tabularToken=null,tabularRequest=0;
 const W=window.workspace206,modern=()=>W?.active()===true;
 const prefs=()=>({...window.studioSettingsModel.DEFAULTS,...(window.settingsUI?.get()||{})}),pageSize=()=>prefs().notesPageSize;
 let recordMap=new Map(),sheetMap=new Map(),areaId='all',masterId=null,editingArea=null,checkedRecords=new Map(),pageSelector=null,batchContext=null;
 const searchScope=()=>{const scope=$('notes-search-scope').value||'sheet';return scope==='sheet'&&$('notes-global-search').checked?(masterId?'master':'area'):scope;};
 const masterSheet=()=>M.masterTableTree(doc()).find(branch=>branch.master.id===sheetId||branch.children.some(child=>child.id===sheetId))?.master||sheetMap.get(area()?.masterSheetId),needsParent=()=>Boolean(masterSheet()&&currentSheet()&&M.parentField(doc(),currentSheet())&&!masterId&&searchScope()==='sheet');
 const isDetail=()=>Boolean(currentSheet()&&M.parentField(doc(),currentSheet())),viewGroup=()=>T.viewGroup(searchScope(),isDetail()),viewKey=()=>T.viewKey(viewGroup());
 function viewSheet(){
  const sheet=currentSheet();
  return searchScope()==='sheet'&&!trash&&sheet&&!sheet.deletedAt?sheet.id:null;
 }
 function viewMode(){const settings=prefs(),id=viewSheet();return (id&&settings.notesTableViews[id])||settings[viewKey()];}
 function viewModePatch(mode){
  const id=viewSheet();
  return id?{notesTableViews:{...prefs().notesTableViews,[id]:mode}}:{[viewKey()]:mode};
 }
 const statusState=()=>T.selection(currentSheet(),prefs().notesStatusFilters?.[sheetId]);
 function setViewMode(mode){if(!T.modes.includes(mode)||gridEditing)return;window.settingsUI.update(viewModePatch(mode));}
 function statusPatch(config){return {notesStatusFilters:{...prefs().notesStatusFilters,[sheetId]:T.normalizeFilter(config)}};}
 function renderStatusControls(){
  const state=statusState(),inSheet=searchScope()==='sheet'&&!trash&&Boolean(currentSheet()),fieldSelect=$('notes-status-field');fieldSelect.replaceChildren();
  for(const item of [{id:'auto',label:'自動偵測狀態／已完成'},{id:'none',label:'不顯示狀態篩選'},...T.eligible(currentSheet())]){const option=el('option',item.label);option.value=item.id;fieldSelect.append(option);}
  if(!['auto','none'].includes(state.config.fieldId)&&!T.eligible(currentSheet()).some(field=>field.id===state.config.fieldId)){const option=el('option','已移除的狀態欄位');option.value=state.config.fieldId;fieldSelect.append(option);}
  fieldSelect.value=state.config.fieldId;fieldSelect.disabled=!inSheet;const visible=inSheet&&Boolean(state.field);$('notes-status-filter-wrap').hidden=!visible;$('notes-panel-controls').dataset.status=String(visible);
  const select=$('notes-status-filter');select.replaceChildren();$('notes-status-filter-wrap').dataset.active=String(Boolean(visible&&state.value));$('notes-status-clear').hidden=!visible||!state.value;$('notes-status-clear').disabled=busy||gridEditing;select.disabled=busy||gridEditing;if(!visible)return;$('notes-status-filter-label').textContent=state.field.label;
  for(const item of [{value:'',label:'全部'},...state.options]){const option=el('option',item.label);option.value=item.value;select.append(option);}select.value=state.value;select.setAttribute('aria-label','依'+state.field.label+'篩選');$('notes-status-filter-wrap').title=state.field.label+'：'+(state.options.find(option=>option.value===state.value)?.label||'全部');$('notes-status-clear').title='清除'+state.field.label+'篩選，顯示全部';
 }
 function clearChecks(){checkedRecords.clear();cardAnchor=null;}
 function recordClick(record,event={},open=chooseRecord){
  const modified=event.ctrlKey||event.metaKey||event.shiftKey;
  if(busy||gridEditing||event.detail>1||event.button>0||!modified&&window.getSelection?.()?.toString())return;
  if(open&&!modified&&checkedRecords.size<=1){
   open(record.id);
   if(focusedRecordId===record.id)cardAnchor=record.id;
  }else pickRecord(record,event);
 }
 function showRecordOverview(id){
  const record=recordMap.get(id);
  if(!record||!live(record))return;
  focusedRecordId=recordId=id;renderCurrent();renderDetail();
 }
 function openGridOverview(id){
  clearChecks();
  focusedRecordId=id;
  renderSelection();
  if(recordId!==id)showRecordOverview(id);
 }
 function recordCheckbox(record){
  const check=el('input');check.type='checkbox';check.checked=checkedRecords.has(record.id);
  check.setAttribute('aria-label','選取 '+record.title);check.disabled=busy||gridEditing;
  let shiftKey=false;
  check.addEventListener('click',event=>{event.stopPropagation();shiftKey=event.shiftKey;});
  check.addEventListener('dblclick',event=>event.stopPropagation());
  check.addEventListener('change',()=>{if(busy||gridEditing)check.checked=checkedRecords.has(record.id);else pickRecord(record,{shiftKey},check.checked);shiftKey=false;});
  return check;
 }
 function bindRecordKeys(row,record,open=chooseRecord){
  window.tableSelection?.guard(row);
  row.tabIndex=0;
  row.addEventListener('keydown',event=>{
   if(event.target!==row||gridEditing||busy)return;
   if(modern()&&row.classList.contains('notes-card')&&event.key.startsWith('Arrow')&&!event.ctrlKey&&!event.metaKey&&!event.altKey){
    const cards=Array.from(row.parentElement.children);
    const next=T.cardNeighbor(cards.map(card=>card.getBoundingClientRect()),cards.indexOf(row),event.key);
    event.preventDefault();
    if(next>=0){cards[next].focus({preventScroll:true});cards[next].scrollIntoView({block:'nearest'});}
   }
   else if(modern()&&event.key==='F2'){event.preventDefault();editRecord(record,record.sheetId);}
   else if(event.key==='Enter'){
    event.preventDefault();open(record.id);
    if(modern()&&!row.isConnected&&masterId===record.id){
     ($('notes-table').querySelector('.notes-card')||$('notes-master-back')).focus({preventScroll:true});
    }
   }
   else if(event.key===' '){event.preventDefault();pickRecord(record,event,!checkedRecords.has(record.id));}
  });
 }
 function renderCurrent(){
  const current=recordMap.get(focusedRecordId),valid=current&&live(current);
  $('notes-current-record').textContent=valid?'目前：'+current.title:'未選取';
  $('notes-current-record').title=valid?current.title:'目前紀錄與批次勾選分開標示';
  $('notes-record-reminder').disabled=!valid;
  $('notes-inspect-current').disabled=!valid;
  $('notes-inspect-current').hidden=!valid||recordId===focusedRecordId;
  // Batch changes must not move the inspector or its current-record marker.
  const inspected=recordRows.has(recordId)?recordId:focusedRecordId;
  for(const [id,{row,chip,check}] of recordRows){
   const marked=checkedRecords.has(id);
   row.classList.toggle('notes-current',id===inspected);
   row.classList.toggle('notes-marked',marked);
   row.setAttribute('aria-selected',String(marked));
   row.setAttribute('aria-current',String(id===inspected));
   chip.hidden=id!==inspected;
   if(check){check.checked=marked;check.disabled=busy||gridEditing;}
  }
 }
 function clearSearch(){activeView=null;searchUsesDefault=true;$('notes-nav-search').value='';focusedRecordId=null;$('notes-search-scope').value='sheet';$('notes-search').value='';$('notes-tag-filter').value='';$('notes-due').value='all';$('notes-date-field').value='';$('notes-updated-from').value='';$('notes-updated-to').value='';$('notes-global-search').checked=false;page=0;clearChecks();}
 const detailViews=new Map();
 function rememberDetail(){
  if(!modern()||!masterId||!isDetail()||searchScope()!=='sheet'||trash)return;
  const key=masterId+'/'+sheetId;
  detailViews.delete(key);
  detailViews.set(key,{state:viewState(),page,top:$('notes-table').scrollTop});
  if(detailViews.size>100)detailViews.delete(detailViews.keys().next().value);
 }
 function resumeDetail(){
  if(!modern()||!masterId||!isDetail())return false;
  const cfg=W.config();
  if(cfg.last?.[masterId]!==sheetId)window.settingsUI.update({notesWorkspace:{...cfg,last:{...cfg.last,[masterId]:sheetId}}});
  const saved=detailViews.get(masterId+'/'+sheetId);
  if(!saved)return false;
  applyView({name:currentSheet().name,state:saved.state},{restoreMode:false});
  page=saved.page;renderTable();$('notes-table').scrollTop=saved.top;return true;
 }
 function returnToMaster(){const priorId=masterId;rememberDetail();focusedRecordId=null;const prior=masterListReturn,root=masterSheet()?.id;masterListReturn=null;masterId=null;recordId=null;sheetId=root||sheetId;trash=false;if(prior&&prior.state.sheetId===root){applyView({name:'主檔清單',state:prior.state},{restoreMode:false});columnSort=prior.columnSort;page=prior.page;renderTable();$('notes-table').scrollTop=prior.scrollTop;$('notes-table').scrollLeft=prior.scrollLeft;if(modern())recordRows.get(priorId)?.row.focus({preventScroll:true});}else{clearSearch();render();}}
 const area=()=>doc().areas.find(value=>value.id===areaId),sheetsInArea=()=>doc().sheets.filter(sheet=>!sheet.deletedAt&&(areaId==='all'||(sheet.areaId||'ungrouped')===areaId));
 const doc=()=>state.document,currentSheet=()=>sheetMap.get(sheetId),live=record=>M.live(doc(),record),status=(message,error=false)=>{$('notes-status').textContent=message;$('notes-status').classList.toggle('error',error);};
 const openDialogs=()=>['workspace-favorite-tag-dialog','notes-sheet-review-dialog','notes-bulk-dialog','notes-table-dialog','notes-tools-dialog','notes-organize-dialog','notes-card-dialog','notes-card-footer-dialog','notes-sheet-dialog','notes-record-dialog','notes-favorites-dialog','notes-confirm-dialog','notes-transfer-dialog','notes-history-dialog','notes-area-dialog','notes-template-dialog','notes-share-dialog'].some(id=>$(id).open);
 function indexes(){recordMap=new Map(doc().records.map(record=>[record.id,record]));sheetMap=new Map(doc().sheets.map(sheet=>[sheet.id,sheet]));}
 function formOnly(type){return ['relation','multiselect'].includes(type)||M.structured.isType(type);}
 function relatedBadge(row,record){
  if(!modern())return;
  const sheet=sheetMap.get(record.sheetId);
  const icon=W.icon(/聯絡人|人員/.test(sheet?.name)?'people':/位置|文件|資料夾/.test(sheet?.name)?'folder':/紀錄|合約|參考/.test(sheet?.name)?'file':'branch');
  if(row.firstElementChild?.tagName==='svg')row.firstElementChild.replaceWith(icon);
  else row.prepend(icon);
  const field=sheet?.fields.find(f=>f.type==='select'&&['狀態','類別'].includes(f.label)&&record.values[f.id]);
  if(!field)return;
  const holder=el('span',undefined,'w-related-status');
  paintChoices(holder,field,record.values[field.id]);row.append(holder);
  return field;
 }
 function paintChoices(target,field,value,showUncolored=false){
  const choice=modern()&&['select','multiselect'].includes(field.type);
  if((!choice&&!field.optionColors&&!showUncolored)||!value?.length)return;
  const values=Array.isArray(value)?value:[value];
  target.replaceChildren(...values.map(option=>{
   const chip=el('span',option,'notes-choice-chip');
   const color=Object.hasOwn(field.optionColors||{},option)?field.optionColors[option]:null;
   if(choice){
    const tone=T.choiceTone(option,W.config().tones,field.optionColors);
    chip.dataset.tone=color?'custom':tone;
    if(color)chip.style.setProperty('--w-tone',color);
   }
   if(color)chip.style.setProperty('--notes-choice-color',color);
   return chip;
  }));
 }
 function display(field,value){if(field.type==='relation')return (value||[]).map(id=>{const record=recordMap.get(id);return record?(live(record)?record.title:record.title+'（已刪除）'):'（未提供）';}).join('、');return M.cell(doc(),field,value);}
 async function run(task,message){if(busy)return;busy=true;status('處理中…');try{const result=await task();if(result?.document){state=result;indexes();loaded=true;render();}if(message)status(typeof message==='function'?message(result):message);return result;}catch(error){if(String(error.message)==='分享作業已取消'){status('分享作業已取消');return;}status(String(error.message||error),true);callbacks.showFailure('資料工作區操作未完成',error);}finally{busy=false;if(loaded)renderSelection();if($('notes-status').textContent==='處理中…')status('操作完成。');if(loaded&&!openDialogs()&&!gridEditing)navigate();}}
 async function refresh(){if(busy)return refreshPromise;refreshPromise=run(async()=>{const [next,files,extra]=await Promise.all([api.get(),api.favorites(),api.tools?api.tools().catch(error=>{callbacks.showFailure('工作區工具設定無法讀取',error);return tools;}):Promise.resolve(tools)]);favorites=files.items;tools=extra;return next;},'本機資料已讀取');try{return await refreshPromise;}finally{refreshPromise=null;}}
 function chooseRecord(id){
  if(navigationBlocked())return;
  const record=recordMap.get(id);if(!record||!live(record))return;const globalResult=['all','masters','details'].includes(searchScope());if(globalResult)searchReturn=viewState();focusedRecordId=id;const owner=doc().areas.find(area=>area.masterSheetId===record.sheetId);clearChecks();trash=false;
  if(owner){if(!masterId&&currentSheet()?.id===record.sheetId&&searchScope()==='sheet')masterListReturn={state:viewState(),page,scrollTop:$('notes-table').scrollTop||0,scrollLeft:$('notes-table').scrollLeft||0,columnSort};const details=M.detailSheets(doc(),owner.id),firstDetail=(modern()&&details.find(s=>s.id===W.config().last?.[id]))||details[0];areaId=owner.id;masterId=record.id;sheetId=firstDetail?.id||record.sheetId;recordId=firstDetail?null:record.id;clearSearch();focusedRecordId=recordId;}
  else{if(globalResult)clearSearch();focusedRecordId=id;recordId=id;sheetId=record.sheetId;const sheet=sheetMap.get(sheetId);if(globalResult){areaId=sheet.areaId||'ungrouped';masterId=null;}if(areaId!=='all'&&(sheet.areaId||'ungrouped')!==areaId){areaId=sheet.areaId||'ungrouped';masterId=null;}const parent=M.parentField(doc(),sheet),parents=parent?record.values[parent.id]||[]:[];if(sheet.areaId&&parent&&parents.length===1&&recordMap.has(parents[0])&&live(recordMap.get(parents[0]))){areaId=sheet.areaId;masterId=parents[0];}}
  if(!owner||!resumeDetail())render();
 }
 function chooseSheet(id){if(navigationBlocked())return;rememberDetail();const sheet=sheetMap.get(id),owner=doc().areas.find(area=>area.id===sheet?.areaId);if(owner){if(areaId!==owner.id)masterId=null;areaId=owner.id;if(owner.masterSheetId===id)masterId=null;}else{areaId=sheet.areaId||'ungrouped';masterId=null;}sheetId=id;recordId=null;trash=false;clearSearch();if(!resumeDetail())render();}
 function list(){
  const scope=searchScope();if(needsParent()&&scope==='sheet')return [];let results=M.sortRecords(doc(),M.filterDue(doc(),M.searchRecords(doc(),{query:$('notes-search').value,scope,sheetId,areaId,masterId,tag:$('notes-tag-filter').value,searchFields:prefs().notesSearchFields,searchNotes:prefs().notesSearchNotes,searchTags:prefs().notesSearchTags,searchPaths:prefs().notesSearchPaths,searchParent:prefs().notesSearchParent,caseSensitive:prefs().notesSearchCase,match:prefs().notesSearchMatch}),$('notes-date-field').value,$('notes-due').value),activeSort().key,activeSort().direction);
  const from=$('notes-updated-from').value,to=$('notes-updated-to').value;
  if(from||to)results=results.filter(record=>{
   const date=record.updatedAt.slice(0,10);
   return (!from||date>=from)&&(!to||date<=to);
  });
  return scope==='sheet'?T.filter(results,currentSheet(),prefs().notesStatusFilters?.[sheetId]):results;
 }
 function activeSort(){
  if(columnSort&&columnSort.sheetId===sheetId&&columnSort.scope===searchScope())return columnSort;
  const value=$('notes-sort').value;
  return {key:['title','reverse'].includes(value)?'title':'updatedAt',direction:['title','oldest'].includes(value)?'asc':'desc'};
 }
 function sortHeader(label,key){const head=el('th'),sort=activeSort(),current=sort.key===key,control=button(label+(current?(modern()?(sort.direction==='asc'?' ↑':' ↓'):(sort.direction==='asc'?' ▲':' ▼')):' ↕'),()=>{if(gridEditing){status('請先按 Enter 儲存或 Esc 取消儲存格，再排序。');return;}columnSort={key,direction:current&&sort.direction==='asc'?'desc':'asc',sheetId,scope:searchScope()};page=0;renderTable();},'notes-sort-heading');head.setAttribute('aria-sort',current?(sort.direction==='asc'?'ascending':'descending'):'none');control.title='按此排序，再按一次反向排序';head.append(control);return head;}
 function pickRecord(record,event={},checked){
  if(busy||gridEditing)return;
  const rows=list(),ids=event.shiftKey?rows.map(item=>item.id):[],from=ids.indexOf(cardAnchor),to=ids.indexOf(record.id);
  const modified=event.ctrlKey||event.metaKey;
  if(event.shiftKey&&from>=0&&to>=0){
   for(const item of rows.slice(Math.min(from,to),Math.max(from,to)+1))checkedRecords.set(item.id,item.version);
  }else{
   if(checked===undefined&&!modified)checkedRecords.clear();
   if(checked??(!modified||!checkedRecords.has(record.id)))checkedRecords.set(record.id,record.version);
   else checkedRecords.delete(record.id);
   cardAnchor=record.id;
  }
  if(!recordId&&checked===undefined)focusedRecordId=record.id;
  renderSelection(rows);
 }
 function ensureCurrentSheet(){
  const available=sheetsInArea();if(available.some(sheet=>sheet.id===sheetId))return;
  const root=M.masterTableTree(doc()).find(branch=>available.some(sheet=>sheet.id===branch.master.id))?.master;
  const candidate=root||available.find(sheet=>!M.parentField(doc(),sheet))||available[0];sheetId=candidate?.id||null;recordId=null;masterId=null;
  if(candidate&&areaId==='all')areaId=candidate.areaId||'ungrouped';
 }
 function render(){
  indexes();for(const [id,version] of checkedRecords)if(!recordMap.has(id)||!live(recordMap.get(id))||recordMap.get(id).version!==version)checkedRecords.delete(id);if(areaId!=='all'&&areaId!=='ungrouped'&&!area()){areaId='all';masterId=null;}ensureCurrentSheet();if(masterId&&(!recordMap.has(masterId)||!live(recordMap.get(masterId))||recordMap.get(masterId).sheetId!==area()?.masterSheetId))masterId=null;$('notes-scope-master').disabled=!masterId;if(!masterId&&$('notes-search-scope').value==='master'){$('notes-search-scope').value='area';$('notes-global-search').checked=true;}renderArea();
  $('notes-panel-view').setAttribute('aria-pressed',String(prefs().notesPanelView==='cards'));$('notes-card-config').disabled=!doc().sheets.some(sheet=>!sheet.deletedAt);renderSidebar();
  $('notes-card-select-hint').hidden=trash||viewMode()!=='cards';$('notes-grid-paste-label').hidden=viewMode()!=='grid';$('notes-tabular-open').disabled=!currentSheet()||trash||searchScope()!=='sheet'||needsParent();$('notes-back-search').hidden=!searchReturn;$('notes-layout').dataset.scope=searchScope();$('notes-sheet-title').textContent=trash?'回收筒':searchScope()==='details'?'明細搜尋':searchScope()==='masters'?'主檔搜尋':searchScope()==='all'?'全域搜尋':currentSheet()?.name||'建立你的資料工作區';
  const bookmark=$('notes-bookmark-sheet'),sheet=currentSheet();
  bookmark.hidden=!api.batchBookmarks||!sheet||Boolean(sheet.deletedAt)||trash||searchScope()!=='sheet';
  if(!bookmark.hidden)renderBookmark(bookmark,'sheet',sheet.id,'目前表格');
  for(const id of ['notes-edit-sheet','notes-delete-sheet','notes-new-record'])$(id).disabled=!currentSheet()||trash;
  $('notes-new-record').disabled=['all','masters','details'].includes(searchScope())||!currentSheet()||trash||Boolean(M.parentField(doc(),currentSheet())&&!masterId);$('notes-new-record').textContent=currentSheet()&&M.parentField(doc(),currentSheet())?(modern()?'＋ 新增'+currentSheet().name:'＋ 新增明細'):'＋ 新增紀錄';$('notes-add-detail-sheet').disabled=!masterSheet()||Boolean(masterSheet()?.deletedAt);
  const blocked=needsParent();$('notes-layout').dataset.blocked=String(blocked);$('notes-filters').hidden=blocked;$('notes-quickbar').hidden=blocked||!prefs().notesShowQuickBar;$('notes-share-quick').hidden=!prefs().notesShareQuickActions;$('notes-pagination').hidden=blocked;$('notes-edit-sheet').hidden=blocked;$('notes-delete-sheet').hidden=blocked;
  $('notes-trash-view').setAttribute('aria-pressed',String(trash));$('notes-trash-view').textContent=trash?'返回資料':'回收筒';$('notes-trash-view').title='查看或還原已回收的工作區表格與紀錄，沒有獨立的標籤回收筒';
  const selectedTag=$('notes-tag-filter').value;$('notes-tag-filter').replaceChildren();const all=el('option','全部標籤');all.value='';$('notes-tag-filter').append(all);for(const tag of [...new Set(doc().records.filter(live).flatMap(record=>record.tags))].sort()){const option=el('option',tag);option.value=tag;$('notes-tag-filter').append(option);}$('notes-tag-filter').value=selectedTag;
  if(!$('notes-tag-filter').value)$('notes-tag-filter').value='';
  $('notes-context').textContent=['all','masters','details'].includes(searchScope())?(searchScope()==='details'?'所有明細表':searchScope()==='masters'?'所有主表':'所有主表與明細'):(masterSheet()?.name||'選取主表')+(masterId?' ／ '+recordMap.get(masterId).title:'');W?.refresh();renderToolControls();renderMasterContext();renderTable();renderDetail();renderCurrentShare();
 }
 function navigationBlocked(){if(!busy&&!gridEditing&&!openDialogs())return false;status('請先儲存或取消目前編輯，再切換資料。',true);return true;}
 function selectArea(id){if(navigationBlocked()){$('notes-area-select').value=areaId;return;}clearSearch();sidebarCategory='';areaId=id;masterId=null;sheetId=null;recordId=null;page=0;trash=false;$('notes-nav-search').value='';render();}
 function sidebarSheetButton(sheet,{hidden=false,context='',active=sheet.id===sheetId&&!trash}={}){
  const node=button('',()=>{if(navigationBlocked())return;$('notes-nav-search').value='';chooseSheet(sheet.id);sidebarSheetButtons.get(sheet.id)?.focus();},'notes-sheet-button'+(active?' active':''));
  node.id='notes-nav-sheet-'+sheet.id;node.hidden=hidden;node.dataset.role=sheet.role;node.setAttribute('aria-pressed',String(active));
  const label=modern()?sheet.name:sheet.role==='master'?(sheet.name.endsWith('清單')?sheet.name:sheet.name+'清單'):sheet.name;
  node.append(el('span',(sheet.role==='master'?'▣ ':sheet.role==='detail'?'↳ ':'▤ ')+label),el('span',prefs().notesShowCounts?String(sheet.count):'','count-pill'));node.children[1].hidden=!prefs().notesShowCounts;
  if(active)node.setAttribute('aria-current','page');
  if(modern()){
   node.firstChild.textContent=label;
   node.prepend(W.icon(/客戶/.test(label)?'people':/專案/.test(label)?'box':/備忘錄/.test(label)?'file':/Document/.test(label)?'folder':'stack'));
  }
  if(context)node.append(el('small',context,'notes-flat-context'));
  else if(prefs().notesPanelView==='cards')node.append(el('small',(sheet.role==='master'?'主檔清單':sheet.role==='detail'?'明細表':'其他表格')+' · '+sheet.fields+' 欄位','notes-panel-summary'));
  node.title=(context?context+' ／ ':'')+label+(prefs().notesShowCounts?' · '+sheet.count+' 筆':'')+' · 右鍵：表格選單';
  node.setAttribute('aria-label',node.title);node.addEventListener('contextmenu',event=>openContext(event,'sheet',sheet.id));node.addEventListener('keydown',event=>{if(event.key==='ContextMenu'||event.shiftKey&&event.key==='F10')openContext(event,'sheet',sheet.id);});sidebarSheetButtons.set(sheet.id,node);return node;
 }
 function sidebarMasterResults(sidebar,group){
  if(!group.masters.length)return;
  sidebar.append(el('p','符合的主紀錄（'+group.masterTotal+'）','notes-sheet-role'));
  for(const master of group.masters){const node=button(master.title,()=>{if(navigationBlocked())return;$('notes-nav-search').value='';chooseRecord(master.id);$('notes-master-heading').tabIndex=-1;$('notes-master-heading').focus();},'notes-nav-master-result');node.id='notes-nav-master-'+master.id;node.setAttribute('aria-pressed',String(master.id===masterId));node.title='開啟主紀錄及其明細';sidebar.append(node);}
  if(group.masterTotal>group.masters.length)sidebar.append(el('small','顯示前 30 筆，請縮小搜尋範圍。','notes-hint'));
 }
 function renderFlatSidebar(sidebar,groups,query){
  let count=0;
  for(const group of groups){const root=sheetMap.get(group.masterSheetId);if(!root||root.deletedAt)continue;
   const sheet=group.sheets.find(sheet=>sheet.id===root.id)||{id:root.id,name:root.name,role:'master',fields:root.fields.length,count:doc().records.filter(record=>record.sheetId===root.id&&live(record)).length};
   sidebar.append(sidebarSheetButton(sheet,{context:group.title,active:(currentSheet()?.areaId||'ungrouped')===group.id&&!trash}));sidebarMasterResults(sidebar,group);count++;
  }
  if(!count){sidebar.append(el('p',query?'找不到符合的主表或主紀錄。':'目前群組尚未設定主表。','notes-hint'),button('顯示完整群組與表格',()=>{if(navigationBlocked())return;window.settingsUI.update({notesSidebarMode:'groups'});}));}
 }
 function sidebarGroupOpen(group,query=''){
  if(areaId!=='all'&&!sidebarCategory||query)return true;
  if(prefs().notesCollapsedGroups.includes(group.id))return false;
  return prefs().notesSidebarMode!=='masters'||!group.sheets.some(sheet=>sheet.role==='master')||(currentSheet()?.areaId||'ungrouped')===group.id||prefs().notesExpandedGroups.includes(group.id);
 }
 function renderSidebar(){
  const sidebar=$('notes-sheets'),query=$('notes-nav-search').value.slice(0,120).trim().toLocaleLowerCase(),branches=M.masterTableTree(doc()),current=currentSheet();sidebar.replaceChildren();sidebarSheetButtons=new Map();$('notes-sidebar').dataset.compact='true';$('notes-nav-clear').hidden=!query;
  for(const branch of branches.filter(branch=>!query||branch.master.name.toLocaleLowerCase().includes(query))){const root=branch.master;sidebar.append(sidebarSheetButton({id:root.id,name:root.name,role:'master',fields:root.fields.length,count:doc().records.filter(record=>record.sheetId===root.id&&live(record)).length},{active:!trash&&(root.id===current?.id||branch.children.some(child=>child.id===current?.id))}));}
  if(!sidebarSheetButtons.size){const empty=el('div',undefined,'notes-nav-empty');empty.append(el('strong',query?'找不到主表':'尚無主表'),el('p',query?'試試其他表格名稱。':'建立主表，再加入相關明細表。','notes-hint'));if(!query)empty.append(button('＋ 主表',()=>editSheet(null)),button('從範本建立',requestTemplate),button('匯入資料包',()=>openTransfer('import')));sidebar.append(empty);}
 }
 function renderTable(){
  renderStatusControls();
  $('notes-view-tools').open=prefs().notesExpandFilters;
  const due=$('notes-due').value;
  const dateActive=Boolean(due&&due!=='all');
  const filters=[$('notes-search').value.trim(),$('notes-tag-filter').value,
   !$('notes-status-filter-wrap').hidden&&$('notes-status-filter').value,dateActive,
   $('notes-updated-from').value||$('notes-updated-to').value].filter(Boolean).length;
  const from=$('notes-updated-from').value,to=$('notes-updated-to').value;
  const invalidRange=Boolean(from&&to&&from>to);
  $('notes-date-warning').hidden=!invalidRange;
  $('notes-filter-done').disabled=invalidRange;
  $('notes-filter-trigger').title=invalidRange?'更新日期範圍無效，請修正日期':'標籤、狀態、到期條件及更新日期';
  const filterCount=filters-Number(modern()&&Boolean($('notes-search').value.trim()));
  $('notes-filter-count').textContent=filterCount?' ('+filterCount+')':'';
  $('notes-filter-trigger').setAttribute('aria-pressed',String(Boolean(filterCount)));
  $('notes-view-tools-summary').textContent=filters?'（'+filters+' 項篩選已啟用）':'';
  $('notes-clear-filters').hidden=!filters&&!$('notes-date-field').value&&searchScope()==='sheet';
  $('notes-page').classList.toggle('w-no-results',false);$('notes-page').classList.toggle('w-no-data',false);
  cardObserver?.disconnect();cardObserver=null;$('notes-layout-label').hidden=true;
  gridEditing=false;activeGridEditor=null;const area=$('notes-table');area.tabIndex=viewMode()==='grid'?0:-1;area.replaceChildren();area.dataset.view=viewMode();const sortOption=$('notes-sort-column'),sort=activeSort(),scoped=columnSort&&columnSort.sheetId===sheetId&&columnSort.scope===searchScope();sortOption.hidden=!scoped;if(scoped){sortOption.textContent=(modern()?'':'欄位：')+({title:modern()?'標題':'名稱',updatedAt:'修改日期',tags:'標籤',context:'群組／表格',masters:'所屬主檔',summary:'摘要'}[sort.key]||currentSheet()?.fields.find(field=>field.id===sort.key)?.label||'自訂')+(modern()?(sort.direction==='asc'?' ↑':' ↓'):(sort.direction==='asc'?' ▲':' ▼'));$('notes-sort').value='column';}else if($('notes-sort').value==='column')$('notes-sort').value='updated';$('notes-view-list').setAttribute('aria-pressed',String(viewMode()==='list'));$('notes-view-cards').setAttribute('aria-pressed',String(viewMode()==='cards'));$('notes-view-grid').setAttribute('aria-pressed',String(viewMode()==='grid'));if(modern())$('notes-sort').title='排序 · '+$('notes-sort').selectedOptions[0]?.textContent;recordRows=new Map();pageSelector=null;renderSelection();
  if(trash){
   focusedRecordId=null;
   renderCurrent();
   const recycle=el('div',undefined,'notes-trash-list');area.append(recycle);recycle.append(el('p','這裡保留已回收的工作區紀錄及其標籤，沒有獨立的標籤回收筒。收藏中刪除的標籤不會列在這裡。','notes-hint'));$('notes-copy-table').disabled=true;$('notes-export-excel').disabled=true;$('notes-selection-bar').hidden=true;const deletedSheets=doc().sheets.filter(sheet=>sheet.deletedAt),deletedRecords=doc().records.filter(record=>record.deletedAt||sheetMap.get(record.sheetId)?.deletedAt);
   $('notes-count').textContent=`${deletedSheets.length} 張表格 · ${deletedRecords.length} 筆紀錄`;$('notes-page-info').textContent='回收筒只還原資料，不影響實體檔案';$('notes-prev').disabled=$('notes-next').disabled=true;
   for(const sheet of deletedSheets){const row=el('div',undefined,'notes-file-row notes-trash-entry');row.append(el('span','表格：'+sheet.name),button('還原表格',()=>run(()=>api.trash('sheet',sheet.id,sheet.version,true),'已還原表格')));recycle.append(row);}
   for(const record of deletedRecords){const row=el('div',undefined,'notes-file-row notes-trash-entry'),restore=button('還原紀錄',()=>run(()=>api.trash('record',record.id,record.version,true),'已還原紀錄'));restore.disabled=Boolean(sheetMap.get(record.sheetId)?.deletedAt)||!record.deletedAt;const info=el('div',undefined,'notes-trash-info');info.append(el('strong',`${sheetMap.get(record.sheetId)?.name} · ${record.title}`));if(record.tags.length){const tags=el('div',undefined,'notes-trash-tags');for(const tag of record.tags)tags.append(el('span',tag,'notes-chip'));info.append(tags);}if(sheetMap.get(record.sheetId)?.deletedAt)info.append(el('small','請先還原所屬表格，再還原此紀錄。'));if(record.deletedAt)info.append(el('small','回收時間：'+new Date(record.deletedAt).toLocaleString()));row.append(info,restore);recycle.append(row);}
   if(!deletedSheets.length&&!deletedRecords.length)recycle.append(el('div','回收筒是空的','notes-empty'));renderPanelSummary([]);return;
  }
  const found=list();
  if(modern()&&!found.length)$('notes-page').classList.add('w-no-results');
  // Validate against the entire filtered scope, not only the visible page.
  if(focusedRecordId&&!found.some(row=>row.id===focusedRecordId)){
   if(recordId===focusedRecordId){recordId=null;renderDetail();}
   focusedRecordId=null;
  }
  $('notes-selection-bar').hidden=needsParent();renderSelection(found);$('notes-copy-table').disabled=!found.length;$('notes-export-excel').disabled=!found.length||searchScope()!=='sheet'||!currentSheet();const pages=Math.max(1,Math.ceil(found.length/pageSize()));page=Math.max(0,Math.min(page,pages-1));$('notes-count').textContent=modern()?`${found.length} 筆`:`${found.length} 筆紀錄`;$('notes-page-info').textContent=`${page+1} / ${pages}`;$('notes-prev').disabled=page===0;$('notes-next').disabled=page===pages-1;
  if(needsParent()){const card=el('div',undefined,'notes-parent-required');card.append(el('div','▣','notes-empty-icon'),el('h3','尚未選取'+masterSheet().name));if(prefs().notesShowContextHelp)card.append(el('p','「'+currentSheet().name+'」是個別'+masterSheet().name+'的明細，請先選取主紀錄，再查看或新增資料。'));const actions=el('div',undefined,'notes-tools');actions.append(button('前往'+masterSheet().name+'清單',returnToMaster,'btn btn-primary'),button('＋ 新增'+masterSheet().name,()=>editRecord(null,masterSheet().id),'btn btn-secondary'));card.append(actions);area.append(card);$('notes-count').textContent='等待選取主紀錄';renderCurrent();return;}
  if(viewMode()==='grid'&&searchScope()==='sheet'){renderGrid(found.slice(page*pageSize(),(page+1)*pageSize()));renderCurrent();return;}
  if(!found.length&&modern()&&currentSheet()&&viewMode()!=='grid'){
   const label=$('notes-layout-label');
   label.hidden=false;label.textContent=W.current().name;
   const empty=el('div',undefined,'notes-empty w-empty');
   const filtered=filters||$('notes-search').value||searchScope()!=='sheet';
   if(!filtered)$('notes-page').classList.add('w-no-data');
   empty.append(W.icon('folder'),el('h3',(filtered?'找不到符合條件的':'尚未建立任何')+currentSheet().name));
   if(filtered)empty.append(button('清除搜尋及篩選',()=>{clearSearch();page=0;render();},'btn btn-ghost'));
   else empty.append(button(isDetail()?'＋ 新增第一筆'+currentSheet().name:'＋ 新增第一筆紀錄',()=>editRecord(),'btn btn-primary'));
   area.append(empty);return;
  }
  if(!found.length){const empty=el('div',undefined,'notes-empty');empty.append(el('p',currentSheet()?'尚無符合條件的紀錄。新增一筆，或調整搜尋條件。':'自由建立表格，或使用客戶、聯絡人、合約及跟進紀錄範本。'));empty.append(button(currentSheet()?'＋ 新增紀錄':'建立客戶管理範本',()=>currentSheet()?editRecord():requestTemplate(),'btn btn-primary'));area.append(empty);return;}
  if(viewMode()==='cards'||(modern()&&viewMode()==='list'&&searchScope()==='sheet'&&!W.config().columns)){renderCards(found.slice(page*pageSize(),(page+1)*pageSize()));renderCurrent();return;}
  const table=el('table'),head=el('thead'),tr=el('tr'),global=searchScope()!=='sheet',fields=global?[]:currentSheet().fields.filter(field=>!masterId||field.id!==M.parentField(doc(),currentSheet())?.id);
  const selectCell=el('th',undefined,'notes-check-cell');pageSelector=el('input');pageSelector.type='checkbox';pageSelector.setAttribute('aria-label','選取本頁全部紀錄');pageSelector.addEventListener('change',()=>{for(const record of found.slice(page*pageSize(),(page+1)*pageSize()))pageSelector.checked?checkedRecords.set(record.id,record.version):checkedRecords.delete(record.id);renderTable();});selectCell.append(pageSelector);tr.append(selectCell);
  for(const [label,key] of [[currentSheet()?.name==='聯絡人'?'姓名':'標題／名稱','title'],...(global?[['群組／表格','context'],['所屬主檔','masters'],['摘要','summary']]:fields.map(field=>[field.label,field.id])),['標籤','tags'],['修改日期','updatedAt']])tr.append(sortHeader(label,key));head.append(tr);table.append(head);const body=el('tbody');
  for(const record of found.slice(page*pageSize(),(page+1)*pageSize())){const row=el('tr',undefined,record.id===recordId?'selected':''),name=el('td'),selectCell=el('td',undefined,'notes-check-cell'),check=recordCheckbox(record);bindRecordKeys(row,record,modern()?openCard:chooseRecord);selectCell.append(check);row.append(selectCell);const chip=el('span','目前','notes-current-chip');chip.hidden=record.id!==focusedRecordId;recordRows.set(record.id,{row,chip,check});name.append(chip,button(record.title,event=>{event?.stopPropagation();recordClick(record,event,event?.detail!==0&&prefs().notesOpenMode==='double'?null:modern()?openCard:chooseRecord);},'notes-record-link'));row.append(name);if(global){const context=M.recordContext(doc(),record);row.append(el('td',context.area+' ／ '+context.sheet),el('td',context.masters.join('、')||(context.isMaster?'主檔':'—')),el('td',record.notes.slice(0,100)||sheetMap.get(record.sheetId).fields.filter(field=>field.type!=='relation').map(field=>display(field,record.values[field.id])).filter(Boolean).slice(0,2).join(' · ')));}else for(const field of fields){const cell=el('td',display(field,record.values[field.id]));cell.title=cell.textContent;paintChoices(cell,field,record.values[field.id]);row.append(cell);}row.append(el('td',record.tags.join('、')),el('td',record.updatedAt.slice(0,10)));row.addEventListener('click',event=>recordClick(record,event,prefs().notesOpenMode==='double'?null:modern()?openCard:chooseRecord));row.addEventListener('dblclick',event=>{if(!event?.shiftKey&&!event?.ctrlKey&&!event?.metaKey)(modern()&&prefs().notesOpenMode==='double'?openCard:chooseRecord)(record.id);});body.append(row);}
  table.append(body);area.append(table);renderSelection(found);renderCurrent();
 }
 function orderedCardFields(sheet,selected,showRelations){
  if(!Array.isArray(selected))return sheet.fields.filter(field=>field.type!=='relation');
  const fields=new Map(sheet.fields.map(field=>[field.id,field]));
  return selected.map(id=>fields.get(id)).filter(field=>field&&(showRelations||field.type!=='relation'));
 }
 function cardFieldList(fields,record,position,{preview=false,limit=50,positions={}}={}){
  const list=el('dl',undefined,'notes-card-field-list');
  for(const field of fields){
   const stored=record?.values[field.id],text=M.structured.isType(field.type)&&stored?.length?
    M.structured.summary(field.type,stored):display(field,stored);
   if(!text&&!preview)continue;
   const row=el('div',undefined,'notes-card-field'),value=el('dd',text||'—');
   value.title=text;
   if(modern()&&record&&(W.formSpan(record.sheetId,field)===2||text.length>26))row.classList.add('ad-wide');
   paintChoices(value,field,stored);
   if(modern()&&!preview&&text&&/電話|電郵|郵件|email|phone|mobile/i.test(field.label)&&M.COPY_TEXT_TYPES.includes(field.type)){
    const copy=copyRecordText(record,field.id,field.label);
    copy.className='w-contact';copy.textContent=text;
    copy.title='複製'+field.label+' · '+text;
    copy.setAttribute('aria-label',copy.title);
    copy.addEventListener('click',e=>e.stopPropagation());
    value.replaceChildren(copy);
   }
   const label=el('dt',field.label);
   row.dataset.position=positions[field.id]||position||'right';
   if(preview){
    bindCardDragSource(label,field.id,'order');
    bindCardDragSource(value,field.id,'value');
    bindCardDrop(row,field.id);
   }
   row.append(label,value);list.append(row);
   if(list.children.length===limit)break;
  }
  return list;
 }
 function cardStatusField(sheet,options){
  return T.statusField(sheet,options.notesStatusFilters[sheet?.id])||T.statusField(sheet);
 }
 function cardFooterFields(fields,sheet,positions,options){
  const statusId=cardStatusField(sheet,options)?.id;
  return fields.filter(field=>positions[field.id]==='footer'||!positions[field.id]&&field.id===statusId);
 }
 function cardFooterValue(field,record){
  const stored=record?.values[field.id];
  if(field.type==='checkbox')return typeof stored==='boolean'?(stored?'已勾選':'未勾選'):'';
  return display(field,stored);
 }
 function appendCardFooterFields(parent,fields,record,statusId,preview=false){
  const entries=fields.map(field=>({field,value:cardFooterValue(field,record)})).filter(entry=>preview||entry.value);
  if(!entries.length)return;
  const rail=el('div',undefined,'notes-card-footer-fields'),visible=el('div',undefined,'notes-card-footer-visible');
  for(const {field,value} of entries.slice(0,2)){
   const item=el('span',undefined,'notes-card-footer-value'),stored=record?.values[field.id];
   item.title=field.label+'：'+(value||'—');
   if(field.id!==statusId||field.type==='checkbox')item.append(el('span',field.label+'：','notes-card-footer-label'));
   const displayValue=el('span',value||'—','notes-card-footer-text');
   if(field.type==='select')paintChoices(displayValue,field,stored,true);
   item.append(displayValue);visible.append(item);
  }
  rail.append(visible);
  if(entries.length>2){
   const more=button('+'+(entries.length-2),event=>{
    event?.stopPropagation();
    const dialog=$('notes-card-footer-dialog');
    if(dialog.open)return;
    $('notes-card-footer-record').textContent=record?.title||'紀錄標題';
    const list=$('notes-card-footer-list');
    list.replaceChildren();
    for(const {field,value} of entries)list.append(el('dt',field.label),el('dd',value||'—'));
    dialog.showModal();
   });
   more.setAttribute('aria-label','查看全部 '+entries.length+' 個卡片底部欄位');
   more.setAttribute('aria-haspopup','dialog');
   more.title='查看全部卡片底部欄位';
   rail.append(more);
  }
  parent.append(rail);
 }
 let cardObserver=null;
 function arrangeCards(grid){
  const label=$('notes-layout-label'),mode=grid.dataset.widthMode;
  if(mode==='list')return;
  label.hidden=false;
  if(mode!=='auto'){
   label.textContent=({title:'隨標題調整',fixed:'固定寬度',uniform:'整齊等寬'})[mode];
   return;
  }
  const cardLayout=modern()?W.current():null;
  const gap=cardLayout?.gap??14,minimum=cardLayout?.min||({small:216,large:340})[grid.dataset.cardSize]||276;
  let previousWidth=-1;
  const update=()=>{
   if(grid.clientWidth===previousWidth)return;
   if(cardLayout&&previousWidth>=0)window.requestAnimationFrame(()=>{
    if(grid.isConnected)grid.querySelector('.notes-current')?.scrollIntoView({block:'nearest',inline:'nearest'});
   });
   previousWidth=grid.clientWidth;
   const columns=Math.max(1,Math.min(grid.children.length,Math.floor((grid.clientWidth+gap)/(minimum+gap))||1));
   if(cardLayout){const track=T.autoTracks(grid.clientWidth,grid.children.length,cardLayout);const max=track.columns===1?'560px':'1fr';
    grid.style.gridTemplateColumns='repeat('+track.columns+',minmax(0,'+max+'))';}
   grid.style.setProperty('--notes-columns',String(columns));
   label.textContent='自動排列 · '+columns+' 欄';
  };
  update();
  if(window.ResizeObserver){
   cardObserver=new window.ResizeObserver(()=>{
    if(grid.clientWidth!==previousWidth)window.requestAnimationFrame(()=>{if(grid.isConnected)update();});
   });
   cardObserver.observe(grid);
  }
 }
 function openCard(id){
  if(navigationBlocked())return;
  if(searchScope()!=='sheet')return chooseRecord(id);
  const owner=modern()&&doc().areas.find(a=>a.masterSheetId===recordMap.get(id)?.sheetId);
  if(owner&&!W.config().overview&&M.detailSheets(doc(),owner.id).length)return chooseRecord(id);
  if(!modern())clearChecks();
  showRecordOverview(id);renderSelection(list());
  if(modern())window.requestAnimationFrame(()=>recordRows.get(id)?.row?.scrollIntoView?.({block:'nearest',inline:'nearest'}));
 }
 function renderCards(records){
  const grid=el('div',undefined,'notes-card-grid'),options=prefs();grid.dataset.widthMode=options.notesCardWidthMode==='title'&&searchScope()!=='sheet'?'uniform':options.notesCardWidthMode;grid.dataset.cardSize=options.notesCardSize;grid.style.setProperty('--notes-card-max-width',(options.notesCardMaxWidth||420)+'px');
  const style=modern()?W.current():null;
  if(style){
   grid.dataset.widthMode=viewMode()==='list'?'list':style.layout;
   grid.dataset.density=String(style.d);
   grid.style.setProperty('--notes-card-max-width',style.width+'px');
  }
  const parents=new Map();
  for(const sheet of doc().sheets){
   const field=!sheet.deletedAt&&M.parentField(doc(),sheet);
   if(field)parents.set(sheet.id,field);
  }
  const roots=new Set([...parents.values()].map(field=>field.targetSheetId));
  const counts=new Map();
  if(options.notesShowCounts&&records.some(row=>roots.has(row.sheetId))){
   for(const row of doc().records){
    const field=parents.get(row.sheetId);
    if(!field||!live(row))continue;
    for(const id of row.values[field.id]||[])counts.set(id,(counts.get(id)||0)+1);
   }
  }
  for(const record of records){
   const context=M.recordContext(doc(),record),card=el('article',undefined,'notes-card'),top=el('div',undefined,'notes-card-top'),body=el('div',undefined,'notes-card-body'),check=recordCheckbox(record),chip=el('span','目前','notes-current-chip');
   const doubleList=grid.dataset.widthMode==='list'&&options.notesOpenMode==='double';
   const clickCard=doubleList?null:openCard;
   const title=button(record.title,event=>{event?.stopPropagation();recordClick(record,event,event?.detail===0?openCard:clickCard);},'notes-card-title');if(doubleList)title.addEventListener('dblclick',event=>{event.stopPropagation();if(!event.ctrlKey&&!event.shiftKey&&!event.metaKey)openCard(record.id);});
   title.title=record.title;top.append(check,title);if(options.notesCardShowType)top.append(el('small',context.isMaster?'主檔':'明細'));top.append(chip);card.append(top);
   if(options.notesCardShowContext)body.append(el('small',context.area+' ／ '+context.sheet,'notes-card-context'));
   if(options.notesCardShowParent&&context.masters.length)body.append(el('p','所屬：'+context.masters.join('、'),'notes-card-parent'));
   const sheet=sheetMap.get(record.sheetId),chosen=options.notesCardFields[record.sheetId];
   const positions=options.notesCardFieldPositions[record.sheetId]||{};
   const masked=style&&W.config().mask;
   const hidden=style?W.config().tables?.[sheet.id]?.hiddenFields||[]:[];
   const hideNote=style&&T.privateSummary(record.notes,masked,hidden);
   const fields=orderedCardFields(sheet,chosen,options.notesCardShowRelations).filter(f=>!hidden.includes(f.id)).filter(f=>!masked||!/電話|地址|聯絡|郵件|IP|帳號|密碼|email|phone/i.test(f.label));
   const statusId=cardStatusField(sheet,options)?.id;
   const inHeader=f=>!positions[f.id]&&cardFooterValue(f,record);
   const badge=style&&(fields.find(f=>f.id===statusId&&inHeader(f))||fields.find(f=>f.label==='類別'&&inHeader(f)));
   const footerFields=cardFooterFields(fields,sheet,positions,options);
   if(badge&&!footerFields.includes(badge))footerFields.push(badge);
   const custom=Array.isArray(chosen);
   const limit=custom?50:style?[1,2,5][style.d]:3;
   const summaryOrder=style&&W.config().tables?.[sheet.id]?.summary;
   const compactSummary=style?.d===1&&!custom&&!Object.keys(positions).length&&(summaryOrder||sheet.fields.some(field=>field.label==='客戶代號'));
   let showNotes=options.notesCardShowNotes&&record.notes;
   if(compactSummary){
    const availableNote=showNotes&&!hideNote;showNotes=false;
    for(const key of T.summaryKeys(summaryOrder,fields)){
     if(key==='筆記'&&availableNote&&record.notes.trim()){showNotes=true;break;}
     const field=fields.find(f=>f.label===key&&!footerFields.includes(f)&&cardFooterValue(f,record));
     if(field){
      const text=String(cardFooterValue(field,record));
      if(text.length>60||/@|密碼|password|token|secret/i.test(text))continue;
      const note=el('p',/^(詳細|內容|摘要|說明)$/.test(key)?text:key+' · '+text,'notes-card-note');
      note.title=text;body.append(note);showNotes=false;break;
     }
    }
   }
   const data=cardFieldList(fields.filter(field=>!footerFields.includes(field)),record,options.notesCardValuePositions[record.sheetId],{limit:compactSummary?1:limit,positions});
   if(style?.d===1&&!custom&&!Object.keys(positions).length&&data.children.length===2&&
    [...data.querySelectorAll('dt')].every(x=>['跟進日期','下次跟進','下次跟進日期'].includes(x.textContent))){
    data.classList.add('w-dates');
   }
   if(!limit||compactSummary||style?.d===1&&!custom&&badge?.label==='類別'&&showNotes&&!Object.keys(positions).length)data.replaceChildren();
   if(style&&!custom&&!Object.keys(positions).length&&data.children.length===1&&/^(詳細|內容|說明|摘要)$/.test(data.querySelector('dt').textContent)){
    const text=data.querySelector('dd').textContent;
    const note=el('p',T.compactExcerpt(text),'notes-card-note');note.title=text;body.append(note);
    if(text.trim()===record.notes.trim())showNotes=false;
   }else if(data.children.length&&grid.dataset.widthMode!=='list')body.append(data);
   if(showNotes&&!hideNote){
    const excerpt=record.notes.slice(0,1000).split(/\r?\n/);
    if(excerpt.length>1&&excerpt[0].trim()===record.title.trim())excerpt.shift();
    const text=excerpt.join('\n').replace(/^[-_─]{5,}\s*/,'').trim()||record.notes;
    const note=el('p',style?T.compactExcerpt(text.slice(0,500)):records.length===1?text.slice(0,500):text.split('\n')[0].slice(0,120),'notes-card-note');
    note.title=record.notes.slice(0,1000);body.append(note);
   }
   if(options.notesCardShowTags&&record.tags.length){const tags=el('div',undefined,'notes-card-tags');for(const tag of record.tags.slice(0,3))tags.append(el('span',tag,'notes-chip'));(style?body:top).append(tags);}
   if(body.children.length)card.append(body);
   const foot=el('div',undefined,'notes-card-footer'),metadata=[options.notesCardShowDate?record.updatedAt.slice(0,10):'',!style&&options.notesCardShowLinks&&(record.fileLinks.length||options.notesCardShowEmptyLinks)?record.fileLinks.length+' 個位置':''].filter(Boolean).join(' · ');
   const meta=el('div',undefined,'notes-card-meta');
   if(metadata)meta.append(el('small',metadata));
   const headerStatus=badge||footerFields.find(field=>field.id===statusId&&!positions[field.id]);
   if(headerStatus){appendCardFooterFields(top,[headerStatus],record,headerStatus.id);if(style&&headerStatus.label==='類別')top.classList.add('w-category');}
   appendCardFooterFields(meta,footerFields.filter(field=>field!==headerStatus),record,statusId);
   if(meta.children.length)foot.append(meta);
   const commands=el('div',undefined,'notes-card-commands');
   if(!style&&searchScope()!=='sheet'&&roots.has(record.sheetId)){
    commands.append(button('總覽',event=>{event.stopPropagation();if(!navigationBlocked())showRecordOverview(record.id);},'btn btn-ghost notes-card-overview'));
   }
   if(roots.has(record.sheetId)){
    const text=options.notesShowCounts?(counts.get(record.id)||0)+' 筆明細':'明細 ›';
    commands.append(button(text,event=>{event?.stopPropagation();chooseRecord(record.id);},'btn btn-ghost notes-card-details'));
   }
   commands.append(button('編輯',event=>{event?.stopPropagation();editRecord(record,record.sheetId);},'btn btn-ghost notes-inline-edit'));
   if(style){
    const acts=el('div',undefined,'w-acts');
    const preview=W.button('view','',()=>{if(!navigationBlocked())showRecordOverview(record.id);},'查看總覽');
    const edit=W.button('edit','',()=>editRecord(record,record.sheetId),'編輯紀錄');
    acts.append(preview,edit);foot.append(acts);
    if(options.notesCardShowLinks&&(record.fileLinks.length||options.notesCardShowEmptyLinks)){
     const clip=W.button('clip',String(record.fileLinks.length),()=>{
      if(navigationBlocked())return;
      showRecordOverview(record.id);
      $('w-tabs').children[2]?.click();
     },'查看相關檔案（'+record.fileLinks.length+'）','w-clip');
     foot.append(clip);
    }
    const details=commands.querySelector('.notes-card-details');
    if(details){details.prepend(W.icon('branch'));foot.append(details);}
    card.setAttribute('aria-label',record.title);
    if(grid.dataset.widthMode==='title')card.style.setProperty('--w-title-width',Math.min(style.width,188+record.title.length*9)+'px');
   }else foot.append(commands);
   card.append(foot);
   bindRecordKeys(card,record,openCard);
   card.addEventListener('click',event=>recordClick(record,event,clickCard));
   card.addEventListener('dblclick',event=>{if(!window.tableSelection?.control(event)&&!window.tableSelection?.modifier(event))(doubleList?openCard:chooseRecord)(record.id);});
   recordRows.set(record.id,{row:card,chip,check});grid.append(card);
  }
  $('notes-table').append(grid);arrangeCards(grid);
 }
 function setFormTab(tab){if(modern()&&tab!==formTab)$('notes-record-dialog').querySelector('.notes-record-panels').scrollTop=0;formTab=tab;for(const name of ['basic','notes','links']){$('notes-form-'+name).hidden=name!==tab;$('notes-form-tab-'+name).setAttribute('aria-selected',String(name===tab));$('notes-form-tab-'+name).tabIndex=name===tab?0:-1;}}
 function renderMasterContext(){
  const crossScope=['all','masters','details'].includes(searchScope());$('notes-search-context').hidden=!crossScope||trash;$('notes-search-heading').textContent=searchScope()==='details'?'所有明細表清單':searchScope()==='masters'?'所有主表清單':'全域搜尋';$('notes-search-context-help').textContent=searchScope()==='details'?'目前只搜尋各主表的明細紀錄；選左側主表可回到其清單。':searchScope()==='masters'?'目前搜尋所有主表；選左側主表可回到其清單。':'目前搜尋所有主表及明細；選左側主表可回到其清單。';
  const root=masterSheet(),parent=recordMap.get(masterId);
  const crumb=$('notes-area-crumb');
  if(!modern()&&parent&&!crossScope&&!trash&&root?.name===currentSheet()?.name&&root?.id!==currentSheet()?.id)$('notes-sheet-title').textContent='明細';
  crumb.hidden=trash||crossScope||Boolean(parent)||!area()||area()?.name===currentSheet()?.name;
  crumb.textContent=crumb.hidden?'':area().name;$('notes-complete-client').hidden=!root||!['客戶','客戶清單','客戶列表'].includes(root.name)||!M.missingClientDetails(doc(),root?.id).length;const panel=$('notes-master-context');panel.hidden=!root||Boolean(root.deletedAt)||trash||crossScope;$('notes-table').setAttribute('role','region');$('notes-table').setAttribute('aria-labelledby',crossScope?'notes-search-heading':'notes-sheet-title');$('notes-detail-tabs').hidden=true;if(panel.hidden)return;
  $('notes-master-badge').textContent=parent?'目前主檔':'主表導覽';$('notes-master-heading').textContent=parent?parent.title:root.name.endsWith('清單')?root.name:root.name+'清單';$('notes-master-context').dataset.selected=String(Boolean(parent));$('notes-master-info').hidden=!prefs().notesShowContextHelp;$('notes-master-info').textContent=parent?root.fields.map(field=>{const value=display(field,parent.values[field.id]);return value?field.label+'：'+value:'';}).filter(Boolean).slice(0,3).join(' · '):'先選取一筆'+root.name+'，再管理其明細。舊的未關聯資料可用「跨表搜尋」整理。';
  const info=$('notes-master-info'),heading=$('notes-master-heading');
  if(W)panel.querySelector('.w-parent-status')?.remove();
  info.title=info.textContent;
  heading.title=parent&&!info.hidden&&info.textContent?heading.textContent+' · '+info.textContent:heading.textContent;
  if(parent&&info.textContent.length>60)info.hidden=true;
  $('notes-pin-master').hidden=!parent;$('notes-master-edit').textContent='編輯';$('notes-master-overview').textContent='詳情';const pinned=tools.pins.includes(masterId);$('notes-pin-master').textContent=pinned?'★ 已釘選':'☆ 釘選';$('notes-pin-master').title=pinned?'取消浮動工具釘選':'釘選至浮動工具';$('notes-pin-master').setAttribute('aria-pressed',String(pinned));const label=root.name.replace(/清單$/,'')||'主檔';if(parent&&!$('notes-master-info').textContent)$('notes-master-info').hidden=true;$('notes-master-back').textContent=label+'清單';$('notes-master-back').title='返回'+label+'清單';$('notes-master-back').hidden=!parent;$('notes-master-edit').hidden=!parent;$('notes-master-overview').hidden=!parent;
  if(parent&&modern()){
   const statusField=root.fields.find(f=>f.type==='select'&&['狀態','類別'].includes(f.label)&&parent.values[f.id]&&!W.config().tables?.[root.id]?.hiddenFields?.includes(f.id));
   if(statusField){
    const value=parent.values[statusField.id];
    info.textContent=root.fields.filter(f=>f!==statusField).map(f=>display(f,parent.values[f.id])).filter(Boolean).slice(0,3).join(' · ');
    info.hidden=!prefs().notesShowContextHelp||!info.textContent||info.textContent.length>60;
    const badge=el('span',undefined,'w-parent-status');
    paintChoices(badge,statusField,value);info.before(badge);
   }
   W.decorate($("notes-master-back"),"back",label+"清單","返回"+label+"清單");
   W.decorate($('notes-master-edit'),'edit','','編輯主檔');
   W.decorate($('notes-pin-master'),'pin','',pinned?'取消浮動工具釘選':'釘選至浮動工具');
   W.decorate($('notes-master-overview'),'view','','主檔總覽');
  }
  const tabs=$('notes-detail-tabs'),details=M.detailSheets(doc(),areaId);tabs.replaceChildren();tabs.hidden=!parent||!details.length||['all','masters','details'].includes(searchScope());$('notes-table').setAttribute('role',parent&&searchScope()==='sheet'&&details.some(sheet=>sheet.id===sheetId)?'tabpanel':'region');$('notes-table').setAttribute('aria-labelledby',parent&&searchScope()==='sheet'&&details.some(sheet=>sheet.id===sheetId)?'notes-detail-tab-'+sheetId:'notes-sheet-title');for(const [index,sheet] of details.entries()){const count=parent?doc().records.filter(record=>record.sheetId===sheet.id&&live(record)&&(record.values[M.parentField(doc(),sheet).id]||[]).includes(parent.id)).length:0,node=button('',()=>chooseSheet(sheet.id),'btn btn-ghost'+(sheet.id===sheetId?' active':''));node.append(el('span',sheet.name));if(parent&&prefs().notesShowCounts){const badge=el('span',String(count),'notes-tab-count');badge.setAttribute('aria-hidden','true');node.append(badge);node.setAttribute('aria-label',sheet.name+'，'+count+' 筆紀錄');}node.disabled=!parent;node.title=parent?sheet.name:'請先選取'+root.name+'，再開啟此明細';node.id='notes-detail-tab-'+sheet.id;node.setAttribute('role','tab');node.setAttribute('aria-controls','notes-table');node.setAttribute('aria-selected',String(sheet.id===sheetId));node.setAttribute('aria-pressed',String(sheet.id===sheetId));node.tabIndex=sheet.id===sheetId||index===0&&!details.some(detail=>detail.id===sheetId)?0:-1;node.addEventListener('keydown',event=>{let next;if(event.key==='ArrowRight')next=(index+1)%details.length;else if(event.key==='ArrowLeft')next=(index+details.length-1)%details.length;else if(event.key==='Home')next=0;else if(event.key==='End')next=details.length-1;else return;event.preventDefault();chooseSheet(details[next].id);tabs.children[next].focus();});tabs.append(node);}
 }
 function renderPanelSummary(found){
  const detail=Boolean(currentSheet()&&M.parentField(doc(),currentSheet())&&!trash),panel=$('notes-panel-tools');
  panel.dataset.detail=String(detail);const open=modern()?T.toolbarExpanded(prefs(),sheetId,detail):detail?prefs().notesDetailToolsExpanded:prefs().notesMasterToolsExpanded;panel.hidden=!open&&!modern();panel.dataset.fold=String(!open&&modern());$('notes-panel-toggle').setAttribute('aria-expanded',String(open));if(modern()){
   W.toolbar(!open);
   $('notes-panel-arrow').replaceChildren(W.icon(open?'up':'down'));
  }else $('notes-panel-arrow').textContent=open?'▾':'▸';
  const toggle=$('notes-panel-toggle'),statusControl=$('notes-status-filter-wrap');
  toggle.title=(open?'收合':'展開')+'搜尋與操作';toggle.setAttribute('aria-label',toggle.title);
  $('notes-panel-tools-summary').hidden=open;
  const statusSlot=open||modern()?$('notes-status-slot'):$('notes-panel-header');
  if(statusControl.parentElement!==statusSlot)statusSlot.append(statusControl);
  const more=$('notes-compact-more'),menu=$('notes-compact-actions'),tableActions=$('notes-table-actions'),selection=$('notes-selection-bar'),currentActions=$('notes-current-actions');
  const slot=$($('notes-master-context').hidden?'notes-header-more-slot':'notes-master-more-slot');
  if(more.parentElement!==slot){more.open=false;slot.append(more);}
  more.hidden=open||modern();
  if(open||modern()){
   if(tableActions.parentElement===menu)$('notes-quickbar').open=false;
   more.open=false;
   if($('notes-clear-filters').parentElement===menu)$('notes-filter-menu').append($('notes-clear-filters'));
   if(tableActions.parentElement!==$('notes-table-actions-slot'))$('notes-table-actions-slot').append(tableActions);
   if(selection.parentElement!==$('notes-selection-slot'))$('notes-selection-slot').append(selection);
   if(currentActions.parentElement!==$('notes-current-actions-slot'))$('notes-current-actions-slot').append(currentActions);
  }else if(tableActions.parentElement!==menu){
   $('notes-quickbar').open=false;
   menu.append(currentActions,tableActions,$('notes-clear-filters'),selection);
  }
  const parts=[$('notes-detail-tabs').hidden?$('notes-sheet-title').textContent||'紀錄':'',trash?$('notes-count').textContent:found.length+' 筆',({list:'清單',cards:'卡片',grid:'儲存格'})[viewMode()]];
  if($('notes-search').value)parts.push('搜尋：'+$('notes-search').value);
  if($('notes-tag-filter').value)parts.push('標籤：'+$('notes-tag-filter').value);
  if($('notes-due').value&&$('notes-due').value!=='all')parts.push('日期篩選中');
  const dates=[$('notes-updated-from').value,$('notes-updated-to').value];
  if(dates.some(Boolean))parts.push('更新：'+(dates[0]||'不限')+' 至 '+(dates[1]||'不限'));
  if(searchScope()!=='sheet')parts.push('跨表搜尋');
  // The adjacent selector shows the status value; avoid repeating it in the compact summary.
  if(checkedRecords.size)parts.push('已勾選 '+checkedRecords.size+' 筆');
  $('notes-panel-tools-summary').textContent=parts.filter(Boolean).join(' · ');$('notes-panel-tools-summary').title=$('notes-panel-tools-summary').textContent;
 }
 function renderSelection(found=list()){
  $('notes-import-save-default').disabled=busy||$('notes-import-mode').value===prefs()[importDefaultKey()];$('notes-status-filter').disabled=busy||gridEditing;$('notes-status-clear').disabled=busy||gridEditing;
  renderPanelSummary(found);
  const selector=$('notes-select-filtered');
  const selected=checkedRecords.size?found.reduce((n,row)=>n+Number(checkedRecords.has(row.id)),0):0;
  selector.checked=found.length>0&&selected===found.length;
  selector.indeterminate=selected>0&&selected<found.length;
  $('notes-filtered-label').textContent=modern()?'全選':'全選篩選結果';
  selector.setAttribute('aria-label','全選篩選結果（'+found.length+' 筆，包含所有分頁）');
  $('notes-selection-bar').dataset.empty=String(!checkedRecords.size);
  $('notes-selected-count').textContent='已勾選 '+checkedRecords.size+' 筆';$('notes-card-select-hint').title=$('notes-card-select-hint').textContent;$('notes-selection-bar').title=$('notes-card-select-hint').textContent;$('notes-batch-delete').disabled=!checkedRecords.size||trash||busy;$('notes-bulk-edit').disabled=!checkedRecords.size||trash||busy;selector.disabled=!found.length||trash||busy||gridEditing;$('notes-unselect').disabled=!checkedRecords.size;
  renderCurrent();if(pageSelector){const rows=found.slice(page*pageSize(),(page+1)*pageSize()),count=rows.filter(record=>checkedRecords.has(record.id)).length;pageSelector.checked=Boolean(rows.length)&&count===rows.length;pageSelector.indeterminate=count>0&&count<rows.length;}
 }
 function selectFilteredRecords(event){
  if(busy||gridEditing||trash)return;
  const rows=list();
  for(const record of rows){
   if(event?.currentTarget?.checked===false)checkedRecords.delete(record.id);
   else checkedRecords.set(record.id,record.version);
  }
  cardAnchor=focusedRecordId||rows[0]?.id;renderSelection(rows);
 }
 function batchDelete(){if(busy||!checkedRecords.size)return;confirmDeleteEntries([...checkedRecords].map(([id,version])=>({id,version})));}
 function confirmDeleteEntries(entries){
  const snapshot=M.clone(doc()),revision=state.revision;
  confirm(entries.length===1?'移至回收筒？':'批次移至回收筒？','',()=>run(async()=>{
   const includeDetails=$('notes-delete-details').checked;
   const result=$('notes-delete-files').checked
    ? await api.trashReferences(entries,includeDetails,revision)
    : await api.batchTrash(entries,includeDetails,revision);
   if(!result.canceled)clearChecks();
   if(result.result?.failures?.length)callbacks.showFailure('部分實際檔案未能回收，紀錄已回收',new Error(result.result.failures.join('\n')));
   return result;
  },({canceled,result})=>canceled?'已取消，紀錄與檔案仍保留。':
   '已回收 '+result.count+' 筆紀錄'+(result.trashedPaths?'，檔案已回收 '+result.trashedPaths.length+' 個，略過 '+result.skipped+' 個，失敗 '+result.failures.length+' 個。':'，原始檔案仍保留。')));
  batchContext={snapshot,entries};
  $('notes-delete-details').checked=prefs().notesCascadeDetails;
  $('notes-delete-options').hidden=!entries.some(entry=>snapshot.areas.some(area=>area.masterSheetId===snapshot.records.find(record=>record.id===entry.id).sheetId));
  updateBatchPreview();
 }
 function updateBatchPreview(){
  if(!batchContext)return;
  const {snapshot,entries}=batchContext,plan=M.deletionPlan(snapshot,entries,$('notes-delete-details').checked);
  const ids=new Set(plan.ids),records=snapshot.records.filter(record=>ids.has(record.id));
  const hasFiles=Boolean(api.trashReferences)&&records.some(record=>record.fileLinks.some(link=>link.type==='file'));
  $('notes-delete-file-option').hidden=!hasFiles;
  if(!hasFiles)$('notes-delete-files').checked=false;
  const titles=records.slice(0,8).map(record=>record.title);
  $('notes-confirm-text').textContent='已選 '+plan.selected+' 筆，另含 '+plan.details+' 筆明細，共 '+plan.ids.length+' 筆。'+
   (plan.sharedRetained?'保留 '+plan.sharedRetained+' 筆仍連結其他主紀錄的共用明細。':'')+'\n'+titles.join('、')+(plan.ids.length>8?'…':'')+
   ($('notes-delete-files').checked?'\n下一步會列出可回收的實際檔案供確認。':'\n紀錄可從工作區回收筒還原，實際檔案保留。');
 }
 function finishRecord(result,open=prefs().notesOpenAfterSave){
  const next=result.document,saved=next.records.find(record=>record.id===result.result.id),sheet=next.sheets.find(sheet=>sheet.id===saved.sheetId),owner=next.areas.find(area=>area.masterSheetId===saved.sheetId);clearSearch();focusedRecordId=saved.id;recordId=open?saved.id:null;sheetId=saved.sheetId;clearChecks();
  if(owner){areaId=owner.id;masterId=saved.id;sheetId=M.detailSheets(next,owner.id)[0]?.id||saved.sheetId;focusedRecordId=null;recordId=open?saved.id:null;}
  else{const parent=M.parentField(next,sheet),parents=parent?saved.values[parent.id]||[]:[];if(areaId!=='all'&&(sheet.areaId||'ungrouped')!==areaId){areaId=sheet.areaId||'ungrouped';masterId=null;}if(parent&&parents.length===1&&next.records.some(record=>record.id===parents[0]&&M.live(next,record))){areaId=sheet.areaId;masterId=parents[0];}else if(parent&&!parents.includes(masterId))masterId=null;}
 }
 function renderWebsiteField(cell,record,field,value,showCopy){
  const links=window.webLinkModel?.links(value,{whole:field.type==='url'});
  if(!links?.length)return;
  cell.replaceChildren();
  let end=0;
  for(const link of links){
   if(link.start>end)cell.append(el('span',value.slice(end,link.start)));
   cell.append(button(link.text,()=>run(()=>api.openWebsite(record.id,field.id,'open',link.text)),'notes-website-link'));
   end=link.start+link.text.length;
  }
  if(end<value.length)cell.append(el('span',value.slice(end)));
  if(links.length===1&&links[0].text===value.trim()){
   const actions=el('span',undefined,'notes-website-actions');
   actions.append(button('開啟網站 ↗',()=>run(()=>api.openWebsite(record.id,field.id))));
   if(showCopy)actions.append(button('複製網址',()=>run(()=>api.openWebsite(record.id,field.id,'copy'),'已複製網址')));
   cell.append(actions);
  }
 }
 function renderBookmark(control,kind,id,label){
  const tracked=kind==='record'?window.workspaceBookmarkModel?.trackingBookmark(doc(),tools,id):tools.bookmarks?.some(item=>item.kind==='sheet'&&item.id===id&&item.followRecords);
  const saved=Boolean(tools.bookmarks?.some(item=>item.kind===kind&&item.id===id)||tracked);
  control.textContent=modern()&&kind==='record'?(tracked?'★ 整表收藏':saved?'★ 已收藏':'☆ 收藏'):kind==='sheet'?(saved?'★':'☆'):tracked?'★ 整表收藏':saved?'★ 已收藏':'☆ 收藏';
  control.title=(tracked&&kind==='record'?'已透過整表收藏 · ':'')+(saved?'編輯收藏與標籤：':'收藏與標籤：')+label;
  if(modern()&&kind==='record'){
   const direct=tools.bookmarks?.some(item=>item.kind===kind&&item.id===id);
   const tip=tracked?(direct?'單筆及整表收藏 · 管理單筆收藏':'已透過整表收藏 · 管理收藏來源'):direct?'已收藏，管理收藏':'加入收藏';
   W.decorate(control,'star','',tip);
   if(tracked)control.append(W.icon('stack'));
  }
  control.setAttribute('aria-haspopup','dialog');
  control.setAttribute('aria-label',control.title);
  control.setAttribute('aria-pressed',String(saved));
 }
 function changeBookmark(kind,id){
  if(!id||!api.batchBookmarks||!window.workspaceFavoritesUI)return;
  const title=kind==='record'?recordMap.get(id)?.title:sheetMap.get(id)?.name;
  return run(async()=>{
   const result=await window.workspaceFavoritesUI.editBookmark({kind,id,title,anchor:$(kind==='record'?'notes-bookmark-record':'notes-bookmark-sheet')});
   if(result){tools=result;render();}
  });
 }
 function copyRecordText(record,fieldId,label){
  const name='複製'+label;
  const copy=button('',()=>run(async()=>{
   await api.copy({kind:'text',ids:[record.id],fieldId});
   callbacks.showToast('已複製'+label);
  },'已複製'+label),'notes-text-copy');
  copy.title=name;copy.setAttribute('aria-label',name);
  const icon=el('span',undefined,'notes-copy-icon');icon.setAttribute('aria-hidden','true');
  copy.append(icon);
  return copy;
 }
 let notePreviewObserver,expandedNoteId;
 function renderNotePreview(parent,record,lines){
  const note=el('div',record.notes||'尚未加入筆記','notes-note');
  parent.append(note);
  if(!record.notes||!lines||typeof ResizeObserver==='undefined')return;
  note.style.setProperty('--notes-preview-lines',lines);
  const toggle=button('',()=>{
   expandedNoteId=expandedNoteId===record.id?null:record.id;
   update();
  });
  toggle.setAttribute('aria-controls','notes-note-content');
  note.id='notes-note-content';
  function update(){
   const expanded=expandedNoteId===record.id;
   note.dataset.collapsed=String(!expanded);
   toggle.textContent=expanded?'收合筆記':'展開筆記';
   toggle.setAttribute('aria-expanded',String(expanded));
   toggle.hidden=!expanded&&note.scrollHeight<=note.clientHeight+1;
  }
  parent.append(toggle);update();
  notePreviewObserver=new ResizeObserver(update);
  notePreviewObserver.observe(note);
 }
 function emptyDetail(body,title,hint){
  const section=el('details',undefined,'notes-empty-detail');
  section.append(el('summary',title+'（0）'),el('p',hint,'notes-hint'));
  body.append(section);
 }
 function closeOnCommand(panel){
  panel.addEventListener('click',event=>{
   if(event.target.closest?.('button')&&panel.matches(':popover-open'))panel.hidePopover();
  },true);
 }
 function renderDetail(){
  notePreviewObserver?.disconnect();
  if(expandedNoteId!==recordId)expandedNoteId=null;
  const record=recordMap.get(recordId),show=Boolean(!trash&&record&&live(record));
  $('notes-detail').hidden=$('notes-detail-resizer').hidden=!show;
  $('notes-layout').dataset.detail=String(show);
  $('notes-inspect-current').hidden=$('notes-inspect-current').disabled||Boolean(show&&recordId===focusedRecordId);
  $('notes-layout').dataset.masterOverview=String(show&&recordId===masterId);
  if(!show)return;
  const options=prefs(),showCopy=options.notesShowDetailCopy;
  if($('notes-detail-body').dataset.record!==record.id){
   $('notes-detail-body').scrollTop=0;
   $('notes-detail-body').dataset.record=record.id;
  }
  if(W)$('w-heading').replaceChildren();
  const body=$('notes-detail-body'),heading=el('div',undefined,'notes-copy-row notes-copy-heading');
  heading.append(el('h2',record.title));
  if(showCopy&&options.notesShowTitleCopy)heading.append(copyRecordText(record,'title','標題'));
  body.replaceChildren(heading,el('p',sheetMap.get(record.sheetId).name,'notes-sub'));
  const actions=el('div',undefined,'notes-action-popup'),more=el('button','更多操作 ▾','btn btn-ghost');
  actions.id='notes-record-options';
  actions.setAttribute('popover','auto');
  actions.setAttribute('role','group');
  actions.setAttribute('aria-label','紀錄操作');
  more.type='button';
  more.setAttribute('popovertarget',actions.id);
  closeOnCommand(actions);
  heading.append(button('編輯',()=>editRecord(record)),more);
  actions.append(button('複製紀錄',()=>confirm('建立紀錄副本？','複製欄位、筆記、標籤與現有連結，不複製實體檔案。',()=>run(async()=>{const result=await api.duplicateRecord(record.id,record.version);finishRecord(result);return result;},'已建立副本。'))));
  $('notes-bookmark-record').hidden=!api.batchBookmarks;
  renderBookmark($('notes-bookmark-record'),'record',record.id,'此紀錄');
  const sticker=window.stickerSettingsUI;
  if(sticker?.enabled('workspace')){
   const pinned=!!tools.logPins?.includes(record.id);
   const pin=button((pinned?'顯示':'釘選為')+'桌面便條',
    ()=>run(()=>sticker.pin('workspace',{id:record.id}),'已釘選桌面便條。'));
   if(window.searchStudio?.ic)pin.prepend(window.searchStudio.ic('pin',16));
   pin.classList.toggle('sticker-pinned',pinned);
   actions.append(pin);
  }
  if(showCopy)actions.append(button('複製總覽',()=>run(()=>api.copy({kind:'overview',ids:[record.id]}),'已複製紀錄總覽。')),button('複製 CSV',()=>run(()=>api.copy({kind:'csv',ids:[record.id]}),'已複製 CSV。可到目標表格的「貼上／Excel／CSV 建立」匯入。')));
  actions.append(button('複製啟動參數',()=>run(()=>window.desktopAPI.copyLaunchItem('record',record.id),'已複製啟動參數。')));
  actions.append(button('修改歷史',()=>showHistory(record)),button('設定提醒',()=>window.recordRemindersUI?.open(record.id)),button('匯出此紀錄',()=>openTransfer('export','record')),button('移至回收筒',()=>confirmTrash('record',record)));body.append(actions);
  const tags=el('div');
  for(const tag of record.tags)tags.append(el('span',tag,'notes-chip'));
  body.append(tags);
  const data=el('dl'),empty=el('dl'),sheet=sheetMap.get(record.sheetId);
  const first=modern()&&cardStatusField(sheet,prefs());
  const detailFields=first?[first,...sheet.fields.filter(f=>f!==first)]:sheet.fields;
  for(const field of detailFields){
   const stored=record.values[field.id],label=el('dt',field.label),cell=el('dd');
   if(typeof stored==='string'&&(stored.length>60||stored.includes('\n')))label.className='notes-wide-label';
   if(M.structured.isType(field.type)&&stored?.length){
    label.className='notes-structured-detail-label';cell.className='notes-structured-detail';
    cell.append(window.structuredNoteUI.view(field.type,stored));
   }else{
    if(M.COPY_TEXT_TYPES.includes(field.type)&&stored?.trim()){
     const value=el('div',stored,'notes-copy-value');
     if(['url','text','longtext'].includes(field.type))renderWebsiteField(value,record,field,stored,showCopy);
     cell.append(value);
     if(showCopy){
      cell.className='notes-copy-row';
      cell.append(copyRecordText(record,field.id,field.label));
     }
     if(modern()&&(field.type==='longtext'||stored.length>110||stored.includes('\n'))){
      cell.classList.add('ad-long');
      cell.append(W.readButton(record,field.label,stored,()=>{
       editRecord(record);
       fieldGetters.find(entry=>entry.id===field.id)?.element.focus();
      },cell.querySelector('.notes-text-copy')));
     }
    }else{
     cell.textContent=display(field,stored)||'—';
     paintChoices(cell,field,stored);
    }
   }
   const blank=stored==null||typeof stored==='string'&&!stored.trim()||Array.isArray(stored)&&!stored.length;
   (blank?empty:data).append(label,cell);
  }
  const notesHeading=el('div',undefined,'notes-copy-row notes-copy-heading');
  notesHeading.append(el('h3','筆記'));
  if(showCopy&&record.notes.trim())notesHeading.append(copyRecordText(record,'notes','筆記'));
  if(data.children.length)body.append(data);
  if(modern()&&!record.notes.trim())empty.append(el('dt','筆記'),el('dd','—'));
  if(empty.children.length){
   const fields=el('details',undefined,'notes-empty-detail');
   fields.append(el('summary','空白欄位（'+empty.children.length/2+'）'),empty);
   body.append(fields);
  }
  if(record.notes.trim()){
   if(modern())notesHeading.append(W.readButton(record,'筆記',record.notes,()=>{
    editRecord(record);setFormTab('notes');$('notes-record-body').focus();
   },notesHeading.querySelector('.notes-text-copy')));
   body.append(notesHeading);
   renderNotePreview(body,record,options.notesDetailPreviewLines);
  }else if(!modern())emptyDetail(body,'筆記','尚未加入筆記');
  recordImages?.gallery(body,record);

  if(prefs().notesShowFavoriteTagLinks){
  const favoriteTags=record.tags.filter(tag=>favorites.some(item=>item.tags?.some(value=>value.toLocaleLowerCase()===tag.toLocaleLowerCase())));if(favoriteTags.length){const links=el('div',undefined,'notes-tools');for(const tag of favoriteTags)links.append(button('查看收藏標籤：'+tag,()=>window.favoritesUI.showTag(tag)));body.append(links);}
  body.append(el('h3','收藏標籤連結'));for(const link of record.favoriteTagLinks||[]){const count=favorites.filter(item=>item.tags?.some(tag=>tag.toLocaleLowerCase()===link.tag.toLocaleLowerCase())).length,row=el('div',undefined,'notes-file');row.append(el('strong',link.tag+' · '+count+' 項'),el('small',link.authorized?'隨此收藏分類動態更新，不複製檔案。':'分享標籤尚未確認，請編輯並重新連結本機收藏標籤。'));if(link.authorized){const open=button('查看收藏分類',()=>window.favoritesUI.showTag(link.tag));open.disabled=!count;row.append(open);}body.append(row);}
  }
  const filesStart=body.children.length;
  if(record.fileLinks.length)body.append(el('h3','相關檔案／資料夾'));
  else emptyDetail(body,'相關檔案／資料夾','編輯紀錄後可加入路徑或連結現有收藏。');
  record.fileLinks.forEach((link,index)=>{
   const current=favorites.find(item=>item.id===link.favoriteId),row=el('div',undefined,'notes-file'),filepath=current?.path||link.path;
   const action=kind=>run(async()=>{
    try{return await api.openLink(record.id,index,kind);}
    catch(error){
     if(!modern()||!/不存在|沒有存取權|已變更|ENOENT/.test(error.message))throw error;
     W.unavailable(record.id,index);
     status(error.message);
    }
   },kind==='copy'?'已複製路徑':undefined);
   const name=button(current?.label||link.label||window.favoritesModel.basename(filepath),()=>action('open'),'notes-file-link notes-file-name');
   name.title=link.type==='folder'?'開啟資料夾':'開啟檔案';
   const location=button(filepath,()=>action('show'),'notes-file-link notes-file-location');
   location.title='在檔案總管定位';
   row.append(name,location);
   const actions=el('div',undefined,'notes-tools');
   if(options.notesShowFileLinkButtons)actions.append(button('開啟',()=>action('open')),button('定位',()=>action('show')));
   if(showCopy)actions.append(button('複製路徑',()=>action('copy')));
   if(link.type==='file'&&window.smartPreview)actions.append(button('智慧開啟',()=>window.smartPreview.open({area:'notes',id:record.id,index})));
   if(link.type==='file')actions.append(button('預覽',()=>body.querySelector('.notes-record-images')?.openPhoto?.(index)||window.productivityUI?.previewLink(record.id,index)));
   row.append(actions);
   if(modern())W.attachment(row,{record,index,link,filepath,sheet:sheetMap.get(record.sheetId).name,action,
    change:remove=>{
     if(navigationBlocked())return;
     editRecord(record,record.sheetId);setFormTab('links');
     if(current)selectedFavorites.delete(link.favoriteId);
     else unlinkedPaths=unlinkedPaths.filter(x=>x!==link.path);
     renderRecordFiles();
     $('notes-record-links-heading').textContent=remove?'已暫時移除關聯，儲存後生效':'請替換下方直接連結並儲存，取消可保留原關聯';
     if(!remove){
      W.showPaths();$('notes-direct-paths').value=filepath;$('notes-direct-paths').focus();$('notes-direct-paths').select();
     }
    }});
   body.append(row);
  });
  const relatedStart=body.children.length;
  const quick=el('div',undefined,'notes-tools');for(const sheet of doc().sheets.filter(sheet=>!sheet.deletedAt&&sheet.fields.some(field=>field.type==='relation'&&field.targetSheetId===record.sheetId))){const seed=Object.fromEntries(sheet.fields.filter(field=>field.type==='relation'&&field.targetSheetId===record.sheetId).map(field=>[field.id,[record.id]]));quick.append(button('＋ '+sheet.name,()=>editRecord(null,sheet.id,seed)));}if(quick.children.length){body.append(el('h3','快速新增相關資料'),quick);}
  const related=M.linked(doc(),record.id),owner=doc().areas.find(area=>area.masterSheetId===record.sheetId);
  const relatedHeading=el('div',undefined,'notes-copy-row notes-copy-heading');
  relatedHeading.append(el('h3',`相關資料（${related.length}）`));
  if(owner&&M.detailSheets(doc(),owner.id).length&&masterId!==record.id){
   relatedHeading.append(button('查看明細 ›',()=>chooseRecord(record.id),'btn btn-ghost notes-overview-details'));
  }
  body.append(relatedHeading);if(!related.length)body.append(el('p','在其他紀錄的關聯欄位選取此項目，即會出現在這裡。','notes-hint'));
  for(const sheet of doc().sheets.filter(sheet=>!sheet.deletedAt)){const records=related.filter(record=>record.sheetId===sheet.id);if(!records.length)continue;body.append(el('strong',`${sheet.name} · ${records.length}`));for(const other of records){const node=button('',()=>chooseRecord(other.id),'notes-related');node.append(el('strong',other.title));const badge=relatedBadge(node,other);const summary=sheet.fields.filter(field=>field!==badge&&field.type!=='relation').map(field=>({field,value:display(field,other.values[field.id])})).filter(item=>item.value).slice(0,4).map(item=>item.field.label+'：'+item.value).join(' · ');if(summary||other.notes)node.append(el('small',summary||other.notes.slice(0,120)));body.append(node);}}
  const shown=new Set(sheetMap.get(record.sheetId).fields.filter(f=>f.type==='relation').flatMap(f=>record.values[f.id]||[]));
  W?.detail(body,record,filesStart,relatedStart,related.length,related.filter(r=>!shown.has(r.id)),id=>chooseRecord(id));
 }
 function confirm(title,text,task){batchContext=null;$('notes-delete-file-option').hidden=true;$('notes-delete-files').checked=false;$('notes-delete-options').hidden=true;$('notes-delete-details').checked=false;confirmAction=task;$('notes-confirm-title').textContent=title;$('notes-confirm-text').textContent=text;$('notes-confirm-dialog').showModal();}
 function requestTemplate(){
  if(busy)return;const list=$('notes-template-list');list.replaceChildren();for(const [kind,info] of Object.entries(M.TEMPLATES)){const card=button('',()=>{ $('notes-template-dialog').close();confirm('建立「'+info.name+'」主表與明細？','新增主表及空白關聯明細表，不加入示例資料，不更改既有表格。',()=>run(async()=>{const result=await api.template(kind);areaId=result.result.areaId;masterId=null;sheetId=null;recordId=null;return result;},'範本已建立；先建立主表紀錄，再新增相關資料。'));},'notes-template-card');card.append(el('strong',info.name),el('small',info.description));list.append(card);}for(const item of tools.templates){const card=button('',()=>{$('notes-template-dialog').close();confirm('使用自訂範本？',item.name+'：建立空白主表與明細表，不含紀錄。',()=>run(async()=>{const result=await api.applyTemplate(item.id,state.revision);areaId=result.result.areaId;masterId=null;sheetId=null;return result;}));},'notes-template-card');card.append(el('strong',item.name),el('small','自訂範本 · '+item.document.sheets.length+' 張表格'));list.append(card);}$('notes-template-dialog').showModal();
 }
 function renderArea(){
  const select=$('notes-area-select');select.replaceChildren();for(const [value,label] of [['all','全部群組'],...doc().areas.map(area=>[area.id,area.name]),['ungrouped','未分組']]){const option=el('option',label);option.value=value;select.append(option);}select.value=areaId;$('notes-edit-area').disabled=!area();$('notes-export-area').disabled=!area();
  $('notes-master-picker').hidden=prefs().notesSidebarMode==='flat'||!masterSheet()||Boolean(masterSheet().deletedAt);const master=$('notes-master-select');master.replaceChildren();const empty=el('option','選擇主紀錄…');empty.value='';master.append(empty);const root=area()?.masterSheetId;for(const record of doc().records.filter(record=>record.sheetId===root&&live(record))){const option=el('option',record.title);option.value=record.id;master.append(option);}master.value=masterId||'';master.disabled=!root||!sheetMap.has(root)||sheetMap.get(root).deletedAt!==null;$('notes-master-label').textContent=root?'主紀錄（'+sheetMap.get(root).name+'）':'先選取主表';
 }
 function editArea(isNew=false){if(busy)return;editingArea=isNew?{id:null,name:'',baseRevision:state.revision}:{...M.clone(area()),baseRevision:state.revision};$('notes-area-name').value=editingArea.name;$('notes-area-category').value=editingArea.category||'';$('notes-area-adopt').checked=false;$('notes-area-remove').hidden=isNew;renderAreaMasters();$('notes-area-dialog').showModal();$('notes-area-name').focus();}
 function renderAreaMasters(){const select=$('notes-area-master');select.replaceChildren();const none=el('option','不指定主表');none.value='';select.append(none);for(const sheet of doc().sheets.filter(sheet=>!sheet.deletedAt&&(editingArea.id&&sheet.areaId===editingArea.id||$('notes-area-adopt').checked&&!sheet.areaId))){const option=el('option',sheet.name);option.value=sheet.id;select.append(option);}select.value=editingArea.masterSheetId||'';}
 function confirmTrash(kind,item){if(kind==='sheet'){const branch=M.masterTableTree(doc()).find(branch=>branch.master.id===item.id);if(branch?.children.length){const revision=state.revision,plan=M.sheetDeletionPlan(doc(),[{id:item.id,version:item.version}]);confirm('回收主表及 '+branch.children.length+' 張明細表？',plan.sheets.map(sheet=>sheet.name).join('、')+'；包含 '+plan.records+' 筆有效紀錄。只要回收指定明細表，可改用左側的批次管理。資料可從回收筒還原，不刪除實體檔案。',()=>run(()=>api.batchSheets(plan.sheets.map(({id,version})=>({id,version})),revision),'已移至回收筒。'));return;}}if(kind==='record'){confirmDeleteEntries([{id:item.id,version:item.version}]);return;}const count=kind==='sheet'?doc().records.filter(record=>record.sheetId===item.id&&!record.deletedAt).length:M.linked(doc(),item.id).length;confirm('移至回收筒？',kind==='sheet'?`「${item.name}」及其 ${count} 筆可用紀錄會一起隱藏，還原表格即可恢復。`:`「${item.title}」會保留在回收筒；${count} 筆相關紀錄仍保留，關聯會標示已刪除。`,()=>run(()=>api.trash(kind,item.id,item.version,false),'已移至回收筒，可從回收筒還原。'));}
 function editSheet(sheet=currentSheet(),asDetail=false){
  if(busy)return;sheetDraft=sheet?{...M.clone(sheet),baseRevision:state.revision}:{id:null,name:'',areaId:null,asMaster:!asDetail,fields:[],baseRevision:state.revision};if(asDetail&&masterSheet()){sheetDraft.parentMasterId=masterSheet().id;sheetDraft.areaId=masterSheet().areaId;sheetDraft.name='新明細表';sheetDraft.fields=[{id:crypto.randomUUID(),label:'所屬'+masterSheet().name,type:'relation',options:[],targetSheetId:masterSheet().id}];}$('notes-sheet-name').value=sheetDraft.name;const groups=$('notes-sheet-area');groups.replaceChildren();for(const [value,label] of [['','未分組'],...doc().areas.map(area=>[area.id,area.name])]){const option=el('option',label);option.value=value;groups.append(option);}groups.value=sheetDraft.areaId||'';renderFields();$('notes-sheet-dialog').showModal();$('notes-sheet-name').focus();
 }
 function renderFields(){
  const parent=$('notes-field-editor');parent.replaceChildren();for(const [index,field] of sheetDraft.fields.entries()){
   const row=el('div',undefined,'notes-field-row'),label=el('input');label.value=field.label;label.maxLength=80;label.required=true;label.placeholder='欄位名稱';label.setAttribute('aria-label','欄位名稱');label.addEventListener('input',()=>field.label=label.value);
   const type=el('select');type.setAttribute('aria-label','欄位類型');for(const [key,name] of Object.entries(M.TYPES)){const option=el('option',name);option.value=key;type.append(option);}type.value=field.type;type.addEventListener('change',()=>{field.type=type.value;delete field.optionColors;const from=sheetMap.get(sheetDraft.id)?.fields.find(item=>item.id===field.id);field.options=from?.type==='checkbox'&&field.type==='select'?['未完成','已完成']:[];field.targetSheetId=field.type==='relation'?doc().sheets.find(sheet=>!sheet.deletedAt)?.id||null:null;renderFields();});
   let extra=el('span','—','notes-sub');if(field.type==='relation'){extra=el('select');extra.setAttribute('aria-label','關聯目標表格');const empty=el('option','選擇目標表格');empty.value='';extra.append(empty);for(const sheet of doc().sheets){if(sheet.deletedAt&&sheet.id!==field.targetSheetId)continue;const option=el('option',sheet.name+(sheet.deletedAt?'（已刪除）':''));option.value=sheet.id;extra.append(option);}extra.value=field.targetSheetId||'';extra.addEventListener('change',()=>field.targetSheetId=extra.value);}
   if(['select','multiselect'].includes(field.type)){extra=el('input');extra.value=field.options.join(', ');extra.placeholder='選項，以逗號分隔';extra.setAttribute('aria-label','選項');extra.addEventListener('input',()=>field.options=extra.value.split(/[,，]/).map(value=>value.trim()).filter(Boolean));}
   const original=sheetMap.get(sheetDraft.id)?.fields.find(item=>item.id===field.id);
   if(original?.type==='checkbox'&&field.type==='select'){
    const count=doc().records.filter(record=>record.sheetId===sheetDraft.id&&typeof record.values[field.id]==='boolean').length;
    if(count){
     const mapping=sheetDraft.checkboxMappings??={};
     const form=el('div',undefined,'notes-checkbox-migration');
     form.append(el('p','轉換 '+count+' 筆既有值（含回收筒），空白仍保留。','notes-hint'));
     const controls=[];
     const values=()=>{
      for(const [key,select] of controls){
       const previous=mapping[field.id]?.[key]||({checked:'已完成',unchecked:'未完成'})[key];
       select.replaceChildren();
       for(const value of ['',...field.options]){
        const option=el('option',value||'請選擇');option.value=value;select.append(option);
       }
       select.value=field.options.includes(previous)?previous:'';
       (mapping[field.id]??={})[key]=select.value;
      }
     };
     for(const [key,title] of [['checked','已勾選 →'],['unchecked','未勾選 →']]){
      const wrap=el('label',title),select=el('select');
      select.setAttribute('aria-label',field.label+' '+title);
      select.addEventListener('change',()=>mapping[field.id][key]=select.value);
      wrap.append(select);form.append(wrap);controls.push([key,select]);
     }
     extra.addEventListener('input',values);values();
     extra=(()=>{const group=el('div',undefined,'notes-checkbox-options');group.append(extra,form);return group;})();
    }
   }
   let colors;
   if(['select','multiselect'].includes(field.type)){
    colors=el('details',undefined,'notes-option-colors');
    const controls=el('div',undefined,'notes-option-color-list');
    colors.append(el('summary','選項顏色'),controls);
    const renderColors=()=>{
     controls.replaceChildren();
     for(const option of [...new Set(field.options)]){
      const entry=el('div',undefined,'notes-option-color-row'),label=el('span',option),input=el('input');
      const color=Object.hasOwn(field.optionColors||{},option)?field.optionColors[option]:'';
      input.type='color';input.value=color||'#64748b';
      input.setAttribute('aria-label',option+' 的顏色');
      const reset=button('清除顏色',()=>{
       delete field.optionColors[option];input.value='#64748b';reset.disabled=true;
      });
      reset.disabled=!color;
      input.addEventListener('input',()=>{
       field.optionColors={...field.optionColors,[option]:input.value};
       reset.disabled=false;
      });
      entry.append(label,input,reset);controls.append(entry);
     }
     if(!field.options.length)controls.append(el('small','請先輸入選項'));
    };
    const optionsInput=extra.tagName==='INPUT'?extra:extra.children[0];
    optionsInput.addEventListener('input',renderColors);renderColors();
   }
   const actions=el('div',undefined,'notes-tools');actions.append(button('↑',()=>{if(index){[sheetDraft.fields[index-1],sheetDraft.fields[index]]=[sheetDraft.fields[index],sheetDraft.fields[index-1]];renderFields();}}),button('移除',()=>{sheetDraft.fields.splice(index,1);renderFields();}));row.append(label,type,extra,actions);if(colors)row.append(colors);parent.append(row);
  }
 }
 function picker(options,initial,onChange=()=>{}){
  const selected=new Set(initial),container=el('div',undefined,'notes-picker'),search=el('input'),count=el('div',undefined,'notes-picker-count'),list=el('div',undefined,'notes-choice-list');search.type='search';search.placeholder='搜尋選項…';search.setAttribute('aria-label','搜尋可選紀錄');container.append(search,button('全部取消',()=>{selected.clear();render();onChange();}),count,list);
  const render=()=>{const query=search.value.trim().toLocaleLowerCase(),matched=options.filter(option=>!query||option.label.toLocaleLowerCase().includes(query)),shown=[...options.filter(option=>selected.has(option.id)),...matched.slice(0,100).filter(option=>!selected.has(option.id))];list.replaceChildren();count.textContent=`已選 ${selected.size} 項 · 符合 ${matched.length} 項（搜尋可找到其他項目）`;for(const option of shown){const label=el('label',undefined,'check-row'),input=el('input');input.type='checkbox';input.checked=selected.has(option.id);input.addEventListener('change',()=>{input.checked?selected.add(option.id):selected.delete(option.id);count.textContent=`已選 ${selected.size} 項`;onChange();});label.append(input,el('span',option.label));list.append(label);}if(!options.length)list.append(el('p','尚無可選項目，請先建立目標紀錄。','notes-hint'));};search.addEventListener('input',render);render();return {element:container,value:()=>[...selected]};
 }
 function saveLongTextSizes(){
  const heights={...prefs().notesLongTextHeights};
  let changed=false;
  for(const [input,id] of longTextSizes){
   const height=Math.round(parseFloat(input.style.height));
   if(!Number.isFinite(height)||heights[id]===height)continue;
   heights[id]=height;changed=true;
  }
  if(changed)window.settingsUI?.update({notesLongTextHeights:heights});
 }
 function resetLongTextObserver(){
  clearTimeout(longTextSaveTimer);
  saveLongTextSizes();
  longTextObserver?.disconnect();
  longTextSizes.clear();
 }
 function rememberLongTextSize(input,fieldId,height){
  input.className='notes-longtext-input';
  if(height)input.style.height=height+'px';
  if(typeof ResizeObserver==='undefined')return;
  longTextObserver??=new ResizeObserver(()=>{
   clearTimeout(longTextSaveTimer);
   longTextSaveTimer=setTimeout(saveLongTextSizes,150);
  });
  // Native textarea resizing sets an inline height. Layout changes leave it alone.
  longTextSizes.set(input,fieldId);
  longTextObserver.observe(input);
 }
 function editRecord(record,targetSheetId=sheetId,seed={}){
  if(busy||!sheetMap.has(targetSheetId))return;if(searchScope()==='all')searchReturn=viewState();const parentField=M.parentField(doc(),sheetMap.get(targetSheetId));if(!record&&parentField&&!masterId&&!(seed[parentField.id]||[]).length){status('請先選取一筆主紀錄，再新增明細。',true);return;}if(!record&&masterId)for(const field of sheetMap.get(targetSheetId).fields)if(field.type==='relation'&&field.targetSheetId===recordMap.get(masterId).sheetId)seed[field.id]=[masterId];recordImages?.reset();directLinks=[];droppedRecordPaths.clear();$('notes-drop-mode').value='link';$('notes-direct-paths').value='';renderDropTransfer();editingRecord=record?M.clone(record):{id:null,sheetId:targetSheetId,values:seed,title:'',notes:'',tags:[],fileLinks:[]};selectedFavoriteTags=new Set((editingRecord.favoriteTagLinks||[]).filter(link=>link.authorized).map(link=>link.tag));pendingFavoriteTags=(editingRecord.favoriteTagLinks||[]).filter(link=>!link.authorized).map(link=>link.tag);selectedFavorites=new Set(editingRecord.fileLinks.filter(link=>link.favoriteId&&favorites.some(item=>item.id===link.favoriteId)).map(link=>link.favoriteId));unlinkedPaths=editingRecord.fileLinks.filter(link=>!link.favoriteId||!favorites.some(item=>item.id===link.favoriteId)).map(link=>link.path);
  $('notes-copy-count-field').hidden=Boolean(editingRecord.id)||!prefs().notesShowCopyCount;$('notes-copy-count').value='1';
  $('notes-record-title-label').textContent=sheetMap.get(editingRecord.sheetId).name==='聯絡人'?'姓名（必填）':'標題／名稱（必填）';$('notes-record-hint').textContent=sheetMap.get(editingRecord.sheetId).name==='聯絡人'?'只需填寫姓名；電話、Email、職位、筆記與標籤均可留空。':sheetMap.get(editingRecord.sheetId).name==='文件／位置'?'可連結檔案／資料夾，或填入標籤。欄位內的文字路徑僅供記錄。':'欄位、檔案位置與標籤可依需要填寫。';$('notes-record-title').value=editingRecord.title;$('notes-record-tags').value=editingRecord.tags.join(', ');$('notes-record-body').value=editingRecord.notes;
  const snippetCustomer=()=>{
   const selected=parentField&&fieldGetters.find(item=>item.id===parentField.id)?.get()?.[0];
   return recordMap.get(selected||masterId)?.title||'';
  };
  const snippetHost=$('notes-record-snippet');
  if(snippetHost&&window.productivityUI?.snippetPicker){
   snippetHost.replaceChildren(window.productivityUI.snippetPicker($('notes-record-body'),snippetCustomer));
  }
  resetLongTextObserver();
  const heights=prefs().notesLongTextHeights,area=$('notes-record-fields');area.replaceChildren();fieldGetters=[];
  for(const field of sheetMap.get(editingRecord.sheetId).fields){
   const label=el('div',undefined,'field'+((field.type==='longtext'||formOnly(field.type))?' notes-wide':''));label.append(el('span',field.label));let input,get;
   if(M.structured.isType(field.type)){
    const editor=window.structuredNoteUI.editor(field.type,editingRecord.values[field.id]||[]);
    input=editor.element;get=editor.value;
   }else if(field.id===parentField?.id&&(editingRecord.values[field.id]||[]).length<=1){input=el('select');const empty=el('option','選取所屬'+sheetMap.get(field.targetSheetId).name);empty.value='';input.append(empty);for(const record of doc().records.filter(record=>record.sheetId===field.targetSheetId&&(live(record)||(editingRecord.values[field.id]||[]).includes(record.id)))){const option=el('option',record.title+(live(record)?'':'（已刪除）'));option.value=record.id;input.append(option);}input.value=editingRecord.values[field.id]?.[0]||'';input.required=true;get=()=>input.value?[input.value]:[];}else if(field.type==='relation'||field.type==='multiselect'){
    const options=field.type==='relation'?doc().records.filter(record=>record.sheetId===field.targetSheetId&&(live(record)||(editingRecord.values[field.id]||[]).includes(record.id))).map(record=>({id:record.id,label:record.title+(live(record)?'':'（已刪除）')})):field.options.map(value=>({id:value,label:value}));const choose=picker(options,editingRecord.values[field.id]||[]);input=choose.element;get=choose.value;
   }else if(field.type==='select'){input=el('select');const empty=el('option','—');empty.value='';input.append(empty);for(const value of field.options){const option=el('option',value);option.value=value;input.append(option);}input.value=editingRecord.values[field.id]||'';get=()=>input.value;}
   else{input=el(field.type==='longtext'?'textarea':'input');if(field.type==='longtext'){input.rows=3;input.maxLength=20000;rememberLongTextSize(input,field.id,heights[field.id]);}else input.type=({number:'number',date:'date',checkbox:'checkbox',email:'email',phone:'tel',url:'url'})[field.type]||'text';if(field.type==='checkbox')input.checked=Boolean(editingRecord.values[field.id]);else input.value=editingRecord.values[field.id]??'';if(field.type==='number')input.step='any';if(['text','phone','email','url'].includes(field.type))input.maxLength=2000;get=()=>field.type==='checkbox'?input.checked:field.type==='number'?(input.value===''?null:Number(input.value)):input.value;}
   if(field.type==='url')input.placeholder='https://example.com';input.setAttribute('aria-label',field.label);const controls=el('div',undefined,'notes-input-controls');controls.append(input);
   if(!formOnly(field.type)&&field.id!==parentField?.id){const actions=el('div',undefined,'notes-field-buttons');if(field.type==='date')actions.append(button('今天',()=>{const now=new Date();input.value=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0');}));actions.append(button('清除',()=>{if(field.type==='checkbox')input.checked=false;else input.value='';input.focus();}));controls.append(actions);}
   label.append(controls);
   if(modern()&&field.type==='select'){
    const preview=el('span',undefined,'w-option-preview');
    const paint=()=>{preview.replaceChildren();paintChoices(preview,field,input.value);preview.hidden=!input.value;};
    input.addEventListener('change',paint);
    controls.addEventListener('click',paint);
    label.append(preview);paint();
   }
   if(field.type==='longtext'&&window.productivityUI?.snippetPicker){
    label.append(window.productivityUI.snippetPicker(input,snippetCustomer));
   }
   if(modern())W.editorField(editingRecord.sheetId,field,label,input,controls);
   area.append(label);fieldGetters.push({id:field.id,get,element:input});
  }
  configureRecordTargets(parentField,record);
  if(modern()){
   W.prepareEditor(editingRecord,doc().records.filter(live));
   W.editorMode(record,sheetMap.get(editingRecord.sheetId),snippetCustomer);
  }
  else W?.resetEditor?.();
  $('notes-record-dialog-title').textContent=(record?'編輯':'新增')+(modern()?'':' ')+sheetMap.get(editingRecord.sheetId).name;$('notes-record-context').textContent=(doc().areas.find(area=>area.id===sheetMap.get(editingRecord.sheetId).areaId)?.name||'未分組')+(parentField?' ／ '+(recordMap.get(editingRecord.values[parentField.id]?.[0])?.title||'待選主檔'):'');saveAndNew=false;setFormTab('basic');renderRecordFiles();$('notes-record-dialog').showModal();$('notes-record-title').focus();
 }
 let sheetReview=null;
 function finishSheetSave(result){sheetId=result.result.id;const nextArea=result.document.sheets.find(sheet=>sheet.id===sheetId).areaId||'ungrouped';if(areaId!==nextArea)masterId=null;areaId=nextArea;clearChecks();$('notes-sheet-dialog').close();return result;}
 function showSheetReview(preview){sheetReview=preview;$('notes-sheet-review-confirm').checked=false;$('notes-sheet-review-apply').disabled=true;const root=$('notes-sheet-review-list');root.replaceChildren();for(const field of preview.removed){const section=el('section',undefined,'productivity-card');section.append(el('strong',field.label),el('p','有效紀錄 '+field.active+' 筆 · 回收筒 '+field.recycled+' 筆'));if(field.samples.length){const details=el('details');details.append(el('summary','查看資料樣本（最多 10 筆）'));for(const item of field.samples)details.append(el('p',item.title+(item.recycled?'（回收筒）':'')+'：'+(item.value||'（空白）')));section.append(details);}root.append(section);}$('notes-sheet-review-dialog').showModal();}
 function initSheetReview(){
  $('notes-sheet-review-cancel').addEventListener('click',()=>$('notes-sheet-review-dialog').close());$('notes-sheet-review-confirm').addEventListener('change',()=>$('notes-sheet-review-apply').disabled=!$('notes-sheet-review-confirm').checked);
  $('notes-sheet-review-apply').addEventListener('click',()=>{if(busy||!sheetReview||!$('notes-sheet-review-confirm').checked)return;const token=sheetReview.token;$('notes-sheet-review-dialog').close();void run(async()=>finishSheetSave(await api.sheetCommit(token,true)),result=>'欄位已移除；更新前備份：'+result.result.backup);});
  $('notes-sheet-review-dialog').addEventListener('close',()=>{sheetReview=null;});
 }
 let recordTargetPicker=null;
 function configureRecordTargets(parent,record){
  recordTargetPicker=null;$('notes-copy-targets').hidden=Boolean(record)||!parent;$('notes-copy-across').checked=false;$('notes-copy-masters').hidden=true;
  if(!record&&parent){const choices=doc().records.filter(record=>record.sheetId===parent.targetSheetId&&live(record)).map(record=>({id:record.id,label:record.title}));recordTargetPicker=picker(choices,editingRecord.values[parent.id]||[],updateRecordTargetCount);$('notes-copy-masters').replaceChildren(recordTargetPicker.element);}
  updateRecordTargetCount();
 }
 function updateRecordTargetCount(){
  const across=!$('notes-copy-targets').hidden&&$('notes-copy-across').checked,parent=M.parentField(doc(),sheetMap.get(editingRecord.sheetId)),field=parent&&fieldGetters.find(item=>item.id===parent.id);
  $('notes-copy-masters').hidden=!across;if(field?.element){field.element.disabled=across;field.element.required=!across;}
  const count=prefs().notesShowCopyCount?(Number($('notes-copy-count').value)||0):1,masters=across?(recordTargetPicker?.value().length||0):1;
  $('notes-copy-count-label').textContent=across?'每個所選主紀錄的建立份數':'建立份數（相同值，各有獨立 ID；最多 500）';
  $('notes-copy-summary').textContent=across?'已選 '+masters+' 筆主紀錄 × 每筆 '+count+' 份 = '+(masters*count)+' 筆明細（合計上限 500）':'勾選後可將相同內容分別建立到不同主紀錄；各筆明細保留獨立 ID。';
 }
 function renderRecordFiles(){recordImages?.render();renderDropTransfer();const showTags=prefs().notesShowFavoriteTagLinks;
  $('notes-record-links-heading').textContent=showTags?'相關位置／收藏標籤':'相關位置';
  $('notes-pick-favorites').textContent=showTags?'＋ 連結位置／收藏標籤':'＋ 連結位置';
  $('notes-record-tag-link-hint').hidden=!showTags;
  const parent=$('notes-record-files');parent.replaceChildren();$('notes-form-link-count').textContent=String(selectedFavorites.size+unlinkedPaths.length+directLinks.length+(showTags?selectedFavoriteTags.size+pendingFavoriteTags.length:0));if(showTags){for(const tag of selectedFavoriteTags){const row=el('div',undefined,'notes-file-row'),count=favorites.filter(item=>item.tags?.some(value=>value.toLocaleLowerCase()===tag.toLocaleLowerCase())).length;row.append(el('span','收藏標籤：'+tag+'（'+count+' 項，隨分類更新）'),button('移除標籤連結',()=>{selectedFavoriteTags.delete(tag);renderRecordFiles();}));parent.append(row);}for(const tag of pendingFavoriteTags){const row=el('div',undefined,'notes-file-row');row.append(el('span','收藏標籤：'+tag+'（分享連結，待重新確認）'),button('重新選取標籤',()=>openLinkPicker('tags')),button('移除',()=>{pendingFavoriteTags=pendingFavoriteTags.filter(value=>value!==tag);renderRecordFiles();}));parent.append(row);}}
  function appendLocation(link,remove,favorite=false){
   const row=el('div',undefined,'notes-file-row');
   if(modern()){
    const index=editingRecord.fileLinks.findIndex(x=>favorite?x.favoriteId===link.id:x.path===link.path&&!favorites.some(f=>f.id===x.favoriteId));
    W.editorFile(row,link,{
     sheet:sheetMap.get(editingRecord.sheetId).name,
     remove:()=>{remove();renderRecordFiles();},
     action:kind=>run(async()=>{
      if(index>=0)return api.openLink(editingRecord.id,index,kind);
      return api.draftLocation(link.path,kind);
     }),
     preview:()=>index>=0?window.productivityUI.previewLink(editingRecord.id,index):window.productivityUI.previewPath(link.path)
    });
   }else row.append(el('span',favorite?(link.label||link.path):link.path+'（直接路徑）'),button(favorite?'移除連結':'移除位置',()=>{remove();renderRecordFiles();}));
   parent.append(row);
  }
  for(const id of selectedFavorites){
   const file=favorites.find(item=>item.id===id);
   if(file)appendLocation(file,()=>selectedFavorites.delete(id),true);
   else{const row=el('div',undefined,'notes-file-row');row.append(el('span','已移除的收藏'),button('移除連結',()=>{selectedFavorites.delete(id);renderRecordFiles();}));parent.append(row);}
  }
  for(const path of unlinkedPaths)appendLocation(editingRecord.fileLinks.find(x=>x.path===path)||{path},()=>{unlinkedPaths=unlinkedPaths.filter(x=>x!==path);});
  for(const link of directLinks)appendLocation(link,()=>{directLinks=directLinks.filter(item=>item.path!==link.path);droppedRecordPaths.delete(dropPathKey(link.path));});
  if(modern())W.updateLinks(selectedFavorites.size+unlinkedPaths.length+directLinks.length);
 }
 function buildLinkPickers(){
  favoritePicker=picker(favorites.map(item=>({id:item.id,label:(item.label||window.favoritesModel.basename(item.path))+' · '+item.path})),[...selectedFavorites]);$('notes-favorite-picker').replaceChildren(favoritePicker.element);
  favoriteTagPicker=null;$('notes-favorite-tag-picker').replaceChildren();if(!prefs().notesShowFavoriteTagLinks)return;
  const tags=new Map();for(const item of favorites)for(const tag of item.tags||[]){const key=tag.toLocaleLowerCase();if(!tags.has(key))tags.set(key,{tag,count:0});tags.get(key).count++;}for(const tag of selectedFavoriteTags)if(!tags.has(tag.toLocaleLowerCase()))tags.set(tag.toLocaleLowerCase(),{tag,count:0});const initial=[...selectedFavoriteTags].map(tag=>tags.get(tag.toLocaleLowerCase()).tag);favoriteTagPicker=picker([...tags.values()].sort((a,b)=>a.tag.localeCompare(b.tag)).map(value=>({id:value.tag,label:value.tag+' · '+value.count+' 個收藏位置'})),initial);$('notes-favorite-tag-picker').replaceChildren(favoriteTagPicker.element);
 }
 function setLinkMode(mode){const showTags=prefs().notesShowFavoriteTagLinks;mode=showTags?mode:'paths';$('notes-link-tag-tab').hidden=$('notes-picker-tag-limit').hidden=!showTags;$('notes-favorites-title').textContent=showTags?'連結位置或收藏標籤':'連結位置';linkMode=mode;$('notes-path-choice').hidden=mode!=='paths';$('notes-tag-choice').hidden=mode!=='tags';$('notes-link-path-tab').setAttribute('aria-pressed',String(mode==='paths'));$('notes-link-tag-tab').setAttribute('aria-pressed',String(mode==='tags'));}
 async function openLinkPicker(mode=prefs().notesLinkMode){return run(async()=>{favorites=(await api.favorites()).items;buildLinkPickers();$('notes-link-status').textContent='';setLinkMode(mode);$('notes-favorites-dialog').showModal();});}
 function rememberLinkChoices(){if(favoritePicker)selectedFavorites=new Set(favoritePicker.value());if(favoriteTagPicker)selectedFavoriteTags=new Set(favoriteTagPicker.value());}
 async function addLocations(kind){rememberLinkChoices();return run(async()=>{const paths=$('notes-path-input').value.split(/\r?\n/).map(value=>value.trim().replace(/^"|"$/g,'')).filter(Boolean);if(kind==='text'&&(!paths.length||paths.length>100))throw new Error('請每行輸入一個位置，最多 100 個');const result=kind==='text'?await api.addPaths(paths):await api.choosePaths(kind);if(result.canceled)return;const next=new Set([...selectedFavorites,...result.ids]);if(next.size>100)throw new Error('這些位置已加入收藏；每筆紀錄最多連結 100 個位置，請減少選取');selectedFavorites=next;favorites=(await api.favorites()).items;buildLinkPickers();$('notes-path-input').value='';$('notes-link-status').textContent=result.issues?.length?'部分位置無法加入，已保留可用位置；請核對清單。':'位置已加入收藏並選取，請按「套用連結」後儲存紀錄。';});}
 function openContext(event,kind,id){event?.preventDefault();if(busy||openDialogs())return;api.contextMenu(kind,id,{x:event?.clientX||event?.currentTarget?.getBoundingClientRect?.().left,y:event?.clientY||event?.currentTarget?.getBoundingClientRect?.().bottom}).catch(error=>callbacks.showFailure('無法開啟工作區選單',error));}
 function contextAction({command,kind,id}){
  if(busy||openDialogs())return;const targetArea=doc().areas.find(area=>area.id===id),sheet=sheetMap.get(id);const selectArea=()=>{areaId=id;sheetId=targetArea?.masterSheetId||null;masterId=null;recordId=null;clearSearch();render();};
  if(command==='new-sheet'){editSheet(null);return;}if(command==='new-area'){editArea(true);return;}if(command==='templates'){requestTemplate();return;}
  if(kind==='area'&&targetArea){selectArea();if(command==='edit-area')editArea();else if(command==='new-master'&&masterSheet())editRecord(null,masterSheet().id);else if(command==='new-detail'&&masterSheet())editSheet(null,true);else if(command==='export-area')openTransfer('export','area');else if(command==='remove-area'){const revision=state.revision;confirm('移除群組？','只移除群組，所有表格與紀錄會保留在未分組。',()=>run(async()=>{const result=await api.removeArea(id,revision);areaId='ungrouped';return result;},'群組已移除，資料仍保留。'));}return;}
  if(kind==='sheet'&&sheet&&!sheet.deletedAt){chooseSheet(id);if(command==='new-detail')editSheet(null,true);else if(command==='edit-sheet')editSheet(sheet);else if(command==='export-sheet')openTransfer('export','sheet');else if(command==='trash-sheet')confirmTrash('sheet',sheet);else if(command==='set-master'){const owner=doc().areas.find(area=>area.id===sheet.areaId),revision=state.revision;if(owner)confirm('變更群組主表？','將「'+sheet.name+'」設為主表，改變主從導覽與篩選；保留原有欄位及紀錄，不會自動改寫關聯。',()=>run(()=>api.saveArea({...owner,masterSheetId:sheet.id,baseRevision:revision}),'已設定群組主表。'));}}
 }
 function renderAudit(changes,parent,importing=false){
  if(!changes?.length){parent.append(el('p','沒有內容差異（可能只更新版本或修改時間）。','notes-hint'));return;}
  const table=el('table',undefined,'notes-audit-table'),head=el('tr');for(const label of importing?['變更項目','本機目前值',importing==='skip'?'來源值（略過，不套用）':'匯入後的值']:['變更項目','變更前','變更後'])head.append(el('th',label));const thead=el('thead');thead.append(head);table.append(thead);const body=el('tbody');for(const change of changes){const row=el('tr');row.append(el('th',change.label));for(const value of [change.before,change.after]){const cell=el('td');cell.append(el('pre',value,'notes-audit-value'));row.append(cell);}body.append(row);}table.append(body);parent.append(table);window.tableSelection?.enhance(table);
 }
 const historyTime=value=>{const date=new Date(value);return Number.isFinite(date.getTime())?date.toLocaleString():'時間未記錄';};
 async function showHistory(record){await run(async()=>{const history=await api.history(record.id),parent=$('notes-history-list');parent.replaceChildren();if(!history.length)parent.append(el('p','尚無修改歷史；每次修改前會保留版本。'));for(const item of history){const entry=el('section',undefined,'notes-history-entry'),details=el('details'),summary=el('summary','v'+item.versionFrom+' → '+(item.versionTo?'v'+item.versionTo:'未記錄')+' · '+item.record.title+' · '+(item.changes?.length||0)+' 項差異');entry.append(el('strong',item.operation||'操作未記錄'),el('p','保存時間：'+historyTime(item.savedAt)+' · 本機工作區修訂：'+(item.workspaceRevision??'舊版未記錄'),'notes-audit-meta'),el('p','來源：'+(item.source||'未記錄')+(item.sourceRevision!==null&&item.sourceRevision!==undefined?' · 來源修訂 r'+item.sourceRevision:'')+(item.sourceVersion?' · 發布版本 #'+item.sourceVersion:''),'notes-audit-meta'));if(item.packageName)entry.append(el('p','資料包：'+item.packageName,'notes-audit-meta'));if(item.legacy)entry.append(el('p','舊版未保存完整稽核資訊；差異由保留的相鄰快照重建。','notes-hint'));details.append(summary);renderAudit(item.changes,details);entry.append(details,button('還原至 v'+item.versionFrom,()=>{confirm('還原至 v'+item.versionFrom+'？','將還原此紀錄的欄位、筆記與連結，目前版本會留在修改歷史。',()=>run(async()=>{const result=await api.restoreHistory(record.id,item.id,record.version);$('notes-history-dialog').close();return result;},'已還原紀錄版本'));}));parent.append(entry);}$('notes-history-dialog').showModal();});}
 function openTransfer(kind,scope='all',importMode=null,importKind='general',supportsMerge=false){if(busy)return;transferKind=kind;transferImportKind=importKind;sharedMergeAvailable=supportsMerge;transferData=null;transferToken=null;transferPage=0;importChosen=false;$('notes-transfer-title').textContent=kind==='export'?'匯出 Studio 資料包':kind==='restore'?'還原工作區備份':'匯入 Studio 資料包';$('notes-export-options').hidden=kind!=='export';$('notes-import-options').hidden=kind!=='import';$('notes-export-scope').value=scope;$('notes-export-related').checked=false;$('notes-import-mode').value=importMode||prefs().notesImportMode;$('notes-transfer-filter').value=kind==='import'&&prefs().notesImportChangesOnly?'changes':'all';$('notes-transfer-metadata').open=false;renderImportHelp();$('notes-import-mode-help').hidden=kind!=='import';$('notes-import-audit-hint').hidden=kind!=='import';$('notes-import-name').textContent='';$('notes-transfer-summary').textContent=kind==='restore'?'選取備份並檢查；確認後會完整取代工作區，包含回收筒狀態。還原前亦會另存備份。':'先預覽，再確認執行。';$('notes-transfer-preview').textContent=kind==='restore'?'選取備份並預覽':'預覽內容';$('notes-transfer-search').value='';$('notes-transfer-apply').disabled=true;$('notes-transfer-apply').textContent=kind==='export'?'確認匯出':kind==='restore'?'確認完整還原':'確認匯入並備份';renderTransfer();renderSharedConflicts();$('notes-transfer-dialog').showModal();}
 function invalidateTransfer(){transferRequest++;const previous=transferToken;transferToken=null;if(previous)api.cancelPreview?.(previous).catch(()=>{});transferData=null;$('notes-transfer-apply').disabled=true;$('notes-transfer-summary').textContent='選項已變更，請重新預覽。';renderTransfer();renderSharedConflicts();}
 let sharedMergeAvailable=false;
 const importLabels={merge:'共享差異合併',copy:'另存副本',update:'合併並更新相同識別碼',skip:'合併並略過重複紀錄',clone:'複製來源到本機'};
 const importDefaultKey=()=>transferImportKind==='shared'?'notesSharedImportMode':'notesImportMode';
 function renderImportHelp(){const merge=$('notes-import-merge-option');merge.hidden=merge.disabled=transferImportKind!=='shared'||!sharedMergeAvailable;if(merge.disabled&&$('notes-import-mode').value==='merge')$('notes-import-mode').value=transferImportKind==='shared'?'update':prefs().notesImportMode;const mode=$('notes-import-mode').value,defaultMode=prefs()[importDefaultKey()];$('notes-import-default-hint').textContent=(transferImportKind==='shared'?'共享資料包':'一般資料包')+' · 設定預設：'+importLabels[defaultMode]+(mode!==defaultMode?' · 本次使用：'+importLabels[mode]:'');$('notes-import-save-default').disabled=mode===defaultMode||busy;$('notes-import-mode-help').textContent=mode==='merge'?'比較上次接收、目前本機與新發布版本。合併來源新增、欄位變更及新版明確標記的回收紀錄，保留本機獨立修改。衝突可逐項處理，確認前不寫入。單純未包含的紀錄會保留。':mode==='clone'?'複製這份來源資料包到本機，保留表格、紀錄及關聯 ID；在本次匯入範圍內，不在來源包內的資料會移除。會先備份，並再次確認。原始檔案、收藏與設定不受影響。':mode==='copy'?'另存副本會建立新 ID，適合獨立參考；重複匯入會再新增一組。這不是備份，匯入前仍會另存本機資料庫備份。':mode==='skip'?'保留本機同 ID 的紀錄，只加入新紀錄；預覽可查看被略過的來源差異。':'更新本機相同 ID 的欄位、筆記及連結，適合持續接收同一來源；不依名稱配對，確認前請查看差異。匯入前會建立本機備份。';if(transferData?.scope?.mode==='masters')$('notes-import-mode-help').textContent+=' 本次僅影響指定 '+transferData.scope.masterIds.length+' 張主表及其明細，其他主表保留。';}
 function renderSharedConflicts(){
  const conflicts=transferData?.conflicts||[];
  const list=$('notes-transfer-conflict-list'),resolve=$('notes-transfer-resolve');
  $('notes-transfer-conflicts').hidden=!conflicts.length;
  $('notes-transfer-results').hidden=Boolean(conflicts.length);
  list.replaceChildren();
  resolve.disabled=true;
  resolve.onclick=null;
  if(!conflicts.length)return;

  const controls=conflicts.map(({id,sheet,title,name,base,local,source,editable,maxLength})=>{
   const card=el('fieldset',undefined,'notes-merge-conflict');
   card.append(el('legend',[sheet,title,name].filter(Boolean).join(' ／ ')));
   const values=el('dl',undefined,'notes-merge-values');
   for(const [label,value] of [['上次接收的值',base],['本機目前的值',local],['新發布的值',source]]){
    const column=el('div');
    column.append(el('dt',label),el('dd',value));
    values.append(column);
   }
   const choices=[['','請選擇'],['local','保留本機'],['source','採用來源']];
   if(editable)choices.push(['custom','自行輸入']);
   const select=el('select');
   for(const [value,label] of choices){const option=el('option',label);option.value=value;select.append(option);}
   const choiceField=el('label',undefined,'field');
   choiceField.append(el('span','合併方式'),select);
   const customField=el('label',undefined,'field'),custom=el('textarea');
   customField.hidden=true;
   custom.maxLength=maxLength;
   custom.rows=3;
   customField.append(el('span','合併後的文字'),custom);
   select.addEventListener('change',()=>{
    customField.hidden=select.value!=='custom';
    resolve.disabled=controls.some(control=>!control.select.value);
   });
   card.append(values,choiceField,customField);
   list.append(card);
   return {id,select,custom};
  });
  resolve.onclick=()=>previewTransfer({token:transferToken,choices:controls.map(({id,select,custom})=>
   select.value==='custom'?{id,choice:select.value,value:custom.value}:{id,choice:select.value})});
 }
 function renderTransfer(){
  $('notes-transfer-dialog').classList.toggle('sc-has-preview',Boolean(transferData));
  $('notes-transfer-dialog').classList.toggle('sc-has-conflicts',!!transferData?.conflicts?.length);
  if(transferData&&transferKind==='import')$('notes-transfer-preview').textContent='重新比對';
  const parent=$('notes-transfer-preview-list');parent.replaceChildren();const query=$('notes-transfer-search').value.trim().toLocaleLowerCase(),filter=$('notes-transfer-filter').value||'all',labels=shareView.labels,records=shareView.filterRecords(transferData?.records||[],filter,query),pages=Math.max(1,Math.ceil(records.length/100));transferPage=Math.max(0,Math.min(transferPage,pages-1));
  const filterField=$('notes-transfer-filter').closest?.('label');if(filterField)filterField.hidden=transferKind!=='import';
  const context=transferData?.context;$('notes-transfer-context').textContent=context?'來源發布版本：'+(context.sourceVersion?'#'+context.sourceVersion:'舊包未記錄')+'\n本機工作區修訂：r'+context.localRevision+'\n來源發布修訂：'+(context.sourceRevision!==null&&context.sourceRevision!==undefined?'r'+context.sourceRevision:'未提供')+'\n來源：'+(context.source||'手動資料包')+'\n資料包格式：v'+context.packageVersion+'\n影響範圍：'+(transferData.scope?.mode==='masters'?'指定 '+transferData.scope.masterIds.length+' 張主表及明細':'整個工作區資料包')+(context.sourceCommit?'\n來源提交：'+context.sourceCommit.slice(0,12):'')+(context.packageName?'\n資料包：'+context.packageName:''):'';
  const countBar=$('notes-transfer-counts');countBar.replaceChildren();countBar.hidden=!transferData?.counts;if(transferData?.counts)for(const [key,label] of Object.entries(labels)){const count=transferData.counts[key]||0;if(key==='removed'&&transferData.mode!=='clone')continue;const chip=button(label+' '+count,()=>{$('notes-transfer-filter').value=key;transferPage=0;renderTransfer();},'btn notes-diff-count');chip.setAttribute('aria-pressed',String(filter===key));chip.dataset.status=key;countBar.append(chip);}
  if(transferData){if(transferKind!=='import')for(const sheet of transferData.sheets||[])parent.append(el('p',sheet.name+' · '+sheet.count+' 筆','notes-sub'));for(const change of transferData.structure||[]){const details=el('details',undefined,'notes-schema-change');details.append(el('summary',change.status+change.kind+'：'+change.name));renderAudit(change.changes,details,true);parent.append(details);}}
  for(const record of records.slice(transferPage*100,transferPage*100+100)){
   if(!record.key){parent.append(el('p',record.sheet+' → '+record.title));continue;}
   const details=el('details',undefined,'notes-import-entry'),summary=el('summary',(labels[record.status]||'紀錄')+' · '+record.sheet+' → '+record.title+' · '+record.changeCount+' 項差異'+(record.versionFrom?' · 本機 v'+record.versionFrom+' → '+(record.versionTo?'v'+record.versionTo:'移除'):' · 新紀錄 v'+record.versionTo)),body=el('div');details.dataset.status=record.status;details.append(summary,body);let requested=false;
   details.addEventListener('toggle',async()=>{if(!details.open||requested)return;requested=true;const token=transferToken;body.textContent='正在讀取差異…';try{const result=await api.importDetails(token,record.key);if(token!==transferToken)return;body.replaceChildren(el('p',result.note,'notes-hint'));renderAudit(result.changes,body,result.status==='skipped'?'skip':true);}catch(error){if(token!==transferToken)return;body.textContent=String(error.message||error);$('notes-transfer-apply').disabled=true;$('notes-transfer-summary').textContent='無法讀取這次差異，請重新預覽後再確認。';}});parent.append(details);
  }
  if(transferData&&!records.length)parent.append(el('p',filter==='changes'?'沒有內容差異；可選「全部紀錄」查看相同的資料。仍可確認匯入以記住這份資料包。':'沒有符合篩選的紀錄。','notes-hint'));$('notes-transfer-page').textContent=`${transferPage+1} / ${pages}`;$('notes-transfer-prev').disabled=transferPage===0;$('notes-transfer-next').disabled=transferPage===pages-1;
 }
 function previewShared(name,mode=null,profileId){if(busy||gridEditing||openDialogs()&&!$('notes-share-dialog').open){callbacks.showToast('請先完成目前表單；共享更新提示會保留。');return Promise.resolve();}return run(()=>api.shareLoad(name,profileId)).then(result=>{if(!result)return;$('notes-share-dialog').close();window.favoritesUI.show('notes');openTransfer('import','all',mode||prefs().notesSharedImportMode,'shared',result.supportsMerge===true);$('notes-transfer-title').textContent='比較來源與本機資料';importChosen=true;$('notes-import-name').textContent=shareView.packageInfo({name:result.name}).title;$('notes-import-name').title=result.name;return previewTransfer();});}
 function currentShareProfile(){if(!loaded)return null;const current=currentSheet(),branch=M.masterTableTree(doc()).find(branch=>branch.master.id===current?.id||branch.children.some(child=>child.id===current?.id));if(!branch)return null;return {...(shareState?.profiles?.find(profile=>profile.id===branch.master.id)||{enabled:false,folder:null}),id:branch.master.id,name:branch.master.name};}
 function renderCurrentShare(){const profile=currentShareProfile();$('notes-share-current-settings').disabled=!profile;$('notes-share-current-info').textContent=profile?profile.name+' · '+(profile.folder||'尚未設定獨立共享路徑'):'選取主表以操作共享';$('notes-share-current-info').title=profile?.error||profile?.folder||'';for(const id of ['notes-share-quick-check','notes-share-quick-publish']){$(id).disabled=!profile?.enabled||Boolean(profile?.busy);$(id).title=profile?(profile.name+' · '+(profile.folder||'請先設定此主表路徑並啟用')):'先選取主表';}$('notes-share-quick-preview').hidden=!profile?.notice;$('notes-share-quick-preview').disabled=Boolean(profile?.busy);}
 function publishCurrentShare(){const profile=currentShareProfile();if(!profile?.enabled)return;if(busy||gridEditing||openDialogs()){callbacks.showToast('請先完成目前表單。');return;}const id=profile.id,branch=M.masterTableTree(doc()).find(item=>item.master.id===id),sheets=new Set([id,...(branch?.children||[]).map(sheet=>sheet.id)]),links=doc().records.filter(record=>sheets.has(record.sheetId)&&live(record)).reduce((count,record)=>count+record.fileLinks.length,0);confirm('發佈「'+profile.name+'」更新？','只發佈此主表及其明細。資料夾：'+profile.folder+'。包含筆記及 '+links+' 個檔案／資料夾路徑（明細一併發布）；不包含原始檔案。接收者須有路徑存取權。',()=>run(async()=>renderShare(await api.sharePublish(id))));}
 function renderShareScopes(value){if(scopeDirty||!loaded)return;const branches=M.masterTableTree(doc());for(const kind of ['publish','receive']){const config=value[kind+'Scope']||{mode:'all',masterIds:[]},root=$('notes-share-'+kind+'-masters');$('notes-share-'+kind+'-scope').value=config.mode;root.hidden=config.mode!=='masters';root.replaceChildren();scopeChecks[kind]=[];for(const branch of branches){const label=el('label',undefined,'check-row'),check=el('input');check.type='checkbox';check.checked=config.masterIds.includes(branch.master.id);check.addEventListener('change',()=>{scopeDirty=true;$('notes-share-scope-status').textContent='範圍尚未套用';});label.append(check,el('span',branch.master.name+' · '+branch.children.length+' 張明細'));root.append(label);scopeChecks[kind].push({id:branch.master.id,check});}for(const id of config.masterIds.filter(id=>!branches.some(branch=>branch.master.id===id)))root.append(el('p','原選主表已不存在：'+id+'；請重新選取。','notes-hint'));}}
 function shareSwitchBusy(value){return Boolean(value.busy||value.profiles?.some(profile=>profile.busy));}
 function renderPendingShare(value){
  const section=$('notes-share-pending'),list=$('notes-share-pending-list'),pending=window.shareReceiveUI?.pendingSources(value)||[];
  const locked=shareSwitchBusy(value);
  section.hidden=!pending.length;list.replaceChildren();$('notes-share-pending-busy').hidden=!locked;
  for(const source of pending){
   const selected=source.id===(value.profileId||'default');
   const row=el('article',undefined,'notes-share-pending-row'),summary=el('div'),actions=el('div',undefined,'notes-tools');
   const profile=value.profiles?.find(profile=>profile.id===source.id);
   const notice=profile?.notice||((value.profileId||'default')===source.id?value.notice:null);
   const sourceButton=button(source.name,()=>selectShareProfile(source.id),'btn btn-ghost');
   sourceButton.setAttribute('aria-pressed',String(selected));sourceButton.disabled=locked;
   summary.append(sourceButton,el('span',selected?'檢視中 · 有更新':'有更新','notes-share-pending-status'));
   const preview=button('預覽更新',()=>previewShared(notice.name,null,source.id),'btn btn-secondary');
   preview.disabled=locked||!notice?.name;preview.setAttribute('aria-label','預覽 '+source.name+' 的更新');
   actions.append(preview);
   row.dataset.selected=String(selected);
   const reason=el('p',source.reason||'有新的共享資料包。','notes-hint');
   row.append(summary,actions,reason);list.append(row);
  }
 }
 function renderShare(value){
  renderPendingShare(value);
  const profile=$('notes-share-profile');profile.replaceChildren();for(const entry of value.profiles||[{id:'default',name:'原有共用設定'}]){const option=el('option',entry.name+(entry.error?' · 請檢查':entry.pending?' · 有更新':entry.enabled?' · 已啟用':''));option.value=entry.id;profile.append(option);}profile.value=value.profileId||'default';profile.disabled=shareSwitchBusy(value);$('notes-share-scope-config').hidden=Boolean(value.profileId&&value.profileId!=='default');$('notes-share-profile-hint').textContent=value.profileId&&value.profileId!=='default'?'此主表及其明細使用獨立資料夾、來源 ID、接收紀錄與檢查間隔。更換資料夾只停用這一組，其他主表不變。':'保留原有共用設定。可改選主表設定獨立共享；啟用前請移除與其他啟用組別重疊的主表範圍。';

  renderShareScopes(value);if(inspectedShare&&!value.files?.some(file=>file.name===inspectedShare.name)){inspectedShare=null;$('notes-share-version').hidden=true;}$('notes-share-version-preview').disabled=!value.enabled||Boolean(value.busy);
  shareState=value;for(const id of ['notes-share-quick-check','notes-share-quick-publish']){$(id).disabled=!value.enabled||Boolean(value.busy);$(id).title=!value.enabled?'請先在共享設定選取資料夾並啟用':'只存取已設定的共享資料夾';}$('notes-share-quick').hidden=!prefs().notesShareQuickActions;$('notes-share-quick-preview').hidden=!value.enabled||value.receiveMode==='ignore'||!value.notice;$('notes-share-quick-preview').disabled=Boolean(value.busy);

  window.shareReceiveUI?.render(value);$('notes-share-device').textContent=value.deviceId||'—';
  const pendingCount=window.shareReceiveUI?.pendingSources(value).length||0;
  $('notes-share-open').textContent='共享資料包'+(pendingCount?' · '+pendingCount+' 組有更新':value.enabled&&value.total?' · '+value.total:'');$('notes-share-enabled').checked=value.enabled;$('notes-share-auto').checked=value.autoPublish;$('notes-share-interval').value=value.intervalMinutes;$('notes-share-folder').textContent=value.folder||'尚未選取資料夾';$('notes-share-auto').disabled=!value.enabled;$('notes-share-check').disabled=!value.enabled||value.busy;$('notes-share-publish').disabled=!value.enabled||value.busy;$('notes-share-enabled').disabled=!value.folder;$('notes-share-status').textContent=value.error||(!value.enabled?'已停用，不會檢查或發佈。':value.busy?'正在存取分享資料夾…':'已啟用 · '+(value.lastCheckAt?'上次檢查 '+new Date(value.lastCheckAt).toLocaleTimeString():'等待首次檢查')+' · '+value.total+' 份資料包');$('settings-notes-share-status').textContent=(value.anyEnabled??value.enabled)?'已啟用指定資料夾分享（可能經區域網路）':'共享資料包預設停用';$('app-connection-label').textContent=(value.anyEnabled??value.enabled)?'已啟用共享資料包 · 指定資料夾':'本機與指定內網檔案 · 封鎖網頁連線';
  const files=$('notes-share-files'),scope=$('notes-share-file-scope').value||'others';files.replaceChildren();let shown=0;for(const file of value.files||[]){const info=shareView.packageInfo(file,value.deviceId,value.followSource);if(scope==='others'&&info.own||scope==='followed'&&!info.followed)continue;shown++;const row=el('article',undefined,'notes-share-package'),head=el('div',undefined,'notes-share-package-head'),meta=el('div'),actions=el('div',undefined,'notes-tools');meta.append(el('strong',info.title),el('small',info.time,'notes-audit-meta'));if(value.notice?.name===file.name){row.dataset.pending='true';meta.append(el('span','待處理更新','notes-share-pending-status'));}actions.append(button('版本資訊',()=>inspectShareVersion(file.name),'btn btn-ghost'),button('比較並匯入',()=>previewShared(file.name),'btn btn-secondary'),button('複製到本機',()=>previewShared(file.name,'clone'),'btn btn-ghost'));for(const action of actions.children)action.disabled=!value.enabled||Boolean(value.busy);head.append(meta,actions);const details=el('details',undefined,'notes-package-details');details.append(el('summary','資料包資訊'),el('p',info.source?'來源 ID：'+info.source:'來源 ID 未提供','notes-hint'),el('code',file.name));row.append(head,details);files.append(row);}if(!shown)files.append(el('p',!value.enabled?'請展開共享設定，選取資料夾並啟用。':scope==='followed'&&!value.followSource?'尚未選定跟隨來源；可在共享設定選取。':value.files?.length?'此範圍沒有資料包；可切換為全部來源。':'尚無資料包；按「立即檢查」重新讀取。','notes-hint'));

  renderCurrentShare();
 }
 function publishShare(){if(busy||gridEditing||openDialogs()&&!$('notes-share-dialog').open){callbacks.showToast('請先完成目前表單。');return;}if(!shareState?.enabled)return;confirm('依設定範圍發佈資料包？',(shareState.publishScope?.mode==='masters'?'會發佈所選 '+shareState.publishScope.masterIds.length+' 張主表及其明細的有效紀錄。':'會發佈全部主表的有效紀錄。')+'包含筆記與位置名稱，可能包含聯絡資訊；已回收紀錄只附識別碼及回收時間。資料包不含回收紀錄內容、歷史或實體檔案。',()=>run(async()=>renderShare(await api.sharePublish())));}
 async function inspectShareVersion(name){const result=await run(()=>api.shareInspect(name));if(!result)return;inspectedShare=result;$('notes-share-version').hidden=false;const root=$('notes-share-version-info');root.replaceChildren(el('p','發布版本：'+(result.version?'#'+result.version:'舊包未記錄')+' · 資料修訂：'+(result.revision!==null?'r'+result.revision:'未提供')),el('p','來源：'+result.source,'notes-hint'),el('p','範圍：'+(result.scope.mode==='masters'?'指定主表':'全部主表')+' · '+result.records+' 筆有效紀錄'+(result.recycled?' · '+result.recycled+' 筆回收標記':'')));if(result.commit)root.append(el('p','提交 '+result.commit.id.slice(0,12)+' · '+(result.commit.parentCommitId?'上個提交 '+result.commit.parentCommitId.slice(0,12):'發布鏈起點'),'notes-audit-meta'));for(const master of result.masters)root.append(el('p',master.name+' · '+master.children+' 張明細'+(master.referenceOnly?'（外部參照結構，不接收紀錄）':''),'notes-hint'));root.append(el('p','可比較舊版本後再匯入；要完整回復該範圍請選來源複製，更新模式會保留本機獨有資料。匯入前先備份，套用較舊來源版本時會改為提醒。','notes-hint'));$('notes-share-version').scrollIntoView?.({block:'nearest'});}
 function showShareProfile(value){
  scopeDirty=false;inspectedShare=null;$('notes-share-version').hidden=true;
  renderShare(value);$('notes-share-settings').open=!value.enabled;
 }
 function selectShareProfile(id){
  if(id===shareState?.profileId)return;
  return run(async()=>{try{showShareProfile(await api.shareSelect(id));}catch(error){renderShare(await api.shareStatus());throw error;}});
 }
 async function openShare(profileId,{selectPending=false}={}){
  if(!loaded)await refresh();
  if(busy||gridEditing||openDialogs()){callbacks.showToast('請先完成目前表單；共享更新提示會保留。');return;}
  return run(async()=>{
   let value=await api.shareStatus();
   const pending=window.shareReceiveUI?.pendingSources(value)||[];
   const id=selectPending?(pending.find(source=>source.id===profileId)?.id||pending.find(source=>source.id===value.profileId)?.id||pending[0]?.id):profileId;
   if(typeof id==='string'&&(!selectPending||id!==value.profileId)&&!shareSwitchBusy(value)){
    try{value=await api.shareSelect(id);}
    catch(error){if(!selectPending)throw error;value=await api.shareStatus();}
   }
   showShareProfile(value);$('notes-share-dialog').showModal();
  });
 }
 function renderToolControls(){
  const select=$('notes-saved-views'),prior=select.value;select.replaceChildren();const empty=el('option','載入檢視…');empty.value='';select.append(empty);for(const item of tools.views){const option=el('option',item.name);option.value=item.id;option.title=item.name;select.append(option);}select.value=prior;
  const date=$('notes-date-field'),chosen=date.value;date.replaceChildren();for(const [id,label] of [['','所有日期欄位'],['updatedAt','修改日期'],...(currentSheet()?.fields||[]).filter(field=>field.type==='date').map(field=>[field.id,field.label])]){const option=el('option',label);option.value=id;date.append(option);}date.value=chosen;if(!date.value)date.value='';
 }
 let activeView=null;
 function currentView(){
  return tools.views?.find(v=>v.id===activeView&&v.state.sheetId===sheetId&&v.state.masterId===masterId);
 }
 function clearView(){
  clearSearch();columnSort=null;$('notes-sort').value='updated';
  if(sheetId)window.settingsUI.update(statusPatch(T.normalizeFilter()));
  render();
 }
 function viewState(){return {query:$('notes-search').value,scope:searchScope(),areaId,masterId,sheetId,tag:$('notes-tag-filter').value,sort:$('notes-sort').value==='title'?'title':'updated',sortKey:activeSort().key,sortDirection:activeSort().direction,mode:viewMode(),statusFilter:prefs().notesStatusFilters?.[sheetId]||T.normalizeFilter(),updatedFrom:$('notes-updated-from').value,updatedTo:$('notes-updated-to').value,dateField:$('notes-date-field').value,due:$('notes-due').value||'all'};}
 function applyView(item,{restoreMode=true}={}){const saved=item.state;if(saved.sheetId&&(!sheetMap.has(saved.sheetId)||sheetMap.get(saved.sheetId).deletedAt)||saved.masterId&&(!recordMap.has(saved.masterId)||!live(recordMap.get(saved.masterId)))||!['all','ungrouped'].includes(saved.areaId)&&!doc().areas.some(area=>area.id===saved.areaId)){status('此檢視的表格或群組已不存在，請重新建立。',true);return;}if(item.id)activeView=item.id;searchUsesDefault=false;areaId=saved.areaId;masterId=saved.masterId;sheetId=saved.sheetId;recordId=null;trash=false;clearChecks();page=0;$('notes-search-scope').value=saved.scope;$('notes-global-search').checked=saved.scope!=='sheet';$('notes-search').value=saved.query;$('notes-tag-filter').value=saved.tag;$('notes-sort').value=saved.sort;columnSort=saved.sortKey?{key:saved.sortKey,direction:saved.sortDirection||'asc',sheetId:saved.sheetId,scope:saved.scope}:null;$('notes-due').value=saved.due;$('notes-updated-from').value=saved.updatedFrom||'';$('notes-updated-to').value=saved.updatedTo||'';window.settingsUI.update({...(restoreMode?viewModePatch(saved.mode):{}),...(sheetId?statusPatch(saved.statusFilter||T.normalizeFilter()):{})});render();$('notes-date-field').value=saved.dateField;renderTable();status('已套用檢視：'+item.name);}
 function renderToolLists(){for(const [kind,id] of [['views','notes-view-list-items'],['templates','notes-custom-template-items']]){const parent=$(id);parent.replaceChildren();for(const item of tools[kind]){const row=el('div',undefined,'notes-file-row');row.append(el('span',item.name),button('移除',()=>run(async()=>{tools=await api.removeTool(kind,item.id);renderToolLists();renderToolControls();})));parent.append(row);}if(!tools[kind].length)parent.append(el('p','尚未儲存','notes-hint'));}$('notes-tool-save-template').disabled=!area();}
 function organizeCount(){
  for(const root of organizeChecks.filter(item=>item.role==='master')){const children=organizeChecks.filter(item=>item.parentId===root.id);if(root.check.checked&&children.some(item=>!item.check.checked))root.check.checked=false;root.check.indeterminate=!root.check.checked&&children.some(item=>item.check.checked);}
  const selected=organizeChecks.filter(item=>item.check.checked),masters=selected.filter(item=>item.role==='master').length,records=(organizeDocument||doc()).records.filter(record=>selected.some(item=>item.id===record.sheetId)&&!record.deletedAt).length;
  $('notes-organize-count').textContent='已選 '+masters+' 張主表、'+(selected.length-masters)+' 張明細表，共 '+records+' 筆有效紀錄';$('notes-organize-sheets').disabled=!selected.length;
 }
 function openOrganize(){
  if(busy)return;organizeRevision=state.revision;organizeDocument=M.clone(doc());organizeChecks=[];const parent=$('notes-organize-items');parent.replaceChildren();
  for(const branch of M.masterTableTree(doc())){const section=el('section',undefined,'notes-organize-group');for(const [index,sheet] of [branch.master,...branch.children].entries()){const label=el('label',undefined,'check-row'+(index?' notes-organize-child':'')),check=el('input');check.type='checkbox';check.setAttribute('aria-label',(index?'明細表：':'主表及明細：')+sheet.name);check.addEventListener('change',()=>{if(!index)for(const item of organizeChecks.filter(item=>item.parentId===sheet.id))item.check.checked=check.checked;organizeCount();});label.append(check,el(index?'span':'strong',(index?'↳ ':'')+sheet.name+' · '+doc().records.filter(record=>record.sheetId===sheet.id&&!record.deletedAt).length+' 筆'));section.append(label);organizeChecks.push({kind:'sheet',role:index?'detail':'master',parentId:index?branch.master.id:null,id:sheet.id,version:sheet.version,check});}parent.append(section);}
  if(!organizeChecks.length)parent.append(el('p','沒有可管理的表格。','notes-hint'));organizeCount();$('notes-organize-dialog').showModal();
 }

 async function navigate(){if(!api.navigation||busy||openDialogs()||gridEditing||document.querySelector?.('dialog[open]'))return;if(!loaded)await refresh();const target=await api.navigation();if(!target)return;if(target.home){window.favoritesUI.show('notes');return;}if(target.newRecordSheetId||target.openSheetId){const id=target.newRecordSheetId||target.openSheetId,sheet=sheetMap.get(id);if(!sheet||sheet.deletedAt){status('快捷動作表格已移除',true);return;}areaId=sheet.areaId||'ungrouped';masterId=target.masterId||null;sheetId=sheet.id;recordId=null;clearSearch();window.favoritesUI.show('notes');render();if(target.newRecordSheetId)editRecord(null,sheet.id);return;}if(target.newMasterSheetId){const sheet=sheetMap.get(target.newMasterSheetId),owner=doc().areas.find(area=>area.masterSheetId===sheet?.id);if(!sheet||sheet.deletedAt||!owner)return;areaId=owner.id;masterId=null;sheetId=sheet.id;clearSearch();window.favoritesUI.show('notes');render();editRecord(null,sheet.id);return;}const record=recordMap.get(target.recordId);if(!record||!live(record)){status('主紀錄已移除',true);return;}window.favoritesUI.show('notes');chooseRecord(record.id);if(target.editRecord){editRecord(record,record.sheetId);return;}if(target.sheetId){const sheet=sheetMap.get(target.sheetId);if(sheet&&!sheet.deletedAt&&M.parentField(doc(),sheet)?.targetSheetId===record.sheetId){sheetId=sheet.id;clearSearch();render();editRecord(null,sheet.id);}}}
 function invalidateTable(){tabularRequest++;tabularToken=null;$('notes-table-apply').disabled=true;$('notes-table-status').textContent='來源或設定有變更，請重新預覽。';}
 function renderTableMapping(){invalidateTable();const sheet=sheetMap.get(tabularContext.sheetId),root=$('notes-table-mapping');root.replaceChildren();tabularMap=[];const suggested=M.suggestMapping(sheet,tabularSource,$('notes-table-header').checked),columns=Math.max(0,...tabularSource.map(row=>row.length));for(let i=0;i<columns;i++){const label=el('label',undefined,'field'),select=el('select'),heading=$('notes-table-header').checked?tabularSource[0]?.[i]:null;label.append(el('span',(i+1)+'. '+(heading||'來源第 '+(i+1)+' 欄')));for(const [id,name] of [['','略過'],['title',sheet.name==='聯絡人'?'姓名（必填）':'標題／名稱（必填）'],['notes','筆記'],['tags','分類標籤'],['fileLinks','相關檔案／資料夾（附件）'],...sheet.fields.filter(field=>field.type!=='relation').map(field=>[field.id,field.label])]){const option=el('option',name);option.value=id;select.append(option);}select.value=suggested[i]||'';select.addEventListener('change',invalidateTable);label.append(select);root.append(label);tabularMap.push(select);}$('notes-table-preview').replaceChildren();}
 function setTableRows(rows){tabularSource=M.tabularRows(rows);renderTableMapping();}
 function openTabular(text=''){if(busy||openDialogs())return;if(!currentSheet()||trash||searchScope()!=='sheet'||needsParent()){status('請先選擇表格及所屬主檔，再建立資料。',true);return;}gridEditing=false;tabularContext={sheetId,masterId,revision:state.revision};tabularSource=[];tabularSheets=[];tabularMap=[];$('notes-table-text').value=text;$('notes-table-format').value='tsv';$('notes-table-header').checked=true;$('notes-table-intranet').checked=false;$('notes-table-date-format').value='ymd';$('notes-table-sheet').hidden=true;$('notes-table-source').textContent='';$('notes-table-warning').textContent='';$('notes-table-context').textContent='新增至：'+currentSheet().name+(masterId?' ／ 主檔：'+recordMap.get(masterId).title:'');$('notes-table-mapping').replaceChildren();$('notes-table-preview').replaceChildren();invalidateTable();$('notes-table-dialog').showModal();if(text)try{setTableRows(M.parseTSV(text,{limit:50000}));}catch(error){$('notes-table-status').textContent=error.message;}$('notes-table-text').focus();}
 function gridDestination(recordId,fieldId,fields,key,backward){const rows=list(),row=rows.findIndex(record=>record.id===recordId),col=fields.findIndex(field=>field.id===fieldId),direction=backward?-1:1,mode=key==='Tab'?'next':prefs().notesGridEnter;if(mode==='stay')return {recordId,fieldId};let index=row*fields.length+col+(mode==='down'?fields.length:1)*direction;index=Math.max(0,Math.min(rows.length*fields.length-1,index));return {recordId:rows[Math.floor(index/fields.length)]?.id||recordId,fieldId:fields[index%fields.length]?.id||fieldId};}
 function focusGrid(target,editNext=false){const index=list().findIndex(record=>record.id===target.recordId);if(index<0)return;page=Math.floor(index/pageSize());renderTable();const cell=gridCells.find(node=>node.dataset.recordId===target.recordId&&node.dataset.fieldId===target.fieldId);if(!cell)return;for(const node of gridCells)node.tabIndex=-1;cell.tabIndex=0;cell.focus();focusedRecordId=target.recordId;renderCurrent();if(editNext)cell.startEdit?.();}
 function renderGrid(records){
  const parent=$('notes-table'),hint=el('p','輸入後按 Enter／Tab：有修改時儲存，再依設定移動；未修改不重複寫入。Shift 反向、Esc 取消；多行文字 Shift+Enter 換行。貼上預設建立新紀錄，關聯、多選與清單類欄位用完整表單。','notes-grid-hint'),table=el('table'),head=el('thead'),header=el('tr'),body=el('tbody'),fields=[{id:'title',label:currentSheet().name==='聯絡人'?'姓名':'標題／名稱',type:'text'},...currentSheet().fields.filter(field=>!masterId||field.id!==M.parentField(doc(),currentSheet())?.id)];gridCells=[];table.setAttribute('role','grid');table.setAttribute('aria-label',currentSheet().name+'儲存格');header.append(el('th',modern()?'':'#'));
  if(modern())header.append(el('th','開啟紀錄'));
  for(const field of fields)header.append(sortHeader(modern()&&field.id==='title'?'標題 · 可編輯':field.label,field.id));
  if(modern())header.append(sortHeader('更新日期','updatedAt'),el('th','操作'));
  head.append(header);table.append(head);
  const paste=(event,row,col)=>{if(event.target&&event.target.tagName&&['INPUT','TEXTAREA','SELECT'].includes(event.target.tagName))return;event.preventDefault();event.stopPropagation?.();if(($('notes-grid-paste-mode').value||'create')==='create'){openTabular(event.clipboardData.getData('text/plain'));return;}try{const rows=M.parseTSV(event.clipboardData.getData('text/plain')),entries=[];for(let y=0;y<rows.length;y++)for(let x=0;x<rows[y].length;x++){if(!records[row+y]||!fields[col+x])throw new Error('貼上範圍超出目前頁面／欄位');const field=fields[col+x];M.gridValue(field,rows[y][x]);entries.push({recordId:records[row+y].id,fieldId:field.id,value:rows[y][x]});}const revision=state.revision;confirm('貼上 '+entries.length+' 個儲存格？',entries.slice(0,8).map(entry=>recordMap.get(entry.recordId).title+'：'+entry.value.slice(0,80)).join('\n')+'\n確認後整批儲存，失敗不會部分寫入；可從修改歷史還原。',()=>run(async()=>{clearChecks();return api.saveCells(entries,revision);},'已貼上儲存格'));}catch(error){status(error.message,true);}};
  records.forEach((record,rowIndex)=>{const row=el('tr'),number=el('td'),chip=el('span','目前','notes-current-chip');const check=recordCheckbox(record);number.append(check,el('span',String(page*pageSize()+rowIndex+1)),chip);
   number.addEventListener('click',event=>recordClick(record,event,modern()?openCard:openGridOverview));row.append(number);
   if(modern()){
    const link=el('td');link.append(W.button(null,record.title,()=>openCard(record.id)));row.append(link);
   }
   bindRecordKeys(row,record,modern()?openCard:chooseRecord);recordRows.set(record.id,{row,chip,check});fields.forEach((field,colIndex)=>{const value=field.id==='title'?record.title:display(field,record.values[field.id]),cell=el('td',value),index=gridCells.length;cell.dataset.recordId=record.id;cell.dataset.fieldId=field.id;cell.tabIndex=index===0?0:-1;cell.title=value;paintChoices(cell,field,record.values[field.id]);cell.setAttribute('role','gridcell');cell.setAttribute('aria-label',record.title+' · '+field.label);gridCells.push(cell);
   const select=()=>{if(activeGridEditor){activeGridEditor.focus();return;}for(const node of gridCells)node.tabIndex=-1;cell.tabIndex=0;cell.focus();focusedRecordId=record.id;renderCurrent();};
   const edit=(initial,replace=false)=>{if(busy)return;if(activeGridEditor){activeGridEditor.focus();return;}if(formOnly(field.type)){editRecord(record,record.sheetId);return;}gridEditing=true;const input=el(['select','checkbox'].includes(field.type)?'select':field.type==='longtext'?'textarea':'input');if(['select','checkbox'].includes(field.type)){for(const optionValue of field.type==='checkbox'?['false','true']:['',...field.options]){const option=el('option',optionValue||'—');option.value=optionValue;input.append(option);}}else if(field.type==='longtext'){input.rows=3;input.maxLength=20000;}else{input.type=field.type==='number'?'number':field.type==='date'?'date':'text';input.maxLength=field.id==='title'?200:2000;if(field.type==='number')input.step='any';}const original=field.type==='checkbox'?String(Boolean(record.values[field.id])):String(field.id==='title'?record.title:record.values[field.id]??'');input.value=replace&&!['select','checkbox'].includes(field.type)?String(initial||''):original;input.setAttribute('aria-label',field.label);activeGridEditor=input;cell.replaceChildren(input);input.focus();input.addEventListener('click',event=>event.stopPropagation());input.addEventListener('keydown',async event=>{event.stopPropagation();if(event.isComposing||event.keyCode===229||busy)return;if(event.key==='Escape'){event.preventDefault();gridEditing=false;activeGridEditor=null;focusGrid({recordId:record.id,fieldId:field.id});return;}if(!['Enter','Tab'].includes(event.key)||event.key==='Enter'&&event.shiftKey&&field.type==='longtext')return;event.preventDefault();if(event.key==='Tab'&&prefs().notesGridTab===false){status('請按 Enter 儲存或 Esc 取消，再離開此格。');return;}const target=gridDestination(record.id,field.id,fields,event.key,event.shiftKey),continueEdit=prefs().notesGridEditNext&&target.recordId!==undefined&&(target.recordId!==record.id||target.fieldId!==field.id)&&!formOnly(fields.find(item=>item.id===target.fieldId)?.type);if(input.value===original){gridEditing=false;activeGridEditor=null;focusGrid(target,continueEdit);return;}input.disabled=true;const result=await run(async()=>{const saved=await api.saveCells([{recordId:record.id,fieldId:field.id,value:input.value}],state.revision);gridEditing=false;activeGridEditor=null;focusedRecordId=record.id;clearChecks();return saved;},'已儲存儲存格');if(result)focusGrid(target,continueEdit);else{input.disabled=false;input.focus();}});};
   cell.startEdit=()=>{if(!formOnly(field.type))edit();};cell.addEventListener('click',event=>{if(!window.tableSelection?.control(event||{})){

    recordClick(record,event,openGridOverview);select();
   }});cell.addEventListener('dblclick',event=>{if(!window.tableSelection?.modifier(event||{}))edit();});cell.addEventListener('compositionstart',event=>{if(event.target===cell&&!formOnly(field.type)&&!['select','checkbox'].includes(field.type))edit('',true);});cell.addEventListener('copy',event=>{if(event.target===cell){event.clipboardData.setData('text/plain',M.structured.isType(field.type)&&value?JSON.stringify(record.values[field.id]):value);event.preventDefault();}});cell.addEventListener('paste',event=>paste(event,rowIndex,colIndex));cell.addEventListener('keydown',event=>{if(event.target&&event.target!==cell)return;if(event.key==='Process'||event.keyCode===229){if(!formOnly(field.type)&&!['select','checkbox'].includes(field.type))edit('',true);return;}if(event.isComposing||gridEditing)return;if(event.key==='Enter'||event.key==='F2'){event.preventDefault();edit();return;}if(event.key==='Tab'&&prefs().notesGridTab!==false){event.preventDefault();focusGrid(gridDestination(record.id,field.id,fields,'Tab',event.shiftKey));return;}if(!event.ctrlKey&&!event.metaKey&&!event.altKey&&event.key?.length===1&&!formOnly(field.type)){event.preventDefault();edit(event.key,true);return;}if(event.key==='Backspace'||event.key==='Delete'){if(!formOnly(field.type)&&!['select','checkbox'].includes(field.type)){event.preventDefault();event.stopPropagation();edit('',true);}return;}const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-fields.length,ArrowDown:fields.length}[event.key];if(delta!==undefined&&gridCells[index+delta]){event.preventDefault();const next=gridCells[index+delta];focusGrid({recordId:next.dataset.recordId,fieldId:next.dataset.fieldId});}});row.append(cell);});
   if(modern()){
    const commands=el('td');
    commands.append(W.button('view','',()=>{if(!navigationBlocked())showRecordOverview(record.id);},'查看總覽'),W.button('edit','',()=>editRecord(record,record.sheetId),'編輯紀錄'));
    row.append(el('td',record.updatedAt.slice(0,10)),commands);
   }
   body.append(row);
  });table.append(body);parent.append(hint,table);
 }

 const cardDisplayControls={notesCardShowType:'type',notesCardShowContext:'context',notesCardShowParent:'parent',notesCardShowRelations:'relations',notesCardShowNotes:'notes',notesCardShowTags:'tags',notesCardShowDate:'date',notesCardShowLinks:'links',notesCardShowEmptyLinks:'empty-links'};
 const cardPositions=[['left','名稱左側'],['right','名稱右側'],['below','名稱下方'],['footer','卡片底部']];
 let cardFieldPositions={},cardDrag;
 function finishCardDrag(){
  cardDrag=null;
  $('notes-card-preview').dataset.placingValue='false';
 }
 function bindCardDragSource(control,id,kind){
  control.draggable=true;
  control.addEventListener('dragstart',event=>{
   cardDrag={id,kind};
   event.dataTransfer.setData('text/plain',id);
   event.dataTransfer.effectAllowed='move';
   $('notes-card-preview').dataset.placingValue=String(kind==='value');
  });
  control.addEventListener('dragend',finishCardDrag);
 }
 function bindCardDrop(target,id,position){
  const accepted=()=>position?cardDrag?.kind==='value':cardDrag?.kind==='order'&&cardDrag.id!==id;
  target.addEventListener('dragover',event=>{if(accepted()){event.preventDefault();event.dataTransfer.dropEffect='move';}});
  target.addEventListener('drop',event=>{
   if(!accepted())return;
   event.preventDefault();
   const from=cardChecks.findIndex(item=>item.id===cardDrag.id),to=cardChecks.findIndex(item=>item.id===id);
   finishCardDrag();
   if(from<0||!position&&to<0)return;
   const item=cardChecks[from];
   if(position)cardFieldPositions[item.id]=position;
   else{cardChecks.splice(from,1);cardChecks.splice(to,0,item);}
   drawCardFieldRows();renderCardPreview();item.check.focus();
  });
 }
 function renderCardPreview(){
  const sheet=sheetMap.get($('notes-card-sheet').value),preview=$('notes-card-preview');
  preview.replaceChildren();
  if(!sheet)return;
  const record=recordMap.get(focusedRecordId);
  const sample=record?.sheetId===sheet.id&&live(record)?record:doc().records.find(item=>item.sheetId===sheet.id&&live(item));
  const selected=cardChecks.filter(item=>item.check.checked).map(item=>item.id);
  const fields=orderedCardFields(sheet,selected,$('notes-card-show-relations').checked);
  const card=el('div',undefined,'notes-card notes-card-preview-card');
  const options=prefs(),footerFields=cardFooterFields(fields,sheet,cardFieldPositions,options);
  const statusId=cardStatusField(sheet,options)?.id;
  const headerStatus=footerFields.find(field=>field.id===statusId&&!cardFieldPositions[field.id]);
  if(headerStatus)appendCardFooterFields(card,[headerStatus],sample,statusId,true);
  card.append(el('strong',sample?.title||'紀錄標題','notes-card-title'));
  const bodyFields=fields.filter(field=>!footerFields.includes(field));
  if(bodyFields.length)card.append(cardFieldList(bodyFields,sample,$('notes-card-value-position').value,{preview:true,positions:cardFieldPositions}));
  const footer=el('div',undefined,'notes-card-footer'),meta=el('div',undefined,'notes-card-meta');
  if($('notes-card-show-date').checked)meta.append(el('small',sample?.updatedAt.slice(0,10)||'修改日期'));
  appendCardFooterFields(meta,footerFields.filter(field=>field!==headerStatus),sample,statusId,true);
  if(meta.children.length){footer.append(meta);card.append(footer);}
  if(!fields.length)card.append(el('small','目前未顯示資料欄位。','notes-hint'));
  preview.append(card);
  if(bodyFields.length){
   const targets=el('div',undefined,'notes-card-position-targets');
   targets.setAttribute('aria-hidden','true');
   for(const [position,label] of cardPositions){
    const target=el('span',label);target.dataset.position=position;bindCardDrop(target,null,position);targets.append(target);
   }
   preview.append(targets);
  }
 }
 function drawCardFieldRows(){
  const parent=$('notes-card-fields'),statusId=cardStatusField(sheetMap.get($('notes-card-sheet').value),prefs())?.id;
  parent.replaceChildren();
  if(!cardChecks.length)parent.append(el('p','此表格尚無自訂欄位。','notes-hint'));
  for(const [index,item] of cardChecks.entries()){
   const row=el('div',undefined,'notes-card-field-setting'),label=el('label',undefined,'check-row');
   label.append(item.check,el('span',item.label));
   const grip=el('span','⠿','notes-card-field-grip');
   grip.title='拖曳調整 '+item.label;grip.setAttribute('aria-hidden','true');
   bindCardDragSource(grip,item.id,'order');bindCardDrop(row,item.id);
   row.append(grip,label);
   for(const [delta,title,mark] of [[-1,'上移','↑'],[1,'下移','↓']]){
    const next=index+delta;
    const move=button(mark,()=>{
     if(next<0||next>=cardChecks.length)return;
     [cardChecks[index],cardChecks[next]]=[cardChecks[next],cardChecks[index]];
     drawCardFieldRows();renderCardPreview();item.check.focus();
    });
    move.setAttribute('aria-label',title+' '+item.label);
    move.disabled=next<0||next>=cardChecks.length;
    row.append(move);
   }
   const placement=el('select');placement.setAttribute('aria-label',item.label+'的值位置');
   for(const [position,text] of [['',item.id===statusId?'預設（卡片頂部）':'依表格'],...cardPositions]){
    const option=el('option',text);option.value=position;placement.append(option);
   }
   placement.value=cardFieldPositions[item.id]||'';
   placement.addEventListener('change',()=>{
    if(placement.value)cardFieldPositions[item.id]=placement.value;else delete cardFieldPositions[item.id];
    renderCardPreview();
   });
   row.append(placement);parent.append(row);
  }
 }
 function renderCardFields(){
  finishCardDrag();
  const sheet=sheetMap.get($('notes-card-sheet').value),options=prefs(),selected=options.notesCardFields[sheet?.id];
  cardFieldPositions={...options.notesCardFieldPositions?.[sheet?.id]};
  const chosen=orderedCardFields(sheet||{fields:[]},selected,true);
  const statusField=cardStatusField(sheet,options);
  const automatic=chosen.filter(field=>field.id!==statusField?.id).slice(0,3).map(field=>field.id);
  if(statusField)automatic.push(statusField.id);
  const order=Array.isArray(selected)?[...chosen,...sheet.fields.filter(field=>!selected.includes(field.id))]:sheet?.fields||[];
  cardChecks=order.map(({id,label})=>{
   const check=el('input');
   check.type='checkbox';check.checked=(selected||automatic).includes(id);
   check.addEventListener('change',renderCardPreview);
   return {id,label,check};
  });
  $('notes-card-value-position').value=options.notesCardValuePositions[sheet?.id]||'right';
  drawCardFieldRows();renderCardPreview();
  $('notes-card-status').textContent=Array.isArray(selected)?'此表格使用自訂欄位。':'此表格自動顯示狀態及前三個有值的一般欄位。';
 }
 let inheritedCardSize=false;
 function loadCardLayout(inherit=false){
  const options=prefs(),sheet=sheetMap.get($('notes-card-sheet').value);
  const table=modern()&&options.notesWorkspace?.tables?.[sheet?.id];
  inheritedCardSize=inherit;
  const button=$('notes-card-inherit');
  button.hidden=!modern();
  button.setAttribute('aria-pressed',String(inherit||!table?.layout&&!table?.width));
  $('notes-card-width-mode').value=(!inherit&&table?.layout)||options.notesCardWidthMode;
  $('notes-card-max-width').value=String((!inherit&&table?.width)||options.notesCardMaxWidth);
 }
 async function openCardSettings(){
  if(!loaded)await refresh();
  if(busy||openDialogs())return;
  const select=$('notes-card-sheet');
  select.replaceChildren();
  for(const sheet of doc().sheets.filter(sheet=>!sheet.deletedAt)){
   const option=el('option',(doc().areas.find(area=>area.id===sheet.areaId)?.name||'未分組')+' ／ '+sheet.name);
   option.value=sheet.id;select.append(option);
  }
  select.value=sheetMap.get(sheetId)&&!sheetMap.get(sheetId).deletedAt?sheetId:doc().sheets.find(sheet=>!sheet.deletedAt)?.id||'';
  const options=prefs();
  loadCardLayout();
  $('notes-card-height').value=String(options.notesCardHeight);
  for(const [key,id] of Object.entries(cardDisplayControls))$('notes-card-show-'+id).checked=options[key];
  renderCardFields();$('notes-card-dialog').showModal();
 }
 function initCardSettings(){
  $('notes-card-auto').addEventListener('click',()=>{$('notes-card-height').value='0';});
  $('notes-card-compact').addEventListener('click',()=>{
   $('notes-card-height').value='140';
   for(const [key,id] of Object.entries(cardDisplayControls))$('notes-card-show-'+id).checked=key==='notesCardShowTags';
   renderCardPreview();
   $('notes-card-status').textContent='精簡預設：140 px，只保留標題、自訂欄位與標籤；按套用保存。';
  });
  closeOnCommand($('notes-sheet-options'));
  closeOnCommand($('notes-view-actions'));
  $('notes-use-auto').addEventListener('click',()=>{
   if(modern())W.saveTable({layout:'auto'});else window.settingsUI.update({notesCardWidthMode:'auto'});
   $('notes-sheet-options').hidePopover?.();
  });
  $('notes-card-config').addEventListener('click',openCardSettings);
  $('notes-card-footer-close').addEventListener('click',()=>$('notes-card-footer-dialog').close());
  $('notes-card-show-date').addEventListener('change',renderCardPreview);
  $('notes-card-sheet').addEventListener('change',()=>{loadCardLayout();renderCardFields();});
  $('notes-card-inherit').addEventListener('click',()=>{loadCardLayout(true);renderCardPreview();});
  for(const id of ['notes-card-width-mode','notes-card-max-width'])$(id).addEventListener('input',()=>{
   inheritedCardSize=false;$('notes-card-inherit').setAttribute('aria-pressed','false');
  });
  $('notes-card-value-position').addEventListener('change',renderCardPreview);
  $('notes-card-show-relations').addEventListener('change',renderCardPreview);
  $('notes-card-cancel').addEventListener('click',()=>{$('notes-card-dialog').close();render();});
  $('notes-card-apply').addEventListener('click',()=>{
   const id=$('notes-card-sheet').value;
   if(!sheetMap.has(id))return;
   const width=Number($('notes-card-max-width').value),height=Number($('notes-card-height').value);
   if(!Number.isFinite(width)||width<240||width>720){$('notes-card-status').textContent='寬度上限請填 240–720 px。';return;}
   if(!Number.isFinite(height)||height!==0&&(height<120||height>600)){$('notes-card-status').textContent='高度請輸入 0（自動）或 120–600 px。';return;}
   const table={...prefs().notesWorkspace?.tables?.[id]};
   if(inheritedCardSize){delete table.width;delete table.layout;}
   else{
    if(table.width!==undefined||Math.round(width)!==prefs().notesCardMaxWidth)table.width=Math.round(width);
    if(table.layout!==undefined||$('notes-card-width-mode').value!==prefs().notesCardWidthMode)table.layout=$('notes-card-width-mode').value;
   }
   const forExistingSheets=(map={})=>Object.fromEntries(Object.entries(map).filter(([key])=>sheetMap.has(key)));
   window.settingsUI.update({
    ...(modern()?{notesWorkspace:{...W.config(),tables:{...W.config().tables,[id]:table}}}:{notesCardWidthMode:$('notes-card-width-mode').value,notesCardMaxWidth:Math.round(width)}),notesCardHeight:Math.round(height),
    ...Object.fromEntries(Object.entries(cardDisplayControls).map(([key,id])=>[key,$('notes-card-show-'+id).checked])),
    notesCardFields:{...forExistingSheets(prefs().notesCardFields),[id]:cardChecks.filter(item=>item.check.checked).map(item=>item.id)},
    notesCardValuePositions:{...forExistingSheets(prefs().notesCardValuePositions),[id]:$('notes-card-value-position').value},
    notesCardFieldPositions:{...forExistingSheets(prefs().notesCardFieldPositions),[id]:Object.fromEntries(cardChecks.filter(item=>cardFieldPositions[item.id]).map(item=>[item.id,cardFieldPositions[item.id]]))}
   });
   $('notes-card-status').textContent='已儲存卡片版面與此表格的顯示欄位。';
  });
  $('notes-card-reset').addEventListener('click',()=>{
   const id=$('notes-card-sheet').value,fields={...prefs().notesCardFields},positions={...prefs().notesCardValuePositions},fieldPositions={...prefs().notesCardFieldPositions};
   delete fields[id];delete positions[id];delete fieldPositions[id];
   window.settingsUI.update({notesCardFields:fields,notesCardValuePositions:positions,notesCardFieldPositions:fieldPositions});renderCardFields();
  });
  $('notes-card-dialog').addEventListener('close',()=>{if(loaded)render();});
 }
 function applySearchDefault(){const scope=$('notes-search').value.trim()?prefs().notesSearchScope:'sheet';$('notes-search-scope').value=scope==='master'&&!masterId?'sheet':scope;$('notes-global-search').checked=$('notes-search-scope').value!=='sheet';}
 function recordDirectPaths(){
  return [...new Set([...directLinks.map(link=>link.path),...$('notes-direct-paths').value.split(/\r?\n/).map(path=>path.trim()).filter(Boolean)])];
 }
 function dropPathKey(path){return /^(?:[a-z]:[\\/]|[\\/]{2})/i.test(path)?path.replaceAll('/','\\').toLowerCase():path;}
 function renderDropTransfer(){
  const count=recordDirectPaths().filter(path=>droppedRecordPaths.has(dropPathKey(path))).length;
  $('notes-drop-transfer').hidden=!count&&(!modern()||$('w-add-menu').hidden);
  $('notes-drop-transfer-hint').textContent=!count?'選取檔案或資料夾後，儲存時套用。':$('notes-drop-mode').value==='link'
   ?`已選取 ${count} 個項目，儲存後會連結原位置。`
   :`已選取 ${count} 個項目，儲存時會${$('notes-drop-mode').value==='move'?'移動':'複製'}到此表格的附件資料夾。`;
 }
 function stageRecordPaths(paths){
  if(busy)return;
  const input=$('notes-direct-paths'),unique=new Set([...input.value.split(/\r?\n/).map(line=>line.trim()).filter(Boolean),...paths]);
  if(unique.size+directLinks.length+unlinkedPaths.length+selectedFavorites.size>100)throw new Error('每筆最多 100 個位置');
  for(const path of paths)droppedRecordPaths.add(dropPathKey(path));
  if(modern())W.showPaths();
  window.studioFileDrop.append(input,paths);
  renderDropTransfer();setFormTab('links');$('notes-drop-mode').focus();
 }
 function dropRecord(paths){
  if(busy||gridEditing||openDialogs())throw new Error('請先完成目前編輯');
  if(!loaded||$('notes-new-record').disabled||!currentSheet()||trash)throw new Error('請先選擇可新增紀錄的表格，明細表需先選擇主紀錄');
  if(paths.length>100||paths.join('\n').length>409600||paths.some(path=>/[\r\n]/.test(path)))throw new Error('每筆最多 100 個位置，且須符合路徑欄位長度上限');
  editRecord();
  if($('notes-record-dialog').open)stageRecordPaths(paths);
 }
 function chooseShareFolder(filepath){return run(async()=>{const result=await api.shareChoose(undefined,filepath);if(!result.canceled)renderShare(result);});}
 function loadTableFile(filepath){return run(async()=>{const result=await api.chooseTableFile(filepath);if(result.canceled)return;invalidateTable();tabularSheets=result.sheets;const select=$('notes-table-sheet');select.replaceChildren();tabularSheets.forEach((sheet,index)=>{const option=el('option',sheet.name);option.value=String(index);select.append(option);});select.value='0';select.hidden=false;$('notes-table-text').value='';$('notes-table-source').textContent=result.name;$('notes-table-warning').textContent=(result.warnings||[]).join(' ');setTableRows(tabularSheets[0].rows);});}
 async function loadImportFile(filepath){const result=await run(async()=>{invalidateTransfer();importChosen=false;$('notes-import-name').textContent='';const result=await api.chooseImport(filepath);if(!result.canceled){transferImportKind='general';importChosen=true;$('notes-import-name').textContent=shareView.packageInfo({name:result.name}).title;$('notes-import-name').title=result.name;renderImportHelp();}return result;},'已選取資料包，請預覽內容。');if(result&&!result.canceled)return previewTransfer();}
 let bulkState=null,bulkToken=null,bulkGetter,bulkRequest=0;
 function clearBulkPreview(){bulkRequest++;bulkToken=null;$('notes-bulk-apply').disabled=true;$('notes-bulk-preview').replaceChildren();$('notes-bulk-status').textContent='';}
 function bulkValue(){clearBulkPreview();const key=$('notes-bulk-field').value,field=bulkState.sheet.fields.find(field=>field.id===key),root=$('notes-bulk-value');root.replaceChildren();let input;
  if(M.structured.isType(field?.type)){const editor=window.structuredNoteUI.editor(field.type,[],clearBulkPreview);root.append(editor.element);bulkGetter=editor.value;return;}
  if(field?.type==='relation'||field?.type==='multiselect'){const options=field.type==='relation'?doc().records.filter(record=>record.sheetId===field.targetSheetId&&live(record)).map(record=>({id:record.id,label:record.title})):field.options.map(value=>({id:value,label:value}));const pick=picker(options,[]);root.append(pick.element);bulkGetter=pick.value;return;}
  if(field?.type==='select'){input=el('select');for(const value of ['',...field.options]){const option=el('option',value||'清除');option.value=value;input.append(option);}}
  else{input=el(key==='notes'||field?.type==='longtext'?'textarea':'input');if(input.tagName==='INPUT')input.type=field?.type==='checkbox'?'checkbox':field?.type==='number'?'number':field?.type==='date'?'date':'text';if(input.type==='number')input.step='any';if(key==='notes')input.maxLength=100000;else if(key==='title')input.maxLength=200;}
  input.setAttribute('aria-label','新的欄位值');root.append(input);bulkGetter=()=>key==='tags'?input.value.split(/[,，]/).map(value=>value.trim()).filter(Boolean):input.type==='checkbox'?input.checked:input.type==='number'?(input.value===''?'':Number(input.value)):input.value;
 }
 function openBulkEdit(){if(busy||!checkedRecords.size)return;const records=[...checkedRecords].map(([id,version])=>({id,version})),sheet=sheetMap.get(recordMap.get(records[0].id)?.sheetId);if(!sheet||records.some(item=>recordMap.get(item.id)?.sheetId!==sheet.id)){status('批次編輯請選取同一表格的紀錄。',true);return;}if(records.length>500){status('一次最多批次編輯 500 筆。',true);return;}bulkState={sheet,entries:records,revision:state.revision};configureBulkTargets();$('notes-bulk-summary').textContent=sheet.name+' · '+records.length+' 筆；不影響未選取紀錄';const select=$('notes-bulk-field');select.replaceChildren();for(const field of [{id:'title',label:'標題／名稱'},{id:'notes',label:'筆記'},{id:'tags',label:'分類標籤'},...sheet.fields]){const option=el('option',field.label);option.value=field.id;select.append(option);}select.value='title';bulkValue();$('notes-bulk-dialog').showModal();}
 function configureBulkTargets(){
  const parent=M.parentField(doc(),bulkState.sheet);$('notes-bulk-targets').hidden=!parent;$('notes-bulk-targets').open=false;$('notes-bulk-records').replaceChildren();
  if(!parent)return;
  const rows=doc().records.filter(record=>record.sheetId===bulkState.sheet.id&&live(record)),choices=rows.map(record=>({id:record.id,label:(record.values[parent.id]||[]).map(id=>recordMap.get(id)?.title||'主紀錄已移除').join('、')+' ／ '+record.title}));
  const selection=picker(choices,bulkState.entries.map(item=>item.id),()=>{const ids=new Set(selection.value());bulkState.entries=rows.filter(record=>ids.has(record.id)).map(({id,version})=>({id,version}));$('notes-bulk-summary').textContent=bulkState.sheet.name+' · 已選 '+bulkState.entries.length+' 筆（可跨主紀錄，最多 500）';clearBulkPreview();});$('notes-bulk-records').append(selection.element);
 }
 function initBulk(){
  $('notes-bulk-edit').addEventListener('click',openBulkEdit);$('notes-bulk-field').addEventListener('change',bulkValue);$('notes-bulk-value').addEventListener('input',clearBulkPreview);$('notes-bulk-value').addEventListener('change',clearBulkPreview);
  $('notes-bulk-cancel').addEventListener('click',()=>$('notes-bulk-dialog').close());$('notes-bulk-dialog').addEventListener('close',clearBulkPreview);
  $('notes-bulk-prepare').addEventListener('click',async()=>{if(busy)return;const key=$('notes-bulk-field').value,value=bulkGetter(),patch=['title','notes','tags'].includes(key)?{[key]:value}:{values:{[key]:value}};const input={sheetId:bulkState.sheet.id,entries:bulkState.entries,patch};clearBulkPreview();const request=bulkRequest;try{const result=await api.bulkPreview(input,bulkState.revision);if(request!==bulkRequest||!$('notes-bulk-dialog').open)return;bulkToken=result.token;$('notes-bulk-apply').disabled=!bulkToken;$('notes-bulk-status').textContent='將更新 '+result.count+' 筆（最多預覽前 50 筆）';const root=$('notes-bulk-preview');for(const row of result.rows){const item=el('article',undefined,'productivity-card');item.append(el('strong',row.title));for(const change of row.changes)item.append(el('p',(change.label||change.key||'欄位')+'：'+String(change.before??'')+' → '+String(change.after??'')));root.append(item);}}catch(error){if(request===bulkRequest)$('notes-bulk-status').textContent=String(error.message||error);}});
  $('notes-bulk-apply').addEventListener('click',()=>{if(!bulkToken)return;const token=bulkToken;bulkToken=null;$('notes-bulk-dialog').close();void run(async()=>{const result=await api.bulkCommit(token);clearChecks();return result;},'批次更新已完成，更新前備份已保留。');});
 }
 function init(options){initBulk();initSheetReview();$('notes-copy-across').addEventListener('change',updateRecordTargetCount);$('notes-copy-count').addEventListener('input',()=>{if(editingRecord)updateRecordTargetCount();});
  callbacks=options;
  W?.initEditor?.({
   refreshTransfer:renderDropTransfer,
   choose:kind=>run(async()=>{
    const paths=await api.chooseLinks(kind);
    if(!paths.length)return;
    await addDirect(paths,true);
   }),
   paste:paths=>run(()=>addDirect(paths,true))
  });
  W?.init({relatedBadge,currentView,clearView,views:()=>tools.views,
   loadView:item=>{if(!navigationBlocked())applyView(item);},
   saveView:name=>run(async()=>{tools=await api.saveView(name,viewState());activeView=tools.views.at(-1).id;render();}),
   renameView:(id,name)=>run(async()=>{tools=await api.renameView(id,name);render();}),
   removeView:id=>run(async()=>{tools=await api.removeTool('views',id);render();}),
   options:()=>[...new Set([...doc().sheets.filter(x=>!x.deletedAt).flatMap(x=>x.fields.filter(f=>f.type==='select'||f.type==='multiselect').flatMap(f=>f.options))])],
   failure:message=>status(message,true),sheet:currentSheet,blocked:navigationBlocked});
  const drop=window.studioFileDrop;
  drop?.bind('notes-record-dialog',stageRecordPaths);
  drop?.bind('notes-path-choice',paths=>{if(!busy)drop.append($('notes-path-input'),paths);});
  drop?.bind('notes-table-dialog',paths=>loadTableFile(drop.single(paths)));
  drop?.bind('notes-transfer-dialog',paths=>transferKind==='restore'?previewTransfer(undefined,drop.single(paths)):loadImportFile(drop.single(paths)),()=>transferKind==='import'||transferKind==='restore');
  drop?.bind('notes-share-folder',paths=>chooseShareFolder(drop.single(paths)));
  drop?.bind('notes-share-choose',paths=>chooseShareFolder(drop.single(paths)));
  $('notes-panel-toggle').addEventListener('click',()=>{const panel=$('notes-panel-tools'),key=panel.dataset.detail==='true'?'notesDetailToolsExpanded':'notesMasterToolsExpanded';if(modern()&&currentSheet())W.saveTable({expanded:panel.dataset.fold==='true'});else window.settingsUI.update({[key]:panel.hidden||panel.dataset.fold==='true'});if(loaded)renderPanelSummary(list());});$('notes-record-reminder').addEventListener('click',()=>window.recordRemindersUI?.open(focusedRecordId));$('notes-nav-category').addEventListener('change',()=>{sidebarCategory=$('notes-nav-category').value;renderSidebar();});$('notes-nav-layout').addEventListener('change',()=>{if(navigationBlocked()){$('notes-nav-layout').value=prefs().notesSidebarMode;return;}window.settingsUI.update({notesSidebarMode:$('notes-nav-layout').value});});$('notes-nav-search').addEventListener('input',renderSidebar);$('notes-nav-clear').addEventListener('click',()=>{$('notes-nav-search').value='';renderSidebar();$('notes-nav-search').focus();});$('notes-nav-focus').addEventListener('click',()=>{const group=areaId==='all'?(currentSheet()?.areaId||'ungrouped'):'all';selectArea(group);});$('notes-nav-collapse-all').addEventListener('click',()=>{if(navigationBlocked())return;const groups=M.sidebarGroups(doc(),{areaId:'all',category:sidebarCategory}),allClosed=groups.every(group=>!sidebarGroupOpen(group)),next=new Set(prefs().notesCollapsedGroups),expanded=new Set(prefs().notesExpandedGroups);for(const group of groups)if(allClosed){next.delete(group.id);expanded.add(group.id);}else{next.add(group.id);expanded.delete(group.id);}window.settingsUI.update({notesCollapsedGroups:[...next],notesExpandedGroups:[...expanded]});});$('notes-settings-open').addEventListener('click',()=>window.settingsUI.openCategory('notes'));$('notes-view-tools').addEventListener('toggle',()=>{const open=$('notes-view-tools').open;if(open!==prefs().notesExpandFilters)window.settingsUI.update({notesExpandFilters:open});});
  $('notes-status-clear').addEventListener('click',()=>{if(busy||gridEditing)return;clearChecks();page=0;window.settingsUI.update(statusPatch({...statusState().config,value:''}));$('notes-status-filter').focus();});
  $('notes-status-field').addEventListener('change',()=>{if(gridEditing||busy){renderStatusControls();return;}clearChecks();page=0;window.settingsUI.update(statusPatch({fieldId:$('notes-status-field').value}));});$('notes-status-filter').addEventListener('change',()=>{if(gridEditing||busy){renderStatusControls();return;}const state=statusState();if(!state.field)return;clearChecks();page=0;window.settingsUI.update(statusPatch({...state.config,forField:state.field.id,value:$('notes-status-filter').value}));});
  $('tags-page-tab')?.addEventListener('click',()=>{if(!navigationBlocked())run(()=>api.tagsPage());});
  $('draft-page-tab')?.addEventListener('click',()=>{if(!navigationBlocked())run(()=>api.draftPage());});
  $('notes-open-drafts').addEventListener('click',()=>run(()=>api.openDrafts()));
  $('notes-table-dialog').addEventListener('close',invalidateTable);
  $('notes-tabular-open').addEventListener('click',()=>openTabular());for(const id of ['notes-table-close','notes-table-cancel'])$(id).addEventListener('click',()=>$('notes-table-dialog').close());const resetPastedTable=()=>{invalidateTable();tabularSource=[];tabularMap=[];$('notes-table-mapping').replaceChildren();$('notes-table-preview').replaceChildren();$('notes-table-status').textContent='請按「讀取貼上內容」重新建立欄位對應。';};$('notes-table-text').addEventListener('input',resetPastedTable);$('notes-table-format').addEventListener('change',()=>{if($('notes-table-text').value)resetPastedTable();});$('notes-table-read').addEventListener('click',()=>{try{const parse=$('notes-table-format').value==='csv'?M.parseCSV:M.parseTSV;setTableRows(parse($('notes-table-text').value,{limit:50000}));$('notes-table-sheet').hidden=true;$('notes-table-warning').textContent='';$('notes-table-source').textContent='剪貼簿文字';}catch(error){$('notes-table-status').textContent=error.message;}});$('notes-table-header').addEventListener('change',renderTableMapping);$('notes-table-date-format').addEventListener('change',invalidateTable);$('notes-table-intranet').addEventListener('change',invalidateTable);$('notes-table-file').addEventListener('click',()=>loadTableFile());$('notes-table-sheet').addEventListener('change',()=>setTableRows(tabularSheets[Number($('notes-table-sheet').value)].rows));$('notes-table-preview-button').addEventListener('click',()=>run(async()=>{invalidateTable();const request=tabularRequest,preview=await api.tablePreview({...tabularContext,rows:tabularSource,header:$('notes-table-header').checked,allowIntranet:$('notes-table-intranet').checked,dateFormat:$('notes-table-date-format').value,mapping:tabularMap.map(select=>select.value)});if(request!==tabularRequest||!$('notes-table-dialog').open){if(preview.token)await api.cancelPreview?.(preview.token);return;}const parent=$('notes-table-preview');parent.replaceChildren();for(const error of preview.errors)parent.append(el('p','第 '+error.row+' 列：'+error.message));for(const record of preview.records){parent.append(el('p',record.title+' · '+record.values.map(item=>item.label+'：'+item.value).join(' · ')));for(const filepath of record.paths||[])parent.append(el('p','↳ '+filepath,'rule-hint'));}tabularToken=preview.token;$('notes-table-apply').disabled=!tabularToken;$('notes-table-status').textContent='可新增 '+preview.count+' 筆，略過 '+preview.skipped+' 個空白列，錯誤 '+preview.errorCount+' 列。'+(preview.count>50?' 預覽顯示前 50 筆。':'')+(preview.errorCount?' 請修正來源或欄位對應後重新預覽。':' 確認前不會寫入資料。');}));$('notes-table-apply').addEventListener('click',()=>run(async()=>{if(!tabularToken)throw new Error('請先預覽');const result=await api.tableCommit(tabularToken);sheetId=tabularContext.sheetId;masterId=tabularContext.masterId;recordId=null;clearSearch();focusedRecordId=result.result.id;$('notes-table-dialog').close();callbacks.showToast('已建立 '+result.result.count+' 筆；匯入前備份：'+result.result.backup);return result;},'已批次建立紀錄'));$('notes-table').addEventListener('paste',event=>{if(event.defaultPrevented||viewMode()!=='grid'||event.target&&['INPUT','TEXTAREA','SELECT'].includes(event.target.tagName))return;event.preventDefault();openTabular(event.clipboardData.getData('text/plain'));});
  for(const id of ['notes-table-dialog','notes-record-dialog','notes-tools-dialog','notes-organize-dialog','notes-confirm-dialog'])$(id).addEventListener('close',()=>{if(id==='notes-record-dialog'&&!$(id).open)resetLongTextObserver();if(!busy)navigate();});document.addEventListener?.('close',()=>{if(!busy)navigate();},true);api.onNavigate?.(()=>navigate());api.onToolsChanged?.(value=>{tools=value;if(loaded&&!openDialogs()&&!gridEditing)render();});$('notes-pin-master').addEventListener('click',()=>run(async()=>{tools=await api.pin(masterId);render();},'已更新浮動工具釘選'));$('notes-manage-tools').addEventListener('click',()=>{renderToolLists();$('notes-tool-name').value='';$('notes-tools-dialog').showModal();});$('notes-tools-close').addEventListener('click',()=>{$('notes-tools-dialog').close();render();});$('notes-tool-save-view').addEventListener('click',()=>run(async()=>{tools=await api.saveView($('notes-tool-name').value,viewState());renderToolLists();renderToolControls();},'已儲存檢視'));$('notes-tool-save-template').addEventListener('click',()=>run(async()=>{tools=await api.saveTemplate($('notes-tool-name').value,areaId);renderToolLists();},'已儲存空白範本'));$('notes-saved-views').addEventListener('change',()=>{const item=tools.views.find(item=>item.id===$('notes-saved-views').value);if(item){$('notes-view-actions').hidePopover?.();applyView(item);$('notes-saved-views').value='';}});for(const id of ['notes-date-field','notes-due','notes-updated-from','notes-updated-to'])$(id).addEventListener('change',()=>{clearChecks();page=0;renderTable();});
  $('notes-organize').addEventListener('click',openOrganize);$('notes-organize-close').addEventListener('click',()=>$('notes-organize-dialog').close());$('notes-organize-all').addEventListener('click',()=>{for(const item of organizeChecks)item.check.checked=true;organizeCount();});$('notes-organize-none').addEventListener('click',()=>{for(const item of organizeChecks)item.check.checked=false;organizeCount();});$('notes-organize-sheets').addEventListener('click',()=>{const selected=organizeChecks.filter(item=>item.check.checked);if(!selected.length)return;const revision=organizeRevision,entries=selected.map(item=>({id:item.id,version:item.version})),plan=M.sheetDeletionPlan(organizeDocument,entries);$('notes-organize-dialog').close();confirm('將 '+plan.sheets.length+' 張表格移至回收筒？',plan.sheets.map(item=>item.name).join('、')+'；包含 '+plan.records+' 筆有效紀錄。選主表會包含其明細表；只選明細不影響主表或其他明細。不刪除實體檔案。',()=>run(()=>api.batchSheets(plan.sheets.map(({id,version})=>({id,version})),revision),'已移至回收筒。'));});$('notes-view-grid').addEventListener('click',()=>{setViewMode('grid');$('notes-table').focus();});
  applySearchDefault();initCardSettings();
  $('notes-panel-view').addEventListener('click',()=>window.settingsUI.update({notesPanelView:prefs().notesPanelView==='cards'?'list':'cards'}));
  const showSharedUpdate=profileId=>{if(busy||gridEditing||openDialogs()){callbacks.showToast('請先完成目前表單；共享更新提示會保留。');return;}window.favoritesUI.show('notes');openShare(profileId,{selectPending:true});};window.shareReceiveUI?.init(api,{showFailure:callbacks.showFailure,showToast:callbacks.showToast,preview:previewShared,open:showSharedUpdate});api.onShareOpenRequest?.(showSharedUpdate);api.onShareIdleQuery?.(id=>api.replyShareIdle(id,!busy&&!gridEditing&&!openDialogs()&&!document.querySelector?.('dialog[open]')).catch(()=>{}));api.onShareChanged(renderShare);api.shareStatus().then(renderShare).catch(()=>{});$('notes-share-profile').addEventListener('change',()=>selectShareProfile($('notes-share-profile').value));$('notes-share-open').addEventListener('click',()=>openShare());$('notes-share-version-preview').addEventListener('click',()=>{if(inspectedShare)previewShared(inspectedShare.name);});for(const kind of ['publish','receive'])$('notes-share-'+kind+'-scope').addEventListener('change',()=>{scopeDirty=true;$('notes-share-'+kind+'-masters').hidden=$('notes-share-'+kind+'-scope').value!=='masters';$('notes-share-scope-status').textContent='範圍尚未套用';});$('notes-share-save-scope').addEventListener('click',()=>run(async()=>{const patch={};for(const kind of ['publish','receive']){const mode=$('notes-share-'+kind+'-scope').value;patch[kind+'Scope']={mode,masterIds:mode==='masters'?scopeChecks[kind].filter(item=>item.check.checked).map(item=>item.id):[]};if(mode==='masters'&&!patch[kind+'Scope'].masterIds.length)throw new Error('請至少勾選一張'+(kind==='publish'?'發佈':'接收')+'主表');}const value=await api.shareConfigure(patch);scopeDirty=false;renderShare(value);$('notes-share-scope-status').textContent='範圍已套用；變更接收範圍後請重新預覽建立基準。';}));$('notes-share-file-scope').value='others';$('notes-share-file-scope').addEventListener('change',()=>{if(shareState)renderShare(shareState);});$('notes-share-current-settings').addEventListener('click',()=>{const profile=currentShareProfile();if(profile)openShare(profile.id);});$('notes-share-quick-check').addEventListener('click',()=>{const profile=currentShareProfile();if(profile)return run(async()=>renderShare(await api.shareCheck(profile.id)));});$('notes-share-quick-publish').addEventListener('click',publishCurrentShare);$('notes-share-quick-preview').addEventListener('click',()=>{const profile=currentShareProfile();if(profile?.notice)previewShared(profile.notice.name,null,profile.id);});$('notes-share-close').addEventListener('click',()=>$('notes-share-dialog').close());$('notes-share-choose').addEventListener('click',()=>chooseShareFolder());for(const [id,key] of [['notes-share-enabled','enabled'],['notes-share-auto','autoPublish'],['notes-share-interval','intervalMinutes']])$(id).addEventListener('change',()=>api.shareConfigure({[key]:key==='intervalMinutes'?Number($(id).value):$(id).checked}).then(renderShare).catch(async error=>{try{renderShare(await api.shareStatus());}catch{if(shareState)renderShare(shareState);}callbacks.showFailure('分享設定未完成',error);}));$('notes-share-check').addEventListener('click',()=>run(async()=>renderShare(await api.shareCheck())));$('notes-share-publish').addEventListener('click',()=>publishShare());
  for(const [index,tab] of ['basic','notes','links'].entries()){const button=$('notes-form-tab-'+tab);button.addEventListener('click',()=>setFormTab(tab));button.addEventListener('keydown',event=>{const tabs=['basic','notes','links'];let next;if(event.key==='ArrowRight')next=(index+1)%3;else if(event.key==='ArrowLeft')next=(index+2)%3;else if(event.key==='Home')next=0;else if(event.key==='End')next=2;else return;event.preventDefault();setFormTab(tabs[next]);$('notes-form-tab-'+tabs[next]).focus();});}$('notes-save-add').addEventListener('click',()=>{saveAndNew=true;$('notes-record-form').requestSubmit();});$('notes-record-dialog').addEventListener('keydown',event=>{if((event.ctrlKey||event.metaKey)&&event.key==='Enter'){event.preventDefault();saveAndNew=false;$('notes-record-form').requestSubmit();}});
  $('notes-compact-more').addEventListener('toggle',()=>{if(!$('notes-compact-more').open&&$('notes-compact-actions').contains($('notes-quickbar')))$('notes-quickbar').open=false;});
  $('notes-compact-more').addEventListener('click',event=>{if(event.target?.closest?.('button'))$('notes-compact-more').open=false;});
  $('notes-compact-more').addEventListener('keydown',event=>{if(event.key==='Escape'&&$('notes-compact-more').open){event.preventDefault();$('notes-compact-more').open=false;$('notes-compact-more').querySelector('summary')?.focus();}});
  $('notes-quickbar').addEventListener('click',event=>{if(event.target?.closest?.('button'))$('notes-quickbar').open=false;});$('notes-tools-menu').addEventListener('click',event=>{if(event.target?.closest?.('button'))$('notes-tools-menu').open=false;});$('notes-view-list').addEventListener('click',()=>setViewMode('list'));$('notes-view-cards').addEventListener('click',()=>setViewMode('cards'));$('notes-search-scope').addEventListener('change',()=>{searchUsesDefault=false;$('notes-global-search').checked=$('notes-search-scope').value!=='sheet';page=0;recordId=null;clearChecks();render();});$('notes-back-search').addEventListener('click',()=>{if(!searchReturn)return;const prior=searchReturn;searchReturn=null;recordId=null;applyView({name:'搜尋結果',state:prior});});api.onContextAction(contextAction);$('notes-group-menu').addEventListener('click',()=>openContext(null,'area',area()?.id||null));for(const id of ['notes-area-select','notes-group-menu']){$(id).addEventListener('contextmenu',event=>openContext(event,'area',area()?.id||null));$(id).addEventListener('keydown',event=>{if(event.key==='ContextMenu'||event.shiftKey&&event.key==='F10')openContext(event,'area',area()?.id||null);});}
  $('notes-inspect-current').addEventListener('click',()=>showRecordOverview(focusedRecordId));$('notes-link-path-tab').addEventListener('click',()=>setLinkMode('paths'));$('notes-link-tag-tab').addEventListener('click',()=>setLinkMode('tags'));$('notes-choose-files').addEventListener('click',()=>addLocations('file'));$('notes-choose-folder').addEventListener('click',()=>addLocations('folder'));$('notes-add-paths').addEventListener('click',()=>addLocations('text'));
  $('notes-complete-client').addEventListener('click',()=>{const target=masterSheet()?.id,revision=state.revision,names=M.missingClientDetails(doc(),target);confirm('補齊客戶明細表？','只新增缺少的表格：'+names.join('、')+'。既有表格、紀錄與欄位不會被取代；回收筒中的同名表格請先還原。',()=>run(()=>api.completeClientDetails(target,revision),result=>'已新增 '+result.result.added.length+' 張客戶明細表。'));});
  $('notes-bookmark-record').addEventListener('click',()=>changeBookmark('record',recordId));
  $('notes-bookmark-sheet').addEventListener('click',()=>changeBookmark('sheet',sheetId));
  $('notes-master-back').addEventListener('click',()=>{if(!navigationBlocked())returnToMaster();});$('notes-master-edit').addEventListener('click',()=>editRecord(recordMap.get(masterId),masterSheet().id));$('notes-master-overview').addEventListener('click',()=>{recordId=masterId;renderDetail();});$('notes-add-detail-sheet').addEventListener('click',()=>editSheet(null,true));
  document.addEventListener?.('keydown',event=>{if(event.defaultPrevented||event.key!=='Delete'||event.isComposing||event.keyCode===229||!prefs().notesDeleteKey||busy||gridEditing||openDialogs()||trash||$('notes-page').classList.contains('hidden')||event.target?.isContentEditable||['INPUT','TEXTAREA','SELECT'].includes(event.target?.tagName))return;const entries=checkedRecords.size?[...checkedRecords].map(([id,version])=>({id,version})):list().filter(record=>record.id===focusedRecordId).map(({id,version})=>({id,version}));if(entries.length){event.preventDefault();confirmDeleteEntries(entries);}});
  $('notes-table').addEventListener('keydown',event=>{
   if(busy||gridEditing||trash||!window.tableSelection?.selectAll(event))return;
   event.preventDefault();event.stopPropagation();selectFilteredRecords();
  });
  $('notes-select-filtered').addEventListener('click',selectFilteredRecords);$('notes-unselect').addEventListener('click',()=>{clearChecks();renderTable();});$('notes-batch-delete').addEventListener('click',batchDelete);$('notes-delete-details').addEventListener('change',updateBatchPreview);$('notes-delete-files').addEventListener('change',updateBatchPreview);
  $('notes-area-select').addEventListener('change',()=>selectArea($('notes-area-select').value));$('notes-master-select').addEventListener('change',()=>{if(navigationBlocked()){$('notes-master-select').value=masterId||'';return;}const value=$('notes-master-select').value;if(value)chooseRecord(value);else returnToMaster();});
  $('notes-sidebar-new-master').addEventListener('click',()=>editSheet(null));$('notes-new-area').addEventListener('click',()=>editArea(true));$('notes-edit-area').addEventListener('click',()=>editArea());$('notes-area-cancel').addEventListener('click',()=>$('notes-area-dialog').close());$('notes-template-cancel').addEventListener('click',()=>$('notes-template-dialog').close());$('notes-area-adopt').addEventListener('change',renderAreaMasters);
  $('notes-area-form').addEventListener('submit',event=>{event.preventDefault();if(busy)return;run(async()=>{const result=await api.saveArea({...editingArea,name:$('notes-area-name').value,category:$('notes-area-category').value.trim(),masterSheetId:$('notes-area-master').value||null,includeUngrouped:$('notes-area-adopt').checked});areaId=result.result.areaId;masterId=null;$('notes-area-dialog').close();return result;},'已儲存群組與主表。');});
  $('notes-area-remove').addEventListener('click',()=>{const current=editingArea;confirm('移除群組？','表格與紀錄會保留並移至未分組；不刪除資料。',()=>run(async()=>{const result=await api.removeArea(current.id,current.baseRevision);areaId='ungrouped';masterId=null;$('notes-area-dialog').close();return result;},'已移除群組，表格與資料仍保留。'));});
  $('notes-export-excel').addEventListener('click',()=>{
   if($('notes-export-excel').disabled)return;
   return run(()=>api.exportTable(sheetId,list().map(record=>record.id),state.revision),
    result=>result.canceled?'已取消 Excel 匯出。':'已匯出 '+result.count+' 筆紀錄，可用「貼上／Excel／CSV 建立」匯入。');
  });
  $('notes-copy-table').addEventListener('click',()=>run(()=>api.copy({kind:'table',ids:list().map(record=>record.id),sheetId:$('notes-global-search').checked?null:sheetId}),'已複製全部篩選結果（TSV），可貼到試算表。'));
  $('notes-clear-filters').addEventListener('click',()=>{searchUsesDefault=true;$('notes-search').value='';$('notes-tag-filter').value='';$('notes-due').value='all';$('notes-date-field').value='';$('notes-updated-from').value='';$('notes-updated-to').value='';$('notes-global-search').checked=false;$('notes-search-scope').value='sheet';clearChecks();page=0;const config=statusState().config;if(sheetId)window.settingsUI.update(statusPatch({...config,value:''}));else renderTable();});
  $('notes-export-area').addEventListener('click',()=>openTransfer('export','area'));$('notes-open-storage').addEventListener('click',()=>run(()=>window.renameAPI.openDataLocation(),'已開啟本機資料位置。'));
$('tab-notes').addEventListener('click',()=>window.favoritesUI.show('notes'));$('notes-refresh').addEventListener('click',refresh);$('notes-template').addEventListener('click',requestTemplate);$('notes-new-sheet').addEventListener('click',()=>editSheet(null));$('notes-edit-sheet').addEventListener('click',()=>editSheet());$('notes-delete-sheet').addEventListener('click',()=>confirmTrash('sheet',currentSheet()));$('notes-new-record').addEventListener('click',()=>editRecord());$('notes-detail-close').addEventListener('click',()=>{
   const target=recordRows.get(recordId)?.row;
   recordId=null;renderDetail();renderCurrent();
   if(modern()){
    const focus=target||$('notes-master-overview');
    focus.focus({preventScroll:true});focus.scrollIntoView({block:'nearest'});
   }
  });
  $('notes-page').addEventListener('keydown',event=>{
   if(!modern()||event.key!=='Escape'||event.defaultPrevented||gridEditing||busy||
    event.target.closest('input,textarea,select,[contenteditable],dialog')||document.querySelector('dialog[open],:popover-open,#notes-page details.notes-overflow[open]'))return;
   if(recordId)$('notes-detail-close').click();
   else if(checkedRecords.size){clearChecks();renderSelection(list());renderCurrent();}
   else if(masterId&&!navigationBlocked())returnToMaster();
   else return;
   event.preventDefault();event.stopPropagation();
  });$('notes-trash-view').addEventListener('click',()=>{trash=!trash;recordId=null;clearChecks();render();});
  for(const id of ['notes-search','notes-global-search','notes-tag-filter','notes-sort'])$(id).addEventListener(id==='notes-search'?'input':'change',()=>{const previous=searchScope();if(id==='notes-search'&&searchUsesDefault)applySearchDefault();if(id==='notes-sort')columnSort=null;if(id==='notes-global-search'){searchUsesDefault=false;$('notes-search-scope').value=$('notes-global-search').checked?(masterId?'master':'area'):'sheet';}page=0;clearChecks();focusedRecordId=null;recordId=null;if(previous!==searchScope())render();else{renderDetail();renderTable();}});$('notes-prev').addEventListener('click',()=>{page--;renderTable();});$('notes-next').addEventListener('click',()=>{page++;renderTable();});
  $('notes-add-field').addEventListener('click',()=>{if(sheetDraft.fields.length>=50)return;sheetDraft.fields.push({id:crypto.randomUUID(),label:'',type:'text',options:[],targetSheetId:null});renderFields();});
  recordImages=window.workspaceImagesUI?.create({document,api,dialog:$('notes-record-dialog'),host:$('notes-record-images'),status:$('notes-record-image-status'),isEditingBusy:()=>busy,onPasted:()=>setFormTab('notes'),record:()=>editingRecord?.id,links:()=>{if(!editingRecord?.id)return [];return editingRecord.fileLinks.map((link,index)=>({...link,index})).filter(link=>selectedFavorites.has(link.favoriteId)||unlinkedPaths.includes(link.path));},remove:link=>{selectedFavorites.delete(link.favoriteId);unlinkedPaths=unlinkedPaths.filter(p=>p!==link.path);renderRecordFiles();}});
  $('notes-sheet-cancel').addEventListener('click',()=>$('notes-sheet-dialog').close());$('notes-favorites-cancel').addEventListener('click',()=>$('notes-favorites-dialog').close());$('notes-confirm-cancel').addEventListener('click',()=>$('notes-confirm-dialog').close());$('notes-history-close').addEventListener('click',()=>$('notes-history-dialog').close());
  for(const id of ['notes-record-close','notes-record-cancel'])$(id).addEventListener('click',()=>{if(!busy)$('notes-record-dialog').close();});
  $('notes-record-dialog').addEventListener('cancel',event=>{if(busy)event.preventDefault();});
  $('notes-confirm-apply').addEventListener('click',()=>{$('notes-confirm-dialog').close();confirmAction?.();});
  $('notes-sheet-form').addEventListener('submit',event=>{event.preventDefault();if(busy)return;const input={...sheetDraft,name:$('notes-sheet-name').value,areaId:$('notes-sheet-area').value||null,expectedVersion:sheetDraft.version};
   run(async()=>{const preview=await api.sheetPreview(input);if(preview.requiresConfirmation){showSheetReview(preview);return;}return finishSheetSave(await api.saveSheet(input));},result=>result?'已儲存表格與欄位。':'請核對欄位刪除預覽，表格尚未變更。');
  });
  $('notes-drop-mode').addEventListener('change',renderDropTransfer);
  $('notes-direct-paths').addEventListener('input',renderDropTransfer);
  $('notes-record-form').addEventListener('submit',event=>{
   event.preventDefault();if(busy)return;
   if(recordImages?.isBusy()){status('圖片處理中，請稍候再儲存。',true);return;}
   if(modern()&&W.repair()){
    setFormTab('links');$('w-link-feedback').textContent='請先加入替換路徑或取消重新定位。';$('notes-direct-paths').focus();saveAndNew=false;return;
   }
   setFormTab('basic');
   if(typeof $('notes-record-form').reportValidity==='function'&&!$('notes-record-form').reportValidity()){saveAndNew=false;return;}
   const again=saveAndNew,target=editingRecord.sheetId;saveAndNew=false;
   const directPaths=recordDirectPaths(),mode=$('notes-drop-mode').value;
   const transferPaths=mode==='link'?[]:directPaths.filter(path=>droppedRecordPaths.has(dropPathKey(path)));
   const transferSet=new Set(transferPaths);
   const input={
    pastedImages:recordImages?.value()||[],id:editingRecord.id,sheetId:target,expectedVersion:editingRecord.version,
    copies:editingRecord.id||!prefs().notesShowCopyCount?1:Number($('notes-copy-count').value),
    ...(!editingRecord.id&&!$('notes-copy-targets').hidden&&$('notes-copy-across').checked?{masterIds:recordTargetPicker.value()}:{}),
    title:$('notes-record-title').value,notes:$('notes-record-body').value,
    tags:modern()?W.editorTags():$('notes-record-tags').value.split(/[,，]/).map(value=>value.trim()).filter(Boolean),
    values:Object.fromEntries(fieldGetters.map(field=>[field.id,field.get()])),
    favoriteIds:[...selectedFavorites],keepUnlinked:[...unlinkedPaths],directPaths:directPaths.filter(path=>!transferSet.has(path)),
    ...(transferPaths.length?{fileTransfer:{mode,paths:transferPaths}}:{}),
    ...(prefs().notesShowFavoriteTagLinks?{favoriteTags:[...selectedFavoriteTags],keepPendingTags:pendingFavoriteTags}:{})
   };
   run(async()=>{
    const result=await api.saveRecord(input);
    if(result.canceled){setFormTab('links');$('notes-drop-mode').focus();return;}
    finishRecord(result,prefs().notesOpenAfterSave||Boolean(editingRecord.id&&recordId===editingRecord.id));
    $('notes-record-dialog').close();
    if(result.fileTransfer?.warning)callbacks.showFailure('紀錄已儲存，請核對檔案移動結果',result.fileTransfer.warning);
    return result;
   },result=>!result?'已取消檔案處理，紀錄尚未儲存。':result.result.masterCount?'已為 '+result.result.masterCount+' 筆主紀錄建立 '+result.result.count+' 筆明細':'已儲存紀錄').then(result=>{if(result&&again)editRecord(null,target);});
  });
  async function addDirect(paths,transfer=false){
   const repair=modern()&&!transfer?W.repair():null;
   const feedback=modern()?$('w-link-feedback'):null;
   let links;
   try{
    if(repair&&paths.length!==1)throw new Error('請輸入一個替換路徑');
    links=await api.inspectLinks(paths);
   }catch(error){
    if(!feedback)throw error;
    feedback.textContent=error.message;
    if(transfer&&!$('notes-direct-paths').value){W.showPaths();$('notes-direct-paths').value=paths.join('\n');feedback.textContent=error.message;}
    return;
   }
   if(repair&&W.repair()!==repair)return;
   if(repair&&dropPathKey(repair.path)!==dropPathKey(links[0].path)){
    const key=dropPathKey(links[0].path);
    if([...unlinkedPaths,...directLinks.map(x=>x.path),...favorites.filter(x=>selectedFavorites.has(x.id)).map(x=>x.path)].some(x=>dropPathKey(x)===key)){
     feedback.textContent='已連結此位置，請選擇另一個位置。';return;
    }
    repair.remove();
   }
   const existing=new Set([...unlinkedPaths,...favorites.filter(f=>selectedFavorites.has(f.id)).map(f=>f.path)].map(dropPathKey));
   const before=directLinks.length;
   const all=new Map(directLinks.map(link=>[dropPathKey(link.path),link]));
   for(const link of links)if(!existing.has(dropPathKey(link.path)))all.set(dropPathKey(link.path),link);
   if(all.size+unlinkedPaths.length+selectedFavorites.size>100)throw new Error('每筆最多 100 個位置');
   if(transfer)for(const link of links)if(!existing.has(dropPathKey(link.path)))droppedRecordPaths.add(dropPathKey(link.path));
   directLinks=[...all.values()];
   if(!transfer){
    $('notes-direct-paths').value='';
    if(modern())W.showPaths(false);
   }
   renderRecordFiles();
   if(feedback)feedback.textContent=repair?'已核對位置，儲存後生效。':all.size===before?'此位置已存在，未重複加入。':'新增 '+(all.size-before)+' 個位置，儲存後生效。';
  }
  $('notes-direct-add').addEventListener('click',()=>run(()=>addDirect($('notes-direct-paths').value.split(/\r?\n/).map(value=>value.trim().replace(/^"|"$/g,'')).filter(Boolean)),modern()?undefined:'已加入位置，儲存紀錄後生效'));
  $('notes-pick-favorites').addEventListener('click',()=>openLinkPicker());$('notes-favorites-apply').addEventListener('click',()=>{const paths=favoritePicker.value();if(!favoriteTagPicker){if(paths.length>100){callbacks.showFailure('連結數量過多','最多 100 個位置');return;}selectedFavorites=new Set(paths);renderRecordFiles();$('notes-favorites-dialog').close();return;}const tags=favoriteTagPicker.value();if(paths.length>100||tags.length>20){callbacks.showFailure('連結數量過多','最多 100 個位置及 20 個收藏標籤');return;}const pending=pendingFavoriteTags.filter(tag=>!tags.some(value=>value.toLocaleLowerCase()===tag.toLocaleLowerCase()));if(tags.length+pending.length>20){callbacks.showFailure('連結數量過多','最多 20 個收藏標籤，請移除部分分享標籤');return;}selectedFavorites=new Set(paths);selectedFavoriteTags=new Set(tags);pendingFavoriteTags=pending;renderRecordFiles();$('notes-favorites-dialog').close();});
  $('notes-restore-backup').addEventListener('click',()=>openTransfer('restore'));$('notes-export').addEventListener('click',()=>openTransfer('export'));$('notes-import').addEventListener('click',()=>openTransfer('import'));$('sc-transfer-close').addEventListener('click',()=>$('notes-transfer-cancel').click());$('notes-transfer-cancel').addEventListener('click',()=>$('notes-transfer-dialog').close());$('notes-transfer-dialog').addEventListener('close',()=>{transferRequest++;const token=transferToken;transferToken=null;if(token)api.cancelPreview?.(token).catch(()=>{});});for(const id of ['notes-export-scope','notes-export-related','notes-import-mode'])$(id).addEventListener('change',()=>{renderImportHelp();invalidateTransfer();});$('notes-transfer-filter').addEventListener('change',()=>{transferPage=0;renderTransfer();});
  $('notes-import-save-default').addEventListener('click',()=>{if(busy)return;window.settingsUI.update({[importDefaultKey()]:$('notes-import-mode').value});renderImportHelp();});
  $('notes-import-choose').addEventListener('click',()=>loadImportFile());
  previewTransfer=(resolution,filepath)=>run(async()=>{
   const request=++transferRequest,summary=$('notes-transfer-summary');
   if(!resolution){
    transferToken=null;
    transferData=null;
    renderTransfer();
    renderSharedConflicts();
    summary.textContent='正在預覽…';
   }
   $('notes-transfer-apply').disabled=true;
   let result;
   try{
    if(transferKind==='import'&&!importChosen)throw new Error('請先選取資料包');
    const scope=$('notes-export-scope').value;
    result=transferKind==='restore'?await api.chooseBackup(filepath):
     transferKind==='export'?await api.exportPreview({scope,id:scope==='area'?areaId:scope==='sheet'?sheetId:scope==='record'?recordId:undefined,related:$('notes-export-related').checked}):
     await api.importPreview($('notes-import-mode').value,resolution);
   }catch(error){
    if(request===transferRequest&&!resolution)summary.textContent='無法預覽，請核對資料包與匯入方式。';
    throw error;
   }
   if(request!==transferRequest||!$('notes-transfer-dialog').open){
    if(result.token)api.cancelPreview?.(result.token).catch(()=>{});
    return;
   }
   if(result.canceled){summary.textContent='先預覽，再確認執行。';return;}
   transferData=result;
   transferToken=result.token;
   transferPage=0;
   renderImportHelp();
   renderTransfer();
   renderSharedConflicts();
   if(result.conflicts?.length){
    summary.textContent=`有 ${result.conflicts.length} 個欄位需決定合併方式。目前尚未寫入資料。`;
    $('notes-transfer-conflicts-title').focus();
    return result;
   }
   summary.textContent=transferKind==='import'&&result.counts?
    `將新增 ${result.counts.added} 筆、更新內容 ${result.counts.updated} 筆、內容相同 ${result.counts.unchanged} 筆、略過 ${result.counts.skipped} 筆；${result.mode==='merge'&&result.context?.packageVersion===5?`來源標記回收 ${result.sourceRecycled} 筆，本次移至回收筒 ${result.recycled} 筆（計入更新內容）；`:`將移除 ${result.counts.removed||0} 筆；`}另有 ${result.structure?.length||0} 項主表／表格結構變更。展開查看差異；確認前不寫入，匯入前自動備份。`:
    transferKind==='restore'?`將完整還原「${result.name}」的 ${result.records.length} 筆紀錄；目前資料會先另存備份。`:
    `將匯出 ${result.records.length} 筆紀錄、${result.links} 個檔案位置、${result.tagLinks||0} 個收藏標籤連結；${result.omittedRelations} 個未包含的關聯已省略。`;
   $('notes-transfer-apply').disabled=false;
   $('notes-transfer-apply').textContent=result.mode==='clone'?'以來源取代本機並備份':
    transferKind==='export'?'確認匯出':transferKind==='restore'?'確認完整還原':'確認匯入並備份';
   if(resolution)summary.focus();
   return result;
  },result=>result?.conflicts?.length?'請處理共享欄位衝突。':result?'資料包預覽完成。':'已取消預覽。');
  $('notes-transfer-preview').addEventListener('click',()=>previewTransfer());
  const applyTransfer=(confirmClone=false)=>run(async()=>{if(!transferToken)throw new Error('請先預覽');if(transferData?.conflicts?.length)throw new Error('請先預覽合併結果');if(transferKind==='export'){const result=await api.exportSave(transferToken);if(!result.canceled){$('notes-transfer-dialog').close();callbacks.showToast('已匯出：'+result.path);}return;}const result=await (transferKind==='restore'?api.restoreBackup(transferToken):api.importCommit(transferToken,{confirmClone}));$('notes-transfer-dialog').close();sheetId=null;recordId=null;callbacks.showToast((transferKind==='restore'?'還原完成，操作前備份：':'匯入完成，備份：')+result.result.backup);if(result.result.shareNotice)callbacks.showToast(result.result.shareNotice);if(result.result.shareWarning)callbacks.showFailure('接收基準尚未保存',result.result.shareWarning);return result;},'資料包操作完成。');$('notes-transfer-apply').addEventListener('click',()=>{if(transferKind==='import'&&transferData?.mode==='clone'){confirm('以來源資料包取代本機工作區？','依預覽範圍保留來源識別碼，移除該範圍內來源包未包含的表格及紀錄；包含該範圍回收筒資料。指定範圍外的資料會保留。操作前會建立本機備份，原始檔案不會刪除。請確認已核對預覽的移除項目。',()=>applyTransfer(true));}else applyTransfer(false);});
  $('notes-transfer-search').addEventListener('input',()=>{transferPage=0;renderTransfer();});$('notes-transfer-prev').addEventListener('click',()=>{transferPage--;renderTransfer();});$('notes-transfer-next').addEventListener('click',()=>{transferPage++;renderTransfer();});
  api.onChanged(()=>{if(!busy&&!gridEditing)refresh();});window.favoritesAPI.onChanged(()=>{if(!busy&&!gridEditing&&!$('notes-page').classList.contains('hidden'))refresh();});
  for(const id of ['notes-table-dialog','notes-sheet-dialog','notes-record-dialog','notes-transfer-dialog','notes-area-dialog','notes-template-dialog','notes-share-dialog'])$(id).addEventListener('cancel',event=>{if(busy)event.preventDefault();});
 }
 async function openSearchTarget(kind,id){if(navigationBlocked())return false;await refresh();if(navigationBlocked())return false;if(kind==='record'){const record=recordMap.get(id);if(!record||!live(record))throw new Error('紀錄已移除');if(window.favoritesUI.show('notes')===false)return false;const sheet=sheetMap.get(record.sheetId);areaId=sheet.areaId||'ungrouped';masterId=null;sheetId=record.sheetId;clearSearch();chooseRecord(id);}else if(kind==='sheet'){if(!sheetMap.has(id)||sheetMap.get(id).deletedAt)throw new Error('表格已移除');if(window.favoritesUI.show('notes')===false)return false;chooseSheet(id);}else if(kind==='area'){const group=doc().areas.find(area=>area.id===id);if(!group)throw new Error('群組已移除');areaId=id;masterId=null;recordId=null;sheetId=group.masterSheetId||null;clearSearch();window.favoritesUI.show('notes');render();}else if(kind==='view'){const item=tools.views.find(item=>item.id===id);if(!item)throw new Error('檢視已移除');window.favoritesUI.show('notes');applyView(item);}else if(kind==='template'){window.favoritesUI.show('notes');requestTemplate();}return true;}
 async function openSettingsTransfer(kind){
  if(!loaded)await refresh();
  if(!loaded||busy||gridEditing||openDialogs()||!['import','export','restore'].includes(kind))return;
  openTransfer(kind);
 }
 async function selectSettingsSource(id){
  if(!loaded)await refresh();
  if(!loaded||busy||gridEditing||openDialogs()||!shareState||shareSwitchBusy(shareState))return;
  await selectShareProfile(id);
 }
 async function openSettingsPackage(profileId,name,action){
  if(!loaded)await refresh();
  if(!loaded||busy||gridEditing||openDialogs()||!shareState?.enabled||shareSwitchBusy(shareState))return;
  if((shareState.profileId||'default')!==profileId||!shareState.files?.some(f=>f.name===name)){
   callbacks.showToast('共享來源已變更，請重新檢查資料包。');return;
  }
  if(action==='inspect'){
   await openShare();
   if($('notes-share-dialog').open&&profileId===(shareState.profileId||'default')&&shareState.enabled&&!shareSwitchBusy(shareState))
    await inspectShareVersion(name);
  }else if(action==='preview'||action==='clone')await previewShared(name,action==='clone'?'clone':null,profileId);
 }
 window.notesUI=Object.freeze({openSettingsPackage,openSettingsTransfer,selectSettingsSource,context:()=>({recordId,masterId,sheetId}),init,dropRecord,openSearchTarget,openShare,openCardSettings,settingsChanged:(changed=[])=>{if(loaded&&!openDialogs()&&!gridEditing){if(changed.includes('notesPageSize'))page=0;if(changed.includes('notesSearchScope')){searchUsesDefault=true;applySearchDefault();clearChecks();page=0;}if(changed.some(key=>key.startsWith('notesSearch'))){clearChecks();page=0;}render();}},activate:()=>{if(!loaded)return refresh().then(()=>navigate());render();return navigate();},isBusy:()=>busy,canLeave:()=>!openDialogs()&&!gridEditing,hasOpenDialog:openDialogs});
})();
