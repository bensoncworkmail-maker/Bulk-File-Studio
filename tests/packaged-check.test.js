'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const {EventEmitter}=require('node:events');
const {verify}=require('../src/packaged-check');
const {diagnostic}=require('../build/acceptance-report');

async function simulate(t,issue){
 t.mock.timers.enable({apis:['setTimeout']});
 const logs=[],clicks=[],contents=new EventEmitter();
 t.mock.method(console,'error',(...args)=>logs.push(args.join(' ')));
 let ready=false,exit;
 const page={getClientRects:()=>issue==='hidden'?[]:[{}]};
 const tab={disabled:issue==='disabled',click:()=>clicks.push(ready?'ready':'early')};
 const document={
  querySelector:()=>issue==='dialog'?{}:null,
  getElementById:id=>({'app-version':{textContent:'v1'},'file-compare-page':page,'tab-text-compare':tab}[id])
 };
 const window={renameAPI:{appInfo:async()=>({version:'1'})},fileCompareUI:{isBusy:()=>issue==='busy'}};
 const context=vm.createContext({document,window,setTimeout,performance});
 contents.executeJavaScript=script=>vm.runInContext(script,context);
 verify({getVersion:()=>'1',exit:code=>{exit=code;}},{webContents:contents},null,()=>ready);
 contents.emit('did-finish-load');
 const flush=()=>new Promise(resolve=>setImmediate(resolve));
 await flush();
 assert.deepEqual(clicks,[]);
 ready=issue!=='startup';
 for(let i=0;i<160&&exit===undefined;i++){t.mock.timers.tick(80);await flush();}
 assert.equal(exit,84);
 assert.deepEqual(clicks,ready?['ready']:[]);
 const report=diagnostic('V01-portable',logs.join('\r\n'));
 assert.equal(report.uiStep,ready?'navigation-'+issue:'startup');
 assert.equal(report.senderIssue,'none');
}
for(const issue of ['startup','hidden','busy','dialog','disabled']){
 test('packaged verification waits for trusted startup and diagnoses '+issue,t=>simulate(t,issue));
}
