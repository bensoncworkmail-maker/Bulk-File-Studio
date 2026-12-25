'use strict';
// Separate Electron entry. Never starts the production workspaces, imports a
// user profile or accepts a file name, command line or URL from the caller.
const fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {classify,request,openEditor}=require('../src/smart-preview');
const JSZip=require('jszip');

function pdf(){
 const content='BT /F 22 Tf 65 650 Td (Bulk File Studio - PDF preview) Tj ET\n';
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Count 1 /Kids [3 0 R] >>',
  '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F 5 0 R >> >> >>',
  '<< /Length '+content.length+' >>\nstream\n'+content+'endstream','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
 let body='%PDF-1.4\n',xref='xref\n0 6\n0000000000 65535 f \n';
 objects.forEach((o,i)=>{xref+=String(body.length).padStart(10,'0')+' 00000 n \n';body+=(i+1)+' 0 obj\n'+o+'\nendobj\n';});
 return Buffer.from(body+xref+'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+body.length+'\n%%EOF\n');
}
async function sheet(){
 const zip=new JSZip(),ss='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
 const relationships=(t,f)=>'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="'+rel+'/'+t+'" Target="'+f+'"/></Relationships>';
 zip.file('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>');
 zip.file('_rels/.rels',relationships('officeDocument','xl/workbook.xml'));
 zip.file('xl/workbook.xml','<workbook xmlns="'+ss+'" xmlns:r="'+rel+'"><sheets><sheet name="Sample" sheetId="1" r:id="rId1"/></sheets></workbook>');
 zip.file('xl/_rels/workbook.xml.rels',relationships('worksheet','worksheets/sheet1.xml'));
 zip.file('xl/worksheets/sheet1.xml','<worksheet xmlns="'+ss+'"><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>Bulk File Studio</t></is></c></row></sheetData></worksheet>');
 return zip.generateAsync({type:'nodebuffer'});
}
function silence(){
 const b=Buffer.alloc(16044);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);
 b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(8000,24);
 b.writeUInt32LE(16000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(16000,40);return b;
}
const samples=[
 ['預設 PDF 閱讀器','pdf',pdf],['試算表','xlsx',sheet],['相片','png',({nativeImage})=>nativeImage.createFromBitmap(Buffer.from([182,77,99,255,133,150,22,255,133,150,22,255,182,77,99,255]),{width:2,height:2}).resize({width:256}).toPNG()],
 ['播放器（1 秒靜音）','wav',silence],
 ...['VS Code','Notepad++','記事本'].map((name,i)=>[name,'txt',()=>Buffer.from('Bulk File Studio · 測試文字檔。可自行修改及儲存。'),i])
];
async function createSample(index,electron){
 const [name,ext,generate,editor]=samples[index];
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'BFS-Sample-'));
 const file=path.join(dir,'BFS-Preview.'+ext);
 const bytes=await generate(electron);
 await fs.writeFile(file,bytes,{flag:'wx'});
 const original=await fs.lstat(file,{bigint:true});
 async function resolve(){
  const s=await fs.lstat(file,{bigint:true});
  if(!s.isFile()||s.nlink!==1n||s.ino!==original.ino||s.dev!==original.dev||s.ctimeNs!==original.ctimeNs||
     s.size!==original.size||path.relative(file,await fs.realpath(file))!==''||!bytes.equals(await fs.readFile(file)))throw Error('範例檔已變更，請重新建立。');
  return {file,size:bytes.length};
 }
 const value={action:'handoff',method:editor===undefined?'system':'editor',editor};
 if(!classify(file.split(path.sep).pop())[editor===undefined?'system':'editor'])throw Error('不可外開的格式。');
 return {file,name,resolve,open:()=>request(value,resolve,{edit:openEditor,open:f=>electron.shell.openPath(f)})};
}
async function start(){
 const electron=require('electron'),{app,dialog}=electron;
 app.setPath('userData',await fs.mkdtemp(path.join(os.tmpdir(),'BFS-TestProfile-')));
 await app.whenReady();
 const ask=async(message,detail,buttons)=>(await dialog.showMessageBox({title:'Bulk File Studio · 外部程式驗收',message,detail,buttons,defaultId:buttons.length-1,cancelId:buttons.length-1,noLink:true})).response;
 for(;;){
  const i=await ask('選擇要測試的程式','只會使用新建的範例，不讀取正式資料或快照。離開後暫存檔會保留，方便在外部程式中繼續檢查。',[...samples.map(x=>x[0]),'離開']);
  if(i===samples.length)break;
  try{
   const s=await createSample(i,electron);
   if(await ask('交給「'+s.name+'」開啟？',s.file,['開啟範例','取消']))continue;
   await s.open();
   await ask('已送出開啟要求','請確認外部程式及檔案內容。若要驗證變更，請先修改並儲存文字範例。',['檢查範例狀態']);
   const changed=await s.resolve().then(()=>false,()=>true);
   await ask(changed?'範例已變更或無法讀取':'範例未變更',s.file,['返回']);
  }catch(e){await ask('無法完成測試',e.message,['返回']);}
 }
 app.exit(0);
}
if(process.versions.electron&&process.type==='browser')start().catch(e=>{console.error(e);require('electron').app.exit(1);});
module.exports={createSample,samples};

