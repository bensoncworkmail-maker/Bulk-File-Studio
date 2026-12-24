'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {compare}=require('../src/text-compare-engine');
const model=require('../src/text-workspace');
const {register}=require('../src/text-compare-ipc');
const filtered=(l,r,opts)=>compare(l,r,false,undefined,false,50000,opts);
for(const [option,left,right] of [
 ['fold','Staff_Name','STAFF_NAME'],['blank','a\n\nb','a\nb'],['tab','\tSQL','    SQL'],
 ['trimStart','   SQL','SQL'],['trimEnd','a  \nb','a\nb'],['space','x y','xy'],
 ['comment','-- note\nabc','abc'],['exclude','DEBUG one\nabc','abc']
])test('TC comparison condition '+option+' preserves strict comparison',()=>{
 const r=filtered(left,right,{[option]:option==='exclude'?'^DEBUG':true});
 assert.equal(r.filtered,true);
 assert.deepEqual(r.differences,[]);
 assert.ok(compare(left,right).differences.length);
});
test('filtered numbering and EOL remain original',()=>{
 const result=filtered('a\n\nx\r\n','a\nX\n',{blank:true,fold:true});
 assert.deepEqual(result.rows[1],[3,'x\r\n',2,'X\n',1]);
});
test('distinct same-line edits preserve the unchanged middle and Unicode',()=>{
 const l="姓名 = 'A' AND id = 15 😀",r="姓名 = 'B' AND id = 16 😀";
 const parts=model.ranges(l,r);
 for(const [i,text] of [l,r].entries()){
  assert.equal(parts[i].filter(p=>p.changed).length,2);
  assert.equal(parts[i].map(p=>p.value).join(''),text);
 }
 assert.equal(model.ranges('x'.repeat(5000),'x'),null);
});
test('multi-hit, literal, case, whole word and changed-only searches',()=>{
 const {rows}=compare('x.x x.X\nABC abcd','x.x x.X\nxyz');
 const hits=(q,o={},d=false)=>model.scan(rows,0,model.pattern(q,o),d).hits;
 assert.deepEqual(hits('x.x'),[0,0]);
 assert.deepEqual(hits('x.X',{sensitive:true}),[0]);
 assert.deepEqual(hits('abc',{word:true}),[1]);
 assert.deepEqual(hits('x.x',{},true),[]);
 assert.deepEqual(hits('a.c',{regex:true}),[1,1]);
 assert.throws(()=>model.pattern('(ab)+',{regex:true}));
});
test('block direction, missing lines and last newline',()=>{
 const {rows}=compare('A\nB\nC','A\nC');
 assert.equal(model.replaceBlock(rows,1,1),'A\nB\nC');
 assert.equal(model.replaceBlock(rows,1,0),'A\nC');
});
test('moves require an opposite side with the exact original line',()=>{
 assert.deepEqual([...model.moved([[1,'test',0,'',1],[0,'',2,'test',2]])],[0,1]);
});
test('cancel only affects the active sender, releases the worker and permits retry',async()=>{
 const handlers={};register({handle:(n,fn)=>handlers[n]=fn});
 const sender={},input=[{text:'x'},{text:'y'}];
 const pending=handlers['text-compare-run']({sender},input);
 assert.equal(handlers['text-compare-cancel']({sender:{}}),false);
 assert.equal(handlers['text-compare-cancel']({sender}),true);
 await assert.rejects(pending,/取消/);
 assert.equal((await handlers['text-compare-run']({sender},input)).rows.length,1);
});

test('prototype source layout keeps both native entry points without the ZIP page wrapper',()=>{
 const html=require('node:fs').readFileSync(require.resolve('../src/index.html'),'utf8');
 const block=html.split('id="text-compare-page"')[1].split('id="zip-update-page"')[0];
 assert.doesNotMatch(block,/zip-update-(page|heading|actions|sources)/);
 assert.equal(block.match(/class="tc-drop"/g).length,2);
 for(const key of ['example','quick','pick-left','pick-folder-left','pick-right','pick-folder-right','paste-mode-left','paste-mode-right','source-resize','result-resize']){
  assert.equal(block.split('id="text-compare-'+key+'"').length,2,key);
 }
});
test('ordinary visual sides map directly and ZIP places current before incoming',()=>{
 const ordinary=['left','right'],zip=['incoming','current'];
 assert.deepEqual([0,1].map(i=>ordinary[model.displaySlot(false,i)]),ordinary);
 assert.deepEqual([0,1].map(i=>zip[model.displaySlot(true,i)]),['current','incoming']);
});
test('ZIP arrow direction chooses the opposite source without swapping IPC slots',()=>{
 const decisions=['current','incoming'];
 assert.equal(decisions[model.displaySlot(true,0)],'incoming');
 assert.equal(decisions[model.displaySlot(true,1)],'current');
});

test('result headers use independent language hints and preserve input',()=>{
 assert.equal(model.detect('a.sql',''),'SQL');
 assert.equal(model.detect('貼上文字',"import 'package:app/main.dart';"),'Dart');
 assert.equal(model.detect('a.cs','SELECT'),'C#');
 assert.ok(model.tokens('SELECT id FROM t','SQL').length>=2);
 assert.deepEqual(model.tokens('<script>','純文字'),[]);
 const rows=compare('a\r\nb\n','a\r\n').rows;
 assert.equal(model.describe(rows,0).eol,'混合');
 assert.equal(model.describe(rows,1).lines,1);
 assert.equal(model.describe(rows,0).sample,'a\r\nb\n');
});

test('aligned edit previews do not shift common code after a deletion and insertion',()=>{
 const a='class App {\n  final int n;\n  void run() {\n    return;\n  }\n}';
 const b=a.replace('  final int n;\n','').replace('    return;', '    print(42);\n    return;');
 const res=compare(a,b);
 assert.equal(res.differences.length,2);
 assert.ok(res.rows.some(row=>row[0]===3&&row[2]===2&&!row[4]));
 assert.ok(res.rows.some(row=>row[0]===4&&row[2]===4&&!row[4]));
 assert.equal(compare(a,a).differences.length,0);
});
test('standalone custom blocks remain bounded and staged reviews reject custom decisions',()=>{
 const {compose}=require('../src/text-compare-merge');
 const r=compare('one\nsame','two\nsame'),d=[{text:'three\n'}];
 assert.throws(()=>compose(r,d,null,true));
 assert.equal(compose(r,d,null,true,true).text,'three\nsame');
 assert.throws(()=>compose(r,[{text:'\ud800'}],null,true,true));
 assert.equal(compose(r,[{text:''}],null,true,true).text,'same');
});

test('Dart similar lines move only display gaps and preserve every merge decision',()=>{
 const merge=require('../src/text-compare-merge');
 const left='start\r\n\r\nWidget _keywordField() {\r\n  return shared.PrimaryTextField(\r\nend\r\n\r\n// filters\r\n  searchCriteriaController.appliedCriteria.questionType?.isNotEmpty == true';
 const right='start\r\nshared.PrimaryTextField(\r\nend\r\nsearchCriteriaController.appliedCriteria.questionType?.isNotEmpty == true';
 for(const pair of [[left,right],[right,left]]){
  const base=compare(...pair),copy=structuredClone(base),aligned=model.align(base);
  assert.deepEqual(base,copy);
  assert.deepEqual(aligned.differences,base.differences);
  assert.deepEqual(aligned.rows.filter(r=>r[4]&&r[0]&&r[2]).map(r=>r[pair[0]===left?0:2]),[4,8]);
  for(const k of [0,1])assert.equal(aligned.rows.map(r=>r[2*k+1]).join(''),pair[k]);
  for(const first of ['incoming','current','both'])for(const second of ['incoming','current','both']){
   for(const order of [true,false])assert.deepEqual(merge.compose(aligned,[first,second],null,order),merge.compose(base,[first,second],null,order));
  }
  for(const flag of [{readOnly:true},{threeWay:{}},{issues:[[1],[]]}]){
   const special={...base,...flag};assert.equal(model.align(special),special);
  }
 }
});
test('bounded display alignment preserves original line numbers and skips oversized blocks',()=>{
 for(let n=2;n<=110;n+=3){
  const rows=Array.from({length:n},(_,i)=>[i+1,'data '+i+'\n',i<n/2?i+1:0,i<n/2?'data '+(2*i)+'!\n':'',1]);
  const base={rows,differences:[0]},next=model.align(base);
  if(n>96)assert.equal(next,base);
  for(const k of [0,2])assert.deepEqual(next.rows.filter(r=>r[k]).map(r=>r.slice(k,k+2)),rows.filter(r=>r[k]).map(r=>r.slice(k,k+2)));
 }
 assert.equal(model.ranges('test','text','char')[0].filter(x=>x.changed)[0].value,'s');
});
test('optional spacing and EOF comparisons leave authoritative text intact',()=>{
 const a='a  b\r\n',b='a b';
 for(const options of [{collapse:true},{finalEol:true}])assert.equal(filtered(a,b,options).differences.length,1);
 const result=filtered(a,b,{collapse:true,finalEol:true});
 assert.equal(result.filtered,true);assert.deepEqual(result.differences,[]);
 assert.deepEqual(result.rows[0],[1,a,1,b,0]);
});

const rowMenu=require('../src/row-context-menu');
test('native row menu groups commands and preserves disabled and checked states',()=>{
 const actions=[];
 const entries=rowMenu.template([['複製本行',false],['就地編輯',true],['自動換行',false,true]],i=>actions.push(i));
 assert.equal(entries[1].type,'separator');
 assert.equal(entries[2].enabled,false);
 assert.equal(entries[4].checked,true);
 for(const item of entries)item.click?.();
 assert.deepEqual(actions,[0,2]);
 assert.throws(()=>rowMenu.template([['未知動作',false]],()=>{}));
});
test('native menu ignores foreign senders, resolves selections once and cancels without actions',async()=>{
 const win=Object.assign(new (require('node:events').EventEmitter)(),{isFocused:()=>true,isDestroyed:()=>false,webContents:{}});
 let invoke,count=0;
 rowMenu.register((_,fn)=>{invoke=fn;},{buildFromTemplate:items=>({popup({callback}){
  if(!count++)items[0].click();
  callback();
 }})},()=>win);
 const entries=[['複製本行',false]],event={sender:win.webContents};
 assert.equal(await invoke({},entries),-1);
 assert.equal(await invoke(event,entries),0);
 assert.equal(await invoke(event,entries),null);
 assert.equal(win.listenerCount('closed'),0);
});
test('row copy requires a native selection and consumes the bounded grant once',async()=>{
 const win=Object.assign(new (require('node:events').EventEmitter)(),{isFocused:()=>true,isDestroyed:()=>false,webContents:{}});
 const handlers={},writes=[],e={sender:win.webContents};
 rowMenu.register((name,fn)=>handlers[name]=fn,{buildFromTemplate:items=>({popup({callback}){items[0].click();callback();}})},()=>win,{writeText:s=>writes.push(s)});
 const choose=label=>handlers['row-context-menu'](e,[[label,false]]);
 const copy=text=>handlers['row-context-copy'](e,text);
 await assert.rejects(copy('no'));
 await choose('跳至行號');await assert.rejects(copy('no'));
 await choose('複製本行');await copy('一行');
 await assert.rejects(copy('replay'));
 await choose('複製本行');await assert.rejects(copy('a'.repeat(8388609)),/8 MiB/);
 assert.deepEqual(writes,['一行']);
});
