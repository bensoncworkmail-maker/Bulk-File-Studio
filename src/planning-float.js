'use strict';
(() => {
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const ic = (name) => window.searchStudio.ic(name, 16);
  function button(text, fn, cls = '', icon = '') {
    const b = el('button', cls);
    b.type = 'button';
    b.title = text;
    b.setAttribute('aria-label', text);
    if (icon) b.append(ic(icon));
    if (!cls.includes('cp-icon')) b.append(el('span', '', text));
    b.addEventListener('click', fn);
    return b;
  }
  const icon = (n, t, f) => button(t, f, 'cp-icon', n);
  const dayKey = (d) => d.toLocaleDateString('sv-SE'),
    today = () => dayKey(new Date());
  const label = (key) =>
    Number(key.slice(5, 7)) +
    ' 月 ' +
    Number(key.slice(8)) +
    ' 日　週' +
    '日一二三四五六'[new Date(key + 'T12:00:00').getDay()];
  function mount(root, api, filters) {
    let generation = 0,
      timer,
      disposed = false,
      previous = '',
      expanded = '';
    filters.mode ||= 'calendar';
    filters.day ||= today();
    filters.month = filters.day.slice(0, 7);
    const modes = el('div', 'cf-modes'),
      tabs = el('div', 'cf-tabs'),
      find = el('div', 'cf-find'),
      search = el('input'),
      dateBar = el('div', 'cf-controls'),
      filterBar = el('div', 'cf-controls'),
      calendar = el('div', 'cf-grid'),
      notice = el('p', 'cf-notice'),
      body = el('div', 'cf-items'),
      foot = el('footer', 'cf-footer'),
      count = el('div', 'cf-title');
    root.classList.add('cf');
    root.replaceChildren(modes, find, dateBar, filterBar, calendar, count, body, notice, foot);
    notice.setAttribute('role', 'status');
    count.setAttribute('aria-live', 'polite');
    function fail(e) {
      notice.textContent = e.message || String(e);
    }
    async function act(key, value) {
      notice.textContent = '';
      try {
        await api.action(key, value);
      } catch (e) {
        fail(e);
      }
    }
    const full = () => act('main', { ...filters });
    for (const [id, name] of [
      ['calendar', '月曆'],
      ['list', '行程清單'],
      ['board', '看板']
    ]) {
      const b = button(name, () => {
        if (filters.mode !== id) {
          filters.mode = id;
          reload();
        }
      });
      b.dataset.mode = id;
      tabs.append(b);
    }
    modes.append(
      tabs,
      icon('settings', '浮動工具設定', () => act('settings')),
      icon('external', '在主視窗開啟', full)
    );
    search.type = 'search';
    search.maxLength = 256;
    search.placeholder = '搜尋行程、表格或筆記…';
    search.value = filters.query;
    search.setAttribute('aria-label', '搜尋行程或紀錄');
    find.append(ic('search'), search);
    search.addEventListener('input', () => {
      filters.query = search.value;
      reload(140);
    });
    function reload(wait = 0) {
      clearTimeout(timer);
      generation++;
      filters.page = 0;
      expanded = '';
      body.scrollTop = 0;
      if (wait) timer = setTimeout(refresh, wait);
      else void refresh();
    }
    function go(day, focus = false) {
      if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(day) || day.startsWith('0000')) return;
      filters.day = day;
      filters.month = day.slice(0, 7);
      reload();
      if (focus) calendar.querySelector('[aria-pressed="true"]')?.focus();
    }
    function move(n, byMonth = false, focus = false) {
      const d = new Date(filters.day + 'T12:00:00');
      if (byMonth) {
        d.setDate(1);
        d.setMonth(d.getMonth() + n);
      } else d.setDate(d.getDate() + n);
      if (d.getFullYear() > 0 && d.getFullYear() <= 9999) go(dayKey(d), focus);
    }
    const input = el('input', 'cf-month');
    input.type = 'month';
    input.min = '0001-01';
    input.max = '9999-12';
    input.tabIndex = -1;
    input.setAttribute('aria-label', '選擇月份');
    input.addEventListener('change', () => {
      if (input.value) go(input.value + '-01');
    });
    const month = button('選擇月份', () => input.showPicker(), 'cf-pick'),
      arrows = el('div', 'cp-steps');
    month.append(ic('down'));
    arrows.append(
      icon('prev', '上個月', () => move(-1, true)),
      icon('next', '下個月', () => move(1, true))
    );
    dateBar.append(
      month,
      input,
      el('div', 'cp-grow'),
      arrows,
      button('今天', () => go(today()), 'cp-button')
    );
    const reminders = button('提醒', () => act('reminders'), 'cp-link', 'bell'),
      badge = el('span', 'cp-pill cp-due');
    reminders.append(badge);
    foot.append(
      button('在主視窗開啟', full, 'cp-soft', 'external'),
      el('div', 'cp-grow'),
      reminders,
      icon('plus', '新增提醒', () => act('schedule', filters.mode === 'board' ? today() : filters.day)),
      icon('refresh', '重新整理', () => refresh())
    );
    function selector(title, rows, selected, onChange) {
      const pick = el('select');
      pick.setAttribute('aria-label', title);
      pick.title = title;
      for (const [id, name] of rows) {
        const o = el('option', '', name);
        o.value = id;
        pick.append(o);
      }
      pick.value = selected;
      pick.disabled = !rows.length;
      pick.addEventListener('change', () => {
        onChange(pick.value);
        reload();
      });
      filterBar.append(pick);
    }
    function board(data) {
      filterBar.replaceChildren();
      filters.sheetId = data.sheetId || '';
      filters.stateField = data.stateField || '';
      selector(
        '表格',
        data.tables.map((i) => [i.id, i.name]),
        filters.sheetId,
        (v) => Object.assign(filters, { sheetId: v, stateField: '', value: '', unsetOnly: false })
      );
      selector(
        '狀態欄位',
        data.stateFields.map((i) => [i.id, i.label]),
        filters.stateField,
        (v) => Object.assign(filters, { stateField: v, value: '', unsetOnly: false })
      );
      selector(
        '篩選狀態',
        [['', '全部狀態'], ['unset', '未設定'], ...data.states.map((v, i) => [String(i), v])],
        filters.unsetOnly ? 'unset' : filters.value ? String(data.states.indexOf(filters.value)) : '',
        (v) =>
          Object.assign(filters, { unsetOnly: v === 'unset', value: v && v !== 'unset' ? data.states[Number(v)] : '' })
      );
    }
    function grid(counts) {
      const first = new Date(filters.month + '-01T12:00:00'),
        d = new Date(first),
        last = new Date(first);
      last.setMonth(last.getMonth() + 1, 0);
      d.setDate(1 - d.getDay());
      const rows = Math.ceil((first.getDay() + last.getDate()) / 7),
        focused = calendar.contains(document.activeElement);
      calendar.replaceChildren();
      calendar.style.setProperty('--weeks', String(rows));
      for (const c of '日一二三四五六') calendar.append(el('span', '', c));
      const now = today();
      for (let i = 0; i < rows * 7; i++, d.setDate(d.getDate() + 1)) {
        const key = dayKey(d),
          n = counts[key] || 0,
          btn = button(String(d.getDate()), () => go(key, true));
        btn.title = key + (n ? ' · ' + n + ' 項行程' : '');
        btn.setAttribute('aria-label', btn.title);
        btn.setAttribute('aria-pressed', String(key === filters.day));
        btn.tabIndex = key === filters.day ? 0 : -1;
        if (key === now) btn.setAttribute('aria-current', 'date');
        if (!key.startsWith(filters.month)) btn.className = 'cf-out';
        if (n) btn.append(el('sup', '', n > 99 ? '99+' : String(n)));
        calendar.append(btn);
      }
      if (focused) calendar.querySelector('[aria-pressed=true]')?.focus();
    }
    function entry(row, index) {
      const key = [filters.page, index, row.id, row.reminderId, row.group].join('/'),
        open = expanded === key;
      const block = el('article', 'cf-row'),
        text = el('div', 'cf-text'),
        tile = el('span', 'cp-tile');
      block.dataset.kind = row.eventKind || 'record';
      block.dataset.fired = String(row.status === 'fired');
      tile.append(ic({ timeline: 'branch', reminder: 'bell', date: 'calendar' }[row.eventKind] || 'file'));
      const time = row.at
        ? new Date(row.at).toLocaleTimeString('zh-Hant', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }) +
          ' · '
        : '';
      const visit = button(row.title, () => act('visit', row.id), 'cf-visit');
      visit.title = '開啟 · ' + row.title;
      visit.setAttribute('aria-label', visit.title);
      text.append(visit, el('small', '', time + row.detail));
      const summary = el('div', 'cf-summary'),
        extra = el('div', 'cp-line');
      extra.append(button('在主視窗查看', () => act('visit', row.id), 'cp-link', 'external'));
      if (row.reminderId) extra.append(button('管理提醒', () => act('reminders', row.reminderId), 'cp-link', 'bell'));
      if (row.summary) summary.append(el('p', '', row.summary));
      summary.append(extra);
      const toggle = icon('next', '行程詳情', () => {
        expanded = summary.hidden ? key : '';
        for (const sibling of body.querySelectorAll('.cf-row')) {
          sibling.querySelector('.cf-summary').hidden = true;
          sibling.querySelector('.cp-icon').setAttribute('aria-expanded', 'false');
        }
        if (expanded) {
          summary.hidden = false;
          toggle.setAttribute('aria-expanded', 'true');
          block.scrollIntoView({ block: 'nearest' });
        }
      });
      summary.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
      block.append(tile, text);
      if (row.status === 'fired') block.append(el('span', 'cp-pill cp-due', '待處理'));
      block.append(toggle, summary);
      block.addEventListener('click', (event) => {
        if (!event.target.closest('button,.cf-summary')) toggle.click();
      });
      return block;
    }
    function show(data) {
      badge.hidden = !data.due;
      badge.textContent = String(data.due || 0);
      if (filters.mode === 'board') board(data);
      if (filters.mode === 'calendar') grid(data.counts);
      filters.page = data.page;
      count.replaceChildren(
        el(
          'strong',
          '',
          filters.mode === 'calendar' ? label(data.day) : filters.mode === 'board' ? '依狀態分組' : '本月行程'
        ),
        el('span', 'cp-sub', data.total + ' 項')
      );
      if (data.last) {
        const pager = el('div', 'cp-steps'),
          step = (n) => {
            filters.page += n;
            expanded = '';
            body.scrollTop = 0;
            refresh();
          };
        const prev = icon('prev', '上一頁', () => step(-1)),
          next = icon('next', '下一頁', () => step(1));
        prev.disabled = !data.page;
        next.disabled = data.page === data.last;
        pager.append(prev, el('span', '', data.page + 1 + ' / ' + (data.last + 1)), next);
        count.append(pager);
      }
      const scroll = body.scrollTop;
      body.replaceChildren();
      previous = '';
      for (const [idx, row] of data.rows.entries()) {
        if (filters.mode !== 'calendar' && row.group !== previous) {
          previous = row.group;
          body.append(el('h3', '', filters.mode === 'list' ? label(row.group) : row.group));
        }
        body.append(entry(row, idx));
      }
      if (!data.rows.length) {
        const noBoard = filters.mode === 'board' && !data.tables.length;
        body.append(
          el(
            'p',
            'cf-empty',
            noBoard
              ? '沒有含單選欄位的表格。'
              : filters.query
                ? '沒有符合搜尋條件的項目。'
                : filters.mode === 'calendar'
                  ? '這一天沒有行程。'
                  : '沒有符合條件的項目。'
          )
        );
        if (!filters.query && filters.mode === 'calendar')
          body.append(button('新增提醒', () => act('schedule', filters.day), 'cp-link', 'plus'));
        if (filters.query)
          body.append(
            button(
              '清除搜尋',
              () => {
                search.value = filters.query = '';
                reload();
              },
              'cp-link',
              'x'
            )
          );
      }
      body.scrollTop = scroll;
    }
    async function refresh() {
      const seq = ++generation;
      if (disposed) return;
      for (const b of tabs.children) b.setAttribute('aria-pressed', String(b.dataset.mode === filters.mode));
      filterBar.hidden = filters.mode !== 'board';
      dateBar.hidden = !filterBar.hidden;
      calendar.hidden = filters.mode !== 'calendar';
      input.value = filters.month;
      month.firstElementChild.textContent = filters.month.slice(0, 4) + ' 年 ' + Number(filters.month.slice(5)) + ' 月';
      notice.textContent = '';
      body.setAttribute('aria-busy', 'true');
      try {
        const data = await api.data({ ...filters });
        if (generation === seq && !disposed) show(data);
      } catch (e) {
        if (seq === generation) {
          body.replaceChildren();
          calendar.replaceChildren();
          count.replaceChildren();
          fail(e);
        }
      } finally {
        if (seq === generation) body.setAttribute('aria-busy', 'false');
      }
    }
    function keys(event) {
      if (event.isComposing || event.defaultPrevented || root.hidden) return;
      const k = event.key;
      if (event.ctrlKey && k.toLowerCase() === 'f') {
        event.preventDefault();
        search.focus();
        search.select();
        return;
      }
      if (event.target === search && k === 'Escape' && search.value) {
        event.preventDefault();
        search.value = filters.query = '';
        reload();
        return;
      }
      if (
        event.target.closest('input,select,textarea') ||
        filters.mode === 'board' ||
        event.ctrlKey ||
        event.altKey ||
        event.metaKey
      )
        return;
      const offset = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, PageUp: -1, PageDown: 1 }[k];
      if (k.toLowerCase() === 't') {
        event.preventDefault();
        go(today());
        return;
      }
      if (offset && (k.startsWith('Page') || filters.mode === 'calendar')) {
        event.preventDefault();
        move(offset, k.startsWith('Page'), true);
      }
    }
    document.addEventListener('keydown', keys, true);
    refresh();
    return {
      refresh,
      dispose() {
        disposed = true;
        generation++;
        clearTimeout(timer);
        document.removeEventListener('keydown', keys, true);
        root.classList.remove('cf');
      }
    };
  }
  window.planningFloat = Object.freeze({ mount });
})();
