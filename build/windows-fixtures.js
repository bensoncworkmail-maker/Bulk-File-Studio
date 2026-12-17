'use strict';
// PowerShell is only used for Windows APIs unavailable through node:fs.
const path=require('node:path'),fs=require('node:fs/promises'),assert=require('node:assert/strict');
const {spawn,spawnSync}=require('node:child_process');
const {once}=require('node:events');
const {assertLocalPath}=require('../src/offline-policy');
const args=script=>['-NoLogo','-NoProfile','-NonInteractive','-Command',"$ErrorActionPreference='Stop';"+script];
const shell=()=>path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe');
function localDrive(dir){
 if(!/^[a-z]:[\\/]/i.test(dir))throw Error('Use a local TEMP drive');
 const result=spawnSync(shell(),args(`
  $drive=[System.IO.DriveInfo]::new($env:BFS_DRIVE)
  if($drive.DriveType -ne 'Fixed'){throw 'Fixed local drive required'}
  $drive.DriveFormat
 `),{encoding:'utf8',env:{...process.env,BFS_DRIVE:dir.slice(0,3)},timeout:15000});
 if(result.status!==0||!result.stdout.trim())throw Error('Cannot verify fixed local drive. Check TEMP and Windows PowerShell.');
 assertLocalPath(dir);
 return result.stdout.trim();
}
const scripts={
 acl:`
  $acl=Get-Acl -LiteralPath $env:BFS_FIXTURE
  $deny=Get-Acl -LiteralPath $env:BFS_FIXTURE
  $sid=[System.Security.Principal.WindowsIdentity]::GetCurrent().User
  $rule=[System.Security.AccessControl.FileSystemAccessRule]::new($sid,'ReadData','Deny')
  $deny.AddAccessRule($rule)
  try {
   Set-Acl -LiteralPath $env:BFS_FIXTURE -AclObject $deny
   [Console]::WriteLine('ready')
   [Console]::ReadLine() | Out-Null
  } finally { Set-Acl -LiteralPath $env:BFS_FIXTURE -AclObject $acl }
 `,
 lock:`
  $handle=[System.IO.File]::Open($env:BFS_FIXTURE,'Open','Read','None')
  try {
   [Console]::WriteLine('ready')
   [Console]::ReadLine() | Out-Null
  } finally { $handle.Dispose() }
 `
};
async function whileBlocked(file,kind,task){
 assertLocalPath(file);
 const child=spawn(shell(),args(scripts[kind]),{windowsHide:true,env:{...process.env,BFS_FIXTURE:file},stdio:['pipe','pipe','inherit'],timeout:30000});
 const closed=once(child,'close');
 child.stdin.on('error',()=>{}); // An early helper failure is checked through its exit status.
 try{
  const line=await Promise.race([once(child.stdout,'data').then(([data])=>data.toString().trim()),closed.then(()=>null)]);
  assert.equal(line,'ready');
  await assert.rejects(fs.readFile(file),error=>['EPERM','EACCES','EBUSY'].includes(error.code));
  await task();
  assert.equal(child.exitCode,null);
 }finally{
  child.stdin.end('\n');
  const [code]=await closed;
  assert.equal(code,0);
 }
}
async function nativeProbes(parent,check){
 const {fixture}=require('./acceptance-probes');
 await check('V02-symlink',async()=>{
  const {file,dir}=await fixture(parent);
  const link=path.join(dir,'link.txt');
  try{await fs.symlink(file,link,'file');}catch(e){if(e.code==='EPERM')return {skip:'symlink privilege unavailable'};throw e;}
  try{assert.throws(()=>assertLocalPath(link),/連結/);}finally{await fs.unlink(link);}
 });
 await check('V02-denied-read',async()=>{
  const {service,file}=await fixture(parent);
  await whileBlocked(file,'acl',async()=>{
   const scan=await service.compare('');
   assert.equal(scan.complete,false);
   assert.ok(scan.counts.blocked);
   assert.ok(!scan.counts['left-only']);
   await assert.rejects(service.preview(scan),/不完整/);
  });
  assert.equal(await fs.readFile(file,'utf8'),'old');
 });
 await check('V03-exclusive-lock',async()=>{
  const {service,file,preview}=await fixture(parent);
  const token=await preview();
  await whileBlocked(file,'lock',async()=>{
   const run=await service.apply(token);
   assert.equal(run.applied,0);
   assert.equal(run.status,'partial');
  });
  assert.equal(await fs.readFile(file,'utf8'),'old');
 });
}
module.exports={localDrive,nativeProbes};
