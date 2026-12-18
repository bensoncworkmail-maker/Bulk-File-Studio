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

test('lost startup frames do not count as cycles and remain visible after a rebuild',()=>{
 const first={frames:0,failure:'render-stalled'};
 const run=(row,status)=>collect({status,stdout:JSON.stringify(row)},1);
 const recovered=run({startup:[first,{frames:2}]},0);
 assert.equal(recovered.ok,true);
 assert.equal(recovered.startupFailures,1);
 assert.equal(recovered.startupRecovered,1);
 const stopped=run({startup:[first,first,first],failure:'render-stalled',phase:'startup'},1);
 assert.equal(stopped.ok,false);
 assert.equal(stopped.startupFailures,3);
 assert.equal(stopped.startupRecovered,0);
 assert.equal(stopped.phase,'startup');
 const later=run({startup:[{frames:2}],failure:'diff-timeout',phase:'compare'},1);
 assert.equal(later.phase,'compare');
 assert.equal(later.ok,false);
});

test('local32 exercises both formal local 32 MiB groups without an old failure',()=>{
 assert.deepEqual(selectGroups('--local32').map(g=>[g.mode,g.count]),[['experimental',2],['stress',10]]);
});

test('phase 1 is opt-in and can retry only its predefined six synthetic cases',t=>{
 const [probe]=selectGroups('--phase1');
 assert.equal(probe.count,6);
 assert.equal(probe.name,'compare-text-ui-phase1');
 assert.ok(!selectGroups().includes(probe));
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'phase1-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const file=path.join(dir,'results.json');
 fs.writeFileSync(file,JSON.stringify({tests:[{script:probe.name,ok:false}]}));
 assert.deepEqual(selectGroups(file),[probe]);
});

test('methods runs only the comparison matrix and isolated Electron UI',()=>{
 const checks=selectGroups('--methods');
 assert.deepEqual(checks.map(g=>[g.name,g.count]),[['compare-methods',5],['compare-ui-benchmark-navigation',1]]);
 assert.ok(checks.every(group=>!selectGroups().includes(group)));
});

test('threeway only runs the isolated synthetic review suite',()=>{
 assert.deepEqual(selectGroups('--threeway').map(g=>[g.name,g.count]),[['compare-three-way',1]]);
 assert.ok(!selectGroups().some(g=>g.name==='compare-three-way'));
});

test('content selects bounded parsing and the Electron content viewer',()=>{
 assert.deepEqual(selectGroups('--content').map(g=>g.name),['compare-content-tests','compare-ui-benchmark-content']);
});

test('sync selects isolated folder checks without changing the default run',()=>{
 assert.deepEqual(selectGroups('--sync').map(g=>g.name),['compare-sync-tests','compare-ui-benchmark-sync']);
 assert.ok(!selectGroups().some(g=>g.mode==='sync'));
});

test('candidate verification includes all legacy and new comparison groups exactly once',()=>{
 const checks=selectGroups('--final').map(g=>g.name);
 assert.equal(checks.length,17);assert.equal(new Set(checks).size,17);
 for(const mode of [undefined,'--phase1','--methods','--threeway','--content','--sync'])
  for(const {name} of selectGroups(mode))assert.ok(checks.includes(name));
});
