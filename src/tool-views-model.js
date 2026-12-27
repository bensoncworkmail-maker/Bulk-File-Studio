'use strict';

const M=require('./notes-model');
const P=require('./productivity-model');
const {normalize:normalizeLogs,allowedSheet}=require('./log-view-settings-model');
const PAGE_SIZE=30;

function configuration(input={}){
 const kind=input.kind;
 if(!['logs','planning','snippets'].includes(kind))throw new Error('工具類型無效');
 const sheetId=input.sheetId||'';
 if(sheetId&&!M.ID.test(sheetId))throw new Error('表格無效');
 return {kind,sheetId,scope:input.scope==='master'?'master':'all',query:P.text(input.query||'',256,'搜尋')};
}

// Only carry navigation state into the main renderer. Its own calendar permissions and scope still apply.
function planningTarget(filters){
 if(!filters||!['calendar','list','board'].includes(filters.mode))throw Error('檢視無效');
 const mode=filters.mode,query=P.text(filters.query||'',256,'搜尋');
 if(mode!=='board'){
  const day=filters.day;
  if(typeof day!=='string'||!/^\d{4}-\d\d-\d\d$/.test(day)||day.startsWith('0000')||!Number.isFinite(Date.parse(day))||new Date(day).toISOString().slice(0,10)!==day)throw Error('日期無效');
  return {mode,query,day};
 }
 const {sheetId='',stateField=''}=filters;
 for(const id of [sheetId,stateField])if(typeof id!=='string'||id&&!M.ID.test(id))throw Error('表格或狀態欄位無效');
 return {mode,query,sheetId,stateField,stateValue:filters.unsetOnly===true?'':filters.value?P.text(filters.value,256,'狀態'):null};
}

function snippetRows(snippets,query,category){
 const folded=P.text(query,256,'搜尋').toLocaleLowerCase();
 return snippets.filter(item=>(!category||item.category===category)&&
  [item.name,item.category,item.body].some(value=>value.toLocaleLowerCase().includes(folded)))
  .map(({id,name,category,body})=>({id,title:name,detail:category,summary:body.slice(0,220)}));
}

function viewData(doc,reminders,snippets,config,filters={},logView,logPins){
 const page=Number.isSafeInteger(filters.page)?Math.max(0,filters.page):0;
 const paginate=rows=>{
  const last=Math.max(0,Math.ceil(rows.length/PAGE_SIZE)-1),current=Math.min(page,last);
  return {rows:rows.slice(current*PAGE_SIZE,(current+1)*PAGE_SIZE),total:rows.length,page:current,last};
 };
 if(config.kind==='snippets'){
  const categories=[...new Set(snippets.map(item=>item.category).filter(Boolean))].sort();
  const rows=snippetRows(snippets,filters.query??config.query,filters.category).map(row=>({...row,group:row.detail||'未分類'})).sort((a,b)=>a.group.localeCompare(b.group,'zh-Hant')||a.title.localeCompare(b.title,'zh-Hant'));
  return {...paginate(rows),categories};
 }
 const query=P.text(filters.query??config.query,256,'搜尋').toLocaleLowerCase();
 const sheets=doc.sheets.filter(sheet=>!sheet.deletedAt);
 const records=doc.records.filter(record=>M.live(doc,record));
 if(config.kind==='planning'){
  if(filters.mode==='board'){
   const masterLabel=P.masterLabels(doc);
   const tables=sheets.filter(sheet=>sheet.fields.some(field=>field.type==='select'));
   const table=tables.find(sheet=>sheet.id===filters.sheetId)||tables[0];
   const stateFields=table?.fields.filter(field=>field.type==='select')||[];
   const state=stateFields.find(field=>field.id===filters.stateField)||stateFields[0];
   const columns=state?P.board(doc,table.id,state.id):[];
   const rows=columns.filter(column=>filters.unsetOnly===true?!column.value:!filters.value||column.value===filters.value).flatMap(column=>
    column.records.filter(record=>(record.title+' '+record.notes+' '+masterLabel(record)).toLocaleLowerCase().includes(query))
     .map(record=>({id:record.id,title:record.title,group:column.label,detail:[table.name,masterLabel(record)].filter(Boolean).join(' · '),summary:record.notes.slice(0,180)})));
   return {...paginate(rows),tables:tables.map(({id,name})=>({id,name})),sheetId:table?.id,
    stateFields:stateFields.map(({id,label})=>({id,label})),stateField:state?.id,states:state?.options||[]};
  }
  const month=filters.month||new Date().toLocaleDateString('sv-SE').slice(0,7);
  const byId=new Map(records.map(record=>[record.id,record]));
  const schedule=new Map(reminders.map(item=>[item.id,item]));
  const rows=P.agenda(doc,reminders,month)
   .filter(event=>[event.title,event.sheet,event.label,event.master,event.itemLabel,byId.get(event.recordId)?.notes].some(value=>value?.toLocaleLowerCase().includes(query)))
   .map(event=>({id:event.recordId||event.reminderId,title:event.itemLabel||event.title,group:event.date,detail:[event.sheet,event.master,event.itemLabel&&event.title,event.label].filter(Boolean).join(' · '),eventKind:event.kind,
    ...(event.reminderId?{at:event.at,reminderId:event.reminderId,status:event.status}:{}),
    summary:(schedule.get(event.reminderId)?.messageContent||byId.get(event.recordId)?.notes||'').slice(0,220)}));
  if(filters.mode!=='calendar')return paginate(rows);
  const counts={};
  for(const row of rows)counts[row.group]=(counts[row.group]||0)+1;
  const today=new Date().toLocaleDateString('sv-SE');
  const day=typeof filters.day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(filters.day)&&filters.day.startsWith(month+'-')?
   filters.day:today.startsWith(month+'-')?today:month+'-01';
  return {...paginate(rows.filter(row=>row.group===day)),month,day,counts};
 }
 const settings=normalizeLogs(logView);
 const tables=sheets.filter(sheet=>allowedSheet(config,settings,sheet.id));
 if(config.sheetId&&!tables.length)throw new Error('紀錄表格已移除，請更新快捷設定');
 const sort=['recent','oldest','title'].includes(filters.sort)?filters.sort:settings.sort;
 const layout=['list','cards'].includes(filters.layout)?filters.layout:settings.layout;
 const table=tables.find(sheet=>sheet.id===filters.sheetId)||tables.find(sheet=>/^(紀錄|日誌|log|logs)$/i.test(sheet.name))||tables[0];
 const parent=table&&M.parentField(doc,table);
 const masters=parent?records.filter(record=>record.sheetId===parent.targetSheetId):[];
 const masterById=new Map(masters.map(record=>[record.id,record]));
 const master=masterById.get(filters.masterId);
 const dateFields=table?.fields.filter(field=>field.type==='date')||[];
 const dateField=dateFields.find(field=>field.id===filters.dateField);
 const followUp=followUpField(dateFields,settings);
 const stateField=table?.fields.find(field=>field.id===filters.stateField&&['checkbox','select'].includes(field.type));
 const stateFields=(table?.fields||[]).filter(field=>['checkbox','select'].includes(field.type));
 const states=stateField?.type==='checkbox'?['true','false']:stateField?.options||[];
 const dateValue=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)?value:'';
 const from=dateValue(filters.from),to=dateValue(filters.to);
 const filterError=from&&to&&from>to?'開始日期必須早於或等於結束日期':'';
 if(filterError&&!logPins)throw new Error(filterError);
 const pins=new Set(logPins);
 const rows=[];
 for(const record of records){
  if(filterError||record.sheetId!==table?.id||pins.has(record.id))continue;
  if(parent&&(master||config.scope==='master')&&(!master||!record.values[parent.id]?.includes(master.id)))continue;
  const day=logDay(record,dateField,followUp);
  if((from&&(!day||day<from))||(to&&(!day||day>to)))continue;
  if(stateField&&states.includes(filters.value)&&String(record.values[stateField.id])!==filters.value)continue;
  const fields=table.fields.filter(field=>field.type!=='relation').map(field=>M.cell(doc,field,record.values[field.id]));
  const linked=parent?(record.values[parent.id]||[]).map(id=>masterById.get(id)?.title||'').join('、'):'';
  if(query&&![record.title,record.notes,...record.tags,...fields,linked].some(value=>value.toLocaleLowerCase().includes(query)))continue;
  const markerField=stateField||stateFields[0],markers=markerField?[{label:markerField.label,value:logValue(doc,record,markerField)}].filter(item=>item.value!==''):[];
  rows.push({id:record.id,title:record.title,date:day,sheet:table.name,markers,tags:record.tags.slice(0,3),tagCount:record.tags.length,context:linked,detail:[day,linked].filter(Boolean).join(' · '),summary:record.notes.slice(0,800),updatedAt:record.updatedAt});
 }
 rows.sort((a,b)=>{
  if(sort==='title')return a.title.localeCompare(b.title,'zh-Hant')||b.date.localeCompare(a.date);
  const dateOrder=a.date.localeCompare(b.date)||a.updatedAt.localeCompare(b.updatedAt);
  return (sort==='oldest'?dateOrder:-dateOrder)||a.title.localeCompare(b.title,'zh-Hant');
 });
 const pinned=logPins&&pinnedRows(doc,records,tables,logPins,filters,settings);
 const {previewLines,showCount,showEmptyPins,showWindowPin}=settings;
 const groups=new Map(doc.areas.map(group=>[group.id,group]));
 const amounts=new Map();
 if(showCount)for(const r of records)amounts.set(r.sheetId,(amounts.get(r.sheetId)||0)+1);
 const tableInfo=tables.map(({id,name,areaId})=>{
  const group=groups.get(areaId);
  return {id,name,areaId,area:group?.name||'未分組',master:group?.masterSheetId===id,
    ...(showCount?{count:amounts.get(id)||0}:{})};
 });
 return {...paginate(rows),...(pinned?{pinned,filterError}:{}),sort,layout,presentation:{previewLines,showCount,showEmptyPins,showWindowPin},restricted:!config.sheetId&&settings.scope==='selected',
  tables:tableInfo,sheetId:table?.id,followUp:followUp?.label||'',
  masters:masters.map(({id,title})=>({id,title})),masterRequired:Boolean(parent&&config.scope==='master'),
  dateFields:dateFields.map(({id,label})=>({id,label})),
  stateFields:stateFields.map(({id,label})=>({id,label})),states,checkbox:stateField?.type==='checkbox'};
}

function followUpField(fields,settings){
 return settings.dateSource==='followUp'?fields.find(field=>field.type==='date'&&/^(?:跟[進进]日期|跟[進进]日|follow[ -]?up(?: date)?)$/i.test(field.label.trim())):null;
}
function logDay(record,explicit,followUp){
 if(explicit)return record.values[explicit.id]||'';
 return (followUp&&record.values[followUp.id])||new Date(record.updatedAt).toLocaleDateString('sv-SE');
}
function pinnedRows(doc,records,tables,ids,filters,settings){
 const byId=new Map(records.map(record=>[record.id,record]));
 const bySheet=new Map(tables.map(sheet=>[sheet.id,sheet]));
 const rows=[];
 for(const id of ids){
  const record=byId.get(id),table=bySheet.get(record?.sheetId);
  if(!table)continue;
  const firstField=(id,types)=>table.fields.find(field=>field.id===id&&types.includes(field.type))||
   table.fields.find(field=>types.includes(field.type)&&Object.hasOwn(record.values,field.id));
  const explicit=table.fields.find(field=>field.id===filters.dateField&&field.type==='date');
  const followUp=followUpField(table.fields,settings);
  const date=explicit||followUp||firstField(null,['date']);
  const state=firstField(filters.stateField,['select','checkbox']);
  const markers=[date,state].filter(Boolean).map(field=>({label:field.label,value:logValue(doc,record,field)}))
   .filter(field=>field.value);
  const parent=M.parentField(doc,table);
  const context=parent?(record.values[parent.id]||[]).map(id=>byId.get(id)?.title).filter(Boolean).join('、'):'';
  rows.push({id,title:record.title,sheet:table.name,markers,context,tags:record.tags.slice(0,3),tagCount:record.tags.length,date:logDay(record,explicit,followUp),summary:record.notes.slice(0,800)});
 }
 return rows;
}

function logValue(doc,record,field){
 const value=record.values[field.id];
 if(field.type==='checkbox'&&typeof value==='boolean')return value?'已勾選':'未勾選';
 return M.cell(doc,field,value);
}

function logRecord(doc,config,settings,id){
 M.id(id);
 const record=doc.records.find(record=>record.id===id&&M.live(doc,record));
 if(!record||!allowedSheet(config,settings,record.sheetId))throw new Error('紀錄已移除或不在選定表格');
 return record;
}

function logDetail(doc,record,display){
 const sheet=doc.sheets.find(sheet=>sheet.id===record.sheetId);
 return {title:record.title,sheet:sheet.name,updatedAt:record.updatedAt,notes:record.notes,tags:record.tags,
  ...require('./search-display').project(sheet,display,field=>logValue(doc,record,field),{limit:Infinity})};
}

module.exports={configuration,planningTarget,viewData,snippetRows,logRecord,logDetail,logValue};
