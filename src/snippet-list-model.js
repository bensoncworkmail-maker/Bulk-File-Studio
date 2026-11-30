'use strict';
(() => {
 const DEFAULTS=Object.freeze({snippetSort:'name-asc',snippetFrequent:true,snippetFrequentLimit:5,snippetFrequentMinUses:2});
 const choices={snippetSort:['name-asc','name-desc','recent','frequent'],snippetFrequent:[true,false],snippetFrequentLimit:[5,10,20],snippetFrequentMinUses:[1,2,3,5]};
 const FREQUENT='\0frequent';
 const names=new Intl.Collator('zh-Hant',{numeric:true});
 function preference(key,value){return choices[key].includes(value)?value:DEFAULTS[key];}
 function categoryLabel(key){return key===FREQUENT?'常用（自動）':key||'未分類';}
 function categoryOrder(a,b){
  if(a===b)return 0;
  if(a===FREQUENT||b===FREQUENT)return a===FREQUENT?-1:1;
  return a&&b?names.compare(a,b):Number(!a)-Number(!b);
 }
 function group(items,usage={},prefs={},showFrequent=true){
  const {snippetSort, snippetFrequent, snippetFrequentLimit, snippetFrequentMinUses}={...DEFAULTS,...prefs};
  const nameOrder=(a,b)=>names.compare(a.name,b.name);
  const recentOrder=(a,b)=>(usage[b.id]?.at||0)-(usage[a.id]?.at||0)||nameOrder(a,b);
  const usageOrder=(a,b)=>(usage[b.id]?.count||0)-(usage[a.id]?.count||0)||recentOrder(a,b);
  const order={recent:recentOrder,frequent:usageOrder,'name-desc':(a,b)=>nameOrder(b,a)}[snippetSort]||nameOrder;
  const rows=[...items].sort((a,b)=>categoryOrder(a.category,b.category)||order(a,b));
  const groups=new Map();
  if(showFrequent&&snippetFrequent){
   const frequent=rows.filter(item=>(usage[item.id]?.count||0)>=snippetFrequentMinUses).sort(usageOrder).slice(0,snippetFrequentLimit);
   if(frequent.length)groups.set(FREQUENT,frequent);
  }
  for(const item of rows){
   if(!groups.has(item.category))groups.set(item.category,[]);
   groups.get(item.category).push(item);
  }
  return groups;
 }
 const api={DEFAULTS,FREQUENT,preference,categoryLabel,categoryOrder,group};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else globalThis.studioSnippetList=api;
})();
