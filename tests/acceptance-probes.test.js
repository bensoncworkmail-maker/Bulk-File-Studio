'use strict';
const assert=require('node:assert/strict');
const test=require('node:test'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {probes}=require('../build/acceptance-probes');
test('isolated file safety and recovery probes',async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'bfs-recovery-'));
 t.after(()=>fs.rm(dir,{recursive:true,force:true,maxRetries:5}));
 await probes(dir,(name,task)=>t.test(name,async()=>{await task();}));
});

test('package inspection rejects truncated or invalid files and records the complete digest',async t=>{
 const {inspectExe}=require('../build/acceptance-artifacts');
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'bfs-exe-'));
 t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 for(const type of ['Setup','Portable']){
  const file=path.join(dir,'BulkFileStudio-'+type+'-'+require('../package.json').version+'-'+process.arch+'.exe');
  const inspect=()=>inspectExe(dir,type.toLowerCase());
  await fs.writeFile(file,'MZ');
  await assert.rejects(inspect(),/truncated/);
  const bytes=Buffer.alloc(1024*1024+1);
  await fs.writeFile(file,bytes);
  await assert.rejects(inspect(),/MZ/);
  bytes.write('MZ');
  await fs.writeFile(file,bytes);
  assert.equal((await inspect()).sha256,require('node:crypto').createHash('sha256').update(bytes).digest('hex'));
 }
});
