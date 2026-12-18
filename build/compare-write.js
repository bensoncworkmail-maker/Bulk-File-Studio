'use strict';
// Synthetic files, production service limits. Exercise FileCompare's actual preview, apply and undo.
const fs=require('node:fs'),fsp=fs.promises,path=require('node:path'),os=require('node:os');
const assert=require('node:assert/strict');
const {FileCompare}=require('../src/file-compare-core');
const {fingerprint}=require('../src/zip-update');
const size=1024**3;
async function run(){
 const dir=await fsp.mkdtemp(path.join(os.tmpdir(),'bfs-write-'));
 try{
  const disk=await fsp.statfs(dir);
  assert.ok(disk.bavail*disk.bsize>6*size,'Need over 6 GiB free on TEMP');
  const profile=path.join(dir,'profile'),left=path.join(dir,'left.bin'),right=path.join(dir,'right.bin');
  await fsp.mkdir(profile);
  for(const [file,value] of [[left,65],[right,66]]){
   const chunk=Buffer.alloc(1024**2,value),fd=fs.openSync(file,'wx');
   try{for(let i=0;i<1024;i++)assert.equal(fs.writeSync(fd,chunk),chunk.length);}finally{fs.closeSync(fd);}
  }
  const hash=async file=>(await fingerprint(file,()=>{},size)).hash;
  const before=await hash(right),expected=await hash(left);
  assert.notEqual(before,expected);
  const create=()=>new FileCompare(profile);
  const service=create();
  assert.equal(service.writeLimit,size);
  await service.setPair([left,right]);
  for(const phase of ['cancel','no-space','apply-undo']){
   const at=Date.now(),plan=await service.compare('');
   assert.ok(plan.complete);
   const {rows}=service.list({token:plan.token});
   const decision=service.decide({token:plan.token,revision:plan.revision,ids:[rows[0].id],choice:'left'});
   if(phase==='no-space'){
    const statfs=fsp.statfs;
    try{
     fsp.statfs=async()=>({bavail:0n,bsize:4096n});
     await assert.rejects(service.preview(decision),/空間不足/);
    }finally{fsp.statfs=statfs;}
    assert.equal(service.prepared,null);
   }else{
    const preview=await service.preview(decision);
    assert.equal(preview.writeBytes,size);assert.equal(preview.backupBytes,size);
    assert.equal(await hash(right),before);
    if(phase==='cancel'){
     const copy=fsp.copyFile;
     let triggered=false;
     try{
      fsp.copyFile=async(...args)=>{
       await copy(...args);
       if(args[0]===right){triggered=true;service.cancel();}
      };
      const result=await service.apply(preview.token);
      assert.ok(triggered);assert.equal(result.status,'canceled');assert.equal(result.applied,0);
     }finally{fsp.copyFile=copy;}
    }else{
     const result=await service.apply(preview.token);
     assert.equal(result.applied,1);assert.equal(await hash(right),expected);
     const restarted=create();
     restarted.setMode('archive');
     assert.equal(restarted.writeLimit,512*1024**2);
     assert.equal((await restarted.undo(result.id)).restored,1);
    }
    await assert.rejects(service.apply(preview.token),/失效/);
   }
   assert.equal(await hash(right),before);
   assert.deepEqual((await fsp.readdir(dir)).sort(),['left.bin','profile','right.bin']);
   console.log(JSON.stringify({phase,verified:true,ms:Date.now()-at}));
  }
  assert.equal(await hash(left),expected);
 }finally{await fsp.rm(dir,{recursive:true,force:true,maxRetries:5});}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
