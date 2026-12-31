'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
test('all pages, quick actions, feature destinations, settings categories and source assets stay consistent',()=>{
 const result=require('../build/check-app-contracts').inspect();assert.deepEqual(result.errors,[]);assert.equal(result.pages,15+Object.keys(require('../src/toolbox-model').pages).length);assert.equal(result.tools,Object.keys(require('../src/toolbox-model').tools).length);assert.ok(result.files.length>180);assert.ok(result.features>=24);assert.ok(result.settings>200);
 const chapterCount=require('../src/user-guide-model').chapters.length;
 const line='新手指南共用 '+chapterCount+' 章';
 assert.ok(require('../build/check-app-contracts').report(result).includes(line));
 assert.ok(require('node:fs').readFileSync(require.resolve('../docs/app-function-audit.md'),'utf8').includes(line));
});
