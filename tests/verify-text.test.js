'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {selectGroups,collect}=require('../build/verify-text');
test('retry takes only known failed names and never runs a command from a report',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'retry-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const file=path.join(dir,'text results.json');
 const select=tests=>{fs.writeFileSync(file,JSON.stringify({tests}));return selectGroups(file);};
 const failed={script:'compare-text-ui-profile',ok:false};
 assert.deepEqual(select([{script:'compare-write',ok:true},failed,failed]).map(g=>g.mode),['profile']);
 assert.deepEqual(select([{...failed,ok:true}]),[]);
 assert.throws(()=>select([{script:'../other',ok:false}]));
 assert.throws(()=>select([{script:'compare-write'}]));
});
test('text diagnostics keep partial measurements and omit raw stderr',()=>{
 const row={failure:'top-row-not-visible',first:900,last:920,readyMs:200};
 const report=collect({stdout:JSON.stringify(row),status:1,stderr:'sensitive location'},4);
 assert.equal(report.reason,row.failure);assert.equal(report.ok,false);
 assert.deepEqual(report.rows,[row]);assert.ok(!JSON.stringify(report).includes('sensitive'));
 assert.equal(collect({stdout:'',status:0},1).ok,false);
});
