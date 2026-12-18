'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {diffArrays}=require('diff');
const {compare,orderedParts}=require('../src/text-compare-engine');
const {compose}=require('../src/text-compare-merge');

test('ordered matches agree with jsdiff for exhaustive short inputs or fall back',()=>{
 const sequences=[[]];
 for(let i=0;i<4;i++)sequences.push(...sequences.filter(s=>s.length===i).flatMap(s=>['a','b','c'].map(k=>[...s,k])));
 const shape=parts=>parts.map(p=>[p.removed?'-':p.added?'+':'=',p.count]);
 for(const left of sequences)for(const right of sequences){
  const parts=orderedParts(left,right);
  if(parts!==null)assert.deepEqual(shape(parts),shape(diffArrays(left,right)));
 }
 assert.equal(orderedParts(['a','a'],['a']),null);
 assert.equal(orderedParts(['a'],['a','a']),null);
 assert.equal(orderedParts(['a','b'],['b','a']),null);
});

test('dense aligned and shifted edits retain original rows, exact endings and merge order',()=>{
 const left=[],right=[],both=[];
 for(let i=0;i<600;i++){
  left.push('左'+i+'\r\n','共同'+i+'\r\n');
  right.push('右'+i+'\n','新增'+i+'\n','共同'+i+'\n');
  both.push('左'+i+'\r\n','右'+i+'\n','新增'+i+'\n','共同'+i+'\r\n');
 }
 left.push('最後');right.push('最後');both.push('最後');
 const result=compare(left.join(''),right.join(''),true);
 assert.deepEqual(result.differences,Array.from({length:600},(_,i)=>i*3));
 assert.deepEqual(result.rows[1],[0,'',2,'新增0\n',1]);
 assert.deepEqual(result.rows[2],[2,'共同0\r\n',3,'共同0\n',0]);
 for(const [choice,lines] of [['incoming',left],['current',right],['both',both]]){
  assert.equal(compose(result,Array(600).fill(choice),null,true).text,lines.join(''));
 }
});

test('dense malformed bytes stay distinct, even with equal replacement glyphs',()=>{
 const bytes=value=>Buffer.from(Array(512).fill([value,10]).flat());
 const result=compare(bytes(0xbc),bytes(0xfc),false,['auto','auto'],true);
 assert.equal(result.readOnly,true);
 assert.equal(result.issues[0].length,512);
 assert.equal(result.rows.length,512);
 assert.ok(result.rows.every(row=>row[4]===1&&row[3]===row[1]));
});

test('large ambiguous shifts preserve original alignment and total edit cap',()=>{
 const repeated='same\n'.repeat(3);
 const body=Array.from({length:600},(_,i)=>i+'\n').join('');
 const result=compare(repeated+body,'new\n'+repeated+body);
 assert.deepEqual(result.differences,[0]);
 assert.deepEqual(result.rows[0],[0,'',1,'new\n',1]);
 assert.equal(orderedParts(Array(15000).fill('a'),Array(15000).fill('b')).length,2);
 assert.throws(()=>compare('a\n'.repeat(15001),'b\n'.repeat(15000)),/差異太多/);
});

test('2048 separated changes remain exact and compact only equal rows',()=>{
 const input=right=>Array.from({length:32768},(_,i)=>i+':'+(right&&i%16===15?'R':'L')+'\n').join('');
 const result=compare(input(false),input(true),false,['auto','auto'],true);
 assert.deepEqual(result.differences,Array.from({length:2048},(_,i)=>16*i+15));
 assert.equal(result.rows[0][3],null);
 assert.deepEqual(result.rows.at(-1),[32768,'32767:L\n',32768,'32767:R\n',2048]);
});

test('repeated SQL and source blocks with moves, insertions and deletions match jsdiff',()=>{
 const sql=Array.from({length:1500},(_,i)=>['BEGIN\r\n','  SELECT '+i+' INTO n FROM dual;\r\n','END;\r\n']).flat();
 const code=Array.from({length:1500},(_,i)=>['function f'+i+'() {\n','  return '+i+';\n','}\n']).flat();
 for(const left of [sql,code]){
  const right=left.slice();
  const moved=right.splice(300,45);
  right.splice(3000,0,...moved);
  right.splice(120,3);
  right.splice(4100,0,'新增一行\n');
  right.splice(900,0,'新增註解\n');
  assert.equal(orderedParts(left,right),null);
  const result=compare(left.join(''),right.join(''));
  const parts=diffArrays(left,right);
  let a=0,b=0;
  const matches=[];
  for(const p of parts){
   if(p.added)b+=p.count;
   else if(p.removed)a+=p.count;
   else for(let i=0;i<p.count;i++)matches.push([++a,++b]);
  }
  assert.deepEqual(result.rows.filter(row=>!row[4]).map(row=>[row[0],row[2]]),matches);
  for(const [choice,lines] of [['incoming',left],['current',right]]){
   assert.equal(compose(result,result.differences.map(()=>choice),null,true).text,lines.join(''));
  }
 }
});
