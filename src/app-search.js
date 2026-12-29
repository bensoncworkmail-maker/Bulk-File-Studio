'use strict';
(() => {
  const {
    $,
    kinds,
    criteria: C,
    prefKey,
    effective,
    el,
    attr,
    ic,
    grow,
    count,
    hint,
    label,
    toast,
    btn,
    icon,
    pressed,
    check,
    choices,
    menu,
    hideMenu,
    bindMenus,
    layoutPrefs,
    saveLayout,
    resizer
  } = window.searchStudio;
  const api = window.appSearchAPI,
    panels = window.searchStudioPanels,
    { key, fileId } = window.searchStudioResults;
  const input = $('app-search-query'),
    root = $('app-search-results'),
    page = $('search-content'),
    status = $('app-search-status');
  const orders = { default: '預設排序', relevance: '相關程度', az: '名稱 A → Z', za: '名稱 Z → A', recent: '最近修改' };
  const densities = { compact: '精簡', standard: '標準', detail: '詳細' };
  const layout = layoutPrefs(),
    collapsed = new Set(),
    expanded = new Set();
  let callbacks,
    view,
    displayed,
    request = 0,
    timer,
    progress,
    slow,
    pending = false,
    composing = false,
    executing = false;
  let result = null,
    failure = '',
    query = '',
    category = 'all',
    sort = 'default',
    offsets = {},
    temporary = null,
    defaults = C.normalize();
  let rows = [],
    selected = '',
    accepted = null,
    detail = true,
    leftOverlay = false,
    rightOverlay = false,
    togglePreview;
  const active = () => !page.classList.contains('hidden') && !$('search-page').classList.contains('hidden');
  const options = () => temporary || { p: panels.prefs(), c: defaults };
  const current = () => rows.find((row) => key(row.t) === selected);
  const small = () => innerWidth <= 875;
  const overlay = () => innerWidth <= 1100;
  const busy = () => callbacks.isBusy();
  const guarded = () => busy() || (window.notesUI && !window.notesUI.canLeave());
  function feedback(text, action) {
    const box = $('feedback');
    box.hidden = !text;
    box.replaceChildren();
    if (text)
      box.append(ic('warn'), el('span', '', text), action || btn('重新整理', 'refresh', () => run(), 'flat link'));
  }
  function syncLayout() {
    const left = small() ? leftOverlay : layout.left,
      right = !!(selected && detail && (!overlay() || rightOverlay));
    page.style.setProperty('--side', layout.side + 'px');
    page.style.setProperty('--detail', layout.wide + 'px');
    page.dataset.density = layout.density;
    page.classList.toggle('over', overlay());
    page.classList.toggle('hasSide', left);
    page.classList.toggle('hasRight', right);
    $('left').hidden = !left;
    $('right').hidden = !right;
    $('cover').hidden = !((small() && left) || (overlay() && right));
    $('main').inert = small() && left;
    $('list').inert = $('top').inert = overlay() && right;
    for (const target of [$('left'), $('right')]) {
      if (!target.hidden && (target === $('left') ? small() : overlay()))
        attr(target, { role: 'dialog', 'aria-modal': true });
      else {
        target.removeAttribute('role');
        target.removeAttribute('aria-modal');
      }
    }
    if (togglePreview) {
      pressed(togglePreview, right);
      togglePreview.disabled = !selected;
    }
  }
  function toggleSide() {
    if (small()) {
      leftOverlay = !leftOverlay;
      rightOverlay = false;
    } else {
      layout.left = !layout.left;
      saveLayout(layout);
    }
    syncLayout();
    if ($('left').hidden) $('actions').querySelector('.showTypes')?.focus();
    else $('collapse').focus();
  }
  function close() {
    detail = false;
    rightOverlay = false;
    layout.pin = false;
    saveLayout(layout);
    syncLayout();
    current()?.article.focus({ preventScroll: true });
  }
  function syncSelection() {
    for (const { t, article, collapse } of rows) {
      const chosen = selected === key(t);
      if (!chosen) collapse();
      article.classList.toggle('selected', chosen);
      article.setAttribute('aria-current', String(chosen));
      article.tabIndex = chosen ? 0 : -1;
      for (const b of article.querySelectorAll('button')) b.tabIndex = article.tabIndex;
    }
  }
  function select(t, show = false, focus = true) {
    if (!t || pending) return;
    const changed = selected !== key(t);
    selected = key(t);
    if (accepted) accepted.selected = selected;
    if (show) {
      detail = true;
      rightOverlay = overlay();
      leftOverlay = false;
    }
    syncSelection();
    if (changed) view.preview(t);
    syncLayout();
    if (focus) {
      const row = current()?.article;
      row?.focus({ preventScroll: true });
      row?.scrollIntoView({ block: 'nearest' });
      if (rightOverlay) $('right').querySelector('button')?.focus({ preventScroll: true });
    }
  }
  async function open(t) {
    if (guarded()) return false;
    if (['record', 'sheet', 'area', 'view', 'template'].includes(t.kind))
      return window.notesUI.openSearchTarget(t.kind, t.id);
    if (t.kind === 'favorite') return window.favoritesUI.showItem(t.id);
    if (t.kind === 'tag') return t.favoriteCount ? window.favoritesUI.showTag(t.title) : searchFor(t.title, 'records');
    if (t.kind === 'preset') return callbacks.showPreset(t.id);
    if (t.kind === 'source') return callbacks.showSources();
  }
  async function visit(t) {
    if (!t || pending || executing) return false;
    if (t.kind === 'path' && !fileId(t) && !t.records?.length) return file(t, 'copy');
    page.querySelector('.detailFull')?.closest('dialog')?.close();
    if (guarded()) {
      feedback('請先完成目前的編輯或檔案作業，搜尋結果已保留。');
      return false;
    }
    executing = true;
    try {
      const target =
        t.kind !== 'path'
          ? t
          : fileId(t)
            ? { kind: 'favorite', id: fileId(t) }
            : { kind: 'record', id: t.records[0].id };
      const opened = await open(target);
      if (opened === false) feedback('無法前往目標，請確認項目仍然存在。');
      return opened;
    } catch (error) {
      callbacks.showFailure('無法開啟搜尋結果', error);
      feedback(error.message);
      return false;
    } finally {
      executing = false;
    }
  }
  async function file(t, method, report = toast) {
    if (pending || executing) return;
    if (method === 'copy') {
      await api.copyPath(t.path);
      report('已複製路徑');
      return;
    }
    const id = fileId(t);
    if (!id || panels.prefs().searchFileActions === false || !['open', 'show'].includes(method)) return;
    if (busy()) {
      feedback('檔案操作進行中，請稍後再試。');
      return;
    }
    executing = true;
    try {
      await window.favoritesAPI[method](id, t.path);
    } catch (error) {
      feedback(error.message);
      report(error.message);
    } finally {
      executing = false;
    }
  }
  function choose(kind) {
    category = kind;
    leftOverlay = false;
    rightOverlay = false;
    selected = '';
    draw();
    if (small()) input.focus();
    else $('app-search-types').querySelector('[aria-checked=true]')?.focus();
  }
  function resetPages() {
    offsets = {};
    expanded.clear();
    collapsed.clear();
    selected = '';
    rightOverlay = false;
  }
  function apply(value) {
    temporary = value;
    category = 'all';
    resetPages();
    leftOverlay = false;
    run();
  }
  function change(mutator, focus) {
    const draft = structuredClone(options());
    mutator(draft);
    const saved = { p: panels.prefs(), c: defaults };
    temporary = JSON.stringify(saved) === JSON.stringify(draft) ? null : draft;
    resetPages();
    return run().then(() => {
      if (focus) $(focus).querySelector('[aria-pressed=true]')?.focus();
    });
  }
  function settings(temporary = false, tab = 'scope') {
    return panels.open({ temporary, tab, get: options, sheets: result?.sheets || [], apply, busy });
  }
  function side() {
    const config = options(),
      { p } = config,
      allowed = effective(config);
    const types = $('app-search-types');
    types.replaceChildren();
    for (const [k, [name, i]] of Object.entries(kinds)) {
      const all = k === 'all',
        total = all ? result?.total : result?.sections.find((s) => s.kind === k)?.total;
      const enabled = all || allowed.includes(k),
        checked = category === k;
      const button = attr(
        btn(name, i, () => choose(k), 'cat'),
        { role: 'radio', 'aria-checked': checked }
      );
      button.lastElementChild.className = 'cut';
      button.disabled = !enabled;
      button.tabIndex = checked ? 0 : -1;
      button.title = name + (enabled ? '' : ' · 來源已停用');
      button.append(enabled ? count(total || 0) : ic('minus', 15));
      types.append(button);
    }
    const toggle = (key, text) =>
      check(
        text,
        p[key],
        (v) =>
          change((o) => (o.p[key] = v)).then(() =>
            $('options')
              .querySelector('[aria-label="' + text + '"]')
              ?.focus()
          ),
        'switch'
      );
    $('options').replaceChildren(
      el('h3', '', '比對方式'),
      choices('多個關鍵字的比對方式', panels.matching, p.searchMatch, (v) =>
        change((o) => (o.p.searchMatch = v), 'options')
      ),
      toggle('searchIncludeRelated', '展開主從關聯'),
      toggle('searchCaseSensitive', '區分大小寫')
    );
  }
  function actions() {
    const box = $('actions'),
      floating = $('floating');
    const openSide = label(btn('結果類型', 'left', toggleSide, 'flat showTypes'), '展開結果類型');
    box.replaceChildren(openSide);
    if (category !== 'all') box.append(btn('全部結果', 'back', () => choose('all'), 'flat groupTools'));
    else if (result?.total) {
      const fold = result.sections.some((s) => s.total && !collapsed.has(s.kind));
      box.append(
        btn(
          fold ? '全部收合' : '全部展開',
          fold ? 'up' : 'down',
          () => {
            collapsed.clear();
            if (fold) for (const s of result.sections) collapsed.add(s.kind);
            draw();
            $('actions').querySelector('.groupTools')?.focus();
          },
          'flat groupTools'
        )
      );
    }
    togglePreview = icon('顯示或收合結果總覽', 'right', () =>
      !$('right').hidden ? close() : select(current()?.t, true)
    );
    box.append(
      floating,
      label(
        btn('搜尋設定', 'settings', () => settings(), 'flat headPrefs'),
        '搜尋設定'
      ),
      icon('重新整理結果', 'refresh', () => run()),
      togglePreview
    );
  }
  function controls() {
    const config = options(),
      { p, c } = config,
      allowed = effective(config),
      chips = $('chips'),
      tools = $('filterTools');
    chips.replaceChildren();
    let n = 0,
      removable = false;
    const chip = (name, remove) => {
      n++;
      removable = true;
      const b = label(
        btn(name, null, () => change(remove), 'chip'),
        '移除條件 ' + name
      );
      b.append(ic('x', 14));
      chips.append(b);
    };
    if (c.tableMode === 'selected')
      chip(
        c.sheetIds.length === 1
          ? result?.sheets?.find((s) => s.id === c.sheetIds[0])?.name || '未提供的表格'
          : '指定 ' + c.sheetIds.length + ' 張表格',
        (o) => {
          o.c.tableMode = 'all';
          o.c.sheetIds = [];
        }
      );
    if (c.modifiedFrom || c.modifiedTo)
      chip(
        (c.modifiedFrom || '不限') + ' ～ ' + (c.modifiedTo || '不限'),
        (o) => (o.c.modifiedFrom = o.c.modifiedTo = '')
      );
    if (allowed.length !== C.SOURCES.length) {
      n++;
      chips.append(btn(allowed.length + ' / 8 種來源', 'filter', () => settings(true, 'sources'), 'chip'));
    }
    for (const [key, text] of Object.entries({
      includePaths: '排除位置',
      includeTags: '排除標籤',
      includeNotes: '排除筆記'
    }))
      if (!c[key]) chip(text, (o) => (o.c[key] = true));
    if (!p.searchIncludeRelated) chip('僅直接符合', (o) => (o.p.searchIncludeRelated = true));
    if (p.searchCaseSensitive) chip('區分大小寫', (o) => (o.p.searchCaseSensitive = false));
    if (p.searchMatch === 'any') chip('符合任一', (o) => (o.p.searchMatch = 'all'));
    if (p.searchShowEmpty && !query) chip('空白顯示全部', (o) => (o.p.searchShowEmpty = false));
    if (removable)
      chips.append(
        btn(
          '清除篩選',
          null,
          () =>
            change((o) => {
              o.c = C.normalize({ sources: defaults.sources });
              const saved = panels.prefs();
              for (const k of C.SOURCES) o.p[prefKey(k)] = saved[prefKey(k)];
              Object.assign(o.p, {
                searchCaseSensitive: false,
                searchShowEmpty: false,
                searchMatch: 'all',
                searchIncludeRelated: true
              });
            }),
          'flat link'
        )
      );
    if (temporary) chips.append(btn('還原搜尋設定', 'refresh', () => apply(null), 'flat revert'));
    chips.hidden = !chips.children.length;
    const filters = label(
      btn('篩選', 'filter', () => settings(true), n ? 'applied' : ''),
      '篩選'
    );
    if (n) filters.append(count(n));
    const order = label(
      btn(
        orders[sort],
        'sort',
        (b) =>
          menu(
            b,
            '分類內排序',
            Object.entries(orders).map(([id, name]) => [
              name,
              'sort',
              () => {
                sort = id;
                resetPages();
                return run();
              },
              sort === id
            ])
          ),
        'sorter'
      ),
      '排序'
    );
    order.append(ic('down', 14));
    const mode = attr(el('div', 'segments mode'), { role: 'group', 'aria-label': '檢視模式' });
    for (const [id, name, i] of [
      ['list', '清單檢視', 'list'],
      ['cards', '卡片檢視', 'all']
    ]) {
      mode.append(
        pressed(
          icon(name, i, () => {
            layout.mode = id;
            saveLayout(layout);
            draw(true);
            tools.querySelector('[aria-pressed=true]')?.focus();
          }),
          id === layout.mode
        )
      );
    }
    tools.replaceChildren(filters, order, mode);
  }
  function pager(section) {
    const limit = options().p.searchPageSize;
    if (!section || section.total <= limit) return null;
    const turn = (step) => {
      offsets[section.kind] = section.offset + step * limit;
      expanded.add(section.kind);
      return run().then(() => {
        const first = rows.find((r) => section.items[0]?.kind === r.t.kind);
        if (first) select(first.t, false);
      });
    };
    const prev = icon('上一頁', 'prev', () => turn(-1)),
      next = icon('下一頁', 'next', () => turn(1));
    prev.disabled = !section.offset;
    next.disabled = section.offset + limit >= section.total;
    return el(
      'div',
      'pager',
      prev,
      el('span', '', Math.floor(section.offset / limit) + 1 + ' / ' + Math.ceil(section.total / limit)),
      next
    );
  }
  function section(s) {
    const k = s.kind,
      all = category === 'all',
      hide = all && collapsed.has(k),
      limit = layout.mode === 'list' ? 3 : 4;
    const group = attr(el('section', 'group'), { 'aria-label': kinds[k][0] });
    if (all) {
      const toggle = attr(
        btn(
          kinds[k][0],
          hide ? 'next' : 'down',
          () => {
            if (hide) collapsed.delete(k);
            else collapsed.add(k);
            draw(true);
            root.querySelector('[aria-label="' + kinds[k][0] + '"] .sectionTitle')?.focus({ preventScroll: true });
          },
          'sectionTitle'
        ),
        { 'aria-expanded': !hide }
      );
      toggle.append(count(s.total));
      const head = el('div', 'groupHead line', toggle, grow());
      if (!hide && s.items.length > limit)
        head.append(
          btn(
            expanded.has(k) ? '收合至 ' + limit + ' 項' : '展開其餘 ' + (s.items.length - limit) + ' 項',
            null,
            () => {
              if (expanded.has(k)) expanded.delete(k);
              else expanded.add(k);
              draw(true);
              root.querySelector('[aria-label="' + kinds[k][0] + '"] .expandBtn')?.focus({ preventScroll: true });
            },
            'expandBtn flat link'
          )
        );
      const pages = pager(s);
      if (!hide && pages) head.append(pages);
      group.append(head);
    }
    if (!hide) {
      const list = attr(el('div', 'rows ' + layout.mode), { role: 'list' });
      for (const item of all && !expanded.has(k) ? s.items.slice(0, limit) : s.items) {
        const row = view.row(item);
        rows.push(row);
        list.append(row.article);
      }
      group.append(list);
    }
    return group;
  }
  function empty() {
    const config = options(),
      { c, p } = config;
    const box = $('empty');
    function show(i, title, text, ...buttons) {
      box.replaceChildren(
        el('div', 'emptyArt', ic(i, 32)),
        el('h2', '', title),
        el('p', '', text),
        el('div', 'line wrap', buttons)
      );
    }
    const filters = btn('調整篩選', 'filter', () => settings(true));
    if (failure) {
      const denied = /無權|權限|denied|EACCES|EPERM/i.test(failure);
      return show(
        denied ? 'lock' : 'warn',
        denied ? '無權讀取資料' : '無法載入搜尋結果',
        failure,
        btn('重試', 'refresh', () => run())
      );
    }
    if (!effective(config).length)
      return show(
        'sliders',
        '沒有啟用的搜尋來源',
        '請確認共用來源與主視窗來源至少有一項同時啟用。',
        btn('搜尋設定', 'settings', () => settings(false, 'sources')),
        temporary ? btn('還原搜尋設定', null, () => apply(null)) : null
      );
    if (!query && !p.searchShowEmpty)
      return show(
        'search',
        '搜尋本機資料',
        '可輸入客戶名稱、電話、標籤或完整路徑。使用空格分隔多個關鍵字。',
        ...['合約', '報表', '日期'].map((value) => btn(value, 'search', () => searchFor(value)))
      );
    if (c.tableMode === 'selected' && !c.sheetIds.length && ['records', 'structure', 'all'].includes(category))
      return show('sheet', '尚未勾選表格', '指定表格後需選擇至少一張，才能查詢工作區紀錄。', filters);
    if (result?.hasData === false && !result.warnings?.length && !C.summary(c))
      return show('folder', '尚無已登記資料', '新增工作區紀錄或收藏，或調整搜尋來源。', filters);
    if (result?.total)
      return show(
        'filter',
        '此類型沒有符合項目',
        '其他類型共有 ' + result.total + ' 項結果。',
        btn('查看全部結果', 'all', () => choose('all'))
      );
    show(
      'search',
      '找不到符合的結果',
      query ? '找不到「' + query + '」，請嘗試其他關鍵字或調整搜尋範圍。' : '請檢查表格、日期及來源設定。',
      btn('清除搜尋', 'x', clear),
      filters
    );
  }
  function draw(keep = false) {
    const scroll = keep ? root.scrollTop : 0;
    displayed = options();
    hideMenu();
    side();
    actions();
    controls();
    const groups = (result?.sections || []).filter((s) => s.total && (category === 'all' || category === s.kind));
    const n = groups.reduce((sum, s) => sum + s.total, 0),
      pages = category === 'all' ? null : pager(groups[0]);
    const head = $('summary');
    head.replaceChildren(
      el('strong', '', category === 'all' ? '搜尋結果 ' : kinds[category][0] + ' ', el('b', '', n), ' 項')
    );
    const stats = ['all', 'records'].includes(category) && result?.sections.some((s) => s.kind === 'records');
    if (stats)
      head.append(
        el(
          'span',
          'meta' + (pages ? ' withPager' : ''),
          '紀錄直接符合 ',
          el('b', '', result.matchedRecords),
          ' · 關聯 ',
          el('b', '', result.relatedRecords),
          ' · 涉及 ',
          el('b', '', result.masterCount),
          ' 個主檔'
        )
      );
    const density = label(
      btn(
        densities[layout.density],
        'density',
        (b) =>
          menu(
            b,
            '顯示密度',
            Object.entries(densities).map(([id, name]) => [
              name,
              'density',
              () => {
                layout.density = id;
                saveLayout(layout);
                draw(true);
                $('summary').querySelector('.density')?.focus();
              },
              id === layout.density
            ])
          ),
        'flat density'
      ),
      '顯示密度'
    );
    density.append(ic('down', 14));
    head.append(grow());
    if (pages) head.append(pages);
    head.append(density);
    rows = [];
    root.replaceChildren(...groups.map(section));
    $('empty').hidden = !!groups.length;
    if (!groups.length) empty();
    if (!current()) selected = rows.length ? key(rows[0].t) : '';
    syncSelection();
    view.preview(current()?.t);
    syncLayout();
    root.scrollTop = scroll;
    status.textContent =
      failure ||
      [
        n + ' 項結果',
        stats
          ? '直接符合 ' +
            result.matchedRecords +
            ' 筆紀錄，關聯 ' +
            result.relatedRecords +
            ' 筆，涉及 ' +
            result.masterCount +
            ' 個主檔'
          : '',
        result?.criteriaSummary,
        ...(result?.warnings || [])
      ]
        .filter(Boolean)
        .join(' · ');
    feedback(result?.warnings?.join('；'));
    if (!pending)
      accepted = { sort, category, selected, temporary, collapsed: [...collapsed], expanded: [...expanded] };
  }

  function invalidate() {
    ++request;
    clearTimeout(timer);
    clearTimeout(progress);
    clearTimeout(slow);
    pending = false;
    page.classList.remove('loading');
    root.setAttribute('aria-busy', 'false');
  }
  function cancel() {
    invalidate();
    input.value = query;
    $('app-search-clear').hidden = !query;
    if (accepted) {
      ({ sort, category, selected, temporary } = accepted);
      collapsed.clear();
      expanded.clear();
      for (const k of accepted.collapsed) collapsed.add(k);
      for (const k of accepted.expanded) expanded.add(k);
    }
    offsets = Object.fromEntries((result?.sections || []).map((s) => [s.kind, s.offset]));
    draw(true);
    feedback(result?.warnings?.join('；'));
    status.textContent = '已取消搜尋';
    input.focus();
  }
  async function run() {
    invalidate();
    if (composing) return;
    const ticket = request,
      value = input.value.slice(0, 256),
      changed = value.trim() !== query;
    if (changed) resetPages();
    const { p, c } = options();
    pending = true;
    root.setAttribute('aria-busy', 'true');
    status.textContent = '搜尋中…';
    $('app-search-clear').hidden = !value;
    progress = setTimeout(() => page.classList.add('loading'), 300);
    slow = setTimeout(() => feedback('正在搜尋本機資料…', btn('取消', null, cancel, 'flat link')), 1000);
    try {
      const data = await api.search(
        value,
        {
          sources: C.SOURCES.filter((k) => p[prefKey(k)]),
          limit: p.searchPageSize,
          offsets: { ...offsets },
          includeRelated: p.searchIncludeRelated,
          caseSensitive: p.searchCaseSensitive,
          match: p.searchMatch,
          snippetLength: p.searchSnippetLength,
          showEmpty: p.searchShowEmpty,
          sort,
          overview: true,
          ...(temporary ? { criteria: c } : {})
        },
        callbacks.transient()
      );
      if (ticket !== request) return;
      result = data;
      failure = '';
      if (!temporary && data.criteria) defaults = C.normalize(data.criteria);
      if (category !== 'all' && !data.sections.some((s) => s.kind === category && s.total)) category = 'all';
      offsets = Object.fromEntries(data.sections.map((s) => [s.kind, s.offset]));
    } catch (error) {
      if (ticket !== request) return;
      result = null;
      failure = String(error.message || error);
    } finally {
      if (ticket === request) {
        invalidate();
        query = value.trim();
        draw(!changed);
      }
    }
  }
  function changed() {
    if (!active()) return;
    // A data refresh invalidates the open preview's actions as well as the list.
    const zoom = page.querySelector('.detailFull')?.closest('dialog');
    zoom?.close();
    return run();
  }
  function typing() {
    invalidate();
    $('app-search-clear').hidden = !input.value;
    if (composing) return;
    pending = true;
    timer = setTimeout(run, 180);
  }
  function clear() {
    composing = false;
    input.value = '';
    category = 'all';
    resetPages();
    run();
    input.focus();
  }
  function searchFor(text, kind = 'all') {
    page.querySelector('.detailFull')?.closest('dialog')?.close();
    const previous = input.value,
      previousCategory = category;
    input.value = String(text || '').slice(0, 256);
    category = kind;
    if (window.favoritesUI.show('search') === false) {
      input.value = previous;
      category = previousCategory;
      return false;
    }
    input.focus();
    return true;
  }
  function keydown(e) {
    if (e.defaultPrevented || e.isComposing || composing || e.keyCode === 229 || document.querySelector('dialog[open]'))
      return;
    const mod = e.ctrlKey || e.metaKey,
      keyName = e.key,
      focus = e.target;
    if (mod && keyName.toLowerCase() === 'f' && (e.shiftKey || active())) {
      if (guarded()) return;
      e.preventDefault();
      hideMenu();
      leftOverlay = false;
      rightOverlay = false;
      if (e.shiftKey && window.favoritesUI.show('search') === false) return;
      syncLayout();
      input.focus();
      input.select();
      return;
    }
    if (!active() || mod || e.altKey || !$('pop').hidden) return;
    if (keyName === 'Escape') {
      if (pending) {
        e.preventDefault();
        cancel();
        return;
      }
      if (leftOverlay) {
        e.preventDefault();
        toggleSide();
        return;
      }
      if (current()?.expanded()) {
        e.preventDefault();
        current().collapse();
        current().article.focus({ preventScroll: true });
        return;
      }
      if (!$('right').hidden && (!layout.pin || overlay())) {
        e.preventDefault();
        close();
        return;
      }
      if (focus === input) {
        e.preventDefault();
        input.blur();
      }
      return;
    }
    if (!$('cover').hidden && keyName === 'Tab') {
      const box = leftOverlay ? $('left') : $('right');
      const items = Array.from(
        box.querySelectorAll('button:not(:disabled),input:not(:disabled),[tabindex="0"]')
      ).filter((b) => b.tabIndex >= 0 && b.getClientRects().length);
      if (!box.contains(focus) || focus === (e.shiftKey ? items[0] : items.at(-1))) {
        e.preventDefault();
        (e.shiftKey ? items.at(-1) : items[0])?.focus();
      }
      return;
    }
    if (focus === input && keyName === 'ArrowDown') {
      e.preventDefault();
      if (pending) run().then(() => select(current()?.t));
      else select(current()?.t);
      return;
    }
    const cats = focus?.closest('.cat');
    if (
      cats &&
      $('app-search-types').contains(cats) &&
      ['ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight', 'Home', 'End'].includes(keyName)
    ) {
      e.preventDefault();
      const available = Array.from($('app-search-types').querySelectorAll('button:not(:disabled)'));
      const step = keyName === 'ArrowUp' || keyName === 'ArrowLeft' ? -1 : 1;
      available[
        keyName === 'Home'
          ? 0
          : keyName === 'End'
            ? available.length - 1
            : (available.indexOf(cats) + step + available.length) % available.length
      ]?.click();
      return;
    }
    if (!root.contains(focus)) return;
    const i = rows.findIndex((r) => r.article === focus || r.title === focus || r.more === focus);
    if (i < 0) return;
    const row = rows[i];
    if (e.shiftKey && keyName === 'F10') {
      e.preventDefault();
      row.menu();
      return;
    }
    if (row.more === focus) return;
    const next = {
      ArrowUp: Math.max(0, i - 1),
      ArrowDown: Math.min(rows.length - 1, i + 1),
      Home: 0,
      End: rows.length - 1
    }[keyName];
    if (next !== undefined) {
      e.preventDefault();
      select(rows[next].t);
    }
    if (e.repeat && (keyName === 'Enter' || keyName === ' ')) return;
    if (keyName === 'Enter') {
      e.preventDefault();
      select(row.t, row.t.kind === 'path');
      if (row.t.kind !== 'path') visit(row.t);
    }
    if (keyName === ' ') {
      e.preventDefault();
      row.toggle();
    }
  }
  function init(config) {
    callbacks = config;
    view = window.searchStudioResults.create({
      select,
      visit,
      file,
      search: searchFor,
      close,
      pin: () => {
        layout.pin = !layout.pin;
        saveLayout(layout);
        toast(layout.pin ? '已固定總覽' : '已取消固定總覽');
      },
      layout,
      query: () => query,
      options: () => displayed
    });
    api.onTarget?.((item) => {
      if (guarded()) {
        callbacks.showFailure('請先完成目前編輯', new Error('搜尋結果尚未開啟；未儲存內容已保留。'));
        return;
      }
      if (item.kind === 'log-settings') {
        if (!document.querySelector('dialog[open]') && window.favoritesUI.show('logs'))
          window.productivityUI.openLogSettings();
        return;
      }
      if (item.kind === 'search-settings' && ['float', 'presets', 'fields', 'quick'].includes(item.tab)) {
        if (document.querySelector('dialog[open]') || !window.favoritesUI.show('search')) return;
        settings(false, item.tab);
        return;
      }
      Promise.resolve()
        .then(() => open(item))
        .then((opened) => {
          if (opened === true && item.requestId) return api.targetOpened(item.requestId);
        })
        .catch((error) => callbacks.showFailure('無法開啟搜尋結果', error));
    });
    for (const [id, i] of [
      ['app-search-settings', 'settings'],
      ['keys', 'key'],
      ['lens', 'search'],
      ['app-search-clear', 'x'],
      ['app-search-run', 'search'],
      ['safety', 'shield'],
      ['keyHints', 'key'],
      ['floating', 'float'],
      ['collapse', 'left'],
      ['search-view-global', 'search'],
      ['search-view-logs', 'history']
    ])
      $(id).prepend(ic(i));
    document.getElementById('tab-search').addEventListener('click', () => window.favoritesUI.show('search'));
    $('app-search-run').addEventListener('click', () => {
      resetPages();
      run();
    });
    input.addEventListener('compositionstart', () => {
      composing = true;
      invalidate();
    });
    input.addEventListener('compositionend', () => {
      composing = false;
      typing();
    });
    input.addEventListener('input', typing);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing && !composing && e.keyCode !== 229) {
        e.preventDefault();
        resetPages();
        run();
      }
    });
    $('app-search-clear').addEventListener('click', clear);
    $('app-search-settings').addEventListener('click', () => settings());
    $('keys').addEventListener('click', panels.keys);
    $('floating').addEventListener('click', async () => {
      try {
        if (!guarded()) await api.openFloating(input.value.slice(0, 256));
      } catch (error) {
        toast(error.message);
      }
    });
    $('collapse').addEventListener('click', toggleSide);
    $('cover').addEventListener('click', () => (leftOverlay ? toggleSide() : close()));
    resizer($('leftDrag'), layout, 'side', 192, 340, 224, 1, syncLayout);
    resizer($('rightDrag'), layout, 'wide', 320, 640, 380, -1, syncLayout);
    bindMenus();
    window.workspaceAPI.onChanged(changed);
    window.workspaceAPI.onToolsChanged?.(changed);
    window.favoritesAPI.onChanged(changed);
    window.desktopAPI.onChanged((payload) => {
      if (!payload.settings?.globalSearchCriteria) return;
      const next = C.normalize(payload.settings.globalSearchCriteria);
      if (JSON.stringify(defaults) === JSON.stringify(next)) return;
      defaults = next;
      settingsChanged();
    });
    window.addEventListener('resize', () => {
      if (!active()) return;
      if (!small()) leftOverlay = false;
      if (!overlay()) rightOverlay = false;
      hideMenu();
      syncLayout();
    });
    document.addEventListener('keydown', keydown);
  }
  function activate() {
    if (!$('navSlot').contains($('nav'))) $('navSlot').append($('nav'));
    syncLayout();
    return run();
  }
  function deactivate() {
    invalidate();
    hideMenu();
    leftOverlay = rightOverlay = composing = false;
    if ($('navSlot').contains($('nav'))) $('search-page').prepend($('nav'));
  }
  function settingsChanged() {
    accepted = null;
    temporary = null;
    resetPages();
    category = 'all';
    changed();
  }
  window.appSearchUI = Object.freeze({
    init,
    searchFor,
    activate,
    deactivate,
    settingsChanged,
    file,
    showFileActions: () => panels.prefs().searchFileActions !== false,
    openFloating: () => {
      if (!guarded()) return api.openFloating('');
    }
  });
})();
