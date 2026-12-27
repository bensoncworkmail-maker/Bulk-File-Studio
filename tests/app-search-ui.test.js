'use strict';
const test = require('node:test'),
  assert = require('node:assert/strict'),
  fs = require('node:fs'),
  vm = require('node:vm'),
  path = require('node:path');
const flush = async () => {
  for (let i = 0; i < 5; i++) await new Promise(setImmediate);
};
const { documentFromHTML } = require('./helpers/dom');
function setup() {
  const html = fs.readFileSync(path.join(__dirname, '../src/index.html'), 'utf8');
  const document = documentFromHTML(html),
    els = new Map(document.querySelectorAll('[id]').map((el) => [el.id, el]));
  const create = document.createElement.bind(document);
  document.createElement = (tag) => {
    const node = create(tag);
    Object.defineProperty(node, 'lastElementChild', {
      get() {
        return this.children.at(-1);
      }
    });
    node.remove = () => {
      const list = node.parentElement?.children;
      if (list?.includes(node)) list.splice(list.indexOf(node), 1);
    };
    node.getBoundingClientRect = () => ({ left: 0, top: 0, bottom: 34 });
    return node;
  };
  document.createElementNS = (_, tag) => document.createElement(tag);
  document.createTextNode = (text) => {
    const node = create('text');
    node.textContent = text;
    return node;
  };
  document.addEventListener = (name, fn) => (events[name] = fn);
  els.get('app-search-query').select = () => els.get('app-search-query').focus();
  els.get('search-page').classList.remove('hidden');
  const prefs = { ...require('../src/settings-model').DEFAULTS },
    events = {},
    opened = [],
    errors = [],
    calls = [];
  let target,
    changed,
    toolsChanged,
    favoritesChanged,
    result = { sections: [], total: 0, matchedRecords: 0, relatedRecords: 0, masterCount: 0 };
  const api = {
      onTarget: (callback) => (target = callback),
      search: async (...args) => {
        calls.push(args);
        return result;
      },
      copyPath: async (value) => opened.push(['copy', value])
    },
    window = {
      appSearchAPI: api,
      addEventListener() {},
      getSelection: () => null,
      searchCriteriaModel: require('../src/search-criteria'),
      studioSettingsModel: require('../src/settings-model'),
      searchDatePresets: require('../src/search-date-presets'),
      desktopAPI: { onChanged() {}, get: async () => ({}) },
      settingsUI: {
        get: () => prefs,
        update: (patch) => Object.assign(prefs, patch),
        openCategory: (group) => {
          prefs.settingsTab = group;
          opened.push(['page', 'settings']);
        }
      },
      notesUI: { canLeave: () => true, openSearchTarget: async (...args) => opened.push(args) },
      favoritesUI: {
        show: (view) => opened.push(['page', view]),
        showItem: async (id) => opened.push(['favorite', id]),
        showTag: async (tag) => opened.push(['tag', tag])
      },
      workspaceAPI: { onChanged: (fn) => (changed = fn), onToolsChanged: (fn) => (toolsChanged = fn) },
      favoritesAPI: {
        open: async (id) => opened.push(['open', id]),
        show: async (id) => opened.push(['show', id]),
        onChanged: (fn) => (favoritesChanged = fn)
      }
    };
  const context = vm.createContext({
    window,
    document,
    setTimeout,
    clearTimeout,
    structuredClone,
    innerWidth: 1440,
    innerHeight: 900
  });
  for (const file of ['search-display','search-215-ui', 'search-215-panels', 'search-215-results', 'app-search'])
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/' + file + '.js'), 'utf8'), context, {
      filename: file + '.js'
    });
  window.appSearchUI.init({
    isBusy: () => false,
    showFailure: (title, error) => errors.push(error),
    transient: () => ({ sources: ['C:\\known.txt'] }),
    showPreset: (id) => opened.push(['preset', id]),
    showSources: () => opened.push(['sources'])
  });
  return {
    document,
    target: (item) => target(item),
    els,
    prefs,
    api,
    events,
    opened,
    errors,
    calls,
    ui: window.appSearchUI,
    setResult: (value) => (result = value),
    changed: () => changed(),
    toolsChanged: () => toolsChanged(),
    favoritesChanged: () => favoritesChanged(),
    window
  };
}
const descendants = (node) => node.children.flatMap((n) => [n, ...descendants(n)]),
  find = (root, text) =>
    descendants(root).find(
      (n) => n.tagName === 'BUTTON' && (n.textContent === text || n.getAttribute('aria-label') === text)
    );
const result = (sections) => ({
  sections,
  total: sections.reduce((n, s) => n + s.total, 0),
  matchedRecords: 1,
  relatedRecords: 1,
  masterCount: 1
});
test('search groups literal results, shows usage and opens only explicit record/favorite/path actions', async () => {
  const h = setup();
  h.setResult(
    result([
      {
        kind: 'records',
        label: '工作區紀錄',
        total: 1,
        offset: 0,
        items: [
          {
            kind: 'record',
            id: 'r1',
            title: '<script>Client</script>',
            context: '客戶管理 ／ 聯絡人',
            masters: ['Acme'],
            summary: 'Call tomorrow',
            match: '關聯資料'
          }
        ]
      },
      {
        kind: 'paths',
        label: '位置',
        total: 1,
        offset: 0,
        items: [
          {
            kind: 'path',
            id: 'p1',
            title: 'Shared.pdf',
            path: 'C:\\Shared.pdf',
            masterCount: 1,
            clientCount: 1,
            recordCount: 2,
            match: '直接符合',
            pending: true,
            masters: [{ id: 'm1', title: 'Acme', sheet: '客戶' }],
            records: [{ id: 'r1', title: 'Doc', sheet: '文件' }]
          }
        ]
      },
      {
        kind: 'favorites',
        label: '收藏',
        total: 1,
        offset: 0,
        items: [{ kind: 'favorite', id: 'fav', title: 'Saved file', path: 'C:\\Shared.pdf', tags: ['Legal'] }]
      }
    ])
  );
  h.els.get('app-search-query').value = 'Acme';
  h.ui.activate();
  await flush();
  const root = h.els.get('app-search-results');
  assert.equal(root.children.length, 3);
  assert.match(root.textContent, /<script>Client<\/script>/);
  await find(root, 'Shared.pdf').dispatch('click');
  const preview = h.els.get('gs-right');
  assert.match(preview.textContent, /1 個主檔（客戶 1） · 2 筆引用/);
  await find(root, '<script>Client</script>').dispatch('click');
  await find(root, 'Shared.pdf').dispatch('click');
  await find(preview, '客戶：Acme').dispatch('click');
  await find(root, 'Saved file').dispatch('click');
  await find(preview, '複製路徑').dispatch('click');
  assert.deepEqual(h.opened, [
    ['record', 'r1'],
    ['record', 'm1'],
    ['favorite', 'fav'],
    ['copy', 'C:\\Shared.pdf']
  ]);
  assert.equal(h.calls[0][1].includeRelated, true);
  assert.deepEqual(h.errors, []);
});
test('each search category paginates and settings apply on next query without persisting query text', async () => {
  const h = setup();
  h.prefs.searchPageSize = 25;
  h.setResult(
    result([
      { kind: 'records', label: '工作區紀錄', total: 30, offset: 0, items: [{ kind: 'record', id: 'r', title: 'First' }] }
    ])
  );
  h.ui.activate();
  await flush();
  await find(h.els.get('app-search-results'), '下一頁').dispatch('click');
  assert.equal(h.calls[1][1].offsets.records, 25);
  h.prefs.searchPaths = false;
  h.prefs.searchMatch = 'any';
  h.prefs.searchCaseSensitive = true;
  h.prefs.searchSnippetLength = 100;
  h.ui.settingsChanged();
  await flush();
  const opts = h.calls.at(-1)[1];
  assert.ok(!opts.sources.includes('paths'));
  assert.equal(opts.match, 'any');
  assert.equal(opts.caseSensitive, true);
  assert.equal(opts.snippetLength, 100);
  assert.equal(opts.offsets.records, undefined);
  await h.els.get('app-search-settings').dispatch('click');
  await find(h.els.get('search-content'), '完整搜尋設定').dispatch('click');
  assert.equal(h.prefs.settingsTab, 'search');
  assert.deepEqual(h.opened.at(-1), ['page', 'settings']);
});
test('stale async responses never replace newer results; activation refreshes transient metadata', async () => {
  const h = setup();
  let resolve;
  h.api.search = () => new Promise((r) => (resolve = r));
  h.els.get('app-search-query').value = 'Old';
  h.ui.activate();
  h.api.search = async () =>
    result([
      { kind: 'records', label: 'Records', total: 1, offset: 0, items: [{ kind: 'record', id: 'new', title: 'New result' }] }
    ]);
  h.els.get('app-search-query').value = 'New';
  h.ui.activate();
  await flush();
  resolve(
    result([
      { kind: 'records', label: 'Records', total: 1, offset: 0, items: [{ kind: 'record', id: 'old', title: 'Old result' }] }
    ])
  );
  await flush();
  assert.match(h.els.get('app-search-results').textContent, /New result/);
  assert.doesNotMatch(h.els.get('app-search-results').textContent, /Old result/);
  h.api.search = async () => {
    throw new Error('Read failed');
  };
  h.ui.activate();
  await flush();
  assert.equal(h.els.get('app-search-status').textContent, 'Read failed');
  assert.equal(h.els.get('app-search-results').children.length, 0);
});
test('shortcut respects editing guard, source-filter result resets, clear and data changes refresh safely', async () => {
  const h = setup();
  h.events.keydown({ key: 'F', ctrlKey: true, shiftKey: true, preventDefault() {} });
  assert.deepEqual(h.opened[0], ['page', 'search']);
  h.window.notesUI.canLeave = () => false;
  h.events.keydown({ key: 'F', ctrlKey: true, shiftKey: true, preventDefault() {} });
  assert.equal(h.opened.length, 1);
  h.window.notesUI.canLeave = () => true;
  h.setResult(
    result([{ kind: 'records', label: 'Records', total: 1, offset: 0, items: [{ kind: 'record', id: 'r', title: 'Test' }] }])
  );
  h.ui.activate();
  await flush();
  await find(h.els.get('app-search-types'), '工作區紀錄1').dispatch('click');
  h.setResult(
    result([
      {
        kind: 'paths',
        label: 'Paths',
        total: 1,
        offset: 0,
        items: [
          {
            kind: 'path',
            title: 'New path',
            path: '/test',
            masterCount: 0,
            clientCount: 0,
            recordCount: 0,
            masters: [],
            records: []
          }
        ]
      }
    ])
  );
  h.changed();
  await flush();
  assert.match(h.els.get('app-search-results').textContent, /New path/);
  h.els.get('app-search-query').value = 'Anything';
  h.els.get('app-search-clear').dispatch('click');
  await flush();
  assert.equal(h.els.get('app-search-query').value, '');
  assert.equal(h.document.activeElement, h.els.get('app-search-query'));
});

test('search file actions use stored favorite identifiers and never open raw text paths', async () => {
  const h = setup();
  h.setResult(
    result([
      {
        kind: 'paths',
        label: 'Paths',
        total: 2,
        offset: 0,
        items: [
          {
            kind: 'path',
            title: 'Known.pdf',
            path: 'C:\\Known.pdf',
            favoriteId: 'fav',
            type: 'file',
            masterCount: 1,
            clientCount: 1,
            recordCount: 1,
            masters: [],
            records: []
          },
          {
            kind: 'path',
            title: 'Pending.exe',
            path: 'C:\\Pending.exe',
            favoriteId: null,
            pending: true,
            masterCount: 0,
            clientCount: 0,
            recordCount: 1,
            masters: [],
            records: []
          }
        ]
      }
    ])
  );
  h.ui.activate();
  await flush();
  const root = h.els.get('app-search-results'),
    preview = h.els.get('gs-right');
  assert.equal(descendants(preview).filter((n) => n.tagName === 'BUTTON' && n.textContent === '開啟').length, 1);
  await find(preview, '開啟').dispatch('click');
  await find(preview, '所在位置').dispatch('click');
  assert.deepEqual(h.opened, [
    ['open', 'fav'],
    ['show', 'fav']
  ]);
  await find(root, 'Pending.exe').dispatch('click');
  assert.match(preview.textContent, /尚未連結收藏/);
  assert.equal(find(preview, '開啟'), undefined);
  assert.ok(find(preview, '複製路徑'));
  h.prefs.searchFileActions = false;
  h.ui.settingsChanged();
  await flush();
  assert.equal(find(preview, '開啟'), undefined);
  assert.equal(find(preview, '所在位置'), undefined);
  assert.deepEqual(h.errors, []);
});
test('searchFor carries a home query into the search page and restores it when navigation is blocked', () => {
  const h = setup();
  assert.equal(h.ui.searchFor('Acme'), true);
  assert.equal(h.els.get('app-search-query').value, 'Acme');
  h.window.favoritesUI.show = () => false;
  assert.equal(h.ui.searchFor('Should not replace'), false);
  assert.equal(h.els.get('app-search-query').value, 'Acme');
});

test('outside search target requests respect unsaved editor guards and record-only tags route to global search', async () => {
  const h = setup();
  h.window.notesUI.canLeave = () => false;
  h.target({ kind: 'record', id: 'r' });
  await flush();
  assert.equal(h.opened.length, 0);
  assert.match(h.errors[0].message, /未儲存內容已保留/);
  h.window.notesUI.canLeave = () => true;
  h.target({ kind: 'record', id: 'r' });
  await flush();
  assert.deepEqual(h.opened.at(-1), ['record', 'r']);
  h.target({ kind: 'tag', title: 'Workspace tag', favoriteCount: 0, recordCount: 1 });
  await flush();
  assert.equal(h.els.get('app-search-query').value, 'Workspace tag');
  assert.deepEqual(h.opened.at(-1), ['page', 'search']);
});

test('the main window acknowledges only search targets it actually opens', async () => {
  const h = setup(),
    confirmed = [];
  h.api.targetOpened = async (requestId) => confirmed.push(requestId);
  h.window.notesUI.openSearchTarget = async () => true;
  h.target({ kind: 'record', id: 'record', requestId: 'opened' });
  await flush();
  h.window.notesUI.openSearchTarget = async () => false;
  h.target({ kind: 'record', id: 'record', requestId: 'blocked' });
  await flush();
  h.window.notesUI.canLeave = () => false;
  h.target({ kind: 'record', id: 'record', requestId: 'unsaved' });
  await flush();
  assert.deepEqual(confirmed, ['opened']);
});

test('composing, cancelling and resuming search do not issue extra requests or replace the last result', async () => {
  const h = setup(),
    input = h.els.get('app-search-query');
  input.value = 'report';
  await h.ui.activate();
  await input.dispatch('compositionstart');
  input.value = '中文';
  await input.dispatch('input');
  await input.dispatch('keydown', { key: 'Enter', isComposing: true });
  assert.equal(h.calls.length, 1);
  await input.dispatch('compositionend');
  h.events.keydown({ key: 'Escape', target: input, preventDefault() {} });
  assert.equal(input.value, 'report');
  await new Promise((resolve) => setTimeout(resolve, 210));
  assert.equal(h.calls.length, 1);
});
test('categories, group expansion, single click and literal token highlighting work without HTML', async () => {
  const h = setup(),
    input = h.els.get('app-search-query'),
    root = h.els.get('app-search-results');
  input.value = '.* [';
  const items = Array.from({ length: 6 }, (_, i) => ({
    id: String(i),
    title: '[.*] <script> ' + i,
    kind: 'record',
    summary: '<img>'
  }));
  h.setResult(result([{ kind: 'records', total: 6, offset: 0, items }]));
  await h.ui.activate();
  assert.equal(root.querySelectorAll('article').length, 3);
  assert.equal(root.querySelectorAll('mark').length, 6);
  assert.equal(root.querySelector('script'), null);
  await find(root, '展開其餘 3 項').dispatch('click');
  assert.equal(root.querySelectorAll('article').length, 6);
  await root.querySelectorAll('article')[5].dispatch('click');
  assert.match(h.els.get('gs-right').textContent, /script> 5/);
  assert.deepEqual(h.opened, []);
  await find(h.els.get('app-search-types'), '工作區紀錄6').dispatch('click');
  assert.equal(root.querySelectorAll('article').length, 6);
  assert.equal(root.querySelector('.groupHead'), null);
});
test('temporary match settings are reversible and never rewrite saved criteria', async () => {
  const h = setup();
  await h.ui.activate();
  await find(h.els.get('gs-options'), '符合任一').dispatch('click');
  assert.equal(h.calls.at(-1)[1].match, 'any');
  assert.equal(h.prefs.searchMatch, 'all');
  await find(h.els.get('gs-chips'), '還原搜尋設定').dispatch('click');
  assert.equal(h.calls.at(-1)[1].match, 'all');
  assert.equal(h.calls.at(-1)[1].criteria, undefined);
});
