'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{EventEmitter}=require('node:events'),{PasteWorker}=require('../src/snippet-paste-worker');
function fixture(options={}){const children=[];const worker=new PasteWorker('fixed source',{timeout:options.timeout||1000,launch:(file,args,config)=>{assert.equal(config.windowsHide,true);assert.equal(config.stdio[0],'pipe');assert.equal(Buffer.from(args.at(-1),'base64').toString('utf16le'),'fixed source');const child=new EventEmitter();for(const name of ['stdin','stdout','stderr']){child[name]=new EventEmitter();child[name].setEncoding=()=>{};}child.requests=[];child.stdin.write=(line,callback)=>{child.requests.push(JSON.parse(line));callback?.();};child.stdin.destroy=()=>{};child.kill=()=>{child.killed=true;child.emit('exit',1);};children.push(child);if(options.auto!==false)queueMicrotask(()=>child.stdout.emit('data','{"ready":true}\n'));return child;}});return {worker,children};}
const tick=()=>new Promise(setImmediate);
test('warm helper reuses one process and correlates split responses without recompilation',async t=>{
 const {worker,children}=fixture();t.after(()=>worker.stop());await worker.start();const first=worker.request({op:'capture',appPid:123}),second=worker.request({op:'paste',appPid:123,handle:'4',targetPid:5});await tick();assert.equal(children.length,1);const child=children[0];assert.equal(child.requests.length,2);child.stdout.emit('data',JSON.stringify({id:child.requests[1].id,ok:true,value:true})+'\n{"id":');child.stdout.emit('data',child.requests[0].id+',"ok":true,"value":"4:5"}\n');assert.equal(await first,'4:5');assert.equal(await second,true);assert.equal(worker.pending.size,0);
});
test('process crash rejects all queued work and next request starts fresh without replaying paste',async t=>{
 const {worker,children}=fixture();t.after(()=>worker.stop());await worker.start();const first=worker.request({op:'paste'}),rejection=assert.rejects(first,/結束/);await tick();children[0].emit('exit',1);await rejection;assert.equal(children[0].killed,true);const next=worker.request({op:'capture'});await tick();assert.equal(children.length,2);assert.deepEqual(children[1].requests.map(row=>row.op),['capture']);children[1].stdout.emit('data',JSON.stringify({id:children[1].requests[0].id,ok:true,value:'1:2'})+'\n');assert.equal(await next,'1:2');
});
test('closing during startup rejects the startup wait and timeout kills queued operations',async()=>{
 const start=fixture({auto:false}),wait=start.worker.start(),reject=assert.rejects(wait,/停止/);start.worker.stop();await reject;assert.equal(start.children[0].killed,true);
 const {worker,children}=fixture({timeout:20});await worker.start();await assert.rejects(worker.request({op:'paste'}),/逾時/);assert.equal(children[0].killed,true);assert.equal(worker.pending.size,0);
});
test('selected-menu paste never starts or waits for a cold helper and rejects a previous helper epoch',async t=>{
 const {worker,children}=fixture();t.after(()=>worker.stop());await assert.rejects(worker.request({op:'paste'},{readyOnly:true,epoch:'old'}),/重新啟動/);assert.equal(children.length,0);await worker.start();const epoch=worker.epoch;worker.stop();await worker.start();assert.notEqual(worker.epoch,epoch);await assert.rejects(worker.request({op:'paste'},{readyOnly:true,epoch}),/重新啟動/);assert.equal(children[1].requests.length,0);const paste=worker.request({op:'paste'},{readyOnly:true,epoch:worker.epoch});await tick();children[1].stdout.emit('data',JSON.stringify({id:children[1].requests[0].id,ok:true,value:true})+'\n');assert.equal(await paste,true);
});
test('exclusive foreground capture does not queue behind work or replace an in-flight capture',async t=>{
 const {worker,children}=fixture();t.after(()=>worker.stop());
 await worker.start();
 const capture=()=>worker.request({op:'capture'},{exclusive:true});
 const first=capture();
 await assert.rejects(capture(),{code:'SNIPPET_WORKER_BUSY'});
 const child=children[0];
 assert.deepEqual(child.requests.map(row=>row.op),['capture']);
 child.stdout.emit('data',JSON.stringify({id:child.requests[0].id,ok:true,value:'1:2'})+'\n');
 assert.equal(await first,'1:2');
});

test('picker captures the current window without waiting for modifiers or a cold helper',async t=>{
 const fs=require('node:fs'),vm=require('node:vm');
 const {worker,children}=fixture({auto:false});
 const module={exports:{}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../src/snippet-paste'),'utf8'),{
  module,process:{platform:'win32',pid:123},
  require:name=>name==='./snippet-paste-worker'?{PasteWorker:class{constructor(){return worker;}}}:require(name)
 });
 const {capture,close}=module.exports,errors=[];
 t.after(close);
 const opts={waitForRelease:false,onError:error=>errors.push(error.code)};
 assert.equal(await capture(opts),null);
 assert.deepEqual(errors,['SNIPPET_WORKER_STARTING']);
 const child=children[0];
 assert.equal(child.requests.length,0);
 child.stdout.emit('data','{"ready":true}\n');
 const current=capture(opts);
 const probe=child.requests[0];
 assert.equal(probe.op,'foreground');
 child.stdout.emit('data',JSON.stringify({id:probe.id,ok:true,value:'40:50'})+'\n');
 const target=await current;
 assert.equal(target.handle,'40');
 assert.equal(target.pid,50);
 assert.equal(target.released,false);
 assert.equal(target.workerEpoch,worker.epoch);

 const afterRelease=capture();
 await tick();
 const request=child.requests[1];
 assert.equal(request.op,'capture');
 child.stdout.emit('data',JSON.stringify({id:request.id,ok:true,value:'40:50'})+'\n');
 assert.equal((await afterRelease).released,true);
});
