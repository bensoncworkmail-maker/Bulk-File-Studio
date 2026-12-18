'use strict';
// Isolate the real comparison page, with no write commands or application profile.
const {app,BrowserWindow,ipcMain}=require('electron');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {FileCompare}=require('../src/file-compare-core');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'bfs-ui-'));
app.setPath('userData',root);
async function run(){
 const sync=process.argv.includes('--sync');
 const content=process.argv.includes('--content');
 const navigation=process.argv.includes('--navigation');
 const engine=new FileCompare(path.join(root,'profile'),{concurrency:process.argv.includes('--serial')?1:undefined});
 await engine.setPair(['left','right'].map(side=>{
  const dir=path.join(root,side);fs.mkdirSync(dir);
  for(let i=0;i<(sync?100:1000);i++)fs.writeFileSync(path.join(dir,String(i)),Buffer.alloc(1024,i%256));
  if(sync)fs.writeFileSync(path.join(dir,side+'-only'),side);
  if(navigation&&side==='right')for(const i of [1,2,805])fs.writeFileSync(path.join(dir,String(i)),'changed');
  return dir;
 }));
 const windowStart=performance.now();
 const win=new BrowserWindow({width:1200,height:800,webPreferences:{offscreen:process.platform==='linux'&&!process.env.DISPLAY,sandbox:true,contextIsolation:true,backgroundThrottling:false,preload:path.join(__dirname,'compare-ui-preload.js')}});
 win.webContents.on('render-process-gone',(_,details)=>{console.error(details);app.exit(1);});
 ipcMain.handle('benchmark',async(event,action,value)=>{
  if(event.sender!==win.webContents)throw Error('Unexpected sender');
  if(content&&action==='inspect-content')return {result:await engine.guard(()=>require('../src/compare-content').inspectPair(engine)),mainMs:0};
  if(navigation&&action==='stage-review')return {result:await engine.stageReview(value),mainMs:0};
  if(sync&&action==='duplicates')return {result:await engine.duplicates(value),mainMs:0};
  if(sync&&action==='preview')return {result:await engine.preview(value),mainMs:0};
  if((navigation||sync)&&action==='decide')return {result:engine.decide(value),mainMs:0};
  if(navigation&&action==='decision-counts')return {result:engine.decisionRows(value).counts,mainMs:0};
  if(!['state','compare','list'].includes(action))throw Error('Unexpected request');
  const start=performance.now();
  const result=action==='state'?{...engine.state(),locations:[]}:action==='compare'?await engine.compare(value.exclude,value.archives,value.method):engine.list(value);
  return {result,mainMs:performance.now()-start};
 });
 const read=name=>fs.readFileSync(path.join(__dirname,'../src',name),'utf8');
 const index=read('index.html'),page=index.slice(index.indexOf('<section id="file-compare-page"'),index.indexOf('<section id="text-compare-page"')).replace('zip-update-page hidden','zip-update-page');
 const css=['style.css','themes.css','zip-update.css','file-compare.css'].map(read).join('\n');
 await win.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent('<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'"><style>'+css+'</style>'+page));
 const loadMs=performance.now()-windowStart;
 if(content){
  const checks=await require('./compare-content-check')(win,engine,root,read);
  console.log(JSON.stringify({platform:process.platform,electron:process.versions.electron,...checks}));
  return;
 }
 const result=await win.webContents.executeJavaScript(`(async()=>{
  const calls=[],frames=[];
  async function paint(phase){
   const start=performance.now(),visible=document.visibilityState,focused=document.hasFocus();
   let id,timer;
   const painted=await new Promise(resolve=>{
    timer=setTimeout(()=>{cancelAnimationFrame(id);resolve(false);},1500);
    id=requestAnimationFrame(()=>{id=requestAnimationFrame(()=>{clearTimeout(timer);resolve(true);});});
   });
   frames.push({phase,visible,focused,painted,waitMs:performance.now()-start});
   return painted;
  }
  window.settingsUI={get:()=>({compareWorkspace:{width:34,tree:false,profiles:[]}})};
  window.fileCompareAPI={command:async(action,value)=>{
   const start=performance.now(),{result,mainMs}=await window.benchCommand(action,value);
   const roundTripMs=performance.now()-start;
   calls.push({action,mainMs,roundTripMs,bridgeEstimateMs:roundTripMs-mainMs});
   return result;
  }};
  ${read('table-selection.js')}
  ${read('file-compare-ui.js')}
  const el=id=>document.getElementById('file-compare-'+id);
  const start=performance.now();
  await window.fileCompareUI.activate();
  const activated=performance.now();
  const first=await paint('first');
  const firstPaint=performance.now();
  await window.fileCompareUI.activate();const warm=await paint('warm');
  if(el('run').disabled)throw Error(el('status').textContent);
  const click=performance.now();el('run').click();
  while(window.fileCompareUI.isBusy())await new Promise(resolve=>setTimeout(resolve,8));
  const ready=performance.now();
  if(el('rows').querySelectorAll('[data-compare-row]').length!==100)throw Error(el('status').textContent);
  const rendered=await paint('results');
  if(${sync}){
   const idle=async()=>{while(window.fileCompareUI.isBusy())await new Promise(resolve=>setTimeout(resolve,8));};
   el('duplicates').click();await idle();
   const dialog=document.querySelector('dialog[open]');
   if(!dialog||!dialog.textContent.includes('100 組'))throw Error('Duplicate groups: '+el('status').textContent);
   dialog.querySelector('td button').click();
   if(!dialog.querySelector('table').textContent.includes('候選'))throw Error('Candidate missing');
   dialog.close();
   el('next').click();await idle();
   for(const side of ['left','right']){
    const row=[...el('rows').children].find(r=>r.children[1].textContent===side+'-only');
    const select=row.querySelector('select');select.value=side;select.dispatchEvent(new Event('change'));await idle();
   }
   el('sync').click();await idle();
   if(el('preview-rows').children.length!==2||!el('preview-summary').textContent.includes('雙向同步')||el('apply').disabled)throw Error('Directions: '+el('status').textContent);
   return {duplicateGroups:100,candidates:true,previewDirections:2};
  }
  if(${navigation}){
   const step=async(id,name,lists)=>{
    const before=calls.length;
    el(id).click();
    while(window.fileCompareUI.isBusy())await new Promise(resolve=>setTimeout(resolve,8));
    const row=el('rows').querySelector('.file-compare-active-diff');
    if(row?.children[1].textContent!==name||calls.length-before!==lists)throw Error('Navigation failed: '+name+' '+el('status').textContent);
    if(!el('status').textContent.includes('沒有更多')&&document.activeElement!==row)throw Error('Row lost focus');
   };
   await step('next-diff','1',0);
   await step('next-diff','2',0);
   await step('next-diff','805',1);
   await step('next-diff','805',1);
   await step('prev-diff','2',1);
   const reviewChecks=await (${require('./compare-ui-review').toString()})(el);
   el('query').value='';
   const runMethod=async id=>{
    el(id).click();
    while(window.fileCompareUI.isBusy())await new Promise(resolve=>setTimeout(resolve,8));
   };
   for(const method of ['basic','quick']){
    el('method').value=method;el('method').dispatchEvent(new Event('change'));
    await runMethod('run');
    if(el('full').hidden||!el('errors').textContent.includes('唯讀')||
       ['preview','apply','delivery-preview','filtered-action','output'].some(id=>!el(id).disabled)||
       el('rows').querySelector('[data-review-action],select')||
       !el('rows').textContent.includes(method==='basic'?'未驗證':'不同'))throw Error('Comparison mode: '+method+' '+el('status').textContent);
   }
   await runMethod('full');
   if(!el('full').hidden||el('method').value!=='full'||!el('rows').querySelector('[data-review-action]')||!el('preview').disabled)throw Error('Full rescan failed');
   // Exercise renderer guards independently of the expensive 1 GiB disk test.
   const command=window.fileCompareAPI.command;
   window.fileCompareAPI.command=async(action,value)=>{
    const response=await command(action,value);
    if(action==='compare'||action==='list'){
     response.readOnly=true;response.largeFiles=1;
     if(response.rows)response.rows[0].large=true;
    }
    return response;
   };
   el('query').value='';el('rerun').click();
   while(window.fileCompareUI.isBusy())await new Promise(resolve=>setTimeout(resolve,8));
   if(el('errors').hidden||!el('errors').textContent.includes('超過寫入上限')||
      ['preview','apply','delivery-preview','filtered-action','output'].some(id=>!el(id).disabled)||
      el('rows').querySelector('[data-review-action],select')||!el('rows').textContent.includes('大檔唯讀'))throw Error('Read-only controls failed: '+el('status').textContent+' '+el('errors').textContent+' '+el('rows').textContent.slice(0,80));
   return {navigation:true,steps:5,reviewChecks,readOnlyChecks:true,methodChecks:true};
  }
  return {frames,activateMs:first?firstPaint-start:null,activateTaskMs:activated-start,frameWaitMs:firstPaint-activated,warmActivateMs:warm?click-firstPaint:null,interactiveMs:ready-click,renderMs:rendered?performance.now()-click:null,calls};
 })()`);
 console.log(JSON.stringify({loadMs,concurrency:engine.concurrency,electron:process.versions.electron,platform:process.platform,...result}));
}
setTimeout(()=>{console.error('UI benchmark timeout');app.exit(1);},150000).unref();
app.whenReady().then(run).then(()=>app.quit(),error=>{console.error(error);app.exit(1);});
