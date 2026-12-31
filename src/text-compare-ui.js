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
 const model=window.textWorkspace;
 let workspace=null,comparing=false,context=3,restoreDisplay=null;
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
   if(model)$(side+'-title').textContent=fileMode?(source?.name||'尚未選擇'):'貼上文字';
   filename.textContent=source?.name||'尚未選擇';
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
  const readOnly=result?.readOnly||result?.filtered;
  $('codecs').hidden=Boolean(isZipReview()||reviewSession?.kind==='standalone'||!files.some((file,i)=>file&&modes[i]==='file'));
  codecs.forEach((control,i)=>control.disabled=locked||!files[i]||modes[i]!=='file'||edits[i]!==null||Boolean(reviewSession?.dirty));
  const reason=(result?.largeText?'檔案超過 8 MiB，':'')+(result?.largeLines?'行數超過 50,000，':'');
  const warning=issueRows.length?issueRows.length+' 列含無效編碼（�），已標為差異。':
   result?.encodings.includes('big5')?'請核對中文及特殊字元。':'';
  $('warning').textContent=result?.readOnly?reason+'唯讀 · 無法編輯或合併。'+warning:'';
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
   const summary=count?'共 '+count+' 處差異，'+changedLines.length+' 個差異行。':result.filtered||ignoreEol?'依目前條件沒有差異。':'兩側的文字內容相同。';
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
  workspace?.render();
 }

 const element=(tag,text)=>{
  const node=document.createElement(tag);
  if(text!==undefined)node.textContent=text;
  return node;
 };
 const stripEnding=line=>line.replace(/[\r\n]+$/,'');
 const ending=line=>line.endsWith('\r\n')?'CRLF':line.endsWith('\n')?'LF':line.endsWith('\r')?'CR':'無換行';
 const sideTitle=index=>isZipReview()?(index?'左側 · 目標現有':'右側 · ZIP 新版'):(index?'右側':'左側');

 function longLineDifference(a,b){
  let start=0,end=0;
  const size=Math.min(a.length,b.length);
  while(start<size&&a[start]===b[start])start++;
  if(start&&/[\uD800-\uDBFF]/.test(a[start-1]))start--;
  while(end<size-start&&a[a.length-end-1]===b[b.length-end-1])end++;
  if(end&&/[\uDC00-\uDFFF]/.test(a[a.length-end]))end--;
  return [a,b].map(s=>[s.slice(0,start),s.slice(start,s.length-end),s.slice(s.length-end)]);
 }
 function fillLineDetail(root,row,left,right){
  root.replaceChildren();
  const lines=[left||'',right||''].map(stripEnding);
  const diff=view.inlineDifference(...lines)||
   (lines[0]!==lines[1]&&row[0]&&row[2]?longLineDifference(...lines):null);
  for(const i of isZipReview()?[1,0]:[0,1]){
   const number=row[i*2],text=lines[i],record=view.logRecord(text);
   const section=element('section'),head=element('h3',sideTitle(i)+(number?' · 第 '+number+' 行':' · 無對應行'));
   const pre=element('pre');
   if(number){
    const copy=element('button','複製');copy.type='button';copy.className='btn btn-ghost';
    copy.setAttribute('aria-label','複製'+sideTitle(i)+'第 '+number+' 行');
    copy.onclick=()=>navigator.clipboard.writeText(text).then(()=>copy.textContent='已複製',setError);
    head.append(copy);
   }
   if(record)pre.textContent=JSON.stringify(record,null,2);
   else if(number&&diff){
    const [start,change,end]=diff[i];pre.append(element('span',start),element('mark',change),element('span',end));
   }else pre.textContent=number?text:'';
   section.append(head,pre);
   if(record){
    const raw=element('details');
    raw.append(element('summary','查看原始文字'),element('pre',text));section.append(raw);
   }
   root.append(section);
  }
 }
 function showLogDetail(row,left,right){
  $('log-title').textContent=logSummary?'日誌明細':'完整行對照';
  fillLineDetail($('log-detail'),row,left,right);
  $('log-dialog').showModal();
 }
 function appendLine(row,number,line,changed,right,showEnding,single,segments,onDetail) {
  const added=isZipReview()?!right:right;
  const gutter=element('div',number?(changed&&single?(added?'+ ':'− '):'')+number:'');
  const cell=element('div'),search=searches[Number(right)],hit=search.hits[search.active]===Number(row.dataset.index);
  if(changed)cell.className=!number?'text-compare-gap':single?(added?'text-compare-insert':'text-compare-delete'):'text-compare-change';
  if(changed&&number&&!stripEnding(line).trim())cell.dataset.blank=stripEnding(line)?'僅空白':'空白行';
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
   const match=hit?search.offsets?.[search.active]??search.pattern?.exec(content):null;
   const start=match?Math.max(0,match.index-140):0,preview=content.slice(start,start+4096);
   const code=element('code');
   if(match){
    const mark=element('mark',match[0]);mark.className='text-compare-find-mark';
    const offset=match.index-start;
    code.append(element('span',(start?'…':'')+preview.slice(0,offset)),mark,
     element('span',preview.slice(offset+match[0].length)+(start+preview.length<content.length?'…':'')));
   }else if(segments?.[0]?.value!==undefined){
    for(const part of segments)code.append(element(part.changed?'mark':'span',part.value));
   }else if(segments)code.append(element('span',segments[0]),element('mark',segments[1]),element('span',segments[2]));
   else code.textContent=preview+(truncated?'…':'');
   workspace?.paintCode(code,Number(right),content,truncated);
   code.dir='ltr';
   code.dataset.linePreview=truncated?'truncated':'';
   const detail=element('button','⋯');detail.title='查看完整行';
   detail.className='btn btn-ghost text-compare-open-line';detail.type='button';detail.hidden=true;
   detail.id=row.id+(right?'-right-full':'-left-full');
   detail.setAttribute('aria-label','查看'+(right?'右側':'左側')+'第 '+number+' 行的並排內容');
   detail.addEventListener('click',onDetail);
   cell.append(code,detail);
   if(showEnding||workspace?.visual.eol){
    const mark=element('span',ending(line));
    mark.className='text-compare-eol';
    cell.append(mark);
   }
  }else cell.setAttribute('aria-label','無對應行');
  if(number&&reviewSession&&changed){
   gutter.title='選取此差異區塊';
   gutter.classList.add('text-compare-edit-gutter');
   gutter.addEventListener('click',()=>selectDifference(byBlock()?changed-1:changedLines.indexOf(Number(row.dataset.index))));
  }else if(number&&!reviewSession&&!result?.readOnly&&!result?.filtered){
   gutter.title='雙擊行號就地編輯';
   gutter.classList.add('text-compare-edit-gutter');
   gutter.addEventListener('dblclick',()=>openEditor(Number(right),number,Number(row.dataset.index)));
  }
  gutter.classList.add('tc-num');cell.classList.add('tc-line');
  gutter.setAttribute('role','cell');cell.setAttribute('role','cell');
  row.append(gutter,cell);
 }

 function markActive(row,index) {
  const selected=targets()[activeChange];
  const block=byBlock()?result?.rows[selected]?.[4]:null;
  const current=block?result.rows[index][4]===block:index===selected;
  row.classList.toggle('text-compare-current',current);
  row.setAttribute('aria-current',String(current));
  if(workspace&&current){
   row.classList.toggle('tg-first',!block||result.rows[index-1]?.[4]!==block);
   row.classList.toggle('tg-last',!block||result.rows[index+1]?.[4]!==block);
  }
  if(reviewSession&&!result?.readOnly&&result?.rows[index]?.[4]){
   const change=result.rows[index][4];
   const decision=decisionKey(reviewSession.decisions?.[change-1]);
   row.dataset.reviewChoice=decision||'';
   const left=isZipReview()?'current':'incoming';
   row.dataset.choiceMark=!decision?'○':decision==='both'?'↔':decision==='custom'?'✎':decision===left?'←':'→';
   if(workspace){
    row.classList.toggle('tg-first',index===result.differences[change-1]);
    row.classList.toggle('tg-last',result.rows[index+1]?.[4]!==change);
    const mid=row.querySelector('.tc-mid');
    if(mid)mid.title=decision?'✓ '+reviewLabels()[decision]:'未決';
   }
   row.title='區塊 '+change+' · '+(reviewLabels()[decision]||'未決');
  }
 }

 function highlight() {
  for(const row of rowBody.children){
   if(row.dataset.index!==undefined)markActive(row,Number(row.dataset.index));
  }
 }

 function resultRow([leftNumber,left,rightNumber,right,change],index) {
  const row=element('div');
  row.setAttribute('role','row');
  row.id='text-compare-row-'+index;
  row.dataset.index=String(index);
  if(issueSet.has(index))row.dataset.encodingIssue='true';
  row.dataset.changed=String(Boolean(change));
  const showEnding=Boolean(change&&leftNumber&&rightNumber&&ending(left)!==ending(right)&&stripEnding(left)===stripEnding(right));
  const segments=change&&leftNumber&&rightNumber&&!logSummary?(model?.ranges(stripEnding(left),stripEnding(right),workspace?.visual.unit)??view.inlineDifference(stripEnding(left),stripEnding(right))):null;
  const detail=()=>workspace&&!logSummary?workspace.showLine(result.rows[index],left,right):showLogDetail(result.rows[index],left,right);
  appendLine(row,leftNumber,left,change,false,showEnding,!rightNumber,segments?.[0],detail);
  appendLine(row,rightNumber,right,change,true,showEnding,!leftNumber,segments?.[1],detail);
  workspace?.decorate(row,index);
  markActive(row,index);
  return row;
 }

 function foldRow(gap) {
  const row=element('div'),cell=element('div'),count=gap.end-gap.start;
  row.className='text-compare-fold';
  row.setAttribute('role','row');cell.setAttribute('role','cell');cell.setAttribute('aria-colspan','5');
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
  const indices=mode==='context'?view.contextRows(rows.length,changedLines,expandedGaps,context):
   mode==='changes'?changedLines:rows.length?(allIndices??=rows.map((_,index)=>index)):[];
  for(const [index,side] of sides.entries()){
   const column=$(side+'-column');
   column.textContent=(workspace?'':sideTitle(index)+' · ')+label(index)+(edits[index]===null?'':'（已編輯）');
   column.title=(modes[index]==='file'&&files[index]?.location)||column.textContent;
  }
  $('table').setAttribute('aria-rowcount',String(indices.length+1));
  $('empty').hidden=indices.length>0;
  $('empty').textContent=!result?'比較後會在這裡顯示左右行號與差異。':rows.length?'目前沒有可顯示的差異。':'兩側都是空白內容。';
  if(result&&rows.length&&!indices.length){
   const restore=element('button','顯示全部行');restore.className='btn btn-ghost';restore.onclick=()=>{$('display').value='all';renderResults();};$('empty').append(restore);
  }
  viewport.hidden=!indices.length;
  $('stage').hidden=viewport.hidden||Boolean(editing);
  map.hidden=!changedLines.length;
  $('result-resize').hidden=$('stage').hidden||$('sources').hidden;
  scrolling.set(rows,indices,{...prefs,wrap,logSummary},anchor);
 }

 function resetResult(keep=false) {
  if(!keep)workspace?.clear();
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

 async function compare(next=edits,preserve=false,record=true) {
  const anchor=preserve?(editing?editingRow:targets()[activeChange]):undefined;
  if(!preserve)resetResult();
  const sources=files.map((file,index)=>next[index]!==null?{text:next[index]}:modes[index]==='paste'?{text:paste(index).value}:file.id);
  let comparison;
  comparing=true;workspace?.render();
  try{comparison=await api.compare(sources,ignoreEol,isZipReview()?undefined:codecs.map(c=>c.value||'auto'),reviewSession||returnToZip?undefined:workspace?.options);}
  catch(error){if(!preserve){showSources(!reviewSession);$('empty').hidden=true;};throw error;}
  finally{comparing=false;}
  if(preserve){
   if(record)workspace?.record(next);
   resetResult(true);
  }
  installComparison(comparison,next,anchor);
 }
 function installComparison(comparison,next=edits,anchor){
  // Values crossing contextBridge can be frozen. Rebuild omitted cells locally.
  result=comparison.compact?{...comparison,compact:false,rows:comparison.rows.map(row=>
   row[3]===null?[row[0],row[1],row[2],row[1],row[4]]:row)}:comparison;
  if(workspace&&workspace.visual.align!==false)result=model.align(result);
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
  workspace?.describe(result.rows);
  workspace?.updateMoves(result.rows);
  const bands=view.differenceMap(result.rows,changedLines,model?Math.max(120,Math.min(1024,viewport.clientHeight||320)):120);
  $('bands').replaceChildren(...Array.from(bands,kind=>{
   const band=element('span');band.dataset.kind=String(kind);return band;
  }));
  if(reviewSession||prefs.autoFocusResults)showSources(false);
  renderResults(reviewSession?result.differences[activeChange]:undefined);
  if(workspace&&changedLines.length){
   if(anchor!==undefined)activeChange=view.nearestDifference(targets(),anchor);
   else if(activeChange<0)activeChange=0;
   highlight();
   const selected=activeChange,installed=result;
   requestAnimationFrame(()=>{
    if(result===installed&&!editing&&selected===activeChange)scrolling.jump(targets()[selected],false,true);
   });
  }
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
  if(result){
   if(workspace&&!reviewSession&&!editing&&!returnToZip){
    if(!result.stale){result={...result,stale:true,readOnly:true};workspace.clear();showFind(false);renderResults(visibleRow);}
    setNotice('來源已修改，以下為上次結果。請重新比較後再編輯或輸出。');
   }else{resetResult();setNotice('來源已修改，請重新比較。');}
  }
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
 $('clipboard-left').addEventListener('click',()=>clipboardSide(0));
 async function clipboardSide(i){
  let pasted=false;
  await run(async()=>{
   const text=await api.readClipboard();
   if(!text)throw Error('剪貼簿沒有可貼上的文字。');
   const input=paste(i),start=input.selectionStart??input.value.length,end=input.selectionEnd??start;
   if(modes[i]==='paste'){
    input.value=input.value.slice(0,start)+text+input.value.slice(end);
    input.setSelectionRange?.(start+text.length,start+text.length);
   }else input.value=text;
   modes[i]='paste';
   edits[i]=null;
   resetResult();
   pasted=true;
  });
  if(pasted)paste(i).focus();
 }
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
 $('run').addEventListener('click',()=>{if(ready()&&(!workspace||workspace.confirmEmpty()))return run(compare);});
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
  reviewSession={...options,previousRow:targets()[activeChange],previousUnit:$('unit').value,previousIgnoreEol:ignoreEol,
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
  if(result?.readOnly||result?.filtered||busy||editing||returnToZip||reviewSession||!result||!ready()||!api.startReview)return;
  return run(async()=>{
   const sources=files.map((file,index)=>{
    if(edits[index]!==null)return {text:edits[index],...(modes[index]==='file'&&file?{targetId:file.id}:{})};
    return modes[index]==='paste'?{text:paste(index).value}:file.id;
   });
   const opened=await api.startReview(sources,threeWay);
   if(opened.canceled)return;
   beginReview({kind:'standalone',basePath:opened.basePath,token:opened.token,destinations:opened.destinations});
   resetResult(true);
   installComparison(opened.result,edits,threeWay?undefined:reviewSession.previousRow);
  });
 }
 $('review-start').addEventListener('click',()=>startStandaloneReview());
 $('three-start').addEventListener('click',()=>startStandaloneReview(true));
 $('review-exit').addEventListener('click',()=>{
  if(busy||!reviewSession||isStagedReview()||!canDiscardReview())return;
  const {previousRow,previousSources}=reviewSession;
  endReview();
  return run(async()=>{
   await compare(edits,true,false);
   if(workspace){
    showSources(previousSources);
    if(previousRow!==undefined&&targets().length){
     activeChange=view.nearestDifference(targets(),previousRow);highlight();
     scrolling.jump(targets()[activeChange],false,true);
    }
   }
  });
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
  button.textContent=visible?'收合來源':'來源';
  workspace?.syncSource();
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
  const custom=origin||reviewSession.kind==='standalone'&&block;
  $('three-edit').hidden=!custom;
  $('three-edit').disabled=busy||!custom;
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
 function rememberDecision(){
  const {decisions,whole,customText}=reviewSession;
  reviewSession.redo=[];
  const history=reviewSession.history??=[];
  history.push({decisions:decisions.slice(),whole,customText});
  if(history.length>20)history.shift();
 }
 function chooseBlock(choice){
  if(!reviewSession?.decisions.length&&['incoming','current'].includes(choice))return chooseAll(choice);
  const index=reviewBlock();
  if(result?.readOnly||result?.filtered||busy||!reviewSession?.summary?.blocks[index])return;
  if(reviewSession.decisions[index]!==choice){
   rememberDecision();
   reviewSession.decisions[index]=choice;
   reviewChanged();
  }
  if(choice)jumpUnresolved(index);
 }
 function chooseAll(choice){
  if(result?.readOnly||result?.filtered||busy||!reviewSession||!result)return;
  rememberDecision();
  reviewSession.decisions=reviewSession.decisions.map(()=>choice);
  reviewSession.whole=reviewSession.decisions.length?null:choice;
  reviewChanged();
  if(!choice&&reviewSession.decisions.length)jumpUnresolved(-1);
 }
 $('three-edit').addEventListener('click',()=>{
  const i=reviewBlock(),origin=result?.threeWay?.blocks[i];
  if(busy||!reviewSession)return;
  const block=reviewSession.summary?.blocks[i];
  if(!origin&&(!block||reviewSession.kind!=='standalone'))return;
  $('three-base').hidden=$('three-location').hidden=!origin;
  if(!origin){
   $('three-text').value=reviewSession.decisions[i]?.text??result.rows.slice(block.start,block.end+1).map(r=>r[1]||'').join('');
   $('three-dialog').showModal();return;
  }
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
  try{draft=merge.compose(result,reviewSession.decisions,reviewSession.whole,!zip,reviewSession.kind==='standalone');}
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
  $('review-dialog').showModal();workspace?.prepareDraft();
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
 function openEditor(side=0,line,anchor=targets()[activeChange]??visibleRow){
  if(result?.readOnly||result?.filtered)return;
  if(reviewSession){openReviewPreview();return;}
  if(busy||!result||editing)return;
  editingRow=anchor;
  line??=result.rows[anchor]?.[side*2]||result.rows[anchor-1]?.[side*2]||1;
  const texts=[[],[]];
  for(const [leftNumber,left,rightNumber,right] of result.rows){
   if(leftNumber)texts[0].push(left);
   if(rightNumber)texts[1].push(right);
  }
  editing=texts.map((lines,index)=>{
   const input=field('edit',index),original=lines.join('');
   field('edit-name',index).textContent=(index?'右側':'左側')+' · '+label(index);
   input.value=original;input.scrollTop=0;
   const endings=new Set(lines.map(line=>line.match(/\r\n|[\r\n]$/)?.[0]).filter(Boolean));
   const start=index===side?lines.slice(0,line-1).join('').replace(/\r\n?/g,'\n').length:0;
   return {normalized:original.replace(/\r\n?/g,'\n'),ending:endings.size===1?[...endings][0]:'\n',start};
  });
  errorInEditor(null);editor.hidden=false;workspace?.schedulePreview();
  $('stage').hidden=true;showFind(false);$('result-resize').hidden=true;
  update();
  const input=field('edit',side),start=editing[side].start;
  input.focus();input.setSelectionRange?.(start,start);
  if(!start){for(const i of [0,1])field('edit',i).scrollTop=0;}
  if(start){
   const lineHeight=parseFloat(window.getComputedStyle?.(input).lineHeight)||20;
   input.scrollTop=Math.max(0,(line-3)*lineHeight);
  }
 }
 function closeEditor(restoreFocus=true){
  workspace?.stopLive();editing=null;editor.hidden=true;
  for(const index of [0,1])field('edit',index).value='';
  $('stage').hidden=viewport.hidden;
  $('result-resize').hidden=$('stage').hidden||$('sources').hidden;
  update();
  if(restoreFocus){
   scrolling.jump(targets()[activeChange]??editingRow,true,!!workspace);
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
   try{if(workspace){workspace.stopLive();await workspace.settle();}await compare(next,true);closeEditor();}
   catch(error){errorInEditor(error);}
  });
 }
 $('edit').addEventListener('click',()=>openEditor());
 $('restore').addEventListener('click',()=>run(()=>compare([null,null],true)));
 $('editor-form').addEventListener('submit',commitEdit);
 $('editor-close').addEventListener('click',()=>{if(!busy)closeEditor();});
 editor.addEventListener('keydown',event=>{
  if(event.isComposing)return;
  if(event.key==='Escape'&&!busy){event.preventDefault();$('editor-close').click();}
  if((event.ctrlKey||event.metaKey)&&event.key==='Enter')commitEdit(event);
 });

 function selectDifference(index) {
  const target=targets()[index];
  if(target===undefined||busy)return;
  activeChange=index;
  workspace?.follow();
  scrolling.jump(target,false,!!workspace);
  workspace?.focusWord?.();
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
 $('log-x').onclick=()=>$('log-dialog').close();
 $('log-layout').onclick=()=>{
  const stack=$('log-detail').classList.toggle('line-stack');
  $('log-layout').textContent=stack?'左右並排':'上下排列';
 };
 $('log-close').addEventListener('click',()=>$('log-dialog').close());
 $('log-dialog').addEventListener('close',()=>$('log-detail').replaceChildren());
 $('display').addEventListener('change',()=>{
  restoreDisplay=null;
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
 function showFind(visible,index=isZipReview()?1:0){
  $('find').hidden=!visible;
  if(!visible&&restoreDisplay!==null){
   $('display').value=restoreDisplay;restoreDisplay=null;
   if(result)renderResults(targets()[activeChange]);
  }
  $('find-toggle').setAttribute('aria-expanded',String(visible));
  if(visible)field('find',index).focus();
 }
 function scanFind(index){
  const search=searches[index],input=field('find',index);
  if(!result)input.value='';
  search.query=input.value;
  if(workspace){
   const opts=workspace.findOptions;
   try{
    search.pattern=model.pattern(search.query,opts);
    Object.assign(search,model.scan(result?.rows||[],index,search.pattern,opts.changes));
    search.active=-1;updateFindCount(index);
   }catch{
    search.hits=[];search.active=-1;updateFindCount(index);
    field('find-count',index).textContent='表示式無效或過於複雜';
   }
   return;
  }
  search.pattern=search.query?new RegExp(RegExp.escape(search.query),'iu'):null;
  search.hits=[];search.active=-1;
  if(search.pattern)result?.rows.forEach((row,pos)=>{if(row[index*2]&&search.pattern.test(row[index*2+1]))search.hits.push(pos);});
  updateFindCount(index);
 }
 function updateFindCount(index){
  const {query,hits,active}=searches[index];
  field('find-count',index).textContent=query?(hits.length?(active>=0?(active+1)+'／':'')+hits.length+(workspace?' 筆':' 行'):'找不到'):'';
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
  if($('display').value!=='all'){restoreDisplay??=$('display').value;$('display').value='all';}
  renderResults(hit);
 }
 $('find-toggle').addEventListener('click',()=>showFind($('find').hidden));
 for(const index of [0,1]){
  let timer;
  field('find',index).addEventListener('input',()=>{
   workspace?.sync(index);
   if(workspace&&result?.rows.length>15000){clearTimeout(timer);timer=setTimeout(()=>{if(searches[index].query!==field('find',index).value)scanFind(index);},160);return;}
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
   event.preventDefault();showFind(true,event.shiftKey?1:workspace?.side()||0);return;
  }
  if(event.key==='Escape'&&restoreDisplay!==null&&$('find').hidden){event.preventDefault();showFind(false);return;}
  if(event.key==='Escape'&&!$('find').hidden){
   event.preventDefault();showFind(false);$('find-toggle').focus();return;
  }
  if(event.target.closest?.('input,textarea,select,[contenteditable]'))return;
  if((event.key==='ContextMenu'||event.shiftKey&&event.key==='F10')&&viewport.contains(event.target)){
   const index=targets()[activeChange];
   const row=$('row-'+index)||rowBody.querySelector('[data-index]');
   const cell=row?.querySelectorAll('.tc-line')[Number(isZipReview())^(workspace?.side()||0)];
   if(cell){event.preventDefault();cell.focus({preventScroll:true});cell.dispatchEvent(new MouseEvent('contextmenu',{cancelable:true}));}
   return;
  }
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
  if(editing||reviewSession||workspace&&!workspace.protect())return;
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


 // All new controls run through the same source slots, worker, review and output APIs.
 function mountWorkspace(){
  const make=(parent,tag,cls,text)=>{
   const el=element(tag,text);
   el.className=cls;
   parent.append(el);
   return el;
  };
  const button=(parent,title,fn,cls='')=>{
   const el=make(parent,'button','btn btn-ghost '+cls,title);
   el.type='button';el.title=title;el.addEventListener('click',fn);
   return el;
  };
  const paths={
   left:'M20 12H4m7-7-7 7 7 7',right:'M4 12h16m-7-7 7 7-7 7',
   panel:'M3 4h18v16H3zM15 4v16',plus:'M12 4v16M4 12h16',grid:'M3 3h18v18H3zM3 9h18M3 15h18M9 3v18M15 3v18',
   folder:'M2 6V4h7l3 3h10v13H2V6Z',doc:'M5 2h9l5 5v15H5zM14 2v6h5M8 12h8M8 16h8',
   pin:'M14 2l8 8-4 1-5 5-1 4-8-8 4-1 5-5zM8 16l-6 6',
   clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6v6l4 2',
   close:'M5 5l14 14M19 5 5 19',copy:'M9 9h12v12H9zM5 15H3V3h12v2',more:'M4 12h1m6 0h1m6 0h1',
   swap:'M3 7h17l-4-4M21 17H4l4 4',play:'M6 3v18l14-9z',search:'M16 16l6 6M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
   full:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',settings:'M2 7h5m4 0h11M2 17h11m4 0h5M7 4h4v6H7zM13 14h4v6h-4z',
   up:'M5 15l7-7 7 7',down:'M5 9l7 7 7-7',merge:'M6 3v12a4 4 0 0 0 4 4h9M6 7h13m-3-3 3 3-3 3m0 6 3 3-3 3'
  };
  function icon(el,key,only=false){
   if(only){el.setAttribute('aria-label',el.title||el.textContent);el.title=el.getAttribute('aria-label');el.textContent='';}
   const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
   svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
   const path=document.createElementNS(svg.namespaceURI,'path');
   path.setAttribute('d',paths[key]);svg.append(path);el.prepend(svg);return el;
  }
  const body=make(root,'div','tc-body'),sidebar=make(root,'aside','tc-side');
  body.append(root.querySelector('.text-compare-heading'),root.querySelector('.text-compare-scroll'));
  const heading=body.firstElementChild,actions=heading.querySelector('.tc-actions');
  const storeKey='bfs-text-workspace-212';
  const saved=window.studioSettingsModel?.readLayout?.(storeKey,['jobs'],['rules']) || {};
  let jobs=Array.isArray(saved.jobs)?saved.jobs:[],category=0,selected=null;
  function persist(){
   try{localStorage.setItem(storeKey,JSON.stringify({...saved,jobs:jobs.filter(j=>!j.session)}));}
   catch{setNotice('無法儲存工作偏好，請檢查可用空間。');}
  }
  const narrow=matchMedia('(max-width:1119px)');
  let overlay=false;
  narrow.addEventListener('change',()=>{overlay=false;panel();});
  function panel(){
   root.classList.toggle('tc-hidden',narrow.matches?!overlay:!!saved.closed);
   sidebar.querySelector('.tc-side-grip')?.setAttribute('aria-valuenow',Math.min(420,Math.max(190,saved.width||224)));
   root.style.setProperty('--tc-width',Math.min(420,Math.max(190,saved.width||224))+'px');
  }
  function toggle(){if(narrow.matches){overlay=!overlay;panel();return;}saved.closed=!root.classList.contains('tc-hidden');panel();persist();}
  panel();
  const bar=make(sidebar,'div','tc-side-heading');
  make(bar,'strong','','比較工作');
  icon(button(bar,'新增比較',fresh),'plus',true);
  icon(button(bar,'收合工作面板',toggle),'panel',true);
  const input=make(sidebar,'input','tc-query');
  const searchBox=make(sidebar,'div','tg-search');
  icon(searchBox,'search');searchBox.append(input);
  input.setAttribute('aria-label','搜尋比較工作');
  input.placeholder='搜尋比較工作…';input.type='search';
  input.addEventListener('input',list);
  const categories=make(sidebar,'div','tc-categories');
  const jobList=make(sidebar,'div','tc-list');
  const sideFoot=make(sidebar,'div','studio-side-foot');
  button(sideFoot,'管理工作',()=>{
   menu('管理工作');
   action('儲存工作',saveJob,!ready()||!!reviewSession);
   for(const j of jobs)action(j.name,()=>manage(j));
  },'tc-wide');
  icon(button(sideFoot,'比較設定',showPreferences,'tc-wide'),'settings');
  const dialog=make(root,'dialog','tc-dialog');
  const dialogTitle=make(dialog,'div','tc-dialog-title'),caption=make(dialogTitle,'strong','');
  button(dialogTitle,'✕',()=>dialog.close()).title='關閉';
  const content=make(dialog,'div','tc-fields');
  function menu(title){
   dialog.classList.toggle('th-exit',title==='結束合併？');
   dialog.classList.toggle('tm-rules',title==='比較與顯示條件');caption.textContent=title;content.replaceChildren();
   if(!dialog.open)dialog.showModal();
   return content;
  }
  function action(title,fn,disabled=false){
   const el=button(content,title,()=>{dialog.close();fn();});
   el.disabled=disabled;
   return el;
  }
  function ask(title,initial,fn,large=false){
   menu(title);
   const entry=make(content,large?'textarea':'input','tc-input');
   entry.value=initial;entry.setAttribute('aria-label',title);
   const submit=action('確定',()=>fn(entry.value));submit.classList.add('btn-primary');
   entry.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing&&(!large||e.ctrlKey)){e.preventDefault();submit.click();}});
   entry.focus();entry.select();
  }
  function protect(){
   return !editing&&!edits.some(x=>x!==null)&&!sides.some((_,i)=>modes[i]==='paste'&&paste(i).value)||window.confirm('目前有文字或暫存修改。確定捨棄並更換來源？');
  }
  function fresh(){
   if(busy||reviewSession||returnToZip||!protect())return;
   if(editing)closeEditor(false);
   selected=null;
   sides.forEach((_,i)=>clearSide(i));saveSources([0,1]);resetResult();showSources(true);update();
   for(let i=0;i<2;i++)field('file-mode',i).click();
   field('pick',0).focus();list();
  }
  function saveJob(){
   if(busy||returnToZip||reviewSession||!ready()||editing)return setNotice('請先完成左右來源及編輯。');
   ask('儲存比較工作',label(0)+' ↔ '+label(1),name=>{
    if(!name.trim()||busy||reviewSession||returnToZip||!ready())return;
    const session=modes.includes('paste')||edits.some(v=>v!==null)||!memory.enabled;
    const items=files.map((f,i)=>modes[i]==='file'?{file:f.location,folder:folders[i]?.directory||null}:null);
    const job={name:name.trim(),items,session,group:'我的比較',time:Date.now()};
    if(session)job.values=modes.map((m,i)=>edits[i]??(m==='paste'?paste(i).value:null));
    jobs.unshift(job);selected=job;persist();list();
    setNotice(session?'含文字或未啟用來源記憶，工作只保留至關閉。':'已儲存來源位置，開啟時將重新驗證。');
   });
  }
  function openJob(job){
   if(busy||returnToZip||reviewSession||!protect())return;
   if(editing)closeEditor(false);
   run(async()=>{
    resetResult();showSources(true);
    const restored=await api.restoreSources(job.items);
    selected=job;job.time=Date.now();
    restored.forEach(({file,folder},i)=>{
     clearSide(i);folders[i]=folder;setFile(i,file);renderFolder(i);
     if(job.values?.[i]!=null){modes[i]='paste';paste(i).value=job.values[i];}
    });
    if(narrow.matches){overlay=false;panel();}
    persist();list();
    if(ready())await compare();else setNotice('部分來源已移動或無法讀取，請重新選擇。');
   });
  }
  function manage(j,event){
   const entries=[{caption:j.name}];
   const action=(label,run)=>entries.push({label,run,icon:label.includes('釘選')?'pin':label.includes('刪除')?'trash':label.includes('複製')?'copy':'folder',danger:label==='刪除工作',separator:label==='刪除工作'});
   const change=()=>{persist();list();};
   action(j.pin?'取消釘選':'釘選',()=>{j.pin=!j.pin;change();});
   for(const [k,title] of [['name','重新命名'],['group','移至群組']])action(title,()=>ask(title,j[k],s=>{if(s.trim()){j[k]=s.trim();change();}}));
   action('複製工作',()=>{jobs.unshift({...j,name:j.name+' (2)'});change();});
   action('刪除工作',()=>{if(confirm('只刪除此工作，不刪除檔案。確定繼續？')){jobs=jobs.filter(x=>x!==j);change();}});
   if(window.favoritesUI?.showMenu)window.favoritesUI.showMenu(event,entries);
   else dropdown(event.currentTarget,entries.slice(1).map(a=>[a.label,a.run]));
  }
  function list(){
   categories.replaceChildren();jobList.replaceChildren();
   icon(button(categories,'臨時比較',fresh),'plus');
   const sets=[jobs,jobs.filter(x=>x.pin),jobs.slice().sort((a,b)=>b.time-a.time),jobs.filter(x=>x.session)];
   ['全部工作','已釘選','最近使用','本次暫存'].forEach((label,i)=>{
    const el=button(categories,label,()=>{category=i;list();},category===i?'tc-selected':'');
    icon(el,['grid','pin','clock','doc'][i]);make(el,'small','',sets[i].length);
   });
   const filtered=sets[category].filter(j=>(j.group+j.name).toLowerCase().includes(input.value.toLowerCase()));
   if(!filtered.length&&input.value)make(jobList,'p','','沒有符合的工作');
   let group='';
   for(const j of filtered){
    if(group!==j.group&&category!==2){group=j.group;make(jobList,'p','',group);}
    const row=make(jobList,'div','tc-job'+(selected===j?' tc-selected':''));
    const open=button(row,j.name,()=>openJob(j));
    icon(open,j.pin?'pin':'doc');
    open.onkeydown=e=>{if(e.key==='ContextMenu'||e.key==='F10'&&e.shiftKey){e.preventDefault();manage(j,e);}};
    open.addEventListener('contextmenu',e=>{e.preventDefault();manage(j,e);});
    button(row,'⋯',e=>manage(j,{currentTarget:e.currentTarget})).title='管理工作';
   }
  }
  list();
  function grip(parent,kind,change){
   const target=make(parent,'div','tc-grip '+kind);
   target.tabIndex=0;target.setAttribute('role','separator');target.setAttribute('aria-label','拖曳或方向鍵調整尺寸');
   target.addEventListener('pointerdown',e=>{
    target.setPointerCapture(e.pointerId);
    let x=e.clientX,y=e.clientY;
    target.onpointermove=a=>{change(a.clientX-x,a.clientY-y);x=a.clientX;y=a.clientY;};
    target.onlostpointercapture=()=>{target.onpointermove=null;persist();saveLayout();};
   });
   target.onkeydown=e=>{
    if(!e.key.startsWith('Arrow'))return;
    e.preventDefault();const step=['ArrowLeft','ArrowUp'].includes(e.key)?-12:12;
    change(step,step);persist();saveLayout();
   };
  }
  grip(sidebar,'tc-side-grip',dx=>{saved.width=Math.max(190,Math.min(420,sidebar.offsetWidth+dx));panel();});
  const sideGrip=sidebar.querySelector('.tc-side-grip');
  sideGrip.setAttribute('aria-label','比較工作欄寬度');
  sideGrip.setAttribute('aria-orientation','vertical');
  sideGrip.setAttribute('aria-valuemin','190');sideGrip.setAttribute('aria-valuemax','420');
  const resetWidth=()=>{saved.width=224;panel();persist();saveLayout();};
  sideGrip.ondblclick=resetWidth;
  sideGrip.addEventListener('keydown',e=>{if(e.key==='Home'){e.preventDefault();resetWidth();}});
  panel();
  let split=prefs.layout.resultSplit;
  grip(root.querySelector('.tc-heads'),'tc-mid-grip',dx=>{
   split=Math.max(25,Math.min(75,split+100*dx/viewport.clientWidth));
   resize('resultSplit',split);
  });
  heading.prepend(icon(button(heading,'展開工作面板',toggle,'tc-show'),'panel',true));
  $('title').textContent='檔案比較';
  const tabs=make(heading,'div','tc-tabs');actions.before(tabs);
  for(const [key,name] of Object.entries({folder:'資料夾',file:'檔案',archive:'ZIP 比較',text:'文字比較',zip:'ZIP 更新'})){
   const tab=button(tabs,name,()=>{
    const nav=document.getElementById('text-workspace-mode');
    if(nav&&key!=='text'){nav.value=key;nav.dispatchEvent(new Event('change'));}
   },key==='text'?'tc-selected':'');
   tab.dataset.key=key;
  }
  $('unit').value='block';
  const filters=root.querySelector('.text-compare-filters');
  const cancel=button(actions,'取消比較',()=>api.cancel().catch(setError));
  const newJob=button(actions,'＋ 新增比較',fresh,'btn-primary');
  // A single non-modal menu, anchored to the command that opened it.
  const fly=make(root,'div','tc-popup');
  fly.setAttribute('role','menu');fly.hidden=true;
  let trigger=null;
  function dismiss(restore=false){
   fly.hidden=true;trigger?.setAttribute('aria-expanded','false');
   if(restore)trigger?.focus();trigger=null;
  }
  function dropdown(anchor,entries,point){
   if(!point&&anchor===trigger)return dismiss(true);
   dismiss();trigger=anchor;fly.replaceChildren();
   anchor.setAttribute('aria-expanded','true');
   for(const entry of entries){
    if(typeof entry==='string'){make(fly,'small','',entry);continue;}
    const [name,fn,disabled=false,key='',symbol,hint]=entry;
    const item=button(fly,name,()=>{dismiss(true);fn();});
    if(hint)item.title=hint;
    item.disabled=disabled;item.setAttribute('role','menuitem');
    if(symbol)icon(item,symbol);
    if(key)make(item,'kbd','',key);
   }
   fly.hidden=false;
   const rect=anchor.getBoundingClientRect(),bounds=root.getBoundingClientRect();
   fly.classList.toggle('tg-context',!!point);
   if(point){
    fly.style.left=Math.max(4,Math.min(bounds.width-fly.offsetWidth-4,point.x-bounds.left))+'px';
    fly.style.top=Math.max(4,Math.min(bounds.height-fly.offsetHeight-4,point.y-bounds.top))+'px';
    fly.querySelector('button:enabled')?.focus({preventScroll:true});return;
   }
   const x=Math.max(5,Math.min(bounds.width-fly.offsetWidth-5,rect.right-bounds.left-fly.offsetWidth));
   fly.style.left=x+'px';
   fly.style.top=Math.max(4,Math.min(bounds.height-fly.offsetHeight-5,rect.bottom-bounds.top+5))+'px';
   fly.querySelector('button:enabled')?.focus({preventScroll:true});
  }
  document.addEventListener('pointerdown',e=>{if(trigger&&!fly.contains(e.target)&&!trigger.contains(e.target))dismiss();},true);
  window.addEventListener('resize',()=>dismiss());
  fly.onkeydown=e=>{
   e.stopPropagation();
   if(e.key==='Escape'){e.preventDefault();dismiss(true);return;}
   if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='c'&&fly.classList.contains('tg-context')){
    e.preventDefault();fly.querySelector('button:enabled')?.click();return;
   }
   if(e.key==='Tab'){dismiss(true);return;}
   const items=[...fly.querySelectorAll('button:enabled')],idx=items.indexOf(document.activeElement);
   const n=({Home:0,End:items.length-1,ArrowUp:idx-1,ArrowDown:idx+1})[e.key];
   if(n!==undefined&&items.length){e.preventDefault();items[(n+items.length)%items.length].focus();}
  };
  const more=button(actions,'更多 ⋯',()=>{
   const entries=['工作',['儲存工作',saveJob,!ready()||busy||!!reviewSession||!!editing,'Ctrl+S','doc'],
    ['管理工作',()=>sidebar.querySelector('.tc-wide').click(),busy||!!reviewSession,'','folder']];
   if(!reviewSession&&!returnToZip)entries.push('來源',[memory.enabled?'✓ 記住來源':'記住來源',()=>$('remember').click(),busy],
    ['交換左右',()=>$('swap').click(),$('swap').disabled,'','swap'],['清除來源',()=>$('clear').click(),$('clear').disabled]);
   entries.push('導覽',['第一處差異',()=>$('first').click(),!result||$('first').disabled,'Alt+Home','up'],
    ['最後一處差異',()=>$('last').click(),!result||$('last').disabled,'Alt+End','down'],
    ['跳至行號',gotoLine,!result,'Ctrl+G'],'顯示',['目前差異明細',()=>$('current-detail').click(),$('current-detail').disabled],
    ['日誌摘要',()=>$('log-summary').click(),$('log-summary').disabled],[wrap?'✓ 自動換行':'自動換行',()=>$('wrap').click(),busy],
    ['左右等寬',()=>{split=50;resize('resultSplit',50);saveLayout();}],['專注模式',focusMode,false,'','full']);
   if(!reviewSession&&!returnToZip)entries.push('編輯',['復原',()=>historyStep(true),!past.length,'Ctrl+Z'],['重做',()=>historyStep(false),!future.length,'Ctrl+Y'],
    ['還原原始來源',()=>$('restore').click(),$('restore').disabled||$('restore').hidden],['比較條件',conditions,busy||!!editing,'','settings'],['比較設定',showPreferences,busy]);
   const pages=[],groups=[];
   for(const entry of entries){
    if(typeof entry==='string')groups.push([entry,[]]);
    else groups.at(-1)[1].push(entry);
   }
   for(const [title,items] of groups){
    if(title==='工作')pages.push(...items);
    else pages.push([title+'　›',()=>dropdown(more,[['‹　返回',()=>dropdown(more,pages)],title,...items])]);
   }
   if(!reviewSession&&!returnToZip)pages.push(['合併　›',()=>mergeOptions(more),$('review-start').disabled]);
   pages.push(['輸出　›',()=>output.click(),!result||output.disabled||!!editing],
    ['快捷鍵說明',()=>{menu('文字比較快捷鍵');for(const line of ['Ctrl+F　搜尋　　Ctrl+G　跳至行號','Alt+↑ / ↓　上一處／下一處差異','Alt+← / →　採用另一側內容','Ctrl+E　編輯　　Ctrl+Enter　套用','Ctrl+Z / Y　撤銷／重做　　Esc　關閉或退出'])make(content,'p','tc-section',line);}]);
   dropdown(more,pages);
  });
  more.setAttribute('aria-haspopup','menu');
  actions.append(more,newJob);
  icon(more,'more',true);newJob.textContent='新增比較';icon(newJob,'plus');
  function focusMode(){
   const on=root.classList.toggle('tc-focus');
   const toggle=filters.querySelector('.tc-focus-toggle');
   toggle.title=on?'退出專注 · Esc':'專注';toggle.setAttribute('aria-label',toggle.title);toggle.setAttribute('aria-pressed',on);
  }
  button(filters,'專注',focusMode,'tc-focus-toggle');
  let lastThree=null,previousDetail=false;
  const detail=make($('comparison'),'div','tc-detail');
  detail.hidden=true;
  const detailHead=make(detail,'div','tc-detail-head');
  make(detailHead,'strong','','目前差異明細');
  const detailClose=button(detailHead,'✕',()=>{detail.hidden=true;updateDetail();});detailClose.title='關閉明細';
  const detailPair=make(detail,'div','tc-detail-pair');
  const customDetail=button(detailHead,'自訂內容',()=>$('three-edit').click());
  detailHead.insertBefore(customDetail,detailHead.children[1]);
  const modeButton=button(detailHead,'並排 ▾',()=>{
   dropdown(modeButton,[['並排明細','pair'],['行內明細','inline'],['字元明細','char'],['合併預覽','merge']].map(([label,key])=>[label,()=>{
    saved.detailMode=key;persist();updateDetail();
   },key==='merge'&&!reviewSession]));
  });
  detailHead.insertBefore(modeButton,customDetail);
  const detailSize=button(detailHead,'高度 ▾',()=>dropdown(detailSize,[
   ['自動適應內容',()=>{delete saved.height;persist();updateDetail();}],
   ...[['小',.2],['中',.31],['大',.45]].map(([name,ratio])=>[name,()=>{saved.height=Math.round(body.clientHeight*ratio);persist();fitDetail();}]),
   ['固定目前高度',()=>{saved.height=detail.offsetHeight;persist();}],
   ['展開',()=>{saved.height=500;persist();updateDetail();}],
   ['恢復預設高度',()=>{delete saved.height;persist();updateDetail();}]
  ]));
  detailHead.insertBefore(detailSize,customDetail);
  detailHead.ondblclick=()=>{delete saved.height;persist();updateDetail();};

  function fitDetail(){
   if(detail.hidden||editing)return;
   const bound=Math.max(100,Math.floor(body.clientHeight*.30));
   const contentHeight=detailHead.offsetHeight+detailPair.scrollHeight+6;
   const maxHeight=Math.min(500,Math.floor(body.clientHeight*.55));
   const height=Math.min(maxHeight,saved.height||Math.min(bound,Math.max(120,contentHeight)));
   detail.style.height=height+'px';
   const handle=detail.querySelector('.tc-detail-grip');
   if(handle){
    handle.setAttribute('aria-valuemin',String(Math.min(90,maxHeight)));
    handle.setAttribute('aria-valuemax',String(maxHeight));
    handle.setAttribute('aria-valuenow',String(Math.round(height)));
    handle.setAttribute('aria-valuetext',Math.round(height)+' px');
   }
   detail.classList.toggle('tc-vertical',!!saved.vertical);
   detail.classList.toggle('tc-nowrap',!reading.panWrap);
   stackButton.textContent=saved.vertical?'上下':'並排';
   panelWrap.setAttribute('aria-pressed',reading.panWrap);
   for(const t of panelTabs)t.setAttribute('aria-pressed',t===panelTabs[lineInspection?1:saved.detailMode==='merge'&&reviewSession?2:0]);
   panelTabs[2].disabled=!reviewSession||!!result?.readOnly;
   searchDetail();
  }
  const full=button(detailHead,'放大查看',()=>{if(lineInspection)showLogDetail(...lineInspection);});
  const resume=button(detailHead,'返回差異',()=>updateDetail());
  let lineInspection=null;full.hidden=resume.hidden=true;detailHead.append(detailClose);
  const panelTabs=['差異明細','完整行對照','合併預覽'].map((t,i)=>button(detailHead,t,()=>{
   if(i===1){
    const r=result?.rows[anchorIndex>=0?anchorIndex:targets()[activeChange]];
    if(r)showLine(r,r[1],r[3]);return;
   }
   saved.detailMode=i===2?'merge':'pair';persist();updateDetail();
  }));
  const stackButton=button(detailHead,'並排',()=>{saved.vertical=!saved.vertical;persist();fitDetail();});
  const panelQuery=make(detailHead,'input','tc-panel-query');panelQuery.type='search';panelQuery.placeholder='搜尋明細';panelQuery.setAttribute('aria-label','搜尋明細');
  const panelWrap=button(detailHead,'換行',()=>{reading.panWrap=!reading.panWrap;window.smartPreview?.save({...window.smartPreview.settings(),panWrap:reading.panWrap});fitDetail();});
  detailHead.firstElementChild.after(...panelTabs,stackButton,panelQuery,panelWrap);detailHead.append(detailClose);
  let panelHit=0;
  function searchDetail(){
   for(const mark of detailPair.querySelectorAll('.tc-panel-match')){const parent=mark.parentNode;mark.replaceWith(mark.textContent);parent.normalize();}
   const q=panelQuery.value;if(!q){panelQuery.title='搜尋明細';return;}
   const pattern=new RegExp(q.replace(/[.*+?^{}$()|[\]\\]/g,'\\$&'),'iu');
   const walk=document.createTreeWalker(detailPair,NodeFilter.SHOW_TEXT),parts=[];
   while(walk.nextNode())if(walk.currentNode.parentElement.closest('code,pre'))parts.push(walk.currentNode);
   let count=0;
   for(let text of parts){
    let at;
    while(count<1000&&(at=text.data.search(pattern))>=0){
     const hit=text.splitText(at);text=hit.splitText(q.length);
     const mark=element('mark',hit.data);mark.className='tc-panel-match';hit.replaceWith(mark);count++;
    }
   }
   panelQuery.title=count+' 筆符合';detailPair.querySelectorAll('.tc-panel-match')[panelHit%count]?.scrollIntoView({block:'nearest'});
  }
  panelQuery.oninput=()=>{panelHit=0;searchDetail();};
  panelQuery.onkeydown=e=>{if(e.key==='Enter'){panelHit++;searchDetail();}};
  function showLine(row,left,right){
   lineInspection=[row,left,right];detail.hidden=false;
   detailHead.firstElementChild.textContent=row[0]&&row[2]&&left===right?'內容相同':'第 '+(row[0]||row[2])+' 行';
   modeButton.hidden=customDetail.hidden=true;
   full.hidden=resume.hidden=false;
   detailPair.classList.add('inline-line-pair');
   fillLineDetail(detailPair,row,left,right);
   for(const toggle of [expand,detailToggle])toggle.setAttribute('aria-pressed','true');
   fitDetail();
  }
  function updateDetail(){
   lineInspection=null;full.hidden=resume.hidden=true;modeButton.hidden=false;
   detailPair.classList.remove('inline-line-pair');
   for(const toggle of [expand,detailToggle])toggle.setAttribute('aria-pressed',String(!detail.hidden&&!editing));
   if(detail.hidden||editing)return;
   modeButton.textContent=(saved.detailMode==='merge'&&reviewSession?'合併預覽':saved.detailMode==='inline'?'行內明細':saved.detailMode==='char'?'字元明細':'並排')+' ▾';
   const block=reviewBlock();
   if(!result||!(block>=0)){detail.hidden=true;return;}
   const start=result.differences[block],end=result.differences[block+1]??result.rows.length;
   detailHead.firstElementChild.textContent=(block+1)+' / '+result.differences.length;
   customDetail.hidden=!reviewSession||$('three-edit').hidden;customDetail.disabled=busy;
   detailPair.replaceChildren();
   const bar=make(detailPair,'div','tm-names'),zip=isZipReview();
   for(const i of zip?[1,0]:[0,1]){
    const name=make(bar,'div','',sideTitle(i)+' · '+label(i));
    icon(button(name,'複製區塊',()=>{
     const parts=[];for(let k=start;k<end&&result.rows[k][4]===block+1;k++)parts.push(result.rows[k][2*i+1]||'');
     navigator.clipboard.writeText(parts.join('')).then(()=>setNotice('已複製區塊'),setError);
    }),'copy',true);
   }
   const viewBox=make(detailPair,'div','tm-block');
   if(saved.detailMode==='merge'&&reviewSession){
    bar.replaceChildren();make(bar,'strong','','結果預覽 · 尚未寫入');
    const jump=button(bar,'下一未決',()=>$('review-next').click());jump.disabled=$('review-next').disabled;
    const out=button(bar,'預覽合併結果',()=>$('review-preview').click());out.disabled=$('review-preview').disabled;
    if(reviewReady()){
     const text=reviewSession.customText??merge.compose(result,reviewSession.decisions,reviewSession.whole,!zip,reviewSession.kind==='standalone').text;
     make(viewBox,'pre','',text||'空白結果');
    }else{
     for(let j=0;j<reviewSession.decisions.length;j++){
      const pick=reviewSession.decisions[j],b=differenceSummary.blocks[j];
      if(!pick){button(viewBox,'區塊 '+(j+1)+' · 未決',()=>selectDifference(byBlock()?j:changedLines.indexOf(b.start)));continue;}
      const slice=result.rows.slice(b.start,b.end+1).map(r=>[...r.slice(0,4),1]);
      const part=merge.compose({rows:slice,differences:[0],threeWay:result.threeWay},[pick],null,!zip,reviewSession.kind==='standalone');
      make(viewBox,'pre','','區塊 '+(j+1)+' · '+reviewLabels()[decisionKey(pick)]+'\n'+(part.text||'此區塊將移除'));
     }
    }
    fitDetail();return;
   }
   viewBox.classList.toggle('tg-inline',saved.detailMode==='inline');
   for(let k=start;k<end&&result.rows[k][4]===block+1&&k<start+150;k++)paintPair(viewBox,result.rows[k],zip,saved.detailMode==='char'?'char':visual.unit);
   if(result.rows[start+150]?.[4]===block+1)make(viewBox,'small','','明細限 150 行，完整內容見上方');
   const origin=result.threeWay?.blocks[block];
   detail.style.height='100px';
   if(origin)make(viewBox,'pre','','基準 · '+(origin.base||'無對應行'));
   fitDetail();
  }
  grip(detail,'tc-detail-grip',(_,dy)=>{saved.height=Math.min(500,Math.max(90,detail.offsetHeight-dy));fitDetail();});
  detail.querySelector('.tc-detail-grip').ondblclick=detailHead.ondblclick;
  detail.querySelector('.tc-detail-grip').setAttribute('aria-orientation','horizontal');
  window.addEventListener('resize',fitDetail);
  detail.style.height=(saved.height||140)+'px';
  const expand=button(filters,'明細',()=>{detail.hidden=!detail.hidden;updateDetail();});
  const condition=button(filters,'比較條件',conditions);
  const revert=button(filters,'重設條件',()=>{
   Object.keys(options).forEach(k=>delete options[k]);ignoreEol=false;refresh();
  });
  const findOptions={};
  const findBar=make($('find'),'div','tc-find-tools');
  for(const [key,title] of Object.entries({sensitive:'區分大小寫',word:'全字',regex:'正規表示式',changes:'只搜尋差異',both:'同步左右'})){
   const el=button(findBar,title,()=>{
    findOptions[key]=!findOptions[key];el.setAttribute('aria-pressed',String(findOptions[key]));
    if(findOptions.both)field('find',1-side).value=field('find',side).value;
    scanFind(0);scanFind(1);renderResults(visibleRow);
   });
  }
  for(const [i,short] of ['Aa','全字','.*','只搜差異','同步左右'].entries()){
   const el=findBar.children[i];el.setAttribute('aria-label',el.title);el.textContent=short;
  }
  button(findBar,'取代',replaceText);
  button(findBar,'✕',()=>showFind(false));
  const options={},visual={};
  let reading=window.smartPreview?.settings()||{max:6,sync:true,auto:true,syntax:true,panWrap:true};
  function applyReading(cfg,initial=false){
   reading=cfg;visual.plain=!cfg.syntax;visual.spaces=cfg.spaces;
   if(!initial){
    wrap=prefs.wrap=cfg.wrap;prefs.layout.fontSize=cfg.size;applyLayout();saveLayout();
    if(result){renderResults(visibleRow);updateDetail();}
   }
  }
  applyReading(reading,true);
  window.addEventListener('smart-preferences',e=>applyReading(e.detail));
  icon(button(actions,'預覽偏好',()=>window.smartPreview?.preferences(4)),'settings',true);
  const selectedLines=new Set(),folds=new Map();
  let anchorIndex=-1,readingRows,word=-1,wordRow=-1;
  function chooseRow(index,event){
   if(!event.shiftKey&&!event.ctrlKey&&!event.metaKey)selectedLines.clear();
   if(event.shiftKey&&anchorIndex>=0){
    for(let k=Math.min(index,anchorIndex);k<=Math.max(index,anchorIndex);k++)selectedLines.add(k);
   }else{
    anchorIndex=index;
    if(selectedLines.has(index))selectedLines.delete(index);else selectedLines.add(index);
   }
   for(const node of rowBody.querySelectorAll('[data-index]'))node.classList.toggle('tc-selected',selectedLines.has(+node.dataset.index));
  }
  function setupReading(row,index){
   if(readingRows!==result.rows){readingRows=result.rows;folds.clear();selectedLines.clear();anchorIndex=wordRow=word=-1;}
   row.classList.toggle('tc-selected',selectedLines.has(index));
   row.addEventListener('click',e=>{
    if(e.target.closest('button,textarea')||window.getSelection()?.toString())return;
    chooseRow(index,e);
    if(lineInspection){const r=result.rows[index];showLine(r,r[1],r[3]);}
   });
   row.measureReading=()=>{
    const pair=[...row.querySelectorAll('code[data-line-preview]')];
    if(!pair.length)return;
    const open=folds.get(index)??(reading.auto&&targets()[activeChange]===index);
    for(const code of pair){
     code.style.maxHeight=wrap&&!open&&reading.max!==999?reading.max+'lh':'none';
     if(!wrap)code.onscroll=()=>{if(reading.sync)for(const other of pair)if(other!==code&&Math.abs(other.scrollLeft-code.scrollLeft)>1)other.scrollLeft=code.scrollLeft;};
    }
    if(!wrap||reading.max===999)return;
    const omitted=Math.max(...pair.map(c=>Math.round(c.scrollHeight/parseFloat(getComputedStyle(c).lineHeight))))-reading.max;
    if(omitted<=0)return;
    for(const c of pair){
     const b=button(c.parentNode,open?'收合長行':'展開其餘 '+omitted+' 行',e=>{
      e.stopPropagation();folds.set(index,!open);scrolling.remeasure();
      document.getElementById(row.id)?.querySelector('.tc-long')?.focus({preventScroll:true});
     },'tc-long');
     b.setAttribute('aria-expanded',open);c.nextElementSibling.hidden=false;
    }
   };
  }
  function goWord(delta,auto=false){
   const i=targets()[activeChange];
   const row=document.getElementById('text-compare-row-'+i);
   if(!row)return;
   if(!auto&&folds.get(i)!==true){folds.set(i,true);scrolling.remeasure();}
   const current=document.getElementById('text-compare-row-'+i);
   if(!current)return;
   const marks=node=>[...node.querySelectorAll('code mark:not(.text-compare-find-mark)')].filter(m=>m.textContent.length);
   const cells=[...current.querySelectorAll('.tc-line')],n=Math.max(0,...cells.map(x=>marks(x).length));
   if(!n){if(!auto)setNotice('此行沒有可定位的修改字詞。');return;}
   word=auto?0:((wordRow===i?word:delta>0?-1:0)+delta+n)%n;wordRow=i;
   for(const old of root.querySelectorAll('.tc-current-word'))old.classList.remove('tc-current-word');
   const detailRow=detailPair.querySelectorAll('.tm-line')[i-result.differences[reviewBlock()]];
   for(const cell of [...cells,...(detailRow?.querySelectorAll('.tc-line')||[])]){
    const hit=marks(cell)[word];if(!hit)continue;
    hit.classList.add('tc-current-word');
    if(!auto||reading.auto&&!folds.has(i)&&cell.querySelector('.tc-long'))hit.scrollIntoView({block:'nearest',inline:'nearest'});
   }
  }
  function conditions(){
   const positive=k=>['plain','hideLines','noMarks'].includes(k);
   const read=k=>positive(k)?!inputs[k].checked:inputs[k].checked;
   menu('比較與顯示條件');
   const values={...options,...visual,ignoreEol};
   const inputs={};make(content,'strong','tc-section','文字比較');
   for(const [key,label] of Object.entries({ignoreEol:'忽略換行格式',finalEol:'忽略檔案末尾換行',fold:'忽略大小寫',trimStart:'忽略行首空白',trimEnd:'忽略行尾空白',space:'忽略全部水平空白',collapse:'合併連續水平空白',blank:'忽略空白行',tab:'Tab 視為四個空白',comment:'忽略整行註解',move:'偵測移動行',spaces:'顯示空白符號',eol:'顯示換行格式',plain:'顯示語法顏色',hideLines:'顯示行號',noMarks:'顯示行內差異'})){
    if(key==='trimStart')make(content,'strong','tc-section','空白處理');
    if(key==='comment')make(content,'strong','tc-section','程式碼比較');
    if(key==='spaces')make(content,'strong','tc-section','顯示選項');
    const row=make(content,'label','');
    const box=inputs[key]=make(row,'input','');box.type='checkbox';box.checked=positive(key)?!values[key]:!!values[key];row.append(label);
   }
   inputs.space.onchange=()=>validate();
   const alignment=make(content,'label','');
   const similar=make(alignment,'input','');similar.type='checkbox';similar.checked=visual.align!==false;alignment.append('相似行配對');
   const unitLabel=make(content,'label','','行內差異');
   const precision=make(unitLabel,'select','');precision.add(new Option('自動（單字優先）','word'));precision.add(new Option('字元','char'));precision.value=visual.unit||'word';
   const advanced=make(content,'details','tc-section');make(advanced,'summary','','進階條件');advanced.open=!!options.exclude;
   const exclude=make(content,'input','tc-input');
   exclude.placeholder='忽略行規則（正規表示式）';exclude.maxLength=160;exclude.value=options.exclude||'';
   const count=make(content,'input','tc-input');count.type='number';count.min='0';count.max='100';count.value=String(context);
   count.setAttribute('aria-label','上下文行數');
   const err=make(content,'small','tc-section');err.setAttribute('role','alert');
   make(advanced,'div','','忽略行規則（正規表示式）');advanced.append(exclude);
   make(advanced,'small','','例　^DEBUG　忽略以 DEBUG 開頭的行');
   const countRow=make(advanced,'div','tg-count','上下文行數');countRow.append(count);
   const recipes={'完全比較':[],'忽略空白':['space','blank'],'程式碼比較':['ignoreEol','trimEnd','move'],'SQL 比較':['ignoreEol','fold','trimEnd','comment'],'JSON 比較':['ignoreEol','trimStart','trimEnd'],'Log 比較':['ignoreEol','trimEnd']};
   const select=make(content,'select','tm-recipes');
   select.hidden=true;
   button(content,'常用條件 ▾',()=>{
    const panel=make(dialog,'dialog','tc-dialog tm-output');
    panel.addEventListener('close',()=>panel.remove(),{once:true});
    const head=make(panel,'div','tm-head');
    make(head,'h2','','常用比較條件');
    icon(button(head,'關閉',()=>panel.close()),'close',true);
    const list=make(panel,'div','tm-list');
    for(const option of Array.from(select.options).slice(1)){
     const labels=recipes[option.value]?.map(k=>inputs[k].parentElement.textContent).join('、');
     const btn=button(list,option.text,()=>{panel.close();select.value=option.value;select.onchange();});
     if(labels)make(btn,'small','',labels);
    }
    panel.showModal();
   },'tm-presets');
   select.add(new Option('常用條件…',''));
   for(const name of Object.keys(recipes))select.add(new Option(name,name));
   select.add(new Option('儲存常用條件','save'));select.add(new Option('載入常用條件','load'));
   const savedRule=button(content,'儲存常用條件',()=>{
    saved.rules={align:similar.checked,unit:precision.value,values:Object.fromEntries(Object.entries(inputs).map(([k,v])=>[k,read(k)])),exclude:exclude.value,context:count.value};persist();err.textContent='已儲存至本機';
   });
   const loadRule=button(content,'載入常用條件',()=>{
    if(!saved.rules?.values)return;
    for(const [k,v] of Object.entries(inputs))v.checked=positive(k)?!saved.rules.values[k]:!!saved.rules.values[k];
    similar.checked=saved.rules.align!==false;precision.value=saved.rules.unit||'word';
    exclude.value=saved.rules.exclude;count.value=saved.rules.context;validate();
   });
   savedRule.hidden=loadRule.hidden=true;
   select.onchange=()=>{
    const name=select.value;select.value='';
    if(name==='save')return savedRule.click();
    if(name==='load')return saved.rules?loadRule.click():err.textContent='尚未儲存條件';
    if(!recipes[name])return;
    for(const [key,input] of Object.entries(inputs))input.checked=positive(key)||recipes[name].includes(key);
    exclude.value=name==='Log 比較'?'^DEBUG':'';advanced.open=!!exclude.value;count.value='3';validate();
   };
   action('恢復預設',()=>{Object.keys(options).forEach(k=>delete options[k]);ignoreEol=false;context=3;Object.keys(visual).forEach(k=>delete visual[k]);refresh();});
   action('取消',()=>{});
   const applyRule=action('套用',()=>{
    try{new RegExp(exclude.value,'u');}catch{return setError(Error('行規則格式有誤。'));}
    context=Math.max(0,Math.min(100,Math.floor(+count.value)));
    for(const [key,box] of Object.entries(inputs)){
     if(key==='ignoreEol')ignoreEol=box.checked;
     else (['spaces','move','eol','plain','hideLines','noMarks'].includes(key)?visual:options)[key]=read(key);
    }
    visual.align=similar.checked;visual.unit=precision.value;options.exclude=exclude.value;refresh();
   });
   applyRule.classList.add('btn-primary');
   function validate(){
    let error='';
    try{new RegExp(exclude.value,'u');}catch{error='正規表示式格式有誤';}
    if(!count.checkValidity()||!count.value)error='上下文行數應為 0 至 100 的整數';
    err.textContent=error;err.hidden=!error;
    for(const key of ['trimStart','trimEnd','tab','collapse']){
     inputs[key].disabled=inputs.space.checked;
     inputs[key].parentElement.title=inputs.space.checked?'已由忽略全部水平空白涵蓋':'';
    }
    applyRule.disabled=savedRule.disabled=!!error;
   }
   exclude.oninput=count.oninput=validate;validate();
  }
  function refresh(){if(ready())run(()=>compare(edits,true));else update();}


  let side=0,past=[],future=[],moved=new Set(),lastRows=null;
  const canWrite=()=>result&&!result.readOnly&&!result.filtered&&!busy&&!editing&&!reviewSession&&!returnToZip;
  function historyStep(back){
   const source=back?past:future;
   if(!canWrite()||!source.length)return;
   const target=source.at(-1);
   run(async()=>{
    const before=[...edits];
    await compare(target,true,false);
    source.pop();(back?future:past).push(before);
   });
  }
  function modify(index,text,anchor){
   if(!canWrite())return;
   const next=[...edits];next[index]=text;
   run(async()=>{
    await compare(next,true);
    const pos=changedLines.findIndex(v=>v>=anchor);
    if(pos>=0){activeChange=byBlock()?result.rows[changedLines[pos]][4]-1:pos;scrolling.jump(changedLines[pos]);highlight();}
    else scrolling.jump(Math.min(anchor,Math.max(0,result.rows.length-1)));
    setNotice('已暫存修改，原檔未變更。Ctrl+Z 撤銷，逐段合併可輸出。');
   });
  }
  function transfer(to,index,advance){
   const change=result?.rows[index]?.[4];
   if(!change||busy||result.readOnly)return;
   if(reviewSession){
    selectDifference(byBlock()?change-1:changedLines.indexOf(index));
    chooseBlock(to?'incoming':'current');return;
   }
   if(!canWrite())return setNotice('請先清除比較條件或結束審查。');
   modify(to,model.replaceBlock(result.rows,change,to),advance?result.differences[change]??index:index);
  }
  function replaceText(){
   const search=searches[side];
   if(search.query!==field('find',side).value)scanFind(side);
   if(!canWrite()||!search.hits.length)return setNotice('先在可編輯的來源搜尋文字。');
   const snapshot=result;
   ask('取代'+sideTitle(side)+'命中內容', '',value=>{
    if(snapshot!==result||!search.hits.length)return;
    const start=search.active<0?0:search.active;
    const change=all=>{
     const lines=result.rows.map(row=>row[side*2+1]);
     for(let i=all?search.hits.length-1:start;i>=(all?0:start);i--){
      const k=search.hits[i],m=search.offsets[i],s=lines[k];
      lines[k]=s.slice(0,m.index)+value+s.slice(m.index+m[0].length);
     }
     modify(side,lines.join(''),search.hits[start]);
    };
    menu('取代預覽');make(content,'pre','',search.offsets[start][0]+' → '+value);
    action('取代目前一筆',()=>change(false));
    action('全部取代（'+search.hits.length+'）',()=>change(true),search.hits.length>=100000);
   });
  }
  function gotoLine(){
   if(!result)return;
   ask('跳至'+sideTitle(side)+'行號','1',n=>{
    const index=result.rows.findIndex(r=>r[side*2]===Number(n)&&Number(n)>0);
    if(index<0)return setNotice('找不到指定行。');
    reveal(index);scrolling.jump(index,true);
   });
  }
  function reveal(index){
   if($('display').value!=='all'){restoreDisplay??=$('display').value;$('display').value='all';}
   renderResults(index);
  }
  function inline(cell,index,i){
   if(!canWrite()||logSummary||cell.querySelector('textarea'))return;
   const lines=result.rows.map(r=>r[2*i+1]),before=lines[index];
   const input=make(cell,'textarea','tc-inline');
   input.value=stripEnding(before);input.rows=2;
   input.setAttribute('aria-label','編輯目前行，Enter 套用，Shift+Enter 換行，Esc 取消');
   cell.querySelector('code').hidden=true;
   const close=()=>{input.remove();cell.querySelector('code').hidden=false;};
   input.addEventListener('keydown',e=>{
    e.stopPropagation();
    if(e.isComposing)return;
    if(e.key==='Escape'){close();return;}
    if(e.key!=='Enter'||e.shiftKey)return;
    e.preventDefault();
    const eol=before.slice(stripEnding(before).length);
    lines[index]=input.value.replaceAll('\n',eol||'\n')+eol;
    close();modify(i,lines.join(''),index);
   });
   input.addEventListener('blur',()=>{if(input.isConnected){if(input.value!==stripEnding(before)&&confirm('套用此行修改？'))input.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}));else close();}});
   input.focus();
  }
  let menuGeneration=0;
  async function openRowMenu(cell,items,rect,e){
   const token=++menuGeneration,before=result,session=reviewSession;
   const valid=()=>token===menuGeneration&&result===before&&session===reviewSession&&cell.isConnected&&!root.hidden&&!busy&&!editing;
   dismiss();
   const entries=items.slice(1);
   let pick;
   try{
    pick=await api.rowMenu(entries.map(([label,,disabled])=>[label,!!disabled,label==='自動換行'?wrap:label==='顯示空白符號'?!!visual.spaces:null]),{
     caption:items[0],x:e.clientX||rect.left+8,y:e.clientY||rect.top+12
    });
   }catch{pick=-1;}
   if(!valid())return;
   if(pick===null){cell.focus({preventScroll:true});return;}
   if(pick===-1){
    setNotice('選單無法開啟，請返回比較視窗後重試。');
    return;
   }
   const action=entries[pick];
   if(action&&!action[2])action[1]();
  }
  function decorate(row,index){
   setupReading(row,index);
   const data=result.rows[index],block=data[4];
   if(moved.has(index))row.classList.add('tc-moved');
   for(const i of [0,1]){
    const cell=row.children[1+2*i];
    cell.addEventListener('pointerdown',()=>{side=i;});
    if(data[i*2])cell.addEventListener('dblclick',e=>{if(!e.target.closest('button,textarea'))inline(cell,index,i);});
    const gutter=row.children[2*i];
    cell.tabIndex=index===(targets()[activeChange]??0)?0:-1;
    cell.id=row.id+'-cell-'+i;
    const context=e=>{
     if(e.target.closest('input,textarea,select,[contenteditable]'))return;
     e.preventDefault();if(busy||editing)return;side=i;
     const selected=window.getSelection();
     const text=selected&&cell.contains(selected.anchorNode)&&cell.contains(selected.focusNode)?selected.toString():'';
     const write=value=>api.copyRow(value);
     const copy=value=>write(value).then(()=>setNotice('已複製'),setError);
     const items=[sideTitle(i)+' · '+(data[i*2]?'第 '+data[i*2]+' 行':'無對應行')];
     if(!selectedLines.has(index))chooseRow(index,{});
     if(selectedLines.size>1){
      items[0]=sideTitle(i)+' · 已選 '+selectedLines.size+' 行';
      const lines=[...selectedLines].sort((a,b)=>a-b).map(j=>result.rows[j][2*i+1]).join('');
      items.push(['複製選取行',()=>copy(lines),!lines]);
     }else if(block)items[0]+=' · 區塊 '+block;
     if(text)items.push(['複製選取文字',()=>copy(text),false,'Ctrl+C','copy']);
     items.push(['複製本行',()=>copy(data[i*2+1]),!data[i*2],'','copy']);
     if(block)items.push(['複製差異區塊',()=>{
      const {start,end}=differenceSummary.blocks[block-1];
      copy(result.rows.slice(start,end+1).map(row=>row[i*2+1]).join(''));
     },!differenceSummary]);
     items.push(['複製全部內容',()=>copy(result.rows.map(r=>r[i*2+1]).join('')),!!result.filtered||!!result.readOnly]);
     items.push(['搜尋'+(text?'選取文字':''),()=>{
      showFind(true,i);
      if(text){const f=field('find',i);f.value=text.slice(0,256);f.dispatchEvent(new Event('input'));findNext(i,1);}
     },false,'Ctrl+F','search'],['跳至行號',gotoLine,false,'Ctrl+G'],
     ['上一處差異',()=>$('prev').click(),$('prev').disabled,'Alt+↑','up'],
     ['下一處差異',()=>$('next').click(),$('next').disabled,'Alt+↓','down']);
     if(!reviewSession)items.push(['就地編輯',()=>inline(cell,index,i),!canWrite()||!data[i*2]||logSummary]);
     if(block&&!result.readOnly&&!result.filtered)for(const to of [0,1]){
      items.push([reviewSession?(to?'採用左側':'採用右側'):(to?'套用至右側':'套用至左側'),
       ()=>transfer(model.displaySlot(isZipReview(),to),index,true),busy,to?'Alt+→':'Alt+←',to?'right':'left']);
     }
     if(block&&reviewSession&&!result.readOnly&&!result.filtered)items.push(['保留兩者',()=>{
      selectDifference(byBlock()?block-1:changedLines.indexOf(index));chooseBlock('both');
     },busy]);
     items.push(['查看完整行',()=>showLine(data,data[1],data[3])]);
     if(block&&reviewSession&&!result.readOnly&&!result.filtered&&reviewSession.decisions[block-1])items.push(['清除區塊決定',()=>{
      selectDifference(byBlock()?block-1:changedLines.indexOf(index));chooseBlock(null);
     }]);
     if(block)items.push(['顯示差異明細',()=>{detail.hidden=false;selectDifference(byBlock()?block-1:changedLines.indexOf(index));}]);
     const rect=cell.getBoundingClientRect();
     items.push(['自動換行',()=>$('wrap').click()],['顯示空白符號',()=>{
      visual.spaces=!visual.spaces;renderResults(index);updateDetail();
     }]);
     void openRowMenu(cell,items,rect,e);
    };
    for(const node of [cell,gutter])node.addEventListener('contextmenu',context);
    cell.onkeydown=e=>{if(e.key==='ContextMenu'||e.shiftKey&&e.key==='F10')context(e);};
   }
   // Keep IPC slot 0 as incoming while showing the current file first.
   if(isZipReview())row.append(row.children[0],row.children[1]);
   const controls=make(row,'div','tc-mid');
   controls.setAttribute('role','cell');
   row.insertBefore(controls,row.children[2]);
   if(!block||result.differences[block-1]!==index||result.readOnly||result.filtered)return;
   controls.classList.add('tc-arrows');
   for(const to of [0,1]){
    const title=reviewSession?(to?'採用左側區塊':'採用右側區塊'):(to?'複製左側區塊至右側草稿':'複製右側區塊至左側草稿');
    const arrow=icon(button(controls,title,e=>{e.stopPropagation();transfer(model.displaySlot(isZipReview(),to),index,false);}),to?'right':'left',true);
    arrow.dataset.to=String(to);
   }
  }
  function render(){
   const review=!!reviewSession||!!returnToZip;
   if(narrow.matches&&review){overlay=false;panel();}
   syncShell(review);
   if(reviewSession&&result&&result!==lastThree){previousDetail=!detail.hidden;detail.hidden=false;lastThree=result;}
   if(!reviewSession&&lastThree){lastThree=null;detail.hidden=!previousDetail;}
   detail.classList.toggle('tf-collapse',!!editing);
   tabs.inert=review||busy;sidebar.inert=review||busy;
   newJob.disabled=review||busy;condition.disabled=review||busy||!!editing;
   revert.hidden=review||!(Object.values(options).some(Boolean)||ignoreEol);
   revert.disabled=busy||!!editing;
   clip.disabled=reset.disabled=busy||!!editing;
   if(result?.readOnly&&$('codecs').hidden)$('status').textContent+=' 唯讀';
   cancel.hidden=!comparing;
   expand.disabled=!result?.differences.length;
   condition.setAttribute('aria-pressed',String(!!result?.filtered||ignoreEol));
   if(result?.stale){$('warning').hidden=false;$('warning').textContent='來源已變更 · 上次結果僅供參考，請重新比較。';}
   if(result?.filtered){
    $('edit').disabled=$('review-start').disabled=$('three-start').disabled=true;
    $('status').textContent='已篩選 · 原始文字可能仍有差異。清除條件後可編輯。 '+$('status').textContent;
   }
   if(result?.rows!==lastRows){lastRows=result?.rows;moved=visual.move&&result?model.moved(result.rows):new Set();}
   syncReview();updateDetail();
  }
  function keyboard(e){
   if(!fly.hidden||dialog.open||e.target.closest('input,select,textarea,[contenteditable]')||busy||editing||e.isComposing||e.defaultPrevented)return;
   const ctrl=e.ctrlKey||e.metaKey;
   const k=e.key.toLowerCase();
   if(k==='f11'&&!ctrl&&result){e.preventDefault();focusMode();return;}
   if(k==='escape'&&root.classList.contains('tc-focus')&&$('find').hidden){e.preventDefault();focusMode();return;}
   if(reviewSession&&fly.hidden&&!document.querySelector('dialog[open]')){
    if(k==='escape'&&$('find').hidden){e.preventDefault();leave.click();return;}
    if(ctrl&&['z','y'].includes(k)){e.preventDefault();stepDecision(k==='z'&&!e.shiftKey);return;}
   }
   const task=ctrl?({g:gotoLine,h:replaceText,z:()=>historyStep(true),y:()=>historyStep(false),s:()=>reviewSession?openReviewPreview():saveJob})[k]:null;
   if(k==='f2'&&canWrite()&&!logSummary&&!reviewSession){
    const index=targets()[activeChange]??visibleRow;
    const cell=document.getElementById('text-compare-row-'+index)?.children[side?4:1];
    if(cell&&result?.rows[index]?.[side*2]){e.preventDefault();inline(cell,index,side);}
    return;
   }
   if(task){e.preventDefault();task();}
   else if(e.altKey&&['ArrowLeft','ArrowRight'].includes(e.key)){
    e.preventDefault();transfer(model.displaySlot(isZipReview(),Number(e.key==='ArrowRight')),targets()[activeChange],ctrl);
   }else if(k==='f3'){e.preventDefault();findNext(side,e.shiftKey?-1:1);}
   else if(k==='f5'&&ready()&&!reviewSession){e.preventDefault();if(protect())run(()=>compare([null,null],true));}
   else if(k==='escape'&&$('find').hidden){if(root.classList.contains('tc-focus'))root.classList.remove('tc-focus');else if(!detail.hidden){detail.hidden=true;updateDetail();}}
  }
  root.addEventListener('keydown',keyboard,true);
  root.addEventListener('pointerdown',e=>{
   if(narrow.matches&&overlay&&!sidebar.contains(e.target)&&!e.target.closest('.tc-show')){overlay=false;panel();}
  },true);
  // A shared, non-interactive code layer. Textareas remain the editing surface
  // for native selection, IME, keyboard navigation and undo.
  function codeLayer(input){
   const box=element('div');box.className='tm-code';
   input.before(box);
   const pre=make(box,'pre','');pre.setAttribute('aria-hidden','true');
   box.append(input);input.wrap='off';
   function scroll(){pre.style.transform='translate('+-input.scrollLeft+'px,'+-input.scrollTop+'px)';}
   function redraw(){
    const value=input.value;
    const tooBig=value.length>250000||(value.match(/\n/g)||[]).length>3500;
    box.classList.toggle('tm-simple',tooBig);pre.replaceChildren();
    if(tooBig)return;
    pre.style.width=input.clientWidth+'px';
    const lang=model.detect('',value.slice(0,4096));
    const frag=document.createDocumentFragment();
    for(const [j,line] of value.split('\n').entries()){
     const row=make(frag,'div','');row.dataset.number=j+1;
     let pos=0;
     if(!visual.plain)for(const [start,end,type] of model.tokens(line,lang)){
      row.append(line.slice(pos,start));make(row,'span','tc-'+type,line.slice(start,end));pos=end;
     }
     row.append(line.slice(pos)||(!line?' ':''));
    }
    pre.append(frag);scroll();
   }
   input.addEventListener('scroll',scroll);
   if(input===$('review-text'))input.addEventListener('input',redraw);
   new ResizeObserver(()=>{if(input.clientWidth)pre.style.width=input.clientWidth+'px';}).observe(input);
   return {redraw,box,pre};
  }
  function paintPair(parent,data,zip=false,unit=visual.unit){
   const row=make(parent,'div','tm-line');const change=data[4];
   const a=stripEnding(data[1]||''),b=stripEnding(data[3]||'');
   const ranges=change&&data[0]&&data[2]&&a.length+b.length<8192?model.ranges(a,b,unit):null;
   for(const i of zip?[1,0]:[0,1]){
    const number=data[2*i],line=i?b:a;
    const kind=!number?'gap':!change?'':!data[2-2*i]?(i===Number(zip)?'delete':'insert'):'change';
    make(row,'div','tc-num',number?String(number):'');
    const cell=make(row,'div','tc-line '+(kind?'text-compare-'+kind:''));
    if(change&&number&&!line.trim())cell.dataset.blank=line?'僅空白':'空白行';
    const code=make(cell,'code','');
    if(ranges)for(const part of ranges[i])make(code,part.changed&&!visual.noMarks?'mark':'span','',part.value);
    else code.textContent=line||' ';
    paintCode(code,i,line,line.length>4096);
   }
  }
  const form=$('editor-form'),editHead=form.querySelector('header');
  $('editor-title').textContent='暫存編輯';
  const liveCount=make(editHead,'strong','tm-count');
  const buttons=make(editHead,'div','tm-tools');
  const previous=icon(button(buttons,'上一處',()=>goLive(-1)),'up',true);
  const following=icon(button(buttons,'下一處',()=>goLive(1)),'down',true);
  const sync=button(buttons,'同步捲動',()=>dropdown(sync,['全部同步','左右同步','關閉同步'].map((name,i)=>[name,()=>{
   saved.sync=i!==2;saved.pairOnly=i===1;persist();showSync();
  }])));
  function showSync(){
   sync.textContent=saved.sync===false?'關閉同步':saved.pairOnly?'左右同步':'全部同步';
   sync.setAttribute('aria-pressed',String(saved.sync!==false));
  }
  showSync();
  const soft=button(buttons,'自動換行',()=>{
   saved.editWrap=!(saved.editWrap??wrap);persist();applyWrap();
  });
  function applyWrap(){
   const enabled=saved.editWrap??wrap;
   soft.setAttribute('aria-pressed',String(enabled));
   for(const {input,box,pre} of editorLayers){
    const on=enabled&&!box.classList.contains('tm-simple');
    input.wrap=on?'soft':'off';box.classList.toggle('tm-wrap',on);
    pre.style.width=input.clientWidth+'px';
   }
  }
  const message=make(editHead,'small','tm-message','即時比較 · 300 ms');
  editHead.append($('editor-close'),$('edit-run'));
  const editorLayers=[0,1].map(i=>{
   const input=field('edit',i),label=input.parentElement;
   const bar=make(label,'div','tm-label');
   label.prepend(bar);bar.append(field('edit-name',i));
   const count=make(bar,'small','');
   button(bar,'還原',e=>{
    e.preventDefault();if(!editing||busy)return;
    input.value=editing[i].normalized;input.dispatchEvent(new Event('input'));
   });
   const layer=codeLayer(input);
   input.addEventListener('compositionstart',()=>{clearTimeout(liveTimer);revision++;});
   input.addEventListener('compositionend',schedulePreview);
   input.addEventListener('input',event=>{
    if(event.isComposing){layer.box.classList.add('tm-simple');layer.pre.replaceChildren();return;}
    schedulePreview(event);
   });
   input.addEventListener('scroll',()=>{
    if(!editing||saved.sync===false||!live||liveBody.hasAttribute('aria-busy'))return;
    const other=field('edit',1-i);
    if(syncGuard.has(input)){syncGuard.delete(input);return;}
    const line=lineAt(i,input.scrollTop);
    const row=live?rowAt(i,line):null;
    const top=row===null?input.scrollTop:lineTop(1-i,numberAt(row,1-i));
    if(Math.abs(top-other.scrollTop)>1||input.scrollLeft!==other.scrollLeft){
     syncGuard.add(other);other.scrollTop=top;other.scrollLeft=input.scrollLeft;
     requestAnimationFrame(()=>syncGuard.delete(other));
    }
    if(row!==null&&!saved.pairOnly&&!liveBody.hasAttribute('aria-busy'))alignPreview(row,0);

   });
   return {...layer,input,count};
  });
  const divider=make(editor,'div','tm-divider');
  const preview=make(editor,'div','tc-live');
  preview.tabIndex=0;preview.setAttribute('aria-label','即時比較結果');
  const liveMap=make(preview,'div','tm-map'),liveBody=make(preview,'div','tm-content');
  function ratio(n){
   saved.editRatio=Math.max(20,Math.min(60,n));
   editor.style.setProperty('--tm-height',saved.editRatio+'%');
  }
  ratio(saved.editRatio||55);
  grip(divider,'tm-resize',(_,y)=>ratio(saved.editRatio+100*y/Math.max(1,editor.clientHeight)));
  divider.ondblclick=()=>{ratio(55);persist();};
  let liveTimer,revision=0,pending=Promise.resolve(),live,selectedLive=0;
  function stopLive(){
   revision++;clearTimeout(liveTimer);live=null;liveBody.replaceChildren();liveMap.replaceChildren();
   for(const layer of editorLayers)layer.pre.replaceChildren();
  }
  const syncGuard=new Set();
  let previewTop=-1;
  liveBody.addEventListener('scroll',()=>{
   if(!editing||!live||saved.sync===false||saved.pairOnly||liveBody.scrollTop===previewTop||liveBody.hasAttribute('aria-busy'))return;
   const first=Array.from(liveBody.querySelectorAll('[data-tf-row]')).find(el=>el.offsetTop+el.offsetHeight>liveBody.scrollTop);
   if(!first)return;
   const row=Number(first.dataset.tfRow);
   for(const [i,{input}] of editorLayers.entries()){
    syncGuard.add(input);
    input.scrollTop=lineTop(i,numberAt(row,i));
    requestAnimationFrame(()=>syncGuard.delete(input));
   }
  });
  let lookup,liveStart=-1;
  function lineAt(i,y){
   const {pre,input}=editorLayers[i];
   if(!pre.childElementCount)return 1+Math.floor(y/parseFloat(getComputedStyle(input).lineHeight));
   let lo=0,hi=pre.childElementCount;
   while(lo+1<hi){const mid=(lo+hi)>>1;if(pre.children[mid].offsetTop<=y+8)lo=mid;else hi=mid;}
   return lo+1;
  }
  function lineTop(i,n){
   const {pre,input}=editorLayers[i];
   return (pre.children[n-1]?.offsetTop??(8+(n-1)*parseFloat(getComputedStyle(input).lineHeight)))-8;
  }
  function numberAt(row,i){
   return lookup[i].numbers[row]||1;
  }
  function rowAt(i,line){return lookup[i].rows[line]??Math.max(0,live.rows.length-1);}
  function alignPreview(row,fraction){
   if(!live?.rows.length)return;
   if(row<liveStart||row>=liveStart+180||liveStart<0)renderPage(Math.max(0,row-40),row);
   const target=liveBody.querySelector('[data-tf-row="'+row+'"]');
   if(target)liveBody.scrollTop+=target.getBoundingClientRect().top-liveBody.getBoundingClientRect().top-liveBody.clientHeight*fraction;
   previewTop=liveBody.scrollTop;
  }
  function goLive(delta){
   if(!live?.differences.length)return;
   selectedLive=(selectedLive+delta+live.differences.length)%live.differences.length;
   const index=editingRow=live.differences[selectedLive];renderPage(Math.max(0,index-40),index);
   for(const [i,{input}] of editorLayers.entries()){
    syncGuard.add(input);
    input.scrollTop=Math.max(0,lineTop(i,numberAt(index,i))-input.clientHeight*.3);
    requestAnimationFrame(()=>syncGuard.delete(input));
   }
  }
  function renderPage(start,index){
   liveBody.replaceChildren();
   liveStart=start;const chunk=180;
   if(start)button(liveBody,'上一頁',()=>renderPage(Math.max(0,start-chunk)));
   const frag=document.createDocumentFragment();
   let target;
   for(let j=start;j<Math.min(start+chunk,live.rows.length);j++){
    paintPair(frag,live.rows[j]);frag.lastElementChild.dataset.tfRow=j;if(j===index)target=frag.lastElementChild;
   }
   liveBody.append(frag);
   if(start+chunk<live.rows.length)button(liveBody,'下一頁',()=>renderPage(start+chunk));
   if(!live.differences.length)liveBody.prepend(element('p','兩側內容相同'));
   liveBody.scrollTop=0;if(target)alignPreview(index,.3);
   liveCount.textContent=live.differences.length?(selectedLive+1)+' / '+live.differences.length:'0 處差異';
  }
  function schedulePreview(event){
   clearTimeout(liveTimer);const generation=++revision;
   if(!editing)return;
   for(const layer of editorLayers){
    const text=layer.input.value;
    layer.count.textContent=(text.split('\n').length)+' 行 · '+text.length+' 字元';
    layer.redraw();
   }
   applyWrap();
   const source=editorLayers.findIndex(x=>x.input===event?.target);
   const caret=source<0?0:event.target.value.slice(0,event.target.selectionStart).split('\n').length;
   message.textContent='正在更新…';previous.disabled=following.disabled=true;
   liveBody.setAttribute('aria-busy','true');
   liveTimer=setTimeout(()=>{
    pending=pending.then(async()=>{
     if(!editing||generation!==revision||busy)return;
     const sources=editing.map(({normalized,ending},i)=>{
      const value=field('edit',i).value;
      const text=value===normalized?result.rows.map(r=>r[i*2+1]||'').join(''):value.replace(/\n/g,ending);
      return {text};
     });
     const response=await api.compare(sources,ignoreEol,['auto','auto'],options);
     if(!editing||generation!==revision||busy)return;
     live={...response,rows:response.rows.map(r=>r[3]===null?[r[0],r[1],r[2],r[1],r[4]]:r)};
     if(visual.align!==false)live=model.align(live);
     lookup=[0,1].map(i=>{
      const rows=[],numbers=[];let n=1;
      live.rows.forEach((r,j)=>{if(r[i*2]){n=r[i*2];rows[n]=j;}numbers.push(n);});
      return {rows,numbers};
     });
     if(source>=0)editingRow=rowAt(source,caret);
     selectedLive=Math.max(0,view.nearestDifference(live.differences,editingRow));
     previous.disabled=following.disabled=!live.differences.length;
     liveMap.replaceChildren();
     const bins=new Set();
     live.differences.forEach((idx,j)=>{
      const top=Math.floor(idx*500/live.rows.length);if(bins.has(top))return;bins.add(top);
      const r=live.rows[idx],bar=button(liveMap,'',()=>{selectedLive=j;goLive(0);});
      bar.title='第 '+(j+1)+' 處';bar.setAttribute('aria-label',bar.title);
      bar.style.top=top/5+'%';bar.style.background=!r[0]?'var(--good)':!r[2]?'var(--bad)':'var(--tc-change-mark)';
     });
     if(source<0&&live.differences.length)goLive(0);
     else renderPage(Math.max(0,editingRow-40),editingRow);
     const counts=merge.summary(live).counts;
     $('status').textContent=live.differences.length+' 處差異 · ＋ '+counts.removed+'　− '+counts.added+'　修改 '+counts.modified+' · 暫存編輯';
     message.textContent='即時比較 · Ctrl+Enter 套用';
    }).catch(error=>{
     if(generation===revision){live=null;liveBody.replaceChildren();liveMap.replaceChildren();message.textContent=error.message||'無法預覽';liveCount.textContent='';}
    }).finally(()=>{if(generation===revision)liveBody.removeAttribute('aria-busy');});
   },300);
  }
  const reviewBar=make($('review'),'div','tm-review');
  const reviewName=make(reviewBar,'strong',''),remaining=make(reviewBar,'span','tm-chip');
  const choiceLabel=make(reviewBar,'span','tg-choice');
  function stepDecision(back){
   if(!reviewSession||busy||result?.readOnly||result?.filtered)return;
   const prior=(back?reviewSession.history:reviewSession.redo)?.pop();
   if(!prior)return;
   const {decisions,whole,customText}=reviewSession;
   const stack=back?(reviewSession.redo??=[]):(reviewSession.history??=[]);
   stack.push({decisions:decisions.slice(),whole,customText});
   Object.assign(reviewSession,prior,{dirty:true});
   highlight();update();
  }
  const redoReview=button(reviewBar,'↷',()=>stepDecision(false));
  redoReview.title='重做合併決定';redoReview.setAttribute('aria-label',redoReview.title);
  const undoReview=button(reviewBar,'↶',()=>{
   stepDecision(true);
  });
  undoReview.title='撤銷合併決定';undoReview.setAttribute('aria-label',undoReview.title);
  const batch=icon(button(reviewBar,'批次操作',()=>{
   const list=[];
   for(const key of isZipReview()?['current','incoming']:['incoming','current']){
    list.push(['全部'+reviewLabels()[key],()=>{if(confirm('套用至全部區塊？'))chooseAll(key);}]);
   }
   if(reviewSession.decisions.length)list.push(['全部保留兩者',()=>{if(confirm('全部保留兩者？'))chooseAll('both');}]);
   list.push(['設為未決',()=>$('review-unresolve').click(),$('review-unresolve').disabled],
    ['重設全部區塊',()=>{if(confirm('重設所有合併決定？'))chooseAll(null);}],
    ['合併摘要',()=>{menu('合併摘要');for(const id of ['summary','active','path','source'])if($('review-'+id).textContent)make(content,'p','tc-section',$('review-'+id).textContent);}]);
   for(const id of ['unstore','exit']){
    const el=$('review-'+id);if(!el.hidden)list.push([el.textContent,()=>el.click(),el.disabled]);
   }
   dropdown(batch,list);
  }),'more',true);
  function syncReview(){
   if(!reviewSession||!result||$('review').hidden)return;
   const zip=isZipReview(),keys=zip?['current','incoming']:['incoming','current'];
   reviewName.textContent=zip?'ZIP 審查':result.threeWay?'三方合併':'逐段合併';
   const total=reviewSession.decisions.length,left=reviewSession.decisions.filter(x=>!x).length;
   const picked=decisionKey(reviewSession.decisions[reviewBlock()]);
   const statusText=reviewSession.dirty?(isStagedReview()?'尚未暫存':'尚未輸出'):reviewSession.exported?'已輸出':'';
   remaining.textContent=left?'未決區塊 '+left+' · 已處理 '+(total-left)+' / '+total+' 區塊':total?'✓ 已完成 '+total+' / '+total+' 區塊':'無差異';
   reviewStatus.textContent=statusText;
   remaining.classList.toggle('tg-done',!left);
   choiceLabel.textContent='';
   choiceLabel.hidden=true;
   remaining.title=$('review-summary').textContent;
   remaining.classList.toggle('tf-pending',reviewSession.decisions.includes(null));
   redoReview.disabled=busy||!reviewSession.redo?.length;
   $('review-preview').title=reviewSession.decisions.includes(null)?'請先處理所有未決區塊':'預覽合併結果';
   redoReview.title=redoReview.disabled?'沒有可重做的決定':'重做 · Ctrl+Y';
   undoReview.title=!reviewSession.history?.length?'沒有可復原的決定':'復原 · Ctrl+Z';
   const empty=!reviewSession.decisions.length;
   const picks=keys.map((k,i)=>{
    const el=$('review-'+k);el.textContent=i?'採用右側':'採用左側';
    el.disabled=busy||!reviewSession.summary;
    return el;
   });
   $('review-both').hidden=empty;$('review-both').textContent='保留兩者';
   $('three-edit').textContent='自訂';
   $('review-next').textContent='下一未決';
   batch.disabled=busy;undoReview.disabled=busy||!reviewSession.history?.length;
   if(reviewBar.children[3]!==picks[0])reviewBar.append(...picks,$('review-both'),$('three-edit'),$('review-next'),undoReview,redoReview,batch,$('review-preview'));
  }
  const modal=$('review-dialog'),draftField=$('review-text');
  const headingRow=make(modal,'div','tm-head');
  modal.prepend(headingRow);headingRow.append($('review-dialog-title'));
  icon(button(headingRow,'關閉',()=>$('review-close').click()),'close',true);
  const draftLayer=codeLayer(draftField),draftTools=make(modal,'div','tm-preview-tools');
  draftLayer.box.before(draftTools);
  const resolved=make(draftTools,'span','tm-chip th-done');
  const note=make(draftTools,'span','th-note','⚠ 保留兩者，請核對重複內容');
  // The review stays bound to the original files. Only transient strings
  // are sent to the worker for this read-only, normalized LF view.
  const audit=make(modal,'dialog','tc-dialog tg-audit');
  const auditBar=make(audit,'div','tm-head'),auditTitle=make(auditBar,'strong','');
  const auditBody=make(audit,'div','tm-block');
  let sample=null,page=0,changesOnly=true;
  const auditCount=make(auditBar,'span','tm-chip');
  const backPage=icon(button(auditBar,'上一處修改',()=>showAudit(page-1)),'up',true);
  const nextPage=icon(button(auditBar,'下一處修改',()=>showAudit(page+1)),'down',true);
  const onlyChanges=button(auditBar,'只看修改',()=>{changesOnly=!changesOnly;showAudit(page);});
  icon(button(auditBar,'關閉',()=>audit.close()),'close',true);
  function showAudit(index){
   if(!sample)return;
   const {differences,rows}=sample;
   page=Math.max(0,Math.min(differences.length-1,index));
   backPage.disabled=!page;nextPage.disabled=page+1>=differences.length;
   onlyChanges.setAttribute('aria-pressed',String(changesOnly));
   auditCount.textContent=differences.length?(page+1)+' / '+differences.length:'內容一致';
   auditBody.replaceChildren();
   if(!differences.length){make(auditBody,'p','','兩側文字相同（以 LF 核對）。');return;}
   const start=differences[page],end=sample.blocks[page].end;
   const first=Math.max(0,start-(changesOnly?0:4)),last=Math.min(rows.length,end+(changesOnly?1:5));
   function append(from){
    const stop=Math.min(last,from+120);
    const frag=document.createDocumentFragment();
    for(let k=from;k<stop;k++)paintPair(frag,rows[k]);
    auditBody.append(frag);
    if(stop<last){const more=button(auditBody,'顯示更多行',()=>{more.remove();append(stop);});}
   }
   append(first);auditBody.scrollTop=0;
  }
  audit.onclose=()=>{sample=null;auditBody.replaceChildren();};
  async function inspectDraft(i){
   if(busy||audit.open)return;
   const index=model.displaySlot(isZipReview(),i);
   const original=result.rows.map(r=>r[2*index+1]).join('').replace(/\r\n?/g,'\n');
   auditTitle.textContent=(i?'右側':'左側')+'原文　／　合併草稿 · LF';
   auditCount.textContent='核對中…';backPage.disabled=nextPage.disabled=true;
   audit.showModal();
   const generation=++auditGeneration;
   try{
    const checked=await api.compare([{text:original},{text:draftField.value}],false,undefined,null,true);
    if(!audit.open||generation!==auditGeneration)return;
    sample=model.align(checked);
    sample={...sample,blocks:merge.summary(sample).blocks};showAudit(0);
   }catch(error){
    if(audit.open&&generation===auditGeneration)auditCount.textContent=error.message;
   }
  }
  let auditGeneration=0;
  button(draftTools,'與左側比較',()=>inspectDraft(0),'tg-check-left');
  button(draftTools,'與右側比較',()=>inspectDraft(1),'tg-check-right');
  const findDraft=make(draftTools,'input','tm-query');findDraft.hidden=true;findDraft.placeholder='搜尋合併文字';
  function searchDraft(){
   if(findDraft.hidden||!findDraft.value){findDraft.hidden=false;findDraft.focus();return;}
   const q=findDraft.value,value=draftField.value;
   let pos=value.indexOf(q,draftField.selectionEnd);
   if(pos<0)pos=value.indexOf(q);
   if(pos<0){findDraft.setCustomValidity('找不到文字');findDraft.reportValidity();return;}
   draftField.focus();draftField.setSelectionRange(pos,pos+q.length);
   draftField.scrollTop=Math.max(0,value.slice(0,pos).split('\n').length-4)*parseFloat(getComputedStyle(draftField).lineHeight);
  }
  icon(button(draftTools,'搜尋合併文字',searchDraft),'search',true);
  findDraft.oninput=()=>findDraft.setCustomValidity('');
  findDraft.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();searchDraft();}};
  const wrapDraft=button(draftTools,'自動換行',()=>{
   const on=draftLayer.box.classList.toggle('tm-wrap');
   draftField.wrap=on?'soft':'off';wrapDraft.setAttribute('aria-pressed',String(on));draftLayer.redraw();
  });
  const nums=button(draftTools,'行號',()=>nums.setAttribute('aria-pressed',String(!draftLayer.box.classList.toggle('tm-no-num'))));
  nums.setAttribute('aria-pressed','true');
  const revertDraft=button(draftTools,'還原合併內容',()=>{
   if(busy||!reviewReady())return;
   draftField.value=merge.compose(result,reviewSession.decisions,reviewSession.whole,!isZipReview(),reviewSession.kind==='standalone').text;
   draftField.dispatchEvent(new Event('input'));
  });
  icon(button(draftTools,'放大／還原',()=>modal.classList.toggle('tm-wide')),'full',true);
  const foot=$('review-close').parentElement;foot.classList.add('tm-foot');
  const meta=make(foot,'small','');foot.prepend(meta);
  const outputPanel=make(modal,'dialog','tc-dialog tm-output');
  const dest=button(foot,'其他輸出 ▾',()=>{
   if(busy||!reviewReady())return;
   outputPanel.replaceChildren();
   const top=make(outputPanel,'div','tm-head');
   make(top,'h2','','輸出方式');
   icon(button(top,'關閉',()=>outputPanel.close()),'close',true);
   const list=make(outputPanel,'div','tm-list');
   const targets=reviewSession.destinations||[];
   make(list,'small','',targets.filter(Boolean).length===2?'檔案與檔案':targets.some(Boolean)?'檔案與文字':'文字與文字');
   for(const [key,title] of [['copy','複製合併文字'],['save-as','另存新檔 · UTF-8']]){
    button(list,title,()=>{outputPanel.close();$('review-'+key).click();});
   }
   for(const [i,s] of sides.entries()){
    const path=targets[i];
    if(!path)continue;
    button(list,'儲存至'+sideTitle(i),()=>{
     list.replaceChildren();top.firstElementChild.textContent='覆寫確認';
     make(list,'strong','','取代'+sideTitle(i)+'檔案');
     make(list,'p','',path);
     make(list,'p','','將重新核對來源，保留編碼與 BOM，建立備份後才寫入。');
     const actions=make(list,'div','tm-tools');
     button(actions,'返回預覽',()=>outputPanel.close(),'tm-back');
     button(actions,'確認備份及覆寫',()=>{
      if(busy||reviewSession?.destinations?.[i]!==path)return;
      outputPanel.close();$('review-save-'+s).click();
     },'btn-primary');
    },'tm-confirm');
   }
   button(list,'返回預覽',()=>outputPanel.close(),'tm-back');outputPanel.showModal();
  },'tm-destination');
  function metadata(){
   const text=draftField.value;
   meta.textContent=(text===reviewSession?.previewText?'':'已編輯 · ')+(isStagedReview()?'暫存':'另存 UTF-8')+' · '+(text?text.split('\n').length:0)+' 行 · '+text.length+' 字元';
  }
  draftField.addEventListener('input',metadata);
  function prepareDraft(){
   findDraft.hidden=true;findDraft.value='';findDraft.setCustomValidity('');
   resolved.textContent='已解決 '+reviewSession.decisions.length+' / '+reviewSession.decisions.length;
   resolved.title=$('review-preview-info').textContent;
   note.hidden=!reviewSession.decisions.includes('both');
   $('review-copy').textContent='複製';
   dest.hidden=isStagedReview();
   metadata();draftLayer.redraw();
  }
  if(Array.isArray(saved.previewSize)&&saved.previewSize.length===2&&saved.previewSize.every(Number.isFinite)){
   modal.style.width=Math.min(1600,Math.max(520,saved.previewSize[0]))+'px';
   modal.style.height=Math.max(340,saved.previewSize[1])+'px';
  }
  modal.addEventListener('close',()=>{
   if(modal.style.width&&modal.style.height){
    saved.previewSize=[parseFloat(modal.style.width),parseFloat(modal.style.height)];persist();
   }
   modal.classList.remove('tm-wide');draftLayer.pre.replaceChildren();});
  root.addEventListener('click',e=>{
   if(e.target.closest('#text-compare-clear,#text-compare-restore')&&!protect())e.stopImmediatePropagation();
   for(let i=0;i<2;i++){
    const card=field('source',i);
    if(card.contains(e.target)&&e.target.closest('button')&&edits[i]!==null&&!protect())e.stopImmediatePropagation();
   }
  },true);
  for(let i=0;i<2;i++)field('find',i).addEventListener('focus',()=>{side=i;});
  $('editor-close').addEventListener('click',e=>{
   if(!editing||busy||!editing.some((item,i)=>item.normalized!==field('edit',i).value))return;
   e.stopImmediatePropagation();
   menu('尚未儲存變更');
   const changed=editing.map((item,i)=>item.normalized===field('edit',i).value?-1:i).filter(i=>i>=0);
   make(content,'p','tc-section',changed.map(i=>sideTitle(i)+' · '+label(i)).join('、')+' 已修改。離開後將捨棄這次變更。');
   action('捨棄並離開',()=>closeEditor()).classList.add('tm-discard');
   action('繼續編輯',()=>field('edit',changed[0]).focus()).classList.add('btn-primary');
   for(const i of changed)button(content,'複製'+sideTitle(i)+'副本',()=>navigator.clipboard.writeText(field('edit',i).value).then(()=>dialog.close(),setError));
  },true);
  const group=$('source-right').querySelector('.tc-mode');
  const clip=button(group,'貼上剪貼簿',()=>clipboardSide(1));
  clip.id='text-compare-clipboard-right';
  const reset=button($('source-right').querySelector('.tc-file-title'),'清除右側',()=>{if(!busy){clearSide(1);saveSources([1]);editInputs(1);location(1).focus();}});
  reset.id='text-compare-clear-right';
  const tools=root.querySelector('.text-compare-toolbar'),welcome=root.querySelector('.tc-welcome');
  heading.after(tools);
  const quick=make(tools,'div','tc-actions tc-source-tools');
  function both(){
   if(busy||reviewSession||editing)return;
   showSources(true);
   for(const i of [0,1])if(modes[i]!=='paste')field('paste-mode',i).click();
   paste(0).focus();
  }
  button(quick,'貼上兩側',both);
  quick.append($('clear'));
  $('quick').addEventListener('click',()=>{both();if(!busy&&!editing&&!reviewSession)clipboardSide(0);});
  $('example').addEventListener('click',()=>{
   if(busy||editing||reviewSession||!protect())return;
   for(const i of [0,1])edits[i]=null;
   both();
   for(const i of [0,1]){
    paste(i).value=['SELECT staff_id, '+(i?'monthly_salary':'salary'),'FROM employee','WHERE status = '+(i?"'I'":"'A'"),'ORDER BY staff_id;'].join('\n');
    editInputs(i);
   }
   $('run').click();
  });
  icon($('example'),'doc');icon($('quick'),'copy');icon(welcome,'panel');
  const start=make(tools,'div','tc-actions tc-start');
  start.append($('toggle-sources'),$('swap'));tools.prepend(start);
  icon($('swap'),'swap',true);
  const end=make(tools,'div','tc-actions tc-end');
  end.append(cancel,$('run'));
  const recent=button(actions,'最近使用',()=>{
   if(root.classList.contains('tc-hidden'))toggle();
   input.value='';category=2;list();
  });
  actions.insertBefore(icon(recent,'clock',true),more);
  icon(sidebar.querySelector('.tc-wide'),'folder');
  function showPreferences(){
   menu('比較設定 · 方案 A');
   make(content,'strong','tc-section','外觀與版面');
   for(const [theme,name] of [['light','淺色'],['dark','深色'],['graphite','石墨']]){
    const item=button(content,name,()=>{
     window.settingsUI?.update({theme});showPreferences();
    });
    item.setAttribute('aria-pressed',String(document.documentElement.dataset.theme===theme));
   }
   button(content,'等寬',()=>{split=50;resize('resultSplit',50);resize('sourceSplit',50);saveLayout();});
   button(content,'重設版面',()=>{
    saved.width=226;saved.height=140;detail.style.height='140px';split=50;
    prefs.layout=view.normalize({}).layout;panel();applyLayout();saveLayout();persist();showPreferences();
   });
   const font=make(content,'label','tc-section','字級');
   const slider=make(font,'input','');slider.type='range';slider.min=11;slider.max=24;slider.value=prefs.layout.fontSize;
   const value=make(font,'span','',slider.value+' px');
   slider.oninput=()=>{value.textContent=slider.value+' px';resize('fontSize',Number(slider.value));};
   slider.onchange=saveLayout;
   for(const [title,checked,change] of [
    ['自動換行',wrap,flag=>{wrap=flag;prefs.wrap=flag;applyLayout();saveLayout();update();}],
    ['比較後收合來源',prefs.autoFocusResults,flag=>{prefs.autoFocusResults=flag;saveLayout();}],
    ['記住檔案來源',memory.enabled,()=>$('remember').click()]
   ]){
    const row=make(content,'label','tc-section'),box=make(row,'input','');box.type='checkbox';box.checked=checked;
    box.onchange=()=>change(box.checked);make(row,'span','',title);
   }
   make(content,'strong','tc-section','資料與使用限制');
   make(content,'p','tc-section','貼上及暫存修改只在本次工作階段保留。'+localLimits);
   action('管理工作',()=>sidebar.querySelector('.tc-wide').click());
   action('比較條件',conditions,!!reviewSession||busy);
   action('完整設定',()=>$('settings').click());
   action('完成',()=>{}).classList.add('btn-primary');
  }
  function mergeOptions(anchor){
   const three=$('three-start').disabled;
   const items=[['逐段合併',()=>$('review-start').click(),$('review-start').disabled,'','merge'],
    ['三方合併…',()=>$('three-start').click(),three,'','',three?'需要兩份未編輯的本機檔案及共同基準檔案':'選取共同基準檔案']];
   if(three)items.push('三方合併需兩份未編輯的本機檔案及共同基準。');
   for(const [label,key] of [['左側','incoming'],['右側','current']]){
    items.push(['全部採用'+label,async()=>{
     if(!confirm('採用全部'+label+'內容建立合併草稿？原始檔案不會變更。'))return;
     await startStandaloneReview();
     if(reviewSession?.kind==='standalone'&&result&&!busy)chooseAll(key);
    },$('review-start').disabled]);
   }
   dropdown(anchor,items);
  }
  const mergeMenu=icon(button(filters,'合併',()=>$('review-start').click(),'tg-merge'),'merge');
  mergeMenu.title='逐段合併';
  const arrowMenu=icon(button(filters,'其他合併方式',()=>mergeOptions(arrowMenu),'tg-merge-arrow'),'down',true);
  arrowMenu.setAttribute('aria-haspopup','menu');
  const leave=button(filters,'結束合併',()=>{
   if(busy)return;
   if(returnToZip)return $('back').click();
   if(!reviewSession)return;
   if(!reviewSession.dirty)return $('review-exit').click();
   menu('結束合併？');
   const total=reviewSession.decisions.length,done=reviewSession.decisions.filter(Boolean).length;
   make(content,'strong','tc-section','已處理 '+done+' / '+total+' 個差異區塊，尚未輸出最新結果。');
   make(content,'p','tc-section','離開將捨棄未輸出的決定及自訂文字。原始檔案不受影響。');
   action('繼續合併',()=>{}).focus();
   if(!$('review-preview').disabled)action('預覽合併結果',openReviewPreview).classList.add('btn-primary');
   action('捨棄並離開',()=>{reviewSession.dirty=false;$('review-exit').click();}).classList.add('tf-discard');
  },'tf-leave');
  filters.append($('find-toggle'),condition,revert,$('edit'),mergeMenu,arrowMenu,leave,expand,filters.querySelector('.tc-focus-toggle'));
  icon(filters.querySelector('.tc-focus-toggle'),'full',true);
  icon($('find-toggle'),'search',true);icon(condition,'settings',true);
  $('prev').after($('position'));
  const locator=$('position');
  locator.title='返回目前差異';locator.tabIndex=0;locator.setAttribute('role','button');
  locator.onclick=()=>{
   const n=targets().length;
   if(n&&!busy)ask('跳至差異（1–'+n+'）',String(activeChange+1),value=>{
    const index=Number(value);
    if(!Number.isInteger(index)||index<1||index>n)return setNotice('差異編號超出範圍。');
    selectDifference(index-1);
   });
  };
  locator.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();locator.click();}};
  $('edit').textContent='編輯';
  const footer=root.querySelector(".text-compare-feedback");
  const chosen=['自動','自動'];
  let info=[],languages=[];
  function describe(rows){

   info=sides.map((_,i)=>model.describe(rows,i));
   languages=info.map((m,i)=>model.detect(label(i),m.sample));
   viewport.style.setProperty('--tc-num',Math.max(44,String(rows.length).length*9+23)+'px');
  }
  function paintCode(node,i,text,truncated){
   const lang=chosen[i]==='自動'?languages[i]:chosen[i];
   const tokens=visual.plain||truncated?[]:model.tokens(text,lang);
   const print=v=>visual.spaces?v.replaceAll(' ','·').replaceAll('\t','→   '):v;
   if(!visual.spaces&&!tokens.length)return;
   let offset=0,k=0;
   for(const part of [...node.childNodes]){
    const value=part.textContent,stop=offset+value.length;
    if(part.nodeType===3&&tokens.length===0){part.textContent=print(value);offset=stop;continue;}
    const container=part.nodeType===3?document.createElement('span'):part;
    const pieces=[];let pos=offset;
    while(pos<stop){
     while(k<tokens.length&&tokens[k][1]<=pos)k++;
     const t=tokens[k],inside=t&&t[0]<=pos;
     const end=Math.min(stop,t?(inside?t[1]:t[0]):stop);
     const fragment=print(value.slice(pos-offset,end-offset));
     if(inside){const span=element('span',fragment);span.className='tc-'+t[2];pieces.push(span);}
     else pieces.push(fragment);
     pos=end;
    }
    container.replaceChildren(...pieces);
    if(container!==part)part.replaceWith(container);
    offset=stop;
   }
  }
  function confirmEmpty(){
   const empty=sides.map((_,i)=>modes[i]==='paste'&&!(edits[i]??paste(i).value).trim());
   return !empty.some(Boolean)||confirm((empty.every(Boolean)?'兩側':empty[0]?'左側':'右側')+'目前只有空白或沒有文字。仍要比較嗎？');
  }
  function langPicker(i){
   menu('語法顏色 · '+label(i));
   for(const lang of model.languages)action((chosen[i]===lang?'✓ ':'')+lang,()=>{
    chosen[i]=lang;renderResults(visibleRow);update();
   });
  }
  const headers=sides.map((s,i)=>{
   const title=$(s+'-column'),box=title.parentElement;
   const badge=make(box,'b','tc-side-tag');box.prepend(badge);
   const encoding=make(box,'span','tc-encoding');
   const pick=icon(button(box,'選擇檔案',()=>{
    if(reviewSession||busy||!protect())return;
    showSources(true);select(i,false);
   }),'folder',true);
   const opts=icon(button(box,'來源選單',()=>{
    const path=files[i]?.location;
    dropdown(opts,[
     ['語法顏色 · '+(chosen[i]==='自動'?languages[i]:chosen[i]),()=>langPicker(i)],
     ['搜尋此側',()=>showFind(true,i),false,'Ctrl+F','search'],
     ['複製檔案路徑',()=>navigator.clipboard.writeText(path).catch(setError),!path||modes[i]!=='file','','copy'],
     ['跳至行號',()=>{side=i;gotoLine();},false,'Ctrl+G'],
     ['編輯此側',()=>openEditor(i),!canWrite()||!!reviewSession,'Ctrl+E']
    ]);
   }),'more',true);
   opts.setAttribute('aria-haspopup','menu');
   const count=make(field('source',i).querySelector('.tc-file-title'),'small','tc-count');
   return {box,badge,encoding,pick,opts,count};
  });
  const resultBar=make(footer,'div','tc-result-bar');
  const stats=make(resultBar,'div','tc-stats');
  const detailToggle=icon(button(resultBar,'差異明細',()=>expand.click()),'up');
  const prevWord=button(resultBar,'上一字詞',()=>goWord(-1)),nextWord=button(resultBar,'下一字詞',()=>goWord(1));
  const cursor=make(resultBar,'span','tc-cursor');
  const reviewStatus=make(resultBar,'span','th-status');
  const lineWrap=button(resultBar,'自動換行',()=>$('wrap').click());
  const output=icon(button(resultBar,'輸出',()=>{
   if(reviewSession){$('review-preview').click();return;}
   dropdown(output,[['複製左側',()=>copySide(0)],['複製右側',()=>copySide(1)],
    ['合併及另存…',()=>startStandaloneReview(),$('review-start').disabled,'','merge']]);
  }),'doc');
  function copySide(i){
   if(!result||result.readOnly||result.filtered)return;
   navigator.clipboard.writeText(result.rows.map(r=>r[i*2+1]).join('')).then(()=>setNotice('已複製'+sideTitle(i)),setError);
  }
  const sourceMode=button(quick,'分割檢視',()=>{root.classList.remove('tc-source-only');update();});
  const sourceOnly=button(start,'僅來源',()=>{showSources(true);root.classList.toggle('tc-source-only');update();});
  function ratio(n){
   saved.sourceRatio=n;root.style.setProperty('--source-ratio',n+'%');persist();
  }
  function locateSources(){
   const row=result?.rows[targets()[activeChange]];
   if(!row||result.stale)return;
   for(const i of [0,1]){
    if(modes[i]!=='paste'||!row[i*2])continue;
    const input=paste(i);
    const line=row[2*i];
    input.scrollTop=Math.max(0,line-3)*(parseFloat(getComputedStyle(input).lineHeight)||20);
    input.title='目前差異 · 第 '+line+' 行';
   }
  }
  const layoutMenu=button(start,'版面 ▾',()=>dropdown(layoutMenu,[
   ...[25,35,50].map(n=>['來源 '+n+'%',()=>ratio(n)]),
   ['僅顯示結果',()=>{showSources(false);update();}],
   ['定位至目前差異',locateSources,!targets().length||result?.stale||!modes.includes('paste')],
   [(saved.followDiff?'✓ ':'')+'來源跟隨差異',()=>{saved.followDiff=!saved.followDiff;persist();if(saved.followDiff)locateSources();}],
   [(saved.linkSources?'✓ ':'')+'左右同步捲動',()=>{saved.linkSources=!saved.linkSources;persist();}]
  ]));
  const linked=new WeakMap();
  for(const i of [0,1])paste(i).addEventListener('scroll',()=>{
   const a=paste(i),b=paste(1-i);
   if(!saved.linkSources||linked.get(a)===a.scrollTop||!b.clientHeight)return;
   linked.delete(a);
   b.scrollTop=a.scrollTop/Math.max(1,a.scrollHeight-a.clientHeight)*(b.scrollHeight-b.clientHeight);
   linked.set(b,b.scrollTop);
  });
  const separator=make(body,'div','tc-divider');
  $('sources').after(separator);
  grip(separator,'tc-divider-grip',(_,dy)=>{
   saved.sourceRatio=Math.min(65,Math.max(18,100*($('sources').offsetHeight+dy)/separator.parentElement.clientHeight));
   root.style.setProperty('--source-ratio',saved.sourceRatio+'%');
  });
  separator.ondblclick=()=>{ratio(35);};
  root.style.setProperty('--source-ratio',(saved.sourceRatio||35)+'%');
  function syncResult(has,zip,review){
   reviewStatus.hidden=!review;
   const open=!$('sources').hidden;
   if(!has||!open)root.classList.remove('tc-source-only');
   const only=root.classList.contains('tc-source-only');
   root.classList.toggle('tc-split',has&&open&&!only&&!review&&!editing);
   separator.hidden=!root.classList.contains('tc-split');
   layoutMenu.hidden=sourceOnly.hidden=!open||!has||only;
   sourceMode.hidden=!only;quick.hidden=review||(has&&!only);
   filters.hidden=!has||only;
   $('differences').hidden=only||!targets().length;
   resultBar.hidden=!has||!!editing||only;
   root.classList.toggle('tc-show-stats',!resultBar.hidden&&!busy&&!result?.filtered);
   root.classList.toggle('tc-hide-lines',!!visual.hideLines);
   root.classList.toggle('tc-no-marks',!!visual.noMarks);
   for(const [i,h] of headers.entries()){
    const at=model.displaySlot(zip,i),m=info[i];
    h.box.style.order=at;h.badge.textContent=at?'右側':'左側';
    h.badge.classList.toggle('tc-right',!!at);
    h.pick.hidden=review;h.pick.disabled=busy;h.opts.disabled=busy;
    h.count.textContent=modes[i]==='paste'?paste(i).value.length.toLocaleString()+' 字元':'';
    if(!has||!m)continue;
    const enc=result.encodings?.[i]?.toUpperCase()||'文字';
    h.encoding.textContent=(open?'':m.lines.toLocaleString()+' 行 · ')+enc;
    h.encoding.title=h.box.title=m.lines.toLocaleString()+' 行 · '+m.chars.toLocaleString()+' 字元 · '+m.eol+' · '+(chosen[i]==='自動'?languages[i]:chosen[i]);
    if(modes[i]==='paste')h.count.textContent=m.lines.toLocaleString()+' 行 · '+m.chars.toLocaleString()+' 字元';
   }
   if(!has)return;
   const c=differenceSummary?.counts;
   stats.replaceChildren();
   make(stats,'b','',result.stale?'上次結果 · 請重新比較':result.differences.length+' 處差異');
   if(c){
    make(stats,'span','tc-plus','＋ '+(zip?c.added:c.removed));
    make(stats,'span','tc-minus','− '+(zip?c.removed:c.added));
    make(stats,'span','','修改 '+c.modified);
   }
   stats.title=status();detailToggle.disabled=busy||!result.differences.length;
   const active=targets()[activeChange]??visibleRow;
   prevWord.disabled=nextWord.disabled=busy||!result.differences.length;
   cursor.textContent=sideTitle(side)+' · 行 '+(result.rows[active]?.[2*side]||'—')+'　'+[info[+zip]?.eol,info[+!zip]?.eol].join(' / ');
   lineWrap.setAttribute('aria-pressed',String(wrap));
   output.disabled=busy||!!result.readOnly||!!result.filtered||(review?$('review-preview').disabled:false);
   const n=targets().length;
   locator.textContent=(byBlock()?'差異區塊 ':'差異行 ')+(n?activeChange+1:0)+' / '+n;
   locator.title=n?'目前第 '+(activeChange+1)+' 處，共 '+n+' 處差異 · 跳至差異':'無差異';
   locator.setAttribute('aria-disabled',String(!n));
   if(!n&&!only)$('differences').hidden=false;
  }
  const pairs=codecs.map((el,i)=>{
   const card=field('source',i);
   icon(field('clear',i),'close',true);
   const clip=field('clipboard',i);clip.textContent='剪貼簿';icon(clip,'copy');
   field('pick-folder',i).textContent='從資料夾選取';
   for(const [id,key] of [['pick','doc'],['pick-folder','folder']])icon(field(id,i),key);
   icon(card.querySelector('.tc-drop'),'folder');
   const opts=card.querySelector('.tc-options'),holder=el.parentElement;
   card.append(opts);
   el.setAttribute('aria-label',sideTitle(i)+'編碼');
   el.options[0].textContent='自動 UTF';
   const reload=button(opts,'重新載入',()=>{if(location(i).value.trim()&&modes[i]==='file')select(i,true);});
   const dock=make(headers[i].box,'div','tc-codec-dock');
   dock.classList.add('tc-dock-'+i);
   return {opts,holder,reload,dock};
  });
  const offline=make(footer,'span','tc-local','離線比較 · 不上傳檔案');

  function syncShell(review){
   const has=!!result,zip=isZipReview();
   root.dataset.editMode=String(!!editing);
   const toggle=$('toggle-sources');
   toggle.textContent=$('sources').hidden?'來源':'收合來源';
   icon(toggle,'folder');
   if(root.dataset.reviewMode!==String(zip)){side=zip?1:0;root.dataset.reviewMode=String(zip);}
   $('warning').classList.toggle('tc-readonly',!!result?.readOnly&&!issueRows.length);


   root.dataset.ready=String(has);
   recent.hidden=review;quick.hidden=review||has;
   start.hidden=review;filters.hidden=!has;
   welcome.hidden=has||review||!!editing;
   offline.hidden=has||busy||!$('error').hidden;
   leave.hidden=!review||reviewSession?.kind==='file';leave.disabled=busy;
   leave.title=leave.textContent=returnToZip?$('back').textContent:result?.threeWay?'結束三方合併':'結束合併';
   arrowMenu.hidden=mergeMenu.hidden=review;arrowMenu.disabled=mergeMenu.disabled=$('review-start').disabled&&$('three-start').disabled;
   for(const id of ['example','quick'])$(id).disabled=busy;
   for(const [id,key] of [['prev','up'],['next','down']]){
    const el=$(id);el.title=el.textContent;icon(el,key,true);
   }
   $('run').textContent=has?'重新比較':'開始比較';icon($('run'),'play');
   for(const [i,{opts,holder,reload,dock}] of pairs.entries()){
    const source=!$('sources').hidden||!has;
    const dest=source?opts:dock;
    if(holder.parentElement!==dest)dest.prepend(holder);
    dock.hidden=source||$('codecs').hidden||!!editing||zip||reviewSession?.kind==='standalone';
    reload.disabled=busy||modes[i]!=='file'||!files[i]||!location(i).value.trim();
   }
   syncResult(has,zip,review);
   for(const i of [0,1]){
    const f=field('find',i),name='搜尋'+sideTitle(i);
    for(const [key,title] of [['prev','上一筆'],['next','下一筆']])field('find-'+key,i).setAttribute('aria-label',name+title);
    f.placeholder=name;f.setAttribute('aria-label',name);
    f.parentElement.style.order=zip?1-i:i;
   }
  }
  return {showLine,focusWord:()=>{if(reading.auto){scrolling.remeasure();requestAnimationFrame(()=>goWord(0,true));}},follow:()=>{if(saved.followDiff)locateSources();},stopLive,settle:()=>pending,prepareDraft,confirmEmpty,describe,paintCode,schedulePreview,syncSource:()=>syncShell(!!reviewSession||!!returnToZip),render,decorate,options,visual,findOptions,protect,side:()=>side,
   record(next){
    if(next===edits)return;
    past.push([...edits]);future=[];
    while(past.length>20||past.length>1&&past.flat().reduce((sum,v)=>sum+(v?.length||0),0)>16000000)past.shift();
   },
   clear(){past=[];future=[];},
   updateMoves(rows){moved=visual.move?model.moved(rows):new Set();lastRows=rows;},
   sync(i){if(findOptions.both){field('find',1-i).value=field('find',i).value;scanFind(1-i);}}
  };
 }


 if(model)workspace=mountWorkspace();
 window.textCompareUI={
  open,activate,syncSettings,
  canLeave(view){
   if(root.classList.contains('hidden'))return true;
   if(busy)return false;
   if(!reviewSession)return !workspace||!openingZip||workspace.protect();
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
