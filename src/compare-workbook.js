'use strict';
// Parse only bounded in-memory spreadsheet parts. No extraction, formula evaluation or URI resolution.
const {workerData,parentPort,isMainThread}=require('node:worker_threads');
const {crc32}=require('node:zlib');
const {xml2js}=require('xml-js');
const {preflight,children,first,attr,content,decodeExcelText}=require('./xlsx-parts');
function requireValid(ok,message='活頁簿結構無效或不支援'){
 if(!ok)throw Error(message);
}
function rich(node){
 return decodeExcelText([first(node,'t'),...children(node,'r').map(r=>first(r,'t'))].map(content).join(''));
}
function workbook(bytes){
 const parts=new Map(),sheets=new Map();
 preflight(Buffer.from(bytes),(name,data,crc)=>{
  requireValid(crc32(data)===crc,'XLSX 校驗失敗');
  if(/^xl\/(workbook\.xml|_rels\/workbook.xml.rels|styles\.xml|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/.test(name))parts.set(name,data);
 });
 let nodes=0,cells=0,length=0;
 function read(name,tag){
  requireValid(parts.has(name),'缺少必要的工作簿資料');
  const xml=new TextDecoder('utf-8',{fatal:true}).decode(parts.get(name));
  requireValid(!/<!DOCTYPE|<!ENTITY/i.test(xml),'不接受 XML 實體宣告');
  nodes+=xml.split('<',300001).length;
  requireValid(nodes<=300000,'XML 節點過多');
  const doc=xml2js(xml,{compact:false,captureSpacesBetweenElements:true,ignoreComment:true});
  const root=first(doc,tag);
  requireValid(root);
  return root;
 }
 const book=read('xl/workbook.xml','workbook'),rels=new Map();
 for(const rel of children(read('xl/_rels/workbook.xml.rels','Relationships'),'Relationship')){
  const id=attr(rel,'Id');
  requireValid(id&&!rels.has(id));
  rels.set(id,attr(rel,'TargetMode')==='External'?null:attr(rel,'Target'));
 }
 const strings=parts.has('xl/sharedStrings.xml')?children(read('xl/sharedStrings.xml','sst'),'si').map(rich):[];
 const styles=parts.has('xl/styles.xml')?read('xl/styles.xml','styleSheet'):null;
 const formats=new Map(children(first(styles,'numFmts'),'numFmt').map(x=>[attr(x,'numFmtId'),attr(x,'formatCode')]));
 const dates=children(first(styles,'cellXfs'),'xf').map(x=>{
  const id=attr(x,'numFmtId'),code=(formats.get(id)||'').replace(/"[^"]*"|\\./g,'');
  return id>=14&&id<=22||id>=27&&id<=36||id>=45&&id<=47||id>=50&&id<=58||/[ymdhs]/i.test(code);
 });
 const epoch=['1','true'].includes(attr(first(book,'workbookPr'),'date1904'))?'1904':'1900';
 const list=children(first(book,'sheets'),'sheet'),used=new Set();
 requireValid(list.length&&list.length<=100,'請選擇含 1 至 100 張工作表的活頁簿');
 for(const sheet of list){
  const name=attr(sheet,'name'),target=rels.get(attr(sheet,'id'));
  requireValid(name&&!sheets.has(name)&&/^(?:\/xl\/)?worksheets\/[^/]+\.xml$/.test(target),'工作表名稱或本機位置無效');
  const file=target.startsWith('/')?target.slice(1):'xl/'+target;
  requireValid(!used.has(file));used.add(file);
  const data=first(read(file,'worksheet'),'sheetData'),values=new Map(),rows=new Set(),cols=new Set(),seen=new Set();
  requireValid(data);sheets.set(name,{values,rows,cols});
  for(const row of children(data,'row'))for(const c of children(row,'c')){
   const ref=attr(c,'r'),m=/^([A-Z]{1,3})([1-9]\d{0,6})$/.exec(ref);
   requireValid(m&&+m[2]<=1048576&&(m[1].length<3||m[1]<='XFD')&&!seen.has(ref)&&(!attr(row,'r')||attr(row,'r')===m[2]),'儲存格位置不明或重複');
   seen.add(ref);requireValid(++cells<=50000,'每份活頁簿最多 50,000 格');
   const f=first(c,'f'),v=first(c,'v'),inline=first(c,'is');
   requireValid(children(c,'f').length<=1&&children(c,'v').length<=1&&children(c,'is').length<=1&&!(inline&&(v||f)));
   if(!f&&!v&&!inline)continue;
   if(attr(c,'s')!==undefined)requireValid(/^\d+$/.test(attr(c,'s'))&&+attr(c,'s')<dates.length,'儲存格格式索引無效');
   requireValid(!f||(!attr(f,'t')||attr(f,'t')==='normal')&&content(f),'不支援共用、陣列或不完整公式');
   let type=attr(c,'t')||'n',value=v?content(v):null;
   if(type==='s'&&v){
    requireValid(/^\d+$/.test(value)&&strings[value]!==undefined,'共用字串索引無效');
    value=strings[value];type='str';
   }else if(type==='inlineStr'){
    requireValid(inline);value=rich(inline);type='str';
   }else if(type==='n'&&value!==null){
    if(!value.trim()){if(!f)continue;value=null;}
    else{
     requireValid(Number.isFinite(Number(value)));
     if(dates[attr(c,'s')||0])type='日期序號 '+epoch;
    }
   }else requireValid(['n','str','b','d','e'].includes(type),'不支援此儲存格類型');
   const formula=f?content(f):null;
   length+=(value?.length||0)+(formula?.length||0);
   requireValid(length<=2000000,'儲存格內容過多');
   values.set(ref,{type,value,formula});rows.add(m[2]);cols.add(m[1]);
  }
 }
 return sheets;
}
function compare(left,right){
 const result=[];
 for(const name of new Set([...left.keys(),...right.keys()])){
  const a=left.get(name),b=right.get(name);
  if(!a||!b){result.push({name,status:a?'僅左側工作表':'僅右側工作表',changes:[]});continue;}
  const changes=[];
  for(const ref of new Set([...a.values.keys(),...b.values.keys()])){
   const l=a.values.get(ref),r=b.values.get(ref);
   if(l&&r&&l.type===r.type&&l.value===r.value&&l.formula===r.formula)continue;
   changes.push({ref,l,r,reason:!l?'新增':!r?'移除':l.formula!==r.formula?'公式改變':l.formula!==null?'快取值改變':'值或類型改變'});
  }
  const only=(x,y)=>[...x].filter(k=>!y.has(k));
  result.push({name,changes,status:changes.length+' 格差異',addedRows:only(b.rows,a.rows),removedRows:only(a.rows,b.rows),
   addedCols:only(b.cols,a.cols),removedCols:only(a.cols,b.cols)});
 }
 return result;
}
if(!isMainThread&&require.main===module){
 try{parentPort.postMessage({result:compare(...workerData.map(workbook))});}
 catch(error){parentPort.postMessage({error:error.message});}
}
module.exports={workbook,compare};
