'use strict';
// Only generated pairs and text-compare-run are reachable in this isolated window.
const {app,BrowserWindow,ipcMain}=require('electron');
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {register}=require('../src/text-compare-ipc');
const {readStableBytesAsync}=require('../src/bounded-file-read');
const root=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'text-ui-'));
app.setPath('userData',root);
const profile=process.argv.includes('--profile');
const mib=Number(process.argv.at(-1)),rows=mib*1024;
assert.ok([8,16,32].includes(mib));

function fixture(right,big5){
 const bytes=Buffer.alloc(rows*1024,32);
 for(let i=0;i<rows;i++){
  const start=i*1024,last=i===rows-1;
  bytes.write('select '+i+' as id, '+(right&&i%16===15?'2':'1')+' as value; -- '+(last?'ENDMARK ':''),start);
  if(!big5||i%16===15){
   if(big5&&right)Buffer.from('a4a4a4e5','hex').copy(bytes,start+58);
   else bytes.write('中文',start+58);
  }
  bytes[start+1023]=10;
 }
 const name=(big5?'legacy':'unicode')+(right?'right':'left')+'.sql',file=path.join(root,name);
 fs.writeFileSync(file,bytes);
 return {name,read:()=>readStableBytesAsync(file,{maxBytes:mib*1024**2})};
}
async function interact(pair,count,big5){
 const el=id=>document.getElementById('text-compare-'+id);
 let frameTimeouts=0;
 const paint=()=>new Promise(resolve=>{
  const timer=setTimeout(()=>{frameTimeouts++;resolve();},750);
  requestAnimationFrame(()=>requestAnimationFrame(()=>{clearTimeout(timer);resolve();}));
 });
 async function ready(){
  while(el('page').getAttribute('aria-busy')==='true')await new Promise(resolve=>setTimeout(resolve,10));
  if(!el('error').hidden)throw Error(el('error').textContent);
  await paint();
 }
 let ipcMs=0;
 window.favoritesUI={show:()=>true};
 window.textCompareAPI.compare=async(...args)=>{
  const at=performance.now(),result=await window.benchCommand('run',args);
  ipcMs=performance.now()-at;
  return result;
 };
 const start=performance.now();
 if(!window.textCompareUI.openZip(pair,()=>true,{kind:'file'}))throw Error('Cannot open comparison');
 await ready();
 if(big5){
  el('codec-right').value='big5';
  el('codec-right').dispatchEvent(new Event('change'));
  await ready();
 }
 const readyMs=performance.now()-start;
 el('find-toggle').click();
 const search=performance.now();
 for(const side of ['left','right']){
  const input=el('find-'+side);
  input.value='ENDMARK';input.dispatchEvent(new Event('input'));
  el('find-next-'+side).click();await paint();
  if(!el('find-count-'+side).textContent.includes('1／1'))throw Error('Search failed');
 }
 const searchMs=performance.now()-search,viewport=el('results');
 viewport.scrollTop=0;await paint();
 if(!el('row-0'))throw Error('Top row missing');
 viewport.scrollTop=viewport.scrollHeight;await paint();await paint();
 const last=el('row-'+(count-1));
 if(!last||!last.textContent.includes('中文')||last.getBoundingClientRect().top>=viewport.getBoundingClientRect().bottom)throw Error('Bottom row missing');
 if(big5&&(!el('warning').textContent.includes('唯讀')||!last.lastElementChild.textContent.includes('中文')))throw Error('Big5 failed');
 if(!el('status').textContent.includes(count/16+' 處差異'))throw Error('Difference count: '+el('status').textContent);
 const readOnly=el('review').hidden&&el('edit').disabled&&el('review-preview').disabled;
 el('back').click();
 if(el('rows').querySelector('tr[data-index]'))throw Error('Previous result retained');
 return {frameTimeouts,readyMs:Math.round(readyMs),ipcRoundTripMs:Math.round(ipcMs),searchMs:Math.round(searchMs),readOnly};
}
async function run(){
 const win=new BrowserWindow({width:1200,height:800,show:true,webPreferences:{offscreen:process.platform==='linux'&&!process.env.DISPLAY,preload:path.join(__dirname,'compare-ui-preload.js'),backgroundThrottling:false,contextIsolation:true,sandbox:true,nodeIntegration:false}});
 const wc=win.webContents;
 wc.on('render-process-gone',()=>app.exit(1));
 const read=name=>fs.readFileSync(path.join(__dirname,'../src',name),'utf8');
 const index=read('index.html');
 const body=index.slice(index.indexOf('<body')).replace(/<script[^>]*>[^<]*<\/script>/g,'').replace('text-compare-page zip-update-page hidden','text-compare-page zip-update-page');
 const css=['style','themes','zip-update','text-compare'].map(n=>read(n+'.css')).join('\n');
 await win.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent('<!doctype html><meta charset=utf-8><meta http-equiv="Content-Security-Policy" content="default-src \'none\';style-src \'unsafe-inline\'"><style>'+css+'</style>'+body));
 const js=code=>wc.mainFrame.executeJavaScript(code);
 await js('window.textCompareAPI={};true');
 for(const n of ['view','merge','scroll','ui'])await js(read('text-compare-'+n+'.js'));
 let handler,remember,mainMs;
 const api=register({handle:(key,fn)=>{if(key==='text-compare-run')handler=fn;if(key==='text-compare-drop')remember=fn;}});
 ipcMain.handle('benchmark',async(event,action,args)=>{
  if(event.sender!==wc||event.senderFrame!==wc.mainFrame||action!=='run')throw Error('Invalid benchmark');
  const start=performance.now(),result=await handler(event,...args,true);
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
 const cases=profile?Array(10).fill(true):[false,true];
 for(const [index,big5] of cases.entries()){
  const entries=[fixture(false,big5),fixture(true,big5)];
  // 32 MiB is a synthetic capacity probe only. No renderer-supplied paths.
  const pair=mib<=16?await remember(null,['local-1','local-2'],entries.map(e=>path.join(root,e.name))):api.issueComparisonPair(entries);
  const before=sample();let peak=before;
  const timer=setInterval(()=>{const current=sample();if(current.total>peak.total)peak=current;},40);
  try{
   const report=await js('('+interact.toString()+')('+JSON.stringify(pair)+','+rows+','+big5+').catch(e=>({failure:e.message}))');
   if(report.failure)throw Error(report.failure);
   assert.equal(report.readOnly,mib>8||big5);
   assert.equal(report.frameTimeouts,0);
   clearInterval(timer);
   const returned=performance.now(),samples=[];
   const delays=profile&&index===cases.length-1?[250,1000,5000,15000,30000]:[250];
   for(const delay of delays){
    await new Promise(resolve=>setTimeout(resolve,Math.max(0,delay-(performance.now()-returned))));
    samples.push({ms:Math.round(performance.now()-returned),...sample()});
   }
   console.log(JSON.stringify({mib,big5,cycle:index+1,blocks:rows/16,mainMs,...report,before,peak,samples,sampledPeakKiB:peak.total,afterReturnKiB:samples[0].total,electron:process.versions.electron,node:process.versions.node,platform:process.platform}));
  }finally{clearInterval(timer);}
 }
}
setTimeout(()=>app.exit(1),profile?210000:90000).unref();
app.whenReady().then(run).then(()=>app.quit(),e=>{console.error(e.message);app.exit(1);});
