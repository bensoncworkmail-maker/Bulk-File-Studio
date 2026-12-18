'use strict';
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const {assertLocalPath}=require('../src/offline-policy');
const groups=[
 ['compare-text-capacity',4],['compare-text-ui',4,'supported'],['compare-text-ui',2,'experimental'],
 ['compare-text-ui',10,'profile'],['compare-text-ui',10,'stress'],['compare-text-lines',3],['compare-text-ui',3,'lines'],['compare-recovery',3],['compare-write',3]
].map(([script,count,mode])=>({script,count,mode,name:mode?script+'-'+mode:script}));

// Keep the extra measurements opt-in.
const phase1={script:'compare-text-ui',count:6,mode:'phase1',name:'compare-text-ui-phase1'};
const methods=[{script:'compare-methods',count:5,name:'compare-methods'},
 {script:'compare-ui-benchmark',mode:'navigation',count:1,name:'compare-ui-benchmark-navigation'}];
const threeway={script:'compare-three-way',count:1,name:'compare-three-way'};
const content=[{script:'compare-content-tests',name:'compare-content-tests',count:1},
 {script:'compare-ui-benchmark',name:'compare-ui-benchmark-content',count:1,mode:'content'}];
const sync=[{script:'compare-sync-tests',name:'compare-sync-tests',count:1},
 {script:'compare-ui-benchmark',name:'compare-ui-benchmark-sync',count:1,mode:'sync'}];
const available=[...groups,phase1,...methods,threeway,...content,...sync];

function readReport(previous){
 const file=assertLocalPath(path.resolve(previous)),stat=fs.lstatSync(file);
 if(!stat.isFile()||stat.size>2**20||!file.toLowerCase().endsWith('.json'))throw Error('Invalid report');
 const report=JSON.parse(fs.readFileSync(file,'utf8')),tests=report.tests;
 if(!Array.isArray(tests)||!tests.length||tests.some(t=>typeof t?.ok!=='boolean'||!available.some(g=>g.name===t.script)))throw Error('Unknown test');
 return report;
}

function historyOf(reports){
 const runs=new Map();
 for(const report of reports){
  for(const run of [...(report.history||[]),report]){
   const {version,platform,date,scope,tests}=run;
   if(!/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(version)||!['win32','linux','darwin'].includes(platform)||
      typeof date!=='string'||new Date(date).toISOString()!==date||!Array.isArray(tests)||!tests.length)throw Error('Invalid run');
   const summary={version,platform,date,scope:['full','failed-only','local32','phase1','methods','threeway','content','sync','final'].includes(scope)?scope:'legacy',tests:tests.map(({script,ok})=>{
    if(!available.some(g=>g.name===script)||typeof ok!=='boolean')throw Error('Invalid group');
    return {script,ok};
   })};
   runs.set(JSON.stringify(summary),summary);
  }
 }
 return [...runs.values()].sort((a,b)=>a.date.localeCompare(b.date));
}

function selectGroups(previous){
 if(!previous)return groups;
 if(previous==='--final')return available;
 if(previous==='--sync')return sync;
 if(previous==='--content')return content;
 if(previous==='--threeway')return [threeway];
 if(previous==='--methods')return methods;
 if(previous==='--phase1')return [phase1];
 // Keep the original group ID so historical reports remain valid.
 if(previous==='--local32')return groups.filter(g=>g.mode==='experimental'||g.mode==='stress');
 return failedGroups(readReport(previous));
}

function failedGroups({tests}){
 // Only select predefined groups. Never accept commands, arguments or destinations from JSON.
 return available.filter(g=>tests.some(t=>t.script===g.name&&!t.ok));
}

function collect(task,count,mode){
 const rows=[];
 for(const line of (task.stdout||'').split(/\r?\n/)){
  if(line.startsWith('{'))try{rows.push(JSON.parse(line));}catch{/* Missing measurements fail the check below. */}
 }
 const ok=task.status===0&&rows.length===count&&!rows.some(row=>row.failure);
 const stderr=task.stderr||'';
 const reason=ok?null:rows.find(row=>row.failure)?.failure||
  (/差異太多|比較逾時|diff-timeout/.test(stderr)?'diff-timeout':
   /ETIMEDOUT/.test(stderr)?'timeout':/render-process-gone/.test(stderr)?'renderer-exit':
   /Need over 6 GiB/.test(stderr)?'temp-space':task.error?.code||task.signal||'check-local-log');
 const failed=rows.find(row=>row.failure);
 const startup=rows.flatMap(row=>row.startup||[]);
 const result={ok,exit:task.status,reason,rows};
 if(startup.length){
  result.startupFailures=startup.filter(a=>a.failure).length;
  result.startupRecovered=rows.filter(r=>r.startup?.length>1&&!r.startup.at(-1).failure).length;
 }
 if(failed?.phase)result.phase=failed.phase;
 if((mode==='profile'||mode==='stress')&&ok){
  const times=rows.map(row=>row.readyMs).sort((a,b)=>a-b);
  const peak=rows.reduce((a,b)=>a.sampledPeakKiB>=b.sampledPeakKiB?a:b);
  result.summary={peakCycle:peak.cycle,atPeak:peak.peak,afterReturnKiB:rows.map(r=>r.afterReturnKiB),
   rendererPeakKiB:Math.max(...rows.map(row=>row.rendererPeakKiB)),
   medianReadyMs:(times[4]+times[5])/2,peakKiB:Math.max(...rows.map(row=>row.sampledPeakKiB)),
   startKiB:rows[0].before.total,finalKiB:rows.at(-1).samples.at(-1).total};
 }
 return result;
}

function run(previous){
 let selected,history=[];
 try{
  if(previous==='--history'){
   const files=process.argv.slice(3);
   if(!files.length)throw Error('Missing reports');
   console.log(JSON.stringify({history:historyOf(files.map(readReport))},null,2));
   return;
  }
  const source=previous&&!['--local32','--phase1','--methods','--threeway','--content','--sync','--final'].includes(previous)?readReport(previous):null;
  selected=source?failedGroups(source):selectGroups(previous);
  if(source?.version)history=historyOf([source]);
 }catch{console.error('Select a local text-results.json report.');process.exitCode=1;return;}
 if(!selected.length){console.log('No failed groups in this report.');return;}
 const dir=fs.mkdtempSync(path.resolve('Benchmark-'+Date.now()+'-'));
 const file=path.join(dir,'text-results.json');
 const report={version:require('../package.json').version,platform:process.platform,node:process.version,date:new Date().toISOString(),
  history,scope:['--phase1','--local32','--methods','--threeway','--content','--sync','--final'].includes(previous)?previous.slice(2):previous?'failed-only':'full',skipped:groups.filter(g=>!selected.includes(g)).map(g=>g.name),tests:[]};
 const git=spawnSync('git',['rev-parse','HEAD'],{cwd:path.join(__dirname,'..'),encoding:'utf8'});
 if(git.status===0&&/^[a-f0-9]{40}$/.test(git.stdout.trim()))report.checkout=git.stdout.trim();
 for(const {script,count,mode,name} of selected){
  console.log('Running '+name+' ...');
  const task=spawnSync(process.execPath,[path.join(__dirname,script+'.js'),...(mode?['--'+mode]:[])],{encoding:'utf8',timeout:600000});
  const test={script:name,...collect(task,count,mode)};
  report.tests.push(test);
  fs.writeFileSync(file,JSON.stringify(report,null,2));
  if(!test.ok){
   fs.writeFileSync(path.join(dir,name+'.log'),[task.stderr,task.error?.message,task.signal].filter(Boolean).join('\n'));
   process.exitCode=1;
  }
  console.log(test.ok?'PASS':'FAIL - '+test.reason);
 }
 console.log('Report: '+file);
 return report;
}
if(require.main===module)run(process.argv[2]);
module.exports={run,selectGroups,collect,historyOf};
