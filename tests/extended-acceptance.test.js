'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {matrix}=require('../build/verify-extended');
test('V04 report rejects missing samples and keeps reference times separate from correctness',()=>{
 const header={version:require('../package.json').version,repeats:3,workers:[8],temp:'private-path'};
 const rows=[header],duration={min:1500,median:2200,p95:3000,max:3000};
 for(const name of ['1000 pairs 1024 B','5000 pairs 1024 B','10000 pairs 1024 B','mixed','48 levels','near limit','cancel','at limit','last byte differs','over limit']){
  const key=name==='cancel'?'cancelMs':'ms';
  for(const ms of [1500,2200,3000])rows.push({name,concurrency:8,[key]:ms});
  rows.push({group:name+' / 8',summary:{[key]:duration}});
 }
 const read=()=>matrix(rows.map(x=>JSON.stringify(x)).join('\r\n'));
 const data=read();
 assert.equal(data.results.length,10);
 assert.equal(data.results[0].withinGoal,false);
 assert.equal(data.results[1].withinGoal,true);
 assert.doesNotMatch(JSON.stringify(data),/private-path/);
 rows.splice(1,1);
 assert.throws(read,/1000 pairs/);
});
