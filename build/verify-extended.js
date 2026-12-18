'use strict';
// V04/V05 are separate from the standard Windows suite. Use synthetic data only.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const {assertLocalPath}=require('../src/offline-policy');
const {summary}=require('./acceptance-report');
const {localDrive}=require('./windows-fixtures');
const root=path.resolve(__dirname,'..'),version=require('../package.json').version;
const goals={'1000 pairs 1024 B':2000,'5000 pairs 1024 B':10000,'10000 pairs 1024 B':20000};
const scenarios=[...Object.keys(goals),'mixed','48 levels','near limit','cancel','at limit','last byte differs','over limit'];
const repeats=3;
function matrix(text){
 const [info,...rows]=text.trim().split(/\r?\n/).map(line=>JSON.parse(line));
 assert.equal(info.version,version);
 assert.equal(info.repeats,repeats);
 assert.equal(info.workers.length,1);
 const concurrency=info.workers[0];
 const results=scenarios.map(name=>{
  const group=name+' / '+concurrency;
  const data=rows.filter(row=>row.group===group);
  assert.equal(data.length,1,group);
  const stats=data[0].summary;
  const times=name==='cancel'?stats.cancelMs:stats.ms;
  for(const key of ['min','median','p95','max'])assert.ok(Number.isFinite(times[key])&&times[key]>=0);
  const samples=rows.filter(row=>row.concurrency===concurrency&&(name==='cancel'?Number.isFinite(row.cancelMs):row.name===name&&Number.isFinite(row.ms)));
  assert.equal(samples.length,repeats,group);
  const goalMs=goals[name];
  return {name,stats,...(goalMs?{goalMs,withinGoal:times.median<=goalMs}:{})};
 });
 return {concurrency,repeats,results};
}
function run(show=process.argv.includes('--show-report')){
 const temp=assertLocalPath(os.tmpdir());
 const drive=process.platform==='win32'?localDrive(temp):'unclassified';
 const dir=fs.mkdtempSync(path.join(temp,'bfs-extended-'));
 console.log('Evidence:',dir);
 const report={version,platform:process.platform,os:os.release(),node:process.version,arch:process.arch,drive,date:new Date(),checks:[]};
 const git=spawnSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'});
 if(git.status===0&&/^[a-f0-9]{40}$/.test(git.stdout.trim()))report.checkout=git.stdout.trim();
 function check(name,args,parse){
  console.log('Testing',name);
  const item={name,status:'failed'};
  report.checks.push(item);
  const result=spawnSync(process.execPath,args,{cwd:root,encoding:'utf8',maxBuffer:16*1024*1024});
  try{
   if(result.error)throw result.error;
   assert.equal(result.status,0);
   item.detail=parse(result.stdout);
   item.status='passed';
  }catch(error){
   fs.writeFileSync(path.join(dir,name+'.log'),[result.stdout,result.stderr,error.stack].join('\n'),{flag:'wx'});
   console.error(name,'failed. See local log.');
   process.exitCode=1;
  }
 }
 check('V04',['build/compare-benchmark.js','--counts=1000,5000,10000','--repeat='+repeats,'--mixed','--boundary'],matrix);
 check('V05',['--test','--test-reporter=tap','tests/productivity.test.js','tests/settings-export.test.js','tests/file-tools-integration.test.js'],text=>{
  const counts=summary(text).counts;
  assert.equal(counts.fail,0);
  assert.equal(counts.pass,counts.tests);
  assert.ok(counts.pass>=3);
  assert.equal((text.match(/^ok [0-9]+ - V05 /gm)||[]).length,3);
  return counts;
 });
 report.automated=report.checks.every(x=>x.status==='passed')?'passed':'failed';
 const file=path.join(dir,'extended-results.json');
 fs.writeFileSync(file,JSON.stringify(report,null,2),{flag:'wx'});
 for(const row of report.checks[0].detail?.results||[])console.log(row.name,(row.stats.ms||row.stats.cancelMs).median.toFixed(2),'ms',row.withinGoal===false?'above reference':'');
 console.log('Extended checks:',report.automated,'| Share:',file);
 if(process.platform==='win32'&&show){
  require('node:child_process').spawn(path.join(process.env.SystemRoot,'explorer.exe'),['/select,',file],{detached:true,stdio:'ignore'}).on('error',()=>console.error('Open the evidence directory manually.')).unref();
 }
 return report;
}
module.exports={matrix,run};
if(require.main===module)run();
