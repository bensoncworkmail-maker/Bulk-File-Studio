'use strict';
// Test the shared update engine against private synthetic data only.
// No app IPC, external paths, settings or production limits are changed.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
const assert=require('node:assert/strict');
const {ZipUpdate,LIMITS,fingerprint}=require('../src/zip-update');
const size=1024**3;
async function run(){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bfs-recovery-'));
 try{
  const disk=fs.statfsSync(dir);
  assert.ok(disk.bsize*disk.bavail>6*size,'Need over 6 GiB free on TEMP');
  const target=path.join(dir,'test'),profile=path.join(dir,'profile'),stage=path.join(dir,'new.bin');
  const relative='sample.bin',dest=path.join(target,relative);
  fs.mkdirSync(target);
  const create=()=>new ZipUpdate(profile,{limits:{...LIMITS,file:size}});
  const inspect=file=>fingerprint(file,()=>{},size);
  for(const [file,value] of [[stage,65],[dest,66]]){
   const buffer=Buffer.alloc(1024**2,value),fd=fs.openSync(file,'wx');
   try{for(let i=0;i<1024;i++)assert.equal(fs.writeSync(fd,buffer),buffer.length);}finally{fs.closeSync(fd);}
  }
  const before=await inspect(dest),after=await inspect(stage);
  assert.notEqual(before.hash,after.hash);
  const stat=fs.statSync(target,{bigint:true}),targetIdentity=[stat.dev,stat.ino,stat.birthtimeNs].join(':');
  const engine=create();
  for(const inject of [true,false]){
   let calls=0;
   const token=crypto.randomUUID(),id=crypto.randomUUID(),at=Date.now();
   engine.selected={target,zipPath:'synthetic'};
   engine.plan={kind:'local',target,targetIdentity,sourceRoot:'',zipPath:'synthetic',at,token,revision:0,
    rows:[{relative,id,before,stage,status:'changed',size,hash:after.hash}],
    validate:()=>{if(++calls===2&&inject)throw Error('simulated pre-replace failure');}};
   const result=await engine.apply(token,[id],0);
   assert.equal(calls,2);assert.deepEqual(fs.readdirSync(target),[relative]);
   assert.equal((await inspect(dest)).hash,inject?before.hash:after.hash);
   assert.equal(result.applied,inject?0:1);
   console.log(JSON.stringify({phase:inject?'fault-before-replace':'apply',ms:Date.now()-at,verified:true}));
   if(inject)continue;
   const backup=path.join(result.backupRoot,id+'.bak');
   const setByte=value=>{
    const fd=fs.openSync(backup,'r+');
    try{assert.equal(fs.writeSync(fd,Buffer.from([value]),0,1,size-1),1);}finally{fs.closeSync(fd);}
   };
   setByte(67);
   const refused=await create().undo(result.id);
   assert.equal(refused.restored,0);assert.match(refused.rows[0].error,/備份/);
   assert.equal((await inspect(dest)).hash,after.hash);
   setByte(66);
   const start=Date.now(),restored=await create().undo(result.id);
   assert.equal(restored.restored,1);assert.equal((await inspect(dest)).hash,before.hash);
   console.log(JSON.stringify({phase:'reload-undo',corruptBackupRejected:true,ms:Date.now()-start,verified:true}));
  }
 }finally{fs.rmSync(dir,{recursive:true,force:true,maxRetries:5});}
}
run().catch(error=>{console.error(error.message);process.exitCode=1;});
