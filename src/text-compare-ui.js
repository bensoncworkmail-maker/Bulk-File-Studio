'use strict';
(()=>{
 const $=id=>document.getElementById('text-compare-'+id);
 const root=$('page'),api=window.textCompareAPI,view=window.textCompareView,merge=window.textCompareMerge;
 if(!root||!api)return;

 const localLimits=$('limits').textContent;
 const sides=['left','right'];
 const files=[null,null],modes=['file','file'],folders=[null,null],edits=[null,null];
 const codecs=sides.map(side=>$('codec-'+side));
 const issueSet=new Set();
 let issueRows=[],issueIndex=-1;
 let result=null,busy=false,activeChange=-1,returnToZip=null,logSummary=false;
 let reviewSession=null,differenceSummary=null,refreshAfterReview=false;
 const isZipReview=()=>reviewSession?.kind==='zip';
 const isStagedReview=()=>['zip','file'].includes(reviewSession?.kind);
 const decisionKey=choice=>choice?.text!==undefined?'custom':choice;
 const reviewLabels=()=>isZipReview()?merge.labels:{incoming:'保留左側',current:'保留右側',both:'保留兩者',custom:'自訂'};
 let changedLines=[],allIndices=null,ignoreEol=false;
 const expandedGaps=new Set();
 const searches=sides.map(()=>({query:'',pattern:null,hits:[],active:-1}));
 let prefs=view.normalize(window.settingsUI?.get()?.textCompareView),wrap=prefs.wrap;
 const viewport=$('results'),rowBody=$('rows'),map=$('map');
 const scrolling=window.textCompareScroll.create({viewport,body:rowBody,createRow:resultRow,createFold:foldRow,onRange:showMapViewport});
 const field=(name,index)=>$(name+'-'+sides[index]);
 const editor=$('editor');
 const memoryKey='bfs-text-compare-sources-v1';
 let editing=null,editingRow=0,visibleRow=0,openingZip=false,restoreOnOpen=true;
 let memory={enabled:true,items:[null,null]};
 try{
  const saved=JSON.parse(window.localStorage?.getItem(memoryKey)||'null');
  if(saved&&Array.isArray(saved.items)&&saved.items.length===2)memory={enabled:saved.enabled!==false,items:saved.items};
 }catch{/* Storage may be unavailable. */}
 function storedLocation(index){
  const item=memory.items[index];
  return item?.location||item?.folder||item?.file||'';
 }
 function writeMemory(){
  try{window.localStorage?.setItem(memoryKey,JSON.stringify(memory));}
  catch{/* The current session can continue. */}
 }
 function saveSources(indices){
  if(returnToZip||!memory.enabled)return;
  for(const index of indices){
   const file=selectedPath(index)||null,folder=folders[index]?.directory||null;
   const location=folder||file||storedLocation(index);
   memory.items[index]=location?{file,folder,location}:null;
  }
  writeMemory();
 }

 const location=index=>field('location',index);
 const paste=index=>field('text',index);
 const hasSource=index=>Boolean(folders[index]||files[index]||modes[index]==='paste'||location(index).value||paste(index).value);
 const label=index=>modes[index]==='paste'?'貼上文字':files[index]?.name||'文字';
 const slot=index=>files[1-index]?.id==='local-1'?'local-2':'local-1';
 const selectedPath=index=>files[index]?.id.startsWith('local-')?files[index].location:'';
 const pendingPath=index=>modes[index]==='file'&&Boolean(location(index).value.trim())&&location(index).value!==selectedPath(index);
 const ready=()=>files.every((file,index)=>modes[index]==='paste'||Boolean(file&&!pendingPath(index)));
 const byBlock=()=>$('unit').value==='block';
 const targets=()=>byBlock()?result?.differences||[]:changedLines;

 function setError(error) {
  const message=error?.message?.replace(/^Error invoking remote method '[^']+': (?:Error: )?/,'')||'';
  $('error').textContent=message;
  $('error').hidden=!message;
 }

 function renderControls() {
  root.setAttribute('aria-busy',String(busy));
  const locked=busy||Boolean(editing);
  files.forEach((source,index)=>{
   const side=sides[index],fileMode=modes[index]==='file';
   const filename=$(side+'-name'),selected=$(side+'-path');
   filename.textContent=source?.name||'可拖放檔案至此';
   selected.textContent=source?.location||'';
   selected.title=selected.textContent;
   selected.hidden=!source;
   const remembered=field('remembered',index),previous=returnToZip?'':storedLocation(index);
   remembered.hidden=!previous||previous===source?.location||previous===folders[index]?.directory;
   remembered.querySelector('bdi').textContent=previous;
   field('file',index).hidden=!fileMode;
   field('paste',index).hidden=fileMode;
   field('file-mode',index).setAttribute('aria-pressed',String(fileMode));
   field('paste-mode',index).setAttribute('aria-pressed',String(!fileMode));
   for(const control of ['file-mode','paste-mode','location','text','pick'])field(control,index).disabled=busy;
   field('use',index).disabled=busy||!location(index).value.trim();
   field('pick-folder',index).disabled=busy;
   if(field('common',index))field('common',index).disabled=busy||isStagedReview();
   field('folder-file',index).disabled=busy||!folders[index]?.names.length;
  });
  $('clipboard-left').disabled=busy;
  $('clear-left').disabled=busy||!hasSource(0);
  $('settings').disabled=busy;
  const summary=$('log-summary');
  summary.disabled=busy||!result?.rows.length;
  summary.setAttribute('aria-pressed',String(logSummary));
  $('limits').hidden=Boolean(result);
  $('limits').textContent=isZipReview()?'ZIP 文字每側最多 8 MiB、50,000 行':localLimits;
  $('back').hidden=!returnToZip;$('back').textContent=reviewSession?.kind==='file'?'返回檔案比較':'返回 ZIP 工具';
  const compareHome=$('compare-home');if(compareHome)compareHome.hidden=Boolean(returnToZip||reviewSession);
  const workspaceMode=document.getElementById('text-workspace-mode');
  if(workspaceMode){workspaceMode.hidden=Boolean(returnToZip||reviewSession);workspaceMode.disabled=busy;}
  $('back').disabled=busy;
  root.dataset.zipReview=String(isZipReview());
  $('toggle-sources').hidden=$('swap').hidden=$('clear').hidden=Boolean(reviewSession);
  $('run').hidden=Boolean(reviewSession);
  $('run').disabled=locked||!ready();
  $('run').textContent=result?'重新比較':'比較';
  $('swap').disabled=locked||!ready();
  $('clear').disabled=locked||!sides.some((_,index)=>hasSource(index));
  const last=targets().length-1,label=byBlock()?'處差異':'差異行';
  $('prev').textContent='上一'+label;
  $('next').textContent='下一'+label;
  $('first').disabled=busy||activeChange===0;
  $('prev').disabled=busy||activeChange<1;
  $('next').disabled=busy||activeChange>=last;
  $('last').disabled=busy||activeChange>=last;
  $('current-detail').disabled=busy||activeChange<0;
  $('differences').hidden=last<0;
  $('unit').disabled=busy;
  const position=$('position'),positionText=positionLabel();
  if(position.textContent!==positionText)position.textContent=positionText;
  map.setAttribute('aria-valuemax',String(Math.max(1,last+1)));
  map.setAttribute('aria-valuenow',String(Math.max(1,activeChange+1)));
  map.setAttribute('aria-valuetext',positionText);
  const activeRow=targets()[activeChange];
  map.style.setProperty('--tc-map-active',activeRow===undefined?'transparent':'var(--accent)');
  map.style.setProperty('--tc-map-position',((activeRow||0)*100/Math.max(1,result?.rows.length||0))+'%');
  $('find-toggle').disabled=busy||!result?.rows.length;
  const readOnly=result?.readOnly;
  $('codecs').hidden=Boolean(isZipReview()||reviewSession?.kind==='standalone'||!files.some((file,i)=>file&&modes[i]==='file'));
  codecs.forEach((control,i)=>control.disabled=locked||!files[i]||modes[i]!=='file'||edits[i]!==null||Boolean(reviewSession?.dirty));
  const reason=(result?.largeText?'檔案超過 8 MiB，':'')+(result?.largeLines?'行數超過 50,000，':'');
  const warning=issueRows.length?issueRows.length+' 列含無效編碼（�），已標為差異。':
   result?.encodings.includes('big5')?'請核對中文及特殊字元。':'';
  $('warning').textContent=readOnly?reason+'唯讀 · 無法編輯或合併。'+warning:'';
  $('issue').hidden=!issueRows.length;
  $('issue').disabled=locked;
  $('edit').disabled=readOnly||busy||!result||Boolean(editing);
  $('edit').hidden=Boolean(reviewSession);
  $('review-start').hidden=Boolean(reviewSession||returnToZip);
  $('review-start').disabled=readOnly||locked||!result||!ready()||!api.startReview;
  $('three-start').hidden=$('review-start').hidden;
  $('three-start').disabled=$('review-start').disabled||modes.some((mode,i)=>mode!=='file'||edits[i]!==null);
  $('memory').hidden=Boolean(returnToZip);
  $('remember').checked=memory.enabled;
  $('remember').disabled=busy;
  $('comparison').dataset.editing=String(Boolean(editing));
  $('sources').inert=Boolean(editing||reviewSession);
  $('restore').disabled=locked||!ready();
  $('restore').hidden=Boolean(reviewSession)||!edits.some(value=>value!==null);
  for(const control of ['edit-run','editor-close'])$(control).disabled=busy;
  for(const index of [0,1])field('edit',index).readOnly=busy;
  $('display').disabled=busy||!result?.rows.length;
  $('ignore-eol').disabled=busy||Boolean(reviewSession);
  $('ignore-eol').setAttribute('aria-pressed',String(ignoreEol));
  $('wrap').disabled=busy;
  $('wrap').setAttribute('aria-pressed',String(wrap));
  renderReview();
 }

 function positionLabel() {
  const total=targets().length;
  if(!total)return '';
  const unit=byBlock()?'處':'行';
  return activeChange<0?'共 '+total+' '+unit:'第 '+(activeChange+1)+'／'+total+' '+unit;
 }

 function status() {
  if(busy)return '處理中…';
  if(result){
   const count=result.differences.length;
   const summary=count?'共 '+count+' 處差異，'+changedLines.length+' 個差異行。':'兩側的文字內容相同。';
   const stats=!reviewSession&&!returnToZip&&differenceSummary&&count?' '+reviewCounts(differenceSummary.counts)+'。':'';
   const encodings=result.encodings.map((encoding,index)=>edits[index]!==null?'暫存編輯':encoding?encoding.toUpperCase():'貼上文字');
   return summary+stats+' '+sideTitle(0)+' '+encodings[0]+'，'+sideTitle(1)+' '+encodings[1]+'。';
  }
  if(!$('error').hidden)return reviewSession?'比較未完成。'+label(0)+' ↔ '+label(1):'比較未完成。';
  if(files.some((_,index)=>pendingPath(index)))return '請按「使用路徑」載入輸入的位置。';
  return ready()?'來源已就緒。請按「比較」。':'請設定左右來源後比較。';
 }

 function update() {
  const summary=$('status'),message=status();
  if(summary.textContent!==message)summary.textContent=message;
  renderControls();
 }

 const element=(tag,text)=>{
  const node=document.createElement(tag);
  if(text!==undefined)node.textContent=text;
  return node;
 };
 const stripEnding=line=>line.replace(/[\r\n]+$/,'');
 const ending=line=>line.endsWith('\r\n')?'CRLF':line.endsWith('\n')?'LF':line.endsWith('\r')?'CR':'無換行';
 const sideTitle=index=>isZipReview()?(index?'右側 · 目標現有':'左側 · ZIP 新版'):(index?'右側':'左側');

 function showLogDetail(row,left,right) {
  const root=$('log-detail');
  root.replaceChildren();
  for(const [title,number,text] of [[sideTitle(0),row[0],left],[sideTitle(1),row[2],right]]){
   const section=element('section'),record=view.logRecord(text);
   section.append(element('h3',number?title+' · 第 '+number+' 行':title+' · 無對應行'),
    element('pre',number?(record?JSON.stringify(record,null,2):stripEnding(text)):''));
   if(record){
    const raw=element('details');
    raw.append(element('summary','查看原始文字'),element('pre',stripEnding(text)));
    section.append(raw);
   }
   root.append(section);
  }
  $('log-dialog').showModal();
 }
 function appendLine(row,number,line,changed,right,showEnding,single,segments,onDetail) {
  const added=isZipReview()?!right:right;
  const gutter=element('td',number?(changed?(added?'+ ':'− '):'')+number:'');
  const cell=element('td'),search=searches[Number(right)],hit=search.hits[search.active]===Number(row.dataset.index);
  if(changed)cell.className=!number?'text-compare-gap':single?(added?'text-compare-insert':'text-compare-delete'):'text-compare-change';
  if(hit)cell.classList.add('text-compare-find-hit');
  if(number&&logSummary&&!hit){
   const record=view.logRecord(line);
   const summary=element('p',record?view.logSummary(record)||'JSON 記錄':stripEnding(line).slice(0,180)||'空白行');
   summary.className='text-compare-log-summary';
   const detail=element('button','查看明細');
   detail.type='button';
   detail.className='btn btn-ghost';
   detail.id=row.id+(right?'-right-log':'-left-log');
   detail.setAttribute('aria-label','查看第 '+number+' 行的並排明細');
   detail.addEventListener('click',onDetail);
   cell.append(summary,detail);
  }else if(number){
   const content=stripEnding(line),truncated=content.length>4096;
   const match=hit?search.pattern?.exec(content):null;
   const start=match?Math.max(0,match.index-140):0,preview=content.slice(start,start+4096);
   const code=element('code');
   if(match){
    const mark=element('mark',match[0]);mark.className='text-compare-find-mark';
    const offset=match.index-start;
    code.append(element('span',(start?'…':'')+preview.slice(0,offset)),mark,
     element('span',preview.slice(offset+match[0].length)+(start+preview.length<content.length?'…':'')));
   }else if(segments)code.append(element('span',segments[0]),element('mark',segments[1]),element('span',segments[2]));
   else code.textContent=preview+(truncated?'…':'');
   code.dir='ltr';
   code.dataset.linePreview=truncated?'truncated':'';
   const detail=element('button','完整行');
   detail.className='btn btn-ghost text-compare-open-line';detail.type='button';detail.hidden=true;
   detail.id=row.id+(right?'-right-full':'-left-full');
   detail.setAttribute('aria-label','查看'+(right?'右側':'左側')+'第 '+number+' 行的並排內容');
   detail.addEventListener('click',onDetail);
   cell.append(code,detail);
   if(showEnding){
    const mark=element('span',ending(line));
    mark.className='text-compare-eol';
    cell.append(mark);
   }
  }else cell.setAttribute('aria-label','無對應行');
  if(number&&reviewSession&&changed){
   gutter.title='選取此差異區塊';
   gutter.classList.add('text-compare-edit-gutter');
   gutter.addEventListener('click',()=>selectDifference(byBlock()?changed-1:changedLines.indexOf(Number(row.dataset.index))));
  }else if(number&&!reviewSession&&!result?.readOnly){
   gutter.title='雙擊行號就地編輯';
   gutter.classList.add('text-compare-edit-gutter');
   gutter.addEventListener('dblclick',()=>openEditor(Number(right),number,Number(row.dataset.index)));
  }
  row.append(gutter,cell);
 }

 function markActive(row,index) {
  const selected=targets()[activeChange];
  const block=byBlock()?result?.rows[selected]?.[4]:null;
  const current=block?result.rows[index][4]===block:index===selected;
  row.classList.toggle('text-compare-current',current);
  row.setAttribute('aria-current',String(current));
  if(reviewSession&&!result?.readOnly&&result?.rows[index]?.[4]){
   const change=result.rows[index][4];
   const decision=decisionKey(reviewSession.decisions?.[change-1]);
   row.dataset.reviewChoice=decision||'';
   row.title='區塊 '+change+' · '+(reviewLabels()[decision]||'未決');
  }
 }

 function highlight() {
  for(const row of rowBody.children){
   if(row.dataset.index!==undefined)markActive(row,Number(row.dataset.index));
  }
 }

 function resultRow([leftNumber,left,rightNumber,right,change],index) {
  const row=element('tr');
  row.id='text-compare-row-'+index;
  row.dataset.index=String(index);
  if(issueSet.has(index))row.dataset.encodingIssue='true';
  row.dataset.changed=String(Boolean(change));
  const showEnding=Boolean(change&&leftNumber&&rightNumber&&ending(left)!==ending(right)&&stripEnding(left)===stripEnding(right));
  const segments=change&&leftNumber&&rightNumber&&!logSummary?view.inlineDifference(stripEnding(left),stripEnding(right)):null;
  const detail=()=>showLogDetail(result.rows[index],left,right);
  appendLine(row,leftNumber,left,change,false,showEnding,!rightNumber,segments?.[0],detail);
  appendLine(row,rightNumber,right,change,true,showEnding,!leftNumber,segments?.[1],detail);
  markActive(row,index);
  return row;
 }

 function foldRow(gap) {
  const row=element('tr'),cell=element('td'),count=gap.end-gap.start;
  row.className='text-compare-fold';
  cell.colSpan=4;
  const button=element('button',(gap.expanded?'收合':'展開')+' '+count.toLocaleString()+' 行相同內容');
  button.id='text-compare-fold-'+gap.start;
  button.type='button';
  button.className='btn btn-ghost';
  button.setAttribute('aria-expanded',String(gap.expanded));
  button.setAttribute('aria-label',button.textContent+'（左側第 '+result.rows[gap.start][0]+' 至 '+result.rows[gap.end-1][0]+' 行）');
  button.addEventListener('click',()=>{
   if(busy)return;
   if(gap.expanded)expandedGaps.delete(gap.start);
   else expandedGaps.add(gap.start);
   renderResults(gap);
  });
  cell.append(button);
  row.append(cell);
  return row;
 }

 function renderResults(anchor) {
  const rows=result?.rows||[];
  const mode=$('display').value;
  const indices=mode==='context'?view.contextRows(rows.length,changedLines,expandedGaps):
   mode==='changes'?changedLines:rows.length?(allIndices??=rows.map((_,index)=>index)):[];
  for(const [index,side] of sides.entries()){
   const column=$(side+'-column');
   column.textContent=sideTitle(index)+' · '+label(index)+(edits[index]===null?'':'（已編輯）');
   column.title=(modes[index]==='file'&&files[index]?.location)||column.textContent;
  }
  $('table').setAttribute('aria-rowcount',String(indices.length+1));
  $('empty').hidden=indices.length>0;
  $('empty').textContent=!result?'比較後會在這裡顯示左右行號與差異。':rows.length?'目前沒有可顯示的差異。':'兩側都是空白內容。';
  viewport.hidden=!indices.length;
  $('stage').hidden=viewport.hidden||Boolean(editing);
  map.hidden=!changedLines.length;
  $('result-resize').hidden=$('stage').hidden||$('sources').hidden;
  scrolling.set(rows,indices,{...prefs,wrap,logSummary},anchor);
 }

 function resetResult() {
  issueRows=[];issueSet.clear();issueIndex=-1;
  result=null;
  differenceSummary=null;
  changedLines=[];
  allIndices=null;
  expandedGaps.clear();
  activeChange=-1;
  searches.forEach((_,index)=>scanFind(index));
  showFind(false);
  $('bands').replaceChildren();
  renderResults();
 }

 async function compare(next=edits,preserve=false) {
  if(!preserve)resetResult();
  const sources=files.map((file,index)=>next[index]!==null?{text:next[index]}:modes[index]==='paste'?{text:paste(index).value}:file.id);
  let comparison;
  try{comparison=await api.compare(sources,ignoreEol,isZipReview()?undefined:codecs.map(c=>c.value||'auto'));}
  catch(error){if(!preserve){showSources(!reviewSession);$('empty').hidden=true;};throw error;}
  if(preserve)resetResult();
  installComparison(comparison,next);
 }
 function installComparison(comparison,next=edits){
  // Values crossing contextBridge can be frozen. Rebuild omitted cells locally.
  result=comparison.compact?{...comparison,compact:false,rows:comparison.rows.map(row=>
   row[3]===null?[row[0],row[1],row[2],row[1],row[4]]:row)}:comparison;
  if(result.issues?.some(lines=>lines.length)){
   const [left,right]=result.issues.map(lines=>new Set(lines));
   result.rows.forEach(([l,,r],i)=>{
    if(left.has(l)||right.has(r)){
     issueSet.add(i);
     issueRows.push({i,label:[left.has(l)&&'左側第 '+l+' 行',right.has(r)&&'右側第 '+r+' 行'].filter(Boolean).join('、')});
    }
   });
   if(issueRows.length)$('issue').textContent='跳至'+issueRows[0].label;
  }
  edits[0]=next[0];edits[1]=next[1];
  result.rows.forEach((row,index)=>{if(row[4])changedLines.push(index);});
  // Bound read-only previews hide merge controls and never use block metadata.
  differenceSummary=reviewSession&&result.readOnly?null:merge?.summary(result)||null;
  if(reviewSession){
   const saved=reviewSession.saved;
   reviewSession.summary=differenceSummary;
   reviewSession.decisions=result.readOnly?[]:saved?.choices?.length===result.differences.length?[...saved.choices]:result.differences.map(()=>null);
   reviewSession.whole=saved?.whole||null;
   reviewSession.customText=saved?.manual?saved.customText:undefined;
   if(result.threeWay){
    reviewSession.decisions=result.threeWay.blocks.map(block=>block.suggested);
    if(!result.differences.length)reviewSession.whole='incoming';
   }
   if(result.differences.length)activeChange=result.threeWay?Math.max(0,reviewSession.decisions.indexOf(null)):0;
  }
  const bands=view.differenceMap(result.rows,changedLines);
  $('bands').replaceChildren(...Array.from(bands,kind=>{
   const band=element('span');band.dataset.kind=String(kind);return band;
  }));
  if(reviewSession||prefs.autoFocusResults)showSources(false);
  renderResults(reviewSession?result.differences[activeChange]:undefined);
  $('comparison').scrollIntoView({block:'nearest'});
  if(prefs.autoFocusResults&&document.activeElement===document.body)$('comparison-title').focus({preventScroll:true});
 }

 function setNotice(text=''){
  $('output-notice').textContent=text;
  $('output-notice').hidden=!text;
 }
 async function run(task) {
  if(busy)return;
  busy=true;
  setError(null);
  setNotice();
  update();
  try{await task();}
  catch(error){setError(error);}
  finally{busy=false;update();}
 }

 function setFile(index,source) {
  codecs[index].value='auto';
  files[index]=source;
  edits[index]=null;
  modes[index]='file';
  location(index).value=selectedPath(index);
 }

 function renderFolder(index) {
  const folder=folders[index],picker=field('folder-file',index);
  field('folder-panel',index).hidden=!folder;
  picker.replaceChildren();
  if(!folder)return;
  const status=field('folder-status',index);
  status.textContent=folder.directory+(folder.truncated?' · 只檢查前 2,000 個項目':'')
   +(folder.names.length?'':' · 沒有可用檔案');
  status.title=folder.directory;
  const placeholder=element('option','選擇檔案');
  placeholder.value='';
  picker.append(placeholder);
  for(const name of folder.names){
   const option=element('option',name);
   option.value=name;
   picker.append(option);
  }
  picker.value=files[index]?.name||'';
 }
 function clearFolder(index) {
  folders[index]=null;
  renderFolder(index);
 }
 function clearSide(index,resetFolder=true) {
  if(resetFolder)clearFolder(index);
  setFile(index,null);
  paste(index).value='';
 }

 function onFilesSelected() {
  if(modes.every(mode=>mode==='file')&&ready())return compare();
  resetResult();
 }
 function selectFolder(index,folder){
  clearSide(index,false);
  folders[index]=folder;
  renderFolder(index);
  saveSources([index]);
  resetResult();
 }

 function select(index,usePath) {
  return run(async()=>{
   const entry=location(index).value;
   const picked=await (usePath?api.usePath(slot(index),entry,sides[index],folders[1-index]?.id):
    api.pick(slot(index),entry.trim()||folders[index]?.directory||storedLocation(index)));
   if(!picked)return;
   if(picked.directory)return selectFolder(index,picked);
   clearFolder(index);
   setFile(index,picked);saveSources([index]);
   await onFilesSelected();
  });
 }

 function editInputs(index) {
  edits[index]=null;
  setError(null);
  if(result)resetResult();
  update();
 }

 for(const [index] of sides.entries()){
  const common=field('common',index);
  if(common&&window.fileCompareAPI){
   common.addEventListener('focus',async()=>{
    try{
     const locations=await window.fileCompareAPI.command('locations');
     common.replaceChildren(new Option('常用位置…',''),...window.locationOptions(locations,{key:x=>x.path}));
    }catch{common.value='';}
   });
   common.addEventListener('change',()=>run(async()=>{
    const folder=common.value;common.value='';
    if(!folder||isStagedReview())return;
    const picked=await api.folder(sides[index],folders[1-index]?.id,folder);
    if(picked)selectFolder(index,picked);
   }));
  }
  field('pick',index).addEventListener('click',()=>select(index,false));
  field('pick-folder',index).addEventListener('click',()=>run(async()=>{
   const picked=await api.folder(sides[index],folders[1-index]?.id,folders[index]?.directory||selectedPath(index)||storedLocation(index));
   if(picked)selectFolder(index,picked);
  }));
  field('folder-file',index).addEventListener('change',()=>run(async()=>{
   const picker=field('folder-file',index);
   if(!picker.value){clearSide(index,false);saveSources([index]);resetResult();return;}
   let source;
   try{source=await api.folderFile(folders[index].id,picker.value,slot(index));}
   catch(error){picker.value=files[index]?.name||'';throw error;}
   setFile(index,source);saveSources([index]);
   await onFilesSelected();
  }));
  field('location-form',index).addEventListener('submit',event=>{
   event.preventDefault();
   if(location(index).value.trim())return select(index,true);
  });
  for(const mode of ['file','paste'])field(mode+'-mode',index).addEventListener('click',()=>{
   if(modes[index]===mode)return;
   modes[index]=mode;
   editInputs(index);
   (mode==='file'?location(index):paste(index)).focus();
  });
  for(const input of [location(index),paste(index)])input.addEventListener('input',()=>editInputs(index));
 }
 $('clipboard-left').addEventListener('click',async()=>{
  let pasted=false;
  await run(async()=>{
   const text=await api.readClipboard();
   if(!text)throw Error('剪貼簿沒有可貼上的文字。');
   const input=paste(0),start=input.selectionStart??input.value.length,end=input.selectionEnd??start;
   if(modes[0]==='paste'){
    input.value=input.value.slice(0,start)+text+input.value.slice(end);
    input.setSelectionRange?.(start+text.length,start+text.length);
   }else input.value=text;
   modes[0]='paste';
   edits[0]=null;
   resetResult();
   pasted=true;
  });
  if(pasted)paste(0).focus();
 });
 $('clear-left').addEventListener('click',()=>{
  if(busy)return;
  clearSide(0);saveSources([0]);
  editInputs(0);
  location(0).focus();
 });
 codecs.forEach(control=>control.addEventListener('change',()=>{
  if(!control.disabled&&ready())return run(()=>compare());
 }));
 $('issue').addEventListener('click',()=>{
  if(busy||!issueRows.length)return;
  issueIndex=(issueIndex+1)%issueRows.length;
  const {i,label}=issueRows[issueIndex];
  $('display').value='all';
  renderResults(i);
  selectDifference(targets().indexOf(byBlock()?result.differences[result.rows[i][4]-1]:i));
  scrolling.jump(i,true);
  $('issue').textContent=label+'（'+(issueIndex+1)+'／'+issueRows.length+'）'+(issueRows.length>1?' · 下一異常':'');
 });
 $('run').addEventListener('click',()=>{if(ready())return run(compare);});
 $('swap').addEventListener('click',()=>run(()=>{
  [codecs[0].value,codecs[1].value]=[codecs[1].value,codecs[0].value];
  folders.reverse();
  files.reverse();
  modes.reverse();
  edits.reverse();
  for(const input of [location,paste]){
   const value=input(0).value;
   input(0).value=input(1).value;
   input(1).value=value;
  }
  sides.forEach((_,index)=>renderFolder(index));
  if(!returnToZip&&memory.enabled){memory.items.reverse();writeMemory();}
  return compare();
 }));
 $('clear').addEventListener('click',()=>run(()=>{
  sides.forEach((_,index)=>clearSide(index));saveSources([0,1]);
  showSources(true);
  resetResult();
 }));
 function beginReview(options){
  root.dataset.fileReview=String(options.kind==='file');
  $('review-locations').open=false;
  reviewSession={...options,previousUnit:$('unit').value,previousIgnoreEol:ignoreEol,
   previousLogSummary:logSummary,previousDisplay:$('display').value,previousSources:!$('sources').hidden,decisions:[]};
  $('unit').value='block';
  $('display').value='all';
  ignoreEol=false;
  logSummary=false;
  for(const prefix of ['review-all-','review-']){
   const first=$(prefix+(isZipReview()?'current':'incoming')),second=$(prefix+(isZipReview()?'incoming':'current'));
   first.parentElement.insertBefore(first,second);
  }
  showSources(false);
 }
 function endReview(){
  if(!reviewSession)return;
  root.dataset.fileReview='false';
  const standalone=reviewSession.kind==='standalone';
  if(standalone&&reviewSession.token)void api.endReview?.(reviewSession.token)?.catch(()=>{});
  $('unit').value=reviewSession.previousUnit;
  ignoreEol=reviewSession.previousIgnoreEol;
  logSummary=reviewSession.previousLogSummary;
  if(standalone){
   $('display').value=reviewSession.previousDisplay;
   showSources(reviewSession.previousSources);
  }
  reviewSession=null;
 }
 function canDiscardReview(){
  return !reviewSession?.dirty||typeof window.confirm!=='function'||window.confirm('本次合併選擇或文字尚未'+(isStagedReview()?'暫存':'輸出')+'，離開後會捨棄這些變更。要繼續嗎？');
 }
 function startStandaloneReview(threeWay=false){
  if(result?.readOnly||busy||editing||returnToZip||reviewSession||!result||!ready()||!api.startReview)return;
  return run(async()=>{
   const sources=files.map((file,index)=>{
    if(edits[index]!==null)return {text:edits[index],...(modes[index]==='file'&&file?{targetId:file.id}:{})};
    return modes[index]==='paste'?{text:paste(index).value}:file.id;
   });
   const opened=await api.startReview(sources,threeWay);
   if(opened.canceled)return;
   beginReview({kind:'standalone',basePath:opened.basePath,token:opened.token,destinations:opened.destinations});
   resetResult();
   installComparison(opened.result);
  });
 }
 $('review-start').addEventListener('click',()=>startStandaloneReview());
 $('three-start').addEventListener('click',()=>startStandaloneReview(true));
 $('review-exit').addEventListener('click',()=>{
  if(busy||!reviewSession||isStagedReview()||!canDiscardReview())return;
  endReview();
  return run(()=>compare());
 });
 function leaveZip(){
  if(returnToZip?.()){
   returnToZip=null;
   resetResult();
   endReview();
   restoreOnOpen=true;
   renderControls();
  }
 }
 $('back').addEventListener('click',leaveZip);
 function showSources(visible) {
  $('sources').hidden=!visible;
  root.dataset.sources=visible?'visible':'collapsed';
  $('result-resize').hidden=!visible||$('stage').hidden;
  const button=$('toggle-sources');
  button.setAttribute('aria-expanded',String(visible));
  button.textContent=visible?'隱藏來源':'顯示來源';
 }
 $('toggle-sources').addEventListener('click',()=>showSources($('sources').hidden));
 $('settings').addEventListener('click',()=>window.settingsUI?.openCategory('text-compare'));
 function activate(){
  syncSettings();
  if(openingZip||busy)return;
  if(returnToZip){returnToZip=null;endReview();restoreOnOpen=true;}
  if(refreshAfterReview){
   refreshAfterReview=false;
   if(ready())return run(()=>compare());
  }
  if(!restoreOnOpen)return;
  restoreOnOpen=false;
  if(result||files.some(file=>file?.id&&!file.id.startsWith('local-'))){
   if(editing)closeEditor(false);
   sides.forEach((_,index)=>clearSide(index));
   resetResult();showSources(true);
  }
  if(!memory.enabled||!memory.items.some(item=>item?.file||item?.folder)||!api.restoreSources){update();return;}
  return run(async()=>{
   const restored=await api.restoreSources(memory.items);
   for(const [index,{file,folder}] of restored.entries()){
    setFile(index,file);folders[index]=folder;renderFolder(index);
   }
   showSources(true);
   if(restored.some(item=>item.unavailable))setError(Error('部分記住的來源已移動、刪除或無法開啟，請重新選取。'));
  });
 }
 function open() {
  if(!window.favoritesUI.show('text-compare'))return false;
  activate();
  $('title').focus();
  return true;
 }
 $('remember').addEventListener('change',()=>{
  memory.enabled=$('remember').checked;
  if(memory.enabled)saveSources([0,1]);
  else {memory.items=[null,null];writeMemory();}
  renderControls();
 });

 document.getElementById('tab-text-compare').addEventListener('click',()=>window.fileCompareUI?window.fileCompareUI.open():open());
 $('compare-home')?.addEventListener('click',()=>window.fileCompareUI?.open());

 const reviewRange=range=>range.length?range[0]===range[1]?String(range[0]):range[0]+'–'+range[1]:'無對應行';
 const reviewCounts=counts=>[(isZipReview()?'新增':'左側獨有')+' '+counts.added+' 行',(isZipReview()?'刪除':'右側獨有')+' '+counts.removed+' 行','修改 '+counts.modified+' 行',...(counts.ending?['換行 '+counts.ending+' 行']:[])].join(' · ');
 const reviewBlock=()=>result?.rows[targets()[activeChange]]?.[4]-1;
 function reviewReady(){
  return Boolean(!result?.readOnly&&reviewSession&&result&&(reviewSession.decisions.length?reviewSession.decisions.every(Boolean):reviewSession.whole));
 }
 function renderReview(){
  $('review').hidden=!reviewSession||!result||Boolean(result?.readOnly);
  if($('review').hidden){$('review-preview').disabled=true;return;}
  const zip=isZipReview(),staged=isStagedReview(),labels=reviewLabels();
  const available=Boolean(result&&reviewSession.summary),summary=reviewSession.summary;
  const remaining=reviewSession.decisions.filter(choice=>!choice).length;
  $('review-title').textContent=result?.threeWay?'三方合併 · 逐段審查':zip?'ZIP 更新 · 逐段審查':'逐段審查與合併';
  const source=zip?reviewSession.path||files[1]?.location||'':sides.map((_,index)=>sideTitle(index)+'：'+(modes[index]==='file'?files[index]?.location||label(index):'貼上文字')).join(' · ');
  const file=reviewSession.kind==='file'||Boolean(result?.threeWay);
  $('review-locations').hidden=!file;
  $('review-source').hidden=file;
  $('review-source').textContent=file?'':source;
  $('review-path').textContent=file?source+(reviewSession.basePath?' · 唯讀基準：'+reviewSession.basePath:''):'';
  $('review-names').textContent=label(0)+' ↔ '+label(1)+(reviewSession.basePath?' · 基準：'+reviewSession.basePath.split(/[\\/]/).pop():'')+' · 完整路徑';
  $('review-names').title=source;
  const progress=reviewSession.decisions.length?'未決 '+remaining+'／'+reviewSession.decisions.length+' 區塊':reviewSession.whole?labels[reviewSession.whole]:'請選擇要保留的來源';
  $('review-summary').textContent=available?(summary.blocks.length?(zip?'ZIP 變更：':'')+reviewCounts(summary.counts):zip?'文字相同，檔案位元組可能因編碼或 BOM 而不同。':'文字相同，仍可選擇來源輸出。')+' · '+progress+(reviewSession.dirty?' · 尚未'+(staged?'暫存':'輸出'):reviewSession.saved?' · 已暫存審查':reviewSession.exported?' · 已輸出':''):'讀取原始比較內容…';
  if(result?.threeWay){
   const {blocks,shared}=result.threeWay;
   const conflicts=blocks.filter(b=>!b.suggested).length;
   $('review-summary').textContent='單側變更 '+(blocks.length-conflicts)+' · 雙側相同修改 '+shared+' · 衝突 '+conflicts+' · '+progress+(reviewSession.dirty?' · 尚未輸出':'');
  }
  if(!zip&&reviewSession.customText!==undefined)$('review-summary').textContent+=' · 已自訂全文（更改區塊會重建）';
  const index=reviewBlock(),block=available?summary.blocks[index]:null,choice=decisionKey(reviewSession.decisions[index]);
  $('review-block').hidden=!available||!summary.blocks.length;
  $('review-active').textContent=block?'區塊 '+(index+1)+'／'+summary.blocks.length+' · '+(zip?'ZIP':'左側')+'行號 '+reviewRange(block.incoming)+' · '+(zip?'現有':'右側')+'行號 '+reviewRange(block.current)+' · '+(labels[choice]||'未決')+' · '+reviewCounts(block.counts):'選取差異區塊';
  const origin=result?.threeWay?.blocks[index];
  $('three-edit').hidden=!origin;
  $('three-edit').disabled=busy||!origin;
  if(origin)$('review-active').textContent=(origin.suggested?'單側變更 · 建議'+labels[origin.suggested]:'衝突')+' · '+$('review-active').textContent;
  for(const action of ['current','incoming','both']){
   $('review-'+action).textContent=labels[action]+(action==='both'?(zip?'（現有在前）':'（左側在前）'):'');
   $('review-'+action).disabled=busy||!block;
   $('review-'+action).setAttribute('aria-pressed',String(choice===action));
  }
  $('review-unresolve').disabled=busy||!block||!choice;
  $('review-next').disabled=busy||!remaining;
  $('review-both').title=zip?'現有區塊在前，ZIP 區塊在後':'左側區塊在前，右側區塊在後';
  $('review-all-current').textContent='全部'+labels.current;
  $('review-all-incoming').textContent='全部'+labels.incoming;
  $('review-all-current').disabled=$('review-all-incoming').disabled=$('review-reset').disabled=busy||!available;
  $('review-unstore').hidden=!staged||!reviewSession.saved;
  $('review-unstore').disabled=busy;
  $('review-exit').hidden=staged;
  $('review-exit').disabled=busy;
  $('review-preview').disabled=busy||!reviewReady();
  $('review-save').hidden=!staged;$('review-save').textContent=zip?'暫存並返回 ZIP':'暫存並返回檔案比較';
  $('review-save').disabled=$('review-close').disabled=busy;
  for(const action of ['copy','save-as']) {
   $('review-'+action).hidden=staged;
   $('review-'+action).disabled=busy;
  }
  for(const [index,side] of sides.entries()){
   const button=$('review-save-'+side),destination=reviewSession.destinations?.[index];
   button.hidden=staged;
   button.disabled=busy||!destination;
   button.title=destination||'此側沒有可儲存的本機來源檔案';
  }
  $('review-text').readOnly=busy;
 }
 function jumpUnresolved(after){
  const decisions=reviewSession.decisions;
  let next=decisions.findIndex((choice,index)=>!choice&&index>after);
  if(next<0)next=decisions.indexOf(null);
  if(next>=0)selectDifference(byBlock()?next:changedLines.indexOf(result.differences[next]));
 }
 function reviewChanged(){
  reviewSession.customText=undefined;
  reviewSession.dirty=true;
  highlight();update();
 }
 function chooseBlock(choice){
  const index=reviewBlock();
  if(result?.readOnly||busy||!reviewSession?.summary?.blocks[index])return;
  if(reviewSession.decisions[index]!==choice){
   reviewSession.decisions[index]=choice;
   reviewChanged();
  }
  if(choice)jumpUnresolved(index);
 }
 function chooseAll(choice){
  if(result?.readOnly||busy||!reviewSession||!result)return;
  reviewSession.decisions=reviewSession.decisions.map(()=>choice);
  reviewSession.whole=reviewSession.decisions.length?null:choice;
  reviewChanged();
  if(!choice&&reviewSession.decisions.length)jumpUnresolved(-1);
 }
 $('three-edit').addEventListener('click',()=>{
  const i=reviewBlock(),origin=result?.threeWay?.blocks[i];
  if(busy||!origin)return;
  $('three-location').textContent='共同基準（唯讀） · '+(origin.base?'第 '+origin.start+' 行起':'插入位置，基準無內容');
  $('three-base').value=origin.base;
  $('three-text').value=reviewSession.decisions[i]?.text??origin.base;
  $('three-dialog').showModal();
 });
 $('three-cancel').addEventListener('click',()=>$('three-dialog').close());
 $('three-select').addEventListener('click',()=>{
  $('three-dialog').close();
  chooseBlock({text:$('three-text').value});
 });
 for(const choice of ['current','incoming','both'])$('review-'+choice).addEventListener('click',()=>chooseBlock(choice));
 $('review-unresolve').addEventListener('click',()=>chooseBlock(null));
 $('review-next').addEventListener('click',()=>{if(!busy&&reviewSession)jumpUnresolved(reviewBlock());});
 $('review-all-current').addEventListener('click',()=>chooseAll('current'));
 $('review-all-incoming').addEventListener('click',()=>chooseAll('incoming'));
 $('review-reset').addEventListener('click',()=>chooseAll(null));
 function reviewError(error){
  $('review-error').textContent=error?.message?.replace(/^Error invoking remote method '[^']+': (?:Error: )?/,'')||'';
  $('review-error').hidden=!error;
 }
 function openReviewPreview(){
  if(busy||!reviewReady())return;
  const zip=isZipReview(),staged=isStagedReview(),labels=reviewLabels();
  let draft;
  try{draft=merge.compose(result,reviewSession.decisions,reviewSession.whole,!zip);}
  catch(error){setError(error);return;}
  const text=reviewSession.customText??draft.text;
  $('review-text').value=text;
  reviewSession.previewText=$('review-text').value;
  $('review-check').hidden=reviewSession.kind!=='file';
  $('review-edited').hidden=true;
  $('review-edited').textContent='';
  const decisions=reviewSession.decisions.reduce((counts,choice)=>{counts[decisionKey(choice)]++;return counts;},{current:0,incoming:0,both:0,custom:0});
  const description=draft.whole?labels[draft.whole]:'逐段合併（'+labels.incoming+' '+decisions.incoming+'、'+labels.current+' '+decisions.current+'、保留兩者 '+decisions.both+(decisions.custom?'、自訂 '+decisions.custom:'')+' 個區塊）';
  $('review-preview-info').textContent=(zip?(reviewSession.path||files[1].location)+' · ':'')+description+(reviewSession.customText!==undefined?' · 已自訂全文':'')+(staged?'。暫存後仍須返回'+(zip?' ZIP 工具':'檔案比較')+'確認套用。':'。選擇下方輸出方式。');
  $('review-hint').textContent=staged?'可直接修正合併全文。暫存不寫入原檔，輸出時保留選定目標的編碼及首個換行格式；保留兩者時請核對是否有重複程式碼或設定。':'可直接修正合併全文。另存新檔使用 UTF-8；儲存至指定側保留該檔編碼及 BOM，寫入前確認並備份。手動編輯的換行依指定側或左側優先調整。';
  reviewError(null);
  reviewOutputStatus();
  $('review-dialog').showModal();
 }
 $('review-preview').addEventListener('click',openReviewPreview);
 $('review-close').addEventListener('click',()=>{if(!busy)$('review-dialog').close();});
 $('review-dialog').addEventListener('cancel',event=>{if(busy)event.preventDefault();});
 $('review-dialog').addEventListener('close',()=>{
  if(reviewSession?.kind==='standalone'&&$('review-text').value!==reviewSession.previewText){
   reviewSession.customText=$('review-text').value;reviewSession.dirty=true;update();
  }
  $('review-text').value='';reviewError(null);reviewOutputStatus();
 });
 $('review-save').addEventListener('click',async()=>{
  if(busy||!reviewReady()||!isStagedReview())return;
  let saved=false;
  await run(async()=>{
   const text=$('review-text').value;
   const customText=text===reviewSession.previewText?reviewSession.customText:text;
   try{
    await reviewSession.stage({choices:reviewSession.decisions,whole:reviewSession.whole,...(customText===undefined?{}:{customText})});
    reviewSession.dirty=false;
    $('review-dialog').close();saved=true;
   }catch(error){reviewError(error);}
  });
  if(saved)leaveZip();
 });
 $('review-unstore').addEventListener('click',async()=>{
  if(busy||!reviewSession?.saved)return;
  let saved=false;
  await run(async()=>{await reviewSession.stage({reset:true});reviewSession.dirty=false;saved=true;});
  if(saved)leaveZip();
 });
 function reviewOutputStatus(message=''){
  $('review-output-status').textContent=message;
  $('review-output-status').hidden=!message;
 }
 function editNotice(message){
  $('review-edited').hidden=false;
  $('review-edited').textContent=message;
 }
 // Compare on request only. Avoid scanning large drafts while the IME is composing.
 $('review-check').addEventListener('click',()=>{
  if(busy||reviewSession?.kind!=='file')return;
  const before=reviewSession.previewText,after=$('review-text').value;
  if(before===after)return editNotice('與開啟預覽時相同');
  let line=1;
  for(let i=0;before[i]===after[i];i++)if(before[i]==='\n')line++;
  editNotice('首處修改在第 '+line+' 行 · 尚未暫存');
 });
 $('review-text').addEventListener('input',()=>{
  if(reviewSession?.kind==='file')editNotice('已編輯 · 尚未暫存，返回審查會捨棄本次編輯');
  if(reviewSession?.kind==='standalone'){reviewSession.dirty=true;reviewOutputStatus();}
 });
 async function outputReview(action){
  if(busy||!reviewReady()||isStagedReview())return;
  return run(async()=>{
   const text=$('review-text').value;
   const customText=text===reviewSession.previewText?reviewSession.customText:text;
   let saved;
   reviewError(null);reviewOutputStatus();
   try{
    saved=await api.reviewOutput(reviewSession.token,action,{choices:reviewSession.decisions,whole:reviewSession.whole,...(customText===undefined?{}:{customText})});
   }catch(error){reviewError(error);return;}
   if(saved.canceled)return;
   reviewSession.customText=customText;
   reviewSession.previewText=text;
   reviewSession.dirty=false;reviewSession.exported=true;
   const message=saved.copied?'已複製合併文字。':(saved.unchanged?'檔案內容相同：':'已儲存：')+saved.path+(saved.backup?'\n原檔備份：'+saved.backup:'');
   setNotice(message);
   if(action==='left'||action==='right'){
    const index=action==='left'?0:1;
    edits[index]=null;
    const next=[...edits];
    endReview();$('review-dialog').close();
    await compare(next);
   }else reviewOutputStatus(message);
  });
 }
 for(const [id,action] of [['copy','copy'],['save-as','save-as'],['save-left','left'],['save-right','right']])
  $('review-'+id).addEventListener('click',()=>outputReview(action));

 function errorInEditor(error){
  const status=$('edit-error');
  status.textContent=(error?.message||'').replace(/^Error invoking remote method '[^']+': (?:Error: )?/,'');
  status.hidden=!error;
 }
 function openEditor(side=0,line=1,anchor=visibleRow){
  if(result?.readOnly)return;
  if(reviewSession){openReviewPreview();return;}
  if(busy||!result||editing)return;
  editingRow=anchor;
  const texts=[[],[]];
  for(const [leftNumber,left,rightNumber,right] of result.rows){
   if(leftNumber)texts[0].push(left);
   if(rightNumber)texts[1].push(right);
  }
  editing=texts.map((lines,index)=>{
   const input=field('edit',index),original=lines.join('');
   field('edit-name',index).textContent=(index?'右側':'左側')+' · '+label(index);
   input.value=original;
   const endings=new Set(lines.map(line=>line.match(/\r\n|[\r\n]$/)?.[0]).filter(Boolean));
   const start=index===side?lines.slice(0,line-1).join('').replace(/\r\n?/g,'\n').length:0;
   return {normalized:original.replace(/\r\n?/g,'\n'),ending:endings.size===1?[...endings][0]:'\n',start};
  });
  errorInEditor(null);editor.hidden=false;
  $('stage').hidden=true;showFind(false);$('result-resize').hidden=true;
  update();
  const input=field('edit',side),start=editing[side].start;
  input.focus();input.setSelectionRange?.(start,start);
  if(start){
   const lineHeight=parseFloat(window.getComputedStyle?.(input).lineHeight)||20;
   input.scrollTop=Math.max(0,(line-3)*lineHeight);
  }
 }
 function closeEditor(restoreFocus=true){
  editing=null;editor.hidden=true;
  for(const index of [0,1])field('edit',index).value='';
  $('stage').hidden=viewport.hidden;
  $('result-resize').hidden=$('stage').hidden||$('sources').hidden;
  update();
  if(restoreFocus){
   scrolling.jump(editingRow,true);
   viewport.focus({preventScroll:true});
  }
 }
 function commitEdit(event){
  event?.preventDefault();
  if(!editing||busy)return;
  const next=editing.map(({normalized,ending},index)=>{
   const text=field('edit',index).value.replace(/\r\n?/g,'\n');
   return text===normalized?edits[index]:text.replace(/\n/g,ending);
  });
  if(next.every((text,index)=>text===edits[index])){closeEditor();return;}
  errorInEditor(null);
  return run(async()=>{
   try{await compare(next,true);closeEditor();}
   catch(error){errorInEditor(error);}
  });
 }
 $('edit').addEventListener('click',()=>openEditor());
 $('restore').addEventListener('click',()=>run(()=>compare([null,null],true)));
 $('editor-form').addEventListener('submit',commitEdit);
 $('editor-close').addEventListener('click',()=>{if(!busy)closeEditor();});
 editor.addEventListener('keydown',event=>{
  if(event.isComposing)return;
  if(event.key==='Escape'&&!busy){event.preventDefault();closeEditor();}
  if((event.ctrlKey||event.metaKey)&&event.key==='Enter')commitEdit(event);
 });

 function selectDifference(index) {
  const target=targets()[index];
  if(target===undefined||busy)return;
  activeChange=index;
  scrolling.jump(target);
  highlight();
  update();
 }
 function showMapViewport(first,last) {
  visibleRow=first;
  const total=Math.max(1,result?.rows.length||0),indicator=$('map-window');
  indicator.style.setProperty('top',first*100/total+'%');
  indicator.style.setProperty('height',(last-first+1)*100/total+'%');
 }
 let mapDrag=null,skipMapClick=false;
 function mapRow(y,rect){return Math.max(0,Math.min(result.rows.length-1,Math.floor((y-rect.top)*result.rows.length/rect.height)));}
 map.addEventListener('pointerdown',event=>{
  if(event.button!==0||busy||!result)return;
  const rect=map.getBoundingClientRect(),thumb=$('map-window').getBoundingClientRect();
  if(!rect.height)return;
  skipMapClick=false;
  mapDrag={id:event.pointerId,rect,start:event.clientY,delta:event.clientY>=thumb.top&&event.clientY<=thumb.bottom?event.clientY-thumb.top:0,moved:false};
  map.focus({preventScroll:true});
  map.setPointerCapture(event.pointerId);
 });
 function dragMap(event){
  if(mapDrag?.id!==event.pointerId||!result)return;
  if(!mapDrag.moved&&Math.abs(event.clientY-mapDrag.start)<3)return;
  mapDrag.moved=true;skipMapClick=true;
  scrolling.jump(mapRow(event.clientY-mapDrag.delta,mapDrag.rect),true);
 }
 map.addEventListener('pointermove',dragMap);
 map.addEventListener('pointerup',event=>{dragMap(event);mapDrag=null;});
 for(const name of ['pointercancel','lostpointercapture'])map.addEventListener(name,()=>{mapDrag=null;});
 map.addEventListener('click',event=>{
  if(skipMapClick){skipMapClick=false;return;}
  const rect=map.getBoundingClientRect();
  if(rect.height&&result&&!busy)selectDifference(view.nearestDifference(targets(),mapRow(event.clientY,rect)));
 });
 map.addEventListener('keydown',event=>{
  const last=targets().length-1;
  const position={ArrowUp:Math.max(0,activeChange-1),ArrowDown:Math.min(last,activeChange+1),Home:0,End:last}[event.key];
  if(position===undefined)return;
  event.preventDefault();
  selectDifference(position);
 });
 $('current-detail').addEventListener('click',()=>{
  const row=result?.rows[targets()[activeChange]];
  if(row)showLogDetail(row,row[1],row[3]);
 });
 $('unit').addEventListener('change',()=>{
  const previous=byBlock()?changedLines:result?.differences;
  const row=previous?.[activeChange];
  if(row===undefined){update();return;}
  const position=byBlock()?result.rows[row][4]-1:changedLines.indexOf(row);
  selectDifference(position);
 });
 for(const [button,position] of [
  ['first',()=>0],['prev',()=>activeChange-1],['next',()=>activeChange+1],['last',()=>targets().length-1]
 ])$(button).addEventListener('click',()=>{
  selectDifference(position());
  if($(button).disabled)viewport.focus({preventScroll:true});
 });
 $('log-summary').addEventListener('click',()=>{
  logSummary=!logSummary;
  renderResults(targets()[activeChange]);
  update();
 });
 $('log-close').addEventListener('click',()=>$('log-dialog').close());
 $('log-dialog').addEventListener('close',()=>$('log-detail').replaceChildren());
 $('display').addEventListener('change',()=>{
  renderResults(targets()[activeChange]);
  update();
 });
 $('ignore-eol').addEventListener('click',()=>{
  ignoreEol=!ignoreEol;
  if(result&&ready())return run(compare);
  update();
 });
 $('wrap').addEventListener('click',()=>{
  wrap=!wrap;
  applyLayout();
  update();
 });
 function showFind(visible,index=0){
  $('find').hidden=!visible;
  $('find-toggle').setAttribute('aria-expanded',String(visible));
  if(visible)field('find',index).focus();
 }
 function scanFind(index){
  const search=searches[index],input=field('find',index);
  if(!result)input.value='';
  search.query=input.value;
  search.pattern=search.query?new RegExp(RegExp.escape(search.query),'iu'):null;
  search.hits=[];search.active=-1;
  if(search.pattern)result?.rows.forEach((row,pos)=>{if(row[index*2]&&search.pattern.test(row[index*2+1]))search.hits.push(pos);});
  updateFindCount(index);
 }
 function updateFindCount(index){
  const {query,hits,active}=searches[index];
  field('find-count',index).textContent=query?(hits.length?(active>=0?(active+1)+'／':'')+hits.length+' 行':'找不到'):'';
  for(const action of ['find-prev','find-next'])field(action,index).disabled=!hits.length;
 }
 function findNext(index,step){
  if(!result||busy)return;
  const search=searches[index];
  if(search.query!==field('find',index).value)scanFind(index);
  const {hits}=search;
  if(!hits.length)return;
  search.active=search.active<0?(step<0?hits.length-1:0):(search.active+step+hits.length)%hits.length;
  updateFindCount(index);
  const hit=hits[search.active];
  if($('display').value!=='all')$('display').value='all';
  renderResults(hit);
 }
 $('find-toggle').addEventListener('click',()=>showFind($('find').hidden));
 for(const index of [0,1]){
  field('find',index).addEventListener('input',()=>{
   const selected=searches[index].hits[searches[index].active];
   scanFind(index);if(selected!==undefined)renderResults(selected);
  });
  field('find',index).addEventListener('keydown',event=>{
   if(event.key!=='Enter')return;
   event.preventDefault();findNext(index,event.shiftKey?-1:1);
  });
  field('find-prev',index).addEventListener('click',()=>findNext(index,-1));
  field('find-next',index).addEventListener('click',()=>findNext(index,1));
 }
 function shortcuts(event){
  if(busy||!result||event.isComposing||editing||$('log-dialog').open||$('review-dialog').open||event.defaultPrevented)return;
  if((event.ctrlKey||event.metaKey)&&!event.shiftKey&&!event.altKey&&event.key.toLowerCase()==='e'){
   event.preventDefault();openEditor();return;
  }
  if((event.ctrlKey||event.metaKey)&&!event.altKey&&event.key.toLowerCase()==='f'){
   event.preventDefault();showFind(true,event.shiftKey?1:0);return;
  }
  if(event.key==='Escape'&&!$('find').hidden){
   event.preventDefault();showFind(false);$('find-toggle').focus();return;
  }
  if(event.target.closest?.('input,textarea,select,[contenteditable]'))return;
  const index={ArrowUp:activeChange-1,ArrowDown:activeChange+1,Home:0,End:targets().length-1}[event.key];
  if(event.altKey&&index!==undefined&&targets().length){event.preventDefault();selectDifference(index);}
 }
 viewport.addEventListener('keydown',shortcuts);
 root.addEventListener('keydown',shortcuts);

 const cssSizes={
  leftSourceHeight:'--tc-left-source',rightSourceHeight:'--tc-right-source',
  leftEditorHeight:'--tc-left-editor',rightEditorHeight:'--tc-right-editor',
  resultHeight:'--tc-result-height',fontSize:'--tc-font'
 };
 const grips={sourceSplit:$('source-resize'),resultHeight:$('result-resize')};
 function applyLayout() {
  for(const [key,variable] of Object.entries(cssSizes))root.style.setProperty(variable,prefs.layout[key]+'px');
  root.style.setProperty('--tc-source-left',prefs.layout.sourceSplit+'fr');
  root.style.setProperty('--tc-source-right',(100-prefs.layout.sourceSplit)+'fr');
  root.style.setProperty('--tc-result-split',String(prefs.layout.resultSplit/100));
  root.dataset.wrap=String(wrap);
  for(const [key,grip] of Object.entries(grips))grip.setAttribute('aria-valuenow',String(prefs.layout[key]));
  scrolling.configure({...prefs,wrap,logSummary});
 }
 function syncSettings() {
  if(window.settingsUI?.get){
   const next=view.normalize(window.settingsUI.get().textCompareView);
   if(next.wrap!==prefs.wrap)wrap=next.wrap;
   prefs=next;
   applyLayout();
   update();
  }
 }
 function saveLayout() {
  window.settingsUI?.update({textCompareView:view.normalize(prefs)});
 }
 function resize(key,value) {
  prefs.layout[key]=view.dimension(key,value);
  applyLayout();
 }
 for(const [key,grip] of Object.entries(grips)){
  const isSplit=key==='sourceSplit',[min,max,initial]=view.dimensions[key];
  const previous=isSplit?'ArrowLeft':'ArrowUp',next=isSplit?'ArrowRight':'ArrowDown';
  const coordinate=event=>isSplit?event.clientX:event.clientY;
  let drag;
  grip.setAttribute('aria-valuemin',String(min));
  grip.setAttribute('aria-valuemax',String(max));
  grip.addEventListener('pointerdown',event=>{
   if(event.button!==0||drag)return;
   event.preventDefault();
   grip.focus();
   grip.setPointerCapture(event.pointerId);
   drag={pointer:event.pointerId,coordinate:coordinate(event),value:prefs.layout[key]};
  });
  grip.addEventListener('pointermove',event=>{
   if(drag?.pointer!==event.pointerId)return;
   const delta=coordinate(event)-drag.coordinate;
   resize(key,drag.value+delta*(isSplit?100/Math.max(100,$('sources').clientWidth-12):1));
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])grip.addEventListener(type,event=>{
   if(drag?.pointer!==event.pointerId)return;
   drag=null;
   saveLayout();
  });
  grip.addEventListener('keydown',event=>{
   if(![previous,next,'Home','End'].includes(event.key))return;
   event.preventDefault();
   resize(key,event.key==='Home'?min:event.key==='End'?max:prefs.layout[key]+(event.key===next?1:-1)*(isSplit?2:24));
   saveLayout();
  });
  grip.addEventListener('dblclick',()=>{resize(key,initial);saveLayout();});
 }
 function targetSide(event) {
  const card=event.target.closest('[data-text-compare-side]');
  return card?Number(card.getAttribute('data-text-compare-side')):files[0]&&!files[1]?1:0;
 }
 const hasFiles=event=>Array.from(event.dataTransfer?.types||[]).includes('Files');
 for(const eventName of ['dragenter','dragover'])root.addEventListener(eventName,event=>{
  if(!hasFiles(event))return;
  event.preventDefault();
  event.stopPropagation();
  event.dataTransfer.dropEffect=busy||editing||reviewSession?'none':'copy';
 });
 root.addEventListener('drop',event=>{
  if(!hasFiles(event))return;
  event.preventDefault();
  event.stopPropagation();
  if(editing||reviewSession)return;
  const dropped=Array.from(event.dataTransfer.files||[]);
  const index=targetSide(event);
  void run(async()=>{
   if(dropped.length===2){
    const pair=await api.drop(['local-1','local-2'],dropped);
    sides.forEach((_,side)=>clearFolder(side));
    pair.forEach((source,side)=>setFile(side,source));
   }else if(dropped.length===1){
    const [source]=await api.drop([slot(index)],dropped);
    clearFolder(index);
    setFile(index,source);
   }else throw Error('請拖入一或兩份文字檔。');
   saveSources(dropped.length===2?[0,1]:[index]);await onFilesSelected();
  });
 });

 window.textCompareUI={
  open,activate,syncSettings,
  canLeave(view){
   if(root.classList.contains('hidden'))return true;
   if(busy)return false;
   if(!reviewSession)return true;
   if(view==='text-compare'&&!isStagedReview()&&!openingZip)return true;
   return canDiscardReview();
  },
  deactivate(){
   if(reviewSession?.kind!=='standalone')return;
   endReview();resetResult();refreshAfterReview=true;update();
  },
  openZip(pair,back,review){
   if(busy)return false;
   openingZip=true;
   try{if(!open())return false;}finally{openingZip=false;}
   if(editing)closeEditor(false);
   endReview();
   refreshAfterReview=false;
   sides.forEach((_,index)=>clearFolder(index));
   returnToZip=back;
   if(review&&merge){
    beginReview({...review,kind:review.kind==='file'?'file':'zip',saved:pair[0].review});
   }
   void run(()=>{
    pair.forEach((source,index)=>{
     setFile(index,source);
     paste(index).value='';
    });
    return compare();
   });
   return true;
  }
 };
 applyLayout();
 update();
})();
