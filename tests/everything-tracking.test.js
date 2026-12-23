'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {FavoritesStore,validateFavorites}=require('../src/favorites-store'),{EverythingTracking,normalizeRules}=require('../src/everything-tracking');
function fixture(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bfs-everything-tracking-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));const a=path.join(dir,'a.txt'),b=path.join(dir,'b.txt');fs.writeFileSync(a,'A');fs.writeFileSync(b,'B');
 const favorites=new FavoritesStore(path.join(dir,'favorites.json')),calls=[];let paths=[a,b],fail='',pending;
 const bridge={status:()=>({enabled:true,configured:true,supported:true}),search:async(input,options)=>{calls.push({input,options});if(pending)return pending;if(fail)throw Error(fail);return {rows:paths.map(location=>({path:location,name:path.basename(location)})),truncated:false,skipped:0};}};
 const tracking=new EverythingTracking({favorites,bridge});const save=(patch={})=>tracking.save({name:'Large files',text:'dm:last7days size:>200mb',type:'file',mode:'syntax',tags:['工作'],enabled:true,...patch});
 return {dir,a,b,favorites,bridge,tracking,calls,save,paths:value=>paths=value,fail:value=>fail=value,pending:value=>pending=value};
}
test('completed folder renames update all cached roots and descendants, revoke stale selections and preserve unaffected files',async t=>{
 const h=fixture(t),{planRename,executeRelocation}=require('../src/move-core'),folder=path.join(h.dir,'folder'),child=path.join(folder,'child.txt');fs.mkdirSync(folder);fs.writeFileSync(child,'keep');h.paths([folder,child,h.b]);
 const one=h.save(),two=h.save({name:'Second',text:'*'});await h.tracking.refresh(one.id);await h.tracking.refresh(two.id);const original=h.tracking.list().queries.map(query=>query.snapshot);
 const moves=planRename(folder,'renamed');executeRelocation(moves);h.tracking.applyMoves(moves);
 for(const [index,query] of h.tracking.list().queries.entries()){
  const snapshot=query.snapshot;assert.deepEqual(snapshot.rows.map(row=>row.path),[path.join(h.dir,'renamed'),path.join(h.dir,'renamed','child.txt'),h.b]);assert.deepEqual(snapshot.rows.map(row=>row.name),['renamed','child.txt','b.txt']);assert.notEqual(snapshot.token,original[index].token);assert.equal(snapshot.checkedAt,original[index].checkedAt);
  assert.throws(()=>h.tracking.selection(query.id,original[index].token,[0]),/已更新/);assert.equal(h.tracking.selection(query.id,snapshot.token,[1]).rows[0].name,'child.txt');
 }
 h.fail('offline');assert.equal((await h.tracking.refresh(one.id)).queries[0].snapshot.rows.length,3);
});

test('a pre-rename in-flight query cannot overwrite renamed results and later successful queries apply the original search',async t=>{
 const h=fixture(t),query=h.save(),destination=path.join(h.dir,'new.txt');await h.tracking.refresh(query.id);let finish;h.pending(new Promise(resolve=>finish=resolve));const pending=h.tracking.refresh(query.id);
 fs.renameSync(h.a,destination);h.tracking.applyMoves([{source:h.a,destination}]);finish({rows:[{path:h.a,name:'a.txt'},{path:h.b,name:'b.txt'}]});await pending;assert.deepEqual(h.tracking.list().queries[0].snapshot.rows.map(row=>row.path),[destination,h.b]);
 h.pending(null);h.paths([h.b]);await h.tracking.refresh(query.id);assert.deepEqual(h.tracking.list().queries[0].snapshot.rows.map(row=>row.path),[h.b]);assert.equal(h.calls.at(-1).input.text,query.text);
});

test('Windows rename cache matching ignores case, updates extensions and does not alter similarly named neighbors',async t=>{
 const h=fixture(t),query=h.save(),paths=['C:\\Work\\OLD.txt','C:\\Work\\OLD.txt.bak','D:\\Work\\OLD.txt'];h.bridge.search=async()=>({rows:paths.map(value=>({path:value,name:path.win32.basename(value)}))});h.tracking.inspect=()=>({type:'file',identity:{dev:'1',ino:'2',birthtimeNs:'3'},size:4});await h.tracking.refresh(query.id);
 h.tracking.applyMoves([{source:'c:\\work\\old.txt',destination:'C:\\Work\\New.pdf'}]);const snapshot=h.tracking.list().queries[0].snapshot;assert.deepEqual(snapshot.rows.map(row=>row.path),['C:\\Work\\New.pdf',...paths.slice(1)]);assert.equal(require('../src/everything-result-columns').value(snapshot.rows[0],'extension'),'pdf');
});

test('tracking tag rename and merge update matching searches atomically while preserving result rows, commands and ordinary favorites',async t=>{
 const h=fixture(t);h.favorites.addPaths([h.a],['Work']);const one=h.save({tags:['Work','Other']}),two=h.save({text:'*',tags:['work','Existing']}),untouched=h.save({text:'ext:txt',tags:['Other']});
 for(const query of [one,two,untouched])await h.tracking.refresh(query.id);
 const before=h.tracking.list(),favorite=h.favorites.read().items;
 const result=h.tracking.manageTag({name:'WORK',replacement:'Existing',expected:[two,one]});assert.equal(result.updated,2);
 const after=h.tracking.list();assert.deepEqual(after.queries.map(query=>query.tags),[['Existing','Other'],['Existing'],['Other']]);
 for(const [index,query] of after.queries.entries()){
  assert.equal(query.text,before.queries[index].text);assert.deepEqual(query.snapshot.rows,before.queries[index].snapshot.rows);assert.equal(query.snapshot.checkedAt,before.queries[index].snapshot.checkedAt);
  if(index<2){assert.equal(query.revision,before.queries[index].revision+1);assert.throws(()=>h.tracking.selection(query.id,before.queries[index].snapshot.token,[0]),/已更新/);assert.deepEqual(h.tracking.selection(query.id,query.snapshot.token,[0]).tags,query.tags);}else assert.deepEqual(query,before.queries[index]);
 }
 assert.deepEqual(h.favorites.read().items,favorite);assert.equal(fs.readFileSync(h.a,'utf8'),'A');
 assert.deepEqual(new EverythingTracking({favorites:h.favorites,bridge:h.bridge}).read().queries.map(query=>query.tags),after.queries.map(query=>query.tags));
});

test('deleting a tracking tag preserves searches and files and permits a case-only rename or an unchanged name',async t=>{
 const h=fixture(t),one=h.save({tags:['Work']}),two=h.save({text:'*',tags:['Work','Keep']});
 let result=h.tracking.manageTag({name:'work',replacement:'WORK',expected:[one,two]});assert.equal(result.updated,2);
 let queries=h.tracking.read().queries;assert.deepEqual(queries.map(query=>query.tags),[['WORK'],['WORK','Keep']]);const unchanged=h.favorites.read();
 assert.equal(h.tracking.manageTag({name:'WORK',replacement:'WORK',expected:queries}).updated,0);assert.deepEqual(h.favorites.read(),unchanged);
 result=h.tracking.manageTag({name:'work',replacement:null,expected:queries});assert.equal(result.updated,2);queries=h.tracking.read().queries;assert.equal(queries.length,2);assert.deepEqual(queries.map(query=>query.tags),[[],['Keep']]);assert.ok(fs.existsSync(h.a)&&fs.existsSync(h.b));
});

test('stale, invalid and failed tracking tag changes do not partially modify searches or cached snapshots',async t=>{
 const h=fixture(t),one=h.save({tags:['Work']}),two=h.save({text:'*',tags:['Work']});await h.tracking.refresh(one.id);
 const before=h.favorites.read(),snapshot=h.tracking.list().queries[0].snapshot;
 for(const input of [
  {name:'',replacement:null,expected:[one,two]},
  {name:'Work',replacement:'',expected:[one,two]},
  {name:'Work',replacement:'x'.repeat(33),expected:[one,two]},
  {name:'Work',replacement:'bad\nname',expected:[one,two]},
  {name:'Work',replacement:'Work, personal',expected:[one,two]},
  {name:'Work',replacement:'Work，personal',expected:[one,two]},
  {name:'Work',replacement:null,expected:[one]},
  {name:'Work',replacement:null,expected:[one,one]},
  {name:'Work',replacement:null,expected:[{...one,revision:2},two]},
  {name:'Work',replacement:null,expected:null}
 ]){assert.throws(()=>h.tracking.manageTag(input));assert.deepEqual(h.favorites.read(),before);assert.deepEqual(h.tracking.list().queries[0].snapshot,snapshot);}
 t.mock.method(h.favorites,'write',()=>{throw Error('disk full');});assert.throws(()=>h.tracking.manageTag({name:'Work',replacement:'New',expected:[one,two]}),/disk full/);assert.deepEqual(h.favorites.read(),before);assert.deepEqual(h.tracking.list().queries[0].snapshot,snapshot);
});

test('a query pending before a tag edit cannot restore old tags or overwrite the rebased cache',async t=>{
 const h=fixture(t),query=h.save({tags:['Work']});await h.tracking.refresh(query.id);const before=h.tracking.list().queries[0].snapshot;let finish;h.pending(new Promise(resolve=>finish=resolve));const pending=h.tracking.refresh(query.id);
 h.tracking.manageTag({name:'Work',replacement:'New',expected:[query]});finish({rows:[]});await pending;const after=h.tracking.list().queries[0];assert.deepEqual(after.tags,['New']);assert.deepEqual(after.snapshot.rows,before.rows);assert.notEqual(after.snapshot.token,before.token);
});
test('file categories survive saved-rule reload, validation, refresh and editing without changing query text',async t=>{
 const h=fixture(t),{FILE_TYPES}=require('../src/everything-query');
 for(const type of Object.keys(FILE_TYPES))h.save({name:type,type});
 const restored=validateFavorites(JSON.parse(JSON.stringify(h.favorites.read())));
 const store=new FavoritesStore(path.join(h.dir,'restored.json'));store.write(restored);
 const tracking=new EverythingTracking({favorites:store,bridge:h.bridge});
 assert.deepEqual(tracking.list().queries.map(query=>query.type),Object.keys(FILE_TYPES));
 for(const query of tracking.list().queries){
  await tracking.refresh(query.id);assert.equal(h.calls.at(-1).input.type,query.type);assert.equal(h.calls.at(-1).input.text,'dm:last7days size:>200mb');
 }
 const video=tracking.list().queries.find(query=>query.type==='video');assert.throws(()=>tracking.save({...video,type:'picture'}),/已在追蹤/);
 tracking.save({...video,type:'picture',text:'dm:today'});
 assert.equal(tracking.list().queries.find(query=>query.id===video.id).type,'picture');
});
test('tracked queries persist in favorites and full backup validation without touching manual favorites',t=>{
 const h=fixture(t);h.favorites.addPaths([h.a],['Manual']);const query=h.save();h.tracking.configure(300);const stored=h.favorites.read();assert.equal(stored.items.length,1);assert.equal(validateFavorites(stored).everythingSearches[0].id,query.id);assert.equal(normalizeRules(stored).refreshSeconds,300);
 assert.equal(new EverythingTracking({favorites:new FavoritesStore(h.favorites.filename),bridge:h.bridge}).list().queries[0].text,query.text);
 assert.throws(()=>h.save(),/已在追蹤/);assert.throws(()=>h.save({text:'',name:'Blank'}),/搜尋條件/);assert.throws(()=>h.save({tags:Array.from({length:21},(_,i)=>'Tag'+i)}),/20/);assert.throws(()=>h.tracking.configure(1),/更新間隔/);
});
test('refresh derives current matches, deduplicates paths and drops old matches while manual favorites remain',async t=>{
 const h=fixture(t);h.favorites.addPaths([h.a]);const query=h.save();h.paths([h.a,h.a,h.b]);let state=await h.tracking.refresh(query.id),snapshot=state.queries[0].snapshot;assert.equal(snapshot.rows.length,2);assert.equal(h.calls[0].options.publish,false);assert.deepEqual(h.tracking.selection(query.id,snapshot.token,[1,1]).paths,[h.b]);
 h.paths([h.b]);state=await h.tracking.refresh(query.id);assert.deepEqual(state.queries[0].snapshot.rows.map(item=>item.path),[h.b]);assert.equal(h.favorites.read().items[0].path,h.a);assert.throws(()=>h.tracking.selection(query.id,snapshot.token,[0]),/已更新/);
 h.paths([]);state=await h.tracking.refresh(query.id);assert.equal(state.queries[0].snapshot.rows.length,0);assert.equal(state.queries[0].snapshot.error,'');
});
test('offline failures retain the last successful snapshot and do not remove files or bookmarks',async t=>{
 const h=fixture(t),query=h.save();const first=await h.tracking.refresh(query.id);h.fail('Everything is offline');const next=await h.tracking.refresh(query.id),snapshot=next.queries[0].snapshot;assert.equal(snapshot.rows.length,2);assert.equal(snapshot.checkedAt,first.queries[0].snapshot.checkedAt);assert.equal(snapshot.error,'Everything is offline');assert.ok(fs.existsSync(h.a)&&fs.existsSync(h.b));
 h.tracking.remove(query.id);assert.equal(h.tracking.list().queries.length,0);assert.throws(()=>h.tracking.selection(query.id,snapshot.token,[0]),/已更新/);assert.ok(fs.existsSync(h.a));
});
test('edited or removed rules cannot receive stale in-flight query results',async t=>{
 const h=fixture(t),query=h.save();let resolve;h.pending(new Promise(value=>resolve=value));const pending=h.tracking.refresh(query.id);const updated=h.save({...query,name:'Changed',text:'size:>1gb'});resolve({rows:[{path:h.a,name:'a'}],truncated:false});await pending;assert.equal(h.tracking.list().queries[0].snapshot,null);assert.equal(h.tracking.list().queries[0].revision,updated.revision);
 h.pending(null);const paused=h.save({...updated,enabled:false});await assert.rejects(h.tracking.refresh(paused.id),/暫停/);
});
test('result actions reject replaced files, forged indices and stale tokens, and skip missing paths',async t=>{
 const h=fixture(t),query=h.save();h.paths([h.a,path.join(h.dir,'missing.txt')]);const state=await h.tracking.refresh(query.id),snapshot=state.queries[0].snapshot;assert.equal(snapshot.skipped,1);assert.throws(()=>h.tracking.selection(query.id,'forged',[0]),/已更新/);assert.throws(()=>h.tracking.selection(query.id,snapshot.token,[-1]),/已更新/);
 fs.renameSync(h.a,h.a+'.old');fs.writeFileSync(h.a,'Replacement');assert.throws(()=>h.tracking.selection(query.id,snapshot.token,[0]),/已替換/);
});
test('failed query writes preserve both existing favorites and saved searches atomically',t=>{
 const h=fixture(t),query=h.save(),before=h.favorites.read(),disk=fs.readFileSync(h.favorites.filename,'utf8');const mock=t.mock.method(fs,'renameSync',()=>{throw Error('disk full');});assert.throws(()=>h.save({...query,name:'Changed'}),/disk full/);mock.mock.restore();assert.deepEqual(h.favorites.read(),before);assert.equal(fs.readFileSync(h.favorites.filename,'utf8'),disk);
 const bad=structuredClone(before);bad.everythingSearches[0].text='a\nb';assert.throws(()=>validateFavorites(bad),/單行/);
});

test('restoring a different command with the same ID and revision cannot reuse old results',async t=>{
 const h=fixture(t),query=h.save(),first=await h.tracking.refresh(query.id),token=first.queries[0].snapshot.token,data=h.favorites.read();data.everythingSearches[0].text='size:>1gb';h.favorites.write(data);
 assert.equal(h.tracking.list().queries[0].snapshot,null);assert.throws(()=>h.tracking.selection(query.id,token,[0]),/已更新/);await h.tracking.refresh(query.id);assert.equal(h.calls.at(-1).input.text,'size:>1gb');
});

test('disabling or reselecting the engine revokes cached tokens and late query responses',async t=>{
 const h=fixture(t),query=h.save(),initial=await h.tracking.refresh(query.id),token=initial.queries[0].snapshot.token;let resolve;h.pending(new Promise(value=>resolve=value));const pending=h.tracking.refresh(query.id);h.tracking.invalidate();resolve({rows:[{path:h.a,name:'a'}],truncated:false});await pending;
 assert.equal(h.tracking.list().queries[0].snapshot,null);assert.throws(()=>h.tracking.selection(query.id,token,[0]),/已更新/);
});

test('custom extension profiles survive backup validation and do not mutate saved queries',async t=>{
 const h=fixture(t);h.tracking.saveFileType({name:'工作文件',extensions:'.PDF, docx PDF'});
 assert.deepEqual(h.tracking.list().fileTypes,[{name:'工作文件',extensions:'docx;pdf'}]);
 const first=h.save({type:'custom',extensions:'pdf;docx'}),second=h.save({type:'custom',extensions:'xlsx'});
 assert.throws(()=>h.save({type:'custom',extensions:'.pdf,.DOCX'}),/已在追蹤/);
 h.tracking.saveFileType({name:'工作文件',extensions:'xlsx'});h.tracking.removeFileType('工作文件');
 const restored=validateFavorites(JSON.parse(JSON.stringify(h.favorites.read())));
 assert.equal(restored.everythingSearches[0].extensions,'docx;pdf');assert.equal(restored.everythingSearches[1].extensions,'xlsx');
 await h.tracking.refresh(first.id);assert.equal(h.calls.at(-1).input.extensions,'docx;pdf');
 assert.equal(h.tracking.query(second.id).extensions,'xlsx');
 const bad=structuredClone(restored);bad.everythingFileTypes=[{name:'Bad',extensions:'pdf | folder:'}];assert.throws(()=>validateFavorites(bad),/副檔名/);
 for(let i=0;i<30;i++)h.tracking.saveFileType({name:'類型'+i,extensions:'pdf'});
 assert.throws(()=>h.tracking.saveFileType({name:'超過上限',extensions:'pdf'}),/30/);
 assert.equal(h.tracking.list().fileTypes.length,30);
});

test('tracked metadata stays bound to the inspected path and never replaces local identity or type',async t=>{
 const h=fixture(t),query=h.save();h.bridge.search=async(input,options)=>{assert.equal(options.metadata,true);return {rows:[{path:h.a,name:'a.txt',createdMs:1000,accessedMs:2000,runCount:7,attributes:'A',identity:{dev:'forged'},type:'folder'}],truncated:false};};
 const snapshot=(await h.tracking.refresh(query.id)).queries[0].snapshot;assert.equal(snapshot.rows[0].createdMs,1000);assert.equal(snapshot.rows[0].type,'file');assert.notEqual(snapshot.rows[0].identity.dev,'forged');assert.deepEqual(h.tracking.selection(query.id,snapshot.token,[0]).paths,[h.a]);
});


test('recycled paths prune all cached searches, preserve other results and reject their old source indices',async t=>{
 const h=fixture(t),folder=path.join(h.dir,'album'),child=path.join(folder,'child.txt'),neighbor=path.join(h.dir,'album-old');fs.mkdirSync(folder);fs.writeFileSync(child,'child');fs.mkdirSync(neighbor);h.paths([folder,child,neighbor,h.b]);const one=h.save({type:'all'}),two=h.save({text:'*',type:'all'});
 const first=await h.tracking.refresh(one.id);await h.tracking.refresh(two.id);const token=first.queries.find(query=>query.id===one.id).snapshot.token;
 const before=h.tracking.list();h.tracking.removePaths([folder]);const list=h.tracking.list();for(const query of list.queries){assert.deepEqual(query.snapshot.rows.map(row=>row.path),[neighbor,h.b]);assert.equal(query.snapshot.pruned,true);assert.equal(query.snapshot.checkedAt,before.queries.find(item=>item.id===query.id).snapshot.checkedAt);assert.notEqual(query.snapshot.token,token);}
 assert.throws(()=>h.tracking.selection(one.id,token,[0]),/已更新/);const query=list.queries[0];assert.deepEqual(h.tracking.selection(query.id,query.snapshot.token,[1]).paths,[h.b]);
 h.fail('ES temporarily unavailable');const failed=await h.tracking.refresh(one.id);assert.deepEqual(failed.queries[0].snapshot.rows.map(row=>row.path),[neighbor,h.b]);assert.match(failed.queries[0].snapshot.error,/unavailable/);
});

test('a query started before recycling cannot reintroduce removed rows or clear the pruned snapshot',async t=>{
 const h=fixture(t),query=h.save();await h.tracking.refresh(query.id);let resolve;h.pending(new Promise(done=>resolve=done));const pending=h.tracking.refresh(query.id);h.tracking.removePaths([h.a]);resolve({rows:[{path:h.a,name:'a.txt'},{path:h.b,name:'b.txt'}],truncated:false});await pending;
 assert.deepEqual(h.tracking.list().queries[0].snapshot.rows.map(row=>row.path),[h.b]);
});


test('pruning Windows paths ignores case and preserves sibling prefixes and other drives',async t=>{
 const h=fixture(t),query=h.save(),paths=['C:\\Album','C:\\Album\\child.txt','C:\\Album-old\\keep.txt','D:\\Album\\keep.txt'];h.bridge.search=async()=>({rows:paths.map(location=>({path:location,name:location})),truncated:false});h.tracking.inspect=()=>({type:'file',identity:{dev:'1',ino:'1',birthtimeNs:'1'}});await h.tracking.refresh(query.id);h.tracking.removePaths(['c:\\ALBUM']);assert.deepEqual(h.tracking.list().queries[0].snapshot.rows.map(row=>row.path),paths.slice(2));
});

test('refresh validates each shared host independently, preserves ES order and exposes skipped reasons without discarding local rows',async t=>{
 const h=fixture(t),network=require('../src/intranet-path'),good=String.raw`\\fileserver\team\folder`,bad=String.raw`\\external\team\a`,privateFile=String.raw`\\10.10.2.101\hr\file.txt`,missing=String.raw`\\fileserver\team\missing`,hosts=[];
 const paths=[good,h.a,bad,privateFile,missing,good.toUpperCase()];h.bridge.search=async()=>({rows:paths.map(value=>({path:value,name:path.win32.basename(value)})),skipped:1,skippedReasons:['無效的索引路徑']});
 h.tracking.withPaths=(paths,run)=>network.withIntranetPaths(paths,run,async host=>{hosts.push(host);return [{address:host==='external'?'8.8.8.8':'10.0.0.2'}];});
 h.tracking.inspectShared=async value=>{assert.equal(network.isValidated(value),true);if(value===missing)throw Object.assign(Error('missing'),{code:'ENOENT'});return {type:value===good?'folder':'file',identity:{dev:'1',ino:value.toLowerCase(),birthtimeNs:'1'},size:null};};
 const query=h.save(),snapshot=(await h.tracking.refresh(query.id)).queries[0].snapshot;
 assert.deepEqual(snapshot.rows.map(row=>row.path),[good,h.a,privateFile]);assert.equal(snapshot.rows[0].type,'folder');assert.equal(snapshot.skipped,3);assert.equal(snapshot.error,'');assert.match(snapshot.skippedReasons.join('；'),/內網位址/);assert.match(snapshot.skippedReasons.join('；'),/未連線/);assert.deepEqual(hosts,['fileserver','external']);assert.equal(network.isValidated(good),false);
 assert.deepEqual(h.tracking.entries(query.id,snapshot.token,[0]).paths,[good]);assert.throws(()=>h.tracking.entries(query.id,'stale',[0]),/已更新/);
 h.fail('offline');h.bridge.search=async()=>{throw Error('offline');};const next=(await h.tracking.refresh(query.id)).queries[0].snapshot;assert.deepEqual(next.skippedReasons,snapshot.skippedReasons);assert.deepEqual(next.rows,snapshot.rows);
});

test('an edited tracking query cannot receive an old response while asynchronous shared inspection is pending',async t=>{
 const h=fixture(t),value=String.raw`\\10.0.0.1\team\folder`;h.bridge.search=async()=>({rows:[{path:value,name:'folder'}]});let finish,started;
 const inspecting=new Promise(resolve=>started=resolve);h.tracking.inspectShared=async()=>{started();return new Promise(resolve=>finish=resolve);};
 const query=h.save(),pending=h.tracking.refresh(query.id);await inspecting;h.save({...query,text:'changed'});finish({type:'folder',identity:{dev:'1',ino:'1',birthtimeNs:'1'}});await pending;assert.equal(h.tracking.list().queries[0].snapshot,null);
});
test('tracking scans ES pages before publishing and keeps a validated snapshot on a second-page error',async t=>{
 const h=fixture(t),q=h.save(),offsets=[];
 let error=false;
 h.bridge.search=async(_,options)=>{
  const i=options.offset||0;offsets.push(i);
  if(error&&i)throw Error('second page unavailable');
  return {rows:[{path:h.a,name:'a.txt'},...(i?[{path:h.b,name:'b.txt'}]:[])],truncated:!i,skipped:i?1:0};
 };
 await h.tracking.refresh(q.id);
 const current=()=>h.tracking.list().queries[0].snapshot;
 assert.deepEqual(offsets,[0,500]);assert.deepEqual(current().rows.map(x=>x.path),[h.a,h.b]);assert.equal(current().skipped,1);
 const token=current().token;error=true;await h.tracking.refresh(q.id);
 assert.equal(current().token,token);assert.match(current().error,/second page/);assert.equal(current().rows.length,2);
});
test('repeated ES pages cannot spin indefinitely or publish duplicate identities',async t=>{
 const h=fixture(t),q=h.save();let calls=0;
 h.bridge.search=async()=>{calls++;return {rows:[{path:h.a,name:'a.txt'}],truncated:true};};
 await h.tracking.refresh(q.id);
 assert.equal(calls,2);assert.match(h.tracking.list().queries[0].snapshot.error,/重複分頁/);
});
test('UX36-53 slow refresh, retry budget, cancellation and snapshot identity',async t=>{
 const h=fixture(t),q=h.save();
 const before=(await h.tracking.refresh(q.id)).queries[0].snapshot;
 h.fail('Everything 查詢逾時');
 const stale=(await h.tracking.refresh(q.id)).queries[0].snapshot;
 assert.deepEqual(stale.rows,before.rows);
 assert.equal(stale.checkedAt,before.checkedAt);
 let finish,cancelled;
 h.pending(new Promise(resolve=>{finish=resolve;}));
 h.bridge.cancelTracking=id=>{cancelled=id;};
 const task=h.tracking.refresh(q.id);
 assert.equal(h.calls.at(-1).options.extended,true);
 assert.equal(h.calls.at(-1).options.trackingId,q.id);
 await assert.rejects(h.tracking.refresh(q.id),/執行中/);
 h.tracking.cancelRefresh('different');
 assert.equal(cancelled,undefined);
 h.tracking.cancelRefresh(q.id);
 assert.equal(cancelled,q.id);
 finish({rows:[],skipped:0});
 assert.deepEqual((await task).queries[0].snapshot,stale);
 h.pending(null);h.fail('');
 assert.equal((await h.tracking.refresh(q.id)).queries[0].snapshot.error,'');
});
