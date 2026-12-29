'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto'),{documentFromHTML}=require('./helpers/dom'),M=require('../src/notes-model'),P=require('../src/productivity-model');
const tick=async()=>{for(let i=0;i<4;i++)await new Promise(setImmediate);};
function harness(){
 const document=documentFromHTML(fs.readFileSync(path.join(__dirname,'../src/index.html'),'utf8')),proto=Object.getPrototypeOf(document.createElement('div'));
 if(!proto.productivityPatched){const value=Object.getOwnPropertyDescriptor(proto,'value');Object.defineProperty(proto,'value',{get(){if(this.tagName==='SELECT'&&this._value===undefined)return this.children.find(child=>child.attributes.selected!==undefined)?.value??this.children[0]?.value??'';return value.get.call(this);},set:value.set});const match=proto.matches;proto.matches=function(selector){return (!selector.includes(':checked')||this.checked)&&match.call(this,selector.replace(/:checked/g,''));};Object.defineProperty(proto,'options',{get(){return this.children;}});Object.defineProperty(proto,'isConnected',{get(){let el=this;while(el.parentElement)el=el.parentElement;return el.tagName==='DOCUMENT';}});Object.defineProperty(proto,'selectedIndex',{set(value){this.value=this.children[value]?.value||'';},get(){return this.children.findIndex(child=>child.value===this.value);}});proto.productivityPatched=true;}
 const doc=M.template(()=>crypto.randomUUID(),new Date().toISOString(),'projects'),sheet=doc.sheets[0],record={id:crypto.randomUUID(),sheetId:sheet.id,title:'<script>客戶 A</script>',notes:'測試',tags:[],values:{[sheet.fields.find(field=>field.type==='date').id]:new Date().toLocaleDateString('sv-SE')},fileLinks:[{favoriteId:null,path:'/data/a.txt',label:'',type:'file'}],version:1,createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),deletedAt:null};doc.records=[record];
 let state={worksetPins:[],data:{version:1,rules:[],worksets:[],snippets:[]},workspace:{revision:1,document:doc},favorites:[{id:crypto.randomUUID(),path:'/data/a.txt',type:'file',status:'ready',label:'附件',reason:''}],reminders:{items:[]},backups:[]},failure=null,reloaded=0,restoreUI=null;const calls=[],storage=new Map(),listeners={},$=id=>document.getElementById(id);
 const api={onToolOpen:fn=>listeners.toolOpen=fn,get:async()=>structuredClone(state),save:async(kind,input)=>{const entry=P.entry(kind,{...input,id:input.id||crypto.randomUUID()});state.data[kind]=[...state.data[kind].filter(value=>value.id!==entry.id),entry];return state.data;},remove:async(kind,id)=>{state.data[kind]=state.data[kind].filter(value=>value.id!==id);},folder:async()=>'/new',repairPreview:async(from,to)=>({token:'repair',rows:[{key:'a',ready:true,label:'文件',source:from+'/a.txt',destination:to+'/a.txt'},{key:'b',ready:false,label:'缺失',source:from+'/b.txt',destination:to+'/b.txt',error:'找不到位置'}]}),repairApply:async(...args)=>{calls.push(['repair',...args]);return {updated:args[1].length};},backupCreate:async()=>{state.backups.push({name:'new.bfsbackup',size:2048});},backupPreview:async()=>({token:'restore',label:'手動備份',createdAt:new Date().toISOString(),counts:{records:[1,2],favorites:[1,3]},warning:'將取代資料'}),backupRestore:async()=>({ui:restoreUI}),backupExport:async()=>({path:'/backup'}),restoredUI:async()=>null,ackRestored:async()=>calls.push(['ack']),rulesChoose:async kind=>kind==='folders'?['/data/folder']:['/data/a.txt'],rulesPreview:async(id,paths)=>({token:'rule',rule:state.data.rules.find(row=>row.id===id),rows:paths.map(source=>({source,name:'a.txt',matched:true,destination:'/new/P_a.txt',tags:['文件']}))}),rulesAction:async(token,paths,action)=>{calls.push([action,token,paths]);return action==='tag'?{added:1,existing:0,issues:[]}:{paths,prefix:'P_',folder:'/new'};},snippetCopy:async(id,customer)=>{calls.push(['copy',id,customer]);},worksetPath:async(...args)=>calls.push(['workset-path',...args]),worksetOpen:async()=>({opened:1,failures:[],recordId:record.id}),previewChoose:async()=>({type:'text',name:'a.txt',path:'/data/a.txt',text:'<img src=x onerror=alert(1)>'}),previewLink:async()=>({type:'image',name:'a.png',path:'/data/a.png',data:'data:image/png;base64,AA=='}),boardMove:async(id,fieldId,value,revision)=>{calls.push(['board',id,fieldId,value,revision]);record.values[fieldId]=value;state.workspace.revision++;}};
 const window={studioFileDrop:{bind:(id,task)=>{listeners[id]=task;}},studioSnippetList:require('../src/snippet-list-model'),toolboxModel:require('../src/toolbox-model'),globalShortcutModel:require('../src/global-shortcuts'),productivityAPI:api,studioProductivity:P,workflowModel:require('../src/workflow-model'),settingsUI:{get:()=>({theme:'dark'})},studioShortcuts:{getBindings:()=>({})},favoritesUI:{show:value=>calls.push(['page',value])},notesUI:{openSearchTarget:async(...args)=>calls.push(['record',...args])},favoritesAPI:{onChanged:fn=>listeners.favorites=fn},workspaceAPI:{onChanged:fn=>listeners.notes=fn},desktopAPI:{get:async()=>({toolSplitWidths:{},calendarEventLimit:2}),configure:async patch=>({settings:patch}),onChanged:fn=>listeners.desktop=fn},remindersAPI:{onChanged:fn=>listeners.reminders=fn},movingUI:{start:async(...args)=>calls.push(['move-ui',...args])},confirm:()=>true,location:{reload:()=>reloaded++}};
 const localStorage={getItem:key=>storage.get(key)||null,setItem:(key,value)=>storage.set(key,value),removeItem:key=>storage.delete(key)};
 window.stickersAPI={onChanged:fn=>listeners.stickers=fn,get:async()=>({worksetPins:[...state.worksetPins]}),pin:async(source,{id,pinned})=>{
  assert.equal(source,'worksets');
  state.worksetPins=pinned?[id]:[];return {worksetPins:[...state.worksetPins]};
 }};
 const show=window.favoritesUI.show;
 window.favoritesUI.show=page=>{
  if(!window.productivityUI.canLeave(page))return false;
  show(page);
  if(page==='backup'){
   $('productivity-page').classList.add('hidden');$('settings-page').classList.remove('hidden');$('settings-panel-data').hidden=false;
   void window.productivityUI.activateBackup();
  }else if(Object.hasOwn(window.toolboxModel.pages,page)){
   $('settings-page').classList.add('hidden');$('productivity-page').classList.remove('hidden');
   void window.productivityUI.activate(page);
  }
  if(page==='worksets'){
   $('productivity-page').classList.add('hidden');
   $('worksets-page').classList.remove('hidden');
   void window.productivityUI.activateWorksets();
  }
  return true;
 };
 const context=vm.createContext({window,document,localStorage,console,structuredClone,setTimeout,clearTimeout,setInterval:()=>({unref(){}})});
 for(const file of ['resizable-split.js','shortcut-controls.js','calendar-scope.js','planning-view.js','organize-condition-editor.js','productivity.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../src',file),'utf8'),context);window.productivityUI.init({configuration:()=>({rules:{},presets:[]}),isBusy:()=>false,showFailure:(_,error)=>failure=error,rename:async(...args)=>calls.push(['rename-ui',...args])});
 return {context,document,$,state,api,window,calls,listeners,storage,localStorage,record,sheet,load:()=>{ $('productivity-page').classList.remove('hidden');return window.productivityUI.activate('rules');},failure:()=>failure,reloaded:()=>reloaded,setRestore:value=>restoreUI=value,click:async id=>{$(id).dispatch('click');await tick();},submit:async id=>{$(id).dispatch('submit');await tick();}};
}
test('tool shortcuts and direct navigation open the same independent pages',async()=>{
 const h=harness();await h.load();
 assert.equal(h.$('productivity-nav'),null);
 for(const page of ['repair','rules']){
  assert.ok(h.window.productivityUI.openSection(page));await tick();
  assert.equal(h.calls.at(-1)[1],page);
  assert.equal(h.$('productivity-'+page).hidden,false);
  assert.equal(h.$('productivity-title').textContent,h.window.toolboxModel.pages[page]);
 }
 assert.equal(h.$('tab-backup'),null);
 assert.ok(h.window.productivityUI.openSection('backup'));
 await tick();
 assert.equal(h.$('settings-panel-data').contains(h.$('backup-create')),true);
 assert.equal(h.$('productivity-page').classList.contains('hidden'),true);
 assert.equal(h.$('settings-panel-data').hidden,false);
 await h.click('tab-repair');
 assert.equal(h.$('tab-preview'),null);
 assert.equal(h.$('tab-ocr'),null);
 assert.equal(h.$('tab-parameters'),null);
 assert.equal(h.$('worksets-page'),null);
 assert.equal(h.failure(),null);
});
test('repair UI sends only checked valid rows and invalidates preview when roots change',async()=>{const h=harness();await h.load();h.$('repair-from').value='/old';h.$('repair-to').value='/new';await h.submit('repair-form');const checks=h.$('repair-list').querySelectorAll('input');assert.equal(checks[0].checked,false);assert.equal(checks[1].disabled,true);assert.equal(h.$('repair-apply').disabled,true);await h.click('repair-select');assert.equal(checks[0].checked,true);assert.equal(checks[1].checked,false);await h.click('repair-apply');assert.deepEqual(Array.from(h.calls.find(value=>value[0]==='repair')[2]),['a']);await h.submit('repair-form');h.$('repair-to').value='/other';await h.$('repair-to').dispatch('input');assert.equal(h.$('repair-apply').disabled,true);});
test('backup UI shows restore counts and restores persisted interface settings before reload',async()=>{const h=harness();await h.load();await h.click('backup-create');assert.match(h.$('backup-list').textContent,/new.bfsbackup/);await h.click('backup-import');assert.equal(h.$('backup-preview').hidden,false);assert.match(h.$('backup-counts').textContent,/1 → 3/);h.setRestore({settings:{theme:'light'},shortcuts:{x:'F1'},naming:{presets:[],activeRules:{prefix:'R_'}}});await h.click('backup-restore');assert.equal(JSON.parse(h.storage.get('brs-settings-v1')).theme,'light');assert.equal(JSON.parse(h.storage.get('brs-rules-v1')).prefix,'R_');assert.equal(h.reloaded(),1);assert.equal(h.failure(),null);});
test('rule editor uses its own prefix field and forwards move target and rename prefix',async()=>{const h=harness();await h.load();await h.click('tab-rules');h.$('rule-name').value='文件';h.$('rule-extensions').value='txt';h.$('organize-prefix').value='P_';h.$('rule-tags').value='文件';await h.submit('rule-form');assert.equal(h.state.data.rules[0].prefix,'P_');assert.equal(h.$('rule-prefix').value,'');await h.click('rule-add-files');await h.listeners['rule-source-drop'](['/data/folder','/data/a.txt']);await tick();assert.match(h.$('rule-source-count').textContent,/2 個位置/);await h.click('rule-preview');assert.equal(h.$('rule-result-table').hidden,false);await h.click('rule-move');const move=h.calls.find(value=>value[0]==='move-ui');assert.equal(move[2].targetFolder,'/new');assert.ok(h.$('rule-rename').disabled);await h.click('rule-preview');await h.click('rule-rename');assert.equal(h.calls.find(value=>value[0]==='rename-ui')[2],'P_');assert.equal(h.failure(),null);});
test('snippet search combines category and text while preview and copy expand the saved text safely',async()=>{
 const h=harness();attachWorkflow(h);
 h.state.data.snippets=[
  P.entry('snippets',{id:crypto.randomUUID(),name:'問候',body:'  {{customer}} <script>hello</script>\n',category:'工作'}),
  P.entry('snippets',{id:crypto.randomUUID(),name:'其他',body:'hello',category:''})
 ];
 await h.click('tab-snippets');
 h.$('snippet-query').value='hello';await h.$('snippet-query').dispatch('input');
 assert.equal(h.$('snippet-count').textContent,'2 個片段');
 h.$('snippet-filter-category').value='category:工作';await h.$('snippet-filter-category').dispatch('change');
 assert.match(h.$('snippet-count').textContent,/1／2/);
 const row=h.$('snippet-list').querySelector('.tool-master-item');
 await row.dispatch('click');
 h.$('snippet-customer').value='客戶 B';await h.$('snippet-customer').dispatch('input');
 assert.match(h.$('snippet-preview-text').textContent,/客戶 B <script>hello<\/script>/);
 assert.equal(h.$('snippet-preview-text').querySelectorAll('script').length,0);
 await h.click('snippet-copy');
 assert.deepEqual(h.calls.find(value=>value[0]==='copy'),['copy',h.state.data.snippets[0].id,'客戶 B']);
});
test('snippet categories fold independently, show matches and copy from the list without disturbing a draft',async()=>{
 const h=harness();attachWorkflow(h);
 h.state.data.snippets=[
  P.entry('snippets',{id:crypto.randomUUID(),name:'問候',body:'相符內容',category:'工作'}),
  P.entry('snippets',{id:crypto.randomUUID(),name:'其他',body:'另一個片段',category:''})
 ];
 await h.click('tab-snippets');
 const toggles=()=>h.$('snippet-list').querySelectorAll('.snippet-group-toggle');
 const work=()=>toggles().find(item=>item.textContent.startsWith('工作'));
 const expanded=item=>item.getAttribute('aria-expanded')==='true';
 assert.equal(work().querySelector('.snippet-group-count').textContent,'1');
 await work().dispatch('click');
 assert.equal(expanded(work()),false);
 assert.equal(toggles().filter(expanded).length,1);
 h.$('snippet-query').value='相符內容';await h.$('snippet-query').dispatch('input');
 assert.equal(toggles().length,1);assert.equal(expanded(work()),true);
 h.$('snippet-body').value='未儲存文字';await h.$('snippet-form').dispatch('input');
 await h.$('snippet-list').querySelector('.snippet-copy-item').dispatch('click');await tick();
 assert.deepEqual(h.calls.find(value=>value[0]==='copy'),['copy',h.state.data.snippets[0].id,'']);
 assert.equal(h.$('snippet-body').value,'未儲存文字');assert.match(h.$('snippet-body-count').textContent,/^5／/);
 await h.click('snippet-clear-filters');
 assert.equal(toggles().length,2);assert.equal(expanded(work()),false);
 await h.click('snippet-collapse-all');assert.ok(toggles().every(item=>!expanded(item)));
 await h.click('snippet-expand-all');assert.ok(toggles().every(expanded));
});
test('snippet sorting and the automatic frequent group preserve original categories and selections',async()=>{
 const h=harness();attachWorkflow(h);
 const prefs={snippetFrequent:true,snippetFrequentLimit:5,snippetFrequentMinUses:2};
 h.window.settingsUI.get=()=>prefs;
 h.window.settingsUI.update=patch=>Object.assign(prefs,patch);
 const entry=name=>P.entry('snippets',{id:crypto.randomUUID(),name,category:'API',body:'片段正文'});
 const alpha=entry('Alpha'),beta=entry('Beta'),gamma=entry('Gamma');
 h.state.data.snippets=[alpha,beta,gamma];
 h.state.data.snippetUsage={[alpha.id]:{count:3,at:10},[beta.id]:{count:1,at:30},[gamma.id]:{count:2,at:20}};
 await h.click('tab-snippets');
 const groups=()=>h.$('snippet-list').querySelectorAll('.snippet-group');
 const names=group=>group.querySelectorAll('.tool-master-item').map(button=>button.textContent.replace(/片段正文$/,''));
 assert.match(groups()[0].querySelector('h3').textContent,/常用（自動）/);
 assert.deepEqual(names(groups()[0]),['Alpha','Gamma']);
 assert.deepEqual(names(groups()[1]),['Alpha','Beta','Gamma']);
 await groups()[0].querySelector('.tool-master-item').dispatch('click');
 assert.equal(h.document.activeElement,groups()[0].querySelector('.tool-master-item'));
 const firstCheck=groups()[0].querySelector('.snippet-select-item');
 firstCheck.checked=true;await firstCheck.dispatch('change');
 assert.equal(groups()[1].querySelector('.snippet-select-item').checked,true);
 assert.equal(h.$('snippet-count').textContent,'3 個片段');
 h.$('snippet-sort').value='recent';await h.$('snippet-sort').dispatch('change',{target:h.$('snippet-sort')});
 assert.deepEqual(names(groups()[1]),['Beta','Gamma','Alpha']);
 assert.deepEqual(names(groups()[0]),['Alpha','Gamma']);
 prefs.snippetFrequent=false;
 await h.window.productivityUI.activate('snippets');
 assert.equal(groups().length,1);
 assert.equal(h.state.data.snippets.every(item=>item.category==='API'),true);
});

test('snippet context menus keep an open draft when copying and rename the whole category under a filter',async()=>{
 const h=harness();attachWorkflow(h);
 const make=(name,body,category)=>P.entry('snippets',{id:crypto.randomUUID(),name,body,category});
 const visible=make('甲','相符內容','原分類'),hidden=make('乙','其他內容','原分類'),other=make('丙','既有片段','目標分類');
 h.state.data.snippets=[visible,hidden,other];
 h.api.snippetsBulk=async(ids,action,category)=>{
  h.calls.push([action,[...ids],category]);
  for(const item of h.state.data.snippets)if(ids.includes(item.id))item.category=category;
 };
 let menu;
 h.window.favoritesUI.showMenu=(_,actions)=>{menu=actions;};
 h.$('snippet-category-name').select=()=>{};
 await h.click('tab-snippets');
 h.$('snippet-filter-category').value='category:原分類';await h.$('snippet-filter-category').dispatch('change');
 h.$('snippet-query').value='相符內容';await h.$('snippet-query').dispatch('input');
 const list=h.$('snippet-list'),item=list.querySelector('.tool-master-item');
 await item.dispatch('click');
 h.$('snippet-body').value='尚未儲存';await h.$('snippet-form').dispatch('input');
 await list.querySelector('.tool-master-item').dispatch('keydown',{key:'F10',shiftKey:true});
 menu.find(action=>action.label==='複製文字內容').run();await tick();
 assert.deepEqual(h.calls.find(call=>call[0]==='copy'),['copy',visible.id,'']);
 assert.equal(h.$('snippet-body').value,'尚未儲存');
 await list.querySelector('.snippet-group-toggle').dispatch('contextmenu');
 menu.find(action=>action.label==='選取這組顯示的片段').run();
 assert.equal(h.$('snippet-bulk').open,true);
 assert.equal(list.querySelector('.snippet-select-item').checked,true);
 await list.querySelector('.snippet-group-toggle').dispatch('contextmenu');
 menu.find(action=>action.label.startsWith('重新命名')).run();
 assert.match(h.$('snippet-category-description').textContent,/2 個片段/);
 h.$('snippet-category-name').value='目標分類';await h.submit('snippet-category-form');
 assert.deepEqual(h.calls.find(call=>call[0]==='category'),['category',[visible.id,hidden.id],'目標分類']);
 assert.equal(h.$('snippet-filter-category').value,'category:目標分類');
 assert.equal(h.$('snippet-category').value,'目標分類');
 assert.equal(h.$('snippet-body').value,'尚未儲存');
 await list.querySelector('.tool-master-row').dispatch('contextmenu');
 menu.find(action=>action.label.startsWith('建立副本')).run();
 assert.equal(h.$('snippet-id').value,'');
 assert.equal(h.$('snippet-name').value,'甲 副本');
 assert.equal(h.window.shortcutControls.get(h.$('snippet-shortcut')),'');
 assert.equal(h.$('snippet-delete-current').hidden,true);
});
test('calendar renders existing dates and board offers accessible status moves with revision',async()=>{const h=harness();await h.load();assert.ok(h.$('planning-content').querySelectorAll('.productivity-event').length>0);h.$('planning-sheet').value=h.sheet.id;await h.$('planning-sheet').dispatch('change');await h.click('planning-board-mode');const select=h.$('planning-content').querySelector('select');assert.ok(select.getAttribute('aria-label'));const field=h.sheet.fields.find(value=>value.type==='select');select.value=field.options[0];await select.dispatch('change');await tick();const call=h.calls.find(value=>value[0]==='board');assert.equal(call[1],h.record.id);assert.equal(call[3],field.options[0]);assert.equal(call[4],1);});
test('document preview renders plain text safely and clears document data on close',async()=>{const h=harness();await h.load();await h.click('productivity-preview');assert.equal(h.$('document-preview-dialog').open,true);assert.match(h.$('document-preview-content').textContent,/<img src=x/);assert.equal(h.$('document-preview-content').querySelectorAll('img').length,0);await h.click('document-preview-close');assert.equal(h.$('document-preview-content').children.length,0);});
test('tool operations lock navigation until completion and errors leave it usable',async()=>{const h=harness();await h.load();let resolve;h.api.backupCreate=()=>new Promise(done=>resolve=done);h.$('backup-create').dispatch('click');assert.equal(h.window.productivityUI.canLeave(),false);resolve({});await tick();assert.equal(h.window.productivityUI.canLeave(),true);h.api.backupCreate=async()=>{throw new Error('disk full');};await h.click('backup-create');assert.match(h.$('productivity-status').textContent,/disk full/);assert.equal(h.window.productivityUI.canLeave(),true);assert.equal(h.$('backup-create').disabled,false);});
test('interface storage failure retains pending restore settings without acknowledging or reloading',async()=>{const h=harness();await h.load();await h.click('backup-import');h.storage.set('brs-settings-v1','{"theme":"dark"}');h.setRestore({settings:{theme:'light'},shortcuts:{},naming:{presets:[],activeRules:{prefix:'R_'}}});const write=h.localStorage.setItem;let once=true;h.localStorage.setItem=(key,value)=>{if(once&&key==='brs-presets-v1'){once=false;throw new Error('quota exceeded');}return write(key,value);};await h.click('backup-restore');assert.equal(h.reloaded(),0);assert.equal(h.calls.some(value=>value[0]==='ack'),false);assert.equal(JSON.parse(h.storage.get('brs-settings-v1')).theme,'dark');assert.match(h.$('productivity-status').textContent,/quota exceeded/);});

test('calendar selection updates the day agenda and clears successful loading feedback',async()=>{
 const h=harness();
 h.$('planning-page').classList.remove('hidden');
 await h.load();
 assert.equal(h.$('planning-status').textContent,'');
 const calendar=h.$('planning-content');
 const days=calendar.querySelectorAll('.productivity-day');
 const other=days.find(day=>day.dataset.today==='false');
 assert.match(calendar.querySelector('.planning-agenda').textContent,/客戶 A/);
 await other.dispatch('click');
 assert.equal(other.getAttribute('aria-pressed'),'true');
 assert.match(calendar.querySelector('.planning-agenda').textContent,/這一天沒有行程/);
 await days.find(day=>day.dataset.today==='true').dispatch('click');
 assert.match(calendar.querySelector('.planning-agenda').textContent,/客戶 A/);
});

test('calendar cells render a detail title before its long master name and keep the master in the agenda',async()=>{
 const h=harness(),doc=h.state.workspace.document,sheet=doc.sheets.find(item=>item.name==='任務');
 const parent=M.parentField(doc,sheet),date=sheet.fields.find(field=>field.type==='date');
 const today=new Date().toLocaleDateString('sv-SE'),master='很長的專案主紀錄名稱'.repeat(8);
 h.record.title=master;
 doc.records.push({...h.record,id:crypto.randomUUID(),sheetId:sheet.id,title:'確認報價',
  values:{[parent.id]:[h.record.id],[date.id]:today}});
 await h.load();
 const root=h.$('planning-content');
 const detail=root.querySelectorAll('.planning-day-preview').find(item=>item.children[0].textContent==='確認報價');
 assert.ok(detail);
 assert.equal(detail.children[0].className,'planning-day-title');
 assert.equal(detail.children[0].title,'確認報價');
 assert.equal(detail.children[1].className,'planning-day-master');
 assert.equal(detail.children[1].textContent,master);
 assert.ok(root.querySelector('.planning-agenda').textContent.includes(master));
});

test('calendar displays and searches timeline item names and opens the original record',async()=>{
 const h=harness(),sheet=h.state.workspace.document.sheets[0],today=new Date().toLocaleDateString('sv-SE');
 const field={id:crypto.randomUUID(),type:'timeline',label:'專案階段'};
 sheet.fields.push(field);
 h.record.values[field.id]=[{label:'交付文件',date:today}];
 await h.load();
 h.$('planning-query').value='交付文件';
 await h.$('planning-query').dispatch('input');
 const root=h.$('planning-content'),preview=root.querySelector('.planning-day-preview'),event=root.querySelector('.productivity-event');
 assert.equal(preview.dataset.eventKind,'timeline');
 assert.equal(preview.children[0].textContent,'交付文件');
 assert.match(event.textContent,/交付文件.*客戶 A.*專案階段/);
 await event.dispatch('click');
 assert.equal(event.getAttribute('aria-expanded'),'true');
 assert.equal(preview.dataset.selected,'true');
 assert.ok(!h.calls.some(call=>call.includes(h.record.id)));
 await root.querySelector('.cp-open-record').dispatch('click');
 assert.ok(h.calls.some(call=>call.includes(h.record.id)));
});

test('calendar table settings constrain selector, dates and reminders without widening missing selections or the board',async()=>{
 const h=harness(),id=crypto.randomUUID(),field=crypto.randomUUID(),day=new Date().toLocaleDateString('sv-SE');
 const other={...structuredClone(h.sheet),id,name:'Other',fields:[{id:field,label:'Date',type:'date'}]};
 h.state.workspace.document.sheets.push(other);h.state.workspace.document.records.push({...structuredClone(h.record),id:crypto.randomUUID(),sheetId:id,title:'Excluded event',values:{[field]:day}});
 h.state.preferences={calendarScope:{scope:'selected',sheetIds:[h.sheet.id],includeStandalone:false}};
 h.state.reminders.items=[{id:crypto.randomUUID(),recordId:null,standalone:{title:'Draft event'},at:new Date().toISOString(),status:'pending'}];
 await h.load();assert.match(h.$('planning-content').textContent,/指定表格範圍/);assert.doesNotMatch(h.$('planning-content').textContent,/Excluded event|Draft event/);
 assert.ok(!h.$('planning-sheet').children.some(option=>option.value===id));
 h.state.preferences.calendarScope.sheetIds=[crypto.randomUUID()];h.listeners.desktop({settings:h.state.preferences});await tick();assert.equal(h.$('planning-content').querySelectorAll('.planning-day-preview').length,0);
 await h.click('planning-board-mode');assert.ok(h.$('planning-sheet').children.some(option=>option.value===h.sheet.id));
});

function attachWorkflow(h,beforeMount=()=>{}){
 h.context.structuredClone=structuredClone;
 h.document.addEventListener=()=>{};
 h.window.workflowModel=require('../src/workflow-model');h.window.notesModel=M;h.window.workflowGuideModel=require('../src/workflow-guide-model');
 h.window.workflowAPI={state:async()=>({data:{revision:0,contexts:[],formulas:[],automations:[],inbox:[],runs:[],recentFolders:[]},workspace:h.state.workspace,productivity:h.state.data,tools:{views:[]},favorites:[],tracking:{queries:[]},trackingChanges:{snapshots:{},monitors:[]},operations:[],drafts:[],platform:'linux'}),onProgress:()=>{},select:async source=>{h.calls.push(['source',source]);return {token:'selection',rows:[{path:'/tmp/selected.pdf',type:'file'}]};}};
 h.window.notesUI.context=()=>({sheetId:h.sheet.id,recordId:h.record.id});
  h.window.favoritesUI.show=page=>{
  if(!h.window.productivityUI.canLeave(page))return false;
  h.calls.push(['page',page]);
  const toolPage=Object.hasOwn(h.window.toolboxModel.pages,page);
  h.$('productivity-page').classList.toggle('hidden',!toolPage);
  h.$('snippets-page').classList.toggle('hidden',page!=='snippets');
  if(toolPage||page==='snippets')void h.window.productivityUI.activate(page);
  return true;
 };
 beforeMount(h);
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/workflow-hub.js'),'utf8'),h.context);
 return h.$('workflow-content');
}
test('existing external snippet shortcut opens the independent management page on initial activation',async()=>{
 const h=harness();attachWorkflow(h);h.listeners.toolOpen({kind:'snippets'});await tick();
 assert.equal(h.$('snippets-page').classList.contains('hidden'),false);
 assert.equal(h.$('productivity-page').classList.contains('hidden'),true);
 assert.equal(h.$('tab-productivity'),null);
 assert.deepEqual(h.calls.at(-1),['page','snippets']);
 assert.equal(h.failure(),null);
});

test('preview pagination and filtering keep selections keyed by source across pages',async()=>{
 const h=harness();
 h.state.data.rules=[P.entry('rules',{id:crypto.randomUUID(),name:'文件',prefix:'P_'})];
 const paths=Array.from({length:105},(_,i)=>'/data/report-'+i+'.pdf');
 h.api.rulesChoose=async()=>paths;
 h.api.rulesPreview=async(id,paths)=>({token:'rule',rule:h.state.data.rules[0],rows:paths.map(source=>({
  source,name:source.split('/').at(-1),matched:true,destination:'/new/'+source.split('/').at(-1),tags:[]
 }))});
 await h.click('tab-rules');await h.click('rule-add-files');await h.click('rule-preview');
 assert.equal(h.$('rule-results').children.length,50);
 await h.click('rule-result-next');
 assert.match(h.$('rule-result-page').textContent,/51–100 \/ 105/);
 const first=h.$('rule-results').querySelector('input');assert.equal(first.disabled,false);
 first.checked=false;await first.dispatch('change');
 assert.match(h.$('rule-result-summary').textContent,/已選 104/);
 h.$('rule-result-query').value='report-104';await h.$('rule-result-query').dispatch('input');
 assert.match(h.$('rule-result-summary').textContent,/篩選外 103/);
 await h.click('rule-select-filtered');await h.click('rule-rename');
 assert.deepEqual(Array.from(h.calls.find(call=>call[0]==='rename')[2]),[paths.at(-1)]);
});

test('Everything adds selected files for saved-rule validation and pages the same search',async()=>{
 const h=harness();
 h.window.everythingAPI={status:async()=>({supported:true,configured:true,enabled:true})};
 h.state.data.rules=[P.entry('rules',{id:crypto.randomUUID(),name:'文件'})];
 const tracked=['/data/first.pdf','/data/second.pdf'];
 h.api.rulesSearch=async(query,page)=>{
  h.calls.push(['es',query,page]);
  return {rows:[{path:tracked[page],name:'檔案.pdf'}],truncated:page===0,skipped:0};
 };
 h.api.rulesPreview=async(id,paths,indexed)=>{
  h.calls.push(['preview',id,[...paths],[...indexed]]);
  return {token:'rule',rule:h.state.data.rules[0],rows:[]};
 };
 await h.click('tab-rules');
 h.$('rule-search-query').value='ext:pdf dm:last7days';
 await h.submit('rule-search-form');
 assert.equal(h.$('rule-search-controls').hidden,false);
 h.$('rule-search-all').checked=true;await h.$('rule-search-all').dispatch('change');
 await h.click('rule-search-add');await h.click('rule-search-next');
 const check=h.$('rule-search-list').querySelector('input');check.checked=true;await check.dispatch('change');
 await h.click('rule-search-add');await h.click('rule-preview');
 assert.equal(h.calls.filter(call=>call[0]==='es').map(call=>call[2]).join(','),'0,1');
 const call=h.calls.find(call=>call[0]==='preview');
 assert.equal(call[2].join(','),tracked.join(','));
 assert.equal(call[3].join(','),tracked.join(','));
});

test('quick conditions are staged and an existing OR expression is narrowed without discarding it',async()=>{
 const h=harness();
 const saved=P.entry('rules',{
  id:crypto.randomUUID(),name:'舊規則',conditions:{mode:'any',rules:[
   {field:'extension',op:'eq',value:'pdf'},{field:'extension',op:'eq',value:'docx'}
  ]}
 });
 h.state.data.rules=[saved];await h.load();
 assert.equal(h.$('rule-advanced-conditions').hidden,false);
 const preset=h.$('rule-form').querySelector('[data-organize-preset=large]');
 await preset.dispatch('click');
 assert.equal(h.state.data.rules[0].conditions.mode,'any');
 await h.submit('rule-form');
 const combined=h.state.data.rules[0].conditions;
 assert.equal(combined.mode,'all');
 assert.deepEqual(combined.rules[0],saved.conditions);
 assert.deepEqual(combined.rules[1],{field:'size',op:'gte',value:104857600});
 assert.equal(h.failure(),null);
});

test('adding a quick condition brings basic filters into the same rule before its first save',async()=>{
 const h=harness();await h.load();
 h.$('rule-name').value='收據';h.$('rule-contains').value='receipt';h.$('rule-extensions').value='.PDF, docx';
 const preset=h.$('rule-form').querySelector('[data-organize-preset=recent]');
 await preset.dispatch('click');
 assert.equal(h.state.data.rules.length,0);
 assert.equal(h.$('rule-basic-conditions').hidden,true);
 await h.submit('rule-form');
 const rule=h.state.data.rules[0];
 assert.deepEqual(structuredClone(rule.conditions.rules),[
  {field:'extension',op:'in',value:'pdf,docx'},{field:'name',op:'contains',value:'receipt'},
  {field:'ageDays',op:'lt',value:7}
 ]);
});

test('file tool selection is transferred without directory expansion or stale approvals',async()=>{
 const h=harness();await h.load();
 const ui=h.window.productivityUI;
 h.window.confirm=()=>false;
 assert.equal(ui.openFileRules(['/data/one.txt']),true);
 assert.deepEqual(Array.from(ui.ruleSources().indexed),['/data/one.txt']);
 assert.equal(ui.openFileRules(['/data/two.txt']),false);
 assert.deepEqual(Array.from(ui.ruleSources().paths),['/data/one.txt']);
 h.window.confirm=()=>true;
 assert.equal(ui.openFileRules(['/data/two.txt']),true);
 assert.deepEqual(Array.from(ui.ruleSources().paths),['/data/two.txt']);
 assert.equal(h.$('rule-result-table').hidden,true);
});

test('file handoff over the configured limit preserves the original sources and explains the limit',async()=>{
 const h=harness();
 h.state.ruleLimit=1;
 await h.load();
 const ui=h.window.productivityUI;
 assert.equal(ui.openFileRules(['/data/one.txt']),true);
 assert.equal(ui.openFileRules(['/data/a.txt','/data/b.txt']),false);
 assert.match(h.failure().message,/最多可帶入 1 個檔案/);
 assert.deepEqual(Array.from(ui.ruleSources().paths),['/data/one.txt']);
});

test('month agenda can collapse and re-open without changing display preferences',async()=>{
 const h=harness();
 await h.load();
 const root=h.$('planning-content'),agenda=root.querySelector('.planning-agenda');
 const toggle=root.querySelector('.planning-calendar-summary').querySelector('button');
 assert.equal(toggle.getAttribute('aria-expanded'),'true');
 await toggle.dispatch('click');
 assert.equal(agenda.hidden,true);
 await root.querySelector('.productivity-day').dispatch('click');
 assert.equal(agenda.hidden,false);
 assert.equal(toggle.getAttribute('aria-expanded'),'true');
 assert.equal(h.state.preferences?.calendarShowAgenda,undefined);
});

test('calendar and agenda keep a shared query independent of the board and support plain text results',async()=>{
 const h=harness();
 await h.load();
 await h.click('planning-list-mode');
 const find=h.$('planning-query'),root=h.$('planning-content');
 find.value='客戶 A';await find.dispatch('input');
 assert.equal(root.querySelectorAll('.cp-list-item').length,1);
 assert.equal(root.querySelectorAll('script').length,0);
 await h.click('planning-board-mode');
 assert.equal(find.value,'');
 find.value='no match';await find.dispatch('input');
 assert.equal(root.querySelectorAll('.productivity-board-card').length,0);
 await h.click('planning-calendar-mode');
 assert.equal(find.value,'客戶 A');
 assert.equal(root.querySelectorAll('.planning-day-preview').length,1);
 await h.click('planning-board-mode');
 assert.equal(find.value,'no match');
});
test('moving a card can be reversed once and an older undo cannot overwrite concurrent changes',async()=>{
 const h=harness();await h.load();await h.click('planning-board-mode');
 const root=h.$('planning-content'),field=h.sheet.fields.find(f=>f.type==='select');
 const move=async()=>{const input=root.querySelector('select');input.value=field.options[0];await input.dispatch('change');await tick()};
 await move();assert.equal(h.$('cp-undo').hidden,false);
 await h.click('cp-undo');await tick();
 assert.equal(h.record.values[field.id],'');
 assert.equal(h.$('cp-undo').hidden,true);
 await move();h.state.workspace.revision++;
 await h.window.productivityUI.refreshSnippets();
 assert.equal(h.$('cp-undo').hidden,true);
 await h.click('cp-undo');await tick();
 assert.equal(h.calls.filter(call=>call[0]==='board').length,3);
});
test('the day view keeps separate reminders for a single record and passes the chosen reminder to the manager',async()=>{
 const h=harness(),at=new Date().toISOString();
 h.state.reminders.items=['a','b'].map(id=>({id,recordId:h.record.id,at,status:'pending',messageContent:'項目 '+id,available:true}));
 await h.load();
 let params;
 h.window.recordRemindersUI={open:(_,auto,p)=>{params=p}};
 const root=h.$('planning-content'),rows=root.querySelectorAll('.cp-entry');
 assert.equal(rows.length,3);
 await rows[1].querySelector('.cp-entry-head').dispatch('click');
 const detail=root.querySelector('.cp-detail');
 assert.match(detail.textContent,/項目 b/);
 await detail.querySelectorAll('button').at(-1).dispatch('click');
 assert.equal(params.id,'b');
});

test('calendar quick display keeps the layout local, sends only changed preferences and recovers from failed saves',async()=>{
 const h=harness(), patches=[];
 h.window.desktopAPI.configure=async patch=>{patches.push(patch);return {settings:{...h.state.preferences,...patch}};};
 await h.load();
 const view=h.$('cp-view');
 await view.dispatch('beforetoggle',{newState:'open'});
 assert.equal(h.$('cp-colors').value,'kind');
 h.$('cp-colors').value='master';
 await h.$('cp-colors').dispatch('change');
 h.$('cp-density').value='roomy';
 await h.$('cp-density').dispatch('change');
 assert.deepEqual(JSON.parse(h.storage.get('bfs-planning-layout-v1')),{side:true,density:'roomy',colors:'master',width:0});
 assert.equal(patches.length,0);
 h.$('cp-count').checked=false;
 await h.$('cp-count').dispatch('change');
 assert.deepEqual({...patches[0]},{calendarShowCount:false});
 assert.equal(h.$('planning-content').querySelector('.cp-num'),null);
 h.window.desktopAPI.configure=async()=>{throw Error('拒絕寫入')};
 h.$('cp-agenda').checked=false;
 await h.$('cp-agenda').dispatch('change');
 assert.equal(h.$('cp-agenda').checked,true);
 assert.equal(h.$('cp-agenda').disabled,false);
 assert.match(h.$('planning-status').textContent,/拒絕寫入/);
});

test('one day merges date labels once, keeps duplicate timeline entries independently selectable, and opens source on double click',async()=>{
 const h=harness(), day=new Date().toLocaleDateString('sv-SE');
 const key=crypto.randomUUID(), timeline=crypto.randomUUID();
 h.sheet.fields.push({id:key,label:'下次跟進',type:'date'},{id:timeline,label:'進度',type:'timeline'});
 h.record.values[key]=day;
 h.record.values[timeline]=[{label:'相同名稱',date:day},{label:'相同名稱',date:day}];
 h.record.notes='<img src=x> 內容';
 await h.load();
 const root=h.$('planning-content');
 assert.equal(root.querySelector('.cp-date-summary').textContent,'3 項全天行程');
 assert.equal(root.querySelector('.cp-agenda-body').textContent.split('下次跟進').length,2);
 assert.equal(root.querySelector('.cp-agenda-body').querySelector('img'),null);
 await h.click('planning-list-mode');
 const events=root.querySelectorAll('.cp-list-item').filter(node=>node.dataset.eventKind==='timeline');
 assert.equal(events.length,2);
 await events[1].dispatch('click');
 assert.equal(events[1].dataset.selected,'true');
 assert.equal(events[0].dataset.selected,'false');
 const open=root.querySelectorAll('.cp-entry').filter(item=>item.dataset.open==='true');
 assert.equal(open.length,1);
 await open[0].querySelector('.cp-entry-head').dispatch('dblclick');
 assert.ok(h.calls.some(call=>call.includes(h.record.id)));
});

test('calendar preserves count-only mode and distinguishes an empty day from a filtered day',async()=>{
 const h=harness();
 h.state.preferences={calendarEventLimit:0,calendarShowCount:false};
 await h.load();
 const root=h.$('planning-content');
 assert.ok(root.querySelector('.cp-num'));
 assert.equal(root.querySelector('.planning-day-preview'),null);
 await h.$('cp-view').dispatch('beforetoggle',{newState:'open'});
 assert.equal(h.$('cp-count').disabled,true);
 h.$('planning-query').value='no match';
 await h.$('planning-query').dispatch('input');
 assert.match(h.$('cp-tally').textContent,/符合 0 項/);
 assert.match(root.querySelector('.planning-agenda').textContent,/沒有符合條件/);
});

test('returning to a rule renews its preview, retains only still matching checks and never selects newly matched paths',async()=>{
 const h=harness(),rule=P.entry('rules',{id:crypto.randomUUID(),name:'報表',prefix:'R_'});
 h.state.data.rules=[rule];
 const paths=['/reports/1.pdf','/reports/2.pdf','/reports/3.pdf'];
 let generation=0,invalidated=0;
 h.api.rulesChoose=async()=>paths;
 h.api.rulesInvalidate=async()=>{invalidated++};
 h.api.rulesPreview=async()=>{
  generation++;
  return {token:String(generation),rule,rows:paths.map((source,i)=>({
   source,name:source.split('/').at(-1),matched:generation===1?i!==2:i!==0,tags:[]
  }))};
 };
 await h.click('tab-rules');await h.click('rule-add-files');await h.click('rule-preview');
 const checks=h.$('rule-results').querySelectorAll('input');
 checks[1].checked=false;await checks[1].dispatch('change');
 h.$('rule-result-query').value='1.pdf';await h.$('rule-result-query').dispatch('input');
 h.window.productivityUI.leaveRules();
 assert.equal(invalidated,1);assert.equal(h.$('rule-rename').disabled,true);
 await h.window.productivityUI.activate('rules');
 assert.equal(generation,2);assert.equal(h.$('rule-result-query').value,'1.pdf');
 assert.match(h.$('rule-result-summary').textContent,/已選 0/);
 assert.equal(h.$('rule-rename').disabled,true);
});

test('reset restores saved rule and clears dirty state without applying an edited plan',async()=>{
 const h=harness();
 h.state.data.rules=[P.entry('rules',{id:crypto.randomUUID(),name:'公司報價',prefix:'OK_'})];
 await h.load();await h.click('tab-rules');
 h.$('organize-prefix').value='NEW_';await h.$('rule-form').dispatch('input');
 assert.equal(h.$('rule-form').dataset.dirty,'true');
 h.window.productivityUI.fileActions.resetRule();
 assert.equal(h.$('organize-prefix').value,'OK_');
 assert.equal(h.$('rule-form').dataset.dirty,'false');
 assert.equal(h.$('rule-rename').disabled,true);
 assert.equal(h.calls.some(call=>['tag','rename','move'].includes(call[0])),false);
});
