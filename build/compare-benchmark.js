'use strict';
// JSON lines on stdout, human-readable summaries on stderr.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const assert=require('node:assert/strict');
const args=process.argv.slice(2);
const profile=args.includes('--profile')?require('./compare-profile'):null;
const {FileCompare,DEFAULT_FOLDER_CONCURRENCY}=require('../src/file-compare-core');
const {LIMITS,LOCAL_SCAN_LIMITS}=require('../src/file-compare-source');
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
 const repeats=numbers('repeat',1,30)[0],counts=numbers('counts',1000,LIMITS.entries),sizes=numbers('bytes',1024,MiB),workers=numbers('workers',DEFAULT_FOLDER_CONCURRENCY,8);
 if(workers.some(n=>![1,2,4,8].includes(n)))throw Error('workers: 1,2,4,8');
 const temp=os.tmpdir(),volume=fs.statfsSync(temp),bytes=Math.max(...counts)*Math.max(...sizes);
 if(bytes>LIMITS.total||volume.bavail*volume.bsize<Math.max(3072*MiB,2*bytes+1024*MiB))throw Error('樣本超限或暫存空間不足');
 const root=fs.mkdtempSync(path.join(temp,'bfs-v04-'));
 emit({version:require('../package.json').version,platform:process.platform,os:os.release(),node:process.version,arch:process.arch,date:new Date(),temp,disk:path.parse(temp).root,device:fs.statSync(root).dev,profile:!!profile,repeats,counts,sizes,workers});
 const samples=new Map(),control=workers.includes(DEFAULT_FOLDER_CONCURRENCY)?DEFAULT_FOLDER_CONCURRENCY:workers[0];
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
  let sampledRSSBytes=rssBefore;
  const sampleRSS=()=>{sampledRSSBytes=Math.max(sampledRSSBytes,process.memoryUsage.rss());};
  const timer=setInterval(sampleRSS,50);
  profile?.start();
  const cpu=process.cpuUsage(),start=now();
  let result,ms,used,phases;
  try{result=await engine.compare();ms=now()-start;used=process.cpuUsage(cpu);}
  finally{clearInterval(timer);delay.disable();phases=profile?.stop();}
  sampleRSS();
  const cpuMs=(used.user+used.system)/1000;
  const rssAfter=process.memoryUsage.rss();
  const loopMaxMs=delay.count?delay.max/1e6:null;
  const t=now(),page=engine.list({token:result.token}),listMs=now()-t;
  if(typeof expected==='object'){assert.equal(result.complete,true);assert.deepEqual(result.counts,expected);assert.equal(page.filtered,result.total);}
  else if(expected){
   assert.equal(result.complete,true,result.errors.join(' '));assert.equal(result.counts.same,expected);assert.equal(page.filtered,expected);
  }else{
   assert.equal(result.complete,false);assert.equal(result.selected,0);assert.equal(result.counts.blocked,1);
   assert.match(result.errors.join(' '),/大小限制/);
  }
  const sample={name,concurrency,round,ms,listMs,cpuMs,sampledRSSBytes,rssBefore,rssAfter,loopMaxMs,counts:result.counts,complete:result.complete,processMaxRSSKiB:process.resourceUsage().maxRSS,phases,detail:profile?detail:undefined};
  emit(sample);record(name,concurrency,{ms,listMs,cpuMs,sampledRSSMiB:sampledRSSBytes/MiB});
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
  if(args.includes('--mixed')){
   // Synthetic project: 20 modules with source, config, tests and binary assets.
   await fixture('mixed',dir=>{
    for(let i=0;i<20;i++){
     const base=path.join(dir,'module-'+i);
     for(const part of ['src','tests','assets'])fs.mkdirSync(path.join(base,part),{recursive:true});
     for(let j=0;j<48;j++)fs.writeFileSync(path.join(base,j<40?'src':'tests',j+'.js'),Buffer.alloc([128,4096,32768][j%3],j));
     fs.writeFileSync(path.join(base,'config.json'),JSON.stringify({side:path.basename(dir)}));
     fs.writeFileSync(path.join(base,'assets','data.bin'),Buffer.alloc(i%4?256*1024:2*MiB,i));
    }
   },async dirs=>{
    for(let i=0;i<repeats;i++)for(let j=0;j<workers.length;j++){
     await measure('mixed',dirs,{same:1060,different:20},workers[(i+j)%workers.length],i+1);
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
   if(args.includes('--boundary')){
    // Both sides reach the exact limit with real data, then differ only at EOF.
    for(const dir of dirs)fs.appendFileSync(path.join(dir,'data'),block);
    for(let i=1;i<=repeats;i++)await measure('at limit',dirs,1,control,i);
    const fd=fs.openSync(path.join(dirs[1],'data'),'r+');
    try{assert.equal(fs.writeSync(fd,Buffer.from('B'),0,1,LIMITS.file-1),1);}
    finally{fs.closeSync(fd);}
    for(let i=1;i<=repeats;i++)await measure('last byte differs',dirs,{different:1},control,i);
   }
   for(const dir of dirs)fs.truncateSync(path.join(dir,'data'),LOCAL_SCAN_LIMITS.file+MiB);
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
