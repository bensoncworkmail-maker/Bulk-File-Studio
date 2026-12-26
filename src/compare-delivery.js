'use strict';
const fs=require('./physical-fs').promises,path=require('node:path'),{randomUUID}=require('node:crypto');
const {LIMITS,entryPath,reserveName,zipNameKey,within,fingerprint}=require('./zip-update');
const source=require('./file-compare-source');
const zip=require('./zip-create');
const {assertLocalPath}=require('./offline-policy');

async function prepare(service,request,folder){
 const {token,revision,from,archive}=request;
 if(!Number.isInteger(revision)||!['left','right'].includes(from)||typeof archive!=='boolean')throw Error('請確認新版方向及格式');
 const plan=service.writable(token,revision);
 service.delivery=null;service.prepared=null;
 if(!plan.complete)throw Error('掃描不完整');
 const target=await source.inspect(folder,'folder',service.root);
 if(service.sources.some(s=>within(target.path,s.path)||s.kind==='folder'&&within(s.path,target.path)))throw Error('交付位置不可與來源重疊');
 const other=from==='left'?'right':'left',files=[],candidates=[];
 let total=0;
 for(const row of plan.rows){
  service.check();
  if(row.status===other+'-only'&&row[other]?.kind==='file'&&row.decision==='skip')candidates.push(row);
  if(row.decision!=='merge'&&row.decision!==from)continue;
  const relative=entryPath(row[other]?.relative||row[from].relative);
  const size=row.review?(await service.mergeBytes(row,row[other])).length:row[from].size;
  files.push({row,relative,size});
  total+=size||0;
 }
 if(!files.length&&!candidates.length)throw Error('此方向沒有核准變更或待核對項目');
 if(archive&&!files.length)throw Error('沒有核准變更，請選擇只匯出清單');
 if(archive&&(files.length>LIMITS.entries||total>LIMITS.total||files.some(f=>f.size>LIMITS.file)))throw Error('超過 ZIP 上限');
 const reserved=new Set();
 for await(const item of await fs.opendir(target.path)){
  service.check();reserved.add(zipNameKey(item.name));
  if(reserved.size>service.limits.entries)throw Error('輸出位置項目過多');
 }
 const names=[...(archive?['changes.zip']:[]),'changed-files.txt','delete-candidates.txt'].map(n=>reserveName(reserved,n,false));
 const items=[...files.map(f=>[f.row.review?'合併':f.row[other]?'修改':'新增',f.relative]),...candidates.map(r=>['只供人工核對',r.relative])];
 const result={token:randomUUID(),target:target.path,from,names,count:files.length,candidates:candidates.length,total:items.length};
 service.get(token,revision);
 service.delivery={...result,plan,revision,target,files,candidates,items,archive};
 return {...result,items:items.slice(0,100)};
}
function get(service,token){
 const d=service.delivery;
 if(!d||token!==d.token)throw Error('交付預覽已失效，請重新預覽交付');
 service.writable(d.plan.token,d.revision);
 return d;
}
async function apply(service,token){
 const d=get(service,token),target=d.target.path,check=()=>{service.check();get(service,token);};
 const validateRoot=async()=>{
  check();
  await service.verifyRoot(d.target);
  for(const s of service.sources)await service.verifyRoot(s);
 };
 await validateRoot();
 assertLocalPath(service.update.work);
 const work=await fs.mkdtemp(path.join(service.update.work,'delivery-'));
 try{
  const files=[],changed=[],candidates=[];
  let total=0;
  for(const {row,relative} of d.files){
   check();await service.verifyRow(row);
   const old=row[d.from==='left'?'right':'left'];
   const value=row.review?await service.mergePayload(row,old,work):row[d.from];
   if(source.same(value,old))throw Error('合併後沒有差異，請跳過並重新預覽：'+relative);
   total+=value.size;
   if(d.archive&&(value.size>LIMITS.file||total>LIMITS.total))throw Error('超過 ZIP 上限');
   files.push({name:relative,absolute:value.file,size:value.size,hash:value.hash,stat:zip.identity(await fs.lstat(value.file,{bigint:true}))});
   changed.push(relative);
  }
  for(const row of d.candidates){check();await service.verifyRow(row);candidates.push(row.relative);}
  const rows=[],texts=[changed,candidates];
  for(const relative of d.names){
   check();const stage=path.join(work,relative);
   if(relative.endsWith('.zip'))await zip.writeArchive(stage,{files},{limits:LIMITS,check,emit:(phase,current,total,name)=>service.progress({phase,current,total,name})});
   else{const lines=texts.shift();await fs.writeFile(stage,lines.length?lines.join('\r\n')+'\r\n':'',{flag:'wx',mode:0o600});}
   rows.push({id:randomUUID(),relative,stage,...await fingerprint(stage,check,service.limits.file),before:null,status:'added'});
  }
  const validate=async(row,dest)=>{
   await validateRoot();
   await source.verifyDestination(target,dest,service.root,check);
   check();
  };
  for(const row of rows)await validate(row,path.join(target,row.relative));
  const disk=await fs.statfs(target,{bigint:true});
  if(disk.bavail*disk.bsize<BigInt(rows.reduce((n,row)=>n+row.size,0)))throw Error('交付位置空間不足');
  for(const {row} of d.files)await service.verifyRow(row);
  for(const row of d.candidates)await service.verifyRow(row);
  check();
  const update=service.update;
  update.selected={target,zipPath:'差異交付'};
  update.plan={kind:'local',token,revision:0,at:service.now(),target,targetIdentity:d.target.identity,sourceRoot:'',zipPath:'差異交付',rows,validate};
  return await update.apply(token,rows.map(r=>r.id),0);
 }finally{
  service.delivery=null;service.update.plan=null;
  await fs.rm(work,{recursive:true,force:true});
 }
}
module.exports={prepare,get,apply};
