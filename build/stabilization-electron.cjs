'use strict';
// Test entry point only. The installed app has no setting to enable automation.
const { app, dialog, globalShortcut, BrowserWindow, webContents } = require('electron');
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os'),
  assert = require('node:assert/strict');
const [home, dest] = process.argv.slice(-2);
assert.equal(fs.realpathSync.native(path.dirname(home)), fs.realpathSync.native(os.tmpdir()));
assert.match(path.basename(home), /^bfs-electron-check-[a-zA-Z0-9]+$/);
assert.equal(path.dirname(dest), path.resolve('dist/preview-evidence'));
app.setPath('appData', home);
app.setPath('userData', home);
app.setPath('sessionData', home);
app.setVersion(require('../package.json').version);
app.requestSingleInstanceLock = () => true;
// In-memory shortcut registration keeps the acceptance test off the real desktop.
const registered = new Set();
globalShortcut.register = (key) => {
  if (registered.has(key)) return false;
  registered.add(key);
  return true;
};
globalShortcut.unregister = (key) => registered.delete(key);
globalShortcut.unregisterAll = () => registered.clear();
globalShortcut.isRegistered = (key) => registered.has(key);
dialog.showErrorBox = (title, s) => {
  console.error(title, s);
  app.exit(2);
};
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
let started = false;
const steps = [];
const test = (condition, name) => {
  assert.ok(condition, name);
  steps.push(name);
};

// Isolated files and SQLite only. Disable the system tray and intercept native choosers.
require('../src/desktop-shell').DesktopShell.prototype.ensureTray = () => false;
// The entire fixture, including preferences, lives in the isolated profile.
const {NotesStore}=require('../src/notes-store');
const {NotesToolsStore}=require('../src/notes-tools-store');
const database=path.join(home,'workspace.sqlite');
const pins=()=>new NotesToolsStore(path.join(home,'workspace-tools.json'));
const db=new NotesStore(database);
function seed(title){
 const d=db.createDraft();
 const saved=db.saveDraft(d.id,d.version,{title,body:'Original '+title});
 pins().setFileStickerPin({kind:'draft',id:d.id},true);
 return saved;
}
const a=seed('A'),b=seed('B');
db.close();
const read=id=>{
 const store=new NotesStore(database);
 try{return store.draft(id);}finally{store.close();}
};
const ids=()=>pins().get().fileStickerPins.map(p=>p.id).sort();
const pages=file=>webContents.getAllWebContents().filter(c=>c.getURL().endsWith('/'+file+'.html')&&!c.isLoadingMainFrame());
const js=(page,code)=>page.executeJavaScript(code,true);
const until=async(check,label)=>{
 for(let i=0;i<240;i++){if(await check())return;await delay(45);}
 throw Error('Timeout: '+label);
};
// A close IPC can destroy its own render frame before executeJavaScript
// returns. Close the actual host and wait for the panel's lifecycle instead.
async function closePanel(panel,label){
 await until(()=>js(panel,'!initializing&&!nativeBusy'),'settled draft panel');
 const hosts=BrowserWindow.getAllWindows().filter(w=>w.webContents===panel||w.contentView.children.some(v=>v.webContents===panel));
 assert.equal(hosts.length,1);
 hosts[0].close();
 await until(()=>panel.isDestroyed()&&hosts[0].isDestroyed(),label);
}
async function sticker(title){
 let found;
 await until(async()=>{
  for(const c of pages('log-sticker')){
   if(await js(c,"document.querySelector('#draft-rich')?.isContentEditable && window.logSticker.get().then(d=>d.title==="+JSON.stringify(title)+")")){
    found=c;return true;
   }
  }
 },'editable sticker '+title);
 await until(()=>BrowserWindow.fromWebContents(found).isVisible(),'visible sticker '+title);
 return found;
}
const edit=(c,body)=>js(c,`(()=>{
 const el=document.querySelector('#draft-rich');el.focus();
 const r=document.createRange();r.selectNodeContents(el);const s=getSelection();
 s.removeAllRanges();s.addRange(r);
 el.dispatchEvent(new InputEvent('beforeinput',{inputType:'insertText',data:${JSON.stringify(body)},bubbles:true,cancelable:true}));
 if(el.innerText!==${JSON.stringify(body)})throw Error('Edit was not applied');
})()`);
const compose=(c,on)=>js(c,"document.querySelector('#draft-rich').dispatchEvent(new CompositionEvent('composition"+(on?'start':'end')+"',{data:'',bubbles:true}))");
// Intercept only the blocking popup. Exercise the actual menu callback and owner.
let unpin,copyImage,warnings=0;
const {FloatingMenu}=require('../src/floating-menu'),popup=FloatingMenu.prototype.popup;
FloatingMenu.prototype.popup=function(items,...args){
 const copy=items.find(i=>i.label==='複製圖片');
 if(copy){copyImage=copy.click;return;}
 const item=items.find(i=>i.label==='取消釘選這張便條');
 if(!item)return popup.call(this,items,...args);
 unpin=item.click;
};
const menuClose=async c=>{
 unpin=null;
 await js(c,'window.logSticker.menu({x:5,y:5})');
 assert.ok(unpin);
 await unpin();
};
dialog.showMessageBox=async(...args)=>{
 if(args.at(-1).message==='程式尚未結束')warnings++;
 return {response:0};
};
let complete=false,scale;
async function run(main){
 scale=await js(main,'devicePixelRatio');
 let first=await sticker('A'),second=await sticker('B');
 const clear=()=>js(main,"window.stickersAPI.control('clear')");
 const preserved=()=>!first.isDestroyed()&&!second.isDestroyed()&&ids().length===2;
 const blockClear=async reason=>{
  await assert.rejects(clear(),/便條|保留/);
  test(preserved(),reason);
 };
 await compose(second,true);
 await menuClose(second);
 await blockClear('ST02 active composition blocks single and batch unpin');
 await compose(second,false);
 await edit(first,'written before clear');
 // Inject one real store failure. The other editor must be released too.
 const save=NotesStore.prototype.saveDraft;
 NotesStore.prototype.saveDraft=function(id,...args){
  if(id===a.id)throw Error('fixture write failed');
  return save.call(this,id,...args);
 };
 try{await blockClear('ST02 failed save retains both windows and pins');}
 finally{NotesStore.prototype.saveDraft=save;}
 await until(()=>js(first,"document.querySelector('#draft-rich').isContentEditable"),'unlock after failure');
 test(await js(first,"document.querySelector('#draft-rich').innerText")==='written before clear','ST02 failed write retains the edit');
 await js(first,"document.querySelector('#recover-draft').click()");
 await until(()=>read(a.id).body==='written before clear','save retry');
 await edit(first,'AB\nCD');
 await js(first,`(()=>{
  const root=document.querySelector('#draft-rich');
  for(const key of ['a','b'])root.dispatchEvent(new KeyboardEvent('keydown',{key,ctrlKey:true,cancelable:true,bubbles:true}));
  window.dispatchEvent(new Event('blur'));
 })()`);
 await until(()=>read(a.id).layout?.marks?.length===2,'sticker bold');
 await js(main,'window.workspaceAPI.openDrafts()');
 await until(()=>pages('draft-notes').length,'open draft panel');
 const panel=pages('draft-notes')[0];
 await until(()=>js(panel,"typeof doc!=='undefined' && !!doc?.id"),'draft panel ready');
 await js(panel,`state.id='${a.id}';live();render(true);locate(0)`);
 await until(()=>js(panel,"doc.body==='AB\\nCD'&&qa('#body .rt43').length===2"),'open formatted sticker in panel');
 await js(panel,"draftText.all();richCommand('bold');clearTimeout(saveTimer);persist()");
 await until(()=>js(first,"window.logSticker.readDraft().then(d=>d.version==="+read(a.id).version+")"),'round trip bold');
 test(!JSON.stringify(read(a.id).layout.marks).includes('700')&&await js(first,"!document.querySelector('#draft-rich [style*=font-weight]')"),'ST04 remove sticky bold in the panel and reload the sticker');
 await js(panel,`(()=>{
  p.limit=0;
  const a=qa('#body .rt43'),s=getSelection();$('body').focus();
  s.setBaseAndExtent(a[0].firstChild,1,a[1].firstChild,1);rememberRange();
  $('body').dispatchEvent(new InputEvent('beforeinput',{inputType:'insertText',data:'Q',bubbles:true,cancelable:true}));
  clearTimeout(saveTimer);return persist();
 })()`);
 test(read(a.id).body==='AQD','ST03 unlimited cross-paragraph edit persists to SQLite');
 await edit(second,'local text');
 await js(panel,`window.draftAPI.save('${b.id}',${b.version},{title:'B',body:'remote text'})`);
 const conflict="!document.querySelector('#copy-draft').hidden";
 await until(()=>js(second,conflict),'conflict');
 await menuClose(second);
 await blockClear('ST01–02 conflict in one of two editors preserves the entire batch');
 await js(panel,`window.draftAPI.pinSticker('${b.id}',${read(b.id).version},false)`);
 test(preserved()&&await js(second,conflict),'ST01 draft-panel unpin keeps conflict controls');
 await closePanel(panel,'close other writer');
 app.quit();
 await until(()=>warnings===1,'veto quit');
 test(preserved()&&read(b.id).body==='remote text','ST02 conflicting quit is cancelled');
 await js(second,"document.querySelector('#copy-draft').click()");
 await until(()=>js(second,'!('+conflict+')'),'save copy');
 const store=new NotesStore(database);
 try{test(store.draftList().some(d=>d.summary==='local text')&&store.draft(b.id).body==='remote text','ST01 preserving a copy keeps both revisions');}
 finally{store.close();}
 await edit(second,'menu text');
 await menuClose(second);
 await until(()=>second.isDestroyed(),'single unpin');
 test(read(b.id).body==='menu text'&&ids().join()===a.id,'ST01 immediate header unpin flushes the edited revision');
 await edit(first,'batch text');
 await clear();
 test(first.isDestroyed()&&ids().length===0&&read(a.id).body==='batch text','ST02 immediate batch unpin flushes before clearing');
 await js(main,'window.workspaceAPI.openDrafts()');
 await until(()=>pages('draft-notes').length,'reopen draft panel');
 const again=pages('draft-notes')[0];
 await until(()=>js(again,"typeof doc!=='undefined' && !!doc?.id"),'panel ready again');
 await js(again,`(async()=>{
  await window.draftAPI.pinSticker('${a.id}',${read(a.id).version},true);
  await window.draftAPI.pinSticker('${a.id}',${read(a.id).version},false);
 })()`);
 await until(()=>ids().length===0,'unpin during first load');
 test(read(a.id).body==='batch text','ST01 pin then immediately unpin through the loading editor');
 for(const id of [a.id,b.id])await js(again,`window.draftAPI.pinSticker('${id}',${read(id).version},true)`);
 await closePanel(again,'finish repin');
 first=await sticker('A');second=await sticker('B');
 const paste=async n=>js(first,`(async()=>{
  const el=document.querySelector('#draft-rich');el.focus();
  const canvas=document.createElement('canvas');canvas.width=20;canvas.height=10;
  const png=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
  for(let i=0;i<${n};i++){
   const data=new DataTransfer();data.items.add(new File([png],'p'+i+'.png',{type:'image/png'}));
   el.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}));
  }
 })()`);
 const unlocked="document.querySelector('#draft-rich').isContentEditable";
 await paste(24);
 await blockClear('ST02 batch clear is blocked during queued image writes');
 await until(()=>js(first,unlocked),'paste queue');
 const imageDraft=read(a.id);
 test(imageDraft.attachments.length===24&&imageDraft.layout.refs.length===24&&imageDraft.layout.refs.every((ref,i)=>ref.index===i),'ST07 one burst of 24 PNGs retains order and references');
 await paste(1);await until(()=>js(first,unlocked),'reject 25th');
 test(read(a.id).version===imageDraft.version&&await js(first,"document.querySelector('#draft-status').textContent.includes('24 張')"),'ST07 rejecting PNG 25 leaves the revision unchanged');
 // Exercise the real context menu. Only a disposable Windows runner may
 // touch the OS clipboard. Everywhere else, inspect the emitted PNG in memory.
 const {clipboard}=require('electron');
 const nativeClipboard=process.platform==='win32'&&process.env.GITHUB_ACTIONS==='true'&&process.env.RUNNER_ENVIRONMENT==='github-hosted'&&scale===1;
 await js(first,`document.querySelector('#draft-rich figure').dispatchEvent(new MouseEvent('contextmenu',{button:2,bubbles:true,cancelable:true,clientX:5,clientY:5}))`);
 await until(()=>copyImage,'inline image context menu');
 const write=clipboard.write;
 let copied;
 try{
  if(!nativeClipboard)clipboard.write=async items=>{copied=items;};
  else clipboard.clear();
  await copyImage();
  const items=nativeClipboard?await clipboard.read():copied;
  const png=await items?.find(item=>item.types.includes('image/png'))?.getType('image/png');
  test(png?.type==='image/png'&&Buffer.from(await png.arrayBuffer()).toString('hex',0,8)==='89504e470d0a1a0a','ST07 sticker right-click copy provides PNG');
  if(nativeClipboard){
   BrowserWindow.fromWebContents(second).focus();
   second.focus();
   await js(second,"document.querySelector('#draft-rich').focus()");
   for(let n=1;n<=24;n++){
    second.paste();
    await until(()=>js(second,unlocked+"&&document.querySelectorAll('#draft-rich figure').length==="+n),'Windows clipboard '+n);
   }
   const saved=read(b.id);
   second.paste();
   await until(()=>js(second,unlocked+"&&document.querySelector('#draft-status').textContent.includes('24 張')"),'Windows clipboard limit');
   test(saved.attachments.length===24&&read(b.id).version===saved.version,'ST07 Windows clipboard 24 PNGs and rejected 25th');
  }
 }finally{
  if(nativeClipboard)clipboard.clear();
  else clipboard.write=write;
 }
 await edit(second,'quit text');
 complete=true;
 if(scale===1.25)BrowserWindow.fromWebContents(main).close();
 else app.quit();
}
app.on('quit',()=>{
 if(!complete)return;
 const images=read(a.id);
 test(images.attachments.length===24&&images.layout.refs.length===24&&images.attachments.every(i=>fs.existsSync(i.path)),'ST07 reopen SQLite with 24 intact files');
 test(ids().length===2&&read(b.id).body==='quit text','ST02 exit flushes pending text and keeps pins');
 fs.writeFileSync(dest+'.json',JSON.stringify({steps,scale,version:app.getVersion(),platform:process.platform}));
});
app.on('web-contents-created',(_,c)=>c.once('did-finish-load',()=>{
 if(started||!c.getURL().endsWith('/index.html'))return;
 started=true;
 run(c).catch(error=>{console.error(error,steps);app.exit(1);});
}));
setTimeout(()=>{console.error('timeout',steps);app.exit(4);},90000);
require('../src/main');
