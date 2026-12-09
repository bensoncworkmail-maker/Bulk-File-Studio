'use strict';
(()=>{
 const $=id=>document.getElementById('text-compare-'+id);
 const root=$('page'),api=window.textCompareAPI;
 if(!root||!api)return;

 const pageSize=200;
 const sides=['left','right'];
 let sources=[null,null],result=null,busy=false,page=0,activeChange=-1,returnToZip=null;

 function setError(error) {
  const message=error?.message?.replace(/^Error invoking remote method '[^']+': (?:Error: )?/,'')||'';
  $('error').textContent=message;
  $('error').hidden=!message;
 }

 function renderControls() {
  root.setAttribute('aria-busy',String(busy));
  sources.forEach((source,index)=>{
   const side=sides[index],label=index===0?'左側':'右側',filename=$(side+'-name'),location=$(side+'-path');
   filename.textContent=source?.name||'拖放檔案至此';
   filename.title=source?.name||'';
   location.textContent=source?.location||'';
   location.title=location.textContent;
   location.hidden=!source;
   const button=$('pick-'+side);
   button.textContent=(source?'更換':'選擇')+label+'檔案';
   button.disabled=busy;
  });
  $('back').hidden=!returnToZip;
  $('back').disabled=busy;
  $('run').disabled=busy||!sources.every(Boolean);
  $('run').textContent=result?'重新比較':'比較';
  $('swap').disabled=busy||!sources.every(Boolean);
  $('clear').disabled=busy||!sources.some(Boolean);
  $('prev').disabled=busy||activeChange<1;
  $('next').disabled=busy||!result||activeChange>=result.differences.length-1;
  $('differences').hidden=!result?.differences.length;
 }

 function status() {
  if(busy)return '處理中…';
  if(result){
   const type=result.differences.length?'共 '+result.differences.length+' 處差異。':'兩份檔案的文字內容相同。';
   const current=activeChange>=0?'目前第 '+(activeChange+1)+' 處。':'';
   return type+current+' 左側 '+result.encodings[0].toUpperCase()+'，右側 '+result.encodings[1].toUpperCase()+'。';
  }
  return sources.every(Boolean)?'已選擇兩份檔案。':'選擇兩份本機文字檔開始比對。每份最多 2 MB。';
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

 function renderResults() {
  const total=result?.rows.length||0,last=Math.max(0,Math.ceil(total/pageSize)-1);
  const body=$('rows'),display=$('results');
  $('left-column').textContent=sources[0]?.name||'左側文字';
  $('right-column').textContent=sources[1]?.name||'右側文字';
  $('pagination').hidden=last===0;
  $('page-prev').disabled=page===0;
  $('page-next').disabled=page>=last;
  $('page-status').textContent=total?'第 '+(page+1)+'／'+(last+1)+' 頁':'';
  display.hidden=total===0;
  display.scrollTop=0;
  display.scrollLeft=0;
  body.replaceChildren();
  if(!total)return;

  const start=page*pageSize,rows=result.rows.slice(start,start+pageSize);
  rows.forEach(([leftNumber,left,rightNumber,right,change],index)=>{
   const row=element('tr');
   row.id='text-compare-row-'+(start+index);
   if(change&&change===activeChange+1)row.className='text-compare-current';
   const showEnding=Boolean(change&&leftNumber&&rightNumber&&ending(left)!==ending(right));
   appendLine(row,leftNumber,left,change,false,showEnding);
   appendLine(row,rightNumber,right,change,true,showEnding);
   body.append(row);
  });
 }

 async function compare() {
  result=null;
  page=0;
  activeChange=-1;
  renderResults();
  result=await api.compare(sources.map(source=>source.id));
  renderResults();
 }

 async function run(task) {
  if(busy)return;
  busy=true;
  setError(null);
  renderControls();
  $('status').textContent=status();
  try{await task();}
  catch(error){setError(error);}
  finally{
   busy=false;
   $('status').textContent=status();
   renderControls();
  }
 }

 function use(newSources) {
  sources=newSources;
  if(sources.every(Boolean))return compare();
  result=null;
  page=0;
  activeChange=-1;
  renderResults();
 }

 function select(index) {
  const slot=sources[1-index]?.id==='local-1'?'local-2':'local-1';
  return run(async()=>{
   const picked=await api.pick(slot);
   if(!picked)return;
   const next=sources.slice();
   next[index]=picked;
   await use(next);
  });
 }

 for(const [index,side] of sides.entries())$('pick-'+side).addEventListener('click',()=>select(index));
 $('run').addEventListener('click',()=>run(compare));
 $('swap').addEventListener('click',()=>run(()=>use([...sources].reverse())));
 $('clear').addEventListener('click',()=>run(()=>use([null,null])));
 $('back').addEventListener('click',()=>{
  if(returnToZip?.()){
   returnToZip=null;
   renderControls();
  }
 });
 document.getElementById('tab-text-compare').addEventListener('click',()=>{
  if(window.favoritesUI.show('text-compare'))$('title').focus();
 });
 for(const [button,step] of [['page-prev',-1],['page-next',1]])$(button).addEventListener('click',()=>{
  page+=step;
  renderResults();
  if($(button).disabled)$('results').focus({preventScroll:true});
 });
 for(const [button,step] of [['prev',-1],['next',1]])$(button).addEventListener('click',()=>{
  activeChange+=step;
  const row=result.differences[activeChange];
  page=Math.floor(row/pageSize);
  renderResults();
  renderControls();
  $('status').textContent=status();
  if($(button).disabled)$('results').focus({preventScroll:true});
  $('row-'+row)?.scrollIntoView({block:'nearest',inline:'nearest'});
 });

 function targetSide(event) {
  const card=event.target.closest('[data-text-compare-side]');
  return card?Number(card.getAttribute('data-text-compare-side')):sources[0]&&!sources[1]?1:0;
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
  const files=Array.from(event.dataTransfer.files||[]);
  const index=targetSide(event);
  void run(async()=>{
   if(files.length===2){
    await use(await api.drop(['local-1','local-2'],files));
   }else if(files.length===1){
    const slot=sources[1-index]?.id==='local-1'?'local-2':'local-1';
    const next=sources.slice();
    [next[index]]=await api.drop([slot],files);
    await use(next);
   }else throw Error('請拖入一或兩份文字檔。');
  });
 });

 window.textCompareUI={
  openZip(pair,back){
   if(busy||!window.favoritesUI.show('text-compare'))return false;
   returnToZip=back;
   $('title').focus();
   void run(()=>use(pair));
   return true;
  }
 };
})();
