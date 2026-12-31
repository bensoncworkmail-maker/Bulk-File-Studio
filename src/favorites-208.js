'use strict';
// Favorites presentation. All file operations stay in the existing controllers.
(() => {
 const $=id=>document.getElementById(id), root=$('favorites-page'), paths={"logo": "M2 7l10-5 10 5-10 5z M2 12l10 5 10-5 M2 17l10 5 10-5", "menu": "M3 5h18M3 12h18M3 19h18", "stack": "M3 3h18v18H3zM9 3v18M3 8h18", "folder": "M2 6a2 2 0 012-2h5l3 3h8a2 2 0 012 2v9a2 2 0 01-2 2H4a2 2 0 01-2-2z", "star": "M12 2l3.1 6.4 7 .9-5.1 5 1.2 7-6.2-3.4-6.2 3.4 1.2-7-5.1-5 7-.9z", "sun": "M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4L19 5M17 12a5 5 0 11-10 0 5 5 0 1110 0", "moon": "M20 15A9 9 0 019 3a9 9 0 1011 12z", "plus": "M5 12h14M12 5v14", "x": "M6 6l12 12M18 6L6 18", "down": "M6 9l6 6 6-6", "up": "M6 15l6-6 6 6", "next": "M9 6l6 6-6 6", "back": "M15 6l-6 6 6 6", "search": "M17 10a7 7 0 11-14 0 7 7 0 1114 0M15 15l6 6", "filter": "M3 5h18M6 12h12M10 19h4", "sort": "M4 6h11M4 12h8M4 18h5M18 5v15l-3-3m3 3 3-3", "card": "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z", "list": "M8 5h13M8 12h13M8 19h13M3 5h.5M3 12h.5M3 19h.5", "grid": "M3 3h18v18H3zM3 9h18M3 15h18M10 3v18M16 3v18", "edit": "M4 16L17 3l4 4L8 20l-5 1zM14 6l4 4", "tag": "M3 3h9l10 10-9 9L3 12zM7 7h1", "cal": "M3 5h18v16H3zM3 10h18M7 3v4m10-4v4", "branch": "M5 3v14q0 2 2 2h12M5 7h14m-3-3 3 3-3 3m0 6 3 3-3 3", "save": "M4 3h13l4 4v14H3V3zM8 3v6h8V3M7 21v-7h10v7", "view": "M2 12q10-15 20 0-10 15-20 0zM15 12a3 3 0 11-6 0 3 3 0 116 0", "settings": "M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 11-4 0 2 2 0 114 0M17 17a2 2 0 11-4 0 2 2 0 114 0", "copy": "M9 9h12v12H9zM5 15H3V3h12v2", "check": "M4 12l5 5L20 5", "more": "M4 12h1m6 0h1m6 0h1", "reset": "M4 10a8 8 0 118 10M4 4v6h6", "help": "M22 12a10 10 0 11-20 0 10 10 0 1120 0M9 9a3 3 0 116 0c0 2-3 2-3 5m0 3h.1", "play": "M6 4l13 8-13 8z", "file": "M5 2h9l5 5v15H5zM14 2v6h5M8 12h8M8 16h6", "sync": "M20 8a9 9 0 0 0-15-2L3 9m0-6v6h6M4 16a9 9 0 0 0 15 2l2-3m0 6v-6h-6", "download": "M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5", "clip": "M21 11 12 20a6 6 0 0 1-9-8L13 2a4 4 0 0 1 6 6L9 18a2 2 0 0 1-3-3l9-9", "people": "M16 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M9 11a4 4 0 1 0 0-8 4 4 0 1 0 0 8M17 4a4 4 0 0 1 0 7m1 4q4 1 4 6", "box": "M3 7h18v14H3zM8 7V3h8v4M3 12h18m-10 0v2h2v-2", "pin": "M15 3l6 6-4 1-4 5-1 5-8-8 5-1 5-4zM8 16l-5 5", "trash": "M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7", "clock": "M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0", "collapse": "M3 4h18v16H3zM9 4v16M17 9l-3 3 3 3", "expand": "M3 4h18v16H3zM9 4v16M14 9l3 3-3 3", "gear": "M9 3h6l.5 2.5 2 1.2 2.4-.8 2.1 4-2 1.6v2l2 1.6-2.1 4-2.4-.8-2 1.2L15 22H9l-.5-2.5-2-1.2-2.4.8-2.1-4 2-1.6v-2L2 9.9l2.1-4 2.4.8 2-1.2ZM15.5 12.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0", "maxAD": "M4 10V4h6m4 0h6v6M4 14v6h6m4 0h6v-6"};
 const prefsKey='bfs.favorites.layout.208';
 const prefs=window.studioSettingsModel.readLayout(prefsKey);
 const save=()=>{try{localStorage.setItem(prefsKey,JSON.stringify(prefs));}catch{}};
 const node=(tag,cls='',text='')=>{const v=document.createElement(tag);v.className=cls;v.textContent=text;return v;};
 function calendarDate(value){
  const date=String(value||'').slice(0,10);
  return prefs.slash?date.replaceAll('-','/'):date;
 }
 function timestamp(value){
  const d=new Date(value),pad=n=>String(n).padStart(2,'0');
  if(value==null||!Number.isFinite(+d))return node('span','','—');
  const date=calendarDate([d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-'));
  const el=node('time','f-stamp',date+' '+pad(d.getHours())+':'+pad(d.getMinutes()));
  el.dateTime=d.toISOString();el.title=el.textContent+':'+pad(d.getSeconds());return el;
 }
 function icon(k){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.classList.add('f-svg');
  const p=document.createElementNS(svg.namespaceURI,'path');p.setAttribute('d',paths[k]||paths.file);svg.append(p);return svg;
 }
 function btn(name,k,fn,mini=false){
  const b=node('button',mini?'f-btn f-icon':'f-btn',mini?'':name);
  b.title=name;b.setAttribute('aria-label',name);b.type='button';if(k)b.prepend(icon(k));
  b.addEventListener('click',fn);return b;
 }
 const fire=id=>()=>$(id).click(), redraw=()=>window.favoritesUI.render();
 function group(...nodes){const el=node('div','f-row');el.append(...nodes);return el;}
 function popup(b,children){
  const p=node('div','f-popup');p.popover='auto';root.append(p);p.append(...children);
  const r=b.getBoundingClientRect();p.showPopover();
  p.style.left=Math.max(6,Math.min(innerWidth-p.offsetWidth-6,r.left))+'px';
  p.style.top=Math.max(6,Math.min(innerHeight-p.offsetHeight-6,r.bottom+5))+'px';
  p.addEventListener('click',e=>{if(e.target.closest('button'))p.hidePopover();});
  p.addEventListener('toggle',()=>{if(!p.matches(':popover-open'))p.remove();});
  p.querySelector('input,button,select')?.focus();
 }
 function panel(title){
  const d=node('dialog','f-panel'), head=group(node('h2','',title),btn('關閉','x',()=>d.close(),true));
  d.setAttribute('aria-label',title);d.append(head);root.append(d);
  d.onclose=()=>d.remove();d.showModal();return d;
 }
 function choice(text,value,fn){
  const label=node('label','f-row',text),box=node('input');box.type='checkbox';box.checked=value;
  box.onchange=()=>fn(box.checked);label.prepend(box);return label;
 }
 const tabs=root.querySelector('.favorite-kind-tabs'),title=$('favorites-title');
 title.className='f-title';
 for(const [id,k] of [['files','folder'],['workspace','stack']]){
  const tab=$('favorite-kind-'+id);
  tab.querySelector('.favorite-source-icon').replaceChildren(icon(k));
  if(id==='workspace')tab.querySelector('strong').textContent='工作區收藏';
 }
 let selectedView=false,selectionState,focusId,locked=false,section=0,filteredFiles=[];
 const states=[];
 function picker(kind){
  const d=panel('新增工作區收藏'), search=node('input'),list=node('div','f-choices','正在讀取…');
  search.type='search';search.placeholder='搜尋紀錄或表格';search.setAttribute('aria-label',search.placeholder);
  d.append(search,list);search.focus();
  window.workspaceAPI.get().then(({document:doc})=>{
   const sheets=new Map(doc.sheets.filter(t=>!t.deletedAt).map(t=>[t.id,t.name]));
   const data=(kind==='sheet'?doc.sheets:doc.records).filter(t=>!t.deletedAt&&sheets.has(kind==='sheet'?t.id:t.sheetId));
   const update=()=>{
    list.replaceChildren();let n=0;
    for(const t of data){
     const name=kind==='sheet'?t.name:t.title+' · '+sheets.get(t.sheetId);
     if(!name.toLowerCase().includes(search.value.trim().toLowerCase()))continue;
     if(++n>100){list.append(node('small','','僅顯示前 100 筆，請縮小搜尋範圍。'));break;}
     list.append(btn(name,kind==='sheet'?'stack':'file',async()=>{
      d.close();
      try{await window.workspaceFavoritesUI.editBookmark({kind,id:t.id,title:t.title||t.name});}
      catch(err){panel('無法加入收藏').append(node('p','',err.message));}
     }));
    }
    if(!n)list.append('沒有符合的項目');
   };
   search.oninput=update;update();
  }).catch(e=>list.textContent=e.message);
 }
 function install(w){
  const id=w?'workspace-favorite-':'favorite-',get=k=>$(id+k);
  const host=$(w?'workspace-favorites-panel':'favorite-files-layout'),body=host.querySelector('.favorites-content');
  const list=get('list'),side=get('tags-panel'),tags=get(w?'tag-list':'tags'),bar=host.querySelector('.favorites-filters');
  const bulk=host.querySelector(w?'.workspace-favorite-bulk':'.favorite-selection-actions');
  const key=w?'workspace':'files';
  const cfg=window.studioSettingsModel.layoutObject(prefs[key],['pins','used','extra','hide'],['columns']);
  for(const option of ['pins','used','extra'])cfg[option]=(cfg[option]||[]).filter(value=>typeof value==='string');
  cfg.hide=(cfg.hide||[]).filter(Number.isSafeInteger);
  if(![0,1,2].includes(cfg.density))cfg.density=1;
  if(!Number.isFinite(cfg.width))delete cfg.width;
  prefs[key]=cfg;
  const s={get,host,body,side,tags,list,bar,bulk,cfg,w,quick:0,items:[],results:[]};
  states.push(s);
  function paintFold(active){
   host.classList.toggle('f-fold',active);
   foldButton.replaceChildren(icon(active?'down':'up'));
  }
  function fold(active){cfg.fold=active;paintFold(active);save();}
  const foldButton=btn('收合或展開搜尋列','up',()=>{fold(!host.classList.contains('f-fold'));redraw();},true);
  s.paintFold=paintFold;
  const refresh=w?()=>window.workspaceFavoritesUI.showWorkspace():fire('btn-fav-refresh');
  const primary=btn('新增收藏','plus',w?()=>picker('record'):fire('btn-fav-add-files'));
  const add=btn('其他新增方式','down',e=>{
   const options=w?[btn('單筆紀錄','file',()=>picker('record')),btn('整張表格','stack',()=>picker('sheet'))]:
    [btn('加入檔案','file',fire('btn-fav-add-files')),btn('加入資料夾','folder',fire('btn-fav-add-folders')),btn('匯入路徑','download',fire('btn-fav-import-paths'))];
   if(!w&&!$('btn-everything-favorite').hidden&&!$('btn-everything-favorite').disabled)options.push(btn('Everything 搜尋','search',fire('btn-everything-favorite')));
   popup(e.currentTarget,options);
  },true);
  const split=group(primary,add);split.classList.add('f-split');
  const settings=()=>window.settingsUI.openCategory('favorites');
  const more=btn('更多選單','more',e=>{
   const options=[btn('重新整理','sync',refresh),btn('收藏與外觀設定','gear',settings),btn('快捷分類','list',()=>quickPrefs(s))];
   if(!w)options.push(btn('顯示與版面 · 欄位','grid',fire('btn-fav-columns')),btn('資料交換 · 匯出目前結果','download',exportFiles),btn('操作與快捷鍵','help',help));
   else options.push(btn('精簡清單','list',()=>{cards(false);$('workspace-summary').click();}),btn('管理同步表格','sync',fire('workspace-favorite-table-rules')));
   options.push(btn('日期格式 · '+(prefs.slash?'YYYY/MM/DD':'YYYY-MM-DD'),'cal',()=>{
    prefs.slash=!prefs.slash;save();redraw();window.workspaceFavoritesUI.render();
   }));
   popup(e.currentTarget,options);
  },true);
  s.header=group(btn('展開標籤分類','menu',toggleSide,true),btn('重新整理','sync',refresh,true),more,split,foldButton);
  s.header.children[1].classList.add('f-refresh');
  s.header.classList.add('f-heading');body.prepend(s.header);
  const tagSearch=node('input','f-tag-search');tagSearch.type='search';tagSearch.placeholder='搜尋標籤';tagSearch.setAttribute('aria-label','搜尋標籤');
  s.tagSearch=tagSearch;tagSearch.oninput=()=>findTags(s);
  const sortTag=btn('標籤排序','sort',e=>{
   if(w)popup(e.currentTarget,['名稱','收藏數量','最近變更'].map((t,i)=>btn(t,'sort',()=>{cfg.tagSort=i;redraw();save();})));
   else popup(e.currentTarget,[...$('tag-sort').options].map(o=>btn(o.textContent,'sort',()=>change($('tag-sort'),o.value))).concat(btn('反轉排序','sync',fire('tag-direction'))));
  },true);
  const heading=group(node('b','','標籤分類'),sortTag,btn('新增標籤','plus',()=>newTag(s),true),btn('收合標籤分類','collapse',toggleSide,true));
  heading.classList.add('f-side-head');const tagBox=group(icon('search'),tagSearch);tagBox.classList.add('sc-tag-query');side.prepend(heading,tagBox);
  const tagHeader=group(node('b','','我的標籤'),btn('標籤管理','more',()=>manageTags(s),true));
  tagHeader.classList.add('f-tag-head');s.tagHeader=tagHeader;
  if(w){
   const footer=node('div','studio-side-foot');
   footer.append(btn('收藏與外觀設定','settings',settings));side.append(footer);
  }
  else {
   $('btn-fav-settings').parentElement.classList.add('studio-side-foot');
   $('btn-fav-settings').replaceChildren(icon('settings'),'收藏與外觀設定');
  }
  const search=get('search'),searchBox=group(icon('search'),search);
  searchBox.classList.add('f-search');search.addEventListener('input',()=>{list.scrollTop=0;});
  const type=get('type'),status=get(w?'state':'status');
  s.inputs=[type,status];
  const filter=btn('篩選','filter',e=>{
   const fields=s.inputs.map(a=>{const clone=a.cloneNode(true);clone.removeAttribute('id');clone.value=a.value;return clone;});
   popup(e.currentTarget,[node('b','','篩選收藏'),...fields,btn('清除篩選','reset',()=>{type.value='all';change(status,'all');}),btn('套用篩選','check',()=>{type.value=fields[0].value;change(status,fields[1].value);})]);
  });
  s.filter=filter;
  const view=group();view.classList.add('f-seg');
  function cards(on){requestAnimationFrame(shorten);cfg.cards=on;host.classList.toggle('f-cards',on);save();
   [...view.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(!!i===on)));
  }
  if(w){view.append(btn('清單','list',()=>cards(false)),btn('卡片','card',()=>cards(true)));cards(cfg.cards===true);}
  else for(const [k,ic] of [['list','list'],['icons','card']]){
   const b=get('view-'+k);b.prepend(icon(ic));view.append(b);
  }
  const sort=group(get('sort'),get('direction'));sort.classList.add('f-sort');
  const line=group(searchBox,filter,sort,view);line.classList.add('f-search-row');
  s.chips=group();s.chips.classList.add('f-chips');
  bar.after(line,s.chips);s.fold=fold;fold(!!cfg.fold);
  s.clear=()=>{type.value=status.value='all';search.value='';s.quick=0;s.custom=null;s.reset();search.dispatchEvent(new Event('input'));};
  s.density=group();s.density.classList.add('f-seg','f-density');
  function density(i){requestAnimationFrame(shorten);cfg.density=i;host.dataset.density=i;save();[...s.density.children].forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));}
  ['精簡','標準','詳細'].forEach((t,i)=>s.density.append(btn(t,'',()=>density(i))));density(cfg.density);
  function arrangement(n){
   cfg.count=n;list.style.setProperty('--card-min',n?'max(205px,calc((100% + var(--gap)) / '+n+' - var(--gap) - .1px))':'var(--cw)');
   s.arrange.lastChild.textContent=n?n+' 欄':'自動排列';
   requestAnimationFrame(shorten);
  }
  s.arrange=btn('自動排列','grid',e=>popup(e.currentTarget,[0,2,3,4,5,6].map(n=>btn(n?n+' 欄':'自動排列',n===cfg.count?'check':'',()=>{arrangement(n);save();}))));
  s.arrange.classList.add('f-arrange');
  bulk.append(s.density,s.arrange);arrangement(cfg.count||0);
  if(!w){
   const pager=node('select','f-limit');pager.setAttribute('aria-label','每頁筆數');
   for(const n of [100,250,500])pager.add(new Option(n+' 項',String(n)));
   pager.onchange=()=>{window.favoritesUI.resetPage();window.settingsUI.update({pageSize:Number(pager.value)});};
   body.querySelector('.pager-buttons').prepend(pager);
   bulk.append($('btn-fav-columns'));
   s.all=choice('選取本頁',false,()=>selectionState.togglePage());bulk.prepend(s.all);
   $('favorite-more').querySelector('.toolbar-popover').prepend(btn('選取全部搜尋結果','check',()=>{selectionState.selectResults();$('favorite-more').open=false;}));
   const tip=body.querySelector('.inline-tip');body.querySelector('.table-footer').insertBefore(tip,body.querySelector('.pager-buttons'));
   s.tip=tip;
   s.detail=node('aside','f-detail');s.detail.hidden=true;host.append(s.detail);
  }
  s.panel=w?$('workspace-favorite-detail'):s.detail;
  if(w){
   host.append(s.panel);
   const footer=list.nextElementSibling;
   s.body.append(footer);
  }
  resize(s);
 }
 function change(input,value){input.value=value;input.dispatchEvent(new Event('change',{bubbles:true}));}
 // At narrow widths the tag sidebar is an overlay. A handoff should expose the selected row
 // without replacing the user's saved sidebar preference on the main Favorites page.
 const overlay=window.matchMedia?.('(max-width:800px)');
 let temporaryCollapse=false;
 function restoreSide(){
  if(!temporaryCollapse)return;
  temporaryCollapse=false;
  root.classList.toggle('f-mini',!!prefs.mini);
 }
 const shortWindow=window.matchMedia?.('(max-height:550px)');
 function restoreSearch(){
  const files=states[0];
  if(files.host.classList.contains('f-fold')&&!files.cfg.fold)files.paintFold(false);
 }
 function revealResult(){
  if(overlay?.matches&&!prefs.mini){
   temporaryCollapse=true;
   root.classList.add('f-mini');
  }
  // Leave room below the sticky column header. Expanding the search row remains available.
  if(shortWindow?.matches&&!states[0].cfg.fold)states[0].paintFold(true);
 }
 overlay?.addEventListener('change',restoreSide);
 shortWindow?.addEventListener('change',restoreSearch);
 function toggleSide(){
  if(temporaryCollapse)return restoreSide();
  prefs.mini=!prefs.mini;root.classList.toggle('f-mini',prefs.mini);save();
 }
 function tab(w){
  selectedView=w;const head=states[+w].header;
  head.firstChild.after(title,tabs);
 }
 function resize(s){
  const grip=node('div','f-grip');s.panel.prepend(grip);grip.tabIndex=0;grip.setAttribute('role','separator');grip.setAttribute('aria-label','調整總覽寬度');
  function apply(n){s.cfg.width=Math.max(320,Math.min(640,n));s.host.style.setProperty('--fw',s.cfg.width+'px');grip.setAttribute('aria-valuenow',s.cfg.width);}
  grip.setAttribute('aria-valuemin','320');grip.setAttribute('aria-valuemax','640');apply(s.cfg.width||380);
  grip.onkeydown=e=>{if(['ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();apply(s.cfg.width+(e.key==='ArrowLeft'?12:-12));save();}};
  grip.setAttribute('aria-orientation','vertical');
  grip.onpointerdown=e=>{
   if(e.button!==0||!e.isPrimary)return;
   e.preventDefault();grip.blur();grip.classList.add('f-dragging');
   grip.setPointerCapture(e.pointerId);grip.onpointermove=m=>apply(Math.round(s.host.getBoundingClientRect().right-m.clientX));};
  grip.onpointerup=grip.onpointercancel=grip.onlostpointercapture=()=>{
   if(!grip.onpointermove)return;
   grip.classList.remove('f-dragging');grip.onpointermove=null;save();
  };
 }


 const quickNames=['全部收藏','最近加入','最近使用','未分類','需要處理'];
 const identity=(s,x)=>s.w?x.kind+':'+x.id:x.id;
 function used(w,id){
  const cfg=states[+w].cfg;cfg.used=window.favoritesModel.recentUsage(cfg.used,id);save();
 }
 function quickPrefs(s){
  const d=panel('快捷分類');
  quickNames.slice(1).forEach((name,i)=>d.append(choice(name,!s.cfg.hide.includes(i+1),on=>{
   s.cfg.hide=s.cfg.hide.filter(n=>n!==i+1);if(!on)s.cfg.hide.push(i+1);if(s.quick===i+1)s.quick=0;
   redraw();save();
  })));
 }
 function newTag(s){
  const d=panel('新增標籤'),input=node('input'),msg=node('small','','可先建立本機分類，再從收藏項目加入同名標籤。');
  input.placeholder='標籤名稱';input.setAttribute('aria-label','標籤名稱');input.maxLength=32;
  d.append(input,msg,btn('新增','plus',()=>{
   const t=input.value.trim();
   if(!t||/[,，]/.test(t)||s.names.some(v=>v.toLowerCase()===t.toLowerCase())){msg.textContent='請輸入不含逗號且未使用的名稱。';return;}
   s.cfg.extra.push(t);d.close();save();redraw();
  }));input.focus();
 }
 function manageTags(s){
  const d=panel('管理標籤');
  d.append(node('small','','釘選常用分類。點擊標籤名稱可使用原有標籤管理操作。'));
  for(const b of s.tags.querySelectorAll('[data-tag-name]')){
   const t=b.dataset.tagName,pinned=s.cfg.pins.includes(t);
   const manage=btn(t,'tag',()=>{
    d.close();const r=b.getBoundingClientRect();
    b.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:Math.max(20,r.left),clientY:Math.max(60,r.top)}));
   });
   if(b.dataset.empty){manage.textContent=t+' · 移除空分類';manage.onclick=()=>{s.cfg.extra=s.cfg.extra.filter(v=>v!==t);if(s.custom===t)s.custom=null;save();redraw();};}
   d.append(group(manage,btn(pinned?'取消釘選':'釘選','pin',()=>{
    s.cfg.pins=pinned?s.cfg.pins.filter(v=>v!==t):[t,...s.cfg.pins];save();d.close();redraw();
   })));
  }
 }
 function findTags(s){
  for(const el of s.tags.querySelectorAll('[data-tag-name]'))el.hidden=!el.dataset.tagName.toLowerCase().includes(s.tagSearch.value.trim().toLowerCase());
 }
 function sync(w,items,active,reset){
  const s=states[+w],{cfg,tags,get}=s;s.items=items;s.reset=reset;
  if(s.custom&&items.some(x=>x.tags.includes(s.custom)))s.cfg.extra=s.cfg.extra.filter(t=>t!==s.custom);
  if(active!==null){s.quick=0;s.custom=null;}
  const [all,empty,...labels]=tags.children;
  const scrollY=s.tagScroll||0;
  if(!tags.onscroll)tags.onscroll=()=>{s.tagScroll=tags.scrollTop;};
  s.names=labels.map(el=>el.firstChild.textContent);
  for(const name of cfg.extra){
   if(s.names.some(x=>x.toLowerCase()===name.toLowerCase()))continue;
   const b=btn(name,'',()=>{s.quick=0;s.custom=name;s.reset();});
   b.dataset.empty='1';b.className='favorite-tag-filter';b.replaceChildren(node('span','',name),node('span','count-pill','0'));b.classList.toggle('active',s.custom===name);
   labels.push(b);s.names.push(name);
  }
  const rank=new Map(cfg.pins.map((t,i)=>[t,i]));
  for(const [i,b] of labels.entries()){
   const name=b.firstChild.textContent;b.dataset.tagName=name;b.title=name+' · '+b.lastChild.textContent+' 項';
   b.dataset.hue=i%6;
   if(rank.has(name))b.append(icon('pin'));
  }
  const modified=new Map();
  if(cfg.tagSort===2)for(const x of items)for(const t of x.tags)modified.set(t,Math.max(modified.get(t)||0,Date.parse(x.updatedAt||x.addedAt)||0));
  const latest=t=>modified.get(t)||0;
  labels.sort((a,b)=>(rank.get(a.dataset.tagName)??999)-(rank.get(b.dataset.tagName)??999)||
   (cfg.tagSort===1?Number(b.querySelector('.count-pill').textContent)-Number(a.querySelector('.count-pill').textContent):
   cfg.tagSort===2?latest(b.dataset.tagName)-latest(a.dataset.tagName):0));
  const recent=items.slice().sort((a,b)=>String(b.addedAt||b.createdAt||b.updatedAt).localeCompare(String(a.addedAt||a.createdAt||a.updatedAt))).slice(0,10);
  s.matches=[null,new Set(recent.map(r=>identity(s,r))),new Set(cfg.used),null,new Set(items.filter(r=>w?!r.available:r.status!=='ready').map(r=>identity(s,r)))];
  tags.replaceChildren();
  quickNames.forEach((label,i)=>{
   if(cfg.hide.includes(i)&&i!==0&&!(i===3&&active===''))return;
   let el=i===0?all:i===3?empty:null;
   if(!el){
    el=btn(label,'',()=>{s.quick=i;s.custom=null;s.reset();});
    el.className='favorite-tag-filter';el.classList.toggle('active',s.quick===i);
    el.replaceChildren(node('span','',label),node('span','count-pill',items.filter(r=>s.matches[i].has(identity(s,r))).length));
   }else{
    el.addEventListener('click',()=>{s.quick=0;s.custom=null;},true);
    if(s.quick||s.custom)el.classList.remove('active');
   }
   el.setAttribute('aria-pressed',String(el.classList.contains('active')));
   el.prepend(icon(['star','clock','reset','folder','help'][i]));tags.append(el);
  });
  tags.append(s.tagHeader,...labels);findTags(s);tags.scrollTop=scrollY;
  const activeInputs=s.inputs.filter(x=>x.value!=='all');
  s.filter.classList.toggle('f-active',!!activeInputs.length);
  s.filter.replaceChildren(icon('filter'),'篩選'+(activeInputs.length?' ('+activeInputs.length+')':''));
  s.chips.replaceChildren();
  for(const el of activeInputs)s.chips.append(btn(el.selectedOptions[0].textContent,'x',()=>change(el,'all')));
  const search=get('search');
  if(cfg.fold&&search.value)s.chips.append(btn(search.value,'x',()=>{search.value='';search.dispatchEvent(new Event('input'));}));
  if(s.quick||s.custom||active!==null)s.chips.append(btn(s.custom||(s.quick?quickNames[s.quick]:active||'未分類'),'x',()=>{s.quick=0;s.custom=null;reset();}));
  if(s.chips.children.length)s.chips.append(btn('全部清除','',s.clear));
 }
 function filter(w,items){
  const s=states[+w];
  if(s.custom)return items.filter(x=>x.tags.includes(s.custom));
  const ids=s.matches?.[s.quick];
  if(!ids)return items;
  const rows=items.filter(x=>ids.has(identity(s,x)));
  if(s.quick===2)rows.sort((a,b)=>s.cfg.used.indexOf(identity(s,a))-s.cfg.used.indexOf(identity(s,b)));
  return rows;
 }
 function exportFiles(){
  const a=node('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(filteredFiles.map(({path,label,type,tags})=>({path,label,type,tags})),null,2)],{type:'application/json'}));
  a.download='我的收藏.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
 }
 function help(){
  const d=panel('操作與快捷鍵');
  for(const el of root.querySelectorAll('.help-popover p'))d.append(node('p','',el.textContent.replaceAll('雙擊',window.settingsUI.get().favoriteOpenMode==='single'?'單擊':'雙擊')));
  d.append(btn('快捷鍵設定','gear',()=>{d.close();window.settingsUI.openCategory('shortcuts');}));
 }
 function row(row,actions,item){
  const show=btn('查看詳情','view',()=>{if(locked&&focusId!==item.id)return selectionState.callbacks.showToast('請先解除固定詳情');focusId=item.id;section=0;locked=false;detail();},true);
  const edit=btn('編輯收藏','edit',()=>selectionState.edit([item.id]),true);
  const copy=actions.firstChild;
  if(copy){copy.replaceChildren(icon('copy'));copy.title='複製完整路徑';}
  actions.prepend(show,edit);
  row.querySelector('.favorite-status')?.classList.add('f-'+item.status);
  for(const e of row.querySelectorAll('.favorite-row-icon,.everything-tracking-file-icon'))e.replaceChildren(icon(item.type==='folder'?'folder':'file'));
  const fallback=row.querySelector('.everything-tracking-file-icon');
  if(fallback&&item.type!=='folder'&&row.getAttribute('role')!=='row'){
   const ext=item.path.match(/\.([a-z0-9]{1,5})$/i)?.[1].toUpperCase();
   if(ext){
    fallback.dataset.ext=ext;
    fallback.style.color=({PDF:'#bf4054',XLSX:'#12835e',CSV:'#12835e',PPTX:'#b9522b',ZIP:'#946822',FIG:'#7853c9'})[ext]||'#3776ce';
   }
  }
  if(row.getAttribute('role')==='row'){
   const date=node('span','f-date',calendarDate(item.createdAt));date.setAttribute('role','cell');row.append(date);
  }
  const badges=row.querySelector('.favorite-badges');
  if(badges)tagStrip(badges);
 }
 function tagStrip(holder){
  const chips=[...holder.children];
  if(!chips.length)return;
  holder.classList.add('f-strip');
  holder.title=chips.map(c=>c.textContent).join('、');
  const more=btn('查看所有標籤','',()=>popup(more,chips.map(c=>actionProxy(c,'tag'))));
  more.hidden=true;holder.append(more);
 }
 // Read sizes together to avoid forced layout on every chip in long lists.
 function fitTags(){
  const strips=[...root.querySelectorAll('.f-strip')].filter(el=>el.clientWidth);
  for(const group of strips){
   group.lastChild.hidden=true;
   for(const chip of group.querySelectorAll('.favorite-badge'))chip.hidden=false;
  }
  const sizes=strips.map(el=>{
   const css=getComputedStyle(el);
   return [el.clientWidth-parseFloat(css.paddingLeft)-parseFloat(css.paddingRight),[...el.querySelectorAll('.favorite-badge')].map(c=>c.offsetWidth)];
  });
  strips.forEach((el,i)=>{
   const [width,values]=sizes[i],more=el.lastChild;
   const count=window.favoritesModel.hiddenTagCount(values,width);
   if(!count)return;
   for(let j=values.length-count;j<values.length;j++)el.children[j].hidden=true;
   more.hidden=false;more.textContent='+'+count;more.title=el.title;
  });
 }
 function rows(page,filtered,keys,loaded){
  filteredFiles=filtered;
  const s=states[0],scroll=$('favorite-table-scroll'),empty=s.list.querySelector('.list-empty');
  if(empty)empty.append(btn(!loaded?'重試':s.items.length?'清除條件':'新增收藏',!loaded?'sync':s.items.length?'reset':'plus',!loaded?fire('btn-fav-refresh'):s.items.length?s.clear:fire('btn-fav-add-files')));
  s.body.querySelector('.f-limit').value=window.settingsUI.get().pageSize;
  s.tip.textContent=(window.settingsUI.get().favoriteOpenMode==='single'?'單擊':'雙擊')+'名稱開啟、位置定位 · Ctrl+A 跨頁全選';
  const columns=window.favoritesModel.COLUMNS,widths=s.cfg.columns??={};
  const date=btn('收藏日期','',()=>{const sort=$('favorite-sort');if(sort.value==='recent')$('favorite-direction').click();else change(sort,'recent');});
  date.classList.add('f-date');$('favorite-columns').lastChild.before(date);
  const grid=()=>{
   scroll.style.setProperty('--favorite-grid',['34px',...keys.map(k=>widths[k]?widths[k]+'px':columns[k].width),'var(--date-width,90px)','var(--action-width,100px)'].join(' '));
   scroll.style.setProperty('--favorite-min-width', (34+keys.reduce((sum,k)=>sum+(widths[k]||columns[k].min),0))+'px');
  };
  grid();
  for(const th of $('favorite-columns').querySelectorAll('[data-column]')){
   const grip=node('span','f-resize'),k=th.dataset.column;
   grip.title='拖曳調整欄寬，雙擊還原';th.append(grip);
   grip.onpointerdown=e=>{
    const x=e.clientX,start=th.offsetWidth;grip.setPointerCapture(e.pointerId);
    grip.onpointermove=m=>{widths[k]=Math.round(Math.min(900,Math.max(100,start+m.clientX-x)));grid();};
   };
   grip.onlostpointercapture=()=>{grip.classList.remove("f-dragging");grip.onpointermove=null;save();shorten();};
   grip.ondblclick=()=>{delete widths[k];grid();save();shorten();};
  }
  requestAnimationFrame(shorten);
 }
 function shorten(){
  fitTags();
  const s=states[0];if(!s.list.offsetWidth)return;
  const targets=[...s.list.querySelectorAll('.favorite-cell-text')];
  for(const el of targets)el.textContent=el.dataset.full??=el.textContent;
  const cards=$('favorite-table-scroll').dataset.view==='icons';
  const widths=targets.map(el=>[el.clientWidth,el.scrollWidth]);
  const ctx=document.createElement('canvas').getContext('2d');
  for(const [i,el] of targets.entries()){
   const full=el.dataset.full??=el.textContent;
   const [width,natural]=widths[i];
   if(width&&natural>width&&!(cards&&el.closest('.favorite-name'))){
    ctx.font=getComputedStyle(el).font;
    let a=1,b=full.length-1;
    while(a<b){
     const n=Math.ceil((a+b)/2);
     if(ctx.measureText(window.favoritesModel.shortenLabel(full,n)).width>width-3)b=n-1;else a=n;
    }
    el.textContent=window.favoritesModel.shortenLabel(full,a);
    el.setAttribute('aria-label',full);
   }
  }
 }


 function selection(state){
  selectionState=state;
  const s=states[0],n=state.selected.size,box=s.all.querySelector('input');
  const count=state.visible.filter(x=>state.selected.has(x.id)).length;
  box.indeterminate=count>0&&count<state.visible.length;box.checked=!!count&&!box.indeterminate;
  box.disabled=state.busy||!state.visible.length||!state.loaded;
  s.bulk.classList.toggle('f-selected',!!n);
  s.header.querySelectorAll('.f-split button').forEach(b=>b.disabled=state.busy);
  $('btn-fav-rename').classList.remove('btn-primary');
  const bad=state.items.filter(r=>state.selected.has(r.id)&&r.status!=='ready').length;
  if(bad)$('favorite-selection-count').append(' · '+bad+' 項需處理');
  detail();
 }
 function detail(){
  const s=states[0],d=s.detail,{items,selected,edit,run,open,busy,callbacks}=selectionState;
  const outside=focusId&&!filteredFiles.some(x=>x.id===focusId);
  if(outside&&!locked)focusId=null;
  const r=items.find(x=>x.id===focusId);
  if(!r&&!d.hidden){focusId=null;locked=false;}
  for(const row of s.list.children)row.classList.toggle('f-current',!!r&&row.dataset.id===r.id);
  s.host.classList.toggle('f-open',!!r);d.hidden=!r;
  if(!r)return;
  const body=node('div','f-details'),name=r.label||window.favoritesModel.basename(r.path);
  const pin=btn(locked?'解除固定':'固定詳情','pin',()=>{locked=!locked;detail();d.querySelector(".f-panel-title button")?.focus({preventScroll:true});},true);pin.classList.toggle('f-active',locked);
  pin.setAttribute('aria-pressed',String(locked));
  const close=btn('關閉收藏詳情','x',()=>{
   const back=s.list.querySelector('.f-current .f-icon');
   focusId=null;locked=false;detail();(back||$('favorite-search')).focus({preventScroll:true});
  },true);
  styleClose(close);
  const head=group(node('b','','收藏總覽'),pin,close);
  head.classList.add('f-panel-title');d.replaceChildren(d.firstChild,head);
  if(outside)d.append(node('p','f-outside','已固定 · 此項目不在目前篩選結果內'));
  if(!locked&&selected.size>1&&selected.has(r.id)){
   body.append(node('h2','','已選取 '+selected.size+' 項'));
   for(const item of items.filter(x=>selected.has(x.id)))body.append(btn(item.label||window.favoritesModel.basename(item.path),'file',()=>{locked=true;focusId=item.id;detail();}));
   d.append(body);return;
  }
  const header=group(node('h2','',name),btn('開啟','view',()=>open(r),true),btn('編輯標籤','tag',()=>edit([r.id]),true),btn('更多','more',e=>selectionState.showItemMenu(e,r,true),true));
  const tabs=group(...['總覽','位置資訊','標籤'].map((t,i)=>{
   const b=btn(t,'',()=>{section=i;detail();});b.classList.toggle('f-active',section===i);return b;
  }));
  header.classList.add('f-detail-name');tabs.classList.add('f-detail-tabs');d.append(header,tabs,body);
  if(!section){
   const info=node('div','f-info'),status=s.list.querySelector('.f-current .favorite-status')?.cloneNode(true)||node('span','favorite-status f-'+r.status,r.needsValidation?'開啟時檢查':r.status==='ready'?'可使用':'需要處理');
   for(const [k,v] of [['狀態',status],['類型',window.favoritesModel.typeLabel(r)],['大小',window.favoritesModel.sizeLabel(r.size)],['收藏日期',calendarDate(r.createdAt)],['最後修改',timestamp(r.modifiedMs)]])info.append(node('small','',k),typeof v==='object'?v:node('div','',v||'—'));
   body.append(info);
  }
  if(section!==2){
   body.append(group(node('b','','完整路徑'),btn('複製完整路徑','copy',()=>run(async()=>{await window.favoritesAPI.copyMany([r.id]);callbacks.showToast('已複製完整路徑');}),true)),node('p','',r.path));
   if(r.reason)body.append(node('small','',r.reason));
   const actions=group(btn('開啟','view',()=>open(r)),btn('定位','folder',()=>run(()=>window.favoritesAPI.show(r.id))));
   if(r.status!=='ready')actions.append(btn('重新定位','edit',()=>{edit([r.id]);$('btn-fav-relink').focus();}));
   body.append(actions);
  }
  if(section!==1){
   const labels=group(...r.tags.map(t=>node('span','favorite-badge',t)));
   body.append(group(node('b','','收藏標籤'),btn('編輯標籤','edit',()=>edit([r.id]),true)),r.tags.length?labels:'未分類');
  }
  if(busy)body.querySelectorAll('button').forEach(b=>b.disabled=true);
 }

 function panelState(open,fixed,toggle){
  const s=states[1];s.fixed=fixed;
  s.host.classList.toggle('f-open',open);
  const head=s.panel.querySelector('.workspace-favorite-detail-head');
  head.querySelector('strong').textContent='紀錄總覽';
  const pin=btn(fixed?'解除固定詳情':'固定詳情','pin',toggle,true);
  pin.setAttribute('aria-pressed',String(fixed));pin.classList.toggle('f-active',fixed);
  const old=head.querySelector('.f-icon:not(.f-close)');
  const focused=old===document.activeElement;
  old?.remove();
  head.lastElementChild.before(pin);
  if(focused)pin.focus({preventScroll:true});
 }
 function sourceBadge(item){
  const label=!item.available?'已移除':item.tracked?(item.manual?'單筆＋整表':'整表同步'):item.followRecords?'整表收藏':item.saved?'單筆收藏':'釘選便條';
  const badge=node('span','f-origin',label);
  badge.dataset.tone=!item.available?'red':item.tracked&&!item.manual?'green':item.followRecords?'blue':'purple';
  if(item.tracked)badge.title='由「'+item.trackedBy.title+'」整表同步';
  return badge;
 }
 function asIcon(button,k){
  const label=button.textContent;
  button.setAttribute('aria-label',label);button.title=label;
  button.replaceChildren(icon(k));button.className='f-btn f-icon';
  return button;
 }
 function actionProxy(b,k){
  const proxy=btn(b.textContent||b.title,k,()=>b.click());
  proxy.disabled=b.disabled;return proxy;
 }
 function workspace(visible,chosen,loading,open){
  const s=states[1];s.bulk.classList.toggle('f-selected',!!chosen.length);
  const panelBody=$('workspace-favorite-detail-body');
  if(chosen.length>1&&!s.panel.hidden&&!s.fixed&&chosen.some(item=>window.workspaceFavoriteDetailUI.isCurrent(item))){
   const summary=node('div','f-details');
   summary.append(node('h2','','已選取 '+chosen.length+' 項'));
   for(const item of chosen)summary.append(group(node('span','',item.title),sourceBadge(item)));
   panelBody.replaceChildren(summary);
  }
  if(loading&&!visible.length)s.list.append(node('p','list-empty','正在讀取收藏…'));
  const empty=s.list.querySelector('.list-empty');
  if(empty&&!loading)empty.append(btn(s.items.length?'清除條件':'新增收藏','',s.items.length?s.clear:()=>picker('record')));
  if(!visible.length)return;
  const sort=s.get('sort');
  const by=(label,k)=>btn(label+(sort.value===k?' '+s.get('direction').textContent[0]:''),'',()=>sort.value===k?s.get('direction').click():change(sort,k));
  const header=node('div','f-w-head');
  header.append(node('span'),by('名稱','title'),by('所屬位置','context'),node('span','f-w-tags','標籤'),node('span','f-w-source','收藏來源'),by('收藏日期','addedAt'),node('span'));
  s.list.prepend(header);
  s.list.querySelectorAll('.workspace-favorite-row').forEach((el,i)=>{
   const item=visible[i],body=el.querySelector('.workspace-favorite-description'),title=body.querySelector('button');
   const tools=el.querySelector('.workspace-favorite-actions'),[edit,remove]=tools.children;
   const master=body.querySelector('.workspace-favorite-parent-link');
   const place=master||node('span','',item.context?.split(' ／ ')[0]||'—');
   const loc=node('div','f-w-place');loc.append(place);
   const tags=node('div','f-w-tags');
   const chips=[...body.querySelectorAll('.favorite-badge')];
   tags.title=item.tags.join('、');
   tags.append(...chips);tagStrip(tags);
   if(!body.querySelector('.workspace-favorite-pin'))body.querySelector('.workspace-favorite-tags')?.remove();
   if(!chips.length)tags.classList.add('f-untagged');
   const badge=sourceBadge(item);badge.classList.add('f-w-source');
   const date=node('small','f-w-date',calendarDate(item.addedAt)||'—');
   const more=btn('更多操作','more',e=>context(e.currentTarget),true);
   const show=btn('查看詳情','view',()=>title.click(),true);show.disabled=title.disabled;
   function context(anchor){
    const actions=chosen.length>1&&el.dataset.selected==='true'
     ?[...s.bulk.querySelectorAll('button[id^="workspace-favorite-bulk"]')].map(b=>actionProxy(b,b.id.endsWith('remove')?'trash':'tag'))
     :[actionProxy(show,'view'),actionProxy(edit,'tag')];
    if(chosen.length<=1||el.dataset.selected!=='true'){
     if(item.available)actions.push(btn('在工作區開啟','branch',()=>open(item)));
     if(remove)actions.push(node('hr'),actionProxy(remove,'trash'));
    }
    popup(anchor,actions);
   }
   el.oncontextmenu=e=>{e.preventDefault();e.stopPropagation();context({getBoundingClientRect:()=>({left:e.clientX,bottom:e.clientY})});};
   tools.replaceChildren(show,asIcon(edit,'edit'),more);
   const data=body.querySelector('small');
   data.title=data.textContent;
   data.textContent=window.favoritesModel.uniqueContext(data.title);
   if(!master)loc.classList.add('f-no-master');
   body.querySelector('.workspace-favorite-type').replaceChildren(icon(item.kind==='sheet'?'stack':'file'));
   const first=body.querySelector('.workspace-favorite-master');
   if(first){first.firstChild.remove();if(!first.childElementCount)first.remove();}
   el.insertBefore(loc,tools);el.insertBefore(tags,tools);el.insertBefore(badge,tools);el.insertBefore(date,tools);
  });
  requestAnimationFrame(fitTags);
 }
 function attachment(row,item){
  const [name,location,tools]=row.children,path=location.textContent;
  name.title=name.textContent;name.textContent=window.favoritesModel.shortenLabel(name.title,35);
  location.title=path;location.textContent='工作區附件 › '+(item.context?.split(' ／ ').pop()||'相關檔案');
  const full=node('div','f-fullpath',path);full.hidden=true;
  const menu=btn('更多檔案操作','more',e=>{
   const controls=[...tools.children].map(b=>actionProxy(b,b.textContent==='複製路徑'?'copy':b.textContent==='定位'?'folder':'view'));
   controls.push(btn(full.hidden?'展開完整路徑':'收合路徑','down',()=>{full.hidden=!full.hidden;}));
   popup(e.currentTarget,controls);
  },true);
  row.replaceChildren(icon('file'),group(name,location),menu,full);
  if(tools.querySelector('button')?.textContent==='開啟')menu.before(btn('開啟檔案','view',()=>name.click(),true));
 }
 function workspaceDetails(body,item,record,sheet,activeTab,setTab){
  const tabs=group(),overview=node('div','f-ws-content'),related=node('div','f-ws-content'),tags=node('div','f-ws-content'),files=node('div','f-ws-content');
  const title=body.querySelector('h2'),actions=body.querySelector('.workspace-favorite-detail-actions');
  const children=[...body.children],buttons=[...actions.children],extra=[];
  for(const b of buttons){
   if(b.textContent.includes('桌面')||b.textContent.startsWith('複製')||b.textContent==='移除收藏'){
    extra.push(actionProxy(b,b.textContent.includes('桌面')?'pin':b.textContent==='移除收藏'?'trash':'copy'));b.remove();
   }else asIcon(b,b.textContent.includes('桌面')?'pin':b.textContent==='在工作區開啟'?'view':b.textContent==='返回表格'?'back':'tag');
  }
  if(extra.length)actions.append(btn('更多','more',e=>popup(e.currentTarget,extra),true));
  const line=group(title,actions);line.classList.add('f-name-row');
  for(const el of children.slice(children.indexOf(actions)+1)){
   if(el.matches('.workspace-favorite-detail-tags'))tags.append(el);
   else if(el.matches('.workspace-favorite-detail-file')){attachment(el,item);files.append(el);}
   else if(el.tagName==='H3'&&el.textContent==='相關檔案／資料夾')el.remove();
   else if(el.matches('.notes-related'))related.append(el);
   else if(el.tagName==='H3'&&el.textContent==='紀錄預覽')el.remove();
   else overview.append(el);
  }
  const warning=body.querySelector('.f-outside');
  const context=body.querySelector('.notes-hint');
  const meta=group(node('small','','收藏來源'),sourceBadge(item));meta.classList.add('f-meta');
  if(item.tracked)meta.append(node('span','',item.trackedBy.title));
  overview.prepend(meta);
  if(context)overview.prepend(context);
  if(record){
   for(const master of item.masters||[])related.append(btn(master.title,'branch',()=>window.workspaceFavoriteDetailUI.openParent(master.id)));
   const fields=overview.querySelectorAll('dd');
   sheet.fields.forEach((f,i)=>{
    const field=fields[i],v=record.values[f.id];
    if(!field||!v||typeof v!=='string'||!(f.type==='select'||f.label==='狀態'))return;
    const tone=window.notesTableState.choiceTone(v,window.settingsUI.get().notesWorkspace?.tones,f.optionColors||{});
    const badge=node('span','f-origin',v);
    if(tone.startsWith('#'))badge.style.color=tone;else badge.dataset.tone=tone;
    field.replaceChildren(badge);
   });
  }
  const notes=node('div'),empty=node('dl','workspace-favorite-detail-fields');
  if(record){
   for(const value of overview.querySelectorAll('dd')){
    if(!value.childElementCount&&['','—'].includes(value.textContent.trim()))empty.append(value.previousElementSibling,value);
   }
   const note=overview.querySelector('.workspace-favorite-detail-notes');
   if(note){
    const toggle=note.nextElementSibling;
    note.previousElementSibling?.remove();notes.append(note);
    if(toggle?.hasAttribute('aria-controls'))notes.append(toggle);
   }
   if(record.updatedAt)overview.append(group(icon('cal'),node('small','','更新時間'),timestamp(record.updatedAt)));
  }
  const counts=[related.childElementCount,files.childElementCount];
  if(!counts[0])related.append(node('p','','尚未連結其他紀錄。'));
  if(!counts[1])files.append(node('p','','沒有相關檔案。'));
  if(!tags.childElementCount)tags.append(node('p','','未分類'));
  tags.append(btn(item.saved?'編輯標籤':'加入收藏','tag',()=>buttons.find(b=>['編輯標籤','加入收藏'].includes(b.title))?.click()));
  const boxes=[overview,related,files,tags],scroll=node('div','f-detail-scroll');
  tabs.classList.add('f-detail-tabs');
  function sectionBox(label,content,open=true){
   const block=node('details','f-section');block.open=open;
   block.append(node('summary','',label),content);return block;
  }
  const sections=[sectionBox('基本資料',overview)];
  if(record){
   if(!notes.childElementCount)notes.textContent='尚未填寫';
   sections.push(sectionBox('筆記',notes,!!record.notes));
  }
  const relatedBox=sectionBox('相關資料（'+counts[0]+'）',related,!!counts[0]);
  const filesBox=sectionBox('相關檔案（'+counts[1]+'）',files,!!counts[1]);
  const tagsBox=sectionBox('收藏標籤',tags,tags.querySelector('.favorite-badge')!==null);
  sections.push(relatedBox,filesBox,tagsBox);
  if(empty.children.length)sections.push(sectionBox('空白欄位（'+empty.children.length/2+'）',empty,false));
  function show(i){
   setTab(i);scroll.scrollTop=0;
   [...tabs.children].forEach((tab,j)=>{tab.classList.toggle('f-active',i===j);tab.setAttribute('aria-pressed',String(i===j));});
   relatedBox.append(related);filesBox.append(files);tagsBox.append(tags);
   scroll.replaceChildren(...(i?[boxes[i]]:sections));
  }
  ['總覽','相關資料 '+counts[0],'檔案 '+counts[1],'標籤'].forEach((text,i)=>tabs.append(btn(text,'',()=>show(i))));
  body.replaceChildren(...(warning?[warning]:[]),line,tabs,scroll);show(activeTab);
 }

 function confirmRemoval(item){
  const d=panel('移除收藏 · '+item.title);
  const keep=item.tracked&&item.manual;
  const msg=keep?'此紀錄亦由整表同步，可只移除單筆收藏。':item.tracked?'排除後不再同步這筆紀錄。':item.followRecords?'此表格將停止同步，另行收藏的單筆紀錄仍會保留。':'';
  d.append(node('p','',msg+'原始資料和已釘選的桌面便條會保留。'));
  return new Promise(resolve=>{
   let result=null;
   const action=(name,operation)=>btn(name,'',()=>{result=operation;d.close();});
   d.addEventListener('close',()=>resolve(result));
   d.append(action('取消',null));
   if(keep)d.append(action('移除單筆收藏','removeDirect'));
   d.append(action(item.tracked?'移除並排除整表同步':'移除收藏','remove'));
  });
 }
 function activate(){
  restoreSide();restoreSearch();
  if(!selectedView)window.workspaceAPI.bookmarks({inheritTags:window.settingsUI.get().favoriteTableInheritTags}).then(items=>{
   if(!selectedView){
    const cfg=window.settingsUI.get();
    const count=items.filter(i=>(i.saved||cfg.favoriteIncludeLogPins)&&(cfg.favoriteShowFollowedTables!==false||i.kind!=='sheet'||!i.followRecords)&&(!i.tracked||i.manual!==false||cfg.favoriteShowTableRecords!==false||i.logPinned&&cfg.favoriteIncludeLogPins)).length;
    $('favorite-total-workspace').textContent='('+count+')';
   }
  }).catch(()=>{$('favorite-total-workspace').textContent='—';});
 }
 install(false);install(true);tab(false);root.classList.toggle('f-mini',!!prefs.mini);
 function styleClose(button){
  button.className='f-btn f-icon f-close';
  button.title='關閉收藏詳情（Esc）';
  button.setAttribute('aria-keyshortcuts','Escape');
 }
 const close=$('workspace-favorite-detail-close');
 styleClose(close);close.replaceChildren(icon('x'));
 document.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||e.defaultPrevented||e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
  const s=states[+selectedView];
  if(!s.panel.offsetWidth||!s.host.classList.contains('f-open')||e.target.closest('input,textarea,select,[contenteditable="true"]'))return;
  if(document.querySelector('dialog[open],:popover-open,#favorite-context-menu:not(.hidden),#favorites-page .toolbar-more[open]'))return;
  if(!selectedView){
   const action=window.studioShortcuts.match(e);
   if(selectionState.busy||selectionState.selected.size||(action&&action!=='clear'))return;
  }
  e.preventDefault();e.stopPropagation();s.panel.querySelector('.f-close').click();
 },true);

 // Measure intrinsic controls, even when refresh is tucked into More or tabs span a row.
 // Wrapping changes the height of observed panels. Queue one pass outside the observer's delivery cycle.
 let headingFrame=0;
 const layout=new ResizeObserver(()=>{
  if(!headingFrame)headingFrame=requestAnimationFrame(fitHeading);
 });
 function fitHeading(){
  headingFrame=0;
  const head=tabs.parentElement;
  if(!head.offsetWidth)return;
  const style=getComputedStyle(head),gap=parseFloat(style.columnGap);
  const available=head.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight);
  const width=el=>el.getBoundingClientRect().width;
  const sum=(els,g)=>[...els].filter(el=>el.offsetWidth).map(width).reduce((n,w)=>n+w+g,-g);
  const other=[...head.children].filter(el=>el!==tabs);
  const needed=sum(other,gap)+5+gap+sum(tabs.children,parseFloat(getComputedStyle(tabs).columnGap));
  const mode=window.favoritesModel.headingMode(available,needed,width(head.querySelector('.f-refresh'))+gap);
  head.classList.toggle('f-condensed',mode!=='full');
  head.classList.toggle('f-wrap',mode==='wrap');
 }
 for(const s of states){
  layout.observe(s.header.parentElement);
  for(const child of s.header.children)if(child!==tabs)layout.observe(child);
 }
 for(const child of tabs.children)layout.observe(child);
 const obs=new ResizeObserver(()=>{clearTimeout(obs.delay);obs.delay=setTimeout(shorten,100);});
 obs.observe($('favorite-table-scroll'));obs.observe(states[1].list);
 window.favoriteLayout=Object.freeze({icon,timestamp,panelState,tab,activate,revealResult,filter,sync,row,rows,selection,workspace,workspaceDetails,confirmRemoval,used,customTag:()=>states[0].custom,
  follow:id=>{if(focusId&&!locked)focusId=id;},
  reset:w=>{const s=states[+w];s.quick=0;s.custom=null;},
  expand:w=>states[+w].fold(false)
 });
})();
