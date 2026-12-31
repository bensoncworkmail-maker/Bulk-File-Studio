'use strict';

const path=require('node:path'),fs=require('node:fs/promises');
const {randomUUID}=require('node:crypto');
const {Worker}=require('node:worker_threads');
const {assertLocalPath}=require('./offline-policy');
const {openFileInput}=require('./open-file-input');
const {readStableBytesAsync}=require('./bounded-file-read');
const {compose,preferredEnding}=require('./text-compare-merge');
const {decode,encode}=require('./text-compare-engine');

const maxMiB=8,maxBytes=maxMiB*1024*1024;
// Local display only. Snapshots, clipboard, ZIP and output keep the original ceiling.
const previewBytes=64*1024*1024;
const slots=['local-1','local-2'];

async function readBytes(filename,limit=maxBytes) {
 const absolute=assertLocalPath(filename);
 const bytes=await readStableBytesAsync(absolute,{maxBytes:limit,label:'比較檔案',dedicatedAbove:maxBytes});
 assertLocalPath(absolute);
 return bytes;
}

const identity=stat=>[stat.dev,stat.ino,stat.birthtimeNs,stat.size,stat.mtimeNs,stat.ctimeNs,stat.mode].join(':');
async function snapshot(entry){
 const filename=assertLocalPath(entry.source.location);
 const stat=await fs.lstat(filename,{bigint:true});
 const bytes=await readBytes(filename);
 if(identity(await fs.lstat(filename,{bigint:true}))!==identity(stat))throw Error('比較檔案已變更，請重新比較。');
 const {encoding,lines}=decode(bytes);
 const lineEnding=lines.find(line=>/[\r\n]$/.test(line))?.match(/(?:\r\n|[\r\n])$/)?.[0];
 return {entry,filename,bytes,encoding,lineEnding,identity:identity(stat),mode:Number(stat.mode&0o777n)};
}
async function verifySnapshot(before){
 let current;
 try{current=await snapshot(before.entry);}
 catch{throw Error('目標檔案在比較後已變更或無法存取，請重新比較。');}
 if(before.identity!==current.identity||!before.bytes.equals(current.bytes))throw Error('目標檔案在比較後已變更，請重新比較。');
}
function outputPath(filename,root){
 const absolute=path.resolve(assertLocalPath(filename));
 if(root){
  const relative=path.relative(root,absolute);
  if(relative===''||relative!=='..'&&!relative.startsWith('..'+path.sep)&&!path.isAbsolute(relative))
   throw Error('請選擇應用程式資料以外的檔案位置。');
 }
 return absolute;
}
async function removeTemp(filename){
 try{assertLocalPath(filename);await fs.rm(filename,{force:true});}catch{/* Retain inaccessible paths. */}
}
async function writeExclusive(filename,bytes){
 const output=await fs.open(filename,'wx',0o600);
 try{
  try{await output.writeFile(bytes);await output.sync();}
  finally{await output.close();}
 }catch(error){await removeTemp(filename);throw error;}
}
async function writeMergedFile(filename,bytes,before,root,recheck){
 const temporary=path.join(path.dirname(filename),'.bfs-text-merge-'+randomUUID()+'.tmp');
 let backup,owned=false;
 try{
  assertLocalPath(temporary);
  await writeExclusive(temporary,bytes);owned=true;
  if(before){
   await fs.chmod(temporary,before.mode);
   await verifySnapshot(before);
   const directory=path.join(root,'text-compare-backups',randomUUID());
   assertLocalPath(directory);await fs.mkdir(directory,{recursive:true});
   backup=path.join(directory,path.basename(filename));
   assertLocalPath(backup);
   try{await writeExclusive(backup,before.bytes);}
   catch(error){backup=undefined;throw error;}
   if(recheck)await recheck();else await verifySnapshot(before);
   assertLocalPath(temporary);assertLocalPath(filename);
   await fs.rename(temporary,filename);
  }else{
   assertLocalPath(temporary);assertLocalPath(filename);
   if(recheck)await recheck();
   try{await fs.link(temporary,filename);}
   catch(error){if(error.code==='EEXIST')throw Error('另存新檔的名稱已存在，請選擇其他名稱。');throw error;}
  }
  return {path:filename,...(backup?{backup}:{})};
 }catch(error){
  if(backup)throw Error((error.message||String(error))+'（原檔備份：'+backup+'）');
  throw error;
 }finally{if(owned)await removeTemp(temporary);}
}

function compareInWorker(sources,transferList=[],ticket) {
 const filename=path.join(__dirname,'text-compare-engine.js').replace(/([\\/])([^\\/]+\.asar)([\\/])/,'$1$2.unpacked$3');
 return new Promise((resolve,reject)=>{
  const worker=new Worker(filename,{workerData:sources,transferList});
  const timer=setTimeout(()=>{
   reject(Error('文字比較逾時，請縮小比較範圍。'));
   void worker.terminate();
  },6000);
  if(ticket)ticket.cancel=()=>{
   clearTimeout(timer);
   reject(Error('已取消文字比較。'));
   void worker.terminate();
  };
  worker.once('message',({result,error})=>{
   clearTimeout(timer);
   if(error)reject(Error(error));else resolve(result);
  });
  worker.once('error',error=>{clearTimeout(timer);reject(error);});
  worker.once('exit',()=>{clearTimeout(timer);reject(Error('文字比較背景程序已結束。'));});
 });
}

function register({handle,dialog,clipboard,parent,root,fileOperation=task=>task()}) {
 const local=new Map(),listedFolders=new Map();
 let zipped=new Map(),busy=false,review=null;
 const slotValid=slot=>slots.includes(slot);
 async function remember(ids,paths) {
  if(busy)throw Error('文字比較仍在執行。');
  if(!Array.isArray(ids)||!Array.isArray(paths)||ids.length!==paths.length||!ids.length||
    ids.length>slots.length||new Set(ids).size!==ids.length||!ids.every(slotValid))throw Error('請選擇一或兩份本機文字檔。');
  const inputs=await Promise.all(paths.map(async(file,index)=>{
   const filename=path.resolve(assertLocalPath(file));
   const stat=await fs.lstat(filename);
   if(!stat.isFile())throw Error('請選擇一般文字檔案：'+path.basename(filename));
   if(stat.size>previewBytes)throw Error('比較檔案超過 '+previewBytes/1024**2+' MiB：'+path.basename(filename));
   const source={id:ids[index],name:path.basename(filename),location:filename};
   return {source,read:()=>readBytes(filename,previewBytes)};
  }));
  for(const entry of inputs)local.set(entry.source.id,entry);
  review=null;
  return inputs.map(entry=>entry.source);
 }

 async function pick(slot,location,usePath=false,side='left',keepId) {
  if(!slotValid(slot))throw Error('無法識別比較欄位。');
  if(typeof location!=='string')throw Error('檔案路徑無效。');
  const entry=location.trim().replace(/^"(.*)"$/,'$1');
  let defaultPath;
  if(entry){
   try{
    defaultPath=path.resolve(assertLocalPath(entry));
    const stat=await fs.lstat(defaultPath);
    if(!stat.isFile()&&!stat.isDirectory())throw Error('請輸入檔案或資料夾的完整路徑。');
    if(usePath){
     if(stat.isFile())return (await remember([slot],[defaultPath]))[0];
     return listFolder(defaultPath,side,keepId);
    }
   }catch(error){
    if(error.code!=='ENOENT'&&error.code!=='ENOTDIR')throw error;
    if(usePath)throw Error('找不到指定的檔案或資料夾。');
    defaultPath=await chooserDirectory(defaultPath);
   }
  }else if(usePath)throw Error('請輸入檔案或資料夾的完整路徑。');
  const picked=await openFileInput(dialog,parent(),{title:'選擇文字比較檔案',properties:['openFile'],defaultPath});
  return picked?(await remember([slot],[picked]))[0]:null;
 }
 async function listFolder(location,side,keepId){
  if(side!=='left'&&side!=='right')throw Error('無法識別比較欄位。');
  const directory=path.resolve(assertLocalPath(location));
  const identity=await fs.lstat(directory,{bigint:true});
  if(!identity.isDirectory())throw Error('請選擇一般本機資料夾。');
  const names=[],limit=2000;
  let scanned=0,truncated=false;
  for await(const entry of await fs.opendir(directory)){
   if(++scanned>limit){truncated=true;break;}
   if(entry.isFile())names.push(entry.name);
  }
  names.sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
  const id=randomUUID();
  const replacing=keepId&&listedFolders.get(side)?.id===keepId?(side==='left'?'right':'left'):side;
  listedFolders.set(replacing,{id,directory,identity,names:new Set(names)});
  return {id,directory,names,truncated};
 }
 async function chooserDirectory(location){
  if(!location)return undefined;
  try{
   const verified=assertLocalPath(location);
   try{
    const stat=await fs.lstat(verified);
    if(stat.isDirectory())return verified;
    if(!stat.isFile())return undefined;
   }catch(error){
    if(error.code!=='ENOENT'&&error.code!=='ENOTDIR')return undefined;
   }
   const parent=assertLocalPath(path.dirname(verified));
   if((await fs.lstat(parent)).isDirectory())return parent;
  }catch{/* A remembered location may no longer be accessible. */}
  return undefined;
 }
 handle('text-compare-folder',async(_,side='left',keepId,lastFolder)=>{
  if(side!=='left'&&side!=='right')throw Error('無法識別比較欄位。');
  const defaultPath=await chooserDirectory(lastFolder);
  const chosen=await dialog.showOpenDialog(parent(),{title:'選擇'+(side==='left'?'左側':'右側')+'來源資料夾',properties:['openDirectory'],defaultPath});
  if(chosen.canceled||!chosen.filePaths?.[0])return null;
  return listFolder(chosen.filePaths[0],side,keepId);
 });
 handle('text-compare-restore-sources',async(_,sources)=>{
  if(!Array.isArray(sources)||sources.length!==2||sources.some(source=>source!==null&&
   (!source||typeof source!=='object'||['file','folder'].some(key=>source[key]!==null&&(typeof source[key]!=='string'||source[key].length>4096)))))
   throw Error('記住的來源格式無效。');
  return Promise.all(sources.map(async(source,index)=>{
   const restored={file:null,folder:null,unavailable:false};
   if(!source)return restored;
   if(source.folder){
    try{restored.folder=await listFolder(source.folder,index?'right':'left');}
    catch{restored.unavailable=true;}
   }
   if(source.file){
    try{[restored.file]=await remember([slots[index]],[source.file]);}
    catch{restored.unavailable=true;}
   }
   return restored;
  }));
 });
 handle('text-compare-folder-file',async(_,id,name,slot)=>{
  const list=[...listedFolders.values()].find(folder=>folder.id===id);
  if(!list||!list.names.has(name)||!slotValid(slot))throw Error('資料夾清單已失效，請重新選擇。');
  const current=await fs.lstat(list.directory,{bigint:true});
  if(!current.isDirectory()||current.ino!==list.identity.ino||current.dev!==list.identity.dev)
   throw Error('資料夾已變更，請重新選擇。');
  return (await remember([slot],[path.join(list.directory,name)]))[0];
 });
 handle('text-compare-pick',(_,slot,location='')=>pick(slot,location));
 handle('text-compare-path',(_,slot,location,side,keepId)=>pick(slot,location,true,side,keepId));
 handle('text-compare-drop',(_,ids,paths)=>remember(ids,paths));
 function checkedText(text) {
  if(Buffer.byteLength(text,'utf8')>maxBytes)throw Error('每側貼上的文字最多 '+maxMiB+' MiB（UTF-8）。');
  return text;
 }
 handle('text-compare-read-clipboard',async()=>checkedText(await clipboard.readText()));
 let pending=null;
 handle('text-compare-cancel',event=>{
  if(!pending||pending.sender!==event?.sender)return false;
  pending.aborted=true;
  pending.cancel?.();
  return true;
 });
 handle('text-compare-run',async(event,sources,ignoreEol=false,modes,compact=false,options=null,inspect=false)=>{
  if(modes!==undefined&&(!Array.isArray(modes)||modes.length!==2||![0,1].every(i=>['auto','big5'].includes(modes[i]))))throw Error('文字編碼選項無效。');
  if(typeof ignoreEol!=='boolean')throw Error('換行比較選項無效。');
  if(!Array.isArray(sources)||sources.length!==2)throw Error('請指定左右兩側的比較內容。');
  if(busy)throw Error('文字比較仍在執行。');
  const input=sources.map(source=>{
   if(typeof source==='string')return local.get(source)||zipped.get(source);
   if(typeof source?.text!=='string')throw Error('比較來源無效。');
   const text=checkedText(source.text);
   return {source:{name:'貼上文字'},read:()=>text};
  });
  if(input.some(item=>!item))throw Error('比較來源已失效，請重新選取。');
  if(inspect===true){
   if(!sources.every(s=>typeof s?.text==='string')||modes!==undefined||options||ignoreEol)throw Error('核對只接受兩份文字。');
  }else review=null;
  pending={sender:event?.sender};
  busy=true;
  try{
   const content=await Promise.all(input.map(async item=>{
    try{return await item.read();}
    catch(error){throw Error(item.source.name+'：'+(error.code==='ENOENT'?'找不到原本選取的檔案。':error.message));}
   }));
   const limits=input.map(item=>local.get(item.source.id)===item||item.localPreview?200000:50000);
   // Determine eligibility before transfer detaches the input. Keep snapshots,
   // pasted text and external pair callbacks intact for later verification.
   const large=content.some(value=>typeof value!=='string'&&value.byteLength>maxBytes);
   const transferList=[];
   if(large)input.forEach((item,i)=>{
    if(local.get(item.source.id)===item&&content[i].byteLength>maxBytes)transferList.push(content[i].buffer);
   });
   if(pending.aborted)throw Error('已取消文字比較。');
   const result=await compareInWorker([...content,ignoreEol,modes,compact===true&&Boolean(modes),limits,options],transferList,pending);
   if(large){
    result.readOnly=true;
    result.largeText=true;
   }
   input.forEach((item,index)=>{
    if(local.get(item.source.id)===item)item.observed=result.readOnly?null:content[index];
   });
   return result;
  }finally{pending=null;busy=false;}
 });

 handle('text-compare-review-start',async(_,sources,threeWay=false)=>{
  if(busy)throw Error('文字比較仍在執行。');
  if(!Array.isArray(sources)||sources.length!==2)throw Error('請指定左右兩側的比較內容。');
  busy=true;review=null;
  try{
   let base;
   if(threeWay!==false){
    if(threeWay!==true||!root||!sources.every(id=>local.has(id)))throw Error('三方合併需要兩個本機原始檔案。');
    const location=await openFileInput(dialog,parent(),{title:'選擇共同基準檔（唯讀）',properties:['openFile']});
    if(!location)return {canceled:true};
    base=await snapshot({source:{location:outputPath(location,root)}});
   }
   const inputs=await Promise.all(sources.map(async source=>{
    const pasted=typeof source?.text==='string';
    const id=typeof source==='string'?source:pasted?source.targetId:undefined;
    const entry=id===undefined?null:local.get(id);
    if(id!==undefined&&!entry||!pasted&&!entry)throw Error('比較來源已失效，請重新選取本機檔案。');
    const before=entry?await snapshot(entry):null;
    if(pasted&&before&&(!entry.observed||!before.bytes.equals(entry.observed)))
     throw Error('暫存編輯的原始檔案已變更或尚未核對。請重新讀取原檔，或將暫存內容作為貼上文字比較。');
    return {content:pasted?checkedText(source.text):before.bytes,before};
   }));
   if(base){
    const originals=[base,...inputs.map(item=>item.before)];
    const keys=new Set();
    for(const item of originals){
     const stat=await fs.lstat(outputPath(item.filename,root),{bigint:true});
     const key=stat.dev+':'+stat.ino;
     if(stat.nlink!==1n||!stat.isFile()||identity(stat)!==item.identity||keys.has(key))
      throw Error('請選擇三個不同且未變更的本機檔案，不支援連結。');
     keys.add(key);
    }
   }
   const contents=inputs.map(input=>input.content);
   const result=await compareInWorker(base?{threeWay:[base.bytes,...contents]}:[...contents,false]);
   const token=randomUUID();
   review={token,result,inputs,base};
   const destinations=inputs.map(({before})=>{
    if(!before||!root)return null;
    try{return outputPath(before.filename,root);}catch{return null;}
   });
   return {token,result,destinations,...(base?{basePath:base.filename}:{})};
  }finally{busy=false;}
 });
 handle('text-compare-review-end',(_,token)=>{
  if(!busy&&review?.token===token)review=null;
 });
 handle('text-compare-review-output',async(_,token,action,request)=>{
  if(busy)throw Error('文字比較仍在執行。');
  if(!review||review.token!==token)throw Error('合併審查已失效，請重新比較。');
  if(!['copy','save-as','left','right'].includes(action)||!request||typeof request!=='object')throw Error('合併輸出選項無效。');
  const session=review,{result,inputs,base}=session;
  const recheck=base?async()=>{
   await verifySnapshot(base);
   for(const item of action==='left'?[inputs[1],inputs[0]]:inputs)await verifySnapshot(item.before);
   verifySession();
  }:null;
  const verifySession=()=>{
   if(review!==session||inputs.some(({before})=>before&&local.get(before.entry.source.id)!==before.entry))
    throw Error('比較來源已變更，請重新比較。');
  };
  busy=true;
  try{
   verifySession();
   const {choices,whole,customText}=request;
   const draft=compose(result,choices,whole,true,true);
   const index=action==='left'?0:action==='right'?1:-1;
   const before=index>=0?inputs[index].before:null;
   if(index>=0&&(!before||!root))throw Error('此側沒有可儲存的本機來源檔案。');
   const manual=customText!==undefined,separator=before?.lineEnding||preferredEnding(result,true);
   if(manual&&(typeof customText!=='string'||customText.length>maxBytes||!customText.isWellFormed()))
    throw Error('自訂合併文字無效或超過大小上限。');
   const merged=manual?customText:draft.text;
   const text=manual||base?merged.replace(/\r\n?|\n/g,separator):merged;
   if(!text.isWellFormed())throw Error('合併結果含無效 Unicode 字元。');
   const bytes=before?encode(text,before.bytes,before.encoding):Buffer.from(text,'utf8');
   if(bytes.length>maxBytes)throw Error('合併結果超過 8 MiB 上限。');
   decode(bytes);
   if(recheck)await recheck();
   if(action==='copy'){await clipboard.writeText(text);return {copied:true};}
   return await fileOperation(async()=>{
    if(before){
     const filename=outputPath(before.filename,root);
     await verifySnapshot(before);
     if(bytes.equals(before.bytes))return {path:filename,unchanged:true};
     const confirmed=await dialog.showMessageBox(parent(),{type:'warning',title:'儲存合併結果',
      message:'將合併結果儲存至'+(index?'右側':'左側')+'原始檔案？',
      detail:filename+(typeof inputs[index].content==='string'?'\n此側比較使用暫存編輯文字。':'')+'\n儲存前會在應用程式資料中的 text-compare-backups 保留原檔備份。',
      buttons:['取消','儲存並備份'],defaultId:0,cancelId:0,noLink:true});
     if(confirmed.response!==1)return {canceled:true};
     verifySession();if(recheck)await recheck();else await verifySnapshot(before);
     const saved=await writeMergedFile(filename,bytes,before,root,recheck);
     review=null;
     return saved;
    }
    const selected=inputs.find(item=>item.before)?.before?.filename;
    const parsed=selected?path.parse(selected):null;
    const chosen=await dialog.showSaveDialog(parent(),{title:'另存合併文字為新檔',buttonLabel:'另存新檔',
     defaultPath:parsed?path.join(parsed.dir,parsed.name+'-merged'+parsed.ext):'merged.txt'});
    if(chosen.canceled||!chosen.filePath)return {canceled:true};
    verifySession();
    const filename=outputPath(chosen.filePath,root);
    return writeMergedFile(filename,bytes,null,root,recheck);
   });
  }finally{busy=false;}
 });

 function issueComparisonPair(entries,localPreview=false){
   if(!Array.isArray(entries)||entries.length!==2||entries.some(x=>typeof x.read!=='function'))throw Error('無效比較來源');
   review=null;
   const items=entries.map(({read,...metadata})=>({source:{...metadata,id:randomUUID()},read,localPreview}));
   zipped=new Map(items.map(item=>[item.source.id,item]));
   return items.map(item=>item.source);
 }
 return {issueComparisonPair,issueZipPair:entries=>issueComparisonPair(entries)};
}

module.exports={maxBytes,previewBytes,readBytes,compareInWorker,register};
