'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {ProductivityStore}=require('../src/productivity-store');
const {WorkflowService}=require('../src/workflow-service');
const model=require('../src/productivity-model');
const id='00000000-0000-4000-8000-000000000123';
const item={id,name:'通知',category:'部署',body:'  {{env}} / {{env}}\n'};
const data={version:1,rules:[],worksets:[],snippets:[item],snippetUsage:{[id]:{count:4,at:123}}};
const full={...item,tags:'部署,SQL',pin:true,mod:123,defs:{env:{type:'選單',value:'UAT',label:'環境',choices:'UAT,DEV',optional:false}}};
test('SN legacy data preserves whitespace, usage and shape',()=>{
 assert.deepEqual(model.normalize(data),data);
});
test('SN metadata survives a legacy category edit and restart',t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'sn-test-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const file=path.join(root,'test.json'),store=new ProductivityStore(file);
 store.replace({...data,snippets:[full]});
 store.save('snippets',{...item,category:'其他'});
 const reloaded=new ProductivityStore(file).get();
 assert.deepEqual(reloaded.snippets[0],{...full,category:'其他'});
 assert.deepEqual(reloaded.snippetUsage,data.snippetUsage);
});
test('SN rejects unsupported definitions and oversized tags',()=>{
 for(const defs of [{constructor:{}},{env:{type:'unknown'}},{env:{value:'x'.repeat(20001)}}]){
  assert.throws(()=>model.entry('snippets',{...item,defs}));
 }
 assert.throws(()=>model.entry('snippets',{...item,tags:'x'.repeat(2001)}));
});
test('SN picker and expansion share repeated parameters without persisting the input',async()=>{
 const service=Object.create(WorkflowService.prototype);
 service.productivity={store:{get:()=>({snippets:[full]})}};
 service.notes=()=>({get:()=>({document:{}})});
 assert.deepEqual(service.snippetFields(id).fields,[{key:'env',label:'環境',def:full.defs.env}]);
 assert.equal((await service.snippet(id,{env:'DEV'})).text,'  DEV / DEV\n');
 assert.equal(full.defs.env.value,'UAT');
});

test('100k snippet body passes storage, CSV and parameter expansion without truncation',()=>{
 const {csv,preview}=require('../src/snippet-import'),workflow=require('../src/workflow-model');
 const body='測'.repeat(99993)+'{{env}}';
 const rows=csv('name,body\nnotice,"'+body+'"');
 assert.equal(preview(rows,[]).items[0].body,body);
 assert.equal(model.entry('snippets',{...item,body}).body.length,100000);
 assert.equal(workflow.expand(body,{env:'DEV'}).length,99996);
 assert.throws(()=>model.entry('snippets',{...item,body:body+'!'}));
 assert.throws(()=>workflow.expand(body,{env:'abcdefgh'}));
 assert.throws(()=>csv('name,body\nnotice,"'+body+'!"'));
});
