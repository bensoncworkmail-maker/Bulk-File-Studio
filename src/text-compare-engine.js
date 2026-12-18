'use strict';

const {isMainThread,parentPort,workerData}=require('node:worker_threads');
const {isUtf8}=require('node:buffer');
const {diffArrays}=require('diff');

function decode(input,lineLimit=50000) {
 // Only Main-authorized local previews may use the higher limit.
 if(lineLimit!==100000)lineLimit=50000;
 let text=input,encoding=null;
 if(typeof input!=='string'){
  encoding=input[0]===0xff&&input[1]===0xfe?'utf-16le':input[0]===0xfe&&input[1]===0xff?'utf-16be':'utf-8';
  try{text=new TextDecoder(encoding,{fatal:true}).decode(input);}
  catch{throw Error('無法識別文字編碼。請使用 UTF-8 或帶 BOM 的 UTF-16 檔案。');}
 }
 if(/[\u0000-\u0008\u000b\u000e-\u001f\u007f]/.test(text))throw Error('此檔案含二進位資料或無法顯示的控制字元。');
 // Stop at the line limit instead of allocating millions of empty rows.
 const lines=[];
 for(const [line] of text.matchAll(/[^\r\n]*(?:\r\n|[\r\n])|[^\r\n]+/g)){
  if(lines.length>=lineLimit||line.length>65536)throw Error('每份檔案最多 '+lineLimit.toLocaleString('en-US')+' 行，每行最多 65,536 個字元（含換行）。');
  lines.push(line);
 }
 return {encoding,lines};
}

function encode(text,original,encoding){
 if(encoding==='utf-16le')return Buffer.concat([Buffer.from([0xff,0xfe]),Buffer.from(text,'utf16le')]);
 if(encoding==='utf-16be')return Buffer.concat([Buffer.from([0xfe,0xff]),Buffer.from(text,'utf16le').swap16()]);
 const encoded=Buffer.from(text,'utf8');
 return original.subarray(0,3).equals(Buffer.from([0xef,0xbb,0xbf]))?
  Buffer.concat([original.subarray(0,3),encoded]):encoded;
}

// Display only. Staging and output always use the strict decode path.
function preview(input,mode,lineLimit){
 if(typeof input==='string')return decode(input,lineLimit);
 const legacy=mode==='big5';
 const utf16=input[0]===0xff&&input[1]===0xfe||input[0]===0xfe&&input[1]===0xff;
 if(!legacy&&(utf16||isUtf8(input)))return decode(input,lineLimit);
 const encoding=legacy?'big5':'utf-8';
 const decoded=decode(new TextDecoder(encoding).decode(input),lineLimit);
 const issues=[];
 // Check original bytes, since a literal U+FFFD is valid text.
 if(decoded.lines.some(line=>line.includes('\ufffd'))){
  const strict=new TextDecoder(encoding,{fatal:true});
  let start=0,line=1;
  for(let i=0;i<=input.length;i++){
   if(i<input.length&&input[i]!==10&&input[i]!==13)continue;
   try{strict.decode(input.subarray(start,i));}catch{issues.push(line);}
   if(input[i]===13&&input[i+1]===10)i++;
   start=i+1;line++;
  }
 }
 return {...decoded,encoding,issues};
}

function compare(leftBytes,rightBytes,ignoreEol=false,previewModes,compact=false,lineLimit=50000) {
 const [left,right]=[leftBytes,rightBytes].map((bytes,index)=>{
  try{return previewModes?preview(bytes,previewModes[index],Array.isArray(lineLimit)?lineLimit[index]:lineLimit):decode(bytes);}
  catch(error){throw Error((index?'右側':'左側')+'：'+error.message);}
 });
 const normalizeEol=line=>line.replace(/\r\n?$/,'\n');
 const [leftKeys,rightKeys]=[left,right].map(({lines,issues})=>{
  if(!issues?.length)return ignoreEol?lines.map(normalizeEol):lines;
  const keys=ignoreEol?lines.map(normalizeEol):lines.slice();
  // Distinct malformed byte sequences can render identically.
  for(const line of issues||[])keys[line-1]=Symbol();
  return keys;
 });
 const parts=diffArrays(leftKeys,rightKeys,{timeout:2500,maxEditLength:30000});
 if(!parts)throw Error('差異太多，未能在時限內完成比較。請縮小比較範圍。');
 const rows=[],differences=[];
 let leftIndex=0,rightIndex=0;

 for(let i=0;i<parts.length;){
  const part=parts[i++];
  if(!part.added&&!part.removed){
   for(let i=0;i<part.count;i++){
    const l=left.lines[leftIndex],r=right.lines[rightIndex];
    // Only the display protocol can omit exact duplicates. Keep distinct EOLs.
    rows.push([++leftIndex,l,++rightIndex,compact&&l===r?null:r,0]);
   }
   continue;
  }

  const removed=[],added=[];
  let change=part;
  do{
   const lines=change.removed?removed:added;
   const original=change.removed?left.lines:right.lines;
   const start=(change.removed?leftIndex:rightIndex)+lines.length;
   for(let j=0;j<change.count;j++)lines.push(original[start+j]);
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
 const result={rows,differences,encodings:[left.encoding,right.encoding]};
 if(left.lines.length>50000||right.lines.length>50000){
  result.largeLines=true;
  result.readOnly=true;
 }
 if(compact)result.compact=true;
 if(left.issues||right.issues){
  result.readOnly=true;
  result.issues=[left.issues||[],right.issues||[]];
 }
 return result;
}

if(!isMainThread){
 try{parentPort.postMessage({result:compare(...workerData)});}
 catch(error){parentPort.postMessage({error:error.message});}
}

module.exports={compare,decode,encode};
