'use strict';
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const dir=fs.mkdtempSync(path.resolve('Benchmark-'+Date.now()+'-91-'));
const file=path.join(dir,'text-results.json');
const report={version:require('../package.json').version,platform:process.platform,node:process.version,date:new Date().toISOString(),tests:[]};
for(const [script,count,mode] of [['compare-text-capacity',4],['compare-text-ui',4,'supported'],['compare-text-ui',2,'experimental'],['compare-text-ui',10,'profile'],['compare-text-lines',3],['compare-recovery',3],['compare-write',3]]){
 const name=mode?script+'-'+mode:script;
 console.log('Running '+name+' ...');
 const task=spawnSync(process.execPath,[path.join(__dirname,script+'.js'),...(mode?['--'+mode]:[])],{encoding:'utf8',timeout:600000});
 const rows=[];
 for(const line of (task.stdout||'').split(/\r?\n/)){
  if(line.startsWith('{'))try{rows.push(JSON.parse(line));}catch{/* Missing measurements fail the check below. */}
 }
 const ok=task.status===0&&rows.length===count;
 const reason=ok?null:/差異太多|比較逾時/.test(task.stderr||'')?'diff-timeout':task.error?.code||task.signal||'check-local-log';
 const test={script:name,ok,exit:task.status,reason,rows};
 if(mode==='profile'&&ok){
  const times=rows.map(row=>row.readyMs).sort((a,b)=>a-b);
  test.summary={medianReadyMs:(times[4]+times[5])/2,peakKiB:Math.max(...rows.map(row=>row.sampledPeakKiB)),
   startKiB:rows[0].before.total,finalKiB:rows.at(-1).samples.at(-1).total};
 }
 report.tests.push(test);
 fs.writeFileSync(file,JSON.stringify(report,null,2));
 if(!ok){
  fs.writeFileSync(path.join(dir,name+'.log'),[task.stderr,task.error?.message,task.signal].filter(Boolean).join('\n'));
  process.exitCode=1;
 }
 console.log(ok?'PASS':'FAIL - check the local log');
}
console.log('Report: '+file);
