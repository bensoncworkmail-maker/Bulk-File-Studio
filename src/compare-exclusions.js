'use strict';
const fs=require('./physical-fs').promises;
const path=require('node:path').posix;
const {rules}=require('./zip-create');
const {LIMITS,zipNameKey}=require('./zip-update');
const fold=s=>process.platform==='win32'?s.toLowerCase():s;

// Match one segment with bounded backtracking. Across segments only ** spans
// directories. The same matcher is used for the local tree, ZIP and preview.
function glob(value,pattern){
 let i=0,j=0,star=-1,retry=0;
 while(i<value.length){
  if(pattern[j]==='*'){star=j++;retry=i;}
  else if(pattern[j]==='?'||value[i]===pattern[j]){i++;j++;}
  else if(star>=0){i=++retry;j=star+1;}
  else return false;
 }
 while(pattern[j]==='*')j++;
 return j===pattern.length;
}
function compile(text){
 return rules(text).map(({line})=>{
  const parts=fold(line.replaceAll('\\','/').replace(/^\.\//,'').replace(/\/$/,'')).split('/');
  function matches(name,folder=false){
   const names=fold(name).split('/');
   let i=0,j=0,star=-1,retry=0;
   while(i<names.length){
    if(parts[j]==='**'){
     if(j===parts.length-1)return true;
     star=j++;retry=i;
    }else if(j<parts.length&&glob(names[i],parts[j])){i++;j++;}
    else if(star>=0){i=++retry;j=star+1;}
    else return false;
   }
   return j===parts.length||folder&&parts.slice(j).every(s=>s==='**');
  }
  return {line,matches};
 });
}

// Preview never mutates the current comparison, output plan, journal or history.
// A ZIP still goes through full validation and a separate, disposable stage.
async function preview(service,{exclude,archives}={}){
 const patterns=compile(exclude);
 if(!patterns.length||service.mode==='file'||service.sources.some(x=>!x))throw Error('請先選擇兩個來源並輸入排除規則。');
 const source=require('./file-compare-source'),archive=require('./compare-archive');
 const budget={bytes:LIMITS.total,count:LIMITS.entries},stages=new Set();
 const start=Date.now(),check=()=>{service.check();if(Date.now()-start>service.limits.scanMs)throw Error('預覽逾時，請縮小範圍。');};
 const stats=patterns.map(x=>({line:x.line,count:0,sample:''})),rows=new Map(),folders=new Set(),files=new Set();
 let left=0,right=0,incomplete=false;
 try{
  for(const [side,item] of service.sources.entries()){
   const scan=item.kind==='archive'
    ?await archive.scan({update:service.update,stages,verifyRoot:s=>service.verifyRoot(s)},item,archives?.[side],budget,'',check)
    :await source.scan(item,service.root,'',check,service.limits,{metadataOnly:true});
   incomplete||=!scan.complete;
   const parents=new Map();
   let index=0;
   for(const entry of scan.entries.values()){
    if(++index%128===0)await new Promise(resolve=>setImmediate(resolve));
    check();
    if(entry.kind==='blocked')continue;
    const name=entry.relative,dir=entry.kind==='folder',key=zipNameKey(name);
    const parent=path.dirname(name),inherited=parents.get(parent)||[];
    let matched=patterns.map((p,i)=>inherited.includes(i)||p.matches(name,dir)?i:-1).filter(i=>i>=0);
    if(parent!=='.'&&!parents.has(parent)){
     for(let up=parent;up!=='.';up=path.dirname(up)){
      check();patterns.forEach((p,i)=>{if(!matched.includes(i)&&p.matches(up,true))matched.push(i);});
     }
    }
    if(dir)parents.set(name,matched);
    if(!dir)files.add(key);
    if(!matched.length)continue;
    if(dir){folders.add(key);continue;}
    const row=rows.get(key)||{name,matched:new Set()};
    for(const i of matched)if(!row.matched.has(i)){
     row.matched.add(i);stats[i].count++;stats[i].sample||=name;
    }
    if(side){row.right=entry.size;right+=entry.size;}else{row.left=entry.size;left+=entry.size;}
    rows.set(key,row);
   }
  }
  return {stats,files:files.size,hits:rows.size,folders:folders.size,left,right,incomplete,
   rows:[...rows.values()].slice(0,500).map(r=>({...r,matched:[...r.matched]}))};
 }finally{
  for(const directory of stages)await fs.rm(directory,{recursive:true,force:true}).catch(()=>service.stages.add(directory));
 }
}
module.exports={compile,preview};
