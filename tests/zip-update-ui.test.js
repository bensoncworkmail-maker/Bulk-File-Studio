'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{documentFromHTML}=require('./helpers/dom');
const flush=async()=>{for(let i=0;i<4;i++)await new Promise(setImmediate);};
function fixture(preferences={},sourceRows){const document=documentFromHTML(fs.readFileSync(require.resolve('../src/index.html'),'utf8')),calls=[],shown=[];let progress,resolvePreview,cancel=false,pickedTarget;const rows=[{id:'add',name:'els1104/new.dart',size:123,status:'added',destination:'C:\\learning\\els1104\\new.dart'},{id:'nested',name:'els1104/widgets/picker.dart',size:50,status:'changed',destination:'C:\\learning\\els1104\\widgets\\picker.dart'},{id:'same',name:'els1104/same.dart',size:10,status:'same',destination:'C:\\learning\\els1104\\same.dart'},{id:'bad',name:'els1104/bad.dart',size:1,status:'blocked',destination:'C:\\learning\\els1104\\bad.dart',error:'無法寫入'}];const source={root:'C:\\Downloads',folder:'C:\\Downloads',canUp:false,rows:[{id:'archive',name:'patch.zip',kind:'zip',size:200,modified:''},{id:'folder',name:'other',kind:'folder',size:0,modified:''}]},target={root:'C:\\learning',folder:'C:\\learning',canUp:false,rows:[{id:'target-folder',name:'els1104',kind:'folder',size:0,modified:''},{id:'target-file',name:'existing.dart',kind:'file',size:100,modified:''}]};if(sourceRows)source.rows=sourceRows;let state={batchLimit:50,files:[],sourceFolders:['C:\\Downloads'],targetFolders:['C:\\learning'],roots:[],runs:[],selected:{},browsers:{source,target}},api={onProgress:fn=>progress=fn,command:async(action,value)=>{calls.push([action,value]);if(['state','refresh-locations','refresh-browser','browse-source','choose-source-folder'].includes(action))return state;if(['choose-zip','choose-latest','source-open'].includes(action)){state={...state,files:rows,roots:['els1104'],selected:{...state.selected,zipPath:'C:\\Downloads\\patch.zip'}};return state;}if(action==='save-target'){state={...state,savedTargets:[state.selected.target,...(state.savedTargets||[]).filter(path=>path!==state.selected.target)]};return state;}if(action==='select-saved-target'){state={...state,selected:{...state.selected,target:state.savedTargets[value]}};return state;}if(action==='forget-target'){state={...state,savedTargets:[],targetFolders:[]};return state;}if(action==='choose-target'){if(pickedTarget===null)return {canceled:true};state={...state,selected:{...state.selected,target:pickedTarget??target.folder}};return state;}if(action==='target-enter'){state={...state,selected:{...state.selected,target:'C:\\learning\\els1104'},browsers:{source,target:{...target,folder:'C:\\learning\\els1104',canUp:true,rows:[]}}};return state;}if(action==='preview')return new Promise(resolve=>resolvePreview=structureWarning=>resolve({token:'plan',rows,target:state.selected.target,sourceRoot:value,structureWarning}));if(action==='apply')return cancel?{canceled:true}:{id:'run',status:'completed',applied:2,restored:0,rows:[]};if(action==='batch-extract')return {rows:[{status:'completed',archive:'C:/Downloads/patch.zip',destination:'C:/projects/patch',count:1}]};if(action==='cancel')return {requested:true};}},window={zipUpdateView:require('../src/zip-update-view'),settingsUI:{get:()=>preferences,update:patch=>Object.assign(preferences,patch)},zipUpdateAPI:api,zipUpdateTree:require('../src/zip-update-tree'),favoritesUI:{show:key=>{shown.push(key);document.getElementById('zip-update-page').classList.remove('hidden');window.zipUpdateUI.activate();return true;}}};for(const script of ['location-options','zip-update-ui'])vm.runInNewContext(fs.readFileSync(require.resolve('../src/'+script),'utf8'),{window,document,console,setTimeout});const $=id=>document.getElementById('zip-update-'+id),click=async id=>{$(id).dispatch('click');await flush();},check=id=>$('rows').querySelectorAll('input').find(el=>el.dataset.id===id),folder=name=>$('rows').querySelectorAll('input').find(el=>el.dataset.folder===name);return {preferences,document,window,$,calls,shown,click,check,folder,progress:(...a)=>progress(...a),finish:warning=>resolvePreview(warning),pickTarget:value=>pickedTarget=value,cancel:v=>cancel=v,async compare(){await click('choose');$('target').dispatch('click');await flush();}};}
test('ZIP is a real page and inline source and target lists load alongside remembered locations',async()=>{const h=fixture();h.window.zipUpdateUI.open();await flush();assert.deepEqual(h.shown,['zip']);assert.equal(h.$('page').tagName,'SECTION');assert.equal(h.document.getElementById('zip-update-dialog'),null);assert.ok(h.$('sources').textContent.includes('Downloads'));assert.ok(h.$('source-browser-rows').textContent.includes('patch.zip'));assert.ok(h.$('target-browser-rows').textContent.includes('existing.dart'));const zip=h.$('source-browser-rows').querySelectorAll('button').find(b=>b.textContent.includes('patch.zip'));zip.dispatch('click');await flush();assert.ok(h.calls.some(c=>c[0]==='source-open'&&c[1]==='archive'));assert.ok(h.$('rows').textContent.includes('els1104'));});
test('folder selection is tri-state, supports nested collapse and never enables same or blocked files',async()=>{const h=fixture();h.window.zipUpdateUI.open();await flush();await h.compare();assert.equal(h.window.zipUpdateUI.isBusy(),true);h.progress({phase:'compare',current:1,total:4,name:'new.dart'});assert.ok(h.$('status').textContent.includes('1／4'));h.finish();await flush();h.$('filter').value='all';await h.$('filter').dispatch('change');assert.ok(h.folder('els1104').checked);assert.equal(h.check('same'),undefined);const parent=h.$('rows').querySelectorAll('button').find(b=>b.title==='els1104');await parent.dispatch('click');assert.equal(h.check('same').disabled,true);assert.equal(h.check('bad').disabled,true);assert.equal(h.check('nested'),undefined);const widgets=h.$('rows').querySelectorAll('button').find(b=>b.title==='els1104/widgets');await widgets.dispatch('click');assert.ok(h.check('nested'));h.check('add').checked=false;await h.check('add').dispatch('change');assert.ok(h.folder('els1104').indeterminate);assert.equal(h.check('same').disabled,true);h.folder('els1104').checked=true;await h.folder('els1104').dispatch('change');assert.ok(h.check('add').checked);await h.click('collapse-all');assert.equal(h.check('add'),undefined);assert.ok(h.$('apply').textContent.includes('2'));await h.click('apply');const call=h.calls.find(c=>c[0]==='apply');assert.equal([...call[1].ids].sort().join(','),'add,nested');assert.equal(h.$('apply').disabled,true);assert.ok(h.$('status').textContent.includes('已套用 2'));});
test('target browser navigation and source root changes invalidate comparison while native cancel preserves selection',async()=>{const h=fixture();h.window.zipUpdateUI.open();await flush();await h.compare();h.finish();await flush();h.cancel(true);await h.click('apply');assert.equal(h.$('apply').disabled,false);const folder=h.$('target-browser-rows').querySelectorAll('button').find(b=>b.textContent.includes('els1104'));folder.dispatch('click');await flush();assert.equal(h.$('target-path').textContent,'C:\\learning\\els1104');assert.equal(h.$('apply').disabled,true);assert.equal(h.calls.filter(c=>c[0]==='preview').length,2);h.finish();await flush();h.$('root').value='els1104';h.$('root').dispatch('change');await flush();assert.equal(h.calls.at(-1)[0],'preview');assert.equal(h.calls.at(-1)[1],'els1104');h.finish();await flush();assert.equal(h.$('apply').disabled,false);});
test('search reveals nested matching files and folder toggles affect only filtered eligible descendants',async()=>{const h=fixture();h.window.zipUpdateUI.open();await flush();await h.compare();h.finish();await flush();h.$('query').value='picker.dart';await h.$('query').dispatch('input');assert.ok(h.check('nested'));assert.equal(h.check('add'),undefined);h.folder('els1104').checked=false;await h.folder('els1104').dispatch('change');h.$('query').value='';await h.$('query').dispatch('input');assert.equal(h.check('add'),undefined);const parent=h.$('rows').querySelectorAll('button').find(b=>b.title==='els1104');await parent.dispatch('click');assert.equal(h.check('add').checked,true);assert.equal(h.$('apply').textContent.includes('1'),true);});
test('folder expansion is collapsed by default, remembered across reloads, and preview moves to results',async()=>{const preferences={},h=fixture(preferences);h.window.zipUpdateUI.open();await flush();await h.compare();h.finish();await flush();assert.equal(h.check('add'),undefined);assert.equal(h.$('setup').open,true);assert.equal(h.$('comparison').scrolled.block,'start');let toggle=h.$('rows').querySelectorAll('button').find(b=>b.title==='els1104');await toggle.dispatch('click');assert.ok(h.check('add'));assert.deepEqual([...preferences.zipUpdateView.expanded],['els1104']);const next=fixture(JSON.parse(JSON.stringify(preferences)));next.window.zipUpdateUI.open();await flush();await next.compare();next.finish();await flush();assert.ok(next.check('add'));await next.click('collapse-all');assert.equal(next.check('add'),undefined);const final=fixture(next.preferences);final.window.zipUpdateUI.open();await flush();await final.compare();final.finish();await flush();assert.equal(final.check('add'),undefined);await final.click('go-setup');assert.equal(final.$('setup').open,true);assert.equal(final.$('setup').scrolled.block,'start');});
test('each table header saves its own sort and updates accessible sort direction',async()=>{const preferences={},h=fixture(preferences);h.window.zipUpdateUI.open();await flush();const sort=key=>h.$('page').querySelectorAll('[data-zip-sort]').find(b=>b.getAttribute('data-zip-sort')===key);await sort('source:size').dispatch('click');assert.equal(preferences.zipUpdateView.sorts.source.key,'size');await sort('source:size').dispatch('click');assert.equal(preferences.zipUpdateView.sorts.source.direction,'desc');assert.equal(sort('source:size').parentElement.getAttribute('aria-sort'),'descending');await sort('target:modified').dispatch('click');await sort('compare:destination').dispatch('click');assert.equal(preferences.zipUpdateView.sorts.target.key,'modified');assert.equal(preferences.zipUpdateView.sorts.compare.key,'destination');assert.equal(preferences.zipUpdateView.sorts.source.direction,'desc');const next=fixture(preferences);next.window.zipUpdateUI.open();await flush();const restored=next.$('page').querySelectorAll('[data-zip-sort]').find(b=>b.getAttribute('data-zip-sort')==='source:size');assert.equal(restored.parentElement.getAttribute('aria-sort'),'descending');});

test('saved target controls keep the active comparison and removal only clears location lists',async()=>{const h=fixture();h.window.zipUpdateUI.open();await flush();await h.compare();h.finish();await flush();await h.click('save-target');assert.equal(h.$('save-target').disabled,true);assert.ok(h.$('targets').querySelectorAll('optgroup').some(g=>g.label==='已儲存的常用位置'));assert.equal(h.$('apply').disabled,false);await h.click('forget-target');const call=h.calls.find(c=>c[0]==='forget-target');assert.equal(call[1].kind,'saved');assert.equal(call[1].index,0);assert.equal(h.$('targets').value,'');assert.equal(h.$('target-path').textContent,'C:\\learning');assert.equal(h.$('apply').disabled,false);assert.equal(h.$('forget-target').disabled,true);});

test('target panel picker updates the destination and structure warning in the comparison',async()=>{
 const h=fixture();h.window.zipUpdateUI.open();await flush();
 assert.ok(h.$('target-panel').contains(h.$('target')));
 assert.notEqual(h.$('target').parentElement,h.$('apply').parentElement);
 await h.compare();h.finish('目錄結構可能不符。');await flush();
 assert.equal(h.$('compare-target').textContent,'C:\\learning');
 assert.match(h.$('compare-root').textContent,/保留 ZIP 完整層級/);
 assert.equal(h.$('structure-warning').hidden,false);
 assert.ok(h.$('rows').querySelectorAll('td').some(cell=>cell.textContent==='C:\\learning\\els1104'));
 h.pickTarget(null);await h.click('target');
 assert.equal(h.$('apply').disabled,false);
 assert.equal(h.$('structure-warning').hidden,false);
 h.pickTarget('C:\\new-target');await h.click('target');
 assert.equal(h.$('compare-target').textContent,'C:\\new-target');
 assert.equal(h.$('apply').disabled,true);
 assert.equal(h.calls.filter(([action])=>action==='preview').length,2);
 h.finish();await flush();
 assert.equal(h.$('structure-warning').hidden,true);
 assert.equal(h.$('apply').disabled,false);
});

test('footer quick switch lists saved locations and rebuilds the comparison for the selected target',async()=>{
 const h=fixture();h.window.zipUpdateUI.open();await flush();
 const quick=h.$('quick-target');
 assert.equal(quick.parentElement,h.$('apply').parentElement);
 assert.equal(quick.disabled,true);
 assert.equal(quick.querySelectorAll('option').length,1); // Recent locations are not in this list.
 await h.compare();h.finish();await flush();
 await h.click('save-target');
 assert.equal(quick.disabled,false);
 assert.match(quick.textContent,/C:\\learning（目前）/);
 h.pickTarget('C:\\models');await h.click('target');h.finish();await flush();
 await h.click('save-target');
 const choices=quick.querySelectorAll('option');
 assert.deepEqual(choices.map(option=>option.textContent),['常用目標','C:\\models（目前）','C:\\learning']);
 const previews=h.calls.filter(call=>call[0]==='preview').length;
 quick.value=choices[1].value;await quick.dispatch('change');await flush();
 assert.equal(h.calls.filter(call=>call[0]==='preview').length,previews);
 quick.value=choices[2].value;await quick.dispatch('change');await flush();
 assert.deepEqual(h.calls.slice(-2),[['select-saved-target',1],['preview','']]);
 assert.equal(h.$('compare-target').textContent,'C:\\learning');
 assert.equal(h.$('apply').disabled,true);
 h.finish();await flush();
 assert.equal(h.$('apply').disabled,false);
 assert.equal(quick.value,'');assert.equal(quick.title,'目前目標：C:\\learning');
 assert.match(quick.textContent,/C:\\learning（目前）/);
 await h.click('forget-target');
 assert.equal(quick.disabled,true);
});

test('ZIP panel handles remember mouse and keyboard changes independently',async()=>{
 const prefs={},h=fixture(prefs),handle=(kind,ui=h)=>ui.$('page').querySelector('[data-zip-resize="'+kind+'"]');
 const source=handle('source');source.setPointerCapture=()=>{};
 await source.dispatch('pointerdown',{button:0,pointerId:1,clientY:300});
 await source.dispatch('pointermove',{pointerId:1,clientY:364});
 assert.equal(source.getAttribute('aria-valuenow'),'244');
 assert.equal(prefs.zipUpdateView,undefined);
 await source.dispatch('pointerup',{pointerId:1});
 await handle('target').dispatch('keydown',{key:'ArrowUp'});
 await handle('compare').dispatch('keydown',{key:'ArrowDown'});
 await handle('split').dispatch('keydown',{key:'ArrowRight'});
 const reopened=fixture(prefs);
 for(const [kind,value] of [['source',244],['target',164],['compare',316],['split',52]])assert.equal(handle(kind,reopened).getAttribute('aria-valuenow'),String(value));
 await handle('target',reopened).dispatch('dblclick');
 assert.equal(prefs.zipUpdateView.layout.target,180);
 assert.equal(prefs.zipUpdateView.layout.source,244);
});

test('ZIP creation remembers each height and both column splits, and resets only the creation layout',async()=>{
 const prefs={zipUpdateView:{layout:{'batch-target':200}}},h=fixture(prefs);
 const handle=(key,ui=h)=>ui.$('page').querySelector('[data-zip-resize="'+key+'"]');
 const heights=['profile','source','include','exclude','output','preview','result'];
 for(const name of heights)await handle('create-'+name).dispatch('keydown',{key:'ArrowDown'});
 const split=handle('create-split');
 split.parentElement.clientWidth=1014;
 split.setPointerCapture=()=>{};
 await split.dispatch('pointerdown',{button:0,pointerId:4,clientX:400});
 await split.dispatch('pointermove',{pointerId:4,clientX:500});
 await split.dispatch('pointerup',{pointerId:4});
 await handle('create-rule-split').dispatch('keydown',{key:'ArrowLeft'});
 const reopened=fixture(prefs);
 assert.equal(handle('create-split',reopened).getAttribute('aria-valuetext'),'72%');
 assert.equal(handle('create-rule-split',reopened).getAttribute('aria-valuetext'),'48%');
 const {dimensions}=require('../src/zip-update-view');
 for(const name of heights){
  const key='create-'+name;
  assert.equal(handle(key,reopened).getAttribute('aria-valuenow'),String(dimensions[key].initial+16));
 }
 await handle('create-exclude',reopened).dispatch('dblclick');
 assert.equal(prefs.zipUpdateView.layout['create-exclude'],dimensions['create-exclude'].initial);
 assert.equal(prefs.zipUpdateView.layout['create-include'],dimensions['create-include'].initial+16);
 await reopened.document.getElementById('zip-create-reset-layout').dispatch('click');
 for(const [key,{initial,auto}] of Object.entries(dimensions)){
  if(key.startsWith('create-'))assert.equal(prefs.zipUpdateView.layout[key],auto?null:initial);
 }
 assert.equal(prefs.zipUpdateView.layout['batch-target'],200);
});

test('ZIP source, target and comparison rows dispatch their own menu selection',async()=>{
 const h=fixture();h.window.zipUpdateUI.open();await flush();
 const row=(kind,text)=>h.$(kind+'-browser-rows').querySelectorAll('tr').find(tr=>tr.textContent.includes(text));
 await row('source','patch.zip').dispatch('contextmenu');await flush();
 assert.equal(h.calls.at(-1)[1].id,'archive');assert.equal(h.calls.at(-1)[1].panel,'source');
 await row('target','existing.dart').dispatch('keydown',{key:'F10',shiftKey:true});await flush();
 assert.equal(h.calls.at(-1)[1].kind,'file');assert.equal(h.calls.at(-1)[1].panel,'target');
 await h.compare();h.finish();await flush();
 await h.$('rows').querySelector('tr').dispatch('contextmenu');await flush();
 assert.equal(h.calls.at(-1)[1].folder,'els1104');assert.equal(h.calls.at(-1)[1].target,'C:\\learning');
});

test('ZIP drop notice is visible only during an external file drag',async()=>{
 const h=fixture(),page=h.$('page'),drop=h.$('drop');
 const dataTransfer={types:['Files'],files:[{name:'plain.txt'}]};
 assert.equal(drop.hidden,true);
 await page.dispatch('dragover',{dataTransfer:{types:['text/plain']}});
 assert.equal(drop.hidden,true);
 await page.dispatch('dragenter',{dataTransfer});
 assert.equal(drop.hidden,false);
 await page.dispatch('dragleave',{dataTransfer,relatedTarget:h.$('choose')});
 assert.equal(drop.hidden,false);
 await page.dispatch('dragleave',{dataTransfer,relatedTarget:null});
 assert.equal(drop.hidden,true);
 await page.dispatch('dragover',{dataTransfer});
 await page.dispatch('drop',{dataTransfer});
 assert.equal(drop.hidden,true);
 assert.match(h.$('status').textContent,/請拖入 ZIP/);
});

function batchFixture(rows,preferences={},encrypted=(archive,index)=>index===0){
 const h=fixture({zipStartMode:'normal',...preferences}),api=h.window.zipUpdateAPI;
 let trackingRows=rows,token='snapshot',folder='';
 const listings={'/zip':[{id:'nested',name:'nested',kind:'folder'},{id:'a',name:'a.zip',kind:'zip',size:10},{id:'b',name:'b.zip',kind:'zip',size:20}],'/zip/nested':[{id:'c',name:'c.zip',kind:'zip',size:30}]};
 let sourceFolders=[];const batchState=()=>({target:'/out',savedTargets:['/out'],batchLimit:50,sourceFolders,sourceBrowser:{root:'/zip',folder,canUp:folder==='/zip/nested',rows:listings[folder]||[]}});
 const trackingList=async()=>({queries:[{id:preferences.queryId||'query',name:'下載資料夾',enabled:true,snapshot:{token,rows:trackingRows}}]});
 Object.assign(h.window,{
  tableSelection:require('../src/table-selection'),
  everythingResultColumns:require('../src/everything-result-columns'),
  everythingViewSettings:require('../src/everything-view-settings'),
  everythingTrackingView:require('../src/everything-tracking-view'),
  everythingAPI:{trackingList,trackingRefresh:trackingList,trackingAction:async(id,token,indices,action)=>h.calls.push(['tracking-action',id,token,...indices,action])}
 });
 const compareCommand=api.command;
 api.command=async(action,value)=>{
  if(!action.startsWith('batch-'))return compareCommand(action,value);
  h.calls.push([action,value]);
  if(action==='batch-state'||action==='batch-remember-sources')return batchState();
  if(action==='batch-choose-folder'){folder='/zip';sourceFolders=['/zip'];return batchState();}
  if(action==='batch-browse-folder'){folder=sourceFolders[value];return batchState();}
  if(action==='batch-source-enter'){folder='/zip/nested';return batchState();}
  if(action==='batch-source-up'){folder='/zip';return batchState();}
  if(action==='batch-source-add')return {rows:value.map(id=>({path:folder+'/'+id+'.zip',name:id+'.zip',type:'file',size:10})),errors:[]};
  if(action==='batch-save-folder'){sourceFolders=[folder,...sourceFolders];return batchState();}
  if(action==='batch-forget-folder'){sourceFolders=sourceFolders.filter((_,i)=>i!==value);return batchState();}
  if(action==='batch-select-target')return batchState();
  if(action==='batch-add-tracking')return {rows:value.indices.map(i=>trackingRows[i]),errors:[]};
  if(action==='batch-add-paths')return {rows:value.map(path=>({path,name:path.split('/').at(-1),type:'file'})),errors:[]};
  if(action==='batch-preview')return {token:'plan',rows:value.paths.map((archive,index)=>({id:'zip'+index,archive,outputs:[{path:'/out/output',directory:true}],encrypted:encrypted(archive,index)}))};
  if(action==='batch-run')return {rows:[{id:'zip0',status:'completed',archive:'/zip/a.zip',destination:'/out/output',count:1}],token:'result'};
  if(action==='batch-recycle')return {rows:[{id:'zip0',recycled:true}]};
  return {canceled:true};
 };
 api.addDropped=async files=>api.command('batch-add-paths',files.map(file=>'/zip/'+file.name));
 const context={window:h.window,document:h.document,console,setTimeout};
 for(const file of ['location-options','zip-batch-ui','zip-update-ui'])vm.runInNewContext(fs.readFileSync(require.resolve('../src/'+file),'utf8'),context);
 const batch=id=>h.document.getElementById('zip-batch-'+id);
 return {...h,batch,replaceSnapshot(rows){token+='-new';trackingRows=rows;},async track(){
  h.window.zipUpdateUI.open();await flush();
  batch('tracking').open=true;await batch('tracking').dispatch('toggle');await flush();
 }};
}
const zipItem=name=>({name:name+'.zip',path:'/zip/'+name+'.zip',type:'file',size:10});

test('normal mode adds multiline and dropped ZIPs, remembers the extract mode and uses per-file passwords',async()=>{
 const h=batchFixture([]);
 h.window.zipUpdateUI.open();await flush();
 assert.equal(h.$('normal').hidden,false);
 assert.equal(h.$('compare-actions').hidden,true);
 const b=h.batch;
 assert.equal(require('../src/settings-model').normalize().zipDefaultExtractMode,'direct');
 assert.equal(b('extract-mode').value,'direct');
 assert.equal(b('run').disabled,true);
 b('paths').value='"/zip/a.zip"\n/zip/a.zip';
 await b('paths').dispatch('input');await b('add').dispatch('click');await flush();
 await h.$('page').dispatch('drop',{dataTransfer:{types:['Files'],files:[{name:'b.zip'}]}});
 await flush();
 assert.deepEqual(h.calls.filter(([action])=>action==='batch-add-paths').map(([,paths])=>Array.from(paths)),[['/zip/a.zip'],['/zip/b.zip']]);
 assert.match(b('sources').textContent,/a\.zip.*b\.zip/);
 await b('sources').querySelectorAll('button')[1].dispatch('click');
 b('extract-mode').value='folder';await b('extract-mode').dispatch('change');
 assert.equal(h.preferences.zipDefaultExtractMode,'folder');
 await h.click('mode-compare');await h.click('mode-normal');
 assert.equal(b('extract-mode').value,'folder');
 b('extract-mode').value='direct';await b('extract-mode').dispatch('change');
 assert.equal(h.preferences.zipDefaultExtractMode,'direct');
 await b('preview-button').dispatch('click');await flush();
 assert.equal(h.calls.at(-1)[1].mode,'direct');
 assert.match(b('preview').textContent,/\/out\/output/);
 assert.equal(b('run').disabled,true);
 const password=b('preview').querySelector('input');
 password.value='TEMP';await password.dispatch('input');
 assert.equal(b('run').disabled,false);
 await b('run').dispatch('click');await flush();
 assert.equal(password.value,'');
 assert.equal(h.calls.find(([action])=>action==='batch-run')[1].passwords.zip0,'TEMP');
 assert.equal(b('result').hidden,false);
 await b('open').dispatch('click');await flush();
 assert.deepEqual(h.calls.at(-1),['batch-open-target','result']);
 await b('recycle').dispatch('click');await flush();
 assert.match(b('result-rows').textContent,/已移到資源回收筒/);
 await h.click('mode-compare');
 assert.equal(h.$('normal').hidden,true);
 assert.equal(h.$('compare-actions').hidden,false);
});

test('Everything ZIP picker sorts persistently and supports ctrl toggles and shift range in visible order',async()=>{
 const h=batchFixture([zipItem('c'),zipItem('a'),zipItem('b'),{name:'other.txt',path:'/zip/other.txt',type:'file'}]);
 await h.track();
 const table=h.batch('tracking-rows'),row=name=>table.querySelectorAll('tr').find(tr=>tr.textContent.includes(name+'.zip'));
 const picked=()=>table.querySelectorAll('input').filter(el=>el.checked).map(el=>el.getAttribute('aria-label').split(' ')[1]);
 await row('a').dispatch('click',{ctrlKey:true});
 assert.deepEqual(picked(),['a.zip']);
 await row('a').dispatch('keydown',{key:'ArrowRight',shiftKey:true});
 assert.deepEqual(picked(),['a.zip','b.zip']);
 assert.equal(h.document.activeElement,row('b'));
 await row('b').dispatch('keydown',{key:'ArrowDown',ctrlKey:true});
 assert.deepEqual(picked(),['a.zip','b.zip']);
 assert.equal(h.document.activeElement,row('c'));
 await row('c').dispatch('click',{shiftKey:true});
 assert.deepEqual(picked(),['a.zip','b.zip','c.zip']);
 const header=h.batch('tracking').querySelector('[data-zip-batch-sort="name"]');
 await header.dispatch('click');
 assert.equal(h.preferences.everythingSortStates.query.direction,'desc');
 assert.deepEqual(picked(),['c.zip','b.zip','a.zip']);
 await row('b').dispatch('contextmenu',{type:'contextmenu',ctrlKey:true});
 assert.deepEqual(picked(),['c.zip','a.zip']);
 await row('b').dispatch('keydown',{key:' '});
 assert.deepEqual(picked(),['c.zip','b.zip','a.zip']);
 await row('b').dispatch('keydown',{key:' '});
 assert.deepEqual(picked(),['c.zip','a.zip']);
 await h.batch('add-tracking').dispatch('click');await flush();
 assert.deepEqual(Array.from(h.calls.findLast(call=>call[0]==='batch-add-tracking')[1].indices),[1,0]);
 assert.match(h.batch('sources').textContent,/a\.zip.*c\.zip/);
});

test('double-clicking a sorted tracking result opens the ZIP or locates its original snapshot row',async()=>{
 const h=batchFixture([zipItem('b'),zipItem('a')]);await h.track();
 const row=h.batch('tracking-rows').querySelector('tr'),[name,location]=row.querySelectorAll('td').slice(1,3);
 assert.match(name.textContent,/a\.zip/);
 await name.dispatch('dblclick',{button:0});await flush();
 await location.dispatch('dblclick',{button:0});await flush();
 assert.deepEqual(h.calls.filter(([action])=>action==='tracking-action'),[
  ['tracking-action','query','snapshot',1,'open'],
  ['tracking-action','query','snapshot',1,'show']
 ]);
 assert.ok(!h.calls.some(([action])=>action==='batch-add-tracking'));
});

test('Everything ZIP keyboard selection crosses pages and respects the batch limit',async()=>{
 const h=batchFixture(Array.from({length:76},(_,i)=>zipItem('archive-'+i)));
 await h.track();
 const table=h.batch('tracking-rows'),row=name=>table.querySelectorAll('tr').find(tr=>tr.textContent.includes(name+'.zip'));
 await row('archive-74').dispatch('keydown',{key:'ArrowDown',shiftKey:true});
 assert.equal(h.document.activeElement,row('archive-75'));
 await row('archive-75').dispatch('keydown',{key:'a',ctrlKey:true});
 assert.match(h.batch('tracking-summary').textContent,/已勾選 50 個/);
 assert.match(h.$('status').textContent,/最多勾選 50 個/);
});


test('plain row click replaces Ctrl+A and checked paths survive a reordered snapshot and reopening',async()=>{
 const queryId='f23fb14a-df99-49bf-b1c0-899609013aa6';
 const h=batchFixture([zipItem('b'),zipItem('a'),zipItem('c')],{queryId});
 await h.track();
 const picked=fixture=>fixture.batch('tracking-rows').querySelectorAll('input').filter(input=>input.checked).map(input=>input.getAttribute('aria-label'));
 const row=name=>h.batch('tracking-rows').querySelectorAll('tr').find(tr=>tr.textContent.includes(name+'.zip'));
 await row('a').dispatch('keydown',{key:'a',ctrlKey:true});
 assert.equal(picked(h).length,3);
 await row('b').dispatch('click');
 assert.deepEqual(picked(h),['選取 b.zip']);
 h.replaceSnapshot([zipItem('c'),zipItem('b'),zipItem('a')]);
 await h.batch('refresh').dispatch('click');await flush();
 assert.deepEqual(picked(h),['選取 b.zip']);
 const saved=require('../src/settings-model').normalize(JSON.parse(JSON.stringify(h.preferences)));
 const reopened=batchFixture([zipItem('b'),zipItem('c')],{...saved,queryId});
 await reopened.track();
 assert.deepEqual(picked(reopened),['選取 b.zip']);
 await h.batch('add-tracking').dispatch('click');await flush();
 assert.deepEqual(Array.from(h.calls.findLast(call=>call[0]==='batch-add-tracking')[1].indices),[1]);
 assert.deepEqual(picked(h),['選取 b.zip']);
});

test('normal mode starts directly, reuses a batch password, and accepts a per-ZIP override',async()=>{
 const h=batchFixture([],{},archive=>!archive.endsWith('plain.zip'));
 h.window.zipUpdateUI.open();await flush();
 const b=h.batch;
 b('paths').value='/zip/a.zip\n/zip/b.zip';
 await b('add').dispatch('click');await flush();
 assert.equal(b('run').disabled,false);
 await b('run').dispatch('click');await flush();
 assert.equal(h.calls.at(-1)[0],'batch-preview');
 assert.equal(b('password-options').open,true);
 b('shared-password').value='common';
 await b('shared-password').dispatch('input');
 const override=b('preview').querySelectorAll('input')[1];
 override.value='other';
 await b('run').dispatch('click');await flush();
 assert.equal(JSON.stringify(h.calls.at(-1)[1].passwords),JSON.stringify({zip0:'common',zip1:'other'}));
 assert.equal(b('shared-password').value,'');
 assert.equal(override.value,'');

 const direct=batchFixture([],{},()=>false);
 direct.window.zipUpdateUI.open();await flush();
 direct.batch('paths').value='/zip/plain.zip';
 await direct.batch('add').dispatch('click');await flush();
 await direct.batch('run').dispatch('click');await flush();
 assert.deepEqual(direct.calls.slice(-2).map(([action])=>action),['batch-preview','batch-run']);
 assert.equal(direct.batch('result').hidden,false);
});

test('normal mode remembers its own column order and independently resized panels',async()=>{
 const h=batchFixture([]);
 h.window.zipUpdateUI.open();await flush();
 const b=h.batch;
 b('paths').value='/zip/z.zip\n/zip/a.zip';
 await b('add').dispatch('click');await flush();
 assert.match(b('sources').textContent,/a\.zip.*z\.zip/);
 const header=b('source-table').querySelector('[data-zip-batch-source-sort="name"]');
 await header.dispatch('click');
 assert.match(b('sources').textContent,/z\.zip.*a\.zip/);
 assert.equal(header.parentElement.getAttribute('aria-sort'),'descending');
 assert.match(header.textContent,/▼/);
 const handle=key=>h.$('normal').querySelector('[data-zip-resize="'+key+'"]');
 await handle('batch-tracking').dispatch('keydown',{key:'ArrowDown'});
 await handle('batch-split').dispatch('keydown',{key:'ArrowLeft'});
 assert.equal(h.preferences.zipUpdateView.layout['batch-tracking'],216);
 assert.equal(h.preferences.zipUpdateView.layout['batch-split'],62);
 assert.equal(h.preferences.zipUpdateView.layout.split,50);
 const reopened=batchFixture([],h.preferences);
 const styles=new Map();
 reopened.$('page').style.setProperty=(name,value)=>styles.set(name,value);
 reopened.window.zipUpdateUI.open();await flush();
 assert.equal(styles.get('--zip-batch-tracking-height'),'216px');
 assert.equal(styles.get('--zip-batch-source-fr'),'62fr');
 reopened.batch('paths').value='/zip/a.zip\n/zip/z.zip';
 await reopened.batch('add').dispatch('click');await flush();
 assert.match(reopened.batch('sources').textContent,/z\.zip.*a\.zip/);
});

test('opening text comparison from a ZIP result preserves filtering, scrolling and checked rows on return',async()=>{
 const h=fixture();
 const pair=[{id:'zip',name:'picker.dart'},{id:'target',name:'picker.dart'}];
 let back,opened,review;
 h.window.textCompareUI={openZip:(sources,onBack,context)=>{opened=sources;back=onBack;review=context;h.$('page').classList.add('hidden');return true;}};
 const command=h.window.zipUpdateAPI.command;
 h.window.zipUpdateAPI.command=(action,value)=>{
  if(action==='text-compare'){h.calls.push([action,value]);return Promise.resolve(pair);}
  if(action==='text-review'){
   h.calls.push([action,value]);return Promise.resolve({id:value.id,review:value.reset?null:{kind:value.choices[0]==='current'?'current':'merged',size:12},revision:1});
  }
  return command(action,value);
 };
 h.window.zipUpdateUI.open();
 await flush();
 await h.compare();
 h.finish();
 await flush();
 h.$('query').value='picker.dart';
 await h.$('query').dispatch('input');
 await h.click('select-none');
 const scroll=h.$('page').querySelector('.zip-update-scroll');
 scroll.scrollTop=180;
 const button=h.$('rows').querySelector('.zip-text-compare-action');
 const label=button.closest('tr').querySelector('.zip-tree-label');
 let doubleOpen;
 button.click=()=>{doubleOpen=button.dispatch('click');};
 await label.dispatch('dblclick',{shiftKey:true});
 assert.equal(opened,undefined);
 await label.dispatch('dblclick');await doubleOpen;
 assert.equal(opened,pair);
 assert.equal(h.calls.at(-1)[0],'text-compare');
 assert.equal(h.calls.at(-1)[1].id,'nested');
 const requests=h.calls.length;
 scroll.scrollTop=0;
 assert.equal(back(),true);
 assert.equal(h.calls.length,requests);
 assert.equal(h.$('query').value,'picker.dart');
 assert.equal(scroll.scrollTop,180);
 assert.equal(h.check('nested').checked,false);
 assert.equal(h.$('apply').disabled,true);
 await h.$('rows').querySelector('.zip-text-compare-action').dispatch('click');
 await review.stage({choices:['current']});assert.equal(back(),true);
 assert.equal(h.check('nested').disabled,true);
 assert.match(h.$('rows').textContent,/保留現有/);
 await h.click('select-all');
 assert.equal(h.check('nested').checked,false);
 await h.$('rows').querySelector('.zip-text-compare-action').dispatch('click');
 await review.stage({choices:['both']});assert.equal(back(),true);
 assert.equal(h.check('nested').checked,true);
 assert.match(h.$('rows').textContent,/已暫存合併內容/);
 await h.click('apply');
 assert.equal(h.calls.find(([action])=>action==='apply')[1].revision,1);
});


test('batch folder browsing multi-selects ZIPs across locations without replacing the extraction queue',async()=>{
 const h=batchFixture([]);h.window.zipUpdateUI.open();await flush();const b=h.batch;
 await b('pick-folder').dispatch('click');await flush();
 assert.equal(b('source-location').textContent,'/zip');assert.equal(b('folders').value,'0');
 assert.equal(b('folder-rows').querySelectorAll('input').length,2);
 const checks=b('folder-rows').querySelectorAll('input');for(const check of checks){check.checked=true;await check.dispatch('change');}
 assert.equal(b('folder-add').disabled,false);await b('folder-add').dispatch('click');await flush();
 assert.match(b('sources').textContent,/a\.zip.*b\.zip/);assert.equal(b('folder-add').disabled,true);
 await b('folder-rows').querySelector('button').dispatch('click');await flush();
 assert.equal(b('source-location').textContent,'/zip/nested');assert.equal(b('folder-up').disabled,false);
 await b('save-folder').dispatch('click');await flush();assert.equal(b('folders').value,'0');
 const check=b('folder-rows').querySelector('input');check.checked=true;await check.dispatch('change');
 await b('folder-add').dispatch('click');await flush();assert.match(b('sources').textContent,/a\.zip.*b\.zip.*c\.zip/);
 await b('folder-up').dispatch('click');await flush();assert.equal(b('source-location').textContent,'/zip');
 b('quick-target').value='0';await b('quick-target').dispatch('change');await flush();assert.equal(b('quick-target').value,'');
 assert.equal(h.calls.filter(([action])=>action==='batch-source-add').length,2);
});

test('target-only copy waits for the clipboard and a failed attempt can be retried',async()=>{
 const h=fixture();
 h.window.zipUpdateUI.open();await flush();await h.compare();h.finish();await flush();
 const api=h.window.zipUpdateAPI,command=api.command;
 api.command=async(action,value)=>action==='target-only'
  ?{page:0,last:0,complete:true,total:1,rows:[{relative:'folder/only.txt',size:3}]}
  :command(action,value);
 h.window.zipGlyph=()=>{};
 let written;
 const write=Promise.withResolvers();
 h.window.navigator={clipboard:{writeText:path=>{written=path;return write.promise;}}};
 await h.click('target-only-refresh');
 const copy=h.$('target-only-rows').querySelectorAll('button').find(button=>button.textContent==='複製');
 const pending=copy.onclick();
 assert.doesNotMatch(h.$('status').textContent,/已複製/);
 write.reject(Error('clipboard busy'));await pending;
 assert.match(h.$('status').textContent,/無法寫入剪貼簿/);
 h.window.navigator.clipboard.writeText=async()=>{};
 await copy.onclick();
 assert.match(written,/folder\\only\.txt$/);
 assert.match(h.$('status').textContent,/已複製/);
});
