'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const rules=require('../src/zip-preferences');
const pref=()=>({options:{...rules.defaults}});
test('ZU01–20 batch overrides, group and default are isolated from workspace jobs',()=>{
 const p=pref(),a={mode:2,path:'A'},b={mode:1,path:'B'};
 assert.deepEqual(rules.policy(p),{mode:0,path:''});
 p.output=a;assert.deepEqual(rules.policy(p),a);
 assert.deepEqual(rules.policy(p,b),b);assert.deepEqual(p.output,a);
 const copy=rules.policy(JSON.parse(JSON.stringify(p)));copy.path='C';assert.equal(a.path,'A');
 p.options.remember=false;assert.equal(rules.policy(p).mode,0);assert.deepEqual(rules.policy(p,b),b);
 assert.equal(rules.policy(p,{mode:0,path:'X'}).path,'');
});
test('ZU21–40 fixed, last, per-job and repeat filters persist with safe fallback',()=>{
 const p=pref();p.filters={a:'added',b:'blocked'};p.lastFilter='checked';
 assert.equal(rules.filter(p,'a'),'changes');
 p.options.strategy='last';assert.equal(rules.filter(p,'a'),'checked');
 p.options.strategy='job';assert.equal(rules.filter(p,'a'),'added');
 assert.equal(rules.filter(p,'b','same'),'same');p.options.retain=false;
 assert.equal(rules.filter(p,'b','same'),'blocked');
 p.options.filter='bad';assert.equal(rules.filter(p,'c'),'changes');
});
test('ZU41–60 loading thresholds avoid flashing',()=>{
 assert.deepEqual([0,299,300,799,800,1999,2000,4999,5000].map(rules.stage),[0,0,1,1,2,2,3,3,4]);
});
test('ZU81–100 and ZU221–240 display cache bounded, job specific and free of review state',()=>{
 const cache=rules.snapshots(),a={id:'a',target:'A'},b={id:'b'},plan={zipPath:'test.zip',token:'x',rows:Array.from({length:120},()=>({id:1,status:'changed',relative:'test',review:{merged:'secret'},password:'password',size:3}))};
 cache.put(a,plan,2);cache.put(b,plan,2);
 assert.equal(cache.read(a).rows.length,100);
 assert.equal(cache.read(a).total,120);
 assert.deepEqual(cache.read(a).rows[0],{relative:'test',status:'changed',size:3});
 assert.equal(cache.read({...a,target:'B'}),undefined);
 cache.put({id:'c'},plan,2);assert.equal(cache.read(b),undefined);
 assert.doesNotMatch(JSON.stringify(cache.read(a)),/token|review|secret|password/);
 cache.clear();assert.equal(cache.read(a),undefined);
});
test('ZU161–180 aggregates include successful archives only',()=>{
 const rows=['成功','失敗','預覽','模擬完成','已停止'].map((state,i)=>({state,path:String(i),count:2,size:5,raw:10}));
 assert.deepEqual(rules.summary(rows),{count:2,size:5,raw:10,files:['0']});
});
test('project mismatch only escalates identifiable sources',()=>{
 const risk=require('../src/zip-preferences').risk;
 assert.match(risk([{relative:'lib/main.dart'}],'C:\\DB_Source\\New'),/Flutter/);
 assert.match(risk([{relative:'a.sql'}],'C:\\HrAPI'),/DB/);
 assert.equal(risk([{relative:'a.cs'}],'C:\\HrAPI'),'');
 assert.equal(risk([{relative:'a.md'}],'C:\\DB'),'');
});
