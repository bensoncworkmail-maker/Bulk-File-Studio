'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {NotesStore}=require('../src/notes-store'),M=require('../src/notes-model'),{search,pathKey}=require('../src/app-search-model');
function fixture(t){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bfs-search-')),store=new NotesStore(path.join(dir,'db.sqlite'));t.after(()=>{store.close();fs.rmSync(dir,{recursive:true,force:true});});const initial=store.addTemplate(),[root,contacts,documents]=initial.document.sheets;const add=(sheet,title,values={},extra={})=>store.saveRecord({sheetId:sheet.id,title,values,notes:'',tags:[],fileLinks:[],...extra}).result.id;const acme=add(root,'Acme'),beta=add(root,'Beta');const alice=add(contacts,'Alice',{[contacts.fields[0].id]:[acme],[contacts.fields.find(f=>f.type==='phone').id]:'001234'}),bob=add(contacts,'Bob',{[contacts.fields[0].id]:[beta]});const favorite={id:'fav-1',path:'C:\\Contracts\\Shared.pdf',label:'Shared contract',tags:['Legal'],type:'file'};const link={favoriteId:null,path:favorite.path,label:'Contract',type:'file'};const docA=add(documents,'Document A',{[documents.fields[0].id]:[acme]},{fileLinks:[link]}),docB=add(documents,'Document B',{[documents.fields[0].id]:[acme]},{fileLinks:[{...link,path:'c:/contracts/shared.pdf'}]}),docC=add(documents,'Document C',{[documents.fields[0].id]:[beta]},{favoriteTagLinks:[{tag:'Legal',authorized:false}]});return {store,root,contacts,documents,acme,beta,alice,bob,docA,docB,docC,favorite,add,run:(q,o={},extra={})=>search({document:store.get().document,favorites:[favorite],...extra},q,o)};}
const section=(result,kind)=>result.sections.find(section=>section.kind===kind);
test('client name returns contacts, documents and related locations without including other clients',t=>{const h=fixture(t),r=h.run('Acme'),ids=section(r,'records').items.map(i=>i.id);assert.ok(ids.includes(h.acme));assert.ok(ids.includes(h.alice));assert.ok(ids.includes(h.docA));assert.ok(ids.includes(h.docB));assert.ok(!ids.includes(h.beta));assert.ok(!ids.includes(h.bob));assert.equal(section(r,'paths').total,1);assert.equal(section(r,'records').items.find(i=>i.id===h.docA).masters[0],'Acme');});
test('path usage deduplicates Windows case/slashes and counts distinct masters including tag references',t=>{const h=fixture(t),r=h.run('shared.pdf'),p=section(r,'paths').items[0];assert.equal(section(r,'paths').total,1);assert.equal(p.recordCount,3);assert.equal(p.masterCount,2);assert.equal(p.clientCount,2);assert.equal(p.pending,true);assert.deepEqual(new Set(p.masters.map(i=>i.id)),new Set([h.acme,h.beta]));assert.ok(section(r,'records').items.some(i=>i.id===h.alice));assert.equal(pathKey('C:\\A\\..\\B\\x'),pathKey('c:/b/x'));assert.notEqual(pathKey('/A/x'),pathKey('/a/x'));});
test('literal text paths are references; classification tags alone are not file relationships',t=>{const h=fixture(t),field=h.documents.fields.find(f=>f.type==='longtext');assert.ok(field);h.add(h.documents,'Text location',{[h.documents.fields[0].id]:[h.acme],[field.id]:'C:\\Other\\one.pdf'},{tags:['Legal']});const p=section(h.run('one.pdf'),'paths').items.find(i=>i.path.endsWith('one.pdf'));assert.equal(p.masterCount,1);assert.equal(p.pending,true);assert.equal(section(h.run('shared.pdf'),'paths').items[0].recordCount,3);});
test('optional relation expansion and sources respect scopes, deleted records and blank query defaults',t=>{const h=fixture(t),r=h.run('001234',{includeRelated:false,sources:['records']});assert.equal(r.sections.length,1);assert.deepEqual(section(r,'records').items.map(i=>i.id),[h.alice]);assert.equal(h.run('  ').sections.length,0);const all=h.run('',{showEmpty:true,sources:['records']});assert.equal(all.total,7);const record=h.store.get().document.records.find(r=>r.id===h.docA);h.store.trash('record',record.id,record.version);const after=h.run('shared.pdf');assert.equal(section(after,'paths').items[0].recordCount,2);const sheet=h.store.get().document.sheets.find(s=>s.id===h.documents.id);h.store.trash('sheet',sheet.id,sheet.version);assert.equal(section(h.run('shared.pdf'),'paths').items[0].recordCount,0);assert.equal(section(h.run('shared.pdf'),'records').total,0);});
test('keyword matching, case sensitivity, independent paging and literal HTML stay deterministic',t=>{const h=fixture(t);for(let i=0;i<30;i++)h.add(h.root,'Item '+i);const a=h.run('Item',{sources:['records'],limit:25}),b=h.run('Item',{sources:['records'],limit:25,offsets:{records:25}});assert.equal(a.total,30);assert.equal(a.sections[0].items.length,25);assert.equal(b.sections[0].items.length,5);assert.equal(new Set([...a.sections[0].items,...b.sections[0].items].map(i=>i.id)).size,30);assert.equal(section(h.run('acme',{caseSensitive:true}),'records').total,0);assert.equal(section(h.run('Acme nonsense',{includeRelated:false}),'records').total,0);assert.ok(section(h.run('Acme nonsense',{match:'any'}),'records').total>0);h.add(h.root,'<script>literal</script>');assert.equal(section(h.run('<script>'),'records').items[0].title,'<script>literal</script>');});
test('search covers tools, schema, favorite tags, naming templates and only known transient paths',t=>{const h=fixture(t),tools={views:[{id:'view',name:'Acme pending',state:{query:'Acme',tag:'VIP'}}],templates:[{id:'tpl',name:'Acme schema',document:h.store.get().document}]},transient={presets:[{id:'p1',name:'Acme rename',rules:{prefix:'ABC'}}],sources:['C:\\Acme\\invoice.txt']},r=h.run('Acme',{}, {tools,transient});assert.equal(section(r,'tools').total,2);assert.equal(section(r,'presets').total,1);assert.equal(section(r,'sources').total,1);assert.equal(section(h.run('Legal'),'tags').items[0].favoriteCount,1);assert.ok(section(h.run('電話'),'structure').total>0);assert.throws(()=>h.run('x'.repeat(257)),/搜尋文字/);});
test('column sort compares numeric values, leaves empty values last and sorts naturally without mutating input',t=>{const h=fixture(t),field=h.root.fields.find(f=>f.type==='number');const doc=h.store.get().document,sheet=doc.sheets.find(s=>s.id===h.root.id),number=field||{id:'test-number',type:'number',label:'Number'};if(!field)sheet.fields.push(number);const base=doc.records.find(r=>r.id===h.acme),rows=[{...base,id:'a',title:'Client 10',values:{[number.id]:10}},{...base,id:'b',title:'Client 2',values:{[number.id]:2}},{...base,id:'c',title:'Empty',values:{}}];assert.deepEqual(M.sortRecords(doc,rows,number.id,'asc').map(r=>r.id),['b','a','c']);assert.deepEqual(M.sortRecords(doc,rows,number.id,'desc').map(r=>r.id),['a','b','c']);assert.deepEqual(rows.map(r=>r.id),['a','b','c']);assert.deepEqual(M.sortRecords(doc,rows,'title','asc').map(r=>r.id),['b','a','c']);});

test('search location actions expose only current favorite IDs and use short titles plus full paths',t=>{const h=fixture(t),r=h.run('shared.pdf'),p=section(r,'paths').items[0];assert.equal(p.favoriteId,h.favorite.id);const favorites=[{...h.favorite,label:''}];const short=h.run('shared.pdf',{}, {favorites});assert.equal(section(short,'paths').items[0].title,'Shared.pdf');assert.equal(section(short,'favorites').items[0].title,'Shared.pdf');const field=h.documents.fields.find(f=>f.type==='longtext');h.add(h.documents,'Unlinked',{[h.documents.fields[0].id]:[h.acme],[field.id]:'C:\\NoBookmark\\Unsafe.exe'});assert.equal(section(h.run('Unsafe.exe'),'paths').items[0].favoriteId,null);});
test('custom master categories are searchable across group, table and record results',t=>{
 const h=fixture(t),state=h.store.get(),area=state.document.areas[0];h.store.saveArea({...area,category:'供應商資料',baseRevision:state.revision});const result=h.run('供應商資料');assert.ok(section(result,'records').items.some(record=>record.id===h.acme));assert.ok(section(result,'records').items.some(record=>record.id===h.alice));assert.ok(section(result,'structure').items.some(item=>item.kind==='area'&&item.id===area.id));assert.ok(section(result,'structure').items.some(item=>item.kind==='sheet'&&item.id===h.contacts.id));
});

test('saved criteria constrain master/detail records and related expansion never escapes chosen tables',t=>{
 const h=fixture(t);const result=h.run('Acme',{criteria:{tableMode:'selected',sheetIds:[h.contacts.id],sources:['records']},includeRelated:true});assert.deepEqual(result.sections.map(section=>section.kind),['records']);assert.ok(result.sections[0].items.every(item=>item.id===h.alice));assert.equal(result.matchedRecords,1);assert.match(result.criteriaSummary,/指定 1/);assert.equal(h.run('Acme',{criteria:{tableMode:'selected',sheetIds:[],sources:['records']}}).total,0);
});
test('saved criteria independently exclude notes, tags and file paths from matches',t=>{
 const h=fixture(t),extra=h.add(h.root,'Plain',{}, {notes:'UniqueNote',tags:['UniqueTag'],fileLinks:[{path:'C:\\UniquePath\\one.txt',favoriteId:null,label:'',type:'file'}]});for(const [query,key] of [['UniqueNote','includeNotes'],['UniqueTag','includeTags'],['UniquePath','includePaths']]){assert.ok(h.run(query,{sources:['records'],includeRelated:false}).total);assert.equal(h.run(query,{includeRelated:true,criteria:{[key]:false,sources:['records']}}).total,0);}assert.ok(extra);
});
test('modified date bounds include the whole local day and apply before relation expansion',t=>{
 const h=fixture(t);h.store.change(doc=>{for(const record of doc.records)record.updatedAt='2026-11-01T12:00:00';doc.records.find(record=>record.id===h.alice).updatedAt='2026-11-03T23:59:59';});const r=h.run('Alice',{criteria:{modifiedFrom:'2026-11-03',modifiedTo:'2026-11-03',sources:['records']},includeRelated:true});assert.deepEqual(r.sections[0].items.map(item=>item.id),[h.alice]);assert.equal(h.run('Alice',{criteria:{modifiedTo:'2026-11-02',sources:['records']}}).total,0);const C=require('../src/search-criteria');assert.throws(()=>C.normalize({modifiedFrom:'2026-11-04',modifiedTo:'2026-11-03'},true),/起日/);assert.throws(()=>C.normalize({modifiedFrom:'2026-02-30'},true),/格式/);assert.equal(C.normalize({sources:['records','run-command']}).sources.length,1);
});

test('detail-only search can match extra master fields without returning out-of-scope masters or siblings',t=>{
 const h=fixture(t),code=h.root.fields.find(field=>field.type==='text');
 h.store.change(document=>{const master=document.records.find(record=>record.id===h.acme);master.title='St John';master.values[code.id]='stjohn';master.updatedAt='2026-10-01T12:00:00';document.records.find(record=>record.id===h.alice).title='Man';});
 const criteria={tableMode:'selected',sheetIds:[h.contacts.id],sources:['records'],modifiedFrom:'2026-11-01'};
 // Use an old master and a current detail: date/table bounds constrain the results, not the parent lookup.
 h.store.change(document=>{document.records.find(record=>record.id===h.alice).updatedAt='2026-11-11T12:00:00';});
 const result=h.run('stjohn',{criteria,includeRelated:true});
 assert.deepEqual(section(result,'records').items.map(item=>item.id),[h.alice]);
 assert.equal(result.relatedRecords,1);assert.equal(section(result,'records').items[0].match,'主紀錄欄位符合');
 assert.equal(h.run('stjohn',{criteria,includeRelated:false}).total,0);
 assert.equal(h.run('stjohn Man',{criteria,includeRelated:true}).total,1);
 assert.equal(h.run('STJOHN',{criteria,includeRelated:true,caseSensitive:true}).total,0);
});
test('parent lookups honor excluded content and ignore recycled masters',t=>{
 const h=fixture(t),criteria={tableMode:'selected',sheetIds:[h.contacts.id],sources:['records']};
 h.store.change(document=>{const master=document.records.find(record=>record.id===h.acme);master.notes='ParentPrivateNote';master.tags=['ParentPrivateTag'];});
 for(const [query,flag] of [['ParentPrivateNote','includeNotes'],['ParentPrivateTag','includeTags']]){
  assert.equal(h.run(query,{criteria,includeRelated:true}).total,1);
  assert.equal(h.run(query,{criteria:{...criteria,[flag]:false},includeRelated:true}).total,0);
 }
 const parent=h.store.get().document.records.find(record=>record.id===h.acme);h.store.trash('record',parent.id,parent.version);
 assert.equal(h.run('ParentPrivateNote',{criteria,includeRelated:true}).total,0);
});

test('overview is opt-in, bounded to the current page and uses live, in-scope references',t=>{
 const f=fixture(t);
 const basic=f.run('Alice');assert.equal(basic.sheets,undefined);
 assert.equal(section(basic,'records').items[0].fields,undefined);
 const enhanced=f.run('Alice',{overview:true});
 const contact=section(enhanced,'records').items.find(r=>r.id===f.alice);
 assert.equal(contact.parents[0].id,f.acme);
 assert.ok(contact.fields.some(pair=>pair.value==='001234'));
 assert.equal(enhanced.sheets.length,f.store.get().document.sheets.length);
 f.store.change(doc=>{doc.records.find(r=>r.id===f.acme).notes='parent-only-keyword';});
 const narrowed=f.run('parent-only-keyword',{overview:true,criteria:{tableMode:'selected',sheetIds:[f.contacts.id]}});
 const only=section(narrowed,'records').items;
 assert.deepEqual(only.map(r=>r.id),[f.alice]);assert.equal(only[0].match,'主紀錄欄位符合');
 assert.deepEqual(only[0].parents,[]);
 const doc=section(f.run('Document A',{overview:true}),'records').items.find(r=>r.id===f.docA);
 assert.equal(doc.files[0].favoriteId,undefined);assert.equal(doc.files[0].pending,true);
 const excluded=section(f.run('Document A',{overview:true,criteria:{includePaths:false}}),'records').items.find(r=>r.id===f.docA);
 assert.deepEqual(excluded.files,[]);
});
test('sort is within the entire category before independent pages and is stable on unknown values',t=>{
 const f=fixture(t);
 const transient={sources:Array.from({length:57},(_,i)=>'/a/'+(57-i)+'.txt')};
 const page=(sort,offset)=>section(f.run('txt',{limit:25,sort,offsets:{sources:offset},overview:true},{transient}),'sources');
 assert.equal(page('az',0).items[0].title,'/a/1.txt');
 assert.equal(page('az',25).items[0].title,'/a/26.txt');
 assert.equal(page('za',25).items.at(-1).title,'/a/8.txt');
 assert.equal(page('az',900).items.length,7);
 assert.deepEqual(page('recent',0),page('unknown',0));
 const favorites=['2025-01-01','2025-04-01','2025-02-01'].map((updatedAt,id)=>({...f.favorite,id:'fav'+id,updatedAt}));
 assert.deepEqual(section(f.run('Shared',{sort:'recent',overview:true},{favorites}),'favorites').items.map(t=>t.id),['fav1','fav2','fav0']);
});
test('favorite search cannot substitute a changed path before or during verification',async()=>{
 const {openFavorite}=require('../src/favorites-network');
 let calls=0;
 const shell={openPath(){calls++;},showItemInFolder(){calls++;}};
 for(const action of ['open','show']){
  for(const changed of [true,false]){
   const favorites={get:(_,ready)=>({path:changed||ready?__filename:__dirname})};
   await assert.rejects(openFavorite({id:'item',expectedPath:__dirname,action,shell,favorites}),/收藏位置已變更/);
  }
 }
 assert.equal(calls,0);
});
