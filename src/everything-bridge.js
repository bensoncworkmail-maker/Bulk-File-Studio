'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
const {execFile}=require('node:child_process');
const {assertLocalPath}=require('./offline-policy');
const LIMIT=500,MAX_BYTES=20*1024*1024;
function fingerprint(file){assertLocalPath(file);if(path.basename(file).toLowerCase()!=='es.exe')throw new Error('請選取官方 ES 命令列工具 es.exe，不是 Everything.exe');const stat=fs.lstatSync(file);if(!stat.isFile()||stat.size<2||stat.size>32*1024*1024)throw new Error('ES 工具格式或大小無效');const bytes=fs.readFileSync(file);if(bytes[0]!==77||bytes[1]!==90)throw new Error('請選取 Windows 版 es.exe');return crypto.createHash('sha256').update(bytes).digest('hex');}
function instanceName(value){if(typeof value!=='string'||!/^[-\w.]{0,64}$/.test(value))throw new Error('Everything 執行個體名稱只接受英數字、底線、點及連字號，最多 64 字元');return value;}
const {buildQuery}=require('./everything-query'),{resultPath,accessReason}=require('./everything-result-paths');
function parseResults(bytes,limit=LIMIT){
 if(bytes.length>MAX_BYTES)throw new Error('搜尋輸出過大，請縮小搜尋範圍');let text;try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{throw new Error('ES 輸出不是 UTF-8，請更新官方 ES 工具');}
 const lines=text.replace(/^\uFEFF/,'').split(/\r\n|\n/).filter(Boolean);if(lines.length>limit+1)throw new Error('ES 未遵守結果上限，請更新官方 ES 工具');
 const seen=new Set(),rows=[],skippedReasons=[];let skipped=0;
 for(let value of lines.slice(0,limit)){
  if(value.startsWith('"')&&value.endsWith('"'))value=value.slice(1,-1);
  try{value=resultPath(value);}catch(error){skipped++;const reason=accessReason(error);if(skippedReasons.length<3&&!skippedReasons.includes(reason))skippedReasons.push(reason);continue;}
  const key=path.win32.normalize(value).toLowerCase();if(!seen.has(key)){seen.add(key);rows.push({path:value,name:path.win32.basename(value)});}
 }
 return {rows,truncated:lines.length>limit,skipped,skippedReasons};
}
class EverythingBridge{
 constructor(filename,{platform=process.platform,run=execFile,tempRoot=os.tmpdir()}={}){this.filename=filename;this.platform=platform;this.run=run;this.tempRoot=tempRoot;this.active=null;this.revision=0;this.result=null;this.config={version:1,enabled:false,executable:'',sha256:'',instance:''};try{const data=JSON.parse(fs.readFileSync(filename,'utf8'));if(data.version!==1||typeof data.enabled!=='boolean'||typeof data.executable!=='string'||!/^([a-f0-9]{64})?$/.test(data.sha256))throw new Error('設定格式無效');this.config={version:1,enabled:data.enabled,executable:data.executable,sha256:data.sha256,instance:instanceName(data.instance)};}catch(e){if(e.code!=='ENOENT')this.readError=e;}}
 status(){return {supported:this.platform==='win32',enabled:this.config.enabled,configured:Boolean(this.config.executable&&this.config.sha256),executable:this.config.executable,sha256:this.config.sha256,instance:this.config.instance,error:this.readError?'Everything 設定無法讀取，已停用；請重新選取工具。':''};}
 save(next){assertLocalPath(this.filename);fs.mkdirSync(path.dirname(this.filename),{recursive:true});const temp=this.filename+'.'+crypto.randomUUID()+'.new';try{fs.writeFileSync(temp,JSON.stringify(next,null,2),{mode:0o600,flag:'wx'});fs.renameSync(temp,this.filename);this.config=next;this.readError=null;}finally{try{fs.unlinkSync(temp);}catch(e){if(e.code!=='ENOENT')throw e;}}}
 cancelTracking(id){
  if(this.active&&id&&this.trackingId===id){this.revision++;this.active.kill();}
 }
 cancel(){this.revision++;this.result=null;this.active?.kill();}
 choose(file){if(this.platform!=='win32')throw new Error('Everything 整合僅適用於 Windows');const sha256=fingerprint(file);this.cancel();this.save({...this.config,executable:file,sha256,enabled:false});return this.status();}
 configure(enabled,instance){if(typeof enabled!=='boolean')throw new Error('啟用設定無效');instance=instanceName(instance);if(enabled){if(this.platform!=='win32')throw new Error('Everything 整合僅適用於 Windows');if(this.readError||!this.config.executable||fingerprint(this.config.executable)!==this.config.sha256)throw new Error('請重新選取 ES 工具；檔案可能已變更');}this.cancel();this.save({...this.config,enabled,instance});return this.status();}
 async search(input,{publish=true,metadata=false,offset=0,pageSize=LIMIT,trackingId,extended=false}={}){if(!Number.isSafeInteger(offset)||offset<0||offset>0xffffffff-LIMIT||!Number.isSafeInteger(pageSize)||pageSize<1||pageSize>LIMIT||(publish&&offset!==0||(publish||metadata)&&pageSize!==LIMIT))throw Error('Everything 分頁參數無效');if(this.active)throw new Error('已有 Everything 查詢執行中，請稍候或取消');if(!this.config.enabled||this.platform!=='win32'||this.readError)throw new Error('Everything 整合尚未啟用');const query=buildQuery(input);if(fingerprint(this.config.executable)!==this.config.sha256)throw new Error('ES 工具已變更，請重新選取後再啟用');if(publish)this.result=null;const revision=++this.revision;assertLocalPath(this.tempRoot);const folder=fs.mkdtempSync(path.join(this.tempRoot,'bfs-everything-')),output=path.join(folder,metadata?'results.csv':'results.txt');
  const timeout=trackingId?(extended?30000:15000):10000;
  this.trackingId=trackingId;
  const args=['-argv','-ipc2','-timeout',trackingId?String(timeout-2000):'3000','-n',String(pageSize+1),'-o',String(offset),'-sort','path-ascending','-no-header','-no-footer','-no-pause','-utf8-bom',metadata?'-export-csv':'-export-txt',output];if(metadata)args.push(...require('./everything-metadata').FLAGS);if(this.config.instance)args.push('-instance',this.config.instance);if(input.mode==='syntax'&&input.type!=='all')args.push(input.type==='folder'?'/ad':'/a-d');args.push('--',query);
  try{await new Promise((resolve,reject)=>{this.active=this.run(this.config.executable,args,{shell:false,windowsHide:true,timeout,killSignal:'SIGKILL',maxBuffer:65536,cwd:folder,encoding:'utf8'},error=>{this.active=null;this.trackingId=null;if(revision!==this.revision)return reject(new Error('Everything 查詢已取消或停用'));if(error){const code=Number(error.code);if(code===9)return resolve();if(code===6&&metadata)return reject(Object.assign(new Error('ES 不支援額外欄位'),{metadataUnsupported:true}));return reject(new Error(error.killed?'Everything 查詢逾時，請縮小搜尋範圍':code===8?'找不到 Everything，請先啟動它並確認執行個體名稱':code===7?'Everything 本機 IPC 查詢失敗，請檢查權限與版本':code===6?'ES 版本不支援所需參數，請更新官方 ES 工具':'Everything 查詢未完成（'+String(error.code||'執行失敗')+'）'));}resolve();});});
   if(revision!==this.revision||!this.config.enabled)throw new Error('Everything 查詢已取消或停用');const stat=fs.lstatSync(output);if(!stat.isFile()||stat.isSymbolicLink()||stat.size>MAX_BYTES)throw new Error('ES 輸出格式或大小無效');const result={...(metadata?require('./everything-metadata').parse:parseResults)(fs.readFileSync(output),pageSize),token:crypto.randomUUID()};if(publish)this.result=result;return result;
  }catch(error){if(error.metadataUnsupported){const result=await this.search(input,{publish,metadata:false,offset,pageSize,trackingId,extended});return {...result,metadataUnavailable:true};}throw error;}finally{fs.rmSync(folder,{recursive:true,force:true});}
 }
 selection(token,indices){if(!this.config.enabled||!this.result||token!==this.result.token||!Array.isArray(indices)||!indices.length||indices.length>LIMIT||indices.some(index=>!Number.isInteger(index)||index<0||index>=this.result.rows.length))throw new Error('搜尋結果已過期或選取無效，請重新搜尋');return [...new Set(indices)].map(index=>this.result.rows[index].path);}
}
module.exports={EverythingBridge,buildQuery,parseResults,fingerprint,instanceName,LIMIT};
