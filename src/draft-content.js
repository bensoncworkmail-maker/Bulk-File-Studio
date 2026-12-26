'use strict';
// Offsets are measured in the stored plain text, never in the renderer's image tokens.
(function(){
 const cut=(s,n)=>s.slice(0,n).replace(/[\ud800-\udbff]$/,'');
 function caption(title,body,item,updated,hasImages,filename){
  const time=new Date(updated);
  return title.trim()||cut(body.trim().split('\n')[0].replace(/^#+\s*/,'').trim(),80)||
   item?.trim()||(hasImages?'圖片草稿 · '+[time.getHours(),time.getMinutes()].map(n=>String(n).padStart(2,'0')).join(':'):cut(filename||'',200))||'未命名草稿';
 }
 // Keep the order of co-located anchors. For multiple edits prefer the closest surviving
 // combination of left and right context. Bound searches even for very long drafts.
 function positions(old,text,offsets){
  if(!offsets.length||old===text)return offsets.slice();
  let head=0,tail=0,last=0;
  const size=Math.min(old.length,text.length),delta=text.length-old.length;
  while(head<size&&old[head]===text[head])head++;
  while(tail<size-head&&old[old.length-1-tail]===text[text.length-1-tail])tail++;
  const cache=new Map();
  return offsets.map(at=>{
   if(cache.has(at))return cache.get(at);
   let place=at;
   if(at>head&&at>=old.length-tail)place+=delta;
   else if(at>head){
    const guess=head+Math.round((at-head)*(text.length-tail-head)/Math.max(1,old.length-tail-head));
    const start=Math.max(0,guess-8192),portion=text.slice(start,guess+8192);
    let best=-1;
    place=guess;
    for(const n of [32,16,8,4,2,1]){
     for(const side of [1,0]){
      const sample=side?old.slice(Math.max(0,at-n),at):old.slice(at,at+n);
      if(!sample.length)continue;
      const pre=side?sample.length:0,point=Math.max(0,guess-pre-start);
      for(const pos of [portion.lastIndexOf(sample,point),portion.indexOf(sample,point)]){
       if(pos<0)continue;
       const j=pos+start+pre;
       if(j<last||j<head||j>text.length-tail)continue;
       let l=0,r=0;
       while(l<Math.min(32,at,j)&&text[j-1-l]===old[at-1-l])l++;
       while(r<32&&j+r<text.length&&at+r<old.length&&text[j+r]===old[at+r])r++;
       const score=l+r+Math.min(l,r)*2-Math.abs(j-guess)/Math.max(1,text.length);
       if(score>best){best=score;place=j;}
      }
     }
     if(best>15)break;
    }
   }
   place=Math.max(last,Math.min(place,text.length));
   if(/[\ud800-\udbff]/.test(text.charAt(place-1))&&/[\udc00-\udfff]/.test(text.charAt(place)))place++;
   last=place;cache.set(at,place);
   return place;
  });
 }
 const model=Object.freeze({positions,cut,caption});
 if(typeof module!=='undefined'&&module.exports)module.exports=model;
 else window.draftContent=model;
})();
