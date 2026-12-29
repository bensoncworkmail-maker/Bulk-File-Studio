'use strict';
// Stable navigation keys are shared by the main renderer, the sandboxed draft
// view and IPC. Only these destinations can be requested from the draft view.
(()=>{
 const groups=[
  ['資料與筆記',['ws','draft','tags','boardday']],
  ['收藏與搜尋',['fav','track','search']],
  ['文字與檔案',['snip','prompt','zip','compare','tools']],
  ['整理與維護',['rules','repair']],
  ['系統',['home','prefs']]
 ];
 // Keep every route in the registry and pin editor. Only the default menu groups
 // omit the file-tool subpages. Explicit pins still show up in the overflow section.
 const menuGroups=groups.map(([name,keys])=>[name,keys.filter(k=>!['rules','repair'].includes(k))]).filter(([,keys])=>keys.length);
 const toolLayoutKey='bfs-file-tools-layout-v1';
 function preferredTool(storage){
  try{return JSON.parse(storage.getItem(toolLayoutKey))?.lastTab==='rules'?'rules':'tools';}
  catch{return 'tools';}
 }
 const pages={
  ws:['Stack','資料工作區','notes','stack'],draft:['NotebookPen','草稿筆記',null,'notebook'],
  tags:['Tags','標籤管理',null,'tags'],fav:['Star','我的收藏','favorites','star'],
  track:['Search','Everything 追蹤','tracking','search'],snip:['FileText','常用文字片段','snippets','file'],
  draftWindow:['ExternalLink','在獨立視窗開啟草稿',null,'openDraft'],
  calendar:['CalendarClock','提醒排程',null,'clock'],
  zip:['Archive','ZIP 工具','zip','box'],boardday:['CalendarClock','日曆／看板','planning','cal'],
  search:['Search','全域搜尋','search','search'],prompt:['WandSparkles','提示詞產生器','prompt-builder','edit'],
  compare:['GitCompare','檔案比較','file-compare','copy'],tools:['Folder','檔案工具','rename','folder'],
  rules:['Workflow','檔案整理規則','rules','branch'],repair:['Link2','批次修復路徑','repair','link'],
  home:['Home','首頁','home','grid'],prefs:['Settings','設定','settings','gear']
 };
 // Reminders are a pinnable action, separate from the planning tab.
 const shortcuts=Object.keys(pages),keys=shortcuts.filter(k=>k!=='calendar'&&k!=='draftWindow');
 const defaults=['ws','draft','fav','track','zip','snip'];
 const tabs=Object.fromEntries(shortcuts.map(k=>[k,k==='draftWindow'?'notes-open-drafts':k==='calendar'?'notes-reminders-open':pages[k][2]?'tab-'+(k==='compare'?'text-compare':pages[k][2]):k+'-page-tab']));
 const fromTab=new Map(Object.entries(tabs).map(([k,id])=>[id,k]));
 const unique=values=>[...new Set(values.filter(k=>typeof k==='string'&&Object.hasOwn(pages,k)))];
 function pins(pref={},workspace={}){
  const saved=Array.isArray(pref.nav44)?unique(pref.nav44):null;
  const custom=workspace?.pinsConfigured||workspace?.pins?.length;
  const old=custom&&Array.isArray(workspace.pins)?unique(workspace.pins.map(id=>fromTab.get(id))):null;
  // v5 only stored the six shared keys. Keep every workspace-only pin and
  // its position when importing that partial order. An empty v6 list is valid.
  let order;
  if(pref.navVersion45===1&&saved)order=saved;
  else if(saved){
   const remaining=saved.slice(),legacy=['ws','draft','fav','track','snip','calendar','tags'];
   const original=old||defaults.filter(k=>k!=='draft');
   order=unique([...original.map(k=>legacy.includes(k)?remaining.shift():k),...remaining]);
   if(!old&&saved.join(',')==='ws,draft,fav,track,snip')order=defaults.slice();
  }else order=(old||defaults).slice();
  if(pref.pin43===false)order=order.filter(k=>k!=='draft');
  else if((!custom||pref.pin43===true)&&!order.includes('draft'))order.splice(1,0,'draft');
  if(pref.pinTags44===false)order=order.filter(k=>k!=='tags');
  else if(pref.pinTags44&&!order.includes('tags'))order.push('tags');
  return order;
 }
 const config=order=>({navVersion45:1,nav44:unique(order),pin43:order.includes('draft'),pinTags44:order.includes('tags')});
 const route=k=>typeof k==='string'&&Object.hasOwn(pages,k)?pages[k][2]:null;
 const api=Object.freeze({pages,groups,menuGroups,preferredTool,toolLayoutKey,keys,shortcuts,defaults,tabs,fromTab,pins,config,route});
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 else window.studioPages=api;
})();
