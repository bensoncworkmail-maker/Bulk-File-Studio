'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto');
const {inspectPath,cleanTags,sameIdentity}=require('./favorites-store');
const {assertLocalPath}=require('./offline-policy');
const {locationPath,inspectIntranetLocation}=require('./notes-location-links');
const {isUNC}=require('./intranet-path');
const W=require('./workflow-model');
const RULE_LIMIT=5000,CONFLICT_LIMIT=1000;
const modifiedDate=new Intl.DateTimeFormat('sv-SE');

async function collectRuleSources(inputs,fileOnly=[],limit=RULE_LIMIT){
 if(!Array.isArray(inputs)||!inputs.length||inputs.length>limit)throw Error('請加入 1–'+limit.toLocaleString('en-US')+' 個來源位置');
 if(!Array.isArray(fileOnly)||fileOnly.length>inputs.length)throw Error('搜尋來源無效');
 const paths=new Set(inputs.map(locationPath)),indexed=new Set(fileOnly.map(locationPath));
 if([...indexed].some(filepath=>!paths.has(filepath)))throw Error('搜尋來源無效');
 const expanded=new Map();
 const add=filepath=>{
  const key=process.platform==='win32'?filepath.toLowerCase():filepath;
  if(!expanded.has(key))expanded.set(key,filepath);
  if(expanded.size>limit)throw Error('來源包含超過 '+limit.toLocaleString('en-US')+' 個不同檔案。請縮小範圍或分批加入檔案。');
 };
 for(const filepath of paths){
  if(indexed.has(filepath)){add(filepath);continue;}
  let folder;
  try{
   folder=isUNC(filepath)?(await inspectIntranetLocation(filepath)).type==='folder':
    (await fs.lstat(assertLocalPath(filepath))).isDirectory();
  }catch(error){
   // A missing or unreadable source remains visible in the preview as a failed row.
   add(filepath);continue;
  }
  if(!folder){add(filepath);continue;}
  const directory=await fs.opendir(filepath);
  for await(const child of directory)if(child.isFile())add(path.join(filepath,child.name));
 }
 return [...expanded.values()];
}
const pathKey=filepath=>process.platform==='win32'?filepath.toLowerCase():filepath;
const calendarDay=date=>Date.parse(date+'T00:00:00Z')/86400000;
const todayIndex=(now=Date.now())=>calendarDay(modifiedDate.format(now));
const destinationFor=(rule,source)=>path.join(rule.folder||path.dirname(source),rule.prefix+path.basename(source));
function fileFacts(source,file,today){
 const date=modifiedDate.format(file.modifiedMs),extension=path.extname(source),folder=path.dirname(source);
 const ageDays=today-calendarDay(date);
 return {name:path.basename(source),stem:path.basename(source,extension),extension:extension.slice(1).toLowerCase(),
  date,ageDays:ageDays>=0?ageDays:'',size:file.size,folder,path:source};
}
const prepareRule=rule=>W.prepare(rule.conditions||W.legacyRule(rule));

async function scanRuleConflicts(paths,rules){
 const prepared=rules.map(rule=>({rule,match:prepareRule(rule)})),today=todayIndex(),rows=[];
 for(const [index,source] of paths.entries()){
  if(index&&index%50===0)await new Promise(setImmediate);
  const row={source,name:path.basename(source),matched:0,conflict:false};
  try{
   const file=inspectPath(source);
   if(file.type!=='file')throw Error('只比對一般檔案');
   const facts=fileFacts(source,file,today),destinations=new Set();
   for(const {rule,match} of prepared)if(match(facts,false)){
    destinations.add(pathKey(destinationFor(rule,source)));row.matched++;
   }
   rows.push({...row,conflict:destinations.size>1,facts});
  }catch(error){rows.push({...row,error:error.message});}
 }
 return rows;
}
function explainRuleConflicts(row,rules){
 if(!row?.facts)throw Error('這個來源沒有可比對的檔案資料');
 return rules.map(rule=>({name:rule.name,destination:destinationFor(rule,row.source),explanation:prepareRule(rule)(row.facts)}));
}

class FileRules{
 constructor({store,favorites,now=Date.now}){Object.assign(this,{store,favorites,now});this.pending=null;this.revision=0;}
 async preview(ruleId,paths){
  this.pending=null;
  const revision=++this.revision;
  const rule=this.store.get().rules.find(value=>value.id===ruleId);
  if(!rule)throw Error('整理規則已移除');
  if(!Array.isArray(paths)||paths.length>RULE_LIMIT||new Set(paths).size!==paths.length)throw Error('請選擇 1–5,000 個檔案');
  const matches=prepareRule(rule),today=todayIndex(this.now());
  const rows=[];
  for(const [index,source] of paths.entries()){
   if(index&&index%50===0){
    await new Promise(setImmediate);
    if(revision!==this.revision)throw Error('整理來源已變更，請重新預覽');
   }
   const row={source,name:path.basename(source)};
   try{
    const file=inspectPath(source);
    if(file.type!=='file')throw Error('整理規則只處理一般檔案');
    if(!matches(fileFacts(source,file,today),false)){rows.push({...row,matched:false});continue;}
    const destination=destinationFor(rule,source);
    assertLocalPath(destination);
    rows.push({...row,matched:true,destination,tags:rule.tags,expected:file});
   }catch(error){rows.push({...row,matched:false,error:error.message});}
  }
  if(JSON.stringify(this.store.get().rules.find(item=>item.id===ruleId))!==JSON.stringify(rule))throw Error('規則已變更，請重新預覽');
  const token=crypto.randomUUID();
  this.pending={token,rule,rows,expires:this.now()+600000};
  return {token,rule,rows:rows.map(({expected,...row})=>row)};
 }
 invalidate(){this.revision++;this.pending=null;}
 selected(token,paths){
  const pending=this.pending;
  if(!pending||pending.token!==token||pending.expires<this.now()||JSON.stringify(this.store.get().rules.find(value=>value.id===pending.rule.id))!==JSON.stringify(pending.rule))throw Error('整理預覽過期或規則已變更');
  if(pending.rows.some(row=>row.error))throw Error('來源不完整，請排除錯誤後重新預覽');
  if(!Array.isArray(paths)||!paths.length||paths.length>RULE_LIMIT)throw Error('請選擇建議項目');
  const selected=new Set(paths);
  if(selected.size!==paths.length)throw Error('請選擇建議項目');
  const rows=pending.rows.filter(row=>row.matched&&selected.has(row.source));
  if(rows.length!==paths.length)throw Error('建議項目無效');
  for(const row of rows)if(JSON.stringify(inspectPath(row.source))!==JSON.stringify(row.expected))throw Error('來源已變更，請重新預覽');
  return {rule:pending.rule,rows};
 }
 tag(token,paths){
  const {rule,rows}=this.selected(token,paths);
  if(!rule.tags.length)throw Error('此規則沒有標籤');
  const items=new Map(this.favorites.read().items.map(item=>[pathKey(item.path),item]));
  for(const row of rows){
   const item=items.get(pathKey(row.source));
   if(!item)continue;
   if(!sameIdentity(item.identity,row.expected.identity)||item.type!=='file')throw Error('現有收藏位置已被替換，請先重新連結');
   cleanTags([...item.tags,...rule.tags]);
  }
  const result=this.favorites.addPaths(rows.map(row=>row.source),rule.tags);
  this.pending=null;
  return result;
 }
}
module.exports={FileRules,collectRuleSources,scanRuleConflicts,explainRuleConflicts,RULE_LIMIT,CONFLICT_LIMIT};
