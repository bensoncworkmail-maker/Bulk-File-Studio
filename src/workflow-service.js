'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),W=require('./workflow-model'),N=require('./notes-model');
const {WorkflowStore}=require('./workflow-store'),{inspectPath,sameIdentity}=require('./favorites-store');
class WorkflowService{
 constructor(options){Object.assign(this,options);this.store=new WorkflowStore(path.join(options.root,'workflow-state.json'));this.pending=new Map();}
 state(){return {data:this.store.read(),workspace:this.notes().get(),productivity:this.productivity.store.get(),tools:this.tools().get(),favorites:this.favorites.list(),tracking:this.tracking.list(),drafts:this.notes().draftList(),platform:process.platform};}
 token(value){const token=crypto.randomUUID();for(const [id,item]of this.pending)if(item.expires<Date.now())this.pending.delete(id);if(this.pending.size>=30)this.pending.delete(this.pending.keys().next().value);this.pending.set(token,{...value,expires:Date.now()+600000});return token;}
 take(token,kind,consume=false){const value=this.pending.get(token);if(!value||value.kind!==kind||value.expires<Date.now())throw Error('預覽已過期，請重新選擇／預覽');if(consume)this.pending.delete(token);return value;}
 select(paths){if(!Array.isArray(paths)||!paths.length||paths.length>1000)throw Error('請選取 1–1000 個來源');const rows=[...new Set(paths)].map(value=>({path:value,...inspectPath(value)}));const token=this.token({kind:'selection',rows});return {token,rows};}
 selection(token){const {rows}=this.take(token,'selection');for(const row of rows){const fresh=inspectPath(row.path);if(!sameIdentity(row.identity,fresh.identity)||row.size!==fresh.size||row.modifiedMs!==fresh.modifiedMs)throw Error('來源已變更，請重新選取');}return rows.map(row=>row.path);}
 saveOcrDraft({title,body,selectionToken}){const paths=this.selection(selectionToken);if(paths.length!==1||!/\.(?:png|jpe?g|bmp|gif|webp)$/i.test(paths[0]))throw Error('請選擇一張圖片');W.text(title,200);W.text(body,100000);const store=this.notes();let saved;const state=this.productivity.profile.transaction(()=>{const draft=store.createDraft();saved=store.saveDraft(draft.id,draft.version,{title:title.trim()||'圖片文字',body,attachments:[{path:paths[0],type:'file'}]});});this.changed(state);return saved;}

 snippetFields(id){
  const item=this.productivity.store.get().snippets.find(item=>item.id===id);
  if(!item)throw Error('範本已移除');
  const keys=W.parameters(item.body),fieldIds=keys.filter(key=>key.startsWith('field.')).map(key=>key.slice(6));
  const needsRecord=Boolean(fieldIds.length||keys.includes('record.title')||keys.includes('record.notes'));
  const builtIn=new Set(['today','time','year','month','day','clipboard','record.title','record.notes']);
  const fields=keys.filter(key=>!builtIn.has(key)&&!key.startsWith('field.')).map(key=>{
   const def=item.defs?.[key];
   return {key,label:def?.label||(key==='customer'?'客戶／稱呼':key),...(def?{def}:{})};
  });
  if(!needsRecord)return {title:item.name,fields,needsRecord,records:[]};
  const doc=this.notes().get().document;
  const sheets=new Map(doc.sheets.filter(sheet=>!sheet.deletedAt&&fieldIds.every(id=>sheet.fields.some(field=>field.id===id))).map(sheet=>[sheet.id,sheet.name]));
  const records=doc.records.filter(record=>!record.deletedAt&&sheets.has(record.sheetId)).map(record=>({id:record.id,name:sheets.get(record.sheetId)+' · '+record.title}));
  return {title:item.name,fields,needsRecord,records};
 }

 async snippet(id,values,recordId,copy=false){const snippet=this.productivity.store.get().snippets.find(item=>item.id===id);if(!snippet)throw Error('範本已移除');const doc=this.notes().get().document,record=recordId?doc.records.find(item=>item.id===recordId&&N.live(doc,item)):null;if(recordId&&!record)throw Error('紀錄已移除');const supplied={};if(!values||typeof values!=='object'||Object.keys(values).length>50)throw Error('參數格式無效');for(const [key,value]of Object.entries(values)){W.text(String(value),20000);supplied[key]=String(value);}if(record){supplied['record.title']=record.title;supplied['record.notes']=record.notes;for(const field of doc.sheets.find(item=>item.id===record.sheetId).fields)supplied['field.'+field.id]=N.cell(doc,field,record.values[field.id]);}if(W.parameters(snippet.body).includes('clipboard'))supplied.clipboard=(await this.clipboard.readText()).slice(0,20000);const text=W.expand(snippet.body,supplied);if(copy){await this.clipboard.writeText(text);this.productivity.recordSnippetUse?.(id);}return {text};}
 remember(folder){const row=inspectPath(folder);if(row.type!=='folder')throw Error('請選擇資料夾');this.store.change(data=>{data.recentFolders=[folder,...data.recentFolders.filter(value=>value!==folder)].slice(0,12);});return folder;}
}
module.exports={WorkflowService};
