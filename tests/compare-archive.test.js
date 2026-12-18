'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const JSZip=require('jszip'),delivery=require('../src/compare-delivery'),{FileCompare}=require('../src/file-compare-core');
async function setup(t){
 const base=await fs.mkdtemp(path.join(os.tmpdir(),'compare-archive-'));
 t.after(()=>fs.rm(base,{recursive:true,force:true}));
 const [left,right,folder,out,root]=['left.zip','right.zip','folder','out','profile'].map(n=>path.join(base,n));
 await fs.mkdir(folder);await fs.mkdir(out);
 await fs.writeFile(path.join(folder,'a.txt'),'old');
 for(const [file,name,value] of [[left,'release/a.txt','new'],[right,'a.txt','old']]){
  await fs.writeFile(file,await new JSZip().file(name,value).generateAsync({type:'nodebuffer'}));
 }
 const service=new FileCompare(root);
 service.setMode('archive');await service.setSource(0,left);await service.setSource(1,right);
 return {service,left,right,folder,out,root};
}
const opts=[{prefix:'release'}];
test('read-only archives map logical paths, review text, export reviewed ZIP and undo',async t=>{
 const {service,left,right,out}=await setup(t),original=await fs.readFile(left);
 const p=await service.compare('',opts),[row]=service.list(p).rows;
 assert.equal(row.relativePath,'a.txt');assert.equal(row.status,'different');
 assert.equal((await service.readReview(p.token,row.id,'left')).toString(),'new');
 assert.ok(!JSON.stringify(service.list(p)).includes(service.update.work));
 await assert.rejects(service.setOutput('right'));
 await assert.rejects(service.documentPath(p.token,row.id,'left'));
 const req=service.decide({...p,ids:[row.id],choice:'left'});
 const d=await delivery.prepare(service,{...req,from:'left',archive:true},out);
 const run=await delivery.apply(service,d.token);assert.equal(run.applied,3,JSON.stringify(run));
 const result=await JSZip.loadAsync(await fs.readFile(path.join(out,'changes.zip')),{checkCRC32:true});
 assert.equal(await result.file('a.txt').async('string'),'new');
 assert.equal(await service.update.auditBackup(run.id),'無需備份');
 assert.equal((await service.undo(run.id)).restored,3);
 assert.deepEqual(await fs.readFile(left),original);assert.ok(await fs.stat(right));
});
test('folder on either side, exclusions, independent output and changed archive protection',async t=>{
 const {service,folder,left,out}=await setup(t);
 await service.setSource(1,folder);assert.equal((await service.compare('a.txt',opts)).counts.different,undefined);
 service.swap();const p=await service.compare('',[{},...opts]),[row]=service.list(p).rows;
 const req=service.decide({...p,ids:[row.id],choice:'right'});
 await service.setOutput('new',folder);await assert.rejects(service.preview(req),/重疊/);
 await service.setOutput('new',out);const preview=await service.preview(req);
 await fs.appendFile(left,'external');const result=await service.apply(preview.token);
 assert.equal(result.applied,0);assert.deepEqual(await fs.readdir(out),[]);
});
test('archive root failures, traversal and CRC errors invalidate old plan',async t=>{
 const {service,left}=await setup(t);
 const p=await service.compare('',opts);
 await assert.rejects(service.compare('',[{prefix:'missing'}]));assert.throws(()=>service.list(p));
 await assert.rejects(service.compare('',[{prefix:'../bad'}]));
 const bytes=await fs.readFile(left);bytes[bytes.indexOf('new')]=65;await fs.writeFile(left,bytes);
 await assert.rejects(service.compare('',opts),/校驗/);
 await fs.writeFile(left,await new JSZip().file('../bad','x').generateAsync({type:'nodebuffer'}));
 await assert.rejects(service.compare());assert.equal(service.plan,null);
});
test('encrypted archive secrets are transient and wrong password fails closed',async t=>{
 const {service,left}=await setup(t);
 const {ZipWriter,Uint8ArrayWriter,TextReader}=require('@zip.js/zip.js');
 const password='archive-private',zip=new ZipWriter(new Uint8ArrayWriter(),{password,useWebWorkers:false});
 await zip.add('a.txt',new TextReader('new'));await fs.writeFile(left,await zip.close());
 await assert.rejects(service.compare('',[{password:'bad'}]));
 assert.equal((await service.compare('',[{password}])).counts.different,1);
 service.saveProfile('zip');assert.ok(!JSON.stringify(service.update.history).includes(password));
 await service.loadProfile('zip');await assert.rejects(service.compare(),/密碼/);
});
test('backup integrity check is read-only and detects damaged originals',async t=>{
 const {service,folder,out}=await setup(t);await fs.writeFile(path.join(out,'a.txt'),'target');
 service.setMode('folder');await service.setPair([folder,out]);
 const p=await service.compare(),[row]=service.list(p).rows;
 const req=service.decide({...p,ids:[row.id],choice:'left'});
 const result=await service.apply((await service.preview(req)).token);
 assert.equal(await service.update.auditBackup(result.id),'完整');
 await fs.writeFile(path.join(result.backupRoot,row.id+'.bak'),'damaged');
 assert.equal(await service.update.auditBackup(result.id),'異常');
 assert.equal(await fs.readFile(path.join(out,'a.txt'),'utf8'),'old');
});
test('archive configuration export preserves layout without review decisions, passwords or snapshots',()=>{
 const {createSettingsExport}=require('../src/settings-export'),{normalize}=require('../src/settings-model');
 const profile={paths:['one.zip','two.zip'],mode:'archive',name:'daily',exclude:'build'};
 const view={sourceWidth:410,width:36,tree:true,sort:'right',direction:'desc',profiles:[profile]};
 const exported=createSettingsExport({settings:{compareWorkspace:{...view,profiles:[{...profile,password:'secret',decision:'left',token:'private'}]}}},{},'1.195.0');
 assert.deepEqual(normalize(exported.settings).compareWorkspace,view);
});
test('archive scan consumes shared expansion and entry budgets before comparing',async t=>{
 const {service,left,right}=await setup(t);
 const archive=require('../src/compare-archive'),budget={bytes:4,count:3};
 await archive.scan(service,service.sources[0],{},budget,'',()=>{});
 assert.equal(budget.bytes,1);
 await assert.rejects(archive.scan(service,service.sources[1],{},budget,'',()=>{}),/上限/);
 assert.equal(service.plan,null);
});
test('approved archive output creates new files and never overwrites an existing destination',async t=>{
 const {service,out}=await setup(t);
 const p=await service.compare('',opts),[row]=service.list(p).rows;
 const req=service.decide({...p,ids:[row.id],choice:'left'});
 await service.setOutput('new',out);
 const result=await service.apply((await service.preview(req)).token);
 assert.equal(result.applied,1);assert.equal(await fs.readFile(path.join(out,'a.txt'),'utf8'),'new');
 const next=await service.compare('',opts);
 const again=service.decide({...next,ids:[service.list(next).rows[0].id],choice:'left'});
 await assert.rejects(service.preview(again),/已存在|已有/);
});
test('text worker merges archive members to independent output and profile mappings survive reload',async t=>{
 const {service,root,out}=await setup(t);
 service.saveProfile('roots','',['release','']);
 const reloaded=new FileCompare(root);
 await reloaded.loadProfile('roots');
 const saved=reloaded.profiles()[0];
 const p=await reloaded.compare('',saved.prefixes.map(prefix=>({prefix})));
 assert.deepEqual(reloaded.recent()[0].prefixes,['release','']);
 const [row]=reloaded.list(p).rows;
 const reviewed=await reloaded.stageReview({...p,id:row.id,choices:['both'],customText:'merged'});
 await reloaded.setOutput('new',out);
 const run=await reloaded.apply((await reloaded.preview(reviewed)).token);
 assert.equal(run.applied,1);assert.equal(await fs.readFile(path.join(out,'a.txt'),'utf8'),'merged');
});
test('tampered private ZIP member cannot be previewed or used for review',async t=>{
 const {service,out}=await setup(t);
 const p=await service.compare('',opts),[row]=service.list(p).rows;
 const req=service.decide({...p,ids:[row.id],choice:'left'});
 await service.setOutput('new',out);
 await fs.writeFile(service.plan.byId.get(row.id).left.file,'changed');
 await assert.rejects(service.preview(req),/暫存/);
 await assert.rejects(service.readReview(p.token,row.id,'left'),/暫存/);
 assert.deepEqual(await fs.readdir(out),[]);
});
test('archive reads use the current comparison cancellation after a stopped ZIP operation',async t=>{
 const {service}=await setup(t);
 await service.update.guard(async()=>{service.update.cancel();});
 assert.equal(service.update.canceled,true);
 assert.equal((await service.compare('',opts)).counts.different,1);
 service.progress=()=>service.cancel();
 await assert.rejects(service.compare('',opts),{code:'CANCELED'});
 service.progress=()=>{};
 assert.equal((await service.compare('',opts)).counts.different,1);
});

test('archive text review retains its 8 MiB limit independently of local preview',async t=>{
 const {service}=await setup(t);
 const plan=await service.compare('',opts);
 assert.equal(service.textLimit,8*1024**2);
 const row=service.plan.rows[0];
 const data=service.rowData({...row,right:{...row.right,size:service.textLimit+1}});
 assert.equal(data.canReview,false);
 assert.equal(data.textLimitMiB,8);
 assert.equal(service.list(plan).rows[0].canReview,true);
});
