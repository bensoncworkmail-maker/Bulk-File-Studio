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

// Disposable SQLite workspace and reminder schedules. Never change the user's tray, files or global shortcuts.
require('../src/desktop-shell').DesktopShell.prototype.ensureTray = () => false;
const db = new (require('../src/notes-store').NotesStore)(path.join(home, 'workspace.sqlite'));
const [master, , documents, logs, contracts] = db.addTemplate().document.sheets;
const save = (s, title, values, notes = '') =>
  db.saveRecord({ sheetId: s.id, title, values, notes, tags: [], fileLinks: [] }).result.id;
const customers = ['青沐製作', '森嶼設計', '遠景科技', '晴川建設', '和煦文創', '山海出版', '拾光劇場', '安禾國際'];
const ids = customers.map((name, i) =>
  save(
    master,
    name,
    { [master.fields[1].id]: ['合作中', '待跟進', '已結束', ''][i % 4] },
    i % 2 ? '確認下一季預算與合作範圍。' : '設計提案已送出，待確認交付日期。'
  )
);
const now = new Date(),
  month = now.toLocaleDateString('sv-SE').slice(0, 7);
for (const [i, name] of [
  '年度維護合約',
  '季度設計提案',
  '服務報價單',
  '產品型錄交付',
  '每月進度回顧',
  '專案驗收',
  '通路企劃',
  '系統測試',
  '付款條款確認',
  '攝影素材整理',
  '設計稿交付',
  '品牌授權協議',
  '封面打樣',
  '編輯會議',
  '合約續約',
  '報價單定稿'
].entries()) {
  const sheet = [contracts, documents, logs][i % 3];
  const dt = month + '-' + String(i >= 13 ? now.getDate() : 1 + i * 2).padStart(2, '0');
  save(
    sheet,
    name,
    { [sheet.fields[0].id]: [ids[i % ids.length]], [sheet.fields[1 + (sheet === documents ? 3 : 0)].id]: dt },
    '確認費用與交付時間，完成後通知客戶。'
  );
}
db.close();
let mini;
const errors = [];
app.on('web-contents-created', (_, c) => {
  c.on('console-message', (e) => {
    if (e.level === 'error' && /(index|tool-overlay)\.html$/.test(c.getURL()) && !/frame-ancestors/.test(e.message)) {
      errors.push(e.message);
      console.error(e.message, e.lineNumber);
    }
  });
  c.once('did-finish-load', async () => {
    if (c.getURL().endsWith('tool-overlay.html')) mini = c;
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
      await js("window.favoritesUI.show('planning')");
      await wait("!!document.querySelector('#planning-page:not(.hidden) .productivity-day')");
      test(await js("document.querySelectorAll('.productivity-day').length>=28"), 'monthly grid');
      await snap('dark');
      await js("document.documentElement.dataset.theme='light'");
      await snap('calendar');
      const scale = await js('window.devicePixelRatio');
      await js(
        "document.querySelector('.cp-grip').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true}))"
      );
      test(
        await js("JSON.parse(localStorage.getItem('bfs-planning-layout-v1')).width>280"),
        'separator keyboard sizing'
      );
      await js("document.querySelector('.cp-grip').dispatchEvent(new MouseEvent('dblclick'))");
      test(await js("JSON.parse(localStorage.getItem('bfs-planning-layout-v1')).width===0"), 'separator reset');
      await click('#planning-month-next');
      await click('#planning-month-today');
      test(
        await js(
          "document.querySelector('.productivity-day[aria-current=date]').getAttribute('aria-pressed')==='true'"
        ),
        'return to today'
      );
      await click('.productivity-day[aria-current=date]');
      test(await js("document.querySelectorAll('.cp-entry').length>=3"), 'daily details');
      await click('.cp-entry button[aria-expanded=false]');
      test(
        await js("!!document.querySelector('.cp-entry[data-open=true] .cp-open-record')"),
        'expand without opening workspace'
      );
      await snap('daily');
      await click('.cp-entry[data-open=true] button[aria-expanded=true]');
      test(await js("!document.querySelector('.cp-entry .cp-detail')"), 'collapse the selected agenda entry');
      await click('#planning-list-mode');
      await wait("!!document.querySelector('.cp-list-item')");
      await js(
        "(()=>{const q=document.getElementById('planning-query');q.value='報價單定稿';q.dispatchEvent(new Event('input'))})()"
      );
      await wait("document.querySelectorAll('.cp-list-item').length===1");
      test(true, 'list search');
      await snap('list');
      await click('#planning-board-mode');
      await snap('board');
      await wait("document.querySelectorAll('.productivity-board-card').length===8");
      const update = await js(
        "(()=>{const c=document.querySelector('.productivity-board-card'),s=c.querySelector('select'),before=s.value;s.value=before==='合作中'?'待跟進':'合作中';s.dispatchEvent(new Event('change'));return [c.dataset.record,before,s.value]})()"
      );
      const readState =
        'document.querySelector(\'.productivity-board-card[data-record="' + update[0] + '"] select\')?.value';
      await wait("!document.getElementById('cp-undo').hidden");
      test((await js(readState)) !== update[1], 'real board IPC');
      await click('#cp-undo');
      await wait(readState + '===' + JSON.stringify(update[1]));
      test(true, 'board undo');
      await click('#planning-calendar-mode');
      test(
        await js("document.querySelector('#planning-query').value==='報價單定稿'"),
        'calendar retained search after board'
      );
      await js(
        "(()=>{const q=document.getElementById('planning-query');q.value='';q.dispatchEvent(new Event('input'))})()"
      );
      await click('#cp-add');
      await wait("document.querySelector('#record-reminders-dialog').open");
      test(
        await js(
          "!document.querySelector('#record-reminder-record').value && !document.querySelector('#cr-preview').open && !document.querySelector('.cr-grid aside').offsetWidth"
        ),
        'new reminder is unassigned and single column'
      );
      await click('.cr-save .btn-primary');
      test(
        await js("document.querySelector('#record-reminder-search').getAttribute('aria-invalid')==='true'"),
        'reject missing target'
      );
      await js(
        "(()=>{const q=document.getElementById('record-reminder-search');q.value='報價單定稿';q.dispatchEvent(new Event('input',{bubbles:true}));})()"
      );
      await wait("document.querySelectorAll('#cr-choices [role=option]').length===1");
      await snap('pick');
      await js(
        "(()=>{const q=document.getElementById('record-reminder-search');for(const key of ['ArrowDown','Enter'])q.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}));})()"
      );
      test(
        await js(
          "!!document.getElementById('record-reminder-record').value && document.getElementById('cr-choices').hidden"
        ),
        'choose a record with the keyboard'
      );
      await js(
        "(()=>{const m=document.querySelector('#record-reminder-message');m.value='請確認報價單和交付日期。';m.dispatchEvent(new Event('input'));})()"
      );
      await snap('editor');
      w.setMinimumSize(640, 480);
      w.setSize(760, 560);
      await snap('editor-small');
      test(
        await js(
          "document.querySelector('.cr-save').getBoundingClientRect().bottom<=innerHeight && document.getElementById('record-reminder-editor').clientHeight>120"
        ),
        'compact composer remains visible'
      );
      w.setSize(1440, 900);
      await delay(150);
      await click('#cr-preview summary');
      await js("document.getElementById('cr-preview').scrollIntoView({block:'nearest'})");
      await snap('preview');
      test(
        await js(
          "document.getElementById('cr-preview').getBoundingClientRect().bottom<=document.querySelector('.cr-save').getBoundingClientRect().top+1"
        ),
        'preview clear of footer'
      );
      await click('.cr-save .btn-primary');
      await wait("!document.getElementById('record-reminders-dialog').open");
      await click('#cp-reminders');
      await wait("!!document.querySelector('.cr-row')&&!document.querySelector('#record-reminder-editor').open");
      test(
        await js(
          "document.querySelector('.cr-row').offsetHeight<140&&document.querySelector('#record-reminders-close svg')!==null"
        ),
        'compact reminder list and actions'
      );
      await snap('reminders');
      await click('#record-reminders-add');
      await click('#cr-back');
      test(
        await js(
          "document.getElementById('record-reminders-dialog').open&&!!document.querySelector('.cr-row').offsetHeight"
        ),
        'return to schedule manager'
      );
      await click('#cr-detail .cr-bottom button');
      await snap('edit');
      await click('#cr-back');
      await click('.cr-tools .cp-button');
      await wait("document.getElementById('record-reminder-status').textContent.includes('延後')");
      test(true, 'reminder save and snooze');
      await click('#record-reminders-close');
      await click('#planning-calendar-mode');
      const scheduled = await js(
        "window.remindersAPI.list().then(data=>new Date(data.items[0].at).toLocaleDateString('sv-SE').slice(0,7))"
      );
      if (scheduled !== month) await click('#planning-month-next');
      await wait("!!document.querySelector('[data-event-kind=reminder].planning-day-preview')");
      await click('.planning-day-preview[data-event-kind=reminder]');
      test(
        await js("!!document.querySelector('.cp-entry[data-open=true] .cp-actions')"),
        'quick actions on selected reminder'
      );
      await snap('selected');
      test(await js("!document.getElementById('planning-overlay').offsetWidth"), 'secondary floating calendar entry');
      await click('#cp-more');
      await snap('more');
      await click('#planning-overlay');
      for (let i = 0; !mini && i < 55; i++) await delay(100);
      test(!!mini, 'floating window');
      await js("document.documentElement.dataset.theme='light'", mini);
      const small = BrowserWindow.fromWebContents(mini);
      small.setSize(450, 660);
      await wait("document.querySelectorAll('.cf-grid button').length>=28", mini);
      await snap('float', mini);
      await click('.cf-row .cp-icon', mini);
      test(await js("!!document.querySelector('.cf-summary:not([hidden])')", mini), 'inline floating details');
      small.setSize(320, 480);
      await snap('compact', mini);
      test(
        await js(
          "document.documentElement.scrollWidth<=innerWidth&&document.querySelector('.cf').scrollWidth<=innerWidth",
          mini
        ),
        'compact width'
      );
      small.setSize(450, 660);
      await click('.cf-tabs [data-mode=board]', mini);
      await wait("document.querySelectorAll('.cf-controls select').length===3", mini);
      await snap('floatboard', mini);
      await click('.cf-tabs [data-mode=list]', mini);
      await wait("!!document.querySelector('.cf-row')", mini);
      await click('.cf-footer button', mini);
      await wait("!!document.querySelector('.cp-list-item')");
      test(true, 'floating list to main');
      await click('#planning-calendar-mode');
      await click('#cp-filter');
      await snap('filter');
      await js("document.getElementById('planning-options-dialog').close()");
      await click('#cp-display');
      await snap('display');
      test(
        await js(
          "document.getElementById('cp-view').matches(':popover-open')&&!document.querySelector('dialog[open]')"
        ),
        'non-modal display options'
      );
      const changeOption = async (id, value) =>
        js(
          '(()=>{const el=document.getElementById(' +
            JSON.stringify(id) +
            ');el.value=' +
            JSON.stringify(value) +
            ";el.dispatchEvent(new Event('change'));})()"
        );
      for (const density of ['compact', 'roomy', 'normal']) {
        await changeOption('cp-density', density);
        test(
          await js("document.querySelector('#planning-page').dataset.density===" + JSON.stringify(density)),
          'density ' + density
        );
      }
      await changeOption('cp-colors', 'sheet');
      await click('#cp-master');
      await wait("document.documentElement.dataset.planningDayShowMaster==='true'");
      test(
        await js("JSON.parse(localStorage.getItem('bfs-planning-layout-v1')).colors==='sheet'"),
        'saved calendar colours'
      );
      await click('#cp-agenda');
      await wait("document.querySelector('.planning-agenda').hidden && !document.getElementById('cp-agenda').disabled");
      await click('#cp-agenda');
      await wait("!document.querySelector('.planning-agenda').hidden");
      await click('#cp-count');
      await wait(
        "!document.querySelector('.planning-day-heading .cp-num')&&!document.getElementById('cp-count').disabled"
      );
      await click('#cp-count');
      await wait("!!document.querySelector('.planning-day-heading .cp-num')");
      await click('#cp-display');
      await snap('grouped');
      test(
        await js(
          "!!document.querySelector('.planning-day-master') && getComputedStyle(document.querySelector('.planning-day-master')).display!=='none'"
        ),
        'master labels in calendar'
      );
      test(await js("document.getElementById('cp-view').getClientRects().length===0"), 'light dismiss view menu');
      w.setSize(1100, 740);
      await snap('medium');
      w.setMinimumSize(640, 480);
      w.setSize(760, 630);
      await snap('narrow');
      await click('.productivity-day[aria-current=date]');
      test(await js("document.getElementById('planning-day-dialog').open"), 'narrow details');
      await snap('dialog');
      await js(
        "document.getElementById('planning-day-dialog').close();document.documentElement.dataset.theme='graphite'"
      );
      w.setSize(1440, 900);
      await snap('graphite');
      await click('#planning-settings');
      await wait("!document.getElementById('settings-panel-planning').hidden");
      await snap('settings');
      await js(
        "(()=>{const mode=document.querySelector('#calendar-scope-mode');mode.value='selected';mode.dispatchEvent(new Event('change',{bubbles:true}))})()"
      );
      await wait("document.querySelectorAll('#calendar-scope-tables input').length>=5");
      await click('#cp-scope-all');
      test(
        await js("document.querySelectorAll('#calendar-scope-tables input:checked').length===5"),
        'select eligible tables'
      );
      await click('#cp-scope-clear');
      test(
        await js("!document.querySelectorAll('#calendar-scope-tables input:checked').length"),
        'clear scope without fallback'
      );
      await click('#calendar-scope-save');
      await wait("document.querySelector('#calendar-scope-status').textContent.includes('已儲存')");
      await snap('scope');
      await js("window.settingsUI.openCategory('reminders')");
      await wait("!document.getElementById('settings-panel-reminders').hidden");
      await snap('notification-settings');
      test(true, 'settings routes');
      test(errors.length === 0, 'renderer diagnostics');
      fs.writeFileSync(dest + '.json', JSON.stringify({ version: app.getVersion(), scale, steps, errors }, null, 2));
      app.exit(0);
    } catch (e) {
      console.error(steps, e);
      await snap('error');
      if (mini && !mini.isDestroyed()) await snap('ferror', mini);
      app.exit(1);
    }
  });
});
setTimeout(() => app.exit(4), 45000);
require('../src/main');
