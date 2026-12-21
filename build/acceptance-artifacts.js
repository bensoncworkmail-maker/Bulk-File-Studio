'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {navigationTrace,packageFailure}=require('./acceptance-report');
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
 const files=['main','ipc-sender','offline-policy','packaged-check','preload','file-compare-core','file-compare-ipc','text-compare-ipc','text-compare-engine','zip-update',
  'file-compare-ui','file-compare-quick','text-compare-ui','text-compare-merge','compare-content','compare-content-ui','compare-workbook','xlsx-parts','compare-duplicates'];
 const assets=[...files.map(name=>name+'.js'),'index.html','file-compare.css','text-compare.css'];
 for(const name of assets){
  const relative='src/'+name;
  assert.ok(asar.extractFile(file,relative).equals(fs.readFileSync(path.join(__dirname,'..',relative))),relative+' mismatch');
 }
 return {version:pkg.version,matched:assets.length};
}
function smoke(unpacked,parent,stage={}){
 const dir=fs.mkdtempSync(path.join(parent,'package-ui-'));
 const exe=path.join(unpacked,process.platform==='win32'?manifest.build.productName+'.exe':manifest.name);
 const env={...process.env,TEMP:dir,TMP:dir,TMPDIR:dir};
 delete env.ELECTRON_RUN_AS_NODE;
 const args=['--bfs-acceptance-ui'];
 if(process.platform==='linux'&&!env.DISPLAY)args.push('--ozone-platform=headless','--disable-gpu');
 const result=require('node:child_process').spawnSync(exe,args,{env,timeout:60000,encoding:'utf8',windowsHide:true});
 stage.exitCode=result.status;
 stage.navigation=navigationTrace(result.stderr||'');
 if(result.error)throw result.error;
 assert.equal(result.status,0,'Packaged UI exit '+result.status+' '+result.stderr);
 const roots=fs.readdirSync(dir).filter(name=>name.startsWith('bfs-smoke-'));
 assert.equal(roots.length,1);
 const evidence=JSON.parse(fs.readFileSync(path.join(dir,roots[0],'passed.json'),'utf8'));
 assert.deepEqual(evidence,{version:manifest.version,ipc:true,modes:3});
 return evidence;
}
// A fresh profile per attempt, with the same inspected executable. Keep failures
// even when a later launch passes. Only local logs receive the raw error text.
function repeatSmoke(unpacked,parent,stage,launch=smoke){
 stage.attempts=[];
 let ui,first;
 const errors=[];
 for(let i=1;i<=3;i++){
  const attempt={run:i,status:'running'};
  stage.attempts.push(attempt);
  try{
   ui=launch(unpacked,parent,attempt);
   attempt.status='passed';
  }catch(error){
   attempt.status='failed';
   attempt.diagnostic=packageFailure(String(error));
   first??=attempt;
   errors.push('Run '+i+' '+error);
  }
 }
 stage.exitCode=(first||stage.attempts[0]).exitCode;
 if(first)throw Error(errors.join('\n'));
 return ui;
}
module.exports={inspectExe,inspectAsar,smoke,repeatSmoke};
