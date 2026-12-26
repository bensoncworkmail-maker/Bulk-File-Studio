'use strict';
const fs=require('./physical-fs').promises;
const {identity,safePath}=require('./file-compare-source');

function verify(entry,stat){
 if(!stat.isFile()||stat.nlink!==1n||identity(stat)!==entry.identity)throw Error('檔案在快速比較期間變更');
}

async function read(handle,buffer,offset,length,check){
 let filled=0;
 while(filled<length){
  check();
  const {bytesRead}=await handle.read(buffer,filled,length-filled,offset+filled);
  if(!bytesRead)throw Error('檔案提早結束');
  filled+=bytesRead;
 }
}

async function equal(left,right,root,check,a,b){
 const entries=[left,right],handles=[];
 try{
  for(const entry of entries){
   check();
   const file=safePath(entry.file,root);
   verify(entry,await fs.lstat(file,{bigint:true}));
   if(left.size!==right.size)continue;
   const handle=await fs.open(file,'r');
   handles.push(handle);
   verify(entry,await handle.stat({bigint:true}));
  }
  let same=left.size===right.size;
  for(let offset=0;same&&offset<left.size;offset+=a.length){
   const length=Math.min(a.length,left.size-offset);
   await read(handles[0],a,offset,length,check);
   await read(handles[1],b,offset,length,check);
   same=a.compare(b,0,length,0,length)===0;
  }
  for(const [i,entry] of entries.entries()){
   if(handles[i])verify(entry,await handles[i].stat({bigint:true}));
   verify(entry,await fs.lstat(safePath(entry.file,root),{bigint:true}));
  }
  return same;
 }finally{
  const closed=await Promise.allSettled(handles.map(handle=>handle.close()));
  for(const result of closed)if(result.status==='rejected')throw result.reason;
 }
}

// At most four pairs in flight. Publish in scan order after every handle is closed.
module.exports=async function compareQuick(rows,root,check,progress){
 const pairs=rows.filter(row=>row.status==='unverified'),errors=[];
 const buffers=Array.from({length:Math.min(4,pairs.length)},()=>[Buffer.allocUnsafe(65536),Buffer.allocUnsafe(65536)]);
 for(let i=0;i<pairs.length;i+=4){
  check();
  if(i%100===0)progress({phase:'scan',current:i,total:pairs.length,name:'快速比較內容'});
  const batch=pairs.slice(i,i+4);
  const results=await Promise.allSettled(batch.map((row,j)=>equal(row.left,row.right,root,check,...buffers[j])));
  check();
  for(const [j,result] of results.entries()){
   const row=batch[j];
   if(result.status==='fulfilled')row.status=result.value?'same':'different';
   else{
    if(result.reason.code==='CANCELED')throw result.reason;
    row.status='blocked';row.error=result.reason.message;
    if(errors.length<100)errors.push(row.relative+'：'+row.error);
   }
  }
 }
 return errors;
};
