'use strict';
const fs=require('node:fs'),path=require('node:path'),{randomUUID}=require('node:crypto');
const {assertLocalPath}=require('./offline-policy');
const {withIntranetPaths}=require('./intranet-path');
const {inspectLinks,locationPath}=require('./notes-location-links');
const {readStableBytes}=require('./bounded-file-read');
const {inside}=require('./draft-file-transfer');
const ext=require('./draft-export-types');
const picture=name=>/\.(?:jpe?g|png|gif|bmp|webp)$/i.test(name);
const clean=name=>String(name||'').replace(/[\\/:*?"<>|\x00-\x1f]/g,'_').replace(/^[. ]+|[. ]+$/g,'').slice(0,170)||'草稿';
const composition=require('./draft-layout-model');
const content=require('./draft-content');
const limit=64*1024*1024;

function layout(input,body,attachments){
 const {tags=[],refs=[],names=[],md=false}=input||{};
 if(typeof md!=='boolean'||!Array.isArray(tags)||tags.length>240||tags.some(t=>typeof t!=='string'||t.length>240||t.includes('\0'))||
   !Array.isArray(names)||names.length>attachments.length||names.some(n=>typeof n!=='string'||n.length>255||/[\\/\0]/.test(n))||
   !Array.isArray(refs)||refs.length>4096)throw Error('草稿標籤、附件名稱或引用無效');
 const backup={};
 if(input?.backupOf){
  if(typeof input.backupOf!=='string'||!require('./notes-model').ID.test(input.backupOf)||
    typeof input.originTitle!=='string'||input.originTitle.length>200||input.originTitle.includes('\0'))throw Error('原稿資訊無效');
  backup.backupOf=input.backupOf;backup.originTitle=input.originTitle;
 }
 if(typeof body!=='string')throw Error('草稿正文無效');
 const positions=refs.map(ref=>{
  const {offset,index,width=0,align='center'}=ref;
  if(!Number.isSafeInteger(offset)||offset<0||offset>body.length||!Number.isSafeInteger(index)||!picture(attachments[index]?.path||''))throw Error('圖片引用位置無效');
  if(!Number.isInteger(width)||![0,-1].includes(width)&&(width<15||width>100)||
    !['left','center','right'].includes(align))throw Error('圖片尺寸或對齊無效');
  if(/[\ud800-\udbff]/.test(body.charAt(offset-1))&&/[\udc00-\udfff]/.test(body.charAt(offset)))throw Error('圖片引用位置無效');
  return {offset,index,...composition.placement(ref,width),...(width?{width}:{}),...(align!=='center'?{align}:{})};
 });
 return {tags:[...new Set(tags)],md,names,...backup,...composition.editor(input,attachments),refs:positions.sort((a,b)=>a.offset-b.offset)};
}
// Non-panel writers (e.g. desktop stickers) can edit plain text without learning editor tokens.
function reconcile(old,body,attachments){
 const view=old.layout;if(!view)return;
 const map=old.attachments.map(x=>attachments.findIndex(y=>x.path===y.path));
 const names=attachments.map((_,i)=>view.names[map.indexOf(i)]||'');
 const next=content.positions(old.body,body,view.refs.map(r=>r.offset));
 const refs=view.refs.flatMap((ref,i)=>map[ref.index]<0?[]:[{...ref,index:map[ref.index],offset:next[i]}]);
 const boards=(view.boards||[]).filter(b=>map[b.index]>=0).map(b=>({...b,index:map[b.index]}));
 const marks=view.marks?.length&&body!==old.body?
  content.remap(content.withImages(old.body,view.refs),content.withImages(body,refs),view.marks):view.marks;
 return layout({...view,names,refs,boards,marks},body,attachments);
}
function uniqueNames(d){
 const used=new Set();
 return d.attachments.map((file,index)=>{
  const name=clean(d.layout?.names[index]||path.basename(file.path)),suffix=path.extname(name);
  let out=name,n=1;
  while(used.has(out.toLowerCase()))out=name.slice(0,name.length-suffix.length)+' ('+(++n)+')'+suffix;
  used.add(out.toLowerCase());return out;
 });
}
function markdown(d,names,archive){
 let body=d.body;
 for(const {index,offset} of [...(d.layout?.refs||[])].reverse()){
  const label=names[index].replace(/[\[\]]/g,'');
  body=body.slice(0,offset)+'\n\n!['+label+']('+(archive?'attachments/':'')+encodeURIComponent(names[index]).replace(/\)/g,'%29')+')\n\n'+body.slice(offset);
 }
 return [d.title?'# '+d.title:'',body,require('./structured-note-model').format(d.type,d.items)].filter(Boolean).join('\n\n');
}
async function archive(d){
 const names=uniqueNames(d),zip=new (require('jszip'))(),files=[];
 let remaining=limit;
 for(const [index,file] of d.attachments.entries()){
  const entry={name:names[index],path:file.path,type:file.type,included:false};files.push(entry);
  if(!remaining){entry.reason='超出 64 MiB 打包上限';continue;}
  if(file.type==='folder'){entry.reason='資料夾僅列入清單';continue;}
  try{
   const data=await withIntranetPaths([file.path],()=>{inspectLinks([file.path]);return readStableBytes(file.path,{maxBytes:remaining,label:'草稿附件'});});
   remaining-=data.length;zip.file('attachments/'+entry.name,data);entry.included=true;
  }catch{entry.reason='無法安全讀取或超出 64 MiB 打包上限';}
 }
 zip.file('note.md',markdown(d,names,true));
 zip.file('draft.json',JSON.stringify({title:d.title,body:d.body,type:d.type,items:d.items,layout:d.layout},null,2));
 zip.file('attachments.json',JSON.stringify(files,null,2));
 return {bytes:await zip.generateAsync({type:'nodebuffer'}),omitted:files.filter(f=>!f.included).length};
}
function handlers(get,{configure,reminders,notify,reveal}){
 // Handles are issued solely for this window's own saved attachments. Undo never accepts a path from the renderer.
 const handles=new Map();
 let owner;
 const service=()=>{
  const app=get();if(owner!==app.window){owner=app.window;handles.clear();}
  return app;
 };
 function current(id,version){
  const d=service().store().draft(id);
  if(d.version!==version)throw Error('草稿已變更，請重試');
  return d;
 }
 function expose(d){
  let keys=handles.get(d.id);
  if(!keys){keys=new Map();handles.set(d.id,keys);}
  const attachments=d.attachments.map(file=>{
   let key=[...keys.keys()].find(k=>keys.get(k).path===file.path);
   if(!key)key=randomUUID().replaceAll('-','');
   keys.set(key,file);
   return {...file,key};
  });
  return {...d,attachments};
 }
 function patch(d,input){
  const {title,body,type,items,keys}=input;
  if(!Array.isArray(keys)||keys.length>48||new Set(keys).size!==keys.length)throw Error('附件清單無效');
  const attachments=keys.map(k=>handles.get(d.id)?.get(k));
  if(attachments.some(x=>!x)||attachments.filter(x=>x.image).length>composition.MAX_DRAFT_IMAGES)throw Error('附件已變更，請重新整理');
  return {title,body,type,items,attachments,layout:layout(input.layout,body,attachments)};
 }
 function saveCanvas(d,input){
  const app=service(),{at,png}=input.canvas;
  const existing=d.layout?.boards?.some(b=>b.index===at);
  if(!Number.isInteger(at)||(!existing&&at!==d.attachments.length)||
     !input.layout?.boards?.some(b=>b.index===at)||!Array.isArray(input.keys)||
     input.keys.length!==d.attachments.length+(existing?0:1)||input.keys[at]!==null||
     input.keys.some((key,i)=>i!==at&&handles.get(d.id)?.get(key)?.path!==d.attachments[i]?.path))
   throw Error('畫布與草稿附件不相符');
  if(!existing&&(d.attachments.length>=48||d.attachments.filter(f=>f.image).length>=composition.MAX_DRAFT_IMAGES))
   throw Error('每份草稿最多 48 個附件，其中貼圖與畫布合計最多 '+composition.MAX_DRAFT_IMAGES+' 張');
  const attachments=d.attachments.slice();
  attachments[at]={path:'canvas.png',type:'file',image:true};
  const next=layout(input.layout,input.body,attachments);
  const file=app.writeImage(d,png);
  attachments[at]=file;
  let saved;
  try{
   saved=app.store().saveDraft(d.id,d.version,{body:input.body,attachments,layout:next},app.settings().draftBodyLimit??100000);
  }catch(e){fs.rmSync(file.path,{force:true});throw e;}
  return expose(saved);
 }
 function savePanel(id,version,input){
  const app=service(),d=current(id,version);
  if(input.canvas)return saveCanvas(d,input);
  const value=patch(d,input);
  if(JSON.stringify(value.attachments)===JSON.stringify(d.attachments))delete value.attachments;
  return expose(app.store().saveDraft(id,version,value,app.settings().draftBodyLimit??100000));
 }
 function duplicate(id,version,input){
  const app=service(),store=app.store(),d=current(id,version),v=patch(d,input);
  const copy=store.createDraft(),created=[];
  try{
   let out=copy;
   v.attachments=v.attachments.map(file=>{
    if(!file.image)return file;
    const index=d.attachments.findIndex(a=>a.path===file.path);
    const bytes=Buffer.from(app.image(id,index).split(',')[1],'base64');
    out=app.paste(out.id,out.version,bytes);
    const result=out.attachments.at(-1);created.push(result.path);return result;
   });
   return expose(store.saveDraft(copy.id,out.version,v,app.settings().draftBodyLimit===0?0:Math.max(d.body.length,app.settings().draftBodyLimit??100000)));
  }catch(error){
   store.deleteDraft(copy.id,store.draft(copy.id).version);
   for(const file of created)fs.rmSync(file,{force:true});
   throw error;
  }
 }
 async function choose(id,version,folder,method,index){
  const app=service(),d=current(id,version),relink=index!==undefined;
  if(relink&&(!Number.isInteger(index)||!d.attachments[index]))throw Error('附件已移除');
  const r=await app.dialog.showOpenDialog(app.window?.host||app.window,{title:relink?'重新連結來源':'加入附件',properties:[folder?'openDirectory':'openFile',...relink?[]:['multiSelections']]});
  if(r.canceled||!r.filePaths.length)return {canceled:true};
  if(!relink)return app.attach(id,version,r.filePaths,method);
  const source=locationPath(r.filePaths[0]);
  return withIntranetPaths([source],()=>{
   const {path:filename,type}=inspectLinks([source])[0],prev=d.attachments[index];
   if(type!==prev.type||path.extname(filename).toLowerCase()!==path.extname(prev.path).toLowerCase()&&type==='file'||d.attachments.some((f,i)=>i!==index&&f.path===filename))throw Error('請選擇相同類型、尚未加入的附件');
   if(d.layout?.boards?.some(b=>b.index===index))throw Error('畫布只可編輯或另存圖片');
   const attachments=d.attachments.with(index,{path:filename,type});
   return app.store().saveDraft(id,version,{attachments,layout:d.layout});
  });
 }
 async function inspect(id,version,index,action,options){
  const app=service(),file=current(id,version).attachments[index];
  if(!Number.isInteger(index)||!file)throw Error('附件已移除');
  const src=file.path;
  if(action==='reveal')return withIntranetPaths([src],()=>{inspectLinks([src]);reveal(src);return true;});
  if(action==='stat')return withIntranetPaths([src],async()=>{inspectLinks([src]);return {size:(await fs.promises.lstat(src)).size};});
  if(action==='ocr'){
   // Never let a renderer choose a path, system command, language code or engine flags.
   const ocr=require('./windows-ocr');
   if(!options)return ocr.recognize(src);
   if(!picture(src)||!['auto','eng','chi_tra','chi_sim'].includes(options.lang)||
    ocr.imageData(options.data)?.[1]!=='png')throw Error('OCR 圖片或語言無效');
   const language={auto:'',eng:'en-US',chi_tra:'zh-Hant',chi_sim:'zh-Hans'}[options.lang];
   const result=await ocr.recognizeData(options.data,{language,lineBreaks:true});
   current(id,version);
   return {text:result.text,language:result.language};
  }
  if(action==='source'&&picture(src)){
   const original=await require('./document-preview').readSelectedPreview(src);
   current(id,version);
   if(original.type!=='image')throw Error('圖片無法讀取');
   return {data:original.data,size:original.size};
  }
  if(action==='thumb'&&picture(src)){
   const r=await require('./document-preview').readSelectedPreview(src);
   if(r.type!=='image')throw Error('圖片無法預覽');
   const image=app.nativeImage.createFromDataURL(r.data);
   if(image.isEmpty())throw Error('圖片無法讀取');
   return {data:image.getSize().width>920?image.resize({width:920}).toDataURL():image.toDataURL(),size:r.size};
  }
  if(!['inline','window','system'].includes(action))throw Error('附件操作無效');
  return app.onPreview(src,action,app.window?.host||app.window);
 }
 async function output(id,version,{kind,name,index,suffix,recovery,selection,canvas}){
  const app=service(),original=current(id,version);
  let d=original;
  if(recovery){
   const value=patch(original,recovery);
   const model=require('./notes-model');
   model.text(value.title,200,'草稿標題');model.text(value.body,10000000,'草稿正文');
   if(value.type!=='text'&&!model.structured.isType(value.type))throw Error('草稿類型無效');
   value.items=value.type==='text'?[]:model.structured.normalize(value.type,value.items);
   d={...original,...value};
  }
  const file=d.attachments[index];
  let selected,rendered;
  if(selection!==undefined){
   if(kind!=='zip'||recovery||!Array.isArray(selection)||!selection.length||selection.length>48||
      new Set(selection).size!==selection.length||selection.some(i=>!Number.isInteger(i)||!picture(d.attachments[i]?.path||'')||d.attachments[i].type!=='file'))
    throw Error('所選圖片無效');
   selected=selection.map(i=>d.attachments[i]);
  }
  if(canvas!==undefined){
   if(kind!=='pic'||recovery||index!==undefined)throw Error('畫布匯出格式無效');
   const {pngBytes}=require('./draft-notes');
   const image=app.nativeImage.createFromBuffer(pngBytes(canvas));
   if(image.isEmpty())throw Error('畫布圖片無效');
   rendered=pngBytes(image.toPNG());
  }
  if(!['pic','zip','md','txt'].includes(kind))throw Error('匯出類型無效');
  if(!rendered&&kind==='pic'&&(!Number.isInteger(index)||!picture(file?.path||'')))throw Error('請選擇圖片');
  if(!['zip','pic'].includes(kind)&&!d.body.trim()&&!d.items.length)throw Error('沒有可匯出的文字，請選圖片或 ZIP');
  const extension=rendered?'png':kind==='pic'?path.extname(file.path).slice(1):kind==='zip'?'zip':ext.extension(suffix);
  const r=await app.dialog.showSaveDialog(app.window?.host||app.window,{defaultPath:clean(name)+'.'+extension,filters:['pic','zip'].includes(kind)?[{name:extension.toUpperCase(),extensions:[extension]}]:ext.filters(extension)});
  if(r.canceled||!r.filePath)return {canceled:true};
  const dest=assertLocalPath(r.filePath);
  if(inside(path.dirname(app.imageDir),dest)||[...original.attachments,...d.attachments].some(f=>f.path.toLowerCase()===dest.toLowerCase()))throw Error('請選擇程式資料目錄和原始附件以外的位置');
  const suffixOut=ext.extension(path.extname(dest));
  if(['pic','zip'].includes(kind)&&suffixOut!==extension.toLowerCase())throw Error('副檔名與格式不符');
  let bytes,omitted=0;
  if(selected){
   const zip=new (require('jszip'))();
   const names=uniqueNames(d);
   let remaining=limit;
   for(const f of selected){
    const data=await withIntranetPaths([f.path],()=>{
     inspectLinks([f.path]);
     return readStableBytes(f.path,{maxBytes:remaining,label:'所選圖片'});
    });
    remaining-=data.length;
    zip.file(names[d.attachments.indexOf(f)],data);
   }
   bytes=await zip.generateAsync({type:'nodebuffer'});
  }else if(rendered)bytes=rendered;
  else if(kind==='zip')({bytes,omitted}=await archive(d));
  else if(kind==='pic'){
   const r=await require('./document-preview').readSelectedPreview(file.path);
   if(r.type!=='image')throw Error('圖片無效');bytes=Buffer.from(r.data.split(',')[1],'base64');
  }else bytes=kind==='md'?markdown(d,uniqueNames(d),false):require('./draft-notes').draftText(d);
  current(id,version);
  if(fs.existsSync(dest)){const st=fs.lstatSync(dest);if(!st.isFile()||st.isSymbolicLink()||st.nlink!==1)throw Error('請選擇一般檔案');}
  fs.writeFileSync(dest,bytes);return {path:dest,omitted};
 }
 function setPanel(input){
  const allowed=['draftShortcut','draftDropMode','draftPreviewMode','draftReminders','draftAfterTransfer','draftLocalShortcuts','draftBodyLimit','draftListWidth','draftBodyHeight','draftWindowHeight','draftWindowWidth','draftRememberWindow','draftImageHeight','stickers'];
  if(!input||Object.keys(input).some(k=>!allowed.includes(k)))throw Error('草稿偏好無效');
  const patch={...input};
  if(Object.hasOwn(patch,'stickers')){
   const prev=service().settings().desktopStickers;
   patch.desktopStickers={...prev,sources:{...prev?.sources,draft:patch.stickers}};delete patch.stickers;
  }
  configure(patch);return true;
 }
 const schedule=()=>reminders().list().items.filter(x=>x.standalone);
 function updateReminder(id,changes){
  const old=schedule().find(r=>r.id===id);
  if(!old)throw Error('提醒已變更，請重新整理');
  if(!changes)reminders().remove(id);
  else {
   if(service().settings().draftReminders===false)throw Error('草稿提醒已停用');
   reminders().save({...old,at:changes.at,repeat:changes.repeat,standalone:{...old.standalone,title:changes.title}});
  }
  notify(reminders().list());return schedule();
 }
 function recordReminder(id){
  const app=service(),doc=app.store().get().document;
  if(!doc.records.some(r=>r.id===id&&require('./notes-model').live(doc,r)))throw Error('紀錄已不存在');
  app.onRemind(id);
 }
 // Probe the codec on a private connection. No user tables, files or paths are accepted.
 function probe(){
  const {DatabaseSync}=require('node:sqlite');
  const db=new DatabaseSync(':memory:');
  try{
   const data=layout({refs:[{index:0,offset:1,width:50,align:'right',x:12,fold:true}],
    code:true,lang:'plsql',boards:[{index:0,board:{bg:'#ffffff',grid:true,snap:true,
     items:[{kind:'text',text:'測試',size:18,x:20,y:20,w:240,h:90,rot:0,color:'#102040'}]}}]},'甲乙',[{path:'sample.png',image:true}]);
   db.exec('CREATE TABLE sample(payload TEXT)');
   db.prepare('INSERT INTO sample VALUES (?)').run(JSON.stringify(data));
   return db.prepare('SELECT payload FROM sample').get().payload===JSON.stringify(data);
  }finally{db.close();}
 }
 function scanAssets(){
  const wasm=fs.readFileSync(require.resolve('tesseract.js-core/tesseract-core-lstm.wasm'));
  const lang=path.join(path.dirname(require.resolve('@tesseract.js-data/eng')),'4.0.0_best_int','eng.traineddata.gz');
  const model=require('node:zlib').gunzipSync(fs.readFileSync(lang),{maxOutputLength:16*1024*1024});
  return {wasm,model};
 }
 return {probe,scanAssets,recordReminder,panelRead:id=>expose(service().store().draft(id)),savePanel,duplicate,choose,inspect,output,setPanel,schedule,updateReminder};
}
module.exports={layout,reconcile,handlers,archive,markdown};
