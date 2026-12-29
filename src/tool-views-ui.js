'use strict';
(() => {
 const titles={logs:'浮動紀錄',planning:'日曆／看板速覽',snippets:'常用文字片段'};
 const descriptions={
  planning:'快速查看這個月的日期與提醒，或依狀態瀏覽看板。',
  snippets:'找出常用回覆，填入稱呼後即可複製。'
 };
 const node=(tag,text,className)=>{
  const el=document.createElement(tag);
  if(text!==undefined)el.textContent=text;
  if(className)el.className=className;
  return el;
 };
 const button=(label,task)=>{
  const el=node('button',label,'btn btn-secondary');el.type='button';
  el.addEventListener('click',task);return el;
 };
 function mount(root,api,config,filters={query:config.query||'',page:0}){
  let request=0,timer,disposed=false;
  if(config.kind==='logs')return window.searchRecords.mount(root,api,config,filters);
  if(config.kind==='planning'&&config.smallCalendar&&window.planningFloat)return window.planningFloat.mount(root,api,filters);
  const embeddedPlanning=config.embedded&&config.kind==='planning';
  const smallPlanning=config.smallCalendar&&config.kind==='planning',calendarPlanning=embeddedPlanning||smallPlanning;
  root.dataset.smallCalendar=String(Boolean(smallPlanning));
  root.dataset.compactSnippets=String(config.kind==='snippets'&&Boolean(api.close));
  if(smallPlanning&&!filters.mode)filters.mode='calendar';
  const controls=node('div',undefined,'tool-view-filters');
  const results=node('div',undefined,'tool-view-results');
  const status=node('p',undefined,'tool-view-status');status.setAttribute('role','status');
  const toolbar=node('header',undefined,'tool-view-heading');
  const title=node('div');
  title.append(node('h1',titles[config.kind]));
  if(!smallPlanning&&!(config.kind==='snippets'&&api.close))title.append(node('p',descriptions[config.kind]));
  toolbar.append(title);
  const actions=node('div',undefined,'tool-view-actions');
  if(config.kind==='planning'&&!embeddedPlanning&&!smallPlanning)actions.append(button('開啟完整日曆／看板',()=>act('main')));
  if(actions.children.length)toolbar.append(actions);
  const filterPanel=node('div',undefined,'tool-view-filter-panel');
  filterPanel.append(controls);
  root.replaceChildren(toolbar,filterPanel,status,results);
  if(config.embedded){title.hidden=true;root.dataset.embeddedKind=config.kind;}
  const inputs={};
  function field(key,label,type,parent=controls){
   const compactMonth=calendarPlanning&&key==='month';
   const wrap=node(compactMonth?'div':'label',undefined,compactMonth?'tool-view-month-field':key==='query'?'tool-view-query':undefined);
   const input=node(type==='select'?'select':'input');
   if(type!=='select')input.type=type;
   input.setAttribute('aria-label',label);inputs[key]=input;
   input.value=filters[key]||'';
   if((config.embedded||smallPlanning||config.kind==='snippets'&&api.close)&&(type==='search'||type==='text'))input.placeholder=label;
   const typing=type==='text'||type==='search';
   input.addEventListener(typing?'input':'change',()=>{
    filters[key]=input.value;
    if(key!=='customer')reloadField(key,typing);
   });
   if(!compactMonth)wrap.append(node('span',label));
   wrap.append(input);parent.append(wrap);return input;
  }
  function reloadField(key,typing=false){
   filters.page=0;
   if(key==='sheetId'){
    for(const dependent of ['masterId','dateField','stateField','value'])delete filters[dependent];
   }
   if(key==='stateField'||key==='mode')delete filters.value;
   if(key==='month')delete filters.day;
   request++;
   clearTimeout(timer);timer=setTimeout(load,typing?140:0);
  }
  field('query','搜尋標題或內容','search').maxLength=256;
  if(config.kind==='planning'){
   field('mode','檢視','select');
   const month=field('month','月份','month');
   month.value=filters.month||new Date().toLocaleDateString('sv-SE').slice(0,7);
   if(calendarPlanning){
    const monthField=month.parentElement,monthControls=node('div',undefined,'tool-view-month-controls');
    const arrow=(text,label,delta)=>{
     const control=button(text,()=>{
      const date=new Date((month.value||new Date().toLocaleDateString('sv-SE').slice(0,7))+'-15T12:00:00Z');
      date.setUTCMonth(date.getUTCMonth()+delta);
      if(!Number.isFinite(date.getTime())||date.getUTCFullYear()<1||date.getUTCFullYear()>9999)return;
      month.value=filters.month=date.toISOString().slice(0,7);
      reloadField('month');
     });
     control.setAttribute('aria-label',label);control.title=label;return control;
    };
    monthControls.append(arrow('‹','上個月',-1),month,arrow('›','下個月',1));
    monthField.append(monthControls);
    const full=button('↗',()=>act('main'));
    full.setAttribute('aria-label','開啟完整日曆／看板');full.title='開啟完整日曆／看板';
    controls.append(full);
   }
   for(const [key,label] of [['sheetId','表格'],['stateField','狀態欄位'],['value','篩選狀態']]){
    field(key,label,'select').parentElement.hidden=filters.mode!=='board';
   }
  }else{
   field('layout','顯示方式','select');
   field('category','分類','select');
   field('customer','客戶／稱呼','text').maxLength=200;
  }
  function choices(key,options,selected=filters[key]){
   const input=inputs[key];
   input.replaceChildren();
   for(const [value,label] of options){
    const item=node('option',label);item.value=value;input.append(item);
   }
   input.value=options.some(([value])=>value===selected)?selected:(options[0]?.[0]||'');
  }
  if(inputs.mode)choices('mode',calendarPlanning?
   [['calendar','月曆'],['list','行程清單'],['board','看板']]:[['list','行程清單'],['board','看板']]);
  if(config.kind==='snippets'){
   filters.layout||=config.embedded?'compact':'preview';
   choices('layout',[['compact','精簡'],['preview','預覽']]);
  }
  const calendar=node('section',undefined,'tool-view-month-grid');
  calendar.hidden=true;
  if(calendarPlanning)filterPanel.append(calendar);
  function renderMonth(data){
   calendar.hidden=!data.month;
   if(!data.month)return;
   calendar.replaceChildren();
   calendar.setAttribute('aria-label','選擇日期');
   const format=new Intl.DateTimeFormat('zh-Hant',{month:'long',day:'numeric'});
   for(const label of ['日','一','二','三','四','五','六'])calendar.append(node('small',label));
   const start=new Date(data.month+'-01T12:00:00'),last=new Date(start);
   last.setMonth(last.getMonth()+1,0);
   for(let index=0;index<start.getDay();index++)calendar.append(node('span'));
   for(let number=1;number<=last.getDate();number++){
    const day=data.month+'-'+String(number).padStart(2,'0'),count=data.counts[day]||0;
    const control=button('',()=>{
     filters.day=day;
     for(const cell of calendar.querySelectorAll('button[aria-pressed]'))cell.setAttribute('aria-pressed',String(cell===control));
     const rect=control.getBoundingClientRect();
     if(smallPlanning){filters.page=0;return reloadField('day');}return act('day-menu',{day,query:inputs.query.value,anchor:{x:rect.left,y:rect.bottom}});
    });
    control.setAttribute('aria-pressed',String(day===filters.day));
    control.setAttribute('aria-haspopup','menu');
    control.title=format.format(new Date(day+'T12:00:00'))+'，'+count+' 項行程';
    control.setAttribute('aria-label',control.title);
    control.append(node('span',String(number),'tool-view-day-number'));
    if(count){
     control.dataset.hasEvents='true';
     const badge=node('small',count>99?'99+':String(count),'tool-view-day-count');
     badge.setAttribute('aria-hidden','true');
     control.append(badge);
    }
    if(day===new Date().toLocaleDateString('sv-SE'))control.setAttribute('aria-current','date');
    calendar.append(control);
   }
  }
  async function act(action,value){
   try{
    const outcome=await api.action(action,value,inputs.customer?.value||'');
    if(action==='paste')status.textContent=outcome?.pasted?'文字已複製並送出貼上；請核對目標欄位。':'文字已複製；請在目標欄位按 Ctrl+V。';
    if(action==='copy')status.textContent='已複製文字片段。';
   }catch(error){status.textContent=error.message;}
  }
  function card(row){
   const item=node('article',undefined,'tool-view-result');
   const snippets=config.kind==='snippets',body=node(snippets?'span':'div',undefined,'tool-view-result-body');
   body.append(node(snippets?'strong':'h3',row.title));
   if(row.detail)body.append(node('small',row.detail));
   if(row.summary&&(!snippets||filters.layout==='preview')){
    body.append(node(snippets?'span':'p',row.summary,snippets?'tool-view-snippet-preview':undefined));
   }
   if(config.embedded&&snippets)body.title=row.summary||row.title;
   if(snippets){
    const copy=button('',()=>act('copy',row.id));
    copy.className='tool-view-snippet-copy';
    copy.title='複製 '+row.title;
    copy.setAttribute('aria-label',copy.title);
    const mark=node('span','⧉','tool-view-copy-mark');
    mark.setAttribute('aria-hidden','true');
    copy.append(mark,body);item.append(copy);if(config.embedded||api.close)item.append(button('貼上',()=>act('paste',row.id)));
   }else item.append(body,button('開啟紀錄',()=>act('visit',row.id)));
   if(row.eventKind)item.dataset.eventKind=row.eventKind;
   return item;
  }
  function showRows(data){
   const list=node('div',undefined,'tool-view-list');
   list.dataset.layout=data.layout||'list';
   if(config.kind==='planning'||config.kind==='snippets'){
    let current,group;
    for(const row of data.rows){
     if(!group||current!==row.group){
      current=row.group;
      group=node('section',undefined,'tool-view-group');
      group.append(node('h2',current));
      list.append(group);
     }
     group.append(card(row));
    }
   }
   results.replaceChildren(list);
   if(!data.rows.length){
    const hint='沒有符合條件的項目。';
    results.append(node('p',hint,'tool-view-empty'));
   }
   if(data.last){
    const pager=node('div',undefined,'tool-view-pager');
    const go=page=>{filters.page=page;load(true);};
    const prev=button('上一頁',()=>go(data.page-1));
    const next=button('下一頁',()=>go(data.page+1));
    prev.disabled=data.page===0;next.disabled=data.page===data.last;
    pager.append(prev,node('span',(data.page+1)+' / '+(data.last+1)),next);
    results.append(pager);
   }
  }
  async function load(focusResults=false){
   if(disposed)return;
   const version=++request;
   results.setAttribute('aria-busy','true');
   try{
    const data=await api.data({...filters});if(version!==request)return;
    filters.page=data.page;
    if(config.kind==='planning'){
     const board=filters.mode==='board';
     inputs.month.parentElement.hidden=board;
     for(const key of ['sheetId','stateField','value'])inputs[key].parentElement.hidden=!board;
     if(board){
      choices('sheetId',data.tables.map(item=>[item.id,item.name]),data.sheetId);
      choices('stateField',data.stateFields.map(item=>[item.id,item.label]),data.stateField);
      choices('value',[['','全部狀態'],...data.states.map(value=>[value,value])]);
     }
    }
    if(config.kind==='snippets')choices('category',[['','全部分類'],...(data.categories||[]).map(value=>[value,value])]);
    if(calendarPlanning)renderMonth(data);
    const monthGrid=calendarPlanning&&Boolean(data.month);
    results.hidden=embeddedPlanning&&monthGrid;
    if(monthGrid&&embeddedPlanning){
     inputs.month.value=data.month;
     results.replaceChildren();
     const count=Object.keys(data.counts).length;
     status.textContent=count?'點選日期開啟外部選單 · '+count+' 天有行程':'本月沒有符合條件的行程。';
    }else{
     status.textContent=(smallPlanning&&data.day?data.day+' · ':'')+'共 '+data.total+' 筆';
     showRows(data);
    }
    if(focusResults){const target=status;target.tabIndex=-1;target.focus();}
   }catch(error){
    if(version===request){status.textContent=error.message;results.replaceChildren();calendar.hidden=true;}
   }finally{
    if(version===request)results.setAttribute('aria-busy','false');
   }
  }
  load();return {refresh:()=>load(),dispose(){disposed=true;request++;clearTimeout(timer);}};
 }
 window.toolViewsUI={mount};

 const overlay=document.getElementById('tool-overlay'),api=window.toolOverlayAPI;
 if(overlay&&api){
  const header=node('header',undefined,'tool-overlay-bar');
  const tabs=node('div',undefined,'tool-overlay-tabs');
  tabs.setAttribute('role','group');
  tabs.setAttribute('aria-label','切換浮動工具');
  const notice=node('span');notice.setAttribute('role','status');
  const tabButtons={};
  for(const kind of ['planning']){
   tabButtons[kind]=button(kind==='planning'?'日曆／看板':titles[kind],()=>{
    api.switchTab(kind).catch(error=>notice.textContent=error.message);
   });
   tabs.append(tabButtons[kind]);
  }
  const viewRoot=node('section');
  const toggles={};let presentation={};for(const [key,label]of [['pin','固定'],['topmost','置頂'],['collapse','收合']]){const control=button(label,()=>api.control?.(key,!({pin:presentation.pinnedWindow,topmost:presentation.topmost,collapse:presentation.collapsed})[key]).catch(error=>notice.textContent=error.message));toggles[key]=control;header.append(control);}
  const minimize=button('最小化',()=>api.control?.('minimize')),close=button('關閉',api.close),maximize=button('最大化／還原',()=>api.control('maximize').catch(error=>notice.textContent=error.message));
  header.append(tabs,minimize,maximize,close,notice);
  function decorateCalendar(active){
   overlay.dataset.planning=String(active);maximize.hidden=!active;maximize.disabled=presentation.collapsed===true;
   if(!window.searchStudio)return;
   for(const [control,icon,label]of [[tabButtons.planning,'calendar','浮動日曆'],[toggles.pin,'lock','固定'],[toggles.topmost,'layers','置頂'],[toggles.collapse,presentation.collapsed?'down':'up',presentation.collapsed?'展開':'收合'],[minimize,'minus','最小化'],[maximize,'expand','最大化／還原'],[close,'x','關閉']]){
    const purpose=control===toggles.pin?(presentation.pinnedWindow?'取消固定，隨工具列關閉':'固定面板，工具列隱藏時保留'):control===toggles.topmost?(presentation.topmost?'取消置頂':'置頂於其他視窗之上'):label;
    control.title=purpose;control.setAttribute('aria-label',label);control.setAttribute('aria-description',purpose);
    if(control===toggles.collapse)control.setAttribute('aria-expanded',String(!presentation.collapsed));
    if(active){control.replaceChildren(window.searchStudio.ic(icon,16));if(control===tabButtons.planning)control.append(node('span',label))}
    else control.textContent=control===tabButtons.planning?'日曆／看板':label;
   }
  }
  overlay.append(header,viewRoot);
  let view,last;
  const states=new Map();
  const render=payload=>{const {config,theme,fontSize,logFilters,logContext,pinnedWindow}=payload;presentation=payload;viewRoot.dataset.windowCollapsed=String(!!payload.collapsed);for(const [key,control]of Object.entries(toggles))control.setAttribute('aria-pressed',String(Boolean(({pin:pinnedWindow,topmost:payload.topmost,collapse:payload.collapsed})[key])));viewRoot.hidden=config.kind!=='logs'&&payload.collapsed===true;
   decorateCalendar(config.kind==='planning');
   document.documentElement.dataset.theme=theme;
   document.documentElement.dataset.fontSize=fontSize;
   const signature=JSON.stringify(config);
   if(signature===last){view?.refresh();return;}
   view?.dispose();last=signature;
   header.hidden=config.kind==='logs';
   for(const [kind,tab] of Object.entries(tabButtons))tab.setAttribute('aria-pressed',String(config.kind===kind));
   const prior=states.get(config.kind);
   const filters=prior?.signature===signature?prior.filters:{query:config.query||'',...logFilters,page:0};
   states.set(config.kind,{signature,filters});
   notice.textContent='';
   view=mount(viewRoot,{
    data:filters=>api.data(config.kind,filters),
    action:(action,value,customer)=>api.action(config.kind,action,value,customer),
    ...(config.kind==='logs'?{
     close:api.close,stickers:api.stickers,saveFilters:filters=>api.saveLogFilters(logContext,filters),
     ...(api.logRecord?{logRecord:(...args)=>api.logRecord(logContext,...args)}:{}),
     ...(api.pinLogWindow?{pinWindow:value=>api.pinLogWindow(logContext,value)}:{})
    }:{})
   },{...config,pinnedWindow,smallCalendar:config.kind==='planning'},filters);
   document.title=config.kind==='logs'?titles.logs:config.kind==='planning'?'浮動日曆':'日曆／看板與文字片段';
  };
  api.onRefresh(render);
  api.get().then(data=>{if(!last)render(data);})
   .catch(error=>notice.textContent=error.message);
  document.addEventListener('keydown',event=>{if(!event.defaultPrevented&&last&&presentation.config.kind!=='logs'&&event.key==='Escape'&&!event.isComposing)api.close();});
 }
})();
