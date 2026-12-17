'use strict';
// V04: run once per test volume with TEMP/TMP or TMPDIR pointing to that volume.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const assert=require('node:assert/strict');
const {FileCompare}=require('../src/file-compare-core');
const {LIMITS}=require('../src/file-compare-source');
const MiB=1024*1024;
async function run(){
 const volume=fs.statfsSync(os.tmpdir());
 if(volume.bavail*volume.bsize<3*1024*MiB)throw Error('測試磁碟至少需要 3 GiB 可用空間');
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'bfs-v04-'));
 try{
  const engine=new FileCompare(path.join(root,'profile'));
  console.log(JSON.stringify({version:require('../package.json').version,platform:process.platform,os:os.release(),node:process.version,arch:process.arch,date:new Date()}));
  function pair(name,fill){
   return ['left','right'].map(side=>{
    const dir=path.join(root,name,side);fs.mkdirSync(dir,{recursive:true});fill(dir);return dir;
   });
  }
  async function measure(name,dirs,expected){
   await engine.setPair(dirs);
   const start=performance.now(),result=await engine.compare();
   const ms=performance.now()-start;
   if(expected){
    assert.equal(result.complete,true);assert.equal(result.counts.same,expected);
   }else{
    assert.equal(result.complete,false);assert.equal(result.selected,0);
    assert.match(result.errors.join(' '),/大小限制/);
   }
   console.log(JSON.stringify({name,ms,counts:result.counts,complete:result.complete,processMaxRSSKiB:process.resourceUsage().maxRSS}));
  }
  await measure('1000 pairs',pair('small',dir=>{
   for(let i=0;i<1000;i++)fs.writeFileSync(path.join(dir,String(i)),Buffer.alloc(1024,i%256));
  }),1000);
  await measure('48 levels',pair('deep',dir=>{
   for(let i=0;i<48;i++){
    dir=path.join(dir,'d');fs.mkdirSync(dir);fs.writeFileSync(path.join(dir,'f'),Buffer.alloc(4096,i));
   }
  }),96);
  const block=Buffer.alloc(MiB,65);
  const large=pair('large',dir=>{
   const file=path.join(dir,'data');
   for(let i=0;i<LIMITS.file/MiB-1;i++)fs.appendFileSync(file,block);
  });
  await measure('near limit',large,1);
  let requested;
  const timer=setTimeout(()=>{requested=performance.now();engine.cancel();},50);
  try{await assert.rejects(engine.compare(),{code:'CANCELED'});}finally{clearTimeout(timer);}
  assert.ok(requested);assert.equal(engine.plan,null);
  console.log(JSON.stringify({cancelMs:performance.now()-requested}));
  for(const dir of large)fs.truncateSync(path.join(dir,'data'),LIMITS.file+MiB);
  await measure('over limit',large,0);
 }finally{fs.rmSync(root,{recursive:true,force:true});}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
