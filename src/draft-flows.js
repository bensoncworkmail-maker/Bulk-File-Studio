'use strict';

function raw(d=doc){return [docText(d),structured(d)].filter(Boolean).join('\n\n')}
function textExport(d,fmt,zip=false){let md=fmt==='md';let s=d.body.replace(refsFor(d),(match,id)=>{let f=d.files.find(x=>x.id===id);if(!f)return '';return md?'\n\n!['+f.name.replace(/[\[\]]/g,'')+']('+(zip?'attachments/':'')+encodeURIComponent(f.name)+')\n\n':'\n\n'}).trim();return [md&&d.title?'# '+d.title:'',s,structured(d)].filter(Boolean).join('\n\n')}
function exportsUI(fmt='txt'){
 let images=imgs(),text=!!raw(),only=images.length>0&&!text,kind=fmt==='pic'&&!images.length?'zip':fmt
 if(!text&&fmt==='txt')kind=images.length===1?'pic':'zip'
 dialog('另存與匯出','<div class="stack"><strong>'+E(title(doc))+'</strong>'+(only?hint('此草稿只有圖片或附件，沒有可輸出的正文。可另存單張圖片，或下載含附件的 ZIP。','warn'):'')+
 '<div class="quick" id="exports">'+[['txt','FileText','純文字'],['md','FileCode','Markdown'],['pic','Image','單張圖片'],['zip','FileArchive','完整草稿 ZIP']].map(([k,i,t])=>B('exp:'+k,i,t,k===kind?'on':'','',k==='pic'&&!images.length||!text&&['txt','md'].includes(k)?'disabled':'')).join('')+'</div>'+
 (['txt','md'].includes(kind)?F('儲存類型',S('ext',formats,kind))+'<div id="otherExt" hidden>'+F('自訂副檔名',T('suffix','ini','','maxlength="13"'))+'</div>':'')+
 (kind==='pic'?F('選擇圖片',S('oneImg',Object.fromEntries(images.map(f=>[f.id,photoName(f)])),images[0].id))+'<img id="onePreview" alt="匯出圖片" data-look="s6">':'')+
 F('檔名（不含副檔名）',T('outfile',kind==='pic'?images[0].name.replace(/\.[^.]+$/,''):cleanName(title(doc)),'請輸入檔名','maxlength="140"'))+
 '<div id="exportHint"></div></div>',cancel()+primary('download:'+kind,'下載','Download'),530,'FileDown')
 function refresh(){let k=val('ext')||kind;let files=doc.files,linked=files.filter(f=>scene?!f.data&&!f.src:folder(f)||f.lost).length
 if($('otherExt'))hide('otherExt',k!=='other')
 if(k==='pic'){let f=att(val('oneImg'));$('onePreview').src=getSrc(f);$('outfile').value=f.name.replace(/\.[^.]+$/,'')}
 html('exportHint',hint(k==='pic'?'以原始圖片格式儲存。':k==='zip'?'內含 Markdown、草稿資料、附件清單及可讀取的檔案。'+(scene?'':'檔案合計上限 64 MiB，未打包的項目僅列出路徑。')+''+(linked?'其中 '+linked+' 個資料夾或無法讀取的來源只會列入清單，沒有檔案內容。':'共 '+files.length+' 個可打包附件。'):k==='md'?'只匯出 Markdown，圖片引用採用相對檔名。要同時保存圖片，請選擇完整草稿 ZIP。':'匯出正文與清單項目的 UTF-8 純文字，未包含附件或標題。副檔名不會改變內容格式。',k==='zip'&&linked?'warn':''))}
 if($('ext'))$('ext').onchange=refresh;if($('oneImg'))$('oneImg').onchange=refresh;refresh()
}
async function exportNow(kind){
 if(!scene)return outputNative(kind);
 if(val('ext')==='other'&&!/^\.?[a-z0-9]{1,12}$/i.test(val('suffix')))return toast('副檔名請使用 1–12 個英文字母或數字。','CircleAlert')
 if(!val('outfile').trim())return toast('請輸入檔名。','CircleAlert')
 closeDialog();toast('已模擬匯出，不會寫入檔案。','Download')
}
let rBase
function reminder(r=null,record=null){
 if(!r&&!record&&!p.rem)return toast('請先在草稿設定中啟用直接建立提醒。','Info')
 const base=r||{id:uid(),doc:record?'':doc.id,record:record?.id,kind:record?'工作區':'草稿',title:record?.title||title(doc),body:record?.body??snapshotText(doc),repeat:'none',at:remNow()+3600e3}
 rBase=copy(base);rBase.body=snapshotCut(base.body)
 dialog((r?'編輯':'建立')+(base.record?'紀錄':'草稿')+'提醒','<div class="stack">'+F('提醒標題',T('remTitle',base.title,'請輸入提醒標題','maxlength="200"'))+
 F('提醒時間','<input type="datetime-local" id="at" value="'+dateInput(base.at)+'">')+'<div class="quick">'+timeChoices()+'</div>'+F('重複',S('repeat',freq,base.repeat))+
 (base.record?hint('提醒將連結到剛建立的工作區紀錄。'):hint('獨立提醒保留建立當下的文字快照。之後修改或刪除草稿都不會變更提醒，不含圖片與附件。'))+
 (base.body.length>rBase.body.length?hint('內容共 '+fmt(base.body.length)+' 字。提醒最多保留前 4,000 字，原草稿不受影響。','warn'):'')+
 '<details '+(base.body.length>rBase.body.length?'open':'')+'><summary>提醒內容 · '+fmt(rBase.body.length)+' 字</summary><pre class="diff" id="snapshot" data-look="s7"><span>'+E(rBase.body||'只有提醒標題，沒有文字內容。')+'</span></pre></details><div id="remError" class="err" role="alert"></div></div>',
 (r?B('delRem:'+r.id,'Trash2','取消提醒','danger sm'):'')+'<span class="grow"></span>'+cancel()+primary('saveRem',r?'儲存變更':'建立提醒','Bell'),470,'Bell','drawer')
 $('at').oninput=validTime;$('remTitle').oninput=validTime;validTime()
}
function saveReminder(){let at=+new Date(val('at'))
 if(!val('remTitle').trim()||!(at>remNow()))return html('remError','請輸入標題並選擇未來的時間。')
 let r={...rBase,body:rBase.body,repeat:val('repeat'),title:val('remTitle').trim(),at};if(!scene)return scheduleNative(r);state.rem=[r,...state.rem.filter(x=>x.id!==r.id)];save();closeDialog();render(true);toast('提醒已加入原型排程，不會發送系統通知。','Bell',B('remList','','檢視','on sm'))}
function reminderList(){
 let a=state.rem.slice().sort((x,y)=>x.at-y.at)
 dialog('提醒排程','<div class="stack">'+hint('草稿提醒可獨立存在。工作區提醒會連結紀錄。')+(a.map(r=>'<div class="box stack tight"><div class="flex">'+tag(r.kind,r.record?2:0)+'<strong class="grow ellipsis">'+E(r.title)+'</strong>'+B('editRem:'+r.id,'SquarePen','','sm','編輯提醒')+B('delRem:'+r.id,'Trash2','','sm danger','取消提醒')+'</div><div class="small">'+dt(r.at,true)+' · '+freq[r.repeat]+'</div><small class="ellipsis">'+E(r.body||'只有標題')+'</small><div>'+B('fire:'+r.id,'BellRing','預覽提醒','sm on')+(docs().some(d=>d.id===r.doc)?B('linkDoc:'+r.doc,'FileText','查看草稿','sm'):r.record?B('record:'+r.record,'Table2','查看紀錄','sm'):tag('原草稿已移除',3))+'</div></div>').join('')||empty('Bell','目前沒有提醒'))+'</div>',cancel('close','關閉')+(doc&&p.rem?primary('newRem','新增提醒','Plus'):''),460,'CalendarClock','drawer')
}
function pin(d){
 if(!p.stickers&&!d.pin)return toast('桌面便條來源已停用。','Info')
 if(!d.pin){d.pin=true;save();render(true);toast('已釘選至桌面','Pin')}else sticky(d)
}
function stickerFiles(d){
 const files=activeFiles()
 if(!files.length)return ''
 const names=files.map(f=>{
  const label=E(isImg(f)?photoName(f):f.name)
  const icon=isImg(f)?'<img loading="lazy" alt="" src="'+E(getSrc(f))+'">':I(f.kind==='folder'?'Folder':'Paperclip')
  return '<div class="sticky-file">'+icon+'<span class="ellipsis" title="'+label+'">'+label+'</span></div>'
 })
 return '<section aria-label="附件"><small>附件 · '+files.length+'</small><div class="sticky-files">'+names.join('')+'</div></section>'
}
function sticky(d){
 if(!scene&&p.toolDesign==='improved'){
  const body=d.body.replace(refsFor(d),'')
  const content='<div class="stack sticky-review"><strong>'+E(title(d))+'</strong>'+
   F('便條正文','<textarea id="stBody" rows="'+(body?4:1)+'" placeholder="輸入便條文字">\n'+E(body)+'</textarea>')+
   (d.items.length?'<small>'+progress(d)+'</small>':'')+stickerFiles(d)+
   '<div role="status" id="anchorPreview"></div><details><summary>同步範圍</summary>只更新正文，圖片位置依相鄰文字調整。保留附件及圖片尺寸。</details></div>'
  dialog('桌面便條',content,B('unpin','PinOff','取消釘選','sm')+'<span class="grow"></span>'+primary('syncSticky','同步文字','Check'),540,'Pin')
 }else dialog(scene?'桌面便條 · 模擬':'桌面便條','<div class="stack"><div class="box stack" data-look="s8"><strong>'+E(title(d))+'</strong>'+F('便條正文','<textarea id="stBody" rows="6">\n'+E(d.body.replace(refsFor(d),''))+'</textarea>')+(d.items.length?'<small>'+progress(d)+'</small>':'')+(d.files.length?'<span>'+I('Paperclip')+' '+d.files.length+' 個附件</span>':'')+'</div>'+'<div id="anchorPreview"></div>'+hint('同步只更新正文。圖片位置會依相鄰文字調整，附件與圖片尺寸保留。')+(scene?B('tryConflict','GitCompare','模擬同時編輯','outline'):'')+'</div>',B('unpin','PinOff','取消釘選','sm')+'<span class="grow"></span>'+primary('syncSticky','同步文字','Check'),540,'Pin')
 $('stBody').oninput=anchorPreview;anchorPreview()
}
function startConflict(v){
 if(!doc)return
 conflict={id:doc.id,body:remoteBody(v??(doc.body.replace(refsFor(doc),'')+'\n便條補充：明早出門前確認集合時間。'))};render(true);showConflict()
}
function conflictColumns(left,right){
 // Bound the synchronous comparison and DOM size. Both versions remain available on fallback.
 const plain=()=>({left:E(left),right:E(right),note:'內容較長或差異過多，並排顯示全文，未標示差異。'})
 if(left.length+right.length>500000)return plain()
 const a=left.split('\n'),b=right.split('\n')
 if(a.length+b.length>10000)return plain()
 const parts=Ink.diffArrays(a,b,{timeout:80,maxEditLength:1000})
 if(!parts)return plain()
 const cols=[[],[]]
 function align(){
  const shorter=cols[0].length<cols[1].length?cols[0]:cols[1]
  while(cols[0].length!==cols[1].length)shorter.push('<div aria-hidden="true">　</div>')
 }
 for(const part of parts){
  const changed=part.added||part.removed
  if(!changed)align()
  for(const value of part.value){
   const line='<div'+(changed?' class="different"':'')+'>'+(E(value)||'　')+'</div>'
   if(!part.added)cols[0].push(line)
   if(!part.removed)cols[1].push(line)
  }
 }
 align()
 return {left:cols[0].join(''),right:cols[1].join(''),note:'標示內容為新增、刪除或修改的行。'}
}
function showConflict(){
 if(!conflict)return
 const diff=conflictColumns(doc.body.replace(refsFor(doc),'〔圖片〕'),conflict.body.replace(refsFor(doc),'〔圖片〕'))
 const col=(name,content)=>'<div class="stack tight"><strong>'+name+'</strong><div class="diff">'+content+'</div></div>'
 dialog('草稿與便條有不同版本','<div class="stack">'+hint('兩邊都有修改，自動同步已暫停。選擇保留兩份可分開繼續編輯。','warn')+'<div class="pair">'+col('目前草稿',diff.left)+col('桌面便條',diff.right)+'</div><small>'+diff.note+'保留兩份時，現有內容存成副本，原草稿套用便條版本。</small></div>',B('localVersion','FileText','保留目前草稿')+B('remoteVersion','StickyNote','載入便條版本','outline')+primary('bothVersion','保留兩份','CopyPlus'),750,'GitCompare')
}
function resolveConflict(choice){if(!conflict)return
 if(!scene)return resolveNative(choice)
 if(choice==='remoteVersion')return ask('載入最新便條版本？','未儲存的正文會被取代。可先返回並選擇保留兩份。','載入最新版本',()=>resolveConflict('confirmed'),true,showConflict)
 if(choice!=='localVersion'&&lim(conflict.body))return toast('便條文字超過設定上限。','CircleAlert')
 if(choice==='bothVersion'){if(!room())return;state.docs.push(cloneNote(doc,'本機副本'))}
 closeDialog();let remote=conflict.body;conflict=null
 edit(d=>{if(choice!=='localVersion')d.body=remote;d.pin=true});toast(choice==='bothVersion'?'已保留兩份草稿':'已套用所選版本')
}


const demoTables={travel:{name:'生活 ／ 旅行計畫',fields:{topic:'行程名稱',summary:'行程說明',date:'出發日期',state:'行程狀態',cost:'預算',checklist:'準備清單',timeline:'行程時間軸'}},
project:{name:'工作 ／ 專案追蹤',fields:{topic:'專案名稱',summary:'專案說明',workflow:'進度流程',owner:'負責人',ok:'已確認'}},
child:{name:'工作 ／ 專案明細',parent:{p1:'工作區改版',p2:'週年展覽'},fields:{topic:'任務',summary:'執行說明',checklist:'工作清單',date:'到期日',state:'狀態'}},
simple:{name:'個人 ／ 收件匣',fields:{}}}
let tables={},sendData
function sheetSetup(key='',prop={}){
 sendData={docId:doc.id,key,master:'',title:'',body:'',items:scene?(tables[key]?.fields[doc.type]?doc.type:''):defaultTarget(key),extra:'',value:'',attachments:'link',after:p.after,remind:false,...prop}
}
function sendOpen(key='',prop={}){
 if(!doc)return
 if(conflict)return showConflict()
 if(!doc.title.trim()&&!raw()&&!doc.files.length)return problem('尚無可送出的內容','先輸入標題或正文、新增清單項目或附件，再建立工作區紀錄。')
 sheetSetup(key,prop);if(!scene&&!Object.keys(tables).length)sendData.offline=true;sendEdit()
}
function prev_sendEdit(){
 let s=sendData,t=s.offline?null:tables[s.key],fields=t?.fields||{},texts=Object.fromEntries(Object.entries(fields).filter(([k])=>scene?['topic','summary','owner'].includes(k):['text','longtext'].includes(t.spec[k].type))),other=Object.fromEntries(Object.entries(fields).filter(([k])=>scene?!types[k]:!types[t.spec[k].type]||t.spec[k].type==='text'))
 let m=Object.keys(fields).length
 dialog('送往資料工作區','<div class="stack"><div class="box stack tight"><div class="flex">'+I(typeIc[doc.type])+'<strong class="ellipsis">'+E(title(doc))+'</strong></div><small>'+types[doc.type]+' · '+fmt(bodyPlain(doc).length)+' 字 · '+doc.files.length+' 個附件</small></div>'+
 '<div class="between"><strong>目標表格</strong>'+B('reloadTables','RefreshCw','更新表格','sm accent')+'</div>'+S('table',s.offline?{'':'工作區尚無可用表格'}:{'':'請選擇表格',...Object.fromEntries(Object.entries(tables).map(([k,t])=>[k,t.name]))},s.key,'aria-label="目標表格"'+(s.offline?' disabled':''))+
 (s.offline?hint('目前沒有可用表格。建立表格後可按「更新表格」。','warn'):'')+
 (t?.parent?F('主紀錄（必選）',S('master',{'':'請選擇主紀錄',...t.parent},s.master)):'')+
 (m?'<details class="box" id="map" '+(s.expanded?'open':'')+'><summary data-look="s9">對應工作區欄位</summary><div class="stack" data-look="s10">'+F('紀錄標題另存到',S('mapTitle',{'':'只保留在紀錄標題',...texts},s.title))+F('草稿正文存到',S('mapBody',{'':'只保留在紀錄筆記',...texts},s.body),'指定欄位後，正文只存入該欄位。')+
 (doc.items.length?F('結構化項目',S('mapItems',{'':'附在紀錄筆記',...(scene?(fields[doc.type]?{[doc.type]:fields[doc.type]}:{}):itemFields(s.key))},s.items)):'')+
 F('另填欄位',S('extra',{'':'不另填欄位',...other},s.extra))+'<div id="extraWrap"></div></div></details>':t?hint('這個表格沒有自訂欄位，正文和清單將保留在紀錄筆記。'):'')+
 (doc.files.length?F('附件處理',S('sendMode',{link:'保留現有附件路徑',copy:'複製到目標表格的附件資料夾'},s.attachments))+'<div id="sendHint"></div>':'')+F('建立後如何處理原草稿',S('after',after,s.after))+C('follow','建立後設定紀錄提醒',s.remind)+'<div id="sendErr" class="err" role="alert"></div></div>',B('records','History','已建紀錄','sm')+'<div class="grow"></div>'+cancel()+primary('review','預覽紀錄','ArrowRight',!t),465,'Send','drawer')
 const updateHint=()=>html('sendHint',hint(val('sendMode')==='link'?'工作區只連結現有路徑，不複製附件。來源移動後連結可能失效。':'複製檔案、資料夾與貼上的圖片到目標表格，保留原附件。','ok'))
 function showExtra(){let k=val('extra');if(!scene)return nativeExtra(t.spec[k],s.value);html('extraWrap',!k?'':F('輸入值',k==='state'||k==='ok'?S('extraVal',k==='state'?{'':'留空','待處理':'待處理','已完成':'已完成'}:{'':'留空','是':'是','否':'否'},s.value):k==='summary'?'<textarea id="extraVal" rows="4" maxlength="20000">'+E(s.value)+'</textarea>':'<input id="extraVal"  type="'+(k==='cost'?'number" step="any':k==='date'?'date':'text" maxlength="2000')+'" value="'+E(s.value)+'">'))}
 if($('sendMode')){$('sendMode').onchange=updateHint;updateHint()}
 if(m){$('extra').onchange=()=>{s.value='';showExtra()};showExtra()}
 $('table').onchange=()=>{sheetSetup(val('table'),{after:val('after'),attachments:val('sendMode')||'link',remind:checked('follow')});sendEdit();if(!scene)loadParents(sendData.key);$('table').focus()}
}
function prev_readSend(){
 Object.assign(sendData,{master:val('master'),title:val('mapTitle'),body:val('mapBody'),items:val('mapItems'),extra:val('extra'),value:val('extraVal'),attachments:val('sendMode')||'link',after:val('after'),remind:checked('follow'),expanded:$('map')?.open})
}
function reviewSend(){
 readSend();let s=sendData,t=tables[s.key],a=[s.title,s.body,s.items,s.extra].filter(Boolean)
 function bad(str){html('sendErr',str);$('sendErr').scrollIntoView({block:'nearest'})}
 if(!t||s.offline)return bad('請先選擇目標表格。')
 if(s.stale)return bad('目標表格的欄位已變更。請按「更新表格」後重新核對。')
 if(s.attachments==='copy'&&doc.files.some(f=>f.overlap))return bad('附件資料夾包含目標位置，無法複製。請改用保留路徑，或先移除該資料夾。')
 if(t?.parent&&!s.master)return bad('請為明細表格選擇主紀錄。')
 if(a.length!==new Set(a).size)return bad('同一欄位只能對應一次，請檢查標題、正文與另填欄位。')
 let limit=(scene?s.body==='summary':t.spec[s.body]?.type==='longtext')?20000:2000
 if(s.extra&&$('extraVal')&&!$('extraVal').checkValidity())return bad('請檢查另填欄位的值。');if(s.body&&bodyPlain(doc).length>limit)return bad('此欄位最多 '+fmt(limit)+' 字，請改選其他欄位或保留在紀錄筆記。')
 if(doc.files.some(f=>f.lost))return bad('找不到來源附件，請先重新連結或移除。')
 let values=Object.create(null);if(s.title)values[t.fields[s.title]]=title(doc);if(s.body)values[t.fields[s.body]]=bodyPlain(doc);if(s.items)values[t.fields[s.items]]=structured(doc);if(s.extra&&s.value!=='')values[t.fields[s.extra]]=s.value
 let body=[!s.body&&bodyPlain(doc),!s.items&&structured(doc)].filter(Boolean).join('\n\n')
 s.revision=doc.rev;if(!scene)s.version=versionOf(doc);s.source=sourceSignature(doc)
 if(s.carry&&(doc.tags.length>20||doc.tags.some(tag=>tag.length>32)))return bad('工作區最多 20 個標籤，每個標籤限 32 字。');
 if(qa('#moreFields43 input').some(e=>!e.checkValidity()))return bad('請檢查另填欄位的值。');
 for(let [k,v] of s.extra43||[]){if(!k)return bad('請先選擇另填欄位或移除此列。');if(!t.fields[k]||a.includes(k))return bad('另填欄位重複，請檢查。');a.push(k);if(v!=='')values[t.fields[k]]=v}
 s.record={id:uid(),sheet:s.key,tags:s.carry?[...doc.tags]:[],media:copy(doc.files),table:t.name,title:title(doc),body,values,master:t.parent?.[s.master]||'',files:doc.files.map(f=>({name:photoName(f),path:s.attachments==='copy'?t.name+'／附件／'+f.name:f.path})),when:Date.now(),mode:s.attachments}
 dialog('確認建立紀錄','<div class="stack">'+recordView(s.record)+hint((s.after==='ask'?'成功後會詢問是否保留原草稿':'成功後將'+after[s.after])+(s.remind?'，並開啟紀錄提醒設定。':'。')+(scene?'此操作只影響原型資料。':'請核對目標表格與附件後再建立。'),s.after==='delete'?'warn':'ok')+'</div>',cancel('sendBack','返回修改')+primary('commit','建立紀錄','Check'),560,'Table2','',sendEdit)
}
function recordView(r){return '<div class="stack">'+(r.tags?.length?'<div class="row">'+r.tags.map(t=>tag(t)).join('')+'</div>':'')+meta([['表格',E(r.table)],...(r.master?[['主紀錄',E(r.master)]]:[]),['標題',E(r.title)],...Object.entries(r.values).map(([k,v])=>[E(k),'<pre class="diff"><span>'+E(v||'—')+'</span></pre>'])])+(r.body?'<pre class="diff"><span>'+E(r.body)+'</span></pre>':'')+(r.files.length?'<strong>'+r.files.length+' 個附件 · '+(r.mode==='link'?'保留路徑，不複製':'複製至目標表格')+'</strong>'+r.files.map(f=>'<div class="stack tight recpath"><strong>'+E(f.name)+'</strong><small>'+E(f.path)+'</small></div>').join(''):'')+'</div>'}
function commitSend(){
 if(!scene)return nativeSend()
 let s=sendData;if(!s||s.docId!==doc?.id||!s.record)return problem("草稿已切換","原預覽已失效，請重新選擇草稿。")
 if(s.revision!==doc.rev||s.source!==sourceSignature(doc)||s.stale)return problem('草稿已更新','請重新預覽最新內容。這次沒有建立紀錄。',primary('sendBack','返回修改','Reply'))
 if(state.records.find(r=>r.id===s.record.id))return finishSend(false)
 if(s.failed){s.failed=false;return problem('暫時無法寫入紀錄','本次未建立紀錄，原草稿與附件都保留。可重試相同的預覽內容。',primary('commit','重試建立','RefreshCw'))}state.records.unshift(copy(s.record));save()
 if(s.after==='ask')return dialog('已建立紀錄','<div class="stack"><p>已在「'+E(s.record.table)+'」建立原型紀錄。要刪除原草稿嗎？</p>'+hint('刪除草稿後，原檔與已建立的獨立提醒仍保留。')+'</div>',B('postDelete','Trash2','刪除原草稿','danger')+primary('postKeep','保留草稿','Check'),475,'CircleCheck','',()=>finishSend(false))
 finishSend(s.after==='delete')
}
function finishSend(remove){const s=sendData;if(!s)return;sendData=null;closeDialog()
 if(remove&&doc.id===s.docId)deleteDoc(doc)
 toast('原型紀錄已建立，原草稿已'+(remove?'刪除':'保留')+'。','CircleCheck',B('visit43:'+s.record.id,'','開啟紀錄','on sm'),5600)
 if(s.remind)reminder(null,s.record)
}
function recordList(){dialog('工作區紀錄','<div class="stack">'+hint('只顯示本次開啟草稿視窗後建立的紀錄快照。')+(state.records.map(r=>option('record:'+r.id,'Table2',E(r.title),E(r.table)+' · '+dt(r.when))).join('')||empty('Table2','還沒有建立紀錄'))+'</div>',cancel('close','關閉'),540,'Table2')}
function openRecord(id){let r=state.records.find(r=>r.id===id);if(!r)return;dialog('紀錄明細',recordView(r),B('records','History','已建紀錄')+B('recordRem:'+id,'Bell','設定提醒','outline')+primary('close','完成'),580,'Table2')}
