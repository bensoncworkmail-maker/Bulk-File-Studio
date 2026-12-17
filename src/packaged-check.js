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
function verify(app,win,root,isReady){
 const contents=win.webContents;
 contents.once('render-process-gone',()=>app.exit(82));
 contents.once('did-fail-load',()=>app.exit(83));
 contents.once('did-finish-load',async()=>{
  let stage='app-info';
  try{
   const run=script=>contents.executeJavaScript(`(async()=>{
    const byId=id=>document.getElementById(id);
    async function wait(test,onTimeout){
     // Hidden windows may throttle timers. Bound elapsed time as well as polls.
     const deadline=performance.now()+12000;
     for(let i=0;i<150&&performance.now()<deadline;i++){
      if(test())return;
      await new Promise(resolve=>setTimeout(resolve,80));
     }
     if(test())return;
     if(onTimeout)return onTimeout();
     throw Error('UI not ready');
    }
    ${script}
   })()`);
   const version=await run('return (await window.renameAPI.appInfo()).version;');
   if(version!==app.getVersion())throw Error('UI version mismatch');
   stage='version';
   await run(`await wait(()=>byId('app-version').textContent==='v'+${JSON.stringify(version)}&&window.fileCompareUI);`);
   // The version label is populated independently of renderer.init(). Wait for
   // this window's trusted desktop-launch-ready before sending a single click.
   stage='startup';
   for(let i=0;i<150&&!isReady();i++)await new Promise(resolve=>setTimeout(resolve,80));
   if(!isReady())throw Error('Renderer initialization pending');
   stage='navigation';
   const issue=await run(`
    const tab=byId('tab-text-compare'),page=byId('file-compare-page');
    const state=()=>document.querySelector('dialog[open]')?'dialog':tab.disabled?'disabled':
     !page.getClientRects().length?'hidden':window.fileCompareUI.isBusy()?'busy':'';
    tab.click();
    return wait(()=>!state(),state);
   `);
   if(issue){stage='navigation-'+issue;throw Error('Comparison navigation incomplete');}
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
