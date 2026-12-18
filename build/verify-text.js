'use strict';
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const {assertLocalPath}=require('../src/offline-policy');
const groups=[
 ['compare-text-capacity',4],['compare-text-ui',4,'supported'],['compare-text-ui',2,'experimental'],
 ['compare-text-ui',10,'profile'],['compare-text-lines',3],['compare-text-ui',3,'lines'],['compare-recovery',3],['compare-write',3]
].map(([script,count,mode])=>({script,count,mode,name:mode?script+'-'+mode:script}));

function selectGroups(previous){
 if(!previous)return groups;
 const file=assertLocalPath(path.resolve(previous)),stat=fs.lstatSync(file);
 if(!stat.isFile()||stat.size>2**20||!file.toLowerCase().endsWith('.json'))throw Error('Invalid report');
 const {tests}=JSON.parse(fs.readFileSync(file,'utf8'));
 if(!Array.isArray(tests)||!tests.length||tests.some(t=>typeof t?.ok!=='boolean'||!groups.some(g=>g.name===t.script)))throw Error('Unknown test');
 // Only select predefined groups. Never accept commands, arguments or destinations from JSON.
 return groups.filter(g=>tests.some(t=>t.script===g.name&&!t.ok));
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
 const result={ok,exit:task.status,reason,rows};
 if(mode==='profile'&&ok){
  const times=rows.map(row=>row.readyMs).sort((a,b)=>a-b);
  result.summary={medianReadyMs:(times[4]+times[5])/2,peakKiB:Math.max(...rows.map(row=>row.sampledPeakKiB)),
   startKiB:rows[0].before.total,finalKiB:rows.at(-1).samples.at(-1).total};
 }
 return result;
}

function run(previous){
 let selected;
 try{selected=selectGroups(previous);}catch{console.error('Select a local text-results.json report.');process.exitCode=1;return;}
 if(!selected.length){console.log('No failed groups in this report.');return;}
 const dir=fs.mkdtempSync(path.resolve('Benchmark-'+Date.now()+'-'));
 const file=path.join(dir,'text-results.json');
 const report={version:require('../package.json').version,platform:process.platform,node:process.version,date:new Date().toISOString(),
  scope:previous?'failed-only':'full',skipped:groups.filter(g=>!selected.includes(g)).map(g=>g.name),tests:[]};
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
}
if(require.main===module)run(process.argv[2]);
module.exports={selectGroups,collect};
