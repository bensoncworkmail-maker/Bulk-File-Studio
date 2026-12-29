'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),JSZip=require('jszip');
const {match,excluded,candidates}=require('../src/zip-jobs');
const {register}=require('../src/zip-update-ipc');
const {ZipUpdate}=require('../src/zip-update');
test('ZP199–205 literal filename patterns and version sorting',()=>{
 const a=[{name:'HR_v10.zip',size:3,modified:1,created:3},{name:'hr_v2.ZIP',size:1,modified:2,created:2},{name:'hr.tmp.zip',size:3},{name:'HR.zip',size:0}];
 const list=rank=>candidates(a,{rank,type:'檔名萬用字元',mask:'hr*.zip'}).map(r=>r.name);
 assert.deepEqual(list('修改時間'),['hr_v2.ZIP','HR_v10.zip']);
 assert.equal(list('檔名版本號')[0],a[0].name);
 assert.equal(list('建立時間')[0],a[0].name);
 assert.equal(candidates(a,{type:'固定 ZIP',mask:'HR_v2.zip'}).length,1);
 assert.ok(match('A+[1]?.zip','a+[1]x.zip'));assert.ok(!match('*.zip','a.zip.part'));
 assert.ok(excluded({relative:'bin/test.LOG'},['*.log']));
 assert.ok(!excluded({relative:'bin/app.dll'},['*.log']));
});
test('ZP208–215 candidate discovery is read only and rejects UNC',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bfs-jobs-'));t.after(()=>fs.rmSync(dir,{force:true,recursive:true}));
 let cmd;register({root:path.join(dir,'settings'),handle:(_,fn)=>cmd=(a,b)=>fn({},a,b)});
 fs.writeFileSync(path.join(dir,'A.zip'),'ABC');fs.writeFileSync(path.join(dir,'B.zip'),'');
 const before=await cmd('state');
 const rows=await cmd('job-list',{source:dir,type:'資料夾內最新 ZIP'});
 assert.deepEqual(rows.map(r=>r.name),['A.zip']);assert.deepEqual(await cmd('state'),before);
 await assert.rejects(cmd('job-list',{source:'\\\\host\\share'}));
});
test('ZP281 changed archive blocks apply before the first write',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bfs-fresh-'));t.after(()=>fs.rmSync(dir,{force:true,recursive:true}));
 const z=new ZipUpdate(path.join(dir,'profile')),dest=path.join(dir,'target'),file=path.join(dir,'test.zip');
 fs.mkdirSync(dest);fs.writeFileSync(path.join(dest,'config'),'old');
 fs.writeFileSync(file,await new JSZip().file('config','new file').generateAsync({type:'nodebuffer'}));
 await z.openZip(file);z.setTarget(dest);const p=await z.preview();
 assert.equal(p.rows[0].targetSize,3);fs.appendFileSync(file,'changed');
 await assert.rejects(z.apply(p.token,[p.rows[0].id],p.revision),/來源 ZIP 已變更/);
 assert.equal(fs.readFileSync(path.join(dest,'config'),'utf8'),'old');
});
test('ZP52 flat view keeps original identity and relative paths',()=>{
 const tree=require('../src/zip-update-tree').build([{name:'a/b',relative:'a/b',id:'1'}],{key:'name',direction:'asc'},true);
 assert.equal(tree.folders.size,0);assert.equal(tree.page(new Set(),0).rows[0].row.id,'1');
});

test('ZP64–68 binary whole-file decisions remain reversible and revision checked',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bfs-whole-'));t.after(()=>fs.rmSync(dir,{force:true,recursive:true}));
 const z=new ZipUpdate(path.join(dir,'profile')),dest=path.join(dir,'target'),f=path.join(dir,'release.zip');
 fs.mkdirSync(dest);fs.writeFileSync(path.join(dest,'app.bin'),Buffer.from([0,255,1]));
 fs.writeFileSync(f,await new JSZip().file('app.bin',Buffer.from([0,255,4])).generateAsync({type:'nodebuffer'}));
 await z.openZip(f);z.setTarget(dest);const p=await z.preview(),id=p.rows[0].id;
 const keep=await z.stageTextReview(p.token,id,{fileChoice:'current'});
 assert.equal(keep.review.kind,'current');
 assert.throws(()=>z.getPlan(p.token,[id]));
 assert.equal((await z.stageTextReview(p.token,id,{reset:true})).review,null);
 const take=await z.stageTextReview(p.token,id,{fileChoice:'incoming'});
 await assert.rejects(z.apply(p.token,[id],keep.revision),/審查結果已變更/);
 const result=await z.apply(p.token,[id],take.revision);assert.equal(result.applied,1);
 assert.deepEqual(fs.readFileSync(path.join(dest,'app.bin')),Buffer.from([0,255,4]));
 await z.undo(result.id);assert.deepEqual(fs.readFileSync(path.join(dest,'app.bin')),Buffer.from([0,255,1]));
});

test('ZR56 compact chains preserve relative paths and folder selections',()=>{
 const row={id:'a',relative:'lib/data/services/a.dart',size:8};
 const build=require('../src/zip-update-tree').build;
 const t=build([row],undefined,false,true);
 assert.deepEqual(t.flatten(new Set()).map(r=>r.name),['lib/data/services']);
 const entries=t.flatten(new Set(['lib/data/services']));
 assert.equal(entries[1].row,row);
 assert.equal(entries[1].depth,1);
 assert.deepEqual(t.folders.get('lib/data/services').members,[row]);
 assert.equal(build([row]).flatten(new Set())[0].name,'lib');
 assert.equal(build([row],undefined,true,true).flatten(new Set())[0].name,row.relative);
});
test('ZR57 branching folders and context rows retain real paths',()=>{
 const rows=['a/b/c/file','a/b/x/other'].map((relative,i)=>({relative,id:String(i),size:5}));
 const tree=require('../src/zip-update-tree').build(rows,undefined,false,true);
 const open=new Set(tree.folders.keys());
 assert.deepEqual(tree.flatten(open).map(x=>x.name),['a/b','c','file','x','other']);
 assert.deepEqual(tree.page(open,2,1).rows.map(x=>x.path),['a/b','a/b/c','a/b/c/file']);
});
test('ZR83 latest matching front end patch skips newer SQL package',()=>{
 const input=['ELS_4.13A2_DB_SQL.zip','ELS1101_Frontend_Patch_20261220.zip','ELS1101_Optional_RULE_Frontend_Patch_20261214.zip'].map((name,i)=>({name,modified:10-i,size:8}));
 const result=candidates(input,{type:'檔名萬用字元',mask:'ELS*_Frontend_Patch_*.zip',rank:'修改時間'});
 assert.deepEqual(result.map(r=>r.name),input.slice(1).map(r=>r.name));
});

test('ZS151–160 Windows selection follows visible order and preserves Ctrl+Shift',()=>{
 const {select}=require('../src/zip-jobs'),order=['a','b','c','d'];
 const range=(old,anchor,id,event)=>[...select(order,new Set(old),anchor,id,event)];
 assert.deepEqual(range(['a','c'],'c','d',{}),['d']);
 assert.deepEqual(range(['a'],'a','c',{ctrlKey:true}),['a','c']);
 assert.deepEqual(range(['a','b'],'a','a',{ctrlKey:true}),['b']);
 assert.deepEqual(range(['a'],'d','b',{shiftKey:true}),['b','c','d']);
 assert.deepEqual(range(['a','hidden'],'d','c',{ctrlKey:true,shiftKey:true}),['a','c','d']);
 assert.deepEqual(range(['b'],'hidden','c',{shiftKey:true}),['c']);
});
test('ZS171–200 real create jobs skip earlier outputs, number duplicates and allow only known results for locate',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bfs-create-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const source=path.join(dir,'source'),target=path.join(dir,'target');
 fs.mkdirSync(source);fs.mkdirSync(target);fs.writeFileSync(path.join(source,'readme.txt'),'abc');
 let cmd,located;
 register({root:path.join(dir,'settings'),handle:(_,fn)=>cmd=(a,b)=>fn({},a,b),fileOperation:fn=>fn(),progress:()=>{},locate:p=>{located=p;}});
 const config={source,target:source,filename:'db.zip',include:'**/*',exclude:''};
 const a=await cmd('create-run',config),b=await cmd('create-run',config);
 assert.notEqual(a.path,b.path);assert.equal(b.renamed,true);
 const next={...config,filename:'frontend',target,batchOutputs:[a.path,b.path]};
 const preview=await cmd('create-preview',next);
 assert.deepEqual(preview.files.map(r=>r.name),['readme.txt']);
 await assert.rejects(cmd('create-run',{...next,include:'missing.txt'}));
 const c=await cmd('create-run',next);
 assert.equal(c.count,1);assert.equal(await (await JSZip.loadAsync(fs.readFileSync(c.path))).file('readme.txt').async('string'),'abc');
 await cmd('create-locate',a.path);assert.equal(located,a.path);
 await assert.rejects(cmd('create-locate',path.join(source,'readme.txt')));
 const state=await cmd('job-load',{source,target});
 assert.equal(state.selected.zipPath,'');assert.equal(state.selected.target,target);
});
