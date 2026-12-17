'use strict';
// Only loaded by the standalone benchmark, before the comparison modules.
// Inclusive elapsed times overlap. Keep these runs separate from normal timings.
const fs=require('node:fs'),crypto=require('node:crypto');
let counters;
function wrap(object,key,name=key,kind='sync'){
 const original=object[key];
 object[key]=function(...args){
  if(!counters)return original.apply(this,args);
  const record=counters[name]??={calls:0,ms:0};
  record.calls++;
  const start=performance.now(),end=()=>{record.ms+=performance.now()-start;};
  if(kind==='callback'){
   const callback=args.pop();
   args.push(function(...values){end();return callback.apply(this,values);});
   return original.apply(this,args);
  }
  if(kind==='promise')return original.apply(this,args).finally(end);
  try{return original.apply(this,args);}finally{end();}
 };
}
for(const key of ['lstat','stat','realpath','opendir'])wrap(fs.promises,key,key,'promise');
for(const key of ['open','close','read'])wrap(fs,key,key,'callback');
for(const key of ['statSync','lstatSync','realpathSync','openSync','closeSync','writeFileSync'])wrap(fs,key);
wrap(require('../src/offline-policy'),'assertLocalPath');
for(const key of ['update','digest'])wrap(crypto.Hash.prototype,key,'sha256.'+key);
wrap(require('../src/file-compare-source'),'scan','recursiveScan','promise');
wrap(require('../src/compare-archive'),'scan','side','promise');
module.exports={start(){counters={};for(const key of ['stat','realpath','statSync','realpathSync'])counters[key]={calls:0,ms:0};},stop(){const result=counters;counters=null;return result;}};
