'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {documentFromHTML}=require('./helpers/dom');

test('sticker title toggles repeatedly at the same point, drags from the header and routes attachment cells',async()=>{
 const document=documentFromHTML(fs.readFileSync(require.resolve('../src/log-sticker.html'),'utf8'));
 let collapsed=false,updates;
 const menuPoints=[];
 const data={heading:'客戶 · 案件',title:'案件',links:[{kind:'file',label:'圖片.png',location:'C:/測試'},{kind:'url',label:'相關網址'}],version:12,fields:[],notes:'內容',visit:'在工作區開啟',background:'#ffffff',foreground:'#171717'};
 const actions=[],window={logSticker:{
  menu:async point=>menuPoints.push([point.x,point.y]),get:async()=>({...data,collapsed}),toggle:async()=>({...data,collapsed:collapsed=!collapsed}),drag:async(...input)=>actions.push(input),
  onChanged:callback=>updates=callback,onError:()=>{},visit:async()=>actions.push(['visit']),locate:async()=>{},close:async()=>{},
  openLink:async(...input)=>actions.push(input)
 }};
 vm.runInNewContext(fs.readFileSync(require.resolve('../src/log-sticker-ui'),'utf8'),{window,document,setTimeout,clearTimeout});
 await Promise.resolve();
 const heading=document.getElementById('heading'),body=document.getElementById('record');
 assert.equal(heading.textContent,'客戶 · 案件');
 assert.equal(document.getElementById('draft-editor').hidden,true);
 assert.equal(document.getElementById('toggle'),null);
 await heading.dispatch('click');assert.equal(body.hidden,false);
 const header=document.getElementById('sticker-header'),grip=document.getElementById('sticker-grip');
 assert.equal(grip.hidden,true);
 await header.dispatch('contextmenu',{clientX:14,clientY:16});
 heading.getBoundingClientRect=()=>({left:8,bottom:32});
 await heading.dispatch('keydown',{key:'F10',shiftKey:true});
 assert.deepEqual(menuPoints,[[14,16],[8,32]]);
 assert.equal(body.hidden,false);
 const click={target:grip,button:0,pointerId:3,screenX:125,screenY:210};
 for(const [time,expected] of [[10,true],[450,false],[1300,true],[1710,false]]){
  await header.dispatch('pointerdown',{...click,timeStamp:time});
  await header.dispatch('pointerup',{...click,type:'pointerup',timeStamp:time+10});
  await header.dispatch('pointerdown',{...click,target:heading,timeStamp:time+120});
  await header.dispatch('pointerup',{...click,target:heading,type:'pointerup',timeStamp:time+130});
  assert.equal(body.hidden,expected);
  await header.dispatch('dblclick',{...click,timeStamp:time+131});
  assert.equal(body.hidden,expected);
 }
 await header.dispatch('dblclick',{target:document.getElementById('close')});assert.equal(body.hidden,false);
 await heading.dispatch('keydown',{key:'Enter'});assert.equal(body.hidden,true);
 await heading.dispatch('keydown',{key:' '});assert.equal(body.hidden,false);
 const [name,location]=document.getElementById('attachment-rows').querySelectorAll('td');
 await name.querySelector('button').dispatch('click',{detail:1});
 await name.dispatch('dblclick');await location.dispatch('dblclick');
 await location.querySelector('button').dispatch('click',{detail:0});
 await document.getElementById('links').querySelector('button').dispatch('click');
 await document.getElementById('title').querySelector('button').dispatch('click');
 assert.deepEqual(actions,[[0,12,'open','C:/測試'],[0,12,'show','C:/測試'],[0,12,'show','C:/測試'],[1,12],['visit']]);
 updates({...data,collapsed:false,showGrip:true});
 assert.equal(grip.hidden,false);
 updates({...data,heading:'更新內容',collapsed:false,showGrip:false,headerAtBottom:true});
 assert.equal(heading.textContent,'更新內容');assert.equal(grip.hidden,true);
 assert.equal(document.body.classList.contains('header-at-bottom'),true);
 const start={target:heading,button:0,pointerId:3,screenX:200,screenY:100};
 await header.dispatch('pointerdown',start);
 await header.dispatch('pointermove',{...start,screenX:202});
 assert.equal(actions.length,5);
 await header.dispatch('pointermove',{...start,screenX:240,screenY:120});
 await header.dispatch('pointerup',{...start,type:'pointerup',screenX:250,screenY:120,timeStamp:2500});
 await header.dispatch('dblclick',{...click,timeStamp:2501});
 await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(actions.slice(5),[['start'],['move',50,20],['end']]);
 assert.equal(body.hidden,false);
});

test('sticker settings save both sizes and grip while retaining header fields across tables',async()=>{
 const document=documentFromHTML(fs.readFileSync(require.resolve('../src/index.html'),'utf8'));
 const $=id=>document.getElementById('sticker-settings-'+id);
 const {settings}=require('../src/desktop-sticker-model'),preferences=settings();
 assert.equal(preferences.showGrip,false);
 assert.equal(preferences.showAttachmentHint,false);
 assert.equal(preferences.startupVisibility,'visible');assert.equal(preferences.imageOpen,'external');
 assert.equal(preferences.openClick,'single');assert.equal(preferences.locationClick,'single');
 assert.equal(settings({showGrip:true}).showGrip,true);
 const options=[
  {id:'logs',name:'紀錄',group:'客戶',itemFields:[{id:'title',label:'紀錄標題'},{id:'date',label:'日期'}],masterFields:[{id:'title',label:'紀錄標題'},{id:'code',label:'客戶代號'}]},
  {id:'projects',name:'專案',group:'',itemFields:[{id:'title',label:'紀錄標題'}],masterFields:[]}
 ];
 let saved;
 const window={
  stickersAPI:{get:async()=>({preferences,tables:options,counts:{records:0,files:0,visible:0}}),onChanged:()=>{}},
  workspaceAPI:{onChanged:()=>{}},
  desktopAPI:{configure:async patch=>{saved=patch.desktopStickers;return {settings:patch};},onChanged:()=>{}}
 };
 vm.runInNewContext(fs.readFileSync(require.resolve('../src/sticker-settings.js'),'utf8'),{window,document,structuredClone});
 window.stickerSettingsUI.init();await new Promise(resolve=>setImmediate(resolve));
 assert.equal($('table').value,'logs');
 $('master').value='code';await $('master').dispatch('change');
 $('item').value='date';await $('item').dispatch('change');
 $('table').value='projects';await $('table').dispatch('change');
 assert.equal($('master').disabled,true);
 $('table').value='logs';await $('table').dispatch('change');
 assert.equal($('item').value,'date');assert.equal($('master').value,'code');
 $('header-color').value='#20304a';$('opacity').value='70';$('open-click').value='single';$('location-click').value='double';
 $('startup').value='visible';
 $('image-open').value='internal';
 assert.equal($('show-type').value,'type-and-name');
 assert.ok($('attachment-view').querySelector('option[value=icons-preview]'));
 $('attachment-view').value='icons-preview';$('show-type').value='name-only';
 $('attachment-name').checked=false;$('attachment-location').checked=false;
 $('menu-copy-path').checked=false;
 $('color').value='#fafafa';$('tracking').checked=false;$('grip').checked=false;$('attachment-hint').checked=true;
 $('width').value='420';$('height').value='350';$('collapsedWidth').value='220';$('collapsedHeight').value='44';
 await $('form').dispatch('submit');
 assert.equal(JSON.stringify(saved.headers.logs),JSON.stringify({master:'code',item:'date'}));
 assert.equal(saved.headerBackground,'#20304a');assert.equal(saved.opacity,70);
 assert.equal(saved.startupVisibility,'visible');
 assert.equal(saved.imageOpen,'internal');
 assert.equal(saved.openClick,'single');assert.equal(saved.locationClick,'double');
 assert.equal(saved.showAttachmentHint,true);
 assert.equal(saved.showStickerType,false);
 assert.equal($('show-type').value,'name-only');
 assert.equal(settings({attachmentView:saved.attachmentView},true).attachmentView,'icons-preview');
 assert.equal($('attachment-view').value,'icons-preview');
 assert.equal(saved.showAttachmentName,false);assert.equal(saved.showAttachmentLocation,false);
 assert.equal(saved.attachmentMenu['copy-path'],false);assert.equal(saved.attachmentMenu.open,true);
 assert.equal(saved.background,'#fafafa');assert.equal(saved.showGrip,false);
 assert.deepEqual({...saved.size},{width:420,height:350,collapsedWidth:220,collapsedHeight:44});
 assert.equal(window.stickerSettingsUI.enabled('tracking'),false);
});


test('sticker attachment gestures are independent and a double click does not open twice in single mode',async()=>{
 const document=documentFromHTML(fs.readFileSync(require.resolve('../src/log-sticker.html'),'utf8'));
 const $=id=>document.getElementById(id),actions=[];
 const data={heading:'草稿',title:'草稿',links:[{kind:'file',label:'圖.png',location:'資料夾'}],
  version:1,fields:[],notes:'',openClick:'single',locationClick:'double'};
 const window={logSticker:{get:async()=>data,onChanged(){},onError(){},openLink:async(...args)=>actions.push(args)}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../src/log-sticker-ui'),'utf8'),{window,document,setTimeout,clearTimeout});
 await Promise.resolve();
 const [name,location]=$('attachment-rows').querySelectorAll('td');
 await name.dispatch('click',{detail:1});await name.dispatch('click',{detail:2});await name.dispatch('dblclick');
 await location.dispatch('click',{detail:1});await location.dispatch('dblclick');
 await name.querySelector('button').dispatch('click',{detail:0});
 assert.deepEqual(actions.map(([, ,action])=>action),['open','show','open']);
 assert.match($('attachment-hint').textContent,/單擊名稱開啟，雙擊位置/);
});


test('draft sticker saves inline after typing, flushes on blur, and preserves text when another window made changes',async()=>{
 const document=documentFromHTML(fs.readFileSync(require.resolve('../src/log-sticker.html'),'utf8'));
 const $=id=>document.getElementById(id),full='完整正文'.repeat(3500),calls=[];
 const idle=()=>new Promise(setImmediate);
 let update,runTimer,version=3;
 let latest={kind:'draft',heading:'草稿',title:'草稿',notes:'清單項目',fields:[],links:[],draft:{body:full,version,maxLength:null}};
 const window={confirm:()=>true,logSticker:{
  get:async()=>latest,readDraft:async()=>latest.draft,onChanged:callback=>update=callback,onError(){},
  saveDraft:async(expected,body)=>{
   calls.push({expected,body});
   if(expected!==version)throw Error('草稿已變更，請重新開啟');
   return latest={...latest,draft:{...latest.draft,body,version:++version}};
  }
 }};
 vm.runInNewContext(fs.readFileSync(require.resolve('../src/log-sticker-ui'),'utf8'),{
  window,document,setTimeout:task=>{runTimer=task;return 1;},clearTimeout:()=>{runTimer=null;}
 });
 await idle();
 assert.equal($('edit-draft'),null);
 assert.equal($('draft-editor').hidden,false);
 assert.equal($('save-draft'),null);
 const body=$('draft-body');
 assert.equal(body.value,full);
 body.value='尚未儲存';
 await body.dispatch('input');
 assert.deepEqual(calls,[]);
 version++;
 latest={...latest,draft:{...latest.draft,body:'其他視窗更新',version}};
 update(latest);
 assert.equal(body.value,'尚未儲存');
 runTimer();await idle();
 assert.equal(body.value,'尚未儲存');
 assert.match($('draft-status').textContent,/另一個視窗更新/);
 await $('recover-draft').dispatch('click');
 assert.equal(body.value,'其他視窗更新');
 await body.dispatch('compositionstart');
 body.value='新內容';
 await body.dispatch('input');
 assert.equal(runTimer,null);
 await body.dispatch('compositionend');
 assert.equal(typeof runTimer,'function');
 await body.dispatch('blur');await idle();
 assert.deepEqual(calls,[{expected:3,body:'尚未儲存'},{expected:4,body:'新內容'}]);
 assert.equal(runTimer,null);
 assert.equal(body.value,'新內容');
 assert.equal($('draft-status').textContent,'已自動儲存');
 assert.equal($('notes').textContent,'清單項目');
});

test('draft sticker flushes text before attaching a drop or a pasted PNG',async()=>{
 const document=documentFromHTML(fs.readFileSync(require.resolve('../src/log-sticker.html'),'utf8'));
 const $=id=>document.getElementById(id),events={},calls=[];
 let update,version=1;
 let data={heading:'Draft',title:'Draft',fields:[],notes:'',links:[],draft:{version,body:'Before',maxLength:null}};
 const window={addEventListener:(kind,listener)=>events[kind]=listener,logSticker:{
  get:async()=>data,onChanged:callback=>update=callback,onError(){},
  saveDraft:async(expected,body)=>{
   calls.push(['save',expected,body]);return data={...data,draft:{...data.draft,version:++version,body}};
  },
  pathForFile:file=>file.path,
  attachDraft:async(expected,paths)=>{
   calls.push(['attach',expected,Array.from(paths)]);return data={...data,draft:{...data.draft,version:++version}};
  },
  pasteDraft:async(expected,bytes)=>{
   calls.push(['paste',expected,Array.from(bytes)]);return data={...data,draft:{...data.draft,version:++version}};
  }
 }};
 vm.runInNewContext(fs.readFileSync(require.resolve('../src/log-sticker-ui'),'utf8'),{window,document,setTimeout,clearTimeout});
 await new Promise(setImmediate);
 $('draft-body').value='Updated';
 await $('draft-body').dispatch('input');
 const transfer={types:['Files'],files:[{path:'/file'},{path:'/folder'}]};
 events.drop({dataTransfer:transfer,preventDefault(){}});
 transfer.files=[];
 await new Promise(setImmediate);
 assert.deepEqual(calls,[['save',1,'Updated'],['attach',2,['/file','/folder']]]);
 const clipboardData={items:[{kind:'file',type:'image/png',getAsFile:()=>({size:3,arrayBuffer:async()=>Uint8Array.of(1,2,3).buffer})}]};
 events.paste({clipboardData,preventDefault(){}});
 await new Promise(setImmediate);
 assert.deepEqual(calls.at(-1),['paste',3,[1,2,3]]);
 assert.equal($('draft-body').value,'Updated');
 update({...data,collapsed:true});
 events.paste({clipboardData,preventDefault(){}});
 await new Promise(setImmediate);
 assert.equal(calls.length,3);
});

test('sticker thumbnails reflect the configured opening mode and attachments expose both actions',async()=>{
 const document=documentFromHTML(fs.readFileSync(require.resolve('../src/log-sticker.html'),'utf8'));
 const $=id=>document.getElementById(id),calls=[];
 const data={heading:'圖片',title:'圖片',fields:[],notes:'',
  links:[{kind:'file',label:'圖.png',location:'C:/圖',image:true}],version:1,openClick:'single',locationClick:'single',imageOpen:'external'};
 let update;
 const window={logSticker:{get:async()=>data,onChanged:callback=>update=callback,onError(){},
  openLink:async(...args)=>{calls.push(args);return 'data:image/png;base64,AA==';}
 }};
 vm.runInNewContext(fs.readFileSync(require.resolve('../src/log-sticker-ui'),'utf8'),{window,document,setTimeout,clearTimeout});
 await new Promise(setImmediate);
 const preview=$('image-previews'),sections=$('record').children;
 assert.equal($('attachment-hint').hidden,true);
 assert.ok(sections.indexOf(preview)<sections.indexOf($('attachments')));
 assert.equal(preview.hidden,false);
 assert.equal(preview.querySelector('img').src,'data:image/png;base64,AA==');
 assert.deepEqual(calls,[[0,1,'preview','C:/圖']]);
 const thumbnail=preview.querySelector('button');
 assert.equal(thumbnail.title,'以系統預設應用程式開啟');
 const [name,location]=$('attachment-rows').querySelectorAll('button');
 assert.equal(name.getAttribute('aria-label'),'開啟圖片 圖.png');
 assert.equal(name.parentElement.className,'sticker-attachment-name');
 assert.equal(name.parentElement.querySelector('.sticker-attachment-type').textContent,'圖片');
 assert.equal(location.getAttribute('aria-label'),'在檔案總管定位 C:/圖');
 assert.equal($('attachment-count').textContent,'1');
 update({...data,version:2,showAttachmentHint:true});
 assert.equal($('attachment-hint').hidden,false);
 assert.equal(preview.querySelector('button'),thumbnail);
 await thumbnail.dispatch('click');
 assert.deepEqual(calls,[[0,1,'preview','C:/圖'],[0,2,'enlarge','C:/圖']]);
 update({...data,imageOpen:'internal'});
 assert.equal(preview.querySelector('button').title,'在程式內放大');
 update({...data,collapsed:true});
 assert.equal(preview.hidden,true);
});

test('sticker attachment visibility and compact icons keep menu access and leave URL links available',async()=>{
 const document=documentFromHTML(fs.readFileSync(require.resolve('../src/log-sticker.html'),'utf8'));
 const $=id=>document.getElementById(id),calls=[];
 const data={title:'標籤',heading:'標籤',fields:[],notes:'',openClick:'single',locationClick:'single',
  version:1,attachmentMenuEnabled:true,links:[{kind:'file',label:'圖.png',location:'C:/測試',image:true},
   {kind:'file',label:'文件',location:'C:/測試',type:'folder'},{kind:'url',label:'相關網址'}]};
 let update;
 const window={logSticker:{get:async()=>data,onChanged:callback=>update=callback,onError(){},
  openLink:async(...args)=>{calls.push(args);return 'data:image/png;base64,AA==';},attachmentMenu:async(index,version,location,{x,y})=>calls.push(['menu',index,version,location,x,y])
 }};
 vm.runInNewContext(fs.readFileSync(require.resolve('../src/log-sticker-ui'),'utf8'),{window,document,setTimeout,clearTimeout});
 await new Promise(setImmediate);
 update({...data,showAttachmentName:false});
 assert.equal($('attachment-name-column').hidden,true);
 assert.equal($('attachment-location-column').hidden,false);
 assert.equal($('attachment-rows').children[0].children.length,1);
 assert.equal($('image-previews').querySelector('figcaption'),null);
 update({...data,showAttachmentLocation:false});
 assert.equal($('attachment-name-column').hidden,false);
 assert.equal($('attachment-location-column').hidden,true);
 update({...data,showAttachmentName:false,showAttachmentLocation:false});
 assert.equal($('attachment-table').hidden,true);
 assert.equal($('image-previews').hidden,true);
 assert.equal($('links').hidden,false);
 const [image,folder]=$('attachment-icons').children;
 assert.equal(image.dataset.type,'圖片');assert.equal(folder.dataset.type,'資料夾');
 assert.equal(folder.textContent,'');
 assert.equal(folder.title,'文件');
 assert.equal(folder.getAttribute('aria-haspopup'),'menu');
 await image.dispatch('contextmenu',{button:2,clientX:8,clientY:9});
 folder.getBoundingClientRect=()=>({left:16,bottom:28});
 await folder.dispatch('keydown',{key:'F10',shiftKey:true});
 await folder.dispatch('click',{detail:1});
 assert.deepEqual(calls.slice(-3),[['menu',0,1,'C:/測試',8,9],['menu',1,1,'C:/測試',16,28],[1,1,'open','C:/測試']]);
 update({...data,attachmentView:'icons',attachmentMenuEnabled:false});
 assert.equal($('attachment-icons').hidden,false);
 const labeledIcons=$('attachment-icons').children;
 assert.equal(labeledIcons[0].getAttribute('aria-haspopup'),null);
 assert.equal(labeledIcons[0].querySelector('.sticker-icon-label').textContent,'圖.png');
 assert.equal(labeledIcons[1].querySelector('.sticker-icon-label').textContent,'文件');
 assert.equal(labeledIcons[1].title,'文件\nC:/測試');
 assert.equal($('image-previews').hidden,true);
 assert.equal($('attachment-count').textContent,'2');

 const hybrid={...data,attachmentView:'icons-preview',showAttachmentName:false,showAttachmentLocation:false,imageOpen:'internal'};
 update(hybrid);
 await new Promise(setImmediate);
 assert.equal($('attachment-table').hidden,true);
 assert.equal($('attachment-icons').hidden,false);
 assert.equal($('image-previews').hidden,false);
 assert.equal($('image-previews').querySelector('figcaption'),null);
 assert.equal($('attachment-icons').children[1].title,'文件');
 assert.equal($('attachment-count').textContent,'2');
 assert.deepEqual(calls.at(-1),[0,1,'preview','C:/測試']);
 const thumbnail=$('image-previews').querySelector('button');
 assert.equal(thumbnail.title,'在程式內放大');
 await thumbnail.dispatch('click');
 assert.deepEqual(calls.at(-1),[0,1,'enlarge','C:/測試']);

 update({...hybrid,collapsed:true});
 assert.equal($('image-previews').hidden,true);
 update({...hybrid,links:data.links.slice(1)});
 assert.equal($('image-previews').hidden,true);
 assert.equal($('attachment-icons').children.length,1);
});


test('workset sticker previews one record at a time, opens linked records, and labels verified folders',async()=>{
 const document=documentFromHTML(fs.readFileSync(require.resolve('../src/log-sticker.html'),'utf8'));
 const $=id=>document.getElementById(id),requests=[],opened=[],urls=[],locations=[];
 let publish;
 const data={kind:'workset',title:'testing',heading:'工作集 · testing',fields:[],notes:'',visit:'在工作集開啟',attachmentView:'icons',
  links:[{kind:'workset-favorite',label:'DB Zip',location:'/archive',type:'file',ref:'favorite-ref'},
   {kind:'workset-path',label:'Front_End',location:'/src',ref:'folder-ref'}],openClick:'single',
  worksetRecords:[{id:'first',title:'HR Dev Prod',available:true,version:1},{id:'next',title:'<b>Literal title</b>',available:true,version:1},
   {id:'missing',title:'紀錄已移除',available:false}]};
 const window={logSticker:{
  get:async()=>data,onChanged:callback=>publish=callback,onError:()=>{},
  worksetPathTypes:async()=>({'folder-ref':'folder'}),
  worksetRecordSummary:id=>new Promise(resolve=>requests.push({id,resolve})),
  openWorksetRecord:async id=>opened.push(id),
  openWorksetRecordUrl:async(...args)=>urls.push(args),
  openWorkset:async()=>({opened:2,skipped:1,recordOpened:true}),
  copyWorksetPaths:async()=>2,
  openLink:async(...args)=>locations.push(args)
 }};
 vm.runInNewContext(fs.readFileSync(require.resolve('../src/log-sticker-ui'),'utf8'),{window,document,setTimeout,clearTimeout});
 await Promise.resolve();await Promise.resolve();
 assert.equal($('heading').classList.contains('workset-heading'),false);
 assert.equal($('workset-records-count').textContent,'3');
 assert.equal($('attachment-icons').hidden,true);
 const groups=$('workset-attachment-groups');
 assert.deepEqual(groups.querySelectorAll('h3').map(item=>item.textContent),['收藏位置 · 1','直接路徑 · 1']);
 const [file,folder]=groups.querySelectorAll('button');
 assert.equal(file.dataset.type,'檔案');
 assert.equal(folder.dataset.type,'資料夾');
 await folder.dispatch('click',{detail:1});
 assert.deepEqual(locations,[[1,'folder-ref','open','/src']]);
 publish({...data,attachmentView:'table'});
 assert.equal(groups.querySelectorAll('table').length,2);
 assert.equal(groups.querySelectorAll('table')[1].getAttribute('aria-label'),'直接路徑');
 await $('workset-open-batch').dispatch('click');
 assert.match($('workset-action-status').textContent,/已開啟 2 個位置、1 筆紀錄，略過 1 個位置/);
 await $('workset-copy-paths').dispatch('click');
 assert.match($('workset-action-status').textContent,/已複製 2 個路徑/);
 assert.equal(requests.length,0);
 const list=$('workset-record-list'),[first,next]=list.querySelectorAll('.workset-record-toggle');
 assert.equal(list.children[2].querySelectorAll('button').length,0);
 const panes=list.querySelectorAll('.workset-record-preview');
 const pending=first.dispatch('click'),latest=next.dispatch('click');
 assert.equal(first.getAttribute('aria-expanded'),'false');
 assert.equal(next.getAttribute('aria-expanded'),'true');
 requests[1].resolve({sheet:'工作表',fields:[{label:'代號',value:'<em>字面文字</em>'},
  {label:'連結',value:'example.test',link:{fieldId:'web',ref:'current-url'}}]});await latest;
 requests[0].resolve({sheet:'過時回應',fields:[]});await pending;
 assert.equal(panes[0].hidden,true);assert.doesNotMatch(panes[0].textContent,/過時回應/);
 assert.equal(panes[1].hidden,false);assert.match(panes[1].textContent,/<em>字面文字<\/em>/);
 assert.equal(panes[1].querySelectorAll('em').length,0);
 await panes[1].querySelector('.workset-record-url').dispatch('click');
 assert.deepEqual(urls,[['next','web','current-url']]);
 await list.querySelectorAll('.workset-record-open')[1].dispatch('click');
 assert.deepEqual(opened,['next']);
 next.focus();
 publish({...data,worksetRecords:data.worksetRecords.map(item=>item.id==='next'?{...item,version:2}:item)});
 assert.equal(requests[2].id,'next');
 const current=list.querySelectorAll('.workset-record-toggle')[1];
 assert.equal(document.activeElement,current);
 await current.dispatch('click');assert.equal(current.getAttribute('aria-expanded'),'false');
 requests[2].resolve({sheet:'更新後表格',fields:[]});await Promise.resolve();
 assert.equal(list.querySelectorAll('.workset-record-preview')[1].hidden,true);
 publish({...data,collapsed:true});
 assert.equal($('heading').classList.contains('workset-heading'),false);assert.equal($('record').hidden,true);
});
