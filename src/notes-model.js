'use strict';
(() => {
 const web=typeof module!=='undefined'&&module.exports?require('./web-link-model'):window.webLinkModel;
 const structured=typeof module!=='undefined'&&module.exports?require('./structured-note-model'):window.structuredNoteModel;
 const TYPES={...structured.TYPES,text:'文字',longtext:'長文字',number:'數字',date:'日期',checkbox:'勾選',select:'單選',multiselect:'多選',phone:'電話',email:'Email',url:'網址',relation:'關聯紀錄'};
 const COPY_TEXT_TYPES=Object.freeze(['text','longtext','phone','email','url']);
 const TEMPLATES={clients:{name:'客戶管理',description:'客戶主檔；聯絡人、文件／位置、紀錄及合約明細'},projects:{name:'專案管理',description:'專案、任務、會議紀錄'},assets:{name:'設備管理',description:'設備、維修紀錄、供應商'},knowledge:{name:'知識筆記',description:'主題、筆記、參考資料'},inventory:{name:'物品管理',description:'物品、出入紀錄、存放位置'}};
 const LIMITS={areas:50,sheets:100,fields:50,records:5000,bytes:20*1024*1024};
 const ID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
 const fail=message=>{throw new Error(message);};
 const clone=value=>JSON.parse(JSON.stringify(value));
 const isObject=value=>value&&typeof value==='object'&&!Array.isArray(value);
 function text(value,max,label,required=false){if(typeof value!=='string'||value.length>max||value.includes('\0')||required&&!value.trim())fail(label+'無效或過長');return value;}
 function id(value){if(typeof value!=='string'||!ID.test(value))fail('識別碼無效');return value;}
 function strings(value,max,count,label){if(!Array.isArray(value)||value.length>count)fail(label+'數量無效');return [...new Set(value.map(item=>text(item,max,label,true).trim()))];}
 function date(value){if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(Date.parse(value+'T00:00:00Z'))||new Date(value+'T00:00:00Z').toISOString().slice(0,10)!==value)fail('日期格式無效');return value;}
 const activeSheet=(doc,sheetId)=>doc.sheets.find(sheet=>sheet.id===sheetId&&!sheet.deletedAt);
 const live=(doc,record)=>!record.deletedAt&&Boolean(activeSheet(doc,record.sheetId));
 function normalizeDocument(input){
  if(!isObject(input)||![1,2,3].includes(input.schemaVersion)||!Array.isArray(input.sheets)||input.sheets.length>LIMITS.sheets||!Array.isArray(input.records)||input.records.length>LIMITS.records)fail('資料工作區格式或數量無效');
  const doc={schemaVersion:3,id:id(input.id),name:text(input.name,100,'工作區名稱',true),areas:[],sheets:[],records:[]};
  const used=new Set();const unique=value=>{id(value);if(used.has(value))fail('識別碼重複');used.add(value);return value;};
  if(input.areas!==undefined&&(!Array.isArray(input.areas)||input.areas.length>LIMITS.areas))fail('工作區群組數量無效');
  for(const area of input.areas||[]){if(!isObject(area))fail('工作區群組無效');const category=area.category===undefined?'':text(area.category,60,'主檔分類').trim();doc.areas.push({id:unique(area.id),name:text(area.name,100,'群組名稱',true).trim(),masterSheetId:area.masterSheetId==null?null:id(area.masterSheetId),...(category?{category}:{})});}
  const meta=value=>({version:Number.isSafeInteger(value.version)&&value.version>0?value.version:1,createdAt:text(value.createdAt,40,'建立時間',true),updatedAt:text(value.updatedAt,40,'修改時間',true),deletedAt:value.deletedAt===null||value.deletedAt===undefined?null:text(value.deletedAt,40,'刪除時間',true)});
  for(const source of input.sheets){
   if(!isObject(source)||!Array.isArray(source.fields)||source.fields.length>LIMITS.fields)fail('表格欄位無效');
   const sheet={id:unique(source.id),name:text(source.name,100,'表格名稱',true).trim(),areaId:source.areaId==null?null:id(source.areaId),fields:[],...meta(source)};
   for(const field of source.fields){
    if(!isObject(field)||!Object.hasOwn(TYPES,field.type))fail('欄位類型無效');
    const options=['select','multiselect'].includes(field.type)?strings(field.options,100,100,'選項'):[];
    const colors=field.optionColors;
    if(colors!==undefined&&!isObject(colors))fail('選項顏色格式無效');
    const entries=options.filter(option=>Object.hasOwn(colors||{},option)).map(option=>{
     const color=colors[option];
     if(typeof color!=='string'||!/^#[0-9a-f]{6}$/i.test(color))fail('選項顏色請使用六位十六進位色碼');
     return [option,color.toLowerCase()];
    });
    sheet.fields.push({id:unique(field.id),label:text(field.label,80,'欄位名稱',true).trim(),type:field.type,options,...(entries.length?{optionColors:Object.fromEntries(entries)}:{}),targetSheetId:field.type==='relation'?id(field.targetSheetId):null});
   }
   doc.sheets.push(sheet);
  }
  const sheets=new Map(doc.sheets.map(sheet=>[sheet.id,sheet]));
  for(const sheet of doc.sheets)if(sheet.areaId&&!doc.areas.some(area=>area.id===sheet.areaId))fail('表格所屬群組不存在');
  for(const area of doc.areas)if(area.masterSheetId&&sheets.get(area.masterSheetId)?.areaId!==area.id)fail('主表必須屬於同一工作區群組');
  for(const sheet of doc.sheets)for(const field of sheet.fields)if(field.type==='relation'&&!sheets.has(field.targetSheetId))fail('關聯目標表格不存在');
  for(const source of input.records){
   if(!isObject(source)||!sheets.has(source.sheetId)||!isObject(source.values))fail('紀錄所屬表格或欄位資料無效');
   const record={id:unique(source.id),sheetId:source.sheetId,title:text(source.title,200,'紀錄標題',true).trim(),notes:text(source.notes,100000,'筆記'),tags:strings(source.tags,32,20,'標籤'),values:{},fileLinks:[],favoriteTagLinks:[],...meta(source)};
   const sheet=sheets.get(record.sheetId),fields=new Map(sheet.fields.map(field=>[field.id,field]));
   for(const key of Object.keys(source.values))if(!fields.has(key))fail('紀錄包含不存在的欄位');
   for(const field of sheet.fields){
    const value=source.values[field.id];if(value===undefined||value===null||value==='')continue;
    if(field.type==='number'){if(typeof value!=='number'||!Number.isFinite(value))fail('數字欄位無效');record.values[field.id]=value;}
    else if(field.type==='checkbox'){if(typeof value!=='boolean')fail('勾選欄位無效');record.values[field.id]=value;}
    else if(field.type==='date')record.values[field.id]=date(value);
    else if(field.type==='url')record.values[field.id]=web.normalize(value);
    else if(field.type==='relation'){if(!Array.isArray(value)||value.length>500)fail('關聯數量無效');record.values[field.id]=[...new Set(value.map(id))];}
    else if(field.type==='select'){if(!field.options.includes(value))fail('單選值不在選項中');record.values[field.id]=value;}
    else if(field.type==='multiselect'){const list=strings(value,100,100,'多選');if(list.some(item=>!field.options.includes(item)))fail('多選值不在選項中');record.values[field.id]=list;}
    else if(structured.isType(field.type)){const items=structured.normalize(field.type,value);if(items.length)record.values[field.id]=items;}
    else record.values[field.id]=text(value,field.type==='longtext'?20000:2000,'欄位文字');
   }
   if(!Array.isArray(source.fileLinks)||source.fileLinks.length>100)fail('檔案連結數量無效');
   for(const link of source.fileLinks){if(!isObject(link)||!['file','folder'].includes(link.type))fail('檔案連結無效');record.fileLinks.push({favoriteId:link.favoriteId===null?null:id(link.favoriteId),path:text(link.path,4096,'檔案位置',true),label:text(link.label,200,'檔案名稱'),type:link.type});}
   if(source.favoriteTagLinks!==undefined&&(!Array.isArray(source.favoriteTagLinks)||source.favoriteTagLinks.length>20))fail('收藏標籤連結數量無效');const linkedTags=new Set();for(const link of source.favoriteTagLinks||[]){if(!isObject(link)||typeof link.authorized!=='boolean')fail('收藏標籤連結無效');const tag=text(link.tag,32,'收藏標籤',true).trim(),key=tag.toLocaleLowerCase();if(linkedTags.has(key))fail('收藏標籤連結重複');linkedTags.add(key);record.favoriteTagLinks.push({tag,authorized:link.authorized});}
   doc.records.push(record);
  }
  const records=new Map(doc.records.map(record=>[record.id,record]));
  for(const record of doc.records)for(const field of sheets.get(record.sheetId).fields)if(field.type==='relation')for(const target of record.values[field.id]||[]){if(records.get(target)?.sheetId!==field.targetSheetId)fail('關聯紀錄不存在或屬於其他表格');}
  return doc;
 }
 function linked(doc,recordId){
  const current=doc.records.find(record=>record.id===recordId);if(!current)return [];
  const ids=new Set(),sheets=new Map(doc.sheets.map(sheet=>[sheet.id,sheet]));for(const record of doc.records){const sheet=sheets.get(record.sheetId);for(const field of sheet.fields.filter(field=>field.type==='relation')){const targets=record.values[field.id]||[];if(record.id===recordId)targets.forEach(target=>ids.add(target));if(targets.includes(recordId))ids.add(record.id);}}
  ids.delete(recordId);return doc.records.filter(record=>ids.has(record.id)&&live(doc,record));
 }
 function cell(doc,field,value){if(value===null||value===undefined)return '';if(structured.isType(field.type))return structured.format(field.type,value);if(field.type==='checkbox')return value?'✓':'—';if(field.type==='relation')return value.map(id=>{const record=doc.records.find(record=>record.id===id);return record?(live(doc,record)?record.title:record.title+'（已刪除）'):'（未提供）';}).join('、');return Array.isArray(value)?value.join('、'):String(value);}
 function template(makeId,now,kind='clients'){
  if(!Object.hasOwn(TEMPLATES,kind))fail('範本不存在');
  const area={id:makeId(),name:TEMPLATES[kind].name,masterSheetId:null},doc={schemaVersion:3,id:makeId(),name:'我的資料工作區',areas:[area],sheets:[],records:[]};
  const sheet=(name,definitions)=>{const value={id:makeId(),name,areaId:area.id,fields:definitions.map(([label,type,options=[],targetSheetId=null])=>({id:makeId(),label,type,options,targetSheetId})),version:1,createdAt:now,updatedAt:now,deletedAt:null};doc.sheets.push(value);if(!area.masterSheetId)area.masterSheetId=value.id;return value;};
  if(kind==='clients'){
   const clients=sheet('客戶',[['客戶代號','text'],['狀態','select',['合作中','待跟進','已結束']],['地址','text']]);
   sheet('聯絡人',[['相關客戶','relation',[],clients.id],['職位','text'],['電話','phone'],['Email','email']]);
   sheet('文件／位置',[['相關客戶','relation',[],clients.id],['類型','select',['檔案','資料夾','標籤','其他']],['位置路徑（文字）','longtext'],['版本','text'],['日期','date']]);
   sheet('紀錄',[['相關客戶','relation',[],clients.id],['跟進日期','date'],['下次跟進','date'],['已完成','checkbox']]);
   sheet('合約',[['相關客戶','relation',[],clients.id],['開始日期','date'],['到期日期','date'],['金額','number'],['狀態','select',['草稿','生效','到期','已結束']]]);
  }else if(kind==='projects'){
   const root=sheet('專案',[['代號','text'],['負責人','text'],['截止日期','date'],['狀態','select',['規劃中','進行中','已完成','暫停']]]);
   sheet('任務',[['相關專案','relation',[],root.id],['負責人','text'],['到期日期','date'],['優先度','select',['低','中','高']],['已完成','checkbox']]);
   sheet('會議紀錄',[['相關專案','relation',[],root.id],['日期','date'],['參與者','text'],['決議','longtext']]);
  }else if(kind==='assets'){
   const root=sheet('設備',[['資產編號','text'],['型號','text'],['使用者','text'],['購入日期','date'],['狀態','select',['使用中','備用','維修中','已報廢']]]);
   sheet('維修紀錄',[['相關設備','relation',[],root.id],['日期','date'],['費用','number'],['處理內容','longtext'],['已完成','checkbox']]);
   sheet('供應商',[['相關設備','relation',[],root.id],['聯絡人','text'],['電話','phone'],['Email','email']]);
  }else if(kind==='knowledge'){
   const root=sheet('主題',[['分類','text'],['狀態','select',['整理中','已整理']]]);
   sheet('筆記',[['相關主題','relation',[],root.id],['摘要','longtext'],['日期','date']]);
   sheet('參考資料',[['相關主題','relation',[],root.id],['來源名稱','text'],['參考網址（僅文字）','text'],['摘錄','longtext']]);
  }else{
   const root=sheet('物品',[['物品編號','text'],['單位','text'],['最低存量','number'],['目前數量（手動）','number']]);
   sheet('出入紀錄',[['相關物品','relation',[],root.id],['日期','date'],['類型','select',['入庫','出庫','調整']],['數量','number'],['經手人','text']]);
   sheet('存放位置',[['相關物品','relation',[],root.id],['位置代號','text'],['說明','longtext']]);
  }
  return doc;
 }
 function scopedRecords(doc,{areaId='all',masterId=null}={}){
  const related=masterId?new Set([masterId,...linked(doc,masterId).map(record=>record.id)]):null;
  return doc.records.filter(record=>{const sheet=doc.sheets.find(sheet=>sheet.id===record.sheetId),parent=parentField(doc,sheet);return live(doc,record)&&(areaId==='all'||(sheet.areaId||'ungrouped')===areaId)&&(!related||related.has(record.id))&&(!masterId||!parent||(record.values[parent.id]||[]).includes(masterId));});
 }
 function parentField(doc,sheet){const area=doc.areas.find(area=>area.id===sheet.areaId);return area?.masterSheetId&&area.masterSheetId!==sheet.id?sheet.fields.find(field=>field.type==='relation'&&field.targetSheetId===area.masterSheetId):undefined;}
 function detailSheets(doc,areaId){return doc.sheets.filter(sheet=>sheet.areaId===areaId&&!sheet.deletedAt&&parentField(doc,sheet));}
 function missingClientDetails(doc,target){const area=doc.areas.find(area=>area.id===target||area.masterSheetId===target),sheets=area?doc.sheets.filter(sheet=>sheet.areaId===area.id):[],names=new Set(sheets.map(sheet=>sheet.name==='跟進紀錄'?'紀錄':sheet.name));return ['聯絡人','文件／位置','紀錄','合約'].filter(name=>!names.has(name));}
 function deletionPlan(doc,entries,includeDetails=false){
  if(!Array.isArray(entries)||!entries.length||entries.length>LIMITS.records||typeof includeDetails!=='boolean')fail('批次刪除範圍無效');const byId=new Map(doc.records.map(record=>[record.id,record])),selected=new Set();
  for(const entry of entries){if(!isObject(entry))fail('批次選取無效');id(entry.id);const record=byId.get(entry.id);if(selected.has(entry.id))fail('批次選取重複');if(!record||!live(doc,record)||record.version!==entry.version)fail('選取紀錄已變更或刪除，請重新整理');selected.add(entry.id);}
  const targets=new Set(selected);let sharedRetained=0;
  if(includeDetails){const roots=new Set([...selected].filter(id=>doc.areas.some(area=>area.masterSheetId===byId.get(id).sheetId)));for(const record of doc.records){if(!live(doc,record)||targets.has(record.id))continue;const sheet=doc.sheets.find(sheet=>sheet.id===record.sheetId),field=parentField(doc,sheet),parents=field?(record.values[field.id]||[]).filter(id=>byId.has(id)&&live(doc,byId.get(id))):[];if(parents.some(id=>roots.has(id))){if(parents.every(id=>roots.has(id)))targets.add(record.id);else sharedRetained++;}}}
  return {ids:[...targets],selected:selected.size,details:targets.size-selected.size,sharedRetained};
 }
 function recordContext(doc,record){const records=new Map(doc.records.map(record=>[record.id,record])),sheet=doc.sheets.find(sheet=>sheet.id===record.sheetId),area=doc.areas.find(area=>area.id===sheet.areaId),parent=parentField(doc,sheet);return {sheet:sheet.name,area:area?.name||'未分組',masters:parent?(record.values[parent.id]||[]).slice(0,5).map(id=>records.get(id)).filter(Boolean).map(record=>record.title):[],isMaster:area?.masterSheetId===sheet.id};}
 function searchRecords(doc,{query='',scope='sheet',sheetId=null,areaId='all',masterId=null,tag='',searchFields=true,searchNotes=true,searchTags=true,searchPaths=true,searchParent=true,caseSensitive=false,match='all'}={}){
  if(!['sheet','master','area','all','masters','details'].includes(scope))fail('搜尋範圍無效');text(query,256,'搜尋文字');const fold=value=>caseSensitive?value:value.toLocaleLowerCase(),tokens=fold(query.trim()).split(/\s+/).filter(Boolean),sheets=new Map(doc.sheets.map(sheet=>[sheet.id,sheet])),records=new Map(doc.records.filter(record=>live(doc,record)).map(record=>[record.id,record])),own=new Map(),areaNames=new Map(doc.areas.map(area=>[area.id,area.name]));
  const searchable=record=>{if(own.has(record.id))return own.get(record.id);const sheet=sheets.get(record.sheetId),fields=searchFields?sheet.fields.filter(field=>searchParent||field.id!==parentField(doc,sheet)?.id).map(field=>field.type==='relation'?(record.values[field.id]||[]).map(id=>records.get(id)?.title||'').join(' '):cell(doc,field,record.values[field.id])):[];const value=fold([record.title,searchNotes?record.notes:'',...(searchTags?record.tags:[]),...fields,...(searchPaths?record.fileLinks.flatMap(link=>[link.path,link.label]):[]),...(searchPaths?(record.favoriteTagLinks||[]).map(link=>link.tag):[])].join(' '));own.set(record.id,value);return value;};
  const scoped=scope==='details'?doc.records.filter(record=>parentField(doc,sheets.get(record.sheetId))):scope==='masters'?doc.records.filter(record=>doc.areas.some(area=>area.masterSheetId===record.sheetId)):scope==='all'?doc.records:scope==='sheet'?(masterId?scopedRecords(doc,{areaId,masterId}):doc.records).filter(record=>record.sheetId===sheetId):scope==='master'?(masterId?scopedRecords(doc,{areaId,masterId}):[]):scopedRecords(doc,{areaId});
  return scoped.filter(record=>{if(!live(doc,record)||tag&&!record.tags.includes(tag))return false;const sheet=sheets.get(record.sheetId),parent=parentField(doc,sheet),parents=parent?(record.values[parent.id]||[]).map(id=>records.get(id)).filter(Boolean):[],value=searchable(record)+' '+fold(areaNames.get(sheet.areaId)||'未分組')+' '+fold(sheet.name);const matches=token=>value.includes(token)||searchParent&&parents.some(parent=>searchable(parent).includes(token));return !tokens.length||(match==='any'?tokens.some(matches):tokens.every(matches));});
 }
 function clipboardText(doc,{kind,ids,sheetId,fieldId}={}){
  if(!['table','overview','csv','text'].includes(kind)||!Array.isArray(ids)||!ids.length||ids.length>LIMITS.records||new Set(ids).size!==ids.length)fail('複製範圍無效');
  const records=ids.map(value=>{id(value);const record=doc.records.find(record=>record.id===value&&live(doc,record));if(!record)fail('紀錄已變更或刪除');return record;});
  if(kind==='text'){
   if(records.length!==1)fail('請選擇一筆紀錄');
   const record=records[0],sheet=activeSheet(doc,record.sheetId);
   if(fieldId==='title')return record.title;
   if(fieldId==='notes')return text(record.notes,100000,'筆記',true);
   const field=sheet.fields.find(item=>item.id===fieldId&&COPY_TEXT_TYPES.includes(item.type));
   if(!field)fail('文字欄位已移除或不可用');
   return text(record.values[field.id],field.type==='longtext'?20000:2000,field.label,true);
  }
  if(kind==='csv'){
   if(records.length!==1)fail('請選擇一筆紀錄');
   const rows=tabularExport(doc,records[0].sheetId,ids);
   return rows.map(row=>row.map(value=>/[",\r\n]/.test(value)?'"'+value.replace(/"/g,'""')+'"':value).join(',')).join('\r\n');
  }
  if(kind==='overview'){
   if(records.length!==1)fail('請選擇一筆紀錄');const record=records[0],sheet=doc.sheets.find(sheet=>sheet.id===record.sheetId);
   return [record.title,'表格：'+sheet.name,...sheet.fields.map(field=>field.label+'：'+cell(doc,field,record.values[field.id])),'標籤：'+record.tags.join('、'),'筆記：',record.notes,'相關位置：',...record.fileLinks.map(link=>link.path),'收藏標籤連結：',...(record.favoriteTagLinks||[]).map(link=>link.tag),'相關資料：',...linked(doc,record.id).map(item=>item.title)].join('\n');
  }
  const sheet=sheetId?activeSheet(doc,sheetId):null;if(sheetId&&(!sheet||records.some(record=>record.sheetId!==sheetId)))fail('表格範圍已變更');
  const clean=value=>{let text=String(value??'').replace(/[\t\r\n]/g,' ');if(/^[\s]*[=+@-]/.test(text)||/^0\d+$/.test(text))text="'"+text;return text;};
  const rows=[['標題',...(sheet?sheet.fields.map(field=>field.label):['表格']),'標籤','筆記'],...records.map(record=>[record.title,...(sheet?sheet.fields.map(field=>cell(doc,field,record.values[field.id])):[doc.sheets.find(sheet=>sheet.id===record.sheetId).name]),record.tags.join('、'),record.notes])];
  return rows.map(row=>row.map(clean).join('\t')).join('\r\n');
 }
 function exportPackage(doc,{scope='all',id:scopeId,masterIds=[],related=false}={}){
  if(!['all','area','sheet','record','masters'].includes(scope))fail('匯出範圍無效');
  if(scope==='area'&&!doc.areas.some(area=>area.id===scopeId))fail('請選取有效的工作區群組');
  if(scope==='sheet'&&!activeSheet(doc,scopeId)||scope==='record'&&!doc.records.some(record=>record.id===scopeId&&live(doc,record)))fail('請選取有效的匯出項目');
  const branches=scope==='masters'?masterTableTree(doc).filter(branch=>masterIds.includes(branch.master.id)):[],managed=new Set(branches.flatMap(branch=>[branch.master.id,...branch.children.map(child=>child.id)]));if(scope==='masters'&&(!Array.isArray(masterIds)||!masterIds.length||new Set(masterIds).size!==masterIds.length||branches.length!==masterIds.length))fail('請重新選取有效主表');
  const activeRecords=new Map(doc.records.filter(record=>live(doc,record)).map(record=>[record.id,record])),sheetsById=new Map(doc.sheets.map(sheet=>[sheet.id,sheet]));
  let selected=doc.records.filter(record=>activeRecords.has(record.id)&&(scope==='all'||scope==='masters'&&managed.has(record.sheetId)||scope==='area'&&sheetsById.get(record.sheetId).areaId===scopeId||scope==='sheet'&&record.sheetId===scopeId||scope==='record'&&record.id===scopeId));const selectedIds=new Set(selected.map(record=>record.id));
  if(related){const roots=new Set(selectedIds);for(const record of activeRecords.values())for(const field of sheetsById.get(record.sheetId).fields.filter(field=>field.type==='relation'))if((record.values[field.id]||[]).some(id=>roots.has(id)))selectedIds.add(record.id);const queue=[...selectedIds];for(let index=0;index<queue.length;index++){const record=activeRecords.get(queue[index]);for(const field of sheetsById.get(record.sheetId).fields.filter(field=>field.type==='relation'))for(const id of record.values[field.id]||[])if(!selectedIds.has(id)&&activeRecords.has(id)){selectedIds.add(id);queue.push(id);}}}
  selected=doc.records.filter(record=>selectedIds.has(record.id)&&live(doc,record));const sheetIds=new Set(selected.map(record=>record.sheetId));if(scope==='masters')for(const id of managed)sheetIds.add(id);if(scope==='all')doc.sheets.filter(sheet=>!sheet.deletedAt).forEach(sheet=>sheetIds.add(sheet.id));if(scope==='sheet')sheetIds.add(scopeId);if(scope==='area')doc.sheets.filter(sheet=>sheet.areaId===scopeId&&!sheet.deletedAt).forEach(sheet=>sheetIds.add(sheet.id));
  let changed=true;while(changed){changed=false;for(const area of doc.areas||[])if((scope==='all'||scope==='area'&&area.id===scopeId||doc.sheets.some(sheet=>sheetIds.has(sheet.id)&&sheet.areaId===area.id))&&area.masterSheetId&&!sheetIds.has(area.masterSheetId)){sheetIds.add(area.masterSheetId);changed=true;}for(const sheet of doc.sheets.filter(sheet=>sheetIds.has(sheet.id)))for(const field of sheet.fields)if(field.type==='relation'&&!sheetIds.has(field.targetSheetId)){sheetIds.add(field.targetSheetId);changed=true;}}
  let omittedRelations=0;const data={...clone(doc),areas:clone((doc.areas||[]).filter(area=>scope==='all'||scope==='area'&&area.id===scopeId||doc.sheets.some(sheet=>sheetIds.has(sheet.id)&&sheet.areaId===area.id))),sheets:clone(doc.sheets.filter(sheet=>sheetIds.has(sheet.id))),records:clone(selected)};
  for(const record of data.records){record.fileLinks=record.fileLinks.map(link=>({...link,favoriteId:null}));record.favoriteTagLinks=record.favoriteTagLinks.map(link=>({...link,authorized:false}));for(const field of data.sheets.find(sheet=>sheet.id===record.sheetId).fields)if(field.type==='relation'&&record.values[field.id]){const before=record.values[field.id];record.values[field.id]=before.filter(id=>selectedIds.has(id)&&activeRecords.has(id));omittedRelations+=before.length-record.values[field.id].length;}}
  return {format:'BulkFileStudio.Workspace',packageVersion:3,exportedAt:new Date().toISOString(),omittedRelations,document:normalizeDocument(data)};
 }
 function readPackage(input){if(!isObject(input)||input.format!=='BulkFileStudio.Workspace'||![1,2,3,4,5].includes(input.packageVersion))fail('不是支援的 Studio 資料包');if(input.packageVersion===4&&(!isObject(input.sharing)||!isObject(input.sharing.scope)||input.sharing.scope.mode!=='masters'||!Array.isArray(input.sharing.scope.masterIds)||!input.sharing.scope.masterIds.length||input.sharing.scope.masterIds.length>100||input.sharing.scope.masterIds.some(value=>!ID.test(value))||new Set(input.sharing.scope.masterIds).size!==input.sharing.scope.masterIds.length))fail('指定共享包缺少有效範圍資訊');const doc=normalizeDocument(input.document);for(const record of doc.records){for(const link of record.fileLinks)link.favoriteId=null;for(const link of record.favoriteTagLinks)link.authorized=false;}return doc;}
 function mergeDocument(current,incoming,mode,makeId,now,{preserveSheets=new Set(),preserveAreas=new Set()}={}){
  if(!['copy','skip','update','clone'].includes(mode))fail('匯入方式無效');
  const next=normalizeDocument(current),doc=normalizeDocument(incoming);let added=0,updated=0,skipped=0;
  if(mode==='clone'){
   const result=clone(doc),incomingIds=new Set(doc.records.map(record=>record.id)),oldRecords=new Map(next.records.map(record=>[record.id,record])),oldSheets=new Map(next.sheets.map(sheet=>[sheet.id,sheet]));result.id=next.id;
   for(const sheet of result.sheets){const old=oldSheets.get(sheet.id);if(old){sheet.version=old.version+1;sheet.updatedAt=now;}}
   for(const record of result.records){const old=oldRecords.get(record.id);if(old){record.version=old.version+1;record.updatedAt=now;updated++;}else added++;}
   return {document:normalizeDocument(result),summary:{added,updated,skipped:0,removed:next.records.filter(record=>!incomingIds.has(record.id)).length,sheets:doc.sheets.length}};
  }
  if(mode==='copy'){
   const mapping=new Map();for(const area of doc.areas)mapping.set(area.id,makeId());for(const sheet of doc.sheets){mapping.set(sheet.id,makeId());for(const field of sheet.fields)mapping.set(field.id,makeId());}for(const record of doc.records)mapping.set(record.id,makeId());
   for(const area of doc.areas){area.id=mapping.get(area.id);area.name=(area.name+'（匯入副本）').slice(0,100);if(area.masterSheetId)area.masterSheetId=mapping.get(area.masterSheetId);}
   for(const sheet of doc.sheets){if(sheet.areaId)sheet.areaId=mapping.get(sheet.areaId);sheet.id=mapping.get(sheet.id);sheet.name+='（匯入副本）';sheet.name=sheet.name.slice(0,100);sheet.version=1;sheet.createdAt=sheet.updatedAt=now;for(const field of sheet.fields){field.id=mapping.get(field.id);if(field.targetSheetId)field.targetSheetId=mapping.get(field.targetSheetId);}}
   for(const record of doc.records){const sheet=incoming.sheets.find(sheet=>sheet.id===record.sheetId),values={};for(const field of sheet.fields)if(Object.hasOwn(record.values,field.id))values[mapping.get(field.id)]=field.type==='relation'?record.values[field.id].map(id=>mapping.get(id)):record.values[field.id];record.id=mapping.get(record.id);record.sheetId=mapping.get(record.sheetId);record.values=values;record.version=1;record.createdAt=record.updatedAt=now;}
   next.areas.push(...doc.areas);next.sheets.push(...doc.sheets);next.records.push(...doc.records);added=doc.records.length;
  }else{
   for(const area of doc.areas){const old=next.areas.find(value=>value.id===area.id);if(!old)next.areas.push(area);else if(mode==='update'&&!preserveAreas.has(area.id))Object.assign(old,area);}
   for(const sheet of doc.sheets){const old=next.sheets.find(value=>value.id===sheet.id);if(!old){next.sheets.push(sheet);continue;}if(preserveSheets.has(sheet.id))continue;for(const field of sheet.fields){const existing=old.fields.find(value=>value.id===field.id);if(existing){if(existing.type!==field.type||existing.targetSheetId!==field.targetSheetId)fail('欄位結構衝突，請改用另存副本');if(mode==='update'){existing.label=field.label;existing.options=[...new Set([...existing.options,...field.options])];
      if(existing.optionColors||field.optionColors){
       const retained=Object.entries(existing.optionColors||{}).filter(([option])=>!field.options.includes(option));
       existing.optionColors=Object.fromEntries([...retained,...Object.entries(field.optionColors||{})]);
      }}}else old.fields.push(field);}if(mode==='update'){old.areaId=sheet.areaId;old.name=sheet.name;old.updatedAt=now;old.version++;}}
   for(const record of doc.records){const index=next.records.findIndex(value=>value.id===record.id);if(index<0){next.records.push(record);added++;}else if(mode==='skip')skipped++;else{if(next.records[index].sheetId!==record.sheetId)fail('紀錄所屬表格衝突，請改用另存副本');const local=next.records[index];
    if(preserveSheets.size)for(const field of doc.sheets.find(sheet=>sheet.id===record.sheetId).fields){
     if(field.type==='relation'&&preserveSheets.has(field.targetSheetId))delete record.values[field.id];
    }
    record.values={...local.values,...record.values};record.version=local.version+1;record.updatedAt=now;next.records[index]=record;updated++;}}
  }
  for(const area of next.areas)if(area.masterSheetId&&next.sheets.find(sheet=>sheet.id===area.masterSheetId)?.areaId!==area.id)area.masterSheetId=null;
  return {document:normalizeDocument(next),summary:{added,updated,skipped,sheets:doc.sheets.length}};
 }
 function filterDue(doc,records,fieldId,period,now=new Date()){
  if(!period||period==='all')return records;const day=new Date(now.getFullYear(),now.getMonth(),now.getDate()),today=day.getTime(),end=new Date(day);end.setDate(end.getDate()+Number(period||0));const upper=end.getTime();
  return records.filter(record=>{const sheet=doc.sheets.find(sheet=>sheet.id===record.sheetId),values=fieldId==='updatedAt'?[record.updatedAt.slice(0,10)]:fieldId?[record.values[fieldId]]:sheet.fields.filter(field=>field.type==='date').map(field=>record.values[field.id]);return values.some(value=>{if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const [y,m,d]=value.split('-').map(Number),date=new Date(y,m-1,d).getTime();return period==='overdue'?date<today:date>=today&&date<=upper;});});
 }
 function parseTSV(text,options){return parseDelimited(text,'\t',options);}
 function parseCSV(text,options){return parseDelimited(typeof text==='string'?text.replace(/^\uFEFF/,''):text,',',options);}
 function parseDelimited(text,delimiter,{limit=500}={}){
  if(!Number.isSafeInteger(limit)||limit<1||limit>50000)fail('貼上數量上限無效');
  if(typeof text!=='string'||text.length>2*1024*1024)fail('貼上內容超過 2 MB');const rows=[[]];let cell='',quoted=false,closed=false,count=0;
  const push=()=>{if(++count>limit)fail('每次最多貼上 '+limit+' 格');rows[rows.length-1].push(cell);cell='';closed=false;};
  for(let i=0;i<text.length;i++){const ch=text[i];if(quoted){if(ch==='"'){if(text[i+1]==='"'){cell+='"';i++;}else{quoted=false;closed=true;}}else cell+=ch;continue;}if(ch==='"'&&!cell&&!closed){quoted=true;continue;}if(ch===delimiter){push();continue;}if(ch==='\r'||ch==='\n'){if(ch==='\r'&&text[i+1]==='\n')i++;push();rows.push([]);continue;}if(closed||delimiter===','&&ch==='"')fail('貼上格式無效');cell+=ch;}
  if(quoted)fail('貼上內容的引號未結束');if(cell||rows[rows.length-1].length||!rows[rows.length-1].length&&rows.length===1)push();else rows.pop();return rows;
 }
 function gridValue(field,value){
  if(!field||['relation','multiselect'].includes(field.type))fail('關聯與多選欄位請使用完整表單');if(typeof value!=='string')fail('儲存格內容無效');if(structured.isType(field.type)){
   if(!value.trim())return '';
   let items;try{items=JSON.parse(value);}catch{fail(field.label+'：請貼上由 Excel 匯出的清單資料');}
   return structured.normalize(field.type,items);
  }if(field.type==='url')return value.trim()?web.normalize(value):'';if(field.type==='number'){if(!value.trim())return null;const number=Number(value);if(!Number.isFinite(number))fail('請輸入有效數字');return number;}if(field.type==='checkbox'){if(['true','1','✓','是'].includes(value.toLowerCase()))return true;if(['false','0','','—','否'].includes(value.toLowerCase()))return false;fail('勾選欄位請輸入 true／false');}return value;
 }
 function tabularRows(input){
  if(!Array.isArray(input)||input.length>1001)fail('每次最多 1000 筆資料（另加一列標題）');let total=0,cells=0;return input.map(row=>{if(!Array.isArray(row)||row.length>100)fail('每列最多 100 欄');return Array.from(row,value=>{if(++cells>50000)fail('每次最多 50,000 格');const textValue=value===null||value===undefined?'':value;if(typeof textValue!=='string'||textValue.length>100000||textValue.includes('\0'))fail('儲存格文字無效或超過 100,000 字');total+=textValue.length;if(total>2*1024*1024)fail('資料文字超過 2 MB');return textValue;});});
 }
 const tabularHeading=value=>value.trim().toLowerCase().replace(/[ _／/()-]/g,'');
 function suggestMapping(sheet,rows,header){
  const columns=Math.max(0,...rows.map(row=>row.length)),used=new Set(),scalar=sheet.fields.filter(field=>field.type!=='relation');
  return Array.from({length:columns},(_,index)=>{
   let target='';
   if(!header)target=index===0?'title':scalar[index-1]?.id||'';
   else{
    const heading=String(rows[0]?.[index]||''),identified=/^([\s\S]+) \[BFS:([0-9a-f-]{36})\]$/i.exec(heading);
    const label=tabularHeading(identified?.[1]||heading);
    if(identified){
     target=scalar.find(field=>field.id===identified[2])?.id||
      scalar.find(field=>!used.has(field.id)&&tabularHeading(field.label)===label)?.id||'';
    }else if(['name','title','姓名','名稱','標題','標題名稱','客戶名稱','客户名称'].includes(label))target='title';
    else if(['note','notes','筆記','備註','备注'].includes(label))target='notes';
    else if(['tag','tags','標籤','标签'].includes(label))target='tags';
    else if(label===tabularHeading('檔案／資料夾路徑'))target='fileLinks';
    else{
     const field=scalar.find(field=>tabularHeading(field.label)===label)||
      scalar.find(field=>field.type==='phone'&&['phone','tel','telephone','電話','电话'].includes(label)||
       field.type==='email'&&['email','e-mail','電郵'].includes(label));
     target=field?.id||'';
    }
   }
   if(!target||used.has(target))return '';
   used.add(target);
   return target;
  });
 }
 const writeTabularList=values=>values.map(value=>/[,，;"]/.test(value)?'"'+value.replace(/"/g,'""')+'"':value).join(', ');
 function readTabularList(value){
  // Quoted entries from Excel can contain separators. Keep the legacy split for malformed or plain input.
  if(value.includes('"')){
   const tokens=value.match(/(?:^|[,，;])\s*(?:"(?:[^"]|"")*"|[^,，;]*)/g);
   if(tokens?.join('')===value)return tokens.map(token=>{
    const item=token.replace(/^[,，;]/,'').trim();
    return /^"(?:[^"]|"")*"$/.test(item)?item.slice(1,-1).replace(/""/g,'"'):item;
   }).filter(Boolean);
  }
  return value.split(/[,，;]/).map(item=>item.trim()).filter(Boolean);
 }
 function tabularExport(doc,sheetId,ids){
  const sheet=activeSheet(doc,sheetId);
  if(!sheet||!Array.isArray(ids)||!ids.length||ids.length>1000||new Set(ids).size!==ids.length){
   fail('請選擇一張有效表格及 1–1,000 筆紀錄，資料較多時請先縮小篩選範圍');
  }
  const byId=new Map(doc.records.filter(record=>record.sheetId===sheetId&&!record.deletedAt).map(record=>[record.id,record]));
  const fields=sheet.fields.filter(field=>field.type!=='relation');
  const header=['標題',...fields.map(field=>field.label),'筆記','標籤','檔案／資料夾路徑'];
  const suggested=suggestMapping(sheet,[header],true);
  for(const [index,field] of fields.entries()){
   if(suggested[index+1]!==field.id)header[index+1]=field.label+' [BFS:'+field.id+']';
  }
  const rows=ids.map(id=>{
   const record=byId.get(id);
   if(!record)fail('表格或紀錄已變更，請重新整理後再匯出');
   return [record.title,...fields.map(field=>{
    const value=record.values[field.id];
    if(structured.isType(field.type))return value?.length?JSON.stringify(value):'';
    return Array.isArray(value)?writeTabularList(value):String(value??'');
   }),record.notes,writeTabularList(record.tags),record.fileLinks.map(link=>link.path).join('\n')];
  });
  return tabularRows([header,...rows]);
 }
 function createTabular(doc,input,makeId,now,resolveFileLinks){
  if(!input||typeof input.header!=='boolean'||!['ymd','dmy','mdy'].includes(input.dateFormat||'ymd'))fail('匯入設定無效');const rows=tabularRows(input.rows),sheet=doc.sheets.find(sheet=>sheet.id===input.sheetId&&!sheet.deletedAt);if(!sheet)fail('請選擇可用表格');const parent=parentField(doc,sheet);if(parent&&!doc.records.some(record=>record.id===input.masterId&&record.sheetId===parent.targetSheetId&&live(doc,record)))fail('匯入明細前請先選取主紀錄');
  const mapping=input.mapping;if(!Array.isArray(mapping)||mapping.length>100||mapping.some(value=>typeof value!=='string')||mapping.filter(value=>value==='title').length!==1)fail('請且只能對應一欄到必填名稱');const selected=mapping.filter(Boolean);if(new Set(selected).size!==selected.length)fail('目標欄位不可重複對應');for(const target of selected)if(!['title','notes','tags','fileLinks'].includes(target)&&!sheet.fields.some(field=>field.id===target&&field.type!=='relation'))fail('不支援的目標欄位；關聯請由目前主檔帶入');
  const data=rows.slice(input.header?1:0);if(data.length>1000)fail('每次最多建立 1000 筆');let skipped=0;const records=[],errors=[];
  for(const [index,row] of data.entries()){if(row.every(value=>!value.trim())){skipped++;continue;}try{const record={id:makeId(),sheetId:sheet.id,title:'',notes:'',tags:[],values:parent?{[parent.id]:[input.masterId]}:{},fileLinks:[],favoriteTagLinks:[],version:1,createdAt:now,updatedAt:now,deletedAt:null};for(const [column,target] of mapping.entries()){if(!target)continue;let value=row[column]||'';if(target==='title'){record.title=text(value,200,'名稱',true).trim();continue;}if(target==='notes'){record.notes=text(value,100000,'筆記');continue;}if(target==='tags'){record.tags=strings(readTabularList(value),32,20,'標籤');continue;}if(target==='fileLinks'){if(value.trim()){if(!resolveFileLinks)fail('無法驗證附件路徑');record.fileLinks=resolveFileLinks(value);}continue;}const field=sheet.fields.find(field=>field.id===target);if(!value){continue;}if(field.type==='date'){const match=/^(\d{1,4})[/.\-](\d{1,2})[/.\-](\d{1,4})$/.exec(value.trim());if(!match)fail(field.label+'：日期請使用 YYYY-MM-DD 或選擇正確日期順序');const format=match[1].length===4?'ymd':input.dateFormat||'ymd',parts=match.slice(1),year=format==='ymd'?parts[0]:parts[2],month=format==='dmy'?parts[1]:format==='mdy'?parts[0]:parts[1],day=format==='dmy'?parts[0]:format==='mdy'?parts[1]:parts[2];value=date(year.padStart(4,'0')+'-'+month.padStart(2,'0')+'-'+day.padStart(2,'0'));}else if(field.type==='multiselect'){value=strings(readTabularList(value),100,100,field.label);if(value.some(value=>!field.options.includes(value)))fail(field.label+'：值不在選項中');}else{value=gridValue(field,value);if(field.type==='select'&&!field.options.includes(value))fail(field.label+'：值不在選項中');if(['text','phone','email','url','longtext'].includes(field.type))text(value,field.type==='longtext'?20000:2000,field.label);}record.values[field.id]=value;}records.push(record);}catch(error){errors.push({row:index+(input.header?2:1),message:error.message});}}
  if(!errors.length)normalizeDocument({...doc,records:[...doc.records,...records]});return {records,errors,skipped};
 }
 function sortRecords(doc,records,key='updatedAt',direction='desc'){
  const sheets=new Map(doc.sheets.map(sheet=>[sheet.id,sheet])),areas=new Map(doc.areas.map(area=>[area.id,area])),allRecords=new Map(doc.records.map(record=>[record.id,record])),collator=new Intl.Collator('zh-Hant',{numeric:true,sensitivity:'base'}),sign=direction==='asc'?1:-1;
  const value=record=>{if(key==='title')return record.title;if(key==='updatedAt')return record.updatedAt;if(key==='tags')return record.tags.join('、');if(key==='context'){const sheet=sheets.get(record.sheetId);return (areas.get(sheet.areaId)?.name||'未分組')+' '+sheet.name;}if(key==='masters'){const field=parentField(doc,sheets.get(record.sheetId));return field?(record.values[field.id]||[]).map(id=>allRecords.get(id)?.title||'').join('、'):'';}if(key==='summary')return record.notes||sheets.get(record.sheetId).fields.filter(field=>field.type!=='relation').map(field=>cell(doc,field,record.values[field.id])).filter(Boolean).slice(0,2).join(' · ');const field=sheets.get(record.sheetId)?.fields.find(field=>field.id===key);if(!field)return null;const value=record.values[key];if(value===undefined||value===null||value==='')return null;return field.type==='number'?value:field.type==='checkbox'?Number(value):cell(doc,field,value);};
  const cache=new Map(records.map(record=>[record.id,value(record)]));return [...records].sort((a,b)=>{const av=cache.get(a.id),bv=cache.get(b.id),emptyA=av===null||av===undefined||av==='',emptyB=bv===null||bv===undefined||bv==='';if(emptyA!==emptyB)return emptyA?1:-1;return (typeof av==='number'&&typeof bv==='number'?av-bv:collator.compare(String(av??''),String(bv??'')))*sign||collator.compare(a.title,b.title)||a.id.localeCompare(b.id);});
 }
 function areaCategory(doc,area){
  if(area?.category)return area.category;
  const root=activeSheet(doc,area?.masterSheetId);return root?(root.name.replace(/(?:清單|列表)$/,'').trim()||root.name):'未設定主表';
 }
 function masterTableTree(doc){
  const active=doc.sheets.filter(sheet=>!sheet.deletedAt),byId=new Map(active.map(sheet=>[sheet.id,sheet])),children=new Map();
  for(const sheet of active){const field=parentField(doc,sheet);if(field&&byId.has(field.targetSheetId)){const list=children.get(field.targetSheetId)||[];list.push(sheet);children.set(field.targetSheetId,list);}}
  const childIds=new Set([...children.values()].flat().map(sheet=>sheet.id));return active.filter(sheet=>!childIds.has(sheet.id)).map(master=>({master,children:children.get(master.id)||[]}));
 }
 function sheetDeletionPlan(doc,entries){
  if(!Array.isArray(entries)||!entries.length||entries.length>100)fail('表格選取無效');const selected=new Map(),active=new Map(doc.sheets.filter(sheet=>!sheet.deletedAt).map(sheet=>[sheet.id,sheet]));
  for(const entry of entries){const sheet=active.get(entry?.id);if(!sheet||sheet.version!==entry.version||selected.has(sheet.id))fail('表格已變更或重複，請重新選取');selected.set(sheet.id,sheet);}
  for(const branch of masterTableTree(doc))if(selected.has(branch.master.id))for(const child of branch.children)selected.set(child.id,child);
  return {sheets:[...selected.values()].map(sheet=>({id:sheet.id,version:sheet.version,name:sheet.name})),records:doc.records.filter(record=>selected.has(record.sheetId)&&!record.deletedAt).length,implicit:selected.size-entries.length};
 }
 function sidebarGroups(doc,{query='',areaId='all',masterId=null,category=''}={}){
  const tokens=String(query).trim().toLocaleLowerCase().split(/\s+/).filter(Boolean),matches=value=>tokens.every(token=>String(value).toLocaleLowerCase().includes(token)),sheets=doc.sheets.filter(sheet=>!sheet.deletedAt),records=doc.records.filter(record=>live(doc,record)),scoped=new Set(scopedRecords(doc,{areaId:tokens.length?'all':areaId,masterId:tokens.length?null:masterId}).map(record=>record.id)),counts=new Map();
  for(const record of records)if(scoped.has(record.id))counts.set(record.sheetId,(counts.get(record.sheetId)||0)+1);
  const groups=[...doc.areas.map(area=>({id:area.id,title:area.name,masterSheetId:area.masterSheetId,category:areaCategory(doc,area)})),{id:'ungrouped',title:'未分組',masterSheetId:null,category:'未分組'}];
  return groups.filter(group=>(!category||group.category===category)&&(tokens.length||areaId==='all'||areaId===group.id)).map(group=>{const all=sheets.filter(sheet=>(sheet.areaId||'ungrouped')===group.id),groupMatch=tokens.length&&matches(group.title+' '+group.category),masterSheet=all.find(sheet=>sheet.id===group.masterSheetId),masters=tokens.length&&masterSheet?records.filter(record=>record.sheetId===masterSheet.id&&matches(record.title+' '+masterSheet.fields.map(field=>cell(doc,field,record.values[field.id])).join(' '))):[];const visible=all.filter(sheet=>!tokens.length||groupMatch||matches(sheet.name)).sort((a,b)=>Number(b.id===group.masterSheetId)-Number(a.id===group.masterSheetId));return {...group,sheets:visible.map(sheet=>({id:sheet.id,name:sheet.name,fields:sheet.fields.length,role:sheet.id===group.masterSheetId?'master':parentField(doc,sheet)?'detail':'other',count:counts.get(sheet.id)||0})),masters:masters.slice(0,30).map(record=>({id:record.id,title:record.title})),masterTotal:masters.length,tableTotal:all.length,match:Boolean(groupMatch)};}).filter(group=>tokens.length?group.sheets.length||group.masterTotal||group.match:group.tableTotal||areaId===group.id||group.id!=='ungrouped');
 }
 const api={date,structured,masterTableTree,sheetDeletionPlan,areaCategory,sidebarGroups,sortRecords,tabularRows,tabularExport,suggestMapping,createTabular,filterDue,parseTSV,parseCSV,gridValue,recordContext,searchRecords,missingClientDetails,parentField,detailSheets,deletionPlan,TEMPLATES,scopedRecords,clipboardText,COPY_TEXT_TYPES,TYPES,LIMITS,ID,clone,text,id,normalizeDocument,live,linked,cell,template,exportPackage,readPackage,mergeDocument};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else window.notesModel=Object.freeze(api);
})();
