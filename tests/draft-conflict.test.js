'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const ui={Ink:require('diff'),E:value=>value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')};
vm.runInNewContext(fs.readFileSync(require.resolve('../src/draft-flows.js'),'utf8'),ui);
const changed=html=>[...html.matchAll(/class="different">([^<]*)</g)].map(match=>match[1]);

test('insertions, deletions, edits and duplicate lines mark only actual differences',()=>{
 const original='甲\n乙\n丙';
 const inserted=ui.conflictColumns(original,'新增\n'+original);
 assert.deepEqual(changed(inserted.left),[]);
 assert.deepEqual(changed(inserted.right),['新增']);
 assert.match(inserted.left,/aria-hidden="true"/);
 const removed=ui.conflictColumns('甲\n乙\n乙\n丙',original);
 assert.deepEqual(changed(removed.left),['乙']);
 assert.deepEqual(changed(removed.right),[]);
 const modified=ui.conflictColumns(original,'甲\n<校正>\n丙');
 assert.deepEqual(changed(modified.left),['乙']);
 assert.deepEqual(changed(modified.right),['&lt;校正&gt;']);
 assert.deepEqual(changed(ui.conflictColumns('甲\n','甲').left),['　']);
});

test('large or divergent conflicts keep both escaped texts without misleading highlights',()=>{
 for(const [a,b] of [['<img>'.repeat(100001),'&'],['x\n'.repeat(6000),'y\n'.repeat(6000)],['a\n'.repeat(600),'b\n'.repeat(600)]]){
  const result=ui.conflictColumns(a,b);
  assert.equal(result.left,ui.E(a));
  assert.equal(result.right,ui.E(b));
  assert.match(result.note,/未標示/);
 }
});
