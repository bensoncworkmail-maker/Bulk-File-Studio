'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const window={};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/everything-209.js'),'utf8'),{window});
const {match,ext}=window.trackingLayout209;
test('tracking quick groups distinguish paused, failing and untagged searches',()=>{
 const values=[{tags:[],enabled:true},{tags:['HR'],enabled:false},{tags:['IT'],enabled:true,snapshot:{error:'offline'}}];
 assert.deepEqual([0,1,2,3,4].map(i=>values.filter(r=>match(r,i)).length),[3,2,1,1,1]);
});
test('tracking type filter normalizes case and distinguishes folders from files',()=>{
 assert.equal(ext({name:'資料.2026.ZIP'}),'.zip');
 assert.equal(ext({name:'資料.2026.ZIP',type:'folder'}),'資料夾');
 assert.equal(ext({name:'README'}),'無副檔名');
});
test('tracking extension filter keeps original indexes after sorting and text filters',()=>{
 const view=require('../src/everything-tracking-view');
 const rows=['other.sql','AWS.zip','AWS.v2.SQL','AWS.sql'].map(name=>({name,path:'C:/Reports/'+name}));
 const sorted=view.filterRows(view.sortedRows(rows,'name','asc'),'reports aws');
 assert.deepEqual(sorted.filter(e=>ext(e.item)==='.sql').map(e=>e.index).sort(),[2,3]);
});
