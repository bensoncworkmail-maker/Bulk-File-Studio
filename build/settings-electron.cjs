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
      test(await js('window.studioSettingsCatalog.groups.length===18'), '18 categories');
      await js("window.settingsUI.update({theme:'light',density:'standard'}); window.settingsUI.openCategory('data')");
      await wait(
        "document.querySelector('#settings-page.sc:not(.hidden)') && document.querySelector('#sb-time').textContent!=='正在讀取…'"
      );
      await snap('empty');
      await click('#sc-create');
      await click('#backup-create');
      await wait("document.querySelector('#backup-list .sb-row')");
      await wait("document.querySelector('#sb-details .sb-grid')");
      await snap('backup');
      test(await js("document.querySelector('#sb-details').innerText.includes('手動備份')"), 'real local summary');
      await click('#sb-preview');
      await wait("document.querySelector('#sb-restore[open] .sb-diff')");
      await snap('preview');
      await click('#backup-trial-preview');
      await wait("!!document.querySelector('#sb-test-result').textContent");
      await click('#backup-restore');
      test(nativeConfirmations.length > 0, 'native restore confirmation intercepted');
      await click('#backup-cancel');
      await wait("!document.querySelector('#sb-restore').open");
      await click('#sb-pin');
      await click('#sb-expand');
      test(await js("!!document.querySelector('#sb-enlarged[open] #sb-inspector')"), 'enlarged inspector');
      await click('#sb-expand');
      await click('#sb-pin');
      await click('#sb-toggle');
      await click('#sb-toggle');
      await click('#backup-select-all');
      await click('#backup-delete-selected');
      test(
        (await js("!!document.querySelector('#backup-list .sb-row')")) && nativeConfirmations.length >= 2,
        'cancel delete keeps backup'
      );
      await click('#sb-clear');
      await click('#sb-edit');
      await snap('schedule');
      await click('#sb-schedule footer button');
      await click('#sb-filter');
      await click('.sc-menu button:nth-child(4)');
      test(await js("document.querySelector('#sb-count').textContent==='0'"), 'size filter');
      await click('#backup-list button');
      await click('#sb-sort');
      await click('.sc-menu button:nth-child(2)');
      await js(
        "document.getElementById('sb-grip').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true}))"
      );
      test(await js("document.getElementById('sb-grip').getAttribute('aria-valuenow')==='364'"), 'keyboard resize');
      await click('#sc-create');
      await click('#backup-include-history');
      await click('#backup-create');
      await wait("document.querySelectorAll('.sb-row:not(.sb-head)').length===2");
      await click('#backup-select-all');
      test(
        await js("document.getElementById('backup-selection-count').textContent.includes('2 份')"),
        'batch selection'
      );
      await click('#sb-clear');
      await click('#sb-filter');
      await click('.sc-menu button[aria-label="手動備份"]');
      await wait("document.querySelector('#sb-filter').title==='手動備份'");
      test(await js("document.querySelector('#sb-count').textContent==='2'"), 'classify real backup labels on demand');
      await click('#sb-filter');
      await click('.sc-menu button:first-child');
      await click('#sc-tab-data-1');
      await snap('diagnostics');
      await click('#sc-tab-data-2');
      await click('#sc-reset-data');
      test(
        await js("document.querySelector('#settings-reset-title').textContent.includes('資料與備份')"),
        'category reset scope'
      );
      await click('#btn-settings-reset-cancel');
      await click('#btn-settings-reset');
      await snap('reset');
      await click('#btn-settings-reset-cancel');
      await click('#settings-tab-appearance');
      await snap('appearance');
      await click('#sc-tab-appearance-3');
      await snap('reading');
      await click('.settings-heading > .sc-icon');
      test(await js("document.querySelector('#settings-page').classList.contains('sc-fold')"), 'collapsed sidebar');
      await js("window.dispatchEvent(new KeyboardEvent('keydown',{key:'f',ctrlKey:true,cancelable:true}))");
      test(await js("document.activeElement.id==='settings-query'"), 'find reopens sidebar');
      await click('#settings-tab-sharing');
      await click('.sc-tabs button:nth-child(2)');
      await snap('sharing');
      await click('.sc-sources .sc-plain[title="管理共享來源"]');
      await wait("document.querySelector('#notes-share-dialog').open");
      await snap('manage');
      await click('#notes-share-close');
      await click('.settings-section-head .sc-main');
      await wait("document.querySelector('#notes-transfer-dialog').open");
      await snap('import');
      await click('#notes-transfer-cancel');
      await click('#sc-tab-sharing-0');
      await snap('defaults');
      await js(
        `(()=>{const q=document.getElementById('settings-query');q.focus();q.value='定時備份';q.dispatchEvent(new Event('input'));})()`
      );
      await snap('results');
      await js(
        "document.getElementById('settings-query').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}))"
      );
      await wait("document.querySelector('#sb-schedule').open");
      await click('#sb-schedule footer button');
      test(true, 'search opens matching inner page and schedule');
      await click('#settings-tab-planning');
      await wait("!document.getElementById('calendar-scope-save').disabled");
      await click('#calendar-scope-standalone');
      await click('#settings-tab-home');
      await click('.sc-pending');
      await click('.sc-menu button');
      test(
        await js("document.getElementById('calendar-scope-save').getClientRects().length>0"),
        'pending edits link to original form'
      );
      await click('#calendar-scope-save');
      await wait("document.querySelector('.sc-pending').hidden");
      const visitAll = async () => {
        const report = await js(`(async()=>{
          const problems=[],names=[];
          const step=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
          for(const t of document.querySelectorAll('.settings-tabs [role=tab]')){
           t.click();await step();
           if(t.getAttribute('aria-selected')!=='true')problems.push(t.id+' not selected');
           for(const sub of [...document.querySelectorAll('.sc-tabs button')]){
            sub.click();await step();
            const card=document.getElementById(sub.getAttribute('aria-controls')), panels=document.getElementById('settings-panels');
            names.push(sub.id);
            if(!card.getClientRects().length||getComputedStyle(card).display==='none')problems.push(sub.id+' hidden');
            if(panels.scrollWidth>panels.clientWidth+2)problems.push(sub.id+' overflow '+panels.scrollWidth+' > '+panels.clientWidth);
            if(!document.getElementById('backup-import'))problems.push('detached button');
           }
          }
          return {problems,names};
        })()`);
        console.log('VISITED', report.names.length, report.problems);
        test(report.names.length === 55, '55 sections / 18 categories');
        test(!report.problems.length, 'all cards visible without horizontal overflow');
      };
      await visitAll();
      await js("window.favoritesUI.show('backup')");
      await wait("document.querySelector('#sb-matrix').getClientRects().length");
      w.setMinimumSize(360, 420);
      w.setSize(1000, 750);
      await delay(220);
      await snap('narrow');
      await click('.sb-open');
      await snap('drawer');
      await click('#sb-close');
      await js("window.settingsUI.update({theme:'dark',density:'compact'})");
      await visitAll();
      await js("window.favoritesUI.show('backup')");
      await snap('dark');
      w.setSize(660, 720);
      await delay(250);
      await snap('small');
      await click('.sc-expand');
      await snap('nav');
      await click('#settings-tab-home');
      await js(
        "window.settingsUI.update({theme:'graphite',density:'comfortable'});window.settingsUI.openCategory('notes')"
      );
      await snap('graphite');
      await visitAll();
      test(!errors.length, 'no renderer errors');
      fs.writeFileSync(dest + '.json', JSON.stringify({ version: app.getVersion(), scale, steps, errors }, null, 2));
      console.log('SETTINGS_OK', steps);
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
