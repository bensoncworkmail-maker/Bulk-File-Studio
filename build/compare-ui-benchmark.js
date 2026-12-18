'use strict';
// Chromium can keep profile files open through app.quit(). Only the parent
// owns the temporary tree and it waits for the Electron process to exit.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawnSync}=require('node:child_process');
function run(){
 const electron=require('electron');
 if(typeof electron!=='string')throw Error('Run with node build/compare-ui-benchmark.js');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bfs-ui-'));
 try{
  const args=[path.join(__dirname,'compare-ui-electron.js')];
  if(process.argv.includes('--sync'))args.push('--sync');
  if(process.argv.includes('--content'))args.push('--content');
  if(process.argv.includes('--serial'))args.push('--serial');
  if(process.argv.includes('--navigation'))args.push('--navigation');
  if(process.platform==='linux'&&!process.env.DISPLAY)args.unshift('--ozone-platform=headless','--disable-gpu');
  const env={...process.env,TEMP:dir,TMP:dir,TMPDIR:dir};
  delete env.ELECTRON_RUN_AS_NODE;
  const result=spawnSync(electron,args,{env,stdio:'inherit'});
  if(result.error)throw result.error;
  if(result.status!==0)throw Error('Electron benchmark failed: '+(result.signal||result.status));
 }finally{
  fs.rmSync(dir,{recursive:true,force:true,maxRetries:10,retryDelay:200});
 }
}
run();
