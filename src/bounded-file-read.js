'use strict';
const fs=require('node:fs');
const fields=['dev','ino','birthtimeNs','size','mtimeNs','ctimeNs'];
const same=(a,b)=>fields.every(field=>a[field]===b[field]);
// Callers validate the allowed directory/path before using this byte reader.
function readStableBytes(filename,{maxBytes,label='資料包'}={}){
 if(!Number.isSafeInteger(maxBytes)||maxBytes<0)throw new Error('檔案大小限制無效');
 const initial=fs.lstatSync(filename,{bigint:true}),size=Number(initial.size);
 if(!initial.isFile()||!Number.isSafeInteger(size)||size>maxBytes)throw new Error(label+'必須是 '+Math.floor(maxBytes/1024/1024)+' MB 內的一般檔案');
 const fd=fs.openSync(filename,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0)|(fs.constants.O_NONBLOCK||0));
 try{
  const opened=fs.fstatSync(fd,{bigint:true});
  if(!opened.isFile()||!same(initial,opened))throw new Error(label+'已被替換或正在更新，請重新選取');
  const buffer=Buffer.allocUnsafe(size+1);let offset=0;
  while(offset<buffer.length){const count=fs.readSync(fd,buffer,offset,buffer.length-offset,null);if(!count)break;offset+=count;}
  if(offset!==size||!same(opened,fs.fstatSync(fd,{bigint:true}))||!same(opened,fs.lstatSync(filename,{bigint:true})))throw new Error(label+'讀取期間已變更或被替換，請重試');
  return buffer.subarray(0,offset);
 }finally{fs.closeSync(fd);}
}
module.exports={readStableBytes};

async function readStableBytesAsync(filename,{maxBytes,label='檔案',dedicatedAbove=Infinity,sample=0}){
 if(!Number.isSafeInteger(maxBytes)||maxBytes<0)throw new Error('檔案大小限制無效');
 const initial=await fs.promises.lstat(filename,{bigint:true});
 const size=Number(initial.size);
 if(!Number.isSafeInteger(sample)||sample<0||sample>maxBytes||!initial.isFile()||!Number.isSafeInteger(size)||(!sample&&size>maxBytes)){
  throw new Error(label+'必須是 '+Math.floor(maxBytes/1024/1024)+' MiB 內的一般檔案');
 }
 const handle=await fs.promises.open(filename,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0)|(fs.constants.O_NONBLOCK||0));
 try{
  const opened=await handle.stat({bigint:true});
  if(!opened.isFile()||!same(initial,opened))throw new Error(label+'已被替換，請重新選取');
  // Dedicated buffers can be transferred to a worker without detaching a shared pool.
  const expected=sample?Math.min(size,sample):size;
  const buffer=expected>dedicatedAbove?Buffer.alloc(expected+1):Buffer.allocUnsafe(expected+1);
  let offset=0;
  while(offset<buffer.length){
   const {bytesRead}=await handle.read(buffer,offset,buffer.length-offset,null);
   if(!bytesRead)break;
   offset+=bytesRead;
  }
  if(offset!==(expected<size?expected+1:expected)||!same(opened,await handle.stat({bigint:true}))||
     !same(opened,await fs.promises.lstat(filename,{bigint:true}))){
   throw new Error(label+'讀取期間已變更，請重試');
  }
  return buffer.subarray(0,expected);
 }finally{await handle.close();}
}

module.exports.readStableBytesAsync=readStableBytesAsync;
