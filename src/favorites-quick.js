'use strict';
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { isDeepStrictEqual } = require('node:util');
const { pageURL, ownsPage } = require('./ipc-sender');
const { parentPath, pathKey, LIMIT } = require('./favorites-batch');
const M = require('./favorites-quick-model');
const P = require('./favorites-panel-preferences');
const { basename } = require('./favorites-model');
const { normalize } = require('./quick-actions-model');
const panelActions = (settings) => settings.floatingQuickActions.filter((a) => a.type === 'open-tag-menu');
// Only the manager can change membership. The panel may submit a permutation, never new keys.
function changePanel(actions, request) {
  const { op, previous } = request || {};
  const i = actions.findIndex((a) => a.id === previous?.id),
    a = actions[i];
  if (!a || a.type !== 'open-tag-menu' || !isDeepStrictEqual(a, previous)) throw stale();
  const next = [...actions];
  if (op === 'remove') next.splice(i, 1);
  else if (op === 'visible') {
    if (a.enabled && !a.shortcut) throw Error('請先設定快捷鍵，再隱藏收藏按鈕。');
    next[i] = { ...a, enabled: !a.enabled };
  } else if (op === 'up' || op === 'down') {
    const step = op === 'up' ? -1 : 1;
    let j = i + step;
    while (next[j] && next[j].type !== 'open-tag-menu') j += step;
    if (!next[j] || next[j].id !== request.neighbor) throw stale();
    [next[i], next[j]] = [next[j], a];
  } else throw stale();
  return next;
}
const stale = () => new Error('收藏或快捷動作已變更，請重新開啟面板。');

// Select before stat. A button for a small subset must not probe the rest of the library.
function select(items, action) {
  if (!action) return items;
  const chosen = new Set(M.keys(action).map(M.keyOf));
  return chosen.has(null)
    ? items
    : items.filter((item) =>
        item.tags.length ? item.tags.some((t) => chosen.has(M.keyOf(t))) : chosen.has('')
      );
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
function bounds(screen, owner, point, single, prefs = P.defaults) {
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
  const width = Math.min(single && !prefs.customSize ? 518 : prefs.width, area.width),
    height = Math.min(prefs.height, area.height);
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
    if (previous) this.flushSize(previous);
    this.session = null;
    if (previous && !previous.win.isDestroyed()) previous.win.destroy();
  }
  save(s, patch) {
    if (s !== this.session || !isDeepStrictEqual(this.configured(s.action.id), s.action)) throw stale();
    const [next] = normalize([{ ...s.action, ...patch }], true);
    if (!isDeepStrictEqual(next, s.action)) {
      this.saveAction(next, s.action);
      s.action = next;
    }
    return next;
  }
  flushSize(s) {
    clearTimeout(s.sizeTimer);
    if (!s.size || s !== this.session || !P.read(s.action).remember) return;
    const size = s.size;
    s.size = null;
    try {
      if (this.canWrite?.() === false) return;
      this.save(s, { favoritePanel: { ...P.read(s.action), ...size, customSize: true } });
    } catch (err) {
      this.fail(err);
    }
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
    s.win.setAlwaysOnTop(P.read(s.action).onTop);
    s.win.webContents.send('favorites-quick-theme', { ...presentation(settings), profiles: this.profiles() });
  }
  open(action, { owner, anchor, keyboard } = {}) {
    const old = this.session;
    if (old?.busy) throw Error('收藏操作正在進行，請稍候。');
    if (old && isDeepStrictEqual(old.action, action) && !old.win.isDestroyed()) {
      if (keyboard) {
        this.close();
        return { closed: true };
      }
      if (anchor)
        old.win.setBounds(bounds(this.screen, owner, anchor, M.keys(action).length === 1, P.read(action)));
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
    const rect = bounds(this.screen, owner, anchor, M.keys(action).length === 1, P.read(action));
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
      alwaysOnTop: P.read(action).onTop,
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
      // At fractional scale a frameless window can be rounded twice during construction.
      // Correct the client area before first paint, while resize persistence is inactive.
      if (win.getContentSize) {
        const [w, h] = win.getContentSize();
        if (w !== rect.width || h !== rect.height) win.setContentSize(rect.width, rect.height);
      }
      win.on('resize', () => {
        if (this.session !== s || !s.shown || win.isDestroyed() || !P.read(s.action).remember) return;
        const [width, height] = win.getContentSize();
        if (width < 320 || height < 275) return;
        s.size = { width: Math.min(2560, width), height: Math.min(1800, height) };
        clearTimeout(s.sizeTimer);
        s.sizeTimer = setTimeout(() => this.flushSize(s), 250);
      });
      win.on('closed', () => {
        this.flushSize(s);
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
    return { items, action, token, profiles: this.profiles(), ...presentation(this.settings()) };
  }
  profiles() {
    return panelActions(this.settings()).map(({ id, label, favoriteView }) => ({ id, label, favoriteView }));
  }
  refresh(s) {
    if (!isDeepStrictEqual(this.configured(s.action.id), s.action)) throw stale();
    const records = select(this.favorites.read().items, s.action);
    const items = snapshot(this.favorites, records);
    Object.assign(s, { records, items, groups: M.groups(M.catalog(items), s.action), token: randomUUID() });
    return this.data();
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
    if (op === 'settings' || op === 'manage') {
      this.close();
      this.edit(
        op === 'settings' ? s.action.id : null,
        ['basic', 'layout', 'scope', 'actions'].includes(request.tab) ? request.tab : 'basic'
      );
      return;
    }
    if (op === 'refresh') return this.refresh(s);
    if (op === 'switch') {
      if (!this.profiles().some((a) => a.id === id)) throw stale();
      this.close();
      return this.launch(id);
    }
    if (op === 'preferences') {
      const patch = P.validate(request.patch);
      const editable = ['side', 'interaction', 'density', 'compact', 'descending', 'onTop'];
      if (Object.keys(patch).some((k) => !editable.includes(k))) throw stale();
      const prefs = P.read(s.action);
      if (!prefs.remember && Object.hasOwn(patch, 'side')) throw stale();
      this.save(s, { favoritePanel: { ...prefs, ...patch } });
      if (Object.hasOwn(patch, 'onTop')) s.win.setAlwaysOnTop(patch.onTop);
      return { action: s.action };
    }
    if (op === 'reorder') {
      const next = P.reorder(s.action.tagKeys, request.keys);
      this.save(s, { tagKeys: next });
      s.groups = M.groups(M.catalog(s.items), s.action);
      return { action: s.action };
    }
    this.check(s);
    const group = s.groups.find((g) => g.key === key);
    if (!group || group.missing || typeof query !== 'string' || query.length > 256) throw stale();
    const rows = M.results(group, query, request.descending === true);
    const single = [
      'open',
      'show',
      'copyName',
      'copyPath',
      'copyParent',
      'mainRow',
      'edit',
      'relink',
      'remove',
      'pinItem',
    ].includes(op);
    if (!single && !M.allowed(s.action, group, presentation(this.settings()).pinEnabled).includes(op))
      throw Error('未允許此收藏操作。');
    s.busy = true;
    try {
      if (single) {
        const row = rows.find((item) => item.id === id);
        if (!row || !M.rowActions(s.action, row, presentation(this.settings()).pinEnabled).includes(op))
          throw stale();
        if (op === 'open' || op === 'show') await this.openFavorite(row.id, op, row.path);
        else if (op === 'pinItem') {
          if (this.favorites.state(s.records.find((r) => r.id === id)).status !== 'ready') throw stale();
          await this.pinItem(id);
        } else if (['copyName', 'copyPath', 'copyParent'].includes(op)) {
          const value =
            op === 'copyPath' ? row.path : op === 'copyParent' ? row.parent : row.label || basename(row.path);
          await this.copy(value);
          return { message: op === 'copyName' ? '已複製名稱。' : '已複製路徑。' };
        } else this.visit(key, { op, id: row.id, path: row.path });
      } else if (op === 'main') this.visit(key);
      else if (op === 'pin') await this.pin(group.name);
      else if (op === 'copy') {
        const paths = [...new Map(rows.map((r) => [r.pathKey, r.path])).values()];
        if (!paths.length) throw stale();
        await this.copy(paths.join('\r\n'));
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
module.exports = { FavoritesQuick, bounds, select, snapshot, presentation, changePanel };
