'use strict';
(()=>{
 const key='bfs.smart.preview.1',areas=['notes','favorites','tracking','compare'];
 const modes=['內建唯讀','系統預設','智慧開啟'],destinations=['內建唯讀','系統預設','信任的編輯器','每次詢問'];
 const editors=['Visual Studio Code','Notepad++','Windows 記事本','未設定'];
 const fontSizes=Array.from({length:14},(_,i)=>11+i);
 const defaults={mode:2,editor:0,after:true,fallback:0,over:[0,0,0,0],rules:{md:2,json:0},max:6,size:13,auto:true,wrap:true,sync:true,syntax:true,spaces:false,panWrap:true,num:true,scale:100};
 function settings(){
  let v;try{v=JSON.parse(localStorage.getItem(key));}catch{}
  const cfg=structuredClone(defaults);
  if(!v)return cfg;
  for(const k of Object.keys(cfg))if(typeof v[k]==='boolean'&&typeof cfg[k]==='boolean')cfg[k]=v[k];
  for(const [k,allowed] of Object.entries({mode:[0,1,2],editor:[0,1,2,3],fallback:[0,1],max:[4,6,8,12,999],size:fontSizes}))if(allowed.includes(v[k]))cfg[k]=v[k];
  cfg.over=areas.map((_,i)=>[1,2,3].includes(v.over?.[i])?v.over[i]:0);
  if(v.rules)cfg.rules=Object.fromEntries(Object.entries(v.rules).filter(([x,n])=>/^[a-z0-9]{1,20}$/.test(x)&&[0,1,2,3].includes(n)).slice(0,100));
  if(Number.isFinite(v.scale))cfg.scale=Math.min(300,Math.max(50,v.scale));
  return cfg;
 }
 function save(cfg){try{localStorage.setItem(key,JSON.stringify(cfg));}catch{notice('無法儲存偏好，請檢查儲存空間。');return false;}return true;}
 function el(parent,tag,cls='',text){
  const e=document.createElement(tag);e.className=cls;if(text!=null)e.textContent=text;parent.append(e);return e;
 }
 function btn(p,label,fn,kind=''){
  const b=el(p,'button','btn '+(kind==='primary'?'btn-primary':'btn-ghost')+' '+kind,label);
  b.type='button';b.onclick=async()=>{if(b.disabled||b.dataset.busy)return;b.dataset.busy='1';try{await fn(b);}catch(err){notice(err.message);}finally{delete b.dataset.busy;}};return b;
 }
 function modal(title,cls=''){
  const d=el(document.body,'dialog','sp-modal '+cls),head=el(d,'header','sp-bar'),close=()=>d.close();
  d.setAttribute('aria-label',title);el(head,'strong','sp-grow',title).title=title;
  btn(head,'×',close,'sp-x').setAttribute('aria-label','關閉');
  const body=el(d,'section','sp-body'),foot=el(d,'footer','sp-bar');
  d.addEventListener('close',()=>d.remove(),{once:true});
  d.showModal();return {d,body,foot,close};
 }
 function notice(msg){const m=modal('無法預覽檔案');el(m.body,'p','sp-break',String(msg).replace(/^Error invoking remote method '[^']+': (Error: )?/,''));btn(m.foot,'關閉',m.close);}
 function check(p,text,checked,change){
  const label=el(p,'label','sp-bar');const e=el(label,'input');e.type='checkbox';e.checked=checked;e.onchange=()=>change(e.checked);el(label,'span','',text);return e;
 }
 function select(p,title,names,current,change){
  const s=el(p,'select');s.setAttribute('aria-label',title);names.forEach(n=>s.append(new Option(n)));s.selectedIndex=current;
  s.onchange=()=>change(s.selectedIndex);return s;
 }
 function preferences(page=0){
  const cfg=settings(),m=modal('智慧預覽與文字比較','sp-prefs'),nav=el(m.body,'nav','sp-bar'),box=el(m.body,'div');
  const view=window.settingsUI?.get()?.textCompareView;
  if(fontSizes.includes(view?.layout?.fontSize))cfg.size=view.layout.fontSize;
  if(typeof view?.wrap==='boolean')cfg.wrap=view.wrap;
  let editing,currentPage;
  const pages=['預覽方式','工作區','副檔名','編輯器','文字比較'];
  const row=(title,help)=>{
   const r=el(box,'div','sp-rule sp-bar'),t=el(r,'div','sp-grow');el(t,'strong','',title);if(help)el(t,'small','',help);return r;
  };
  function draw(i){
   currentPage=i;
   nav.replaceChildren();box.replaceChildren();
   pages.forEach((s,j)=>btn(nav,s,()=>draw(j),i===j?'on':'').setAttribute('aria-pressed',i===j));
   if(!i){
    ['支援的文件只在工作區內檢視。','以 Windows 關聯程式開啟原檔，指令碼仍受保護。','依檔案類型自動判斷，程式碼優先使用信任的編輯器。'].forEach((t,j)=>{
     const b=btn(box,'',()=>{cfg.mode=j;draw(i);},'sp-rule sp-mode'+(cfg.mode===j?' on':''));
     el(b,'b','',String.fromCharCode(65+j)+'　'+modes[j]);el(b,'small','',t);b.setAttribute('aria-pressed',cfg.mode===j);
    });
    check(box,'從外部程式返回時檢查來源',cfg.after,x=>cfg.after=x);
    select(row('開啟失敗時','仍可定位原檔及查看診斷。'),'開啟失敗',['提供其他方式','返回內建唯讀預覽'],cfg.fallback,x=>cfg.fallback=x);
   }
   if(i===1)['資料工作區','我的收藏','Everything 追蹤','比較工作區'].forEach((t,j)=>select(row(t,'全域偏好 · '+modes[cfg.mode]),t,['沿用全域',...modes],cfg.over[j],x=>cfg.over[j]=x));
   if(i===2){
    el(box,'p','sp-muted','先套用安全限制，再依副檔名、工作區及全域偏好判斷。');
    const r=el(box,'div','sp-bar'),field=el(r,'input','sp-grow');field.placeholder='副檔名，例如 md';field.value=editing||'';field.maxLength=21;
    const target=select(r,'開啟方式',destinations,cfg.rules[editing]||0,()=>{});
    const alert=el(box,'small','sp-warn');alert.setAttribute('role','alert');
    btn(r,editing?'更新':'新增',()=>{
     const ext=field.value.trim().replace(/^\./,'').toLowerCase();
     if(!/^[a-z0-9]{1,20}$/.test(ext))return alert.textContent='請輸入英文字母或數字。';
     if(ext!==editing&&Object.hasOwn(cfg.rules,ext))return alert.textContent='已有此副檔名，請使用編輯。';
     if(!editing&&Object.keys(cfg.rules).length>=100)return alert.textContent='最多可設定 100 條規則。';
     if(editing)delete cfg.rules[editing];cfg.rules[ext]=target.selectedIndex;editing=null;draw(i);
    },'on');
    for(const [ext,n] of Object.entries(cfg.rules)){
     const line=row('.'+ext,destinations[n]);btn(line,'編輯',()=>{editing=ext;draw(i);});btn(line,'移除',()=>{delete cfg.rules[ext];editing=null;draw(i);});
    }
   }
   if(i===3){
    select(row('信任的文字編輯器','只傳送文字檔。VS Code 先檢查系統安裝，再驗證目前使用者的 Microsoft 簽署版本。'),'指定編輯器',editors,cfg.editor,x=>cfg.editor=x);
    el(box,'p','sp-note','.js　.cmd　.bat　.ps1　.vbs\n禁止使用系統關聯直接啟動。未指定編輯器時改用唯讀預覽。');
   }
   if(i===4){
    const limits=[4,6,8,12,999];
    select(row('長行顯示上限','以目前欄寬計算換行數。'),'顯示行數',['4 行','6 行','8 行','12 行','不限'],limits.indexOf(cfg.max),j=>cfg.max=limits[j]);
    select(row('程式碼字級','左右欄與下方面板共用。'),'字級',fontSizes.map(n=>n+' px'),fontSizes.indexOf(cfg.size),j=>cfg.size=fontSizes[j]);
    const grid=el(box,'div','sp-grid');
    for(const [k,t] of Object.entries({auto:'自動展開目前差異',wrap:'自動換行',sync:'同步水平捲動',syntax:'語法色彩',spaces:'顯示空白符號',panWrap:'明細自動換行'}))check(grid,t,cfg[k],x=>cfg[k]=x);
   }
  }
  draw(page);
  btn(m.foot,'還原預設',()=>{Object.assign(cfg,structuredClone(defaults));editing=null;draw(currentPage);}).style.marginRight='auto';
  btn(m.foot,'取消',m.close);btn(m.foot,'儲存設定',()=>{if(save(cfg)){m.close();window.dispatchEvent(new CustomEvent('smart-preferences',{detail:cfg}));}},'primary');
 }
 const copy=async(b,text)=>{await navigator.clipboard.writeText(text);b.textContent='已複製';};
 function shortcut(e,ref){
  if(e.defaultPrevented||e.isComposing||e.repeat||e.altKey||e.shiftKey||!['Enter',' '].includes(e.key))return false;
  if(e.key===' '&&(e.ctrlKey||e.metaKey))return false;
  e.preventDefault();e.stopPropagation();void open(ref,e.key===' '?'inline':e.ctrlKey||e.metaKey?'reveal':'smart');return true;
 }
 function choose(name,files,mode,review){
  const m=modal(mode==='inline'?'預覽哪一側？':mode==='reveal'?'定位哪一側？':'開啟哪一側？');
  el(m.body,'b','',name);
  for(const f of files){
   const b=btn(m.body,'',()=>{m.close();return f.open();},'sp-rule sp-bar');
   el(b,'b','sp-side '+f.side,f.label);el(b,'span','sp-grow',f.path).title=f.path;el(b,'small','',f.size+'　›');
  }
  if(review)btn(m.foot,'查看文字差異',()=>{m.close();review();},'on');
  btn(m.foot,'關閉',m.close);
 }
 async function open(ref,method='smart',onReturn=()=>{}){
  const cfg=settings(),override=cfg.over[areas.indexOf(ref.area)];
  const call=(action,args)=>window.fileCompareAPI.command('smart-document',{...ref,action,editor:cfg.editor,...args});
  let info;
  try{info=await call('inspect',{mode:override?override-1:cfg.mode,rules:cfg.rules});}
  catch(e){if(/來源已變更|比較已失效/.test(e.message))onReturn(false);else notice(e.message);return;}
  ref={...ref,stamp:info.stamp,expected:info.path};
  const side=ref.side==='left'?'左側':ref.side==='right'?'右側':['資料工作區','我的收藏','Everything 追蹤'][areas.indexOf(ref.area)];
  const locate=()=>call('reveal'),short=info.path.length>59?info.path.slice(0,17)+'…'+info.path.slice(-40):info.path;
  function shell(title,viewer=false){
   const m=modal(title,viewer?'sp-viewer':''),line=el(m.body,'div','sp-bar');
   el(line,'b','sp-side '+ref.side,side);
   if(viewer)el(line,'b','sp-side','唯讀');else el(line,'b','sp-grow',info.name).title=info.name;
   el(line,'small','',info.size<1024?info.size+' B':(info.size/1024).toFixed(2)+' KB');
   const bar=viewer?line:el(m.body,'div','sp-bar');
   el(bar,'span','sp-grow sp-muted',short).title=info.path;btn(bar,'複製路徑',b=>copy(b,info.path));btn(bar,info.archive?'定位 ZIP':'定位原檔',locate);
   if(info.reason)el(m.body,'div','sp-note',info.reason);
   return m;
  }
  const move=(m,t)=>()=>{m.close();return route(t);};
  function failure(error,app,retry){
   const m=shell('無法開啟檔案');
   el(m.body,'p','',app+' 無法開啟此檔案。請確認來源、存取權限及程式關聯。');
   const details=el(m.body,'details','sp-rule');el(details,'summary','','診斷明細');el(details,'pre','sp-break',error.message);btn(details,'複製',b=>copy(b,error.message));
   btn(m.foot,'關閉',m.close);if(retry!=='inline')btn(m.foot,'內建檢視',move(m,'inline'));btn(m.foot,'重試',move(m,retry),'primary');
  }
  async function route(t){
   if(t==='smart')t=info.method;
   if(t==='reveal')return locate();
   if(info.deny)t='info';else if(info.archive)t='inline';
   if(t==='inline'&&info.kind==='meta')t='info';
   if(t==='info'){
    const m=shell('檔案資訊');
    el(m.body,'div','sp-rule','檔案類型　'+(info.ext.toUpperCase()||'未知')+'　·　無內建內容預覽');
    if(info.mtime)el(m.body,'p','sp-muted','最後修改　'+new Date(info.mtime).toLocaleString());
    btn(m.foot,'關閉',m.close);if(info.system)btn(m.foot,'以系統預設程式開啟',move(m,'system'),'primary');return;
   }
   if(t==='ask'){
    const m=shell('選擇開啟方式');el(m.body,'p','','尚未指定 '+(info.ext?'.'+info.ext:'此類型')+' 的開啟方式。請確認檔案來源後再選擇。');
    const remember=check(m.body,'記住這個副檔名',false,()=>{});remember.disabled=!/^[a-z0-9]{1,20}$/.test(info.ext);
    btn(m.foot,'取消',m.close);
    for(const [i,k] of ['inline','system','editor'].entries()){
     if(i===1&&!info.system||i===2&&(!info.editor||cfg.editor===3))continue;
     btn(m.foot,i===0&&info.kind==='meta'?'查看資訊':destinations[i],()=>{if(remember.checked&&(!Object.hasOwn(cfg.rules,info.ext)&&Object.keys(cfg.rules).length>=100))return notice('最多可設定 100 條規則。');if(remember.checked){cfg.rules[info.ext]=i;save(cfg);}return move(m,k)();},i?'':'primary');
    }
    return;
   }
   if(t==='inline'){
    let data;
    try{data=await call('inline');}
    catch(e){if(/來源已變更|比較已失效/.test(e.message))onReturn(false);return failure(e,'內建檢視',t);}
    if(data.type==='pdf'||data.opened){
     const m=shell('PDF 唯讀預覽');el(m.body,'p','sp-muted','已在隔離視窗開啟。可在文件工具列切換頁面與縮放。');
     btn(m.foot,'關閉',m.close);if(info.system)btn(m.foot,'以預設 PDF 閱讀器開啟',move(m,'system'),'primary');return;
    }
    const m=shell(info.name,true);
    reader(m,data,cfg);
    btn(m.foot,'關閉',m.close);
    if(info.system||info.editor&&cfg.editor!==3)btn(m.foot,info.system?'以系統預設程式開啟':'以文字編輯器開啟',move(m,info.system?'system':'editor'),'primary');
    return;
   }
   const app=t==='editor'?editors[cfg.editor]:info.app,m=shell('以外部程式開啟');
   const card=el(m.body,'div','sp-rule');el(card,'strong','sp-target','↗　'+app);el(card,'p','','將此側的原始檔案交給外部程式。儲存變更後可能影響比較結果。');
   const alt=el(m.body,'div','sp-bar');btn(alt,info.kind==='meta'?'查看資訊':'內建唯讀預覽',move(m,'inline'),'on');
   btn(alt,'開啟偏好',()=>{m.close();preferences(t==='editor'?3:0);});
   btn(m.foot,'取消',m.close);
   btn(m.foot,'開啟原檔',async()=>{
    m.close();
    try{await call('handoff',{method:t});}
    catch(e){if(/來源已變更|比較已失效/.test(e.message))onReturn(false);return cfg.fallback?route('inline'):failure(e,app,t);}
    if(cfg.after&&ref.area==='compare'){
     const checkSource=async()=>{try{await call('verify');onReturn(true);}catch{onReturn(false);}};
     // Listen before awaiting verification. An editor can return focus during a large read.
     window.addEventListener('focus',checkSource,{once:true});
     if(document.hasFocus())await checkSource();
    }
   },'primary');
  }
  try{await route(method);}catch(e){notice(e.message);}
 }

 function reader(m,data,cfg){
  const tools=el(m.body,'div','sp-bar sp-tools'),area=el(m.body,'div','sp-canvas'),description=el(m.foot,'span','sp-grow sp-muted');
  let scale=cfg.scale,image,wrap=true,num=cfg.num;
  function zoom(by){
   scale=by===0?100:Math.min(300,Math.max(50,scale+by));reset.textContent=scale+'%';
   if(image){image.classList.remove('fit');image.style.width=image.naturalWidth*scale/100+'px';}
   else area.style.fontSize=13*scale/100+'px';
   save({...settings(),scale});
  }
  btn(tools,'−',()=>zoom(-10)).setAttribute('aria-label','縮小');const reset=btn(tools,scale+'%',()=>zoom(0));btn(tools,'＋',()=>zoom(10)).setAttribute('aria-label','放大');
  if(data.type==='image'){
   area.classList.add('sp-photo');image=el(area,'img','fit');image.alt=data.name;
   image.onload=()=>{description.textContent=image.naturalWidth+' × '+image.naturalHeight+' px　·　'+data.name.split('.').pop().toUpperCase();};
   image.onerror=()=>{description.textContent='圖片資料無法解析，請檢查檔案。';};
   image.src=data.data;
   const fit=btn(tools,'符合視窗',()=>{image.style.removeProperty('width');image.classList.add('fit');fit.setAttribute('aria-pressed','true');});
   fit.setAttribute('aria-pressed','true');
   reset.textContent='100%';scale=100;
   for(const b of tools.querySelectorAll('button'))if(b!==fit)b.addEventListener('click',()=>fit.setAttribute('aria-pressed','false'));
   return;
  }
  area.tabIndex=0;
  const nums=btn(tools,'行號',()=>{num=!num;paint();save({...settings(),num});});
  const wrapBtn=btn(tools,'自動換行',()=>{wrap=!wrap;paint();});
  function paint(){area.classList.toggle('no-num',!num);area.classList.toggle('unwrapped',!wrap);nums.setAttribute('aria-pressed',num);wrapBtn.setAttribute('aria-pressed',wrap);}
  paint();area.style.fontSize=13*scale/100+'px';
  const q=el(tools,'input','sp-grow');q.type='search';q.setAttribute('aria-label','搜尋預覽文字');q.placeholder='搜尋文字　Ctrl+F';
  const count=el(tools,'small'),lines=data.text.split(/\r\n|\n|\r/),limit=400,rows=Math.ceil(lines.length/limit);
  let page=0,pos=0,matches=[],timer;
  const lang=cfg.syntax?window.textWorkspace?.detect(data.name||'',data.text.slice(0,2048)):'純文字';
  const prev=btn(tools,'↑',()=>jump(-1)),next=btn(tools,'↓',()=>jump(1));
  prev.title='上一筆';next.title='下一筆';prev.setAttribute('aria-label',prev.title);next.setAttribute('aria-label',next.title);count.setAttribute('role','status');
  const back=btn(tools,'上一頁',()=>{page--;draw();}),more=btn(tools,'下一頁',()=>{page++;draw();});
  if(data.partial)tools.before(el(m.body,'div','sp-note','部分內容 · 僅顯示前 '+lines.length+' 行（最多 128 KiB），不進入合併。'));
  function draw(){
   area.replaceChildren();area.scrollTop=0;
   back.hidden=more.hidden=rows===1;back.disabled=!page;more.disabled=page===rows-1;
   description.textContent=lines.length+' 行'+(rows>1?'　·　第 '+(page+1)+' / '+rows+' 頁':'');
   const marks=new Map();
   matches.forEach(([i,n],j)=>{if(Math.floor(i/limit)===page){if(!marks.has(i))marks.set(i,[]);marks.get(i).push([n,j]);}});
   for(let i=page*limit;i<Math.min(lines.length,(page+1)*limit);i++){
    const r=el(area,'div','sp-code');r.dataset.n=i+1;const s=el(r,'span');let k=0;
    if(!marks.has(i)&&lang)for(const [start,end,style] of window.textWorkspace.tokens(lines[i],lang)){
     s.append(lines[i].slice(k,start));el(s,'span','sp-'+style,lines[i].slice(start,end));k=end;
    }
    for(const [n,j] of marks.get(i)||[]){s.append(lines[i].slice(k,n));el(s,'mark',j===pos?'sp-current':'',lines[i].slice(n,n+q.value.length));k=n+q.value.length;}
    s.append(lines[i].slice(k)||(!k?' ':''));
   }
   count.textContent=q.value?(matches.length?pos+1:0)+' / '+matches.length+(matches.length===10000?'+':''):'';
   prev.disabled=next.disabled=!matches.length;area.querySelector('.sp-current')?.scrollIntoView({block:'center'});
  }
  function jump(delta){if(matches.length){pos=(pos+matches.length+delta)%matches.length;page=Math.floor(matches[pos][0]/limit);}draw();}
  function find(){matches=[];pos=0;
   if(q.value){
    const re=new RegExp(q.value.replace(/[.*+?^{}$()|[\]\\]/g,'\\$&'),'giu');
    for(let i=0;i<lines.length&&matches.length<10000;i++){let hit;while(matches.length<10000&&(hit=re.exec(lines[i])))matches.push([i,hit.index]);}
   }
   jump(0);
  }
  q.oninput=()=>{clearTimeout(timer);timer=setTimeout(find,90);};
  m.d.onkeydown=e=>{if(e.ctrlKey&&e.key.toLowerCase()==='f'){e.preventDefault();e.stopPropagation();q.select();q.focus();}else if(e.target===q&&e.key==='Enter')jump(e.shiftKey?-1:1);};
  draw();
 }
 window.smartPreview={open,shortcut,settings,save,preferences,choose};
})();
