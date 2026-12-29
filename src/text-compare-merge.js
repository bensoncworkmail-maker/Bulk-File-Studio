'use strict';

(()=>{
 const choices=['current','incoming','both'];
 const labels={current:'保留現有',incoming:'採用 ZIP',both:'保留兩者'};
 const strip=line=>line.replace(/(?:\r\n|[\r\n])$/,'');
 const ending=line=>line.match(/(?:\r\n|[\r\n])$/)?.[0]||'';
 function summary(result){
  const counts={added:0,removed:0,modified:0,ending:0},blocks=[];
  result.rows.forEach(([left,zip,right,current,change],index)=>{
   if(!change)return;
   const block=blocks[change-1]??={start:index,end:index,incoming:[],current:[],counts:{added:0,removed:0,modified:0,ending:0}};
   block.end=index;
   if(left){block.incoming[1]=left;block.incoming[0]??=left;}
   if(right){block.current[1]=right;block.current[0]??=right;}
   const type=!right?'added':!left?'removed':strip(zip)===strip(current)?'ending':'modified';
   counts[type]++;
   block.counts[type]++;
  });
  return {counts,blocks};
 }
 function validate(result,decisions,whole,customAllowed){
  let customLength=0;
  const valid=choice=>{
   if(choices.includes(choice))return true;
   if((!result.threeWay&&!customAllowed)||typeof choice?.text!=='string'||!choice.text.isWellFormed())return false;
   customLength+=choice.text.length;
   return customLength<=8*1024*1024;
  };
  if(!Array.isArray(decisions)||decisions.length!==result.differences.length||
    Array.from(decisions).some(choice=>!valid(choice))||
    (!decisions.length&&!['current','incoming'].includes(whole)))throw Error('請先處理所有差異區塊。');
 }
 function preferredEnding(result,leftFirst=false){
  for(const index of leftFirst?[1,3]:[3,1])for(const row of result.rows){
   const value=ending(row[index]);
   if(value)return value;
  }
  return '\n';
 }
 function compose(result,decisions,whole,leftFirst=false,customAllowed=false){
  validate(result,decisions,whole,customAllowed);
  const all=decisions.length?decisions.every(choice=>choice===decisions[0])?decisions[0]:null:whole;
  if(all==='current'||all==='incoming'){
   const index=all==='current'?3:1;
   return {text:result.rows.map(row=>row[index]).join(''),whole:all};
  }
  const parts=[],separator=preferredEnding(result,leftFirst);
  function append(part){
   if(!part)return;
   if(parts.length&&!ending(parts.at(-1)))parts.push(separator);
   parts.push(part);
  }
  for(let index=0;index<result.rows.length;){
   const row=result.rows[index],change=row[4];
   if(!change){append(row[leftFirst?1:3]);index++;continue;}
   const current=[],incoming=[];
   while(index<result.rows.length&&result.rows[index][4]===change){
    const entry=result.rows[index++];
    if(entry[2])current.push(entry[3]);
    if(entry[0])incoming.push(entry[1]);
   }
   const choice=decisions[change-1];
   if(typeof choice==='object'){append(choice.text);continue;}
   if(leftFirst){
    if(choice!=='current')append(incoming.join(''));
    if(choice!=='incoming')append(current.join(''));
   }else{
    if(choice!=='incoming')append(current.join(''));
    if(choice!=='current')append(incoming.join(''));
   }
  }
  return {text:parts.join(''),whole:null};
 }
 const api={summary,compose,preferredEnding,labels};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 else window.textCompareMerge=Object.freeze(api);
})();
