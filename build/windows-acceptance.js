'use strict';
// Run only in an isolated Windows test checkout. Never touch the installed application profile.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawnSync}=require('node:child_process');
const {performance}=require('node:perf_hooks');
const assert=require('node:assert/strict');
async function run(){
 if(process.platform!=='win32')throw Error('Windows 10/11 required. No acceptance result was recorded.');
 if(!process.env.npm_execpath)throw Error('Run via npm run verify:windows');
 const root=path.resolve(__dirname,'..'),dir=fs.mkdtempSync(path.join(os.tmpdir(),'bfs-acceptance-'));
 const report={version:require('../package.json').version,date:new Date().toISOString(),os:os.release(),arch:process.arch,node:process.version,
  manual:['Setup and Portable launch','Explorer, Everything and native dialogs','ACL and mapped drives','crash, lock and real disk exhaustion','HDD and SSD performance'],checks:[]};
 console.log('Evidence:',dir);
 function command(name,exe,args,env=process.env){
  const result=spawnSync(exe,args,{cwd:root,encoding:'utf8',env,maxBuffer:32*1024*1024});
  fs.writeFileSync(path.join(dir,name+'.log'),[result.stdout,result.stderr,result.error?.message].join('\n'),{flag:'wx'});
  report.checks.push({name,exit:result.status});if(result.status!==0)throw Error(name+' failed');
 }
 try{
  for(const name of ['check:deps','check:app','test'])command(name.replace(':','-'),process.execPath,[process.env.npm_execpath,'run',name]);
  command('runtime',require('electron'),['-p','JSON.stringify(process.versions)'],{...process.env,ELECTRON_RUN_AS_NODE:'1'});
  const {assertLocalPath}=require('../src/offline-policy');
  const target=path.join(dir,'fixture'),junction=path.join(dir,'junction');
  fs.mkdirSync(target);fs.symlinkSync(target,junction,'junction');
  try{assert.throws(()=>assertLocalPath(path.join(junction,'child')));}finally{fs.unlinkSync(junction);}
  report.checks.push({name:'junction',blocked:true});
  const {FileCompare}=require('../src/file-compare-core');
  const service=new FileCompare(path.join(dir,'isolated-profile'));
  const sides=['left','right'].map(name=>path.join(target,name));
  for(const side of sides){
   fs.mkdirSync(side);
   for(let i=0;i<1000;i++)fs.writeFileSync(path.join(side,i+'.txt'),String(i),{flag:'wx'});
  }
  await service.setPair(sides);const start=performance.now(),result=await service.compare();
  assert.ok(result.complete);assert.equal(result.counts.same,1000);
  report.checks.push({name:'1000 pairs',ms:performance.now()-start,peakKiB:process.resourceUsage().maxRSS});
  if(process.argv.includes('--build'))for(const type of ['portable','setup']){
   command(type,process.execPath,[process.env.npm_execpath,'run','dist:'+type,'--','--config.directories.output='+path.join(dir,type)]);
  }
 }catch(error){report.error=error.message;throw error;}
 finally{fs.writeFileSync(path.join(dir,'results.json'),JSON.stringify(report,null,2),{flag:'wx'});}
}
run().catch(error=>{console.error(error.message);process.exitCode=1;});
