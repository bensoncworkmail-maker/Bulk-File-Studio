'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {documentFromHTML}=require('./helpers/dom');
const settings=require('../src/settings-model');

test('standard density round-trips independently of theme, type size and card width',()=>{
 for(const density of ['compact','standard','comfortable']){
  const prefs={density,theme:'light',fontSize:'17',notesCardMaxWidth:380};
  const result=settings.normalize(JSON.parse(JSON.stringify(settings.normalize(prefs))));
  for(const key of Object.keys(prefs))assert.equal(result[key],prefs[key]);
 }
 assert.equal(settings.normalize({density:'invalid'}).density,settings.DEFAULTS.density);
});

test('prompt library loads on demand, ignores stale replies and appends literal text',async()=>{
 const document=documentFromHTML('<html><body><div id="panel"><aside id="pb-preview-pane"><section class="pb-preview-card"></section><details data-view-group="templates"></details></aside></div></body></html>');
 const pending=[],window={productivityAPI:{get:()=>new Promise(resolve=>pending.push(resolve))}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../src/prompt-library'),'utf8'),{document,window});
 const panel=document.getElementById('panel'),values=[];
 window.promptLibrary.mount(panel,value=>values.push(value));
 const tabs=panel.querySelector('.pb-library-tabs').children,list=panel.querySelector('.pb-snippet-list');
 assert.equal(pending.length,0);
 const first=tabs[2].dispatch('click');
 await tabs[0].dispatch('click');
 pending.shift()({data:{snippets:[{name:'old'}]}});await first;
 assert.equal(list.children.length,0);
 const second=tabs[2].dispatch('click');
 pending.shift()({data:{snippets:[{name:'literal',category:'test',body:'<b>{{date}}</b>'}]}});
 await second;
 await list.children[0].dispatch('click');
 assert.deepEqual(values,['<b>{{date}}</b>']);
 assert.equal(tabs[0].getAttribute('aria-pressed'),'true');
});

test('automatic card defaults retain explicitly configured widths and layout modes',()=>{
 assert.equal(settings.normalize({}).notesCardWidthMode,'auto');
 for(const mode of ['auto','fixed','title','uniform']){
  const prefs=settings.normalize({notesCardWidthMode:mode,notesCardMaxWidth:720,notesCardSize:'large'});
  assert.equal(prefs.notesCardWidthMode,mode);
  assert.equal(prefs.notesCardMaxWidth,720);
  assert.equal(prefs.notesCardSize,'large');
 }
});
