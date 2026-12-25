'use strict';

// v4 · local draft and workspace surfaces
const prior43=new Set(guides.map(x=>x.id)),modes43={rich:'格式化文字',plain:'純文字',markdown:'Markdown',code:'程式碼'},bars43={auto:'自動顯示',pin:'永遠顯示',float:'選取時浮動',off:'隱藏'},fmt43={smart:'智慧格式化',review:'每次預覽',direct:'直接格式化'}
Object.assign(defaults,{new43:'plain',bar43:'auto',fmt43:'smart',image43:'select',quick43:30,pin43:true,win43:false})
Object.assign(icons,{Underline:'<path d="M5 3v8a7 7 0 0 0 14 0V3M4 22h16"/>',Marker:'<path d="m9 13 7-10 5 4-8 10-4-4Zm-1 2-4 5h6l1-2M3 22h18"/>',SelectBox:'<path d="M8 3H4v4M4 10v4m0 3v4h4m3 0h3m3 0h4v-4m0-3v-4m0-3V3h-4m-3 0h-3"/><path d="m10 9 7 4-3 1-1 3Z"/>',Star:'<path d="m12 2 3 6.6 7 .8-5.1 5 1.2 7.2L12 18l-6.1 3.6 1.2-7.2L2 9.4l7-.8Z"/>',Stack:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 9v12"/>'})
let surface='draft',lastSurface='draft',winState,lastCursor,editRange=null,toolRange=null,wsFiles=null,wsItem=0,wsTab='all',wsLayout='grid',wsSheet='travel',wsSort=false,wsDetails=true,wsQuery='',selectMode=false,picks=new Set,lead=-1,stash=[],artMany=new Set,activeImg='',recentChange=null,gridCell=null,tableDraft=null,tagScope='all',tagQuery='',tagPick=null,tagFocus=null
const activeFiles=()=>(scene||window.draftAPI.gallery)&&wsFiles||doc?.files||[]
const tripRows=[['時間','停靠地點','拍攝重點'],['08:40','瑞芳車站','搭乘海岸線列車'],['09:20','鼻頭角步道','燈塔與海灣全景'],['16:30','南雅奇岩','日落前的岩層光影']]
function coast43(d){
 d.rich=true;d.md=d.code=false;d.body='從瑞芳出發，沿著海岸追一段山海交會的風景。'+marker('cape')+marker('rail')+'沿途拍攝計畫\n'+asPipe(tripRows)+'\n回程前記得確認末班車時間。'
 d.marks=[{s:'沿途拍攝計畫',block:'h2'},{s:'從瑞芳出發，沿著海岸追一段山海交會的風景。',html:'從<b>瑞芳</b>出發，沿著海岸追一段山海交會的風景。'}]
 d.views={cape_1:{w:48,group:'coast',even:2},rail_1:{w:48,group:'coast',even:2}}
}
function seed(){
 let s=prev_seed()

 s.tags43=[['旅行','global',0],['攝影','global',1],['工作','global',2],['待整理','draft',3],['常用工具','fav',1],['客戶','workspace',2],['最近修改','track',0],['旅行','workspace',3],['工作','draft',0]].map(([name,scope,color])=>({name,scope,color,id:uid()}))
 s.other43=[{name:'取景參考資料夾',scope:'fav',tags:['攝影','常用工具']},{name:'近七日更新的圖片',scope:'track',tags:['最近修改','攝影']}]
 s.library43=[{title:'東北角沿線取景',table:tables.travel.name,sheet:'travel',when:Date.now(),body:'沿海步道踏查，整理交通與拍攝參考。',values:{行程名稱:'東北角一日散策',出發日期:'2026-12-26',行程狀態:'待處理'},tags:['旅行','攝影'],media:[newImage('light','wslight'),newImage('rail','wsrail'),newImage('time','wstime'),sample('file')],id:'trip1'},{id:'trip2',title:'海岸線接駁班次',sheet:'travel',table:tables.travel.name,body:'搭乘週末接駁車，出發前再次核對班次。',values:{行程狀態:'已確認'},tags:['旅行'],when:Date.now()-864e5,media:[newImage('time','wst2')]},{id:'study',title:'秋季攝影選集',sheet:'project',table:tables.project.name,body:'整理展覽拍攝清單。',values:{負責人:'策展組'},tags:['攝影'],when:Date.now()-1728e5,media:[newImage('rail','wsrail2')]}]
 return s
}
function topbar(){
 prev_topbar()
 const single=scene?p.win43:!inMain43,nav=single?B('nav43:draft','Reply','返回主程式','sm on'):((p.pin43||surface==='draft'?B('nav43:draft','NotebookPen','草稿筆記','sm '+(surface==='draft'?'on':'')):'')+B('nav43:ws','Stack','資料工作區','sm '+(surface==='ws'?'on':''))+B('library43','Tags','標籤管理','sm navAux')+B('nav43:more','ChevronDown','更多','sm gray43'))
 q('#top .brand').insertAdjacentHTML('afterend','<nav class="nav43">'+nav+'</nav>'+B('nav43:more','LayoutGrid','','compact43','切換模組與視窗'))
 $('newTop').insertAdjacentHTML('beforebegin',(surface==='draft'&&!single?B('nav43:win','ExternalLink','','hideS','在獨立視窗開啟'):'')+B('guide','Compass','<span>情境導覽</span>','sm guide43','情境導覽 F1')+sep)
 document.body.classList.toggle('stand43',!!single)
}
function guide(keep=false){
 prev_guide(keep)
 q('#guideList').setAttribute('aria-label','可實際操作的獨立範例')
 q('#heading small').textContent=' · v4　'+guides.length+' 個情境 · 方案 C+ 延伸設計 · DS 方案 B'
}
function keys(){prev_keys();q('#dc').insertAdjacentHTML('afterbegin','<div class="box stack tight"><strong>進階編輯</strong>'+meta([['選取元件','Ctrl 點選／Shift 範圍'],['顯示圖片','選取後按空白鍵'],['複製選取元件','Ctrl + D'],['選取文字粗體','Ctrl + B（格式化文字）'],['表格切換儲存格','Tab／Shift + Tab'],['格式化程式碼','Ctrl + Shift + F']])+'</div>')}
function resetLocal(){
 picks.clear();selectMode=false;lead=-1;activeImg='';editRange=null;gridCell=null;floatM?.remove();artMany.clear()
}
function enterScene(s){
 if(!scene){lastSurface=surface;winState={wsItem,wsTab,wsLayout,wsSheet,wsQuery,wsDetails,wsSort,stash,recentChange,tagScope,tagQuery}}
 resetLocal();wsFiles=null;surface='draft';wsItem=0;wsTab='all';wsLayout='grid';wsSheet='travel';wsDetails=true;wsQuery=tagQuery='';wsSort=false;stash=[];recentChange=null;tagScope='all'
 hide('ws43');hide('frame',false);baseEnterScene(s)
 if(!s&&winState){({wsItem,wsTab,wsLayout,wsSheet,wsQuery,wsDetails,wsSort,stash,recentChange,tagScope,tagQuery}=winState);if(lastSurface==='ws')showWorkspace();winState=null}
}
function switchDraft(id,clean=false){resetLocal();return prev_switchDraft(id,clean)}
function addDoc(d){let m=p.md?'markdown':p.new43;prev_addDoc(d||blank({rich:m==='rich',md:m==='markdown',code:m==='code'}));if(doc?.rich)locate(0)}
function undo(dir){resetLocal();prev_undo(dir)}
function settings(which='editor',keep=false){
 prev_settings(which,keep)
 if(which==='editor'){
 let ph=$('pref-md')?.parentElement;if(ph){ph.outerHTML=F('新草稿預設格式',S('pref-new43',modes43,tmpPrefs.md?'markdown':tmpPrefs.new43))+F('編輯工具列',S('pref-bar43',bars43,tmpPrefs.bar43))+F('程式碼格式化',S('pref-fmt43',fmt43,tmpPrefs.fmt43))+F('正文圖片操作',S('pref-image43',{select:'單擊選取，雙擊預覽',open:'單擊預覽'},tmpPrefs.image43));tmpPrefs.md=false}
 }
 if(which==='files')q('#dc .stack').insertAdjacentHTML('beforeend',C('pref-readClose','點擊遮罩關閉唯讀預覽（跨模組）',tmpPrefs.readClose))
 if(which==='layout')q('#dc .stack').insertAdjacentHTML('beforeend',C('pref-pin43','固定草稿筆記於主程式導覽列',tmpPrefs.pin43))
}
function toolOptions(){
 dialog('編輯工具列與新草稿','<div class="stack">'+F('新草稿預設格式',S('new43',modes43,p.md?'markdown':p.new43),'只影響之後新增的草稿。')+F('編輯工具列',S('bar43',bars43,p.bar43),'選取時浮動適用於格式化文字及 Markdown。程式碼保留語言工具。')+F('正文圖片操作',S('image43',{select:'單擊選取，雙擊預覽',open:'單擊預覽'},p.image43))+F('程式碼格式化',S('fmt43',fmt43,p.fmt43))+C('read43','點擊遮罩關閉跨模組唯讀預覽',p.readClose)+C('pinnav43','固定草稿筆記於主程式導覽列',p.pin43)+'</div>',cancel()+primary('apply43','套用','Check'),470,'SlidersHorizontal')
}
function v4Action(k,v,i,a,f){
 if(!scene&&nativeAction43(k,v,a))return true
 switch(k){
 case 'tool43':toolOptions();break
 case 'apply43':Object.assign(p,{new43:val('new43'),md:false,bar43:val('bar43'),image43:val('image43'),fmt43:val('fmt43'),pin43:checked('pinnav43'),readClose:checked('read43')});closeDialog();render(true);save();toast('已更新編輯偏好');break
 case 'nav43':
 if(v==='more'){menu(a,'切換與顯示',[['nav43:draft','NotebookPen','草稿筆記'],['nav43:ws','Stack','資料工作區'],['library43','Tags','標籤管理'],['snips43','Text','常用文字片段'],['nav43:win','ExternalLink','獨立視窗'],['pinNav43',p.pin43?'Check':'Pin','固定草稿筆記'],['guide','Compass','情境導覽','F1'],['tool43','SlidersHorizontal','編輯偏好'],['about','Info','原型說明']]);break}
 if(v==='ws'){showWorkspace();break}
 hide('ws43');hide('frame',false);surface='draft';wsFiles=null;p.win43=v==='win';topbar();layout();status();save();if(lastCursor?.isConnected)lastCursor.focus({preventScroll:true});if(p.win43)toast('模擬獨立視窗 · 繼續編輯同一份草稿','ExternalLink');break
 case 'pinNav43':p.pin43=!p.pin43;topbar();save();toast(p.pin43?'已固定草稿筆記':'可從「更多」開啟草稿');break
 default:return editorAction(k,v,a,f)||tableAction(k,v,a)||selectAction(k,v,a)||extraAction(k,v,a)||workspaceAction(k,v,a,f)
 }
 return true
}
document.addEventListener('focusin',e=>{if(e.target.closest('#body,#title'))lastCursor=e.target})
