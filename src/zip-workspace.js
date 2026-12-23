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
  function dialog(title,host=document.body){
   const d=make('dialog','zj-dialog'),h=make('div','zj-head');d.setAttribute('aria-label',title);
   h.append(make('h2','',title),ico('關閉','x',()=>d.close()));
   d.body=make('div','zj-body');d.foot=make('div','zj-foot');d.error=make('div','zj-error');d.error.setAttribute('role','alert');
   d.append(h,d.body,d.error,d.foot);host.append(d);d.onclose=()=>d.remove();d.showModal();return d;
  }
  function group(title,rows,add){
   if(!rows.length)return;
   const shut=!search.value&&pref.closed.includes(title);
   const groupButton=button(title,shut?'down':'up',()=>{pref.closed=shut?pref.closed.filter(v=>v!==title):[...pref.closed,title];paint();},'zj-group');
   groupButton.title=(shut?'展開':'收合')+title;groupButton.setAttribute('aria-expanded',String(!shut));groupButton.append(make('small','',rows.length));list.append(groupButton);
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
    const leaf=base(path)||path;
    const parent=path.split(/[\\/]/).filter(Boolean).at(-2);
    const b=button(saved.filter(p=>base(p)===leaf).length>1&&parent?leaf+' · '+parent:leaf,'folder',choose);b.title=path;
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
    grid.replaceChildren(make('strong','zj-wide zj-section','基本資料'));field('工作名稱（必填）','name').maxLength=80;
    field('工作模式','mode',modes.map((value,i)=>({value,label:labels[i]})));
    field('分類（選填）','group');field('釘選工作','pin','check');
    grid.append(make('strong','zj-wide zj-section','來源與目標'));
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
     if(j.type===types[1]){
      const input=grid.querySelector('[name=mask]'),msg=make('small','zj-wide zj-error');
      const warn=()=>{msg.textContent=broad(j)?'條件過寬，最新檔案可能來自不同專案。':'';msg.hidden=!msg.textContent;};
      input.addEventListener('input',warn);warn();grid.append(msg);
      const file=base(getData().selected.zipPath||'');
      const prefix=file.split(/[_.\d-]/)[0];
      const suggestion=/front[_-]?end/i.test(j.target)?'ELS*_Frontend_Patch_*.zip':prefix?prefix+'*.zip':'';
      if(suggestion)grid.append(button('建議規則 · '+suggestion,'plus',()=>{input.value=j.mask=suggestion;warn();},'zj-wide'));
     }
     const advanced=make('details','zj-wide'),options=make('div','zj-fields');
     advanced.append(make('summary','','進階設定'),options);grid.append(advanced);
     field('ZIP 內部根目錄','root');field('排除項目 · 逗號分隔','skip');
     field('開啟時自動比較','auto','check');field('比較後收合來源','collapse','check');
     while(advanced.nextSibling)options.append(advanced.nextSibling);
     grid.append(make('small','zj-wide','自動比較不會寫入目標。套用前須確認，覆寫前會備份。僅支援本機路徑。'));
    }
    d.foot.replaceChildren(button('取消','',()=>d.close()));
    if(j.mode==='compare'&&types.indexOf(j.type)<5)d.foot.append(button('測試搜尋','search',async()=>{
     try{const rows=await find(j);
      d.error.textContent=rows.length?'符合 '+rows.length+' 項 · 預計使用 '+rows[0].path:'沒有符合的 ZIP';
      for(const row of rows.slice(1))d.error.append(make('div','',row.path));}catch(err){d.error.textContent=err.message;}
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


  const broad=j=>j.type===types[0]||j.type===types[1]&&/^\*+(\.zip|\.\*)?$/i.test(j.mask.trim());
  function mismatch(){const {zipPath,target}=getData().selected;return /(?:db[_-]?sql|database)/i.test(base(zipPath||''))&&/front[_-]?end/i.test(target);}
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
   if(!pref.jobs.some(v=>v.id===j.id)){active[j.mode]=null;return;}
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
     if(broad(j)&&rows.length>1){choose(j,rows,'條件涵蓋多個 ZIP，請確認最新檔案。'+reason);return;}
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
  function quick(){
   const j=current();
   if(j?.mode==='compare')return open(j,'quick');
   if(!by('latest').disabled)return by('latest').click();
   setup.open=true;
   status('請先指定來源及目標資料夾，或建立 ZIP 工作。');
   by(getData().selected.target?'add-source':'target').focus();
  }
  pref.fold??={};
  function arrow(btn,on,name){
   const label=(on?'收合':'展開')+name;
   btn.title=label;btn.setAttribute('aria-label',label);btn.setAttribute('aria-expanded',String(on));
   btn.classList.add('zj-chevron');
  }
  function syncFold(){
   const open=!pref.fold[getMode()];top.hidden=!open;arrow(fold,open,'工具列');
   sidebarToggle.hidden=open;
  }
  const fold=ico('收合工具列','down',()=>{pref.fold[getMode()]=!pref.fold[getMode()];syncFold();save();});
  const sidebarToggle=ico('切換工作面板','collapse',toggle);
  const split=make('div','zj-split');
  const choices=ico('比較選項','down',e=>{
   const j=current()||{...capture('compare'),name:'臨時工作'};
   menu(e,[op('比較最新 ZIP',quick),op('選擇其他 ZIP 比較',()=>current()?open(j,'choose'):by('choose').click()),
    op('重新比較目前 ZIP',()=>by('preview').disabled?status('請先選擇 ZIP 及目標。',true):by('preview').click()),
    op('查看符合條件的 ZIP',()=>runTask(async()=>{
     const rows=await find(types.indexOf(j.type)>=5?{...j,type:types[0]}:j);
     choose(j,rows,'符合 '+rows.length+' 項 · 依'+j.rank+'排序');
    })),op('編輯搜尋條件',()=>edit(current()))]);
  });
  choices.setAttribute('aria-haspopup','menu');
  const add=button('新增工作','plus',()=>edit(),'primary'),title=make('strong'),hint=make('span','zj-hint'),go=button('比較最新 ZIP','play',quick);split.append(go,choices);
  top.append(ico('切換工作側欄','collapse',toggle),title,ico('編輯工作','edit',()=>edit(current())),hint,names);
  const setup=by('setup');
  const modePicker=document.getElementById('zip-workspace-mode');
  if(modePicker)modePicker.hidden=true;
  header.append(tools);tools.append(ico('重新整理','sync',()=>by('refresh').click()),ico('歷史紀錄與還原','clock',()=>{if(getMode()!=='compare')by('mode-compare').click();by('go-history').click();}),
   ico('更多操作','more',e=>menu(e,[op('檔案比較',()=>by('file-compare').click()),
    ...['folder','file','archive','text'].map((v,i)=>op(['資料夾比較','一般檔案比較','ZIP 比較','文字比較'][i],()=>{modePicker.value=v;modePicker.dispatchEvent(new Event('change'));})),op('ZIP 工具設定',settings),op('還原打包版面尺寸',()=>document.getElementById('zip-create-reset-layout').click())])),
   sidebarToggle,split,add,fold);
  by('file-compare').hidden=true;
  modes.forEach((m,i)=>by('mode-'+m).prepend(window.workspace206.icon(['branch','download','box'][i])));
  const src=button('ZIP 來源','box',()=>by('choose').click(),'zj-location'),to=button('目標','folder',()=>by('target').click(),'zj-location');
  const expand=ico('展開位置','down',()=>{setup.open=!setup.open;syncSetup();}),pin=ico('固定顯示位置','pin',()=>{pref.pin=!pref.pin;pin.classList.toggle('on',pref.pin);setup.open=pref.pin;save();});
  pin.classList.toggle('on',!!pref.pin);
  function syncSetup(){arrow(expand,setup.open,'位置');}
  setup.addEventListener('toggle',syncSetup);syncSetup();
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
  const more=ico('比較結果操作','more',e=>menu(e,[...['expand-all','collapse-all','select-all','select-none','go-history'].map(id=>op(by(id).textContent,()=>by(id).click())),
   op((pref.compact!==false?'✓ ':'')+'壓縮單一路徑',()=>{pref.compact=pref.compact===false;save();ctx.redraw();}),
   op('只展開差異',()=>ctx.expandMatching('diff')),op('只展開已勾選',()=>ctx.expandMatching('checked'))]));
  bar.append(controls,density,more);
  function syncFilter(){
   for(const b of summary.querySelectorAll('.zj-count')){
    const on=b.classList.contains(by('filter').value);b.classList.toggle('on',on);
    b.setAttribute('aria-pressed',String(on));
   }
  }
  by('filter').addEventListener('change',syncFilter);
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
  const id=k=>document.getElementById('zip-'+k);
  function reveal(node){
   const d=dialog(node.querySelector('summary').textContent,root),placeholder=document.createComment('source');
   node.before(placeholder);d.body.append(node);node.open=true;
   d.body.querySelector('input,select,button')?.focus();
   d.classList.add('zj-picker');
   d.foot.append(button('完成','check',()=>d.close(),'primary'));
   d.addEventListener('close',()=>{node.open=false;placeholder.replaceWith(node);});
  }
  const sourcePanels=[collection,id('batch-source-sets').closest('details'),id('batch-paths').closest('details'),id('batch-tracking')];
  const addZip=button('加入 ZIP','plus',e=>menu(e,[
   op('選擇 ZIP 檔案',()=>pick.click()),op('瀏覽來源資料夾',()=>reveal(collection)),
   op('從 Everything 追蹤選取',()=>reveal(sourcePanels[3])),op('批次貼上路徑',()=>reveal(sourcePanels[2])),
   op('已儲存的清單',()=>reveal(sourcePanels[1])),op('帶入上次清單',()=>id('batch-recent').click())
  ]),'primary');
  addZip.append(window.workspace206.icon('down'));addZip.setAttribute('aria-haspopup','menu');
  pick.hidden=true;sourcePanels.forEach(node=>node.classList.add('zj-source-dialog'));
  batchTools.append(addZip);first.querySelector('.zip-update-section-heading').append(batchTools);
  first.querySelector('h3').textContent='待解壓 ZIP';
  const queueSearch=make('input','zj-batch-search');queueSearch.type='search';queueSearch.placeholder='搜尋待解壓清單（不改變解壓範圍）';
  batchList.before(queueSearch);
  const queueBody=id('batch-source-table').querySelector('tbody');
  queueSearch.oninput=()=>{for(const row of queueBody.rows)row.hidden=!row.textContent.toLowerCase().includes(queueSearch.value.trim().toLowerCase());};
  new MutationObserver(queueSearch.oninput).observe(queueBody,{childList:true});
  const full=by('quick-target');names.insertBefore(full,expand);
  const ruleWrap=root.querySelector('.zip-create-rules'),tabs=make('div','zj-seg zj-rules');
  const panels=['include','exclude'].map(k=>id('create-'+k).parentElement);
  ruleWrap.before(tabs);
  function showRule(i){
   panels.forEach((node,k)=>{node.hidden=k!==i;tabs.children[k].classList.toggle('on',k===i);tabs.children[k].setAttribute('aria-pressed',String(k===i));});
   pref.rule=i;save();
  }
  ['包含規則','排除規則'].forEach((t,i)=>tabs.append(button(t,'',()=>showRule(i))));
  showRule(pref.rule===1?1:0);
  for(const [i,k] of ['include','exclude'].entries()){
   const counter=id('create-'+k+'-count'),label=tabs.children[i].querySelector('span'),name=label.textContent;
   const update=()=>{label.textContent=name+' ('+(parseInt(counter.textContent,10)||0)+')';};
   new MutationObserver(update).observe(counter,{childList:true,subtree:true,characterData:true});update();
  }
  const reset=id('create-reset-layout');reset.hidden=true;
  const profile=root.querySelector('.zip-create-profile'),summaryBtn=button('打包設定','gear',()=>{profile.hidden=!profile.hidden;summaryBtn.setAttribute('aria-expanded',String(!profile.hidden));});
  profile.hidden=true;summaryBtn.setAttribute('aria-expanded','false');
  const other=make('div','zj-names'),left=button('來源','box',()=>id(getMode()==='normal'?'batch-pick':'create-source').click(),'zj-location'),
    right=button('輸出','folder',()=>id(getMode()==='normal'?'batch-pick-target':'create-target').click(),'zj-location');
  other.append(left,window.workspace206.icon('next'),right,summaryBtn);top.append(other);
  function locations(){
   const mode=getMode();other.hidden=mode==='compare';names.hidden=!other.hidden;
   if(other.hidden)return;
   const normal=mode==='normal',v=(normal?batch:creator).capture();
   summaryBtn.hidden=normal;
   left.title=normal?'已加入 '+v.paths.length+' 個 ZIP':'來源　'+(v.source||'選擇資料夾');
   right.title=(normal?'解壓至':'輸出')+'　'+(v.target||'選擇資料夾');
   for(const b of [left,right])b.querySelector('span').textContent=b.title;
  }
  const watcher=new MutationObserver(locations);
  for(const k of ['batch-count','batch-target-path','create-source-path','create-target-path'])watcher.observe(id(k),{childList:true,subtree:true});
  by('latest').hidden=by('refresh').hidden=true;
  function syncSelection(rows,selected,busy){
   locations();
   const count=rows.filter(r=>selected.has(r.id)).length;
   all.disabled=busy||!rows.length;all.checked=count>0&&count===rows.length;all.indeterminate=count>0&&count<rows.length;
  }
  function refresh(data=getData(),mode=getMode(),plan=getPlan(),selected,b=busy){
   busy=b;saved=data.savedTargets||[];layout();paint();
   const j=current();title.textContent=j?.name||'臨時工作';title.title=title.textContent;hint.textContent=j?(mode==='compare'?[j.type,j.type===types[1]?j.mask:'',j.rank].filter(Boolean).join(' · '):j.target):'';
   split.hidden=mode!=='compare';syncFold();locations();
   title.title=[title.textContent,hint.textContent].filter(Boolean).join(' · ');
   by('apply').hidden=!plan;by('preview').hidden=!data.selected.zipPath;
   by('preview').textContent=plan?'重新比較':'開始比較';root.dataset.zjMode=mode;
   tools.firstChild.hidden=mode!=='compare';
   for(const [btn,val,label] of [[src,data.selected.zipPath,'ZIP 來源'],[to,data.selected.target,'目標']]){
    btn.title=val||label;btn.querySelector('span').textContent=label+'　'+(btn===src?base(val):val||'')||label;
   }
   summary.replaceChildren(make('strong','','比較結果'));
   for(const [i,s] of ['all','added','changed','same','blocked'].entries()){
    const num=plan?.rows.filter(r=>!i||r.status===s).length||0;
    summary.append(button(['全部','新增','內容不同','相同','無法處理'][i]+' '+num,'',()=>{by('filter').value=s;by('filter').dispatchEvent(new Event('change'));},'zj-count '+s));
   }
   syncFilter();
   const changed=plan?.rows.filter(r=>r.status==='changed')||[];
   if(changed.length)summary.append(make('small','','已審查 '+changed.filter(r=>r.review).length+'／'+changed.length));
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
  return {refresh,allow,mismatch,compact:()=>pref.compact!==false,decorate,syncSelection,cancelWait:()=>{waiting=null;},hasJob:()=>!!current(),pinned:()=>pref.pin,activeCompare:()=>current()?.mode==='compare',latest:()=>launch(current(),'quick'),
   applied:r=>{if(current()&&matched&&r.status==='completed'){current().last=matched;save();}},
   detach(){active.compare=null;matched=null;waiting=null;},
   drop(file){if(!waiting)return false;const job=waiting;waiting=null;open(job,'drop',null,file);return true;},
   collapse(){if(!pref.pin)setup.open=false;}
  };
 }
 window.zipWorkspace={mount};
})();
