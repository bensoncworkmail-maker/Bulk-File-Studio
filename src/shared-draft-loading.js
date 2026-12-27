'use strict';

// Workspace, draft editor and F1 share the same deadlines. Use the elapsed
// time since the request, never a minimum display duration.
(()=>{
 const progressAt=300,noticeAt=1000;
 function begin(doc,name,showNotice,clock=globalThis){
  let line,stopped=false;
  const progress=clock.setTimeout(()=>{
   if(stopped)return;
   line=doc.createElement('div');
   line.className='studio-opening-progress';
   line.setAttribute('role','progressbar');
   line.setAttribute('aria-label','正在開啟'+name);
   doc.body.append(line);
  },progressAt);
  const notice=clock.setTimeout(()=>{
   if(!stopped)showNotice();
  },noticeAt);
  return ()=>{
   if(stopped)return;
   stopped=true;
   clock.clearTimeout(progress);
   clock.clearTimeout(notice);
   line?.remove();
  };
 }

 // The detached WebContentsView is deliberately hidden until its target
 // is ready. Waiting for a background animation/timer here delays every
 // reattachment. Flush the requested layout while it is still hidden.
 async function layoutReady(doc){
  if(doc.visibilityState==='hidden'){
   doc.documentElement.getBoundingClientRect();
   return;
  }
  await new Promise(resolve=>{
   const win=doc.defaultView;
   let frame;
   const finish=()=>{
    win.clearTimeout(timer);
    win.cancelAnimationFrame(frame);
    doc.removeEventListener('visibilitychange',finish);
    resolve();
   };
   const timer=win.setTimeout(finish,110);
   doc.addEventListener('visibilitychange',finish);
   frame=win.requestAnimationFrame(()=>{frame=win.requestAnimationFrame(finish);});
  });
 }
 const api=Object.freeze({begin,layoutReady,progressAt,noticeAt});
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 else window.draftLoading=api;
})();
