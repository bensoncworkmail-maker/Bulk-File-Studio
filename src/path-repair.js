'use strict';
const path=require('node:path'),fs=require('node:fs/promises'),crypto=require('node:crypto'),{inspectPath}=require('./favorites-store');
const {locationPath}=require('./notes-location-links'),{withIntranetPaths}=require('./intranet-path');
const windows=value=>typeof value==='string'&&/^(?:[a-z]:[\\/]|[\\/]{2})/i.test(value);
const flavor=value=>windows(value)?path.win32:path;
const key=value=>windows(value)?path.win32.normalize(value).toLowerCase():path.normalize(value);
function roots(from,to){from=locationPath(from);to=locationPath(to);if(windows(from)!==windows(to))throw new Error('新舊位置必須使用相同系統的完整路徑');if(key(from)===key(to))throw new Error('新舊根路徑相同');return {from,to};}
function translate(value,from,to){
 if(typeof value!=='string'||windows(value)!==windows(from))return null;
 const p=flavor(from);if(!p.isAbsolute(value))return null;
 const relative=p.relative(p.normalize(from),p.normalize(value));
 if(relative==='..'||relative.startsWith('..'+p.sep)||p.isAbsolute(relative))return null;
 return p.resolve(to,relative);
}
function* repairLocations(favorites,document){
 for(const item of favorites.items)yield {scope:'favorite',id:item.id,index:0,source:item.path,type:item.type,label:item.label||flavor(item.path).basename(item.path)};
 const fields=new Map(document.sheets.filter(sheet=>!sheet.deletedAt).map(sheet=>[
  sheet.id,sheet.fields.filter(field=>['text','longtext'].includes(field.type))
 ]));
 for(const record of document.records){
  if(record.deletedAt||!fields.has(record.sheetId))continue;
  for(const [index,link] of record.fileLinks.entries())yield {scope:'link',id:record.id,index,source:link.path,type:link.type,label:record.title};
  for(const field of fields.get(record.sheetId)){
   const source=record.values[field.id];
   if(typeof source==='string'&&!/[\r\n]/.test(source))yield {scope:'field',id:record.id,index:0,fieldId:field.id,source,type:null,label:record.title+' ／ '+field.label};
  }
 }
}
function planRepair(favorites,document,from,to,inspect=inspectPath){
 ({from,to}=roots(from,to));if(inspect(to).type!=='folder')throw new Error('新根路徑必須是資料夾');const rows=[];
 for(const link of repairLocations(favorites,document)){
  const {scope,id,index,fieldId,source,type}=link,destination=translate(source,from,to);
  if(destination===null)continue;
  const row={...link,key:scope+':'+id+':'+(fieldId||index),destination};
  try{locationPath(destination);const target=inspect(destination);if(type&&target.type!==type)throw new Error('新位置類型與原連結不同');row.target=target;row.ready=true;}catch(error){row.ready=false;row.error=error.message;}
  rows.push(row);
 }
 return rows;
}

async function suggestLocations(favorites,document,attachments,query='',filters={}){
 if(typeof query!=='string'||query.length>300)throw Error('路徑搜尋最多 300 個字');
 const {type='',source=''}=filters||{};
 if(!['','folder','file','image'].includes(type)||!['','favorite','link','field','draft'].includes(source))throw Error('位置篩選無效');
 const term=query.trim().toLocaleLowerCase(),candidates=new Map(),maxChecks=320,maxResults=100;
 let truncated=false;
 function* references(){
  for(const source of attachments)yield {source,scope:'draft',label:'草稿附件'};
  yield* repairLocations(favorites,document);
 }
 for(const entry of references()){
  if(source&&entry.scope!==source)continue;
  let filename;
  try{filename=locationPath(entry.source);}catch{continue;}
  if(!path.isAbsolute(filename)||/^[\\/]{2}/.test(filename))continue;
  if(term&&!(filename+' '+entry.label).toLocaleLowerCase().includes(term))continue;
  const id=key(filename);
  const previous=candidates.get(id);
  if(previous){previous.sources.add(entry.scope);continue;}
  if(candidates.size>=maxChecks){truncated=true;break;}
  candidates.set(id,{filename,label:entry.label,sources:new Set([entry.scope])});
 }
 const checked=new Map();
 function localStat(filename){
  if(!checked.has(filename))checked.set(filename,(async()=>{
   const parent=path.dirname(filename);
   if(parent!==filename&&!(await localStat(parent))?.isDirectory())return null;
   const stat=await fs.lstat(filename);
   return stat.isSymbolicLink()?null:stat;
  })().catch(()=>null));
  return checked.get(filename);
 }
 const rows=[],queue=[...candidates.values()];
 for(let start=0;start<queue.length;start+=12){
  const results=await Promise.all(queue.slice(start,start+12).map(async entry=>{
   const stat=await localStat(entry.filename);
   if(!stat?.isFile()&&!stat?.isDirectory())return null;
   const folder=stat.isDirectory();
   const kind=folder?'folder':/\.(?:png|jpe?g|gif|webp|heic|ico|tiff?|svg|bmp|avif)$/i.test(entry.filename)?'image':'file';
   if(type&&kind!==type)return null;
   return {path:entry.filename,root:folder?entry.filename:path.dirname(entry.filename),type:kind,label:entry.label,sources:[...entry.sources]};
  }));
  rows.push(...results.filter(Boolean));
  if(rows.length>=maxResults){truncated||=rows.length>maxResults||start+12<queue.length;break;}
 }
 return {rows:rows.slice(0,maxResults),truncated};
}
class PathRepair{
 constructor(profile){this.profile=profile;this.pending=null;this.request=0;}
 locations(query,filters){
  const workspace=this.profile.notes();
  return suggestLocations(this.profile.favorites.read(),workspace.get().document,workspace.draftAttachmentPaths(),query,filters);
 }
 preview(from,to){
  this.pending=null;const request=++this.request,root=roots(from,to);
  return withIntranetPaths([root.to],()=>{
   if(request!==this.request)throw new Error('路徑修復來源已變更，請重新預覽');
   const state=this.profile.notes().get(),rows=planRepair(this.profile.favorites.read(),state.document,root.from,root.to),token=crypto.randomUUID();
   this.pending={token,rows,signature:this.profile.signature(),expires:this.profile.now()+600000};return {token,rows};
  });
 }
 apply(token,keys,ui){
  const pending=this.pending;this.pending=null;
  if(!pending||pending.token!==token||pending.expires<this.profile.now()||pending.signature!==this.profile.signature())throw new Error('修復預覽過期或資料已變更，請重新預覽');
  if(!Array.isArray(keys)||!keys.length||new Set(keys).size!==keys.length)throw new Error('請選取修復項目');
  const rows=pending.rows.filter(row=>keys.includes(row.key));if(rows.length!==keys.length||rows.some(row=>!row.ready))throw new Error('選取的修復項目無效');
  return withIntranetPaths(rows.map(row=>row.destination),()=>{
   if(pending.expires<this.profile.now()||pending.signature!==this.profile.signature())throw new Error('修復預覽過期或資料已變更，請重新預覽');
   for(const row of rows){const actual=inspectPath(row.destination);if(JSON.stringify(actual)!==JSON.stringify(row.target))throw new Error('新位置已變更，請重新預覽');}
   const favorites=this.profile.favorites.read(),now=new Date(this.profile.now()).toISOString();
   for(const row of rows.filter(row=>row.scope==='favorite'))Object.assign(favorites.items.find(item=>item.id===row.id),{path:row.destination,identity:row.target.identity,updatedAt:now});
   if(new Set(favorites.items.map(item=>key(item.path))).size!==favorites.items.length)throw new Error('修復後收藏位置重複，請調整選取範圍');
   const backup=this.profile.backup(ui,'路徑修復前自動備份');
   const result=this.profile.transaction(doc=>{
    const changed=new Set();
    for(const row of rows.filter(row=>row.scope!=='favorite')){const record=doc.records.find(record=>record.id===row.id);if(row.scope==='link')record.fileLinks[row.index].path=row.destination;else record.values[row.fieldId]=row.destination;changed.add(record);}
    for(const record of changed){record.updatedAt=now;record.version++;}
    this.profile.favorites.write(favorites);return {updated:rows.length};
   });
   return {updated:rows.length,revision:result.revision,backup};
  });
 }
}
module.exports={PathRepair,planRepair,translate};
