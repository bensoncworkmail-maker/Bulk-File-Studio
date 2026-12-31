'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { EventEmitter } = require('node:events');
const { FavoritesQuick, bounds, select } = require('../src/favorites-quick');
const model = require('../src/favorites-quick-model');
const { normalize } = require('../src/quick-actions-model');
const { tagListMenu } = require('../src/floating-tag-menu');

const favorite = (id, tags, path = 'C:\\work\\' + id) => ({ id, label: '', tags, path, type: 'folder' });
const records = [
  favorite('lib', ['eLearning', 'App']),
  favorite('model', ['eLearning']),
  favorite('lost', ['App']),
  favorite('other', []),
  favorite('private', ['Private']),
];
const base = {
  id: randomUUID(),
  label: 'Tags',
  type: 'open-tag-menu',
  shortcut: 'CommandOrControl+Alt+Shift+W',
  tagKeys: ['App', 'eLearning'],
  menuItems: { main: false, copy: false, batchOpen: true, batchLocations: false },
};
const monitor = {
  getCursorScreenPoint: () => ({ x: -3, y: 1060 }),
  getDisplayNearestPoint: () => ({ workArea: { x: -1920, y: 0, width: 1920, height: 1080 } }),
};
class Window extends EventEmitter {
  constructor(opts) {
    super();
    this.options = opts;
    this.webContents = Object.assign(new EventEmitter(), { send: () => {} });
  }
  loadURL(url) {
    this.webContents.mainFrame = { url };
    return Promise.resolve();
  }
  show() {
    this.visible = true;
    this.emit('show');
  }
  focus() {
    this.focused = true;
  }
  isDestroyed() {
    return !!this.destroyed;
  }
  destroy() {
    this.destroyed = true;
    this.emit('closed');
  }
  setBounds(rect) {
    this.bounds = rect;
  }
  setAlwaysOnTop(on) {
    this.top = on;
  }
}
function setup(t, patch = {}, items = records) {
  const [action] = normalize([{ ...base, favoriteView: 'panel', menuItems: {}, ...patch }], true);
  const settings = { floatingQuickActions: [action], desktopStickers: { sources: { favorites: true } } };
  const store = { items: structuredClone(items) },
    calls = [],
    checked = [];
  const service = new FavoritesQuick({
    screen: monitor,
    BrowserWindow: Window,
    secureWindow: (win) => (win.secure = true),
    settings: () => settings,
    configured: () => settings.floatingQuickActions[0],
    favorites: {
      read: () => structuredClone(store),
      state: ({ id }) => {
        checked.push(id);
        return { status: id === 'lost' ? 'missing' : 'ready' };
      },
    },
    visit: (tag) => calls.push(['visit', tag]),
    copy: (text) => calls.push(['copy', text]),
    pin: (tag) => calls.push(['pin', tag]),
    openFavorite: (...args) => calls.push(args),
    edit: (id) => calls.push(['edit', id]),
    batch: async (ids, mode, win, check) => {
      check();
      calls.push([mode, ids]);
      return { canceled: true };
    },
    fail: assert.fail,
  });
  service.open(action);
  t.after(() => service.close());
  const win = service.session.win;
  const data = service.data();
  const act = (op, values = {}) =>
    service.perform({ op, token: data.token, key: 'elearning', query: '', ...values });
  return { service, win, settings, store, act, action, data, calls, checked };
}

test('old native actions keep the four existing flags, implicit pin and shortcut', () => {
  const [legacy] = normalize([base], true);
  assert.equal(legacy.favoriteView, undefined);
  assert.deepEqual(legacy.menuItems, base.menuItems);
  assert.equal(legacy.shortcut, base.shortcut);
  const native = (opts) =>
    tagListMenu(
      records.map((r) => ({ ...r, status: 'ready' })),
      legacy.tagKeys,
      '',
      { pin: () => {} },
      opts
    ).template[0].submenu;
  assert.ok(native(legacy.menuItems).some((x) => x.label?.includes('釘選')));
  assert.ok(!native({ ...legacy.menuItems, pin: false }).some((x) => x.label?.includes('釘選')));
  const [panel] = normalize(
    [{ ...legacy, favoriteView: 'panel', enabled: false, menuItems: { ...base.menuItems, pin: false } }],
    true
  );
  assert.deepEqual(normalize([panel], true), [panel]);
  assert.equal(panel.enabled, false);
  assert.throws(() => normalize([{ ...base, favoriteView: 'other' }], true), /開啟方式/);
  assert.throws(() => normalize([{ ...base, menuItems: { pin: 1 } }], true), /設定無效/);
  assert.throws(() => normalize([{ ...base, tagKeys: Array(101).fill('A') }], true));
});

test('all, untagged and stale tags remain distinct; grouped results use the configured order', () => {
  const c = model.catalog(records);
  const g = model.groups(c, { tagKeys: ['Other', 'ELEARning', '', 'App', 'app'] });
  assert.deepEqual(
    g.map((x) => x.key),
    ['other', 'elearning', '', 'app']
  );
  assert.equal(g[0].missing, true);
  assert.deepEqual(model.allowed({}, g[0], true), []);
  assert.deepEqual(
    model.results(g[1], ' LEARN ', true).map((x) => x.id),
    ['model', 'lib']
  );
  assert.deepEqual(
    model.matches(g[1], 'Work\\Mo').map((x) => x.id),
    ['model']
  );
  assert.deepEqual(
    select(records, { tag: '' }).map((x) => x.id),
    ['other']
  );
  assert.equal(model.groups(c, { tag: null })[0].items.length, 5);
  for (const group of [g[2], c.get(null)]) assert.ok(!model.allowed({}, group, true).includes('pin'));
});

test('position stays inside the current display including negative coordinates and scaled toolbar anchors', () => {
  assert.deepEqual(bounds(monitor, null, null, false), { x: -790, y: 544, width: 790, height: 508 });
  const owner = {
    isDestroyed: () => false,
    isVisible: () => true,
    getContentBounds: () => ({ x: -1820, y: 130, width: 150, height: 100 }),
    webContents: { getZoomFactor: () => 1.5 },
  };
  assert.deepEqual(bounds(monitor, owner, { x: 80, y: 4 }, true), {
    x: -1692,
    y: 144,
    width: 518,
    height: 508,
  });
  const small = {
    ...monitor,
    getDisplayNearestPoint: () => ({ workArea: { x: 12, y: 44, width: 380, height: 255 } }),
  };
  assert.deepEqual(bounds(small, null, null, true), { x: 12, y: 44, width: 380, height: 255 });
});

test('one hidden, isolated window is shown only after both the renderer and the first paint are ready', async (t) => {
  const { service, win, action, act, data, checked } = setup(t);
  assert.deepEqual(checked, ['lib', 'model', 'lost']);
  assert.equal(data.items.length, 3);
  assert.ok(
    win.secure &&
      !win.options.show &&
      win.options.webPreferences.sandbox &&
      win.options.webPreferences.contextIsolation &&
      !win.options.webPreferences.nodeIntegration
  );
  const sender = win.webContents;
  assert.ok(service.owns({ sender, senderFrame: sender.mainFrame }));
  assert.ok(!service.owns({ sender, senderFrame: { ...sender.mainFrame } }));
  assert.ok(!service.owns({ sender: { mainFrame: sender.mainFrame }, senderFrame: sender.mainFrame }));
  win.emit('ready-to-show');
  assert.ok(!win.visible);
  await act('ready');
  assert.ok(win.visible && win.focused);
  service.open(action, { anchor: { x: 2, y: 3 } });
  assert.equal(service.session.win, win);
  service.open(action, { keyboard: true });
  assert.ok(win.isDestroyed());
  service.open(action);
  await assert.rejects(act('ready'), /變更/);
  await service.perform({ op: 'ready', token: service.data().token });
  const second = service.session.win;
  assert.ok(!second.visible);
  second.emit('ready-to-show');
  assert.ok(second.visible);
  second.emit('blur');
  assert.equal(service.session, null);
});

test('renderer cannot open other groups, hidden or unavailable rows or supply a replacement path', async (t) => {
  const { act, calls } = setup(t);
  for (const args of [
    { id: 'private', key: 'private' },
    { id: 'model', key: 'app' },
    { id: 'lost', key: 'app' },
    { id: 'lib', query: 'model' },
    { id: 'model', token: 'invalid' },
    { id: 'lib', query: 'x'.repeat(257) },
  ]) {
    await assert.rejects(act('open', args));
  }
  assert.deepEqual(calls, []);
  await act('show', { id: 'model', path: 'C:\\ignored' });
  assert.deepEqual(calls, [['model', 'show', records[1].path]]);
});

test('per-button switches and the global source setting apply to main process operations', async (t) => {
  const { act, settings, calls, service, win } = setup(t, { menuItems: base.menuItems });
  for (const op of ['copy', 'batchLocations', 'main', 'unknown']) await assert.rejects(act(op), /未允許/);
  settings.desktopStickers.sources.favorites = false;
  service.settingsChanged();
  await assert.rejects(act('pin'), /未允許/);
  settings.desktopStickers.sources.favorites = true;
  await act('pin', { query: 'model' });
  assert.deepEqual(calls, [['pin', 'eLearning']]);
  assert.ok(win.isDestroyed());
});

test('copy includes recorded unavailable paths, deduplicates Windows paths and honors the filter', async (t) => {
  const { act, calls } = setup(t, {}, [...records, favorite('same', ['App'], 'c:\\work\\LIB')]);
  await act('copy', { key: 'app' });
  assert.deepEqual(calls[0][1].toLowerCase().split('\r\n'), ['c:\\work\\lib', 'c:\\work\\lost']);
  await act('copy', { query: 'model' });
  assert.deepEqual(calls[1], ['copy', records[1].path]);
  await act('main', { query: 'model' });
  assert.deepEqual(calls[2], ['visit', 'elearning']);
});

test('late edits and moved records invalidate open sessions, including a confirmation already in progress', async (t) => {
  const { act, service, settings, store, win, calls, action } = setup(t);
  service.batch = async (ids, kind, owner, check) => {
    owner.emit('blur');
    assert.ok(!owner.isDestroyed());
    assert.throws(() => service.open(action), /正在進行/);
    await assert.rejects(act('copy'));
    store.items[0].tags = ['App'];
    check();
    assert.fail('must not open');
  };
  await assert.rejects(act('batchOpen'), /變更/);
  await assert.rejects(act('copy'), /變更/);
  store.items = structuredClone(records);
  settings.floatingQuickActions = [{ ...action, favoriteView: 'native' }];
  await assert.rejects(act('open', { id: 'model' }), /變更/);
  service.settingsChanged();
  assert.ok(win.isDestroyed());
  assert.deepEqual(calls, []);
});

test('batch uses the visible, available subset; over 20 items can still share a single parent folder', async (t) => {
  const many = Array.from({ length: 21 }, (_, i) => favorite('item-' + i, ['eLearning']));
  const { act, calls, win } = setup(t, {}, [...records, ...many]);
  await assert.rejects(act('batchOpen'), /20/);
  await assert.rejects(act('batchOpen', { query: 'no result' }));
  await act('batchLocations', { query: 'item-' });
  assert.deepEqual(calls[0], ['locations', many.map((r) => r.id)]);
  const result = await act('batchOpen', { key: 'app' });
  assert.deepEqual(calls[1], ['open', ['lib']]);
  assert.match(result.message, /取消/);
  assert.ok(!win.isDestroyed());
});

test('a missing group cannot act, and settings always refers to the current button', async (t) => {
  const { act, calls, action } = setup(t, { tagKeys: ['missing'] });
  await assert.rejects(act('copy', { key: 'missing' }));
  await act('settings', { id: 'another' });
  assert.deepEqual(calls, [['edit', action.id]]);
});

const P = require('../src/favorites-panel-preferences');
const { changePanel } = require('../src/favorites-quick');
function writable(t, overrides) {
  const s = setup(t, overrides);
  s.service.saveAction = (action, previous) => {
    assert.deepEqual(s.settings.floatingQuickActions[0], previous);
    s.settings.floatingQuickActions[0] = action;
  };
  return s;
}
test('C+ sidebar order is a permutation including unclassified and missing keys', async (t) => {
  const { act, service, settings, action, store } = writable(t, {
    tagKeys: ['App', 'eLearning', '', 'Removed'],
  });
  const keys = ['', 'removed', 'elearning', 'app'];
  for (const bad of [
    keys.slice(1),
    ['private', ...keys.slice(1)],
    ['app', ...keys.slice(1)],
    null,
    keys.concat('private'),
  ])
    await assert.rejects(act('reorder', { keys: bad }), /順序/);
  await act('reorder', { keys });
  assert.deepEqual(settings.floatingQuickActions[0], { ...action, tagKeys: keys });
  assert.deepEqual(
    service.session.groups.map((g) => g.key),
    keys
  );
  assert.equal(service.session.groups[1].missing, true);
  assert.deepEqual(store.items, records);
  assert.deepEqual(P.move(keys, 3, 0), ['app', '', 'removed', 'elearning']);
  assert.deepEqual(P.move(keys, 0, -1), keys);
  settings.floatingQuickActions[0] = { ...action, label: 'New' };
  await assert.rejects(act('reorder', { keys }), /變更/);
});
test('C+ preference bounds, opt-out, role separation and stale writes', async (t) => {
  const { act, settings, win } = writable(t);
  for (const patch of [
    { width: 640 },
    { remember: false },
    { tagKeys: ['private'] },
    { side: 139 },
    { side: 361 },
    { density: 'huge' },
    { onTop: 1 },
    { compact: 'yes' },
    null,
  ])
    await assert.rejects(act('preferences', { patch }));
  await act('preferences', { patch: { interaction: 'hover', density: 'dense', side: 275, onTop: true } });
  assert.equal(win.top, true);
  const current = settings.floatingQuickActions[0];
  assert.equal(current.favoritePanel.side, 275);
  assert.deepEqual(
    P.read({
      ...current,
      favoritePanel: { ...current.favoritePanel, remember: false, customSize: true, width: 400 },
    }),
    { ...P.defaults, interaction: 'hover', density: 'dense', onTop: true, remember: false }
  );
  settings.floatingQuickActions[0] = { ...current, label: 'edited' };
  await assert.rejects(act('preferences', { patch: { side: 222 } }), /變更/);
  assert.equal(settings.floatingQuickActions[0].label, 'edited');
  assert.throws(() => normalize([{ ...base, favoritePanel: { width: 3000 } }], true));
  const off = writable(t, { favoritePanel: { remember: false } });
  await assert.rejects(off.act('preferences', { patch: { side: 222 } }));
});
test('C+ manager moves only neighboring favorites, preserving other slots and shortcut access', () => {
  const [a] = normalize([base], true);
  const b = { ...a, id: randomUUID(), shortcut: undefined, label: 'B' };
  const other = { id: randomUUID(), type: 'open-page' };
  const all = [a, other, b];
  assert.deepEqual(changePanel(all, { op: 'down', previous: a, neighbor: b.id }), [b, other, a]);
  assert.deepEqual(changePanel(all, { op: 'up', previous: b, neighbor: a.id }), [b, other, a]);
  assert.throws(() => changePanel(all, { op: 'down', previous: a, neighbor: other.id }));
  assert.throws(() => changePanel(all, { op: 'visible', previous: b }), /快捷鍵/);
  assert.equal(changePanel(all, { op: 'visible', previous: a })[0].enabled, false);
  assert.deepEqual(changePanel(all, { op: 'remove', previous: a }), [other, b]);
  assert.throws(() => changePanel(all, { op: 'remove', previous: other }));
  assert.throws(() => changePanel(all, { op: 'remove', previous: { ...a, label: 'outdated' } }));
  assert.deepEqual(all, [a, other, b]);
});
test('C+ context commands check current scope, permissions, and snapshot token', async (t) => {
  const { act, service, store, calls, data } = setup(t, {
    singleCopy: true,
    menuItems: { main: false, copy: false, pin: false },
  });
  for (const op of ['copy', 'remove', 'edit', 'pinItem', 'relink', 'mainRow'])
    await assert.rejects(act(op, { id: 'model' }));
  await assert.rejects(act('copyPath', { id: 'private' }));
  await assert.rejects(act('copyPath', { id: 'model', query: 'lib' }));
  await act('copyPath', { id: 'model', path: 'injected' });
  assert.deepEqual(calls, [['copy', records[1].path]]);
  store.items[1].label = 'changed';
  await assert.rejects(act('copyName', { id: 'model' }));
  const refreshed = await act('refresh');
  assert.notEqual(refreshed.token, data.token);
  assert.ok(!refreshed.items.some((r) => r.id === 'private'));
  await assert.rejects(act('copyName', { id: 'model' }));
  await service.perform({ token: refreshed.token, op: 'copyName', key: 'elearning', query: '', id: 'model' });
  assert.deepEqual(calls.at(-1), ['copy', 'changed']);
  for (const op of ['copyName', 'copyPath', 'copyParent'])
    await assert.rejects(setup(t, { singleCopy: false }).act(op, { id: 'model' }));
});
test('C+ direct pin is gated by the source and removal hands off only the selected record', async (t) => {
  const { act, settings, service, calls, store } = setup(t);
  service.pinItem = (id) => calls.push(['pinItem', id]);
  service.visit = (...args) => calls.push(args);
  settings.desktopStickers.sources.favorites = false;
  await assert.rejects(act('pinItem', { id: 'model' }));
  settings.desktopStickers.sources.favorites = true;
  await assert.rejects(act('pinItem', { id: 'lost', key: 'app' }));
  await act('remove', { id: 'model', path: 'other' });
  assert.deepEqual(calls, [['elearning', { op: 'remove', id: 'model', path: records[1].path }]]);
  assert.deepEqual(store.items, records);
});

test('failed panel copies retain the open session and allow a retry', async (t) => {
  const {service, act} = setup(t);
  const session = service.session;
  service.copy = async () => { throw Error('clipboard busy'); };
  for (const op of ['copyName', 'copyPath', 'copyParent', 'copy']) {
    await assert.rejects(act(op, {id:'model'}), /clipboard busy/);
    assert.equal(service.session, session);
    assert.equal(session.busy, false);
  }
  service.copy = async () => {};
  assert.match((await act('copyPath', {id:'model'})).message, /已複製/);
});
