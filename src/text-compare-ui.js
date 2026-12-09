'use strict';
(()=>{
 const $=id=>document.getElementById('text-compare-'+id);
 const root=$('page'),api=window.textCompareAPI;
 if(!root||!api)return;

 const sides=['left','right'];
 const files=[null,null],modes=['file','file'];
 let result=null,busy=false,page=0,activeChange=-1,returnToZip=null;
 let starts=[0],changedLines=[];
 const field=(name,index)=>$(name+'-'+sides[index]);
 const location=index=>field('location',index);
 const paste=index=>field('text',index);
 const label=index=>modes[index]==='paste'?'貼上文字':files[index]?.name||(!index?'左側文字':'右側文字');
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
  files.forEach((source,index)=>{
   const side=sides[index],fileMode=modes[index]==='file';
   const filename=$(side+'-name'),selected=$(side+'-path');
   filename.textContent=source?.name||'可拖放檔案至此';
   selected.textContent=source?.location||'';
   selected.title=selected.textContent;
   selected.hidden=!source;
   field('file',index).hidden=!fileMode;
   field('paste',index).hidden=fileMode;
   field('file-mode',index).setAttribute('aria-pressed',String(fileMode));
   field('paste-mode',index).setAttribute('aria-pressed',String(!fileMode));
   for(const control of ['file-mode','paste-mode','location','text','pick'])field(control,index).disabled=busy;
   field('use',index).disabled=busy||!location(index).value.trim();
  });
  $('back').hidden=!returnToZip;
  $('back').disabled=busy;
  $('run').disabled=busy||!ready();
  $('run').textContent=result?'重新比較':'比較';
  $('swap').disabled=busy||!ready();
  $('clear').disabled=busy||!files.some((file,index)=>file||modes[index]==='paste'||location(index).value||paste(index).value);
  const last=targets().length-1,label=byBlock()?'處差異':'差異行';
  $('prev').textContent='上一'+label;
  $('next').textContent='下一'+label;
  $('prev').disabled=busy||activeChange<1;
  $('next').disabled=busy||activeChange>=last;
  $('differences').hidden=last<0;
 }

 function status() {
  if(busy)return '處理中…';
  if(result){
   const count=result.differences.length;
   const summary=count?'共 '+count+' 處差異，'+changedLines.length+' 個差異行。':'兩側的文字內容相同。';
   const type=byBlock()?'差異區塊':'差異行',total=targets().length;
   const position=activeChange<0?'':'目前第 '+(activeChange+1)+'／'+total+' 個'+type+'。'+(activeChange+1===total?'已到最後一個。':'');
   const encodings=result.encodings.map(encoding=>encoding?encoding.toUpperCase():'貼上文字');
   return summary+position+' 左側 '+encodings[0]+'，右側 '+encodings[1]+'。';
  }
  if(files.some((_,index)=>pendingPath(index)))return '請按「使用路徑」載入輸入的位置。';
  return ready()?'來源已就緒。請按「比較」。':'請設定左右來源後比較。';
 }

 function update() {
  $('status').textContent=status();
  renderControls();
 }

 const element=(tag,text)=>{
  const node=document.createElement(tag);
  if(text!==undefined)node.textContent=text;
  return node;
 };
 const ending=line=>line.endsWith('\r\n')?'CRLF':line.endsWith('\n')?'LF':line.endsWith('\r')?'CR':'無換行';

 function appendLine(row,number,line,changed,right,showEnding) {
  const gutter=element('td',number?(changed?(right?'+ ':'− '):'')+number:'');
  const cell=element('td');
  if(changed)cell.className=number?(right?'text-compare-insert':'text-compare-delete'):'text-compare-gap';
  if(number){
   const code=element('code',line.replace(/[\r\n]+$/,''));
   code.dir='ltr';
   cell.append(code);
   if(showEnding){
    const mark=element('span',ending(line));
    mark.className='text-compare-eol';
    cell.append(mark);
   }
  }else cell.setAttribute('aria-label','無對應行');
  row.append(gutter,cell);
 }

 function highlight() {
  const selected=targets()[activeChange];
  const block=byBlock()?result?.rows[selected]?.[4]:null;
  for(const row of $('rows').children){
   const index=Number(row.dataset.index);
   row.classList.toggle('text-compare-current',block?result.rows[index][4]===block:index===selected);
  }
 }

 function renderResults() {
  const total=result?.rows.length||0,last=starts.length-1;
  const body=$('rows'),display=$('results');
  $('left-column').textContent=label(0);
  $('right-column').textContent=label(1);
  $('pagination').hidden=last===0;
  $('page-prev').disabled=page===0;
  $('page-next').disabled=page>=last;
  $('page-status').textContent=total?'第 '+(page+1)+'／'+(last+1)+' 頁':'';
  $('empty').hidden=total>0;
  $('empty').textContent=result?'兩側都是空白內容。':'比較後會在這裡顯示左右行號與差異。';
  display.hidden=total===0;
  display.scrollTop=0;
  body.replaceChildren();
  if(!total)return;

  const start=starts[page],rows=result.rows.slice(start,starts[page+1]);
  rows.forEach(([leftNumber,left,rightNumber,right,change],index)=>{
   const row=element('tr');
   row.id='text-compare-row-'+(start+index);
   row.dataset.index=String(start+index);
   const showEnding=Boolean(change&&leftNumber&&rightNumber&&ending(left)!==ending(right));
   appendLine(row,leftNumber,left,change,false,showEnding);
   appendLine(row,rightNumber,right,change,true,showEnding);
   body.append(row);
  });
  highlight();
 }

 function resetResult() {
  result=null;
  starts=[0];
  changedLines=[];
  page=0;
  activeChange=-1;
  renderResults();
 }

 async function compare() {
  resetResult();
  result=await api.compare(files.map((file,index)=>modes[index]==='paste'?{text:paste(index).value}:file.id));
  // Bound the DOM even when a page contains very long lines.
  let characters=0;
  result.rows.forEach((row,index)=>{
   const length=row[1].length+row[3].length;
   if(index-starts.at(-1)===200||characters+length>256*1024){
    starts.push(index);
    characters=0;
   }
   characters+=length;
   if(row[4])changedLines.push(index);
  });
  renderResults();
  $('comparison').scrollIntoView({block:'nearest'});
 }

 async function run(task) {
  if(busy)return;
  busy=true;
  setError(null);
  update();
  try{await task();}
  catch(error){setError(error);}
  finally{busy=false;update();}
 }

 function setFile(index,source) {
  files[index]=source;
  modes[index]='file';
  location(index).value=selectedPath(index);
 }

 function onFilesSelected() {
  if(modes.every(mode=>mode==='file')&&ready())return compare();
  resetResult();
 }

 function select(index,usePath) {
  return run(async()=>{
   const picked=await (usePath?api.usePath:api.pick)(slot(index),location(index).value);
   if(!picked)return;
   setFile(index,picked);
   await onFilesSelected();
  });
 }

 function editInputs() {
  setError(null);
  if(result)resetResult();
  update();
 }

 for(const [index] of sides.entries()){
  field('pick',index).addEventListener('click',()=>select(index,false));
  field('location-form',index).addEventListener('submit',event=>{
   event.preventDefault();
   if(location(index).value.trim())return select(index,true);
  });
  for(const mode of ['file','paste'])field(mode+'-mode',index).addEventListener('click',()=>{
   if(modes[index]===mode)return;
   modes[index]=mode;
   editInputs();
   (mode==='file'?location(index):paste(index)).focus();
  });
  for(const input of [location(index),paste(index)])input.addEventListener('input',editInputs);
 }
 $('run').addEventListener('click',()=>{if(ready())return run(compare);});
 $('swap').addEventListener('click',()=>run(()=>{
  files.reverse();
  modes.reverse();
  for(const input of [location,paste]){
   const value=input(0).value;
   input(0).value=input(1).value;
   input(1).value=value;
  }
  return compare();
 }));
 $('clear').addEventListener('click',()=>run(()=>{
  sides.forEach((_,index)=>{
   setFile(index,null);
   paste(index).value='';
  });
  resetResult();
 }));
 $('back').addEventListener('click',()=>{
  if(returnToZip?.()){
   returnToZip=null;
   renderControls();
  }
 });
 $('go-sources').addEventListener('click',()=>{
  $('sources').scrollIntoView({block:'start'});
  (modes[0]==='file'?location(0):paste(0)).focus({preventScroll:true});
 });
 $('go-results').addEventListener('click',()=>{
  $('comparison').scrollIntoView({block:'start'});
  $('comparison-title').focus({preventScroll:true});
 });
 document.getElementById('tab-text-compare').addEventListener('click',()=>{
  if(window.favoritesUI.show('text-compare'))$('title').focus();
 });

 function selectDifference(index) {
  const target=targets()[index];
  if(target===undefined||busy)return;
  activeChange=index;
  const targetPage=starts.findLastIndex(start=>start<=target);
  if(targetPage===page)highlight();
  else{
   page=targetPage;
   renderResults();
  }
  update();
  $('row-'+target)?.scrollIntoView({block:'nearest',inline:'nearest'});
 }
 $('unit').addEventListener('change',()=>{
  activeChange=-1;
  highlight();
  update();
 });
 for(const [button,step] of [['page-prev',-1],['page-next',1]])$(button).addEventListener('click',()=>{
  const target=page+step;
  if(target<0||target>=starts.length)return;
  page=target;
  renderResults();
  if($(button).disabled)$('results').focus({preventScroll:true});
 });
 for(const [button,step] of [['prev',-1],['next',1]])$(button).addEventListener('click',()=>{
  selectDifference(activeChange+step);
  if($(button).disabled)$('results').focus({preventScroll:true});
 });

 function targetSide(event) {
  const card=event.target.closest('[data-text-compare-side]');
  return card?Number(card.getAttribute('data-text-compare-side')):files[0]&&!files[1]?1:0;
 }
 const hasFiles=event=>Array.from(event.dataTransfer?.types||[]).includes('Files');
 for(const eventName of ['dragenter','dragover'])root.addEventListener(eventName,event=>{
  if(!hasFiles(event))return;
  event.preventDefault();
  event.stopPropagation();
  event.dataTransfer.dropEffect=busy?'none':'copy';
 });
 root.addEventListener('drop',event=>{
  if(!hasFiles(event))return;
  event.preventDefault();
  event.stopPropagation();
  const dropped=Array.from(event.dataTransfer.files||[]);
  const index=targetSide(event);
  void run(async()=>{
   if(dropped.length===2){
    const pair=await api.drop(['local-1','local-2'],dropped);
    pair.forEach((source,side)=>setFile(side,source));
   }else if(dropped.length===1){
    const [source]=await api.drop([slot(index)],dropped);
    setFile(index,source);
   }else throw Error('請拖入一或兩份文字檔。');
   await onFilesSelected();
  });
 });

 window.textCompareUI={
  openZip(pair,back){
   if(busy||!window.favoritesUI.show('text-compare'))return false;
   returnToZip=back;
   $('title').focus();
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
 update();
})();
