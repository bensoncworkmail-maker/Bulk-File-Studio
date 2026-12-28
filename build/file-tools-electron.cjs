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

// Isolated files and SQLite only. Disable the system tray and intercept native choosers.
require('../src/desktop-shell').DesktopShell.prototype.ensureTray = () => false;
const base = path.join(home, '客戶文件'),
  out = path.join(home, '歸檔');
fs.mkdirSync(base);
fs.mkdirSync(out);
const names = [
  '服務合約書.pdf',
  '專案報價單.xlsx',
  '客戶需求訪談.docx',
  '專案啟動簡報.pptx',
  '系統規格說明.pdf',
  '維護服務清單.xlsx',
  '驗收確認書.docx',
  '保密協議.pdf',
  '帳戶申請表.pdf',
  '教育訓練計畫.docx',
  '每週例會紀錄.docx',
  '時程追蹤表.xlsx',
  '需求確認會議.pdf',
  '進度報告.pptx',
  '會議簽到表.xlsx',
  '系統上線檢查表.pdf',
  '專案回顧.docx',
  '操作流程圖.png',
  '首頁設計稿.png',
  '品牌識別手冊.pdf',
  '形象照.jpg',
  '主視覺提案.pptx',
  '產品型錄.pdf',
  '原始素材.zip',
];
const files = names.map((n, i) => {
  const dir = i < 10 ? base : path.join(home, i < 17 ? '會議紀錄' : '設計素材');
  fs.mkdirSync(dir, { recursive: true });
  const f = path.join(dir, n);
  fs.writeFileSync(f, n);
  return f;
});
let choices = files;
dialog.showOpenDialog = async () => ({ canceled: false, filePaths: choices });
const errors = [];
app.on('web-contents-created', (_, c) => {
  c.on('console-message', (e) => {
    if (e.level === 'error' && /(index|tool-overlay)\.html$/.test(c.getURL()) && !/frame-ancestors/.test(e.message)) {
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
      const fill = async (id, value) =>
        js(
          '(()=>{const field=document.getElementById(' +
            JSON.stringify(id) +
            ');field.value=' +
            JSON.stringify(value) +
            ';field.dispatchEvent(new Event("input",{bubbles:true}))})()'
        );
      await js(
        "window.settingsUI.update({theme:'light',showSource:true,showRules:true,rulesWidth:'354'});window.favoritesUI.show('rename')"
      );
      await snap('empty');
      for (const id of ['ft-repair-tab', 'file-compare-rules-link', 'file-mode-rename']) {
        await click('#' + id);
        test(
          await js(
            "document.querySelectorAll('#file-tool-modes .ft-tab:not([hidden])').length===3 && document.querySelectorAll('#file-tool-modes .ft-tab[aria-pressed=true]').length===1 && $('" +
              id +
              "').getAttribute('aria-pressed')==='true'"
          ),
          'persistent modes: ' + id
        );
      }
      await click('#ft-filter-btn');
      await js("$('ft-filter').hidePopover()");
      await click('#btn-close-source');
      test(
        await js("!$('source-panel').getClientRects().length&&$('ft-source').getClientRects().length"),
        'respect collapsed source'
      );
      await click('#ft-source');
      await click('#rule-tab-name');
      await click('#rules-panel .toggle-track');
      test(await js("$('rule-number-enabled').checked"), 'numbering switch visible');
      await click('#rules-panel .toggle-track');
      await click('#btn-add-files');
      await wait('files.length===24&&!previewPending');
      await js(
        "selected=new Set(files.slice(0,12).map(norm));applyRules({...defaults,numberEnabled:true,numberWidth:2,numberPosition:'prefix'});enqueuePreview()"
      );
      await wait('latest.counts.ready===12&&!previewPending');
      await snap('rename');
      const splitFits = async (id) =>
        js(
          '(()=>{const b=$(' +
            JSON.stringify(id) +
            '),r=b.getBoundingClientRect(),p=b.parentElement.getBoundingClientRect();return Math.abs(r.width-36)<1&&p.right-r.right<2&&Math.abs(p.height-38)<1})()'
        );
      test(await splitFits('ft-add-options'), 'rename split arrow spans the full trailing area');
      await click('#ft-manage');
      test(
        await js(
          "$('ft-files').open&&$('ft-files').contains($('file-list'))&&!$('source-panel').contains($('file-list'))&&$('file-list').querySelectorAll('.ft-remove-source').length>0&&$('ft-files-summary').textContent.includes('已選 12')"
        ),
        'source manager replaces the nested sidebar list'
      );
      await snap('manage');
      const savedWidth = await js("$('ft-files').getBoundingClientRect().width-12");
      await js(
        "$('ft-files').querySelector('.dialog-size-grip').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true,cancelable:true}))"
      );
      await click('#ft-files-done');
      await click('#ft-manage');
      test(
        await js(
          "Math.abs($('ft-files').getBoundingClientRect().width-" +
            savedWidth +
            ")<1&&window.settingsUI.get().dialogSizes['ft-files'].width===" +
            Math.round(savedWidth)
        ),
        'keyboard resize persists after reopening source manager'
      );
      await click('#ft-files-done');
      await click('#ft-history');
      await wait("$('ft-inspector').open");
      test(
        await js(
          "$('ft-inspect-title').textContent==='最近一次操作'&&!$('ft-inspect-foot').querySelector('.ft-dialog-action')"
        ),
        'no restore without a previous operation'
      );
      await snap('history');
      await click('#ft-inspect-close');
      await click('#ft-add-options');
      await snap('add');
      const recursive = await js("$('recursive').checked");
      test(
        await js(
          "$('ft-menu').querySelectorAll('strong').length>=3&&$('ft-menu').querySelector('button[aria-pressed]').getAttribute('aria-pressed')===String($('recursive').checked)"
        ),
        'add menu groups sources and shares recursion'
      );
      await click('#ft-menu button[aria-pressed]');
      assert.notEqual(await js("$('recursive').checked"), recursive);
      await click('#ft-add-options');
      await click('#ft-menu button[aria-pressed]');
      assert.equal(await js("$('recursive').checked"), recursive);
      const key = async (k) =>
        js(
          'document.activeElement.dispatchEvent(new KeyboardEvent("keydown",{bubbles:true,cancelable:true,key:' +
            JSON.stringify(k) +
            '}))'
        );
      await click('#ft-add-options');
      await key('ArrowDown');
      assert.ok(await js("document.activeElement===$('ft-menu').querySelectorAll('button:not(:disabled)')[1]"));
      await key('Escape');
      test(
        await js(
          "document.activeElement===$('ft-add-options')&&$('ft-add-options').getAttribute('aria-expanded')==='false'"
        ),
        'keyboard menu navigation and focus return'
      );
      await click('#ft-filter-btn');
      await js("$('ft-ext').value='pdf';$('ft-ext').dispatchEvent(new Event('change'));$('ft-filter').hidePopover()");
      await click('#ft-manage');
      test(
        await js("$('ft-filter-count').textContent==='1'&&!$('ft-filter-count').hidden&&!$('ft-show-all').hidden"),
        'active filter count and reset in source manager'
      );
      await click('#ft-show-all');
      await click('#ft-files-x');
      test(await js("selected.size===12&&$('ft-filter-count').hidden"), 'clearing filters preserves selection');
      await fill('rule-name-template', '{name}-{n}');
      await wait("!previewPending&&latest.counts.ready===12&&!$('ft-number-warning').hidden");
      await snap('number');
      await click('#btn-run');
      test(
        await js(
          "$('modal-description').textContent.includes('額外編號')&&$('ft-plan').querySelectorAll('tbody tr').length===12"
        ),
        'double numbering remains explicit at confirmation'
      );
      await click('#ft-confirm-x');
      await click('#rules-panel .toggle-track');
      test(
        await js(
          "!$('rule-number-width').disabled&&$('rule-number-position').disabled&&$('ft-number-warning').hidden&&!$('ft-format-number').hidden"
        ),
        'template numbering retains its independent options'
      );
      await fill('rule-name-template', '');
      await click('#rules-panel .toggle-track');
      await wait('!previewPending&&latest.counts.ready===12');
      await js(
        "document.querySelector('#rename-workspace .ft-density').value='full';document.querySelector('#rename-workspace .ft-density').dispatchEvent(new Event('change'))"
      );
      test(
        await js("document.documentElement.dataset.ftDensity==='full'&&$('ft-list-density').value==='full'"),
        'shared density'
      );
      await js("$('ft-list-density').value='normal';$('ft-list-density').dispatchEvent(new Event('change'))");
      await click('#rules-panel .toggle-track');
      await fill('rule-name-template', '同名');
      await wait('!previewPending&&latest.counts.error>0');
      test(await js("$('btn-run').disabled&&!$('ft-block').hidden"), 'conflicts block entire batch');
      await snap('conflict');
      await fill('rule-name-template', '');
      await click('#rules-panel .toggle-track');
      await wait('!previewPending&&latest.counts.ready===12');
      const resize = async (x, y) => {
        w.setSize(x, y);
        await delay(200);
      };
      const fits = async (sel) =>
        js(
          'Array.from(document.querySelectorAll(' +
            JSON.stringify(sel) +
            ')).filter(a=>a.getClientRects().length).every(a=>a.scrollWidth<=a.clientWidth+3)'
        );
      await click('#ft-filter-btn');
      await snap('filter');
      await js("$('ft-filter').hidePopover()");
      await click('#ft-detail');
      test(await js("!$('rules-panel').getClientRects().length"), 'collapse naming inspector');
      await click('#ft-detail');
      await click('#ft-max');
      await snap('large');
      await click('#ft-max');
      await js("window.settingsUI.update({showPaths:false,theme:'dark',filePanelSide:'rules-left'})");
      await resize(1280, 800);
      await snap('dark');
      test(
        await js(
          "$('rules-panel').getBoundingClientRect().left<$('ft-main').lastElementChild.getBoundingClientRect().left"
        ),
        'reversible panel position'
      );
      await js("window.settingsUI.update({theme:'graphite',filePanelSide:'source-left'})");
      await resize(1024, 720);
      await snap('narrow');
      test(
        await fits('#rename-intro,#file-tool-modes,#rename-footer,.preview-panel .ft-heading'),
        'compact search and footer'
      );
      await click('#ft-source');
      await snap('drawer');
      await click('#btn-close-source');
      await resize(1440, 900);
      await js("window.settingsUI.update({theme:'light',showSource:true})");
      await click('#file-compare-rules-link');
      await wait("!document.getElementById('rule-new').disabled");
      await snap('rules');
      await fill('rule-name', '客戶文件歸檔');
      await fill('rule-extensions', 'pdf');
      await fill('organize-prefix', '已核對_');
      await fill('rule-tags', '客戶, 文件');
      await click('#ft-rule-save');
      await wait("!!document.getElementById('rule-id').value");
      await click('#ft-rule-files');
      await click('#rule-preview');
      await snap('preview');
      test(await splitFits('ft-rule-choices'), 'rules split arrow spans the full trailing area');
      await fill('rules-master-query', '沒有這個規則');
      await wait("$('rule-list').textContent.includes('沒有符合')");
      await fill('rules-master-query', '客戶');
      await wait("!!$('rule-list').querySelector('[aria-current=true]')");
      test(
        await js(
          "$('ft-rule-nav').querySelectorAll('[aria-pressed=true]').length===1&&$('rule-list').querySelector('small').textContent.includes('pdf')"
        ),
        'saved rule, summary, empty search and active scope stay distinct'
      );
      await fill('rules-master-query', '');
      await click('#ft-rule-choices');
      await snap('rule-menu');
      await key('Escape');
      await click('#ft-more');
      await snap('menu');
      await click('#ft-menu button:first-child');
      await snap('repair');

      const items = files.slice(0, 3);
      for (const n of items.slice(0, 2)) fs.copyFileSync(n, path.join(out, path.basename(n)));
      await js('window.favoritesAPI.add(' + JSON.stringify(items) + ')');
      await fill('repair-from', base);
      await fill('repair-to', out);
      await click('#ft-repair-start');
      await wait("document.querySelectorAll('#repair-list .ft-link').length===3");
      test(
        await js(
          "!document.querySelector('#repair-list input:checked')&&$('repair-apply').disabled&&document.querySelectorAll('#repair-list input:disabled').length===1"
        ),
        'explicit selection and missing destination blocked'
      );
      await click('#repair-list input:not(:disabled)');
      await click('#repair-list button');
      await snap('partial');
      await click('#ft-link-close');
      await click('#repair-swap');
      test(
        await js("$('repair-list').childElementCount===0&&$('repair-apply').disabled"),
        'changed roots invalidate preview'
      );
      await click('#repair-swap');
      await click('#ft-repair-start');
      await click('#repair-list input:not(:disabled)');
      let confirms = 0;
      dialog.showMessageBox = async () => ({ response: ++confirms === 1 ? 1 : 0 });
      await click('#repair-apply');
      test(
        confirms === 1 && (await js('window.favoritesAPI.list()')).items.every((a) => items.includes(a.path)),
        'cancel native repair'
      );
      await click('#repair-apply');
      const verified = (await js('window.favoritesAPI.list()')).items;
      test(
        confirms === 2 &&
          verified.filter((a) => items.includes(a.path)).length === 2 &&
          items.every((x) => fs.existsSync(x)),
        'partial link update leaves real files intact'
      );
      await click('#file-compare-rules-link');
      await wait("!$('rule-rename').disabled");
      await click('#ft-rule-manage');
      await snap('sources');
      await click('#ft-source-close');
      await click('#ft-compare');
      await snap('conditions');
      await click('.ft-compare-source>.organize-toolbar button');
      await wait("document.querySelectorAll('.ft-compare-list button').length>0");
      await click('.ft-compare-list button');
      await snap('explain');
      test(await js("!!document.querySelector('.ft-compare-inspect details')"), 'comparison explanation');
      await click('.ft-compare-source>button');
      await wait("!$('rule-rename').disabled");
      await fill('rule-result-query', '合約');
      await click('#rule-rename');
      await snap('delivery');
      test(
        await js(
          "(()=>{const d=$('ft-inspector'),f=$('ft-inspect-foot'),a=f.firstElementChild,b=f.lastElementChild;return a.getBoundingClientRect().left<b.getBoundingClientRect().left&&getComputedStyle(a).backgroundColor!==getComputedStyle(b).backgroundColor&&d.getBoundingClientRect().bottom-f.getBoundingClientRect().bottom<3})()"
        ),
        'cancel stays secondary and actions remain at the bottom'
      );
      test(
        await js("$('ft-inspector').open&&$('ft-inspect-body').textContent.includes('篩選結果以外')"),
        'handoff lists non-visible selection'
      );
      await click('#ft-inspect-foot button:first-of-type');
      test(await js('files.length===24&&selected.size===12'), 'cancel preserves working set');
      await click('#rule-rename');
      await click('#ft-inspect-foot .ft-dialog-action');
      await wait('files.length===8&&!previewPending&&latest.counts.ready===8');
      test(
        (await js("getRules().prefix==='已核對_'&&selected.size===8")) && files.every((f) => fs.existsSync(f)),
        'handoff applies only the proposed prefix to a separate list'
      );
      await snap('received');
      await click('#btn-run');
      await snap('confirm');
      test(
        await js(
          "$('ft-plan').querySelectorAll('.ft-folder-plan').length===3&&$('ft-plan').querySelectorAll('tbody tr').length===8&&$('ft-plan').querySelectorAll('mark').length>=8"
        ),
        'confirmation groups eight changes under three source folders'
      );
      await click('#btn-cancel');
      await click('#ft-revert');
      await wait('files.length===24&&!previewPending&&latest.counts.ready===12');
      test(await js('getRules().numberEnabled&&selected.size===12'), 'restore working list and draft');
      await click('#file-compare-rules-link');
      await wait("!$('rule-rename').disabled");
      test(
        await js("$('rule-result-query').value==='合約'&&$('ft-rule-selected').textContent.includes('8')"),
        're-preview preserves query and checked items'
      );
      await fill('rule-result-query', '');
      await click('#rule-open-conditions');
      await snap('advanced');
      test(
        await js(
          "document.querySelector('.organize-preview-card').getBoundingClientRect().right<=document.querySelector('.organize-editor').getBoundingClientRect().left"
        ),
        'advanced editor avoids list overlap'
      );
      await click('#ft-rule-reset');
      await click('#rule-preview');
      await wait("!$('rule-rename').disabled");
      await click('#rule-move');
      await snap('move');
      await click('#btn-move-cancel');
      await click('#file-mode-rename');
      await wait('!previewPending');
      await click('#btn-run');
      await click('#btn-confirm');
      await wait("!busy&&!$('btn-undo').disabled");
      test(files.filter((f) => !fs.existsSync(f)).length === 12, 'actual batch rename');
      await click('#btn-undo');
      await click('#btn-confirm');
      await wait('!busy&&!previewPending');
      test(
        files.every((f) => fs.readFileSync(f, 'utf8') === path.basename(f)),
        'undo verifies originals'
      );
      await fill('search', '保密協議');
      await click('#check-all');
      await wait('selected.size===1&&!previewPending');
      const target = path.join(home, 'moved');
      fs.mkdirSync(target);
      choices = [target];
      await click('#file-mode-move');
      await click('#ft-menu button:first-child');
      await click('#btn-move-target');
      await wait("!$('btn-move-confirm').disabled");
      await snap('moveplan');
      test(
        await js(
          "$('move-dialog').getBoundingClientRect().right-$('btn-move-confirm').getBoundingClientRect().right>=18"
        ),
        'move confirmation clears the resize handle'
      );
      await click('#btn-move-confirm');
      await wait("!$('move-dialog').open&&!$('btn-undo').disabled");
      test(fs.existsSync(path.join(target, '保密協議.pdf')), 'move selected only');
      await click('#btn-undo');
      await click('#btn-confirm');
      await wait('!busy&&!previewPending');
      test(files.every((f) => fs.existsSync(f)) && fs.readdirSync(target).length === 0, 'undo move');
      await fill('search', '');
      const extra = Array.from({ length: 76 }, (_, i) => {
        const f = path.join(home, '月報-' + String(i + 1).padStart(2, '0') + (i < 4 ? '.pdf' : '.txt'));
        fs.writeFileSync(f, 'sample');
        return f;
      });
      choices = extra;
      await click('#btn-add-files');
      await wait('files.length===100&&!previewPending');
      await click('#ft-list-options');
      await click('#ft-menu button:nth-of-type(5)');
      await wait('selected.size===0&&!previewPending');
      await fill('search', '.pdf');
      await click('#check-all');
      await wait('selected.size===12&&!previewPending');
      for (let i = 0; i < 4; i++) await click('#preview-body tr[aria-selected=true] input');
      await wait('selected.size===8&&!previewPending');
      await snap('scope');
      await click('#file-compare-rules-link');
      await wait("!$('rule-clear-sources').disabled");
      await click('#ft-rule-manage');
      await click('#rule-clear-sources');
      await click('#ft-source-close');
      await click('#file-mode-rename');
      await click('#ft-send');
      await click('#rule-preview');
      await wait("!$('rule-rename').disabled");
      test(
        await js(
          "window.productivityUI.ruleSources().paths.length===8&&$('ft-rule-count').textContent==='8'&&files.length===100"
        ),
        '100 files → 12 PDFs → only 8 selected handed off'
      );
      await resize(1100, 720);
      await snap('tight');
      test(await fits('#rule-result-controls,#file-tool-modes,.ft-org-foot'), 'narrow rule actions');
      await resize(1440, 900);
      await click('#rule-rename');
      await click('#ft-inspect-foot button:first-of-type');
      await click('#file-mode-rename');
      test(
        await js("files.length===100&&selected.size===8&&$('search').value==='.pdf'"),
        'cancel leaves filter and selection intact'
      );
      await fill('search', '');
      await click('#ft-verify');
      test(
        await js(
          "!!$('settings-rename-verification').getClientRects().length && document.activeElement.id==='settings-rename-verification' && !document.documentElement.dataset.ftView"
        ),
        'verification opens its own setting and releases the file shortcuts'
      );
      await snap('settings');
      await js("window.favoritesUI.show('rename')");
      await click('#source-panel [data-ft-action=settings]');
      test(
        await js("!!$('ft-list-density').getClientRects().length && document.activeElement.id==='ft-list-density'"),
        'general file settings open the preview controls'
      );
      await js("window.favoritesUI.show('rules')");
      await wait("document.documentElement.dataset.ftView==='rules'&&window.fileTools.preferredPage()==='rules'");
      await js("window.favoritesUI.show('favorites');$('tab-rename').click()");
      await wait("document.documentElement.dataset.ftView==='rules'");
      test(
        await js(
          "$('tab-rules').hidden&&$('tab-repair').hidden&&$('tab-rename').getAttribute('aria-current')==='page'&&JSON.parse(localStorage.getItem('bfs-file-tools-layout-v1')).lastTab==='rules'"
        ),
        'general menu restores last subtab without a duplicate command'
      );
      await js("window.favoritesUI.show('rename')");
      await wait("document.documentElement.dataset.ftView==='rename'");
      test(
        await js("window.fileTools.preferredPage()==='rename'&&files.length===100&&selected.size===8"),
        'explicit rename route overrides the preference and preserves sources'
      );
      await click('#ft-manage');
      await click('#file-list .ft-remove-source');
      await wait('files.length===99&&!previewPending');
      test(
        files.every((f) => fs.existsSync(f)),
        'removing a source only changes the working list'
      );
      await click('#ft-files-done');

      test(errors.length === 0, 'renderer diagnostics');
      fs.writeFileSync(dest + '.json', JSON.stringify({ version: app.getVersion(), scale, steps, errors }, null, 2));
      app.exit(0);
    } catch (e) {
      console.error(steps, e);
      await snap('error');

      app.exit(1);
    }
  });
});
setTimeout(() => app.exit(4), 95000);
require('../src/main');
