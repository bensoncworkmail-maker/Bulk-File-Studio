'use strict';
(()=>{
 function el(tag,text){
  const e=document.createElement(tag);
  if(text!==undefined)e.textContent=text;
  return e;
 }
 function button(text,fn){
  const b=el('button',text);b.type='button';b.className='btn btn-secondary';b.onclick=fn;return b;
 }
 function menu(title,items){
  const s=el('select');s.setAttribute('aria-label',title);
  items.forEach(item=>s.append(el('option',item)));return s;
 }
 function excel(dialog,book){
  const picker=menu('工作表',book.map(item=>item.name+' · '+item.status));
  const nav=el('div'),summary=el('p'),container=el('div'),table=el('table'),pageLabel=el('span');
  let page=0,active=-1,rows=[];
  const search=el('input');search.type='search';search.placeholder='搜尋位置、值或公式';
  search.setAttribute('aria-label','搜尋目前工作表差異');
  const before=button('上一差異',()=>move(-1)),after=button('下一差異',()=>move(1));
  pageLabel.setAttribute('aria-live','polite');
  const prev=button('上一頁',()=>{page--;active=-1;render();}),next=button('下一頁',()=>{page++;active=-1;render();});
  nav.className='zip-update-toolbar';container.className='content-scroll';
  nav.append(picker,search,before,after,prev,pageLabel,next);container.append(table);
  dialog.append(nav,el('p','以左側為基準，按座標比較有值的列欄。若有位移，無法推斷實際插刪位置。日期顯示原始序號或日期值，公式不重算。'),summary,container);
  function describe(cell){
   if(!cell)return '（空白）';
   const value=cell.value===null?'未儲存':cell.value===''?'（空字串）':cell.value;
   return (cell.formula===null?'':'='+cell.formula+'\n快取值 ')+cell.type+' · '+value;
  }
  function filter(){
   const q=search.value.trim().toLowerCase();
   const changes=book[picker.selectedIndex].changes;
   rows=q?changes.filter(row=>[row.ref,row.reason,describe(row.l),describe(row.r)].some(s=>s.toLowerCase().includes(q))):changes;
   active=-1;page=0;render();
  }
  function move(direction){
   const index=active<0?page*100:active+direction;
   if(index<0||index>=rows.length)return;
   active=index;page=Math.floor(index/100);render();
   table.querySelector('[aria-current]')?.scrollIntoView({block:'nearest'});
  }
  function render(){
   const item=book[picker.selectedIndex],total=Math.max(1,Math.ceil(rows.length/100));
   pageLabel.textContent='符合 '+rows.length+' 格 · 第 '+(page+1)+' / '+total+' 頁';
   before.disabled=active<=0;after.disabled=!rows.length||active===rows.length-1;
   prev.disabled=!page;next.disabled=page+1>=total;
   summary.textContent=[item.status,...[['新增列',item.addedRows],['移除列',item.removedRows],['新增欄',item.addedCols],['移除欄',item.removedCols]]
    .filter(([,list])=>list?.length).map(([label,list])=>label+' '+list.slice(0,20).join('、')+(list.length>20?'… 共 '+list.length:''))].join(' · ');
   const head=el('tr');head.append(...['位置','變更','左側','右側'].map(t=>el('th',t)));table.replaceChildren(head);
   for(const row of rows.slice(page*100,page*100+100)){
    const tr=el('tr');if(row===rows[active])tr.setAttribute('aria-current','true');tr.append(...[row.ref,row.reason,describe(row.l),describe(row.r)].map(t=>el('td',t)));table.append(tr);
   }
   container.scrollTop=0;
  }
  picker.onchange=filter;
  search.oninput=e=>{if(!e.isComposing)filter();};
  search.addEventListener('compositionend',filter);
  dialog.addEventListener('keydown',e=>{
   if(e.isComposing||e.keyCode===229)return;
   if(e.ctrlKey&&e.key.toLowerCase()==='f'){e.preventDefault();search.focus();search.select();}
   if(e.key==='F3'||e.target===search&&e.key==='Enter'){e.preventDefault();move(e.shiftKey?-1:1);}
  });
  filter();
 }
 async function decode(input){
  const canvas=el('canvas');
  let bitmap;
  try{
   bitmap=await createImageBitmap(new Blob([input.bytes],{type:input.type}));
   canvas.width=bitmap.width;canvas.height=bitmap.height;
   if(canvas.width*canvas.height!==input.width*input.height)throw Error();
   canvas.getContext('2d').drawImage(bitmap,0,0);
   return canvas;
  }catch{throw Error('圖片解碼失敗，請檢查 PNG／JPEG 原檔');}
  finally{bitmap?.close();}
 }
 function pixels(canvas){
  return new Uint32Array(canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data.buffer);
 }
 async function images(dialog,pair,signal,progress){
  const a=await decode(pair[0]),b=await decode(pair[1]),mask=el('canvas');
  const w=Math.max(a.width,b.width),h=Math.max(a.height,b.height);
  if(w*h>8388608)throw Error('兩圖合併顯示區超過 8,388,608 像素');
  mask.width=w;mask.height=h;
  const ctx=mask.getContext('2d'),data=ctx.createImageData(w,h),l=pixels(a),r=pixels(b);
  const regions=new Map();
  let diff=0,outside=0;
  // Keep one real changed pixel per tile, including transparent and out-of-bounds differences.
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   if(!x&&y%256===0){
    progress?.(Math.floor(y*100/h));await new Promise(resolve=>setTimeout(resolve,0));
    if(signal?.aborted)throw Error('已取消圖片比較');
   }
   const left=x<a.width&&y<a.height,right=x<b.width&&y<b.height;
   if(!left&&!right)continue;
   if(left&&right&&l[y*a.width+x]===r[y*b.width+x])continue;
   const tile=(y>>7)*64+(x>>7);
   if(!regions.has(tile))regions.set(tile,[x,y]);
   const p=(y*w+x)*4;
   if(left!==right)outside++;else diff++;
   data.data[p]=255;data.data[p+1]=left!==right?176:15;data.data[p+2]=left!==right?0:99;data.data[p+3]=220;
  }
  ctx.putImageData(data,0,0);
  const nav=el('div'),view=menu('檢視模式',['並排','重疊','差異區域']),opacity=el('input'),zoom=el('span');
  opacity.type='range';opacity.value='50';opacity.setAttribute('aria-label','右圖不透明度');
  const panes=el('div'),left=el('div'),right=el('div'),stage=el('div'),secondary=el('div');
  nav.className='zip-update-toolbar';panes.className='content-panes';stage.className=secondary.className='content-stage';
  left.className=right.className='content-scroll';
  left.append(stage);right.append(secondary);panes.append(left,right);
  let scale=1;
  function render(){
   const mode=view.selectedIndex;
   stage.replaceChildren(a);right.hidden=mode!==0;opacity.disabled=mode!==1;
   if(!mode)secondary.replaceChildren(b);
   else stage.append(mode===1?b:mask);
   b.style.opacity=mode===1?opacity.value/100:1;
   for(const c of [a,b,mask]){c.style.width=c.width*scale+'px';c.style.height=c.height*scale+'px';}
   for(const box of [stage,secondary]){
    box.style.width=w*scale+'px';box.style.height=h*scale+'px';
   }
   zoom.textContent=Math.round(scale*100)+'%';
   right.scrollTo(left.scrollLeft,left.scrollTop);
  }
  for(const [from,to] of [[left,right],[right,left]])from.onscroll=()=>{
   if(!view.selectedIndex&&(from.scrollLeft!==to.scrollLeft||from.scrollTop!==to.scrollTop))to.scrollTo(from.scrollLeft,from.scrollTop);
  };
  view.onchange=render;opacity.oninput=()=>{b.style.opacity=opacity.value/100;};
  const points=[...regions.values()],location=el('span');
  let current=-1;
  const prev=button('上一差異',()=>move(-1)),next=button('下一差異',()=>move(1));
  prev.disabled=true;next.disabled=!points.length;location.setAttribute('aria-live','polite');
  location.textContent=points.length+' 個差異區';
  function move(delta){
   const i=current+delta;
   if(i<0||i>=points.length)return;
   current=i;view.selectedIndex=2;render();
   const [x,y]=points[i];
   left.scrollTo(x*scale-left.clientWidth/2,y*scale-left.clientHeight/2);
   location.textContent=(i+1)+' / '+points.length+' 區 · ('+x+', '+y+')';
   prev.disabled=!i;next.disabled=i===points.length-1;
  }
  dialog.addEventListener('keydown',e=>{if(!e.isComposing&&e.key==='F3'){e.preventDefault();move(e.shiftKey?-1:1);}});
  for(const pane of [left,right])pane.tabIndex=0;
  nav.append(prev,next,location,view,el('span','右圖不透明度'),opacity,button('縮小',()=>{scale=Math.max(.125,scale/2);render();}),zoom,button('放大',()=>{scale=Math.min(8,scale*2);render();}),button('原尺寸',()=>{scale=1;render();}));
  dialog.append(el('p','左 '+a.width+' × '+a.height+'　右 '+b.width+' × '+b.height+'　紅色差異 '+diff+' 像素 · 橙色越界 '+outside+' 像素（以解碼後可見 RGBA 比較）'),nav,panes);
  render();
 }
 window.compareContentUI=async(result,signal,progress)=>{
  const dialog=el('dialog'),head=el('div');
  dialog.className='modal compare-content';head.className='zip-update-toolbar';
  const title=result.book?'Excel 內容比較':'圖片比較';
  dialog.setAttribute('aria-label',title);
  head.append(el('h2',title+' · 唯讀'),button('關閉',()=>dialog.close()));
  dialog.append(head,el('small','左側 '+result.paths[0]+'　｜　右側 '+result.paths[1]));
  if(result.book)excel(dialog,result.book);else await images(dialog,result.images,signal,progress);
  document.body.append(dialog);dialog.onclose=()=>{dialog.remove();document.getElementById('file-compare-inspect')?.focus({preventScroll:true});};dialog.showModal();
 };
})();
