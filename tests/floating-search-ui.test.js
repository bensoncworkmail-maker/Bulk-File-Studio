'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{documentFromHTML}=require('./helpers/dom');
const flush=()=>new Promise(setImmediate);
async function setup(initial={},surface={}){const document=documentFromHTML(fs.readFileSync(require.resolve('../src/floating-search.html'),'utf8')),$=id=>document.getElementById(id),calls=[],savedStates=[];let rejectSave=false,changed,query,theme,pending,tick,next={total:1,limit:25,token:'one',sections:[{kind:'records',label:'工作區紀錄',total:1,offset:0,items:[{kind:'record',title:'<script>literal</script>',context:'Tasks',id:'record',summary:'Draft'}]}]};const api={saveState:async value=>{if(rejectSave)throw new Error('Storage unavailable');savedStates.push(value===null?null:JSON.parse(JSON.stringify(value)));return {saved:true};},get:async()=>({query:'Initial',theme:'light',fontSize:'13',...initial}),search:async(...args)=>{calls.push(['search',...args]);return typeof next==='function'?next(...args):next;},action:async(...args)=>{calls.push(['action',...args]);return {message:'已要求主視窗開啟'};},close:async()=>calls.push(['close']),onChanged:fn=>changed=fn,onQuery:fn=>query=fn,onPending:fn=>pending=fn,onTheme:fn=>theme=fn};document.createElementNS=(_,tag)=>document.createElement(tag);
 document.createTextNode=text=>{const n=document.createElement('text');n.textContent=text;return n;};
 const code=['search-display','search-215-ui','floating-search-detail','floating-search-ui'].map(name=>fs.readFileSync(require.resolve('../src/'+name),'utf8')).join('\n');
 vm.runInNewContext(code,{localStorage:surface.store,window:{innerWidth:surface.width||640,addEventListener(){},floatingSearchAPI:api,searchCriteriaModel:require('../src/search-criteria'),searchDatePresets:require('../src/search-date-presets'),floatingSearchState:require('../src/floating-search-state')},document,setTimeout:fn=>{tick=fn;return 1;},clearTimeout(){}});await flush();return {savedStates,rejectSave:value=>rejectSave=value,pending:value=>pending(value),$,document,calls,set:value=>next=value,changed:()=>changed(),query:value=>query(value),theme:value=>theme(value),tick:()=>tick()};}
test('search overlay renders literal results and actions are scoped to their returned token',async()=>{const h=await setup();assert.equal(h.$('floating-search-query').value,'Initial');assert.equal(h.$('floating-search-results').querySelector('h3').textContent,'<script>literal</script>');await h.$('q-actions').querySelector('.visit').dispatch('click');assert.deepEqual(h.calls.at(-1),['action','one','records',0,'visit']);h.changed();assert.equal(h.$('floating-search-results').children.length,0);h.tick();await flush();h.theme({theme:'dark',fontSize:'15'});assert.equal(h.document.documentElement.dataset.theme,'dark');await h.document.body.dispatch('keydown',{key:'Escape'});assert.deepEqual(h.calls.at(-1),['close']);});
test('filters and paging retain disabled boundaries, and late results do not overwrite a new query',async()=>{const h=await setup();h.set({total:30,limit:25,token:'paged',sections:[{kind:'records',label:'Records',total:30,offset:0,items:[]}]});h.$('floating-search-kind').value='records';await h.$('floating-search-kind').dispatch('change');let buttons=h.$('floating-search-results').querySelectorAll('button');assert.equal(buttons[0].disabled,true);await buttons[1].dispatch('click');assert.equal(h.calls.at(-1)[2].offset,25);buttons=h.$('floating-search-results').querySelectorAll('button');assert.equal(buttons[0].disabled,true);let resolve;h.set(()=>new Promise(done=>resolve=done));const pending=h.$('floating-search-form').dispatch('submit');await flush();h.set({total:0,limit:25,token:'new',sections:[]});h.query('Latest');await flush();resolve({total:1,limit:25,token:'old',sections:[{kind:'records',label:'Records',total:1,items:[{kind:'record',title:'Stale'}]}]});await pending;assert.doesNotMatch(h.$('floating-search-results').textContent,/Stale/);assert.equal(h.$('floating-search-query').value,'Latest');});
test('search preload exposes fixed panel operations and never passes the native IPC event into the renderer',()=>{const exposed={},calls=[],events=new Map();vm.runInNewContext(fs.readFileSync(require.resolve('../src/floating-search-preload'),'utf8'),{require:name=>{assert.equal(name,'electron');return {contextBridge:{exposeInMainWorld:(name,value)=>exposed[name]=value},ipcRenderer:{invoke:(...args)=>calls.push(args),on:(name,fn)=>events.set(name,fn),removeListener:(name,fn)=>{assert.equal(events.get(name),fn);events.delete(name);}}};}});assert.deepEqual(Object.keys(exposed.floatingSearchAPI),['get','saveState','search','action','close','settings','onQuery','onChanged','onTheme']);exposed.floatingSearchAPI.action('token','favorites',0,'show');assert.deepEqual(calls,[['floating-search-action','token','favorites',0,'show']]);let query;const stop=exposed.floatingSearchAPI.onQuery(value=>query=value);events.get('floating-search-query')({sender:'private'},'Work');assert.equal(query,'Work');stop();assert.equal(events.size,0);});

test('panel loads configured defaults, changes tables and dates without saving settings, and restores defaults',async()=>{
 const table='00000000-0000-4000-8000-000000000001',h=await setup({criteria:{tableMode:'selected',sheetIds:[table],modifiedFrom:'2026-11-01',includeNotes:false},tables:[{id:table,name:'Clients'}]});
 assert.equal(h.$('floating-criteria-modifiedFrom').value,'2026-11-01');assert.equal(h.$('floating-criteria-includeNotes').checked,false);assert.equal(h.$('floating-criteria-tables').querySelector('input').checked,true);
 h.$('floating-criteria-modifiedTo').value='2026-11-03';await h.$('floating-criteria-modifiedTo').dispatch('change');assert.equal(h.calls.at(-1)[2].criteria.modifiedTo,'2026-11-03');
 const check=h.$('floating-criteria-tables').querySelector('input');check.checked=false;await check.dispatch('change');assert.deepEqual([...h.calls.at(-1)[2].criteria.sheetIds],[]);assert.equal(h.calls.at(-1)[2].criteria.tableMode,'selected');
 h.$('floating-criteria-modifiedFrom').value='2026-11-10';const calls=h.calls.length;await h.$('floating-criteria-modifiedFrom').dispatch('change');assert.equal(h.calls.length,calls);assert.match(h.$('floating-search-status').textContent,/起日/);
 await h.$('floating-criteria-reset').dispatch('click');assert.equal(h.calls.at(-1)[2].criteria.modifiedFrom,'2026-11-01');assert.equal(h.calls.at(-1)[2].criteria.modifiedTo,'');assert.deepEqual([...h.calls.at(-1)[2].criteria.sheetIds],[table]);
 h.query({query:'Another',automatic:true,version:3,criteria:{}});await flush();assert.equal(h.$('floating-criteria-includeNotes').checked,false);
});

test('collapsed filters retain active conditions while date shortcuts update only dates, and expansion survives live queries',async()=>{
 const table='00000000-0000-4000-8000-000000000001',h=await setup({criteria:{tableMode:'selected',sheetIds:[table]},tables:[{id:table,name:'Clients'}]});assert.equal(h.$('floating-search-filters').open,false);assert.ok(h.$('date-panel').contains(h.$('floating-criteria-modifiedFrom')));assert.match(h.$('floating-criteria-summary').textContent,/指定 1 張/);const presets=h.$('floating-date-presets');assert.equal(presets.children.length,5);await presets.children.find(button=>button.textContent==='最近 7 天').dispatch('click');const expected=require('../src/search-date-presets').range({id:'seven',label:'Seven',type:'last-days',days:7});assert.equal(h.calls.at(-1)[2].criteria.modifiedFrom,expected.modifiedFrom);assert.equal(h.calls.at(-1)[2].criteria.modifiedTo,expected.modifiedTo);assert.deepEqual([...h.calls.at(-1)[2].criteria.sheetIds],[table]);assert.equal(h.$('floating-search-filters').open,false);assert.match(h.$('floating-criteria-summary').textContent,new RegExp(expected.modifiedFrom));assert.equal(presets.children.find(button=>button.textContent==='最近 7 天').getAttribute('aria-pressed'),'true');h.$('floating-search-filters').open=true;h.query({query:'Changed',automatic:true,version:4,filtersExpanded:false});await flush();assert.equal(h.$('floating-search-filters').open,true);assert.equal(h.calls.at(-1)[2].criteria.modifiedFrom,expected.modifiedFrom);await presets.children.find(button=>button.textContent==='不限日期').dispatch('click');assert.equal(h.calls.at(-1)[2].criteria.modifiedFrom,'');assert.equal(h.calls.at(-1)[2].criteria.modifiedTo,'');assert.deepEqual([...h.calls.at(-1)[2].criteria.sheetIds],[table]);
});

test('date shortcut settings refresh a live panel without overwriting its date draft or expansion; empty choices hide the row',async()=>{
 const h=await setup({filtersExpanded:true,criteria:{modifiedFrom:'2026-11-01'}});assert.equal(h.$('floating-search-filters').open,true);h.theme({theme:'dark',fontSize:'15',datePresets:[{id:'custom',label:'Custom',type:'relative',fromOffset:-13,toOffset:0}]});assert.equal(h.$('floating-date-presets').children.length,1);assert.equal(h.$('floating-criteria-modifiedFrom').value,'2026-11-01');assert.equal(h.$('floating-search-filters').open,true);await h.$('floating-date-presets').children[0].dispatch('click');assert.equal(h.$('floating-date-presets').children[0].disabled,false);h.theme({theme:'dark',datePresets:[]});assert.equal(h.$('floating-date-presets').hidden,true);assert.equal(h.$('floating-date-presets').children.length,0);
});

test('panel remembers explicit filter changes without query text, restores remembered state and resets to separately configured defaults',async()=>{
 const a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002',h=await setup({criteria:{tableMode:'selected',sheetIds:[a],modifiedFrom:'2026-10-01'},lastState:{criteria:{tableMode:'selected',sheetIds:[b],modifiedFrom:'2026-11-01'},kind:'records',includeRelated:true},tables:[{id:a,name:'A'},{id:b,name:'B'}]});assert.equal(h.$('floating-search-kind').value,'records');assert.equal(h.$('floating-search-related').checked,true);assert.equal(h.$('floating-criteria-modifiedFrom').value,'2026-11-01');assert.equal(h.savedStates.length,0);h.$('floating-search-query').value='private text';await h.$('floating-search-query').dispatch('input');h.tick();await flush();assert.equal(h.savedStates.length,0);h.$('floating-criteria-modifiedTo').value='2026-11-03';await h.$('floating-criteria-modifiedTo').dispatch('change');await flush();assert.equal(h.savedStates.at(-1).criteria.modifiedTo,'2026-11-03');assert.doesNotMatch(JSON.stringify(h.savedStates),/private text/);await h.$('floating-criteria-reset').dispatch('click');await flush();assert.equal(h.$('floating-criteria-modifiedFrom').value,'2026-10-01');assert.equal(h.$('floating-search-kind').value,'all');assert.equal(h.savedStates.at(-1),null);assert.deepEqual([...h.calls.at(-1)[2].criteria.sheetIds],[a]);
});
test('table quick selections keep dates and save chosen checkboxes; relative date shortcuts are recalculated on reopen',async()=>{
 const a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002',h=await setup({lastState:{criteria:{modifiedFrom:'2000-01-01'},datePresetId:'last7'},tablePresets:[{id:'b',label:'B only',tableMode:'selected',sheetIds:[b],enabled:true}],tables:[{id:a,name:'A'},{id:b,name:'B'}]});const from=h.$('floating-criteria-modifiedFrom').value;assert.equal(from,require('../src/search-date-presets').range({id:'last7',label:'7',type:'last-days',days:7}).modifiedFrom);await h.$('floating-table-presets').children[0].dispatch('click');await flush();assert.equal(h.$('floating-table-presets').children[0].disabled,false);assert.deepEqual(h.savedStates.at(-1).criteria.sheetIds,[b]);assert.equal(h.savedStates.at(-1).datePresetId,'last7');assert.equal(h.$('floating-criteria-modifiedFrom').value,from);h.$('floating-criteria-modifiedFrom').value='2026-11-01';await h.$('floating-criteria-modifiedFrom').dispatch('change');await flush();assert.equal(h.savedStates.at(-1).datePresetId,'');h.rejectSave(true);h.$('floating-search-related').checked=true;await h.$('floating-search-related').dispatch('change');await flush();assert.match(h.$('floating-search-save-status').textContent,/儲存失敗/);
 const disabled=await setup({rememberConditions:false,lastState:{criteria:{modifiedFrom:'2000-01-01'}}});assert.equal(disabled.$('floating-criteria-modifiedFrom').value,'');await disabled.$('floating-date-presets').children[0].dispatch('click');await flush();assert.equal(disabled.savedStates.length,0);
});

test('custom table quick buttons are visible outside collapsed conditions and keep date filters when selected',async()=>{
 const id='00000000-0000-4000-8000-000000000001',h=await setup({criteria:{modifiedFrom:'2026-11-01'},tables:[{id,name:'Logs'}],tablePresets:[{id:'logs',label:'Logs',enabled:true,tableMode:'selected',sheetIds:[id]}]});
 assert.equal(h.$('floating-search-filters').open,false);assert.equal(h.$('floating-search-filters').contains(h.$('floating-table-presets')),false);assert.equal(h.$('floating-table-presets').hidden,false);await h.$('floating-table-presets').children[0].dispatch('click');assert.equal(h.$('floating-search-filters').open,false);assert.equal(h.calls.at(-1)[2].criteria.modifiedFrom,'2026-11-01');assert.deepEqual([...h.calls.at(-1)[2].criteria.sheetIds],[id]);assert.equal(h.$('floating-table-presets').children[0].getAttribute('aria-pressed'),'true');
});

test('floating layout rejects unknown state, restores sizing and only writes the layout allowlist', async () => {
  let saved;
  const store = {
    getItem: () => '{"width":99999,"pin":"yes","query":"old","wide":false}',
    setItem: (k,v) => { saved = [k,JSON.parse(v)]; }
  };
  const h=await setup({}, {width:1040,store});
  const item={kind:'record',title:'Initial',id:'id1',masters:['Name'],fields:[
    {label:'相關客戶',value:'Name'},{label:'電話',value:'123-4455'}],notes:'Details\n\n\nNext line'};
  h.set({token:'next',limit:25,total:1,sections:[{kind:'records',label:'Records',total:1,offset:0,items:[item]}]});
  await h.query('Initial');
  const pane=h.$('q-detail');
  assert.equal(pane.hidden,true);
  assert.equal(h.$('q-grip').getAttribute('aria-valuenow'),'500');
  await h.$('q-preview').dispatch('click');
  assert.equal(pane.hidden,false);
  assert.deepEqual(saved,['bfs-floating-search-layout-v1',{ratio:.5,pin:false,wide:true,mode:'auto',immediate:true,rememberOpen:true,rememberSize:true}]);
  assert.doesNotMatch(pane.textContent,/相關客戶|\n\n/);
  assert.match(pane.textContent,/所屬Name電話123-4455/);
  await h.$('q-pin').dispatch('click');
  assert.equal(saved[1].pin,true);
  h.changed();
  assert.equal(h.$('q-detail-body').children.length,0);
  assert.equal(pane.hidden,true);
});
test('corrupt or unavailable floating preferences leave search usable without revealing actions on text paths', async () => {
  const store={getItem:()=>'{invalid',setItem:()=>{throw Error('readonly')}};
  const h=await setup({}, {width:981,store});
  h.set({token:'p',total:1,limit:25,sections:[{kind:'paths',label:'Paths',total:1,offset:0,items:[
    {kind:'path',title:'demo.pdf',path:'C:\\demo.pdf',recordCount:0,masterCount:0}
  ]}]});
  h.$('q-order').value='relevance';
  await h.$('q-order').dispatch('change');
  await flush();
  assert.equal(h.calls.at(-1)[2].sort,'relevance');
  assert.equal(h.$('q-grip').getAttribute('aria-valuenow'),'420');
  assert.deepEqual(h.$('q-actions').children.map(b=>b.textContent),['複製路徑']);
  await h.$('q-dismiss').dispatch('click');
  assert.equal(h.$('q-detail').hidden,true);
  await h.$('q-actions').children[0].dispatch('click');
  assert.deepEqual(h.calls.at(-1),['action','p','paths',0,'copy']);
});

test('FS05–08 remember only permitted panel settings, restore the ratio and support opting out',async()=>{
  let stored=null;
  const store={getItem:()=>stored,setItem:(_,value)=>stored=value};
  const h=await setup({}, {width:1000,store});
  const grip=h.$('q-grip');
  await grip.dispatch('keydown',{key:'ArrowLeft'});
  assert.equal(JSON.parse(stored).ratio,.432);
  const next=await setup({}, {width:1000,store});
  assert.equal(next.$('q-grip').getAttribute('aria-valuenow'),'432');
  await next.$('q-grip').dispatch('dblclick');
  assert.equal(JSON.parse(stored).ratio,.42);
  for(const key of ['size','open']){
    const input=next.$('q-remember-'+key);
    input.checked=false;await input.dispatch('change');
  }
  assert.deepEqual(Object.keys(JSON.parse(stored)).sort(),['immediate','mode','rememberOpen','rememberSize']);
  assert.doesNotMatch(stored,/Initial|record|token|literal/);
});

test('FS15 quick lookup changes do not overwrite or persist ordinary filters', async()=>{
  const id='00000000-0000-4000-8000-000000000001';
  const h=await setup({tables:[{id,name:'聯絡人'}],criteria:{modifiedFrom:'2026-01-01',includeTags:false}});
  const quick=h.$('q-quick');
  quick.value='clients';await quick.dispatch('change');
  assert.equal(h.calls.at(-1)[2].criteria.modifiedFrom,'');
  assert.deepEqual([...h.calls.at(-1)[2].criteria.sheetIds],[id]);
  const related=h.$('floating-search-related');
  related.checked=true;await related.dispatch('change');
  assert.equal(h.savedStates.length,0);
  quick.value='general';await quick.dispatch('change');
  assert.equal(h.calls.at(-1)[2].criteria.modifiedFrom,'2026-01-01');
  assert.equal(h.calls.at(-1)[2].criteria.includeTags,false);
  assert.equal(h.calls.at(-1)[2].includeRelated,false);
});

test('FS05 drag follows the captured pointer, cancels cleanly and commits only on release',async()=>{
  let writes=0, layout, pointer;
  const h=await setup({}, {width:1000,store:{
    getItem:()=>null,setItem:(_,data)=>{layout=JSON.parse(data);writes++;}
  }});
  const grip=h.$('q-grip');
  grip.setPointerCapture=id=>{pointer=id};
  const move=(name,x,id=9)=>grip.dispatch(name,{type:name,pointerId:id,button:0,clientX:x});
  await move('pointerdown',500);
  assert.equal(pointer,9);
  await move('pointermove',200,10);
  assert.equal(grip.getAttribute('aria-valuenow'),'420');
  await move('pointermove',100);
  assert.equal(grip.getAttribute('aria-valuenow'),'650');
  assert.equal(writes,0);
  await move('pointercancel',100);
  assert.equal(grip.getAttribute('aria-valuenow'),'420');
  await move('pointerdown',500);
  await move('pointermove',440);
  await move('pointerup',440);
  assert.equal(layout.ratio,.48);
  const restored=await setup({}, {width:1000,store:{getItem:()=>JSON.stringify(layout)}});
  assert.equal(restored.$('q-grip').getAttribute('aria-valuenow'),'480');
});
