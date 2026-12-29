'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
const P=require('../src/productivity-model'),{ProductivityStore}=require('../src/productivity-store'),{ProfileService,recoverProfile,normalizeBundle}=require('../src/profile-service'),{PathRepair,translate}=require('../src/path-repair'),{FileRules}=require('../src/file-rules'),{readPreview}=require('../src/document-preview'),{NotesStore}=require('../src/notes-store'),{NotesToolsStore}=require('../src/notes-tools-store'),{FavoritesStore}=require('../src/favorites-store'),{DesktopState}=require('../src/desktop-state'),{RecordReminders}=require('../src/record-reminders');
function setup(t){const root=fs.mkdtempSync(path.join(os.tmpdir(),'bfs-productivity-')),notes=new NotesStore(path.join(root,'workspace.sqlite')),favorites=new FavoritesStore(path.join(root,'favorites.json')),tools=new NotesToolsStore(path.join(root,'workspace-tools.json')),desktop=new DesktopState(path.join(root,'desktop-state.json')),productivity=new ProductivityStore(path.join(root,'productivity.json')),reminders=new RecordReminders(path.join(root,'record-reminders.json'),{document:()=>notes.get().document,settings:()=>desktop.settings,setIntervalFn:()=>null,clearIntervalFn:()=>{}});let clock=Date.now();const profile=new ProfileService({root,notes:()=>notes,favorites,tools:()=>tools,desktop:()=>desktop,productivity,reminders:()=>reminders,now:()=>clock,reload:()=>{productivity.reload();reminders.reload();desktop.data=new DesktopState(desktop.filename).data;}});t.after(()=>{notes.close();fs.rmSync(root,{recursive:true,force:true});});return {root,notes,favorites,tools,desktop,productivity,reminders,profile,advance:()=>clock+=600001};}
function file(root,name,content='text'){const filename=path.join(root,name);fs.mkdirSync(path.dirname(filename),{recursive:true});fs.writeFileSync(filename,content);return filename;}
function recordFixture(h,source){const state=h.notes.addTemplate('clients'),sheet=state.document.sheets[0],field=sheet.fields.find(value=>value.type==='text');const saved=h.notes.saveRecord({sheetId:sheet.id,title:'客戶 A',notes:'備註',tags:['工作'],values:{[field.id]:source},fileLinks:[{favoriteId:null,path:source,type:'file',label:''}]});return {sheet,field,record:saved.document.records[0]};}
test('root mapping respects directory boundaries and maps the root itself',()=>{const old=path.resolve('old'),next=path.resolve('new');assert.equal(translate(path.resolve('oldish/a'),old,next),null);assert.equal(translate(path.join(old,'a'),old,next),path.join(next,'a'));assert.equal(translate(old,old,next),next);});
test('repair previews and updates favorites, structured links and independent path fields with backup',t=>{const h=setup(t),source=file(h.root,'old/a.txt'),target=file(h.root,'new/a.txt','new disk'),favorite=h.favorites.addPaths([source],['原標籤']).ids[0],{field,record}=recordFixture(h,source),repair=new PathRepair(h.profile),preview=repair.preview(path.dirname(source),path.dirname(target));assert.equal(preview.rows.length,3);assert.ok(preview.rows.every(value=>value.ready));const result=repair.apply(preview.token,preview.rows.map(value=>value.key),{rules:{prefix:'keep_'},presets:[]});assert.equal(result.updated,3);assert.equal(h.favorites.get(favorite,true).path,target);const actual=h.notes.get().document.records[0];assert.equal(actual.fileLinks[0].path,target);assert.equal(actual.values[field.id],target);assert.equal(actual.version,record.version+1);assert.equal(h.profile.history().length,1);assert.equal(fs.existsSync(source),true);assert.throws(()=>repair.apply(preview.token,preview.rows.map(value=>value.key),{}),/預覽/);});
test('repair suggestions find registered local files, folders and images and exclude missing references',async t=>{
 const h=setup(t),source=file(h.root,'old/example.txt'),image=file(h.root,'photos/receipt.png');
 const missing=file(h.root,'old/missing.txt');
 h.favorites.addPaths([source,path.dirname(image),missing]);fs.unlinkSync(missing);
 recordFixture(h,source);
 const draft=h.notes.createDraft();
 h.notes.saveDraft(draft.id,draft.version,{attachments:[{path:image,type:'file'}]});
 const repair=new PathRepair(h.profile),{rows}=await repair.locations();
 const found=new Map(rows.map(row=>[row.path,row]));
 assert.deepEqual(found.get(source).sources,['favorite','link','field']);
 assert.equal(found.get(path.dirname(image)).type,'folder');
 assert.equal(found.get(image).type,'image');
 assert.equal(found.get(image).root,path.dirname(image));
 assert.equal(found.has(missing),false);
 assert.deepEqual((await repair.locations('receipt')).rows.map(row=>row.path),[image]);
 assert.deepEqual((await repair.locations('',{type:'folder',source:'favorite'})).rows.map(row=>row.path),[path.dirname(image)]);
 assert.deepEqual((await repair.locations('',{type:'image',source:'draft'})).rows.map(row=>row.path),[image]);
 assert.deepEqual((await repair.locations('',{type:'image',source:'favorite'})).rows,[]);
});
test('repair excludes missing and mismatched targets and rejects unknown selections atomically',t=>{const h=setup(t),source=file(h.root,'old/a.txt');fs.mkdirSync(path.join(h.root,'new','a.txt'),{recursive:true});h.favorites.addPaths([source]);const repair=new PathRepair(h.profile),preview=repair.preview(path.dirname(source),path.join(h.root,'new'));assert.equal(preview.rows[0].ready,false);assert.match(preview.rows[0].error,/類型/);assert.throws(()=>repair.apply(preview.token,[preview.rows[0].key],{}),/無效/);assert.equal(h.favorites.read().items[0].path,source);});
test('repair rejects changed profile data, expired previews and replaced destination files',t=>{const h=setup(t),source=file(h.root,'old/a.txt'),target=file(h.root,'new/a.txt');const id=h.favorites.addPaths([source]).ids[0],repair=new PathRepair(h.profile);let preview=repair.preview(path.dirname(source),path.dirname(target));h.favorites.update([id],{label:'changed'});assert.throws(()=>repair.apply(preview.token,[preview.rows[0].key],{}),/變更/);preview=repair.preview(path.dirname(source),path.dirname(target));h.advance();assert.throws(()=>repair.apply(preview.token,[preview.rows[0].key],{}),/過期/);preview=repair.preview(path.dirname(source),path.dirname(target));fs.renameSync(target,target+'.old');fs.writeFileSync(target,'replacement');assert.throws(()=>repair.apply(preview.token,[preview.rows[0].key],{}),/新位置已變更/);});
test('repair refuses duplicate favorites before writing either store',t=>{const h=setup(t),source=file(h.root,'old/a.txt'),target=file(h.root,'new/a.txt');h.favorites.addPaths([source,target]);const before=h.favorites.read(),repair=new PathRepair(h.profile),preview=repair.preview(path.dirname(source),path.dirname(target));assert.throws(()=>repair.apply(preview.token,[preview.rows[0].key],{}),/重複/);assert.deepEqual(h.favorites.read(),before);assert.equal(h.profile.history().length,0);});
test('transaction failure restores JSON and SQLite together',t=>{const h=setup(t),source=file(h.root,'old/a.txt'),target=file(h.root,'new/a.txt');h.favorites.addPaths([source]);recordFixture(h,source);const before={favorites:h.favorites.read(),notes:h.notes.get()},repair=new PathRepair(h.profile),preview=repair.preview(path.dirname(source),path.dirname(target)),change=h.notes.change.bind(h.notes);h.notes.change=(task,revision)=>change(doc=>{task(doc);throw new Error('simulated commit failure');},revision);assert.throws(()=>repair.apply(preview.token,preview.rows.map(value=>value.key),{}),/simulated/);assert.deepEqual(h.favorites.read(),before.favorites);assert.deepEqual(h.notes.get(),before.notes);assert.equal(fs.existsSync(h.profile.journal),false);});
test('full backup preserves all components and naming settings through validation and restore',t=>{const h=setup(t),source=file(h.root,'data/a.txt');h.favorites.addPaths([source]);const {record}=recordFixture(h,source);h.productivity.save('snippets',{name:'回覆',body:'Hello {{customer}}',category:'工作'});h.reminders.save({recordId:record.id,at:new Date(Date.now()+3600000).toISOString(),repeat:'none',delivery:'default'});h.desktop.update({fontSize:'17'});const ui={settings:{notesPanelWidth:333},shortcuts:{},rules:{prefix:'invoice_'},presets:[]},bundle=h.profile.snapshot(ui);assert.equal(normalizeBundle(bundle).ui.naming.activeRules.prefix,'invoice_');h.favorites.remove(h.favorites.read().items.map(value=>value.id));h.productivity.remove('snippets',h.productivity.get().snippets[0].id);const preview=h.profile.preview(bundle);assert.deepEqual(preview.counts.favorites,[0,1]);assert.deepEqual(preview.counts.snippets,[0,1]);const result=h.profile.restore(preview.token,ui);assert.equal(result.ui.naming.activeRules.prefix,'invoice_');assert.equal(h.favorites.read().items.length,1);assert.equal(h.productivity.get().snippets.length,1);assert.equal(h.reminders.items.length,1);assert.equal(JSON.parse(fs.readFileSync(path.join(h.root,'restored-ui.json'))).settings.notesPanelWidth,333);assert.equal(h.profile.history().length,1);});
test('failed full restore rolls every partially written JSON component back with SQLite',t=>{const h=setup(t),bundle=h.profile.snapshot({});h.productivity.save('snippets',{name:'keep',body:'keep',category:''});h.desktop.update({fontSize:'19'});h.favorites.addPaths([file(h.root,'data/a.txt')]);recordFixture(h,path.join(h.root,'data/a.txt'));const before={document:h.notes.get(),favorites:h.favorites.read(),desktop:structuredClone(h.desktop.data),productivity:h.productivity.get()},preview=h.profile.preview(bundle),change=h.notes.change.bind(h.notes);h.notes.change=(task,revision)=>change(doc=>{task(doc);throw new Error('restore commit failed');},revision);assert.throws(()=>h.profile.restore(preview.token,{}),/restore commit failed/);assert.deepEqual(h.notes.get(),before.document);assert.deepEqual(h.favorites.read(),before.favorites);assert.deepEqual(new DesktopState(h.desktop.filename).data,before.desktop);assert.deepEqual(new ProductivityStore(h.productivity.filename).get(),before.productivity);assert.equal(fs.existsSync(path.join(h.root,'restored-ui.json')),false);});
test('backup previews reject corrupt payloads, duplicate reminders and stale local data',t=>{const h=setup(t);const bundle=h.profile.snapshot({});assert.throws(()=>h.profile.preview({...bundle,schemaVersion:9}),/完整備份/);const preview=h.profile.preview(bundle);h.productivity.save('snippets',{name:'x',category:'',body:'x'});assert.throws(()=>h.profile.restore(preview.token,{}),/變更/);assert.equal(h.productivity.get().snippets.length,1);assert.throws(()=>h.profile.historyPath('../favorites.json'),/不存在/);});
test('interrupted profile journal restores every fixed component on next startup',t=>{const h=setup(t),source=file(h.root,'data/a.txt');h.favorites.addPaths([source]);const before=h.notes.get().document,files=['favorites.json','record-reminders.json','workspace-tools.json','desktop-state.json','productivity.json','restored-ui.json'].map(name=>({name,text:fs.existsSync(path.join(h.root,name))?fs.readFileSync(path.join(h.root,name),'utf8'):null}));fs.writeFileSync(h.profile.journal,JSON.stringify({version:1,document:before,files}));h.favorites.remove(h.favorites.read().items.map(value=>value.id));h.notes.addTemplate('clients');assert.equal(recoverProfile(h.root,h.notes),true);assert.deepEqual(h.notes.get().document,before);assert.equal(h.favorites.read().items.length,1);assert.equal(recoverProfile(h.root,h.notes),false);});
test('rules match extension, name and modification date, tag without moving and reject stale sources',async t=>{const h=setup(t),source=file(h.root,'收據.PDF');h.productivity.save('rules',{name:'收據',extensions:'.pdf,png',contains:'收據',prefix:'家庭_',tags:['家庭'],folder:'',after:'2020-01-01'});const rules=new FileRules({store:h.productivity,favorites:h.favorites}),rule=h.productivity.get().rules[0],preview=await rules.preview(rule.id,[source]);assert.equal(preview.rows[0].matched,true);assert.equal(path.basename(preview.rows[0].destination),'家庭_收據.PDF');rules.tag(preview.token,[source]);assert.deepEqual(h.favorites.read().items[0].tags,['家庭']);assert.equal(fs.existsSync(source),true);const stale=await rules.preview(rule.id,[source]);fs.writeFileSync(source,'changed');assert.throws(()=>rules.tag(stale.token,[source]),/來源已變更/);});
test('edited rules revoke earlier suggestions and arbitrary paths cannot be injected',async t=>{const h=setup(t),source=file(h.root,'a.txt'),other=file(h.root,'b.txt');h.productivity.save('rules',{name:'文字',extensions:'txt',tags:['A']});const rule=h.productivity.get().rules[0],rules=new FileRules({store:h.productivity,favorites:h.favorites}),preview=await rules.preview(rule.id,[source]);assert.throws(()=>rules.selected(preview.token,[other]),/建議項目/);h.productivity.save('rules',{...rule,tags:['B']});assert.throws(()=>rules.tag(preview.token,[source]),/規則已變更/);});
test('snippet variables expand literally and tools survive restart without accepting unknown commands',t=>{const h=setup(t);h.productivity.save('snippets',{name:'信件',category:'工作',body:'{{customer}}：{{today}} {{unknown}}'});const restored=new ProductivityStore(h.productivity.filename),snippet=restored.get().snippets[0];assert.equal(P.expandSnippet(snippet.body,{customer:'$&',today:'2026-11-04'}),'$&：2026-11-04 {{unknown}}');assert.throws(()=>h.productivity.save('execute',{name:'x'}),/類型/);assert.throws(()=>h.productivity.save('rules',{name:'x',prefix:'../escape',tags:[]}),/字元/);assert.throws(()=>h.productivity.save('worksets',{name:'x',favoriteIds:['invalid'],recordIds:[]}),/選取/);});
test('calendar combines date fields with local-time reminders and excludes recycled records',t=>{const h=setup(t),state=h.notes.addTemplate('projects'),sheet=state.document.sheets.find(value=>value.fields.some(field=>field.type==='date')),field=sheet.fields.find(value=>value.type==='date'),record=h.notes.saveRecord({sheetId:sheet.id,title:'合約',notes:'',tags:[],values:{[field.id]:'2026-11-14'},fileLinks:[]}).document.records[0],doc=h.notes.get().document,events=P.agenda(doc,[{recordId:record.id,at:new Date(2026,10,15,1).toISOString(),status:'pending'}],'2026-11');assert.deepEqual(events.map(value=>value.date),['2026-11-14','2026-11-15']);doc.records[0].deletedAt=new Date().toISOString();assert.equal(P.agenda(doc,[],'2026-11').length,0);});
test('board retains unset status, validates fields and persists a status move using workspace revision',t=>{const h=setup(t),state=h.notes.addTemplate('clients'),sheet=state.document.sheets[0],field=sheet.fields.find(value=>value.type==='select'),saved=h.notes.saveRecord({sheetId:sheet.id,title:'客戶',notes:'',tags:[],values:{},fileLinks:[]});assert.equal(P.board(saved.document,sheet.id,field.id)[0].records.length,1);const result=h.notes.updateCells([{recordId:saved.document.records[0].id,fieldId:field.id,value:field.options[0]}],saved.revision);assert.equal(P.board(result.document,sheet.id,field.id)[1].records.length,1);assert.throws(()=>h.notes.updateCells([{recordId:saved.document.records[0].id,fieldId:field.id,value:'not an option'}],result.revision),/選項/);});
test('document previews decode UTF text, limit size, recognize PDF and read HTML literally and refuse executable/SVG',t=>{const h=setup(t);assert.equal(readPreview(file(h.root,'a.txt','<script>alert(1)</script>')).text,'<script>alert(1)</script>');assert.equal(readPreview(file(h.root,'unicode.txt',Buffer.concat([Buffer.from([255,254]),Buffer.from('文字','utf16le')]))).text,'文字');assert.equal(readPreview(file(h.root,'a.png',Buffer.from([137,80,78,71]))).type,'image');assert.equal(readPreview(file(h.root,'a.pdf','%PDF-1.7\n%%EOF')).type,'pdf');assert.throws(()=>readPreview(file(h.root,'bad.pdf','not pdf')),/有效/);assert.equal(readPreview(file(h.root,'manual.html','<script>hello()</script>')).text,'<script>hello()</script>');for(const extension of ['exe','svg','url'])assert.throws(()=>readPreview(file(h.root,'x.'+extension,'x')),/預覽支援/);assert.throws(()=>readPreview(file(h.root,'large.txt',Buffer.alloc(2*1024*1024+1))),/MB/);});
test('PDF preview snapshots use a private sandbox without preload and block external requests',async t=>{const h=setup(t),source=file(h.root,'document.pdf','%PDF-1.7\n%%EOF'),windows=[],{DocumentPreview}=require('../src/document-preview');class Window{constructor(options){this.options=options;windows.push(this);this.events={};this.webContents={session:{webRequest:{onBeforeRequest:fn=>this.request=fn},setPermissionRequestHandler:fn=>this.permission=fn,setPermissionCheckHandler:fn=>this.permissionCheck=fn,on:()=>{}},on:(name,fn)=>this.events[name]=fn,setWindowOpenHandler:fn=>this.open=fn};}on(name,fn){this.events[name]=fn;}async loadURL(url){this.url=url;}destroy(){this.events.closed();}}
 const preview=new DocumentPreview({BrowserWindow:Window,root:path.join(h.root,'preview'),parent:()=>null});const result=await preview.show(source),window=windows[0],snapshot=require('node:url').fileURLToPath(window.url);assert.equal(result.opened,true);assert.equal(window.options.webPreferences.sandbox,true);assert.equal(window.options.webPreferences.nodeIntegration,false);assert.equal(window.options.webPreferences.preload,undefined);let denied;window.request({url:'https://example.com'},value=>denied=value.cancel);assert.equal(denied,true);window.request({url:require('node:url').pathToFileURL(source).href},value=>denied=value.cancel);assert.equal(denied,true);window.request({url:window.url},value=>denied=value.cancel);assert.equal(denied,false);window.request({url:'chrome-extension://mhjfbmdgcfjbbpaeojofohoefgiehjai/index.html'},value=>denied=value.cancel);assert.equal(denied,false);window.request({url:'chrome://resources/css/text_defaults_md.css'},value=>denied=value.cancel);assert.equal(denied,false);window.request({url:'chrome-extension://other/index.html'},value=>denied=value.cancel);assert.equal(denied,true);window.request({url:'chrome://settings/'},value=>denied=value.cancel);assert.equal(denied,true);assert.equal(window.open().action,'deny');assert.equal(window.permissionCheck(),false);fs.writeFileSync(source,'modified');assert.equal(fs.readFileSync(snapshot,'utf8'),'%PDF-1.7\n%%EOF');preview.close();assert.equal(fs.existsSync(snapshot),false);
});
test('unfinished commit keeps its recovery journal, suspends background work and rolls back on restart',t=>{const h=setup(t),before=h.notes.get().document,unlink=fs.unlinkSync;let suspended=0;h.profile.onIncomplete=()=>suspended++;fs.unlinkSync=function(filename,...args){if(filename===h.profile.journal)throw new Error('journal locked');return unlink.call(this,filename,...args);};try{assert.throws(()=>h.profile.transaction(doc=>{doc.name='new workspace';}),/日誌/);}finally{fs.unlinkSync=unlink;}assert.equal(suspended,1);assert.equal(fs.existsSync(h.profile.journal),true);assert.throws(()=>h.profile.transaction(()=>{}),/待復原/);recoverProfile(h.root,h.notes);assert.deepEqual(h.notes.get().document,before);});

test('the selected preview path rejects a public UNC source before reading and reads local HTML as text',async t=>{
 const h=setup(t);
 const {readSelectedPreview}=require('../src/document-preview');
 await assert.rejects(readSelectedPreview('\\\\8.8.8.8\\share\\manual.pdf'),/外部網路共享/);
 const html=file(h.root,'manual.htm','<img src="https://example.test/x">');
 const result=await readSelectedPreview(html);
 assert.equal(result.type,'text');
 assert.equal(result.text,'<img src="https://example.test/x">');
});


test('full backups include tagged Everything query rules and restore them without executable authorization',t=>{
 const h=setup(t),{EverythingTracking}=require('../src/everything-tracking'),tracking=new EverythingTracking({favorites:h.favorites,bridge:{status:()=>({enabled:false})}});
 const query=tracking.save({name:'Large files',text:'dm:last7days size:>200mb',mode:'syntax',type:'file',tags:['Large'],enabled:true});tracking.configure(300);const bundle=h.profile.snapshot({});assert.equal(bundle.favorites.everythingSearches[0].id,query.id);assert.equal(bundle.favorites.everythingRefreshSeconds,300);
 tracking.remove(query.id);const preview=h.profile.preview(bundle);h.profile.restore(preview.token,{});assert.equal(tracking.list().queries[0].text,query.text);assert.deepEqual(tracking.list().queries[0].tags,['Large']);assert.ok(!fs.existsSync(path.join(h.root,'everything-config.json')));
});

test('organizing accepts more than 1,000 first-layer files, de-duplicates sources and enforces the batch limit',async t=>{
 const {collectRuleSources,RULE_LIMIT}=require('../src/file-rules');
 const h=setup(t),folder=path.join(h.root,'batch'),child=file(folder,'nested/hidden.txt');
 const files=Array.from({length:RULE_LIMIT},(_,index)=>file(folder,index+'.txt'));
 const expanded=await collectRuleSources([folder,files[0],folder]);
 assert.equal(expanded.length,RULE_LIMIT);
 assert.ok(!expanded.includes(child));
 h.productivity.save('rules',{name:'文件',extensions:'txt'});
 const rule=h.productivity.get().rules[0],rules=new FileRules({store:h.productivity,favorites:h.favorites});
 const preview=await rules.preview(rule.id,expanded);
 assert.equal(preview.rows.length,RULE_LIMIT);
 assert.ok(preview.rows.every(row=>row.matched));
 assert.equal(rules.selected(preview.token,[files.at(-1)]).rows[0].source,files.at(-1));
 file(folder,'over-limit.txt');
 await assert.rejects(collectRuleSources([folder]),/超過 5,000/);
 const indexed=await collectRuleSources([folder],[folder]);
 assert.deepEqual(indexed,[folder]);
 assert.equal((await rules.preview(rule.id,indexed)).rows[0].matched,false);
});

test('organizing and conflict analysis agree on new file conditions and distinct destination paths',async t=>{
 const h=setup(t),{scanRuleConflicts,explainRuleConflicts}=require('../src/file-rules');
 const pdf=file(h.root,'inbox/report.PDF','test file'),archive=file(h.root,'inbox/archive.zip'),old=file(h.root,'inbox/old.pdf');
 fs.utimesSync(old,new Date(2000,0,1),new Date(2000,0,1));
 const future=file(h.root,'inbox/future.pdf');
 fs.utimesSync(future,new Date(2099,0,1),new Date(2099,0,1));
 const conditions={mode:'all',rules:[
  {mode:'any',rules:[{field:'stem',op:'starts',value:'report'},{field:'extension',op:'eq',value:'pdf'}]},
  {field:'folder',op:'eq',value:path.dirname(pdf)},
  {field:'path',op:'notContains',value:'draft'},
  {field:'size',op:'gte',value:1},
  {field:'ageDays',op:'lt',value:7}
 ]};
 h.productivity.save('rules',{name:'新規則',conditions,prefix:'A_'});
 h.productivity.save('rules',{name:'舊規則',extensions:'pdf',prefix:'A_'});
 let rules=h.productivity.get().rules;
 const matches=await new FileRules({store:h.productivity,favorites:h.favorites}).preview(rules[0].id,[pdf,archive,old,future]);
 assert.deepEqual(matches.rows.map(row=>row.matched),[true,false,false,false]);
 let analysis=await scanRuleConflicts([pdf,archive,old,future],rules);
 assert.deepEqual(analysis.map(row=>row.matched),[2,0,1,1]);
 assert.equal(analysis[0].conflict,false);
 h.productivity.save('rules',{...rules[1],prefix:'B_'});
 rules=h.productivity.get().rules;
 analysis=await scanRuleConflicts([pdf,archive],rules);
 assert.equal(analysis[0].conflict,true);
 assert.equal(analysis[1].conflict,false);
 assert.deepEqual(explainRuleConflicts(analysis[0],rules).map(row=>[path.basename(row.destination),row.explanation.matched]),[['A_report.PDF',true],['B_report.PDF',true]]);
 assert.equal(fs.existsSync(pdf),true);
});

test('conflict preview reuses organizing sources, returns light summaries and loads details on demand',async t=>{
 const h=setup(t),{registerWorkflow}=require('../src/workflow-ipc'),handlers=new Map();
 const pdf=file(h.root,'inbox/a.pdf'),nested=file(h.root,'inbox/child/b.pdf');
 h.productivity.save('rules',{name:'PDF',extensions:'pdf',prefix:'A_'});
 h.productivity.save('rules',{name:'全部',prefix:'B_'});
 registerWorkflow({handle:(channel,handler)=>handlers.set(channel,handler),root:h.root,productivity:{store:h.productivity},blocked:()=>false});
 const {token,rows}=await handlers.get('workflow-rules-preview')(null,{paths:[path.dirname(pdf)],indexed:[]});
 assert.equal(rows.length,1);
 assert.equal(rows[0].source,pdf);assert.equal(rows[0].matched,2);assert.equal(rows[0].conflict,true);
 assert.equal('facts' in rows[0],false);
 assert.ok(!rows.some(row=>row.source===nested));
 const inspect=handlers.get('workflow-rules-detail');
 assert.equal(inspect(null,token,rows[0].index).length,2);
 assert.throws(()=>inspect(null,token,-1),/選取/);
 await assert.rejects(handlers.get('workflow-rules-preview')(null,{paths:Array(1001).fill(pdf)}),/1,000/);
});

test('legacy full backup restores archived workset definitions and pin references',t=>{
 const h=setup(t),id=crypto.randomUUID();
 const item={id,name:'Archived',favoriteIds:[],recordIds:[],paths:[path.join(h.root,'old.txt')]};
 const pin={id,kind:'workset'};
 const bundle=h.profile.snapshot({});
 bundle.productivity.worksets=[item];
 bundle.tools.fileStickerPins=[pin];
 const preview=h.profile.preview(bundle);
 h.profile.restore(preview.token,{});
 const restoredTools=new h.tools.constructor(h.tools.filename);
 h.productivity.reload();
 assert.deepEqual(h.productivity.get().worksets,[item]);
 assert.deepEqual(restoredTools.get().fileStickerPins,[pin]);
 restoredTools.clearStickerPins();
 assert.deepEqual(restoredTools.get().fileStickerPins,[pin]);
});
test('comparison import picker accepts a real full backup as well as settings JSON',async t=>{
 const h=setup(t),compareWorkspace={width:38,tree:true,profiles:[]};
 const backup=h.profile.backup({settings:{compareWorkspace}});
 const file=h.profile.historyPath(backup.name);
 assert.equal(path.extname(file),'.bfsbackup');
 let invoke;
 require('../src/file-compare-ipc').register({
  root:h.root,handle:(_,handler)=>{invoke=(action,value)=>handler({},action,value);},parent:()=>null,
  dialog:{showOpenDialog:async(_,options)=>{
   const allowed=options.filters.flatMap(filter=>filter.extensions);
   assert.ok(allowed.includes('json')&&allowed.includes(path.extname(file).slice(1)));
   return {filePaths:[file]};
  }}
 });
 const preview=await invoke('settings-preview');
 assert.deepEqual(preview.view,compareWorkspace);
 assert.equal(await invoke('settings-confirm',preview.token),true);
});
test('full restore rejects malformed ZIP roots before creating a restore point',t=>{
 const h=setup(t),archive={mode:'archive',name:'zip',paths:['a','b'],exclude:'',prefixes:['release','']};
 const bundle=h.profile.snapshot({settings:{compareWorkspace:{profiles:[archive]}}});
 assert.deepEqual(normalizeBundle(bundle).ui.settings.compareWorkspace.profiles,[archive]);
 const preview=h.profile.preview(bundle);
 bundle.ui.settings.compareWorkspace.profiles[0].prefixes=['release'];
 assert.throws(()=>h.profile.preview(bundle),/根目錄/);
 assert.throws(()=>h.profile.restore(preview.token,{}));
 assert.equal(h.profile.history().length,0);
 assert.equal(fs.existsSync(path.join(h.root,'restored-ui.json')),false);
});

test('V05 settings file and full profile carry the same comparison category across isolated roots',async t=>{
 const {createSettingsExport,writeSettingsExport}=require('../src/settings-export');
 const {importer}=require('../src/compare-settings');
 const {comparisonPatch,normalize,load,KEY}=require('../src/settings-model');
 const source=setup(t),target=setup(t);
 const profile={name:'發佈',mode:'archive',paths:['a.zip','b.zip'],prefixes:['release','src'],exclude:''};
 const ui={settings:{theme:'light',compareWorkspace:{tree:true,width:42,profiles:[profile]}},rules:{prefix:'報表_'}};
 const settings=createSettingsExport(ui,source.desktop.settings,require('../package.json').version);
 const out=path.join(source.root,'設定.json');
 writeSettingsExport(out,settings);
 const backup=source.profile.backup(ui);
 const api=importer();
 const original=normalize({theme:'dark',compareWorkspace:{tree:false,width:30,profiles:[]}});
 let current=original.compareWorkspace;
 for(const file of [out,source.profile.historyPath(backup.name)]){
  const preview=await api.preview(file);
  assert.deepEqual(preview.view,ui.settings.compareWorkspace);
  assert.equal(await api.confirm(preview.token),true);
  const merged=comparisonPatch(current,preview.view,'both');
  const saved=JSON.stringify({...original,compareWorkspace:merged});
  const reloaded=load({getItem:key=>key===KEY?saved:null});
  assert.equal(reloaded.theme,original.theme);
  current=reloaded.compareWorkspace;
  assert.deepEqual(current,ui.settings.compareWorkspace);
  await assert.rejects(api.confirm(preview.token),/失效/);
 }
 const exported=target.profile.snapshot({settings:{...original,compareWorkspace:current}});
 assert.equal(exported.ui.settings.theme,original.theme);
 assert.deepEqual(exported.ui.settings.compareWorkspace,current);
 const pending=await api.preview(out);
 fs.appendFileSync(out,' ');
 await assert.rejects(api.confirm(pending.token),/變更/);
});

test('V05 legacy profile restores and its automatic backup returns the destination to its original state',t=>{
 const {readJSON}=require('../src/profile-service');
 const source=setup(t),target=setup(t);
 const local={settings:{notesPanelWidth:355},rules:{prefix:'本機_'}};
 target.desktop.update({fontSize:'17'});
 target.productivity.save('snippets',{name:'保留',body:'本機內容',category:'測試'});
 const before=target.productivity.get().snippets;
 assert.equal(before.length,1);
 const bundle=source.profile.snapshot({settings:{notesPanelWidth:320},rules:{prefix:'舊版_'}});
 // Simulate a schema-1 export predating the optional sections.
 for(const key of ['workflow','auxiliary','coverage','assets'])delete bundle[key];
 delete bundle.ui.settings.compareWorkspace;
 const fileName=file(source.root,'legacy.bfsbackup',JSON.stringify(bundle));
 const bytes=fs.readFileSync(fileName);
 const preview=target.profile.preview(readJSON(fileName));
 assert.deepEqual(preview.counts.snippets,[1,0]);
 assert.deepEqual(target.productivity.get().snippets,before);
 const applied=target.profile.restore(preview.token,local);
 assert.equal(applied.ui.naming.activeRules.prefix,'舊版_');
 assert.equal(applied.ui.settings.notesPanelWidth,320);
 assert.equal(target.productivity.get().snippets.length,0);
 assert.throws(()=>target.profile.restore(preview.token,local),/過期/);
 const previous=readJSON(target.profile.historyPath(applied.backup.name));
 const restored=target.profile.restore(target.profile.preview(previous).token,applied.ui);
 assert.equal(restored.ui.naming.activeRules.prefix,'本機_');
 assert.equal(restored.ui.settings.notesPanelWidth,355);
 assert.equal(target.desktop.settings.fontSize,'17');
 assert.deepEqual(target.productivity.get().snippets,before);
 assert.deepEqual(readJSON(path.join(target.root,'restored-ui.json')),restored.ui);
 assert.equal(target.profile.history().length,2);
 assert.deepEqual(fs.readFileSync(fileName),bytes);
});

test('V05 stale profile approvals and unsupported formats cannot modify the target',t=>{
 const h=setup(t),bundle=h.profile.snapshot({});
 const expired=h.profile.preview(bundle);
 h.advance();
 assert.throws(()=>h.profile.restore(expired.token,{}),/過期/);
 const pending=h.profile.preview(bundle);
 assert.throws(()=>h.profile.preview({...bundle,schemaVersion:2}),/不支援|不是支援/);
 assert.throws(()=>h.profile.restore(pending.token,{}),/過期/);
 assert.equal(h.profile.history().length,0);
 assert.equal(fs.existsSync(path.join(h.root,'restored-ui.json')),false);
});

test('browsing history exposes only a summary and never mutates the restore preview',async t=>{
 const h=setup(t);
 recordFixture(h,file(h.root,'customer.txt','private'));
 const backup=h.profile.backup({},'手動備份',{includeHistory:false});
 const pending=h.profile.preview(h.profile.snapshot({})),original=h.profile.pending;
 const info=await h.profile.inspect(backup.name);
 assert.deepEqual(Object.keys(info).sort(),['counts','coverage','createdAt','label']);
 assert.equal(info.counts.records,1);
 assert.equal(info.coverage.historyIncluded,false);
 assert.equal(info.label,'手動備份');
 assert.doesNotMatch(JSON.stringify(info),/customer.txt|客戶 A|備註|token|signature/);
 assert.equal(h.profile.pending,original);
 assert.equal(h.profile.pending.token,pending.token);
 assert.equal(h.profile.history().length,1);
});
test('summary accepts only local history and rejects damaged or oversized files without consuming a preview',async t=>{
 const h=setup(t),backup=h.profile.backup({}),filename=h.profile.historyPath(backup.name);
 const preview=h.profile.preview(h.profile.snapshot({}));
 for(const input of [filename,'../'+backup.name,'missing.bfsbackup',{},null])await assert.rejects(h.profile.inspect(input),/備份不存在/);
 fs.writeFileSync(filename,'{}');
 await assert.rejects(h.profile.inspect(backup.name));
 fs.truncateSync(filename,48*1024*1024+1);
 await assert.rejects(h.profile.inspect(backup.name));
 assert.equal(h.profile.pending.token,preview.token);
});
