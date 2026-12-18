'use strict';
// Opt-in experiment. No production IPC, user paths, export or apply operations.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const assert=require('node:assert/strict');
const {FileCompare}=require('../src/file-compare-core');
const {LIMITS}=require('../src/file-compare-source');
const MiB=1024**2,max=1024*MiB;
async function run(){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bfs-large-'));
 try{
  const disk=fs.statfsSync(dir);
  assert.ok(disk.bavail*disk.bsize>3*max,'Temporary disk needs more than 3 GiB free');
  const files=['left','right'].map(side=>{
   const base=path.join(dir,side);fs.mkdirSync(base);
   return path.join(base,'sample.bin');
  });
  const profile=path.join(dir,'profile');
  const current=new FileCompare(profile);
  const baseline=new FileCompare(profile,{localScanLimits:LIMITS});
  const emit=data=>console.log(JSON.stringify(data));
  emit({version:require('../package.json').version,platform:process.platform,node:process.version,volume:path.parse(dir).root});
  async function check(service,status,folder=false){
   await service.setPair(folder?files.map(file=>path.dirname(file)):files);
   const start=performance.now(),result=await service.compare();
   assert.equal(result.complete,status!=='blocked');assert.equal(result.counts[status],1);
   assert.equal(result.selected,0);
   const ms=Math.round(performance.now()-start),bytes=fs.statSync(files[0]).size;
   assert.equal(result.readOnly,status!=='blocked'&&bytes>service.writeLimit);
   if(result.readOnly)await assert.rejects(service.preview(result),/唯讀/);
   emit({limit:service.localScanLimits.file,bytes,folder,status,readOnly:result.readOnly,ms,maxRSSKiB:process.resourceUsage().maxRSS});
  }
  const chunk=Buffer.alloc(MiB,65);
  for(const size of [512*MiB,512*MiB+1,513*MiB,max,max+1]){
   for(const file of files){
    const fd=fs.openSync(file,'a');
    try{
     let left=size-fs.fstatSync(fd).size;
     while(left>0){const n=fs.writeSync(fd,chunk,0,Math.min(left,MiB));assert.ok(n);left-=n;}
    }finally{fs.closeSync(fd);}
   }
   await check(baseline,size>LIMITS.file?'blocked':'same');
   await check(current,size>max?'blocked':'same');
   if(size!==max)continue;
   const fd=fs.openSync(files[1],'r+');
   try{assert.equal(fs.writeSync(fd,Buffer.from('B'),0,1,size-1),1);}finally{fs.closeSync(fd);}
   await check(current,'different',true);
   await check(current,'different');
   const task=current.compare();
   let at;
   const timer=setTimeout(()=>{at=performance.now();current.cancel();},40);
   try{await assert.rejects(task,{code:'CANCELED'});}finally{clearTimeout(timer);}
   assert.equal(current.busy,false);
   emit({cancelMs:performance.now()-at});
   await check(baseline,'blocked',true);
  }
 }finally{fs.rmSync(dir,{recursive:true,force:true,maxRetries:3});}
}
run().catch(error=>{console.error(error.message);process.exitCode=1;});
