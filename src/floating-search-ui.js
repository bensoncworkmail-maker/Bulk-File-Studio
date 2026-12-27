'use strict';
(() => {
  const $ = (id) => document.getElementById(id),
    api = window.floatingSearchAPI;
  let timer,
    request = 0,
    offset = 0,
    busy = false,
    initialized = false,
    version,
    composing = false;
  const S = window.floatingSearchState || globalThis.floatingSearchState;
  let modeBase = null,
    customMode = window.searchDisplay.normalize().custom;
  let remember = true,
    datePresetId = '',
    tablePresets = [],
    saveQueue = Promise.resolve();
  const C = window.searchCriteriaModel || globalThis.searchCriteriaModel,
    P = window.searchDatePresets || globalThis.searchDatePresets;
  let datePresets = P.normalize(),
    presetButtons = [];
  let criteria = C.normalize(),
    defaults = C.normalize(),
    tables = [],
    tableChecks = [],
    sourceChecks = [],
    filtersInitialized = false;
  const node = (tag, text) => {
      const item = document.createElement(tag);
      if (text !== undefined) item.textContent = text;
      return item;
    },
    theme = (value) => {
      document.documentElement.dataset.theme = value.theme;
      document.documentElement.style.fontSize = (value.fontSize || '13') + 'px';
    };
  function button(text, action) {
    const item = node('button', text);
    item.type = 'button';
    item.disabled = busy;
    item.addEventListener('click', async () => {
      if (busy) return;
      busy = true;
      lock();
      try {
        await action();
      } catch (error) {
        $('floating-search-status').textContent = String(error.message || error);
      } finally {
        busy = false;
        lock();
      }
    });
    return item;
  }
  function lock() {
    for (const root of [
      $('q-actions'),
      $('floating-search-results'),
      $('floating-date-presets'),
      $('floating-table-presets')
    ])
      for (const button of root.querySelectorAll('button'))
        button.disabled = busy || button.dataset.unavailable === 'true';
  }
  let saveTimer,
    saveVersion = 0;
  function savedMessage(text, ok = false) {
    clearTimeout(saveTimer);
    const status = $('floating-search-save-status');
    status.textContent = text;
    status.dataset.success = String(ok);
    saveTimer = setTimeout(() => (status.textContent = ''), ok ? 1600 : 5000);
  }
  function persistConditions(reset = false) {
    if (modeBase || !remember || !api.saveState) return;
    const ticket = ++saveVersion;
    let value;
    try {
      value = reset
        ? null
        : S.normalize(
            {
              criteria: readFilters(),
              kind: $('floating-search-kind').value,
              includeRelated: $('floating-search-related').checked,
              datePresetId
            },
            true
          );
    } catch {
      savedMessage('條件有誤，尚未記住本次變更。');
      return;
    }
    saveQueue = saveQueue
      .catch(() => {})
      .then(() => api.saveState(value))
      .then((result) => {
        if (ticket !== saveVersion) return;
        const ok = result?.saved !== false;
        savedMessage(ok ? (reset ? '已恢復搜尋預設。' : '已記住搜尋條件。') : '條件未記住，記憶功能已停用。', ok);
      })
      .catch((error) => {
        if (ticket === saveVersion) savedMessage('條件儲存失敗：' + String(error.message || error));
      });
  }
  function renderTablePresets() {
    const root = $('floating-table-presets');
    root.replaceChildren();
    for (const preset of tablePresets.filter((item) => item.enabled)) {
      const control = button(preset.label, () => {
        const current = readFilters();
        criteria = C.normalize({ ...current, tableMode: preset.tableMode, sheetIds: preset.sheetIds });
        renderFilters();
        offset = 0;
        persistConditions();
        closePanels();
        return run();
      });
      control.dataset.presetId = preset.id;
      control.title = preset.tableMode === 'all' ? '全部表格' : '勾選 ' + preset.sheetIds.length + ' 張表格';
      root.append(control);
    }
    root.hidden = !root.children.length;
    if (filtersInitialized) updateFilterSummary();
  }
  function updateFilterSummary() {
    syncPicks();
    try {
      const c = readFilters(),
        parts = [
          c.tableMode === 'selected' ? '指定 ' + c.sheetIds.length + ' 張表格' : '全部表格',
          c.modifiedFrom || c.modifiedTo ? (c.modifiedFrom || '不限') + ' ～ ' + (c.modifiedTo || '不限') : '日期不限'
        ];
      if (sourceChecks.some((item) => !item.check.checked))
        parts.push(sourceChecks.filter((item) => item.check.checked).length + ' 種來源');
      for (const [key, label] of [
        ['includeNotes', '不比對筆記'],
        ['includeTags', '不比對標籤'],
        ['includePaths', '不比對位置']
      ])
        if (!c[key]) parts.push(label);
      $('floating-criteria-summary').textContent = parts.join(' · ');
      $('floating-criteria-summary').title = parts.join(' · ');
    } catch {
      $('floating-criteria-summary').textContent = '日期範圍有誤，請展開修正';
    }
    const selected = tableChecks.filter((item) => item.check.checked).map((item) => item.id);
    for (const control of $('floating-table-presets').querySelectorAll('button')) {
      const preset = tablePresets.find((item) => item.id === control.dataset.presetId);
      control.setAttribute(
        'aria-pressed',
        String(
          preset?.tableMode === $('floating-criteria-tableMode').value &&
            (preset.tableMode === 'all' ||
              (preset.sheetIds.length === selected.length && preset.sheetIds.every((id) => selected.includes(id))))
        )
      );
    }
    for (const item of presetButtons) {
      const range = P.range(item.preset);
      item.button.setAttribute(
        'aria-pressed',
        String(
          $('floating-criteria-modifiedFrom').value === range.modifiedFrom &&
            $('floating-criteria-modifiedTo').value === range.modifiedTo
        )
      );
    }
  }
  function renderDatePresets() {
    const root = $('floating-date-presets');
    root.replaceChildren();
    presetButtons = [];
    for (const preset of datePresets.filter((item) => item.enabled)) {
      const control = button(preset.label, () => {
        datePresetId = preset.id;
        const range = P.range(preset);
        $('floating-criteria-modifiedFrom').value = range.modifiedFrom;
        $('floating-criteria-modifiedTo').value = range.modifiedTo;
        offset = 0;
        persistConditions();
        closePanels();
        return run();
      });
      const range = P.range(preset);
      control.title = range.modifiedFrom ? range.modifiedFrom + ' ～ ' + range.modifiedTo : '清除修改日期範圍';
      control.setAttribute('aria-label', preset.label + '：' + control.title);
      root.append(control);
      presetButtons.push({ preset, button: control });
    }
    root.hidden = !presetButtons.length;
    if (filtersInitialized) updateFilterSummary();
  }
  function receiveSettings(data) {
    if (data.customMode && JSON.stringify(data.customMode) !== JSON.stringify(customMode)) {
      customMode = data.customMode;
      if (modeBase && $('q-quick').value === 'custom') applyQuick('custom');
    }
    theme(data);
    if (data.rememberConditions !== undefined) remember = data.rememberConditions !== false;
    if (data.tablePresets !== undefined) {
      tablePresets = S.tablePresets(data.tablePresets);
      renderTablePresets();
    }
    if (data.criteria) defaults = C.normalize(data.criteria);
    if (data.tables && JSON.stringify(data.tables) !== JSON.stringify(tables)) {
      try {
        const current = readFilters();
        tables = data.tables;
        criteria = current;
        renderFilters();
        if (modeBase) applyQuick($('q-quick').value);
      } catch {
        /* Keep the unsaved date draft visible for correction. */
      }
    }
    if (data.datePresets !== undefined) {
      datePresets = P.normalize(data.datePresets);
      renderDatePresets();
    }
  }
  function renderFilters() {
    for (const key of ['modifiedFrom', 'modifiedTo']) $('floating-criteria-' + key).value = criteria[key];
    for (const key of ['includeNotes', 'includeTags', 'includePaths'])
      $('floating-criteria-' + key).checked = criteria[key];
    $('floating-criteria-tableMode').value = criteria.tableMode;
    $('floating-criteria-tables').hidden = criteria.tableMode !== 'selected';
    const root = $('floating-criteria-tables');
    root.replaceChildren();
    tableChecks = [];
    for (const table of [
      ...tables,
      ...criteria.sheetIds
        .filter((id) => !tables.some((table) => table.id === id))
        .map((id) => ({ id, name: '表格已移除（' + id.slice(0, 8) + '）' }))
    ]) {
      const label = node('label'),
        check = node('input');
      check.type = 'checkbox';
      check.checked = criteria.sheetIds.includes(table.id);
      check.addEventListener('change', filterChanged);
      label.append(check, node('span', (table.parentSheetId ? '↳ ' : '') + table.name));
      root.append(label);
      tableChecks.push({ id: table.id, check });
    }
    for (const item of sourceChecks) item.check.checked = criteria.sources.includes(item.key);
    updateFilterSummary();
  }
  function readFilters() {
    return C.normalize(
      {
        tableMode: $('floating-criteria-tableMode').value,
        sheetIds: tableChecks.filter((item) => item.check.checked).map((item) => item.id),
        modifiedFrom: $('floating-criteria-modifiedFrom').value,
        modifiedTo: $('floating-criteria-modifiedTo').value,
        includeNotes: $('floating-criteria-includeNotes').checked,
        includeTags: $('floating-criteria-includeTags').checked,
        includePaths: $('floating-criteria-includePaths').checked,
        sources: sourceChecks.filter((item) => item.check.checked).map((item) => item.key)
      },
      true
    );
  }
  function filterChanged(event) {
    if (['floating-criteria-modifiedFrom', 'floating-criteria-modifiedTo'].includes(event?.target?.id))
      datePresetId = '';
    offset = 0;
    persistConditions();
    $('floating-criteria-tables').hidden = $('floating-criteria-tableMode').value !== 'selected';
    return run();
  }
  const sourceLabels = { records: '紀錄', paths: '位置', favorites: '收藏', tags: '標籤', structure: '表格' };
  for (const [key, labelText] of Object.entries(sourceLabels)) {
    const label = node('label'),
      check = node('input');
    check.type = 'checkbox';
    check.addEventListener('change', filterChanged);
    label.append(check, node('span', labelText));
    $('floating-criteria-sources').append(label);
    sourceChecks.push({ key, check });
  }
  for (const key of ['tableMode', 'modifiedFrom', 'modifiedTo', 'includeNotes', 'includeTags', 'includePaths'])
    $('floating-criteria-' + key).addEventListener('change', filterChanged);
  $('floating-criteria-reset').addEventListener('click', () => {
    modeBase = null;
    $('q-quick').value = 'general';
    $('q-quick').dataset.set = 'false';
    $('q-order').value = 'relevance';
    criteria = C.normalize(defaults);
    datePresetId = '';
    $('floating-search-kind').value = 'all';
    $('floating-search-related').checked = false;
    renderFilters();
    offset = 0;
    persistConditions(true);
    closePanels();
    return run();
  });
  function state(value) {
    const data = typeof value === 'string' ? { query: value } : value;
    if (!filtersInitialized) {
      if (data.customMode) customMode = data.customMode;
      defaults = C.normalize(data.criteria);
      remember = data.rememberConditions !== false;
      const last = remember ? S.normalize(data.lastState) : null;
      criteria = C.normalize(last?.criteria || defaults);
      datePresets = P.normalize(data.datePresets);
      datePresetId = last?.datePresetId || '';
      const datePreset = datePresets.find((item) => item.id === datePresetId);
      if (datePreset) criteria = C.normalize({ ...criteria, ...P.range(datePreset) });
      $('floating-search-kind').value = last?.kind || 'all';
      $('floating-search-related').checked = last?.includeRelated === true;
      tablePresets = S.tablePresets(data.tablePresets);
      tables = data.tables || [];
      filtersInitialized = true;
      renderTablePresets();
      $('floating-search-filters').open = data.filtersExpanded === true;
      datePresets = P.normalize(data.datePresets);
      renderDatePresets();
      renderFilters();
    }
    initialized = true;
    version = data.version;
    theme(data);
    document.documentElement.dataset.anchored = String(data.anchored === true);
    $('floating-search-query').value = data.query;
    $('floating-search-query').focus();
    return data;
  }
  const { ic, mark } = window.searchStudio;
  const root = $('floating-search-results'),
    query = $('floating-search-query'),
    kind = $('floating-search-kind'),
    related = $('floating-search-related'),
    bar = $('q-actions'),
    status = $('floating-search-status'),
    advanced = $('floating-search-filters');
  const panes = { layout: $('layout-panel'), date: $('date-panel'), table: $('table-panel'), advanced };
  let list = [],
    active,
    pendingAction = 0,
    menu;
  const detail = window.createFloatingSearchDetail({ root, query, criteria: () => criteria });
  function expand(entry, open) {
    if (!detail.available(entry)) return;
    if (entry !== active) select(entry);
    detail.expand(entry, open);
  }
  function closeMenu(restore = false) {
    if (!menu) return;
    menu.remove();
    menu = null;
    if (restore) active?.card.focus({ preventScroll: true });
  }
  function showMenu(entry, event) {
    if (busy || !list.includes(entry)) return;
    closeMenu();
    select(entry);
    const box = (menu = node('div'));
    box.id = 'q-menu';
    box.setAttribute('role', 'menu');
    box.setAttribute('aria-label', '結果操作');
    const details = makeControl(
      detail.visible() ? '收合詳情' : '展開詳情',
      () => {
        closeMenu(true);
        expand(entry, !detail.visible());
      },
      'list'
    );
    if (detail.available(entry)) box.append(details);
    for (const action of bar.querySelectorAll('button')) {
      box.append(
        makeControl(action.textContent, () => {
          closeMenu(true);
          action.click();
        })
      );
    }
    for (const b of box.children) b.setAttribute('role', 'menuitem');
    document.body.append(box);
    const rect = entry.card.getBoundingClientRect();
    box.style.left = Math.max(4, Math.min(event?.clientX || rect.left + 38, innerWidth - box.offsetWidth - 5)) + 'px';
    box.style.top = Math.max(4, Math.min(event?.clientY || rect.top + 10, innerHeight - box.offsetHeight - 5)) + 'px';
    box.children[0]?.focus({ preventScroll: true });
    box.addEventListener('keydown', (e) => {
      if (e.key === 'Tab') {
        closeMenu(true);
        return;
      }
      const i = [...box.children].indexOf(e.target),
        n = box.children.length;
      const next = { ArrowUp: (i + n - 1) % n, ArrowDown: (i + 1) % n, Home: 0, End: n - 1 }[e.key];
      if (next != null) {
        e.preventDefault();
        box.children[next].focus();
      }
    });
  }
  for (const event of ['pointerdown', 'focusin'])
    document.body.addEventListener(event, (e) => {
      if (menu && !menu.contains(e.target)) closeMenu();
    });
  const row = (...children) => {
    const box = node('div');
    box.className = 'line';
    box.append(...children);
    return box;
  };
  function showMessage(error) {
    status.textContent = String(error.message || error);
  }
  const exposed = (name) => (name === 'advanced' ? advanced.open : !panes[name].hidden);
  function showPanel(name, focus = true) {
    closeMenu();
    for (const [key, box] of Object.entries(panes)) {
      if (key === 'advanced') box.open = name === key;
      else box.hidden = name !== key;
      $('q-' + key).setAttribute('aria-expanded', String(name === key));
    }
    $('q-split').inert = bar.inert = Boolean(name);
    if (!focus) return;
    if (!name) query.focus();
    else panes[name].querySelector('.fly-body')?.querySelector('input,select,button')?.focus();
  }
  function closePanels() {
    showPanel('');
  }
  const reset = () => $('floating-criteria-reset').click();
  function makeControl(text, task, icon) {
    const b = node('button', text);
    b.type = 'button';
    if (icon) b.prepend(ic(icon, 15));
    b.addEventListener('click', async () => {
      try {
        await task();
      } catch (e) {
        showMessage(e);
      }
    });
    return b;
  }
  for (const [k, panel] of Object.entries(panes)) {
    const open = $('q-' + k);
    open.prepend(ic({ layout: 'layout', advanced: 'filter', date: 'calendar', table: 'sheet' }[k], 15));
    if (k !== 'advanced' && k !== 'layout') open.append(ic('down', 13));
    open.addEventListener('click', () => showPanel(exposed(k) ? '' : k));
    const close = makeControl('', closePanels, 'x');
    close.setAttribute('aria-label', '收合條件');
    panel.querySelector('h2').append(close);
    const footer = row();
    if (k === 'layout') footer.append(makeControl('還原詳情預設', detail.reset, 'refresh'));
    else if (k !== 'advanced')
      footer.append(
        makeControl('恢復搜尋預設', reset, 'refresh'),
        makeControl('編輯快捷', () => api.settings('presets'), 'settings')
      );
    else footer.append(makeControl('搜尋設定', () => api.settings('float'), 'settings'));
    const done = makeControl(
      '完成',
      () => {
        try {
          readFilters();
          closePanels();
        } catch (e) {
          showPanel('date');
          $('q-range-error').textContent = e.message;
        }
      },
      'check'
    );
    done.className = 'soft';
    footer.className = 'panel-actions';
    footer.append(done);
    panel.append(footer);
  }
  $('q-settings').append(ic('settings'));
  $('q-settings').addEventListener('click', () => api.settings('float').catch(showMessage));
  $('q-local').prepend(ic('shield', 14));
  for (const [id, tab] of [
    ['q-fields', 'fields'],
    ['q-custom', 'quick']
  ]) {
    $(id).addEventListener('click', () => {
      closePanels();
      api.settings(tab).catch(showMessage);
    });
  }
  function applyQuick(mode) {
    const select = $('q-quick');
    try {
      const base = modeBase || {
        criteria: readFilters(),
        kind: kind.value,
        includeRelated: related.checked,
        datePresetId,
        sort: $('q-order').value
      };
      const next = window.searchDisplay.quickMode(mode, base, tables, customMode);
      modeBase = mode === 'general' ? null : base;
      criteria = C.normalize(next.criteria);
      kind.value = next.kind;
      related.checked = next.includeRelated;
      datePresetId = next.datePresetId;
      $('q-order').value = next.sort;
      select.dataset.set = String(!!modeBase);
      offset = 0;
      renderFilters();
      renderDatePresets();
      renderTablePresets();
      closePanels();
      return run();
    } catch (e) {
      select.value = 'general';
      showMessage(e);
    }
  }
  $('q-quick').addEventListener('change', (e) => applyQuick(e.target.value));
  $('q-box').prepend(ic('search'));
  $('q-run').prepend(ic('search'));
  $('q-reset').append(ic('refresh', 14));
  $('q-scope').addEventListener('click', () => showPanel('advanced'));
  $('q-reset').addEventListener('click', reset);
  $('q-no-date').addEventListener('click', () => {
    datePresetId = '';
    $('floating-criteria-modifiedFrom').value = '';
    $('floating-criteria-modifiedTo').value = '';
    closePanels();
    return filterChanged();
  });
  $('q-rel').addEventListener('click', () => {
    related.checked = false;
    return filterChanged();
  });
  for (const id of ['q-all', 'q-none'])
    $(id).addEventListener('click', () => {
      for (const t of tableChecks) t.check.checked = id === 'q-all';
      return filterChanged();
    });
  function syncPicks() {
    $('q-range-error').textContent = '';
    const from = $('floating-criteria-modifiedFrom').value,
      to = $('floating-criteria-modifiedTo').value;
    const selected = tableChecks.filter((t) => t.check.checked),
      all = $('floating-criteria-tableMode').value === 'all';
    const preset = datePresets.find((p) => p.enabled && p.id === datePresetId);
    const group = tablePresets.find(
      (p) =>
        p.enabled &&
        p.tableMode === 'selected' &&
        selected.length === p.sheetIds.length &&
        selected.every((t) => p.sheetIds.includes(t.id))
    );
    const tab = all
      ? '全部表格'
      : group?.label ||
        tables.find((t) => selected.length === 1 && t.id === selected[0].id)?.name ||
        '指定 ' + selected.length + ' 張表格';
    const period = preset?.label || (!from && !to ? '不限日期' : from === to ? from : '自訂日期');
    for (const [id, text, title, set] of [
      ['q-table', tab, '表格範圍 · ' + tab, !all],
      ['q-date', period, '修改日期 · ' + (from || '不限') + ' 至 ' + (to || '不限'), !!(from || to)]
    ]) {
      const b = $(id);
      b.querySelector('span').textContent = text;
      b.title = title;
      b.setAttribute('aria-label', title);
      b.dataset.set = String(set);
    }
    $('q-checks').hidden = all;
    const options = sourceChecks.filter(
      (t) =>
        t.check.checked &&
        (kind.value === 'all' || kind.value === t.key) &&
        (t.key !== 'paths' || $('floating-criteria-includePaths').checked) &&
        (t.key !== 'tags' || $('floating-criteria-includeTags').checked)
    );
    const count =
      sourceChecks.filter((t) => !t.check.checked).length +
      ['includePaths', 'includeTags', 'includeNotes'].filter((k) => !$('floating-criteria-' + k).checked).length +
      Number(related.checked);
    $('q-scope').textContent = options.length + ' 種來源';
    $('q-scope').title = options.map((t) => sourceLabels[t.key]).join('、') || '請調整搜尋來源';
    $('q-advanced').querySelector('span').textContent = count ? '篩選 ' + count : '篩選';
    $('q-advanced').dataset.set = String(count > 0);
    $('q-rel').hidden = !related.checked;
    $('q-reset').hidden = !count && all && !from && !to && kind.value === 'all';
    $('q-memory').textContent = remember ? '只記住有效條件，不儲存搜尋文字。' : '已停用記住上次條件。';
  }
  function invalidate() {
    closeMenu();
    list = [];
    active = null;
    detail.select(null);
    $('q-unavailable').hidden = false;
    root.replaceChildren();
    bar.replaceChildren();
    $('q-keys').textContent = '不掃描磁碟，不啟用 Everything';
    $('q-keys').title = '';
  }
  function clear() {
    query.value = '';
    query.focus();
    offset = 0;
    return run();
  }
  function select(entry, focus = false, explicit = false) {
    if (!entry) return;
    detail.select(entry, explicit);
    $('q-unavailable').hidden = true;
    if (active) {
      active.card.setAttribute('aria-current', 'false');
      active.card.tabIndex = -1;
      active.more.tabIndex = -1;
    }
    active = entry;
    const { card, item, more, act } = entry;
    card.tabIndex = 0;
    more.tabIndex = more.hidden ? -1 : 0;
    card.setAttribute('aria-current', 'true');
    if (focus) {
      card.focus({ preventScroll: true });
      card.scrollIntoView({ block: 'nearest' });
    }
    $('q-keys').textContent = '↑ ↓ 選取' + (detail.available(entry) ? '　Space 詳情' : '');
    $('q-keys').title = 'Ctrl + F 搜尋　↑ ↓ 選取　Space 詳情　Shift + F10 操作　Esc 收合或關閉';
    bar.replaceChildren();
    const file = ['favorite', 'path'].includes(item.kind);
    if (file) {
      const copy = button('複製路徑', act('copy'));
      copy.className = 'copy';
      copy.title = '複製路徑';
      bar.append(copy);
      if (item.kind === 'favorite' || item.favoriteId)
        bar.append(button('開啟', act('open')), button('定位', act('show')));
    }
    if (item.kind !== 'path') {
      const visit = button('在主視窗開啟', act('visit'));
      visit.className = 'soft visit';
      visit.prepend(ic('external', 15));
      visit.title = '在主視窗開啟（Enter）';
      bar.append(visit);
    }
  }
  function entrySummaryRepeated(item, summary) {
    // Only suppress an inline excerpt if the full text also appears below it.
    const excerpt = summary.replace(/^…|…$/g, '').trim();
    if (!excerpt) return false;
    return [item.notes, item.path, ...(item.fields || []).map((f) => f.value)].some(
      (text) => text && String(text).replace(/\s+/gu, ' ').includes(excerpt)
    );
  }
  function resultRow(result, section, item, index, ticket) {
    const card = node('article'),
      title = node('h3'),
      body = node('div'),
      sub = node('p');
    card.tabIndex = -1;
    card.setAttribute('aria-label', item.title);
    const file = item.kind === 'path',
      related = item.match && item.match !== '直接符合';
    const hit = (t) => mark(t, query.value, false);
    title.append(file || item.kind === 'favorite' ? window.searchStudio.fileName(item.title, hit) : hit(item.title));
    title.title = item.title;
    const titleLine = row(title);
    if (file && !item.favoriteId) {
      const badge = node('small', '僅複製');
      badge.className = 'q-copy-only';
      titleLine.append(badge);
    }
    const context =
      item.context ||
      (file
        ? item.recordCount + ' 筆引用'
        : item.kind === 'favorite'
          ? item.type === 'folder'
            ? '資料夾'
            : '檔案'
          : '');
    if (context && (!file || item.favoriteId)) titleLine.append(node('small', context));
    const reason = window.searchStudio.matchLabel(item);
    let summary = item.summary || context;
    if (item.kind === 'tag') summary = '收藏 ' + item.favoriteCount + ' 項 · 紀錄 ' + item.recordCount + ' 筆';
    if (item.path) summary = criteria.includePaths ? item.path : context;
    if (related && item.masters?.length) summary = '所屬 ' + item.masters.map((m) => m.title || m).join('、');
    if (item.excerpt && item.excerpt !== item.title) summary = item.excerpt;
    if (item.kind === 'record' && window.searchStudio.repeatsPreview(item, summary)) summary = '';
    if (reason) sub.append(node('b', reason));
    if (summary) sub.append(related ? node('span', summary) : hit(summary));
    if (summary && entrySummaryRepeated(item, summary)) sub.className = 'q-repeated';
    sub.hidden = !summary && !reason;
    sub.title = summary;
    const entry = { card, item, body, facts: detail.facts(item), locations: detail.locations(item) };
    entry.act = (method) => async () => {
      if (ticket !== request || !list.includes(entry)) return;
      const current = ++pendingAction;
      try {
        const reply = await api.action(result.token, section.kind, index, method);
        if (current === pendingAction && ticket === request) status.textContent = reply.message;
      } catch (e) {
        if (current === pendingAction && ticket === request) showMessage(e);
      }
    };
    const more = (entry.more = button('', () => {
      if (ticket !== request) return;
      expand(entry, active !== entry || !detail.visible());
      card.focus({ preventScroll: true });
    }));
    more.setAttribute('aria-expanded', 'false');
    more.setAttribute('aria-label', '查看詳情 · ' + item.title);
    more.append(ic('next', 15));
    more.tabIndex = -1;
    more.hidden = !detail.available(entry);
    const tile = window.searchStudio.tile(item);
    tile.classList.add('q-icon');
    const text = node('div');
    text.className = 'text';
    text.append(titleLine, sub);
    const preview = window.searchStudio.previewLines(item, hit, (f) =>
      entry.act({ copy: 'preview', index: item.preview.indexOf(f) })()
    );
    if (preview) text.append(preview);
    body.className = 'inside';
    body.hidden = true;
    card.append(row(tile, text, more), body);
    card.addEventListener('focus', () => {
      if (!busy && entry !== active) select(entry);
    });
    card.addEventListener('click', (e) => {
      if (body.contains(e.target) || more.contains(e.target) || window.getSelection()?.toString()) return;
      if (!busy && e.detail !== 2) select(entry, true, true);
    });
    if (item.kind === 'record')
      card.addEventListener('dblclick', (e) => {
        if (entry !== active || busy || e.target.closest('button,.inside') || window.getSelection()?.toString()) return;
        bar.querySelector('.visit')?.click();
      });
    card.addEventListener('contextmenu', (e) => {
      if (body.contains(e.target)) return;
      e.preventDefault();
      showMenu(entry, e);
    });
    list.push(entry);
    return card;
  }
  function render(result, ticket) {
    const hasFilters =
      criteria.modifiedFrom ||
      criteria.modifiedTo ||
      criteria.tableMode === 'selected' ||
      sourceChecks.some((s) => !s.check.checked);
    const idle = !hasFilters && !query.value.trim();
    status.textContent =
      (idle ? '等待搜尋' : result.total + ' 項結果') +
      (result.warnings?.length ? ' · ' + result.warnings.join('；') : '');
    for (const section of result.sections.filter((s) => s.total)) {
      const block = node('section'),
        heading = node('h2', section.label);
      heading.append(node('small', section.total));
      const group = row(heading);
      group.className = 'group';
      if (kind.value !== 'all' && section.total > result.limit) {
        const previous = button('上一頁', () => {
            offset = Math.max(0, section.offset - result.limit);
            return run();
          }),
          next = button('下一頁', () => {
            offset = section.offset + result.limit;
            return run();
          });
        previous.dataset.unavailable = String(section.offset === 0);
        next.dataset.unavailable = String(section.offset + result.limit >= section.total);
        previous.disabled = busy || section.offset === 0;
        next.disabled = busy || section.offset + result.limit >= section.total;
        group.append(
          previous,
          node(
            'small',
            Math.floor(section.offset / result.limit) + 1 + ' / ' + Math.ceil(section.total / result.limit)
          ),
          next
        );
      }
      const items = node('div');
      if (kind.value === 'all') {
        const fold = button('', () => {
          items.hidden = !items.hidden;
          fold.setAttribute('aria-expanded', String(!items.hidden));
          if (items.hidden && active && items.contains(active.card)) {
            active.card.setAttribute('aria-current', 'false');
            active.card.tabIndex = active.more.tabIndex = -1;
            active = null;
            detail.select(null);
            $('q-unavailable').hidden = false;
            bar.replaceChildren();
            select(list.find((x) => !x.card.parentElement.hidden));
          } else if (!active) select(list.find((x) => !x.card.parentElement.hidden));
        });
        fold.append(ic('down', 13));
        fold.setAttribute('aria-label', '展開或收合' + section.label);
        fold.setAttribute('aria-expanded', 'true');
        group.prepend(fold);
        heading.addEventListener('click', () => fold.click());
        if (section.total > result.limit)
          group.append(
            button('查看全部', () => {
              kind.value = section.kind;
              return filterChanged();
            })
          );
      }
      for (const [index, item] of section.items.entries())
        items.append(resultRow(result, section, item, index, ticket));
      block.append(group, items);
      root.append(block);
    }
    if (list.length) select(list[0]);
    else if (!result.total) {
      const empty = node('div');
      empty.className = 'empty';
      empty.append(
        ic('search', 26),
        node('h3', idle ? '想找哪一筆資料？' : '找不到符合的資料'),
        node(
          'p',
          idle
            ? '輸入關鍵字，或選擇表格、日期直接瀏覽。'
            : modeBase && (!criteria.sources.length || (criteria.tableMode === 'selected' && !criteria.sheetIds.length))
              ? '目前範圍沒有符合的來源或表格。請切換一般查詢，或至快速查詢設定指定表格。'
              : '請試試其他關鍵字或調整條件。'
        )
      );
      const actions = row();
      if (idle)
        actions.append(
          button('選擇表格', () => showPanel('table')),
          button('選擇日期', () => showPanel('date'))
        );
      else {
        if (query.value) actions.append(button('清除文字', clear));
        actions.append(button('恢復搜尋預設', reset));
      }
      empty.append(actions);
      root.append(empty);
    }
    root.scrollTop = 0;
  }

  async function run() {
    clearTimeout(timer);
    if (composing) return;
    updateFilterSummary();
    const ticket = ++request;
    invalidate();
    root.setAttribute('aria-busy', 'true');
    status.textContent = '搜尋中…';
    $('q-range-error').textContent = '';
    try {
      criteria = readFilters();
      const result = await api.search(query.value, {
        criteria,
        sort: $('q-order').value || 'relevance',
        kind: kind.value,
        offset,
        version,
        includeRelated: related.checked
      });
      if (ticket !== request) return;
      render(result, ticket);
    } catch (e) {
      if (ticket !== request) return;
      showMessage(e);
      $('q-range-error').textContent = e.message;
      root.append(makeControl('重新搜尋', run, 'refresh'));
    } finally {
      if (ticket === request) root.setAttribute('aria-busy', 'false');
    }
  }
  function changed() {
    if (composing) return;
    ++request;
    offset = 0;
    invalidate();
    root.setAttribute('aria-busy', 'true');
    status.textContent = '正在更新搜尋結果…';
    clearTimeout(timer);
    timer = setTimeout(run, 180);
  }
  $('floating-search-form').addEventListener('submit', (e) => {
    e.preventDefault();
    if (composing) return;
    offset = 0;
    closePanels();
    return run();
  });
  query.addEventListener('input', changed);
  query.addEventListener('pointerdown', () => showPanel('', false));
  query.addEventListener('compositionstart', () => {
    composing = true;
    ++request;
    clearTimeout(timer);
    invalidate();
  });
  query.addEventListener('compositionend', () => {
    composing = false;
    changed();
  });
  kind.addEventListener('change', () => {
    showPanel('', false);
    return filterChanged();
  });
  $('q-order').addEventListener('change', () => {
    offset = 0;
    closePanels();
    run();
  });
  related.addEventListener('change', filterChanged);
  const close = () => api.close().catch(showMessage);
  $('floating-search-close').addEventListener('click', close);
  document.body.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.isComposing || e.keyCode === 229 || composing) return;
    const panel = Object.keys(panes).find(exposed);
    if (e.key === 'Escape') {
      e.preventDefault();
      if (menu) closeMenu(true);
      else if (panel) closePanels();
      else if (detail.visible()) detail.dismiss();
      else return close();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
      e.preventDefault();
      closePanels();
      query.select();
      return;
    }
    if (panel || busy || menu || e.target?.closest?.('.inside,.fs-copy')) return;
    const card = e.target?.closest?.('article');
    const entry = list.find((t) => t.card === card);
    if (entry && card === e.target && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (e.repeat && ['Enter', ' '].includes(e.key)) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        if (active !== entry) select(entry);
        const visit = bar.querySelector('.visit');
        if (visit) visit.click();
        else bar.querySelector('.copy')?.focus();
        return;
      }
      if (e.key === ' ') {
        e.preventDefault();
        expand(entry, !detail.visible());
        return;
      }
      if (e.key === 'F10' && e.shiftKey) {
        e.preventDefault();
        showMenu(entry);
        return;
      }
    }
    if ((!card && e.target !== query) || (e.target === query && e.key !== 'ArrowDown')) return;
    const visible = list.filter((t) => !t.card.parentElement.hidden);
    if (!visible.length) return;
    const i = visible.indexOf(entry);
    const next = { Home: 0, End: visible.length - 1, ArrowUp: i - 1, ArrowDown: Math.min(visible.length - 1, i + 1) }[
      e.key
    ];
    if (next != null) {
      e.preventDefault();
      if (next < 0) query.focus();
      else select(visible[next], true, true);
    }
  });
  function start(data) {
    const prev = advanced.open;
    state(data);
    showPanel(advanced.open || prev ? 'advanced' : '', false);
    offset = 0;
    return run();
  }
  api.onChanged(changed);
  api.onTheme(receiveSettings);
  api.onQuery(start);
  api
    .get()
    .then((data) => {
      if (!initialized) return start(data);
    })
    .catch(showMessage);
})();
