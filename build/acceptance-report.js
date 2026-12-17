'use strict';
const fs=require('node:fs'),path=require('node:path');
const {assertLocalPath}=require('../src/offline-policy');
const suite=path.resolve(__dirname,'../tests');
const known=name=>typeof name==='string'&&/^[a-z0-9-]+\.test\.js$/.test(name)&&fs.existsSync(path.join(suite,name))&&fs.lstatSync(path.join(suite,name)).isFile();
const categories=[
 ['ipc-source',/不受信任的操作來源|BFS_UI_FAILURE \S+ (?:frame|window|page|unavailable)/],
 ['renderer-gone',/Packaged UI exit 82/],['page-load',/Packaged UI exit 83/],
 ['timeout',/Packaged UI exit 81/],['ui-check',/Packaged UI exit 84/],
 ['guide',/standalone guide is stale|user-guide\.test\.js/],
 ['identity',/檔案已被修改或替換/],['permission',/\b(EACCES|EPERM)\b/],
 ['missing',/\bENOENT\b/],['timeout',/ETIMEDOUT|timed out/i],['busy',/\bEBUSY\b/],
 ['space',/ENOSPC/],['assertion',/ERR_ASSERTION|AssertionError/],['type',/TypeError/]
];
const classify=text=>categories.find(([,pattern])=>pattern.test(text))?.[0]||'other';
// Only export counters, reviewed categories and repository test locations. Never
// copy error text, assertion values, environment variables or absolute paths.
function summary(log){
 const text=log.replace(/\x1b\[[0-9;]*m/g,'').replace(/\r\n/g,'\n');
 const counts={};
 for(const [,key,n] of text.matchAll(/^.*?\b(tests|pass|fail|skipped|cancelled|todo) +(\d+)\s*$/gm))counts[key]=Number(n);
 const failures=[];
 for(const match of text.matchAll(/^test at (?:.*[\\/])?tests[\\/]([\w-]+\.test\.js):(\d+):\d+\s*$([\s\S]*?)(?=^test at |(?![\s\S]))/gm)){
  if(known(match[1]))failures.push({file:match[1],line:Number(match[2]),category:classify(match[0])});
 }
 return {counts,failures};
}
function navigationTrace(log){
 const match=/^BFS_NAV ([a-z-]+) ([a-z-]+) ([a-z-]+) ([a-z-]+) ([a-z-]+) ([a-z-]+)\r?$/m.exec(log);
 if(!match)return;
 const [,before,after,final,block,busyBefore,busyFinal]=match;
 const views=['home','file-compare','text-compare','favorites','rename','zip','notes','settings','unknown','other','no-click'];
 const reasons=['none','compare','zip','rename','productivity','notes','dialog','text','unknown'];
 if([before,after,final].every(x=>views.includes(x))&&[block,busyBefore,busyFinal].every(x=>reasons.includes(x)))
  return {before,after,final,block,busyBefore,busyFinal};
}
function packageFailure(log){
 const match=/^BFS_UI_FAILURE (app-info|version|startup|navigation(?:-hidden|-busy|-dialog|-disabled)?|file|archive|folder|evidence) (window|frame|page|unavailable|none)\s*$/m.exec(log);
 const exit=/Packaged UI exit (-?\d{1,10})\b/.exec(log);
 const uiStep=match?.[1]||(/Error invoking remote method 'app-info'/.test(log)?'app-info':undefined);
 return {uiStep,senderIssue:match?.[2],exitCode:exit?Number(exit[1]):undefined};
}
function diagnostic(name,log){
 if(name==='test'){
  const report=summary(log);
  return {category:report.failures[0]?.category||classify(log),...report};
 }
 return {category:classify(log),...(/^V01-(portable|setup)$/.test(name)?packageFailure(log):{})};
}
function retryPlan(filename){
 const file=assertLocalPath(path.resolve(filename));
 const stat=fs.lstatSync(file);
 if(!stat.isFile()||stat.size>1024*1024)throw Error('Invalid acceptance report');
 const previous=JSON.parse(fs.readFileSync(file,'utf8'));
 if(!Array.isArray(previous.checks)||previous.platform!==process.platform)throw Error('Expected a report from this platform');
 const checks=previous.checks.filter(row=>['failed','pending','running'].includes(row.status));
 if(!checks.length)throw Error('No failed or pending checks to retry');
 const {counts,failures}=checks.find(row=>row.name==='test')?.diagnostic||{};
 const files=counts?.fail>0&&!counts.cancelled&&Array.isArray(failures)&&failures.length===counts.fail&&failures.every(item=>known(item.file))
  ?[...new Set(failures.map(item=>item.file))]:[];
 return {names:new Set(checks.map(row=>row.name)),files};
}
module.exports={packageFailure,navigationTrace,diagnostic,retryPlan,summary};
