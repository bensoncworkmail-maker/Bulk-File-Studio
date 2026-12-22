'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {autoTracks,attachmentLocation,attachmentName,workspaceLayout}=require('../src/notes-table-state');
const {normalize}=require('../src/settings-model');
const id='98765432-1234-1234-1234-123456789012';
test('bounded auto tracks stay left aligned and stable in incomplete rows',()=>{
 for(const [d,max] of [320,420,560].entries()){
  const style=workspaceLayout({notesWorkspace:{tables:{[id]:{d}}}},{id});
  assert.deepEqual(autoTracks(1400,1,style),{columns:1,width:max});
  assert.deepEqual(autoTracks(180,12,style),{columns:1,width:180});
  for(let w=240;w<2300;w+=7){
   const a=autoTracks(w,17,style);
   assert.ok(a.width<=max&&a.columns*a.width+(a.columns-1)*style.gap<=w+.001);
  }
 }
 const style={min:260,gap:10,d:1};
 assert.equal(autoTracks(1400,2,style).width,420);
 assert.equal(autoTracks(1400,4,style).width,342.5);
 assert.equal(autoTracks(1400,18,style).width,272);
});
test('display locations preserve drive, share and terminal directories',()=>{
 assert.equal(attachmentLocation('D:\\HR\\Manual\\指南.pdf'),'D:\\HR\\Manual');
 assert.equal(attachmentLocation('C:\\a.txt'),'C:\\');
 assert.equal(attachmentLocation('C:\\AppData\\workspace-files\\uuid\\a.txt','文件'),'工作區附件 › 文件');
 assert.equal(attachmentLocation('\\\\host\\share\\projects\\one\\HR\\Documents\\a.txt'),'\\\\host\\share\\…\\HR\\Documents');
 assert.equal(attachmentLocation('C:\\Users\\demo\\OneDrive\\Projects\\HR\\Docs\\a.txt'),'OneDrive\\…\\HR\\Docs');
 assert.equal(attachmentLocation('/tmp/data/a.pdf'),'/tmp/data');
 assert.equal(attachmentName('指南.pdf'),'指南.pdf');
 assert.match(attachmentName('參考資料'.repeat(25)+'.html'),/….*\.html$/);
});
test('preference migration keeps explicit false values, custom layout and prior profile snapshot',()=>{
 const options={profile:'new',twoLines:true,mask:false,hideLocation:true,foldFiles:true,foldRelated:false,foldNote:true,mini:true,tables:{[id]:{summary:'電話,筆記',width:360,d:1}},snapshot:{notesPanelWidth:245}};
 const saved=normalize({notesWorkspace:options}).notesWorkspace;
 for(const k of Object.keys(options))assert.deepEqual(saved[k],options[k]);
 assert.equal(normalize({notesWorkspace:{profile:'new',mini:'false'}}).notesWorkspace.mini,undefined);
});
const {cardNeighbor,privateSummary}=require('../src/notes-table-state');
test('AA navigation uses rendered positions including wrapped rows and incomplete last row',()=>{
 const boxes=[{left:0,top:0},{left:150,top:0},{left:420,top:0},{left:0,top:120},{left:215,top:120}];
 assert.equal(cardNeighbor(boxes,2,'ArrowDown'),4);
 assert.equal(cardNeighbor(boxes,4,'ArrowUp'),1);
 assert.equal(cardNeighbor(boxes,4,'ArrowRight'),-1);
 assert.equal(cardNeighbor(boxes,0,'ArrowLeft'),-1);
 assert.equal(cardNeighbor(boxes,2,'ArrowRight'),3);
 assert.equal(cardNeighbor(boxes,3,'ArrowUp'),0);
 assert.equal(cardNeighbor(boxes,4,'ArrowDown'),-1);
});
test('AA card-only masking survives profile switching and filters malformed fields',()=>{
 const table=require('../src/notes-table-state');
 const raw={profile:'new',tables:{[id]:{hiddenFields:[id,'notes',id,34,'other'],d:1,summary:'筆記,負責人'}}};
 let data=normalize({notesWorkspace:raw});
 const change=profile=>{data=normalize({...data,...table.workspaceProfile(data,profile)});};
 change('classic');assert.deepEqual(data.notesWorkspace.tables,{});
 change('new');assert.deepEqual(data.notesWorkspace.tables[id],{hiddenFields:[id,'notes'],summary:'筆記,負責人',d:1});
 assert.equal(privateSummary('日常筆記',false,['notes']),true);
 assert.equal(privateSummary('TeamViewer 存取',false),true);
 assert.equal(privateSummary('一般紀錄',false),false);
 assert.equal(privateSummary('一般紀錄',true),true);
});
test('AA attachment names keep file extensions and short titles',()=>{
 assert.equal(attachmentName('a'.repeat(43)+'.html'),'a'.repeat(43)+'.html');
 assert.equal(attachmentName('a'.repeat(60)+'.html'),'a'.repeat(30)+'…'+'a'.repeat(10)+'.html');
});
test('AB shared status palette respects field colors, custom choices and own keys',()=>{
 const {choiceTone}=require('../src/notes-table-state');
 assert.equal(choiceTone('合作中'),'green');
 assert.equal(choiceTone('待跟進'),'amber');
 assert.equal(choiceTone('已完成'),'gray');
 assert.equal(choiceTone('合作中',{合作中:'purple'}),'purple');
 assert.equal(choiceTone('合作中',{合作中:'purple'},{合作中:'#245390'}),'#245390');
 assert.equal(choiceTone('constructor'),'blue');
 assert.equal(choiceTone('合作中',{合作中:'invalid'}),'green');
});
test('AB custom colors survive switching profiles without retaining invalid entries',()=>{
 const {workspaceProfile}=require('../src/notes-table-state');
 let s=normalize({notesWorkspace:{profile:'new',tones:{合作中:'amber',其他:'invalid'}}});
 for(const mode of ['classic','new'])s=normalize({...s,...workspaceProfile(s,mode)});
 assert.deepEqual(s.notesWorkspace.tones,{合作中:'amber'});
});

test('AC summary falls through missing fields without resurfacing sensitive values',()=>{
 const {summaryKeys}=require('../src/notes-table-state');
 const fields=['電話','Email','密碼','地區','負責人','客戶代號'].map(label=>({label,type:'text'}));
 assert.deepEqual(summaryKeys('地區,電話，地區',fields),['地區','筆記','負責人','客戶代號']);
 assert.deepEqual(summaryKeys('',fields),['筆記','負責人','客戶代號','地區']);
});
test('AC tags preserve the spelling of the first occurrence and discard blanks',()=>{
 const {recordTags}=require('../src/notes-table-state');
 assert.deepEqual(recordTags([' AWS ','','aws','教材','教材','A B','  ']),['AWS','教材','A B']);
});
test('AD card summaries preserve filename suffixes and do not include URL credentials or queries',()=>{
 const {compactExcerpt}=require('../src/notes-table-state');
 assert.equal(compactExcerpt('參考 https://user:pwd@example.org/a/b/c?key=private#x'),'參考 example.org/a/…/c');
 assert.equal(compactExcerpt('規格_v2.pdf'),'規格_v2.pdf');
 const original='Bulk_File_Studio_Integration_Plan_zh_hant_v1.html';
 assert.match(compactExcerpt(original),/^Bulk_File_S….*_v1\.html$/);
 assert.equal(compactExcerpt('a\nb'),'a\nb');
});
test('AD per-sheet form widths, reading preferences and existing table settings survive normalization',()=>{
 const field='12345678-1234-1234-1234-123456789012';
 const a={d:1,width:340,summary:'筆記',spans:{[field]:2,[id]:1}};
 const workspace={profile:'new',readWrap:false,readFont:19,rememberEditor:false,tables:{[id]:a}};
 const data=normalize({notesWorkspace:workspace,dialogSizes:{'w-reader-dialog':{width:821,height:665}}});
 const saved=normalize(data);
 assert.deepEqual(saved.notesWorkspace.tables[id],a);
 for(const k of ['readWrap','readFont','rememberEditor'])assert.equal(saved.notesWorkspace[k],workspace[k]);
 assert.deepEqual(saved.dialogSizes['w-reader-dialog'],{width:821,height:665});
});
test('AD invalid field widths and reader values do not overwrite defaults',()=>{
 const result=normalize({notesWorkspace:{profile:'new',tables:{[id]:{spans:{fake:1,[id]:4},width:340}},readFont:99,readWrap:0,rememberEditor:'yes'}}).notesWorkspace;
 assert.deepEqual(result.tables[id],{spans:{},width:340});
 for(const key of ['readFont','readWrap','rememberEditor'])assert.equal(result[key],undefined);
});
