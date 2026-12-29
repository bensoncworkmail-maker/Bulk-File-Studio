'use strict';
(()=>{
 const names={completed:'成功',partial:'部分完成',canceled:'已停止',running:'未完成',restored:'已還原','partial-undo':'部分還原',applied:'已套用',writing:'需核對',failed:'失敗','backed-up':'已備份',pending:'未執行',skipped:'略過',recover:'還原備份',remove:'移除新增',conflict:'保留衝突'};
 const label=s=>names[s]||s;
 const tone=s=>/失敗/.test(s)?'bad':/部分|衝突|核對|移除/.test(s)?'warn':/成功|已套用|已還原|還原備份/.test(s)?'good':/備份|覆寫/.test(s)?'info':'';
 function mount({ctx,main,rail,header,comp,by,make,button,ico,menu,op,command,copy,pref,save,current,base,status,reset}){
  const key='bfs.zip.activity.1';
  let extra=[],active,version=0,previous;
  try{const data=JSON.parse(localStorage.getItem(key));if(Array.isArray(data))extra=data.slice(0,40);}catch{}
  const add=entry=>{
   extra=[entry,...extra.filter(r=>r.id!==entry.id)].slice(0,40);
   while(extra.length>1&&JSON.stringify(extra).length>600000)extra.pop();
   try{localStorage.setItem(key,JSON.stringify(extra));}catch{status('紀錄僅保留於本次工作階段',true);}
  };
  window.zipHistory.record=(type,rows,target)=>{
   if(!rows.length||rows.every(r=>r.state==='模擬完成'))return;
   const ok=rows.filter(r=>label(r.state)==='成功').length;
   add({id:crypto.randomUUID(),type,date:new Date().toISOString(),name:type==='批次建立'?'批次建立 ZIP':current()?.name||type,
    group:type==='批次建立'?pref.groups?.find(g=>g.ids.length===rows.length&&rows.every(r=>g.ids.includes(r.jobId)))?.name:undefined,
    jobId:type==='批次建立'?undefined:current()?.id,target,count:rows.length,
    status:ok===rows.length?'completed':ok?'partial':'failed',rows:rows.slice(0,500)});
  };
  const tab=by('mode-create').cloneNode(false),page=make('section','zv-page'),bar=make('div','zv-line'),body=make('div','zv-body');
  tab.id='zip-history-tab';tab.textContent='歷史紀錄';tab.setAttribute('aria-pressed','false');
  by('mode-create').after(tab);page.hidden=true;main.append(page);
  const list=make('div','zv-list'),pane=make('aside','zv-pane'),note=make('span'),banner=make('div','zv-line zv-notice');
  banner.hidden=true;comp.before(banner);
  const hide=()=>{
   if(page.hidden)return;
   version++;page.hidden=true;main.classList.remove('zv-active');tab.setAttribute('aria-pressed','false');
   previous?.setAttribute('aria-pressed','true');
  };
  for(const b of tab.parentElement.querySelectorAll('button'))if(b!==tab)b.addEventListener('click',hide,true);
  rail.addEventListener('click',hide,true);
  const choose=(title,options,fn)=>{
   const el=make('select');el.setAttribute('aria-label',title);
   for(const option of options)el.add(new Option(option,option));
   el.onchange=fn;return el;
  };
  const field=title=>{const el=make('input');el.type='search';el.placeholder=title;el.setAttribute('aria-label',title);return el;};
  const query=field('搜尋工作、ZIP 或路徑'),type=choose('操作',['全部操作','比較更新','解壓','建立 ZIP','批次建立'],draw),
   filter=choose('狀態',['全部狀態','成功','需處理','已還原'],draw),days=choose('期間',['全部日期','今天','最近 7 日','最近 30 日'],draw),
   order=choose('排序',['最新優先','最早優先','名稱'],draw),density=choose('密度',['精簡','標準','詳細'],()=>{pref.historyDensity=density.selectedIndex;save();draw();});
  query.oninput=draw;density.selectedIndex=pref.historyDensity??1;
  const scope=choose('範圍',['全部歷史紀錄'],draw);
  const filters=make('div','zv-line'),toggle=button('篩選','filter',()=>{
   filters.hidden=!filters.hidden;toggle.setAttribute('aria-expanded',String(!filters.hidden));
  });
  filters.hidden=true;filters.append(type,filter,days,density,button('欄位','more',e=>menu(e,['位置','項目數'].map((title,i)=>op((pref.historyColumns?.[i]===false?'':'✓ ')+title,()=>{
   pref.historyColumns??=[true,true];pref.historyColumns[i]=!pref.historyColumns[i];save();draw();
  })))));
  bar.append(button('返回','back',hide),query,scope,toggle,order,note);
  function scopes(){
   scope.replaceChildren(new Option('全部歷史紀錄',''));
   if(current())scope.add(new Option('目前工作 · '+current().name,'j:'+current().id));
   for(const job of pref.jobs)if(job!==current())scope.add(new Option('工作 · '+job.name,'j:'+job.id));
   for(const group of pref.groups||[])scope.add(new Option('批次 · '+group.name,'g:'+group.name));
   scope.selectedIndex=0;
  }
  const grip=make('div','zv-grip');
  grip.tabIndex=0;grip.setAttribute('role','separator');grip.setAttribute('aria-label','歷史明細寬度');
  grip.ondblclick=()=>{width(470);save();};
  grip.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();width(pref.historyWidth+(e.key==='ArrowLeft'?10:-10));save();}};
  const width=n=>{pref.historyWidth=Math.max(320,Math.min(n,850));pane.style.width=pref.historyWidth+'px';};
  width(pref.historyWidth||470);grip.onpointerdown=e=>grip.setPointerCapture(e.pointerId);
  grip.onpointermove=e=>{if(grip.hasPointerCapture(e.pointerId))width(body.getBoundingClientRect().right-e.clientX);};
  grip.onpointerup=save;
  body.append(list,grip,pane);page.append(bar,filters,body);
  const flash=err=>{note.textContent=err.message||String(err);note.className='zv-bad';};
  const call=(action,arg)=>command(action,arg).catch(flash);
  const badge=s=>make('span','zv-status zv-'+tone(s),s);
  const all=()=>[...ctx.getData().runs.map(r=>({...r,type:'比較更新',name:extra.find(x=>x.id===r.id)?.name||base(r.zipPath),update:true})),...extra.filter(x=>x.rows).map(x=>x.type==='批次建立'?{...x,
    name:(x.group||'批次建立 ZIP')+'（'+x.count+' 項）',jobs:x.rows.map(item=>item.jobName||base(item.relative)).join('、')}:x)].sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));
  function draw(){
   list.replaceChildren();list.dataset.density=density.selectedIndex;
   const from=new Date();from.setHours(0,0,0,0);from.setDate(from.getDate()-[0,0,6,29][days.selectedIndex]);
   const applied=[type,filter,days].filter(x=>x.selectedIndex).map(x=>x.value);
   toggle.querySelector('span:last-child').textContent=applied.join(' · ')||'篩選';
   const rows=all().filter(r=>!scope.value||(scope.value.startsWith('g:')?r.group===scope.value.slice(2):
    r.jobId===scope.value.slice(2)||r.rows?.some(x=>x.jobId===scope.value.slice(2))||
    (!r.jobId&&r.type!=='批次建立'&&pref.jobs.find(x=>x.id===scope.value.slice(2))?.name===r.name))).filter(r=>(!type.selectedIndex||type.value===r.type)&&(!days.selectedIndex||new Date(r.date)>=from)&&
    (!filter.selectedIndex||(filter.selectedIndex===2?!['completed','restored'].includes(r.status):filter.value===label(r.status)))&&
    [r.target,r.zipPath,r.name,r.jobs,...(r.rows||[]).map(x=>x.relative)].join(' ').toLowerCase().includes(query.value.toLowerCase()));
   if(order.selectedIndex===1)rows.reverse();
   if(order.selectedIndex===2)rows.sort((a,b)=>a.name.localeCompare(b.name));
   note.className='';note.textContent=rows.length+' 筆 · 成功 '+rows.filter(r=>r.status==='completed').length;
   for(const r of rows){
    const row=make('button','zv-row'),name=make('strong','',r.name);
    row.type='button';row.dataset.id=r.id;
    row.append(name,badge(label(r.status)),make('small','',r.type+' · '+new Date(r.date).toLocaleString()+(pref.historyColumns?.[1]===false?'':' · '+r.count+' 項')));
    if(pref.historyColumns?.[0]!==false)row.append(make('span','zv-path',r.target||r.rows?.[0]?.relative));
    if(r.jobs)row.append(make('small','zv-path',r.jobs));
    row.title=[r.zipPath,r.target].filter(Boolean).join('\n');
    row.onclick=()=>detail(r);
    row.oncontextmenu=e=>{detail(r);menu(e,[op('複製位置',()=>copy(r.target||r.zipPath||'')),...(r.update?[op('開啟目標',()=>call('open-target',r.id)),op('還原預覽',()=>detail(r,true))]:[])]);};
    list.append(row);
   }
   if(rows.length)detail(rows.find(r=>r.id===active)||rows[0]);
   else{version++;pane.replaceChildren();list.append(make('p','','沒有符合的紀錄'));}
  }
  function show(id){
   if(ctx.busy())return;
   if(page.hidden)previous=tab.parentElement.querySelector('[aria-pressed=true]');
   previous?.setAttribute('aria-pressed','false');tab.setAttribute('aria-pressed','true');
   scopes();page.hidden=false;main.classList.add('zv-active');
   if(id){active=id;query.value='';type.selectedIndex=filter.selectedIndex=days.selectedIndex=0;}
   draw();
  }
  tab.onclick=()=>show();
  by('go-history').addEventListener('click',e=>{e.stopImmediatePropagation();show();},true);
  function exportRows(rows,html){
   const lines=[['狀態','檔案','說明'],...rows.map(r=>[r.text,r.relative,r.error||''])];
   const safe=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
   const content=html?'<meta charset="utf-8"><table>'+lines.map(a=>'<tr><td>'+a.map(safe).join('</td><td>')+'</td></tr>').join('')+'</table>':
    '\ufeff'+lines.map(a=>a.map(v=>String(v).replace(/[\t\r\n]/g,' ').replace(/^(\s*[=+@-])/,"'$1")).join('\t')).join('\r\n');
   const a=make('a');a.download='ZIP-history.'+(html?'html':'tsv');a.href=URL.createObjectURL(new Blob([content],{type:html?'text/html':'text/tab-separated-values'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
  }
  async function detail(r,preview=false){
   const v=++version;active=r.id;
   for(const b of list.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.id===r.id));
   const title=make('h3','',preview?'還原預覽 · '+r.name:r.name),actions=make('div','zv-line'),area=make('div'),summary=make('p');
   pane.replaceChildren(title,make('div','zv-path',[r.zipPath,r.target].filter(Boolean).join(' → ')),summary,actions,area);
   const rows=r.rows||await call(preview?'undo-preview':'history-details',r.id);
   if(v!==version||!rows)return;
   for(const row of rows)row.text=row.error&&row.state==='applied'?'保留衝突':row.state==='applied'&&row.overwrite?'已覆寫':label(row.state);
   const states=[...new Set(rows.map(x=>x.text))];
   summary.textContent=states.map(s=>s+' '+rows.filter(x=>x.text===s).length).join('　')+(r.count>rows.length?' · 僅保留前 '+rows.length+' 項':'');
   if(r.type==='批次建立'){
    const success=rows.filter(x=>x.text==='成功');
    const files=success.map(x=>x.relative);
    if(success.length&&success.every(x=>Number.isFinite(x.count)&&Number.isFinite(x.size))){
     const total=success.reduce((a,x)=>a+x.size,0);
     summary.textContent+=' · '+success.reduce((a,x)=>a+x.count,0)+' 個檔案 · '+(total/1048576).toFixed(2)+' MB';
    }
    if(r.target)actions.append(button('開啟輸出位置','folder',()=>call('job-open',r.target)));
    if(files.length)actions.append(button('複製 ZIP','copy',()=>call('create-copy',files)));
   }

   if(r.update){
    actions.append(button('開啟目標','folder',()=>call('open-target',r.id)),button('備份／記錄','folder',()=>call('open-backup',r.id)));
    if(preview){
     actions.append(button('返回詳情','back',()=>detail(r)));
     if(rows.some(x=>['recover','remove'].includes(x.state)))actions.append(button('確認還原','clock',async()=>{
      if(ctx.busy())return;
      let result;
      await ctx.runTask(async()=>{
       result=await call('undo',r.id);
       if(result&&!result.canceled){reset();await ctx.restored(result);}
      });
      if(result&&!result.canceled){notice(result);draw();}
     }));
     summary.append(make('p','','將再次核對檔案。更新後修改的檔案會保留。'));
    }else if(r.status!=='restored')actions.append(button('還原預覽','clock',()=>detail(r,true)));
   }
   let index=0,filtered=[];
   const search=field('篩選檔案'),state=choose('項目狀態',['全部',...states],change),layout=choose('顯示方式',['平面','樹狀'],change);
   search.oninput=change;layout.selectedIndex=pref.historyTree?1:0;
   actions.append(button('匯出','more',e=>menu(e,['TSV','HTML'].map((s,i)=>op(s,()=>exportRows(filtered,i))))));
   const filters=make('div','zv-line');filters.append(search,state,layout);area.before(filters);
   function change(){index=0;pref.historyTree=!!layout.selectedIndex;if(this===layout)save();paint();}
   function paint(){
    area.replaceChildren();
    filtered=rows.filter(x=>(!state.selectedIndex||state.value===x.text)&&x.relative.toLowerCase().includes(search.value.toLowerCase()));
    if(layout.selectedIndex)filtered.sort((a,b)=>a.relative.localeCompare(b.relative));
    const seen=new Map();
    for(const x of filtered.slice(index,index+80)){
     const row=make('div','zv-file'),path=make('span','zv-path');
     window.zipGlyph(path,x.relative);const sameRoot=r.target&&x.relative.slice(0,-base(x.relative).length).replace(/[\/]+$/,'')===r.target.replace(/[\/]+$/,'');
     path.append(layout.selectedIndex||sameRoot?base(x.relative):x.relative);path.title=x.relative;
     row.append(badge(x.text),path,ico('複製路徑','copy',()=>copy(x.relative)));
     if(!preview&&r.update){
      const act=async mode=>{
       const pair=await call('history-file',{id:r.id,item:x.id,mode});
       if(v!==version||!Array.isArray(pair))return;
       const diff=make('div','zv-diff');
       const lines=pair.map(t=>t.split(/\r?\n/));
       lines.forEach((a,i)=>{const column=make('pre','',i?'更新後\n':'更新前\n');
        a.forEach((l,j)=>column.append(make('div',lines[1-i][j]===l?'':'zv-info',l||' ')));diff.append(column);});
       row.after(diff);diff.onclick=()=>diff.remove();
      };
      row.append(ico('在資料夾顯示','folder',()=>act('locate')),ico('檔案操作','more',e=>menu(e,[op('開啟檔案',()=>act('open')),...(x.overwrite?[op('比較更新前後',()=>act('compare'))]:[])])));
     }else if(!preview&&x.text==='成功'&&r.type!=='解壓')row.append(ico('在資料夾顯示','folder',()=>call('create-locate',x.relative)));
     if(x.error)row.append(make('small','zv-path',x.error));
     let parent=area,key='';
     if(layout.selectedIndex)for(const part of x.relative.split(/[\\/]/).filter(Boolean).slice(0,-1)){
      key+='/'+part;
      if(!seen.has(key)){const d=make('details');d.open=true;d.append(make('summary','',part));parent.append(d);seen.set(key,d);}
      parent=seen.get(key);
     }
     parent.append(row);
    }
    if(filtered.length>80){
     const nav=make('div','zv-line');
     if(index)nav.append(button('上一頁','back',()=>{index-=80;paint();}));
     nav.append(make('span','',(index+1)+'–'+Math.min(index+80,filtered.length)+' / '+filtered.length));
     if(index+80<filtered.length)nav.append(button('下一頁','next',()=>{index+=80;paint();}));
     area.append(nav);
    }else if(!filtered.length)area.append(make('p','','沒有符合的檔案'));
   }
   paint();
  }
  function notice(r){
   banner.hidden=false;banner.setAttribute('role','status');
   banner.replaceChildren(badge(label(r.status)),make('span','zv-message','已套用 '+r.applied+' · 已還原 '+r.restored+' · 異常 '+r.rows.filter(x=>x.error).length),
    button('查看詳情','list',()=>show(r.id)),button('開啟目標','folder',()=>call('open-target',r.id)));
   if(r.status!=='restored')banner.append(button('還原預覽','clock',()=>{show(r.id);const item=all().find(x=>x.id===r.id);if(item)detail(item,true);}));
   banner.append(ico('關閉提示','x',()=>banner.hidden=true));
  }
  return {notice,tag:r=>add({id:r.id,name:current()?.name}),clear:()=>banner.hidden=true,
   quick:e=>menu(e,[op('全部歷史紀錄',()=>show()),...all().slice(0,6).map(r=>op(r.name+' · '+new Date(r.date).toLocaleString(),()=>show(r.id)))])};
 }
 window.zipHistory={mount};
})();
