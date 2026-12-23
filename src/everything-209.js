'use strict';
// Presentation only. Controller retains selection, scheduling and snapshot validation.
(() => {
 const by=id=>document.getElementById(id), get=k=>by('everything-tracking-'+k);
 const el=(tag,cls,...children)=>{const n=document.createElement(tag);n.className=cls;n.append(...children);return n;};
 const div=(cls,...kids)=>el('div',cls,...kids);
 const icon=k=>window.favoriteLayout.icon(k);
 function btn(title,k,run,cls='ic',text=''){
  const b=el('button',cls);b.title=title;b.type='button';b.setAttribute('aria-label',title);
  if(k)b.append(icon(k));if(text)b.append(text);b.onclick=run;return b;
 }
 const label=(title,run,cls='flat',k)=>btn(title,k,run,cls,title);
 const key='bfs.tracking.layout.209';
 let prefs={};
 try{const value=JSON.parse(localStorage.getItem(key));if(value&&typeof value==='object')prefs=value;}catch{}
 const save=()=>{try{localStorage.setItem(key,JSON.stringify(prefs));}catch{}};
 const ext=f=>f.type==='folder'?'資料夾':f.name.match(/\.[^.]+$/)?.[0].toLowerCase()||'無副檔名';
 const groups=['全部追蹤','追蹤中','已暫停','需要處理','未加標籤'];
 const match=(r,i)=>[true,r.enabled,!r.enabled,!!r.snapshot?.error,!r.tags.length][i];
 function install(c){
  const page=by('tracking-page'),panel=get('panel'),side=panel.querySelector('aside'),main=panel.querySelector('.everything-tracking-content');
  const cols=window.everythingResultColumns,grid=get('results'),table=grid.querySelector('table'),park=div(''),rules=get('rules'),tags=get('tags');
  park.hidden=true;page.append(park);page.classList.add('et209');panel.classList.add('et-ready');
  park.append(page.querySelector('h2'),...side.children,...main.children);
  main.className='et-main';side.className='et-side';
  let state,category=0,detail=null,pinned=false,tab=0,drawer=false;
  const kinds=new Map(),accept=(f,id)=>!kinds.get(id)||ext(f)===kinds.get(id);
  const invoke=id=>()=>get(id).click();
  const menu=(e,items)=>window.favoritesUI.showMenu(e,items);
  const item=id=>({label:get(id).textContent,disabled:get(id).disabled,run:invoke(id)});
  const search=el('input','');search.type='search';search.placeholder='搜尋追蹤名稱或標籤';search.setAttribute('aria-label',search.placeholder);
  const order=btn('排序追蹤','sort',()=>{prefs.order=!prefs.order;save();filterSide();},'ic s');
  const narrow=()=>page.clientWidth<930;
  const toggle=()=>{if(narrow())drawer=!drawer;else prefs.mini=!prefs.mini;save();fit();};
  const expand=btn('展開側欄','expand',toggle);
  const list=div(''),quick=div(''),scroll=div('scroll grow'),emptySide=el('p','sub','沒有符合的追蹤');
  function group(name,id,target){
   const b=btn(name,null,()=>{prefs[id]=!prefs[id];save();update();},'section flat');
   function update(){target.hidden=!!prefs[id];b.replaceChildren(icon(target.hidden?'next':'down'),name);b.setAttribute('aria-expanded',String(!target.hidden));}
   update();return b;
  }
  const ruleGroup=group('已儲存的搜尋','foldRules',list);
  scroll.append(quick,group('我的標籤','foldTags',tags),tags,ruleGroup,list);list.append(rules,emptySide);
  side.append(div('row gap',el('b','grow','追蹤搜尋'),order,btn('新增追蹤','plus',invoke('new'),'ic s'),btn('收合側欄','collapse',toggle,'ic s')),
   div('row field',icon('search'),search),scroll,label('追蹤與外觀設定',()=>window.settingsUI.openCategory('favorites'),'flat lineTop','settings'));
  function filterSide(){
   const text=search.value.trim().toLowerCase(),sorted=[...rules.children];
   if(prefs.order)sorted.sort((a,b)=>a.title.localeCompare(b.title,'zh-Hant'));
   order.classList.toggle('on',!!prefs.order);
   sorted.forEach((b,i)=>{b.style.order=i;b.hidden=!match(b.rule,category)||!b.title.toLowerCase().includes(text);});
   emptySide.hidden=sorted.some(b=>!b.hidden);
  }
  search.oninput=filterSide;
  tags.addEventListener('click',()=>{category=0;},true);
  function sidebar(){
   const {data,tag,query}=state;
   if(tag!==null)category=tag===''?4:0;else if(category===4)category=0;
   quick.replaceChildren(...groups.map((name,i)=>{
    const b=label(name,()=>{
     if(c.blocked())return;
     category=i;search.value='';c.selectTag(i===4?'':null,r=>match(r,i));
    },'side flat'+(category===i&&(tag===null||tag==='')?' on':''),['stack','play','clock','help','folder'][i]);
    b.append(el('small','',String(data.queries.filter(r=>match(r,i)).length)));return b;
   }));
   [...tags.children].forEach((b,i)=>{
    b.hidden=i<2;
    if(b.dataset.styled)return;
    b.dataset.styled='1';b.className='side flat'+(b.classList.contains('active')?' on':'');
    b.firstChild.className='cut';b.lastChild.replaceWith(el('small','',b.lastChild.textContent));
    const dot=el('span','dot');dot.style.background=['#7154c8','#148577','#cf8520','#3984cb','#c65b85'][i%5];b.prepend(dot);
   });
   const queries=c.filtered();
   [...rules.children].forEach((b,i)=>{
    const r=queries[i];if(!r)return;
    b.rule=r;b.className='side flat'+(query===r?' on':'');b.title=[r.name,...r.tags].join(' · ');
    const dot=el('span','dot');dot.style.background=r.snapshot?.error?'var(--o)':r.enabled?'var(--g)':'var(--m)';
    b.replaceChildren(dot,el('span','cut',r.name),el('small','',String(r.snapshot?.rows?.length??'—')));
    b.onclick=()=>{drawer=false;fit();};
   });filterSide();
  }
  const help=el('dialog','et-help'),helpClose=btn('關閉','x',()=>help.close());
  help.append(div('row',el('h2','grow','結果快捷鍵'),helpClose),...park.querySelectorAll('details'));page.append(help);
  const helpOpen=()=>{help.querySelectorAll('details').forEach(d=>d.open=true);help.showModal();};
  const title=el('strong','cut'),code=el('code','grow cut');code.tabIndex=0;
  const fold=btn('切換工具列','up',invoke('toggle-tools')),refresh=btn('立即更新 F5','sync',invoke('refresh')),edit=btn('編輯搜尋／標籤','edit',invoke('edit'));
  const more=btn('更多操作','more',e=>menu(e,[item('pause'),...['quick-settings','copy-query','columns','autosize','reset-widths'].map(item),
   {label:'複製啟動參數',disabled:!state.query,run:async()=>{try{await window.desktopAPI.copyLaunchItem('tracking',c.current().id);c.callbacks.showToast('已複製啟動參數');}catch(err){c.callbacks.showFailure('複製失敗',err);}}},
   {label:'結果快捷鍵',run:helpOpen},item('delete')]));
  const bar=div('bar',expand,el('h1','','Everything 追蹤'),icon('next'),title,div('push'),refresh,edit,more,label('新增追蹤',invoke('new'),'primary','plus'),fold);
  const command=div('row command',el('small','','搜尋條件'),code,btn('展開或收合完整搜尋式','down',()=>code.classList.toggle('cut')),btn('複製搜尋式','copy',invoke('copy-query')),get('pause'));
  command.lastChild.className='flat tight';
  const filter=get('filter');filter.placeholder='篩選目前結果中的檔名或路徑…';filter.setAttribute('aria-label',filter.placeholder);
  const clear=btn('清除篩選','x',invoke('filter-clear'),'ic s');
  function setKind(value){
   if(c.blocked())return;kinds.set(c.current().id,value);c.restoreSelection();grid.scrollTop=0;c.render();
  }
  const kind=label('篩選',e=>menu(e,['',...new Set(state.query.snapshot?.rows?.map(ext)||[])].map(value=>({label:value||'所有類型',run:()=>setKind(value)}))),'','filter');
  const sort=label('排序',e=>menu(e,c.shownColumns().map(k=>({label:cols.COLUMNS[k].label+(state.sort.key===k?' ↕':''),run:()=>c.changeSort(k)}))),'tight','sort');
  const interval=get('interval');interval.className='wide';interval.setAttribute('aria-label','定時更新');
  for(const opt of interval.options)opt.textContent='定時更新 · '+opt.textContent;
  const filters=div('row line filters',div('field row',icon('search'),filter,clear,btn('只篩選目前已載入的最多 500 項，Ctrl+F','help',()=>c.callbacks.showToast('多個關鍵字以空格分隔，只篩選目前已載入的結果。'),'ic s')),kind,sort,label('欄位',invoke('columns'),'','grid'),interval);
  const strip=div('row strip'),status=get('status'),badge=el('span','badge'),count=el('span',''),unit=get('size-unit');
  unit.setAttribute('aria-label','大小單位');status.className='cut grow';
  const intervalMenu=label('定時更新',e=>menu(e,[...interval.options].map(o=>({label:o.textContent,run:()=>{interval.value=o.value;interval.dispatchEvent(new Event('change'));}}))),'flat','clock');
  const foot=div('row foot',badge,count,status,intervalMenu,unit,btn('結果快捷鍵','help',helpOpen,'ic s'));
  const notice=div('notice orange'),empty=div('empty');
  grid.className='grid';grid.append(empty);
  main.append(div('top',bar,command),filters,div('col work',strip,notice,grid,foot));
  const op=el('col','');op.style.width='86px';table.querySelector('colgroup').append(op);
  table.querySelector('.tracking-copy-col').style.width='58px';
  get('copy-header').textContent='複製';get('copy-header').parentElement.append(el('th','','操作'));
  const detailBox=el('article','');detailBox.hidden=true;panel.append(detailBox);
  function fit(){
   const hide=narrow()?!drawer:!!prefs.mini;
   side.hidden=hide;expand.hidden=!hide;side.classList.toggle('over',narrow());
   panel.classList.toggle('closed',hide||narrow());
   const width=Math.min(640,Math.max(320,Number(prefs.width)||380));
   detailBox.style.width=width+'px';detailBox.classList.toggle('over',panel.clientWidth-(hide?0:side.offsetWidth)-width<675);
  }
  new ResizeObserver(()=>requestAnimationFrame(()=>window.everythingLayout.apply())).observe(grid);
  new ResizeObserver(()=>requestAnimationFrame(fit)).observe(panel);new ResizeObserver(()=>requestAnimationFrame(fit)).observe(side);
  function selection(){
   const {rows,selected,locked,query}=state,n=selected.size,all=el('input','');
   all.type='checkbox';all.checked=n>0&&n===rows.length;all.indeterminate=n>0&&!all.checked;all.disabled=locked||!rows.length;
   all.onchange=()=>c.selectResults(all.checked?'all':'none');
   strip.replaceChildren(el('label','',all,n?'已選 '+n+' 項':'全選篩選結果'));
   const suffix=kinds.get(query?.id);
   if(suffix)strip.append(label(suffix,()=>setKind(''),'link','x'));
   strip.append(div('push'));
   if(n){
    strip.append(label(n===1?'開啟':'批次開啟',()=>c.action(n===1?'open':'bulk-open'),'','play'),label('定位',()=>c.action(n===1?'show':'bulk-locations'),'wide','folder'),
     label('複製路徑',invoke('copy'),'tight','copy'),label('加入收藏',invoke('favorite'),'wide','star'),label('更多',e=>c.rowMenu(e,[...selected][0]),'','more'),btn('取消選取 Esc','x',invoke('select-none')));
   }else{
    const d=[0,1,2].includes(prefs.d)?prefs.d:1;
    page.style.setProperty('--rh',[36,44,60][d]+'px');page.style.setProperty('--fn',d===2?'14px':'13px');page.style.setProperty('--fs',d?'13px':'12px');
    strip.append(div('seg',...['精簡','標準','詳細'].map((v,i)=>label(v,()=>{prefs.d=i;save();selection();},i===d?'on':'flat'))));
   }
  }
  panel.addEventListener('keydown',e=>{
   if(e.key==='Escape'&&drawer&&!e.defaultPrevented){drawer=false;fit();expand.focus();e.stopImmediatePropagation();}
  },true);
  function close(){
   if(!detail)return false;
   detail=null;pinned=false;detailBox.hidden=true;detailBox.replaceChildren();
   grid.querySelector('.current')?.classList.remove('current');grid.focus();return true;
  }
  function inspect(file){
   if(c.blocked())return;
   detail={id:c.current().id,path:file.path};tab=0;pinned=false;paintDetail();
  }
  const grab=div('grab');grab.tabIndex=0;grab.setAttribute('role','separator');grab.setAttribute('aria-orientation','vertical');grab.setAttribute('aria-label','調整總覽寬度');
  function resize(w){prefs.width=Math.max(320,Math.min(w,640));fit();grab.setAttribute('aria-valuenow',prefs.width);}
  grab.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();resize(detailBox.offsetWidth+(e.key==='ArrowLeft'?12:-12));save();}};
  grab.onpointerdown=e=>{grab.setPointerCapture(e.pointerId);const x=e.clientX,w=detailBox.offsetWidth;grab.onpointermove=ev=>resize(w+x-ev.clientX);};
  grab.onlostpointercapture=()=>{grab.onpointermove=null;save();};
  function paintDetail(follow=false){
   if(!detail)return;
   const {query:q,selected,rows}=state;
   if(!q||detail.id!==q.id)return close();
   const files=q.snapshot?.rows||[],multi=!pinned&&selected.size>1;
   if(follow&&!pinned&&selected.size===1)detail.path=files[[...selected][0]]?.path;
   const entry=rows.find(r=>r.item.path===detail.path);
   if(!entry)return close();
   const {item:f,index}=entry;
   grid.querySelector('.current')?.classList.remove('current');
   grid.querySelector('tr[data-index="'+index+'"]')?.classList.add('current');
   detailBox.hidden=false;fit();
   const chosen=[...selected].map(i=>files[i]).filter(Boolean);
   const kv=pairs=>div('kv',...pairs.flatMap(([k,v])=>[el('span','',k),el('span','',String(v??'—'))]));
   const fields=keys=>kv(keys.map(k=>[cols.COLUMNS[k].label,cols.display(f,k,{sizeUnit:c.sizeUnit()})]));
   const body=div('scroll pad'),tabs=div('row line tabs',...['總覽','詳細資料','追蹤來源','收藏'].map((t,i)=>label(t,()=>{tab=i;paintDetail();detailBox.querySelector('.tabs .on')?.focus();},tab===i?'on':'')));
   tabs.hidden=multi;
   const actions=e=>c.rowMenu(e,multi?[...selected][0]:index);
   detailBox.replaceChildren(grab,div('title row line',el('b','grow','檔案總覽'),btn(pinned?'解除固定':'固定詳情','pin',()=>{pinned=!pinned;paintDetail();},'ic s'+(pinned?' on':'')),btn('關閉詳情 Esc','x',close,'ic s')),
    div('row pad',el('h2','grow',multi?'已選取 '+selected.size+' 項':f.name),btn('更多操作','more',actions,'ic s')),tabs,body);
   if(multi)body.append(kv([['選取數量',selected.size],['總大小',chosen.reduce((s,v)=>s+(Number(v.size)||0),0).toLocaleString()+' bytes'],['所在資料夾',new Set(chosen.map(window.everythingTrackingView.location)).size]]),label('所選項目操作',actions,'flat','more'));
   else if(tab===0)body.append(kv([['檔案名稱',f.name],['完整路徑',f.path]]),fields(['size','modified','type']),label('複製路徑',()=>c.action('copy',[index]),'link','copy'));
   else if(tab===1)body.append(fields(Object.keys(cols.COLUMNS).filter(k=>!['name','location','size','modified'].includes(k))));
   else if(tab===2)body.append(kv([['搜尋',q.name],['實際搜尋式',code.textContent],['標籤',q.tags.join('、')||'未加標籤'],['最後更新',new Date(q.snapshot.checkedAt).toLocaleString('zh-Hant')]]));
   else{
    body.append('正在讀取收藏…');
    window.favoritesAPI.list().then(({items})=>{
     if(!body.isConnected)return;
     const found=items.find(v=>v.path?.toLowerCase()===f.path.toLowerCase());
     body.replaceChildren(el('p','',found?'已保留為一般收藏':'尚未加入收藏'),found?label('移除收藏',async()=>{
      if(c.blocked()||!window.confirm('從我的收藏移除「'+f.name+'」？實際檔案會保留。'))return;
      try{await window.favoritesAPI.remove([found.id],{trashFiles:false});c.callbacks.showToast('已移除收藏，實際檔案已保留');paintDetail();}
      catch(error){c.callbacks.showFailure('移除收藏失敗',error);}
     },'','star'):label('加入收藏',()=>c.action('favorite',[index]),'','star'));
    }).catch(()=>body.replaceChildren('無法讀取收藏，請稍後再試。'));
   }
  }
  function decorate(row,f,index){
   const copy=row.querySelector('.everything-tracking-copy button');
   if(copy){copy.className='ic s';copy.replaceChildren(icon('copy'));}
   const text=row.querySelector('.everything-tracking-file-text');
   if(text&&f.name.length>20){
    const end=f.name.slice(-11);text.replaceChildren(el('span','cut',f.name.slice(0,-11)),el('span','tail',end));
   }
   row.append(el('td','',div('row quick',btn('檔案總覽','view',()=>inspect(f),'ic s'),btn('更多操作','more',e=>c.rowMenu(e,index),'ic s'))));
  }
  function sync(next){
   const follow=state?.selection!==[...next.selected].join(',');
   state=next;state.selection=[...next.selected].join(',');
   const {query:q,ready,rows,locked,selected,expanded,sort:orderBy,data}=state,s=q?.snapshot;
   sidebar();fit();selection();command.hidden=!expanded;interval.hidden=!expanded;
   fold.replaceChildren(icon(expanded?'up':'down'));fold.setAttribute('aria-expanded',String(expanded));
   title.textContent=title.title=q?.name||'';
   try{code.textContent=window.everythingQuery.searchExpression(q);}catch{code.textContent=q?.text||'建立搜尋條件以追蹤檔案與資料夾';}
   code.title=code.textContent;clear.hidden=!filter.value;
   refresh.disabled=get('refresh').disabled;edit.disabled=get('edit').disabled;
   kind.disabled=sort.disabled=locked||!q;intervalMenu.disabled=locked;
   kind.classList.toggle('on',!!kinds.get(q?.id));
   sort.replaceChildren(icon('sort'),cols.COLUMNS[orderBy.key].label+(orderBy.direction==='asc'?' ↑':' ↓'));
   intervalMenu.replaceChildren(icon('clock'),interval.selectedOptions[0]?.textContent.split(' · ').pop()||'定時更新');
   badge.className='badge '+(!ready||s?.error?'orange':locked||!q?.enabled?'muted':'green');
   badge.textContent=!ready?'尚未設定':!q?'尚無追蹤':locked?'處理中':!q.enabled?'已暫停':s?.error?'更新失敗':!data.refreshSeconds?'手動更新':selected.size?'選取中 · 暫停':'追蹤中';
   count.textContent='顯示 '+rows.length+'／'+(s?.rows?.length||0)+' 項';
   const unsupported=s?.rows?.length&&c.shownColumns().some(k=>cols.COLUMNS[k].date&&k!=='modified'&&s.rows.every(f=>f[k+'Ms']==null));
   notice.hidden=!(s?.error||s?.truncated||s?.skipped||s?.pruned||unsupported||(!ready&&q));
   notice.replaceChildren(status.textContent+(unsupported?' · 部分日期中繼資料未提供，顯示為 —':''),!ready?label('前往設定',()=>window.settingsUI.openCategory('system'),'link'):s?.truncated?label('修改條件',invoke('edit'),'link'):label('重新整理',invoke('refresh'),'link'));
   table.hidden=!rows.length;empty.hidden=!table.hidden;empty.replaceChildren();
   if(table.hidden){
    const filtered=!!(filter.value||kinds.get(q?.id));
    if(locked)empty.append(...Array.from({length:6},()=>div('skeleton')));
    else empty.append(icon('search'),el('h2','',!ready?'尚未設定 Everything':!q?'尚無追蹤搜尋':filtered?'沒有符合篩選的項目':s?.error?'無法連線至 Everything':'目前沒有搜尋結果'),
     el('p','sub',status.textContent),!ready?label('前往設定',()=>window.settingsUI.openCategory('system'),'primary'):!q?label('新增追蹤',invoke('new'),'primary'):filtered?label('清除篩選',()=>{kinds.delete(q.id);if(filter.value)invoke('filter-clear')();else{c.restoreSelection();c.render();}},'primary'):q.enabled?label('立即更新',invoke('refresh'),'primary'):label('恢復追蹤',invoke('pause'),'primary'));
   }
   paintDetail(follow);
  }
  get('copy-header').replaceChildren(label('複製',invoke('columns'),'flat'));
  new MutationObserver(()=>{status.title=status.textContent;}).observe(status,{childList:true,characterData:true,subtree:true});
  const dialog=get('dialog'),form=by('everything-rule-form'),basic=form.querySelector('.everything-editor-conditions'),preview=form.querySelector('.everything-editor-preview'),workbench=basic.querySelector('.everything-workbench');
  dialog.classList.add('et-editor');
  const heading=form.querySelector('header'),footer=heading.querySelector('.modal-buttons'),tabs=div('et-tabs'),quickPanel=div('et-quick',workbench);
  const [paths,dates]=workbench.querySelectorAll('.everything-condition-group');
  paths.before(dates);
  const expression=by('everything-rule-expression').parentElement;
  const commandField=by('everything-rule-text').parentElement;
  by('everything-rule-tags').parentElement.before(commandField);
  const custom=workbench.querySelector('.everything-custom-types .field');
  if(custom)commandField.before(custom);
  const input=by('everything-rule-text');
  input.rows=1;commandField.querySelector('span').textContent='搜尋條件（必填）';
  basic.querySelector('.field span').textContent='名稱（必填）';
  const shortcuts=div('et-presets',...['dm:today','ext:sql;zip','size:>20mb','regex:^AWS.*zip$'].map(t=>label(t,()=>{
   const old=input.value.trim();
   if(old&&by('everything-rule-mode').value==='simple'){input.focus();return c.callbacks.showToast('請先切換至 Everything 語法');}
   const next=old?'<'+old+'> '+t:t;
   if(next.length>4096)return c.callbacks.showToast('搜尋條件超過 4096 字');
   by('everything-rule-mode').value='syntax';input.value=next;input.dispatchEvent(new Event('input'));
  },'btn btn-ghost')),by('everything-rule-clear'));
  commandField.after(shortcuts);
  const copy=by('everything-rule-copy');copy.replaceChildren(icon('copy'));copy.title='複製搜尋式';copy.setAttribute('aria-label',copy.title);
  const exprHeading=div('et-presets',el('b','','實際搜尋式'),copy);
  expression.querySelector('span').replaceWith(exprHeading);
  const panes=[basic,quickPanel,preview];
  function switchTab(i,run=false){
   panes.forEach((p,j)=>{p.hidden=j!==i;tabs.children[j].setAttribute('aria-pressed',String(i===j));});
   workbench.open=true;if(i===2&&run)by('everything-rule-preview').click();
  }
  tabs.append(...['基本資料','快速條件','搜尋預覽'].map((t,i)=>label(t,()=>switchTab(i,true),'btn btn-ghost')));
  footer.prepend(el('small','','Ctrl+Enter 儲存'));by('everything-rule-save').before(by('everything-rule-duplicate'));
  heading.append(btn('關閉','x',()=>by('everything-rule-cancel').click(),'btn btn-ghost'));
  form.querySelector('.everything-editor-grid').append(quickPanel);
  heading.after(tabs);form.append(expression,by('everything-rule-error'),footer);
  dialog.addEventListener('close',()=>{prefs.editor=[dialog.offsetWidth||parseFloat(dialog.style.width),dialog.offsetHeight||parseFloat(dialog.style.height)];if(prefs.editor.every(Number.isFinite))save();});
  if(Array.isArray(prefs.editor)&&prefs.editor.every(Number.isFinite)){
   dialog.style.width=Math.max(420,prefs.editor[0])+'px';dialog.style.height=Math.max(420,prefs.editor[1])+'px';
  }
  form.addEventListener('invalid',e=>switchTab(Math.max(0,panes.findIndex(p=>p.contains(e.target)))),true);
  form.addEventListener('keydown',e=>{if(e.ctrlKey&&e.key==='Enter'&&!e.isComposing){e.preventDefault();by('everything-rule-save').click();}});
  return {accept,decorate,sync,close,editor:q=>{switchTab(0);by('everything-rule-title').textContent=q?'編輯追蹤搜尋':'新增追蹤搜尋';}};
 }
 window.trackingLayout209=Object.freeze({install,ext,match});
})();
