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

test('history keeps prior failures apart from retries and strips logs and paths',()=>{
 const {historyOf}=require('../build/verify-text');
 const first={date:'2026-12-17T01:00:00.000Z',version:'1.200.0',platform:'win32',tests:[{script:'compare-write',ok:false,reason:'secret'}]};
 const retry={...first,date:'2026-12-18T01:00:00.000Z',version:'1.200.1',scope:'failed-only',history:[first],tests:[{script:'compare-write',ok:true}]};
 const runs=historyOf([retry,first]);
 assert.deepEqual(runs.map(r=>r.tests[0].ok),[false,true]);
 assert.equal(runs[1].scope,'failed-only');
 assert.ok(!JSON.stringify(runs).includes('secret'));
 assert.throws(()=>historyOf([{...retry,tests:[{script:'evil',ok:true}]}]));
});
