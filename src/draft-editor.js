'use strict';

function tstamp(time){let d=new Date(time),now=new Date();if(d.toDateString()===now.toDateString())return dt(time).slice(-5);if(d.toDateString()===new Date(Date.now()-864e5).toDateString())return '昨天';return (d.getMonth()+1)+'/'+d.getDate()}
function remindOf(d){return state.rem.find(r=>r.doc===d.id&&!r.record)}
function progress(d){let n=d.items.length,k=d.items.filter(r=>r.status==='done').length;return d.type==='timeline'?n+' 個事件':k+' / '+n+' 已完成'}
function structuredSummary(d){if(d.backupOf)return I("History",13)+" "+E(d.originTitle)+" · "+types[d.type];let img=d.files.filter(f=>f.kind==='image').length,files=d.files.length-img
 return [d.type!=='text'?progress(d):'',img?I('Image',13)+' '+img+(files?'':' 張圖片'):'',files?I('Paperclip',13)+' '+files+(img?'':' 個附件'):''].filter(Boolean).join(' · ')||E(docText(d).replace(/[#*_>\x60]/g,'').slice(0,80))||'尚無內容'
}
function rail(){
 html('left','<div class="panelTop"><div class="flex"><h1>草稿筆記</h1><span class="badge" title="上限 50 份">'+docs().length+'</span></div>'+B('new','Plus','','newIcon','新增草稿（Ctrl+N）')+'</div><div class="searchbox">'+I('Search')+T('search',query,'搜尋草稿或標籤','aria-label="搜尋草稿或標籤" autocomplete="off"')+B('clearSearch','X','','tiny','清除搜尋','id="clearSearch"')+'</div><div class="flex" id="filters"></div><nav class="scroll" id="list" aria-label="草稿清單"></nav><div class="sidefoot">'+B('library43','Tags','標籤管理')+B('remList','CalendarClock','提醒排程 <span class="grow"></span><span class="badge">'+state.rem.length+'</span>')+B('settings','SlidersHorizontal','草稿設定')+'</div>')
 list()
}
function scopeOpts(){return {all:'全部草稿',pinned:'已釘選',rem:'有提醒',file:'有附件',image:'有圖片',...types,md:'Markdown',code:'程式碼',board:'自由畫布',backup:'轉換前備份',...Object.fromEntries([...new Set(docs().flatMap(d=>d.tags))].map(t=>['#'+t,'# '+t]))}}
function list(){
 if(!$('list'))return
 let a=docs().filter(d=>({all:true,pinned:d.pin,rem:!!remindOf(d),file:d.files.length>0,image:d.files.some(f=>f.kind==='image'),md:d.md,code:d.code,board:d.files.some(f=>f.board),backup:!!d.backupOf})[filter]||d.type===filter||filter[0]==='#'&&d.tags.includes(filter.slice(1)))
 let words=query.toLowerCase().trim().split(/\s+/)
 if(query.trim())a=a.filter(d=>{const text=[title(d),docText(d),...d.items.map(r=>r.name),...d.files.flatMap(f=>[f.name,photoName(f)]),...d.tags.map(t=>'#'+t)].join(' ').toLowerCase();return words.every(k=>text.includes(k))})
 a.sort((d,e)=>p.sort==='alpha'?title(d).localeCompare(title(e),'zh-Hant'):p.sort==='old'?d.updated-e.updated:p.sort==='created'?e.created-d.created:e.updated-d.updated)
 hide('clearSearch',!query)
 html('filters',B('scope','','<span class="ellipsis">'+E(scopeOpts()[filter]||'篩選')+(query||filter!=='all'?' '+a.length:'')+'</span>'+I('ChevronDown',14),'sm '+(filter==='all'?'':'on'),'篩選草稿')+'<span class="grow"></span>'+B('sort','ArrowDownWideNarrow','','sm oth','排序方式')+B('density','ListFilter','','sm','清單密度'))
 let prev=''
 let lazy=a.length>24&&!query&&filter==='all',total=a.length
 if(lazy)a=a.slice(0,Math.max(16,Math.ceil(($('list').clientHeight||700)/42)+4,listLimit45.get(state)||0,a.indexOf(doc)+1))
 html('list',a.map(d=>{let time=tstamp(d.updated),date=time.includes(':')?'今天':time==='昨天'?'昨天':'較早',group=p.sort==='updated'&&prev!==date?'<div class="group">'+date+'</div>':''
 prev=date
 const onlyImage=!d.title&&!docText(d)&&d.files.some(f=>f.kind==='image')
 return group+'<button class="note '+(doc===d?'active':'')+'" data-note="'+d.id+'" data-a="open:'+d.id+'" title="'+E(title(d))+' · '+dt(d.updated,true)+'" aria-current="'+(doc===d)+'"><span class="symbol tone'+(onlyImage?3:tones[d.type])+'">'+I(onlyImage?'Image':d.md||d.code?'FileCode':typeIc[d.type],18)+'</span><span class="grow"><span class="between"><span class="name ellipsis">'+E(rowTitle(d))+'</span><span class="mini">'+(d.pin?I('Pin',13):'')+(remindOf(d)?I('Bell',13):'')+'<span class="small">'+time+'</span><span data-a="noteMenu:'+d.id+'" title="草稿選單（Shift+F10）" class="notemore">'+I('Ellipsis')+'</span></span></span><span class="summary ellipsis">'+listMeta(d)+'</span>'+(p.density==='detail'?'<span class="minor ellipsis">'+E(d.tags.map(t=>'#'+t).join('  ')||types[d.type])+'</span>':'')+'</span></button>'}).join('')||empty('SearchX',docs().length?'找不到草稿':'尚無草稿',docs().length?'試試其他關鍵字或清除篩選。':'開始記下第一個想法。',B(docs().length?'clearFilter':'new',docs().length?'RotateCcw':'Plus',docs().length?'清除篩選':'新增草稿','on sm')))
 let container=$('list')
 container.onscroll=null
 if(lazy&&total>a.length){
 container.insertAdjacentHTML('beforeend',B('nextRows45','ChevronDown','顯示更多 · '+a.length+' / '+total,'row sm muted moreRows45'))
 container.onscroll=()=>{if(container.scrollTop+container.clientHeight+42>=container.scrollHeight)moreRows45()}
 }
}
function toolbar(){
 let h=B('left','PanelLeft','','','展開或收合草稿清單（Ctrl+B）')+sep
 if(doc)h+=B('type','','<span class="narrow">'+I(typeIc[doc.type])+'</span>'+types[doc.type]+I('ChevronDown',14),'sm','筆記類型')+sep+B('undo','Undo2','','med','復原')+B('redo','Redo2','','wide','重做')+B('find','Search','','thin','搜尋及取代（Ctrl+F）')+'<span class="grow"></span>'+(p.stickers||doc.pin?B('pin','Pin','','med '+(doc.pin?'on':''),doc.pin?'已釘選為桌面便條，檢視或取消釘選':'釘選為桌面便條','aria-pressed="'+!!doc.pin+'"'):'')+(p.rem?B('remind',remindOf(doc)?'BellDot':'Bell','<span class="wide">提醒</span>','slim '+(remindOf(doc)?'on':''),'草稿提醒（Alt+R）'):'')+B('right','Paperclip','<span class="med">附件</span>','', '附件管理（Alt+A）')+B('more','Ellipsis','','','更多操作')+sep+B('send','Send','<span class="slim">送往工作區</span>','primary','送往資料工作區')
 else h+='<span class="grow"></span>'+primary('new','新草稿','Plus')
 html('bar',h);syncButtons()
}
function syncButtons(){
 if(!doc)return
 for(let a of ['undo','redo']){let b=q('#bar [data-a='+a+']');if(b){b.disabled=!historyOf()[a==='undo'?'back':'next'].length;b.title=b.disabled?'目前沒有可'+(a==='undo'?'復原':'重做')+'的操作':a==='undo'?'復原 Ctrl+Z':'重做 Ctrl+Y'}}
}
function updateMetaTime(){if($('when'))$('when').textContent='更新於 '+dt(doc.updated)}
function metaTags(){
 html('meta',doc.tags.map((t,i)=>B('tags','',E(t),'tag tone'+(tagFor(t,'draft',doc)?.color??i%4),'管理標籤')).join('')+B('tags','Plus',doc.tags.length?'':'新增標籤','tag addtag','編輯標籤')+'<span class="date">'+I('Clock3',14)+'<span id="when"></span></span><span class="grow"></span>'+vTools()+B('format','', (doc.rich?'格式化文字':doc.code?'程式碼':doc.md?'Markdown':'純文字')+I('ChevronDown',13),'sm muted','編輯格式與顯示')+(doc.md?B('mdView',isMDPreview?'SquarePen':'Eye',isMDPreview?'編輯':'預覽','sm on','切換 Markdown 編輯與預覽'):''))
 updateMetaTime();mdTools()
}
function renderBodyBlocks(){
 const a=$('body');a.className=(p.mono?'mono ':'')+(p.wrap?'':'nowrap ')+(p.manual?'manual':'');a.style.height=p.manual?p.height+'px':''
 let src=doc.body,str='',start=0,k=0,seen={}
 function block(s,off,last){if(doc.md&&isMDPreview)return '<div class="md">'+md(s)+'</div>';let ph=!src?'輸入筆記，或直接貼上圖片…':last&&!s?'繼續輸入…':'';return '<textarea class="text" data-off="'+off+'" aria-label="草稿正文 '+(++k)+'" rows="1" spellcheck="false" placeholder="'+ph+'" wrap="'+(p.wrap?'soft':'off')+'">\n'+E(s)+'</textarea>'}
 for(let m of src.matchAll(refsFor(doc))){str+=block(src.slice(start,m.index),start,false)+inlinePhoto(att(m[1]),refKey(m[1],seen));start=m.index+m[0].length}
 a.innerHTML=str+block(src.slice(start),start,true);bindPhotos();pictureSummary()
 qa('.text',a).forEach(t=>{t.oninput=()=>inputText(t);for(const e of ['click','keyup','blur','focus','select'])t.addEventListener(e,()=>{cursor=+t.dataset.off+t.selectionStart})})
 autoHeight()
}
function measureTextBlocks(){if(!$('body'))return;let scroll=$('paper').scrollTop,sc=$('body').scrollTop
 qa('.text',$('body')).forEach(t=>{t.style.height='1px';t.style.height=(t.scrollHeight+(!p.wrap&&t.scrollWidth>t.clientWidth?18:1))+'px'})
 $('paper').scrollTop=scroll;$('body').scrollTop=sc}
function lim(x){return p.limit&&x.replace(refsFor(doc),'').length>Math.max(p.limit,doc.body.replace(refsFor(doc),'').length)}
function syncTextBlock(t){let v='',start=t.selectionStart
 for(let n of $('body').children)if(n.matches('.text')){n.dataset.off=v.length;v+=n.value}else if(n.dataset.pic)v+=marker(n.dataset.pic)
 if(lim(v)){bodyView();toast('已達 '+fmt(p.limit)+' 字上限，請縮短文字或調整設定。','CircleAlert');return}
 cursor=+t.dataset.off+start;edit(d=>d.body=v,false,'body');pictureSummary();autoHeight()
}
function focusTextBlock(n,len=0){let areas=qa('#body .text'),b=areas.reverse().find(t=>+t.dataset.off<=n)||areas.at(-1);if(!b)return;let s=n-(+b.dataset.off);b.focus();b.setSelectionRange(s,s+len);cursor=n;let rect=b.getBoundingClientRect(),parent=$('paper'),y=rect.top-parent.getBoundingClientRect().top+parseFloat(getComputedStyle(b).lineHeight)*(b.value.slice(0,s).split('\n').length-1);if(y<0||y>parent.clientHeight-38)parent.scrollTop+=y-parent.clientHeight/3}
function insert(str,pos=cursor){
 pos=clamp(pos,0,doc.body.length);let v=doc.body.slice(0,pos)+str+doc.body.slice(pos);if(lim(v))return toast('文字超過設定上限，未插入。','CircleAlert')
 isMDPreview=false;edit(d=>{shiftStyles(d,str,pos);d.body=v});if(overlay==='r'){overlay='';layout()}locate(pos+str.length)
}
function renderTaskList(){
 let area=$('tasks');if(!area)return;area.hidden=doc.type==='text'
 if(area.hidden)return
 const d=doc,done=d.items.filter(r=>r.status==='done').length
 area.innerHTML='<div class="between"><h3>'+types[d.type]+'</h3><span id="taskInfo" class="inline">'+(d.type==='timeline'?'<small>輸出時依日期排序</small>':'<span class="progress"><i ></i></span>')+'<small>'+progress(d)+'</small></span><span class="grow"></span>'+B('addItem','Plus','新增項目','sm accent','新增項目，最多 30 項',d.items.length>=30?'disabled':'')+'</div>'+d.items.map((r,i)=>'<div class="task '+(r.status==='done'&&d.type==='checklist'?'done':'')+'" data-item="'+i+'"><span class="dragitem" draggable="true" title="拖曳排序">'+I('GripVertical',14)+'</span>'+(d.type==='checklist'?'<input aria-label="完成項目 '+(i+1)+'" type="checkbox" '+(r.status==='done'?'checked':'')+'>':d.type==='workflow'?S('step'+i,states,r.status,'aria-label="狀態" class="tone'+({active:2,pending:3,done:1})[r.status]+'"'):'<input aria-label="事件日期" type="date" value="'+E(r.date)+'">')+taskField43('item'+i,r.name,'項目名稱','class="itemtext" aria-label="項目 '+(i+1)+'" maxlength="180"')+B('itemmenu:'+i,'Ellipsis','','btn sm','項目操作')+'</div>').join('')+(d.items.length?'':empty(typeIc[d.type],'還沒有項目','每份草稿可加入 30 個項目。',B('addItem','Plus','新增第一項','on')))
 const meter=q('.progress i',area);if(meter)meter.style.width=(done/Math.max(1,d.items.length)*100)+'%'
}
function reorder(from,to){if(from===to||to<0||to>=doc.items.length)return;edit(d=>d.items.splice(to,0,d.items.splice(from,1)[0]),false);tasks();$('item'+to)?.focus()}
function addItem(at=doc.items.length){if(doc.items.length>=30)return toast('清單最多 30 個項目','CircleAlert');edit(d=>d.items.splice(at,0,rowItem()),false);tasks();$('item'+at).focus()}
function paper(){
 if(!doc)return html('paper',empty('NotebookPen','寫下第一份草稿','文字、圖片和待辦都可以放在一起。',primary('new','新增草稿','Plus')))
 html('paper','<div id="sheet">'+(doc.backupOf?backupStrip(doc):'')+T('title',doc.title,'標題（選填）','maxlength="200" aria-label="草稿標題"')+'<div class="row" id="meta"></div><div id="mdTools" hidden></div><div id="body"></div><div id="pictureSummary" hidden></div><div id="tasks"></div><div id="tail" data-look="s0" data-a="tail"></div></div>')
 $('title').oninput=()=>edit(d=>d.title=val('title'),false,'title')
 metaTags();bodyView();tasks()
}
function render(keep=false){if(surface==='ws'&&$('veil').hidden)wsFiles=null;
 let top=keep?$('paper').scrollTop:0,side=$('list')?.scrollTop||0,atch=keep?$('attachments')?.scrollTop:0
 let root=document.documentElement;root.dataset.theme=p.theme;root.dataset.density=p.density;root.style.setProperty('--fs',p.font+'px');root.style.setProperty('--im',p.im+'px')
 topbar();rail();toolbar();paper();rightPane();status();layout();$('paper').scrollTop=top;$('list').scrollTop=side;if($('attachments'))$('attachments').scrollTop=atch||0
 updateNotice()
}
function updateNotice(){
 const failed=forceError||!scene&&saveStatus==='error'
 hide('notice',!conflict&&!failed);if(conflict)html('notice','<div class="row">'+I('TriangleAlert')+'桌面便條也有修改。原文已保留，請選擇要採用的版本。'+B('conflict','GitCompare','比較版本','sm outline')+'</div>')
 else if(failed)html('notice','<div class="row">'+I('TriangleAlert')+'無法儲存，編輯內容仍在畫面中。'+B('save','RefreshCw','重試','outline sm')+B('export','Download','匯出備份','sm')+'</div>')
}
function prev_switchDraft(id,clean=false){
 if(conflict&&id!==doc.id)return showConflict();if(doc?.id!==id)sendData=null
 batchSet=null;let prev=doc;state.id=id;live();if(prev!==doc){cursor=doc?.body.length||0;folded=new Set();mode='';attFilter='all';hide('find');isMDPreview=false;typing=''}
 if(!scene&&doc)loadThumbs(doc);if(clean){query='';filter='all'}
 overlay='';render();save();q('.note.active')?.scrollIntoView({block:'nearest'})
}
function room(){if(docs().length<50)return true;dialog('已達草稿上限','最多可保留 50 份草稿。請先備份並刪除不需要的草稿，或送往工作區。',cancel('close','返回清單')+primary('export','匯出目前草稿'),435,'CircleAlert');return false}
function prev_addDoc(d=blank({md:p.md})){if(conflict)return showConflict();if(!room())return;state.docs.unshift(d);switchDraft(d.id,true);q('.text')?.focus()}
function cloneNote(d,label='副本'){return {...copy(d),backupOf:'',originTitle:'',title:(title(d).slice(0,181)+' · '+label),id:uid(),updated:Date.now(),created:Date.now(),pin:false,rev:1}}
function deleteDoc(d){state.docs=docs().filter(o=>o!==d);undoMap.delete(d.id);if(d===doc){conflict=null;switchDraft(docs()[0]?.id)}else{render(true);save()}}
function askDelete(d){ask('刪除草稿？','<p>將刪除「'+E(title(d))+'」。此操作無法復原。</p>'+hint('已建立的獨立提醒與來源檔案會保留。'+(d.pin?'桌面便條會一併取消釘選。':''),'warn'),'刪除草稿',()=>{if(!scene)return deleteNative(d);deleteDoc(d);toast('已刪除草稿')},true)}
function typePick(next){if(next===doc.type)return
 if(!doc.items.length){edit(d=>d.type=next);if(next!=='text')addItem();return}
 const toText=next==='text',sample=structured(doc),src=doc.items
 let dest=src.map(r=>rowItem(r.name,next==='timeline'?'pending':r.status,next==='timeline'?r.date:''))
 dialog('轉換筆記類型 · DN03','<div class="stack"><div class="flex">'+tag(types[doc.type])+I('ArrowRight')+tag(types[next],2)+'</div>'+hint((toText?'項目將轉成文字並附在正文後。':'保留項目名稱。'+(next==='timeline'?'完成狀態不會轉成日期。':doc.type==='timeline'?'日期只會保留在備份。':'完成狀態會保留。'))+' 原正文和附件都會保留。','warn')+'<strong>轉換預覽 · '+src.length+' 項</strong><pre class="diff">'+E(toText?sample:structured({type:next,items:dest}))+'</pre>'+C('backup','先保留原草稿的副本',true)+'</div>',cancel()+primary('convert','確認轉換','ArrowRightLeft'),500,'ListChecks')
 confirmFn=async()=>{if(toText&&lim(doc.body+'\n\n'+sample))return toast('轉換後超過字數上限。','CircleAlert');if(checked('backup')){if(!room())return;if(scene)addBackup(doc);else if(!await makeCopy(doc,'轉換前',false))return}closeDialog();edit(d=>{d.type=next;if(toText)d.body+=(d.body?'\n\n':'')+sample;d.items=toText?[]:dest});toast('已轉換為'+types[next],'CircleCheck',B('undo','Undo2','復原','sm on'))}
}
function structured(d){return (d.type==='timeline'?[...d.items].sort((x,y)=>(x.date||'9999').localeCompare(y.date||'9999')):d.items).filter(x=>x.name.trim()).map((x,i)=>(d.type==='checklist'?x.status==='done'?'[x] ':'[ ] ':d.type==='timeline'?(x.date||'未設定日期')+' · ': (i+1)+'. ['+states[x.status]+'] ')+x.name.trim()).join('\n')}
function findOpen(){if(!doc)return;overlay='';layout();if(isMDPreview){isMDPreview=false;metaTags();bodyView()}hide('find',false)
 html('find','<div class="flex">'+T('needle','','搜尋正文','aria-label="搜尋正文"')+'<small id="matches" class="ellipsis"></small>'+B('prevHit','ChevronUp','','sm','上一處')+B('nextHit','ChevronDown','','sm','下一處')+B('replaceBar','Replace','','sm','取代文字')+X('closeFind')+'</div><div class="flex" id="replaceBox" hidden data-look="s1">'+T('repl','','取代為','aria-label="取代文字"')+B('replace','','取代','sm')+B('replaceAll','','全部取代','sm')+'</div>');$('needle').oninput=()=>scan();$('needle').focus()}
let hits=[],hit=-1
function scan(dir=0,replace=0){
 let s=val('needle'),l=s.length;if(!l)return html('matches','')
 if(!dir&&!replace){hits=[];hit=-1;for(let t of (doc.rich||visualGrid()?[{value:doc.body.replace(refsFor(doc),x=>' '.repeat(x.length)),dataset:{off:0}}]:qa('#body .text'))){let i=0;while((i=t.value.indexOf(s,i))!==-1){hits.push(i+Number(t.dataset.off));i+=l}}}
 else if(replace){let n=replace===2?hits:[hits[Math.max(hit,0)]];let str=doc.body;for(let i of [...n].reverse())if(str.slice(i,i+l)===s)str=str.slice(0,i)+val('repl')+str.slice(i+l);if(lim(str))return toast('取代後超過字數上限。','CircleAlert');if(str!==doc.body)edit(d=>d.body=str);return scan()}
 else if(hits.length){hit=hit<0?(dir===1?0:hits.length-1):(hit+dir+hits.length)%hits.length;locate(hits[hit],l)}
 html('matches',hits.length?(hit<0?hits.length+' 處':(hit+1)+' / '+hits.length):'找不到')
}
