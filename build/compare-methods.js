'use strict';
// No caller-supplied paths or inputs. Report comparison time only.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {FileCompare}=require('../src/file-compare-core');
async function run(){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'bfs-methods-'));
 try{
  const disk=fs.statfsSync(root);
  if(disk.bsize*disk.bavail<256*1024**2)throw Error('Need 256 MiB of temporary space');
  const engine=new FileCompare(path.join(root,'profile'));
  const dirs=['left','right'].map(side=>path.join(root,side));
  for(const dir of dirs){
   fs.mkdirSync(dir);
   for(let i=0;i<1000;i++)fs.writeFileSync(path.join(dir,String(i)),Buffer.alloc(1024,i%256));
  }
  const files=['a','b'].map(side=>path.join(root,side));
  const bytes=Buffer.alloc(64*1024**2,65);
  fs.writeFileSync(files[0],bytes);
  for(const [name,offset] of [['1000-pairs',null],['first',0],['middle',bytes.length/2],['last',bytes.length-1],['same',-1]]){
   const small=offset===null;
   if(!small){
    if(offset>=0)bytes[offset]=66;
    fs.writeFileSync(files[1],bytes);
    if(offset>=0)bytes[offset]=65;
    for(const file of files)fs.utimesSync(file,1700000000,1700000000);
   }
   await engine.setPair(small?dirs:files);
   const runs={full:[],quick:[],basic:[]},methods=Object.keys(runs);
   for(let i=0;i<3;i++){
    for(const method of methods){
     const start=performance.now(),result=await engine.compare('',[],method);
     runs[method].push(Math.round((performance.now()-start)*10)/10);
     assert.equal(result.complete,true);
     assert.equal(result.readOnly,method!=='full');
     const status=method==='basic'?'unverified':small||offset<0?'same':'different';
     assert.deepEqual(result.counts,{[status]:small?1000:1});
    }
    methods.push(methods.shift());
   }
   const medianMs=Object.fromEntries(methods.map(m=>[m,[...runs[m]].sort((a,b)=>a-b)[1]]));
   console.log(JSON.stringify({name,bytesPerFile:small?1024:bytes.length,runs,medianMs}));
  }
 }finally{fs.rmSync(root,{recursive:true,force:true,maxRetries:3});}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
