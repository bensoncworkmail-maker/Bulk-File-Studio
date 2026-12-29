'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{documentFromHTML}=require('./helpers/dom');
function harness(saved={}){const document=documentFromHTML(fs.readFileSync(path.join(__dirname,'../src/index.html'),'utf8'));document.createDocumentFragment=()=>document.createElement('fragment');document.addEventListener=()=>{};const storage=new Map(Object.entries(saved));const window={tableSelection:require('../src/table-selection'),renameAPI:{},renamePresets:require('../src/presets'),settingsUI:{get:()=>require('../src/settings-model').normalize()},studioPagination:require('../src/list-pagination'),fileLocationGroups:require('../src/file-location-groups')};const context=vm.createContext({window,document,localStorage:{getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value)},setTimeout:()=>1,clearTimeout(){}});vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/renderer.js'),'utf8').replace(/init\(\);\s*$/,''),context);vm.runInContext('applyRules(defaults);',context);return {document,context,storage,run:code=>vm.runInContext(code,context)};}
test('source and preview group checkboxes select all filtered pages without changing other locations',async()=>{
 const h=harness();h.run("files=Array.from({length:150},(_,i)=>'/client/report'+i+'.txt').concat('/other/a.txt');selected=new Set([norm('/other/a.txt')]);renderFiles();renderTable();");
 const groups=h.document.getElementById('file-list').querySelectorAll('.file-location-group');assert.equal(groups.length,1);const check=groups[0].querySelector('input');check.checked=true;await check.dispatch('change');assert.equal(h.run('selected.size'),151);h.document.getElementById('search').value='report1';h.run('sourcePage=0;renderFiles();renderTable();');const filtered=h.document.getElementById('preview-body').querySelector('.file-location-group').querySelector('input');filtered.checked=false;await filtered.dispatch('change');assert.equal(h.run("selected.has(norm('/other/a.txt'))"),true);assert.equal(h.run("selected.has(norm('/client/report2.txt'))"),true);assert.equal(h.run("selected.has(norm('/client/report100.txt'))"),false);assert.equal(h.run('selected.size'),90);
});

test('collapsing a long location removes its child pages and synchronizes both panels without deselecting',async()=>{
 const h=harness();h.run("files=Array.from({length:150},(_,i)=>'/client/report'+i+'.txt').concat('/other/a.txt');selected=new Set(files.map(norm));sourcePage=1;previewPage=1;render();");
 const toggle=h.document.getElementById('preview-body').querySelector('.file-group-toggle');assert.equal(toggle.getAttribute('aria-expanded'),'true');await toggle.dispatch('click');
 assert.equal(h.document.getElementById('source-page-info').textContent,'1 / 1');assert.equal(h.document.getElementById('preview-page-info').textContent,'1 / 1');assert.equal(h.document.getElementById('file-list').querySelectorAll('.file-item').length,1);assert.equal(h.document.getElementById('preview-body').querySelectorAll('.filename.target').length,1);assert.equal(h.run('selected.size'),151);assert.match(h.document.getElementById('table-showing').textContent,/已收合 1 個位置.*151 項（含收合項目）/);
 const collapsed=h.document.getElementById('file-list').querySelector('.file-group-toggle');assert.equal(collapsed.getAttribute('aria-expanded'),'false');assert.equal(collapsed.tagName,'BUTTON');assert.equal(h.document.activeElement.id,toggle.id);await collapsed.dispatch('click');assert.equal(h.document.getElementById('source-page-info').textContent,'1 / 2');assert.equal(h.document.getElementById('file-list').querySelectorAll('.file-item').length,100);assert.equal(h.run('selected.size'),151);
});
test('collapsed groups remain selectable across pages and reload restores only display state',async()=>{
 const h=harness();h.run("files=Array.from({length:150},(_,i)=>'C:/Client/report'+i+'.txt');selected.clear();render();");await h.document.getElementById('file-list').querySelector('.file-group-toggle').dispatch('click');const check=h.document.getElementById('file-list').querySelector('input');check.checked=true;await check.dispatch('change');assert.equal(h.run('selected.size'),150);assert.equal(h.document.getElementById('file-list').querySelectorAll('.file-item').length,0);
 const reload=harness(Object.fromEntries(h.storage));reload.run("files=['c:/Client/report.txt'];render();");assert.equal(reload.document.getElementById('file-list').querySelectorAll('.file-item').length,0);assert.equal(reload.run('selected.size'),0);reload.run("groupMode='root';render();");assert.equal(reload.document.getElementById('file-list').querySelectorAll('.file-item').length,1);reload.run("groupMode='none';render();");assert.equal(reload.document.getElementById('file-list').querySelectorAll('.file-location-group').length,0);assert.equal(reload.document.getElementById('btn-file-groups-collapse').disabled,true);
});
test('expand and collapse all affect only the current search results and retain other locations',async()=>{
 const h=harness();h.run("wireEvents();files=['/client/a.txt','/client/b.txt','/other/a.txt'];selected=new Set(files.map(norm));render();");await h.document.getElementById('btn-file-groups-collapse').dispatch('click');assert.equal(h.document.getElementById('file-list').querySelectorAll('.file-item').length,0);assert.equal(h.document.getElementById('btn-file-groups-collapse').disabled,true);
 h.document.getElementById('search').value='/client';h.run('render();');await h.document.getElementById('btn-file-groups-expand').dispatch('click');h.document.getElementById('search').value='';h.run('render();');assert.equal(h.document.getElementById('file-list').querySelectorAll('.file-item').length,2);assert.equal(h.run('selected.size'),3);h.run('busy=true;render();');assert.equal(h.document.getElementById('btn-file-groups-expand').disabled,true);const before=h.run('JSON.stringify([...collapsedLocations])');await h.document.getElementById('btn-file-groups-expand').dispatch('click');assert.equal(h.run('JSON.stringify([...collapsedLocations])'),before);
});
test('malformed saved collapse preferences do not prevent rendering',()=>{const h=harness({'bfs-file-collapsed-groups':'{invalid'});h.run("files=['/client/a.txt'];render();");assert.equal(h.document.getElementById('file-list').querySelectorAll('.file-item').length,1);});
test('the main move action uses all checked files including those outside the current search',async()=>{
 const h=harness(),calls=[];let picked=0;h.context.window.movingUI={hasOpenDialog:()=>false,start:(...args)=>calls.push(args),chooseSources:()=>picked++};h.run("wireEvents();files=['/client/a.txt','/client/b.txt','/other/c.txt'];selected=new Set([norm(files[0]),norm(files[2])]);render();");h.document.getElementById('search').value='a.txt';h.run('render();');assert.match(h.document.getElementById('file-selection-summary').textContent,/已選 2 項/);assert.ok(h.document.getElementById('file-mode-move').closest('.ft-bar'));await h.document.getElementById('btn-move-selected').dispatch('click');assert.deepEqual(JSON.parse(JSON.stringify(calls[0][0])),['/client/a.txt','/other/c.txt']);assert.match(calls[0][1].sourceLabel,/篩選外 1 項/);assert.equal(picked,0);
});
test('location move actions reuse listed sources and can move the whole known folder without a picker',async()=>{
 const h=harness(),calls=[];h.context.window.movingUI={hasOpenDialog:()=>false,start:(...args)=>calls.push(args)};h.run("files=['/client/a.txt','/client/b.txt','/other/c.txt'];selected=new Set([norm(files[0]),norm(files[2])]);render();");const actions=h.document.getElementById('preview-body').querySelector('.file-group-actions').querySelectorAll('button');await actions[0].dispatch('click');assert.deepEqual(JSON.parse(JSON.stringify(calls[0][0])),['/client/a.txt']);await actions[1].dispatch('click');assert.deepEqual(JSON.parse(JSON.stringify(calls[1][0])),['/client']);assert.match(calls[1][1].sourceLabel,/包含未載入/);h.run('busy=true;render();');const before=calls.length;await h.document.getElementById('preview-body').querySelector('.file-group-actions').querySelector('button').dispatch('click');assert.equal(calls.length,before);
});
test('whole-folder actions never offer a drive root as a source',()=>{
 const h=harness();for(const expression of ["files=['C:/a.txt'];groupMode='folder';render();","files=['/a.txt'];groupMode='folder';render();","files=['C:/client/a.txt'];groupMode='root';render();"]){h.run(expression);assert.equal(h.document.getElementById('preview-body').querySelectorAll('button').filter(node=>node.textContent==='搬移整個資料夾').length,0);}
});


test('rename preview headers sort rows without changing numbering and clicks replace the bulk selection',async()=>{
 const h=harness(),$=id=>h.document.getElementById(id);
 h.run("wireEvents();files=['/z.txt','/a.txt','/m.txt'];selected=new Set(files.map(norm));groupMode='none';render();");
 const header=h.document.querySelector('[data-preview-sort="name"]'),rows=()=> $('preview-body').querySelectorAll('tr').filter(row=>row.querySelector('input'));
 await header.dispatch('click');
 assert.deepEqual(rows().map(row=>row.querySelector('.filename').textContent),['a.txt','m.txt','z.txt']);
 assert.equal(header.parentElement.getAttribute('aria-sort'),'ascending');
 await header.dispatch('click');
 assert.equal(header.parentElement.getAttribute('aria-sort'),'descending');
 assert.equal(h.run("getRules().sortBy"),'path');
 await rows()[1].dispatch('click');
 assert.equal(h.run("selected.size===1&&selected.has('/m.txt')"),true);
 await rows()[2].dispatch('click',{shiftKey:true});
 assert.equal(h.run("selected.size===2&&selected.has('/a.txt')"),true);
 await rows()[0].dispatch('click',{ctrlKey:true});
 assert.equal(h.run("selected.size===3"),true);
});
