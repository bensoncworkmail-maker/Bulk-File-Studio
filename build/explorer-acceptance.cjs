'use strict';
// Launch with the project's Electron. Only synthetic archives under a fresh directory are used.
const {app,BrowserWindow,shell}=require('electron');
const {WindowsFileIcons}=require('../src/windows-file-icons');
const {revealSelection}=require('../src/explorer-selection');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'BFS-Explorer-'));
app.setPath('userData',fs.mkdirSync(path.join(root,'state'),{recursive:true}));
const icons=new WindowsFileIcons();
app.on('will-quit',()=>icons.close());
const page=`<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline'">
<style>body{background:#f4f5fa;color:#23304b;font:15px/1.65 system-ui;padding:16px 24px}small{color:#6540b8}h2{margin:6px 0}button{border:1px solid #d7dae6;background:white;color:inherit;border-radius:7px;padding:9px 14px;cursor:pointer;margin:3px}button:first-child{background:#6140bd;color:white}pre{border:1px solid #dddfea;background:white;border-radius:10px;padding:14px;white-space:pre-wrap}code{overflow-wrap:anywhere}</style>
<small>BULK FILE STUDIO　 /　1.211.4　 /　WINDOWS</small>
<h2>檔案總管原生驗收</h2>
首次請選 3 項。重按可測試已開啟、最小化與多分頁。切換至其他應用可測試焦點保護。請目視核對選取與前景。<p>
<label><input type="checkbox" id="pin"> 測試置頂</label>　<label><input type="checkbox" id="fresh"> 每次使用新資料夾</label></p>
<div><button value="3">3 項</button><button value="1">單項</button><button value="20">20 項</button><button value="missing">缺少一項</button><button value="folders">兩個輸出目錄</button><button value="log">查看紀錄</button></div>
<pre id="out">準備就緒</pre>
僅使用模擬 ZIP，測試資料與 result.json 保留於<br><code></code>`;
app.whenReady().then(async()=>{
 const win=new BrowserWindow({width:820,height:560,title:'Bulk File Studio · Explorer',autoHideMenuBar:true,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false}});
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
 win.webContents.on('will-navigate',e=>e.preventDefault());
 await win.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent(page));
 const run=code=>win.webContents.executeJavaScript(code);
 await run('document.querySelector("code").textContent='+JSON.stringify(root));
 const log=path.join(root,'result.json'),runs=[];
 fs.writeFileSync(log,'[]');console.log(log);
 while(!win.isDestroyed()){
  const [key,pin,fresh]=await run(`new Promise(resolve=>{document.querySelectorAll('button').forEach(b=>{b.disabled=false;b.onclick=()=>{document.querySelectorAll('button').forEach(x=>x.disabled=true);document.getElementById('out').textContent='核對中…';resolve([b.value,document.getElementById('pin').checked,document.getElementById('fresh').checked])}})})`);
  if(key==='log'){shell.showItemInFolder(log);await run("document.getElementById('out').textContent='已要求顯示 result.json'");continue;}
  if(!['1','3','20','missing','folders'].includes(key))break;
  const folder=path.join(root,fresh?'run-'+runs.length:'共用 Output');
  fs.mkdirSync(folder,{recursive:true});
  const files=Array.from({length:key==='folders'?2:key==='missing'?3:Number(key)},(_,i)=>{
   const file=path.join(folder,'範例 '+(i+1)+(key==='folders'?'':'.zip'));
   if(key==='folders')fs.mkdirSync(file,{recursive:true});
   else if(!fs.existsSync(file))fs.writeFileSync(file,Buffer.concat([Buffer.from('504b0506','hex'),Buffer.alloc(18)]),{flag:'wx'});
   return file;
  });
  if(key==='missing')files[2]=path.join(folder,'missing.zip');
  const items=files.filter(f=>fs.existsSync(f));
  win.setAlwaysOnTop(pin);
  const state=await revealSelection(win,shell,icons,folder,items);
  const report={time:new Date().toISOString(),windows:os.release(),electron:process.versions.electron,key,pin,fresh,expected:items.length,missing:files.length-items.length,...state};
  runs.push(report);fs.writeFileSync(log,JSON.stringify(runs,null,2));
  if(!win.isDestroyed())await run("document.getElementById('out').textContent="+JSON.stringify('已核對選取 '+report.selected+' / '+items.length+'　缺少 '+report.missing+'　前景 '+(report.foreground?'是':'未確認')+'\n'+state.reason+'　'+state.elapsed+' ms　共 '+runs.length+' 次'));
 }
}).catch(e=>{if(BrowserWindow.getAllWindows().length){console.error(e);app.exit(1);}});
