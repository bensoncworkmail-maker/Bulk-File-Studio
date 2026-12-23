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
