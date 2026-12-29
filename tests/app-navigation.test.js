'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{create,PAGES}=require('../src/app-navigation'),{documentFromHTML}=require('./helpers/dom');
test('one navigation controller owns page visibility and returns false for guarded or invalid transitions',()=>{const document=documentFromHTML(fs.readFileSync(path.join(__dirname,'../src/index.html'),'utf8'));let blocked=false;const opened=[],nav=create({document,canNavigate:()=>!blocked,onShow:view=>opened.push(view)});for(const view of Object.keys(PAGES)){assert.equal(nav.show(view),true);for(const [key,page] of Object.entries(PAGES)){assert.equal(document.getElementById(page.tab).getAttribute('aria-current'),page.tab===PAGES[['rules','repair'].includes(view)?'rename':view].tab?'page':null);for(const id of page.sections)assert.equal(document.getElementById(id).classList.contains('hidden'),!PAGES[view].sections.includes(id));}}blocked=true;assert.equal(nav.show('notes'),false);assert.equal(nav.current(),opened.at(-1));blocked=false;assert.equal(nav.show('invalid'),false);assert.equal(opened.length,Object.keys(PAGES).length);assert.equal(document.getElementById('btn-export').classList.contains('hidden'),true);nav.show('rename');assert.equal(document.getElementById('btn-export').classList.contains('hidden'),false);assert.equal(document.getElementById('btn-export').closest('#ft-original-tools').id,'ft-original-tools');assert.equal(document.getElementById('ft-list-options').closest('#rename-workspace').id,'rename-workspace');});
test('More reuses page controls, identifies the current page, and only closes on an accepted selection',async()=>{
 const document=documentFromHTML(fs.readFileSync(path.join(__dirname,'../src/index.html'),'utf8'));
 let allowed=true;
 const nav=create({document,canNavigate:()=>allowed}),files=document.getElementById('nav-files'),summary=files.querySelector('summary');
 const search=document.getElementById('tab-search'),menu=files.querySelector('.app-nav-menu');
 nav.configure();
 assert.equal(search.parentElement,menu);
 assert.match(search.querySelector('.app-nav-hint').textContent,/搜尋/);
 assert.equal(search.getAttribute('aria-describedby'),'nav-hint-search');
 assert.equal(menu.querySelector('#tab-productivity'),null);
 files.open=true;search.focus();
 assert.ok(nav.show('search'));
 assert.equal(files.open,false);
 assert.equal(summary.getAttribute('aria-label'),'更多頁面，目前頁面：全域搜尋');
 assert.equal(document.activeElement,summary);
 assert.equal(search.getAttribute('aria-current'),'page');
 assert.ok(summary.classList.contains('active'));
 assert.ok(nav.show('notes'));
 assert.equal(summary.classList.contains('active'),false);
 files.open=true;allowed=false;
 assert.equal(nav.show('rename'),false);
 assert.equal(files.open,true);
 await files.dispatch('keydown',{key:'Escape'});
 assert.equal(files.open,false);
 assert.equal(document.activeElement,summary);
});

test('the old toolbox route opens More over the current page and starts from Home when needed',()=>{
 const document=documentFromHTML(fs.readFileSync(path.join(__dirname,'../src/index.html'),'utf8'));
 const opened=[],nav=create({document,onShow:view=>opened.push(view)});
 const more=document.getElementById('nav-files');
 nav.configure();
 assert.ok(nav.show('productivity'));
 assert.equal(nav.current(),'home');
 assert.equal(more.open,true);
 assert.ok(nav.show('rules'));
 assert.ok(nav.show('more'));
 assert.equal(nav.current(),'rules');
 assert.deepEqual(opened,['home','rules']);
 assert.equal(document.getElementById('productivity-page').classList.contains('hidden'),false);
 nav.configure({collapsed:[]});
 assert.equal(more.hidden,true);
 assert.equal(more.open,false);
 assert.ok(nav.show('more'));
 assert.equal(nav.current(),'rules');
});

test('global search and scoped logs share the navigation shell with independent contents',()=>{
 const document=documentFromHTML(fs.readFileSync(path.join(__dirname,'../src/index.html'),'utf8')),nav=create({document});
 const $=id=>document.getElementById(id);
 nav.configure();
 $('app-search-query').value='keep query';
 assert.equal(nav.show('logs'),true);
 assert.equal($('tab-search').getAttribute('aria-current'),'page');
 assert.equal($('search-view-logs').getAttribute('aria-pressed'),'true');
 assert.ok($('search-content').classList.contains('hidden'));
 assert.equal($('logs-page').closest('#search-page'),$('search-page'));
 assert.equal(nav.show('search'),true);
 assert.equal($('search-view-global').getAttribute('aria-pressed'),'true');
 assert.ok($('logs-page').classList.contains('hidden'));
 assert.equal($('app-search-query').value,'keep query');
 assert.equal($('tab-logs'),null);
 assert.equal(nav.show('worksets'),true);
 assert.equal(nav.current(),'search');
});

test('File tools is the one default menu entry, while promoted rules retain their own active state',()=>{
 const document=documentFromHTML(fs.readFileSync(path.join(__dirname,'../src/index.html'),'utf8'));
 const nav=create({document}),tab=id=>document.getElementById('tab-'+id);
 nav.configure();
 assert.equal(tab('rules').hidden,true);
 assert.equal(tab('rename').hidden,false);
 assert.equal(tab('repair').hidden,true);
 assert.equal(nav.show('repair'),true);
 assert.equal(tab('rename').getAttribute('aria-current'),'page');
 assert.equal(document.getElementById('ft-repair-tab').getAttribute('aria-pressed'),'true');
 nav.configure({collapsed:[]});
 assert.equal(tab('repair').hidden,false);
 assert.equal(tab('repair').getAttribute('aria-current'),'page');
 nav.configure();
 assert.equal(nav.show('rules'),true);
 assert.equal(nav.current(),'rules');
 assert.equal(tab('rename').getAttribute('aria-current'),'page');
 assert.equal(document.getElementById('nav-files').querySelector('summary').getAttribute('aria-label'),'更多頁面，目前頁面：檔案工具 · 整理規則');
 nav.configure({collapsed:[]});
 assert.equal(tab('rules').hidden,false);
 assert.equal(tab('rules').getAttribute('aria-current'),'page');
 assert.equal(tab('rename').getAttribute('aria-current'),null);
 nav.configure({collapsed:['rules']});
 assert.equal(tab('rules').hidden,true);
 assert.equal(document.getElementById('nav-files').hidden,true);
 assert.equal(tab('rename').getAttribute('aria-current'),'page');
});
test('App Menu B keeps the rules route, explicit shortcuts and safe fallback for unavailable or invalid preferences',()=>{
 const pages=require('../src/studio-pages');
 assert.deepEqual(pages.menuGroups.flatMap(([,keys])=>keys),pages.groups.flatMap(([,keys])=>keys).filter(k=>!['rules','repair'].includes(k)));
 assert.ok(pages.menuGroups.every(([,keys])=>keys.length));
 assert.equal(pages.route('repair'),'repair');
 assert.equal(pages.route('rules'),'rules');
 assert.deepEqual(pages.pins(pages.config(['tools','rules','repair'])),['tools','rules','repair']);
 for(const [value,expected] of [[null,'tools'],['{','tools'],['{"lastTab":"rules"}','rules'],['{"lastTab":"repair"}','tools'],['{"lastTab":"rename"}','tools']]){
   assert.equal(pages.preferredTool({getItem:key=>key==='bfs-file-tools-layout-v1'?value:null}),expected);
 }
 assert.equal(pages.preferredTool({getItem(){throw Error('offline');}}),'tools');
});

test('UC86–100 first prompt visit keeps the previous page painted, rechecks guards and respects later navigation',async()=>{
 const document=documentFromHTML(fs.readFileSync(path.join(__dirname,'../src/index.html'),'utf8'));
 let resolve,allowed=true;
 const nav=create({document,canNavigate:()=>allowed});
 const previous=global.window;
 global.window={promptBuilderUI:{prepare:()=>new Promise(done=>{resolve=done;})}};
 try{
  nav.configure();nav.show('snippets');
  assert.equal(nav.show('prompt-builder'),true);
  assert.equal(nav.current(),'snippets');
  assert.equal(document.getElementById('prompt-builder-root').classList.contains('hidden'),true);
  nav.show('notes');resolve();await Promise.resolve();
  assert.equal(nav.current(),'notes');
  nav.show('prompt-builder');allowed=false;resolve();await Promise.resolve();
  assert.equal(nav.current(),'notes');
  allowed=true;nav.show('prompt-builder');resolve();await Promise.resolve();
  assert.equal(nav.current(),'prompt-builder');
 }finally{if(previous===undefined)delete global.window;else global.window=previous;}
});
