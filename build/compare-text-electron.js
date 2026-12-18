'use strict';
// Only generated pairs and text-compare-run are reachable in this isolated window.
const {app,BrowserWindow,ipcMain}=require('electron');
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {register}=require('../src/text-compare-ipc');
const root=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'text-ui-'));
app.setPath('userData',root);
const stress=process.argv.includes('--stress'),profile=stress||process.argv.includes('--profile');
const capacityProbe=process.argv.includes('--phase1'),arg=process.argv.at(-1);
const combined=capacityProbe&&arg==='combined',value=combined?200000:Number(arg);
const highLines=capacityProbe?value===200000:process.argv.includes('--lines');
assert.ok((capacityProbe?[64,200000]:highLines?[50000,75000,100000]:[8,16,32]).includes(value));
const rows=highLines?value:value*1024,interval=highLines?100:16;
const size=combined?64*1024**2:rows*(highLines?96:1024),mib=size/1024**2;

function fixture(right,big5){
 const bytes=Buffer.alloc(size,32);
 for(let i=0;i<rows;i++){
  const start=Math.floor(i*size/rows),end=Math.floor((i+1)*size/rows),last=i===rows-1;
  bytes.write('select '+i+' as id, '+(right&&(i+1)%interval===0?'2':'1')+' as value; -- '+(last?'ENDMARK ':''),start);
  if(!big5||(i+1)%interval===0){
   if(big5&&right)Buffer.from('a4a4a4e5','hex').copy(bytes,start+58);
   else bytes.write('中文',start+58);
  }
  bytes[end-1]=10;
 }
 const name=(big5?'legacy':'unicode')+(right?'right':'left')+'.sql',file=path.join(root,name);
 fs.writeFileSync(file,bytes);
 return file;
}
async function interact(pair,count,big5,interval){
 const el=id=>document.getElementById('text-compare-'+id);
 const viewport=el('results'),checks=[];
 const stalls=[],events={scroll:0,visibility:0,focus:0,blur:0};
 const listeners=new AbortController();
 for(const [target,type,key] of [[viewport,'scroll','scroll'],[document,'visibilitychange','visibility'],[window,'focus','focus'],[window,'blur','blur']]){
  target.addEventListener(type,()=>events[key]++,{passive:true,signal:listeners.signal});
 }
 let frames=0,stage='open',readyMs=null,searchMs=null,ipcMs=0;
 const start=performance.now();
 function snapshot(){
  const mounted=el('rows').querySelectorAll('tr[data-index]');
  return {visibility:document.visibilityState,focused:document.hasFocus(),scrollEvents:events.scroll,top:viewport.scrollTop,height:viewport.clientHeight,scrollHeight:viewport.scrollHeight,
   first:mounted.length?Number(mounted[0].dataset.index):null,last:mounted.length?Number(mounted[mounted.length-1].dataset.index):null};
 }
 async function boundary(bottom){
  stage=bottom?'bottom':'top';
  const at=performance.now(),initial=frames,previous=events.scroll;
  viewport.scrollTop=bottom?viewport.scrollHeight:0;
  let stable=0;
  do{
   await paint();
   const row=el('row-'+(bottom?count-1:0)),bounds=viewport.getBoundingClientRect();
   const rect=row?.getBoundingClientRect(),header=viewport.querySelector('thead')?.getBoundingClientRect();
   const visible=rect&&rect.height>0&&rect.bottom>Math.max(bounds.top,header?.bottom||0)&&rect.top<bounds.bottom;
   const distance=bottom?viewport.scrollHeight-viewport.clientHeight-viewport.scrollTop:viewport.scrollTop;
   stable=visible&&Math.abs(distance)<=2?stable+1:0;
  }while(stable<2&&performance.now()-at<3000);
  checks.push({stage,waitMs:Math.round(performance.now()-at),frames:frames-initial,eventDelta:events.scroll-previous,...snapshot()});
  if(stable<2)throw Error('boundary');
 }

 // A timer can detect a stall, but can never satisfy a visual assertion.
 function nextFrame(){
  return new Promise(resolve=>{
   const id=requestAnimationFrame(()=>{clearTimeout(timer);frames++;resolve(true);});
   const timer=setTimeout(()=>{cancelAnimationFrame(id);resolve(false);},750);
  });
 }
 async function paint(){
  if(await nextFrame())return;
  const stall={stage,atMs:Math.round(performance.now()-start),frames,...snapshot()};
  stalls.push(stall);
  stall.native=await window.benchCommand('repaint');
  stall.recovered=await nextFrame();
  if(!stall.recovered)throw Error('frame');
 }
 async function ready(){
  while(el('page').getAttribute('aria-busy')==='true'){
   if(performance.now()-start>20000)throw Error('busy');
   await new Promise(resolve=>setTimeout(resolve,10));
  }
  if(!el('error').hidden)throw Error(el('error').textContent);
  await paint();await paint();
 }
 try{
  window.favoritesUI={show:()=>true};
  window.textCompareAPI.compare=async(...args)=>{
   const at=performance.now(),result=await window.benchCommand('run',args);
   ipcMs=performance.now()-at;
   return result;
  };

  const opened=performance.now();
  if(!window.textCompareUI.openZip(pair,()=>true,{kind:'file'}))throw Error('Cannot open comparison');
  await ready();
  if(big5){
   stage='codec';el('codec-right').value='big5';
   el('codec-right').dispatchEvent(new Event('change'));
   await ready();
  }
  readyMs=Math.round(performance.now()-opened);stage='search';
  el('find-toggle').click();
  const search=performance.now();
  for(const side of ['left','right']){
   const input=el('find-'+side);
   input.value='ENDMARK';input.dispatchEvent(new Event('input'));
   el('find-next-'+side).click();await paint();await paint();
   if(!el('find-count-'+side).textContent.includes('1／1'))throw Error('Search failed');
  }
  searchMs=Math.round(performance.now()-search);
  await boundary(false);
  await boundary(true);
  // Reverse a pending jump before the next frame. Exercise wrapped and unwrapped heights.
  el('wrap').click();
  viewport.scrollTop=viewport.scrollHeight;
  await boundary(false);
  el('wrap').click();
  await boundary(true);
  stage='content';
  const last=el('row-'+(count-1));
  if(!last||!last.textContent.includes('中文')||last.getBoundingClientRect().top>=viewport.getBoundingClientRect().bottom)throw Error('Bottom row missing');
  if(big5&&(!el('warning').textContent.includes('唯讀')||!last.lastElementChild.textContent.includes('中文')))throw Error('Big5 failed');
  if(!el('status').textContent.includes(count/interval+' 處差異'))throw Error('Difference count: '+el('status').textContent);
  const readOnly=el('review').hidden&&el('edit').disabled&&el('review-preview').disabled;
  stage='return';el('back').click();
  if(el('rows').querySelector('tr[data-index]'))throw Error('Previous result retained');
  return {frames,events,stalls,frameTimeouts:stalls.length,readyMs,ipcRoundTripMs:Math.round(ipcMs),searchMs,readOnly,checks};
 }catch(error){
  const failure=/差異太多|比較逾時/.test(error.message)?'diff-timeout':
   error.message==='boundary'?stage+'-row-not-visible':error.message==='frame'?'render-stalled':stage+'-failed';
  const phase=error.message==='frame'||error.message==='boundary'?'render':
   stage==='open'||stage==='codec'?'compare':'interaction';
  return {failure,phase,stage,events,stalls,frameTimeouts:stalls.length,frames,elapsedMs:Math.round(performance.now()-start),
   readyMs,searchMs,ipcRoundTripMs:Math.round(ipcMs),checks,...snapshot()};
 }finally{listeners.abort();}
}
// Require two real frames after show. A timeout only requests a repaint.
async function firstFrames(){
 const start=performance.now();
 let frames=0;
 const waits=[];
 for(const delay of [1500,2500]){
  const painted=await new Promise(resolve=>{
   let id=requestAnimationFrame(tick);
   function tick(){
    if(++frames===2){clearTimeout(timer);resolve(true);}
    else id=requestAnimationFrame(tick);
   }
   const timer=setTimeout(()=>{cancelAnimationFrame(id);resolve(false);},delay);
  });
  if(painted)break;
  waits.push(Math.round(performance.now()-start));
  if(waits.length===1)await window.benchCommand('repaint');
 }
 return {frames,waits,elapsedMs:Math.round(performance.now()-start),visibility:document.visibilityState,focused:document.hasFocus()};
}

async function run(startup=[]){
 const win=new BrowserWindow({width:1200,height:800,show:false,webPreferences:{offscreen:process.platform==='linux'&&!process.env.DISPLAY,preload:path.join(__dirname,'compare-ui-preload.js'),backgroundThrottling:false,contextIsolation:true,sandbox:true,nodeIntegration:false}});
 const wc=win.webContents;
 const created=performance.now();
 const ready=new Promise(resolve=>win.once('ready-to-show',()=>resolve(true)));
 const nativeState=()=>({visible:win.isVisible(),focused:win.isFocused(),minimized:win.isMinimized(),
  backgroundThrottling:wc.getBackgroundThrottling(),offscreen:wc.isOffscreen()});
 wc.on('render-process-gone',()=>{console.error('render-process-gone');app.exit(1);});
 const read=name=>fs.readFileSync(path.join(__dirname,'../src',name),'utf8');
 const index=read('index.html');
 const body=index.slice(index.indexOf('<body')).replace(/<script[^>]*>[^<]*<\/script>/g,'').replace('text-compare-page zip-update-page hidden','text-compare-page zip-update-page');
 const css=['style','themes','zip-update','text-compare'].map(n=>read(n+'.css')).join('\n');
 await win.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent('<!doctype html><meta charset=utf-8><meta http-equiv="Content-Security-Policy" content="default-src \'none\';style-src \'unsafe-inline\'"><style>'+css+'</style>'+body));
 const js=code=>wc.mainFrame.executeJavaScript(code);
 await js('window.textCompareAPI={};true');
 for(const n of ['view','merge','scroll','ui'])await js(read('text-compare-'+n+'.js'));
 let handler,remember,mainMs;
 register({capacityProbe,handle:(key,fn)=>{if(key==='text-compare-run')handler=fn;if(key==='text-compare-drop')remember=fn;}});
 ipcMain.handle('benchmark',async(event,action,args)=>{
  if(event.sender!==wc||event.senderFrame!==wc.mainFrame)throw Error('Invalid benchmark');
  if(action==='repaint'){
   const state=nativeState();
   wc.invalidate();
   return state;
  }
  if(action!=='run')throw Error('Invalid benchmark');
  const start=performance.now();
  const result=await handler(event,...args,true);
  mainMs=Math.round(performance.now()-start);
  assert.equal(result.rows.length,rows);
  return result;
 });
 function sample(){
  const metrics=app.getAppMetrics();
  function read(pid){
   const {workingSetSize,privateBytes}=metrics.find(p=>p.pid===pid).memory;
   return {workingKiB:workingSetSize,privateKiB:privateBytes??null};
  }
  const main=read(process.pid),renderer=read(wc.getOSProcessId());
  return {main,renderer,total:main.workingKiB+renderer.workingKiB};
 }
 // Offscreen Linux and slow compositors may not send ready-to-show.
 let timeout;
 const readyToShow=await Promise.race([ready,new Promise(resolve=>{timeout=setTimeout(()=>resolve(false),2000);})]);
 clearTimeout(timeout);
 win.show();
 const attempt={attempt:startup.length+1,readyToShow,showMs:Math.round(performance.now()-created),
  ...await js('('+firstFrames.toString()+')()'),native:nativeState()};
 startup.push(attempt);
 if(attempt.frames!==2){
  attempt.failure='render-stalled';
  if(startup.length<3){
   ipcMain.removeHandler('benchmark');
   win.destroy();
   return run(startup);
  }
  console.log(JSON.stringify({mib,lines:rows,phase:'startup',stage:'startup',failure:attempt.failure,startup,mainMs:null}));
  throw Error(attempt.failure);
 }
 const cases=capacityProbe?[false,true]:highLines?[false]:profile?Array.from({length:10},(_,i)=>!stress||i%2===1):[false,true];
 for(const [index,big5] of cases.entries()){
  // Every size goes through the application's local drop and bounded read handlers.
  const pair=await remember(null,['local-1','local-2'],[fixture(false,big5),fixture(true,big5)]);
  mainMs=null;
  const nativeStart=nativeState(),before=sample();let peak=before;
  let rendererPeakKiB=before.renderer.workingKiB;
  const timer=setInterval(()=>{
   const current=sample();
   rendererPeakKiB=Math.max(rendererPeakKiB,current.renderer.workingKiB);
   if(current.total>peak.total)peak=current;
  },40);
  try{
   const report=await js('('+interact.toString()+')('+JSON.stringify(pair)+','+rows+','+big5+','+interval+').catch(()=>({failure:"interaction-failed",phase:"interaction"}))');
   if(index===0)report.startup=startup;
   report.rendererPeakKiB=rendererPeakKiB;
   if(capacityProbe)report.profile='phase1';
   report.sourceRoute='text-compare-drop';
   report.nativeStart=nativeStart;
   report.nativeEnd=nativeState();
   if(report.failure){
    console.log(JSON.stringify({mib,lines:rows,big5,cycle:index+1,mainMs,peak,...report}));
    throw Error(report.failure);
   }
   assert.equal(report.readOnly,mib>8||big5||rows>50000);
   assert.ok(report.frames>0&&report.stalls.every(stall=>stall.recovered));
   clearInterval(timer);
   const returned=performance.now(),samples=[];
   const delays=profile&&index===cases.length-1?[250,1000,5000,15000,30000]:[250];
   for(const delay of delays){
    await new Promise(resolve=>setTimeout(resolve,Math.max(0,delay-(performance.now()-returned))));
    samples.push({ms:Math.round(performance.now()-returned),...sample()});
   }
   console.log(JSON.stringify({mib,lines:rows,big5,cycle:index+1,blocks:rows/interval,mainMs,...report,before,peak,samples,sampledPeakKiB:peak.total,afterReturnKiB:samples[0].total,electron:process.versions.electron,node:process.versions.node,platform:process.platform}));
  }finally{clearInterval(timer);}
 }
}
setTimeout(()=>app.exit(1),profile?210000:90000).unref();
app.on('window-all-closed',()=>{}); // Rebuilds can briefly leave no windows.
app.whenReady().then(()=>run()).then(()=>app.quit(),e=>{console.error(e.message);app.exit(1);});
