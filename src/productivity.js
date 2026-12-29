'use strict';
(() => {
 const $=id=>document.getElementById(id),api=window.productivityAPI,M=window.studioProductivity,T=window.toolboxModel;
 const node=(tag,text,cls)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el;};
 const button=(label,task,cls='btn btn-ghost')=>{const el=node('button',label,cls);el.type='button';el.addEventListener('click',()=>{if(!busy)task();});return el;};
 let callbacks,busy=false,dirty=true,loaded=false,section=null,state=null,repair=null,restore=null,suggestions=null,refreshRequest=0,planning,pendingSource;
 let snippetRefreshPending=false,snippetUsageChanged=false,editingSnippetCategory=null;
 let resumeRules=null,ruleOrder='',ruleAscending=true;
 const RULE_PAGE_SIZE=50,organizeSources=new Map(),ruleSelection=new Set();
 let sourcePage=0,previewPage=0,ruleRows=[],shownRuleRows=[],ruleMatches=0,ruleErrors=0;
 let ruleSearch,searchPage=0;
 const searchSelection=new Set();
 const selectedTools={rules:null,snippets:null},snippetSelection=new Set(),backupSelection=new Set();const splitControls=[];let advancedMode=false,conditionEditor;
 const snippetGroups=new Map(),foldedSnippetGroups=new Set(),foldedFilteredGroups=new Set();
 const snippetList=window.studioSnippetList,frequentGroup=snippetList.FREQUENT;
 const snippetsOpen=()=>!$('snippets-page').classList.contains('hidden');
 function liveRecords(){
  if(!state)return [];
  const {records,sheets}=state.workspace.document,liveSheets=new Set(sheets.filter(sheet=>!sheet.deletedAt).map(sheet=>sheet.id));
  return records.filter(record=>!record.deletedAt&&liveSheets.has(record.sheetId));
 }
 const configuration=()=>({settings:window.settingsUI.get(),shortcuts:window.studioShortcuts.getBindings(),...callbacks.configuration()});
 function status(text,error=false,id='productivity-status'){
  const target=$(id);
  target.textContent=text;target.classList.toggle('error',error);
 }
 const backupVisible=()=>!$('settings-page').classList.contains('hidden')&&!$('settings-panel-data').hidden;
 let backupView;
 function activateBackup(){if(!loaded||dirty)return run(load);backupView?.activate();}
 async function run(task,message){
  if(busy||callbacks.isBusy())return;
  const onPlanning=!$('planning-page').classList.contains('hidden');
  const target=backupVisible()?'backup-status':snippetsOpen()?'snippets-status':onPlanning?'planning-status':'productivity-status';
  busy=true;status('處理中…',false,target);
  const controls=$(backupVisible()?'productivity-backup':snippetsOpen()?'snippets-page':'productivity-page');
  const disabled=[...controls.querySelectorAll('button,input,textarea,select')].map(el=>[el,el.disabled]);
  disabled.forEach(([el])=>el.disabled=true);
  try{
   const result=await task();
   status(typeof message==='function'?message(result):(message||''),false,target);
   return result;
  }catch(error){
   status(String(error.message||error),true,target);callbacks.showFailure('操作未完成',error);
   return undefined;
  }finally{
   busy=false;disabled.forEach(([el,value])=>{if(el.isConnected)el.disabled=value;});updateActions();
   if(snippetUsageChanged&&snippetsOpen())renderSnippets();
   if(snippetRefreshPending&&snippetsOpen())void run(load);
  }
 }
 async function load(){
  snippetRefreshPending=false;
  const request=++refreshRequest,data=await api.get();
  if(request!==refreshRequest)return;
  const firstLoad=!loaded;
  state=data;loaded=true;dirty=snippetRefreshPending;
  if(firstLoad&&!selectedTools.snippets&&$('snippet-form').dataset.dirty!=='true'){
   let id;
   try{id=window.localStorage.getItem('bfs-last-snippet-id');}catch{}
   const previous=state.data.snippets.find(item=>item.id===id);
   if(previous)setSnippet(previous);
  }
  if(firstLoad&&state.data.rules.length&&$('rule-form').dataset.dirty!=='true'){
   const first=state.data.rules[0];selectedTools.rules=first.id;editRule(first);$('rule-editor').open=true;
  }
  render();
 }
 function canSwitch(value){
  if(busy||window.workflowHub?.canLeave?.()===false)return false;
  return value===section||section!=='rules'||value==='repair'||discard('rules');
 }
 function show(value,source){
  const route=T.get(value);
  if(!route)return false;
  if(section==='rules'&&value==='conditions')leaveRules();
  section=value;
  window.fileTools?.navigate(value);
  $('productivity-title').textContent=route.title;
  for(const panel of $('toolbox-content').querySelectorAll('.productivity-panel'))panel.hidden=panel.id!=='productivity-'+value;
  const sub=$('toolbox-subnav');sub.replaceChildren();
  const ids=T.parent(value)==='rules'?['rules','conditions']:[];
  sub.hidden=!ids.length;
  for(const id of ids){
   const control=button(id==='rules'?'整理規則':T.get(id).title,()=>{if(openSection(id))$('productivity-title').focus();});
   control.setAttribute('aria-pressed',String(value===id));sub.append(control);
  }
  if(route?.workflow)void window.workflowHub?.mount?.(route.workflow,source);
  else window.workflowHub?.deactivate?.();
  return true;
 }
 function openSection(tool,{source,snippetId,external,pasteToken}={}){
  if(tool==='backup')return window.favoritesUI.show('backup');
  if(tool==='worksets')return window.favoritesUI.show('more');
  if(tool==='preview'){if(busy||callbacks.isBusy())return false;void choosePreview();return true;}
  if(tool==='ocr')return window.workflowHub.openModal('ocr',{source});
  if(tool==='parameters'){
   if(!snippetsOpen()&&!window.favoritesUI.show('snippets'))return false;
   return window.workflowHub.openModal('snippets',{snippetId:snippetId||selectedTools.snippets,external,pasteToken});
  }
  if(!T.get(tool))return false;
  const page=T.parent(tool);
  if(!$('productivity-page').classList.contains('hidden')&&T.parent(section)===page){
   if(!canSwitch(tool)||!show(tool,source))return false;
   if(tool==='rules'&&resumeRules)void previewRules(true);
   return true;
  }
  pendingSource={tool,source};
  const opened=window.favoritesUI.show(page);
  if(!opened)pendingSource=undefined;
  return opened;
 }
 async function activate(view){
  if(view==='planning'||view==='snippets'){
   window.workflowHub?.deactivate?.();
   if(!loaded||dirty)await run(load);
   else if(snippetsOpen())renderSnippets();
   return;
  }
  const request=pendingSource;pendingSource=undefined;
  if(!show(request?.tool??view,request?.source))return;
  if(!loaded||dirty)await run(load);
  if(view==='rules'&&section==='rules'&&resumeRules)await previewRules(true);
  if(view==='rules'&&window.everythingAPI)void refreshRuleSearchStatus();
 }
 function options(id,items,empty='請選擇'){const select=$(id),old=select.value;select.replaceChildren();if(empty!==null){const option=node('option',empty);option.value='';select.append(option);}for(const item of items){const option=node('option',item.label);option.value=item.id;select.append(option);}if(items.some(item=>item.id===old))select.value=old;}
 function empty(root,text){if(!root.children.length)root.append(node('p',text,'productivity-empty'));}
 function render(){renderBackups();renderRules();updateSnippetCategories(state.data.snippets);renderSnippets();planning.update(state);updateActions();}
 function renderRepair(){
  if(window.fileTools){window.fileTools.repair(repair?.rows);updateActions();return}
  const root=$('repair-list');root.replaceChildren();for(const row of repair?.rows||[]){const label=node('label',undefined,'productivity-check'),check=node('input');check.type='checkbox';check.dataset.key=row.key;check.disabled=!row.ready;check.checked=false;const content=node('span',({favorite:'收藏／標籤位置',link:'紀錄檔案連結',field:'紀錄路徑欄位'}[row.scope]||'位置')+' · '+row.label);content.append(node('small',row.source+'\n→ '+row.destination+(row.error?'\n無法修復：'+row.error:'')));label.append(check,content);root.append(label);}empty(root,'沒有符合舊根路徑的連結。');const rows=repair?.rows||[];$('repair-summary').textContent=repair?'符合 '+rows.length+' 項，可修復 '+rows.filter(row=>row.ready).length+' 項；請核對新舊路徑。':'';updateActions();}
 function resetRepair(){
  repair=null;window.fileTools?.repair(null);$('repair-list').replaceChildren();$('repair-summary').textContent='';updateActions();
 }
 function setRepairPath(id,value){
  if(!value)return;
  $(id).value=value;resetRepair();
 }
 let repairLocationRequest=0,repairFilterTimer,repairLocationTarget='repair-to';
 async function searchRepairLocations(){
  const status=$('repair-location-status'),root=$('repair-location-list');
  const request=++repairLocationRequest;root.replaceChildren();status.textContent='正在確認已登記的位置…';
  try{
   const {rows,truncated}=await api.repairLocations($('repair-location-query').value,{type:$('repair-location-type').value,source:$('repair-location-source').value});
   if(request!==repairLocationRequest||!$('repair-location-dialog').open)return;
   const types={file:'檔案',image:'圖片',folder:'資料夾'};
   const origins={favorite:'收藏',link:'紀錄連結',field:'紀錄欄位',draft:'草稿附件'};
   for(const entry of rows){
    const item=node('article',undefined,'repair-location-row'),info=node('div');
    info.append(node('strong',entry.label||types[entry.type]),node('small',types[entry.type]+' · '+entry.sources.map(source=>origins[source]).join('、')),node('code',entry.path));
    const choose=button(entry.type==='folder'?'使用資料夾':'使用所在資料夾',()=>{
     setRepairPath(repairLocationTarget,entry.root);$('repair-location-dialog').close();$(repairLocationTarget).focus();
    },'btn btn-secondary');
    choose.setAttribute('aria-label','使用 '+entry.root+' 作為根路徑');
    item.append(info,choose);root.append(item);
   }
   status.textContent=rows.length?'找到 '+rows.length+' 個位置'+(truncated?'。請輸入名稱或路徑以縮小範圍。':'。'):
    '這個範圍沒有找到可存取的位置。仍可瀏覽或手動輸入本機及內網路徑。';
  }catch(error){if(request===repairLocationRequest)status.textContent=error.message;}
 }
 function clearRepairFilters(){
  for(const key of ['query','type','source'])$('repair-location-'+key).value='';
 }
 function queueRepairSearch(){
  repairLocationRequest++;clearTimeout(repairFilterTimer);
  $('repair-location-list').replaceChildren();$('repair-location-status').textContent='正在篩選位置…';
  repairFilterTimer=setTimeout(()=>{if($('repair-location-dialog').open)void searchRepairLocations();},160);
 }
 function openRepairLocations(id){
  repairLocationTarget=id;
  $('repair-location-title').textContent=id==='repair-from'?'選擇舊根路徑':'選擇新根路徑';
  clearRepairFilters();$('repair-location-dialog').showModal();
  $('repair-location-query').focus();return searchRepairLocations();
 }
 function repairKeys(){return [...$('repair-list').querySelectorAll('input:checked')].map(el=>el.dataset.key);}
 function updateBackupSelection(){const valid=new Set(state?.backups.map(item=>item.name)||[]);for(const name of backupSelection)if(!valid.has(name))backupSelection.delete(name);if(backupView)return backupView.selectionChanged(busy);$('backup-selection-count').textContent='已選 '+backupSelection.size+' 份';$('backup-export-selected').disabled=busy||!backupSelection.size;$('backup-delete-selected').disabled=busy||!backupSelection.size;const all=$('backup-select-all');all.checked=Boolean(valid.size)&&backupSelection.size===valid.size;all.indeterminate=backupSelection.size>0&&backupSelection.size<valid.size;}
 function renderBackups(){if(backupView){backupView.render(state);updateBackupSelection();return;}const root=$('backup-list');root.replaceChildren();$('backup-location').textContent='備份位置：'+(state.backupFolder||'資料目錄下的 profile-backups')+(state.backupScheduleLast?' · 最近排程備份 '+new Date(state.backupScheduleLast).toLocaleString():'');for(const backup of state.backups){const row=node('article',undefined,'backup-row'),check=node('input');check.type='checkbox';check.checked=backupSelection.has(backup.name);check.setAttribute('aria-label','選取備份 '+backup.name);check.addEventListener('change',()=>{check.checked?backupSelection.add(backup.name):backupSelection.delete(backup.name);updateBackupSelection();});const text=node('div');text.append(node('strong',backup.name),node('small',(backup.size/1024).toFixed(1)+' KB'));const actions=node('div',undefined,'productivity-actions');actions.append(button('試還原',()=>run(()=>api.backupTrial(backup.name),value=>value.message)),button('預覽還原',()=>previewBackup(backup.name)),button('匯出',()=>run(()=>api.backupExport(backup.name),result=>result?.canceled?'已取消':'備份已匯出')));row.append(check,text,actions);root.append(row);}empty(root,'尚未建立完整備份。');updateBackupSelection();}
 async function previewBackup(name,filepath){await run(async()=>{restore=null;$('backup-preview').hidden=true;const value=await api.backupPreview(name,filepath);if(value.canceled)return;restore=value;$('backup-summary').textContent=value.label+' ／ '+new Date(value.createdAt).toLocaleString()+'\n'+value.warning+(value.coverage?.omitted?.length?'\n未封裝共 '+value.coverage.omittedCount+' 項（最多列出 200 項）：'+value.coverage.omitted.map(item=>item.path+'：'+item.reason).join('\n'):'');const root=$('backup-counts');root.replaceChildren();const labels={drafts:'草稿',history:'紀錄歷史',assets:'封裝附件',records:'工作區紀錄',favorites:'收藏',reminders:'提醒',views:'儲存檢視',rules:'整理規則',worksets:'工作集',snippets:'文字片段'};for(const [key,counts] of Object.entries(value.counts))root.append(node('p',labels[key]+'：'+counts[0]+' → '+counts[1]));$('backup-preview').hidden=false;backupView?.showPreview(value,labels);},'請核對還原前後數量。');}
 async function applyRestored(value){const entries={'brs-settings-v1':value.settings,'bfs-shortcuts-v1':value.shortcuts,'brs-presets-v1':value.naming.presets,'brs-rules-v1':value.naming.activeRules},previous=Object.fromEntries(Object.keys(entries).map(key=>[key,localStorage.getItem(key)]));try{for(const [key,data] of Object.entries(entries))localStorage.setItem(key,JSON.stringify(data));await api.ackRestored();}catch(error){for(const [key,data] of Object.entries(previous))try{if(data===null)localStorage.removeItem(key);else localStorage.setItem(key,data);}catch{/* The durable pending settings remain available for the next startup. */}throw new Error('資料已還原，但介面設定尚未套用。請重新啟動重試：'+error.message);}window.location.reload();}
 function updateRuleEditor(){
  $('rule-basic-conditions').hidden=advancedMode;
  $('rule-advanced-conditions').hidden=!advancedMode;
  $('rule-open-conditions').hidden=advancedMode;
  $('rule-use-basic').hidden=!advancedMode;
  $('rule-duplicate').disabled=busy||!$('rule-id').value;
  $('rule-delete').disabled=busy||!$('rule-id').value;
  const rule=state?.data.rules.find(item=>item.id===selectedTools.rules);
  $('rule-editor-title').textContent=rule?'編輯規則 · '+rule.name:'建立整理規則';
  const modified=$('rule-form').dataset.dirty==='true';
  window.fileTools?.ruleState({rows:suggestions?.rows,selected:ruleSelection.size,sourceCount:organizeSources.size,draft:rule,dirty:modified,busy});
  $('rule-overview').hidden=!rule;
  if(rule){
   const criteria=[rule.extensions,rule.contains,rule.after?'自 '+rule.after:'',rule.before?'至 '+rule.before:''].filter(Boolean);
   $('rule-overview-criteria').textContent=rule.conditions?'進階條件 · '+window.organizeConditionEditor.count(rule.conditions)+' 項':criteria.join(' · ')||'所有檔案';
   $('rule-overview-prefix').textContent=rule.prefix||'未設定';
   $('rule-overview-folder').textContent=rule.folder||'搬移時選擇';
   $('rule-overview-tags').textContent=rule.tags.join('、')||'未設定';
  }
  $('rule-preview').disabled=busy||!organizeSources.size||!rule||modified;
  $('rule-preview-hint').textContent=!rule||modified?'儲存規則後即可預覽。':'每次預覽最多 '+(state?.ruleLimit??5000).toLocaleString('en-US')+' 個不同檔案。';
 }
 function clearRule(){
  advancedMode=false;conditionEditor.reset();selectedTools.rules=null;$('rule-form').dataset.dirty='false';
  for(const id of ['id','name','extensions','contains','after','before','prefix','tags','folder'])$(id==='prefix'?'organize-prefix':'rule-'+id).value='';
  updateRuleEditor();
 }
 function editRule(rule){
  advancedMode=Boolean(rule.conditions);conditionEditor.reset(rule.conditions);
  for(const key of ['id','name','extensions','contains','after','before','prefix','folder'])$(key==='prefix'?'organize-prefix':'rule-'+key).value=rule[key];
  $('rule-tags').value=rule.tags.join(', ');updateRuleEditor();
 }
 function renderRules(){
  const root=$('rule-list'),query=$('rules-master-query').value.toLocaleLowerCase();
  $('rule-new').disabled=!loaded||busy;
  root.replaceChildren();
  for(const rule of state.data.rules.filter(rule=>[rule.name,rule.extensions,rule.contains,rule.folder].join(' ').toLocaleLowerCase().includes(query))){
   const item=button(rule.name,()=>{
    if(rule.id===selectedTools.rules){$('rule-editor').open=true;$('rule-name').focus();return;}
    if(!discard('rules'))return;
    selectedTools.rules=rule.id;editRule(rule);
    resetRulePreview();renderRules();root.querySelector('[aria-current="true"]')?.focus();
   },'tool-master-item');
   item.setAttribute('aria-current',String(selectedTools.rules===rule.id));item.title=rule.name;
   item.append(node('small',rule.conditions?'進階條件 · '+window.organizeConditionEditor.count(rule.conditions)+' 項':[rule.extensions||'不限副檔名',rule.contains||'不限名稱'].join(' · ')));
   root.append(item);
  }
  empty(root,query?'沒有符合的規則。':'尚無儲存的整理規則。');
  updateRuleEditor();
 }
 function renderRuleSources(){
  const root=$('rule-sources'),paths=[...organizeSources.keys()];
  const pages=Math.max(1,Math.ceil(paths.length/RULE_PAGE_SIZE));
  sourcePage=Math.min(sourcePage,pages-1);
  root.replaceChildren();$('rule-source-list').hidden=!paths.length;
  for(const path of paths.slice(sourcePage*RULE_PAGE_SIZE,(sourcePage+1)*RULE_PAGE_SIZE)){
   const row=node('li'),name=node('span',path),remove=button('移除',()=>{organizeSources.delete(path);resetRulePreview();});
   name.title=path;remove.setAttribute('aria-label','移除來源 '+path);row.append(name,remove);root.append(row);
  }
  $('rule-source-count').textContent=paths.length?'已加入 '+paths.length+' 個位置':'尚未加入來源';
  $('rule-source-pages').hidden=pages<2;$('rule-source-page').textContent=(sourcePage+1)+' / '+pages;
  renderRuleSearch();
 }
 function resetRulePreview(){resumeRules=null;setRulePreview(null);renderRuleSources();}
 function addRuleSources(paths,fileOnly=false){
  const additions=[...new Set(paths)].filter(path=>!organizeSources.has(path));
  const limit=state?.ruleLimit??5000;
  if(organizeSources.size+additions.length>limit)throw Error('來源超過 '+limit.toLocaleString('en-US')+' 個位置，請先移除部分來源。');
  if(!additions.length)return 0;
  for(const path of additions)organizeSources.set(path,fileOnly);
  resetRulePreview();
  return additions.length;
 }
 function setRulePreview(result,keep=null){
  suggestions=result;previewPage=0;ruleSelection.clear();
  $('rule-result-query').value=keep?.query||'';$('rule-result-filter').value=keep?.filter||'all';
  const rows=result?.rows??[];
  ruleMatches=0;ruleErrors=0;
  for(const row of rows){
   if(row.matched){if(!keep||keep.selected.has(row.source))ruleSelection.add(row.source);ruleMatches++;}
   if(row.error)ruleErrors++;
  }
  filterRuleRows();if(keep?.page){previewPage=keep.page;renderSuggestions()}
 }
 function filterRuleRows(){
  const query=$('rule-result-query').value.trim().toLocaleLowerCase(),filter=$('rule-result-filter').value;
  ruleRows=(suggestions?.rows??[]).filter(row=>{
   const status=row.error?'error':row.matched?'matched':'unmatched';
   return (filter==='all'||status===filter||filter==='selected'&&ruleSelection.has(row.source))&&[row.name,row.source,row.destination].some(value=>value?.toLocaleLowerCase().includes(query));
  });
  if(ruleOrder){
   const value=r=>ruleOrder==='status'?(r.error?'2':r.matched?'0':'1'):(r[ruleOrder]||'');
   ruleRows.sort((a,b)=>(ruleAscending?1:-1)*value(a).localeCompare(value(b),'zh-Hant',{numeric:true}));
  }
  previewPage=0;renderSuggestions();
 }
 function renderSuggestions(){
  const pages=Math.max(1,Math.ceil(ruleRows.length/RULE_PAGE_SIZE)),start=previewPage*RULE_PAGE_SIZE;
  shownRuleRows=ruleRows.slice(start,start+RULE_PAGE_SIZE);
  const root=$('rule-results');root.replaceChildren();
  $('rule-result-table').hidden=!shownRuleRows.length;
  $('rule-result-controls').hidden=$('rule-result-actions').hidden=false;
  $('rule-result-pages').hidden=pages<2;
  $('rule-result-page').textContent=(start+1)+'–'+(start+shownRuleRows.length)+' / '+ruleRows.length;
  $('rule-result-empty').hidden=!suggestions||Boolean(ruleRows.length);
  $('rule-result-empty').textContent=suggestions?.rows.length?'沒有符合目前篩選的結果。':'來源資料夾沒有第一層檔案。';
  for(const row of shownRuleRows){
   const tr=node('tr'),control=node('td'),check=node('input');
   check.type='checkbox';check.checked=ruleSelection.has(row.source);check.disabled=!row.matched;
   check.setAttribute('aria-label','選取 '+row.source);control.append(check);
   check.addEventListener('change',()=>{
    if(check.checked)ruleSelection.add(row.source);else ruleSelection.delete(row.source);
    if($('rule-result-filter').value==='selected')filterRuleRows();else updateActions();
   });
   const source=node('td');source.append(node('strong',row.name),node('small',row.source));
   const result=node('td'),badge=node('span',row.error?'無法處理':row.matched?'符合規則':'不符合條件','organize-result-state');
   badge.dataset.state=row.error?'error':row.matched?'matched':'unmatched';
   result.append(badge);
   if(row.error)result.append(node('small',row.error));
   if(row.matched){
    result.append(node('small',row.destination));
    if(row.tags.length)result.append(node('small','標籤 '+row.tags.join('、')));
   }
   const target=node('td'),short=row.destination?.split(/[\\/]/).pop();
   if(window.fileTools){
    const box=node('div',undefined,'ft-file-cell'),txt=node('div',undefined,'ft-filename');
    txt.append(...source.childNodes);box.append(window.fileTools.fileIcon(row.name),txt);source.append(box);
    tr.tabIndex=0;
    if(short){target.append(window.fileTools.difference(row.name,short));target.title=row.destination}
    else target.textContent='—';
    const act=button('核對',()=>window.fileTools.inspect('整理建議',window.fileTools.describe([['來源',row.source],['建議位置',row.destination],['標籤',row.tags?.join('、')],['比對',row.error||badge.textContent]])),'ft-icon');
    act.title='核對整理建議';act.setAttribute('aria-label','核對 '+row.name);act.replaceChildren(window.searchStudio.ic('next'));
    const cell=node('div',undefined,'ft-state');cell.append(badge,act);result.replaceChildren(cell);
    if(row.error)target.textContent=row.error;
    if(row.destination)target.append(node('small',row.destination));
    if(row.tags?.length)target.append(node('small',row.tags.join('、')));
    tr.addEventListener('click',e=>{if(!e.target.closest('button,input')&&!window.getSelection()?.toString())check.click()});
    tr.addEventListener('keydown',e=>{if(e.target===tr&&e.key===' '){e.preventDefault();check.click()}});
   }
   tr.append(control,source,target,result);root.append(tr);
  }
  updateActions();
 }
 function updateRuleResults(){
  const selected=ruleSelection.size,onPage=shownRuleRows.filter(row=>row.matched);
  const checked=onPage.filter(row=>ruleSelection.has(row.source)).length;
  const all=$('rule-select-all');all.disabled=busy||!onPage.length;
  all.checked=onPage.length>0&&checked===onPage.length;
  all.indeterminate=checked>0&&checked<onPage.length;
  const outside=selected-ruleRows.filter(row=>ruleSelection.has(row.source)).length;
  $('rule-result-summary').textContent=suggestions?
   '共 '+suggestions.rows.length+' 個檔案 · '+ruleMatches+' 筆符合 · '+ruleErrors+' 筆無法處理'+(ruleErrors?'（請排除錯誤後重新預覽）':'')+' · 已選 '+selected+
   (ruleRows.length<suggestions.rows.length?' · 目前篩選 '+ruleRows.length+' 筆':'')+(outside?'（含篩選外 '+outside+' 筆）':''):
   '選取規則並加入來源後即可預覽。';
  $('rule-select-filtered').disabled=busy||!ruleRows.some(row=>row.matched);
  $('rule-clear-selection').disabled=busy||!selected;
  $('rule-result-prev').disabled=busy||previewPage===0;
  $('rule-result-next').disabled=busy||(previewPage+1)*RULE_PAGE_SIZE>=ruleRows.length;
  $('rule-tag').disabled=busy||ruleErrors>0||!selected||!suggestions?.rule?.tags?.length;
  $('rule-rename').disabled=busy||ruleErrors>0||!selected||!suggestions?.rule?.prefix;
  $('rule-move').disabled=busy||ruleErrors>0||!selected;
 }
 async function refreshRuleSearchStatus(){
  const availability=$('rule-search-availability');
  try{
   const value=await window.everythingAPI.status();
   const ready=value.supported&&value.configured&&value.enabled;
   $('rule-search-controls').hidden=!ready;
   $('rule-search-settings').hidden=ready||!value.supported;
   availability.textContent=ready?'勾選檔案後按「加入所選檔案」，再使用整理規則預覽。':
    value.supported?'請先選取官方 es.exe 並啟用 Everything 整合。':'Everything 搜尋需要 Windows。';
  }catch(error){availability.textContent=String(error.message||error);}
 }
 function updateRuleSearchActions(){
  const available=ruleSearch?.rows.filter(row=>!organizeSources.has(row.path))??[];
  const count=searchSelection.size,all=$('rule-search-all');
  all.checked=available.length>0&&count===available.length;
  all.indeterminate=count>0&&count<available.length;all.disabled=busy||!available.length;
  $('rule-search-add').disabled=busy||!count;
  $('rule-search-add').textContent=count?'加入所選檔案（'+count+'）':'加入所選檔案';
  $('rule-search-prev').disabled=busy||!ruleSearch||searchPage===0;
  $('rule-search-next').disabled=busy||!ruleSearch?.truncated;
 }
 function renderRuleSearch(){
  const list=$('rule-search-list');list.replaceChildren();
  $('rule-search-results').hidden=!ruleSearch;
  for(const row of ruleSearch?.rows??[]){
   const item=node('li'),label=node('label',undefined,'check-row'),check=node('input');
   const added=organizeSources.has(row.path),name=node('span',row.path+(added?'（已加入）':''));
   check.type='checkbox';check.checked=searchSelection.has(row.path);check.disabled=added;
   name.title=row.path;label.append(check,name);item.append(label);list.append(item);
   check.addEventListener('change',()=>{
    if(check.checked)searchSelection.add(row.path);else searchSelection.delete(row.path);
    updateRuleSearchActions();
   });
  }
  updateRuleSearchActions();
 }
 function searchRuleFiles(page){
  const query=$('rule-search-query').value.trim();
  if(!query||busy)return;
  return run(async()=>{
   $('rule-search-status').textContent='正在查詢 Everything…';
   try{
    ruleSearch=await api.rulesSearch(query,page);searchPage=page;searchSelection.clear();
    const {rows,skipped,skippedReasons}=ruleSearch;
    $('rule-search-status').textContent='第 '+(page+1)+' 頁 · '+rows.length+' 個檔案'+
     (skipped?' · 略過 '+skipped+' 筆（'+skippedReasons.join('、')+'）':'');
   }catch(error){$('rule-search-status').textContent=String(error.message||error);}
  }).then(renderRuleSearch);
 }
 async function ruleAction(action,confirmed=false){
  const preview=suggestions,paths=[...ruleSelection];
  if(!suggestions||!paths.length||ruleErrors||busy||$('rule-form').dataset.dirty==='true')return;
  const outside=paths.length-ruleRows.filter(row=>ruleSelection.has(row.source)).length;
  if(action==='rename'&&!confirmed&&window.fileTools){
    const token=suggestions.token;
    return window.fileTools.delivery({paths,prefix:suggestions.rule.prefix,outside,count:callbacks.sourceCount()},()=>{
      if(token===suggestions?.token&&paths.length===ruleSelection.size&&paths.every(p=>ruleSelection.has(p)))void ruleAction(action,true);
      else status('範圍已變更，請重新預覽。',true);
    });
  }
  if(action==='tag'&&!window.confirm('將預覽中的標籤套用至 '+paths.length+' 個已選檔案的收藏？'+(outside?'包含篩選外 '+outside+' 項。':'')))return;
  const tagSummary=value=>'已新增收藏 '+value.added+' 項、更新現有收藏 '+value.existing+' 項'+
   (value.issues.length?'；未完成：'+value.issues.join('；'):'');
  const result=await run(()=>api.rulesAction(preview.token,paths,action),action==='tag'?tagSummary:undefined);
  if(!result)return;
  if(action==='tag'){
   setRulePreview(null);
   await run(load);
   return;
  }
  if(action==='rename'){
   if(!result.prefix){status('此規則沒有設定檔名前綴。',true);return;}
   const stillSelected=()=>preview===suggestions&&paths.length===ruleSelection.size&&paths.every(p=>ruleSelection.has(p));
   try{await callbacks.rename(result.paths,result.prefix,stillSelected);}
   catch(error){callbacks.showFailure('無法開啟改名工具',error);}
   return;
  }
  try{
   leaveRules();
   const sourceLabel='整理規則建議'+(outside?'（含篩選外 '+outside+' 項）':'');
   await window.movingUI.start(result.paths,{sourceLabel,targetFolder:result.folder});
   status('請在搬移視窗選擇或核對目標：'+(result.folder||'尚未設定'));
  }catch(error){callbacks.showFailure('無法開啟搬移工具',error);}
 }
 function openRecord(id){
  if(busy)return;
  window.notesUI.openSearchTarget('record',id).catch(error=>callbacks.showFailure('無法開啟紀錄',error));
 }
 const snippetQuery=()=>$('snippet-query').value.trim().toLocaleLowerCase();
 const snippetCategory=value=>'category:'+value;
 const hasSnippetFilter=()=>Boolean(snippetQuery()||$('snippet-filter-category').value);
 const snippetFolds=()=>hasSnippetFilter()?foldedFilteredGroups:foldedSnippetGroups;
 function snippetResults(){
  const query=snippetQuery(),category=$('snippet-filter-category').value;
  return (state?.data.snippets||[]).filter(value=>
   (!category||category===snippetCategory(value.category))&&
   (value.name+' '+value.category+' '+value.body).toLocaleLowerCase().includes(query));
 }
 function setSnippet(value){
  selectedTools.snippets=value?.id||null;
  if(value?.id){
   try{window.localStorage.setItem('bfs-last-snippet-id',value.id);}catch{}
  }
  $('snippet-form').dataset.dirty='false';
  for(const key of ['id','name','category','body'])$('snippet-'+key).value=value?.[key]||'';
  window.shortcutControls.set($('snippet-shortcut'),value?.shortcut||'');
  $('snippet-editor-title').textContent=value?.id?'編輯片段':'新增片段';
  $('snippet-delete-current').hidden=!value?.id;
  updateSnippetPreview();
 }
 function updateSnippetPreview(){
  $('snippet-shortcut-label').textContent=$('snippet-shortcut').value;
  const body=$('snippet-body');
  $('snippet-body-count').textContent=body.value.length.toLocaleString('zh-Hant')+'／'+Number(body.getAttribute('maxlength')).toLocaleString('zh-Hant');
  $('snippet-preview-text').textContent=M.expandSnippet(body.value,{customer:$('snippet-customer').value})||'輸入文字即可預覽。';
 }
 const snippetBuiltIns=[
  ['today','今天'],['customer','客戶／稱呼'],['time','時間'],['year','年份'],['month','月份'],['day','日期（日）'],
  ['clipboard','剪貼簿文字'],['record.title','紀錄名稱'],['record.notes','筆記']
 ];
 let snippetVariableSheets=[];
 function updateSnippetVariables(){
  const id=$('snippet-variable-table').value;
  const fields=id==='builtin'?snippetBuiltIns:
   (snippetVariableSheets.find(sheet=>sheet.id===id)?.fields||[]).map(field=>['field.'+field.id,field.label]);
  options('snippet-variable-field',fields.map(([key,label])=>({id:key,label})),'選擇變數或欄位');
  showSnippetVariable();
 }
 function showSnippetVariable(){
  const value=$('snippet-variable-field').value;
  $('snippet-variable-token').textContent=value?'{{'+value+'}}':'';
  $('snippet-insert-variable').disabled=!value;
 }
 async function loadSnippetVariables(){
  const table=$('snippet-variable-table'),status=$('snippet-variable-status'),previous=table.value;
  status.textContent='';
  try{snippetVariableSheets=(await window.workspaceAPI.get()).document.sheets.filter(sheet=>!sheet.deletedAt);}
  catch{snippetVariableSheets=[];status.textContent='暫時無法讀取工作區欄位，可選擇內建變數。';}
  options('snippet-variable-table',[{id:'builtin',label:'內建變數'},...snippetVariableSheets.map(sheet=>({id:sheet.id,label:sheet.name}))],null);
  table.value=snippetVariableSheets.some(sheet=>sheet.id===previous)?previous:'builtin';
  updateSnippetVariables();
 }
 function insertSnippetVariable(){
  const token=$('snippet-variable-token').textContent,body=$('snippet-body'),status=$('snippet-variable-status');
  const start=body.selectionStart??body.value.length,end=body.selectionEnd??start;
  if(!token)return;
  if(body.value.length+token.length-(end-start)>Number(body.getAttribute('maxlength'))){status.textContent='插入後將超過文字片段長度上限。';return;}
  body.setRangeText(token,start,end,'end');
  $('snippet-form').dataset.dirty='true';updateSnippetPreview();status.textContent='已插入變數。';body.focus();
 }
 function updateSnippetCategories(items){
  const categories=[...new Set(items.map(value=>value.category))].sort((a,b)=>a.localeCompare(b,'zh-Hant'));
  // Keep the empty category available when there are uncategorized snippets.
  const choices=categories.map(value=>({id:snippetCategory(value),label:value||'未分類'}));
  const filter=$('snippet-filter-category');
  const previous=filter.value;
  options('snippet-filter-category',choices,'全部分類');
  filter.value=choices.some(choice=>choice.id===previous)?previous:'';
  $('snippet-categories').replaceChildren(...categories.filter(Boolean).map(value=>{
   const item=node('option');item.value=value;return item;
  }));
 }
 function setSnippetGroupExpanded(category,{header,content},expanded){
  content.hidden=!expanded;
  header.setAttribute('aria-expanded',String(expanded));
  if(expanded)snippetFolds().delete(category);else snippetFolds().add(category);
 }
 function setSnippetGroupsExpanded(expanded){
  for(const [category,group] of snippetGroups)setSnippetGroupExpanded(category,group,expanded);
  updateSnippetActions();
  const [used,next]=expanded?['snippet-expand-all','snippet-collapse-all']:['snippet-collapse-all','snippet-expand-all'];
  if(document.activeElement===$(used)&&!$(next).disabled)$(next).focus();
 }
 function snippetMenu(target,control,actions){
  const open=event=>{
   event.preventDefault();
   if(!busy&&!callbacks.isBusy())window.favoritesUI.showMenu(event,actions());
  };
  control.setAttribute('aria-haspopup','menu');
  target.addEventListener('contextmenu',open);
  control.addEventListener('keydown',event=>{
   if(event.key==='ContextMenu'||event.shiftKey&&event.key==='F10')open(event);
  });
 }
 function editSnippetCategory(category){
  editingSnippetCategory=category;
  const total=state.data.snippets.filter(item=>item.category===category).length;
  $('snippet-category-description').textContent='此操作會更新「'+(category||'未分類')+'」內的 '+total+' 個片段。輸入現有分類名稱可合併，留空可移至未分類。';
  $('snippet-category-name').value=category;
  $('snippet-category-dialog').showModal();
  $('snippet-category-name').select();
 }
 async function saveSnippetCategory(event){
  event.preventDefault();
  if(busy||callbacks.isBusy()||editingSnippetCategory===null)return;
  const oldCategory=editingSnippetCategory,newCategory=$('snippet-category-name').value.trim();
  if(oldCategory===newCategory){$('snippet-category-dialog').close();return;}
  const ids=state.data.snippets.filter(item=>item.category===oldCategory).map(item=>item.id);
  if(!ids.length){$('snippet-category-dialog').close();return;}
  const filtered=$('snippet-filter-category').value===snippetCategory(oldCategory);
  await run(async()=>{
   await api.snippetsBulk(ids,'category',newCategory);
   $('snippet-category-dialog').close();
   const categoryInput=$('snippet-category');
   if(ids.includes(selectedTools.snippets)&&categoryInput.value===oldCategory)categoryInput.value=newCategory;
   foldedSnippetGroups.delete(oldCategory);
   foldedFilteredGroups.delete(oldCategory);
   await load();
   if(filtered)$('snippet-filter-category').value=snippetCategory(newCategory);
   snippetFolds().delete(newCategory);
   renderSnippets();
  },'已更新文字片段分類。');
 }
 function makeSnippetGroup(root,category,members){
  const section=node('section',undefined,'snippet-group'),heading=node('h3');
  const content=node('div',undefined,'snippet-group-items'),count=node('span',undefined,'snippet-group-count');
  content.id='snippet-category-'+snippetGroups.size;
  const toggle=()=>{
   setSnippetGroupExpanded(category,group,content.hidden);updateSnippetActions();
  };
  const automatic=category===frequentGroup;
  const header=button(snippetList.categoryLabel(category),toggle,'snippet-group-toggle');
  const group={header,content,count};
  header.setAttribute('aria-controls',content.id);
  snippetMenu(header,header,()=>[
   {label:content.hidden?'展開此分類':'收合此分類',run:toggle},
   ...(!automatic?[
    {label:'在此分類新增片段',run:()=>newSnippet(category)},
    {label:'重新命名／合併分類…',run:()=>editSnippetCategory(category)}
   ]:[]),
   {label:'選取這組顯示的片段',run:()=>{
    $('snippet-bulk').open=true;
    selectSnippets(members);
   }}
  ]);
  header.append(count);heading.append(header);section.append(heading,content);root.append(section);
  setSnippetGroupExpanded(category,group,!snippetFolds().has(category));
  snippetGroups.set(category,group);
  return group;
 }
 function copySnippet(id){
  if(id)void run(()=>api.snippetCopy(id,$('snippet-customer').value),'已複製文字片段。');
 }
 function copySnippetLaunch(id){
  if(id)void run(()=>window.desktopAPI.copyLaunchItem('snippet',id),'已複製啟動參數。');
 }
 function selectSnippets(items){
  for(const item of items)snippetSelection.add(item.id);
  renderSnippets();
 }
 function newSnippet(category,source){
  if(!discard('snippets'))return;
  if(source){
   setSnippet({name:source.name.slice(0,97)+' 副本',category,body:source.body});
   $('snippet-form').dataset.dirty='true';
  }else{
   setSnippet();
   $('snippet-category').value=category;
  }
  renderSnippets();$('snippet-name').focus();
 }
 function editSnippet(value,focusEditor=false,group=value.category){
  if(selectedTools.snippets!==value.id||$('snippet-form').dataset.dirty!=='true'){
   if(!discard('snippets'))return;
   setSnippet(value);
  }
  renderSnippets(value.id,group);
  if(focusEditor)$('snippet-name').focus();
 }
 function deleteSnippet(id){
  if(id&&(selectedTools.snippets!==id||discard('snippets')))void remove('snippets',id);
 }
 function clearSnippetFilters(){
  $('snippet-query').value=$('snippet-filter-category').value='';
  foldedFilteredGroups.clear();
 }
 async function openSnippet(id){
  if(!loaded||dirty)await run(load);
  if(!loaded||dirty)return false;
  const value=state.data.snippets.find(item=>item.id===id);
  if(!value)throw Error('文字片段已移除');
  if(window.favoritesUI.show('snippets')===false)return false;
  if(selectedTools.snippets!==id){
   if(!discard('snippets'))return false;
   setSnippet(value);
  }
  clearSnippetFilters();foldedSnippetGroups.delete(value.category);renderSnippets(id);
  return true;
 }
 function renderSnippets(focusId,focusGroup){
  if(state)window.snippetWorkspace?.sync(state,focusId);
  snippetUsageChanged=false;
  const root=$('snippet-list'),items=state?.data.snippets||[],ids=new Set(items.map(item=>item.id));
  for(const id of snippetSelection)if(!ids.has(id))snippetSelection.delete(id);
  if(selectedTools.snippets&&!ids.has(selectedTools.snippets)){
   if($('snippet-form').dataset.dirty==='true'){
    selectedTools.snippets=null;
    $('snippet-id').value='';
    $('snippet-editor-title').textContent='另存為新片段';
    $('snippet-delete-current').hidden=true;
   }else setSnippet();
  }
  const prefs=window.settingsUI.get(),rows=snippetResults();
  $('snippet-sort').value=prefs.snippetSort??snippetList.DEFAULTS.snippetSort;
  const groups=snippetList.group(rows,state?.data.snippetUsage,prefs,!$('snippet-filter-category').value);
  $('snippet-count').textContent=rows.length===items.length?items.length+' 個片段':rows.length+'／'+items.length+' 個片段';
  const scrollTop=root.scrollTop;
  let focusTarget;
  snippetGroups.clear();
  root.replaceChildren();
  for(const [category,members] of groups){
   const group=makeSnippetGroup(root,category,members);
   for(const value of members){
    const item=renderSnippetRow(group.content,value,category);
    if(category===(focusGroup??value.category)&&value.id===focusId)focusTarget=item;
   }
   group.count.textContent=String(members.length);
   group.count.setAttribute('aria-label',group.count.textContent+' 個片段');
  }
  empty(root,items.length?'沒有符合的片段。':'尚無片段，請按「新增片段」。');
  root.scrollTop=scrollTop;
  focusTarget?.scrollIntoView({block:'nearest'});
  focusTarget?.focus({preventScroll:true});
  updateSnippetActions(rows);
 }
 function renderSnippetRow(root,value,group){
   const row=node('div',undefined,'tool-master-row'),check=node('input');
   check.className='snippet-select-item';
   check.type='checkbox';check.checked=snippetSelection.has(value.id);
   check.setAttribute('aria-label','選取 '+value.name);
   check.addEventListener('change',()=>{
    if(check.checked)snippetSelection.add(value.id);else snippetSelection.delete(value.id);
    for(const control of $('snippet-list').querySelectorAll('.snippet-select-item')){
     if(control.dataset.snippetId===value.id)control.checked=check.checked;
    }
    updateSnippetActions();
   });
   check.dataset.snippetId=value.id;
   const item=button(value.name,()=>editSnippet(value,false,group),'tool-master-item');
   item.setAttribute('aria-current',String(selectedTools.snippets===value.id));
   item.append(node('small',value.body.trim().slice(0,100)));
   const copy=button('複製',()=>copySnippet(value.id),'btn btn-ghost snippet-copy-item');
   copy.setAttribute('aria-label','複製 '+value.name);
   snippetMenu(row,item,()=>[
    {label:'編輯片段',run:()=>editSnippet(value,true,group)},
    {label:'複製文字內容',run:()=>copySnippet(value.id)},
    {label:'複製啟動參數',run:()=>copySnippetLaunch(value.id)},
    {label:'建立副本…',run:()=>newSnippet(value.category,value)},
    {label:'刪除此片段…',run:()=>deleteSnippet(value.id)}
   ]);
   row.append(check,item,copy);root.append(row);
   return item;
 }
 function updateSnippetActions(rows=snippetResults()){
  const count=snippetSelection.size;
  const hidden=count-rows.filter(item=>snippetSelection.has(item.id)).length;
  $('snippet-selected-count').textContent=count?'（已選 '+count+' 項'+(hidden?'，'+hidden+' 項在篩選結果之外':'')+'）':'';
  $('snippet-select-results').disabled=busy||!rows.length;
  for(const id of ['snippet-clear-selection','snippet-apply-category','snippet-delete-selected'])$(id).disabled=busy||!count;
  $('snippet-copy').disabled=busy||!selectedTools.snippets;
  $('snippet-copy-launch').hidden=!selectedTools.snippets;
  $('snippet-clear-filters').disabled=busy||!hasSnippetFilter();
  const groups=[...snippetGroups.values()];
  $('snippet-expand-all').disabled=busy||!groups.some(group=>group.content.hidden);
  $('snippet-collapse-all').disabled=busy||!groups.some(group=>!group.content.hidden);
 }
 async function snippetBulk(action){
  const ids=[...snippetSelection];
  if(!ids.length)return;
  if(action==='delete'&&!window.confirm('刪除選取的 '+ids.length+' 個文字片段？'))return;
  if(action==='delete'&&snippetSelection.has(selectedTools.snippets)&&!discard('snippets'))return;
  await run(async()=>{
   await api.snippetsBulk(ids,action,$('snippet-bulk-category').value);
   snippetSelection.clear();
   await load();
  },'批次操作已完成。');
 }
 async function remove(kind,id){if(!window.confirm('確定刪除此項目？'))return;await run(async()=>{await api.remove(kind,id);await load();},'已刪除。');}
 async function moveCard(id,fieldId,value,revision){
  return run(async()=>{await api.boardMove(id,fieldId,value,revision);await load();return true;},'狀態已更新。');
 }
 async function showPreview(value){if(!value||value.canceled)return;if(value.opened||value.type==='pdf'){status('已開啟 PDF 預覽視窗：'+value.name);return;}$('document-preview-title').textContent=value.name;$('document-preview-path').textContent=value.path;const root=$('document-preview-content');root.replaceChildren();$('document-preview-ocr').hidden=value.type!=='image';if(value.type==='image'){const image=node('img');image.alt=value.name;image.addEventListener('error',()=>root.replaceChildren(node('p','此圖片無法解碼，請確認格式與檔案是否完整。')));image.src=value.data;root.append(image);}else root.append(node('pre',value.text));$('document-preview-dialog').showModal();}
 const choosePreview=filepath=>run(async()=>showPreview(await api.previewChoose(filepath)));
 function updateActions(){
  if(section==='repair')window.fileTools?.paintLinks();
  const hasRepair=Boolean(repair?.rows.some(row=>row.ready));
  $('repair-select').disabled=busy||!hasRepair;
  $('repair-deselect').disabled=busy||!hasRepair||!repairKeys().length;
  $('repair-apply').disabled=$('repair-deselect').disabled;
  $('rule-clear-sources').disabled=busy||!organizeSources.size;
  $('rule-source-prev').disabled=busy||sourcePage===0;
  $('rule-source-next').disabled=busy||(sourcePage+1)*RULE_PAGE_SIZE>=organizeSources.size;
  $('rule-new').disabled=busy||!loaded;
  updateRuleResults();updateRuleEditor();updateRuleSearchActions();
  $('backup-restore').disabled=busy||!restore||!!backupView?.expired();
  if(state)updateBackupSelection();
  updateSnippetActions();
 }
 let logView,pendingLogs;
 function openLogs(reset=false){
  const requested=pendingLogs;
  const config=requested||{kind:'logs'};
  pendingLogs=null;
  if(!reset&&logView&&!requested){logView.activate();return;}
  logView?.dispose();
  logView=window.toolViewsUI?.mount($('logs-page'),{
   data:filters=>api.viewData(config,filters),
   clearScope:config.sheetId?()=>openLogs(true):null,
   logDetail:id=>api.logDetail(config,id),
   openMini:()=>api.openOverlay(config),
   file:(item,action,notify)=>window.appSearchUI.file(item,action,notify),
   showFileActions:()=>window.appSearchUI.showFileActions(),
   openSearch:()=>window.appSearchUI.openFloating(),
   pin:id=>window.stickersAPI.pin('workspace',{id}),
   settings:()=>window.desktopAPI.get(),
   tables:()=>window.desktopAPI.quickActionOptions(),
   configure:logView=>window.desktopAPI.configure({logView}),
   action:(action,id)=>action==='reminder'?window.recordRemindersUI.open(id):window.notesUI.openSearchTarget('record',id)
  },config);
 }
 function insertSnippet(target,customer){
  const dialog=node('dialog',undefined,'modal ad-snips'),heading=node('div',undefined,'w-row');
  const query=node('input'),group=node('select'),items=node('div'),params=node('div'),preview=node('pre'),msg=node('small'),footer=node('div',undefined,'w-row');
  const start=target.selectionStart,end=target.selectionEnd,original=target.value;
  let rows=[],selected,inputs=new Map();
  heading.append(node('h2','插入常用文字片段'),button('×',()=>dialog.close()));
  query.type='search';query.placeholder='搜尋名稱或內容';query.setAttribute('aria-label',query.placeholder);
  group.setAttribute('aria-label','分類');group.add(new Option('全部',''));
  const filters=node('div',undefined,'w-row');filters.append(query,group);
  const expand=text=>text.replace(/\{\{([^{}\n]+)\}\}/g,(raw,key)=>inputs.get(key)?.value||raw);
  const use=button('插入',async()=>{
   const row=selected;
   if(!row)return;
   use.disabled=true;
   try{
    const text=expand(await api.snippetText(row.id,customer()));
    if(!dialog.open||selected!==row||!target.isConnected||target.value!==original)throw Error('內容已變更，請重新選擇。');
    if(target.maxLength>=0&&original.length-end+start+text.length>target.maxLength)throw Error('插入後會超過欄位字數上限');
    target.setRangeText(text,start,end,'end');target.dispatchEvent(new Event('input',{bubbles:true}));
    dialog.close();target.focus();void api.recordSnippetUse?.(row.id).catch(()=>{});
   }catch(e){msg.textContent=e.message;}finally{use.disabled=!selected;}
  },'btn btn-primary');
  function choose(row){
   selected=row;use.disabled=!row;params.replaceChildren();inputs.clear();
   for(const b of items.children)b.setAttribute('aria-pressed',String(b.dataset.id===row?.id));
   const body=row?M.expandSnippet(row.body,{customer:customer()}):'';
   preview.textContent=body;
   for(const [,key] of body.matchAll(/\{\{([^{}\n]+)\}\}/g)){
    if(inputs.has(key))continue;
    const label=node('label',key,'field'),field=node('input');
    inputs.set(key,field);field.oninput=()=>preview.textContent=expand(body);label.append(field);params.append(label);
   }
  }
  function filter(){
   items.replaceChildren();
   const list=rows.filter(r=>(!group.value||group.value===r.category)&&(r.name+' '+r.body).toLowerCase().includes(query.value.trim().toLowerCase()));
   for(const r of list){const b=button(r.name,()=>choose(r));b.dataset.id=r.id;items.append(b);}
   msg.textContent=list.length?'插入至游標位置':'找不到片段';choose(list.includes(selected)?selected:list[0]);
  }
  use.disabled=true;query.oninput=group.onchange=filter;
  footer.append(msg,button('開啟外部選擇窗',()=>window.desktopAPI.openFloatingTool('snippets').catch(e=>msg.textContent=e.message)),use);
  dialog.append(heading,filters,items,params,preview,footer);
  document.body.append(dialog);dialog.onclose=()=>dialog.remove();dialog.showModal();query.focus();
  api.get().then(result=>{
   if(!dialog.open)return;
   rows=result.data.snippets;
   for(const category of new Set(rows.map(r=>r.category).filter(Boolean)))group.add(new Option(category,category));
   filter();
  }).catch(e=>msg.textContent=e.message);
 }
 function snippetPicker(target,customer=()=>''){
  if(document.body.classList.contains('w206')&&(target.id==='notes-record-body'||target.closest('.ad-zoom'))){
   return button('＋ 插入常用文字片段 ▾',()=>insertSnippet(target,customer),'btn btn-ghost ad-snippet');
  }
  const details=node('details',undefined,'snippet-picker');
  details.append(node('summary','插入常用文字片段'));
  const list=node('select');list.setAttribute('aria-label','選擇常用文字片段');
  const feedback=node('small');feedback.setAttribute('role','status');
  const insert=button('插入',async()=>{
   const id=list.value;if(!id)return;
   const start=target.selectionStart??target.value.length,end=target.selectionEnd??start;
   const previous=target.value;insert.disabled=true;
   try{
    const value=await api.snippetText(id,customer());
    if(!details.isConnected||!details.open||!target.isConnected||target.value!==previous)throw new Error('欄位已變更，請重新插入');
    if(target.maxLength>=0&&previous.length-(end-start)+value.length>target.maxLength)throw new Error('插入後會超過欄位字數上限');
    target.setRangeText(value,start,end,'end');
    target.dispatchEvent(new Event('input',{bubbles:true}));
    target.focus();feedback.textContent='已插入文字片段';
    void api.recordSnippetUse?.(id).catch(()=>{});
   }catch(error){feedback.textContent=error.message;}finally{insert.disabled=!list.value;}
  });
  const copy=button('開啟外部選擇窗',()=>window.desktopAPI.openFloatingTool('snippets').catch(error=>feedback.textContent=error.message));
  insert.disabled=true;
  details.append(list,insert,copy,feedback);
  list.addEventListener('change',()=>insert.disabled=!list.value);
  details.addEventListener('toggle',async()=>{
   if(!details.open)return;
   try{
    const rows=await api.snippetList(),previous=list.value;
    list.replaceChildren();
    const hint=node('option',rows.length?'選擇文字片段…':'尚未建立文字片段');hint.value='';list.append(hint);
    for(const item of rows){const option=node('option',[item.category,item.name].filter(Boolean).join(' ／ '));option.value=item.id;list.append(option);}
    list.value=rows.some(item=>item.id===previous)?previous:'';insert.disabled=!list.value;
   }catch(error){feedback.textContent=error.message;}
  });
  return details;
 }
 function previewRules(reuse=false){return run(async()=>{
  const keep=resumeRules||(suggestions?{selected:new Set(ruleSelection),query:$('rule-result-query').value,filter:$('rule-result-filter').value,page:previewPage}:null);
  resumeRules=null;
  if(!selectedTools.rules||!organizeSources.size||$('rule-form').dataset.dirty==='true')return;
  setRulePreview(null);
  const {paths,indexed}=ruleSources();
  setRulePreview(await api.rulesPreview(selectedTools.rules,paths,indexed),keep);
 }).then(()=>{
  if(suggestions&&reuse!==true)$('rule-preview-heading').focus();
 });}
 function discard(kind){
  const form=$({rules:'rule-form',snippets:'snippet-form'}[kind]);
  if(form.dataset.dirty==='true'){
   if(!window.confirm('放棄尚未儲存的修改並切換項目？'))return false;
   if(kind==='rules'){
    const saved=state?.data.rules.find(rule=>rule.id===selectedTools.rules);
    if(saved)editRule(saved);else clearRule();
   }
  }
  form.dataset.dirty='false';updateRuleEditor();
  return true;
 }
 function basicFields(){
  const result={};
  for(const key of ['extensions','contains','after','before'])result[key]=$('rule-'+key).value.trim();
  result.extensions=result.extensions.toLowerCase().split(/[,，\s]+/).filter(Boolean).map(value=>value.replace(/^\./,'')).join(',');
  return result;
 }
 function enableAdvanced(){
  if(advancedMode)return;
  advancedMode=true;
  const legacy=window.workflowModel.legacyRule(basicFields());
  conditionEditor.reset(legacy.rules.length?legacy:undefined);
  markRuleEdited();updateRuleEditor();
 }
 function leaveRules(){
  if(!suggestions)return;
  // Only remember the UI scope. Never restore the authorization token.
  resumeRules={selected:new Set(ruleSelection),query:$('rule-result-query').value,filter:$('rule-result-filter').value,page:previewPage};
  setRulePreview(null);
  void api.rulesInvalidate?.().catch(error=>status(error.message,true));
 }
 function openFileRules(paths){
  if(busy||callbacks.isBusy()||!Array.isArray(paths))return false;
  const limit=state?.ruleLimit??5000;
  if(paths.length>limit){
   callbacks.showFailure('無法交給整理規則',Error('最多可帶入 '+limit.toLocaleString('en-US')+' 個檔案。請減少勾選數量，原有來源已保留。'));
   return false;
  }
  const replace=paths.length>0&&organizeSources.size>0&&
   (organizeSources.size!==paths.length||paths.some(p=>!organizeSources.has(p)));
  if(replace&&!window.confirm('將整理來源換成檔案清單勾選的 '+paths.length+' 個檔案？只更換本次清單，原檔不變。'))return false;
  const previous=resumeRules;resumeRules=null;
  if(!openSection('rules')){resumeRules=previous;return false}
  leaveRules();resumeRules=null;
  if(paths.length){
   organizeSources.clear();sourcePage=0;
   // A selected file replaced by a folder must never expand to a new source set.
   addRuleSources(paths,true);
  }
  return true;
 }
 function ruleSources(){
  const paths=[...organizeSources.keys()];
  return {paths,indexed:paths.filter(path=>organizeSources.get(path))};
 }
 function markRuleEdited(){
  if($('rule-form').dataset.dirty==='true')return;
  $('rule-form').dataset.dirty='true';resumeRules=null;setRulePreview(null);
 }
 function attachSplit(kind,layout){
  const split=window.resizableSplit.attach(layout,{width:250,save:async width=>{
   const toolSplitWidths={...(await window.desktopAPI.get()).toolSplitWidths,[kind]:width};
   await window.desktopAPI.configure({toolSplitWidths});
  }});
  splitControls.push([kind,split]);
 }
 function applyToolSplitWidths(prefs){
  for(const [kind,split] of splitControls)split.set(prefs.toolSplitWidths?.[kind]||(kind==='snippets'?300:250));
 }
 function setupToolSplits(){
  const panel=$('productivity-rules'),list=$('rule-list');
  const layout=node('div',undefined,'tool-split organize-split'),master=node('aside',undefined,'tool-master'),detail=node('div',undefined,'tool-detail');
  master.setAttribute('aria-label','已儲存的整理規則');
  detail.append(panel.querySelector('.organize-workspace'));
  const listHeader=node('div',undefined,'tool-master-header');
  const add=button('新增規則',()=>{
   if(!discard('rules'))return;
   clearRule();resetRulePreview();renderRules();
   $('rule-editor').open=true;$('rule-name').focus();
  },'btn btn-secondary');add.id='rule-new';add.disabled=true;
  listHeader.append(node('strong','已儲存規則'),add);
  const search=node('input');search.id='rules-master-query';search.type='search';search.placeholder='搜尋規則';search.setAttribute('aria-label','搜尋已儲存規則');
  search.addEventListener('input',()=>{if(state)renderRules();});
  master.append(listHeader,search,list);layout.append(master,detail);panel.append(layout);
  $('rule-form').addEventListener('input',markRuleEdited);
  attachSplit('rules',layout);
  attachSplit('snippets',$('snippets-split'));
  window.desktopAPI.get().then(applyToolSplitWidths).catch(()=>{});
 }
 function init(config){callbacks=config;setupToolSplits();window.shortcutControls.bind($('snippet-shortcut'));
  let importSheets=[],importToken=null,importRequest=0;
  const invalidateImport=()=>{importRequest++;importToken=null;$('snippet-import-commit').disabled=true;$('snippet-import-rows').replaceChildren();$('snippet-import-status').textContent='來源已變更，請重新預覽。';};
  async function importFile(filepath){invalidateImport();const request=importRequest;try{const result=await api.snippetImportFile(filepath);if(request!==importRequest||result.canceled)return;importSheets=result.sheets;$('snippet-import-sheet').replaceChildren();importSheets.forEach((sheet,index)=>{const option=node('option',sheet.name);option.value=String(index);$('snippet-import-sheet').append(option);});$('snippet-import-sheet').value='0';$('snippet-import-sheet').hidden=false;$('snippet-import-text').value='';$('snippet-import-status').textContent=(result.warnings||[]).join(' ')||'已讀取，請選工作表並預覽。';}catch(error){if(request===importRequest)$('snippet-import-status').textContent=error.message;}}
  $('snippet-import-file').addEventListener('click',()=>importFile());window.studioFileDrop?.bind('snippet-import-file',paths=>importFile(window.studioFileDrop.single(paths)));
  $('snippet-import-text').addEventListener('input',()=>{invalidateImport();importSheets=[];$('snippet-import-sheet').hidden=true;});$('snippet-import-sheet').addEventListener('change',invalidateImport);
  $('snippet-import-preview').addEventListener('click',async()=>{invalidateImport();const request=importRequest;try{const result=await api.snippetImportPreview(importSheets.length?importSheets[Number($('snippet-import-sheet').value)].rows:$('snippet-import-text').value);if(request!==importRequest)return;importToken=result.token;$('snippet-import-commit').disabled=!importToken;$('snippet-import-status').textContent='新增 '+result.count+' 筆；重複略過 '+result.skipped+' 筆。'+result.errors.map(row=>'第 '+row.row+' 列：'+row.error).join('；');for(const row of result.rows){const item=node('article',undefined,'productivity-card');item.append(node('strong',row.name+' ／ '+(row.category||'未分類')),node('p',row.body));$('snippet-import-rows').append(item);}}catch(error){if(request===importRequest)$('snippet-import-status').textContent=error.message;}});
  $('snippet-import-commit').addEventListener('click',()=>{const token=importToken;if(!token)return;invalidateImport();run(async()=>{const result=await api.snippetImportCommit(token);await load();$('snippet-import-status').textContent='已新增 '+result.count+' 筆文字片段。';},'片段匯入完成。');});
  $('tab-planning')?.addEventListener('click',()=>window.favoritesUI.show('planning'));
  $('search-view-global').addEventListener('click',()=>window.favoritesUI.show('search'));
  $('search-view-logs').addEventListener('click',()=>window.favoritesUI.show('logs'));
  $('snippet-parameters').addEventListener('click',()=>openSection('parameters'));
  for(const id of ['workspace-ocr','notes-menu-ocr'])$(id).addEventListener('click',()=>openSection('ocr'));
  $('tab-snippets').addEventListener('click',()=>window.favoritesUI.show('snippets'));
  for(const [id,kind] of [['planning-overlay','planning'],['snippets-overlay','snippets']]){
   $(id)?.addEventListener('click',()=>window.desktopAPI.openFloatingTool(kind).catch(error=>callbacks.showFailure('無法開啟浮動工具',error)));
  }
  api.onToolOpen?.(config=>{
   const page=config.kind;
   if(page==='planning'&&config.settings==='floating'){window.settingsUI.openCategory('floating');return;}
   if(config.kind==='logs')pendingLogs=config;
   if(!window.favoritesUI.show(page)){
    pendingLogs=null;
    callbacks.showFailure('請先完成目前操作','原有輸入已保留');
    return;
   }
   if(page==='planning'&&config.planning)planning.navigate(config.planning);
  });
  for(const page of Object.keys(T.pages))$('tab-'+page).addEventListener('click',()=>window.favoritesUI.show(page));
  $('productivity-refresh').addEventListener('click',()=>{
   if(!canSwitch('__refresh'))return;
   window.workflowHub?.deactivate?.();
   run(load,'已重新整理。').then(()=>show(section));
  });
  const drop=window.studioFileDrop;
  const setFolder=id=>paths=>run(async()=>{
   const value=await api.folder(drop.single(paths));
   if(value){$(id).value=value;$(id).dispatchEvent(new Event('input',{bubbles:true}));}
  });
  for(const [zone,input] of [['repair-from','repair-from'],['repair-to','repair-to'],['repair-folder','repair-to'],['repair-folder-from','repair-from'],['rule-folder','rule-folder'],['rule-pick-folder','rule-folder']])drop?.bind(zone,setFolder(input));
  for(const zone of ['rule-source-drop','productivity-rules'])drop?.bind(zone,paths=>run(()=>addRuleSources(paths)),()=>!busy);
  for(const id of ['productivity-preview','notes-menu-preview'])drop?.bind(id,paths=>choosePreview(drop.single(paths)));
  drop?.bind('backup-import',paths=>previewBackup(undefined,drop.single(paths)));
  for(const [side,picker] of [['from','repair-folder-from'],['to','repair-folder']]){
   const id='repair-'+side;
   $(id).addEventListener('input',resetRepair);
   $(picker).addEventListener('click',()=>run(async()=>setRepairPath(id,await api.folder())));
   $('repair-find-'+side).addEventListener('click',()=>openRepairLocations(id));
   $('repair-paste-'+side).addEventListener('click',()=>run(async()=>{
    const value=(await window.workflowAPI.clipboard()).trim().replace(/^"(.*)"$/,'$1');
    if(!value||value.length>4096||/[\r\n]/.test(value))throw Error('請在剪貼簿保留一條完整路徑。');
    setRepairPath(id,value);
   }));
  }
  $('repair-location-close').addEventListener('click',()=>$('repair-location-dialog').close());
  $('repair-location-dialog').addEventListener('close',()=>{repairLocationRequest++;clearTimeout(repairFilterTimer);});
  $('repair-location-query').addEventListener('input',queueRepairSearch);
  for(const key of ['type','source'])$('repair-location-'+key).addEventListener('change',queueRepairSearch);
  $('repair-location-clear').addEventListener('click',()=>{clearRepairFilters();queueRepairSearch();$('repair-location-query').focus();});
  $('repair-location-search').addEventListener('submit',event=>{event.preventDefault();clearTimeout(repairFilterTimer);void searchRepairLocations();});
  $('repair-swap').addEventListener('click',()=>{
   const from=$('repair-from'),to=$('repair-to');[from.value,to.value]=[to.value,from.value];resetRepair();
  });
  $('repair-clear').addEventListener('click',()=>{
   $('repair-from').value='';$('repair-to').value='';resetRepair();$('repair-from').focus();
  });
  $('repair-form').addEventListener('submit',event=>{
   event.preventDefault();
   run(async()=>{resetRepair();repair=await api.repairPreview($('repair-from').value,$('repair-to').value);renderRepair();},'請核對新舊位置後勾選修復項目。');
  });
  for(const [id,selected] of [['repair-select',true],['repair-deselect',false]])$(id).addEventListener('click',()=>{
   for(const check of $('repair-list').querySelectorAll('input'))check.checked=selected&&!check.disabled;
   updateActions();
  });
  $('repair-list').addEventListener('change',updateActions);
  $('repair-apply').addEventListener('click',()=>run(async()=>{
   if(!repair)return {canceled:true};
   const result=await api.repairApply(repair.token,repairKeys(),configuration());
   if(!result.canceled){resetRepair();await load();}return result;
  },result=>result.canceled?'已取消':'已修復 '+result.updated+' 項；修復前備份已保留。'));
  const deleteBackups=names=>run(async()=>{
   const result=await api.backupDelete(names);
   if(!result.canceled)await load();
   return result;
  },result=>result.canceled?'已取消':'已刪除 '+result.count+' 份備份'+(result.failures.length?'；'+result.failures.join('；'):''));
  backupView=window.settingsBackups?.mount({selection:backupSelection,run,preview:previewBackup,deleteBackups,api,isBusy:()=>busy||callbacks.isBusy()});
  $('backup-open-folder').addEventListener('click',()=>run(()=>api.backupOpenFolder(),'已開啟備份資料夾。'));
  $('backup-select-all').addEventListener('change',()=>{if(backupView)return backupView.toggleAll();backupSelection.clear();if($('backup-select-all').checked)for(const item of state.backups)backupSelection.add(item.name);renderBackups();});
  $('backup-export-selected').addEventListener('click',()=>run(()=>api.backupExportMany([...backupSelection]),result=>result.canceled?'已取消':'已匯出 '+result.count+' 份備份'+(result.failures.length?'；'+result.failures.join('；'):'')));
  $('backup-delete-selected').addEventListener('click',()=>deleteBackups([...backupSelection]));
  $('backup-trial-preview').addEventListener('click',()=>run(()=>api.backupTrial(undefined,restore?.token),value=>{backupView?.trialResult(value.message);return value.message;}));$('backup-create').addEventListener('click',()=>run(async()=>{const result=await api.backupCreate(configuration(),{includeHistory:$('backup-include-history').checked,includeDocuments:$('backup-include-files').checked});await load();return result;},r=>!Number.isInteger(r?.packed)?'備份已建立。':'備份已建立，封裝 '+r.packed+' 個檔案，略過 '+r.omitted+' 項。'+(r.omitted?'請核對略過項目並保留原檔。':'')));$('backup-import').addEventListener('click',()=>previewBackup());$('backup-cancel').addEventListener('click',()=>{restore=null;$('backup-preview').hidden=true;backupView?.closePreview();updateActions();});$('backup-restore').addEventListener('click',()=>run(async()=>{const result=await api.backupRestore(restore.token,configuration());if(!result.canceled)await applyRestored(result.ui);return result;},result=>result.canceled?'已取消':'還原完成，正在重新載入。'));
  conditionEditor=window.organizeConditionEditor.mount($('rule-advanced-conditions'),{change:markRuleEdited});
  $('rule-use-basic').addEventListener('click',()=>{
   if(!window.confirm('改回基本條件？儲存後會改用副檔名、檔名和日期欄位。'))return;
   advancedMode=false;markRuleEdited();updateRuleEditor();$('rule-extensions').focus();
  });
  $('rule-open-conditions').addEventListener('click',()=>{enableAdvanced();conditionEditor.focus();});
  for(const control of $('rule-form').querySelectorAll('[data-organize-preset]')){
   control.addEventListener('click',()=>{enableAdvanced();conditionEditor.preset(control.getAttribute('data-organize-preset'));});
  }
  $('rule-form').addEventListener('submit',event=>{
   event.preventDefault();
   run(async()=>{
    const input={};
    for(const key of ['id','name','extensions','contains','after','before','prefix','folder'])input[key]=$(key==='prefix'?'organize-prefix':'rule-'+key).value;
    input.tags=$('rule-tags').value.split(/[,，]/).map(value=>value.trim()).filter(Boolean);
    if(advancedMode)input.conditions=conditionEditor.value();
    const data=await api.save('rules',input),rule=data.rules.find(item=>item.id===input.id)||data.rules.at(-1);
    $('rule-form').dataset.dirty='false';selectedTools.rules=rule.id;
    resetRulePreview();await load();editRule(rule);
    return true;
   },'規則已儲存。').then(saved=>{if(saved&&organizeSources.size)return previewRules()});
  });
  $('rule-duplicate').addEventListener('click',()=>{
   if(!$('rule-id').value)return;
   const name=$('rule-name'),suffix='（副本）';
   name.value=name.value.slice(0,name.maxLength-suffix.length)+suffix;
   $('rule-id').value='';selectedTools.rules=null;
   markRuleEdited();renderRules();name.focus();
  });
  $('rule-delete').addEventListener('click',()=>{
   if(!$('rule-id').value||!window.confirm('刪除這項整理規則？'))return;
   run(async()=>{await api.remove('rules',$('rule-id').value);clearRule();resetRulePreview();await load();},'規則已刪除。');
  });
  $('rule-pick-folder').addEventListener('click',()=>run(async()=>{
   const value=await api.folder();if(value){$('rule-folder').value=value;markRuleEdited();}
  }));
  for(const kind of ['files','folders'])$('rule-add-'+kind).addEventListener('click',()=>run(async()=>addRuleSources(await api.rulesChoose(kind))));
  $('rule-clear-sources').addEventListener('click',()=>{if(!busy){organizeSources.clear();resetRulePreview();}});
  $('rule-preview').addEventListener('click',previewRules);
  $('rule-result-query').addEventListener('input',filterRuleRows);
  $('rule-result-filter').addEventListener('change',filterRuleRows);
  $('rule-select-all').addEventListener('change',()=>{
   const checked=$('rule-select-all').checked;
   for(const row of shownRuleRows)if(row.matched){
    if(checked)ruleSelection.add(row.source);else ruleSelection.delete(row.source);
   }
   if($('rule-result-filter').value==='selected')filterRuleRows();else renderSuggestions();
  });
  $('rule-select-filtered').addEventListener('click',()=>{
   ruleSelection.clear();
   for(const row of ruleRows)if(row.matched)ruleSelection.add(row.source);
   renderSuggestions();
  });
  $('rule-clear-selection').addEventListener('click',()=>{ruleSelection.clear();if($('rule-result-filter').value==='selected')filterRuleRows();else renderSuggestions();});
  for(const [id,change] of [['prev',-1],['next',1]]){
   $('rule-result-'+id).addEventListener('click',()=>{previewPage+=change;renderSuggestions();});
   $('rule-source-'+id).addEventListener('click',()=>{sourcePage+=change;renderRuleSources();});
   $('rule-search-'+id).addEventListener('click',()=>searchRuleFiles(searchPage+change));
  }
  $('rule-search-form').addEventListener('submit',event=>{event.preventDefault();void searchRuleFiles(0);});
  function clearRuleSearch(){
   ruleSearch=null;searchPage=0;searchSelection.clear();$('rule-search-status').textContent='';renderRuleSearch();
  }
  $('rule-search-query').addEventListener('input',clearRuleSearch);
  for(const button of $('rule-search-form').querySelectorAll('[data-rule-search-preset]')){
   button.addEventListener('click',()=>{
    const [, ,text,type]=window.everythingWorkbench.PRESETS.find(item=>item[0]===button.dataset.ruleSearchPreset);
    $('rule-search-query').value=window.everythingQuery.searchExpression({text,type,mode:'syntax'});
    clearRuleSearch();$('rule-search-query').focus();
   });
  }
  $('rule-search-all').addEventListener('change',()=>{
   searchSelection.clear();
   if($('rule-search-all').checked)for(const row of ruleSearch?.rows??[])if(!organizeSources.has(row.path))searchSelection.add(row.path);
   renderRuleSearch();
  });
  $('rule-search-add').addEventListener('click',()=>run(()=>{
   const count=addRuleSources([...searchSelection],true);
   searchSelection.clear();
   return count;
  },count=>'已從 Everything 加入 '+count+' 個檔案。').then(renderRuleSearch));
  $('rule-search-settings').addEventListener('click',()=>{$('ft-sources').close();window.settingsUI.openCategory('system')});
  for(const action of ['tag','rename','move'])$('rule-'+action).addEventListener('click',()=>ruleAction(action));
  renderRuleSources();
  $('snippet-field-picker').addEventListener('toggle',()=>{if($('snippet-field-picker').open)void loadSnippetVariables();});
  $('snippet-variable-table').addEventListener('change',updateSnippetVariables);
  $('snippet-variable-field').addEventListener('change',showSnippetVariable);
  $('snippet-insert-variable').addEventListener('click',insertSnippetVariable);
  $('snippet-form').addEventListener('input',event=>{
   if(event.target.closest('#snippet-field-picker'))return;
   $('snippet-form').dataset.dirty='true';updateSnippetPreview();
  });
  $('snippet-shortcut').addEventListener('keydown',()=>{
   if($('snippet-shortcut-label').textContent!==$('snippet-shortcut').value)$('snippet-form').dataset.dirty='true';
   updateSnippetPreview();
  });
  $('snippet-form').addEventListener('submit',event=>{
   event.preventDefault();
   void run(async()=>{
    const result=await api.save('snippets',{
     id:$('snippet-id').value,name:$('snippet-name').value,category:$('snippet-category').value,
     body:$('snippet-body').value,shortcut:window.shortcutControls.get($('snippet-shortcut'))
    });
    setSnippet(result.snippets.at(-1));
    await load();
   },'文字片段已儲存。');
  });
  $('snippet-new').addEventListener('click',()=>newSnippet($('snippet-filter-category').value.slice('category:'.length)));
  $('snippet-delete-current').addEventListener('click',()=>deleteSnippet(selectedTools.snippets));
  $('snippet-copy').addEventListener('click',()=>copySnippet(selectedTools.snippets));
  $('snippet-copy-launch').addEventListener('click',()=>copySnippetLaunch(selectedTools.snippets));
  $('snippet-category-form').addEventListener('submit',saveSnippetCategory);
  $('snippet-category-cancel').addEventListener('click',()=>$('snippet-category-dialog').close());
  $('snippet-category-dialog').addEventListener('cancel',event=>{if(busy)event.preventDefault();});
  $('snippet-category-dialog').addEventListener('close',()=>{editingSnippetCategory=null;});
  $('snippet-select-results').addEventListener('click',()=>selectSnippets(snippetResults()));
  $('snippet-clear-selection').addEventListener('click',()=>{snippetSelection.clear();renderSnippets();});
  $('snippet-apply-category').addEventListener('click',()=>void snippetBulk('category'));
  $('snippet-delete-selected').addEventListener('click',()=>void snippetBulk('delete'));
  const filtersChanged=()=>{foldedFilteredGroups.clear();renderSnippets();$('snippet-list').scrollTop=0;};
  $('snippet-query').addEventListener('input',filtersChanged);
  $('snippet-filter-category').addEventListener('change',filtersChanged);
  $('snippet-sort').addEventListener('change',event=>{
   window.settingsUI.update({snippetSort:event.target.value});
   renderSnippets();
  });
  $('snippet-clear-filters').addEventListener('click',()=>{
   clearSnippetFilters();renderSnippets();$('snippet-list').scrollTop=0;$('snippet-query').focus();
  });
  $('snippet-expand-all').addEventListener('click',()=>setSnippetGroupsExpanded(true));
  $('snippet-collapse-all').addEventListener('click',()=>setSnippetGroupsExpanded(false));
  $('snippet-customer').addEventListener('input',updateSnippetPreview);
  setSnippet();updateSnippetActions();
  planning=window.planningView.init({openRecord,moveCard,refresh:()=>run(load,'已重新整理。'),isBusy:()=>busy||callbacks.isBusy()});
  $('document-preview-ocr').addEventListener('click',()=>{
   $('document-preview-dialog').close();
   openSection('ocr');
  });
  for(const id of ['productivity-preview','notes-menu-preview'])$(id).addEventListener('click',()=>choosePreview());$('document-preview-close').addEventListener('click',()=>$('document-preview-dialog').close());$('document-preview-dialog').addEventListener('close',()=>$('document-preview-content').replaceChildren());
  let logSettings;
  window.desktopAPI.get().then(prefs=>{logSettings??=JSON.stringify(prefs.logView)}).catch(()=>{});
  const backupTick=async()=>{if(busy||callbacks.isBusy()||!api.backupTick)return;try{const value=await api.backupTick(configuration());if(value.created){dirty=true;if(backupVisible())await run(load,'已完成定時備份。');}}catch(error){status('定時備份未完成：'+String(error.message||error),true,'backup-status');}};
  setInterval(()=>void backupTick(),60000);void backupTick();
  window.desktopAPI.onChanged(({settings})=>{
   if(!settings)return;
   applyToolSplitWidths(settings);if(state){state.preferences=settings;planning?.update(state);}
   const next=JSON.stringify(settings.logView);
   if(next!==logSettings)logView?.preferencesChanged(settings.logView);
   logSettings=next;
  });
  const changed=()=>{
   dirty=true;
   if(!$('logs-page')?.classList.contains('hidden'))logView?.refresh();
   if(!busy&&(!$('planning-page').classList.contains('hidden')))void run(load);
  };window.favoritesAPI.onChanged(changed);window.workspaceAPI.onChanged(changed);window.remindersAPI.onChanged(changed);api.restoredUI().then(value=>{if(value)return applyRestored(value);}).catch(error=>{status('資料已還原，但介面設定待套用：'+error.message,true);});
  api.onShortcutSources?.(()=>{
   dirty=true;
   if(snippetsOpen()){
    snippetRefreshPending=true;
    void run(load);
   }
  });
  api.onSnippetUsed?.(({id,usage})=>{
   if(!state)return;
   (state.data.snippetUsage??={})[id]=usage;
   if(!snippetsOpen())return;
   if(busy)snippetUsageChanged=true;
   else renderSnippets();
  });
  const install=$('snippet-browser-setup');
  install?.addEventListener('click',()=>void run(()=>api.setupBrowserSnippets(),()=> '擴充功能資料夾已開啟，請在瀏覽器載入。'));
 }
 const fileActions=Object.freeze({
  order:key=>{ruleAscending=ruleOrder===key?!ruleAscending:true;ruleOrder=key;filterRuleRows()},
  cancelRepair:()=>{if(!busy)resetRepair()},
  resetRule:()=>{
   if(busy)return;
   const rule=state?.data.rules.find(item=>item.id===selectedTools.rules);
   $('rule-form').dataset.dirty='false';
   if(rule)editRule(rule);else clearRule();
   resetRulePreview();renderRules()
  }
 });
 window.productivityUI=Object.freeze({fileActions,openLogSettings:()=>logView?.settings(),refreshSnippets:load,invalidate:()=>{dirty=true;},init,openFileRules,leaveRules,isBusy:()=>busy,isWorking:()=>busy||window.workflowHub?.canLeave?.()===false,openLogs,snippetPicker,openSnippet,openSection,ruleSources,currentSection:()=>section,workflowReady:()=>{if(!$('productivity-page').classList.contains('hidden'))show(section);},canLeave:view=>{
  if(busy||window.workflowHub?.canLeave?.()===false)return false;
  return !view||!Object.hasOwn(T.pages,view)||T.parent(section)===view||canSwitch(view);
 },activate,activateBackup,previewPath:choosePreview,previewLink:async(recordId,index)=>showPreview(await run(()=>api.previewLink(recordId,index)))});
})();
