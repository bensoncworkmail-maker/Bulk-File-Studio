'use strict';
// The worker never opens another window. Electron reveals the anchor in the
// user gesture, then the worker augments only that selection.
const running=new WeakSet();
async function revealSelection(owner,shell,icons,folder,items){
 if(!owner||owner.isDestroyed()||!items.length)throw Error('無法定位輸出');
 if(running.has(owner))return {selected:0,reason:'busy'};
 running.add(owner);
 const start=Date.now(),pinned=owner.isAlwaysOnTop();
 const restore=()=>{if(!owner.isDestroyed())owner.setAlwaysOnTop(true);};
 try{
  const handle=owner.getNativeWindowHandle().readUInt32LE(0);
  if(pinned)owner.setAlwaysOnTop(false);
  shell.showItemInFolder(items[0]);
  let state;
  try{state=await icons.reveal(folder,items,handle);}
  catch{state={reason:'worker-error',selected:0};}
  return {...state,elapsed:Date.now()-start};
 }finally{
  running.delete(owner);
  if(pinned&&!owner.isDestroyed()){
   if(owner.isFocused())restore();else owner.once('focus',restore);
  }
 }
}
module.exports={revealSelection};
