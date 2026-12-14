'use strict';

const path=require('node:path'),fs=require('node:fs/promises');
const {randomUUID}=require('node:crypto');
const {Worker}=require('node:worker_threads');
const {assertLocalPath}=require('./offline-policy');
const {openFileInput}=require('./open-file-input');
const {readStableBytesAsync}=require('./bounded-file-read');

const maxMiB=8,maxBytes=maxMiB*1024*1024;
const slots=['local-1','local-2'];

async function readBytes(filename) {
 const absolute=assertLocalPath(filename);
 const bytes=await readStableBytesAsync(absolute,{maxBytes,label:'比較檔案'});
 assertLocalPath(absolute);
 return bytes;
}

function compareInWorker(sources) {
 const filename=path.join(__dirname,'text-compare-engine.js').replace(/([\\/])([^\\/]+\.asar)([\\/])/,'$1$2.unpacked$3');
 return new Promise((resolve,reject)=>{
  const worker=new Worker(filename,{workerData:sources});
  const timer=setTimeout(()=>{
   reject(Error('文字比較逾時，請縮小比較範圍。'));
   void worker.terminate();
  },6000);
  worker.once('message',({result,error})=>{
   clearTimeout(timer);
   if(error)reject(Error(error));else resolve(result);
  });
  worker.once('error',error=>{clearTimeout(timer);reject(error);});
  worker.once('exit',()=>{clearTimeout(timer);reject(Error('文字比較背景程序已結束。'));});
 });
}

function register({handle,dialog,clipboard,parent}) {
 const local=new Map(),listedFolders=new Map();
 let zipped=new Map(),busy=false;
 const slotValid=slot=>slots.includes(slot);
 async function remember(ids,paths) {
  if(!Array.isArray(ids)||!Array.isArray(paths)||ids.length!==paths.length||!ids.length||
    ids.length>slots.length||new Set(ids).size!==ids.length||!ids.every(slotValid))throw Error('請選擇一或兩份本機文字檔。');
  const inputs=await Promise.all(paths.map(async(file,index)=>{
   const filename=path.resolve(assertLocalPath(file));
   const stat=await fs.lstat(filename);
   if(!stat.isFile())throw Error('請選擇一般文字檔案：'+path.basename(filename));
   if(stat.size>maxBytes)throw Error('比較檔案超過 '+maxMiB+' MiB：'+path.basename(filename));
   const source={id:ids[index],name:path.basename(filename),location:filename};
   return {source,read:()=>readBytes(filename)};
  }));
  for(const entry of inputs)local.set(entry.source.id,entry);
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
 handle('text-compare-read-clipboard',()=>checkedText(clipboard.readText()));
 handle('text-compare-run',async(_,sources,ignoreEol=false)=>{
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
  busy=true;
  try{
   const content=await Promise.all(input.map(async item=>{
    try{return await item.read();}
    catch(error){throw Error(item.source.name+'：'+(error.code==='ENOENT'?'找不到原本選取的檔案。':error.message));}
   }));
   return await compareInWorker([...content,ignoreEol]);
  }finally{busy=false;}
 });

 return {
  issueZipPair(entries){
   const items=entries.map(({read,...metadata})=>({source:{...metadata,id:randomUUID()},read}));
   zipped=new Map(items.map(item=>[item.source.id,item]));
   return items.map(item=>item.source);
  }
 };
}

module.exports={maxBytes,readBytes,compareInWorker,register};
