'use strict';
const fs=require('./physical-fs'),crypto=require('node:crypto');
// Callers validate the path and file identity around this bounded stream.
module.exports=async function hashContents(file,check,max){
 const hash=crypto.createHash('sha256');let size=0;
 for await(const chunk of fs.createReadStream(file)){
  check();size+=chunk.length;if(size>max)throw Error('檔案超過大小上限');
  hash.update(chunk);
 }
 return {size,hash:hash.digest('hex')};
};
