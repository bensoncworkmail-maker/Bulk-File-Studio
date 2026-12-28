'use strict';

const api = window.renameAPI;
const $ = (id) => document.getElementById(id);
const fileDropTargets=new Map();
window.studioFileDrop=Object.freeze({
  bind(id,apply,available=()=>true){fileDropTargets.set($(id),{apply,available});},
  single(paths){if(paths.length!==1)throw new Error('請一次拖放一個檔案或資料夾');return paths[0];},
  append(input,paths){
    if(paths.some(path=>/[\r\n]/.test(path)))throw new Error('拖放路徑不可包含換行');
    const combined=[...new Set([...input.value.split(/\r?\n/).filter(line=>line.trim()),...paths])].join('\n');
    if(input.maxLength>=0&&combined.length>input.maxLength)throw new Error('路徑清單超過欄位長度上限');
    input.value=combined;
    input.dispatchEvent(new Event('input',{bubbles:true}));
  }
});
const collator = new Intl.Collator('zh-Hant', { numeric: true, sensitivity: 'base' });
const { DEFAULT_RULES, BUILTIN_PRESETS, todayISO, presetRules, sanitizeSavedPresets } = window.renamePresets;
const { paginate } = window.studioPagination;
const fieldIds = [
  'find','replace','regex','match-case','replace-all','prefix','suffix',
  'number-enabled','number-start','number-step','number-width',
  'number-position','number-separator','case-mode','whitespace','trim','include-extension',
  'name-template','date-value','date-format','remove-start','remove-end','trim-characters',
  'extension-mode','extension-value','sort-by','sort-direction'
];
const initialSettings=window.settingsUI.get();
const defaults = { ...DEFAULT_RULES, dateValue:todayISO(),sortBy:initialSettings.defaultSortBy,sortDirection:initialSettings.defaultSortDirection };
const optionsMap = {
  'find':'find', 'replace':'replace', 'regex':'regex', 'match-case':'matchCase',
  'replace-all':'replaceAll', 'prefix':'prefix', 'suffix':'suffix',
  'number-enabled':'numberEnabled', 'number-start':'numberStart', 'number-step':'numberStep',
  'number-width':'numberWidth', 'number-position':'numberPosition',
  'number-separator':'numberSeparator', 'case-mode':'caseMode',
  'whitespace':'whitespace', 'trim':'trim', 'include-extension':'includeExtension',
  'name-template':'nameTemplate','date-value':'dateValue','date-format':'dateFormat',
  'remove-start':'removeStart','remove-end':'removeEnd','trim-characters':'trimCharacters',
  'extension-mode':'extensionMode','extension-value':'extensionValue','sort-by':'sortBy','sort-direction':'sortDirection'
};

let files = [], previousList = null;
let selected = new Set(),fileAnchor=null,previewSort=null;
let latest = { rows: [], counts: { total:0, ready:0, same:0, error:0 } };
let history = null;
let rules = { ...defaults };
let busy = false;
let debounceTimer = null;
let revision = 0, confirmedRevision = -1;
let noticeTimeout;
let pendingAction = 'rename',pendingRenameVerification='fast';
let previewPending = false;
let savedPresets = [];
let previewPage=0,sourcePage=0;
let groupMode='folder';try{const saved=localStorage.getItem('bfs-file-group-mode');if(['none','folder','root'].includes(saved))groupMode=saved;}catch{}
const locationGroups=window.fileLocationGroups;
const collapsedLocations=new Set();
try{const saved=JSON.parse(localStorage.getItem('bfs-file-collapsed-groups')||'[]');if(Array.isArray(saved))for(const value of saved.slice(-1000))if(typeof value==='string')collapsedLocations.add(value);}catch{}
function grouped(rows){return locationGroups.arrange(rows,groupMode);}
function previewOrder(rows){
  if(!previewSort)return rows;
  const {key,direction}=previewSort,sign=direction==='asc'?1:-1;
  return [...rows].sort((a,b)=>sign*collator.compare(String(a[key]||''),String(b[key]||''))||collator.compare(a.source,b.source));
}
function visibleGroupRows(rows){return locationGroups.visibleRows(rows,groupMode,collapsedLocations);}
function saveCollapsedLocations(){try{localStorage.setItem('bfs-file-collapsed-groups',JSON.stringify([...collapsedLocations].slice(-1000)));}catch{}}
function expandGroups(expand){
 if(busy||groupMode==='none')return;
 for(const row of filterFiles()){const key=locationGroups.collapseKey(row.source,groupMode);if(expand)collapsedLocations.delete(key);else collapsedLocations.add(key);}
 saveCollapsedLocations();render();
}
function moveListedSelection(paths,sourceLabel='下方清單已選項目',options={}){
 if(busy||window.movingUI.hasOpenDialog()||!paths.length)return;
 return window.movingUI.start(paths,{sourceLabel,...options});
}
function groupHeader(rows,source,table=false){
 const group=locationGroups.location(source,groupMode),members=locationGroups.members(rows,source,groupMode);
 const key=locationGroups.collapseKey(source,groupMode),collapsed=collapsedLocations.has(key);
 const header=element(table?'tr':'div','file-location-group'),content=table?element('td'):header;
 if(table){content.colSpan=5;header.appendChild(content);}
 const check=element('input');check.type='checkbox';check.checked=members.every(row=>selected.has(norm(row.source)));check.indeterminate=!check.checked&&members.some(row=>selected.has(norm(row.source)));check.disabled=busy;check.setAttribute('aria-label','選取此位置全部搜尋結果：'+group.label);
 check.addEventListener('change',()=>{if(busy)return;for(const row of members){if(check.checked)selected.add(norm(row.source));else selected.delete(norm(row.source));}enqueuePreview();});
 const toggle=element('button','file-group-toggle');toggle.type='button';toggle.disabled=busy;
 toggle.id='file-group-'+(table?'preview':'source')+'-'+encodeURIComponent(key);
 toggle.setAttribute('aria-expanded',String(!collapsed));toggle.setAttribute('aria-label',(collapsed?'展開':'收合')+' '+group.label+'（'+members.length+' 項）');
 toggle.title='展開／收合此位置；收合會保留勾選，操作仍包含全部選取項目。';
 const arrow=element('span','file-group-arrow',collapsed?'▸':'▾');arrow.setAttribute('aria-hidden','true');
 toggle.append(arrow,element('span','file-group-label',group.label+' · '+members.length+' 項',group.label));
 toggle.addEventListener('click',()=>{if(busy)return;if(collapsedLocations.has(key))collapsedLocations.delete(key);else collapsedLocations.add(key);saveCollapsedLocations();render();$(toggle.id)?.focus();});
 const actions=element('span','file-group-actions'),marked=members.filter(row=>selected.has(norm(row.source))).map(row=>row.source);
 const move=element('button','text-action','搬移已選（'+marked.length+'）');move.type='button';move.disabled=busy||!marked.length;move.title='直接使用此位置已勾選的搜尋結果，不需重新選取來源';move.addEventListener('click',()=>moveListedSelection(marked,'此位置已勾選項目'));
 actions.append(move);
 if(groupMode==='folder'&&!/^(?:[a-z]:\/?|\/)$/i.test(group.label)){
  const folder=element('button','text-action','搬移整個資料夾');folder.type='button';folder.disabled=busy;folder.title='直接使用此來源資料夾，包含未載入清單的全部子項目，先預覽再搬移';folder.addEventListener('click',()=>moveListedSelection([group.label],'完整來源資料夾（包含未載入清單的子項目）',{scope:'folders'}));actions.append(folder);
 }
 if(window.fileTools&&table){
   actions.replaceChildren(...window.fileTools.groupActions(move,actions.children[1],marked.length,members.length,()=>check.click()));
   toggle.prepend(window.searchStudio.ic('folder',15));
 }
 content.append(check,toggle,actions);return header;
}
let previousPanels={showSource:initialSettings.showSource,showRules:initialSettings.showRules};

const norm = (s) => s.normalize('NFC').toLocaleLowerCase('en-US');
const basename = (p) => p.split(/[\\/]/).pop();
const dirname = (p) => p.slice(0, p.length - basename(p).length).replace(/[\\/]$/, '');
const shortDir = (p) => {
  const d = dirname(p).split(/[\\/]/).filter(Boolean);
  return d.length >= 2 ? '… / ' + d.slice(-2).join(' / ') : (dirname(p) || '/');
};
const withoutPrefix = (error) => String(error?.message ?? error ?? '未知錯誤').replace(/^Error invoking remote method '[^']+': (?:Error: )?/i,'');

function getRules() {
  const out = {};
  for (const id of fieldIds) {
    const el = $('rule-' + id); const key = optionsMap[id];
    out[key] = el.type === 'checkbox' ? el.checked : el.type === 'number' ? Number(el.value) : el.value;
  }
  return out;
}
function applyRules(r) {
  for (const id of fieldIds) {
    const el = $('rule-' + id), key = optionsMap[id];
    const value = key === 'dateValue' ? (r[key] || defaults[key]) : (r[key] ?? defaults[key]);
    if (el.type === 'checkbox') el.checked = Boolean(value);
    else el.value = value;
  }
  rules = getRules();
  updateRuleControls();
}
function updateRuleControls() {
  const embedded=rules.nameTemplate.includes('{n}');
  $('number-details').classList.toggle('disabled-group',!rules.numberEnabled&&!embedded);
  $('ft-format-number').hidden=!embedded;
  $('ft-number-warning').hidden=!(embedded&&rules.numberEnabled);
  for(const key of ['start','step','width'])$('rule-number-'+key).disabled=!rules.numberEnabled&&!embedded;
  for(const key of ['position','separator'])$('rule-number-'+key).disabled=!rules.numberEnabled;
  $('rule-extension-value').disabled = rules.extensionMode !== 'replace';
}
function showToast(message, type = '') {
  const node = document.createElement('div');
  node.className = 'toast ' + type;
  node.textContent = message;
  $('toast-container').appendChild(node);
  setTimeout(() => node.remove(), 5300);
}
function showFailure(title, error) {
  window.studioDiagnostics?.report(title,error);
  $('error-title').textContent = title;
  $('error-details').textContent = withoutPrefix(error);
  if (!$('error-dialog').open) $('error-dialog').showModal();
}
async function openLaunchTarget(target) {
  try {
    if (target.error) throw new Error(target.error);
    const blocked = busy || window.notesUI.isBusy() || window.notesUI.canLeave()===false ||
      window.productivityUI?.canLeave?.()===false || window.everythingTrackingUI?.canLeave?.()===false ||
      window.fileCompareUI?.isBusy() || window.zipUpdateUI?.isBusy() || document.querySelector('dialog[open]');
    if (blocked) throw new Error('請先完成目前操作，再執行開啟指令。');
    let opened;
    if (target.page) opened = window.favoritesUI.show(target.page);
    else if (target.kind==='record'||target.kind==='sheet') opened = await window.notesUI.openSearchTarget(target.kind,target.id);
    else if (target.kind==='favorite') opened = await window.favoritesUI.showItem(target.id);
    else if (target.kind==='tracking') opened = window.everythingTrackingUI.open(target.id);
    else if (target.kind==='tracking-tag') opened = window.everythingTrackingUI.openTag(target.tag);
    else if (target.kind==='tracking-query') opened = window.everythingTrackingUI.openQuery(target.text);
    else if (target.kind==='snippet') opened = await window.productivityUI.openSnippet(target.id);
    if (opened===false) showToast('未切換至指定項目。請先完成目前操作。','error');
  } catch (error) { showFailure('無法開啟指定頁面或項目',error); }
}
function applyTheme(theme) {
  const value = ['light','dark','graphite'].includes(theme) ? theme : 'dark';
  document.documentElement.dataset.theme = value;
  $('theme-select').value = value;
  try { localStorage.setItem('brs-theme', value); } catch { /* Session-only choice. */ }
  api.setTheme(value).catch(e => showToast('原生視窗主題未能更新：' + withoutPrefix(e), 'error'));
}
function applyFontSize(value) {
  const size = ['12','13','15','17','19'].includes(String(value)) ? String(value) : '13';
  document.documentElement.dataset.fontSize = size;
  $('font-size-select').value = size;
  try { localStorage.setItem('brs-font-size', size); } catch { /* Session-only choice. */ }
}
function renderSavedPresets(selectedId = $('saved-preset-select').value) {
  const select = $('saved-preset-select');
  select.replaceChildren();
  for (const preset of savedPresets) {
    const option = element('option','',preset.name); option.value = preset.id; select.appendChild(option);
  }
  if (!savedPresets.length) {
    const option = element('option','','尚未儲存範本'); option.value=''; select.appendChild(option);
  } else if (savedPresets.some(preset=>preset.id===selectedId)) select.value=selectedId;
  $('saved-presets-summary').textContent = `我的範本（${savedPresets.length}）`;
  select.disabled = !savedPresets.length;
  $('btn-load-preset').disabled = !savedPresets.length;
  $('btn-delete-preset').disabled = !savedPresets.length;
}
function storeSavedPresets(next, selectedId) {
  try { localStorage.setItem('brs-presets-v1',JSON.stringify(next)); }
  catch (e) { showFailure('無法儲存範本',e); return false; }
  savedPresets=next; renderSavedPresets(selectedId); return true;
}
function initPresets() {
  const select=$('preset-select');
  for (const preset of BUILTIN_PRESETS) {
    const option=element('option','',preset.name); option.value=preset.id; select.appendChild(option);
  }
  const describe=()=>{ $('preset-description').textContent=BUILTIN_PRESETS.find(item=>item.id===select.value)?.description || ''; };
  select.addEventListener('change',describe); describe();
  try { savedPresets=sanitizeSavedPresets(JSON.parse(localStorage.getItem('brs-presets-v1')||'[]')); }
  catch { savedPresets=[]; }
  renderSavedPresets();
  $('btn-apply-preset').addEventListener('click',()=>{
    if (busy) return;
    applyRules(presetRules(select.value,rules.dateValue||defaults.dateValue)); enqueuePreview();
  });
  $('btn-load-preset').addEventListener('click',()=>{
    if (busy) return;
    const preset=savedPresets.find(item=>item.id===$('saved-preset-select').value);
    if (preset) { applyRules({...defaults,...preset.rules}); enqueuePreview(); showToast('已套用範本：'+preset.name); }
  });
  $('btn-delete-preset').addEventListener('click',()=>{
    if (busy) return;
    const id=$('saved-preset-select').value;
    if (storeSavedPresets(savedPresets.filter(item=>item.id!==id))) showToast('已刪除選取的範本');
  });
  $('btn-save-preset').addEventListener('click',()=>{
    if (busy) return;
    $('preset-name').value=''; $('preset-dialog').showModal();
  });
  $('btn-preset-cancel').addEventListener('click',()=>$('preset-dialog').close());
  $('preset-form').addEventListener('submit',event=>{
    event.preventDefault();
    const name=$('preset-name').value.trim();
    if (!name) { $('preset-name').setCustomValidity('請輸入範本名稱'); $('preset-name').reportValidity(); return; }
    const existing=savedPresets.find(item=>item.name.toLocaleLowerCase()===name.toLocaleLowerCase());
    if (!existing && savedPresets.length>=30) { $('preset-dialog').close();showFailure('範本數量已達上限','最多儲存 30 個範本，請先刪除不需要的範本。');return; }
    const preset={id:existing?.id||crypto.randomUUID(),name,rules:getRules()};
    const next=existing?savedPresets.map(item=>item.id===existing.id?preset:item):[...savedPresets,preset];
    $('preset-dialog').close();
    if (storeSavedPresets(next,preset.id)) showToast('已儲存範本：'+name,'success');
  });
  $('preset-name').addEventListener('input',()=>$('preset-name').setCustomValidity(''));
}
function saveRulePreferences() {
  if(previousList||!window.settingsUI.get().rememberRules)return;
  try { localStorage.setItem('brs-rules-v1', JSON.stringify(rules)); } catch {} 
}
function enqueuePreview(resetPage=false) {
  if(resetPage)previewPage=0;
  rules = getRules(); saveRulePreferences();
  updateRuleControls();
  previewPending = true;
  revision++;
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(updatePreview, 140);
  render();
}
async function updatePreview() {
  const request = ++revision;
  const paths = files.filter(p => selected.has(norm(p)));
  if (!paths.length) {
    previewPending = false;
    latest = { rows: [], counts: { total:0, ready:0, same:0, error:0 } };
    render(); return;
  }
  try {
    const data = await api.preview(paths, rules);
    if (request !== revision) return;
    previewPending = false; latest = data; render();
  } catch (e) {
    if (request !== revision) return;
    previewPending = false;
    latest = {rows:[],counts:{total:0,ready:0,same:0,error:0}};render();
    showToast('預覽失敗：' + withoutPrefix(e), 'error');
  }
}
function setBusy(value) {
  busy = value;
  render();
}
function addFromResult(result) {
  const paths = result?.paths ?? [];
  const seen = new Set(files.map(norm));
  let count = 0;
  for (const p of paths) {
    if (seen.has(norm(p))) {selected.add(norm(p));continue;}
    if (seen.size >= 5000) { showToast("已達 5,000 個檔案上限，無法繼續加入", "error"); break; }
    files.push(p); selected.add(norm(p)); seen.add(norm(p)); count++;
  }
  files.sort((a,b) => collator.compare(a,b));
  if (count) {
    sourcePage=0;previewPage=0;
    enqueuePreview();
    showToast(`已加入 ${count} 個檔案`, 'success');
  } else if (paths.length) {enqueuePreview();showToast('已選取清單中現有的檔案');}
  if (result?.capped) showToast('已達 5,000 個檔案上限，部分檔案未加入', 'error');
  else if (result?.ignored) showToast(`有 ${result.ignored} 個項目因無法存取或不是一般檔案而略過`);
  render();
}
async function chooseFiles() {
  if (busy) return;
  try { addFromResult(await api.chooseFiles()); } catch (e) { showToast(withoutPrefix(e), 'error'); }
}
async function chooseFolder() {
  if (busy) return;
  try { addFromResult(await api.chooseFolder($('recursive').checked)); } catch (e) { showToast(withoutPrefix(e), 'error'); }
}
function clearFiles() {
  if (busy) return;
  files = []; selected.clear(); sourcePage=0;previewPage=0;enqueuePreview(); render();
}
function filterFiles(unfiltered=false) {
  const q = $('search').value.trim().toLocaleLowerCase();
  const current=new Set(files.map(norm));
  const active=latest.rows.filter(row=>current.has(norm(row.source))&&selected.has(norm(row.source)));
  const shown=new Set(active.map(row=>norm(row.source)));
  const filtered = [...active,...files.filter(p=>!shown.has(norm(p))).map(p=>({ source:p, name:basename(p), dir:dirname(p), targetName:basename(p), status:'off', message:selected.has(norm(p))?'等待預覽':'未選取' }))]
    .filter(row => unfiltered || ((!window.fileTools||window.fileTools.matches(row,selected.has(norm(row.source))))&&(!q || row.name.toLocaleLowerCase().includes(q) || row.targetName.toLocaleLowerCase().includes(q) || row.dir.toLocaleLowerCase().includes(q))));
  return filtered;
}
function element(tag, className, text, title) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined && text !== null) e.textContent = text;
  if (title) e.title = title;
  return e;
}
function renderFiles() {
  const container = $('file-list'); container.replaceChildren();
  $('file-counter').textContent = files.length;
  const scoped=grouped(filterFiles()),page=paginate(visibleGroupRows(scoped),sourcePage,window.settingsUI.get().pageSize);sourcePage=page.page;
  $('source-page-info').textContent=`${page.page+1} / ${page.pageCount}`;
  $('source-page-prev').disabled=busy||!page.hasPrevious;$('source-page-next').disabled=busy||!page.hasNext;
  if (!files.length) { container.appendChild(element('div','list-empty','尚未加入任何檔案')); return; }
  if(!scoped.length){container.appendChild(element('div','list-empty','沒有符合目前篩選的來源。'));return;}
  const fragment = document.createDocumentFragment();
  const list = page.rows;let lastGroup;
  for (const item of list) {
    const p=item.source,group=locationGroups.location(p,groupMode).key;
    if(groupMode!=='none'&&group!==lastGroup){fragment.appendChild(groupHeader(scoped,p));lastGroup=group;}
    if(item.collapsedGroup)continue;
    const name = basename(p); const isChecked = selected.has(norm(p));
    const row = element('div', 'file-item' + (isChecked ? '' : ' unselected'));
    row.title = p;
    const check = element('input','file-check'); check.type = 'checkbox'; check.checked = isChecked;
    check.setAttribute('aria-label', '選取 ' + name);
    bindFileSelection(row,check,p,false);
    const ext = (name.includes('.') ? name.split('.').pop() : 'FILE').slice(0,4).toUpperCase();
    row.append(check, element('div','file-item-icon',ext));
    const label = element('div','file-item-text');
    label.append(element('div','file-name',name), element('div','file-dir', shortDir(p)));
    row.append(label);
    if(window.fileTools){
      label.lastElementChild.textContent=dirname(p);
      const remove=element('button','ft-remove-source','移除');
      remove.type='button';remove.disabled=busy;remove.setAttribute('aria-label','從清單移除 '+name);
      remove.addEventListener('click',event=>{
        event.stopPropagation();
        if(busy)return;
        files=files.filter(file=>file!==p);selected.delete(norm(p));fileAnchor=null;
        enqueuePreview();render();$('ft-files-done').focus();
      });
      row.append(remove);
    }
    row.addEventListener('contextmenu',event=>{
      event.preventDefault();if(busy)return;
      if($('ft-files')?.open)$('ft-files').close();
      window.favoritesUI.showSourceMenu(event,p);
    });
    fragment.appendChild(row);
  }
  container.appendChild(fragment);
}
function renderTable() {
  const tbody = $('preview-body'); tbody.replaceChildren();
  const filtered = grouped(previewOrder(filterFiles()));
  paintPreviewSort();
  const displayed=visibleGroupRows(filtered),page=paginate(displayed,previewPage,window.settingsUI.get().pageSize);previewPage=page.page;
  $('preview-page-info').textContent=`${page.page+1} / ${page.pageCount}`;
  for(const id of ['preview-page-first','preview-page-prev'])$(id).disabled=busy||!page.hasPrevious;
  for(const id of ['preview-page-next','preview-page-last'])$(id).disabled=busy||!page.hasNext;
  if (!files.length) {
    const tr = document.createElement('tr'); const td = document.createElement('td'); td.colSpan = 5;
    const empty = element('div','empty-preview');
    const graphic = element('div','empty-graphic');
    graphic.append(element('span','', 'Abc'), element('span','graphic-arrow','→'), element('span','','ABC'));
    empty.append(graphic,element('h3','','先加入檔案，開始整理'),element('p','','你將在這裡看到每一個檔名變更，包含錯誤與重複名稱提醒。'));
    const btn = element('button','btn btn-primary','＋ 選取檔案'); btn.addEventListener('click',chooseFiles);
    empty.appendChild(btn);td.appendChild(empty); tr.appendChild(td);tbody.appendChild(tr);
    $('table-showing').textContent = '尚未加入檔案';
    return;
  }
  if (!filtered.length) {
    const tr = document.createElement('tr'), td = document.createElement('td'); td.colSpan = 5;
    td.appendChild(element('div','list-empty','沒有符合搜尋條件的檔案'));tr.appendChild(td);tbody.appendChild(tr);
    $('table-showing').textContent = '沒有符合搜尋條件的檔案';return;
  }
  const fragment = document.createDocumentFragment();
  const visible = page.rows;let lastGroup;
  for (const row of visible) {
    const group=locationGroups.location(row.source,groupMode).key;
    if(groupMode!=='none'&&group!==lastGroup){fragment.appendChild(groupHeader(filtered,row.source,true));lastGroup=group;}
    if(row.collapsedGroup)continue;
    const on = selected.has(norm(row.source));
    const tr = element('tr', on ? '' : 'row-off');
    if(window.fileTools){
      tr.dataset.state=row.status;
      tr.classList.toggle('ft-current',row.source===window.fileTools.currentFile());
    }
    tr.addEventListener('contextmenu',event=>{event.preventDefault();if(!busy)window.favoritesUI.showSourceMenu(event,row.source);});
    const checkTd = document.createElement('td');
    const checkbox = element('input');checkbox.type='checkbox';checkbox.checked=on;checkbox.setAttribute('aria-label','選取 ' + row.name);
    bindFileSelection(tr,checkbox,row.source,true);checkTd.appendChild(checkbox);
    const originalTd = document.createElement('td');
    originalTd.append(element('span','filename',row.name,row.source),element('div','full-dir full-dir-path',row.dir,row.dir));
    if(window.fileTools){
      const text=element('div','ft-filename');
      text.append(...originalTd.childNodes);
      const line=element('div','ft-file-cell');line.append(window.fileTools.fileIcon(row.name),text);originalTd.append(line);
    }
    const arrowTd = document.createElement('td'); arrowTd.appendChild(element('span','row-arrow','→'));
    const newTd = document.createElement('td');newTd.appendChild(element('span','filename target',row.targetName,row.destination));
    if(window.fileTools){
      const target=newTd.firstChild;
      if(row.status==='off')target.textContent=on?'等待預覽':'—';
      else if(row.status!=='error')target.replaceChildren(window.fileTools.difference(row.name,row.targetName));
    }
    const stateTd = document.createElement('td');
    const tag = element('span','status-tag status-' + row.status, ({ready:'可執行',same:'無變更',error:'衝突',off:'未選取'})[row.status] || '不明');
    tag.title = row.message;
    stateTd.appendChild(tag);
    if(window.fileTools){
      const state=element('div','ft-state');state.append(tag,window.fileTools.rowAction(row));stateTd.append(state);
      tr.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target===tr)window.fileTools.inspect('檔案詳情',window.fileTools.describe([['原始路徑',row.source],['新位置',row.destination],['狀態',row.message]]))});
    }
    if (row.status === 'error') newTd.appendChild(element('div','full-dir',row.message));
    tr.append(checkTd,originalTd,arrowTd,newTd,stateTd);fragment.appendChild(tr);
  }
  tbody.appendChild(fragment);
  const collapsedCount=displayed.filter(row=>row.collapsedGroup).length;
  $('table-showing').textContent = collapsedCount
    ? `本頁 ${page.rows.filter(row=>!row.collapsedGroup).length} 個檔案 · 已收合 ${collapsedCount} 個位置 · 篩選共 ${filtered.length} 項 · 已選取 ${selected.size} 項（含收合項目）`
    : `顯示 ${page.start}–${page.end} / ${page.total} 項 · 已選取 ${selected.size} 項`;
}
function setRuleTab(tab) {
  const value=['presets','name','text','extension'].includes(tab)?tab:'presets';
  document.documentElement.dataset.ruleTab=value;
  for(const item of ['presets','name','text','extension'])$('rule-tab-'+item).setAttribute('aria-pressed',String(item===value));
  $('rules-scroll').scrollTop=0;
}
function renderWorkspaceControls() {
  const settings=window.settingsUI.get();
  const scope=filterFiles(),keys=scope.map(row=>locationGroups.collapseKey(row.source,groupMode));
  $('btn-file-groups-expand').disabled=busy||groupMode==='none'||!keys.some(key=>collapsedLocations.has(key));
  $('btn-file-groups-collapse').disabled=busy||groupMode==='none'||!keys.some(key=>!collapsedLocations.has(key));
  $('btn-toggle-source').textContent=settings.showSource?'收合來源':'來源清單';
  $('btn-toggle-rules').textContent=settings.showRules?'收合規則':'命名規則';
  $('btn-toggle-source').setAttribute('aria-pressed',String(settings.showSource));
  $('btn-toggle-rules').setAttribute('aria-pressed',String(settings.showRules));
  $('btn-focus-list').textContent=settings.showSource||settings.showRules?'專注清單':'還原面板';
  const summary=[];
  if(rules.nameTemplate)summary.push('命名格式');if(rules.find)summary.push('搜尋取代');
  if(rules.prefix||rules.suffix)summary.push('前後綴');if(rules.numberEnabled)summary.push('編號');
  if(rules.removeStart||rules.removeEnd||rules.trimCharacters)summary.push('字元移除');
  if(rules.trim||rules.caseMode!=='none'||rules.whitespace!=='none')summary.push('文字整理');
  if(rules.extensionMode!=='keep')summary.push(rules.extensionMode==='replace'?`副檔名 → .${rules.extensionValue||'（未填）'}`:'副檔名大小寫');
  $('rule-summary').textContent=summary.length?summary.join(' · '):'尚未設定命名規則';
  $('rule-summary').title=$('rule-summary').textContent+'；位置分組、搜尋及分頁只改變顯示，仍處理全部選取項目。';
}
function render() {
  const counts = latest.counts;
  $('stat-total').textContent = files.length;
  $('stat-ready').textContent = counts.ready;
  $('stat-error').textContent = counts.error;
  const selCount = selected.size;
  $('file-mode-summary').textContent='檔案清單已勾選 '+selCount+' 個';
  $('file-mode-move').disabled=busy;
  $('file-mode-move').textContent=selCount?'搬移勾選檔案…':'另選資料夾搬移…';
  $('file-compare-rules-link').disabled=busy;
  const canRun = !busy && !previewPending && counts.ready > 0 && counts.error === 0;
  const blocker = counts.error > 0;
  $('btn-run').disabled = !canRun;
  $('btn-move-selected').disabled=busy||!selected.size;$('btn-move-selected').textContent='搬移已選（'+selected.size+'）';$('btn-move-folders').disabled=busy;
  const shownSelection=new Set(filterFiles().map(row=>norm(row.source))),outside=[...selected].filter(key=>!shownSelection.has(key)).length;
  $('file-selection-summary').textContent='已選 '+selected.size+' 項';
  $('file-selection-summary').title='搬移使用全部勾選項目，包含收合、跨頁及目前搜尋以外的項目。';
  $('btn-undo').disabled = busy || !history;
  $('btn-export').disabled = busy || !selCount;
  $('btn-favorite-selected').disabled = busy || !selCount;
  $('btn-clear').disabled = busy || !files.length;
  $('btn-select-all').disabled = busy || !files.length;
  $('btn-select-none').disabled = busy || !selCount;
  $('check-all').disabled = busy || !files.length;
  const filtered = filterFiles();
  $('check-all').checked = filtered.length > 0 && filtered.every(r => selected.has(norm(r.source)));
  $('check-all').indeterminate = filtered.some(r => selected.has(norm(r.source))) && !$('check-all').checked;
  $('file-counter').textContent = files.length;
  $('footer-count').textContent = `${counts.ready} 個檔案待處理`;
  $('footer-check').classList.toggle('invalid',blocker);
  if (busy) {
    $('footer-title').textContent = '正在處理檔案…';
    $('footer-desc').textContent = '請勿在操作期間移動或修改相關檔案';
  } else if (previewPending) {
    $('footer-title').textContent = '正在更新預覽…';
    $('footer-desc').textContent = '新檔名確認完成後才可執行';
  } else if (blocker) {
    $('footer-title').textContent = `發現 ${counts.error} 個衝突`;
    $('footer-desc').textContent = '請修改規則或取消選取有衝突的檔案';
  } else if (counts.ready) {
    $('footer-title').textContent = '預覽檢查通過';
    $('footer-desc').textContent = '已檢查目標名稱，現在可執行批次重新命名';
  } else if (files.length && !selCount) {
    $('footer-title').textContent = '尚未選取檔案';
    $('footer-desc').textContent = '選取清單中的檔案後即可預覽變更';
  } else if (files.length) {
    $('footer-title').textContent = '沒有需要更改的檔名';
    $('footer-desc').textContent = '你可以在右方調整搜尋、編號或其他規則';
  } else {
    $('footer-title').textContent = '準備開始';
    $('footer-desc').textContent = '請先選擇檔案並設定重新命名規則';
  }
  renderWorkspaceControls();renderFiles();renderTable();
  $('footer-title').title=$('footer-desc').textContent;
  window.fileTools?.rename({all:filterFiles(true),scoped:filtered,count:selCount,outside,
    ready:counts.ready,errors:counts.error,pending:previewPending,prev:previousList,locked:busy});
}
function bindFileSelection(row,check,file,preview){
  window.tableSelection?.guard(row);
  row.tabIndex=0;
  row.id=(preview?'preview-file-':'source-file-')+encodeURIComponent(file);
  row.setAttribute('aria-selected',String(check.checked));
  const id=norm(file),order=()=>visibleGroupRows(grouped(preview?previewOrder(filterFiles()):filterFiles())).filter(item=>!item.collapsedGroup).map(item=>norm(item.source));
  let checkEvent={};
  function choose(event={},checked){
    if(busy||event.button>0||event.detail>1)return;
    window.fileTools?.focusFile(file);
    const modified=event.ctrlKey||event.metaKey;
    const span=event.shiftKey?window.tableSelection?.range(order(),fileAnchor,id):null;
    if(span){
      for(const key of span)selected.add(key);
    }else{
      if(checked===undefined&&!modified)selected.clear();
      if(checked??(!modified||!selected.has(id)))selected.add(id);else selected.delete(id);
      fileAnchor=id;
    }
    enqueuePreview();render();$(row.id)?.focus();
  }
  check.addEventListener('click',event=>{checkEvent=event;});
  check.addEventListener('change',()=>{choose(checkEvent,check.checked);checkEvent={};});
  row.addEventListener('click',event=>{
    if(!window.tableSelection?.control(event)&&!(event.target===check)&&
      (window.tableSelection?.modifier(event)||!window.getSelection?.()?.toString()))choose(event);
  });
  row.addEventListener('keydown',event=>{
    if(busy)return;
    if(window.tableSelection?.selectAll(event)){
      event.preventDefault();event.stopPropagation();selectFiltered(true);$(row.id)?.focus();
    }else if(event.target===row&&event.key===' '){event.preventDefault();choose(event,!selected.has(id));}
  });
}
function paintPreviewSort(){
  for(const control of document.querySelectorAll('[data-preview-sort]')){
    const active=previewSort?.key===control.getAttribute('data-preview-sort')&&Boolean(previewSort);
    control.textContent=control.getAttribute('data-label')+(active?(previewSort.direction==='asc'?' ▲':' ▼'):'');
    control.parentElement.setAttribute('aria-sort',active?(previewSort.direction==='asc'?'ascending':'descending'):'none');
  }
}
function selectFiltered(all) {
  if (busy) return;
  for (const row of filterFiles()) {
    if (all) selected.add(norm(row.source)); else selected.delete(norm(row.source));
  }
  enqueuePreview();render();
}
async function confirmRename() {
  if (busy || previewPending || $('confirm-modal').open || $('error-dialog').open || $('preset-dialog').open || window.favoritesUI.hasOpenDialog() || !latest.counts.ready || latest.counts.error) return;
  try{const settings=await window.desktopAPI.get();pendingRenameVerification=settings.renameVerification||'fast';}catch(error){showFailure('無法讀取改名校驗設定',error);return;}
  if(busy||previewPending||$('rename-workspace').classList.contains('hidden')||document.querySelector('dialog[open]')||!latest.counts.ready||latest.counts.error)return;
  confirmedRevision=revision;
  pendingAction = 'rename';
  const ready = latest.counts.ready;
  const shown=new Set(filterFiles().map(row=>norm(row.source)));
  const outside=latest.rows.filter(row=>row.status==='ready'&&!shown.has(norm(row.source))).length;
  $('modal-title').textContent = '確認重新命名 '+ready+' 個檔案 · '+(pendingRenameVerification==='full'?'完整校驗':'快速校驗');
  $('modal-description').textContent = `即將對 ${ready} 個檔案重新命名。操作只會更改檔案名稱，不會改動檔案內容。`;
  if(outside)$('modal-description').textContent+=' 其中 '+outside+' 項不在目前的篩選結果內，也會一併改名。';
  window.fileTools.renamePlan(latest.rows.filter(row=>row.status==='ready'));
  if(rules.numberEnabled&&rules.nameTemplate.includes('{n}'))$('modal-description').textContent+=' 格式和額外編號會各加入一次編號。';
  if(rules.extensionMode!=='keep')$('modal-description').textContent+=' 副檔名變更亦不會轉換檔案格式。';
  $('modal-note').textContent = pendingRenameVerification==='full'?'完整模式會讀取全部內容並建立 SHA-256 校驗紀錄；大型檔案需要較長時間，執行時顯示實際讀取進度。':'快速模式不讀取全部內容，改用檔案身分、大小及修改時間檢查與復原。無法可靠偵測同大小且修改時間被還原的內容變更。';
  $('btn-confirm').textContent = '確認並執行';
  $('confirm-modal').showModal();
}
async function executeRename() {
  $('confirm-modal').close();
  if (busy || previewPending || !latest.counts.ready || latest.counts.error || confirmedRevision!==revision) {
    showToast('預覽已變更，請重新核對改名範圍。','error');return;
  }
  confirmedRevision=-1;setBusy(true);
  try {
    const plan=latest.rows.filter(row=>row.status==='ready').map(({source,destination})=>({source,destination}));
    const result = await api.rename(files.filter(p => selected.has(norm(p))), rules, plan,pendingRenameVerification);
    const map = new Map(result.moves.map(m => [norm(m.source),m.destination]));
    if (result.changed) {
      syncPrevious(map);
      files = [...new Set(files.map(p => map.get(norm(p)) || p))].sort((a,b)=>collator.compare(a,b));
      selected.clear();
      if(window.settingsUI.get().resetRulesAfterRename)applyRules(defaults);saveRulePreferences();
      history = result.history ? { count: result.changed,kind:'rename',verification:result.verification||pendingRenameVerification } : null;
      showToast(`成功重新命名 ${result.changed} 個檔案`, 'success');
      if (result.warning) showFailure('重新命名完成，但需要注意', result.warning);
    } else showToast('沒有需要重新命名的檔案');
  } catch(e) { showFailure('重新命名未完成', e); }
  finally { busy = false; history = await api.history().catch(() => null); await updatePreview(); }
}
function undo() {
  if (busy || !history || $('confirm-modal').open || $('error-dialog').open || $('preset-dialog').open || window.favoritesUI.hasOpenDialog()) return;
  pendingAction = 'undo';$('ft-plan').replaceChildren();$('ft-plan').hidden=true;
  $('modal-title').textContent = '復原上一批操作？';
  $('modal-description').textContent = `即將檢查並復原 ${history.count} 個檔案的${history.kind==='move'?'位置':'名稱'}。不會還原檔案內容；若檔案檢查未通過或原位置被占用，會整批停止。`;
  $('modal-note').textContent = history.verification==='fast'?'此批使用快速模式：只檢查檔案身分、大小及修改時間，無法可靠偵測同大小且修改時間被還原的內容變更。屬性變更或原名稱被佔用時會停止，保留紀錄供修正後重試。':'此批使用完整內容校驗；檔案修改、替換、移走或原名稱被佔用時會停止。紀錄會保留供修正後重試。';
  $('btn-confirm').textContent = '檢查並復原';
  $('confirm-modal').showModal();
}
async function executeUndo() {
  $('confirm-modal').close();
  if (busy || !history) return;
  setBusy(true);
  try {
    const result = await api.undo();
    const map = new Map(result.moves.map(m => [norm(m.source),m.destination]));
    syncPrevious(map);
    files = [...new Set(files.map(p => map.get(norm(p)) || p))].sort((a,b)=>collator.compare(a,b));
    selected.clear(); history = null;
    if(window.settingsUI.get().resetRulesAfterRename)applyRules(defaults);saveRulePreferences();
    showToast(`已復原 ${result.changed} 個檔案`, 'success');
    if (result.warning) showFailure('復原完成，但需要注意', result.warning);
  } catch(e) {showFailure('無法安全復原', e);}
  finally {busy=false;history=await api.history().catch(()=>null);await updatePreview();}
}
async function exportCSV() {
  if (busy || !selected.size) return;
  try { const r = await api.exportCSV(files.filter(p=>selected.has(norm(p))),rules);if(!r.canceled)showToast(`已匯出 ${r.count} 筆檔案預覽`, 'success'); }
  catch(e) {showToast(withoutPrefix(e),'error');}
}
function wireEvents() {
  const chosenFiles=()=>files.filter(p=>selected.has(norm(p)));
  $('file-mode-rename').addEventListener('click',()=>{
    if(!busy&&$('rename-workspace').classList.contains('hidden')&&window.favoritesUI.show('rename'))enqueuePreview();
  });
  $('file-compare-rules-link').addEventListener('click',()=>{
    if(!busy&&!window.movingUI.hasOpenDialog())window.productivityUI.openSection('rules');
  });
  $('file-tool-modes').addEventListener('leave-rules',()=>window.productivityUI?.leaveRules?.());
  $('btn-move-selected').addEventListener('click',()=>{
    const shown=new Set(filterFiles().map(r=>norm(r.source)));
    const outside=chosenFiles().filter(p=>!shown.has(norm(p))).length;
    moveListedSelection(chosenFiles(),'清單已勾選'+(outside?'（含篩選外 '+outside+' 項）':''));
  });
  $('btn-move-folders').addEventListener('click',()=>window.movingUI.chooseSources());
  $('file-group-mode').value=groupMode;
  $('btn-file-groups-expand').addEventListener('click',()=>expandGroups(true));
  $('btn-file-groups-collapse').addEventListener('click',()=>expandGroups(false));
  $('file-group-mode').addEventListener('change',()=>{groupMode=$('file-group-mode').value;try{localStorage.setItem('bfs-file-group-mode',groupMode);}catch{}sourcePage=0;previewPage=0;render();});
  $('btn-toggle-source').addEventListener('click',()=>window.settingsUI.update({showSource:!window.settingsUI.get().showSource}));
  $('btn-toggle-rules').addEventListener('click',()=>window.settingsUI.update({showRules:!window.settingsUI.get().showRules}));
  $('btn-close-source').addEventListener('click',()=>window.settingsUI.update({showSource:false}));
  $('btn-close-rules').addEventListener('click',()=>window.settingsUI.update({showRules:false}));
  $('btn-focus-list').addEventListener('click',()=>{
    const settings=window.settingsUI.get();
    if(settings.showSource||settings.showRules){previousPanels={showSource:settings.showSource,showRules:settings.showRules};window.settingsUI.update({showSource:false,showRules:false});}
    else window.settingsUI.update(previousPanels.showSource||previousPanels.showRules?previousPanels:{showSource:false,showRules:true});
  });
  $('btn-extension').addEventListener('click',()=>{window.settingsUI.update({showRules:true});setRuleTab('extension');});
  for(const tab of ['presets','name','text','extension'])$('rule-tab-'+tab).addEventListener('click',()=>setRuleTab(tab));
  $('source-page-prev').addEventListener('click',()=>{sourcePage--;renderFiles();});
  $('source-page-next').addEventListener('click',()=>{sourcePage++;renderFiles();});
  $('preview-page-first').addEventListener('click',()=>{previewPage=0;renderTable();});
  $('preview-page-prev').addEventListener('click',()=>{previewPage--;renderTable();});
  $('preview-page-next').addEventListener('click',()=>{previewPage++;renderTable();});
  $('preview-page-last').addEventListener('click',()=>{previewPage=paginate(visibleGroupRows(filterFiles()),0,window.settingsUI.get().pageSize).pageCount-1;renderTable();});
  $('btn-error-close').addEventListener('click', () => $('error-dialog').close());
  $('btn-add-files').addEventListener('click',chooseFiles);
  $('btn-empty-add').addEventListener('click',chooseFiles);
  $('dropzone').addEventListener('click',chooseFiles);
  $('dropzone').addEventListener('keydown', e => { if (e.key==='Enter' || e.key===' ') {e.preventDefault();chooseFiles();} });
  $('btn-add-folder').addEventListener('click',chooseFolder);
  $('btn-clear').addEventListener('click',()=>{if(window.confirm('從本次清單移除全部 '+files.length+' 個項目？不會刪除檔案。')){window.fileTools.restoreFilter({status:'',folder:'',ext:'',search:''});clearFiles()}});
  $('btn-select-all').addEventListener('click',()=>selectFiltered(true));
  $('btn-select-none').addEventListener('click',()=>selectFiltered(false));
  $('check-all').addEventListener('change',e=>selectFiltered(e.target.checked));
  for(const control of document.querySelectorAll('[data-preview-sort]'))control.addEventListener('click',()=>{
    if(busy)return;
    const key=control.getAttribute('data-preview-sort');
    previewSort={key,direction:previewSort?.key===key&&previewSort.direction==='asc'?'desc':'asc'};
    previewPage=0;renderTable();
  });

  $('btn-reset').addEventListener('click',()=>{applyRules(defaults);saveRulePreferences();enqueuePreview();});
  document.querySelectorAll('[data-token]').forEach(btn=>btn.addEventListener('click',()=>{
    if (busy) return;
    const input=$('rule-name-template');
    input.setRangeText(`{${btn.dataset.token}}`,input.selectionStart??input.value.length,input.selectionEnd??input.value.length,'end');
    input.focus();enqueuePreview();
  }));
  $('btn-run').addEventListener('click',confirmRename);
  $('btn-confirm').addEventListener('click',()=>pendingAction === 'undo' ? executeUndo() : executeRename());
  $('btn-cancel').addEventListener('click',()=>$('confirm-modal').close());
  $('btn-undo').addEventListener('click',undo);
  $('btn-export').addEventListener('click',exportCSV);
  $('search').addEventListener('input',()=>{sourcePage=0;previewPage=0;render();});
  for (const id of fieldIds) {
    const el = $('rule-' + id);
    el.addEventListener(el.type === 'checkbox' || el.tagName==='SELECT' ? 'change':'input',enqueuePreview);
  }
  document.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.isComposing||$('rename-workspace').classList.contains('hidden'))return;
    if (document.querySelector('dialog[open]') || $('confirm-modal').open || $('error-dialog').open || $('preset-dialog').open || window.favoritesUI.hasOpenDialog() || window.settingsUI.hasOpenDialog()) return;
    if(window.favoritesUI.isSettings())return;
    if(window.favoritesUI.isActive())return;
    if((e.ctrlKey||e.metaKey) && e.key.toLowerCase()==='o') {e.preventDefault();e.shiftKey?chooseFolder():chooseFiles();}
    if((e.ctrlKey||e.metaKey) && e.key==='Enter') {e.preventDefault();confirmRename();}
    if((e.ctrlKey||e.metaKey) && e.key.toLowerCase()==='z' && document.activeElement?.tagName!=='INPUT') {e.preventDefault();undo();}
  });
  let highlighted=null;
  const overlay=$('drop-overlay');
  const showDrop=(target=null,hint='')=>{
    if(highlighted!==target){highlighted?.classList.remove('file-drop-active');target?.classList.add('file-drop-active');highlighted=target;}
    overlay.classList.toggle('hidden',!hint);
    if(hint)$('drop-overlay-title').textContent=hint;
  };
  const isFileDrag=event=>Array.from(event.dataTransfer?.types||[]).includes('Files');
  function dropTarget(node){
    for(let current=node;current;current=current.parentElement){
      const route=fileDropTargets.get(current);
      if(route&&route.available())return {element:current,apply:route.apply};
      if(current.tagName==='DIALOG')return null;
    }
    if(document.querySelector('dialog[open]'))return null;
    if(!$('notes-page').classList.contains('hidden'))return {hint:'放開以新增紀錄，可選擇連結、複製或移動',apply:window.notesUI.dropRecord};
    if(window.favoritesUI.isActive())return window.favoritesUI.fileDrop();
    if(!$('rename-workspace').classList.contains('hidden'))return {
      hint:'放開以加入檔案',apply:async paths=>addFromResult(await api.addPaths(paths,$('recursive').checked))
    };
    return null;
  }
  function dragOver(event){
    if(!isFileDrag(event))return;
    event.preventDefault();
    const target=busy?null:dropTarget(event.target);
    event.dataTransfer.dropEffect=target?'copy':'none';
    showDrop(target?.element,target?.hint);
  }
  document.addEventListener('dragenter',dragOver);
  document.addEventListener('dragover',dragOver);
  document.addEventListener('dragleave',event=>{if(isFileDrag(event)&&!event.relatedTarget)showDrop();});
  document.addEventListener('drop',async event=>{
    if(!isFileDrag(event))return;
    event.preventDefault();showDrop();
    if(busy)return;
    const target=dropTarget(event.target);
    if(!target)return;
    try{
      const paths=Array.from(event.dataTransfer.files, file=>api.pathForFile(file));
      if(!paths.length||paths.some(path=>!path))throw new Error('無法讀取拖放位置，請從檔案總管拖放或使用選取位置');
      await target.apply([...new Set(paths)]);
    }catch(error){showToast(withoutPrefix(error),'error');}
  });
}
// A handoff is a separate working list. Never retain approvals or a previous preview.
function syncPrevious(map){
  if(!previousList)return;
  const chosen=previousList.files.filter(p=>previousList.selected.has(norm(p)));
  const relocate=p=>map.get(norm(p))||p;
  previousList.files=[...new Set(previousList.files.map(relocate))];
  previousList.selected=new Set(chosen.map(p=>norm(relocate(p))));
}
async function receiveSelection(paths,prefix,valid=()=>true){
  if(busy||!valid())return;
  const requested=new Set(paths.map(norm));
  const result=await api.addPaths(paths,false);
  if(!valid()||busy||window.productivityUI.currentSection()!=='rules'||$('productivity-page').classList.contains('hidden'))return;
  const returned=new Set(result.paths.map(norm));
  if(result.ignored||result.capped||requested.size!==paths.length||result.paths.length!==paths.length||returned.size!==requested.size||result.paths.some(p=>!requested.has(norm(p)))){
    throw Error('來源已變更，請回到整理規則重新預覽。原清單已保留。');
  }
  if(!window.favoritesUI.show('rename'))throw Error('請先完成目前的操作。');
  if(!previousList)previousList={files,selected,rules:getRules(),filter:window.fileTools.getFilter(),previewPage,sourcePage,previewSort,tab:document.documentElement.dataset.ruleTab};
  files=[...paths];selected=requested;fileAnchor=previewSort=null;sourcePage=previewPage=0;
  window.fileTools.restoreFilter({status:'',folder:'',ext:'',search:''});
  applyRules({...defaults,prefix});setRuleTab('name');enqueuePreview();
}
function fileActions(){
  const chosen=()=>files.filter(p=>selected.has(norm(p)));
  const select=mode=>{
    if(busy)return;
    const matches=filterFiles();
    if(mode!=='invert')selected.clear();
    if(mode!=='none')for(const {source} of matches){
      const key=norm(source);if(selected.has(key))selected.delete(key);else selected.add(key);
    }
    fileAnchor=null;enqueuePreview();
  };
  return {
    files:()=>files,chosen,undo,fail:showFailure,toast:showToast,move:moveListedSelection,
    // Rendering action states must not ask to discard unsaved workflow edits.
    busy:()=>busy||window.productivityUI.isBusy()||window.workflowHub?.isBusy?.(),
    filter:()=>{sourcePage=previewPage=0;render()},
    unsort:()=>{previewSort=null;previewPage=0;renderTable()},
    send:()=>{if(!busy&&selected.size)window.productivityUI.openFileRules(chosen())},
    only:()=>select('only'),invert:()=>select('invert'),none:()=>select('none'),
    remove:file=>{if(!busy){files=files.filter(p=>p!==file);selected.delete(norm(file));enqueuePreview()}},
    revert:()=>{
      if(!previousList||busy)return;
      const prev=previousList;previousList=null;fileAnchor=null;
      ({files,selected,previewPage,sourcePage,previewSort}=prev);
      window.fileTools.restoreFilter(prev.filter);applyRules(prev.rules);setRuleTab(prev.tab);enqueuePreview();
    },
    ...window.productivityUI.fileActions
  }
}
async function init() {
  applyTheme(document.documentElement.dataset.theme);
  applyFontSize(document.documentElement.dataset.fontSize);
  try { const saved=initialSettings.rememberRules?JSON.parse(localStorage.getItem('brs-rules-v1') || 'null'):null;applyRules(saved && typeof saved==='object' ? {...defaults,...saved}:defaults); }
  catch {applyRules(defaults);}
  $('recursive').checked=initialSettings.recursiveDefault;$('favorite-recursive').checked=initialSettings.recursiveDefault;
  window.settingsUI.init({isBusy:()=>busy,showFailure,getConfiguration:()=>({rules:getRules(),presets:savedPresets}),onChange:(settings,changed)=>{
    if(changed.every(key=>['everythingSelections','zipBatchSelections'].includes(key)))return;
    if(changed.some(key=>['showSource','showRules','showFileIcons','rulesWidth'].includes(key)))window.fileTools?.updateLayout();
    if(changed.includes('theme'))applyTheme(settings.theme);
    if(changed.includes('fontSize'))applyFontSize(settings.fontSize);
    if(changed.includes('recursiveDefault')){$('recursive').checked=settings.recursiveDefault;$('favorite-recursive').checked=settings.recursiveDefault;}
    defaults.sortBy=settings.defaultSortBy;defaults.sortDirection=settings.defaultSortDirection;
    if(changed.includes('pageSize')){sourcePage=0;previewPage=0;window.favoritesUI.resetPage();}
    if(changed.some(key=>key==='favoriteSort'||key==='favoriteDirection'))window.favoritesUI.resetPage();
    if(changed.some(key=>['everythingSortStates','everythingToolsExpanded','everythingColumns','everythingShowCopy','everythingSizeUnit','everythingFileIcons','everythingRenameMode','everythingSelectedTag'].includes(key)))window.everythingTrackingUI?.settingsChanged();
    if(changed.includes('rememberRules')&&settings.rememberRules)saveRulePreferences();
    if(changed.some(key=>key.startsWith('home')||key==='layoutEditing'))window.homeUI?.settingsChanged();if(changed.some(key=>key.startsWith('search')))window.appSearchUI?.settingsChanged();if(changed.some(key=>key.startsWith('notes')))window.notesUI?.settingsChanged(changed);render();window.favoritesUI.render();
  }});
  window.quickActionsSettingsUI?.init({showFailure});window.searchCriteriaSettingsUI?.init();window.floatingDateSettingsUI?.init();window.searchTablePresetsSettingsUI?.init();
  window.diagnosticsSettingsUI?.init({showFailure});
  setRuleTab('name');initPresets();wireEvents();
  window.movingUI.init({showFailure,isBusy:()=>busy,onMoved:async result=>{
    const destinations=new Map(result.moves.map(move=>[norm(move.source),move.destination]));
    syncPrevious(destinations);files=files.map(file=>destinations.get(norm(file))||file);selected.clear();history=await api.history().catch(()=>null);await updatePreview();await window.favoritesUI.refresh();showToast(`已搬移 ${result.changed} 個項目`,'success');
  }});
  window.sidebarResize.initSource({getWidth:()=>window.settingsUI.get().sourcePanelWidth,save:value=>window.settingsUI.update({sourcePanelWidth:value}),isBusy:()=>busy});
  window.sidebarResize.initRules({getWidth:()=>Number(window.settingsUI.get().rulesWidth),save:value=>window.settingsUI.update({rulesWidth:String(value)}),isBusy:()=>busy});
  window.notesUI.init({showToast,showFailure});
  window.sidebarResize.initNotesDetail({getWidth:()=>window.settingsUI.get().notesDetailWidth,save:value=>window.settingsUI.update({notesDetailWidth:value}),isBusy:()=>busy||window.notesUI.isBusy()||window.notesUI.hasOpenDialog()});
  window.sidebarResize.initNotes({getWidth:()=>window.settingsUI.get().notesPanelWidth,save:value=>window.settingsUI.update({notesPanelWidth:value}),isBusy:()=>busy||window.notesUI.isBusy()||window.notesUI.hasOpenDialog()});
  window.appSearchUI.init({showFailure,isBusy:()=>busy,transient:()=>({sources:files,presets:[...savedPresets.map(item=>({id:item.id,name:item.name,rules:item.rules})),...BUILTIN_PRESETS.map(item=>({id:'builtin:'+item.id,name:item.name,description:item.description}))]}),showPreset:id=>{window.favoritesUI.show('rename');setRuleTab('presets');if(id.startsWith('builtin:')){$('preset-select').value=id.slice(8);$('preset-select').dispatchEvent(new Event('change'));}else renderSavedPresets(id);},showSources:()=>window.favoritesUI.show('rename')});
  window.homeUI.init({showFailure,showToast,isBusy:()=>busy});
  window.appHelpUI.init({showFailure,isBusy:()=>busy||Boolean(window.notesUI?.isBusy?.())});
  window.dialogSizesUI?.init();
  window.logViewSettingsUI?.init();window.stickerSettingsUI?.init();window.calendarScopeSettingsUI?.init();
  window.snippetPickerSettings?.init();
  window.productivityUI?.init({showFailure,isBusy:()=>busy,configuration:()=>({rules:getRules(),presets:savedPresets}),rename:receiveSelection,sourceCount:()=>files.length});
  window.fileTools.init(fileActions());
  render();
  const favoriteReady=window.favoritesUI.init({isBusy:()=>busy,onTrashed:paths=>{if(previousList){
    previousList.files=previousList.files.filter(file=>!paths.some(p=>norm(file)===norm(p)||norm(file).replaceAll('\\','/').startsWith(norm(p).replaceAll('\\','/').replace(/\/$/,'')+'/')));
    syncPrevious(new Map());
  }files=files.filter(file=>!paths.some(p=>norm(file)===norm(p)||norm(file).startsWith(norm(p).replace(/[\\/]$/,'')+(p.includes('\\')?'\\':'/'))));selected=new Set([...selected].filter(p=>files.some(file=>norm(file)===p)));enqueuePreview();},getSelectedPaths:()=>files.filter(p=>selected.has(norm(p))),addToRename:addFromResult,showToast,showFailure});
  try { history = await api.history();render(); } catch(e) {showToast('無法讀取復原紀錄：'+withoutPrefix(e),'error');}
  await favoriteReady;
  window.everythingUI.init({isBusy:()=>busy,showToast,showFailure,onFavorite:async()=>{await window.favoritesUI.refresh();window.favoritesUI.show('favorites');},onRename:result=>{addFromResult(result);window.favoritesUI.show('rename');}});
  let lastLaunch=Promise.resolve();
  window.desktopAPI.onLaunchTarget?.(target=>{lastLaunch=lastLaunch.then(()=>openLaunchTarget(target));});
  await window.desktopAPI.launchReady?.().catch(error=>showFailure('無法接收啟動參數',error));
}
init();
