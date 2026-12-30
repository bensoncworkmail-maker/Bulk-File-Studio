'use strict';
const { randomUUID } = require('node:crypto');
const { fitBounds, FLOATING_WIDTH } = require('./desktop-state');

const HEIGHT = 40;
function windowDefaults(settings) {
  return { width: settings.floatingCollapsedWidth, height: HEIGHT, minWidth: FLOATING_WIDTH.min, minHeight: HEIGHT };
}
function initialBounds(desktop, screen) {
  const defaults = windowDefaults(desktop.settings);
  const saved = desktop.remembers('floating') ? desktop.data.windows.floating : null;
  const position = saved?.launcherBounds || saved?.bounds;
  return fitBounds(position && { ...position, width: defaults.width, height: HEIGHT }, screen.getAllDisplays(), defaults);
}

class FloatingWindow {
  constructor(window, desktop, screen) {
    Object.assign(this, { window, desktop, screen });
    this.drag = null;
    window.setResizable(false);
    window.on('closed',()=>clearInterval(this.edgeTimer));
    window.on('focus',()=>this.retract(false));
    window.on('show',()=>this.retract(false));
    desktop.attach('floating', window);
    window.on('hide', () => {
      if (this.drag) this.place(this.drag.bounds);
      this.drag = null;
    });
    this.apply();
  }
  liveBounds() { return this.window.getContentBounds(); }
  place(bounds) {
    const { x, y, width, height } = fitBounds(bounds, this.screen.getAllDisplays(), windowDefaults(this.desktop.settings));
    this.window.setContentBounds({ x, y, width, height });
    return width;
  }
  record() { this.desktop.record('floating', this.window); }
  automatic() {
    return this.desktop.settings.toolDesign==='improved'&&this.desktop.settings.floatingWidthMode==='auto';
  }
  // Renderer may report intrinsic width only. Never let it pick bounds or
  // overwrite a user's manual size. The existing display clamp still applies.
  fitContent(width) {
    if(!Number.isInteger(width)||width<FLOATING_WIDTH.min||width>FLOATING_WIDTH.max)throw Error('工具列內容寬度無效');
    if(!this.automatic()||this.window.isDestroyed())return false;
    this.measuredWidth=width;
    if(this.drag||this.retracted||this.liveBounds().width===width)return false;
    this.place({...this.liveBounds(),width});
    return true;
  }
  ensureVisible() {
    if (this.drag) return;
    const bounds = this.liveBounds();
    this.retract(false);
    this.place({ ...bounds, width: this.automatic()&&this.measuredWidth||this.desktop.settings.floatingCollapsedWidth, height: HEIGHT });
    this.record();
  }
  // Keep the native bounds intact. The 6 DIP strip is the only hit target
  // while retracted, so the window underneath can still receive clicks.
  retract(value) {
    if(!value)this.idleSince=0;
    if(!!this.retracted===value||this.window.isDestroyed())return;
    this.window.setShape(value?[{x:0,y:0,width:this.liveBounds().width,height:6}]:[]);
    this.retracted=value;
    if(!value&&this.measuredWidth)this.fitContent(this.measuredWidth);
  }
  edgeTick(now=Date.now()){
    const w=this.window;
    if(w.isDestroyed()||!w.isVisible()||this.drag||w.nativeMenuOpen||w.isFocused())return this.retract(false);
    const b=this.liveBounds(),top=this.screen.getDisplayMatching(b).workArea.y;
    if(b.y!==top)return this.retract(false);
    const {x,y}=this.screen.getCursorScreenPoint();
    if(x>=b.x&&x<b.x+b.width&&y>=top&&y<top+(this.retracted?6:b.height))return this.retract(false);
    if(!this.idleSince)this.idleSince=now;
    if(now-this.idleSince>=900)this.retract(true);
  }
  apply() {
    const enabled=this.desktop.settings.floatingTopAutoHide&&this.desktop.settings.toolDesign==='improved'&&
      typeof this.window.setShape==='function'&&['linux','win32'].includes(process.platform);
    if(enabled&&!this.edgeTimer){
      this.edgeTimer=setInterval(()=>this.edgeTick(),180);
      this.edgeTimer.unref?.();
    }else if(!enabled&&this.edgeTimer){
      clearInterval(this.edgeTimer);this.edgeTimer=null;this.retract(false);
    }
    const width = this.desktop.settings.floatingCollapsedWidth;
    const automatic=this.automatic();
    if(!automatic)this.measuredWidth=undefined;
    if (width !== this.appliedWidth||automatic!==this.appliedAuto) {
      this.appliedAuto=automatic;
      this.drag = null;
      this.ensureVisible();
      this.appliedWidth = width;
    }
  }
  startDrag(mode = 'move') {
    if (!['move', 'resize-left', 'resize-right'].includes(mode)) throw Error('不支援的拖曳操作');
    if (this.window.isDestroyed() || !this.window.isVisible()) throw Error('浮動工具未顯示');
    this.retract(false);
    this.drag = { token: randomUUID(), bounds: this.liveBounds(), mode };
    return { token: this.drag.token };
  }
  moveDrag(token, dx, dy) {
    if (!this.drag || token !== this.drag.token) throw Error('拖曳已結束');
    if (![dx, dy].every(value => Number.isFinite(value) && Math.abs(value) <= 100000)) throw Error('拖曳位置無效');
    const { bounds, mode } = this.drag;
    if (mode === 'move') {
      this.place({ ...bounds, x: Math.round(bounds.x + dx), y: Math.round(bounds.y + dy) });
      return;
    }
    const left = mode === 'resize-left';
    const width = Math.max(FLOATING_WIDTH.min, Math.min(FLOATING_WIDTH.max, Math.round(bounds.width + (left ? -dx : dx))));
    this.drag.width = this.place({ ...bounds, width, x: bounds.x + (left ? bounds.width - width : 0) });
  }
  endDrag(token) {
    if (!this.drag || token !== this.drag.token) return;
    const { mode, width } = this.drag;
    this.drag = null;
    if(mode==='move'&&this.edgeTimer){
      const bounds=this.liveBounds(),top=this.screen.getDisplayMatching(bounds).workArea.y;
      if(Math.abs(bounds.y-top)<=12)this.place({...bounds,y:top});
    }
    if (mode !== 'move' && width !== undefined) {
      const settings = this.desktop.update({ floatingCollapsedWidth: width,...(this.automatic()?{floatingWidthMode:'fixed'}:{}) });
      this.appliedAuto=this.automatic();
      this.measuredWidth=undefined;
      this.appliedWidth = settings.floatingCollapsedWidth;
      this.record();
      return { settings };
    }
    if(this.measuredWidth)this.fitContent(this.measuredWidth);
    this.record();
  }
}
module.exports = { FloatingWindow, initialBounds };
