'use strict';
// Run only inside the disposable profile used by preview-electron.cjs.
// Issue clicks in one browser task so the real job-list IPC is still pending.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const JSZip=require('jszip');
module.exports=async function checkZipSwitch(web,test){
 const dir=fs.mkdtempSync(path.join(fs.realpathSync.native(os.tmpdir()),'bfs-zip-switch-'));
 const source=path.join(dir,'source'),target=path.join(dir,'HrApi');
 try{
  fs.mkdirSync(source);fs.mkdirSync(target);
  const zip=new JSZip();
  for(const file of ['a.js','b.js','v10/c.js','v2/c.js'])zip.file('HrApi/'+file,'const n=2;');
  fs.writeFileSync(path.join(source,'test.zip'),await zip.generateAsync({type:'nodebuffer'}));
  for(const file of ['a.js','b.js'])fs.writeFileSync(path.join(target,file),'const n=1;');
  const jobs=['A','B','C'].map(id=>({id,name:'Job '+id,type:'固定 ZIP',mode:'compare',source,target,
   mask:'test.zip',skip:'',opening:'直接比較',rank:'修改時間',root:'HrApi',auto:true}));
  const run=code=>web.executeJavaScript(code,true);
  await run("localStorage.setItem('bfs.zip.workspace.1',"+JSON.stringify(JSON.stringify({jobs,options:{delay:false}}))+")");
  const ready=new Promise(resolve=>web.once('did-finish-load',resolve));
  web.reload();await ready;
  const scenario=async()=>{
   const q=s=>document.querySelector(s),job=id=>q('[data-compare-job="'+id+'"]');
   const idle=()=>!window.zipUpdateUI.isBusy(),result=()=>q('#zip-update-status').textContent;
   async function wait(predicate){
    for(let i=0;i<150;i++){if(predicate())return;await new Promise(r=>setTimeout(r,60));}
    throw Error('ZIP switch timed out at '+result());
   }
   await wait(()=>window.zipUpdateUI&&window.favoritesUI&&idle());
   window.zipUpdateUI.openCompare();await wait(()=>idle()&&job('A'));
   for(const id of ['A','B','C'])job(id).click();
   const busy=q('#zip-update-setup').offsetHeight===0&&q('#zip-update-comparison').inert;
   await wait(idle);
   const path=q('#zip-update-mapping-sample').textContent;
   const changed=q('.zip-status-open');
   const latest=result().includes('Job C')&&!!changed&&path.includes('a.js');
   const checked=()=>[...document.querySelectorAll('#zip-update-rows input:checked')].map(e=>e.dataset.id).join(',');
   const original=checked();
   job('B').click();job('A').click();q('.zt-loading button').click();await wait(idle);
   return {busy,latest,cancel:result().includes('已取消')&&q('.zt-loading').hidden&&
    !q('#zip-update-comparison').inert&&!!original&&original===checked()};
  };
  const state=await run('('+scenario.toString()+')()');
  test(state.busy&&state.latest,'SV81–90 only the final ZIP comparison is shown');
  test(state.cancel,'SV91–95 cancel clears the queue, settles status and retains the original checked rows');
  test(!fs.existsSync(path.join(target,'v2'))&&fs.readFileSync(path.join(target,'a.js'),'utf8')==='const n=1;',
   'SV80 inspecting ZIP contents leaves the target unchanged');
 }finally{fs.rmSync(dir,{recursive:true,force:true,maxRetries:6,retryDelay:150});}
};
