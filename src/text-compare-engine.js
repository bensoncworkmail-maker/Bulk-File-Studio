'use strict';

const {isMainThread,parentPort,workerData}=require('node:worker_threads');
const {diffArrays}=require('diff');

function decode(bytes) {
 const encoding=bytes[0]===0xff&&bytes[1]===0xfe?'utf-16le':bytes[0]===0xfe&&bytes[1]===0xff?'utf-16be':'utf-8';
 let text;
 try{text=new TextDecoder(encoding,{fatal:true}).decode(bytes);}
 catch{throw Error('無法識別文字編碼。請使用 UTF-8 或帶 BOM 的 UTF-16 檔案。');}
 if(/[\u0000-\u0008\u000b\u000e-\u001f\u007f]/.test(text))throw Error('此檔案含二進位資料或無法顯示的控制字元。');
 const lines=text.match(/[^\r\n]*(?:\r\n|[\r\n])|[^\r\n]+/g)||[];
 if(lines.length>20000||lines.some(line=>line.length>65536))throw Error('每份檔案最多 20,000 行，每行最多 65,536 個字元（含換行）。');
 return {encoding,lines};
}

function compare(leftBytes,rightBytes) {
 const [left,right]=[leftBytes,rightBytes].map((bytes,index)=>{
  try{return decode(bytes);}
  catch(error){throw Error((index?'右側':'左側')+'：'+error.message);}
 });
 const parts=diffArrays(left.lines,right.lines,{timeout:1200,maxEditLength:20000});
 if(!parts)throw Error('差異太多，未能在時限內完成比較。請縮小比較範圍。');
 const rows=[],differences=[];
 let leftIndex=0,rightIndex=0;

 for(let i=0;i<parts.length;){
  const part=parts[i++];
  if(!part.added&&!part.removed){
   for(const line of part.value)rows.push([++leftIndex,line,++rightIndex,line,0]);
   continue;
  }

  const removed=[],added=[];
  let change=part;
  do{
   const lines=change.removed?removed:added;
   for(const line of change.value)lines.push(line);
   change=parts[i];
   if(change?.added||change?.removed)i++;
   else break;
  }while(change);

  differences.push(rows.length);
  for(let j=0;j<Math.max(removed.length,added.length);j++){
   const l=removed[j],r=added[j];
   rows.push([l===undefined?0:++leftIndex,l||'',r===undefined?0:++rightIndex,r||'',differences.length]);
  }
 }
 return {rows,differences,encodings:[left.encoding,right.encoding]};
}

if(!isMainThread){
 try{parentPort.postMessage({result:compare(...workerData)});}
 catch(error){parentPort.postMessage({error:error.message});}
}

module.exports={compare};
