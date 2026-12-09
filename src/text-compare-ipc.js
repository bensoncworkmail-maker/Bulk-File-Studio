'use strict';

const path=require('node:path'),fs=require('node:fs/promises');
const {randomUUID}=require('node:crypto');
const {Worker}=require('node:worker_threads');
const {assertLocalPath}=require('./offline-policy');
const {openFileInput}=require('./open-file-input');
const {readStableBytesAsync}=require('./bounded-file-read');

const maxBytes=2*1024*1024;
const slots=['local-1','local-2'];

async function readBytes(filename) {
 const absolute=assertLocalPath(filename);
 const bytes=await readStableBytesAsync(absolute,{maxBytes,label:'比較檔案'});
 assertLocalPath(absolute);
 return bytes;
}

function compareInWorker(bytes) {
 const filename=path.join(__dirname,'text-compare-engine.js').replace(/([\\/])([^\\/]+\.asar)([\\/])/,'$1$2.unpacked$3');
 return new Promise((resolve,reject)=>{
  const worker=new Worker(filename,{workerData:bytes});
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

function register({handle,dialog,parent}) {
 const local=new Map();
 let zipped=new Map(),busy=false;
 const slotValid=slot=>slots.includes(slot);
 async function remember(ids,paths) {
  if(!Array.isArray(ids)||!Array.isArray(paths)||ids.length!==paths.length||!ids.length||
    ids.length>slots.length||new Set(ids).size!==ids.length||!ids.every(slotValid))throw Error('請選擇一或兩份本機文字檔。');
  const inputs=await Promise.all(paths.map(async(file,index)=>{
   const filename=path.resolve(assertLocalPath(file));
   const stat=await fs.lstat(filename);
   if(!stat.isFile()||stat.size>maxBytes)throw Error('請選擇 2 MB 內的一般文字檔案：'+path.basename(filename));
   const source={id:ids[index],name:path.basename(filename),location:filename};
   return {source,read:()=>readBytes(filename)};
  }));
  for(const entry of inputs)local.set(entry.source.id,entry);
  return inputs.map(entry=>entry.source);
 }

 handle('text-compare-pick',async(_,slot)=>{
  if(!slotValid(slot))throw Error('無法識別比較欄位。');
  const picked=await openFileInput(dialog,parent(),{title:'選擇文字比較檔案',properties:['openFile']});
  return picked?(await remember([slot],[picked]))[0]:null;
 });
 handle('text-compare-drop',(_,ids,paths)=>remember(ids,paths));
 handle('text-compare-run',async(_,ids)=>{
  if(!Array.isArray(ids)||ids.length!==2||ids.some(id=>typeof id!=='string'))throw Error('請先選擇兩份文字檔。');
  if(busy)throw Error('文字比較仍在執行。');
  const input=ids.map(id=>local.get(id)||zipped.get(id));
  if(input.some(item=>!item))throw Error('比較來源已失效，請重新選取。');
  busy=true;
  try{
   const bytes=await Promise.all(input.map(async item=>{
    try{return await item.read();}
    catch(error){throw Error(item.source.name+'：'+(error.code==='ENOENT'?'找不到原本選取的檔案。':error.message));}
   }));
   return await compareInWorker(bytes);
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

module.exports={maxBytes,readBytes,register};
