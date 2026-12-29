'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
const M=require('../src/quick-actions-model'),desktop=require('../src/desktop-state'),{documentFromHTML}=require('./helpers/dom');
const id=()=>crypto.randomUUID(),sheet=id(),parent=id(),master=id();
test('quick actions normalize a bounded whitelist, reject invalid targets and preserve order and disabled state',()=>{
 const a={id:id(),label:'  新增客戶 ',type:'new-record',sheetId:sheet,masterId:master,enabled:false,script:'bad',path:'bad'},b={id:id(),label:'匯入',type:'import-paths',tags:['工作',' WORK ','work'],useClipboard:true};
 const result=M.normalize([a,b],true);assert.equal(result[0].label,'新增客戶');assert.equal(result[0].enabled,false);assert.equal(result[0].script,undefined);assert.equal(result[0].path,undefined);assert.deepEqual(result[1].tags,['工作','work']);assert.equal(result[1].useClipboard,true);
 for(const invalid of [{...a,type:'run-command'},{...a,sheetId:'bad'},{...a,masterId:'bad'},{...a,enabled:'true'},{...b,tags:['x'.repeat(33)]},{...b,useClipboard:'true'}])assert.throws(()=>M.normalize([invalid],true));
 assert.throws(()=>M.normalize([a,a],true),/重複/);assert.throws(()=>M.normalize(Array(13).fill(a),true),/12/);assert.deepEqual(M.normalize([a,{id:'bad'},b]),result);
 const settings=desktop.normalize({floatingShowQuickActions:false,floatingQuickActions:result});assert.deepEqual(settings.floatingQuickActions,result);assert.equal(settings.floatingShowQuickActions,false);assert.deepEqual(desktop.DEFAULTS.floatingQuickActions.map(row=>row.label),['文字片段','草稿筆記','日曆','提示詞','快捷新增']);
 assert.deepEqual(desktop.normalize({floatingQuickActions:[]}).floatingQuickActions,[]);
 assert.deepEqual(desktop.normalize().floatingQuickActions,desktop.DEFAULTS.floatingQuickActions);
});
async function settingsHarness(){
 const document=documentFromHTML(fs.readFileSync(require.resolve('../src/index.html'),'utf8')),writes=[],failures=[],options={sheets:[{id:sheet,name:'聯絡人',area:'客戶',parentSheetId:parent}],masters:[{id:master,sheetId:parent,title:'Acme'}]};let settings={floatingQuickActions:[]},changed;
 const window={globalShortcutModel:require('../src/global-shortcuts'),quickActionsModel:M,desktopAPI:{get:async()=>settings,quickActionOptions:async()=>options,configure:async patch=>{writes.push(patch);settings={...settings,...patch};changed?.({settings});return {settings};},onChanged:fn=>changed=fn}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../src/shortcut-controls'),'utf8'),{window,document});vm.runInNewContext(fs.readFileSync(require.resolve('../src/quick-actions-settings'),'utf8'),{window,document,crypto});window.quickActionsSettingsUI.init({showFailure:(...args)=>failures.push(args)});await new Promise(setImmediate);return {document,$:id=>document.getElementById(id),writes,failures,patch:patch=>{settings={...settings,...patch};changed({settings});},settings:()=>settings};
}
test('settings create targeted record and tagged clipboard actions, allow ordering and disabling, and preserve edits on validation failure',async()=>{
 const h=await settingsHarness();await h.$('quick-action-add').dispatch('click');h.$('quick-action-label').value='新增聯絡人';h.$('quick-action-master').value=master;await h.$('quick-action-save').dispatch('click');assert.equal(h.writes[0].floatingQuickActions[0].masterId,master);assert.equal(h.$('quick-action-editor').open,false);
 await h.$('quick-action-add').dispatch('click');h.$('quick-action-label').value='匯入合約';h.$('quick-action-type').value='import-paths';await h.$('quick-action-type').dispatch('change');assert.equal(h.$('quick-action-table-fields').hidden,true);h.$('quick-action-tags').value='合約，客戶';h.$('quick-action-clipboard').checked=true;await h.$('quick-action-save').dispatch('click');assert.deepEqual(h.settings().floatingQuickActions[1].tags,['合約','客戶']);assert.equal(h.settings().floatingQuickActions[1].useClipboard,true);
 const list=h.$('quick-action-list');await list.children[1].children[3].dispatch('click');assert.equal(h.settings().floatingQuickActions[0].label,'匯入合約');const check=list.children[0].children[0];check.checked=false;await check.dispatch('change');assert.equal(h.settings().floatingQuickActions[0].enabled,false);
 await list.children[0].children[2].dispatch('click');h.$('quick-action-label').value='';await h.$('quick-action-save').dispatch('click');assert.equal(h.failures.length,1);assert.equal(h.$('quick-action-editor').open,true);assert.equal(h.settings().floatingQuickActions[0].label,'匯入合約');
});
test('queued link capture prefills tags and text without creating bookmarks before preview and confirmation',async()=>{
 const document=documentFromHTML(fs.readFileSync(require.resolve('../src/index.html'),'utf8')),timers=[],calls=[],$=id=>document.getElementById(id);const window={favoritesAPI:{previewImport:async(...args)=>{calls.push(['preview',...args]);return {token:'verified',counts:{new:1,existing:0,error:0,duplicate:0},rows:[]};},importPaths:async(...args)=>{calls.push(['commit',...args]);return {added:1,existing:0,skipped:0,duplicates:0,issues:[]};}}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../src/path-import'),'utf8'),{window,document,setTimeout:fn=>timers.push(fn),clearTimeout(){}});window.pathImportUI.init({isBusy:()=>false,onImported:async()=>{},showToast(){},showFailure(){}});window.pathImportUI.queue({text:'C:\\Work\\contract.pdf',tags:['合約']});timers.shift()();assert.equal($('path-import-dialog').open,true);assert.equal($('path-import-text').value,'C:\\Work\\contract.pdf');assert.equal($('path-import-tags').value,'合約');assert.equal(calls.length,0);assert.equal($('btn-path-import-confirm').disabled,true);
 await $('btn-path-import-check').dispatch('click');assert.equal(calls[0][0],'preview');assert.equal($('btn-path-import-confirm').disabled,false);await $('btn-path-import-confirm').dispatch('click');assert.equal(calls[1][3],'verified');assert.equal($('path-import-dialog').open,false);
});

test('floating capture and drop preferences normalize, persist only configured targets and reset to safe defaults',()=>{
 const target=id(),input={floatingQuickMode:'main',floatingKeepAfterQuick:false,floatingDropMode:'records',floatingDropActionId:target},normalized=desktop.normalize(input);for(const [key,value] of Object.entries(input))assert.equal(normalized[key],value);const invalid=desktop.normalize({floatingQuickMode:'script',floatingDropMode:'delete',floatingDropActionId:'/private/file'});assert.equal(invalid.floatingQuickMode,'popup');assert.equal(invalid.floatingDropMode,'favorites');assert.equal(invalid.floatingDropActionId,'');assert.equal(invalid.floatingKeepAfterQuick,true);assert.equal(desktop.normalize({floatingShowNewMaster:true}).floatingShowNewMaster,undefined);const reset=require('../src/settings-catalog').resetPatch('native','floating',desktop.DEFAULTS);assert.equal(reset.floatingDropMode,'favorites');
 const exported=require('../src/settings-export').createSettingsExport({settings:{},rules:{}},input,'1.39.0');assert.equal(exported.desktop.floatingDropActionId,target);assert.equal(exported.desktop.floatingQuickMode,'main');assert.equal(exported.desktop.floatingDropMode,'records');assert.equal(JSON.stringify(exported).includes('/private/file'),false);
});

test('drop settings select compatible shortcuts even with their buttons hidden and persist the target separately from action definitions',async()=>{
 const h=await settingsHarness(),record={id:id(),type:'new-record',label:'客戶',sheetId:sheet,enabled:false},imports={id:id(),type:'import-paths',label:'合約',tags:['合約'],enabled:true};h.patch({floatingQuickActions:[record,imports],floatingDropMode:'records'});const select=h.$('quick-action-drop-target');assert.equal(select.disabled,false);assert.equal(select.children.length,2);assert.equal(select.children[1].value,record.id);select.value=record.id;await select.dispatch('change');assert.equal(h.writes.at(-1).floatingDropActionId,record.id);assert.equal(h.settings().floatingQuickActions.length,2);h.patch({floatingDropMode:'import'});assert.equal(select.children[1].value,imports.id);assert.match(select.children.at(-1).textContent,/用途不符/);h.patch({floatingDropMode:'ask'});assert.equal(select.disabled,true);
});

test('custom record forms validate field IDs, size, defaults and new safe shortcut types',()=>{const field=id(),entry={id:id(),type:'new-record',label:'Entry',sheetId:sheet,tags:['Work'],form:{columns:1,width:720,height:800,fieldOrder:[field],hiddenFields:[field],defaults:{[field]:'Preset'}}};const result=M.normalize([entry],true)[0];assert.equal(result.form.width,720);assert.equal(result.form.defaults[field],'Preset');assert.deepEqual(result.tags,['Work']);assert.throws(()=>M.normalize([{...entry,form:{hiddenFields:['not-an-id']}}],true),/欄位/);for(const type of ['share-check','share-publish'])assert.equal(M.normalize([{id:id(),type,label:type}],true)[0].type,type);assert.equal(M.normalize([{id:id(),type:'open-page',label:'Home',page:'home'}],true)[0].page,'home');assert.throws(()=>M.normalize([{id:id(),type:'open-page',label:'Bad',page:'https://example.com'}],true),/頁面/);});

test('tag overlays, path copying, search and reminders use a bounded action whitelist without table targets',async()=>{
 const h=await settingsHarness();for(const [type,label] of [['open-tag-menu','標籤清單'],['copy-tag-paths','複製路徑'],['open-search','搜尋'],['open-reminders','提醒']]){await h.$('quick-action-add').dispatch('click');h.$('quick-action-label').value=label;h.$('quick-action-type').value=type;await h.$('quick-action-type').dispatch('change');assert.equal(h.$('quick-action-table-fields').hidden,true);h.$('quick-action-tag').value='null';h.$('quick-action-query').value='contract';await h.$('quick-action-save').dispatch('click');assert.equal(h.$('quick-action-editor').open,false);}assert.equal(h.settings().floatingQuickActions.length,4);assert.equal(h.settings().floatingQuickActions[0].tag,null);assert.equal(h.settings().floatingQuickActions[2].query,'contract');assert.equal(h.settings().floatingQuickActions[3].sheetId,undefined);assert.throws(()=>M.normalize([{id:id(),label:'bad',type:'open-search',query:'x'.repeat(257)}],true),/256/);assert.throws(()=>M.normalize([{id:id(),label:'bad',type:'open-tag-menu',tag:'x'.repeat(65)}],true),/標籤/);assert.deepEqual(h.failures,[]);
});

test('multiple tag shortcut checkboxes roundtrip and reject an empty explicit selection',async()=>{
 const h=await settingsHarness();await h.$('quick-action-add').dispatch('click');h.$('quick-action-label').value='多個標籤';h.$('quick-action-type').value='open-tag-menu';await h.$('quick-action-type').dispatch('change');h.$('quick-action-tag').value='selected';await h.$('quick-action-tag').dispatch('change');assert.equal(h.$('quick-action-tag-choices').hidden,false);
 await h.$('quick-action-save').dispatch('click');assert.equal(h.$('quick-action-editor').open,true);assert.match(String(h.failures.at(-1)[1]),/勾選/);
 h.$('quick-action-tag-checks').querySelector('input').checked=true;await h.$('quick-action-save').dispatch('click');assert.deepEqual(h.settings().floatingQuickActions[0].tagKeys,['']);await h.$('quick-action-list').children[0].children[2].dispatch('click');assert.equal(h.$('quick-action-tag').value,'selected');assert.equal(h.$('quick-action-tag-checks').querySelector('input').checked,true);
 const action={id:id(),label:'Files',type:'open-tag-menu',tagKeys:['Work','work','Legal']};assert.deepEqual(M.normalize([action],true)[0].tagKeys,['work','legal']);assert.throws(()=>M.normalize([{...action,tagKeys:[]}],true),/勾選/);
});

test('calendar and snippet shortcuts persist the external menu while log shortcuts retain their window choices',async()=>{
 const h=await settingsHarness();
 for(const type of ['open-planning','open-snippets']){
  await h.$('quick-action-add').dispatch('click');
  h.$('quick-action-label').value=type;
  h.$('quick-action-type').value=type;
  await h.$('quick-action-type').dispatch('change');
  const display=h.$('quick-action-display');
  assert.ok(display.children.some(option=>option.value==='menu'&&option.textContent==='外部選單'));
  display.value='menu';
  await h.$('quick-action-save').dispatch('click');
  assert.equal(h.settings().floatingQuickActions.at(-1).display,'menu');
 }
 await h.$('quick-action-list').children[0].children[2].dispatch('click');
 assert.equal(h.$('quick-action-display').value,'menu');
 h.$('quick-action-type').value='view-logs';
 await h.$('quick-action-type').dispatch('change');
 assert.equal(h.$('quick-action-display').value,'overlay');
 assert.ok(h.$('quick-action-display').children.every(option=>option.value!=='menu'));
 assert.deepEqual(h.failures,[]);
});

test('grouped quick actions list every supported type and persist toolbox targets',async()=>{
 const h=await settingsHarness(),types=h.$('quick-action-type').querySelectorAll('option');
 assert.deepEqual(types.map(option=>option.value).sort(),Object.keys(M.TYPES).sort());
 assert.ok(h.$('quick-action-page').querySelectorAll('option').some(option=>option.value==='info'));
 await h.$('quick-action-add').dispatch('click');
 h.$('quick-action-label').value='預覽文件';
 h.$('quick-action-type').value='open-tool';
 await h.$('quick-action-type').dispatch('change');
 assert.equal(h.$('quick-action-tool-field').hidden,false);
 assert.deepEqual(h.$('quick-action-tool').querySelectorAll('option').map(option=>option.value),Object.keys(M.TOOLS));

 assert.equal(h.$('quick-action-table-fields').hidden,true);
 h.$('quick-action-tool').value='preview';
 await h.$('quick-action-save').dispatch('click');
 const action=h.settings().floatingQuickActions[0];
 assert.equal(action.tool,'preview');
 assert.equal(action.sheetId,undefined);
 assert.throws(()=>M.normalize([{...action,tool:'https://example.com'}],true),/有效工具/);
 await h.$('quick-action-add').dispatch('click');
 h.$('quick-action-type').value='open-floating-tool';
 await h.$('quick-action-type').dispatch('change');
 assert.deepEqual(h.$('quick-action-tool').querySelectorAll('option').map(option=>option.value),Object.keys(M.FLOATING_TOOLS));
 h.$('quick-action-label').value='剪貼簿';
 h.$('quick-action-tool').value='clipboard';
 await h.$('quick-action-save').dispatch('click');
 assert.equal(h.settings().floatingQuickActions[1].tool,'clipboard');
 assert.throws(()=>M.normalize([{...h.settings().floatingQuickActions[1],tool:'backup'}],true),/獨立工具/);
 assert.deepEqual(h.failures,[]);
});
test('per-button menu items survive normalization and export and reject invalid values',()=>{
 const action={id:id(),type:'open-tag-menu',label:'Custom menu',tag:null,menuItems:{main:false,copy:false}},clean=M.normalize([action],true)[0];assert.deepEqual(clean.menuItems,{main:false,copy:false,batchOpen:true,batchLocations:true});assert.deepEqual(desktop.normalize({floatingQuickActions:[clean]}).floatingQuickActions[0].menuItems,clean.menuItems);assert.equal(M.normalize([{...action,menuItems:undefined}],true)[0].menuItems,undefined);for(const menuItems of [null,[],{copy:'false'},{unknown:false}])assert.throws(()=>M.normalize([{...action,menuItems}],true),/選單/);
});
test('settings edit menu operation switches independently for each quick button',async()=>{
 const h=await settingsHarness();await h.$('quick-action-add').dispatch('click');h.$('quick-action-type').value='open-tag-menu';await h.$('quick-action-type').dispatch('change');assert.equal(h.$('quick-action-menu-items').hidden,false);h.$('quick-action-label').value='Only files';for(const key of Object.keys(M.MENU_ITEMS))h.$('quick-menu-'+key).checked=false;await h.$('quick-action-save').dispatch('click');assert.ok(Object.values(h.settings().floatingQuickActions[0].menuItems).every(value=>value===false));await h.$('quick-action-list').children[0].children[2].dispatch('click');assert.equal(h.$('quick-menu-copy').checked,false);await h.$('quick-action-add').dispatch('click');for(const key of Object.keys(M.MENU_ITEMS))assert.equal(h.$('quick-menu-'+key).checked,true);h.$('quick-action-type').value='open-search';await h.$('quick-action-type').dispatch('change');assert.equal(h.$('quick-action-menu-items').hidden,true);assert.deepEqual(h.failures,[]);
});
test('snippet picker action offers copy by default and paste through an external selection menu',async()=>{
 const action={id:id(),type:'open-snippets',label:'Pick',display:'menu'};assert.equal(M.normalize([action],true)[0].snippetAction,undefined);assert.equal(M.normalize([{...action,snippetAction:'paste'}],true)[0].snippetAction,'paste');assert.throws(()=>M.normalize([{...action,snippetAction:'invalid'}],true));assert.throws(()=>M.normalize([{...action,display:'overlay',snippetAction:'paste'}],true),/外部選單/);
 const h=await settingsHarness();await h.$('quick-action-add').dispatch('click');h.$('quick-action-label').value='Pick and paste';h.$('quick-action-type').value='open-snippets';await h.$('quick-action-type').dispatch('change');assert.equal(h.$('quick-action-snippet-action-field').hidden,false);assert.equal(h.$('quick-action-snippet-action').value,'copy');h.$('quick-action-snippet-action').value='paste';await h.$('quick-action-snippet-action').dispatch('change');assert.equal(h.$('quick-action-display').value,'menu');await h.$('quick-action-save').dispatch('click');assert.equal(h.settings().floatingQuickActions[0].snippetAction,'paste');await h.$('quick-action-list').children[0].children[2].dispatch('click');assert.equal(h.$('quick-action-snippet-action').value,'paste');assert.equal(h.$('quick-action-display').value,'menu');assert.deepEqual(h.failures,[]);
});

test('Everything shortcut editor saves operation and query target and validates target requirements',async()=>{
 const h=await settingsHarness(),target=id();await h.$('quick-action-add').dispatch('click');h.$('quick-action-label').value='工作文件追蹤';h.$('quick-action-type').value='everything-tracking';await h.$('quick-action-type').dispatch('change');assert.equal(h.$('quick-action-tracking-fields').hidden,false);assert.equal(h.$('quick-action-table-fields').hidden,true);
 h.$('quick-action-tracking-action').value='copy';await h.$('quick-action-save').dispatch('click');assert.equal(h.$('quick-action-editor').open,true);assert.match(String(h.failures.at(-1)[1]),/追蹤/);
 h.$('quick-action-tracking').value=target;await h.$('quick-action-save').dispatch('click');const action=h.settings().floatingQuickActions[0];assert.equal(action.trackingId,target);assert.equal(action.trackingAction,'copy');
 await h.$('quick-action-list').children[0].children[2].dispatch('click');assert.equal(h.$('quick-action-tracking').value,target);assert.equal(h.$('quick-action-tracking-action').value,'copy');assert.match(h.$('quick-action-tracking').children.at(-1).textContent,/已移除/);
 for(const patch of [{trackingAction:'delete'},{trackingId:'C:\\fake'},{trackingAction:'refresh',trackingId:null}])assert.throws(()=>M.normalize([{...action,...patch}],true),/追蹤/);
 assert.equal(M.normalize([{...action,trackingAction:'menu',trackingId:null}],true)[0].trackingId,null);
});

test('the grouped icon chooser saves new icons and accepts every legacy icon',async()=>{
 const legacy=['＋','↥','▤','▦','⌕','▣','☷','✎','⌚','★','⚙','↗','⧉','☰'];
 const action={id:id(),type:'open-drafts',label:'草稿筆記'};
 for(const icon of legacy)assert.equal(M.normalize([{...action,icon}],true)[0].icon,icon);
 assert.throws(()=>M.normalize([{...action,icon:'<img>'}],true),/內建圖示/);
 const h=await settingsHarness(),picker=h.$('quick-action-icon');
 assert.equal(picker.querySelectorAll('optgroup').length,M.ICON_GROUPS.length);
 assert.ok(picker.querySelectorAll('option').some(option=>option.value==='📁'&&option.textContent==='📁 資料夾'));
 await h.$('quick-action-add').dispatch('click');
 h.$('quick-action-type').value='open-drafts';
 await h.$('quick-action-type').dispatch('change');
 h.$('quick-action-label').value=action.label;
 picker.value='📁';
 h.$('quick-action-button-display').value='icon';
 await h.$('quick-action-save').dispatch('click');
 const saved=h.settings().floatingQuickActions[0];
 assert.equal(saved.icon,'📁');
 assert.equal(desktop.normalize({floatingQuickActions:[saved]}).floatingQuickActions[0].icon,'📁');
 await h.$('quick-action-list').children[0].children[2].dispatch('click');
 assert.equal(picker.value,'📁');
 assert.deepEqual(h.failures,[]);
});
