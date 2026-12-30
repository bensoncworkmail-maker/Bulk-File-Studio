'use strict';

// Use a real isolated note and the native menu template. Suppress the blocking
// popup only. All test destinations below are inert and are never launched.
module.exports=async function({sticker,js,wait,test,snap,resize,delay,editNote,fits,clip,dest}){
 const {Menu}=require('electron');
 const run=code=>js(code,sticker),$=sel=>'document.querySelector('+JSON.stringify(sel)+')';
 const editor=$('#draft-rich'),reader=$('#draft-reader'),paper=$('#record');
 const key=k=>run(editor+'.dispatchEvent(new KeyboardEvent("keydown",{key:'+JSON.stringify(k)+',bubbles:true,cancelable:true}))');
 const saved=value=>wait('window.logSticker.readDraft().then(d=>d.body==='+JSON.stringify(value)+')',sticker);
 await resize(sticker,382,324);
 sticker.focus();
 const sizes=()=>run(`(()=>{
  const p=${paper},e=${editor};
  return [p.clientWidth,p.clientHeight,p.scrollHeight,p.scrollTop,e.offsetWidth,e.offsetHeight,document.querySelector('#draft-bar').offsetHeight];
 })()`);
 const line='顯示測試';
 await editNote(Array(10).fill(line).join('\n'));
 const initial=await sizes();
 await saved(Array(10).fill(line).join('\n'));
 const saving=await sizes();
 await delay(1770);
 const idle=await sizes();
 require('node:fs').writeFileSync(dest+'-note-layout.json',JSON.stringify({initial,saving,idle}));
 test(initial[6]===0&&JSON.stringify(initial)===JSON.stringify(saving)&&JSON.stringify(saving)===JSON.stringify(idle),'auto status keeps geometry before and after save at 382 x 324');
 await editNote('Testing');await saved('Testing');
 await run(`(()=>{const text=${editor}.firstElementChild.firstChild;getSelection().collapse(text,1);})()`);
 const point=await run(`(()=>{const b=${paper}.getBoundingClientRect();return {x:Math.round(b.left+32),y:Math.round(b.bottom-32)}})()`);
 for(const type of ['mouseDown','mouseUp'])sticker.sendInputEvent({type,...point,button:'left',clickCount:1});
 await delay(150);
 test(await run(`document.activeElement===${editor}&&getSelection().anchorOffset===7&&getComputedStyle(${editor}).outlineStyle==='none'`),'blank paper places caret after Testing without drawing an editor border');
 await key('Tab');
 test(await run(`getComputedStyle(${editor}).outlineStyle==='solid'`),'persistent keyboard focus cue');
 await run(`${editor}.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}))`);
 const urls=Array.from({length:6},(_,i)=>'https://example.org/g/project-notes/c/'+('abcdef0123456789'.repeat(3))+i+'?x=2&n=3');
 const unc='\\\\server\\Team files\\folder\\item 1.txt';
 const drive='C:\\My Folder\\note.txt';
 const body=[...urls,unc,drive].join('\n');
 await editNote(body);
 await saved(body);
 const revision=await run('window.logSticker.readDraft().then(d=>d.version)');
 const full=()=>run(`Array.from(${editor}.querySelectorAll('[data-line]'),e=>e.textContent).join('\\n')===${JSON.stringify(body)}&&${reader}.hidden&&document.getElementById('content-actions').hidden&&!document.querySelector('#draft-rich button')`);
 test(await full()&&await run("document.querySelectorAll('[data-link=url]').length===6&&document.querySelectorAll('[data-link=path]').length===2"),'Plan C keeps every URL and path with no row or footer buttons');
 await resize(sticker,165,180);
 test(await fits('#record',sticker)&&await fits('#draft-rich',sticker),'soft wrap full URL, query, drive and UNC with spaces at 165px');
 await run(paper+'.scrollTop=0');await snap('links-full',sticker);
 // Exercise the real event path without ever opening a browser.
 const {shell}=require('electron'),priorOpen=shell.openExternal,launches=[];
 shell.openExternal=async url=>{launches.push(url);};
 try{
  sticker.focus();
  const pos=await run("(()=>{let el=document.querySelector('[data-link=url]');let b=el.getClientRects()[0];return {x:Math.round(b.left+10),y:Math.round(b.top+b.height/2),pointer:getComputedStyle(el).cursor}})()");
  test(pos.pointer==='pointer','RF61 link fragment pointer');
  const hit=(n,modifiers=[])=>{
   for(const type of ['mouseDown','mouseUp'])sticker.sendInputEvent({type,x:pos.x,y:pos.y,button:'left',clickCount:n,modifiers});
  };
  hit(1);await delay(80);
  test(!launches.length&&await run("getSelection().isCollapsed&&document.querySelector('[data-link=url]').contains(getSelection().anchorNode)"),'RF49 single click places the caret');
  hit(2);await delay(140);
  test(launches.length===1&&launches[0]===urls[0],'RF50 double click opens the exact wrapped link once');
  hit(1,['control']);hit(2,['control']);await delay(120);
  test(launches.length===1,'RF62 suppress rapid duplicate launches');
  await delay(550);
  hit(1,['control']);await delay(120);
  test(launches.length===2,'RF51 Ctrl-click retained');
  await delay(560);
  for(const [type,dx] of [['mouseDown',0],['mouseMove',36],['mouseUp',36]]){
   sticker.sendInputEvent({type,x:pos.x+dx,y:pos.y,button:'left',clickCount:1,modifiers:['control']});
  }
  await delay(100);
  test(launches.length===2,'RF63 Ctrl-drag across link fragments does not launch');
 }finally{shell.openExternal=priorOpen;}
 await run(`(()=>{
  const link=document.querySelector('[data-link=url]');
  const r=document.createRange();r.selectNodeContents(link);const s=getSelection();
  s.removeAllRanges();s.addRange(r);
 })()`);
 test(await run('getSelection().toString()')===urls[0],'selection across visual breaks preserves literal query string');
 const original=Menu.buildFromTemplate;
 let rows;
 async function choose(selector,label){
  rows=null;
  await run($(selector)+'.dispatchEvent(new MouseEvent("contextmenu",{bubbles:true,cancelable:true,clientX:16,clientY:33}))');
  for(let i=0;i<60&&!rows;i++)await delay(40);
  const action=rows?.find(item=>item.label===label);
  if(!action)throw Error('Missing menu item '+label+': '+JSON.stringify(rows?.map(i=>i.label)));
  await action.click();
 }
 try{
  Menu.buildFromTemplate=function(template){
   const menu=original.call(Menu,template);
   if(template.some(item=>/編輯連結原文|精簡連結顯示|顯示完整原文/.test(item.label))){
    rows=template;menu.popup=options=>options.callback();
   }
   return menu;
  };
  const link='[data-link=url]',location='[data-link=path]';
  await choose(link,'複製完整網址');test(clip()===urls[0],'native menu copies stored unsplit URL');
  await choose(location,'複製完整路徑');test(clip()===unc,'UNC copy is exact, without file access');
  await choose(link,'移除連結格式');await wait("!!document.querySelector('[data-link=url][data-plain]')",sticker);
  test(await full(),'remove link presentation without mutating text');
  await choose(link,'恢復連結格式');await wait("!document.querySelector('[data-link=url][data-plain]')",sticker);
  await resize(sticker,310,260);
  await choose(link,'設定精簡顯示名稱…');await wait("document.querySelector('#link-name').open",sticker);
  await run("document.querySelector('#link-label').value='工作安排';document.querySelector('#link-name-form').requestSubmit()");
  await wait("!document.querySelector('#link-name').open",sticker);
  test(await full(),'label never replaces original Plan C body');
  await choose('#sticker-header','精簡連結顯示（F2）');
  await wait(reader+".textContent.includes('工作安排')&&!"+reader+'.hidden',sticker);
  test(await run("document.querySelectorAll('.draft-url').length===8")&&await fits('#record',sticker),'opt-in compact reader includes local labels and both kinds of path');
  await snap('links',sticker);
  await choose('.draft-url .sticker-link','編輯連結原文');
  await wait('getSelection().toString()==='+JSON.stringify(urls[0]),sticker);
  test(await full(),'edit link restores full body and selects exact range');
 }finally{Menu.buildFromTemplate=original;}
 await key('F2');await wait('!'+reader+'.hidden',sticker);
 await key('F2');await wait(reader+'.hidden',sticker);
 test(await full()&&await run('window.logSticker.readDraft().then(d=>d.version==='+revision+')'),'F2 is reversible and independent of draft version');
 await editNote('');await saved('');
 test(await run("window.logSticker.draftLink("+revision+",0,'copy').then(()=>false,()=>true)"),'stale link rejected');
};
