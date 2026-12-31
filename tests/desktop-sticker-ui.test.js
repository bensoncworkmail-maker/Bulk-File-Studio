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
 let update,runTimer,fade,version=3;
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
  window,document,setTimeout:(task,ms)=>{if(ms===1700){fade=task;return 2;}runTimer=task;return 1;},clearTimeout:id=>{if(id===2)fade=null;else if(id===1)runTimer=null;}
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
 assert.ok($('draft-bar').classList.contains('active'));fade();assert.ok(!$('draft-bar').classList.contains('active'));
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

test('desktop attachment filtering keeps original index, revision, location and hidden columns private',async()=>{
 const document=documentFromHTML(fs.readFileSync(require.resolve('../src/log-sticker.html'),'utf8'));
 const $=id=>document.getElementById(id);
 const links=[{kind:'url',label:'project'},...Array.from({length:4},(_,i)=>({kind:'file',label:'sample-'+i,location:'hidden-path',ref:50+i}))];
 let keyboard;
 document.addEventListener=(event,fn)=>{if(event==='keydown')keyboard=fn;};
 const data={design:'v2211',heading:'工作',title:'核對',links,version:9,notes:'',fields:[],showAttachmentLocation:false,showAttachmentName:true};
 const calls=[];
 let render;
 const window={logSticker:{get:async()=>data,onChanged:f=>render=f,onError(){},openLink:async(...args)=>calls.push(args)}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../src/log-sticker-ui'),'utf8'),{window,document,setTimeout,clearTimeout});
 await Promise.resolve();
 const search=$('attachment-search');
 assert.equal($('attachment-tools').hidden,false);
 search.value='hidden-path';
 await search.dispatch('input');
 assert.equal($('attachment-empty').hidden,false);
 search.value='SAMPLE-3';
 await search.dispatch('input');
 assert.equal($('attachment-matches').textContent,'1 / 4');
 const rows=$('attachment-rows').children;
 assert.ok(rows[0].hidden&&!rows[3].hidden);
 await rows[3].querySelector('button').dispatch('click',{detail:0});
 assert.deepEqual(calls,[[4,53,'open','hidden-path']]);
 assert.equal($('links').children.length,1);
 render({...data,attachmentView:'icons'});
 assert.ok($('attachment-icons').children[0].hidden);
 await search.dispatch('keydown',{key:'Escape'});
 assert.equal($('attachment-matches').textContent,'4 / 4');
 render({...data,design:'improved'});
 assert.equal($('attachment-tools').hidden,true);
 keyboard({ctrlKey:true,key:'f',preventDefault(){}});
 assert.equal($('attachment-tools').hidden,false);
 await search.dispatch('keydown',{key:'Escape'});
 assert.equal($('attachment-tools').hidden,true);
 render({...data,design:'improved',links:[...links,...links.slice(1)]});
 assert.equal($('attachment-tools').hidden,true);
 assert.equal($('find-files'),null);
 keyboard({ctrlKey:true,key:'f',preventDefault(){}});
 assert.equal($('attachment-tools').hidden,false);
 assert.equal($('attachment-matches').textContent,'8 / 8');
 await search.dispatch('keydown',{key:'Escape'});
 assert.equal($('attachment-tools').hidden,true);
 render({...data,showAttachmentName:false});
 assert.equal($('attachment-tools').hidden,true);
});

test('UC01–40 attachment-only content uses one interactive preview, searchable display names and fresh refs',async()=>{
 const document=documentFromHTML(fs.readFileSync(require.resolve('../src/log-sticker.html'),'utf8'));
 const $=id=>document.getElementById(id);
 const image={kind:'draft-file',label:'aaabbbcc-ab12-4182-8420-bca32151ab32-000002.png',image:true,location:'not searchable',ref:'old'};
 const data={design:'improved',heading:'草稿筆記 · 簡報',title:'簡報',draft:{version:1,body:''},fields:[],notes:'',visit:'開啟草稿',
  showAttachmentName:true,showAttachmentLocation:false,attachmentView:'icons-preview',openClick:'single',
  links:[image,{kind:'draft-file',label:'附件資料夾',location:'not searchable',type:'folder',ref:'dir'}]};
 let render;
 const calls=[];
 const window={logSticker:{get:async()=>data,onChanged:f=>render=f,onError(){},openLink:async(...args)=>{
  calls.push(args);
  if(args[2]==='preview')throw Error('missing');
 }}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../src/log-sticker-ui'),'utf8'),{window,document,setTimeout,clearTimeout});
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal($('title').hidden,true);
 assert.equal($('draft-body').hidden,true);
 assert.equal($('content-source'),null);
 assert.equal($('attachment-icons').children.length,1);
 const figure=$('image-previews').children[0];
 assert.equal(figure.children[0].disabled,true);
 assert.equal(figure.children[1].textContent,'貼上的圖片 2.png');
 assert.equal(figure.textContent.includes('not searchable'),false);
 render({...data,links:[{...image,ref:'current'},data.links[1]]});
 await figure.children[1].dispatch('click',{detail:0});
 assert.deepEqual(calls.at(-1),[0,'current','open','not searchable']);
 const search=$('attachment-search');
 for(const [value,expected] of [['not searchable','0 / 2'],['aaabbbcc','0 / 2'],['圖片 2','1 / 2']]){
  search.value=value;await search.dispatch('input');
  assert.equal($('attachment-matches').textContent,expected);
 }
 await search.dispatch('keydown',{key:'Escape'});
 render({...data,attachmentView:'icons'});
 assert.equal($('image-previews').hidden,true);
 assert.equal($('attachment-icons').children.length,2);
 render({...data,design:'legacy'});
 assert.equal($('draft-body').hidden,false);
 assert.equal($('attachment-icons').children.length,2);
 assert.equal($('content-actions').hidden,true);
});
test('UC41–50 URL reader uses validated offsets, never sends arbitrary text and keeps raw editing',async()=>{
 const document=documentFromHTML(fs.readFileSync(require.resolve('../src/log-sticker.html'),'utf8'));
 const $=id=>document.getElementById(id);
 const body='https://example.com/a?x=2&b=3\nhttps://example.org/b';
 const data={design:'improved',heading:'網址',title:'網址',draft:{version:5,body},notes:'',fields:[],links:[]};
 const calls=[];let render;
 const window={webLinkModel:require('../src/web-link-model'),stickerContent:require('../src/sticker-content'),
  logSticker:{get:async()=>data,onChanged:f=>render=f,onError(){},
  draftLink:async(...args)=>calls.push(args)}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../src/log-sticker-ui'),'utf8'),{window,document,setTimeout,clearTimeout,URL});
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal($('draft-reader').hidden,true);
 assert.equal($('draft-mode').hidden,true);
 assert.equal($('draft-body').value,body);
 assert.equal($('draft-body').hidden,false);
 render({...data,display:{compact:true,styles:[]}});
 assert.equal($('draft-reader').hidden,false);
 const buttons=$('draft-reader').querySelectorAll('button');
 assert.equal(buttons.length,2);
 assert.equal(buttons[0].title,'https://example.com/a?x=2&b=3');
 await buttons[1].dispatch('click');
 assert.deepEqual(calls,[[5,1,'open',undefined]]);
 render(data);
 assert.equal($('draft-body').value,body);
 assert.equal($('draft-reader').hidden,true);
 render({...data,draft:{version:6,body:'javascript:fake\nhttps://user:pass@example.org'}});
 assert.equal($('draft-reader').hidden,true);
 assert.equal($('draft-body').hidden,false);
 assert.equal(calls.length,1);
});
