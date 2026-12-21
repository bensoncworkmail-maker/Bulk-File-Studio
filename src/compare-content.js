'use strict';
const {Worker}=require('node:worker_threads');
const {crc32}=require('node:zlib');
const {inspect}=require('./file-compare-source');
const {readStableBytesAsync}=require('./bounded-file-read');

function dimensions(width,height,type){
 if(!width||!height||width>8192||height>8192||width*height>4194304)throw Error('圖片每邊最多 8,192，總計最多 4,194,304 像素');
 return {width,height,type};
}
function imageHeader(b){
 if(b.subarray(0,8).toString('hex')==='89504e470d0a1a0a'){
  let size,data=false;
  for(let p=8;p+12<=b.length;){
   const n=b.readUInt32BE(p),end=p+8+n,tag=b.toString('latin1',p+4,p+8);
   if(end+4>b.length||crc32(b.subarray(p+4,end))!==b.readUInt32BE(end))break;
   if(tag==='acTL')throw Error('只支援靜態 PNG');
   if(['iCCP','zTXt','iTXt'].includes(tag)&&n>1048576)throw Error('圖片附加資料過大');
   if(tag==='IHDR'){
    if(p!==8||n!==13)break;
    size=dimensions(b.readUInt32BE(16),b.readUInt32BE(20),'image/png');
   }else if(!size)break;
   if(tag==='IDAT')data=true;
   if(tag==='IEND'&&data&&!n&&end+4===b.length)return size;
   p=end+4;
  }
 }else if(b[0]===255&&b[1]===216&&b.at(-2)===255&&b.at(-1)===217){
  let size;
  for(let p=2;p+4<=b.length;){
   if(b[p++]!==255)break;
   while(b[p]===255)p++;
   const tag=b[p++];
   if(p+2>b.length)break;
   const n=b.readUInt16BE(p);
   if(n<2||p+n>b.length)break;
   if(tag===218&&size)return size;
   if(tag>=192&&tag<=207&&![196,200,204].includes(tag)){
    if(size||n<8||![192,193,194].includes(tag))break;
    size=dimensions(b.readUInt16BE(p+5),b.readUInt16BE(p+3),'image/jpeg');
   }
   p+=n;
  }
 }
 throw Error('PNG／JPEG 結構損毀或格式不支援');
}
function spreadsheets(inputs,check){
 return new Promise((resolve,reject)=>{
  const filename=require('node:path').join(__dirname,'compare-workbook.js').replace(/([\\/])([^\\/]+\.asar)([\\/])/,'$1$2.unpacked$3');
  const worker=new Worker(filename,{workerData:inputs,resourceLimits:{maxOldGenerationSizeMb:256}});
  const timer=setTimeout(()=>finish(Error('Excel 比較逾時')),20000);
  const poll=setInterval(()=>{try{check();}catch(error){finish(error);}},100);
  function finish(error,value){
   clearTimeout(timer);clearInterval(poll);worker.terminate();
   if(error)reject(error);else resolve(value);
  }
  worker.once('message',data=>finish(data.error?Error(data.error):null,data.result));
  worker.once('error',()=>finish(Error('Excel 內容過大或無法解析')));
  worker.once('exit',()=>{clearTimeout(timer);clearInterval(poll);reject(Error('Excel 比較提前結束'));});
 });
}
async function inspectPair(service){
 const sources=service.sources.slice();
 if(service.mode!=='file'||sources.length!==2||!sources.every(x=>x?.kind==='file'))throw Error('請先選擇左右本機檔案');
 const paths=sources.map(x=>x.path),excel=paths.every(p=>/\.xlsx$/i.test(p));
 if(!excel&&!paths.every(p=>/\.(png|jpe?g)$/i.test(p)))throw Error('請選兩張 PNG／JPEG 或兩份 .xlsx，可繼續使用一般比較');
 const inputs=[];
 async function verify(item){
  service.check();
  if((await inspect(item.path,'file',service.root)).identity!==item.identity)throw Error('檔案已變更，請重新選取');
 }
 for(const item of sources){
  await verify(item);
  const bytes=await readStableBytesAsync(item.path,{maxBytes:16*1024*1024,label:'內容檢視來源'});
  inputs.push(excel?bytes:{...imageHeader(bytes),bytes:Uint8Array.from(bytes)});
 }
 const result=excel?{book:await spreadsheets(inputs,()=>service.check())}:{images:inputs};
 for(const item of sources)await verify(item);
 return {...result,paths};
}
module.exports={inspectPair,imageHeader};
