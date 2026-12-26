'use strict';

const langs={auto:'自動偵測',sql:'SQL',plsql:'Oracle PL/SQL',pgsql:'PostgreSQL',mysql:'MySQL',js:'JavaScript',ts:'TypeScript',html:'HTML',css:'CSS',json:'JSON',xml:'XML',yaml:'YAML',py:'Python',csharp:'C#',dart:'Dart',java:'Java',kotlin:'Kotlin',c:'C',cpp:'C++',go:'Go',rs:'Rust',rb:'Ruby',ps1:'PowerShell',sh:'Shell',txt:'純文字'}
const fmtLang=k=>['sql','plsql','pgsql','mysql','js','ts','html','css','json'].includes(k)
function detectLang(s='',filename=''){
 let ext=filename.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1],lang=({pks:'plsql',pkb:'plsql',pls:'plsql',prc:'plsql',trg:'plsql',fnc:'plsql',js:'js',mjs:'js',jsx:'js',cjs:'js',tsx:'ts',kt:'kotlin',cs:'csharp',yml:'yaml',htm:'html',h:'c',svg:'xml'})[ext]||ext
 let v=s.replace(/^\s*--[^\n]*\n/gm,'').trim()
 if((!lang||lang==='sql')&&/^(?:declare|begin|create\s+(?:or replace\s+)?(?:procedure|package|trigger|function))\b/i.test(v))return 'plsql'
 if(Object.hasOwn(langs,lang)&&lang!=='auto')return lang
 if(/^(?:select|insert|update|delete|create|alter|with|merge|drop)\b/i.test(v))return 'sql'
 if(/^[\[{]/.test(v))return 'json'
 if(/^\s*<[?]xml/i.test(v))return 'xml'
 if(/^<[a-z!]/i.test(v))return 'html'
 if(/^(def |from \w+ import |import \w+\s*$)/m.test(v))return 'py'
 if(/^(interface |type |export type )|\b(const|let) \w+\s*:\s*\w+/.test(v))return 'ts'
 if(/^(const |let |function |import |var |async |export |console\.)/.test(v))return 'js'
 if(/^[.#a-z@][^{\n]*\{[^}]*:\s*[^}]+/i.test(v))return 'css'
 if(/^(\$[a-z]+|Get-|Set-)/i.test(v))return 'ps1'
 return 'txt'
}
function autoLang(d=doc){return d.lang&&d.lang!=='auto'?d.lang:detectLang(docText(d),d.title)}
let cmActive=null,fmtJob=null
function mountCode(t){
 let host=document.createElement('div');host.className='codeHost';t.after(host);t.classList.add('codeSource')
 let cm=Ink.mount(host,t.value,autoLang(),{tab:p.tabSize,wrap:p.wrap,lines:p.showLine,fold:p.foldCode,space:p.showSpace,change:(text,sel,change)=>{
 if(!t.isConnected)return
 cmActive=t.cm;t.value=text;t.setSelectionRange(sel.from,sel.to);cursor=+t.dataset.off+sel.head
 if(change){inputText(t);if(!t.isConnected)return
 let msg=$('autoName');if(msg)msg.textContent=langs[autoLang()];if($('formatNow'))$('formatNow').disabled=!fmtLang(autoLang())
 if(doc.lang==='auto'||!doc.lang){let now=autoLang();if(now!==t._lang){clearTimeout(t._deb);t._deb=setTimeout(()=>{if(t.isConnected&&now===autoLang()){let i=cursor;bodyView();locate(i)}},480)}}}
 if($('lineInfo')){$('lineInfo').textContent='行 '+text.slice(0,sel.head).split('\n').length+' · 欄 '+(sel.head-text.lastIndexOf('\n',sel.head-1))+(sel.empty?'':' · 選取 '+(sel.to-sel.from))}}})
 t._lang=autoLang();t.cm=cm;codeViews.push(cm);if(codeViews.length===1)cmActive=cm
}
function codePreview(f,restricted=false,how='inline'){
 let lang=detectLang(f.text,f.name)
 dialog('<span class="ellipsis">'+E(f.name)+'</span>','<div class="stack">'+hint((restricted?'已阻擋系統開啟。':how==='window'?'獨立視窗模擬。':'')+'唯讀預覽 · '+langs[lang]+' · '+(f.partial?'部分內容 · ':scene&&f.size>64000?'僅讀取前 64 KB · ':'')+'不執行檔案，也不會改動原檔。',restricted?'warn':'')+'<div class="codeHost readHost" id="sourceView"></div></div>',B('copyFile:'+f.id,'Copy','複製文字')+B('toCode:'+f.id,'FileCode','編輯副本','outline')+primary('close','完成'),850,'FileCode','readOnly')
 Ink.mount($('sourceView'),f.text,lang,{ro:true})
}
function md(s){return Ink.markdown(s)}
const mdOptions=[['h1','Heading1','一級標題'],['h','Heading2','二級標題'],['h3','Heading3','三級標題'],['bold','Bold','粗體'],['i','Italic','斜體'],['strike','Strikethrough','刪除線'],['list','List','項目清單'],['number','ListOrdered','編號清單'],['check','ListChecks','待辦清單'],['quote','TextQuote','引用'],['code','Code','行內程式碼'],['block','Braces','程式碼區塊'],['link','Link','加入連結'],['table','Table2','加入表格'],['hr','Minus','分隔線'],['clear','RemoveFormatting','清除格式']]
function mdButtons(items){return items.map(([id,ic,t])=>B('mdFormat:'+id,ic,'','sm',t)).join('')}
function prev_mdTools(){
 let m=$('mdTools');if(!m)return;m.innerHTML=''
 m.className=doc.code?'codeBar':''
 hide('mdTools',!doc.code&&(!doc.md||isMDPreview))
 if(doc.code){
 let lang=autoLang();m.innerHTML=B('codeLang','Braces','<span id="autoName">'+langs[lang]+'</span>'+(doc.lang&&doc.lang!=='auto'?'':'<small>自動</small>')+I('ChevronDown',12),'sm muted','切換程式語言')+sep+B('formatNow','WandSparkles','格式化','sm accent',fmtLang(lang)?'先預覽差異，再套用':'此語言僅支援閱讀及編輯','id="formatNow" '+(fmtLang(lang)?'':'disabled'))+B('codeFile','FolderOpen','','sm','讀入程式碼副本')+B('samplesCode','FileCode','','sm','開啟程式碼範例')+'<small id="lineInfo" class="grow ellipsis"></small>'+B('codeOptions','Settings2','','sm','程式碼顯示、縮排與摺疊')
 }else if(doc.md)m.innerHTML=mdButtons(mdOptions)+'<span class="grow"></span>'+B('mdHelp','CircleHelp','語法','sm muted')
}
function prev_showFloat(t){
 requestAnimationFrame(()=>{
 if(!t.isConnected||t!==document.activeElement||!$('veil').hidden)return
 floatM?.remove();if(t.selectionEnd===t.selectionStart)return
 let f=floatM=document.createElement('div');f.id='selTools';f.innerHTML=mdButtons(mdOptions.filter(([k])=>['bold','i','strike','code','link','clear'].includes(k)));document.body.append(f)
 let b=t.getBoundingClientRect(),v=t.value.slice(0,t.selectionStart).split('\n').length-1
 f.style.left=clamp(b.left,8,innerWidth-f.offsetWidth-8)+'px';f.style.top=clamp(b.top+v*parseFloat(getComputedStyle(t).lineHeight)-46,12,innerHeight-65)+'px';f.onpointerdown=e=>e.preventDefault()
 })
}
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#selTools'))floatM?.remove()},true)
$('paper').addEventListener('scroll',()=>floatM?.remove())
function mdAction(k){
 let t=qa('#body .text').reverse().find(x=>+x.dataset.off<=cursor)||q('#body .text')
 if(!t)return
 let a=t.selectionStart,b=t.selectionEnd,off=+t.dataset.off,sub=t.value.slice(a,b),tick=String.fromCharCode(96),newText=''
 if(['h','bold','i','list','quote','code'].includes(k))return applyBasicMarkdown(k)
 if(['number','h1','h3','check'].includes(k)){
 a=t.value.lastIndexOf('\n',a-1)+1;b=t.value.indexOf('\n',b);if(b<0)b=t.value.length
 sub=t.value.slice(a,b)||'清單項目';newText=sub.split('\n').map((x,i)=>({number:(i+1)+'. ',h1:'# ',h3:'### ',check:'- [ ] '})[k]+x.replace(/^#{1,3} /,'')).join('\n')
 }else if(k==='strike')newText='~~'+(sub||'刪除文字')+'~~'
 else if(k==='clear')newText=sub.replace(/^(#+ |> |[-*] (?:\[[ x]\] )?|\d+\. )/gm,'').replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/(?:\*\*?|~~|\x60+)/g,'')
 else if(k==='link')newText='['+(sub||'參考連結')+'](https://example.com)'
 else if(k==='block')newText='\n'+tick.repeat(3)+'js\n'+(sub||'const stop = "鼻頭角";')+'\n'+tick.repeat(3)+'\n'
 else if(k==='hr')newText=sub+'\n\n---\n\n'
 else if(k==='table')newText=sub+'\n\n| 站名 | 時間 |\n| --- | --- |\n| 瑞芳 | 08:40 |\n| 鼻頭角 | 09:20 |\n\n'
 let s=doc.body.slice(0,off+a)+newText+doc.body.slice(off+b);if(lim(s))return toast('超過字數上限。','Info')
 edit(d=>d.body=s);locate(off+a,newText.length)
}
function codeSelection(){
 let v=codeViews.includes(cmActive)?cmActive:codeViews[0],t=qa('.codeSource').find(t=>t.cm===v)
 if(!v||!t)return null
 let a=v.state.selection.main
 return {from:+t.dataset.off+a.from,to:+t.dataset.off+a.to,empty:a.empty}
}
async function formatPreview(selected=false){
 let sel=codeSelection(),lang=autoLang(),src=doc.body,id=doc.id,serial=uid();fmtJob={serial}
 if(!fmtLang(lang))return toast('此語言提供上色與手動縮排。','Info')
 let pieces=[],start=0
 if(selected&&sel&&!sel.empty)pieces=[{from:sel.from,to:sel.to}]
 else{
 selected=false;for(let m of src.matchAll(refsFor(doc))){pieces.push({from:start,to:m.index});start=m.index+m[0].length}pieces.push({from:start,to:src.length})}
 let ranges=pieces.filter(o=>src.slice(o.from,o.to).trim())
 if(!ranges.length)return toast('請先輸入程式碼。','Info')
 dialog('格式化預覽 <small>· '+langs[lang]+' · '+(selected?'選取範圍':'全文')+'</small>','<div class="stack" id="compareBody">'+hint('正在本機分析文字…')+'</div>',cancel()+primary('applyFmt','套用格式','Check',true),1110,'GitCompare','formatCompare')
 const host=$('compareBody')
 try{
 let out=src
 for(let z of [...ranges].reverse()){
 let before=src.slice(z.from,z.to)
 let after=await Ink.formatCode(before,lang,p.tabSize)
 if(fmtJob?.serial!==serial||host!==$('compareBody'))return
 z.old=before;z.next=after;out=out.slice(0,z.from)+after+out.slice(z.to)
 }
 if(lim(out))throw Error('排版後字數超過上限，請減少內容。')
 let one=ranges.map(o=>o.old).join('\n\n'),two=ranges.map(o=>o.next).join('\n\n'),same=one===two
 fmtJob={serial,out,id,src}
 host.innerHTML='<div class="row">'+tag(langs[lang],0)+tag('縮排 '+p.tabSize+' 格',2)+'<span class="grow"></span><small>字數變化 '+(two.length-one.length>0?'+':'')+(two.length-one.length)+'</small></div><div class="fmtPair">'+[['原始內容',one,'fmtOld'],['格式化後',two,'fmtNew']].map(([h,s,k])=>'<div><div class="between"><strong>'+h+'</strong><small>'+s.split('\n').length+' 行</small></div><div class="codeHost" id="'+k+'"></div></div>').join('')+'</div>'+hint(same?'這段程式碼已符合格式。':'請檢查標示的變更行。套用後可按 Ctrl+Z 復原。'+(lang.endsWith('sql')?' SQL 僅作排版，請核對方言、註解及分隔符。':''),same?'':'ok')
 let panes=[$('fmtOld'),$('fmtNew')],lines=[one.split('\n'),two.split('\n')]
 panes.forEach((x,i)=>Ink.mount(x,i?two:one,lang,{ro:true,fold:false,tab:p.tabSize,compare:new Set(lines[1-i]),css:i?'newLine':'oldLine'}))
 q('[data-a=applyFmt]').disabled=same
 }catch(err){if(host!==$('compareBody'))return;host.innerHTML=hint('無法完成格式化。原始內容已保留，請檢查語法或切換程式語言。','warn')+'<pre class="diff">'+E(String(err.message).slice(0,500))+'</pre>'}
}
function switchCode(s,lang,name){
 if(!scene)return openCodeCopy(s,lang,name)
 if(p.limit&&s.length>p.limit)return toast('檔案內容超出文字上限。','Info')
 closeDialog();addDoc(blank({body:s,title:name,code:true,lang:lang||'auto',tags:['開發']}))
}
function importCode(){
 let input=document.createElement('input');input.type='file';input.accept='.txt,.sql,.pls,.pkb,.pks,.plsql,.js,.ts,.html,.css,.json,.xml,.py,.dart,.cs,.csx,.yaml,.yml,.rs,.go,.cpp,.kt,.java,.ps1,.sh,.rb,.tsx,.jsx,.c,.prc,.fnc,.trg,.mjs'
 let b=state
 input.onchange=async()=>{let f=input.files[0];if(!f||b!==state)return;if(f.size>512000)return toast('檔案過大，請分段讀入文字。','Info')
 try{let s=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());if(/\0/.test(s))throw Error();if(state===b)switchCode(s,'auto',f.name)}catch{toast('請選擇 UTF-8 文字檔。','Info')}}
 input.click()
}
function textAction(k,v,a,f){
 let cm=cmActive
 switch(k){
 case 'toCode':if(f&&f.text!==undefined)switchCode(f.text,detectLang(f.text,f.name),f.name+(f.partial?' · 部分內容':scene&&f.size>64000?' · 前 64 KB':''));break
 case 'codeFile':importCode();break
 case 'codeLang':menuFor(a,langs,doc.lang||'auto','lang42','程式語言');break
 case 'lang42':edit(d=>d.lang=v);break
 case 'samplesCode':menu(a,'建立獨立範例',Object.keys(samples42).map(k=>['newSample:'+k,'FileCode',langs[k]]));break
 case 'newSample':switchCode(samples42[v],v,'沿海筆記.'+v);break
 case 'fmtOnly':formatPreview(v==='sel');break
 case 'formatNow':if(codeSelection()?.empty===false)menu(a,'格式化',[['fmtOnly:sel','TextSelect','選取部分'],['fmtOnly:all','FileCode','完整正文']]);else formatPreview();break
 case 'applyFmt':if(fmtJob&&doc.id===fmtJob.id&&doc.body===fmtJob.src&&fmtJob.out!=null){let out=fmtJob.out;closeDialog();edit(d=>d.body=out);toast('格式已套用到草稿','Check',B('undo','Undo2','復原','sm on'))}else toast('草稿已改變，請重新預覽。','Info');break
 case 'codeOptions':menu(a,'程式碼顯示',[['reading','CaseSensitive','字型與字級'],...Object.entries({showLine:'行號',foldCode:'顯示摺疊控制',showSpace:'顯示空白字元',wrap:'自動換行'}).map(([k,t])=>['codePref:'+k,p[k]?'Check':'',t]),['indent','IndentIncrease','縮排 '+p.tabSize+' 格','›'],'-',['foldCodeNow','ChevronsDownUp','摺疊全部'],['expandCodeNow','ChevronsUpDown','展開全部'],['goLine','Locate','跳至指定行','Ctrl+G'],['codeFile','FileInput','從檔案讀入副本…']]);break
 case 'codePref':p[v]=!p[v];bodyView();save();break
 case 'indent':menu(a,'縮排空格數',[2,4,8].map(z=>['setIndent:'+z,z===p.tabSize?'Check':'',z+' 格']));break
 case 'setIndent':p.tabSize=+v;bodyView();save();break
 case 'foldCodeNow':case 'expandCodeNow':codeViews.forEach(k==='foldCodeNow'?Ink.foldAll:Ink.unfoldAll);break
 case 'goLine':if(cm)Ink.gotoLine(cm);break
 default:return false
 }return true
}
document.addEventListener('keydown',e=>{if($('veil').hidden&&doc?.code&&e.ctrlKey&&e.shiftKey&&e.key.toLowerCase()==='f'&&p.shortcuts){e.preventDefault();act('formatNow',q('[data-a=formatNow]'))}},true)
