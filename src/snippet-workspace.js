'use strict';
(()=>{
const page=document.getElementById('snippets-page'),host=document.getElementById('sn-workspace');
if(!host)return;
const api=window.productivityAPI,root=host.attachShadow({mode:'open'});
root.innerHTML='<link rel="stylesheet" href="snippet-workspace.css"><div id="shell"><div id="app"></div><div id="pop" hidden role="menu"></div><dialog id="dlg"></dialog><div hidden id="toast" role="status"></div></div>';
const shell=root.getElementById('shell');
new MutationObserver(changes=>{
 for(const change of changes)for(const node of change.addedNodes){
  if(node.nodeType!==1)continue;
  for(const el of [node,...node.querySelectorAll('[data-style]')])if(el.dataset.style)el.style.cssText=el.dataset.style;
 }
}).observe(root,{childList:true,subtree:true});
let baseline,committing=false;
const paths={"file":"M5 2h9l5 5v15H5zM14 2v6h5M8 12h8M8 16h6","save":"M4 3h13l4 4v14H3V3zM8 3v6h8V3M7 21v-7h10v7","logo":"M2 7l10-5 10 5-10 5z M2 12l10 5 10-5 M2 17l10 5 10-5","menu":"M3 5h18M3 12h18M3 19h18","stack":"M3 3h18v18H3zM9 3v18M3 8h18","folder":"M2 6a2 2 0 012-2h5l3 3h8a2 2 0 012 2v9a2 2 0 01-2 2H4a2 2 0 01-2-2z","star":"M12 2l3.1 6.4 7 .9-5.1 5 1.2 7-6.2-3.4-6.2 3.4 1.2-7-5.1-5 7-.9z","sun":"M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4L19 5M17 12a5 5 0 11-10 0 5 5 0 1110 0","moon":"M20 15A9 9 0 019 3a9 9 0 1011 12z","plus":"M5 12h14M12 5v14","x":"M6 6l12 12M18 6L6 18","down":"M6 9l6 6 6-6","up":"M6 15l6-6 6 6","next":"M9 6l6 6-6 6","back":"M15 6l-6 6 6 6","search":"M17 10a7 7 0 11-14 0 7 7 0 1114 0M15 15l6 6","filter":"M3 5h18M6 12h12M10 19h4","sort":"M4 6h11M4 12h8M4 18h5M18 5v15l-3-3m3 3 3-3","card":"M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z","list":"M8 5h13M8 12h13M8 19h13M3 5h.5M3 12h.5M3 19h.5","grid":"M3 3h18v18H3zM3 9h18M3 15h18M10 3v18M16 3v18","edit":"M4 16L17 3l4 4L8 20l-5 1zM14 6l4 4","tag":"M3 3h9l10 10-9 9L3 12zM7 7h1","cal":"M3 5h18v16H3zM3 10h18M7 3v4m10-4v4","branch":"M5 3v14q0 2 2 2h12M5 7h14m-3-3 3 3-3 3m0 6 3 3-3 3","view":"M2 12q10-15 20 0-10 15-20 0zM15 12a3 3 0 11-6 0 3 3 0 116 0","settings":"M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 11-4 0 2 2 0 114 0M17 17a2 2 0 11-4 0 2 2 0 114 0","copy":"M9 9h12v12H9zM5 15H3V3h12v2","check":"M4 12l5 5L20 5","more":"M4 12h1m6 0h1m6 0h1","reset":"M4 10a8 8 0 118 10M4 4v6h6","help":"M22 12a10 10 0 11-20 0 10 10 0 1120 0M9 9a3 3 0 116 0c0 2-3 2-3 5m0 3h.1","play":"M6 4l13 8-13 8z","sync":"M20 8a9 9 0 0 0-15-2L3 9m0-6v6h6M4 16a9 9 0 0 0 15 2l2-3m0 6v-6h-6","download":"M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5","clip":"M21 11 12 20a6 6 0 0 1-9-8L13 2a4 4 0 0 1 6 6L9 18a2 2 0 0 1-3-3l9-9","people":"M16 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M9 11a4 4 0 1 0 0-8 4 4 0 1 0 0 8M17 4a4 4 0 0 1 0 7m1 4q4 1 4 6","box":"M3 7h18v14H3zM8 7V3h8v4M3 12h18m-10 0v2h2v-2","pin":"M15 3l6 6-4 1-4 5-1 5-8-8 5-1 5-4zM8 16l-5 5","trash":"M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7","clock":"M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0","collapse":"M3 4h18v16H3zM9 4v16M17 9l-3 3 3 3","expand":"M3 4h18v16H3zM9 4v16M14 9l3 3-3 3","gear":"M9 3h6l.5 2.5 2 1.2 2.4-.8 2.1 4-2 1.6v2l2 1.6-2.1 4-2.4-.8-2 1.2L15 22H9l-.5-2.5-2-1.2-2.4.8-2.1-4 2-1.6v-2L2 9.9l2.1-4 2.4.8 2-1.2ZM15.5 12.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0"};

Object.assign(paths,{restore:'M4 9h5V4M15 4v5h5M20 15h-5v5M9 20v-5H4',code:'M8 6l-6 6 6 6M16 6l6 6-6 6M14 3l-4 18',db:'M4 6a8 3 0 1 0 16 0a8 3 0 1 0-16 0v12a8 3 0 0 0 16 0V6M4 12a8 3 0 0 0 16 0',param:'M9 3H7Q5 3 5 6V9Q5 12 2 12Q5 12 5 15V18Q5 21 9 21M15 3h2q2 0 2 3v3q0 3 3 3q-3 0-3 3v3q0 3-4 3',mail:'M3 5h18v14H3zM3 6l9 7 9-7',send:'M3 4l19 8-19 8 3-8zM6 12h15',wide:'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',shuffle:'M5 3v18m-4-4 4 4 4-4M17 21V3m-4 4 4-4 4 4',upload:'M4 15v5h16v-5M12 16V3M7 8l5-5 5 5',panel:'M3 4h18v16H3zM15 4v16',message:'M3 4h18v13H9l-5 4v-4H3zM7 9h10M7 13h7'})
const $=s=>root.getElementById(s),app=$('app'),dlg=$('dlg'),pop=$('pop'),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),I=k=>k?`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[k]||paths.file}"/></svg>`:'',B=(a,i,t='',cl='',title=t)=>`<button type="button" data-a="${esc(a)}" class="${cl||(!t?'ico':'')}" title="${esc(title)}" aria-label="${esc(title)}">${I(i)}${t}</button>`,X=(a,i,t,c='')=>B(a,i,'','ico '+c,t),opt=(xs,v)=>xs.map(x=>`<option ${x==v?'selected':''}>${esc(x)}</option>`).join(''),sel=(id,xs,v)=>`<select id="${id}">${opt(xs,v)}</select>`,check=(a,t,v)=>`<label class="flex"><input type="checkbox" data-c="${a}" ${v?'checked':''}>${esc(t)}</label>`;
const store='bfs.snippets.layout.211',now=Date.now(),uid=()=>crypto.randomUUID(),pal=['#6273d8','#159d88','#dc9441','#9762ce','#398cc9','#d66c86','#678497'];
const settings={dark:false,fold:false,density:1,sort:'預設順序',groups:false,focus:false,stay:false,remember:true,keep:false,mask:true,auto:true,limit:10,min:2,lines:1,mono:false,wrap:true,font:14,live:true,copy:'智慧代入',double:'編輯',pwidth:470,pheight:580,pfont:14,spacing:'標準',count:true,hints:true,pcolor:'#6744cb',rememberFold:true,closed:false,theme:'主題強調色',custom:false,export:'JSON',dup:'略過完全重複',recent:20,start:'上次位置',left:238,right:0};
const saved=window.studioSettingsModel.readLayout(store,
  ['cats','pinned','historyLog','folds','pickerFolds'],['colors','draft','pref','marks','positions']);
let rows=[],cats=saved.cats||[],pref={...settings,...saved.pref},colors=saved.colors||{},pinned=saved.pinned||[],draft=saved.draft||{},args={},clips={},historyLog=saved.historyLog||[],folds=saved.folds||[],marks=saved.marks||{},pickerFolds=saved.pickerFolds||[];
let id=(pref.remember&&saved.id)||rows[0]?.id,scope=pref.start==='上次位置'?saved.scope||'全部片段':pref.start,q='',sq='',filter={},mode='內容',shown=!matchMedia('(max-width:790px)').matches,checked=new Set(),anchor=null,order=[],wide=false,mobile=false,toastTimer,targets=[],targetOK=true,until,clip='',selectedRecord={},demoTarget='',activeMenu=-1;
const by=i=>rows.find(r=>r.id===i),cur=()=>draft[id]||by(id),cat=r=>r.cat||'未分類',regex=/\{\{([a-zA-Z][\w.-]{0,49})\}\}/g,keys=r=>[...new Set([...(r?.body||'').matchAll(regex)].map(m=>m[1]))],auto=['today','year','month','day','time'],manual=r=>keys(r).filter(k=>!auto.includes(k)),recKey=k=>/^(record|field)\./.test(k),recordNeeded=r=>manual(r).some(recKey),pad=n=>('0'+n).slice(-2),day=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()),records=[],fieldGroups=[],labels={today:'今天',time:'現在時間',year:'年份',month:'月份',day:'日期',customer:'客戶／稱呼',clipboard:'剪貼簿文字','record.title':'紀錄名稱','record.notes':'紀錄筆記',environment:'部署環境',program:'程式代碼',traceId:'Trace ID',table:'資料表名稱',subject:'主題',meetingTime:'會議時間',date:'日期',result:'結果',note:'備註'};
function persist(){if(committing||!baseline)return;try{if(id&&pref.remember&&by(id))localStorage.setItem('bfs-last-snippet-id',id);localStorage.setItem(store,JSON.stringify({positions,cats,id,scope,pref,pinned,colors,historyLog,folds,marks,draft:pref.keep?draft:{},pickerFolds:pref.rememberFold?pickerFolds:[]}))}catch{toast('無法儲存本機設定，本次變更只在目前頁面保留。')}}
function toast(t){let el=$('toast');(dlg.open?dlg:shell).append(el);el.textContent=t;el.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{el.hidden=true;shell.append(el)},2700)}
function modal(title,body,actions='',big=false){shell.append(pop,$('toast'));pop.hidden=true;dlg.className=big?'big':'';dlg.style.cssText='';dlg.innerHTML=`<div class="cap flex"><h2 class="grow">${esc(title)}</h2>${X('close','x','關閉')}</div><div class="scroll stack">${body}</div>${actions?'<footer class="end">'+actions+'</footer>':''}`;if(!dlg.open)dlg.showModal();dlg.querySelector('.scroll').scrollTop=0}
function closeDlg(){clearTimeout(timeout);shell.append(pop,$('toast'));pop.hidden=true;dlg.close();dlg.innerHTML='';if(shown&&mode==='填寫參數'&&cur()){rememberPosition();drawDetail();restorePosition()}}
let menuAnchor;
function menu(el,items,ev){menuAnchor=el;(dlg.open?dlg:shell).append(pop);pop.hidden=false;pop.innerHTML=items.map(x=>x?B(x[0],x[1],esc(x[2])+(x[3]?'<kbd>'+esc(x[3])+'</kbd>':''),'ghost '+(x[1]==='trash'?'bad':''),x[2]):'<hr>').join('');for(const item of pop.querySelectorAll('button'))item.setAttribute('role','menuitem');let r=el.getBoundingClientRect(),x=ev?.clientX||r.left,y=ev?.clientY||r.bottom+4;pop.style.left=Math.max(6,Math.min(x,innerWidth-pop.offsetWidth-10))+'px';pop.style.top=Math.max(6,Math.min(y,innerHeight-pop.offsetHeight-10))+'px';pop.querySelector('button')?.focus()}
function log(t){historyLog.unshift([new Date().toLocaleString('zh-TW'),t]);historyLog.length=Math.min(60,historyLog.length);persist()}
async function saveFile(name,data){if(!await api.exportSnippets(name,data))throw Error('已取消匯出')}
function search(input,ph,value,shortcut=''){return `<div class="search grow">${I('search')}<input type="search" autocomplete="off" id="${input}" aria-label="${ph}" placeholder="${ph}" value="${esc(value)}">${shortcut?'<kbd class="desktop" data-find="true">'+shortcut+'</kbd>':''}</div>`}


const scopes=['全部片段','已釘選','常用','最近使用','包含參數','未分類','草稿'],sorts=['預設順序','名稱升冪','名稱降冪','最近使用','使用次數','最近修改'],densities=['精簡','標準','詳細'];
function all(){return [...rows,...Object.values(draft).filter(r=>!by(r.id))].map(r=>draft[r.id]||r)}
function scoped(s){let a=all();switch(s){case '全部片段':return a;case '已釘選':return a.filter(r=>r.pin);case '常用':return a.filter(r=>r.n>=pref.min).sort((a,b)=>b.n-a.n).slice(0,pref.limit);case '最近使用':return a.filter(r=>r.at).sort((a,b)=>b.at-a.at).slice(0,pref.recent);case '包含參數':return a.filter(r=>keys(r).length);case '草稿':return a.filter(r=>draft[r.id]);default:return a.filter(r=>cat(r)===s)}}
const words=()=>q.toLowerCase().trim().split(/\s+/).filter(Boolean);
function highlight(value){
 const parts=words().map(k=>k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
 if(!parts.length||q.length>500)return esc(value);
 return value.split(new RegExp('('+parts.join('|')+')','gi')).map((x,i)=>i%2?'<mark>'+esc(x)+'</mark>':esc(x)).join('');
}
function result(){let f=filter,a=scoped(scope).filter(r=>words().every(w=>[r.name,r.body,r.hot,r.cat,r.tags].join(' ').toLowerCase().includes(w))&&(!f.type||f.type===(keys(r).length?'含變數':'純文字'))&&(!f.rec||recordNeeded(r))&&(!f.pin||r.pin)&&(!f.hot||r.hot)&&(!f.unused||!r.n)&&(!f.tag||r.tags?.includes(f.tag))&&(!f.days||Date.now()-(f.when==='最近修改'?r.mod:r.at)<+f.days*86400000));
let cmp=[null,(a,b)=>a.name.localeCompare(b.name,'zh-Hant'),(a,b)=>b.name.localeCompare(a.name,'zh-Hant'),(a,b)=>b.at-a.at,(a,b)=>b.n-a.n,(a,b)=>b.mod-a.mod][sorts.indexOf(pref.sort)];return cmp?a.sort(cmp):a}
function color(c){return /^#[0-9a-f]{6}$/i.test(colors[c])?colors[c]:pal[cats.indexOf(c)%7]||'#8491a3'}
function sidebar(){let nav=(s,i,n='')=>!n&&s==='常用'&&!showFrequent?'':`<button aria-pressed="${s===scope}" title="${esc(s)}" class="ghost ${s===scope?'active':''}" data-a="scope:${esc(s)}" ${n?'data-cat="'+esc(s)+'"':''}>${n?'<i class="dot" data-style="background:'+color(s)+'"></i>':I(i)}<span class="ell">${esc(s)}</span>${pinned.includes(s)?I('pin'):''}<span class="count">${scoped(s).length}</span></button>`;
$('sideList').innerHTML=scopes.map((s,i)=>nav(s,['grid','pin','star','clock','param','folder','edit'][i])).join('')+'<hr><div class="flex">'+B('cats',pref.fold?'next':'down','我的分類','ghost grow muted')+X('catNew','plus','新增分類')+'</div>'+(!pref.fold?cats.slice().sort((a,b)=>pinned.includes(b)-pinned.includes(a)).filter(s=>s.toLowerCase().includes(sq.toLowerCase())).map(s=>nav(s,'',1)).join(''):'')}
// Store offsets only. Never persist parameter values or clipboard text.
const positions=saved.positions||{};
let visibleKey,positionTimer;
function rememberPosition(){
 const pane=$('pane'),field=$('body');
 if(!visibleKey||!pane||!pane.clientHeight)return;
 positions[visibleKey]=[pane.scrollTop,field?.selectionStart,field?.selectionEnd,field?.scrollTop,field?.scrollLeft];
}
function queuePosition(){
 clearTimeout(positionTimer);
 positionTimer=setTimeout(()=>{rememberPosition();persist()},350);
}
function stats(){
 const el=$('body');if(!el)return;
 const a=el.selectionStart,b=el.selectionEnd,lines=el.value.slice(0,a).split('\n');
 $('chars').textContent='行 '+lines.length+'／'+el.value.split('\n').length+' · 欄 '+(lines.at(-1).length+1)+(a!==b?' · 選取 '+(b-a):'')+' · '+el.value.length+' / 100,000';
}
function restorePosition(){
 const pane=$('pane'),el=$('body');
 visibleKey=pane?id+'/'+mode:null;
 if(!pane)return;
 const [top=0,a=0,b=a,y=0,x=0]=positions[visibleKey]||[];
 pane.onscroll=queuePosition;
 if(el){
  if(pref.editorHeight)el.style.height=pref.editorHeight+'px';
  el.setSelectionRange(a,b);el.scrollTop=y;el.scrollLeft=x;stats();
  el.onselect=el.onkeyup=el.onmouseup=()=>{stats();queuePosition()};
  el.onscroll=queuePosition;
  el.onpointerdown=e=>{
   if(e.offsetY<el.clientHeight-20)return;
   window.addEventListener('pointerup',()=>{if(el.style.height&&el.isConnected){pref.editorHeight=el.offsetHeight;persist()}},{once:true});
  };
 }
 pane.scrollTop=top;
}
window.addEventListener('pagehide',()=>{rememberPosition();persist()});
function markdown(value){
 let fenced=false;
 const out=[];
 for(const line of value.split(/\r?\n/)){
  if(/^```/.test(line)){out.push(fenced?'</code></pre>':'<pre><code>');fenced=!fenced;continue}
  if(fenced){out.push(esc(line)+'\n');continue}
  const title=/^(#{1,6})\s+/.exec(line),level=title?.[1].length;
  const body=esc(line.slice(title?.[0].length||0)).replace(/`([^`]+)`|\*\*([^*]+)\*\*/g,(_,code,strong)=>code?'<code>'+code+'</code>':'<strong>'+strong+'</strong>').replace(/^[-*] /,'• ');
  out.push(level?'<h'+level+'>'+body+'</h'+level+'>':body+'<br>');
 }
 if(fenced)out.push('</code></pre>');
 return out.join('');
}
function newHeaderActions(){
return '<div class="clusterMain flex">'+B('templates','param','參數範本','ghost secLabel','選擇片段及預覽代入結果')+B('legacyCapture','plus','快速新增','ghost legacyCapture','快速新增')+'<div class="miniCluster">'+X('log','clock','操作紀錄','secLabel')+X('more','more','更多操作')+'</div><span class="split"></span><div class="splitAdd flex">'+B('new','plus','新增片段','primary')+X('newOptions','down','其他新增方式','primary')+'</div></div>'
}
function render(){
let sy=$('sideList')?.scrollTop||0,ry=$('rows')?.scrollTop||0;
rememberPosition();shell.className=(pref.dark?'dark ':'')+(wide&&shown?'focused':'');
for(let [k,v] of Object.entries({left:pref.left+'px',right:pref.right?pref.right+'px':'38%',fs:pref.font+'px'}))shell.style.setProperty('--'+k,v);
app.innerHTML=`<div class="desk"><aside class="${pref.hide?'hide':''} ${mobile?'mobile':''}"><div class="sideTitle flex"><h3 class="grow">片段分類</h3>${X('catNew','plus','新增分類')+X('side','collapse','收合側欄')}</div><div data-style="padding:0 12px">${search('sq','搜尋分類',sq)}</div><div id="sideList" class="sideList"></div><div class="sideBottom">${B('prefs','gear','片段與外觀設定','ghost')+B('textSettings','settings','設定中心','ghost')+B('keys','help','鍵盤快捷鍵','ghost')}</div><div tabindex="0" role="separator" aria-label="側欄寬度" class="grip" data-grip="left"></div></aside>
<main><div class="top">${pref.hide||innerWidth<=1030?X('side','expand','展開分類'):''}<h1>常用文字片段</h1><span class="trail flex muted">${I('next')} <b class="ell" data-style="max-width:170px">${esc(scope)}</b></span><i class="grow"></i>${newHeaderActions()}</div>
<div class="flex tools">${search('q','搜尋名稱、內容、分類、標籤或參數…',q,'Ctrl F')+B('filter','filter','<span class="flabel">篩選</span>'+(Object.keys(filter).length||''),Object.keys(filter).length?'active':'','進階篩選')+B('sort','sort','<span class="sorttext">'+pref.sort+'</span>','','排序')}<span class="split"></span><div class="seg">${densities.map((s,i)=>B('density:'+i,'',s,pref.density===i?'active':'ghost')).join('')}</div><div class="miniCluster">${X('group','list','依分類分組',pref.groups?'active':'')+X('panel','panel','顯示或關閉總覽',shown?'active':'')}</div></div>
<div class="work ${wide&&shown?'wide':''}"><section class="card list ${['compact','','detailRows'][pref.density]}"><div class="selectbar flex" id="selection"></div><div class="rows" id="rows"></div><div class="status" id="bottom"></div></section>
<article class="detail card ${mode==='編輯'?'edit':''}" ${shown?'':'hidden'} id="detail"></article></div></main></div>`;
for(const button of root.querySelectorAll('.seg button,[data-a="panel"],[data-a="group"]')){
 const active=button.classList.contains('active');
 button.setAttribute('aria-pressed',String(active));
 if(button.dataset.a==='panel')button.title=active?'關閉總覽':'顯示總覽';
 if(button.dataset.a==='group')button.title=active?'取消依分類分組':'依分類分組';
}
sidebar();drawList();drawDetail();$('sideList').scrollTop=sy;$('rows').scrollTop=ry;restorePosition();persist()}
const sensitive=r=>pref.mask&&/密碼|機密|敏感|password|secret/i.test([r.cat,r.tags,r.name].join(' '));
function drawList(){

let a=result(),s=$('rows').scrollTop,html='';order=[];
function row(r){order.push(r.id);let c=manual(r).length,k=r.cat==='SQL'?'db':['Flutter','Git','C# API'].includes(r.cat)?'code':recordNeeded(r)?'stack':c?'param':r.cat==='日常回覆'?'message':'file';return `<div role="button" tabindex="0" data-id="${r.id}" aria-current="${r.id===id&&shown}" class="item ${id===r.id&&shown?'current':''} ${checked.has(r.id)?'checked':''}"><input type="checkbox" aria-label="勾選 ${esc(r.name)}" ${checked.has(r.id)?'checked':''}><div class="tile" data-style="--color:${color(r.cat)}">${I(k)}</div><div class="grow"><div class="flex"><strong class="ell" title="${esc(r.name)}">${highlight(r.name||'未命名片段')}</strong>${draft[r.id]?'<span class="pill warn">草稿</span>':''}${keys(r).length?'<span class="pill accent">'+(recordNeeded(r)?'工作區':c?'參數 '+c:'動態')+'</span>':''}</div><div class="ell sub" ${!sensitive(r)&&r.name===r.body?'hidden':''}>${sensitive(r)?'••••••••':highlight(r.body.replace(/\s+/g,' ').slice(0,165))}</div>${pref.density===2?'<small>'+esc(cat(r))+'　'+r.n+' 次使用　'+esc(r.hot||'')+'</small>':''}</div><small class="cat ell" data-style="width:82px">${esc(cat(r))}</small><div class="flex" data-style="gap:1px">${X('pin:'+r.id,'pin',r.pin?'取消釘選':'釘選',r.pin?'pin':'')+X('use:'+r.id,c?'play':'copy',c?'填寫參數':'複製')+X('row:'+r.id,'more','片段操作')}</div></div>`}
if(pref.groups){for(let c of new Set([...cats,'未分類',...a.map(cat)])){let list=a.filter(x=>cat(x)===c);if(list.length){html+=B('fold:'+c,folds.includes(c)?'next':'down',esc(c)+' · '+list.length,'group',c);if(!folds.includes(c))html+=list.map(row).join('')}}}else html=a.map(row).join('');
$('rows').innerHTML=html||`<div class="empty">${I(a.length?'folder':'search')}<h2>${a.length?'分類已收合':q||Object.keys(filter).length?'找不到符合的片段':'這裡還沒有片段'}</h2><p>${a.length?'展開分類查看片段。':'試試其他分類，或新增一段常用文字。'}</p>${B(a.length?'unfold':q||Object.keys(filter).length?'clear':'new',a.length?'down':'plus',a.length?'展開全部':q||Object.keys(filter).length?'清除篩選':'新增片段','primary')}</div>`;
$('rows').scrollTop=s;
let n=checked.size,h=n-a.filter(r=>checked.has(r.id)).length;
$('selection').innerHTML=`<input id="all" type="checkbox" aria-label="全選篩選結果" ${a.length&&a.every(r=>checked.has(r.id))?'checked':''}>${n?`<strong class="accent grow">已選 ${n} 項${h?' · 隱藏 '+h:''}</strong>${B('merge','copy','合併複製')+B('class','folder','分類')+X('batch','more','批次管理')+X('cancelSel','x','取消選取')}`:`<b>${esc(scope)}</b><span class="pill accent">${a.length}</span><i class="grow"></i>${pref.groups?X('unfold','down','展開全部')+X('foldall','up','收合全部'):''}${q||Object.keys(filter).length?B('clear','x','清除篩選','ghost'):''}`}`;
$('all').indeterminate=a.some(r=>checked.has(r.id))&&!a.every(r=>checked.has(r.id));
$('bottom').innerHTML=`<span class="good">${I('check')} 本機片段</span><span class="grow ell">顯示 ${a.length} / ${all().length} 項 · 草稿 ${Object.keys(draft).length}</span>${B('keys','help','快捷鍵','ghost')}`;
}
function activate(i,m='內容',force=false){if(!by(i)&&!draft[i])return;id=i;mode=m;shown=true;wide=force;checked.clear();anchor=id;render();root.querySelector('.current')?.scrollIntoView({block:'nearest'});if(m==='編輯')$('body')?.focus({preventScroll:true})}
let workingKeys=[],snapshot=null;
function fields(r,slot,extra=''){
let ks=manual(r),o=args[slot]??=Object.create(null),def=r.defs||{};let parts=ks.filter(k=>!recKey(k)&&k!=='clipboard').map(k=>{let d=def[k]||{},type=d.type||'單行',v=o[k]??d.value??'';o[k]=v;let a=`data-val="${esc(k)}" aria-required="${!d.optional}" maxlength="20000"`;return `<label>${esc(d.label||labels[k]||k)} ${d.optional?'':'<span class="accent">*</span>'}${type==='選單'?'<select '+a+'>'+opt(['',...(d.choices||'').split(',')],v)+'</select>':type==='多行'?'<textarea '+a+'>'+esc(v)+'</textarea>':type==='是／否'?'<select '+a+'>'+opt(['','是','否'],v)+'</select>':`<input ${a} value="${esc(v)}" placeholder="${esc(k)}" type="${type==='日期'||k==='date'?'date':type==='數值'?'number':'text'}">`}</label>`}).join('');
return `<div class="stack" data-slot="${slot}">${extra}
<div class="param-progress flex wrap"><span id="param-count" class="grow" role="status"></span>${B('missing','next','前往待填欄位','ghost accent')}</div>
${sensitive(r)||(slot==='combo'&&mergeRows.some(sensitive))?'':`<details class="source"><summary>檢視範本原文</summary><div class="reading">${esc(r.body)}</div></details>`}${recordNeeded(r)?`<label>工作區紀錄<input type="search" id="recordQ" placeholder="篩選資料表或紀錄"><select id="record" data-style="width:100%"><option value="">選擇紀錄</option>${records.map((x,i)=>`<option value="${esc(x.id)}" ${selectedRecord[slot]===x.id?'selected':''}>${esc(x.owner)} · ${esc(x.title)}</option>`).join('')}</select></label><small>帶入欄位　${ks.filter(recKey).map(k=>esc(labels[k]||k)).join('、')}</small>`:''}${ks.includes('clipboard')?`<div class="box stack"><label>剪貼簿文字（僅本次）<textarea data-val="clipboard" placeholder="貼上文字，或按下方按鈕讀取">${esc(o.clipboard||'')}</textarea></label>${B('readClip','clip','讀取剪貼簿')}</div>`:''}<div class="columns">${parts}</div><div class="flex"><h3 class="grow">代入結果</h3>${X('resetArgs','reset','重設參數')+X('refresh','sync','重新產生預覽')}</div><div class="preview" id="pv" aria-live="polite"></div><small id="err"></small></div>`}
function produce(r,slot){let d=new Date(),rec=records.find(x=>x.id===selectedRecord[slot]),map={today:day(d),time:d.toTimeString().slice(0,8),year:d.getFullYear(),month:pad(d.getMonth()+1),day:pad(d.getDate()),...args[slot]},missing=new Set();if(rec)Object.assign(map,{'record.title':rec.title,'record.notes':rec.notes,...rec.fields()});
let total=0;
for(const [,key] of r.body.matchAll(regex)){
 total+=Object.hasOwn(map,key)?String(map[key]??'').length:0;
 if(total>100000)return {html:'',text:'',missing:[],slot,ok:false};
}
let html='',i=0,text=r.body.replace(regex,(raw,k,at)=>{let value=Object.hasOwn(map,k)?map[k]:'';if(!String(value??'').trim()&&!r.defs?.[k]?.optional){missing.add(k);value=raw}html+=esc(r.body.slice(i,at))+'<em>'+esc(value??'')+'</em>';i=at+raw.length;return value??''});return {html:html+esc(r.body.slice(i)),text,missing:[...missing],slot,ok:!missing.size&&text.length<=100000}}
let formModel,formSlot,timeout;
function prepare(r,slot){formModel=r;formSlot=slot;updatePreview()}
function missingInput(container,key){
 return recKey(key)?container.querySelector('#record'):
  Array.from(container.querySelectorAll('[data-val]')).find(field=>field.dataset.val===key);
}
function paramProgress(container){
 const needed=manual(formModel).filter(key=>!formModel.defs?.[key]?.optional);
 const remaining=needed.filter(key=>snapshot.missing.includes(key));
 const count=container.querySelector('#param-count');
 count.textContent=needed.length?'必填欄位已完成 '+(needed.length-remaining.length)+' / '+needed.length:'無必填欄位';
 const jump=container.querySelector('[data-a="missing"]');
 jump.hidden=!remaining.some(key=>missingInput(container,key));
 for(const field of container.querySelectorAll('[data-val]')){
  field.setAttribute('aria-invalid',String(remaining.includes(field.dataset.val)));
 }
}
function updatePreview(){
 clearTimeout(timeout);
 if(!formModel)return;
 const root=dlg.open?dlg:$('detail'),pv=root.querySelector('#pv'),err=root.querySelector('#err');
 if(!pv)return;
 snapshot=produce(formModel,formSlot);
 paramProgress(root);
 pv.innerHTML=snapshot.html;
 err.textContent=snapshot.missing.length?'尚待填寫　'+snapshot.missing.map(k=>formModel.defs?.[k]?.label||labels[k]||k).join('、'):snapshot.ok?'已代入 '+keys(formModel).length+' 個變數 · '+snapshot.text.length+' 字':'產出超過 100,000 字';
 err.className=snapshot.ok?'good':'warn';
 root.querySelectorAll('[data-a="copyPV"],[data-a="pastePV"]').forEach(b=>b.disabled=!snapshot.ok);
}
function drawDetail(){clearTimeout(timeout);
let r=cur(),d=$('detail');if(!shown){d.innerHTML='';return;}
if(!r){d.innerHTML='<div class="empty">'+I('file')+'<h2>選擇片段查看內容</h2>'+B('new','plus','建立片段','primary')+'</div>';return}
let edit=mode==='編輯',params=mode==='填寫參數',ks=keys(r),isDraft=!!draft[id];
let meta=`<div class="flex"><span class="dot" data-style="background:${color(r.cat)}"></span><small class="grow">${esc(cat(r))}</small>${isDraft?'<span class="pill warn">未儲存草稿</span>'+B('mode:編輯','edit','繼續編輯','ghost')+B('discard','','放棄修改','ghost')+'':''}${r.hot?'<kbd>'+esc(r.hot)+'</kbd>':''}</div><h2>${esc(r.name||'未命名片段')}</h2>`;
let body=edit?editor(r):meta+(sensitive(r)&&!params?B('mode:編輯','edit','已遮蔽內容，進入編輯查看'):params?fields(r,id):`<div class="flex"><h3 class="grow">文字內容</h3>${X('raw:'+id,'copy','複製原文')+X('markdown','code','Markdown 預覽',pref.markdown?'active':'')}</div><div class="reading ${pref.mono?'code':''} ${pref.wrap?'':'noWrap'}">${pref.markdown?markdown(r.body):esc(r.body).replace(regex,'<span class="token">$&</span>')}</div>
${ks.length?`<div class="flex wrap"><h3 class="grow">範本變數 · ${ks.length}</h3>${B('params','param','填寫參數','ghost accent')}</div><div class="flex wrap">${ks.map(k=>`<span class="pill accent" title="${k}">${esc(labels[k]||k)}</span>`).join('')}</div>`:''}
<div class="flex wrap">${(r.tags||'').split(',').filter(Boolean).map(v=>B('tag:'+v,'tag',esc(v),'ghost muted',v)).join('')}</div><hr data-style="margin:0"><div class="flex muted between"><span>使用 ${r.n} 次</span><span>${r.at?'最近使用 '+new Date(r.at).toLocaleString('zh-TW'):'尚未使用'}</span></div>`);
d.innerHTML=`<div class="grip" data-grip="right" role="separator" aria-label="總覽寬度" tabindex="0"></div><div class="tabs">${['內容','填寫參數','編輯'].filter(m=>m!=='填寫參數'||keys(r).length||m===mode).map(m=>B('mode:'+m,'',m,m===mode?'on':'')).join('')}<i class="grow"></i>${X('stay','pin','固定總覽',pref.stay?'active':'')+X('wide',wide?'restore':'wide',wide?'還原寬度 (F11)':'專注模式 (F11)')+'<span class="split"></span>'+X('panel','x','關閉總覽')}</div><div id="pane" class="scroll stack">${body}</div>
<footer>${edit?X('draftCopy','copy','複製目前內容')+X('versions','more','版本操作')+'<i class="grow"></i>'+B('cancelEdit','','取消編輯','ghost')+B('save','save','儲存片段','primary'):params?X('raw:'+id,'file','複製原文')+'<i class="grow"></i>'+B('pastePV','send','貼上')+B('copyPV','copy','複製結果','primary'):X('row:'+id,'more','更多操作')+'<i class="grow"></i>'+B('edit:'+id,'edit','編輯')+B('use:'+id,manual(r).length?'param':'copy',manual(r).length?'填寫參數':'複製內容','primary')}</footer>`;
for(const button of d.querySelectorAll('.tabs [data-a^="mode:"]'))button.setAttribute('aria-pressed',String(button.classList.contains('on')));
if(params)prepare(r,id);if(edit){editMeta();$('live').parentElement.ontoggle=()=>{if($('live'))editMeta()}}}
function editor(r){return `<div class="columns"><label>名稱 *<input id="name" maxlength="100" value="${esc(r.name)}"></label><label>分類<input id="cat" list="cats" maxlength="60" value="${esc(r.cat)}"></label></div><datalist id="cats">${opt(cats)}</datalist><div class="flex wrap"><h3 class="grow">文字內容</h3>${X('find','search','尋找與取代')+X('mono','code','等寬字型',pref.mono?'active':'')+X('wrap','list','自動換行',pref.wrap?'active':'')+X('height','reset','還原自動高度')+'<span class="split"></span>'+B('insert','param','插入變數')}</div>
<div id="findbar" class="flex wrap" hidden><input class="grow" id="find" placeholder="搜尋"><input class="grow" id="replacement" placeholder="替換成">${B('replace','','全部取代')}</div>
<textarea id="body" aria-label="文字內容" maxlength="100000" class="${pref.mono?'code':''} ${wide?'full':''}" wrap="${pref.wrap?'soft':'off'}" placeholder="輸入文字，或輸入 {{ 插入變數">${esc(r.body)}</textarea><div class="flex between"><small id="editState"></small><small id="chars"></small></div>
<div class="flex wrap" id="tokens"></div><div class="columns"><label>標籤（以逗號分隔）<input id="tags" value="${esc(r.tags)}"></label><label>全域快捷鍵<input id="hot" placeholder="Ctrl+Alt+K" value="${esc(r.hot)}"></label></div><details><summary>即時預覽</summary><div class="reading" id="live"></div></details>`}
function editMeta(){let r=cur();stats();$('editState').textContent=draft[id]?'草稿已暫存':'已儲存';if($('live').parentElement.open)$('live').innerHTML=markdown(r.body);$('tokens').innerHTML=keys(r).map(k=>B('def:'+k,'param',esc(r.defs?.[k]?.label||labels[k]||k),'ghost accent',k)).join('')||'<small>支援一般文字、SQL、JSON 及 Markdown。Ctrl + Z 可復原輸入。</small>'}
function editInput(definition){let r=draft[id]??={...structuredClone(by(id)),base:JSON.stringify(baseline.find(x=>x.id===id))};for(let k of ['name','cat','tags','body','hot'])r[k]=$(k).value;
if(definition?.key===defKey&&definition?.value)(r.defs??={})[defKey]=definition.value;
const saved=by(id);
if(saved&&['name','cat','tags','body','hot'].every(k=>r[k]===(saved[k]??''))&&JSON.stringify(r.defs||{})===JSON.stringify(saved.defs||{}))delete draft[id];
editMeta();sidebar();drawList();persist()}


function changed(){sidebar();drawList();persist()}
function blank(src,category,example=''){if(all().length>=500)return toast('已達 500 項上限');let i=uid();draft[i]={id:i,name:src?(src.name.slice(0,96)+' 副本'):'',cat:category??src?.cat??(cats.includes(scope)?scope:''),tags:src?.tags||'',body:src?.body||example,hot:'',defs:structuredClone(src?.defs||{}),n:0,at:0,mod:Date.now()};if(!pref.stay)wide=false;q='';filter={};scope='草稿';activate(i,'編輯')}
let cursor=[0,0],recentVars=[],varPrefix=0,defKey,tempIds=[],oldRows,menuCat,saveCopy;
function saveItem(){let r=structuredClone(cur());if(r.base&&r.base!==JSON.stringify(baseline.find(x=>x.id===id))){if(confirm('原片段已變更，是否改存為副本？'))blank(r);return}delete r.base;r.name=r.name.trim();r.cat=r.cat.trim();if(!r.name||!r.body.trim()){toast('請填寫名稱和文字內容');return $(!r.name?'name':'body').focus()}if(scopes.includes(r.cat))return toast('請改用其他分類名稱，或留空表示未分類');if(r.hot&&all().some(x=>x.id!==id&&x.hot?.toLowerCase()===r.hot.toLowerCase()))return toast('快捷鍵已被其他片段使用');if(rows.some(x=>x.id!==id&&x.name===r.name&&x.cat===r.cat)&&!confirm('同分類已有同名片段，仍要保留兩份？'))return;
r.mod=Date.now();let idx=rows.findIndex(x=>x.id===id);if(idx<0)rows.unshift(r);else rows[idx]=r;if(r.cat&&!cats.includes(r.cat))cats.push(r.cat);delete draft[id];delete args[id];if(!result().includes(r)){scope='全部片段';q='';filter={}}log('儲存 · '+r.name);activate(id);toast('已儲存片段')}
function switchScope(s){if(!checked.size)anchor=null;scope=s;q='';filter={};mobile=false;if(!pref.stay){id=result()[0]?.id;mode='內容';wide=false;shown=innerWidth>790}render();$('rows').scrollTop=0}
function toggleCheck(i,add,range){if(range&&anchor&&order.includes(anchor)&&order.includes(i)){if(!add)checked.clear();let [l,h]=[order.indexOf(i),order.indexOf(anchor)].sort((a,b)=>a-b);order.slice(l,h+1).forEach(v=>checked.add(v))}else{checked.has(i)?checked.delete(i):checked.add(i);anchor=i}drawList()}
function chosen(){return [...new Set([...result().map(r=>r.id),...checked])].filter(i=>checked.has(i)).map(i=>draft[i]||by(i)).filter(Boolean)}
function pin(ids){let flag=ids.some(i=>!(draft[i]||by(i)).pin);for(let i of ids)for(let r of [draft[i],by(i)])if(r)r.pin=flag;render();toast(flag?'已釘選':'已取消釘選')}
function del(ids){let h=ids.filter(i=>!result().some(x=>x.id===i)).length;if(!confirm('刪除 '+ids.length+' 個片段與相關草稿？'+(h?' 包含 '+h+' 個目前隱藏的片段。':'')))return;backup();rows=rows.filter(x=>!ids.includes(x.id));for(let i of ids){delete draft[i];delete args[i]}checked.clear();if(ids.includes(id))id=result()[0]?.id;log('刪除 '+ids.length+' 個片段');mode='內容';render();toast('已刪除，可從操作紀錄還原')}
function backup(){oldRows=structuredClone({rows,draft,cats,colors,pinned})}
function countUse(ids){for(const key of ids)if(by(key))api.recordSnippetUse(key).catch(err=>toast(err.message));for(let i of ids)for(let x of [by(i),draft[i]])if(x){x.n++;x.at=Date.now()}changed()}
async function copyText(t,ids=[]){if(!t)return toast('沒有可複製內容');try{await navigator.clipboard.writeText(t)}catch{let x=document.createElement('textarea');x.value=t;(dlg.open?dlg:shell).append(x);x.select();let ok=document.execCommand('copy');x.remove();if(!ok)return modal('請手動複製','<textarea id="manual" rows="9">'+esc(t)+'</textarea>',B('close','','完成'))}countUse(ids);toast('已複製 '+t.length+' 字')}
function use(r,external=false){if(pref.copy==='原文'&&!external)return copyText(r.body,[r.id]);if(manual(r).length){return activate(r.id,'填寫參數')}let text=produce(r,r.id).text;copyText(text,[r.id])}
function variable(prefix=0){let el=$('body');cursor=[el.selectionStart-prefix,el.selectionEnd];varPrefix=prefix;modal('插入變數',search('varQ','搜尋變數或欄位名稱','')+'<div id="varList"></div><label>自訂參數名稱<input id="variable" placeholder="subject" maxlength="50"></label>',B('close','','取消')+B('varNew','plus','插入自訂參數','primary'));listVars();$('varQ').focus()}
function listVars(){let q=$('varQ').value.toLowerCase();$('varList').innerHTML=[['最近插入',recentVars],['日期及常用資料',[...auto,'customer','clipboard']],['工作區',['record.title','record.notes']],...fieldGroups,['目前片段',keys(cur())]].map(([g,ks])=>{let a=ks.filter(k=>(k+labels[k]).toLowerCase().includes(q));return a.length?'<h3>'+esc(g)+'</h3><div class="flex wrap" data-style="margin:7px 0 14px">'+a.map(k=>B('var:'+k,'param',esc(labels[k]||k)+' <small>'+esc(k)+'</small>','ghost',k)).join('')+'</div>':''}).join('')}
function addVar(k){if(!/^[a-zA-Z][\w.-]{0,49}$/.test(k)||['constructor','__proto__','prototype'].includes(k))return toast('請以英文字母開頭，可使用數字、底線、點與連字號');let b=$('body');if(b.value.length+4+k.length-cursor[1]+cursor[0]>100000)return toast('超出 100,000 字');closeDlg();b.setRangeText('{{'+k+'}}',...cursor,'end');recentVars=[k,...recentVars.filter(x=>x!==k)].slice(0,6);b.focus();editInput()}
function define(k){defKey=k;let d=cur().defs?.[k]||{};if(auto.includes(k)||recKey(k)||k==='clipboard')return modal('變數資料','<div class="hint">'+esc(labels[k]||'找不到對應欄位')+'</div><code>{{'+esc(k)+'}}</code>',B('copyKey','copy','複製原始語法')+B('close','','關閉'));
modal('參數設定 · '+k,`<label>顯示名稱<input id="dlabel" value="${esc(d.label||labels[k]||k)}"></label><label>輸入類型${sel('dtype',['單行','多行','選單','日期','數值','是／否'],d.type)}</label><label>選單選項（逗號分隔）<input id="choices" value="${esc(d.choices)}"></label><label>預設值<input id="defaultV" value="${esc(d.value)}"></label>${check('optional','允許留空',d.optional)}<small>同名參數共用輸入值。排列依首次出現順序。</small>`,B('close','','取消')+B('setDef','check','套用至草稿','primary'))}
function settingsDialog(){let P=(k,t)=>check('p-'+k,t,pref[k]),S=(k,t,l)=>'<label>'+t+sel('p-'+k,l,pref[k])+'</label>',N=(k,t,min,max)=>`<label>${t}<input type="number" id="p-${k}" min="${min}" max="${max}" value="${pref[k]}"></label>`;
modal('片段與外觀設定',`<div class="hint">清單與草稿設定保存在本機。外部選擇窗沿用桌面設定。</div><h3>一般與清單</h3><div class="columns">${S('start','啟動分類',['上次位置',...scopes])+S('double','雙擊片段',['編輯','複製','填寫參數'])+S('sort','排序',sorts)+S('copy','快速複製',['智慧代入','原文'])+S('limit','自動常用上限',[5,10,20])+S('min','最少使用次數',[1,2,3,5])+N('recent','最近使用上限',1,100)+N('font','文字大小',12,24)+P('remember','記住選取')+P('groups','依分類分組')+P('stay','固定總覽')+P('dark','深色外觀')+P('mask','遮蔽密碼及敏感分類的清單與內容預覽')}</div>
<h3>編輯與草稿</h3><div class="columns">${P('live','即時預覽參數')+P('mono','等寬字型')+P('wrap','自動換行')+P('keep','重新開啟後保留草稿')}</div><small>切換時自動暫存，正式版本需按儲存。參數輸入、剪貼簿和貼上目標不會持久保存。</small><h3>外部選擇窗</h3><div class="columns">${N('pwidth','寬度',280,800)+N('pheight','高度',240,1000)+N('pfont','字級',12,20)+S('spacing','列距',['精簡','標準'])+S('theme','分類標題',['主題強調色','實色高對比','中性灰'])+S('lines','預覽行數',[0,1,2])+P('count','分類計數')+P('hints','操作提示')+P('rememberFold','記住分類收合')+P('closed','預設收合分類')+P('custom','自訂主色')+'<label>主色<input type="color" id="p-pcolor" value="'+pref.pcolor+'"></label>'}</div><h3>匯入與匯出</h3><div class="columns">${S('export','匯出格式',formats)+S('dup','重複處理',['略過完全重複','保留副本'])}</div><div class="flex wrap">${B('resetSize','reset','還原版面')+B('resetFold','reset','重設分類收合')+B('clearDraft','trash','清除草稿','bad')}</div>`,B('close','','取消')+B('savePref','save','套用設定','primary'),true)}
function advanced(){modal('篩選片段',`<label>內容類型${sel('ft',['全部','純文字','含變數'],filter.type)}</label><label>標籤<input id="ftag" value="${esc(filter.tag)}"></label><div class="columns">${sel('when',['最近使用','最近修改'],filter.when)+sel('days',['不限',1,7,30,90],filter.days)}</div><small>期間單位為天</small>${check('rec','需要工作區紀錄',filter.rec)+check('pin','已釘選',filter.pin)+check('hot','有快捷鍵',filter.hot)+check('unused','尚未使用',filter.unused)}`,B('clear','reset','清除篩選')+B('applyF','check','套用篩選','primary'))}
function categoryDialog(c){menuCat=c;modal(c?'管理分類':'新增分類',`<label>分類名稱<input id="cn" maxlength="60" value="${esc(c)}"></label><label>分類顏色<input type="color" id="cc" value="${c?color(c):pal[cats.length%7]}"></label><small>使用現有名稱可合併分類。移除分類會保留片段。</small>`,(c?B('rmCat','trash','移除分類','bad'):'')+B('close','','取消')+B('saveCat','check','儲存','primary'))}
function changeCat(remove=false){let c=menuCat,n=remove?'':$('cn').value.trim();if(!remove&&(!n||scopes.includes(n)))return toast('請使用其他名稱');if((remove||n!==c&&cats.includes(n))&&!confirm(remove?'移除分類並保留所有片段？':'合併到現有分類？'))return;backup();if(c&&c!==n){cats=cats.filter(x=>x!==c);for(let r of [...rows,...Object.values(draft)])if(r.cat===c)r.cat=n;pinned=pinned.filter(x=>x!==c)}if(n){colors[n]=$('cc').value;if(!cats.includes(n))cats.push(n)}closeDlg();switchScope(n||'未分類')}
let mergeRows,merged,sep='空白行';
function merge(){mergeRows=chosen();if(!mergeRows.length)return;if(mergeRows.reduce((n,r)=>n+r.body.length,0)>100000)return toast('合併內容超過 100,000 字');modal('合併複製 · '+mergeRows.length+' 項',`<div class="flex wrap">${sel('sep',['空白行','換行','自訂'],sep)}<input id="delimiter" placeholder="自訂分隔符" hidden>${check('titles','包含名稱',true)+check('shared','同名共用參數',true)}</div><div class="muted">依清單順序合併，隱藏的已選片段列於最後。</div><div id="comb"></div>`,B('close','','取消')+B('mergeRaw','file','複製原文')+B('copyPV','copy','複製結果','primary'),true);joinItems()}
function joinItems(){sep=$('sep').value;$('delimiter').hidden=sep!=='自訂';let defs={},share=flag('shared');merged={body:mergeRows.map((r,i)=>(flag('titles')?r.name+'\n':'')+r.body.replace(regex,(m,k)=>{let key=share||recKey(k)||auto.includes(k)||k==='clipboard'?k:'s'+i+'.'+keys(r).indexOf(k);defs[key]={...r.defs?.[k],label:(key===k?'':r.name+' · ')+(r.defs?.[k]?.label||labels[k]||k)};return '{{'+key+'}}'})).join(sep==='空白行'?'\n\n':sep==='換行'?'\n':$('delimiter').value),defs};$('comb').innerHTML=fields(merged,'combo');prepare(merged,'combo')}
function picker(){window.desktopAPI.openFloatingTool('snippets').catch(err=>toast(err.message))}
async function put(text,ids){
 try{await window.workflowAPI.pasteResult(text);countUse(ids);toast('已貼上')}
 catch(error){toast(error.message)}
}
function quickStatus(){
 const name=$('quickN').value.trim(),cat=$('quickC').value.trim(),body=$('quickB').value;
 const message=all().length>=500?'已達 500 個片段上限':!name?'請輸入名稱':scopes.includes(cat)?'請使用其他分類名稱':!body.trim()?'請輸入文字內容':'';
 $('quickState').textContent=(message||'可儲存')+' · '+body.length.toLocaleString()+' / 100,000 字元';
 dlg.querySelector('[data-a="quickSave"]').disabled=Boolean(message);
}
function capture(){modal('快速新增片段',`<label>名稱（必填）<input id="quickN" required maxlength="100"></label><label>分類<input id="quickC" maxlength="60" list="qcats" value="${esc(cats.includes(scope)?scope:'')}"></label><datalist id="qcats">${opt(cats)}</datalist><label>文字內容（必填）<textarea maxlength="100000" required rows="7" id="quickB"></textarea></label><small id="quickState" role="status"></small>`,B('close','','取消')+B('quickSave','save','儲存','primary','儲存片段（Ctrl+Enter）'));quickStatus();$('quickN').focus()}


const formats=['JSON','CSV','Excel','TXT','Markdown'],flag=k=>!!root.querySelector('[data-c="'+k+'"]')?.checked;
let expRows,imports=[],sheets=[],jsonSrc=null,pending=[],importEpoch=0;
function exporting(list){expRows=list;modal('匯出片段 · '+list.length+' 項',`<label>格式${sel('format',formats,pref.export)}</label>${check('expHot','JSON 包含快捷鍵',false)}<small>本次範圍包含目前顯示的草稿。參數填寫值、剪貼簿及外部目標不會匯出。Excel 採用 XLSX。</small><div class="preview">${esc(list.slice(0,8).map(r=>r.name).join('\n'))}</div>`,B('close','','取消')+B('exportNow','download','匯出','primary'))}
const tableFor=a=>[['name','category','body','tags'],...a.map(r=>[r.name,r.cat,r.body,r.tags||''])],csvOf=a=>'\ufeff'+a.map(row=>row.map(x=>'"'+String(x).replace(/"/g,'""').replace(/^\s*[=+@-]/,s=>"'"+s)+'"').join(',')).join('\r\n');
async function exportNow(){let f=$('format').value,t=tableFor(expRows);if(f==='Excel'&&t.some(row=>row.some(cell=>String(cell).length>32767)))throw Error('Excel 單格上限 32,767 字，請改用 JSON 或 CSV 保留全文');let out=f==='JSON'?JSON.stringify(expRows.map(({name,cat,body,hot,tags,defs,pin})=>({name,category:cat,body,tags,defs,pin,hot:flag('expHot')?hot:undefined})),null,2):f==='CSV'?csvOf(t):f==='Excel'?t:expRows.map(r=>(f==='Markdown'?'## ':'')+r.name+'\n\n'+r.body).join('\n\n');await saveFile('Snippets.'+(({Excel:'xlsx',Markdown:'md'})[f]||f.toLowerCase()) ,out)}
function importUI(){importEpoch++;sheets=[];pending=[];jsonSrc=null;imports=[];modal('匯入片段',`<div class="flex wrap"><strong class="accent">1　選擇來源</strong> › 2　欄位對應 › 3　預覽 › 4　確認</div><div id="drop" class="box stack" data-style="border-style:dashed"><label>拖放或選擇 CSV、TSV、XLSX 或 JSON（2 MB 以內）<input type="file" accept=".csv,.tsv,.xlsx,.json" id="src"></label><div id="sheets"></div><label>或貼上表格<textarea id="csv" rows="4" placeholder="name,category,body"></textarea></label><div class="flex wrap">${B('sample','file','載入範例')+B('template','download','下載範本')+B('read','next','讀取欄位')}</div></div><div id="map"></div><div id="review"></div>`,B('close','','取消')+B('commitImport','check','確認新增','primary'),true);dlg.querySelector('[data-a=commitImport]').disabled=true;$('drop').ondragover=e=>e.preventDefault();$('drop').ondrop=e=>{e.preventDefault();readFile(e.dataTransfer.files[0])}}
function parse(s){let rows=[],row=[],cell='',quote=false,sep=s.split('\n')[0].includes('\t')?'\t':',';s=s.replace(/^\ufeff/,'').replace(/\r\n?/g,'\n')+'\n';for(let i=0;i<s.length;i++){let c=s[i];if(c==='"'){if(quote&&s[i+1]==='"'){cell+=c;i++}else quote=!quote}else if(!quote&&(c===sep||c==='\n')){row.push(cell);cell='';if(c==='\n'){if(row.some(Boolean))rows.push(row);row=[]}}else cell+=c}if(quote)throw Error('CSV 引號未關閉');return rows}
function invalidate(){pending=[];if($('review')){$('review').innerHTML='';dlg.querySelector('[data-a=commitImport]').disabled=true}}
async function readFile(file){if(!file)return;let e=++importEpoch;invalidate();$('map').innerHTML='';$('sheets').innerHTML='';$('csv').value='';jsonSrc=null;try{if(file.size>2097152)throw Error('檔案超過 2 MB');
if(/\.xlsx$/i.test(file.name)){let out=(await api.snippetSheet(file)).sheets.map(x=>[x.name,x.rows]);if(e!==importEpoch)return;sheets=out;$('sheets').innerHTML='工作表 '+sel('sheet',out.map(x=>x[0]));mapCols(out[0][1])}
else{let s=await file.text();if(e!==importEpoch)return;if(/\.json$/i.test(file.name)){jsonSrc=JSON.parse(s);mapCols(tableFor(jsonSrc.map(r=>({...r,cat:r.category}))))}else{$('csv').value=s;mapCols(parse(s))}}}catch(err){toast('無法讀取檔案 · '+err.message)}}
function mapCols(a){invalidate();if(!a?.length||a.length>501||a.some(x=>x.length>20)||new Blob([JSON.stringify(a)]).size>2097152)return toast('請提供標題及最多 500 筆、20 欄、2 MB 的資料');imports=a;let fields=['名稱','分類','文字內容','標籤'];$('map').innerHTML='<div class="columns">'+fields.map((t,i)=>'<label>'+t+'<select id="col'+i+'"><option value="-1">略過</option>'+a[0].map((v,j)=>'<option value="'+j+'" '+([/^(name|名稱|標題)$/i,/^(category|分類|類型)$/i,/^(body|text|content|文字內容|文字|內容)$/i,/^(tags|標籤)$/i][i].test(v)?'selected':'')+'>'+esc(v)+'</option>').join('')+'</select></label>').join('')+'<label>預設分類<input id="fallback" maxlength="60"></label><label>完全重複時'+sel('dup',['略過完全重複','保留副本'],pref.dup)+'</label></div><br>'+B('review','view','預覽匯入');$('map').scrollIntoView({block:'nearest'})}
function reviewImport(){invalidate();if($('col0').value==='-1'||$('col2').value==='-1')return toast('請對應名稱與文字內容');let key=r=>JSON.stringify([r.name,r.cat,r.body]),seen=new Set(all().map(key)),skip=0,fail=0;let lines=imports.slice(1).map((row,i)=>{let [name,cat,body,tags]=[0,1,2,3].map(k=>String(row[$('col'+k).value]??''));cat=cat.trim()||$('fallback').value.trim();let src=jsonSrc?.[i]||{},r={id:uid(),name:name.trim(),cat,body,tags,n:0,at:0,mod:Date.now(),defs:{},hot:String(src.hot||''),pin:!!src.pin},t='新增';for(let k of keys(r)){let d=src.defs?.[k];if(d&&typeof d==='object'&&/^(單行|多行|日期|數值|是／否|選單)$/.test(d.type))r.defs[k]={type:d.type,value:String(d.value||''),label:String(d.label||k),choices:String(d.choices||''),optional:!!d.optional}}
if(!r.name||!body.trim()||name.length>100||cat.length>60||body.length>100000||scopes.includes(cat)){fail++;t='缺值、長度或分類錯誤'}else if(seen.has(key(r))&&!$('dup').selectedIndex){skip++;t='略過重複'}else if(all().length+pending.length>=500){fail++;t='已達上限'}else{seen.add(key(r));pending.push(r)}return `<div class="flex"><small>${i+2}</small><span class="grow ell">${esc(name)} · ${esc(cat)}</span>${t}</div>`});$('review').innerHTML=`<h3>可新增 ${pending.length}　略過 ${skip}　錯誤 ${fail}</h3><div class="config">${lines.join('')}</div>`;dlg.querySelector('[data-a=commitImport]').disabled=!pending.length;$('review').scrollIntoView({block:'nearest'})}
function batchMenu(el,e){menu(el,[['merge','copy','合併複製'],['class','folder','批次分類'],['pins','pin','切換釘選'],['copies','file','批次建立副本'],['export','download','匯出所選'],null,['invert','check','反向勾選目前結果'],['cancelSel','x','取消勾選'],null,['deleteAll','trash','刪除所選…']],e)}
function rowMenu(el,i,e){if(checked.has(i)&&checked.size>1)return batchMenu(el,e);menu(el,[['use:'+i,'play','使用片段'],['raw:'+i,'copy','複製原文'],['launch:'+i,'clip','複製啟動參數'],null,['edit:'+i,'edit','編輯片段','Ctrl E'],['clone:'+i,'file','建立副本','Ctrl D'],['pin:'+i,'pin',(draft[i]||by(i)).pin?'取消釘選':'釘選'],['singleClass:'+i,'folder','移至分類'],['singleExport:'+i,'download','匯出片段'],null,['delete:'+i,'trash','刪除片段…']],e)}
const shortcuts=[['F11','專注模式／還原'],['Ctrl N','新增片段'],['Ctrl S','儲存'],['Ctrl F','搜尋'],['Ctrl E / F2','編輯或重新命名'],['Ctrl D','建立副本'],['Ctrl C','智慧複製'],['Ctrl Shift C','複製原文'],['Ctrl Enter','填寫或複製結果'],['Ctrl Shift Enter','貼回'],['Ctrl A','全選篩選結果'],['↑ ↓','移動焦點'],['Delete','刪除'],['Esc','返回上一層']];
function perform(code,el=shell,e){let [a,...tail]=code.split(':'),v=tail.join(':'),r=cur(),x=draft[v]||by(v),ids=[...checked];if(!pop.hidden)pop.hidden=true;
switch(a){
case 'close':closeDlg();break;
case 'side':if(innerWidth<=1030)mobile=!mobile;else pref.hide=!pref.hide;render();break;
case 'theme':pref.dark=!pref.dark;render();break;
case 'newOptions':return menu(el,[['capture','plus','快速新增'],['fromBuffer','copy','從剪貼簿新增'],['browser','message','瀏覽器右鍵新增'],null,['import','upload','匯入片段']]);
case 'fromBuffer':return captureClipboard();
case 'more':{
 const improved=document.documentElement.dataset.toolDesign==='improved';
 return menu(el,[...(innerWidth<950?[['templates','param','參數範本'],['log','clock','操作紀錄'],null]:[]),...(improved?[]:[['browser','message','瀏覽器右鍵新增']]),['picker','panel','外部選擇窗'],null,...(improved?[]:[['import','upload','匯入片段']]),['export','download','匯出目前範圍'],null,['keys','help','快捷鍵'],['prefs','settings','片段與外觀設定'],['classic','list','舊版片段管理']]);
}
case 'textSettings':return window.settingsUI.openCategory('snippets');
case 'keys':return modal('鍵盤操作',shortcuts.map(([k,t])=>'<div class="flex between">'+t+'<kbd>'+k+'</kbd></div>').join('')+'<small>編輯文字時保留系統文字操作快捷鍵。</small>');
case 'scope':return switchScope(v);
case 'cats':pref.fold=!pref.fold;changed();break;
case 'new':blank();break;
case 'catNew':categoryDialog('');break;
case 'catEdit':categoryDialog(v);break;
case 'catAdd':blank(null,v);break;
case 'catPin':pinned=pinned.includes(v)?pinned.filter(k=>k!==v):[...pinned,v];changed();break;
case 'catSelect':scoped(v).forEach(z=>checked.add(z.id));drawList();break;
case 'catExport':exporting(scoped(v));break;
case 'rmCat':changeCat(true);break;
case 'saveCat':changeCat();break;
case 'filter':advanced();break;
case 'applyF':filter={};if($('ft').selectedIndex)filter.type=$('ft').value;for(let k of ['pin','hot','unused','rec'])if(flag(k))filter[k]=true;if($('ftag').value)filter.tag=$('ftag').value;if($('days').selectedIndex){filter.days=$('days').value;filter.when=$('when').value}closeDlg();render();break;
case 'tag':filter.tag=v;render();break;
case 'clear':q='';filter={};if(dlg.open)closeDlg();render();break;
case 'sort':return menu(el,[...sorts.map((t,i)=>['sortBy:'+i,pref.sort===t?'check':'sort',t]),null,...densities.map((t,i)=>['density:'+i,pref.density===i?'check':'list',t])]);
case 'sortBy':pref.sort=sorts[+v];if(sortNames[+v])window.settingsUI.update({snippetSort:sortNames[+v]});render();break;
case 'density':pref.density=+v;render();break;
case 'group':pref.groups=!pref.groups;render();break;
case 'fold':folds=folds.includes(v)?folds.filter(x=>x!==v):[...folds,v];changed();break;
case 'foldall':folds=[...cats,'未分類'];changed();break;
case 'unfold':folds=[];changed();break;
case 'panel':shown=!shown;wide=false;render();break;
case 'stay':pref.stay=!pref.stay;render();break;
case 'height':pref.editorHeight=0;render();break;
case 'markdown':pref.markdown=!pref.markdown;render();break;
case 'wide':case 'mono':case 'wrap':{let t=$('body'),pos=t?[t.selectionStart,t.selectionEnd,t.scrollTop]:null;if(a==='wide')wide=!wide;else pref[a]=!pref[a];render();$('detail').querySelector('[data-a=wide]')?.focus({preventScroll:true});if(pos){$('body').focus();$('body').setSelectionRange(...pos.slice(0,2));$('body').scrollTop=pos[2]}break}
case 'mode':mode=v;render();break;
case 'missing':{
 updatePreview();
 const container=dlg.open?dlg:$('detail');
 const field=snapshot?.missing.map(key=>missingInput(container,key)).find(Boolean);
 field?.focus();field?.scrollIntoView({block:'nearest'});break;
}
case 'params':activate(id,'填寫參數');break;
case 'row':rowMenu(el,v);break;
case 'pin':pin([v]);break;
case 'use':use(x);break;
case 'clone':blank(x);break;
case 'edit':activate(v,'編輯');break;
case 'save':saveItem();break;
case 'raw':copyText(x.body,[v]);break;
case 'draftCopy':copyText(r.body,[id]);break;
case 'savedCopy':copyText(by(id)?.body);break;
case 'cancelEdit':
 if(!draft[id]){mode='內容';render();break}
 modal('尚有未儲存的修改','要保留草稿，稍後繼續編輯嗎？',B('close','','繼續編輯')+B('dropEdit','','放棄修改','bad')+B('keepEdit','','保留草稿','primary'));break;
case 'keepEdit':closeDlg();mode='內容';render();toast('已保留草稿');break;
case 'dropEdit':closeDlg();delete draft[id];if(!by(id))id=result()[0]?.id;mode='內容';render();break;
case 'versions':menu(el,[['discard','trash','放棄草稿'],['draftCopy','copy','複製目前內容'],...(by(id)?[['savedCopy','copy','複製已儲存版本']]:[]),['params','param','使用草稿填寫參數'],['clone:'+id,'file','建立副本']]);break;
case 'discard':if(draft[id]&&!confirm('放棄目前草稿？'))return;delete draft[id];if(!by(id))id=result()[0]?.id;mode='內容';render();break;
case 'zoom':modal(r.name,'<pre>'+esc(r.body)+'</pre>',B('raw:'+id,'copy','複製原文')+B('close','','關閉'),true);break;
case 'launch':copyText('--open-item snippet '+v);break;
case 'delete':del([v]);break;
case 'insert':variable();break;
case 'var':addVar(v);break;
case 'varNew':addVar($('variable').value);break;
case 'def':define(v);break;
case 'copyKey':copyText('{{'+defKey+'}}');break;
case 'setDef':{let d={label:$('dlabel').value,type:$('dtype').value,choices:$('choices').value,value:$('defaultV').value,optional:flag('optional')};if(d.type==='選單'&&(!d.choices||d.value&&!d.choices.split(',').includes(d.value)))return toast('請檢查選項及預設值');editInput({key:defKey,value:d});delete args[id];closeDlg();render();break}
case 'find':$('findbar').hidden=!$('findbar').hidden;if(!$('findbar').hidden)$('find').focus();break;
case 'replace':{let s=$('find').value;if(!s)return;let b=$('body').value.split(s).join($('replacement').value);if(b.length>100000)return toast('超過 100,000 字');$('body').value=b;editInput();break}
case 'refresh':updatePreview();break;
case 'resetArgs':{args[formSlot]={};delete selectedRecord[formSlot];if(!dlg.open)drawDetail();else if(formSlot==='combo')joinItems();break}
case 'readClip':{let slot=formSlot;navigator.clipboard?.readText().then(t=>{if(slot===formSlot){let input=(dlg.open?dlg:$('detail')).querySelector('[data-val=clipboard]');if(input){input.value=t.slice(0,20000);input.dispatchEvent(new Event('input',{bubbles:true}))}}}).catch(()=>toast('請直接貼入文字'));break}
case 'copyPV':case 'pastePV':{if(!snapshot?.ok)return toast('請先完成參數並更新預覽');let group=formSlot==='combo'?mergeRows.map(x=>x.id):[formModel.id];if(a==='copyPV')copyText(snapshot.text,group);else put(snapshot.text,group);break}
case 'batch':batchMenu(el);break;
case 'cancelSel':checked.clear();drawList();break;
case 'invert':for(let x of result())checked.has(x.id)?checked.delete(x.id):checked.add(x.id);drawList();break;
case 'pins':pin(ids);break;
case 'copies':if(all().length+ids.length>500)return toast('超過 500 項');backup();for(let r of chosen())rows.push({...structuredClone(r),id:uid(),name:r.name.slice(0,96)+' 副本',pin:false,hot:'',n:0,at:0});checked.clear();log('批次建立副本');switchScope('全部片段');break;
case 'merge':args.combo=Object.create(null);delete selectedRecord.combo;merge();break;
case 'mergeRaw':copyText(merged.body,mergeRows.map(x=>x.id));break;
case 'deleteAll':del(ids);break;
case 'class':case 'singleClass':tempIds=v?[v]:ids;modal('移動 '+tempIds.length+' 個片段','<label>目標分類<input maxlength="60" id="newClass" list="listCat" placeholder="空白代表未分類"></label><datalist id="listCat">'+opt(cats)+'</datalist>',B('close','','取消')+B('move','','套用分類','primary'));break;
case 'move':{let c=$('newClass').value.trim();if(scopes.includes(c))return toast('請使用其他名稱');backup();if(c&&!cats.includes(c))cats.push(c);for(let i of tempIds)for(let item of [by(i),draft[i]])if(item)item.cat=c;closeDlg();log('移動 '+tempIds.length+' 項');switchScope(c||'未分類');break}
case 'legacyCapture':case 'capture':capture();break;
case 'templates':{
 const selected=by(id);
 if(draft[id])return toast('請先儲存片段，或在草稿的「填寫參數」分頁預覽。');
 const item=selected&&keys(selected).length?selected:rows.find(item=>keys(item).length)||selected;
 return window.productivityUI.openSection('parameters',{snippetId:item?.id});
}
case 'browser':api.setupBrowserSnippets().then(()=>toast('請在瀏覽器載入擴充功能')).catch(err=>toast(err.message));break;
case 'classic':page.classList.remove('sn-ready');break;
case 'quickSave':{let name=$('quickN').value.trim(),cat=$('quickC').value.trim(),body=$('quickB').value;if(!name||!body.trim()||scopes.includes(cat)||all().length>=500)return toast('請檢查名稱、分類、內容或容量');if(cat&&!cats.includes(cat))cats.push(cat);let i=uid();rows.unshift({name,cat,body,id:i,n:0,at:0,mod:Date.now(),defs:{}});closeDlg();switchScope('全部片段');activate(i);break}
case 'picker':picker();break;
case 'prefs':settingsDialog();break;
case 'savePref':for(let k of Object.keys(pref)){let z=$('p-'+k),c=root.querySelector('[data-c="p-'+k+'"]');if(z){if(!z.reportValidity())return;pref[k]=typeof pref[k]==='number'?Number(z.value):z.value}if(c)pref[k]=c.checked}closeDlg();render();saveSettings().catch(err=>toast(err.message));break;
case 'resetFold':pickerFolds=[];folds=[];persist();toast('已重設');break;
case 'resetSize':pref.left=238;pref.right=0;pref.editorHeight=0;wide=false;closeDlg();render();break;
case 'clearDraft':if(confirm('清除所有草稿？')){draft={};closeDlg();switchScope('全部片段')}break;
case 'log':modal('本次操作與最近紀錄','<small>最多 60 筆。備份只保留本次頁面最近一次刪除、批次或匯入前的狀態。</small>'+historyLog.map(([d,t])=>'<div class="box">'+esc(t)+'<br><small>'+esc(d)+'</small></div>').join('')+(historyLog.length?'':'尚無紀錄'),(oldRows?B('undo','reset','還原最近備份'):'')+B('close','','關閉'));break;
case 'undo':if(oldRows&&confirm('還原最近備份？之後的編輯也會被取代。')){({rows,draft,cats,colors,pinned}=oldRows);oldRows=null;closeDlg();switchScope('全部片段')}break;
case 'import':importUI();break;
case 'sample':$('csv').value='name,category,body\n驗收通知,部署與維護,請驗收 {{program}}。\n驗收通知,部署與維護,請驗收 {{program}}。\n,測試,空白名稱\n週報,日常回覆,本週工作摘要';action('read');break;
case 'template':saveFile('Snippets-template.csv',csvOf([['name','category','body','tags'],['通知','工作','請確認 {{program}}','測試']])).catch(err=>toast(err.message));break;
case 'read':jsonSrc=null;try{mapCols(parse($('csv').value))}catch(err){toast(err.message)}break;
case 'review':reviewImport();break;
case 'commitImport':if(pending.length){backup();rows.unshift(...pending);for(let r of pending)if(r.cat&&!cats.includes(r.cat))cats.push(r.cat);log('匯入 '+pending.length+' 項');closeDlg();switchScope('全部片段');activate(pending[0].id);toast('已新增 '+pending.length+' 項，操作紀錄可還原')}break;
case 'singleExport':case 'export':exporting(v?[x]:ids.length?chosen():result());break;
case 'exportNow':exportNow().then(()=>{closeDlg();toast('已產生匯出檔')}).catch(err=>toast(err.message));break;
case 'conflictCopy':closeDlg();blank(r);break;
case 'testHot':closeDlg();use(x);break;
}}


root.addEventListener('click',e=>{let t=e.target,b=t.closest('[data-a]');if(!pop.contains(t))pop.hidden=true;if(b)return action(b.dataset.a,b,e);let row=t.closest('[data-id]');if(row){let i=row.dataset.id;if(e.ctrlKey||e.metaKey||e.shiftKey||t.tagName==='INPUT')return toggleCheck(i,e.ctrlKey||e.metaKey,e.shiftKey);if(lastClick.id===i&&performance.now()-lastClick.time<380){lastClick={};return dbl(i)}lastClick={id:i,time:performance.now()};activate(i)}else if(t.id==='all'){for(let r of result())t.checked?checked.add(r.id):checked.delete(r.id);drawList()}else if(t===dlg&&e.clientX<dlg.getBoundingClientRect().left)closeDlg()});
let lastClick={};function dbl(i){if(pref.double==='複製')use(draft[i]||by(i));else activate(i,pref.double)}
root.addEventListener('contextmenu',e=>{if(e.target.closest('input,textarea,select,[contenteditable]'))return;let b=e.target.closest('[data-cat],[data-id]');if(!b)return;e.preventDefault();let v=b.dataset.cat,i=b.dataset.id;if(v)return menu(b,[['catAdd:'+v,'plus','在此新增片段'],['catEdit:'+v,'edit','管理、合併或移除分類'],['catPin:'+v,'pin','切換分類釘選'],['catSelect:'+v,'check','勾選整個分類'],['catExport:'+v,'download','匯出分類']],e);if(!checked.has(i)){checked.clear();id=i;mode='內容';drawList();drawDetail()}rowMenu(b,i,e)});
root.addEventListener('input',e=>{let t=e.target,k=t.id;
if(['quickN','quickC','quickB'].includes(k))quickStatus();
if(k==='q'){q=t.value;drawList();$('rows').scrollTop=0}
if(k==='sq'){sq=t.value;sidebar()}
if(['name','cat','body','tags','hot'].includes(k)){editInput();if(k==='body'&&e.inputType==='insertText'&&!e.isComposing&&t.value.slice(t.selectionStart-2,t.selectionStart)==='{{')variable(2)}
if(k==='varQ')listVars();if(k==='recordQ'){for(let opt of $('record').options)opt.hidden=!!opt.value&&!opt.text.toLowerCase().includes(t.value.toLowerCase())}
if(k==='csv'){$('map').innerHTML='';$('sheets').innerHTML='';importEpoch++;invalidate()}if(t.closest('#map'))invalidate();if(k==='delimiter')joinItems();
if(t.dataset.val||k==='record'){if(k==='record')selectedRecord[formSlot]=t.value;else args[formSlot][t.dataset.val]=t.value;snapshot=null;let root=dlg.open?dlg:$('detail');root.querySelectorAll('[data-a="copyPV"],[data-a="pastePV"]').forEach(b=>b.disabled=true);root.querySelector('#err').textContent=pref.live?'更新中…':'請按重新產生預覽';clearTimeout(timeout);if(pref.live)timeout=setTimeout(updatePreview,180)}});
root.addEventListener('change',e=>{let t=e.target,k=t.id;if(k==='sep'||['titles','shared'].includes(t.dataset.c))joinItems();if(k==='src')readFile(t.files[0]);if(k==='sheet')mapCols(sheets[t.selectedIndex][1])});
function resize(k,v){
 if(k==='right'&&!v){pref.right=0;shell.style.setProperty('--right','38%');persist();return}
 pref[k]=Math.max(k==='left'?200:380,Math.min(k==='left'?360:Math.floor($('detail').parentElement.clientWidth*.6),v));shell.style.setProperty('--'+k,pref[k]+'px');persist()}
root.addEventListener('pointerdown',e=>{let t=e.target,k=t.dataset.grip;if(!k)return;e.preventDefault();let w=t.parentElement.offsetWidth;t.setPointerCapture(e.pointerId);t.onpointermove=x=>{if(t.hasPointerCapture(x.pointerId))resize(k,w+(x.clientX-e.clientX)*(k==='left'?1:-1))};t.ondblclick=()=>resize(k,k==='left'?238:0)});
dlg.addEventListener('cancel',e=>{e.preventDefault();closeDlg()});
function focusSearch(){
 if(!$('q'))return;
 $('q').focus();$('q').select();
}
root.addEventListener('click',e=>{if(e.target.closest('[data-find]'))focusSearch()});
window.addEventListener('keydown',e=>{
 if(e.isComposing||e.defaultPrevented||!(e.ctrlKey||e.metaKey)||e.key.toLowerCase()!=='f'||
  !host.getClientRects().length||document.querySelector('dialog[open]')||dlg.open)return;
 e.preventDefault();e.stopPropagation();pop.hidden=true;
 if(root.activeElement?.id==='body'&&!e.shiftKey){if($('findbar').hidden)action('find');$('find')?.focus();return}
 focusSearch();
},true);
root.addEventListener('keydown',e=>{e.stopPropagation();if(e.isComposing)return;let k=e.key.toLowerCase(),t=e.target,ctrl=e.ctrlKey||e.metaKey,input=/INPUT|TEXTAREA|SELECT/.test(t.tagName),stop=()=>e.preventDefault();
if(!pop.hidden){
 if(['escape','arrowleft','tab'].includes(k)){if(k!=='tab')stop();pop.hidden=true;menuAnchor?.focus?.({preventScroll:true});return}
 if(['arrowup','arrowdown','home','end'].includes(k)){stop();const bs=[...pop.querySelectorAll('button:not(:disabled)')];bs[k==='home'?0:k==='end'?bs.length-1:(bs.indexOf(t)+(k==='arrowdown'?1:-1)+bs.length)%bs.length]?.focus()}
 return
}
if(!input&&(k==='contextmenu'||k==='f10'&&e.shiftKey)&&t.closest('[data-cat],[data-id]')){stop();t.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));return}
if(dlg.open&&k==='enter'&&ctrl&&!e.repeat&&!e.shiftKey&&e.keyCode!==229&&dlg.querySelector('#quickB')){
 stop();dlg.querySelector('[data-a="quickSave"]').click();return;
}
if(dlg.open){if(k==='enter'&&ctrl&&dlg.querySelector('#pv')){stop();action(e.shiftKey?'pastePV':snapshot?.ok?'copyPV':'refresh')}return}
if(k==='f11'&&shown&&cur()){stop();action('wide');return}
if(k==='escape'){stop();if(wide)return action('wide');if(checked.size)action('cancelSel');else if(mobile)action('side');else if(wide)action('wide');else if(mode!=='內容')action('mode:內容');else if(shown)action('panel');return}
if(t.closest('[data-slot]')&&ctrl&&k==='enter'){stop();action(e.shiftKey?'pastePV':'copyPV');return}
if(ctrl&&k==='s'&&mode==='編輯'&&shown){stop();action('save');return}if(ctrl&&k==='f'){stop();if(t.id==='body')return action('find');$('q').focus();$('q').select();return}
if(input)return;if(ctrl&&k==='n'){stop();blank();return}if(!cur())return;
if(ctrl&&k==='a'){stop();result().forEach(x=>checked.add(x.id));drawList();return}
if(ctrl&&k==='c'&&!window.getSelection().toString()){stop();if(checked.size>1)merge();else action((e.shiftKey?'raw:':'use:')+(checked.size?[...checked][0]:id));return}
if(ctrl&&k==='d'){stop();blank(cur());return}
if(k==='f2'||ctrl&&k==='e'){stop();activate(id,'編輯');$('name').select();return}
if(k==='delete'){stop();action(checked.size?'deleteAll':'delete:'+id);return}
if(k==='enter'&&ctrl){stop();action(shown&&mode==='填寫參數'?e.shiftKey?'pastePV':'copyPV':'params');return}
if(k==='enter'&&t.dataset.id){stop();activate(t.dataset.id);return}
if(k==='arrowup'||k==='arrowdown'){stop();let i=order[Math.max(0,Math.min(order.length-1,order.indexOf(t.dataset.id||id)+(k==='arrowdown'?1:-1)))];if(!i)return;if(e.shiftKey)toggleCheck(i,ctrl,true);else if(!ctrl)activate(i);root.querySelector('[data-id="'+i+'"]')?.focus()}
if(t.dataset.grip&&['arrowleft','arrowright'].includes(k)){stop();resize(t.dataset.grip,t.parentElement.offsetWidth+(k==='arrowleft'?-12:12)*(t.dataset.grip==='left'?1:-1))}
});
let wasMobile=innerWidth<=1030,wasNarrow=innerWidth<=790;window.addEventListener('resize',()=>{if(!baseline)return;if(wasMobile!==(innerWidth<=1030)){wasMobile=innerWidth<=1030;mobile=false;render()}if(wasNarrow!== (innerWidth<=790)){wasNarrow=innerWidth<=790;shown=!wasNarrow;render()}});

const sortNames=['','name-asc','name-desc','recent','frequent',''];
function pullPreferences(state){
 const ui=window.settingsUI.get(),p=window.snippetPickerModel.normalize(state.preferences?.snippetPicker);
 if(!baseline){
  if(!saved.pref?.sort)pref.sort=sorts[sortNames.indexOf(ui.snippetSort)]||sorts[0];
  if(!id&&pref.remember)id=localStorage.getItem('bfs-last-snippet-id');
  pref.dark=saved.pref?.dark??(ui.theme==='dark');
 }
 if(lastSort&&lastSort!==ui.snippetSort)pref.sort=sorts[sortNames.indexOf(ui.snippetSort)]||sorts[0];
 lastSort=ui.snippetSort;
 showFrequent=ui.snippetFrequent!==false;
 if(!showFrequent&&scope==='常用')scope='全部片段';
 Object.assign(pref,{limit:ui.snippetFrequentLimit||5,min:ui.snippetFrequentMinUses||2,
  pwidth:p.width,pheight:p.height,pfont:p.fontSize,spacing:p.density==='compact'?'精簡':'標準',
  theme:({accent:'主題強調色',strong:'實色高對比',neutral:'中性灰'})[p.groupTone],
  lines:p.previewLines,count:p.showCounts,hints:p.showHint,rememberFold:p.rememberGroups,
  custom:!!p.accent,pcolor:p.accent||settings.pcolor,closed:!p.defaultExpanded});
}
async function saveSettings(){
 const snippetPicker={width:pref.pwidth,height:pref.pheight,fontSize:pref.pfont,density:pref.spacing==='精簡'?'compact':'comfortable',
 groupTone:({'主題強調色':'accent','實色高對比':'strong','中性灰':'neutral'})[pref.theme],
 accent:pref.custom?pref.pcolor:'',previewLines:pref.lines,showCounts:pref.count,showHint:pref.hints,rememberGroups:pref.rememberFold,defaultExpanded:!pref.closed};
 await window.desktopAPI.configure({snippetPicker});
 const sort=sortNames[sorts.indexOf(pref.sort)];
 window.settingsUI.update({snippetFrequentLimit:pref.limit,snippetFrequentMinUses:pref.min,...(sort?{snippetSort:sort}:{})});
 toast('設定已套用');
}
function connectRecords(doc){
 const sheets=new Map(doc.sheets.filter(s=>!s.deletedAt).map(s=>[s.id,s]));
 fieldGroups.splice(0);records.splice(0);
 for(const sheet of sheets.values()){
  fieldGroups.push([sheet.name,sheet.fields.map(f=>{const k='field.'+f.id;labels[k]=f.label;return k})]);
 }
 for(const rec of doc.records){
  const sheet=sheets.get(rec.sheetId);
  if(!sheet||rec.deletedAt)continue;
  records.push({id:rec.id,owner:sheet.name,title:rec.title,notes:rec.notes,fields:()=>Object.fromEntries(sheet.fields.map(f=>['field.'+f.id,window.notesModel.cell(doc,f,rec.values[f.id])]))});
 }
}
function accept(data){
 baseline=structuredClone(data.snippets);
 rows=baseline.map(x=>{
  const usage=data.snippetUsage?.[x.id];
  return {id:x.id,name:x.name,body:x.body,cat:x.category,hot:x.shortcut||'',tags:x.tags||'',defs:structuredClone(x.defs||{}),
   mod:x.mod||0,pin:!!x.pin,n:usage?.count||0,at:usage?.at||0};
 });
 for(const r of rows)if(r.cat&&!cats.includes(r.cat))cats.push(r.cat);
 for(const i of checked)if(!by(i)&&!draft[i])checked.delete(i);
}
new MutationObserver(()=>{
 if(!baseline)return;
 pref.dark=document.documentElement.dataset.theme==='dark';
 shell.classList.toggle('dark',pref.dark);
}).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
function sync(state,focus){
 if(committing)return;
 pullPreferences(state);
 if(baseline&&JSON.stringify(baseline)!==JSON.stringify(state.data.snippets)){oldRows=null;invalidate()}
 accept(state.data);
 connectRecords(state.workspace.document);
 if(!scopes.includes(scope)&&!cats.includes(scope))scope='全部片段';
 if(!cur())id=result()[0]?.id;
 if(focus&&by(focus)){scope='全部片段';q='';filter={};activate(focus)}
 else if(!app.firstChild||mode!=='編輯'||!cur())render();else changed();
 if(!classic)page.classList.add('sn-ready');
}
let classic=false,lastSort,showFrequent=true;
const back=document.createElement('button');
back.className='btn';back.textContent='返回新版片段';back.hidden=true;
back.onclick=()=>{classic=false;back.hidden=true;page.classList.add('sn-ready');window.productivityUI.refreshSnippets()};
page.prepend(back);
const serialize=()=>rows.map(({id,name,cat,body,hot,tags,pin,defs,mod})=>({id,name,category:cat,body,shortcut:hot,tags,pin,defs,mod}));
const mutations=new Set(['save','pin','delete','pins','copies','deleteAll','move','rmCat','saveCat','quickSave','commitImport','undo']);
async function action(code,el,e){
 if(committing)return;
 const op=code.split(':')[0];
 if(op==='classic'){classic=true;back.hidden=false}
 if(!mutations.has(op))return perform(code,el,e);
 const previous=structuredClone({rows,draft,cats,colors,pinned,scope,id,historyLog,oldRows,checked,mode});
 committing=true;
 let refresh=false;
 try{
  const before=JSON.stringify(serialize());
  perform(code,el,e);
  const items=serialize();
  if(JSON.stringify(items)!==before){
   shell.inert=true;
   const updated=await api.commitSnippets(baseline,items,op==='commitImport');
   for(const d of Object.values(draft)){
    if(d.base&&d.base===JSON.stringify(baseline.find(x=>x.id===d.id)))d.base=JSON.stringify(updated.snippets.find(x=>x.id===d.id));
   }
   accept(updated);
   refresh=true;
   render();
  }
 }catch(error){
  ({rows,draft,cats,colors,pinned,scope,id,historyLog,oldRows,checked,mode}=previous);
  render();toast(error.message);refresh=true;
 }finally{committing=false;shell.inert=false;persist()}
 if(refresh)await window.productivityUI.refreshSnippets().catch(error=>toast(error.message));
}
function canCreateTemplate(){
 return !!host.getClientRects().length&&!committing&&!dlg.open&&!draft[id]&&all().length<500;
}
function createTemplate(){
 if(canCreateTemplate())blank(null,undefined,'{{customer}} 您好，');
}
window.snippetWorkspace=Object.freeze({sync,canCreateTemplate,createTemplate});
async function captureClipboard(){
 capture();
 const field=$('quickB');
 try{
  const value=await window.workflowAPI.clipboard(true);
  if(!dlg.open||!field.isConnected||field.value)return;
  if(value===null||value.length>field.maxLength)return toast('文字超過長度限制，請手動貼上部分內容。');
  if(!value.trim())return toast('剪貼簿沒有文字。');
  field.value=value;quickStatus();
 }catch{if(field.isConnected&&dlg.open)toast('無法讀取剪貼簿，請手動貼上。');}
 return;
}
})();
