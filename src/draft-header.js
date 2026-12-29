'use strict';
// v1.214.6 • All surfaces share a single catalogue and command routing.
const prior45=new Set(guides.map(s=>s.id)),listLimit45=new WeakMap()
const groups45=studioPages.menuGroups
let navTask45,navId45=0,visit45=new Set(),history45=[],before45=null,lastPos45={},labMode45='auto',fired45=false
function moreRows45(){
 let listEl=$('list');if(!listEl||!q('.moreRows45'))return
 let at=listEl.scrollTop;listLimit45.set(state,qa('#list [data-note]').length+12);list();listEl.scrollTop=at
}
function topbar(){
 prev_topbar()
 let single=surface==='draft'&&(scene?p.win43:!inMain43),nav=p.hideQuick45?[]:navSet44(),brand=q('#top .brand').outerHTML
 let navs=nav.map(k=>B(navId44(k),pages44[k][0],E(pages44[k][1]),'sm '+(surface===k?'on':''),pages44[k][1],'data-page44="'+k+'" '+(surface===k?'aria-current="page"':''))).join('')
 let before=single?'':B('nav43:more','Menu44','','compact43 navAll44','全部功能','aria-expanded="false" aria-haspopup="menu"')
 let main=single?'<div class="grow"></div>'+B('nav43:draft','Dock44','<span class="hideS">移回主程式</span>','sm dock44','移回主程式編輯'):'<nav class="nav43 bar44" aria-label="快捷導覽">'+navs+'</nav><div class="grow"></div>'+B('nav43:more','ChevronDown','<span>更多</span>','sm gray43 more44','更多頁面','aria-expanded="false" aria-haspopup="menu"')+B('custom44','SlidersHorizontal','','tune44','自訂快捷導覽')+sep+B('sync44','RefreshCw','<span>共享與同步</span>','sm sync44','共享與同步')+B('history45','History','','wsClock44','最近開啟')
 html('top',before+brand+main+B('new','Plus','','newIcon','新增草稿（Ctrl+N）','id="newTop" hidden')+B('helpMenu','CircleHelp','','help45','說明與情境導覽（F1）')+B('theme',p.theme==='light'?'Sun':p.theme==='dark'?'Moon':'Palette','','theme45','外觀主題')+B('prefs45','Settings','','prefs45','設定')+B('focus',focus&&surface==='draft'?'Minimize':'Maximize','','focus45',surface==='draft'?'專注模式（F9）':surface==='tags'?'切換標籤總覽':surface==='ws'?'切換資料表側欄':'切換緊湊檢視'))
 let ver=q('#top .version');ver.tabIndex=0;ver.setAttribute('role','button');ver.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();about()}}
 if(back44&&surface!=='tags')$('newTop').insertAdjacentHTML('beforebegin',B('restoreTags44','Reply','<span class="hideS">返回標籤</span>','sm on','返回標籤管理'))
 document.body.classList.toggle('stand43',!!single);document.body.dataset.page44=surface
 $('all45')?.remove()
 if(p.all45&&!single)$('top').insertAdjacentHTML('afterend','<div class="all45" id="all45"><nav>'+groups45.flatMap(([_,ks])=>ks).map(k=>B(navId44(k),pages44[k][0],pages44[k][1],'sm '+(surface===k?'on':''))).join('')+'</nav>'+B('all45','X','','sm','收合原有功能列')+'</div>')
 fit44()
 mountDensity45()
}
function fit44(){
 let nav=q('#top .bar44');if(!nav)return
 let room=nav.clientWidth-parseFloat(getComputedStyle(nav).paddingLeft)-2,used=0,cut=false
 for(let b of nav.children)b.hidden=false
 let widths=Array.from(nav.children,b=>b.getBoundingClientRect().width),gap=parseFloat(getComputedStyle(nav).columnGap)||4
 Array.from(nav.children).forEach((b,i)=>{used+=widths[i]+(i?gap:0);cut=cut||used>room||room<=0;b.hidden=cut})
 let current=q('#top nav [aria-current]:not([hidden])')
 q('#top .more44')?.classList.toggle('on',!current)
}
function more44(anchor){
 let a=anchor?.offsetWidth?anchor:q('#top .more44')?.offsetWidth?q('#top .more44'):q('#top .navAll44')||$('top')
 let all=a.matches('.navAll44'),visible=all?[]:qa('#top [data-page44]:not([hidden])').map(x=>x.dataset.page44),pins=navSet44()
 let overflow=pins.filter(k=>k!=='draft'&&!visible.includes(k))
 const h=[],heads=[]
 function group(label,rows){if(!rows.length)return;if(h.length)h.push('-');heads.push([h.filter(x=>x!=='-').length,label]);h.push(...rows)}
 function row(k){return [navId44(k),...pages44[k],surface===k?'目前頁面':pins.includes(k)?'已固定':'',surface===k?'on':'']}
 group('快捷導覽',[['custom44','SlidersHorizontal','自訂快捷導覽']])
 group('常用頁面',overflow.map(row))
 for(let [label,keys] of groups45){
 let entries=keys.filter(k=>k==='draft'||!pins.includes(k)).map(row)
 if(label==='資料與筆記')entries.splice(entries.findIndex(r=>r[0]===navId44('draft'))+1,0,['nav43:win','ExternalLink','在獨立視窗開啟草稿'])
 if(label==='系統'){
 entries.push(['all45','PanelsTopLeft',p.all45?'收合原有功能列':'展開原有功能列'])
 if(innerWidth<=730||$('app').clientWidth<=730)entries.push(['sync44','RefreshCw','共享與同步'],['history45','History','最近開啟'])
 if(innerWidth<=520)entries.push(['theme','Palette','外觀主題'],['guide','Compass','情境導覽','F1'])
 }
 group(label,entries)
 }
 menu(a,'',h)
 let m=$('menu');m.classList.add('menu45')
 for(let [i,title] of heads)qa('.menuitem',m)[i]?.insertAdjacentHTML('beforebegin','<div class="group45">'+E(title)+'</div>')
 let b=a.getBoundingClientRect(),y=b.bottom+6
 m.style.maxHeight=Math.max(90,innerHeight-y-10)+'px'
 m.style.left=clamp(all?b.left:b.right-m.offsetWidth,8,innerWidth-m.offsetWidth-8)+'px'
 m.style.top=y+'px';m.scrollTop=0;a.setAttribute('aria-expanded','true')
}
function historyMenu45(a){
 const arr=[...new Set([surface,...history45,'draft','ws','tags'])].filter(k=>pages44[k]).slice(0,8)
 menu(a,'最近開啟',arr.map(k=>[navId44(k),...pages44[k],surface===k?'目前頁面':'']).concat(['-',[ 'clearHist45','Trash2','清除最近紀錄']]))
}
function prefs45(){
 dialog('設定','<div class="stack prefs45box"><div class="box tight stack"><strong>導覽與顯示</strong>'+B('custom44','SlidersHorizontal','自訂快捷導覽','outline')+B('lab45','Clock3','首次載入體驗','outline')+B('theme','Palette','外觀主題 · '+themes[p.theme],'outline')+'</div><div class="box tight stack"><strong>模組設定</strong>'+B('draftPref45','NotebookPen','草稿設定','outline')+B('canvasPref45','PanelsTopLeft','自由畫布輸出','outline')+B('workPref45','Stack','資料工作區 · 表格設定','outline')+B('tagPref45','Tags','標籤檢視設定','outline')+'</div>'+(scene?'':B('globalSettings45','Settings','主程式設定','outline'))+B('about','Info','版本及使用說明','sm accent')+'</div>',primary('close','完成'),430,'Settings')
}
function loadingLab45(){
 dialog('首次載入體驗','<div class="stack">'+hint('選擇頁面後，原畫面會保留到新頁就緒。慢速時可取消，也可以直接切換至其他頁面。')+
 F('開啟頁面',S('dest45',{draft:'草稿筆記',tags:'標籤管理',ws:'資料工作區'},surface==='tags'?'draft':'tags'))+
 F('模擬載入',S('lag45',{auto:'一般 · 使用快取',fast:'快速 · 80 毫秒',slow:'慢速 · 2.4 秒',fail:'首次失敗 · 可重試'},labMode45))+
 '<div class="box stack tight"><strong>已準備的資源</strong>'+meta([['頁面',Array.from(visit45).map(x=>pages44[x]?.[1]).filter(Boolean).join('、')||'尚無'],['Markdown 與程式碼',window.draftToolsLoaded?'已載入':'使用時載入'],['ZIP 引擎','由主程序按需載入'],['圖片文字辨識','選擇辨識後才啟動'],['草稿清單',qa('#list [data-note]').length+' / '+docs().length+' 筆已呈現']])+'</div><small>延遲只用於這一次模擬，與真實裝置效能無關。</small></div>',B('coldReset45','RotateCcw','清除頁面快取','sm')+'<span class="grow"></span>'+cancel()+primary('start45','開啟','ArrowRight'),470,'Clock3')
}
function wait45(k,token){
 $('app').setAttribute('aria-busy','true')
 const stop=window.draftLoading.begin(document,pages44[k][1],()=>{
  if(token!==navId45)return
  html('load45','<i></i><span>正在開啟'+pages44[k][1]+'…</span>'+B('cancel45','X','取消','sm'))
  hide('load45',false)
 })
 return {stop}
}
function stop45(){
 navId45++
 if(navTask45){navTask45.cancel?.();navTask45.stop();clearTimeout(navTask45.run);navTask45=null}
 hide('load45');$('app').removeAttribute('aria-busy')
}
function fail45(k){
 stop45()
 html('load45',I('CircleAlert')+'<span>'+pages44[k][1]+'暫時無法開啟</span>'+B('retry45:'+k,'RefreshCw','重試','sm on')+X('cancel45'))
 hide('load45',false)
}
function route45(k,mode='auto'){
 if(!Object.hasOwn(pages44,k))return
 stop45();closeMenu()
 if(surface==='draft'&&conflict&&k!=='draft')return showConflict()
 if(k==='prefs')return prefs45()
 if(k==='calendar')return act('remList')
 if(!scene)return nativeRoute45(k)
 if(!$('veil').hidden)closeDialog()
 let from=surface,token=navId45,retained=state,ms=mode==='slow'?2400:mode==='fail'?620:mode==='fast'?80:visit45.has(k)?0:50
 if(k===surface&&mode==='auto'&&!(k==='draft'&&p.win43))return
 let valid=()=>navId45===token&&retained===state
 function apply(){
 if(!valid())return
 if(!$('veil').hidden){stop45();return}
 if(mode==='fail')return fail45(k)
 stop45()
 if(from==='draft'){lastPos45.draft={scroll:$('paper').scrollTop,left:$('list')?.scrollTop||0};floatM?.remove()}
 if(from==='ws')lastPos45.ws=$('cards43')?.scrollTop||0
 if(from==='tags')lastPos45.tags=$('tagList44')?.scrollTop||0
 history45=[from,...history45.filter(x=>x!==from)].slice(0,8)
 overlay='';focus=false
 if(k==='draft'){
 nav44('draft');if(lastPos45.draft){$('paper').scrollTop=lastPos45.draft.scroll;if($('list'))$('list').scrollTop=lastPos45.draft.left}
 reflow()
 }else if(k==='ws'){showWorkspace();if($('cards43'))$('cards43').scrollTop=lastPos45.ws||0}
 else if(k==='tags'){tagLibrary(!visit45.has('tags'));$('tagList44').scrollTop=lastPos45.tags||0}
 else page45(k)
 visit45.add(k)
 }
 if(!ms)return apply()
 navTask45=wait45(k,token)
 navTask45.run=setTimeout(apply,ms)
}
function resetDemo45(){
 let app=$('app')
 if(app.dataset.target45){
  delete app.dataset.target45;app.style.removeProperty('zoom');app.style.removeProperty('height')
  app.classList.remove('small45screen','tiny45screen')
  document.documentElement.style.removeProperty('--mag45')
 }
 stop45();clearTimeout(artTimer45);artMemo45=null
 if(!scene)before45={visit45,history45,lastPos45,hub45state}
 visit45=new Set(['draft']);history45=[];lastPos45={};hub45state={};hide('hub45')
}
function restoreDemo45(){
 if(before45){({visit45,history45,lastPos45,hub45state}=before45);before45=null}
}
function nativeRoute45(k){
 if(!studioPages.keys.includes(k))return
 if(k===surface&&inMain43)return
 if(!$('veil').hidden)closeDialog()
 history45=[surface,...history45.filter(x=>x!==surface)].slice(0,8)
 if(k==='tags')return openNativeTags46()
 if(k==='draft')return nativeAction43('nav43','draft')
 return navigateNative43(k==='tools'?studioPages.preferredTool(localStorage):k)
}
async function openNativeTags46(){
 if(nativeBusy||initializing||closing)return
 const token=navId45,source=state
 const valid=()=>token===navId45&&!scene&&state===source&&!closing
 navTask45=wait45('tags',token)
 try{
  // Preserve the save/conflict barrier before reading associations.
  // Only lock the editor so Escape and the Cancel control remain available.
  const cancelled=new Promise(resolve=>{navTask45.cancel=()=>resolve(null)})
  rememberPlace46()
  let failed=false
  await runNative(async()=>{
   if(!valid())return
   try{
    if(!await refreshLinks43(valid,cancelled)||!valid())return
    t44.undo=null;tagLibrary(!tagPlace46)
   }catch(e){failed=true}
  },true,$('app'))
  if(failed&&valid())return fail45('tags')
  if(valid()&&surface==='tags')restorePlace46()
 }catch(e){if(valid())fail45('tags')}
 finally{if(valid())stop45()}
}
function action45(k,v,i,a,f){
 if(k==='library43'&&!$('tagInput')&&$('veil').hidden&&a instanceof Element&&a.closest('#app')&&surface!=='tags'){route45('tags');return true}
 if(k==='nav43'&&v!=='more'){stop45();visit45.add('draft')}
 if(k==='artApply'||k==='artPNG'){
 if($('artCanvas')&&!boardState.items.length){toast('加入圖層後即可輸出。','Info');return true}
 if($('artCanvas')&&boardState.items.some(z=>z.kind==='image'&&!boardMedia[z.src])){toast('正在準備圖片，請稍後再試。','Info');return true}
 if($('artCanvas')&&boardState.items.length){const o=output45(boardState);if(!o.ink&&boardState.output45.mode!=='full'){toast('畫布沒有可見內容。','Info');return true}
 if(scene&&(k==='artPNG'||artId||val('out44')==='png'||doc.files.length<48))commitPref45()}
 }
 if(canvasAction45(k,v,a))return true
 switch(k){
 case 'to45':route45(v);break
 case 'lab45':loadingLab45();break
 case 'start45':{
  const t=val('dest45'),mode=labMode45=val('lag45');closeDialog()
  if(scene)route45(t,mode)
  else go(guides.find(g=>g.id==='X03D')).then(()=>{if(scene?.id==='X03D'){closeDialog();route45(t,mode)}})
  break
 }
 case 'retry45':route45(v,'fast');break
 case 'cancel45':stop45();break
 case 'coldReset45':visit45.clear();loadingLab45();break
 case 'tour45':go(guides.find(z=>z.id==='X13A'));break
 case 'history45':historyMenu45(a);break
 case 'clearHist45':history45=[];toast('已清除最近開啟紀錄');break
 case 'all45':p.all45=!p.all45;topbar();layout();save();break
 case 'prefs45':prefs45();break
 case 'globalSettings45':closeDialog();if(scene)page45('prefs');else navigateNative43('prefs');break
 case 'draftPref45':settings();break
 case 'tagPref45':closeDialog();if(scene||surface==='tags'){tagLibrary(false);tagView44()}else runNative(async()=>{await refreshLinks43();tagLibrary(false);tagView44()});break
 case 'workPref45':closeDialog();if(scene){showWorkspace();wsSettings44()}else navigateNative43('tableSettings');break
 case 'sync44':if(scene)return false;navigateNative43('share');break
 case 'focus':if(surface==='ws'){act('railWork44');break}if(!$('hub45').hidden){$('hub45').classList.toggle('dense45');break}return false
 case 'plainMore45':menu(a,'純文字工具',[['markdown','FileCode','切換至 Markdown'],['insertGrid43','Table2','插入表格'],['reading','CaseSensitive','字型與閱讀版面'],['tool43','SlidersHorizontal','工具列與新草稿']]);break
 case 'nextRows45':moreRows45();break
 case 'setTheme':if($('lag45')||q('.prefs45box'))closeDialog();return false
 default:return !!scene&&pageAction45(k,v,i,a)
 }
 return true
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&(navTask45||!$('load45').hidden)&&$('veil').hidden&&$('menu').hidden){e.stopImmediatePropagation();e.preventDefault();stop45()}},true)
window.addEventListener('resize',()=>{if($('mag45')&&scene?.id?.startsWith('X25'))density45(+val('mag45'));if(!$('menu').hidden&&$('menu').classList.contains('menu45'))closeMenu();if($('artCanvas'))queuePreview45()})
