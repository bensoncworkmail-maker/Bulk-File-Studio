'use strict';
(()=>{
 const columns={source:['name','size','modified'],target:['name','size','modified'],compare:['name','status','size','destination']};
 const dimensions={source:{min:100,max:650,initial:180},target:{min:100,max:650,initial:180},compare:{min:110,max:750,initial:300},split:{min:30,max:70,initial:50},
  'batch-split':{min:40,max:72,initial:64},
  'batch-paths':{min:44,max:350,initial:60},
  'batch-tracking':{min:100,max:750,initial:200},
  'batch-sources':{min:100,max:750,initial:180},
  'batch-target':{min:130,max:750,initial:355},
  'batch-preview':{min:100,max:750,initial:240},
  'batch-result':{min:100,max:750,initial:240},
  'create-profile':{min:40,max:360,initial:72,auto:true},
  'create-split':{min:36,max:76,initial:62},
  'create-source':{min:64,max:650,initial:176},
  'create-rule-split':{min:27,max:73,initial:50},
  'create-include':{min:64,max:440,initial:104},
  'create-exclude':{min:64,max:440,initial:104},
  'create-output':{min:75,max:550,initial:185,auto:true},
  'create-preview':{min:96,max:750,initial:290},
  'create-result':{min:48,max:450,initial:90,auto:true}
 };
 function dimension(key,value){
  const {min,max,initial}=dimensions[key];
  return Number.isFinite(value)?Math.round(Math.min(max,Math.max(min,value))):initial;
 }
 function normalize(input){const out={sorts:{},expanded:[],expandAll:false,layout:{}};for(const [kind,keys]of Object.entries(columns)){const sort=input?.sorts?.[kind];out.sorts[kind]={key:keys.includes(sort?.key)?sort.key:kind==='source'?'modified':'name',direction:sort?.direction==='desc'||(kind==='source'&&!keys.includes(sort?.key))?'desc':'asc'};}out.expanded=Array.isArray(input?.expanded)?[...new Set(input.expanded.filter(p=>typeof p==='string'&&p.length<=1000&&!/[\x00-\x1f]/.test(p)))].slice(0,5000):[];out.expandAll=input?.expandAll===true;
  for(const [key,{auto}] of Object.entries(dimensions)){
   const value=input?.layout?.[key];
   out.layout[key]=auto&&!Number.isFinite(value)?null:dimension(key,value);
  }
  return out;
 }
 const text=(a,b)=>String(a||'').localeCompare(String(b||''),'zh-Hant',{numeric:true});
 function compare(sort,a,b){const key=sort.key,direction=sort.direction==='desc'?-1:1;return direction*(key==='size'?(Number(a[key])||0)-(Number(b[key])||0):text(a[key],b[key]))||text(a.name,b.name);}
 function browserRows(rows,sort){return [...rows].sort((a,b)=>compare(sort,a,b));}
 const api={columns,dimensions,dimension,normalize,compare,browserRows};if(typeof module!=='undefined'&&module.exports)module.exports=api;else globalThis.zipUpdateView=api;
})();
