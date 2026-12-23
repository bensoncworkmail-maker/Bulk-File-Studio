'use strict';
(()=>{
 const modes=['compare','normal','create'],labels=['比較更新','一般解壓','建立 ZIP'];
 const types=['資料夾內最新 ZIP','檔名萬用字元','固定 ZIP','Everything 追蹤','Everything 自訂語法','每次手動選擇','拖放 ZIP'];
 const ranks=['修改時間','建立時間','檔名版本號'];
 const make=(tag,cls='',text='')=>{const e=document.createElement(tag);e.className=cls;e.textContent=text;return e;};
 const button=(title,key,run,cls='')=>{
  const b=make('button','zj-btn '+cls);b.type='button';b.title=title;b.setAttribute('aria-label',title);
  if(key)b.append(window.workspace206.icon(key));
  if(!cls.includes('ico'))b.append(make('span','',title));
  b.onclick=run;return b;
 };
 const op=(label,run)=>({label,run}),menu=(e,list)=>{e.preventDefault();window.favoritesUI.showMenu(e,list);};
 const by=id=>document.getElementById('zip-update-'+id);
 const base=s=>s?.split(/[\\/]/).filter(Boolean).pop()||'';
 function mount(ctx){
  const {root,api,status,runTask,getMode,getPlan,getData,batch,creator}=ctx;
  const storage='bfs.zip.workspace.1',pref={width:248,hidden:false,closed:[],jobs:[],recent:[],density:1,flat:false,sort:0};
  try{Object.assign(pref,JSON.parse(localStorage.getItem(storage)||'{}'));}catch{}
  const save=()=>{try{localStorage.setItem(storage,JSON.stringify(pref));}catch{status('無法儲存工作，請檢查本機儲存空間。',true);}};
  const main=make('div','zj-main'),rail=make('aside','zj-rail'),top=make('div','zj-bar'),list=make('div','zj-list'),search=make('input'),head=make('div','zj-head');
  main.append(...root.childNodes);root.append(rail,main);
  const header=main.querySelector('.zip-update-heading');
  const tools=make('div','zj-tools'),query=by('query'),bar=query.parentElement;
  header.after(top);bar.prepend(query);
  const names=make('div','zj-names');top.after(names);
  const narrow=matchMedia('(max-width:1110px)');
  let drawer=false,scope=0,active={},saved=[],busy=false,waiting=null,serial=0,matched=null;
  const current=()=>pref.jobs.find(j=>j.id===active[getMode()]&&j.mode===getMode());
  const ico=(title,key,run)=>button(title,key,run,'ico');
  const command=(key,value)=>api.command(key,value);
  const copy=s=>navigator.clipboard.writeText(s).catch(()=>status('無法複製',true));
  const allow=()=>!getPlan()?.rows.some(r=>r.review)||confirm('繼續比較會捨棄目前的審查與合併內容。確定繼續？');
  function width(v){pref.width=Math.min(380,Math.max(210,v));root.style.setProperty('--zj-width',pref.width+'px');}
  function layout(){
   rail.hidden=narrow.matches?!drawer:pref.hidden;
   root.dataset.zjDrawer=String(narrow.matches&&drawer);width(pref.width);
   root.style.setProperty('--zj-row',[36,44,60][pref.density]+'px');
  }
  function toggle(){if(narrow.matches)drawer=!drawer;else pref.hidden=!pref.hidden;layout();save();}
  narrow.addEventListener('change',()=>{drawer=false;layout();});
  main.addEventListener('pointerdown',()=>{if(drawer){drawer=false;layout();}});
  const edge=make('div','zj-edge');edge.tabIndex=0;edge.setAttribute('role','separator');edge.setAttribute('aria-label','調整工作側欄寬度');
  edge.onpointerdown=e=>{edge.setPointerCapture(e.pointerId);e.preventDefault();};
  edge.onpointermove=e=>{if(edge.hasPointerCapture(e.pointerId))width(e.clientX-rail.getBoundingClientRect().left);};
  edge.onlostpointercapture=save;
  edge.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){width(pref.width+(e.key==='ArrowLeft'?-10:10));save();}};
  head.append(make('strong','','ZIP 工作'),ico('工作排序','sort',e=>menu(e,['手動排序','名稱排序','釘選優先'].map((t,i)=>op((pref.sort===i?'✓ ':'')+t,()=>{pref.sort=i;paint();})))),ico('新增工作','plus',()=>edit()),ico('收合工作側欄','collapse',toggle));
  search.type='search';search.placeholder='搜尋工作名稱或路徑…';search.oninput=paint;
  const box=make('div','zj-search');box.append(window.workspace206.icon('search'),search);
  rail.append(head,box,list,button('ZIP 工具設定','gear',settings,'zj-settings'),edge);
  function settings(){const d=dialog('ZIP 工具設定');const b=make('div','zj-fields');
   b.append(button('還原側欄寬度','reset',()=>{width(248);save();}),button('展開所有分類','list',()=>{pref.closed=[];paint();}));
   d.body.append(b,make('p','','Alt + Q 快速比較　Alt + B 切換側欄　F2 重新命名。工作資料只保留於目前的應用程式設定檔，密碼不會儲存。'));
   d.foot.append(button('完成','',()=>d.close(),'primary'));
  }
  function dialog(title){
   const d=make('dialog','zj-dialog'),h=make('div','zj-head');d.setAttribute('aria-label',title);
   h.append(make('h2','',title),ico('關閉','x',()=>d.close()));
   d.body=make('div','zj-body');d.foot=make('div','zj-foot');d.error=make('div','zj-error');d.error.setAttribute('role','alert');
   d.append(h,d.body,d.error,d.foot);document.body.append(d);d.onclose=()=>d.remove();d.showModal();return d;
  }
  function group(title,rows,add){
   if(!rows.length)return;
   const shut=!search.value&&pref.closed.includes(title);
   const groupButton=button(title,shut?'next':'down',()=>{pref.closed=shut?pref.closed.filter(v=>v!==title):[...pref.closed,title];paint();},'zj-group');
   groupButton.setAttribute('aria-expanded',String(!shut));groupButton.append(make('small','',rows.length));list.append(groupButton);
   if(!shut)rows.forEach(add);
  }
  function paint(){
   const scroll=list.scrollTop;list.replaceChildren();
   const find=s=>s.toLowerCase().includes(search.value.trim().toLowerCase());
   const jobs=pref.jobs.filter(j=>find([j.name,j.source,j.target,j.group,j.mask].join(' ')));
   const sets=[jobs,jobs.filter(j=>j.pin),pref.recent.map(id=>jobs.find(j=>j.id===id)).filter(Boolean)];
   ['全部工作','已釘選','最近使用'].forEach((s,i)=>{
    const b=button(s,['grid','pin','clock'][i],()=>{scope=i;paint();},scope===i?'on':'');b.append(make('small','',sets[i].length));list.append(b);
   });
   const visible=sets[scope];
   if(scope!==2&&pref.sort)visible.sort((a,b)=>pref.sort===1?a.name.localeCompare(b.name,'zh-Hant'):Number(b.pin)-Number(a.pin));
   function item(j){
    const wrap=make('div','zj-item '+(current()===j?'on':'')),b=button(j.name,'',()=>open(j));
    b.title=[j.name,j.source,j.target].join('\n');b.prepend(make('i',j.mode));if(j.pin)b.append(window.workspace206.icon('pin'));
    wrap.oncontextmenu=e=>jobMenu(e,j);
    b.onkeydown=e=>{if(e.key==='F2'){e.preventDefault();e.stopPropagation();rename(j,'name');}};
    wrap.append(b,ico('管理 '+j.name,'more',e=>jobMenu(e,j)));list.append(wrap);
   }
   if(scope===2)group('最近開啟',visible,item);
   else modes.forEach((m,i)=>{const rows=visible.filter(j=>j.mode===m);
    for(const g of new Set(rows.map(j=>j.group)))group(labels[i]+(g?' · '+g:''),rows.filter(j=>j.group===g),item);
   });
   if(!visible.length)list.append(button(search.value?'沒有相符工作':'建立第一個工作','plus',()=>edit(),'muted'));
   if(!scope)group('常用目標',saved.filter(find),path=>{
    const choose=()=>runTask(async()=>{if(getMode()==='compare'&&!allow())return;await ctx.useTarget(path);active[getMode()]=null;drawer=false;layout();});
    const show=e=>menu(e,[op('套用目標',choose),op('建立比較工作',()=>edit(null,false,path)),op('複製完整路徑',()=>copy(path)),op('移除常用位置',()=>runTask(async()=>{
     if(confirm('只移除常用位置，保留資料夾？')){await command('forget-target',{kind:'saved',index:saved.indexOf(path)});await ctx.reload();}
    }))]);
    const b=button(base(path)||path,'folder',choose);b.title=path;
    const w=make('div','zj-item');w.oncontextmenu=show;w.append(b,ico('管理位置','more',show));list.append(w);
   });
   list.scrollTop=scroll;save();
  }
  function rename(j,key){
   const d=dialog(key==='name'?'重新命名':'移動分類'),f=make('input');f.value=j[key];f.maxLength=80;d.body.append(f);
   const commit=()=>{const v=f.value.trim();if(key==='name'&&(!v||pref.jobs.some(x=>x!==j&&x.name===v))){d.error.textContent='名稱空白或重複';return;}
    j[key]=v;d.close();refresh();};
   d.foot.append(button('儲存','',commit,'primary'));f.onkeydown=e=>{if(e.key==='Enter')commit();};f.select();
  }
  function jobMenu(e,j){
   const move=n=>{const a=pref.jobs.filter(x=>x.mode===j.mode&&x.group===j.group),other=a[a.indexOf(j)+n];if(!other)return;
    const x=pref.jobs.indexOf(j),y=pref.jobs.indexOf(other);pref.jobs[x]=other;pref.jobs[y]=j;pref.sort=0;paint();};
   menu(e,[op(j.mode==='compare'?'快速比較':'載入工作',()=>open(j,'quick')),...(j.mode==='compare'?[op('選擇 ZIP 比較…',()=>open(j,'choose'))]:[]),
    op('編輯工作…',()=>edit(j)),op('另存為新工作…',()=>edit(j,true)),op(j.pin?'取消釘選':'釘選',()=>{j.pin=!j.pin;paint();}),
    ...['開啟位置','複製'].map((s,i)=>({label:s,children:['source','target'].map((k,n)=>op(n?'目標資料夾':'來源資料夾',()=>i?copy(j[k]):runTask(()=>command('job-open',j[k]))))})),
    {label:'管理',children:[op('重新命名 · F2',()=>rename(j,'name')),op('移動分類',()=>rename(j,'group')),op('上移',()=>move(-1)),op('下移',()=>move(1))]},
    {label:'移除工作',danger:true,separator:true,run:()=>{if(confirm('只移除工作設定，保留檔案？')){pref.jobs=pref.jobs.filter(x=>x!==j);pref.recent=pref.recent.filter(x=>x!==j.id);refresh();}}}]);
  }
  function capture(mode){
   const data=getData(),folder=data.browsers.source?.folder||data.sourceFolders[0]||'';
   const extra=mode==='normal'?batch.capture():mode==='create'?creator.capture():{};
   return {id:crypto.randomUUID(),name:'',group:'',mode,source:folder,target:data.selected.target||'',type:types[1],rank:ranks[0],mask:'*.zip',root:by('root').value,skip:'',pin:false,collapse:true,auto:true,cmd:'ext:zip dm:7days',...extra};
  }
  function edit(original,duplicate=false,path){
   let j=original?structuredClone(original):capture(path?'compare':getMode());
   if(path)j.target=path;
   if(duplicate){j.id=crypto.randomUUID();j.name+=' 副本';}
   const d=dialog(original&&!duplicate?'編輯工作 · '+j.name:'新增 ZIP 工作'),grid=make('div','zj-fields');
   d.body.append(grid);
   function field(label,key,options){
    const wrap=make('label'),f=make(Array.isArray(options)?'select':options==='lines'?'textarea':'input');
    if(Array.isArray(options))for(const t of options)f.add(new Option(t.label||t,t.value??t));
    if(options==='check'){f.type='checkbox';f.checked=j[key];wrap.className='zj-check';wrap.append(f,label);}
    else{f.value=key==='paths'?j.paths.join('\n'):j[key]||'';wrap.append(label,f);}
    if(options==='lines')wrap.className='zj-wide';
    f.name=key;f.oninput=()=>{j[key]=key==='paths'?f.value.split(/\r?\n/).map(v=>v.trim()).filter(Boolean):options==='check'?f.checked:f.value;};
    if(key==='type'||key==='mode')f.onchange=()=>{if(key==='mode')j={...capture(f.value),name:j.name,id:j.id,pin:j.pin,group:j.group};draw();};
    grid.append(wrap);return f;
   }
   function draw(){
    grid.replaceChildren();field('工作名稱（必填）','name').maxLength=80;
    field('工作模式','mode',modes.map((value,i)=>({value,label:labels[i]})));
    field('分類（選填）','group');field('釘選工作','pin','check');
    for(const [k,t] of [['source','來源資料夾'],['target','目標資料夾']]){
     if(k==='source'&&j.mode==='normal')continue;
     const f=field(t,k),row=make('div','zj-path');f.after(row);
     row.append(f,ico('選擇'+t,'folder',async()=>{try{const v=await command('job-folder');if(v)j[k]=f.value=v;}catch(err){d.error.textContent=err.message;}}));
    }
    if(j.mode==='normal'){
     field('解壓方式','method',['direct','folder','flat'].map((value,i)=>({value,label:['解壓到根目錄','各自建立同名資料夾','只取檔案'][i]})));
     field('ZIP 清單 · 每行一個完整路徑','paths','lines');
    }else if(j.mode==='create'){
     field('ZIP 檔名','filename');field('附加日期時間','timestamp','check');field('包含規則','include','lines');field('排除規則','exclude','lines');
    }else{
     field('ZIP 來源方式','type',types);field('最新版本判斷','rank',ranks);
     if([types[1],types[2]].includes(j.type))field(j.type===types[2]?'固定 ZIP 檔名':'檔名條件 · 支援 * 和 ?','mask').parentElement.className='zj-wide';
     if(j.type===types[4])field('Everything 搜尋式','cmd');
     if(j.type===types[3]){
      const f=field('已儲存搜尋','track',[]);
      window.everythingAPI.trackingList().then(({queries})=>{for(const q of queries)f.add(new Option(q.name,q.id));if(j.track)f.value=j.track;else j.track=f.value;}).catch(err=>d.error.textContent=err.message);
     }
     field('ZIP 內部根目錄','root');field('排除項目 · 逗號分隔','skip');
     field('開啟時自動比較','auto','check');field('比較後收合來源','collapse','check');
     grid.append(make('small','zj-wide','自動比較不會寫入目標。套用前須確認，覆寫前會備份。僅支援本機路徑。'));
    }
    d.foot.replaceChildren(button('取消','',()=>d.close()));
    if(j.mode==='compare'&&types.indexOf(j.type)<5)d.foot.append(button('測試搜尋','search',async()=>{
     try{const rows=await find(j);d.error.textContent=rows.length?'符合 '+rows.length+' 項 · '+rows[0].path:'沒有符合的 ZIP';}catch(err){d.error.textContent=err.message;}
    }));
    d.foot.append(button('儲存工作','save',()=>{
     j.name=j.name.trim();
     if(!j.name||pref.jobs.some(v=>v.id!==j.id&&v.name===j.name)){d.error.textContent='請填寫未使用的名稱';return;}
     if(!j.target.trim()||(!j.source.trim()&&(j.mode==='create'||j.mode==='compare'&&types.indexOf(j.type)<3))){d.error.textContent='請填寫來源與目標位置';return;}
     if(j.mode==='normal'&&(!j.paths.length||j.paths.length>50||j.paths.some(v=>!/\.zip$/i.test(v)))){d.error.textContent='請輸入 1 至 50 個 ZIP 路徑';return;}
     if(j.mode==='create'&&!j.filename.trim()||j.mode==='compare'&&((j.type===types[3]&&!j.track)||(j.type===types[4]&&!j.cmd.trim())||[types[1],types[2]].includes(j.type)&&!j.mask.trim())){d.error.textContent='請檢查檔名或搜尋規則';return;}
     if(original&&!duplicate){if(current()===original)active[getMode()]=null;Object.assign(original,j);}else pref.jobs.push(j);
     scope=0;search.value='';pref.closed=[];d.close();refresh();status('工作已儲存。點選側欄工作即可載入。');
    },'primary'));
   }
   draw();grid.querySelector('input').focus();
  }


  async function find(j){
   let paths;
   if(j.type===types[3]||j.type===types[4]){
    let result;
    if(j.type===types[3]){
     if(!j.track)throw Error('請選擇已儲存搜尋');
     const q=(await window.everythingAPI.trackingRefresh(j.track)).queries.find(q=>q.id===j.track);
     result=q?.snapshot;
    }else result=await window.everythingAPI.trackingPreview({mode:'syntax',type:'file',text:'<'+j.cmd+'> ext:zip'});
    if(!result||result.error)throw Error(result?.error||'Everything 無結果，請檢查引擎或選擇其他 ZIP');
    if(result.truncated)throw Error('搜尋結果尚未完整，請縮小搜尋範圍或手動選擇 ZIP');
    paths=result.rows.map(r=>r.path);
   }
   return command('job-list',{paths,source:j.source,rank:j.rank,type:j.type,mask:j.mask});
  }
  function mark(j){
   active[j.mode]=j.id;pref.recent=[j.id,...pref.recent.filter(id=>id!==j.id)].slice(0,25);
   drawer=false;layout();save();
  }
  function choose(j,rows,message){
   const d=dialog('選擇 ZIP 比較 · '+j.name);
   d.body.append(make('p','',message));
   const f=make('input');f.type='search';f.placeholder='篩選檔名或位置…';d.body.append(f);
   const results=make('div','zj-options');d.body.append(results);
   function update(){
    results.replaceChildren();
    for(const r of rows.filter(r=>r.path.toLowerCase().includes(f.value.toLowerCase()))){
     const b=button(r.name,'box',()=>{d.close();open(j,'picked',r);});b.title=r.path;
     b.append(make('small','',new Date(j.rank===ranks[1]?r.created:r.modified).toLocaleString()));results.append(b);
    }
   }
   f.oninput=update;update();
   d.foot.append(button('取消','',()=>d.close()),button('手動選擇','folder',()=>{d.close();open(j,'choose');}),button('重試','sync',()=>{d.close();open(j,'quick');},'primary'));
  }
  async function launch(j,how='',picked,drop){
   if(j.mode!=='compare'){
    waiting=null;
    if(j.mode==='normal'&&batch.capture().paths.length&&!confirm('載入工作將取代目前的解壓清單，並清除暫存密碼。繼續？'))return;
    if(j.mode==='create'&&creator.capture().filename&&!confirm('載入打包設定將取代目前表單。繼續？'))return;
    await ctx.switchMode(j.mode);
    await (j.mode==='normal'?batch:creator).loadJob(j);mark(j);status('已載入 '+j.name+'，請先預覽。');return;
   }
   if(!allow())return;
   const id=++serial;waiting=null;
   let row=picked;
   if(!drop&&!row){
    if(how==='choose'||j.type===types[5]){
     const path=await command('job-file');if(!path)return;row={path};
    }else if(j.type===types[6]){
     await ctx.switchMode('compare');waiting=j;drawer=false;layout();status('等待拖入 ZIP · '+j.name+'（Esc 取消）');return;
    }else{
     status('尋找 ZIP · '+j.name);
     let rows;
     try{rows=await find(j);}catch(err){if(id===serial)choose(j,[],err.message);return;}
     if(id!==serial)return;
     row=rows[0];
     if(!row){choose(j,[],'找不到完整的 ZIP，請核對來源、條件及下載狀態。');return;}
     const last=j.last;
     const reason=last&&last.path===row.path&&last.modified===row.modified?'與上次套用的版本相同。':
      last&&last.modified>row.modified?'檔案修改時間比上次套用的版本更早。':'';
     if(reason||(!j.auto&&how!=='quick')){choose(j,rows,reason+'共 '+rows.length+' 項 · 依'+j.rank+'排序');return;}
     status('符合 '+rows.length+' 項 · '+row.name);
    }
   }
   if(id!==serial)return;
   await ctx.switchMode('compare');
   if(await ctx.load(j,row?.path,drop)){
    matched=row;mark(j);status('已比較 '+j.name+' · 請核對差異及目標，尚未寫入。');
   }
  }
  function open(...args){return runTask(()=>launch(...args));}
  function quick(){const j=current();if(j?.mode==='compare')open(j,'quick');else if(!by('latest').disabled)by('latest').click();else edit();}
  const add=button('新增工作','plus',()=>edit(),'primary'),title=make('strong'),hint=make('span','zj-hint'),go=button('快速比較','play',quick);
  top.append(ico('切換工作側欄','collapse',toggle),title,ico('編輯工作','edit',()=>edit(current())),hint,go,add);
  const setup=by('setup');
  const modePicker=document.getElementById('zip-workspace-mode');
  if(modePicker)modePicker.hidden=true;
  header.append(tools);tools.append(ico('重新整理','sync',()=>by('refresh').click()),ico('歷史紀錄與還原','clock',()=>{if(getMode()!=='compare')by('mode-compare').click();by('go-history').click();}),
   ico('更多操作','more',e=>menu(e,[op('檔案比較',()=>by('file-compare').click()),
    ...['folder','file','archive','text'].map((v,i)=>op(['資料夾比較','一般檔案比較','ZIP 比較','文字比較'][i],()=>{modePicker.value=v;modePicker.dispatchEvent(new Event('change'));})),op('ZIP 工具設定',settings),op('新增工作',()=>edit())])),
   ico('收合或展開工具列','up',()=>{names.hidden=!names.hidden;top.hidden=names.hidden;}));
  by('file-compare').hidden=true;
  modes.forEach((m,i)=>by('mode-'+m).prepend(window.workspace206.icon(['branch','download','box'][i])));
  const src=button('ZIP 來源','box',()=>by('choose').click(),'zj-location'),to=button('目標','folder',()=>by('target').click(),'zj-location');
  const expand=button('展開位置','down',()=>{setup.open=!setup.open;}),pin=ico('固定顯示位置','pin',()=>{pref.pin=!pref.pin;pin.classList.toggle('on',pref.pin);setup.open=pref.pin;save();});
  pin.classList.toggle('on',!!pref.pin);
  setup.addEventListener('toggle',()=>{expand.querySelector('span').textContent=setup.open?'收合位置':'展開位置';});
  names.append(src,window.workspace206.icon('next'),to,expand,pin);
  const summary=make('div','zj-summary'),comp=by('comparison');
  summary.append(make('strong','','比較結果'));comp.prepend(summary);
  const controls=make('div','zj-seg'),density=make('div','zj-seg');
  function segment(parent,values,key,fn){
   const update=()=>[...parent.children].forEach((b,i)=>b.classList.toggle('on',i===Number(pref[key])));
   values.forEach((s,i)=>parent.append(button(s,'',()=>{pref[key]=i;update();save();fn(i);})));update();
  }
  segment(controls,['樹狀','平面'],'flat',v=>ctx.flat(!!v));segment(density,['精簡','標準','詳細'],'density',layout);
  const sortBtn=button('排序','sort',e=>menu(e,['name','size','status','destination'].map((key,i)=>op(['名稱','大小','狀態','目標路徑'][i],()=>root.querySelector('[data-zip-sort="compare:'+key+'"]').click()))));
  bar.append(sortBtn);
  const more=ico('比較結果操作','more',e=>menu(e,['expand-all','collapse-all','select-all','select-none','go-history'].map(id=>op(by(id).textContent,()=>by(id).click()))));
  bar.append(controls,density,more);
  const summaryText=by('summary');
  const table=by('rows').closest('table'),hr=table.tHead.rows[0];
  const [chooseCol,fileCol,stateCol,sizeCol,pathCol]=[...hr.cells];
  const fileHead=fileCol.querySelector('button'),pathHead=pathCol.querySelector('button');
  fileHead.textContent='檔案名稱';pathHead.textContent='相對路徑';pathHead.title='完整目標路徑排序';
  sizeCol.querySelector('button').textContent='來源大小';
  const all=make('input');all.type='checkbox';all.setAttribute('aria-label','全選符合條件的檔案');
  all.onchange=()=>by(all.checked?'select-all':'select-none').click();chooseCol.replaceChildren(all);
  hr.replaceChildren(chooseCol,fileCol,pathCol,stateCol,sizeCol,...['目標大小','審查狀態','操作'].map(t=>make('th','',t)));
  pref.widths??={};pref.hide??=[];
  function applyColumns(){
   [...hr.cells].forEach((cell,i)=>{
    if(pref.widths[i])cell.style.width=pref.widths[i]+'px';
    table.classList.toggle('zj-hide-'+i,pref.hide.includes(i));
   });
   table.style.minWidth=Math.max(805,[...hr.cells].reduce((sum,c,i)=>sum+(pref.hide.includes(i)?0:pref.widths[i]||[38,200,122,100,86,86,100,62][i]),0))+'px';
  }
  [...hr.cells].forEach((cell,i)=>{
   if(!i)return;
   const grip=make('span','zj-col-grip');grip.title='拖曳調整欄寬，雙擊還原';cell.append(grip);
   grip.onpointerdown=e=>{
    e.preventDefault();const x=e.clientX,w=cell.offsetWidth;
    grip.setPointerCapture(e.pointerId);
    grip.onpointermove=ev=>{pref.widths[i]=Math.min(650,Math.max(65,w+ev.clientX-x));applyColumns();};
   };
   grip.onlostpointercapture=()=>{grip.onpointermove=null;save();};
   grip.ondblclick=()=>{delete pref.widths[i];cell.style.width='';applyColumns();save();};
  });
  applyColumns();
  bar.insertBefore(ico('欄位設定','grid',e=>menu(e,[2,3,4,5,6,7].map(i=>op((pref.hide.includes(i)?'':'✓ ')+hr.cells[i].textContent,()=>{
   pref.hide=pref.hide.includes(i)?pref.hide.filter(k=>k!==i):[...pref.hide,i];applyColumns();save();
  })))),more);
  function decorate(tr,entry,format){
   const [sel,file,state,bytes,path]=[...tr.cells],r=entry.row;
   const destination=path.textContent;path.title=destination;
   path.textContent=r?(r.relative?.split('/').slice(0,-1).join('/')||'根目錄'):entry.path;
   const actions=make('td'),review=make('td'),target=make('td','',r?.targetSize==null?'—':format(r.targetSize));
   const controls=state.querySelector('.zip-difference-actions');
   if(controls){
    const b=controls.querySelector('button');b.title=b.textContent;b.replaceChildren(window.workspace206.icon('branch'));b.className='zj-btn ico';
    actions.append(b);controls.remove();
   }
   if(r){
    const text=state.textContent;state.replaceChildren(make('span','zj-badge '+r.status,text));
    review.append(make('span','zj-badge '+(r.review?.kind||''),r.error||({current:'保留本機',incoming:'採用 ZIP',merged:'已合併'})[r.review?.kind]||(r.status==='changed'?'未審查':'—')));
    actions.append(ico('檔案操作','more',e=>{e.stopPropagation();menu(e,[...(r.status==='changed'?[{label:'審查決定',children:['保留本機','採用 ZIP','清除決定'].map((label,i)=>op(label,()=>runTask(()=>ctx.decide(r,['current','incoming',null][i]))))}]:[]),op('複製檔名',()=>copy(base(r.name))),op('複製相對路徑',()=>copy(r.relative)),op('複製目標路徑',()=>copy(destination)),op('開啟與定位…',()=>tr.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true})))]);}));
   }else{state.title=state.textContent;state.textContent=entry.members.length+' 項';}
   tr.replaceChildren(sel,file,path,state,bytes,target,review,actions);
  }
  const folder=root.querySelector('.zip-batch-folder-browser'),batchList=document.getElementById('zip-batch-source-table').closest('.zip-browser');
  const collection=make('details','zip-browser zj-folder'),first=folder.parentElement;
  folder.before(collection);collection.append(make('summary','','瀏覽來源資料夾'),folder);
  first.insertBefore(batchList,collection);
  const batchTools=make('div','zj-tools'),pick=document.getElementById('zip-batch-pick');
  function reveal(node){node.open=!node.open;if(node.open)node.scrollIntoView({block:'nearest'});}
  batchTools.append(pick,button('Everything 追蹤','search',()=>reveal(document.getElementById('zip-batch-tracking'))),
   button('貼上路徑','clip',()=>reveal(document.getElementById('zip-batch-paths').closest('details'))));
  first.querySelector('.zip-update-section-heading').append(batchTools);
  const full=by('quick-target');names.insertBefore(full,expand);
  function syncSelection(rows,selected,busy){
   const count=rows.filter(r=>selected.has(r.id)).length;
   all.disabled=busy||!rows.length;all.checked=count>0&&count===rows.length;all.indeterminate=count>0&&count<rows.length;
  }
  function refresh(data=getData(),mode=getMode(),plan=getPlan(),selected,b=busy){
   busy=b;saved=data.savedTargets||[];layout();paint();
   const j=current();title.textContent=j?.name||'臨時工作';title.title=title.textContent;hint.textContent=j?(mode==='compare'?[j.type,j.type===types[1]?j.mask:'',j.rank].filter(Boolean).join(' · '):j.target):'';
   go.hidden=mode!=='compare';names.hidden=mode!=='compare'||top.hidden;root.dataset.zjMode=mode;
   tools.firstChild.hidden=mode!=='compare';
   for(const [btn,val,label] of [[src,data.selected.zipPath,'ZIP 來源'],[to,data.selected.target,'目標']]){
    btn.title=val||label;btn.querySelector('span').textContent=label+'　'+(btn===src?base(val):val||'')||label;
   }
   summary.replaceChildren(make('strong','','比較結果'));
   for(const [i,s] of ['all','added','changed','same','blocked'].entries()){
    const num=plan?.rows.filter(r=>!i||r.status===s).length||0;
    summary.append(button(['全部','新增','內容不同','相同','無法處理'][i]+' '+num,'',()=>{by('filter').value=s;by('filter').dispatchEvent(new Event('change'));},'zj-count '+s));
   }
   summary.append(button('目標獨有','folder',()=>{const panel=by('target-only-panel');panel.open=!panel.open;if(panel.open)panel.scrollIntoView({block:'nearest'});},'zj-only'));
   summaryText.classList.toggle('zj-brief',Boolean(plan));
   if(selected&&mode==='compare')by('apply').title='已選 '+selected.size+' 項';
  }
  root.addEventListener('click',e=>{if(e.target.closest('#zip-update-cancel'))serial++;},true);
  document.addEventListener('keydown',e=>{
   if(root.classList.contains('hidden')||document.querySelector('dialog[open]'))return;
   if(e.key==='Escape'&&drawer){drawer=false;layout();}
   if(e.key==='Escape'&&waiting){waiting=null;status('已取消等待 ZIP');}
   if(busy||!e.altKey)return;
   if(e.code==='KeyB'){e.preventDefault();toggle();}
   if(e.code==='KeyQ'&&getMode()==='compare'){e.preventDefault();quick();}
  });
  if(pref.flat)ctx.flat(true);refresh();
  return {refresh,allow,decorate,syncSelection,cancelWait:()=>{waiting=null;},hasJob:()=>!!current(),pinned:()=>pref.pin,activeCompare:()=>current()?.mode==='compare',latest:()=>launch(current(),'quick'),
   applied:r=>{if(current()&&matched&&r.status==='completed'){current().last=matched;save();}},
   detach(){active.compare=null;matched=null;waiting=null;},
   drop(file){if(!waiting)return false;const job=waiting;waiting=null;open(job,'drop',null,file);return true;},
   collapse(){if(!pref.pin)setup.open=false;}
  };
 }
 window.zipWorkspace={mount};
})();
