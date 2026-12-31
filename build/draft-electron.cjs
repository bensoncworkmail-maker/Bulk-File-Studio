'use strict';
// Test entry point only. The installed app has no setting to enable automation.
const {app,dialog,globalShortcut,BrowserWindow}=require('electron');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const [home,dest]=process.argv.slice(-2);
assert.equal(fs.realpathSync.native(path.dirname(home)),fs.realpathSync.native(os.tmpdir()));
assert.match(path.basename(home),/^bfs-electron-check-[a-zA-Z0-9]+$/);
assert.equal(path.dirname(dest),path.resolve('dist/preview-evidence'));
app.setPath('appData',home);
if(process.platform==='linux'&&!process.env.DISPLAY)require('../src/desktop-shell').DesktopShell.prototype.ensureTray=()=>false;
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

let panel,gallery;
const errors=[];
app.on('web-contents-created',(_,contents)=>{
 contents.on('console-message',(msg)=>{
  if(contents.getURL().endsWith('draft-notes.html')&&msg.level==='error'&&!/frame-ancestors/.test(msg.message)){
   errors.push(msg.message);console.error(msg.message,msg.lineNumber);
  }
 });
 contents.once('did-finish-load',()=>{
  const url=contents.getURL(),win=BrowserWindow.fromWebContents(contents);
  if(url.endsWith('draft-notes.html')&&panel)gallery=contents;
  else if(url.endsWith('draft-notes.html')){
   const owner=BrowserWindow.getAllWindows().find(w=>w.getTitle().startsWith('草稿筆記'));
   panel={webContents:contents,close:()=>owner.close(),isDestroyed:()=>contents.isDestroyed(),setContentSize:(w,h)=>owner.setContentSize(w,h)};
  }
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
 test(await js("prior43.size===230&&prior44.size===330&&originalIDs.size===130&&originalIDs.has('UI16')&&prior45.size===450&&guides.length===550&&new Set(guides.map(x=>x.id)).size===550"),'550 unique scenarios');
 test(await js("q('#top .version').textContent")==='v'+app.getVersion(),'UC125 runtime draft version');
 await require('./draft-text-electron.cjs')({panel,js,test,delay,capture});
 await require('./draft-marquee-electron.cjs')({panel,js,test,delay,capture});
 const first=await js('doc.id');
 test(await js("doc.rich&&p.new43==='rich'&&!q('#top .guide43')"),"V10/V09 standalone controls and rich default");
 await js("p.new43='plain';doc.rich=false;render(true)");
 await js("edit(d=>{d.title='草稿資料測試';d.body='確認本機儲存';d.tags=['測試'];d.md=true;})");
 await wait(()=>js("saveStatus==='ok'"));
 test(await js("(async()=>{const d=await api.read(doc.id);return d.body==='確認本機儲存'&&d.layout.tags[0]==='測試'&&d.layout.md})()"),'autosave and metadata');
 await js("mode='copy';newNative()");
 test(await js("!mode && doc.title===''"),'DN04 switch clears drop mode');
 await js("(async()=>{const c=document.createElement('canvas');c.width=80;c.height=40;c.getContext('2d').fillRect(5,5,20,20);await importNative([await new Promise(ok=>c.toBlob(ok))],true,'paste');await flush()})()");
 test(await js("doc.files.length===1&&doc.body===marker(doc.files[0].id)&&!raw()"),'PNG in body');
 await js("act('pin')");
 await wait(()=>js("doc.pin&&!nativeBusy"));
 test(await js("$('veil').hidden&&!!q('[data-a=pin].on')"),'UD01 one click pin without management modal');
 await js("act('managePin')");
 test(await js("!!q('.sticky-review img')&&$('stBody').value===''&&q('[data-a=syncSticky]').disabled"),'UC51 single image in sync review');
 await capture('sync-image');
 await js("closeDialog();act('pin')");
 await wait(()=>js("!doc.pin&&!nativeBusy"));
 test(await js("$('veil').hidden&&doc.files.length===1"),'UD06 unpin via sticky owner keeps the attachment');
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
 await js("edit(d=>{const m=marker(d.files[0].id);d.body='甲'+m+'乙'+m;});setView(doc.files[0].id+'_1',{w:50,align:'left'});setView(doc.files[0].id+'_2',{w:75,align:'right'})");
 await js("q('.resizeGrip').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',shiftKey:true}));flush()");
 test(await js("(async()=>{const [a,b]=(await api.read(doc.id)).layout.refs;return a.width===60&&a.align==='left'&&b.width===75&&b.align==='right'&&b.offset===2})()"),'DN11/12 separate widths and alignments in SQLite');
 test(await js("remoteBody('前甲乙')==='前甲'+marker(doc.files[0].id)+'乙'+marker(doc.files[0].id)"),'DN07 realign both references');
 await js("q('.resizeGrip').dispatchEvent(new MouseEvent('dblclick'));flush()");
 test(await js("viewStyle(doc.files[0].id+'_1').w===0&&viewStyle(doc.files[0].id+'_2').w===75"),'DN11 reset one occurrence');
 await js("edit(d=>{d.type='checklist';d.items=[rowItem('檢查','done')]});typePick('timeline');confirmFn()");
 await wait(()=>js("doc.type==='timeline'&&!nativeBusy"));
 test(await js("docs().some(d=>d.type==='checklist'&&d.files.length===1)&&docs().length===3"),'DN03 backup including pasted PNG');
 test(await js("docs().some(d=>d.backupOf===doc.id&&d.originTitle==='甲乙'&&Object.values(d.views).some(v=>v.w===75))"),'DN22 identified backup preserves image settings');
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
 test(await js("document.querySelectorAll('#dc .pair > .stack > .diff').length===2"),'v1.222.5 conflict columns are siblings');
 test(await js(String.raw`(()=>{const d=conflictColumns('甲\n乙\n丙','新增\n甲\n乙\n丙');return !d.left.includes('different')&&(d.right.match(/class="different"/g)||[]).length===1&&d.right.includes('新增')})()`),'v1.222.5 insertion leaves matching lines unmarked');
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
 await js("newNative()");
 await js("(async()=>{await prepareSamples();await importNative([decode(pics.time)],true,'paste');await flush()})()");
 test(await js("!!doc.files[0].pasted&&photoName(doc.files[0]).includes('貼上的圖片')"),'DN16 friendly label for native PNG');
 await js("cursor=0;nativeOCR(doc.files[0],true)");
 await js("ocrSession.box={x:.693,y:.278,w:.235,h:.60};$('scanLang').value='eng';$('scanLang').onchange()");
 await wait(()=>js("!ocrSession.busy"));
 test(await js("ocrSession.native&&!ocrSession.demo&&$('scanImage').naturalWidth===1080&&['08:40','09:20','16:30','17:15'].every(t=>$('ocrText').value.includes(t))"),'DN13 native pasted image crop and OCR');
 test(await js("cleanScan('甲 乙  ABC 123').includes('ABC 123')"),'DN14 keeps Latin word spacing');
 await js("$('ocrText').value='班次 08:40';act('ocrInsert');flush()");
 test(await js("doc.body==='班次 08:40'+marker(doc.files[0].id)"),'DN15 insert verified text at cursor');
 await js("act('unref:'+doc.files[0].id);if($('heading')?.innerText&&confirmFn)confirmFn();edit(d=>d.body='');flush()");
 test(await js("!!q('#pictureSummary img')&&!$('pictureSummary').hidden&&doc.files.length===1"),'DN17 image-only summary');
 await js("reminder();$('at').value='2001-01-01T07:30';validTime()");
 test(await js("!!$('remError').innerText.trim()"),'DN25 past time rejected');
 await js("closeDialog();loadTables(false)");
 await js("$('table').value=Object.keys(tables).find(k=>tables[k].name.includes('轉入測試'));$('table').onchange();$('after').value='keep';reviewSend()");
 const caption=await js('sendData.record.title');
 await js('nativeSend()');
 test(caption.startsWith('圖片草稿')&&await win.webContents.executeJavaScript("workspaceAPI.get().then(x=>x.document.records.some(r=>r.title==="+JSON.stringify(caption)+"&&r.fileLinks.length===1))",true),'DN08 computed title matches saved record');
 test(await js('api.probe()'),'DN10 transient SQLite readback');
 const before=await js("JSON.stringify((state.docs.map(d=>[d.id,d.body,versionOf(d)])))");
 const scenarios=await js("guides.map(({id,group,title,desc})=>({id,group,title,desc}))");
 const evidence=[];
 for(const [width,height] of [[1366,860],[460,480]]){
  panel.setContentSize(width,height);await delay(90);
  for(const item of scenarios){
   const id=item.id;
   await js("go(guides.find(s=>s.id==="+JSON.stringify(id)+"))");
   // The panning example starts at twice the fitted size once the image loads.
   if(id==='OC01'){
    await wait(()=>js("!!$('pic')?.naturalWidth&&previewFit>0&&Math.abs(zoom-previewFit*2)<0.001"));
    test(await js("$('canvas').scrollWidth>$('canvas').clientWidth"),'OC01 enlarged before panning '+width);
   }
   if(id==='CE14'){
    test(await js("(()=>{const font=getComputedStyle(q('.cm-scroller'));const gutter=getComputedStyle(q('.cm-gutters'));return font.fontSize==='17px'&&font.fontFamily===getComputedStyle(q('.codeHost')).fontFamily&&Number(gutter.backgroundColor.match(/\\d+/)?.[0])<100})()"),'CE14 dark gutter and 17px reader font '+width);
   }
   if(id==='O08'){
    await wait(()=>js("!ocrSession.busy"));
    const scan=await js("[$('ocrText').value,$('engineState').innerText]");
    console.log('OCR '+width,scan);
    test(scan[0].includes('08:40')&&scan[0].includes('17:15'),'O08 offline OCR '+width);
   }
   const waiting=id==='V03C'||id==='V15A';
   if(waiting){
    await wait(()=>js("!!$('loading44')&&!!decoding44"));
    test(await js("currentPic===imgs()[0]&&aim44===imgs()[1]"),id+' keeps first frame while loading '+width);
   }else if(await js('!!decoding44'))await wait(()=>js('!decoding44'));
   await delay(30);
   const result=await js("({id:scene?.id,heading:$('heading')?.innerText||'',width:innerWidth,height:innerHeight,overflow:qa('#dialog,#df,#dc,#bar,#left,#right,#status,#top,#sheet,#frame,#scenario,#menu,#meta,#attachments,#dh,#paper,#find,#tasks').filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+3).map(e=>e.id)})");
   assert.equal(result.id,id);assert.equal(result.width,width);assert.equal(result.height,height);assert.deepEqual(result.overflow,[],id+' overflow '+result.overflow);
   const semantics=await js("(()=>{\nconst shown=e=>!!e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';\nreturn {\n id:scene?.id,heading:document.getElementById('heading')?.innerText||'',\n toggles:['sl','sr','left','right','menu','dialog','notice','bar','find','tasks','scenario'].filter(id=>{const e=document.getElementById(id);return e&&shown(e)}),\n theme:document.documentElement.dataset.theme, density:document.documentElement.dataset.density,\n inputs:[...document.querySelectorAll('input,textarea,select,button,[role=menuitem],[role=separator]')].filter(shown).map(e=>[e.localName,e.type||'',(e.dataset.a||'').split(':')[0],!!e.disabled,e.getAttribute('aria-expanded')||'','checked' in e?e.checked:null,e.tagName==='SELECT'?e.options.length:null])\n}\n})()\n");
   evidence.push({...item,...result,semantics});
   if(width===1366||width===460){
    await delay(40);await capture(width+'-'+id);
    if(id==='V15A'){
     await js("act('cancelLoad44')");
     test(await js("!decoding44&&!$('loading44')&&currentPic===imgs()[0]"),'V15A cancel leaves first frame '+width);
    }
    if(id==='V03C'){
     await wait(()=>js("!decoding44&&currentPic===imgs()[1]"));
     test(await js("!!$('pic').naturalWidth"),'V03C replacement decoded '+width);
    }
   }
  }
  test(true,'550 scenarios at '+width);
 }
 await js('go(null)');
 test(before===await js("JSON.stringify(state.docs.map(d=>[d.id,d.body,versionOf(d)]))"),'guide restores active drafts');
 test(await js("(async()=>{for(const d of docs())if((await api.read(d.id)).version!==versionOf(d))return false;return true})()"),'guide preserved SQLite versions');
 const old=panel;old.close();await wait(()=>old.isDestroyed());await open();
 test(await js("docs().some(d=>d.body==='確認本機儲存'&&d.md)&&docs().length===5&&docs().some(d=>d.backupOf&&Object.values(d.views).some(v=>v.w===75))"),'close, flush and reopen');
 // Work only in the throw-away profile. These run outside the scene gallery.
 await js("newNative()");
 const working=await js("doc.id");
 await js("edit(d=>{d.title='自訂旅行';d.body='相片';});flush()");
 test(await js("!pics.rail"),"X04 examples deferred after restart");await js("prepareSamples()");
 await js("importNative([decode(pics.rail)],true,'paste')");
 await js("edit(d=>d.body='起點'+marker(d.files[0].id).repeat(2)+'終點');groupPhotos('',2);flush()");
 test(await js("figures().length===2&&figures()[0].offsetTop===figures()[1].offsetTop"),'DN30/31 adjacent group displayed in one row');
 await js("setView(doc.files[0].id+'_1',{w:40,x:12,align:'left'});setView(doc.files[0].id+'_2',{w:41});flush()");
 test(await js("(async()=>{const r=(await api.read(doc.id)).layout.refs;return r[0].x===12&&r[0].width===40&&r[1].width===41})()"),'LP relative positions persist on separate references');
 await js("togglePhoto(doc.files[0].id+'_1');allPics('thumb');flush()");
 test(await js("(async()=>{const x=(await api.read(doc.id)).layout;return x.picMode==='thumb'&&x.refs[0].priorFold&&!x.refs[1].priorFold})()"),'DN34/35 preserved individual folds');
 await js("allPics('restore');flush()");
 test(await js("figures()[0].classList.contains('fold')&&!figures()[1].classList.contains('fold')"),'DN36 restore prior folds');
 await js("cursor=doc.body.length;openBoard();addArt('note',{text:'第一層'});canvasAttachment(doc.files[0])");
 test(await js("boardState.items.length===2&&boardState.items[1].src.startsWith('data:image/webp;')"),'CV03 self-contained layer from real attachment');
 test(await js("(()=>{let initial=output45(boardState);boardState.output45={mode:'smart',pad:36,bg:'clear'};let next=output45(boardState);return initial.ink&&next.ink&&next.canvas.width===initial.canvas.width+40;})()"),'X13/X15 PNG smart padding in output pixels');
 await js("applyCanvas()");
 test(await js("doc.files[1].board.output45.pad===36&&doc.files[1].board.output45.bg==='clear'"),'X18 durable export settings');
 test(await js("doc.files.length===2&&doc.files[1].board.items[0].text==='第一層'&&figures().length===3"),'CV13 insert PNG and editable layers');
 const firstImage=await js('doc.files[1].path');
 await js("openBoard(doc.files[1]);addArt('arrow');applyCanvas()");
 test(await js("doc.files[1].board.items.length===3")&&await js('doc.files[1].path')!==firstImage&&fs.existsSync(firstImage),'CV07 new canvas revision preserves the original');
 await js("undo(false);flush()");
 test(await js("doc.files[1].board.items.length===2")&&await js("doc.files[1].path")===firstImage,'CV08 undo to the prior managed image');
 await js("undo(true);p.face='serif';p.size=20;p.weight=500;p.splitOCR=60;p.showLine=false;flush()");
 await js("openCodeCopy(samples42.plsql,'plsql','行程.pks')");
 test(await js("doc.code&&codeViews.length===1&&autoLang()==='plsql'&&!!q('.cm-content')"),'DN44/45 isolated PL/SQL editor');
 await js("formatPreview()");
 test(await js("!!fmtJob?.out&&fmtJob.out.includes('/*+ FIRST_ROWS(1) */')&&fmtJob.out.endsWith('/')&&!!q('.newLine')"),'DN49 PL/SQL preview preserves hints and slash');
 await js("act('applyFmt');flush()");
 test(await js("doc.body!==samples42.plsql&&doc.body.includes('SELECT')"),'DN48/49 explicit apply to code copy');
 await js("undo(false);flush()");
 test(await js("doc.body===samples42.plsql"),'DN48 full text undo');
 await js("edit(d=>{d.body='const text = 1;';d.lang='js'});codeViews[0].dispatch({changes:{from:13,to:14,insert:'2'}});flush()");
 test(await js("(async()=>{const d=await api.read(doc.id);return d.layout.code&&d.layout.lang==='js'&&d.body==='const text = 2;'})()"),'DN46 typed content, language and caret update');
 const codeId=await js("doc.id");
 const reopen=panel;reopen.close();await wait(()=>reopen.isDestroyed());await open();
 test(await js("p.face==='serif'&&p.size===20&&p.weight===500&&p.splitOCR===60&&!p.showLine"),'DN40/41/55 display and OCR preferences after reopen');
 await js("switchDraft("+JSON.stringify(codeId)+");flush()");
 test(await js("doc.code&&autoLang()==='js'&&doc.body==='const text = 2;'"),'DN60 code and content after reopen');
 await js("switchDraft("+JSON.stringify(working)+");flush()");
 test(await js("doc.files[1].board.items[2].kind==='arrow'&&doc.views[doc.files[0].id+'_1'].x===12&&doc.files[1].board.items[1].src.startsWith('data:image/webp;')"),'DN60 drawing layers and position after reopen');
 await js("openBoard(doc.files[1]);addArt('text');act('close')");
 test(await js("!!$('exitGuard')&&!!$('artCanvas')"),'DN28 protects unsaved canvas');
 await js("act('dropEdit');go(guides.find(s=>s.id==='DN27'))");
 test(await js("for(const name of ['pointerdown','pointerup'])$('veil').dispatchEvent(new PointerEvent(name,{pointerId:2,bubbles:true}));$('veil').hidden"),'DN27 read-only backdrop dismiss');
 for(const id of ['DN48','DN50','CE04','CE05','CE06','CE07','CE08','CE09']){
  await js("go(guides.find(s=>s.id==="+JSON.stringify(id)+"))");
  await wait(()=>js("!!fmtJob?.out||!!$('compareBody')?.querySelector('.warn')"));
  test(await js(['CE08','CE09'].includes(id)?"!fmtJob?.out&&q('[data-a=applyFmt]').disabled":"!!fmtJob.out&&!q('[data-a=applyFmt]').disabled"),id+' format or reject without silent changes');
 }
 await js("go(guides.find(s=>s.id==='DN54'))");
 test(await js("act('toggleRaw');ocrSession.showRaw&&$('ocrText').readOnly"),'DN54 raw OCR review is read-only');
 await js("go(null)");

 // Native operations run on a temporary SQLite profile, outside any scene.
 await js("p.new43='rich';p.md=false;p.bar43='pin';newNative()");
 test(await js("doc.rich&&!!q('.rt43')&&!!$('size43')"),'NV08/09 new formatted draft and pinned controls');
 await js("edit(d=>{d.body='海岸相片';d.tags=['拍攝']});locate(0,2);rememberRange();richCommand('size43','22');flush()");
 test(await js("q('.rt43 span')?.style.fontSize==='22px'"),'RT02 local font size');
 const richId=await js('doc.id');
 const nativeState=await js("JSON.stringify([doc.id,doc.body,historyOf().back.length,cursor])");
 await js("api.navigate('draft','')");
 await wait(()=>js("inMain43&&!!q('#top .more44')"));
 test(await js(`(()=>{act('nav43:more',q('#top .more44'));const ok=!!q('#top [data-a="nav43:win"]')&&!q('#menu [data-a="nav43:win"]');closeMenu();return ok;})()`),'UD109 independent window action in draft header only');
 test(nativeState===await js("JSON.stringify([doc.id,doc.body,historyOf().back.length,cursor])"),'NV01/02 same renderer, undo stack and caret when docking');
 await js("api.navigate('ws','')");
 await win.webContents.executeJavaScript("workspaceAPI.draftPage()");
 await wait(()=>js("inMain43"));
 test(await js("doc.id")==richId,'NV03 exact draft after main workspace navigation');
 await js(`q('#top [data-a="nav43:win"]').click()`);
 await wait(()=>js("!inMain43"));
 await js("cursor=doc.body.length;addGrid([['拍攝','時間'],['瑞芳','08:40']]);flush()");
 test(await js("qa('.grid43 [data-rc]').length===4&&q('.grid43 th')===document.activeElement"),'TB01/02 four editable cells at caret');
 await js("q('.grid43 td').textContent='海岸';q('.grid43 td').dispatchEvent(new Event('input'));flush()");
 test(await js("doc.body.includes('海岸 | 08:40')"),'TB03 synchronized pipe notation');
 await js("setSelect(true,[0,1]);bulk43('del');flush()");
 test(await js("!doc.body.includes('海岸')"),'MS07 batch removal');
 await js("undo(false);flush()");
 test(await js("doc.body.includes('海岸相片')&&!!q('.grid43')"),'MS08 one-step undo');
 await js("tagEditor();$('tagInput').value='攝影，構圖';act('saveTags');flush()");
 test(await js("(async()=>{let d=await api.read(doc.id);return d.layout.rich&&d.layout.tagRefs.length===2&&d.layout.marks[0].spans[0].style.fontSize==='22px'})()"),'RT/TG02 typed formatting and scoped tags persisted');
 const previousPanel=panel;previousPanel.close();await wait(()=>previousPanel.isDestroyed());await open();
 await js("switchDraft("+JSON.stringify(richId)+");flush()");
 test(await js("q('.rt43 span')?.style.fontSize==='22px'&&q('.grid43 td')?.textContent==='海岸'&&p.new43==='rich'"),'RT/TB round trip after native close and reopen');

 const mainJS=script=>win.webContents.executeJavaScript(script,true);
 test(await mainJS("['draft-page-tab','tags-page-tab'].every(k=>document.getElementById(k)?.classList.contains('studio-tab'))&&typeof workspaceAPI.tagsPage==='function'"),'V01/V18 main menu entries');
 await js("guide()");
 test(await js("qa('.ixEntry44').length===25&&guideTab==='index'"),'V11 25 v6 guide groups');
 await js("act('ix44:N16')");
 test(await js("qa('#guideList button').length===4&&q('#guideList button').dataset.a==='go:X16A'"),'V16/X16 divider examples');
 await js('closeDialog()');
 await mainJS("workspaceAPI.tagsPage()");
 await wait(()=>js("inMain43&&surface==='tags'&&!nativeBusy&&!$('tagPage44').hidden"));
 test(await js("!!$('tagsQ')&&!!q('[data-a=newTag43]')&&!!$('tl44')&&!!$('tr44')"),'V17 native tag page and splitters');
 await js("act('newTag43');$('tagName43').value='海岸交通';$('tagRange43').value='global';act('tagSave43');flush()");
 test(await js("state.tags43.some(t=>t.name==='海岸交通'&&t.scope==='global')"),'V19 scoped catalogue write');
 await js("act('nav43:draft')");
 await wait(()=>js("surface==='draft'&&!nativeBusy"));
 test(await js("doc.id")==richId,'V20 draft selection preserved across tags');
 await js("act('nav43:win')");
 await wait(()=>js("!inMain43&&!nativeBusy"));
 await js("newNative()");
 test(await js(`(()=>{
  let clicked=false;
  ask('刪除草稿？','測試取消優先','刪除草稿',()=>clicked=true,true);
  const [cancel,remove]=qa('#df button');
  const key=(key,extra={})=>document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,composed:true,cancelable:true,...extra}));
  const start=document.activeElement===cancel;
  key('ArrowRight',{ctrlKey:true});const modified=document.activeElement===cancel;
  key('ArrowRight');const next=document.activeElement===remove;
  key('ArrowUp');const previous=document.activeElement===cancel;
  remove.disabled=true;key('ArrowDown');
  const ok=start&&modified&&next&&previous&&document.activeElement===cancel&&!clicked;
  closeDialog();return ok;
 })()`),'SV96-110 draft confirmation moves focus only and skips disabled actions');
 await js("edit(d=>{d.title='捲動選取';d.body=Array.from({length:54},(_,i)=>i===1?'長段落與換行'.repeat(38):'段落 '+i).join('\\n')});flush()");
 test(await js(`(()=>{
  setSelect(true);const paper=$('paper');paper.scrollTop=0;
  const rows=qa('#body>[data-unit]'),rect=i=>rows[i].getBoundingClientRect();
  const top=rect(0).top+6,x=rect(0).left+10,y=Math.min(rect(3).top+12,paper.getBoundingClientRect().bottom-45);
  const down={pointerId:123,clientX:x,clientY:top};
  const move=type=>window.dispatchEvent(new PointerEvent(type,{pointerId:123,clientX:x+90,clientY:y}));
  const first=rect(2).top;
  pickRange44(down,rows[0],[]);move('pointermove');
  const count=picks.size,stable=rect(2).top===first;
  paper.scrollTop=260;paper.dispatchEvent(new Event('scroll'));
  const grown=picks.has(0)&&picks.size>count;move('pointerup');
  const saved=JSON.stringify([...picks]);
  pickRange44({...down,clientY:y-10},null,[]);move('pointermove');move('pointercancel');
  const ok=stable&&count>=2&&grown&&saved===JSON.stringify([...picks])&&!q('.marquee43');
  setSelect(false);paper.scrollTop=0;return ok;
 })()`),'SV36-55 long text stays stable while range scrolls, release keeps it and pointercancel restores it');
 await js("edit(d=>{d.title='畫布驗收';d.body='第一段\\n\\n第二段'});flush()");
 await js("setSelect(true);bulk43('all')");
 test(await js("picks.size===2&&!!q('.spacer44')"),'V05 excludes placeholder paragraphs');
 await js("prepareSamples()");
 await js("setSelect(false);cursor=doc.body.length;importNative([decode(pics.time)],true,'paste')");
 await js("setSelect(true,readParts().flatMap((x,i)=>x.file?[i]:[]));act('take44')");
 await wait(()=>js("!!$('out44')&&!nativeBusy"));
 test(await js("boardState.items.length===1&&boardState.items[0].src.startsWith('data:image/webp;base64,')"),'V07 original image converted to bounded editable layer');
 await js("act('artPlace44:grid');$('out44').value='replace';act('artApply')");
 await wait(()=>js("doc.files.length===2&&!nativeBusy"));
 test(await js("doc.files[1].board.items.length===1&&doc.body.includes(marker(doc.files[1].id))&&!doc.body.includes(marker(doc.files[0].id))"),'V08 replace only the selected reference');
 await js("undo(false);flush()");
 test(await js("doc.body.includes(marker(doc.files[0].id))&&doc.body.includes('第二段')"),'V07 undo restores original reference and text');
 await js("switchDraft("+JSON.stringify(richId)+");flush()");

 const input=await js("pics.time");
 await win.webContents.executeJavaScript('workspaceAPI.gallery('+JSON.stringify([{name:'海岸時刻.png',source:input},{name:'圖二.png',source:input}])+',0,false)');
 await wait(()=>gallery&&gallery.executeJavaScript("!!document.getElementById('pic')?.naturalWidth"));
 const read=expr=>gallery.executeJavaScript(expr,true);
 test(await read("!api.savePanel&&!api.send&&!api.newDraft&&imgs().length===2"),'WV04 isolated read-only image gallery');
 await read("act('nextPic');act('full')");
 await wait(()=>read("!decoding44"));
 test(await read("currentPic.name==='圖二.png'&&$('dialog').classList.contains('full')"),'WV05/06 next image and full screen');
 await read("act('full');act('ocr:'+currentPic.id)");
 await wait(()=>read("!!$('ocrText')&&!ocrSession.busy"));
 test(await read("!q('[data-a=ocrInsert]')&&$('ocrText').value.includes('08:40')"),'WV09 read-only local OCR, no draft insertion');
 // Return from the renderer before its dismiss IPC disposes the gallery.
 // The destruction and underlying draft checks below remain authoritative.
 await read("requestAnimationFrame(()=>{closeDialog(true);act('close')})");
 await wait(()=>gallery.isDestroyed());
 test(await js('doc.id')===richId,'WV07 underlying draft remains available');



 // Validate the real header and the table toolbar as well as the isolated gallery.
 // A DOM assertion can finish before Chromium submits the next frame to the compositor.
 const mainCapture=async (id,previous)=>{
  const readFrame=async()=>{
   await mainJS('new Promise(resolve=>{const done=()=>resolve(true);requestAnimationFrame(()=>requestAnimationFrame(done));setTimeout(done,300)})');
   await delay(120);
   return (await win.webContents.capturePage()).toPNG();
  };
  let frame=await readFrame();
  if(previous&&frame.equals(previous))frame=await readFrame();
  if(previous)test(!frame.equals(previous),'V26 expanded and collapsed views have distinct rendered frames');
  fs.writeFileSync(dest+'-main-'+id+'.png',frame);
  return frame;
 };
 win.setContentSize(1366,860);
 await mainJS("settingsUI.update({notesWorkspace:{profile:'new'}});favoritesUI.show('notes')");
 await wait(()=>mainJS("document.body.classList.contains('w206')&&!!document.querySelector('#w-pins [data-page=\"draft-page-tab\"]')"));
 await mainJS("document.getElementById('w-pages').click()");
 await wait(()=>mainJS("document.getElementById('w-menu').innerText.includes('標籤管理')"));
 test(await mainJS("['草稿筆記','標籤管理','ZIP 工具'].every(t=>['w-menu','w-pins'].some(k=>document.getElementById(k).innerText.includes(t)))"), 'V01/V18 actual workspace menu');
 test(await mainJS("[...document.querySelectorAll('#w-menu button')].filter(b=>b.textContent.trim()==='草稿筆記').length===1 && !/獨立視窗開啟草稿|原有功能列/.test(document.querySelector('#w-menu').innerText)"),'UD106 single draft destination, layout choices in customization');
 await mainCapture('menu');
 await mainJS("[...document.querySelectorAll('#w-menu button')].find(b=>b.textContent.trim()==='草稿筆記').click()");
 await wait(()=>js("inMain43&&surface==='draft'&&!nativeBusy"));
 test(await js('doc.id')===richId,'UD107 actual menu docks the original draft');
 test(await js(`!!q('#top [data-a="nav43:win"]')`),'UD109 draft pop-out action is reachable');
 await js("act('nav43:ws')");
 await wait(()=>mainJS("!!document.getElementById('w-pages').getClientRects().length&&!document.querySelector('.studio-transition')"));
 await mainJS("document.getElementById('w-pages').click()");
 await wait(()=>mainJS("document.getElementById('w-menu').innerText.includes('標籤管理')"));
 await mainJS("[...document.querySelectorAll('#w-menu button')].find(e=>e.innerText.trim()==='標籤管理').click()");
 await wait(()=>js("surface==='tags'&&!nativeBusy"));
 await delay(180);await capture('tags');
 await js("act('nav43:draft');act('custom44');act('navChange44:tags');act('applyNav44');flush()");
 await wait(()=>mainJS("!!document.querySelector('#w-pins [data-page=\"tags-page-tab\"]')"));
 test(true,'V02/V27 synchronize pins with main header');
 await js("act('custom44');act('navChange44:draftWindow');$('fullNav44').checked=true;act('applyNav44');flush()");
 await wait(()=>mainJS("!!document.querySelector('#w-pins [data-page=notes-open-drafts]')"));
 test(await js(`!!$('all45')&&!!q('#top [data-page44="draftWindow"]')`),'UD112/117 independent shortcut and full bar from customization');
 await js("act('custom44');act('navChange44:draftWindow');$('fullNav44').checked=false;act('applyNav44');flush()");
 await wait(()=>mainJS("!document.querySelector('#w-pins [data-page=notes-open-drafts]')"));
 test(await js("!$('all45')"),'UD118 collapse full bar without dropping other pins');
 await js("act('nav43:ws')");
 await delay(280);
 const fold=()=>mainJS("document.getElementById('notes-panel-toggle').click()");
 if(await mainJS("document.getElementById('notes-panel-toggle').getAttribute('aria-expanded')==='true'"))await fold();
 await wait(()=>mainJS("document.getElementById('notes-panel-toggle').parentElement.id==='w-fold'"));
 test(await mainJS("!!document.querySelector('#w-fold .notes-view-toggle')&&!!document.querySelector('#notes-table-actions #notes-new-record')"),'V24/V26 folded controls and add-record group');
 const foldedFrame=await mainCapture('fold');
 await fold();
 await wait(()=>mainJS("document.getElementById('notes-panel-toggle').parentElement.classList.contains('notes-searchbar')"));
 test(await mainJS("document.querySelector('.notes-searchbar').lastElementChild.id==='notes-panel-toggle'"),'V26 expand restores toggle at end of search row');
 await mainCapture('open',foldedFrame);


 // A fresh renderer must open on the requested page. The same owner,
 // editor history and visual selection survive subsequent native navigation.
 const previous=panel;previous.close();await wait(()=>previous.isDestroyed());panel=null;
 await mainJS("document.getElementById('tags-page-tab').click()");
 await wait(()=>panel&&js("!initializing&&surface==='tags'&&!!$('tagsQ')"));
 test(await js("inMain43&&!$('tagPage44').hidden&&$('frame').hidden&&!pics.light"),'X02/X04 cold tags, no example image preload');
 await wait(()=>mainJS("!document.querySelector('.studio-transition')"));
 await capture('first-tags');
 // App Menu B retains every destination but lists rules and repair separately only when pinned.
 // Compare actual links, including overflow, to the route registry so a missing page
 // cannot be masked by a duplicate or an unrelated new button.
 const menuLinks=await js(`(()=>{
  const read=()=>{
   act('nav43:more',q('#top .more44'));
   try{
    if(qa('#menu [data-a="to45:draft"]').length!==1||q('#menu [data-a="nav43:win"]')||q('#menu [data-a="all45"]'))throw Error('Unexpected duplicate draft or feature bar action');
    // Drafts is the one intentional shortcut also kept in the menu.
    return qa('#top .bar44 button:not([hidden]):not([data-page44="draft"]),#menu .menuitem')
    .map(b=>b.dataset.a).filter(a=>a?.startsWith('to45:')).map(a=>a.slice(5)).sort();}
   finally{closeMenu();}
  };
  const saved=p.nav44;
  try{
   const normal=read(),base=navSet44().filter(k=>!['rules','repair'].includes(k));
   const pinned=(...extra)=>{
    p.nav44=[...base,...extra];
    topbar();
    return read();
   };
   return {normal,rules:pinned('rules'),repair:pinned('repair'),both:pinned('rules','repair')};
  }finally{p.nav44=saved;topbar();}
 })()`);
 const destinations=require('../src/studio-pages').keys;
 const primary=destinations.filter(k=>!['rules','repair'].includes(k));
 assert.deepEqual(menuLinks.normal,[...primary].sort());
 assert.deepEqual(menuLinks.rules,[...primary,'rules'].sort());
 assert.deepEqual(menuLinks.repair,[...primary,'repair'].sort());
 assert.deepEqual(menuLinks.both,[...destinations].sort());
 test(['tools','zip'].every(k=>menuLinks.normal.includes(k))&&['rules','repair'].every(k=>menuLinks.both.includes(k)),'X06/X07/X09 · FT33–FT36, SC79–SC82 shared tools entry, direct rules and repair pins, ZIP');
 await js("act('to45:zip')");
 await wait(()=>mainJS("document.getElementById('tab-zip').getAttribute('aria-pressed')==='true'"));
 test(true,'X09 opens the native ZIP page');
 await mainJS("workspaceAPI.draftPage()");
 await wait(()=>js("inMain43&&surface==='draft'&&!nativeBusy"));
 test(await js("p.canvas45.pad===36||p.canvas45.pad===16"),'X19 persisted output preference read on new renderer');
 await js("go(guides.find(g=>g.id==='X03C'))");
 await js("act('cancel45')");
 test(await js("!navTask45&&$('load45').hidden&&!$('app').hasAttribute('aria-busy')"),'X03 cancellation clears pending navigation');
 await js("go(null)");
 const transitions=await require('./check-draft-transition.cjs')({win,js,mainJS,wait,delay,test,capture,dest});
 // Fail the initial main-process read before the editor knows its target.
 const oldPanel=panel;oldPanel.close();await wait(()=>oldPanel.isDestroyed());panel=null;
 const proto=require('../src/draft-notes').DraftNotes.prototype,readData=proto.data;
 try{
  proto.data=()=>{throw Error('controlled draft read failure')};
  await mainJS('workspaceAPI.draftPage()');
  await wait(()=>mainJS("!!document.querySelector('.studio-transition[role=alert]')"));
  test(win.contentView.children.length===0,'L46 cold failure retains workspace');
 }finally{proto.data=readData;}
 await mainJS("document.querySelector('.studio-transition[role=alert] button').click()");
 await wait(()=>panel&&js("!initializing&&db&&inMain43&&surface==='draft'"));
 await wait(()=>mainJS("!document.querySelector('.studio-transition,.studio-opening-progress')"));
 test(await js("docs().some(x=>x.title==='工作區切換驗收')"),'L46 cold retry reopens the stored drafts');
 assert.deepEqual(errors,[]);
 fs.writeFileSync(dest+'.json',JSON.stringify({platform:process.platform,electron:process.versions.electron,version:app.getVersion(),scale,steps,evidence,transitions}));
}
setTimeout(()=>{console.error('Draft acceptance timed out',steps.slice(-4));app.exit(2);},540000);
require('../src/main.js');
