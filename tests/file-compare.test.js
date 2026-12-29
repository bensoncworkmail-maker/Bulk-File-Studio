'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),fsp=fs.promises,path=require('node:path'),os=require('node:os');
const {FileCompare}=require('../src/file-compare-core'),{LIMITS}=require('../src/file-compare-source');
async function fixture(t,options={}){
 const temp=await fsp.mkdtemp(path.join(os.tmpdir(),'bfs-filecompare-'));t.after(()=>fsp.rm(temp,{recursive:true,force:true}));
 const root=path.join(temp,'profile'),left=path.join(temp,'left'),right=path.join(temp,'right'),output=path.join(temp,'output');for(const dir of [left,right,output])await fsp.mkdir(dir);
 const write=async(dir,relative,content)=>{const file=path.join(dir,relative);await fsp.mkdir(path.dirname(file),{recursive:true});await fsp.writeFile(file,content);return file;};
 const compare=new FileCompare(root,options);await compare.setPair([left,right]);
 const run=async(exclude='')=>{const plan=await compare.compare(exclude);return compare.list({token:plan.token});};
 const choose=(plan,ids,choice)=>compare.decide({token:plan.token,revision:plan.revision,ids,choice});
 return {temp,root,left,right,output,write,compare,run,choose};
}
test('P0 pairs identical, same-size different binary content, one-sided files, folders, and exclusions',async t=>{
 const {left,right,write,run}=await fixture(t);
 await write(left,'same.txt','same');await write(right,'same.txt','same');const l=await write(left,'different.bin',Buffer.from([0,2,3]));const r=await write(right,'different.bin',Buffer.from([0,2,4]));const time=new Date(1700000000000);fs.utimesSync(l,time,time);fs.utimesSync(r,time,time);
 await write(left,'only-left.txt','L');await write(right,'only-right.txt','R');await fsp.mkdir(path.join(left,'empty'));await write(left,'build/out.txt','ignored');await write(right,'build/old.txt','ignored');
 const plan=await run('build');assert.equal(plan.complete,true);assert.equal(plan.excluded,2);const states=Object.fromEntries(plan.rows.map(row=>[row.relativePath,row.status]));assert.deepEqual(states,{'different.bin':'different',empty:'left-only','only-left.txt':'left-only','only-right.txt':'right-only','same.txt':'same'});assert.equal(plan.selected,0);assert.ok(plan.rows.every(r=>r.decision==='skip'&&!r.left?.file&&!r.right?.hash));
});
test('shared updater previews, backs up, applies only chosen files and restores across restart',async t=>{
 const {left,right,root,write,run,compare,choose}=await fixture(t);await write(left,'a.txt','new');await write(right,'a.txt','old');await write(left,'sub/new.txt','new file');await write(right,'extra.txt','keep');
 let p=await run();p=choose(p,p.rows.map(r=>r.id),'left');const preview=await compare.preview(p);assert.equal(preview.total,2);assert.equal(preview.backupBytes,3);assert.equal(await fsp.readFile(path.join(right,'a.txt'),'utf8'),'old');
 const result=await compare.apply(preview.token);assert.equal(result.applied,2);assert.equal(await fsp.readFile(path.join(right,'a.txt'),'utf8'),'new');assert.equal(await fsp.readFile(path.join(right,'extra.txt'),'utf8'),'keep');assert.equal(fs.existsSync(path.join(right,'sub/new.txt')),true);
 const reopened=new FileCompare(root);assert.equal(reopened.state().runs[0].id,result.id);const restored=await reopened.undo(result.id);assert.equal(restored.restored,2);assert.equal(await fsp.readFile(path.join(right,'a.txt'),'utf8'),'old');assert.equal(fs.existsSync(path.join(right,'sub/new.txt')),false);assert.equal(await fsp.readFile(path.join(right,'extra.txt'),'utf8'),'keep');
});
test('new differences output never overwrites existing files or source paths',async t=>{
 const {left,right,output,write,compare,run,choose}=await fixture(t);await write(left,'a.txt','left');await write(right,'a.txt','right');await write(right,'right.txt','right only');let p=await run();p=choose(p,[p.rows.find(x=>x.relativePath==='right.txt').id],'right');await compare.setOutput('new',output);let preview=await compare.preview(p);assert.equal(preview.total,1);await compare.apply(preview.token);assert.equal(await fsp.readFile(path.join(output,'right.txt'),'utf8'),'right only');assert.equal(await fsp.readFile(path.join(left,'a.txt'),'utf8'),'left');
 p=await run();p=choose(p,[p.rows.find(x=>x.relativePath==='right.txt').id],'right');await assert.rejects(compare.preview(p),/已存在/);await compare.setOutput('new',left);await assert.rejects(compare.preview(p),/重疊/);
});
test('single files with different names support both output directions and explicitly preview the destination name',async t=>{
 const {left,right,write,compare}=await fixture(t);const a=await write(left,'first.pdf',Buffer.from([0,1])),b=await write(right,'second.pdf',Buffer.from([0,2]));await compare.setPair([a,b]);let p=await compare.compare('');let rows=compare.list({token:p.token}).rows;assert.equal(rows.length,1);assert.equal(rows[0].status,'different');p=compare.decide({token:p.token,revision:p.revision,ids:[rows[0].id],choice:'right'});await compare.setOutput('left');const preview=await compare.preview(p);assert.equal(preview.operations[0].destination,a);await compare.apply(preview.token);assert.deepEqual(await fsp.readFile(a),await fsp.readFile(b));
});
test('stale source, destination, decisions, swap and expiry block writes; independent external changes are preserved',async t=>{
 let clock=Date.now();const {left,right,write,run,choose,compare}=await fixture(t,{now:()=>clock});await write(left,'a.txt','new');await write(right,'a.txt','old');let p=await run();p=choose(p,p.rows.map(r=>r.id),'left');let preview=await compare.preview(p);await write(right,'a.txt','external');let result=await compare.apply(preview.token);assert.equal(result.applied,0);assert.equal(await fsp.readFile(path.join(right,'a.txt'),'utf8'),'external');
 p=await run();p=choose(p,p.rows.map(r=>r.id),'left');preview=await compare.preview(p);await write(left,'a.txt','modified source');result=await compare.apply(preview.token);assert.equal(result.applied,0);assert.equal(await fsp.readFile(path.join(right,'a.txt'),'utf8'),'external');
 p=await run();p=choose(p,p.rows.map(r=>r.id),'left');preview=await compare.preview(p);compare.swap();await assert.rejects(compare.apply(preview.token),/失效/);p=await run();p=choose(p,p.rows.map(r=>r.id),'left');clock+=31*60*1000;await assert.rejects(compare.preview(p),/失效/);
});
test('scan limits, hardlinks, symlinks, type/case conflicts, protected and overlapping roots are rejected safely',async t=>{
 const {left,right,root,write,run,compare,choose}=await fixture(t,{limits:{...LIMITS,entries:10}});await write(left,'collision','file');await write(right,'collision/sub.txt','child');let p=await run();assert.equal(p.rows.find(x=>x.relativePath==='collision').status,'type-conflict');assert.equal(p.rows.find(x=>x.relativePath==='collision/sub.txt').status,'blocked');await write(left,'Case.txt','a');await write(right,'case.txt','b');p=await run();assert.equal(p.rows.find(x=>x.relativePath==='Case.txt').status,'type-conflict');
 await fsp.symlink(path.join(right,'collision'),path.join(left,'linked'),'dir');p=await run();assert.equal(p.complete,false);assert.equal(p.rows.find(x=>x.relativePath==='linked').status,'blocked');await assert.rejects(compare.preview(p),/不完整/);await fsp.unlink(path.join(left,'linked'));
 const file=await write(left,'link-original.txt','data');await fsp.link(file,path.join(left,'hard.txt'));p=await run();assert.equal(p.complete,false);await fsp.unlink(path.join(left,'hard.txt'));
 for(let i=0;i<12;i++)await write(left,'x'+i+'.txt','x');p=await run();assert.equal(p.complete,false);assert.ok(p.rows.filter(x=>x.status==='left-only'||x.status==='right-only').length===0);await assert.rejects(compare.setSource(0,root),/應用程式資料/);await compare.setPair([right,path.join(right,'collision')]);await assert.rejects(compare.compare(''),/不得互相包含/);
});
test('undo preserves externally modified files and detects a damaged backup',async t=>{
 const {left,right,write,compare,run,choose}=await fixture(t);for(const name of ['a','b']){await write(left,name,'new');await write(right,name,'old');}let p=await run();p=choose(p,p.rows.map(r=>r.id),'left');const pre=await compare.preview(p);const result=await compare.apply(pre.token);await write(right,'a','external');const b=result.rows.find(x=>x.relative==='b');await fsp.writeFile(path.join(result.backupRoot,b.id+'.bak'),'bad');const restore=await compare.undo(result.id);assert.equal(restore.restored,0);assert.match(restore.rows.map(x=>x.error).join(' '),/備份/);assert.equal(await fsp.readFile(path.join(right,'a'),'utf8'),'external');assert.equal(await fsp.readFile(path.join(right,'b'),'utf8'),'new');
});
test('staged text review reuses the comparison worker, preserves target encoding, and does not write until apply',async t=>{
 const {left,right,write,compare,run}=await fixture(t);await write(left,'text.txt','left\r\n');const target=await write(right,'text.txt',Buffer.concat([Buffer.from([0xff,0xfe]),Buffer.from('right\r\n','utf16le')]));let p=await run();const row=p.rows[0],before=await fsp.readFile(target);let reviewed=await compare.stageReview({token:p.token,revision:p.revision,id:row.id,choices:['both'],customText:'left\nright\n'});assert.equal(reviewed.selected,1);assert.deepEqual(await fsp.readFile(target),before);const preview=await compare.preview(reviewed);assert.equal(preview.total,1);const result=await compare.apply(preview.token);assert.equal(result.applied,1);assert.deepEqual(await fsp.readFile(target),Buffer.concat([Buffer.from([0xff,0xfe]),Buffer.from('left\r\nright\r\n','utf16le')]));
});
test('profiles and recent comparisons persist configuration only, not decisions, snapshots or merge content',async t=>{
 const {left,right,root,write,compare,run,choose}=await fixture(t);await write(left,'a','L');await write(right,'a','R');let p=await run();choose(p,[p.rows[0].id],'left');compare.saveProfile('app','.git');const reopened=new FileCompare(root);assert.equal(reopened.state().plan,null);await reopened.loadProfile('app');assert.equal(reopened.state().exclude,'.git');assert.deepEqual(reopened.state().sources.map(x=>x.path),[left,right]);assert.equal(reopened.recent().length,1);const data=await fsp.readFile(path.join(root,'file-compare-updates','history.json'),'utf8');assert.doesNotMatch(data,/decision|token|password|review/);
});
test('read-only target and case collision in a new output are forbidden before any write',async t=>{
 const {left,right,output,write,compare,run,choose}=await fixture(t);await write(left,'a.txt','left');const dest=await write(right,'a.txt','right');await fsp.chmod(dest,0o444);let p=await run();p=choose(p,p.rows.map(r=>r.id),'left');await assert.rejects(compare.preview(p),/唯讀/);assert.equal(await fsp.readFile(dest,'utf8'),'right');await fsp.chmod(dest,0o644);p=await run();p=choose(p,p.rows.map(r=>r.id),'left');await write(output,'A.txt','keep');await compare.setOutput('new',output);await assert.rejects(compare.preview(p),/衝突/);assert.equal(await fsp.readFile(path.join(output,'A.txt'),'utf8'),'keep');
});

test('cancellation stops subsequent writes, preserves completed recovery records, and backup failure does not overwrite',async t=>{
 let compare;const fixtureResult=await fixture(t,{progress:value=>{if(value.phase==='apply'&&value.current===1)compare.cancel();}});compare=fixtureResult.compare;
 const {left,right,write,run,choose}=fixtureResult;for(const name of ['a.txt','b.txt']){await write(left,name,'new');await write(right,name,'old');}
 let p=await run();p=choose(p,p.rows.map(row=>row.id),'left');const pre=await compare.preview(p);const result=await compare.apply(pre.token);assert.equal(result.status,'canceled');assert.equal(result.applied,1);const restored=await compare.undo(result.id);assert.equal(restored.restored,1);assert.equal(await fsp.readFile(path.join(right,'a.txt'),'utf8'),'old');assert.equal(await fsp.readFile(path.join(right,'b.txt'),'utf8'),'old');
 p=await run();p=choose(p,p.rows.map(row=>row.id),'left');const next=await compare.preview(p);const runs=path.join(compare.update.root,'runs');await fsp.rename(runs,runs+'-backup');await fsp.writeFile(runs,'blocked directory');await assert.rejects(compare.apply(next.token));assert.equal(await fsp.readFile(path.join(right,'a.txt'),'utf8'),'old');assert.equal(await fsp.readFile(path.join(right,'b.txt'),'utf8'),'old');
});

test('batch decisions require exact revision and limit changes to the confirmed filter across pages',async t=>{
 const {left,right,write,compare,run}=await fixture(t);for(let i=0;i<105;i++){await write(left,'code-'+i+'.txt','L');await write(right,'code-'+i+'.txt','R');}await write(left,'other.sql','L');await write(right,'other.sql','R');const p=await run();assert.equal(p.rows.length,100);assert.throws(()=>compare.decide({token:p.token,ids:[p.rows[0].id],choice:'left'}),/版本/);const result=compare.decide({token:p.token,revision:p.revision,choice:'left',scopeKey:compare.list({token:p.token,...{query:'.txt',status:'different'}}).scopeKey,filter:{query:'.txt',status:'different'}});assert.equal(result.accepted,105);assert.equal(result.selected,105);assert.throws(()=>compare.decide({token:p.token,revision:p.revision,choice:'right',ids:[p.rows[0].id]}),/失效|變更/);const sql=compare.list({token:p.token,query:'.sql'});assert.equal(sql.rows[0].decision,'skip');
});

test('filtered tree preserves matching descendants through shared ancestors without expanding the batch scope',async t=>{
 const {left,right,write,compare,run}=await fixture(t);
 for(const dir of [left,right]){await write(dir,'shared/deep/equal.txt','same');await write(dir,'unchanged/same.txt','same');}
 await write(left,'shared/deep/changed.txt','L');await write(right,'shared/deep/changed.txt','R');await write(left,'shared/only.txt','L');
 await write(left,'direct.txt','L');await write(right,'direct.txt','R');
 const p=await run(),list=options=>compare.list({token:p.token,tree:true,...options}),names=options=>list(options).rows.map(r=>r.relativePath);
 for(const status of ['changes','different']){
  assert.deepEqual(names({status}),['direct.txt','shared']);assert.equal(list({status}).rows[1].status,'same');
  assert.deepEqual(names({status,scope:'shared'}),status==='changes'?['shared/deep','shared/only.txt']:['shared/deep']);
  assert.deepEqual(names({status,scope:'shared/deep'}),['shared/deep/changed.txt']);
 }
 assert.deepEqual(names({status:'left-only'}),['shared']);assert.deepEqual(names({status:'left-only',scope:'shared'}),['shared/only.txt']);
 assert.deepEqual(names({status:'different',query:'changed'}),['shared/deep/changed.txt']);
 assert.deepEqual(compare.list({token:p.token,status:'different'}).rows.map(r=>r.relativePath),['direct.txt','shared/deep/changed.txt']);
 const decision=compare.decide({token:p.token,revision:p.revision,choice:'left',scopeKey:compare.list({token:p.token,...{tree:true,status:'different'}}).scopeKey,filter:{tree:true,status:'different'}});
 assert.equal(decision.accepted,1);assert.equal(decision.skipped,1);
 assert.equal(list({status:'different',scope:'shared/deep'}).rows[0].decision,'skip');
 assert.equal(list({status:'different'}).rows.find(r=>r.relativePath==='direct.txt').decision,'left');
});
test('bounded folder batches preserve order, hashes and incomplete scan rules',async t=>{
 const {left,right,write,root}=await fixture(t);
 for(const name of ['10','2','1','folder/child','Z','a','b','c','d']){
  await write(left,name,name);await write(right,name,name==='a'?'A':name);
 }
 let reference;
 for(const concurrency of [1,2,4,8]){
  const service=new FileCompare(root,{concurrency});
  await service.setPair([left,right]);
  const result=await service.compare(),page=service.list(result);
  assert.equal(result.complete,true);assert.equal(result.counts.different,1);
  const actual=page.rows.map(row=>[row.relativePath,row.status]);
  reference??=actual;assert.deepEqual(actual,reference);
  for(const row of service.plan.rows)if(row.left.kind==='file')assert.match(row.left.hash,/^[0-9a-f]{64}$/);
 }
 const limited=new FileCompare(root,{concurrency:8,limits:{...LIMITS,total:3}});
 await limited.setPair([left,right]);const incomplete=await limited.compare();
 assert.equal(incomplete.complete,false);await assert.rejects(limited.preview(incomplete),/不完整/);
});
for(const width of [4,8])test('batch cancellation drains readers and permits retry at width '+width,async t=>{
 const {left,right,write,compare}=await fixture(t,width===4?{concurrency:4}:{});
 assert.equal(compare.concurrency,width);
 for(let i=0;i<12;i++)for(const dir of [left,right])await write(dir,String(i),'data');
 const original=fs.createReadStream;
 let active=0,peak=0,mode='cancel';
 t.mock.method(fs,'createReadStream',function(file,...args){
  const stream=original.call(fs,file,...args);
  active++;peak=Math.max(peak,active);
  stream.once('close',()=>active--);
  if(mode==='cancel'&&active===2)compare.cancel();
  if(mode==='error'&&path.basename(file)==='2')process.nextTick(()=>stream.destroy(Error('simulated read error')));
  return stream;
 });
 await assert.rejects(compare.compare(),{code:'CANCELED'});
 assert.equal(compare.plan,null);assert.equal(compare.busy,false);
 for(let i=0;i<100&&active;i++)await new Promise(resolve=>setTimeout(resolve,5));
 assert.equal(active,0);assert.ok(peak>=2&&peak<=width);
 mode='error';const failed=await compare.compare();assert.equal(failed.complete,false);
 assert.match(failed.errors.join(' '),/simulated read error/);
 mode='normal';assert.equal((await compare.compare()).counts.same,12);assert.equal(active,0);
});
test('benchmark uses median and nearest-rank p95',()=>{
 const {stats}=require('../build/compare-benchmark');
 assert.deepEqual(stats([8,1,4,2]),{min:1,median:3,p95:8,max:8});
 assert.equal(stats(Array.from({length:20},(_,i)=>i+1)).p95,19);
});
test('folder scans reject same-length replacements between enumeration and hashing',async t=>{
 const {compare,left,right,write}=await fixture(t);
 const file=await write(left,'a','abc');await write(right,'a','abc');
 const original=fsp.lstat;let replaced=false;
 t.mock.method(fsp,'lstat',async function(name,...args){
  const stat=await original.call(fsp,name,...args);
  if(name===file&&!replaced){
   replaced=true;await fsp.rename(file,file+'.old');await fsp.writeFile(file,'xyz');
  }
  return stat;
 });
 const result=await compare.compare();
 assert.equal(replaced,true);assert.equal(result.complete,false);assert.ok(result.counts.blocked);
 await assert.rejects(compare.preview(result),/不完整/);
});
test('folder scan checks file identity again after stream completion',async t=>{
 const {left,right,compare,write}=await fixture(t);
 const file=await write(left,'a','same');await write(right,'a','same');
 const original=fs.createReadStream;let changed=false;
 t.mock.method(fs,'createReadStream',function(name,...args){
  const stream=original.call(fs,name,...args);
  if(name===file)stream.once('end',()=>{fs.appendFileSync(file,'!');changed=true;});
  return stream;
 });
 const result=await compare.compare();
 assert.ok(changed);assert.equal(result.complete,false);assert.equal(result.counts.blocked,1);
 await assert.rejects(compare.preview(result),/不完整/);
});
test('scan still rejects hard links before opening a stream',async t=>{
 const {left,right,compare,write}=await fixture(t);
 const file=await write(left,'a','same');await fsp.link(file,path.join(right,'a'));
 const original=fs.createReadStream;let reads=0;
 t.mock.method(fs,'createReadStream',function(...args){reads++;return original.apply(fs,args);});
 const result=await compare.compare();
 assert.equal(result.complete,false);assert.equal(result.counts.blocked,1);assert.equal(reads,0);
});
test('difference navigation searches the sorted filtered view without changing decisions or drifting past the last difference',async t=>{
 const {compare,left,right,write}=await fixture(t);
 for(let i=0;i<315;i++){
  await write(left,String(i),'a');await write(right,String(i),[2,205].includes(i)?'b':'a');
 }
 const {token}=await compare.compare();
 const jump=(page,delta,id='',extra={})=>compare.list({token,page,jump:{delta,id},...extra});
 const first=jump(0,1),second=jump(0,1,first.differenceId);
 assert.equal(first.rows[2].id,first.differenceId);assert.equal(second.page,2);
 assert.equal(second.rows[5].id,second.differenceId);
 assert.equal(jump(2,-1,second.differenceId).differenceId,first.differenceId);
 assert.equal(jump(0,1,'',{direction:'desc'}).differenceId,second.differenceId);
 const end=jump(2,1,second.differenceId);
 assert.equal(end.page,2);assert.equal(end.differenceId,'');
 assert.equal(jump(0,-1,first.differenceId).differenceId,'');
 assert.equal(jump(0,1,'',{status:'same'}).differenceId,'');
 assert.equal(jump(0,1,'',{query:'205'}).differenceId,second.differenceId);
 assert.equal(compare.list({token}).selected,0);
 assert.throws(()=>jump(0,0),/導覽/);
});

test('filtered decisions bind scope and revision, preserve drafts and require individual replacement',async t=>{
 const {left,right,write,compare,run}=await fixture(t);
 for(const name of ['a','b','c']){await write(left,name,'L');await write(right,name,'R');}
 const p=await run(),id=p.rows[1].id;
 const staged=await compare.stageReview({...p,id,choices:['both'],customText:'manual'});
 const preview=await compare.preview(staged),filter={query:'a'},one=compare.list({...staged,...filter});
 const request={...staged,filter,scopeKey:one.scopeKey,choice:'left'};
 for(const change of [{query:'c'},{query:''},{query:'a',tree:true},{query:'a',status:'different'}])
  assert.throws(()=>compare.decide({...request,filter:change}),/範圍/);
 assert.throws(()=>compare.decide({...request,scopeKey:p.scopeKey}),/範圍/);
 const all={...staged,filter:{},scopeKey:compare.list(staged).scopeKey,choice:'left'};
 assert.deepEqual(compare.decisionRows(all).counts,{accepted:2,skipped:1,protectedCount:1});
 assert.throws(()=>compare.decide({...all,replaceMerge:true}),/逐項/);
 assert.equal(compare.decide({...staged,ids:[id],choice:'skip'}).accepted,0);
 assert.equal(compare.preparedPlan(preview.token).token,preview.token);
 let result=compare.decide(all);
 assert.throws(()=>compare.preparedPlan(preview.token));
 assert.throws(()=>compare.decide(all),/變更/);
 for(const choice of ['right','skip']){
  result=compare.decide({...result,ids:p.rows.map(r=>r.id),choice});
  assert.equal(result.protectedCount,1);
  assert.equal(compare.plan.byId.get(id).review.text,'manual');
  assert.deepEqual(compare.list(result).rows.map(r=>r.decision),[choice,'merge',choice]);
 }
 compare.decide({...result,ids:[id],choice:'skip',replaceMerge:true});
 assert.equal(compare.plan.byId.get(id).review,undefined);
 assert.equal(await fsp.readFile(path.join(right,'b'),'utf8'),'R');
});

test('large local entries lock the complete plan across filters, staging, delivery and preview until a fresh scan',async t=>{
 const {left,right,output,write,compare,run,choose}=await fixture(t,{limits:{...LIMITS,file:4},localScanLimits:{...LIMITS,file:8}});
 const a=await write(left,'big','12345678'),b=await write(right,'big','12345679');
 await write(left,'small','left');await write(right,'small','r');
 const p=await run();
 assert.equal(p.complete,true);assert.equal(p.readOnly,true);assert.equal(p.largeFiles,1);
 assert.equal(p.counts.different,2);assert.equal(p.rows.find(r=>r.relativePath==='big').large,true);
 const filtered=compare.list({token:p.token,query:'small'}),id=filtered.rows[0].id;
 assert.equal(filtered.readOnly,true);assert.equal(filtered.rows[0].canReview,false);
 assert.throws(()=>choose(p,[id],'left'),/唯讀/);
 assert.throws(()=>compare.decisionRows({...p,filter:{query:'small'},choice:'left',scopeKey:filtered.scopeKey}),/唯讀/);
 await assert.rejects(compare.stageReview({...p,id,choices:['both']}),/唯讀/);
 await assert.rejects(compare.preview(p),/唯讀/);
 await assert.rejects(require('../src/compare-delivery').prepare(compare,{...p,from:'left',archive:true},output),/唯讀/);
 assert.deepEqual(await fsp.readdir(output),[]);assert.equal(compare.summary().selected,0);
 const next=await run('big');
 assert.equal(next.readOnly,false);assert.equal(next.excluded,2);
 const preview=await compare.preview(choose(next,[next.rows[0].id],'left'));
 await compare.setPair([a,b]);assert.equal((await run()).readOnly,true);
 await assert.rejects(compare.apply(preview.token),/失效/);
 assert.equal(await fsp.readFile(b,'utf8'),'12345679');
 await fsp.appendFile(a,'x');
 const blocked=await run();assert.equal(blocked.complete,false);assert.equal(blocked.counts.blocked,1);
});

test('local 1 GiB updates preserve separate ZIP and total budgets',async t=>{
 const {compare,left,right,write}=await fixture(t);
 assert.equal(compare.localScanLimits.file,1024**3);assert.equal(compare.localScanLimits.total,4*1024**3);
 assert.equal(compare.update.limits.file,1024**3);
 assert.equal(compare.writeLimit,1024**3);
 compare.setMode('archive');
 assert.equal(compare.writeLimit,512*1024**2);
 assert.equal(require('../src/zip-update').LIMITS.file,128*1024**2);
 await compare.setPair([left,right]);
 assert.equal(compare.writeLimit,1024**3);
 const a=await write(left,'big','12345');await write(right,'big','12345');
 compare.localScanLimits={...LIMITS,file:8,total:4};
 const plan=await compare.compare();assert.equal(plan.complete,false);assert.match(plan.errors[0],/總大小/);
 const source=require('../src/file-compare-source'),archive=require('../src/compare-archive');
 const item=await source.inspect(left,'folder',compare.root);
 const scan=await archive.scan({mode:'archive',root:compare.root,limits:{...LIMITS,file:4},localScanLimits:{...LIMITS,file:8}},item,{},{} ,'',()=>{});
 assert.equal(scan.complete,false);assert.match(scan.errors[0],/大小限制/);
 await assert.rejects(source.verifiedFile(a,compare.root,()=>{},4),/過大/);
});

for(const scenario of ['cancel','timeout','change'])test('large read-only scan stops safely on '+scenario,async t=>{
 const {compare,left,right,write}=await fixture(t,{limits:{...LIMITS,file:4},localScanLimits:{...LIMITS,file:2**20}});
 const file=await write(left,'a',Buffer.alloc(2**18));await write(right,'a',Buffer.alloc(2**18));
 const original=fs.createReadStream;
 let started=false,offset=0;
 const now=Date.now;
 t.mock.method(Date,'now',()=>now()+offset);
 t.mock.method(fs,'createReadStream',function(name,...args){
  const stream=original.call(fs,name,...args);
  if(name===file&&!started)stream.once('data',()=>{
   started=true;
   if(scenario==='cancel')compare.cancel();
   if(scenario==='timeout')offset=LIMITS.scanMs+1;
   if(scenario==='change')fs.appendFileSync(file,'!');
  });
  return stream;
 });
 if(scenario==='change'){
  const p=await compare.compare();assert.equal(p.complete,false);assert.equal(p.counts.blocked,1);
  await assert.rejects(compare.preview(p),/唯讀|不完整/);
 }else{
  await assert.rejects(compare.compare(),{code:'CANCELED'});assert.equal(compare.plan,null);
 }
 offset=0;assert.ok(started);assert.equal(compare.busy,false);
 await fsp.rename(file,file+'.closed');
 assert.equal((await compare.compare()).complete,true);
});

test('shared volume needs space for backup and replacement together, and rejects a stale preview after failure',async t=>{
 const {left,right,write,compare,run,choose}=await fixture(t);
 await write(left,'file','new!');const dest=await write(right,'file','old!');
 const p=await run(),selection=choose(p,[p.rows[0].id],'left');
 const preview=await compare.preview(selection);
 assert.equal(preview.backupBytes,4);assert.equal(preview.writeBytes,4);
 t.mock.method(fsp,'statfs',async()=>({bavail:7n,bsize:1n}));
 await assert.rejects(compare.preview(selection),/空間不足/);
 await assert.rejects(compare.apply(preview.token),/失效/);
 assert.equal(await fsp.readFile(dest,'utf8'),'old!');
});

test('local text review reads 64 MiB but rejects staging on either side and preserves originals',async t=>{
 const {compare,write,left,right,run}=await fixture(t);
 const {maxBytes,previewBytes}=require('../src/text-compare-ipc');
 assert.equal(previewBytes,64*1024**2);
 const file=await write(right,'query.sql',Buffer.alloc(previewBytes,65));
 await write(left,'query.sql','small');
 const p=await run(),id=p.rows[0].id;
 assert.equal(p.rows[0].canReview,true);
 assert.equal(p.rows[0].textReadOnly,true);
 assert.equal((await compare.readReview(p.token,id,'right')).length,previewBytes);
 await assert.rejects(compare.stageReview({...p,id,choices:[],whole:'incoming',customText:'replace'}),/唯讀/);
 assert.equal(compare.summary().selected,0);
 assert.equal((await fsp.stat(file)).size,previewBytes);
 await fsp.appendFile(file,'x');
 await assert.rejects(compare.readReview(p.token,id,'right'),/變更/);
 const blocked=await run();
 assert.equal(blocked.rows[0].canReview,false);
 assert.equal(blocked.rows[0].textLimitMiB,64);
 await assert.rejects(compare.readReview(blocked.token,blocked.rows[0].id,'right'),/64 MiB/);
 assert.equal(maxBytes,8*1024**2);
});

test('space exhausted after preview blocks apply and consumes the preview',async t=>{
 const {left,right,write,run,choose,compare}=await fixture(t);
 await write(left,'x','new');const dest=await write(right,'x','old');
 const p=await run(),preview=await compare.preview(choose(p,[p.rows[0].id],'left'));
 const statfs=fsp.statfs;
 try{
  fsp.statfs=async()=>({bavail:0n,bsize:4096n});
  await assert.rejects(compare.apply(preview.token),/空間不足/);
 }finally{fsp.statfs=statfs;}
 assert.equal(await fsp.readFile(dest,'utf8'),'old');
 await assert.rejects(compare.apply(preview.token),/失效/);
});

test('merged text must remain editable after target encoding and newline conversion, including delivery',async t=>{
 const {left,right,output,write,compare,run}=await fixture(t);
 const delivery=require('../src/compare-delivery');
 await write(left,'a.sql','left\n');
 const before=Buffer.concat([Buffer.from([255,254]),Buffer.from('right\r\n','utf16le')]);
 const target=await write(right,'a.sql',before);
 let p=await run();const id=p.rows[0].id;
 for(const [customText,error] of [['x'.repeat(65537),/65,536/],['x'.repeat(65535)+'\n',/65,536/],['x\n'.repeat(50001),/50,000/],['a\u0007b',/控制字元/],[('x'.repeat(65534)+'\n').repeat(64),/8 MiB/]]){
  p=await compare.stageReview({...p,id,choices:['both'],customText});
  await assert.rejects(compare.preview(p),error);
  await assert.rejects(delivery.prepare(compare,{...p,from:'left',archive:true},output),error);
  assert.deepEqual(await fsp.readdir(output),[]);
  assert.deepEqual(await fsp.readFile(target),before);
 }
 const customText='中'.repeat(65534)+'\n'+'文\n'.repeat(49999);
 p=await compare.stageReview({...p,id,choices:['both'],customText});
 const bundle=await delivery.prepare(compare,{...p,from:'left',archive:true},output);
 assert.equal(bundle.count,1);
 const result=await compare.apply((await compare.preview(p)).token);
 assert.equal(result.applied,1);
 assert.deepEqual(await fsp.readFile(target),Buffer.concat([Buffer.from([255,254]),Buffer.from(customText.replaceAll('\n','\r\n'),'utf16le')]));
 assert.equal((await compare.undo(result.id)).restored,1);
 assert.deepEqual(await fsp.readFile(target),before);
});

test('keeping both valid blocks cannot produce a merged file over the editable line limit',async t=>{
 const {left,right,write,compare,run}=await fixture(t);
 const common='same\n'.repeat(49999);
 await write(left,'a.sql',common+'left\n');await write(right,'a.sql',common+'right\n');
 const p=await run();
 const staged=await compare.stageReview({...p,id:p.rows[0].id,choices:['both']});
 await assert.rejects(compare.preview(staged),/50,000/);
});

test('quick reads through the last byte, basic never asserts equality, both require a new full plan',async t=>{
 const {left,right,output,write,compare}=await fixture(t);
 for(const [name,pos] of [['same',-1],['first',0],['middle',65536],['last',131074]]){
  const bytes=Buffer.alloc(131075),a=await write(left,name,bytes);
  if(pos>=0)bytes[pos]=1;
  const b=await write(right,name,bytes);
  for(const file of [a,b])await fsp.utimes(file,1700000000,1700000000);
 }
 for(const side of [left,right])await write(side,'empty','');
 await write(left,'short','x');await write(right,'short','xx');await write(left,'extra','x');
 for(const method of ['basic','quick']){
  const p=await compare.compare('',[],method),{rows}=compare.list(p);
  assert.ok(p.readOnly&&p.complete);
  const row=rows.find(r=>r.relativePath==='last');
  if(method==='basic'){
   assert.deepEqual(p.counts,{unverified:6,'left-only':1});
   assert.match(row.basis,/相同/);
   assert.match(rows.find(r=>r.relativePath==='short').basis,/大小不同/);
  }else assert.deepEqual(p.counts,{same:2,different:4,'left-only':1});
  assert.throws(()=>compare.decide({...p,ids:[row.id],choice:'left'}),/完整比較/);
  await assert.rejects(compare.stageReview({...p,id:row.id,choices:['both']}),/完整比較/);
  await assert.rejects(compare.preview(p),/完整比較/);
  await assert.rejects(require('../src/compare-delivery').prepare(compare,{...p,from:'left',archive:true},output),/完整比較/);
  const full=await compare.compare();
  assert.equal(full.readOnly,false);assert.equal(full.selected,0);
  assert.deepEqual(full.counts,{same:2,different:4,'left-only':1});
  assert.throws(()=>compare.list(p),/失效/);
 }
 await assert.rejects(compare.compare('',[],'other'),/無效比較方式/);
});

test('quick comparison blocks replacement after enumeration, honors cancellation and releases handles',async t=>{
 let action;
 const {left,right,compare,write}=await fixture(t,{progress:p=>{if(p.name==='快速比較內容')action?.();}});
 const a=await write(left,'a',Buffer.alloc(150000)),b=await write(right,'b',Buffer.alloc(150000));
 await compare.setPair([a,b]);
 action=()=>fs.writeFileSync(a,'new');
 const changed=await compare.compare('',[],'quick');
 assert.equal(changed.complete,false);assert.equal(changed.counts.blocked,1);
 action=()=>compare.cancel();
 await assert.rejects(compare.compare('',[],'quick'),/取消/);
 assert.equal(compare.plan,null);
 action=null;
 await fsp.writeFile(a,Buffer.alloc(150000));
 assert.equal((await compare.compare('',[],'quick')).counts.same,1);
 await fsp.rename(a,a+'.moved');await fsp.rename(b,b+'.moved');
});

test('quick checks short reads, early exit, read errors and cancellation with both handles open',async t=>{
 const {left,right,write,compare}=await fixture(t);
 const a=await write(left,'a',Buffer.alloc(131072)),b=await write(right,'b',Buffer.alloc(131072));
 await compare.setPair([a,b]);
 const original=fsp.open;
 let fault='',opened=0,read=0,closed=0;
 t.mock.method(fsp,'open',async(file,...args)=>{
  const handle=await original(file,...args);
  if(file!==a&&file!==b)return handle;
  opened++;
  return {
   stat:opts=>handle.stat(opts),
   close:async()=>{await handle.close();closed++;},
   read:async(buffer,start,length,position)=>{
    if(fault==='cancel')compare.cancel();
    if(fault==='error')throw Error('simulated read failure');
    const r=await handle.read(buffer,start,Math.min(length,8192),position);
    read+=r.bytesRead;return r;
   }
  };
 });
 const run=()=>compare.compare('',[],'quick');
 assert.equal((await run()).counts.same,1);assert.equal(read,262144);
 const changed=Buffer.alloc(131072);changed[0]=1;await fsp.writeFile(b,changed);
 read=0;assert.equal((await run()).counts.different,1);assert.equal(read,131072);
 fault='error';const result=await run();assert.equal(result.complete,false);assert.equal(result.counts.blocked,1);
 fault='cancel';await assert.rejects(run(),/取消/);
 assert.equal(opened,8);assert.equal(closed,opened);
});

test('phase4 two-way preview shows sources, applies only explicit choices and restores both journals',async t=>{
 const {root,left,right,write,run,choose,compare}=await fixture(t);
 await write(left,'add-l','1');await write(right,'add-r','2');await write(left,'skip','preserve');
 for(const dir of [left,right])for(const file of ['a','b'])await write(dir,file,dir===left?'L':'R');
 const first=await run(),ids=names=>first.rows.filter(r=>names.includes(r.relativePath)).map(r=>r.id);
 let plan=choose(first,ids(['a','add-l']),'left');plan=choose(plan,ids(['b','add-r']),'right');
 const pre=await compare.preview({...plan,bidirectional:true});
 assert.equal(pre.total,4);assert.equal(pre.backupBytes,2);
 assert.ok(pre.operations.some(r=>r.from.includes(path.join(left,'a'))&&r.destination===path.join(right,'a')));
 assert.equal(fs.existsSync(path.join(right,'add-l')),false);
 const done=await compare.apply(pre.token);assert.equal(done.status,'completed');assert.equal(done.runIds.length,2);
 for(const dir of [left,right])for(const [name,value] of Object.entries({a:'L',b:'R','add-l':'1','add-r':'2'}))assert.equal(fs.readFileSync(path.join(dir,name),'utf8'),value);
 assert.ok(!fs.existsSync(path.join(right,'skip')));
 const restarted=new FileCompare(root);
 for(const id of done.runIds)assert.equal((await restarted.undo(id)).restored,2);
 assert.equal(fs.readFileSync(path.join(right,'a'),'utf8'),'R');assert.equal(fs.readFileSync(path.join(left,'b'),'utf8'),'L');
 assert.ok(!fs.existsSync(path.join(right,'add-l'))&&!fs.existsSync(path.join(left,'add-r')));
});
test('phase4 stale second direction prevents the first write and incomplete or read-only scans cannot sync',async t=>{
 const {left,right,write,run,choose,compare}=await fixture(t,{limits:{...LIMITS,entries:2}});
 await write(left,'a','L');await write(right,'b','R');
 const first=await run();let p=choose(first,first.rows.map(r=>r.id),'left');p=choose(p,first.rows.map(r=>r.id),'right');
 const pre=await compare.preview({...p,bidirectional:true});await write(right,'b','changed');
 await assert.rejects(compare.apply(pre.token),/變更/);assert.ok(!fs.existsSync(path.join(right,'a')));
 for(const method of ['basic','quick'])await assert.rejects(compare.preview({...await compare.compare('',[],method),bidirectional:true}),/完整比較/);
 await write(left,'c','c');await write(left,'d','d');await assert.rejects(compare.preview({...await run(),bidirectional:true}),/不完整/);
 await compare.setPair([right,right]);await assert.rejects(compare.preview({...await run(),bidirectional:true}),/重疊/);
});
for(const failure of ['cancel','partial'])test('phase4 stops between directions on '+failure+' and keeps a restorable journal',async t=>{
 let changed=false;
 const {compare,left,right,write,run,choose}=await fixture(t,{progress:e=>{
  if(e.phase==='apply'&&!changed){
   changed=true;
   if(failure==='cancel')compare.cancel();else fs.writeFileSync(path.join(right,'b'),'changed');
  }
 }});
 await write(left,'a','L');await write(right,'b','R');
 const first=await run(),ids=first.rows.map(r=>r.id);
 const plan=choose(choose(first,ids,'left'),ids,'right');
 const pre=await compare.preview({...plan,bidirectional:true}),done=await compare.apply(pre.token);
 assert.equal(done.applied,1);assert.equal(done.status,failure==='cancel'?'canceled':'partial');
 assert.ok(!fs.existsSync(path.join(left,'b')));assert.equal((await compare.undo(done.runIds[0])).restored,1);
});
test('phase4 duplicates hash only repeated sizes, compare empty and cross-folder files and leave decisions intact',async t=>{
 const {compare,left,right,write,run}=await fixture(t);
 for(const dir of [left,right])await write(dir,'empty','');
 await write(left,'a','abc');await write(right,'sub/b','abc');await write(right,'c','xyz');await write(right,'single','z');await write(left,'skip.tmp','abc');
 const plan=await run();
 const result=await compare.duplicates('*.tmp');
 assert.equal(result.count,6);assert.equal(result.hashed,5);assert.equal(result.groups.length,2);
 assert.deepEqual(result.groups.map(x=>x.paths.length),[2,2]);
 assert.ok(result.groups.every(g=>/^[a-f0-9]{64}$/.test(g.hash)));
 assert.equal(compare.summary().token,plan.token);assert.ok(fs.existsSync(path.join(left,'a')));
 await compare.setPair([right]);assert.equal((await compare.duplicates()).groups.length,0);
 await compare.setPair([right,path.join(right,'sub')]);await assert.rejects(compare.duplicates(),/重疊/);
});
test('phase4 duplicates reject links, changed files and cancellation without returning partial results',async t=>{
 let action='change';
 const {compare,left,right,write}=await fixture(t,{progress:()=>{
  if(action==='change')fs.writeFileSync(path.join(left,'a'),'changed');
  if(action==='cancel')compare.cancel();
 }});
 const a=await write(left,'a','abc');await write(right,'b','abc');
 await assert.rejects(compare.duplicates(),/變更/);
 action='cancel';await write(left,'a','abc');await assert.rejects(compare.duplicates(),/取消/);
 action='link';await fsp.link(a,path.join(right,'hard'));await assert.rejects(compare.duplicates(),/不完整/);
 assert.equal(compare.busy,false);
});

test('FC tree, file-only totals, explicit skip and filtered decisions are revision-bound',async t=>{
 const {compare:c,left,right,write,run}=await fixture(t);
 await write(left,'src/lib/2.js','AA');await write(right,'src/lib/2.js','BB');
 await write(left,'src/lib/10.js','A');await write(right,'doc.md','rr');
 const {token}=await run(),list=(advanced={},other={})=>c.list({token,tree:true,advanced,...other});
 const root=list();
 assert.equal(root.files,3);
 assert.equal(list({compact:true}).rows[0].compactName,'src/lib');
 assert.equal(list({compact:true,expanded:['src/lib']}).rows.length,4);
 assert.equal(root.rows[0].folderInfo.diffs,2);
 const all=list({expanded:['*']});
 assert.deepEqual(all.rows.map(r=>r.relativePath),['src','src/lib','src/lib/2.js','src/lib/10.js','doc.md']);
 const f={ext:'.js',min:'0.001',states:['different']};
 const filtered=list(f,{tree:false});assert.equal(filtered.filtered,1);
 const cmd={token,revision:filtered.revision,choice:'left',filter:{advanced:f},scopeKey:filtered.scopeKey};
 assert.throws(()=>c.decide({...cmd,filter:{advanced:{}}}),/篩選/);
 c.decide(cmd);assert.throws(()=>c.decide(cmd));
 const hidden=list({ext:'md'});assert.equal(hidden.outside,1);assert.equal(hidden.outsideWrites,1);assert.deepEqual(hidden.writes,{left:0,right:1,new:1});
 const mark=c.decide({token,revision:hidden.revision,choice:'skip',ids:[hidden.rows[0].id]});
 assert.equal(mark.skips,1);assert.equal(list({},{status:'decided',tree:false}).filtered,2);
 const undo=c.revert({token,revision:mark.revision,redo:false});assert.equal(undo.skips,0);
 const redo=c.revert({token,revision:undo.revision,redo:true});assert.equal(redo.skips,1);
 c.decide({token,revision:redo.revision,choice:'clear',ids:[hidden.rows[0].id]});
 assert.equal(list().skips,0);
});
test('FC atomic pair replacement, preview search, undo invalidation and swap target reset',async t=>{
 const {compare:c,left,right,write,run,choose,output}=await fixture(t);
 await write(left,'a','1');await write(left,'b','2');await write(right,'b','3');
 await assert.rejects(c.replaceSources([right,path.join(right,'missing')]));
 assert.deepEqual(c.state().sources.map(s=>s.path),[left,right]);
 const first=await run(),p=choose(first,first.rows.map(r=>r.id),'left');
 const preview=await c.preview(p);
 assert.equal(preview.added,1);assert.equal(preview.total,2);
 assert.equal(c.previewPage(preview.token,0,'','覆寫').total,1);
 assert.equal(c.previewPage(preview.token,0,'no-match').total,0);
 c.revert({...p,redo:false});
 await assert.rejects(c.apply(preview.token));
 await c.setOutput('new',output);c.swap();
 assert.equal(c.state().outputFolder,'');assert.equal(c.state().plan,null);
});

test('FD66–115 shared patterns, physical paths and preview isolation',async t=>{
 const {compile,preview}=require('../src/compare-exclusions');
 const {compare:c,write,left,right,run,choose}=await fixture(t);
 for(const [rule,name,expected] of [
  ['**/bin/**','a/bin/file',true],['**/bin/**','bin/file',true],['*.js','src/file.js',false],
  ['**/cache/?a','app/cache/xxa',false],['**/cache/?a','cache/ba',true],['**/.git/**','.gitignore',false],
  ['**/dist/**','a/dist',false],['src/**/test*','src/temp/test1',true]
 ])assert.equal(compile(rule)[0].matches(name),expected,rule);
 assert.throws(()=>compile('../private'));assert.throws(()=>compile('C:/private'));
 assert.throws(()=>compile('z'.repeat(12001)));assert.throws(()=>compile(Array.from({length:101},(_,i)=>i+'.js').join('\n')));
 await write(left,'app/bin/a.log','AB');await write(right,'app/bin/a.log','ABC');
 await write(left,'b.log','B');await write(right,'c.js','C');
 const p=await run(),item=p.rows.find(r=>r.relativePath==='b.log');choose(p,[item.id],'left');
 const before=c.summary(),proposal=await c.preview(before);
 const exclude='**/bin/**\n**/*.log\n**/*.log';
 const result=await c.guard(()=>preview(c,{exclude}));
 assert.deepEqual([result.hits,result.folders,result.files,result.left,result.right],[2,1,3,3,3]);
 assert.deepEqual(result.stats.map(x=>x.count),[1,2]);
 assert.equal(result.rows[0].name.startsWith('/'),false);
 assert.deepEqual(c.summary(),before);assert.equal(c.preparedPlan(proposal.token).token,proposal.token);
 const actual=await run(exclude);
 assert.equal(actual.files,1);assert.throws(()=>c.preparedPlan(proposal.token));
});
test('FD100 ZIP preview respects archive roots and cleans only its own private stage',async t=>{
 const {compare:c,write,left,right}=await fixture(t);
 const z=new (require('jszip'))();z.file('bundle/.git/log','private');z.file('bundle/tool.js','JS');
 const zip=await write(left,'input.zip',await z.generateAsync({type:'nodebuffer'}));
 await write(right,'.git/log','local');await c.setMode('archive');await c.setSource(0,zip);await c.setSource(1,right);
 const archives=[{prefix:'bundle'},{}],exclude='**/.git/**';
 const p=await c.compare('',archives),stage=[...c.stages];
 const result=await c.guard(()=>require('../src/compare-exclusions').preview(c,{exclude,archives}));
 assert.equal(result.hits,1);assert.equal(result.left+result.right,12);
 assert.deepEqual([...c.stages],stage);assert.ok(stage.every(dir=>fs.existsSync(dir)));
 assert.equal(c.get(p.token).revision,0);
 const next=await c.compare(exclude,archives);assert.equal(next.files,1);
});
test('FD41–50 file and folder totals, selection eligibility and blocked descendants',async t=>{
 const {compare:c,write,left,right,run}=await fixture(t);
 for(let i=0;i<149;i++){
  if(i<136)await write(left,'helpers/'+i,'x');
  await write(right,'helpers/'+i,i<16?'z':'x');
 }
 const p=await run();assert.equal(p.files,149);assert.equal(p.total,150);assert.equal(p.rows.length,100);
 const result=c.list({token:p.token,tree:false,advanced:{}});
 assert.equal(result.differences,29);assert.equal(result.rows[0].folderInfo.diffs,29);
 const ids=c.plan.rows.map(r=>r.id);
 for(const [choice,n] of [['left',16],['right',29],['skip',29],['clear',0]])
  assert.equal(c.decisionRows({...p,ids,choice}).counts.accepted,n);
 const basic=await c.compare('',[],'basic');assert.equal(c.list({token:basic.token}).rows[0].folderInfo.unknown,136);
});
test('FD176–180 ASAR stays binary and a change after scan blocks preview',async t=>{
 const {left,right,compare:c,write,run,choose}=await fixture(t);
 const file=await write(left,'app.asar','left');await write(right,'app.asar','right');
 const result=await run();assert.equal(result.rows.length,1);assert.equal(result.rows[0].canReview,false);
 choose(result,[result.rows[0].id],'left');await fsp.writeFile(file,'changed');
 await assert.rejects(c.preview(c.summary()),/變更|重新/);
 assert.equal(await fsp.readFile(path.join(right,'app.asar'),'utf8'),'right');
});
test('FD211 recent sources are optional and disabling does not erase existing history',async t=>{
 const {compare,left,write}=await fixture(t);
 await write(left,'keep.txt','local');
 await compare.compare('',[],'full',false);
 assert.equal(compare.recent().length,0);
 await compare.compare('*.tmp');
 await compare.compare('*.old',[],'full',false);
 assert.deepEqual(compare.recent().map(r=>r.exclude),['*.tmp']);
});
test('FD15 interactive comparison and exclusion preview reject identical or nested roots, keeping distinct ZIP roots usable',async t=>{
 const {root,left,right,write}=await fixture(t);
 let call;
 const service=require('../src/file-compare-ipc').register({root,handle:(_,handler)=>{call=(action,value)=>handler({},action,value);}});
 t.after(()=>service.invalidate());
 await call('sources',[left,left]);
 await assert.rejects(call('compare'),/左右來源相同/);
 await assert.rejects(call('exclude-preview',{exclude:'*.txt'}),/左右來源相同/);
 await fsp.mkdir(path.join(left,'inside'));
 await call('sources',[left,path.join(left,'inside')]);
 await assert.rejects(call('compare'),/互相包含/);
 await assert.rejects(call('exclude-preview',{exclude:'*.txt'}),/互相包含/);
 const zip=new (require('jszip'))();zip.file('a/f.txt','old');zip.file('b/f.txt','new');
 const file=await write(right,'both.zip',await zip.generateAsync({type:'nodebuffer'}));
 await call('mode','archive');await call('sources',[file,file]);
 const p=await call('compare',{archives:[{prefix:'a'},{prefix:'b'}]});
 assert.equal(p.complete,true);
 await assert.rejects(call('compare',{archives:[{prefix:'a'},{prefix:'a'}]}),/左右來源相同/);
 assert.equal(service.plan,null);
});
