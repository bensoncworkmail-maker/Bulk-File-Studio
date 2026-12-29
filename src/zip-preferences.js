'use strict';
(()=>{
 const filters=['changes','all','added','changed','same','blocked','checked','unreviewed'];
 const modes=['各工作原有位置','統一資料夾','統一位置／依工作分資料夾'];
 const defaults={filter:'changes',strategy:'fixed',retain:true,remember:true,selectOutputs:true,autoOpen:false,delay:true,
  cache:true,limit:5,position:true,auto:true,collapse:true,icons:true,motion:'system',rememberLayout:true,
  rememberSort:true,rememberColumns:true,rememberSidebar:true,rememberSetup:true};
 function policy(pref,override){
  const value=override??(pref.options.remember?pref.output:null);
  if(!value||![1,2].includes(value.mode))return {mode:0,path:''};
  return {mode:value.mode,path:typeof value.path==='string'?value.path:''};
 }
 function filter(pref,id,existing){
  const o=pref.options;
  const candidate=existing&&o.retain?existing:o.strategy==='job'&&id?pref.filters?.[id]:o.strategy==='last'?pref.lastFilter:null;
  return [candidate,o.filter,'changes'].find(x=>filters.includes(x));
 }
 function stage(ms){return ms<300?0:ms<800?1:ms<2000?2:ms<5000?3:4;}
 // No token, content, password, selection or review can enter a display snapshot.
 function snapshots(){
  const map=new Map();
  const key=j=>JSON.stringify([j.id,j.source,j.target,j.mask,j.rank,j.type,j.root,j.skip,j.track,j.cmd]);
  return {
   clear:()=>map.clear(),
   read(j){const k=key(j),v=map.get(k);if(v){map.delete(k);map.set(k,v);}return v;},
   put(j,plan,limit){
    const k=key(j);map.delete(k);
    if(!limit)return;
    map.set(k,{zip:plan.zipPath,total:plan.rows.length,rows:plan.rows.slice(0,100).map(({relative,status,size,targetSize})=>({relative,status,size,...(targetSize!=null?{targetSize}:{})}))});
    while(map.size>Math.max(1,Math.min(10,Number(limit)||5)))map.delete(map.keys().next().value);
   }
  };
 }
 function summary(rows){
  const good=rows.filter(r=>r.state==='成功'),sum=key=>good.reduce((n,r)=>n+(r[key]||0),0);
  return {count:sum('count'),size:sum('size'),raw:sum('raw'),files:good.map(r=>r.path)};
 }
 function settings({pref,dialog,button,make,command,onSave}){
  const d=dialog('ZIP 工具設定'),o={...pref.options,linked:!!pref.linked},out=policy(pref,pref.output);
  let grid;
  function group(title){
   const box=make('fieldset','zu-group');grid=make('div','zj-fields');
   box.append(make('legend','',title),grid);d.body.append(box);
  }
  function field(key,label,choices){
   const wrap=make('label',choices?'':'zj-check'),el=make(choices?'select':'input');el.name=key;
   if(choices){
    for(const [v,name] of Object.entries(choices))el.add(new Option(name,v));
    el.value=String(o[key]);wrap.append(label,el);
   }else{el.type='checkbox';el.checked=o[key];wrap.append(el,label);}
   el.onchange=()=>o[key]=choices?el.value:el.checked;grid.append(wrap);return el;
  }
  group('比較更新');
  field('strategy','開啟工作時的篩選',{fixed:'固定預設篩選',last:'記住上次使用的篩選',job:'每個工作獨立記住'});
  field('filter','預設篩選',Object.fromEntries([...document.getElementById('zip-update-filter').options].map(a=>[a.value,a.textContent])));
  field('retain','重新比較保留目前篩選');field('position','保留工作閱讀位置');
  field('auto','新工作自動比較最新 ZIP');field('collapse','新工作比較後收合位置');field('rememberSetup','記住位置面板展開狀態');
  group('批次建立 ZIP');
  field('remember','記住輸出方式及位置');field('selectOutputs','開啟輸出位置時選取本次成果');field('autoOpen','完成後開啟共同位置');
  o.outputMode=out.mode;
  const mode=field('outputMode','預設輸出方式',modes),pick=button('選擇資料夾','folder',async()=>{
   try{const v=await command('job-folder');if(v){out.path=v;update();}}catch(e){d.error.textContent=e.message;}
  });
  const path=make('small','zj-wide');
  const update=()=>{pick.disabled=mode.value==='0';path.textContent=pick.disabled?'批次群組優先採用已儲存的位置。':out.path||'請選擇輸出資料夾';};
  mode.addEventListener('change',update);grid.append(pick,path);update();
  group('顯示及效能');
  field('delay','延遲顯示載入提示');field('cache','暫存最近工作結果');
  field('limit','快取工作數量',{1:'1',3:'3',5:'5',10:'10'});field('motion','減少動畫',{system:'跟隨系統',reduce:'減少動畫'});
  grid.append(make('small','zj-wide','每次開啟都會重新驗證。快取只供閱讀，驗證完成後才可套用。'));
  group('操作及外觀');
  field('icons','顯示系統檔案圖示');field('linked','單擊比較列同步勾選');
  field('rememberLayout','記住檢視方式及密度');field('rememberSort','記住排序方式');
  field('rememberColumns','記住欄位寬度');field('rememberSidebar','記住側欄寬度');
  grid.append(button('還原側欄寬度','reset',()=>{pref.width=248;onSave();}),button('展開所有分類','list',()=>{pref.closed=[];onSave();}));
  d.foot.append(button('取消','',()=>d.close()),button('儲存設定','save',async()=>{
   out.mode=Number(mode.value);
   if(out.mode&&o.remember){
    try{await command('job-check-target',out.path);}catch{d.error.textContent='請重新選擇有效的輸出資料夾。';return;}
   }
   pref.output=out;pref.linked=o.linked;delete o.outputMode;delete o.linked;
   pref.options=o;onSave();d.close();
  },'primary'));
 }
 function risk(rows,target,job=''){
  const kinds=new Set();
  for(const {relative} of rows){
   if(/\.(dart|arb)$|(^|\/)pubspec\.yaml$/i.test(relative))kinds.add('Flutter');
   if(/\.(cs|csproj)$/i.test(relative))kinds.add('API');
   if(/\.(sql|pks|pkb)$/i.test(relative))kinds.add('DB');
  }
  const identify=s=>/(^|[\\/\s_-])(db|database|sql)([\\/\s_-]|$)/i.test(s)?'DB':/front[_ -]?end|flutter/i.test(s)?'Flutter':/api([\\/\s_-]|$)/i.test(s)?'API':'';
  const expected=identify(target)||identify(job);
  return expected&&kinds.size===1&&!kinds.has(expected)?'ZIP 內容屬於 '+[...kinds][0]+'，與 '+expected+' 目標可能不符。':'';
 }
 function rootGroups(roots,target=''){
  const leaf=target.replace(/[\\/]+$/,'').split(/[\\/]/).pop().toLowerCase();
  const cmp=new Intl.Collator('zh-Hant',{numeric:true,sensitivity:'base'});
  const sorted=Array.from(new Set(roots),value=>({value,parts:value.split('/')}));
  sorted.sort((a,b)=>{
   for(let i=0;i<Math.min(a.parts.length,b.parts.length);i++){
    const order=cmp.compare(a.parts[i],b.parts[i]);
    if(order)return order;
   }
   return a.parts.length-b.parts.length||a.value.localeCompare(b.value);
  });
  const groups=[['建議來源',[]],['第一層',[]],['其他目錄',[]]];
  for(const {value,parts} of sorted){
   const top=parts.length===1;
   groups[top&&leaf===value.toLowerCase()?0:top?1:2][1].push(value);
  }
  return groups.filter(([,values])=>values.length);
 }
 const api={rootGroups,risk,filters,modes,defaults,filter,stage,settings,snapshots,policy,summary};
 if(typeof module!=='undefined')module.exports=api;else window.zipPreferences=api;
})();
