'use strict';

const M=require('./notes-model');
const path=require('node:path');
const web=require('./web-link-model');
const {locationPath}=require('./notes-location-links');
const {parentPath}=require('./favorites-batch');
const LIMIT=100;
const SOURCES=['workspace','tracking','favorites','draft','worksets'];
const TAG_SCOPES=['favorites','workspace','tracking'];
const DIMENSIONS={width:[120,1200,280],height:[100,1000,245],collapsedWidth:[120,1200,280],collapsedHeight:[24,96,36]};
const FILE_HEADERS={favorite:{prefix:['none','folder','tag'],title:['label','name','path']},tracking:{prefix:['none','folder','query'],title:['name','path']}};
const ATTACHMENT_MENU=['open','show','copy-name','copy-path','copy-location'];
const DEFAULTS={background:'#ffffff',headerBackground:'#d5eaf8',opacity:100,openClick:'single',locationClick:'single',showGrip:false,showAttachmentHint:false,size:Object.fromEntries(Object.entries(DIMENSIONS).map(([key,[,,fallback]])=>[key,fallback])),sources:Object.fromEntries(SOURCES.map(key=>[key,true])),headers:{},
 favorite:{prefix:'none',title:'label'},tracking:{prefix:'none',title:'name'},startupVisibility:'visible',imageOpen:'external',
 showStickerType:true,favoriteAttachmentLabel:true,showAttachmentName:true,showAttachmentLocation:true,attachmentView:'table',
 attachmentMenu:Object.fromEntries(ATTACHMENT_MENU.map(action=>[action,true]))};
const object=value=>value&&typeof value==='object'&&!Array.isArray(value);
const fieldKey=value=>typeof value==='string'&&(value==='title'||M.ID.test(value));

function settings(input,strict=false){
 const value=object(input)?input:{},result={...structuredClone(DEFAULTS)};
 const requireValid=(valid)=>{if(!valid&&strict)throw Error('桌面便條設定無效');return valid;};
 requireValid(value===input);
 for(const key of ['background','headerBackground'])if(Object.hasOwn(value,key)&&requireValid(typeof value[key]==='string'&&/^#[\da-f]{6}$/i.test(value[key])))result[key]=value[key].toLowerCase();
 if(Object.hasOwn(value,'opacity')&&requireValid(Number.isInteger(value.opacity)&&value.opacity>=40&&value.opacity<=100))result.opacity=value.opacity;
 for(const key of ['openClick','locationClick'])if(Object.hasOwn(value,key)&&requireValid(['single','double'].includes(value[key])))result[key]=value[key];
 for(const key of ['showGrip','showAttachmentHint','showStickerType','favoriteAttachmentLabel','showAttachmentName','showAttachmentLocation']){
  if(Object.hasOwn(value,key)&&requireValid(typeof value[key]==='boolean'))result[key]=value[key];
 }
 if(Object.hasOwn(value,'attachmentView')&&requireValid(['table','icons','icons-preview'].includes(value.attachmentView)))result.attachmentView=value.attachmentView;
 if(Object.hasOwn(value,'attachmentMenu')&&requireValid(object(value.attachmentMenu))){
  for(const action of ATTACHMENT_MENU){
   if(Object.hasOwn(value.attachmentMenu,action)&&requireValid(typeof value.attachmentMenu[action]==='boolean'))result.attachmentMenu[action]=value.attachmentMenu[action];
  }
 }
 if(Object.hasOwn(value,'startupVisibility')&&requireValid(['previous','hide','show','visible'].includes(value.startupVisibility)))result.startupVisibility=value.startupVisibility;
 if(Object.hasOwn(value,'imageOpen')&&requireValid(['external','internal'].includes(value.imageOpen)))result.imageOpen=value.imageOpen;
 if(Object.hasOwn(value,'size')&&requireValid(object(value.size)))for(const [key,[min,max]] of Object.entries(DIMENSIONS)){
  const size=value.size[key];
  if(Object.hasOwn(value.size,key)&&requireValid(Number.isInteger(size)&&size>=min&&size<=max))result.size[key]=size;
 }
 if(Object.hasOwn(value,'sources')&&requireValid(object(value.sources)))for(const key of SOURCES){
  if(Object.hasOwn(value.sources,key)&&requireValid(typeof value.sources[key]==='boolean'))result.sources[key]=value.sources[key];
 }
 if(Object.hasOwn(value,'headers')&&requireValid(object(value.headers))){
  const entries=Object.entries(value.headers);
  requireValid(entries.length<=M.LIMITS.sheets);
  for(const [id,row] of entries.slice(0,M.LIMITS.sheets)){
   if(!requireValid(M.ID.test(id)&&object(row)&&fieldKey(row.item)&&(row.master===''||fieldKey(row.master))))continue;
   result.headers[id]={master:row.master,item:row.item};
  }
 }
 for(const [kind,options] of Object.entries(FILE_HEADERS)){
  if(!Object.hasOwn(value,kind)||!requireValid(object(value[kind])))continue;
  for(const [key,choices] of Object.entries(options)){
   if(Object.hasOwn(value[kind],key)&&requireValid(choices.includes(value[kind][key])))result[kind][key]=value[kind][key];
  }
 }
 return result;
}

function desktopLayout(value){
 const layouts={};
 for(const [key,layout] of Object.entries(object(value?.layouts)?value.layouts:{}).slice(0,LIMIT)){
  const parts=key.split(':'),id=parts.at(-1);
  if(!M.ID.test(id)||parts.length>2||parts.length===2&&!['favorite','tracking','tag','draft','workset'].includes(parts[0]))continue;
  const bounds=layout?.bounds;
  if(!bounds||!['x','y','width','height'].every(field=>Number.isSafeInteger(bounds[field]))||bounds.width<1||bounds.height<1||bounds.width>1200||bounds.height>1000)continue;
  const {x,y,width,height}=bounds;
  const size=layout.expanded;
  const expanded=Number.isInteger(size?.width)&&size.width>0&&size.width<=1200&&Number.isInteger(size.height)&&size.height>0&&size.height<=1000?
   {width:size.width,height:size.height}:null;
  const collapsedWidth=Number.isInteger(layout.collapsedWidth)&&layout.collapsedWidth>0&&layout.collapsedWidth<=1200?layout.collapsedWidth:null;
  layouts[key]={bounds:{x,y,width,height},expanded,collapsedWidth,collapsed:layout.collapsed===true,headerAtBottom:layout.collapsed!==true&&layout.headerAtBottom===true,
   ...(layout.hidden===true?{hidden:true}:{})};
 }
 return {hidden:value?.hidden===true,layouts};
}
function filePins(input){
 if(!Array.isArray(input)||input.length>LIMIT)throw Error('檔案便條釘選資料無效');
 const keys=new Set();
 return input.map(pin=>{
  if(!pin||!['favorite','tracking','tag','draft','workset'].includes(pin.kind))throw Error('檔案便條來源無效');
  const id=M.id(pin.id),key=fileKey(pin.kind,id);
  if(keys.has(key))throw Error('檔案便條釘選重複');
  keys.add(key);
  if(['favorite','draft','workset'].includes(pin.kind))return {kind:pin.kind,id};
  if(pin.kind==='tag'){
   if(!TAG_SCOPES.includes(pin.scope))throw Error('便條標籤來源無效');
   return {kind:'tag',id,scope:pin.scope,tag:tagName(pin.tag)};
  }
  const identity={};
  for(const key of ['dev','ino','birthtimeNs']){
   if(typeof pin.identity?.[key]!=='string'||!/^-?\d{1,40}$/.test(pin.identity[key]))throw Error('追蹤檔案識別資料無效');
   identity[key]=pin.identity[key];
  }
  if(!['file','folder'].includes(pin.type))throw Error('追蹤位置類型無效');
  return {kind:'tracking',id,path:locationPath(pin.path),type:pin.type,identity,queryId:M.id(pin.queryId),queryName:M.text(pin.queryName,200,'追蹤搜尋名稱')};
 });
}

function tagName(value){
 const tag=M.text(value,32,'便條標籤',true).trim();
 if(/[\x00-\x1f]/.test(tag))throw Error('便條標籤無效');
 return tag;
}
function fileKey(kind,id){return kind+':'+id;}
function pathName(filepath){return (path.win32.isAbsolute(filepath)&&!path.posix.isAbsolute(filepath)?path.win32:path).basename(filepath)||filepath;}
function attachmentLabel(prefs,filepath,favorite,explicitLabel){
 return explicitLabel||(prefs.favoriteAttachmentLabel?favorite?.label:'')||pathName(filepath);
}
function attachmentRow(kind,path,label=pathName(path)){
 return {kind,path,label,location:parentPath(path)};
}
function headline(prefix,title){return [prefix,title].filter(Boolean).join(' · ');}
const colorText=hex=>{
 const [r,g,b]=hex.slice(1).match(/../g).map(value=>{
  const component=parseInt(value,16)/255;
  return component<=0.04045?component/12.92:Math.pow((component+0.055)/1.055,2.4);
 });
 return r*0.2126+g*0.7152+b*0.0722>0.179?'#000000':'#ffffff';
};

function headingFields(sheet){
 return [{id:'title',label:'紀錄標題'},...sheet.fields.filter(field=>!['relation','table','checklist'].includes(field.type)).map(({id,label})=>({id,label}))];
}
function tableOptions(doc){
 const sheets=new Map(doc.sheets.filter(sheet=>!sheet.deletedAt).map(sheet=>[sheet.id,sheet]));
 return [...sheets.values()].map(sheet=>{
  const parent=M.parentField(doc,sheet),master=parent&&sheets.get(parent.targetSheetId);
  return {id:sheet.id,name:sheet.name,group:doc.areas.find(area=>area.id===sheet.areaId)?.name||'',itemFields:headingFields(sheet),masterFields:master?headingFields(master):[]};
 });
}
function headingValue(doc,sheet,record,key){
 const field=key!=='title'&&sheet?.fields.find(field=>field.id===key);
 const value=field?M.cell(doc,field,record.values[field.id]):'';
 return String(value).trim().replace(/\s+/g,' ').slice(0,200)||record.title;
}

function recordDetail(doc,record,prefs,records,sheets,favorites){
 const sheet=sheets.get(record.sheetId),parent=M.parentField(doc,sheet),rule=prefs.headers[sheet.id]||{master:'title',item:'title'};
 const masters=rule.master&&parent?(record.values[parent.id]||[]).slice(0,5)
  .map(id=>records.get(id)).filter(master=>master&&M.live(doc,master))
  .map(master=>headingValue(doc,sheets.get(master.sheetId),master,rule.master)):[];
 const links=record.fileLinks.map((link,index)=>{
  const favorite=favorites.get(link.favoriteId),filepath=favorite?.path||link.path;
  return {...attachmentRow('file',filepath,attachmentLabel(prefs,filepath,favorite,link.label)),type:favorite?.type||link.type,index};
 });
 const seen=new Set();
 const appendUrls=(value,whole=false)=>{
  for(const link of web.links(value,{whole})){
   if(links.length>=150)break;
   if(seen.has(link.url))continue;
   seen.add(link.url);
   links.push({kind:'url',label:link.text,url:link.url});
  }
 };
 appendUrls(record.notes);
 for(const field of sheet.fields)if(['url','text','longtext'].includes(field.type))appendUrls(record.values[field.id],field.type==='url');
 const {fields,notes,title}=require('./tool-views-model').logDetail(doc,record);
 return {kind:'record',title,heading:headline(masters.join('、'),headingValue(doc,sheet,record,rule.item)),
  fields,notes,links,version:record.version,visit:'在工作區開啟'};
}

function locationDetail(pin,item,prefs){
 const fallback=pin.kind==='favorite'?'收藏已移除':'追蹤結果';
 const filepath=item?.path,title=item?.label||item?.name||(filepath?pathName(filepath):fallback),fields=[];

 if(item?.tags?.length)fields.push({label:'標籤',value:item.tags.join('、')});
 if(pin.kind==='tracking')fields.push({label:'追蹤搜尋',value:pin.queryName});
 const {prefix,title:titleMode}=prefs[pin.kind];
 const prefixValue=prefix==='folder'&&filepath?pathName((/^(?:[a-z]:|\\\\)/i.test(filepath)?path.win32:path).dirname(filepath)):
  prefix==='tag'?item?.tags?.[0]:prefix==='query'?pin.queryName:'';
 const itemTitle=titleMode==='path'?filepath:titleMode==='name'&&filepath?pathName(filepath):title;
 return {kind:pin.kind,title,heading:headline(prefixValue,itemTitle||title),fields,links:filepath?[{...attachmentRow('item',filepath,attachmentLabel(prefs,filepath,pin.kind==='favorite'?item:null)),type:item.type}]:[],notes:item?item.status==='missing'?'位置暫時無法使用。':'':'收藏已移除。',
  visit:item?(pin.kind==='favorite'?'在我的收藏開啟':'開啟追蹤搜尋'):''};
}

function tagDetail(pin,items,links,overflow,showStickerType=true){
 const scope={favorites:'檔案／資料夾收藏',workspace:'工作區收藏',tracking:'Everything 追蹤'}[pin.scope];
 return {kind:'tag',scope:pin.scope,title:pin.tag,heading:headline(showStickerType?scope:'',pin.tag),fields:[],
  links,items:pin.scope==='favorites'?[]:items.slice(0,20).map(item=>item.title||item.name||'已移除的工作區項目'),
  notes:items.length?(overflow?'便條顯示前 100 個檔案／資料夾。':''):'目前沒有符合此標籤的項目。',
  visit:items.length?'開啟標籤分類':''};
}

function draftDetail(draft,limit,showStickerType=true){
 const title=draft.title.trim()||draft.body.split(/\r?\n/).find(line=>line.trim())?.trim().slice(0,160)||draft.items[0]?.label||'未命名草稿';
 const items=M.structured.isType(draft.type)?M.structured.format(draft.type,draft.items):'';
 const links=draft.attachments.map((item,index)=>({...attachmentRow('draft-file',item.path),type:item.type,index,version:draft.version}));
 return {kind:'draft',title,heading:headline(showStickerType?'草稿筆記':'',title),fields:[],notes:items.slice(0,12000),links,visit:'在草稿筆記開啟',
  draft:{body:draft.body,version:draft.version,maxLength:limit?Math.max(limit,draft.body.length):null}};
}

function worksetDetail(workset,favorites,records,sheets,prefs){
 const links=workset.favoriteIds.flatMap(id=>{
  const item=favorites.get(id);
  return item?[{...attachmentRow('workset-favorite',item.path,attachmentLabel(prefs,item.path,item)),type:item.type,id}]:[];
 });
 for(const [index,raw] of (workset.paths||[]).entries()){
  // Older profiles can contain an invalid direct path. Retain the rest of the set.
  try{links.push({...attachmentRow('workset-path',locationPath(raw)),index});}catch{}
 }
 const worksetRecords=workset.recordIds.map(id=>{
  const record=records.get(id);
  if(!record)return {id,title:'紀錄已移除',available:false};
  return {id,title:record.title,available:true,version:record.version,sheetVersion:sheets.get(record.sheetId).version};
 });
 const missing=workset.favoriteIds.length+(workset.paths?.length||0)-links.length;
 return {kind:'workset',title:workset.name,heading:headline(prefs.showStickerType?'工作集':'',workset.name),fields:[],
  links,worksetRecords,notes:missing?'有 '+missing+' 個位置無法顯示。':'',visit:'在工作集開啟'};
}

function worksetRecordSummary(doc,record){
 const sheet=doc.sheets.find(item=>item.id===record.sheetId),fields=[];
 const {logValue}=require('./tool-views-model');
 for(const field of sheet.fields){
  if(['longtext','relation'].includes(field.type)||M.structured.isType(field.type))continue;
  const value=logValue(doc,record,field).trim();
  if(!value)continue;
  const [link]=web.links(value,{whole:true});
  fields.push(link?
   {label:field.label,value:new URL(link.url).host,fieldId:field.id,url:link.url}:
   {label:field.label,value:value.length>160?value.slice(0,159)+'…':value});
  if(fields.length===3)break;
 }
 return {sheet:sheet.name,fields};
}

module.exports={desktopLayout,worksetRecordSummary,attachmentLabel,attachmentRow,draftDetail,worksetDetail,LIMIT,SOURCES,TAG_SCOPES,tagName,tagDetail,DEFAULTS,DIMENSIONS,FILE_HEADERS,settings,filePins,fileKey,tableOptions,recordDetail,locationDetail,colorText,pathName};
