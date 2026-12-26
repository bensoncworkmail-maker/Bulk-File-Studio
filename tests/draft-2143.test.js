'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {NotesStore}=require('../src/notes-store');
const {DraftNotes}=require('../src/draft-notes');
const {layout,handlers}=require('../src/draft-workspace');
const {snapshot,relink}=require('../src/draft-tags');
function fixture(t){
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'draft-2143-'));
 const store=new NotesStore(path.join(profile,'data.db'));
 t.after(()=>{store.close();fs.rmSync(profile,{recursive:true,force:true,maxRetries:5});});
 const app=new DraftNotes({store:()=>store,profile,settings:()=>({draftAfterTransfer:'keep'}),onSent(){},onError(e){throw e;}});
 const panel=handlers(()=>app,{}),first=store.createDraft();
 const draft=panel.savePanel(first.id,first.version,{type:'text',title:'海岸',body:'記錄',keys:[],items:[],layout:{tags:['攝影']}});
 return {panel,app,store,draft};
}
const style={rich:true,tagRefs:['local_1'],marks:[{s:'記錄',from:0,indent:1,line:1.75,block:'h3',align:'center',widths:[110,80],
 spans:[{tag:'b',style:{color:'rgb(10, 20, 30)',fontSize:'20px'},title:'',children:['記錄']}]}]};
test('RT01–10, TB06 keep checked formatting as data separate from the plain-text body',t=>{
 const {draft,panel}=fixture(t);
 panel.savePanel(draft.id,draft.version,{type:'text',title:'海岸',body:'記錄',keys:[],items:[],layout:style});
 const saved=panel.panelRead(draft.id);
 assert.deepEqual(saved.layout.marks,style.marks);assert.equal(saved.body,'記錄');
 assert.deepEqual(saved.layout.tagRefs,style.tagRefs);assert.equal(saved.layout.rich,true);
});
test('RT markup, invalid attributes, CSS sources and contradictory modes cannot cross IPC',()=>{
 for(const patch of [{code:true},{md:true},{tagRefs:['"onclick']},{marks:[{s:'x',from:0,align:'unsafe'}]}])
  assert.throws(()=>layout({...style,...patch},'記錄',[]));
 for(const patch of [{tag:'img'},{style:{background:'url(file:///bad)'}},{style:{color:'url(x)'}},{title:'\0'}]){
  const bad=structuredClone(style);Object.assign(bad.marks[0].spans[0],patch);
  assert.throws(()=>layout(bad,'記錄',[]));
 }
});
test('MG07 preserve canvas grouping and reject ambiguous group keys',()=>{
 const board={bg:'#ffffff',grid:true,snap:false,items:[{kind:'box',x:0,y:0,w:88,h:99,rot:0,color:'#223344',group43:'g7'}]};
 const check=()=>layout({boards:[{index:0,board}]},'',[{image:true}]);
 assert.equal(check().boards[0].board.items[0].group43,'g7');
 board.items[0].group43='../';assert.throws(check);
});
test('WT02–04 validate all additional fields, carry tags only by choice and reject stale revisions',async t=>{
 const {draft,app,store}=fixture(t);
 const sheet=store.saveSheet({name:'相簿',fields:['拍攝','行程'].map(label=>({id:crypto.randomUUID(),label,type:'text'}))}).document.sheets.at(-1);
 const [one,two]=sheet.fields.map(f=>f.id);
 const extra=[[one,'甲'],[two,'乙']];
 const send=(mapping,review)=>app.send(draft.id,draft.version,sheet.id,'',false,mapping,'link','keep',review);
 const review={title:'海岸',notes:'記錄',revision:store.get().revision};
 for(const input of [{extra:[extra[0],extra[0]]},{extra,body:two},{extra:[['unknown','x']]},{extra:1},{extra:[[one,1]]},{carryTags:'false'}])await assert.rejects(send(input));
 assert.equal(store.get().revision,review.revision);
 const result=await send({extra,carryTags:true},review);
 const row=store.get().document.records.find(r=>r.id===result.id);
 assert.deepEqual(row.tags,['攝影']);assert.equal(row.values[two],'乙');assert.equal(row.values[one],'甲');
 await assert.rejects(send({extra},review),/工作區已變更/);
 await send({extra});assert.deepEqual(store.get().document.records.at(-1).tags,[]);
});
test('TG05–10 links expose labels only, compare current tags and preserve unrelated records',t=>{
 const {store}=fixture(t);
 const sheet=store.saveSheet({name:'路線',fields:[]}).document.sheets.at(-1);
 const id=store.saveRecord({sheetId:sheet.id,title:'相片',notes:'私人內容',tags:['旅遊'],fileLinks:[],values:{}}).result.id;
 let data={items:[{id:'A',label:'位置',path:'private',tags:['旅遊']}],everythingSearches:[{id:'B',name:'搜尋',revision:2,tags:['旅遊']}]};
 const favorites={read:()=>structuredClone(data),write:x=>data=x};
 const deps={store,favorites,tracking:{cache:new Map()},notesChanged(){},notifyFavorites(){}};
 assert.doesNotMatch(JSON.stringify(snapshot(store,favorites)),/私人內容|private/);
 const edits=[['workspace',id],['fav','A'],['track','B']].map(([scope,id])=>({scope,id,before:['旅遊'],tags:['攝影']}));
 assert.throws(()=>relink([...edits,{...edits[0],id:'bad'}],deps));assert.equal(data.items[0].tags[0],'旅遊');
 relink(edits,deps);assert.throws(()=>relink(edits,deps));assert.equal(data.everythingSearches[0].revision,3);
 const list=snapshot(store,favorites);assert.ok([...list.records,...list.others].every(r=>r.tags[0]==='攝影'));
 assert.equal(store.get().document.records.at(-1).notes,'私人內容');
});
