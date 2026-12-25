'use strict';
(()=>{
 const elements=new Map([...document.querySelectorAll('[id^="file-compare-"]')].map(el=>[el.id.slice(13),el])),$=id=>elements.get(id),root=$('page'),api=window.fileCompareAPI;if(!root||!api)return;
 const sides=['left','right'],labels={same:'相同',different:'不同','left-only':'僅左側','right-only':'僅右側','type-conflict':'類型衝突',blocked:'無法處理',unverified:'未確認'},choiceLabels={clear:'清除決定',skip:'跳過',left:'保留左側',right:'保留右側',merge:'已暫存合併'};
 let model={mode:'folder',sources:[null,null],profiles:[],recent:[],locations:[],runs:[],output:'right'},plan=null,listing=null,preview=null,previewPage=0,busy=false,page=0,tree=false,scope='',sort='name',direction='asc';
 const node=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
 const button=(label,task)=>{const n=node('button',label);n.type='button';n.className='btn btn-ghost';n.addEventListener('click',task);return n;};
 const option=(label,value)=>{const n=node('option',label);n.value=value;return n;};
 const size=n=>window.everythingResultColumns?.formatSize(n)||n+' B';
 let pendingImport=null,listSequence=0,displayedSequence=0,returnScroll=null,activeDifference='';
 let readyUX=false,advanced={},expanded=new Set(),appliedRules="",appliedRoots=[],currentId="",searchTimer,lastQuery=0;
 const selection=window.tableSelection.create({isBusy:()=>busy||!currentList(),changed:control});
 function describe(raw){
  const text=String(raw).split(/Error:\s*/).pop().replace(/^Error invoking remote method '[^']+':\s*/,'');
  for(const [pattern,title,next] of [
   [/掃描不完整/,'掃描不完整，已禁止寫入','請查看問題明細，修正來源後重新比較。'],
   [/唯讀檔案|輸出資料夾不可寫入|EROFS/,'目標為唯讀','請選擇其他可寫入的位置，或確認目標檔案的唯讀屬性。'],
   [/EACCES|EPERM|拒絕存取/,'存取權限不足','請檢查檔案權限、占用狀態或改選其他位置。'],
   [/路徑已存在|衝突|不是一般檔案|EEXIST|ENOTDIR/,'路徑或名稱衝突','請核對名稱及檔案類型，或改選空資料夾。'],
   [/應用程式資料|保護目錄/,'此位置受到保護','請選擇應用程式資料以外的位置。'],
   [/左右來源相同|左右來源不得互相包含/,'左右來源相同或互相包含','請重新選擇兩個獨立來源。'],
   [/重疊|互相包含/,'來源與目的地重疊','請將來源和輸出放在彼此獨立的資料夾。'],
   [/已變更|已失效|變更，請|期間變更/,'檔案或比較狀態已變更','請關閉正在編輯的檔案，再重新比較。'],
   [/ENOSPC|空間不足/,'可用空間不足','請騰出空間或更換輸出位置。'],
   [/ENOENT/,'找不到檔案或資料夾','請重新選擇位置。'],
   [/連結或特殊|符號連結|硬連結/,'不支援的連結或特殊檔案','請檢查來源或加入排除規則。'],
   [/過大|超過.*上限|大小限制/,'超出安全限制','請縮小比較範圍或調整排除規則。']
  ])if(pattern.test(text))return {title,next};
  return {title:/[一-龥]/.test(text)?text.replace(/。+$/,''):'無法完成操作',next:'請核對設定後再試。'};
 }
 function status(message,error=false){
  const toast=root.querySelector('dialog[open] .fc-notice'),bar=$('status');
  bar.classList.toggle('error',error);
  if(!error){bar.textContent=message;if(toast)toast.textContent=message;return;}
  const {title,next}=describe(message);
  bar.textContent=title+'。'+next;
  if(toast)toast.textContent=bar.textContent;
  const diagnostic=button('診斷明細',()=>{
   const body=box('problem-list',node('p',next),technical(message));
   const d=panel(title,body,[back('關閉')])();d?.addEventListener('close',()=>d.remove(),{once:true});
  });
  (toast||bar).append(diagnostic);
  if(!toast&&model.output==='new')bar.append(button('重新選擇位置',()=>$('pick-output').click()));
 }
 function technical(message){
  const detail=node('details'),copy=button('複製診斷內容',async()=>{
   try{await navigator.clipboard.writeText(String(message));copy.textContent='已複製';}
   catch{copy.textContent='無法複製，請手動選取';}
  });
  detail.append(node('summary','技術資訊'),node('pre',String(message)),copy);
  return detail;
 }
 function previewLabel(row,side){
  const kind=row[side]?.previewKind;
  return '預覽'+(side==='left'?'左側':'右側')+({image:'圖片',pdf:' PDF',text:'文字'}[kind]||'文件');
 }
 function preferredSide(row){
  if(!plan?.complete||plan.readOnly||row.folderInfo||!['same','left-only','right-only','different'].includes(row.status))return;
  if(row.status==='different'&&row.canReview&&!binary(row))return;
  return sides.find(side=>row[side]?.kind==='file'&&!row[side].archived);
 }
 function smartFile(row,method='smart',explicit){
  if(!currentList()||busy||dirty())return;
  if(!window.smartPreview||row.folderInfo||!plan.complete||plan.method!=='full')return showDetail(row);
  const {token,revision}=plan;
  const files=sides.filter(side=>row[side]?.kind==='file'&&(!explicit||explicit===side)).map(side=>({
   label:side==='left'?'左側':'右側',side,path:fullPath(row,side),size:size(row[side].size),
   open:()=>window.smartPreview.open({area:'compare',token,revision,id:row.id,side},method,valid=>{
    if(plan?.token!==token)return;
    if(valid){status('外部檢視結束，來源未變更。');return;}
    const restore={relative:row.relativePath,page,scope,expanded:[...expanded]};
    reset();status('來源已變更，先前決定已失效。請重新比較。',true);
    const bar=box('bar sp-note',node('span','來源已變更，先前決定已鎖定。'),act('重新比較','refresh',()=>void task(async()=>{
     await compare(true,restore);
     if(!plan?.complete||!currentList())return;
     const found=listing.rows.find(r=>r.relativePath===restore.relative);
     if(!found){
      status('原項目已移除或不符合目前篩選。請調整篩選或返回根目錄。');
      return;
     }
     selection.selected.add(found.id);selection.paint();
     if(found.status!=='same')focusDifference(found);
     else{
      currentId=found.id;
      if(!details.hidden)showDetail(found);
      const target=[...$('rows').children].find(t=>t.dataset.compareRow===found.id);
      target?.focus();target?.scrollIntoView({block:'nearest'});
      status('已定位原項目，兩側相同。');
     }
    })));
    tools.after(bar);
   })
  }));
  if(!files.length)return showDetail(row);
  if(files.length===1)return files[0].open();
  window.smartPreview.choose(row.relativePath.split('/').pop(),files,method,row.canReview&&!binary(row)?()=>openReview(row):null);
 }
 function previewSide(row,side){
  if(window.smartPreview&&plan?.method==='full'&&plan.complete)return smartFile(row,'inline',side);
  const {token,revision}=plan,req={token,revision,id:row.id,side};
  const valid=()=>currentList()&&plan?.token===token&&plan.revision===revision&&!dirty()&&!busy;
  if(!valid())return;
  const failed=message=>{
   if(!valid())return;
   const format=/預覽支援/.test(message),encoding=/無法辨識文字編碼/.test(message);
   const name=row.relativePath.split('/').pop();
   const hint=format?'目前無法預覽此格式。可在檔案總管中定位檔案。':
    encoding?'請使用 UTF-8 或含位元組順序標記的 UTF-16 文字檔。':
    /二進位/.test(message)?'此檔案含二進位資料，無法顯示為文字。':
    /過大|超過|上限|必須是 \d+ Mi?B 內/.test(message)?'文字檔上限 2 MiB，圖片與 PDF 上限 25 MiB。':describe(message).next;
   const formats=node('details');
   formats.append(node('summary','支援的檔案格式'),node('p','PDF、PNG、JPEG、GIF、WebP、BMP，以及 UTF-8 或 UTF-16 文字、程式碼和設定檔。程式碼只會以純文字顯示。'));
   const body=box('problem-list',node('strong',(side==='left'?'左側':'右側')+' · '+name),node('p',hint),formats,technical(message));
   const locate=act('定位檔案','folder',()=>{closeFor(body);if(valid())void task(()=>api.command('document',{...req,action:'locate'}));});
   const d=panel('無法預覽文件',body,[locate,back('關閉')])();
   d?.addEventListener('close',()=>d.remove(),{once:true});
   status(name+' · '+hint,!format);
  };
  let error;
  return task(async()=>{
   try{await api.command('document',{...req,action:'preview'});status('已開啟唯讀預覽。');}
   catch(e){error=String(e.message||e);}
  }).then(()=>{if(error)failed(error);});
 }
 function clearPreview(){if(readyUX)closeFor($('preview-panel'));clearDelivery();preview=null;$('preview-panel').hidden=true;control();}
 function currentList(){return listing&&displayedSequence===listSequence&&listing.token===plan?.token&&listing.revision===plan.revision;}
 function reset(){root.querySelector('.sp-note')?.remove();clearTimeout(searchTimer);expanded.clear();currentId='';listSequence++;activeDifference='';plan=null;listing=null;page=0;scope='';selection.clear();clearPreview();renderRows();}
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
  $('delivery-preview').disabled=busy||!allowed;$('preview').disabled=busy||!allowed||!plan?.selected;$('apply').disabled=busy||!allowed||!preview?.total;$('cancel').hidden=!busy||readyUX&&!progressBox.hidden;if(readyUX)progressBox.lastElementChild.disabled=false;$('cancel').disabled=false;
  $('prev-diff').disabled=$('next-diff').disabled=locked||!Object.entries(plan?.counts||{}).some(([key,count])=>key!=='same'&&count);
  $('prev').disabled=locked||page===0;$('next').disabled=locked||page>=listing.last;
  $('preview-prev').disabled=busy||!preview||previewPage===0;$('preview-next').disabled=busy||!preview||(previewPage+1)*100>=preview.total;
  $('up').hidden=!tree||!scope;$('up').disabled=busy;$('tree').disabled=busy||!hasPlan||model.mode==='file';
  $('output').disabled=busy||model.mode==='archive'||Boolean(plan?.readOnly);
  if(plan?.readOnly)for(const id of ['pick-output','from','format','delivery-apply'])$(id).disabled=true;
  $('pick-output').hidden=model.output!=='new';
  for(const side of sides){$('location-'+side).disabled=busy||model.mode==='file'||!model.locations?.length;$('save-location-'+side).disabled=busy||model.mode==='file'||!model.sources[sides.indexOf(side)];$('use-'+side).disabled=busy||!$('path-'+side).value.trim();}
  const local=listing?.rows.filter(row=>selection.selected.has(row.id)).length||0;
  $('selection').textContent=currentList()?'本頁已選 '+local+' · 跨頁共選 '+selected+' · 篩選結果 '+listing.filtered+' 列':listing?'正在更新清單…':'選取列與保留決定分開';
  $('run').title=!ready?'請先選擇左右兩側來源':'開始比較';
  $('save-profile').title=!ready?'請先選擇兩側來源':!$('profile-name').value.trim()?'請輸入範本名稱':'儲存目前比較範本';
  $('remove-profile').title=$('profiles').value?'移除所選範本':'請先選擇範本';
  if(readyUX)paint();
 }
 async function task(fn){if(busy)return;busy=true;control();try{return await fn();}catch(error){status(String(error.message||error),true);}finally{if(readyUX)scanning(false);busy=false;control();}}
 function sync(value,{keep=false}={}){
  if(!value||value.canceled)return;
  const previous=model;
  if(!keep)status('選擇兩個來源後開始比較。');
  model=value;if(!keep||!value.plan)reset();else if(value.plan)plan=value.plan;
  const archived=model.mode==='archive';
  $('archive-hint').hidden=!archived;
  $('method').hidden=archived;
  if(archived||previous.mode!==model.mode)$('method').value=archived?'full':layoutState.method||'full';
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
 async function updateState(action,value){if(action!=='mode'&&!guardChange())return;const before=sides.map(s=>$('path-'+s).value),old=model.sources,rule=$('exclude').value;const next=await api.command(action,value);if(next&&!next.canceled){
   sync(next);
   const preset=action==='profile-load'?next.profiles.find(x=>x.name===value):action==='recent-load'?next.recent[value]:null;
   if(!preset&&action!=='mode'){
    $('exclude').value=rule;
    if(['choose','source','location','choose-folder'].includes(action))sides.forEach((s,i)=>{if((value?.side??value)!==i&&old[i]?.path===model.sources[i]?.path)$('path-'+s).value=before[i];});
   }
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
 function summary(view){return '路徑欄 '+view.width+'% · 左側 '+(view.sourceWidth||420)+' px · '+(view.tree?'樹狀':'平面')+' · '+({name:'名稱',left:'左側',right:'右側',status:'狀態',date:'修改時間',action:'操作'}[view.sort]||'名稱')+(view.direction==='desc'?'降冪':'升冪')+' · 範本快照 '+view.profiles.length+' 個';}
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
  if(!split&&window.resizableSplit)split=window.resizableSplit.attach(root.querySelector('.file-compare-sides'),{width:420,min:240,max:960,label:'左右來源寬度',save:sourceWidth=>{remember({[model.mode]:sourceWidth/Math.max(1,root.querySelector(".file-compare-sides").clientWidth-6)});savePrefs({sourceWidth});}});
  if(split?.handle&&!split.handle.dataset.fc){split.handle.dataset.fc='1';split.handle.addEventListener('dblclick',e=>{e.stopImmediatePropagation();remember({[model.mode]:.5});adjustSplit();},true);}
  adjustSplit();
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
    if(!zip)a.append(button('定位輸出',()=>void task(()=>api.command('locate-result',run.id))));
    if(run.status!=='restored')a.append(button('還原',()=>void task(async()=>{
     if(!guardChange())return;
     const changes=await invoke('undo-preview');
     if(!Array.isArray(changes))throw Error('無法取得還原預覽');
     const label={recover:'復原備份',remove:'移除新增',conflict:'保留衝突',skipped:'略過'};
     const summary=Object.entries(label).map(([key,name])=>name+' '+changes.filter(x=>x.state===key).length).join(' · ');
     const lines=changes.map(x=>[label[x.state],x.relative,x.error].filter(Boolean).join('　')).join('\n');
     $('history-result').textContent=summary+'\n'+lines;
     if(!changes.some(x=>['remove','recover'].includes(x.state)))return status('沒有可安全還原的項目。');
     if(!window.confirm('還原預覽\n'+summary+'\n'+lines.slice(0,1400)+(lines.length>1400?'…\n完整內容請返回歷程查看':'')+'\n繼續核對還原？'))return;
     const result=await invoke('undo');if(!result.canceled){sync(await api.command('state'));await loadLibrary();showResult(result);}
    })));
   }
   return a;
  }));
  if(!filtered.length){
   const any=model.runs.length+library.zip.length+library.text.length;
   $('history').replaceChildren(box('empty-history',node('strong',any?'沒有符合的記錄':'尚無執行紀錄'),
    node('p',any?'請放寬篩選條件或清除搜尋文字。':'完成更新或建立備份後，可在這裡查看結果、核對備份與還原。')));
  }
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
 function showResult(value){root.querySelectorAll('dialog[open]').forEach(d=>d.close());past();$('history-panel').open=true;$('history-panel').scrollIntoView({block:'nearest'});$('history-result').textContent='更新 '+value.applied+' · 還原 '+value.restored+' · '+value.status+'\n'+value.rows.map(r=>r.relative+' · '+r.state+(r.error?' · '+r.error:'')).join('\n');status('操作完成：'+value.status+(value.runIds?.length?' · 請按目的地分別檢視還原紀錄。':''),value.status!=='completed'&&value.status!=='restored');}
 function renderCounts(){
  $('counts').textContent=plan?Object.entries(labels).map(([key,label])=>label+' '+(plan.counts[key]||0)).join(' · ')+' · 排除 '+plan.excluded+' · 已決定 '+plan.selected:'尚未比較';
  const limited=plan?.method==='quick'||plan?.method==='basic';
  $('full').hidden=!limited;
  const errors=$('errors');
  errors.replaceChildren();errors.hidden=!plan||plan.complete&&!plan.readOnly;
  if(!plan)return;
  if(limited)errors.append(node('span',(plan.method==='quick'?'快速內容比較':'基本比較 · 僅核對大小及修改時間，內容未驗證')+'。整批唯讀，更新或匯出前請改用完整比較。'));
  else if(plan.readOnly)errors.append(node('span','整批唯讀 · '+plan.largeFiles+' 項超過寫入上限。請排除大檔或改選來源後重新比較。'));
  if(!plan.complete){
   const grouped=new Map(),total=plan.failureCount||plan.errors.length;
   for(const error of plan.errors){
    const {title}=describe(error.split('：').slice(1).join('：')||error);
    const list=grouped.get(title)||[];list.push(error);grouped.set(title,list);
   }
   const problem=button('查看問題',()=>{
    const body=box('problem-list');
    if(total>plan.errors.length)body.append(node('p','共 '+total+' 個問題，列出前 '+plan.errors.length+' 個。'));
    for(const [title,items] of grouped){
     const group=node('details');group.open=true;
     group.append(node('summary',title+' · '+items.length));
     for(const item of items){
      const name=item.split('：')[0],row=node('p',name);
      const diag=node('details');diag.append(node('summary','診斷明細'),node('p',item));
      row.append(button('在清單定位',()=>{closeFor(body);clearFilters();$('query').value=name.slice(0,1000);filterRows();}),diag);
      group.append(row);
     }
     body.append(group);
    }
    const d=panel('掃描問題',body,[back('關閉')])();d.addEventListener('close',()=>d.remove(),{once:true});
   });
   errors.append(box('problems',node('strong','掃描不完整 · '+total+' 個問題，已禁止寫入'),node('span',[...grouped.keys()].slice(0,2).join('、')),problem,button('重新掃描',()=>$('rerun').click())));
  }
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
   const decision=node('td'),select=node('select');select.setAttribute('aria-label','保留 '+row.relativePath);select.append(option(choiceLabels.skip,'skip'));for(const side of sides)if(allowed(row,side))select.append(option(choiceLabels[side],side));if(row.decision==='merge')select.append(option(choiceLabels.merge,'merge'));select.value=row.decision;const unavailable=!plan?.complete||plan.readOnly||!['different','left-only','right-only'].includes(row.status)||isFolder;select.disabled=busy||unavailable;select.dataset.permanentDisabled=String(unavailable);select.addEventListener('change',()=>{const choice=select.value;select.value=row.decision==='skip'&&!row.explicit?'clear':row.decision;void task(()=>decide([row.id],choice,row));});if(unavailable)decision.append(node('span',plan.readOnly?(row.large?'大檔唯讀':'整批唯讀'):isFolder?'資料夾（僅檢視）':row.status==='same'?'無須處理':'不可處理'));else decision.append(select);
   if(row.canReview&&plan?.complete&&!plan.readOnly){
    const actions=node('div');actions.className='file-compare-decisions';
    if(row.decision==='merge')actions.classList.add('is-staged');
    const review=button(row.decision==='merge'?'檢視暫存合併':'查看文字差異',()=>void openReview(row));review.className='btn btn-ghost';review.dataset.reviewAction='true';
    if(row.textReadOnly)review.textContent='查看文字差異（唯讀）';
    actions.append(select,review);decision.append(actions);
   }else if(!unavailable&&row.textLimitMiB){
    decision.append(node('small','超過 '+row.textLimitMiB+' MiB，無法檢視文字差異'));
   }
   tr.append(cell,name,field('left'),state,field('right'),decision);decorate(tr,row,name,state,decision,select,isFolder);return tr;
  }));
  $('page-status').textContent=listing?`${listing.files} 個檔案 · ${listing.total-listing.files} 個資料夾 · ${listing.filtered} 列 · ${listing.page+1}／${listing.last+1} 頁`:'沒有比較結果';$('scope').textContent=tree?(scope||'根目錄'):'';for(const header of root.querySelectorAll('[data-file-compare-sort]')){const key=header.getAttribute('data-file-compare-sort'),active=key===sort;header.textContent=({name:'名稱 / 相對路徑',left:'左側大小',right:'右側大小',status:'狀態'})[key]+(active?(direction==='asc'?' ▲':' ▼'):'');header.parentElement.setAttribute('aria-sort',active?(direction==='asc'?'ascending':'descending'):'none');}selection.paint();
 }
 async function refresh(jump,restorePath){
  if(!plan)return;
  const current=displayedSequence===listSequence,sequence=++listSequence,token=plan.token;
  const filter={query:$('query').value,status:$('status-filter').value,scope,tree:tree&&model.mode!=='file',advanced:{...advanced,compact:!!layoutState.compact,expanded:[...expanded]}};
  control();
  let next;
  try{next=await api.command('list',{token,...filter,page,sort,direction,jump,restorePath});}
  catch(error){
   if(sequence!==listSequence||plan?.token!==token)return;
   listing=null;renderRows();throw error;
  }
  if(sequence!==listSequence||plan?.token!==token)return;
  displayedSequence=sequence;
  if(!busy)status('已更新篩選結果，共 '+next.filtered+' 項。');
  if(!jump||next.differenceId||!current){
   listing={...next,filter};plan=listing;page=listing.page;renderRows();if(!details.hidden||model.mode==='file')showDetail(listing.rows.find(r=>r.id===currentId)||listing.rows[0]);
  }
  control();
  if(jump)focusDifference(next.rows.find(row=>row.id===next.differenceId));
 }
 $('rows').addEventListener('keydown',event=>{
  const tr=event.target;
  if(tr.parentElement!==$('rows')||tr!==document.activeElement||busy||!currentList()||event.defaultPrevented||event.isComposing||event.altKey||(event.ctrlKey&&event.key!=='Enter')||event.metaKey||event.shiftKey)return;
  if(document.querySelector('dialog[open],#favorite-context-menu:not(.hidden)'))return;
  const index=tr.sectionRowIndex,row=listing.rows[index];
  if(!row||row.id!==tr.dataset.compareRow||dirty())return;
  if(event.key==='Enter'||event.key===' '){
   event.preventDefault();if(event.key===' ')event.stopPropagation();if(row.folderInfo||!window.smartPreview)inspectRow(row);else smartFile(row,event.ctrlKey?'reveal':event.key===' '?'inline':'smart');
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
 },true);
 function focusDifference(row){
  if(!row){status('目前篩選範圍內沒有更多差異。');return;}
  activeDifference=row.id;currentId=row.id;if(!details.hidden)showDetail(row);counter.textContent='差異 '+(activeIndex()+1)+' / '+listing.differences;
  for(const tr of $('rows').children){
   const active=tr.dataset.compareRow===row.id;
   tr.classList.toggle('file-compare-active-diff',active);
   if(active){tr.focus();tr.scrollIntoView({block:'nearest'});}
  }
  status('已定位差異：'+row.relativePath);
 }
 async function compare(approved=false,restore){
  root.querySelector('.sp-note')?.remove();
  if(approved!==true&&!guardChange())return;
  const rulesText=$('exclude').value;
  const roots=sides.map(s=>[$('prefix-'+s).value,$('secret-'+s).value]);
  if(changedPaths()){
   sync(await api.command('sources',sides.map(cleaned)));
   $('exclude').value=rulesText;
   sides.forEach((s,i)=>{[$('prefix-'+s).value,$('secret-'+s).value]=roots[i];});
  }
  reset();appliedRules=rulesText;appliedRoots=roots.map(x=>x[0]);
  scanning(true);status('正在掃描比較…');root.classList.remove('fc-only');
  const archives=sides.map(side=>({prefix:$('prefix-'+side).value,password:$('secret-'+side).value}));
  for(const side of sides)$('secret-'+side).value='';
  plan=await api.command('compare',{rememberSources:layoutState.rememberSources!==false,method:model.mode==='archive'?'full':$('method').value||'full',exclude:$('exclude').value,archives});
  if(model.mode==='archive')$('source-summary').textContent=sides.map((side,i)=>model.sources[i].path+(model.sources[i].kind==='archive'?' → /'+archives[i].prefix:'')).join(' ↔ ');
  if(restore&&plan.complete){
   page=restore.page;scope=restore.scope;expanded=new Set(restore.expanded);
  }
  await refresh(undefined,restore?.relative);$('sources').open=false;status(plan.complete?plan.readOnly?'比較完成，整批唯讀。':'內容比較完成，預設不選擇寫入。':'掃描不完整，請修正來源後重新比較。',!plan.complete);const next=await api.command('state');model.recent=next.recent;$('recent').replaceChildren(option('選擇最近比較',''),...(model.recent||[]).map((x,i)=>option(x.paths.map((p,i)=>p+(x.prefixes?.[i]?' → /'+x.prefixes[i]:'')).join(' ↔ '),String(i))));}
 function jumpDifference(delta,anchor=activeDifference){
  if(!listing)return;
  if(displayedSequence===listSequence){
   const rows=listing.rows;
   let start=rows.findIndex(row=>row.id===anchor);
   if(start<0)start=delta>0?-1:rows.length;
   for(let i=start+delta;i>=0&&i<rows.length;i+=delta){
    if(!rows[i].folderInfo&&rows[i].status!=='same')return focusDifference(rows[i]);
   }
   if(delta>0?page>=listing.last:page===0)return focusDifference();
  }
  return refresh({delta,id:anchor});
 }
 async function decide(ids,choice,row,set=listing){
  if(dirty()||!currentList()||!plan.complete||plan.readOnly||!choice||choice==='merge')return;
  const {token,revision,filter,scopeKey,filtered}=set;
  const request={token,revision,choice,...(ids?{ids}:{filter,scopeKey})};
  if(row?.decision==='merge'){
   if(!window.confirm('取代「'+row.relativePath+'」的暫存合併為「'+choiceLabels[choice]+'」？原暫存內容將丟失。'))return;
   request.replaceMerge=true;
  }
  if(!row){
   const {accepted,skipped,protectedCount}=await api.command('decision-counts',request);
   const range=set!==listing&&filter.status==='decided'?'跨頁全部決定（包含篩選外）':filter.advanced?.subtree?'整個資料夾 /'+filter.advanced.subtree+' · '+filtered+' 項':ids?'跨頁已選 '+ids.length+' 項':'全部篩選 '+filtered+' 項 · '+(filter.tree?'樹狀':'平面')+' /'+filter.scope+' · '+[...$('status-filter').options].find(option=>option.value===filter.status).textContent+' · '+(filter.query||'無關鍵字');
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
 function renderPreview(operations){$('preview-rows').replaceChildren(...operations.map(item=>{const tr=node('tr');tr.append(node('td',item.action),node('td',item.from),node('td',item.destination),node('td',size(item.size)));return tr;}));$('preview-page').textContent=preview?`${(preview.visible??preview.total)} 個 · ${previewPage+1}／${Math.max(1,Math.ceil((preview.visible??preview.total)/100))} 頁`:'';control();}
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
  $('prefix-'+side).addEventListener('input',()=>{invalidateInput();});
  on('choose-'+side,()=>updateState('choose',index));on('use-'+side,()=>updateState('source',{side:index,path:$('path-'+side).value.trim().replace(/^"(.*)"$/,'$1')}));$('path-'+side).addEventListener('input',invalidateInput);$('path-'+side).addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();void task(()=>updateState('source',{side:index,path:cleaned(side)}));}});
  on('save-location-'+side,async()=>{sync(await api.command('location-save',index),{keep:true});status('已儲存至共用常用位置。');});
  $('location-'+side).addEventListener('change',()=>{const value=$('location-'+side).value;if(value!=='')void task(()=>updateState('location',{side:index,...model.locations[Number(value)]}));});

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
  if(!await updateState('swap'))return;
  sides.forEach((side,i)=>{$('prefix-'+side).value=prefixes[1-i];$('secret-'+side).value='';});
 });on('run',compare);on('rerun',compare);
 on('full',()=>{$('method').value='full';return compare();});
 $('method').addEventListener('change',()=>{
  if((plan?.selected||plan?.skips)&&!window.confirm('切換比較方式會清除本次決定及暫存合併。確定切換？')){
   $('method').value=plan.method||'full';return;
  }
  if(plan){reset();void api.command('discard-plan').catch(e=>status(e.message,true));}remember({method:$('method').value});
  status('比較方式已變更，請重新比較。');
 });
 $('exclude').addEventListener('input',invalidateInput);for(const [id,value] of [['exclude-flutter','.git\n.dart_tool\n.fvm\nbuild\ncoverage'],['exclude-dotnet','.git\n**/bin\n**/obj\n.vs']])$(id).addEventListener('click',()=>{$('exclude').value=value;invalidateInput();});
 function filterRows(event){
  if(busy||event?.isComposing)return;
  clearTimeout(searchTimer);page=0;selection.clear();void refresh().catch(error=>status(error.message,true));
 }
 $('query').addEventListener('input',e=>{if(e.isComposing)return;clearTimeout(searchTimer);const now=performance.now();listSequence++;control();if(!lastQuery||now-lastQuery>100||!e.isTrusted)filterRows();else searchTimer=setTimeout(filterRows,100);lastQuery=now;});
 $('query').addEventListener('compositionend',filterRows);

 for(const header of root.querySelectorAll('[data-file-compare-sort]'))header.addEventListener('click',()=>{const key=header.getAttribute('data-file-compare-sort');direction=sort===key&&direction==='asc'?'desc':'asc';sort=key;savePrefs({sort,direction});page=0;void task(refresh);});
 on('tree',async()=>{tree=!tree;savePrefs({tree});scope='';page=0;$('tree').setAttribute('aria-pressed',String(tree));$('tree').textContent=tree?'平面檢視':'樹狀瀏覽';await refresh();});on('up',async()=>{scope=scope.split('/').slice(0,-1).join('/');page=0;await refresh();});
 on('prev-diff',()=>jumpDifference(-1));on('next-diff',()=>jumpDifference(1));
 on('prev',async()=>{page--;await refresh();});on('next',async()=>{page++;await refresh();});$('all').addEventListener('click',()=>{listing?.rows.forEach(row=>selection.selected.add(row.id));selection.paint();});$('none').addEventListener('click',()=>selection.clear());for(const side of ['left','right','skip'])on(side,()=>decide([...selection.selected],side));
 $('filtered-action').addEventListener('change',()=>{const choice=$('filtered-action').value;$('filtered-action').value='';if(choice&&currentList())void task(()=>decide(null,choice));});
 $('profile-name').addEventListener('input',control);$('profiles').addEventListener('change',()=>{const value=$('profiles').value;$('profile-name').value=value;if(value)void task(()=>updateState('profile-load',value));else control();});$('recent').addEventListener('change',()=>{const value=$('recent').value;if(value!=='')void task(()=>updateState('recent-load',Number(value)));});
 on('save-profile',async()=>{const name=$('profile-name').value.trim();if(model.profiles.some(p=>p.name===name)&&!window.confirm('取代同名比較範本？'))return;sync(await api.command('profile-save',{name,exclude:$('exclude').value,prefixes:sides.map(side=>$('prefix-'+side).value)}),{keep:true});$('profiles').value=name;status('已儲存比較範本。');});on('remove-profile',async()=>{if(window.confirm('移除範本？不會移除實體檔案。'))sync(await api.command('profile-remove',$('profiles').value),{keep:true});});
 const output=async(value)=>{const next=await api.command('output',value);if(!next.canceled){model.output=next.output;model.outputFolder=next.outputFolder;clearPreview();renderRows();status(next.outputFolder?'新輸出：'+next.outputFolder:'已變更輸出方向，請重新預覽。');}else $('output').value=model.output;};
 $('output').addEventListener('change',()=>void task(()=>output($('output').value)));on('pick-output',()=>output('new'));
 async function previewChanges(bidirectional){
  clearPreview();
  const request={token:plan.token,revision:plan.revision};
  if(bidirectional)request.bidirectional=true;
  preview={...await api.command('preview',request),bidirectional};
  previewPage=0;pq.value=pt.value='';$('preview-panel').hidden=false;operationPanel();
  $('preview-summary').textContent=preview.target+'\n新增 '+preview.added+' · 覆寫 '+(preview.total-preview.added)+' · 跳過 '+plan.skips+' · 合併 '+plan.merged+' · 無需寫入 '+(plan.selected-preview.total)+' · 篩選外決定 '+listing.outside+'\n'+preview.total+' 個檔案 · 預計寫入 '+size(preview.writeBytes)+' · 備份 '+size(preview.backupBytes)+(preview.available==null?'':' · 預估剩餘 '+size(preview.available))+'；不刪除額外檔案。';
  renderPreview(preview.operations);$('preview-panel').scrollIntoView({block:'nearest'});
  status(bidirectional?'雙向同步依各列保留決定，忽略單向輸出位置。請核對每個目的地。':'核對操作預覽後才可確認套用。');
 }
 on('preview',()=>previewChanges(false));
 on('sync',()=>previewChanges(true));
 for(const [id,delta] of [['preview-prev',-1],['preview-next',1]])$(id).onclick=()=>loadPreview(previewPage+delta);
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
 api.onProgress?.(value=>{if(!progressBox.hidden){progressBox.firstChild.textContent=({extract:'校驗 ZIP',scan:'掃描比較',hash:'核對內容'})[value.phase]||'正在比較';progressBox.querySelector('span').textContent=value.name+' · '+(value.bytes===undefined?value.current+' / '+value.total:value.current+' 項 · 已讀取 '+size(value.bytes))+' · '+((Date.now()-scanTime)/1000).toFixed(1)+' 秒';}status((value.phase==='extract'?'校驗 ZIP':value.phase==='scan'?'掃描比較':value.phase==='apply'?'更新寫入':'還原')+' '+value.current+'／'+value.total+' · '+value.name);});
 window.fileCompareUI={open:()=>window.favoritesUI.show('file-compare'),isBusy:()=>busy,activate:()=>task(async()=>{layout();if(!plan){tree=prefs().tree;$('tree').setAttribute('aria-pressed',String(tree));$('tree').textContent=tree?'平面檢視':'樹狀瀏覽';}const pending=pendingImport;pendingImport=null;const next=pending?await api.command(pending.action,pending.value):await api.command('state');sync(next,{keep:!pending&&Boolean(next.plan)});if(next.plan)await refresh();return true;}).then(loaded=>{
  const target=returnScroll;returnScroll=null;
  if(target)restoreReview(target,loaded);
 }),fromFavorites(ids){if(!guardChange())return;pendingImport={action:'favorites',value:ids};if(!window.favoritesUI.show('file-compare'))pendingImport=null;},fromTracking(value){if(!guardChange())return;pendingImport={action:'tracking',value};if(!window.favoritesUI.show('file-compare'))pendingImport=null;}};
  const paths={
   panel:'M3 4h18v16H3zM15 4v16',plus:'M12 4v16M4 12h16',grid:'M3 3h18v18H3zM3 9h18M3 15h18M9 3v18M15 3v18',
   folder:'M2 6V4h7l3 3h10v13H2V6Z',doc:'M5 2h9l5 5v15H5zM14 2v6h5M8 12h8M8 16h8',
   pin:'M14 2l8 8-4 1-5 5-1 4-8-8 4-1 5-5zM8 16l-6 6',
   clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6v6l4 2',
   close:'M5 5l14 14M19 5 5 19',copy:'M9 9h12v12H9zM5 15H3V3h12v2',more:'M4 12h1m6 0h1m6 0h1',
   swap:'M3 7h17l-4-4M21 17H4l4 4',play:'M6 3v18l14-9z',search:'M16 16l6 6M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
   full:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',settings:'M2 7h5m4 0h11M2 17h11m4 0h5M7 4h4v6H7zM13 14h4v6h-4z',
   up:'M5 15l7-7 7 7',down:'M5 9l7 7 7-7',merge:'M6 3v12a4 4 0 0 0 4 4h9M6 7h13m-3-3 3 3-3 3m0 6 3 3-3 3'
  };
  const iconCache=new Map();
  function icon(el,key,only=false){
   if(only){el.setAttribute('aria-label',el.title||el.textContent);el.title=el.getAttribute('aria-label');el.textContent='';}
   if(iconCache.has(key)){el.prepend(iconCache.get(key).cloneNode(true));return el;}
   const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
   svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
   const path=document.createElementNS(svg.namespaceURI,'path');
   path.setAttribute('d',paths[key]);svg.append(path);iconCache.set(key,svg.cloneNode(true));el.prepend(svg);return el;
  }

 Object.assign(paths,{logo:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',hamb:'M3 5h18M3 12h18M3 19h18',star:'M12 2l3 6.5 7 .9-5 5 1.2 7-6.2-3.3-6.2 3.3 1.2-7-5-5 7-.9z',next:'M9 5l7 7-7 7',back:'M15 5l-7 7 7 7',arr:'M3 12h18m-6-6 6 6-6 6',zip:'M3 6h18v15H3zM2 3h20v4H2zM10 10h4m-4 4h4m-4 4h4',sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19m0-14-1.5 1.5m-11 11L5 19',tree:'M3 3h6v5H3zM13 11h8v4h-8zM13 18h8v4h-8zM6 8v12h7M6 13h7',list:'M3 5h1m5 0h12M3 12h1m5 0h12M3 19h1m5 0h12',check:'M4 12l5 5L20 6',undo:'M8 5l-5 5 5 5M3 10h12a5 5 0 0 1 0 10h-3',redo:'M16 5l5 5-5 5M21 10H9a5 5 0 0 0 0 10h3',eye:'M2 12Q12 -3 22 12Q12 27 2 12M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',save:'M4 3h13l4 4v14H3V3zM8 3v6h8V3M7 21v-8h10v8',lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3',img:'M3 4h18v16H3zM3 17l6-6 4 4 3-3 5 5M15 8h1',code:'M7 7l-5 5 5 5m10-10 5 5-5 5M14 3l-4 18',filter:'M2 4h20l-8 9v6l-4 2v-8z',refresh:'M20 9a8 8 0 1 0 0 6M20 4v5h-5',warn:'M12 3L2 21h20zM12 9v5m0 3v.5',book:'M12 6Q7 2 2 5v15q5-3 10 1 5-4 10-1V5q-5-3-10 1v15',gear:'M5 5l4-1 3-2 3 2 4 1 1 4 2 3-2 3-1 4-4 1-3 2-3-2-4-1-1-4-2-3 2-3zM16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',map:'M12 22S4 14 4 9a8 8 0 0 1 16 0c0 5-8 13-8 13zM15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0'});

 // Comparison shell. Keep the same controls so imports, settings, journal,
 // native confirmations and review callbacks all use the original handlers.
 const box=(name,...children)=>{const el=node('div');el.className='fc-'+name;el.append(...children);return el;};
 const act=(text,key,fn,only=false)=>icon(button(text,fn),key,only);
 const field=(hint,type='search')=>{const el=node('input');el.type=type;el.placeholder=hint;el.setAttribute('aria-label',hint);return el;};
 const configKey='bfs.compare.layout.213';
 let layoutState={};
 try{layoutState=JSON.parse(localStorage.getItem(configKey))||{};}catch{}
 const remember=patch=>{Object.assign(layoutState,patch);try{localStorage.setItem(configKey,JSON.stringify(layoutState));}catch{status('無法儲存版面偏好',true);}};
 const workspace=box('workspace'),sidebar=node('aside'),top=root.querySelector('header'),foot=root.querySelector('footer'),scroll=$('scroll'),source=$('sources');
 const result=$('rows').closest('section'),presets=root.querySelector('.file-compare-presets'),rules=root.querySelector('.file-compare-options');
 const settings=scroll.querySelector('details'),deliver=$('from').closest('details'),historyPanel=$('history-panel'),table=$('rows').closest('table'),batch=root.querySelector('.file-compare-batch');
 const prior=box('store');prior.hidden=true;
 const statusBar=box('status',$('status'),$('cancel'),result.querySelector('.zip-browser-pager'));
 root.append(sidebar,workspace,prior);
 workspace.append(top,scroll,foot,statusBar);
 sidebar.className='fc-side';
 window.resizableSplit?.attach(root,{width:layoutState.width||224,resetWidth:224,step:12,min:184,max:360,label:'比較工作欄寬度',save:width=>remember({width})});
 function panel(title,body,actions=[],wide=false){
  const dlg=node('dialog');dlg.className='fc-modal'+(wide?' fc-wide':'');dlg.setAttribute('aria-label',title);
  const close=()=>{if(!busy)dlg.close();};
  dlg.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
  if(['進階篩選','顯示與排序','管理工作','比較設定','操作預覽'].includes(title)&&actions.length)actions.at(-1).className='btn btn-primary';
  const heading=node('h3',title),message=node('div');message.className='fc-notice';
  dlg.append(box('heading',heading,act('關閉','close',close,true)),body,message,box('actions',...actions));
  root.append(dlg);
  return function open(){
   if(busy&&!['操作預覽','執行歷程','執行結果'].includes(title))return;
   if(body.tagName==='DETAILS')body.open=true;
   message.textContent='';if(!dlg.open)dlg.showModal();
   return dlg;
  };
 }
 const closeFor=el=>el.closest('dialog')?.close();
 const back=label=>button(label,e=>closeFor(e.currentTarget));
 const settingsBox=box('preferences'),openPrefs=panel('比較設定',settingsBox,[back('完成')]);
 const jobs=panel('管理工作',presets,[back('完成')]);
 const prefsPanel=()=>{selectPage(0);return openPrefs();};
 const past=panel('執行歷程',historyPanel,[back('關閉')],true);
 const packagePanel=panel('變更 ZIP 及人工核對清單',deliver,[back('返回比較')],true);
 const rulePanel=window.compareRulesUI({$,api,panel,box,act,node,button,field,option,size,prior,rules,back,
  prefs:layoutState,remember,getModel:()=>model,changedPaths,guardChange,
  apply:()=>{remember({method:$('method').value});invalidateInput();void task(()=>compare(true));}
 });
 const jobSearch=field('搜尋比較工作…'),list=box('jobs'),nav=box('nav'),temp=[];
 let group=0;
 function fold(toggle){remember({collapse:toggle});root.classList.toggle('fc-fold',toggle);}
 fold(!!layoutState.collapse);
 const toggleSide=act('顯示比較工作','panel',()=>{fold(false);if(matchMedia('(max-width:1130px)').matches)root.classList.toggle('fc-drawer');else root.classList.remove('fc-drawer');},true);
 function start(){
  if(!guardChange())return;
  if(model.sources.some(Boolean))temp.unshift({mode:model.mode,paths:model.sources.map(x=>x?.path||null),prefixes:sides.map(s=>$('prefix-'+s).value),exclude:$('exclude').value});
  temp.splice(10);
  void task(async()=>{sync(await api.command('sources',[null,null]));$('exclude').value='';$('profile-name').value='';$('profiles').value='';status('選擇兩個來源開始比較');});
 }
 const jobTitle=box('heading',node('h3','比較工作'),act('新增比較','plus',start,true),act('收合工作欄','panel',()=>{fold(true);root.classList.remove('fc-drawer');},true));
 const fresh=act('臨時比較','plus',start);
 const navItems=['全部工作','已釘選','最近使用','本次暫存'].map((title,i)=>act(title,['grid','pin','clock','doc'][i],()=>{group=i;drawJobs();}));
 nav.append(fresh,...navItems);
 const sideFoot=box('side-foot');sideFoot.classList.add('studio-side-foot');
 sidebar.append(jobTitle,jobSearch,box('side-scroll',nav,list),sideFoot);
 sideFoot.append(act('常用位置','map',()=>{selectPage(1);openPrefs();}),act('執行歷程','clock',past),act('管理工作','folder',jobs),act('比較設定','settings',prefsPanel));
 jobSearch.oninput=drawJobs;
 function drawJobs(){
  const pins=new Set(Array.isArray(layoutState.pins)?layoutState.pins:[]);
  const groups=[model.profiles,model.profiles.filter(p=>pins.has(p.name)),model.recent,temp];
  navItems.forEach((b,i)=>{b.querySelector('small')?.remove();b.append(node('small',groups[i].length));b.setAttribute('aria-pressed',String(group===i));});
  list.replaceChildren();
  groups[group].forEach((p,i)=>{
   const name=p.name||p.paths.map(s=>s?.split(/[\\/]/).pop()||'—').join(' ↔ ');
   if(![name,...p.paths].join(' ').toLowerCase().includes(jobSearch.value.toLowerCase()))return;
   const item=act(name,({archive:'zip',file:'doc',folder:'folder'})[p.mode],()=>void task(async()=>{
    if(group!==3){await updateState(group===2?'recent-load':'profile-load',group===2?i:p.name);if(group!==2)$('profile-name').value=p.name;}
    else if(guardChange()){
     if(p.mode!==model.mode)sync(await api.command('mode',p.mode));
     sync(await api.command('sources',p.paths));$('exclude').value=p.exclude;
     sides.forEach((s,j)=>{$('prefix-'+s).value=p.prefixes[j];});
    }
    root.classList.remove('fc-drawer');
   }));
   item.title=p.paths.join('\n');const line=box('job',item);
   if(p.name){
    const pinned=pins.has(name),pin=act(pinned?'取消釘選':'釘選','pin',()=>{pinned?pins.delete(name):pins.add(name);remember({pins:[...pins]});drawJobs();},true);
    pin.setAttribute('aria-pressed',String(pinned));line.append(pin);
   }
   list.append(line);
  });
  if(!list.childElementCount)list.append(node('p',jobSearch.value?'沒有相符工作':'尚無工作'));
 }
 const extra=box('extra',$('duplicates'),$('sync'),button('匯出變更 ZIP',packagePanel),button('比較設定',prefsPanel),button('儲存／管理工作',jobs),button('執行歷程',past));
 prior.append(extra);
 function more(event){
  const items=[...extra.children].filter(b=>!b.hidden).map(b=>({
   label:b.textContent,disabled:b.disabled,run:()=>b.click(),danger:b===clearAll,
   icon:b===clearAll?'reset':b===$('duplicates')?'copy':b===$('sync')?'sync':b.textContent.includes('匯出')?'download':b.textContent.includes('歷程')?'clock':b.textContent.includes('工作')?'folder':'settings',
   separator:b===clearAll||b.textContent==='比較設定'
  }));
  window.favoritesUI.showMenu({currentTarget:event.currentTarget},items);
 }
 const add=act('新增比較','plus',start);add.className='btn btn-primary';
 top.prepend(toggleSide);
 top.append(box('end',act('執行歷程','clock',past,true),act('更多操作','more',more,true),add));
 extra.addEventListener('click',e=>{if(e.target.closest('button'))closeFor(extra);},true);
 const chips=box('chips'),counter=node('span'),mark=field('選取本頁','checkbox');
 mark.onchange=()=>{for(const r of listing.rows)if(mark.checked)selection.selected.add(r.id);else selection.selected.delete(r.id);selection.paint();};
 const head=table.tHead.rows[0];
 const column=node('span');column.className='fc-grab';column.title='拖動調整名稱欄寬度，雙擊重設';head.cells[1].append(column);
 column.onpointerdown=event=>{column.setPointerCapture(event.pointerId);};
 column.onpointermove=event=>{if(!column.hasPointerCapture(event.pointerId))return;const pct=(event.clientX-head.cells[1].getBoundingClientRect().x)*100/table.clientWidth;$('width').value=Math.round(pct);root.style.setProperty('--compare-path',$('width').value+'%');};
 column.onpointerup=()=>savePrefs({width:Number($('width').value)});
 column.ondblclick=()=>{root.style.setProperty('--compare-path','34%');$('width').value='34';savePrefs({width:34});};
 head.cells[0].append(mark);head.cells[5].textContent='比較決定';head.append(node('th','預計操作'),node('th',''));
 $('status-filter').append(option('已決定','decided'),option('待處理','pending'),option('錯誤及衝突','errors'));
 const rangeFields={ext:field('例如 dart, json','text'),min:field('最小 KB','number'),max:field('最大 KB','number'),since:field('開始日期','date'),until:field('結束日期','date')};
 const states=Object.keys(labels).map(k=>{const cb=field(labels[k],'checkbox');cb.value=k;return cb;});
 const tagged=(name,input)=>{const label=node('label',name);if(input.type==='checkbox')label.prepend(input);else label.append(input);return label;};
 const pendingStatus=$('status-filter').cloneNode(true);pendingStatus.removeAttribute('id');prior.append($('status-filter'));
 const filterBox=box('filters',tagged('快速篩選',pendingStatus),box('checks',...states.map(c=>tagged(labels[c.value],c))),...Object.values(rangeFields).map((el,i)=>tagged(['副檔名','最小 KB','最大 KB','起始日期','結束日期'][i],el)));
 function clearFilters(){
  for(const f of Object.values(rangeFields))f.value='';
  for(const cb of states)cb.checked=false;
  $('status-filter').value='all';$('query').value='';advanced={};scope='';filterRows();
 }
 function setFilters(){
  const next=Object.fromEntries(Object.entries(rangeFields).filter(([,f])=>f.value).map(([k,f])=>[k,f.value]));
  if(Number(next.min)<0||Number(next.max)<0||Number(next.min)>Number(next.max)||next.since>next.until)return status('請核對範圍上下限。',true);
  const ss=states.filter(c=>c.checked).map(c=>c.value);if(ss.length>1)next.states=ss;
  $('status-filter').value=pendingStatus.value;advanced=next;closeFor(filterBox);filterRows();
 }
 const matchCount=node('output');
 filterBox.append(matchCount);
 let filterSeq=0;
 function updateMatches(){
  const seq=++filterSeq;
  matchCount.textContent='計算中…';
  const values=Object.fromEntries(Object.entries(rangeFields).map(([k,f])=>[k,f.value]));
  if(Number(values.min)<0||Number(values.max)<0||values.max&&Number(values.min)>Number(values.max)||values.until&&values.since>values.until){
   matchCount.textContent='請核對範圍上下限';return;
  }
  setTimeout(async()=>{
   if(seq!==filterSeq||!filterBox.closest('dialog').open||!plan)return;
   try{
    const a={...values,states:states.filter(c=>c.checked).map(c=>c.value),expanded:[...expanded]};
    const result=await api.command('list',{token:plan.token,scope,tree,query:$('query').value,status:pendingStatus.value,advanced:a});
    if(seq===filterSeq)matchCount.textContent='符合 '+result.filtered+' 列';
   }catch{if(seq===filterSeq)matchCount.textContent='請重新比較後再試';}
  },120);
 }
 function reflectQuick(){for(const c of states)c.checked=c.value===pendingStatus.value;}
 filterBox.oninput=e=>{
  if(e.target===pendingStatus)reflectQuick();
  else if(states.includes(e.target)){
   const selected=states.filter(c=>c.checked);
   pendingStatus.value=selected.length===1?selected[0].value:'all';
  }
  updateMatches();
 };
 const filterDialog=panel('進階篩選',filterBox,[button('清除篩選',()=>{closeFor(filterBox);clearFilters();}),back('取消'),button('套用',setFilters)]);
 $('status-filter').addEventListener('change',filterRows);
 const search=act('搜尋檔名及路徑','search',()=>{if(plan)$('query').focus();else jobSearch.focus();},true);
 const filterBtn=act('進階篩選','filter',()=>{pendingStatus.value=$('status-filter').value;for(const [k,f] of Object.entries(rangeFields))f.value=advanced[k]||'';if(advanced.states)states.forEach(c=>c.checked=advanced.states.includes(c.value));else reflectQuick();filterDialog();updateMatches();},true);
 const details=box('detail'),detailsButton=button('明細',()=>!details.hidden?showDetail():showDetail(listing?.rows.find(r=>r.id===currentId)||listing?.rows[0]));
 const viewBox=box('filters');
 const displayPanel=panel('顯示與排序',viewBox,[back('完成')]);
 const setDisplay=()=>{
  for(const key of ['two','noLeft','noRight','noAction','quiet'])root.classList.toggle('fc-'+key,!!layoutState[key]);
  root.classList.toggle('fc-contrast',!!layoutState.contrast);
  root.dataset.density=layoutState.density||'標準';
 };
 for(const [k,label] of Object.entries({two:'兩行顯示檔案位置',compact:'壓縮單一路徑',noLeft:'隱藏左側大小',noRight:'隱藏右側大小',noAction:'隱藏預計操作',quiet:'淡化相同項目'})){
  const c=field(label,'checkbox');c.checked=!!layoutState[k];c.onchange=()=>{remember({[k]:c.checked});setDisplay();if(plan&&['compact','two'].includes(k))void task(refresh);};viewBox.append(tagged(label,c));
 }
 const rememberSources=field('記住最近比較的來源','checkbox');
 rememberSources.checked=layoutState.rememberSources!==false;
 const sourceLabel=tagged('記住最近比較的來源',rememberSources);
 const sourceCheck=field('記住最近比較的來源','checkbox');
 sourceCheck.checked=rememberSources.checked;
 for(const input of [sourceCheck,rememberSources])input.onchange=()=>{
  sourceCheck.checked=rememberSources.checked=input.checked;remember({rememberSources:input.checked});
 };
 const navTabs=box('pref-tabs'),pages=[];
 navTabs.setAttribute('role','tablist');navTabs.setAttribute('aria-label','比較設定');
 function selectPage(index){
  widthValue.textContent=widthRange.value+'%';
  pages.forEach(({tab,page},i)=>{
   tab.setAttribute('aria-selected',String(index===i));tab.tabIndex=index===i?0:-1;page.hidden=index!==i;
  });
 }
 function prefPage(label,...controls){
  const index=pages.length,tab=button(label,()=>selectPage(index)),page=box('pref-page',...controls);
  tab.id='fc-pref-tab-'+index;page.id='fc-pref-page-'+index;
  tab.setAttribute('role','tab');tab.setAttribute('aria-controls',page.id);
  page.setAttribute('role','tabpanel');page.setAttribute('aria-labelledby',tab.id);
  tab.onkeydown=e=>{
   const n=pages.length,i={ArrowLeft:(index+n-1)%n,ArrowRight:(index+1)%n,Home:0,End:n-1}[e.key];
   if(Number.isInteger(i)){e.preventDefault();selectPage(i);pages[i].tab.focus();}
  };
  pages.push({tab,page});navTabs.append(tab);settingsBox.append(page);
 }
 settingsBox.append(navTabs);
 const widthValue=node('output'),widthRange=$('width');
 widthRange.addEventListener('input',()=>widthValue.textContent=widthRange.value+'%');
 widthRange.parentElement.append(widthValue);
 const guide=t=>node('p',t);
 prefPage('一般設定',tagged('記住最近比較的來源',sourceCheck),guide('關閉後，新的比較不會加入最近使用。範本不會儲存 ZIP 密碼。'),
  button('比較方法及排除規則',()=>{closeFor(settingsBox);rulePanel();}));
 prefPage('常用位置',box('pref-grid',tagged('位置類別',$('role')),tagged('位置',$('place'))),
  tagged('常用名稱',$('place-name')),box('pref-row',$('rename-place'),$('use-output'),$('forget-place')));
 prefPage('顯示與版面',widthRange.parentElement,guide('調整結果清單中名稱與相對路徑的寬度。'),
  box('pref-row',button('顯示與排序',()=>{closeFor(settingsBox);displayPanel();}),$('reset-layout')));
 prefPage('範本管理',guide('將常用比較範本備份至設定，或補回遺失的範本。同名範本保留本機版本。'),
  box('pref-row',$('snapshot'),$('recover'),button('管理工作',()=>{closeFor(settingsBox);jobs();})));
 prefPage('備份與還原',guide('預覽備份後再確認還原範圍。只變更比較設定。'),
  $('category').parentElement,box('pref-row',$('import'),$('undo-settings')));
 settings.remove();selectPage(0);
 const jobControls=box('pref-row');
 const recentBox=$('recent').parentElement;
 recentBox.firstChild.textContent='選擇紀錄';
 presets.replaceChildren(box('job-section',node('h4','最近比較'),$('recent').parentElement,sourceLabel),
  box('job-section',node('h4','常用範本'),$('profiles').parentElement,tagged('範本名稱',$('profile-name'))),
  box('job-section',node('h4','工作管理'),jobControls),$('save-profile'),$('remove-profile'));
 const theme=node('select');
 theme.append(option('淺色','light'),option('深色','dark'),option('石墨','graphite'));
 theme.onchange=()=>window.settingsUI.update({theme:theme.value});
 const contrast=field('提高比較區對比','checkbox');
 contrast.checked=!!layoutState.contrast;
 contrast.onchange=()=>{remember({contrast:contrast.checked});setDisplay();};
 viewBox.append(tagged('全域外觀',theme),tagged('提高比較區對比',contrast));
 const density=node('select');density.append(...['緊湊','標準','舒適'].map(d=>option(d,d)));density.value=layoutState.density||'標準';density.onchange=()=>{remember({density:density.value});setDisplay();};
 const order=node('select');order.append(...['name','left','right','date','status','action'].map((v,i)=>option(['檔名','左側大小','右側大小','修改時間','狀態','操作'][i],v)));
 order.onchange=()=>{sort=order.value;savePrefs({sort,direction});page=0;void task(refresh);};
 viewBox.append(tagged('資訊密度',density),tagged('排序依據',order),button('切換升降排序',()=>{direction=direction==='asc'?'desc':'asc';savePrefs({sort,direction});void task(refresh);}),button('展開全部差異',()=>{tree=true;expanded=new Set(['*']);$('status-filter').value='changes';closeFor(viewBox);filterRows();}),button('全部收合',()=>{tree=true;expanded.clear();closeFor(viewBox);clearFilters();}));
 viewBox.append(button('恢復預設',()=>{
  for(const c of viewBox.querySelectorAll('input:checked'))c.click();
  density.value='標準';density.onchange();direction='asc';order.value='name';order.onchange();
 }));
 setDisplay();
 const focus=act('專注模式','full',()=>root.classList.toggle('fc-focus'),true);
 const display=act('顯示與排序','settings',()=>{order.value=sort;theme.value=window.settingsUI.get().theme;displayPanel();},true);
 const sourcesBtn=act('來源','folder',()=>source.open=!source.open);
 const only=button('僅來源',()=>{root.classList.toggle('fc-only');paint();});
 const ruleButton=act('排除規則','filter',()=>rulePanel());
 ruleButton.setAttribute('aria-label','比較規則');
 const smartPrefs=act('預覽偏好','gear',()=>window.smartPreview?.preferences());
 const tools=box('tools',sourcesBtn,icon($('swap'),'swap',true),$('method'),ruleButton,icon($('prev-diff'),'up',true),counter,icon($('next-diff'),'down',true),search,filterBtn,box('push'),smartPrefs,$('inspect'),$('tree'),detailsButton,focus,display,icon($('run'),'play'),icon($('rerun'),'refresh'));
 if(['quick','basic'].includes(layoutState.method))$('method').value=layoutState.method;
 $('method').options[0].textContent='完整比較';$('method').title='完整比較採用 SHA-256';
 $('run').lastChild.textContent='開始比較';
 const bars=sides.map((s,i)=>{const el=button('',()=>{source.open=true;$('path-'+s).focus();});el.append(node('b',i?'右側':'左側'),icon(node('span'),'folder'),node('span'),icon(node('i'),'down'));return el;});
 const mini=box('paths',bars[0],act('交換左右','swap',()=>$('swap').click(),true),bars[1]);
 const notice=box('dirty',node('span','來源或規則已修改，請重新比較。'),button('回復已套用來源',restoreInput));
 const launch=box('launch',icon(node('span'),'folder'),node('h3','選擇兩個來源開始比較'),node('p','可一次拖入兩個項目，或在上方分別選擇左右來源。'),box('actions',act('開啟比較工作','folder',jobs),button('切換來源面板',()=>sourcesBtn.click())),node('small','比較只讀取內容。寫入前須預覽並確認。'));
 const empty=box('empty',node('h3','沒有符合條件的項目'),button('清除篩選',clearFilters));
 empty.append(button('查看已決定項目',()=>{clearFilters();$('status-filter').value='decided';filterRows();}));
 const resetFilter=act('清除篩選','close',clearFilters,true);
 const chipRow=box('bar',chips,$('up'),$('scope'),box('push'),$('query'),resetFilter,act('批次操作','more',()=>{batch.hidden=!batch.hidden;},true));
 $('query').placeholder='搜尋檔名或路徑';$('query').maxLength=1000;
 const master=result.firstElementChild;
 $('text').textContent="文字比較";$('text').after($('zip'));
 prior.append(master,result.firstElementChild);chipRow.prepend($('counts'));$('counts').className='fc-sr';
 result.prepend($('errors'),$('full'),chipRow);
 $('method').before(only);
 extra.prepend(button('比較方法及排除規則',rulePanel));
 scroll.prepend(tools,notice,mini);
 scroll.append(launch,details);
 result.append(empty);
 const undo=act('復原比較決定','undo',()=>reverse(false),true),redo=act('重做比較決定','redo',()=>reverse(true),true);
 const decisions=node('b'),dest=node('span'),out=$('output').parentElement;
 foot.replaceChildren(decisions,undo,redo,box('push'),button('雙向同步',()=>$('sync').click()),out,$('pick-output'),dest,icon($('preview'),'eye'));
 const syncBtn=foot.children[4];dest.className='fc-dest';
 const pq=field('搜尋來源或目的地'),pt=node('select');pt.append(option('全部操作',''),option('新增','新增'),option('覆寫','覆寫'));
 $('preview-summary').after(box('bar',pq,pt,button('搜尋',()=>loadPreview(0))));
 pq.onkeydown=e=>{if(e.key==='Enter')loadPreview(0);};pt.onchange=()=>loadPreview(0);
 const operationPanel=panel('操作預覽',$('preview-panel'),[back('返回修改決定'),$('apply')],true);
 $('preview-panel').closest('dialog').onclose=()=>{if(preview)clearPreview();};
 function loadPreview(index){void task(async()=>{const next=await api.command('preview-page',{token:preview.token,page:index,query:pq.value,type:pt.value});previewPage=next.page;preview.visible=next.total;renderPreview(next.operations);});}
 let availability,availabilityKey;
 function updateAvailability(){
  const ids=[...selection.selected],key=[plan.token,plan.revision,...ids].join('/');
  const paintCounts=()=>{
   for(const name of ['left','right','skip']){
    const count=availability?.[name]||0;
    $(name).disabled=!count;
    $(name).textContent=choiceLabels[name]+' ('+count+')';
   }
   batchClear.disabled=!availability?.clear;
  };
  if(availabilityKey!==key){
   availabilityKey=key;availability=null;
   if(plan.complete&&!plan.readOnly){
    const {token,revision}=plan;
    Promise.all(['left','right','skip','clear'].map(async choice=>[choice,(await api.command('decision-counts',{token,revision,ids,choice})).accepted])).then(entries=>{
     if(availabilityKey!==key||!currentList()||plan.token!==token||plan.revision!==revision||dirty())return;
     availability=Object.fromEntries(entries);if(!busy)paintCounts();
    }).catch(()=>{if(key===availabilityKey)availabilityKey=null;});
   }
  }
  paintCounts();
 }
 const batchClear=button('清除決定',()=>void task(()=>decide([...selection.selected],'clear')));
 batch.append(batchClear);
 $('filtered-action').append(option('清除篩選內決定','clear'));
 function reverse(redo){void task(async()=>{plan=await api.command('revert',{token:plan.token,revision:plan.revision,redo});clearPreview();await refresh();});}


 function cleaned(s){return $('path-'+s).value.trim().replace(/^"(.*)"$/,'$1');}
 function changedPaths(){return sides.some((s,i)=>cleaned(s)!==(model.sources[i]?.path||''));}
 function dirty(){return changedPaths()||!!plan&&(sides.some(s=>$('secret-'+s).value)||$('exclude').value!==appliedRules||sides.some((s,i)=>$('prefix-'+s).value!==appliedRoots[i]));}
 function guardChange(){return !plan||!(plan.selected||plan.skips)||window.confirm('這會清除目前的比較決定與暫存合併。已寫入的內容不受影響。確定繼續？');}
 function restoreInput(){
  sides.forEach((s,i)=>{$('path-'+s).value=model.sources[i]?.path||'';if(plan)$('prefix-'+s).value=appliedRoots[i];$('secret-'+s).value='';});
  if(plan)$('exclude').value=appliedRules;control();
 }
 function invalidateInput(){if(preview||delivery)clearPreview();control();}
 function detailText(r){return sides.map((s,i)=>{const f=r[s];return (i?'右側':'左側')+'　'+(f?fullPath(r,s)+'\n'+(f.kind==='file'?size(f.size):f.kind)+(f.mtime?' · '+new Date(f.mtime).toLocaleString():''):'—');});}
 function fullPath(r,s){
  const x=model.sources[s==='left'?0:1];if(!x||!r[s])return '';
  const prefix=appliedRoots[s==='left'?0:1],sep=x.path.includes('\\')?'\\':'/';
  if(r[s].archived)return x.path+' → /'+[prefix,r.relativePath].filter(Boolean).join('/');
  return model.mode==='file'?x.path:x.path.replace(/[\\/]$/,'')+sep+r.relativePath.split('/').join(sep);
 }
 function media(row){return model.mode==='file'&&/\.(xlsx|png|jpe?g)$/i.test(model.sources[0]?.path||row.relativePath);}
 function binary(row){return /\.(asar|exe|dll|bin|pdf|gz|zip|rar|7z|mp[34]|jpe?g|png|webp|bmp|gif|xlsx|docx|pptx|woff2?)$/i.test(model.sources[0]?.kind==='file'?model.sources[0].path:row.relativePath);}
 function rowStatus(r){
  const info=r.folderInfo;
  if(!info||['type-conflict','blocked','unverified'].includes(r.status))return labels[r.status];
  if(info.unknown||!plan.complete)return '部分未確認'+(info.unknown?' · '+info.unknown+' 項':'');
  if(!r.left||!r.right)return labels[r.status];
  if(info.diffs)return '含 '+info.diffs+' 項差異';
  return info.files?'內容相同':'兩側皆有資料夾';
 }
 function showDetail(r){
  currentId=r?.id||'';details.hidden=!r;detailsButton.setAttribute('aria-pressed',String(!!r));if(!r)return;
  const title=box('heading',node('strong',r.relativePath),node('span',rowStatus(r)),box('push'));
  if(media(r))title.append(button('查看圖片／Excel',()=>$('inspect').click()));
  else if(preferredSide(r)){
   const side=preferredSide(r);
   title.append(act(previewLabel(r,side),'eye',()=>previewSide(r,side)));
  }else if(r.canReview&&!binary(r))title.append(button('查看文字差異',()=>void openReview(r)));
  else if(binary(r))title.append(node('small','二進位內容 · 僅顯示檔案資訊'));
  title.append(act('關閉明細','close',()=>showDetail(),true));
  const data=box('pair',...detailText(r).map(t=>node('p',t)));
  details.replaceChildren(title,data);
  if(r.canReview&&!binary(r)&&!media(r)&&plan.complete&&Math.max(r.left.size,r.right.size)<=1048576){
   if(model.mode==='file'||r.decision==='merge')void readDetail(r).catch(()=>{if(r.id===currentId)data.append(node('small','無法提供文字節錄，請以原始檔案核對。'));});
   else title.prepend(button('行內差異',()=>void task(()=>{details.replaceChildren(title,data);return readDetail(r);})));
  }
  if(r.error)details.append(node('p',r.error));
 }
 async function menuFor(r,tr,event){
  if(!currentList()||busy||dirty())return;
  if(!selection.selected.has(r.id)){selection.selected.clear();selection.selected.add(r.id);selection.paint();}
  tr.focus({preventScroll:true});const ids=[...selection.selected],multiple=ids.length>1;
  const {token,revision}=plan,req={token,revision,id:r.id};
  try{
   const anchor=event?.currentTarget||tr;
   const point={currentTarget:anchor,clientX:event?.type==='contextmenu'?event.clientX:0,clientY:event?.type==='contextmenu'?event.clientY:0};
   const {items,counts}=await api.command('compare-actions',{...req,multiple,ids});
   if(!tr.isConnected||!currentList()||plan.token!==token||plan.revision!==revision||busy||dirty()||document.activeElement!==tr)return;
   const available=new Map(items.map(item=>[item.action,item.label]));
   const menu=[{caption:multiple?'已選 '+ids.length+' 項':r.relativePath.split('/').pop()+' · '+rowStatus(r)}];
   function command(key,icon,label=available.get(key)){return {label,icon,run:()=>void invoke(key).catch(e=>status(e.message,true))};}
   if(!multiple){
    const canOpen=!!window.smartPreview&&plan.method==='full'&&plan.complete&&!r.folderInfo;
    if(canOpen)menu.push(command('smart','branch','智慧開啟'),command('inline','view','內建唯讀預覽'),command('reveal','folder','定位原檔'));
    const preferred=preferredSide(r);
    if(!canOpen&&preferred&&available.has('preview-'+preferred)&&!media(r))menu.push(command('preview-'+preferred,'view',previewLabel(r,preferred)));
    if(available.has('review')&&!binary(r))menu.push(command('review','view'));
    if(media(r))menu.push(command('review','view','查看圖片／Excel'));
    menu.push(command('detail','stack'));
    for(const side of sides){
     const children=['preview','locate','archive','copy'].map(k=>k+'-'+side).filter(k=>available.has(k)).map(k=>command(k,k.startsWith('preview')?'view':k.startsWith('copy')?'copy':'folder'));
     if(canOpen&&r[side]?.kind==='file'){
      children.unshift(command('smart-'+side,'branch','智慧開啟'));
      if(!available.has('preview-'+side))children.unshift(command('preview-'+side,'view','內建唯讀預覽'));
     }
     menu.push({label:(side==='left'?'左側來源':'右側來源')+(r[side]?'':' · 不存在'),icon:side==='left'?'back':'next',children,disabled:!children.length,reason:'此側沒有可用的來源',separator:side==='left'});
    }
    menu.push({label:'複製',icon:'copy',children:['name','relative','copy-left','copy-right'].filter(k=>available.has(k)).map(k=>command(k,'copy'))});
   }
   if(Object.keys(counts).length){
    for(const [index,key] of ['left','right','skip','clear'].entries()){
     const count=counts[key],label=choiceLabels[key]+(multiple||r.folderInfo?'　'+count+' 項':'');
     menu.push({...command(key,['back','next','reset','x'][index],label),disabled:!count,reason:key==='clear'?'沒有可清除的決定':'目前選取範圍沒有適用項目',separator:index===0});
    }
   }else menu.push({caption:plan.complete?'唯讀比較':'掃描不完整，已鎖定寫入'});
   if(!multiple&&model.mode!=='file'){
    const name=r.relativePath,ext=name.split('/').pop().match(/\.([^.]+)$/);
    const add=label=>({label,icon:'filter',run:()=>{if(plan?.token===token&&plan.revision===revision&&!busy&&!dirty())rulePanel(label);}});
    const children=[add(name)];
    if(ext&&!r.folderInfo)children.push(add('**/*.'+ext[1]));
    if(name.includes('/'))children.push(add(name.slice(0,name.lastIndexOf('/'))+'/**'));
    menu.push({label:'加入排除規則',icon:'filter',separator:true,children});
   }
   if(window.favoritesUI?.showMenu)window.favoritesUI.showMenu(point,menu);
   else await invoke(await api.command('compare-menu',{...req,multiple}));
   async function invoke(key){
   if(!key||plan?.token!==token||plan.revision!==revision||dirty()||busy)return;
   if(key==='detail')return showDetail(r);
   if(key==='review')return media(r)?$('inspect').click():binary(r)?showDetail(r):openReview(r);
   if(['left','right','clear','skip'].includes(key)){
    if(!multiple&&r.folderInfo){
     const filter={query:'',status:'all',tree:false,scope:'',advanced:{subtree:r.relativePath}};
     return task(async()=>{const set=await api.command('list',{token,...filter});if(set.filtered)await decide(null,key,null,{...set,filter});});
    }
    return task(()=>decide(ids,key,multiple?null:r));
   }
   const [action,side]=key.split('-');
   if(['smart','inline','reveal'].includes(action))return smartFile(r,action,side);
   if(action==='archive')return task(()=>api.command('locate-archive',{...req,side}));
   if(action==='preview')return previewSide(r,side);
   if(action==='locate')return task(()=>api.command('document',{...req,side,action}));
   await navigator.clipboard.writeText(key==='relative'?r.relativePath:key==='name'?r.relativePath.split('/').pop():fullPath(r,side));
   status('已複製至剪貼簿。');
   }
  }catch(e){status(e.message,true);}
 }
 function operation(r){
  if(r.status==='same')return '無需處理';
  if(r.decision==='skip')return r.explicit?'已跳過':'—';
  if(model.output===r.decision)return '無需寫入';
  return (r.decision==='merge'?'合併':r.decision==='left'?'左':'右')+' → '+({left:'左',right:'右',new:'新資料夾'})[model.output];
 }
 function decorate(tr,r,name,state,decision,select,folder){
  const rel=r.relativePath,parts=rel.split('/'),info=r.folderInfo;
  const hierarchical=tree&&!$('query').value;
  const open=hierarchical&&(expanded.has('*')||expanded.has(rel)||listing.auto);
  const expand=()=>{if(!tree){tree=true;scope=rel;}else if(listing.auto){scope=rel;}else if(expanded.has('*')){expanded=new Set(listing.rows.filter(t=>t.folderInfo&&t.id!==r.id).map(t=>t.relativePath));}else if(open)expanded.delete(rel);else expanded.add(rel);void task(refresh);};
  const visibleName=hierarchical||layoutState.two?parts.at(-1):rel;
  const item=icon(node('span',r.compactName||visibleName),folder?'folder':/\.(png|jpg)$/i.test(rel)?'img':/\.(js|dart|sql|ts|json|py|cs)$/.test(rel)?'code':'doc');
  const line=box('name',item);
  if(!folder&&visibleName.length>29&&/\.[^.]{1,10}$/.test(visibleName)){
   const suffix=visibleName.slice(visibleName.lastIndexOf('.'));
   item.lastChild.textContent=visibleName.slice(0,-suffix.length);line.append(node('span',suffix));line.classList.add('fc-suffix');
  }
  if(hierarchical)line.style.paddingInlineStart=Math.min(120,Math.max(0,parts.length-1-(scope?scope.split('/').length:0))*16)+'px';
  if(folder&&r.status!=='type-conflict'&&r.status!=='blocked'){
   const toggle=act(open?'收合':'展開',open?'down':'next',expand,true);
   line.prepend(toggle);line.classList.add('fc-folder');
   if(info){
    state.textContent=info.diffs?'含 '+info.diffs+' 項差異':'相同';
    for(const [j,s] of sides.entries())if(r[s])tr.cells[j?4:2].textContent=info[s]+' 項';
   }
   decision.replaceChildren(button('進入',()=>{tree=true;scope=rel;page=0;void task(refresh);}));
  }
  name.replaceChildren(line);name.title=rel;if(layoutState.two&&parts.length>1)name.append(node('small',parts.slice(0,-1).join('/')));
  if(!folder&&!plan.readOnly&&r.status==='same')decision.textContent='—';
  if(folder)state.textContent=rowStatus(r);
  if(r.status==='different'&&!folder)state.textContent='內容不同';
  const badge=node('span',state.textContent);badge.className='fc-tag';badge.title=state.textContent;state.replaceChildren(badge);
  tr.dataset.state=info?.unknown?'unverified':info?.diffs&&r.status==='same'?'different':r.status;
  if(decision.contains(select)){
   select.prepend(option('未決定','clear'));
   select.value=r.decision==='skip'&&!r.explicit?'clear':r.decision;
   select.dataset.chosen=String(select.value!=='clear');
  }
  const review=decision.querySelector('[data-review-action]');
  if(review){icon(review,'eye',true);if(binary(r))review.hidden=true;}
  const projected=node('td',folder?'':operation(r)),menu=node('td');
  menu.append(act('更多操作 · '+rel,'more',e=>void menuFor(r,tr,e),true));
  tr.append(projected,menu);
  tr.addEventListener('contextmenu',event=>{if(event.target.closest('input,textarea,[contenteditable=true]'))return;event.preventDefault();event.stopPropagation();void menuFor(r,tr,event);});
  tr.addEventListener('keydown',event=>{if(event.key==='ContextMenu'||event.shiftKey&&event.key==='F10'){event.preventDefault();void menuFor(r,tr);}});
  tr.addEventListener('click',e=>{currentId=r.id;if(!details.hidden&&!e.target.closest('button,select'))showDetail(r);});
  tr.addEventListener('dblclick',e=>{if(!e.target.closest('button,select,input'))inspectRow(r);});
 }
 function inspectRow(r){
  if(media(r))$('inspect').click();
  else if(r.canReview&&!binary(r)&&plan.complete)void openReview(r);
  else if(preferredSide(r))void previewSide(r,preferredSide(r));
  else showDetail(r);
 }
 function activeIndex(){
  let offset=listing?.offset||0;
  for(const r of listing?.rows||[]){if(r.id===activeDifference)return offset;if(!r.folderInfo&&r.status!=='same')offset++;}
  return -1;
 }
 function paint(){
  const has=!!plan,stale=dirty(),locked=busy||!currentList()||stale,archive=model.mode==='archive';
  result.hidden=!has;launch.hidden=has||!progressBox.hidden;$('swap').hidden=!source.open;mini.children[1].disabled=$('swap').disabled||stale;foot.hidden=!has;mini.hidden=source.open;
  only.hidden=!source.open;only.textContent=root.classList.contains('fc-only')?'顯示結果':'僅來源';
  sourcesBtn.lastChild.textContent=source.open?'收合來源':'來源';
  statusBar.querySelector('.zip-browser-pager').hidden=!has;
  sourcesBtn.setAttribute('aria-pressed',String(source.open));notice.hidden=!stale;
  $('run').hidden=has&&!stale;$('rerun').hidden=!$('run').hidden;
  if(changedPaths())$('run').disabled=busy||sides.some(s=>!cleaned(s));
  $('swap').disabled||=stale;
  if(stale&&has)$('save-profile').disabled=true;if(stale)for(const s of ['duplicates','inspect','preview','sync','delivery-apply','delivery-preview','apply','filtered-action','left','right','skip'])$(s).disabled=true;
  if(!listing?.rows.length)showDetail();
  for(const [i,s] of sides.entries()){
   const x=model.sources[i],label=x?.path+(x?.kind==='archive'?' → /'+$('prefix-'+s).value:'');
   bars[i].children[2].textContent=x?label:'尚未選擇';bars[i].title=x?label:'選擇來源';
   $('current-'+s).hidden=!x;
   $('side-'+s).classList.toggle('fc-loaded',!!x);
  }
  $("rows").inert=!currentList()||stale;
  launch.querySelector('h3').textContent='選擇兩個'+({file:'檔案',archive:'來源',folder:'資料夾'})[model.mode]+'開始比較';
  const local=listing?.rows.filter(r=>selection.selected.has(r.id)).length||0;
  mark.disabled=locked||!listing?.rows.length;mark.checked=!!local&&local===listing.rows.length;mark.indeterminate=local>0&&!mark.checked;
  batch.hidden=!selection.selected.size;
  decisions.title='勾選只改變選取範圍，保留決定才會加入寫入預覽。';
  if(!locked&&selection.selected.size)updateAvailability();
  batchClear.disabled=locked||!!plan?.readOnly||!plan?.complete||!availability?.clear;
  counter.textContent='差異 '+(listing?.differences?Math.max(1,activeIndex()+1):0)+' / '+(listing?.differences||0);
  for(const btn of [counter,$('prev-diff'),$('next-diff'),detailsButton,search,filterBtn,$('tree')])btn.hidden=!has;
  $('tree').hidden||=model.mode==='file';$('tree').textContent=tree?'樹狀':'平面';icon($('tree'),tree?'tree':'list');$('tree').setAttribute('aria-pressed',String(tree));
  $('table-wrap').hidden=!listing?.filtered;empty.hidden=!!listing?.filtered||!has||busy;
  empty.lastChild.hidden=!listing?.outside;
  detailsButton.disabled=locked||!listing?.filtered;
  $('scope').replaceChildren();if(scope){
   const crumbs=scope.split('/');
   for(const [i,label] of ['根目錄',...crumbs].entries())$('scope').append(button(label,()=>{scope=crumbs.slice(0,i).join('/');filterRows();}),' / ');
  }
  $('scope').hidden=!scope;resetFilter.hidden=!($('query').value||Object.keys(advanced).length||$('status-filter').value!=='all'||scope);
  filterBtn.setAttribute('aria-pressed',String(!!Object.keys(advanced).length));
  const counts=plan?.fileCounts||{};
  chips.replaceChildren(...['all','different','left-only','right-only','same','type-conflict','blocked','unverified'].filter((k,i)=>i<5||counts[k]).map(k=>{
   const chip=button((k==='all'?'全部檔案':labels[k])+' '+(k==='all'?plan?.files||0:counts[k]||0),()=>{delete advanced.states;$('status-filter').value=k;filterRows();});
   chip.dataset.state=k;chip.setAttribute('aria-pressed',String($('status-filter').value===k));chip.disabled=busy;return chip;
  }));
  if(plan?.excluded)chips.append(node('small','已排除 '+plan.excluded+' 項（兩側）'));
  clearAll.disabled=locked||!plan?.complete||plan.readOnly||!(plan.selected||plan.skips);
  undo.disabled=locked||!plan?.undo;redo.disabled=locked||!plan?.redo;
  syncBtn.hidden=archive||model.mode!=='folder';syncBtn.disabled=$('sync').disabled;
  const writes=plan?.writes?.[model.output]||0;
  decisions.textContent='已選 '+selection.selected.size+'　已決定 '+((plan?.selected||0)+(plan?.skips||0))+'　將寫入 '+writes+(listing?.outside?'　篩選外 '+listing.outside:'');
  dest.textContent=dest.title=model.output==='new'?model.outputFolder||'請指定位置':model.sources[model.output==='right'?1:0]?.path||'';
  $('preview').disabled||=!writes||model.output==='new'&&!model.outputFolder;
  $('preview').className='btn '+($('preview').disabled?'btn-secondary':'btn-primary');
  if(preview){$('preview-next').disabled=busy||(previewPage+1)*100>=(preview.visible??preview.total);$('apply').disabled||=!preview.total;}
  drawJobs();adjustSplit();
 }
 function adjustSplit(){
  const width=root.querySelector('.file-compare-sides').clientWidth;
  if(split&&width>500)split.set(Math.round((width-6)*(Number(layoutState[model.mode])||.5)));
 }
 function dropFiles(e,index){
  const files=Array.from(e.dataTransfer?.files||[]);if(!files.length)return;
  e.preventDefault();e.stopPropagation();root.querySelectorAll('.fc-target').forEach(x=>x.classList.remove('fc-target'));
  if(busy||!guardChange())return;
  if(files.length===2)void task(async()=>sync(await api.dropPair(files)));
  else if(files.length===1&&index!=null)void task(async()=>sync(await api.drop(index,files[0])));
  else status('請將一項拖入指定側，或同時拖入兩項。',true);
 }
 for(const [i,s] of sides.entries()){
  const area=$('side-'+s);
  const head=area.querySelector('.zip-update-section-heading');
  const zone=act('拖放至'+(i?'右側':'左側')+'，或選擇來源','folder',()=>$('choose-'+s).click());
  zone.className='btn fc-drop';area.prepend(head,zone);head.querySelector('h3').after($('current-'+s));
  icon($('choose-'+s),'folder');
  area.querySelector('h3').textContent=i?'右側':'左側';
  area.querySelector('.zip-update-section-heading').append(act('清除來源','close',()=>void task(()=>updateState('sources',model.sources.map((x,j)=>i===j?null:x?.path||null))),true));
  $('path-'+s).onpaste=()=>setTimeout(()=>{$('path-'+s).value=cleaned(s);invalidateInput();});
  $('secret-'+s).oninput=invalidateInput;
  for(const target of [area,bars[i]]){
   target.ondragover=e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();target.classList.add('fc-target');}};
   target.ondragleave=e=>{if(!target.contains(e.relatedTarget))target.classList.remove('fc-target');};
   target.ondrop=e=>dropFiles(e,i);
  }
 }
 root.addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('Files'))e.preventDefault();});
 root.addEventListener('drop',e=>dropFiles(e));
 source.ontoggle=()=>{if(!source.open)root.classList.remove('fc-only');paint();};
 details.hidden=true;

 root.addEventListener('keydown',e=>{
  if(e.defaultPrevented||e.isComposing||busy||root.querySelector('dialog[open]'))return;
  if(e.key==='Escape'){if(!details.hidden)showDetail();else if(selection.selected.size)selection.clear();else root.classList.remove('fc-focus','fc-only','fc-drawer');}
  if(e.ctrlKey&&e.key.toLowerCase()==='f'&&plan){e.preventDefault();$('query').focus();}
  if(e.ctrlKey&&e.key.toLowerCase()==='s'){e.preventDefault();jobs();}
  if(['F7','F8'].includes(e.key)&&plan&&!e.target.closest('input,select,textarea,tr')){e.preventDefault();$(e.key==='F7'?'prev-diff':'next-diff').click();}
 });
 if(window.ResizeObserver)new ResizeObserver(adjustSplit).observe(root.querySelector('.file-compare-sides'));

 function previewInline(row,data){
  const output=box('pair');output.classList.add('fc-inline');
  const begin=Math.max(0,data.start);
  for(const [i,v] of data.sides.entries()){
   const el=node('section');el.append(node('strong',(i?'右側':'左側')+' · '+v.encoding+' · '+v.eol+' · '+(v.bom?'有':'無')+' BOM · '+v.count+' 行'));
   v.lines.forEach((line,j)=>{
    const other=data.sides[1-i].lines[j],pre=node('pre');
    pre.append(node('small',String(begin+j+1).padStart(4)+'   '));
    if(line!==other){
     let start=0,end=0;
     while(start<line.length&&line[start]===other?.[start])start++;
     while(end<Math.min(line.length,other?.length||0)-start&&line.at(-end-1)===other.at(-end-1))end++;
     pre.append(line.slice(0,start),node('mark',line.slice(start,line.length-end)||'↵'),line.slice(line.length-end));
    }else pre.append(line);
    el.append(pre);
   });
   output.append(el);
  }
  if(data.staged!==undefined)details.append(node('b','已暫存 · 合併內容節錄'),node('pre',data.staged));
  details.append(output);
 }
 async function readDetail(r){
  const {token,revision}=plan;
  const result=await api.command('excerpt',{token,revision,id:r.id});
  if(currentId===r.id&&token===plan?.token&&revision===plan.revision&&!details.hidden)previewInline(r,result);
 }
 for(const [action,title] of [['rename','重新命名'],['copy','複製工作']]){
  jobControls.append(button(title,()=>void task(async()=>{
   const before=$('profiles').value,name=$('profile-name').value.trim();
   const value=await api.command('profile-edit',{before,name,action});
   if(action==='rename'&&layoutState.pins?.includes(before))remember({pins:layoutState.pins.map(p=>p===before?name:p)});
   sync(value,{keep:true});$('profiles').value=name;status('已更新工作 '+name);
  })));
 }
 const jobActions=presets.closest('dialog').querySelector('.fc-actions');
 jobControls.append($('remove-profile'));
 jobControls.firstChild.title='選擇範本並輸入新名稱';
 jobControls.children[1].title='選擇範本並輸入副本名稱';
 jobActions.lastChild.className='btn btn-ghost';jobActions.lastChild.textContent='關閉';
 jobActions.append($('save-profile'));$('save-profile').className='btn btn-primary';
 const clearAll=button('清除所有比較決定',()=>void task(async()=>{
  if(!currentList()||dirty()||plan.readOnly||!plan.complete)return;
  const filter={query:'',status:'decided',scope:'',tree:false,advanced:{}};
  const all=await api.command('list',{token:plan.token,...filter});
  if(all.filtered)await decide(null,'clear',null,{...all,filter});
 }));
 extra.append(clearAll);
 const progressBox=box('progress',node('h3','正在比較'),node('progress'),node('span'),button('取消比較',()=>$('cancel').click()));
 progressBox.hidden=true;scroll.prepend(progressBox);
 let scanTime=0;
 function scanning(start){
  progressBox.hidden=!start;launch.hidden=start||!!plan;$('cancel').hidden=start||!busy;progressBox.lastElementChild.disabled=false;
  if(start){scanTime=Date.now();progressBox.querySelector('span').textContent='檢查左右來源…';}
 }

 readyUX=true;

 document.getElementById('zip-update-file-compare')?.addEventListener('click',()=>window.fileCompareUI.open());control();
})();
