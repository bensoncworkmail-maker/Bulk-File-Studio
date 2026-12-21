'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{crc32}=require('node:zlib');
const JSZip=require('jszip');
const {workbook,compare}=require('../src/compare-workbook');
const {inspectPair,imageHeader}=require('../src/compare-content');
const {FileCompare}=require('../src/file-compare-core');
const {writeXlsx}=require('../src/notes-xlsx');
async function fixture(cells,extra={}){
 const zip=await JSZip.loadAsync(await writeXlsx([['欄位'],['範例']]));
 zip.file('xl/worksheets/sheet1.xml','<worksheet><sheetData><row>'+cells+'</row></sheetData></worksheet>');
 for(const [name,xml] of Object.entries(extra))zip.file('xl/'+name,xml);
 return zip.generateAsync({type:'nodebuffer',compression:'DEFLATE'});
}
test('content compares zero, blank, row shifts, columns and missing sheets without inferring matches',async()=>{
 const left=workbook(await fixture('<c r="A1"/><c r="B2"><v>0</v></c>'));
 const right=workbook(await fixture('<c r="A1"><v>0</v></c><c r="B3"><v>0</v></c>'));
 right.set('新增表',new Map());
 const [diff,extra]=compare(left,right);
 assert.deepEqual(diff.changes.map(c=>c.ref),['B2','A1','B3']);
 assert.deepEqual(diff.addedRows,['1','3']);assert.deepEqual(diff.removedRows,['2']);
 assert.deepEqual(diff.addedCols,['A']);assert.equal(extra.status,'僅右側工作表');
});
test('content separates cached value from formulas, preserves shared strings and dates',async()=>{
 const book=async(formula,cache,style)=>workbook(await fixture('<c r="A1"><f>'+formula+'</f><v>'+cache+'</v></c>'+
  '<c r="B1" t="s"><v>0</v></c><c r="C1" s="'+style+'"><v>45292</v></c><c r="D1" t="d"><v>2024-01-01</v></c>',{
   'sharedStrings.xml':'<sst><si><r><t>測</t></r><r><t>試</t></r></si></sst>',
   'styles.xml':'<styleSheet><cellXfs><xf numFmtId="0"/><xf numFmtId="14"/></cellXfs></styleSheet>'}));
 const a=await book('1+1',2,1),b=await book('1+1',3,0),c=await book('1+2',2,1);
 assert.equal(a.get('紀錄').values.get('B1').value,'測試');
 assert.deepEqual(compare(a,b)[0].changes.map(x=>x.reason),['快取值改變','值或類型改變']);
 assert.equal(compare(a,c)[0].changes[0].reason,'公式改變');
});
test('content rejects corrupt packages, external sheet targets, XML entities, macros and unknown coordinates',async()=>{
 assert.throws(()=>workbook(Buffer.from('not a zip')),/XLSX/);
 for(const bytes of [await fixture('<c/>'),await fixture('',{'vbaProject.bin':'x'}),
  await fixture('',{'_rels/workbook.xml.rels':'<Relationships><Relationship Id="rId1" TargetMode="External" Target="https://example.invalid/"/></Relationships>'}),
  await fixture('',{'sharedStrings.xml':'<!DOCTYPE sst><sst/>'}),await fixture('<c r="B2"><f t="shared"/></c>'),
  await fixture('',{'large.xml':'x'.repeat(8*1024*1024+1)})])assert.throws(()=>workbook(bytes));
});
test('content checks image size, signature, animation and PNG CRC before decode',()=>{
 const png=Buffer.from('89504e470d0a1a0a','hex');
 function chunk(name,data){
  const b=Buffer.alloc(12+data.length);b.writeUInt32BE(data.length);b.write(name,4);data.copy(b,8);
  b.writeUInt32BE(crc32(b.subarray(4,-4)),b.length-4);return b;
 }
 const header=Buffer.alloc(13);header.writeUInt32BE(8192);header.writeUInt32BE(8192,4);
 assert.throws(()=>imageHeader(Buffer.concat([png,chunk('IHDR',header)])),/像素/);
 header.writeUInt32BE(1,4);
 assert.throws(()=>imageHeader(Buffer.concat([png,chunk('IHDR',header),chunk('acTL',Buffer.alloc(8))])),/靜態/);
 const bad=chunk('IHDR',header);bad[8]++;
 for(const bytes of [Buffer.concat([png,bad]),Buffer.from([255,216,255,217]),Buffer.from('<svg/>')])assert.throws(()=>imageHeader(bytes),/損毀/);
});
test('content revalidates the pair, preserves general comparison decisions and refuses unsupported data',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bfs-content-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const service=new FileCompare(path.join(dir,'profile')),paths=['a.xlsx','b.xlsx'].map(n=>path.join(dir,n));
 for(const p of paths)fs.writeFileSync(p,await writeXlsx([['名稱'],[path.basename(p)]]));
 await service.setPair(paths);await service.compare('');
 const before=service.state().plan;
 const result=await service.guard(()=>inspectPair(service));
 assert.equal(result.book[0].changes[0].ref,'A2');
 assert.deepEqual(service.state().plan,before);
 fs.appendFileSync(paths[1],'x');
 await assert.rejects(service.guard(()=>inspectPair(service)),/變更/);
 fs.truncateSync(paths[1],16*1024*1024+1);await service.setPair(paths);
 await assert.rejects(service.guard(()=>inspectPair(service)),/16 MiB/);
 await service.setPair([dir,dir]);await assert.rejects(inspectPair(service),/本機檔案/);
 assert.equal(service.busy,false);
});
