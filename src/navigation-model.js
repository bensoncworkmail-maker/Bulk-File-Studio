'use strict';
(()=>{
 const {pages:toolPages}=typeof module!=='undefined'&&module.exports?require('./toolbox-model'):window.toolboxModel;
 const PAGES=Object.freeze({home:'首頁',notes:'資料工作區',favorites:'我的收藏',tracking:'Everything 追蹤',planning:'日曆／看板',snippets:'常用文字片段',worksets:'工作集',zip:'ZIP 更新助手',rename:'檔案工具',search:'全域搜尋',logs:'查看紀錄',productivity:'工具箱',...toolPages});
 const ORDER=Object.freeze(Object.keys(PAGES)),COLLAPSED=Object.freeze(['worksets','zip','rename','search','logs','productivity',...Object.keys(toolPages)]);
 function normalize(value){const object=value&&typeof value==='object'&&!Array.isArray(value)?value:{},known=key=>Object.hasOwn(PAGES,key),order=Array.isArray(object.order)?object.order.filter(known):[];const collapsed=Array.isArray(object.collapsed)?object.collapsed.filter(known):[...COLLAPSED];
  // Saved layouts from earlier versions contain every original destination.
  const hasSavedOrder=ORDER.filter(key=>!Object.hasOwn(toolPages,key)).every(key=>order.includes(key));
  if(hasSavedOrder)for(const key of Object.keys(toolPages))if(!order.includes(key))collapsed.push(key);
  return {order:[...new Set([...order,...ORDER])],collapsed:[...new Set(collapsed)]};
 }
 const api={PAGES,ORDER,COLLAPSED,normalize};if(typeof module!=='undefined'&&module.exports)module.exports=api;else window.studioNavigationModel=api;
})();
