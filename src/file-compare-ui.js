'use strict';
(()=>{
 const $=id=>document.getElementById('file-compare-'+id),root=$('page'),api=window.fileCompareAPI;if(!root||!api)return;
 const sides=['left','right'],labels={same:'相同',different:'不同','left-only':'僅左側','right-only':'僅右側','type-conflict':'類型衝突',blocked:'無法處理',unverified:'未確認'},choiceLabels={skip:'跳過',left:'保留左側',right:'保留右側',merge:'已暫存合併'};
 let model={mode:'folder',sources:[null,null],profiles:[],recent:[],locations:[],runs:[],output:'right'},plan=null,listing=null,preview=null,previewPage=0,busy=false,page=0,tree=false,scope='',sort='name',direction='asc';
 const node=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
 const button=(label,task)=>{const n=node('button',label);n.type='button';n.className='btn btn-ghost';n.addEventListener('click',task);return n;};
 const option=(label,value)=>{const n=node('option',label);n.value=value;return n;};
 const size=n=>window.everythingResultColumns?.formatSize(n)||n+' B';
 let pendingImport=null,listSequence=0,displayedSequence=0,returnScroll=null,activeDifference='';
 const selection=window.tableSelection.create({isBusy:()=>busy||!currentList(),changed:control});
 function status(message,error=false){$('status').textContent=message;$('status').classList.toggle('error',error);}
 function clearPreview(){clearDelivery();preview=null;$('preview-panel').hidden=true;control();}
 function currentList(){return listing&&displayedSequence===listSequence&&listing.token===plan?.token&&listing.revision===plan.revision;}
 function reset(){listSequence++;activeDifference='';plan=null;listing=null;page=0;scope='';selection.clear();clearPreview();renderRows();}
 function control(){
  for(const field of root.querySelectorAll('button,input,select,textarea'))field.disabled=busy||field.dataset?.permanentDisabled==='true';
  const ready=model.sources.every(Boolean),hasPlan=Boolean(plan),allowed=Boolean(plan?.complete&&!plan.readOnly),selected=selection.selected.size;
  $('duplicates').hidden=$('sync').hidden=model.mode!=='folder';
  $('duplicates').disabled=busy||!model.sources.some(Boolean);
  $('sync').disabled=busy||!allowed||!plan?.selected;
  $('apply').textContent=preview?.bidirectional?'確認雙向同步':'確認套用';
  $('inspect').hidden=model.mode!=='file';
  $('inspect').disabled=busy||!ready;
  $('run').disabled=$('rerun').disabled=busy||!ready;$('swap').disabled=busy||!ready;
  $('save-profile').disabled=busy||!ready||!$('profile-name').value.trim();$('remove-profile').disabled=busy||!$('profiles').value;
  const locked=busy||!currentList();
  $('rows').inert=!currentList();
  $('all').disabled=locked||!listing?.rows.length;$('filtered-action').disabled=locked||!listing?.filtered||!allowed;for(const id of ['left','right','skip','none'])$(id).disabled=locked||!selected||(id!=='none'&&!allowed);
  $('delivery-preview').disabled=busy||!allowed;$('preview').disabled=busy||!allowed||!plan?.selected;$('apply').disabled=busy||!allowed||!preview?.total;$('cancel').hidden=!busy;$('cancel').disabled=false;
  $('prev-diff').disabled=$('next-diff').disabled=locked||!Object.entries(plan?.counts||{}).some(([key,count])=>key!=='same'&&count);
  $('prev').disabled=locked||page===0;$('next').disabled=locked||page>=listing.last;
  $('preview-prev').disabled=busy||!preview||previewPage===0;$('preview-next').disabled=busy||!preview||(previewPage+1)*100>=preview.total;
  $('up').hidden=!tree||!scope;$('up').disabled=busy;$('tree').disabled=busy||!hasPlan||model.mode==='file';
  $('output').disabled=busy||model.mode==='archive'||Boolean(plan?.readOnly);
  if(plan?.readOnly)for(const id of ['pick-output','from','format','delivery-apply'])$(id).disabled=true;
  $('pick-output').hidden=model.output!=='new';
  for(const side of sides){$('location-'+side).disabled=busy||model.mode==='file'||!model.locations?.length;$('save-location-'+side).disabled=busy||model.mode==='file'||!model.sources[sides.indexOf(side)];$('use-'+side).disabled=busy||!$('path-'+side).value.trim();}
  const local=listing?.rows.filter(row=>selection.selected.has(row.id)).length||0;
  $('selection').textContent=currentList()?'本頁已選 '+local+' · 跨頁共選 '+selected+' · 篩選共 '+listing.filtered:listing?'正在更新清單…':'選取列與保留決定分開';
 }
 async function task(fn){if(busy)return;busy=true;control();try{return await fn();}catch(error){status(String(error.message||error),true);}finally{busy=false;control();}}
 function sync(value,{keep=false}={}){
  if(!value||value.canceled)return;
  const previous=model;
  model=value;if(!keep||!value.plan)reset();else if(value.plan)plan=value.plan;
  const archived=model.mode==='archive';
  $('archive-hint').hidden=!archived;
  $('method').hidden=archived;
  if(archived||previous.mode!==model.mode)$('method').value='full';
  if(previous.mode!==model.mode||!model.plan&&!keep)$('sources').open=true;
  for(const [index,side] of sides.entries()){
   $('directory-'+side).hidden=!archived;
   $('options-'+side).hidden=!archived||model.sources[index]?.kind!=='archive';
   if(previous.sources[index]?.path!==model.sources[index]?.path||previous.mode!==model.mode){
    $('secret-'+side).value='';$('prefix-'+side).value='';
   }
   $('path-'+side).value=model.sources[index]?.path||'';$('current-'+side).textContent=model.sources[index]?.path||'尚未選擇';$('choose-'+side).textContent=model.mode==='folder'?'選擇資料夾':archived?'選 ZIP':'選擇檔案';

  }
  for(const mode of ['folder','file','archive'])$(mode).setAttribute('aria-pressed',String(mode===model.mode));
  $('source-summary').textContent=model.sources.map((x,i)=>!x?'':(i===0?'左：':'右：')+x.path+(x.kind==='archive'?' → /'+$('prefix-'+sides[i]).value:'')).filter(Boolean).join(' · ');$('exclude').value=model.exclude||'';
  const prof=$('profiles').value;$('profiles').replaceChildren(option('選擇比較範本',''),...(model.profiles||[]).map(x=>option(x.name,x.name)));$('profiles').value=model.profiles?.some(x=>x.name===prof)?prof:'';
  $('recent').replaceChildren(option('選擇最近比較',''),...(model.recent||[]).map((x,i)=>option(x.paths.map((p,i)=>p+(x.prefixes?.[i]?' → /'+x.prefixes[i]:'')).join(' ↔ '),String(i))));$('recent').value='';$('output').value=model.output||'right';$('output').title=model.outputFolder||'選擇輸出位置';$('delivery-preview').disabled=!plan?.complete||Boolean(plan.readOnly);
  renderPlaces();renderHistory();control();
 }
 async function updateState(action,value){const next=await api.command(action,value);if(next&&!next.canceled){
   sync(next);
   const preset=action==='profile-load'?next.profiles.find(x=>x.name===value):action==='recent-load'?next.recent[value]:null;
   if(preset)sides.forEach((side,i)=>{$('prefix-'+side).value=preset.prefixes?.[i]||'';$('secret-'+side).value='';});
  }return next;}
 const prefs=()=>window.settingsUI.get().compareWorkspace;
 const savePrefs=patch=>window.settingsUI.update({compareWorkspace:{...prefs(),...patch}});
 const roles={savedTargets:'常用',targetFolders:'最近目標',sourceFolders:'ZIP 來源',batchSourceFolders:'解壓來源'};
 function renderPlaces(){
  model.locations=model.locations||[];
  const choices=model.locations.map((entry,i)=>({...entry,i})).filter(x=>!$('role').value||x.role===$('role').value);
  for(const id of ['place','location-left','location-right']){
   const field=$(id);
   field.replaceChildren(option('選擇位置',''));
   for(const [role,label] of Object.entries(roles)){
    const rows=choices.filter(x=>x.role===role);if(!rows.length)continue;
    const group=node('optgroup');group.label=label;group.append(...window.locationOptions(rows,{key:x=>String(x.i)}));field.append(group);
   }
   field.title=choices.map(x=>x.path).join('\n');
  }
 }
 function place(){
  const item=model.locations[parseInt($('place').value,10)];
  if(!item)throw Error('請先選取位置');
  return item;
 }
 $('place').addEventListener('change',()=>{$('place-name').value=model.locations[parseInt($('place').value,10)]?.name||'';});
 $('role').addEventListener('change',renderPlaces);
 on('rename-place',async()=>{
  const item=place(),name=$('place-name').value.trim();
  if(!name)throw Error('請輸入名稱');sync(await api.command('location-name',{...item,name}),{keep:true});
 });
 on('forget-place',async()=>{
  const item=place();
  if(window.confirm('只移除「'+roles[item.role]+'」記憶？\n'+item.path))sync(await api.command('location-forget',item),{keep:true});
 });
 on('use-output',async()=>{sync(await api.command('location-output',place()),{keep:true});clearPreview();status('差異輸出位置：'+model.outputFolder);});
 const backupKey='bfs-compare-settings-undo-v1';
 function installView(view){
  if(JSON.stringify(view)===JSON.stringify(prefs())){status('比較設定相同，沒有變更。');return;}
  const before=prefs();
  const previous=localStorage.getItem(backupKey);
  localStorage.setItem(backupKey,JSON.stringify({version:1,date:new Date().toISOString(),before,after:view}));
  try{
   window.settingsUI.update({compareWorkspace:view},{requireSave:true});
   if(JSON.stringify(prefs())!==JSON.stringify(view))throw Error('比較設定未能更新');
  }catch(error){
   if(JSON.stringify(prefs())===JSON.stringify(before)){
    if(previous===null)localStorage.removeItem(backupKey);else localStorage.setItem(backupKey,previous);
   }
   throw error;
  }
  tree=view.tree;sort=view.sort||'name';direction=view.direction||'asc';scope='';page=0;
  $('tree').setAttribute('aria-pressed',String(tree));$('tree').textContent=tree?'平面檢視':'樹狀瀏覽';
  layout();selection.clear();
  status('比較設定已更新。範本快照可使用「從設定補回範本」，同名保留。');
 }
 function summary(view){return '路徑欄 '+view.width+'% · 左側 '+(view.sourceWidth||420)+' px · '+(view.tree?'樹狀':'平面')+' · '+({name:'名稱',left:'左側',right:'右側',status:'狀態'}[view.sort]||'名稱')+(view.direction==='desc'?'降冪':'升冪')+' · 範本快照 '+view.profiles.length+' 個';}
 async function replaceView(next,reason,token){
  const before=JSON.stringify(prefs());
  if(JSON.stringify(next)===before){status('比較設定相同，沒有變更。');return;}
  const added=next.profiles.filter(x=>!prefs().profiles.some(p=>p.name===x.name));
  if(!window.confirm(reason+'\n目前：'+summary(prefs())+'\n變更後：'+summary(next)+'\n'+added.map(x=>x.name+' · '+x.paths.join(' ↔ ')).join('\n')+'\n只變更比較設定，會備份目前狀態並取代上次復原點。'))return;
  if(token)await api.command('settings-confirm',token);
  if(JSON.stringify(prefs())!==before)throw Error('比較設定已變更，請重新預覽');
  installView(next);if(plan)await refresh();
 }
 on('import',async()=>{
  const result=await api.command('settings-preview');if(result.canceled)return;
  const next=window.studioSettingsModel.comparisonPatch(prefs(),result.view,$('category').value);
  await replaceView(next,'匯入比較設定？同名範本保留本機版本。',result.token);
 });
 on('reset-layout',()=>replaceView({...window.studioSettingsModel.DEFAULTS.compareWorkspace,profiles:prefs().profiles},'重置排序、欄寬與樹狀偏好？'));
 on('undo-settings',()=>{
  const record=JSON.parse(localStorage.getItem(backupKey)||'null');
  if(record?.version!==1||!record.before)throw Error('尚無比較設定復原點');
  if(JSON.stringify(record.after)!==JSON.stringify(prefs()))throw Error('比較設定已另行變更，請從備份預覽還原，避免覆寫');
  const before=window.studioSettingsModel.normalize({compareWorkspace:record.before}).compareWorkspace;
  return replaceView(before,'還原至 '+new Date(record.date).toLocaleString('zh-Hant')+' 變更前？');
 });
 on('snapshot',async()=>{
  const next=window.studioSettingsModel.normalize({compareWorkspace:{...prefs(),profiles:model.profiles}}).compareWorkspace;
  await replaceView(next,'將比較範本（含本機路徑）複製到設定備份，取代上次快照？');
 });
 on('recover',async()=>{
  const profiles=prefs().profiles;
  if(!profiles.length)throw Error('設定沒有比較範本快照');
  if(window.confirm('從設定加入缺少的範本？同名保留現有內容。'))sync(await api.command('profile-import',profiles),{keep:true});
 });
 let split;
 function layout(){
  if(!split&&window.resizableSplit)split=window.resizableSplit.attach(root.querySelector('.file-compare-sides'),{width:420,min:240,max:960,label:'左右來源寬度',save:sourceWidth=>savePrefs({sourceWidth})});
  split?.set(prefs().sourceWidth||420);
  if(!plan){sort=prefs().sort||'name';direction=prefs().direction||'asc';}
  $('width').value=prefs().width;
  root.style.setProperty('--compare-path',prefs().width+'%');
 }
 $('width').addEventListener('input',()=>root.style.setProperty('--compare-path',$('width').value+'%'));
 $('width').addEventListener('change',()=>savePrefs({width:Number($('width').value)}));
 const audits=new Map();
 const auditKey=run=>[run.mode,run.id,run.status].join('/');
 let library={zip:[],text:[]};
 async function loadLibrary(){library=await api.command('library');renderHistory();}
 $('history-panel').addEventListener('toggle',()=>{if($('history-panel').open)void loadLibrary().catch(e=>status(e.message,true));});
 for(const id of ['history-mode','history-query','history-state','integrity'])$(id).addEventListener('input',renderHistory);
 function renderHistory(){
  const filtered=[...model.runs.map(x=>({...x,mode:x.zipPath==='差異交付'?'交付':'比較'})),...library.zip.map(x=>({...x,mode:'ZIP'})),...library.text.map(x=>({...x,mode:'文字',status:'備份',target:x.name}))].filter(x=>
   (!$('integrity').value||$('integrity').value===(audits.get(auditKey(x))||'未檢查'))&&
   (!$('history-mode').value||x.mode===$('history-mode').value)&&
   (! $('history-state').value||x.status===$('history-state').value)&&
   [x.date,x.target,x.zipPath,x.status].join(' ').toLowerCase().includes($('history-query').value.toLowerCase())
  ).sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));
  $('history').replaceChildren(...filtered.map(run=>{
   const a=node('article'),zip=run.mode==='ZIP';
   a.append(node('strong',run.mode+' · '+new Date(run.date).toLocaleString('zh-Hant')+' · '+run.status+(run.count?' · '+run.count+' 個':'')),node('p',[zip?run.zipPath:'',run.target].filter(Boolean).join(' → ')));
   if(run.mode==='文字')a.append(button('定位備份',()=>void task(()=>api.command('locate-backup',run.id))));
   else{
    a.append(button('檢查備份 · '+(audits.get(auditKey(run))||'未檢查'),()=>void task(async()=>{
     audits.delete(auditKey(run));const result=await api.command('audit-backup',{id:run.id,zip});audits.set(auditKey(run),result);renderHistory();status('備份檢查：'+result);
    })));
    const invoke=action=>zip?window.zipUpdateAPI.command(action==='history'?'details':action,run.id):api.command(action,run.id);
    a.append(button('查看結果',()=>void task(async()=>showResult(await invoke('history')))));
    if(run.status!=='restored')a.append(button('還原',()=>void task(async()=>{
     const result=await invoke('undo');if(!result.canceled){sync(await api.command('state'));await loadLibrary();showResult(result);}
    })));
   }
   return a;
  }));
  if(!filtered.length)$('history').textContent='沒有符合的記錄';
 }
 let delivery=null,deliveryPage=0;
 function clearDelivery(){delivery=null;$('delivery-review').hidden=true;}
 function drawDelivery(items){
  $('delivery-list').textContent=items.map(([action,name])=>action+' · '+name).join('\n');
  $('delivery-page').textContent=(deliveryPage+1)+' / '+Math.ceil(delivery.total/100);
  $('delivery-review').hidden=false;
 }
 for(const id of ['from','format'])$(id).addEventListener('change',clearDelivery);
 on('delivery-preview',async()=>{
  if(!plan?.complete||plan.readOnly)throw Error('請先完成可寫入的比較');
  clearPreview();
  const next=await api.command('delivery-preview',{token:plan.token,revision:plan.revision,from:$('from').value,archive:$('format').value==='zip'});
  if(next.canceled)return;
  delivery=next;deliveryPage=0;
  $('delivery-summary').textContent=next.target+' · '+next.names.join('、')+' · 變更 '+next.count+' · 人工核對 '+next.candidates;
  drawDelivery(next.items);
 });
 for(const [id,delta] of [['delivery-prev',-1],['delivery-next',1]])on(id,async()=>{
  const page=deliveryPage+delta;if(page<0||page*100>=delivery.total)return;
  const items=await api.command('delivery-page',{token:delivery.token,page});deliveryPage=page;drawDelivery(items);
 });
 on('delivery-apply',async()=>{
  if(!delivery)return;
  const token=delivery.token;clearDelivery();const result=await api.command('delivery-apply',token);
  if(!result.canceled){clearDelivery();model=await api.command('state');renderHistory();showResult(result);}
 });
 function showResult(value){$('history-panel').open=true;$('history-panel').scrollIntoView({block:'nearest'});$('history-result').textContent='更新 '+value.applied+' · 還原 '+value.restored+' · '+value.status+'\n'+value.rows.map(r=>r.relative+' · '+r.state+(r.error?' · '+r.error:'')).join('\n');status('操作完成：'+value.status+(value.runIds?.length?' · 請按目的地分別檢視還原紀錄。':''),value.status!=='completed'&&value.status!=='restored');}
 function renderCounts(){
  $('counts').textContent=plan?Object.entries(labels).map(([key,label])=>label+' '+(plan.counts[key]||0)).join(' · ')+' · 排除 '+plan.excluded+' · 已決定 '+plan.selected:'尚未比較';
  const limited=plan?.method==='quick'||plan?.method==='basic';
  $('full').hidden=!limited;
  if(limited){
   $('errors').hidden=false;
   $('errors').textContent=(plan.method==='quick'?'快速內容比較':'基本比較 · 僅核對大小及修改時間，內容未驗證')+
    '。整批唯讀，更新或匯出前請改用完整比較並重新確認。'+(plan.complete?'':'掃描不完整。'+plan.errors.join('\n'));
   return;
  }
  if(plan?.complete&&plan.readOnly){
   $('errors').hidden=false;
   $('errors').textContent='整批唯讀 · '+plan.largeFiles+' 項超過寫入上限。無法暫存、更新或匯出。請排除大檔或改選來源後重新比較。';
   return;
  }
  $('errors').hidden=!plan||plan.complete;$('errors').textContent=plan&&!plan.complete?'掃描不完整，禁止執行更新。\n'+plan.errors.join('\n'):'';
 }
 function allowed(row,side){return plan?.complete&&!plan.readOnly&&['different','left-only','right-only'].includes(row.status)&&row[side]?.kind==='file';}
 function renderRows(){
  renderCounts();const rows=listing?.rows||[];selection.begin(rows.map(r=>r.id),[...new Set([...selection.selected,...rows.map(r=>r.id)])]);
  $('rows').replaceChildren(...rows.map(row=>{
   const tr=node('tr'),cell=node('td'),check=node('input');tr.dataset.compareRow=row.id;tr.classList.toggle('file-compare-active-diff',activeDifference===row.id);check.type='checkbox';check.setAttribute('aria-label','選取 '+row.relativePath);cell.append(check);selection.bind(tr,row.id,check);
   const name=node('td'),isFolder=row.left?.kind==='folder'||row.right?.kind==='folder';
   if(tree&&isFolder&&row.status!=='type-conflict'){const b=button('📁 '+row.relativePath,()=>void task(async()=>{scope=row.relativePath;page=0;await refresh();}));b.className='zip-browser-item';name.append(b);}else{name.textContent=row.relativePath;name.title=row.relativePath;}
   const field=side=>{const entry=row[side],td=node('td',entry?entry.kind==='folder'?'資料夾':entry.kind==='blocked'?'無法存取':size(entry.size):'—');if(entry?.mtime)td.title=new Date(entry.mtime).toLocaleString('zh-Hant');return td;};
   const state=node('td',isFolder&&row.status==='same'?'兩側皆有資料夾':labels[row.status]||row.status);if(row.basis)state.textContent='未驗證 · '+row.basis;if(row.status==='different')state.className='zip-update-state-changed';else if(row.status==='left-only')state.className='zip-update-state-added';if(row.error){state.append(node('p',row.error));state.className='zip-update-state-blocked';}
   const decision=node('td'),select=node('select');select.setAttribute('aria-label','保留 '+row.relativePath);select.append(option(choiceLabels.skip,'skip'));for(const side of sides)if(allowed(row,side))select.append(option(choiceLabels[side],side));if(row.decision==='merge')select.append(option(choiceLabels.merge,'merge'));select.value=row.decision;const unavailable=!plan?.complete||plan.readOnly||!['different','left-only','right-only'].includes(row.status)||isFolder;select.disabled=busy||unavailable;select.dataset.permanentDisabled=String(unavailable);select.addEventListener('change',()=>{const choice=select.value;select.value=row.decision;void task(()=>decide([row.id],choice,row));});if(unavailable)decision.append(node('span',plan.readOnly?(row.large?'大檔唯讀':'整批唯讀'):isFolder?'資料夾（僅檢視）':row.status==='same'?'無須處理':'不可處理'));else decision.append(select);
   if(row.canReview&&plan?.complete&&!plan.readOnly){
    const actions=node('div');actions.className='file-compare-decisions';
    if(row.decision==='merge')actions.classList.add('is-staged');
    const review=button(row.decision==='merge'?'檢視暫存合併':'查看文字差異',()=>void openReview(row));review.className='btn btn-ghost';review.dataset.reviewAction='true';
    if(row.textReadOnly)review.textContent='查看文字差異（唯讀）';
    actions.append(select,review);decision.append(actions);
   }else if(!unavailable&&row.textLimitMiB){
    decision.append(node('small','超過 '+row.textLimitMiB+' MiB，無法檢視文字差異'));
   }
   tr.append(cell,name,field('left'),state,field('right'),decision);tr.addEventListener('contextmenu',event=>{event.preventDefault();if(busy||row.large||plan?.readOnly)return;const items=[];for(const side of sides)if(row[side]?.kind==='file'&&!row[side].archived){const title=side==='left'?'左側':'右側';items.push({label:'預覽'+title+'文件',run:()=>void task(()=>api.command('document',{token:plan.token,id:row.id,side,action:'preview'}))},{label:'定位'+title+'檔案',run:()=>void task(()=>api.command('document',{token:plan.token,id:row.id,side,action:'locate'}))});}if(items.length)window.favoritesUI.showMenu?.(event,items);});return tr;
  }));
  $('page-status').textContent=listing?`${listing.filtered} 項 · ${listing.page+1}／${listing.last+1} 頁`:'沒有比較結果';$('scope').textContent=tree?(scope||'根目錄'):'';for(const header of root.querySelectorAll('[data-file-compare-sort]')){const key=header.getAttribute('data-file-compare-sort'),active=key===sort;header.textContent=({name:'相對路徑',left:'左側',right:'右側',status:'狀態'})[key]+(active?(direction==='asc'?' ▲':' ▼'):'');header.parentElement.setAttribute('aria-sort',active?(direction==='asc'?'ascending':'descending'):'none');}selection.paint();
 }
 async function refresh(jump){
  if(!plan)return;
  const current=displayedSequence===listSequence,sequence=++listSequence,token=plan.token;
  const filter={query:$('query').value,status:$('status-filter').value,scope,tree};
  control();
  let next;
  try{next=await api.command('list',{token,...filter,page,sort,direction,jump});}
  catch(error){
   if(sequence!==listSequence||plan?.token!==token)return;
   listing=null;renderRows();throw error;
  }
  if(sequence!==listSequence||plan?.token!==token)return;
  displayedSequence=sequence;
  if(!busy)status('已更新篩選結果，共 '+next.filtered+' 項。');
  if(!jump||next.differenceId||!current){
   listing={...next,filter};plan=listing;page=listing.page;renderRows();
  }
  control();
  if(jump)focusDifference(next.rows.find(row=>row.id===next.differenceId));
 }
 $('rows').addEventListener('keydown',event=>{
  const tr=event.target;
  if(tr.parentElement!==$('rows')||tr!==document.activeElement||busy||!currentList()||event.defaultPrevented||event.isComposing||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
  if(document.querySelector('dialog[open],#favorite-context-menu:not(.hidden)'))return;
  const index=tr.sectionRowIndex,row=listing.rows[index];
  if(!row||row.id!==tr.dataset.compareRow)return;
  if(event.key==='Enter'){
   if(!row.canReview||!plan.complete||plan.readOnly)return;
   event.preventDefault();void openReview(row);
  }else if(event.key==='F7'||event.key==='F8'){
   event.preventDefault();
   void task(async()=>{
    await jumpDifference(event.key==='F7'?-1:1,row.id);
    if(tr.isConnected&&document.activeElement===document.body)tr.focus({preventScroll:true});
   });
  }else if(event.key==='ArrowUp'||event.key==='ArrowDown'){
   event.preventDefault();
   const delta=event.key==='ArrowUp'?-1:1,sibling=$('rows').children[index+delta];
   if(sibling)sibling.focus();
   else if(page+delta>=0&&page+delta<=listing.last)void task(async()=>{
    page+=delta;await refresh();
    (delta===1?$('rows').firstElementChild:$('rows').lastElementChild)?.focus();
   });
  }
 });
 function focusDifference(row){
  if(!row){status('目前篩選範圍內沒有更多差異。');return;}
  activeDifference=row.id;
  for(const tr of $('rows').children){
   const active=tr.dataset.compareRow===row.id;
   tr.classList.toggle('file-compare-active-diff',active);
   if(active){tr.focus();tr.scrollIntoView({block:'nearest'});}
  }
  status('已定位差異：'+row.relativePath);
 }
 async function compare(){reset();
  const archives=sides.map(side=>({prefix:$('prefix-'+side).value,password:$('secret-'+side).value}));
  for(const side of sides)$('secret-'+side).value='';
  plan=await api.command('compare',{method:model.mode==='archive'?'full':$('method').value||'full',exclude:$('exclude').value,archives});
  if(model.mode==='archive')$('source-summary').textContent=sides.map((side,i)=>model.sources[i].path+(model.sources[i].kind==='archive'?' → /'+archives[i].prefix:'')).join(' ↔ ');
  await refresh();$('sources').open=false;status(plan.complete?plan.readOnly?'比較完成，整批唯讀。':'內容比較完成，預設不選擇寫入。':'掃描不完整，請修正來源後重新比較。',!plan.complete);const next=await api.command('state');model.recent=next.recent;$('recent').replaceChildren(option('選擇最近比較',''),...(model.recent||[]).map((x,i)=>option(x.paths.map((p,i)=>p+(x.prefixes?.[i]?' → /'+x.prefixes[i]:'')).join(' ↔ '),String(i))));}
 function jumpDifference(delta,anchor=activeDifference){
  if(!listing)return;
  if(displayedSequence===listSequence){
   const rows=listing.rows;
   let start=rows.findIndex(row=>row.id===anchor);
   if(start<0)start=delta>0?-1:rows.length;
   for(let i=start+delta;i>=0&&i<rows.length;i+=delta){
    if(rows[i].status!=='same')return focusDifference(rows[i]);
   }
   if(delta>0?page>=listing.last:page===0)return focusDifference();
  }
  return refresh({delta,id:anchor});
 }
 async function decide(ids,choice,row){
  if(!currentList()||!plan.complete||plan.readOnly||!choice||choice==='merge')return;
  const {token,revision,filter,scopeKey,filtered}=listing;
  const request={token,revision,choice,...(ids?{ids}:{filter,scopeKey})};
  if(row?.decision==='merge'){
   if(!window.confirm('取代「'+row.relativePath+'」的暫存合併為「'+choiceLabels[choice]+'」？原暫存內容將丟失。'))return;
   request.replaceMerge=true;
  }
  if(!row){
   const {accepted,skipped,protectedCount}=await api.command('decision-counts',request);
   const range=ids?'跨頁已選 '+ids.length+' 項':'全部篩選 '+filtered+' 項 · '+(filter.tree?'樹狀':'平面')+' /'+filter.scope+' · '+[...$('status-filter').options].find(option=>option.value===filter.status).textContent+' · '+(filter.query||'無關鍵字');
   const summary=range+'\n'+choiceLabels[choice]+'：適用 '+accepted+' 項，略過 '+skipped+' 項（含保護暫存合併 '+protectedCount+' 項）。';
   if(!accepted){status(summary+(protectedCount?' 如要取代合併，請逐列確認。':''));return;}
   if(!window.confirm(summary+'\n只變更決定，不會立即寫入。確定繼續？'))return;
  }
  const result=await api.command('decide',request);
  plan=result;clearPreview();await refresh();
  status('已設定 '+result.accepted+' 項，略過 '+result.skipped+' 項（含保護暫存合併 '+result.protectedCount+' 項）。');
 }
 function restoreReview(target,loaded){
  const {token,id,position,tablePosition,horizontal,message}=target;
  const tr=loaded&&currentList()&&plan.token===token&&[...$('rows').children].find(item=>item.dataset.compareRow===id);
  const button=tr&&tr.querySelector('[data-review-action]');
  if(!button){
   $('counts').focus();
   status((loaded?'':$('status').textContent+'。')+'無法定位原列，已返回結果摘要。請核對篩選條件及比較狀態。',true);
   return;
  }
  $('scroll').scrollTop=position;
  $('table-wrap').scrollTop=tablePosition;
  $('table-wrap').scrollLeft=horizontal;
  button.focus({preventScroll:true});
  if(message)status(message);
 }
 async function openReview(row){
  if(busy||!currentList()||!plan.complete||plan.readOnly)return;
  const {token,revision}=plan,id=row.id;
  let reviewRevision=revision;
  const target={token,id,position:$('scroll').scrollTop,tablePosition:$('table-wrap').scrollTop,horizontal:$('table-wrap').scrollLeft};
  const pair=await task(()=>api.command('review',{token,revision,id}));
  if(!pair){restoreReview(target,true);return;}
  try{
   const shown=window.textCompareUI?.openZip(pair,()=>window.favoritesUI.show('file-compare'),{
    kind:'file',path:row.relativePath,
    async stage(request){
     plan=await api.command('stage-review',{...request,token,revision:reviewRevision,id});
     reviewRevision=plan.revision;
     clearPreview();
     target.message=(request.reset?'已取消暫存':'已暫存審查決定')+'，尚未寫入檔案。套用前請重新預覽。';
    }
   });
   if(shown){
    target.message='已返回檔案比較，未變更此次審查決定。';
    returnScroll=target;
    return;
   }
   status('未開啟文字審查。請等待文字比較完成或關閉對話框後重試。',true);
  }catch(error){status('無法開啟文字審查：'+error.message,true);}
  restoreReview(target,true);
 }
 function renderPreview(operations){$('preview-rows').replaceChildren(...operations.map(item=>{const tr=node('tr');tr.append(node('td',item.action),node('td',item.from),node('td',item.destination),node('td',size(item.size)));return tr;}));$('preview-page').textContent=preview?`${preview.total} 個 · ${previewPage+1}／${Math.max(1,Math.ceil(preview.total/100))} 頁`:'';control();}
 on('duplicates',async()=>{
  status('按大小分組並核對完整 SHA-256…');
  const result=await api.command('duplicates',$('exclude').value);
  const info='已掃描 '+result.count+' 個檔案 · 雜湊核對 '+result.hashed+' 個 · 排除 '+result.excluded+' 項 · 重複 '+result.groups.length+' 組';
  status(info);
  if(result.groups.length)showDuplicates(result.groups,info);
 });
 function showDuplicates(groups,info){
  const dialog=node('dialog'),header=node('div'),pager=node('div'),container=node('div'),table=node('table');
  const title='重複檔案 · 唯讀',description=node('p'),position=node('span'),chosen=new Map();
  dialog.className='modal compare-content';dialog.setAttribute('aria-label',title);
  header.className=pager.className='zip-update-toolbar';container.className='content-scroll';
  header.append(node('h2',title),button('關閉',()=>dialog.close()));
  let index=0,current=0;
  const previous=button('上一組',()=>{index--;current=0;render();});
  const next=button('下一組',()=>{index++;current=0;render();});
  const back=button('上一頁',()=>{current--;render();});
  const more=button('下一頁',()=>{current++;render();});
  pager.append(previous,next,position,back,more);
  container.append(table);
  dialog.append(header,node('p',info),node('p','每組選一份保留，其餘只標示為候選。關閉後不保存選擇，不會移動或刪除檔案。'),pager,description,container);
  function render(){
   const group=groups[index],paths=group.paths,keep=chosen.get(index),pages=Math.ceil(paths.length/100);
   previous.disabled=index===0;next.disabled=index===groups.length-1;back.disabled=!current;more.disabled=current===pages-1;
   position.textContent='第 '+(index+1)+'／'+groups.length+' 組 · '+paths.length+' 份 · '+size(group.size)+' · 第 '+(current+1)+'／'+pages+' 頁';
   description.textContent='SHA-256 '+group.hash+(keep?' · 保留 '+keep:' · 尚未選擇保留檔案');
   const head=node('tr');head.append(node('th','決定'),node('th','保留'),node('th','完整路徑'));table.replaceChildren(head);
   for(const file of paths.slice(current*100,current*100+100)){
    const tr=node('tr'),td=node('td'),pick=button(keep===file?'已保留':'選擇',()=>{chosen.set(index,file);render();table.querySelector('[aria-pressed=true]').focus({preventScroll:true});});
    pick.setAttribute('aria-label','保留 '+file);pick.setAttribute('aria-pressed',String(keep===file));td.append(pick);
    tr.append(node('td',!keep?'待選':keep===file?'保留':'候選'),td,node('td',file));table.append(tr);
   }
   container.scrollTop=0;
  }
  render();document.body.append(dialog);dialog.onclose=()=>{dialog.remove();$('duplicates').focus({preventScroll:true});};dialog.showModal();
 }
 let inspection;
 on('inspect',async()=>{
  status('正在讀取唯讀內容…');
  inspection=new AbortController();
  try{
   const result=await api.command('inspect-content');
   if(inspection.signal.aborted)throw Error('已取消內容比較');
   await window.compareContentUI(result,inspection.signal,n=>status('正在核對像素 '+n+'%'));
  }finally{inspection=null;}
  status('內容檢視已完成，未更改比較決定。');
 });
 function on(id,fn){$(id).addEventListener('click',()=>void task(fn));}
 for(const [index,side] of sides.entries()){
  on('directory-'+side,()=>updateState('choose-folder',index));
  $('prefix-'+side).addEventListener('input',()=>{if(plan){reset();status('根目錄已變更，請重新比較。');}});
  on('choose-'+side,()=>updateState('choose',index));on('use-'+side,()=>updateState('source',{side:index,path:$('path-'+side).value.trim().replace(/^"(.*)"$/,'$1')}));$('path-'+side).addEventListener('input',control);$('path-'+side).addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();void task(()=>updateState('source',{side:index,path:$('path-'+side).value.trim()}));}});
  on('save-location-'+side,async()=>{sync(await api.command('location-save',index),{keep:true});status('已儲存至共用常用位置。');});
  $('location-'+side).addEventListener('change',()=>{const value=$('location-'+side).value;if(value!=='')void task(()=>updateState('location',{side:index,...model.locations[Number(value)]}));});
  const area=$('side-'+side);area.addEventListener('dragover',event=>{if(Array.from(event.dataTransfer?.types||[]).includes('Files'))event.preventDefault();});area.addEventListener('drop',event=>{event.preventDefault();event.stopPropagation();const files=[...event.dataTransfer.files];if(files.length===1)void task(async()=>sync(await api.drop(index,files[0])));else status('每側只接受一個檔案或資料夾',true);});
 }
 for(const mode of ['folder','file','archive'])$(mode).addEventListener('click',()=>switchMode(mode));
 // Share navigation without replacing the legacy pages or their active review sessions.
 function switchMode(mode){
  if(busy||window.zipUpdateUI?.isBusy?.())return;
  if(mode==='text')return window.textCompareUI?.open();
  if(mode==='zip')return window.zipUpdateUI?.openCompare();
  if(model.mode!==mode&&plan&&!window.confirm('切換模式會清除本次比較決定，確定繼續？'))return;
  if(!root.classList.contains('hidden')){
   if(mode!==model.mode)void task(()=>updateState('mode',mode));
  }else{
   if(mode!==model.mode)pendingImport={action:'mode',value:mode};
   if(!window.favoritesUI.show('file-compare'))pendingImport=null;
  }
 }
 for(const [page,anchor] of [['text','text-compare-compare-home'],['zip','zip-update-file-compare']]){
  const home=document.getElementById(anchor);if(!home)continue;
  const nav=node('select');nav.className='compare-mode-picker';nav.id=page+'-workspace-mode';nav.setAttribute('aria-label','切換比較模式');
  for(const [mode,label] of [['folder','資料夾'],['file','檔案'],['archive','ZIP 比較'],['text','文字'],['zip','ZIP 更新']])nav.append(option(label,mode));
  nav.value=page;nav.addEventListener('change',()=>{const mode=nav.value;nav.value=page;switchMode(mode);});home.after(nav);
 }
 $('zip').addEventListener('click',()=>switchMode('zip'));$('zip-history').addEventListener('click',()=>window.zipUpdateUI?.openCompare());$('text').addEventListener('click',()=>switchMode('text'));
 on('swap',async()=>{
  const prefixes=sides.map(side=>$('prefix-'+side).value);
  await updateState('swap');
  sides.forEach((side,i)=>{$('prefix-'+side).value=prefixes[1-i];$('secret-'+side).value='';});
 });on('run',compare);on('rerun',compare);
 on('full',()=>{$('method').value='full';return compare();});
 $('method').addEventListener('change',()=>{
  if(plan?.selected&&!window.confirm('切換比較方式會清除本次決定及暫存合併。確定切換？')){
   $('method').value=plan.method||'full';return;
  }
  if(plan)reset();
  status('比較方式已變更，請重新比較。');
 });
 $('exclude').addEventListener('input',()=>{if(plan)reset();});for(const [id,value] of [['exclude-flutter','.git\n.dart_tool\n.fvm\nbuild\ncoverage'],['exclude-dotnet','.git\n**/bin\n**/obj\n.vs']])$(id).addEventListener('click',()=>{$('exclude').value=value;if(plan)reset();});
 function filterRows(event){
  if(busy||event?.isComposing)return;
  page=0;selection.clear();void refresh().catch(error=>status(error.message,true));
 }
 $('query').addEventListener('input',filterRows);
 $('query').addEventListener('compositionend',filterRows);
 $('status-filter').addEventListener('change',filterRows);
 for(const header of root.querySelectorAll('[data-file-compare-sort]'))header.addEventListener('click',()=>{const key=header.getAttribute('data-file-compare-sort');direction=sort===key&&direction==='asc'?'desc':'asc';sort=key;savePrefs({sort,direction});page=0;void task(refresh);});
 on('tree',async()=>{tree=!tree;savePrefs({tree});scope='';page=0;$('tree').setAttribute('aria-pressed',String(tree));$('tree').textContent=tree?'平面檢視':'樹狀瀏覽';await refresh();});on('up',async()=>{scope=scope.split('/').slice(0,-1).join('/');page=0;await refresh();});
 on('prev-diff',()=>jumpDifference(-1));on('next-diff',()=>jumpDifference(1));
 on('prev',async()=>{page--;await refresh();});on('next',async()=>{page++;await refresh();});$('all').addEventListener('click',()=>{listing?.rows.forEach(row=>selection.selected.add(row.id));selection.paint();});$('none').addEventListener('click',()=>selection.clear());for(const side of ['left','right','skip'])on(side,()=>decide([...selection.selected],side));
 $('filtered-action').addEventListener('change',()=>{const choice=$('filtered-action').value;$('filtered-action').value='';if(choice&&currentList())void task(()=>decide(null,choice));});
 $('profile-name').addEventListener('input',control);$('profiles').addEventListener('change',()=>{const value=$('profiles').value;$('profile-name').value=value;if(value)void task(()=>updateState('profile-load',value));else control();});$('recent').addEventListener('change',()=>{const value=$('recent').value;if(value!=='')void task(()=>updateState('recent-load',Number(value)));});
 on('save-profile',async()=>{const name=$('profile-name').value.trim();if(model.profiles.some(p=>p.name===name)&&!window.confirm('取代同名比較範本？'))return;sync(await api.command('profile-save',{name,exclude:$('exclude').value,prefixes:sides.map(side=>$('prefix-'+side).value)}),{keep:true});$('profiles').value=name;status('已儲存比較範本。');});on('remove-profile',async()=>{if(window.confirm('移除範本？不會移除實體檔案。'))sync(await api.command('profile-remove',$('profiles').value),{keep:true});});
 const output=async(value)=>{const next=await api.command('output',value);if(!next.canceled){model.output=next.output;model.outputFolder=next.outputFolder;clearPreview();status(next.outputFolder?'新輸出：'+next.outputFolder:'已變更輸出方向，請重新預覽。');}else $('output').value=model.output;};
 $('output').addEventListener('change',()=>void task(()=>output($('output').value)));on('pick-output',()=>output('new'));
 async function previewChanges(bidirectional){
  clearPreview();
  const request={token:plan.token,revision:plan.revision};
  if(bidirectional)request.bidirectional=true;
  preview={...await api.command('preview',request),bidirectional};
  previewPage=0;$('preview-panel').hidden=false;
  $('preview-summary').textContent=preview.target+'\n'+preview.total+' 個檔案 · 預計寫入 '+size(preview.writeBytes)+' · 備份 '+size(preview.backupBytes)+'；不刪除額外檔案。';
  renderPreview(preview.operations);$('preview-panel').scrollIntoView({block:'nearest'});
  status(bidirectional?'雙向同步依各列保留決定，忽略單向輸出位置。請核對每個目的地。':'核對操作預覽後才可確認套用。');
 }
 on('preview',()=>previewChanges(false));
 on('sync',()=>previewChanges(true));
 for(const [id,delta] of [['preview-prev',-1],['preview-next',1]])on(id,async()=>{const next=await api.command('preview-page',{token:preview.token,page:previewPage+delta});previewPage=next.page;renderPreview(next.operations);});
 on('apply',async()=>{
  let value;
  try{value=await api.command('apply',preview.token);}
  catch(error){
   clearPreview();
   const latest=await api.command('state');
   if(!latest.plan)sync(latest);
   throw error;
  }
  if(value.canceled)return;
  sync(await api.command('state'));showResult(value);
 });
 $('cancel').addEventListener('click',()=>{
  inspection?.abort();status('正在停止…');
  void api.command('cancel').catch(error=>status(error.message,true));
 });
 api.onProgress?.(value=>status((value.phase==='extract'?'校驗 ZIP':value.phase==='scan'?'掃描比較':value.phase==='apply'?'更新寫入':'還原')+' '+value.current+'／'+value.total+' · '+value.name));
 window.fileCompareUI={open:()=>window.favoritesUI.show('file-compare'),isBusy:()=>busy,activate:()=>task(async()=>{layout();if(!plan){tree=prefs().tree;$('tree').setAttribute('aria-pressed',String(tree));$('tree').textContent=tree?'平面檢視':'樹狀瀏覽';}const pending=pendingImport;pendingImport=null;const next=pending?await api.command(pending.action,pending.value):await api.command('state');sync(next,{keep:!pending&&Boolean(next.plan)});if(next.plan)await refresh();return true;}).then(loaded=>{
  const target=returnScroll;returnScroll=null;
  if(target)restoreReview(target,loaded);
 }),fromFavorites(ids){pendingImport={action:'favorites',value:ids};if(!window.favoritesUI.show('file-compare'))pendingImport=null;},fromTracking(value){pendingImport={action:'tracking',value};if(!window.favoritesUI.show('file-compare'))pendingImport=null;}};
 document.getElementById('zip-update-file-compare')?.addEventListener('click',()=>window.fileCompareUI.open());control();
})();
