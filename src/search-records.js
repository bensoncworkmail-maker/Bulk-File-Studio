'use strict';
// One renderer for both entry points. Only the floating window receives a
// context-bound pin/history API. No query or record data is put in localStorage.
(() => {
  const { el, attr, ic, grow, count, hint, label, pressed, mark, resizer, choices } = window.searchStudio;
  const sortLabels = { recent: '日期新到舊', oldest: '日期舊到新', title: '標題 A → Z' };
  const densities = { compact: '精簡', standard: '標準', detail: '詳細' };
  const periods = { today: '今天', week: '最近 7 天', month: '本月', all: '不限日期' };
  const date = (d) =>
    [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
  function range(k) {
    if (k === 'all') return { from: '', to: '' };
    const end = new Date(),
      start = new Date(end);
    if (k === 'week') start.setDate(start.getDate() - 6);
    if (k === 'month') {
      start.setDate(1);
      end.setMonth(end.getMonth() + 1, 0);
    }
    return { from: date(start), to: date(end) };
  }
  const names = (list, key = 'name') => Object.fromEntries(list.map((t) => [t.id, t[key]]));
  const field = (name, input) => el('label', 'rb-field', el('span', '', name), input);
  const line = (...c) => el('div', 'line', ...c);
  function select(name, options, value, update) {
    const input = label(el('select'), name);
    for (const [key, title] of Object.entries(options)) input.add(new Option(title, key));
    if (Object.hasOwn(options, value)) input.value = value;
    input.addEventListener('change', () => update(input.value));
    return input;
  }
  function tick(text, value, update) {
    const input = el('input');
    input.type = 'checkbox';
    input.checked = value;
    input.addEventListener('change', () => update(input.checked));
    return el('label', 'tick', input, el('span', '', text));
  }
  function mount(root, api, config, filters) {
    const mini = Boolean(api.close),
      nav = mini ? null : document.getElementById('gs-nav');
    const lifecycle = new AbortController(),
      { signal } = lifecycle;
    const layoutKey = mini ? 'bfs-record-mini-layout-v1' : 'bfs-record-layout-v1';
    const view = { ...window.searchStudio.layoutPrefs(layoutKey), detail: true };
    const persist = () => window.searchStudio.saveLayout(view, layoutKey, notify);
    const folded = new Set();
    let version = 0,
      disposed = false,
      timer,
      noticeTimer,
      composing = false,
      data,
      selected = '',
      expanded = '',
      drawer = '',
      menu,
      dialog,
      savingPin = false;
    let prefSerial,
      windowPinned = config.pinnedWindow === true;
    const visible = () => !disposed && root.isConnected && !root.closest('.hidden');
    const msg = attr(el('div', 'rb-notice'), { role: 'status' });
    msg.hidden = true;
    function notify(text) {
      if (disposed) return;
      clearTimeout(noticeTimer);
      msg.textContent = text;
      msg.hidden = false;
      noticeTimer = setTimeout(() => (msg.hidden = true), 4300);
    }
    function button(text, g, action, cls = '') {
      const b = el('button', cls, g && ic(g), text ? el('span', '', text) : null);
      b.type = 'button';
      b.addEventListener('click', async (e) => {
        if (disposed) return;
        try {
          await action(b, e);
        } catch (err) {
          notify(err.message || String(err));
        }
      });
      return b;
    }
    const icon = (title, g, action, cls = '') => label(button('', g, action, 'icon ' + cls), title);
    const foldMenu = (focus = false) => {
      if (!menu) return;
      const { box, anchor } = menu;
      menu = null;
      box.remove();
      anchor.setAttribute('aria-expanded', 'false');
      if (focus && anchor.isConnected) anchor.focus({ preventScroll: true });
    };
    function popup(anchor, items, point) {
      const same = menu?.anchor === anchor;
      foldMenu();
      if (same && !point) return;
      const box = attr(el('div', 'rb-menu'), { role: 'menu' });
      menu = { box, anchor };
      anchor.setAttribute('aria-expanded', 'true');
      for (const [text, g, task] of items.filter(Boolean)) {
        const item = button(
          text,
          g,
          () => {
            foldMenu(true);
            return task();
          },
          'flat'
        );
        box.append(attr(item, { role: 'menuitem' }));
      }
      root.append(box);
      const r = anchor.getBoundingClientRect(),
        w = box.offsetWidth,
        h = box.offsetHeight;
      box.style.left = Math.max(6, Math.min(innerWidth - w - 6, point?.clientX ?? r.left)) + 'px';
      box.style.top =
        Math.max(
          6,
          Math.min(innerHeight - h - 6, point?.clientY ?? (r.bottom + h < innerHeight ? r.bottom : r.top - h))
        ) + 'px';
      box.firstChild.focus({ preventScroll: true });
      box.addEventListener('keydown', (e) => {
        const items = [...box.children],
          i = items.indexOf(e.target);
        const index = {
          ArrowDown: (i + 1) % items.length,
          ArrowUp: (i - 1 + items.length) % items.length,
          Home: 0,
          End: items.length - 1
        }[e.key];
        if (index != null) {
          e.preventDefault();
          items[index].focus();
        }
        if (e.key === 'Tab') foldMenu(true);
      });
    }
    for (const name of ['pointerdown', 'focusin'])
      document.addEventListener(
        name,
        (e) => {
          if (menu && !menu.box.contains(e.target) && !menu.anchor.contains(e.target)) foldMenu();
        },
        { signal }
      );
    function modal(title, wide = false) {
      if (dialog) return;
      foldMenu();
      const d = el('dialog', 'rb-dialog' + (wide ? ' rb-wide' : '')),
        body = el('div', 'rb-content'),
        foot = line(),
        error = attr(el('p', 'rb-error'), { role: 'alert' });
      const state = (dialog = { d, body, foot, error, changed: false, saving: false });
      function cancel() {
        if (state.saving) return;
        if (!state.changed || window.confirm('放棄尚未套用的變更？')) d.close();
      }
      state.cancel = cancel;
      d.setAttribute('aria-label', title);
      d.append(line(el('h2', '', title), grow(), icon('關閉', 'x', cancel)), body, error, foot);
      d.addEventListener('cancel', (e) => {
        e.preventDefault();
        cancel();
      });
      d.addEventListener('close', () => {
        if (dialog === state) dialog = null;
        d.remove();
      });
      root.append(d);
      d.showModal();
      return state;
    }
    const adjust = (l, k, value) => {
      l[k] = value;
      l.page = 0;
      if (k === 'sheetId') Object.assign(l, { masterId: '', dateField: '', stateField: '', value: '' });
      if (k === 'stateField') l.value = '';
    };
    function dates(f, change) {
      return el(
        'div',
        'rb-dates',
        Object.entries(periods).map(([k, text]) => {
          const r = range(k);
          return pressed(
            button(text, null, () => change(r)),
            (f.from || '') === r.from && (f.to || '') === r.to
          );
        })
      );
    }
    const columns = (d) => ({ '': d.followUp ? d.followUp + '優先' : '修改日期', ...names(d.dateFields, 'label') });
    const parent = (d, l, change) =>
      d.masters.length || d.masterRequired
        ? select(
            '所屬主紀錄',
            { '': d.masterRequired ? '選擇主紀錄' : '全部主紀錄', ...names(d.masters, 'title') },
            l.masterId,
            change
          )
        : null;
    function moreFilters() {
      if (!data || dialog) return;
      const box = modal('篩選紀錄'),
        { body, foot, error, d } = box;
      const draft = { ...filters, page: 0 };
      let preview = 0;
      const total = attr(el('small', 'rb-count'), { role: 'status' });
      const apply = button(
        '套用篩選',
        'check',
        () => {
          if (apply.disabled) return;
          d.close();
          Object.assign(filters, draft);
          commit();
        },
        'primary'
      );
      function update(k, v) {
        adjust(draft, k, v);
        box.changed = true;
        void paint();
      }
      async function paint() {
        const ticket = ++preview;
        apply.disabled = true;
        error.textContent = '';
        total.textContent = '讀取中…';
        const bad = draft.from && draft.to && draft.from > draft.to;
        try {
          const info = await api.data({ ...draft, ...(bad ? { from: '', to: '' } : {}) });
          if (dialog !== box || ticket !== preview || disposed) return;
          draft.sheetId = info.sheetId || '';
          const sheet = select('紀錄表格', names(info.tables), draft.sheetId, (v) => update('sheetId', v));
          const owner = parent(info, draft, (v) => update('masterId', v));
          const period = el(
            'div',
            'rb-grid',
            ...['from', 'to'].map((k, i) => {
              const input = el('input');
              input.type = 'date';
              input.value = draft[k] || '';
              input.addEventListener('change', () => update(k, input.value));
              return field(i ? '結束日期（含）' : '開始日期', input);
            })
          );
          const state = select(
            '狀態／欄位',
            { '': '不限欄位', ...names(info.stateFields, 'label') },
            draft.stateField,
            (v) => update('stateField', v)
          );
          const values = select(
            '欄位值',
            {
              '': '全部值',
              ...Object.fromEntries(
                info.states.map((v) => [v, info.checkbox ? (v === 'true' ? '已勾選' : '未勾選') : v])
              )
            },
            draft.value,
            (v) => update('value', v)
          );
          const group = el('div', 'rb-grid', field('紀錄表格', sheet), owner && field('所屬主紀錄', owner));
          const active = document.activeElement,
            focus = body.contains(active) ? [...body.querySelectorAll('input,button,select')].indexOf(active) : -1;
          body.replaceChildren(
            group,
            field(
              '日期依據',
              select('日期依據', columns(info), draft.dateField, (v) => update('dateField', v))
            ),
            dates(draft, (r) => {
              Object.assign(draft, r);
              box.changed = true;
              void paint();
            }),
            period
          );
          if (info.stateFields.length)
            body.append(
              el('div', 'rb-grid', field('狀態與欄位', state), info.states.length ? field('欄位值', values) : null)
            );
          if (mini)
            body.append(
              tick('下次開啟浮動紀錄時展開篩選', !!draft.advanced, (v) => {
                draft.advanced = v;
                box.changed = true;
              })
            );
          body.querySelectorAll('input,button,select')[focus]?.focus({ preventScroll: true });
          if (bad) error.textContent = '開始日期不可晚於結束日期。';
          apply.disabled = !!bad;
          total.textContent = bad ? '' : info.presentation.showCount ? '符合 ' + info.total + ' 筆' : '';
        } catch (e) {
          if (ticket === preview) {
            error.textContent = e.message;
            total.textContent = '';
          }
        }
      }
      foot.append(
        button(
          '清除篩選',
          'refresh',
          () => {
            Object.assign(draft, cleared());
            box.changed = true;
            return paint();
          },
          'flat'
        ),
        total,
        grow(),
        button('取消', null, box.cancel),
        apply
      );
      void paint();
    }
    async function settings() {
      if (mini) return api.logRecord('settings');
      if (dialog) return;
      const box = modal('紀錄瀏覽設定'),
        { d, body, error, foot } = box;
      body.textContent = '正在讀取設定…';
      try {
        const [current, options] = await Promise.all([api.settings(), api.tables()]);
        if (disposed || dialog !== box) return;
        const initial = JSON.stringify(current.logView);
        let draft = structuredClone(current.logView);
        const tables = options.sheets;
        const set = (k, v) => {
          draft[k] = v;
          box.changed = true;
          error.textContent = '';
        };
        function render() {
          body.replaceChildren(
            el('h3', '', '表格範圍'),
            choices('表格範圍', { all: '所有表格', selected: '只顯示勾選的表格' }, draft.scope, (v) => {
              set('scope', v);
              render();
            })
          );
          if (draft.scope === 'selected') {
            const missing = draft.sheetIds
              .filter((id) => !tables.some((t) => t.id === id))
              .map((id) => ({ id, name: '表格已移除（' + id.slice(0, 8) + '）' }));
            body.append(
              el(
                'div',
                'rb-grid rb-pick',
                [...tables, ...missing].map((t) =>
                  tick((t.parentSheetId ? '↳ ' : '') + t.name, draft.sheetIds.includes(t.id), (on) =>
                    set('sheetIds', on ? [...draft.sheetIds, t.id] : draft.sheetIds.filter((id) => id !== t.id))
                  )
                )
              )
            );
          }
          const item = (k, name, list) =>
            field(
              name,
              select(name, list, draft[k], (v) => set(k, k === 'previewLines' ? Number(v) : v))
            );
          body.append(
            el('small', '', '主視窗與浮動紀錄共用，指定表格的快捷入口沿用原有範圍。'),
            el('h3', '', '紀錄預設值'),
            el(
              'div',
              'rb-grid',
              item('layout', '顯示方式', { list: '清單', cards: '卡片' }),
              item('sort', '排序', sortLabels),
              item('dateSource', '日期來源', { followUp: '跟進日期優先，空白用修改日期', modified: '最後修改日期' }),
              item('previewLines', '筆記預覽', { 0: '隱藏筆記', 1: '1 行', 2: '2 行', 3: '3 行', 4: '4 行', 5: '5 行' })
            ),
            tick('顯示紀錄筆數', draft.showCount, (v) => set('showCount', v)),
            el('h3', '', '浮動紀錄'),
            tick('沒有釘選時仍顯示釘選區', draft.showEmptyPins, (v) => set('showEmptyPins', v)),
            tick('顯示「釘住視窗」按鈕', draft.showWindowPin, (v) => set('showWindowPin', v))
          );
        }
        async function apply() {
          if (box.saving) return;
          if (draft.scope === 'selected' && !tables.some((t) => draft.sheetIds.includes(t.id))) {
            error.textContent = '請勾選至少一個可用表格。';
            return;
          }
          box.saving = true;
          body.inert = foot.inert = true;
          try {
            if (JSON.stringify((await api.settings()).logView) !== initial)
              throw Error('其他視窗已更新設定。請重新開啟後再套用。');
            const out = await api.configure(draft);
            d.close();
            preferencesChanged(out.settings.logView);
          } catch (e) {
            error.textContent = e.message;
          } finally {
            box.saving = false;
            body.inert = foot.inert = false;
          }
        }
        foot.append(
          button(
            '還原預設',
            'refresh',
            () => {
              draft = {
                scope: 'all',
                sheetIds: [],
                sort: 'recent',
                layout: 'list',
                dateSource: 'followUp',
                previewLines: 1,
                showCount: false,
                showEmptyPins: false,
                showWindowPin: true
              };
              box.changed = true;
              render();
            },
            'flat'
          ),
          grow(),
          button('取消', null, box.cancel),
          button('套用設定', 'check', apply, 'primary')
        );
        render();
      } catch (e) {
        error.textContent = e.message;
      }
    }

    const left = el('aside', 'rb-left'),
      tables = el('div', 'rb-sheets'),
      fast = el('div', 'sideopts'),
      top = el('div', 'line rb-top'),
      actions = el('div', 'line rb-actions');
    const form = el('div', 'rb-form'),
      tools = el('div', 'line rb-tools'),
      input = label(el('input'), '搜尋紀錄'),
      chips = el('div', 'line rb-chips');
    const list = el('section', 'rb-list'),
      summary = el('div', 'line rb-summary'),
      rows = el('div', 'rb-rows'),
      right = attr(el('aside', 'rb-right'), { 'aria-label': '紀錄總覽' }),
      split = el('div', 'rb-split');
    const center = el('div', 'rb-center', top, form, chips, split),
      status = el('footer', 'line rb-status');
    const cover = button('', null, closeDrawer, 'rb-cover');
    cover.tabIndex = -1;
    cover.setAttribute('aria-label', '收合面板');
    const narrow = () => innerWidth < 880,
      overlay = () => innerWidth < 1100;
    const sideToggle = () => {
      if (narrow()) drawer = drawer === 'left' ? '' : 'left';
      else {
        view.left = !view.left;
        persist();
      }
      layout();
      if (drawer) tables.querySelector('[aria-checked=true]')?.focus();
    };
    const sideButton = icon('切換紀錄表格', 'left', sideToggle);
    const panelButton = icon('切換紀錄總覽', 'right', () => {
      if (!right.hidden) closeDetail();
      else choose(selected, true);
    });
    const stay = icon('釘住視窗', 'layers', async (b) => {
      b.disabled = true;
      try {
        windowPinned = await api.pinWindow(!windowPinned);
        pressed(stay, windowPinned);
        label(stay, windowPinned ? '取消獨立置頂' : '保持置頂，隱藏浮動工具時仍顯示');
      } finally {
        b.disabled = false;
      }
    });
    pressed(stay, windowPinned);
    const slot = el('div', 'rb-modes'),
      miniSelect = el('div', 'line rb-miniSelect');
    function resize(name, key, min, max, sign) {
      const handle = attr(el('div', 'resize rb-drag'), {
        role: 'separator',
        'aria-orientation': 'vertical',
        'aria-label': name,
        tabindex: 0
      });
      resizer(handle, view, key, min, max, key === 'side' ? 224 : 380, sign, layout, { persist, step: 12, home: min });
      return handle;
    }
    const sideGrip = resize('紀錄表格寬度', 'side', 192, 340, 1),
      detailGrip = resize('紀錄總覽寬度', 'wide', 320, 640, -1);
    const keyHelp = () => {
      const { d, body, foot } = modal('紀錄瀏覽快捷鍵');
      for (const [k, v] of [
        ['Ctrl + F', '聚焦搜尋框'],
        ['↓ ↑', '選取下一筆或上一筆紀錄'],
        ['Home / End', '跳到本頁第一筆或最後一筆'],
        ['Enter', '前往工作區'],
        ['Space', '原地展開或收合'],
        ['Shift + F10', '開啟紀錄操作'],
        ['Esc', '收合操作選單、詳情或總覽']
      ])
        body.append(line(el('kbd', '', k), el('span', '', v)));
      foot.append(
        grow(),
        button('關閉', null, () => d.close())
      );
    };
    const clear = icon('清除搜尋文字', 'x', () => {
      input.value = '';
      update('query', '');
      input.focus();
    });
    const run = button('搜尋', 'search', () => update('query', input.value), 'primary rb-run');
    input.type = 'search';
    input.maxLength = 256;
    input.autocomplete = 'off';
    input.placeholder = mini ? '搜尋標題或內容' : '搜尋標題、筆記、欄位或標籤…';
    input.value = filters.query || '';
    clear.hidden = !input.value;
    const inputBox = el('div', 'line rb-input', ic('search'), input, clear, mini ? null : el('kbd', '', 'Ctrl + F'));
    const firstLine = el('div', 'line rb-line', inputBox, mini ? miniSelect : run);
    form.append(firstLine, tools);
    const live = attr(el('span', 'sr'), { role: 'status', 'aria-live': 'polite' });
    const refresh = icon('重新整理', 'refresh', () => load(true));
    const cog = icon('紀錄瀏覽設定', 'settings', settings);
    if (!mini) {
      actions.append(
        sideButton,
        button('浮動紀錄', 'ws', () => api.openMini(), 'flat rb-miniBtn'),
        button('浮動搜尋', 'float', () => api.openSearch(), 'flat rb-miniBtn'),
        cog,
        refresh,
        panelButton
      );
      for (const b of actions.querySelectorAll('.rb-miniBtn')) label(b, b.textContent);
      left.append(
        el('div', 'sidehead line', el('h2', '', '紀錄表格'), grow(), icon('收合表格側欄', 'left', sideToggle)),
        el('div', 'rb-rail', tables, fast),
        el(
          'div',
          'sidefoot',
          button('紀錄瀏覽設定', 'settings', settings, 'flat'),
          button('鍵盤快捷鍵', 'key', keyHelp, 'flat')
        )
      );
      top.append(slot, grow(), actions);
    } else {
      top.append(ic('ws'), el('strong', '', '浮動紀錄'), grow(), stay, refresh, cog);
      stay.hidden = true;
    }
    list.append(summary, rows);
    split.append(list, detailGrip, right);
    const work = el('div', 'rb-work', left, sideGrip, center, cover);
    root.classList.add('record-studio');
    root.dataset.mini = String(mini);
    root.replaceChildren(work, status, live, msg);
    rows.setAttribute('role', 'region');
    rows.setAttribute('aria-label', '紀錄清單');
    function layout() {
      if (disposed) return;
      if ((!narrow() && drawer === 'left') || (!overlay() && drawer === 'right') || (!selected && drawer === 'right'))
        drawer = '';
      const width = Math.min(view.side, Math.max(192, innerWidth - 717));
      left.hidden = mini || (narrow() ? drawer !== 'left' : !view.left);
      right.hidden = mini || !selected || !view.detail || (overlay() && drawer !== 'right');
      sideGrip.hidden = left.hidden || narrow();
      detailGrip.hidden = right.hidden || overlay();
      cover.hidden = !drawer;
      status.hidden = mini;
      list.inert = form.inert = chips.inert = top.inert = !!drawer;
      left.inert = drawer === 'right';
      panelButton.disabled = !selected;
      pressed(panelButton, !right.hidden);
      pressed(sideButton, !left.hidden);
      root.style.setProperty('--rb-side', width + 'px');
      root.style.setProperty(
        '--rb-right',
        Math.min(view.wide, Math.max(320, innerWidth - (left.hidden ? 0 : width) - 510)) + 'px'
      );
      root.dataset.density = view.density;
    }
    function closeDrawer() {
      const old = drawer;
      drawer = '';
      layout();
      if (old === 'left') sideButton.focus();
      else activeRow()?.focus({ preventScroll: true });
    }
    function closeDetail() {
      view.detail = view.pin = false;
      persist();
      drawer = '';
      layout();
      activeRow()?.focus({ preventScroll: true });
    }
    function cleared() {
      return { masterId: '', dateField: '', from: '', to: '', stateField: '', value: '' };
    }
    function memory() {
      if (!api.saveFilters) return;
      const { page, ...saved } = filters;
      api.saveFilters(saved).catch((e) => notify('無法記住篩選。' + e.message));
    }
    function commit() {
      filters.page = 0;
      expanded = '';
      selected = '';
      drawer = '';
      memory();
      return load();
    }
    function update(k, v) {
      adjust(filters, k, v);
      return commit();
    }
    function applyDates(range) {
      Object.assign(filters, range);
      return commit();
    }
    function sidebar(info) {
      const rail = tables.parentElement,
        y = rail.scrollTop;
      const groups = new Map();
      for (const sheet of info.tables) {
        if (!groups.has(sheet.areaId)) groups.set(sheet.areaId, []);
        groups.get(sheet.areaId).push(sheet);
      }
      tables.replaceChildren();
      if (api.clearScope) tables.append(button('返回預設表格', 'back', api.clearScope, 'flat link'));
      for (const [id, sheets] of groups) {
        const closed = folded.has(id);
        const head = button(
          sheets[0].area || '未分組',
          closed ? 'next' : 'down',
          () => {
            if (closed) folded.delete(id);
            else folded.add(id);
            sidebar(info);
            tables.querySelectorAll('.rb-group')[[...groups.keys()].indexOf(id)]?.focus({ preventScroll: true });
          },
          'flat rb-group'
        );
        head.setAttribute('aria-expanded', !closed);
        const group = attr(el('div', 'cats'), { role: 'radiogroup', 'aria-label': sheets[0].area });
        group.hidden = closed;
        for (const sheet of sheets) {
          const current = sheet.id === info.sheetId;
          const b = attr(
            button(
              sheet.name,
              sheet.master ? 'stack' : 'sheet',
              async () => {
                view.detail = true;
                await update('sheetId', sheet.id);
                if (narrow()) input.focus();
                else tables.querySelector('[aria-checked=true]')?.focus({ preventScroll: true });
              },
              'cat'
            ),
            { role: 'radio', 'aria-checked': current, title: sheet.name }
          );
          if (sheet.count != null) b.append(grow(), count(sheet.count));
          group.append(b);
        }
        tables.append(head, group);
      }
      fast.replaceChildren(
        el('h3', '', '快速日期'),
        dates(filters, applyDates),
        select('日期依據', columns(info), filters.dateField, (v) => update('dateField', v))
      );
      rail.scrollTop = y;
      status.replaceChildren(
        ic('shield', 14),
        el('span', '', '本機紀錄'),
        el(
          'span',
          'rb-statusDate',
          filters.dateField
            ? columns(info)[filters.dateField]
            : info.followUp
              ? info.followUp + '優先，未填時採用修改日期'
              : '以修改日期篩選'
        ),
        grow(),
        el('span', 'rb-hints', '↑ ↓ 選取　Space 展開　Enter 前往　Esc 收合')
      );
    }
    tables.addEventListener('keydown', (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || !e.target.matches('.cat')) return;
      const buttons = [...tables.querySelectorAll('.cats:not([hidden]) .cat')];
      const i = buttons.indexOf(e.target);
      const next = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: buttons.length - 1 }[e.key];
      if (next == null) return;
      e.preventDefault();
      if (buttons[next]) {
        buttons[next].focus();
        buttons[next].click();
      }
    });
    function changeView(k, v) {
      filters[k] = v;
      memory();
      if (k === 'layout') {
        data.layout = v;
        renderRows(true);
        drawTools(data);
      } else {
        filters.page = 0;
        load();
      }
    }
    function stickerMenu(b) {
      popup(
        b,
        [
          ['show', '顯示全部'],
          ['hide', '隱藏全部'],
          ['expand', '展開全部'],
          ['collapse', '收合全部'],
          ['clear', '取消全部釘選']
        ].map(([k, text]) => [
          text,
          k === 'clear' ? 'trash' : 'note',
          async () => {
            if (k === 'clear' && !window.confirm('取消所有來源的桌面便條釘選？')) return;
            await api.stickers(k);
            return load(true);
          }
        ])
      );
    }
    function drawTools(info) {
      const only = mini && filters.pinnedOnly;
      tools.replaceChildren();
      const owner = parent(info, filters, (v) => update('masterId', v));
      const filter = button(mini ? '更多篩選' : '篩選', 'filter', moreFilters, mini ? 'flat' : 'rb-filter');
      label(filter, '篩選紀錄');
      filter.setAttribute('aria-haspopup', 'dialog');
      if (mini) {
        stay.hidden = !info.presentation.showWindowPin || !api.pinWindow;
        firstLine.hidden = !!only;
        const pick = select('紀錄表格', names(info.tables), info.sheetId, (v) => update('sheetId', v));
        miniSelect.replaceChildren(pick);
        if (owner) miniSelect.append(owner);
        tools.append(
          pressed(
            button(
              '只看釘選',
              'pin',
              () => {
                filters.pinnedOnly = !filters.pinnedOnly;
                if (filters.pinnedOnly) filters.pinsExpanded = true;
                memory();
                layout();
                renderRows();
                drawTools(data);
              },
              'flat'
            ),
            !!only
          )
        );
        if (!only) tools.append(filter);
        tools.append(
          button(
            '檢視',
            'list',
            (b) =>
              popup(b, [
                ...Object.entries({ list: '清單', cards: '卡片' }).map(([k, v]) => [
                  v,
                  info.layout === k ? 'check' : 'list',
                  () => changeView('layout', k)
                ]),
                ...Object.entries(sortLabels).map(([k, v]) => [
                  v,
                  info.sort === k ? 'check' : 'sort',
                  () => changeView('sort', k)
                ])
              ]),
            'flat'
          ),
          button('桌面便條', 'pin', stickerMenu, 'flat')
        );
      } else {
        if (owner) tools.append(owner);
        const sort = label(
          button(
            sortLabels[info.sort],
            'sort',
            (b) =>
              popup(
                b,
                Object.entries(sortLabels).map(([k, v]) => [
                  v,
                  info.sort === k ? 'check' : 'sort',
                  () => changeView('sort', k)
                ])
              ),
            'rb-sort'
          ),
          '排序'
        );
        sort.append(ic('down', 14));
        const group = attr(el('div', 'segments'), { role: 'group', 'aria-label': '顯示方式' });
        for (const [k, name] of [
          ['list', '清單'],
          ['cards', '卡片']
        ])
          group.append(
            pressed(
              icon(name, k === 'list' ? 'list' : 'all', () => changeView('layout', k)),
              info.layout === k
            )
          );
        tools.append(filter, sort, group);
      }
      chips.replaceChildren();
      function chip(text, reset) {
        const b = button(text, null, reset, 'chip');
        b.append(ic('x', 13));
        chips.append(label(b, '移除' + text));
      }
      if (filters.masterId) chip(names(info.masters, 'title')[filters.masterId], () => update('masterId', ''));
      if (filters.from || filters.to || filters.dateField)
        chip(
          [columns(info)[filters.dateField || ''], filters.from || '不限起日', filters.to || '不限迄日'].join(' · '),
          () => {
            filters.dateField = '';
            applyDates({ from: '', to: '' });
          }
        );
      if (filters.stateField)
        chip(
          [
            names(info.stateFields, 'label')[filters.stateField],
            filters.value ? (info.checkbox ? (filters.value === 'true' ? '已勾選' : '未勾選') : filters.value) : ''
          ]
            .filter(Boolean)
            .join(' · '),
          () => update('stateField', '')
        );
      if (chips.children.length || filters.query)
        chips.append(
          button(
            '清除篩選',
            'refresh',
            () => {
              input.value = '';
              Object.assign(filters, cleared(), { query: '' });
              commit();
            },
            'flat link'
          )
        );
      chips.hidden = !!only || !chips.children.length;
      clear.hidden = !input.value;
    }

    function activeRow() {
      return rows.querySelector('.rb-row[aria-current=true]');
    }
    const hl = (text) => mark(text, filters.query || '', false);
    const tile = (row) => window.searchStudio.tile({ kind: 'record', sheet: row.sheet });
    async function action(kind, row) {
      if (!mini) await detail(row.id);
      if (!disposed) return api.action(kind, row.id);
    }
    const copyField = (row) => async (f) => {
      try {
        if (mini) await api.logRecord('copy-field', row.id, f.id);
        else await window.appSearchAPI.copyPath(f.value);
        notify('已複製' + f.label);
      } catch (e) {
        notify(e.message);
      }
    };
    const detail = (id) => (api.logDetail ? api.logDetail(id) : api.logRecord('detail', id));
    async function pin(row, pinned) {
      if (savingPin) return;
      savingPin = true;
      try {
        if (mini) await api.logRecord('pin', row.id, !pinned);
        else {
          await detail(row.id);
          await api.pin(row.id);
        }
        if (disposed) return;
        if (!pinned) filters.pinsExpanded = true;
        if (mini) await load(true);
        notify(pinned ? '已取消釘選' : '已釘選為桌面便條');
      } finally {
        savingPin = false;
      }
    }
    function actionsFor(row, pinned) {
      const items = [
        button('提醒', 'bell', () => action('reminder', row)),
        button('前往工作區', 'external', () => action('visit', row), 'soft')
      ];
      if (pinned) items.push(button('編輯', 'draft', () => api.logRecord('edit', row.id)));
      return el('div', 'line rb-commands', items);
    }
    async function fill(holder, row) {
      const ticket = version;
      holder.textContent = '讀取中…';
      try {
        const v = await detail(row.id);
        if (disposed || ticket !== version || !holder.isConnected) return;
        const values = el('dl', 'rb-values');
        for (const f of v.fields)
          values.append(
            el('dt', '', f.label),
            el('dd', 'fs-pair', el('span', '', hl(f.value || '—')), window.searchStudio.fieldCopy(f, copyField(row)))
          );
        values.append(
          el('dt', '', '最後修改'),
          el(
            'dd',
            '',
            new Date(v.updatedAt).toLocaleString('zh-TW', { hour12: false, dateStyle: 'short', timeStyle: 'short' })
          )
        );
        holder.replaceChildren(
          el(
            'div',
            'rb-head',
            tile(row),
            el(
              'div',
              '',
              el('h2', '', hl(v.title)),
              el(
                'small',
                '',
                [data.tables.find((s) => s.id === data.sheetId && !mini)?.area, v.sheet].filter(Boolean).join(' ／ ')
              )
            )
          ),
          values,
          ...(!v.notes && v.hideEmpty
            ? []
            : [el('h3', '', '筆記'), el('p', 'rb-note', v.notes ? hl(v.notes) : '尚未填寫筆記。')])
        );
        if (v.tags.length)
          holder.append(
            el('h3', '', '標籤'),
            el(
              'div',
              'rb-tags',
              v.tags.map((tag) =>
                button(
                  tag,
                  'tag',
                  () => {
                    if (dialog) dialog.d.close();
                    filters.pinnedOnly = false;
                    input.value = tag.slice(0, 256);
                    update('query', input.value);
                  },
                  'tag'
                )
              )
            )
          );
        if (!mini && v.files?.length) {
          const links = el('div', 'rb-links');
          for (const f of v.files) {
            if (!f.path) continue;
            const { name, folder } = window.searchStudio.locationInfo(f.path);
            const link = line(
              ic('file'),
              attr(el('span', '', window.searchStudio.shortName(name), el('small', 'fs-folder', folder)), {
                title: [f.label, f.path].filter(Boolean).join(' · ')
              }),
              grow(),
              icon('複製路徑', 'copy', () => api.file(f, 'copy', notify))
            );
            if (f.favoriteId && api.showFileActions())
              link.append(
                icon('開啟', 'external', () => api.file(f, 'open', notify)),
                icon('開啟所在位置', 'folder', () => api.file(f, 'show', notify))
              );
            links.append(link);
          }
          if (links.children.length) holder.append(el('h3', '', '相關位置'), links);
        }
      } catch (e) {
        if (ticket === version) holder.textContent = e.message;
      }
    }
    function zoom(row, pinned = false) {
      const box = modal('放大閱讀', true);
      if (!box) return;
      const close = () => box.d.close();
      box.foot.append(
        button('返回', 'back', close),
        grow(),
        button('提醒', 'bell', () => {
          close();
          return action('reminder', row);
        }),
        button(
          '前往工作區',
          'external',
          () => {
            close();
            return action('visit', row);
          },
          'primary'
        )
      );
      fill(box.body, row);
    }
    function overview(scroll = 0) {
      const row = data?.rows.find((r) => r.id === selected);
      right.replaceChildren();
      if (!row || mini || !view.detail || (overlay() && drawer !== 'right')) return;
      const header = el(
        'div',
        'detBar line',
        el('h2', '', '紀錄總覽'),
        grow(),
        pressed(
          icon(view.pin ? '取消固定總覽' : '固定總覽', 'lock', (b) => {
            view.pin = !view.pin;
            persist();
            pressed(b, view.pin);
            label(b, view.pin ? '取消固定總覽' : '固定總覽');
          }),
          view.pin
        ),
        icon('放大閱讀', 'expand', () => zoom(row)),
        icon('收合紀錄總覽', 'x', closeDetail, 'rb-close')
      );
      const body = el('div', 'rb-body');
      right.append(header, body, actionsFor(row, false));
      fill(body, row).then(() => {
        body.scrollTop = scroll;
      });
    }
    function choose(id, open = false, focus = false) {
      if (!id) return;
      selected = id;
      for (const item of rows.querySelectorAll('.rb-row')) {
        const yes = item.dataset.id === id;
        item.setAttribute('aria-current', yes);
        item.tabIndex = yes ? 0 : -1;
        for (const b of item.querySelectorAll('.rb-title,.rb-more,.rb-peek')) b.tabIndex = item.tabIndex;
      }
      if (open && !mini) {
        view.detail = true;
        drawer = overlay() ? 'right' : '';
      }
      overview();
      layout();
      if (drawer === 'right') right.querySelector('.rb-close')?.focus({ preventScroll: true });
      else if (focus) {
        const target = activeRow();
        target?.focus({ preventScroll: true });
        target?.scrollIntoView({ block: 'nearest' });
      }
    }
    function toggle(row) {
      const pos = [...rows.querySelectorAll('.rb-row')]
        .find((e) => e.dataset.id === row.id)
        ?.getBoundingClientRect().top;
      expanded = expanded === row.id ? '' : row.id;
      selected = row.id;
      if (!view.pin && expanded) view.detail = false;
      renderRows(true);
      const entry = activeRow();
      if (!entry) return;
      if (pos) rows.scrollTop += entry.getBoundingClientRect().top - pos;
      entry.querySelector('.rb-title').focus({ preventScroll: true });
      if (expanded && entry.getBoundingClientRect().bottom > rows.getBoundingClientRect().bottom)
        entry.scrollIntoView({ block: 'start' });
    }
    function rowView(row, pinned = false) {
      const current = selected === row.id,
        open = expanded === row.id;
      const item = attr(el('article', 'rb-row'), {
        'aria-current': current,
        tabindex: current ? 0 : -1,
        'aria-label': row.title
      });
      item.dataset.id = row.id;
      item.dataset.expanded = String(open);
      const title = attr(
        button('', null, () => toggle(row), 'txt rb-title'),
        { title: row.title, 'aria-expanded': open, 'aria-label': '切換詳情 ' + row.title, tabindex: item.tabIndex }
      );
      title.dataset.logToggle = row.id;
      title.append(hl(row.title));
      const main = el('div', 'rb-copy'),
        head = line(title);
      const state = row.markers?.at(-1);
      if (state?.value) {
        const badge = el('span', 'rb-state', state.value);
        badge.title = state.label + ' · ' + state.value;
        badge.dataset.tone = /完成|簽署|^已勾/.test(state.value)
          ? 'green'
          : /待處理|未完成|待覆/.test(state.value)
            ? 'amber'
            : 'blue';
        head.append(badge);
      }
      main.append(head);
      const meta = line();
      meta.classList.add('rb-sub');
      if (row.context || pinned)
        meta.append(el('small', '', hl([pinned ? row.sheet : '', row.context].filter(Boolean).join(' · '))));
      if (!open && row.summary && data.presentation.previewLines > 0) {
        const note = el('p', '', hl(row.summary.replace(/\s+/g, ' ').trim()));
        note.style.setProperty('--lines', data.presentation.previewLines);
        meta.append(note);
      }
      const displayed = {
        ...row,
        preview: row.preview?.filter((f) => f.copy || !(f.value && [row.context, state?.value].includes(f.value)))
      };
      const preview = window.searchStudio.previewLines(displayed, hl, copyField(row));
      if (preview) main.append(preview);
      if (meta.childElementCount) main.append(meta);
      if (row.tags?.length)
        main.append(
          el(
            'div',
            'rb-labels',
            row.tags.map((t) => el('span', '', hl(t))),
            row.tagCount > row.tags.length ? el('span', '', '+' + (row.tagCount - row.tags.length)) : null
          )
        );
      const more = attr(
        icon('更多操作 · ' + row.title, 'more', (b) => options(b), 'rb-more'),
        { tabindex: item.tabIndex, 'aria-haspopup': 'menu' }
      );
      function options(b, point) {
        choose(row.id);
        popup(
          b,
          [
            !mini && ['在總覽查看', 'right', () => choose(row.id, true)],
            [open ? '收合詳情' : '展開詳情', 'list', () => toggle(row)],
            ['放大閱讀', 'expand', () => zoom(row, pinned)],
            ['前往工作區', 'external', () => action('visit', row)],
            ['新增提醒', 'bell', () => action('reminder', row)],
            !mini && ['提醒排程', 'clock', () => window.recordRemindersUI.open()],
            [pinned ? '取消釘選' : '釘選為桌面便條', 'pin', () => pin(row, pinned)],
            pinned && ['顯示便條', 'view', () => api.logRecord('sticker', row.id)],
            pinned && ['編輯', 'draft', () => api.logRecord('edit', row.id)]
          ],
          point
        );
      }
      const time = el('time', '', row.date === date(new Date()) ? '今天' : row.date || '');
      time.title = row.date || '';
      const body = el('div', 'rb-entry', tile(row), main, time);
      if (mini)
        body.append(
          pressed(
            icon(pinned ? '取消釘選' : '釘選為桌面便條', 'pin', () => pin(row, pinned)),
            pinned
          )
        );
      const peek = attr(
        icon('切換詳情 · ' + row.title, open ? 'down' : 'next', () => toggle(row), 'rb-peek'),
        { 'aria-expanded': open, tabindex: item.tabIndex }
      );
      body.append(peek, more);
      item.append(body);
      if (open) {
        const contents = el('div', 'rb-details'),
          inside = el('div', 'rb-inline', contents, actionsFor(row, pinned));
        item.append(inside);
        fill(contents, row);
      }
      item.addEventListener('click', (e) => {
        if (
          e.button !== 0 ||
          e.defaultPrevented ||
          e.detail > 1 ||
          e.target.closest('button,.rb-inline') ||
          e.ctrlKey ||
          e.metaKey ||
          e.shiftKey ||
          e.altKey ||
          getSelection()?.toString()
        )
          return;
        if (mini) toggle(row);
        else choose(row.id, true, true);
      });
      if (!mini)
        item.addEventListener('dblclick', (e) => {
          if (!e.target.closest('button,.rb-inline') && !getSelection()?.toString())
            action('visit', row).catch((e) => notify(e.message));
        });
      item.addEventListener('contextmenu', (e) => {
        if (e.target.closest('.rb-inline') || getSelection()?.toString()) return;
        e.preventDefault();
        options(more, e);
      });
      item.addEventListener('keydown', (e) => {
        if (e.isComposing || e.keyCode === 229 || e.target.closest('.rb-inline')) return;
        const items = [...rows.querySelectorAll('.rb-row')],
          index = items.indexOf(item);
        const i = {
          ArrowDown: Math.min(items.length - 1, index + 1),
          ArrowUp: index - 1,
          Home: 0,
          End: items.length - 1
        }[e.key];
        if (i != null) {
          e.preventDefault();
          if (i < 0 && !filters.pinnedOnly) input.focus();
          else choose(items[Math.max(0, i)].dataset.id, false, true);
        } else if (e.key === 'F10' && e.shiftKey) {
          e.preventDefault();
          options(more);
        } else if (item === e.target && !e.ctrlKey && !e.metaKey && !e.altKey && ['Enter', ' '].includes(e.key)) {
          e.preventDefault();
          if (e.repeat) return;
          if (e.key === ' ') toggle(row);
          else action('visit', row).catch((e) => notify(e.message));
        }
      });
      return item;
    }
    function renderRows(keep = false) {
      const y = keep ? rows.scrollTop : 0,
        z = keep ? right.querySelector('.rb-body')?.scrollTop || 0 : 0;
      const only = mini && filters.pinnedOnly,
        pins = data.pinned || [],
        showPins = mini && (only || data.presentation.showEmptyPins || pins.length);
      const visible = [...(showPins && filters.pinsExpanded !== false ? pins : []), ...(only ? [] : data.rows)];
      if (!visible.some((r) => r.id === selected)) selected = visible[0]?.id || '';
      if (!visible.some((r) => r.id === expanded)) expanded = '';
      const heading = only ? '釘選紀錄' : data.tables.find((t) => t.id === data.sheetId)?.name || '紀錄';
      const labelCount = (n) => (data.presentation.showCount ? el('b', '', n + ' 筆') : null);
      summary.replaceChildren(el('strong', '', heading, ' ', labelCount(only ? pins.length : data.total)));
      if (!only && data.last) {
        const page = (n) => {
          filters.page = n;
          expanded = '';
          return load(false, true);
        };
        const prev = icon('上一頁', 'prev', () => page(data.page - 1)),
          next = icon('下一頁', 'next', () => page(data.page + 1));
        prev.disabled = data.page === 0;
        next.disabled = data.page === data.last;
        summary.append(prev, el('span', '', data.page + 1 + ' / ' + (data.last + 1)), next);
      }
      summary.append(grow());
      if (expanded)
        summary.append(
          button(
            '收合詳情',
            'up',
            () => {
              expanded = '';
              renderRows(true);
            },
            'flat rb-fold'
          )
        );
      const density = label(
        button(
          densities[view.density],
          'density',
          (b) =>
            popup(
              b,
              Object.entries(densities).map(([k, t]) => [
                t,
                view.density === k ? 'check' : 'density',
                () => {
                  view.density = k;
                  persist();
                  renderRows(true);
                }
              ])
            ),
          'flat rb-density'
        ),
        '顯示密度'
      );
      density.append(ic('down', 13));
      summary.append(density);
      rows.replaceChildren();
      const group = (values, pinned) =>
        el(
          'div',
          'rb-items ' + (data.layout === 'cards' ? 'rb-cards' : ''),
          values.map((r) => rowView(r, pinned))
        );
      if (showPins) {
        const isOpen = filters.pinsExpanded !== false;
        rows.append(
          attr(
            button(
              '釘選紀錄' + (data.presentation.showCount ? ' · ' + pins.length + ' 筆' : ''),
              isOpen ? 'down' : 'next',
              () => {
                filters.pinsExpanded = !isOpen;
                memory();
                renderRows(true);
              },
              'flat rb-section'
            ),
            { 'aria-expanded': isOpen }
          )
        );
        if (isOpen)
          rows.append(pins.length ? group(pins, true) : hint('按紀錄旁的釘選按鈕，加入要跟進的項目。', 'pin'));
        if (!only && data.rows.length) rows.append(el('strong', 'rb-section', '其他紀錄'));
      }
      if (!only) {
        rows.append(group(data.rows, false));
        if (!data.rows.length) {
          const missing = data.restricted && !data.tables.length;
          rows.append(
            el(
              'div',
              'rb-empty',
              ic('sheet', 28),
              el(
                'h3',
                '',
                data.filterError ||
                  (missing
                    ? '沒有可用的指定表格'
                    : data.masterRequired && !filters.masterId
                      ? '請先選擇主紀錄'
                      : '沒有符合條件的紀錄')
              ),
              missing
                ? button('紀錄瀏覽設定', 'settings', settings)
                : filters.query || Object.keys(cleared()).some((k) => filters[k])
                  ? button('清除篩選', 'refresh', () => {
                      input.value = '';
                      Object.assign(filters, cleared(), { query: '' });
                      commit();
                    })
                  : el('span', '', '請選擇其他表格或篩選條件。')
            )
          );
        }
      }
      rows.scrollTop = y;
      overview(z);
      layout();
      live.textContent = heading + (data.presentation.showCount ? ' ' + (only ? pins.length : data.total) + ' 筆' : '');
    }

    async function load(keep = false, focus = false) {
      if (disposed) return;
      const ticket = ++version;
      foldMenu();
      clearTimeout(timer);
      rows.setAttribute('aria-busy', 'true');
      try {
        const info = await api.data({ ...filters });
        if (disposed || ticket !== version) return;
        data = info;
        Object.assign(filters, { page: info.page, layout: info.layout, sort: info.sort, sheetId: info.sheetId || '' });
        for (const [k, available] of [
          ['masterId', info.masters],
          ['stateField', info.stateFields],
          ['dateField', info.dateFields]
        ])
          if (!available.some((v) => v.id === filters[k])) filters[k] = '';
        if (!info.states.includes(filters.value)) filters.value = '';
        if (!mini) sidebar(data);
        drawTools(data);
        renderRows(keep);
        if (focus) activeRow()?.focus({ preventScroll: true });
        if (mini && filters.advanced && !advancedShown && !filters.pinnedOnly) {
          advancedShown = true;
          moreFilters();
        }
      } catch (e) {
        if (ticket !== version || disposed) return;
        data = null;
        expanded = selected = '';
        drawer = '';
        summary.replaceChildren(el('strong', '', '無法讀取紀錄'));
        right.replaceChildren();
        const retry = button('重試', 'refresh', () => load(true));
        rows.replaceChildren(
          el(
            'div',
            'rb-empty',
            el('p', '', e.message),
            retry,
            api.clearScope
              ? button('返回預設表格', 'back', api.clearScope)
              : button('紀錄瀏覽設定', 'settings', settings)
          )
        );
        layout();
      } finally {
        if (ticket === version) rows.setAttribute('aria-busy', 'false');
      }
    }
    let advancedShown = false;
    function preferencesChanged(prefs) {
      const serial = JSON.stringify(prefs);
      if (prefSerial === serial || disposed) return;
      prefSerial = serial;
      if (dialog?.d.classList.contains('rb-wide')) dialog.d.close();
      filters.layout = prefs?.layout;
      filters.sort = prefs?.sort;
      filters.page = 0;
      return load(true);
    }
    function typing() {
      if (composing) return;
      ++version;
      clearTimeout(timer);
      filters.query = input.value;
      filters.page = 0;
      clear.hidden = !input.value;
      timer = setTimeout(commit, 140);
    }
    input.addEventListener('input', (e) => {
      if (!e.isComposing) typing();
    });
    input.addEventListener('compositionstart', () => {
      composing = true;
      clearTimeout(timer);
    });
    input.addEventListener('compositionend', () => {
      composing = false;
      typing();
    });
    input.addEventListener('keydown', (e) => {
      if (e.isComposing || composing || e.keyCode === 229) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        run.click();
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        choose(rows.querySelector('.rb-row')?.dataset.id, false, true);
      }
    });
    document.addEventListener(
      'keydown',
      (e) => {
        if (!visible() || e.isComposing || e.keyCode === 229 || composing || document.querySelector('dialog[open]'))
          return;
        if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'f' && !filters.pinnedOnly) {
          e.preventDefault();
          drawer = '';
          layout();
          input.select();
        }
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          if (menu) foldMenu(true);
          else if (drawer) closeDrawer();
          else if (expanded) {
            expanded = '';
            renderRows(true);
            activeRow()?.focus({ preventScroll: true });
          } else if (mini) api.close();
          else if (!right.hidden && !view.pin) closeDetail();
          else input.blur();
        }
        if (e.key === 'Tab' && drawer) {
          const tray = drawer === 'left' ? left : right;
          const items = [...tray.querySelectorAll('button:not(:disabled),select')].filter((b) => b.offsetHeight);
          if (items.length && (!tray.contains(e.target) || e.target === items[e.shiftKey ? 0 : items.length - 1])) {
            e.preventDefault();
            items[e.shiftKey ? items.length - 1 : 0].focus();
          }
        }
      },
      { capture: true, signal }
    );
    window.addEventListener(
      'resize',
      () => {
        if (visible()) {
          foldMenu();
          layout();
          if (!right.hidden && !right.children.length) overview();
        }
      },
      { signal }
    );
    function activate() {
      if (nav) slot.append(nav);
      drawer = '';
      layout();
      return load(true);
    }
    function dispose() {
      disposed = true;
      version++;
      clearTimeout(timer);
      clearTimeout(noticeTimer);
      lifecycle.abort();
      foldMenu();
      dialog?.d.close();
      if (nav && slot.contains(nav)) document.getElementById('search-page').prepend(nav);
      root.classList.remove('record-studio');
    }
    activate();
    return { refresh: () => load(true), dispose, activate, settings, preferencesChanged };
  }
  window.searchRecords = Object.freeze({ mount });
})();
