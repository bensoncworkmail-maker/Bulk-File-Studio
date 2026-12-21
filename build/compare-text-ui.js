'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawnSync}=require('node:child_process');
const stress=process.argv.includes('--stress'),profile=stress||process.argv.includes('--profile');
const lines=process.argv.includes('--lines');
const phase1=process.argv.includes('--phase1');
const sizes=phase1?[64,200000,'combined']:stress?[32]:lines?[50000,75000,100000]:profile?[16]:process.argv.includes('--supported')?[8,16]:process.argv.includes('--experimental')?[32]:[8,16,32];
for(const size of sizes){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bfs-text-'));
 try{
  const args=[path.join(__dirname,'compare-text-electron.js'),...(phase1?['--phase1']:stress?['--stress']:lines?['--lines']:profile?['--profile']:[]),String(size)];
  if(process.platform==='linux'&&!process.env.DISPLAY)args.unshift('--ozone-platform=headless','--disable-gpu');
  const env={...process.env,TEMP:dir,TMP:dir,TMPDIR:dir};
  delete env.ELECTRON_RUN_AS_NODE;
  const run=spawnSync(require('electron'),args,{env,stdio:'inherit',timeout:profile?240000:120000});
  if(run.status!==0){console.error(run.signal,run.error,run.status,'Text UI failed at '+size+(lines?' lines':' MiB'));process.exitCode=1;break;}
 }finally{fs.rmSync(dir,{recursive:true,force:true,maxRetries:5});}
}
