'use strict';

(()=>{
 const dimensions=Object.freeze({
  sourceSplit:[25,75,50],
  leftSourceHeight:[0,800,0],rightSourceHeight:[0,800,0],
  leftEditorHeight:[80,620,122],rightEditorHeight:[80,620,122],
  resultHeight:[200,1500,540],resultSplit:[25,75,50],fontSize:[11,24,13]
 });
 function dimension(key,value) {
  const [min,max,initial]=dimensions[key];
  return Number.isFinite(value)?Math.min(max,Math.max(min,Math.round(value))):initial;
 }
 function normalize(input) {
  return {
   layout:Object.fromEntries(Object.keys(dimensions).map(key=>[key,dimension(key,input?.layout?.[key])])),
   wrap:input?.wrap!==false,
   autoFocusResults:input?.autoFocusResults!==false
  };
 }
 function logRecord(text) {
  try{
   const value=JSON.parse(text);
   return value&&typeof value==='object'&&!Array.isArray(value)?value:null;
  }catch{return null;}
 }
 function logSummary(record) {
  const first=keys=>keys.map(key=>record[key]).find(value=>typeof value==='string'&&value.trim()||typeof value==='number');
  return [
   first(['timestampUtc','timestamp','time','@timestamp','ts']),
   first(['logLevel','level','severity','levelname']),
   first(['endpoint','route','path','operation','eventName','message']),
   first(['status','statusCode','httpStatus']),
   first(['oracleCode','errorCode','code'])
  ].filter(value=>value!==undefined).map(value=>String(value).replace(/\s+/g,' ').slice(0,140)).join(' · ');
 }
 function contextRows(total,changes,expanded) {
  if(!changes.length)return Array.from({length:total},(_,index)=>index);
  const rows=[];
  const context=3;
  function addGap(start,end) {
   const isExpanded=expanded.has(start);
   rows.push({start,end,expanded:isExpanded});
   if(isExpanded)for(let index=start;index<end;index++)rows.push(index);
  }

  let end=0;
  for(const change of changes){
   const start=Math.max(0,change-context);
   if(start>end)addGap(end,start);
   const next=Math.min(total,change+context+1);
   for(let index=Math.max(start,end);index<next;index++)rows.push(index);
   end=next;
  }
  if(end<total)addGap(end,total);
  return rows;
 }

 function inlineDifference(left,right) {
  if(left===right||left.length>4096||right.length>4096)return null;
  const a=Array.from(left),b=Array.from(right),common=Math.min(a.length,b.length);
  let start=0,end=0;
  while(start<common&&a[start]===b[start])start++;
  while(end<common-start&&a[a.length-1-end]===b[b.length-1-end])end++;
  return [a,b].map(line=>[line.slice(0,start).join(''),line.slice(start,line.length-end).join(''),line.slice(line.length-end).join('')]);
 }

 function differenceMap(rows,changes,divisions=120) {
  const count=Math.min(divisions,rows.length);
  const bands=new Uint8Array(count);
  for(const index of changes){
   const [left,,right]=rows[index],position=Math.floor(index*count/rows.length);
   bands[position]|=(left?1:0)|(right?2:0);
  }
  return bands;
 }

 function nearestDifference(indices,row) {
  if(!indices.length)return -1;
  let low=0,high=indices.length-1;
  while(low<high){
   const mid=Math.floor((low+high)/2);
   if(indices[mid]<row)low=mid+1;else high=mid;
  }
  return low>0&&row-indices[low-1]<=indices[low]-row?low-1:low;
 }

 function offsetsFor(indices,height) {
  const offsets=new Float64Array(indices.length+1);
  for(let index=0;index<indices.length;index++)offsets[index+1]=offsets[index]+height(indices[index]);
  return offsets;
 }
 function rowAt(offsets,top) {
  let lower=0,upper=offsets.length-1;
  while(lower<upper){
   const middle=Math.ceil((lower+upper)/2);
   if(offsets[middle]<=top)lower=middle;
   else upper=middle-1;
  }
  return Math.max(0,Math.min(lower,offsets.length-2));
 }
 function visibleRange(offsets,top,height) {
  const overscan=220;
  const start=rowAt(offsets,Math.max(0,top-overscan));
  const end=Math.min(offsets.length-1,rowAt(offsets,top+height+overscan)+1);
  return [start,end];
 }
 const exports={dimensions,dimension,normalize,logRecord,logSummary,contextRows,inlineDifference,differenceMap,nearestDifference,offsetsFor,rowAt,visibleRange};
 if(typeof module!=='undefined'&&module.exports)module.exports=exports;
 else globalThis.textCompareView=Object.freeze(exports);
})();
