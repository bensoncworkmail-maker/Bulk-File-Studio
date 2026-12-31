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
  const storage='bfs.zip.workspace.1';
  const savedLayout=window.studioSettingsModel.readLayout(storage,
   ['closed','jobs','recent','groups','packHistory','historyColumns'],['options','filters','drafts']);
  const pref={width:248,hidden:false,closed:[],jobs:[],recent:[],density:1,flat:false,sort:0,...savedLayout};
  const rules=window.zipPreferences,snapshots=rules.snapshots(),reading=new Map();
  pref.options={...rules.defaults,...pref.options};pref.filters??={};
  if(!pref.options.rememberLayout){pref.flat=false;pref.density=1;}
  if(!pref.options.rememberColumns)pref.widths={};
  if(!pref.options.rememberSidebar){pref.width=248;pref.extraWidth=440;}
  root.classList.toggle('zu-reduce',pref.options.motion==='reduce');
  const save=()=>{try{localStorage.setItem(storage,JSON.stringify(pref));return true;}catch{status('無法儲存工作，請檢查本機儲存空間。',true);return false;}};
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
  edge.onlostpointercapture=save;edge.ondblclick=()=>{width(248);save();};
  edge.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){width(pref.width+(e.key==='ArrowLeft'?-10:10));save();}};
  head.append(make('strong','','ZIP 工作'),ico('工作排序','sort',e=>menu(e,['手動排序','名稱排序','釘選優先'].map((t,i)=>op((pref.sort===i?'✓ ':'')+t,()=>{pref.sort=i;paint();})))),ico('新增工作','plus',()=>edit()),ico('收合工作側欄','collapse',toggle));
  search.type='search';search.placeholder='搜尋工作名稱或路徑…';search.oninput=paint;
  const box=make('div','zj-search');box.append(window.workspace206.icon('search'),search);
  const footer=make('div','studio-side-foot');
  footer.append(button('ZIP 工具設定','gear',settings,'zj-settings'));
  rail.append(head,box,list,footer,edge);
  function settings(){
   rules.settings({pref,dialog,button,make,command,onSave(){
    snapshots.clear();reading.clear();
    root.classList.toggle('zu-reduce',pref.options.motion==='reduce');
    save();refresh();ctx.redraw();
   }});
  }
  function dialog(title,host=document.body){
   const d=make('dialog','zj-dialog'),h=make('div','zj-head');d.setAttribute('aria-label',title);
   h.append(make('h2','',title),ico('關閉','x',()=>d.close()));
   d.body=make('div','zj-body');d.foot=make('div','zj-foot');d.error=make('div','zj-error');d.error.setAttribute('role','alert');
   d.append(h,d.body,d.error,d.foot);host.append(d);d.onclose=()=>d.remove();d.showModal();return d;
  }
  const runner=window.zipRunner({main,list,tools,root,pref,make,button,ico,dialog,menu,op,save,paint,refresh,command,creator,copy,status,current,getMode,edit,
   showCreate(){drawer=false;layout();if(getMode()!=='create')by('mode-create').click();}
  });
  function group(title,rows,add){
   if(!rows.length)return;
   const shut=!search.value&&pref.closed.includes(title);
   const groupButton=button(title,shut?'down':'up',()=>{pref.closed=shut?pref.closed.filter(v=>v!==title):[...pref.closed,title];paint();},'zj-group');
   groupButton.title=(shut?'展開':'收合')+title;groupButton.setAttribute('aria-expanded',String(!shut));const n=rows.filter(j=>runner.has(j.id)).length;groupButton.append(make('small','',(n?n+'/':'')+rows.length));list.append(groupButton);
   if(!shut)rows.forEach(add);
  }
  function paint(){
   const scroll=list.scrollTop;list.replaceChildren();
   list.append(button('臨時工作','plus',()=>temporary('resume'),!current()&&!runner.size()?'on':''));
   const find=s=>s.toLowerCase().includes(search.value.trim().toLowerCase());
   const jobs=pref.jobs.filter(j=>find([j.name,j.source,j.target,j.group,j.mask].join(' ')));
   const sets=[jobs,jobs.filter(j=>j.pin),pref.recent.map(id=>jobs.find(j=>j.id===id)).filter(Boolean)];
   ['全部工作','已釘選','最近使用'].forEach((s,i)=>{
    const b=button(s,['grid','pin','clock'][i],()=>{scope=i;paint();},scope===i?(current()||runner.size()?'on':'zj-scope'):'');b.append(make('small','',sets[i].length));list.append(b);
   });
   const visible=sets[scope];
   if(scope!==2&&pref.sort)visible.sort((a,b)=>pref.sort===1?a.name.localeCompare(b.name,'zh-Hant'):Number(b.pin)-Number(a.pin));
   function item(j){
    const wrap=make('div','zj-item '+((runner.size()?runner.has(j.id):loadingJob?loadingJob.id===j.id:current()===j)?'on':'')),b=button(j.name,'',e=>runner.click(e,j,()=>open(j)));
    if(j.mode==='compare')b.dataset.compareJob=j.id;
    if(j.mode==='create')wrap.dataset.pack=j.id;
    if(pref.drafts[j.id])b.append(make('small','zs-bad','草稿'));
    b.title=[j.name,j.source,j.target].join('\n');if(j.pin)b.append(window.workspace206.icon('pin'));
    wrap.oncontextmenu=e=>jobMenu(e,j);
    b.onkeydown=e=>{if(e.key==='ContextMenu'||e.shiftKey&&e.key==='F10'){e.preventDefault();jobMenu(e,j);return;}if(e.key==='F2'){e.preventDefault();e.stopPropagation();rename(j,'name');}};
    wrap.append(b,ico('管理 '+j.name,'more',e=>jobMenu(e,j)));list.append(wrap);
   }
   if(scope===2)group('最近開啟',visible,item);
   else modes.forEach((m,i)=>{const rows=visible.filter(j=>j.mode===m);
    for(const g of new Set(rows.map(j=>j.group)))group(labels[i]+(g?' · '+g:''),rows.filter(j=>j.group===g),item);
   });
   if(!visible.length)list.append(button(search.value?'沒有相符工作':'建立第一個工作','plus',()=>edit(),'muted'));
   if(!scope)group('批次群組',pref.groups.filter(g=>find(g.name)),runner.renderGroup);
   if(!scope)group('常用目標',saved.filter(find),path=>{
    const choose=()=>runTask(async()=>{if(runner.isOpen())runner.hide();if(getMode()==='compare'&&!allow())return;await ctx.useTarget(path);if(getMode()==='create')captureDraft();else active[getMode()]=null;drawer=false;layout();});
    const show=e=>menu(e,[op('套用目標',choose),op('建立比較工作',()=>edit(null,false,path)),op('複製完整路徑',()=>copy(path)),op('移除常用位置',()=>runTask(async()=>{
     if(confirm('只移除常用位置，保留資料夾？')){await command('forget-target',{kind:'saved',index:saved.indexOf(path)});await ctx.reload();}
    }))]);
    const leaf=base(path)||path;
    const parent=path.split(/[\\/]/).filter(Boolean).at(-2);
    const b=button(saved.filter(p=>base(p)===leaf).length>1&&parent?leaf+' · '+parent:leaf,'',choose);window.zipGlyph(b,path,true);b.title=path;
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
   runner.context(e,j,[op(j.mode==='compare'?'快速比較':'載入工作',()=>open(j,'quick')),...(j.mode==='compare'?[op('選擇 ZIP 比較…',()=>open(j,'choose'))]:[]),
    op('編輯工作…',()=>edit(j)),op('另存為新工作…',()=>edit(j,true)),op(j.pin?'取消釘選':'釘選',()=>{j.pin=!j.pin;paint();}),
    ...['開啟位置','複製'].map((s,i)=>({label:s,children:['source','target'].map((k,n)=>op(n?'目標資料夾':'來源資料夾',()=>i?copy(j[k]):runTask(()=>command('job-open',j[k]))))})),
    {label:'管理',children:[op('重新命名 · F2',()=>rename(j,'name')),op('移動分類',()=>rename(j,'group')),op('上移',()=>move(-1)),op('下移',()=>move(1))]},
    {label:'移除工作',danger:true,separator:true,run:()=>{if(confirm('只移除工作設定，保留檔案？')){delete pref.drafts[j.id];pref.jobs=pref.jobs.filter(x=>x!==j);runner.hide();pref.recent=pref.recent.filter(x=>x!==j.id);refresh();}}}]);
  }
  function capture(mode){
   const data=getData(),folder=data.browsers.source?.folder||data.sourceFolders[0]||'';
   const extra=mode==='normal'?batch.capture():mode==='create'?creator.capture():{};
   return {name:'',group:'',mode,source:folder,target:data.selected.target||'',type:types[1],rank:ranks[0],mask:'*.zip',root:by('root').value,skip:'',pin:false,collapse:pref.options.collapse,auto:pref.options.auto,cmd:'ext:zip dm:7days',...extra,id:crypto.randomUUID()};
  }
  function edit(original,duplicate=false,path){
   let j=original?structuredClone(runner.effective(original)):capture(path?'compare':getMode());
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
     j.opening??=j.auto?'自動比較最新 ZIP':'先顯示候選清單';
     field('開啟工作時','opening',['自動比較最新 ZIP','先顯示候選清單','只載入設定','每次手動選擇']);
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
     field('比較後收合來源','collapse','check');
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
     if(j.mode==='compare')j.auto=j.opening==='自動比較最新 ZIP';
     if(duplicate)delete j.legacy;
     const rollback=original&&!duplicate?{job:{...original},draft:pref.drafts[j.id]}:null;
     if(rollback){delete pref.drafts[j.id];Object.assign(original,j);}else pref.jobs.push(j);
     if(!save()){
      if(rollback){for(const k of Object.keys(original))delete original[k];Object.assign(original,rollback.job);if(rollback.draft)pref.drafts[j.id]=rollback.draft;}
      else pref.jobs.pop();
      d.error.textContent='無法儲存，請確認本機儲存空間';return;
     }
     if(rollback){snapshots.clear();reading.delete(j.id);}
    if(rollback&&current()===original)active[getMode()]=null;
     scope=0;search.value='';pref.closed=[];d.close();refresh();status('工作已儲存。點選側欄工作即可載入。');
    },'primary'));
   }
   draw();grid.querySelector('input').focus();
  }


  const broad=j=>j.type===types[0]||j.type===types[1]&&/^\*+(\.zip|\.\*)?$/i.test(j.mask.trim());
  function mismatch(){const {zipPath,target}=getData().selected;return /(?:db[_-]?sql|database|bulk.file.studio|odms)/i.test(base(zipPath||''))&&/front[_-]?end/i.test(target);}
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
   const results=make('div','zs-options'),table=make('table'),head=table.createTHead().insertRow(),body=table.createTBody();
   results.append(table);d.body.append(results);
   let pick=rows[0],filtered=[],sort='',direction=1;
   const go=()=>{if(pick){d.close();open(j,'picked',pick);}};
   const submit=button('比較所選','play',go,'primary');
   for(const [i,key] of ['name','size','created','modified'].entries()){
    const th=make('th');head.append(th);th.append(button(['檔名','大小 KB','建立日期','修改日期'][i],'',()=>{
     direction=sort===key?-direction:1;sort=key;update();
    }));
   }
   function update(){
    filtered=rows.filter(r=>r.path.toLowerCase().includes(f.value.toLowerCase()));
    if(sort)filtered.sort((a,b)=>direction*(sort==='name'?a.name.localeCompare(b.name,'zh-Hant',{numeric:true}):a[sort]-b[sort]));
    if(!filtered.includes(pick))pick=filtered[0];
    submit.disabled=!pick;body.replaceChildren();
    for(const r of filtered){
     const tr=body.insertRow();tr.title=r.path;tr.classList.toggle('on',r===pick);
     tr.onclick=()=>{pick=r;for(const row of body.rows)row.classList.toggle('on',row===tr);};
     tr.ondblclick=go;
     for(const v of [(r===rows[0]?'最新 · ':'')+r.name,Math.ceil(r.size/1024),new Date(r.created).toLocaleDateString(),new Date(r.modified).toLocaleDateString()])tr.insertCell().textContent=v;
     window.zipGlyph(tr.cells[0],r.name);
    }
    if(!pick)body.insertRow().insertCell().textContent='沒有符合的 ZIP';
   }
   f.oninput=update;f.onkeydown=e=>{
    if(e.key==='Enter')return go();
    if(!['ArrowUp','ArrowDown'].includes(e.key))return;
    e.preventDefault();pick=filtered[filtered.indexOf(pick)+(e.key==='ArrowDown'?1:-1)]||pick;update();body.querySelector('.on')?.scrollIntoView({block:'nearest'});
   };
   update();f.focus();
   d.foot.append(button('取消','',()=>d.close()),button('手動選擇','folder',()=>{d.close();open(j,'choose');}),button('重試','sync',()=>{d.close();open(j,'quick');}),submit);
  }
  let warning='',missing=null;
  const temporaryJobs = new Map();
  function rememberTemporary(mode){
   if(active[mode]||getMode()!==mode)return;
   const job=capture(mode);
   if(mode==='compare')job.zipPath=getData().selected.zipPath;
   temporaryJobs.set(mode,job);
  }
  function temporary(action){
   const mode=getMode();
   if(busy||mode==='compare'&&!allow())return;
   return runTask(async()=>{
    const job=action==='copy'?capture(mode):action==='blank'?undefined:temporaryJobs.get(mode);
    if(!current()&&action==='resume'){runner.hide();return;}
    runner.hide();
    if(mode==='create'){
     active.create=null;
     await creator.loadJob(job||{});
    }else if(mode==='normal')await batch.loadJob(job||{paths:[],target:'',method:'direct'});
    else if(action!=='copy')await ctx.temporary(job);
    active[mode]=null;waiting=null;missing=null;matched=null;warning='';
    rememberTemporary(mode);refresh();status('已切換至臨時工作');
   });
  }
  async function launch(j,how='',picked,drop){
   rememberTemporary(j.mode);
   if(j.mode!=='compare'){
    waiting=null;
    runner.hide();
    active[j.mode]=null;await ctx.switchMode(j.mode);
    await (j.mode==='normal'?batch:creator).loadJob(runner.effective(j));mark(j);status('已載入 '+j.name+'，請先預覽。');return;
   }
   if(!allow())return;
   const id=++serial;waiting=null;warning='';missing=null;
   if(!how&&j.opening==='只載入設定'){
    await ctx.loadOnly(j,()=>id===serial);if(id!==serial)return;mark(j);status('已載入設定，尚未比較');return;
   }
   if(!how&&j.opening==='每次手動選擇')how='choose';
   let row=picked;
   if(!drop&&!row){
    if(how==='choose'||j.type===types[5]){
     const path=await command('job-file');if(!path)return;row={path};
    }else if(j.type===types[6]){
     await ctx.switchMode('compare');waiting=j;drawer=false;layout();status('等待拖入 ZIP · '+j.name+'（Esc 取消）');return;
    }else{
     status('尋找 ZIP · '+j.name);
     let rows;
     try{rows=await find(j);}catch(err){if(id===serial)failure(j,err.message);return;}
     if(id!==serial)return;
     row=rows[0];
     if(!row){failure(j,'找不到符合條件的 ZIP');return;}
     const last=j.last;
     const reason=last&&last.path===row.path&&last.modified===row.modified?'與上次套用的版本相同。':
      last&&last.modified>row.modified?'檔案修改時間比上次套用的版本更早。':'';
     warning=reason+(broad(j)&&rows.length>1?'條件涵蓋多個 ZIP，已依'+j.rank+'選擇最新版本。請核對檔案及目標。':'');
     if(!j.auto&&how!=='quick'){choose(j,rows,reason+'共 '+rows.length+' 項 · 依'+j.rank+'排序');return;}
     status('符合 '+rows.length+' 項 · '+row.name);
    }
   }
   if(id!==serial)return;
   await ctx.switchMode('compare');
   const message=warning;if(id===serial&&await ctx.load(j,row?.path,drop,()=>id===serial)){warning=message;
    matched=row;mark(j);
    if(pref.options.cache&&getPlan())snapshots.put(j,getPlan(),pref.options.limit);
    status('已比較 '+j.name+' · 請核對差異及目標，尚未寫入。');
   }
  }
  let pending,loading=false,cancelling=false,loadingJob,manual=pref.options.rememberSetup?pref.setupOpen:undefined;
  const viewport=()=>comp.querySelector('.zip-update-table-wrap');
  function captureReading(){
   const j=current();
   if(!j||j.mode!=='compare'||!getPlan()||!pref.options.position)return;
   reading.delete(j.id);
   reading.set(j.id,{...ctx.reading(),top:viewport().scrollTop,left:viewport().scrollLeft,outer:root.querySelector('.zip-update-scroll').scrollTop});
   if(reading.size>30)reading.delete(reading.keys().next().value);
  }
  function rememberFilter(){
   const value=by('filter').value,j=current();
   if(pref.options.strategy==='last')pref.lastFilter=value;
   if(pref.options.strategy==='job'&&j?.mode==='compare')pref.filters[j.id]=value;
   save();
  }
  const startLoading=j=>{
   const same=current()?.id===j.id&&!!getPlan();
   const start=performance.now(),cached=pref.options.cache&&j.type!==types[3]?snapshots.read(j):null;
   loadingJob=j;loading=true;cancelling=false;paint();
   main.classList.toggle('zu-pending',!same);comp.setAttribute('aria-busy','true');
   const oldTitle=title.textContent;
   title.textContent=j.name;
   const setPath=(btn,label,path)=>{btn.title=path;btn.querySelector('span').textContent=label+'　'+path;};
   setPath(src,'ZIP 來源',cached?base(cached.zip):j.mask||j.source);setPath(to,'目標',j.target);
   message.textContent='尋找 ZIP · '+j.name;meter.removeAttribute('value');
   history.clear();
   comp.inert=true;
   main.classList.toggle('zv-wait',!same&&!cached);
   if(cached&&!same)ctx.snapshot(cached,rules.filter(pref,j.id));
   if(same||cached)message.textContent+=' · 上次結果唯讀'+(!same&&cached.total>100?'（前 100 項）':'');
   const tick=()=>{
    const ms=performance.now()-start,stage=pref.options.delay?rules.stage(ms):Math.max(2,rules.stage(ms));
    loader.hidden=!stage;loader.dataset.stage=stage;
    time.textContent=stage===4?Math.floor(ms/1000)+' 秒':'';
   };
   tick();const timer=setInterval(tick,50);
   return ()=>{
    clearInterval(timer);main.classList.remove('zu-pending');comp.removeAttribute('aria-busy');
    loader.hidden=true;comp.inert=false;main.classList.remove('zv-wait');loadingJob=null;loading=false;
    title.textContent=oldTitle;refresh();
    if(cancelling&&!pending)status(getPlan()?'已取消切換，保留原比較結果。':'已取消比較。');
    cancelling=false;
   };
  };
  function busyControls(){
   if(!loading)return;
   for(const b of root.querySelectorAll('[data-compare-job],.zt-loading button'))b.disabled=false;
  }
  async function open(...args){
   if(loading){
    pending=args;++serial;loadingJob=args[0];main.classList.add('zv-wait','zu-pending');
    meter.removeAttribute('value');
    title.textContent=loadingJob.name;message.textContent='切換至 '+loadingJob.name;
    paint();busyControls();await command('cancel');return;}
   if(ctx.busy())return;
   captureReading();
   if(runner.isOpen())runner.hide();
   if(args[0].mode!=='compare')return runTask(()=>launch(...args));
   const finish=startLoading(args[0]);
   try{await runTask(()=>launch(...args));}
   finally{
    finish();
    if(pending){const next=pending;pending=null;await open(...next);}
    else if(pref.options.position&&current()?.id===args[0].id&&getPlan()){
     const pos=reading.get(args[0].id);
     if(pos&&pos.zip===getPlan().zipPath){
      ctx.restore(pos);viewport().scrollTop=pos.top;viewport().scrollLeft=pos.left;
      root.querySelector('.zip-update-scroll').scrollTop=pos.outer;
     }
    }
   }
  }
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
  top.append(ico('切換工作側欄','collapse',toggle),title,ico('切換臨時工作','down',e=>menu(e,[
   op('切換至臨時工作',()=>temporary('resume')),op('複製目前設定至臨時工作',()=>temporary('copy')),
   op('新增空白臨時工作',()=>temporary('blank')),op('另存為新工作',()=>edit())])),ico('編輯工作','edit',()=>edit(current())),hint,names);
  const setup=by('setup');
  const modePicker=document.getElementById('zip-workspace-mode');
  if(modePicker)modePicker.hidden=true;
  header.append(tools);tools.append(ico('重新整理','sync',()=>by('refresh').click()),ico('歷史紀錄與還原','clock',e=>history.quick(e)),
   ico('更多操作','more',e=>menu(e,[op('檔案比較',()=>by('file-compare').click()),
    ...['folder','file','archive','text'].map((v,i)=>op(['資料夾比較','一般檔案比較','ZIP 比較','文字比較'][i],()=>{modePicker.value=v;modePicker.dispatchEvent(new Event('change'));})),op('批次紀錄',runner.history),op('ZIP 工具設定',settings),op('還原打包版面尺寸',()=>document.getElementById('zip-create-reset-layout').click())])),
   sidebarToggle,runner.resume,split,add,fold);
  by('file-compare').hidden=true;
  modes.forEach((m,i)=>by('mode-'+m).prepend(window.workspace206.icon(['branch','download','box'][i])));
  const src=button('ZIP 來源','box',()=>by('choose').click(),'zj-location'),to=button('目標','folder',()=>by('target').click(),'zj-location');
  const expand=ico('展開位置','down',()=>{manual=setup.open=!setup.open;pref.setupOpen=manual;save();syncSetup();}),pin=ico('固定顯示位置','pin',()=>{manual=undefined;delete pref.setupOpen;pref.pin=!pref.pin;pin.classList.toggle('on',pref.pin);setup.open=pref.pin;save();});
  pin.classList.toggle('on',!!pref.pin);setup.open=!!pref.pin||!!manual;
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
  const more=ico('比較結果操作','more',e=>menu(e,[...['select-all','select-none','go-history'].map(id=>op(by(id).textContent,()=>by(id).click())),
   op((pref.compact!==false?'✓ ':'')+'壓縮單一路徑',()=>{pref.compact=pref.compact===false;save();ctx.redraw();}),
   op('只展開差異',()=>ctx.expandMatching('diff')),op('只展開已勾選',()=>ctx.expandMatching('checked'))]));
  const expandAll=ico('全部展開','down',()=>by('expand-all').click()),collapseAll=ico('全部收合','up',()=>by('collapse-all').click());
  for(const b of [expandAll,collapseAll])b.append(b.firstChild.cloneNode(true));
  bar.append(controls,density,make('i','zt-divider'),expandAll,collapseAll,more);
  function syncFilter(){
   for(const b of summary.querySelectorAll('.zj-count')){
    const on=b.classList.contains(by('filter').value);b.classList.toggle('on',on);
    b.setAttribute('aria-pressed',String(on));
   }
  }
  by('filter').addEventListener('change',()=>{syncFilter();rememberFilter();});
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
    const b=controls.querySelector('button');b.title=b.textContent;b.replaceChildren(window.workspace206.icon('branch'));b.className='zj-btn ico zip-review-open';
    b.setAttribute('aria-keyshortcuts','Alt+ArrowUp Alt+ArrowDown');
    b.title+=' · Alt + ↑ / ↓ 上一個或下一個未審查檔案';
    actions.append(b);controls.remove();
   }
   if(r){
    const text=state.textContent;
    const badge=make(controls?'button':'span','zj-badge '+r.status,text);
    if(controls){
     badge.type='button';badge.classList.add('zip-status-open');
     badge.title='查看差異';badge.setAttribute('aria-label',text+'，查看 '+r.name+' 差異');
     badge.onclick=e=>{e.stopPropagation();actions.querySelector('.zip-review-open')?.click();};
    }
    state.replaceChildren(badge);
    review.append(make('span','zj-badge '+(r.review?.kind||''),r.error||({current:'保留本機',incoming:'採用 ZIP',merged:'已合併'})[r.review?.kind]||(r.status==='changed'?'未審查':'—')));
    actions.append(ico('檔案操作','more',e=>{e.stopPropagation();menu(e,[...(r.status==='changed'?[{label:'審查決定',children:['保留本機','採用 ZIP','清除決定'].map((label,i)=>op(label,()=>runTask(()=>ctx.decide(r,['current','incoming',null][i]))))}]:[]),op('複製檔名',()=>copy(base(r.name))),op('複製相對路徑',()=>copy(r.relative)),op('複製目標路徑',()=>copy(destination)),op('開啟與定位…',()=>tr.dispatchEvent(new KeyboardEvent('keydown',{key:'ContextMenu'})))]);}));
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
  const profile=root.querySelector('.zip-create-profile');
  profile.hidden=true;
  const other=make('div','zj-names'),left=button('來源','box',()=>id(getMode()==='normal'?'batch-pick':'create-source').click(),'zj-location'),
    right=button('輸出','folder',()=>id(getMode()==='normal'?'batch-pick-target':'create-target').click(),'zj-location');
  const multi=button('批次選取','list',runner.selectAll),legacy=ico('舊設定遷移','clock',()=>runner.migrate().catch(e=>status(e.message,true)));
  other.append(runner.draft,left,window.workspace206.icon('next'),right,multi,legacy);
  id('create-quick-profile').hidden=true;
  for(const key of ['create-profiles','create-quick-profile'])id(key).addEventListener('change',()=>{active.create=null;});
  const captureDraft=()=>{if(getMode()==='create'&&current())runner.saveDraft();};
  by('create').addEventListener('input',e=>{if(e.target.matches('#zip-create-include,#zip-create-exclude,#zip-create-filename,#zip-create-timestamp'))captureDraft();});
  by('create').addEventListener('change',()=>queueMicrotask(captureDraft));
  const observeDraft=new MutationObserver(captureDraft);
  for(const k of ['create-source-path','create-target-path'])observeDraft.observe(id(k),{childList:true});
top.append(other);
  function locations(){
   const mode=getMode();other.hidden=mode==='compare';names.hidden=!other.hidden;
   if(other.hidden)return;
   const normal=mode==='normal',v=(normal?batch:creator).capture();
   multi.hidden=legacy.hidden=normal;runner.draftButtons();
   left.title=normal?'已加入 '+v.paths.length+' 個 ZIP':'來源　'+(v.source||'選擇資料夾');
   right.title=(normal?'解壓至':'輸出')+'　'+(v.target||'選擇資料夾');
   for(const b of [left,right])b.querySelector('span').textContent=b.title;
  }
  const watcher=new MutationObserver(locations);
  for(const k of ['batch-count','batch-target-path','create-source-path','create-target-path'])watcher.observe(id(k),{childList:true,subtree:true});
  by('latest').hidden=by('refresh').hidden=true;
  function syncSelection(rows,selected,busy){
   locations();
   for(const b of [expandAll,collapseAll])b.disabled=busy||b.classList.contains('zs-off');
   const count=rows.filter(r=>selected.has(r.id)).length;
   all.disabled=busy||!rows.length;all.checked=count>0&&count===rows.length;all.indeterminate=count>0&&count<rows.length;
  }
  function refresh(data=getData(),mode=getMode(),plan=getPlan(),selected,b=busy){
   busy=b;if(mode!=='create'&&runner.isOpen())runner.hide();saved=data.savedTargets||[];layout();paint();
   if(!plan)onlyLabel='目標獨有';
   const j=current();title.textContent=j?.name||'臨時工作';title.title=title.textContent;hint.textContent=j?(mode==='compare'?[j.type,j.type===types[1]?j.mask:'',j.rank].filter(Boolean).join(' · '):j.target):'';
   split.hidden=mode!=='compare';syncFold();locations();
   title.title=[title.textContent,hint.textContent].filter(Boolean).join(' · ');
   by('apply').hidden=!plan;by('preview').hidden=!data.selected.zipPath;
   by('preview').textContent=plan?'重新比較':'開始比較';root.dataset.zjMode=mode;
   tools.querySelector('[aria-label=重新整理]').hidden=mode!=='compare';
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
   if(plan)summary.append(button(onlyLabel,'folder',()=>{
    panel.open=!panel.open;
    if(panel.open&&!by('target-only-page').textContent)by('target-only-refresh').click();
   },'zj-only'));
   summaryText.classList.toggle('zj-brief',Boolean(plan));
   if(selected&&mode==='compare')by('apply').title='已選 '+selected.size+' 項';
  }
  document.addEventListener('keydown',e=>{
   if(root.classList.contains('hidden')||document.querySelector('dialog[open]'))return;
   if(e.key==='Escape'&&drawer){drawer=false;layout();}
   if(e.key==='Escape'&&waiting){waiting=null;status('已取消等待 ZIP');}
   if(busy||!e.altKey)return;
   if(e.code==='KeyB'){e.preventDefault();toggle();}
   if(e.code==='KeyQ'&&getMode()==='compare'){e.preventDefault();quick();}
  });

  const panel=by('target-only-panel'),loader=make('section','zt-loading'),message=make('strong'),meter=make('progress');
  let onlyLabel='目標獨有';
  const countObserver=new MutationObserver(()=>{onlyLabel=summary.querySelector('.zj-only span')?.textContent||'目標獨有';});
  countObserver.observe(by('target-only-status'),{childList:true});
  loader.hidden=true;loader.setAttribute('role','status');
  const time=make('small');
  loader.append(message,time,meter,button('取消比較','x',()=>{pending=null;by('cancel').click();}));
  main.append(panel);main.querySelector('.zip-update-scroll').before(loader);
  const grip=make('div','zt-grip'),caption=make('div','zt-caption');
  caption.append(make('strong','','目標獨有檔案（唯讀）'),ico('關閉目標獨有檔案','x',()=>panel.open=false));
  panel.querySelector('summary').after(grip,caption);
  const resize=w=>{pref.extraWidth=Math.max(360,Math.min(800,w));main.style.setProperty('--extra-width',pref.extraWidth+'px');};
  resize(Number(pref.extraWidth)||440);
  grip.onpointerdown=e=>grip.setPointerCapture(e.pointerId);
  grip.onpointermove=e=>{if(grip.hasPointerCapture(e.pointerId))resize(main.getBoundingClientRect().right-e.clientX);};
  grip.onpointerup=save;grip.ondblclick=()=>{resize(440);save();};
  panel.ontoggle=()=>{main.classList.toggle('zt-side',panel.open);if(!panel.open)summary.querySelector('.zj-only')?.focus({preventScroll:true});};
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&panel.open&&!document.querySelector('dialog[open]'))panel.open=false;});
  const field=by('target-name'),star=by('save-target'),remove=by('forget-target');
  field.hidden=remove.hidden=true;
  star.after(ico('管理目標位置','more',e=>menu(e,[op('設定常用位置名稱',()=>{
   field.hidden=false;field.focus();field.select();
  }),op('從常用位置移除',()=>remove.click())])));
  star.addEventListener('click',()=>field.hidden=true);
  const empty=make('div','zs-empty'),info=make('div','zs-strip'),selection=make('div','zs-strip');
  comp.append(empty);bar.after(info,selection);
  function failure(j,message){
   missing={j,message};status(message,true);
   if(getPlan()||getMode()!=='compare')choose(j,[],message);
   else setup.open=false;
  }
  function prompt(icon,heading,text,actions){
   const orb=make('div','zs-orb'),row=make('div','zs-actions');
   orb.append(window.workspace206.icon(icon));row.append(...actions);
   const center=make('div','zs-center');center.append(orb,make('h3','',heading),make('p','',text),row);return center;
  }
  function scene(hasRows,lastPage,folders,opened,highlight,check,clear){
   const plan=getPlan(),{zipPath:zip,target}=getData().selected;
   const same=plan?.rows.length&&plan.rows.every(r=>r.status==='same')&&!query.value&&by('filter').value==='changes';
   const first=!plan&&(!zip||!target||missing);
   const blank=first||!hasRows;
   comp.classList.toggle('zs-blank',!!blank);
   comp.classList.toggle('zs-initial',!!first||!!same&&!hasRows);
   comp.querySelector('.zip-update-pager').hidden=!lastPage;
   info.hidden=!plan||!warning;info.textContent=warning;
   expandAll.hidden=collapseAll.hidden=!!pref.flat||!folders;
   expandAll.classList.toggle('zs-off',opened===folders);
   collapseAll.classList.toggle('zs-off',!opened);
   if(!info.hidden&&current())info.append(button('調整條件','edit',()=>edit(current())));
   selection.hidden=highlight.size<=1||blank;
   bar.classList.toggle('zt-replaced',!selection.hidden);
   selection.replaceChildren(make('strong','','已選取 '+highlight.size+' 列'),button('僅勾選所選','check',()=>check('only')),ico('取消選取','x',clear));
   empty.hidden=!blank;if(!blank)return;
   const pick=button('選擇 ZIP','folder',()=>by('choose').click(),'primary');
   const reset=()=>{query.value='';by('filter').value='all';by('filter').dispatchEvent(new Event('change'));};
   let content;
   if(missing&&!plan){
    const {j,message}=missing;
    content=prompt('search',message,[j.source,j.mask].join(' · '),[button('重試','sync',()=>open(j,'quick'),'primary'),button('手動選擇','folder',()=>open(j,'choose')),button('調整條件','edit',()=>edit(j))]);
   }else if(!zip){
    const actions=[pick,button('展開位置','down',()=>{setup.open=true;syncSetup();setup.scrollIntoView({block:'nearest'});})];
    if(target)actions.push(button('比較最新 ZIP','play',quick));
    content=prompt('branch','選擇 ZIP 開始比較',target?'已選擇目標 '+target+'。拖放 ZIP 到此處即可預覽差異。':'拖放 ZIP 到此處，或開啟已儲存的工作。\n比較只會預覽差異，確認套用後才會寫入。',actions);
    const jobs=[...new Set([...pref.recent.map(id=>pref.jobs.find(j=>j.id===id)),...pref.jobs])].filter(j=>j?.mode==='compare').slice(0,3);
    if(jobs.length){const row=make('div','zs-actions zs-recent','快速開啟');row.append(...jobs.map(j=>button(j.name,'clock',()=>open(j))));content.append(row);}
   }else if(!target)content=prompt('folder','選擇目標資料夾',base(zip),[button('選擇目標','folder',()=>by('target').click(),'primary'),pick]);
   else if(!plan)content=prompt('box','準備比較',base(zip),[button('開始比較','play',()=>by('preview').click(),'primary')]);
   else if(same)content=prompt('check','所有檔案內容相同','已比較 '+plan.rows.length+' 個檔案，無需更新。',[button('顯示全部檔案','list',reset),button('重新比較','sync',()=>by('preview').click())]);
   else if(!plan.rows.length)content=prompt('search','沒有可比較的檔案','請檢查排除條件及 ZIP 根目錄。',[pick,button('調整條件','edit',()=>edit(current()))]);
   else content=prompt('search','目前篩選沒有符合的檔案','共有 '+plan.rows.length+' 個檔案，請調整搜尋或篩選條件。',[button('清除搜尋與篩選','reset',reset,'primary'),button('顯示全部','list',reset)]);
   empty.replaceChildren(content);
  }
  const queueEmpty=make('div','zs-empty');
  queueEmpty.append(prompt('download','加入要解壓的 ZIP','拖放一個或多個 ZIP，或從清單與 Everything 追蹤加入。',[button('加入 ZIP','plus',()=>addZip.click(),'primary')]));
  id('batch-source-table').before(queueEmpty);
  function syncQueue(){queueEmpty.hidden=!!batch.capture().paths.length;queueSearch.hidden=!queueEmpty.hidden;id('batch-source-table').hidden=!queueEmpty.hidden;}
  new MutationObserver(syncQueue).observe(queueBody,{childList:true});syncQueue();


  by('mode-create').addEventListener('click',()=>{if(runner.isOpen())runner.hide();});
  const history=window.zipHistory.mount({ctx,main,rail,header,comp,by,make,button,ico,op,menu,command,copy,pref,save,current,base,status,
   reset:()=>{snapshots.clear();reading.clear();}});
  by('filter').value=rules.filter(pref);if(pref.flat)ctx.flat(true);refresh();
  return {history,jobName:()=>loadingJob?.name||current()?.name,
   riskActions:box=>{
    box.append(button('另選 ZIP','folder',()=>current()?open(current(),'choose'):by('choose')?.click()));
    if(current())box.append(button('編輯規則','edit',()=>edit(current())));
   },
   refresh,allow,mismatch,scene,isLoading:()=>loading,options:()=>pref.options,filter:(j,existing)=>rules.filter(pref,j?.id||current()?.id,existing),linked:()=>pref.linked,compact:()=>pref.compact!==false,decorate,syncSelection,cancelWait:()=>{waiting=null;},hasJob:()=>!!current(),pinned:()=>pref.pin,activeCompare:()=>current()?.mode==='compare',latest:()=>launch(current(),'quick'),
   applied:r=>{history.tag(r);snapshots.clear();reading.clear();if(current()&&matched&&r.status==='completed'){current().last=matched;save();}},
   busyControls,stopLoading(){
    if(!loading)return false;
    pending=null;++serial;cancelling=true;
    message.textContent='正在取消比較…';status(message.textContent);
    return true;
   },position:j=>pref.pin||(manual??!j.collapse),showSetup(){manual=setup.open=true;syncSetup();},
   progress(v){
    runner.progress(v);
    if(loading&&!pending){meter.max=Math.max(1,v.total||1);meter.value=v.current||0;message.textContent=(v.phase==='compare'?'比較內容':'讀取 ZIP')+' '+v.current+'／'+v.total+' · '+(v.name||'');}
   },detach(){missing=null;warning='';active.compare=null;matched=null;waiting=null;},
   drop(file){if(!waiting)return false;const job=waiting;waiting=null;open(job,'drop',null,file);return true;},
   collapse(){if(!pref.pin&&!manual)setup.open=false;}
  };
 }
 window.zipWorkspace={mount};
})();
