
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

test('UX66–UX69 grip sends relative pointer and key changes independent of native frame insets',()=>{
 const fs=require('node:fs'),vm=require('node:vm');
 const handlers={},frames=[],calls=[];
 const button={
  setAttribute(){},focus(){},setPointerCapture(){},
  addEventListener(type,fn){handlers[type]=fn;}
 };
 vm.runInNewContext(fs.readFileSync(require.resolve('../src/size-grip'),'utf8'),{
  document:{createElement:()=>button,body:{append(){}}},
  window:{studioResize:{adjust:async(x,y)=>calls.push([x,y])}},
  outerWidth:336,outerHeight:316,
  requestAnimationFrame:fn=>frames.push(fn)
 });
 const pointer=(x,y,id=3)=>({button:0,isPrimary:true,preventDefault(){},pointerId:id,screenX:x,screenY:y});
 handlers.pointerdown(pointer(110,170));
 handlers.pointermove(pointer(116,168));
 handlers.pointermove(pointer(98,180,4));
 handlers.pointermove(pointer(118,163));
 handlers.pointerup(pointer(119,163));
 handlers.lostpointercapture();
 handlers.pointermove(pointer(150,190));
 assert.equal(frames.length,1);
 frames.shift()();
 assert.deepEqual(calls,[[9,-7]]);
 const key=(key,flags={})=>handlers.keydown({key,...flags,preventDefault(){},stopPropagation(){}});
 key('ArrowRight');key('ArrowLeft',{ctrlKey:true});key('ArrowDown',{shiftKey:true});
 frames.shift()();
 assert.deepEqual(calls,[[9,-7],[8,40]]);
});

test('UX68–UX69 Windows fractional rounding cannot compound on the other axis',()=>{
 const display={id:13,scaleFactor:1.25,workArea:{width:1250,height:800}};
 const screen={getDisplayMatching:()=>display};
 let box={x:0,y:36,width:320,height:300};
 const target={
  getBounds:()=>({...box}),
  getMinimumSize:()=>[320,280],getMaximumSize:()=>[0,0],
  setBounds:b=>{box={...b,width:b.width+2,height:b.height+1};}
 };
 const adjust=(dx,dy)=>desktop.adjustToolSize(target,screen,dx,dy,false);
 adjust(8,0);
 const expected={...box};
 for(let i=0;i<20;i++){
  adjust(0,40);
  assert.equal(box.width,expected.width);
  assert.equal(box.height,expected.height+40);
  adjust(0,-40);
  assert.deepEqual(box,expected);
 }
 box.width=450;
 adjust(8,0);
 assert.equal(box.width,460);
 display.scaleFactor=1;
 target.setBounds=b=>{box=b;};
 adjust(0,8);
 assert.equal(box.width,460);
 adjust(-9999,9999);
 assert.deepEqual([box.width,box.height],[320,800]);
});
