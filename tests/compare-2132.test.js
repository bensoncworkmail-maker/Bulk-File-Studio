'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const preview=require('../src/document-preview');
const {template}=require('../src/row-context-menu');
const {validCaption}=require('../src/context-surface');
function fixture(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bfs-preview-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 return (name,bytes)=>{
  const file=path.join(dir,name);fs.writeFileSync(file,bytes);return file;
 };
}
test('source preview shares chooser formats and preserves literal markup and line endings',t=>{
 const make=fixture(t),text='<script>throw Error(1)</script>\r\n測試';
 for(const ext of ['js','jsx','tsx','ts','dart','sql','cs','ps1','cmd','sh']){
  const file=make('x.'+ext.toUpperCase(),text);
  assert.ok(preview.previewExtensions.includes(ext));
  assert.equal(preview.isSourcePreview(file),true);
  assert.equal(preview.readPreview(file).text,text);
 }
 assert.equal(preview.previewKind('not.js.exe'),null);
 assert.equal(preview.previewKind('drawing.svg'),null);
 assert.equal(preview.readPreview(make('file.cs',Buffer.from('\ufeff'+text,'utf16le'))).text,text);
});
test('reject binary, malformed encoding and oversized source without truncating',async t=>{
 const make=fixture(t);
 assert.throws(()=>preview.readPreview(make('x.js','a\0b')),/二進位/);
 assert.throws(()=>preview.readPreview(make('y.js',Buffer.from([255,240]))),/編碼/);
 const file=make('big.js',Buffer.alloc(2097153,65));
 assert.throws(()=>preview.readPreview(file),/2 MB 內/);
 await assert.rejects(preview.readSelectedPreview(file),/2 MiB 內/);
});
test('OS association preference never launches newly supported scripts',async t=>{
 const file=fixture(t)('launch.cmd','echo test');
 const settings={workspacePreviewMode:'system'};
 const service=require('../src/productivity-ipc').registerProductivity({
  root:path.dirname(file),handle:()=>{},parent:()=>null,desktop:()=>({settings}),
  openPath:()=>assert.fail('script passed to OS')
 });
 t.mock.method(preview.DocumentPreview.prototype,'show',(target,mode)=>[target,mode]);
 assert.deepEqual(await service.previewFile(file),[file,'window']);
 assert.equal(settings.workspacePreviewMode,'system');
 assert.deepEqual(await service.previewFile(file,'inline'),[file,'inline']);
});
test('isolated row menu accepts only known captions and commands and ignores disabled clicks',()=>{
 assert.equal(validCaption('左側 · 第 2 行'),'左側 · 第 2 行');
 assert.equal(validCaption('右側 · 無對應行'),'右側 · 無對應行');
 assert.equal(validCaption('左側 · 第 1 行\n<iframe>'),'文字比較');
 assert.throws(()=>template([['自訂操作',false]],()=>{}),/無效/);
 const clicks=[],items=template([['複製本行',true],['查看完整行',false],['自動換行',false,true]],i=>clicks.push(i));
 assert.equal(items.at(-1).checked,true);
 for(const item of items)item.click?.();
 assert.deepEqual(clicks,[1,2]);
});
