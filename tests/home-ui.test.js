'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{documentFromHTML}=require('./helpers/dom'),Settings=require('../src/settings-model');const flush=async()=>{for(let i=0;i<4;i++)await new Promise(setImmediate);};
function setup(initial={}){const document=documentFromHTML(fs.readFileSync(path.join(__dirname,'../src/index.html'),'utf8')),opened=[],errors=[];let prefs=Settings.normalize(initial),result={counts:{favorites:1,groups:1,masters:1,details:1},groups:[{id:'g',title:'Client management',master:'Clients',masters:1,tables:5}],pinned:[{id:'p',title:'<script>Acme</script>',context:'Clients',updatedAt:'2026-10-31'}],recentRecords:[{id:'r',title:'Alice',context:'Contacts',updatedAt:'2026-10-31'}],recentFavorites:[{id:'f',title:'Contract.pdf',path:'C:\\contract.pdf',type:'file'}],views:[{id:'v',title:'Due soon',scope:'masters'}],warnings:[]};
 const api={snapshot:async()=>result},window={studioLayoutEditor:require('../src/layout-editor'),studioSettingsModel:Settings,homeAPI:api,settingsUI:{get:()=>prefs,update:patch=>{prefs=Settings.normalize({...prefs,...patch});window.homeUI.settingsChanged();},openCategory:group=>opened.push(['settings',group])},notesUI:{canLeave:()=>true,openSearchTarget:(...args)=>opened.push(args)},favoritesUI:{show:view=>{opened.push(['page',view]);return true;},showItem:id=>opened.push(['favorite',id])},favoritesAPI:{open:id=>opened.push(['open',id]),show:id=>opened.push(['show',id]),onChanged(){}},workspaceAPI:{onChanged(){},onToolsChanged(){}},desktopAPI:{showFloating:()=>opened.push(['floating'])},appSearchUI:{searchFor:query=>opened.push(['search',query])}};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/home.js'),'utf8'),{window,document},{filename:'home.js'});window.homeUI.init({isBusy:()=>false,showFailure:(title,error)=>errors.push(error.message)});document.getElementById('home-page').classList.remove('hidden');return {document,window,opened,errors,ui:window.homeUI,$:id=>document.getElementById(id),prefs:()=>prefs,api,setResult:v=>result=v};}
function find(root,label){return root.querySelectorAll('button').find(n=>n.textContent===label);}
test('home renders literal record titles and routes explicit record, master table, favorite and file actions',async()=>{const h=setup();await h.ui.activate();const root=h.$('home-widgets');assert.match(root.textContent,/<script>Acme<\/script>/);await find(root,'<script>Acme</script>').dispatch('click');await find(root,'Client management').dispatch('click');await find(root,'Contract.pdf').dispatch('click');await find(root,'開啟').dispatch('click');await find(root,'所在位置').dispatch('click');assert.deepEqual(h.opened,[['record','p'],['sheet','g'],['favorite','f'],['open','f'],['show','f']]);h.$('home-search-query').value='Acme';await h.$('home-search-form').dispatch('submit');assert.deepEqual(h.opened.at(-1),['search','Acme']);assert.deepEqual(h.errors,[]);});
test('home customization previews changes until Apply, saves order/visibility and can reset the draft',async()=>{const h=setup({homeWidgets:['pinned','groups'],homeColumns:1});await h.ui.activate();h.ui.openCustomize();const rows=h.$('home-widget-options').children;rows[0].querySelector('input').checked=false;await rows[0].querySelector('input').dispatch('change');await rows[1].querySelectorAll('button')[0].dispatch('click');assert.deepEqual(h.prefs().homeWidgets,['pinned','groups']);h.$('home-columns').value='3';h.$('home-limit').value='10';await h.$('home-custom-save').dispatch('click');assert.deepEqual(h.prefs().homeWidgets,['groups']);assert.equal(h.prefs().homeColumns,3);assert.equal(h.$('home-widgets').children[0].dataset.widget,'groups');assert.equal(h.$('home-custom-dialog').open,false);h.ui.openCustomize();await h.$('home-custom-reset').dispatch('click');await h.$('home-custom-cancel').dispatch('click');assert.deepEqual(h.prefs().homeWidgets,['groups']);assert.deepEqual(h.errors,[]);});
test('home may hide every widget, blocks customization while editing and ignores stale snapshot replies',async()=>{const h=setup({homeWidgets:[]});await h.ui.activate();assert.match(h.$('home-widgets').textContent,/目前沒有顯示區塊/);h.window.notesUI.canLeave=()=>false;h.ui.openCustomize();assert.equal(h.$('home-custom-dialog').open,false);let resolve;h.api.snapshot=()=>new Promise(r=>resolve=r);const old=h.ui.activate();h.api.snapshot=async()=>{throw new Error('Database unavailable');};await h.ui.activate();resolve({counts:{},warnings:[]});await old;assert.equal(h.$('home-status').textContent,'Database unavailable');});

test('layout editing persists widget reorder, span and resized height without altering records',async()=>{
 const h=setup({layoutEditing:true,homeWidgets:['pinned','groups'],homeColumns:2});await h.ui.activate();let blocks=h.$('home-widgets').children;const header=blocks[0].querySelector('.home-widget-head'),dataTransfer={types:['application/x-bfs-layout'],getData:()=> 'groups'};await header.dispatch('drop',{dataTransfer});assert.deepEqual(h.prefs().homeWidgets,['groups','pinned']);blocks=h.$('home-widgets').children;await find(blocks[0],'尺寸／位置').dispatch('click');blocks=h.$('home-widgets').children;blocks[0].querySelector('.home-widget-layout').querySelector('select').value='2';await find(blocks[0],'套用尺寸').dispatch('click');assert.equal(h.prefs().homeWidgetSpans.groups,2);blocks=h.$('home-widgets').children;blocks[0].style.height='275px';await blocks[0].dispatch('pointerup');assert.equal(h.prefs().homeWidgetHeights.groups,275);assert.equal(h.$('home-widgets').children[0].style.height,'275px');assert.deepEqual(h.errors,[]);
});

test('homepage provides edit/done, exact size controls and reset without visiting Settings',async()=>{
 const h=setup({homeWidgets:['pinned','groups']});await h.ui.activate();assert.equal(h.$('home-layout-toolbar').hidden,true);await h.$('home-layout-edit').dispatch('click');assert.equal(h.prefs().layoutEditing,true);assert.equal(h.$('home-layout-toolbar').hidden,false);await find(h.$('home-widgets').children[0],'尺寸／位置').dispatch('click');let controls=h.$('home-widgets').querySelector('.home-widget-layout');controls.querySelector('input').value='310';controls.querySelector('select').value='2';await find(controls,'套用尺寸').dispatch('click');assert.equal(h.prefs().homeWidgetHeights.pinned,310);assert.equal(h.prefs().homeWidgetSpans.pinned,2);await find(h.$('home-widgets').querySelector('.home-widget-layout'),'後移 →').dispatch('click');assert.deepEqual(h.prefs().homeWidgets,['groups','pinned']);await h.$('home-layout-edit').dispatch('click');assert.equal(h.$('home-widgets').querySelector('.home-widget-layout'),null);assert.equal(h.$('home-layout-toolbar').hidden,true);await h.$('home-layout-edit').dispatch('click');await h.$('home-layout-reset').dispatch('click');assert.deepEqual(h.prefs().homeWidgetHeights,{});assert.deepEqual(h.prefs().homeWidgetSpans,{});assert.deepEqual(h.errors,[]);
});

test('renderer settings notification refreshes home editing controls without a navigation or unrelated preference update',async()=>{
 const h=setup();await h.ui.activate();const source=fs.readFileSync(require.resolve('../src/renderer'),'utf8'),body=source.split('onChange:(settings,changed)=>{')[1].split('\n  }});')[0],apply=vm.runInNewContext('(settings,changed)=>{'+body+'}',{window:h.window,defaults:{},render(){}});h.window.favoritesUI.render=()=>{};let redraws=0;const original=h.window.homeUI;h.window.homeUI={...original,settingsChanged:()=>{redraws++;original.settingsChanged();}};apply(h.prefs(),['layoutEditing']);assert.equal(redraws,1);
});

test('home tracking summary and function directory route to canonical pages and preserve existing widget choices',async()=>{
 const h=setup({homeWidgets:['tracking']}),visits=[],M=require('../src/function-directory');h.window.studioFunctionDirectory=M;h.window.everythingTrackingUI={open:id=>visits.push(['tracking',id])};h.window.everythingAPI={copyQuery:async id=>visits.push(['copy',id])};
 h.setResult({counts:{},tracking:{engine:{enabled:true,configured:true},queries:[{id:'rule',name:'今日文件',enabled:true,count:8,checkedAt:'2026-11-16T00:00:00Z'}]},warnings:[]});await h.ui.activate();assert.match(h.$('home-widgets').textContent,/今日文件/);assert.equal(h.$('home-tracking-count').textContent,'1 個搜尋');
 await find(h.$('home-widgets'),'今日文件').dispatch('click');await find(h.$('home-widgets'),'複製搜尋條件').dispatch('click');assert.deepEqual(visits,[['tracking','rule'],['copy','rule']]);assert.deepEqual(h.prefs().homeWidgets,['tracking']);
 h.$('home-function-search').value='自訂副檔名';await h.$('home-function-search').dispatch('input');assert.equal(h.$('home-function-count').textContent,'1 項功能');await find(h.$('home-function-results'),'Everything 追蹤').dispatch('click');assert.deepEqual(visits.at(-1),['tracking',undefined]);
 for(const entry of M.entries){if(entry.page)assert.ok(Object.hasOwn(require('../src/quick-actions-model').PAGES,entry.page));if(entry.tool)assert.ok(Object.hasOwn(require('../src/quick-actions-model').TOOLS,entry.tool));if(entry.settings)assert.ok(require('../src/settings-catalog').groups.some(group=>group.id===entry.settings));}
});

test('home entry list accepts only known destinations and keeps the saved layout and global quick navigation separate', () => {
  const legacy = { homeColumns: 3, homeWidgets: ['pinned','quick'], homeWidgetSpans: { quick: 1 }, homeWidgetHeights: { pinned: 285 } };
  const prefs = Settings.normalize(legacy);
  for (const [key, value] of Object.entries(legacy)) assert.deepEqual(prefs[key], value);
  assert.deepEqual(prefs.homeQuick, Settings.DEFAULTS.homeQuick);
  assert.deepEqual(Settings.normalize({ homeQuick: ['fav','__proto__','ws','ws','constructor',{},null] }).homeQuick, ['fav','ws']);
  assert.deepEqual(Settings.normalize({ homeQuick: [] }).homeQuick, []);
  assert.deepEqual(Settings.normalize({ homeQuick: 'bad' }).homeQuick, Settings.DEFAULTS.homeQuick);
});

test('quick entry preview supports cancellation, apply and undo without changing the global toolbar', async () => {
  const h = setup({ homeQuick: ['ws','fav'], homeWidgets: ['quick'] });
  await h.ui.activate();
  const before = h.prefs();
  const toggle = k => h.$('hm-sort-' + k).querySelectorAll('button').at(-1).dispatch('click');
  h.ui.openCustomize('quick');
  await toggle('ws');
  assert.deepEqual(h.prefs(), before);
  await h.$('home-custom-cancel').dispatch('click');
  assert.deepEqual(h.prefs(), before);
  h.ui.openCustomize('quick');
  await toggle('ws');
  await toggle('repair');
  await h.$('home-custom-save').dispatch('click');
  assert.deepEqual(h.prefs(), { ...before, homeQuick: ['fav', 'repair'] });
  await h.$('home-undo').dispatch('click');
  assert.deepEqual(h.prefs(), before);
  assert.deepEqual(h.errors, []);
});

test('traditional order preserves custom heights, columns and entry choices and reports write failures', async () => {
  const h = setup({ homeQuick: ['fav'], homeWidgets: ['pinned'], homeWidgetHeights: { pinned: 244 }, homeColumns: 3 });
  await h.ui.activate();
  h.ui.openCustomize();
  await h.$('home-legacy').dispatch('click');
  const update = h.window.settingsUI.update;
  h.window.settingsUI.update = () => { throw Error('Storage blocked'); };
  await h.$('home-custom-save').dispatch('click');
  assert.equal(h.$('home-custom-dialog').open, true);
  assert.deepEqual(h.prefs().homeWidgets, ['pinned']);
  h.window.settingsUI.update = update;
  await h.$('home-custom-save').dispatch('click');
  assert.equal(h.prefs().homeWidgets[0], 'overview');
  assert.equal(h.prefs().homeColumns, 3);
  assert.deepEqual(h.prefs().homeWidgetHeights, { pinned: 244 });
  assert.deepEqual(h.prefs().homeQuick, ['fav']);
});
