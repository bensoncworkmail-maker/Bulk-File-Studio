'use strict';

function renameNote(d){dialog('重新命名草稿',F('標題（選填）',T('newName',d.title,title(d),'maxlength="200"')),cancel()+primary('saveTitle:'+d.id,'儲存'),420,'Pencil');$('newName').select()}
function noteMenu(d,a){if(!d)return;menu(a,title(d),[['open:'+d.id,'FileText','開啟草稿'],['renameDoc:'+d.id,'Pencil','重新命名'],['clone:'+d.id,'CopyPlus','複製草稿'],['tags:'+d.id,'Tags','管理標籤'],'-',(p.stickers||d.pin)&&['pin:'+d.id,d.pin?'PinOff':'Pin',d.pin?'檢視或取消桌面便條':'釘選為桌面便條'],p.rem&&['remind:'+d.id,'Bell','設定提醒'],['export:'+d.id,'FileDown','另存與匯出'],['send:'+d.id,'Send','送往資料工作區'],'-',['delete:'+d.id,'Trash2','刪除草稿','Del','danger']])}
function menuFor(a,dic,cur,key,h){menu(a,h,Object.entries(dic).map(([k,t])=>[key+':'+k,cur===k?'Check':'',t,'',cur===k?'accent':'']))}
function tagEditor(){
 let candidates=[...new Set(docs().flatMap(d=>d.tags))]
 dialog('管理標籤','<div class="stack">'+F('標籤',T('tagInput',doc.tags.join('，'),'旅行，攝影','maxlength="240"'),'使用逗號分隔多個標籤。')+'<div class="quick">'+candidates.map((s,i)=>B('pickTag:'+i,'',E(s),doc.tags.includes(s)?'on':'')).join('')+'</div></div>',cancel()+primary('saveTags','完成'),460,'Tags')
 $('tagInput').focus()
}
function tagInput(){return [...new Set(val('tagInput').split(/[,，、\n]/).map(t=>t.trim().replace(/^#/,'')).filter(Boolean))]}
function tokenRemove(f,also=false){
 let n=doc.body.split(marker(f.id)).length-1
 function rm(){for(let k of [...folded])if(k.startsWith(f.id+'_'))folded.delete(k);edit(d=>{for(let k in d.views)if(k.startsWith(f.id+'_'))delete d.views[k];d.body=d.body.split(marker(f.id)).join('');if(also)d.files=d.files.filter(o=>o!==f)});toast(also?'已解除附件連結，來源檔案保留。':'已移除引用，附件仍保留。','CircleCheck',B('undo','Undo2','復原','on sm'))}
 ask(also?'移除附件？':'移除正文引用？','<strong>'+E(f.name)+'</strong>'+hint((n?'正文中的 '+n+' 處圖片引用將一併移除。':'')+(also?'只解除連結，不會刪除來源檔案或資料夾。':'附件仍保留在面板中。'),'warn'),also?'移除附件':'移除引用',rm,true)
}
function closeApp(){if(!scene)return closeNative();if(forceError||saveStatus==='error')return problem('草稿尚未儲存','請先重試，或匯出備份再處理。',B('export','FileDown','匯出')+primary('save','重試儲存'));if(conflict)return showConflict()
 flush().then(ok=>{if(!ok)return;closed=true;dialog('草稿筆記已關閉','<div class="stack">'+hint(scene?'模擬關閉完成，本次情境仍在。':'已儲存至本機瀏覽器。可以安全地關閉分頁。')+'</div>',(scene?B('leave','Reply','結束模擬'):'')+primary('close','重新開啟','NotebookPen'),445,'CircleCheck')})
}
function act(code,a){
 const [k,...rest]=code.split(':'),v=rest.join(':'),i=Number(v),d=docs().find(o=>o.id===v)||doc,f=att(v)
 if(['tags','pin','remind','export','send'].includes(k)&&v&&d!==doc){if(conflict)return showConflict();switchDraft(d.id)}
 if(v3Action(k,v,i,a,f))return
 if(v2Action(k,v,i,a,f))return
 if(!scene&&dispatchNative(k,d,f,v))return
 switch(k){
 case 'close':closed=false;return closeDialog(true)
 case 'confirm':{let fn=confirmFn;closeDialog();fn?.();break}
 case 'convert':confirmFn?.();break
 case 'noToast':hide('toast');break
 case 'guide':guide();break
 case 'group':guideTab=v;guide(true);break
 case 'go':go(guides.find(x=>x.id===v));break
 case 'again':go(scene);break
 case 'nextScene':go(guides[(guides.indexOf(scene)+1)%guides.length]);break
 case 'leave':go(null);break
 case 'keys':keys();break
 case 'about':about();break
 case 'theme':menuFor(a,themes,p.theme,'setTheme','外觀主題');break
 case 'setTheme':p.theme=v;render(true);save();break
 case 'focus':focus=!focus;overlay='';render(true);if(focus)toast('已進入專注模式，按 Esc 返回。','Focus');break
 case 'settings':settings();break
 case 'prefsTab':if(captureSettings())settings(v,true);break
 case 'applyPrefs':
  if(!captureSettings())return;state.p=p=tmpPrefs;mode='';overlay='';closeDialog();render(true);save();toast('已套用草稿設定');break
 case 'resetLayout':captureSettings();Object.assign(tmpPrefs,{lw:defaults.lw,rw:defaults.rw,height:280,manual:false});settings('layout',true);break
 case 'defaults':tmpPrefs={...defaults};settings(prefsTab,true);toast('已載入預設值，按「套用」才會變更。','Info');break
 case 'resetAll':ask('重設此原型？','此瀏覽器的原型草稿、附件、排程、已建紀錄及偏好會由初始範例取代。正式資料不受影響。','重設範例',()=>{state=seed();live();conflict=null;mode=query=overlay='';attFilter=filter='all';isMDPreview=focus=forceError=false;undoMap.clear();folded.clear();hide('find');cursor=doc.body.length;render();save()},true);break
 case 'left':case 'right':panel(k);if(overlay==='l')$('search').focus();else if(overlay==='r')q('#right button')?.focus();break
 case 'shade':{let side=overlay==='l'?'left':'right';overlay='';layout();q('#bar [data-a='+side+']')?.focus();break}
 case 'sort':menuFor(a,{updated:'最近更新優先',old:'最早更新優先',created:'最近建立優先',alpha:'依草稿名稱'},p.sort,'order','排序方式');break
 case 'order':p.sort=v;list();save();break
 case 'density':menuFor(a,densities,p.density,'size','清單密度');break
 case 'size':p.density=v;render(true);save();break
 case 'scope':menuFor(a,scopeOpts(),filter,'filter','篩選草稿');break
 case 'filter':filter=v;list();break
 case 'clearFilter':filter='all'
 case 'clearSearch':query='';$('search').value='';list();$('search').focus();break
 case 'open':closeDialog();switchDraft(v);q('.note.active')?.focus({preventScroll:true});break
 case 'noteMenu':noteMenu(d,a);break
 case 'new':addDoc();break
 case 'clone':addDoc(cloneNote(d));break
 case 'renameDoc':renameNote(d);break
 case 'saveTitle':{let name=val('newName').trim();closeDialog();if(doc===d)edit(o=>o.title=name);else{d.title=name;d.rev++;d.updated=Date.now();list();save()}break}
 case 'delete':askDelete(d);break
 case 'type':menu(a,'筆記類型',Object.keys(types).map(t=>['to:'+t,typeIc[t],types[t],t===doc.type?'✓':'',t===doc.type?'accent':'']));break
 case 'to':typePick(v);break
 case 'undo':case 'redo':hide('toast');undo(k==='redo');break
 case 'save':closeDialog();if(forceError){forceError=false;render(true)}typing='';flush().then(ok=>toast(ok?scene?'已模擬儲存':'已儲存草稿':'無法儲存，請另存草稿。',ok?'CheckCheck':'CircleAlert'));break
 case 'tail':locate(doc.body.length);break
 case 'more':more(a);break
 case 'format':menu(a,'編輯格式',[['plain',!doc.md?'Check':'Type','純文字'],['markdown',doc.md?'Check':'FileCode','Markdown'],doc.md&&['mdView','Eye',isMDPreview?'切換至編輯':'預覽 Markdown'],'-',['wrap',p.wrap?'Check':'WrapText','自動換行'],['mono',p.mono?'Check':'Code','等寬字體'],['manual',p.manual?'Check':'Rows2','手動調整正文高度'],['focus','Focus','切換專注模式','F9']]);break
 case 'mono':case 'manual':case 'wrap':p[k]=!p[k];bodyView();save();break
 case 'markdown':case 'plain':isMDPreview=false;edit(o=>o.md=k==='markdown');break
 case 'mdView':isMDPreview=!isMDPreview;bodyView();metaTags();break
 case 'tags':tagEditor();break
 case 'pickTag':{let name=[...new Set(docs().flatMap(d=>d.tags))][i],tags=tagInput(),on=tags.includes(name);$('tagInput').value=(on?tags.filter(s=>s!==name):tags.concat(name)).join('，');a.classList.toggle('on',!on);break}
 case 'saveTags':{let t=tagInput();closeDialog();edit(o=>o.tags=t);break}
 case 'find':findOpen();break
 case 'prevHit':case 'nextHit':scan(k==='prevHit'?-1:1);break
 case 'replaceBar':hide('replaceBox',!$('replaceBox').hidden);$('repl').focus();break
 case 'replace':case 'replaceAll':scan(0,k==='replace'?1:2);break
 case 'closeFind':hide('find');locate(cursor);break
 case 'addItem':addItem();break
 case 'itemmenu':menu(a,'項目 '+(i+1),[['up:'+i,'ArrowUp','上移','','',!i],['down:'+i,'ArrowDown','下移','','',i===doc.items.length-1],['below:'+i,'Plus','下方新增'],'-',['removeItem:'+i,'Trash2','移除項目','','danger']]);break
 case 'up':case 'down':reorder(i,i+(k==='up'?-1:1));break
 case 'below':addItem(i+1);break
 case 'removeItem':edit(d=>d.items.splice(i,1));toast('已移除項目','CircleCheck',B('undo','Undo2','復原','on sm'));break
 case 'panelOptions':menu(a,'附件管理',[['displayFiles','Settings2','縮圖大小與裁切'],['picMenu','Images','正文圖片排版','›'],['batch','SquareCheck','批次處理圖片'],'-',['thumbnails',p.thumb?'List':'Grid2x2',p.thumb?'改用清單':'改用縮圖'],['inlineSet',p.inline?'Check':'ImagePlus','加入圖片時插入正文'],['allFold','Rows2',folded.size?'展開所有引用':'收合所有引用'],['dropHelp','Link','附件儲存方式'],['filePrefs','Settings2','附件設定']]);break
 case 'rightClick':case 'am':attachMenu(f,a);break
 case 'thumbnails':p.thumb=!p.thumb;rightPane();save();break
 case 'inlineSet':p.inline=!p.inline;save();toast('插入正文引用已'+(p.inline?'開啟':'關閉'));break
 case 'filePrefs':settings('files');break
 case 'atab':attFilter=v;rightPane();break
 case 'dropMode':menuFor(a,drops,fmode(),'dm','本稿的拖入方式');break
 case 'dm':mode=v;rightPane();break
 case 'dropHelp':dropInfo();break
 case 'dropApply':mode=val('dropChoice');closeDialog();rightPane();break
 case 'addFile':chooseFiles();break
 case 'chooseFiles':case 'chooseFolder':{const el=$(k==='chooseFiles'?'files':'folders');el.dataset.method=val('dropChoice');closeDialog();el.click();break}
 case 'sample':{let method=val('dropChoice');closeDialog();addFiles([imageNames[v]?{...newImage(v),path:'D:\\旅行企劃\\'+imageNames[v]}:sample(v)],method);break}
 case 'allFold':folded=folded.size?new Set():new Set(qa('[data-rid]').map(el=>el.dataset.rid));bodyView();break
 case 'fold':togglePhoto(v);break
 case 'preview':preview(f);break
 case 'inline':case 'window':preview(f,k);break
 case 'info':fileInfo(f);break
 case 'system':systemOpen(f);break
 case 'sysDone':closeDialog();toast('已模擬交給預設程式，未啟動外部程式。','ExternalLink');break
 case 'openDir':dialog('所在資料夾 · 模擬','<div class="stack">'+hint(E(f.path))+'<div class="flex box">'+I(folder(f)?'Folder':'File')+E(f.name)+'</div><small>正式版會在檔案總管定位附件，這裡只顯示示意路徑。</small></div>',B('copyPath:'+v,'Copy','複製路徑')+primary('close','完成'),510,'FolderOpen');break
 case 'copyPath':clipboard(f.path);break
 case 'copyPic':clipboard(getSrc(f),true);break
 case 'copyFile':clipboard(f.text);break
 case 'savePic':download(decode(getSrc(f)),f.name);toast('已送出圖片下載。','Download');break
 case 'tryOCR':{let img=newImage('time');currentPic=img;runOCR(img,true);closeCb=null;break}
 case 'ocr':case 'ocrIn':runOCR(f,k==='ocrIn');break
 case 'ocrCopy':case 'ocrInsert':{
  const o=ocrSession
  if(!o||!ocrAlive(o)||o.busy||o.stale)return
  if(k==='ocrInsert'){
   if(!doc||doc!==o.doc||doc.rev!==o.revision)return toast('草稿已變更，請複製校對結果後重新選擇插入位置。','CircleAlert')
   cursor=o.cursor
  }
  let s=val('ocrText');if(k==='ocrInsert'&&lim(doc.body+'\n'.repeat(cursor?1:0)+s))return toast('超過正文上限，請先縮短文字或複製結果。','Info');if(!s.trim())return toast('請先輸入或選擇辨識結果。','Info');closeDialog();if(k==='ocrCopy')clipboard(s);else insert((cursor?'\n':'')+s);break}
 case 'insert':closeDialog();insert(marker(v));break
 case 'unref':case 'remove':tokenRemove(f,k==='remove');break
 case 'rename':dialog('編輯顯示名稱','<div class="stack">'+F('顯示名稱',T('fileLabel',isImg(f)&&photoName(f).startsWith('貼上的圖片 ')?photoName(f):f.name,'','maxlength="160"'))+hint('只變更草稿中的名稱，原始檔名與引用維持不變。')+'</div>',cancel()+primary('label:'+v,'儲存'),440,'Pencil');$('fileLabel').select();break
 case 'label':{let name=val('fileLabel').trim();if(isImg(f)&&name===photoName(f)){closeDialog();break}if(!name||name!==cleanName(name)||(!folder(f)&&ext({name})!==ext(f))||doc.files.some(o=>o!==f&&(o.name.toLowerCase()===name.toLowerCase()||photoName(o).toLowerCase()===name.toLowerCase())))return toast('請使用不同的有效名稱並保留副檔名。','CircleAlert');closeDialog();edit(()=>f.name=name);break}
 case 'relink':ask('重新連結來源？',hint('將範例路徑更新為 D:\\旅行企劃\\備份\\'+E(f.name)+'，不修改磁碟資料。'),'模擬重新連結',()=>{edit(()=>{f.lost=false;f.path='D:\\旅行企劃\\備份\\'+f.name});toast('已更新原型連結')});break
 case 'nextPic':case 'prevPic':{let all=imgs();preview(all[(all.indexOf(currentPic)+(k==='nextPic'?1:-1)+all.length)%all.length],'inline');break}
 case 'actual':case 'fit':resizePic(k);break
 case 'zoomIn':case 'zoomOut':resizePic(k==='zoomIn'?1.25:.8);break
 case 'full':$('dialog').classList.toggle('full');resizePic('fit');break
 case 'pdfPrev':case 'pdfNext':pdfPage=k==='pdfPrev'?1:2;drawPDF();break
 case 'export':exportsUI();break
 case 'exp':exportsUI(v);break
 case 'download':exportNow(v);break
 case 'remList':reminderList();break
 case 'remind':if(p.rem)reminder(remindOf(doc));break
 case 'newRem':reminder();break
 case 'time':quickTime(i);break
 case 'saveRem':saveReminder();break
 case 'editRem':reminder(state.rem.find(r=>r.id===v));break
 case 'delRem':ask('取消這個提醒？','只會移除排程，原草稿或紀錄仍保留。','確定取消提醒',()=>{state.rem=state.rem.filter(r=>r.id!==v);save();render(true);reminderList()},true,reminderList);break
 case 'fire':{let r=state.rem.find(r=>r.id===v);dialog('提醒通知 · 模擬','<div class="stack"><h3>'+E(r.title)+'</h3><small>'+dt(r.at,true)+' · '+freq[r.repeat]+'</small><pre class="diff">'+E(r.body)+'</pre></div>',B('snooze:'+v,'Timer','10 分鐘後提醒','outline')+primary('remList','知道了'),420,'BellRing');break}
 case 'snooze':state.rem.find(r=>r.id===v).at=Date.now()+600000;save();reminderList();break
 case 'linkDoc':closeDialog();switchDraft(v,true);break
 case 'pin':if(conflict)return showConflict();pin(doc);break
 case 'unpin':closeDialog();doc.pin=false;render(true);save();toast('已取消桌面便條釘選');break
 case 'syncSticky':{let s=remoteBody(val('stBody'));if(lim(s))return toast('已超過正文上限。','CircleAlert');closeDialog();edit(d=>d.body=s);toast('已同步便條內容至原型草稿');break}
 case 'tryConflict':{let text=val('stBody');closeDialog();startConflict(text+'\n便條新增的文字。');break}
 case 'conflict':showConflict();break
 case 'localVersion':case 'remoteVersion':case 'bothVersion':resolveConflict(k);break
 case 'send':sendOpen();break
 case 'reloadTables':readSend();sendData.offline=sendData.stale=false;sendEdit();toast('已更新範例表格、主紀錄與欄位。','RefreshCw');break
 case 'review':reviewSend();break
 case 'sendBack':sendEdit();break
 case 'commit':commitSend();break
 case 'postKeep':case 'postDelete':finishSend(k==='postDelete');break
 case 'records':recordList();break
 case 'record':openRecord(v);break
 case 'recordRem':reminder(null,state.records.find(r=>r.id===v));break
 default:console.warn('unknown action',code)
 }
}


document.addEventListener('pointerdown',e=>{if(!e.target.closest('#menu')&&!$('menu').hidden)closeMenu()})
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-a]');if(!b&&e.target===$('shade'))return act('shade');if(!b&&doc&&['paper','sheet','body'].includes(e.target.id)&&!window.getSelection()?.toString()&&!isMDPreview){locate(doc.body.length);return}if(!b||b.disabled)return
 let m=b.closest('#menu'),anchor=m?menuFocus:b
 if(m){closeMenu();if(!anchor?.isConnected)anchor=q('#bar [data-a=more]')||$('top')}
 if(b.closest('#toast'))hide('toast')
 act(b.dataset.a,anchor)
})
function context(target,a){
 let f=target.closest('[data-file]'),d=target.closest('[data-note]'),t=target.closest('[data-item]')
 if(target.closest('[data-rid]'))imageOptions(a,target.closest('[data-rid]').dataset.rid);else if(f)attachMenu(att(f.dataset.file),a)
 else if(d)noteMenu(docs().find(o=>o.id===d.dataset.note),a)
 else if(t)act('itemmenu:'+t.dataset.item,a)
 else if(target.closest('#list'))menu(a,'草稿清單',[['new','Plus','新增草稿'],['sort','ArrowDownWideNarrow','排序方式'],['density','ListFilter','清單密度']])
 else if(target.closest('#attachments'))menu(a,'附件',[['addFile','Plus','加入附件'],['dropHelp','Paperclip','附件儲存方式']])
 else return false
 return true
}
document.addEventListener('contextmenu',e=>{if(e.target.matches('textarea,input,select'))return;closeMenu();if(context(e.target,{x:e.clientX,y:e.clientY}))e.preventDefault()})
document.addEventListener('input',e=>{let t=e.target
 if(t.id==='search'){query=t.value;list()}
 if(t.matches('.itemtext')){let i=+t.closest('.task').dataset.item;edit(d=>d.items[i].name=t.value,false,'step'+i)}
})
document.addEventListener('change',e=>{
 let t=e.target,row=t.closest('.task')
 if(row&&!t.matches('.itemtext')){let i=+row.dataset.item
 edit(d=>{let item=d.items[i];if(t.type==='date')item.date=t.value;else item.status=t.type==='checkbox'?(t.checked?'done':'pending'):t.value},false);tasks();q('.task[data-item="'+i+'"] :is(input,select)')?.focus({preventScroll:true})}
})
$('files').onchange=e=>{importFiles([...e.target.files],false,'',e.target.dataset.method);e.target.value=''}
$('folders').onchange=e=>{let first=e.target.files[0];if(first)importFiles([],false,first.webkitRelativePath.split('/')[0],e.target.dataset.method);e.target.value=''}
document.addEventListener('paste',e=>{
 if(!doc||!$('veil').hidden||closed)return
 let pics=[...e.clipboardData.items].filter(i=>i.kind==='file'&&i.type.startsWith('image/'));if(!pics.length)return
 e.preventDefault();let png=pics.find(i=>i.type==='image/png')?.getAsFile();if(!png)return problem('無法貼上圖片','請貼上 PNG 圖片，其他格式可選擇「加入附件」。')
 importFiles([png],true)
})
let dragIndex=null
document.addEventListener('dragstart',e=>{if(e.target.closest('.dragitem')){dragIndex=+e.target.closest('.task').dataset.item;e.dataTransfer.setData('text/plain','項目 '+(dragIndex+1))}})
document.addEventListener('dragend',()=>{dragIndex=null;hide('drop')})
document.addEventListener('dragover',e=>{if(dragIndex!==null){e.preventDefault();return}
 if(!e.dataTransfer.types.includes('Files'))return;e.preventDefault()
 if(!$('veil').hidden||!doc)return
 e.dataTransfer.dropEffect='copy';hide('drop',false);html('drop',I('CloudUpload',42)+'<p>加入「'+E(title(doc).slice(0,45))+'」</p>'+tag(drops[fmode()],fmode()==='move'?4:0)+(scene?'<small>情境模擬不會移動原始檔案</small>':''))})
document.addEventListener('dragleave',e=>{if(!e.relatedTarget)hide('drop')})
document.addEventListener('drop',e=>{hide('drop')
 if(dragIndex!==null){e.preventDefault();let t=e.target.closest('.task');if(t)reorder(dragIndex,+t.dataset.item);dragIndex=null;return}
 if(!e.dataTransfer.types.includes('Files'))return;e.preventDefault();if(!doc||!$('veil').hidden)return
 if(!scene)return importFiles([...e.dataTransfer.files]);const batch=[...e.dataTransfer.items].filter(i=>i.kind==='file').map(i=>({folder:i.webkitGetAsEntry?.()?.isDirectory,file:i.getAsFile()}))
 if(batch.length)importFiles(batch.filter(r=>r.file).map(r=>r.folder?{isdir:true,name:r.file.name}:r.file));else importFiles([...e.dataTransfer.files])
})
document.addEventListener('keydown',e=>{
 if(!p||nativeBusy||e.isComposing||e.keyCode===229)return
 if(e.defaultPrevented)return;let k=e.key.toLowerCase(),cmd=e.ctrlKey||e.metaKey,t=e.target
 function handle(a){e.preventDefault();act(a,t)}
 if(!$('menu').hidden){
  if(k==='arrowleft'&&q('[data-a=more]',$('menu'))){e.preventDefault();act('more',menuFocus);return}
  if(k==='arrowright'&&t.dataset.a?.startsWith('moreSub')){e.preventDefault();t.click();return}
  if(k==='escape'||k==='tab'){e.preventDefault();closeMenu(true);return}
  if(['arrowdown','arrowup','home','end'].includes(k)){e.preventDefault();let a=qa('.menuitem:not(:disabled)',$('menu'));let i=a.indexOf(document.activeElement);a[k==='home'?0:k==='end'?a.length-1:(i+(k==='arrowdown'?1:-1)+a.length)%a.length]?.focus()}return
 }
 if(!$('veil').hidden){
  if(k==='escape'){if($('dialog').classList.contains('full'))return handle('full');return handle('close')}
  if(k==='tab'){let targets=qa('button:not(:disabled),select,textarea,input,[tabindex="0"],summary',$('dialog')).filter(a=>!a.closest('[inert]')&&a.getClientRects().length)
  if(!targets.length)return
  let first=targets[0],last=targets.at(-1)
  if(t===$('dialog')||t===last&&!e.shiftKey||t===first&&e.shiftKey){e.preventDefault();(e.shiftKey?last:first).focus()}}
  if($('pic')){let a=({arrowleft:'prevPic',arrowright:'nextPic','+':'zoomIn','=':'zoomIn','-':'zoomOut','0':'fit'})[k];if(a&&!cmd)handle(a)}
  if(k==='enter'&&t.tagName==='INPUT'&&['tagInput','fileLabel','newName','outfile','customValue'].includes(t.id)){e.preventDefault();q('#df .primary')?.click()}return
 }
 if(k==='escape'){e.preventDefault();if(overlay)act('shade');else if(!$('find').hidden)act('closeFind');else if(focus)act('focus');else if(query||filter!=='all')act('clearFilter');else closeApp();return}
 if(k==='f1')return handle('guide')
 if(k==='f9')return handle('focus')
 if(cmd&&k==='s'&&!e.shiftKey)return handle('save')
 if(t.matches('.itemtext')&&k==='enter'){e.preventDefault();addItem(+t.closest('.task').dataset.item+1);return}
 if(k==='enter'&&t.id==='needle')return handle(e.shiftKey?'prevHit':'nextHit')
 if(k==='enter'&&t.id==='title'){e.preventDefault();locate(0);return}
 if(k==='contextmenu'||k==='f10'&&e.shiftKey){if(context(t,t))e.preventDefault();return}
 if(!p.shortcuts)return
 if(cmd&&k==='n')return handle('new')
 if(cmd&&k==='b')return handle('left')
 if(cmd&&k==='k'){e.preventDefault();panel('left',true);$('search').focus();return}
 if(!doc)return
 if(cmd&&e.shiftKey&&k==='s')return handle('export')
 if(cmd&&k==='f')return handle('find')
 if(cmd&&['z','y'].includes(k)&&!['search','needle','repl'].includes(t.id))return handle(k==='z'&&!e.shiftKey?'undo':'redo')
 if(e.altKey&&k==='r'&&p.rem)return handle('remind')
 if(e.altKey&&k==='a')return handle('right')
 if(k==='delete'&&t.matches('[data-note]'))return handle('delete:'+t.dataset.note)
})
window.addEventListener('beforeunload',e=>{if(!scene&&!closing){if(saveStatus==='waiting')flush();if(saveStatus!=='ok'||conflict){e.preventDefault();e.returnValue=true}}})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&saveStatus==='waiting')flush()})
// ResizeObserver must not synchronously change the layout it is observing.
let paperFrame=0
function queueMeasure(){
 if(paperFrame)return
 paperFrame=requestAnimationFrame(()=>{
  paperFrame=0
  if(p){autoHeight();if($('canvas'))resizePic('fit')}
 })
}
new ResizeObserver(queueMeasure).observe($('paper'))
document.addEventListener('pointerup',e=>{if(p?.manual&&$('body')&&$('body').offsetHeight&&Math.abs($('body').offsetHeight-p.height)>2){p.height=clamp($('body').offsetHeight,140,2000);save()}})
