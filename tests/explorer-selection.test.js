'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {revealSelection}=require('../src/explorer-selection');
function fixture(){
 const events=[],items=['a.zip','b.zip'];
 const owner={isDestroyed:()=>false,isFocused:()=>false,isAlwaysOnTop:()=>true,setAlwaysOnTop:b=>events.push(b),once:(name,fn)=>{assert.equal(name,'focus');owner.restore=fn;},getNativeWindowHandle:()=>Buffer.from([15,0,0,0])};
 const shell={showItemInFolder:x=>events.push(x)};
 return {events,owner,start:reveal=>revealSelection(owner,shell,{reveal},'out',items)};
}
test('UX111 Electron anchors once before extending selection and restores pin on return',async()=>{
 const {start,events,owner}=fixture();
 const result=await start((folder,items,handle)=>{
  assert.deepEqual(events,[false,'a.zip']);assert.deepEqual(items,['a.zip','b.zip']);assert.equal(handle,15);
  return {selected:2,reason:'verified',foreground:true};
 });
 assert.equal(result.selected,2);owner.restore();assert.deepEqual(events,[false,'a.zip',true]);
});
test('UX125 simultaneous clicks and worker errors never reopen Explorer',async()=>{
 const {start,events}=fixture();let finish;
 const task=start(()=>new Promise((resolve,reject)=>{finish=reject;}));
 assert.equal((await start()).reason,'busy');finish(Error('timeout'));
 const state=await task;assert.equal(state.selected,0);assert.equal(state.reason,'worker-error');
 assert.deepEqual(events,[false,'a.zip']);
});
