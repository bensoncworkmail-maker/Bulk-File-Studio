'use strict';
// A pre-v4 rollback copy stays local. Never follow paths supplied by records,
// external attachment links, or restored settings. No Chromium cache or cookies.
const fs=require('./physical-fs'), path=require('node:path'), crypto=require('node:crypto');
const {assertLocalPath}=require('./offline-policy');
const roots=new Set(['workspace.sqlite','desktop-state.json','workspace-tools.json','favorites.json',
 'record-reminders.json','prompt-builder.json','productivity.json','restored-ui.json','workflow-state.json',
 'everything-config.json','draft-notes.json','workspace-share.json','profile-transaction.json',
 'backup-schedule.json','draft-images','workspace-files','workspace-images','restored-assets']);
const format='BulkFileStudio.Upgrade.2215';
function digest(filename){
 const fd=fs.openSync(assertLocalPath(filename),'r');
 try{
  const hash=crypto.createHash('sha256'),buf=Buffer.allocUnsafe(256*1024);
  let n;
  while((n=fs.readSync(fd,buf,0,buf.length,null))>0)hash.update(buf.subarray(0,n));
  return hash.digest('hex');
 }finally{fs.closeSync(fd);}
}
function file(root,key){
 const parts=key.split('/');
 if(!roots.has(parts[0])||parts.some(p=>!p||p==='.'||p==='..'||/[\\:\0]/.test(p)))throw Error('快照位置無效');
 return assertLocalPath(path.join(root,...parts));
}
function copy(source,dest){
 const s=fs.lstatSync(source);
 if(!s.isFile()||s.isSymbolicLink())throw Error('快照不接受連結或特殊檔案');
 fs.copyFileSync(source,dest,fs.constants.COPYFILE_EXCL|fs.constants.COPYFILE_FICLONE);
 const value=digest(dest);
 if(value!==digest(source)||s.size!==fs.statSync(dest).size)throw Error('快照複製校驗失敗');
 return value;
}
function validateDatabase(filename,version){
 const db=new(require('node:sqlite').DatabaseSync)(filename,{readOnly:true,allowExtension:false});
 try{
  db.exec('PRAGMA trusted_schema=OFF');
  if(db.prepare('PRAGMA user_version').get().user_version!==version||
     db.prepare('PRAGMA quick_check').get().quick_check!=='ok'||!db.prepare('SELECT id FROM workspace WHERE id=1').get())
   throw Error('升級快照資料庫校驗失敗');
 }finally{db.close();}
}
function snapshot(db,filename,version){
 const root=path.dirname(filename),folder=assertLocalPath(path.join(root,'upgrade-snapshots'));
 fs.mkdirSync(folder,{recursive:true,mode:0o700});
 const name='before-1.221.5-'+Date.now()+'-'+crypto.randomUUID(),dest=path.join(folder,name);
 const temp=fs.mkdtempSync(path.join(folder,'.upgrade-'));
 const entries=[];
 function visit(key){
  const source=file(root,key),to=file(temp,key),stat=fs.lstatSync(source);
  if(stat.isDirectory()){
   fs.mkdirSync(to,{mode:0o700});entries.push({key,dir:true});
   for(const part of fs.readdirSync(source).sort())visit(key+'/'+part);
  }else entries.push({key,sha256:copy(source,to)});
 }
 try{
  const target=file(temp,'workspace.sqlite');
  db.prepare('VACUUM INTO ?').run(target);
  validateDatabase(target,version);
  entries.push({key:'workspace.sqlite',sha256:digest(target)});
  for(const key of roots)if(key!=='workspace.sqlite'&&fs.existsSync(file(root,key)))visit(key);
  const manifest=JSON.stringify({format,version,entries});
  fs.writeFileSync(path.join(temp,'manifest.json'),manifest,{flag:'wx',mode:0o600,flush:true});
  fs.renameSync(temp,dest);
  return dest;
 }catch(error){fs.rmSync(temp,{recursive:true,force:true});throw error;}
}
// Restore to a new directory only. The caller can inspect before switching
// profiles. Preserve the original absolute location for managed file links.
function stageRollback(source,dest){
 assertLocalPath(source);assertLocalPath(dest);
 const {format:type,version,entries}=JSON.parse(fs.readFileSync(assertLocalPath(path.join(source,'manifest.json')),'utf8'));
 if(type!==format||![1,2,3].includes(version)||!Array.isArray(entries)||entries[0]?.key!=='workspace.sqlite')
  throw Error('請選擇升級前快照');
 if(fs.existsSync(dest))throw Error('還原必須使用新的空資料夾');
 const tmp=fs.mkdtempSync(path.join(path.dirname(dest),'.bfs-restore-'));
 try{
  for(const {key,dir,sha256} of entries){
   const target=file(tmp,key);
   if(dir)fs.mkdirSync(target,{mode:0o700});
   else if(copy(file(source,key),target)!==sha256)throw Error('快照內容已改變，已停止還原');
  }
  validateDatabase(file(tmp,'workspace.sqlite'),version);
  if(fs.existsSync(dest))throw Error('目標位置已變更');
  fs.renameSync(tmp,dest);
  return entries.length;
 }catch(error){fs.rmSync(tmp,{recursive:true,force:true});throw error;}
}
module.exports={snapshot,stageRollback};
