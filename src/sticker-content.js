'use strict';
// A row ends in an image reference OR a newline. Inserting a picture never
// inserts a newline into the searchable body. Panel marks count image tokens.
(function(){
 const tokenSize='{{img:}}'.length+32;
 const fail=()=>{throw Error('無法對應草稿圖文，請在草稿筆記檢查原稿。');};
 const plain=spans=>spans.map(n=>typeof n==='string'?n:plain(n.children)).join('');
 const boundary=(s,i)=>Number.isSafeInteger(i)&&i>=0&&i<=s.length&&
   !(/[\ud800-\udbff]/.test(s[i-1])&&/[\udc00-\udfff]/.test(s[i]));
 function unpack({body,refs=[],marks=[]}){
  const map=new Map(marks.map(m=>[m.from,m]));
  if(map.size!==marks.length)fail();
  const rows=[];
  let pos=0,shift=0;
  function add(end,after){
   if(end<pos||!boundary(body,end))fail();
   const from=pos+shift,s=body.slice(pos,end),m=map.get(from);
   let mark={};
   if(m){
    if(s!==m.s||m.spans&&plain(m.spans)!==s)fail();
    const {from:_,s:__,...props}=m;
    mark=props;map.delete(from);
   }
   rows.push({s,mark,after});
   if(rows.length>20000)fail();
   pos=end;
  }
  function lines(end,after){
   for(let i=pos;i<end;i++)if(body[i]==='\n'){add(i);pos++;}
   add(end,after);
  }
  for(const {offset,...ref} of refs){lines(offset,ref);shift+=tokenSize;}
  lines(body.length);
  if(map.size)fail();
  return rows;
 }
 function pack(rows,rich){
  let body='',refs=[],marks=[];
  rows.forEach(({s,mark,after},i)=>{
   if(Object.keys(mark).length)marks.push({from:body.length+tokenSize*refs.length,s,...mark});
   body+=s;
   if(after)refs.push({...after,offset:body.length});
   else if(i<rows.length-1)body+='\n';
  });
  return {body,refs,marks,rich};
 }
 function project(draft){
  const {body,layout:{rich=false,refs=[],marks=[],code,md}={}}=draft;
  // Do not reinterpret structured content, CRLF, grids, fences or code as
  // editable paragraphs. Those drafts retain the existing plain editor.
  if(draft.type&&draft.type!=='text'||md||code||body.includes('\r')||body.length>500000||
    /^(?:[ \t]*`{3}|[ \t]*\|.*\|[ \t]*\n[ \t]*\|[ :|-]+\|)/m.test(body))return null;
  const content={rich,refs,marks};
  try{unpack({body,...content});}catch{return null;}
  return content;
 }
 function check(rows,{row,at}){
  if(!Number.isSafeInteger(row)||!rows[row]||!boundary(rows[row].s,at))fail();
 }
 // Retain every untouched span, including titles and nested emphasis.
 function slice(nodes,start,end){
  let pos=0;
  function walk(list){
   const out=[];
   for(const n of list){
    if(typeof n==='string'){
     const part=n.slice(Math.max(0,start-pos),Math.max(0,end-pos));
     if(part)out.push(part);
     pos+=n.length;
    }else{
     const children=walk(n.children);
     if(children.length)out.push({...n,children});
    }
   }
   return out;
  }
  return walk(nodes);
 }
 function rowOf(mark,parts,after){
  const {spans,...props}=mark,s=plain(parts);
  if(parts.some(p=>typeof p!=='string')){
   props.spans=[];
   for(const part of parts){
    const last=props.spans.at(-1);
    if(typeof part==='string'&&typeof last==='string')props.spans[props.spans.length-1]+=part;
    else if(typeof part==='object'&&typeof last==='object'&&last.children.length===1&&part.children.length===1&&
     typeof last.children[0]==='string'&&typeof part.children[0]==='string'&&part.tag===last.tag&&part.title===last.title&&
     JSON.stringify(last.style)===JSON.stringify(part.style))
     props.spans[props.spans.length-1]={...last,children:[last.children[0]+part.children[0]]};
    else props.spans.push(part);
   }
  }
  return {s,mark:props,after};
 }
 function segment(row,a,b){
  if(!row.mark.spans)return a>=b?[]:[row.s.slice(a,b)];
  return slice(row.mark.spans,a,b);
 }
 function replace(rows,a,b,value){
  check(rows,a);check(rows,b);
  if(a.row>b.row||a.row===b.row&&a.at>b.at)fail();
  const start=rows[a.row],end=rows[b.row];
  const head=segment(start,0,a.at),tail=segment(end,b.at,end.s.length);
  const chunks=typeof value==='string'?value.split('\n'):Array(value.length+1).fill('');
  const insert=chunks.map((s,i)=>{
   const last=i===chunks.length-1;
   const mark=i?{...start.mark}:start.mark;
   if(i&&typeof value==='string'&&mark.block==='task')mark.done=false;
   const parts=i?[]:head.slice();
   if(s){
    // Typing in a styled run inherits the neighbouring character's style.
    const near=a.at?segment(start,a.at-1,a.at):segment(start,0,1);
    const styled=n=>typeof n==='string'?s:{...n,children:n.children.map(styled)};
    parts.push(near.length?styled(near[0]):s);
   }
   if(last)parts.push(...tail);
   return rowOf(last&&a.row!==b.row&&!a.at&&!s?end.mark:mark,parts,last?end.after:typeof value==='string'?undefined:value[i]);
  });
  return [...rows.slice(0,a.row),...insert,...rows.slice(b.row+1)];
 }
 function runsFor(row,start,end){
  const runs=[];
  function collect(items,paint={},title=''){
   for(const item of items){
    if(typeof item==='string'){if(item)runs.push({text:item,paint,title});continue;}
    const implied={b:{fontWeight:'700'},strong:{fontWeight:'700'},i:{fontStyle:'italic'},em:{fontStyle:'italic'},
     u:{textDecorationLine:'underline'},s:{textDecorationLine:'line-through'},strike:{textDecorationLine:'line-through'},
     code:{fontFamily:'monospace'},mark:{backgroundColor:'#ffff00'}}[item.tag];
    const next={...paint,...implied,...item.style};
    // CSS text decorations propagate from ancestors even on nested runs.
    const lines=new Set();
    for(const value of [paint.textDecorationLine,item.style?.textDecorationLine??item.style?.textDecoration??implied?.textDecorationLine]){
     for(const line of (value||'').split(' '))if(['underline','line-through','overline'].includes(line))lines.add(line);
    }
    if(lines.size)next.textDecorationLine=[...lines].join(' ');
    collect(item.children,next,item.title||title);
   }
  }
  collect(segment(row,start,end));
  return runs;
 }
 function isMarked(runs,style){
  if(style?.fontWeight)return runs.every(({paint:p})=>['bold','bolder'].includes(p.fontWeight)||Number(p.fontWeight)>=600);
  if(style?.fontStyle)return runs.every(({paint:p})=>/^(italic|oblique)/.test(p.fontStyle));
  if(style?.textDecorationLine)return runs.every(({paint:p})=>(p.textDecorationLine||'').split(' ').includes(style.textDecorationLine));
  return false;
 }
 function format(row,start,end,style,toggle){
  if(start===end)return row;
  const runs=runsFor(row,start,end),s=row.s.slice(start,end);
  const key=Object.keys(style||{})[0];
  toggle??=isMarked(runs,style);
  const styled=style?runs.map(({text,paint,title})=>{
   const next={...paint,...style};
   if(key==='textDecorationLine'){
    delete next.textDecoration;
    const values=new Set((paint[key]||'').split(' ').filter(Boolean));
    if(toggle)values.delete(style[key]);else values.add(style[key]);
    if(values.size)next[key]=[...values].join(' ');else delete next[key];
   }else if(toggle)delete next[key];
   return Object.keys(next).length||title?{tag:'span',title,style:next,children:[text]}:text;
  }):[s];
  return rowOf(row.mark,[...segment(row,0,start),...styled,...segment(row,end,row.s.length)],row.after);
 }
 function formatRange(rows,a,b,style){
  const selected=rows.slice(a.row,b.row+1).map((row,i)=>({
   row,start:i===0?a.at:0,end:i===b.row-a.row?b.at:row.s.length
  }));
  const toggle=selected.every(({row,start,end})=>isMarked(runsFor(row,start,end),style));
  return rows.slice(0,a.row).concat(selected.map(({row,start,end})=>format(row,start,end,style,toggle)),rows.slice(b.row+1));
 }
 function insert(draft,point,indices){
  const view=project(draft);
  if(!view||!indices.length)fail();
  const rows=unpack({body:draft.body,...view});
  const result=pack(replace(rows,point,point,indices.map(index=>({index}))),view.rich);
  return {...draft.layout,refs:result.refs,marks:result.marks};
 }
 // Accept complete Windows paths on their own line, or quoted paths in prose.
 // Never interpret substrings of a URL or a device path as a local filename.
 function paths(body){
  const found=[];
  for(const m of body.matchAll(/^[ \t]*((?:[A-Za-z]:\\|\\\\)[^"\n\r\t]*?)[ \t]*\r?$|"((?:[A-Za-z]:\\|\\\\)[^"\r\n]+)"/gm)){
   const text=m[1]||m[2];
   if(!text||text.length>4096||/^\\\\[?.]\\/.test(text)||/[<>|?*\x00-\x1f]/.test(text))continue;
   found.push({start:m.index+m[0].indexOf(text),text});
   if(found.length===200)break;
  }
  return found;
 }
 // Indices refer to the main process's two independent lists. Sorting for
 // rendering must never change which entry is copied or opened.
 function inlineLinks(body,web,styles=[]){
  const rules=new Map(styles.map(s=>[s.text,s]));
  return [...web.links(body).slice(0,200).map((l,index)=>({...l,index,kind:'url'})),
   ...paths(body).map((l,index)=>({...l,index,kind:'path'}))]
   .sort((a,b)=>a.start-b.start).map(l=>({...l,style:rules.get(l.text)}));
 }
 function shortName(link){
  if(link.kind==='path'){
   const parts=link.text.split('\\').filter(Boolean);
   return {title:link.style?.label||parts.at(-1)||link.text,detail:parts.length>1?parts[0]:''};
  }
  const {host,pathname,search,hash}=new URL(link.url);
  const parts=pathname.split('/').filter(Boolean);
  const last=parts.at(-1)||search||hash;
  // Prefer a readable project slug over adjacent opaque IDs, without
  // querying the destination or substituting a guessed page title.
  const slug=parts.slice(0,-1).reverse().find(s=>/[a-z]{2,}-[a-z]{2,}/i.test(s));
  const name=slug?.replace(/^g-[a-f0-9-]{12,}-/i,'').replace(/[-_]+/g,' ');
  const alias=link.style?.label;
  const tail=last.length>16?'…'+last.slice(-10):last;
  return {title:alias||(name&&name!==host?name+' · '+host:host),detail:alias?host:tail};
 }
 const api=Object.freeze({project,unpack,pack,replace,format,formatRange,insert,paths,segment,inlineLinks,shortName});
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 else window.stickerContent=api;
})();
