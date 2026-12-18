'use strict';
// Isolated synthetic comparisons. Never accept paths or change app limits.
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const {diffArrays}=require('diff');
const {decode,orderedParts}=require('../src/text-compare-engine');
const cases=[[8192,1024,512],[32768,96,2048],[32768,1024,1],[32768,1024,1024],[32768,1024,2048]];
const methods=['original','ids','ordered'];
function measure([lines,width,changes],method){
 const make=right=>{
  const input=Buffer.alloc(lines*width,32);
  for(let i=0;i<lines;i++){
   const different=right&&(i+1)%(lines/changes)===0;
   input.write('select '+i+' as id, '+(different?'2':'1')+' as value; -- 中文',i*width);
   input[(i+1)*width-1]=10;
  }
  return input;
 };
 const a=make(false),b=make(true),start=performance.now();
 let left=decode(a).lines,right=decode(b).lines;
 const decoded=performance.now();
 if(method==='ids'){
  const ids=new Map();
  const id=line=>{
   if(!ids.has(line))ids.set(line,ids.size+1);
   return ids.get(line);
  };
  left=left.map(id);right=right.map(id);
 }
 const indexed=performance.now();
 const parts=method==='ordered'?orderedParts(left,right):diffArrays(left,right,{timeout:2500,maxEditLength:30000});
 const end=performance.now();
 if(parts){
  let matched=0,added=0,removed=0;
  for(const part of parts){
   if(part.added)added+=part.count;
   else if(part.removed)removed+=part.count;
   else matched+=part.count;
  }
  assert.deepEqual([matched,added,removed],[lines-changes,changes,changes]);
 }else assert.notEqual(method,'ordered');
 console.log(JSON.stringify({lines,width,changes,mib:a.length/1024**2,method,decodeMs:Math.round(decoded-start),
  idMs:Math.round(indexed-decoded),diffMs:Math.round(end-indexed),totalMs:Math.round(end-start),
  completed:Boolean(parts),maxRSSKiB:process.resourceUsage().maxRSS}));
}
if(process.argv.length===4){
 const method=process.argv[3];assert.ok(methods.includes(method));
 measure(cases[Number(process.argv[2])],method);
}else{
 for(const i of cases.keys())for(const method of methods){
  const task=spawnSync(process.execPath,[__filename,String(i),method],{stdio:'inherit',timeout:15000});
  assert.equal(task.status,0);
 }
}
