'use strict';
// Test entry point only. The installed app has no setting to enable automation.
const { app, dialog, globalShortcut, BrowserWindow } = require('electron');
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os'),
  assert = require('node:assert/strict');
const [home, dest] = process.argv.slice(-2);
assert.equal(fs.realpathSync.native(path.dirname(home)), fs.realpathSync.native(os.tmpdir()));
assert.match(path.basename(home), /^bfs-electron-check-[a-zA-Z0-9]+$/);
assert.equal(path.dirname(dest), path.resolve('dist/preview-evidence'));
app.setPath('userData', home);
app.setPath('sessionData', home);
app.setVersion(require('../package.json').version);
app.requestSingleInstanceLock = () => true;
globalShortcut.register = () => false;
dialog.showErrorBox = (title, s) => {
  console.error(title, s);
  app.exit(2);
};
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
let started = false;
const steps = [];
const test = (condition, name) => {
  assert.ok(condition, name);
  steps.push(name);
};

// Seed a real, isolated SQLite store and a disposable local favorite. No shell file actions.
const { NotesStore } = require('../src/notes-store');
const { FavoritesStore } = require('../src/favorites-store');
const db = new NotesStore(path.join(home, 'workspace.sqlite'));
const [master, contacts, documents] = db.addTemplate().document.sheets;
const pdf = path.join(home, '品牌設計服務合約_v3.pdf');
fs.writeFileSync(pdf, '');
const favorites = new FavoritesStore(path.join(home, 'favorites.json'));
const favorite = favorites.addPaths([pdf], ['合約', '已簽署']);
assert.equal(favorite.added, 1);
const save = (sheet, title, values, extra = {}) =>
  db.saveRecord({ sheetId: sheet.id, title, values, notes: '', tags: [], fileLinks: [], ...extra }).result.id;
const parent = save(master, '星河設計有限公司', {});
save(contacts, '陳美辰', { [contacts.fields[0].id]: [parent] });
const docTitle = '品牌設計服務合約';
for (let i = 31; i > 0; i--)
  save(
    documents,
    '年度維護合約 ' + i,
    { [documents.fields[0].id]: [parent] },
    { notes: '維護項目及付款時程已確認，等待第二版條款。' }
  );
save(
  documents,
  docTitle,
  { [documents.fields[0].id]: [parent] },
  {
    notes: '雙方已完成簽署，合約涵蓋品牌識別、包裝設計及網站視覺。',
    tags: ['合約', '品牌設計', '已簽署'],
    fileLinks: [
      { favoriteId: favorite.ids[0], path: pdf, label: path.basename(pdf), type: 'file' },
      { favoriteId: null, path: path.join(home, '合約附件.txt'), label: '合約附件', type: 'file' }
    ]
  }
);
db.change((doc) => {
  const stamp = Date.now();
  for (const [i, r] of doc.records.entries()) r.updatedAt = new Date(stamp - (doc.records.length - i) * 1000).toISOString();
});
db.close();
const errors = [];
let floating;
app.on('web-contents-created', (_, c) => {
  c.on('console-message', (msg) => {
    if (
      msg.level === 'error' &&
      /(?:index|floating-search)\.html$/.test(c.getURL()) &&
      !/frame-ancestors/.test(msg.message)
    ) {
      errors.push(msg.message);
      console.error(msg.message, msg.lineNumber);
    }
  });
  c.once('did-finish-load', () => {
    if (c.getURL().endsWith('floating-search.html')) floating = c;
    if (started || !c.getURL().endsWith('index.html')) return;
    started = true;
    check(c).catch((e) => {
      console.error(steps, e);
      app.exit(1);
    });
  });
});
async function check(c) {
  const win = BrowserWindow.fromWebContents(c);
  const ev = (s, target = c) =>
    target.executeJavaScript(`(async()=>{
  const q=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s)),click=s=>q(s).click();
  const button=(parent,text)=>all(parent+' button').find(b=>b.textContent.trim()===text||b.getAttribute('aria-label')===text);
  const key=(selector,key,options={})=>q(selector).dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,cancelable:true,key,...options}));
  return (${s})
 })()`);
  const until = async (s, target = c) => {
    for (let i = 0; i < 160; i++) {
      if (await ev(s, target)) return;
      await delay(60);
    }
    throw Error('Timed out: ' + s);
  };
  const snap = async (name, target = c) => {
    await delay(160);
    fs.writeFileSync(dest + '-' + name + '.png', (await target.capturePage()).toPNG());
  };
  const ready = () =>
    until(
      "q('#app-search-results').getAttribute('aria-busy')==='false'&&!q('#search-content').classList.contains('hidden')"
    );
  const cmd = async (s) => {
    await ev(s);
    await delay(75);
  };
  const verify = async (name, s) => test(await ev(s), name);
  await until("window.appSearchUI&&window.favoritesUI&&q('#app-version').textContent.includes('" + app.getVersion() + "')");
  await delay(900);
  const scale = await ev('devicePixelRatio');
  win.setMinimumSize(320, 320);
  win.setContentSize(1440, 900);
  await cmd(
    "(document.querySelectorAll('dialog[open]').forEach(d=>d.close()),settingsUI.update({theme:'light',notesWorkspace:{profile:'new'}}),workspace206.refresh(),appSearchUI.searchFor('合約'))"
  );
  await ready();
  await until("q('#app-search-results .rowlink')?.textContent.includes('合約')");
  await verify('eight sources and all', 'all("#app-search-types button").length===9');
  await verify(
    'group limit and highlights',
    `all('#app-search-results .group:first-child article').length===3&&q('#app-search-results mark').textContent==='合約'`
  );
  await verify(
    'master and links',
    `q('#gs-right').innerText.includes('星河設計')&&q('#gs-right').innerText.includes('僅可複製')`
  );
  await snap('results');
  await cmd("key('#gs-leftDrag','ArrowRight')");
  await verify('keyboard resize', "q('#gs-leftDrag').getAttribute('aria-valuenow')==='234'");
  await cmd("key('#gs-leftDrag','Home')");
  await cmd("click('#app-search-results .expandBtn')");
  await verify('expand within page', "all('#app-search-results .group:first-child article').length===32+2");
  await cmd("click('#app-search-results .expandBtn')");
  await cmd("key('#app-search-query','ArrowDown')");
  await cmd("key('article.selected','ArrowDown')");
  await verify('keyboard selection', "q('#gs-right .detHeading').innerText.includes('年度維護合約')");
  await cmd("key('article.selected','Home')");
  await cmd("key('article.selected','F10',{shiftKey:true})");
  await verify('keyboard menu', "!q('#gs-pop').hidden&&q('#gs-pop').textContent.includes('查看總覽')");
  await cmd("key('#gs-pop button','Escape')");
  await cmd("click('#gs-right [aria-label=放大總覽]')");
  await verify('full preview', "!!q('dialog[open] .detailFull')");
  await cmd("click('dialog[open] .modalFoot button')");
  await cmd("click('#gs-filterTools [aria-label=卡片檢視]')");
  await cmd("click('#gs-summary .density')");
  await cmd("button('#gs-pop','詳細').click()");
  await verify('cards and density', "!!q('#search-content[data-density=detail] .rows.cards')");
  await snap('cards');
  await cmd("click('#gs-filterTools [aria-label=清單檢視]')");
  await cmd("click('#gs-summary .density')");
  await cmd("button('#gs-pop','標準').click()");
  await cmd("click('#gs-filterTools [aria-label=篩選]')");
  await cmd("button('dialog[open]','搜尋來源').click()");
  await verify(
    'temporary source intersections',
    "q('dialog[open] .sourceGrid input').disabled&&all('dialog[open] .sourceGrid input').length===16"
  );
  await snap('sources');
  await cmd("button('dialog[open]','比對方式').click()");
  await cmd("button('dialog[open]','符合任一').click()");
  await cmd("button('dialog[open]','套用篩選').click()");
  await ready();
  await verify(
    'temporary settings do not persist',
    "settingsUI.get().searchMatch==='all'&&q('#gs-chips').textContent.includes('符合任一')"
  );
  await cmd("button('#gs-chips','還原搜尋設定').click()");
  await ready();
  await cmd("click('#app-search-settings')");
  await until("!!q('dialog[open] .dategrid')");
  await cmd("button('dialog[open]','浮動搜尋').click()");
  await verify(
    'floating preferences',
    "all('dialog[open] input[type=number]').length===2&&all('dialog[open] input[type=checkbox]').length===4"
  );
  await cmd("button('dialog[open]','快捷按鈕').click()");
  await verify(
    'date and table shortcut editors',
    "!!button('dialog[open]','管理日期快捷按鈕')&&!!button('dialog[open]','管理表格快捷按鈕')"
  );
  await cmd("button('dialog[open]','比對方式').click()");
  await cmd("(q('dialog[open] select').value='25',q('dialog[open] select').dispatchEvent(new Event('change')))");
  await cmd("button('dialog[open]','套用設定').click()");
  await ready();
  await verify('saved page size', 'settingsUI.get().searchPageSize===25');
  await cmd("click('#app-search-types button:nth-child(2)')");
  await cmd("click('#gs-summary [aria-label=下一頁]')");
  await ready();
  await verify(
    'paging',
    "all('#app-search-results article').length===9&&q('#gs-summary .pager').innerText.includes('2 / 2')"
  );
  await cmd("click('#gs-filterTools .sorter')");
  await cmd("button('#gs-pop','名稱 A → Z').click()");
  await ready();
  await verify('sort resets offsets', "q('#gs-summary .pager').innerText.includes('1 / 2')");
  await cmd("click('#app-search-types button:nth-child(3)')");
  await verify('stored paths and plain text', "all('#app-search-results article').length===2");
  await cmd("all('#app-search-results article').find(r=>r.innerText.includes('尚未連結')).click()");
  await verify(
    'unlinked path protections',
    "!button('#gs-right','開啟')&&!button('#gs-right','所在位置')&&!!button('#gs-right','複製路徑')"
  );
  await cmd("all('#app-search-results article').find(r=>r.innerText.includes('v3.pdf')).click()");
  await verify('linked path actions', "!!button('#gs-right','開啟')&&!!button('#gs-right','所在位置')");
  await snap('path');
  await cmd("click('#search-view-logs')");
  await until("!q('#logs-page').classList.contains('hidden')");
  await cmd("click('#search-view-global')");
  await ready();
  await verify('logs and return', "q('#app-search-query').value==='合約'");
  await cmd("appSearchUI.searchFor('找不到此項目_X215')");
  await ready();
  await verify('empty results', "q('#gs-empty').innerText.includes('找不到符合')");
  await cmd("click('#app-search-clear')");
  await ready();
  await verify(
    'blank guidance and focus',
    "q('#gs-empty').innerText.includes('搜尋本機資料')&&document.activeElement===q('#app-search-query')"
  );
  await cmd("appSearchUI.searchFor('品牌設計服務合約')");
  await ready();
  await cmd("click('#app-search-results .rowlink')");
  await until("!q('#notes-page').classList.contains('hidden')");
  await delay(320);
  await cmd("key('body','F',{ctrlKey:true,shiftKey:true})");
  await ready();
  await verify('workspace return', "q('#app-search-query').value==='品牌設計服務合約'");
  await cmd("appSearchUI.searchFor('合約')");
  await ready();
  await cmd("settingsUI.update({theme:'dark'})");
  win.setContentSize(1024, 720);
  await delay(240);
  await cmd("click('#app-search-results article')");
  await verify('overlay detail', "!q('#gs-cover').hidden&&!q('#gs-right').hidden");
  await snap('overlay');
  await cmd("key('#gs-right button','Escape')");
  await cmd("settingsUI.update({theme:'graphite',fontSize:'17'})");
  win.setContentSize(760, 610);
  await delay(240);
  await verify(
    'narrow sidebar and font scale',
    "q('#gs-left').hidden&&q('#gs-main').scrollWidth<=q('#gs-main').clientWidth+1"
  );
  await cmd("click('#gs-actions .showTypes')");
  await verify('drawer', "!q('#gs-left').hidden&&q('#gs-main').inert");
  await cmd("click('#gs-collapse')");
  await snap('narrow');
  await verify('no query in stored layout', "!localStorage.getItem('bfs-search-layout-v1').includes('合約')");
  win.setContentSize(1280, 800);
  await delay(180);
  await cmd("click('#gs-floating')");
  for (let i = 0; i < 100 && !floating; i++) await delay(70);
  test(!!floating, 'floating window');
  await until("!!q('#floating-search-results article')", floating);
  await ev("key('#floating-search-query','ArrowDown')", floating);
  test(await ev("document.activeElement.tagName==='ARTICLE'", floating), 'floating keyboard');
  const panel = BrowserWindow.fromWebContents(floating);
  if (process.platform === 'linux' && panel.getContentSize()[0] < 320) panel.setContentSize(640, 640);
  await delay(250);
  await snap('floating', floating);
  await ev("key('body','Escape')", floating);
  test(!errors.length, 'no renderer errors');
  fs.writeFileSync(dest + '.json', JSON.stringify({ scale, steps, version: app.getVersion() }, null, 2));
  app.exit(0);
}
setTimeout(() => app.exit(4), 100000);
if (process.platform === 'linux') require('../src/desktop-shell').DesktopShell.prototype.ensureTray = () => false;
require('../src/main');
