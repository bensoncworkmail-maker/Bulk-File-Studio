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
