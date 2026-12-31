'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const vm=require('node:vm');
const JSZip=require('jszip');
const {compare}=require('../src/text-compare-engine');
const textCompare=require('../src/text-compare-ipc');
const {register:registerZip}=require('../src/zip-update-ipc');
const {documentFromHTML}=require('./helpers/dom');
const view=require('../src/text-compare-view');
const merge=require('../src/text-compare-merge');

test('editing compared text preserves both original sources and retains the draft when rescanning fails',async()=>{
 const document=documentFromHTML(fs.readFileSync(path.join(__dirname,'../src/index.html'),'utf8'));
 const $=name=>document.getElementById('text-compare-'+name),inputs=[];
 mount(document,{textCompareAPI:{compare:async sources=>{
  const values=sources.map(source=>source.text);
  inputs.push(values);
  if(values.includes('failed'))throw Error('比較失敗');
  return compare(...values);
 }}});
 for(const side of ['left','right'])await $('paste-mode-'+side).dispatch('click');
 $('text-left').value='left\r\n';$('text-right').value='right\r\n';
 await $('run').dispatch('click');
 await $('row-0').children[2].dispatch('dblclick');
 assert.equal(document.activeElement,$('edit-right'));
 assert.equal($('stage').hidden,true);
 assert.equal($('edit-left').value,'left\r\n');
 $('edit-right').value='failed';
 await $('editor-form').dispatch('submit');
 assert.equal($('editor').hidden,false);
 assert.equal($('edit-right').value,'failed');
 assert.match($('edit-error').textContent,/比較失敗/);
 assert.match($('row-0').textContent,/right/);
 $('edit-right').value='left\n';
 await $('editor-form').dispatch('submit');
 assert.deepEqual(Array.from(inputs.at(-1)),['left\r\n','left\r\n']);
 assert.equal($('editor').hidden,true);
 assert.equal($('restore').hidden,false);
 assert.match($('status').textContent,/相同/);
 await $('run').dispatch('click');
 assert.deepEqual(Array.from(inputs.at(-1)),['left\r\n','left\r\n']);
 await $('restore').dispatch('click');
 assert.deepEqual(Array.from(inputs.at(-1)),['left\r\n','right\r\n']);
 assert.equal($('restore').hidden,true);
});

test('literal search tracks both sides and can reveal matching lines hidden by difference filters',async()=>{
 const document=documentFromHTML(fs.readFileSync(path.join(__dirname,'../src/index.html'),'utf8'));
 const $=name=>document.getElementById('text-compare-'+name);
 mount(document,{textCompareAPI:{compare:async()=>compare('keep [A]+\nold left\nend\n','keep [A]+\nnew right\nend\n')}});
 for(const side of ['left','right'])await $('paste-mode-'+side).dispatch('click');
 await $('run').dispatch('click');
 $('display').value='changes';await $('display').dispatch('change');
 $('find-left').value='[a]+';await $('find-left').dispatch('input');await $('find-next-left').dispatch('click');
 assert.equal($('display').value,'all');
 assert.equal($('row-0').querySelector('mark').textContent,'[A]+');
 $('find-right').value='NEW RIGHT';await $('find-right').dispatch('input');await $('find-next-right').dispatch('click');
 assert.equal($('find-count-right').textContent,'1／1 行');
 assert.equal($('find-count-left').textContent,'1／1 行');
 assert.equal($('row-1').querySelector('mark.text-compare-find-mark').textContent,'new right');
});

test('comparison keeps each chooser location after clearing sources and reopening, until memory is disabled',async()=>{
 const storage=new Map(),choices=[],key='bfs-text-compare-sources-v1';
 function start(){
  const document=documentFromHTML(fs.readFileSync(path.join(__dirname,'../src/index.html'),'utf8'));
  const window={localStorage:{getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value)},textCompareAPI:{
   usePath:async(slot,location,side)=>side==='left'?{id:slot,name:'a.txt',location}:{id:side,directory:location,names:['b.txt']},
   pick:async(slot,location)=>{choices.push(location);return null;},
   folder:async(side,keepId,location)=>{choices.push(location);return null;},
   restoreSources:async()=>{throw Error('Cleared sources must not be reselected');}
  }};
  mount(document,window);
  return {window,$:name=>document.getElementById('text-compare-'+name)};
 }
 let {window,$}=start();
 for(const [side,location] of [['left','/left/a.txt'],['right','/right']]){
  $('location-'+side).value=location;
  await $('location-form-'+side).dispatch('submit');
 }
 assert.equal($('folder-panel-right').hidden,false);
 await $('paste-mode-left').dispatch('click');
 await $('clear').dispatch('click');
 assert.deepEqual(JSON.parse(storage.get(key)).items,[
  {file:null,folder:null,location:'/left/a.txt'},{file:null,folder:null,location:'/right'}
 ]);
 ({window,$}=start());
 await window.textCompareUI.activate();
 assert.equal($('location-left').value,'');
 assert.match($('remembered-left').textContent,/\/left\/a\.txt/);
 await $('pick-left').dispatch('click');
 await $('pick-folder-right').dispatch('click');
 assert.deepEqual(choices,['/left/a.txt','/right']);
 $('remember').checked=false;
 await $('remember').dispatch('change');
 assert.equal($('remembered-left').hidden,true);
 assert.deepEqual(JSON.parse(storage.get(key)),{enabled:false,items:[null,null]});
});

function mount(document,window){
 window.textCompareView=view;
 window.textCompareMerge=merge;
 for(const file of ['text-compare-scroll','text-compare-ui']){
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src',file+'.js'),'utf8'),{document,window});
 }
}

test('ZIP review describes changes from current to incoming, resolves each block and stages only after preview',async()=>{
 const document=documentFromHTML(fs.readFileSync(path.join(__dirname,'../src/index.html'),'utf8'));
 const $=name=>document.getElementById('text-compare-'+name),requests=[];
 const prefix='unchanged\n'.repeat(200);
 const incoming=prefix+'shared\nnew\nmiddle\nadd\nend\n',current=prefix+'shared\nold\nmiddle\nend\n';
 let returned=false,fail=true;
 const window={favoritesUI:{show:()=>true},textCompareAPI:{compare:async()=>compare(incoming,current)}};
 mount(document,window);
 const pair=[{id:'zip',name:'script.sql'},{id:'target',name:'script.sql',location:'/target/script.sql'}];
 assert.equal(window.textCompareUI.openZip(pair,()=>{returned=true;return true;},{
  path:'/target/script.sql',stage:async request=>{requests.push(request);if(fail)throw Error('預覽已失效');}
 }),true);
 await new Promise(setImmediate);
 assert.match($('review-summary').textContent,/新增 1 行 · 刪除 0 行 · 修改 1 行/);
 assert.match($('left-column').textContent,/ZIP 新版/);
 assert.match($('right-column').textContent,/目標現有/);
 assert.equal($('review-preview').disabled,true);
 assert.equal($('ignore-eol').disabled,true);
 assert.equal($('swap').hidden,true);
 assert.ok($('results').scrollTop>0,'review should open at the first actual difference');
 assert.equal($('row-201').getAttribute('aria-current'),'true');
 await $('review-current').dispatch('click');
 assert.match($('review-active').textContent,/區塊 2／2/);
 await $('review-incoming').dispatch('click');
 assert.equal($('review-preview').disabled,false);
 assert.equal(requests.length,0);
 await $('review-preview').dispatch('click');
 assert.equal($('review-text').value,prefix+'shared\nold\nmiddle\nadd\nend\n');
 $('review-text').value+='manual\n';
 await $('review-save').dispatch('click');
 assert.match($('review-error').textContent,/失效/);
 assert.equal($('review-dialog').open,true);
 assert.equal(returned,false);
 fail=false;
 await $('review-save').dispatch('click');
 assert.deepEqual(Array.from(requests.at(-1).choices),['current','incoming']);
 assert.equal(requests.at(-1).customText,prefix+'shared\nold\nmiddle\nadd\nend\nmanual\n');
 assert.equal(returned,true);
 assert.equal($('review').hidden,true);
 assert.equal($('swap').hidden,false);
});

test('file review discloses full paths and checks draft changes without altering staged text',async()=>{
 const document=documentFromHTML(fs.readFileSync(path.join(__dirname,'../src/index.html'),'utf8'));
 const $=name=>document.getElementById('text-compare-'+name);
 let staged;
 const window={favoritesUI:{show:()=>true},textCompareAPI:{compare:async()=>compare('same\nleft','same\nright')}};
 mount(document,window);
 const pair=['left','right'].map((id)=>({id,name:'draft.txt',location:'/'+id+'/draft.txt'}));
 window.textCompareUI.openZip(pair,()=>true,{kind:'file',stage:async request=>{staged=request;}});
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal($('review-locations').hidden,false);
 assert.match($('review-names').title,/left\/draft\.txt/);
 assert.match($('review-path').textContent,/right\/draft\.txt/);
 await $('review-both').dispatch('click');
 await $('review-preview').dispatch('click');
 const field=$('review-text'),before=field.value;
 field.value=before+'\n香港';
 await field.dispatch('input');
 assert.match($('review-edited').textContent,/尚未暫存/);
 await $('review-check').dispatch('click');
 assert.match($('review-edited').textContent,/第 3 行/);
 assert.equal(staged,undefined);
 field.value=before;
 await $('review-check').dispatch('click');
 assert.match($('review-edited').textContent,/相同/);
 await $('review-save').dispatch('click');
 assert.equal(staged.customText,undefined);
});

test('ZIP merge counts line ending changes and preserves full current, incoming and two-sided text',()=>{
 const changes=compare('one\r\ninsert\nlast','one\nold\nlast');
 assert.deepEqual(merge.summary(changes).counts,{added:0,removed:0,modified:1,ending:1});
 const both=compare('new','old');
 assert.deepEqual(merge.compose(both,['both']),{text:'old\nnew',whole:null});
 assert.deepEqual(merge.compose(changes,['current']),{text:'one\nold\nlast',whole:'current'});
 assert.deepEqual(merge.compose(changes,['incoming']),{text:'one\r\ninsert\nlast',whole:'incoming'});
 const same=compare('same','same');
 assert.throws(()=>merge.compose(same,[]),/所有差異/);
 assert.deepEqual(merge.compose(same,[],'incoming'),{text:'same',whole:'incoming'});
 assert.deepEqual(merge.compose(both,['both'],null,true),{text:'new\nold',whole:null});
});

test('standalone comparison enters shared merge review, retains a manually edited draft and exports pasted sources',async()=>{
 const document=documentFromHTML(fs.readFileSync(path.join(__dirname,'../src/index.html'),'utf8'));
 const $=name=>document.getElementById('text-compare-'+name),requests=[];
 const window={textCompareAPI:{
  compare:async(sources,ignore)=>compare(sources[0].text,sources[1].text,ignore),
  startReview:async sources=>({token:'review',result:compare(sources[0].text,sources[1].text),destinations:[null,null]}),
  endReview:async token=>requests.push(['end',token]),
  reviewOutput:async(token,action,request)=>{requests.push([token,action,request]);return action==='copy'?{copied:true}:{path:'/merged.txt'};}
 }};
 mount(document,window);
 for(const side of ['left','right'])await $('paste-mode-'+side).dispatch('click');
 $('text-left').value='same\nleft\nmiddle\nend';$('text-right').value='same\nright\nmiddle\nextra\nend';
 await $('run').dispatch('click');
 assert.match($('status').textContent,/右側獨有 1 行/);
 await $('ignore-eol').dispatch('click');
 await $('review-start').dispatch('click');
 assert.match($('review-title').textContent,/逐段審查/);
 assert.equal($('review-incoming').textContent,'保留左側');
 assert.equal($('review-current').textContent,'保留右側');
 assert.equal($('review-preview').disabled,true);
 await $('review-both').dispatch('click');
 await $('review-current').dispatch('click');
 await $('review-preview').dispatch('click');
 assert.equal($('review-text').value,'same\nleft\nright\nmiddle\nextra\nend');
 assert.equal($('review-save').hidden,true);
 assert.equal($('review-save-left').disabled,true);
 assert.equal($('review-save-right').disabled,true);
 $('review-text').value+=' manual';
 await $('review-close').dispatch('click');
 await $('review-preview').dispatch('click');
 assert.match($('review-text').value,/end manual$/);
 await $('review-copy').dispatch('click');
 assert.equal(requests.at(-1)[1],'copy');
 assert.equal(requests.at(-1)[2].customText,'same\nleft\nright\nmiddle\nextra\nend manual');
 assert.match($('review-output-status').textContent,/已複製/);
 await $('review-save-as').dispatch('click');
 assert.equal(requests.at(-1)[1],'save-as');
 await $('review-close').dispatch('click');
 await $('review-exit').dispatch('click');
 assert.equal($('review').hidden,true);
 assert.equal($('ignore-eol').getAttribute('aria-pressed'),'true');
 assert.equal($('review-start').hidden,false);
});

test('line comparison preserves blanks, endings, alignment, and text encoding',()=>{
 const left=Buffer.from('相同\r\n\r\n最後');
 const right=Buffer.concat([Buffer.from([0xff,0xfe]),Buffer.from('相同\r\n\r\n加入\n最後\n','utf16le')]);
 assert.deepEqual(compare(left,right),{
  encodings:['utf-8','utf-16le'],
  differences:[2],
  rows:[
   [1,'相同\r\n',1,'相同\r\n',0],
   [2,'\r\n',2,'\r\n',0],
   [3,'最後',3,'加入\n',1],
   [0,'',4,'最後\n',1]
  ]
 });
 assert.deepEqual(compare(Buffer.alloc(0),Buffer.from('\n')).rows,[[0,'',1,'\n',1]]);
 assert.deepEqual(compare(Buffer.from([0xef,0xbb,0xbf,0x61]),Buffer.from('a')).differences,[]);
 assert.deepEqual(compare(Buffer.from([0xfe,0xff,0,0x61]),Buffer.from('a')).differences,[]);
 assert.throws(()=>compare(Buffer.from([0,1]),Buffer.alloc(0)),/左側.*二進位/);
 assert.throws(()=>compare(Buffer.alloc(0),Buffer.from([0xff])),/右側.*文字編碼/);
 assert.throws(()=>compare(Buffer.from('\n'.repeat(50001)),Buffer.alloc(0)),/50,000/);
 assert.throws(()=>compare(Buffer.from('a'.repeat(65537)),Buffer.alloc(0)),/65,536/);
});

function fixture(t) {
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'bfs-text-compare-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const handlers=new Map(),handle=(channel,fn)=>handlers.set(channel,fn);
 const invoke=(channel,...args)=>handlers.get(channel)(null,...args);
 let picked=null,clipboardText='',savePath=null,confirmation=async()=>({response:1});
 const dialogs=[];
 const dialog={showOpenDialog:async(_,options)=>{dialogs.push(options);return picked?{filePaths:[picked]}:{canceled:true};},
  showSaveDialog:async(_,options)=>{dialogs.push(options);return savePath?{filePath:savePath}:{canceled:true};},
  showMessageBox:async(_,options)=>{dialogs.push(options);return confirmation();}};
 const profile=path.join(root,'profile');
 const clipboard={readText:async()=>clipboardText,writeText:value=>{clipboardText=value;}};
 const service=textCompare.register({handle,dialog,clipboard,parent:()=>null,root:profile});
 return {root,profile,invoke,handle,dialog,dialogs,service,pick:value=>{picked=value;},copy:value=>{clipboardText=value;},
  clipboardApi:clipboard,clipboard:()=>clipboardText,saveAs:value=>{savePath=value;},confirm:callback=>{confirmation=callback;}};
}

test('standalone merge copies the reviewed snapshot, saves new UTF-8 files and preserves a source encoding with backup',async t=>{
 const h=fixture(t),left=path.join(h.root,'left.sql'),right=path.join(h.root,'right.sql'),merged=path.join(h.root,'merged.sql');
 const utf16be=text=>Buffer.concat([Buffer.from([254,255]),Buffer.from(text,'utf16le').swap16()]);
 const original=utf16be('common\r\nleft');
 fs.writeFileSync(left,original);fs.writeFileSync(right,'common\r\nright');
 await h.invoke('text-compare-drop',['local-1','local-2'],[left,right]);
 const start=await h.invoke('text-compare-review-start',['local-1','local-2']);
 assert.deepEqual(start.destinations,[left,right]);
 const inspect=sources=>h.invoke('text-compare-run',sources,false,undefined,true,null,true);
 await assert.rejects(inspect(['local-1','local-2']),/只接受兩份文字/);
 assert.deepEqual((await inspect([{text:'first'},{text:'second'}])).differences,[0]);
 const output=(action,request={choices:['both']})=>h.invoke('text-compare-review-output',start.token,action,request);
 await assert.rejects(output('copy',{choices:[null]}),/所有差異/);
 const write=h.clipboardApi.writeText;
 h.clipboardApi.writeText=async()=>{throw Error('clipboard busy');};
 await assert.rejects(output('copy'),/clipboard busy/);
 h.clipboardApi.writeText=write;
 assert.deepEqual(await output('copy'),{copied:true});
 assert.equal(h.clipboard(),'common\r\nleft\r\nright');
 h.saveAs(merged);
 assert.deepEqual(await output('save-as'),{path:merged});
 assert.equal(fs.readFileSync(merged,'utf8'),'common\r\nleft\r\nright');
 h.saveAs(right);
 await assert.rejects(output('save-as'),/名稱已存在/);
 assert.equal(fs.readFileSync(right,'utf8'),'common\r\nright');
 h.confirm(async()=>({response:0}));
 assert.deepEqual(await output('left'),{canceled:true});
 assert.deepEqual(fs.readFileSync(left),original);
 h.confirm(async()=>({response:1}));
 const saved=await output('left',{choices:['both'],customText:'修訂\nresult'});
 assert.deepEqual(fs.readFileSync(left),utf16be('修訂\r\nresult'));
 assert.deepEqual(fs.readFileSync(saved.backup),original);
 assert.ok(saved.backup.startsWith(path.join(h.profile,'text-compare-backups')));
 await assert.rejects(output('copy'),/失效/);
});

test('standalone merge refuses edited targets, protected locations and stale review sessions; pasted or edited sides remain exportable',async t=>{
 const h=fixture(t),left=path.join(h.root,'a.txt'),right=path.join(h.root,'b.txt');
 fs.writeFileSync(left,'left\n');fs.writeFileSync(right,'right\r\n');
 await h.invoke('text-compare-drop',['local-1','local-2'],[left,right]);
 await h.invoke('text-compare-run',['local-1','local-2']);
 fs.writeFileSync(left,'external edit\n');
 await assert.rejects(h.invoke('text-compare-review-start',[{text:'edited\n',targetId:'local-1'},'local-2']),/暫存編輯的原始檔案已變更/);
 assert.equal(fs.readFileSync(left,'utf8'),'external edit\n');
 await h.invoke('text-compare-run',['local-1','local-2']);
 let opened=await h.invoke('text-compare-review-start',[{text:'edited\n',targetId:'local-1'},'local-2']);
 assert.deepEqual(opened.destinations,[left,right]);
 const output=(action,request={choices:['both']})=>h.invoke('text-compare-review-output',opened.token,action,request);
 h.confirm(async()=>{fs.writeFileSync(right,'work in progress');return {response:1};});
 await assert.rejects(output('right'),/目標檔案.*變更/);
 assert.equal(fs.readFileSync(right,'utf8'),'work in progress');
 h.saveAs(path.join(h.profile,'protected.txt'));
 await assert.rejects(output('save-as'),/應用程式資料/);
 const old=opened.token;
 opened=await h.invoke('text-compare-review-start',[{text:'pasted'},{text:'other'}]);
 assert.deepEqual(opened.destinations,[null,null]);
 await assert.rejects(output('left'),/本機來源/);
 await assert.rejects(h.invoke('text-compare-review-output',old,'copy',{choices:['both']}),/失效/);
 assert.deepEqual(await output('copy'),{copied:true});
 assert.equal(h.clipboard(),'pasted\nother');
 await h.invoke('text-compare-review-end',opened.token);
 await assert.rejects(output('copy'),/失效/);
});

test('native selection and dropped files are reusable, read-only worker inputs',async t=>{
 const {root,invoke,pick}=fixture(t),left=path.join(root,'本機 A.sql'),right=path.join(root,'local B.sql');
 fs.writeFileSync(left,'a\r\n');
 fs.writeFileSync(right,'a\n');
 pick(left);
 assert.equal((await invoke('text-compare-pick','local-1')).location,left);
 assert.equal((await invoke('text-compare-drop',['local-2'],[right]))[0].location,right);
 const first=await invoke('text-compare-run',['local-1','local-2']);
 assert.deepEqual(first.rows,[[1,'a\r\n',1,'a\n',1]]);
 assert.deepEqual((await invoke('text-compare-run',['local-2','local-1'])).rows,[[1,'a\n',1,'a\r\n',1]]);
 pick(null);
 assert.equal(await invoke('text-compare-pick','local-1'),null);
 assert.deepEqual((await invoke('text-compare-run',['local-1','local-2'])).rows,first.rows);
 await assert.rejects(invoke('text-compare-drop',['local-1'],[root]),/一般文字檔案/);
 await assert.rejects(invoke('text-compare-drop',['local-1'],['relative.txt']),/本機完整路徑/);
 await assert.rejects(invoke('text-compare-run',['bad','local-2']),/來源已失效/);
 fs.truncateSync(left,textCompare.previewBytes+1);
 await assert.rejects(invoke('text-compare-run',['local-1','local-2']),/64 MiB/);
 assert.equal(fs.readFileSync(right,'utf8'),'a\n');
});

test('remembered source restoration revalidates both sides and keeps an available folder when its file is gone',async t=>{
 const {root,invoke,dialogs}=fixture(t),folder=path.join(root,'local');
 fs.mkdirSync(folder);
 const left=path.join(folder,'left.txt'),right=path.join(root,'right.txt');
 fs.writeFileSync(left,'same');fs.writeFileSync(right,'same');
 const request=[{file:left,folder},{file:right,folder:null}];
 const pair=await invoke('text-compare-restore-sources',request);
 assert.equal(pair[0].file.location,left);
 assert.deepEqual(pair[0].folder.names,['left.txt']);
 assert.equal(pair[1].file.location,right);
 assert.equal((await invoke('text-compare-run',pair.map(item=>item.file.id))).differences.length,0);
 await invoke('text-compare-folder','left',undefined,left);
 assert.equal(dialogs.at(-1).defaultPath,folder);
 fs.rmSync(left);
 const partial=await invoke('text-compare-restore-sources',request);
 assert.equal(partial[0].file,null);
 assert.equal(partial[0].unavailable,true);
 assert.deepEqual(partial[0].folder.names,[]);
 assert.equal(partial[1].unavailable,false);
});

test('ZIP rows compare the staged file and checked target while preserving the update plan',async t=>{
 const {root,invoke,handle,dialog,service,pick}=fixture(t);
 const target=path.join(root,'target'),archive=path.join(root,'changes.zip'),filename=path.join(target,'readme.md');
 fs.mkdirSync(target);
 fs.writeFileSync(filename,'before\n');
 const zip=new JSZip();
 zip.file('wrapper/readme.md','after\n');
 zip.file('wrapper/new.md','new\n');
 fs.writeFileSync(archive,await zip.generateAsync({type:'nodebuffer'}));
 registerZip({handle,root:path.join(root,'profile'),parent:()=>null,dialog,textCompare:service});
 const command=(action,value)=>invoke('zip-update',action,value);
 await command('drop-zip',archive);
 pick(target);
 await command('choose-target');
 const plan=await command('preview','wrapper');
 const id=plan.rows.find(row=>row.relative==='readme.md').id;
 await assert.rejects(command('text-compare',{token:'false',id}),/預覽已失效/);
 await assert.rejects(command('text-compare',{token:plan.token,id:plan.rows.find(row=>row.status==='added').id}),/內容差異/);
 const sources=await command('text-compare',{token:plan.token,id});
 assert.equal(sources[0].location,archive+' → wrapper/readme.md');
 assert.equal(sources[1].location,filename);
 assert.equal(Object.hasOwn(sources[0],'stage'),false);
 const ids=sources.map(source=>source.id);
 assert.deepEqual((await invoke('text-compare-run',ids)).rows,[[1,'after\n',1,'before\n',1]]);
 assert.equal(fs.readFileSync(filename,'utf8'),'before\n');
 const reviewed=await command('text-review',{token:plan.token,id,choices:['both']});
 assert.equal(reviewed.review.kind,'merged');
 const reopened=await command('text-compare',{token:plan.token,id});
 assert.deepEqual(reopened[0].review.choices,['both']);
 assert.equal(fs.readFileSync(filename,'utf8'),'before\n');
 await command('text-review',{token:plan.token,id,reset:true});
 fs.writeFileSync(filename,'edited\n');
 await assert.rejects(invoke('text-compare-run',reopened.map(source=>source.id)),/內容已變更/);
 await command('preview','wrapper');
 await assert.rejects(invoke('text-compare-run',reopened.map(source=>source.id)),/預覽已失效/);
});

test('the standalone page selects and drops files, scrolls to a difference, and reuses the same view for ZIP',async()=>{
 const document=documentFromHTML(fs.readFileSync(path.join(__dirname,'../src/index.html'),'utf8'));
 const $=name=>document.getElementById('text-compare-'+name),open=[];
 const content=Buffer.from('common\n'.repeat(210)),changed=Buffer.concat([content,Buffer.from('<example>\r\n')]);
 const input=new Map();
 let selected=0,returned=false;
 const window={
  favoritesUI:{show:view=>{open.push(view);return true;}},
  textCompareAPI:{
   pick:async slot=>{const name='local-'+(++selected)+'.txt';input.set(slot,selected===1?content:changed);return {id:slot,name,location:name};},
   drop:async(ids,files)=>ids.map((id,i)=>{input.set(id,files[i].bytes);return {id,name:files[i].name,location:files[i].name};}),
   compare:async([left,right])=>compare(input.get(left),input.get(right))
  }
 };
 mount(document,window);
 await document.getElementById('tab-text-compare').dispatch('click');
 assert.deepEqual(open,['text-compare']);
 await $('pick-left').dispatch('click');
 await $('pick-right').dispatch('click');
 assert.match($('status').textContent,/共 1 處/);
 assert.ok($('rows').children.length<60);
 assert.equal($('table').getAttribute('aria-rowcount'),'212');
 await $('next').dispatch('click');
 assert.ok($('results').scrollTop>0);
 assert.match($('row-210').textContent,/<example>/);
 assert.equal($('row-210').className,'text-compare-current');
 await $('swap').dispatch('click');
 assert.equal($('left-name').textContent,'local-2.txt');
 await $('clear').dispatch('click');
 assert.equal($('results').hidden,true);
 await $('page').dispatch('drop',{dataTransfer:{types:['Files'],files:[{name:'甲',bytes:content},{name:'乙',bytes:changed}]}});
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal($('right-name').textContent,'乙');
 const pair=[{id:'local-2',name:'archive.txt',location:'patch.zip → archive.txt'},{id:'local-1',name:'current.txt',location:'C:/current.txt'}];
 assert.equal(window.textCompareUI.openZip(pair,()=>{returned=true;return true;}),true);
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal($('left-path').textContent,'patch.zip → archive.txt');
 assert.equal($('back').hidden,false);
 await $('back').dispatch('click');
 assert.equal(returned,true);
 assert.equal($('back').hidden,true);
});

test('file and directory paths, pasted Unicode, and the larger read-only limit',async t=>{
 const {root,invoke,pick,dialogs}=fixture(t);
 const directory=path.join(root,'project root'),filename=path.join(directory,'內容.txt');
 fs.mkdirSync(directory);
 fs.writeFileSync(filename,'原稿\n');
 const source=await invoke('text-compare-path','local-1','"'+filename+'"');
 assert.equal(source.location,filename);
 assert.equal(dialogs.length,0);
 const listing=await invoke('text-compare-path','local-2',directory,'right');
 assert.deepEqual(listing.names,['內容.txt']);
 assert.equal(listing.directory,directory);
 assert.equal(dialogs.length,0);
 pick(filename);
 assert.equal((await invoke('text-compare-pick','local-2',directory)).location,filename);
 assert.equal(dialogs.at(-1).defaultPath,directory);
 await assert.rejects(invoke('text-compare-path','local-2','relative.txt'),/本機完整路徑/);
 await assert.rejects(invoke('text-compare-path','local-2',path.join(root,'missing.txt')),/找不到指定/);
 assert.deepEqual(await invoke('text-compare-run',[source.id,{text:'修訂\n'}]),{
  rows:[[1,'原稿\n',1,'修訂\n',1]],differences:[0],encodings:['utf-8',null]
 });
 assert.deepEqual((await invoke('text-compare-run',[{text:''},{text:''}])).rows,[]);

 const large=('a'.repeat(1023)+'\n').repeat(8192);
 assert.equal(Buffer.byteLength(large),8*1024*1024);
 fs.writeFileSync(filename,large);
 const result=await invoke('text-compare-run',[source.id,{text:large}]);
 assert.equal(result.rows.length,8192);
 assert.equal(result.differences.length,0);
 await assert.rejects(invoke('text-compare-run',[source.id,{text:'測'.repeat(Math.ceil(textCompare.maxBytes/3))}]),/8 MiB/);
 fs.appendFileSync(filename,'x');
 await invoke('text-compare-path','local-1',filename);
 const preview=await invoke('text-compare-run',[source.id,{text:large}]);
 assert.equal(preview.largeText,true);assert.equal(preview.readOnly,true);
 await assert.rejects(invoke('text-compare-review-start',[source.id,{text:'other'}]),/8 MiB/);
 fs.truncateSync(filename,textCompare.previewBytes+1);
 await assert.rejects(invoke('text-compare-path','local-1',filename),/64 MiB/);
});

test('the page uses a file path with pasted text and jumps by line or block through a continuous result',async()=>{
 const document=documentFromHTML(fs.readFileSync(path.join(__dirname,'../src/index.html'),'utf8'));
 const $=name=>document.getElementById('text-compare-'+name);
 const common='同\n'.repeat(198);
 const left=Buffer.from(common+'我一\n我二\n我三\n共通\n我五\n');
 const right=common+'你一\n你二\n你三\n共通\n你五\n';
 let pickedLocation;
 const window={
  textCompareAPI:{
   usePath:async(id,location)=>{
    pickedLocation=location;
    return {id,name:'原稿.txt',location};
   },
   compare:async inputs=>compare(...inputs.map(value=>typeof value==='string'?left:value.text))
  }
 };
 mount(document,window);
 $('location-left').value='C:\\專案\\原稿.txt';
 await $('location-left').dispatch('input');
 assert.match($('status').textContent,/使用路徑/);
 await $('location-form-left').dispatch('submit');
 assert.equal(pickedLocation,'C:\\專案\\原稿.txt');
 assert.equal($('left-name').textContent,'原稿.txt');
 await $('paste-mode-right').dispatch('click');
 assert.equal($('file-right').hidden,true);
 assert.equal(document.activeElement,$('text-right'));
 $('text-right').value=right;
 await $('text-right').dispatch('input');
 await $('run').dispatch('click');
 assert.match($('status').textContent,/共 2 處差異，4 個差異行/);
 await $('next').dispatch('click');
 assert.equal($('next').disabled,false);
 const sameRow=$('rows').children[0];
 await $('next').dispatch('click');
 assert.equal($('rows').children[0],sameRow);
 await $('next').dispatch('click');
 assert.equal($('row-200').className,'text-compare-current');
 assert.equal($('next').disabled,false);
 await $('next').dispatch('click');
 assert.equal($('next').disabled,true);
 assert.match($('position').textContent,/第 4／4 行/);
 await $('prev').dispatch('click');
 assert.equal($('next').disabled,false);
 $('unit').value='block';
 await $('unit').dispatch('change');
 assert.equal($('position').textContent,'第 1／2 處');
 assert.equal($('row-198').getAttribute('aria-current'),'true');
 assert.equal($('row-200').getAttribute('aria-current'),'true');
 assert.equal($('next').disabled,false);
 await $('next').dispatch('click');
 assert.equal($('next').disabled,true);
 await $('swap').dispatch('click');
 assert.equal($('text-left').value,right);
 assert.equal($('location-right').value,pickedLocation);
 assert.equal($('paste-left').hidden,false);
 await $('clear').dispatch('click');
 assert.equal($('text-left').value,'');
 assert.equal($('location-right').value,'');
 assert.equal($('results').hidden,true);
});

test('ignoring CRLF, CR and LF keeps raw text and detects a missing final newline',async t=>{
 const result=compare('首行\r\n共通\r保留行\n舊\r\n末行','首行\n共通\n保留行\r\n新\n末行\n',true);
 assert.deepEqual(result.differences,[3]);
 assert.deepEqual(result.rows[0],[1,'首行\r\n',1,'首行\n',0]);
 assert.deepEqual(result.rows[3],[4,'舊\r\n',4,'新\n',1]);
 assert.deepEqual(result.rows[4],[5,'末行',5,'末行\n',1]);
 const {invoke,root,pick,dialogs}=fixture(t);
 const missing=path.join(root,'moved.txt'),replacement=path.join(root,'replacement.txt');
 fs.writeFileSync(replacement,'文字\r\n');
 pick(replacement);
 const newSource=await invoke('text-compare-pick','local-1',missing);
 assert.equal(dialogs.at(-1).defaultPath,root);
 assert.equal(newSource.location,replacement);
 pick(null);
 await invoke('text-compare-folder','left',undefined,missing);
 assert.equal(dialogs.at(-1).defaultPath,root);
 await assert.rejects(invoke('text-compare-path','local-1',missing),/找不到指定/);
 assert.equal((await invoke('text-compare-run',[newSource.id,{text:'文字\n'}],true)).differences.length,0);
 await assert.rejects(invoke('text-compare-run',[newSource.id,{text:'文字\n'}],{}),/選項無效/);
});

test('layout preferences, quick filters, and difference jumps retain a bounded render window',async()=>{
 const document=documentFromHTML(fs.readFileSync(path.join(__dirname,'../src/index.html'),'utf8'));
 const $=name=>document.getElementById('text-compare-'+name);
 const preferences=require('../src/settings-model').normalize({textCompareView:{layout:{sourceSplit:35,sourcePath:'private'},wrap:true}});
 assert.equal(preferences.textCompareView.layout.sourceSplit,35);
 assert.equal(preferences.textCompareView.layout.sourcePath,undefined);
 const content=Array.from({length:50000},(_,i)=>'line '+i+'\n');
 const next=content.slice();
 next[14]='first\n';
 next[49998]='last\n';
 const fixture={rows:content.map((line,index)=>[index+1,line,index+1,next[index],index===14?1:index===49998?2:0]),differences:[14,49998],encodings:[null,null]};
 const compareOptions=[];
 const window={
  textCompareAPI:{compare:async(_,ignore)=>{compareOptions.push(ignore);return fixture;}},
  settingsUI:{get:()=>preferences,update:patch=>Object.assign(preferences,patch)}
 };
 mount(document,window);
 assert.equal($('source-resize').getAttribute('aria-valuenow'),'35');
 await $('source-resize').dispatch('keydown',{key:'ArrowRight'});
 assert.equal(preferences.textCompareView.layout.sourceSplit,37);
 await $('wrap').dispatch('click');
 assert.equal(preferences.textCompareView.wrap,true);
 preferences.textCompareView.layout.rightEditorHeight=260;
 window.textCompareUI.syncSettings();
 assert.equal($('page').dataset.wrap,'false');
 for(const side of ['left','right'])await $('paste-mode-'+side).dispatch('click');
 await $('run').dispatch('click');
 assert.equal($('table').getAttribute('aria-rowcount'),'50001');
 assert.ok($('rows').children.length<70);
 await $('last').dispatch('click');
 assert.ok($('results').scrollTop>1000000);
 assert.equal($('row-49998').className,'text-compare-current');
 await $('first').dispatch('click');
 assert.ok($('results').scrollTop<1000);
 assert.equal($('row-14').className,'text-compare-current');
 $('display').value='context';
 await $('display').dispatch('change');
 assert.equal($('table').getAttribute('aria-rowcount'),'15');
 assert.equal($('row-11').getAttribute('aria-current'),'false');
 assert.equal($('row-14').getAttribute('aria-current'),'true');
 assert.equal($('row-17').getAttribute('aria-current'),'false');
 assert.equal($('row-18'),null);
 assert.equal($('fold-18').getAttribute('aria-expanded'),'false');
 $('fold-18').focus();
 await $('fold-18').dispatch('click');
 assert.equal($('table').getAttribute('aria-rowcount'),'49992');
 assert.ok($('rows').children.length<70);
 assert.equal($('row-18').getAttribute('aria-current'),'false');
 assert.equal($('fold-18').getAttribute('aria-expanded'),'true');
 assert.equal(document.activeElement,$('fold-18'));
 await $('fold-18').dispatch('click');
 assert.equal($('table').getAttribute('aria-rowcount'),'15');
 assert.equal($('fold-18').getAttribute('aria-expanded'),'false');
 await $('last').dispatch('click');
 assert.equal($('row-49998').getAttribute('aria-current'),'true');
 $('display').value='changes';
 await $('display').dispatch('change');
 assert.equal($('table').getAttribute('aria-rowcount'),'3');
 assert.equal($('rows').children.filter(row=>row.dataset.index!==undefined).length,2);
 await $('ignore-eol').dispatch('click');
 assert.deepEqual(compareOptions,[false,true]);
 assert.equal($('sources').hidden,true);
 assert.equal($('result-resize').hidden,true);
 await $('toggle-sources').dispatch('click');
 assert.equal($('sources').hidden,false);
 assert.equal($('result-resize').hidden,false);
 await $('result-resize').dispatch('keydown',{key:'ArrowDown'});
 assert.equal(preferences.textCompareView.layout.resultHeight,564);
 preferences.textCompareView.autoFocusResults=false;
 window.textCompareUI.syncSettings();
 await $('run').dispatch('click');
 assert.equal($('sources').hidden,false);
});


test('left clipboard and clear actions preserve right-side input and handle missing clipboard text',async t=>{
 const {copy,invoke}=fixture(t);
 const document=documentFromHTML(fs.readFileSync(path.join(__dirname,'../src/index.html'),'utf8'));
 const $=name=>document.getElementById('text-compare-'+name);
 const window={textCompareAPI:{readClipboard:()=>invoke('text-compare-read-clipboard')}};
 mount(document,window);
 await $('paste-mode-right').dispatch('click');
 $('text-right').value='右側原文';
 await $('clipboard-left').dispatch('click');
 assert.match($('error').textContent,/剪貼簿沒有/);
 assert.equal($('file-left').hidden,false);
 copy('檔案內容\n');
 await $('clipboard-left').dispatch('click');
 assert.equal($('text-left').value,'檔案內容\n');
 assert.equal(document.activeElement,$('text-left'));
 copy('更新');
 $('text-left').selectionStart=0;
 $('text-left').selectionEnd=2;
 await $('clipboard-left').dispatch('click');
 assert.equal($('text-left').value,'更新內容\n');
 await $('clear-left').dispatch('click');
 assert.equal($('text-left').value,'');
 assert.equal($('text-right').value,'右側原文');
 assert.equal($('file-left').hidden,false);
 copy('檔'.repeat(Math.ceil(textCompare.maxBytes/3)));
 await assert.rejects(invoke('text-compare-read-clipboard'),/8 MiB/);
});


test('context merges nearby differences, respects file boundaries, and keeps identical files readable',()=>{
 assert.deepEqual(view.contextRows(4,[],new Set()),[0,1,2,3]);
 assert.deepEqual(view.contextRows(19,[0,5,18],new Set()),[
  0,1,2,3,4,5,6,7,8,{start:9,end:15,expanded:false},15,16,17,18
 ]);
 assert.deepEqual(view.contextRows(19,[0,5,18],new Set([9])),[
  0,1,2,3,4,5,6,7,8,{start:9,end:15,expanded:true},9,10,11,12,13,14,15,16,17,18
 ]);
 assert.deepEqual(view.contextRows(20,[10],new Set()),[
  {start:0,end:7,expanded:false},7,8,9,10,11,12,13,{start:14,end:20,expanded:false}
 ]);
});

test('a folder lists first-level files and accepts only names from the current chooser snapshot',async t=>{
 const {root,invoke,pick,dialogs}=fixture(t),folder=path.join(root,'source'),other=path.join(root,'other');
 fs.mkdirSync(folder);fs.mkdirSync(other);fs.mkdirSync(path.join(folder,'nested'));
 fs.writeFileSync(path.join(folder,'2.jsonl'),'{"level":"Warning"}\n');
 fs.writeFileSync(path.join(folder,'10.jsonl'),'{"level":"Error"}\n');
 fs.writeFileSync(path.join(folder,'nested','hidden.jsonl'),'{}\n');
 fs.writeFileSync(path.join(other,'outside.log'),'outside');
 pick(folder);
 const selected=await invoke('text-compare-folder');
 assert.deepEqual(dialogs.at(-1).properties,['openDirectory']);
 assert.deepEqual(selected.names,['2.jsonl','10.jsonl']);
 await assert.rejects(invoke('text-compare-folder-file',selected.id,'../other/outside.log','local-1'),/清單已失效/);
 const source=await invoke('text-compare-folder-file',selected.id,'2.jsonl','local-1');
 const value=await invoke('text-compare-run',[source.id,{text:'{}\n'}]);
 assert.equal(value.rows[0][1],'{"level":"Warning"}\n');
 pick(other);
 await invoke('text-compare-folder');
 await assert.rejects(invoke('text-compare-folder-file',selected.id,'2.jsonl','local-1'),/清單已失效/);
});

test('left and right folder snapshots coexist and preserve the opposite chooser after swapping',async t=>{
 const {root,invoke,pick,dialogs}=fixture(t);
 const folders=['a','b','c'].map(name=>path.join(root,name));
 for(const folder of folders){fs.mkdirSync(folder);fs.writeFileSync(path.join(folder,'a.txt'),folder);}
 pick(folders[0]);
 const left=await invoke('text-compare-folder','left');
 pick(folders[1]);
 const right=await invoke('text-compare-folder','right');
 assert.match(dialogs.at(-1).title,/右側/);
 assert.equal((await invoke('text-compare-folder-file',left.id,'a.txt','local-1')).location,path.join(folders[0],'a.txt'));
 assert.equal((await invoke('text-compare-folder-file',right.id,'a.txt','local-2')).location,path.join(folders[1],'a.txt'));
 pick(folders[2]);
 const replacement=await invoke('text-compare-folder','left',left.id);
 assert.equal((await invoke('text-compare-folder-file',left.id,'a.txt','local-1')).location,path.join(folders[0],'a.txt'));
 assert.equal((await invoke('text-compare-folder-file',replacement.id,'a.txt','local-2')).location,path.join(folders[2],'a.txt'));
 await assert.rejects(invoke('text-compare-folder-file',right.id,'a.txt','local-2'),/清單已失效/);
});

test('difference map points to nearby changes and intraline boundaries preserve Unicode',()=>{
 assert.deepEqual(view.inlineDifference('before 💙 after','before 💛 after'),[
  ['before ','💙',' after'],['before ','💛',' after']
 ]);
 assert.deepEqual([...view.differenceMap([[1,'x',0,'',1],[2,'y',3,'z',2],[0,'',4,'a',3]],[0,1,2])],[1,3,2]);
 assert.equal(view.nearestDifference([5,15,30],10),0);
 assert.equal(view.nearestDifference([5,15,30],28),2);
});

test('log summary keeps original diff rows and opens formatted JSON next to non-JSON text',async()=>{
 const document=documentFromHTML(fs.readFileSync(path.join(__dirname,'../src/index.html'),'utf8'));
 const $=name=>document.getElementById('text-compare-'+name);
 const left='{"timestampUtc":"2026-12-10","logLevel":"Error","endpoint":"Get","status":500,"oracleCode":40565,"detail":"<b>literal</b>"}\n';
 const right='unstructured line\n';
 const window={textCompareAPI:{compare:async()=>compare(left,right)}};
 mount(document,window);
 for(const side of ['left','right'])await $('paste-mode-'+side).dispatch('click');
 await $('run').dispatch('click');
 const count=$('table').getAttribute('aria-rowcount');
 await $('log-summary').dispatch('click');
 assert.match($('row-0').textContent,/2026-12-10 · Error · Get · 500 · 40565/);
 assert.equal($('table').getAttribute('aria-rowcount'),count);
 await $('row-0-left-log').dispatch('click');
 assert.equal($('log-dialog').open,true);
 assert.match($('log-detail').textContent,/"detail": "<b>literal<\/b>"/);
 assert.match($('log-detail').textContent,/unstructured line/);
 assert.equal($('log-detail').querySelectorAll('b').length,0);
 await $('log-close').dispatch('click');
 assert.equal($('log-detail').children.length,0);
});

test('virtual text scrolling keeps the actual bottom after mixed-height row measurement',async()=>{
 const document=documentFromHTML('<html><body><div id="viewport"><table><thead></thead><tbody id="body"></tbody></table></div></body></html>');
 const viewport=document.getElementById('viewport'),body=document.getElementById('body');
 viewport.clientHeight=160;viewport.clientWidth=800;
 const header=34;Object.defineProperty(body,'previousElementSibling',{value:{getBoundingClientRect:()=>({height:header})}});
 const originalCreate=document.createElement.bind(document);
 document.createElement=tag=>{const node=originalCreate(tag);node.style.setProperty=(name,value)=>{if(name==='height')node.measuredHeight=parseFloat(value);};return node;};
 Object.defineProperty(viewport,'scrollHeight',{get:()=>header+body.children.reduce((sum,row)=>sum+(row.className==='text-compare-spacer'?(row.children[0].measuredHeight||0):row.actualHeight),0)});
 let top=0;Object.defineProperty(viewport,'scrollTop',{get:()=>Math.min(top,Math.max(0,viewport.scrollHeight-viewport.clientHeight)),set:value=>{top=Math.max(0,Math.min(value,Math.max(0,viewport.scrollHeight-viewport.clientHeight)));}});
 const window={textCompareView:view,requestAnimationFrame:callback=>callback()};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/text-compare-scroll.js'),'utf8'),{window,document});
 const rows=Array.from({length:200},(_,index)=>[index+1,'short',index+1,'short']);
 const scroll=window.textCompareScroll.create({viewport,body,createFold:()=>{throw Error('unexpected fold');},createRow:(_,index)=>{const row=document.createElement('tr');row.actualHeight=index>180?100:24;row.getBoundingClientRect=()=>({height:row.actualHeight});return row;}});
 scroll.set(rows,rows.map((_,i)=>i),{...view.normalize(),wrap:true});
 scroll.jump(61);
 const aligned=viewport.scrollTop;
 scroll.jump(61,false,true);
 assert.ok(viewport.scrollTop<aligned-20&&viewport.scrollTop>aligned-60,'context leaves lines above the target');
 scroll.jump(0,false,true);
 assert.equal(viewport.scrollTop,0);
 viewport.scrollTop=viewport.scrollHeight;await viewport.dispatch('scroll');
 assert.ok(viewport.scrollHeight-viewport.clientHeight-viewport.scrollTop<=2);
 assert.ok(body.children.some(row=>row.getAttribute('aria-rowindex')==='201'));
 viewport.scrollTop-=100;await viewport.dispatch('scroll');
 assert.ok(viewport.scrollTop<viewport.scrollHeight-viewport.clientHeight-5);
 viewport.scrollTop=0;await viewport.dispatch('scroll');
 assert.ok(body.children.some(row=>row.getAttribute('aria-rowindex')==='2'));
 viewport.scrollTop=viewport.scrollHeight;await viewport.dispatch('scroll');
 assert.ok(body.children.some(row=>row.getAttribute('aria-rowindex')==='201'));
 viewport.scrollTop=0;await viewport.dispatch('scroll');
 assert.ok(body.children.some(row=>row.getAttribute('aria-rowindex')==='2'));
});

test('display-only decoding locates damaged lines without confusing literal replacement characters',async t=>{
 const h=fixture(t),left=path.join(h.root,'left.sql'),right=path.join(h.root,'right.sql');
 const damaged=Buffer.concat([Buffer.from('�\r\n-- '),Buffer.from([0xbc,0xe9,0x80]),Buffer.from('測試\r'),Buffer.from([0xfc])]);
 fs.writeFileSync(left,damaged);fs.writeFileSync(right,Buffer.from('a4a4a4e5a3e1f9d6','hex'));
 const ids=['local-1','local-2'];
 await h.invoke('text-compare-drop',ids,[left,right]);
 const result=await h.invoke('text-compare-run',ids,false,['auto','big5']);
 assert.equal(result.readOnly,true);
 assert.deepEqual(result.issues,[[2,3],[]]);
 assert.equal(result.rows[0][3],'中文€碁');
 assert.match(result.rows[1][1],/�.*測試/);
 await assert.rejects(h.invoke('text-compare-review-start',ids),/文字編碼/);
 await assert.rejects(h.invoke('text-compare-review-start',[{text:'x',targetId:ids[0]},'local-2']),/文字編碼/);
 await assert.rejects(h.invoke('text-compare-run',ids,false,['auto','unknown']),/選項/);
 assert.deepEqual(fs.readFileSync(left),damaged);
 const modes=['auto','auto'];
 assert.deepEqual(compare(Buffer.from([0xbc]),Buffer.from([0xfc]),true,modes).differences,[0]);
 assert.equal(compare(Buffer.from('�'),Buffer.from('�'),false,modes).readOnly,undefined);
 assert.throws(()=>compare(Buffer.from([0,0xbc]),'a',false,modes),/二進位/);
 assert.throws(()=>compare(Buffer.from([255,254,0]),'a',false,modes),/編碼/);
});

test('bound review handles failure, read-only navigation, and a return to strict comparison',async()=>{
 const document=documentFromHTML(fs.readFileSync(path.join(__dirname,'../src/index.html'),'utf8'));
 const $=name=>document.getElementById('text-compare-'+name);
 let fail=true,returned=false;
 const window={favoritesUI:{show:()=>true},textCompareAPI:{compare:async(ids,ignore,modes)=>{
  if(fail)throw Error('左側失效');
  return compare(Buffer.from([65,10,164,164]),Buffer.from('A\n中'),ignore,modes);
 }}};
 mount(document,window);
 window.textCompareUI.openZip(['a','b'].map(id=>({id,name:id})),()=>returned=true,{kind:'file'});
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal($('review').hidden,true);assert.equal($('sources').hidden,true);
 assert.doesNotMatch($('status').textContent,/就緒|讀取/);
 fail=false;
 $('codec-left').value='big5';await $('codec-left').dispatch('change');
 assert.match($('warning').textContent,/唯讀/);assert.equal($('issue').hidden,true);
 $('codec-left').value='auto';await $('codec-left').dispatch('change');
 assert.match($('issue').textContent,/左側第 2 行/);
 await $('issue').dispatch('click');
 assert.equal($('review').hidden,true);assert.equal($('edit').disabled,true);
 await $('back').dispatch('click');assert.equal(returned,true);
});

test('local text at 32 MiB survives IPC in read-only mode, with bounded line parsing',async t=>{
 const h=fixture(t),file=path.join(h.root,'large.sql');
 const content='A'.repeat(1023)+'\n';
 fs.writeFileSync(file,content.repeat(32768));
 const input=['local-1','local-2'];
 await h.invoke('text-compare-drop',input,[file,file]);
 const result=await h.invoke('text-compare-run',input,false,['auto','auto']);
 assert.equal(result.readOnly,true);assert.equal(result.largeText,true);
 assert.equal(result.rows.length,32768);assert.deepEqual(result.differences,[]);
 await assert.rejects(h.invoke('text-compare-review-start',input),/8 MiB/);
 const {decode}=require('../src/text-compare-engine');
 assert.equal(decode('x\r\n'.repeat(50000)).lines.length,50000);
 assert.throws(()=>decode('\n'.repeat(textCompare.previewBytes)),/50,000/);
 assert.throws(()=>decode('x'.repeat(65536)+'\n'),/65,536/);
});

test('compact IPC shares only exact matches and preserves distinct EOLs and Big5 differences',async t=>{
 const h=fixture(t),ids=['local-1','local-2'];
 const files=['l','r'].map(name=>path.join(h.root,name+'.sql'));
 fs.writeFileSync(files[0],'中文\nA\r\nB\n');
 fs.writeFileSync(files[1],Buffer.concat([Buffer.from('a4a4a4e5','hex'),Buffer.from('\nA\nC\n')]));
 await h.invoke('text-compare-drop',ids,files);
 const modes=['auto','big5'];
 const full=await h.invoke('text-compare-run',ids,true,modes);
 const packed=await h.invoke('text-compare-run',ids,true,modes,true);
 assert.equal(packed.readOnly,true);
 assert.equal(packed.compact,true);
 assert.deepEqual(packed.rows.map(row=>row[3]),[null,'A\n','C\n']);
 assert.deepEqual(packed.differences,full.differences);
 assert.deepEqual(full.rows[0],[1,'中文\n',1,'中文\n',0]);
 assert.equal(packed.rows[1][1],'A\r\n');
 assert.equal(packed.rows[1][4],0);
});

test('renderer cannot request the synthetic line ceiling or compact a strict review',async t=>{
 const h=fixture(t),pair=[{text:'ok'},{text:'ok'}];
 const strict=await h.invoke('text-compare-run',pair,false,undefined,true);
 assert.equal(strict.rows[0][3],'ok');
 await assert.rejects(h.invoke('text-compare-run',[{text:'a\n'.repeat(50001)},pair[1]],false,['auto','auto'],true,100000),/50,000/);
});

test('virtual scroll reconciles missed events during a frame stall and cancels stale work',async()=>{
 const document=documentFromHTML('<html><body><div id="viewport"><table><tbody id="body"></tbody></table></div></body></html>');
 const viewport=document.getElementById('viewport'),body=document.getElementById('body');
 viewport.clientHeight=160;viewport.clientWidth=800;viewport.scrollHeight=50000;
 const frames=new Map(),timers=new Map();
 let seq=0,focus;
 function enqueue(queue,fn){queue.set(++seq,fn);return seq;}
 function run(queue){
  assert.equal(queue.size,1);
  const [[id,callback]]=queue;
  queue.delete(id);callback();
 }
 const window={textCompareView:view,requestAnimationFrame:fn=>enqueue(frames,fn),cancelAnimationFrame:id=>frames.delete(id),
  setTimeout:fn=>enqueue(timers,fn),clearTimeout:id=>timers.delete(id),addEventListener:(type,fn)=>{if(type==='focus')focus=fn;}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/text-compare-scroll.js'),'utf8'),{window,document});
 const rows=Array.from({length:1000},(_,i)=>[i+1,'x',i+1,'x']);
 const visible=rows.map((_,i)=>i);
 const scroll=window.textCompareScroll.create({viewport,body,createRow:(_,index)=>{
  const row=document.createElement('tr');row.dataset.index=index;return row;
 }});
 const has=index=>body.children.some(row=>row.dataset.index===index);
 scroll.set(rows,visible,view.normalize(),999);
 assert.ok(has(999));
 viewport.scrollTop=0;run(timers);
 assert.ok(has(0));
 for(let i=0;i<17;i++)run(timers);
 viewport.scrollTop=viewport.scrollHeight;run(timers);
 assert.ok(has(999));
 viewport.scrollTop=0;run(timers);
 assert.ok(has(0));
 run(frames);
 assert.equal(timers.size,0);
 viewport.scrollTop=12000;await viewport.dispatch('scroll');
 await viewport.dispatch('scroll');run(timers);
 assert.ok(!has(0)&&!has(999));
 for(let i=0;i<19;i++)run(timers);
 assert.equal(frames.size+timers.size,0);
 viewport.scrollTop=0;focus();run(frames);assert.ok(has(0));
 focus();const stale=[...frames.values()][0];
 scroll.set([],[],view.normalize());stale();
 assert.equal(frames.size+timers.size,0);assert.equal(body.children.length,0);
});

test('only local previews get 200k lines, even for small files and mixed inputs',async t=>{
 const h=fixture(t),ids=['local-1','local-2'],modes=['auto','auto'];
 const file=path.join(h.root,'many.sql');
 const run=sources=>h.invoke('text-compare-run',sources,false,modes,true);
 for(const n of [50001,100000,100001,200001]){
  fs.writeFileSync(file,'x\n'.repeat(n));
  await h.invoke('text-compare-drop',ids,[file,file]);
  if(n>200000){await assert.rejects(run(ids),/200,000/);continue;}
  const result=await run(ids);
  assert.equal(result.largeLines,true);
  assert.equal(result.readOnly,true);
  assert.equal(result.rows.length,n);
  await assert.rejects(h.invoke('text-compare-review-start',ids),/50,000/);
 }
 const entries=ids.map(name=>({name,read:()=>Buffer.from('x\n'.repeat(50001))}));
 const zip=h.service.issueZipPair(entries).map(x=>x.id);
 await assert.rejects(run(zip),/50,000/);
 const local=h.service.issueComparisonPair(entries,true).map(x=>x.id);
 assert.equal((await run(local)).largeLines,true);
 await assert.rejects(run([local[0],{text:'x\n'.repeat(50001)}]),/右側.*50,000/);
});

test('oversize selection cannot replace an accepted pair, and large previews re-read the files',async t=>{
 const h=fixture(t),ids=['local-1','local-2'],files=['left','right'].map(n=>path.join(h.root,n+'.sql'));
 const content=('SELECT x FROM t;'.padEnd(1023)+'\n').repeat(8192);
 fs.writeFileSync(files[0],content+'a');
 fs.writeFileSync(files[1],content+'b');
 await h.invoke('text-compare-drop',ids,files);
 const compareFiles=()=>h.invoke('text-compare-run',ids,false,['auto','auto'],true);
 const first=await compareFiles();
 assert.equal(first.readOnly,true);
 assert.deepEqual(first.differences,[8192]);
 const over=path.join(h.root,'over.sql');
 fs.writeFileSync(over,'');
 fs.truncateSync(over,64*1024**2+1);
 await assert.rejects(h.invoke('text-compare-drop',ids,[files[1],over]),/64 MiB/);
 fs.writeFileSync(files[1],content+'a');
 const second=await compareFiles();
 assert.equal(second.largeText,true);
 assert.deepEqual(second.differences,[]);
 assert.equal(second.rows.at(-1)[1],'a');
 await assert.rejects(h.invoke('text-compare-review-start',ids),/8 MiB/);
});

test('expanded preview capacity is local-only, bounded and never extends staging or renderer permissions',async t=>{
 const h=fixture(t),ids=['local-1','local-2'];
 const file=path.join(h.root,'many.sql'),small=path.join(h.root,'small.sql');
 const drop=service=>service.invoke('text-compare-drop',ids,[file,small]);
 const run=(service,sources)=>service.invoke('text-compare-run',sources,false,['auto','auto'],true,200000);
 fs.writeFileSync(small,'x\n');
 fs.writeFileSync(file,'x\n'.repeat(200000));
 fs.truncateSync(file,64*1024**2);
 await drop(h);
 fs.truncateSync(file,64*1024**2+1);
 await assert.rejects(drop(h),/64 MiB/);
 await assert.rejects(run(h,ids),/64 MiB/);
 fs.writeFileSync(file,'x\n'.repeat(200001));
 await assert.rejects(run(h,ids),/200,000/);
 fs.writeFileSync(file,'x\n'.repeat(200000));
 await h.invoke('text-compare-drop',ids,[file,file]);
 const result=await run(h,ids);
 assert.equal(result.rows.length,200000);
 assert.equal(result.readOnly,true);
 await assert.rejects(h.invoke('text-compare-review-start',ids),/50,000/);
 await assert.rejects(run(h,[ids[0],{text:'x\n'.repeat(50001)}]),/右側.*50,000/);
 const entries=ids.map(name=>({name,read:()=>Buffer.from('x\n'.repeat(50001))}));
 await assert.rejects(run(h,h.service.issueZipPair(entries).map(x=>x.id)),/50,000/);
});

test('three-way aligns adjacent edits, shared changes, empty files and both insertion boundaries',()=>{
 const {threeWay}=require('../src/text-compare-engine');
 for(const [base,left,right,expected] of [
  ['a\nb\n','A\nb\n','a\nB\n','A\nB\n'],
  ['a\nb\n','x\na\nb\n','A\nb\n','x\nA\nb\n'],
  ['a\nb\n','a\nx\nb\n','A\nb\n','A\nx\nb\n'],
  ['','abc','','abc'],['','','',''],['x\n','','',''],
  ['a\nb\nc\n','a\nc\n','a\nb\nC\n','a\nC\n'],
  ['a\nb\nc','A\nb\nC','A\nb\nc','A\nb\nC'],
  ['a\nb\n','a\r\nb\r\n','a\nB\n','a\nB\n']
 ]){
  const result=threeWay(base,left,right),choices=result.threeWay.blocks.map(b=>b.suggested);
  assert.equal(merge.compose(result,choices,'incoming',true).text,expected);
  assert.equal(result.rows.map(r=>r[1]).join(''),left);
  assert.equal(result.rows.map(r=>r[3]).join(''),right);
 }
 assert.equal(threeWay('a','A','A').threeWay.shared,1);
 assert.throws(()=>threeWay('a\n'.repeat(50001),'',''),/基準.*50,000/);
});

test('three-way requires decisions for insert/insert, delete/edit and overlapping ranges',()=>{
 const {threeWay}=require('../src/text-compare-engine');
 for(const args of [['','left','right'],['a\n','x\na\n','y\na\n'],['one','','two'],['a\nb\nc','L\nc','a\nR']]){
  const result=threeWay(...args);
  assert.deepEqual(result.threeWay.blocks.map(b=>b.suggested),[null]);
  assert.throws(()=>merge.compose(result,[null],null,true),/處理所有/);
  assert.equal(merge.compose(result,['incoming'],null,true).text,args[1]);
  assert.equal(merge.compose(result,['current'],null,true).text,args[2]);
 }
 const result=threeWay('a','b','c');
 assert.equal(merge.compose(result,['both'],null,true).text,'b\nc');
 assert.equal(merge.compose(result,[{text:'手動'}],null,true).text,'手動');
 assert.throws(()=>merge.compose(compare('a','b'),[{text:'x'}],null,true),/處理所有/);
});

test('three-way native base stays read-only, validates all snapshots and backs up exact target bytes',async t=>{
 const h=fixture(t),ids=['local-1','local-2'];
 const [base,left,right,out]=['base','left','right','out'].map(name=>path.join(h.root,name+'.sql'));
 const utf16=text=>Buffer.concat([Buffer.from([255,254]),Buffer.from(text,'utf16le')]);
 const original=utf16('a\r\nR\r\n');
 fs.writeFileSync(base,'a\nb\n');fs.writeFileSync(left,'a\nL\n');fs.writeFileSync(right,original);
 await h.invoke('text-compare-drop',ids,[left,right]);
 const start=()=>h.invoke('text-compare-review-start',ids,true);
 assert.deepEqual(await start(),{canceled:true});
 h.pick(left);await assert.rejects(start(),/三個不同/);
 h.pick(base);await assert.rejects(h.invoke('text-compare-review-start',[ids[0],{text:'text'}],true),/本機/);
 let session=await start();
 assert.equal(session.basePath,base);
 assert.deepEqual(session.destinations,[left,right]);
 const output=(action,choices=[{text:'中文\n'}])=>h.invoke('text-compare-review-output',session.token,action,{choices});
 await assert.rejects(output('base'),/無效/);
 await assert.rejects(output('save-as',[null]),/所有差異/);
 await assert.rejects(output('copy',[{text:'x'.repeat(65537)}]),/65,536/);
 h.saveAs(out);await output('save-as');assert.equal(fs.readFileSync(out,'utf8'),'a\n中文\n');
 h.confirm(async()=>({response:0}));assert.deepEqual(await output('right'),{canceled:true});
 h.confirm(async()=>{fs.writeFileSync(base,'external');return {response:1};});
 await assert.rejects(output('right'),/變更/);assert.deepEqual(fs.readFileSync(right),original);
 fs.writeFileSync(base,'a\nb\n');session=await start();
 fs.writeFileSync(left,'modified');await assert.rejects(output('copy'),/變更/);
 fs.writeFileSync(left,'a\nL\n');session=await start();
 h.confirm(async()=>({response:1}));
 const saved=await output('right');
 assert.deepEqual(fs.readFileSync(saved.backup),original);
 assert.deepEqual(fs.readFileSync(right),utf16('a\r\n中文\r\n'));
 assert.equal(fs.readFileSync(base,'utf8'),'a\nb\n');
 assert.equal(fs.readFileSync(left,'utf8'),'a\nL\n');
 await assert.rejects(output('right'),/失效/);
 const {FileCompare}=require('../src/file-compare-core');
 const restore=new FileCompare(h.profile);
 const copy=path.join(h.root,'backup-copy.sql');fs.copyFileSync(saved.backup,copy);
 await restore.setPair([copy,right]);const plan=await restore.compare();
 const row=restore.list(plan).rows[0];
 const choice=restore.decide({...plan,choice:'left',ids:[row.id]});
 assert.equal((await restore.apply((await restore.preview(choice)).token)).applied,1);
 assert.deepEqual(fs.readFileSync(right),original);
});

test('three-way UI suggests independent changes and requires resolution before preview',async()=>{
 const document=documentFromHTML(fs.readFileSync(path.join(__dirname,'../src/index.html'),'utf8'));
 const $=name=>document.getElementById('text-compare-'+name);
 const left='L\ncommon\nx\n',right='a\ncommon\ny\n';
 const {threeWay}=require('../src/text-compare-engine');
 mount(document,{textCompareAPI:{
  pick:async id=>({id,name:id,location:id}),compare:async()=>compare(left,right),
  startReview:async(ids,flag)=>{assert.equal(flag,true);return {token:'three',basePath:'base.sql',destinations:ids,result:threeWay('a\ncommon\nb\n',left,right)};}
 }});
 await $('pick-left').dispatch('click');await $('pick-right').dispatch('click');
 await $('three-start').dispatch('click');
 assert.match($('review-summary').textContent,/衝突 1.*未決 1/);
 assert.match($('review-active').textContent,/衝突/);
 assert.equal($('review-preview').disabled,true);
 await $('three-edit').dispatch('click');assert.equal($('three-base').value,'b\n');
 $('three-text').value='自訂\n';await $('three-select').dispatch('click');
 assert.equal($('review-preview').disabled,false);
 await $('review-preview').dispatch('click');
 assert.equal($('review-text').value,'L\ncommon\n自訂\n');
});

test('filtered comparison cannot enter an editor through Ctrl+E, line number or button',async()=>{
 const document=documentFromHTML(fs.readFileSync(path.join(__dirname,'../src/index.html'),'utf8'));
 const $=name=>document.getElementById('text-compare-'+name);
 mount(document,{textCompareAPI:{compare:async()=>compare('x\n\nkeep','y\nkeep',false,undefined,false,50000,{blank:true})}});
 for(const side of ['left','right'])await $('paste-mode-'+side).dispatch('click');
 await $('run').dispatch('click');
 assert.equal($('edit').disabled,true);
 await $('row-0').children[0].dispatch('dblclick');
 assert.equal($('editor').hidden,true);
 await $('page').dispatch('keydown',{key:'e',ctrlKey:true});
 assert.equal($('editor').hidden,true);
});
