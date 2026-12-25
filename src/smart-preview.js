'use strict';
// Resolve a display name only after the owning workspace has authorized the file.
// Never accept an executable, an argument string, or a source path from the renderer.
const fs=require('node:fs'),path=require('node:path');
const documents=require('./document-preview');
const {readStableBytesAsync}=require('./bounded-file-read');
const editors=['Visual Studio Code','Notepad++','Windows 記事本'];
const blocked=/^(exe|msi|dll|lnk|scr|com|url|sys|cpl|jar|pif|msix|appx|msc|chm|msp|htaexe|website|appref-ms|scf|desktop|application|gadget|ocx)$/;
const script=/^(js|jse|cjs|mjs|jsx|bat|cmd|ps1|vbs|vbe|wsf|wsh|py|sh|reg|hta|html?|php|psm1|bash|zsh|rb|pl)$/;
const editorType=/^(tsx?|css|sql|dart|cs|go|java|cpp|rs|xml|json|ya?ml|vue)$/;
function classify(name,archive=false){
 const ext=path.extname(name).slice(1).toLowerCase();
 const deny=blocked.test(ext)||/[. \u0000-\u001f]$|[:\u202a-\u202e\u2066-\u2069]/.test(name);
 const code=script.test(ext)||editorType.test(ext)||documents.isSourcePreview(name);
 const kind=deny?'meta':documents.previewKind(name)||(code?'text':'meta');
 const office=/^(docx?|xlsx?|pptx?)$/.test(ext),media=/^(mov|mp[34]|avi|wav|mkv)$/.test(ext);
 const system=!archive&&!deny&&!code&&(office||media||kind!=='meta');
 const app=office?'系統預設 Office 程式':media?'系統預設媒體播放器':kind==='pdf'?'預設 PDF 閱讀器':kind==='image'?'預設相片檢視器':'Windows 預設程式';
 return {name,ext,kind,app,system,code,deny,archive,editor:!archive&&kind==='text',
  reason:deny?'此類型可能啟動程式，只提供資訊及定位。':archive?'ZIP 內檔案僅供唯讀檢視，不自動解壓。':script.test(ext)?'指令碼只會視為純文字，禁止透過系統關聯執行。':''};
}
function route(info,mode,rule,editor){
 if(info.deny)return 'info';
 if(info.archive)return 'inline';
 let method=(Number.isInteger(rule)&&['inline','system','editor','ask'][rule])||(!mode?'inline':info.kind==='meta'&&!info.system?'ask':
  mode===1?'system':info.code?'editor':info.kind==='text'?'inline':'system');
 if(method==='system'&&!info.system)method=info.code?'editor':'ask';
 if(method==='editor'&&(!info.editor||!Number.isInteger(editor)||!editors[editor]))method='inline';
 return method;
}
async function openEditor(file,index){
 if(process.platform!=='win32'||!Number.isInteger(index)||!editors[index])throw Error('此環境未提供指定的 Windows 文字編輯器。');
 const program=process.env.ProgramW6432||process.env.ProgramFiles;
 const exe=index===2?path.join(process.env.SystemRoot,'System32','notepad.exe'):
  path.join(program,index===1?'Notepad++':'Microsoft VS Code',index===1?'notepad++.exe':'Code.exe');
 if(!path.isAbsolute(exe)||!path.isAbsolute(file)||(await fs.promises.lstat(exe)).isSymbolicLink())throw Error('無法驗證編輯器。');
 await new Promise((resolve,reject)=>{
  const child=require('node:child_process').spawn(exe,[file],{shell:false,stdio:'ignore',cwd:path.dirname(exe)});
  child.once('error',reject);child.once('spawn',()=>{child.unref();resolve();});
 });
}
async function readInline(info,file,showPDF){
 if(info.deny||info.kind==='meta')return {type:'info'};
 const text=info.kind==='text',partial=text&&info.size>2*1024*1024;
 const bytes=await readStableBytesAsync(file,{maxBytes:text?2*1024*1024:25*1024*1024,sample:partial?131072:0,label:'預覽文件'});
 const data=documents.decodePreview(info.name,info.kind,bytes,partial);
 if(data.type==='pdf')return showPDF(data);
 if(partial){data.partial=true;data.text=data.text.split(/\r\n|\n|\r/,120).join('\n');}
 return data;
}
async function request(value,resolve,adapters){
 const {file,member,outer,size,mtime,stamp}=await resolve();
 const info={...classify(path.basename(member||file),!!outer),size,mtime,stamp,path:outer?outer+' → /'+member:file};
 switch(value.action){
 case 'inspect':return {...info,method:route(info,value.mode,value.rules?.[info.ext],value.editor)};
 case 'verify':return {valid:true};
 case 'reveal':adapters.locate(outer||file);return {opened:true};
 case 'inline':{
  const data=await readInline(info,file,adapters.showPDF);
  await resolve();
  return data;
 }
 case 'handoff':{
  if(process.env.BFS_SNAPSHOT_ONLY==='1')throw Error('隔離預覽已停用外部程式。');
  const edit=value.method==='editor';
  if(edit?!info.editor||!Number.isInteger(value.editor)||!editors[value.editor]:value.method!=='system'||!info.system)throw Error('此檔案不允許以該方式開啟。');
  if(!edit)await require('./notes-location-links').safeLocationOpen(file);
  if((await resolve()).file!==file)throw Error('來源已變更');
  const error=edit?await adapters.edit(file,value.editor):await adapters.open(file);
  if(error)throw Error(String(error));
  return {opened:true};
 }
 default:throw Error('不支援的預覽動作');
 }
}
module.exports={classify,route,openEditor,request,readInline};
