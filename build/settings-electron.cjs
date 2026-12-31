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
      // The index must follow the same controls after regrouping, even with every card mounted.
      const inventory = await js(`(async()=>{
        const $=id=>document.getElementById(id), catalog=window.studioSettingsCatalog;
        const q=$('settings-query'), out=$('settings-query-results'), wrong=[], hidden=[], missing=[];
        const ui=window.settingsUI.get(), desktop=await window.desktopAPI.get();
        for(const [key,id] of Object.entries({...catalog.controls,...catalog.nativeControls})){
          const input=$(id), expected=catalog.controls[key]?ui[key]:desktop[key];
          const value=input.type==='checkbox'?input.checked:input.value;
          const formatted=window.globalShortcutModel.KEYS.includes(key)?window.globalShortcutModel.display(expected):expected;
          if(String(value)!==String(formatted))wrong.push(key);
          if(input.closest('label')?.hidden){hidden.push(key); continue;}
          q.value=key;q.dispatchEvent(new Event('input'));
          if(out.querySelector('button')?.getAttribute('aria-controls')!==id)missing.push(key);
        }
        $('settings-query-clear').click();
        return {wrong,hidden,missing,sections:[...document.querySelectorAll('.settings-tabs .sc-section')].map(b=>b.textContent)};
      })()`);
      assert.deepEqual(inventory.wrong,[]);
      assert.deepEqual(inventory.missing,[]);
      assert.deepEqual(inventory.hidden,['notesSidebarMode','notesSidebarCompact','notesSidebarShowDetails','notesSidebarSections']);
      assert.deepEqual(inventory.sections,require('../src/settings-catalog').sections.map(([title])=>title));
      test(true,'all bound values match both stores and all visible keys can be found');
      await click('#settings-differences');
      await wait("document.querySelector('#settings-query-results button[aria-controls=theme-select]')");
      await snap('differences');
      test(await js(`(()=>{
        const q=document.getElementById('settings-query'), results=document.getElementById('settings-query-results');
        q.value='外觀主題';q.dispatchEvent(new Event('input'));
        q.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',isComposing:true,bubbles:true}));
        return !results.hidden && results.querySelectorAll('button').length===1 && results.innerText.includes('預設') &&
          results.innerText.includes('淺色') && results.innerText.includes('深色');
      })()`),'read-only comparison and IME guard');
      await js("document.getElementById('settings-query').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))");
      await wait("document.activeElement.id==='theme-select' && document.getElementById('settings-differences').getAttribute('aria-pressed')==='false'");
      test(await js("window.settingsUI.get().theme==='light'"),'comparison navigates without changing the setting');
      test(await js(`(()=>{
        const q=document.getElementById('settings-query');
        q.value='收藏 側欄 順序';q.dispatchEvent(new Event('input'));
        document.querySelector('#settings-query-results button').click();
        return document.activeElement.id==='favorite-panels-manage' && !document.querySelector('dialog[open]');
      })()`),'tag order resolves to the manager without opening an editor');
      await js("window.settingsUI.openCategory('data')");
      await wait("document.querySelector('#sc-create').getClientRects().length");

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
      test(await js("document.querySelectorAll('#settings-reset-options input').length===5 && !document.querySelector('#settings-reset-options :checked')"),'personal collections and backup schedule are opt-in');
      await click('#btn-settings-reset-cancel');
      await click('#settings-tab-appearance');
      await snap('appearance');
      await click('#sc-tab-appearance-3');
      for (const design of ['legacy','v2211','improved']) {
        await js(`(()=>{
          const field=document.getElementById('settings-tool-design');
          field.value='${design}';field.dispatchEvent(new Event('change',{bubbles:true}));
        })()`);
        await wait(`document.documentElement.dataset.toolDesign==='${design}' && ['sticker-design','floating-design'].every(id=>document.getElementById(id).value==='${design}')`);
      }
      test(true,'tool design mirrors the same value in appearance, toolbar and stickers');
      await click('#settings-tab-floating');
      await click('.sc-links button[aria-label="收藏快速面板"]');
      test(await js("document.getElementById('sc-tab-favorites-3')?.getAttribute('aria-selected')==='true'"),'related action opens panel management subtab');
      await click('#settings-tab-appearance');
      const navMetrics = await js(`(()=>{
        const nav=document.querySelector('.settings-tabs'), side=nav.closest('.settings-categories');
        return {gap:side.getBoundingClientRect().right-nav.getBoundingClientRect().right,ids:[...nav.querySelectorAll('[role=tab]')].map(b=>b.id.slice(13))};
      })()`);
      assert.deepEqual(navMetrics.ids, [
        'appearance',
        'home',
        'system',
        'notes',
        'favorites',
        'search',
        'workspace',
        'text-compare',
        'shortcuts',
        'floating',
        'stickers',
        'planning',
        'reminders',
        'snippets',
        'draft',
        'prompt-builder',
        'sharing',
        'data',
      ]);
      test(navMetrics.gap >= 0 && navMetrics.gap <= 2, '18 categories in task order, scroll area at right border');
      const resize = (key) =>
        js(
          `document.querySelector('.sc-resize').dispatchEvent(new KeyboardEvent('keydown',{key:'${key}',bubbles:true,cancelable:true}))`
        );
      await resize('End');
      test(await js("document.querySelector('.settings-categories').offsetWidth===360"), 'keyboard sidebar width');
      await resize('Enter');
      await click('.sc-rail-toggle');
      test(await js("document.querySelector('.sc-rail').hidden"), 'summary can be hidden');
      await click('#settings-tab-shortcuts');
      await click('.sc-rail-toggle');
      test(
        await js("document.querySelector('.sc-links').textContent.includes('提示詞產生器')"),
        'changing categories while the summary is closed refreshes its links'
      );
      await wait("document.querySelector('#shortcut-overview-list .sk-focus input')");
      const shortcutFit = async () => {
        test(
          await js(`(()=>{
          const list=document.getElementById('shortcut-overview-list');
          const table=list.closest('table'), box=table.parentElement;
          const row=list.querySelector('.sk-focus input').closest('tr');
          return row.cells.length===6 && row.offsetHeight<125 &&
            [...row.querySelectorAll('input[type=checkbox]')].every(n=>n.offsetWidth<=20) &&
            box.scrollHeight<=box.clientHeight+2 && box.scrollWidth<=box.clientWidth+2 &&
            document.querySelector('.sc-summary').textContent.includes('已設定') &&
            !document.querySelector('.sc-links button[title="快捷鍵"]');
        })()`),
          'six aligned shortcut columns, compact checkboxes, no nested scroll'
        );
      };
      await snap('shortcuts');
      await shortcutFit();
      const filter = (value) =>
        js(
          `(()=>{const f=document.getElementById('shortcut-overview-filter');f.value='${value}';f.dispatchEvent(new Event('change',{bubbles:true}))})()`
        );
      await filter('empty');
      test(
        await js("document.querySelector('#shortcut-overview-list td.sk-binding kbd').innerText==='未設定'"),
        'unassigned filter'
      );
      await filter('conflict');
      test(await js("!document.getElementById('shortcut-empty').hidden"), 'no conflicts empty state');
      await filter('all');
      await click('.sk-action button[aria-label*="提示詞產生器"]');
      test(
        await js(
          "document.activeElement.id==='settings-promptBuilder-shortcut' && !!document.activeElement.offsetHeight"
        ),
        'shortcut opens its own category'
      );
      await click('#settings-tab-shortcuts');
      await click('#sc-tab-shortcuts-1');
      await snap('global');
      test(
        await js(`(()=>{
        const f=document.getElementById('settings-search-shortcut');f.focus();
        const event=new KeyboardEvent('keydown',{key:'f',code:'KeyF',ctrlKey:true,altKey:true,bubbles:true,cancelable:true});
        f.addEventListener('keydown',e=>e.stopImmediatePropagation(),{once:true,capture:true});
        f.dispatchEvent(event);
        return document.activeElement===f && !event.defaultPrevented;
      })()`),
        'settings find does not intercept Ctrl+Alt+F in a recorder'
      );
      await click('#sc-tab-shortcuts-2');
      await snap('favorite');
      await js("window.studioShortcuts.configure({copy:'Ctrl+Shift+Y'})");
      await click('#settings-reset-category');
      await click('#btn-settings-reset-confirm');
      await wait("!document.getElementById('settings-reset-dialog').open");
      test(
        await js(
          "(async()=>window.studioShortcuts.getBindings().copy==='Ctrl+Shift+Y'&&(await window.desktopAPI.get()).favoriteShortcuts.copy==='Ctrl+Shift+Y')()"
        ),
        'category reset preserves custom favorite bindings'
      );
      await click('#settings-tab-search');
      for (const [idx, key] of [
        [1, 'floating-date'],
        [2, 'table-preset'],
      ]) {
        await click('#sc-tab-search-' + idx);
        await click('#' + key + '-list input[type=checkbox]');
        await wait("!document.querySelector('.sc-pending').hidden");
        await click('#' + key + '-save');
        await wait("document.querySelector('.sc-pending').hidden");
        test(true, 'pending and applied ' + key);
      }
      test(
        await js(`(()=>{
        const q=document.getElementById('settings-query');
        q.value='日期範圍類型';q.dispatchEvent(new Event('input'));document.querySelector('#settings-query-results button').click();
        return document.activeElement.getAttribute('aria-label')==='日期範圍類型' && document.activeElement.offsetHeight>0;
      })()`),
        'locate a rebuilt date preset without changing it'
      );
      await click('#settings-tab-shortcuts');
      test(
        await js("document.getElementById('sc-tab-shortcuts-2').getAttribute('aria-selected')==='true'"),
        'subtab preserved'
      );
      await click('#sc-tab-shortcuts-0');
      await click('#settings-tab-appearance');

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
            if(t.id==='settings-tab-favorites'){
             const expected=['Everything 追蹤顯示','收藏類型與工作區','收藏清單','快速面板'];
             const i=Number(sub.id.split('-').at(-1));
             if(card.querySelector('h2')?.textContent.trim()!==expected[i])problems.push(sub.id+' changed saved position');
             if(i===3&&!card.querySelector('#favorite-panels-manage')?.getClientRects().length)problems.push('missing panel manager');
            }
            if(!card.getClientRects().length||getComputedStyle(card).display==='none')problems.push(sub.id+' hidden');
            if(panels.scrollWidth>panels.clientWidth+2)problems.push(sub.id+' overflow '+panels.scrollWidth+' > '+panels.clientWidth);
            if(!document.getElementById('backup-import'))problems.push('detached button');
           }
          }
          return {problems,names};
        })()`);
        console.log('VISITED', report.names.length, report.problems);
        test(report.names.length === 55, '55 sections / 18 categories');
        test(report.names.includes('sc-tab-favorites-3'), 'panel settings follow the three existing favorites sections');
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
      await js("window.settingsUI.openCategory('shortcuts');document.getElementById('sc-tab-shortcuts-0').click()");
      await snap('small-shortcuts');
      await shortcutFit();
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
