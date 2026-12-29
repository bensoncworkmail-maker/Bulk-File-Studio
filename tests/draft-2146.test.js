'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const loading=require('../src/shared-draft-loading');

function fixture(){
 let now=0,seq=0;
 const tasks=new Map(),running=[],lines=new Set(),events=new Map();
 const clock={
  setTimeout(fn,delay){const id=++seq;tasks.set(id,{time:now+delay,fn});return id;},
  clearTimeout(id){tasks.delete(id);},
  requestAnimationFrame(fn){return this.setTimeout(fn,16);},
  cancelAnimationFrame(id){this.clearTimeout(id);}
 };
 const tick=ms=>{
  const end=now+ms;
  while(tasks.size){
   const [id,{time,fn}]=Array.from(tasks).sort((a,b)=>a[1].time-b[1].time)[0];
   if(time>end)break;
   tasks.delete(id);now=time;fn();
  }
  now=end;
 };
 const doc={
  defaultView:clock,visibilityState:'visible',
  addEventListener(k,fn){events.set(k,fn);},
  removeEventListener(k,fn){if(fn===events.get(k))events.delete(k);},
  body:{append:n=>lines.add(n)},
  createElement:()=>({setAttribute(k,v){this[k]=v;},remove(){lines.delete(this);}})
 };
 const start=name=>loading.begin(doc,name,()=>running.push(name),clock);
 return {start,tick,tasks,running,lines,events,doc};
}
test('v1.214.6 · opening has no minimum wait and correct feedback deadlines',()=>{
 const {tick,start,tasks,running,lines}=fixture();
 const stop=start('草稿筆記');
 tick(299);assert.equal(lines.size,0);
 tick(1);assert.equal(lines.size,1);
 const [bar]=lines;
 assert.equal(bar.role,'progressbar');
 assert.equal(bar['aria-label'],'正在開啟草稿筆記');
 tick(699);assert.deepEqual(running,[]);
 tick(1);assert.deepEqual(running,['草稿筆記']);
 stop();stop();assert.equal(lines.size+tasks.size,0);
});
test('cancel or finish clears feedback and queued callbacks at every stage',()=>{
 for(const ms of [0,299,300,999,1001]){
  const {tick,start,tasks,running,lines}=fixture();
  const stop=start('標籤管理');
  const late=Array.from(tasks.values());
  tick(ms);stop();tick(3000);late.forEach(job=>job.fn());
  assert.equal(lines.size+tasks.size,0);
  assert.equal(running.length,ms>=1000?1:0);
 }
});
test('superseded navigation cannot clear the latest progress indicator',()=>{
 const {tick,start,running,lines}=fixture();
 const first=start('草稿筆記');tick(280);
 const next=start('標籤管理');first();tick(300);first();
 assert.equal(lines.size,1);tick(700);
 assert.deepEqual(running,['標籤管理']);next();assert.equal(lines.size,0);
});
test('hidden view completes layout without awaiting throttled frames or timers',async()=>{
 let count=0;
 await loading.layoutReady({visibilityState:'hidden',documentElement:{getBoundingClientRect(){count++;}}});
 assert.equal(count,1);
});
test('visible view settles after paint, becoming hidden or timeout and clears listeners',async()=>{
 for(const mode of ['paint','hide','timer']){
  const {doc,tick,tasks,events}=fixture();
  if(mode==='timer')doc.defaultView.requestAnimationFrame=()=>999;
  const ready=loading.layoutReady(doc);
  tick(16);assert.equal(events.size,1);
  if(mode==='hide')events.get('visibilitychange')();
  else tick(mode==='timer'?94:16);
  await ready;assert.equal(tasks.size+events.size,0);
 }
});
