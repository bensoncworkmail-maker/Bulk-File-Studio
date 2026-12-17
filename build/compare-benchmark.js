'use strict';
// JSON lines on stdout, human-readable summaries on stderr.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const assert=require('node:assert/strict');
const args=process.argv.slice(2);
const profile=args.includes('--profile')?require('./compare-profile'):null;
const {FileCompare}=require('../src/file-compare-core');
const {LIMITS}=require('../src/file-compare-source');
const MiB=1024*1024,now=()=>performance.now(),emit=value=>console.log(JSON.stringify(value));
function numbers(key,fallback,max){
 const value=args.find(x=>x.startsWith('--'+key+'='))?.split('=')[1]??String(fallback);
 const list=value.split(',').map(Number);
 if(list.length>12||list.some(n=>!Number.isSafeInteger(n)||n<1||n>max))throw Error('Invalid '+key);
 return [...new Set(list)];
}
function stats(values){
 const a=[...values].sort((a,b)=>a-b),n=a.length;
 return {min:a[0],median:(a[Math.floor((n-1)/2)]+a[Math.floor(n/2)])/2,p95:a[Math.ceil(.95*n)-1],max:a[n-1]};
}
async function run(){
 const repeats=numbers('repeat',1,30)[0],counts=numbers('counts',1000,LIMITS.entries),sizes=numbers('bytes',1024,MiB),workers=numbers('workers',4,8);
 if(workers.some(n=>![1,2,4,8].includes(n)))throw Error('workers: 1,2,4,8');
 const temp=os.tmpdir(),volume=fs.statfsSync(temp),bytes=Math.max(...counts)*Math.max(...sizes);
 if(bytes>LIMITS.total||volume.bavail*volume.bsize<Math.max(3072*MiB,2*bytes+1024*MiB))throw Error('樣本超限或暫存空間不足');
 const root=fs.mkdtempSync(path.join(temp,'bfs-v04-'));
 emit({version:require('../package.json').version,platform:process.platform,os:os.release(),node:process.version,arch:process.arch,date:new Date(),temp,disk:path.parse(temp).root,device:fs.statSync(root).dev,profile:!!profile,repeats,counts,sizes,workers});
 const samples=new Map(),control=workers.includes(4)?4:workers[0];
 async function fixture(name,fill,test){
  const dir=path.join(root,name),start=now();
  try{
   const dirs=['left','right'].map(side=>{
    const folder=path.join(dir,side);fs.mkdirSync(folder,{recursive:true});fill(folder);return folder;
   });
   emit({name,setupMs:now()-start});
   await test(dirs);
  }finally{
   const t=now();fs.rmSync(dir,{recursive:true,force:true});emit({name,cleanupMs:now()-t});
  }
 }
 async function measure(name,dirs,expected,concurrency=1,round=1){
  const engine=new FileCompare(path.join(root,'profile'),{concurrency});
  await engine.setPair(dirs);
  const detail={};if(profile)engine.measure=(key,value)=>{detail[key]=value;};
  const rssBefore=process.memoryUsage.rss();
  const delay=require('node:perf_hooks').monitorEventLoopDelay({resolution:10});
  delay.enable();
  profile?.start();
  const start=now(),result=await engine.compare(),ms=now()-start;
  const phases=profile?.stop();
  delay.disable();
  const rssAfter=process.memoryUsage.rss();
  const loopMaxMs=delay.count?delay.max/1e6:null;
  const t=now(),page=engine.list({token:result.token}),listMs=now()-t;
  if(expected){
   assert.equal(result.complete,true,result.errors.join(' '));assert.equal(result.counts.same,expected);assert.equal(page.filtered,expected);
  }else{
   assert.equal(result.complete,false);assert.equal(result.selected,0);assert.equal(result.counts.blocked,1);
   assert.match(result.errors.join(' '),/大小限制/);
  }
  const sample={name,concurrency,round,ms,listMs,rssBefore,rssAfter,loopMaxMs,counts:result.counts,complete:result.complete,processMaxRSSKiB:process.resourceUsage().maxRSS,phases,detail:profile?detail:undefined};
  emit(sample);record(name,concurrency,{ms,listMs});
  return engine;
 }
 function record(name,concurrency,metrics){
  const key=name+' / '+concurrency;
  if(!samples.has(key))samples.set(key,[]);
  samples.get(key).push(metrics);
 }
 try{
  for(const count of counts)for(const size of sizes){
   const name=count+' pairs '+size+' B';
   await fixture(name,dir=>{
    for(let i=0;i<count;i++)fs.writeFileSync(path.join(dir,String(i)),Buffer.alloc(size,i%256));
   },async dirs=>{
    for(let i=0;i<repeats;i++)for(let j=0;j<workers.length;j++){
     const n=workers[(i+j)%workers.length];
     await measure(name,dirs,count,n,i+1);
    }
   });
  }
  await fixture('deep',dir=>{
   for(let i=0;i<48;i++){
    dir=path.join(dir,'d');fs.mkdirSync(dir);fs.writeFileSync(path.join(dir,'f'),Buffer.alloc(4096,i));
   }
  },async dirs=>{for(let i=1;i<=repeats;i++)await measure('48 levels',dirs,96,control,i);});
  const block=Buffer.alloc(MiB,65);
  await fixture('large',dir=>{
   for(let i=0;i<LIMITS.file/MiB-1;i++)fs.appendFileSync(path.join(dir,'data'),block);
  },async dirs=>{
   for(let i=1;i<=repeats;i++){
    const engine=await measure('near limit',dirs,1,control,i);
    let requested;
    const timer=setTimeout(()=>{requested=now();engine.cancel();},50);
    try{await assert.rejects(engine.compare(),{code:'CANCELED'});}finally{clearTimeout(timer);}
    assert.ok(requested);assert.equal(engine.plan,null);
    const cancelMs=now()-requested;emit({cancelMs,concurrency:control});record('cancel',control,{cancelMs});
   }
   for(const dir of dirs)fs.truncateSync(path.join(dir,'data'),LIMITS.file+MiB);
   for(let i=1;i<=repeats;i++)await measure('over limit',dirs,0,control,i);
  });
  for(const [group,rows] of samples){
   const summary={};
   for(const key of Object.keys(rows[0]))summary[key]=stats(rows.map(row=>row[key]));
   emit({group,summary});
   console.error(group,Object.entries(summary).map(([key,v])=>key+' '+Object.entries(v).map(([k,n])=>k+'='+n.toFixed(2)).join(' ')).join(' | '));
  }
 }finally{fs.rmSync(root,{recursive:true,force:true});}
}
module.exports={stats};
if(require.main===module)run().catch(error=>{console.error(error);process.exitCode=1;});
