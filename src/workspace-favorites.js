'use strict';
(() => {
 const $=id=>document.getElementById(id),api=window.workspaceAPI;
 const detail=()=>window.workspaceFavoriteDetailUI;
 const types={record:'紀錄',master:'主表',detail:'明細表',table:'一般表格'};
 const key=item=>item.kind+':'+item.id;
 let kind='files',defaultKind,items=[],visible=[],callbacks,request=0,loading=false,saving=false,editing=null,managing=null,activeTag=null;
 const sortKey=tag=>tag===null?'all':tag===''?'untagged':'tag:'+tag;
 const defaultSort={column:'default',direction:'asc'};
 const collator=new Intl.Collator('zh-Hant',{numeric:true,sensitivity:'base'});
 const selected=new Set();let shownLimit=200,anchor=null;
 function node(tag,text,className){
  const item=document.createElement(tag);
  if(text!==undefined)item.textContent=text;
  if(className)item.className=className;
  return item;
 }
 function action(text,handler,className='btn btn-ghost'){
  const item=node('button',text,className);item.type='button';item.addEventListener('click',handler);return item;
 }
 function show(next,remember=true){
  kind=next==='workspace'?'workspace':'files';if(remember&&window.settingsUI.get().favoriteLastKind!==next)window.settingsUI.update?.({favoriteLastKind:next});
  $('favorite-files-layout').hidden=kind!=='files';
  $('workspace-favorites-panel').hidden=kind!=='workspace';
  for(const value of ['files','workspace']){
   const tab=$('favorite-kind-'+value),active=value===kind;
   tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;
  }
  window.favoriteLayout?.tab(kind==='workspace');
  if(kind==='workspace'){void refresh();void detail()?.refresh();}
 }
 async function refresh(){
  if(kind!=='workspace')return;
  const id=++request;
  loading=true;render();
  try{
   const rows=await api.bookmarks({inheritTags:window.settingsUI.get().favoriteTableInheritTags});
   if(id!==request)return;
   items=rows;loading=false;render();
  }catch(error){
   if(id!==request)return;
   loading=false;render();
   $('workspace-favorite-count').textContent='無法讀取工作區收藏';
   callbacks.showFailure('無法讀取工作區收藏',error);
  }
 }
 async function open(item){
  if(saving)return;
  try{await window.notesUI.openSearchTarget(item.kind,item.id);window.favoriteLayout?.used(true,key(item));}
  catch(error){callbacks.showFailure('無法開啟工作區收藏',error);}
 }
 async function remove(item){
  if(saving||editing||managing)return;
  const operation=window.favoriteLayout?await window.favoriteLayout.confirmRemoval(item):'remove';
  if(!operation||saving||editing||managing)return;
  saving=true;render();
  try{
   await api.batchBookmarks([{kind:item.kind,id:item.id}],operation,[]);
   selected.delete(key(item));detail()?.removed(item);
   await refresh();
   callbacks.showToast(item.logPinned?'已移除收藏，桌面便條仍保留':'已移除收藏');
  }catch(error){callbacks.showFailure('無法移除收藏',error);}
  finally{saving=false;render();}
 }
 function selectedItems(){return visible.filter(item=>selected.has(key(item)));}
 function setDialogBusy(busy){
  for(const control of $('workspace-favorite-tag-dialog').querySelectorAll('button,input'))control.disabled=busy;
 }
 function positionDialog(anchor){
  const dialog=$('workspace-favorite-tag-dialog');
  if(window.workspace206?.active())anchor=null;
  dialog.classList.toggle('bookmark-popover',Boolean(anchor));
  if(!anchor){dialog.style.left='';dialog.style.top='';return;}
  const rect=anchor.getBoundingClientRect(),box=dialog.getBoundingClientRect();
  dialog.style.left=Math.max(12,Math.min(rect.right-box.width,window.innerWidth-box.width-12))+'px';
  dialog.style.top=Math.max(12,Math.min(rect.bottom+6,window.innerHeight-box.height-12))+'px';
 }
 function edit(targets,operation='save',anchor=null){
  if(saving||editing||managing)return Promise.resolve(null);
  const dialog=$('workspace-favorite-tag-dialog'),single=targets.length===1?targets[0]:null;
  const current=single?.ownTags||single?.tags||[],isSave=operation==='save',isTags=isSave||operation==='addTags';
  const labels={save:single?.saved?'編輯收藏與標籤':'加入收藏',addTags:'批次加入標籤',clearTags:'清除收藏標籤',remove:'移除收藏'};
  $('workspace-favorite-tag-title').textContent=labels[operation]+' · '+(isSave?single.title:targets.length+' 項');
  $('workspace-favorite-tag-help').textContent=operation==='addTags'?'加入選取的標籤，保留每項原有標籤；釘選項目會一併加入收藏。':operation==='remove'?'移除所選收藏。已釘選的紀錄會保留在「查看紀錄」。':operation==='clearTags'?'清除所選項目的單筆／表格收藏標籤。繼承標籤由表格管理。':single?.saved?'勾選此收藏的標籤，或輸入新標籤；取消全部勾選可清除標籤。':'選擇現有標籤，或輸入新標籤；也可直接收藏而不加標籤。';
  if(operation==='remove'&&targets.some(t=>t.tracked))$('workspace-favorite-tag-help').textContent+=' 批次移除會排除所選紀錄的整表同步。只想移除單筆收藏時，請逐筆操作。';
  const table=isSave&&single.kind==='sheet';
  $('workspace-favorite-follow-wrap').hidden=!table;
  $('workspace-favorite-follow-records').checked=table&&(single.saved?single.followRecords===true:window.settingsUI.get().favoriteTableDefaultFollow===true);
  $('workspace-favorite-reset-wrap').hidden=!table||!single.excludedRecordIds?.length;
  $('workspace-favorite-reset-exclusions').checked=false;
  $('workspace-favorite-reset-label').textContent='重新納入已排除的 '+(single?.excludedRecordIds?.length||0)+' 筆紀錄';
  if(table)$('workspace-favorite-tag-help').textContent+=' 整表同步不受目前工作區的主紀錄或搜尋篩選影響。';
  if(single?.tracked)$('workspace-favorite-tag-help').textContent+=' 此紀錄亦由「'+single.trackedBy.title+'」同步；此處儲存為單筆收藏，繼承標籤由表格管理。';
  const choices=$('workspace-favorite-tag-choices');choices.replaceChildren();
  const names=new Map();
  for(const name of [...items.flatMap(item=>item.tags),...current])if(!names.has(name.toLocaleLowerCase()))names.set(name.toLocaleLowerCase(),name);
  for(const [tag,name] of [...names].sort((a,b)=>a[1].localeCompare(b[1],'zh-Hant'))){
   const label=node('label',undefined,'bookmark-tag-choice'),input=node('input');input.type='checkbox';input.value=name;
   input.checked=current.some(value=>value.toLocaleLowerCase()===tag);
   label.append(input,node('span',name));choices.append(label);
  }
  choices.hidden=!isTags;
  const search=$('workspace-favorite-tag-search');
  search.hidden=!isTags||names.size<=10;search.value='';
  search.oninput=()=>{
   const term=search.value.trim().toLocaleLowerCase();
   for(const child of choices.children)child.hidden=!child.textContent.toLocaleLowerCase().includes(term);
  };
  const input=$('workspace-favorite-tag-input');input.value='';input.parentElement.hidden=!isTags;
  $('workspace-favorite-tag-error').textContent='';
  $('workspace-favorite-tag-remove').hidden=!isSave||!single.saved;
  const modern=window.workspace206?.active();
  $('workspace-favorite-tag-without').hidden=modern||!isSave||single.saved;
  const remove=$('workspace-favorite-tag-remove');
  remove.textContent=modern&&single?.kind==='record'?(single.tracked&&!single.manual?'排除這筆紀錄':'移除單筆收藏'):'移除收藏';
  if(modern&&single?.tracked&&isSave){
   const help=$('workspace-favorite-tag-help');
   help.textContent=single.manual?'此紀錄同時有單筆及整表收藏。移除單筆收藏會保留整表同步。':'已透過整表收藏。儲存可另建單筆收藏，排除後不再同步這筆紀錄。';
   const manage=node('button','管理整表','btn btn-ghost');manage.type='button';
   manage.onclick=()=>{const sheet=items.find(x=>x.kind==='sheet'&&x.id===single.trackedBy.id);if(sheet&&editing&&!saving){editing.next=sheet;dialog.close();}};
   help.append(manage);
  }
  $('workspace-favorite-tag-save').textContent=operation==='remove'?'移除收藏':operation==='clearTags'?'清除標籤':isSave?(modern&&!single.saved?'加入收藏':'儲存收藏'):'加入標籤';
  setDialogBusy(false);
  return new Promise(resolve=>{
   editing={targets,operation,resolve,anchor,result:null};
   dialog.classList.toggle('bookmark-popover',Boolean(anchor));
   dialog.showModal();positionDialog(anchor);
  });
 }
 async function editBookmark(target){
  if(saving||editing||managing)return null;
  // Fetch the latest tags even when opening the picker directly from the working area.
  items=await api.bookmarks({inheritTags:window.settingsUI.get().favoriteTableInheritTags});
  const item=items.find(item=>key(item)===key(target))||{...target,tags:[],saved:false};
  return edit([item],'save',target.anchor);
 }
 async function apply(operation,tags){
  if(!editing||saving)return;
  saving=true;setDialogBusy(true);render();
  const session=editing;
  try{
   const table=operation==='save'&&session.targets.length===1&&session.targets[0].kind==='sheet';
   const options=table?{followRecords:$('workspace-favorite-follow-records').checked,resetExclusions:$('workspace-favorite-reset-exclusions').checked}:undefined;
   session.result=await api.batchBookmarks(session.targets.map(({kind,id})=>({kind,id})),operation,tags,options);
   $('workspace-favorite-tag-dialog').close();
   callbacks.showToast(operation==='remove'?'已移除收藏':operation==='clearTags'?'已清除標籤':'已儲存收藏與標籤');
   await refresh();
  }catch(error){$('workspace-favorite-tag-error').textContent=error.message;}
  finally{saving=false;setDialogBusy(false);render();}
 }
 function bulk(operation){
  const targets=selectedItems().filter(item=>operation==='addTags'?item.available:operation==='clearTags'?item.manual!==false:item.saved);
  if(targets.length)void edit(targets,operation);
 }
 function filterCategory(tag,selectAll=false,data=[]){
  activeTag=tag.key;shownLimit=200;$('workspace-favorite-list').scrollTop=0;
  $('workspace-favorite-search').value='';$('workspace-favorite-type').value='all';$('workspace-favorite-state').value='all';
  selected.clear();if(selectAll)for(const item of data)selected.add(key(item));render();
 }
 function openTag(tag){
  if(saving||!window.favoritesUI?.show('favorites'))return false;
  show('workspace');filterCategory({key:tag.toLocaleLowerCase()});return true;
 }
 function tagMenu(event,tag,data){
  event.preventDefault();if(saving||loading||editing||managing||callbacks.isBusy())return;
  const found=data.filter(item=>tag.key===null||(tag.key===''?!item.tags.length:item.tags.some(value=>value.toLocaleLowerCase()===tag.key)));
  const actions=[{label:'顯示此分類',run:()=>filterCategory(tag)},
   {label:'選取此分類全部項目（'+found.length+' 項）',disabled:!found.length,run:()=>filterCategory(tag,true,found)}];
  if(tag.key&&window.stickerSettingsUI?.enabled('favorites'))actions.push({label:'釘選此標籤為桌面便條',run:()=>window.stickerSettingsUI.pinTag('workspace',tag.name,callbacks)});
  if(tag.key)actions.push({label:'重新命名／合併標籤',run:()=>manageTag(tag,false)},
   {label:'刪除標籤…',run:()=>manageTag(tag,true)});
  window.favoritesUI.showMenu(event,actions);
 }
 async function manageTag(tag,deleting){
  if(saving||editing||managing)return;
  const session={...tag,deleting,count:0};managing=session;
  $('workspace-favorite-manage-field').hidden=deleting;$('workspace-favorite-manage-name').value=tag.name;
  $('workspace-favorite-manage-error').textContent='';$('workspace-favorite-manage-save').disabled=true;
  $('workspace-favorite-manage-description').textContent='讀取收藏標籤…';
  $('workspace-favorite-manage-title').textContent=deleting?'刪除收藏標籤？':'重新命名／合併標籤';
  $('workspace-favorite-manage-save').textContent=deleting?'刪除標籤':'儲存';
  $('workspace-favorite-manage-dialog').showModal();
  try{
   const tools=await api.tools();if(managing!==session||!$('workspace-favorite-manage-dialog').open)return;
   const count=(tools.bookmarks||[]).filter(item=>item.tags.some(value=>value.toLocaleLowerCase()===tag.key)).length;
   if(!count)throw Error('收藏標籤已變更，請重新開啟分類選單');
   session.count=count;
   $('workspace-favorite-manage-description').textContent='「'+tag.name+'」由 '+count+' 項單筆／表格收藏使用，包含隱藏或已回收項目的收藏。'+(deleting?'只移除此收藏標籤，保留收藏、同步規則、紀錄與檔案。':'輸入既有名稱可合併，不會產生重複標籤。')+' 同步紀錄繼承的標籤會一併更新；不影響紀錄本身或檔案收藏的標籤。';
   $('workspace-favorite-manage-save').disabled=false;$(deleting?'workspace-favorite-manage-cancel':'workspace-favorite-manage-name').focus();
  }catch(error){if(managing===session)$('workspace-favorite-manage-error').textContent=String(error.message||error);}
 }
 async function applyManagedTag(){
  if(!managing?.count||saving)return;
  const session=managing,replacement=session.deleting?null:$('workspace-favorite-manage-name').value.trim();
  if(replacement===''){$('workspace-favorite-manage-error').textContent='請輸入標籤名稱。';$('workspace-favorite-manage-name').focus();return;}
  saving=true;for(const control of $('workspace-favorite-manage-dialog').querySelectorAll('button,input'))control.disabled=true;render();
  try{
   const result=await api.manageBookmarkTag(session.name,replacement,session.count);
   const sorts={...window.settingsUI.get().workspaceFavoriteSorts},prior=sortKey(session.key);
   if(sorts[prior]){
    const next=replacement===null?null:sortKey(replacement.toLocaleLowerCase());
    if(next&&next!==prior&&!sorts[next])sorts[next]=sorts[prior];
    if(next!==prior)delete sorts[prior];
    window.settingsUI.update({workspaceFavoriteSorts:sorts});
   }
   if(activeTag===session.key)activeTag=replacement===null?null:replacement.toLocaleLowerCase();
   $('workspace-favorite-manage-dialog').close();await refresh();callbacks.showToast('已更新 '+result.updated+' 項收藏的標籤');
  }catch(error){$('workspace-favorite-manage-error').textContent=String(error.message||error);}
  finally{saving=false;for(const control of $('workspace-favorite-manage-dialog').querySelectorAll('button,input'))control.disabled=false;render();}
 }
 function tableRules(event){
  if(saving||loading||editing||managing||callbacks.isBusy())return;
  window.favoritesUI.showMenu(event,items.filter(item=>item.kind==='sheet'&&item.followRecords).map(item=>({label:item.title+'（'+(item.followedCount||0)+' 筆）— 編輯收藏與同步',run:()=>void edit([item])})));
 }
 function renderTags(data){
  const tags=new Map();let untagged=0;
  for(const item of data){
   if(!item.tags.length)untagged++;
   for(const name of item.tags){const tag=name.toLocaleLowerCase(),existing=tags.get(tag);tags.set(tag,{key:tag,name:existing?.name||name,count:(existing?.count||0)+1});}
  }
  if(!loading&&activeTag&&!tags.has(activeTag))activeTag=null;
  const ordered=[{key:null,name:'全部收藏',count:data.length},{key:'',name:'未加標籤',count:untagged},...Array.from(tags.values()).sort((a,b)=>a.name.localeCompare(b.name,'zh-Hant'))];
  $('workspace-favorite-tag-list').replaceChildren(...ordered.map(({key,name,count})=>{
   const active=activeTag===key;
   const filter=action('',()=>{activeTag=key;render();$('workspace-favorite-tag-list').querySelector('[aria-pressed=true]')?.focus();},'favorite-tag-filter'+(active?' active':''));
   filter.append(node('span',name),node('span',String(count),'count-pill'));filter.setAttribute('aria-pressed',String(active));filter.setAttribute('aria-haspopup','menu');filter.title=name+' · '+count+' 項 · 右鍵開啟分類管理';
   filter.addEventListener('contextmenu',event=>tagMenu(event,{key,name,count},data));
   filter.addEventListener('keydown',event=>{if(event.key==='ContextMenu'||event.key==='F10'&&event.shiftKey)tagMenu(event,{key,name,count},data);});return filter;
  }));
 }
 function selectRow(item,event={},checked){
  const id=key(item),modified=event.ctrlKey||event.metaKey;
  const ids=event.shiftKey?visible.map(key):[],from=ids.indexOf(anchor),to=ids.indexOf(id);
  if(from>=0&&to>=0){
   if(!modified&&checked===undefined)selected.clear();
   for(const member of ids.slice(Math.min(from,to),Math.max(from,to)+1))selected.add(member);
  }else{
   if(checked===undefined&&!modified)selected.clear();
   if(checked??(!modified||!selected.has(id)))selected.add(id);else selected.delete(id);
   anchor=id;
  }
 }
 function render(){
  if(!callbacks||kind!=='workspace')return;
  const settings=window.settingsUI.get(),tables=new Map(items.filter(item=>item.kind==='sheet').map(item=>[item.id,item]));
  const resolved=items.map(item=>item.tracked?{...item,tags:[...new Map([...(item.ownTags||[]),...(settings.favoriteTableInheritTags!==false?tables.get(item.trackedBy.id)?.tags||[]:[])].map(tag=>[tag.toLocaleLowerCase(),tag])).values()]}:item);
  const displayed=resolved.filter(item=>settings.favoriteShowFollowedTables!==false||item.kind!=='sheet'||!item.followRecords);
  const data=displayed.filter(item=>(item.saved||settings.favoriteIncludeLogPins)&&(!item.tracked||item.manual!==false||settings.favoriteShowTableRecords!==false||item.logPinned&&settings.favoriteIncludeLogPins));
  const ruleCount=items.filter(item=>item.kind==='sheet'&&item.followRecords).length,rules=$('workspace-favorite-table-rules');
  rules.textContent='管理同步表格（'+ruleCount+'）';rules.disabled=saving||loading||!ruleCount;
  const total=$('favorite-total-workspace');
  if(total)total.textContent=loading?'':'('+data.length+')';
  renderTags(data);
  window.favoriteLayout?.sync(true,data,activeTag,()=>{activeTag=null;render();});
  $('workspace-favorite-tag-resizer').setAttribute('aria-valuenow',String(settings.tagPanelWidth));
  const state=$('workspace-favorite-state').value,type=$('workspace-favorite-type').value,query=$('workspace-favorite-search').value.trim().toLocaleLowerCase();
  visible=data.filter(item=>(state==='all'||(state==='saved'?item.saved:state==='tracked'?(item.tracked||item.followRecords):!item.saved&&item.logPinned))&&(type==='all'||item.type===type)&&
   (activeTag===null||(activeTag===''?!item.tags.length:item.tags.some(tag=>tag.toLocaleLowerCase()===activeTag)))&&
   (!query||[item.title,item.context||'',...(item.masters||[]).flatMap(master=>[master.title,...master.values]),...item.tags].some(value=>value.toLocaleLowerCase().includes(query))));
  visible=window.favoriteLayout?.filter(true,visible)||visible;
  const sort=settings.workspaceFavoriteSorts?.[sortKey(activeTag)]||defaultSort;
  $('workspace-favorite-sort').value=sort.column;
  const direction=$('workspace-favorite-direction');
  direction.disabled=sort.column==='default';
  direction.textContent=sort.direction==='asc'?'↑ 升冪':'↓ 降冪';
  if(sort.column!=='default')visible.sort((a,b)=>{
   const value=item=>sort.column==='type'?types[item.type]:item[sort.column];
   const left=value(a),right=value(b);
   if(!left||!right)return Number(!left)-Number(!right);
   return collator.compare(left,right)*(sort.direction==='desc'?-1:1);
  });
  detail()?.update(displayed,visible);
  const shown=new Set(visible.map(key));for(const id of selected)if(!shown.has(id))selected.delete(id);
  const chosen=selectedItems(),all=$('workspace-favorite-select-all');
  all.checked=visible.length>0&&chosen.length===visible.length;all.indeterminate=chosen.length>0&&!all.checked;all.disabled=saving||loading||!visible.length;
  $('workspace-favorite-selected').textContent='已選 '+chosen.length+' 項';
  const tags=$('workspace-favorite-bulk-tags'),overLimit=items.filter(item=>item.manual).length+chosen.filter(item=>item.available&&item.manual===false).length>500;
  tags.disabled=saving||loading||overLimit||!chosen.some(item=>item.available);
  tags.title=overLimit?'超過單筆收藏上限；請編輯表格收藏標籤，套用到整表紀錄。':'加入標籤並保留原有標籤';
  for(const id of ['clear','remove'])$('workspace-favorite-bulk-'+id).disabled=saving||loading||!chosen.some(item=>id==='clear'?item.manual!==false:item.saved);
  $('workspace-favorite-clear-selection').disabled=saving||!chosen.length;
  $('workspace-favorite-count').textContent=loading?'讀取收藏…':visible.length+' 項／共 '+data.length+' 項'+(visible.length>shownLimit?' · 已顯示 '+shownLimit+' 項':'');
  const list=$('workspace-favorite-list'),scroll=list.scrollTop||0;list.replaceChildren();
  if(!visible.length&&!loading)list.append(node('p',data.length?'沒有符合條件的收藏。':ruleCount?'目前沒有顯示的收藏。可從「管理同步表格」調整設定。':'尚未收藏工作區項目。可在紀錄總覽或「搜尋與操作」列加入收藏。','list-empty'));
  for(const item of visible.slice(0,shownLimit)){
   const row=node('article',undefined,'workspace-favorite-row');row.dataset.selected=String(selected.has(key(item)));row.dataset.current=String(detail()?.isCurrent(item)===true);
   window.tableSelection?.guard(row);row.tabIndex=0;row.id='workspace-favorite-'+key(item);
   const restoreFocus=()=>$(row.id)?.focus();
   row.setAttribute('aria-selected',String(selected.has(key(item))));
   function choose(event){
    if(saving||loading||event.defaultPrevented||event.button>0||event.detail>1)return;
    const modified=window.tableSelection?.modifier(event)||event.ctrlKey||event.metaKey||event.shiftKey;
    if(!modified&&window.getSelection?.()?.toString())return;
    if(!modified&&item.available){
     if(selected.size>1){selected.clear();selected.add(key(item));}
     else selected.clear();
     anchor=key(item);
     window.favoriteLayout?.used(true,key(item));
     void detail()?.show(item);restoreFocus();return;
    }
    selectRow(item,event);render();restoreFocus();

   }
   row.addEventListener('click',event=>{if(!event.target.closest?.('button,input,select,textarea,a,label'))choose(event);});
   row.addEventListener('keydown',event=>{
    if(saving||loading)return;
    if(event.target===row&&event.key==='Enter'){choose(event);return;}
    if(window.tableSelection?.selectAll(event)){
     event.preventDefault();event.stopPropagation();selected.clear();for(const entry of visible)selected.add(key(entry));anchor=key(item);render();restoreFocus();
    }else if(event.target===row&&event.key===' '){event.preventDefault();selectRow(item,event,!selected.has(key(item)));render();restoreFocus();}
   });
   const check=node('input');check.type='checkbox';check.checked=selected.has(key(item));check.disabled=saving||loading;check.setAttribute('aria-label','選取 '+item.title);
   let checkEvent={};
   check.addEventListener('click',event=>{checkEvent=event;});
   check.addEventListener('change',()=>{selectRow(item,checkEvent,check.checked);checkEvent={};render();list.querySelectorAll('input')[visible.indexOf(item)]?.focus();});
   const body=node('div',undefined,'workspace-favorite-description'),heading=node('div',undefined,'workspace-favorite-heading');
   const title=action(item.title,event=>choose(event||{}),'workspace-favorite-link');title.disabled=!item.available||saving;title.dataset.target=key(item);title.title='查看詳情：'+item.title;title.setAttribute('aria-controls','workspace-favorite-detail');title.setAttribute('aria-expanded',String(detail()?.isCurrent(item)===true));
   heading.append(node('span',types[item.type],'workspace-favorite-type'),title);
   body.append(heading,node('small',item.context||'未分組'));
   for(const master of (item.masters||[]).slice(0,5)){
    const parent=node('div',undefined,'workspace-favorite-master');
    parent.append(node('span','所屬主紀錄'),action(master.title,()=>open({kind:'record',id:master.id}),'workspace-favorite-parent-link'));
    if(master.values.length){const summary=node('span',master.values.slice(0,3).map(value=>value.length>200?value.slice(0,199)+'…':value).join(' · '),'workspace-favorite-master-values');summary.title=master.values.join(' · ');parent.append(summary);}
    body.append(parent);
   }
   const chips=node('div',undefined,'workspace-favorite-tags');
   if(item.followRecords)chips.append(node('span','整表同步 · '+(item.followedCount||0)+' 筆','workspace-favorite-pin'));
   if(item.tracked)chips.append(node('span','由「'+item.trackedBy.title+'」整表同步'+(item.manual?' · 亦有單筆收藏':''),'workspace-favorite-pin'));
   if(item.logPinned)chips.append(node('span',item.saved?'已釘選桌面便條':'僅釘選・尚未加入收藏','workspace-favorite-pin'));
   if(!item.available)chips.append(node('span','項目已移除或在回收筒','workspace-favorite-pin'));
   for(const tag of item.tags)chips.append(action(tag,()=>{activeTag=tag.toLocaleLowerCase();render();},'favorite-badge'));
   if(chips.children.length)body.append(chips);
   const tools=node('div',undefined,'workspace-favorite-actions');
   const editButton=action(item.saved?'編輯標籤':'加入收藏',()=>void edit([item],'save',editButton));editButton.disabled=saving||!item.available&& !item.saved;
   tools.append(editButton);
   if(item.saved){const removeButton=action('移除收藏',()=>void remove(item));removeButton.title=item.tracked?'移除並排除此紀錄的整表同步收藏':'移除「'+item.title+'」的收藏';removeButton.disabled=saving||loading;tools.append(removeButton);}
   row.append(check,body,tools);list.append(row);
  }
  if(visible.length>shownLimit)list.append(action('顯示更多（尚有 '+(visible.length-shownLimit)+' 項）',()=>{shownLimit+=200;render();},'btn btn-ghost workspace-favorite-more'));
  list.scrollTop=scroll;
  window.favoriteLayout?.workspace(visible,chosen,loading,open,edit);
 }
 function init(options){
  callbacks=options;
  const summary=$('workspace-summary');
  summary?.addEventListener('click',()=>{
   const compact=summary.getAttribute('aria-pressed')!=='true';
   summary.setAttribute('aria-pressed',String(compact));
   $('workspace-favorite-list').classList.toggle('summary-only',compact);
  });
  detail()?.init({
   open,edit:item=>edit([item]),remove,isBusy:()=>saving||loading||Boolean(editing)||Boolean(managing),
   onSelect:render,onTag:tag=>{activeTag=tag.toLocaleLowerCase();render();},
   showFailure:callbacks.showFailure,showToast:callbacks.showToast
  });
  for(const value of ['files','workspace']){
   const tab=$('favorite-kind-'+value);tab.addEventListener('click',()=>show(value));
   tab.addEventListener('keydown',event=>{
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
    event.preventDefault();const values=['files','workspace'],next=event.key==='Home'?'files':event.key==='End'?'workspace':values[(values.indexOf(value)+1)%2];show(next);$('favorite-kind-'+next).focus();
   });
  }
  window.sidebarResize.initFavoritesWorkspace({getWidth:()=>window.settingsUI.get().tagPanelWidth,save:value=>window.settingsUI.update({tagPanelWidth:value}),isBusy:()=>saving||callbacks.isBusy()});
  const refilter=()=>{anchor=null;shownLimit=200;$('workspace-favorite-list').scrollTop=0;render();};
  function saveSort(column,direction){
   const settings=window.settingsUI.get();
   window.settingsUI.update({workspaceFavoriteSorts:{...settings.workspaceFavoriteSorts,[sortKey(activeTag)]:{column,direction}}});
   refilter();
  }
  $('workspace-favorite-sort').addEventListener('change',event=>{
   const column=event.target.value;
   saveSort(column,['addedAt','updatedAt'].includes(column)?'desc':'asc');
  });
  $('workspace-favorite-direction').addEventListener('click',()=>{
   const sort=window.settingsUI.get().workspaceFavoriteSorts?.[sortKey(activeTag)];
   if(sort&&sort.column!=='default')saveSort(sort.column,sort.direction==='asc'?'desc':'asc');
  });
  $('workspace-favorite-state').addEventListener('change',refilter);
  $('workspace-favorite-type').addEventListener('change',refilter);$('workspace-favorite-search').addEventListener('input',refilter);
  $('workspace-favorite-select-all').addEventListener('change',event=>{for(const item of visible)event.target.checked?selected.add(key(item)):selected.delete(key(item));render();});
  $('workspace-favorite-clear-selection').addEventListener('click',()=>{selected.clear();render();});
  for(const [id,operation] of [['tags','addTags'],['clear','clearTags'],['remove','remove']])$('workspace-favorite-bulk-'+id).addEventListener('click',()=>bulk(operation));
  $('workspace-favorite-table-rules').addEventListener('click',tableRules);
  const manager=$('workspace-favorite-manage-dialog');
  $('workspace-favorite-manage-form').addEventListener('submit',event=>{event.preventDefault();void applyManagedTag();});
  $('workspace-favorite-manage-cancel').addEventListener('click',()=>{if(!saving)manager.close();});
  manager.addEventListener('cancel',event=>{if(saving)event.preventDefault();});
  manager.addEventListener('close',()=>{managing=null;$('workspace-favorite-tag-list').querySelector('[aria-pressed=true]')?.focus();});
  const dialog=$('workspace-favorite-tag-dialog');
  $('workspace-favorite-tag-close').addEventListener('click',()=>{if(!saving)dialog.close();});
  $('workspace-favorite-tag-remove').addEventListener('click',()=>{
   const target=editing?.targets[0];
   const direct=window.workspace206?.active()&&target?.tracked&&target.manual;
   void apply(direct?'removeDirect':'remove',[]);
  });
  $('workspace-favorite-tag-without').addEventListener('click',()=>void apply('save',[]));
  $('workspace-favorite-tag-form').addEventListener('submit',event=>{
   event.preventDefault();if(!editing||saving)return;
   const tags=[...$('workspace-favorite-tag-choices').querySelectorAll('input:checked')].map(input=>input.value);
   tags.push(...$('workspace-favorite-tag-input').value.split(/[,，\n]/).map(value=>value.trim()).filter(Boolean));
   const unique=[...new Map(tags.map(tag=>[tag.toLocaleLowerCase(),tag])).values()];
   if(editing.operation==='addTags'&&!unique.length){$('workspace-favorite-tag-error').textContent='請選擇或輸入至少一個標籤。';return;}
   void apply(editing.operation,unique);
  });
  dialog.addEventListener('cancel',event=>{if(saving)event.preventDefault();});
  dialog.addEventListener('click',event=>{
   if(event.target!==dialog||saving)return;
   const box=dialog.getBoundingClientRect();if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)dialog.close();
  });
  dialog.addEventListener('close',()=>{const session=editing;editing=null;if(session?.next){session.resolve(edit([session.next],'save',session.anchor));return;}
   session?.resolve(session.result);session?.anchor?.focus();});
  window.addEventListener('resize',()=>{if(editing?.anchor)positionDialog(editing.anchor);});
  api.onChanged(()=>{if(!$('favorites-page').classList.contains('hidden')){void refresh();void detail()?.refresh();}});
  api.onToolsChanged(()=>{if(!$('favorites-page').classList.contains('hidden'))void refresh();});
 }
 function activate(){
  const settings=window.settingsUI.get(),preferred=settings.favoriteRememberLastTab!==false?'last':settings.favoriteStartKind||'files',initial=preferred==='last'?(settings.favoriteLastKind||'files'):preferred;
  if(defaultKind!==preferred){defaultKind=preferred;show(initial,false);}else if(kind==='workspace'){void refresh();void detail()?.refresh();}
 }
 window.workspaceFavoritesUI={init,activate,render,editBookmark,openTag,showFiles:()=>show('files'),showWorkspace:()=>show('workspace'),showEverything:()=>window.favoritesUI?.show('tracking'),isFiles:()=>kind==='files',isWorkspace:()=>kind==='workspace'};
})();
