'use strict';
(() => {
 const ID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
 const modes=['list','cards','grid'],eligible=sheet=>(sheet?.fields||[]).filter(field=>['select','multiselect','checkbox'].includes(field.type));
 function normalizeFilter(input={}){return {fieldId:input&&(['auto','none'].includes(input.fieldId)||ID.test(input.fieldId))?input.fieldId:'auto',forField:input&&ID.test(input.forField)?input.forField:'',value:input&&typeof input.value==='string'&&input.value.length<=120?input.value:''};}
 function normalizeFilters(input){const out={};if(input&&typeof input==='object'&&!Array.isArray(input))for(const [id,value] of Object.entries(input).slice(0,100))if(ID.test(id))out[id]=normalizeFilter(value);return out;}
 function statusField(sheet,config){const fields=eligible(sheet),selected=normalizeFilter(config).fieldId;if(selected==='none')return null;if(selected!=='auto')return fields.find(field=>field.id===selected)||null;return fields.find(field=>/^(?:狀態|状态|status)$/i.test(field.label.trim()))||fields.find(field=>field.type==='checkbox'&&/^(?:已完成|完成|completed|done|iscompleted|is completed)$/i.test(field.label.trim()))||null;}
 function statusOptions(field){if(!field)return [];return field.type==='checkbox'?[{value:'true',label:'已勾選'},{value:'false',label:'未勾選'}]:[{value:'empty',label:'未設定'},...(field.options||[]).map(value=>({value:'v:'+value,label:value}))];}
 function selection(sheet,config){const normalized=normalizeFilter(config),field=statusField(sheet,normalized),options=statusOptions(field),value=field&&normalized.forField===field.id&&options.some(option=>option.value===normalized.value)?normalized.value:'';return {field,options,value,config:normalized};}
 function filter(records,sheet,config){const {field,value}=selection(sheet,config);if(!field||!value)return records;return records.filter(record=>{if(record.sheetId!==sheet.id)return false;const actual=record.values[field.id];if(field.type==='checkbox')return (actual===true)===(value==='true');if(value==='empty')return actual===undefined||actual===null||actual===''||Array.isArray(actual)&&!actual.length;return Array.isArray(actual)?actual.includes(value.slice(2)):actual===value.slice(2);});}
 function normalizeViewModes(input){
  if(!input||typeof input!=='object'||Array.isArray(input))return {};
  return Object.fromEntries(Object.entries(input).filter(([id,mode])=>ID.test(id)&&modes.includes(mode)).slice(-100));
 }
 function viewGroup(scope,detail){return ['all','area','master'].includes(scope)?'mixed':scope==='masters'?'master':scope==='details'?'detail':detail?'detail':'master';}
 function viewKey(group){return group==='master'?'notesMasterView':group==='detail'?'notesDetailView':'notesView';}
 function workspaceLayout(options,sheet){
  const saved=options.notesWorkspace?.tables?.[sheet?.id]||{};
  const d=saved.d??(/參考資料|備忘錄/.test(sheet?.name)?0:/^專案(清單)?$/.test(sheet?.name)?2:1);
  const layout=saved.layout||options.notesCardWidthMode;
  return {d,layout,width:saved.width||300,expand:saved.expand||false,min:[220,260,320][d],gap:[8,10,14][d]};
 }
 function workspaceProfile(options,profile){
  const target={notesMasterView:'cards',notesDetailView:'cards',notesTableViews:{},notesMasterToolsExpanded:true,notesDetailToolsExpanded:true,notesPanelView:'list',notesCardHeight:0,notesCardWidthMode:'auto',notesPanelWidth:224,notesDetailWidth:380,notesCardShowContext:false,notesCardShowParent:false,notesCardShowType:false};
  const cfg=options.notesWorkspace||{};
  const snapshot=profile==='new'?Object.fromEntries(Object.keys(target).map(k=>[k,options[k]])):cfg.snapshot||{};
  const patch=profile==='new'?target:cfg.profile==='new'?snapshot:{};
  return {...patch,notesWorkspace:{...cfg,profile,snapshot}};
 }
 function headerPins(config,available){
  const defaults=['tab-notes','tab-favorites','tab-tracking','tab-zip','tab-snippets'];
  const order=config.pinsConfigured||config.pins?.length?config.pins:defaults;
  return [...new Set(order)].filter(id=>available.includes(id));
 }
 function toolbarExpanded(options,id,detail){
  const fallback=detail?options.notesDetailToolsExpanded:options.notesMasterToolsExpanded;
  return options.notesWorkspace?.profile==='new'?(options.notesWorkspace.tables?.[id]?.expanded??fallback):fallback;
 }
 function attachmentLocation(path,sheet){
  const sep=path.includes('\\')?'\\':'/';
  const dir=path.slice(0,path.lastIndexOf(sep))||sep;
  const parts=dir.split(sep).filter(Boolean);
  if(parts.some(x=>/^workspace-(files|images)$/i.test(x)))return '工作區附件 › '+sheet;
  const cloud=parts.findIndex(x=>/^OneDrive( - .*)?$/i.test(x));
  const start=dir.startsWith(sep+sep)?2:1;
  const root=cloud>=0?parts[cloud]:(start===2?sep+sep:dir.startsWith(sep)?sep:'')+parts.slice(0,start).join(sep);
  if(cloud>=0)return [root,...(parts.length-cloud>3?['…']:[]),...parts.slice(Math.max(cloud+1,parts.length-2))].join(sep);
  if(parts.length===1&&dir.endsWith(':'))return dir+sep;
  return dir.length>27&&parts.length>start+2?[root,'…',...parts.slice(-2)].join(sep):dir;
 }
 function attachmentName(name){
  return name.length>35?name.slice(0,18)+'…'+name.slice(-14):name;
 }
 function autoTracks(width,count,{min,gap,d}){
  const columns=Math.max(1,Math.min(count,Math.floor((width+gap)/(min+gap))));
  return {columns,width:Math.min([320,420,560][d],Math.max(0,(width-gap*(columns-1))/columns))};
 }
 const exports={autoTracks,attachmentName,attachmentLocation,headerPins,toolbarExpanded,workspaceLayout,workspaceProfile,modes,eligible,normalizeFilter,normalizeFilters,statusField,statusOptions,selection,filter,normalizeViewModes,viewGroup,viewKey};if(typeof module!=='undefined'&&module.exports)module.exports=exports;else globalThis.notesTableState=Object.freeze(exports);
})();
