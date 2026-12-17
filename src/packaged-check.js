'use strict';
// Fixed, read-only UI actions. No renderer channel or caller-supplied script/path.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {assertLocalPath}=require('./offline-policy');
let rejection;
function rejected(reason){rejection??=reason;}
function isolate(app){
 const root=fs.mkdtempSync(path.join(assertLocalPath(os.tmpdir()),'bfs-smoke-'));
 for(const name of ['appData','userData','sessionData','downloads']){
  const folder=path.join(root,name);fs.mkdirSync(folder);app.setPath(name,folder);
 }
 setTimeout(()=>app.exit(81),45000).unref();
 return root;
}
function verify(app,win,root){
 const contents=win.webContents;
 contents.once('render-process-gone',()=>app.exit(82));
 contents.once('did-fail-load',()=>app.exit(83));
 contents.once('did-finish-load',async()=>{
  let stage='app-info';
  try{
   const run=script=>contents.executeJavaScript(`(async()=>{
    const byId=id=>document.getElementById(id);
    async function wait(test){
     for(let i=0;i<150;i++){if(test())return;await new Promise(resolve=>setTimeout(resolve,80));}
     throw Error('UI not ready');
    }
    ${script}
   })()`);
   const version=await run('return (await window.renameAPI.appInfo()).version;');
   if(version!==app.getVersion())throw Error('UI version mismatch');
   stage='version';
   await run(`await wait(()=>byId('app-version').textContent==='v'+${JSON.stringify(version)}&&window.fileCompareUI);`);
   stage='navigation';
   await run("byId('tab-text-compare').click();await wait(()=>byId('file-compare-page').getClientRects().length&&!window.fileCompareUI.isBusy());");
   for(const mode of ['file','archive','folder']){
    stage=mode;
    await run(`const button=byId('file-compare-${mode}');button.click();await wait(()=>button.getAttribute('aria-pressed')==='true'&&!window.fileCompareUI.isBusy());`);
   }
   if(rejection)throw Error('IPC source rejected');
   stage='evidence';
   fs.writeFileSync(path.join(root,'passed.json'),JSON.stringify({version,ipc:true,modes:3}),{flag:'wx'});
   app.exit(0);
  }catch(error){
   console.error(error);
   // Fixed tokens only. Never print the sender URL, profile or user name here.
   console.error('BFS_UI_FAILURE '+stage+' '+(rejection||'none'));
   app.exit(84);
  }
 });
}
module.exports={isolate,verify,rejected};
