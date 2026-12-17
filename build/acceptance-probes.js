'use strict';
// Test fixtures only. No paths, content or approvals are accepted from the renderer.
const assert=require('node:assert/strict');
const fs=require('node:fs'),fsp=fs.promises,path=require('node:path'),os=require('node:os');
const {spawnSync}=require('node:child_process');
const {FileCompare}=require('../src/file-compare-core');
const {assertLocalPath}=require('../src/offline-policy');
const {OperationJournal}=require('../src/operation-journal');

async function fixture(parent,count=1){
 const dir=await fsp.mkdtemp(path.join(parent,'case-'));
 const profile=path.join(dir,'profile'),service=new FileCompare(profile);
 const sides=['left','right'].map(name=>path.join(dir,name));
 for(const [index,side] of sides.entries()){
  await fsp.mkdir(side);
  for(let i=0;i<count;i++)await fsp.writeFile(path.join(side,i+'.txt'),index?'old':'new',{flag:'wx'});
 }
 await service.setPair(sides);
 const decide=async()=>{
  const plan=await service.compare('');
  assert.ok(plan.complete);
  const ids=service.list(plan).rows.map(row=>row.id);
  return service.decide({...plan,ids,choice:'left'});
 };
 const preview=async()=>{
  const plan=await service.preview(await decide());
  assert.equal(plan.total,count);
  return plan.token;
 };
 return {dir,profile,service,sides,preview,decide,file:path.join(sides[1],'0.txt')};
}
async function restartAfterRename(parent){
 const {dir,profile,service,file,preview}=await fixture(parent,2);
 const journal=new OperationJournal(path.join(profile,'journal.json'));
 journal.begin('move',[{source:file,destination:path.join(dir,'unused')}]);
 const token=await preview();
 const rename=fsp.rename;
 fsp.rename=async(from,to)=>{
  await rename(from,to);
  // Exit this disposable child between atomic replacement and the applied event.
  if(path.dirname(to)===path.dirname(file)&&path.basename(from).startsWith('.bfs-zip-'))process.exit(73);
 };
 await service.apply(token);
 throw Error('Interruption point not reached');
}
if(require.main===module&&process.argv[2]==='--interrupt'){
 restartAfterRename(os.tmpdir()).catch(error=>{console.error(error);process.exitCode=1;});
}

async function probes(parent,check){
 await check('V02-local-policy',async()=>{
  for(const value of ['../file',String.raw`\\invalid.example\share\a`,String.raw`\\.\NUL`,String.raw`\\?\C:\a`])assert.throws(()=>assertLocalPath(value),/離線/);
  const {dir,file,service,sides}=await fixture(parent);
  const link=path.join(sides[0],'junction');
  await fsp.symlink(sides[1],link,process.platform==='win32'?'junction':'dir');
  try{
   assert.throws(()=>assertLocalPath(path.join(link,'0.txt')),/連結/);
   const scan=await service.compare('');
   assert.equal(scan.complete,false);
   await assert.rejects(service.preview(scan),/不完整/);
  }finally{await fsp.unlink(link);}
  await fsp.link(file,path.join(dir,'alias'));
  const scan=await service.compare('');
  assert.equal(scan.complete,false);
  assert.ok(scan.counts.blocked);
  await assert.rejects(service.preview(scan),/不完整/);
 });
 await check('V02-case-conflict',async()=>{
  const {sides,service}=await fixture(parent);
  for(const [i,side] of sides.entries())await fsp.rename(path.join(side,'0.txt'),path.join(side,i?'name.txt':'Name.txt'));
  const scan=await service.compare('');
  assert.deepEqual(service.list(scan).rows.map(x=>x.status),['type-conflict']);
 });
 await check('V02-readonly',async()=>{
  const {file,preview}=await fixture(parent);
  await fsp.chmod(file,0o444);
  try{await assert.rejects(preview(),/唯讀/);}finally{await fsp.chmod(file,0o644);}
  assert.equal(await fsp.readFile(file,'utf8'),'old');
 });
 for(const side of [0,1])await check('V02-replaced-'+(side?'target':'source'),async()=>{
  const {sides,service,preview,file}=await fixture(parent);
  const token=await preview(),changed=path.join(sides[side],'0.txt');
  const old=await fsp.stat(changed);
  await fsp.writeFile(changed,'ext');
  await fsp.utimes(changed,old.atime,old.mtime);
  const result=await service.apply(token);
  assert.equal(result.applied,0);
  assert.equal(result.status,'partial');
  assert.equal(await fsp.readFile(file,'utf8'),side?'ext':'old');
 });
 await check('V02-replace-undo-metadata',async()=>{
  const {service,preview,file,profile}=await fixture(parent);
  await fsp.utimes(file,1000000000,1000000000);
  const before=await fsp.stat(file),result=await service.apply(await preview());
  assert.equal(result.applied,1);
  assert.equal(await fsp.readFile(file,'utf8'),'new');
  const changed=await fsp.stat(file),restart=new FileCompare(profile);
  assert.equal(await restart.update.auditBackup(result.id),'完整');
  assert.equal((await restart.undo(result.id)).restored,1);
  assert.equal(await fsp.readFile(file,'utf8'),'old');
  const restored=await fsp.stat(file);
  return {replacementMtimePreserved:before.mtimeMs===changed.mtimeMs,restoredMtimePreserved:before.mtimeMs===restored.mtimeMs,restoredModeMatches:before.mode===restored.mode};
 });
 await check('V03-zero-space-preview',async()=>{
  const {service,decide,file}=await fixture(parent),plan=await decide();
  const statfs=fsp.statfs;
  try{
   fsp.statfs=async()=>({bavail:0n,bsize:4096n});
   await assert.rejects(service.preview(plan),/空間不足/);
  }finally{fsp.statfs=statfs;}
  assert.equal(service.prepared,null);
  assert.equal(await fsp.readFile(file,'utf8'),'old');
 });
 for(const stage of ['backup','temporary','restore'])await check('V03-ENOSPC-'+stage,async()=>{
  const {service,file,preview}=await fixture(parent),token=await preview();
  const applied=stage==='restore'?await service.apply(token):null;
  const copy=fsp.copyFile;
  let injected=false;
  try{
   fsp.copyFile=async(from,to,flags)=>{
    if(stage==='backup'?to.endsWith('.bak'):path.basename(to).startsWith(stage==='restore'?'.bfs-undo-':'.bfs-zip-')){
     injected=true;
     await fsp.writeFile(to,'x',{flag:'wx'});
     throw Object.assign(Error('ENOSPC fixture'),{code:'ENOSPC'});
    }
    return copy(from,to,flags);
   };
   const result=applied?await service.undo(applied.id):await service.apply(token);
   assert.ok(injected);
   assert.match(result.rows[0].error,/ENOSPC/);
   assert.equal(result.status,applied?'partial-undo':'partial');
   assert.equal(await fsp.readFile(file,'utf8'),applied?'new':'old');
   assert.deepEqual(await fsp.readdir(path.dirname(file)),['0.txt']);
   if(stage==='backup')assert.equal(await service.update.auditBackup(result.id),'異常');
  }finally{fsp.copyFile=copy;}
  if(applied){
   assert.equal((await service.undo(applied.id)).restored,1);
   assert.equal(await fsp.readFile(file,'utf8'),'old');
  }
 });
 await check('V03-busy-cancel-undo',async()=>{
  const {service,sides,preview,profile}=await fixture(parent,2);
  const token=await preview();
  service.update.progress=event=>{if(event.phase==='apply'&&event.current===1)service.cancel();};
  const pending=service.apply(token);
  await assert.rejects(service.apply(token),/正在執行/);
  const result=await pending;
  assert.equal(result.status,'canceled');
  assert.equal(result.applied,1);
  assert.equal(await fsp.readFile(path.join(sides[1],result.rows[1].relative),'utf8'),'old');
  const restart=new FileCompare(profile);
  assert.equal((await restart.undo(result.id)).restored,1);
  assert.equal(await fsp.readFile(path.join(sides[1],result.rows[0].relative),'utf8'),'old');
 });
 await check('V03-unsafe-undo',async()=>{
  const {service,preview,profile,sides}=await fixture(parent,2);
  const run=await service.apply(await preview());
  assert.equal(run.applied,2);
  const [changed,damaged]=run.rows;
  const target=row=>path.join(sides[1],row.relative);
  await fsp.writeFile(target(changed),'external');
  await fsp.writeFile(path.join(run.backupRoot,damaged.id+'.bak'),'bad');
  const restart=new FileCompare(profile);
  assert.equal(await restart.update.auditBackup(run.id),'異常');
  assert.equal((await restart.undo(run.id)).restored,0);
  assert.equal(await fsp.readFile(target(changed),'utf8'),'external');
  assert.equal(await fsp.readFile(target(damaged),'utf8'),'new');
 });
 await check('V03-interrupt-recover',async()=>{
  const tmp=await fsp.mkdtemp(path.join(parent,'child-'));
  const child=spawnSync(process.execPath,[__filename,'--interrupt'],{env:{...process.env,TEMP:tmp,TMP:tmp,TMPDIR:tmp},timeout:30000,encoding:'utf8'});
  assert.equal(child.status,73,child.stderr);
  const cases=(await fsp.readdir(tmp)).filter(name=>name.startsWith('case-'));
  assert.equal(cases.length,1);
  const dir=path.join(tmp,cases[0]),profile=path.join(dir,'profile');
  const restart=new FileCompare(profile),journal=new OperationJournal(path.join(profile,'journal.json'));
  journal.recover();journal.recover();
  assert.equal(journal.list()[0].state,'interrupted');
  const run=restart.state().runs[0],rows=restart.result(run.id).rows,file=path.join(dir,'right',rows[0].relative);
  assert.deepEqual(rows.map(row=>row.state),['writing','pending']);
  assert.equal(await fsp.readFile(file,'utf8'),'new');
  assert.equal(await fsp.readFile(path.join(dir,'right',rows[1].relative),'utf8'),'old');
  assert.equal(await restart.update.auditBackup(run.id),'完整');
  assert.equal((await restart.undo(run.id)).restored,1);
  assert.equal(await fsp.readFile(file,'utf8'),'old');
 });
}
module.exports={probes,fixture};
