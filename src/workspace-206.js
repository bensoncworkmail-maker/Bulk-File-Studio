'use strict';
(()=>{
// Vector artwork from the approved 1.206 workspace.
const paths={file:'M5 3h9l5 5v13H5zM14 3v6h5M8 13h8M8 17h6',
save:'M4 3h13l4 4v14H3V3z M8 3v6h8V3 M7 21v-8h10v8',logo:'M2 7l10-5 10 5-10 5z M2 12l10 5 10-5 M2 17l10 5 10-5',menu:'M3 5h18M3 12h18M3 19h18',stack:'M3 3h18v18H3zM9 3v18M3 8h18',folder:'M2 6a2 2 0 012-2h5l3 3h8a2 2 0 012 2v9a2 2 0 01-2 2H4a2 2 0 01-2-2z',star:'M12 2l3.1 6.4 7 .9-5.1 5 1.2 7-6.2-3.4-6.2 3.4 1.2-7-5.1-5 7-.9z',sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4L19 5M17 12a5 5 0 11-10 0 5 5 0 1110 0',moon:'M20 15A9 9 0 019 3a9 9 0 1011 12z',plus:'M5 12h14M12 5v14',x:'M6 6l12 12M18 6L6 18',down:'M6 9l6 6 6-6',up:'M6 15l6-6 6 6',next:'M9 6l6 6-6 6',back:'M15 6l-6 6 6 6',search:'M17 10a7 7 0 11-14 0 7 7 0 1114 0M15 15l6 6',filter:'M3 5h18M6 12h12M10 19h4',sort:'M4 6h11M4 12h8M4 18h5M18 5v15l-3-3m3 3 3-3',card:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',list:'M8 5h13M8 12h13M8 19h13M3 5h.5M3 12h.5M3 19h.5',grid:'M3 3h18v18H3zM3 9h18M3 15h18M10 3v18M16 3v18',edit:'M4 16L17 3l4 4L8 20l-5 1zM14 6l4 4',tag:'M3 3h9l10 10-9 9L3 12zM7 7h1',cal:'M3 5h18v16H3zM3 10h18M7 3v4m10-4v4',branch:'M5 3v14q0 2 2 2h12M5 7h14m-3-3 3 3-3 3m0 6 3 3-3 3',save:'M4 3h13l4 4v14H3V3zM8 3v6h8V3M7 21v-7h10v7',view:'M2 12q10-15 20 0-10 15-20 0zM15 12a3 3 0 11-6 0 3 3 0 116 0',settings:'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 11-4 0 2 2 0 114 0M17 17a2 2 0 11-4 0 2 2 0 114 0',copy:'M9 9h12v12H9zM5 15H3V3h12v2',check:'M4 12l5 5L20 5',more:'M4 12h1m6 0h1m6 0h1',reset:'M4 10a8 8 0 118 10M4 4v6h6',help:'M22 12a10 10 0 11-20 0 10 10 0 1120 0M9 9a3 3 0 116 0c0 2-3 2-3 5m0 3h.1',play:'M6 4l13 8-13 8z',file:'M5 2h9l5 5v15H5zM14 2v6h5M8 12h8M8 16h6'};
Object.assign(paths,{sync:'M20 8a9 9 0 0 0-15-2L3 9m0-6v6h6M4 16a9 9 0 0 0 15 2l2-3m0 6v-6h-6',download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',clip:'M21 11 12 20a6 6 0 0 1-9-8L13 2a4 4 0 0 1 6 6L9 18a2 2 0 0 1-3-3l9-9',people:'M16 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M9 11a4 4 0 1 0 0-8 4 4 0 1 0 0 8M17 4a4 4 0 0 1 0 7m1 4q4 1 4 6',box:'M3 7h18v14H3zM8 7V3h8v4M3 12h18m-10 0v2h2v-2',pin:'M15 3l6 6-4 1-4 5-1 5-8-8 5-1 5-4zM8 16l-5 5',trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',clock:'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0'})
Object.assign(paths,{collapse:'M3 4h18v16H3zM9 4v16M17 9l-3 3 3 3',expand:'M3 4h18v16H3zM9 4v16M14 9l3 3-3 3',gear:'M9 3h6l.5 2.5 2 1.2 2.4-.8 2.1 4-2 1.6v2l2 1.6-2.1 4-2.4-.8-2 1.2L15 22H9l-.5-2.5-2-1.2-2.4.8-2.1-4 2-1.6v-2L2 9.9l2.1-4 2.4.8 2-1.2ZM15.5 12.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0'});
 Object.assign(paths,{
  notebook:'M6 3h12v18H6zM3 7h5M3 12h5M3 17h5M12 13l1-4 7-7 3 3-7 7z',
  tags:'M3 3h8l10 10-8 8L3 11zM7 7h.1M15 3l7 7',
  link:'M9 16H7a4 4 0 0 1 0-8h4m2 0h4a4 4 0 0 1 0 8h-4M8 12h8',
  openDraft:'M14 3h7v7m0-7L10 14m0-9H4v15h15v-6'
 });
 paths.tune='M3 6h7m4 0h7M3 12h12m4 0h2M3 18h3m4 0h11M10 4h4v4h-4zM15 10h4v4h-4zM6 16h4v4H6z';
 const $=id=>document.getElementById(id),prefs=()=>window.settingsUI.get(),config=()=>prefs().notesWorkspace||{};
 const modern=()=>config().profile==='new';
 const active=()=>modern()||config().profile==='classic';
 const el=(tag,cls,text)=>{
  const node=document.createElement(tag);
  node.className=cls||'';
  if(text!=null)node.textContent=text;
  return node;
 };
 function icon(key){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
  path.setAttribute('d',paths[key]);svg.append(path);return svg;
 }
 function decorate(node,key,text,tip=text){
  node.replaceChildren();
  if(key)node.append(icon(key));
  if(text)node.append(el('span','w-label',text));
  node.title=tip;node.setAttribute('aria-label',tip);
  return node;
 }
 function button(key,text,fn,tip=text,cls=''){
  const b=decorate(el('button','w-btn '+cls),key,text,tip);
  b.type='button';b.addEventListener('click',event=>{event.stopPropagation();fn(b);});return b;
 }
 const fire=id=>()=>$(id).click();
 const density=['精簡','標準','詳細'],layouts={auto:'自動排列',fixed:'固定寬度',title:'隨標題調整',uniform:'整齊等寬'};
 let context,previous,tab=0,inspected,layoutLabel;
 function current(){
  const value=window.notesTableState.workspaceLayout(prefs(),context.sheet());
  return {...value,name:layouts[value.layout]};
 }
 const update=(changes,patch={})=>window.settingsUI.update({...patch,notesWorkspace:{...config(),...changes}});
 function saveTable(patch){
  const id=context.sheet()?.id,tables=config().tables||{};
  if(!id||context.blocked())return;
  update({tables:{...tables,[id]:{...tables[id],...patch}}});
 }
 function migrate(profile){
  if(context.blocked())return;
  window.settingsUI.update(window.notesTableState.workspaceProfile(prefs(),profile));
  refresh();
 }
 function menu(trigger,items){
  const p=$('w-menu');if(p.matches(':popover-open'))p.hidePopover();
  p.dataset.from=trigger.id;p.replaceChildren(...items.filter(Boolean));p.showPopover();
  const rect=trigger.getBoundingClientRect();
  const pagesMenu=trigger.id==='w-pages'||trigger.id==='w-nav-all';
  p.classList.toggle('nav45',pagesMenu);
  p.style.maxHeight=pagesMenu?Math.max(90,innerHeight-rect.bottom-16)+'px':'';
  p.style.left=Math.max(8,Math.min(innerWidth-p.offsetWidth-8,trigger.id==='w-nav-all'?rect.left:rect.right-p.offsetWidth))+'px';
  p.scrollTop=0;
  p.style.top=Math.max(6,Math.min(innerHeight-p.offsetHeight-6,rect.bottom+5))+'px';
  p.querySelector('button:not(:disabled)')?.focus({preventScroll:true});
 }
 function item(key,text,fn){
  return button(key,text,()=>{$('w-menu').hidePopover();fn();});
 }
 function command(id,key,label){
  const source=$(id);if(!source||source.hidden)return null;
  const b=item(key,label||source.textContent.trim(),fire(id));b.disabled=source.disabled;return b;
 }
 function colors(){
  const dialog=$('w-dialog'),state=window.notesTableState;
  const options=[...new Set(['合作中','待跟進','進行中','已完成','待處理','暫停','未設定','已取消','Internal','External','All',...context.options()])];
  const list=el('div','w-colors');
  const labels=['綠色','琥珀色','藍色','灰色','紅色','黃色','紫色','青色'];
  const search=el('input');search.type='search';search.placeholder='搜尋選項';search.setAttribute('aria-label',search.placeholder);
  let palette={...config().tones};
  function render(){
   list.replaceChildren();
   for(const name of options.filter(x=>x.toLowerCase().includes(search.value.trim().toLowerCase())).slice(0,500)){
    const row=el('label','w-row'),chip=el('span','notes-choice-chip',name),picker=el('select');
    for(const [index,key] of state.tones.entries())picker.add(new Option(labels[index],key));
    picker.value=chip.dataset.tone=state.choiceTone(name,palette);
    picker.onchange=()=>{
     if(picker.value===state.choiceTone(name))delete palette[name];
     else palette={...palette,[name]:picker.value};
     chip.dataset.tone=picker.value;
    };
    row.append(chip,picker);list.append(row);
   }
  }
  search.oninput=render;render();
  const head=el('div','w-row');head.append(el('h2','','狀態與類別配色'),button('x','',()=>dialog.close(),'關閉'));
  dialog.replaceChildren(head,el('small','','同名選項共用配色。欄位已指定的顏色優先。'),search,list,
   button('reset','還原預設配色',()=>{palette={};render();}),
   button('check','套用配色',()=>{dialog.close();update({tones:palette});},'套用配色','w-primary'));
  if(!dialog.open)dialog.showModal();
 }
 function viewDialog(mode){
  const dlg=$('w-dialog'),title={save:'儲存目前檢視',rename:'重新命名檢視',remove:'移除檢視'}[mode];
  const head=el('div','w-row'),name=el('input'),choice=el('select');
  head.append(el('h2','',title),button('x','',()=>dlg.close(),'關閉'));
  name.placeholder='檢視名稱';name.maxLength=100;name.required=true;name.setAttribute('aria-label',name.placeholder);
  choice.setAttribute('aria-label','已儲存的檢視');
  dlg.replaceChildren(head);
  if(mode!=='save'){
   for(const x of context.views())choice.add(new Option(x.name,x.id));
   if(context.currentView())choice.value=context.currentView().id;
   choice.onchange=()=>{name.value=choice.selectedOptions[0].textContent;};
   choice.onchange();dlg.append(choice);
  }
  if(mode!=='remove')dlg.append(name);
  if(mode==='save')dlg.append(el('small','','儲存搜尋、篩選、排序與顯示模式。'));
  const submit=()=>{
   if(mode!=='remove'&&!name.value.trim()){name.value='';name.reportValidity();return;}
   dlg.close();
   if(mode==='remove')context.removeView(choice.value);
   else if(mode==='rename')context.renameView(choice.value,name.value.trim());
   else context.saveView(name.value.trim());
  };
  name.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();submit();}};
  dlg.append(button('check',mode==='remove'?'確認移除':'儲存',submit,title,'w-primary'));
  dlg.showModal();(mode==='save'?name:choice).focus();
 }
 function viewsMenu(trigger){
  const saved=context.views();
  menu(trigger,[item('back','已儲存的檢視',()=>moreMenu($('w-more'))),el('hr'),
   item('plus','儲存目前檢視',()=>viewDialog('save')),
   ...saved.map(x=>item(context.currentView()?.id===x.id?'check':'view',x.name,()=>context.loadView(x))),
   ...(saved.length?[el('hr'),item('edit','重新命名檢視',()=>viewDialog('rename')),item('trash','移除檢視',()=>viewDialog('remove'))]:[el('small','','尚無已儲存的檢視')]),
   item('stack','管理檢視與範本',fire('notes-manage-tools'))]);
 }
 function activeViewChip(folded){
  const chip=$('w-current-view')||el('div','w-row'),view=active()&&context.currentView();
  chip.id='w-current-view';chip.hidden=!view;
  if(!view)return;
  const change=button('down',view.name,viewsMenu,'切換檢視 · '+view.name);change.id='w-switch-view';
  chip.replaceChildren(change,button('x','',context.clearView,'解除檢視'));
  const location=folded?$('w-fold'):$('notes-search').parentElement;
  if(chip.parentElement!==location)location.prepend(chip);
 }
 function preference(){
  if(context.blocked())return;
  const dlg=$('w-dialog'),cfg=current();
  const head=el('div','w-row');head.append(el('h2','','工作區顯示設定'),button('x','',()=>dlg.close(),'關閉'));
  dlg.replaceChildren(head);
  const apply=profile=>{dlg.close();migrate(profile);};
  if(!active()){
   dlg.append(el('p','','推薦介面使用自動排列、主檔單擊進入明細及各表獨立密度。套用前會保留原顯示偏好，可從此處還原。'),button('check','套用新版推薦介面',()=>apply('new')));
  }else{
   function select(label,choices,value){
    const row=el('label','',label),control=el('select');
    for(const [key,name] of Object.entries(choices))control.add(new Option(name,key));
    control.value=String(value);row.append(control);dlg.append(row);return control;
   }
   const sheet=context.sheet();
   dlg.append(el('strong','',sheet?.name||'工作區'),button('settings','狀態與類別配色',colors));
   const d=select('卡片資訊密度',density,cfg.d),layout=select('卡片排列',layouts,cfg.layout);
   const width=el('input'),field=el('label','','固定寬度或標題模式上限（240–720 px）');
   width.type='number';width.min='240';width.max='720';width.required=true;width.value=cfg.width;field.append(width);dlg.append(field);
   const lines=select('側欄名稱',['單行','最多兩行'],Number(side().two));
   const mask=select('卡片隱私遮罩',['關閉','隱藏筆記與敏感欄位'],Number(!!config().mask));
   const privacy=el('details','w-privacy');
   privacy.append(el('summary','','隱私遮罩 · 卡片及摘要清單'),el('small','','勾選要隱藏的欄位。總覽、儲存格及匯出仍保留原值。'));
   const hidden=config().tables?.[sheet?.id]?.hiddenFields||[];
   for(const f of [{id:'notes',label:'筆記'},...sheet?.fields||[]]){
    const row=el('label'),check=el('input');
    check.type='checkbox';check.value=f.id;check.checked=hidden.includes(f.id);
    row.append(check,el('span','',f.label));privacy.append(row);
   }
   dlg.append(privacy);
   const loc=select('檔案所在位置',['顯示簡化位置','隱藏位置'],Number(!!config().hideLocation));
   const priority=el('input'),label=el('label','','標準卡片摘要順序（逗號分隔）');
   priority.maxLength=300;priority.placeholder='筆記,負責人,客戶代號,聯絡人';
   priority.value=config().tables?.[sheet?.id]?.summary||'';label.append(priority);dlg.append(label);
   const widths=el('details','ad-widths');
   widths.append(el('summary','','欄位設定 · 表單寬度'),el('small','','依表格記住配置，窄視窗自動排成一欄。'));
   for(const field of sheet?.fields||[]){
    const row=el('label','',field.label),input=el('select');
    for(const name of ['自動','半行','整行'])input.add(new Option(name,String(input.options.length)));
    input.dataset.field=field.id;input.value=String(config().tables?.[sheet.id]?.spans?.[field.id]||0);
    row.append(input);widths.append(row);
   }
   if(sheet)dlg.append(widths);
   const expand=select('完整檔案路徑',['收合','展開'],Number(cfg.expand));
   const action=select('所有主檔單擊行為',['進入明細表','開啟紀錄總覽'],Number(config().overview));
   const tables=config().tables||{};
   dlg.append(button('check','儲存設定',()=>{
    if(!width.reportValidity())return;
    dlg.close();
    update({[modern()?'twoLines':'legacyTwoLines']:lines.value==='1',mask:mask.value==='1',hideLocation:loc.value==='1',overview:action.value==='1',tables:sheet?{...tables,[sheet.id]:{...tables[sheet.id],hiddenFields:[...privacy.querySelectorAll('input:checked')].map(b=>b.value),spans:Object.fromEntries([...widths.querySelectorAll('select')].filter(x=>+x.value).map(x=>[x.dataset.field,+x.value])),summary:priority.value.trim(),layout:layout.value,d:+d.value,width:+width.value,expand:expand.value==='1'}}:tables});
   },'儲存設定','w-primary'),button('reset','本表套用推薦版面',()=>{dlg.close();saveTable({layout:'auto',d:undefined});}),
   button('settings','自訂顯示欄位與高度',()=>{dlg.close();$('notes-card-config').click();}),
   button('settings','進階設定',()=>{dlg.close();$('notes-settings-open').click();}),button('reset','還原備份',()=>{dlg.close();$('notes-restore-backup').click();}),
   button('back','還原升級前的顯示設定',()=>apply('legacy')));
  }
  dlg.showModal();
 }
 const catalogue=window.studioPages,header44=catalogue.tabs,names44=catalogue.fromTab;
 const readNav44=()=>{try{return JSON.parse(localStorage.getItem('draft-view-214')||'{}')||{};}catch{return {};}};
 const pages=()=>Object.values(header44).filter(id=>$(id)?.classList.contains('studio-tab')||(id===header44.calendar&&$(id)));
 const titleOf=id=>catalogue.pages[names44.get(id)][1];
 const iconOf=id=>catalogue.pages[names44.get(id)][3];
 function pressed(id){
  for(const [key,tab] of [['rules','file-compare-rules-link'],['repair','ft-repair-tab']]){
   if((id===header44.tools||id===header44[key])&&$(tab)?.getAttribute('aria-pressed')==='true'){
    return id===(pins().includes(header44[key])?header44[key]:header44.tools);
   }
  }
  return $(id).getAttribute('aria-pressed')==='true';
 }
 function pins(){
  const available=pages();
  return catalogue.pins(readNav44(),config()).map(key=>header44[key]).filter(id=>available.includes(id));
 }
 window.addEventListener('storage',e=>{if(e.key==='draft-view-214'&&context&&active())renderPins();});
 function reorder(list,from,to){
  const result=list.slice();
  if(from>=0&&to>=0&&from<result.length&&to<result.length)result.splice(to,0,...result.splice(from,1));
  return result;
 }
 function draggable(node,group,index,move){
  const type='application/x-bfs-'+group;
  const reset=()=>{for(const row of document.querySelectorAll('.w-target,.w-moving44'))row.classList.remove('w-target','w-moving44','w-down44');};
  node.ondragend=reset;
  node.draggable=true;
  node.ondragstart=e=>{e.dataTransfer.setData(type,String(index));e.dataTransfer.effectAllowed='move';
   const ghost=el('div','w-ghost44','⠿  '+(node.querySelector('b,.w-label')?.textContent||node.title||node.innerText).trim().slice(0,60));
   document.body.append(ghost);e.dataTransfer.setDragImage(ghost,14,16);requestAnimationFrame(()=>ghost.remove());
   node.classList.add('w-moving44');
  };
  node.ondragover=e=>{if(e.dataTransfer.types.includes(type)){e.preventDefault();const source=document.querySelector('.w-moving44');
   if(source&&source!==node){node.classList.add('w-target');node.classList.toggle('w-down44',!!(source.compareDocumentPosition(node)&Node.DOCUMENT_POSITION_FOLLOWING));}}};
  node.ondragleave=()=>node.classList.remove('w-target');
  node.ondrop=e=>{
   reset();
   const from=e.dataTransfer.getData(type);
   if(from!==''){e.preventDefault();e.stopPropagation();move(+from,index);}
  };
 }
 function savePins(order,hidden){
  const next={...readNav44(),...catalogue.config(order.map(id=>names44.get(id))),hideQuick45:hidden};
  localStorage.setItem('draft-view-214',JSON.stringify(next));
  window.dispatchEvent(new Event('bfs-pins'));
  update({pins:order,pinsConfigured:true,hideQuick:hidden});
  renderPins();
 }
 function customize(){
  if(context.blocked())return;
  const dlg=$('w-dialog'),list=el('div','w-choices'),show=el('input'),label=el('label','w-show');
  let order=pins();
  show.type='checkbox';show.checked=!(readNav44().hideQuick45??config().hideQuick);
  label.append(show,'顯示頂部快捷導覽');
  function move(from,to){order=reorder(order,from,to);render();list.querySelectorAll('.w-pick')[to]?.focus();}
  function render(){
   const top=list.scrollTop;
   list.replaceChildren(el('small','','已固定 · '+order.length));
   for(const [j,id] of order.entries()){
    const row=el('div','w-row w-pick'),name=el('b','',titleOf(id));
    row.tabIndex=-1;
    const up=button('up','',()=>move(j,j-1),'上移 '+titleOf(id)),down=button('down','',()=>move(j,j+1),'下移 '+titleOf(id));
    up.disabled=!j;down.disabled=j===order.length-1;
    row.append(el('span','','⠿'),icon(iconOf(id)),name,up,down,button('x','取消固定',()=>{order.splice(j,1);render();},'取消固定 '+titleOf(id),'w-active'));
    draggable(row,'order',j,move);list.append(row);
   }
   const rest=pages().filter(id=>!order.includes(id));
   if(rest.length)list.append(el('small','','其他頁面'));
   for(const id of rest){
    const row=el('div','w-row w-pick');
    row.append(icon(iconOf(id)),el('b','',titleOf(id)),button('plus','固定',()=>{order.push(id);render();},'固定 '+titleOf(id)));
    list.append(row);
   }
   list.scrollTop=top;
  }
  const head=el('div','w-row'),end=el('div','w-row w-end');
  head.append(el('h2','','自訂快捷導覽'),button('x','',()=>dlg.close(),'關閉'));
  end.append(button(null,'取消',()=>dlg.close()),button(null,'套用',()=>{dlg.close();savePins(order,!show.checked);},'套用','w-primary'));
  dlg.replaceChildren(head,el('p','','拖曳常用頁面調整順序，或使用上下箭頭。空間不足時，後面的項目會移入「更多」。'),label,list,
   button('reset','還原預設排列',()=>{order=window.notesTableState.headerPins({},pages());order.splice(1,0,header44.draft);show.checked=true;render();}),end);
  render();dlg.showModal();list.scrollTop=0;
 }
 function fitPins(){
  const rail=$('w-pins');
  if(!active()||!rail)return;
  let used=0,visible=false,full=false;
  const gap=parseFloat(getComputedStyle(rail).columnGap)||0;
  for(const b of rail.children)b.hidden=false;
  const widths=Array.from(rail.children,b=>b.getBoundingClientRect().width);
  const space=rail.clientWidth;
  for(const [j,b] of Array.from(rail.children).entries()){
   used+=widths[j]+(j?gap:0);
   full=full||used>space;b.hidden=full;
   const current=pressed(b.dataset.page);
   b.classList.toggle('w-active',current);b.setAttribute('aria-pressed',String(current));
   visible ||= current&&!full;
  }
  const more=$('w-pages'),selected=pages().find(pressed);
  more.classList.toggle('w-active',!visible);
  const label='更多';
  const caption=more.querySelector('.w-label');
  if(caption&&caption.textContent!==label)caption.textContent=label;
  more.setAttribute('aria-label',visible?'更多頁面與自訂快捷導覽':label+' · 更多頁面與自訂快捷導覽');
 }
 function renderPins(){
  const rail=$('w-pins'),order=(readNav44().hideQuick45??config().hideQuick)?[]:pins();
  if(rail.dataset.order!==order.join(',')){
   rail.dataset.order=order.join(',');
   rail.replaceChildren(...order.map((id,i)=>{
    const b=button(iconOf(id),titleOf(id),fire(id));b.dataset.page=id;
    draggable(b,'header',i,(from,to)=>{if(!context.blocked())savePins(reorder(order,from,to),false);});
    return b;
   }));
  }
  fitPins();
 }
 function nav(trigger){
  const visible=trigger.id==='w-pages'?Array.from($('w-pins').children).filter(b=>!b.hidden).map(b=>b.dataset.page):[];
  const pinned=pins(),extra=pinned.filter(id=>id!=='draft-page-tab'&&!visible.includes(id));
  const entry=id=>{const b=item(iconOf(id),titleOf(id),fire(id));b.classList.toggle('w-active',pressed(id));return b;};
  const available=pages(),items=[];
  function group(label,buttons){
   if(!buttons.length)return;
   if(items.length)items.push(el('hr'));
   items.push(el('small','',label),...buttons);
  }
  group('快捷導覽',[item('tune','自訂快捷導覽',customize)]);
  group('常用頁面',extra.map(entry));
  for(const [name,keys] of catalogue.menuGroups){
   const rows=keys.map(k=>header44[k]).filter(id=>available.includes(id)&&(id==='draft-page-tab'||!pinned.includes(id))).map(entry);
   if(name==='資料與筆記'){
    const draft=rows.findIndex(b=>b.textContent.trim()===titleOf('draft-page-tab'));
    rows.splice(draft<0?rows.length:draft+1,0,item('openDraft','在獨立視窗開啟草稿',fire('notes-open-drafts')));
   }
   if(name==='系統')rows.push(item('stack',document.body.classList.contains('w-expanded')?'收合原有功能列':'展開原有功能列',()=>document.body.classList.toggle('w-expanded')));
   group(name,rows);
  }
  menu(trigger,items);
 }
 function foldedMenu(more){
  if($('notes-panel-tools').dataset.fold!=='true')return [];
  const sort=$('notes-sort');
  const open=id=>()=>{
   const popup=$(id);popup.showPopover({source:more});popup.querySelector('button:not([disabled]),select')?.focus();
  };
  const commands=[
   item('sort','排序 · '+sort.selectedOptions[0]?.textContent,()=>menu(more,[...sort.options].filter(o=>!o.disabled&&!o.hidden).map(o=>item(o.selected?'check':'sort',o.textContent,()=>{
    sort.value=o.value;sort.dispatchEvent(new Event('change',{bubbles:true}));
   })))),item('settings','表格設定',open('notes-sheet-options'))];

  if(!$('notes-grid-paste-label').hidden){
   const paste=$('notes-grid-paste-mode');
   commands.push(item('grid','儲存格貼上 · '+paste.selectedOptions[0].textContent,()=>menu(more,[...paste.options].map(o=>item(o.selected?'check':'grid',o.textContent,()=>{
    paste.value=o.value;paste.dispatchEvent(new Event('change',{bubbles:true}));
   })))));
  }
  commands.push(command('notes-clear-filters','reset','清除搜尋及篩選'));
  return commands;
 }
 function initToolbar(){
  $('notes-quickbar').querySelector('.notes-wide-icon').replaceChildren(icon('download'));
  const sort=$('notes-sort'),title=sort.querySelector('[value=title]'),originalTitle=title.textContent;
  const oldest=new Option('最早修改','oldest'),reverse=new Option('標題 Z–A','reverse');
  title.before(oldest);title.after(reverse);
  const group=el('div','w-row');group.id='w-fold';group.hidden=true;
  const toggle=$('notes-panel-toggle'),original=toggle.parentNode,host=$('notes-panel-tools').querySelector('.notes-searchbar');
  const search=button('search','',()=>{
   $('notes-panel-toggle').click();
   requestAnimationFrame(()=>$('notes-search').focus());
  },'展開並搜尋');
  search.id='w-find';group.append(search);
  host.before(group);
  const modes=document.querySelector('.notes-view-toggle');
  const compact=button('card','',b=>menu(b,['cards','list','grid'].map((id,j)=>item(['card','list','grid'][j],['卡片','清單','儲存格'][j],fire('notes-view-'+id)))),'切換檢視模式');
  compact.id='w-mode';group.append(compact);
  const filter=$('notes-filter-trigger'),home=modes.parentElement;
  return folded=>{
   activeViewChip(folded);
   oldest.hidden=reverse.hidden=!active();
   title.textContent=active()?'標題 ↑':originalTitle;
   oldest.textContent='修改日期 ↑';reverse.textContent='標題 ↓';
   sort.querySelector('[value=updated]').textContent=active()?'修改日期 ↓':'最近修改';
   group.hidden=!folded;
   if(folded){
    if(modes.parentElement!==group){$('notes-quickbar').open=false;group.insertBefore(filter,compact);group.append(modes);}
    filter.hidden=$('notes-filters').hidden;
    search.classList.toggle('w-active',!!$('notes-search').value);
    search.title=$('notes-search').value?'搜尋 · '+$('notes-search').value:'展開並搜尋';
    const mode=['cards','list','grid'].findIndex(id=>$('notes-view-'+id).getAttribute('aria-pressed')==='true');
    decorate(compact,['card','list','grid'][mode]||'card','','切換檢視模式');
   }else if(modes.parentElement===group){
    $('notes-filters').prepend(filter);filter.hidden=false;home.append(modes);
   }
   const dest=active()?(folded?group:host):original;
   if(toggle.parentNode!==dest||toggle!==dest.lastElementChild)dest.append(toggle);
  };
 }
 let toolbar;
 function header(){
  const h=$('w-header'),brand=el('b','w-brand','Bulk File '),logo=el('div','w-logo'),divider=el('i','w-divider');
  brand.append(el('span','','Studio'));logo.append(icon('logo'));
  const menuButton=button('menu','',nav,'全部功能');menuButton.id='w-nav-all';
  const notes=el('div','w-row w-header-tools');
  const share=button('sync','共享與同步',b=>{
   const quick=$('notes-share-quick');
   menu(b,[!quick.hidden&&el('small','',$('notes-share-current-info').textContent),...(!quick.hidden?['notes-share-current-settings','notes-share-quick-check','notes-share-quick-publish','notes-share-quick-preview'].map(id=>command(id,'sync')):[]),command('notes-share-open','box'),command('notes-open-storage','folder')]);
  });
  const badge=$('share-update-badge');
  const sync=()=>share.classList.toggle('w-active',!badge.hidden);
  new MutationObserver(sync).observe(badge,{attributes:true,attributeFilter:['hidden']});sync();
  share.id='w-share';
  notes.append(share,button('clock','',fire('notes-reminders-open'),'提醒排程'));
  const pins=el('div','w-row w-pins');pins.id='w-pins';
  const version=el('small','w-version');
  const page=()=>{
   fitPins();
   notes.hidden=$('notes-page').classList.contains('hidden');
   version.textContent=$('app-version').textContent;
  };
  const more=button('down','更多',nav,'更多頁面與自訂快捷導覽');more.id='w-pages';
  const pin=button('tune','',customize,'自訂快捷導覽 · 固定及排序常用頁面');pin.id='w-custom';
  h.append(menuButton,logo,brand,version,divider,pins,more,pin,el('i','w-divider'),notes,button('gear','',openAppearance,'設定'),button('stack','',fire('btn-floating'),'浮動工具'));
  new ResizeObserver(fitPins).observe(pins);
  new MutationObserver(page).observe(document.querySelector('.app-header'),{subtree:true,attributes:true,attributeFilter:['aria-pressed'],childList:true});
  new MutationObserver(page).observe($('notes-page'),{attributes:true,attributeFilter:['class']});page();
 }
 function moreMenu(more){
  const group=(key,title,children)=>{
   const b=item(key,title,()=>menu(more,[item('back',title,()=>moreMenu(more)),el('hr'),...children]));
   b.setAttribute('aria-haspopup','menu');b.append(icon('next'));return b;
  };
  const views=item('save','已儲存的檢視',()=>viewsMenu(more));
  views.setAttribute('aria-haspopup','menu');views.append(icon('next'));
  menu(more,[
   group('card','顯示與版面',[item('settings','卡片設定與摘要',preference),item('list',config().columns?'清單改用摘要列':'清單顯示完整欄位',()=>update({columns:!config().columns})),command('notes-panel-view','grid','切換側欄模式'),...foldedMenu(more)]),
   views,group('star','收藏與提醒',[command('notes-bookmark-sheet','star',$('notes-bookmark-sheet').title),command('notes-record-reminder','clock'),command('notes-inspect-current','view')]),
   el('hr'),group('stack','表格管理',[command('notes-new-sheet','plus'),command('notes-add-detail-sheet','branch'),command('notes-organize','stack','批次管理主表')]),
   group('download','資料交換',[
    ...($('notes-layout').dataset.blocked==='true'?[]:[
     command('notes-copy-table','copy'),command('notes-export-excel','download'),command('notes-export-area','download'),el('hr')
    ]),
    command('notes-import','file'),command('notes-export','download','匯出工作區資料')
   ]),
   el('hr'),group('folder','工作區工具',[command('notes-menu-preview','view'),command('notes-menu-ocr','search'),command('notes-template','stack')]),
   command('notes-trash-view','trash'),command('notes-refresh','reset','重新讀取資料')
  ]);
 }
 function unavailable(id,index){
  if(id!==inspected)return;
  const warning=$('notes-detail-body').querySelector('[data-link-warning="'+index+'"]');
  if(warning)warning.hidden=false;
 }
 function attachment(row,{record,index,link,filepath,sheet,action,change}){
  const name=row.querySelector('.notes-file-name'),location=row.querySelector('.notes-file-location');
  const actions=row.querySelector('.notes-tools'),folder=link.type==='folder';
  const base=window.favoritesModel.basename(filepath),raw=name.textContent||base;
  const full=raw.replace(/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}[-_]0*(\d+)\.(png|jpg|jpeg|webp)$/i,'貼上的圖片 $1.$2');
  row.dataset.media=(!folder&&/\.(png|jpg|jpeg|webp|gif|bmp)$/i.test(base))?'image':'other';
  const state=window.notesTableState;
  name.title=full+'\n'+filepath;name.dataset.fullName=full;fileName(name,full,42);
  name.setAttribute('aria-label','開啟'+full);
  const label=state.attachmentLocation(filepath,sheet);
  location.replaceChildren(icon('folder'),el('span','',label));
  location.title='在檔案總管定位\n'+filepath;location.hidden=!!config().hideLocation;
  const content=el('div','w-doc-text');content.append(name,location);
  const preview=[...actions.children].find(a=>a.textContent==='預覽');
  const smart=!folder&&window.smartPreview;
  const ref={area:'notes',id:record.id,index};
  if(smart)name.addEventListener('keydown',e=>smart.shortcut(e,ref),true);
  const direct=folder?button('folder','',()=>action('open'),'開啟資料夾'):button('view','',()=>preview?.click(),'預覽文件');
  const path=el('details','w-path');path.open=current().expand;
  path.append(el('summary','','完整路徑'),el('small','',filepath),button('copy','複製路徑',()=>action('copy')));
  const warning=el('div','w-warning','找不到檔案或無法存取');warning.dataset.linkWarning=index;warning.hidden=true;
  warning.append(button('reset','重新定位',()=>change(false)));
  const show=b=>menu(b,[
   smart&&item('file','智慧開啟附件',()=>smart.open(ref)),
   smart&&item('view','唯讀預覽',()=>smart.open(ref,'inline')),
   item(folder?'folder':'file',folder?'開啟資料夾':'開啟檔案',()=>action('open')),
   preview&&item('view','預覽文件',()=>preview.click()),item('folder','開啟所在位置',()=>action('show')),el('hr'),
   item('copy',folder?'複製資料夾名稱':'複製檔名',()=>window.workspaceAPI.draftLocation(filepath,'name').catch(()=>context.failure('無法複製檔名'))),
   item('copy','複製完整路徑',()=>action('copy')),item('edit','編輯相關位置',()=>change(false)),el('hr'),
   item('settings',config().hideLocation?'顯示檔案位置':'隱藏檔案位置',()=>update({hideLocation:!config().hideLocation})),
   item('trash','移除關聯',()=>change(true))
  ]);
  const more=button('more','',show,'檔案操作');
  row.addEventListener('contextmenu',e=>{e.preventDefault();e.stopPropagation();show(more);});
  row.classList.add('w-doc');row.replaceChildren(icon(folder?'folder':'file'),content,direct,more,warning,path);
 }
 function disclosure(key,title,count,children,showAll){
  const section=el('section','w-group'),head=el('div','w-row'),content=el('div','w-group-content');
  const toggle=button(null,'',()=>{
   const closed=!content.hidden;
   update({[key]:closed});
   render(closed);
  });
  function render(closed){
   content.hidden=closed;toggle.setAttribute('aria-expanded',String(!closed));
   decorate(toggle,closed?'next':'down',title+(count?'（'+count+'）':''));
  }
  render(Boolean(config()[key]));head.append(toggle);
  if(count>3)head.append(button(null,'查看全部',showAll));
  content.append(...children);section.append(head,content);return section;
 }
 function side(){
  const c=config();
  return modern()?{density:c.sideDensity??1,mini:!!c.mini,two:!!c.twoLines}
   :{density:c.legacyDensity??2,mini:!!c.legacyMini,two:!!c.legacyTwoLines};
 }
 function setSide(key,value){
  const keys=modern()?{density:'sideDensity',mini:'mini',two:'twoLines'}:{density:'legacyDensity',mini:'legacyMini',two:'legacyTwoLines'};
  if(active())update({[keys[key]]:value});
 }
 function openAppearance(){
  window.settingsUI.openCategory('appearance');
  window.settingsCenter?.reveal($('workspace-appearance'));
  $('workspace-appearance').scrollIntoView({block:'start'});
 }
 function syncAppearance(){
  const panel=$('workspace-appearance');
  if(!panel||!context)return;
  const state={...side(),look:active()?(modern()?0:1):-1};
  for(const b of panel.querySelectorAll('[data-option]')){
   const selected=Number(state[b.dataset.option])===Number(b.dataset.choice);
   b.disabled=!active()&&b.dataset.option!=='look';
   b.setAttribute('aria-pressed',String(selected));
  }
  $('side-heading').textContent=active()?(modern()?'現代':'經典')+'介面 · 側欄':'選取樣式後可調整側欄';
  panel.style.setProperty('--rh',[34,40,46][state.density]+'px');
 }
 function initAppearance(){
  const panel=$('workspace-appearance');
  for(const b of panel.querySelectorAll('[data-option]')){
   const key=b.dataset.option,i=Number(b.dataset.choice);
   b.addEventListener('click',()=>{
    if(key==='look')migrate(i?'classic':'new');
    else setSide(key,key==='density'?i:!!i);
   });
  }
  $('workspace-back').onclick=fire('tab-notes');
  $('workspace-other').onclick=preference;
  syncAppearance();
 }

 function init(api){
  document.addEventListener('pointerdown',()=>document.body.classList.remove('w-keyboard'),true);
  document.addEventListener('keydown',()=>document.body.classList.add('w-keyboard'),true);
  context=api;header();toolbar=initToolbar();
  for(const [id,key] of [['notes-search','search'],['notes-nav-search','search'],['notes-sort','sort'],['notes-filter-trigger','filter']]){
   const svg=icon(key);
   svg.classList.add('w-symbol','w-'+id);
   if(id==='notes-filter-trigger')$(id).prepend(svg);else $(id).before(svg);
  }
  const welcome=$('w-welcome');
  welcome.append(el('strong','','新版資料工作區'),el('span','','自動排列、三種密度及主檔直達明細。可從顯示設定還原。'),button('check','套用新版推薦介面',()=>migrate('new'),'套用新版推薦介面','w-primary'),button(null,'保留原有顯示偏好',()=>migrate('legacy')));
  $('w-preferences').onclick=$('w-config').onclick=preference;
  $('w-shortcuts').append(button('star','我的收藏',fire('tab-favorites')));
  $('w-sidebar-bottom').append(button('settings','工作區設定',openAppearance),button('folder','本機資料位置',fire('notes-open-storage')));
  const more=$('w-more');decorate(more,'more','','其他操作');
  more.onclick=()=>moreMenu(more);
  initAppearance();
  const mini=button('collapse','',()=>setSide('mini',!side().mini),'收合側欄');
  $('notes-sheets').addEventListener('keydown',event=>{
   if(!event.target.matches('.notes-sheet-button')||!['ArrowUp','ArrowDown','Home','End'].includes(event.key))return;
   const list=[...$('notes-sheets').querySelectorAll('.notes-sheet-button')].filter(b=>b.getClientRects().length&&!b.disabled);
   const i=list.indexOf(event.target);
   if(i<0)return;
   event.preventDefault();event.stopPropagation();
   list[event.key==='Home'?0:event.key==='End'?list.length-1:(i+(event.key==='ArrowDown'?1:-1)+list.length)%list.length].focus();
  });
  mini.id='w-mini';$('notes-sidebar-new-master').after(mini);
  $('w-menu').addEventListener('keydown',e=>{
   const buttons=[...$('w-menu').querySelectorAll('button:not(:disabled)')];
   const i=buttons.indexOf(document.activeElement);
   if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){
    e.preventDefault();e.stopPropagation();
    buttons[e.key==='Home'?0:e.key==='End'?buttons.length-1:(i+(e.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length]?.focus();
   }else if(e.key==='ArrowRight'&&buttons[i]?.hasAttribute('aria-haspopup'))buttons[i].click();
   else if(e.key==='ArrowLeft'&&$('w-menu').dataset.from==='w-more')moreMenu(more);
  });
  const layout=$('w-layout'),seg=el('div','w-seg');
  density.forEach((text,d)=>seg.append(button(null,text,()=>saveTable({d}))));
  layoutLabel=button('card','自動排列',b=>menu(b,[...Object.entries(layouts).map(([layout,name])=>item(current().layout===layout?'check':'card',name,()=>saveTable({layout}))),item('settings','自訂寬度與單擊行為',preference)]));
  layout.append(seg,layoutLabel);
  const label=$('notes-layout-label');
  const show=()=>{layout.hidden=!active()||label.hidden;layoutLabel.lastChild.textContent=label.textContent+' ▾';};
  new MutationObserver(show).observe(label,{childList:true,attributes:true,attributeFilter:['hidden']});
  refresh();
 }
 const original=new Map();
 function refresh(){
  const on=active();
  $('w-welcome').hidden=!!config().profile;
  const state=side();
  syncAppearance();
  $('w-mini').hidden=!on;
  decorate($('w-mini'),state.mini?'expand':'collapse','',state.mini?'展開側欄':'收合側欄');
  $('w-mini').setAttribute('aria-expanded',String(!state.mini));
  $('w-mini').setAttribute('aria-controls','notes-sidebar');
  $('notes-sidebar').style.setProperty('--side-height',[34,40,46][state.density]+'px');
  document.body.classList.toggle('w-classic',config().profile==='classic');
  if(on!==previous)decorate($('notes-sidebar-new-master'),'plus','','新增主表');
  $('notes-sidebar').querySelector('.notes-sidebar-head strong').textContent=on?'資料表':'主表';
  document.body.classList.toggle('w-mini',on&&state.mini);
  document.body.classList.toggle('w-two',on&&state.two);
  const tabs=$('notes-detail-tabs');
  if(on&&tabs.parentElement!==$('notes-panel-header'))$('notes-panel-header').prepend(tabs);
  if(!on&&tabs.parentElement===$('notes-panel-header'))$('notes-panel-controls').before(tabs);
  if(on!==previous){
   previous=on;document.body.classList.toggle('w206',on);
   for(const id of ['w-header','w-shortcuts','w-sidebar-bottom','w-more'])$(id).hidden=!on;
   if(!on){toolbar(false);$('w-layout').hidden=true;$('w-tabs').hidden=true;document.body.classList.remove('w-expanded');}
   const decorations=[['#notes-view-list','list','清單'],['#notes-view-cards','card','卡片'],['#notes-view-grid','grid','儲存格'],['[popovertarget=notes-view-actions]','view','檢視'],['[popovertarget=notes-sheet-options]','settings','表格設定']];
   for(const [query,key,text] of decorations){
    const node=document.querySelector(query);
    if(!original.has(node))original.set(node,[...node.childNodes]);
    if(on)decorate(node,key,text,node.title||text);else node.replaceChildren(...original.get(node));
   }
  }
  if(!on)return;
  renderPins();
  const d=current().d;
  [...$('w-layout').firstChild.children].forEach((b,i)=>{b.classList.toggle('w-active',i===d);b.setAttribute('aria-pressed',String(i===d));});
 }
 function detail(body,record,filesStart,relatedStart,total,related,open){
  const tabs=$('w-tabs');tabs.hidden=!active();
  if(!active())return;
  if(inspected!==record.id){tab=0;inspected=record.id;}
  const nodes=[...body.children];
  const heading=$('w-heading');
  heading.replaceChildren(nodes[0]);
  const edit=nodes[0].querySelector('button:not([popovertarget])');
  if(edit?.textContent.trim()==='編輯')decorate(edit,'edit','','編輯紀錄');
  const more=nodes[0].querySelector('[popovertarget]');
  if(more)decorate(more,'more','','更多操作');
  const groups=[nodes.slice(3,filesStart),nodes.slice(relatedStart),nodes.slice(filesStart,relatedStart)];
  const panels=groups.map((group,i)=>{
   const section=el('div','w-section');section.append(...group);body.append(section);return section;
  });
  const select=index=>{
   if(gallery)(index===2?media:summary).append(gallery);
   tab=index;body.scrollTop=0;
   for(const [i,row] of files.entries()){
    if(tab===0&&i<3)preview.append(row);else panels[2].append(row);
    row.querySelector('.w-path').hidden=tab!==2;
    const name=row.querySelector('.notes-file-name');
    fileName(name,name.dataset.fullName,tab===2?70:42);
   }
   panels.forEach((p,i)=>{p.hidden=i!==tab;tabs.children[i].setAttribute('aria-pressed',String(i===tab));});
  };
  tabs.replaceChildren(...['總覽','相關資料 '+total,'檔案 '+record.fileLinks.length].map((name,i)=>button(null,name,()=>select(i))));
  const files=[...panels[2].querySelectorAll('.w-doc')],preview=el('div','w-preview');
  const date=el('small','w-updated','最後更新　'+record.updatedAt.slice(0,10));
  date.prepend(icon('cal'));
  const data=panels[0].querySelector(':scope > dl');
  if(data)data.after(date);else panels[0].prepend(date);
  const blank=panels[0].querySelector('details.notes-empty-detail');
  for(const value of [...(data?.querySelectorAll('.ad-long')||[])]){
   const label=value.previousElementSibling,section=el('section','w-group'),head=el('div','w-row');
   const text=value.querySelector('.notes-copy-value'),more=button('down','展開全文',b=>{
    const folded=text.classList.toggle('ad-clamp');decorate(b,folded?'down':'up',folded?'展開全文':'收起內容');b.setAttribute('aria-expanded',String(!folded));
   });
   text.classList.add('ad-clamp');more.classList.add('ad-toggle');
   const content=el('div','w-group-content');content.append(text,more);
   more.setAttribute('aria-expanded','false');
   head.append(button('down',label.textContent,b=>{
    content.hidden=!content.hidden;decorate(b,content.hidden?'next':'down',label.textContent);
    b.setAttribute('aria-expanded',String(!content.hidden));
   }),...value.children);
   head.firstChild.classList.add('ad-long-toggle');head.firstChild.setAttribute('aria-expanded','true');
   section.append(head,content);date.before(section);label.remove();value.remove();
   if(!data.children.length)data.remove();
   requestAnimationFrame(()=>{if(text.clientHeight)more.hidden=text.scrollHeight<=text.clientHeight+1;});
  }
  const note=panels[0].querySelector('.notes-note');
  if(note){
   const heading=note.previousElementSibling;
   const copy=heading.querySelector('button');
   const group=disclosure('foldNote','筆記',0,[note,note.nextElementSibling].filter(x=>x===note||x?.getAttribute('aria-controls')==='notes-note-content'));
   if(copy)group.firstChild.append(copy);
   const read=heading.querySelector('.ad-read-button');if(read)group.firstChild.append(read);
   heading.replaceWith(group);
  }
  const gallery=panels[0].querySelector('.notes-record-images'),summary=el('div','w-media-summary'),media=el('div','w-media-grid');
  if(files.length){
   const tabs=el('div','w-media-tabs'),images=files.filter(r=>r.dataset.media==='image');
   const filter=type=>{
    media.hidden=type===2;
    for(const row of files)row.hidden=type!==0&&(type===1)!==images.includes(row);
    Array.from(tabs.children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===type)));
   };
   ['全部','圖片 '+images.length,'檔案與資料夾 '+(files.length-images.length)].forEach((name,n)=>tabs.append(button(null,name,()=>filter(n))));
   filter(0);panels[2].prepend(tabs,media);
   if(gallery){
    const recognize=button('view','文字辨識',b=>{
     const active=Array.from(gallery.querySelectorAll('[data-file-index]')).filter(x=>!x.hidden);
     if(active.length===1)return gallery.openPhoto(+active[0].dataset.fileIndex,true);
     if(active.length)menu(b,active.map(x=>item('view',x.title,()=>gallery.openPhoto(+x.dataset.fileIndex,true))));
    });
    summary.append(recognize);
   }
   panels[0].append(disclosure('foldFiles','附件',files.length,[summary,preview],()=>select(2)));
  }
  if(related.length)panels[0].append(disclosure('foldRelated','相關資料',related.length,related.slice(0,3).map(r=>{const b=button('branch',r.title,()=>open(r.id));context.relatedBadge(b,r);return b;}),()=>select(1)));
  const link=panels[1].querySelector('.notes-overview-details');
  const shortcuts=el('div','w-row');
  if(link)shortcuts.append(button('branch','進入明細（'+total+'）',()=>link.click()));
  const quick=panels[1].querySelector(':scope > .notes-tools');
  if(quick?.children.length){
   const add=()=>button('plus','新增明細 ▾',b=>menu(b,[...quick.children].map(a=>item('plus',a.textContent,()=>a.click()))));
   quick.before(add());quick.hidden=true;shortcuts.append(add());
  }
  if(shortcuts.children.length)panels[0].append(shortcuts);
  if(blank)panels[0].append(blank);
  select(tab);
 }
 // Reuse the record form and its save/cancel boundary. The backing input
 // remains available to the classic editor and the existing form serializer.
 let chips=[],suggestions=[],pendingRepair;
 function editorTags(){
  return window.notesTableState.recordTags([...chips,...$('notes-record-tags').value.split(/[,，、;；\n\t]/)]);
 }
 function renderTags(){
  const input=$('notes-record-tags'),filter=input.value.toLocaleLowerCase().trim();
  const tags=$('w-tags'),choices=$('w-suggestions');
  tags.replaceChildren();choices.replaceChildren();
  chips.forEach((label,i)=>tags.append(button('x',label,()=>{
   chips.splice(i,1);renderTags();input.focus();
  },'移除標籤 '+label)));
  const used=new Set(chips.map(tag=>tag.toLocaleLowerCase()));
  for(const label of suggestions){
   const key=label.toLocaleLowerCase();
   if(used.has(key)||!key.includes(filter))continue;
   choices.append(button(null,label,()=>{
    chips.push(label);input.value='';renderTags();input.focus();
   }));
   if(choices.childElementCount>=5)break;
  }
 }
 function showPaths(show=true){
  $('w-direct').hidden=!show;
  $('w-link-feedback').textContent='';
  if(!show)pendingRepair=null;
  if(show)$('notes-direct-paths').focus();
 }
 function resetEditor(){
  chips=[];suggestions=[];$('ad-tags-feedback').textContent='';
  $('notes-record-save').textContent='儲存紀錄';
  $('notes-save-add').classList.remove('ad-extra');$('notes-save-add').hidden=false;
  $('notes-form-notes').querySelector(':scope > small').hidden=false;
  $('notes-form-notes').append($('notes-record-snippet'));
  $('notes-drop-mode').parentElement.firstElementChild.textContent='拖放的檔案／資料夾';
  pendingRepair=null;
  $('w-add').hidden=true;$('w-add-menu').hidden=true;
  $('w-tags').hidden=$('w-suggestions').hidden=$('w-drop').hidden=$('w-help').hidden=true;
  $('notes-pick-favorites').hidden=false;
  $('notes-record-hint').hidden=false;
  $('w-direct').hidden=false;
  $('notes-record-tags').labels[0].firstElementChild.textContent='分類標籤（逗號分隔）';
  $('notes-record-tags').placeholder='例如：重要客戶, 待跟進';
 }
 function prepareEditor(record,records){
  const input=$('notes-record-tags');
  pendingRepair=null;$('w-link-feedback').textContent='';$('ad-tags-feedback').textContent='';
  input.labels[0].firstElementChild.textContent='分類標籤';
  $('notes-form-notes').querySelector(':scope > small').hidden=true;
  $('ad-zoom').before($('notes-record-snippet'));
  chips=[...record.tags];
  const names=records.filter(r=>!r.deletedAt).flatMap(r=>r.tags||[]);
  try{
   for(const tag of JSON.parse(localStorage.getItem('bfs-tag-library')||'[]')){
    if(['global','workspace'].includes(tag.scope)&&typeof tag.name==='string')names.push(tag.name);
   }
  }catch{}
  suggestions=window.notesTableState.recordTags(names);
  input.value='';input.placeholder='輸入後按 Enter 或逗號';
  renderTags();
  $('w-add').hidden=$('w-tags').hidden=$('w-suggestions').hidden=$('w-help').hidden=$('w-drop').hidden=false;
  $('notes-record-hint').hidden=$('w-add-menu').hidden=$('notes-pick-favorites').hidden=true;
  $('w-help').setAttribute('aria-expanded','false');
  $('w-add').setAttribute('aria-expanded','false');
  $('notes-drop-mode').parentElement.firstElementChild.textContent='加入方式';
  $('notes-record-dialog').classList.toggle('w-tall',$('notes-record-fields').children.length>3);
  showPaths(false);
 }
 function initEditor({choose,paste,refreshTransfer}){
  const input=$('notes-record-tags'),label=input.closest('label');
  const box=el('div','w-tag-box'),tags=el('div','w-tag-list'),choices=el('div','w-tag-list');
  tags.id='w-tags';choices.id='w-suggestions';
  label.htmlFor=input.id;label.after(box,choices);box.append(tags,input);
  const tagFeedback=el('small','notes-hint');tagFeedback.id='ad-tags-feedback';tagFeedback.setAttribute('role','status');box.after(tagFeedback);
  input.addEventListener('input',()=>tagFeedback.textContent='');
  function commit(){
   const raw=input.value.split(/[,，、;；\n\t]/).filter(x=>x.trim());
   const next=editorTags();
   tagFeedback.textContent=next.length<chips.length+raw.length?'已略過重複或超出限制的標籤。':'';
   chips=next;input.value='';renderTags();
  }
  input.addEventListener('keydown',e=>{
   if(!active()||e.isComposing)return;
   if(e.key==='Enter'&&!e.ctrlKey||[',','，'].includes(e.key)){e.preventDefault();commit();}
   if(e.key==='Backspace'&&!input.value){e.preventDefault();chips.pop();renderTags();}
  });
  input.addEventListener('input',e=>{
   if(!active()||e.isComposing)return;
   if(/[,，、;；]/.test(input.value))commit();else renderTags();
  });
  input.addEventListener('paste',e=>{
   if(!active())return;
   const text=e.clipboardData.getData('text/plain');
   if(!text||!/[，,、;；\n\t]/.test(text))return;
   e.preventDefault();input.setRangeText(text.replace(/[\r\n]+/g,','),input.selectionStart,input.selectionEnd,'end');commit();
  });
  const help=button('help','',b=>{
   const hint=$('notes-record-hint');hint.hidden=!hint.hidden;b.setAttribute('aria-expanded',String(!hint.hidden));
  },'欄位說明');
  help.id='w-help';$('notes-record-title-label').after(help);
  const head=$('notes-record-links-heading').parentElement,menu=el('div','w-row'),drop=el('div','','拖放檔案或資料夾至此　·　Ctrl + V 貼上路徑');
  menu.id='w-add-menu';drop.id='w-drop';
  const toggle=button('plus','新增連結 ▾',()=>open(menu.hidden));toggle.id='w-add';
  function open(value){
   menu.hidden=!value;toggle.setAttribute('aria-expanded',String(value));
   if(value)$('notes-drop-transfer').hidden=false;
   else refreshTransfer();
  }
  for(const [icon,text,fn] of [
   ['file','選擇檔案',()=>choose('file')],['folder','選擇資料夾',()=>choose('folder')],
   ['clip','貼上路徑',()=>showPaths()],['star','連結收藏',fire('notes-pick-favorites')],
   ['tag','收藏標籤',()=>{$('notes-pick-favorites').click();if(!$('notes-link-tag-tab').hidden)$('notes-link-tag-tab').click();}]
  ])menu.append(button(icon,text,()=>{open(false);fn();}));
  const feedback=el('small','notes-hint');feedback.id='w-link-feedback';feedback.setAttribute('role','status');
  head.append(toggle);head.after(menu,drop,feedback);
  const path=$('notes-direct-paths'),wrap=el('div',''),add=$('notes-direct-add');
  wrap.id='w-direct';path.parentElement.before(wrap);
  wrap.append(path.parentElement,add,add.nextElementSibling);
  const cancel=button(null,'取消',()=>{path.value='';path.dispatchEvent(new Event('input'));showPaths(false);toggle.focus();});
  cancel.id='w-path-cancel';add.after(cancel);
  $('notes-record-dialog').addEventListener('paste',e=>{
   if(!active()||$('notes-form-links').hidden||e.target.closest('input,textarea,[contenteditable]'))return;
   if(e.clipboardData.files.length){
    const files=[...e.clipboardData.files].map(file=>window.renameAPI.pathForFile(file)).filter(Boolean);
    if(files.length){e.preventDefault();paste(files);}
    return;
   }
   const paths=e.clipboardData.getData('text/plain').split(/\r?\n/).map(s=>s.trim().replace(/^"|"$/g,'')).filter(Boolean);
   if(paths.length){e.preventDefault();paste(paths);}
  });
  initRecordTools(choose);
  resetEditor();
 }
 function updateLinks(total){
  $('w-drop').classList.toggle('ad-empty',total===0);
  $('notes-record-links-heading').textContent='相關檔案／資料夾';
  $('notes-record-tag-link-hint').hidden=true;
 }
 function editorFile(row,link,{sheet,action,remove,preview}){
  const path=link.path,base=window.favoritesModel.basename(path),folder=link.type==='folder';
  row.classList.add('w-doc');
  const text=el('div','w-doc-text'),actions=el('div','w-row w-file-menu');
  const full=el('details','w-path');full.append(el('summary','','完整路徑'),el('small','',path));
  const name=button(null,'',()=>action('open'),base+'\n'+path,'notes-file-name');
  fileName(name,link.label||base,60);
  const loc=button('folder',window.notesTableState.attachmentLocation(path,sheet),()=>action('show'),'開啟所在位置 · '+path,'notes-file-location');
  loc.hidden=!!config().hideLocation;
  text.append(name,loc);
  const more=button('more','',()=>{actions.hidden=!actions.hidden;more.setAttribute('aria-expanded',String(!actions.hidden));},'更多檔案操作');
  actions.hidden=true;
  const copy=async kind=>{
   try{
    await window.workspaceAPI.draftLocation(path,kind);
    $('w-link-feedback').textContent=kind==='name'?'已複製名稱':'已複製完整路徑';
   }catch(error){$('w-link-feedback').textContent=error.message;}
  };
  actions.append(button('copy','複製名稱',()=>copy('name')),button('copy','複製路徑',()=>copy('copy')),
   button('edit','重新定位',()=>{
    const input=$('notes-direct-paths');
    if(input.value.trim()){showPaths();return;}
    pendingRepair={remove,path};showPaths();input.value=path;input.select();
    $('notes-record-links-heading').textContent='請替換路徑，取消編輯可還原原連結';
   }),
   button('trash','移除連結',()=>{
    const original=[...actions.children];
    actions.replaceChildren(el('span','','只移除關聯，保留原檔。'),button(null,'取消',()=>{actions.replaceChildren(...original);more.click();}),button('trash','確認移除',remove));
   }));
  row.addEventListener('contextmenu',e=>{e.preventDefault();if(actions.hidden)more.click();more.focus();});
  row.append(icon(folder?'folder':'file'),text,folder?button('folder','',()=>action('open'),'開啟資料夾'):button('view','',preview,'預覽文件'),more,actions,full);
 }
 function fileName(node,full,limit){
  const name=full.length>limit?full.slice(0,limit-17)+'…'+full.slice(-16):full;
  const suffix=name.match(/(?:[._-]v\d+)?\.[a-zA-Z0-9]{1,8}$/)?.[0]||'';
  node.replaceChildren();
  for(const token of name.slice(0,name.length-suffix.length).split(/(?<=[_ /-])/))node.append(token,el('wbr',''));
  if(suffix)node.append(el('span','w-extension',suffix));
 }
 paths.maximize='M4 10V4h6m4 0h6v6M4 14v6h6m4 0h6v-6';
 function formSpan(sheetId,field){
  return config().tables?.[sheetId]?.spans?.[field.id]||
   (/地址|電郵|email|網址|url|路徑|長文字|詳細|說明|備註/i.test(field.label)||['longtext','relation','email','url','multiselect'].includes(field.type)?2:1);
 }
 function readText(record,label,value,edit,copy){
  const dialog=$('w-reader-dialog'),tools=el('div','w-row'),bar=el('div','w-row'),body=el('div','ad-read'),find=el('input'),hits=el('small'),font=el('small');
  let size=config().readFont||16,wrap=config().readWrap!==false,index=0;
  const paint=()=>{
   body.style.fontSize=size+'px';body.classList.toggle('ad-nowrap',!wrap);
   font.textContent=size+' px';line.setAttribute('aria-pressed',String(wrap));
  };
  const change=(delta)=>{if(delta)size=Math.min(28,Math.max(12,size+delta));else wrap=!wrap;paint();};
  const line=button(null,'換行',()=>change(0));
  const head=el('div','w-row');
  head.append(el('h2','',record.title),button('x','',()=>dialog.close(),'關閉'));
  tools.append(el('strong','',label),button(null,'A−',()=>change(-1),'縮小字體'),font,button(null,'A＋',()=>change(1),'放大字體'),line);
  if(copy)tools.append(button('copy','複製全文',()=>copy.click()));
  tools.append(button('edit','編輯',()=>{dialog.close();edit();}));
  find.type='search';find.placeholder='搜尋全文　Ctrl + F';find.setAttribute('aria-label','搜尋全文');
  hits.setAttribute('role','status');body.tabIndex=0;body.textContent=value;
  function search(step){
   if(!step){
    index=0;body.replaceChildren();body.scrollTop=0;
    const query=find.value;
    if(!query){body.textContent=value;hits.textContent='';return;}
    const expr=new RegExp(query.replace(/[.*+?^$(){}|[\]\\]/g,'\\$&'),'gi');
    let offset=0;
    for(const match of value.matchAll(expr)){
     body.append(value.slice(offset,match.index),el('mark','',match[0]));
     offset=match.index+match[0].length;
    }
    body.append(value.slice(offset));
   }
   const marks=body.querySelectorAll('mark');
   if(!marks.length){hits.textContent='找不到';return;}
   marks[index].classList.remove('here');
   index=(index+step+marks.length)%marks.length;
   marks[index].classList.add('here');marks[index].scrollIntoView({block:'center',inline:'nearest'});
   hits.textContent=(index+1)+' / '+marks.length;
  }
  find.oninput=()=>search(0);
  dialog.onkeydown=e=>{
   if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='f'){e.preventDefault();find.focus();find.select();}
   if(e.key==='Enter'&&e.target===find&&!e.isComposing){e.preventDefault();search(e.shiftKey?-1:1);}
  };
  bar.append(find,hits,button('up','',()=>search(-1),'上一個'),button('down','',()=>search(1),'下一個'));
  dialog.querySelector('.ad-main').replaceChildren(head,tools,bar,body,el('small','',value.length+' 字元　·　Esc 關閉'));
  dialog.onclose=()=>{
   if(size!==(config().readFont||16)||wrap!==(config().readWrap!==false))update({readFont:size,readWrap:wrap});
   dialog.querySelector('.ad-main').replaceChildren();dialog.onkeydown=dialog.onclose=null;
  };
  paint();dialog.showModal();body.focus();
 }
 function readButton(record,label,text,edit,copy){
  return button('maximize','',()=>readText(record,label,text,edit,copy),'放大閱讀 '+label,'ad-read-button');
 }
 function inlineClear(input,clear){
  const wrapper=input.parentElement;
  wrapper.classList.add('ad-clearable');
  const refresh=()=>clear.hidden=!input.value;
  clear.classList.add('ad-clear');decorate(clear,'x','','清除內容');
  clear.addEventListener('click',()=>{input.value='';input.dispatchEvent(new Event('input',{bubbles:true}));input.focus();});
  input.addEventListener('input',refresh);refresh();
 }
 function editorField(sheetId,field,label,input,controls){
  if(input.matches('input,select,textarea')||config().tables?.[sheetId]?.spans?.[field.id])label.classList.toggle('notes-wide',formSpan(sheetId,field)===2);
  const actions=controls.querySelector('.notes-field-buttons');
  if(!actions)return;
  const clear=actions.lastElementChild;
  if(field.type==='date')decorate(clear,'x','','清除日期');
  else if(field.type==='select'){
   actions.hidden=true;input.options[0].textContent='未設定';
  }else if(input.matches('textarea,input:not([type=checkbox])'))inlineClear(input,clear);
 }
 function editorMode(record,sheet,customer){
  const dialog=$('notes-record-dialog'),add=$('notes-save-add'),save=$('notes-record-save');
  const count=sheet.fields.length;
  dialog.style.setProperty('--ad-height',(count<=1?506:count<5?566:Math.min(708,580+(count-4)*38))+'px');
  dialog.classList.remove('ad-max');
  $('ad-size-menu').hidden=true;
  $('ad-remember').checked=config().rememberEditor!==false;
  const title=$('notes-record-title');
  if(['專案','客戶'].includes(sheet.name))$('notes-record-title-label').textContent=sheet.name+'名稱（必填）';
  $('ad-title-clear').hidden=!title.value;
  save.textContent='儲存';add.hidden=!!record;add.classList.toggle('ad-extra',!!record);
  $('ad-again').hidden=!record;
  $('ad-zoom').onclick=()=>{
   const box=el('dialog','modal ad-zoom'),area=el('textarea'),bottom=el('div','w-row'),source=$('notes-record-body');
   area.value=source.value;area.maxLength=source.maxLength;area.setAttribute('aria-label','放大筆記');
   bottom.append(el('small','','套用後仍需儲存紀錄'),button(null,'取消',()=>box.close()),button('check','套用',()=>{
    source.value=area.value;source.dispatchEvent(new Event('input',{bubbles:true}));box.close();source.focus();
   },'套用','w-primary'));
   box.append(el('h2','','放大編輯筆記'),area,bottom);
   area.before(window.productivityUI.snippetPicker(area,customer));
   document.body.append(box);box.onclose=()=>box.remove();box.showModal();area.focus();
  };
 }
 function initRecordTools(choose){
  const dialog=$('notes-record-dialog'),size=el('div','ad-popup'),title=$('notes-record-title'),again=$('notes-save-add');
  size.id='ad-size-menu';size.hidden=true;
  const resize=button('more','',()=>size.hidden=!size.hidden,'視窗選項','ad-only');
  const label=el('label'),remember=el('input');
  remember.type='checkbox';remember.id='ad-remember';label.append(remember,' 記住視窗大小');
  remember.onchange=()=>update({rememberEditor:remember.checked});
  size.append(button('reset','還原自動尺寸',()=>{
   dialog.classList.remove('ad-max','dialog-has-size');
   const values={...prefs().dialogSizes};delete values[dialog.id];window.settingsUI.update({dialogSizes:values});size.hidden=true;
  }),button('maximize','放大視窗',()=>{dialog.classList.toggle('ad-max');size.hidden=true;}),label);
  $('notes-record-close').before(resize,size);
  const clear=el('button','w-btn ad-only');clear.type='button';clear.id='ad-title-clear';title.after(clear);inlineClear(title,clear);
  const split=button('down','',()=>{again.hidden=!again.hidden;},'其他儲存選項','ad-only');
  split.id='ad-again';$('notes-record-save').after(split);
  function hide(){size.hidden=true;if(again.classList.contains('ad-extra'))again.hidden=true;}
  dialog.addEventListener('pointerdown',e=>{if(!size.contains(e.target)&&!resize.contains(e.target)&&!split.contains(e.target)&&!again.contains(e.target))hide();});
  dialog.addEventListener('keydown',e=>{if(e.key==='Escape'&&(!size.hidden||again.classList.contains('ad-extra')&&!again.hidden)){e.preventDefault();hide();}});
  dialog.addEventListener('close',hide);
  const pane=$('notes-form-notes'),hint=pane.querySelector('small'),short=el('div','w-row ad-only'),top=el('div','w-row ad-only');
  const zoom=button('maximize','',()=>{},'放大編輯');zoom.id='ad-zoom';
  top.append(el('strong','','筆記'),zoom);pane.prepend(top);
  short.append(el('small','','Ctrl + V 貼上圖片　·　最多 8 張，每張 5 MB'),button('help','',()=>hint.hidden=!hint.hidden,'圖片說明'));
  hint.before(short);
  const picks=el('div','w-row');
  picks.append(button('file','選擇檔案',()=>choose('file')),button('folder','選擇資料夾',()=>choose('folder')));
  const drop=$('w-drop');drop.replaceChildren(icon('folder'),el('strong','','拖放檔案或資料夾至此'),el('small','','Ctrl + V 貼上路徑'),picks);
 }
 window.workspace206={readButton,formSpan,editorField,editorMode,repair:()=>pendingRepair,initEditor,editorTags,prepareEditor,resetEditor,updateLinks,editorFile,showPaths,decorate,syncAppearance,attachment,unavailable,init,toolbar:fold=>toolbar(fold),active,current,refresh,config,icon,button,saveTable,detail};
})();
