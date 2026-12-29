'use strict';
(()=>{
 const toolbox=typeof module!=='undefined'&&module.exports?require('./toolbox-model'):window.toolboxModel;
 const PAGES=Object.freeze({home:'首頁',notes:'資料工作區',favorites:'我的收藏',tracking:'Everything 追蹤',planning:'日曆／看板',snippets:'常用文字片段','prompt-builder':'提示詞產生器',zip:'ZIP 工具','text-compare':'檔案比較',rename:'檔案工具',search:'全域搜尋',...toolbox.pages});
 const MORE='more';
 const ORDER=Object.freeze(Object.keys(PAGES)),COLLAPSED=Object.freeze(['prompt-builder','zip','text-compare','rename','search',...Object.keys(toolbox.pages)]);
 const HINTS=Object.freeze({
  home:'接續最近工作、收藏與常用功能',
  notes:'管理資料表、主檔與工作紀錄',
  favorites:'查看標籤、收藏位置與紀錄',
  tracking:'查看 Everything 儲存的搜尋',
  planning:'查看日曆、看板與提醒',
  snippets:'管理常用文字和貼上快捷鍵',
  'prompt-builder':'編輯開發提示詞、管理範本與交付指令',
  zip:'比較、建立與批次解壓 ZIP',
  'text-compare':'資料夾／檔案、ZIP 更新及文字差異比較',
  rename:'批次改名、搬移檔案與整理規則',
  search:'搜尋紀錄、收藏和檔案位置',
  ...Object.fromEntries(toolbox.primary.map(item=>[item.id,item.hint]))
 });
 const normalizeTarget=value=>['productivity','worksets'].includes(value)?MORE:value;
 function normalize(value){
  const object=value&&typeof value==='object'&&!Array.isArray(value)?value:{};
  const known=key=>Object.hasOwn(PAGES,key);
  const order=Array.isArray(object.order)?object.order.filter(known):[];
  const collapsed=Array.isArray(object.collapsed)?object.collapsed.filter(known):[...COLLAPSED];
  // Older saved layouts include all original pages and omit tools added later.
  const toolPages=['prompt-builder','text-compare',...Object.keys(toolbox.pages)];
  const hasSavedOrder=ORDER.filter(key=>!toolPages.includes(key)).every(key=>order.includes(key));
  if(hasSavedOrder)for(const key of toolPages)if(!order.includes(key))collapsed.push(key);
  return {order:[...new Set([...order,...ORDER])],collapsed:[...new Set(collapsed)]};
 }
 const categories=Object.freeze({
  '檔案管理':['favorites','tracking','rename','rules','repair','zip','text-compare'],
  '工作':['home','notes','planning','search'],
  '開發與文字':['snippets','prompt-builder']
 });
 const api={categories,PAGES,MORE,ORDER,COLLAPSED,HINTS,normalize,normalizeTarget};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else window.studioNavigationModel=api;
})();
