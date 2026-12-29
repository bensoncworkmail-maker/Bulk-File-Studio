
'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const model=require('../src/desktop-sticker-model');
const desktop=require('../src/desktop-state');
const commands=require('../src/floating-commands');

test('UX81–UX88 strict sticker choices, safe legacy defaults, independent flags',()=>{
 const base=model.settings({opacity:73,showGrip:true});
 assert.equal(base.radius,8);
 assert.equal(base.statusMode,'auto');
 assert.equal(base.headerPosition,'auto');
 assert.equal(base.showCount,true);
 for(const radius of [0,4,6,8]){
  const next={...base,radius,statusMode:'always',showCount:false,headerPosition:'bottom'};
  assert.deepEqual(model.settings(next,true),next);
 }
 for(const invalid of [{radius:3},{radius:'4'},{showCount:0},{statusMode:'off'},{headerPosition:'left'}]){
  assert.throws(()=>model.settings(invalid,true),/設定無效/);
  assert.deepEqual(model.settings({...base,...invalid}),base);
 }
});

test('UX101–UX115 compact and scroll modes preserve hidden actions, custom labels and ordering',()=>{
 const custom=commands.initial().reverse();
 custom[1].enabled=false;
 custom[2].label='週行程';
 for(const mode of ['fit','scroll']){
  const next=desktop.normalize({floatingQuickActions:custom,floatingToolbarOverflow:mode});
  assert.equal(next.floatingToolbarOverflow,mode);
  assert.deepEqual(next.floatingQuickActions,custom);
  assert.deepEqual(commands.directory(next).filter(a=>a.custom).map(a=>a.id),custom.filter(a=>a.enabled).map(a=>a.id));
 }
 assert.equal(desktop.normalize({floatingToolbarOverflow:'bad'}).floatingToolbarOverflow,'fit');
 assert.equal(desktop.normalize({floatingCollapsedWidth:50}).floatingCollapsedWidth,80);
 assert.equal(desktop.normalize({floatingCollapsedWidth:960}).floatingCollapsedWidth,800);
});
