'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const preview=require('../src/smart-preview'),{register}=require('../src/file-compare-ipc');
async function fixture(t){
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'bfs-smart-'));
 t.after(()=>fs.rm(root,{recursive:true,force:true}));
 return root;
}
test('FE01–36 · extension overrides inherit safety restrictions',()=>{
 const pdf=preview.classify('sample.PDF');
 assert.equal(preview.route(pdf,2), 'system');
 assert.equal(preview.route(pdf,2,0), 'inline');
 assert.equal(preview.route(preview.classify('sample.log'),2), 'inline');
 assert.equal(preview.route(preview.classify('sample.log'),1), 'system');
 assert.equal(preview.route(preview.classify('no.association'),2), 'ask');
 for(const ext of ['docx','xlsx','pptx','mov','mp4','png','jpg'])assert.equal(preview.classify('user.'+ext).system,true);
 for(const ext of ['js','CMD','bat','ps1','vbs','sh','ts','jsx','html','reg']){
  const info=preview.classify('source.'+ext);
  assert.equal(info.system,false);
  assert.equal(preview.route(info,2,1,0),'editor');
  assert.equal(preview.route(info,1,1,3),'inline');
  assert.equal(preview.route(info,1,2,'program'),'inline');
 }
});
test('FE37–52 · no launch for executables, links, ZIP members or disguised names',async()=>{
 for(const name of ['one.exe','one.lnk','a.msi','a.dll','a.scr','sys.url','a.exe:foo.pdf','a\u202Efdp.pdf','a.pdf.']){
  const info=preview.classify(name);
  assert.equal(preview.route(info,1,1,0),'info');
  assert.ok(!info.system&&!info.editor);
 }
 const data={outer:'/local/archive.zip',member:'notes.txt',file:'/temp/notes.txt',size:10};
 let target;
 assert.equal((await preview.request({action:'inspect',mode:1},()=>data,{})).method,'inline');
 await preview.request({action:'reveal'},()=>data,{locate:f=>target=f});
 assert.equal(target,data.outer);
 for(const method of ['system','editor'])await assert.rejects(preview.request({action:'handoff',method,editor:0},()=>data,{}),/不允許/);
});
test('FE53–64 · IPC resolves the selected side and invalidates stale plans before re-use',async t=>{
 const root=await fixture(t),left=path.join(root,'left'),right=path.join(root,'right');
 for(const dir of [left,right]){await fs.mkdir(dir);await fs.writeFile(path.join(dir,'abc.js'),path.basename(dir));}
 let invoke,last;
 const service=register({root:path.join(root,'config'),handle:(_,h)=>invoke=(a,v)=>h({},a,v),
  smart:{edit:async(f,i)=>{last=[f,i];}},locate:f=>{last=f;}});
 await service.setPair([left,right]);
 const {token,revision}=await service.compare('');
 const id=service.list({token}).rows[0].id;
 const cmd=(action,extra)=>invoke('smart-document',{area:'compare',side:'right',id,token,revision,action,...extra});
 const file=path.join(right,'abc.js');
 assert.equal((await cmd('inspect',{path:'unrelated.pdf'})).path,file);
 assert.equal((await cmd('inline')).text,'right');
 await cmd('reveal');assert.equal(last,file);
 await assert.rejects(cmd('inspect',{side:'bad'}));
 await assert.rejects(cmd('inspect',{id:'forged'}));
 await assert.rejects(cmd('handoff',{method:'system'}),/不允許/);
 await assert.rejects(cmd('handoff',{method:'editor',editor:'notepad'}),/不允許/);
 await cmd('handoff',{method:'editor',editor:2});assert.deepEqual(last,[file,2]);
 assert.equal((await cmd('verify')).valid,true);
 await fs.writeFile(file,'edited after opening');
 await assert.rejects(cmd('verify'),/來源已變更/);
 await assert.rejects(cmd('inline'));assert.ok(!service.plan);
});
test('FE65–80 · bounded inert text sample, invalid binary, PDF and Unicode boundaries',async t=>{
 const root=await fixture(t),file=path.join(root,'long.js');
 await fs.writeFile(file,'文'.repeat(800000));
 const info={...preview.classify('long.js'),size:2400000};
 const first=await preview.readInline(info,file);
 assert.ok(first.partial);assert.equal(first.text,'文'.repeat(Math.floor(131072/3)));
 await fs.writeFile(file,'x\n'.repeat(1100000));assert.equal((await preview.readInline(info,file)).text.split('\n').length,120);
 await fs.writeFile(file,'a\0b');
 await assert.rejects(preview.readInline({...info,size:3},file),/二進位/);
 await assert.rejects(preview.readInline(preview.classify('document.pdf'),file),/PDF/);
});
test('DS407 · settings ignore unknown overrides and keep defaults through cancel',()=>{
 const vm=require('node:vm'),context={structuredClone,window:{},localStorage:{getItem:()=>JSON.stringify({mode:99,editor:'custom',max:77,over:[2,6,-1,1],rules:{exe:8,js:2}})}};
 vm.runInNewContext(require('node:fs').readFileSync(path.join(__dirname,'../src/smart-preview-ui.js'),'utf8'),context);
 const cfg=context.window.smartPreview.settings();
 assert.equal(cfg.mode,2);assert.equal(cfg.editor,0);assert.equal(cfg.max,6);
 assert.deepEqual([...cfg.over],[2,0,0,1]);assert.deepEqual({...cfg.rules},{js:2});
 cfg.mode=0;assert.equal(context.window.smartPreview.settings().mode,2);
});
