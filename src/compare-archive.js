'use strict';
const fs=require('./physical-fs').promises,path=require('node:path');
const {LIMITS,entryPath,zipNameKey,fingerprint,within}=require('./zip-update');
const source=require('./file-compare-source');
const {compile:rules}=require('./compare-exclusions');

async function inspect(file,mode,root){
 if(mode!=='archive')return source.inspect(file,mode,root);
 const stat=await fs.lstat(source.safePath(file,root));
 if(stat.isDirectory())return source.inspect(file,'folder',root);
 if(!/\.zip$/i.test(file))throw Error('請選擇 ZIP 或資料夾');
 const item=await source.inspect(file,'file',root);
 return {...item,kind:'archive'};
}

// Members stay in the ZIP service's private UUID staging directory. Only logical names
// enter the comparison tree; no archive name is used as a local extraction path.
async function scan(service,item,options,budget,exclude,check,deferContent=false){
 if(item.kind!=='archive')return source.scan(item,service.root,exclude,check,service.mode==='archive'?service.limits:service.localScanLimits,{deferContent,progress:service.progress,concurrency:service.mode==='folder'?service.concurrency:1});
 const {password='',prefix=''}=options||{};
 if(typeof password!=='string'||password.length>1024||typeof prefix!=='string')throw Error('ZIP 選項無效');
 const base=prefix?entryPath(prefix)+'/':'';
 const limits={...LIMITS,total:budget.bytes,entries:budget.count};
 const staged=await service.update.stageArchive(item.path,password,undefined,{limits,check});
 service.stages.add(staged.dir);
 await service.verifyRoot(item);
 const folders=new Set(staged.directories);
 const entries=new Map(),patterns=rules(exclude);
 let excluded=0;
 for(const name of [...staged.directories,...staged.files.map(f=>f.name)]){
  for(let parent=path.posix.dirname(name);parent!=='.';parent=path.posix.dirname(parent)){
   if(folders.has(parent))break;
   folders.add(parent);
   if(folders.size>LIMITS.entries)throw Error('ZIP 目錄超過上限');
  }
 }
 if(base&&!folders.has(base.slice(0,-1)))throw Error('ZIP 內找不到指定根目錄：'+base);
 budget.count-=folders.size+staged.files.length;
 if(budget.count<0)throw Error('雙側 ZIP 項目超過上限');
 function add(name,file){
  check();
  if(!name.startsWith(base))return;
  const relative=name.slice(base.length);if(!relative)return;
  if(patterns.length){
   let part=relative;
   while(part!=='.'){
    if(patterns.some(p=>p.matches(part,!file||part!==relative))){excluded++;return;}
    part=path.posix.dirname(part);
   }
  }
  const key=zipNameKey(relative);
  if(entries.has(key))throw Error('ZIP 路徑衝突');
  const row={kind:'folder',relative,size:0,archive:item,member:name};
  if(file)Object.assign(row,{kind:'file',file:file.stage,size:file.size,hash:file.hash});
  entries.set(key,row);
 }
 for(const name of folders)add(name);
 for(const file of staged.files){budget.bytes-=file.size;add(file.name,file);}
 return {entries,complete:true,errors:[],excluded};
}
async function verify(service,entry){
 if(!entry.archive)return source.verifyFile(entry,service.root,()=>service.check(),service.writeLimit);
 await service.verifyRoot(entry.archive);
 if(!service.stages.has(path.dirname(entry.file))||!within(service.update.work,entry.file))throw Error('ZIP 暫存已過期');
 const stat=await fs.lstat(entry.file);
 if(!stat.isFile()||stat.nlink!==1||!source.same(await fingerprint(entry.file,()=>service.check()),entry))throw Error('ZIP 暫存已變更');
}
function mappings(mode,values){
 if(mode!=='archive'||values===undefined)return {};
 if(!Array.isArray(values)||values.length!==2)throw Error('根目錄設定無效');
 const prefixes=values.map(value=>value===''?'':entryPath(value));
 return prefixes.some(Boolean)?{prefixes}:{};
}
module.exports={inspect,scan,verify,mappings};
