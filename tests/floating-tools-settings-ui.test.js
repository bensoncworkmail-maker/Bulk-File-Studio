'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),{documentFromHTML}=require('./helpers/dom'),D=require('../src/desktop-state');
const flush=()=>new Promise(setImmediate);
test('settings load safely and persist each tool placement and topmost without changing peers or old opacity',async()=>{const document=documentFromHTML('<html><body><section id="inline"></section></body></html>'),window={floatingToolLayout:require('../src/floating-tool-layout')};vm.runInNewContext(fs.readFileSync(require.resolve('../src/floating-tools-settings'),'utf8'),{document,window});let settings=D.normalize({floatingOpacity:55}),finish,changed;const writes=[],api={get:()=>new Promise(resolve=>finish=()=>resolve(settings)),patchToolLayout:async(kind,patch)=>{writes.push({kind,patch});settings=D.normalize({...settings,floatingToolLayout:{...settings.floatingToolLayout,[kind]:{...settings.floatingToolLayout[kind],...patch}}});return {settings};},onChanged:callback=>changed=callback};const root=document.getElementById('inline');window.floatingToolsSettings.mount(root,api);assert.equal(root.getAttribute('aria-busy'),'true');assert.equal(root.querySelector('select').disabled,true);finish();await flush();assert.equal(root.getAttribute('aria-busy'),'false');const selects=root.querySelectorAll('select'),draft=selects.find(el=>el.getAttribute('aria-label')==='快速選擇草稿顯示位置'),peer=JSON.stringify(settings.floatingToolLayout.snippets);draft.value='pinned';await draft.dispatch('change');assert.equal(settings.floatingToolLayout.drafts.visible,true);assert.equal(settings.floatingToolLayout.drafts.pinned,true);assert.equal(JSON.stringify(settings.floatingToolLayout.snippets),peer);assert.equal(settings.floatingOpacity,55);const labels=root.querySelectorAll('label'),topmost=labels.find(el=>el.textContent.includes('快速選擇草稿獨立面板保持置頂')).querySelector('input');topmost.checked=false;await topmost.dispatch('change');assert.equal(settings.floatingToolLayout.drafts.topmost,false);assert.equal(settings.floatingOnTop,true);changed({settings});assert.equal(draft.value,'pinned');assert.equal(writes.length,2);});
test('per-tool size form validates before saving and reset preserves other tools',async()=>{const document=documentFromHTML('<html><body><section id="inline"></section></body></html>'),L=require('../src/floating-tool-layout');let settings={floatingToolLayout:L.normalize(),floatingLauncher:'classic'},writes=0;const window={floatingToolLayout:L};vm.runInNewContext(fs.readFileSync(require.resolve('../src/floating-tools-settings'),'utf8'),{window,document});const root=document.getElementById('inline');window.floatingToolsSettings.mount(root,{get:async()=>settings,patchToolLayout:async(kind,patch)=>{writes++;settings={...settings,floatingToolLayout:{...settings.floatingToolLayout,[kind]:{...settings.floatingToolLayout[kind],...patch}}};return {settings};}});await flush();const field=root.querySelectorAll('fieldset').find(el=>el.querySelector('legend').textContent==='快速選擇草稿面板尺寸'),inputs=field.querySelectorAll('input'),buttons=field.querySelectorAll('button');inputs[0].value='0';inputs[1].value='500';await buttons[0].dispatch('click');assert.equal(writes,0);inputs[0].value='700';await buttons[0].dispatch('click');assert.equal(writes,1);assert.equal(JSON.stringify(settings.floatingToolLayout.drafts.panelSize),JSON.stringify({width:700,height:500}));assert.equal(settings.floatingToolLayout.snippets.panelSize,null);await buttons[1].dispatch('click');assert.equal(settings.floatingToolLayout.drafts.panelSize,null);assert.equal(inputs[0].value,'');});

test('unpinning a tool and live updates keep unapplied dimensions independent',async()=>{
 const document=documentFromHTML('<html><body><section id="inline"></section></body></html>');
 const window={floatingToolLayout:require('../src/floating-tool-layout')};
 vm.runInNewContext(fs.readFileSync(require.resolve('../src/floating-tools-settings'),'utf8'),{window,document});
 const settings={floatingToolLayout:window.floatingToolLayout.normalize({files:{placement:'pinned',visible:true,pinned:true,topmost:true}})};
 const root=document.getElementById('inline');
 const panel=window.floatingToolsSettings.mount(root,{
  get:async()=>settings,
  patchToolLayout:async(kind,patch)=>{Object.assign(settings.floatingToolLayout[kind],patch);return {settings};}
 });
 await flush();
 const control=name=>root.querySelectorAll('input,select').find(el=>el.getAttribute('aria-label')===name);
 const width=control('快速選擇草稿面板寬度');
 width.value='679';
 await width.dispatch('input');
 const place=control('收藏檔案顯示位置');
 place.value='quick';
 await place.dispatch('change');
 assert.equal(settings.floatingToolLayout.files.pinned,false);
 assert.equal(settings.floatingToolLayout.files.visible,false);
 assert.equal(settings.floatingToolLayout.files.topmost,true);
 panel.sync(settings);
 assert.equal(width.value,'679');
 assert.equal(settings.floatingToolLayout.drafts.panelSize,null);
});
