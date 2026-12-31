'use strict';
// Run with Electron from the repository root. Use a temporary profile and stub OS effects.
const { app, BrowserWindow, globalShortcut, clipboard, dialog, shell } = require('electron');
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict'),
  os = require('node:os');
const supplied = process.argv.at(-1);
const profile = supplied.endsWith('.cjs')
  ? fs.mkdtempSync(path.join(os.tmpdir(), 'bfs-favorites-check-'))
  : supplied;
assert.equal(fs.realpathSync.native(path.dirname(profile)), fs.realpathSync.native(os.tmpdir()));
assert.match(path.basename(profile), /^bfs-favorites-check-[a-zA-Z0-9]+$/);
const dest = path.resolve('dist/preview-evidence');
fs.mkdirSync(dest, { recursive: true });
for (const key of ['appData', 'userData', 'sessionData']) app.setPath(key, profile);
app.setVersion(require('../package.json').version);
app.requestSingleInstanceLock = () => true;
require('../src/desktop-shell').DesktopShell.prototype.ensureTray = () => false;
const callbacks = new Map(),
  opens = [],
  reveals = [],
  boxes = [],
  errors = [],
  steps = [];
globalShortcut.register = (k, f) => {
  if (callbacks.has(k)) return false;
  callbacks.set(k, f);
  return true;
};
globalShortcut.unregister = (k) => callbacks.delete(k);
globalShortcut.unregisterAll = () => callbacks.clear();
globalShortcut.isRegistered = (k) => callbacks.has(k);
let copied = '',
  response = 1,
  started = false;
clipboard.writeText = (s) => (copied = s);
clipboard.readText = () => copied;
shell.openPath = async (p) => {
  opens.push(p);
  return '';
};
shell.showItemInFolder = (p) => reveals.push(p);
dialog.showErrorBox = (title, s) => {
  console.error(title, s);
  app.exit(2);
};
dialog.showMessageBox = async (...args) => {
  boxes.push(args.at(-1));
  return { response };
};
const store = new (require('../src/favorites-store').FavoritesStore)(path.join(profile, 'favorites.json'));
const tags = ['BPS', 'eLearning', 'External Local', 'External Subscription', 'Frontend Compare'];
const sets = [
  ['backend', 'database', 'frontend', 'README.md'],
  ['lib/l10n', 'lib/features/learning', 'lib/model', 'packages'],
  ['Documents', 'Local API', 'Tools'],
  ['license.xlsx', 'Manuals', 'Renewal'],
  ['a/frontend', 'b/frontend'],
];
for (const [i, names] of sets.entries()) {
  const paths = names.map((name) => {
    const file = path.join(profile, tags[i], name);
    if (name.includes('.')) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, 'Test');
    } else fs.mkdirSync(file, { recursive: true });
    return file;
  });
  store.addPaths(paths, [tags[i]]);
}
const more = Array.from({ length: 90 }, (_, i) => path.join(profile, 'Build-' + (i + 1)));
more.forEach((f) => fs.mkdirSync(f));
store.addPaths(more, ['Archive']);
const id = require('node:crypto').randomUUID(),
  key = 'CommandOrControl+Alt+Shift+W';
const action = {
  id,
  type: 'open-tag-menu',
  label: 'Tags',
  icon: '★',
  buttonDisplay: 'icon',
  tagKeys: tags,
  shortcut: key,
  menuItems: { main: false, copy: false, batchOpen: true, batchLocations: false },
};
const save = new (require('../src/desktop-state').DesktopState)(path.join(profile, 'desktop-state.json'));
save.update({ theme: 'light', floatingStartup: false, floatingQuickActions: [action] });
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
const find = (file) =>
  BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().endsWith('/' + file + '.html'));
const wait = async (test, label) => {
  for (let n = 0; n < 100; n++) {
    if (await test()) return;
    await delay(55);
  }
  throw Error('Timed out: ' + label);
};
const check = (value, step) => {
  assert.ok(value, step);
  steps.push(step);
};
let scale = 1;
async function snap(w, name) {
  await delay(160);
  const image = await w.webContents.capturePage();
  assert.ok(!image.isEmpty());
  fs.writeFileSync(path.join(dest, 'favorites-quick-' + scale + '-' + name + '.png'), image.toPNG());
}
async function exercise(w) {
  scale = w.webContents.getZoomFactor() * (require('electron').screen.getPrimaryDisplay().scaleFactor || 1);
  const main = (exp) => w.webContents.executeJavaScript(exp);
  const edit = (expr) =>
    main(
      '(()=>{const r=document.querySelector("#favorites-quick-editor>div")?.shadowRoot,q=s=>r?.querySelector(s);return ' +
        expr +
        '})()'
    );
  const read = () => main('desktopAPI.get().then(s=>s.floatingQuickActions[0])');
  const panel = () => find('favorites-quick');
  const ui = (exp) =>
    panel().webContents.executeJavaScript(
      '(()=>{const q=s=>document.querySelector(s);return ' + exp + '})()'
    );
  const opened = () => wait(async () => panel()?.isVisible() && (await ui('!!q(".q")')), 'panel');
  const closed = () => wait(() => !panel(), 'panel dismissed');
  const ready = () => wait(() => edit('!!q("#sample .panel,#sample .native-wrap")'), 'editor');
  const click = async (s) => {
    await ui('setTimeout(()=>q(' + JSON.stringify(s) + ').click(),10)');
    await delay(140);
  };
  const search = async (text) =>
    ui(
      '(()=>{const f=q(".q");f.focus();f.value=' +
        JSON.stringify(text) +
        ';f.dispatchEvent(new Event("input",{bubbles:true}));return q(".batch")?.textContent})()'
    );
  const keyboard = async (keyCode) => {
    for (const type of ['keyDown', 'keyUp'])
      if (panel()) panel().webContents.sendInputEvent({ type, keyCode });
    await delay(100);
  };
  const trigger = async () => {
    assert.ok(callbacks.get(key));
    await callbacks.get(key)();
    await opened();
  };
  await wait(
    () => main("Boolean(window.settingsUI&&document.querySelector('.quick-action-row'))"),
    'settings'
  );
  await main("desktopAPI.configure({theme:'light',floatingShowQuickActions:true})");
  const manage = (expr) =>
    main(
      '(()=>{const r=document.querySelector("#favorites-quick-manager>div")?.shadowRoot,q=s=>r?.querySelector(s);return ' +
        expr +
        '})()'
    );
  await main("settingsUI.openCategory('favorites')");
  await main("document.querySelector('.sc-tabs [aria-controls=favorite-panels-card]').click()");
  await wait(
    () => main("!!document.querySelector('#favorite-panels-manage').getClientRects().length"),
    'panel settings visible'
  );
  await main("document.querySelector('#favorite-panels-manage').click()");
  await wait(() => manage('!!q("[data-profile]")'), 'favorite panel manager');
  check(await manage('q("[data-profile]").textContent.includes("Tags")'), 'manager sees native shortcut');
  await snap(w, 'manager');
  await manage('q("[data-op=visible]").click()');
  await wait(async () => !(await read()).enabled, 'hide toolbar entry from manager');
  check(callbacks.has(key), 'independent shortcut after manager hides button');
  await wait(() => manage('!q("#manage").inert'), 'manager ready');
  await manage('q("[data-op=visible]").click()');
  await wait(async () => (await read()).enabled, 'restore toolbar entry from manager');
  await manage('q("#managerDone").click()');
  await main("settingsUI.openCategory('floating')");
  await main("document.querySelector('.quick-action-row button').click()");
  await ready();
  check(
    await edit('q("[data-mode=native]").getAttribute("aria-pressed")==="true"'),
    'legacy action is native'
  );
  check(
    await edit('q("#chipBox").children.length===5 && q("#record").value.includes("W")'),
    'legacy tags and accelerator retained'
  );
  check(
    await edit('q("#keyHelp").textContent.includes("已註冊")'),
    'registration status belongs to the action'
  );
  await edit('q("#record").focus()');
  await wait(() => !callbacks.has(key), 'suspend shortcuts while recording');
  await edit('q("#record").blur()');
  await wait(() => callbacks.has(key), 'restore shortcuts after recording');
  steps.push('shortcut recording suspends and restores registration');
  await edit('q("[data-mode=panel]").click()');
  await snap(w, 'basic');
  await edit('q("[data-page=layout]").click()');
  await edit('q("[data-select=hover]").click()');
  check(await edit('q("#sample .interaction").textContent.includes("停留")'), 'live layout preview');
  await snap(w, 'layout');
  await edit('q("[data-select=click]").click()');
  await edit('q("[data-page=scope]").click()');
  await snap(w, 'scope');
  await edit('q("#chipBox [aria-label^=下移]").click()');
  check(await edit('q("#chipBox .chip").title==="eLearning"'), 'scope order in editor');
  await edit('q("#chipBox .chip:nth-child(2) [aria-label^=上移]").click()');
  check((await read()).tagKeys[0] === 'bps', 'preview reorder is isolated');
  await edit('q("#findTag").value="elearn"');
  await edit('q("#findTag").dispatchEvent(new Event("input"))');
  check(await edit('q("#tagOptions").children.length===1'), 'tag filtering');
  await edit('q("#prefill").value="model"');
  await edit('q("#prefill").dispatchEvent(new Event("input"))');
  check(await edit('q("#sample .batch").textContent.includes("1")'), 'live filtered preview');
  await edit('q("#sample .file-link").click()');
  check(!opens.length && !copied, 'preview has no shell or clipboard effects');
  await edit('q("#prefill").value=""');
  await edit('q("#prefill").dispatchEvent(new Event("input"))');
  await edit('q("[data-page=actions]").click()');
  await edit('q("#noActions").click()');
  check(await edit('q("#sample .panel-foot").hidden'), 'hide actions including pin');
  await edit('Array.from(r.querySelectorAll("#actionList input")).forEach(b=>b.click())');
  await snap(w, 'actions');
  await edit('q("#save").click()');
  await opened();
  check((await read()).favoriteView === 'panel', 'save and try panel');
  check(!find('floating')?.isVisible(), 'toolbar remains hidden');
  await snap(panel(), 'panel');
  check(await ui('document.activeElement===q(".q")'), 'initial search focus');
  const drag = async (selector, dx, dy) => {
    const { x, y } = await ui(
      '(()=>{const r=q(' +
        JSON.stringify(selector) +
        ').getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)}})()'
    );
    const wc = panel().webContents;
    wc.sendInputEvent({ type: 'mouseMove', x, y });
    wc.sendInputEvent({ type: 'mouseDown', x, y, button: 'left', clickCount: 1 });
    await delay(50);
    wc.sendInputEvent({
      type: 'mouseMove',
      x: x + dx,
      y: y + dy,
      button: 'left',
      modifiers: ['leftButtonDown'],
    });
    await delay(70);
    wc.sendInputEvent({ type: 'mouseUp', x: x + dx, y: y + dy, button: 'left', clickCount: 1 });
    await delay(130);
  };
  await drag('.split', 40, 0);
  await wait(async () => (await read()).favoritePanel.side > 250, 'resize sidebar');
  const remembered = (await read()).favoritePanel.side;
  await drag('.tbtn', 0, 62);
  await wait(async () => (await read()).tagKeys[1] === 'bps', 'drag reorder');
  check(await ui('q(".results h3").textContent==="BPS"'), 'drag keeps selected group');
  await keyboard('Escape');
  await closed();
  await trigger();
  check(
    await ui(
      'q(".results h3").textContent==="eLearning" && +q(".split").getAttribute("aria-valuenow")===' +
        remembered
    ),
    'reopen keeps order and width'
  );
  const tagKey = async (i) => ui('document.querySelectorAll(".tbtn")[' + i + '].focus()');
  await tagKey(1);
  await ui(
    'document.activeElement.dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowUp",altKey:true,bubbles:true}))'
  );
  await wait(async () => (await read()).tagKeys[0] === 'bps', 'Alt+Up reorder');
  await ui(
    'q(".tbtn").dispatchEvent(new MouseEvent("contextmenu",{bubbles:true,cancelable:true,clientX:120,clientY:248}))'
  );
  check(await ui('!!q(".popup [aria-label=下移標籤]")'), 'tag contextual move');
  await snap(panel(), 'menu');
  await click('.popup [aria-label=下移標籤]');
  await wait(async () => (await read()).tagKeys[1] === 'bps', 'context menu reorder');
  await ui(
    'document.activeElement.dispatchEvent(new KeyboardEvent("keydown",{key:"F10",shiftKey:true,bubbles:true}))'
  );
  await click('.popup [aria-label=上移標籤]');
  await wait(async () => (await read()).tagKeys[0] === 'bps', 'Shift+F10 reorder');
  await ui('q(".tbtn").click()');
  await keyboard('Right');
  await ui(
    'document.activeElement.dispatchEvent(new KeyboardEvent("keydown",{key:"F10",shiftKey:true,bubbles:true}))'
  );
  await click('.popup [aria-label=複製完整路徑]');
  check(copied.includes('BPS') && !copied.includes('\r\n'), 'context copy one row');
  await keyboard('F5');
  await wait(() => ui('!!q(".results h3")&&document.body.innerText.includes("已重新整理")'), 'refresh');
  await ui(
    'q(".rows").dispatchEvent(new MouseEvent("contextmenu",{bubbles:true,cancelable:true,clientX:620,clientY:410}))'
  );
  await ui('q(".popup [aria-label=檢視選項]").focus()');
  await keyboard('Right');
  check(await ui('!!q(".popup [aria-label=精簡]")'), 'right arrow opens display options');
  await keyboard('Left');
  check(
    await ui('document.activeElement.getAttribute("aria-label")==="檢視選項"'),
    'left arrow restores the menu item'
  );
  await keyboard('Escape');
  await ui('q(".tbtn").focus()');
  await keyboard('Down');
  check(await ui('q(".results h3").textContent==="eLearning"'), 'down arrow selects next tag');
  await keyboard('Up');
  check(await ui('q(".results h3").textContent==="BPS"'), 'up arrow selects previous tag');
  const hover = async (index) => {
    await ui(
      'document.querySelectorAll(".tbtn")[' +
        index +
        '].dispatchEvent(new PointerEvent("pointermove",{pointerType:"mouse"}))'
    );
    await delay(250);
  };
  await hover(1);
  check(await ui('q(".results h3").textContent==="BPS"'), 'Click is the default and ignores hover');
  await click('.interaction');
  await click('.popup [aria-label*="Hover"]');
  await hover(1);
  check(await ui('q(".results h3").textContent==="eLearning"'), 'hover previews the next tag');
  await ui('document.querySelectorAll(".tbtn")[1].click()');
  await hover(0);
  check(
    await ui('q(".results h3").textContent==="eLearning"&&!!q(".tbtn.active .lock")'),
    'click locks the current tag'
  );
  await keyboard('Right');
  check(await ui('document.activeElement.classList.contains("file-link")'), 'right arrow enters the list');
  await keyboard('Left');
  check(await ui('document.activeElement.classList.contains("tbtn")'), 'left arrow restores the tag');
  await ui('document.querySelectorAll(".tbtn")[4].click()');
  await ui('q(".sort-button").click()');
  await ui('q(".density").click()');
  await click('.popup [aria-label="顯示所在位置"]');
  check(
    await ui('document.querySelectorAll(".path-btn").length===2'),
    'duplicate folders keep their parent in one-line mode'
  );
  await ui('document.querySelectorAll(".tbtn")[1].click()');
  check((await search('model')).includes('1'), 'search in allowed tags');
  await click('.batch');
  await wait(() => boxes.length > 0, 'batch confirmation');
  check(
    boxes.at(-1)?.detail.endsWith('model') && boxes.at(-1)?.defaultId === 1 && !opens.length && panel(),
    'cancel batch without side effects'
  );
  await click('.icon[aria-label="更多操作"]');
  check(await ui('q(".popup").textContent.includes("釘選完整標籤")'), 'full tag pin label');
  await keyboard('Escape');
  check(await ui('!q(".popup")&&q(".q").value==="model"'), 'escape popup only');
  await keyboard('Escape');
  check(await ui('q(".q").value===""'), 'escape search only');
  await click('.icon[aria-label="更多操作"]');
  await click('.popup [aria-label^="複製全部路徑"]');
  check(
    copied.split('\r\n').length === 4 && copied.includes('model') && !copied.includes('BPS'),
    'copy only this group'
  );
  await click('.icon[aria-label="更多操作"]');
  await click('.popup [aria-label^="開啟所在資料夾"]');
  check(
    boxes.at(-1)?.detail.split('\n').length === 3 && !opens.length,
    'deduplicate parent folders before confirming'
  );
  await keyboard('Escape');
  await closed();
  await trigger();
  check(!find('floating')?.isVisible(), 'global action independent of toolbar');
  await callbacks.get(key)();
  await closed();
  steps.push('accelerator toggles panel');
  await trigger();
  await ui('document.querySelectorAll(".tbtn")[1].click()');
  await search('model');
  await keyboard('Return');
  await closed();
  check(opens.length === 1 && opens[0].endsWith('model'), 'open selected result');
  await trigger();
  check(await ui('!q(".path-btn")'), 'one-line preference persists across openings');
  await click('.density');
  await click('.popup [aria-label="顯示所在位置"]');
  await click('.path-btn');
  await closed();
  check(reveals.length === 1, 'location and file actions are separate');
  await trigger();
  await click('.icon[aria-label="編輯快捷動作設定"]');
  await closed();
  await ready();
  check(await edit('q("#actName").value==="Tags"'), 'settings gear opens same shortcut');
  await edit('q("#buttonSwitch").click()');
  await edit('q("#keyDefault").click()');
  check(await edit('q("#save").disabled && !q("#invalid").hidden'), 'prevent removal of both entry points');
  await edit('q("#reset").click()');
  await edit('q("#cancel").click()');
  check((await read()).shortcut === key, 'reset and cancel preserve accelerator');
  for (const [theme, toolDesign] of [
    ['light', 'legacy'],
    ['dark', 'v2211'],
    ['graphite', 'improved'],
  ]) {
    await main('desktopAPI.configure(' + JSON.stringify({ theme, toolDesign }) + ')');
    await trigger();
    check((await ui('document.documentElement.dataset.theme')) === theme, theme + ' / ' + toolDesign);
    if (theme !== 'light') {
      const { width, height, customSize } = (await read()).favoritePanel;
      const [w, h] = panel().getContentSize();
      check(
        customSize &&
          Math.abs(width - 460) < 3 &&
          Math.abs(height - 450) < 3 &&
          Math.abs(w - width) < 3 &&
          Math.abs(h - height) < 3,
        'window size persists ' + theme
      );
    }
    panel().setContentSize(460, 450);
    await snap(panel(), theme + '-narrow');
    check(
      await ui(
        'q(".mobtag").offsetWidth>0 && document.documentElement.scrollWidth<=innerWidth && q(".panel").scrollWidth<=innerWidth'
      ),
      'narrow ' + theme
    );
    await keyboard('Escape');
    await closed();
  }
  await main('desktopAPI.showFloating()');
  const target = '[data-action-id="' + id + '"]';
  await wait(
    async () =>
      find('floating')?.isVisible() &&
      (await find('floating').webContents.executeJavaScript(
        '!!document.querySelector(' + JSON.stringify(target) + ')'
      )),
    'floating action'
  );
  await find('floating').webContents.executeJavaScript(
    'document.querySelector(' + JSON.stringify(target) + ').click()'
  );
  await opened();
  check(
    find('floating').isVisible() && (await ui('document.activeElement===q(".q")')),
    'toolbar enters the same focused panel'
  );
  await keyboard('Escape');
  await closed();
  await main('desktopAPI.hideFloating()');
  const current = await read();
  await main(
    'desktopAPI.configure({floatingQuickActions:[{...' + JSON.stringify(current) + ',enabled:false}]})'
  );
  await trigger();
  check(!find('floating')?.isVisible(), 'shortcut works even with its own button hidden');
  await keyboard('Escape');
  await closed();
  await main('desktopAPI.configure({floatingQuickActions:[' + JSON.stringify(current) + ']})');
  await main('document.querySelector("#quick-favorites-add").click()');
  await ready();
  check(
    await edit('q("[data-mode=panel]").getAttribute("aria-pressed")==="true" && q("#allFiles").checked'),
    'new shortcut starts as all favorites in panel mode'
  );
  await edit('q("#saveOnly").click()');
  await wait(() => main('!document.querySelector("#favorites-quick-editor")'), 'save only');
  const added = await main('desktopAPI.get().then(s=>s.floatingQuickActions[1])');
  check(
    added.favoriteView === 'panel' && added.tag === null && !added.shortcut && !panel(),
    'save without launch or assigned shortcut'
  );
  await main('desktopAPI.runQuickAction(' + JSON.stringify(added.id) + ')');
  await opened();
  check(
    await ui('!q(".tagnav")&&q(".batch").disabled&&document.querySelectorAll(".frow").length===80'),
    'single scope and over-limit batch'
  );
  await ui('q(".more-items").click()');
  check(await ui('document.querySelectorAll(".frow").length===106'), 'load remaining favorites');
  await search('no-match-xyz');
  check(await ui('!!q(".empty") && q(".batch").disabled'), 'empty state');
  await keyboard('Escape');
  await keyboard('Escape');
  await closed();
  await main('document.querySelector("#quick-action-add").click()');
  await main(
    '(()=>{let t=document.querySelector("#quick-action-type"); t.value="open-tag-menu";t.dispatchEvent(new Event("change"));})()'
  );
  await ready();
  await edit('q("#cancel").click()');
  check(
    await main(
      'document.querySelector("#quick-action-menu-items").hidden&&document.querySelector("#quick-action-save").textContent.includes("收藏設定")'
    ),
    'legacy form does not expose conflicting fields'
  );
  await main(
    '(()=>{let t=document.querySelector("#quick-action-type");t.value="copy-tag-paths";t.dispatchEvent(new Event("change"));})()'
  );
  check(
    await main(
      '!document.querySelector("#quick-action-tag-field").hidden && !document.querySelector("#quick-action-query-field").hidden'
    ),
    'copy-tag-paths still editable'
  );
  await main("document.querySelector('#floating-panels-manage').click()");
  await wait(() => manage('!!q("[data-op=more]")'), 'manager from toolbar');
  await manage('q("[data-op=more]").click()');
  await manage('q(".popup [aria-label^=複製面板]").click()');
  await ready();
  check(
    await edit(
      'q("#actName").value.startsWith("Tags 副本") && !window.shortcutControls.get(q("#record")) && q("#chipBox").children.length===5'
    ),
    'clone omits shortcut and keeps the ordered scope'
  );
  await edit('q("#actName").value="Tags"');
  await edit('q("#actName").dispatchEvent(new Event("input"))');
  check(await edit('q("#saveOnly").disabled'), 'duplicate panel name is blocked');
  await edit('q("#reset").click()');
  await edit('q("#cancel").click()');
  await wait(() => main('!document.querySelector("#favorites-quick-editor")'), 'return to manager');
  await manage('q("[data-op=more]").click()');
  await manage('q(".popup [aria-label=下移]").click()');
  await wait(async () => (await read()).id === added.id, 'move second panel up');
  await wait(() => manage('!q("#manage").inert'), 'manager after move');
  await manage('q("[data-op=more]").click()');
  await manage('q(".popup [aria-label=下移]").click()');
  await wait(async () => (await read()).id === id, 'restore profile order');
  await wait(() => manage('!q("#manage").inert'), 'manager after restore');
  await manage('q("[data-op=try]").click()');
  await opened();
  await click('.choose-panel');
  const firstWindow = panel();
  await click('.popup [role=menuitemradio]:not([aria-checked=true])');
  await wait(() => panel() && panel() !== firstWindow, 'profile change');
  await opened();
  check(
    await ui('!q(".tagnav") && q(".choose-panel").textContent.includes("我的收藏")'),
    'chooser opens a new scope'
  );
  await keyboard('Escape');
  await closed();
  // Use the real store and pin service, while the window is confined to the temporary profile.
  await trigger();
  await search('model');
  await click('.icon[aria-label="更多操作"]');
  await click('.popup [aria-label^="釘選完整標籤"]');
  await closed();
  const saved = JSON.parse(fs.readFileSync(path.join(profile, 'workspace-tools.json'), 'utf8'));
  check(
    saved.fileStickerPins.some((p) => p.kind === 'tag' && p.scope === 'favorites' && p.tag === 'eLearning'),
    'filtered pin stores the full tag'
  );
  // Reproduce the small logical viewport on a 1024 x 768 display at 150% scale.
  const oldSize = w.getContentSize();
  w.setMinimumSize(400, 380);
  w.setContentSize(674, 454);
  const sidebarPreference =
    '(()=>{const p=JSON.parse(localStorage.getItem("bfs.favorites.layout.208") || "{}");return JSON.stringify([p.mini,p.files?.fold])})()';
  const originalSidebar = await main(sidebarPreference);
  const beforeRemove = store.read().items;
  await trigger();
  await search('model');
  await keyboard('Down');
  await ui(
    'document.activeElement.dispatchEvent(new KeyboardEvent("keydown",{key:"F10",shiftKey:true,bubbles:true}))'
  );
  await click('.popup [aria-label^="從收藏移除"]');
  await closed();
  await wait(
    () => main('document.querySelector("#favorite-remove-dialog").open'),
    'confirm removal in main window'
  );
  check(
    await main('!document.querySelector("#favorite-trash-files").checked'),
    'remove never preselects recycling'
  );
  await main('document.querySelector("#btn-fav-remove-cancel").click()');
  assert.deepEqual(store.read().items, beforeRemove);
  steps.push('removal cancellation keeps favorites');
  await snap(w, 'handoff');
  check(
    await main(`(()=>{
      const row=document.querySelector('#favorite-list [data-id="${beforeRemove.find((item) => item.path.endsWith('model')).id}"]');
      const body=document.querySelector('#favorite-table-scroll');
      return innerWidth<=800 && !document.querySelector('#favorites-page .favorites-sidebar').offsetWidth &&
        row.getBoundingClientRect().bottom>document.querySelector('#favorite-columns').getBoundingClientRect().bottom+12 &&
        row.getBoundingClientRect().top<body.getBoundingClientRect().top+body.clientHeight-12;
    })()`),
    'handoff exposes the selected row on a narrow main window'
  );
  check(
    (await main(sidebarPreference)) === originalSidebar,
    'temporary sidebar collapse preserves preferences'
  );
  w.setContentSize(...oldSize);
  if (oldSize[0] > 800) {
    await wait(
      () => main('!!document.querySelector("#favorites-page .favorites-sidebar").offsetWidth'),
      'restored sidebar'
    );
  }
  const { Menu } = require('electron'),
    build = Menu.buildFromTemplate;
  let native;
  try {
    Menu.buildFromTemplate = function (template) {
      const menu = build.call(Menu, template);
      if (template[0]?.label === 'BPS · 4 項') {
        native = template;
        menu.popup = (options) => options.callback();
      }
      return menu;
    };
    const original = { ...current, favoriteView: 'native', menuItems: { ...current.menuItems, pin: false } };
    await main('desktopAPI.configure({floatingQuickActions:' + JSON.stringify([original, added]) + '})');
    await main('desktopAPI.runQuickAction(' + JSON.stringify(id) + ')');
    await wait(() => !!native, 'native popup');
    check(
      !panel() &&
        native.length === 5 &&
        native[1].submenu.some((i) => i.label?.includes('批次開啟')) &&
        !native[1].submenu.some((i) => i.label?.includes('釘選')),
      'native menu keeps its submenus and respects the pin switch'
    );
  } finally {
    Menu.buildFromTemplate = build;
  }
  check(!errors.length, 'no renderer errors');
}
app.on('web-contents-created', (_, c) => {
  c.on('console-message', (e) => {
    if (e.level === 'error' && !e.message.includes('frame-ancestors')) {
      errors.push(e.message);
      console.error('RENDER', c.getURL().split('/').at(-1), steps.at(-1), e.message, e.lineNumber);
    }
  });
  c.once('did-finish-load', async () => {
    if (started || !c.getURL().endsWith('/index.html')) return;
    started = true;
    try {
      await exercise(BrowserWindow.fromWebContents(c));
      const report = { scale, steps, errors };
      fs.writeFileSync(
        path.join(dest, 'favorites-quick-' + scale + '.json'),
        JSON.stringify(report, null, 2)
      );
      console.log('FAVORITES_OK', JSON.stringify(report));
      app.exit(0);
    } catch (e) {
      console.error(steps, e);
      for (const w of BrowserWindow.getAllWindows())
        try {
          console.error(
            w.getTitle(),
            await w.webContents.executeJavaScript(
              'document.querySelector("#favorites-quick-editor>div")?.shadowRoot?.querySelector("#invalid")?.textContent'
            )
          );
          if (w.isVisible()) await snap(w, 'error-' + w.id);
        } catch {}
      app.exit(1);
    }
  });
});
setTimeout(() => app.exit(4), 70000);
require('../src/main');
