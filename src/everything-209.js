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
 try{const value=JSON.parse(localStorage.getItem(key));if(value&&typeof value==='object'&&!Array.isArray(value))prefs=value;}catch{}
 const save=()=>{try{localStorage.setItem(key,JSON.stringify(prefs));}catch{}};
 const ext=f=>f.type==='folder'?'資料夾':f.name.match(/\.[^.]+$/)?.[0].toLowerCase()||'無副檔名';
 const groups=['全部追蹤','追蹤中','已暫停','需要處理','未加標籤'];
 const match=(r,i)=>[true,r.enabled,!r.enabled,!!r.snapshot?.error,!r.tags.length][i];
const fields=['檔名','副檔名','修改日期','大小','位置','類型','屬性','Regex','自訂條件'],ops=[['包含','不包含','開頭','結尾','完全相同'],['其中之一','排除'],['最近','今天','昨天','指定區間'],['大於','小於','介於','等於'],['包含','排除','直接子項目'],['檔案','資料夾'],['隱藏','唯讀','封存'],['符合'],['原始語法']]
const leaf=(k=0,v='',op=0)=>({k,v,op}),group=(children=[],op=0)=>({children,op})
function encodeNode(n){
 if(n.children){let values=n.children.map(encodeNode).filter(Boolean);if(!values.length)return '';let str=values.join(n.op===1?' | ':' ');return (n.op===2?'!':'')+'<'+str+'>'}
 let {k,op:o}=n,v=n.v.trim(),u=n.unit||'MB',h=n.h||''
 if(k===5)return o?'folder:':'file:'
 if(k===6)return 'attrib:'+['H','R','A'][o]
 if(k===2&&[1,2].includes(o))return o===1?'dm:today':'dm:yesterday'
 if(!v)return ''
 if(k===0)return ['nopath:','!nopath:','startwith:','endwith:','exact:'][o]+'"'+v+'"'
 if(k===1)return (o?'!':'')+'ext:'+v.replace(/\./g,'').split(/[; ,，]+/).join(';')
 if(k===2)return 'dm:'+(o===3?v+'..'+h:'last'+v+'days')
 if(k===3)return 'size:'+['>','<','',''][o]+v+u.toLowerCase()+(o===2?'..'+h+u.toLowerCase():'')
 if(k===4)return ['','!','parent:'][o]+'"'+v.replace(/[\\\/]+$/,'')+'\\"'
 if(k===7)return 'regex:"'+v+'"'
 return v
}
function validateTree(n){
 if(n.children){if(!n.children.length)throw Error('請新增條件或移除空白群組');n.children.forEach(validateTree);return}
 if(n.k===1&&!/^[\p{L}\p{N}_.;,， -]+$/u.test(n.v))throw Error('副檔名格式無效');
 if(!encodeNode(n))throw Error('請填寫所有條件')
 if(n.k===2&&n.op===0&&!/^[1-9]\d*$/.test(n.v))throw Error('請輸入有效天數')
 if(n.k===2&&n.op===3&&(!n.h||n.h<n.v))throw Error('請檢查開始及結束日期')
 if(n.k===3&&(!(Number(n.v)>=0)||n.op===2&&(!n.h||+n.h<+n.v)))throw Error('請檢查大小範圍')
 if([0,4,7].includes(n.k)&&n.v.includes('"'))throw Error('請使用自訂條件輸入帶引號的語法');
 if(n.k===4&&!/^(?:[a-z]:\\|\\\\)/i.test(n.v))throw Error('請輸入完整 Windows 路徑')
}
 function install(c){
  const page=by('tracking-page'),panel=get('panel'),side=panel.querySelector('aside'),main=panel.querySelector('.everything-tracking-content');
  const cols=window.everythingResultColumns,grid=get('results'),table=grid.querySelector('table'),park=div(''),rules=get('rules'),tags=get('tags');
  park.hidden=true;page.append(park);page.classList.add('et209');panel.classList.add('et-ready');
  park.append(page.querySelector('h2'),...side.children,...main.children);
  main.className='et-main';side.className='et-side';
  let state,category=0,detail=null,pinned=false,tab=0,drawer=false;
  const kinds=new Map(),accept=(f,id)=>!kinds.get(id)?.length||kinds.get(id).includes(ext(f));
  const invoke=id=>()=>get(id).click();
  const menu=(e,items)=>window.favoritesUI.showMenu(e,items);
  const item=id=>({label:get(id).textContent,disabled:get(id).disabled,run:invoke(id)});
  const search=el('input','');search.type='search';search.placeholder='搜尋追蹤名稱或標籤';search.setAttribute('aria-label',search.placeholder);
  const order=btn('排序追蹤','sort',()=>{prefs.order=!prefs.order;save();filterSide();},'ic s');
  const narrow=()=>page.clientWidth<930;
  const toggle=()=>{if(narrow())drawer=!drawer;else prefs.mini=!prefs.mini;save();fit();};
  const expand=btn('展開側欄','expand',toggle);
  const list=div(''),quick=div(''),scroll=div('scroll grow'),emptySide=el('p','sub','沒有符合的追蹤');
  function sideGroup(name,id,target){
   const b=btn(name,null,()=>{prefs[id]=!prefs[id];save();update();},'section flat');
   function update(){target.hidden=!!prefs[id];b.replaceChildren(icon(target.hidden?'next':'down'),name);b.setAttribute('aria-expanded',String(!target.hidden));}
   update();return b;
  }
  const ruleGroup=sideGroup('已儲存的搜尋','foldRules',list);
  scroll.append(quick,sideGroup('我的標籤','foldTags',tags),tags,ruleGroup,list);list.append(rules,emptySide);
  side.append(div('row gap sc-head',el('b','grow','追蹤搜尋'),order,btn('新增追蹤','plus',invoke('new'),'ic s'),btn('收合側欄','collapse',toggle,'ic s')),
   div('row field',icon('search'),search),scroll,div('studio-side-foot',label('追蹤與外觀設定',()=>window.settingsUI.openCategory('favorites'),'flat','settings')));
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
    b.replaceChildren(dot,el('span','cut',r.name),el('small','',String(r.snapshot?.error&&!r.snapshot.checkedAt?'—':r.snapshot?.rows?.length??'—')));
    b.onclick=()=>{drawer=false;fit();};
   });filterSide();
  }
  const help=el('dialog','et-help'),helpClose=btn('關閉','x',()=>help.close());
  help.append(div('row',el('h2','grow','結果快捷鍵'),helpClose),...park.querySelectorAll('details'));page.append(help);
  const helpOpen=()=>{help.querySelectorAll('details').forEach(d=>d.open=true);help.showModal();};
  const title=el('strong','cut'),code=el('code','grow cut');code.tabIndex=0;
  const fold=btn('切換工具列','up',invoke('toggle-tools')),refresh=btn('立即更新 F5','sync',invoke('refresh')),edit=btn('編輯搜尋／標籤','edit',invoke('edit'));
  const more=btn('更多操作','more',e=>menu(e,[item('refresh'),item('edit'),item('pause'),...['quick-settings','copy-query','columns','autosize','reset-widths'].map(item),
   {label:'複製啟動參數',disabled:!state.query,run:async()=>{try{await window.desktopAPI.copyLaunchItem('tracking',c.current().id);c.callbacks.showToast('已複製啟動參數');}catch(err){c.callbacks.showFailure('複製失敗',err);}}},
   {label:'結果快捷鍵',run:helpOpen},item('delete')]));
  let currentPage=1,scope,limit=[50,100,200,500].includes(prefs.limit)?prefs.limit:100;
  const resetPage=()=>{currentPage=1;grid.scrollTop=0;};
  function slice(rows){
   if(scope!==c.current()?.id){scope=c.current()?.id;resetPage();}
   currentPage=Math.min(currentPage,Math.max(1,Math.ceil(rows.length/limit)));
   return rows.slice((currentPage-1)*limit,currentPage*limit);
  }
  function turn(n){
   if(c.blocked())return;
   currentPage=Math.max(1,Math.trunc(n)||1);grid.scrollTop=0;c.render();
  }
  function reveal(index,rows){
   const n=1+Math.floor(rows.findIndex(r=>r.index===index)/limit);
   if(n>0&&n!==currentPage)turn(n);
  }
  function pager(){
   const pages=Math.ceil(state.rows.length/limit)||1;
   const size=el('select',''),jump=el('input',''),prev=btn('上一頁','next',()=>turn(currentPage-1),'ic s prev'),next=btn('下一頁','next',()=>turn(currentPage+1),'ic s');
   size.setAttribute('aria-label','每頁筆數');jump.setAttribute('aria-label','跳至頁碼');
   for(const n of [50,100,200,500])size.add(new Option(n+' 項',n,false,n===limit));
   size.onchange=()=>{prefs.limit=limit=+size.value;save();turn(1);};
   jump.type='number';jump.min=1;jump.max=pages;jump.value=currentPage;
   jump.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();turn(+jump.value);}};
   jump.onchange=()=>turn(+jump.value);
   jump.disabled=size.disabled=state.locked;
   prev.disabled=state.locked||currentPage===1;next.disabled=state.locked||currentPage===pages;
   pagination.replaceChildren(size,prev,jump,'／'+pages,next);
  }
  function context(e,items){
   const groups=[['複製',/^複製(?!搜尋|完整路徑)/],['傳送至',/^(釘選|帶入)/],
    ['批次操作',/^批次/],['選取',/^(全選|反向|取消|選取第|選取上一批|還原原本選取)/],['追蹤搜尋',/^(編輯搜尋|複製搜尋)/]];
   menu(e,window.favoritesUI.groupActions(items,groups));
  }
  function types(){
   if(c.blocked()||!state.query)return;
   const totals=new Map(),picked=new Set(kinds.get(state.query.id)||[]);
   for(const f of state.query.snapshot?.rows||[]){const k=ext(f);totals.set(k,(totals.get(k)||0)+1);}
   for(const k of picked)if(!totals.has(k))totals.set(k,0);
   const box=el('dialog','et-help et-types'),find=el('input',''),list=div('et-suffix'),order=el('select',''),actions=div('row');
   order.add(new Option('數量排序','count'));order.add(new Option('名稱排序','name'));
   order.setAttribute('aria-label','類型排序');find.placeholder='搜尋副檔名…';find.className='grow';
   const close=()=>box.close(),apply=label('套用',()=>{close();setKind([...picked]);},'primary');
   const update=()=>{apply.textContent='套用（'+picked.size+'）';};
   function draw(){
    update();list.replaceChildren();
    const values=[...totals].filter(([k])=>k.includes(find.value.trim().toLowerCase())).sort((a,b)=>(order.value==='count'?b[1]-a[1]:0)||a[0].localeCompare(b[0]));
    for(const [k,n] of values){
     const cb=el('input','');cb.type='checkbox';cb.checked=picked.has(k);
     cb.onchange=()=>{if(cb.checked)picked.add(k);else picked.delete(k);update();};
     list.append(el('label','row',cb,el('span','grow',k),el('small','',String(n))));
    }
    if(!values.length)list.append('找不到符合的類型');
   }
   for(const [t,re] of [['文件',/^\.(txt|docx?|xlsx?|csv|html?|md|pdf)$/],['圖片',/^\.(png|jpe?g|webp|gif|bmp)$/],['壓縮檔',/^\.(zip|rar|7z|tar|gz)$/],['資料夾',/^資料夾$/]]){
    actions.append(label(t,()=>{for(const k of totals.keys())if(re.test(k))picked.add(k);draw();},'flat'));
   }
   order.onchange=find.oninput=draw;
   box.append(div('row',el('h2','grow','篩選結果'),btn('關閉','x',close)),div('row',find,order),actions,list,div('row',label('全部清除',()=>{picked.clear();draw();},'link'),div('push'),label('取消',close),apply));
   page.append(box);box.onclose=()=>box.remove();draw();box.showModal();find.focus();
  }
  const pauseButton=get('pause'),copyButton=btn('複製搜尋式','copy',invoke('copy-query'),'ic s');
  const metadata=div('row et-meta'),total=el('small','et-total'),pagination=div('row et-pages');
  const summary=label('搜尋條件',()=>{command.hidden=!command.hidden;summary.setAttribute('aria-expanded',String(!command.hidden));summary.firstChild.replaceWith(icon(command.hidden?'down':'up'));},'et-summary','down');
  const bar=div('bar',expand,el('h1','','Everything 追蹤'),icon('next'),title,total,div('push'),div('row bfs-aux',refresh,edit,more),summary,label('新增追蹤',invoke('new'),'primary','plus'),fold);
  const command=div('command',div('row',el('b','grow','完整搜尋式'),btn('複製搜尋式','copy',invoke('copy-query')),pauseButton,label('編輯',invoke('edit'),'link','edit')),code,metadata);
  command.hidden=true;summary.setAttribute('aria-expanded','false');code.className='';pauseButton.className='flat tight';

  const filter=get('filter');filter.placeholder='跨頁篩選檔名或路徑…';filter.setAttribute('aria-label',filter.placeholder);
  const clear=btn('清除篩選','x',invoke('filter-clear'),'ic s');
  function setKind(value){
   if(c.blocked())return;kinds.set(c.current().id,value||[]);resetPage();c.restoreSelection();grid.scrollTop=0;c.render();
  }
  const kind=label('篩選',types,'','filter');
  const sort=label('排序',e=>menu(e,c.shownColumns().map(k=>({label:cols.COLUMNS[k].label+(state.sort.key===k?' ↕':''),run:()=>c.changeSort(k)}))),'tight','sort');
  const interval=get('interval');interval.className='wide';interval.setAttribute('aria-label','定時更新');
  for(const opt of interval.options)opt.textContent='定時更新 · '+opt.textContent;
  const filters=div('row line filters',div('field row',icon('search'),filter,clear,btn('跨頁篩選說明 Ctrl+F','down',()=>c.callbacks.showToast('以空格分隔關鍵字，篩選所有已載入分頁。'),'ic s')),kind,sort,interval);
  const strip=div('row strip'),status=get('status'),badge=el('span','badge'),count=el('span',''),unit=get('size-unit');
  unit.setAttribute('aria-label','大小單位');status.className='cut grow';
  const pauseLink=label('暫停追蹤',invoke('pause'),'flat tight');
  const foot=div('row foot',badge,copyButton,pauseLink,count,status,unit,btn('結果快捷鍵','help',helpOpen,'ic s'));
  foot.append(pagination);
  const notice=div('notice orange'),empty=div('empty');
  grid.className='grid';grid.append(empty);
  main.append(div('top',bar),filters,command,div('col work',strip,notice,grid,foot));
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
   const visible=slice(rows),checked=visible.filter(r=>selected.has(r.index)).length;
   all.type='checkbox';all.checked=checked>0&&checked===visible.length;all.indeterminate=checked>0&&!all.checked;all.disabled=locked||!rows.length;
   all.onchange=()=>c.selectPage(visible,all.checked);
   strip.replaceChildren(el('label','',all,n?'已選 '+n+' 項':'選取本頁'));
   if(state.batches?.length){
    const first=state.batches[0],choose=label(first.label,first.run,'link');
    choose.disabled=locked;strip.append(choose);
   }
   if(all.checked&&n<rows.length)strip.append(label('全選符合的 '+rows.length+' 項',()=>c.selectResults('all'),'link'));
   const suffix=kinds.get(query?.id)||[];
   for(const v of suffix)strip.append(label(v,()=>setKind(suffix.filter(k=>k!==v)),'link','x'));
   if(suffix.length>1)strip.append(label('全部清除',()=>setKind([]),'link'));
   strip.append(div('push'));
   if(n){
    strip.append(label(n===1?'開啟':'批次開啟',()=>c.action(n===1?'open':'bulk-open'),'','play'),label('定位',()=>c.action(n===1?'show':'bulk-locations'),'wide','folder'),
     label('複製路徑',invoke('copy'),'tight','copy'),label('加入收藏',invoke('favorite'),'wide','star'),label('更多',e=>c.rowMenu(e,[...selected][0]),'','more'),btn('取消選取 Esc','x',invoke('select-none')));
   }else{
    const d=[0,1,2].includes(prefs.d)?prefs.d:1;
    page.style.setProperty('--rh',[36,44,60][d]+'px');page.style.setProperty('--fn',d===2?'14px':'13px');page.style.setProperty('--fs',d?'13px':'12px');
    const seg=div('w-seg',...['精簡','標準','詳細'].map((v,i)=>{
     const b=label(v,()=>{prefs.d=i;save();selection();strip.querySelector('.w-active')?.focus();},'w-btn'+(i===d?' w-active':''));
     b.setAttribute('aria-pressed',String(i===d));return b;
    }));
    strip.append(seg,label('欄位設定 · '+c.shownColumns().length+' 欄 ▾',invoke('columns'),'w-btn et-columns','grid'));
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
   sidebar();fit();selection();pager();filters.hidden=!expanded;
   if(!q)command.hidden=true;
   summary.disabled=!q;summary.setAttribute('aria-expanded',String(!command.hidden));
   total.textContent=rows.length.toLocaleString()+' 項';
   copyButton.disabled=locked||!q;pauseLink.disabled=pauseButton.disabled;
   pauseLink.textContent=q?.enabled?'暫停追蹤':'恢復追蹤';
   fold.replaceChildren(icon(expanded?'up':'down'));fold.setAttribute('aria-expanded',String(expanded));
   title.textContent=title.title=q?.name||'';
   try{code.textContent=window.everythingQuery.searchExpression(q);}catch{code.textContent=q?.text||'建立搜尋條件以追蹤檔案與資料夾';}
   code.title=code.textContent;
   const tokens=[q?.mode==='simple'?'檔名模式':'Everything 語法',q?.type==='folder'?'資料夾':q?.type==='file'?'檔案':'',...(code.textContent.match(/(?:dm|ext|size|attrib):[^\s]+/ig)||[]),...q?.tags||[]];
   metadata.replaceChildren(...tokens.filter(Boolean).map(t=>el('span','badge',t)));
   clear.hidden=!filter.value;
   refresh.disabled=get('refresh').disabled;edit.disabled=get('edit').disabled;
   kind.disabled=sort.disabled=locked||!q;
   kind.classList.toggle('on',!!kinds.get(q?.id)?.length);
   sort.replaceChildren(cols.COLUMNS[orderBy.key].label+(orderBy.direction==='asc'?' ↑':' ↓'));
   badge.className='badge '+(!ready||s?.error?'orange':locked||!q?.enabled?'muted':'green');
   badge.textContent=!ready?'尚未設定':!q?'尚無追蹤':locked?'處理中':!q.enabled?'已暫停':s?.error?'更新失敗':!data.refreshSeconds?'手動更新':selected.size?'選取中 · 暫停':'追蹤中';
   count.textContent='顯示 '+(rows.length?((currentPage-1)*limit+1)+'–'+Math.min(rows.length,currentPage*limit):0)+'／'+rows.length+' 項';
   const unsupported=s?.rows?.length&&c.shownColumns().some(k=>cols.COLUMNS[k].date&&k!=='modified'&&s.rows.every(f=>f[k+'Ms']==null));
   const problem=!locked&&ready&&q?.enabled&&s?.error;
   const issueTitle=problem&&(/逾時/.test(problem)?'搜尋時間過長':/找不到 Everything/.test(problem)?'找不到 Everything':/IPC/.test(problem)?'Everything 連線失敗':/取消/.test(problem)?'已取消查詢':'搜尋未完成');
   const message=status.textContent;
   const retryActions=()=>[label('重新搜尋',invoke('refresh'),'primary'),label('編輯條件',invoke('edit'),'link'),label('查看診斷',e=>{
    const note=el('p','sub',problem+' · '+(s.checkedAt?'上次更新 '+new Date(s.checkedAt).toLocaleString():'尚無成功紀錄'));
    e.currentTarget.replaceWith(note);
   },'link')];
   notice.hidden=locked||!!(problem&&!rows.length)||!(problem||s?.truncated||s?.skipped||s?.pruned||unsupported||(!ready&&q));
   notice.replaceChildren(status.textContent+(unsupported?' · 部分日期中繼資料未提供，顯示為 —':''),!ready?label('前往設定',()=>window.settingsUI.openCategory('system'),'link'):s?.truncated?label('修改條件',invoke('edit'),'link'):label('重新整理',invoke('refresh'),'link'));
   if(problem){
    status.textContent=s.checkedAt?'保留上次結果 · '+new Date(s.checkedAt).toLocaleString():'尚無成功紀錄';
    if(rows.length)notice.replaceChildren(issueTitle+' · '+status.textContent,...retryActions());
    else{count.textContent='尚未取得結果';document.querySelector('#tracking-page .et-total')?.replaceChildren('—');}
   }
   if(q?.querying){
    notice.hidden=false;
    notice.replaceChildren('正在更新搜尋結果…',label('取消查詢',()=>window.everythingAPI.cancelTracking(q.id),'link'));
   }
   table.hidden=!rows.length;empty.hidden=!table.hidden;empty.replaceChildren();
   if(table.hidden){
    const filtered=!!(filter.value||kinds.get(q?.id)?.length);
    if(locked)empty.append(...Array.from({length:6},()=>div('skeleton')));
    else if(problem)empty.append(icon('search'),el('h2','',issueTitle),el('p','sub',/逾時/.test(problem)?'請縮小搜尋範圍或重試。搜尋 ZIP 可用 ext:zip dm:7days。':message),div('row gap',...retryActions()));
    else empty.append(icon('search'),el('h2','',!ready?'尚未設定 Everything':!q?'尚無追蹤搜尋':filtered?'沒有符合篩選的項目':'目前沒有搜尋結果'),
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
  input.rows=4;commandField.querySelector('span').textContent='搜尋條件（必填）';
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
  const builder=div('eu-builder'),mode=by('everything-rule-mode'),undoStack=[];
  const showError=text=>{by('everything-rule-error').textContent=text;};
  let draft,baseText,oldMode;
  const option=(names,value,change,title)=>{
   const select=el('select','');select.setAttribute('aria-label',title);
   names.forEach((name,i)=>select.add(new Option(name,i,false,value===i)));
   select.onchange=()=>change(+select.value);return select;
  };
  function reloadTree(){
   baseText=input.value;oldMode=mode.value;
   draft=group(baseText.trim()?[leaf(8,baseText.trim())]:[]);
   drawTree();
  }
  function drawTree(){
   function draw(n,parent,depth){
    const drop=btn('移除條件','x',()=>{parent.children.splice(parent.children.indexOf(n),1);drawTree();},'btn btn-ghost');
    if(n.children){
     const title=div('eu-line',el('b','',parent?'群組':'符合以下條件'),option(['全部符合 AND','任一符合 OR','排除群組 NOT'],n.op,v=>n.op=v,'群組邏輯'));
     if(parent)title.append(drop);
     const add=div('eu-line',label('新增條件',()=>{n.children.push(leaf());drawTree();},'btn btn-ghost','plus'));
     if(depth<6)add.append(label('新增群組',()=>{n.children.push(group([leaf()],1));drawTree();},'btn btn-ghost','plus'));
     return div('eu-group',title,...n.children.map(v=>draw(v,n,depth+1)),add);
    }
    const line=div('eu-line',option(fields,n.k,v=>{Object.assign(n,leaf(v),{h:''});drawTree();},'條件欄位'),option(ops[n.k],n.op,v=>{n.op=v;drawTree();},'運算子'));
    const range=n.k===2&&n.op===3||n.k===3&&n.op===2;
    const field=k=>{
     const box=el('input','');box.type=n.k===2&&range?'date':n.k===2||n.k===3?'number':'text';
     box.placeholder=['檔名','sql, zip','天數','大小','C:\\Work','','','正規表示式','Everything 語法'][n.k];
     box.value=n[k]||'';box.setAttribute('aria-label',fields[n.k]+(k==='h'?'上限':'條件'));box.oninput=()=>n[k]=box.value;return box;
    };
    if(n.k!==5&&n.k!==6&&!(n.k===2&&[1,2].includes(n.op)))line.append(field('v'));
    if(range)line.append('至',field('h'));
    if(n.k===3){const units=['KB','MB','GB','TB'];line.append(option(units,units.indexOf(n.unit||'MB'),v=>n.unit=units[v],'大小單位'));}
    line.append(drop);return line;
   }
   builder.replaceChildren(draw(draft,null,0));
  }
  function applyDraft(){
   try{
    if(baseText!==input.value||mode.value!==oldMode)throw Error('搜尋式已變更，請先重新載入條件。');
    if(mode.value==='simple'&&input.value.trim())throw Error('請先切換至 Everything 語法再組合條件');
    validateTree(draft);
    const text=encodeNode(draft);
    if(text.length>4096)throw Error('搜尋條件超過 4096 字');
    undoStack.push([input.value,mode.value]);if(undoStack.length>30)undoStack.shift();
    input.value=baseText=text;mode.value=oldMode='syntax';input.dispatchEvent(new Event('input'));showError('');
   }catch(error){showError(error.message);}
  }
  const undo=()=>{if(undoStack.length){[input.value,mode.value]=undoStack.pop();input.dispatchEvent(new Event('input'));reloadTree();showError('');}};
  const applyButton=label('套用群組',applyDraft,'btn btn-primary');
  quickPanel.prepend(builder,div('eu-line',applyButton,label('復原',undo,'btn btn-ghost'),label('重新載入條件',reloadTree,'btn btn-ghost')),el('small','','按「套用群組」更新實際搜尋式。下方快速工具直接修改搜尋式。'));
  const maximize=btn('最大化','expand',()=>{
   const on=dialog.classList.toggle('eu-max');maximize.title=on?'還原大小':'最大化';maximize.setAttribute('aria-label',maximize.title);maximize.setAttribute('aria-pressed',String(on));
  },'btn btn-ghost');
  heading.append(maximize);
  const tagInput=by('everything-rule-tags'),chips=div('eu-line');
  tagInput.after(chips);
  function paintTags(){
   const names=tagInput.value.split(/[,，\n]/).map(t=>t.trim()).filter(Boolean);
   chips.replaceChildren(...names.map((name,i)=>label(name,()=>{names.splice(i,1);tagInput.value=names.join(', ');paintTags();},'btn btn-ghost','x')));
  }
  tagInput.addEventListener('input',paintTags);
  const full=by('everything-rule-expression');
  exprHeading.append(btn('展開／收合完整條件','down',()=>full.classList.toggle('eu-full'),'btn btn-ghost'));
  const previewTable=preview.querySelector('table');
  previewTable.querySelector('thead tr').replaceChildren(...['檔案名稱','所在位置','複製'].map(v=>el('th','',v)));

  const panes=[basic,quickPanel,preview];
  function switchTab(i,run=false){
   panes.forEach((p,j)=>{p.hidden=j!==i;tabs.children[j].setAttribute('aria-pressed',String(i===j));});
   if(i===1&&(baseText!==input.value||oldMode!==mode.value))reloadTree();workbench.open=true;if(i===2&&run)by('everything-rule-preview').click();
  }
  tabs.append(...['基本資料','快速條件','搜尋預覽'].map((t,i)=>label(t,()=>switchTab(i,true),'btn btn-ghost')));
  footer.prepend(el('small','','Ctrl+Enter 儲存'));by('everything-rule-save').before(by('everything-rule-duplicate'));
  heading.append(btn('關閉','x',()=>by('everything-rule-cancel').click(),'btn btn-ghost'));
  form.querySelector('.everything-editor-grid').append(quickPanel);
  heading.after(tabs);form.append(expression,by('everything-rule-error'),footer);
  dialog.addEventListener('close',()=>{dialog.classList.remove('eu-max');maximize.title='最大化';maximize.setAttribute('aria-label',maximize.title);prefs.editor=[dialog.offsetWidth||parseFloat(dialog.style.width),dialog.offsetHeight||parseFloat(dialog.style.height)];if(prefs.editor.every(Number.isFinite))save();});
  if(Array.isArray(prefs.editor)&&prefs.editor.every(Number.isFinite)){
   dialog.style.width=Math.max(420,prefs.editor[0])+'px';dialog.style.height=Math.max(420,prefs.editor[1])+'px';
  }
  form.addEventListener('invalid',e=>switchTab(Math.max(0,panes.findIndex(p=>p.contains(e.target)))),true);
  form.addEventListener('keydown',e=>{if(e.ctrlKey&&e.key==='Enter'&&!e.isComposing){e.preventDefault();by('everything-rule-save').click();}});
  return {slice,context,resetPage,reveal,accept,decorate,sync,close,editor:q=>{undoStack.length=0;full.classList.remove("eu-full");paintTags();reloadTree();switchTab(0);by('everything-rule-title').textContent=q?'編輯追蹤搜尋':'新增追蹤搜尋';}};
 }
 window.trackingLayout209=Object.freeze({install,ext,match});
})();
