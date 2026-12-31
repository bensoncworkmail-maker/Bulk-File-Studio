'use strict';

let styleChange43=false,parts43=[],inlineTarget=null,cacheSelection=null
const visualGrid=()=>doc?.md&&!doc.raw43&&!isMDPreview&&/(?:^|\n)\s*\|.*\|\s*\n\s*\|[ :|-]+[|]/.test(doc.body)
const mode43=()=>doc?.rich?'rich':doc?.md?'markdown':doc?.code?'code':'plain'
const rtOptions={p:'正文',h1:'標題 1',h2:'標題 2',h3:'標題 3',quote:'引用',li:'項目清單',num:'編號清單',task:'核取方塊',pre:'程式碼'}
const rtSizes=[12,13,14,15,16,17,18,20,22,24,26,28,32,36,40,48]
function readParts(d=doc){
 let pieces=[],pos=0,seen={},available=copy(d.marks||[])
 function put(kind,s,from,more={}){
 let index=available.findIndex(z=>z.s===s&&z.from===from);if(index<0&&!d.rich)index=available.findIndex(z=>z.s===s)
 let z={kind,s,from,end:from+s.length,mark:index>=0?available.splice(index,1)[0]:{},...more}
 pieces.push(z)
 }
 function split(s,pos){
 if(!s)return
 if(d.code){put('pre',s,pos);return}
 let lines=s.split('\n'),fence=String.fromCharCode(96).repeat(3)
 for(let j=0;j<lines.length;j++){
 let part=lines[j],k='para',h=j
 if(part.trim().startsWith(fence)){k='pre';while(h+1<lines.length&&!lines[++h].trim().startsWith(fence)){}}
 else if(/^\s*\|.*\|\s*$/.test(part)&&/^\s*\|(?:\s*:?-{2,}:?\s*\|)+\s*$/.test(lines[j+1]||'')){k='table';h++;while(h+1<lines.length&&/^\s*\|.*\|\s*$/.test(lines[h+1]))h++}
 else if(/^---+$/.test(part))k='rule'
 if(h>j){part=lines.slice(j,h+1).join('\n');j=h}
 put(k,part,pos);pos+=part.length+1
 }
 }
 for(let m of d.body.matchAll(refsFor(d))){
 split(d.body.slice(pos,m.index),pos)
 let rid=refKey(m[1],seen);put('img',m[0],m.index,{rid,file:m[1],view:{...d.views?.[rid]}});pos=m.index+m[0].length
 }
 split(d.body.slice(pos),pos)
 if(!pieces.length)put('para','',0)
 return pieces
}
function writeParts(d,list){
 let s='',seen={},marks=[],views={},prev
 for(let z of list){
 if(prev&&prev.kind!=='img'&&z.kind!=='img')s+='\n'
 z.from=s.length;s+=z.s;z.end=s.length
 if(z.kind==='img'){z.rid=refKey(z.file,seen);views[z.rid]={...z.view}}
 else if(z.mark&&Object.keys(z.mark).length)marks.push({...copy(z.mark),s:z.s,from:z.from})
 prev=z
 }
 d.body=s;d.marks=marks;d.views=views
}
function applyParts(list,redraw=true,key=''){
 let staged={};writeParts(staged,list)
 if(lim(staged.body)){toast('操作會超過字數上限，已保留原稿。','Info');bodyView();return false}
 edit(d=>Object.assign(d,staged),redraw,key);return true
}
function cleanRT(el){
 function safe(n){
 if(n.nodeType===3)return E(n.nodeValue)
 if(n.nodeType!==1)return ''
 let s=Array.from(n.childNodes,safe).join(''),k=n.tagName.toLowerCase()
 if(k==='br')return '<br>'
 if(!['b','i','u','s','strike','em','span','font','strong','a','code','mark'].includes(k))return s
 let tmp=document.createElement('span')
 for(let p of ['color','fontWeight','fontSize','fontStyle','textDecorationLine','backgroundColor','fontFamily','textDecoration'])if(n.style[p])tmp.style[p]=n.style[p]
 if(k==='font'){if(n.color)tmp.style.color=n.color;if(n.face)tmp.style.fontFamily=n.face;k='span'}
 if(k==='a'){tmp.style.color='var(--vio)';tmp.style.textDecoration='underline';k='span'}
 return '<'+k+(tmp.style.cssText?' style="'+E(tmp.style.cssText)+'"':'')+(n.title?' title="'+E(n.title)+'"':'')+'>'+s+'</'+k+'>'
 }
 return Array.from(el.childNodes,safe).join('')
}
function blockHTML(z,i,num){
 let mark=z.mark||{},attrs=' data-unit="'+i+'" data-off="'+z.from+'"',shape=mark.block||(z.kind==='pre'?'pre':'p')
 if(z.kind==='img')return inlinePhoto(att(z.file),z.rid).replace('<figure ','<figure'+attrs+' ')
 if(z.kind==='table')return tableHTML(z,i,attrs)
 if(z.kind==='rule')return '<div class="rule43"'+attrs+'><hr></div>'
 if(!doc.rich&&!selectMode)return '<textarea class="text" rows="1" spellcheck="'+!!p.spell+'" aria-label="Markdown 段落"'+attrs+'>\n'+E(z.s)+'</textarea>'
 let prefix=shape==='task'?'<input type="checkbox" aria-label="完成項目" '+(mark.done?'checked':'')+'>':shape==='li'?'•':shape==='num'?num+'.':''
 return '<div class="rtRow '+shape+'"'+attrs+'>'+(prefix?'<span class="bullet43">'+prefix+'</span>':'')+'<div class="rt43" role="textbox" aria-label="正文段落 '+(i+1)+'" data-ph="'+(!selectMode&&!doc.body&&i===0?'輸入筆記，或直接貼上圖片…':'')+'" contenteditable="'+!selectMode+'" spellcheck="'+!!p.spell+'">'+E(z.s)+'</div></div>'
}
function bodyView(){
 draftText.detach()
 editRange=null;inlineTarget=null;gridCell=null;parts43=[]
 if(!$('body')||!doc)return
 if(!selectMode&&!doc.rich&&!visualGrid()){
 prev_bodyView();return
 }
 codeViews.forEach(v=>v.destroy());codeViews=[];floatM?.remove()
 folded=new Set(Object.keys(doc.views||{}).filter(k=>doc.views[k]?.fold))
 typography();parts43=readParts()
 let a=$('body'),num=0
 a.className='visual43'+(selectMode?' selecting':'')+(p.manual?' manual':'');a.style.height=p.manual?p.height+'px':''
 a.innerHTML=parts43.map((z,i)=>blockHTML(z,i,z.mark?.block==='num'?++num:(num=0))).join('')
 applyVisualStyles(a,parts43)
 if(selectMode){
  if(doc.rich)a.dataset.textSpacing=p.spacing43||'normal'
  paintPicks()
 }
 else{
 bindPhotos();bindTables()
 if(doc.rich)draftText.attach(a)
 for(let el of qa('.rt43,textarea.text',a)){
 let row=el.closest('[data-unit]'),z=parts43[+row.dataset.unit],rt=el.classList.contains('rt43')
 el.oninput=()=>{
 z.s=rt?el.textContent:el.value
 if(rt)z.mark.html=cleanRT(el)
 if(!applyParts(parts43,false,styleChange43?'':'type'+row.dataset.unit))return
 qa('#body>[data-unit]').forEach(b=>b.dataset.off=parts43[+b.dataset.unit].from)
 cursor=z.from+(rt?getOff(el):el.selectionStart);autoHeight()
 }
 el.onfocus=()=>{inlineTarget=el;cursor=z.from+(rt?getOff(el):el.selectionStart);syncControls(z)}
 el.onkeyup=el.onmouseup=()=>{
 cursor=z.from+(rt?getOff(el):el.selectionStart)
 if(rt)rememberRange(true);else if(p.selectionBar)showFloat(el)
 }
 if(rt){
 el.onpaste=e=>{if(e.clipboardData.files.length)return;e.preventDefault();document.execCommand('insertText',false,e.clipboardData.getData('text/plain'))}
 el.ondrop=e=>{if(!e.dataTransfer.files.length)e.preventDefault()}
 el.onkeydown=e=>richKeys(e,el,z,+row.dataset.unit)
 }
 let check=q('.bullet43 input',row);if(check)check.onchange=()=>{z.mark.done=check.checked;applyParts(parts43,false)}
 }
 }
 pictureSummary();splitWatch?.disconnect();splitWatch=new ResizeObserver(()=>{if(a.isConnected&&a._prev!==a.clientWidth){a._prev=a.clientWidth;requestAnimationFrame(()=>{if(a.isConnected)autoHeight()})}});splitWatch.observe(a);autoHeight()
}
function getOff(el){
 let s=window.getSelection();if(!s.rangeCount||!el.contains(s.anchorNode))return 0
 let r=s.getRangeAt(0).cloneRange();r.selectNodeContents(el);r.setEnd(s.getRangeAt(0).startContainer,s.getRangeAt(0).startOffset);return r.toString().length
}
function richSelect(el,start,end){
 if(!el)return
 draftText.focus(el);let w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT),r=document.createRange(),node=w.nextNode(),last=0,got=false
 r.selectNodeContents(el);r.collapse(false)
 while(node){let n=last+node.length;if(!got&&start<=n){r.setStart(node,Math.max(0,start-last));got=true}if(end<=n){r.setEnd(node,Math.max(0,end-last));break}last=n;node=w.nextNode()}
 let s=getSelection();s.removeAllRanges();s.addRange(r);editRange=r.cloneRange();inlineTarget=el
}
function locate(n,len=0){
 if(selectMode||!doc)return
 if(!parts43.length)return prev_locate(n,len)
 let i=parts43.findLastIndex(z=>z.from<=n),z=parts43[i],row=q('#body > [data-unit="'+i+'"]');if(!row)return
 let el=q('.rt43',row),t=q('textarea.text',row)
 if(el)richSelect(el,n-z.from,n-z.from+len)
 else if(t){t.focus();t.setSelectionRange(n-z.from,n-z.from+len)}
 else if(z.kind==='table'){let cell=qa('td,th',row).find(t=>len&&t.textContent.includes(doc.body.slice(n,n+len)))||q('th',row);cell?.focus()}
 else if(z.kind==='img')q('.imagefull,.ref',row)?.focus()
 row.scrollIntoView({block:'nearest'});cursor=n
}
function richKeys(e,el,z,i){
 if(e.isComposing)return
 let off=getOff(el),cmd=e.ctrlKey||e.metaKey
 if(cmd&&['b','i','u'].includes(e.key.toLowerCase())){e.preventDefault();richCommand(({b:'bold',i:'italic',u:'underline'})[e.key.toLowerCase()]);return}
 if(e.key==='Enter'&&!e.shiftKey){
 e.preventDefault();let sel=getSelection(),r=sel.rangeCount&&sel.getRangeAt(0);if(!r||!el.contains(r.endContainer))return
 r.deleteContents();r.setEnd(el,el.childNodes.length);let tmp=document.createElement('div');tmp.append(r.extractContents())
 z.s=el.textContent;z.mark.html=cleanRT(el);let b={kind:'para',s:tmp.textContent,mark:{html:cleanRT(tmp),block:['task','li','num'].includes(z.mark.block)?z.mark.block:'p'}}
 parts43.splice(i+1,0,b);if(applyParts(parts43))locate(b.from)
 }else if(e.key==='Backspace'&&getSelection().isCollapsed&&off===0&&i>0&&parts43[i-1].kind==='para'){
 e.preventDefault();let a=parts43[i-1],n=a.end;a.mark.html=(a.mark.html||E(a.s))+(z.mark.html||E(z.s));a.s+=z.s;parts43.splice(i,1);if(applyParts(parts43))locate(n)
 }else if((e.key==='ArrowUp'||e.key==='ArrowDown')&&getSelection().isCollapsed){
 let next=i+(e.key==='ArrowUp'?-1:1);if(parts43[next]&&(off===0||off>=z.s.length)){e.preventDefault();locate(parts43[next].from)}
 }
}
function syncControls(z){
 if($('block43'))$('block43').value=z.mark?.block||'p'
}
function rememberRange(float=false){
 const sel=getSelection();if(!sel.rangeCount)return
 const r=sel.getRangeAt(0),node=r.startContainer,el=(node.nodeType===1?node:node.parentElement)?.closest('.rt43')
 if(!el)return
 if(!el.contains(r.endContainer)){
  const start=draftText.describe(r)?.start
  if(!start)return
  cursor=parts43[start.i].from+start.n
 }
 inlineTarget=el;editRange=r.cloneRange()
 if(!float)return
 floatM?.remove()
 if(r.collapsed||!p.selectionBar&&p.bar43!=='float'||p.bar43==='off'||p.bar43==='pin')return
 let box=r.getBoundingClientRect()
 floatM=document.createElement('div');floatM.id='selTools';floatM.innerHTML=rtButtons(['bold','italic','underline','mark','fore','link','removeFormat'])
 document.body.append(floatM);floatM.style.left=clamp(box.left,6,innerWidth-floatM.offsetWidth-6)+'px';const y=box.top-floatM.offsetHeight-5,edge=$('mdTools')?.getBoundingClientRect().bottom||0
 const below=box.bottom+5
 floatM.style.top=Math.max(8,y<edge&&below+floatM.offsetHeight<innerHeight-8?below:y)+'px'
}
function rtButtons(keys){
 return keys.map(k=>{
 let [ic,t]=({bold:['Bold','粗體 Ctrl+B'],italic:['Italic','斜體 Ctrl+I'],underline:['Underline','底線 Ctrl+U'],strikeThrough:['Strikethrough','刪除線'],fore:['Type','文字顏色'],mark:['Marker','螢光標記'],li:['List','項目清單'],num:['ListOrdered','編號清單'],task:['ListChecks','核取方塊'],align:['AlignLeft','對齊、行距與縮排'],link:['Link','加入連結'],table:['Table2','插入表格'],image:['ImagePlus','加入圖片'],removeFormat:['RemoveFormatting','清除格式'],more:['Ellipsis','更多格式與插入']})[k]
 return B('rt43:'+k,ic,'','sm '+k+'43',t)
 }).join('')
}
function mdTools(){
 let m=$('mdTools');if(!m)return
 prev_mdTools();m.classList.remove('rtTools','plainBar','isPinned')
 const hint='元件多選 · '+({
  blank:'從空白處拖曳框選，行尾留白長按約 0.35 秒再拖曳',
  edges:'從正文左右兩側拖曳框選',
  button:'先按此按鈕，再拖曳框選'
 })[pickMode43(p)]+'。從文字起拖可選字，Esc 取消框選。'
 const vt=q('#meta .vtools'),multi=vt&&q('[data-a="multi43"]',vt)
 if(multi){multi.title=hint;multi.setAttribute('aria-label',hint)}
 else if(vt)vt.insertAdjacentHTML('afterbegin',B('multi43','SelectBox','','sm',hint))
 if(!q('[data-a="tool43"]',$('meta')))$('meta').insertAdjacentHTML('beforeend',B('tool43','SlidersHorizontal','','tiny muted','編輯工具列與新草稿'))
 if(selectMode){q('[data-a=multi43]',vt)?.remove();m.hidden=false;m.className='selectionBar';paintPicks();return}
 if(doc.code){
 m.className='codeBar'
 let a=$('formatNow');if(a){a.title='格式化 · '+fmt43[p.fmt43];a.insertAdjacentHTML('afterend',B('formatMenu43','ChevronDown','','sm','格式化選項'))}
 return
 }
 if(isMDPreview&&doc.md)return
 if(['float','off'].includes(p.bar43)){m.hidden=true;return}
 m.hidden=false
 if(doc.rich){
 m.className='rtTools'
 let pick=(id,d,v,title)=>S(id,d,v,'title="'+title+'" aria-label="'+title+'"')
 m.innerHTML=pick('block43',rtOptions,'p','段落樣式')+pick('face43',{ui:'系統黑體',serif:'宋體',mono:'等寬'},'ui','字型')+pick('size43',Object.fromEntries(rtSizes.map(x=>[x,x])),p.size,'字級')+pick('weight43',{400:'一般',500:'中等',600:'半粗',700:'粗體'},p.weight,'字重')+sep+rtButtons(['bold','italic','underline','strikeThrough'])+sep+rtButtons(['fore','mark'])+sep+rtButtons(['align','li','num','task'])+sep+rtButtons(['image','table','link'])+sep+rtButtons(['more'])
 for(let el of qa('select',m))el.onchange=()=>richCommand(el.id,el.value)
 }else if(!doc.md){
 m.className='plainBar';m.innerHTML=B('rich43','NotebookPen','切換至格式化文字','sm accent','切換後可調整選取文字的字型與大小')+sep+B('addFile','ImagePlus','圖片','sm','加入圖片')+'<span class="grow"></span>'+B('reading','CaseSensitive',p.size+' px','sm','快速調整閱讀字級')+B('plainMore45','Ellipsis','','sm','純文字工具')
 }else if(/\|[- :|]+\|/.test(doc.body))m.insertAdjacentHTML('beforeend',B('source43',doc.raw43?'Table2':'Code',doc.raw43?'格線':'原始語法','sm muted'))
 m.classList.toggle('isPinned',p.bar43==='pin')
}
function showFloat(t){if(!['off','pin'].includes(p.bar43))prev_showFloat(t)}
function targetRT(){
 if(inlineTarget?.isConnected&&inlineTarget.matches('.rt43'))return inlineTarget
 return q('#body .rt43')
}
function richCommand(k,v,a){
 let el=targetRT()
 if(k==='table')return tablePicker()
 if(k==='image')return act('addFile')
 if(k==='more')return menu(a,'插入與格式',[['insertGrid43','Table2','插入表格'],['addFile','ImagePlus','加入圖片'],['rt43:link','Link','連結'],['rule43','Minus','分隔線'],['rt43:pre','Braces','程式碼區塊'],['rt43:quote','TextQuote','引用'],['rt43:li','List','項目清單'],['rt43:num','ListOrdered','編號清單'],['rt43:task','ListChecks','核取方塊'],['rt43:strikeThrough','Strikethrough','刪除線'],['rt43:align','AlignLeft','對齊、行距與縮排'],['rt43:fore','Type','文字顏色'],['rt43:mark','Marker','螢光標記'],['rt43:removeFormat','RemoveFormatting','清除格式'],'-',['typePop43','CaseSensitive','字型、字級與字重'],['tool43','SlidersHorizontal','工具列設定']])
 if(!el)return toast('請先選取一段文字。','Info')
 if(draftText.format(k,v,editRange))return
 let z=parts43[+el.parentElement.dataset.unit],start=z.from
 if(k==='align')return menu(a,'段落版面',[['pa43:left','AlignLeft','靠左'],['pa43:center','AlignCenter','置中'],['pa43:right','AlignRight','靠右'],'-',['pa43:in','IndentIncrease','增加縮排'],['pa43:out','Reply','減少縮排'],...['1.3','1.5','1.75','2'].map(x=>['pa43:'+x,'Rows3','行距 '+x])])
 if(k==='pa'||k==='block43'||['quote','task','num','li','pre'].includes(k)){
 let m=z.mark
 if(k==='pa'){if(['in','out'].includes(v))m.indent=clamp((m.indent||0)+(v==='in'?1:-1),0,6);else if(+v)m.line=+v;else m.align=v}
 else{let block=k==='block43'?v:k;m.block=m.block===block?'p':block}
 applyParts(parts43);locate(start);return
 }
 if(['fore','mark'].includes(k)&&!v){
 let colors=k==='fore'?['#22314b','#6742c6','#1f62ba','#0b7866','#b93646','#a35b0d','#797e89']:['#fff0a8','#e8defd','#cae9ff','#c4efdf','#ffd8df','#fbdfbe','transparent']
 return menu(a,k==='fore'?'文字顏色':'螢光標記',colors.map((c,j)=>['shade43:'+k+':'+c,'Circle',['日光','紫藤','海藍','松綠','珊瑚','琥珀',k==='fore'?'岩灰':'無底色'][j]])),qa('#menu svg').forEach((x,j)=>{x.style.fill=colors[j];x.style.color=colors[j]})
 }
 if(k==='link'&&!v){dialog('插入連結','<div class="stack">'+F('顯示文字',T('linkText43',editRange?.toString()||'相關資料'))+F('網址',T('linkUrl43','','https://'),'離線預覽只顯示連結資訊。')+'</div>',cancel()+primary('link43','加入連結','Link'),440,'Link');return}
 let range=editRange?.cloneRange();draftText.focus(el)
 if(!range||!range.startContainer.isConnected||!el.contains(range.startContainer)){range=document.createRange();range.selectNodeContents(el)}
 let sel=getSelection();sel.removeAllRanges();sel.addRange(range)
 if(['bold','italic','underline','strikeThrough','removeFormat'].includes(k)){
 if(k==='removeFormat'&&range.collapsed)sel.selectAllChildren(el)
 styleChange43=true
 try{if(k==='removeFormat'){let r=sel.getRangeAt(0),txt=r.toString();if(txt===el.textContent){z.mark={};el.textContent=txt;el.oninput();render(true)}else document.execCommand(k,false,null)}else document.execCommand(k,false,null)}finally{styleChange43=false}
 rememberRange();return
 }
 if(range.collapsed&&k!=='link')range.selectNodeContents(el)
 let span=document.createElement('span')
 if(k==='link'){span.textContent=v.text;span.title=v.url;span.style.color='var(--vio)';span.style.textDecoration='underline';range.deleteContents()}
 else{span.append(range.extractContents());let attrs={size43:'fontSize',weight43:'fontWeight',face43:'fontFamily',fore:'color',mark:'backgroundColor'};span.style[attrs[k]]=k==='size43'?v+'px':k==='face43'?fontCSS[v]:v}
 range.insertNode(span);range.selectNodeContents(span);sel.removeAllRanges();sel.addRange(range);styleChange43=true;try{el.oninput()}finally{styleChange43=false}rememberRange()
}
function modeTo(key){
 let next=key==='rich43'?'rich':key==='codeMode'?'code':key
 const change=()=>{resetLocal();isMDPreview=false;edit(d=>{d.rich=next==='rich';d.code=next==='code';d.md=next==='markdown';d.raw43=false});toast('已切換至'+modes43[next],'Check',B('undo','Undo2','復原','tiny'))}
 if(mode43()===next)return
 if(doc.rich&&doc.body){dialog('轉換為'+modes43[next],'<div class="stack">'+hint('轉換後保留文字、表格語法與圖片位置。局部字型及段落樣式只在格式化文字模式顯示。','warn')+'<pre class="diff">'+E(doc.body.replace(refsFor(doc),'〔圖片〕').slice(0,1600))+'</pre>'+C('copy43','保留轉換前副本',true)+'</div>',cancel()+primary('convert43','確認轉換','ArrowRightLeft'),560,'GitCompare');confirmFn=async()=>{if(checked('copy43')){if(!room())return;if(scene)addBackup(doc);else if(!await makeCopy(doc,'轉換前',false))return}closeDialog();change()}}
 else change()
}
function editorAction(k,v,a,f){
 switch(k){
 case 'format':if(selectMode){resetLocal();render(true);a=q('#meta [data-a=format]')}return false
 case 'rich43':case 'markdown':case 'plain':case 'codeMode':modeTo(k);break
 case 'convert43':confirmFn?.();break
 case 'rt43':richCommand(v,'',a);break
 case 'pa43':richCommand('pa',v);break
 case 'shade43':richCommand(...v.split(':'));break
 case 'link43':{let url=val('linkUrl43'),text=val('linkText43');if(!/^https?:\/\/[^\s]+$/i.test(url)||!text)return toast('請輸入顯示文字與有效的 http 或 https 網址。','Info')||true;closeDialog();richCommand('link',{url,text});break}
 case 'typePop43':menu(a,'套用到選取文字',[...Object.entries({ui:'系統黑體',serif:'宋體',mono:'等寬'}).map(([k,t])=>['style43:face43:'+k,'Type',t]),'-',...[14,16,18,20,24,32].map(n=>['style43:size43:'+n,'CaseSensitive',n+' px']),'-',...[400,500,600,700].map(n=>['style43:weight43:'+n,'Bold','字重 '+n])]);break
 case 'style43':richCommand(...v.split(':'));break
 case 'source43':doc.raw43=!doc.raw43;render(true);save();break
 case 'rule43':insert('\n---\n');break
 case 'tail':if(!doc.rich)return false;if(parts43.at(-1)?.kind!=='para'){cursor=doc.body.length;insert('\n')}else locate(doc.body.length);break
 default:return false
 }
 return true
}
document.addEventListener('pointerdown',e=>{
 if(e.target.closest('#mdTools,#selTools')){rememberRange();if(e.target.closest('button'))e.preventDefault()}
},true)
document.addEventListener('selectionchange',()=>{if(document.activeElement?.matches('.rt43,#body[contenteditable=true]'))rememberRange()})
