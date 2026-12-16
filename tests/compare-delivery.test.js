'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const JSZip=require('jszip'),delivery=require('../src/compare-delivery'),{FileCompare}=require('../src/file-compare-core');
async function fixture(t){
 const base=await fs.mkdtemp(path.join(os.tmpdir(),'compare-delivery-'));
 t.after(()=>fs.rm(base,{recursive:true,force:true}));
 const [left,right,out,root]=['left','right','out','profile'].map(n=>path.join(base,n));
 for(const d of [left,right,out])await fs.mkdir(path.join(d,'sub'),{recursive:true});
 const write=(d,n,v)=>fs.writeFile(path.join(d,n),v);
 await write(left,'sub/a','new');await write(right,'sub/a','old');
 await write(left,'b','added');await write(right,'c','old only');await write(left,'skip','skip');
 const service=new FileCompare(root);await service.setPair([left,right]);
 const p=await service.compare(),rows=service.list(p).rows;
 const req=service.decide({...p,ids:rows.filter(r=>['sub/a','b'].includes(r.relativePath)).map(r=>r.id),choice:'left'});
 return {service,left,right,out,write,rows,req:{...req,from:'left',archive:true}};
}
test('delivery packages only approved paths, preserves collisions and supports guarded undo',async t=>{
 const {service,out,right,write,req}=await fixture(t);
 await write(out,'changes.zip','retain');
 const d=await delivery.prepare(service,req,out);assert.equal(d.count,2);assert.equal(d.candidates,1);
 assert.equal((await fs.readdir(out)).length,2);
 const result=await delivery.apply(service,d.token);assert.equal(result.applied,3,JSON.stringify(result));
 const zip=await JSZip.loadAsync(await fs.readFile(path.join(out,d.names[0])),{checkCRC32:true});
 assert.deepEqual(Object.keys(zip.files).sort(),['b','sub/a']);assert.equal(await zip.file('sub/a').async('string'),'new');
 assert.equal(await fs.readFile(path.join(out,'delete-candidates.txt'),'utf8'),'c\r\n');
 assert.equal(await fs.readFile(path.join(right,'c'),'utf8'),'old only');
 await write(out,'changed-files.txt','external');assert.equal((await service.undo(result.id)).restored,2);
 assert.equal(await fs.readFile(path.join(out,'changes.zip'),'utf8'),'retain');
});
test('delivery refuses stale, incomplete and overlapping plans',async t=>{
 const {service,out,left,req,write}=await fixture(t);
 await assert.rejects(delivery.prepare(service,req,left),/重疊/);
 const d=await delivery.prepare(service,req,out);await write(left,'b','changed');
 await assert.rejects(delivery.apply(service,d.token),/變更/);
 assert.deepEqual(await fs.readdir(out),['sub']);service.plan.complete=false;
 await assert.rejects(delivery.prepare(service,req,out),/不完整/);
});
test('reverse direction reports only without changing original data',async t=>{
 const {service,out,req,rows}=await fixture(t);
 const next=service.decide({...req,ids:rows.map(r=>r.id),choice:'skip'});
 const d=await delivery.prepare(service,{...next,archive:false,from:'right'},out);
 assert.equal(d.candidates,2);assert.equal((await delivery.apply(service,d.token)).applied,2);
 assert.deepEqual((await fs.readdir(out)).sort(),['changed-files.txt','delete-candidates.txt','sub']);
});
test('settings snapshot only keeps configuration',()=>{
 const {normalize}=require('../src/settings-model');
 const profile={name:'demo',paths:['a','b'],mode:'folder',exclude:'build'};
 const result=normalize({compareWorkspace:{tree:true,width:42,profiles:[{...profile,token:'secret',password:'password',decision:'left'}]}});
 assert.deepEqual(result.compareWorkspace,{tree:true,width:42,profiles:[profile]});
 assert.deepEqual(normalize(result).compareWorkspace,result.compareWorkspace);
});
test('staged Unicode merge and reports use the approved output, changes after preview invalidate it',async t=>{
 const {service,req,out,rows}=await fixture(t);
 const id=rows.find(x=>x.relativePath==='sub/a').id;
 const first=await delivery.prepare(service,req,out);
 const review=await service.stageReview({...req,id,choices:['both'],customText:'新的內容'});
 await assert.rejects(delivery.apply(service,first.token),/失效|變更/);
 const d=await delivery.prepare(service,{...req,...review},out);
 const result=await delivery.apply(service,d.token);assert.equal(result.applied,3);
 const zip=await JSZip.loadAsync(await fs.readFile(path.join(out,d.names[0])));
 assert.equal(await zip.file('sub/a').async('string'),'新的內容');
});
test('IPC delivery requires native confirmation and one shared lock, bookmarks and profile import preserve data',async t=>{
 const {service,left,right,out}=await fixture(t);
 const {register}=require('../src/file-compare-ipc');
 let command,response=0,locks=0;
 const {ZipUpdate}=require('../src/zip-update'),zipUpdate=new ZipUpdate(path.join(service.root,'zip-updates'));
 zipUpdate.saveTarget(right,'test');
 const fc=register({handle:(_,fn)=>command=(action,value)=>fn({},action,value),root:service.root,zipUpdate,parent:()=>null,dialog:{showOpenDialog:async()=>({filePaths:[out]}),showMessageBox:async()=>({response})},fileOperation:fn=>{locks++;return fn();}});
 const place=(await command('state')).locations[0];
 await command('location-name',{...place,name:'alias'});
 assert.equal((await command('state')).locations[0].name,'alias');
 await command('location-forget',place);
 assert.equal(await fs.readFile(path.join(right,'c'),'utf8'),'old only');
 const profile={mode:'folder',paths:[left,right],name:'profile',exclude:'',output:'left'};
 await command('profile-import',[{...profile,password:'ignored'}]);
 const state=await command('profile-import',[{...profile,output:'right'}]);
 assert.deepEqual(state.profiles,[profile]);await command('profile-load','profile');assert.equal(fc.output,'left');
 const p=await command('compare',{exclude:''}),rows=await command('list',p);
 const next=await command('decide',{...p,ids:rows.rows.map(x=>x.id),choice:'left'});
 const preview=await command('delivery-preview',{...next,from:'left',archive:true});
 assert.deepEqual(await command('delivery-apply',preview.token),{canceled:true});assert.equal(locks,0);
 response=1;assert.equal((await command('delivery-apply',preview.token)).applied,3);assert.equal(locks,1);
 assert.deepEqual((await command('library')).text,[]);
});
