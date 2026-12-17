'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {summary,diagnostic,retryPlan}=require('../build/acceptance-report');
test('Windows Node 24 failure summary never copies error text or machine paths',()=>{
 const log=['ℹ tests 15','ℹ pass 12','ℹ fail 2','ℹ skipped 1','test at tests\\rename-core.test.js:178:1','Error: C:\\Users\\private 檔案已被修改或替換','test at tests/main.test.js:3:1','Error: EPERM private'].join('\r\n');
 const parsed=summary(log);
 assert.deepEqual(parsed.counts,{tests:15,pass:12,fail:2,skipped:1});
 assert.deepEqual(parsed.failures,[{file:'rename-core.test.js',line:178,category:'identity'},{file:'main.test.js',line:3,category:'permission'}]);
 assert.equal(diagnostic('check-app','standalone guide is stale').category,'guide');
 assert.doesNotMatch(JSON.stringify(diagnostic('test',log)),/private|Users/);
});
test('retry only accepts known suite files and falls back to full regression on incomplete evidence',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bfs-report-')),file=path.join(dir,'results.json');
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const checks=[{name:'test',status:'failed'},{name:'check-app',status:'passed'}];
 const read=()=>{fs.writeFileSync(file,JSON.stringify({platform:process.platform,checks}));return retryPlan(file);};
 assert.deepEqual(read().files,[]);
 checks[0].diagnostic={counts:{fail:1},failures:[{file:'main.test.js'}]};
 assert.deepEqual(read().files,['main.test.js']);assert.deepEqual([...read().names],['test']);
 checks[0].diagnostic.failures[0].file='../main.test.js';assert.deepEqual(read().files,[]);
 checks[0].status='passed';assert.throws(read,/No failed/);
});
