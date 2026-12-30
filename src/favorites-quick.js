'use strict';
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { isDeepStrictEqual } = require('node:util');
const { pageURL, ownsPage } = require('./ipc-sender');
const { parentPath, pathKey, LIMIT } = require('./favorites-batch');
const M = require('./favorites-quick-model');
const stale = () => new Error('收藏或快捷動作已變更，請重新開啟面板。');

// Select before stat. A button for a small subset must not probe the rest of the library.
function select(items, action) {
  if (!action) return items;
  const chosen = new Set(M.keys(action).map(M.keyOf));
  return chosen.has(null)
    ? items
    : items.filter((item) => (item.tags.length ? item.tags.some((t) => chosen.has(M.keyOf(t))) : chosen.has('')));
}
function snapshot(store, records) {
  return records.map((record) => {
    const { id, path: filepath, tags, label, type } = record;
    const { status, reason } = store.state(record),
      parent = parentPath(filepath);
    return {
      id,
      path: filepath,
      parent,
      tags,
      label,
      type,
      status,
      reason,
      pathKey: pathKey(filepath),
      parentKey: pathKey(parent),
    };
  });
}
function presentation(settings) {
  return {
    theme: settings.theme,
    fontSize: settings.fontSize,
    pinEnabled: settings.desktopStickers.sources.favorites === true,
    limit: LIMIT,
  };
}
function bounds(screen, owner, point, single) {
  let { x, y } = screen.getCursorScreenPoint();
  if (
    owner &&
    !owner.isDestroyed() &&
    owner.isVisible() &&
    Number.isFinite(point?.x) &&
    Number.isFinite(point?.y)
  ) {
    const b = owner.getContentBounds(),
      zoom = owner.webContents.getZoomFactor() || 1;
    x = b.x + Math.min(b.width - 1, Math.max(0, Math.round(point.x * zoom)));
    y = b.y + Math.min(b.height - 1, Math.max(0, Math.round(point.y * zoom)));
  }
  const area = screen.getDisplayNearestPoint({ x, y }).workArea;
  const width = Math.min(single ? 518 : 756, area.width),
    height = Math.min(490, area.height);
  const fit = (at, start, size, span) => Math.max(start, Math.min(start + span - size, at));
  return {
    x: fit(x + 8, area.x, width, area.width),
    y: fit(y + height + 8 <= area.y + area.height ? y + 8 : y - height - 8, area.y, height, area.height),
    width,
    height,
  };
}
class FavoritesQuick {
  constructor(options) {
    Object.assign(this, options);
    this.session = null;
  }
  owns(event) {
    return ownsPage(event, this.session?.win, 'favorites-quick.html');
  }
  close() {
    const previous = this.session;
    this.session = null;
    if (previous && !previous.win.isDestroyed()) previous.win.destroy();
  }
  settingsChanged() {
    const s = this.session;
    if (!s) return;
    const settings = this.settings();
    if (
      !isDeepStrictEqual(
        s.action,
        settings.floatingQuickActions.find((a) => a.id === s.action.id)
      )
    )
      return this.close();
    s.win.setAlwaysOnTop(settings.floatingOnTop);
    s.win.webContents.send('favorites-quick-theme', presentation(settings));
  }
  open(action, { owner, anchor, keyboard } = {}) {
    const old = this.session;
    if (old?.busy) throw Error('收藏操作正在進行，請稍候。');
    if (old && isDeepStrictEqual(old.action, action) && !old.win.isDestroyed()) {
      if (keyboard) {
        this.close();
        return { closed: true };
      }
      if (anchor) old.win.setBounds(bounds(this.screen, owner, anchor, M.keys(action).length === 1));
      if (old.shown) {
        old.win.show();
        old.win.focus();
      }
      return { opened: true };
    }
    this.close();
    const settings = this.settings(),
      records = select(this.favorites.read().items, action),
      items = snapshot(this.favorites, records);
    const rect = bounds(this.screen, owner, anchor, M.keys(action).length === 1);
    const win = new this.BrowserWindow({
      ...rect,
      minWidth: Math.min(320, rect.width),
      minHeight: Math.min(275, rect.height),
      show: false,
      frame: false,
      useContentSize: true,
      autoHideMenuBar: true,
      skipTaskbar: true,
      fullscreenable: false,
      maximizable: false,
      minimizable: false,
      alwaysOnTop: settings.floatingOnTop,
      title: '我的收藏 · ' + action.label,
      backgroundColor: settings.theme === 'light' ? '#ffffff' : '#192239',
      webPreferences: {
        preload: path.join(__dirname, 'favorites-quick-preload.js'),
        sandbox: true,
        nodeIntegration: false,
        contextIsolation: true,
        devTools: false,
      },
    });
    const s = (this.session = {
      win,
      items,
      records,
      action,
      token: randomUUID(),
      groups: M.groups(M.catalog(items), action),
      busy: false,
      painted: false,
      populated: false,
      shown: false,
    });
    const dispose = () => {
      if (this.session === s) this.close();
    };
    try {
      this.secureWindow(win);
      win.on('closed', () => {
        if (this.session === s) this.session = null;
      });
      win.on('blur', () => {
        if (!s.busy) dispose();
      });
      win.webContents.on('render-process-gone', dispose);
      // Chromium can paint the empty document before the isolated preload resolves.
      win.once('ready-to-show', () => {
        s.painted = true;
        this.reveal(s);
      });
      const failed = (error) => {
        if (this.session !== s) return;
        dispose();
        this.fail(error);
      };
      const timeout = setTimeout(() => failed(Error('收藏面板載入逾時')), 15000);
      win.once('closed', () => clearTimeout(timeout));
      win.once('show', () => clearTimeout(timeout));
      Promise.resolve(win.loadURL(pageURL('favorites-quick.html'))).catch(failed);
      return { opened: true };
    } catch (error) {
      dispose();
      throw error;
    }
  }
  reveal(s) {
    if (this.session !== s || !s.painted || !s.populated || s.shown) return;
    s.shown = true;
    s.win.show();
    s.win.focus();
  }
  data() {
    const { items, action, token } = this.session;
    return { items, action, token, ...presentation(this.settings()) };
  }
  check(s) {
    if (
      this.session !== s ||
      !isDeepStrictEqual(this.configured(s.action.id), s.action) ||
      !isDeepStrictEqual(select(this.favorites.read().items, s.action), s.records)
    )
      throw stale();
  }
  async perform(request) {
    const s = this.session;
    if (!s || request?.token !== s.token || s.busy) throw stale();
    const { op, key, query, id } = request;
    if (op === 'ready') {
      s.populated = true;
      return this.reveal(s);
    }
    if (op === 'close') {
      this.close();
      return;
    }
    if (op === 'settings') {
      this.close();
      this.edit(s.action.id);
      return;
    }
    this.check(s);
    const group = s.groups.find((g) => g.key === key);
    if (!group || group.missing || typeof query !== 'string' || query.length > 256) throw stale();
    const rows = M.results(group, query, request.descending === true);
    const single = op === 'open' || op === 'show';
    if (!single && !M.allowed(s.action, group, presentation(this.settings()).pinEnabled).includes(op))
      throw Error('未允許此收藏操作。');
    s.busy = true;
    try {
      if (single) {
        const row = rows.find((item) => item.id === id);
        if (!row || row.status !== 'ready') throw stale();
        await this.openFavorite(row.id, op, row.path);
      } else if (op === 'main') this.visit(key);
      else if (op === 'pin') await this.pin(group.name);
      else if (op === 'copy') {
        const paths = [...new Map(rows.map((r) => [r.pathKey, r.path])).values()];
        if (!paths.length) throw stale();
        this.copy(paths.join('\r\n'));
        return { message: '已複製 ' + paths.length + ' 個路徑。' };
      } else {
        const count = M.counts(rows)[op];
        if (!count || count > LIMIT) throw Error('每次可開啟 1–' + LIMIT + ' 個目標。');
        const ids = rows.filter((r) => r.status === 'ready').map((r) => r.id);
        const result = await this.batch(ids, op === 'batchOpen' ? 'open' : 'locations', s.win, () =>
          this.check(s)
        );
        if (result.canceled) return { message: '已取消批次開啟。' };
        if (result.failures.length)
          return { error: '已開啟 ' + result.opened + ' 項。' + result.failures.join('\n') };
      }
      if (this.session === s) this.close();
    } finally {
      s.busy = false;
    }
  }
}
module.exports = { FavoritesQuick, bounds, select, snapshot, presentation };
