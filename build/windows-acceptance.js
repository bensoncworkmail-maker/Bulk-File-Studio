'use strict';
// Run from an isolated checkout. Only synthetic files are used for writes.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawn,spawnSync}=require('node:child_process');
const {performance}=require('node:perf_hooks');
const assert=require('node:assert/strict');
const manifest=require('../package.json');
const root=path.resolve(__dirname,'..');
const {localDrive,nativeProbes}=require('./windows-fixtures');
const {inspectExe,inspectAsar,repeatSmoke}=require('./acceptance-artifacts');

const {diagnostic,retryPlan,summary}=require('./acceptance-report');
async function run(){
 const windows=process.platform==='win32',build=process.argv.includes('--build');
 if(!windows&&(!process.argv.includes('--local')||build))throw Error('Windows required. No Windows acceptance result was recorded.');
 if(!process.env.npm_execpath)throw Error('Run via npm run verify:windows');
 const drive=windows?localDrive(os.tmpdir()):'not checked';
 if(windows)localDrive(root);
 const final=process.argv.includes('--final');
 if(final&&(process.argv.includes('--retry')||!build))throw Error('Final Windows suite requires both builds and no retry filter.');
 const retry=process.argv.includes('--retry')?retryPlan(process.env.BFS_RETRY_REPORT||''):null;
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bfs-acceptance-'));
 const report={scope:retry?'retry':final?'final':'suite',version:manifest.version,date:new Date().toISOString(),platform:process.platform,os:os.release(),arch:process.arch,node:process.version,drive,build,
  manual:['V01 Setup installation and Portable launch, native dialogs, DPI, Explorer, Everything, shortcuts and recycle bin',
   'V02 mapped drives, non-link reparse points, custom ACL preservation',
   'V03 real disk exhaustion, OS crash, concurrent desktop operations'],checks:[]};
 if(final)report.manual.push('Three-way native file picker, IME and return focus; both installed Setup and Portable on the same candidate; special ACL, HDD and crash tests');
 const git=spawnSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'});
 if(git.status===0&&/^[a-f0-9]{40}$/.test(git.stdout.trim()))report.checkout=git.stdout.trim();
 console.log('Evidence:',dir);
 function save(){
  fs.writeFileSync(path.join(dir,'results.json'),JSON.stringify(report,null,2));
 }
 async function check(name,task){
  if(retry&&name!=='check-deps'&&!retry.names.has(name))return;
  const entry={name,status:'running'};
  report.checks.push(entry);save();
  console.log('Testing',name);
  try{
   const detail=await task(entry);
   entry.status=detail?.skip?'pending':'passed';
   if(detail)entry.detail=detail;
  }catch(error){
   entry.status='failed';
   entry.log=name+'.log';
   fs.appendFileSync(path.join(dir,entry.log),'\n'+String(error.stack||error));
   entry.diagnostic=diagnostic(name,fs.readFileSync(path.join(dir,entry.log),'utf8'));
   const failed=entry.stages?.find(stage=>stage.status==='running');
   if(failed){
    failed.status='failed';
    entry.diagnostic.stage=failed.name;
    if(Number.isInteger(error.exitCode))failed.exitCode=error.exitCode;
    if(Number.isInteger(failed.exitCode))entry.diagnostic.exitCode=failed.exitCode;
   }
   if(name==='test'&&retry?.files.length)entry.diagnostic.subset=true;
   console.error('Failed:',name,'See',entry.log);
  }
  save();
  return entry.status==='passed';
 }
 function command(name,exe,args,env=process.env){
  const result=spawnSync(exe,args,{cwd:root,encoding:'utf8',env,maxBuffer:32*1024*1024});
  fs.writeFileSync(path.join(dir,name+'.log'),[result.stdout,result.stderr,result.error?.message].join('\n'),{flag:'wx'});
  if(result.error)throw result.error;
  if(result.status!==0)throw Object.assign(Error(name+' failed'),{exitCode:result.status});
  return result.stdout.trim();
 }
 const npm=(name,script,args=[])=>command(name,process.execPath,[process.env.npm_execpath,'run',script,...args]);
 const runtime={...process.env,ELECTRON_RUN_AS_NODE:'1'};
 try{
  const ready=await check('check-deps',()=>{npm('check-deps','check:deps');});
  if(!ready)throw Error('Missing dependencies. See check-deps.log');
  await check('check-app',()=>{npm('check-app','check:app');});
  await check('test',()=>{
   const subset=Boolean(retry?.files.length);
   const log=subset?command('test',process.execPath,['--test',...retry.files.map(file=>'tests/'+file)]):npm('test','test');
   return {subset,...summary(log)};
  });
  await check('V01-runtime',()=>{
   const {electron,node,chrome}=JSON.parse(command('V01-runtime',require('electron'),['-p','JSON.stringify(process.versions)'],runtime));
   assert.equal(electron,manifest.devDependencies.electron);
   return {electron,node,chrome,builder:require('electron-builder/package.json').version};
  });
  await check('V01-navigation',()=>{
   const output=command('V01-navigation',process.execPath,['build/compare-ui-benchmark.js','--navigation']);
   const result=JSON.parse(output.split(/\r?\n/).at(-1));
   assert.ok(result.navigation&&result.reviewChecks&&result.steps===5&&result.readOnlyChecks&&result.methodChecks);
   return result;
  });
  if(build){
   for(const type of ['portable','setup']){
    const output=path.join(dir,type),name='V01-'+type;
    await check(name,async entry=>{
     entry.stages=['build','executable','unpacked','asar','worker','launch'].map(name=>({name,status:'pending'}));
     const step=async (id,task)=>{
      const stage=entry.stages.find(row=>row.name===id);
      stage.status='running';save();
      const value=await task(stage);
      stage.status='passed';save();
      return value;
     };
     await step('build',()=>npm(name,'dist:'+type,['--','--config.directories.output='+output]));
     const exe=await step('executable',()=>inspectExe(output,type));
     const unpacked=await step('unpacked',()=>{
      const matches=fs.readdirSync(output).filter(x=>/^win(?:-\w+)?-unpacked$/.test(x));
      assert.equal(matches.length,1);
      return path.join(output,matches[0]);
     });
     const archive=path.join(unpacked,'resources','app.asar');
     const asar=await step('asar',()=>inspectAsar(archive));
     const worker=path.join(archive+'.unpacked','src','text-compare-engine.js');
     const script="const w=new(require('node:worker_threads').Worker)(process.argv[1],{workerData:['left','right',false]});w.once('message',m=>console.log(m.result?.differences.length));";
     await step('worker',async()=>{
      assert.equal(command(name+'-worker',require('electron'),['-e',script,worker],runtime),'1');
      const sheet=path.join(archive+'.unpacked','src','compare-workbook.js');
      const sample=path.join(dir,name+'-sample.xlsx');
      fs.writeFileSync(sample,await require('../src/notes-xlsx').writeXlsx([['位置'],['香港']]),{flag:'wx'});
      const probe="const bytes=require('node:fs').readFileSync(process.argv[2]);const w=new(require('node:worker_threads').Worker)(process.argv[1],{workerData:[bytes,bytes]});w.once('message',m=>console.log(m.result?.[0].changes.length));";
      assert.equal(command(name+'-excel-worker',require('electron'),['-e',probe,sheet,sample],runtime),'0');
     });
     const ui=await step('launch',stage=>repeatSmoke(unpacked,dir,stage));
     return {exe,asar,worker:true,ui};
    });
   }
  }else report.manual.push('V01 build with --build');
  if(windows)await nativeProbes(dir,check);
  else report.manual.push('V02 Windows junction, NTFS ACL and symlink, V03 Windows exclusive lock');
  await require('./acceptance-probes').probes(dir,check);
  await check('1000-pairs',async()=>{
   const {FileCompare}=require('../src/file-compare-core');
   const service=new FileCompare(path.join(dir,'isolated-profile'));
   const sides=['left','right'].map(name=>path.join(dir,name));
   for(const side of sides){
    fs.mkdirSync(side);
    for(let i=0;i<1000;i++)fs.writeFileSync(path.join(side,i+'.txt'),String(i),{flag:'wx'});
   }
   await service.setPair(sides);
   const start=performance.now(),result=await service.compare();
   assert.ok(result.complete);assert.equal(result.counts.same,1000);
   return {ms:performance.now()-start,peakKiB:process.resourceUsage().maxRSS};
  });
  if(final){
   await check('comparison-final',entry=>{
    const result=require('./verify-text').run('--final');
    entry.detail=result;
    assert.equal(result.tests.length,17);
    assert.ok(result.tests.every(test=>test.ok)&&!result.skipped.length);
    assert.equal(result.version,manifest.version);
    assert.equal(result.checkout,report.checkout);
    return result;
   });
   await check('V04-V05',entry=>{
    const result=require('./verify-extended').run(false);
    entry.detail=result;
    assert.equal(result.automated,'passed');
    assert.equal(result.version,manifest.version);
    assert.equal(result.checkout,report.checkout);
    return result;
   });
   await check('candidate-source',()=>{
    assert.ok(report.checkout,'Missing Git revision');
    assert.equal(command('candidate-revision','git',['rev-parse','HEAD']),report.checkout);
    command('candidate-source','git',['diff','--quiet','HEAD','--']);
    return {trackedClean:true};
   });
  }
  if(retry&&[...retry.names].some(name=>!report.checks.some(entry=>entry.name===name)))throw Error('Some requested checks are unavailable. Run the full suite.');
  report.automated=report.checks.some(x=>x.status==='failed')?'failed':report.checks.some(x=>x.status==='pending')?'incomplete':'passed';
  if(report.automated!=='passed')process.exitCode=1;
 }finally{
  report.automated??='incomplete';save();
  if(windows&&process.argv.includes('--show-report')){
   const explorer=spawn(path.join(process.env.SystemRoot,'explorer.exe'),['/select,',path.join(dir,'results.json')],{stdio:'ignore',detached:true});
   explorer.on('error',()=>console.error('Open the evidence directory manually.'));
   explorer.unref();
  }
  console.log(report.scope,'Automated checks:',report.automated,'| Manual checks pending. Share only results.json:',dir);
 }
}
run().catch(error=>{console.error(error.message);process.exitCode=1;});
