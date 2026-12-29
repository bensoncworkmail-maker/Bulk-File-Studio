'use strict';
let draftVersionLabel='';
const $=id=>document.getElementById(id),q=(s,r=document)=>r.querySelector(s),qa=(s,r=document)=>Array.from(r.querySelectorAll(s)),E=v=>String(v??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k])),uid=()=>Math.random().toString(36).slice(2,11),copy=v=>structuredClone(v),val=id=>$(id)?.value||'',checked=id=>!!$(id)?.checked,hide=(id,bool=true)=>$(id).hidden=bool,html=(id,h)=>$(id).innerHTML=h,clamp=(n,l,h)=>Math.min(h,Math.max(l,n)),fmt=n=>n.toLocaleString('en-US'),mb=n=>n>1048576?(n/1048576).toFixed(1)+' MB':Math.ceil(n/1024)+' KB',pad=n=>String(n).padStart(2,'0'),dt=(v,full=false)=>{let d=new Date(v);return (full?d.getFullYear()+'/':'')+(d.getMonth()+1)+'/'+d.getDate()+' '+pad(d.getHours())+':'+pad(d.getMinutes())},dateInput=(v=Date.now())=>{let d=new Date(v);return new Date(d-d.getTimezoneOffset()*60000).toISOString().slice(0,16)}
function I(name,w=17){if(!name)return '';if(!icons[name])console.warn('icon '+name);return '<svg width="'+w+'" height="'+w+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" >'+(icons[name]||icons.File)+'</svg>'}
function B(a,ic,t='',cls='',title='',extra=''){return '<button type="button" data-a="'+E(a)+'" class="'+(t?'':'btn ')+cls+'" '+(title?'title="'+E(title)+'" aria-label="'+E(title)+'"':'')+' '+extra+'>'+I(ic)+t+'</button>'}
const X=(a='close',t='關閉')=>B(a,'X','','',t),sep='<i class="sep"></i>',C=(id,txt,on=false)=>'<label class="check"><input id="'+id+'" type="checkbox" '+(on?'checked':'')+'>'+txt+'</label>',F=(label,ctrl,cap='')=>'<label class="field"><span>'+label+'</span>'+ctrl+(cap?'<small>'+cap+'</small>':'')+'</label>',O=(items,x)=>Object.entries(items).map(([k,v])=>'<option value="'+E(k)+'" '+(k==x?'selected':'')+'>'+E(v)+'</option>').join(''),S=(id,items,x,attr='')=>'<select id="'+id+'" '+attr+'>'+O(items,x)+'</select>',T=(id,v='',ph='',at='')=>'<input type="text" id="'+id+'" placeholder="'+E(ph)+'" value="'+E(v)+'" '+at+'>',hint=(t,cls='')=>'<div class="hint '+cls+'">'+t+'</div>',meta=entries=>'<div class="gridmeta">'+entries.map(([k,v])=>'<span>'+k+'</span><span>'+v+'</span>').join('')+'</div>',empty=(ic,head,desc='',b='')=>'<div class="empty">'+I(ic,32)+'<strong>'+head+'</strong><span class="small">'+desc+'</span>'+b+'</div>',tag=(s,i=0)=>'<span class="tag tone'+i+'">'+E(s)+'</span>',primary=(a,s,i='',off=false)=>B(a,i,s,'primary','',off?'disabled':''),cancel=(a='close',s='取消')=>B(a,'',s),option=(a,ic,title,sub='',i=0,active=false)=>B(a,'','<span class="glyph tone'+i+'">'+I(ic,19)+'</span><span class="grow">'+title+'<small>'+sub+'</small></span>'+I(active?'Check':'ChevronRight',16),'option'+(active?' on':'')),tabs=(prefix,items,key)=>'<div class="tabs">'+Object.entries(items).map(([k,s])=>B(prefix+':'+k,'',s,k==key?'active':'','','aria-pressed="'+(k==key)+'"')).join('')+'</div>',infoIcon=t=>'<span class="badge">'+t+'</span>'
const types={text:'文字',checklist:'待辦清單',workflow:'工作流程',timeline:'時間軸'},typeIc={text:'FileText',checklist:'ListChecks',workflow:'Workflow',timeline:'Milestone'},states={pending:'待處理',active:'進行中',done:'已完成'},tones={text:2,checklist:1,workflow:0,timeline:3},drops={link:'保留原位置路徑',copy:'複製到草稿儲存區',move:'移動到草稿儲存區'},after={ask:'每次詢問',keep:'保留原草稿',delete:'刪除原草稿'},previews={inline:'視窗內預覽',window:'獨立預覽視窗',system:'系統預設程式',ask:'每次詢問'},themes={light:'淺色',dark:'深色',graphite:'石墨色'},densities={compact:'精簡',normal:'標準',detail:'詳細'},freq={none:'一次',day:'每天',week:'每週'},formats={txt:'純文字 (.txt)',md:'Markdown (.md)',html:'HTML 原始文字 (.html)',json:'JSON 文字 (.json)',csv:'CSV 文字 (.csv)',log:'紀錄文字 (.log)',other:'自訂副檔名…'}
const defaults={theme:'light',density:'normal',font:14,lw:282,rw:322,left:true,right:true,limit:100000,height:280,manual:false,im:96,inline:true,shortcuts:true,rem:true,stickers:true,preview:'inline',drop:'link',after:'ask',sort:'updated',wrap:true,mono:false,thumb:true,remember:true,ww:700,wh:720,hot:'Ctrl+Alt+D',md:false}
const imageNames={light:'鼻頭角燈塔.png',rail:'海岸列車.png',time:'接駁車時刻表.png'},ocrText={time:'海岸線　週末接駁車　A02\n瑞芳車站　08:40\n鼻頭角　09:20\n南雅　16:30\n瑞芳車站　17:15\n行程草案 ／ 示意班次'}
function newImage(key,id=uid()){return{id,name:imageNames[key],src:key,kind:'image',size:Math.round(pics[key].length*.75),mode:'paste',path:'草稿儲存區／'+imageNames[key],pasted:true}}
function sample(kind){let folder=kind==='folder',name=({folder:'取景參考',file:'海岸步道地圖.pdf',txt:'採買清單.txt',lost:'舊行程.xlsx',code:'行程範例.js'})[kind];return {id:uid(),name,kind:folder?'folder':'file',mode:kind==='file'?'copy':'link',size:kind==='file'?1323581:970,path:(kind==='file'?'草稿儲存區／':'D:\\旅行企劃\\')+name,lost:kind==='lost',text:kind==='txt'?'隨身水壺\n相機電池\n防曬乳':kind==='code'?'const stops = ["瑞芳", "鼻頭角", "南雅"]':'',demo:kind}}
const marker=id=>'{{img:'+id+'}}',refsFor=d=>{let ids=d.files.filter(f=>f.kind==='image'&&/^[a-z0-9]+$/.test(f.id)).map(f=>f.id);return ids.length?new RegExp('\\{\\{img:('+ids.join('|')+')\\}\\}','g'):/(?!)/g},docText=d=>d.body.replace(refsFor(d),'').trim(),title=d=>window.draftContent.caption(d.title,docText(d),d.items.find(r=>r.name.trim())?.name,d.updated,d.files.some(f=>f.kind==='image'),d.files[0]?.name)
function blank(props={}){return{id:uid(),title:'',body:'',tags:[],type:'text',items:[],files:[],views:{},backupOf:"",created:Date.now(),updated:Date.now(),pin:false,md:false,rev:1,...props}}
const rowItem=(name='',status='pending',date='')=>({id:uid(),name,status,date})
function baseScenarios(){
 const now=Date.now(),items=(a)=>a.map(r=>rowItem(...r)),doc=(mins,title,body,others={})=>blank({title,body,created:now-(mins+520)*60000,updated:now-mins*60000,...others})
 const a=doc(2,'東北角海岸散策','週末去海邊走走，沿著鼻頭角步道看燈塔，再到南雅奇岩等夕陽。\n記得帶上相機，沿途收集海岸的色彩。'+marker('cape'),{type:'checklist',tags:['旅行','攝影'],files:[newImage('light','cape'),newImage('rail','rail'),sample('file'),sample('folder')],items:items([['確認瑞芳出發的公車班次','done'],['準備相機、記憶卡與備用電池','done'],['下載離線地圖和步道路線'],['查看當天潮汐與日落時間'],['整理拍攝清單']])})
 const b=doc(38,'週會重點整理','本週討論工作區改版，先確認附件預覽與搜尋動線。\n\n下次會議\n邀請設計與測試同事一起檢視小視窗操作。',{pin:true,tags:['工作']})
 const d=doc(100,'網站改版流程','先確認內容架構與首頁視覺，再安排測試。',{type:'workflow',items:items([['蒐集需求','done'],['整理資訊架構','done'],['設計雛形','active'],['跨裝置驗收'],['正式發佈']]),tags:['工作','設計']})
 const e=doc(1440,'','',{files:[newImage('time','timetable')],tags:['旅行']})
 const t=doc(1575,'展覽籌備時程','記錄每個里程碑，輸出時依日期排序。',{type:'timeline',items:['場地確認','完成邀請函設計','作品進場','開幕茶會'].map((s,i)=>rowItem(s,'pending',dateInput(now+864e5*(i*6-3)).slice(0,10))),tags:['展覽']})
 const f=doc(1650,'閱讀筆記 ｜ 設計日常','## 留白與節奏\n好的編排讓視線有停留的地方。\n\n> 觀察使用者掃讀的順序。\n\n### 下一步\n- 整理 **標題層級**\n- 試試不同的行距與邊界\n- 記錄 `14 px` 內文在不同視窗的變化',{md:true,tags:['閱讀','設計']})
 const g=doc(3010,'採買清單','週五下班後順路採買。',{type:'checklist',files:[sample('txt')],items:items([['咖啡豆','done'],['燕麥奶'],['濾紙']]),tags:['生活']})
 const h=doc(5903,'開發環境設定','npm install\nnpm run dev\n\n執行測試前，先確認本機設定。',{files:[sample('code')],tags:['開發']})
 return {docs:[a,b,d,e,t,f,g,h],rem:[{id:uid(),doc:b.id,title:b.title,body:b.body,at:now+36e5,repeat:'week',kind:'草稿'}],records:[],p:{...defaults},id:a.id}
}
let state,p,doc,db,scene=null,orig=null,saveTimer,saveStatus='reading',epoch=0,forceError=false,overlay='',focus=false,mini=false,filter='all',query='',attFilter='all',isMDPreview=false,folded=new Set(),cursor=0,mode='',conflict=null,lastFocus,menuFocus,toastTimer,menuCb=null,closeCb=null,closed=false,undoMap=new Map,typing='',typedAt=0,locked=false
const live=()=>{p=state.p;doc=state.docs.find(d=>d.id===state.id)||state.docs[0];state.id=doc?.id||''},docs=()=>state.docs,att=id=>activeFiles().find(a=>a.id===id),getSrc=f=>pics[f.src]||(scene?f.src:emptyPicture)
function flush(){
 clearTimeout(saveTimer);
 if(forceError){saveStatus='error';status();return Promise.resolve(false)}
 if(scene){saveStatus='demo';status();return Promise.resolve(true)}
 return persist()
}
function save(){clearTimeout(saveTimer);epoch++;saveStatus=scene?'demo':'waiting';status();if(!scene)saveTimer=setTimeout(flush,350)}
function historyOf(){if(!undoMap.has(doc.id))undoMap.set(doc.id,{back:[],next:[]});return undoMap.get(doc.id)}
function checkpoint(key='',target=doc){if(!target)return;let h=historyOf(),now=Date.now()
 if(!key||typing!==key||now-typedAt>1200){h.back.push(copy(target));if(h.back.length>35)h.back.shift()}
 h.next=[];typing=key;typedAt=now}
function changed(){doc.updated=Date.now();doc.rev++;save();list();syncButtons();updateMetaTime()}
function edit(fn,redraw=true,key=''){checkpoint(key);fn(doc);changed();if(redraw)render(true)}
function prev_undo(dir){if(!doc)return;let h=historyOf(),to=dir?'next':'back',d=h[to].pop();if(!d)return;let active=document.activeElement,id=active?.id,isText=active?.matches('#body .text'),pos=active?.selectionStart,off=cursor;typing='';h[dir?'back':'next'].push(copy(doc));Object.assign(doc,d,{rev:doc.rev,pin:doc.pin});changed();render(true);if(isText)locate(Math.min(off,doc.body.length));else if((id==='title'||/^item\d+$/.test(id))&&$(id)){$(id).focus();$(id).setSelectionRange(pos,pos)}toast(dir?'已重做':'已復原')}
function toast(s,ic='CircleCheck',extra='',t=3100){clearTimeout(toastTimer);html('toast',I(ic)+'<span class="grow">'+E(s)+'</span>'+extra+X('noToast','關閉提示'));hide('toast',false);toastTimer=setTimeout(()=>hide('toast'),t)}
function dialog(head,content,foot='',width=500,ic='',cls='',onClose=null){
 if($('ocrText'))stopScan();if($('veil').hidden)lastFocus=document.activeElement.closest('#menu')?menuFocus:document.activeElement;resetGuard();closeMenu();hide('toast');hide('veil',false);$('veil').className=cls==='drawer'?'drawer':'';$('dialog').className=cls==='drawer'?'':cls;$('dialog').style.width=width+'px';closeCb=onClose
 html('dialog','<header id="dh">'+I(ic,20)+'<h2 id="heading">'+head+'</h2>'+X()+'</header><div id="dc">'+content+'</div>'+(foot?'<footer id="df">'+foot+'</footer>':''));$('app').inert=true;$('dialog').focus({preventScroll:true});$('dc').scrollTop=0
}
function base44_closeDialog(back=false){if($("ocrText"))stopScan();if($('veil').hidden)return;let f=closeCb;closeCb=null;hide('veil');$('app').inert=false;html('dialog','');if(lastFocus?.isConnected)lastFocus.focus({preventScroll:true});else q('#bar button')?.focus({preventScroll:true});if(back&&f)f();if(!api.gallery&&pendingSurface44)queueMicrotask(processEvents);if(api.gallery)queueMicrotask(()=>{if($('veil').hidden)api.dismiss()})}
let confirmFn=null
function ask(head,body,action,fn,danger=false,back=null){confirmFn=fn;dialog(head,'<div class="stack">'+body+'</div>',cancel()+B('confirm','',action,danger?'remove':'primary'),445,danger?'TriangleAlert':'CircleHelp','',back);q('#df button')?.focus()}
function closeMenu(restore=false){if(menuFocus instanceof Element&&menuFocus.hasAttribute('aria-expanded')&&menuFocus.closest('#top'))menuFocus.setAttribute('aria-expanded','false');hide('menu');if(restore&&menuFocus?.isConnected)menuFocus.focus({preventScroll:true});menuCb=null}
function menu(anchor,heading,entries,cb=null){
 const m=$('menu');m.classList.remove('menu45');m.style.removeProperty('max-height');menuFocus=anchor instanceof Element?anchor:document.activeElement;menuCb=cb
 let h=heading?'<div class="mTitle ellipsis">'+E(heading)+'</div>':''
 for(const entry of entries){if(entry===false||entry==null)continue;if(entry==='-'){h+='<hr>';continue}const [id,ic,txt,shortcut='',cl='',disabled=false]=entry
 h+=B(id,ic,'<span class="grow">'+E(txt)+'</span>'+(shortcut?'<small>'+E(shortcut)+'</small>':''),'menuitem '+cl,'','role="menuitem" '+(disabled?'disabled':''))}
 m.innerHTML=h;m.hidden=false;m.scrollTop=0;m.style.left='0px';m.style.top='0px'
 let b=anchor instanceof Element?anchor.getBoundingClientRect():{left:anchor.x,top:anchor.y,bottom:anchor.y,right:anchor.x}
 let x=b.left,y=b.bottom+4;if(y+m.offsetHeight>innerHeight-6&&b.top>m.offsetHeight)y=b.top-m.offsetHeight-4;if(x+m.offsetWidth>innerWidth-5)x=b.right-m.offsetWidth
 m.style.left=clamp(x,7,innerWidth-m.offsetWidth-7)+'px';m.style.top=clamp(y,7,innerHeight-m.offsetHeight-7)+'px'
 let items=qa('.menuitem:not(:disabled)',m);items[0]?.focus({preventScroll:true});items.forEach(i=>i.onpointermove=()=>i.focus({preventScroll:true}))
}
function prev_topbar(){
 html('top','<div class="brand"><span class="logo">'+I('Layers',22)+'</span><span>Bulk File <b>Studio</b></span><span class="version hideXS" data-a="about" title="v6 · 方案 C+ 延伸設計 · DS 方案 B">'+E(draftVersionLabel)+'</span></div><div class="grow"></div>'+B('new','Plus','','newIcon','新增草稿（Ctrl+N）','id="newTop" hidden')+B('helpMenu','CircleHelp','','','說明與情境導覽（F1）')+sep+B('theme',p.theme==='light'?'Sun':p.theme==='dark'?'Moon':'Palette','','','外觀主題')+B('focus',focus?'Minimize':'Maximize','','hideXXS '+(focus?'on':''),focus?'離開專注模式':'專注模式（F9）')+B('settings','Settings','','','草稿設定'))
 hide('scenario',!scene)
 if(scene)html('scenario',B('sceneGuide','TableOfContents',scene.id,'sm','返回情境導覽')+'<strong>'+E(scene.title)+'</strong><span class="grow" title="'+E(scene.desc)+'">'+E(scene.desc)+'</span>'+B('again','RotateCcw','','sm hideXS','重設情境')+B('prevScene','ArrowLeft','','sm hideXS','上一個情境')+B('nextScene','ArrowRight','','sm','下一個情境')+B('leave','X','<span class="hideXS">結束模擬</span>','sm','結束模擬'))
}
function base44_status(){
 if(!p)return
 let code=forceError||((!scene&&!db)&&saveStatus!=='reading')?'error':saveStatus,ok=code==='ok'||code==='demo'
 let m=({reading:'正在讀取',ok:'已儲存至本機',busy:'正在儲存…',waiting:'等候自動儲存…',error:'尚未儲存 · 重試',demo:'情境模擬 · 不寫入'})[code]
 const usedImages=doc?.files.filter(f=>f.pasted||f.board).length||0
 const capacity='附件 '+(doc?.files.length||0)+' / 48 · 貼圖與畫布 '+usedImages+' / 24'
 html('status',B(code==='error'?'save':'about','',I(ok?'CircleCheck':code==='error'?'CircleAlert':'Clock3',15)+m,ok?'good':code==='error'?'danger':'','草稿儲存在本機，情境模擬不寫入')+'<div class="grow"></div>'+(surface==='ws'?'<span class="hideXS">資料工作區</span>'+sep+'<span>'+fmt(sheetRows().length)+' 筆紀錄</span>'+sep:doc?'<span class="hideS">'+(doc.rich?'格式化文字':doc.code?'程式碼':doc.md?'Markdown':'純文字')+'</span><span class="sep hideS"></span><span>'+fmt(doc.body.replace(refsFor(doc),'').length)+(p.limit?' / '+fmt(p.limit):'')+' 字</span><span class="hideXS flex" title="'+capacity+'" aria-label="'+capacity+'">'+I('Paperclip',14)+doc.files.length+' / 48'+(usedImages>=20?'<span class="hideS"> · 貼圖 '+usedImages+' / 24</span>':'')+'</span>'+sep:'')+B('keys','Keyboard','<span class="hideS">快捷鍵</span>','','鍵盤快捷鍵')+B('guide','Compass','<span class="hideXS">情境導覽 · 550</span><kbd class="hideS">F1</kbd>','subguide','情境導覽（F1）'))
}
function layout(){
 let w=$('frame').clientWidth,room=w-(p.left&&!focus?Math.min(p.lw,w-400):0)
 const dual=w>=1050&&room>=685,small=w<750,showL=!focus&&!small&&p.left,showR=!focus&&(dual&&p.right||!p.left&&w>=830&&p.right)
 if(overlay==='l'&&showL||overlay==='r'&&showR)overlay=''
 let lw=clamp(p.lw,156,Math.min(600,w-(showR?704:385))),rw=clamp(p.rw,275,Math.min(640,w-(showL?lw:0)-390))
 for(const [id,sid,over,on,z,min,max] of [['left','sl',overlay==='l',showL,lw,156,Math.min(600,w-(showR?704:385))],['right','sr',overlay==='r',showR,rw,275,Math.min(640,w-(showL?lw:0)-390)]]){
   $(id).classList.toggle('over',over);hide(id,!over&&!on);hide(sid,!on||over)
   $(id).style.width=(over?Math.max(id==='left'?292:350,z):z)+'px'
   const g=$(sid);g.setAttribute('aria-valuemin',min);g.setAttribute('aria-valuemax',Math.max(min,max));g.setAttribute('aria-valuenow',z)
 }
 hide('shade',!overlay)
 if($('newTop'))hide('newTop',true);fit44()
 for(let [a,t] of [['left','left'],['right','right']]){let btn=q('#bar [data-a="'+a+'"]');if(btn){btn.classList.toggle('on',!$(t).hidden&&a==='right');btn.setAttribute('aria-expanded',!$(t).hidden)}}
 autoHeight()
}
function panel(which,show=false){
 if(focus&&which==='left'){focus=false;topbar()}
 let key=which[0],visible=!$(which).hidden
 if(show&&visible)return
 if(visible){if(overlay===key)overlay='';else p[which]=false}
 else{overlay='';p[which]=true;layout();if($(which).hidden)overlay=key}
 layout();save()
}
function split(id,prop){let g=$(id),start
 const adjust=x=>{p[prop]=clamp(Math.round(x),+g.ariaValueMin,+g.ariaValueMax);layout();if(id==='sl')list()}
 g.onpointerdown=e=>{if(e.button!==0)return;start=[e.clientX,+g.ariaValueNow];g.setPointerCapture(e.pointerId);document.body.classList.add('resizing');g.classList.add('drag')}
 g.onpointermove=e=>{if(start)adjust(start[1]+(e.clientX-start[0])*(id==='sl'?1:-1))}
 g.onlostpointercapture=g.onpointercancel=()=>{if(!start)return;start=null;g.classList.remove('drag');document.body.classList.remove('resizing');save()}
 g.ondblclick=()=>{adjust(defaults[prop]);save()}
 g.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','Home','End','Enter'].includes(e.key))return;e.preventDefault();adjust(e.key==='Enter'?defaults[prop]:e.key==='Home'?+g.ariaValueMin:e.key==='End'?+g.ariaValueMax:+g.ariaValueNow+((id==='sl')===(e.key==='ArrowRight')?12:-12));save()}
}
