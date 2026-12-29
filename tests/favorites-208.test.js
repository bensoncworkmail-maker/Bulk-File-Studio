'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {togglePageSelection,recentUsage,shortenLabel}=require('../src/favorites-model');

test('FAV63 toggling a partially selected page keeps other pages intact',()=>{
 const selected=new Set(['earlier','b']),page=[{id:'a'},{id:'b'}];
 togglePageSelection(selected,page);
 assert.deepEqual(selected,new Set(['a','b','earlier']));
 togglePageSelection(selected,page);
 assert.deepEqual([...selected],['earlier']);
 togglePageSelection(selected,[]);
 assert.deepEqual([...selected],['earlier']);
});
test('FAV recent items keep only distinct stable ids, newest first',()=>{
 const history=Array.from({length:50},(_,i)=>'id'+i);
 assert.deepEqual(recentUsage(history,'id7').slice(0,3),['id7','id0','id1']);
 assert.equal(recentUsage(history,'id7').length,50);
 assert.equal(recentUsage(history,'new').at(-1),'id48');
 assert.equal(history[0],'id0');
});
test('FAV51/52 middle elision retains extension, network root and valid Unicode',()=>{
 const name='設計📁目錄資料與規格文件.pdf';
 assert.equal(shortenLabel(name,100),name);
 assert.match(shortenLabel(name,10),/^設計📁.*….*\.pdf$/u);
 assert.match(shortenLabel('\\\\Server\\department\\archive\\docs',16),/^\\\\Server….*docs$/);
 assert.ok(shortenLabel(name,5).isWellFormed());
});

test('FB11–13 overflow accounts for the expander without changing tag order',()=>{
 const {hiddenTagCount}=require('../src/favorites-model');
 const tags=Object.freeze([30,40,50,60]);
 assert.equal(hiddenTagCount(tags,192),0);
 assert.equal(hiddenTagCount(tags,191),1);
 assert.equal(hiddenTagCount(tags,120),2);
 assert.equal(hiddenTagCount([210],180),1);
 assert.equal(hiddenTagCount([],0),0);
});
test('FB44 collapse adjacent duplicate context only',()=>{
 const {uniqueContext}=require('../src/favorites-model');
 assert.equal(uniqueContext('Bulk App ／ Bulk App'),'Bulk App');
 assert.equal(uniqueContext('A › B › A'),'A › B › A');
 assert.equal(uniqueContext('香港／台灣 ／ 客戶'),'香港／台灣 › 客戶');
});

test('FC04–08 keep tabs on the first row until moving refresh to More no longer suffices',()=>{
 const {headingMode}=require('../src/favorites-model');
 const widths=[1419,1080,1039,920,779,700,699.9,661,660.9,661,700,1419];
 assert.deepEqual(widths.map(width=>headingMode(width,700,39)),
  ['full','full','full','full','full','full','compact','compact','wrap','compact','full','full']);
 assert.equal(headingMode(710,752,40),'wrap');
 assert.equal(headingMode(710,749,40),'compact');
});
