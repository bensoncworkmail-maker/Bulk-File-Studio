'use strict';
// Shared by the main process and renderer. Match filename patterns without evaluating user regex.
(()=>{
 function match(pattern,text){
  const p=pattern.toLowerCase(),s=text.toLowerCase();
  let i=0,j=0,star=-1,retry=0;
  while(j<s.length){
   if(p[i]==='*'){star=i++;retry=j;}
   else if(p[i]==='?'||p[i]===s[j]){i++;j++;}
   else if(star>=0){i=star+1;j=++retry;}
   else return false;
  }
  while(p[i]==='*')i++;
  return i===p.length;
 }
 function candidates(rows,{type,mask,rank}){
  return rows.filter(r=>r.size>0&&/\.zip$/i.test(r.name)&&!/\.(?:part|crdownload|tmp|download)\.zip$/i.test(r.name)
   &&(type==='固定 ZIP'?r.name.toLowerCase()===mask.toLowerCase():type!=='檔名萬用字元'||match(mask,r.name)))
   .sort((a,b)=>(rank==='檔名版本號'?0:rank==='建立時間'?b.created-a.created:b.modified-a.modified)||b.name.localeCompare(a.name,'en',{numeric:true}));
 }
 function excluded(row,patterns){
  return patterns.some(p=>match(p,row.relative)||match(p,row.relative?.split('/').at(-1)||row.name));
 }
 function select(order,old,anchor,id,event){
  const add=event.ctrlKey||event.metaKey;
  const set=new Set(add?[...old].filter(k=>order.includes(k)):[]);
  const a=order.indexOf(anchor),b=order.indexOf(id);
  if(b<0)return set;
  if(event.shiftKey&&a>=0)for(const k of order.slice(Math.min(a,b),Math.max(a,b)+1))set.add(k);
  else if(set.has(id))set.delete(id);else set.add(id);
  return new Set(order.filter(k=>set.has(k)));
 }
 const api={match,candidates,excluded,select};
 if(typeof module!=='undefined')module.exports=api;else window.zipJobs=api;
})();
