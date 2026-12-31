'use strict';
(() => {
  const M = window.quickActionsModel,
    Q = window.favoritesQuickModel,
    V = window.favoritesQuickView,
    P = window.favoritesPanelPreferences;
  const { el, button, dot, icon } = V;
  const descriptions = {
    main: '顯示完整分類。面板也可在主視窗編輯、重新連結或確認移除單項收藏。',
    copy: '包含無法開啟的已記錄路徑，重複路徑只複製一次。',
    batchOpen: '放在面板底部，僅開啟篩選後可用的項目。',
    batchLocations: '自動合併相同的所在位置。',
    pin: '支援單項或完整標籤。全部收藏與未分類不提供整組釘選。',
    singleCopy: '提供單項名稱、完整路徑與所在資料夾路徑。',
  };
  function editable(saved) {
    const action = saved?.type === 'open-tag-menu' ? saved : null;
    return {
      label: action?.label ?? '我的收藏',
      shortcut: action?.shortcut || '',
      enabled: action?.enabled !== false,
      icon: action?.icon || '★',
      buttonDisplay: action ? action.buttonDisplay || (action.icon ? 'both' : 'text') : 'icon',
      favoriteView: action ? action.favoriteView || 'native' : 'panel',
      tags: action ? Q.keys(action).map(Q.keyOf) : [null],
      query: action?.query || '',
      favoritePanel: P.read(action || {}),
      singleCopy: action?.singleCopy ?? action?.menuItems?.copy !== false,
      menuItems: Object.fromEntries(
        Object.keys(M.MENU_ITEMS).map((k) => [
          k,
          action ? action.menuItems?.[k] !== false : k === 'batchOpen',
        ])
      ),
    };
  }
  function value(edit, previous, id) {
    const { tags, ...input } = edit;
    input.id = id;
    input.type = 'open-tag-menu';
    // Keep a legacy single-tag selector or a one-item checklist as it was saved.
    if (!tags.length) throw Error('請在「收藏範圍」選取至少一個標籤。');
    if (tags[0] === null) input.tag = null;
    else if (tags.length === 1 && !previous?.tagKeys)
      input.tag = Q.keyOf(previous?.tag ?? null) === tags[0] ? previous.tag : tags[0];
    else {
      input.tag = null;
      input.tagKeys = tags;
    }
    if (!input.enabled && !input.shortcut) throw Error('至少保留一個入口，請設定快捷鍵或顯示工具列按鈕。');
    return M.normalize([input], true)[0];
  }
  let opening = false;
  async function open({ previous = null, seed, otherType, complete, tab = 'basic', source = null }) {
    if (opening || document.getElementById('favorites-quick-editor')) return;
    opening = true;
    try {
      const [data, settings] = await Promise.all([
        window.desktopAPI.favoritesQuickPreview(),
        window.desktopAPI.get(),
      ]);
      await show({ previous, seed, otherType, complete, data, settings, firstTab: tab, source });
    } finally {
      opening = false;
    }
  }
  async function show({ previous, seed, otherType, complete, data, settings, firstTab, source }) {
    const id = previous?.id || crypto.randomUUID();
    const initial = { ...editable(source || previous), ...seed };
    const duplicateName = (label) =>
      settings.floatingQuickActions.some(
        (a) =>
          a.type === 'open-tag-menu' &&
          a.id !== id &&
          a.label.toLocaleLowerCase() === label.trim().toLocaleLowerCase()
      );
    if (source) {
      initial.shortcut = '';
      initial.enabled = true;
      initial.label = source.label.slice(0, 21) + ' 副本';
    }
    if (!previous && !seed) {
      const name = initial.label;
      let n = 2;
      while (duplicateName(initial.label)) initial.label = name + ' ' + n++;
    }
    let edit = structuredClone(initial),
      saving = false;
    const catalog = Q.catalog(data.items);
    const choices = [...catalog.values()].filter((g) => g.key !== null);
    choices.sort((a, b) =>
      !a.key ? -1 : !b.key ? 1 : a.name.localeCompare(b.name, 'zh-Hant', { numeric: true })
    );
    for (const key of edit.tags)
      if (!catalog.has(key)) choices.push({ name: key, key, items: [], missing: true });
    const dialog = el('dialog'),
      host = el('div'),
      root = host.attachShadow({ mode: 'open' });
    dialog.id = 'favorites-quick-editor';
    const style = el('link');
    style.rel = 'stylesheet';
    style.href = 'favorites-quick.css';
    const styled = new Promise((resolve, reject) => {
      style.onload = resolve;
      style.onerror = () => reject(Error('無法載入收藏設定樣式。'));
    });
    root.append(style, document.getElementById('favorites-quick-template').content.cloneNode(true));
    const all = (selector) => [...root.querySelectorAll(selector)],
      get = (key) => root.getElementById(key);
    all('[data-ref]').forEach((n) => (n.id = n.dataset.ref));
    all('[data-ico]').forEach((n) => n.append(icon(n.dataset.ico)));
    V.setTheme(host, data);
    const preview = V.mount(get('sample'), {
      preview: true,
      change: ({ patch, keys, tab: target }) => {
        if (patch) Object.assign(edit.favoritePanel, patch);
        if (keys) {
          edit.tags = keys;
          displayChoices();
        }
        if (target) {
          tab(target);
          root.querySelector('.stabs .on').focus();
        }
        sync(false);
      },
      perform: ({ op }, group, row, rows) => {
        const n = Q.counts(rows)[op];
        get('sampleResult').textContent =
          '預覽 · ' +
          (row
            ? op === 'show'
              ? row.parent
              : row.path
            : V.labels[op] + ' · ' + group.name + '（' + (n ?? group.items.length) + ' 項）') +
          '，未執行操作。';
      },
    });
    get('edTitle').textContent = previous ? '編輯快速面板' : source ? '複製快速面板' : '新增快速面板';
    dialog.setAttribute('aria-label', get('edTitle').textContent);
    get('otherType').hidden = !otherType;
    const dirty = () => JSON.stringify(initial) !== JSON.stringify(edit);
    const record = get('record');
    window.shortcutControls.bind(record);
    function keyHelp() {
      const capturing = root.activeElement === record;
      record.classList.toggle('capturing', capturing);
      let hint = '未設定快捷鍵';
      if (edit.shortcut) {
        if (settings.focusMode && !settings.focusShortcutIds?.includes('action:' + id))
          hint = '專注模式暫停此快捷鍵';
        else if (previous?.shortcut !== edit.shortcut) hint = '儲存時檢查快捷鍵能否註冊';
        else hint = data.registered.includes(id) ? '已註冊' : '未註冊，請檢查快捷鍵衝突';
      }
      get('keyHelp').textContent = capturing
        ? '請按下新組合鍵，Backspace 清除，Esc 取消。'
        : hint + '。點擊欄位可重新錄製。';
    }
    record.addEventListener('focus', keyHelp);
    record.addEventListener('blur', keyHelp);
    record.addEventListener('keydown', (e) => {
      if (e.isComposing || e.keyCode === 229) return;
      edit.shortcut = window.shortcutControls.get(record);
      sync(false);
    });
    get('keyDefault').onclick = () => {
      edit.shortcut = '';
      window.shortcutControls.set(record, '');
      sync(false);
    };
    for (const [title, entries] of M.ICON_GROUPS) {
      const group = el('optgroup');
      group.label = title;
      for (const [glyph, name] of entries) group.append(new Option(glyph + ' ' + name, glyph));
      get('btnIcon').append(group);
    }
    function tab(key) {
      for (const b of all('[data-page]')) {
        const on = b.dataset.page === key;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', String(on));
        get(b.dataset.page).hidden = !on;
      }
    }
    all('[data-page]').forEach((b) => (b.onclick = () => tab(b.dataset.page)));
    all('[data-mode]').forEach(
      (b) =>
        (b.onclick = () => {
          edit.favoriteView = b.dataset.mode;
          actionList();
          sync();
        })
    );
    get('buttonSwitch').onclick = () => {
      edit.enabled = !edit.enabled;
      sync(false);
    };
    for (const [field, key] of [
      ['actName', 'label'],
      ['prefill', 'query'],
      ['look', 'buttonDisplay'],
      ['btnIcon', 'icon'],
    ]) {
      get(field).oninput = (e) => {
        edit[key] = e.target.value;
        sync(field === 'actName' || field === 'prefill');
      };
    }
    function layout(patch) {
      Object.assign(edit.favoritePanel, patch);
      sync();
    }
    all('[data-select]').forEach((b) => (b.onclick = () => layout({ interaction: b.dataset.select })));
    get('order').onchange = (e) => layout({ descending: e.target.value === 'desc' });
    get('density').onchange = (e) => layout({ density: e.target.value });
    get('pathsOn').onchange = (e) => layout({ compact: !e.target.checked });
    get('onTop').onclick = () => layout({ onTop: !edit.favoritePanel.onTop });
    get('keepSize').onchange = (e) =>
      layout(P.normalize({ ...edit.favoritePanel, remember: e.target.checked }));
    get('resetSize').onclick = () =>
      layout({
        side: P.defaults.side,
        width: P.defaults.width,
        height: P.defaults.height,
        customSize: false,
      });
    get('sideWidth').oninput = (e) => layout({ side: +e.target.value });
    function layoutUI() {
      const prefs = edit.favoritePanel;
      const click = prefs.interaction === 'click';
      get('selectInfo').textContent = click
        ? '滑過只會反白，單擊後切換清單。'
        : '停留 200 毫秒預覽，點擊固定，再按一次解除。';
      for (const b of all('[data-select]')) {
        const on = b.dataset.select === prefs.interaction;
        b.classList.toggle('selected', on);
        b.setAttribute('aria-pressed', String(on));
      }
      get('nativeInfo').hidden = edit.favoriteView !== 'native';
      get('sideWidth').value = prefs.side;
      get('sizeLabel').value = prefs.side + ' px';
      get('sideWidth').disabled = !prefs.remember;
      get('density').value = prefs.density;
      get('order').value = prefs.descending ? 'desc' : 'asc';
      get('pathsOn').checked = !prefs.compact;
      get('onTop').setAttribute('aria-checked', String(prefs.onTop));
      get('keepSize').checked = prefs.remember;
      get('memoryHelp').textContent = prefs.remember
        ? '每個面板分開記憶尺寸。'
        : '仍可拖曳調整，下次開啟回復預設尺寸。';
    }
    function error(message) {
      get('invalid').hidden = !message;
      get('invalid').textContent = message;
    }
    function sync(refresh = true) {
      keyHelp();
      layoutUI();
      const selected = edit.tags;
      get('dirty').hidden = !dirty();
      get('buttonSwitch').setAttribute('aria-checked', String(edit.enabled));
      get('look').disabled = !edit.enabled;
      get('btnIcon').disabled = !edit.enabled || edit.buttonDisplay === 'text';
      for (const b of all('[data-mode]')) {
        const on = edit.favoriteView === b.dataset.mode;
        b.classList.toggle('selected', on);
        b.setAttribute('aria-pressed', String(on));
      }
      get('nScope').textContent = selected[0] === null ? '全部' : selected.length;
      const n =
        Object.values(edit.menuItems).filter(Boolean).length +
        Number(edit.favoriteView === 'panel' && edit.singleCopy);
      get('nActions').textContent = n;
      get('noActions').disabled = !n;
      let problem = '';
      try {
        value(edit, previous, id);
        if (
          edit.label.trim().toLocaleLowerCase() !== previous?.label.toLocaleLowerCase() &&
          duplicateName(edit.label)
        )
          throw Error('已有同名收藏面板，請換一個名稱。');
        if (
          edit.shortcut &&
          settings.floatingQuickActions.some((a) => a.id !== id && a.shortcut === edit.shortcut)
        )
          throw Error('這組快捷鍵已使用，請更換。');
        if (!edit.label.trim()) throw Error('請在基本設定輸入動作名稱。');
        if (selected.every((k) => !catalog.has(k)))
          throw Error('所選標籤均已失效，請在「收藏範圍」重新選擇。');
      } catch (e) {
        problem = e.message;
      }
      error(problem);
      get('save').disabled = get('saveOnly').disabled = !!problem || saving;
      const style = edit.buttonDisplay,
        caption = [style !== 'text' && edit.icon, style !== 'icon' && edit.label].filter(Boolean).join(' ');
      const meta = get('previewMeta'),
        keys = el('span', 'caps');
      if (edit.shortcut)
        for (const key of window.globalShortcutModel.display(edit.shortcut).split('+'))
          keys.append(el('kbd', '', key));
      else keys.append('未設定快捷鍵');
      meta.replaceChildren(
        '工具列',
        el('span', 'icon-demo', el('span', 'trunc', edit.enabled ? caption : '已隱藏')),
        el('i', 'vline'),
        keys
      );
      if (edit.enabled && !settings.floatingShowQuickActions) meta.append('自訂快捷按鈕總開關已關閉');
      if (edit.favoriteView === 'native') meta.append('原生選單示意');
      if (refresh) {
        get('sampleResult').textContent = '';
        const action = { ...edit, tagKeys: selected };
        preview.update({ catalog, action, limit: data.limit, pinEnabled: data.pinEnabled });
      }
    }
    const visible = () =>
      choices.filter(
        (g) =>
          (!get('chosenOnly').checked || edit.tags.includes(g.key)) &&
          g.name.toLocaleLowerCase().includes(get('findTag').value.trim().toLocaleLowerCase())
      );
    function choose(tags) {
      edit.tags = [...new Set(tags)];
      displayChoices();
      sync();
    }
    let stopOrder;
    function moveTag(i, to) {
      if (to < 0 || to >= edit.tags.length) return;
      choose(P.move(edit.tags, i, to));
      get('chipBox').children[to]?.focus();
    }
    function displayChoices() {
      stopOrder?.();
      const tags = edit.tags,
        allFiles = tags[0] === null;
      get('allFiles').checked = allFiles;
      get('clearTags').disabled = !tags.length;
      get('chosenCount').textContent = allFiles ? '（全部）' : '（' + tags.length + ' / 100）';
      const chips = get('chipBox');
      chips.replaceChildren();
      get('orderInfo').hidden = allFiles || tags.length < 2;
      chips.classList.toggle('ordered', tags.length > 1);
      if (!allFiles)
        tags.forEach((key, i) => {
          const title = catalog.get(key)?.name ?? key + '（已失效）';
          const remove = button(
            '移除 ' + title,
            '',
            () => {
              choose(tags.filter((t) => t !== key));
              (
                chips.children[Math.min(i, chips.children.length - 1)]?.querySelector('button:enabled') ||
                get('findTag')
              ).focus();
            },
            icon('x')
          );
          const chip = el('span', 'chip', dot(i), el('span', 'trunc', title), remove);
          chip.title = title;
          chip.tabIndex = 0;
          chip.setAttribute('aria-label', title + '，第 ' + (i + 1) + ' 個標籤');
          remove.dataset.orderButton = '';
          if (tags.length > 1) {
            chip.prepend(icon('handle', 's'));
            const up = button('上移 ' + title, '', () => moveTag(i, i - 1), icon('up'));
            const down = button('下移 ' + title, '', () => moveTag(i, i + 1), icon('lower'));
            up.disabled = i === 0;
            down.disabled = i === tags.length - 1;
            up.dataset.orderButton = down.dataset.orderButton = '';
            remove.before(up, down);
          }
          chips.append(chip);
        });
      stopOrder = window.favoritePanelControls.order(chips, [...chips.children], moveTag);
      const list = get('tagOptions'),
        shown = visible(),
        y = list.scrollTop;
      const active = root.activeElement,
        index = [...list.querySelectorAll('input')].indexOf(active);
      const checked = shown.map((g) => {
        const input = el('input');
        input.type = 'checkbox';
        input.checked = tags.includes(g.key);
        input.disabled = !!g.missing && !input.checked;
        input.onchange = () =>
          choose(
            input.checked ? [...tags.filter((k) => k !== null), g.key] : tags.filter((k) => k !== g.key)
          );
        return el(
          'label',
          'pick' + (g.missing ? ' missing' : ''),
          input,
          dot(input.checked ? tags.indexOf(g.key) : 5),
          el('span', '', g.name),
          el('span', 'total', g.missing ? '已失效' : String(g.items.length))
        );
      });
      list.replaceChildren(
        ...(checked.length
          ? checked
          : [
              el(
                'small',
                '',
                allFiles && get('chosenOnly').checked ? '目前使用全部收藏。' : '沒有符合的標籤'
              ),
            ])
      );
      list.scrollTop = y;
      if (index >= 0)
        (checked[Math.min(index, checked.length - 1)]?.querySelector('input') || get('findTag')).focus({
          preventScroll: true,
        });
      get('selectVisible').disabled = !shown.some((g) => !g.missing && !tags.includes(g.key));
    }
    get('allFiles').onchange = (e) => {
      get('chosenOnly').checked = false;
      choose(e.target.checked ? [null] : []);
    };
    get('chosenOnly').onchange = displayChoices;
    get('findTag').oninput = () => {
      get('tagOptions').scrollTop = 0;
      displayChoices();
    };
    get('clearTags').onclick = () => {
      get('chosenOnly').checked = false;
      get('findTag').value = '';
      choose([]);
    };
    get('selectVisible').onclick = () =>
      choose([
        ...edit.tags.filter((k) => k !== null),
        ...visible()
          .filter((g) => !g.missing)
          .map((g) => g.key),
      ]);
    function actionList() {
      get('actions').querySelector('h2').textContent =
        edit.favoriteView === 'native' ? '原生選單顯示的操作' : '面板顯示的操作';
      const entries = [];
      const definitions = { ...M.MENU_ITEMS };
      if (edit.favoriteView === 'panel') {
        definitions.singleCopy = '複製單一項目資訊';
        definitions.pin = '釘選為桌面便條';
      }
      for (const [key, title] of Object.entries(definitions)) {
        const input = el('input');
        input.type = 'checkbox';
        input.setAttribute('aria-label', title);
        input.checked = key === 'singleCopy' ? edit.singleCopy : edit.menuItems[key];
        input.onchange = () => {
          if (key === 'singleCopy') edit.singleCopy = input.checked;
          else edit.menuItems[key] = input.checked;
          sync();
        };
        const desc =
          key === 'pin' && !data.pinEnabled
            ? '全域便條設定已停用此來源。此偏好會保留，操作暫時隱藏。'
            : key === 'pin' && edit.favoriteView === 'native'
              ? '只釘選完整標籤，搜尋條件不會縮小範圍。取消勾選可隱藏此操作。'
              : key === 'batchOpen' && edit.favoriteView === 'native'
                ? '原生選單只開啟篩選後可用的項目。'
                : descriptions[key];
        entries.push(
          el(
            'label',
            'allow',
            icon(V.icons[key] || 'file'),
            el('span', 'grow', el('b', '', title), el('small', '', desc)),
            input
          )
        );
      }
      get('actionList').replaceChildren(...entries);
    }
    get('noActions').onclick = () => {
      for (const k of Object.keys(edit.menuItems)) edit.menuItems[k] = false;
      if (edit.favoriteView === 'panel') edit.singleCopy = false;
      actionList();
      sync();
    };
    function reset() {
      edit = structuredClone(initial);
      get('actName').value = edit.label;
      get('prefill').value = edit.query;
      get('look').value = edit.buttonDisplay;
      get('btnIcon').value = edit.icon;
      window.shortcutControls.set(record, edit.shortcut);
      get('findTag').value = '';
      get('chosenOnly').checked = false;
      displayChoices();
      actionList();
      sync();
    }
    get('reset').onclick = reset;
    get('jump').onclick = () => root.querySelector('.reviewcard').scrollIntoView({ block: 'start' });
    get('jumpBack').onclick = () => {
      dialog.scrollTop = 0;
      root.querySelector('.stabs .on').focus();
    };
    function leave(after) {
      if (saving) return;
      if (dirty() && !window.confirm('放棄未儲存的變更？原有快捷動作不會變更。')) return;
      dialog.close();
      after?.();
    }
    dialog.oncancel = (e) => {
      e.preventDefault();
      leave();
    };
    dialog.onclose = () => {
      stopOrder?.();
      preview.destroy();
      dialog.remove();
    };
    get('backManager').onclick = () => leave(() => window.favoritePanelsManager.open());
    get('cancel').onclick = () => leave();
    get('otherType').onclick = () => leave(otherType);
    dialog.addEventListener('keydown', (event) => event.stopPropagation());
    async function save(launch) {
      if (saving) return;
      try {
        const input = value(edit, previous, id);
        saving = true;
        get('settings').inert = true;
        const result = await window.desktopAPI.saveFavoriteAction(input, previous);
        dialog.close();
        complete(result, null, launch);
      } catch (e) {
        saving = false;
        get('settings').inert = false;
        error(e.message || String(e));
        dialog.scrollTop = 0;
        return;
      }
      if (launch)
        try {
          await window.desktopAPI.runQuickAction(id);
        } catch (e) {
          complete(null, '已儲存，但試用未完成。' + e.message);
        }
    }
    get('saveOnly').onclick = () => save(false);
    get('save').onclick = () => save(true);
    dialog.append(host);
    document.body.append(dialog);
    try {
      await styled;
      reset();
      tab(firstTab);
      dialog.showModal();
      if (firstTab === 'basic') get('actName').focus();
      else root.querySelector('.stabs .on').focus();
    } catch (error) {
      dialog.remove();
      throw error;
    }
  }
  window.favoritesQuickSettings = Object.freeze({ open });
})();
