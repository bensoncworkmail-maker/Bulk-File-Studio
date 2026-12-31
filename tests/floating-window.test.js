'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { normalize } = require('../src/desktop-state');
const { initialBounds, FloatingWindow } = require('../src/floating-window');

function createToolbar(settings = {}, saved) {
  let displays = [{ workArea: { x: 0, y: 0, width: 1600, height: 900 } }];
  const screen = { getAllDisplays: () => displays };
  const desktop = {
    settings: normalize(settings),
    data: { windows: { floating: saved } },
    remembers: () => desktop.settings.rememberWindow,
    update(patch) { this.settings = normalize({ ...this.settings, ...patch }); return this.settings; },
    record(key, window) { if (this.remembers()) this.data.windows[key] = { bounds: window.getContentBounds() }; },
    attach() {}
  };
  const window = Object.assign(new EventEmitter(), {
    bounds: initialBounds(desktop, screen),
    getContentBounds() { return this.bounds; },
    setContentBounds(bounds) { this.bounds = bounds; },
    isDestroyed: () => false,
    isFocused: () => false,
    isVisible: () => true,
    setResizable(value) { this.resizable = value; },
    setOpacity(value) { this.opacity = value; }
  });
  const toolbar = new FloatingWindow(window, desktop, screen);
  return { toolbar, desktop, window, screen, setDisplays: value => { displays = value; } };
}

test('legacy launcher position migrates to a fixed-height toolbar and width stays saved', () => {
  const h = createToolbar({ floatingCollapsedWidth: 92, floatingLauncher: 'bubble', floatingCollapsed: false }, {
    bounds: { x: 180, y: 90, width: 700, height: 500 },
    launcherBounds: { x: 360, y: 170, width: 60, height: 60 }
  });
  assert.deepEqual(h.window.bounds, { x: 360, y: 170, width: 560, height: 40 });
  assert.equal(h.window.resizable, false);
  assert.equal(h.desktop.settings.floatingCollapsed, undefined);
  const resize = h.toolbar.startDrag('resize-left');
  h.toolbar.moveDrag(resize.token, 100, 400);
  assert.deepEqual(h.window.bounds, { x: 460, y: 170, width: 460, height: 40 });
  assert.equal(h.toolbar.endDrag(resize.token).settings.floatingCollapsedWidth, 460);
  assert.deepEqual(createToolbar(h.desktop.settings, h.desktop.data.windows.floating).window.bounds, h.window.bounds);
});

test('the toolbar fits a replacement display and recovers its width on a larger monitor', () => {
  const h = createToolbar({ floatingCollapsedWidth: 760, rememberWindow: false });
  h.setDisplays([{ workArea: { x: -600, y: 0, width: 600, height: 320 } }]);
  h.toolbar.ensureVisible();
  assert.equal(h.window.bounds.x, -600);
  assert.equal(h.window.bounds.width, 600);
  assert.equal(h.window.bounds.height, 40);
  assert.equal(h.desktop.settings.floatingCollapsedWidth, 760);
  h.setDisplays([{ workArea: { x: -1800, y: 0, width: 1800, height: 900 } }]);
  h.toolbar.ensureVisible();
  assert.equal(h.window.bounds.width, 760);
});

test('the toolbar can resize below 220 px and remembers 92 px without resetting', () => {
  const h = createToolbar({ floatingCollapsedWidth: 220 }, {
    bounds: { x: 260, y: 90, width: 220, height: 40 }
  });
  const right = h.toolbar.startDrag('resize-right');
  h.toolbar.moveDrag(right.token, -128, 0);
  assert.equal(h.toolbar.endDrag(right.token).settings.floatingCollapsedWidth, 92);
  const reopened = createToolbar(h.desktop.settings, h.desktop.data.windows.floating);
  assert.equal(reopened.window.bounds.width, 92);
  const left = reopened.toolbar.startDrag('resize-left');
  reopened.toolbar.moveDrag(left.token, 40, 0);
  assert.deepEqual(reopened.window.bounds, { x: 272, y: 90, width: 80, height: 40 });
  assert.equal(reopened.toolbar.endDrag(left.token).settings.floatingCollapsedWidth, 80);
});

test('resize commits the last requested width through recovery and delayed native bounds', () => {
  const h = createToolbar({ floatingCollapsedWidth: 260 });
  const original = h.window.bounds;
  let pending;
  h.window.setContentBounds = bounds => { pending = bounds; };
  const resize = h.toolbar.startDrag('resize-right');
  h.toolbar.moveDrag(resize.token, 124, 0);
  h.toolbar.ensureVisible();
  assert.equal(h.window.bounds, original);
  assert.equal(pending.width, 384);
  assert.equal(h.toolbar.endDrag(resize.token).settings.floatingCollapsedWidth, 384);
});

test('UD91–98 top snap clips hit region only when idle and restores it on hover, focus and preference changes',()=>{
 const {toolbar,screen,desktop,window}=createToolbar({floatingCollapsedWidth:280});
 const shapes=[];
 window.setShape=r=>shapes.push(r);
 screen.getDisplayMatching=()=>({workArea:{x:0,y:-960,width:1600,height:960}});
 screen.getAllDisplays=()=>[screen.getDisplayMatching()];
 let point={x:600,y:-200};
 screen.getCursorScreenPoint=()=>point;
 desktop.update({floatingTopAutoHide:true});
 toolbar.apply();
 toolbar.place({x:20,y:-955,width:280,height:40});
 toolbar.endDrag(toolbar.startDrag().token);
 const saved={...window.bounds};
 assert.equal(saved.y,-960);
 toolbar.edgeTick(10);toolbar.edgeTick(1100);
 assert.deepEqual(shapes.at(-1),[{x:0,y:0,width:280,height:6}]);
 point={x:30,y:-959};toolbar.edgeTick(1150);
 assert.deepEqual(shapes.at(-1),[]);
 point={x:30,y:-100};toolbar.edgeTick(1300);toolbar.edgeTick(2300);
 window.emit('focus');assert.deepEqual(shapes.at(-1),[]);
 toolbar.edgeTick(2500);toolbar.edgeTick(3500);
 desktop.update({toolDesign:'legacy'});toolbar.apply();
 assert.deepEqual(shapes.at(-1),[]);
 assert.deepEqual(window.bounds,saved);
 assert.ok(!toolbar.edgeTimer);
 window.emit('closed');
});

test('RF97–RF108 intrinsic size never replaces the saved manual width',()=>{
 const {toolbar,desktop,window}=createToolbar({floatingWidthMode:'auto',floatingCollapsedWidth:430});
 assert.equal(toolbar.fitContent(197),true);
 assert.equal(window.getContentBounds().width,197);
 assert.equal(desktop.settings.floatingCollapsedWidth,430);
 for(const width of [79,801,NaN,98.4,'175',null])assert.throws(()=>toolbar.fitContent(width),/無效/);
 const {token}=toolbar.startDrag('resize-right');
 assert.equal(toolbar.fitContent(260),false);
 toolbar.moveDrag(token,40,0);
 const manual=toolbar.endDrag(token).settings;
 assert.equal(manual.floatingWidthMode,'fixed');
 assert.equal(manual.floatingCollapsedWidth,237);
 assert.equal(toolbar.fitContent(310),false);
});
test('RF133–RF144 preserve fixed profiles, keep both previous interfaces and validate display settings',()=>{
 const fresh=normalize();
 assert.deepEqual([fresh.floatingWidthMode,fresh.floatingMoreMode,fresh.floatingSpacing],['auto','smart','normal']);
 assert.equal(normalize({floatingCollapsedWidth:205}).floatingWidthMode,'fixed');
 for(const toolDesign of ['legacy','v2211']){
  const {toolbar}=createToolbar({toolDesign,floatingWidthMode:'auto',floatingCollapsedWidth:205});
  assert.equal(toolbar.fitContent(150),false);
  assert.equal(toolbar.liveBounds().width,205);
 }
 const next=normalize({floatingWidthMode:'x',floatingMoreMode:'off',floatingSpacing:'narrow'});
 assert.deepEqual([next.floatingWidthMode,next.floatingMoreMode,next.floatingSpacing],['auto','smart','normal']);
 assert.equal(normalize({floatingMoreMode:'hidden',floatingSpacing:'compact'}).floatingMoreMode,'hidden');
});
test('RF49–RF60 link gesture is independent of file and location gestures',()=>{
 const {settings}=require('../src/desktop-sticker-model');
 assert.equal(settings({openClick:'single'}).linkGesture,'double');
 const next=settings({locationClick:'double',linkGesture:'ctrl',openClick:'single'},true);
 assert.deepEqual([next.linkGesture,next.openClick,next.locationClick],['ctrl','single','double']);
 assert.throws(()=>settings({linkGesture:'single'},true),/無效/);
});
