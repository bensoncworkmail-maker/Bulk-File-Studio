'use strict';
(() => {
 const $=id=>document.getElementById(id),api=window.productivityAPI,M=window.studioProductivity,T=window.toolboxModel;
 const node=(tag,text,cls)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el;};
 const button=(label,task,cls='btn btn-ghost')=>{const el=node('button',label,cls);el.type='button';el.addEventListener('click',()=>{if(!busy)task();});return el;};
 let callbacks,busy=false,dirty=true,loaded=false,section=null,state=null,repair=null,restore=null,suggestions=null,workFavorites=new Set(),workRecords=new Set(),editingWorkset=true,refreshRequest=0,planning,pendingSource,pendingWorkset;
 let snippetRefreshPending=false,snippetUsageChanged=false,editingSnippetCategory=null;
 const RULE_PAGE_SIZE=50,organizeSources=new Map(),ruleSelection=new Set();
 let sourcePage=0,previewPage=0,ruleRows=[],shownRuleRows=[],ruleMatches=0,ruleErrors=0;
 let ruleSearch,searchPage=0;
 const searchSelection=new Set();
 const selectedTools={rules:null,worksets:null,snippets:null},snippetSelection=new Set(),backupSelection=new Set();const splitControls=[];let advancedMode=false,conditionEditor;
 const snippetGroups=new Map(),foldedSnippetGroups=new Set(),foldedFilteredGroups=new Set();
 const snippetList=window.studioSnippetList,frequentGroup=snippetList.FREQUENT;
 const snippetsOpen=()=>!$('snippets-page').classList.contains('hidden');
 const worksetsOpen=()=>!$('worksets-page').classList.contains('hidden');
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
 async function run(task,message){
  if(busy||callbacks.isBusy())return;
  const onPlanning=!$('planning-page').classList.contains('hidden');
  const target=worksetsOpen()?'workset-status':snippetsOpen()?'snippets-status':onPlanning?'planning-status':'productivity-status';
  busy=true;status('處理中…',false,target);
  const controls=$(worksetsOpen()?'worksets-page':snippetsOpen()?'snippets-page':'productivity-page');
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
  if(firstLoad&&state.data.rules.length){
   const first=state.data.rules[0];selectedTools.rules=first.id;editRule(first);$('rule-editor').open=false;
  }
  render();
 }
 function canSwitch(value){
  if(busy||window.workflowHub?.canLeave?.()===false)return false;
  return value===section||section!=='rules'||discard('rules');
 }
 function show(value,source){
  const route=T.get(value);
  if(!route)return false;
  section=value;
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
 function openSection(tool,{source}={}){
  if(tool==='worksets')return openWorksets();
  if(!T.get(tool))return false;
  const page=T.parent(tool);
  if(!$('productivity-page').classList.contains('hidden')&&T.parent(section)===page){
   return canSwitch(tool)&&show(tool,source);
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
  if(view==='rules'&&window.everythingAPI)void refreshRuleSearchStatus();
 }
 function openWorksets(id){
  if(busy||callbacks.isBusy())return false;
  if(worksetsOpen()){void activateWorksets(id);return true;}
  pendingWorkset=id;
  const opened=window.favoritesUI.show('worksets');
  if(!opened)pendingWorkset=undefined;
  return opened;
 }
 async function activateWorksets(id=pendingWorkset){
  pendingWorkset=undefined;
  window.workflowHub?.deactivate?.();
  if(!loaded||dirty)await run(load);
  if(!state||!worksetsOpen())return;
  const rows=state.data.worksets,value=id?rows.find(item=>item.id===id):
   (!selectedTools.worksets&&$('workset-form').dataset.dirty!=='true'?rows[0]:null);
  if(value)selectWorkset(value);
  else if(id)status('工作集已移除。',true,'workset-status');
  else{renderWorksets();renderWorkChoices();}
 }

 function options(id,items,empty='請選擇'){const select=$(id),old=select.value;select.replaceChildren();if(empty!==null){const option=node('option',empty);option.value='';select.append(option);}for(const item of items){const option=node('option',item.label);option.value=item.id;select.append(option);}if(items.some(item=>item.id===old))select.value=old;}
 function empty(root,text){if(!root.children.length)root.append(node('p',text,'productivity-empty'));}
 function render(){renderBackups();renderRules();updateSnippetCategories(state.data.snippets);renderSnippets();if(worksetsOpen()){renderWorksets();renderWorkChoices();}planning.update(state);updateActions();}
 function renderRepair(){const root=$('repair-list');root.replaceChildren();for(const row of repair?.rows||[]){const label=node('label',undefined,'productivity-check'),check=node('input');check.type='checkbox';check.dataset.key=row.key;check.disabled=!row.ready;check.checked=row.ready;const content=node('span',({favorite:'收藏／標籤位置',link:'紀錄檔案連結',field:'紀錄路徑欄位'}[row.scope]||'位置')+' · '+row.label);content.append(node('small',row.source+'\n→ '+row.destination+(row.error?'\n無法修復：'+row.error:'')));label.append(check,content);root.append(label);}empty(root,'沒有符合舊根路徑的連結。');const rows=repair?.rows||[];$('repair-summary').textContent=repair?'符合 '+rows.length+' 項，可修復 '+rows.filter(row=>row.ready).length+' 項；請核對新舊路徑。':'';updateActions();}
 function repairKeys(){return [...$('repair-list').querySelectorAll('input:checked')].map(el=>el.dataset.key);}
 function updateBackupSelection(){const valid=new Set(state?.backups.map(item=>item.name)||[]);for(const name of backupSelection)if(!valid.has(name))backupSelection.delete(name);$('backup-selection-count').textContent='已選 '+backupSelection.size+' 份';$('backup-export-selected').disabled=busy||!backupSelection.size;$('backup-delete-selected').disabled=busy||!backupSelection.size;const all=$('backup-select-all');all.checked=Boolean(valid.size)&&backupSelection.size===valid.size;all.indeterminate=backupSelection.size>0&&backupSelection.size<valid.size;}
 function renderBackups(){const root=$('backup-list');root.replaceChildren();$('backup-location').textContent='備份位置：'+(state.backupFolder||'資料目錄下的 profile-backups')+(state.backupScheduleLast?' · 最近排程備份 '+new Date(state.backupScheduleLast).toLocaleString():'');for(const backup of state.backups){const row=node('article',undefined,'backup-row'),check=node('input');check.type='checkbox';check.checked=backupSelection.has(backup.name);check.setAttribute('aria-label','選取備份 '+backup.name);check.addEventListener('change',()=>{check.checked?backupSelection.add(backup.name):backupSelection.delete(backup.name);updateBackupSelection();});const text=node('div');text.append(node('strong',backup.name),node('small',(backup.size/1024).toFixed(1)+' KB'));const actions=node('div',undefined,'productivity-actions');actions.append(button('試還原',()=>run(()=>api.backupTrial(backup.name),value=>value.message)),button('預覽還原',()=>previewBackup(backup.name)),button('匯出',()=>run(()=>api.backupExport(backup.name),result=>result?.canceled?'已取消':'備份已匯出')));row.append(check,text,actions);root.append(row);}empty(root,'尚未建立完整備份。');updateBackupSelection();}
 async function previewBackup(name,filepath){await run(async()=>{restore=null;$('backup-preview').hidden=true;const value=await api.backupPreview(name,filepath);if(value.canceled)return;restore=value;$('backup-summary').textContent=value.label+' ／ '+new Date(value.createdAt).toLocaleString()+'\n'+value.warning+(value.coverage?.omitted?.length?'\n未封裝共 '+value.coverage.omittedCount+' 項（最多列出 200 項）：'+value.coverage.omitted.map(item=>item.path+'：'+item.reason).join('\n'):'');const root=$('backup-counts');root.replaceChildren();const labels={drafts:'草稿',history:'紀錄歷史',assets:'封裝附件',records:'工作區紀錄',favorites:'收藏',reminders:'提醒',views:'儲存檢視',rules:'整理規則',worksets:'工作集',snippets:'文字片段'};for(const [key,counts] of Object.entries(value.counts))root.append(node('p',labels[key]+'：'+counts[0]+' → '+counts[1]));$('backup-preview').hidden=false;},'請核對還原前後數量。');}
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
   item.setAttribute('aria-current',String(selectedTools.rules===rule.id));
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
 function resetRulePreview(){setRulePreview(null);renderRuleSources();}
 function addRuleSources(paths,fileOnly=false){
  const additions=[...new Set(paths)].filter(path=>!organizeSources.has(path));
  const limit=state?.ruleLimit??5000;
  if(organizeSources.size+additions.length>limit)throw Error('來源超過 '+limit.toLocaleString('en-US')+' 個位置，請先移除部分來源。');
  if(!additions.length)return 0;
  for(const path of additions)organizeSources.set(path,fileOnly);
  resetRulePreview();
  return additions.length;
 }
 function setRulePreview(result){
  suggestions=result;previewPage=0;ruleSelection.clear();
  $('rule-result-query').value='';$('rule-result-filter').value='all';
  const rows=result?.rows??[];
  ruleMatches=0;ruleErrors=0;
  for(const row of rows){
   if(row.matched){ruleSelection.add(row.source);ruleMatches++;}
   if(row.error)ruleErrors++;
  }
  filterRuleRows();
 }
 function filterRuleRows(){
  const query=$('rule-result-query').value.trim().toLocaleLowerCase(),filter=$('rule-result-filter').value;
  ruleRows=(suggestions?.rows??[]).filter(row=>{
   const status=row.error?'error':row.matched?'matched':'unmatched';
   return (filter==='all'||status===filter)&&[row.name,row.source,row.destination].some(value=>value?.toLocaleLowerCase().includes(query));
  });
  previewPage=0;renderSuggestions();
 }
 function renderSuggestions(){
  const pages=Math.max(1,Math.ceil(ruleRows.length/RULE_PAGE_SIZE)),start=previewPage*RULE_PAGE_SIZE;
  shownRuleRows=ruleRows.slice(start,start+RULE_PAGE_SIZE);
  const root=$('rule-results');root.replaceChildren();
  $('rule-result-table').hidden=!shownRuleRows.length;
  $('rule-result-controls').hidden=$('rule-result-actions').hidden=!suggestions;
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
    updateActions();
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
   tr.append(control,source,result);root.append(tr);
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
   '共 '+suggestions.rows.length+' 個檔案 · '+ruleMatches+' 筆符合 · '+ruleErrors+' 筆無法處理 · 已選 '+selected+
   (ruleRows.length<suggestions.rows.length?' · 目前篩選 '+ruleRows.length+' 筆':'')+(outside?'（含篩選外 '+outside+' 筆）':''):
   '選取規則並加入來源後即可預覽。';
  $('rule-select-filtered').disabled=busy||!ruleRows.some(row=>row.matched);
  $('rule-clear-selection').disabled=busy||!selected;
  $('rule-result-prev').disabled=busy||previewPage===0;
  $('rule-result-next').disabled=busy||(previewPage+1)*RULE_PAGE_SIZE>=ruleRows.length;
  $('rule-tag').disabled=busy||!selected||!suggestions?.rule?.tags?.length;
  $('rule-rename').disabled=busy||!selected||!suggestions?.rule?.prefix;
  $('rule-move').disabled=busy||!selected;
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
 async function ruleAction(action){const paths=[...ruleSelection];if(!suggestions||!paths.length)return;const result=await run(()=>api.rulesAction(suggestions.token,paths,action),action==='tag'?value=>'已新增收藏 '+value.added+' 項、更新現有收藏 '+value.existing+' 項'+(value.issues.length?'；未完成：'+value.issues.join('；'):''):undefined);if(!result)return;if(action==='tag'){setRulePreview(null);await run(load);}else if(action==='rename'){if(!result.prefix){status('此規則沒有設定檔名前綴。',true);return;}try{await callbacks.rename(result.paths,result.prefix);}catch(error){callbacks.showFailure('無法開啟改名工具',error);}}else{try{await window.movingUI.start(result.paths,{sourceLabel:'整理規則建議',targetFolder:result.folder});status('請在搬移視窗選擇或核對目標：'+(result.folder||'尚未設定'));}catch(error){callbacks.showFailure('無法開啟搬移工具',error);}}}
 function worksetPaths(){
  return [...new Set($('workset-paths').value.split(/\r?\n/).map(path=>path.trim()).filter(Boolean))];
 }
 function updateWorkCounts(){
  $('workset-favorites-count').textContent=workFavorites.size+' 項已選';
  $('workset-records-count').textContent=workRecords.size+' 項已選';
  $('workset-count').textContent=(workFavorites.size+worksetPaths().length)+'／20 個位置 · '+workRecords.size+'／100 筆紀錄';
 }
 function addWorksetPaths(paths){
  if(!paths.length)return;
  $('workset-paths').value=[...new Set([...worksetPaths(),...paths])].join('\n');
  $('workset-paths').dispatchEvent(new Event('input',{bubbles:true}));
 }
 function clearWorkset(){
  selectedTools.worksets=null;editingWorkset=true;workFavorites.clear();workRecords.clear();
  for(const id of ['id','name','paths','query'])$('workset-'+id).value='';
  $('workset-selected-only').checked=false;
  $('workset-form').dataset.dirty='false';renderWorkChoices();
 }
 function renderWorkChoices(){
  if(!state)return;
  const query=$('workset-query').value.trim().toLocaleLowerCase();
  const sheets=new Map(state.workspace.document.sheets.map(sheet=>[sheet.id,sheet.name]));
  const choices=[
   ['workset-favorites',state.favorites.map(value=>({id:value.id,label:value.label||value.path,detail:value.path})),workFavorites],
   ['workset-records',liveRecords().map(value=>({id:value.id,label:value.title,detail:sheets.get(value.sheetId)})),workRecords]
  ];
  for(const [id,items,selected] of choices){
   const ids=new Set(items.map(item=>item.id));
   for(const key of selected)if(!ids.has(key))items.push({id:key,label:'資源已移除',detail:'取消勾選以移除連結'});
   const root=$(id),selectedOnly=$('workset-selected-only').checked;
   const filtered=items.filter(value=>(!selectedOnly||selected.has(value.id))&&(value.label+' '+value.detail).toLocaleLowerCase().includes(query));
   root.replaceChildren();
   for(const item of filtered.slice(0,100)){
    const label=node('label'),check=node('input');check.type='checkbox';check.checked=selected.has(item.id);
    check.addEventListener('change',()=>{
     if(check.checked)selected.add(item.id);else selected.delete(item.id);
     $('workset-form').dataset.dirty='true';
     if(selectedOnly&&!check.checked)renderWorkChoices();else updateWorkCounts();
    });
    label.append(check,node('span',item.label),node('small',item.detail));root.append(label);
   }
   if(filtered.length>100)root.append(node('p','顯示前 100 項，請搜尋縮小範圍。','notes-hint'));
   empty(root,'沒有符合條件的項目。');
  }
  updateWorkCounts();
 }
 function openRecord(id){
  if(busy)return;
  window.notesUI.openSearchTarget('record',id).catch(error=>callbacks.showFailure('無法開啟紀錄',error));
 }
 function selectWorkset(value){
  if(!discard('worksets'))return;
  selectedTools.worksets=value.id;editingWorkset=false;
  workFavorites=new Set(value.favoriteIds);workRecords=new Set(value.recordIds);
  $('workset-id').value=value.id;$('workset-name').value=value.name;
  $('workset-paths').value=(value.paths||[]).join('\n');$('workset-query').value='';
  $('workset-selected-only').checked=false;
  renderWorkChoices();renderWorksets();
 }
 const worksetPathName=path=>path.split(/[\\/]/).filter(Boolean).at(-1)||path;
 function worksetPinButton(value,pinned,compact=false){
  const control=button(compact?'釘選':pinned?'取消釘選便條':'釘選桌面便條',()=>void run(async()=>{
   const result=await window.stickersAPI.pin('worksets',{kind:'workset',id:value.id,pinned:!pinned});
   state.worksetPins=result.worksetPins;
   renderWorksets();
  },pinned?'已取消釘選便條。':'已釘選桌面便條。'),'btn btn-ghost workset-pin');
  if(compact)control.textContent=pinned?'已釘選':'釘選';
  control.title=(pinned?'取消釘選「':'釘選「')+value.name+'」的桌面便條';
  control.setAttribute('aria-label',control.title);
  control.setAttribute('aria-pressed',String(pinned));
  return control;
 }
 function renderWorksets(){
  const root=$('workset-list'),saved=state.data.worksets,favorites=new Map(state.favorites.map(item=>[item.id,item]));
  const records=new Map(liveRecords().map(item=>[item.id,item]));
  const pins=new Set(state.worksetPins||[]),pinEnabled=window.stickersAPI&&state.preferences?.desktopStickers?.sources?.worksets!==false;
  const canPin=id=>window.stickersAPI&&(pinEnabled||pins.has(id));
  root.replaceChildren();
  if(selectedTools.worksets&&!saved.some(item=>item.id===selectedTools.worksets)&&$('workset-form').dataset.dirty!=='true')clearWorkset();
  const query=$('worksets-master-query').value.trim().toLocaleLowerCase();
  const matching=query?saved.filter(value=>[value.name,...(value.paths||[]),...value.favoriteIds.flatMap(id=>{
   const item=favorites.get(id);return item?[item.label,item.path]:[];
  }),...value.recordIds.map(id=>records.get(id)?.title||'')].some(text=>String(text||'').toLocaleLowerCase().includes(query))):saved;
  $('workset-list-status').textContent='顯示 '+matching.length+'／'+saved.length+' 個工作集';
  for(const value of matching){
   const row=node('div',undefined,'workset-list-row');
   const item=button(value.name,()=>selectWorkset(value),'tool-master-item');
   item.setAttribute('aria-current',String(selectedTools.worksets===value.id));
   item.append(node('small',value.favoriteIds.length+(value.paths?.length||0)+' 個位置 · '+value.recordIds.length+' 筆紀錄'));
   row.append(item);
   if(canPin(value.id))row.append(worksetPinButton(value,pins.has(value.id),true));
   root.append(row);
  }
  empty(root,query?'沒有符合條件的工作集。':'新增工作集，集中開啟同一項工作的資料。');
  const detail=$('workset-detail'),value=saved.find(item=>item.id===selectedTools.worksets);
  $('workset-form').hidden=!editingWorkset;
  $('workset-editor-title').textContent=selectedTools.worksets?'編輯工作集':'新增工作集';
  $('workset-cancel').hidden=!saved.length;
  detail.replaceChildren();detail.hidden=editingWorkset||!value;
  if(!value||editingWorkset)return;
  const heading=node('header',undefined,'workset-detail-heading'),actions=node('div',undefined,'productivity-actions');
  actions.append(button('開啟工作集',async()=>{
   const result=await run(()=>api.worksetOpen(value.id),result=>result.canceled?'已取消':'已開啟 '+result.opened+' 個位置'+(result.failures.length?'；'+result.failures.join('；'):''));
   if(result?.recordId)openRecord(result.recordId);
  },'btn btn-primary'),button('編輯',()=>{editingWorkset=true;renderWorksets();$('workset-name').focus();}));
  if(canPin(value.id))actions.append(worksetPinButton(value,pins.has(value.id)));
  actions.append(button('刪除',()=>{
   const message='確定刪除「'+value.name+'」？'+(pins.has(value.id)?'對應的桌面便條也會移除。':'');
   if(!window.confirm(message))return;
   void run(async()=>{
    await api.remove('worksets',value.id);
    await load();
    if(state.data.worksets.length)selectWorkset(state.data.worksets[0]);
   },'工作集已刪除。');
  }));
  heading.append(node('h2',value.name),actions);
  detail.append(heading);
  const groups=[
   ['收藏位置',value.favoriteIds.map(id=>{
    const item=favorites.get(id);
    return item?{label:item.label||worksetPathName(item.path),detail:item.path,available:item.status==='ready',
     error:item.reason,open:()=>run(()=>window.favoritesAPI.open(id),'已開啟收藏位置。')}:{label:'收藏已移除'};
   })],
   ['直接路徑',(value.paths||[]).map((path,index)=>({label:worksetPathName(path),detail:path,available:true,
    open:()=>run(()=>api.worksetPath(value.id,index,path),'已開啟位置。')}))],
   ['工作區紀錄',value.recordIds.map(id=>{
    const record=records.get(id);
    return record?{label:record.title,detail:state.workspace.document.sheets.find(sheet=>sheet.id===record.sheetId)?.name,
     available:true,open:()=>openRecord(id)}:{label:'紀錄已移除'};
   })]
  ];
  for(const [name,resources] of groups){
   if(!resources.length)continue;
   const group=node('section',undefined,'workset-resource-group'),list=node('ul');
   group.append(node('h3',name+' · '+resources.length),list);
   for(const resource of resources){
    const row=node('li',undefined,'workset-resource-row'),description=node('div');
    description.append(node('strong',resource.label));
    if(resource.detail)description.append(node('small',resource.detail));
    if(resource.error)description.append(node('small',resource.error,'workset-resource-error'));
    row.append(description);
    if(resource.available){
     const open=button('開啟',resource.open);
     open.setAttribute('aria-label','開啟 '+resource.label);
     row.append(open);
    }
    list.append(row);
   }
   detail.append(group);
  }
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
 async function moveCard(id,fieldId,value){
  await run(async()=>{await api.boardMove(id,fieldId,value,state.workspace.revision);await load();},'狀態已更新。');
 }
 async function showPreview(value){if(!value||value.canceled)return;if(value.opened||value.type==='pdf'){status('已開啟 PDF 預覽視窗：'+value.name);return;}$('document-preview-title').textContent=value.name;$('document-preview-path').textContent=value.path;const root=$('document-preview-content');root.replaceChildren();if(value.type==='image'){const image=node('img');image.alt=value.name;image.addEventListener('error',()=>root.replaceChildren(node('p','此圖片無法解碼，請確認格式與檔案是否完整。')));image.src=value.data;root.append(image);}else root.append(node('pre',value.text));$('document-preview-dialog').showModal();}
 function updateActions(){
  const hasRepair=Boolean(repair?.rows.some(row=>row.ready));
  $('repair-select').disabled=busy||!hasRepair;$('repair-apply').disabled=busy||!hasRepair||!repairKeys().length;
  $('rule-clear-sources').disabled=busy||!organizeSources.size;
  $('rule-source-prev').disabled=busy||sourcePage===0;
  $('rule-source-next').disabled=busy||(sourcePage+1)*RULE_PAGE_SIZE>=organizeSources.size;
  $('rule-new').disabled=busy||!loaded;
  updateRuleResults();updateRuleEditor();updateRuleSearchActions();
  $('backup-restore').disabled=busy||!restore;
  if(state)updateBackupSelection();
  updateSnippetActions();
 }
 let logView,pendingLogs;
 function openLogs(reset=false){
  const config=pendingLogs||{kind:'logs'};
  pendingLogs=null;
  if(!reset&&logView&&config.sheetId===undefined){logView.refresh();return;}
  logView?.dispose();
  logView=window.toolViewsUI?.mount($('logs-page'),{
   data:filters=>api.viewData(config,filters),
   clearScope:config.sheetId?()=>openLogs(true):null,
   logDetail:id=>api.logDetail(config,id),
   action:(action,id)=>action==='reminder'?window.recordRemindersUI.open(id):window.notesUI.openSearchTarget('record',id)
  },config);
 }
 function snippetPicker(target,customer=()=>''){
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
  const copy=button('開啟浮動片段',()=>window.desktopAPI.openFloatingTool('snippets').catch(error=>feedback.textContent=error.message));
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
 function previewRules(){return run(async()=>{
  if(!selectedTools.rules||!organizeSources.size||$('rule-form').dataset.dirty==='true')return;
  setRulePreview(null);
  const {paths,indexed}=ruleSources();
  setRulePreview(await api.rulesPreview(selectedTools.rules,paths,indexed));
 }).then(()=>{
  if(suggestions)$('rule-preview-heading').focus();
 });}
 function discard(kind){
  const form=$({rules:'rule-form',worksets:'workset-form',snippets:'snippet-form'}[kind]);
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
 function ruleSources(){
  const paths=[...organizeSources.keys()];
  return {paths,indexed:paths.filter(path=>organizeSources.get(path))};
 }
 function markRuleEdited(){
  if($('rule-form').dataset.dirty==='true')return;
  $('rule-form').dataset.dirty='true';setRulePreview(null);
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
  attachSplit('worksets',$('worksets-split'));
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
  $('tab-logs')?.addEventListener('click',()=>window.favoritesUI.show('logs'));
  $('tab-worksets').addEventListener('click',()=>openWorksets());
  $('tab-snippets').addEventListener('click',()=>window.favoritesUI.show('snippets'));
  for(const [id,kind] of [['planning-overlay','planning'],['snippets-overlay','snippets']]){
   $(id)?.addEventListener('click',()=>window.desktopAPI.openFloatingTool(kind).catch(error=>callbacks.showFailure('無法開啟浮動工具',error)));
  }
  api.onToolOpen?.(config=>{
   const page=config.kind;
   if(config.kind==='logs')pendingLogs=config;
   if(!window.favoritesUI.show(page)){
    pendingLogs=null;
    callbacks.showFailure('請先完成目前操作','原有輸入已保留');
    return;
   }
  });
  for(const page of Object.keys(T.pages))$('tab-'+page).addEventListener('click',()=>window.favoritesUI.show(page));
  $('productivity-refresh').addEventListener('click',()=>{
   if(!canSwitch('__refresh'))return;
   window.workflowHub?.deactivate?.();
   run(load,'已重新整理。').then(()=>show(section));
  });
  const drop=window.studioFileDrop;
  const setFolder=id=>paths=>run(async()=>{
   $(id).value=await api.folder(drop.single(paths));
   $(id).dispatchEvent(new Event('input',{bubbles:true}));
  });
  for(const [zone,input] of [['repair-from','repair-from'],['repair-to','repair-to'],['repair-folder','repair-to'],['rule-folder','rule-folder'],['rule-pick-folder','rule-folder']])drop?.bind(zone,setFolder(input));
  drop?.bind('rule-source-drop',paths=>run(()=>addRuleSources(paths)),()=>!busy);drop?.bind('workset-paths',addWorksetPaths,()=>!busy&&worksetsOpen()&&editingWorkset);
  drop?.bind('productivity-preview',async paths=>showPreview(await run(()=>api.previewChoose(drop.single(paths)))));
  drop?.bind('backup-import',paths=>previewBackup(undefined,drop.single(paths)));
  $('repair-folder').addEventListener('click',()=>run(async()=>{const value=await api.folder();if(value)$('repair-to').value=value;}));$('repair-form').addEventListener('submit',event=>{event.preventDefault();run(async()=>{repair=null;$('repair-list').replaceChildren();repair=await api.repairPreview($('repair-from').value,$('repair-to').value);renderRepair();},value=>'請核對新舊位置後勾選修復項目。');});for(const id of ['repair-from','repair-to'])$(id).addEventListener('input',()=>{repair=null;$('repair-list').replaceChildren();$('repair-summary').textContent='';updateActions();});$('repair-select').addEventListener('click',()=>{for(const check of $('repair-list').querySelectorAll('input'))check.checked=!check.disabled;updateActions();});$('repair-list').addEventListener('change',updateActions);$('repair-apply').addEventListener('click',()=>run(async()=>{const result=await api.repairApply(repair.token,repairKeys(),configuration());if(!result.canceled){repair=null;$('repair-list').replaceChildren();await load();}return result;},result=>result.canceled?'已取消':'已修復 '+result.updated+' 項；修復前備份已保留。'));
  $('backup-open-folder').addEventListener('click',()=>run(()=>api.backupOpenFolder(),'已開啟備份資料夾。'));
  $('backup-select-all').addEventListener('change',()=>{backupSelection.clear();if($('backup-select-all').checked)for(const item of state.backups)backupSelection.add(item.name);renderBackups();});
  $('backup-export-selected').addEventListener('click',()=>run(()=>api.backupExportMany([...backupSelection]),result=>result.canceled?'已取消':'已匯出 '+result.count+' 份備份'+(result.failures.length?'；'+result.failures.join('；'):'')));
  $('backup-delete-selected').addEventListener('click',()=>run(async()=>{const result=await api.backupDelete([...backupSelection]);if(!result.canceled){backupSelection.clear();await load();}return result;},result=>result.canceled?'已取消':'已刪除 '+result.count+' 份備份'+(result.failures.length?'；'+result.failures.join('；'):'')));
  $('backup-trial-preview').addEventListener('click',()=>run(()=>api.backupTrial(undefined,restore?.token),value=>value.message));$('backup-create').addEventListener('click',()=>run(async()=>{const result=await api.backupCreate(configuration(),{includeHistory:$('backup-include-history').checked,includeDocuments:$('backup-include-files').checked});await load();return result;},'完整備份已建立。'));$('backup-import').addEventListener('click',()=>previewBackup());$('backup-cancel').addEventListener('click',()=>{restore=null;$('backup-preview').hidden=true;updateActions();});$('backup-restore').addEventListener('click',()=>run(async()=>{const result=await api.backupRestore(restore.token,configuration());if(!result.canceled)await applyRestored(result.ui);return result;},result=>result.canceled?'已取消':'還原完成，正在重新載入。'));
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
   },'規則已儲存。');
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
   renderSuggestions();
  });
  $('rule-select-filtered').addEventListener('click',()=>{
   ruleSelection.clear();
   for(const row of ruleRows)if(row.matched)ruleSelection.add(row.source);
   renderSuggestions();
  });
  $('rule-clear-selection').addEventListener('click',()=>{ruleSelection.clear();renderSuggestions();});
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
  $('rule-search-settings').addEventListener('click',()=>window.settingsUI.openCategory('system'));
  for(const action of ['tag','rename','move'])$('rule-'+action).addEventListener('click',()=>ruleAction(action));
  renderRuleSources();
  $('workset-new').addEventListener('click',()=>{
   if(busy||!state||!discard('worksets'))return;
   clearWorkset();renderWorksets();$('workset-name').focus();
  });
  $('worksets-master-query').addEventListener('input',()=>{if(state)renderWorksets();});
  $('workset-refresh').addEventListener('click',()=>void run(load,'已重新整理。'));
  for(const id of ['workset-name','workset-paths'])$(id).addEventListener('input',()=>$('workset-form').dataset.dirty='true');
  $('workset-form').addEventListener('submit',event=>{
   event.preventDefault();
   void run(async()=>{
    const paths=worksetPaths();
    if(!workFavorites.size&&!workRecords.size&&!paths.length)throw Error('請加入至少一個檔案、資料夾或紀錄');
    const id=$('workset-id').value;
    const result=await api.save('worksets',{id,name:$('workset-name').value,favoriteIds:[...workFavorites],recordIds:[...workRecords],paths});
    const saved=result.worksets.find(item=>item.id===(id||result.worksets.at(-1)?.id));
    $('workset-form').dataset.dirty='false';
    await load();
    if(saved)selectWorkset(saved);
   },'工作集已儲存。');
  });
  const filterWorkChoices=()=>{
   for(const kind of ['favorites','records'])$('workset-'+kind+'-section').open=true;
   renderWorkChoices();
  };
  $('workset-query').addEventListener('input',filterWorkChoices);
  $('workset-selected-only').addEventListener('change',filterWorkChoices);
  $('workset-paths').addEventListener('input',updateWorkCounts);
  $('workset-cancel').addEventListener('click',()=>{
   const saved=state.data.worksets.find(item=>item.id===selectedTools.worksets)||state.data.worksets[0];
   if(saved)selectWorkset(saved);
  });
  for(const kind of ['files','folders'])$('workset-pick-'+kind).addEventListener('click',()=>{
   void run(async()=>addWorksetPaths(await api.worksetPick(kind)));
  });
  $('snippet-form').addEventListener('input',()=>{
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
  planning=window.planningView.init({openRecord,moveCard,isBusy:()=>busy||callbacks.isBusy()});
  $('document-choose').addEventListener('click',async()=>showPreview(await run(()=>api.previewChoose())));$('document-preview-close').addEventListener('click',()=>$('document-preview-dialog').close());$('document-preview-dialog').addEventListener('close',()=>$('document-preview-content').replaceChildren());
  let logSettings;
  const backupTick=async()=>{if(busy||callbacks.isBusy()||!api.backupTick)return;try{const value=await api.backupTick(configuration());if(value.created){dirty=true;if(section==='backup'&&!$('productivity-page').classList.contains('hidden'))await run(load,'已完成定時備份。');}}catch(error){status('定時備份未完成：'+String(error.message||error),true);}};
  setInterval(()=>void backupTick(),60000);void backupTick();
  window.desktopAPI.onChanged(({settings})=>{
   if(!settings)return;
   applyToolSplitWidths(settings);if(state){state.preferences=settings;planning?.update(state);if(worksetsOpen())renderWorksets();}
   const next=JSON.stringify(settings.logView);
   if(next!==logSettings)logView?.refresh();
   logSettings=next;
  });
  const changed=()=>{
   dirty=true;
   if(!$('logs-page')?.classList.contains('hidden'))logView?.refresh();
   if(!busy&&(worksetsOpen()||!$('planning-page').classList.contains('hidden')))void run(load);
  };window.favoritesAPI.onChanged(changed);window.workspaceAPI.onChanged(changed);window.remindersAPI.onChanged(changed);api.restoredUI().then(value=>{if(value)return applyRestored(value);}).catch(error=>{status('資料已還原，但介面設定待套用：'+error.message,true);});
  window.stickersAPI?.onChanged?.(async()=>{
   if(!worksetsOpen()){dirty=true;return;}
   try{
    const result=await window.stickersAPI.get();
    if(!state||!result.worksetPins)return;
    if(JSON.stringify(state.worksetPins)===JSON.stringify(result.worksetPins))return;
    state.worksetPins=result.worksetPins;
    if(worksetsOpen())renderWorksets();
   }catch(error){
    if(worksetsOpen())status('無法更新便條狀態：'+error.message,true,'workset-status');
   }
  });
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
 window.productivityUI=Object.freeze({invalidate:()=>{dirty=true;},init,openLogs,snippetPicker,openSnippet,openSection,ruleSources,openWorksets,activateWorksets,currentSection:()=>section,workflowReady:()=>{if(!$('productivity-page').classList.contains('hidden'))show(section);},canLeave:view=>{
  if(busy||window.workflowHub?.canLeave?.()===false)return false;
  return !view||!Object.hasOwn(T.pages,view)||T.parent(section)===view||canSwitch(view);
 },activate,previewLink:async(recordId,index)=>showPreview(await run(()=>api.previewLink(recordId,index)))});
})();
