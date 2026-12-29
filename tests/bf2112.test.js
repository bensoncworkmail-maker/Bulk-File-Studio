'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const zip=require('../src/zip-create');
const {LIMITS}=require('../src/zip-update');
const {ZipReader,Uint8ArrayReader,Uint8ArrayWriter}=require('@zip.js/zip.js');
const service={now:Date.now,check(){},emit(){},limits:LIMITS};
function fixture(t){
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'bf2112-'));
 t.after(()=>fs.rmSync(temp,{recursive:true,force:true}));
 const dirs=['source','target','profile'].map(k=>path.join(temp,k));
 dirs.forEach(d=>fs.mkdirSync(d));
 const [source,target,root]=dirs;
 return {cfg:{source,target,include:'*.txt',exclude:'',filename:'sample.zip'},root};
}
test('BF05/07 preview identifies total and single limits separately without writing',async t=>{
 const {cfg,root}=fixture(t);
 const file=path.join(cfg.source,'photo.txt');
 fs.writeFileSync(file,'');
 fs.truncateSync(file,zip.creationLimits.file+1);
 await assert.rejects(zip.preview(cfg,root,service),/單一來源檔案.*photo.txt/);
 assert.throws(()=>zip.checkSize(1,zip.creationLimits.total+1,'last',zip.creationLimits),/合計.*last/);
 assert.deepEqual(fs.readdirSync(cfg.target),[]);
});
test('BF06/08 preview beyond old size does not expand inbound limits',async t=>{
 const {cfg,root}=fixture(t),file=path.join(cfg.source,'file.txt');
 fs.writeFileSync(file,'');
 fs.truncateSync(file,600*1024*1024);
 const preview=await zip.preview(cfg,root,service);
 assert.equal(preview.totalSize,600*1024*1024);
 assert.equal(LIMITS.file,128*1024*1024);
 assert.equal(LIMITS.total,512*1024*1024);
 assert.equal(LIMITS.entries,5000);
});
test('BF06 forced ZIP64 branch round trips Unicode bytes and verifies directory CRC',async t=>{
 const {cfg}=fixture(t),name='備份.txt',absolute=path.join(cfg.source,name);
 fs.writeFileSync(absolute,'資料');
 const out=path.join(cfg.target,'a.zip');
 const file={name,absolute,size:6,stat:zip.identity(fs.statSync(absolute,{bigint:true}))};
 await zip.writeArchive(out,{files:[file],totalSize:4*2**30},service);
 const bytes=fs.readFileSync(out);
 assert.ok(bytes.includes(Buffer.from('504b0606','hex')));
 const reader=new ZipReader(new Uint8ArrayReader(bytes),{useWebWorkers:false});
 try{
  const [entry]=await reader.getEntries();
  assert.equal(entry.filename,name);
  assert.equal(Buffer.from(await entry.getData(new Uint8ArrayWriter(),{checkSignature:true})).toString(),'資料');
 }finally{await reader.close();}
});
test('BF06 cancellation leaves no partial output',async t=>{
 const {cfg,root}=fixture(t);
 fs.writeFileSync(path.join(cfg.source,'a.txt'),Buffer.alloc(1000000));
 let writing=false;
 await assert.rejects(zip.create(cfg,root,{...service,emit(){writing=true;},check(){if(writing)throw Error('取消');}}),/取消/);
 assert.deepEqual(fs.readdirSync(cfg.target),[]);
});
