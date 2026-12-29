'use strict';
(() => {
  const {
    kinds,
    criteria: C,
    prefKey,
    effective,
    el,
    attr,
    ic,
    grow,
    hint,
    label,
    toast,
    btn,
    check,
    choices,
    modal
  } = window.searchStudio;
  const matching = { all: '符合全部', any: '符合任一' };
  const prefs = () => {
    const settings = window.settingsUI.get();
    const keys = [
      ...C.SOURCES.map(prefKey),
      'searchMatch',
      'searchIncludeRelated',
      'searchCaseSensitive',
      'searchShowEmpty',
      'searchFileActions',
      'searchPageSize',
      'searchSnippetLength'
    ];
    return Object.fromEntries(keys.map((key) => [key, settings[key]]));
  };
  const block = (title, ...nodes) => el('div', 'block', el('h3', '', title), ...nodes);
  const field = (text, input) => el('label', 'label', el('span', '', text), input);
  function scope(body, draft, sheets, temporary, refresh) {
    const { c } = draft;
    const known = new Set(sheets.map((s) => s.id));
    const rows = [
      ...sheets,
      ...c.sheetIds.filter((id) => !known.has(id)).map((id) => ({ id, name: '表格已移除（' + id.slice(0, 8) + '）' }))
    ];
    const sheetList = el('div', 'sheetPick');
    sheetList.hidden = c.tableMode !== 'selected';
    for (const { id, name } of rows)
      sheetList.append(
        check(name, c.sheetIds.includes(id), (checked) => {
          c.sheetIds = checked ? [...c.sheetIds, id] : c.sheetIds.filter((key) => key !== id);
        })
      );
    if (!rows.length) sheetList.append(el('small', '', '尚無表格，仍可搜尋其他來源。'));
    const mode = choices('搜尋表格', { all: '全部表格', selected: '指定表格' }, c.tableMode, (v) => {
      c.tableMode = v;
      sheetList.hidden = v !== 'selected';
    });
    const dates = el('div', 'dategrid');
    for (const [k, name] of [
      ['modifiedFrom', '起始日期'],
      ['modifiedTo', '結束日期']
    ]) {
      const input = el('input');
      input.type = 'date';
      input.value = c[k];
      input.addEventListener('input', () => (c[k] = input.value));
      dates.append(field(name, input));
    }
    body.append(
      hint(
        temporary
          ? '本次調整只影響目前的搜尋。清除文字後仍保留篩選，可隨時還原。'
          : '表格、日期、比對內容與共用來源適用於主視窗及新開啟的浮動搜尋。'
      ),
      block('工作區表格', mode, sheetList, el('small', '', '只限制工作區紀錄及表格。指定表格最多可選 100 張。')),
      block(
        '最後修改日期',
        dates,
        el(
          'div',
          'line wrap shortcuts',
          window.searchDatePresets.DEFAULTS.map((p) =>
            btn(p.label, null, () => {
              Object.assign(c, window.searchDatePresets.range(p));
              refresh();
            })
          )
        ),
        el('small', '', '依本機日期比對紀錄與收藏，包含起日及迄日。')
      ),
      block(
        '比對內容',
        el(
          'div',
          'line wrap checkgroup',
          [
            ['includePaths', '檔案與資料夾位置'],
            ['includeTags', '標籤'],
            ['includeNotes', '筆記']
          ].map(([key, name]) => check(name, c[key], (v) => (c[key] = v)))
        )
      )
    );
  }
  function sources(body, draft, temporary) {
    const { c, p } = draft;
    const table = el(
      'div',
      'sourceGrid',
      ...['資料類型', temporary ? '共用預設' : '共用', temporary ? '本次' : '主視窗', '生效'].map((t) =>
        el('strong', '', t)
      )
    );
    const states = [];
    function refresh() {
      const active = effective(draft);
      for (const [k, v] of states) {
        v.textContent = active.includes(k) ? '啟用' : '停用';
        v.className = active.includes(k) ? 'ok' : 'muted';
      }
    }
    for (const k of C.SOURCES) {
      const [name, i] = kinds[k],
        key = prefKey(k);
      const shared = label(el('input'), '共用來源 ' + name),
        local = label(el('input'), (temporary ? '本次' : '主視窗') + '來源 ' + name);
      shared.type = local.type = 'checkbox';
      shared.checked = c.sources.includes(k);
      local.checked = p[key];
      shared.disabled = temporary;
      shared.addEventListener('change', () => {
        c.sources = shared.checked ? [...c.sources, k] : c.sources.filter((id) => id !== k);
        refresh();
      });
      local.addEventListener('change', () => {
        p[key] = local.checked;
        refresh();
      });
      const status = el('b');
      states.push([k, status]);
      table.append(el('span', '', ic(i, 15), name), shared, local, status);
    }
    refresh();
    body.append(
      hint(
        temporary
          ? '本次來源會與共用預設取交集。變更共用來源請至搜尋設定。'
          : '主視窗顯示兩欄都勾選的來源。浮動搜尋只使用共用欄的前五項。'
      ),
      table,
      hint('排除位置會一併停用檔案與資料夾、改名工作台。排除標籤會停用標籤來源。')
    );
  }
  function match(body, { p }, temporary) {
    body.append(
      block(
        '多個關鍵字',
        choices('比對方式', matching, p.searchMatch, (v) => (p.searchMatch = v))
      ),
      check('展開主從關聯', p.searchIncludeRelated, (v) => (p.searchIncludeRelated = v), 'switch'),
      check('區分大小寫', p.searchCaseSensitive, (v) => (p.searchCaseSensitive = v), 'switch'),
      check('空白搜尋時顯示全部資料', p.searchShowEmpty, (v) => (p.searchShowEmpty = v), 'switch')
    );
    if (temporary) return;
    const size = el('select');
    for (const n of [25, 50, 100, 200]) size.append(el('option', '', n));
    size.value = p.searchPageSize;
    size.addEventListener('change', () => (p.searchPageSize = Number(size.value)));
    const length = el('input');
    length.type = 'number';
    length.min = 80;
    length.max = 400;
    length.value = p.searchSnippetLength;
    length.addEventListener('input', () => (p.searchSnippetLength = Number(length.value)));
    body.append(
      block('結果顯示', el('div', 'dategrid', field('每類每頁筆數', size), field('摘要長度（80–400 字）', length))),
      check('顯示開啟及所在位置操作', p.searchFileActions, (v) => (p.searchFileActions = v), 'switch'),
      hint('只可透過已連結的收藏開啟或定位。文字位置可複製路徑，無法直接開啟。', 'shield')
    );
  }
  const floatFields = {
    floatingGlobalSearch: '啟用浮動全域搜尋',
    floatingSearchFiltersExpanded: '預設展開篩選條件',
    floatingSearchCloseOnVisit: '主視窗成功查看後，自動關閉浮動搜尋',
    floatingSearchRememberConditions: '記住上次篩選條件'
  };
  const dimensions = [
    ['floatingSearchWidth', '寬度', 360, 1100],
    ['floatingSearchHeight', '高度', 320, 720]
  ];
  function floating(body, { f }) {
    const sizes = dimensions.map(([key, name, min]) => {
      const input = el('input');
      input.type = 'number';
      input.min = min;
      input.max = 1200;
      input.value = f[key];
      input.addEventListener('input', () => (f[key] = Number(input.value)));
      return field(name + '（' + min + '–1200）', input);
    });
    body.append(
      hint('使用獨立的五種來源，每類每頁 25 項。記住條件時不保存搜尋文字。'),
      ...Object.entries(floatFields).map(([k, name]) => check(name, f[k], (v) => (f[k] = v), 'switch')),
      block('下次開啟的面板尺寸', el('div', 'dategrid', sizes)),
      btn(
        '清除已記住的條件',
        'refresh',
        (b) => {
          f.floatingSearchLastState = null;
          b.textContent = '套用後將清除已記住的條件';
          b.disabled = true;
        },
        'flat link'
      )
    );
  }
  const sheetName = (s) => [s.area, s.name].filter(Boolean).join(' ／ ');
  function picker(name, options, value, change) {
    const select = label(el('select'), name);
    for (const [k, text] of options) select.append(attr(el('option', '', text), { value: k }));
    select.value = value;
    select.addEventListener('change', () => change(select.value));
    return field(name, select);
  }
  function setMember(list, id, enabled) {
    if (enabled && !list.includes(id)) list.push(id);
    if (!enabled && list.includes(id)) list.splice(list.indexOf(id), 1);
  }
  function displayFields(body, prefs, sheets, current, choose) {
    const sheet = sheets.find((s) => s.id === current);
    if (!sheet) return body.append(hint('請先在資料工作區建立表格。'));
    const profile = window.searchDisplay.profile(sheet, prefs);
    const remove = () => {
      prefs.tables = prefs.tables.filter((p) => p.id !== current);
    };
    function update() {
      remove();
      prefs.tables.push(profile);
    }
    const table = picker(
      '紀錄表格',
      sheets.map((s) => [s.id, sheetName(s)]),
      current,
      choose
    );
    const lines = picker(
      '摘要行數',
      [1, 2, 3].map((n) => [n, n + ' 行']),
      profile.lines,
      (v) => {
        profile.lines = Number(v);
        update();
      }
    );
    const controls = el(
      'div',
      'fs-settings',
      table,
      lines,
      check('隱藏空白欄位', profile.hideEmpty, (v) => {
        profile.hideEmpty = v;
        update();
      }),
      btn(
        '還原此表',
        'refresh',
        () => {
          remove();
          choose(current);
        },
        'flat'
      )
    );
    body.append(
      hint(
        '全域搜尋、紀錄瀏覽與浮動搜尋共用。用上下箭頭調整順序，摘要依順序顯示，複製按鈕只會出現在有完整內容的欄位旁。'
      ),
      controls
    );
    const grid = el('div', 'fs-grid');
    grid.append(
      el('div', 'fs-field fs-top', ...['欄位', '摘要', '詳情', '複製', '順序'].map((t) => el('span', '', t)))
    );
    for (const [i, id] of profile.order.entries()) {
      const f = sheet.fields.find((f) => f.id === id);
      const row = el('div', 'fs-field', el('span', '', f.label));
      for (const [key, text] of [
        ['summary', '摘要'],
        ['details', '詳情'],
        ['copy', '複製']
      ]) {
        const input = label(el('input'), f.label + ' · ' + text);
        input.type = 'checkbox';
        input.checked = profile[key].includes(id);
        input.addEventListener('change', () => {
          setMember(profile[key], id, input.checked);
          update();
        });
        row.append(input);
      }
      const order = el('div', 'line');
      for (const [dir, icon, text] of [
        [-1, 'up', '上移'],
        [1, 'down', '下移']
      ]) {
        const j = i + dir;
        const arrow = label(
          btn(
            '',
            icon,
            () => {
              [profile.order[i], profile.order[j]] = [profile.order[j], profile.order[i]];
              update();
              choose(current);
              const target = body.querySelectorAll('.fs-field:not(.fs-top)')[j];
              (
                target.querySelector('button[data-step="' + dir + '"]:enabled') ||
                target.querySelector('button:enabled')
              )?.focus();
            },
            'icon flat'
          ),
          text + ' ' + f.label
        );
        arrow.disabled = j < 0 || j >= profile.order.length;
        arrow.dataset.step = dir;
        order.append(arrow);
      }
      row.append(order);
      grid.append(row);
    }
    if (!profile.order.length) grid.append(hint('這張表格尚未建立自訂欄位。'));
    body.append(grid);
  }
  function quickQuery(body, prefs, sheets, refresh) {
    const c = prefs.custom;
    const sources = el(
      'div',
      'fs-settings',
      ...window.searchDisplay
        .normalize()
        .custom.sources.map((k) => check(kinds[k][0], c.sources.includes(k), (v) => setMember(c.sources, k, v)))
    );
    const list = el(
      'div',
      'sheetPick',
      ...sheets.map((s) => check(sheetName(s), c.sheetIds.includes(s.id), (v) => setMember(c.sheetIds, s.id, v)))
    );
    list.hidden = c.tableMode !== 'selected';
    body.append(
      hint(
        '快速查詢暫時套用條件，保留一般搜尋的來源及表格限制。客戶與文件依表格名稱辨識，不限日期。最近紀錄查詢 7 天內的資料。'
      ),
      block(
        '自訂查詢',
        sources,
        el(
          'div',
          'fs-settings',
          picker(
            '修改日期',
            [
              ['all', '不限日期'],
              ['today', '今天'],
              ['week', '最近 7 天'],
              ['month', '本月']
            ],
            c.period,
            (v) => (c.period = v)
          ),
          picker(
            '排序',
            [
              ['relevance', '相關性'],
              ['recent', '日期新到舊'],
              ['az', '名稱 A → Z'],
              ['za', '名稱 Z → A'],
              ['default', '預設排序']
            ],
            c.sort,
            (v) => (c.sort = v)
          ),
          btn(
            '還原自訂查詢',
            'refresh',
            () => {
              prefs.custom = window.searchDisplay.normalize().custom;
              refresh();
            },
            'flat'
          )
        )
      ),
      block(
        '紀錄表格',
        choices('自訂查詢表格', { all: '全部表格', selected: '指定表格' }, c.tableMode, (v) => {
          c.tableMode = v;
          list.hidden = v !== 'selected';
        }),
        list
      )
    );
  }
  function open({ temporary = false, tab = 'scope', get, sheets, apply, busy }) {
    const panel = modal(temporary ? '本次篩選' : '搜尋設定', temporary ? 730 : 842),
      { d, body, foot } = panel;
    let currentSheet = sheets[0]?.id;
    let baseline,
      draft,
      saving = false,
      loading = false;
    const dirty = () => JSON.stringify(draft) !== JSON.stringify(baseline);
    const tabs = { scope: '表格與日期', sources: '搜尋來源', match: '比對方式' };
    if (!temporary)
      Object.assign(tabs, { float: '浮動搜尋', fields: '顯示欄位', quick: '快速查詢', presets: '快捷按鈕' });
    let shortcuts = {};
    const manage = (id) =>
      discard(() => {
        d.close();
        if (window.settingsUI.openCategory('search') === false) return;
        requestAnimationFrame(() => {
          const target = document.getElementById(id);
          window.settingsCenter?.reveal(target);
          target?.closest('.settings-card')?.scrollIntoView({ block: 'start' });
          target?.focus({ preventScroll: true });
        });
      });
    const error = attr(el('div', 'error'), { role: 'alert' });
    const refresh = () => {
      body.replaceChildren(
        choices('搜尋設定分類', tabs, tab, (k) => {
          tab = k;
          refresh();
          body.querySelector('[aria-pressed=true]')?.focus();
        })
      );
      if (tab === 'scope') scope(body, draft, sheets, temporary, refresh);
      if (tab === 'sources') sources(body, draft, temporary);
      if (tab === 'match') match(body, draft, temporary);
      if (tab === 'float') floating(body, draft);
      if (tab === 'fields')
        displayFields(body, draft.f.searchDisplay, sheets, currentSheet, (id) => {
          currentSheet = id;
          refresh();
        });
      if (tab === 'quick') quickQuery(body, draft.f.searchDisplay, sheets, refresh);
      if (tab === 'presets') {
        body.append(hint('浮動搜尋使用下列快捷按鈕。進入完整設定可分別新增、排序及儲存日期或表格快捷按鈕。'));
        for (const [title, items, id, i] of [
          ['日期', shortcuts.date, 'floating-date-add', 'calendar'],
          ['表格', shortcuts.table, 'table-preset-add', 'sheet']
        ]) {
          const labels = items.filter((item) => item.enabled !== false).map((item) => el('span', 'tag', item.label));
          body.append(
            block(
              title + '快捷按鈕',
              el('div', 'line wrap', labels.length ? labels : el('small', '', '尚未啟用快捷按鈕')),
              btn('管理' + title + '快捷按鈕', i, () => manage(id), 'flat link')
            )
          );
        }
      }
      body.append(error);
    };
    function discard(then) {
      if (saving) return;
      if (!dirty()) {
        then();
        return;
      }
      const confirm = modal('放棄未套用的變更？', 410);
      confirm.body.append(el('p', '', '繼續後將保留原有設定。'));
      confirm.foot.append(
        btn('放棄變更', null, () => {
          confirm.d.close();
          then();
        }),
        btn('繼續編輯', null, () => confirm.d.close(), 'primary')
      );
      confirm.show();
    }
    panel.cancel = () => discard(() => d.close());
    async function load() {
      loading = true;
      body.replaceChildren(el('p', '', '讀取搜尋設定…'));
      save.disabled = true;
      try {
        const current = get(),
          native = temporary ? null : await window.desktopAPI.get();
        if (!temporary && !sheets.length && window.appSearchAPI?.search) {
          const info = await window.appSearchAPI.search('', { overview: true });
          sheets = info?.sheets || [];
          currentSheet = sheets[0]?.id;
        }
        const p = temporary ? { ...current.p } : prefs();
        const c = C.normalize(temporary ? current.c : native.globalSearchCriteria);
        const f = temporary ? {} : Object.fromEntries(Object.keys(floatFields).map((k) => [k, native[k]]));
        if (native) {
          f.searchDisplay = window.searchDisplay.normalize(native.searchDisplay);
          for (const [key, , , fallback] of dimensions) f[key] = native[key] ?? fallback;
          shortcuts = { date: native.floatingSearchDatePresets || [], table: native.floatingSearchTablePresets || [] };
        }
        draft = { p, c, f };
        baseline = structuredClone(draft);
        error.textContent = '';
        refresh();
        save.disabled = false;
      } catch (e) {
        body.replaceChildren(hint(e.message || String(e), 'warn'));
      } finally {
        loading = false;
      }
    }
    async function commit() {
      if (saving || loading || !draft) return;
      saving = true;
      save.disabled = true;
      body.inert = true;
      try {
        if (busy()) throw Error('請先完成目前的操作。');
        if (draft.c.sheetIds.length > 100) throw Error('最多可選擇 100 張表格。');
        const c = C.normalize(draft.c, true),
          { p, f } = draft;
        if (!Number.isInteger(p.searchSnippetLength) || p.searchSnippetLength < 80 || p.searchSnippetLength > 400)
          throw Error('摘要長度須為 80 至 400 的整數。');
        if (!temporary) {
          for (const [key, name, min] of dimensions)
            if (!Number.isInteger(f[key]) || f[key] < min || f[key] > 1200)
              throw Error('浮動搜尋' + name + '須為 ' + min + ' 至 1200 的整數。');
          const changes = (a, b) =>
            Object.fromEntries(Object.entries(a).filter(([key, v]) => JSON.stringify(v) !== JSON.stringify(b[key])));
          const patch = changes(f, baseline.f),
            local = changes(p, baseline.p);
          if (JSON.stringify(c) !== JSON.stringify(baseline.c)) patch.globalSearchCriteria = c;
          if (Object.keys(patch).length) await window.desktopAPI.configure(patch);
          if (Object.keys(local).length) window.settingsUI.update(local, { requireSave: true });
          if (Object.keys(local).some((k) => window.settingsUI.get()[k] !== local[k]))
            throw Error('主視窗設定尚未儲存，請重新讀取。');
        }
        d.close();
        apply(temporary ? { p, c } : null);
        toast(temporary ? '已套用本次篩選' : '已更新搜尋設定');
      } catch (e) {
        error.textContent = e.message || String(e);
        error.scrollIntoView({ block: 'nearest' });
      } finally {
        saving = false;
        save.disabled = false;
        body.inert = false;
      }
    }
    const save = btn(temporary ? '套用篩選' : '套用設定', 'check', commit, 'primary');
    foot.append(
      btn(
        temporary ? '清除條件' : '還原預設',
        'refresh',
        () => {
          if (loading || saving || !draft) return;
          const { p, c } = draft;
          draft.c = C.normalize(temporary ? { sources: c.sources } : {});
          for (const k of Object.keys(p))
            if (!temporary || !['searchFileActions', 'searchPageSize', 'searchSnippetLength'].includes(k))
              p[k] = window.studioSettingsModel.DEFAULTS[k];
          if (!temporary)
            draft.f = {
              floatingGlobalSearch: true,
              floatingSearchFiltersExpanded: false,
              floatingSearchCloseOnVisit: true,
              searchDisplay: window.searchDisplay.normalize(),
              floatingSearchWidth: 1100,
              floatingSearchHeight: 720,
              floatingSearchRememberConditions: true
            };
          else for (const k of C.SOURCES) draft.p[prefKey(k)] = prefs()[prefKey(k)];
          refresh();
        },
        'flat'
      ),
      btn(
        '重新讀取',
        null,
        () => {
          if (!loading) discard(load);
        },
        'flat'
      ),
      grow()
    );
    if (!temporary)
      foot.append(
        btn(
          '完整搜尋設定',
          'settings',
          () =>
            discard(() => {
              d.close();
              window.settingsUI.openCategory('search');
            }),
          'flat link'
        )
      );
    foot.append(btn('取消', null, panel.cancel), save);
    panel.show();
    return load();
  }
  function keys() {
    const panel = modal('鍵盤快捷鍵', 480);
    const list = el('div', 'facts');
    for (const [key, description] of [
      ['Ctrl + Shift + F', '前往全域搜尋'],
      ['Ctrl + F', '聚焦並選取搜尋文字'],
      ['↑ / ↓', '選取上、下一筆結果'],
      ['Home / End', '選取首筆或末筆'],
      ['Space', '展開或收合結果詳情'],
      ['Enter', '送出搜尋或前往選取項目'],
      ['Shift + F10', '開啟結果操作選單'],
      ['Esc', '取消搜尋、收合面板或離開輸入欄'],
      ['← / →', '調整已聚焦的分隔線，Home 還原寬度']
    ]) {
      list.append(el('div', 'line wrap', el('kbd', '', key), grow(), el('span', '', description)));
    }
    panel.body.append(list);
    panel.foot.append(btn('關閉', null, () => panel.d.close(), 'primary'));
    panel.show();
  }
  window.searchStudioPanels = Object.freeze({ open, keys, matching, prefs });
})();
