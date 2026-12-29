'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {register}=require('../src/file-compare-ipc'),{ZipUpdate}=require('../src/zip-update');
test('IPC uses existing authorized selections and shared locations; confirms exact plan before the global operation lock',async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'bfs-fc-ipc-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));const root=path.join(dir,'profile'),left=path.join(dir,'left'),right=path.join(dir,'right');await fs.mkdir(left);await fs.mkdir(right);await fs.writeFile(path.join(left,'a'),'left');await fs.writeFile(path.join(right,'a'),'right');const zipUpdate=new ZipUpdate(path.join(root,'zip-updates'));zipUpdate.saveTarget(right,'named');let handle,locked=0,response=0,selected=[];
 const service=register({handle:(_,handler)=>handle=(action,value)=>handler({},action,value),root,zipUpdate,dialog:{showMessageBox:async()=>({response}),showOpenDialog:async()=>({filePaths:[left]})},parent:()=>null,fileOperation:async task=>{locked++;return task();},textCompare:{issueZipPair:entries=>entries.map(({read,...e})=>e)},favorites:()=>({state:()=>({status:'ready'}),read:()=>({}),selection:(_,ids)=>{selected=ids;return ids.map(id=>({path:id==='l'?left:right}));}}),tracking:()=>({selection:(id,token,indices)=>{assert.equal(token,'snapshot');return {paths:indices.map(i=>i?right:left)};}})});
 let state=await handle('favorites',['l','r']);assert.deepEqual(selected,['l','r']);assert.equal(state.locations[0].name,'named');await handle('location-save',0);assert.equal(zipUpdate.history.savedTargets[0],left);await handle('tracking',{id:'id',token:'snapshot',indices:[0,1]});
 for(const method of ['basic','quick']){const probe=await handle('compare',{method});assert.equal(probe.readOnly,true);assert.equal(probe.method,method);await assert.rejects(handle('preview',probe),/完整比較/);}
 let plan=await handle('compare',{exclude:''});let rows=await handle('list',{token:plan.token});const pair=await handle('review',{token:plan.token,revision:plan.revision,id:rows.rows[0].id});assert.equal(pair.length,2);assert.ok(!pair[0].read);
 await assert.rejects(handle('decide',{token:plan.token,revision:plan.revision,ids:['arbitrary'],choice:'left'}),/失效/);plan=await handle('decide',{token:plan.token,revision:plan.revision,ids:[rows.rows[0].id],choice:'left'});const preview=await handle('preview',plan);
 assert.deepEqual(await handle('apply',preview.token),{canceled:true});assert.equal(locked,0);assert.equal(await fs.readFile(path.join(right,'a'),'utf8'),'right');response=1;const result=await handle('apply',preview.token);assert.equal(locked,1);assert.equal(result.applied,1);await handle('undo',result.id);assert.equal(locked,2);assert.equal(await fs.readFile(path.join(right,'a'),'utf8'),'right');assert.equal(service.state().mode,'folder');await assert.rejects(handle('arbitrary'),/不支援/);
});

test('ZIP update mode lists right-only files through the same bounded scanner without selecting or deleting them',async t=>{
 const temp=await fs.mkdtemp(path.join(os.tmpdir(),'bfs-zip-extras-'));t.after(()=>fs.rm(temp,{recursive:true,force:true}));const root=path.join(temp,'profile'),target=path.join(temp,'target'),zip=path.join(temp,'patch.zip');await fs.mkdir(target);await fs.writeFile(path.join(target,'same.txt'),'old');await fs.writeFile(path.join(target,'extra.txt'),'keep');const JSZip=require('jszip');await fs.writeFile(zip,await new JSZip().file('outer/same.txt','new').generateAsync({type:'nodebuffer'}));const service=new ZipUpdate(path.join(root,'zip-updates'),{protectedRoot:root});await service.openZip(zip);service.setTarget(target);const plan=await service.preview('outer');const extras=await service.targetOnly(plan.token);assert.equal(extras.complete,true);assert.deepEqual(extras.rows.map(row=>row.relative),['extra.txt']);assert.equal(plan.rows.length,1);await service.apply(plan.token,plan.rows.map(row=>row.id),plan.revision);assert.equal(await fs.readFile(path.join(target,'extra.txt'),'utf8'),'keep');await assert.rejects(service.targetOnly(plan.token),/失效/);
});

test('phase4 IPC confirms both targets before acquiring one write lock, cancelling leaves both files alone',async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'bfs-sync-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const root=path.join(dir,'profile'),left=path.join(dir,'left'),right=path.join(dir,'right');
 for(const folder of [left,right]){await fs.mkdir(folder);await fs.writeFile(path.join(folder,path.basename(folder)),'same');}
 let handle,locks=0,response=0;
 register({root,handle:(_,handler)=>handle=(action,value)=>handler({},action,value),parent:()=>null,
  dialog:{showMessageBox:async(_parent,options)=>{
   assert.equal(options.title,'確認雙向同步');assert.ok(options.detail.includes(left)&&options.detail.includes(right));
   assert.equal(options.defaultId,0);return {response};
  }},fileOperation:async task=>{locks++;return task();}});
 await handle('source',{side:0,path:left});await handle('source',{side:1,path:right});
 const dupe=await handle('duplicates','');assert.equal(dupe.groups.length,1);assert.equal(locks,0);
 let plan=await handle('compare',{});const ids=(await handle('list',{token:plan.token})).rows.map(r=>r.id);
 for(const choice of ['left','right'])plan=await handle('decide',{token:plan.token,revision:plan.revision,ids,choice});
 const preview=await handle('preview',{...plan,bidirectional:true});
 assert.deepEqual(await handle('apply',preview.token),{canceled:true});assert.equal(locks,0);
 assert.deepEqual(await fs.readdir(left),['left']);assert.deepEqual(await fs.readdir(right),['right']);
 response=1;assert.equal((await handle('apply',preview.token)).applied,2);assert.equal(locks,1);
 await assert.rejects(handle('apply',preview.token),/失效/);
});

test('ZIP target-only drawer filters before paging, retains total and orders file sizes',async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'bfs-extra-pages-'));
 t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const target=path.join(dir,'target'),zip=path.join(dir,'test.zip'),root=path.join(dir,'app');
 await fs.mkdir(target);
 for(let i=1;i<=103;i++)await fs.writeFile(path.join(target,'doc'+i+'.txt'),'x'.repeat(i));
 await fs.writeFile(zip,await new (require('jszip'))().file('new.txt','new').generateAsync({type:'nodebuffer'}));
 const service=new ZipUpdate(path.join(root,'zip-updates'),{protectedRoot:root});
 await service.openZip(zip);service.setTarget(target);
 const plan=await service.preview();
 assert.equal(plan.checkTarget,true);
 const last=await service.targetOnly(plan.token,1,false,{sort:'size'});
 assert.deepEqual(last.rows.map(f=>f.size),[3,2,1]);
 const match=await service.targetOnly(plan.token,1,false,{query:'DOC103'});
 assert.equal(match.total,103);
 assert.equal(match.page,0);
 assert.deepEqual(match.rows,[{relative:'doc103.txt',size:103}]);
});
