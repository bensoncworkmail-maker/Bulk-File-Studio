'use strict';
const extSafe=f=>E(ext(f).toUpperCase().slice(0,7))
function photoName(f){
 if(!f)return ''
 const n=f.name,m=n.match(/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}[-_](\d+)\.(png|jpg|jpeg|webp)$/i)
 if(m)return '貼上的圖片 '+Number(m[1])+'.'+m[2]
 return n.length<25?n:n.slice(0,12)+'…'+n.slice(-10)
}
function refKey(id,seen){return id+'_'+(seen[id]=(seen[id]||0)+1)}
function shiftStyles(d,str,pos){
 for(let m of str.matchAll(refsFor(d))){
 let id=m[1],rank=d.body.slice(0,pos).split(marker(id)).length,n=d.body.split(marker(id)).length
 for(let r=n;r>rank;r--){let last=id+'_'+(r-1),next=id+'_'+r;if(d.views[last])d.views[next]=d.views[last];else delete d.views[next];if(folded.has(last))folded.add(next);else folded.delete(next)}
 delete d.views[id+'_'+rank];folded.delete(id+'_'+rank)
 }
}
function togglePhoto(rid){
 let key=rid.includes('_')?rid:rid+'_1'
 let prev=q('[data-rid="'+key+'"]')?.getBoundingClientRect().top
 if(folded.has(key))folded.delete(key);else folded.add(key)
 bodyView();let updated=q('[data-rid="'+key+'"]')
 if(updated&&prev!=null){$('paper').scrollTop+=updated.getBoundingClientRect().top-prev;q('button',updated)?.focus({preventScroll:true})}
}
function viewStyle(key){return {w:0,align:'center',...doc.views?.[key]}}
function showWidth(w){return w===-1?'原始大小':w?w+'%':'自動'}
function inlinePhoto(f,rid){
 if(!f)return hint('找不到圖片引用。','warn')
 let key=f.id,view=viewStyle(rid),name=E(photoName(f)),isFolded=folded.has(rid)
 let root='<figure data-pic="'+key+'" data-rid="'+rid+'" data-file="'+key+'" class="inlinepic '+(isFolded?'fold':'')+'">'
 if(isFolded)return root+B('fold:'+rid,'Image','<span class="ellipsis">'+name+'</span>'+I('ChevronDown',14),'ref','展開圖片')+'</figure>'
 let actions=B('ocr:'+key,'ScanText','','sm','文字辨識 OCR')+B('preview:'+key,'Maximize2','','sm','放大檢視')+B('am:'+key,'Ellipsis','','sm','圖片操作')
 return root+'<div class="picstage"><div class="picbox"><button class="imagefull" data-a="preview:'+key+'" title="點按放大圖片"><img alt="'+name+'" draggable="false" src="'+getSrc(f)+'"></button><div class="pictools">'+actions+'</div><button class="resizeGrip" type="button" role="slider" aria-valuemin="15" aria-valuemax="100" aria-label="調整圖片寬度" title="拖曳或按方向鍵等比縮放，按兩下還原">'+I('MoveDiagonal2',15)+'</button><output class="rValue"></output></div></div><figcaption>'+I('Image',14)+'<span class="ellipsis" title="'+E(f.name)+'">'+name+'</span>'+sep+B('imageOpts:'+rid,'Scaling','<span class="wLabel">'+showWidth(view.w)+'</span>'+I('ChevronDown',12),'tiny sizebtn','圖片大小與對齊')+B('fold:'+rid,'ChevronUp','','tiny muted','收合圖片')+'</figcaption></figure>'
}
function paintPhoto(el,st){
 let box=q('.picbox',el),h=q('.resizeGrip',el)
 if(!box)return
 el.dataset.align=st.align;el.dataset.sz=st.w===0?'auto':st.w===-1?'natural':'set'
 box.style.width=st.w>0?st.w+'%':st.w===-1?'max-content':'100%'
 q('.wLabel',el).textContent=showWidth(st.w);q('.rValue',el).textContent=showWidth(st.w)
 h.ariaValueNow=st.w>0?st.w:Math.round(100*box.clientWidth/Math.max(1,box.parentElement.clientWidth))||100;h.ariaValueText=showWidth(st.w)
}
function setView(rid,patch){
 let view={...viewStyle(rid),...patch},el=q('[data-rid="'+rid+'"]')
 if(!el)return
 const prev=viewStyle(rid)
 if(prev.w!==view.w||prev.align!==view.align)edit(d=>{d.views[rid]=view},false)
 paintPhoto(el,view)
}
function bindPhotos(){
 for(const el of qa('.inlinepic:not(.fold)')){
 const rid=el.dataset.rid,h=q('.resizeGrip',el),box=q('.picbox',el)
 const reset=()=>setView(rid,{w:0,align:'center'})
 const img=q('img',box)
 const measure=()=>{if(!el.isConnected||!img.naturalWidth)return
 box.style.setProperty('--aspect',img.naturalWidth/img.naturalHeight)
 if(viewStyle(rid).w<=0)h.ariaValueNow=Math.max(1,Math.round(box.clientWidth*100/Math.max(1,box.parentElement.clientWidth)))}
 img.addEventListener('load',measure,{once:true})
 paintPhoto(el,viewStyle(rid));if(img.complete)measure()
 let drag=null
 h.onpointerdown=e=>{if(e.button!==0)return;e.stopPropagation();h.focus({preventScroll:true});h.setPointerCapture(e.pointerId)
 let st=viewStyle(rid),start=box.getBoundingClientRect(),full=box.parentElement.getBoundingClientRect()
 drag={id:e.pointerId,x:e.clientX,y:e.clientY,sw:start.width,sh:start.height,fw:full.width,st,value:st.w}
 el.classList.add('adjusting')}
 h.onpointermove=e=>{if(!drag||drag.id!==e.pointerId)return
 let {sw,fw,x,y,st,sh}=drag,mv=e.clientX-x,dy=e.clientY-y
 if(Math.abs(mv)+Math.abs(dy)<2)return
 let dx=Math.abs(dy)>Math.abs(mv)?dy*sw/Math.max(1,sh):mv*(st.align==='center'?2:st.align==='right'?-1:1)
 drag.value=clamp(Math.round((sw+dx)/fw*100),15,100);paintPhoto(el,{...st,w:drag.value})}
 function end(cancel){if(!drag)return;let o=drag;drag=null;el.classList.remove('adjusting')
 if(cancel||!el.isConnected)paintPhoto(el,o.st);else setView(rid,{w:o.value})}
 h.onpointerup=()=>end(false);h.onlostpointercapture=h.onpointercancel=()=>end(true)
 h.ondblclick=e=>{e.preventDefault();reset()}
 h.onkeydown=e=>{
 let delta=['ArrowUp','ArrowRight'].includes(e.key)?1:['ArrowDown','ArrowLeft'].includes(e.key)?-1:0
 if(!delta&&!['Home','End','Enter','Escape'].includes(e.key))return
 e.preventDefault();e.stopPropagation()
 if(e.key==='Escape'){if(drag)end(true);else q('.imagefull',el).focus();return}
 if(e.key==='Enter')return reset()
 let cw=viewStyle(rid).w>0?viewStyle(rid).w:Math.round(100*box.getBoundingClientRect().width/box.parentElement.getBoundingClientRect().width)||100
 setView(rid,{w:e.key==='Home'?15:e.key==='End'?100:clamp(cw+delta*(e.shiftKey?10:1),15,100)})
 }
 }
}
function imageOptions(anchor,rid){
 const st=viewStyle(rid),f=att(rid.split('_')[0]);if(!f)return
 menu(anchor,'正文顯示 · '+showWidth(st.w),[
 ...[0,25,50,75,100,-1].map(w=>['setWidth:'+rid+':'+w,st.w===w?'Check':'',w===0?'自動適應':showWidth(w),w===-1?'受欄寬限制':'',st.w===w?'accent':'']),
 ['customWidth:'+rid,'Scaling','自訂寬度…'],'-',
 ...['left','center','right'].map((dir,i)=>['setAlign:'+rid+':'+dir,st.align===dir?'Check':['AlignLeft','AlignCenter','AlignRight'][i],['靠左','置中','靠右'][i],'',st.align===dir?'accent':'']),
 '-',['resetImage:'+rid,'RotateCcw','還原大小與對齊'],['am:'+f.id,'Image','其他圖片操作','›']])
}
function customWidth(rid){
 let n=viewStyle(rid).w;if(n<=0)n=100
 dialog('圖片顯示寬度','<div class="stack">'+F('佔正文寬度（%）','<input id="customValue" type="number" min="15" max="100" step="1" value="'+n+'">','可輸入 15 至 100 的整數。')+'<input id="widthRange" type="range" aria-label="寬度" min="15" max="100" value="'+n+'">'+hint('等比例調整這一處引用。原圖、其他引用、文字辨識及匯出大小皆維持不變。')+'</div>',cancel()+primary('applyWidth:'+rid,'套用','Check'),410,'Scaling')
 $('widthRange').oninput=()=>$('customValue').value=val('widthRange')
 $('customValue').oninput=()=>$('widthRange').value=val('customValue')
 $('customValue').select()
}
function pictureSummary(){
 const el=$('pictureSummary');if(!el||!doc)return
 let files=imgs(),show=files.length&&doc.body.trim()===''&&!doc.items.length
 el.hidden=!show;if(!show){el.replaceChildren();return}
 el.innerHTML='<div class="between"><strong>'+I('Images',16)+' 只附加圖片</strong><small>'+files.length+' 張 · 尚未插入正文</small></div><div class="pictureTiles">'+files.map(f=>'<div data-file="'+f.id+'"><button class="thumb" data-a="preview:'+f.id+'" title="預覽圖片"><img src="'+getSrc(f)+'" alt="'+E(photoName(f))+'"></button><div class="ellipsis">'+E(photoName(f))+'</div><div class="row">'+B('insert:'+f.id,'ImagePlus','插入正文','sm on')+B('ocr:'+f.id,'ScanText','','sm','文字辨識')+B('am:'+f.id,'Ellipsis','','sm','圖片操作')+'</div></div>').join('')+'</div>'
}
function mdTools(){
 if(!$('mdTools'))return
 hide('mdTools',!doc.md||isMDPreview)
 html('mdTools',[['h','Heading2','標題'],['bold','Bold','粗體'],['i','Italic','斜體'],['list','List','清單'],['quote','TextQuote','引用'],['code','Code','行內程式碼']].map(([id,ic,t])=>B('mdFormat:'+id,ic,'','sm',t)).join('')+'<span class="grow"></span>'+B('mdHelp','CircleHelp','語法','sm muted'))
}
function mdAction(mode){
 let t=qa('#body .text').reverse().find(el=>+el.dataset.off<=cursor)||q('#body .text');if(!t)return
 let a=t.selectionStart,b=t.selectionEnd,off=+t.dataset.off
 const tokens={h:'## ',bold:'**',i:'*',list:'- ',quote:'> ',code:String.fromCharCode(96)}
 const names={h:'小標題',bold:'粗體文字',i:'斜體文字',list:'清單項目',quote:'引用文字',code:'code'}
 let open=tokens[mode],wrap=['bold','i','code'].includes(mode),s=t.value
 if(!wrap){a=s.lastIndexOf('\n',Math.max(0,a-1))+1;if(a>b)a=0;let next=s.indexOf('\n',b);b=next<0?s.length:next}
 let picked=s.slice(a,b)||names[mode],strip=wrap&&a>=open.length&&s.slice(a-open.length,a)===open&&s.slice(b,b+open.length)===open
 let repl=wrap?strip?picked:open+picked+open:picked.split('\n').map(x=>x.startsWith(open)?x.slice(open.length):open+x).join('\n')
 let out=doc.body.slice(0,off+a-(strip?open.length:0))+repl+doc.body.slice(off+b+(strip?open.length:0))
 if(lim(out))return toast('格式符號超過字數上限。','Info')
 edit(d=>d.body=out);locate(off+a+(strip?-open.length:wrap?open.length:0),wrap?picked.length:repl.length)
}
function mdHelp(){
 dialog('Markdown 快速參考','<div class="stack"><p>使用少量符號安排筆記層次。選取文字後按工具列按鈕，再按「預覽」檢查排版。切回純文字仍會保留原始符號。</p>'+meta([['標題','## 海岸行程'],['粗體','**集合地點**'],['斜體','*行前提醒*'],['清單','- 攜帶相機'],['引用','&gt; 記住潮汐時間'],['程式碼','&#96;npm test&#96;']])+hint('預覽支援以上常用語法。圖片用附件引用呈現。下載完整草稿 ZIP 可同時保留 Markdown 和圖片。')+'</div>',primary('close','知道了'),490,'FileCode')
}
function backupMeta(d){
 const name='轉換前 · '+types[d.type]+' · '+dt(Date.now()).slice(-5)
 let titleText=name,n=1
 while(docs().some(o=>o.title===titleText))titleText=name+' ('+(++n)+')'
 return {originTitle:title(d),backupOf:d.backupOf||d.id,title:titleText}
}
function addBackup(d){
 const b={...cloneNote(d),...backupMeta(d)}
 state.docs.push(b);return b
}
function backupStrip(d){return '<div class="backupStrip">'+I('History')+'<span class="ellipsis grow">轉換前備份 · '+E(d.originTitle)+'</span>'+B('recover:'+d.id,'CopyPlus','還原成新稿','sm on')+'</div>'}
function backups(){
 const b=docs().filter(o=>o.backupOf).sort((a,b)=>b.created-a.created)
 dialog('轉換前備份','<div class="stack">'+hint('備份保留原清單、正文、圖片顯示方式及附件。還原會建立新草稿，保留目前版本。')+(b.length?b.map(o=>'<div class="box stack tight"><div class="row">'+tag(types[o.type])+ '<strong class="ellipsis grow">'+E(o.originTitle)+'</strong></div><small>'+E(o.title)+'　·　'+dt(o.created,true)+'</small><div class="row">'+B('open:'+o.id,'Eye','查看','sm')+B('recover:'+o.id,'CopyPlus','還原成新稿','sm on')+'</div></div>').join(''):empty('History','目前沒有轉換前備份','轉換清單類型時，可勾選保留副本。'))+'</div>',cancel('close','關閉'),500,'History')
}
function more(a){
 menu(a,title(doc),[['clone','CopyPlus','複製草稿'],['tags','Tags','管理標籤'],['save','Save','立即儲存','Ctrl+S'],['export','FileDown','另存與匯出','Ctrl+Shift+S'],'-',['moreSub:editor','SquarePen','編輯與顯示','›'],['moreSub:manage','CalendarClock','便條、提醒與附件','›'],['moreSub:data','Archive','備份與紀錄','›'],['settings','SlidersHorizontal','草稿設定'],'-',['delete','Trash2','刪除草稿','','danger']])
}
function moreSub(a,kind){
 const sets={editor:[['new','Plus','新草稿','Ctrl+N'],['find','Search','搜尋及取代','Ctrl+F'],['undo','Undo2','復原','Ctrl+Z','',!historyOf().back.length],['redo','Redo2','重做','Ctrl+Y','',!historyOf().next.length],['format','Type','編輯格式與顯示','›'],['focus',focus?'Minimize':'Maximize',focus?'離開專注模式':'專注模式','F9']],manage:[(p.stickers||doc.pin)&&['pin','Pin',doc.pin?'桌面便條管理':'釘選為桌面便條'],p.rem&&['remind','Bell','草稿提醒','Alt+R'],['remList','CalendarClock','提醒排程'],['addFile','Paperclip','加入附件'],['pickScan','ScanText','文字辨識']],data:[['backups','History','轉換前備份'],['records','Table2','已建工作區紀錄'],['diagnostics','FileCheck2','草稿資料檢查']]}
 menu(a,'',[['more','ArrowLeft','返回更多操作'],'-',...sets[kind]])
}
const bodyPlain=d=>d.body.replace(refsFor(d),'')
const snapshotText=d=>[bodyPlain(d),structured(d)].filter(Boolean).join('\n\n')
const snapshotCut=s=>window.draftContent.cut(s,4000)
const sourceSignature=d=>JSON.stringify([d.id,d.updated,d.title,d.body,d.type,d.items,d.files.map(f=>[f.id,f.name,f.path,f.lost,f.mode])])
function remNow(){
 if(scene?.id==='DN25'){let d=new Date();d.setHours(21,39,0,0);return +d}
 return Date.now()
}
function nextAt(k){
 let t=new Date(remNow())
 if(k<2)t=new Date(+t+(k===0?15:60)*60000)
 else{if(k===3)t.setDate(t.getDate()+1);if(k===4)t.setDate(t.getDate()+8-(t.getDay()||7));t.setHours(k===2?20:9,0,0,0)}
 return t
}
function timeChoices(){
 return ['15 分鐘後','1 小時後','今晚 20:00','明早 09:00','下週一 09:00'].map((t,i)=>{let passed=+nextAt(i)<=remNow();return B('time:'+i,'',t+(passed?' · 已過':''),'sm',passed?'時間已過，請選擇未來時間':dt(+nextAt(i),true),passed?'disabled':'')}).join('')+(scene?.id==='DN25'?'<small>情境時間固定在今天 21:39</small>':'')
}
function validTime(){
 if(!$('at'))return
 let error=!val('remTitle').trim()?'請填入提醒標題。':!(+new Date(val('at'))>remNow())?'請選擇未來的時間。':''
 html('remError',error);q('#df [data-a=saveRem]').disabled=!!error
 qa('#dc [data-a^="time:"]').forEach((b,i)=>{b.classList.toggle('on',val('at')===dateInput(nextAt(i)));if(+nextAt(i)<=remNow())b.disabled=true})
}
function quickTime(k){$('at').value=dateInput(nextAt(k));validTime()}
function reanchor(d,v){
 const refs=[...d.body.matchAll(refsFor(d))]
 let removed=0,last=0,out=''
 const offsets=refs.map(m=>{const at=m.index-removed;removed+=m[0].length;return at})
 const next=window.draftContent.positions(bodyPlain(d),v,offsets)
 for(const [i,ref] of refs.entries()){out+=v.slice(last,next[i])+ref[0];last=next[i]}
 return out+v.slice(last)
}
function remoteBody(v){return reanchor(doc,v)}
function anchorPreview(){
 if(!doc||!$('anchorPreview'))return
 let next=remoteBody(val('stBody')),has=doc.body.match(refsFor(doc)),h=''
 if(has?.length){
 const marks=s=>{let a='',i=0;for(let m of s.matchAll(refsFor(doc))){a+=E(s.slice(i,m.index))+'<span class="inlineMarker">'+I('Image',13)+E(photoName(att(m[1])))+'</span>';i=m.index+m[0].length}return a+E(s.slice(i))}
 h='<div class="stack tight"><strong>同步位置預覽</strong><div class="pair"><div><small>目前草稿</small><div class="diff">'+marks(doc.body)+'</div></div><div><small>同步後</small><div class="diff">'+marks(next)+'</div></div></div></div>'
 }
 html('anchorPreview',h)
}
function diagnostics(){
 if(!pics.light&&!scene)return prepareSamples().then(diagnostics).catch(nativeFailure)
 dialog(scene?'原型資料檢查':'草稿資料檢查','<div class="stack">'+hint('使用獨立樣本與記憶體資料庫，檢查後立即關閉，不更動使用者資料。')+'<div id="diagRows" aria-live="polite"></div><div class="box stack tight"><strong>檢查範圍</strong><small>這裡只測試樣本資料。檔案複製、跨視窗同步、工作區與系統提醒須另行驗收。</small></div></div>',cancel('close','關閉')+primary('diagnostics','重新檢查','RefreshCw'),590,'FileCheck2')
 const host=$('diagRows')
 const test=blank({body:'甲'+marker('foo')+'乙',files:[newImage('light','foo')],views:{foo_1:{w:50,align:'right'}}})
 let status=[]
 const show=(key,ok,label='')=>{status.push('<div class="diagrow">'+I(ok?'CheckCheck':ok===false?'CircleAlert':'Clock3')+'<span class="grow">'+E(key)+'</span>'+tag(label||(ok?'符合':'未符合'),ok?1:ok===false?4:3)+'</div>');host.innerHTML=status.join('')}
 show('便條前置文字與圖片位置',reanchor(test,'新甲乙')==='新甲'+marker('foo')+'乙')
 show('無標題圖片的紀錄名稱',title({...test,body:''})==='圖片草稿 · '+dt(test.updated).slice(-5))
 show('提醒邊界與起首空白',snapshotCut(' '+'甲'.repeat(3999)+'乙')===' '+'甲'.repeat(3999))
 show('不截斷表情符號',snapshotCut('甲'.repeat(3999)+'🥭').length===3999)
 show('辨認失效的預覽',sourceSignature(test)!==sourceSignature({...test,body:'新版本'}))
 show('同圖多次引用',new Set(Array.from((test.body+marker('foo')).matchAll(refsFor(test)),(m,i)=>refKey(m[1],{foo:i}))).size===2)
 show('SQLite 暫存與讀回',null,'檢查中')
 const finish=ok=>{status.pop();show('SQLite 暫存與讀回',ok)}
 api.probe().then(finish,()=>finish(false))
}
