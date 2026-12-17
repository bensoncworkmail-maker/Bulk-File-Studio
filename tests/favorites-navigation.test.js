'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{documentFromHTML}=require('./helpers/dom');
test('favorites import still navigates after loading rename data, while open dialogs block page changes',async()=>{
 const document=documentFromHTML(fs.readFileSync(path.join(__dirname,'../src/index.html'),'utf8')),preferences=require('../src/settings-model').normalize({startPage:'favorites'}),imports=[],errors=[],events=new Map(),item={id:'one',path:'/local/a.txt',label:'A',type:'file',tags:[],status:'ready',size:1,createdAt:'2026-10-31T00:00:00Z',updatedAt:'2026-10-31T00:00:00Z'};
 document.addEventListener=(name,fn)=>events.set(name,fn);const window={favoritesAPI:{list:async()=>({items:[item],promptIds:[]}),onChanged(){},contextStatus:async()=>({supported:false,enabled:false}),toRename:async()=>({paths:[item.path]})},favoritesModel:require('../src/favorites-model'),studioPagination:require('../src/list-pagination'),studioNavigation:require('../src/app-navigation'),settingsUI:{get:()=>preferences,refreshInfo(){},openCategory:group=>imports.push(group)},notesUI:{canLeave:()=>true,activate(){}},pathImportUI:{init(){},hasOpenDialog:()=>false},sidebarResize:{init(){}},desktopAPI:{onChanged(){}},movingUI:{hasOpenDialog:()=>false},studioShortcuts:{matches:()=>false},addEventListener(){}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/favorites.js'),'utf8'),{window,document,setTimeout,clearTimeout},{filename:'favorites.js'});await window.favoritesUI.init({isBusy:()=>false,getSelectedPaths:()=>[],addToRename:result=>imports.push(result.paths),showToast(){},showFailure:(title,error)=>errors.push(String(error.message||error))});
 await document.getElementById('btn-fav-select-all').dispatch('click');await document.getElementById('btn-fav-rename').dispatch('click');assert.deepEqual(JSON.parse(JSON.stringify(imports[0])),[item.path]);assert.equal(document.getElementById('tab-rename').getAttribute('aria-current'),'page');document.getElementById('favorite-edit-dialog').showModal();assert.equal(window.favoritesUI.show('notes'),false);assert.equal(document.getElementById('tab-rename').getAttribute('aria-current'),'page');document.getElementById('favorite-edit-dialog').close();assert.equal(window.favoritesUI.show('notes'),true);assert.equal(document.getElementById('tab-notes').getAttribute('aria-current'),'page');assert.deepEqual(errors,[]);
 assert.equal(window.favoritesUI.navigationState().view,'notes');
 window.zipUpdateUI={isBusy:()=>true};
 assert.equal(window.favoritesUI.show('file-compare'),false);
 assert.equal(window.favoritesUI.navigationState().lastBlock,'zip');
 assert.equal(window.favoritesUI.navigationState().busy,'zip');
 window.zipUpdateUI=null;
 let calls=0;
 window.productivityUI={canLeave:()=>{calls++;return false;}};
 assert.equal(window.favoritesUI.show('file-compare'),false);
 assert.equal(window.favoritesUI.navigationState().lastBlock,'productivity');
 assert.equal(window.favoritesUI.navigationState().view,'notes');
 assert.equal(calls,1);
 let activated=0;
 window.productivityUI={activateBackup(){activated++;}};
 window.settingsUI.openCategory=group=>{preferences.settingsTab=group;return window.favoritesUI.show('settings');};
 assert.equal(window.favoritesUI.show('backup'),true);
 assert.equal(preferences.settingsTab,'data');
 assert.equal(document.getElementById('tab-settings').getAttribute('aria-current'),'page');
 assert.equal(document.activeElement.id,'backup-title');
 assert.equal(activated,1);
});

test('normal startup uses the homepage by default and explicit collection activation still opens favorites',async()=>{
 async function start(activate){const document=documentFromHTML(fs.readFileSync(path.join(__dirname,'../src/index.html'),'utf8')),preferences=require('../src/settings-model').normalize(),errors=[];let homeOpened=0;document.addEventListener=()=>{};const window={favoritesAPI:{list:async()=>({items:[],promptIds:[],activate}),onChanged(){},contextStatus:async()=>({supported:false,enabled:false})},favoritesModel:require('../src/favorites-model'),studioPagination:require('../src/list-pagination'),studioNavigation:require('../src/app-navigation'),settingsUI:{get:()=>preferences,refreshInfo(){}},homeUI:{activate:()=>homeOpened++},notesUI:{canLeave:()=>true},pathImportUI:{init(){},hasOpenDialog:()=>false},sidebarResize:{init(){}},desktopAPI:{onChanged(){}},movingUI:{hasOpenDialog:()=>false},studioShortcuts:{matches:()=>false},addEventListener(){}};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/favorites.js'),'utf8'),{window,document,setTimeout,clearTimeout});await window.favoritesUI.init({isBusy:()=>false,showToast(){},showFailure:(title,error)=>errors.push(String(error.message||error))});return {document,homeOpened,errors};}
 const normal=await start(false);assert.equal(normal.document.getElementById('tab-home').getAttribute('aria-current'),'page');assert.equal(normal.document.getElementById('home-page').classList.contains('hidden'),false);assert.equal(normal.homeOpened,1);assert.deepEqual(normal.errors,[]);const explicit=await start(true);assert.equal(explicit.document.getElementById('tab-favorites').getAttribute('aria-current'),'page');assert.deepEqual(explicit.errors,[]);
});

test('dropping files and folders uses the visible favorites tag without prompting or removing existing tags', async t => {
 const os = require('node:os'), {FavoritesStore} = require('../src/favorites-store');
 const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bfs-favorite-drop-'));
 t.after(() => fs.rmSync(dir, {recursive:true, force:true}));
 const make = name => {
  const file = path.join(dir, name);
  fs.writeFileSync(file, name);
  return file;
 };
 const store = new FavoritesStore(path.join(dir, 'favorites.json'));
 const project = make('project.txt'), existing = make('existing.txt'), folder = path.join(dir, 'folder');
 fs.mkdirSync(folder);
 store.addPaths([project], ['Project']);
 store.addPaths([existing], ['Keep']);

 const document = documentFromHTML(fs.readFileSync(path.join(__dirname, '../src/index.html'), 'utf8'));
 const preferences = require('../src/settings-model').normalize({startPage:'favorites'});
 const errors = [], toasts = [];
 document.addEventListener = () => {};
 const window = {
  favoritesAPI:{
   list:async () => ({items:store.list(), promptIds:[]}),
   add:async (paths, tags) => store.addPaths(paths, tags),
   onChanged(){}, contextStatus:async () => ({supported:false, enabled:false})
  },
  favoritesModel:require('../src/favorites-model'), studioPagination:require('../src/list-pagination'),
  studioNavigation:require('../src/app-navigation'), settingsUI:{get:() => preferences, refreshInfo(){}},
  pathImportUI:{init(){}, hasOpenDialog:() => false}, sidebarResize:{init(){}}, desktopAPI:{onChanged(){}},
  movingUI:{hasOpenDialog:() => false}, studioShortcuts:{matches:() => false}, addEventListener(){}
 };
 vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../src/favorites.js'), 'utf8'), {window, document, setTimeout, clearTimeout});
 const ui = window.favoritesUI;
 await ui.init({isBusy:() => false, showToast:message => toasts.push(message), showFailure:(title,error) => errors.push([title,error])});
 const selectTag = name => document.getElementById('favorite-tags').children
  .find(button => button.children[0].textContent === name).dispatch('click');
 const tags = file => store.read().items.find(item => item.path === file).tags;
 assert.match(ui.fileDrop().hint, /新項目不加標籤/);
 const all = make('all.txt');
 await ui.fileDrop().apply([all]);
 assert.deepEqual(tags(all), []);

 await selectTag('Project');
 assert.match(ui.fileDrop().hint, /「Project」/);
 await ui.fileDrop().apply([existing, folder]);
 assert.deepEqual(tags(existing), ['Keep','Project']);
 assert.deepEqual(tags(folder), ['Project']);
 assert.equal(store.read().items.filter(item => item.path === existing).length, 1);
 assert.match(toasts.at(-1), /已套用「Project」/);
 assert.equal(fs.readFileSync(existing, 'utf8'), 'existing.txt');
 assert.equal(document.querySelector('dialog[open]'), null);

 await selectTag('未分類');
 const untagged = make('untagged.txt');
 await ui.fileDrop().apply([untagged, existing]);
 assert.deepEqual(tags(untagged), []);
 assert.deepEqual(tags(existing), ['Keep','Project']);

 await selectTag('Project');
 document.getElementById('favorite-files-layout').hidden = true;
 const workspace = make('workspace.txt');
 assert.doesNotMatch(ui.fileDrop().hint, /Project/);
 await ui.fileDrop().apply([workspace]);
 assert.deepEqual(tags(workspace), []);
 assert.deepEqual(errors, []);
 assert.equal(ui.show('notes'), true);
 assert.equal(ui.fileDrop(), null);
});
