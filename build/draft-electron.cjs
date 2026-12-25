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

let panel;
const errors=[];
app.on('browser-window-created',(_,win)=>{
 win.webContents.on('console-message',(msg)=>{
  if(win.webContents.getURL().endsWith('draft-notes.html')&&msg.level==='error'&&!/frame-ancestors/.test(msg.message)){
   errors.push(msg.message);console.error(msg.message,msg.lineNumber);
  }
 });
 win.webContents.once('did-finish-load',()=>{
  const url=win.webContents.getURL();
  if(url.endsWith('draft-notes.html'))panel=win;
  if(started||!url.endsWith('index.html'))return;
  started=true;
  run(win).then(()=>app.exit(0)).catch(async e=>{
   console.error(e,steps.slice(-5));
   if(panel&&!panel.isDestroyed()){
    console.error(await panel.webContents.executeJavaScript('document.body.innerText.slice(-350)'));
    fs.writeFileSync(dest+'-error.png',(await panel.webContents.capturePage()).toPNG());
   }
   app.exit(1);
  });
 });
});
async function wait(check){
 for(let n=0;n<180;n++){if(await check())return;await delay(65);}
 throw Error('Timeout '+check.toString().slice(0,160));
}
async function run(win){
 const js=script=>panel.webContents.executeJavaScript(script,true);
 const open=async()=>{
  panel=null;
  await win.webContents.executeJavaScript('window.workspaceAPI.openDrafts()',true);
  await wait(()=>panel&&js('!!document.querySelector("#title")'));
  panel.setContentSize(1366,860);await delay(120);
 };
 await open();
 const scale=await js('devicePixelRatio');
 const capture=async id=>fs.writeFileSync(dest+'-'+id+'.png',(await panel.webContents.capturePage()).toPNG());
 test((await js("typeof require==='undefined' && !!window.draftAPI")),'sandboxed draft window');
 test(await js("guides.length===83&&new Set(guides.map(x=>x.id)).size===83"),'83 unique scenarios');
 const first=await js('doc.id');
 await js("edit(d=>{d.title='草稿資料測試';d.body='確認本機儲存';d.tags=['測試'];d.md=true;})");
 await wait(()=>js("saveStatus==='ok'"));
 test(await js("(async()=>{const d=await api.read(doc.id);return d.body==='確認本機儲存'&&d.layout.tags[0]==='測試'&&d.layout.md})()"),'autosave and metadata');
 await js("mode='copy';newNative()");
 test(await js("!mode && doc.title===''"),'DN04 switch clears drop mode');
 await js("(async()=>{const c=document.createElement('canvas');c.width=80;c.height=40;c.getContext('2d').fillRect(5,5,20,20);await importNative([await new Promise(ok=>c.toBlob(ok))],true,'paste');await flush()})()");
 test(await js("doc.files.length===1&&doc.body===marker(doc.files[0].id)&&!raw()"),'PNG in body');
 await js("exportsUI()");
 test(await js("!!$('oneImg')&&q('[data-a=\"exp:txt\"]').disabled"),'DN01 single image export');
 await js("closeDialog();preview(doc.files[0],'inline')");
 await wait(()=>js("!!$('pic')?.naturalWidth"));
 test(await js("act('actual');zoom===1 && $('pic').naturalWidth===80"),'zoom to original');
 await js("closeDialog();act('fold:'+doc.files[0].id);");
 test(await js("!!q('.inlinepic.fold')&&!$('pic')"),'fold after preview cleanup');
 await js("act('fold:'+doc.files[0].id);act('dm:move');processEvents()");
 test(await js("!!q('.inlinepic img')&&$('right').innerText.includes('確認')"),'move confirmation hint and expand');
 await js("externalSettings={draftImageHeight:72,draftDropMode:'link'};processEvents()");
 test(await js("document.documentElement.style.getPropertyValue('--im')==='72px'&&fmode()==='link'"),'live thumbnail and drop setting');
 await js("edit(d=>{d.type='checklist';d.items=[rowItem('檢查','done')]});typePick('timeline');confirmFn()");
 await wait(()=>js("doc.type==='timeline'&&!nativeBusy"));
 test(await js("docs().some(d=>d.type==='checklist'&&d.files.length===1)&&docs().length===3"),'DN03 backup including pasted PNG');
 await js("flush()");await js("undo(false);flush()");
 test(await js("(async()=>doc.type==='checklist'&&(await api.read(doc.id)).type==='checklist')()"),'undo persists after conversion');
 await js("edit(d=>d.body+='文'.repeat(4100));flush()");
 await js("reminder();");
 test(await js("$('dc').innerText.includes('4,000')"),'DN06 reminder limit visible');
 await js("saveReminder()");
 await wait(()=>js("state.rem.length===1&&!nativeBusy"));
 test(await js("state.rem[0].body.length===4000&&doc.body.length>4000"),'independent reminder snapshot');
 await js("edit(d=>d.body='我的文字');clearTimeout(saveTimer);(async()=>{await api.save(doc.id,versionOf(doc),{title:doc.title,body:'便條同步'});await compareRemote(doc)})()");
 test(await js("doc.body==='我的文字'&&conflict.body==='便條同步'"),'DN05 dirty editor protected');
 await js("resolveNative('bothVersion')");
 test(await js("docText(doc)==='便條同步'&&doc.files.length===1&&docs().some(d=>d.body==='我的文字')&&!conflict"),'both revisions retained');
 await js("switchDraft("+JSON.stringify(first)+");flush()");
 await js("panel('right',true);layout()");
 test(await js("['sl','sr'].every(id=>{const g=$(id),n=+g.ariaValueNow;g.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight'}));const changed=n!==+g.ariaValueNow;g.dispatchEvent(new MouseEvent('dblclick'));return !g.hidden&&changed&&g.getBoundingClientRect().width>=8&&getComputedStyle(g).backgroundSize==='1px 100%'})"),'UI16 keyboard, reset and 1px rule');
 await js("flush()");await capture('native');
 await win.webContents.executeJavaScript("workspaceAPI.saveSheet({name:'轉入測試',fields:[{id:crypto.randomUUID(),label:'正文',type:'longtext',options:[]}]})",true);
 await js('loadTables(false)');
 await js("$('table').value=Object.keys(tables).find(k=>tables[k].name.includes('轉入測試'));$('table').onchange();$('after').value='keep';reviewSend()");
 test(await js("!!sendData.record && sendData.attachments==='link'"),'DN02 review before transfer');
 await js('nativeSend()');
 test(await win.webContents.executeJavaScript("workspaceAPI.get().then(x=>x.document.records.some(r=>r.title==='草稿資料測試'&&r.notes==='確認本機儲存'))",true),'DN02 workspace record saved');
 test(await js("docs().length===4&&!sendData"),'original draft retained');
 const before=await js("JSON.stringify((state.docs.map(d=>[d.id,d.body,versionOf(d)])))");
 const scenarios=await js("guides.map(({id,group,title,desc})=>({id,group,title,desc}))");
 const evidence=[];
 for(const [width,height] of [[1366,860],[460,480]]){
  panel.setContentSize(width,height);await delay(90);
  for(const item of scenarios){
   const id=item.id;
   await js("go(guides.find(s=>s.id==="+JSON.stringify(id)+"))");
   await delay(22);
   const result=await js("({id:scene?.id,heading:$('heading')?.innerText||'',width:innerWidth,height:innerHeight,overflow:qa('#dialog,#df,#dc,#bar,#left,#right,#status,#top,#sheet,#frame,#scenario,#menu,#meta,#attachments,#dh,#paper,#find,#tasks').filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+3).map(e=>e.id)})");
   assert.equal(result.id,id);assert.deepEqual(result.overflow,[],id+' overflow '+result.overflow);
   evidence.push({...item,...result});
   if(width===1366||['DN02','UI16','A07','N05','S11'].includes(id)){
    await delay(40);await capture(width+'-'+id);
   }
  }
  test(true,'83 scenarios at '+width);
 }
 await js('go(null)');
 test(before===await js("JSON.stringify(state.docs.map(d=>[d.id,d.body,versionOf(d)]))"),'guide restores active drafts');
 test(await js("(async()=>{for(const d of docs())if((await api.read(d.id)).version!==versionOf(d))return false;return true})()"),'guide preserved SQLite versions');
 const old=panel;old.close();await wait(()=>old.isDestroyed());await open();
 test(await js("docs().some(d=>d.body==='確認本機儲存'&&d.md)&&docs().length===4"),'close, flush and reopen');
 assert.deepEqual(errors,[]);
 fs.writeFileSync(dest+'.json',JSON.stringify({platform:process.platform,electron:process.versions.electron,version:app.getVersion(),scale,steps,evidence}));
}
setTimeout(()=>{console.error('Draft acceptance timed out',steps.slice(-4));app.exit(2);},145000);
require('../src/main.js');
