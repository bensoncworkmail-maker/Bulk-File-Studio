'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto'),M=require('../src/notes-model'),{documentFromHTML}=require('./helpers/dom');
const flush=async()=>{for(let i=0;i<5;i++)await new Promise(setImmediate);};
test('reminder overlay defers while editing and saves one schedule without replacing an existing draft',async()=>{const document=documentFromHTML(fs.readFileSync(require.resolve('../src/index.html'),'utf8')),$=id=>document.getElementById(id),doc=M.template(()=>crypto.randomUUID(),'2026-11-02'),id=crypto.randomUUID();doc.records.push({id,sheetId:doc.sheets[0].id,title:'<script>Client</script>',deletedAt:null});let idle=false,openRequested,tick,reads=0,saves=[];const api={canPresent:async()=>true,list:async()=>({items:[]}),onChanged(){},onOpen:fn=>openRequested=fn,save:async input=>{saves.push(input);return {items:[],savedId:'saved'};}};const window={remindersAPI:api,notesModel:M,notesUI:{canLeave:()=>idle},desktopAPI:{get:async()=>({reminderSnoozeMinutes:10,reminderDelivery:'overlay',remindersEnabled:true})},workspaceAPI:{get:async()=>{reads++;return {document:doc};}}};vm.runInNewContext(fs.readFileSync(require.resolve('../src/record-reminders-ui'),'utf8'),{window,document,setInterval:fn=>{tick=fn;}});await flush();openRequested(id);await flush();assert.equal(reads,0);assert.equal($('record-reminders-dialog').open,false);idle=true;tick();await flush();assert.equal($('record-reminders-dialog').open,true);assert.equal($('record-reminder-record').value,id);$('record-reminder-at').value='2026-12-01T10:00';$('record-reminder-repeat').value='none';$('record-reminder-delivery').value='default';await Promise.all([$('record-reminder-form').dispatch('submit'),$('record-reminder-form').dispatch('submit')]);assert.equal(saves.length,1);assert.equal($('record-reminders-dialog').open,false);
 await $('record-reminder-form').dispatch('submit');
 assert.equal(saves.length,1,'a closed editor cannot submit again');
 assert.equal($('record-reminder-status').textContent,'提醒已儲存。');
 api.list=async()=>({items:[{...saves[0],id:'saved',available:true,status:'pending',title:'Client',sheet:'客戶'}]});
 await window.recordRemindersUI.open();
 await $('cr-detail').querySelector('.cr-bottom').querySelector('button').dispatch('click');
 await $('record-reminder-form').dispatch('submit');
 assert.equal(saves.length,2);
 assert.equal(saves.at(-1).id,'saved');});

test('schedule manager initially lists all assigned reminders and filters pending, fired and unavailable records',async()=>{
 const document=documentFromHTML(fs.readFileSync(require.resolve('../src/index.html'),'utf8')),$=id=>document.getElementById(id),doc=M.template(()=>crypto.randomUUID(),'2026-11-02'),id=crypto.randomUUID();doc.records.push({id,sheetId:doc.sheets[0].id,title:'Client',deletedAt:null});const items=[{id:'a',recordId:id,title:'Future',sheet:'Clients',at:'2027-01-01T10:00:00Z',status:'pending',available:true,repeat:'none',delivery:'default'},{id:'b',recordId:id,title:'Due',sheet:'Clients',at:'2026-01-01T10:00:00Z',status:'fired',available:true,repeat:'daily',delivery:'attention'},{id:'c',recordId:'missing',title:'Recycled',sheet:'Clients',at:'2027-01-01T10:00:00Z',status:'pending',available:false,repeat:'none',delivery:'default'}];const window={remindersAPI:{canPresent:async()=>true,list:async()=>({items}),onChanged(){}},notesModel:M,notesUI:{canLeave:()=>true},desktopAPI:{get:async()=>({reminderSnoozeMinutes:10,reminderDelivery:'notification',remindersEnabled:true})},workspaceAPI:{get:async()=>({document:doc})}};vm.runInNewContext(fs.readFileSync(require.resolve('../src/record-reminders-ui'),'utf8'),{window,document,setInterval(){}});await flush();await window.recordRemindersUI.open();assert.equal($('record-reminder-editor').open,false);assert.equal($('record-reminders-list').children.length,3);assert.match($('record-reminders-summary').textContent,/共 3/);$('record-reminders-filter').value='pending';await $('record-reminders-filter').dispatch('change');assert.equal($('record-reminders-list').children.length,1);assert.match($('record-reminders-list').textContent,/Future/);$('record-reminders-filter').value='unavailable';await $('record-reminders-filter').dispatch('change');assert.match($('record-reminders-list').textContent,/Recycled/);$('record-reminders-dialog').close();await window.recordRemindersUI.open(id);assert.equal($('record-reminder-editor').open,true);assert.equal($('record-reminders-filter').value,'all');
});

test('reminder editor previews selected remarks and preserves custom content when saving',async()=>{
 const document=documentFromHTML(fs.readFileSync(require.resolve('../src/index.html'),'utf8')),$=id=>document.getElementById(id),doc=M.template(()=>crypto.randomUUID(),'2026-11-03'),id=crypto.randomUUID(),field={id:crypto.randomUUID(),label:'備註',type:'longtext'};doc.sheets[0].fields.push(field);doc.records.push({id,sheetId:doc.sheets[0].id,title:'Client',notes:'筆記文字',values:{[field.id]:'<b>備註文字</b>'},deletedAt:null});let saved;const window={remindersAPI:{canPresent:async()=>true,list:async()=>({items:[]}),save:async input=>{saved=input;return {items:[],savedId:'x'};},onChanged(){}},notesModel:M,notesUI:{canLeave:()=>true},desktopAPI:{get:async()=>({reminderSnoozeMinutes:10})},workspaceAPI:{get:async()=>({document:doc})}};vm.runInNewContext(fs.readFileSync(require.resolve('../src/record-reminders-ui'),'utf8'),{window,document,setInterval(){}});await flush();await window.recordRemindersUI.open(id);$('record-reminder-message').value='請回覆';await $('record-reminder-message').dispatch('input');$('record-reminder-include-notes').checked=true;await $('record-reminder-include-notes').dispatch('change');const labels=$('record-reminder-fields').querySelectorAll('label'),check=labels.find(label=>label.textContent==='備註').querySelector('input');check.checked=true;await $('record-reminder-fields').dispatch('change');assert.match($('record-reminder-message-preview').textContent,/請回覆\n筆記：筆記文字\n備註：<b>備註文字<\/b>/);await $('record-reminder-form').dispatch('submit');assert.equal(saved.message,'請回覆');assert.equal(saved.includeNotes,true);assert.deepEqual([...saved.fieldIds],[field.id]);
});

test('reminder quick actions ignore stale schedules and are single-flight while awaiting the service',async()=>{
 const document=documentFromHTML(fs.readFileSync(require.resolve('../src/index.html'),'utf8'));
 const item={id:'item1',available:true,title:'報價',sheet:'客戶',status:'pending',repeat:'daily',at:'2027-01-21T14:00:00Z'};
 let active=item,count=0,message='';
 const api={list:async()=>({items:[active]}),onChanged(){},canPresent:async()=>true,snooze:async(id,n)=>{count++;assert.equal(n,15);return {items:[active]}}};
 const window={remindersAPI:api,desktopAPI:{get:async()=>({})}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../src/record-reminders-ui'),'utf8'),{window,document,setInterval(){}});
 await flush();
 const perform=()=>window.recordRemindersUI.perform(item,'snooze',15,s=>message=s);
 await Promise.all([perform(),perform()]);assert.equal(count,1);
 active={...item,at:'2027-01-22T14:00:00Z'};
 await perform();assert.equal(count,1);assert.match(message,/已變更/);
 api.canPresent=async()=>false;
 await perform();assert.equal(count,1);assert.match(message,/稍後/);
});

async function composer(items=[]){
 const document=documentFromHTML(fs.readFileSync(require.resolve('../src/index.html'),'utf8'));
 const $=id=>document.getElementById(id);
 const doc=M.template(()=>crypto.randomUUID(),'2026-11-03');
 const saves=[];
 const make=(title,deletedAt=null)=>({id:crypto.randomUUID(),title,sheetId:doc.sheets[0].id,notes:'內部筆記',values:{},deletedAt});
 doc.records=[make('重名'),make('重名'),make('<b>資料</b>'),make('已回收','2026-01-01')];
 let change;
 const window={
   confirm:()=>false,notesModel:M,desktopAPI:{get:async()=>({})},workspaceAPI:{get:async()=>({document:doc})},
   remindersAPI:{list:async()=>({items}),canPresent:async()=>true,onChanged:fn=>change=fn,
    save:async payload=>{saves.push(payload);return {items,savedId:payload.id||'saved'}}}
 };
 vm.runInNewContext(fs.readFileSync(require.resolve('../src/record-reminders-ui'),'utf8'),{window,document,setInterval(){}});
 await flush();
 return {$,doc,change,saves,window,open:window.recordRemindersUI.open};
}

test('unassigned composer requires an explicit live target and never reuses a stale ID, note or field selection',async()=>{
 const {$,doc,saves,open}=await composer();
 await open(undefined,false,{newItem:true,date:'2099-12-25'});
 const modal=$('record-reminders-dialog'),form=$('record-reminder-form'),search=$('record-reminder-search'),key=$('record-reminder-record');
 assert.equal(modal.dataset.mode,'new');
 assert.equal(key.value,'');
 assert.equal($('record-reminder-at').value,'2099-12-25T09:00');
 assert.equal($('cr-preview').open,false);
 await form.dispatch('submit');
 assert.equal(saves.length,0);
 const choices=$('cr-choices');
 assert.equal(choices.children.length,3);
 assert.notEqual(choices.children[0].textContent,choices.children[1].textContent);
 assert.equal(choices.querySelector('b'),null);
 await search.dispatch('keydown',{key:'Escape'});
 assert.equal(choices.hidden,true);
 assert.equal(modal.open,true);
 search.value='重名';
 await search.dispatch('input');
 await search.dispatch('keydown',{key:'Enter',isComposing:true});
 assert.equal(key.value,'');
 await search.dispatch('keydown',{key:'ArrowUp'});
 await search.dispatch('keydown',{key:'Enter'});
 assert.equal(key.value,doc.records[1].id);
 $('record-reminder-include-notes').checked=true;
 await $('record-reminder-include-notes').dispatch('change');
 assert.match($('record-reminder-message-preview').textContent,/內部筆記/);
 search.value='資料';
 await search.dispatch('input');
 assert.equal(key.value,'');
 assert.equal($('record-reminder-include-notes').checked,false);
 assert.doesNotMatch($('record-reminder-message-preview').textContent,/內部筆記/);
 await choices.children[0].dispatch('click');
 await form.dispatch('submit',{submitter:$('cr-save-more')});
 assert.equal(saves[0].recordId,doc.records[2].id);
 assert.equal(saves[0].includeNotes,false);
 assert.equal(modal.open,true);
 assert.equal(key.value,'');
});

test('past date is explained, cancel protects edits, and manager add restores the search and filter',async()=>{
 const {$,window,open}=await composer();
 const modal=$('record-reminders-dialog');
 await open(undefined,false,{newItem:true,date:'2002-11-10'});
 assert.equal($('cr-date-hint').hidden,false);
 assert.match($('cr-date-hint').textContent,/2002-11-10/);
 assert.ok(Date.parse($('record-reminder-at').value)>Date.now());
 await $('cr-time').children[0].dispatch('click');
 assert.equal($('cr-date-hint').hidden,true);
 await $('cr-back').dispatch('click');
 assert.equal(modal.open,true);
 window.confirm=()=>true;
 await $('cr-back').dispatch('click');
 assert.equal(modal.open,false);
 await open();
 $('record-reminders-query').value='報價';
 $('record-reminders-filter').value='pending';
 await $('record-reminders-add').dispatch('click');
 assert.equal(modal.dataset.mode,'new');
 await $('cr-back').dispatch('click');
 assert.equal(modal.dataset.mode,'manage');
 assert.equal($('record-reminders-query').value,'報價');
 assert.equal($('record-reminders-filter').value,'pending');
});

test('standalone reminder identity is read-only and concurrent edits cannot overwrite its contents',async()=>{
 const item={id:'a',recordId:null,standalone:{title:'草稿',body:'原文'},title:'草稿',sheet:'草稿提醒',at:'2099-01-01T08:00:00Z',status:'pending',available:true,repeat:'daily',delivery:'both',message:'確認'};
 const {$,change,saves,open}=await composer([item]);
 await open();
 await $('cr-detail').querySelector('.cr-bottom').querySelector('button').dispatch('click');
 assert.equal($('record-reminder-search').disabled,true);
 assert.equal($('cr-fields').hidden,true);
 assert.match($('record-reminder-message-preview').textContent,/原文/);
 change({items:[{...item,message:'已經修改'}]});
 await $('record-reminder-form').dispatch('submit');
 assert.equal(saves.length,0);
 assert.match($('record-reminder-status').textContent,/已變更/);
 change({items:[item]});
 await $('record-reminder-form').dispatch('submit');
 assert.equal(saves[0].recordId,null);
 assert.equal(saves[0].standalone.body,'原文');
});
