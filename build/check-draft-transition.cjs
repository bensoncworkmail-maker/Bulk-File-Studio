'use strict';
// Only run against the isolated Electron test profile. Hold/release a real
// renderer request here, without adding test controls to the application.
module.exports=async function checkTransition({win,js,mainJS,wait,delay,test,capture,dest}){
 const fs=require('node:fs');
 const shot=async name=>fs.writeFileSync(dest+'-'+name+'.png',(await win.webContents.capturePage()).toPNG());
 const detached=()=>win.contentView.children.length===0;
 const leave=async()=>{
  await js("act('to45:ws');true");
  await wait(detached);
  await wait(()=>js("!nativeBusy"));
 };
 await wait(()=>js("!scene&&!nativeBusy&&surface==='draft'&&$('veil').hidden"));
 await mainJS(`(()=>{
  const rows=window.measure46=[];
  workspaceAPI.onDraftTransition(e=>{
   if(!e.done)rows.push({name:e.name,start:performance.now(),serial:e.serial,progress:false,notice:false});
   else{
    const row=rows.find(r=>r.serial===e.serial);
    if(row){row.ms=Math.round(performance.now()-row.start);row.failed=!!e.failed;}
   }
  });
  new MutationObserver(changes=>{
   const row=rows.at(-1);if(!row)return;
   for(const change of changes)for(const n of change.addedNodes){
    if(n.classList?.contains('studio-opening-progress'))row.progress=true;
    if(n.classList?.contains('studio-transition')&&n.getAttribute('role')==='status')row.notice=true;
   }
  }).observe(document.body,{childList:true});
 })()`);
 await js("p.new43='plain';p.md=false;newNative()");
 await js("edit(d=>{d.title='工作區切換驗收';d.body='閱讀位置與選取測試\\n'.repeat(120)});flush()");
 await js(`(()=>{
  const title=$('title');title.focus();title.setSelectionRange(1,4);
  $('paper').scrollTop=130;
  window.marker46={id:doc.id,doc,title,top:$('paper').scrollTop,history:historyOf()};
 })()`);
 const open=async(which='draft')=>{
  const i=await mainJS("window.measure46.length");
  await mainJS("document.getElementById('"+which+"-page-tab').click()");
  await wait(()=>mainJS("Number.isFinite(window.measure46["+i+"]?.ms)"));
  await wait(()=>js("surface==='"+which+"'&&!nativeBusy&&!initializing"));
 };
 for(let i=0;i<5;i++){
  await leave();await open();
  await wait(()=>js("document.activeElement===$('title')"));
  test(await js("doc===marker46.doc&&doc.id===marker46.id&&historyOf()===marker46.history&&marker46.title===$('title')&&$('title').selectionStart===1&&$('title').selectionEnd===4&&marker46.top>0&&$('paper').scrollTop===marker46.top"),
   'L46 preserves editor, selection, undo and scroll '+(i+1));
 }
 await leave();await open('tags');
 await js("$('tagsQ').value='定位';$('tagsQ').dispatchEvent(new Event('input'));true");
 await leave();await open('tags');
 test(await js("$('tagsQ').value==='定位'"),'L46 warm tag view keeps search field');
 await leave();await open();
 test(await js("doc===marker46.doc&&$('paper').scrollTop===marker46.top"),'L46 tags to draft keeps the original document');
 const timing=await mainJS("window.measure46.map(({name,ms,progress,notice,failed})=>({name,ms,progress,notice,failed}))");
 test(timing.length===8&&timing.every(r=>!r.failed&&(!r.progress||r.ms>=298)&&(!r.notice||r.ms>=998)),'L46 matched completions and no premature loading indicators');
 // Delays below are controlled by the test, not timing samples.
 await js("window.realLinks46=refreshLinks43;refreshLinks43=async valid=>{await new Promise(r=>window.release46=r);return realLinks46(valid)};true");
 await leave();
 await mainJS("workspaceAPI.tagsPage()");
 await wait(()=>mainJS("!!document.querySelector('.studio-opening-progress')"));
 test(await mainJS("!document.querySelector('.studio-transition')")&&detached()===false,'L46 progress line precedes the cancel banner');
 await shot('progress');
 await wait(()=>mainJS("!!document.querySelector('.studio-transition button')"));
 await shot('slow');
 await mainJS("document.querySelector('.studio-transition button').click()");
 await wait(detached);
 await js("window.release46();true");
 await wait(()=>js("!nativeBusy"));
 test(detached()&&await mainJS("!document.querySelector('.studio-opening-progress,.studio-transition')"),'L46 cancelled opening cannot reveal the late response');
 await js("refreshLinks43=async()=>{throw Error('test read failure')};true");
 await mainJS("workspaceAPI.tagsPage()");
 await wait(()=>mainJS("!!document.querySelector('.studio-transition[role=alert]')"));
 test(detached(),'L46 failed read keeps previous page');
 await shot('retry');
 await js("refreshLinks43=realLinks46;true");
 await mainJS("document.querySelector('.studio-transition[role=alert] button').click()");
 await wait(()=>js("surface==='tags'&&!nativeBusy"));
 await wait(()=>mainJS("!document.querySelector('.studio-transition,.studio-opening-progress')&&window.measure46.at(-1).ms>=0"));
 test(!detached(),'L46 retry returns to the requested view');
 await js("act('nav43:draft');true");
 await wait(()=>js("surface==='draft'&&!nativeBusy"));
 await js("refreshLinks43=async valid=>{await new Promise(r=>window.release46=r);return realLinks46(valid)};act('to45:tags');true");
 await wait(()=>js("!$('load45').hidden&&!!q('#load45 [data-a=cancel45]')"));
 test(await js("!$('load45').closest('[inert]')"),'L46 editor cancellation reachable');
 await capture('editor-slow');
 await js("q('#load45 [data-a=cancel45]').click();window.release46();true");
 await wait(()=>js("!nativeBusy&&!navTask45&&$('load45').hidden"));
 await js("refreshLinks43=realLinks46;true");
 test(await js("surface==='draft'&&doc===marker46.doc&&!q('.studio-opening-progress')"),'L46 cancel tag request inside editor');
 await js("act('to45:tags');true");
 await wait(()=>js("surface==='tags'&&!nativeBusy"));
 await js("act('nav43:draft');true");
 test(await js("surface==='draft'&&doc===marker46.doc"),'L46 direct tags round trip');
 return timing;
};
