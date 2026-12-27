'use strict';
// Test entry point only. The installed app has no setting to enable automation.
const { app, dialog, globalShortcut, BrowserWindow, clipboard } = require('electron');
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
// Exercise the actual IPC copy path without altering the system clipboard.
let copiedText;
clipboard.writeText = (value) => {
  copiedText = value;
};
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
save(contacts, '陳美辰', {
  [contacts.fields[0].id]: [parent],
  [contacts.fields.find((f) => f.type === 'phone').id]: '02-5555-0199',
  [contacts.fields.find((f) => f.type === 'email').id]: 'chen@example.test'
});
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
  for (const [i, r] of doc.records.entries())
    r.updatedAt = new Date(stamp - (doc.records.length - i) * 1000).toISOString();
});
db.close();
const errors = [];
let floating, mini;
app.on('web-contents-created', (_, c) => {
  c.on('console-message', (msg) => {
    if (
      msg.level === 'error' &&
      /(?:index|floating-search|tool-overlay)\.html$/.test(c.getURL()) &&
      !/frame-ancestors/.test(msg.message)
    ) {
      errors.push(msg.message);
      console.error(msg.message, msg.lineNumber);
    }
  });
  c.once('did-finish-load', () => {
    if (c.getURL().endsWith('tool-overlay.html')) mini = c;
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
  await until(
    "window.appSearchUI&&window.favoritesUI&&q('#app-version').textContent.includes('" + app.getVersion() + "')"
  );
  await delay(900);
  const scale = await ev('devicePixelRatio');
  win.setMinimumSize(320, 320);
  win.setContentSize(1440, 900);
  await cmd(
    "(document.querySelectorAll('dialog[open]').forEach(d=>d.close()),settingsUI.update({theme:'light',notesWorkspace:{profile:'new'}}),workspace206.refresh(),appSearchUI.searchFor('合約'))"
  );
  await ready();
  await until("q('#app-search-results .rowlink')?.textContent.includes('合約')");
  const navCheck = (mode, width) =>
    verify(
      'both tabs painted and reachable in ' + mode + ' at ' + width,
      `q('#search-view-${mode}').getAttribute('aria-pressed')==='true'&&all('#gs-nav [aria-pressed=true]').length===1&&
    all('#gs-nav > button').length===2&&all('#gs-nav > button').every(b=>{
      const r=b.getBoundingClientRect();
      return r.width>50&&r.height>=28&&r.right<=innerWidth&&b.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
    })`
    );
  await navCheck('global', 1440);
  await verify(
    'no shortcut overlap for a non-empty field',
    "!q('#gs-field kbd').getClientRects().length&&!q('#app-search-clear').hidden"
  );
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
  await cmd("key('article.selected',' ')");
  await verify(
    'keyboard peek without leaving the search',
    "!!q('article.selected .gs-inline:not([hidden])')&&q('article.selected .rowPeek').getAttribute('aria-expanded')==='true'"
  );
  await cmd("key('article.selected','Escape')");
  await verify(
    'escape restores selection before closing overview',
    "!!q('article.selected .gs-inline[hidden]')&&!q('#gs-right').hidden"
  );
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
  await cmd("button('dialog[open]','顯示欄位').click()");
  await verify('shared field editor', "all('dialog[open] .fs-field input').length>=3");
  await cmd("click('dialog[open] .fs-field:not(.fs-top) button:last-child')");
  await cmd("((s)=>{s.value='3';s.dispatchEvent(new Event('change'))})(q('dialog[open] [aria-label=摘要行數]'))");
  await snap('search-fields');
  await cmd("button('dialog[open]','快速查詢').click()");
  await verify('custom query editor', "all('dialog[open] .fs-settings input').length===5");
  await cmd("button('dialog[open]','快捷按鈕').click()");
  await verify(
    'date and table shortcut editors',
    "!!button('dialog[open]','管理日期快捷按鈕')&&!!button('dialog[open]','管理表格快捷按鈕')"
  );
  await cmd("button('dialog[open]','比對方式').click()");
  await cmd("(q('dialog[open] select').value='25',q('dialog[open] select').dispatchEvent(new Event('change')))");
  await cmd("button('dialog[open]','套用設定').click()");
  await ready();
  test(
    await ev('(async()=> (await desktopAPI.get()).searchDisplay.tables[0].lines===3)()'),
    'field preferences saved through IPC'
  );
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
  const logsReady = () => until("q('.rb-rows')?.getAttribute('aria-busy')==='false'&&!!q('.rb-sheets .cat')");
  await logsReady();
  await navCheck('logs', 1440);
  await verify('record area metadata', "q('.rb-group').textContent.includes('客戶管理')");
  await cmd("key('.rb-sheets .cat','ArrowDown')");
  await logsReady();
  await verify('keyboard table selection', "all('.rb-sheets .cat')[1].getAttribute('aria-checked')==='true'");
  await cmd("all('.rb-sheets .cat')[2].click()");
  await logsReady();
  await until("!!q('.rb-right .rb-values')");
  await verify(
    'integrated log table and 30 rows',
    "all('.rb-row').length===30&&q('.rb-right').innerText.includes('星河設計')"
  );
  await verify(
    'record locations require a linked favorite for open and reveal',
    "all('.rb-right .rb-links [aria-label=複製路徑]').length===2&&all('.rb-right .rb-links [aria-label=開啟]').length===1"
  );
  await cmd("key('.rb-work > .rb-drag','ArrowRight')");
  await verify(
    'independent record layout without search text',
    "JSON.parse(localStorage.getItem('bfs-record-layout-v1')).side===236&&!localStorage.getItem('bfs-record-layout-v1').includes('合約')&&JSON.parse(localStorage.getItem('bfs-search-layout-v1')).side===224"
  );
  await snap('records');
  await cmd("button('.rb-summary','下一頁').click()");
  await logsReady();
  await verify('remaining records', "all('.rb-row').length===2");
  await cmd("button('.rb-summary','上一頁').click()");
  await logsReady();
  await cmd("click('.rb-title')");
  await until("!!q('.rb-inline .rb-values')");
  await verify('only one open detail', "all('.rb-inline').length===1&&q('.rb-right').hidden");
  await cmd("click('.rb-title')");
  await cmd("all('.rb-row')[1].click()");
  await verify(
    'row selection opens overview',
    "!q('.rb-right').hidden&&all('.rb-row')[1].getAttribute('aria-current')==='true'"
  );
  await cmd("click('.rb-filter')");
  await until("!!q('.rb-content .rb-dates')");
  await cmd("button('.rb-content','最近 7 天').click()");
  await until("!button('.rb-dialog','套用篩選').disabled");
  await cmd("button('.rb-dialog','套用篩選').click()");
  await logsReady();
  await verify('date range without text', "!q('.rb-chips').hidden&&all('.rb-row').length===30");
  await cmd("button('.rb-chips','清除篩選').click()");
  await cmd("click('.rb-actions [aria-label=紀錄瀏覽設定]')");
  await until("!!q('.rb-dialog .rb-field select')");
  await snap('record-options');
  await cmd("button('.rb-dialog','取消').click()");
  await cmd("button('.rb-tools','卡片').click()");
  await verify('record cards', "!!q('.rb-cards')");
  await cmd("button('.rb-tools','清單').click()");
  await cmd("((i)=>{i.value='維護';i.dispatchEvent(new Event('input',{bubbles:true}))})(q('.rb-input input'))");
  await delay(230);
  await logsReady();
  await cmd("(all('.rb-row')[4].click(),q('.rb-rows').scrollTop=146)");
  await cmd("click('#search-view-global')");
  await ready();
  await cmd("click('#search-view-logs')");
  await logsReady();
  await verify(
    'independent record query, selection and scroll',
    "q('.rb-input input').value==='維護'&&all('.rb-row')[4].getAttribute('aria-current')==='true'&&q('.rb-rows').scrollTop>80"
  );
  await cmd("click('.rb-actions [aria-label=浮動紀錄]')");
  for (let i = 0; i < 100 && !mini; i++) await delay(70);
  test(!!mini, 'floating record window');
  const micro = BrowserWindow.fromWebContents(mini);
  micro.setContentSize(650, 650);
  await until("!!q('.rb-miniSelect select')", mini);
  await ev(
    "((s)=>{s.selectedIndex=2;s.dispatchEvent(new Event('change',{bubbles:true}))})(q('.rb-miniSelect select'))",
    mini
  );
  await until("all('.rb-row').length===30", mini);
  await ev("click('.rb-title')", mini);
  await until("!!q('.rb-inline .rb-values')", mini);
  test(
    await ev("all('.rb-tools button').every(b=>b.getBoundingClientRect().right<=innerWidth+1)", mini),
    'floating record toolbar fits'
  );
  await snap('records-mini', mini);
  await ev("click('.rb-row [aria-label=釘選為桌面便條]')", mini);
  await until("!!q('.rb-row [aria-label=取消釘選]')", mini);
  await ev("button('.rb-tools','只看釘選').click()", mini);
  test(await ev("all('.rb-row').length===1&&q('.rb-line').hidden", mini), 'pin, dedupe and pinned only');
  await ev("click('.rb-row [aria-label=取消釘選]')", mini);
  await until("all('.rb-row').length===0", mini);
  await ev("click('.rb-top [aria-label=紀錄瀏覽設定]')", mini);
  await until("!!q('.rb-dialog .rb-field select')");
  await verify('mini record settings in main window', "q('.rb-dialog').open");
  await cmd("button('.rb-dialog','取消').click()");
  micro.close();
  win.setContentSize(760, 630);
  await delay(220);
  await navCheck('logs', 760);
  await cmd("click('.rb-row')");
  await verify('record narrow drawer', "!q('.rb-cover').hidden&&!q('.rb-right').hidden&&q('.rb-list').inert");
  await snap('record-drawer');
  await cmd("key('.rb-close','Escape')");
  win.setContentSize(1440, 900);
  await delay(160);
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
  await navCheck('global', 760);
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
  panel.setContentSize(640, 640);
  await delay(250);
  await snap('floating', floating);
  await ev("key('article','F10',{shiftKey:true})", floating);
  test(await ev("!!q('#q-menu [role=menuitem]')", floating), 'floating action menu');
  await ev("key('#q-menu button','Escape')", floating);
  test(await ev("!q('#q-menu')&&document.activeElement.tagName==='ARTICLE'", floating), 'restore result focus');
  await ev("q('.inside:not([hidden])')&&key('article','Escape')", floating);
  await ev("key('article',' ')", floating);
  test(await ev("!!q('.inside:not([hidden])')", floating), 'expand floating row');
  await ev("key('article','Escape')", floating);
  const resize = async (width, height = 628) => {
    panel.setContentSize(width, height);
    await delay(190);
    const result = await ev(
      `({w:innerWidth,layout:q('#q-split').dataset.layout,
      fits:[document.body,q('footer'),q('#q-split'),q('#floating-search-results'),q('.status')].every(n=>n.scrollWidth<=n.clientWidth+1),
      selected:q('article[aria-current=true] h3')?.innerText})`,
      floating
    );
    test(
      Math.abs(result.w - width) < 3 &&
        result.fits &&
        result.layout === (result.w < 720 ? 'inline' : result.w < 960 ? 'drawer' : 'wide') &&
        result.selected?.includes('品牌設計'),
      'adaptive layout ' + width + ' / ' + JSON.stringify(result)
    );
  };
  await resize(360, 530);
  await ev("click('article button[aria-expanded]')", floating);
  await snap('floating-inline', floating);
  await ev("click('.inside .soft')", floating);
  test(await ev("q('#q-split').dataset.full==='true'&&q('main').inert", floating), 'inline reader');
  await ev("key('#q-zoom','Escape')", floating);
  test(
    await ev("!q('main').inert&&q('#q-detail').hidden&&!q('article .inside').hidden", floating),
    'reader escape returns to inline'
  );
  await ev("key('article','Escape')", floating);
  for (const w of [719, 720, 800]) await resize(w);
  test(await ev("!q('#q-detail').hidden&&!q('#q-grip').hidden", floating), 'medium window immediate details');
  await ev("click('article')", floating);
  test(
    await ev("!q('#q-detail').hidden&&!q('#q-grip').hidden&&q('#q-detail').innerText.includes('星河設計')", floating),
    'drawer on record selection'
  );
  await snap('floating-drawer', floating);
  await ev("click('#q-pin')", floating);
  await resize(959);
  await resize(960);
  await resize(1100);
  test(
    await ev(
      "!q('#q-detail').hidden&&!q('#q-grip').hidden&&q('#q-pin').getAttribute('aria-pressed')==='true'",
      floating
    ),
    'pin survives mode changes'
  );
  await ev("key('#q-grip','ArrowLeft')", floating);
  test(
    await ev(
      `(()=>{const p=JSON.parse(localStorage.getItem('bfs-floating-search-layout-v1'));
      return p.ratio>.42 && p.ratio<.44 && p.pin && p.wide && Object.keys(p).sort().join(',')==='immediate,mode,pin,ratio,rememberOpen,rememberSize,wide' &&
        Math.abs(q('#q-detail').offsetWidth-p.ratio*q('#q-split').clientWidth)<1})()`,
      floating
    ),
    'floating width and layout-only storage'
  );
  await ev("key('article','ArrowDown')", floating);
  test(
    await ev(
      "q('#q-detail h3').innerText.includes('年度維護合約')&&!q('#q-detail h3').innerText.includes('品牌設計')",
      floating
    ),
    'detail follows keyboard selection'
  );
  await ev("key('article[aria-current=true]','Home')", floating);
  await ev("document.documentElement.dataset.theme='light'", floating);
  await resize(1200);
  test(
    await ev(
      "Math.abs(q('#q-detail').offsetWidth-JSON.parse(localStorage.getItem('bfs-floating-search-layout-v1')).ratio*q('#q-split').clientWidth)<1",
      floating
    ),
    'width ratio follows resize'
  );
  await ev("key('#q-grip','Home')", floating);
  test(await ev("q('#q-detail').offsetWidth===280", floating), 'detail minimum');
  await ev("key('#q-grip','End')", floating);
  test(
    await ev("q('main').clientWidth>=320&&q('#q-detail').offsetWidth<=innerWidth*.65+1", floating),
    'list minimum and detail cap'
  );
  await ev("q('#q-grip').dispatchEvent(new MouseEvent('dblclick'))", floating);
  test(
    await ev(
      "Math.abs(q('#q-detail').offsetWidth-.42*q('#q-split').clientWidth)<1&&!!q('#q-detail .q-file button')",
      floating
    ),
    'reset ratio and copyable paths'
  );
  await snap('floating-wide', floating);
  await ev("click('#q-zoom')", floating);
  await ev("key('#q-zoom','Escape')", floating);
  test(await ev("!q('#q-grip').hidden&&q('#q-split').dataset.full==='false'", floating), 'wide zoom escape');
  await ev("click('#q-dismiss')", floating);
  test(await ev("q('#q-detail').hidden&&document.activeElement===q('article')", floating), 'pane close focus');
  await ev("click('#q-preview')", floating);
  await resize(640);
  await ev("key('article','Escape')", floating);
  await ev("(q('#q-order').value='relevance',q('#q-order').dispatchEvent(new Event('change')))", floating);
  await until("!!q('article')&&q('#q-order').value==='relevance'", floating);
  await ev("click('#q-date')", floating);
  await ev("button('#floating-date-presets','最近 7 天').click()", floating);
  await until("!!q('#floating-search-results article')", floating);
  test(
    await ev("q('#q-date').innerText.includes('最近 7 天')&&q('#date-panel').hidden", floating),
    'floating date presets'
  );
  const chooseQuick = async (name) => {
    await ev(`((s)=>{s.value='${name}';s.dispatchEvent(new Event('change'))})(q('#q-quick'))`, floating);
    await until("q('main').getAttribute('aria-busy')==='false'", floating);
  };
  await chooseQuick('clients');
  test(
    await ev(
      "q('#q-date').innerText.includes('不限日期')&&q('#floating-criteria-tableMode').value==='selected'&&all('#floating-criteria-tables input:checked').length>0",
      floating
    ),
    'client mode removes date and scopes records'
  );
  const quickText = async (text) => {
    await ev(
      `(q('#floating-search-query').value=${JSON.stringify(text)},q('#floating-search-form').requestSubmit())`,
      floating
    );
    await until("q('main').getAttribute('aria-busy')==='false'&&!!q('article')", floating);
  };
  await quickText('陳美辰');
  await ev("key('#floating-search-query','ArrowDown')", floating);
  test(
    await ev(
      "all('article .fs-preview .fs-copy').length===2&&q('article .inside').innerText.includes('chen@example.test')",
      floating
    ),
    'contact summary and immediate details'
  );
  await ev("click('article .inside .fs-copy')", floating);
  await until("q('#floating-search-status').textContent.includes('已複製')", floating);
  test(copiedText === '02-5555-0199', 'authorized contact value reaches clipboard adapter');
  await ev("click('#q-layout')", floating);
  const chooseLayout = async (mode) =>
    ev(`((s)=>{s.value='${mode}';s.dispatchEvent(new Event('change'))})(q('#q-mode'))`, floating);
  await chooseLayout('side');
  await ev("key('body','Escape')", floating);
  test(
    await ev("!q('#q-detail').hidden&&q('#q-detail').innerText.includes('02-5555-0199')", floating),
    'side override on compact display'
  );
  await snap('floating-contact', floating);
  await ev("click('#q-layout')", floating);
  await chooseLayout('list');
  await ev("key('body','Escape')", floating);
  await ev("click('article')", floating);
  test(await ev("q('#q-detail').hidden&&q('article .inside').hidden", floating), 'list stays manual on selection');
  await ev("click('#q-layout')", floating);
  await chooseLayout('inline');
  await ev("key('body','Escape')", floating);
  test(await ev("!q('article .inside').hidden", floating), 'explicit inline');
  await ev("click('#q-layout')", floating);
  await ev("button('#layout-panel','還原詳情預設').click()", floating);
  await ev("key('body','Escape')", floating);
  await quickText('陳美辰');
  await chooseQuick('docs');
  await quickText('合約');
  await chooseQuick('recent');
  test(
    await ev("q('#q-order').value==='recent'&&!!q('#floating-criteria-modifiedFrom').value", floating),
    'recent mode'
  );
  await chooseQuick('custom');
  await chooseQuick('general');
  test(
    await ev("q('#q-date').innerText.includes('最近 7 天')&&q('#floating-criteria-tableMode').value==='all'", floating),
    'general mode restores filters'
  );
  await ev("click('#q-layout')", floating);
  await snap('floating-layout', floating);
  await ev("key('body','Escape')", floating);
  await ev("click('#q-advanced')", floating);
  await snap('floating-advanced', floating);
  await ev("key('body','Escape')", floating);
  await ev(
    "((s)=>{s.value='records';s.dispatchEvent(new Event('change',{bubbles:true}))})(q('#floating-search-kind'))",
    floating
  );
  await until("all('article').length===25", floating);
  await ev("button('.group','下一頁').click()", floating);
  await until("all('article').length>0&&all('article').length<25", floating);
  await ev("click('#q-table')", floating);
  await ev(
    "((s)=>{s.value='selected';s.dispatchEvent(new Event('change',{bubbles:true}))})(q('#floating-criteria-tableMode'))",
    floating
  );
  await ev("click('#q-none')", floating);
  await until("!!q('.empty')&&q('#floating-search-status').innerText.includes('0 項')", floating);
  test(
    await ev(
      "!q('article')&&!q('#q-actions button')&&q('#q-unavailable').disabled&&q('#q-detail').hidden&&!q('#q-detail-body').childElementCount",
      floating
    ),
    'floating paging and empty restricted tables'
  );
  await ev("key('body','Escape')", floating);
  await ev("click('#q-settings')", floating);
  await until("!!q('dialog[open] [aria-label=搜尋設定分類]')");
  await verify(
    'floating settings open on correct tab',
    "q('dialog[open] [aria-label=搜尋設定分類] [aria-pressed=true]')?.innerText.includes('浮動搜尋')"
  );
  await cmd("button('dialog[open]','取消').click()");
  // Escape destroys the frame. Observe window closure in the main process
  // rather than awaiting a reply from that frame after it is torn down.
  const closed = new Promise((resolve) => panel.once('closed', resolve));
  await ev("void setTimeout(()=>key('body','Escape'), 50)", floating);
  await closed;
  test(panel.isDestroyed(), 'Escape closes floating search');
  test(!errors.length, 'no renderer errors');
  fs.writeFileSync(dest + '.json', JSON.stringify({ scale, steps, version: app.getVersion() }, null, 2));
  app.exit(0);
}
setTimeout(() => app.exit(4), 100000);
if (process.platform === 'linux') require('../src/desktop-shell').DesktopShell.prototype.ensureTray = () => false;
require('../src/main');
