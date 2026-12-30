'use strict';
(() => {
  const paths = {
    upRight: 'M5 19 19 5M6 5h13v13',
    panes: 'M4.5 3.5h15a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2h-15a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2ZM3 8.5h18M9 9v11',
    tune: 'M3 6h3m4 0h11M3 18h11m4 0h3M6 4v4h4V4ZM14 16v4h4v-4ZM3 12h18',
    info: 'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0ZM12 11v6m0-10h.01',
    gear: 'M9.4 3.4 10 2h4l.65 1.45.4 1.1 1.7.99 2.5-.29 2.03 3.45-1.6 2.1v2.3l1.6 2.1-2.03 3.55-2.5-.31-1.7.98L14 22h-4l-1.04-2.58-1.7-.98-2.47.31-2.04-3.55 1.58-2.1v-2.3L2.75 8.7l2.04-3.45 2.47.29 1.7-.99ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0Z',
    x: 'M6 6l12 12M18 6 6 18',
    next: 'm9 6 6 6-6 6',
    search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0Zm-2 5.5 5 5',
    list: 'M8 5h13M8 12h13M8 19h13M3 5h.5M3 12h.5M3 19h.5',
    detail: 'M8 4h13M8 8h9M8 15h13M8 19h9M3 5h1v2H3zM3 16h1v2H3z',
    sort: 'M3 6h13M3 11h9m-9 5h5M18 10v10m-3-3 3 3 3-3',
    reverse: 'M3 16h13M3 11h9M3 6h5M18 14V4m-3 3 3-3 3 3',
    more: 'M5 12h.01M12 12h.01M19 12h.01',
    folderLine: 'M2 7V5a2 2 0 0 1 2-2h5l3 3h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2ZM2 10h20',
    batch: 'M7 2h5l2.5 3H21M3 8h6.5l2 2H20q1 0 .7 1.3L18 20H4q-2 0-2-2V9a1 1 0 0 1 1-1Zm1 11 2-6h13',
    tag: 'M3 3h8l10 10a1 1 0 0 1 0 1.5l-6.5 6.5a1 1 0 0 1-1.5 0L3 11ZM9.2 7.9a1.3 1.3 0 1 1-2.6 0 1.3 1.3 0 1 1 2.6 0Z',
    star: 'm12 2 3.1 6.4 7.1 1-5.1 5 1.2 7L12 18l-6.3 3.4 1.2-7-5.1-5 7.1-1Z',
    pin: 'm9 4 11 11m-9-9-5 5-3 1 9 9 1-3 5-5M7.5 16.5 3 21M14 3l7 7',
    bookmark: 'M5 5q0-2 2-2h10q2 0 2 2v16l-7-5-7 5Z',
    copy: 'M8 9a1 1 0 0 1 1-1h11a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1ZM4 15H3V4a1 1 0 0 1 1-1h11v1',
    menu: 'M3 5h18M3 12h12m3-3 3 3-3 3M3 19h18',
    bolt: 'M14 2 4 14h7l-1 8 10-12h-7Z',
    eye: 'M2 12Q12-3 22 12 12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
    reset: 'M3 4v6h6m-6 0a9 9 0 1 1 1.8 8',
    check: 'm4 12 5 5L20 6',
  };
  const M = window.favoritesQuickModel,
    F = window.favoritesModel;
  const colors = ['#4982e3', '#8560dc', '#21a38e', '#e39a37', '#d76b90', '#8190ae', '#469bbd', '#bd7441'];
  const labels = {
    main: '在主視窗顯示完整分類',
    copy: '複製全部路徑',
    batchOpen: '批次開啟',
    batchLocations: '開啟所在資料夾',
    pin: '釘選完整標籤為桌面便條',
  };
  const icons = { main: 'panes', copy: 'copy', batchOpen: 'batch', batchLocations: 'folderLine', pin: 'pin' };
  function el(tag, cls, ...children) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    for (const child of children) if (child != null) n.append(child);
    return n;
  }
  function icon(name, cls = '') {
    const create = (tag) => document.createElementNS('http://www.w3.org/2000/svg', tag);
    const svg = create('svg'),
      stroke = create('path');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', 'i ' + name + ' ' + cls);
    stroke.setAttribute('d', paths[name]);
    svg.append(stroke);
    return svg;
  }
  function glyph(type) {
    const img = el('img', type === 'favorite' ? 'medal' : 'glyph');
    img.alt = '';
    img.src =
      'favorites-quick-' + (type === 'favorite' ? 'favorite' : type === 'folder' ? 'folder' : 'document') + '.svg';
    return img;
  }
  function button(label, cls, click, ...children) {
    const b = el('button', cls, ...children);
    b.type = 'button';
    b.title = label;
    b.setAttribute('aria-label', label);
    b.onclick = click;
    return b;
  }
  function dot(index) {
    const d = el('i', 'dot');
    d.style.setProperty('--hue', colors[index % colors.length]);
    return d;
  }
  function marked(value, query) {
    const start = value.toLocaleLowerCase().indexOf(query.trim().toLocaleLowerCase()),
      size = query.trim().length;
    const span = el('span', 'trunc');
    if (start < 0 || !size) span.textContent = value;
    else
      span.append(
        value.slice(0, start),
        el('mark', '', value.slice(start, start + size)),
        value.slice(start + size)
      );
    return span;
  }
  function setTheme(root, prefs) {
    root.dataset.theme = prefs.theme;
    root.style.fontSize = (Number(prefs.fontSize) || 13) + 'px';
  }
  function mount(root, { preview = false, perform }) {
    let state,
      groups,
      current,
      query,
      locked,
      preferred,
      descending,
      compact,
      rows,
      duplicates,
      index,
      list,
      shown;
    let hoverTimer,
      busy = false,
      menu,
      more,
      activeGroup,
      select,
      input,
      panel,
      contents,
      footer,
      clear,
      ops,
      buttons;
    const status = el('div', 'quick-status'),
      announce = el('span', 'visually-hidden');
    status.setAttribute('role', 'status');
    announce.setAttribute('aria-live', 'polite');
    const focus = (node) => node?.focus({ preventScroll: true });
    const active = () => root.getRootNode().activeElement;
    const stopHover = () => {
      clearTimeout(hoverTimer);
      hoverTimer = null;
    };
    const native = () => preview && state.action.favoriteView === 'native';
    const message = (value = '', error = false) => {
      status.classList.toggle('error', error);
      status.textContent = value;
    };
    function hideMenu(restore = false) {
      if (!menu) return;
      menu.remove();
      menu = null;
      more?.setAttribute('aria-expanded', 'false');
      if (restore) focus(more);
    }
    async function run(op, row) {
      if (busy) return;
      stopHover();
      hideMenu(true);
      const group = groups[current];
      busy = true;
      panel.setAttribute('aria-busy', 'true');
      message();
      try {
        const result = await perform(
          { op, token: state.token, key: group?.key, id: row?.id, query, descending },
          group,
          row,
          rows
        );
        if (result?.message || result?.error) message(result.error || result.message, !!result.error);
      } catch (e) {
        message(String(e.message || e).replace(/^Error invoking remote method .*?: Error: /, ''), true);
      } finally {
        busy = false;
        panel.removeAttribute('aria-busy');
      }
    }
    function controls(op) {
      const count = M.counts(rows)[op],
        over = op !== 'copy' && count > state.limit;
      const title =
        labels[op] + (count === undefined ? '' : over ? '（上限 ' + state.limit + '）' : '（' + count + '）');
      const b = button(
        title,
        op === 'batchOpen' && !native() ? 'batch' : '',
        () => run(op),
        icon(icons[op], 's'),
        el('span', '', title)
      );
      b.disabled = count === 0 || over;
      if (over) b.title = '共 ' + count + ' 個目標，請縮小範圍至 ' + state.limit + ' 個以內';
      if (!count && count !== undefined) b.title = '沒有可用項目';
      return b;
    }
    function toggleMenu() {
      if (menu) {
        hideMenu(true);
        return;
      }
      stopHover();
      menu = el('div', 'popup', ...ops.filter((k) => k !== 'batchOpen').map(controls));
      menu.setAttribute('aria-label', '更多操作');
      panel.append(menu);
      more.setAttribute('aria-expanded', 'true');
      focus(menu.querySelector('button:enabled') || more);
    }
    function drawFooter() {
      footer.replaceChildren();
      footer.hidden = !ops.length;
      if (footer.hidden) return;
      const hints = el('div', 'hints');
      for (const [key, label] of [
        ['↑ ↓', '選擇'],
        ['Enter', '開啟'],
        ['Esc', '關閉'],
      ])
        hints.append(el('span', '', el('kbd', '', key), label));
      if (ops.includes('batchOpen') && M.counts(rows).batchOpen > state.limit)
        hints.replaceChildren(el('span', 'warning', '最多 ' + state.limit + ' 項，請縮小範圍'));
      footer.append(hints);
      if (ops.includes('batchOpen')) footer.append(controls('batchOpen'));
      if (ops.some((k) => k !== 'batchOpen')) {
        more = button('更多操作', 'icon', toggleMenu, icon('more'));
        more.setAttribute('aria-expanded', 'false');
        footer.append(more);
      }
    }
    function selectRow(i, move = false) {
      const old = list.querySelector('.kbd');
      old?.classList.remove('kbd');
      index = i;
      if (i >= shown) appendRows(i + 80);
      const row = list.querySelector('[data-row="' + i + '"]');
      if (!row) return;
      row.classList.add('kbd');
      if (move) {
        if (active() !== input) focus(row.querySelector('.file-link') || row);
        row.scrollIntoView({ block: 'nearest' });
        announce.textContent = rows[i].path + '，第 ' + (i + 1) + ' 項';
      }
    }
    function rowElement(row, i) {
      const name = row.label || F.basename(row.path),
        disabled = row.status !== 'ready';
      const duplicate = duplicates.has(name.toLocaleLowerCase());
      let item;
      if (native()) {
        const title = el(
          'span',
          'old-name',
          name + (disabled ? '（無法使用）' : ''),
          duplicate ? el('small', '', row.parent) : null
        );
        item = button('開啟 ' + row.path, 'fmini', () => run('open', row), glyph(row.type), title);
        item.disabled = disabled;
      } else {
        const nameButton = button('開啟 ' + row.path, 'file-link', () => run('open', row), marked(name, query));
        nameButton.disabled = disabled;
        const text = el('div', 'itemtext', nameButton);
        if (!compact || duplicate) {
          const pathButton = button(
            '開啟所在位置 ' + row.parent,
            'path-btn',
            () => run('show', row),
            marked(row.parent, query)
          );
          pathButton.disabled = disabled;
          text.append(pathButton);
        }
        item = el(
          'div',
          'frow',
          glyph(row.type),
          text,
          disabled ? el('span', 'warning', '無法使用') : icon('upRight', 'arrow')
        );
        item.classList.toggle('unavailable', disabled);
        item.classList.toggle('duplicate', compact && duplicate);
        item.onclick = (e) => {
          if (!disabled && !e.target.closest('button')) run('open', row);
        };
      }
      item.title = row.path + (row.reason ? ' · ' + row.reason : '');
      item.dataset.row = i;
      item.classList.toggle('kbd', i === index);
      item.addEventListener('focusin', () => selectRow(i));
      return item;
    }
    function appendRows(until) {
      list.querySelector('.more-items')?.remove();
      const frag = document.createDocumentFragment();
      while (shown < Math.min(until, rows.length)) {
        frag.append(rowElement(rows[shown], shown));
        shown++;
      }
      if (shown < rows.length)
        frag.append(
          button(
            '顯示更多收藏',
            'more-items',
            () => {
              const first = shown;
              appendRows(shown + 80);
              move(1, first - 1);
            },
            '顯示更多收藏'
          )
        );
      list.append(frag);
    }
    function move(step, at = index) {
      if (!rows.length) return;
      if (at < 0 && step < 0) at = 0;
      for (let i = 0; i < rows.length; i++) {
        at = (at + step + rows.length) % rows.length;
        if (rows[at].status === 'ready') {
          selectRow(at, true);
          break;
        }
      }
    }
    function choose(i, source) {
      stopHover();
      if (busy || !groups[i] || groups[i].missing) return;
      if (source === 'hover' && (locked || menu || current === i)) return;
      if (source !== 'hover') {
        locked = !native() && (source === 'click' && current === i ? !locked : true);
        preferred = i;
      }
      current = i;
      index = -1;
      draw();
      if (source === 'keyboard' || source === 'click') {
        focus(activeGroup);
        activeGroup?.scrollIntoView({ block: 'nearest' });
      }
      if (source === 'select') focus(select);
    }
    function tabs(counts) {
      const tags = el('div', native() ? 'old-list' : 'taglist');
      tags.setAttribute('aria-label', '收藏標籤');
      activeGroup = null;
      buttons = [];
      for (const [i, g] of groups.entries()) {
        const count = g.missing ? '失效' : String(counts[i]);
        const b = button(g.name + ' ' + count, native() ? '' : 'tbtn', () => choose(i, 'click'));
        if (native())
          b.append(el('span', 'trunc', g.name + ' · ' + count + (g.missing ? '' : ' 項')), icon('next', 'spacer'));
        else {
          b.append(dot(i), marked(g.name, query));
          if (locked && current === i) b.append(icon('pin', 'lock'));
          b.append(el('span', 'digit', count));
        }
        b.title =
          g.name +
          ' · ' +
          (g.missing
            ? '標籤已不存在'
            : native()
              ? '選擇分類'
              : locked && i === current
                ? '再次點擊解除固定'
                : '滑過預覽，點擊固定');
        b.disabled = !!g.missing;
        b.classList.toggle('active', current === i);
        b.setAttribute('aria-pressed', String(current === i));
        b.onpointermove = (e) => {
          if (
            e.pointerType !== 'mouse' ||
            e.buttons ||
            menu ||
            locked ||
            i === current ||
            b.disabled ||
            hoverTimer
          )
            return;
          hoverTimer = setTimeout(() => {
            hoverTimer = null;
            if (b.isConnected) choose(i, 'hover');
          }, 200);
        };
        b.onpointerleave = b.onpointerdown = stopHover;
        if (i === current) activeGroup = b;
        buttons.push(b);
        tags.append(b);
      }
      return tags;
    }
    function draw(reselect = false) {
      hideMenu();
      stopHover();
      message();
      const prev = contents.querySelector('.taglist,.old-list')?.scrollTop || 0;
      const counts = groups.map((g) => M.matches(g, query).length);
      if (reselect) {
        current = counts[preferred] ? preferred : counts.findIndex(Boolean);
        if (current < 0) current = preferred;
      }
      const g = groups[current],
        multi = groups.length > 1;
      rows = M.results(g, query, descending);
      ops = M.allowed(state.action, g, state.pinEnabled);
      if (reselect) index = query.trim() ? rows.findIndex((r) => r.status === 'ready') : -1;
      duplicates = new Set();
      const names = new Set();
      for (const r of rows) {
        const key = (r.label || F.basename(r.path)).toLocaleLowerCase();
        if (names.has(key)) duplicates.add(key);
        names.add(key);
      }
      contents.replaceChildren();
      shown = 0;
      activeGroup = null;
      select = null;
      buttons = [];
      const tags = multi ? tabs(counts) : null;
      if (native()) {
        if (tags) contents.append(tags);
        list = el('div', 'old-list' + (multi ? ' subs' : ''));
        if (!multi) list.append(el('div', 'poplabel', g.name + ' · ' + rows.length + ' 項'));
        list.append(...ops.map(controls));
        if (ops.length) list.append(el('hr'));
        contents.append(list);
      } else {
        clear.hidden = !query;
        clear.nextElementSibling.hidden = !!query;
        contents.classList.toggle('one', !multi);
        if (tags)
          contents.append(
            el(
              'aside',
              'tagnav',
              el('div', 'colhead', '收藏標籤', el('span', 'digit', String(groups.length))),
              tags
            )
          );
        const header = el('div', 'colhead');
        if (multi) {
          select = el('select', 'mobtag');
          select.setAttribute('aria-label', '目前標籤');
          groups.forEach((t, i) => {
            const option = new Option(
              t.name + ' (' + (t.missing ? '失效' : counts[i]) + ')',
              i,
              false,
              i === current
            );
            option.disabled = !!t.missing;
            select.add(option);
          });
          select.onchange = () => choose(Number(select.value), 'select');
          header.append(select);
        }
        const title = el('h3', 'trunc', g.name);
        title.title = g.name;
        const sort = button(
          descending ? '目前名稱降冪，改為升冪' : '目前名稱升冪，改為降冪',
          'icon sort-button',
          () => {
            const chosen = rows[index]?.id;
            descending = !descending;
            draw();
            index = rows.findIndex((r) => r.id === chosen);
            selectRow(index);
            focus(root.querySelector('.sort-button'));
          },
          icon(descending ? 'reverse' : 'sort')
        );
        const density = button(
          compact ? '顯示所在位置' : '切換單行清單，隱藏所在位置',
          'icon density',
          () => {
            const top = list.scrollTop;
            compact = !compact;
            draw();
            list.scrollTop = top;
            focus(root.querySelector('.density'));
          },
          icon(compact ? 'detail' : 'list')
        );
        sort.setAttribute('aria-pressed', String(descending));
        density.setAttribute('aria-pressed', String(compact));
        header.append(title, el('span', 'meta', rows.length + ' 項'), el('div', 'controls', sort, density));
        list = el('div', 'rows' + (compact ? ' compact' : ''));
        list.setAttribute('aria-label', '收藏項目');
        contents.append(el('div', 'results', header, list));
        drawFooter();
      }
      if (tags) {
        tags.scrollTop = prev;
        if (reselect && !preview) activeGroup?.scrollIntoView({ block: 'nearest' });
      }
      if (!rows.length) {
        list.append(
          el(
            'div',
            'empty',
            icon('search'),
            el('strong', '', query ? '找不到符合的收藏' : '這個分類尚無收藏'),
            query && !native() ? button('清除搜尋', 'link', resetSearch, '清除搜尋') : null
          )
        );
      } else {
        appendRows(Math.max(80, index + 1));
        if (!preview && index >= 0) list.querySelector('.kbd')?.scrollIntoView({ block: 'nearest' });
        list.onscroll = () => {
          if (shown < rows.length && list.scrollHeight - list.scrollTop - list.clientHeight < 90)
            appendRows(shown + 80);
        };
      }
    }
    function search() {
      query = input.value;
      locked = false;
      draw(true);
    }
    function resetSearch() {
      input.value = '';
      search();
      focus(input);
    }
    function keydown(e) {
      if (e.isComposing || e.keyCode === 229 || e.metaKey || e.ctrlKey || e.altKey) return;
      const key = e.key;
      if (key === 'Escape') {
        if (menu) hideMenu(true);
        else if (input && query) resetSearch();
        else if (!preview) run('close');
        else return;
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      if (busy || !list || e.target.matches('select')) return;
      if (menu) {
        if (['ArrowUp', 'ArrowDown'].includes(key)) {
          e.preventDefault();
          const enabled = [...menu.querySelectorAll('button:enabled')];
          focus(
            enabled[(enabled.indexOf(active()) + enabled.length + (key === 'ArrowUp' ? -1 : 1)) % enabled.length]
          );
        }
        return;
      }
      const typing = e.target === input,
        tag = buttons.indexOf(e.target),
        inRow = e.target.closest('[data-row]');
      if (key === '/' && !typing && input) {
        focus(input);
        input.select();
      } else if (tag >= 0 && ['ArrowUp', 'ArrowDown'].includes(key)) {
        const enabled = buttons.filter((b) => !b.disabled);
        choose(
          buttons.indexOf(
            enabled[(enabled.indexOf(e.target) + enabled.length + (key === 'ArrowUp' ? -1 : 1)) % enabled.length]
          ),
          'keyboard'
        );
      } else if (key === 'ArrowRight' && tag >= 0) move(1, -1);
      else if (key === 'ArrowLeft' && inRow)
        focus(activeGroup?.getClientRects().length ? activeGroup : select || input);
      else if ((typing || inRow) && ['ArrowUp', 'ArrowDown'].includes(key)) move(key === 'ArrowUp' ? -1 : 1);
      else if (inRow && ['Home', 'End'].includes(key)) move(key === 'Home' ? 1 : -1, -1);
      else if (key === 'Enter' && typing) {
        if (index >= 0) run('open', rows[index]);
        else move(1, -1);
      } else return;
      e.preventDefault();
      e.stopPropagation();
    }
    root.onkeydown = keydown;
    root.onpointerdown = (e) => {
      stopHover();
      if (menu && !menu.contains(e.target) && !more.contains(e.target)) hideMenu();
    };
    root.addEventListener('focusin', (e) => {
      if (menu && !menu.contains(e.target) && !more.contains(e.target)) hideMenu();
    });
    function update(next) {
      stopHover();
      state = next;
      hideMenu();
      message();
      input = list = null;
      groups = M.groups(state.catalog, state.action);
      preferred = groups.findIndex((g) => !g.missing);
      query = state.action.query || '';
      descending = compact = locked = false;
      index = -1;
      root.classList.toggle('narrow', groups.length === 1);
      const missing = preferred < 0;
      if (missing && preview) {
        root.replaceChildren(
          el(
            'div',
            'empty no-preview',
            icon('tag'),
            el('strong', '', groups.length ? '標籤已失效' : '尚未選擇標籤'),
            '請在「收藏範圍」選擇標籤。'
          )
        );
        return;
      }
      if (native()) {
        panel = contents = el('div', 'native-wrap' + (groups.length === 1 ? ' just' : ''));
        root.replaceChildren(panel);
        draw(true);
        return;
      }
      const name = el('span', 'trunc', state.action.label || '未命名');
      name.title = name.textContent;
      const heading = el(
        'div',
        'panel-top',
        el('div', 'head-title flex', glyph('favorite'), el('h2', '', '我的收藏'), el('span', 'profile-name', name))
      );
      if (!preview)
        heading.append(
          button('編輯快捷動作設定', 'icon', () => run('settings'), icon('gear')),
          el('span', 'vline'),
          button('關閉快速面板', 'icon', () => run('close'), icon('x'))
        );
      input = el('input', 'q');
      input.type = 'search';
      input.placeholder = '搜尋名稱、路徑或標籤…';
      input.maxLength = 256;
      input.setAttribute('aria-label', '搜尋名稱、路徑或標籤');
      input.value = query;
      input.autocomplete = 'off';
      input.spellcheck = false;
      input.oninput = (e) => {
        if (!e.isComposing) search();
      };
      input.addEventListener('compositionend', search);
      clear = button('清除搜尋', 'icon', resetSearch, icon('x'));
      const searchbox = el(
        'div',
        'querywrap',
        el('div', 'searchbox', icon('search', 'l'), input, clear, el('kbd', '', '/'))
      );
      contents = el('div', 'two');
      footer = el('div', 'panel-foot');
      panel = el('section', 'panel', heading, searchbox, contents, status, footer, announce);
      root.replaceChildren(panel);
      if (missing) {
        input = null;
        searchbox.hidden = footer.hidden = true;
        contents.classList.add('one');
        contents.append(
          el(
            'div',
            'empty',
            icon('tag'),
            '快捷動作的標籤已不存在。',
            button('修改收藏範圍', 'btn', () => run('settings'), '修改收藏範圍')
          )
        );
        focus(panel.querySelector('button'));
        return;
      }
      draw(true);
      if (!preview) {
        focus(input);
        input.select();
      }
    }
    return {
      update,
      theme(prefs) {
        Object.assign(state, prefs);
        if (list && !native()) {
          ops = M.allowed(state.action, groups[current], prefs.pinEnabled);
          hideMenu();
          drawFooter();
        }
      },
    };
  }
  window.favoritesQuickView = Object.freeze({ mount, setTheme, el, button, icon, dot, labels, icons });
})();
