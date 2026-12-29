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
 // The panel stores marks in UTF-16 offsets including its image handles.
 // Represent each handle as an equal-width boundary, without persisting its id.
 function withImages(text,refs=[]){
  let start=0,out='';
  for(const ref of refs){
   out+=text.slice(start,ref.offset)+'\n'+'\0'.repeat('{{img:}}'.length+32-2)+'\n';
   start=ref.offset;
  }
  return out+text.slice(start);
 }
 function uncertain(){throw Error('無法安全對應原有格式。已保留原稿，請在草稿筆記編輯這些段落。');}
 function restyle(spans,old,text){
  let left=0,right=0,at=0,inserted=false,original='';
  while(left<old.length&&old[left]===text[left])left++;
  if(/[\ud800-\udbff]/.test(old[left-1]))left--;
  while(right<Math.min(old.length,text.length)-left&&old[old.length-1-right]===text[text.length-1-right])right++;
  if(/[\udc00-\udfff]/.test(old[old.length-right]))right--;
  const end=old.length-right,add=text.slice(left,text.length-right);
  function walk(nodes){
   return nodes.map(n=>{
    if(typeof n!=='string')return {...n,children:walk(n.children)};
    const start=at;at+=n.length;original+=n;
    if(at<left||start>end)return n;
    // Insert on the changed side of a style boundary. Preserve unchanged runs.
    let t=n.slice(0,Math.max(0,left-start));
    if(!inserted&&(at>left||at===old.length)){t+=add;inserted=true;}
    return t+n.slice(Math.max(0,end-start));
   });
  }
  const result=walk(spans);
  if(original!==old)uncertain();
  if(!inserted&&add)result.push(add);
  return result;
 }
 function remap(old,text,marks){
  if(!marks?.length||old===text)return marks;
  // Avoid building per-line arrays for unbounded input or giant lines.
  if(old.length>2200000||text.length>2200000)uncertain();
  function rows(s){
   const list=[];let start=0;
   for(let i=0;i<=s.length;i++)if(i===s.length||s[i]==='\n'){
    if(list.length>=100000)uncertain();
    list.push({from:start,s:s.slice(start,i)});start=i+1;
   }
   return list;
  }
  const a=rows(old),b=rows(text),indexes=new Map(a.map((item,i)=>[item.from,i]));
  let first=0,last=0;
  const n=Math.min(a.length,b.length);
  while(first<n&&a[first].s===b[first].s)first++;
  while(last<n-first&&a[a.length-1-last].s===b[b.length-1-last].s)last++;
  const shift=b.length-a.length;
  const out=[];
  for(const mark of marks){
   const i=indexes.get(mark.from);
   if(i===undefined||!old.startsWith(mark.s,mark.from))uncertain();
   const count=mark.s.split('\n').length;
   const unchanged=i+count<=first||i>=a.length-last;
   if(!unchanged&&shift){
    if(b.length===first+last&&i>=first&&i+count<=a.length-last)continue;
    uncertain();
   }
   const j=i>=a.length-last?i+shift:i;
   const from=b[j]?.from;
   if(from==null)uncertain();
   const s=count===1?b[j].s:b.slice(j,j+count).map(v=>v.s).join('\n');
   if(s.includes('\0')||count!==1&&s!==mark.s)uncertain();
   if(shift&&i+1===first&&a[i+1]?.s===mark.s&&b[j+1]?.s!==mark.s)uncertain();
   const mapped={...mark,s,from};
   if(mark.spans&&s!==mark.s)mapped.spans=restyle(mark.spans,mark.s,s);
   out.push(mapped);
  }
  return out;
 }
 const model=Object.freeze({positions,cut,caption,withImages,remap});
 if(typeof module!=='undefined'&&module.exports)module.exports=model;
 else window.draftContent=model;
})();
