'use strict';
const fs=require('./physical-fs'),fsp=fs.promises,path=require('node:path');
const {assertLocalPath}=require('./offline-policy');
const {entryPath,fingerprint,within,zipNameKey}=require('./zip-update');
const {compile:rules}=require('./compare-exclusions');
const LIMITS=Object.freeze({entries:20000,file:512*1024*1024,total:4*1024*1024*1024,scanMs:120000});
// The 1 GiB limit applies to local scans and local updates only.
const LOCAL_SCAN_LIMITS=Object.freeze({...LIMITS,file:1024**3});
const identity=stat=>[stat.dev,stat.ino,stat.birthtimeNs,stat.size,stat.mtimeNs,stat.ctimeNs,stat.mode,stat.nlink].join(':');
const directoryIdentity=stat=>[stat.dev,stat.ino,stat.birthtimeNs].join(':');
const same=(a,b)=>a===null?b===null:b!==null&&a.size===b.size&&a.hash===b.hash;
function safePath(value,root){
 if(typeof value!=='string'||value.length>4096)throw Error('請輸入本機完整路徑');
 const file=path.resolve(assertLocalPath(value));
 if(within(root,file))throw Error('不接受應用程式資料內的位置');
 return file;
}
async function inspect(value,kind,root){
 const file=safePath(value,root),stat=await fsp.lstat(file,{bigint:true});
 if(kind==='folder'?!stat.isDirectory():!stat.isFile())throw Error(kind==='folder'?'請選擇本機資料夾':'請選擇本機一般檔案');
 if(kind==='file'&&stat.nlink>1n)throw Error('不接受硬連結檔案');
 return {kind,path:file,identity:kind==='folder'?directoryIdentity(stat):identity(stat)};
}
async function verifiedFile(file,root,check=()=>{},max=LIMITS.file){
 file=safePath(file,root);
 const before=await fsp.lstat(file,{bigint:true});
 if(!before.isFile()||before.nlink>1n)throw Error('非一般檔案或硬連結');
 const value=await fingerprint(file,check,max);
 const after=await fsp.lstat(file,{bigint:true});
 if(!value||identity(before)!==identity(after))throw Error('檔案在讀取期間變更');
 return {...value,identity:identity(after),file};
}
// Only the read-only scan has an enumeration snapshot. Never carry it
// over to preview, apply or restore. Check the full path on both sides of I/O.
const hashContents=require('./file-content-hash');
async function scanFile(file,root,snapshot,check,max){
 if(snapshot.nlink>1n)throw Error('不接受硬連結檔案');
 const expected=identity(snapshot);
 const before=await fsp.lstat(file,{bigint:true});
 if(!before.isFile()||identity(before)!==expected)throw Error('掃描期間檔案已變更');
 check();
 const resolved=safePath(file,root);
 const value=await hashContents(resolved,check,max);
 const after=await fsp.lstat(resolved,{bigint:true});
 safePath(resolved,root);
 if(!after.isFile()||identity(after)!==expected||value.size!==Number(after.size))throw Error('檔案在讀取期間變更');
 return {...value,identity:expected,file:resolved,mtime:Number(after.mtimeMs)+Number(after.mtimeNs%1000000n)/1e6,mode:Number(after.mode)};
}
async function verifyDestination(root,destination,protectedRoot,check=()=>{},cache){
 const relative=path.relative(root,destination);if(!relative||!within(root,destination))throw Error('輸出超出指定位置');
 let current=root;for(const part of relative.split(path.sep)){
  check();safePath(current,protectedRoot);let listing=cache?.get(current);
  if(!listing){
   try{
    const stat=await fsp.lstat(current);if(!stat.isDirectory())throw Error('輸出路徑與檔名衝突：'+part);
    // Windows sets the directory read-only attribute for Explorer customization.
    // Check access without writing a probe file. Apply still revalidates each file.
    if(process.platform!=='win32'&&(stat.mode&0o222)===0)throw Error('輸出資料夾不可寫入（唯讀）');
    await fsp.access(current,fs.constants.W_OK);
    listing=new Map();let count=0;for await(const entry of await fsp.opendir(current)){
     check();if(++count>LIMITS.entries)throw Error('輸出資料夾項目超過安全驗證上限');const key=zipNameKey(entry.name),names=listing.get(key)||[];names.push(entry.name);listing.set(key,names);
    }
    if(cache&&cache.size<32)cache.set(current,listing);
   }catch(error){if(error.code==='ENOENT')break;throw error;}
  }
  const matches=listing.get(zipNameKey(part))||[];if(matches.length>1||matches.length&&matches[0]!==part)throw Error('輸出位置存在大小寫或正規表示衝突：'+part);
  current=path.join(current,part);
 }
 return safePath(destination,protectedRoot);
}
async function verifyFile(entry,root,check,max){
 const actual=await verifiedFile(entry.file,root,check,max);
 if(actual.identity!==entry.identity||!same(actual,entry))throw Error('來源或目標在比較後變更，請重新比較：'+path.basename(entry.file));
 return actual;
}
async function scan(source,root,exclude,check=()=>{},limits=LIMITS,{metadataOnly=false,deferContent=false,concurrency=1,progress}={}){
 const entries=new Map(),errors=[],started=Date.now(),patterns=rules(exclude),directories=[];
 let count=0,total=0,failureCount=0,excluded=0,complete=true,readBytes=0,lastProgress=0;
 const stop=()=>{check();if(Date.now()-started>limits.scanMs)throw Error('掃描逾時');};
 const failure=(relative,error)=>{complete=false;failureCount++;if(errors.length<100)errors.push(relative+'：'+(error.message||error));};
 const width=!metadataOnly&&[2,4,8].includes(concurrency)?concurrency:1;
 const prepare=async(file,relative,stat)=>{
  let row={relative,kind:stat.isDirectory()?'folder':'file'};
  try{
   if(entryPath(relative)!==relative)throw Error('不安全或不相容的相對路徑');
   if(metadataOnly||deferContent||!stat.isFile()||source.kind!=='folder')safePath(file,root);
   if(!stat.isFile()&&!stat.isDirectory())throw Error('連結或特殊項目');
   if(stat.isFile()){
    if(metadataOnly){row={...row,size:Number(stat.size),mtime:Number(stat.mtimeMs)};}else{
     if(stat.size>BigInt(limits.file))throw Error('檔案超過比較大小限制（'+limits.file/1024**2+' MiB）');
     const amount=Number(stat.size);total+=amount;if(total>limits.total)throw Error('掃描總大小超過上限');
     if(deferContent){
      if(stat.nlink>1n)throw Error('不接受硬連結檔案');
      return {...row,file,identity:identity(stat),size:amount,mtime:Number(stat.mtimeNs)/1e6,mtimeNs:stat.mtimeNs};
     }
     const verified=source.kind==='folder'?await scanFile(file,root,stat,stop,amount):await verifiedFile(file,root,stop,limits.file);
     total+=verified.size-amount;if(total>limits.total)throw Error('掃描總大小超過上限');
     row={...row,...verified};
    }
   }else row={...row,file,identity:directoryIdentity(stat),size:0};
  }catch(error){if(error.code==='CANCELED')throw error;row={relative,kind:'blocked',error:error.message};}
  return row;
 };
 function commit(row){
  const {relative}=row,key=zipNameKey(relative);
  if(row.kind==='blocked')failure(relative,Error(row.error));
  if(entries.has(key)){const previous=entries.get(key);row={relative:previous.relative,kind:'blocked',error:'同一側有重複或大小寫衝突：'+relative};failure(relative,Error(row.error));}
  entries.set(key,row);
  if(row.kind==='file'&&!metadataOnly&&!deferContent)readBytes+=row.size;
  if(progress&&Date.now()-lastProgress>=120){
   lastProgress=Date.now();progress({phase:'scan',current:entries.size,total:limits.entries,bytes:readBytes,name:relative});
  }
  return row;
 };
 const add=async(...args)=>commit(await prepare(...args));
 async function walk(directory,relative=''){
  stop();const directoryBefore=await fsp.lstat(directory,{bigint:true});
  if(!directoryBefore.isDirectory())throw Error('資料夾已變更');
  directories.push({file:directory,identity:directoryIdentity(directoryBefore),mtime:directoryBefore.mtimeNs.toString()});
  // Bound in-flight reads. Reserve byte budgets in enumeration order before
  // the first await in prepare, then publish in that same order after draining.
  const batch=[];
  async function flush(){
   if(!batch.length)return;
   stop();
   const results=await Promise.allSettled(batch.splice(0).map(args=>prepare(...args)));
   for(const result of results){
    if(result.status==='rejected')throw result.reason;
    commit(result.value);
   }
  }
  for await(const item of await fsp.opendir(directory)){
   stop();if(++count>limits.entries)throw Error('掃描項目超過 '+limits.entries+' 個');
   const name=relative?relative+'/'+item.name:item.name;
   if(patterns.some(rule=>rule.matches(name,item.isDirectory()))){excluded++;continue;}
   const file=path.join(directory,item.name);
   try{
    const stat=await fsp.lstat(file,{bigint:true});
    if(width>1&&stat.isFile()&&stat.size<=1048576n){
     batch.push([file,name,stat]);
     if(batch.length===width)await flush();
     continue;
    }
    if(batch.length)await flush();
    const row=await add(file,name,stat);if(row.kind==='folder')await walk(file,name);
   }
   catch(error){if(error.code==='CANCELED'||count>limits.entries||Date.now()-started>limits.scanMs)throw error;if(batch.length)await flush();failure(name,error);entries.set(zipNameKey(name),{relative:name,kind:'blocked',error:error.message});}
  }
  if(batch.length)await flush();
 }
 try{
  const actual=await inspect(source.path,source.kind,root);if(actual.identity!==source.identity)throw Error('來源已變更，請重新選擇');
  if(source.kind==='file')await add(source.path,path.basename(source.path),await fsp.lstat(source.path,{bigint:true}));
  else await walk(source.path);
  // A changed directory makes the absence/presence claims unreliable.
  for(const dir of directories){stop();const stat=await fsp.lstat(dir.file,{bigint:true});if(!stat.isDirectory()||directoryIdentity(stat)!==dir.identity||stat.mtimeNs.toString()!==dir.mtime)throw Error('掃描期間資料夾內容已變更');}
 }catch(error){if(error.code==='CANCELED')throw error;failure(source.path,error);}
 return {entries,complete,errors,failureCount,excluded,count,total};
}
module.exports={LIMITS,LOCAL_SCAN_LIMITS,identity,directoryIdentity,same,safePath,inspect,verifiedFile,verifyFile,verifyDestination,scan};
