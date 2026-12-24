'use strict';
// Batch membership is independent of the active editor and its saved job.
window.zipRunner=({main,list,tools,root,pref,make,button,ico,dialog,menu,op,save,paint,refresh,command,creator,copy,status,current,getMode,showCreate,edit})=>{
 const board=make('section','zs-board'),resume=button('批次結果','list',show);
 board.setAttribute('aria-label','批次建立 ZIP');
 main.append(board);board.hidden=resume.hidden=true;tools.append(resume);
 pref.drafts??={};pref.groups??=[];pref.packHistory??=[];
 let selected=new Set(),anchor,rows=[],running=false,stop=false,activeRow,revision=0;
 let output={mode:0,path:''},failedOnly=false;
 const rules=window.zipPreferences,modeNames=rules.modes;
 let batchQuery='';
 let locationError='',elapsed=0,completed='',started=0;
 const parent=file=>file.slice(0,Math.max(file.lastIndexOf('/'),file.lastIndexOf('\\'))+1);
 const directories=files=>[...new Set(files.map(parent))];
 const common=dirs=>output.mode?output.path:dirs.length===1?dirs[0]:'';
 const seconds=ms=>(ms/1000).toFixed(2)+' 秒';
 const mb=n=>n<1024?n+' B':n<1048576?(n/1024).toFixed(2)+' KB':(n/1048576).toFixed(2)+' MB';
 function remember(){
  if(pref.options.remember)pref.output={...output};
  save();
 }
 async function validLocation(epoch){
  if(!output.mode)return true;
  try{await command('job-check-target',output.path);if(epoch===revision)locationError='';}
  catch{
   if(epoch===revision){locationError='輸出位置無法使用，請重新選擇資料夾。';draw();}
   return false;
  }
  return epoch===revision;
 }
 function split(label,key,run,items){
  const box=make('div','zj-split'),arrow=ico(label+'選單','down',e=>menu(e,items));
  arrow.setAttribute('aria-haspopup','menu');box.append(button(label,key,run),arrow);return box;
 }
 function configure(policy){
  output=rules.policy(pref,policy);failedOnly=false;locationError='';completed='';elapsed=0;++revision;
  for(const row of rows){
   const config={...row.original};
   if(output.mode)config.target=output.path;
   if(output.mode===2)config.batchSubfolder=row.name;
   Object.assign(row,{config,path:'',percent:0,state:'待執行',note:'',count:null});
  }
 }
 const invoke=(key,arg)=>command(key,arg).catch(err=>status(err.message,true));
 const fields=['source','target','include','exclude','filename','timestamp'];
 const find=id=>pref.jobs.find(j=>j.mode==='create'&&j.id===id);
 const effective=j=>({...j,...pref.drafts[j.id]});
 const visible=()=>Array.from(list.querySelectorAll('[data-pack]'),el=>el.dataset.pack);
 const jobs=()=>[...selected].map(find).filter(Boolean);
 const saveDraft=()=>{
  const j=current();if(!j||j.mode!=='create')return;
  const data=creator.capture();
  if(fields.every(k=>data[k]===j[k]))delete pref.drafts[j.id];
  else pref.drafts[j.id]=Object.fromEntries(fields.map(k=>[k,data[k]]));
  save();draftButtons();paint();
 };
 const draft=make('div','zs-draft');
 function commitJob(){
  const j=current();
  if(!j||j.mode!=='create'||running)return;
  const data=creator.capture();
  if(!data.filename.trim()||!data.include.trim())return status('請檢查檔名與包含規則',true);
  const before={...j},changes=Object.fromEntries(fields.map(k=>[k,data[k]]));
  Object.assign(j,changes);delete pref.drafts[j.id];
  if(save()===false){Object.assign(j,before);pref.drafts[j.id]=changes;draftButtons();return;}
  refresh();status('✓ 已儲存工作 · '+j.name);
 }
 const label=make('small','','草稿'),commit=button('儲存工作','save',commitJob);
 commit.title='儲存工作（Ctrl + S）';
 const revert=ico('放棄修改並還原已儲存版本','reset',async()=>{
  const j=current();if(!j||!confirm('放棄目前修改並還原已儲存版本？'))return;
  await creator.loadJob(j);delete pref.drafts[j.id];refresh();
 });
 draft.append(label,commit,revert,ico('另存工作','copy',()=>edit(effective(current()),true)));
 function draftButtons(){
  const j=current();draft.hidden=!j||j.mode!=='create';
  label.hidden=commit.hidden=revert.hidden=!j||!pref.drafts[j.id];
 }
 document.addEventListener('keydown',e=>{
  if(e.defaultPrevented||e.isComposing||!(e.ctrlKey||e.metaKey)||e.key.toLowerCase()!=='s'||
    !root.getClientRects().length||document.querySelector('dialog[open]')||!board.hidden||draft.hidden||commit.hidden)return;
  e.preventDefault();if(!e.repeat)commitJob();
 });
 function hide(){board.hidden=true;main.classList.remove('zs-active');resume.hidden=!rows.length;selected.clear();paint();}
 function show(){
  if(!rows.length)return;
  showCreate();board.hidden=false;resume.hidden=true;main.classList.add('zs-active');
  selected=new Set(rows.map(r=>r.id));paint();draw();
 }
 function select(ids,policy){
  if(running){show();status('已有批次執行中');return false;}
  const items=[...new Set(ids)].map(find).filter(Boolean);
  if(!items.length){hide();status('請先展開「建立 ZIP」並選取工作');return false;}
  ++revision;batchQuery='';
  rows=items.map(j=>({id:j.id,name:j.name,original:effective(j),state:'待執行',draft:!!pref.drafts[j.id],percent:0}));
  configure(policy);show();return true;
 }
 function click(e,j,load){
  if(j.mode!=='create'||!(e.ctrlKey||e.shiftKey||e.metaKey)){
   anchor=j.mode==='create'?j.id:null;hide();load();return;
  }
  const ordered=visible();
  if(!selected.size&&ordered.includes(anchor))selected.add(anchor);
  selected=window.zipJobs.select(ordered,selected,anchor,j.id,e);
  if(!e.shiftKey||!anchor)anchor=j.id;
  select(selected,board.hidden?undefined:output);
 }
 function group(ids,existing){
  const d=dialog('儲存批次群組'),field=make('input');field.placeholder='群組名稱';field.value=existing?.name||'';field.maxLength=80;
  d.body.append(field,make('p','',ids.map(id=>find(id)?.name).filter(Boolean).join(' · ')));
  d.foot.append(button('儲存','save',()=>{
   const name=field.value.trim();if(!name||pref.groups.some(g=>g!==existing&&g.name===name)){d.error.textContent='請輸入不重複的群組名稱';return;}
   if(existing)existing.name=name;else pref.groups.push({name,ids:[...ids],output:board.hidden?undefined:{...output}});
   d.close();paint();
  },'primary'));field.focus();
 }
 function renderGroup(g){
  const el=make('div','zj-item'),manage=e=>menu(e,[op('批次建立 ZIP',()=>{if(select(g.ids,g.output))run();}),op('重新命名',()=>group(g.ids,g)),op('移除群組',()=>{pref.groups=pref.groups.filter(x=>x!==g);paint();})]);
  el.append(button(g.name,'grid',()=>select(g.ids,g.output)),ico('管理群組','more',manage));el.oncontextmenu=manage;list.append(el);
 }
 function context(e,j,single){
  if(j.mode!=='create')return menu(e,single);
  if(running)return menu(e,[op('查看批次進度',show),...single]);
  if(!selected.has(j.id)){
   selected=new Set([j.id]);anchor=j.id;
   if(!board.hidden)select(selected,output);
   else for(const el of list.querySelectorAll('[data-pack]'))el.classList.toggle('on',el.dataset.pack===j.id);
  }
  const ids=[...selected],n=ids.length;
  const policy=board.hidden?undefined:output;
  menu(e,[op('批次建立 ZIP（'+n+'）',()=>{if(select(ids,policy))run();}),op('預覽所選工作',()=>{if(select(ids,policy))preview();}),op('另存批次群組…',()=>group(ids)),
   op('釘選所選工作',()=>{jobs().forEach(j=>j.pin=true);paint();}),
   {label:'複製所選',children:[op('工作名稱',()=>copy(jobs().map(j=>j.name).join('\n'))),op('輸出位置',()=>copy(jobs().map(j=>effective(j).target).join('\n')))]},
   ...(n===1?single:[]),op('取消選取',hide)]);
 }
 function keys(e){
  if(root.classList.contains('hidden')||document.querySelector('dialog[open]')||e.target.closest('input,select,textarea,[contenteditable=true]'))return;
  if(board.hidden&&!e.target.closest('[data-pack]')&&!(getMode()==='create'&&anchor))return;
  if(e.key==='Escape'&&!document.getElementById('favorite-context-menu')?.getClientRects().length){anchor=null;hide();}
  else if(e.ctrlKey&&e.key.toLowerCase()==='a')select(visible(),board.hidden?undefined:output);
  else if(e.ctrlKey&&e.key==='Enter'){if(!running&&(!board.hidden||select(selected.size?selected:[anchor])))run();}
  else return;
  e.preventDefault();e.stopPropagation();
 }
 document.addEventListener('keydown',keys,true);
 const pathFor=(r,n)=>r.config.target.replace(/[\\/]+$/,'')+[...(r.config.batchSubfolder?[r.config.batchSubfolder]:[]),n].map(part=>(r.config.target.includes('\\')?'\\':'/')+part).join('');
 async function preview(){
  const epoch=++revision;
  if(!await validLocation(epoch)||epoch!==revision)return;
  completed='';elapsed=0;
  for(const r of rows){
   if(epoch!==revision||running)return;
   Object.assign(r,{path:'',count:null,percent:0,note:'',state:'預覽中'});
   try{
    const plan=await command('create-preview',r.config);
    if(epoch!==revision)return;
    Object.assign(r,{path:pathFor(r,plan.filename),count:plan.files.length,size:plan.totalSize,state:'預覽',note:plan.renamed?'同名將編號':''});
    if(rows.some(x=>x!==r&&x.path?.toLowerCase()===r.path.toLowerCase()))r.note='同名將編號';
   }catch(err){r.state='失敗';r.note=err.message;}
   if(epoch===revision)draw();
  }
 }
 function progress(v){
  if(!activeRow||v.phase!=='create')return;
  activeRow.percent=Math.min(99,Math.round(100*v.current/Math.max(1,v.total)));
  const bar=activeRow.bar;if(bar)bar.value=activeRow.percent;
  if(activeRow.label)activeRow.label.textContent='執行中 '+activeRow.percent+'%';
 }
 async function run(items=rows){
  if(running||!items.length)return;
  const epoch=++revision;
  if(!await validLocation(epoch)||epoch!==revision||running)return;
  started=performance.now();completed='';elapsed=0;
  const outputs=new Set(rows.filter(x=>x.state==='成功').map(x=>x.path));
  pref.previousPack={ids:rows.map(r=>r.id),output:{...output}};
  failedOnly=false;++revision;running=true;stop=false;resume.querySelector('span').textContent='批次執行中';
  for(const r of items)Object.assign(r,{state:'待執行',percent:0,note:'',count:null,size:null,path:''});
  try{
   for(const r of items){
    if(stop){r.state='已停止';continue;}
    r.state='執行中';activeRow=r;draw();const begin=performance.now();
    try{
     const prior=[...outputs];
     const result=await command('create-run',{...r.config,batchOutputs:prior});
     if(!result.previewOnly)outputs.add(result.path);
     Object.assign(r,{state:result.previewOnly?'模擬完成':'成功',path:result.path,raw:result.originalSize,size:result.size,count:result.count,percent:100,note:result.renamed?'已自動編號':''});
    }catch(err){r.state='失敗';r.note=err.message;}
    r.elapsed=performance.now()-begin;
   }
  }finally{
   elapsed=performance.now()-started;completed=new Date().toLocaleString();
   activeRow=null;running=false;resume.querySelector('span').textContent='批次結果';
   window.zipHistory?.record('批次建立',items.map(r=>({relative:r.path||r.job?.name||r.config?.filename||'ZIP',jobId:r.id,jobName:r.name,count:r.count,state:r.state,error:r.note,size:r.size})),output.path);
   pref.packHistory.unshift({time:new Date().toLocaleString(),report:report()});pref.packHistory.length=Math.min(15,pref.packHistory.length);
   save();draw();status('批次完成 · '+summary());
   const dirs=directories(rules.summary(items).files);
   if(pref.options.autoOpen&&dirs.length&&common(dirs))await invoke('job-open',common(dirs));
  }
 }
 function summary(){return ['成功','失敗','已停止','模擬完成'].map(k=>[k,rows.filter(r=>r.state===k).length]).filter((a,i)=>i<2||a[1]).map(x=>x.join(' ')).join(' · ');}
 function report(){
  const cell=v=>String(v??'').replace(/[\r\n\t]/g,' ').replace(/^(\s*[=+@-])/,"'$1");
  return [['工作','狀態','輸出','檔案','大小 (bytes)','備註'],...rows.map(r=>[r.name,r.state,r.path||r.config.target,r.count,r.size,r.note])].map(x=>x.map(cell).join('\t')).join('\n');
 }
 function history(){
  const d=dialog('批次紀錄');
  if(!pref.packHistory.length)d.body.append('尚無執行紀錄');
  for(const h of pref.packHistory){const details=make('details');details.append(make('summary','',h.time),make('pre','zs-report',h.report),button('複製','copy',()=>copy(h.report)));d.body.append(details);}
 }
 function draw(){
  const bar=make('div','zs-line'),panel=make('div','zs-panel'),actions=make('div','zs-line'),foot=make('div','zs-line');
  bar.append(ico('返回單一工作','back',hide),make('strong','','批次建立 ZIP'),make('span','zs-count','已選 '+rows.length+' 項'),make('i'),button('儲存群組','save',()=>group(rows.map(r=>r.id))),button('批次紀錄','clock',history));
  const exportRows=()=>{
   const a=make('a');a.download='ZIP-batch.tsv';a.href=URL.createObjectURL(new Blob(['\\ufeff'+report()],{type:'text/tab-separated-values'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
  };
  const totals=rules.summary(rows),files=totals.files,dirs=directories(files),base=common(dirs);
  const detail=make('span','zu-summary',summary()+(files.length?' · '+totals.count.toLocaleString()+' 個檔案 · '+mb(totals.size):''));
  if(completed)detail.title='完成時間 '+completed+' · '+seconds(elapsed)+(totals.raw?' · 原始大小 '+mb(totals.raw)+' · 壓縮後 '+mb(totals.size)+' · 壓縮率 '+(100*totals.size/totals.raw).toFixed(1)+'%':'');
  actions.append(make('strong','',running?'正在依序打包':completed?'執行結果':'工作預覽'),detail,make('i'));
  const location=make('div','zs-line zt-out'),policy=make('select');
  policy.setAttribute('aria-label','批次輸出方式');
  modeNames.forEach((label,i)=>policy.add(new Option(label,String(i))));
  policy.selectedIndex=output.mode;policy.disabled=running;
  const choose=async(mode,force=false)=>{
   const epoch=revision;
   const path=mode?(!force&&output.path||await invoke('job-folder')):'';
   if(epoch!==revision||running)return;
   if(mode&&!path){policy.selectedIndex=output.mode;return;}
   configure({mode,path});remember();draw();
  };
  policy.onchange=()=>choose(policy.selectedIndex);
  location.append(make('strong','','輸出位置'),policy,make('span','',output.path||'沿用各工作設定'),make('i'));
  location.querySelector('span').title=output.path;
  const rememberLabel=make('label','zu-remember'),memory=make('input');memory.type='checkbox';memory.checked=pref.options.remember;memory.disabled=running;
  memory.onchange=()=>{pref.options.remember=memory.checked;remember();};
  rememberLabel.append(memory,'記住設定');location.append(rememberLabel);
  if(locationError)location.append(make('span','zs-bad',locationError));
  if(!running){
   if(output.mode)location.append(button('更換位置','folder',()=>choose(output.mode,true)));
   location.append(button('預覽打包','search',()=>preview()));
   if(pref.previousPack)location.append(button('載入上次批次','clock',()=>select(pref.previousPack.ids,pref.previousPack.output)));
  }
  const notice=make('div','zs-notice');
  notice.hidden=true;notice.setAttribute('role','status');
  if(files.length){
   let opening=false;
   const show=async(path,group)=>{
    if(opening)return;
    opening=true;notice.hidden=true;
    try{
     if(!pref.options.selectOutputs)return await invoke('job-open',path);
     const result=await invoke('create-reveal',{root:path,files:group});
     if(result&&(result.background||result.missing||!result.selected)){
      const notes=[];
      if(result.missing)notes.push('找不到 '+result.missing+' 個 ZIP');
      if(!result.selected)notes.push('未能確認完整選取');
      if(result.background)notes.push('請查看工作列中的檔案總管');
      notice.textContent=notes.join(' · ');notice.hidden=false;
      notice.title=result.reason||'';
     }
    }catch(error){notice.textContent=error.message;notice.hidden=false;}
    finally{opening=false;}
   };
   const revealDir=path=>show(path,files.filter(f=>parent(f)===path));
   const locations=[...(base?[op('僅開啟資料夾',()=>invoke('job-open',base))]:[]),...(base?[op('開啟共同輸出位置',()=>show(base,files))]:[]),
    ...dirs.map(path=>op(path,()=>revealDir(path))),
    op('複製所有輸出位置',()=>copy(dirs.join('\n'))),op('開啟所有輸出資料夾',async()=>{
     if(dirs.length>5&&!confirm('開啟 '+dirs.length+' 個資料夾？'))return;
     for(const path of dirs)await revealDir(path);
    })];
   const copyFiles=()=>invoke('create-copy',files);
   actions.append(split('開啟輸出位置','folder',e=>base?show(base,files):menu(e,locations),locations),
    split('複製 ZIP','copy',copyFiles,[op('複製 ZIP 檔案',copyFiles),op('複製完整路徑',()=>copy(files.join('\n'))),
     op('複製檔案名稱',()=>copy(files.map(f=>f.slice(parent(f).length)).join('\n'))),op('複製結果摘要',()=>copy(detail.textContent))]));
  }
  actions.append(ico('批次結果操作','more',e=>menu(e,[op('複製結果',()=>copy(report())),op('匯出 TSV',exportRows),op('批次紀錄',history),
   ...(completed?[op('詳細統計',()=>{const d=dialog('批次統計');d.body.append(make('p','',detail.textContent),make('p','',detail.title));})]:[])])));
  if(!running&&rows.some(r=>r.state==='失敗'))actions.append(button(failedOnly?'顯示全部':'只看失敗','filter',()=>{failedOnly=!failedOnly;draw();}));
  const wrap=make('div','zs-scroll'),table=make('table'),head=table.createTHead().insertRow();
  for(const h of ['工作',running?'進度':'執行狀態','輸出路徑','檔案','操作'])head.append(make('th','',h));
  const body=table.createTBody();
  const search=make('input','zs-query'),matches=make('small');
  search.type='search';search.placeholder='搜尋工作或輸出';search.value=batchQuery;
  search.setAttribute('aria-label',search.placeholder);
  function filterBatch(){
   batchQuery=search.value;
   const term=batchQuery.trim().toLocaleLowerCase();
   let count=0;
   for(const row of body.rows){
    row.hidden=!!term&&!(row.textContent+' '+row.cells[2].title).toLocaleLowerCase().includes(term);
    if(!row.hidden)count++;
   }
   matches.textContent=term?count+' ／ '+body.rows.length+' 項':'';
  }
  search.oninput=filterBatch;
  const box=make('div','zs-find');
  box.append(window.workspace206.icon('search'),search);
  bar.insertBefore(box,bar.querySelector('i'));bar.insertBefore(matches,box.nextSibling);

  for(const r of rows){
   if(failedOnly&&r.state!=='失敗')continue;
   const tr=body.insertRow(),name=tr.insertCell(),prog=tr.insertCell(),dest=tr.insertCell(),count=tr.insertCell(),act=tr.insertCell();
   name.append(make('b','',r.name),make('small','',r.config.source));name.title=r.config.source;
   r.bar=make('progress');r.bar.max=100;r.bar.value=r.percent;
   r.label=make('span','zu-state',(r.state==='成功'?'✓ ':r.state==='失敗'?'× ':'')+r.state);
   r.label.dataset.state=r.state;prog.append(r.label);
   if(r.state==='執行中'){r.label.textContent+=' '+r.percent+'%';prog.append(r.bar);}
   else if(['成功','模擬完成','失敗'].includes(r.state)&&r.elapsed!=null)prog.append(make('small','',seconds(r.elapsed)));
   dest.title=r.path||pathFor(r,r.config.filename.replace(/\.zip$/i,'')+(r.config.timestamp?'_日期時間':'')+'.zip');
   dest.append(make('div','',dest.title),make('small','zs-bad',[r.draft?'使用草稿':'',r.note].filter(Boolean).join(' · ')));
   if(r.state==='成功'){
    const folder=parent(r.path),open=()=>invoke('create-open',r.path),showFile=()=>invoke('create-locate',r.path),browse=()=>invoke('job-open',folder);
    dest.replaceChildren(button(r.path.slice(folder.length),'',open,'zt-link'),...(output.mode&&dirs.length===1&&!locationError&&output.path.replace(/[\\/]+$/,'')===folder.slice(0,-1)?[]:[button(folder,'',browse,'zt-link zt-path')]));
    tr.oncontextmenu=e=>menu(e,[op('開啟 ZIP',open),op('在資料夾顯示',showFile),op('開啟輸出位置',browse),op('複製路徑',()=>copy(r.path))]);
    if(r.note)dest.append(make('small','',r.note));
   }
   window.zipGlyph?.(dest.firstChild,r.path||r.config.filename);
   if(r.note)dest.title+='\n'+r.note;
   if(r.count!=null)count.append(r.count+' 個',make('small','',r.size<1048576?(r.size/1024).toFixed(1)+' KB':(r.size/1048576).toFixed(2)+' MB'));else count.append('—');
   act.append(ico('複製路徑','copy',()=>copy(r.path||r.config.target)));
   if(r.state==='成功')act.append(ico('在資料夾顯示','folder',()=>command('create-locate',r.path).catch(err=>status(err.message,true))));
   if(r.state==='失敗'&&!running)act.append(ico('重試','sync',()=>run([r])));
  }
  wrap.append(table);panel.append(actions,notice,wrap,make('p','','Ctrl 點選可增減工作，Shift 可連選。右鍵可直接執行。每項會獨立打包，同名時自動編號。'));
  foot.append(make('strong','',stop&&running?'完成目前工作後停止':completed?'耗時 '+seconds(elapsed):summary()),make('i'));
  if(running)foot.append(button('背景執行','down',hide),button('停止佇列','x',()=>{stop=true;draw();}));
  else{
   foot.append(button('取消選取','x',hide));
   const failures=rows.filter(r=>r.state==='失敗');
   const partial=completed&&failures.length>0&&failures.length<rows.length;
   if(partial)foot.append(button('再次建立全部','play',()=>run()));
   const caption=!completed?'批次建立 ZIP':partial?'重試失敗項目':failures.length?'重新執行':'再次建立';
   foot.append(button(caption+'（'+(partial?failures.length:rows.length)+'）',partial?'sync':'play',()=>run(partial?failures:rows),'primary'));
  }
  const scroll=board.querySelector('.zs-scroll')?.scrollTop||0;
  filterBatch();board.replaceChildren(bar,location,panel,foot);wrap.scrollTop=scroll;
 }
 async function migrate(){
  const profiles=await command('create-profiles'),d=dialog('匯入舊打包設定');
  d.body.append(make('p','','保留舊打包設定及常用位置。重複名稱自動編號。'));
  for(const p of profiles)d.body.append(make('p','',p.name+(pref.jobs.some(j=>j.legacy===p.id)?' · 已匯入':'')));
  if(!profiles.length)d.body.append('沒有舊打包設定。');
  d.foot.append(button('管理舊設定','gear',()=>{d.close();document.querySelector('.zip-create-profile').hidden=false;}),
   button('撤銷上次匯入','reset',()=>{
    const ids=pref.imported||[];
    if(ids.length&&!confirm('撤銷後將移除上次匯入的工作及其編輯，保留原打包設定。'))return;
    pref.jobs=pref.jobs.filter(j=>!ids.includes(j.id));pref.imported=[];d.close();refresh();
   }),button('匯入設定','plus',()=>{
    const ids=[];
    for(const p of profiles){
     if(pref.jobs.some(j=>j.legacy===p.id))continue;
     let name=p.name,k=1;while(pref.jobs.some(j=>j.name===name))name=p.name+' ('+(++k)+')';
     const id=crypto.randomUUID();pref.jobs.push({...p,id,name,legacy:p.id,group:'',mode:'create'});ids.push(id);
    }
    if(ids.length)pref.imported=ids;d.close();refresh();status('已匯入 '+ids.length+' 個工作');
   },'primary'));
 }
 return {resume,draft,draftButtons,saveDraft,click,context,renderGroup,hide,progress,migrate,history,effective,
  selectAll:()=>select(visible()),has:id=>selected.has(id),size:()=>selected.size,isOpen:()=>!board.hidden};
};
