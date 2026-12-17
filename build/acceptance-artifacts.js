'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const manifest=require('../package.json');
async function inspectExe(dir,type){
 const name=manifest.build[type==='setup'?'nsis':'portable'].artifactName
  .replace('${version}',manifest.version).replace('${arch}',process.arch).replace('${ext}','exe');
 const file=path.join(dir,name),hash=crypto.createHash('sha256');
 const stat=fs.lstatSync(file);
 assert.ok(stat.isFile()&&stat.size>1024*1024,'Missing or truncated executable');
 let bytes=0;
 for await(const chunk of fs.createReadStream(file)){
  if(!bytes)assert.equal(chunk.toString('ascii',0,2),'MZ');
  bytes+=chunk.length;hash.update(chunk);
 }
 assert.equal(stat.size,bytes);
 return {name,bytes,sha256:hash.digest('hex')};
}
function inspectAsar(file){
 const asar=require('@electron/asar');
 const pkg=JSON.parse(asar.extractFile(file,'package.json'));
 assert.equal(pkg.version,manifest.version);
 assert.equal(pkg.main,manifest.main);
 const files=['main','preload','file-compare-core','file-compare-ipc','text-compare-ipc','text-compare-engine','zip-update'];
 for(const name of files){
  const relative='src/'+name+'.js';
  assert.ok(asar.extractFile(file,relative).equals(fs.readFileSync(path.join(__dirname,'..',relative))),relative+' mismatch');
 }
 return {version:pkg.version,matched:files.length};
}
module.exports={inspectExe,inspectAsar};
