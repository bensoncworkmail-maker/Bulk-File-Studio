'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const {applicationRoots,pageURL,matchesPage,senderIssue,ownsPage}=require('../src/ipc-sender');
const short=String.raw`C:\Users\TESTUS~1\AppData\Local\Temp\BFS~1\resources`;
const long=String.raw`C:\Users\Test User\AppData\Local\Temp\BFS 香港 #1 % + (x)\resources`;
const root=dir=>path.win32.join(dir,'app.asar','src');
const url=dir=>pathToFileURL(path.win32.join(root(dir),'index.html'),{windows:true}).href;
test('Windows ASAR resolves only the known physical resources directory and keeps the exact page',()=>{
 const dirs=applicationRoots(root(short),true,physical=>{assert.equal(physical,short);return '\\\\?\\'+long;});
 assert.deepEqual(dirs,[root(short),root(long)]);
 for(const value of [url(short),url(long),url(long).replace('C:','c:').replace('(','%28').replace(')','%29'),url(short).replace('~','%7E')]){
  assert.equal(matchesPage(value,'index.html',dirs,true),true,value);
 }
 const failed=applicationRoots(root(short),true,()=>{throw Error('unavailable');});
 assert.equal(matchesPage(url(long),'index.html',failed,true),false);
 assert.deepEqual(applicationRoots(root(short),true,()=>String.raw`\\server\share`),[root(short)]);
});
test('sender rejects remote, device, traversal, suffix and ambiguous file URLs',()=>{
 const valid=url(long),dirs=[root(long)];
 for(const value of [valid+'?',valid+'#',valid+'?mode=x',valid+'#a',valid+'%00',valid.replace('src/','src%2f'),valid.replace('src/','src%5C'),
  valid.replace('src/','src/../src/'),valid.replace('src/','other/%2e%2e/src/'),valid.replace('index','index%'),valid.replace('file:///','file://localhost/'),
  valid.replace('file:///','file://server/'),valid.replace('file:///','file:////?/'),valid.replace('file:///','https://host/'),
  valid.replace('index.html','floating.html'),url(long+'-other'),valid.replace('src/','Src/'),valid.replace('src/','src\\'),valid.replace('src/','src/\n'),null]){
  assert.equal(matchesPage(value,'index.html',dirs,true),false,String(value));
 }
});
test('only the current main frame of its own live window may use each page',()=>{
 const frame={url:pageURL('index.html')},sender={mainFrame:frame};
 const owner={webContents:sender,isDestroyed:()=>false},event={sender,senderFrame:frame};
 assert.ok(ownsPage(event,owner,'index.html'));
 assert.equal(senderIssue({...event,sender:{}},owner,'index.html'),'window');
 assert.equal(senderIssue({...event,senderFrame:{...frame}},owner,'index.html'),'frame');
 assert.equal(senderIssue({...event,senderFrame:null},owner,'index.html'),'frame');
 assert.equal(senderIssue(event,owner,'floating.html'),'page');
 frame.detached=true;assert.ok(!ownsPage(event,owner,'index.html'));
 assert.ok(!ownsPage(event,{...owner,isDestroyed:()=>true},'index.html'));
 assert.ok(!ownsPage({sender,get senderFrame(){throw Error('gone');}},owner,'index.html'));
});

test('offline assets are confined to trusted app roots and an alternate page cannot claim the same panel',()=>{
 const {installOfflinePolicy}=require('../src/offline-policy');
 let request;
 installOfflinePolicy({webRequest:{onBeforeRequest:fn=>request=fn},setPermissionRequestHandler(){},setPermissionCheckHandler(){},on(){}},path.resolve('app-a'),path.resolve('app-b'));
 for(const [folder,blocked] of [['app-a',false],['app-b',false],['app-b-other',true]]){
  request({url:pathToFileURL(path.resolve(folder,'index.html')).href},result=>assert.equal(result.cancel,blocked));
 }
 const frame={url:pageURL('tool-overlay.html')},sender={mainFrame:frame},owner={webContents:sender,isDestroyed:()=>false};
 assert.equal(ownsPage({sender,senderFrame:frame},owner,'floating-tool-panel.html'),false);
});
