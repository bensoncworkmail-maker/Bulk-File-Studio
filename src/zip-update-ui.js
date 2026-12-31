'use strict';
(()=>{
 const api=window.zipUpdateAPI;if(!api)return;const view=window.zipUpdateView||globalThis.zipUpdateView;let prefs=view.normalize(window.settingsUI?.get()?.zipUpdateView);const $=id=>document.getElementById('zip-update-'+id),root=$('page');if(!root)return;
 const labels={added:'新增',changed:'內容不同',same:'內容相同',blocked:'無法處理',source:'待比較',completed:'已完成',partial:'部分完成',canceled:'已停止',running:'未完成，可檢查／還原',restored:'已還原','partial-undo':'部分還原'};
 const node=(tag,text,cls)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el;};
 // Resolve by extension only. Never unpack an entry just to obtain its icon.
 const glyphs=new Map();
 let iconQueue=Promise.resolve();
 const visibleIcons=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(entries=>{
  for(const {target:img,isIntersecting} of entries){
   if(!isIntersecting)continue;
   visibleIcons.unobserve(img);
   const ext=img.dataset.ext;
   if(!glyphs.has(ext)){
    if(glyphs.size>=128)glyphs.delete(glyphs.keys().next().value);
    iconQueue=iconQueue.then(()=>api.command('type-icon',ext)).catch(()=>'');
    glyphs.set(ext,iconQueue);
   }
   glyphs.get(ext).then(url=>{if(img.isConnected&&/^data:image\/png;base64,/.test(url))img.src=url;});
  }
 });
 window.zipGlyph=(el,name,folder=false)=>{
  if(!visibleIcons)return;
  const img=node('img',undefined,'zt-glyph');
  img.src=folder?'folder-icon.svg':'file-icon.svg';img.alt='';el.prepend(img);
  const ext=String(name).match(/\.([a-z0-9]{1,12})$/i)?.[1];
  if(!folder&&ext&&desk?.options().icons!==false&&window.settingsUI?.get()?.everythingFileIcons!==false){
   img.dataset.ext=ext.toLowerCase();visibleIcons.observe(img);
  }
 };
 let desk,omit=[],flatView=false;
 let data={files:[],sourceFolders:[],targetFolders:[],savedTargets:[],roots:[],runs:[],selected:{},browsers:{}},plan=null,selected=new Set(),page=0,busy=false,lastResult=null,expanded=new Set(),tree,treeKey='';
 let targetOnly=null,targetOnlyToken=null;
 let mode='compare',configuredMode,compareAnchor=null,returningFromTextCompare=false,openingReview=false;
 const tableSelection=window.tableSelection;
 const browserSelection=Object.fromEntries(['source','target'].map(kind=>[kind,tableSelection?.create({isBusy:()=>busy})]));
 const batch=window.zipBatchUI?.create({api,runTask,status:(...args)=>status(...args)});
 const creator=window.zipCreateUI?.create({api,runTask,status:(...args)=>status(...args),formatSize:bytes=>size(bytes)});
 const reviewLabels={current:'保留現有 · 不更新',incoming:'已審查 · 採用 ZIP',merged:'已暫存合併內容'};
 const browserPages={source:0,target:0},eligible=row=>['added','changed'].includes(row.status)&&row.review?.kind!=='current',status=(text,error=false)=>{$('status').textContent=text;$('status').classList.toggle('error',error);};
 const size=n=>n<1024?n+' B':n<1048576?(n/1024).toFixed(1)+' KB':(n/1048576).toFixed(1)+' MB';
 function persistView(){window.settingsUI?.update({zipUpdateView:view.normalize(prefs)});}
 function saveView(){prefs.expanded=[...expanded];persistView();}
 function jump(id){$(id).scrollIntoView({behavior:desk?.options().motion==='reduce'||window.matchMedia?.('(prefers-reduced-motion:reduce)').matches?'instant':'smooth',block:'start'});}
 const resizeHandles=[...root.querySelectorAll('[data-zip-resize]')];
 function renderPanelSize(handle){
  const key=handle.getAttribute('data-zip-resize'),{min,max,initial}=view.dimensions[key];
  const natural=prefs.layout[key]===null,value=prefs.layout[key]??initial;
  if(key==='compare')root.dataset.zjAuto=String(value===initial);
  if(key==='batch-split'){
   root.style.setProperty('--zip-batch-source-fr',value+'fr');root.style.setProperty('--zip-batch-target-fr',(100-value)+'fr');
  }else if(key==='split'){
   root.style.setProperty('--zip-source-fr',value+'fr');root.style.setProperty('--zip-target-fr',(100-value)+'fr');
  }else if(key.endsWith('split')){
   root.style.setProperty('--zip-'+key+'-first',value+'fr');root.style.setProperty('--zip-'+key+'-second',(100-value)+'fr');
  }else root.style.setProperty('--zip-'+key+'-height',natural?'auto':value+'px');
  handle.setAttribute('aria-valuemin',min);handle.setAttribute('aria-valuemax',max);
  handle.setAttribute('aria-valuenow',value);handle.setAttribute('aria-valuetext',natural?'自動高度':value+(key.endsWith('split')?'%':' 像素'));
 }
 function bindPanelResize(handle){
  const key=handle.getAttribute('data-zip-resize'),{min,max,initial,auto}=view.dimensions[key],split=key.endsWith('split');
  const panels=handle.parentElement;
  const primary=auto?document.getElementById(handle.getAttribute('aria-controls')):null;
  const increase=split?'ArrowRight':'ArrowDown',decrease=split?'ArrowLeft':'ArrowUp';
  const coordinate=event=>split?event.clientX:event.clientY;
  let drag;
  const currentSize=()=>prefs.layout[key]??(primary?.offsetHeight||initial);
  function resize(value){prefs.layout[key]=view.dimension(key,value);renderPanelSize(handle);}
  handle.addEventListener('pointerdown',event=>{
   if(event.button!==0)return;
   event.preventDefault();handle.focus();handle.setPointerCapture(event.pointerId);
   drag={id:event.pointerId,start:coordinate(event),size:currentSize()};
  });
  handle.addEventListener('pointermove',event=>{
   if(!drag||drag.id!==event.pointerId)return;
   const delta=coordinate(event)-drag.start;
   resize(drag.size+(split?100*delta/Math.max(1,panels.clientWidth-14):delta));
  });
  for(const type of ['pointerup','lostpointercapture','pointercancel'])handle.addEventListener(type,event=>{
   if(drag?.id!==event.pointerId)return;
   drag=null;persistView();
  });
  handle.addEventListener('keydown',event=>{
   if(![increase,decrease,'Home','End'].includes(event.key))return;
   event.preventDefault();
   resize(event.key==='Home'?min:event.key==='End'?max:currentSize()+(event.key===increase?1:-1)*(split?2:16));
   persistView();
  });
  handle.addEventListener('dblclick',()=>{
   prefs.layout[key]=auto?null:initial;
   renderPanelSize(handle);
   persistView();
  });
  renderPanelSize(handle);
 }
 $('create').querySelector('#zip-create-reset-layout').addEventListener('click',()=>{
  for(const handle of $('create').querySelectorAll('[data-zip-resize]')){
   const key=handle.getAttribute('data-zip-resize');
   const {initial,auto}=view.dimensions[key];
   prefs.layout[key]=auto?null:initial;
   renderPanelSize(handle);
  }
  persistView();
  status('已還原「建立 ZIP」的版面尺寸。');
 });
 function bindEntryMenu(tr,value){
  tr.tabIndex=0;
  const show=async event=>{
   event.preventDefault();event.stopPropagation();if(busy)return;
   try{await api.command('entry-menu',value);}catch(error){status(error.message||String(error),true);}
  };
  tr.addEventListener('contextmenu',show);
  tr.addEventListener('keydown',event=>{if(event.key==='ContextMenu'||event.shiftKey&&event.key==='F10')show(event);});
 }
 function renderTargetOptions(){
  const field=$('targets'),quick=$('quick-target'),savedTargets=data.savedTargets||[];
  const saved=savedTargets.indexOf(data.selected.target),recent=data.targetFolders.indexOf(data.selected.target);
  const name=folder=>(data.targetDetails||[]).find(item=>item.path===folder)?.name;
  const label=folder=>name(folder)?name(folder)+' · '+folder:folder;
  $('target-name').value=name(data.selected.target)||'';
  const empty=node('option','選擇目的地');empty.value='';field.replaceChildren(empty);
  for(const [kind,rows,title] of [['saved',savedTargets,'已儲存的常用位置'],['recent',data.targetFolders,'最近使用']]){
   if(!rows.length)continue;
   const group=node('optgroup');group.label=title;
   rows.forEach((folder,index)=>{const option=node('option',label(folder));option.value=kind+':'+index;group.append(option);});
   field.append(group);
  }
  field.value=saved>=0?'saved:'+saved:recent>=0?'recent:'+recent:'';
  const placeholder=node('option','常用目標');placeholder.value='';placeholder.disabled=true;
  quick.replaceChildren(placeholder);
  quick.append(...window.locationOptions(savedTargets,{name,current:data.selected.target}));
  quick.value='';
  quick.title=data.selected.target?'目前目標：'+data.selected.target:'切換已儲存的目標資料夾';
 }
 function invalidate(){plan=null;$('target-only-panel').open=false;extraQuery.value='';targetOnly=null;targetOnlyToken=null;renderTargetOnly();selected.clear();compareAnchor=null;page=0;lastResult=null;treeKey='';expanded.clear();}
 function options(field,values,placeholder){const old=field.value;field.replaceChildren();const empty=node('option',placeholder);empty.value='';field.append(empty);values.forEach((text,i)=>{const option=node('option',text);option.value=String(i);field.append(option);});field.value=old;}
 function sync(next){for(const kind of ['source','target'])if(next.browsers?.[kind]?.folder!==data.browsers?.[kind]?.folder){browserPages[kind]=0;browserSelection[kind]?.clear();$(kind+'-browser-query').value='';}data=next;options($('sources'),data.sourceFolders,'選擇最近來源位置');renderTargetOptions();const old=$('root').value;$('root').replaceChildren();const keep=node('option','保留 ZIP 完整層級');keep.value='';$('root').append(keep);
  const groups=window.zipPreferences?.rootGroups?.(data.roots,data.selected.target||'')||[['來源',data.roots]];
  for(const [title,paths] of groups){
   const group=node('optgroup');group.label=title;
   for(const value of paths){const option=node('option',value.split('/').join(' / '));option.value=value;option.title=value;group.append(option);}
   $('root').append(group);
  }$('root').value=data.roots.includes(old)?old:'';$('source-path').textContent=data.selected.zipPath||'尚未選擇 ZIP';$('target-path').textContent=data.selected.target||'尚未選擇目標';const sourceIndex=data.sourceFolders.indexOf(data.browsers?.source?.root);$('sources').value=sourceIndex>=0?String(sourceIndex):'';if(!desk?.isLoading())render();}
 function currentRows(){const query=$('query').value.toLowerCase(),filter=$('filter').value,sourceRoot=$('root').value;return (plan?.rows||data.files.filter(r=>!sourceRoot||r.name.startsWith(sourceRoot+'/')).map(r=>({...r,relative:sourceRoot?r.name.slice(sourceRoot.length+1):r.name,status:'source',destination:''}))).filter(r=>(!plan||filter==='all'||filter==='changes'&&r.status!=='same'||filter==='checked'&&selected.has(r.id)||filter==='unreviewed'&&r.status==='changed'&&!r.review||filter===r.status)&&(!query||(r.relative||r.name).toLowerCase().includes(query)||(r.destination||'').toLowerCase().includes(query)));}
 function makeTree(){const rows=currentRows(),key=JSON.stringify([plan?.token||data.selected.zipPath,$('filter').value,$('query').value,rows.map(r=>r.id)]);tree=window.zipUpdateTree.build(rows,prefs.sorts.compare,flatView,desk?.compact());if(key!==treeKey){treeKey=key;page=0;expanded=new Set([...tree.folders.keys()].filter(path=>$('query').value||prefs.expandAll||prefs.expanded.includes(path)));}}
 function members(path){return tree?.folders.get(path)?.members.filter(eligible)||[];}
 function renderTargetOnly(){
  if(!$('target-only-rows'))return;
  $('target-only-rows').replaceChildren(...(targetOnly?.rows||[]).map(item=>{const tr=node('tr'),cell=node('td'),tools=node('td'),file=node('button',item.relative,'zt-link');
   const action=locate=>runTask(()=>api.command('extra-file',{token:targetOnlyToken,relative:item.relative,locate}));
   file.title=item.relative;file.onclick=()=>action(false);window.zipGlyph(file,item.relative);cell.append(file);
   const locate=node('button','定位','btn btn-ghost'),copy=node('button','複製','btn btn-ghost');
   locate.onclick=()=>action(true);
   copy.onclick=async()=>{
    const target=data.selected.target,separator=target.includes('\\')?'\\':'/';
    try{
     await window.navigator.clipboard.writeText(target.replace(/[\\/]+$/,'')+separator+item.relative.replaceAll('/',separator));
     if(!busy&&root.contains(copy))status('已複製目標檔案路徑。');
    }catch{
     if(!busy&&root.contains(copy))status('無法寫入剪貼簿，請重試。',true);
    }
   };
   tools.append(locate,copy);tr.append(cell,node('td',size(item.size)),tools);return tr;}));
  const only=root.querySelector('.zj-only span');
  if(only)only.textContent='目標獨有'+(targetOnly?.complete?'（'+targetOnly.total+'）':'');
  $('target-only-next').parentElement.hidden=!targetOnly?.last;
  $('target-only-status').textContent=targetOnly?targetOnly.complete?targetOnly.total+' 個目標獨有檔案（不會更新或刪除）':'掃描不完整，無法確認獨有項目：'+targetOnly.errors.join('；'):plan?'按讀取列出目前目標獨有檔案。':'先完成比較。';
  $('target-only-page').textContent=targetOnly?(targetOnly.page+1)+'／'+(targetOnly.last+1)+' 頁':'';
 }
 const extraQuery=node('input'),extraSort=node('select'),extraPanel=$('target-only-panel');
 extraQuery.type='search';extraQuery.placeholder='搜尋目標獨有檔案';extraQuery.setAttribute('aria-label',extraQuery.placeholder);
 extraSort.setAttribute('aria-label','排序目標獨有檔案');
 if(visibleIcons){['路徑 ↑','路徑 ↓','大小 ↓','大小 ↑'].forEach(s=>extraSort.add(new Option(s)));
 const extraTools=node('div',undefined,'zt-filters');
 extraTools.append(extraQuery,extraSort);$('target-only-refresh').before(extraTools);
 extraPanel.querySelector('thead tr').append(node('th','操作'));}
 let debounce;
 extraQuery.oninput=()=>{clearTimeout(debounce);debounce=setTimeout(()=>readTargetOnly().catch(e=>status(e.message,true)),200);};
 extraSort.onchange=()=>runTask(()=>readTargetOnly());
 let extraGeneration=0;
 async function readTargetOnly(page=0,refresh=false){if(!plan)return;const token=plan.token;const generation=++extraGeneration;
  const value=await api.command('target-only',{token,page,refresh,query:extraQuery.value,sort:extraSort.selectedIndex>1?'size':'name',reverse:extraSort.selectedIndex%2===1});if(generation!==extraGeneration||plan?.token!==token)return;targetOnly=value;targetOnlyToken=token;renderTargetOnly();controls();}
 function controls(){for(const field of root.querySelectorAll('button,input,select,textarea'))field.disabled=busy;desk?.busyControls();$('cancel').disabled=false;$('cancel').hidden=!busy;$('cancel').textContent=mode==='create'?'停止打包':'停止後續項目';if(mode==='create'){creator?.controls(busy);return;}if(mode==='normal'){batch?.controls(busy);return;}$('apply').disabled=busy||!plan||!selected.size;$('apply').textContent='確認套用'+(selected.size?'（'+selected.size+' 個）':'');$('preview').disabled=busy||!data.files.length||!data.selected.target;$('latest').disabled=busy||!data.browsers?.source?.folder||!data.selected.target;$('open-target').disabled=busy||!data.selected.target;$('save-target').disabled=busy||!data.selected.target||((data.savedTargets||[]).includes(data.selected.target)&&$('target-name').value.trim()===((data.targetDetails||[]).find(item=>item.path===data.selected.target)?.name||''));$('save-target').textContent=(data.savedTargets||[]).includes(data.selected.target)?($('save-target').disabled?'★ 已儲存':'更新位置名稱'):'☆ 儲存目前位置';$('forget-target').disabled=busy||!$('targets').value;$('select-all').disabled=$('select-none').disabled=busy||!plan;
  $('quick-target').disabled=busy||!data.savedTargets?.length;
  if(targetOnlyToken&&targetOnlyToken!==plan?.token){targetOnly=null;targetOnlyToken=null;}if(!targetOnly)renderTargetOnly();
  $('target-only-refresh').disabled=busy||!plan;$('target-only-prev').disabled=busy||!targetOnly||targetOnly.page===0;$('target-only-next').disabled=busy||!targetOnly||targetOnly.page>=targetOnly.last;
  desk?.syncSelection(currentRows().filter(eligible),selected,busy);
  const p=tree?.page(expanded,page);$('prev').disabled=busy||!p||p.index===0;$('next').disabled=busy||!p||p.index>=p.last;
  for(const input of $('rows').querySelectorAll('input')){const rows=input.dataset.folder?members(input.dataset.folder):[plan?.rows.find(r=>r.id===input.dataset.id)].filter(Boolean);const allowed=rows.filter(eligible);input.disabled=busy||!plan||!allowed.length;const count=allowed.filter(r=>selected.has(r.id)).length;input.checked=Boolean(allowed.length)&&count===allowed.length;input.indeterminate=count>0&&count<allowed.length;input.closest('tr')?.classList.toggle('zip-checked',input.checked);}
  for(const kind of ['source','target']){const state=data.browsers?.[kind],count=browserRows(kind).length;$(kind+'-up').disabled=busy||!state?.canUp;$(kind+'-prev').disabled=busy||browserPages[kind]===0;$(kind+'-next').disabled=busy||browserPages[kind]>=Math.ceil(count/100)-1;}
 }
 function browserRows(kind){const query=$(kind+'-browser-query').value.toLowerCase();return view.browserRows((data.browsers?.[kind]?.rows||[]).filter(r=>!query||r.name.toLowerCase().includes(query)),prefs.sorts[kind]);}
 function renderBrowser(kind){const snapshot=data.browsers?.[kind],rows=browserRows(kind),container=$(kind+'-browser-rows');browserPages[kind]=Math.min(browserPages[kind],Math.max(0,Math.ceil(rows.length/100)-1));$(kind+'-prev').parentElement.classList.toggle('zt-one',rows.length<=100);container.replaceChildren();$(kind+'-folder-path').textContent=snapshot?.folder||(kind==='source'?'選擇來源資料夾或常用來源位置':'選擇目標資料夾後顯示內容');
  const selection=browserSelection[kind],entryKey=entry=>entry.kind+':'+entry.name;
  selection?.begin(rows.filter(entry=>entry.kind!=='blocked').map(entryKey));
  for(const entry of rows.slice(browserPages[kind]*100,browserPages[kind]*100+100)){const tr=node('tr'),name=node('td'),selectionCell=node('td',undefined,'table-select-cell');
   const zip=kind==='source'&&entry.kind==='zip';
   if(entry.kind==='folder'||zip){
    const button=node('button',entry.name,'zip-browser-item');
    button.type='button';
    button.title=zip?'讀取這個 ZIP':kind==='target'?'進入並設為目標資料夾':'進入來源資料夾';
    button.addEventListener('click',()=>{
     void runTask(async()=>{
      if((zip||kind==='target')&&desk&&!desk.allow())return;
      const value=await api.command(zip?'source-open':kind+'-enter',entry.id);
      if(zip||kind==='target')await compareSelection(value,{newZip:zip,reveal:zip});
      else{sync(value);status('已切換來源資料夾。');}
     });
    });
    name.append(button);
   }else name.textContent=(entry.kind==='blocked'?'⚠ ':'')+entry.name;
   window.zipGlyph(name.querySelector('button')||name,entry.name,entry.kind==='folder');
   name.title=entry.error||entry.name;
   tr.append(selectionCell,name,node('td',entry.kind==='folder'?'—':size(entry.size)),node('td',entry.modified?new Date(entry.modified).toLocaleString():entry.error||''));
   if(entry.kind!=='blocked'){
    bindEntryMenu(tr,{panel:kind,id:entry.id,kind:entry.kind});
    if(selection){
     const check=node('input');check.type='checkbox';check.setAttribute('aria-label','選取 '+entry.name);
     selectionCell.append(check);selection.bind(tr,entryKey(entry),check);
    }
   }
   container.append(tr);
  }
  selection?.paint();
  if(!rows.length){const tr=node('tr'),td=node('td',snapshot?.folder?'此位置沒有符合的'+(kind==='source'?' ZIP 或資料夾':'項目'):'尚未選擇位置');td.colSpan=4;tr.append(td);container.append(tr);}$(kind+'-browser-status').textContent=`${rows.length} 項`+(rows.length>100?` · ${browserPages[kind]+1}／${Math.ceil(rows.length/100)} 頁`:'')+(snapshot?.truncated?' · 清單已達上限，可使用選擇器另選檔案或資料夾':'');
 }
 const compareMembers=entry=>entry.kind==='folder'?members(entry.path):[entry.row].filter(eligible);
 function chooseCompare(entry,event={},checked){
  if(busy||!plan||event.detail>1||event.button>0)return;
  const own=compareMembers(entry);
  if(!own.length)return;
  const multiple=event.ctrlKey||event.metaKey;
  const order=event.shiftKey?tree.flatten(expanded):[];
  const span=tableSelection?.range(order.map(row=>row.key),compareAnchor,entry.key);
  if(span){
   const range=new Set(span);
   for(const item of order)if(range.has(item.key))for(const row of compareMembers(item))selected.add(row.id);
  }else{
   if(checked===undefined&&!multiple)selected.clear();
   const on=checked??(!multiple||own.some(row=>!selected.has(row.id)));
   for(const row of own)on?selected.add(row.id):selected.delete(row.id);
   compareAnchor=entry.key;
  }
  if($('filter').value==='checked')renderResults();
  controls();
 }
 function textCompareAction(row){
  const button=node('button',row.review?'檢視／調整審查':'查看文字差異','btn btn-secondary zip-text-compare-action');
  button.type='button';
  button.id='zip-update-review-'+row.id;
  button.setAttribute('aria-label','查看 '+row.name+' 的文字差異');
  button.addEventListener('click',async event=>{
   event.stopPropagation();
   if(busy||openingReview||!plan)return;
   const token=plan.token;
   openingReview=true;
   button.disabled=true;
   try{
    const pair=await api.command('text-compare',{token,id:row.id});
    if(busy||plan?.token!==token||root.classList.contains('hidden'))return;
    const scrollPositions=[root.querySelector('.zip-update-scroll'),button.closest('.zip-update-table-wrap')]
     .filter(Boolean).map(node=>[node,node.scrollTop,node.scrollLeft]);
    window.textCompareUI.openZip(pair,()=>{
     returningFromTextCompare=plan?.token===token;
     try{
      const shown=window.favoritesUI.show('zip');
      if(shown&&returningFromTextCompare){
       for(const [node,top,left] of scrollPositions){node.scrollTop=top;node.scrollLeft=left;}
       document.getElementById(button.id)?.focus({preventScroll:true});
      }
      return shown;
     }finally{returningFromTextCompare=false;}
    },{
     path:row.destination,
     async stage(request){
      if(plan?.token!==token)throw Error('預覽已失效，請重新比較。');
      const result=await api.command('text-review',{token,id:row.id,...request});
      if(plan?.token!==token||result.id!==row.id)throw Error('預覽已失效，請重新比較。');
      const current=plan.rows.find(item=>item.id===row.id);
      current.review=result.review;
      plan.revision=result.revision;
      if(eligible(current))selected.add(row.id);else selected.delete(row.id);
      renderComparison();controls();
      status(result.review?reviewLabels[result.review.kind]+'：'+(row.relative||row.name):'已撤銷暫存審查，可重新核對差異。');
     }
    });
   }catch(error){status(error.message||String(error),true);}
   finally{openingReview=false;button.disabled=busy;}
  });
  return button;
 }
 let highlight=new Set(),anchor,selectionKey;
 function renderResults(){makeTree();
  if(treeKey!==selectionKey){highlight.clear();selectionKey=treeKey;anchor=null;}
  const order=tree.flatten(expanded);
  const visibleKeys=new Set(order.map(r=>r.key));
  highlight=new Set([...highlight].filter(key=>visibleKeys.has(key)));
  const checkRows=action=>{
   if(busy||!plan)return;
   if(action==='only'||action==='all')selected.clear();
   const visible=action==='all'||action==='invert'?currentRows().filter(eligible):[...new Set(order.filter(r=>highlight.has(r.key)).flatMap(compareMembers))];
   for(const r of visible){
    if(action==='remove'||action==='invert'&&selected.has(r.id))selected.delete(r.id);else selected.add(r.id);
   }
   if($('filter').value==='checked')renderResults();
   controls();
  };
  const clear=()=>{highlight.clear();anchor=null;renderResults();controls();};
  const mark=(entry,e,link=true)=>{
   highlight=window.zipJobs.select(order.map(r=>r.key),highlight,anchor,entry.key,e);
   if(!e.shiftKey)anchor=entry.key;
   if(link&&desk?.linked())checkRows('only');
   for(const tr of $('rows').rows)tr.classList.toggle('zs-picked',highlight.has(tr.entryKey));
   update();
  };
  const update=()=>desk?.scene(p.rows.length,p.last,tree.folders.size,expanded.size,highlight,checkRows,clear);
 const p=tree.page(expanded,page);page=p.index;$('rows').replaceChildren();
  for(const entry of p.rows){const tr=node('tr'),checkCell=node('td'),check=node('input'),name=node('td'),label=node(entry.kind==='folder'?'button':'span',entry.name+(entry.context?'（續）':''),'zip-tree-label');check.type='checkbox';
   window.zipGlyph(label,entry.name,entry.kind==='folder');
   if(entry.kind==='folder')label.prepend(node('span',expanded.has(entry.path)?'▾ ':'▸ '));
   let checkEvent={};
   check.addEventListener('click',event=>{checkEvent=event;});
   check.addEventListener('change',()=>{chooseCompare(entry,checkEvent,check.checked);checkEvent={};});
   tableSelection?.guard(tr);
   tr.entryKey=entry.key;
   tr.addEventListener('contextmenu',e=>{
    if(!plan||busy||!desk||!window.favoritesUI?.showMenu)return;
    e.preventDefault();e.stopImmediatePropagation();
    if(!highlight.has(entry.key))mark(entry,{},false);
    const options=['勾選所選檔案','取消勾選所選檔案','僅勾選所選檔案','反向勾選','勾選全部差異'].map((label,i)=>({label,run:()=>checkRows(['add','remove','only','invert','all'][i])}));
    options.push({label:'清除全部勾選',run:()=>{$('select-none').click();}},{label:'檔案操作…',run:()=>tr.dispatchEvent(new KeyboardEvent('keydown',{key:'ContextMenu'}))});
    window.favoritesUI.showMenu(e,options);
   });
   tr.addEventListener('click',event=>{
    if(tableSelection?.control(event)||event.target.closest('button,input'))return;
    // Opening a diff via the filename or status must not replace the apply set.
    const nameOnly=label.contains(event.target)&&tr.querySelector('.zip-review-open,.zip-text-compare-action')&&!event.ctrlKey&&!event.shiftKey&&!event.metaKey;
    if(!busy&&plan)mark(entry,event,!nameOnly);tr.focus({preventScroll:true});
   });
   tr.addEventListener('keydown',event=>{
    if(busy||!plan)return;
    if(event.altKey&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.isComposing&&['ArrowDown','ArrowUp'].includes(event.key)&&
       (event.target===tr||event.target.closest('.zip-review-open,.zip-status-open'))){
     event.preventDefault();event.stopPropagation();
     const dir=event.key==='ArrowDown'?1:-1;
     let i=order.findIndex(item=>item.key===entry.key);
     for(i+=dir;i>=0&&i<order.length;i+=dir){
      const r=order[i].row;
      if(r?.status!=='changed'||r.review)continue;
      page=Math.floor(i/100);renderResults();controls();
      const b=document.getElementById('zip-update-review-'+r.id);
      b?.focus();b?.click();return;
     }
     status(dir===1?'沒有下一個可見的未審查檔案。':'沒有上一個可見的未審查檔案。');return;
    }
    if(event.key==='Escape')clear();
    else if(window.tableSelection?.selectAll(event)){
     event.preventDefault();event.stopPropagation();highlight=new Set(order.map(x=>x.key));for(const el of $('rows').rows)el.classList.add('zs-picked');update();
    }else if(event.target===tr&&event.key===' '){event.preventDefault();chooseCompare(entry,event,!check.checked);}
   });
   label.style.setProperty('--zip-depth',entry.depth);label.title=entry.kind==='folder'?entry.path:entry.row.name;
   bindEntryMenu(tr,{panel:'compare',id:(entry.row||entry.members[0]).id,folder:entry.kind==='folder'?entry.path:undefined,sourceRoot:plan?.sourceRoot??$('root').value,target:data.selected.target||''});
   if(entry.kind==='folder'){check.dataset.folder=entry.path;check.setAttribute('aria-label','更新資料夾 '+entry.path+' 內符合篩選的檔案');label.type='button';label.setAttribute('aria-expanded',String(expanded.has(entry.path)));label.setAttribute('aria-label',(expanded.has(entry.path)?'收合':'展開')+'資料夾 '+entry.path);label.addEventListener('click',()=>{expanded.has(entry.path)?expanded.delete(entry.path):expanded.add(entry.path);prefs.expandAll=false;saveView();renderResults();controls();});tr.className='zip-folder-row';const summary=['added','changed','same','blocked'].map(k=>[k,entry.members.filter(r=>r.status===k).length]).filter(([,n])=>n).map(([k,n])=>labels[k]+' '+n).join(' · ');name.append(label);
    const member=entry.members.find(row=>row.destination);
    let destination='';
    if(member){
     const remainingLength=(member.relative||member.name).length-entry.path.length;
     destination=member.destination.slice(0,-remainingLength);
    }
    tr.append(checkCell,name,node('td',summary||entry.members.length+' 個檔案'),node('td',size(entry.members.reduce((n,r)=>n+r.size,0))),node('td',destination,'zip-update-path'));
   }else{
    const row=entry.row;check.dataset.id=row.id;check.setAttribute('aria-label','更新 '+row.name);name.append(label);
    const state=node('td',labels[row.status]||row.status,'zip-update-state-'+row.status);
    if(plan&&row.status==='changed'&&window.textCompareUI){
     label.title=row.name+' · 雙擊查看差異';
     label.addEventListener('dblclick',e=>{
      if(e.ctrlKey||e.shiftKey||e.metaKey||e.altKey||busy||tr.isConnected===false)return;
      e.stopPropagation();tr.querySelector('.zip-review-open,.zip-text-compare-action')?.click();
     });
     const actions=node('div',undefined,'zip-difference-actions');
     actions.append(textCompareAction(row));
     if(row.review){
      const decision=node('span',reviewLabels[row.review.kind],'zip-review-state');
      decision.dataset.kind=row.review.kind;actions.append(decision);
     }
     state.append(actions);
    }
    tr.append(checkCell,name,state,node('td',size(row.review?.kind==='merged'?row.review.size:row.size)),node('td',(row.destination||'')+(row.error?'\n'+row.error:''),'zip-update-path'));
   }checkCell.append(check);desk?.decorate(tr,entry,size);tr.classList.toggle('zs-picked',highlight.has(entry.key));$('rows').append(tr);
  }
  update();$('pagination').textContent=p.total?`第 ${page+1}／${p.last+1} 頁 · ${currentRows().length} 個檔案`:'';
 }
 function renderHistory(){if(desk?.history)return;$('history').replaceChildren();for(const run of data.runs){const row=node('article');window.zipGlyph(row,run.zipPath);row.append(node('strong',(labels[run.status]||run.status)+' · '+new Date(run.date).toLocaleString()),node('p',run.zipPath+'\n→ '+run.target,'zip-update-path'));for(const [text,action]of [['查看結果','details'],['開啟目標','open-target'],['備份／記錄','open-backup'],['還原這次更新','undo']]){const button=node('button',text,'btn btn-ghost');button.type='button';button.addEventListener('click',()=>runTask(async()=>{const value=await api.command(action,run.id);if(['undo','details'].includes(action)&&!value.canceled){lastResult=value;await refresh();report(value);$('history-panel').open=true;jump('history-panel');}}));if(action==='undo'&&run.status==='restored')button.hidden=true;row.append(button);}$('history').append(row);}if(lastResult){const failures=lastResult.rows.filter(r=>r.error),rows=failures.length?failures:lastResult.rows,block=node('section'),list=node('ul');block.append(node('p',(failures.length?'未完成／衝突 ':'更新結果 ')+rows.length+' 個'+(rows.length>100?'（先顯示 100 個，完整記錄可從「備份／記錄」開啟）':'')));for(const row of rows.slice(0,100))list.append(node('li',({applied:'已套用',restored:'已還原',failed:'失敗',pending:'未執行',writing:'需核對','backed-up':'已備份'}[row.state]||row.state)+' · '+row.relative+(row.resolution?'（'+reviewLabels[row.resolution]+'）':'')+(row.error?'：'+row.error:'')));block.append(list);$('history').prepend(block);}}
 function renderComparison(){
  const target=plan?.target||data.selected.target,sourceRoot=plan?.sourceRoot??$('root').value;
  $('compare-target').textContent=target||'尚未選擇目標';
  $('target').textContent=target?'更換目標':'選擇目標資料夾';
  const sample=$('mapping-sample');
  if(sample){
   const prefix=sourceRoot?sourceRoot+'/':'';
   const name=data.files.find(f=>f.name.startsWith(prefix))?.name;
   const sep=target?.includes('\\')?'\\':'/';
   sample.textContent=name&&target?'套用範例　'+name+' → '+target.replace(/[\\/]+$/,'')+sep+name.slice(prefix.length).replaceAll('/',sep):'';
   sample.hidden=!sample.textContent;
  }
  $('compare-root').hidden=!data.files.length;
  $('compare-root').textContent='ZIP 來源層級：'+(sourceRoot?sourceRoot+'/':'保留 ZIP 完整層級');
  $('structure-warning').textContent=plan?.structureWarning||(plan&&desk?.mismatch()?'此套件與前端目標可能不相符，請核對 ZIP 及目標。':'');
  const warning=$('structure-warning');
  warning.hidden=!warning.textContent;
  if(!warning.hidden&&desk){
   const text=node('span',warning.textContent+(plan.checkTarget?' 已取消預設勾選。':''));
   warning.replaceChildren(node('strong','⚠'),text);
   desk.riskActions(warning);
   for(const [title,id] of [['核對目標','targets'],['調整 ZIP 根目錄','root']]){
    const btn=node('button',title,'btn btn-ghost');btn.onclick=()=>{desk.showSetup();$(id).focus();};warning.append(btn);
   }
  }
  $('summary').textContent=plan?['added','changed','same','blocked'].map(k=>labels[k]+' '+plan.rows.filter(r=>r.status===k).length).join(' · '):data.files.length?`ZIP 有 ${data.files.length} 個檔案；請核對來源層級及目標後比較。`:'先選 ZIP 與目標資料夾，再比較檔案。';
  if(plan){
   const changed=plan.rows.filter(row=>row.status==='changed');
   const reviewed=changed.filter(row=>row.review).length;
   if(changed.length)$('summary').textContent+=' · 已審查 '+reviewed+'／'+changed.length+' 個不同檔案 · 未審查的勾選檔案將整份採用 ZIP'+(reviewed?' · 重新比較會清除暫存審查':'');
  }
  if(!plan&&lastResult?.applied&&!lastResult.restored){
   const title=lastResult.rows.some(row=>row.error)?'更新有異常':'已完成更新';
   $('summary').textContent=title+'，已套用 '+lastResult.applied+' 個檔案。目標內容已變更，可重新比較以確認最新差異。';
  }
  if(desk&&plan)$('summary').textContent=plan.rows.some(r=>r.status==='changed'&&!r.review)?'未審查的勾選檔案將整份採用 ZIP。':'';
  renderResults();
 }
 function render(){desk?.refresh(data,mode,plan,selected,busy);if(mode!=='compare'){controls();return;}for(const button of root.querySelectorAll('[data-zip-sort]')){const [kind,key]=button.getAttribute('data-zip-sort').split(':'),sort=prefs.sorts[kind],active=sort.key===key;button.parentElement.setAttribute('aria-sort',active?(sort.direction==='asc'?'ascending':'descending'):'none');button.title='按'+(active&&sort.direction==='asc'?'降冪':'升冪')+'排序（自動記住）';button.classList.toggle('zip-sort-active',active);button.setAttribute('data-direction',active?sort.direction:'');}const brief=(path)=>path?.split(/[\\/]/).filter(Boolean).at(-1)||'';$('setup-summary').textContent=[brief(data.selected.zipPath),brief(data.selected.target)].filter(Boolean).join(' → ');$('flow-hint').textContent=busy?'處理中，可從下方查看進度或停止。':plan?'已比較完成，核對勾選項目後按「確認套用」。':data.files.length&&data.selected.target?'可重新比較目前的 ZIP。':'選好來源與目標後會自動比較。';for(const kind of ['source','target'])renderBrowser(kind);renderComparison();renderHistory();controls();}
 async function refresh(){sync(await api.command('state'));}
 async function compare({reveal=true,refreshedSource=false}={}){
  invalidate();
  plan=await api.command('preview',$('root').value);
  if(plan.checkTarget&&!plan.structureWarning)plan.structureWarning='沒有相同的相對路徑，套用將全數新增。請核對目標及 ZIP 根目錄。';
  if(omit.length)plan.rows=plan.rows.filter(r=>!window.zipJobs.excluded(r,omit));
  const risk=window.zipPreferences?.risk(plan.rows,data.selected.target,desk?.jobName());
  if(risk||desk?.mismatch()){
   plan.checkTarget=true;
   plan.structureWarning=[risk||'ZIP 與前端目標可能不符。',plan.structureWarning].filter(Boolean).join(' ');
  }
  selected=new Set(plan.checkTarget?[]:plan.rows.filter(eligible).map(row=>row.id));
  if(!desk?.isLoading())render();
  if(reveal){desk?.collapse();jump('comparison');}
  status((refreshedSource?'來源清單已更新。':'')+(plan.checkTarget?'請先核對目標，再勾選要新增的檔案。':selected.size?'比較完成，請核對勾選項目及目標路徑。':'比較完成，沒有可套用的差異。'));
 }
 async function compareSelection(value,{newZip=false,reveal=true,refreshedSource=false}={}){
  while(value.passwordRequired){
   const password=await askPassword(value);
   value=await api.command(password?'unlock-zip':'skip-zip-password',password||undefined);
  }
  if(value.canceled)return;
  invalidate();
  if(!newZip&&value.selected?.target!==data.selected.target)desk?.detach();
  if(newZip){$('root').value='';omit=[];desk?.detach();if(desk)$('filter').value=desk.filter();}
  sync(value);
  if(data.files.length&&data.selected.target)await compare({reveal,refreshedSource});
  else status(data.files.length?'請選擇目標資料夾，選好後會自動比較。':'選擇 ZIP 後會自動比較。');
 }
 async function refreshLocations(){
  const before=data.selected.target;
  const value=await api.command('refresh-locations');
  if(before!==value.selected.target&&value.files.length)await compareSelection(value,{reveal:false});
  else sync(value);
 }
 function report(value){status(`${labels[value.status]||value.status}：已套用 ${value.applied} 個，已還原 ${value.restored} 個。${value.rows.some(r=>r.error)?'請按「更新結果／還原」查看未完成項目。':''}`,value.rows.some(r=>r.error));}
 function askPassword(value){
  const dialog=document.getElementById('zip-password-dialog'),input=document.getElementById('zip-password-input');
  document.getElementById('zip-password-message').textContent=value.name+' · '+value.message;
  input.value='';dialog.returnValue='';dialog.showModal();
  return new Promise(resolve=>dialog.addEventListener('close',()=>{
   const password=dialog.returnValue==='unlock'?input.value:'';
   input.value='';resolve(password);
  },{once:true}));
 }
 async function runTask(task){
  if(busy)return;
  busy=true;status('處理中…');controls();
  try{return await task();}
  catch(error){status(error.message||String(error),true);}
  finally{
   busy=false;
   if($('status').textContent==='處理中…')status(mode==='create'?'':mode==='normal'?'加入 ZIP，選擇目標位置並預覽。':plan?'比較已就緒，請核對後套用。':data.files.length&&data.selected.target?'來源與目標已就緒，可按「重新比較」。':'請選擇 ZIP 與目標資料夾。');
   render();
  }
 }
 function showMode(value){
  mode=['normal','create'].includes(value)?value:'compare';
  for(const name of ['compare','normal','create'])$('mode-'+name).setAttribute('aria-pressed',String(mode===name));
  for(const id of ['steps','setup','comparison','history-panel','compare-actions'])$(id).hidden=mode!=='compare';
  for(const id of ['normal','normal-actions'])$(id).hidden=mode!=='normal';
  for(const id of ['create','create-actions'])$(id).hidden=mode!=='create';
  $('drop').hidden=true;
  $('drop').textContent=mode==='normal'?'拖放 ZIP 至此以加入解壓清單。':'拖放一個 ZIP 至此以比較更新。';
 }
 function activateMode(){return mode==='create'?creator?.activate():mode==='normal'?batch?.activate():refreshLocations();}
 for(const value of ['compare','normal','create'])$('mode-'+value).addEventListener('click',()=>{
  if(busy||mode===value)return;
  desk?.cancelWait();
  if(mode==='normal')batch?.clearPasswords();
  showMode(value);
  if(value==='normal'&&!desk?.hasJob())batch?.resetMode();
  void runTask(activateMode);
 });
 const on=(id,task)=>$(id).addEventListener('click',()=>runTask(task));
 on('choose',async()=>desk&&!desk.allow()?undefined:compareSelection(await api.command('choose-zip'),{newZip:true}));
 on('latest',async()=>{
  if(desk?.activeCompare())return desk.latest();
  if(!desk||desk.allow())return compareSelection(await api.command('choose-latest'),{newZip:true,refreshedSource:true});
 });
 on('add-source',async()=>{const value=await api.command('choose-source-folder');if(!value.canceled){sync(value);status('已記住來源資料夾，可直接點選清單中的 ZIP。');}});
 const chooseTarget=async()=>desk&&!desk.allow()?undefined:compareSelection(await api.command('choose-target'));
 on('target',chooseTarget);
 $('sources').addEventListener('change',()=>{if($('sources').value!=='')void runTask(async()=>{sync(await api.command('browse-source',Number($('sources').value)));status('已載入來源位置，請點選 ZIP。');});});
 const switchTarget=(kind,index)=>desk&&!desk.allow()?undefined:runTask(async()=>compareSelection(await api.command(kind==='saved'?'select-saved-target':'select-target',index)));
 $('targets').addEventListener('change',()=>{
  if(!$('targets').value)return;
  const [kind,index]=$('targets').value.split(':');void switchTarget(kind,Number(index));
 });
 $('quick-target').addEventListener('change',()=>{
  const {value}=$('quick-target');$('quick-target').value='';
  if(value!==''&&data.savedTargets[Number(value)]!==data.selected.target)void switchTarget('saved',Number(value));
 });
 $('target-name').addEventListener('input',controls);
 on('save-target',async()=>{sync(await api.command('save-target',$('target-name').value));status('目前目標已儲存為常用位置；之後可從清單選取或移除。');});
 on('forget-target',async()=>{const [kind,index]=$('targets').value.split(':');sync(await api.command('forget-target',{kind,index:Number(index)}));status('已從位置清單移除；目前目標及實體資料夾保留。');});
 $('root').addEventListener('change',()=>void runTask(async()=>{
  if(desk&&!desk.allow()){$('root').value=plan?.sourceRoot||'';return;}
  if(data.files.length&&data.selected.target)await compare();
  else status('選好目標後會自動比較目前的來源層級。');
 }));
 on('preview',async()=>{
  if(desk&&!desk.allow())return;
  if(desk){
   $('filter').value=desk.filter(null,$('filter').value);
   const path=data.selected.zipPath,level=$('root').value;
   if(path){
    const result=await api.command('drop-zip',path);
    if(result.passwordRequired){
     const pass=await askPassword(result);
     if(!pass){await api.command('skip-zip-password');return;}
     return compareSelection(await api.command('unlock-zip',pass));
    }
    if(result.canceled)return;
    invalidate();sync(result);
    if(level&&!result.roots.includes(level)){$('setup').open=true;throw Error('ZIP 目錄結構已變更，請重新選擇來源根目錄');}
    $('root').value=level;
   }
  }
  return compare();
 });
 on('target-only-refresh',()=>readTargetOnly(0,true));on('target-only-prev',()=>readTargetOnly(targetOnly.page-1));on('target-only-next',()=>readTargetOnly(targetOnly.page+1));
 on('apply',async()=>{
  if(!plan||!selected.size)return;
  if((plan.structureWarning||desk?.mismatch())&&!confirm((plan.structureWarning||'來源與目標可能屬於不同專案。')+'\n'+data.selected.zipPath+'\n→ '+data.selected.target+'\n仍要進入套用確認？'))return;
  const value=await api.command('apply',{token:plan.token,ids:[...selected],revision:plan.revision});if(!value.canceled){desk?.applied(value);invalidate();lastResult=value;if(data.selected.target)sync(await api.command('refresh-browser','target'));else await refresh();report(value);if(desk?.history)desk.history.notice(value);else if(value.rows.some(r=>r.error)){$('history-panel').open=true;jump('history-panel');}else jump('comparison');}});
 on('open-target',()=>api.command('open-target'));on('select-all',()=>{for(const row of currentRows())if(eligible(row))selected.add(row.id);});on('select-none',()=>{selected.clear();compareAnchor=null;});
 for(const kind of ['source','target']){on(kind+'-up',async()=>{if(kind==='target'&&desk&&!desk.allow())return;const value=await api.command(kind+'-up');if(kind==='target')await compareSelection(value,{reveal:false});else{sync(value);status('已返回來源上層。');}});$(kind+'-browser-query').addEventListener('input',()=>{browserPages[kind]=0;renderBrowser(kind);controls();});for(const [suffix,delta]of [['prev',-1],['next',1]])$(kind+'-'+suffix).addEventListener('click',()=>{browserPages[kind]+=delta;renderBrowser(kind);controls();});}
 on('refresh',async()=>{await refreshLocations();status('位置清單已重新整理。');});
 $('cancel').addEventListener('click',async()=>{
  const switching=desk?.stopLoading?.();
  try{
   const result=await api.command('cancel');
   if(result.requested&&!switching&&busy)status(mode==='create'?'已要求停止打包。':'已要求停止後續項目，正在完成中的檔案會先安全結束。');
  }catch(e){if(!switching||desk.isLoading())status(e.message,true);}
 });
 for(const id of ['filter','query'])$(id).addEventListener(id==='query'?'input':'change',()=>{treeKey='';renderResults();controls();});
 for(const [id,delta]of [['prev',-1],['next',1]])$(id).addEventListener('click',()=>{page+=delta;renderResults();controls();});
 $('expand-all').addEventListener('click',()=>{expanded=new Set(tree.folders.keys());prefs.expandAll=true;saveView();page=0;renderResults();controls();});$('collapse-all').addEventListener('click',()=>{expanded.clear();prefs.expandAll=false;saveView();page=0;renderResults();controls();});
 const isFileDrag=event=>Array.from(event.dataTransfer?.types||[]).includes('Files');
 const hideDrop=()=>$('drop').hidden=true;
 for(const type of ['dragenter','dragover'])root.addEventListener(type,event=>{
  if(!isFileDrag(event))return;
  event.preventDefault();event.stopPropagation();event.dataTransfer.dropEffect=busy||mode==='create'?'none':'copy';$('drop').hidden=busy||mode==='create';
 });
 root.addEventListener('dragleave',event=>{if(!root.contains(event.relatedTarget))hideDrop();});
 root.addEventListener('drop',event=>{
  hideDrop();if(!isFileDrag(event))return;
  event.preventDefault();event.stopPropagation();if(busy)return;
  if(mode==='create'){status('請使用「選擇來源資料夾」指定打包來源。',true);return;}
  const files=Array.from(event.dataTransfer.files||[]);
  if(!files.length||files.some(file=>!/\.zip$/i.test(file.name))){status('請拖入 ZIP 檔案。',true);return;}
  if(mode==='compare'&&files.length!==1){status('比較更新一次可使用一個 ZIP。批次處理請切換至「一般解壓」。',true);return;}
  if(mode==='compare'&&desk&&(desk.drop(files[0])||!desk.allow()))return;
  void runTask(async()=>mode==='normal'?batch.drop(files):compareSelection(await api.drop(files[0]),{newZip:true}));
 });
 window.addEventListener?.('blur',hideDrop);
 resizeHandles.forEach(bindPanelResize);
 for(const button of root.querySelectorAll('[data-zip-sort]'))button.addEventListener('click',()=>{const [kind,key]=button.getAttribute('data-zip-sort').split(':'),sort=prefs.sorts[kind];prefs.sorts[kind]={key,direction:sort.key===key&&sort.direction==='asc'?'desc':'asc'};persistView();if(kind==='compare')page=0;else{browserPages[kind]=0;}render();});
 $('go-setup').addEventListener('click',()=>{$('setup').open=true;jump('setup');});$('go-compare').addEventListener('click',()=>jump('comparison'));$('go-history').addEventListener('click',()=>{$('history-panel').open=true;jump('history-panel');});
 api.onProgress?.(value=>{desk?.progress(value);if(busy)status(({extract:'讀取 ZIP','batch-preview':'讀取 ZIP 目錄',batch:'批次解壓',create:'建立 ZIP',compare:'比較內容',apply:'套用更新',undo:'還原更新'}[value.phase]||'處理中')+` ${value.current}／${value.total}：${value.name}`);});
 if(window.zipWorkspace)document.addEventListener('DOMContentLoaded',()=>{desk=window.zipWorkspace.mount({reload:refresh,
  root,api,batch,creator,runTask,status,
  busy:()=>busy,
  restored:async value=>{invalidate();await refresh();report(value);render();},
  snapshot(cache,filter){
   // Only project display values during synchronous rendering. No preview token leaves the service.
   const saved=[plan,page,tree,treeKey,expanded,highlight,anchor,selectionKey,selected,$('query').value,$('filter').value];
   try{
    plan={rows:cache.rows.map((r,i)=>({...r,id:'cached-'+i,name:r.relative})),zipPath:cache.zip};
    page=0;treeKey='';expanded=new Set();highlight=new Set();selected=new Set();
    $('query').value='';$('filter').value=filter;
    renderResults();
   }finally{
    [plan,page,tree,treeKey,expanded,highlight,anchor,selectionKey,selected,$('query').value,$('filter').value]=saved;
   }
  },
  reading:()=>({zip:plan?.zipPath,page,filter:$('filter').value,expanded:[...expanded].slice(0,500)}),
  restore(pos){
   if(pos.filter!==$('filter').value)return;
   page=pos.page;expanded=new Set(pos.expanded.filter(key=>tree.folders.has(key)));renderResults();controls();
  },
  redraw(){treeKey='';render();},
  expandMatching(kind){
   if(!tree)return;
   expanded=new Set([...tree.folders].filter(([,f])=>f.members.some(r=>kind==='checked'?selected.has(r.id):r.status!=='same')).map(([path])=>path));
   prefs.expandAll=false;saveView();page=0;renderResults();controls();
  },
  flat(value){flatView=value;treeKey='';render();},
  getMode:()=>mode,getData:()=>data,getPlan:()=>plan,
  async switchMode(next){
   if(mode==='normal'&&next!==mode)batch.clearPasswords();
   showMode(next);
   if(next==='create')await creator.activate();
   else if(next==='normal')await batch.activate();
  },
  async decide(row,kind){
   if(!plan||!plan.rows.includes(row))throw Error('請重新比較');
   const result=await api.command('text-review',{id:row.id,token:plan.token,fileChoice:kind,reset:!kind});
   row.review=result.review;plan.revision=result.revision;
   if(eligible(row))selected.add(row.id);else selected.delete(row.id);
   status(row.review?reviewLabels[kind]:'已清除審查決定');
  },
  async useTarget(path){
   if(mode==='normal')return batch.useTarget(path);
   if(mode==='create')return creator.useTarget(path);
   await compareSelection(await api.command('job-target',path));
  },
  async temporary(job){
   const value=await api.command('job-temporary');
   invalidate();sync(value);omit=[];
   if(job?.target||job?.source)sync(await api.command('job-temporary',{source:job.source,target:job.target}));
   if(job?.zipPath)await compareSelection(await api.command('drop-zip',job.zipPath));
   $('root').value=job?.root||'';$('setup').open=true;
  },
  async loadOnly(job,current){
   const value=await api.command('job-load',{source:job.type.startsWith('Everything')?'':job.source,target:job.target});
   invalidate();desk.detach();if(!current()){await refresh();return;}
   showMode('compare');sync(value);$('filter').value=desk.filter(job);$('setup').open=true;omit=[];
  },
  async load(job,file,dropped,current){
   await api.command('job-check-target',job.target);
   if(!current())return false;
   let next=dropped?await api.drop(dropped):await api.command('drop-zip',file);
   while(next.passwordRequired){
    if(!current()){await api.command('skip-zip-password');return false;}
    const pass=await askPassword(next);
    if(!current()){await api.command('skip-zip-password');return false;}
    next=await api.command(pass?'unlock-zip':'skip-zip-password',pass||undefined);
   }
   if(next.canceled)return false;
   invalidate();omit=[];desk.detach();
   if(!current()){await refresh();return false;}
   sync(next);
   const level=job.root.replaceAll('\\','/').replace(/^\/+|\/+$/g,'');
   if(level&&!next.roots.includes(level)){$('setup').open=true;
    $('root').value='';
    throw Error('ZIP 目錄結構已變更，請檢查來源層級及目標後重新比較');
   }
   const targetState=await api.command('job-target',job.target);
   if(!current()){await refresh();return false;}
   sync(targetState);$('root').value=level;
   omit=job.skip.split(/[,，;\n]/).map(s=>s.trim().replaceAll('\\','/')).filter(Boolean);
   $('query').value='';$('filter').value=desk.filter(job);
   if(!current())return false;
   await compare({reveal:false});
   if(!current()){invalidate();return false;}
   $('setup').open=desk.position(job);
   root.querySelector('.zip-update-scroll').scrollTop=0;
   return true;
  }
 });
 },{once:true});
 window.zipUpdateUI={
  activate:()=>{
   if(busy||returningFromTextCompare)return;
   const settings=window.settingsUI?.get();
   prefs=view.normalize(settings?.zipUpdateView||prefs);if(desk?.options().rememberSort===false)prefs.sorts=view.normalize().sorts;
   resizeHandles.forEach(renderPanelSize);hideDrop();treeKey='';
   const startup=settings?.zipStartMode||'compare';
   if(configuredMode!==startup){configuredMode=startup;showMode(startup);}
   if(mode==='normal'&&!desk?.hasJob())batch?.resetMode();
   void runTask(activateMode);
  },
  open:()=>window.favoritesUI.show('zip'),
  openCompare:()=>{if(busy)return false;configuredMode=window.settingsUI?.get()?.zipStartMode||'compare';showMode('compare');return window.favoritesUI.show('zip');},
  deactivate:()=>batch?.clearPasswords(),
  isBusy:()=>busy
 };
})();
