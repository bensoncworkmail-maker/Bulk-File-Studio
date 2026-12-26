'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {FileCompare}=require('../src/file-compare-core'),preview=require('../src/smart-preview');
const {createSample}=require('../build/preview-samples.cjs'),fs=require('node:fs/promises');
function project(total){
 const rows=Array.from({length:total},(_,i)=>({id:String(i),relative:'item'+String(i+1).padStart(4,'0')+'.js',status:i%2?'different':'right-only',decision:'skip',right:{kind:'file',size:i+1}}));
 const service=Object.create(FileCompare.prototype);
 const p={rows,revision:0,byId:new Map(rows.map(r=>[r.id,r]))};
 Object.assign(service,{get:()=>p,summary:()=>({}),scopeKey:()=>'',rowData:r=>r});
 return q=>service.list({advanced:{},...q});
}
test('FE60 restore the matching path across sorted pages without skipping the active filter',()=>{
 const list=project(241);
 for(const n of [1,99,100,101,201,241]){
  const restorePath='item'+String(n).padStart(4,'0')+'.js';
  for(const direction of ['asc','desc']){
   const result=list({page:1,restorePath,direction,sort:'right'});
   assert.equal(result.page,Math.floor((direction==='asc'?n-1:241-n)/100));
   assert.ok(result.rows.find(r=>r.relative===restorePath));
  }
 }
 assert.equal(list({restorePath:'item0241.js',status:'different'}).page,0);
 assert.equal(list({restorePath:'missing.js',page:1}).page,1);
 assert.throws(()=>list({restorePath:{}}));
 assert.throws(()=>list({restorePath:'item0241.js',jump:{delta:1,id:'0'}}));
});
test('FE33–36 trusted editor locations prefer machine installs and do not use PATH',()=>{
 const env={ProgramFiles:'C:\\Apps',LOCALAPPDATA:'C:\\Users\\Test\\Local',SystemRoot:'C:\\Windows',PATH:'C:\\Other'};
 assert.deepEqual(preview.editorLocations(0,env),[{file:'C:\\Apps\\Microsoft VS Code\\Code.exe',user:false},{file:'C:\\Users\\Test\\Local\\Programs\\Microsoft VS Code\\Code.exe',user:true}]);
 assert.deepEqual(preview.editorLocations(1,env),[{file:'C:\\Apps\\Notepad++\\notepad++.exe',user:false}]);
 assert.deepEqual(preview.editorLocations(2,env),[{file:'C:\\Windows\\System32\\notepad.exe',user:false}]);
 assert.deepEqual(preview.editorLocations(3,env),[]);
 assert.deepEqual(preview.editorLocations(0,{LOCALAPPDATA:'..\\Other'}),[]);
});
test('FE41–52 safe routes remain dominant over all destination and application preferences',()=>{
 for(const ext of ['cmd','js','vbs','bat','ps1','reg','html','lnk','exe','msi','dll','url','scr']){
  const info=preview.classify('檔案.'+ext);
  for(const mode of [0,1,2])for(const rule of [undefined,0,1,2,3])for(const editor of [0,3]){
   const result=preview.route(info,mode,rule,editor);
   assert.notEqual(result,'system');
   if(info.deny)assert.equal(result,'info');
   if(editor===3)assert.notEqual(result,'editor');
  }
 }
});
test('FE57–60 before handing text to a verified editor recheck the source after discovery',async()=>{
 let state='first';
 const lookup=async()=>({file:state+'.js',size:4});
 await assert.rejects(preview.request({action:'handoff',method:'editor',editor:0},lookup,{edit:async(_file,_id,recheck)=>{state='second';await recheck();}}),/來源已變更/);
});
test('Plan B cannot hand off a preview even with an allowed method',async t=>{
 const before=process.env.BFS_SNAPSHOT_ONLY;
 t.after(()=>{if(before===undefined)delete process.env.BFS_SNAPSHOT_ONLY;else process.env.BFS_SNAPSHOT_ONLY=before;});
 process.env.BFS_SNAPSHOT_ONLY='1';
 for(const method of ['editor','system'])await assert.rejects(preview.request({action:'handoff',method,editor:0},async()=>({file:'ok.txt',size:1}),{}),/隔離/);
});
test('FE13–20 isolated samples are built in new folders and changed files cannot be launched',async t=>{
 const files=new Set();
 for(const i of [0,1,3,4,5,6]){
  const sample=await createSample(i,{});
  t.after(()=>fs.rm(path.dirname(sample.file),{recursive:true,force:true}));
  assert(!files.has(sample.file));files.add(sample.file);
  assert((await sample.resolve()).size>0);
  await fs.appendFile(sample.file,'!');
  await assert.rejects(sample.open(),/已變更/);
 }
});
test('FE140 11 to 24 px values are saved as displayed, cancel and reset keep the prior preference',async()=>{
 const vm=require('node:vm'),src=await fs.readFile(require.resolve('../src/smart-preview-ui'),'utf8');
 for(let size=11;size<=24;size++){
  const nodes=[];
  class Element{
   constructor(){nodes.push(this);this.children=[];this.dataset={};this.style={};}
   setAttribute(key,value){this[key]=value;}
   append(...nodes){this.children.push(...nodes);}
   replaceChildren(){this.children=[];}
   addEventListener(){}showModal(){}close(){}
  }
  let data,emitted;
  const context={window:{dispatchEvent:e=>{emitted=e.detail.size;}},document:{body:new Element(),createElement:()=>new Element()},structuredClone,
   localStorage:{getItem:()=>data,setItem:(_,s)=>{data=s;}},Option:class{constructor(s){this.text=s;}},CustomEvent:class{constructor(_,opt){this.detail=opt.detail;}}};
  vm.runInNewContext(src,context);
  const api=context.window.smartPreview;
  api.preferences(4);
  const input=nodes.find(e=>e['aria-label']==='字級');
  input.selectedIndex=input.children.findIndex(o=>o.text===size+' px');input.onchange();
  await nodes.find(n=>n.textContent==='儲存設定').onclick();
  assert.equal(api.settings().size,size);assert.equal(emitted,size);
  nodes.length=0;api.preferences(4);
  await nodes.find(n=>n.textContent==='還原預設').onclick();await nodes.find(n=>n.textContent==='取消').onclick();
  assert.equal(api.settings().size,size);
 }
});

