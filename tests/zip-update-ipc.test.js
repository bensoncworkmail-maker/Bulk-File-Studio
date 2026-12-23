'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),JSZip=require('jszip'),{register}=require('../src/zip-update-ipc');

test('batch ZIP preview maps destinations and extraction preserves old folders and empty archive directories',async t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'bfs-zip-batch-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const source=path.join(root,'source'),target=path.join(root,'target');
 fs.mkdirSync(source);fs.mkdirSync(path.join(target,'learning'),{recursive:true});
 fs.writeFileSync(path.join(target,'learning','keep.txt'),'existing');
 const paths=['learning.zip','learning - copy.zip','broken.zip'].map(name=>path.join(source,name));
 for(const [index,filename] of paths.slice(0,2).entries()){
  const archive=new JSZip();archive.file('course/note.txt','zip '+index);archive.folder('course/empty');
  fs.writeFileSync(filename,await archive.generateAsync({type:'nodebuffer'}));
 }
 fs.writeFileSync(paths[2],'broken');
 let invoke,picked={filePaths:[target]},response=0,confirmation,selection,opened;
 const trashed=[];
 register({handle:(_,handler)=>invoke=(action,value)=>handler({},action,value),root:path.join(root,'profile'),parent:()=>null,
  fileOperation:task=>task(),openPath:async filename=>{opened=filename;return '';},trash:async filename=>trashed.push(filename),
  dialog:{showOpenDialog:async(_,items)=>{selection=items;return picked;},showMessageBox:async(_,options)=>{confirmation=options;return {response};}}});
 await invoke('batch-choose-target');
 await invoke('batch-save-target');
 assert.equal((await invoke('batch-state')).target,target);
 assert.equal((await invoke('state')).selected.target,'');
 picked={filePaths:paths};
 assert.equal((await invoke('batch-choose-files')).rows.length,3);
 assert.ok(selection.properties.includes('multiSelections'));
 const preview=await invoke('batch-preview',{paths,mode:'folder'});
 assert.deepEqual(preview.rows[0].outputs.map(item=>item.path),[path.join(target,'learning (2)')]);
 assert.deepEqual(fs.readdirSync(target),['learning']);
 await assert.rejects(invoke('batch-run',{token:'stale',passwords:{}}),/重新預覽/);
 const result=await invoke('batch-run',{token:preview.token,passwords:{}});
 await invoke('batch-open-target','result');
 assert.equal(opened,target);
 assert.deepEqual(await invoke('batch-recycle',result.token),{canceled:true});
 assert.deepEqual(trashed,[]);
 assert.ok(!confirmation.detail.includes('broken.zip'));
 response=1;
 fs.appendFileSync(paths[1],'replaced after extraction');
 const recycled=await invoke('batch-recycle',result.token);
 assert.equal(recycled.rows[0].recycled,true);
 assert.match(recycled.rows[1].recycleError,/已變更/);
 assert.deepEqual(trashed,[paths[0]]);
 assert.deepEqual(result.rows.map(row=>row.status),['completed','completed','failed']);
 assert.equal(fs.readFileSync(path.join(target,'learning','keep.txt'),'utf8'),'existing');
 for(const [index,name] of ['learning (2)','learning - copy'].entries()){
  assert.equal(fs.readFileSync(path.join(target,name,'course','note.txt'),'utf8'),'zip '+index);
  assert.deepEqual(fs.readdirSync(path.join(target,name,'course','empty')),[]);
 }
 assert.equal(fs.existsSync(path.join(target,'broken')),false);
});

test('ZIP row menus open issued source and target items and locate comparison files before and after extraction',async t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'bfs-zip-menu-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const source=path.join(root,'source'),target=path.join(root,'target'),archive=path.join(source,'patch.zip');
 fs.mkdirSync(source);fs.mkdirSync(target);
 const zip=new JSZip();zip.file('top/deep/readme.txt','hello');zip.file('run.cmd','command');
 fs.writeFileSync(archive,await zip.generateAsync({type:'nodebuffer'}));
 let invoke,choice='open',pick=source,items;
 const opened=[],located=[];
 register({handle:(_,handler)=>invoke=(action,value)=>handler({},action,value),root:path.join(root,'profile'),parent:()=>null,
  fileOperation:task=>task(),dialog:{showOpenDialog:async()=>({filePaths:[pick]}),showMessageBox:async()=>({response:0})},
  openPath:async file=>{opened.push(file);return '';},locate:file=>located.push(file),pickMenu:async menu=>{items=menu;return choice;}});
 let state=await invoke('choose-source-folder');
 const sourceId=state.browsers.source.rows[0].id;
 await invoke('entry-menu',{panel:'source',kind:'zip',id:sourceId});
 assert.deepEqual(opened,[archive]);
 state=await invoke('source-open',sourceId);pick=target;state=await invoke('choose-target');
 await assert.rejects(invoke('entry-menu',{panel:'target',kind:'file',id:'../any'}),/清單已變更/);
 const id=state.files.find(file=>file.name.endsWith('readme.txt')).id;
 const compare={panel:'compare',id,target,sourceRoot:''};
 choice='locate';await invoke('entry-menu',compare);
 assert.equal(items[0].enabled,false);
 assert.equal(opened.at(-1),target);
 await assert.rejects(invoke('entry-menu',{...compare,folder:'../outside'}),/無效/);
 const plan=await invoke('preview','');await invoke('apply',{token:plan.token,ids:plan.rows.map(row=>row.id)});
 await invoke('entry-menu',compare);
 assert.equal(located.at(-1),path.join(target,'top','deep','readme.txt'));
 choice='open';await invoke('entry-menu',{...compare,folder:'top'});
 assert.equal(opened.at(-1),path.join(target,'top'));
 state=await invoke('refresh-browser','target');
 const script=state.browsers.target.rows.find(row=>row.name==='run.cmd');
 await assert.rejects(invoke('entry-menu',{panel:'target',id:script.id,kind:'file'}),/不可直接開啟/);
 assert.equal(items[0].enabled,false);
 choice='locate';await invoke('entry-menu',{panel:'target',id:script.id,kind:'file'});
 assert.equal(located.at(-1),path.join(target,'run.cmd'));
});
test('ZIP IPC remembers picker folders, requires native confirmation and rejects forged selections',async t=>{const root=fs.mkdtempSync(path.join(os.tmpdir(),'bfs-zip-ipc-'));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));const source=path.join(root,'downloads'),target=path.join(root,'target');fs.mkdirSync(source);fs.mkdirSync(target);const z=new JSZip();z.file('file.txt','new');const archive=path.join(source,'patch.zip');fs.writeFileSync(archive,await z.generateAsync({type:'nodebuffer'}));let invoke,reply={canceled:false,filePaths:[source]},confirm=1,lock=false;const dialogs=[],service=register({handle:(channel,handler)=>{assert.equal(channel,'zip-update');invoke=(action,value)=>handler({},action,value);},root:path.join(root,'profile'),parent:()=>null,progress(){},dialog:{showOpenDialog:async(_,options)=>{dialogs.push(options);return reply;},showMessageBox:async()=>({response:confirm})},fileOperation:async task=>{assert.equal(lock,false);lock=true;try{return await task();}finally{lock=false;}},openPath:async()=>''});await invoke('choose-source-folder');reply={canceled:false,filePaths:[archive]};await invoke('choose-zip',0);assert.equal(dialogs.at(-1).defaultPath,source);reply={canceled:false,filePaths:[target]};await invoke('choose-target');const p=await invoke('preview','');await assert.rejects(invoke('apply',{token:p.token,ids:['forged']}),/無效/);let r=await invoke('apply',{token:p.token,ids:[p.rows[0].id]});assert.equal(r.canceled,true);assert.equal(fs.readdirSync(target).length,0);assert.ok(service.plan);confirm=0;r=await invoke('apply',{token:p.token,ids:[p.rows[0].id]});assert.equal(r.applied,1);assert.equal((await invoke('details',r.id)).applied,1);assert.equal((await invoke('state')).sourceFolders[0],source);await assert.rejects(invoke('select-target',99),/變更/);const undo=await invoke('undo',r.id);assert.equal(undo.restored,1);assert.equal(fs.existsSync(path.join(target,'file.txt')),false);});
test('inline ZIP and target browsing uses issued tokens, keeps source browsing separate and invalidates plans when target changes',async t=>{const root=fs.mkdtempSync(path.join(os.tmpdir(),'bfs-zip-browse-ipc-'));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));const source=path.join(root,'source'),target=path.join(root,'target');fs.mkdirSync(source);fs.mkdirSync(target);fs.mkdirSync(path.join(source,'child'));fs.mkdirSync(path.join(target,'els1104'));fs.writeFileSync(path.join(target,'existing.dart'),'old');const zip=new JSZip();zip.file('form.dart','new');fs.writeFileSync(path.join(source,'changes.zip'),await zip.generateAsync({type:'nodebuffer'}));let invoke,folder=source;const service=register({handle:(_,fn)=>invoke=(action,value)=>fn({},action,value),root:path.join(root,'profile'),parent:()=>null,dialog:{showOpenDialog:async()=>({canceled:false,filePaths:[folder]})},fileOperation:task=>task(),openPath:async()=>''});let state=await invoke('choose-source-folder');const archive=state.browsers.source.rows.find(r=>r.kind==='zip');state=await invoke('source-open',archive.id);assert.ok(state.selected.zipPath.endsWith('changes.zip'));assert.equal(state.files.length,1);await assert.rejects(invoke('source-open','../changes.zip'),/清單已變更/);folder=target;state=await invoke('choose-target');assert.ok(state.browsers.target.rows.some(r=>r.name==='existing.dart'));const dir=state.browsers.target.rows.find(r=>r.kind==='folder');state=await invoke('target-enter',dir.id);assert.equal(state.selected.target,path.join(target,'els1104'));assert.ok(state.browsers.target.canUp);const p=await invoke('preview','');assert.equal(p.rows[0].destination,path.join(target,'els1104','form.dart'));state=await invoke('source-enter',state.browsers.source.rows.find(r=>r.kind==='folder').id);assert.equal(state.selected.zipPath,path.join(source,'changes.zip'));assert.equal(service.plan.token,p.token);await invoke('source-up');state=await invoke('target-up');assert.equal(state.selected.target,target);assert.equal(service.plan,null);await assert.rejects(invoke('target-enter',dir.id),/清單已變更/);});
test('saved targets survive restart and removal forgets both lists without deleting folders or changing the active preview',async t=>{const root=fs.mkdtempSync(path.join(os.tmpdir(),'bfs-zip-saved-'));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));const target=path.join(root,'target');fs.mkdirSync(target);let invoke,pick=target;const options={handle:(_,fn)=>invoke=(action,value)=>fn({},action,value),root:path.join(root,'profile'),parent:()=>null,dialog:{showOpenDialog:async()=>({canceled:false,filePaths:[pick]})},fileOperation:task=>task(),openPath:async()=>''};let service=register(options);await invoke('choose-target');let state=await invoke('save-target');assert.deepEqual(state.savedTargets,[target]);for(let i=0;i<12;i++){pick=path.join(root,'other'+i);fs.mkdirSync(pick);await invoke('choose-target');}state=await invoke('state');assert.equal(state.targetFolders.includes(target),false);assert.equal(state.savedTargets.includes(target),true);service=register(options);state=await invoke('select-saved-target',0);assert.equal(state.selected.target,target);service.plan={token:'unchanged'};state=await invoke('forget-target',{kind:'saved',index:0});assert.equal(state.savedTargets.length,0);assert.equal(state.targetFolders.includes(target),false);assert.equal(state.selected.target,target);assert.equal(service.plan.token,'unchanged');assert.equal(fs.statSync(target).isDirectory(),true);await assert.rejects(invoke('forget-target',{kind:'saved',index:0}),/變更/);register(options);state=await invoke('state');assert.equal(state.savedTargets.length,0);});

test('opening ZIP page reloads locations and newest ZIP comparison needs no picker or manual refresh',async t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'bfs-zip-latest-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const downloads=path.join(root,'Downloads'),target=path.join(root,'project');
 fs.mkdirSync(downloads);fs.mkdirSync(target);
 let invoke,picker=0;
 const options={handle:(_,fn)=>invoke=(action,value)=>fn({},action,value),root:path.join(root,'profile'),downloads,
  parent:()=>null,dialog:{showOpenDialog:async()=>{picker++;return {canceled:false,filePaths:[target]};}},fileOperation:task=>task(),openPath:async()=>''};
 register(options);
 await invoke('choose-target');
 register(options);
 let state=await invoke('refresh-locations');
 assert.equal(state.browsers.source.folder,downloads);
 assert.equal(state.selected.target,target);
 assert.equal(state.browsers.source.rows.length,0);
 for(const [name,time] of [['a-new.zip',2000],['z-old.zip',1000]]){
  const zip=new JSZip();zip.file('change.txt',name);
  const file=path.join(downloads,name);fs.writeFileSync(file,await zip.generateAsync({type:'nodebuffer'}));
  fs.utimesSync(file,time,time);
 }
 state=await invoke('choose-latest');
 assert.equal(state.selected.zipPath,path.join(downloads,'a-new.zip'));
 const plan=await invoke('preview','');
 assert.equal(plan.rows[0].destination,path.join(target,'change.txt'));
 assert.deepEqual(fs.readdirSync(target),[]);
 assert.equal(picker,1);
});

test('ZIP folder mismatch warns before writing and choosing the correct source root removes the warning',async t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'bfs-zip-structure-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const target=path.join(root,'project'),archive=path.join(root,'patch.zip'),zip=new JSZip();
 for(const folder of ['forms','models','views','target-only'])fs.mkdirSync(path.join(target,folder),{recursive:true});
 fs.mkdirSync(path.join(target,'project','forms'),{recursive:true});
 zip.file('project/forms/main.txt','new');
 zip.file('project/forms/other.txt','new');
 zip.file('project/models/data.txt','new');
 zip.file('project/views/page.txt','new');
 fs.writeFileSync(archive,await zip.generateAsync({type:'nodebuffer'}));
 let invoke,confirmation;
 register({handle:(_,fn)=>invoke=(action,value)=>fn({},action,value),root:path.join(root,'profile'),parent:()=>null,
  dialog:{showOpenDialog:async()=>({canceled:false,filePaths:[target]}),showMessageBox:async(_,options)=>{confirmation=options;return {response:1};}},
  fileOperation:task=>task(),openPath:async()=>''});
 await invoke('drop-zip',archive);
 await invoke('choose-target');
 let plan=await invoke('preview','');
 assert.match(plan.structureWarning,/3 個資料夾直接存放檔案，其中 2 個/);
 const apply=()=>invoke('apply',{token:plan.token,ids:plan.rows.map(row=>row.id)});
 assert.deepEqual(await apply(),{canceled:true});
 assert.equal(confirmation.type,'warning');
 assert.equal(confirmation.buttons[0],'仍要套用');
 assert.equal(confirmation.buttons[confirmation.defaultId],'取消');
 assert.ok(confirmation.detail.includes(plan.structureWarning));
 assert.ok(confirmation.detail.includes(target));
 assert.deepEqual(fs.readdirSync(path.join(target,'project','forms')),[]);
 plan=await invoke('preview','project');
 assert.equal(plan.structureWarning,'');
 assert.equal(plan.checkTarget,true);
 assert.equal(plan.rows[0].destination,path.join(target,'forms','main.txt'));
 assert.deepEqual(await apply(),{canceled:true});
 assert.equal(confirmation.type,'question');
 assert.match(confirmation.detail,/ZIP 來源層級：project\//);
});

test('encrypted ZIPs preview, unlock for comparison, and batch extract in direct mode with per-archive passwords',async t=>{
 const {ZipWriter,Uint8ArrayWriter,TextReader}=require('@zip.js/zip.js');
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'bfs-zip-encrypted-')),target=path.join(root,'target');
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 fs.mkdirSync(target);
 fs.writeFileSync(path.join(target,'summary.txt'),'existing');
 const paths=[];
 for(const zipCrypto of [false,true]){
  const label=zipCrypto?'legacy':'aes',archive=path.join(root,label+'.zip');
  const zip=new ZipWriter(new Uint8ArrayWriter(),{password:'密碼 '+label,zipCrypto,useWebWorkers:false});
  await zip.add('summary.txt',new TextReader(label));
  await zip.add('course/deep/note.txt',new TextReader('nested'));
  fs.writeFileSync(archive,await zip.close());
  paths.push(archive);
 }
 let invoke;
 register({handle:(_,handler)=>invoke=(action,value)=>handler({},action,value),root:path.join(root,'profile'),parent:()=>null,
  fileOperation:task=>task(),dialog:{showOpenDialog:async()=>({filePaths:[target]})}});
 await invoke('batch-choose-target');
 assert.equal((await invoke('drop-zip',paths[0])).passwordRequired,true);
 assert.match((await invoke('unlock-zip','wrong')).message,/密碼錯誤/);
 assert.equal((await invoke('unlock-zip','密碼 aes')).files.length,2);
 let preview=await invoke('batch-preview',{paths,mode:'direct'});
 assert.equal(preview.rows[0].encrypted,true);
 assert.deepEqual(preview.rows.map(row=>row.outputs.map(out=>path.basename(out.path))),[['summary (2).txt','course'],['summary (3).txt','course (2)']]);
 const [aes,legacy]=preview.rows;
 let result=await invoke('batch-run',{token:preview.token,passwords:{[aes.id]:'密碼 aes',[legacy.id]:'wrong'}});
 assert.deepEqual(result.rows.map(row=>row.status),['completed','failed']);
 assert.match(result.rows[1].error,/密碼錯誤/);
 assert.equal(fs.existsSync(legacy.outputs[0].path),false);
 preview=await invoke('batch-preview',{paths:[paths[1]],mode:'direct'});
 result=await invoke('batch-run',{token:preview.token,passwords:{[preview.rows[0].id]:'密碼 legacy'}});
 assert.equal(result.rows[0].status,'completed');
 assert.equal(fs.readFileSync(path.join(target,'summary.txt'),'utf8'),'existing');
 assert.equal(fs.readFileSync(path.join(target,'summary (3).txt'),'utf8'),'legacy');
 assert.equal(fs.readFileSync(path.join(target,'course (2)','deep','note.txt'),'utf8'),'nested');
});

test('flat extraction predicts and writes unique file names without creating archive directories',async t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'bfs-zip-flat-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const target=path.join(root,'target'),archive=path.join(root,'learning.zip');
 fs.mkdirSync(target);
 fs.writeFileSync(path.join(target,'Readme.txt'),'original');
 const zip=new JSZip();
 zip.file('alpha/deep/Readme.txt','one');
 zip.file('beta/readme.txt','two');
 zip.file('top.txt','three');
 zip.folder('empty');
 fs.writeFileSync(archive,await zip.generateAsync({type:'nodebuffer'}));
 let invoke;
 register({handle:(_,handler)=>invoke=(action,value)=>handler({},action,value),root:path.join(root,'profile'),parent:()=>null,
  fileOperation:task=>task(),dialog:{showOpenDialog:async()=>({filePaths:[target]})}});
 await invoke('batch-choose-target');
 const plan=await invoke('batch-preview',{paths:[archive],mode:'flat'});
 assert.deepEqual(plan.rows[0].outputs.map(out=>path.basename(out.path)),['Readme (2).txt','readme (3).txt','top.txt']);
 assert.equal(plan.rows[0].outputs.every(out=>!out.directory),true);
 const result=await invoke('batch-run',{token:plan.token,passwords:{}});
 assert.equal(result.rows[0].status,'completed');
 assert.equal(result.rows[0].count,3);
 for(const [name,expected] of [['Readme.txt','original'],['Readme (2).txt','one'],['readme (3).txt','two'],['top.txt','three']]){
  assert.equal(fs.readFileSync(path.join(target,name),'utf8'),expected);
 }
 assert.equal(fs.readdirSync(target).length,4);
});

test('remembered batch sources and named targets survive restart without restoring a preview or passwords',async t=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'bfs-zip-saved-'));
 t.after(()=>fs.rmSync(temp,{recursive:true,force:true}));
 const root=path.join(temp,'profile'),source=path.join(temp,'archives'),out=path.join(temp,'extract'),build=path.join(temp,'build');
 for(const folder of [source,out,build])fs.mkdirSync(folder,{recursive:true});
 const archive=path.join(source,'patch.zip');fs.writeFileSync(archive,await new JSZip().file('file.txt','content').generateAsync({type:'nodebuffer'}));
 let replies=[],options=[];
 function start(){let invoke;register({handle:(_,handler)=>invoke=(action,value)=>handler({},action,value),root,downloads:temp,parent:()=>null,dialog:{showOpenDialog:async(_,value)=>{options.push(value);return replies.shift()||{canceled:true};}},fileOperation:task=>task()});return invoke;}
 let call=start();
 replies.push({filePaths:[archive]});await call('batch-choose-files');
 await call('batch-remember-sources',{paths:[archive]});
 await call('batch-save-source-set',{name:'前端',paths:[archive]});
 replies.push({filePaths:[out]});await call('batch-choose-target');await call('batch-save-target','解壓輸出');
 replies.push({filePaths:[build]});await call('create-choose-target');await call('create-save-target',{folder:build,name:'打包輸出'});
 call=start();
 const state=await call('batch-state');
 assert.equal(state.target,out);
 assert.equal(state.sourceFolder,source);
 assert.equal(state.recentCount,1);
 assert.deepEqual(state.sourceSets,[{name:'前端',count:1}]);
 assert.equal(state.createTarget,build);
 assert.deepEqual(state.targetDetails,[{path:out,name:'解壓輸出'},{path:build,name:'打包輸出'}]);
 await call('batch-choose-files');assert.equal(options.at(-1).defaultPath,source);
 assert.equal((await call('batch-load-source-set',null)).rows[0].path,archive);
 assert.equal((await call('batch-load-source-set','前端')).rows[0].path,archive);
 assert.equal((await call('create-select-target',state.savedTargets.indexOf(out))).folder,out);
 assert.equal((await call('batch-state')).target,out);
 assert.equal((await call('state')).selected.target,'');
 await assert.rejects(call('batch-save-source-set',{name:'x',paths:[path.join(root,'unsafe.zip')]}),/ZIP/);
 fs.unlinkSync(archive);
 const missing=await call('batch-load-source-set','前端');
 assert.equal(missing.rows.length,0);assert.match(missing.errors[0],/找不到 ZIP/);
 await call('batch-remove-source-set','前端');
 assert.deepEqual((await call('batch-state')).sourceSets,[]);
 const stored=fs.readFileSync(path.join(root,'zip-updates','history.json'),'utf8');assert.doesNotMatch(stored,/password|token/i);
});


test('batch folder chooser remembers locations, browses fresh ZIPs safely, and preserves independent queues and compare location',async t=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'bfs-batch-folders-'));t.after(()=>fs.rmSync(temp,{recursive:true,force:true}));
 const root=path.join(temp,'profile'),source=path.join(temp,'archives'),child=path.join(source,'nested'),other=path.join(temp,'other');
 for(const folder of [child,other])fs.mkdirSync(folder,{recursive:true});
 const archive=path.join(source,'a.zip'),newZip=path.join(source,'b.zip');fs.writeFileSync(archive,'zip');fs.writeFileSync(path.join(source,'note.txt'),'ignore');fs.writeFileSync(path.join(child,'child.zip'),'zip');
 let picked={filePaths:[source]},options;
 function start(){let invoke;register({handle:(_,handler)=>invoke=(action,value)=>handler({},action,value),root,downloads:temp,parent:()=>null,dialog:{showOpenDialog:async(_,input)=>{options=input;return picked;}},fileOperation:task=>task()});return invoke;}
 let call=start();let state=await call('batch-choose-folder');assert.deepEqual(options.properties,['openDirectory']);assert.deepEqual(state.sourceFolders,[source]);assert.deepEqual(state.sourceBrowser.rows.map(r=>r.name),['nested','a.zip']);
 let id=state.sourceBrowser.rows[1].id;assert.equal((await call('batch-source-add',[id])).rows[0].path,archive);
 await call('batch-remember-sources',{paths:[archive]});fs.writeFileSync(newZip,'zip');state=await call('batch-source-refresh');assert.deepEqual(state.sourceBrowser.rows.map(r=>r.name),['nested','a.zip','b.zip']);await assert.rejects(call('batch-source-add',[id]),/清單已變更/);
 state=await call('batch-source-enter',state.sourceBrowser.rows[0].id);assert.equal(state.sourceBrowser.folder,child);assert.equal(state.sourceBrowser.canUp,true);
 await call('batch-save-folder');state=await call('batch-source-up');assert.equal(state.sourceBrowser.folder,source);assert.deepEqual(state.sourceFolders,[child,source]);
 picked={filePaths:[other]};await call('batch-choose-folder');call=start();state=await call('batch-state');assert.equal(state.sourceBrowser.folder,other);assert.deepEqual(state.sourceFolders,[other,child,source]);
 assert.equal((await call('batch-load-source-set',null)).rows[0].path,archive);assert.equal((await call('state')).browsers.source.folder,'');
 state=await call('batch-browse-folder',2);assert.equal(state.sourceBrowser.folder,source);state=await call('batch-forget-folder',2);assert.deepEqual(state.sourceFolders,[other,child]);assert.equal(fs.existsSync(archive),true);
 picked={filePaths:[root]};await assert.rejects(call('batch-choose-folder'),/應用程式資料/);picked={canceled:true};assert.deepEqual(await call('batch-choose-folder'),{canceled:true});
});
