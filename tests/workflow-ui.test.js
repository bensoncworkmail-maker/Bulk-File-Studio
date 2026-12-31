'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const {documentFromHTML}=require('./helpers/dom'),W=require('../src/workflow-model');
const flush=async()=>{for(let i=0;i<5;i++)await new Promise(setImmediate);};
function fixture(){const document=documentFromHTML(fs.readFileSync(path.join(__dirname,'../src/index.html'),'utf8'));document.addEventListener=()=>{};const proto=Object.getPrototypeOf(document.body);if(!Object.getOwnPropertyDescriptor(proto,'options'))Object.defineProperty(proto,'options',{get(){return this.children.filter(row=>row.tagName==='OPTION');}});const id=crypto.randomUUID(),master={id,name:'客戶',fields:[{id:crypto.randomUUID(),label:'狀態',type:'select'}]},record={id:crypto.randomUUID(),sheetId:id,title:'客戶 A',notes:'紀錄文字',values:{},deletedAt:null},snippet={id:crypto.randomUUID(),name:'信件',body:'{{customer}} {{record.title}}'},rule={id:crypto.randomUUID(),name:'文字檔',extensions:'txt',contains:'',tags:[],prefix:'',folder:''};let data={data:{revision:0,contexts:[],formulas:[],automations:[],inbox:[],runs:[],recentFolders:[]},workspace:{revision:1,document:{sheets:[master],records:[record]}},productivity:{snippets:[snippet],worksets:[],rules:[rule]},tools:{views:[]},favorites:[],tracking:{queries:[]},trackingChanges:{snapshots:{},monitors:[]},operations:[],drafts:[],platform:'linux'},calls=[];
 const api={state:async()=>structuredClone(data),onProgress:()=>{},select:async source=>{calls.push(['select',source]);return {token:'selection-token',rows:[{path:'/tmp/example.txt',type:'file'}]};},ocrDraft:async input=>{calls.push(['ocrDraft',input]);return {id:'draft'};},clipboard:async()=>'剪貼簿內容',snippet:async(id,values,recordId,copy)=>{calls.push(['snippet',id,values,recordId,copy]);return {text:W.expand(snippet.body,{...values,'record.title':record.title})};},save:async(kind,input,revision)=>{calls.push(['save',kind,input,revision]);return input;},analyze:async(kind,token)=>{calls.push(['analyze',kind,token]);return kind==='compare'?{type:'text',left:'a',right:'b',rows:[{kind:'removed',left:'<script>unsafe()</script>',right:''}]}:{token:'analysis-token',scanned:2,groups:[{size:4,rows:[{path:'/a'},{path:'/b'}]}],issues:[]};},duplicatesTrash:async(token,paths)=>{calls.push(['trash',token,paths]);return {trashed:paths.length,failures:[]};},analysisCancel:async()=>{},queuePause:async()=>{},cancel:async()=>{},previewFile:async()=>{}};
 const opened=[],window={toolboxModel:require('../src/toolbox-model'),notesModel:require('../src/notes-model'),workflowAPI:api,workflowModel:W,workflowGuideModel:require('../src/workflow-guide-model'),confirm:()=>true,notesUI:{context:()=>({sheetId:id,recordId:record.id}),openSearchTarget:async(...args)=>opened.push(args)},favoritesUI:{selection:()=>({kind:'favorites',ids:['selected']})},everythingTrackingUI:{selection:()=>({kind:'tracking',id:'query',token:'snapshot',indices:[1]})},workspaceAPI:{openDrafts:async()=>{}},productivityUI:{openSection:(name,options={})=>{if(window.workflowHub?.canLeave()===false)return false;opened.push(name);document.getElementById('productivity-page').classList.remove('hidden');for(const panel of document.getElementById('productivity-page').querySelectorAll('.productivity-panel'))panel.hidden=panel.id!=='productivity-'+name;const route=window.toolboxModel.get(name);if(route?.workflow)return window.workflowHub.mount(route.workflow,options.source);window.workflowHub?.deactivate();return true;}}};
 let changed=async()=>{};window.workspaceAPI.onChanged=callback=>changed=callback;vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/workflow-hub.js'),'utf8'),{window,document,structuredClone,console,Promise});const hub=()=>document.getElementById('workflow-content'),buttons=(text,root=hub())=>root.querySelectorAll('button').filter(row=>row.textContent===text),click=async(text,root=hub())=>{const button=buttons(text,root)[0];assert.ok(button,'missing button '+text);await button.dispatch('click');await flush();},control=(label,root=hub())=>root.querySelectorAll('label').find(row=>row.children[0]?.textContent===label)?.children[1];return {changed:()=>changed(),document,window,get hub(){return hub();},api,calls,click,control,opened,record,master,set:value=>data={...data,...value}};
}
test('parameter form sends typed values and selected record only after user previews or copies',async()=>{const h=fixture();await h.window.workflowHub.open('snippets');const picker=h.control('常用文字片段');picker.value=picker.options.at(-1).value;await picker.dispatch('change');h.control('客戶／稱呼').value='Benson';await h.click('預覽內容');let args=h.calls.find(row=>row[0]==='snippet');assert.equal(args[2].customer,'Benson');assert.equal(args[3],h.record.id);assert.equal(args[4],false);await h.click('複製內容');args=h.calls.filter(row=>row[0]==='snippet').at(-1);assert.equal(args[4],true);});
test('parameter preview requires a record when referenced and editing invalidates the copy step',async()=>{
 const h=fixture();await h.window.workflowHub.open('snippets');const buttons=()=>h.hub.querySelectorAll('button'),copy=buttons().find(row=>row.textContent==='複製內容');assert.equal(copy.disabled,true);const record=h.control('帶入工作區紀錄');record.value='';await record.dispatch('change');assert.equal(buttons().find(row=>row.textContent==='預覽內容').disabled,true);record.value=h.record.id;await record.dispatch('change');assert.equal(buttons().find(row=>row.textContent==='預覽內容').disabled,false);h.control('客戶／稱呼').value='客戶 B';await h.click('預覽內容');assert.equal(copy.disabled,false);h.control('客戶／稱呼').value='客戶 C';await h.control('客戶／稱呼').dispatch('input');assert.equal(copy.disabled,true);assert.equal(h.hub.querySelector('textarea').value,'');
});
test('OCR starts with a single image chooser and preserves corrected text until explicitly saved',async()=>{
 const h=fixture();h.set({platform:'win32'});h.api.select=async source=>{h.calls.push(['select',source]);return {token:'image',rows:[{path:'/tmp/receipt.png',type:'file'}]};};h.api.ocr=async()=>({text:'辨識文字',language:'zh-Hant'});await h.window.workflowHub.open('ocr');assert.equal(h.hub.querySelectorAll('button').find(row=>row.textContent==='辨識圖片').disabled,true);await h.click('選擇一張圖片');assert.equal(h.calls.find(row=>row[0]==='select')[1].kind,'image');await h.click('辨識圖片');h.control('校正辨識結果').value='已校正金額 9,800';await h.control('校正辨識結果').dispatch('input');assert.ok(!h.calls.some(row=>row[0]==='ocrDraft'));await h.click('校正完成，存成草稿');assert.equal(h.calls.find(row=>row[0]==='ocrDraft')[1].body,'已校正金額 9,800');assert.equal(h.calls.find(row=>row[0]==='ocrDraft')[1].selectionToken,'image');
});
test('editing a parameter prevents leaving the tool if discard is canceled',async()=>{
 const h=fixture();
 await h.window.workflowHub.open('snippets');
 const input=h.control('客戶／稱呼');input.value='尚未儲存';
 await h.hub.querySelector('.workflow-body').dispatch('input',{target:input});
 h.window.confirm=()=>false;
 assert.equal(h.window.workflowHub.open('tracking'),false);
 assert.equal(input.value,'尚未儲存');
});

test('rule conflict view reuses main organizer sources and inspects one result after filtering',async()=>{
 const h=fixture();
 const sources={paths:['/tmp/example.txt','/tmp/other.pdf'],indexed:[]};
 h.window.productivityUI.ruleSources=()=>sources;
 h.window.organizeConditionEditor={fields:{extension:'副檔名'},operators:{eq:'等於'}};
 h.api.rulesPreview=async input=>{
  h.calls.push(['compare',input]);
  return {token:'analysis',rows:[
   {index:0,source:sources.paths[0],name:'example.txt',matched:2,conflict:true},
   {index:1,source:sources.paths[1],name:'other.pdf',matched:0,conflict:false}
  ]};
 };
 h.api.rulesDetail=async(token,index)=>{
  h.calls.push(['detail',token,index]);
  return [{name:'文字檔',destination:'/archive/example.txt',explanation:{field:'extension',op:'eq',value:'txt',actual:'txt',matched:true}}];
 };
 await h.window.workflowHub.open('rules');
 await h.click('比對整理頁來源');
 assert.deepEqual(h.calls.find(call=>call[0]==='compare')[1],sources);
 const filter=h.control('篩選結果');filter.value='conflict';await filter.dispatch('change');
 assert.equal(h.hub.querySelectorAll('.organize-conflict-row').length,1);
 await h.click('查看比對原因');
 assert.deepEqual(h.calls.find(call=>call[0]==='detail'),['detail','analysis',0]);
 assert.match(h.hub.textContent,/符合 · 文字檔/);
});

test('snippet parameters and OCR mount in one closeable modal and keep their independent controls',async()=>{
 const h=fixture(),window=h.window;
 assert.equal(window.workflowHub.openModal('snippets'),true);
 await flush();
 const dialog=h.hub.ownerDocument.getElementById('workflow-tool-dialog');
 assert.equal(dialog.open,true);
 assert.equal(h.hub.parentElement.id,'productivity-parameters');
 assert.ok(h.control('常用文字片段'));
 dialog.close();await flush();
 assert.equal(window.workflowHub.openModal('ocr'),true);
 await flush();
 assert.equal(dialog.open,true);
 assert.equal(h.hub.parentElement.id,'productivity-ocr');
 assert.ok(h.hub.querySelectorAll('button').some(row=>row.textContent==='選擇一張圖片'));
});

test('external parameter form holds the selected snippet and forwards its captured paste token',async()=>{
 const h=fixture(),data=await h.api.state(),id=data.productivity.snippets[0].id;
 h.set({platform:'win32'});h.api.snippetPaste=async(...args)=>{h.calls.push(['paste',...args]);return {pasted:true};};
 assert.equal(h.window.workflowHub.openModal('snippets',{snippetId:id,external:true,pasteToken:'original-window'}),true);
 await flush();
 assert.equal(h.control('常用文字片段').disabled,true);
 assert.equal(h.control('常用文字片段').value,id);
 await h.click('預覽內容');await h.click('複製並貼到原視窗');
 const args=h.calls.find(call=>call[0]==='paste');
 assert.equal(args[1],id);assert.equal(args[4],'original-window');
 assert.equal(h.document.getElementById('workflow-tool-dialog').open,false);
});

test('parameter modal respects field definitions and keeps edits local to each snippet',async()=>{
 const h=fixture();
 const data=await h.api.state();
 const first={
  ...data.productivity.snippets[0],body:'{{customer}} {{channel}} {{memo}} {{channel}}',
  defs:{
   customer:{label:'收件人',value:'Ken'},
   channel:{label:'聯絡方法',type:'選單',choices:'Email,SMS',value:'SMS'},
   memo:{label:'附註',type:'多行',optional:true}
  }
 };
 const second={id:crypto.randomUUID(),name:'Other',body:'{{customer}}'};
 h.set({productivity:{...data.productivity,snippets:[first,second]}});
 await h.window.workflowHub.open('snippets');
 assert.equal(h.control('收件人').value,'Ken');
 assert.equal(h.control('聯絡方法').tagName,'SELECT');
 assert.equal(h.control('附註').tagName,'TEXTAREA');
 assert.equal(h.control('附註').required,false);
 assert.equal(h.hub.querySelectorAll('.workflow-snippet-fields')[0].querySelectorAll('select').length,1);
 const old=h.control('收件人'),switcher=h.control('常用文字片段');
 old.value='Alice';await old.dispatch('input');
 switcher.value=second.id;await switcher.dispatch('change');
 assert.equal(h.control('客戶／稱呼').value,'');
 switcher.value=first.id;await switcher.dispatch('change');
 assert.equal(h.control('收件人').value,'Alice');
});
test('parameter preview rejects whitespace and discards a late result after edits',async()=>{
 const h=fixture();let finish;
 h.api.snippet=()=>new Promise(resolve=>{finish=resolve;});
 await h.window.workflowHub.open('snippets');
 const customer=h.control('客戶／稱呼');
 customer.value='   ';await h.click('預覽內容');assert.equal(finish,undefined);
 customer.value='Before';const pending=h.click('預覽內容');await flush();
 customer.value='After';await customer.dispatch('input');
 finish({text:'Before'});await pending;
 assert.equal(h.hub.querySelector('textarea').value,'');
 assert.equal(h.hub.querySelectorAll('button').find(row=>row.textContent==='複製內容').disabled,true);
});

async function receipt(){
 const h=fixture();
 h.set({platform:'win32'});
 h.api.select=async()=>({token:'image',rows:[{path:'/tmp/receipt.png',type:'file'}]});
 h.api.ocr=async()=>({language:'zh-Hant',text:'應付 10O 元'});
 await h.window.workflowHub.open('ocr');
 await h.click('選擇一張圖片');
 await h.click('辨識圖片');
 h.edit=async(label,value)=>{const field=h.control(label);field.value=value;await field.dispatch('input');};
 await h.edit('草稿標題','收據 A');
 await h.edit('校正辨識結果','應付 100 元');
 return h;
}
test('OCR protects unsaved corrections on cancel, failure, source picker cancel and explicit replacement',async()=>{
 const h=await receipt();
 const values=()=>['草稿標題','校正辨識結果'].map(k=>h.control(k).value);
 const expected=['收據 A','應付 100 元'];
 let calls=0,consent=false;
 h.window.confirm=()=>consent;
 h.api.ocr=async()=>{calls++;throw Error('缺少語言元件');};
 await h.click('辨識圖片');
 assert.equal(calls,0);assert.deepEqual(values(),expected);
 consent=true;
 await h.click('辨識圖片');
 assert.equal(calls,1);assert.deepEqual(values(),expected);
 h.api.select=async()=>({canceled:true});
 await h.click('選擇一張圖片');
 consent=false;
 assert.equal(h.window.workflowHub.canLeave(),false);
 assert.deepEqual(values(),expected);
 h.api.ocr=async()=>({text:'新結果',language:'zh-Hant'});
 consent=true;
 await h.click('辨識圖片');
 assert.deepEqual(values(),['收據 A','新結果']);
 consent=false;
 assert.equal(h.window.workflowHub.canLeave(),false);
 await h.click('校正完成，存成草稿');
 assert.equal(h.window.workflowHub.canLeave(),true);
 assert.equal(h.calls.at(-1)[1].title,'收據 A');
 assert.equal(h.calls.at(-1)[1].body,'新結果');
});
test('OCR ignores late results and keeps edits typed during a pending save dirty',async()=>{
 const h=await receipt();
 const result=Promise.withResolvers(),saving=Promise.withResolvers();
 h.api.ocr=()=>result.promise;
 const recognizing=h.click('辨識圖片');
 await h.edit('校正辨識結果','最後修改');
 result.resolve({text:'舊請求',language:'zh-Hant'});
 await recognizing;
 assert.equal(h.control('校正辨識結果').value,'最後修改');
 h.api.ocrDraft=()=>saving.promise;
 const submit=h.click('校正完成，存成草稿');
 await h.edit('草稿標題','');
 saving.resolve({id:'saved'});
 await submit;
 h.window.confirm=()=>false;
 assert.equal(h.window.workflowHub.canLeave(),false);
 assert.equal(h.control('草稿標題').value,'');
 assert.equal(h.control('校正辨識結果').value,'最後修改');
});
