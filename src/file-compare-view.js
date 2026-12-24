'use strict';
// Query only the immutable scan and the current revision. Never send physical
// staging paths, buffers or the decision journal through the renderer bridge.
const path=require('node:path').posix;
const collator=new Intl.Collator('zh-Hant',{numeric:true});
const folder=r=>r.left?.kind==='folder'||r.right?.kind==='folder';
const statusList=['same','different','left-only','right-only','blocked','type-conflict','unverified'];
const chosen=r=>r.decision!=='skip'||!!r.explicit;
const change=r=>r.status!=='same'&&!folder(r);
function totals(p){
 if(p.totals?.revision===p.revision)return p.totals;
 const counts={},fileCounts={},writes={left:0,right:0,new:0},folders=new Map();
 let selected=0,files=0,skips=0,merged=0;
 for(const r of p.rows){
  counts[r.status]=(counts[r.status]||0)+1;
  if(r.decision!=='skip'){
   selected++;writes.new++;
   if(r.decision!=='left')writes.left++;
   if(r.decision!=='right')writes.right++;
   if(r.review)merged++;
  }else if(r.explicit)skips++;
  if(folder(r))continue;
  files++;fileCounts[r.status]=(fileCounts[r.status]||0)+1;
  for(let parent=path.dirname(r.relative);parent!=='.'&&parent!=='/';parent=path.dirname(parent)){
   const info=folders.get(parent)||{files:0,left:0,right:0,diffs:0};
   info.files++;if(r.left)info.left++;if(r.right)info.right++;
   if(change(r))info.diffs++;
   if(['blocked','unverified','type-conflict'].includes(r.status))info.unknown=(info.unknown||0)+1;
   folders.set(parent,info);
  }
 }
 p.folders=folders;
 return p.totals={counts,fileCounts,files,selected,skips,merged,writes,revision:p.revision};
}
function key(p,f={},count){
 return JSON.stringify([p.token,p.revision,f.query??'',f.status??'all',f.scope??'',f.tree??false,count,f.advanced??null]);
}
function project(p,f){
 const {query='',scope='',tree=false,status='all',advanced:a}=f;
 const {states=[],ext='',min='',max='',since='',until='',expanded=[],subtree='',ids=[]}=a;
 if(!Array.isArray(states)||states.length>7||states.some(s=>!statusList.includes(s))||
  !Array.isArray(expanded)||expanded.length>40000||expanded.some(v=>typeof v!=='string'||v.length>4096)||
  !Array.isArray(ids)||ids.length>40000||ids.some(v=>!p.byId.has(v))||
  [ext,min,max,since,until,subtree].some(v=>typeof v!=='string'||v.length>4096))throw Error('篩選條件無效');
 const queryKey=key(p,f);
 if(p.projection?.key===queryKey)return p.projection;
 const q=query.toLowerCase(),open=new Set(expanded),subset=new Set(ids);
 const types=new Set(ext.toLowerCase().split(/[, ，;]+/).map(s=>s.replace(/^\./,'')).filter(Boolean));
 const prefix=scope?scope+'/':'',parents=new Set(),hits=new Set(),deep=tree&&!q&&!subtree;
 const showAll=deep&&status==='all'&&!states.length&&!types.size&&!min&&!max&&!since&&!until&&!ids.length;
 const parentOf=r=>path.dirname(r.relative)==='.'?'':path.dirname(r.relative);
 const match=r=>{
  if(subset.size&&!subset.has(r.id))return false;
  if(types.size&&!types.has(path.extname(r.relative).slice(1).toLowerCase()))return false;
  if(states.length&&!states.includes(r.status))return false;
  const size=Math.max(r.left?.size||0,r.right?.size||0);
  if(min&&size<Number(min)*1024||max&&size>Number(max)*1024)return false;
  const time=Math.max(r.left?.mtime||0,r.right?.mtime||0);
  if(since&&time<Date.parse(since+'T00:00:00')||until&&time>Date.parse(until+'T23:59:59.999'))return false;
  if(status==='decided')return chosen(r);
  if(status==='pending')return !chosen(r)&&['different','left-only','right-only'].includes(r.status)&&!folder(r);
  if(status==='errors')return ['unverified','blocked','type-conflict'].includes(r.status);
  return status==='all'||status==='changes'&&r.status!=='same'||status===r.status;
 };
 let hidden=0,hiddenWrites=0;
 for(const r of p.rows){
  if(r.relative.startsWith(prefix)&&r.relative!==scope&&(!subtree||r.relative.startsWith(subtree+'/'))&&
    (!q||r.relative.toLowerCase().includes(q))&&match(r)){
   hits.add(r);
   if(deep)for(let d=parentOf(r);d&&d!==scope&&!parents.has(d);d=path.dirname(d)==='.'?'':path.dirname(d))parents.add(d);
  }else if(chosen(r)){hidden++;if(r.decision!=='skip')hiddenWrites++;}
 }
 const rows=[],children=new Map(),compactNames=new Map();
 for(const r of p.rows){
  if(!hits.has(r)&&!(deep&&parents.has(r.relative)&&folder(r)))continue;
  if(!deep){rows.push(r);continue;}
  const parent=parentOf(r);
  if(!children.has(parent))children.set(parent,[]);
  children.get(parent).push(r);
 }
 if(deep){
  const visit=d=>{for(let r of children.get(d)||[]){
   if(a.compact&&folder(r)){
    const chain=[path.basename(r.relative)];
    let next=children.get(r.relative);
    while(next?.length===1&&folder(next[0])&&next[0].status===r.status){
     r=next[0];chain.push(path.basename(r.relative));next=children.get(r.relative);
    }
    if(chain.length>1)compactNames.set(r.id,chain.join('/'));
   }
   rows.push(r);
   if(folder(r)&&(!showAll||open.has('*')||open.has(r.relative)))visit(r.relative);
  }};
  visit(scope);
 }
 return p.projection={key:queryKey,rows,compactNames,hidden,hiddenWrites,deep,auto:!showAll};
}
function sorted(p,f,sort,direction){
 const view=project(p,f);
 if(view.sort===sort&&view.direction===direction)return view;
 const val=r=>sort==='name'?r.relative:sort==='status'?r.status:sort==='action'?r.decision:
  sort==='date'?Math.max(r.left?.mtime||0,r.right?.mtime||0):r[sort]?.size??-1;
 const cmp=(a,b)=>(direction==='asc'?1:-1)*(typeof val(a)==='number'?val(a)-val(b):collator.compare(val(a),val(b)))||a.relative.localeCompare(b.relative);
 const rows=view.rows.slice();
 if(view.deep){
  const map=new Map(rows.map(r=>[r.relative,r]));
  rows.sort((a,b)=>{
   const x=a.relative.split('/'),y=b.relative.split('/');
   let i=0;while(i<x.length&&i<y.length&&x[i]===y[i])i++;
   if(i===x.length||i===y.length)return x.length-y.length;
   const l=map.get(x.slice(0,i+1).join('/'))||a,r=map.get(y.slice(0,i+1).join('/'))||b;
   return Number(folder(r))-Number(folder(l))||cmp(l,r);
  });
 }else rows.sort(cmp);
 return Object.assign(view,{sort,direction,sorted:rows,diffs:rows.filter(change).map(r=>r.id)});
}
function record(p,rows){
 // A merge can contain 8 MiB. Drop both stacks at that boundary instead
 // of retaining a second, unbounded archive of private text.
 if(rows.some(r=>r.review)){p.undo=[];p.redo=[];return;}
 const entries=rows.map(r=>[r.id,r.decision,!!r.explicit]);
 (p.undo??=[]).push(entries);p.redo=[];
 while(p.undo.length>40||p.undo.reduce((n,g)=>n+g.length,0)>80000)p.undo.shift();
}
function revert(p,redo){
 const from=redo?p.redo:p.undo,to=redo?p.undo:p.redo;
 if(!from?.length)throw Error('沒有可復原的決定');
 const entries=from.pop();
 to.push(entries.map(([id,decision,explicit])=>{
  const r=p.byId.get(id),before=[id,r.decision,!!r.explicit];
  Object.assign(r,{decision,explicit});return before;
 }));
 p.revision++;
}
module.exports={totals,key,project,sorted,record,revert,folder};
