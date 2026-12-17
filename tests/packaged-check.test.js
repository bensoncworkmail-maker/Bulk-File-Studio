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
 const window={favoritesUI:{navigationState:()=>({
  view:clicks.length?'file-compare':'home',busy:issue==='busy'?'compare':'none',lastBlock:'none'
 })},renameAPI:{appInfo:async()=>({version:'1'})},fileCompareUI:{isBusy:()=>issue==='busy'}};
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
 assert.deepEqual(clicks,issue==='hidden'?['ready']:[]);
 const report=diagnostic('V01-portable',logs.join('\r\n'));
 assert.equal(report.uiStep,ready?'navigation-'+issue:'startup');
 assert.equal(report.senderIssue,'none');
}
for(const issue of ['startup','hidden','busy','dialog','disabled']){
 test('packaged verification waits for trusted startup and diagnoses '+issue,t=>simulate(t,issue));
}

const {repeatSmoke}=require('../build/acceptance-artifacts');
const {navigationTrace}=require('../build/acceptance-report');
test('one failed launch remains a failure after a passing third launch',()=>{
 const stage={},paths=[];
 assert.throws(()=>repeatSmoke('same','parent',stage,(exe,parent,attempt)=>{
  paths.push(exe);
  attempt.exitCode=attempt.run===2?84:0;
  if(attempt.run===2)throw Error('Packaged UI exit 84\nBFS_UI_FAILURE navigation-hidden none\n');
  return {ipc:true};
 }),/Run 2/);
 assert.deepEqual(paths,['same','same','same']);
 assert.deepEqual(stage.attempts.map(x=>x.status),['passed','failed','passed']);
 assert.equal(stage.attempts[1].diagnostic.uiStep,'navigation-hidden');
 assert.equal(stage.exitCode,84);
});
test('three successful launches keep UI evidence and individual statuses',()=>{
 const stage={};
 const result=repeatSmoke('same','parent',stage,(_,__,attempt)=>{attempt.exitCode=0;return {ipc:true,modes:3};});
 assert.equal(result.modes,3);
 assert.deepEqual(stage.attempts.map(x=>x.exitCode),[0,0,0]);
});
test('Windows navigation evidence admits only fixed categories',()=>{
 assert.deepEqual(navigationTrace('BFS_NAV home file-compare home none zip none\r\n'),{
  before:'home',after:'file-compare',final:'home',block:'none',busyBefore:'zip',busyFinal:'none'
 });
 assert.equal(navigationTrace('BFS_NAV home secret home none zip none'),undefined);
 assert.equal(navigationTrace('BFS_NAV home no-click home none private none'),undefined);
});
