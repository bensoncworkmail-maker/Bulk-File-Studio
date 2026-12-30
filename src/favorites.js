'use strict';
(() => {
  const api=window.favoritesAPI;
  const model=window.favoritesModel;
  const {paginate}=window.studioPagination;
  const $=id=>document.getElementById(id);
  const collator=new Intl.Collator('zh-Hant',{numeric:true,sensitivity:'base'});
  const basename=filepath=>filepath.split(/[\\/]/).filter(Boolean).pop()||filepath;
  const labels={ready:'可使用',missing:'找不到位置',replaced:'檔案可能已替換',unavailable:'無法存取'};
  let items=[],selected=new Set(),activeTag=null,activeTagName='',active=false,busy=false,loaded=false,revision=0;
  let settingsActive=false,pageIndex=0;
  let managedTag=null,tagSaving=false,anchor=null,taggingIds=[],columnDraft=[],pendingPromptIds=new Set(),promptTimer;
  let labelItemId,openingIds=[],callbacks,editingIds=[],removingIds=[],pendingLink=null,contextState=null;
  const node=(tag,className,text)=>{const el=document.createElement(tag);if(className)el.className=className;if(text!==undefined)el.textContent=text;return el;};
  function button(text,handler,className='btn btn-ghost') {
    const el=node('button',className,text);el.type='button';el.addEventListener('click',handler);return el;
  }
  let navigation,lastBlock='none';
  function busyReason(){
    if(window.fileCompareUI?.isBusy())return 'compare';
    if(window.zipUpdateUI?.isBusy())return 'zip';
    return callbacks.isBusy()?'rename':'none';
  }
  function canNavigate(view){
    lastBlock=busyReason();
    if(lastBlock!=='none')return false;
    if(window.productivityUI?.canLeave?.(view)===false)lastBlock='productivity';
    else if(window.notesUI&&!window.notesUI.canLeave())lastBlock='notes';
    else if(document.querySelector('dialog[open]'))lastBlock='dialog';
    else if(window.textCompareUI?.canLeave?.(view)===false)lastBlock='text';
    return lastBlock==='none';
  }
  function setView(view) {
    if(view==='backup'){
      const opened=window.settingsUI.openCategory('data');
      if(opened){window.settingsCenter?.reveal($('backup-title'));$('backup-title').focus();}
      return opened;
    }
    return navigation?.show(view)||false;
  }
  function visibleItems() {
    const search=$('favorite-search').value.trim().toLocaleLowerCase(),type=$('favorite-type').value,status=$('favorite-status').value;
    const result=items.filter(item=>(activeTag===null || (activeTag===''?!item.tags.length:item.tags.some(tag=>tag.toLocaleLowerCase()===activeTag))) &&
      (type==='all'||item.type===type) && (status==='all'||(status==='ready'?item.status==='ready':item.status!=='ready')) &&
      (!search||[item.label,basename(item.path),item.path,...item.tags].some(text=>text.toLocaleLowerCase().includes(search))));
    const settings=window.settingsUI.get();
    return model.sortItems(window.favoriteLayout?.filter(false,result)||result,settings.favoriteSort,settings.favoriteDirection);
  }
  function renderTags() {
    const container=$('favorite-tags');container.replaceChildren();const settings=window.settingsUI.get();
    $('tag-sort').value=settings.tagSort;$('tag-direction').textContent=settings.tagDirection==='asc'?'↑':'↓';
    const tags=model.tagList(items,settings.tagSort,settings.tagDirection);
    const current=tags.find(tag=>tag.key===activeTag);
    activeTagName=current?.name||'';
    if(loaded&&activeTag&&!current)activeTag=null;
    for(const tag of [{key:null,name:'全部收藏',count:items.length},{key:'',name:'未分類',count:items.filter(item=>!item.tags.length).length},...tags]){
      const el=button('',()=>{activeTag=tag.key;pageIndex=0;render();},'favorite-tag-filter'+(activeTag===tag.key?' active':''));
      el.addEventListener('contextmenu',event=>tagMenu(event,tag));
      el.addEventListener('keydown',event=>{if(event.key==='ContextMenu'||event.key==='F10'&&event.shiftKey)tagMenu(event,tag);});
      el.setAttribute('aria-pressed',String(activeTag===tag.key));el.title=tag.name+' · '+tag.count+' 項 · 右鍵開啟分類管理';el.append(node('span','',tag.name),node('span','count-pill',String(tag.count)));container.appendChild(el);
    }
  }
  function tagMenu(event,tag){
    event.preventDefault();if(busy)return;
    const found=items.filter(item=>tag.key===null||(tag.key===''?!item.tags.length:item.tags.some(value=>value.toLocaleLowerCase()===tag.key)));
    const ids=found.map(item=>item.id),ready=found.filter(item=>item.status==='ready').map(item=>item.id);
    const actions=[
      {label:'顯示此分類',run:()=>{activeTag=tag.key;pageIndex=0;render();}},
      {label:'複製此分類全部路徑（'+ids.length+' 項）',disabled:!ids.length,run:()=>run(async()=>{await api.copyMany(ids);callbacks.showToast('已複製 '+ids.length+' 項完整路徑（包含跨頁）');})},
      {label:'批次開啟此分類可用項目',disabled:!ready.length,run:()=>batchFromMenu(ready,'open')},
      {label:'批次開啟此分類所在資料夾（去重）',disabled:!ready.length,run:()=>batchFromMenu(ready,'locations')},
      {label:'選取此分類全部項目',run:()=>{activeTag=tag.key;$('favorite-search').value='';$('favorite-type').value='all';$('favorite-status').value='all';selected=new Set(ids);pageIndex=0;render();}}
    ];
    if(tag.key&&window.stickerSettingsUI?.enabled('favorites'))actions.push({label:'釘選此標籤為桌面便條',run:()=>window.stickerSettingsUI.pinTag('favorites',tag.name,callbacks)});
    if(tag.key)actions.push({label:'重新命名／合併標籤',run:()=>manageTag(tag,false)},{label:'刪除標籤…',run:()=>manageTag(tag,true)});
    menuAt(event,actions);
  }
  function selectionUI() {
    const visible=paginate(visibleItems(),pageIndex,window.settingsUI.get().pageSize).rows,visibleIds=new Set(visible.map(item=>item.id));
    const hiddenCount=[...selected].filter(id=>!visibleIds.has(id)).length;
    $('favorite-selection-count').textContent=selected.size?`已選取 ${selected.size} 項${hiddenCount?`（${hiddenCount} 項未顯示）`:''}`:'先選取項目';
    for(const id of ['btn-fav-quick-tag','btn-fav-open','btn-fav-copy','btn-fav-move','btn-fav-edit','btn-fav-remove','btn-fav-rename','btn-fav-select-none'])$(id).disabled=busy||!loaded||!selected.size;
    window.favoriteLayout?.selection({items,selected,visible,hiddenCount,busy,loaded,edit,open,run,callbacks,showItemMenu,
      togglePage:()=>{model.togglePageSelection(selected,visible);selectionUI();},
      selectResults:()=>{selected=new Set(visibleItems().map(x=>x.id));selectionUI();}});
    for(const row of $('favorite-list').children){if(!row.dataset.id)continue;const checked=selected.has(row.dataset.id);row.classList.toggle('selected',checked);row.querySelector('input[type="checkbox"]').checked=checked;}
  }
  function selectRow(event,item,checked){
    if(busy||event.button>0||event.detail>1)return;
    const keys=event.shiftKey?visibleItems().map(entry=>entry.id):[],from=keys.indexOf(anchor),to=keys.indexOf(item.id);
    const modified=event.ctrlKey||event.metaKey;
    if(from>=0&&to>=0){
      if(!modified&&checked===undefined)selected.clear();
      for(const id of keys.slice(Math.min(from,to),Math.max(from,to)+1))selected.add(id);
    }else{
      if(checked===undefined&&!modified)selected.clear();
      if(checked??(!modified||!selected.has(item.id)))selected.add(item.id);else selected.delete(item.id);
      anchor=item.id;
    }
    window.favoriteLayout?.follow(item.id);
    selectionUI();
  }
  const iconCache=new Map();
  let iconRequest=0;
  function fileIcon(item,cell,requests){
    const label=node('span','everything-tracking-file-label'),fallback=node('span','everything-tracking-file-icon',item.type==='folder'?'📁':'📄'),image=node('img');
    fallback.setAttribute('aria-hidden','true');image.alt='';image.width=image.height=16;image.hidden=true;
    if(/\.lnk$/i.test(item.path))label.setAttribute('data-shortcut','true');
    image.addEventListener('load',()=>{fallback.hidden=true;image.hidden=false;});
    image.addEventListener('error',()=>{fallback.hidden=false;image.hidden=true;});
    label.append(fallback,image);cell.append(label);
    if(item.type==='folder'){image.className='everything-tracking-folder-icon';image.setAttribute('src','folder-icon.svg');}
    else if(item.status==='ready'&&!/^[\\/]{2}/.test(item.path)){
      const key=JSON.stringify([item.id,item.path,item.modifiedMs,item.size]);
      if(iconCache.has(key))image.setAttribute('src',iconCache.get(key));
      else requests.push({id:item.id,key,image});
    }
    return label;
  }
  async function loadIcons(requests,revision){
    for(let offset=0;offset<requests.length&&revision===iconRequest;offset+=100){
      const batch=requests.slice(offset,offset+100);
      try{
        const icons=new Map((await api.icons(batch.map(item=>item.id))).map(icon=>[icon.id,icon.dataURL]));
        if(revision!==iconRequest)return;
        for(const item of batch){
          const value=icons.get(item.id);
          if(typeof value!=='string'||!/^data:image\/png;base64,/.test(value))continue;
          iconCache.set(item.key,value);item.image.setAttribute('src',value);
        }
        while(iconCache.size>256)iconCache.delete(iconCache.keys().next().value);
      }catch{return;}
    }
  }
  function renderColumns(keys){
    const settings=window.settingsUI.get(),header=$('favorite-columns'),selection=node('div');
    selection.setAttribute('role','columnheader');selection.setAttribute('aria-label','選取');header.replaceChildren(selection);
    for(const key of keys){const definition=model.COLUMNS[key],cell=node('div','favorite-column-heading');
      cell.setAttribute('role','columnheader');cell.dataset.column=key;
      if(definition.sort){const el=button(definition.label+(settings.favoriteSort===definition.sort?(settings.favoriteDirection==='asc'?' ↑':' ↓'):''),()=>window.settingsUI.update({favoriteSort:definition.sort,favoriteDirection:settings.favoriteSort===definition.sort&&settings.favoriteDirection==='asc'?'desc':'asc'}),'column-sort');el.title='依'+definition.label+'排序';if(settings.favoriteSort===definition.sort)cell.setAttribute('aria-sort',settings.favoriteDirection==='asc'?'ascending':'descending');cell.appendChild(el);}else cell.textContent=definition.label;
      header.appendChild(cell);
    }
    const actions=node('div','favorite-column-actions');actions.setAttribute('role','columnheader');
    actions.setAttribute('aria-label','操作');header.appendChild(actions);
    $('favorite-table-scroll').style.setProperty('--favorite-grid',['38px',...keys.map(key=>model.COLUMNS[key].width),'112px'].join(' '));
    $('favorite-table-scroll').style.setProperty('--favorite-min-width',(38+112+keys.reduce((sum,key)=>sum+model.COLUMNS[key].min,0))+'px');
  }

  function render() {
    if(!callbacks)return;
    renderTags();window.workspaceFavoritesUI?.render();
    window.favoriteLayout?.sync(false,items,activeTag,()=>{activeTag=null;pageIndex=0;render();});
    const filtered=visibleItems(),page=paginate(filtered,pageIndex,window.settingsUI.get().pageSize),visible=page.rows,visibleIds=new Set(visible.map(item=>item.id));
    pageIndex=page.page;$('favorite-page-info').textContent=`${page.page+1} / ${page.pageCount}`;
    $('favorite-page-prev').disabled=busy||!page.hasPrevious;$('favorite-page-next').disabled=busy||!page.hasNext;
    $('tag-panel-resizer').setAttribute('aria-valuenow',String(window.settingsUI.get().tagPanelWidth));
    $('favorite-count').textContent=loaded?items.length:'—';
    const total=$('favorite-total-files');
    if(total)total.textContent=loaded?'('+items.length+')':'';
    const settings=window.settingsUI.get(),keys=model.columns(settings.favoriteColumns);renderColumns(keys);
    const list=settings.favoriteView==='list',table=$('favorite-table-scroll');
    table.dataset.view=settings.favoriteView;
    table.setAttribute('role',list?'table':'group');
    $('favorite-columns').hidden=!list;
    if(list)$('favorite-list').setAttribute('role','rowgroup');else $('favorite-list').removeAttribute('role');
    for(const mode of ['list','icons']){const el=$('favorite-view-'+mode);el.setAttribute('aria-pressed',String(settings.favoriteView===mode));el.disabled=busy;}
    $('favorite-sort').value=settings.favoriteSort;$('favorite-direction').textContent=settings.favoriteDirection==='asc'?'↑':'↓';
    $('btn-fav-select-all').disabled=busy||!loaded||!visible.length;
    for(const id of ['btn-fav-add-files','btn-fav-add-folders','btn-fav-import-paths','btn-fav-refresh'])$(id).disabled=busy;
    const container=$('favorite-list'),icons=[],iconRevision=++iconRequest;container.replaceChildren();
    if(!visible.length){
      container.appendChild(node('div','list-empty',!loaded?'無法載入收藏；請重新整理。原資料不會被清空。':items.length?'沒有符合條件的收藏。':'尚未收藏任何位置。加入檔案或資料夾，或把項目拖放到此頁。'));
    }
    for(const item of visible) {
      const row=node('div','favorite-row');row.dataset.id=item.id;
      if(list)row.setAttribute('role','row');
      const check=node('input');check.type='checkbox';check.checked=selected.has(item.id);check.disabled=busy;check.setAttribute('aria-label','選取 '+(item.label||basename(item.path)));
      let checkEvent={};
      check.addEventListener('click',event=>{checkEvent=event;});
      check.addEventListener('change',()=>{selectRow(checkEvent,item,check.checked);checkEvent={};});
      if(list){const cell=node('div','favorite-check-cell');cell.setAttribute('role','cell');cell.append(check);row.append(cell);}
      else row.append(check);
      for(const key of keys){
        let cell;
        if(key==='name'||key==='location'){
          cell=button('',()=>{},'favorite-cell-action '+(key==='name'?'favorite-name':'favorite-location'));cell.disabled=busy||item.status!=='ready';
          const value=key==='name'?item.label||basename(item.path):item.path.slice(0,Math.max(item.path.lastIndexOf('/'),item.path.lastIndexOf('\\'))+1)||'/';
          let label=cell;
          if(key==='name'&&settings.showFileIcons){
            label=fileIcon(item,cell,icons);
          }
          label.append(node('span','favorite-cell-text',value));cell.title=(key==='name'?(item.type==='folder'?'資料夾':'檔案')+' · ':'')+item.path+'\n'+(settings.favoriteOpenMode==='single'?'單擊':'雙擊')+(key==='name'?'開啟':'定位');
          if(key==='name'&&item.type==='file'&&item.status==='ready')cell.addEventListener('keydown',event=>{
            if(window.smartPreview?.shortcut(event,{area:'favorites',id:item.id}))event.stopImmediatePropagation();
          },true);
          const activate=()=>key==='name'?open(item):run(()=>api.show(item.id));
          cell.addEventListener(settings.favoriteOpenMode==='single'?'click':'dblclick',event=>{if(!window.tableSelection?.modifier(event)&&!(settings.favoriteOpenMode==='single'&&selected.size>1))activate();});
          cell.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();event.stopPropagation();activate();}});
        }else if(key==='tags'){
          cell=node('div','favorite-badges');for(const tag of item.tags)cell.appendChild(button(tag,()=>{activeTag=tag.toLocaleLowerCase();pageIndex=0;render();},'favorite-badge'));if(!item.tags.length)cell.appendChild(node('span','favorite-badge','未分類'));
        }else if(key==='status'){cell=node('div','favorite-status'+(item.status==='ready'?'':' problem'),item.needsValidation?'開啟時檢查':labels[item.status]||'需要處理');cell.title=item.reason||'位置及檔案識別可使用';}
        else if(key==='type')cell=node('div','favorite-metadata',model.typeLabel(item));
        else if(key==='size'){cell=node('div','favorite-metadata',model.sizeLabel(item.size));cell.title=item.type==='folder'?'不掃描資料夾大小':item.size==null?'無法讀取':item.size.toLocaleString()+' bytes';}
        else {cell=node('div','favorite-metadata');cell.append(window.favoriteLayout?.timestamp(item.modifiedMs)??(item.modifiedMs==null?'—':new Date(item.modifiedMs).toLocaleString('zh-Hant',{hour12:false})));}
        if(list&&(key==='name'||key==='location')){
          const wrapper=node('div','favorite-action-cell');wrapper.append(cell);cell=wrapper;
        }
        if(list)cell.setAttribute('role','cell');
        cell.dataset.column=key;cell.dataset.label=model.COLUMNS[key].label;
        row.appendChild(cell);
      }
      const actions=node('div','favorite-row-actions'),more=button('⋯',event=>showItemMenu(event,item));more.disabled=busy;more.setAttribute('aria-label','更多操作：'+(item.label||basename(item.path)));if(list){
        const copy=button('⧉ 路徑',()=>run(async()=>{await api.copyMany([item.id]);callbacks.showToast('已複製完整路徑');}),'btn btn-ghost');
        copy.disabled=busy;copy.setAttribute('aria-label','複製 '+(item.label||basename(item.path))+' 的完整路徑');actions.append(copy);
      }
      window.favoriteLayout?.row(row,actions,item);actions.append(more);row.appendChild(actions);
      if(list)actions.setAttribute('role','cell');
      window.tableSelection?.guard(row);row.tabIndex=0;
      row.addEventListener('click',event=>{
        if(event.target.closest('input')||event.target.closest('button:not(.favorite-cell-action)')||!window.tableSelection?.modifier(event)&&window.getSelection?.()?.toString())return;
        selectRow(event,item);
      });
      row.addEventListener('keydown',event=>{
        if(busy)return;
        if(event.target===row&&selected.size<=1&&item.type==='file'&&item.status==='ready'&&window.smartPreview?.shortcut(event,{area:'favorites',id:item.id}))return;
        if(window.tableSelection?.selectAll(event)){
          event.preventDefault();event.stopPropagation();selected=new Set(visibleItems().map(item=>item.id));anchor=item.id;selectionUI();
        }else if(event.target===row&&event.key==='Enter'){event.preventDefault();row.querySelector('[title="查看詳情"]')?.click();}else if(event.target===row&&event.key===' '){event.preventDefault();selectRow(event,item,!selected.has(item.id));}
      });
      row.addEventListener('contextmenu',event=>{event.preventDefault();if(!busy){if(!selected.has(item.id)){selected=new Set([item.id]);selectionUI();}showItemMenu(event,item);}});container.appendChild(row);
    }
    if(api.icons&&icons.length)void loadIcons(icons,iconRevision);
    window.favoriteLayout?.rows(visible,filtered,keys,loaded);
    selectionUI();
    $('favorite-results').textContent=`顯示 ${page.start}–${page.end} / ${filtered.length} 項 · 共 ${items.length} 項，${items.filter(item=>item.status!=='ready').length} 項需處理`;
  }
  async function refresh() {
    const request=++revision;
    try {
      const result=await api.list();
      if(result.activate&&setView('favorites'))window.workspaceFavoritesUI?.showFiles();
      if(request!==revision)return;
      items=result.items;loaded=true;
      if(result.importRequest)window.pathImportUI.queue(result.importRequest);
      if(result.filterTag){window.favoriteLayout?.reset(false);window.workspaceFavoritesUI?.showFiles();activeTag=result.filterTag.tag;$('favorite-search').value='';$('favorite-type').value='all';$('favorite-status').value='all';pageIndex=0;}
      for(const id of result.promptIds||[])pendingPromptIds.add(id);queuePrompt();
      selected=new Set([...selected].filter(id=>items.some(item=>item.id===id)));render();
      if(result.filterTag?.target)revealPanelFavorite(result.filterTag.target);
      if(result.notice){callbacks.showToast(result.notice.message);if(result.notice.issues.length)callbacks.showFailure('部分右鍵收藏未完成',result.notice.issues.join('\n'));}
    } catch(e) {if(request===revision){loaded=false;render();callbacks.showFailure('無法讀取收藏',e);}}
  }
  function revealPanelFavorite(target){
    if(!target||!active||busy||document.querySelector('dialog[open]'))return;
    const list=visibleItems(),index=list.findIndex(r=>r.id===target.id&&r.path===target.path);
    if(index<0){callbacks.showToast('此收藏已變更，請重新選擇。');return;}
    window.favoriteLayout?.revealResult();
    const ids=[target.id];
    selected=new Set(ids);pageIndex=Math.floor(index/window.settingsUI.get().pageSize);render();
    const row=[...$('favorite-list').children].find(r=>r.dataset.id===target.id);
    row?.querySelector('input')?.focus({preventScroll:true});
    // Wait for the responsive heading before positioning below the sticky column names.
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(!active||!selected.has(target.id))return;
      const current=[...$('favorite-list').children].find(r=>r.dataset.id===target.id);
      if(!current)return;
      const scroll=$('favorite-table-scroll'),header=$('favorite-columns').offsetHeight;
      const top=current.getBoundingClientRect().top-scroll.getBoundingClientRect().top;
      scroll.scrollTop+=top-header-Math.max(0,(scroll.clientHeight-header-current.offsetHeight)/2);
    }));
    if(target.op==='edit'||target.op==='relink'){
      edit(ids);
      $(target.op==='edit'?'favorite-edit-tags':'btn-fav-relink').focus();
    }else if(target.op==='remove')requestRemove(ids);
  }
  function reportTrash(result){
    if(result.canceled)return;
    callbacks.showToast(`已回收 ${result.trashed} 個來源，移除 ${result.removed} 項收藏連結`);
    if(result.failures?.length)callbacks.showFailure('部分項目未完成，請核對路徑',result.failures.join('\n'));
  }
  async function run(task,refreshAfter=false) {
    if(busy)return;
    busy=true;render();closeMenu();
    try {await task();if(refreshAfter)await refresh();}
    catch(e){callbacks.showFailure('收藏操作未完成',e);}
    finally {busy=false;render();}
  }
  function reportAdded(result,tag='') {
    if(result.canceled)return;
    const applied=tag&&(result.added||result.existing)?'；已套用「'+tag+'」':'';
    callbacks.showToast(`已收藏 ${result.added} 項；${result.existing} 項已存在${applied}`,'success');
    if(result.issues?.length)callbacks.showFailure('部分項目未能收藏',result.issues.join('\n'));
  }
  async function addPaths(paths,tag='') {
    await run(async()=>reportAdded(await api.add(paths,tag?[tag]:[]),tag),true);
  }
  function fileDrop() {
    if(!active||busy)return null;
    if($('favorite-files-layout').hidden)return {hint:'放開以加入收藏',apply:addPaths};
    const tag=activeTagName||window.favoriteLayout?.customTag()||'';
    return {
      hint:tag?'放開以收藏並加上「'+tag+'」':'放開以加入收藏（新項目不加標籤）',
      apply:paths=>addPaths(paths,tag)
    };
  }
  async function importSelected() {
    if(!selected.size)return;
    await run(async()=>{
      const result=await api.toRename([...selected],$('favorite-recursive').checked);
      callbacks.addToRename(result);setView('rename');
    });
  }
  async function batchFromMenu(ids,kind){await run(async()=>{const result=await (kind==='locations'?api.openLocations(ids):api.batchOpenConfirmed(ids));if(result.canceled)return;if(!result.failures.length)for(const id of ids)window.favoriteLayout?.used(false,id);callbacks.showToast(`已開啟 ${result.opened} 項`);if(result.failures.length)callbacks.showFailure('部分項目未能開啟',result.failures.join('\n'));});}
  function requestBulkOpen(){if(busy||!selected.size)return;if(selected.size>20){callbacks.showFailure('開啟項目過多','每次最多開啟 20 項，請縮小選取範圍。');return;}openingIds=[...selected];$('favorite-open-description').textContent=`將使用系統預設程式開啟 ${openingIds.length} 個檔案／資料夾，包含跨頁選取。外部程式可能有自己的網路行為。`;$('favorite-open-dialog').showModal();}
  function moveSelected(){if(busy||!selected.size)return;const found=items.filter(item=>selected.has(item.id));if(found.some(item=>!['file','folder'].includes(item.type)||item.status!=='ready')){callbacks.showFailure('無法搬移','請選取可使用的檔案或資料夾；資料夾會連同子檔案搬移並保留層級。');return;}window.movingUI.start(found.map(item=>item.path));}
  async function open(item) {await run(async()=>{await api.open(item.id);window.favoriteLayout?.used(false,item.id);});}
  function edit(ids=[...selected]) {
    if(busy||!ids.length)return;
    const found=items.filter(item=>ids.includes(item.id));if(found.length!==ids.length)return;
    editingIds=[...ids];pendingLink=null;
    $('favorite-edit-title').textContent=ids.length===1?'編輯收藏':`編輯 ${ids.length} 項收藏的標籤`;
    $('favorite-single-fields').classList.toggle('hidden',ids.length!==1);
    $('favorite-label').value=ids.length===1?found[0].label:'';
    $('favorite-path').value=ids.length===1?found[0].path:'';
    const common=found[0].tags.filter(tag=>found.every(item=>item.tags.some(value=>value.toLocaleLowerCase()===tag.toLocaleLowerCase())));
    $('favorite-edit-tags').value=common.join(', ');
    $('favorite-edit-note').textContent=ids.length===1?'最多 20 個標籤，每個最多 32 個字元。':'儲存後會以輸入的標籤取代全部所選項目的現有標籤，包含目前未顯示的項目。';
    closeMenu();$('favorite-edit-dialog').showModal();
  }
  function editDisplayLabel(item){
    labelItemId=item.id;
    const input=$('favorite-display-label');
    input.value=item.label;
    input.placeholder=basename(item.path);
    $('favorite-label-dialog').showModal();
  }
  function requestRemove(ids=[...selected]) {
    if(busy||!ids.length)return;
    removingIds=[...ids];closeMenu();$('favorite-trash-files').checked=false;$('btn-fav-remove-confirm').textContent='移除收藏';
    $('favorite-remove-description').textContent=`即將移除 ${ids.length} 項收藏紀錄，包含已選取但目前未顯示的項目。`;
    $('favorite-remove-dialog').showModal();
  }
  // SharedContextMenu: keep the owner alive while a sibling scrolls independently.
  let flyout,owner,hoverTimer,returnTarget;
  function closeChild(){
    clearTimeout(hoverTimer);
    owner?.setAttribute('aria-expanded','false');
    owner=null;
    flyout?.remove();flyout=null;
  }
  function closeMenu(restore=false){
    closeChild();
    $('favorite-context-menu')?.classList.add('hidden');
    $('favorite-more').open=false;
    if(restore===true)returnTarget?.focus?.({preventScroll:true});
  }
  function place(menu,x,y) {
    menu.style.left=Math.max(8,Math.min(x,window.innerWidth-menu.offsetWidth-8))+'px';
    menu.style.top=Math.max(8,Math.min(y,window.innerHeight-menu.offsetHeight-8))+'px';
  }
  function expand(trigger,action,focus){
    clearTimeout(hoverTimer);
    if(owner!==trigger){
      closeChild();
      owner=trigger;owner.setAttribute('aria-expanded','true');
      flyout=node('div','favorite-context-menu');
      flyout.id='favorite-submenu';
      flyout.setAttribute('role','menu');flyout.setAttribute('aria-label',action.label);
      flyout.onpointerenter=()=>clearTimeout(hoverTimer);
      fillMenu(flyout,action.children);
      document.body.append(flyout);
      const r=trigger.parentElement.getBoundingClientRect(),b=trigger.getBoundingClientRect();
      const left=r.right+flyout.offsetWidth>innerWidth-8&&r.left>innerWidth-r.right;
      place(flyout,left?r.left-flyout.offsetWidth+2:r.right-2,b.top-6);
    }
    if(focus)flyout.querySelector('button:not(:disabled)')?.focus();
  }
  function fillMenu(menu,actions){
    menu.replaceChildren();
    for(const action of actions){
      if(action.caption){menu.append(node('div','sc-caption',action.caption));continue;}
      if(action.separator&&menu.children.length)menu.append(document.createElement('hr'));
      const parts=action.label.split(/ · (?=(?:Ctrl\+|Alt\+|Shift\+|Esc$|F\d+$|Delete$))/);
      const sub=action.children?.length;
      const el=button(parts[0],()=>{
        if(sub){expand(el,action,true);return;}
        closeMenu(true);action.run();
      },'');
      el.setAttribute('role','menuitem');el.disabled=Boolean(action.disabled);
      if(window.favoriteLayout){
        const fallback=sub?'folder':/複製/.test(action.label)?'copy':/移除|刪除/.test(action.label)?'trash':/檢視|預覽|查看/.test(action.label)?'view':'file';
        el.prepend(window.favoriteLayout.icon(action.icon||fallback));
      }
      if(action.disabled&&action.reason)el.title=action.reason;
      if(action.danger)el.classList.add('f-remove');
      if(parts[1])el.append(node('kbd','',parts[1]));
      if(sub){
        el.setAttribute('aria-haspopup','menu');el.setAttribute('aria-expanded','false');
        const arrow=node('span','sc-arrow','›');arrow.setAttribute('aria-hidden','true');el.append(arrow);
      }
      if(menu!==flyout)el.onpointerenter=()=>{
        clearTimeout(hoverTimer);
        if(el!==owner)hoverTimer=setTimeout(()=>sub&&!el.disabled?expand(el,action,false):closeChild(),200);
      };
      menu.appendChild(el);
    }
  }
  function menuAt(event,actions) {
    closeMenu();const menu=$('favorite-context-menu');
    returnTarget=event.currentTarget?.focus?event.currentTarget:document.activeElement;
    menu.setAttribute('aria-label',actions.find(a=>a.caption)?.caption||'更多操作');
    fillMenu(menu,actions);
    menu.classList.remove('hidden');
    menu.onscroll=closeChild;
    menu.onpointerleave=()=>clearTimeout(hoverTimer);
    const rect=event.currentTarget?.getBoundingClientRect?.();
    const x=event.clientX||rect?.left||20,y=event.clientY||rect?.bottom||80;
    place(menu,x+menu.offsetWidth>window.innerWidth-8?x-menu.offsetWidth:x,
     y+menu.offsetHeight>window.innerHeight-8&&y>menu.offsetHeight?y-menu.offsetHeight:y);
    menu.querySelector('button:not(:disabled)')?.focus();
  }
  function menuKey(event){
    const root=$('favorite-context-menu');
    if(!root||root.classList.contains('hidden')||event.isComposing)return;
    const key=event.key;
    if(key==='Tab'){closeMenu(true);return;}
    if(!['Escape','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','Enter',' '].includes(key))return;
    event.preventDefault();event.stopImmediatePropagation();
    clearTimeout(hoverTimer);
    const active=document.activeElement,inSub=flyout?.contains(active);
    if(key==='Escape'||key==='ArrowLeft'){
      if(owner){const b=owner;closeChild();b.focus();}
      else if(key==='Escape')closeMenu(true);
      return;
    }
    if(key==='ArrowRight'||key==='Enter'||key===' '){
      if((inSub||root.contains(active))&&(key!=='ArrowRight'||active.hasAttribute('aria-haspopup')))active.click();
      return;
    }
    if(!inSub)closeChild();
    const buttons=[...(inSub?flyout:root).querySelectorAll('button:not(:disabled)')];
    const index=buttons.indexOf(active),n=buttons.length;
    buttons[key==='Home'?0:key==='End'?n-1:(index+(key==='ArrowDown'?1:-1)+n)%n]?.focus();
  }

  function groupActions(actions,groups){
    const grouped=new Set(),folders=[];
    for(const [label,pattern] of groups){
      const children=actions.filter(a=>!grouped.has(a)&&pattern.test(a.label));
      if(children.length<2)continue;
      children.forEach(a=>grouped.add(a));
      folders.push({label,children,separator:!folders.length});
    }
    return [...actions.filter(a=>!a.danger&&!grouped.has(a)),...folders,
      ...actions.filter(a=>a.danger&&!grouped.has(a))];
  }
  function showItemMenu(event,item,single=false) {
    const ids=!single&&selected.has(item.id)?[...selected]:[item.id];
    const actions=[
      {icon:'view',label:'開啟',disabled:item.status!=='ready',run:()=>open(item)},
      {icon:'folder',label:'顯示所在位置',disabled:item.status!=='ready',run:()=>run(()=>api.show(item.id))},
      ...(window.smartPreview&&ids.length===1&&item.type!=='folder'?[{icon:'view',label:'智慧開啟',disabled:item.status!=='ready',run:()=>window.smartPreview.open({area:'favorites',id:item.id})},
       {icon:'view',label:'唯讀預覽',disabled:item.status!=='ready',run:()=>window.smartPreview.open({area:'favorites',id:item.id},'inline')}]:[]),
      ...(window.fileCompareUI?[{icon:'branch',label:'帶入檔案比較',disabled:ids.length>2,run:()=>window.fileCompareUI.fromFavorites(ids)}]:[]),
      ...(window.stickerSettingsUI?.enabled('favorites')?[{icon:'pin',label:'釘選為桌面便條',run:()=>run(async()=>{
       await window.stickerSettingsUI.pin('favorites',{id:item.id,kind:'favorite'});
       callbacks.showToast('已釘選桌面便條');
      })}]:[]),
      {icon:'edit',separator:true,label:'重新命名顯示名稱…',run:()=>editDisplayLabel(item)},
      {icon:'tag',label:ids.length===1?'編輯標籤／重新連結':`編輯 ${ids.length} 項的標籤`,run:()=>edit(ids)},
      {icon:'plus',label:`快速加入標籤（${ids.length} 項）`,run:()=>quickTag(ids)},
      {icon:'reset',label:'只重新連結此項目',run:()=>edit([item.id])},
      {icon:'copy',separator:true,label:'複製完整路徑',run:()=>run(async()=>{await api.copy(item.id);callbacks.showToast('已複製路徑');})},
      {icon:'play',label:'複製啟動參數',run:()=>run(async()=>{await window.desktopAPI.copyLaunchItem('favorite',item.id);callbacks.showToast('已複製啟動參數');})},
      {icon:'branch',label:`加入重新命名（${ids.length} 項）`,run:()=>{selected=new Set(ids);importSelected();}},
      ...(ids.length>1?[{icon:'view',separator:true,label:`批次開啟所選（${ids.length} 項）`,run:()=>{selected=new Set(ids);requestBulkOpen();}}]:[]),
      ...(ids.length>1?[{icon:'folder',label:`批次開啟所選的所在資料夾（去重）`,run:()=>batchFromMenu(ids,'locations')}]:[]),
      {icon:'branch',label:`搬移所選項目（${ids.length} 項）`,run:()=>{selected=new Set(ids);moveSelected();}},
      {icon:'trash',separator:true,danger:true,label:`移除收藏（${ids.length} 項）`,run:()=>requestRemove(ids)}
    ];
    menuAt(event,groupActions(actions,[
      ['傳送至',/^(帶入|釘選|加入重新命名)/],['批次操作',/^(批次開啟|搬移所選)/],
      ['標籤與連結',/^(編輯.*標籤|快速加入|只重新連結)/]
    ]));
  }
  function manageTag(tag,deleting){
    managedTag={...tag,deleting,ids:items.filter(item=>item.tags.some(value=>value.toLocaleLowerCase()===tag.key)).map(item=>item.id)};closeMenu();$('tag-trash-files').checked=false;$('tag-trash-files').disabled=true;$('tag-trash-files-field').hidden=!deleting;$('tag-remove-favorites').checked=false;$('tag-remove-favorites-field').hidden=!deleting;$('tag-remove-favorites-note').hidden=!deleting;$('tag-manage-title').textContent=deleting?'刪除標籤？':'重新命名／合併標籤';$('btn-tag-manage-confirm').textContent=deleting?'刪除標籤':'儲存標籤';$('tag-manage-description').textContent=`「${tag.name}」影響 ${tag.count} 項收藏。`+(deleting?'預設只移除此標籤；沒有其他標籤的收藏會列入未分類。勾選下方選項可一併移除這些收藏連結。':'輸入既有標籤名稱可合併，不會產生重複標籤。');$('tag-manage-name').value=tag.name;$('tag-manage-field').hidden=deleting;$('tag-manage-dialog').showModal();
  }
  function openColumns(){
    columnDraft=[...model.columns(window.settingsUI.get().favoriteColumns),...Object.keys(model.COLUMNS).filter(key=>!window.settingsUI.get().favoriteColumns.includes(key))].map(key=>({key,checked:window.settingsUI.get().favoriteColumns.includes(key)}));renderColumnEditor();$('favorite-columns-dialog').showModal();
  }
  function renderColumnEditor(){
    const container=$('favorite-columns-editor');container.replaceChildren();
    columnDraft.forEach((entry,index)=>{const row=node('div','column-editor-row'),label=node('label'),check=node('input');check.type='checkbox';check.checked=entry.checked||entry.key==='name';check.disabled=entry.key==='name';check.addEventListener('change',()=>entry.checked=check.checked);label.append(check,node('span','',model.COLUMNS[entry.key].label));row.appendChild(label);
      for(const direction of [-1,1]){const move=button(direction===-1?'↑':'↓',()=>{[columnDraft[index],columnDraft[index+direction]]=[columnDraft[index+direction],columnDraft[index]];renderColumnEditor();},'btn btn-ghost');move.disabled=entry.key==='name'||index+direction<1||index+direction>=columnDraft.length;move.setAttribute('aria-label',model.COLUMNS[entry.key].label+(direction===-1?'上移':'下移'));row.appendChild(move);}container.appendChild(row);
    });
  }
  function queuePrompt(){clearTimeout(promptTimer);if(!pendingPromptIds.size)return;promptTimer=setTimeout(()=>{if(busy||callbacks.isBusy()||document.querySelector('dialog[open]')){queuePrompt();return;}quickTag([...pendingPromptIds]);},350);}
  function quickTag(ids=[...selected]){
    if(busy||!ids.length)return;taggingIds=ids.filter(id=>items.some(item=>item.id===id));if(!taggingIds.length){for(const id of ids)pendingPromptIds.delete(id);api.acknowledgeTags(ids).catch(()=>{});return;}
    closeMenu();$('quick-tag-title').textContent=`加入標籤 · ${taggingIds.length} 項`;$('quick-tag-input').value='';$('quick-tag-error').textContent='';$('quick-tag-suggestions').replaceChildren();
    for(const tag of [...(window.favoriteLayout?.customTag()?[{name:window.favoriteLayout.customTag()}]:[]),...model.tagList(items,'recent','desc').slice(0,16)])$('quick-tag-suggestions').appendChild(button(tag.name,()=>{const values=$('quick-tag-input').value.split(/[,，]/).map(t=>t.trim()).filter(Boolean);if(!values.some(t=>t.toLocaleLowerCase()===tag.key))values.push(tag.name);$('quick-tag-input').value=values.join(', ');},'favorite-badge'));
    $('quick-tag-dialog').showModal();$('quick-tag-input').focus();
  }
  async function finishTagPrompt(){const ids=[...taggingIds];await api.acknowledgeTags(ids);for(const id of ids)pendingPromptIds.delete(id);$('quick-tag-dialog').close();queuePrompt();}
  async function updateContextStatus() {
    try {
      contextState=await api.contextStatus();
      $('favorite-context-status').textContent=(contextState.enabled?'已啟用。':'未啟用。')+contextState.reason;
      $('btn-context-menu').disabled=!contextState.supported;
      $('btn-context-menu').textContent=contextState.enabled?'停用右鍵收藏':'啟用右鍵收藏';
    } catch(e){$('favorite-context-status').textContent=String(e.message||e);$('btn-context-menu').disabled=true;}
  }
  async function init(options) {
    callbacks=options;
    window.workspaceFavoritesUI?.init(options);
    let activation;
    navigation=window.studioNavigation.create({
      document,
      canNavigate,
      onShow:view=>{
        window.everythingTrackingUI?.activate(view==='tracking');
        active=view==='favorites';
        if(active){window.workspaceFavoritesUI?.activate();window.favoriteLayout?.activate();}
        settingsActive=!['rename','favorites'].includes(view);
        closeMenu();
        if(view==='file-compare')activation=window.fileCompareUI?.activate();
        if(view==='text-compare')activation=window.textCompareUI?.activate();else window.textCompareUI?.deactivate?.();
        if(view==='zip')window.zipUpdateUI?.activate();else window.zipUpdateUI?.deactivate?.();
        if(view==='home')window.homeUI?.activate();
        if(view==='notes')activation=window.notesUI?.activate();
        if(view==='search')window.appSearchUI?.activate();else window.appSearchUI?.deactivate?.(view);
        if(['planning','snippets'].includes(view)||Object.hasOwn(window.toolboxModel?.pages||{},view))activation=window.productivityUI?.activate(view);
        if(view==='prompt-builder')window.promptBuilderUI?.activate();
        if(view==='logs')window.productivityUI?.openLogs();
        if(['settings','info'].includes(view))window.settingsUI.refreshInfo();
        if(view==='settings'&&window.settingsUI.get().settingsTab==='data')activation=window.productivityUI?.activateBackup();
        if(view==='info')$('info-title').focus();
        $('drop-overlay').querySelector('strong').textContent=active?'放開以收藏位置':'放開以加入檔案';
      }
    });
    navigation.configure(window.settingsUI.get().navigation);
    window.pathImportUI.init({isBusy:()=>busy||callbacks.isBusy(),showToast:callbacks.showToast,showFailure:callbacks.showFailure,onImported:refresh});
    window.sidebarResize.init({getWidth:()=>window.settingsUI.get().tagPanelWidth,save:value=>window.settingsUI.update({tagPanelWidth:value}),isBusy:()=>busy||callbacks.isBusy()});
    $('btn-tag-manage-cancel').addEventListener('click',()=>$('tag-manage-dialog').close());
    $('tag-trash-files').addEventListener('change',()=>{$('btn-tag-manage-confirm').textContent=$('tag-trash-files').checked?'下一步：確認回收檔案':'刪除標籤及收藏連結';});
    $('favorite-trash-files').addEventListener('change',()=>{$('btn-fav-remove-confirm').textContent=$('favorite-trash-files').checked?'下一步：確認回收檔案':'移除收藏';});
    $('tag-remove-favorites').addEventListener('change',()=>{$('tag-trash-files').disabled=!$('tag-remove-favorites').checked;if(!$('tag-remove-favorites').checked)$('tag-trash-files').checked=false;$('btn-tag-manage-confirm').textContent=$('tag-remove-favorites').checked?'刪除標籤及收藏連結':'刪除標籤';});
    $('tag-manage-form').addEventListener('submit',event=>{event.preventDefault();const tag=managedTag;if(!tag)return;const replacement=tag.deleting?null:$('tag-manage-name').value.trim();if(!tag.deleting&&!replacement){$('tag-manage-name').focus();return;}const removeFavorites=tag.deleting&&$('tag-remove-favorites').checked;$('tag-manage-dialog').close();run(async()=>{const result=await api.manageTag(tag.name,replacement,tag.count,{removeFavorites,expectedIds:tag.ids,trashFiles:removeFavorites&&$('tag-trash-files').checked});if(result.canceled)return;if(result.trashed!==undefined){reportTrash(result);return;}if(activeTag===tag.key)activeTag=replacement===null?null:replacement.toLocaleLowerCase();callbacks.showToast(result.removed?`已刪除標籤並移除 ${result.removed} 項收藏連結，實際檔案已保留`:`已更新 ${result.updated} 項收藏的標籤`);},true);});
    $('btn-fav-import-paths').addEventListener('click',()=>window.pathImportUI.open());
    window.desktopAPI.onChanged(payload=>{if(payload.settings?.explorerTagPrompt===false){pendingPromptIds.clear();clearTimeout(promptTimer);}});
    $('favorite-columns').addEventListener('contextmenu',event=>{event.preventDefault();openColumns();});
    $('btn-fav-columns').addEventListener('click',openColumns);
    for(const mode of ['list','icons'])$('favorite-view-'+mode).addEventListener('click',()=>{if(!busy){closeMenu();window.settingsUI.update({favoriteView:mode});}});
    $('btn-columns-cancel').addEventListener('click',()=>$('favorite-columns-dialog').close());
    $('btn-columns-default').addEventListener('click',()=>{columnDraft=[...model.DEFAULT_COLUMNS,...Object.keys(model.COLUMNS).filter(key=>!model.DEFAULT_COLUMNS.includes(key))].map(key=>({key,checked:model.DEFAULT_COLUMNS.includes(key)}));renderColumnEditor();});
    $('btn-columns-save').addEventListener('click',()=>{window.settingsUI.update({favoriteColumns:columnDraft.filter(entry=>entry.checked||entry.key==='name').map(entry=>entry.key)});$('favorite-columns-dialog').close();});
    $('btn-fav-quick-tag').addEventListener('click',()=>quickTag());
    $('btn-quick-tag-cancel').addEventListener('click',()=>finishTagPrompt().catch(e=>callbacks.showFailure('無法略過標籤',e)));
    $('quick-tag-dialog').addEventListener('cancel',event=>{event.preventDefault();if(tagSaving)return;finishTagPrompt().catch(e=>callbacks.showFailure('無法略過標籤',e));});
    $('quick-tag-form').addEventListener('submit',async event=>{event.preventDefault();if(tagSaving)return;const tags=$('quick-tag-input').value.split(/[,，\n]/).map(t=>t.trim()).filter(Boolean);if(!tags.length){$('quick-tag-error').textContent='請輸入至少一個標籤，或按略過。';return;}tagSaving=true;for(const id of ['btn-quick-tag-save','btn-quick-tag-cancel'])$(id).disabled=true;try{await api.addTags([...taggingIds],tags);await finishTagPrompt();await refresh();callbacks.showToast('已加入標籤並保留原標籤','success');}catch(e){$('quick-tag-error').textContent=String(e.message||e);}finally{tagSaving=false;for(const id of ['btn-quick-tag-save','btn-quick-tag-cancel'])$(id).disabled=false;}});
    $('tag-sort').addEventListener('change',()=>window.settingsUI.update({tagSort:$('tag-sort').value}));
    $('tag-direction').addEventListener('click',()=>window.settingsUI.update({tagDirection:window.settingsUI.get().tagDirection==='asc'?'desc':'asc'}));
    $('favorite-sort').addEventListener('change',()=>{pageIndex=0;window.settingsUI.update({favoriteSort:$('favorite-sort').value});});
    $('favorite-direction').addEventListener('click',()=>window.settingsUI.update({favoriteDirection:window.settingsUI.get().favoriteDirection==='asc'?'desc':'asc'}));
    $('btn-fav-open').addEventListener('click',requestBulkOpen);
    $('btn-fav-copy').addEventListener('click',()=>run(async()=>{await api.copyMany([...selected]);callbacks.showToast('已複製所選路徑');}));
    $('btn-fav-move').addEventListener('click',moveSelected);
    $('btn-fav-open-cancel').addEventListener('click',()=>$('favorite-open-dialog').close());
    $('btn-fav-open-confirm').addEventListener('click',()=>{const ids=[...openingIds];$('favorite-open-dialog').close();run(async()=>{const result=await api.bulkOpen(ids);if(!result.failures.length)for(const id of ids)window.favoriteLayout?.used(false,id);callbacks.showToast(`已開啟 ${result.opened} 項`);if(result.failures.length)callbacks.showFailure('部分項目未能開啟',result.failures.join('\n'));});});
    document.addEventListener('keydown',event=>{
      if(!active||(window.workspaceFavoritesUI?.isFiles?.()===false||window.workspaceFavoritesUI?.isWorkspace())||busy||callbacks.isBusy()||window.movingUI.hasOpenDialog()||document.querySelector('dialog[open]')||event.target.closest('input,textarea,select,[contenteditable="true"]'))return;
      const action=window.studioShortcuts.match(event);if(!action)return;event.preventDefault();
      const actions={selectAll:()=>{for(const item of visibleItems())selected.add(item.id);render();},clear:()=>{selected.clear();render();},search:()=>{window.favoriteLayout?.expand(false);$('favorite-search').focus();},open:requestBulkOpen,copy:()=>$('btn-fav-copy').click(),edit:()=>edit(),remove:()=>requestRemove(),refresh,add:()=>$('btn-fav-add-files').click(),rename:importSelected,move:moveSelected,undo:()=>$('btn-undo').click(),quickTag:()=>quickTag(),importPaths:()=>window.pathImportUI.open()};actions[action]?.();
    });
    $('tab-zip').addEventListener('click',()=>setView('zip'));
    // Only the general File Tools launcher remembers a tab. A direct rename,
    // workflow handoff or rules shortcut must always reach its exact destination.
    $('tab-rename').addEventListener('click',()=>setView(window.fileTools?.preferredPage()||'rename'));
    $('tab-tracking').addEventListener('click',()=>setView('tracking'));
    $('tab-favorites').addEventListener('click',()=>{setView('favorites');refresh();});
    $('tab-settings').addEventListener('click',()=>setView('settings'));
    $('btn-fav-settings').addEventListener('click',()=>window.settingsUI.openCategory('favorites'));
    $('btn-fav-add-files').addEventListener('click',()=>run(async()=>reportAdded(await api.choose('file')),true));
    $('btn-fav-add-folders').addEventListener('click',()=>run(async()=>reportAdded(await api.choose('folder')),true));
    $('btn-fav-refresh').addEventListener('click',refresh);
    for(const id of ['favorite-search','favorite-type','favorite-status'])$(id).addEventListener(id==='favorite-search'?'input':'change',()=>{pageIndex=0;render();});
    $('favorite-page-prev').addEventListener('click',()=>{pageIndex--;render();});
    $('favorite-page-next').addEventListener('click',()=>{pageIndex++;render();});
    $('btn-fav-select-all').addEventListener('click',()=>{for(const item of paginate(visibleItems(),pageIndex,window.settingsUI.get().pageSize).rows)selected.add(item.id);render();});
    $('btn-fav-select-none').addEventListener('click',()=>{selected.clear();render();});
    $('btn-fav-edit').addEventListener('click',()=>edit());
    $('btn-fav-remove').addEventListener('click',()=>requestRemove());
    $('btn-fav-rename').addEventListener('click',importSelected);
    $('btn-favorite-selected').addEventListener('click',()=>addPaths(callbacks.getSelectedPaths()));
    $('btn-fav-edit-cancel').addEventListener('click',()=>$('favorite-edit-dialog').close());
    const selectReplacement=async dropped=>{
      if(editingIds.length!==1)return;
      const button=$('btn-fav-relink');button.disabled=true;
      try {const filepath=await api.chooseLink(editingIds[0],dropped);if(filepath){pendingLink=filepath;$('favorite-path').value=filepath;}}
      catch(e){callbacks.showFailure('無法選擇新位置',e);}
      finally{button.disabled=false;}
    };
    $('btn-fav-relink').addEventListener('click',()=>selectReplacement());
    const drop=window.studioFileDrop;
    for(const id of ['favorite-path','btn-fav-relink'])drop?.bind(id,paths=>selectReplacement(drop.single(paths)),()=>editingIds.length===1&&!$('btn-fav-relink').disabled);

    $('favorite-label-cancel').addEventListener('click',()=>$('favorite-label-dialog').close());
    $('favorite-label-form').addEventListener('submit',event=>{
      event.preventDefault();
      const id=labelItemId,label=$('favorite-display-label').value;
      $('favorite-label-dialog').close();
      run(async()=>{await api.update([id],{label});callbacks.showToast('已更新收藏顯示名稱','success');},true);
    });
    $('favorite-edit-form').addEventListener('submit',event=>{
      event.preventDefault();const ids=[...editingIds],changes={tags:$('favorite-edit-tags').value.split(/[,，\n]/)};
      if(ids.length===1){changes.label=$('favorite-label').value;if(pendingLink!==null)changes.path=pendingLink;}
      $('favorite-edit-dialog').close();run(async()=>{await api.update(ids,changes);callbacks.showToast('已儲存收藏設定','success');},true);
    });
    $('btn-fav-remove-cancel').addEventListener('click',()=>$('favorite-remove-dialog').close());
    $('btn-fav-remove-confirm').addEventListener('click',()=>{
      const ids=[...removingIds];$('favorite-remove-dialog').close();run(async()=>{const result=await api.remove(ids,{trashFiles:$('favorite-trash-files').checked});if(result.trashed!==undefined)reportTrash(result);else callbacks.showToast('已移除收藏，實際檔案已保留');},true);
    });
    $('btn-context-menu').addEventListener('click',async()=>{
      if(!contextState?.supported)return;
      $('btn-context-menu').disabled=true;
      try {await api.setContext(!contextState.enabled);await updateContextStatus();}
      catch(e){callbacks.showFailure('右鍵選單設定未完成',e);await updateContextStatus();}
    });
    document.addEventListener('pointerdown',event=>{
      if(!$('favorite-context-menu').contains(event.target)&&!flyout?.contains(event.target))closeMenu();
    });
    document.addEventListener('keydown',menuKey,true);
    window.addEventListener('resize',()=>closeMenu());
    window.addEventListener('blur',()=>closeMenu());
    window.addEventListener('focus',()=>{if(active)refresh();});
    api.onChanged(payload=>{if(payload.trashedPaths?.length)callbacks.onTrashed?.(payload.trashedPaths);if(payload.activate&&setView('favorites'))window.workspaceFavoritesUI?.showFiles();refresh();});
    setView(window.settingsUI.get().startPage);await Promise.all([refresh(),activation]);await updateContextStatus();
  }
  window.favoritesUI=Object.freeze({navigationState:()=>({
      view:navigation?.current()||'unknown',lastBlock,busy:window.productivityUI?.isBusy?.()?'productivity':busyReason()
    }),configureNavigation:value=>navigation?.configure(value),init,isActive:()=>active,isSettings:()=>settingsActive,addPaths,fileDrop,refresh,render,resetPage:()=>{pageIndex=0;},
    hasOpenDialog:()=>$('everything-tag-dialog').open||$('everything-dialog').open||$('tag-manage-dialog').open||$('favorite-edit-dialog').open||$('favorite-label-dialog').open||$('favorite-remove-dialog').open||$('favorite-open-dialog').open||$('favorite-columns-dialog').open||$('quick-tag-dialog').open||window.pathImportUI.hasOpenDialog()||window.movingUI.hasOpenDialog(),
    selection:()=>({kind:'favorites',ids:[...selected]}),showMenu:menuAt,groupActions,openColumns,showItem:async id=>{if(busy)return false;if(!loaded)await refresh();if(!items.some(item=>item.id===id))throw new Error('收藏已移除');if(!setView('favorites'))return false;window.workspaceFavoritesUI?.showFiles();window.favoriteLayout?.reset(false);activeTag=null;$('favorite-search').value=items.find(item=>item.id===id).path;$('favorite-type').value='all';$('favorite-status').value='all';selected=new Set([id]);pageIndex=0;render();return true;},show:view=>setView(view),showTag:tag=>{if(typeof tag!=='string'||!tag.trim()||busy)return false;if(!setView('favorites'))return false;window.workspaceFavoritesUI?.showFiles();window.favoriteLayout?.reset(false);activeTag=tag.trim().toLocaleLowerCase();$('favorite-search').value='';$('favorite-type').value='all';$('favorite-status').value='all';pageIndex=0;selected.clear();render();return true;},
    showSourceMenu:(event,filepath)=>{
      if(busy||!callbacks)return;
      const paths=callbacks.getSelectedPaths(),actions=[{label:'☆ 收藏此檔案',run:()=>addPaths([filepath])}];
      if(paths.length>1&&paths.includes(filepath))actions.push({label:`☆ 收藏選取的 ${paths.length} 個檔案`,run:()=>addPaths(paths)});
      menuAt(event,actions);
    }});
})();
