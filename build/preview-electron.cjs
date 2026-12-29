'use strict';
// Test entry point only. The installed app has no setting to enable automation.
const {app,dialog,globalShortcut,BrowserWindow}=require('electron');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const [home,dest]=process.argv.slice(-2);
assert.equal(fs.realpathSync.native(path.dirname(home)),fs.realpathSync.native(os.tmpdir()));
assert.match(path.basename(home),/^bfs-electron-check-[a-zA-Z0-9]+$/);
assert.equal(path.dirname(dest),path.resolve('dist/preview-evidence'));
app.setPath('userData',home);
app.setPath('sessionData',home);
app.setVersion(require('../package.json').version);
app.requestSingleInstanceLock=()=>true;
globalShortcut.register=()=>false;
dialog.showErrorBox=(title,s)=>{console.error(title,s);app.exit(2);};
const delay=ms=>new Promise(r=>setTimeout(r,ms));
let started=false;
const steps=[];
const test=(condition,name)=>{assert.ok(condition,name);steps.push(name);};
async function run(win){
 const web=win.webContents;
 const js=fn=>web.executeJavaScript('('+fn.toString()+')()',true);
 win.setContentSize(1060,750);
 win.show();await delay(1200);
 const scale=await js(()=>window.devicePixelRatio);
 await js(()=>{window.fileCompareUI.open();return true;});await delay(380);
 // Validate the standalone preview fixtures without launching user applications.
 const {samples,createSample}=require('./preview-samples.cjs');
 for(let i=0;i<samples.length;i++){
  const sample=await createSample(i,require('electron'));
  try{
   assert.ok((await sample.resolve()).size>0);
   if(i===2)assert.equal(require('electron').nativeImage.createFromPath(sample.file).getSize().width,256);
   fs.appendFileSync(sample.file,'!');
   await assert.rejects(sample.resolve(),/已變更/);
  }finally{fs.rmSync(path.dirname(sample.file),{recursive:true,force:true,maxRetries:5});}
 }
 test(samples.length===7,'seven isolated external samples and stale file checks');
 const fileUI=await js(()=>!!document.querySelector('#file-compare-page')?.clientWidth);
 test(fileUI,'comparison workspace');
 const sizes=await js(async()=>{
  const result=[];
  for(let px=11;px<=24;px++){
   window.smartPreview.preferences(4);
   const d=document.querySelector('.sp-prefs[open]'),s=d.querySelector('select[aria-label="字級"]');
   s.value=px+' px';s.dispatchEvent(new Event('change'));
   d.querySelector('footer .primary').click();
   await new Promise(r=>setTimeout(r,40));
   result.push(window.smartPreview.settings().size);
  }
  return result;
 });
 test(sizes.every((v,i)=>v===i+11)&&sizes.length===14,'FE140 11..24 px round trip');
 const theme=await js(()=>{
  document.documentElement.dataset.theme='dark';
  window.smartPreview.preferences(4);
  const d=document.querySelector('.sp-prefs[open]');
  const b=d.querySelector('.sp-x');b.focus();
  const {top,left,right,bottom}=d.getBoundingClientRect();
  return document.activeElement===b&&top>=-1&&left>=-1&&right<=innerWidth+1&&bottom<=innerHeight+1&&d.querySelector('select[aria-label="字級"]').value==='24 px';
 });
 test(theme,'DS408/448 dark dialog, keyboard focus and retained selection');
 await delay(250);
 fs.writeFileSync(dest+'.png',(await web.capturePage()).toPNG());
 await js(()=>{document.querySelector('.sp-prefs[open] .sp-x').click();return true;});
 // Full Chromium accessibility tree, equivalent to the surface read by assistive software.
 web.debugger.attach('1.3');
 try{
  await web.debugger.sendCommand('Emulation.setEmulatedMedia',{features:[{name:'forced-colors',value:'active'}]});
  await js(()=>{window.smartPreview.preferences(0);return true;});await delay(250);
  const {nodes}=await web.debugger.sendCommand('Accessibility.getFullAXTree');
  test(nodes.some(x=>x.role?.value==='dialog'&&x.name?.value==='智慧預覽與文字比較'),'named dialog');
  test(nodes.some(x=>x.role?.value==='button'&&x.name?.value==='關閉'),'accessible close');
  test(await js(()=>matchMedia('(forced-colors: active)').matches),'forced colors');
  fs.writeFileSync(dest+'-contrast.png',(await web.capturePage()).toPNG());
 }finally{web.debugger.detach();}
 await js(()=>{document.querySelector('.sp-prefs[open] .sp-x').click();return true;});
 const folder=fs.mkdtempSync(path.join(fs.realpathSync.native(os.tmpdir()),'bfs-row-'));
 try{
  const left=path.join(folder,'Before'),right=path.join(folder,'After');
  fs.mkdirSync(left);fs.mkdirSync(right);
  for(let i=1;i<=101;i++)fs.writeFileSync(path.join(right,'item'+String(i).padStart(3,'0')+'.js'),'const sample = '+i+';');
  const file=path.join(right,'item100.js');
  const wait=async fn=>{for(let i=0;i<250;i++){if(await js(fn))return;await delay(60);}throw Error('Timed out '+fn);};
  await web.executeJavaScript('(async (paths)=>{const g=k=>document.getElementById("file-compare-"+k);for(let i=0;i<2;i++){const side=i?"right":"left",n=g("path-"+side);n.value=paths[i];n.dispatchEvent(new Event("input",{bubbles:true}));g("use-"+side).click();do{await new Promise(r=>setTimeout(r,50))}while(window.fileCompareUI.isBusy());}g("run").click();return true})('+JSON.stringify([left,right])+')',true);
  await wait(()=>!fileCompareUI.isBusy()&&document.querySelector('#file-compare-rows').children.length===100);
  const open=key=>web.executeJavaScript('(()=>{const row=[...document.querySelector("#file-compare-rows").children].find(r=>r.innerText.includes("item100.js"));row.focus();row.dispatchEvent(new KeyboardEvent("keydown",{key:'+JSON.stringify(key)+',bubbles:true,cancelable:true}));return true})()',true);
  await open(' ');
  await wait(()=>!!document.querySelector('.sp-viewer[open] .sp-code'));
  test(await js(()=>document.querySelector('.sp-viewer[open]').innerText.includes('sample = 100')),'FE03 inert JS preview');
  await js(()=>{document.querySelector('.sp-viewer .sp-x').click();return true;});
  const engine=require('../src/smart-preview');
  engine.openEditor=async p=>{
   assert.equal(path.resolve(p),file);
   fs.appendFileSync(file,'\n// saved');
   fs.writeFileSync(path.join(right,'item000.js'),'new');
  };
  await open('Enter');
  await wait(()=>!!document.querySelector('.sp-modal[open] footer .primary'));
  await js(()=>{document.querySelector('.sp-modal[open] footer .primary').click();return true;});
  await delay(350);
  await js(()=>{window.dispatchEvent(new Event('focus'));return true;});
  await wait(()=>!!document.querySelector('#file-compare-page .sp-note button'));
  test(await js(()=>document.querySelector('#file-compare-rows').children.length===0),'FE58 stale decisions invalidated');
  await js(()=>{document.querySelector('#file-compare-page .sp-note button').click();return true;});
  await wait(()=>!fileCompareUI.isBusy()&&!!document.querySelector('#file-compare-rows input:checked'));
  test(await js(()=>document.querySelector('#file-compare-rows input:checked').closest('tr').innerText.includes('item100.js')&&document.querySelector('#file-compare-rows').children.length===2),'FE60 restore row 100 on page 2 after insertion');
  fs.writeFileSync(dest+'-rescan.png',(await web.capturePage()).toPNG());
 }finally{fs.rmSync(folder,{recursive:true,force:true,maxRetries:5});}
 await js(()=>{window.textCompareUI.open();return true;});
 await delay(480);
 await js(()=>{
  const get=id=>document.getElementById('text-compare-'+id);
  for(const side of ['left','right']){
   get('paste-mode-'+side).click();
   const input=get('text-'+side);
   input.value='first\n'+side+'\nlast';
   input.dispatchEvent(new Event('input',{bubbles:true}));
  }
  get('run').click();return true;
 });
 for(let i=0;i<80;i++){
  if(await js(()=>document.querySelector('#text-compare-page').innerText.includes('差異區塊 1')))break;
  await delay(100);
 }
 await js(()=>{if(!document.querySelector(".tc-detail-grip").parentElement.offsetHeight)[...document.querySelectorAll("#text-compare-page button")].find(b=>b.textContent.trim()==="明細"&&b.offsetWidth)?.click();return true;});
 await delay(200);
 const heights=await js(()=>{
  const h=document.querySelector('.tc-detail-grip');
  const current=()=>Number(h.getAttribute('aria-valuenow'));
  const base=current();
  h.focus();
  h.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowUp',bubbles:true,cancelable:true}));
  const raised=current(),height=h.parentElement.offsetHeight;
  h.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));
  return [base,raised,height,current()];
 });
 test(heights[0]>0&&heights[1]>heights[0]&&Math.abs(heights[2]-heights[1])<=1&&heights[3]===heights[0],
  'FE151/194 accessible height, arrow key and reset '+heights.join('/'));
 fs.writeFileSync(dest+'-panel.png',(await web.capturePage()).toPNG());
 test(!win.isDestroyed()&&BrowserWindow.getAllWindows().includes(win),'main window retained');
 if(Math.abs(scale-1)<0.01)await require('./check-zip-switch.cjs')(web,test);
 fs.writeFileSync(dest+'.json',JSON.stringify({platform:process.platform,electron:process.versions.electron,version:app.getVersion(),scale,steps}));
}
app.on('browser-window-created',(_,win)=>win.webContents.once('did-finish-load',()=>{
 if(started||!win.webContents.getURL().endsWith('index.html'))return;
 started=true;
 run(win).then(()=>app.exit(0)).catch(async e=>{
  console.error(e,steps);
  if(!win.isDestroyed())fs.writeFileSync(dest+'-error.png',(await win.webContents.capturePage()).toPNG());
  app.exit(1);
 });
}));
setTimeout(()=>{console.error('Electron timeout',steps);app.exit(2);},85000);
require('../src/main.js');
