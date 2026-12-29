'use strict';
const {cleanTags}=require('./favorites-store');
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const active=r=>!r.deletedAt;
function snapshot(store,favorites){
 const data=favorites.read();
 const records=store.get().document.records.filter(r=>active(r)&&r.tags?.length).map(({id,title,tags})=>({id,title,tags}));
 const others=[];
 for(const [scope,items] of [['fav',data.items],['track',data.everythingSearches||[]]]){
  for(const item of items)if(item.tags?.length)others.push({scope,id:item.id,name:item.label||item.name||'未命名',tags:item.tags});
 }
 return {records,others};
}
// Validate every link against a fresh snapshot before changing either store.
function relink(changes,{store,favorites,tracking,notesChanged,notifyFavorites}){
 if(!Array.isArray(changes)||changes.length>50000)throw Error('標籤關聯無效');
 const {revision,document}=store.get(),data=favorites.read(),original=structuredClone(data);
 const index=new Map(),updated=new Set(),records=new Map();
 for(const [scope,items] of [['workspace',document.records.filter(active)],['fav',data.items],['track',data.everythingSearches||[]]]){
  for(const item of items)index.set(scope+'/'+item.id,item);
 }
 for(const {scope,id,before,tags} of changes){
  const item=index.get(scope+'/'+id);
  if(!item||!Array.isArray(before)||!same(before,item.tags))throw Error('標籤關聯已變更，請重新開啟標籤管理。');
  const clean=cleanTags(tags);
  if(!same(clean,tags)||clean.length>20)throw Error('請檢查標籤名稱及數量');
  item.tags=clean;
  if(scope==='workspace')records.set(id,clean);
  else{
   if(scope==='track'){item.revision++;updated.add(id);}
   else item.updatedAt=new Date().toISOString();
  }
 }
 const external=changes.some(c=>c.scope!=='workspace');
 if(external)favorites.write(data);
 let result;
 try{
  if(records.size)result=store.change(doc=>{
   for(const item of doc.records)if(records.has(item.id)){
    item.tags=records.get(item.id);item.version++;item.updatedAt=new Date().toISOString();
   }
  },revision,{operation:'管理標籤'});
 }catch(e){
  if(external)favorites.write(original);
  throw e;
 }
 if(result)notesChanged(result);
 for(const id of updated)tracking.cache.delete(id);
 if(external)notifyFavorites();
 return true;
}
module.exports={snapshot,relink};
