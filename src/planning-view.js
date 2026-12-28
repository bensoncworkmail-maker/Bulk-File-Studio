'use strict';
(() => {
  const $ = (id) => document.getElementById(id),
    model = window.studioProductivity,
    weekdays = Array.from('日一二三四五六');
  const kinds = { date: '日期欄位', timeline: '時間軸', reminder: '提醒' },
    symbols = { date: 'calendar', timeline: 'branch', reminder: 'bell' };
  const notSet = '未設定',
    key = 'bfs-planning-layout-v1',
    pad = (v) => String(v).padStart(2, '0');
  const dateKey = (d) =>
    String(d.getFullYear()).padStart(4, '0') + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const today = () => dateKey(new Date()),
    monthOf = (d) => d.slice(0, 7);
  const asDay = (d) => new Date(d + 'T12:00:00');
  function step(d, n) {
    const day = asDay(d);
    day.setDate(day.getDate() + n);
    return day.getFullYear() >= 1 && day.getFullYear() <= 9999 ? dateKey(day) : d;
  }
  const label = (d) => Number(d.slice(5, 7)) + ' 月 ' + Number(d.slice(8)) + ' 日';
  const title = (e) => e.itemLabel || e.title;
  const clock = (e) =>
    e.at ? new Date(e.at).toLocaleTimeString('zh-Hant', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }) : '';
  const source = (e) => [...new Set([e.sheet, e.master, e.itemLabel && e.title].filter(Boolean))].join(' · ');
  const context = (e) => [source(e), e.label].filter(Boolean).join(' · ');
  const colors = ['kind', 'sheet', 'master'];
  // Stable, theme-aware accents. The label and icon continue to identify the type.
  function groupTone(key) {
    let hash = 0;
    for (const char of key) hash = (Math.imul(31, hash) + char.codePointAt(0)) >>> 0;
    return ['var(--cp-blue)', 'var(--cp-teal)', 'var(--accent)', 'var(--cp-orange)'][hash % 4];
  }
  const uid = (e) => JSON.stringify([e.date, e.reminderId, e.recordId, e.label, e.itemLabel, e.occurrence]);
  function layout() {
    let data;
    try {
      data = JSON.parse(localStorage.getItem(key));
    } catch {}
    return {
      side: data?.side !== false,
      colors: colors.includes(data?.colors) ? data.colors : colors[0],
      density: ['compact', 'normal', 'roomy'].includes(data?.density) ? data.density : 'normal',
      width: Number.isInteger(data?.width) && data.width >= 280 && data.width <= 2600 ? data.width : 0
    };
  }
  function node(tag, t, cls) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (t != null) el.textContent = t;
    return el;
  }
  function addIcon(el, name, size = 17) {
    if (name && window.searchStudio) el.prepend(window.searchStudio.ic(name, size));
    return el;
  }
  function button(text, fn, cls = '', icon = '') {
    const el = node('button', undefined, cls);
    el.type = 'button';
    el.addEventListener('click', fn);
    el.title = text;
    el.setAttribute('aria-label', text);
    if (!cls.includes('cp-icon') || !window.searchStudio) el.append(node('span', text));
    return addIcon(el, icon);
  }
  const icon = (name, text, fn) => button(text, fn, 'cp-icon', name);
  function opts(input, items, v) {
    input.replaceChildren();
    for (const [id, text] of items) {
      const o = node('option', text);
      o.value = id;
      input.append(o);
    }
    input.value = items.some((it) => it[0] === v) ? v : items[0]?.[0] || '';
  }
  const pill = (text, kind = '') => node('span', text, 'cp-pill ' + kind);
  const group = (cls = 'cp-line') => node('div', null, cls);
  function statusClass(el, e) {
    if (e.tone && e.status !== 'fired') el.style.setProperty('--cp-tone', e.tone);
    el.dataset.eventKind = e.kind;
    el.dataset.due = String(e.status === 'fired');
    return el;
  }
  function init({ openRecord, moveCard, isBusy, refresh }) {
    const page = $('planning-page'),
      root = $('planning-content'),
      sheet = $('planning-sheet'),
      field = $('planning-field'),
      month = $('planning-month'),
      q = $('planning-query'),
      side = $('cp-nav'),
      dialog = $('planning-day-dialog'),
      options = $('planning-options-dialog');
    const config = layout(),
      filters = { t: '', kinds: new Set(Object.keys(kinds)), query: '', sort: 'time' },
      board = { t: '', key: '', value: null, query: '', selected: '' };
    let state,
      mode = 'calendar',
      current = today(),
      expanded = '',
      collapsed = false,
      drag = null,
      lastMove = null,
      activeDay,
      split,
      grouped = new Map(),
      records = new Map(),
      reminders = new Map(),
      pending;
    let oldWidth = 0;
    const doc = () => state.workspace.document,
      prefs = () => state.preferences || {},
      isBoard = () => mode === 'board',
      single = () => root.clientWidth > 0 && root.clientWidth < 840;
    const due = () => state.reminders.items.filter((a) => a.status === 'fired' && a.available !== false);
    const sheets = () =>
      doc().sheets.filter(
        (t) =>
          !t.deletedAt &&
          (isBoard()
            ? t.fields.some((f) => f.type === 'select')
            : window.calendarScope.allows(prefs().calendarScope, t.id))
      );
    const table = () => doc().sheets.find((t) => t.id === board.t && !t.deletedAt);
    const fields = () => table()?.fields.filter((f) => f.type === 'select') || [];
    const status = () => fields().find((f) => f.id === board.key);
    const report = (msg) => ($('planning-status').textContent = msg);
    function remember() {
      try {
        localStorage.setItem(key, JSON.stringify(config));
      } catch {
        report('版面只在本次開啟期間有效');
      }
    }
    function updateSelection() {
      const tables = sheets(),
        b = isBoard(),
        pick = b ? board : filters;
      if (
        !tables.some((t) => t.id === pick.t) &&
        !(pick.t === 'draft' && !b && prefs().calendarScope?.includeStandalone !== false)
      ) {
        pick.t = b ? tables[0]?.id || '' : '';
        if (b) board.value = null;
      }
      const choices = tables.map((t) => [t.id, t.name]);
      if (!b) {
        choices.unshift(['', prefs().calendarScope?.scope === 'selected' ? '指定範圍內的表格' : '全部表格']);
        if (prefs().calendarScope?.includeStandalone !== false) choices.push(['draft', '草稿提醒']);
      }
      opts(sheet, choices, pick.t);
      sheet.hidden = !b;
      if (b) {
        opts(
          field,
          fields().map((c) => [c.id, '依' + c.label + '分欄']),
          board.key
        );
        board.key = field.value;
        if (board.value !== null && board.value !== '' && !status()?.options.includes(board.value)) board.value = null;
      }
    }
    function changeSheet(t) {
      if (isBoard()) {
        Object.assign(board, { t, key: '', value: null, selected: '' });
      } else filters.t = t;
      updateSelection();
      render();
    }
    function changeField(key) {
      board.key = key;
      field.value = key;
      board.value = null;
      render();
    }
    function hideDrawer() {
      page.classList.remove('cp-drawer');
      $('cp-curtain').hidden = true;
    }
    function collapseSide(show) {
      if (page.clientWidth > 0 && page.clientWidth <= 960) {
        page.classList.toggle('cp-drawer', show);
        $('cp-curtain').hidden = !show;
      } else {
        config.side = show;
        remember();
        page.classList.toggle('cp-no-side', !show);
      }
      if (page.clientWidth) (show ? $('cp-hide') : $('cp-show')).focus();
    }
    function sideLink(text, fn, ico, selected, count, tone = '') {
      const b = button(
        text,
        () => {
          hideDrawer();
          fn();
        },
        'cp-side-link ' + tone,
        ico
      );
      b.setAttribute('aria-pressed', String(selected));
      if (count !== undefined) b.append(pill(count));
      side.append(b);
      return b;
    }
    function sideSection(t, btn) {
      const el = node('h3', t);
      if (btn) el.append(btn);
      side.append(el);
    }
    function counts(list, fn) {
      const map = new Map();
      for (const r of list) {
        const k = fn(r);
        map.set(k, (map.get(k) || 0) + 1);
      }
      return map;
    }
    function calendarSide(events) {
      const allowed = events.filter((e) => filters.kinds.has(e.kind)),
        byTable = counts(allowed, (e) => e.sheetId),
        byType = counts(events.filter(matchesTable), (e) => e.kind);
      sideLink('全部行程', () => changeSheet(''), 'calendar', !filters.t, allowed.length);
      sideLink(
        '今天',
        () => {
          filters.t = '';
          sheet.value = '';
          goToday();
        },
        'clock',
        false,
        month.value === monthOf(today()) ? allowed.filter((e) => e.date === today()).length : undefined
      );
      sideLink(
        '待處理提醒',
        () => openRem({ filter: 'fired' }),
        'bell',
        false,
        due().length,
        due().length ? 'cp-due' : ''
      );
      sideSection(
        prefs().calendarScope?.scope === 'selected' ? '指定表格' : '來源表格',
        icon('sliders', '日曆範圍設定', () => settings('planning'))
      );
      for (const t of sheets())
        sideLink(t.name, () => changeSheet(t.id), 'sheet', filters.t === t.id, byTable.get(t.id) || 0);
      if (!sheets().length) side.append(node('p', '尚未指定表格', 'cp-sub'));
      if (prefs().calendarScope?.includeStandalone !== false)
        sideLink('草稿提醒', () => changeSheet('draft'), 'draft', filters.t === 'draft', byTable.get('draft') || 0);
      sideSection(
        '行程類型',
        filters.kinds.size < 3
          ? button(
              '全選',
              () => {
                filters.kinds = new Set(Object.keys(kinds));
                render();
              },
              'cp-link'
            )
          : null
      );
      for (const [k, name] of Object.entries(kinds)) {
        const el = node('label', null, 'cp-side-link'),
          check = node('input');
        check.type = 'checkbox';
        check.checked = filters.kinds.has(k);
        check.addEventListener('change', () => {
          if (check.checked) filters.kinds.add(k);
          else filters.kinds.delete(k);
          render();
          side.querySelector('[data-type="' + k + '"]')?.focus();
        });
        check.dataset.type = k;
        el.dataset.eventKind = k;
        el.append(check, node('span', name), pill(byType.get(k) || 0));
        side.append(el);
      }
    }
    const matchesTable = (e) => !filters.t || e.sheetId === filters.t;
    function counter(control, value, cls = '') {
      let el = control.querySelector('.cp-pill');
      if (!el) {
        el = pill('', cls);
        control.append(el);
      }
      el.hidden = !value;
      el.textContent = String(value);
    }
    function hud(n) {
      const b = isBoard(),
        scope = prefs().calendarScope?.scope === 'selected' ? '指定表格範圍' : '所有表格',
        tally = n + (b ? ' 筆紀錄' : ' 項行程');
      const filtered = b ? board.query.trim() || board.value !== null : hasFilter();
      $('cp-tally').textContent = (filtered ? '符合 ' : b ? '' : '本月 ') + n + (b ? ' 筆' : ' 項');
      const filterCount = b
        ? Number(board.value !== null)
        : Number(!!filters.t) + Number(filters.kinds.size < 3) + Number(filters.sort !== 'time');
      const filter = $('cp-filter');
      filter.setAttribute('aria-pressed', String(filterCount > 0));
      counter(filter, filterCount);
      const cap = b
        ? [table()?.name, status()?.label]
        : [scope, filters.t ? sheet.options?.[sheet.selectedIndex]?.textContent : ''];
      const info = [...cap, tally].filter(Boolean).join(' · ');
      $('cp-scope').textContent = info;
      $('cp-scope').title = info;
      addIcon($('cp-scope'), 'shield', 15);
      $('cp-hints').textContent = b ? '拖曳或選單移動　Enter 開啟　Esc 取消' : '方向鍵選日期　Enter 詳情　T 今天';
    }
    function settings(key) {
      if (isBusy()) return;
      hideDrawer();
      if (options.open) options.close();
      window.settingsUI.openCategory(key);
    }
    function openRem(params = {}) {
      if (isBusy()) return;
      if (dialog.open) dialog.close();
      hideDrawer();
      return window.recordRemindersUI?.open(params.recordId, false, params);
    }
    function visit(e) {
      if (isBusy()) return;
      if (e.standalone) return openRem({ id: e.reminderId });
      if (dialog.open) dialog.close();
      openRecord(e.recordId);
    }
    const add = (id, date = current) => openRem({ recordId: id, newItem: true, date: isBoard() ? today() : date });
    const hasFilter = () => !!(filters.query.trim() || filters.t || filters.kinds.size !== 3);
    const message = (e) => reminders.get(e.reminderId)?.messageContent || records.get(e.recordId)?.notes || '';
    const eventHint = (e) =>
      [
        title(e),
        [e.date, clock(e), e.status === 'fired' && '待處理'].filter(Boolean).join(' · '),
        context(e),
        message(e).trim().slice(0, 160)
      ]
        .filter(Boolean)
        .join('\n');
    const visibleEvents = new Map();
    function track(item, e) {
      const key = uid(e);
      visibleEvents.set(key, item);
      item.dataset.selected = String(key === expanded);
    }
    function highlight() {
      for (const [key, item] of visibleEvents) item.dataset.selected = String(key === expanded);
    }
    function expandDetails(e, box) {
      const r = records.get(e.recordId),
        x = reminders.get(e.reminderId);
      const detail = node('div', null, 'cp-detail');
      if (message(e)) detail.append(node('p', message(e).slice(0, 4000), 'cp-message'));
      if (x) {
        const actions = group('cp-line cp-actions'),
          mins = prefs().reminderSnoozeMinutes || 10;
        const perform = (kind, n) => window.recordRemindersUI?.perform(x, kind, n, report);
        actions.append(
          button('完成', () => perform('ack'), 'cp-soft', 'check'),
          button('延後 ' + mins + ' 分鐘', () => perform('snooze', mins), 'cp-button', 'clock')
        );
        const pick = node('select', null, 'cp-delay');
        pick.setAttribute('aria-label', '選擇其他延後時間');
        opts(pick, [['', '更多'], ...[5, 10, 15, 30, 60].map((v) => [String(v), '延後 ' + v + ' 分鐘'])], '');
        pick.addEventListener('change', () => {
          const n = Number(pick.value);
          pick.value = '';
          if (n) perform('snooze', n);
        });
        actions.append(pick);
        detail.append(actions);
      }
      const commands = group('cp-line cp-actions');
      if (r) commands.append(button('開啟紀錄', () => visit(e), 'cp-link cp-open-record', 'external'));
      if (x) commands.append(button('查看排程', () => openRem({ id: x.id }), 'cp-link', 'bell'));
      else if (r) commands.append(button('設定提醒', () => add(r.id, e.date), 'cp-link', 'bell'));
      detail.append(commands);
      box.append(detail);
    }
    function agenda(container, asDialog = false) {
      const events = grouped.get(current) || [],
        timed = events.filter((e) => e.at),
        all = events.filter((e) => !e.at);
      const grip = container.querySelector('.dialog-size-row');
      container.replaceChildren();
      const header = group('cp-line cp-panel-title');
      header.append(
        node('h2', '行程詳情'),
        icon('plus', '新增提醒', () => add())
      );
      if (!asDialog) header.append(icon('expand', '放大行程詳情', () => showDialog()));
      header.append(icon('x', '收合行程詳情', () => (asDialog ? dialog.close() : togglePanel())));
      const heading = group('cp-line cp-date-heading');
      heading.append(node('h2', label(current)), node('span', '週' + weekdays[asDay(current).getDay()]));
      if (current === today()) heading.append(pill('今天', 'cp-today'));
      heading.append(
        group('cp-grow'),
        icon('prev', '前一天', () => selectDay(step(current, -1))),
        icon('next', '後一天', () => selectDay(step(current, 1)))
      );
      const body = group('cp-agenda-body');
      container.append(
        header,
        heading,
        node(
          'p',
          all.length && timed.length
            ? events.length + ' 項行程'
            : all.length
              ? all.length + ' 項全天行程'
              : timed.length
                ? timed.length + ' 項提醒'
                : '',
          'cp-sub cp-date-summary'
        ),
        body
      );
      if (grip) container.append(grip);
      if (!events.length) {
        body.append(
          empty(
            hasFilter() ? '這一天沒有符合條件的行程' : '這一天沒有行程',
            hasFilter() ? '可調整搜尋或篩選條件。' : '',
            hasFilter()
              ? button('清除篩選', reset, 'cp-button', 'refresh')
              : button('新增提醒', () => add(), 'cp-button', 'plus')
          )
        );
        return;
      }
      // Keep the same button through expansion so the second click can open the source.
      const entries = [];
      const sync = () => {
        highlight();
        for (const entry of entries) entry();
      };
      for (const [caption, items] of [
        ['提醒', timed],
        ['全天', all]
      ]) {
        if (!items.length) continue;
        if (timed.length && all.length) body.append(node('h3', caption + '　' + items.length, 'cp-group-label'));
        for (const e of items) {
          const row = statusClass(node('article', null, 'cp-entry'), e);
          const key = uid(e),
            top = node('button', null, 'cp-line cp-entry-head productivity-event');
          top.type = 'button';
          top.title = e.standalone ? '按一下展開，按兩下查看排程' : '按一下展開，按兩下開啟紀錄';
          const mark = addIcon(node('span', null, 'cp-tile'), symbols[e.kind]);
          const content = node('span', null, 'cp-entry-text');
          content.append(node('strong', title(e)), node('small', source(e)));
          const meta = node(
            'span',
            e.at ? clock(e) + ' · 提醒' : e.kind === 'timeline' ? '時間軸 · ' + e.label : e.label,
            'cp-meta'
          );
          if (e.status === 'fired') meta.append(pill('待處理', 'cp-due'));
          content.append(meta);
          const note = node('span', message(e).trim().slice(0, 160), 'cp-excerpt');
          if (note.textContent) content.append(note);
          const arrow = addIcon(node('span', null, 'cp-chevron'), 'down', 15);
          top.append(mark, content, arrow);
          row.append(top);
          const refreshRow = () => {
            const show = expanded === key;
            if (row.dataset.open === String(show)) return;
            row.dataset.open = String(show);
            top.setAttribute('aria-expanded', String(show));
            note.hidden = show;
            if (show) expandDetails(e, row);
            else {
              const detail = row.querySelector('.cp-detail');
              if (detail) detail.remove();
            }
          };
          entries.push(refreshRow);
          refreshRow();
          top.addEventListener('click', (ev) => {
            if (ev.detail > 1) return;
            expanded = expanded === key ? '' : key;
            sync();
            top.scrollIntoView({ block: 'nearest' });
          });
          top.addEventListener('dblclick', () => visit(e));
          body.append(row);
        }
      }
    }
    function empty(t, sub, action) {
      const el = group('cp-empty');
      el.append(addIcon(node('span', null, 'cp-tile'), 'calendar', 23), node('strong', t), node('p', sub));
      if (action) el.append(action);
      return el;
    }
    dialog.addEventListener('close', () => {
      if (activeDay && !isBoard()) agenda(activeDay.panel);
    });
    function showDialog() {
      agenda(dialog, true);
      if (!dialog.open) dialog.showModal();
    }
    function togglePanel() {
      if (single() || prefs().calendarShowAgenda === false) {
        showDialog();
        return;
      }
      collapsed = !collapsed;
      activeDay?.update();
    }
    function selectDay(d, id = '', activate = true, focus = false) {
      const old = current;
      current = d;
      expanded = id;
      if (monthOf(current) !== month.value) {
        month.value = monthOf(current);
        render();
      }
      if (activate && prefs().calendarShowAgenda !== false) collapsed = false;
      activeDay?.select(old, focus);
      if (dialog.open || (activate && (single() || prefs().calendarShowAgenda === false))) showDialog();
      else if (expanded)
        activeDay?.panel.querySelector('.cp-entry[data-open="true"]')?.scrollIntoView({ block: 'nearest' });
    }

    function controls() {
      const p = prefs(),
        tableScope = p.calendarScope;
      records = new Map(
        doc()
          .records.filter((r) => !r.deletedAt)
          .map((r) => [r.id, r])
      );
      reminders = new Map(state.reminders.items.map((r) => [r.id, r]));
      const text = filters.query.trim().toLocaleLowerCase(),
        events = model.agenda(doc(), state.reminders.items, month.value).filter((e) => {
          const record = records.get(e.recordId);
          e.sheetId = e.standalone ? 'draft' : record?.sheetId;
          return (
            window.calendarScope.allows(tableScope, e.sheetId, e.standalone) &&
            (!text ||
              [e.title, e.sheet, e.label, e.master, e.itemLabel, record?.notes]
                .join(' ')
                .toLocaleLowerCase()
                .includes(text))
          );
        });
      calendarSide(events);
      const result = events.filter((e) => matchesTable(e) && filters.kinds.has(e.kind));
      result.sort(
        (a, b) =>
          a.date.localeCompare(b.date) ||
          (filters.sort === 'time' ? Number(!a.at) - Number(!b.at) || (a.at || '').localeCompare(b.at || '') : 0) ||
          title(a).localeCompare(title(b), 'zh-Hant')
      );
      grouped = new Map();
      const occurrences = new Map();
      for (const e of result) {
        const base = uid(e);
        e.occurrence = occurrences.get(base) || 0;
        occurrences.set(base, e.occurrence + 1);
        if (config.colors !== 'kind')
          e.tone = groupTone(config.colors === 'sheet' ? e.sheetId : e.master || e.title || 'draft');
        if (!grouped.has(e.date)) grouped.set(e.date, []);
        grouped.get(e.date).push(e);
      }
      hud(result.length);
      return result;
    }
    function listItem(e) {
      const b = button(title(e), () => selectDay(e.date, uid(e)), 'cp-list-item');
      track(b, e);
      b.title = eventHint(e);
      b.setAttribute('aria-label', [title(e), clock(e), context(e)].filter(Boolean).join(' · '));
      b.append(node('small', [clock(e), context(e)].filter(Boolean).join(' · ')));
      b.prepend(addIcon(node('span', null, 'cp-tile'), symbols[e.kind]));
      if (e.status === 'fired') b.append(pill('待處理', 'cp-due'));
      return statusClass(b, e);
    }
    function grid() {
      const p = prefs(),
        start = p.calendarWeekStart === 1 ? 1 : 0,
        limit = p.calendarEventLimit ?? 2;
      const calendar = group('cp-main-calendar'),
        week = group('cp-week');
      for (let i = 0; i < 7; i++) {
        const index = (i + start) % 7;
        week.append(node('strong', '週' + weekdays[index], !index || index === 6 ? 'cp-weekend' : ''));
      }
      const grid = group('productivity-month');
      grid.style.setProperty('--cp-height', (p.calendarDayHeight || 88) + 'px');
      grid.style.setProperty('--cp-size', (p.calendarFontSize || 13) + 'px');
      const first = month.value + '-01',
        offset = (asDay(first).getDay() - start + 7) % 7;
      const end = asDay(first);
      end.setMonth(end.getMonth() + 1, 0);
      const total = Math.ceil((end.getDate() + offset) / 7) * 7;
      const now = today();
      for (let i = 0; i < total; i++) {
        const date = step(first, i - offset),
          day = asDay(date),
          adjacent = monthOf(date) !== month.value,
          events = grouped.get(date) || [];
        if ((i < offset && date === first) || (i > offset && date === first)) {
          grid.append(node('span', null, 'cp-out'));
          continue;
        }
        const cell = node('button', null, adjacent ? 'cp-adjacent' : 'productivity-day');
        cell.type = 'button';
        cell.dataset.today = String(date === now);
        cell.dataset.date = date;
        cell.dataset.weekend = String([0, 6].includes(day.getDay()));
        cell.dataset.out = String(adjacent);
        cell.tabIndex = date === current ? 0 : -1;
        cell.setAttribute('aria-pressed', String(date === current));
        cell.setAttribute(
          'aria-label',
          label(date) + ' 週' + weekdays[day.getDay()] + '，' + (adjacent ? '前往相鄰月份' : events.length + ' 項行程')
        );
        if (date === now) cell.setAttribute('aria-current', 'date');
        const head = group('planning-day-heading');
        head.append(node('strong', String(day.getDate()), 'planning-day-number'));
        if (date === now) head.append(node('small', '今天', 'cp-today-label'));
        if (events.length && (p.calendarShowCount !== false || !limit))
          head.append(node('span', events.length, 'cp-num'));
        cell.append(head);
        for (const e of events.slice(0, limit)) {
          const item = statusClass(node('span', null, 'planning-day-preview'), e);
          track(item, e);
          item.title = eventHint(e);
          const name = node('span', title(e), 'planning-day-title');
          if (e.at) addIcon(name, e.status === 'fired' ? 'warn' : 'bell', 12);
          name.title = e.itemLabel ? e.itemLabel + ' · ' + e.title : e.title;
          item.append(name);
          if (e.master) {
            const master = node('span', e.master, 'planning-day-master');
            master.title = e.master;
            item.append(master);
          }
          item.addEventListener('click', (event) => {
            event.stopPropagation();
            selectDay(date, uid(e));
          });
          cell.append(item);
        }
        if (limit > 0 && events.length > limit)
          cell.append(node('span', '＋' + (events.length - limit) + ' 項', 'planning-day-more'));
        cell.addEventListener('click', () => selectDay(date));
        cell.addEventListener('keydown', (ev) => {
          if (ev.isComposing || ev.ctrlKey || ev.metaKey || ev.altKey) return;
          const shift = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[ev.key];
          if (shift) {
            ev.preventDefault();
            selectDay(step(date, shift), '', false, true);
          }
        });
        calendarCells.set(date, cell);
        grid.append(cell);
      }
      calendar.append(week, grid);
      return calendar;
    }
    let calendarCells = new Map();
    function list() {
      const root = group('cp-list');
      for (const [date, items] of grouped) {
        const heading = node('h3', label(date) + '　週' + weekdays[asDay(date).getDay()]);
        heading.append(pill(items.length));
        root.append(heading);
        for (const e of items) root.append(listItem(e));
      }
      return root;
    }
    function renderCalendar() {
      const y = root.querySelector('.productivity-month')?.scrollTop || root.querySelector('.cp-list')?.scrollTop || 0;
      root.replaceChildren();
      visibleEvents.clear();
      calendarCells = new Map();
      activeDay = null;
      if (!/^[0-9]{4}-(0[1-9]|1[0-2])$/.test(month.value)) {
        root.append(node('p', '請選擇月份。'));
        return;
      }
      const p = prefs();
      if (monthOf(current) !== month.value) current = monthOf(today()) === month.value ? today() : month.value + '-01';
      const heading = $('cp-month-label');
      heading.textContent = Number(month.value.slice(0, 4)) + ' 年 ' + Number(month.value.slice(5)) + ' 月';
      if (window.searchStudio) heading.append(window.searchStudio.ic('down', 15));
      const events = controls();
      if (!expanded && current === today())
        expanded = uidOrEmpty(grouped.get(current)?.find((e) => e.status === 'fired'));
      const region = group('planning-calendar-layout'),
        summary = group('planning-calendar-summary');
      const toggle = icon('right', '顯示行程詳情', togglePanel);
      toggle.classList.add('cp-button');
      summary.append(toggle);
      if (p.calendarScope?.scope === 'selected') summary.append(node('span', '指定表格範圍', 'sr-only'));
      const panel = node('section', null, 'planning-agenda');
      panel.setAttribute('aria-label', '所選日期的行程');
      const content = mode === 'calendar' ? grid() : list();
      if (!events.length) {
        const filtered = hasFilter();
        const action = filtered
          ? button('清除篩選', reset, 'cp-link')
          : button('日曆範圍設定', () => settings('planning'), 'cp-link');
        if (mode === 'list')
          content.append(
            empty(filtered ? '沒有符合條件的行程' : '本月沒有行程', '可切換月份，或調整篩選條件。', action)
          );
        else {
          const footer = node('div', filtered ? '本月沒有符合條件的行程' : '本月尚無行程', 'cp-empty-bar');
          footer.append(action);
          content.append(footer);
        }
      }
      region.append(content, panel);
      root.append(summary, region);
      function update() {
        const hide = collapsed || single() || p.calendarShowAgenda === false;
        panel.hidden = hide;
        region.classList.toggle('planning-agenda-hidden', hide);
        toggle.setAttribute('aria-expanded', String(!hide));
        toggle.title = hide ? '顯示行程詳情' : '收合行程詳情';
        toggle.setAttribute('aria-label', toggle.title);
      }
      function select(old, focus) {
        for (const date of [old, current]) {
          const cell = calendarCells.get(date);
          if (!cell) continue;
          cell.setAttribute('aria-pressed', String(date === current));
          cell.tabIndex = date === current ? 0 : -1;
          if (focus && date === current) {
            cell.focus();
            cell.scrollIntoView({ block: 'nearest' });
          }
        }
        highlight();
        agenda(panel);
        update();
      }
      activeDay = { panel, select, update };
      select(current);
      const handle = node('div', null, 'cp-grip');
      handle.tabIndex = 0;
      handle.title = '拖曳或按左右鍵調整行程詳情寬度，雙擊還原';
      handle.setAttribute('role', 'separator');
      handle.setAttribute('aria-label', '行程詳情寬度');
      handle.setAttribute('aria-orientation', 'vertical');
      region.insertBefore(handle, panel);
      let dragWidth = null;
      function fit(width = config.width, save = false) {
        const max = Math.max(280, root.clientWidth - 554),
          defaultWidth = Math.min(406, Math.max(306, root.clientWidth * 0.28));
        const actual = Math.round(Math.max(280, Math.min(max, width || defaultWidth)));
        region.style.setProperty('--cp-width', actual + 'px');
        handle.setAttribute('aria-valuemin', '280');
        handle.setAttribute('aria-valuemax', String(max));
        handle.setAttribute('aria-valuenow', String(actual));
        if (save) {
          config.width = width ? actual : 0;
          remember();
        }
      }
      handle.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        dragWidth = { x: e.clientX, w: panel.offsetWidth };
        handle.setPointerCapture(e.pointerId);
        e.preventDefault();
      });
      handle.addEventListener('pointermove', (e) => {
        if (dragWidth) fit(dragWidth.w + dragWidth.x - e.clientX);
      });
      handle.addEventListener('pointerup', () => {
        if (dragWidth) fit(Number(handle.getAttribute('aria-valuenow')), true);
        dragWidth = null;
      });
      handle.addEventListener('lostpointercapture', () => {
        dragWidth = null;
        fit();
      });
      handle.addEventListener('dblclick', () => fit(0, true));
      handle.addEventListener('keydown', (e) => {
        const shift = { ArrowRight: -16, ArrowLeft: 16, Home: 0 }[e.key];
        if (shift === undefined) return;
        e.preventDefault();
        fit(shift ? panel.offsetWidth + shift : 0, true);
      });
      split = () => {
        fit();
        update();
      };
      split();
      if (y) (content.querySelector('.productivity-month') || content).scrollTop = y;
      else if (mode === 'calendar' && root.clientWidth > 0 && page.clientWidth > 0)
        calendarCells.get(current)?.scrollIntoView?.({ block: 'nearest' });
      if (dialog.open) agenda(dialog, true);
    }
    const uidOrEmpty = (e) => (e ? uid(e) : '');

    function clearDrag() {
      drag = null;
      for (const el of root.querySelectorAll('.cp-over')) el.classList.remove('cp-over');
    }
    async function changeStatus({ id, fieldId, revision, from }, value, isUndo = false) {
      if (isBusy() || from === value) return;
      if (
        revision !== state.workspace.revision ||
        fieldId !== board.key ||
        !status() ||
        (value !== '' && !status().options.includes(value))
      ) {
        report('看板資料已變更，請重新整理。');
        return;
      }
      const record = doc().records.find((r) => r.id === id && !r.deletedAt && r.sheetId === board.t);
      if (!record || (record.values[fieldId] || '') !== from) {
        report('此卡片已變更，請重新整理。');
        return;
      }
      const updated = await moveCard(id, fieldId, value, revision);
      if (!updated) return;
      board.selected = id;
      if (board.value !== null) board.value = value;
      lastMove = isUndo ? null : { id, fieldId, from: value, revision: state.workspace.revision, restore: from };
      render();
      report(isUndo ? '已還原狀態' : '已移至「' + (value || notSet) + '」');
      const item = [...root.querySelectorAll('.productivity-board-card')].find((el) => el.dataset.record === id);
      item?.focus();
      item?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    function boardCard(record, columns, master, from) {
      const card = node('article', null, 'productivity-card productivity-board-card');
      const fieldId = board.key,
        move = { id: record.id, fieldId, from, revision: state.workspace.revision };
      card.tabIndex = 0;
      card.dataset.record = record.id;
      card.dataset.selected = String(record.id === board.selected);
      card.draggable = true;
      card.setAttribute('aria-label', record.title + ' · ' + (from || notSet));
      const select = node('select');
      select.setAttribute('aria-label', record.title + ' 的' + status().label);
      opts(
        select,
        columns.map((c) => [c.value, c.label]),
        from
      );
      select.addEventListener('change', () => {
        const value = select.value;
        select.value = from;
        return changeStatus(move, value);
      });
      card.addEventListener('dragstart', (e) => {
        if (isBusy() || e.target.tagName === 'SELECT') {
          e.preventDefault();
          return;
        }
        drag = move;
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('application/x-bfs-board', record.id);
      });
      card.addEventListener('dragend', clearDrag);
      const mark = () => {
        board.selected = record.id;
        for (const el of root.querySelectorAll('.productivity-board-card')) el.dataset.selected = String(el === card);
      };
      card.addEventListener('click', mark);
      card.addEventListener('keydown', (e) => {
        if (e.target !== card || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.key === 'Enter') {
          e.preventDefault();
          openRecord(record.id);
        }
        if (e.key === ' ') {
          e.preventDefault();
          mark();
        }
        if (e.key.toLowerCase() === 'm') {
          e.preventDefault();
          select.focus();
        }
      });
      const heading = group('cp-line'),
        f = table().fields.find((f) => f.type === 'select' && f.id !== fieldId && /優先/.test(f.label)),
        v = record.values[f?.id];
      heading.append(
        pill(v ? f.label + ' · ' + v : table().name),
        group('cp-grow'),
        icon('bell', '新增提醒', () => add(record.id)),
        icon('external', '開啟紀錄', () => openRecord(record.id))
      );
      card.append(
        heading,
        button(record.title, () => openRecord(record.id), 'planning-card-title')
      );
      if (master) card.append(addIcon(node('small', master, 'cp-card-master'), 'building', 14));
      if (record.notes) {
        const notes = node('p', record.notes.slice(0, 200));
        notes.title = notes.textContent;
        card.append(notes);
      }
      const dates = table()
        .fields.filter((f) => f.type === 'date' && record.values[f.id])
        .map((f) => [f.label, record.values[f.id]]);
      if (dates.length) {
        const date = addIcon(
          node('small', dates[0][0] + '　' + (dates[0][1] === today() ? '今天' : dates[0][1])),
          'calendar',
          14
        );
        date.title = dates.map((x) => x.join(' ')).join(' · ');
        card.append(date);
      }
      card.append(select);
      return card;
    }
    function renderBoard() {
      const old = root.querySelector('.productivity-board'),
        left = old?.scrollLeft || 0,
        scrolls = new Map();
      for (const lane of root.querySelectorAll('.cp-cards')) scrolls.set(lane.dataset.value, lane.scrollTop);
      root.replaceChildren();
      activeDay = null;
      split = null;
      clearDrag();
      const text = board.query.trim().toLocaleLowerCase(),
        master = model.masterLabels(doc()),
        bySheet = counts(
          doc().records.filter(
            (r) => !r.deletedAt && (!text || [r.title, r.notes, master(r)].join(' ').toLocaleLowerCase().includes(text))
          ),
          (r) => r.sheetId
        );
      for (const t of sheets())
        sideLink(t.name, () => changeSheet(t.id), 'sheet', board.t === t.id, bySheet.get(t.id) || 0);
      if (!status()) {
        hud(0);
        root.append(empty('沒有可用的單選欄位', '看板需要有單選狀態欄位的表格。'));
        return;
      }
      sideSection('分欄依據');
      for (const f of fields()) sideLink(f.label, () => changeField(f.id), 'layout', f.id === board.key);
      const columns = model.board(doc(), board.t, board.key);
      const canvas = group('productivity-board');
      canvas.tabIndex = 0;
      canvas.setAttribute('role', 'region');
      canvas.setAttribute('aria-label', '依' + status().label + '瀏覽紀錄');
      sideSection('顯示狀態');
      const filter = (value) => {
        board.value = value;
        render();
      };
      sideLink('全部狀態', () => filter(null), 'all', board.value === null, bySheet.get(board.t) || 0);
      let total = 0;
      for (const [idx, c] of columns.entries()) {
        const rows = c.records.filter(
          (r) => !text || [r.title, r.notes, master(r)].join(' ').toLocaleLowerCase().includes(text)
        );
        sideLink(c.label, () => filter(c.value), 'target', board.value === c.value, rows.length);
        if (board.value !== null && board.value !== c.value) continue;
        total += rows.length;
        const lane = node('section', null, 'productivity-column'),
          head = group('cp-line cp-column-head'),
          items = group('cp-cards');
        lane.dataset.tone = String(idx % 5);
        lane.setAttribute('aria-label', c.label);
        items.dataset.value = c.value;
        head.append(
          node('h3', c.label),
          pill(rows.length),
          group('cp-grow'),
          icon(board.value === null ? 'expand' : 'all', board.value === null ? '僅顯示此欄' : '全部狀態', () =>
            filter(board.value === null ? c.value : null)
          )
        );
        lane.append(head, items);
        lane.addEventListener('dragover', (e) => {
          if (drag && !isBusy()) {
            e.preventDefault();
            lane.classList.add('cp-over');
          }
        });
        lane.addEventListener('dragleave', (e) => {
          if (!lane.contains(e.relatedTarget)) lane.classList.remove('cp-over');
        });
        lane.addEventListener('drop', (e) => {
          if (!drag || isBusy()) return;
          e.preventDefault();
          const op = drag;
          clearDrag();
          return changeStatus(op, c.value);
        });
        for (const r of rows) items.append(boardCard(r, columns, master(r), c.value));
        if (!rows.length)
          items.append(node('p', text ? '沒有符合條件的紀錄' : '目前沒有紀錄，可將卡片拖到這裡', 'cp-drop'));
        canvas.append(lane);
      }
      root.append(canvas);
      canvas.scrollLeft = left;
      for (const el of root.querySelectorAll('.cp-cards')) el.scrollTop = scrolls.get(el.dataset.value) || 0;
      hud(total);
    }
    function render() {
      if (!state) return;
      const b = isBoard(),
        scroll = side.scrollTop;
      page.dataset.mode = mode;
      page.dataset.density = config.density;
      page.classList.toggle('cp-no-side', !config.side);
      for (const name of ['calendar', 'list', 'board'])
        $('planning-' + name + '-mode').setAttribute('aria-pressed', String(name === mode));
      $('planning-month-wrap').hidden = b;
      $('planning-field-wrap').hidden = !b;
      $('cp-side-title').textContent = b ? '看板表格' : '日曆與行程';
      q.placeholder = b ? '搜尋紀錄、主紀錄或筆記…' : '搜尋行程、表格或主紀錄…';
      const rem = $('cp-reminders');
      counter(rem, prefs().remindersEnabled === false ? '停用' : due().length, 'cp-due');
      $('cp-undo').hidden =
        !b || !lastMove || lastMove.revision !== state.workspace.revision || lastMove.fieldId !== board.key;
      side.replaceChildren();
      if (b) {
        activeDay = null;
        split = null;
        visibleEvents.clear();
        renderBoard();
      } else renderCalendar();
      side.scrollTop = scroll;
    }
    function reset() {
      if (isBoard()) {
        board.query = '';
        board.value = null;
      } else Object.assign(filters, { kinds: new Set(Object.keys(kinds)), t: '', query: '', sort: 'time' });
      q.value = '';
      updateSelection();
      render();
    }
    function pop(title, content, apply, more) {
      const head = group('cp-panel-title cp-line'),
        foot = group('cp-line cp-pop-foot');
      head.append(
        node('h2', title),
        icon('x', '關閉', () => options.close())
      );
      if (more) foot.append(more);
      foot.append(
        group('cp-grow'),
        button(apply ? '取消' : '關閉', () => options.close(), 'cp-button')
      );
      if (apply)
        foot.append(
          button(
            '套用',
            () => {
              options.close();
              apply();
            },
            'cp-primary',
            'check'
          )
        );
      const grip = options.querySelector('.dialog-size-row');
      options.replaceChildren(head, content, foot);
      if (grip) options.append(grip);
      options.setAttribute('aria-label', title);
      options.showModal();
    }
    function filtersDialog() {
      const body = group('cp-pop-body'),
        pick = node('select');
      const labeled = (name, el) => {
        const l = node('label', name);
        l.append(el);
        body.append(l);
      };
      if (isBoard()) {
        const columns = status() ? ['', ...status().options] : [];
        opts(
          pick,
          [['', '全部狀態'], ...columns.map((s, i) => [String(i), s || notSet])],
          board.value === null ? '' : String(columns.indexOf(board.value))
        );
        labeled('顯示狀態', pick);
        return pop(
          '篩選看板',
          body,
          () => {
            board.value = pick.value === '' ? null : columns[Number(pick.value)];
            render();
          },
          button(
            '清除篩選',
            () => {
              options.close();
              reset();
            },
            'cp-link'
          )
        );
      }
      opts(
        pick,
        [...sheet.children].map((o) => [o.value, o.textContent]),
        filters.t
      );
      labeled('來源表格', pick);
      const checks = [];
      for (const [k, text] of Object.entries(kinds)) {
        const row = node('label', null, 'cp-line'),
          check = node('input');
        check.type = 'checkbox';
        check.checked = filters.kinds.has(k);
        row.append(check, node('span', text));
        body.append(row);
        checks.push([k, check]);
      }
      const sort = node('select');
      opts(
        sort,
        [
          ['time', '提醒時間優先'],
          ['name', '行程名稱']
        ],
        filters.sort
      );
      labeled('排列順序', sort);
      pop(
        '篩選行程',
        body,
        () => {
          filters.t = pick.value;
          filters.kinds = new Set(checks.filter(([, c]) => c.checked).map(([k]) => k));
          filters.sort = sort.value;
          updateSelection();
          render();
        },
        button(
          '清除篩選',
          () => {
            options.close();
            reset();
          },
          'cp-link',
          'refresh'
        )
      );
    }
    const view = $('cp-view'),
      moreMenu = $('cp-more-menu');
    function syncDisplay() {
      $('cp-density').value = config.density;
      $('cp-colors').value = config.colors;
      $('cp-master').checked = window.settingsUI?.get?.().planningDayShowMaster === true;
      $('cp-count').checked = prefs().calendarShowCount !== false;
      $('cp-count').disabled = prefs().calendarEventLimit === 0;
      $('cp-count').title = $('cp-count').disabled ? '只顯示數量的模式會保留每日總數' : '';
      $('cp-agenda').checked = !collapsed && prefs().calendarShowAgenda !== false;
    }
    view.addEventListener('beforetoggle', (e) => {
      if (e.newState === 'open') syncDisplay();
    });
    for (const [id, key, values] of [
      ['cp-density', 'density', ['compact', 'normal', 'roomy']],
      ['cp-colors', 'colors', colors]
    ]) {
      $(id).addEventListener('change', () => {
        if (!values.includes($(id).value)) return;
        config[key] = $(id).value;
        remember();
        render();
      });
    }
    $('cp-master').addEventListener('change', () =>
      window.settingsUI.update({ planningDayShowMaster: $('cp-master').checked })
    );
    for (const [id, key] of [
      ['cp-count', 'calendarShowCount'],
      ['cp-agenda', 'calendarShowAgenda']
    ]) {
      const control = $(id);
      control.addEventListener('change', async () => {
        const value = control.checked;
        control.disabled = true;
        try {
          if (key === 'calendarShowAgenda' && value && prefs().calendarShowAgenda !== false) {
            collapsed = false;
            activeDay?.update();
            return;
          }
          const result = await window.desktopAPI.configure({ [key]: value });
          if (key === 'calendarShowAgenda' && value) collapsed = false;
          // Native settings changes are also broadcast to the settings page and floating tools.
          if (result?.settings) state.preferences = result.settings;
          render();
        } catch (error) {
          report(error.message || String(error));
        } finally {
          control.disabled = false;
          syncDisplay();
        }
      });
    }
    bind('cp-reset-width', 'refresh', () => {
      config.width = 0;
      remember();
      split?.();
      view.hidePopover();
    });
    bind('cp-advanced', 'settings', () => {
      view.hidePopover();
      settings('planning');
    });
    function keys() {
      const body = group('cp-pop-body');
      for (const [name, short] of [
        ['搜尋目前檢視', 'Ctrl + F'],
        ['今天', 'T'],
        ['選擇日期', '← ↑ ↓ →'],
        ['切換月份', 'Page Up / Down'],
        ['查看當天行程或開啟卡片', 'Enter'],
        ['聚焦卡片狀態欄位', 'M'],
        ['調整分隔線', '← →'],
        ['還原詳情寬度', 'Home'],
        ['關閉或取消', 'Esc']
      ]) {
        const row = node('div', name, 'cp-line');
        row.append(group('cp-grow'), node('kbd', short));
        body.append(row);
      }
      pop('鍵盤快捷鍵', body);
    }
    function goToday() {
      current = today();
      month.value = monthOf(current);
      expanded = '';
      render();
      selectDay(current, '', false, true);
    }
    function jump(n) {
      const first = asDay(month.value + '-01');
      first.setMonth(first.getMonth() + n);
      if (first.getFullYear() < 1 || first.getFullYear() > 9999) return;
      month.value = monthOf(dateKey(first));
      expanded = '';
      render();
    }
    function switchMode(next) {
      mode = next;
      q.value = isBoard() ? board.query : filters.query;
      updateSelection();
      render();
    }
    function bind(id, name, fn, hide = false) {
      const el = $(id),
        text = el.textContent;
      el.replaceChildren();
      if (!hide) el.append(node('span', text));
      addIcon(el, name);
      if (fn) el.addEventListener('click', fn);
    }
    for (const [key, ic] of [
      ['calendar', 'calendar'],
      ['list', 'list'],
      ['board', 'layout']
    ])
      bind('planning-' + key + '-mode', ic, () => {
        if (state && !isBusy()) switchMode(key);
      });
    bind('cp-show', 'left', () => collapseSide(true));
    bind('cp-hide', 'left', () => collapseSide(false));
    bind('cp-keys', 'key', keys);
    bind('planning-settings', 'settings', () => settings('planning'));
    bind('cp-more', 'more');
    bind('planning-overlay', 'float', () => moreMenu.hidePopover());
    bind('cp-reminders', 'bell', () => openRem());
    bind('cp-add', 'plus', () => add());
    bind('planning-month-prev', 'prev', () => jump(-1), true);
    bind('planning-month-next', 'next', () => jump(1), true);
    bind('cp-filter', 'filter', filtersDialog);
    bind('cp-display', 'sliders');
    bind('cp-refresh', 'refresh', refresh);
    $('cp-undo').addEventListener('click', () => {
      if (lastMove) return changeStatus(lastMove, lastMove.restore, true);
    });
    $('cp-curtain').addEventListener('click', hideDrawer);
    $('cp-month-label').addEventListener('click', () => {
      try {
        month.showPicker();
      } catch {
        month.focus();
        month.click();
      }
    });
    $('planning-month-today').addEventListener('click', goToday);
    month.value = monthOf(current);
    month.addEventListener('change', () => {
      if (!month.value) month.value = monthOf(current);
      expanded = '';
      render();
    });
    sheet.addEventListener('change', () => changeSheet(sheet.value));
    field.addEventListener('change', () => changeField(field.value));
    addIcon(q.parentElement, 'search');
    q.addEventListener('input', () => {
      (isBoard() ? board : filters).query = q.value;
      expanded = '';
      render();
    });
    document.addEventListener?.('keydown', (e) => {
      if (
        !state ||
        page.classList.contains('hidden') ||
        e.isComposing ||
        e.keyCode === 229 ||
        e.defaultPrevented ||
        document.querySelector('dialog[open]')
      )
        return;
      if (view.matches(':popover-open') || moreMenu.matches(':popover-open')) return;
      const k = e.key;
      if ((e.ctrlKey || e.metaKey) && k.toLowerCase() === 'f' && !e.altKey && !e.shiftKey) {
        e.preventDefault();
        q.focus();
        q.select?.();
        return;
      }
      if (
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) ||
        e.target.isContentEditable
      )
        return;
      if (k === 'Escape') {
        if (drag) clearDrag();
        else if (page.classList.contains('cp-drawer')) hideDrawer();
        else if (!isBoard() && !collapsed && !single() && prefs().calendarShowAgenda !== false) togglePanel();
        return;
      }
      if (isBoard()) return;
      if (k === 'PageUp' || k === 'PageDown') {
        e.preventDefault();
        jump(k === 'PageUp' ? -1 : 1);
      }
      if (k.toLowerCase() === 't') {
        e.preventDefault();
        goToday();
      }
    });
    if (window.ResizeObserver)
      new window.ResizeObserver(() => {
        if (root.clientWidth > 0 && root.clientWidth !== oldWidth) {
          oldWidth = root.clientWidth;
          if (page.clientWidth > 960) hideDrawer();
          split?.();
        }
      }).observe(root);
    function navigate(value) {
      if (!state) {
        pending = value;
        return;
      }
      if (value.mode === 'board') {
        Object.assign(board, {
          t: value.sheetId,
          key: value.stateField,
          value: value.stateValue ?? null,
          query: value.query
        });
      } else {
        current = value.day;
        month.value = monthOf(current);
        Object.assign(filters, { t: '', query: value.query, kinds: new Set(Object.keys(kinds)) });
        expanded = '';
      }
      switchMode(value.mode);
    }
    return {
      navigate,
      update(value) {
        state = value;
        if (pending) {
          const data = pending;
          pending = null;
          navigate(data);
          return;
        }
        updateSelection();
        render();
      }
    };
  }
  window.planningView = Object.freeze({ init });
})();
