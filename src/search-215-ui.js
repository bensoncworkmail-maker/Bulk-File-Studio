'use strict';
(() => {
  const icons = {
    edit: 'M4 16 16 4l4 4L8 20H4v-4z M13 7l4 4',
    bell: 'M5 10a7 7 0 0 1 14 0v5l2 3H3l2-3ZM10 21h4',
    mail: 'M3 5h18v14H3ZM3 6l9 7 9-7',
    clock: 'M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20Zm0 4v6l4 2',
    layers: 'M2 7 12 2l10 5-10 5z M2 12l10 5 10-5 M2 17l10 5 10-5',
    menu: 'M4 6h16M4 12h16M4 18h16',
    left: 'M3 4h18v16H3zM10 4v16M16 10l-2 2 2 2',
    right: 'M3 4h18v16H3zM14 4v16M8 10l2 2-2 2',
    search: 'M17.5 10.5a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM16 16l5 5',
    down: 'm6 9 6 6 6-6',
    next: 'm9 6 6 6-6 6',
    prev: 'm15 6-6 6 6 6',
    up: 'm6 15 6-6 6 6',
    back: 'M20 12H4m7-7-7 7 7 7',
    all: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    sheet: 'M3 4h18v16H3ZM3 9h18M9 9v11M3 14.5h18',
    ws: 'M3 4h18v16H3zM3 10h18M9 10v10',
    folder: 'M3 7V5a1 1 0 0 1 1-1h5l2 3h9a1 1 0 0 1 1 1v10q0 2-2 2H5q-2 0-2-2z M3 10h18',
    star: 'M12 2l3.1 6.4 7 1-5.1 5 1.2 7-6.2-3.3-6.2 3.3 1.2-7-5.1-5 7-1Z',
    tag: 'M3 3h9l10 10-9 9L3 12zM8 7.5a.6.6 0 1 0 0 1.2.6.6 0 0 0 0-1.2',
    book: 'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
    file: 'M14 2H6a1 1 0 0 0-1 1v18a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V7zM14 2v6h5M9 12h6m-6 4h6',
    pdf: 'M13 2H5v20h14V8zM13 2v6h6M7.5 17.5q2-1 5-7 0 4 4 6.5-4-2.5-9 .5Z',
    draft: 'M11 4H5q-2 0-2 2v13q0 2 2 2h13q2 0 2-2v-5M8 16l1-4L19 2l3 3-10 10zM16 5l3 3',
    view: 'M2 12q10-16 20 0-10 16-20 0ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
    preset: 'M4 5h6M7 5v14M4 19h6M12 9h9v6h-9M2 9H1v6h1',
    stack: 'M6 3h15v15M3 6h15v15H3zM3 11h15M9 11v10',
    zip: 'M4 4h16v4H4ZM5 8v13h14V8M10 12h4',
    history: 'M3 4v6h6M3.5 10a9 9 0 1 1 1 7M12 7v5l3 2',
    calendar: 'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4M8 14h2m4 0h2m-8 3h2',
    settings:
      'M9 3h6l.6 2.4 2 .9 2.4-.7 2 4.4-1.9 1.4v2.1l1.4 1.8-2.6 3.9-2.3-.7-1.9 1L14 22h-4l-.7-2.5-1.9-1-2.3.7-2.6-3.9 1.4-1.8v-2.1L2 10l2-4.4 2.4.7 2-.9ZM15.5 12.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0Z',
    sliders: 'M3 6h4m4 0h10M3 12h10m4 0h4M3 18h5m4 0h9M7 4h4v4H7zM13 10h4v4h-4zM8 16h4v4H8z',
    filter: 'M3 4h18l-7 9v6l-4 2v-8Z',
    sort: 'M7 4v16l-4-4m4 4 4-4M12 5h9m-9 5h7m-6 5h4',
    list: 'M8 5h13M8 12h13M8 19h13M3 5h.4M3 12h.4M3 19h.4',
    check: 'm4 12 5 5L20 6',
    x: 'M6 6l12 12M18 6 6 18',
    plus: 'M4 12h16M12 4v16',
    minus: 'M4 12h16',
    more: 'M5 12h.05M12 12h.05M19 12h.05',
    pin: 'M9 3h6m-5 0L9 10l-4 4v1h14v-1l-4-4-1-7m-2 12v7',
    external: 'M13 4h7v7M20 4 10 14m-1-9H5q-2 0-2 2v12q0 2 2 2h12q2 0 2-2v-4',
    copy: 'M9 9h12v12H9zM15 5V3H3v12h2',
    link: 'M9.5 14.5l5-5M7 12l-2 2a4 4 0 0 0 5.7 5.7l3-3q2.8-2.8-.1-5.7M17 12l2-2a4 4 0 0 0-5.7-5.7l-3 3Q7.5 10.1 10.4 13',
    shield: 'M12 2q4 3 9 3v6q0 7-9 11-9-4-9-11V5q5 0 9-3ZM8 12l3 3 5-6',
    warn: 'M11 4q1-2 2 0l9 16H2ZM12 9v5m0 3v.1',
    info: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v5m0-9v.5',
    lock: 'M5 10h14v11H5ZM8 10V7a4 4 0 1 1 8 0v3m-4 4v3',
    moon: 'M20.8 14A9 9 0 1 1 10 3.2 8 8 0 0 0 20.8 14Z',
    sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0zM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19m0-14-1.5 1.5m-11 11L5 19',
    refresh: 'M3 5v6h6M21 19v-6h-6M3.5 10a9 9 0 0 1 17-2M20.5 14a9 9 0 0 1-17 2',
    float: 'M10 19H3V4h18v6m-9 2h10v9H12zM3 8h18',
    expand: 'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5',
    home: 'M3 10l9-7 9 7v11h-7v-7h-4v7H3Z',
    key: 'M2 5h20v14H2ZM6 10h.1M10 10h.1M14 10h.1M18 10h.1M7 14h10',
    user: 'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21c0-9 16-9 16 0',
    building: 'M4 21V3h12v18M16 10h5v11H2M8 7h.3m3.7 0h.3M8 11h.3m3.7 0h.3M8 15h.3m3.7 0h.3',
    trash: 'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',
    target: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
    help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 0 1 6 0c0 3-3 2-3 5m0 3v.2',
    branch: 'M6 4v12q0 3 3 3h10M6 8h13m-3-3 3 3-3 3m0 5 3 3-3 3',
    layout: 'M3 4h18v16H3zM13 4v16M6 8h4M6 12h4M6 16h2',
    density: 'M4 6h16M4 12h16M4 18h16',
    clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 7v5l3 2',
    case: 'M2 19 8 4l6 15M4 14h8m4-3h3q2 0 2 3v5m0-5h-3q-5 2-1 5 2 1 4-2'
  };

  const $ = (key) => document.getElementById(key.startsWith('app-') || key.startsWith('search-') ? key : 'gs-' + key);
  const kinds = {
    all: ['全部結果', 'all'],
    records: ['工作區紀錄', 'stack'],
    paths: ['檔案與資料夾', 'folder'],
    favorites: ['收藏', 'star'],
    tags: ['標籤', 'tag'],
    structure: ['表格與欄位', 'sheet'],
    tools: ['檢視與範本', 'view'],
    presets: ['命名範本', 'preset'],
    sources: ['改名工作台', 'list']
  };
  const criteria = window.searchCriteriaModel;
  const prefKey = (k) => 'search' + k[0].toUpperCase() + k.slice(1);
  const effective = ({ p, c }) =>
    c.sources.filter(
      (k) => p[prefKey(k)] && (c.includePaths || !['paths', 'sources'].includes(k)) && (c.includeTags || k !== 'tags')
    );
  function el(tag, cls, ...children) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    for (const n of children.flat())
      if (n != null && n !== false) e.append(typeof n === 'object' ? n : document.createTextNode(String(n)));
    return e;
  }
  function attr(e, attributes) {
    for (const [k, v] of Object.entries(attributes)) e.setAttribute(k, String(v));
    return e;
  }
  function ic(name, size = 17) {
    const svg = (tag) => document.createElementNS('http://www.w3.org/2000/svg', tag);
    const root = attr(svg('svg'), {
      class: name==='pin'?'i sticker-pin-icon':'i',
      'aria-hidden': true,
      width: size,
      height: size,
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': name === 'more' ? 4 : 1.75,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round'
    });
    root.append(attr(svg('path'), { d: icons[name] || icons.file }));
    return root;
  }
  const grow = () => el('span', 'grow'),
    count = (n) => el('span', 'count', n);
  const hint = (text, i = 'info') => el('div', 'hint', ic(i), el('span', '', text));
  const label = (e, title) => attr(e, { 'aria-label': title, title });
  let toastTimer;
  function toast(text) {
    const area = $('toast');
    ($('search-content').querySelector('dialog[open]') || $('search-content')).append(area);
    area.textContent = text;
    area.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (area.hidden = true), 3200);
  }
  function btn(text, icon, click, cls = '') {
    const b = el('button', cls, icon && ic(icon), text ? el('span', '', text) : null);
    b.type = 'button';
    b.addEventListener('click', async (event) => {
      try {
        await click(b, event);
      } catch (error) {
        toast(error.message || String(error));
      }
    });
    return b;
  }
  const icon = (title, name, click, cls = '') => label(btn('', name, click, 'icon ' + cls), title);
  const pressed = (b, value) => attr(b, { 'aria-pressed': value });
  function check(name, value, change, cls = '') {
    const input = el('input');
    input.type = 'checkbox';
    input.checked = !!value;
    label(input, name);
    input.addEventListener('change', () => change(input.checked));
    return el('label', 'tick ' + cls, input, el('span', '', name));
  }
  function choices(name, options, value, change) {
    const box = attr(el('div', 'segments'), { role: 'group', 'aria-label': name });
    const buttons = Object.entries(options).map(([id, text]) =>
      pressed(
        btn(text, null, (b) => {
          for (const other of buttons) pressed(other, other === b);
          change(id);
        }),
        value === id
      )
    );
    box.append(...buttons);
    return box;
  }
  function tile(t, big = false) {
    let type = {
      tag: ['tag', 'green'],
      favorite: ['star', 'amber'],
      sheet: ['sheet', 'cyan'],
      template: ['stack', 'purple'],
      view: ['view', 'purple'],
      preset: ['preset', 'pink'],
      area: ['layers', 'purple']
    }[t.kind] || ['file', 'blue'];
    if (t.type === 'folder') type = ['folder', 'amber'];
    else if (/\.pdf$/i.test(t.path)) type = ['pdf', 'red'];
    else if (/\.xlsx?$/i.test(t.path)) type = ['sheet', 'green'];
    else if (t.kind === 'record') {
      const sheet = t.sheet || t.context?.split(' ／ ').at(-1) || '';
      if (/聯絡人|人員|contact/i.test(sheet)) type = ['user', 'green'];
      else if (/客戶|公司|client/i.test(sheet)) type = ['building', 'purple'];
      else if (/日誌|跟進|會議/.test(sheet)) type = ['calendar', 'cyan'];
    }
    return el('span', 'tile ' + type[1] + (big ? ' big' : ''), ic(type[0], big ? 25 : 19));
  }

  // Read-only presentation. References are never action targets in a quick preview.
  function detailPairs(t, options = {}) {
    const pairs = [],
      parents = new Set(),
      title = (x) => x.title || x;
    const clean = (x) =>
      String(x ?? '')
        .trim()
        .replace(/\n\s*\n+/g, '\n');
    const add = (k, v, field) => {
      const value = clean(v);
      if (value) pairs.push(field?.copy ? [k, value, field] : [k, value]);
    };
    const names = (t.masters || []).map(title);
    if (names.length) {
      add('所屬', names.join('、'));
      for (const s of names) parents.add(clean(s));
      parents.add(clean(names.join('、')));
    }
    const fieldTypes = {
      text: '文字',
      longtext: '多行文字',
      number: '數字',
      date: '日期',
      relation: '關聯',
      select: '選項',
      checkbox: '核取',
      url: '網址',
      email: '電子郵件',
      phone: '電話',
      textarea: '多行文字'
    };
    for (const f of t.fields || []) {
      if (t.kind === 'sheet') add(f.label, fieldTypes[f.value] || f.value);
      else if (f.copy || !parents.has(clean(f.value)) || !/所屬|關聯|相關|客戶|主檔|主表|parent|client/i.test(f.label))
        add(f.label, f.value || (t.hideEmpty === false ? '—' : ''), f);
    }
    if (t.path && (options.includePaths !== false || t.kind === 'path')) add('完整路徑', t.path);
    if (t.kind === 'path') add('引用', t.masterCount + ' 個主檔 · ' + t.recordCount + ' 筆紀錄');
    if (options.includeTags !== false) add('標籤', t.tags?.join('、'));
    if (options.includeNotes !== false && t.notes) add('筆記', t.notes + (t.truncated ? '…（已節錄）' : ''));
    if (t.files?.length)
      add(
        t.kind === 'tag' ? '相關收藏' : '相關位置',
        t.files
          .map((f) => (options.includePaths !== false && f.path) || f.title)
          .filter(Boolean)
          .join('\n')
      );
    if (t.records?.length)
      add(
        t.kind === 'sheet' ? '最近紀錄' : '相關紀錄',
        t.records.map((r) => [r.sheet, r.title].filter(Boolean).join(' · ')).join('\n')
      );
    if (
      (t.files?.length && (t.fileCount || t.favoriteCount) > t.files.length) ||
      (t.records?.length && t.recordCount > t.records.length)
    )
      add('更多', '僅列出部分項目，請至主視窗查看。');
    if (t.updatedAt && !Number.isNaN(Date.parse(t.updatedAt)))
      add('最後修改', new Date(t.updatedAt).toLocaleString('zh-TW', { hour12: false }));
    return pairs;
  }
  function matchLabel(t) {
    if (t.match && t.match !== '直接符合') return t.match;
    if (!t.matchedField) return '';
    if (t.matchedField === '路徑') return '路徑符合';
    return ['標題', '名稱', '收藏名稱'].includes(t.matchedField) ? t.matchedField + '符合' : t.matchedField;
  }
  function shortName(name, max = 36) {
    const text = String(name || '');
    if (text.length <= max) return text;
    const tail = Math.max(12, Math.floor(max * 0.45));
    return text.slice(0, max - tail - 1) + '…' + text.slice(-tail);
  }
  function fileName(name, highlight) {
    const full = String(name || '');
    if (full.length <= 17) return highlight(full);
    const suffix = full.slice(-11);
    return attr(
      el('span', 'fs-filename', el('span', '', highlight(full.slice(0, -11))), el('span', '', highlight(suffix))),
      { title: full }
    );
  }
  function locationInfo(path) {
    const parts = String(path || '')
      .split(/[\\/]/)
      .filter(Boolean);
    return { name: parts.pop() || path, folder: parts.slice(-2).join(' / ') };
  }
  async function copyValue(f) {
    await window.appSearchAPI.copyPath(f.value);
    toast('已複製' + f.label);
  }
  function fieldCopy(f, copy = copyValue) {
    if (!f?.copy) return null;
    const b = icon(
      '複製' + f.label,
      'copy',
      (_, e) => {
        e.stopPropagation();
        return copy(f);
      },
      'flat fs-copy'
    );
    b.addEventListener('dblclick', (e) => e.stopPropagation());
    return b;
  }
  function repeatsPreview(t, text) {
    if (!text) return false;
    const excerpt = text.replace(/^…|…$/g, '').trim().replace(/\s+/gu, ' ');
    return (
      !!excerpt &&
      t.preview?.slice(0, t.lines || 2).some((f) => f.value && f.value.replace(/\s+/gu, ' ').includes(excerpt))
    );
  }
  function previewLines(t, hl, copy = copyValue) {
    if (!t.preview?.length) return null;
    const box = el('div', 'fs-preview');
    for (const f of t.preview.slice(0, t.lines || 2)) {
      const text = attr(el('span', 'fs-value', hl(f.value || '—')), { title: f.value });
      box.append(el('div', 'fs-line', el('span', 'fs-label', f.label), text, fieldCopy(f, copy)));
    }
    return box;
  }
  function mark(text, query, sensitive) {
    const span = el('span'),
      raw = String(text ?? '');
    const parts = [...new Set(query.trim().split(/\s+/).filter(Boolean))].sort((a, b) => b.length - a.length);
    if (!parts.length) {
      span.textContent = raw;
      return span;
    }
    const rx = new RegExp(
      parts.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'),
      sensitive ? 'gu' : 'giu'
    );
    let at = 0;
    for (const m of raw.matchAll(rx)) {
      span.append(document.createTextNode(raw.slice(at, m.index)), el('mark', '', m[0]));
      at = m.index + m[0].length;
    }
    span.append(document.createTextNode(raw.slice(at)));
    return span;
  }
  let anchor;
  function hideMenu(focus = false) {
    const box = $('pop');
    if (box.hidden) return;
    box.hidden = true;
    box.replaceChildren();
    anchor?.setAttribute('aria-expanded', 'false');
    if (focus && anchor?.isConnected) anchor.focus({ preventScroll: true });
    anchor = null;
    $('search-content').append(box);
  }
  function menu(b, title, entries, point) {
    if (anchor === b && !point) {
      hideMenu(true);
      return;
    }
    hideMenu();
    const box = $('pop'),
      r = b.getBoundingClientRect();
    anchor = b;
    b.setAttribute('aria-expanded', 'true');
    ($('search-content').querySelector('dialog[open]') || $('search-content')).append(box);
    if (title) box.append(el('h4', 'cut', title));
    for (const action of entries) {
      if (!action) {
        box.append(el('hr'));
        continue;
      }
      const [text, i, run, chosen] = action;
      const item = btn(
        text,
        i,
        () => {
          hideMenu(true);
          return run();
        },
        'menuitem' + (chosen ? ' chosen' : '')
      );
      if (chosen) item.append(ic('check', 15));
      box.append(attr(item, { role: 'menuitem' }));
    }
    box.hidden = false;
    const x = point?.clientX ?? r.left,
      y =
        point?.clientY ?? (r.bottom + box.offsetHeight > innerHeight - 8 ? r.top - box.offsetHeight - 5 : r.bottom + 5);
    box.style.left = Math.max(8, Math.min(innerWidth - box.offsetWidth - 8, x)) + 'px';
    box.style.top = Math.max(8, Math.min(innerHeight - box.offsetHeight - 8, y)) + 'px';
    box.querySelector('button')?.focus({ preventScroll: true });
  }
  function modal(title, width = 600) {
    hideMenu();
    const d = el('dialog'),
      body = el('div', 'modalBody'),
      foot = el('div', 'modalFoot');
    d.style.setProperty('--dw', width + 'px');
    d.setAttribute('aria-label', title);
    const panel = {
      d,
      body,
      foot,
      cancel: () => d.close(),
      show() {
        $('search-content').append(d);
        d.showModal();
      }
    };
    const close = icon('關閉', 'x', () => panel.cancel());
    d.append(el('div', 'modalHead line', el('h2', '', title), grow(), close), body, foot);
    d.addEventListener('cancel', (e) => {
      e.preventDefault();
      if (!$('pop').hidden) hideMenu(true);
      else panel.cancel();
    });
    d.addEventListener('close', () => {
      if (d.contains($('pop'))) hideMenu();
      if (d.contains($('toast'))) $('search-content').append($('toast'));
      d.remove();
    });
    return panel;
  }
  function bindMenus() {
    const box = $('pop');
    document.addEventListener(
      'pointerdown',
      (e) => {
        if (!box.hidden && !box.contains(e.target) && !anchor?.contains(e.target)) hideMenu();
      },
      true
    );
    box.addEventListener('keydown', (e) => {
      const items = Array.from(box.querySelectorAll('button')),
        index = items.indexOf(document.activeElement);
      if (e.key === 'Tab') {
        hideMenu(true);
        return;
      }
      const next = {
        ArrowDown: (index + 1) % items.length,
        ArrowUp: (index + items.length - 1) % items.length,
        Home: 0,
        End: items.length - 1
      }[e.key];
      if (next == null && e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      if (next != null) items[next].focus();
      else hideMenu(true);
    });
    $('search-content').addEventListener(
      'scroll',
      (e) => {
        if (!box.contains(e.target)) hideMenu();
      },
      true
    );
  }
  const prefName = 'bfs-search-layout-v1';
  function layoutPrefs(key = prefName) {
    let p;
    try {
      p = JSON.parse(localStorage.getItem(key)) || {};
    } catch {
      p = {};
    }
    return {
      side: validWidth(p.side, 192, 340, 224),
      wide: validWidth(p.wide, 320, 640, 380),
      left: p.left !== false,
      pin: p.pin === true,
      mode: p.mode === 'cards' ? 'cards' : 'list',
      density: ['compact', 'standard', 'detail'].includes(p.density) ? p.density : 'standard'
    };
  }
  const validWidth = (n, min, max, initial) =>
    Number.isFinite(n) ? Math.round(Math.min(max, Math.max(min, n))) : initial;
  function saveLayout({ side, wide, left, pin, mode, density }, key = prefName, report = toast) {
    // Explicit allowlist: no query, result, file path, or temporary filter reaches storage.
    try {
      localStorage.setItem(key, JSON.stringify({ side, wide, left, pin, mode, density }));
    } catch {
      report('版面僅於本次使用生效');
    }
  }
  function resizer(
    handle,
    layout,
    key,
    min,
    max,
    initial,
    sign,
    update,
    { persist = saveLayout, step = 10, home = initial } = {}
  ) {
    let drag = null;
    attr(handle, { 'aria-valuemin': min, 'aria-valuemax': max, 'aria-valuenow': layout[key] });
    const adjust = (n, save = true) => {
      layout[key] = validWidth(n, min, max, initial);
      handle.setAttribute('aria-valuenow', layout[key]);
      update();
      if (save) persist(layout);
    };
    handle.addEventListener('keydown', (e) => {
      const next = {
        Home: home,
        End: max,
        ArrowRight: layout[key] + sign * step,
        ArrowLeft: layout[key] - sign * step
      }[e.key];
      if (next !== undefined) {
        e.preventDefault();
        adjust(next);
      }
    });
    handle.addEventListener('dblclick', () => adjust(initial));
    handle.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      handle.focus();
      handle.setPointerCapture(e.pointerId);
      drag = { x: e.clientX, width: layout[key] };
      handle.classList.add('active');
    });
    handle.addEventListener('pointermove', (e) => {
      if (drag) adjust(drag.width + sign * (e.clientX - drag.x), false);
    });
    handle.addEventListener('lostpointercapture', () => {
      drag = null;
      handle.classList.remove('active');
      persist(layout);
    });
  }
  window.searchStudio = Object.freeze({
    $,
    kinds,
    criteria,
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
    tile,
    detailPairs,
    matchLabel,
    shortName,
    fileName,
    locationInfo,
    fieldCopy,
    previewLines,
    repeatsPreview,
    mark,
    menu,
    hideMenu,
    modal,
    bindMenus,
    layoutPrefs,
    saveLayout,
    resizer
  });
})();
