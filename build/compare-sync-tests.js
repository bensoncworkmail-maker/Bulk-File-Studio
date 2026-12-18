'use strict';
const path=require('node:path'),{spawnSync}=require('node:child_process');
const {summary}=require('./acceptance-report');
const task=spawnSync(process.execPath,['--test','--test-reporter=spec','--test-name-pattern=phase4',
 path.join(__dirname,'../tests/file-compare.test.js'),path.join(__dirname,'../tests/file-compare-ipc.test.js')],{encoding:'utf8',timeout:120000});
const {counts}=summary(task.stdout||'');
const ok=task.status===0&&counts.tests===7&&counts.pass===7;
if(!ok){
 console.error(task.stdout,task.stderr,task.error||'');
 process.exitCode=1;
}
console.log(JSON.stringify({counts,...(!ok?{failure:'phase4-tests'}:{})}));
