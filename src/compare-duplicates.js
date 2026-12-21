'use strict';
const source=require('./file-compare-source');
const {within}=require('./zip-update');

// Only paths already selected by Main are used. Results are a read-only snapshot.
module.exports=async function duplicates(service,exclude=''){
 const [left,right]=service.sources;
 if(service.mode!=='folder'||!left&&!right)throw Error('請選擇至少一個本機資料夾');
 if(left&&right&&(within(left.path,right.path)||within(right.path,left.path)))throw Error('資料夾不得相同或重疊');
 const limits=service.localScanLimits,start=Date.now();
 function check(){
  service.check();
  if(Date.now()-start>limits.scanMs)throw Error('重複檔案掃描逾時');
 }
 async function collect(){
  const files=new Map();let excluded=0;
  for(const item of service.sources.filter(Boolean)){
   const scan=await source.scan(item,service.root,exclude,check,limits,{deferContent:true});
   if(!scan.complete)throw Error('掃描不完整，未列出候選。'+scan.errors[0]);
   excluded+=scan.excluded;
   for(const entry of scan.entries.values())if(entry.kind==='file')files.set(entry.file,entry);
  }
  return {files,excluded};
 }
 const {files,excluded}=await collect(),sizes=new Map(),groups=new Map();
 for(const {size} of files.values())sizes.set(size,(sizes.get(size)||0)+1);
 const pending=[...files.values()].filter(entry=>sizes.get(entry.size)>1);
 for(const [index,entry] of pending.entries()){
  check();
  if(index%50===0)service.progress({phase:'scan',current:index,total:pending.length,name:'重複檔案 SHA-256'});
  const value=await source.verifiedFile(entry.file,service.root,check,limits.file);
  if(value.identity!==entry.identity)throw Error('掃描期間檔案已變更');
  const key=value.size+':'+value.hash;
  if(!groups.has(key))groups.set(key,{size:value.size,hash:value.hash,paths:[]});
  groups.get(key).paths.push(entry.file);
 }
 // Include singletons in the final check: a changed size may create a new group.
 const final=await collect();check();
 if(final.files.size!==files.size||[...files].some(([file,entry])=>final.files.get(file)?.identity!==entry.identity))
  throw Error('掃描期間來源已變更，請重新搜尋');
 return {count:files.size,hashed:pending.length,excluded,groups:[...groups.values()].filter(g=>g.paths.length>1)};
};
