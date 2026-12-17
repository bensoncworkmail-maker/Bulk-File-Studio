'use strict';
const fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');

// Only resolve the application's own directory. Never probe paths from IPC.
// app.asar is a file on disk, so expand its physical parent, not virtual entries.
function applicationRoots(root,windows=process.platform==='win32',resolve=fs.realpathSync.native){
 if(!windows||!/^[A-Za-z]:\\/.test(root))return [root];
 const p=path.win32,archive=p.dirname(root),packed=p.basename(archive)==='app.asar';
 try{
  const physical=resolve(packed?p.dirname(archive):root).replace(/^\\\\\?\\(?=[a-z]:\\)/i,'');
  if(!/^[A-Za-z]:\\/.test(physical))return [root];
  return [...new Set([root,packed?p.join(physical,'app.asar',p.basename(root)):physical])];
 }catch{return [root];}
}
const roots=applicationRoots(__dirname);
const pageURL=name=>pathToFileURL(path.join(roots.at(-1),name)).href;
function matchesPage(url,name,dirs=roots,windows=process.platform==='win32'){
 if(typeof url!=='string'||!/^file:\/\/\/(?!\/)/.test(url)||/[?#\\\x00-\x1f]/.test(url)||/%(?:2f|5c|00)/i.test(url))return false;
 if(!/^[a-z0-9-]+\.html$/.test(name))return false;
 try{
  const key=value=>{
   const decoded=decodeURIComponent(value);
   return windows?decoded.replace(/^file:\/\/\/([a-z]):/,(_,drive)=>'file:///'+drive.toUpperCase()+':'):decoded;
  };
  const actual=key(url),api=windows?path.win32:path.posix;
  return dirs.some(dir=>actual===key(pathToFileURL(api.join(dir,name),{windows}).href));
 }catch{return false;}
}
function senderIssue(event,owner,page){
 try{
  if(!owner||owner.isDestroyed()||!event?.sender||event.sender!==owner.webContents)return 'window';
  const frame=event.senderFrame;
  if(!frame||frame!==event.sender.mainFrame||frame.detached)return 'frame';
  return matchesPage(frame.url,page)?null:'page';
 }catch{return 'unavailable';}
}
const ownsPage=(event,owner,page)=>senderIssue(event,owner,page)===null;
module.exports={applicationRoots,roots:Object.freeze(roots),pageURL,matchesPage,senderIssue,ownsPage};
