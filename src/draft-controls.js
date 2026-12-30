'use strict';

function reading(reset=false){
 prev_reading(reset)
 $('typeExample').insertAdjacentHTML('afterend','<div class="quick" id="presets43">'+['精簡','標準','舒適','大字'].map((s,i)=>B('preset43:'+i,'',s,'sm outline')).join('')+B('custom43','SlidersHorizontal','自訂','sm muted')+'</div>')
}
function preset43(i){
 let [size,weight,line]=[[14,400,1.5],[16,400,1.65],[17,400,1.8],[20,500,1.8]][i]
 $('rsize').value=size;$('rweight').value=weight;$('rheightText').value=line;$('rsize').dispatchEvent(new Event('input',{bubbles:true}))
 qa('#presets43 button').forEach((e,j)=>e.classList.toggle('on',j===i))
}
function anchorPreview(){
 let el=$('stBody');if(!el)return
 let v=el.value,before=bodyPlain(doc),changed=before!==v;el.spellcheck=!!p.spell
 q('[data-a=syncSticky]').disabled=!changed
 if(!changed){
  if(el.closest('.sticky-review'))$('anchorPreview').textContent='文字與草稿相同，無需同步。'
  else html('anchorPreview',hint('文字與草稿相同，無需同步。','ok'))
  return
 }
 prev_anchorPreview()
 let a=doc.body,b=remoteBody(v),h=0,t=0
 while(h<a.length&&a[h]===b[h])h++
 while(t<Math.min(a.length,b.length)-h&&a.at(-1-t)===b.at(-1-t))t++
 let marks=s=>E(s).replace(refsFor(doc),(_,id)=>'<span class="inlineMarker">'+I('Image',14)+E(photoName(att(id)))+'</span>')
 let col=(s,title,cl)=>'<div><small>'+title+'</small><div class="diff">'+marks(s.slice(0,h))+'<'+cl+'>'+marks(s.slice(h,s.length-t))+'</'+cl+'>'+marks(s.slice(s.length-t))+'</div></div>'
 html('anchorPreview','<div class="stack tight"><strong>同步位置預覽</strong><div class="pair">'+col(a,'目前草稿','del')+col(b,'同步後','ins')+'</div></div>')
}
function validTime(){
 prev_validTime()
 if(!$('at'))return
 if(!$('countTime43')){
 $('at').closest('label').insertAdjacentHTML('afterend','<div class="between"><small id="countTime43"></small><div class="flex">'+B('fast43','Timer',p.quick43+' 分鐘後','tiny on','使用常用時間')+B('setFast43','SlidersHorizontal','','tiny','自訂常用時間')+'</div></div><div id="setTime43" hidden class="row"><span>常用分鐘數</span><input id="mins43" type="number" min="1" max="10080" value="'+p.quick43+'">'+B('saveFast43','Check','儲存','sm on')+'</div>')
 let h=q('#dc .hint');if(h&&!rBase?.record)h.outerHTML='<details class="hint"><summary>獨立文字快照 · 不含圖片與附件</summary><p>'+E(h.textContent)+'</p></details>'
 }
 let n=Math.ceil((+new Date(val('at'))-remNow())/60000)
 html('countTime43',n>0?'距離提醒 '+(n>=1440?Math.floor(n/1440)+' 天 ':'')+(n>=60?Math.floor(n%1440/60)+' 小時 ':'')+(n%60?n%60+' 分鐘':''):'請調整提醒時間')
}
function sendEdit(){
 prev_sendEdit();let s=sendData,t=tables[s.key];if(!t||s.offline)return
 let m=$('map'),target=m||$('table')
 s.extra43=s.extra43||[]
 target.insertAdjacentHTML('afterend','<div class="stack tight">'+(doc.tags.length?C('carry43','一併帶入標籤',s.carry)+'<div class="quick">'+doc.tags.map(t=>tag(t)).join('')+'</div>':'')+'<div id="summary43" class="box stack tight"></div></div>')
 if(m){
 q('#map .stack').insertAdjacentHTML('beforeend','<div id="moreFields43" class="stack tight"></div>'+B('addField43','Plus','再填一個欄位','sm accent'))
 drawFields43()
 }
 $('dc').addEventListener('change',syncSend43);$('dc').addEventListener('input',syncSend43);syncSend43()
}
const otherFields=()=>Object.fromEntries(Object.entries(tables[sendData.key].fields).filter(([k])=>scene?!types[k]:['text','longtext','number','date','checkbox','select'].includes(tables[sendData.key].spec[k].type)))
function drawFields43(){
 let list=sendData.extra43
 html('moreFields43',list.map(([k,v],j)=>'<div class="extraPair">'+S('ek'+j,{'':'選擇欄位',...otherFields()},k,'aria-label="額外欄位"')+(!scene&&k?nativeValue43(tables[sendData.key].spec[k],v,j):k==='ok'||k==='state'?S('ev'+j,k==='ok'?{'':'留空',是:'是',否:'否'}:{'':'留空',待處理:'待處理',已完成:'已完成'},v,'aria-label="欄位值"'):'<input id="ev'+j+'" aria-label="欄位值" maxlength="2000" type="'+(k==='cost'?'number':k==='date'?'date':'text')+'" placeholder="輸入值" value="'+E(v)+'">')+B('rmExtra43:'+j,'X','','tiny','移除欄位')+'</div>').join(''))
 for(let j=0;j<list.length;j++)$('ek'+j).onchange=()=>{list[j]=[val('ek'+j),''];drawFields43();syncSend43()}
}
function readSend(){
 prev_readSend();let s=sendData;s.carry=checked('carry43')
 if($('moreFields43'))s.extra43=s.extra43.map((_,j)=>[val('ek'+j),val('ev'+j)])
}
function syncSend43(){
 let node=$('summary43');if(!node)return
 readSend();let s=sendData,t=tables[s.key],fields=t.fields
 let used=[s.title,s.body,s.extra,...s.extra43.map(x=>x[0])].filter(Boolean)
 for(let el of qa('#map select:not([id^=ev]):not(#extraVal)'))for(let opt of el.options)opt.disabled=!!opt.value&&used.includes(opt.value)&&opt.value!==el.value
 let more=q('[data-a=addField43]');if(more)more.disabled=used.length>=Object.keys(otherFields()).length||s.extra43.some(x=>!x[0])
 node.innerHTML='<div class="between"><strong>儲存位置</strong>'+I('ArrowRightLeft',15)+'</div>'+meta([['標題',E(fields[s.title]?'紀錄標題 ＋ '+fields[s.title]:'紀錄標題')],['正文',E(fields[s.body]||'紀錄筆記')],...(doc.items.length?[['清單',E(fields[s.items]||'附在紀錄筆記')]]:[]),...[[s.extra,s.value],...s.extra43].filter(([k])=>k).map(([k,v])=>[E(fields[k]),E(v||'留空')]),...(doc.files.length?[['附件',s.attachments==='copy'?'複製到目標表格':'保留原路徑']]:[]),...(s.carry?[['標籤',doc.tags.length+' 個']]:[])])+(doc.code&&s.body&&s.body!=='summary'?hint('這段程式碼會寫入「'+E(fields[s.body])+'」。請再核對欄位。','warn'):'')
}
function formatMenu(a){
 let picked=codeSelection()?.empty===false
 menu(a,'格式化 · '+fmt43[p.fmt43],[['quickFmt:now','WandSparkles','立即格式化'],['quickFmt:preview','GitCompare','預覽格式化差異'],['quickFmt:sel','TextSelect','格式化選取範圍','','',!picked],['quickFmt:all','FileCode','格式化完整正文'],recentChange?.id===doc.id&&['compare43','History','上次變更'],'-',
 ...Object.entries(fmt43).map(([k,t])=>['fmtMode43:'+k,p.fmt43===k?'Check':'',t]),['codeOptions','Settings2','程式碼設定']])
}
async function fastFormat(action='auto'){
 let sel=codeSelection(),selected=action!=='all'&&sel&&!sel.empty,lang=autoLang(),src=doc.body,d=doc,m=p.fmt43
 if(action==='preview'||action!=='now'&&m==='review')return formatPreview(!!selected)
 let from=selected?sel.from:0,to=selected?sel.to:src.length,text=src.slice(from,to)
 if(!text.trim()||!fmtLang(lang))return formatPreview(!!selected)
 let risky=lang==='plsql'||text.length>6500||text.split('\n').length>150||/(\b(DECLARE|PROCEDURE|TRIGGER|DELIMITER)\b|\/\*\+|--\s*formatter|<script\b|\{\{img:)/i.test(text)
 if(risky&&(m==='smart'&&action!=='now'||refsFor(doc).test(text)))return formatPreview(!!selected)
 let serial=uid();fmtJob={serial}
 try{
 let result=await Ink.formatCode(text,lang,p.tabSize)
 if(doc!==d||doc.body!==src||fmtJob?.serial!==serial||!$('veil').hidden)return
 if(result===text)return toast('這段程式碼已符合格式。')
 if(m==='smart'&&action!=='now'&&(Math.abs(result.length-text.length)>Math.max(120,text.length*.45)||result.split('\n').length>Math.max(18,text.split('\n').length*4)))return formatPreview(!!selected)
 let out=src.slice(0,from)+result+src.slice(to)
 if(lim(out))return toast('格式化後超過上限，已保留原文。','Info')
 recentChange={id:doc.id,text,result,lang}
 edit(d=>d.body=out);locate(from,selected?result.length:0)
 toast('已完成 '+langs[lang]+' 格式化','Check',B('undo','Undo2','復原','tiny on')+B('compare43','GitCompare','查看差異','tiny'),6500)
 }catch(e){if(doc===d&&src===doc.body&&fmtJob?.serial===serial&&$('veil').hidden)formatPreview(!!selected)}
}
function diff43(){
 let z=recentChange;if(!z)return
 dialog(langs[z.lang]+' 排版差異','<div class="fmtPair"><div><strong>變更前</strong><div id="old43" class="codeHost"></div></div><div><strong>變更後</strong><div id="after43" class="codeHost"></div></div></div>',primary('close','關閉'),940,'GitCompare','readOnly')
 Ink.mount($('old43'),z.text,z.lang,{ro:true,fold:false,compare:new Set(z.result.split('\n')),css:'oldLine'})
 Ink.mount($('after43'),z.result,z.lang,{ro:true,fold:false,compare:new Set(z.text.split('\n')),css:'newLine'})
}
let context43
function textContext(el,a){
 let cm=el.closest('.cm-editor'),txt=el.closest('textarea.text'),r=el.closest('.rt43')
 if(!cm&&!txt&&!r)return
 const sel=window.getSelection()
 if(r)rememberRange()
 context43={el:r||txt||el,cm,txt,r,start:txt?.selectionStart,end:txt?.selectionEnd,range:sel.rangeCount?sel.getRangeAt(0).cloneRange():null}
 let has=txt?txt.selectionEnd>txt.selectionStart:cm?!codeSelection()?.empty:!sel.isCollapsed
 menu(a,'編輯 · '+modes43[mode43()],[['ctx43:cut','Delete','剪下','Ctrl+X','',!has],['ctx43:copy','Copy','複製','Ctrl+C','',!has],['ctx43:paste','FileInput','貼上','Ctrl+V'],['ctx43:pastePlain','FileText','貼上純文字','Ctrl+Shift+V'],['ctx43:all','TextSelect','全選','Ctrl+A'],'-',doc.rich&&['rt43:bold','Bold','粗體','Ctrl+B'],doc.rich&&['typePop43','Type','字型、字級及字重'],doc.md&&['mdFormat:bold','Bold','Markdown 粗體'],doc.code&&['formatNow','WandSparkles','格式化','Ctrl+Shift+F'],!doc.code&&['insertGrid43','Table2','插入表格'],!doc.code&&['addFile','ImagePlus','加入圖片'],!doc.code&&['rule43','Minus','插入分隔線'],doc.rich&&['rt43:pre','Braces','程式碼區塊'],['find','Search','搜尋及取代','Ctrl+F'],['ctx43:snippet','CopyPlus','加入常用文字片段…','','',!has]])
}
document.addEventListener('contextmenu',e=>{
 if(surface==='ws'||selectMode||!$('veil').hidden||!e.target.closest('#body .rt43,#body textarea.text,#body .cm-editor'))return
 e.preventDefault();e.stopImmediatePropagation();textContext(e.target,{x:e.clientX,y:e.clientY})
},true)
async function ctxAction(op){
 let {el,cm,txt,r,range,start,end}=context43;if(!el?.isConnected)return
 if(r&&doc.rich){
  if(op==='all')return draftText.all()
  const d=draftText.describe(range)
  if(d&&(d.start.i!==d.end.i||op==='paste'||op==='pastePlain')&&op!=='snippet')return draftText.context(op,d)
 }
 let text=txt?txt.value.slice(start,end):cm?cmActive?.state.sliceDoc(cmActive.state.selection.main.from,cmActive.state.selection.main.to):(r&&draftText.describe(range)?.text)??range?.toString()
 function restore(){
 if(cm){cmActive.focus();return}
 draftText.focus(el);if(txt)txt.setSelectionRange(start,end)
 else if(range){let sel=getSelection();sel.removeAllRanges();sel.addRange(range)}
 }
 restore()
 if(op==='all'){if(txt)txt.select();else if(cm)cmActive.dispatch({selection:{anchor:0,head:cmActive.state.doc.length}});else getSelection().selectAllChildren(el);return}
 if(!scene&&op==='snippet'){if(text)api.captureSnippet(text).catch(nativeFailure);return}
 if(op==='snippet'){dialog('加入常用文字片段 · 模擬','<div class="stack">'+F('名稱',T('snippet43',text.slice(0,28)))+F('片段','<textarea id="snippetBody43" rows="6">'+E(text)+'</textarea>')+'</div>',cancel()+primary('storeSnip43','加入','Check'),465,'CopyPlus');return}
 if(op==='copy')return clipboard(text)
 try{
 if(op==='cut')await navigator.clipboard.writeText(text)
 let s=op==='cut'?'':await navigator.clipboard.readText()
 if(!el.isConnected)return;restore()
 if(cm){let sel=cmActive.state.selection.main;cmActive.dispatch({changes:{from:sel.from,to:sel.to,insert:s}})}
 else if(txt){txt.setRangeText(s,start,end,'end');txt.dispatchEvent(new Event('input',{bubbles:true}))}
 else document.execCommand('insertText',false,s)
 }catch{toast('瀏覽器未提供剪貼簿權限，請用鍵盤快捷鍵。','Info')}
}
function extraAction(k,v,a){
 switch(k){
 case 'preset43':preset43(+v);break
 case 'custom43':$('rsize').focus();break
 case 'fast43':$('at').value=dateInput(remNow()+60000*p.quick43);validTime();modeGuard=true;break
 case 'setFast43':hide('setTime43',!$('setTime43').hidden);break
 case 'saveFast43':if($('mins43').checkValidity()&&+val('mins43')){p.quick43=+val('mins43');save();q('[data-a=fast43]').innerHTML=I('Timer')+p.quick43+' 分鐘後';hide('setTime43');act('fast43')}break
 case 'addField43':readSend();sendData.extra43.push(['','']);drawFields43();syncSend43();break
 case 'rmExtra43':readSend();sendData.extra43.splice(+v,1);drawFields43();syncSend43();break
 case 'formatNow':fastFormat();break
 case 'formatMenu43':formatMenu(a);break
 case 'quickFmt':fastFormat(v);break
 case 'fmtMode43':p.fmt43=v;save();mdTools();toast('已改用'+fmt43[v]);break
 case 'compare43':diff43();break
 case 'ctx43':ctxAction(v);break
 case 'snips43':snippetList43();break
 case 'snipUse43':{let s=state.snippets43[+v].text;if(!doc||surface==='ws'||selectMode||isMDPreview)break;if(lim(doc.body+s)){toast('超過正文上限','Info');break}closeDialog();insert(s);break}
 case 'snipCopy43':clipboard(state.snippets43[+v].text);break
 case 'storeSnip43':if(val('snippet43').trim()&&val('snippetBody43').trim()){(state.snippets43??=[]).push({title:val('snippet43'),text:val('snippetBody43')});save();closeDialog();toast('已加入原型的常用文字片段')}break
 default:return false
 }return true
}


function taskField43(id,v,ph,at){return '<textarea rows="1" id="'+id+'" placeholder="'+E(ph)+'" title="Enter 新增下一項，Shift + Enter 換行" '+at+'>'+E(v)+'</textarea>'}


function snippetList43(){
 const items=state.snippets43||[],body=items.map(({title,text},i)=>'<div class="box stack tight"><div class="row"><strong class="grow ellipsis">'+E(title)+'</strong>'+B('snipCopy43:'+i,'Copy','複製','sm')+(surface==='draft'&&doc&&!selectMode&&!isMDPreview?B('snipUse43:'+i,'TextCursorInput','插入正文','sm on'):'')+'</div><div class="snippetText">'+E(text)+'</div></div>').join('')
 dialog('常用文字片段','<div class="stack">'+(body||empty('FileText','尚未加入片段','在草稿中選取一段文字，按滑鼠右鍵並選擇「加入常用文字片段」。'))+'</div>',primary('close','完成'),540,'FileText')
}
