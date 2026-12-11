'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{documentFromHTML}=require('./helpers/dom'),M=require('../src/navigation-model'),S=require('../src/settings-model'),{create}=require('../src/app-navigation');
test('navigation preferences preserve all known pages and normalize unknown, duplicate or malformed values',()=>{const p=M.normalize({order:['zip','tracking','zip','unknown'],collapsed:['home','unknown','home']});assert.deepEqual(p.order.slice(0,2),['zip','tracking']);assert.equal(new Set(p.order).size,M.ORDER.length);assert.deepEqual(p.collapsed,['home']);assert.deepEqual(M.normalize({order:'wrong',collapsed:null}),M.normalize());assert.equal(M.normalize({collapsed:[]}).collapsed.length,0);const settings=S.normalize({navigation:p,startPage:'zip'});assert.deepEqual(S.normalize(JSON.parse(JSON.stringify(settings))).navigation,p);assert.equal(settings.startPage,'zip');});
test('reordering and placement move the original buttons, retain click handlers and current ZIP page without reactivation',async()=>{const document=documentFromHTML(fs.readFileSync(require.resolve('../src/index.html'),'utf8')),calls=[],nav=create({document,onShow:key=>calls.push(key)}),zip=document.getElementById('tab-zip');let clicks=0;zip.addEventListener('click',()=>clicks++);nav.show('zip');nav.configure({order:['zip','tracking','home'],collapsed:['logs','rename']});assert.equal(document.getElementById('tab-zip'),zip);assert.equal(document.querySelector('.studio-tabs').children[0],zip);assert.equal(zip.getAttribute('aria-current'),'page');assert.equal(nav.current(),'zip');assert.equal(calls.length,1);assert.equal(document.getElementById('zip-update-page').classList.contains('hidden'),false);await zip.dispatch('click');assert.equal(clicks,1);nav.configure({collapsed:M.ORDER});assert.equal(zip.parentElement,document.getElementById('nav-files').querySelector('.app-nav-menu'));assert.match(document.getElementById('nav-files').querySelector('summary').getAttribute('aria-label'),/ZIP/);nav.configure({collapsed:[]});assert.equal(document.getElementById('nav-files').hidden,true);assert.ok(document.getElementById('tab-settings').closest('.header-right'));assert.equal(document.getElementById('tab-info'),null);});
test('navigation editor persists placement, order and reset through the normal settings update path',async()=>{
 const document=documentFromHTML('<html><body><div id="editor"></div></body></html>');
 const window={studioNavigationModel:M},root=document.getElementById('editor');
 let settings=S.normalize(),editor;
 vm.runInNewContext(fs.readFileSync(require.resolve('../src/navigation-settings'),'utf8'),{window,document});
 editor=window.navigationSettings.mount(root,{get:()=>settings,update:patch=>{
  settings=S.normalize({...settings,...patch});
  editor.sync();
 }});
 const rowFor=name=>root.children.find(row=>row.querySelector('label')?.textContent.startsWith(name));
 const searchPlacement=()=>rowFor('全域搜尋').querySelector('select');
 assert.equal(searchPlacement().value,'more');
 const select=searchPlacement();
 select.value='top';
 await select.dispatch('change');
 assert.equal(searchPlacement().value,'top');
 assert.equal(S.normalize(JSON.parse(JSON.stringify(settings))).navigation.collapsed.includes('search'),false);
 const zipRow=()=>rowFor('ZIP 更新助手');
 const zipPlacement=zipRow().querySelector('select');
 zipPlacement.value='top';
 await zipPlacement.dispatch('change');
 assert.equal(settings.navigation.collapsed.includes('zip'),false);
 const before=settings.navigation.order.indexOf('zip');
 await zipRow().querySelectorAll('button')[0].dispatch('click');
 assert.equal(settings.navigation.order.indexOf('zip'),before-1);
 await root.querySelectorAll('button').find(button=>button.textContent==='還原預設導覽列').dispatch('click');
 assert.deepEqual(settings.navigation,M.normalize());
 assert.equal(searchPlacement().value,'more');
});

test('existing custom navigation retains placement and puts newly added tools in More',()=>{
 const pages=Object.keys(require('../src/toolbox-model').pages);
 const previous={order:M.ORDER.filter(key=>!pages.includes(key)).reverse(),collapsed:['search']};
 const layout=M.normalize(previous);
 assert.deepEqual(layout.order,[...previous.order,...pages]);
 assert.deepEqual(layout.collapsed,['search',...pages]);
 assert.deepEqual(M.normalize(layout),layout);
 const document=documentFromHTML(fs.readFileSync(require.resolve('../src/index.html'),'utf8'));
 create({document}).configure(layout);
 for(const page of pages){
  assert.equal(document.getElementById('tab-'+page).parentElement,document.querySelector('.app-nav-menu'));
 }
});

test('workspaces with custom layouts keep their ordering and migrate Toolbox startup shortcuts',()=>{
 const order=['tracking','productivity','backup',...M.ORDER.filter(key=>key!=='tracking')];
 const migrated=S.normalize({navigation:{order,collapsed:['productivity','notes','backup']},startPage:'productivity'});
 assert.deepEqual(migrated.navigation.order,order.filter(key=>!['productivity','backup'].includes(key)));
 assert.deepEqual(migrated.navigation.collapsed,['notes']);
 assert.equal(migrated.startPage,'more');
 assert.equal(M.PAGES.more,undefined);
 const quick=require('../src/quick-actions-model'),launch=require('../src/launch-navigation');
 const action={id:'10000000-0000-4000-8000-000000000000',label:'舊工具箱',type:'open-page',page:'productivity'};
 assert.equal(quick.normalize([action],true)[0].page,'more');
 const legacyBackup=quick.normalize([{...action,page:'backup'}],true)[0];
 assert.equal(legacyBackup.type,'open-tool');
 assert.equal(legacyBackup.tool,'backup');
 assert.equal(quick.PAGES.backup,undefined);
 assert.deepEqual(launch.launchTarget(['--open-page','backup']),{page:'backup'});
 assert.deepEqual(launch.launchTarget(['--open-page','productivity']),{page:'more'});
 assert.deepEqual(launch.launchTarget(['--open-page','more']),{page:'more'});
});
