'use strict';
// Synthetic worker measurements only. No file input, renderer, write or production limit change.
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const {compareInWorker}=require('../src/text-compare-ipc');
const sizes=[8,16,32];
async function measure(mib){
 assert.ok(sizes.includes(mib));
 const bytes=mib*1024**2;
 const left=Buffer.alloc(bytes,65);
 for(let i=1023;i<bytes;i+=1024)left[i]=10;
 const right=Buffer.from(left);right[bytes-2]=66;
 const start=performance.now();
 const result=await compareInWorker([left,right,false,['auto','auto']]);
 const ms=performance.now()-start;
 assert.deepEqual(result.differences,[bytes/1024-1]);assert.equal(result.rows.length,bytes/1024);
 console.log(JSON.stringify({mib,ms:Math.round(ms),rows:result.rows.length,maxRSSKiB:process.resourceUsage().maxRSS}));
}
if(process.argv[2]){
 measure(Number(process.argv[2])).catch(error=>{console.error(error.message);process.exitCode=1;});
}else{
 console.log(JSON.stringify({version:require('../package.json').version,node:process.version,platform:process.platform}));
 for(const size of sizes){
  const run=spawnSync(process.execPath,[__filename,String(size)],{stdio:'inherit',timeout:15000});
  if(run.status!==0){process.exitCode=1;break;}
 }
}
