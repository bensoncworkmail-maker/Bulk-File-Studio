'use strict';
const {spawnSync}=require('node:child_process');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const out=path.resolve('dist/preview-evidence');
fs.mkdirSync(out,{recursive:true});
for(const scale of [1,1.5,2]){
 const dir=fs.mkdtempSync(path.join(fs.realpathSync.native(os.tmpdir()),'bfs-electron-check-'));
 const dest=path.join(out,'desktop-'+scale);
 const args=['--disable-gpu','--force-device-scale-factor='+scale,'--user-data-dir='+dir,path.join(__dirname,'preview-electron.cjs'),dir,dest];
 const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;delete env.NODE_OPTIONS;
 try{
  const result=spawnSync(require('electron'),args,{env,stdio:'inherit',timeout:100000,windowsHide:false});
  if(result.error)throw result.error;
  if(result.status!==0||!fs.existsSync(dest+'.json'))throw Error('Electron acceptance failed at '+scale+'x, exit '+result.status);
  const log=JSON.parse(fs.readFileSync(dest+'.json','utf8'));
  if(Math.abs(log.scale-scale)>.02||!log.steps.length)throw Error('Unexpected device scale '+log.scale);
  console.log(JSON.stringify(log));
 }finally{fs.rmSync(dir,{recursive:true,force:true,maxRetries:15,retryDelay:200});}
}

// Keep the auxiliary-window evidence separate from the main-window desktop-* series.
if(process.platform==='win32'){
 require('./run-settings-ci');
 require('./run-desktop-tools-ci');
 process.env.BFS_HIGH_SCALE='1';
 process.env.BFS_CHECK_FIRST_OPEN='1';
 require('./run-text-tools-ci');
}
