'use strict';
// Test entry point only. The installed app has no setting to enable automation.
const { app, dialog, globalShortcut, BrowserWindow, webContents } = require('electron');
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os'),
  assert = require('node:assert/strict');
const [home, dest] = process.argv.slice(-2);
assert.equal(fs.realpathSync.native(path.dirname(home)), fs.realpathSync.native(os.tmpdir()));
assert.match(path.basename(home), /^bfs-electron-check-[a-zA-Z0-9]+$/);
assert.equal(path.dirname(dest), path.resolve('dist/preview-evidence'));
app.setPath('appData', home);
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

// Isolated files and SQLite only. Disable the system tray and intercept native choosers.
require('../src/desktop-shell').DesktopShell.prototype.ensureTray = () => false;
// The entire fixture, including preferences, lives in the isolated profile.
assert.deepEqual(
  fs.readdirSync(home).filter((f) => /workspace|favorites/.test(f)),
  [],
);
const db = new (require('../src/notes-store').NotesStore)(path.join(home, 'workspace.sqlite'));
const tools = new (require('../src/notes-tools-store').NotesToolsStore)(path.join(home, 'workspace-tools.json'));
const [master] = db.addTemplate().document.sheets;
const names = [
  '網站改版進度會議',
  '星河設計有限公司',
  '第四季銷售分析',
  '行動版介面測試',
  '年度採購計畫',
  '跨部門驗收及專案部署 · '.repeat(7),
];
for (const name of [...names].reverse()) {
  const { document: doc, result } = db.saveRecord({
    sheetId: master.id,
    title: name,
    values: {},
    notes: '',
    tags: [],
    fileLinks: [],
  });
  if (name !== names[0]) tools.pin(doc, result.id);
}
db.close();
const samples = ['客戶合約', '年度預算表.xlsx', '產品規格書.pdf', '會議紀錄範本.docx', '品牌設計素材'].map((name) =>
  path.join(home, name),
);
for (const filename of samples) {
  if (path.extname(filename)) fs.writeFileSync(filename, 'sample');
  else fs.mkdirSync(filename);
}
new (require('../src/favorites-store').FavoritesStore)(path.join(home, 'favorites.json')).addPaths(samples);

const errors = [];
const nativeConfirmations = [];
dialog.showMessageBox = async (...args) => {
  const options = args.at(-1);
  nativeConfirmations.push(options);
  return { response: options.cancelId ?? 1 };
};
dialog.showOpenDialog = async () => ({ canceled: true, filePaths: [] });
dialog.showSaveDialog = async () => ({ canceled: true });
app.on('web-contents-created', (_, c) => {
  c.on('console-message', (e) => {
    if (
      e.level === 'error' &&
      /(index|tool-overlay|draft-notes)\.html$/.test(c.getURL()) &&
      !/frame-ancestors/.test(e.message)
    ) {
      errors.push(e.message);
      console.error(e.message, e.lineNumber);
    }
  });
  c.once('did-finish-load', async () => {
    if (started || !c.getURL().endsWith('index.html')) return;
    started = true;
    const w = BrowserWindow.fromWebContents(c);
    const js = (exp, target = c) => target.executeJavaScript(exp);
    const wait = async (exp, target = c) => {
      for (let i = 0; i < 60; i++) {
        if (await js(exp, target)) return;
        await delay(80);
      }
      throw Error('timeout ' + exp);
    };
    const click = async (sel, target = c) => {
      const ref = 'document.querySelector(' + JSON.stringify(sel) + ')';
      assert.ok(await js(ref + '?.getClientRects().length', target), 'invisible action ' + sel);
      await js(ref + '.click()', target);
      await delay(170);
    };
    const snap = async (name, target = c) => {
      await delay(155);
      const image = await target.capturePage();
      fs.writeFileSync(dest + '-' + name + '.png', image.toPNG());
    };
    try {
      w.setSize(1440, 900);
      await delay(900);

      const scale = await js('window.devicePixelRatio');
      await js(
        "window.settingsUI.update({theme:'light',density:'standard',notesWorkspace:{profile:'new'}}); window.workspace206.refresh(); window.favoritesUI.show('home')",
      );
      const check = async (exp, name) => test(await js(exp), name);
      const set = async (sel, value, event = 'input') => {
        await js(
          '(()=>{let el=document.querySelector(' +
            JSON.stringify(sel) +
            ');el.value=' +
            JSON.stringify(value) +
            ";el.dispatchEvent(new Event('" +
            event +
            "',{bubbles:true}))})()",
        );
        await delay(70);
      };
      const key = async (key, modifiers = []) => {
        for (const type of ['keyDown', 'keyUp']) c.sendInputEvent({ type, keyCode: key, modifiers });
        await delay(130);
      };
      const fit = async (selector) => {
        await check(
          'Array.from(document.querySelectorAll(' +
            JSON.stringify(selector) +
            ')).every(e=>e.scrollWidth<=e.clientWidth+2)',
          'no horizontal clipping ' + selector,
        );
      };
      const get = (expression) => 'window.settingsUI.get().' + expression;
      await wait("document.querySelector('#home-widgets [data-widget=recentRecords] .hm-name')");
      await check(
        "document.querySelectorAll('#home-widgets .home-widget').length===8 && document.querySelectorAll('[data-widget=recentFavorites] .hm-name').length===5",
        'eight blocks and real app snapshot',
      );
      await check(
        "document.querySelector('.hm-art').naturalWidth>0 && document.querySelector('[data-widget=recentRecords]').innerText.includes('網站改版進度會議')",
        'home artwork and labels',
      );
      await fit('#home-scroll,#home-widgets,.hm-body');
      await snap('home');
      await click('#home-widgets .hm-more');
      await check(
        "document.activeElement===document.querySelector('.hm-pop:popover-open button:not([hidden])')",
        'overflow actions visible',
      );
      await key('ESCAPE');
      await click('#home-customize');
      await snap('edit');
      await click('#hm-sort-recentRecords .hm-sort-title');
      await set('#home-height', '801');
      await click('#home-custom-save');
      await check(
        "document.querySelector('#home-custom-dialog').open && document.querySelector('#home-height').getAttribute('aria-invalid')==='true'",
        'invalid height refused',
      );
      await set('#home-height', '230');
      await set('#home-span', '2', 'change');
      await click('#home-ed-quick');
      await click('#hm-sort-ws button[aria-label^=移除]');
      await snap('quick');
      await click('#home-custom-cancel');
      await check(
        get("homeQuick[0]==='ws' && !window.settingsUI.get().homeWidgetHeights.recentRecords"),
        'cancel discards changes',
      );
      await click('#home-customize');
      await set('#home-columns', '3', 'change');
      await set('#home-limit', '10', 'change');
      await click('#hm-sort-recentRecords .hm-sort-title');
      await set('#home-height', '264');
      await set('#home-span', '2', 'change');
      await click('#hm-sort-recentRecords button[aria-label^=下移]');
      await click('#home-ed-quick');
      await click('#hm-sort-ws button[aria-label^=移除]');
      await click('#home-custom-save');
      await check(
        get(
          "homeColumns===3 && window.settingsUI.get().homeQuick[0]==='fav' && JSON.parse(localStorage.getItem('brs-settings-v1')).homeWidgetHeights.recentRecords===264 && document.querySelectorAll('#home-widgets .home-widget')[1].dataset.widget==='recentFavorites'",
        ),
        'save, reorder and storage',
      );
      await snap('custom');
      await click('#home-undo');
      await check(get("homeColumns===2 && window.settingsUI.get().homeQuick[0]==='ws'"), 'undo home layout');
      await click('#home-find');
      await check(
        "document.querySelectorAll('.function-finder-result').length===31 && document.activeElement.id==='function-finder-search'",
        '31 function routes and focus',
      );
      await snap('find');
      await click('#function-finder-tabs button:nth-child(2)');
      await check(
        "document.querySelectorAll('.function-finder-result').length===studioFunctionDirectory.entries.filter(e=>e.group==='檔案與收藏').length && document.querySelector('.function-finder-group').textContent==='檔案與收藏'",
        'function category',
      );
      await set('#function-finder-search', 'zzzzxxx');
      await click('.hn-nothing button');
      await key('Escape');
      await wait("!document.querySelector('#function-finder-dialog').open");
      await key('F1');
      await wait("document.querySelector('#user-guide-dialog').open");
      await check(
        "document.querySelectorAll('.guide-toc a').length===21 && document.querySelectorAll('.guide-chapter.hn-current').length===1",
        '21 chapters',
      );
      await snap('guide');
      await click('.hn-fold');
      await click('.guide-check-row input');
      await check("JSON.parse(localStorage.getItem('bfs-guide-checklist-v1')).length===1", 'checklist preference');
      await click('.hn-fold');
      await click('.hn-steps button:last-child');
      await check("document.querySelector('#guide-map').classList.contains('hn-current')", 'next chapter');
      await set('#user-guide-root input[type=search]', '首頁與快速找功能');
      await check("document.querySelectorAll('.guide-chapter:not([hidden])').length===1", 'print selection');
      const pdf = await c.printToPDF({ pageSize: 'A4' });
      test(pdf.length > 10000 && pdf.subarray(0, 4).toString() === '%PDF', 'print guide');
      await click('#user-guide-close');
      await click('#home-info');
      await check(
        "document.querySelector('#info-version').textContent==='v'+(" + JSON.stringify(app.getVersion()) + ')',
        'live version',
      );
      await snap('info');
      await set('#info-history-search', 'v1.0.0');
      await check(
        "document.querySelectorAll('#info-history-results article').length===1",
        'oldest release through search',
      );
      await set('#info-history-search', '');
      await click('#info-sort');
      await check(
        "document.querySelector('#info-history article button').textContent.startsWith('v1.0.0')",
        'reverse order',
      );
      await click('#info-expand');
      await check(
        "document.querySelectorAll('#info-history article button[aria-expanded=true]').length===" +
          require('../src/release-history').length,
        'expand all',
      );
      await click('#info-expand');
      await click('#info-show-safety');
      await check("document.querySelector('#info-safety').innerText.includes('SHA-256')", 'safety summary');
      await click('#info-close');
      await wait("document.querySelector('#home-page:not(.hidden)')");
      await click('#home-settings');
      await wait("document.querySelector('#settings-home-quick').getClientRects().length");
      await click('#settings-home-quick');
      await check("!document.querySelector('#home-quick-section').hidden", 'edit from settings');
      await key('Escape');
      await click('#settings-about');
      await click('#info-back-to-settings');
      await check(get("settingsTab==='home'"), 'return to selected settings');
      await js("window.favoritesUI.show('home')");
      await wait("document.querySelector('#home-page:not(.hidden)')");
      for (const [width, height, theme, density, fontSize] of [
        [1280, 720, 'dark', 'compact', '13'],
        [1024, 768, 'graphite', 'comfortable', '19'],
        [710, 720, 'light', 'standard', '15'],
      ]) {
        w.setSize(width, height);
        await js(
          'window.settingsUI.update(' + JSON.stringify({ theme, density, fontSize }) + ');window.homeUI.activate()',
        );
        await delay(200);
        await fit('#home-scroll,#home-widgets,.hm-body');
        await snap(theme);
      }
      await click('#home-customize');
      await fit('#home-custom-dialog,.hm-drawer,.hm-drawer-body');
      await snap('drawer');
      await click('#home-custom-cancel');
      await key('K', ['control']);
      await wait("document.querySelector('#function-finder-dialog').open");
      await set('#function-finder-search', '外觀與版面');
      await key('Enter');
      await wait(
        "document.querySelector('#settings-page.sc:not(.hidden)') && window.settingsUI.get().settingsTab==='appearance'",
      );
      test(true, 'Ctrl+K to selected settings');
      test(
        samples.every((f) => fs.existsSync(f)),
        'source files retained',
      );

      await js("window.favoritesUI.show('home')");
      await wait("document.querySelector('#home-page:not(.hidden)')");
      const draftCount = "window.desktopAPI.toolData('drafts').then(result=>result.rows.length)";
      const initialDrafts = await js(draftCount);
      await click('#home-new-draft');
      await wait(draftCount + '.then(count=>count===' + (initialDrafts + 1) + ')');
      let editor;
      for (let i = 0; i < 100 && !editor; i++) {
        editor = webContents
          .getAllWebContents()
          .find((wc) => wc.getURL().endsWith('draft-notes.html') && !wc.isLoadingMainFrame());
        if (!editor) await delay(100);
      }
      assert.ok(editor, 'standalone draft editor did not load');
      const draftId = await js("window.desktopAPI.toolData('drafts').then(result=>result.rows[0].id)");
      await wait(
        "typeof initializing !== 'undefined' && !initializing && db && !pendingSelection.length && !pendingSurface44 && doc?.id===" +
          JSON.stringify(draftId) +
          " && !!document.querySelector('#body .text')",
        editor,
      );
      // Wait for the queued selection and its native read before closing the isolated editor.
      await js('writeQueue.then(()=>true)', editor);
      await delay(350);
      test(
        (await js(draftCount)) === initialDrafts + 1 && (await js("saveStatus!=='error' && !conflict", editor)),
        'new draft created once in the isolated profile',
      );
      test(!errors.length, 'no renderer errors');
      fs.writeFileSync(dest + '.json', JSON.stringify({ version: app.getVersion(), scale, steps, errors }, null, 2));
      console.log('HOME_OK', steps);
      app.exit(0);
    } catch (e) {
      console.error(steps, e);
      await snap('error');
      app.exit(1);
    }
  });
});
setTimeout(() => app.exit(4), 150000);
require('../src/main');
