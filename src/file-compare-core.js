'use strict';
const fs=require('./physical-fs'),fsp=fs.promises,path=require('node:path'),crypto=require('node:crypto');
const {assertLocalPath}=require('./offline-policy');
const {ZipUpdate,within,entryPath,zipNameKey}=require('./zip-update');
const view=require('./file-compare-view');
const source=require('./file-compare-source'),archive=require('./compare-archive');
const {readBytes,compareInWorker,maxBytes,previewBytes}=require('./text-compare-ipc');
const {compose}=require('./text-compare-merge');
const {encode,decode}=require('./text-compare-engine');
const TTL=30*60*1000,MODES=['file','folder','archive'],CHOICES=['clear','skip','left','right'];
const hash=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const {previewKind}=require('./document-preview');
const summarize=entry=>entry?{kind:entry.kind,...(entry.archive?{archived:true}:entry.kind==='file'?{previewKind:previewKind(entry.file||entry.relative)}:{}),relative:entry.relative,size:entry.size,mtime:entry.mtime,error:entry.error}:null;
function pair(left,right,kind,method='full'){
 const rows=[],make=(l,r,key)=>{
  const relative=kind==='file'&&l&&r&&l.relative!==r.relative?l.relative+' ↔ '+r.relative:l?.relative||r.relative;
  let basis,status,error='';
  if(l?.kind==='blocked'||r?.kind==='blocked'){status='blocked';error=l?.error||r?.error;}
  else if(l&&r&&l.kind!==r.kind){status='type-conflict';error='檔案與資料夾類型不同，不自動替換';}
  else if(kind==='folder'&&l&&r&&l.relative!==r.relative){status='type-conflict';error='兩側路徑大小寫或正規表示不同，請人工核對';}
  else if(!l||!r)status=l?'left-only':'right-only';
  else if(method!=='full'&&l.kind==='file'){
   status='unverified';
   if(method==='basic')basis=l.size!==r.size?'大小不同':l.mtimeNs!==r.mtimeNs?'修改時間不同':'大小與修改時間相同';
  }
  else status=l.kind==='folder'||source.same(l,r)?'same':'different';
  rows.push({id:crypto.randomUUID(),key,relative,basis,left:l||null,right:r||null,status,error,decision:'skip'});
 };
 if(kind==='file'){const l=[...left.entries.values()][0],r=[...right.entries.values()][0];if(l||r)make(l,r,'file');}
 else for(const key of new Set([...left.entries.keys(),...right.entries.keys()]))make(left.entries.get(key),right.entries.get(key),key);
 const conflicts=new Set(rows.filter(r=>['blocked','type-conflict'].includes(r.status)).map(r=>r.key));
 if(kind==='folder')for(const row of rows){let parent=path.posix.dirname(row.key);while(parent!=='.'){if(conflicts.has(parent)){row.status='blocked';row.error='上層路徑有衝突或無法驗證';break;}parent=path.posix.dirname(parent);}}
 return rows;
}
const DEFAULT_FOLDER_CONCURRENCY=8;
class FileCompare{
 constructor(root,{now=Date.now,progress=()=>{},concurrency=DEFAULT_FOLDER_CONCURRENCY,limits,localScanLimits=limits??source.LOCAL_SCAN_LIMITS}={}){
  // The shared journal must also restore large local backups after a mode change.
  const localFileLimit=limits?.file??source.LOCAL_SCAN_LIMITS.file;
  limits??=source.LIMITS;
  this.concurrency=[1,2,4,8].includes(concurrency)?concurrency:1;
  this.root=path.resolve(root);this.now=now;this.limits=limits;
  this.localScanLimits=localScanLimits;this.progress=progress;
  this.update=new ZipUpdate(path.join(root,'file-compare-updates'),{protectedRoot:root,limits:{...limits,file:localFileLimit,entries:Math.min(limits.entries,5000),archive:128*1024*1024},now,progress});
  this.update.sessionDir=this.update.work;this.stages=new Set();
  this.mode='folder';this.sources=[null,null];this.exclude='';this.output='right';this.outputFolder=null;this.plan=null;this.prepared=null;this.busy=false;this.canceled=false;
 }
 get writeLimit(){return this.mode==='archive'?this.limits.file:this.update.limits.file;}
 check(){if(this.canceled){const e=Error('操作已取消');e.code='CANCELED';throw e;}}
 async guard(task){if(this.busy||this.update.busy)throw Error('檔案比較正在執行');this.busy=true;this.canceled=false;try{return await task();}finally{this.busy=false;}}
 cancel(){if(this.busy)this.canceled=true;const result=this.update.cancel();return {requested:this.busy||result.requested};}
 invalidate(){
  for(const dir of this.stages)fsp.rm(dir,{recursive:true,force:true}).catch(()=>{}); // startup also clears stale work
  this.stages.clear();this.delivery=null;this.plan=null;this.prepared=null;this.update.plan=null;}
 assertIdle(){if(this.busy||this.update.busy)throw Error('檔案比較正在執行');}
 setMode(mode){this.assertIdle();if(!MODES.includes(mode))throw Error('無效比較模式');if(this.mode!==mode){this.mode=mode;this.output=mode==='archive'?'new':'right';this.outputFolder=null;this.sources=[null,null];this.invalidate();}return this.state();}
 async setSource(side,value){this.assertIdle();if(![0,1].includes(side))throw Error('無效來源欄位');const selected=await archive.inspect(value,this.mode,this.root);this.sources[side]=selected;this.invalidate();return this.state();}
 async replaceSources(paths){
  return this.guard(async()=>{
   if(!Array.isArray(paths)||paths.length!==2)throw Error('比較來源無效');
   const sources=await Promise.all(paths.map(v=>v===null?null:archive.inspect(v,this.mode,this.root)));
   this.sources=sources;this.invalidate();
  });
 }
 async setPair(paths){this.assertIdle();if(!Array.isArray(paths)||!paths.length||paths.length>2)throw Error('請選擇一或兩項來源');const stat=await fsp.lstat(source.safePath(paths[0],this.root));const kind=stat.isDirectory()?'folder':'file';const values=await Promise.all(paths.map(file=>source.inspect(file,kind,this.root)));if(this.mode==='archive'){this.output='right';this.outputFolder=null;}this.mode=kind;this.sources=[values[0],values[1]||null];this.invalidate();return this.state();}
 swap(){this.assertIdle();this.sources.reverse();this.outputFolder=null;if(this.mode!=='archive')this.output='right';this.invalidate();return this.state();}
 async setOutput(mode,folder){this.assertIdle();if(this.mode==='archive'&&mode!=='new'||!['left','right','new'].includes(mode))throw Error('無效輸出位置');this.outputFolder=mode==='new'?await source.inspect(folder,'folder',this.root):null;this.delivery=null;this.output=mode;this.prepared=null;return this.state();}
 state(){return {mode:this.mode,sources:this.sources.map(item=>item?{kind:item.kind,path:item.path}:null),exclude:this.exclude,output:this.output,outputFolder:this.outputFolder?.path||'',runs:this.update.history.runs.map(item=>({...item})),profiles:this.profiles(),recent:this.recent(),plan:this.plan?this.summary():null};}
 profiles(){return (Array.isArray(this.update.history.compareProfiles)?this.update.history.compareProfiles:[]).filter(x=>x&&typeof x.name==='string'&&MODES.includes(x.mode)&&Array.isArray(x.paths)&&x.paths.length===2).slice(0,50);}
 recent(){return (Array.isArray(this.update.history.compareRecent)?this.update.history.compareRecent:[]).filter(x=>x&&MODES.includes(x.mode)&&Array.isArray(x.paths)&&x.paths.length===2).slice(0,10);}
 saveProfile(name,exclude=this.exclude,prefixes){this.assertIdle();require('./zip-create').rules(exclude);if(exclude!==this.exclude)this.invalidate();this.exclude=exclude;if(typeof name!=='string'||!name.trim()||name.trim().length>80||this.sources.some(x=>!x))throw Error('請設定左右來源及範本名稱');const config={name:name.trim(),mode:this.mode,...archive.mappings(this.mode,prefixes),...(this.output!=='new'?{output:this.output}:{}),paths:this.sources.map(x=>x.path),exclude:this.exclude};const previous=this.profiles();if(previous.length>=50&&!previous.some(x=>x.name===config.name))throw Error('最多儲存 50 個範本');this.update.history.compareProfiles=[config,...previous.filter(x=>x.name!==config.name)];this.update.save();return this.state();}
 removeProfile(name){this.assertIdle();this.update.history.compareProfiles=this.profiles().filter(x=>x.name!==name);this.update.save();return this.state();}
 async restore(config){this.assertIdle();if(!config||!MODES.includes(config.mode)||!Array.isArray(config.paths)||config.paths.length!==2)throw Error('範本或最近來源已失效');const sources=await Promise.all(config.paths.map(p=>archive.inspect(p,config.mode,this.root)));require('./zip-create').rules(config.exclude||'');if(config.mode==='archive'){this.output='new';this.outputFolder=null;}else if(this.mode==='archive'||['left','right'].includes(config.output)){this.output=config.output==='left'?'left':'right';this.outputFolder=null;}this.mode=config.mode;this.sources=sources;this.exclude=config.exclude||'';this.invalidate();return this.state();}
 loadProfile(name){return this.restore(this.profiles().find(x=>x.name===name));}
 loadRecent(index){return this.restore(this.recent()[index]);}
 async compare(exclude='',options=[],method='full',rememberSources=true){return this.guard(async()=>{
  this.invalidate();
  if(!['full','quick','basic'].includes(method)||this.mode==='archive'&&method!=='full')throw Error('無效比較方式');
  if(this.sources.some(x=>!x))throw Error('請選擇左右來源');require('./zip-create').rules(exclude);this.exclude=exclude;
  this.sources=await Promise.all(this.sources.map(async item=>{
   const current=await archive.inspect(item.path,item.kind,this.root);
   if(current.kind!==item.kind)throw Error('來源類型已變更，請重新選擇');
   return current;
  }));
  const [a,b]=this.sources;
  if(this.mode==='folder'&&a.path!==b.path&&(within(a.path,b.path)||within(b.path,a.path)))throw Error('左右資料夾不得互相包含，避免遞迴或自我覆寫');
  const budget={bytes:require('./zip-update').LIMITS.total,count:require('./zip-update').LIMITS.entries};
  if(this.mode==='archive'){
   if(![a,b].some(x=>x.kind==='archive'))throw Error('至少一側須選擇 ZIP');
   if([a,b].some(x=>x.kind==='folder'&&within(x.path,x===a?b.path:a.path)))throw Error('來源不得互相包含');
  }
  const started=Date.now();const check=()=>{this.check();if(Date.now()-started>this.limits.scanMs){const e=Error('比較工作逾時');e.code='CANCELED';throw e;}};
  try{
  this.progress({phase:'scan',current:0,total:2,name:'掃描左側'});const left=await archive.scan(this,a,options?.[0],budget,exclude,check,method!=='full');
  this.progress({phase:'scan',current:1,total:2,name:'掃描右側'});const right=await archive.scan(this,b,options?.[1],budget,exclude,check,method!=='full');check();
  if(this.mode==='archive')await Promise.all(this.sources.map(item=>this.verifyRoot(item)));
  const pairStart=this.measure?performance.now():0;
  const rows=pair(left,right,this.mode==='archive'?'folder':this.mode,method);
  if(method==='quick'){
   const failures=await require('./file-compare-quick')(rows,this.root,check,this.progress);
   if(failures.length){left.complete=false;left.failureCount+=failures.length;left.errors.push(...failures.slice(0,100));}
  }
  check();
  const complete=left.complete&&right.complete;if(!complete)for(const row of rows)if(['left-only','right-only'].includes(row.status)){row.status='unverified';row.error='掃描不完整，無法確認另一側是否存在';}
  this.measure?.('pair',performance.now()-pairStart);
  let largeFiles=0;
  for(const row of rows){
   row.large=row.left?.size>this.writeLimit||row.right?.size>this.writeLimit;
   if(row.large)largeFiles++;
  }
  const readOnly=method!=='full'||largeFiles>0;
  this.plan={method,token:crypto.randomUUID(),revision:0,at:this.now(),rows,largeFiles,readOnly,byId:new Map(rows.map(r=>[r.id,r])),complete,failureCount:(left.failureCount||0)+(right.failureCount||0),errors:[...left.errors,...right.errors],excluded:left.excluded+right.excluded};
  if(complete&&rememberSources){const recent={mode:this.mode,...archive.mappings(this.mode,this.sources.map((s,i)=>s.kind==='archive'?options?.[i]?.prefix||'':'')),paths:this.sources.map(x=>x.path),exclude};this.update.history.compareRecent=[recent,...this.recent().filter(x=>x.mode!==recent.mode||x.paths.join('\0')!==recent.paths.join('\0')||x.exclude!==exclude||JSON.stringify(x.prefixes)!==JSON.stringify(recent.prefixes))].slice(0,10);this.update.save();}
  this.progress({phase:'scan',current:2,total:2,name:'比較完成'});return this.summary();
  }catch(error){this.invalidate();throw error;}
 });}
 get(token,revision){const p=this.plan;if(!p||p.token!==token||this.now()-p.at>TTL||revision!==undefined&&revision!==p.revision)throw Error('比較已失效或決定已變更，請重新比較');return p;}
 writable(token,revision){
  const plan=this.get(token,revision);
  if(plan.method!=='full')throw Error('唯讀比較，請先完整比較並重新確認。');
  if(plan.readOnly)throw Error('含超過寫入上限的檔案，整批比較僅供唯讀。請排除大檔後重新比較。');
  return plan;
 }
 summary(){
  const p=this.plan;
  return {...view.totals(p),method:p.method,token:p.token,complete:p.complete,readOnly:p.readOnly,largeFiles:p.largeFiles,errors:p.errors,failureCount:p.failureCount,excluded:p.excluded,total:p.rows.length,undo:!!p.undo?.length,redo:!!p.redo?.length};
 }
 revert({token,revision,redo}){
  this.assertIdle();
  if(!Number.isInteger(revision)||typeof redo!=='boolean')throw Error('缺少決定版本');
  const p=this.writable(token,revision);view.revert(p,redo);
  this.prepared=this.delivery=null;return this.summary();
 }
 get textLimit(){return this.mode==='archive'?maxBytes:previewBytes;}
 rowData(row){
  const pair=row.status==='different'&&row.left?.kind==='file'&&row.right?.kind==='file';
  const size=pair?Math.max(row.left.size,row.right.size):0;
  return {id:row.id,relativePath:row.relative,explicit:!!row.explicit,folderInfo:this.plan.folders?.get(row.relative),status:row.status,basis:row.basis,error:row.error,decision:row.decision,left:summarize(row.left),right:summarize(row.right),large:row.large,
   canReview:!this.plan.readOnly&&pair&&![row.left.relative,row.right.relative].some(name=>/\.asar$/i.test(name))&&size<=this.textLimit,
   ...(size>this.textLimit?{textLimitMiB:this.textLimit/1024**2}:size>maxBytes?{textReadOnly:true}:{})};
 }
 filtered(p,{query='',status='all',scope='',tree=false,advanced}={}){
  if(typeof query!=='string'||query.length>1000||typeof scope!=='string'||scope.length>1000||!['all','changes','same','different','left-only','right-only','type-conflict','blocked','unverified','decided','pending','errors'].includes(status)||typeof tree!=='boolean')throw Error('比較篩選選項無效');
  if(advanced)return view.project(p,{query,status,scope,tree,advanced}).rows;
  const filter=query.toLowerCase(),matches=r=>status==='all'||status==='changes'&&r.status!=='same'||r.status===status;
  const scoped=p.rows.filter(r=>(!filter||r.relative.toLowerCase().includes(filter))&&(!scope||r.relative===scope||r.relative.startsWith(scope+'/')));
  if(!tree||this.mode==='file'||filter)return scoped.filter(matches);
  // Keep the navigable folder on the current level when a matching row is deeper in its subtree.
  const prefix=scope?scope+'/':'',ancestors=new Set();
  for(const row of scoped)if(matches(row)&&row.relative.startsWith(prefix)){
   const relative=row.relative.slice(prefix.length),slash=relative.indexOf('/');
   if(slash!==-1)ancestors.add(prefix+relative.slice(0,slash));
  }
  return scoped.filter(r=>r.relative.split('/').slice(0,-1).join('/')===scope&&(matches(r)||ancestors.has(r.relative)&&r.status!=='type-conflict'&&(r.left?.kind==='folder'||r.right?.kind==='folder')));
 }
 // A plan's membership and statuses are immutable until the next comparison.
 scopeKey(p,f,count){return view.key(p,f,count);}
 list({token,jump,restorePath,query='',status='all',sort='name',direction='asc',page=0,scope='',tree=false,advanced}){
  const p=this.get(token);if(!['name','status','left','right','date','action'].includes(sort)||!['asc','desc'].includes(direction))throw Error('比較清單選項無效');
  const filter={query,status,scope,tree,advanced};
  let rows=this.filtered(p,filter);
  const projected=advanced?view.sorted(p,filter,sort,direction):null;
  const value=r=>sort==='name'?r.relative:sort==='status'?r.status:r[sort]?.size??-1;const d=direction==='desc'?-1:1;
  const sortStart=this.measure?performance.now():0;
  if(projected)rows=projected.sorted;else rows.sort((a,b)=>d*(typeof value(a)==='number'?value(a)-value(b):String(value(a)).localeCompare(String(value(b)),'zh-Hant',{numeric:true}))||a.relative.localeCompare(b.relative));
  this.measure?.('sort',performance.now()-sortStart);
  const last=Math.max(0,Math.ceil(rows.length/100)-1);
  let index=Math.min(last,Math.max(0,Number.isInteger(page)?page:0)),differenceId='';
  // A path is only a lookup key in this immutable projection, never an OS path.
  if(restorePath!==undefined){
   if(typeof restorePath!=='string'||!restorePath||jump!==undefined)throw Error('重新定位條件無效');
   const offset=rows.findIndex(row=>row.relative===restorePath);
   if(offset!==-1)index=Math.floor(offset/100);
  }
  // Search the current filtered order once, without rendering intermediate pages.
  if(jump!==undefined){
   if(![1,-1].includes(jump?.delta)||typeof jump.id!=='string')throw Error('差異導覽參數無效');
   const first=index*100,end=Math.min(first+100,rows.length);
   const local=rows.slice(first,end).findIndex(row=>row.id===jump.id);
   const anchor=local<0?(jump.delta>0?first-1:end):first+local;
   for(let i=anchor+jump.delta;i>=0&&i<rows.length;i+=jump.delta){
    if(rows[i].status==='same'||advanced&&view.folder(rows[i]))continue;
    index=Math.floor(i/100);differenceId=rows[i].id;break;
   }
  }
  return {...this.summary(),...(jump?{differenceId}:{}),...(projected?{outside:projected.hidden,outsideWrites:projected.hiddenWrites,auto:projected.auto,differences:projected.diffs.length,offset:projected.diffs.indexOf(rows.slice(index*100,index*100+100).find(r=>!view.folder(r)&&r.status!=='same')?.id)}:{}),scopeKey:this.scopeKey(p,filter,rows.length),filtered:rows.length,page:index,last,rows:rows.slice(index*100,index*100+100).map(r=>projected?.compactNames.has(r.id)?{...this.rowData(r),compactName:projected.compactNames.get(r.id)}:this.rowData(r))};
 }
 decisionRows({token,revision,ids,choice,filter,scopeKey,replaceMerge}){
  this.assertIdle();
  if(!Number.isInteger(revision))throw Error('缺少比較決定版本');
  const p=this.writable(token,revision);
  if(filter!==undefined){
   if(ids!==undefined||!filter||typeof filter!=='object'||Array.isArray(filter))throw Error('請指定單一批次範圍');
   const matches=this.filtered(p,filter);
   if(scopeKey!==this.scopeKey(p,filter,matches.length))throw Error('篩選範圍已變更，請重新確認');
   ids=matches.map(row=>row.id);
  }
  if(!CHOICES.includes(choice)||!Array.isArray(ids)||!ids.length||ids.length>this.limits.entries*2||new Set(ids).size!==ids.length)throw Error('保留決定無效');
  const rows=ids.map(id=>p.byId.get(id));
  if(rows.some(r=>!r))throw Error('比較項目已失效');
  if(replaceMerge===true&&(filter!==undefined||rows.length!==1||!rows[0].review))throw Error('請逐項確認取代暫存合併');
  const eligible=rows.filter(row=>p.complete&&!view.folder(row)&&(!row.review||replaceMerge===true)&&
   ['different','left-only','right-only'].includes(row.status)&&(choice==='clear'?row.decision!=='skip'||row.explicit:choice==='skip'||row[choice]?.kind==='file'));
  const protectedCount=replaceMerge===true?0:rows.filter(row=>row.review).length;
  return {p,eligible,counts:{accepted:eligible.length,skipped:rows.length-eligible.length,protectedCount}};
 }
 decide(request){
  const {p,eligible,counts}=this.decisionRows(request);
  if(eligible.length){
   view.record(p,eligible);
   for(const row of eligible){
    row.decision=request.choice==='clear'?'skip':request.choice;
    row.explicit=request.choice==='skip'&&!view.folder(row)&&['different','left-only','right-only'].includes(row.status);
    delete row.review;
   }
   this.delivery=null;
   p.revision++;this.prepared=null;
  }
  return {...this.summary(),...counts};
 }
 async documentPath(token,id,side){this.assertIdle();if(!['left','right'].includes(side))throw Error('無效文件來源');const entry=this.writable(token).byId.get(id)?.[side];if(entry?.archive||entry?.kind!=='file')throw Error('文件已失效或不可預覽');await archive.verify(this,entry);return entry.file;}
 async readReview(token,id,side){const plan=this.get(token);if(plan.method!=='full')throw Error('請先完整比較');const row=plan.byId.get(id);if(row?.status!=='different'||!row.left||!row.right||row.left.kind!=='file'||row.right.kind!=='file')throw Error('請選擇兩側皆有的不同檔案');const entry=row[side];if(entry.size>this.textLimit)throw Error('文字檔案超過 '+this.textLimit/1024**2+' MiB 上限');await archive.verify(this,entry);const bytes=await readBytes(entry.file,this.textLimit);if(bytes.length!==entry.size||hash(bytes)!==entry.hash)throw Error('文字來源已變更');return bytes;}
 async stageReview({token,revision,id,choices,whole,customText,reset}){return this.guard(async()=>{
  if(!Number.isInteger(revision))throw Error('缺少比較決定版本');const p=this.writable(token,revision),row=p.byId.get(id);if(!p.complete||row?.status!=='different')throw Error('比較項目不可審查');
  if(row.left?.size>maxBytes||row.right?.size>maxBytes)throw Error('文字超過 8 MiB，僅供唯讀比較，不可暫存合併。');
  if(reset){delete row.review;row.decision='skip';}else{
   const [left,right]=await Promise.all([this.readReview(token,id,'left'),this.readReview(token,id,'right')]);const compared=await compareInWorker([left,right,false]);const draft=compose(compared,choices,whole,true);if(customText!==undefined&&(typeof customText!=='string'||!customText.isWellFormed()||Buffer.byteLength(customText)>maxBytes))throw Error('合併文字超過上限');
   if(customText===undefined&&draft.whole){row.decision=draft.whole==='incoming'?'left':'right';delete row.review;}else{const text=customText??draft.text;const total=p.rows.reduce((sum,item)=>sum+(item!==row&&item.review?Buffer.byteLength(item.review.text):0),0)+Buffer.byteLength(text);if(total>64*1024*1024)throw Error('暫存合併內容超過 64 MiB 上限');row.decision='merge';row.review={choices:[...choices],whole:choices.length?null:whole,manual:customText!==undefined,text:customText??draft.text,customText};}
  }
  p.undo=[];p.redo=[];row.explicit=false;this.delivery=null;p.revision++;this.prepared=null;return this.summary();
 });}
 async verifyRoot(item){if(!item)return;const current=await archive.inspect(item.path,item.kind,this.root);if(item.kind!=='file'&&(current.kind!==item.kind||current.identity!==item.identity))throw Error(item.kind==='archive'?'ZIP 來源已變更，請重新比較':'來源資料夾身分已變更，請重新比較');}
 async verifyRow(row){
  for(const [index,side] of ['left','right'].entries()){
   const entry=row[side];if(entry?.kind==='file')await archive.verify(this,entry);
   else if(!entry&&this.sources[index].kind==='folder'){
    const file=source.safePath(path.join(this.sources[index].path,...row.relative.split('/')),this.root);
    try{await fsp.lstat(file);throw Error('原先不存在的來源已出現，請重新比較');}catch(e){if(e.code!=='ENOENT')throw e;}
   }
  }
 }
 async mergeBytes(row,before){
    const encodingSource=before||row.left;const original=await readBytes(encodingSource.file);if(hash(original)!==encodingSource.hash)throw Error('合併來源已變更');const decoded=decode(original);const ending=decoded.lines.find(l=>/[\r\n]$/.test(l))?.match(/(?:\r\n|[\r\n])$/)?.[0]||'\n';
    const content=row.review.manual?row.review.text.replace(/\r\n?|\n/g,ending):row.review.text;const bytes=encode(content,original,decoded.encoding);if(bytes.length>maxBytes)throw Error('合併結果超過 8 MiB 上限。');
    // Validate the actual output, including the target BOM and line endings.
    decode(bytes);
    return bytes;
 }
 async mergePayload(row,before,reviewDir){
    const bytes=await this.mergeBytes(row,before);
    const file=path.join(reviewDir,crypto.randomUUID());await fsp.writeFile(file,bytes,{flag:'wx',mode:0o600});return {file,size:bytes.length,hash:hash(bytes)};
 }
 async checkSpace(input){
  const disks=new Map();
  async function reserve(folder,amount){
   const {dev}=await fsp.stat(folder,{bigint:true});
   if(!disks.has(dev)){
    const {bavail,bsize}=await fsp.statfs(folder,{bigint:true});
    disks.set(dev,bavail*bsize);
   }
   const remaining=disks.get(dev)-BigInt(amount);
   if(remaining<0n)throw Error('可用空間不足，未執行寫入');
   disks.set(dev,remaining);
  }
  for(const {target,backupBytes,writeBytes} of Array.isArray(input)?input:[input]){
   await reserve(this.update.root,backupBytes);
   await reserve(target,writeBytes);
  }
  return disks.size?Math.min(...Array.from(disks.values(),Number)):null;
 }
 async duplicates(exclude){return this.guard(()=>require('./compare-duplicates')(this,exclude));}
 async preview({token,revision,bidirectional=false}){return this.guard(async()=>{
  if(!Number.isInteger(revision))throw Error('缺少比較決定版本');
  const p=this.writable(token,revision);this.delivery=null;this.prepared=null;
  if(!p.complete)throw Error('掃描不完整，禁止更新');
  if(typeof bidirectional!=='boolean'||bidirectional&&this.mode!=='folder')throw Error('雙向同步只適用於資料夾');
  if(bidirectional){
   const [a,b]=this.sources;
   if(within(a.path,b.path)||within(b.path,a.path))throw Error('同步資料夾不得相同或重疊');
   if(p.rows.some(row=>row.decision==='merge'))throw Error('暫存合併請先指定單側輸出，再重新比較');
  }
  const sides=bidirectional?['right','left']:[this.output==='new'?null:this.output];
  const groups=[];
  for(const side of sides){
   if(this.mode==='archive'&&side)throw Error('ZIP 比較只可輸出至獨立位置');
   const subset=bidirectional?p.rows.filter(row=>row.decision===(side==='left'?'right':'left')):p.rows;
   if(!bidirectional||subset.length)groups.push(await this.prepareTarget(subset,side));
  }
  const rows=groups.flatMap(g=>g.rows),operations=groups.flatMap(g=>g.operations);
  if(rows.length>this.update.limits.entries)throw Error('單次更新超過 5,000 個檔案上限');
  const available=await this.checkSpace(groups);
  const total=field=>groups.reduce((sum,g)=>sum+g[field],0);
  const backupBytes=total('backupBytes'),writeBytes=total('writeBytes');
  const target=bidirectional?'雙向同步（按保留決定，分方向備份與還原）\n'+groups.map(g=>g.target+' · '+g.rows.length+' 個').join('\n'):groups[0].target;
  this.check();this.writable(token,revision);
  const prepared={token:crypto.randomUUID(),planToken:p.token,revision,target,groups,bidirectional,rows,operations,backupBytes,writeBytes,at:this.now()};
  this.prepared=prepared;
  return {token:prepared.token,target,available,added:rows.filter(r=>!r.before).length,operations:operations.slice(0,100),total:operations.length,backupBytes,writeBytes};
 });}
 async prepareTarget(subset,targetSide){
  const targetSource=targetSide?this.sources[targetSide==='left'?0:1]:this.outputFolder;if(!targetSource)throw Error('請選擇輸出資料夾');
  await Promise.all(this.sources.map(item=>this.verifyRoot(item)));
  const target=targetSource.kind==='folder'?targetSource.path:path.dirname(targetSource.path),root=await source.inspect(target,'folder',this.root);
  if(!targetSide&&root.identity!==targetSource.identity)throw Error('輸出資料夾身分已變更，請重新選擇');
  if(!targetSide&&this.sources.some(item=>within(target,item.path)||item.kind==='folder'&&within(item.path,target)))throw Error('新輸出位置不得與來源重疊');
  const rows=[],operations=[],directoryCache=new Map();let backupBytes=0,writeBytes=0;const reviewDir=path.join(this.update.work,'review');assertLocalPath(reviewDir);await fsp.rm(reviewDir,{recursive:true,force:true});await fsp.mkdir(reviewDir,{recursive:true});assertLocalPath(reviewDir);
  for(const row of subset){this.check();if(row.decision==='skip')continue;await this.verifyRow(row);
   const selected=row.decision==='merge'?null:row[row.decision],before=targetSide?row[targetSide]:null;
   if(selected&&selected===before)continue;
   const relative=this.mode==='file'?(targetSide?path.basename(targetSource.path):path.basename((selected||row.left).file)):row.relative;
   entryPath(relative);const destination=await source.verifyDestination(target,path.join(target,...relative.split('/')),this.root,()=>this.check(),directoryCache);
   if(!within(target,destination)||destination===target)throw Error('輸出路徑超出指定位置');
   let actual=null;try{actual=await source.verifiedFile(destination,this.root,()=>this.check(),this.writeLimit);}catch(e){if(e.code!=='ENOENT')throw e;}
   if(actual&&(actual.mode&0o222)===0)throw Error('目標是唯讀檔案：'+relative);
   if(before){if(!actual||actual.identity!==before.identity||!source.same(actual,before))throw Error('目標已變更，請重新比較：'+relative);}else if(actual)throw Error('新輸出或新增路徑已存在，請重新比較：'+relative);
   let payload=selected;
   if(row.decision==='merge'){
    payload=await this.mergePayload(row,before,reviewDir);
   }
   if(!payload||payload.kind&&payload.kind!=='file')throw Error('只可輸出驗證的一般檔案');if(source.same(payload,actual))continue;
   // Staged merges are private files; source checks still verify both original sides.
   rows.push({id:row.id,relative,stage:payload.file,size:payload.size,hash:payload.hash,before:actual,status:actual?'changed':'added',original:row});
   const from=row.decision==='merge'?'暫存合併':(row.decision==='left'?'左側':'右側')+' · '+(selected.archive?selected.archive.path+' → '+selected.member:selected.file);
   operations.push({id:row.id,relative,from,destination,backup:actual?.size||0,action:actual?'覆寫（先備份）':'新增',size:payload.size});backupBytes+=actual?.size||0;writeBytes+=payload.size;
  }
  if(rows.length>this.update.limits.entries)throw Error('單次更新超過 5,000 個檔案上限');

  return {target,targetIdentity:root.identity,rows,operations,backupBytes,writeBytes};
 }
 previewPage(token,page,query='',type=''){
  const p=this.preparedPlan(token);
  if(typeof query!=='string'||query.length>1000||!['','新增','覆寫'].includes(type))throw Error('預覽篩選無效');
  const q=query.toLowerCase();
  const rows=p.operations.filter(r=>r.action.startsWith(type)&&(r.destination+' '+r.from).toLowerCase().includes(q));
  const index=Math.min(Math.max(0,Number.isInteger(page)?page:0),Math.max(0,Math.ceil(rows.length/100)-1));
  return {operations:rows.slice(index*100,index*100+100),page:index,total:rows.length};
 }
 preparedPlan(token){const prepared=this.prepared;if(!prepared||prepared.token!==token||this.now()-prepared.at>TTL)throw Error('操作預覽已失效，請重新預覽');this.writable(prepared.planToken,prepared.revision);return prepared;}
 async apply(token){return this.guard(async()=>{
  const prepared=this.preparedPlan(token);if(!prepared.rows.length)throw Error('沒有需要寫入的檔案');this.prepared=null;
  const runs=[];
  try{
   if(!prepared.bidirectional)return await this.applyTarget(prepared.groups[0],token);
   await this.checkSpace(prepared.groups);
   for(const row of prepared.rows){this.check();await this.verifyRow(row.original);}
   for(const group of prepared.groups){
    if(this.canceled)break;
    try{
     const result=await this.applyTarget(group,token);
     runs.push(result);
     if(result.status!=='completed')break;
    }catch(error){
     if(!runs.length)throw error;
     runs.push({status:this.canceled?'canceled':'partial',applied:0,rows:[{relative:'.',state:'failed',error:error.message}]});
     break;
    }
   }
   const applied=runs.reduce((n,r)=>n+r.applied,0);
   const status=this.canceled||runs.some(r=>r.status==='canceled')?'canceled':applied===prepared.rows.length?'completed':'partial';
   const rows=runs.flatMap((run,i)=>run.rows.map(row=>({...row,relative:path.join(prepared.groups[i].target,row.relative)})));
   for(const group of prepared.groups.slice(runs.length)){
    for(const op of group.operations)rows.push({relative:op.destination,state:'未執行'});
   }
   return {status,applied,restored:0,runIds:runs.map(r=>r.id).filter(Boolean),rows};
  }finally{this.invalidate();}
 });}
 async applyTarget(prepared,token){
  await this.checkSpace(prepared);this.check();
  const validate=async(row,destination)=>{this.check();await source.verifyDestination(prepared.target,destination,this.root,()=>this.check());if((await source.inspect(prepared.target,'folder',this.root)).identity!==prepared.targetIdentity)throw Error('輸出資料夾已變更');await Promise.all(this.sources.map(item=>this.verifyRoot(item)));await this.verifyRow(row.original);
   let actual=null;try{actual=await source.verifiedFile(destination,this.root,()=>this.check(),this.writeLimit);}catch(e){if(e.code!=='ENOENT')throw e;}
   if(actual&&(actual.mode&0o222)===0)throw Error('目標是唯讀檔案');
   if(!source.same(actual,row.before)||actual&&actual.identity!==row.before.identity)throw Error('目標已變更，請重新比較');};
  // Use the same per-file backup, journal, atomic/exclusive write and undo engine as ZIP updates.
  this.update.selected={target:prepared.target,zipPath:'檔案比較'};
  this.update.plan={kind:'local',token,revision:0,at:this.now(),sourceRoot:'',target:prepared.target,targetIdentity:prepared.targetIdentity,zipPath:'檔案比較',rows:prepared.rows,validate};
  return this.update.apply(token,prepared.rows.map(r=>r.id),0);
 }
 async undo(id){return this.guard(async()=>{try{return await this.update.undo(id);}finally{this.invalidate();}});}
 result(id){const {dir,run}=this.update.readRun(id);return this.update.result(run,dir);}
}
module.exports={FileCompare,pair,DEFAULT_FOLDER_CONCURRENCY};
