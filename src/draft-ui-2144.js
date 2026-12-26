'use strict';

// v5 · Main navigation and isolated scenarios
const prior44=new Set(guides.map(x=>x.id))
Object.assign(icons,{
 Menu44:'<path d="M3 6h18M3 12h18M3 18h18"/>', Dock44:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16m9-8h-6m3 3-3-3 3-3"/>',
 Tune44:'<path d="M4 5h16M4 12h6M4 19h6"/><circle cx="17" cy="16" r="3"/><path d="M17 11v2m0 6v2m-5-5h2m6 0h2"/>',
 User44:'<circle cx="9" cy="7" r="4"/><path d="M2 21v-2a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v2M16 4a4 4 0 0 1 0 7m2 3c3 1 4 3 4 7"/>',
 Circle44:'<circle cx="12" cy="12" r="8"/>', Inbox44:'<path d="M3 13l4-9h10l4 9v6H3zM3 13h6l1 3h4l1-3h6"/>',
 Window44:'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 9h18M15 9v12"/>'
})
Object.assign(defaults,{nav44:['ws','draft','fav','track','snip'],density44:'normal',display44:'cards',cols44:'auto',guide44:true,pinTags44:false,tagL44:224,tagR44:338,hideTL44:false,tagSort44:'use'})
let previous44=null,returnTag44=null,back44=null,chosen44=null,navEdit44=[]
const pages44={ws:['Stack','資料工作區'],draft:['NotebookPen','草稿筆記'],tags:['Tags','標籤管理'],fav:['Star','我的收藏'],track:['Search','Everything 追蹤'],snip:['FileText','常用文字片段'],calendar:['CalendarClock','提醒排程']}
const navId44=k=>({ws:'nav43:ws',draft:'nav43:draft',tags:'library43',snip:'snips43',calendar:'remList'})[k]||'linked44:'+k
const navSet44=()=>[...new Set([...(p.nav44||defaults.nav44),...(p.pin43?['draft']:[]),...(p.pinTags44?['tags']:[])])].filter(k=>pages44[k]&&(k!=='draft'||p.pin43)&&(k!=='tags'||p.pinTags44))
function seed(){
 let s=base44_seed()
 s.p.nav44=defaults.nav44.slice()
 let add=(name,scope,color,days=0,pin=false)=>({name,scope,color,id:uid(),last:Date.now()-86400000*days,pin})
 s.tags43.forEach((t,i)=>Object.assign(t,{last:Date.now()-[1,0,2,8,4,3,0,1,7][i]*86400000,pin:i<2}))
 s.tags43.push(add('交通','global',2,1),add('取景地','workspace',1,3),add('已封存','draft',4,28),add('待確認','global',3,2))
 s.other43.forEach((r,i)=>{r.id=uid();r.body=i?'搜尋最近七日變更的圖片，定期檢查素材庫。':'旅行企劃常用的照片、路線及取景參考。'})
 s.other43.push({id:uid(),name:'東北角步道地圖',scope:'fav',tags:['旅行','交通'],body:'鼻頭角、南雅與沿海步道入口。'},{id:uid(),scope:'track',name:'待確認的車票',body:'查看尚待核對的車票檔案。',tags:['交通','待確認']})
 s.library43[0].tags.push('取景地')
 s.library43[1].tagRefs=[s.tags43[7].id]
 s.library43[1].tags.push('交通')
 s.library43[0].details44=[{name:'現場聯絡人',note:'集合地點與接駁安排',tab:0},{name:'取景路線圖',note:'鼻頭角步道入口',tab:1}]
 s.library43[1].details44=[{name:'接駁服務中心',note:'確認回程班次',tab:0}]
 s.library43[2].tags.push('待確認')
 s.docs.find(r=>r.type==="workflow").tagRefs=[s.tags43[8].id]

 return workSeed44(s)
}
function init44(){tagEnsure();t44.sort=p.tagSort44||'use';resize44()}
function status(){
 base44_status();if(!p)return
 $('status').querySelector('.subguide')?.toggleAttribute('hidden',p.guide44===false)
 if(surface==='tags'){let g=q('#status .grow');while(g.nextElementSibling&&!g.nextElementSibling.matches('button'))g.nextElementSibling.remove();g.insertAdjacentHTML('afterend','<span class="hideS">標籤管理 · '+state.tags43.length+' 個</span>'+sep)}
}
function topbar(){
 prev_topbar()
 const single=surface==='draft'&&(scene?p.win43:!inMain43),nav=navSet44()
 let h=nav.map(k=>B(navId44(k),pages44[k][0],E(pages44[k][1]),'sm '+(surface===k?'on':''),'','data-page44="'+k+'" '+(surface===k?'aria-current="page"':''))).join('')
 if(!single){
 q('#top .brand').insertAdjacentHTML('beforebegin',B('nav43:more','Menu44','','compact43 navAll44','全部功能'))
 q('#top .brand').insertAdjacentHTML('afterend','<nav class="nav43 bar44" aria-label="快捷導覽">'+h+'</nav>')
 $('newTop').insertAdjacentHTML('beforebegin',B('nav43:more','ChevronDown','<span>更多</span>','sm gray43 more44 '+(!nav.includes(surface)?'on':''),'更多頁面')+B('custom44','Tune44','','tune44','自訂快捷導覽')+sep)
 }
 $('newTop').insertAdjacentHTML('beforebegin',(surface==='draft'?B('nav43:'+(single?'draft':'win'),single?'Dock44':'ExternalLink','','dock44',single?'移回主程式編輯':'在獨立視窗開啟'):'')+(surface==='ws'?B('sync44','RefreshCw','<span>共享與同步</span>','sm sync44','共享與同步')+B('remList','Clock3','','wsClock44','提醒排程'):''))
 if(surface!=='draft'){
 let a=q('#top [data-a=settings]');a.title=surface==='tags'?'標籤檢視設定':'工作區設定';a.setAttribute('aria-label',a.title)
 if(surface==='tags'){q('#top [data-a=focus]').title='切換標籤總覽';q('#top [data-a=focus]').setAttribute('aria-label','切換標籤總覽')}
 }
 if(back44&&surface!=='tags')$('newTop').insertAdjacentHTML('beforebegin',B('restoreTags44','Reply','<span class="hideS">返回標籤</span>','sm on','返回標籤管理'))
 document.body.classList.toggle('stand43',!!single);document.body.dataset.page44=surface
 fit44()
}
function fit44(){
 let nav=q('#top .bar44')
 if(!nav)return
 let room=nav.clientWidth-14,used=0;
 for(let b of nav.children){b.hidden=false;used+=b.offsetWidth+4;b.hidden=used>room}
}
function resize44(){
 fit44()
 if(surface==='tags')resizeTag44()
 if(surface==='ws')measure44()
}
function more44(a){
 let pinned=navSet44(),rest=Object.keys(pages44).filter(k=>!pinned.includes(k)),entry=k=>[navId44(k),...pages44[k],surface===k?'目前頁面':pinned.includes(k)?'已固定':'',surface===k?'on':'']
 menu(a||q('.navAll44'),'頁面與工具',[['custom44','Tune44','自訂快捷導覽'],'-',...rest.map(entry),rest.length&&pinned.length?'-':false,...pinned.map(entry),'-',['nav43:win','ExternalLink','獨立開啟草稿'],['pinNav43',p.pin43?'PinOff':'Pin',p.pin43?'取消固定草稿筆記':'固定草稿筆記'],['tool43','SlidersHorizontal','編輯偏好'],['about','Info','版本說明']])
}
function customize44(init=true){
 if(init){navEdit44=navSet44();dialog('自訂快捷導覽','<div class="stack"><span class="muted">拖曳調整順序。空間不足的頁面仍可從「更多」開啟。</span><div id="pins44"></div></div>',B('defNav44','RotateCcw','還原預設','sm')+'<span class="grow"></span>'+cancel()+primary('applyNav44','套用','Check'),525,'Tune44')}
 const row=(k,i)=>'<div class="row pinned44" data-order="'+i+'">'+(i>=0?handle44(pages44[k][1]):'')+I(pages44[k][0])+'<span class="grow ellipsis">'+E(pages44[k][1])+'</span>'+(i>=0?B('pinStep44:u'+i,'ArrowUp','','sm','往上移動',i===0?'disabled':'')+B('pinStep44:d'+i,'ArrowDown','','sm','往下移動',i===navEdit44.length-1?'disabled':'')+B('navChange44:'+k,'PinOff','取消固定','sm muted'):B('navChange44:'+k,'Pin','固定','sm accent'))+'</div>'
 let rest=Object.keys(pages44).filter(k=>!navEdit44.includes(k))
 html('pins44','<strong>已固定 · '+navEdit44.length+'</strong>'+navEdit44.map(row).join('')+(rest.length?'<strong>其他頁面</strong>'+rest.map(k=>row(k,-1)).join(''):''))
 qa('#pins44 .grip44').forEach((el,i)=>drag44(el,()=>qa('#pins44 [data-order]:not([data-order="-1"])'),i,()=>['圖示',pages44[navEdit44[i]][1]],(i,j)=>{shuffle44(navEdit44,i,j);customize44(false);modeGuard=true},$('dc')))
}
function nav44(v,a){
 if(v==='more')return more44(a)
 if(v==='ws'){showWorkspace();return}
 if(surface==='tags')hide('tagPage44')
 hide('ws43');hide('frame',false);surface='draft';wsFiles=null;p.win43=v==='win';topbar();layout();status();save()
 if(lastCursor?.isConnected)lastCursor.focus({preventScroll:true})
 if(p.win43)toast('獨立視窗模擬 · 編輯內容與主程式相同','ExternalLink')
}
function enterScene(s){
 if(!scene){previous44={w:w44,t:t44,back44,returnTag44,chosen44,scroll:$('tagList44')?.scrollTop,card:$('cards43')?.scrollTop,picks:new Set(picks),selectMode,lead,activeImg}}
 cancelDrag44?.();clearPreview44();canvas44=null;returnTag44=null;chosen44=null;back44=null;hide('tagPage44');w44=newWork44();t44=newTagState44()
 base44_go(s)
 if(!s&&previous44){
 let b=previous44;previous44=null;w44=b.w;t44=b.t;back44=b.back44;returnTag44=b.returnTag44;chosen44=b.chosen44
 if(lastSurface==='tags'){surface='tags';showTags44();$('tagList44').scrollTop=b.scroll||0}
 else if(lastSurface==='ws'){wsDraw();$('cards43').scrollTop=b.card||0}
 else if(b.selectMode)setSelect(true,[...b.picks]);else if(b.activeImg)highlightPhoto(b.activeImg)
 }
}
function index44(){
 let query=guideQuery.trim().toLowerCase()
 if(query||guideType!=='all'){guideTab='all';populateGuide();guideTab='index';return}
 html('guideList','<div class="ixTitle44">每項含 4 個情境。選擇一項即可試用，結束模擬後還原原本內容。</div><div class="ixGrid44">'+Object.entries(groups).filter(([g])=>/^G\d\d$/.test(g)).map(([k,name])=>{
 let i=+k.slice(1),ls=guides.filter(s=>s.group===k),n=ls.filter(s=>visited.has(s.id)).length
 return B('ix44:'+k,'','<span class="ixNo44 tone'+(i<=16?0:i<=23?1:2)+'">'+pad(i)+'</span><span class="grow">'+E(name.split(' · ').at(-1))+'</span>'+(n?'<small>'+n+'/4</small>':I('ChevronRight',14)),'ixEntry44','查看 '+name)
 }).join('')+'</div>')
 html('guideCount','30 項改善 · 120 個新增情境')
}
function action44(k,v,i,a,f){
 switch(k){
 case 'nav43':nav44(v,a);break
 case 'ix44':guideType=v;guideTab='fresh';guideQuery='';guide(true);break
 case 'group':guideTab=v;guideType='all';guideQuery='';guide(true);break
 case 'custom44':customize44();break
 case 'defNav44':navEdit44=defaults.nav44.slice();customize44(false);modeGuard=true;break
 case 'pinStep44':{let j=+v.slice(1);shuffle44(navEdit44,j,j+(v[0]==='u'?-1:1));customize44(false);modeGuard=true;break}
 case 'navChange44':navEdit44=navEdit44.includes(v)?navEdit44.filter(id=>id!==v):[...navEdit44,v];customize44(false);modeGuard=true;break
 case 'applyNav44':p.nav44=navEdit44.slice();p.pin43=p.nav44.includes('draft');p.pinTags44=p.nav44.includes('tags');closeDialog();topbar();save();toast('已更新快捷導覽');break
 case 'guidePref44':p.guide44=p.guide44===false;status();save();break
 case 'helpMenu':menu(a,'說明與操作',[['guide','Compass','情境導覽','F1'],['guidePref44',p.guide44===false?'Square':'SquareCheck','在狀態列顯示導覽'],['keys','Keyboard','快捷鍵'],['mdHelp','FileCode','Markdown 語法'],['tryOCR','ScanText','試用時刻表辨識'],['diagnostics','FileCheck2','檢查草稿資料'],'-',['about','Info','關於草稿筆記']]);break
 case 'linked44':showLinked44(...v.split(':'));break
 case 'settings':if(surface==='ws')wsSettings44();else if(surface==='tags')tagView44();else return false;break
 case 'focus':if(surface!=='tags')return false;t44.open=!t44.open;showTags44();break
 case 'guide':guide();break
 default:return select44(k,v,a,f)||tags44(k,v,a)||work44(k,v,a)||galleryAction44(k,v,a,f)
 }
 return true
}
