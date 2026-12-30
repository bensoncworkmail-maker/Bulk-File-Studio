'use strict';

Object.assign(themes,{contrast:'高對比'})
const fontList={ui:'系統黑體',serif:'宋體',sans:'無襯線體',mono:'等寬字體'},fontCSS={ui:'"Segoe UI","Microsoft JhengHei","PingFang TC","Noto Sans CJK TC",sans-serif',serif:'"Georgia","PMingLiU","Songti TC","Noto Serif CJK TC",serif',sans:'Arial,"Noto Sans TC",sans-serif',mono:'"Cascadia Mono",Consolas,monospace'}
const pref42={splitOCR:54,face:'ui',size:16,weight:400,heightText:1.75,spaceText:0,para:12,contentW:1080,alignText:'left',codeFace:'Consolas',codeSize:14,spell:false,showLine:true,foldCode:true,tabSize:2,showSpace:false,fitThumb:'cover',thumbCols:'auto',snap:true,readClose:true,selectionBar:true}
Object.assign(defaults,pref42)
const samples42={sql:"select region, count(*) as total, sum(visitors) as visits from coast_stops where active = 1 and region in ('鼻頭角', '南雅') group by region order by visits desc;",plsql:"DECLARE\n  v_name VARCHAR2(40) := '東北角';\nBEGIN\n  select /*+ FIRST_ROWS(1) */ name into v_name from coast_stops where id = 12;\n  DBMS_OUTPUT.PUT_LINE('目的地：' || v_name);\nEND;\n/",js:"const routes = [{stop:'鼻頭角',minutes:40},{stop:'南雅',minutes:20}];\nfunction duration(stops){return stops.reduce((sum,item)=>sum+item.minutes,0)}\nconst total=duration(routes);",ts:"type Stop={id:number;name:string};const stations:Stop[]=[{id:1,name:'瑞芳'}];function label(s:Stop):string{return s.name}",html:'<section class="trip"><header><h1>週末散策</h1></header><ul><li>鼻頭角</li><li>南雅</li></ul></section>',css:'.coast{display:grid;grid-template-columns:repeat(2,1fr);gap:16px;color:#165c73}.coast img{width:100%;height:auto}',json:'{"trip":"海岸線","stops":["瑞芳","鼻頭角","南雅"],"time":{"depart":"08:40","return":"17:15"}}',py:"def collect(stops):\n    for name, visit in stops.items():\n        if visit:\n            print(name)\n\ncollect({'瑞芳': True, '南雅': False})",dart:"class Stop {\n  final String name;\n  const Stop(this.name);\n}\n\nvoid main() {\n  const coast = Stop('南雅');\n  print(coast.name);\n}"}
const newCodeFile=(lang='plsql')=>({...sample('code'),name:'查詢景點.'+lang,text:samples42[lang],size:new Blob([samples42[lang]]).size,path:'D:\\旅行企劃\\查詢景點.'+lang})
let masterArt;function prev_seed(){
 let model=baseScenarios()
 if(scene&&originalIDs.has(scene.id))return model
 let [d,b,c,t,z,m]=model.docs
 d.body='週末從瑞芳出發，沿著鼻頭角步道看燈塔，再搭海岸列車往南。'+marker('cape')+marker('rail')+'下午在南雅奇岩等夕陽，日落前半小時到觀景台。'
 d.views={cape_1:{w:48,group:'coast',even:2},rail_1:{w:48,group:'coast',even:2}}
 d.files.splice(2,0,newImage('time','times'));d.tags=['旅行','攝影']
 let tm=d.updated
 let cf={...(masterArt??=makeBoardFile(boardDemo(),'海岸拍攝路線.png')),board:boardDemo(),id:uid()}
 let art=blank({title:'海岸拍攝路線',tags:['自由畫布','旅行'],updated:tm-21*60000,body:'日出時先去燈塔。沿海的那段路適合留給午後的光線。'+marker(cf.id),files:[cf,newImage('light'),newImage('rail')]})
 let coding=blank({title:'沿線景點查詢.sql',updated:tm-40*60000,code:true,lang:'sql',body:"-- 整理各站的到訪次數\nSELECT region, name, visitors\nFROM coast_stops\nWHERE active = 1\nORDER BY visitors DESC;\n\n"+samples42.sql,files:[newCodeFile(),sample('code')],tags:['開發']})
 m.updated=tm-60*60000
 if(scene){model.docs.push(art,coding)}else{model.docs.splice(1,0,art,coding)}
 return model
}
function rowTitle(d){return d.backupOf?d.originTitle||title(d):title(d)}
function listMeta(d){
 if(d.backupOf)return I('History',13)+' 轉換前備份 · '+types[d.type]+(d.title.match(/ \(\d+\)$/)?.[0]||'')
 if(d.type!=='text')return structuredSummary(d)
 let n=d.files.filter(f=>f.board).length
 if(n)return I('PanelsTopLeft',14)+' '+n+' 幅畫布 · '+d.files.length+' 個附件'
 if(d.code)return I('FileCode',14)+' '+E(langs[autoLang(d)]||'程式碼')+' · '+docText(d).split('\n').length+' 行'
 let parts=docText(d).split(/\r?\n/).map(s=>s.trim().replace(/^[#>\-*]+\s+|[*_\x60]/g,'')).filter(Boolean),t=title(d).replace(/[*_\x60]/g,'')
 let sub=parts.find(s=>!(s===t||s.startsWith(t)&&!d.title.trim()||s===parts[0]&&!d.title.trim()))
 if(sub)return E(sub.slice(0,100))
 if(d.files.length)return structuredSummary(d)
 let first=parts[0]||''
 if(!d.title.trim()&&first){
 let g=document.createElement('canvas').getContext('2d');g.font='600 '+p.font+'px '+fontCSS.ui
 let w=($('left').clientWidth||p.lw)-108,j=0;while(j<first.length&&j<150&&g.measureText(first.slice(0,j+1)+'…').width<Math.max(w,48))j++
 if(g.measureText(first).width>w&&j<first.length)return E(first.slice(j,j+90))
 }
 return first?(d.rich?'格式化文字':d.md?'Markdown':'純文字')+' · '+fmt(docText(d).length)+' 字':'尚無內容'
}
let modeGuard=false,batchSet=null,ghostDown=null,splitWatch,codeViews=[],floatM,docPop
function resetGuard(){modeGuard=false}
function about(){
 aboutDrafts()
 q('#dc .stack').insertAdjacentHTML('beforeend','<p>程式碼以 CodeMirror 編輯，Prettier 與 SQL Formatter 提供排版建議，Markdown-it 產生靜態預覽。未執行程式或連線資料庫。請檢閱排版差異，SQL 僅作基本語法檢查。畫布可重新編輯，匯出圖片時按圖層順序合成。實際內容仍由使用者校對。</p>'+B('licenses','BookOpen','第三方授權','sm accent'))
 q('#dc .stack').insertAdjacentHTML('beforeend',hint('轉入資料工作區前可預覽內容，逐項核對目標表格、欄位和附件處理方式。正文樣式保留在草稿內，純文字、Markdown 及工作區文字輸出保留文字與表格語法，不含局部字型樣式。'))
}
function vTools(){
 let n=(doc.body.match(refsFor(doc))||[]).length
 return '<span class="vtools">'+B('picMenu','Images','<span class="showLarge">正文圖片</span> '+n+I('ChevronDown',12),'sm','正文圖片排列與檢視')+B('board','PanelsTopLeft','<span class="showLarge">自由畫布</span>','sm','新增自由畫布')+sep+B('reading','CaseSensitive','','sm','字型與閱讀版面')+'</span>'
}
function typography(){
 if(!$('body'))return
 let sh=$('sheet'),sty=sh.style
 sh.style.maxWidth=p.contentW<1?'none':p.contentW+'px'
 for(let [k,v] of Object.entries({family:fontCSS[p.mono?'mono':p.face],size:p.size+'px',weight:p.weight,line:p.heightText,letter:p.spaceText+'px',para:p.para+'px',align:p.alignText,cface:'"'+p.codeFace+'",Consolas,monospace',csize:p.codeSize+'px'}))sty.setProperty('--'+k,v)
}
function prev_bodyView(){
 for(let v of codeViews)v.destroy();codeViews=[]
 floatM?.remove()
 if(!$('body')||!doc)return
 folded=new Set(Object.keys(doc.views||{}).filter(k=>doc.views[k]?.fold))
 typography();renderBodyBlocks()
 let areas=qa('#body > .text')
 for(let t of areas){
 t.spellcheck=p.spell&&!doc.code
 if(doc.code&&(!t.previousElementSibling||t.value||!t.nextElementSibling))mountCode(t)
 else if(doc.md&&p.selectionBar){for(let ev of ['mouseup','keyup','select'])t.addEventListener(ev,()=>showFloat(t))}
 }
 splitWatch?.disconnect();splitWatch=new ResizeObserver(([entry])=>{let b=$('body');if(!b||b!==entry.target)return;let w=Math.round(entry.contentRect.width);if(w!==b._wid){b._wid=w;queueMeasure()}})
 splitWatch.observe($('body'));autoHeight()
}
function base44_tasks(){renderTaskList();qa('.itemtext').forEach(x=>x.spellcheck=!!p.spell)}
function autoHeight(){if(!$('body'))return;reflow();measureTextBlocks()}
function inputText(t){syncTextBlock(t);if(!t.cm&&t.isConnected)reflow()}
function prev_locate(n,len=0){
 let t=qa('#body .text').reverse().find(z=>+z.dataset.off<=n)
 if(t?.cm){let v=t.cm;let start=clamp(n-Number(t.dataset.off),0,v.state.doc.length);v.focus();v.dispatch({selection:{anchor:start,head:Math.min(start+len,v.state.doc.length)},scrollIntoView:true});cursor=n;return}
 if(t?.classList.contains('blankGap')){t.classList.remove('blankGap');t.dataset.editing=1;t.addEventListener('blur',()=>{delete t.dataset.editing;reflow()},{once:true});reflow()}
 focusTextBlock(n,len)
}
function rangeCtrl(id,k,min,max,v,step=1,unit=''){
 return '<label class="rangeField"><span>'+k+'<output>'+v+unit+'</output></span><input type="range" min="'+min+'" max="'+max+'" step="'+step+'" value="'+v+'" data-unit="'+unit+'" id="'+id+'"></label>'
}
function updateRanges(root=$('dc')){qa('.rangeField input',root).forEach(x=>{q('output',x.parentNode).textContent=x.value+(x.dataset.unit||'')})}
let readingPrefs
function prev_reading(reset=false){
 readingPrefs=reset?{...pref42}:{...p};let z=readingPrefs
 dialog('字型與閱讀版面','<div class="stack"><div id="typeExample"><b>東北角海岸散策</b><div>沿著步道往燈塔走，海風帶著淡淡的鹹味。</div><code>SELECT name FROM coast_stops;</code></div><div class="readgrid">'+F('正文字型',S('rface',fontList,z.mono?'mono':z.face))+F('字重',S('rweight',{400:'一般 · 400',500:'中等 · 500',600:'半粗體 · 600',700:'粗體 · 700'},z.weight))+rangeCtrl('rsize','字級',12,32,z.size,1,' px')+rangeCtrl('rheightText','行高',1.2,2.4,z.heightText,.05)+rangeCtrl('rspaceText','字距',0,3,z.spaceText,.1,' px')+rangeCtrl('rpara','段落與圖片間距',4,32,z.para,1,' px')+F('正文寬度',S('rcontentW',{760:'窄版 · 760 px',920:'舒適 · 920 px',1080:'標準 · 1080 px',1320:'寬版 · 1320 px',0:'填滿視窗'},z.contentW))+F('文字對齊',S('ralignText',{left:'靠左',center:'置中',right:'靠右'},z.alignText))+F('程式碼字型',S('rcodeFace',{'Consolas':'Consolas','Cascadia Code':'Cascadia Code','Courier New':'Courier New','monospace':'等寬字體'},z.codeFace))+rangeCtrl('rcodeSize','程式碼字級',11,28,z.codeSize,1,' px')+'</div><div class="row">'+C('rspell','拼字檢查',z.spell)+C('rselectionBar','選取時顯示 Markdown 工具',z.selectionBar)+'</div><small>套用到所有草稿的顯示偏好，匯出文字與附件保持原樣。</small></div>',B('resetRead','RotateCcw','還原預設','muted')+'<span class="grow"></span>'+cancel()+primary('applyRead','套用','Check'),590,'CaseSensitive')
 let sync=()=>{updateRanges();for(let x of qa('#dc [id^="r"]'))if(x.matches('input,select')){let k=x.id.slice(1);z[k]=x.type==='checkbox'?x.checked:typeof pref42[k]==='number'?+x.value:x.value}
 z.mono=z.face==='mono';let ex=$('typeExample');Object.assign(ex.style,{fontFamily:fontCSS[z.face],fontSize:z.size+'px',fontWeight:z.weight,letterSpacing:z.spaceText+'px',lineHeight:z.heightText,textAlign:z.alignText});q('code',ex).style.font='normal '+z.codeSize+'px "'+z.codeFace+'",monospace'}
 $('dc').oninput=sync;sync()
}
document.addEventListener('input',e=>{if(e.target.closest('#dialog')&&!e.target.closest('.guideDialog,.viewer,.readOnly,.formatCompare')&&!e.target.matches('#guideQ,#trainFile'))modeGuard=true})
function askClose(){
 if($('veil').hidden)return false
 if($('exitGuard')){closeGuard();return true}
 if(!modeGuard&&!($('ocrText')&&ocrSession?.dirty))return false
 let x=document.createElement('div');x.id='exitGuard';x.className='stack';x.innerHTML='<strong>要捨棄未套用的變更嗎？</strong><span class="muted">繼續編輯可保留目前的內容。</span><div class="row">'+B('dropEdit','','捨棄變更','danger')+primary('stayEdit','繼續編輯')+'</div>'
 for(let n of $('dialog').children)n.inert=true
 $('dialog').append(x);q('.primary',x).focus();return true
}
function closeGuard(){for(let n of $('dialog').children)n.inert=false;$('exitGuard')?.remove();$('dialog').focus()}
$('veil').addEventListener('pointerdown',e=>{ghostDown=e.target===$('veil')&&e.button===0&&$('menu').hidden&&$('dialog').matches('.viewer,.readOnly')?[e.clientX,e.clientY,e.pointerId]:null},true)
$('veil').addEventListener('pointerup',e=>{let z=ghostDown;ghostDown=null;if(z&&z[2]===e.pointerId&&e.target===$('veil')&&Math.hypot(z[0]-e.clientX,z[1]-e.clientY)<5&&p.readClose)closeDialog(true)})
$('veil').addEventListener('pointercancel',()=>ghostDown=null)
function v3Action(k,v,i,a,f){
 switch(k){
 case 'licenses':dialog('第三方授權','<pre class="mono diff">'+E(Ink.notices)+'</pre>',primary('close','完成'),800,'BookOpen','readOnly');break
 case 'close':return askClose()
 case 'dropEdit':closeGuard();closeDialog(true);break
 case 'stayEdit':closeGuard();break
 case 'reading':reading();break
 case 'resetRead':reading(true);modeGuard=true;break
 case 'applyRead':if(readingPrefs.para!==p.para||readingPrefs.heightText!==p.heightText)p.spacing43='custom';Object.assign(p,readingPrefs);closeDialog();render(true);save();toast('已套用閱讀偏好');break
 case 'format':menu(a,'編輯格式',[['rich43',doc.rich?'Check':'NotebookPen','格式化文字'],['plain',!doc.rich&&!doc.md&&!doc.code?'Check':'Type','純文字'],['markdown',doc.md?'Check':'FileCode','Markdown'],['codeMode',doc.code?'Check':'CodeXml','程式碼'],doc.md&&['mdView','Eye',isMDPreview?'切換至編輯':'預覽 Markdown'],'-',['tool43','SlidersHorizontal','工具列與新草稿'],['reading','CaseSensitive','字型與閱讀版面'],['wrap',p.wrap?'Check':'WrapText','自動換行'],['mono',p.mono?'Check':'Code','等寬字體'],['spell',p.spell?'Check':'SpellCheck','拼字檢查'],['manual',p.manual?'Check':'Rows2','手動調整正文高度'],['focus','Focus','切換專注模式','F9']]);break
 case 'markdown':case 'plain':case 'codeMode':isMDPreview=false;edit(d=>{d.rich=false;d.md=k==='markdown';d.code=k==='codeMode'});break
 case 'spell':p.spell=!p.spell;qa('.text,.itemtext').forEach(t=>t.spellcheck=p.spell&&!doc.code);save();toast('拼字檢查已'+(p.spell?'啟用':'停用'));break
 default:return picAction(k,v,a,f)||artAction(k,v,a,f)||textAction(k,v,a,f)||fileAction(k,v,a,f)
 }
 return true
}
