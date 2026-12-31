'use strict';
(() => {
 const api=window.workflowAPI,W=window.workflowModel,T=window.toolboxModel;if(!api||!W)return;
 const el=(tag,text,cls)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node;};
 const dialog=el('div',undefined,'workflow-hub'),heading=el('h2'),lead=el('p',undefined,'workflow-intro'),steps=el('ol',undefined,'toolbox-steps'),status=el('p','','workflow-status'),body=el('div',undefined,'workflow-body'),progress=el('p','');
 dialog.id='workflow-content';heading.id='workflow-heading';dialog.setAttribute('aria-labelledby',heading.id);status.setAttribute('role','status');progress.setAttribute('aria-live','polite');dialog.append(heading,lead,steps,status,progress,body);
 const tabs=Object.fromEntries(Object.values(T.routes).filter(route=>route.workflow).map(route=>[route.workflow,route.title]));let active=false;
 let state,tab='snippets',selection=null,busy=false,ocrResult=null,formDirty=false,selectedSnippet,snippetOptions={};
 const modal=document.getElementById('workflow-tool-dialog');
 const doc=()=>state.workspace.document,live=()=>doc().records.filter(row=>!row.deletedAt&&doc().sheets.some(sheet=>sheet.id===row.sheetId&&!sheet.deletedAt));
 const sheets=()=>doc().sheets.filter(row=>!row.deletedAt),ctx=()=>window.notesUI?.context()||{};
 function discardChanges(){if(formDirty&&!window.confirm('放棄尚未儲存的修改？'))return false;formDirty=false;return true;}
 function canLeave(){return !active||!busy&&discardChanges();}
 function go(task){if(formDirty&&!window.confirm('放棄尚未儲存的修改？'))return false;formDirty=false;busy=false;return task();}
 function isVisible(){return active&&(modal?.open||!document.getElementById('productivity-page').classList.contains('hidden'))&&!dialog.parentElement?.hidden;}
 function message(text,error=false){status.textContent=text||'';status.hidden=!text;status.classList.toggle('error',error);}
 async function run(task,{reload=false,quiet=false}={}){if(busy)return;busy=true;dialog.setAttribute('aria-busy','true');message(quiet?'':'處理中…');try{const result=await task();if(reload){state=await api.state();formDirty=false;render();}if(!quiet)message(result?.canceled?'已取消。':result?.warning||result?.notice||'已完成。');return result;}catch(error){message(error.message,true);}finally{busy=false;dialog.setAttribute('aria-busy','false');progress.textContent='';}}
 function button(text,task,parent=body,opts={}){const node=el('button',text,opts.primary?'btn btn-primary':'btn btn-ghost');node.type='button';node.addEventListener('click',()=>{if((busy)&&!opts.allowBusy)return;if(!opts.direct)return run(task,opts);try{return Promise.resolve(task()).catch(error=>message(error.message,true));}catch(error){message(error.message,true);}});parent.append(node);return node;}
 function input(label,value='',type='text',parent=body){const wrap=el('label'),control=el(type==='textarea'?'textarea':'input');wrap.append(el('span',label),control);if(type!=='textarea')control.type=type;control.value=value;parent.append(wrap);return control;}
 function select(label,items,value='',parent=body,multiple=false){const wrap=el('label'),control=el('select');control.multiple=multiple;wrap.append(el('span',label),control);if(!multiple){const option=el('option','請選擇');option.value='';control.append(option);}for(const row of items){const option=el('option',row.name||row.title||row.label);option.value=row.id;option.selected=multiple?(value||[]).includes(row.id):row.id===value;control.append(option);}if(!multiple)control.value=value||'';parent.append(wrap);return control;}
 function section(title,parent=body){const value=el('section',undefined,'workflow-card');value.append(el('h3',title));parent.append(value);return value;}
 function detail(text,parent=body){parent.append(el('p',text,'workflow-hint'));}
 function output(text,parent=body){const value=el('pre',text,'workflow-output');parent.append(value);return value;}
 function disclosure(title,parent=body,open=false){const root=el('details',undefined,'workflow-options');root.open=open;root.append(el('summary',title));parent.append(root);return root;}
 function watch(root){root.setAttribute('data-workflow-editor','true');return root;}
 function sourceTools(parent=body,config={}){
  const root=config.optional?disclosure('附加檔案（選填）'+(selection?' · 已選 '+selection.rows.length+' 項':''),parent,Boolean(selection)):section(config.image?'1. 選擇圖片':'選擇來源',parent);
  const chosen=async source=>{
   if(formDirty&&!window.confirm('放棄尚未儲存的修改？'))return {canceled:true};
   const previous=ocrResult,value=await api.select(source);
   if(value.canceled)return value;
   if(previous!==ocrResult)return {warning:'選擇來源期間內容已變更，已保留原圖及校正內容。'};
   formDirty=false;selection=value;ocrResult=null;render();
  };
  button(config.image?'選擇一張圖片':'選擇檔案',()=>chosen({kind:config.image?'image':'files'}),root,{primary:true});if(!config.image)button('選擇資料夾',()=>chosen({kind:'folders'}),root);
  const selectedSource=window.everythingTrackingUI?.selection?.(),favoriteSource=window.favoritesUI?.selection?.();if(selectedSource?.indices?.length||favoriteSource?.ids?.length){const existing=disclosure('使用已選取的項目',root);if(selectedSource?.indices?.length)button('使用追蹤所選',()=>chosen(selectedSource),existing);if(favoriteSource?.ids?.length)button('使用收藏所選',()=>chosen(favoriteSource),existing);}
  if(selection){detail('已選 '+selection.rows.length+' 個來源。來源憑證有效 10 分鐘。',root);const list=el('div',undefined,'workflow-source-list');for(const [index,row]of selection.rows.slice(0,config.limit??selection.rows.length).entries()){const line=el('div',undefined,'workflow-row'),name=row.path.split(/[\/]/).at(-1)||row.path;line.append(el('span',name));button('預覽',()=>api.previewFile(selection.token,index),line);const location=el('small',row.path);line.append(location);list.append(line);}root.append(list);if(config.limit&&selection.rows.length>config.limit)detail('清單顯示前 '+config.limit+' 項，比對時會處理完整來源。',root);button('清除來源',()=>{if(!discardChanges())return;selection=null;ocrResult=null;render();},root,{direct:true});}else detail(config.image?'支援 PNG、JPG、BMP、GIF、WebP。':'可選取檔案、資料夾或現有的收藏與追蹤選取。',root);return root;
 }
 function explanations(node,parent){
  const {fields,operators}=window.organizeConditionEditor;
  if(node.children){
   const wrap=el('div',undefined,'workflow-reason');
   wrap.append(el('strong',(node.matched?'符合 · ':'未符合 · ')+(node.mode==='all'?'全部條件':'任一條件')));
   node.children.forEach(child=>explanations(child,wrap));parent.append(wrap);return;
  }
  const unit=node.field==='size'?' B':node.field==='ageDays'?' 天':'';
  const value=node.op==='empty'||node.op==='notEmpty'?'':' '+String(node.value)+unit;
  const actual=node.actual===''?'空白':String(node.actual)+unit;
  parent.append(el('p',(node.matched?'符合 · ':'未符合 · ')+(fields[node.field]||node.field)+' '+(operators[node.op]||node.op)+value+'（檔案實際值 '+actual+'）'));
 }
 function suggestTemplate(parent){
  if(!snippetOptions.modal||snippetOptions.external||document.documentElement?.dataset.toolDesign!=='improved')return;
  const note=el('div',undefined,'workflow-example');
  note.append(el('span','在片段內加入 {{customer}}，即可填寫客戶名稱。'));
  if(window.snippetWorkspace?.canCreateTemplate?.()){
   button('用範例新增片段',()=>{
    if(!canLeave()||!window.snippetWorkspace.canCreateTemplate())return;
    modal.close();
    window.snippetWorkspace.createTemplate();
   },note,{direct:true});
  }
  parent.append(note);
 }
 function snippets(){
  const items=state.productivity.snippets;
  const selected=items.find(item=>item.id===selectedSnippet);
  if(!items.length||snippetOptions.external&&!selected){
   if(!items.length)suggestTemplate(body);
   detail(items.length?'原片段已移除，請重新開啟外部選單。':'請先在常用文字片段建立一個範本。');
   return;
  }
  const grid=el('div',undefined,'workflow-snippet-grid');body.append(grid);
  const form=section('範本與資料',grid),result=section('代入結果',grid);
  const compact=snippetOptions.modal&&document.documentElement?.dataset.toolDesign==='improved';
  const templates=compact?items.filter(row=>W.parameters(row.body||'').length):[];
  const ids=new Set(templates.map(item=>item.id));
  const first=selected||templates[0]||items[0];
  const picker=select('常用文字片段',templates.length?[...templates,...items.filter(row=>!ids.has(row.id))]:items,first.id,form);
  if(compact&&!snippetOptions.external){
   if(templates.length&&templates.length<items.length){
    const toggle=el('label',undefined,'workflow-template-toggle');
    const filter=el('input');filter.type='checkbox';filter.checked=ids.has(first.id);
    toggle.append(filter,el('span','僅顯示含參數的片段（'+templates.length+'）'));
    form.insertBefore(toggle,picker.parentElement);
    const constrain=()=>{
     for(const option of picker.options)option.hidden=filter.checked&&!!option.value&&!ids.has(option.value);
     if(filter.checked&&!ids.has(picker.value)){
      picker.value=templates[0].id;fields();
     }
    };
    filter.addEventListener('change',constrain);constrain();
   }else if(!templates.length)suggestTemplate(form);
  }
  picker.disabled=snippetOptions.external===true;
  const recordFilter=input('篩選工作區紀錄','','search',form);
  recordFilter.placeholder='搜尋表格或紀錄名稱';
  const recordLabel=el('label'),recordText=el('span'),record=el('select');
  recordLabel.append(recordText,record);form.append(recordLabel);
  const hints=el('p',undefined,'workflow-hint');form.append(hints);
  const parameters=watch(el('div',undefined,'workflow-snippet-fields'));form.append(parameters);
  const preview=el('textarea');preview.readOnly=true;preview.rows=compact?4:10;
  preview.placeholder='按「預覽內容」查看代入後的文字。';
  preview.setAttribute('aria-label','範本預覽');result.append(preview);
  const original=disclosure('檢視範本原文',form);
  const source=el('pre');original.append(source);
  const note=el('p','','workflow-hint');form.append(note);
  const count=el('small','','workflow-output-count');result.append(count);
  form.insertBefore(original,parameters);
  const recordsByTemplate=new Map(),cache=new Map();let inputs=[],recordRows=[],generation=0;
  const args=()=>Object.fromEntries(inputs.map(([key,input])=>[key,input.value]));
  const actions=el('div',undefined,'productivity-actions');
  if(compact){
   modal.classList.add('parameter-compact');
   modal.querySelector('.modal-buttons').append(actions);
   lead.hidden=steps.hidden=true;
  }else result.append(actions);
  const previewButton=button('預覽內容',async()=>{
   invalidate();
   const missing=inputs.find(([,control,required])=>required&&!control.value.trim());
   if(missing){missing[1].focus();return {notice:'請先填寫必填欄位。'};}
   const stamp=generation;
   const value=await api.snippet(picker.value,args(),record.value,false);
   if(stamp!==generation)return {notice:'欄位已變更，請重新預覽。'};
   present(value.text);
   copy.disabled=false;if(paste)paste.disabled=false;
   return {notice:paste?'已產生預覽，可複製或貼上。':'已產生預覽，可複製內容。'};
  },actions);
  const copy=button('複製內容',async()=>{
   const stamp=generation;
   const value=await api.snippet(picker.value,args(),record.value,true);
   if(stamp===generation)present(value.text);
   return {notice:'已複製。'};
  },actions,{primary:true});
  const external=snippetOptions.external,pasteToken=snippetOptions.pasteToken;
  const paste=state.platform==='win32'&&(!external||pasteToken)?
   button(external?'複製並貼到原視窗':'複製並貼到前一視窗',async()=>{
    const value=await api.snippetPaste(picker.value,args(),record.value,pasteToken);
    if(external&&value?.pasted){formDirty=false;modal.close();}
    return value;
   },actions):null;
  if(external)detail(pasteToken?'原視窗的貼上目標保留 60 秒。':'填寫後可複製到剪貼簿。',result);
  function present(text){
   preview.value=text;
   if(compact)preview.rows=Math.min(9,Math.max(4,text.split(/\r\n?|\n/).length+1));
   count.textContent=text.length.toLocaleString()+' 字元 · '+text.split(/\r\n?|\n/).length+' 行';
  }
  function invalidate(){
   generation++;
   if(!busy)message('');
   if(compact)preview.rows=4;
   preview.value='';copy.disabled=true;if(paste)paste.disabled=true;
   count.textContent=compact?'':'填妥後請按「預覽內容」';
  }
  function syncRecord(){
   previewButton.disabled=!picker.value||record.required&&!record.value;
   invalidate();
  }
  function filterRecords(previous=record.value){
   const query=recordFilter.value.trim().toLocaleLowerCase();
   const records=recordRows.filter(row=>row.name.toLocaleLowerCase().includes(query));
   const placeholder=el('option',records.length?'選擇紀錄':'找不到符合的紀錄');placeholder.value='';record.replaceChildren(placeholder);
   for(const {id,name} of records){const option=el('option',name);option.value=id;record.append(option);}
   record.value=records.some(row=>row.id===previous)?previous:'';
   syncRecord();
  }
  function fields(){
   recordFilter.value='';
   parameters.replaceChildren();inputs=[];
   const item=items.find(row=>row.id===picker.value),keys=W.parameters(item?.body||'');
   original.open=false;original.hidden=!item;
   source.textContent=item?.body||'';
   note.hidden=!keys.includes('clipboard');
   note.textContent=note.hidden?'':'預覽、複製及貼上時會重新讀取剪貼簿文字。';
   if(!cache.has(picker.value))cache.set(picker.value,Object.create(null));
   const values=cache.get(picker.value);
   const requiredFields=keys.filter(key=>key.startsWith('field.')).map(key=>key.slice(6));
   record.required=Boolean(requiredFields.length||keys.includes('record.title')||keys.includes('record.notes'));
   recordLabel.hidden=recordFilter.parentElement.hidden=!record.required;
   recordText.textContent='帶入工作區紀錄';
   const previous=recordsByTemplate.get(picker.value)??(ctx().recordId||ctx().masterId);
   const eligible=sheets().filter(sheet=>requiredFields.every(id=>sheet.fields.some(field=>field.id===id)));
   const eligibleIds=new Set(eligible.map(sheet=>sheet.id));
   const records=record.required?live().filter(row=>eligibleIds.has(row.sheetId)):[];
   const names=new Map(eligible.map(sheet=>[sheet.id,sheet.name]));
   recordRows=records.map(row=>({id:row.id,name:names.get(row.sheetId)+' · '+row.title}));
   filterRecords(previous);
   const fieldsById=new Map(eligible.flatMap(sheet=>sheet.fields.map(field=>[field.id,field.label])));
   const namesToInsert=[...keys.filter(key=>key==='record.title'||key==='record.notes').map(key=>key==='record.title'?'紀錄名稱':'筆記'),
    ...requiredFields.map(id=>fieldsById.get(id)||id)];
   hints.hidden=!record.required;
   hints.textContent=records.length?'帶入欄位 · '+namesToInsert.join('、'):
    '找不到含有所需欄位的有效紀錄。可回到常用文字片段檢查欄位變數。';
   const builtIn=new Set(['today','time','year','month','day','clipboard','record.title','record.notes']);
   for(const key of keys.filter(key=>!builtIn.has(key)&&!key.startsWith('field.'))){
    const def=Object.hasOwn(item.defs||{},key)?item.defs[key]:null;
    const label=def?.label||(key==='customer'?'客戶／稱呼':key);
    const value=values[key]??def?.value??'';
    const choices=def?.type==='是／否'?['是','否']:def?.type==='選單'?(def.choices||'').split(',').filter(Boolean):null;
    const type=({'日期':'date','數值':'number','多行':'textarea'})[def?.type]||'text';
    const field=choices?select(label,choices.map(id=>({id,name:id})),value,parameters):input(label,value,type,parameters);
    if(type==='number')field.step='any';
    if(!choices)field.maxLength=20000;
    field.required=!def?.optional;
    field.setAttribute('aria-required',String(field.required));
    field.addEventListener('input',()=>{values[key]=field.value;invalidate();});inputs.push([key,field,field.required]);
   }
   if(compact&&!keys.length){
    detail('這是一般片段，可直接預覽原文。',parameters);
   }else if(!inputs.length)detail(record.required?'選好紀錄後即可預覽。':'可直接預覽，日期等內建值會自動填入。',parameters);
   syncRecord();
  }
  picker.addEventListener('change',fields);recordFilter.addEventListener('input',()=>filterRecords());record.addEventListener('change',()=>{recordsByTemplate.set(picker.value,record.value);syncRecord();});
  previewButton.title='預覽內容（Ctrl+Enter）';
  grid.addEventListener('keydown',event=>{
   if(event.isComposing||event.defaultPrevented||!event.ctrlKey||event.key!=='Enter')return;
   event.preventDefault();event.stopPropagation();if(!busy)previewButton.click();
  });
  fields();
 }
 function rules(){
  const fromOrganizer=window.productivityUI.ruleSources?.();
  const tools=section('比對來源');
  tools.classList.add('ft-compare-source');
  button('返回整理預覽',()=>window.productivityUI.openSection('rules'),tools,{direct:true});
  const actions=el('div',undefined,'organize-toolbar');tools.append(actions);
  detail('同一檔案符合多條規則，而且目的地不同時，會標記為衝突。每次最多比對 1,000 個檔案，資料夾只掃描第一層。',tools);
  const root=section('比對結果'),metrics=el('p',undefined,'workflow-hint'),list=el('div'),inspect=el('div');
  metrics.setAttribute('role','status');
  const filters=el('div',undefined,'organize-toolbar organize-conflict-filter');
  const filter=select('篩選結果',[
   {id:'all',name:'全部檔案'},{id:'conflict',name:'有衝突'},{id:'matched',name:'符合規則'},
   {id:'unmatched',name:'無符合規則'},{id:'error',name:'無法比對'}
  ],'all',filters);
  const paging=el('div',undefined,'organize-toolbar'),pageLabel=el('span');
  pageLabel.setAttribute('role','status');
  root.classList.add('ft-compare-results');list.classList.add('ft-compare-list');inspect.classList.add('ft-compare-inspect');
  const query=input('搜尋來源檔名或路徑','','search',filters);
  query.addEventListener('input',()=>{if(result){page=0;paint();}});
  root.append(metrics,filters,list,paging,inspect);root.hidden=true;
  let result,page=0,viewRevision=0;
  const previous=button('上一頁',()=>{page--;paint();},paging,{direct:true});
  paging.append(pageLabel);
  const next=button('下一頁',()=>{page++;paint();},paging,{direct:true});
  const size=25;
  function paint(){
   viewRevision++;
   const keyword=query.value.trim().toLocaleLowerCase();
   const rows=result.rows.filter(row=>(!keyword||[row.source,row.name].some(x=>x?.toLocaleLowerCase().includes(keyword)))&&({
    all:true,conflict:row.conflict,matched:row.matched>0,unmatched:!row.error&&row.matched===0,error:Boolean(row.error)
   }[filter.value]));
   list.replaceChildren();inspect.replaceChildren();
   if(!rows.length)detail('目前篩選沒有檔案。',list);
   for(const row of rows.slice(page*size,(page+1)*size)){
    const line=el('div',undefined,'workflow-row organize-conflict-row');
    const name=el('strong',row.name),resultText=el('span',row.error?'無法比對':row.conflict?'目的地衝突 · '+row.matched+' 條規則':'符合 '+row.matched+' 條規則');
    line.dataset.state=row.error?'error':row.conflict?'conflict':row.matched?'matched':'none';
    name.title=row.source;line.append(name,resultText);
    if(!row.error){
     const view=button('查看比對原因',()=>{
      for(const other of list.querySelectorAll('button'))other.setAttribute('aria-pressed',String(view===other));
      return showDetails(row);
     },line);
     view.setAttribute('aria-label','查看 '+row.name+' 的比對原因');
    }
    const location=el('small',row.source+(row.error?' · '+row.error:''));line.append(location);list.append(line);
   }
   previous.disabled=page===0;next.disabled=(page+1)*size>=rows.length;
   paging.hidden=rows.length<=size;
   pageLabel.textContent=(page+1)+' / '+Math.max(1,Math.ceil(rows.length/size));
  }
  async function showDetails(row){
   const revision=viewRevision,matches=await api.rulesDetail(result.token,row.index);
   if(revision!==viewRevision)return;
   inspect.replaceChildren();
   const title=el('h3',row.name+' 的比對原因');title.tabIndex=-1;
   inspect.append(title);
   for(const match of [...matches].sort((a,b)=>Number(b.explanation.matched)-Number(a.explanation.matched))){
    const details=disclosure((match.explanation.matched?'符合 · ':'未符合 · ')+match.name,inspect);
    details.addEventListener('toggle',()=>{
     if(!details.open||details.children.length>1)return;
     if(match.explanation.matched)detail('建議目的地 '+match.destination,details);
     explanations(match.explanation,details);
    });
   }
   title.focus();
   return {notice:'已顯示各規則的比對原因。'};
  }
  async function scan(input){
   root.hidden=true;viewRevision++;
   result=await api.rulesPreview(input);page=0;filter.value='all';query.value='';root.hidden=false;
   const rows=result.rows;
   metrics.textContent='共 '+rows.length+' 個檔案 · '+rows.filter(row=>row.conflict).length+' 個目的地衝突 · '+rows.filter(row=>row.error).length+' 個無法比對';
   paint();metrics.tabIndex=-1;metrics.focus();
   return {notice:'已完成比對。'};
  }
  filter.addEventListener('change',()=>{if(result){page=0;paint();}});
  const hasRules=state.productivity.rules.length>0;
  const reuse=button('比對整理頁來源',()=>scan(fromOrganizer),actions,{primary:Boolean(fromOrganizer?.paths.length)});
  reuse.disabled=!hasRules||!fromOrganizer?.paths.length;
  if(!hasRules)detail('請先在整理規則頁儲存至少一條規則。',tools);
  const sources=disclosure('另選檔案或資料夾',tools,Boolean(selection));
  sourceTools(sources,{limit:12});
  if(selection){
   const selected=button('比對此頁所選來源',()=>scan(selection.token),sources,{primary:true});
   selected.disabled=!hasRules;
  }
 }
 function ocr(){
  sourceTools(body,{image:true});
  const root=section('2. 辨識文字'),advanced=disclosure('辨識語言（通常不必設定）',root);
  const language=input('語言代碼（留空使用系統語言）',ocrResult?.requestedLanguage??'','text',advanced);
  detail('例如 zh-Hant。需要已安裝的 Windows OCR 語言元件。',advanced);
  const recognize=button('辨識圖片',async()=>{
   const previous=ocrResult,requestedLanguage=language.value;
   if(formDirty&&previous?.corrected!==undefined&&!window.confirm('重新辨識成功後會取代尚未儲存的校正文字，草稿標題會保留。繼續辨識？'))return {canceled:true};
   const next=await api.ocr(selection.token,requestedLanguage);
   // The editor stays usable while Windows OCR is running. Never replace later edits.
   if(previous!==ocrResult)return {warning:'辨識期間內容已變更，已保留您的校正文字及標題。'};
   ocrResult={...next,requestedLanguage,title:previous?.title};
   formDirty=formDirty&&previous?.title!==undefined;
   render();
   return {notice:'辨識完成，請對照原圖校正文字。'};
  },root,{primary:true});
  const validImage=selection?.rows.length===1&&/\.(?:png|jpe?g|bmp|gif|webp)$/i.test(selection.rows[0].path);
  recognize.disabled=!validImage||state.platform!=='win32';
  if(!validImage)detail('先在上方選擇一張 PNG、JPG、BMP、GIF 或 WebP 圖片，才能開始辨識。',root);
  if(state.platform!=='win32')detail('此功能需要 Windows 10／11。其他工具仍可正常使用。',root);
  if(!ocrResult)return;
  const result=watch(section('3. 核對後儲存'));
  detail('已使用 '+ocrResult.language+' 辨識。金額、日期及名稱請逐項核對。',result);
  const title=input('草稿標題',ocrResult.title??'圖片文字','text',result);
  const text=input('校正辨識結果',ocrResult.corrected??ocrResult.text,'textarea',result);
  title.addEventListener('input',()=>{ocrResult={...ocrResult,title:title.value};formDirty=true;});
  text.addEventListener('input',()=>{ocrResult={...ocrResult,corrected:text.value};formDirty=true;});
  button('複製辨識文字',()=>api.ocrCopy(text.value),result);
  button('校正完成，存成草稿',async()=>{
   const saving=ocrResult;
   await api.ocrDraft({title:title.value,body:text.value,selectionToken:selection.token,source:'離線 OCR'});
   if(saving!==ocrResult)return {warning:'已存成草稿，儲存期間的新修改仍留在此處，尚未儲存。'};
   formDirty=false;
   return {notice:'已儲存到草稿筆記，可稍後建立工作區紀錄。'};
  },result,{primary:true});
  button('開啟草稿筆記',()=>go(()=>{if(modal?.open)modal.close();return window.workspaceAPI.openDrafts();}),result,{direct:true});
 }
 function renderGuide(){const guide=window.workflowGuideModel?.sections[tab];if(!guide)return;const help=el('details',undefined,'workflow-guide');help.append(el('summary',tab==='snippets'&&snippetOptions.modal&&document.documentElement?.dataset.toolDesign==='improved'?'使用說明與範例':'用途、使用情境與操作例子'));for(const [label,key]of [['用途','purpose'],['適用情境','when'],['例子','example']]){const row=el('p');row.append(el('strong',label+'：'),el('span',guide[key]));help.append(row);}const steps=el('ol');for(const step of guide.steps)steps.append(el('li',step));help.append(steps,el('p','結果：'+guide.result),el('p',guide.note,'workflow-guide-note'));body.append(help);}
 function clearFooter(){
  if(!modal?.classList.contains('parameter-compact'))return;
  modal.querySelector('.modal-buttons .productivity-actions')?.remove();
  modal.classList.remove('parameter-compact');
 }
 function render(){
  if(!state)return;
  clearFooter();
  body.replaceChildren();
  const comparing=tab==='rules';
  heading.hidden=lead.hidden=comparing;
  dialog.setAttribute('aria-labelledby',comparing?'productivity-title':heading.id);
  heading.textContent=tabs[tab]||'工具';
  lead.textContent=window.workflowGuideModel?.sections[tab]?.purpose||'';
  steps.replaceChildren();
  const guide=T.get(T.fromWorkflow(tab));
  steps.hidden=!guide?.steps;
  for(const text of guide?.steps||[])steps.append(el('li',text));
  if(!comparing)renderGuide();
  const renderers={snippets,rules,ocr};renderers[tab]();
  if(comparing)renderGuide();
 }
 async function mount(target='snippets',source,options={}){
  if(busy)return false;
  if(active&&tab===target&&state&&!source&&!options.modal)return true;
  if(active&&!canLeave())return false;
  const next=Object.hasOwn(tabs,target)?target:'snippets';
  if(next!==tab||options.modal){selection=null;ocrResult=null;}
  tab=next;
  selectedSnippet=options.snippetId;snippetOptions=options;
  const host=document.getElementById('productivity-'+T.fromWorkflow(tab));
  if(!host)return false;
  if(options.modal){
   for(const key of ['parameters','ocr']){
    const panel=document.getElementById('productivity-'+key);
    panel.hidden=panel!==host;
   }
  }
  heading.textContent=tabs[tab]||'工具';
  host.append(dialog);
  active=true;
  if(options.modal&&!modal.open)modal.showModal();
  await run(async()=>{
   state=await api.state();
   if(source){const value=await api.select(source);if(!value.canceled)selection=value;}
   render();
  },{quiet:true});
  return true;
 }
 function openModal(target,{source,snippetId,external,pasteToken}={}){
  if(!modal||modal.open||busy)return false;
  void mount(target,source,{modal:true,snippetId,external,pasteToken});
  return true;
 }
 if(modal){
  function requestClose(event){if(!canLeave()){event.preventDefault();return;}if(event.type==='click')modal.close();}
  modal.addEventListener('cancel',requestClose);
  modal.addEventListener('close',()=>{clearFooter();active=false;formDirty=false;selection=null;ocrResult=null;body.replaceChildren();});
  document.getElementById('workflow-tool-close').addEventListener('click',requestClose);
 }
 function open(target='snippets',source){return window.productivityUI.openSection(T.fromWorkflow(target),{source});}
 const trackEditor=event=>{if(event.target.closest('[data-workflow-editor]'))formDirty=true;};body.addEventListener('input',trackEditor);body.addEventListener('change',trackEditor);
 api.onProgress(value=>{progress.textContent=(value.name||'處理中')+' · '+(value.done??value.fileIndex??0)+'／'+(value.total??value.totalFiles??'');});
 const selectionContext=()=>{if(document.getElementById('favorites-page')?.classList.contains('hidden'))return null;const tracked=!document.getElementById('everything-tracking-panel')?.hidden&&window.everythingTrackingUI?.selection();if(tracked?.indices?.length)return tracked;const favorites=window.workspaceFavoritesUI?.isFiles?.()&&window.favoritesUI?.selection();return favorites?.ids?.length?favorites:null;};
 window.workspaceAPI?.onChanged?.(async()=>{if(!isVisible()||busy)return;try{const next=await api.state();if(!isVisible())return;state=next;if(!formDirty)render();}catch(error){message(error.message,true);}});
 window.workflowHub=Object.freeze({open,openModal,mount,canLeave,deactivate:()=>{active=false;},isBusy:()=>busy,selectionContext});window.productivityUI.workflowReady?.();
})();
