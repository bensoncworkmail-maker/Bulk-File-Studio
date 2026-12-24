'use strict';
(()=>{
 // Small word-level LCS. The existing prefix/suffix renderer handles
 // long or fragmented lines without allocating a quadratic matrix.
 function ranges(left,right){
  if(left.length+right.length>4096)return null;
  const tokens=s=>s.match(/[\p{L}\p{M}\p{N}]+|[ \t]+|./gu)||[];
  const a=tokens(left),b=tokens(right);
  if(a.length*b.length>16384)return null;
  const width=b.length+1,grid=new Uint16Array((a.length+1)*width);
  for(let i=a.length-1;i>=0;i--)for(let j=b.length-1;j>=0;j--){
   const k=i*width+j;
   grid[k]=a[i]===b[j]?grid[k+width+1]+1:Math.max(grid[k+width],grid[k+1]);
  }
  const out=[[],[]];
  function add(side,value,changed){
   const last=out[side].at(-1);
   if(last&&last.changed===changed)last.value+=value;
   else out[side].push({value,changed});
  }
  let i=0,j=0;
  while(i<a.length||j<b.length){
   if(a[i]===b[j]){add(0,a[i++],false);add(1,b[j++],false);}
   else if(j===b.length||i<a.length&&grid[(i+1)*width+j]>=grid[i*width+j+1])add(0,a[i++],true);
   else add(1,b[j++],true);
  }
  return out;
 }
 function pattern(query,options){
  if(!query)return null;
  // Limit regex to a bounded subset in the renderer.
  if(options.regex&&(query.length>120||/[(){}]|\\[1-9]|[+*?].*[+*?]/.test(query)))throw Error('請簡化表示式，僅支援單一量詞、不含群組。');
  const src=options.regex?query:RegExp.escape(query);
  return new RegExp(options.word?'(?<![\\p{L}\\p{N}_])(?:'+src+')(?![\\p{L}\\p{N}_])':src,options.sensitive?'gu':'giu');
 }
 function scan(rows,side,expression,onlyChanges,selection){
  const hits=[],offsets=[];
  if(expression)for(let i=0;i<rows.length;i++){
   const row=rows[i];
   if(!row[2*side]||onlyChanges&&!row[4]||selection&&(i<selection[0]||i>selection[1]))continue;
   const content=row[side*2+1].replace(/[\r\n]+$/,'');
   for(const m of content.matchAll(expression)){
    if(!m[0])continue;
    hits.push(i);offsets.push({index:m.index,0:m[0]});
    if(hits.length>=100000)return {hits,offsets};
   }
  }
  return {hits,offsets};
 }
 function moved(rows){
  const seen=new Map(),found=new Set();
  rows.forEach(([l,a,r,b],i)=>{
   if(!l===!r||!(a||b).trim())return;
   const key=a||b,prev=seen.get(key);
   if(prev!==undefined&&Boolean(l)!==Boolean(rows[prev][0])){found.add(prev);found.add(i);}
   else seen.set(key,i);
  });
  return found;
 }
 function replaceBlock(rows,block,to){
  return rows.map(row=>row[(row[4]===block?1-to:to)*2+1]).join('');
 }
 // File/standalone use left=slot 0. ZIP slots are incoming, current.
 function displaySlot(zip,side){return zip?1-side:side;}
 const api={displaySlot,ranges,pattern,scan,moved,replaceBlock};
 if(typeof module!=='undefined')module.exports=api;
 else window.textWorkspace=api;
})();
