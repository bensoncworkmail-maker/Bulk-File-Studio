'use strict';

const {isMainThread,parentPort,workerData}=require('node:worker_threads');
const {isUtf8}=require('node:buffer');
const {diffArrays}=require('diff');

function decode(input,lineLimit=50000) {
 // Only Main-authorized local previews may use the higher limit.
 if(lineLimit!==100000&&lineLimit!==200000)lineLimit=50000;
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

const maxEditLength=30000,diffTimeout=2500;

// If every shared key occurs once on each side and in the same order,
// all matches belong to the unique longest common subsequence. The gaps
// can contain only removals and additions. Never guess around duplicate
// or reordered matches: defer those inputs to the original algorithm.
function orderedParts(left,right){
 const positions=new Map();
 for(let i=0;i<left.length;i++)positions.set(left[i],positions.has(left[i])?-1:i);
 let l=0,r=0,edits=0;
 const parts=[];
 function gap(i,j){
  if(i>l)parts.push({removed:true,count:i-l});
  if(j>r)parts.push({added:true,count:j-r});
  edits+=(i-l)+(j-r);
 }
 for(let j=0;j<right.length;j++){
  const i=positions.get(right[j]);
  if(i===undefined)continue;
  if(i<l)return null;
  if(i===l&&j===r&&parts.length)parts.at(-1).count++;
  else{
   gap(i,j);
   parts.push({count:1});
  }
  l=i+1;r=j+1;
 }
 gap(left.length,right.length);
 return edits<=maxEditLength?parts:undefined;
}


// Keys are disposable. The renderer receives the original bytes decoded as lines,
// with original line numbers, even when a presentation filter removes entries.
function prepareLines(input,options) {
 if(!options||input.issues?.length)return;
 const expression=options.exclude;
 if(expression&& (typeof expression!=='string'||expression.length>160))throw Error('忽略規則過長');
 const exclude=expression?new RegExp(expression,'u'):null;
 if(!exclude&&!options.blank&&!options.comment)return;
 input.numbers=[];
 input.lines=input.lines.filter((line,i)=>{
  if(options.blank&&!line.trim()||options.comment&&/^\s*(?:--|#|\/\/)/.test(line)||exclude?.test(line))return false;
  input.numbers.push(i+1);
  return true;
 });
}
function key(line,o){
 if(o.collapse)line=line.replace(/[ \t]+/g,' ');
 if(o.tab)line=line.replaceAll('\t','    ');
 if(o.trimStart)line=line.replace(/^[ \t]+/,'');
 if(o.trimEnd)line=line.replace(/[ \t]+(?=[\r\n]*$)/,'');
 if(o.space)line=line.replace(/[ \t]+/g,'');
 return o.fold?line.toLowerCase():line;
}
function compare(leftBytes,rightBytes,ignoreEol=false,previewModes,compact=false,lineLimit=50000,options=null) {
 const [left,right]=[leftBytes,rightBytes].map((bytes,index)=>{
  try{return previewModes?preview(bytes,previewModes[index],Array.isArray(lineLimit)?lineLimit[index]:lineLimit):decode(bytes);}
  catch(error){throw Error((index?'右側':'左側')+'：'+error.message);}
 });
 const largeLines=left.lines.length>50000||right.lines.length>50000;
 const filtered=options&&Object.values(options).some(Boolean);
 if(filtered)for(const input of [left,right])prepareLines(input,options);
 const normalizeEol=line=>line.replace(/\r\n?$/,'\n');
 const [leftKeys,rightKeys]=[left,right].map(({lines,issues})=>{
  if(filtered&&!issues?.length)return lines.map((x,i)=>{
   if(options.finalEol&&i===lines.length-1)x=x.replace(/(?:\r\n|[\r\n])$/,'');
   return key(ignoreEol?normalizeEol(x):x,options);
  });
  if(!issues?.length)return ignoreEol?lines.map(normalizeEol):lines;
  const keys=ignoreEol?lines.map(normalizeEol):lines.slice();
  // Distinct malformed byte sequences can render identically.
  for(const line of issues||[])keys[line-1]=Symbol();
  return keys;
 });
 // Indexing long strings costs more than a sparse diff. This count
 // selects an algorithm only, never establishes equality or alignment.
 const deadline=performance.now()+diffTimeout;
 let parts=null,mismatches=0;
 for(let i=0;i<Math.min(leftKeys.length,rightKeys.length);i++){
  if(leftKeys[i]!==rightKeys[i]&&++mismatches===512){
   parts=orderedParts(leftKeys,rightKeys);
   break;
  }
 }
 const remaining=deadline-performance.now();
 if(remaining<=0)parts=undefined;
 else if(parts===null)parts=diffArrays(leftKeys,rightKeys,{timeout:Math.ceil(remaining),maxEditLength});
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
 if(filtered){
  for(const row of rows){
   if(row[0]&&left.numbers)row[0]=left.numbers[row[0]-1];
   if(row[2]&&right.numbers)row[2]=right.numbers[row[2]-1];
  }
  result.filtered=true;
 }
 if(largeLines){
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

// Align both edits to the same half-open Base ranges. Insertions have zero
// width: they conflict at the same gap, but not with an adjacent line.
function threeWay(baseBytes,leftBytes,rightBytes){
 const [base,left,right]=[baseBytes,leftBytes,rightBytes].map((bytes,i)=>{
  try{return decode(bytes);}catch(error){throw Error(['基準','左側','右側'][i]+'：'+error.message);}
 });
 const key=line=>line.replace(/\r\n?$/,'\n');
 const original=base.lines.map(key);
 function edits(side,lines){
  const parts=diffArrays(original,lines.map(key),{timeout:diffTimeout,maxEditLength});
  if(!parts)throw Error('三方差異太多，請縮小比較範圍。');
  const changes=[];
  let pos=0,change=null;
  for(const part of parts){
   if(!part.added&&!part.removed){pos+=part.count;change=null;continue;}
   if(!change){change={side,start:pos,end:pos,delta:0};changes.push(change);}
   if(part.added)change.delta+=part.count;
   else{pos+=part.count;change.end=pos;change.delta-=part.count;}
  }
  return changes;
 }
 const changes=[...edits(0,left.lines),...edits(1,right.lines)].sort((a,b)=>a.start-b.start||a.end-b.end);
 const rows=[],differences=[],blocks=[];
 let pos=0,l=0,r=0,shared=0;
 function equalLines(until){
  while(pos<until){rows.push([l+1,left.lines[l++],r+1,right.lines[r++],0]);pos++;}
 }
 for(let i=0;i<changes.length;){
  const start=changes[i].start,delta=[0,0],changed=[false,false];
  equalLines(start);
  let end=start;
  do{
   const edit=changes[i++];
   changed[edit.side]=true;
   delta[edit.side]+=edit.delta;
   end=Math.max(end,edit.end);
  }while(i<changes.length&&(changes[i].start<end||
    end===start&&changes[i].start===start&&changes[i].end===start));
  const a=end-start+delta[0],b=end-start+delta[1];
  let same=a===b;
  for(let j=0;same&&j<a;j++)same=key(left.lines[l+j])===key(right.lines[r+j]);
  if(same)shared++;
  else{
   differences.push(rows.length);
   blocks.push({start:start+1,base:base.lines.slice(start,end).join(''),
    suggested:changed[0]&&changed[1]?null:changed[0]?'incoming':'current'});
  }
  for(let j=0;j<Math.max(a,b);j++){
   rows.push([j<a?l+j+1:0,j<a?left.lines[l+j]:'',j<b?r+j+1:0,j<b?right.lines[r+j]:'',same?0:blocks.length]);
  }
  l+=a;r+=b;pos=end;
 }
 equalLines(base.lines.length);
 if(l!==left.lines.length||r!==right.lines.length)throw Error('三方行號無法對齊。');
 return {rows,differences,encodings:[left.encoding,right.encoding],threeWay:{blocks,shared}};
}

if(!isMainThread){
 try{parentPort.postMessage({result:workerData.threeWay?threeWay(...workerData.threeWay):compare(...workerData)});}
 catch(error){parentPort.postMessage({error:error.message});}
}

module.exports={threeWay,compare,decode,encode,orderedParts};
