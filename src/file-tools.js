'use strict';
// DS B · presentation and selection scope only. The feature owners keep all IPC tokens.
(() => {
  const $ = (id) => document.getElementById(id),
    root = document.documentElement;
  const icon = (name, n = 16) => window.searchStudio.ic(name, n);
  const el = (type, cls = '', text = '') => {
    const a = document.createElement(type);
    a.className = cls;
    a.textContent = text;
    return a;
  };
  const label = (item, title) => {
    item.title = title;
    item.setAttribute('aria-label', title);
  };
  const on = (id, fn) => $(id).addEventListener('click', fn);
  const click = (id) => () => $(id).click();
  const button = (t, i, fn, cls = '', disabled = false) => {
    const b = el('button', cls);
    b.type = 'button';
    if (i) b.append(icon(i));
    b.append(el('span', '', t));
    b.disabled = disabled;
    b.addEventListener('click', fn);
    return b;
  };
  const fileExt = (p) => {
    let n = p.split(/[\\/]/).pop();
    return n.lastIndexOf('.') > 0 ? n.split('.').pop().toLowerCase() : '';
  };
  const name = (p) => p.split(/[\\/]/).pop() || p;
  const pref = window.studioPages.toolLayoutKey;
  let layout = { density: 'normal', pinned: false, rulesNav: true, editor: true, repairNav: true };
  try {
    const p = JSON.parse(localStorage.getItem(pref));
    if (p) {
      layout.lastTab = p.lastTab === 'rules' ? 'rules' : 'rename';
      if (['normal', 'compact', 'full'].includes(p.density)) layout.density = p.density;
      for (const k of ['pinned', 'rulesNav', 'editor', 'repairNav']) if (typeof p[k] === 'boolean') layout[k] = p[k];
    }
  } catch {}
  let view = '',
    handlers,
    dir = '',
    filter = '',
    links = [],
    linkScope = '',
    activeLink = '',
    linkPreview = false,
    focused = '';
  const compact = () => innerWidth < 1080;
  function updateLayout(save = false) {
    if (save)
      try {
        localStorage.setItem(pref, JSON.stringify(layout));
      } catch {}
    root.dataset.ftDensity = layout.density;
    document.querySelectorAll('.ft-density').forEach((s) => (s.value = layout.density));
    const prefs = window.settingsUI.get(),
      r = view === 'rename',
      g = view === 'rules',
      h = view === 'repair';
    const left = compact()
      ? root.classList.contains('ft-drawer')
      : r
        ? prefs.showSource
        : g
          ? layout.rulesNav
          : layout.repairNav;
    const right = r ? prefs.showRules : g ? layout.editor : h && !$('ft-link-detail').hidden;
    root.classList.toggle('ft-aside', left);
    root.classList.toggle('ft-right', right);
    if (!right) root.classList.remove('ft-max');
    root.classList.toggle('ft-icons', prefs.showFileIcons);
    $('ft-source').hidden = left || view === 'conditions';
    $('ft-detail').hidden = view === 'conditions';
    $('ft-detail').disabled = h && !links.some(linkMatches);
    $('ft-focus').hidden = view === 'conditions';
    $('ft-detail').setAttribute('aria-pressed', String(right));
    $('ft-focus').setAttribute('aria-pressed', String(!left && !right));
    $('ft-pin').setAttribute('aria-pressed', String(layout.pinned));
    $('ft-keep-panel').checked = layout.pinned;
    $('ft-repair-tab').setAttribute('aria-pressed', String(h));
    $('ft-more').setAttribute('aria-label', '更多檔案工具');
    $('file-compare-rules-link').setAttribute('aria-pressed', String(g || view === 'conditions'));
  }
  function navigate(page) {
    view = page;
    root.dataset.ftView = ['rules', 'repair', 'rename', 'conditions'].includes(view) ? view : '';
    closeMenus();
    root.classList.remove('ft-max', 'ft-drawer');
    if (!root.dataset.ftView) return;
    if (page === 'conditions') $('file-compare-rules-link').title = '返回整理預覽';
    else $('file-compare-rules-link').removeAttribute('title');
    $('ft-' + page + '-slot').append($('file-tool-modes'));
    if (page === 'rename') {
      window.desktopAPI
        .get()
        .then((p) => {
          $('ft-verify').replaceChildren(icon('lock'), p.renameVerification === 'full' ? '完整校驗' : '快速校驗');
        })
        .catch(() => {});
    }
    if (page === 'rules') $('rule-editor').open = true;
    const remember = (page === 'rules' || page === 'rename') && layout.lastTab !== page;
    if (remember) layout.lastTab = page;
    updateLayout(remember);
  }
  function side() {
    if (compact()) {
      root.classList.toggle('ft-drawer');
    } else if (view === 'rename') $('btn-toggle-source').click();
    else if (view === 'rules') layout.rulesNav = !layout.rulesNav;
    else layout.repairNav = !layout.repairNav;
    updateLayout(!compact());
  }
  function closeSide() {
    root.classList.remove('ft-drawer');
    updateLayout();
  }
  function detail() {
    if (view === 'rename') $('btn-toggle-rules').click();
    if (view === 'rules') {
      layout.editor = !layout.editor;
      $('rule-editor').open = true;
    }
    if (view === 'repair') {
      if ($('ft-link-detail').hidden) showLink(links.find((x) => x.key === activeLink) || links.find(linkMatches));
      else $('ft-link-detail').hidden = true;
    }
    updateLayout(true);
  }
  function focus() {
    if (view === 'rename') return $('btn-focus-list').click();
    const g = view === 'rules',
      go = !(g ? layout.editor || layout.rulesNav : layout.repairNav || !$('ft-link-detail').hidden);
    if (g) layout.editor = layout.rulesNav = go;
    else {
      layout.repairNav = go;
      $('ft-link-detail').hidden = true;
    }
    closeSide();
    updateLayout(true);
  }
  function closeMenus() {
    for (const a of document.querySelectorAll('.ft-pop:popover-open')) a.hidePopover();
  }
  function place(p, a) {
    const rect = a.getBoundingClientRect(),
      x = Math.min(innerWidth - p.offsetWidth - 10, rect.right - p.offsetWidth),
      h = p.offsetHeight;
    p.style.left = Math.max(8, x) + 'px';
    p.style.top = Math.max(8, rect.bottom + h + 8 < innerHeight ? rect.bottom + 5 : rect.top - h - 5) + 'px';
  }
  function popup(a, items) {
    const p = $('ft-menu');
    closeMenus();
    p.replaceChildren();
    p.dataset.trigger = a.id;
    const split = a.closest('.ft-dual');
    if (split) {
      a.setAttribute('aria-expanded', 'true');
      p.addEventListener('beforetoggle', function reset(e) {
        if (e.newState !== 'closed') return;
        a.setAttribute('aria-expanded', 'false');
        p.removeEventListener('beforetoggle', reset);
      });
    }
    for (const item of items) {
      if (!item) continue;
      if (typeof item === 'string') {
        p.append(el('strong', '', item));
        continue;
      }
      const [t, i, act, off, checked] = item,
        dest = typeof act === 'string' ? $(act) : null;
      p.append(
        button(
          t,
          i,
          () => {
            closeMenus();
            a.focus({ preventScroll: true });
            if (dest) dest.click();
            else act();
          },
          '',
          off || dest?.disabled
        )
      );
      if (typeof checked === 'boolean') p.lastElementChild.setAttribute('aria-pressed', String(checked));
    }
    p.showPopover();
    place(p, a);
    p.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
  }
  function describe(pairs) {
    const dl = el('dl', 'ft-fields');
    for (const [k, v] of pairs) if (v != null && v !== '') dl.append(el('dt', '', k), el('dd', '', v));
    return dl;
  }
  function inspect(t, content, actions = []) {
    const d = $('ft-inspector');
    $('ft-inspect-title').replaceChildren(icon(t === '最近一次操作' ? 'history' : 'file'), t);
    $('ft-inspect-body').replaceChildren(content);
    $('ft-inspect-foot').replaceChildren(
      button(actions.length ? '取消' : '關閉', '', () => d.close(), 'ft-box'),
      ...actions.map(([txt, fn]) =>
        button(
          txt,
          '',
          () => {
            d.close();
            fn();
          },
          'ft-dialog-action'
        )
      )
    );
    if (!d.open) d.showModal();
  }
  function keys() {
    inspect(
      '檔案工具快捷鍵',
      describe([
        ['Ctrl + F', '搜尋目前的清單'],
        ['Ctrl + O', '選取檔案'],
        ['Ctrl + Shift + O', '加入資料夾'],
        ['Ctrl + A', '選取改名清單中符合篩選的項目'],
        ['Ctrl 或 Shift', '加選或選取一段檔案'],
        ['↑ ↓ ／ Space', '移動焦點或切換勾選'],
        ['Enter', '核對檔案或連結'],
        ['Ctrl + Enter', '確認改名'],
        ['Ctrl + Z', '復原上一批'],
        ['Esc', '關閉選單或收合詳情'],
      ])
    );
  }
  function settings(event) {
    if (window.settingsUI.openCategory('workspace') === false) return;
    const verify = event?.currentTarget?.id === 'ft-verify';
    const target = $(verify ? 'settings-rename-verification' : 'ft-list-density');
    window.settingsCenter?.reveal(target);
    target.scrollIntoView({ block: 'center' });
    target.focus({ preventScroll: true });
  }
  async function history() {
    try {
      const batch = await window.renameAPI.history();
      const list = describe(
        batch
          ? [
              ['最近一批', batch.kind === 'move' ? '搬移' : '改名'],
              ['項目數', String(batch.count)],
              ['完成時間', batch.createdAt && new Date(batch.createdAt).toLocaleString()],
              ['校驗', batch.verification === 'fast' ? '快速校驗' : '完整校驗'],
            ]
          : [['復原紀錄', '目前沒有可復原的操作。']]
      );
      list.append(el('p', '', '復原前會重新檢查檔案及原位置。路徑修復的備份請在「資料與備份」查看。'));
      inspect('最近一次操作', list, batch ? [['復原上一批', handlers.undo]] : []);
    } catch (e) {
      handlers.fail('無法載入操作紀錄', e);
    }
  }
  function fileIcon(n) {
    const ext = fileExt(n),
      type =
        {
          pdf: 'pdf',
          doc: 'doc',
          docx: 'doc',
          xls: 'xls',
          xlsx: 'xls',
          ppt: 'ppt',
          pptx: 'ppt',
          jpg: 'img',
          jpeg: 'img',
          png: 'img',
        }[ext] || 'file';
    const i = el('span', 'ft-file');
    i.dataset.kind = type;
    i.setAttribute('aria-hidden', 'true');
    i.append(icon(type === 'pdf' ? 'pdf' : 'file', 20));
    if (['doc', 'xls', 'ppt'].includes(type)) i.append(el('b', '', { doc: 'W', xls: 'X', ppt: 'P' }[type]));
    return i;
  }
  function difference(a, b) {
    const s = el('span', 'ft-diff');
    s.title = b;
    const x = Array.from(a),
      y = Array.from(b);
    let p = 0,
      e = 0;
    while (p < Math.min(x.length, y.length) && x[p] === y[p]) p++;
    while (e < Math.min(x.length, y.length) - p && x.at(-1 - e) === y.at(-1 - e)) e++;
    const changed = y.slice(p, y.length - e).join('');
    s.append(y.slice(0, p).join(''));
    if (changed) s.append(el('mark', '', changed));
    s.append(y.slice(y.length - e).join(''));
    return s;
  }
  function rowAction(r) {
    const a = button(
      '更多檔案操作',
      'more',
      () =>
        popup(a, [
          [
            '檔案詳情',
            'file',
            () =>
              inspect(
                '檔案詳情',
                describe([
                  ['原始路徑', r.source],
                  ['新位置', r.destination],
                  ['狀態', r.message],
                ])
              ),
          ],
          [
            '複製路徑',
            'copy',
            async () => {
              try {
                await navigator.clipboard.writeText(r.source);
                handlers.toast('已複製檔案路徑');
              } catch {
                inspect('完整路徑', describe([['位置', r.source]]));
              }
            },
          ],
          ['搬移此項', 'folder', () => handlers.move([r.source], '單一檔案')],
          ['從清單移除', 'minus', () => handlers.remove(r.source)],
        ]),
      'ft-icon',
      handlers.busy()
    );
    label(a, '更多檔案操作');
    return a;
  }
  function groupActions(move, folder, n, total, toggle) {
    const a = button(
      '資料夾操作',
      'more',
      () =>
        popup(a, [
          ['搬移已選（' + n + '）', 'folder', () => move.click(), move.disabled],
          folder && ['搬移完整來源資料夾', 'folder', () => folder.click(), folder.disabled],
          ['全部展開', 'expand', 'btn-file-groups-expand'],
          ['全部收合', 'minus', 'btn-file-groups-collapse'],
        ]),
      'ft-icon',
      handlers.busy()
    );
    label(a, '資料夾操作');
    return [
      el('small', '', '已選 ' + n + ' / ' + total),
      button(n === total ? '取消全選' : '全選此組', '', toggle, 'ft-group-all', handlers.busy()),
      a,
    ];
  }
  function setFilter(status = '', folder = '', reset = false) {
    filter = status;
    dir = folder;
    $('ft-status').value = filter;
    if (reset) {
      $('search').value = '';
      $('ft-ext').value = '';
    }
    closeSide();
    closeMenus();
    handlers.filter();
  }
  const getFilter = () => ({ status: filter, folder: dir, ext: $('ft-ext').value, search: $('search').value });
  function restoreFilter({ status, folder, ext, search }) {
    filter = status;
    dir = folder;
    $('ft-status').value = filter;
    $('search').value = search;
    if (ext && !Array.from($('ft-ext').options).some((a) => a.value === ext))
      $('ft-ext').add(new Option('.' + ext, ext));
    $('ft-ext').value = ext;
  }
  function matches(r, selected) {
    return (
      (!filter || (filter === 'selected' ? selected : r.status === filter)) &&
      (!dir || r.dir === dir) &&
      (!$('ft-ext').value || fileExt(r.name) === $('ft-ext').value)
    );
  }
  function nav(t, i, n, active, fn, off = false) {
    const b = button(t, i, fn, 'ft-nav', off);
    b.dataset.icon = i;
    b.title = t;
    b.setAttribute('aria-pressed', String(active));
    b.append(el('small', '', String(n)));
    return b;
  }
  function rename({ all, scoped, count, outside, ready, errors, pending, prev, locked }) {
    const folders = new Map(),
      statuses = {};
    for (const f of all) {
      folders.set(f.dir, 1 + (folders.get(f.dir) || 0));
      statuses[f.status] = (statuses[f.status] || 0) + 1;
    }
    const add = (t, i, n, k = '', folder = '') =>
      nav(t, i, n, filter === k && folder === dir, () => setFilter(k, folder, true), locked);
    const list = $('ft-nav'),
      frag = document.createDocumentFragment();
    frag.append(add('全部檔案', 'file', all.length), add('已選取', 'check', count, 'selected'));
    if (folders.size) frag.append(el('h3', '', '來源資料夾'));
    const entries = [...folders];
    for (const [path, n] of entries.slice(0, 30)) {
      let a = add(name(path) || path, 'folder', n, '', path);
      a.title = path;
      frag.append(a);
    }
    if (entries.length > 30)
      frag.append(
        button('全部資料夾（' + entries.length + '）', 'folder', () => {
          const all = el('div');
          for (const [path, n] of entries)
            all.append(
              nav(path, 'folder', n, path === dir, () => {
                $('ft-inspector').close();
                setFilter('', path, true);
              })
            );
          inspect('來源資料夾', all);
        })
      );
    frag.append(
      el('h3', '', '處理狀態'),
      add('可改名', 'check', statuses.ready || 0, 'ready'),
      add('衝突與錯誤', 'warn', statuses.error || 0, 'error'),
      add('無變更', 'minus', statuses.same || 0, 'same')
    );
    list.replaceChildren(frag);
    $('ft-count').textContent = scoped.length;
    const criteria = [filter && $('ft-status').selectedOptions[0]?.textContent, dir, $('ft-ext').value].filter(Boolean);
    $('ft-filter-btn').setAttribute('aria-pressed', String(!!criteria.length));
    $('ft-filter-btn').title = criteria.length ? '已套用篩選 · ' + criteria.join(' · ') : '篩選';
    $('ft-filter-count').hidden = !criteria.length;
    $('ft-filter-count').textContent = String(criteria.length);
    $('ft-files-summary').textContent =
      '顯示 ' +
      scoped.length +
      ' / ' +
      all.length +
      ' 項 · 已選 ' +
      count +
      ' 項' +
      (outside ? '（篩選外 ' + outside + ' 項）' : '');
    $('ft-show-all').hidden = !criteria.length && !$('search').value;
    $('ft-manage').disabled = locked || !all.length;
    $('ft-add-options').disabled = locked;
    $('ft-manage').title = all.length ? '管理本次清單的來源與勾選' : '加入檔案後可管理來源';
    $('ft-previous').hidden = !prev;
    $('ft-received').textContent = prev ? ' · 目前清單 ' + all.length + ' 項' : '';
    $('ft-hidden').hidden = !outside;
    $('ft-hidden').querySelector('span').textContent = '篩選外仍有 ' + outside + ' 項已勾選';
    $('ft-block').hidden = !errors || pending;
    $('ft-only').disabled = locked;
    $('ft-send').disabled = !count || locked;
    $('ft-conflicts').textContent = errors + ' 衝突';
    $('ft-conflicts').classList.toggle('ft-bad', errors > 0);
    $('btn-run').replaceChildren(pending ? '預覽中…' : '執行改名' + (ready ? '（' + ready + '）' : ''), icon('next'));
    $('file-mode-move').title = '搬移已選檔案或另選完整資料夾';
    $('file-mode-move').replaceChildren(icon('folder'), '搬移', icon('down', 13));
    $('ft-sample').replaceChildren();
    const f = all.find((a) => a.source === focused && a.status !== 'off') || all.find((a) => a.status !== 'off');
    $('ft-sample').append(el('strong', '', '即時預覽'));
    if (!pending && f) {
      $('ft-sample').append(
        el('span', '', f.name),
        f.status === 'error' ? el('span', 'ft-bad', f.message) : difference(f.name, f.targetName)
      );
    } else $('ft-sample').append(el('span', '', pending ? '正在核對新檔名…' : '請先勾選要處理的檔案。'));
    updateLayout();
  }

  const scopes = { favorite: '收藏與標籤', link: '紀錄檔案連結', field: '獨立路徑欄位' };
  function linkMatches(r) {
    const q = $('ft-repair-search').value.trim().toLowerCase();
    return (
      (!linkScope ||
        linkScope === r.scope ||
        linkScope === (r.ready ? 'ready' : 'error') ||
        (linkScope === 'selected' && r.check.checked)) &&
      (!q || [r.label, r.source, r.destination, r.error].some((v) => v?.toLowerCase().includes(q)))
    );
  }
  function showLink(r) {
    if (!r) return;
    activeLink = r.key;
    $('ft-link-detail').hidden = false;
    $('ft-link-info').replaceChildren(
      describe([
        ['連結', r.label],
        ['來源', scopes[r.scope]],
        ['舊位置', r.source],
        ['新位置', r.destination],
        ['狀態', r.ready ? '可修復' : r.error],
      ])
    );
    for (const row of links) row.item.classList.toggle('ft-current', row === r);
    updateLayout();
  }
  function linkFilter(k) {
    linkScope = k;
    closeSide();
    paintLinks();
  }
  function linkOptions() {
    return [
      ['全部連結', 'link', ''],
      ['已選取', 'check', 'selected'],
      ['收藏與標籤', 'star', 'favorite'],
      ['紀錄檔案連結', 'link', 'link'],
      ['獨立路徑欄位', 'sheet', 'field'],
      ['可修復', 'check', 'ready'],
      ['無法修復', 'warn', 'error'],
    ];
  }
  function paintLinks() {
    if (!handlers) return;
    const ok = links.filter((r) => r.ready),
      selected = ok.filter((r) => r.check.checked);
    const visible = links.filter(linkMatches),
      checkable = visible.filter((r) => r.ready),
      n = checkable.filter((r) => r.check.checked).length;
    const all = $('ft-repair-all');
    all.disabled = !checkable.length || handlers.busy();
    all.checked = n > 0 && n === checkable.length;
    all.indeterminate = n > 0 && n < checkable.length;
    for (const row of links) row.item.hidden = !linkMatches(row);
    const active = visible.find((r) => r.key === activeLink);
    if (!active && !$('ft-link-detail').hidden) {
      if (visible.length) showLink(visible[0]);
      else {
        $('ft-link-detail').hidden = true;
        updateLayout();
      }
    }
    $('ft-repair-count').textContent = visible.length;
    $('ft-repair-selected').textContent = linkPreview
      ? selected.length + ' 已選' + (n < selected.length ? ' · 篩選外 ' + (selected.length - n) + ' 項' : '')
      : '';
    $('ft-summary').replaceChildren(
      icon('shield'),
      linkPreview
        ? '命中 ' + links.length + ' 項 · 可修復 ' + ok.length + ' 項 · 無法修復 ' + (links.length - ok.length) + ' 項'
        : '只改連結，原始檔案留在原處。'
    );
    $('ft-repair-empty').hidden = !!visible.length;
    $('ft-repair-empty').querySelector('strong').textContent = linkPreview ? '沒有符合條件的連結' : '先預覽路徑變更';
    $('ft-repair-empty').querySelector('span').textContent = linkPreview
      ? '請核對舊根路徑或清除篩選。'
      : '輸入舊位置和新位置，再勾選要修復的連結。';
    $('repair-apply').hidden = !linkPreview;
    $('ft-repair-start').hidden = linkPreview;
    $('ft-recheck').hidden = !linkPreview;
    const navRoot = $('ft-repair-nav');
    navRoot.replaceChildren();
    for (const [t, i, k] of linkOptions()) {
      if (k === 'favorite' || k === 'ready') navRoot.append(el('h3', '', k === 'favorite' ? '來源類型' : '檢查結果'));
      const count = !k
        ? links.length
        : k === 'selected'
          ? selected.length
          : k === 'ready'
            ? ok.length
            : k === 'error'
              ? links.length - ok.length
              : links.filter((r) => r.scope === k).length;
      navRoot.append(nav(t, i, count, linkScope === k, () => linkFilter(k), handlers.busy()));
    }
    navRoot.append(button('修復前備份', 'history', click('ft-backups'), 'ft-nav', handlers.busy()));
    $('ft-detail').disabled = view === 'repair' && !visible.length;
  }
  function repair(rows) {
    activeLink = '';
    linkScope = '';
    $('ft-repair-search').value = '';
    $('ft-link-detail').hidden = true;
    linkPreview = !!rows;
    if (view === 'repair') updateLayout();
    const list = $('repair-list');
    list.replaceChildren();
    const frag = document.createDocumentFragment();
    links = (rows || []).map((r) => {
      const item = el('div', 'ft-link'),
        check = el('input');
      check.type = 'checkbox';
      check.checked = false;
      check.disabled = !r.ready;
      check.dataset.key = r.key;
      label(check, '修復 ' + r.label);
      const data = { ...r, check, item },
        source = el('span'),
        paths = el('span');
      source.append(el('strong', '', r.label), el('small', '', scopes[r.scope] || '位置'));
      paths.append(el('small', '', r.source), el('span', '', r.destination));
      paths.title = r.source + '\n→ ' + r.destination;
      const status = el('span', 'ft-badge ' + (r.ready ? '' : 'ft-bad'), r.ready ? '可修復' : '無法修復');
      if (r.error) {
        status.title = r.error;
        paths.append(el('small', 'ft-bad', r.error));
      }
      const detail = button('核對路徑', 'next', () => showLink(data), 'ft-icon');
      label(detail, '核對 ' + r.label);
      item.append(check, source, paths, status, detail);
      item.tabIndex = 0;
      item.addEventListener('click', (e) => {
        if (!e.target.closest('input,button')) showLink(data);
      });
      item.addEventListener('keydown', (e) => {
        if (e.target !== item) return;
        if (e.key === 'Enter') showLink(data);
        if (e.key === ' ') {
          e.preventDefault();
          check.click();
        }
      });
      frag.append(item);
      return data;
    });
    list.append(frag);
    paintLinks();
  }
  function ruleState({ rows, selected, sourceCount, draft, dirty, busy }) {
    const scope = $('ft-rule-nav'),
      select = $('rule-result-filter');
    if (scope) {
      const choose = (k) => {
        select.value = k;
        select.dispatchEvent(new Event('change'));
        closeSide();
      };
      const matches = rows?.filter((r) => r.matched).length || 0,
        errors = rows?.filter((r) => r.error).length || 0;
      scope.replaceChildren(el('h3', '', '整理來源'));
      for (const [t, i, k, n] of [
        [rows ? '全部檔案' : '來源位置', rows ? 'file' : 'folder', 'all', rows?.length ?? sourceCount],
        ['已選取', 'check', 'selected', selected],
        ['符合規則', 'check', 'matched', matches],
        ['未符合', 'minus', 'unmatched', (rows?.length || 0) - matches - errors],
        ['無法處理', 'warn', 'error', errors],
      ]) {
        if (k === 'matched') scope.append(el('h3', '', '比對結果'));
        const active = select.value === k;
        const entry = nav(t, i, n, active, () => choose(k), busy);
        if (active) entry.lastElementChild.before(icon('check', 14));
        scope.append(entry);
      }
      scope.append(button('帶入改名已選項目', 'next', handlers.send, 'ft-nav', busy || !handlers.chosen().length));
    }
    $('ft-rule-count').textContent = rows?.length || 0;
    $('ft-rule-selected').textContent = selected + ' 已選';
    $('ft-rule-name').textContent = (draft?.name || '新規則') + ' · ' + sourceCount + ' 個來源位置';
    $('ft-rule-empty').hidden = !!rows;
    $('ft-rule-empty').querySelector('strong').textContent = dirty
      ? '規則已有變更'
      : !sourceCount
        ? '加入檔案，開始整理'
        : !draft
          ? '建立第一條整理規則'
          : '預覽整理建議';
    const btn = $('ft-rule-empty-btn');
    btn.replaceChildren(
      icon(!sourceCount ? 'plus' : dirty ? 'check' : !draft ? 'edit' : 'view'),
      !sourceCount ? '加入來源' : dirty ? '儲存並預覽' : !draft ? '設定規則' : '預覽整理建議'
    );
    btn.disabled = busy;
    $('ft-rule-save').disabled = busy;
    $('ft-rule-save').replaceChildren(icon('check'), sourceCount ? '儲存並預覽' : '儲存規則');
    $('ft-rule-reset').disabled = busy;
    $('ft-rule-empty').querySelector('span').textContent = dirty
      ? '請先儲存規則，然後核對要交給改名或搬移的項目。'
      : '檔案可直接拖入。加入資料夾時只檢查第一層檔案。';
    $('rule-preview').replaceChildren(icon('refresh'), rows ? '重新預覽' : '預覽建議');
    $('ft-rule-files').disabled = busy;
    $('ft-rule-choices').disabled = busy;
    $('rule-result-query').disabled = busy;
    $('rule-result-filter').disabled = busy;
  }
  function rulesPanel() {
    layout.editor = true;
    $('rule-editor').open = true;
    closeSide();
    updateLayout(true);
  }
  function delivery({ paths, prefix, outside, count }, confirm) {
    const body = el('div');
    body.append(
      el('p', '', '將 ' + paths.length + ' 個已選檔案帶入改名預覽。原有 ' + count + ' 項清單及命名草稿會暫時保留。')
    );
    if (outside) body.append(el('p', 'ft-bad', '其中 ' + outside + ' 項在篩選結果以外。'));
    body.append(el('p', '', '只套用前綴「' + prefix + '」。這一步不會改動檔案。'));
    const list = el('div', 'ft-plan');
    for (const p of paths) {
      const row = el('div');
      row.append(el('span', '', p), icon('next'), difference(name(p), prefix + name(p)));
      list.append(row);
    }
    body.append(list);
    inspect('交給批次改名', body, [['帶入改名預覽', confirm]]);
  }
  function linkSelection() {
    const visible = links.filter(linkMatches);
    return visible.filter((r) => r.ready);
  }
  function bindRepair() {
    on('ft-repair-all', () => {
      for (const r of linkSelection()) r.check.checked = $('ft-repair-all').checked;
      $('repair-list').dispatchEvent(new Event('change'));
    });
    on('ft-repair-filter', (e) =>
      popup(e.currentTarget, [
        ...linkOptions().map(([t, i, k]) => [t, k === linkScope ? 'check' : i, () => linkFilter(k)]),
        [
          '清除篩選',
          'refresh',
          () => {
            $('ft-repair-search').value = '';
            linkFilter('');
          },
        ],
      ])
    );
    on('ft-repair-menu', (e) =>
      popup(e.currentTarget, [
        ['全選可修復的連結', 'check', 'repair-select'],
        ['取消所有勾選', 'x', 'repair-deselect'],
        [
          '只選篩選結果',
          'filter',
          () => {
            const chosen = new Set(linkSelection());
            for (const r of links) r.check.checked = chosen.has(r);
            $('repair-list').dispatchEvent(new Event('change'));
          },
          !linkSelection().length,
        ],
        ['修復前備份', 'history', 'ft-backups'],
      ])
    );
    on('ft-pick', (e) =>
      popup(e.currentTarget, [
        ['選擇舊根路徑', 'folder', 'repair-folder-from'],
        ['選擇新根路徑', 'folder', 'repair-folder'],
        ['從應用程式選取舊位置', 'link', 'repair-find-from'],
        ['從應用程式選取新位置', 'link', 'repair-find-to'],
      ])
    );
    on('ft-hide-repair', side);
    on('ft-example', () => {
      const info = $('ft-example-body').cloneNode(true);
      info.hidden = false;
      info.removeAttribute('id');
      inspect('批次修復路徑', info);
    });
    on('ft-link-close', detail);
    on('ft-backups', () => window.productivityUI.openSection('backup'));
    $('ft-repair-search').addEventListener('input', paintLinks);
    on('ft-repair-cancel', () => {
      if (linkPreview) handlers.cancelRepair();
      else window.favoritesUI.show('rename');
    });
    $('repair-swap').replaceChildren(icon('refresh'));
    label($('repair-swap'), '交換新舊路徑');
  }
  function bindRules() {
    const source = () => {
      $('rule-source-list').open = true;
      $('ft-sources').showModal();
    };
    on('ft-rule-files', click('rule-add-files'));
    on('ft-rule-manage', source);
    on('ft-rule-choices', (e) =>
      popup(e.currentTarget, [
        '本機來源',
        ['選取檔案', 'file', 'rule-add-files'],
        ['加入資料夾', 'folder', 'rule-add-folders'],
        '其他來源',
        [
          '從 Everything 搜尋',
          'search',
          () => {
            $('rule-everything').open = true;
            source();
          },
        ],
        ['帶入改名已選項目', 'check', handlers.send, !handlers.chosen().length],
        ['管理來源', 'list', source],
      ])
    );
    on('ft-rule-order', (e) =>
      popup(e.currentTarget, [
        ['依來源檔名', 'file', () => handlers.order('name')],
        ['依建議位置', 'folder', () => handlers.order('destination')],
        ['依比對狀態', 'filter', () => handlers.order('status')],
        ['原始順序', 'refresh', () => handlers.order('')],
      ])
    );
    on('ft-source-close', () => $('ft-sources').close());
    on('ft-sources-done', () => $('ft-sources').close());
    on('ft-compare', () => window.productivityUI.openSection('conditions'));
    on('ft-rule-max', () => root.classList.toggle('ft-max'));
    on('ft-rule-close', detail);
    on('ft-rule-list', (e) =>
      popup(e.currentTarget, [
        ['只選篩選結果', 'check', 'rule-select-filtered'],
        ['取消所有勾選', 'x', 'rule-clear-selection'],
        ['管理來源', 'folder', source],
        ['清空來源', 'trash', 'rule-clear-sources'],
        ['比對與衝突', 'branch', 'ft-compare'],
      ])
    );
    on('ft-rule-empty-btn', () => {
      if (!window.productivityUI.ruleSources().paths.length) return source();
      if ($('rule-form').dataset.dirty === 'true') {
        rulesPanel();
        return $('rule-form').requestSubmit();
      }
      if (!$('rule-id').value) {
        rulesPanel();
        $('rule-name').focus();
      } else $('rule-preview').click();
    });
    on('ft-rule-reset', handlers.resetRule);
    $('rule-form').addEventListener('invalid', rulesPanel, true);
    $('rule-result-query').addEventListener('input', () => {
      if ($('rule-result-table').hidden && !$('ft-rule-empty').hidden)
        $('ft-rule-empty').querySelector('span').textContent = '加入來源並預覽後，即可搜尋預覽結果。';
    });
    for (const [key, i] of [
      ['rule-duplicate', 'copy'],
      ['rule-delete', 'trash'],
    ]) {
      const a = $(key);
      label(a, a.textContent);
      a.replaceChildren(icon(i));
      a.classList.add('ft-icon');
    }
    const master = document.querySelector('#productivity-rules .tool-master');
    const roll = el('div', 'ft-roll'),
      scope = el('div');
    scope.id = 'ft-rule-nav';
    roll.append($('rule-list'), scope);
    const query = $('rules-master-query');
    const holder = el('label', 'ft-rule-search');
    query.before(holder);
    holder.append(icon('search'), query);
    master.append(roll);
    master.classList.add('ft', 'ft-side');
    master.append(document.querySelector('#source-panel .ft-links').cloneNode(true));
    const hide = button('收合清單', 'left', side, 'ft-icon');
    label(hide, '收合清單');
    master.querySelector('.tool-master-header').append(hide);
    $('rule-new').replaceChildren(icon('plus'));
    label($('rule-new'), '新增規則');
    on('rule-new', rulesPanel);
    $('rule-list').addEventListener('click', (e) => {
      if (e.target.closest('button')) rulesPanel();
    });
    $('rule-editor').open = true;
    const sizeGrip = el('div', 'ft-rule-split');
    sizeGrip.tabIndex = 0;
    sizeGrip.setAttribute('role', 'separator');
    sizeGrip.setAttribute('aria-orientation', 'vertical');
    label(sizeGrip, '整理規則面板寬度');
    $('rule-editor').parentElement.before(sizeGrip);
    const sync = () => sizeGrip.setAttribute('aria-valuenow', window.settingsUI.get().rulesWidth);
    sizeGrip.setAttribute('aria-valuemin', '280');
    sizeGrip.setAttribute('aria-valuemax', '720');
    sync();
    const save = (w) => {
      window.settingsUI.update({ rulesWidth: String(Math.max(280, Math.min(720, Math.round(w)))) });
      sync();
    };
    let start;
    sizeGrip.onpointerdown = (e) => {
      if (e.button) return;
      start = e.clientX + $('rule-editor').parentElement.offsetWidth;
      sizeGrip.setPointerCapture(e.pointerId);
    };
    sizeGrip.onpointermove = (e) => {
      if (start != null)
        root.style.setProperty('--rules-width', Math.max(280, Math.min(720, start - e.clientX)) + 'px');
    };
    sizeGrip.onlostpointercapture = (e) => {
      if (start != null) {
        start = null;
        save(parseFloat(root.style.getPropertyValue('--rules-width')));
      }
    };
    sizeGrip.ondblclick = () => save(420);
    sizeGrip.onkeydown = (e) => {
      if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        save(Number(window.settingsUI.get().rulesWidth) + (e.key === 'ArrowLeft' ? 12 : -12));
      }
    };
  }

  function bindRename() {
    on('ft-max', () => root.classList.toggle('ft-max'));
    on('ft-pin', () => {
      layout.pinned = !layout.pinned;
      updateLayout(true);
      handlers.toast(layout.pinned ? '已固定命名規則，Esc 不會收合' : '已取消固定');
    });
    on('ft-revert', handlers.revert);
    on('ft-manage', () => {
      closeSide();
      $('ft-files').showModal();
    });
    for (const id of ['ft-files-x', 'ft-files-done']) on(id, () => $('ft-files').close());
    on('ft-show-all', () => {
      setFilter('', '', true);
      $('ft-files-done').focus();
    });
    on('ft-confirm-x', click('btn-cancel'));
    on('ft-move-x', click('btn-move-cancel'));
    for (const id of ['ft-add-options', 'ft-rule-choices']) {
      const a = $(id);
      a.setAttribute('aria-expanded', 'false');
      a.setAttribute('aria-controls', 'ft-menu');
      a.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          a.click();
        }
      });
    }
    on('ft-no-sort', () => {
      closeMenus();
      handlers.unsort();
    });
    on('ft-send', handlers.send);
    on('ft-errors', () => setFilter('error', '', true));
    on('ft-only', handlers.only);
    on('ft-unfilter', () => setFilter('', '', true));
    on('ft-filter-btn', () => {
      const s = $('ft-ext'),
        old = s.value;
      s.replaceChildren(new Option('全部類型', ''));
      const suffixes = [...new Set(handlers.files().map(fileExt).concat(old))].filter(Boolean).sort();
      for (const ext of suffixes) s.add(new Option('.' + ext, ext));
      s.value = old;
    });
    for (const [id, t] of [
      ['ft-filter', 'ft-filter-btn'],
      ['ft-order', 'ft-order-btn'],
    ])
      $(id).addEventListener('toggle', () => {
        if ($(id).matches(':popover-open')) place($(id), $(t));
      });
    $('ft-status').onchange = () => setFilter($('ft-status').value, dir);
    $('ft-ext').onchange = () => setFilter(filter, dir);
    on('ft-add-options', (e) =>
      popup(e.currentTarget, [
        '本機來源',
        ['選取檔案', 'file', 'btn-add-files'],
        ['讀取資料夾', 'folder', 'btn-add-folder'],
        '已登記來源',
        ['我的收藏', 'star', () => window.favoritesUI.show('favorites')],
        ['Everything 追蹤', 'search', () => window.favoritesUI.show('tracking')],
        ['資料工作區', 'ws', () => window.favoritesUI.show('notes')],
        !$('btn-everything-rename').hidden && '搜尋來源',
        !$('btn-everything-rename').hidden && ['Everything 搜尋', 'search', 'btn-everything-rename'],
        '讀取選項',
        ['包含子資料夾', $('recursive').checked ? 'check' : 'folder', 'recursive', false, $('recursive').checked],
      ])
    );
    on('file-mode-move', (e) =>
      popup(e.currentTarget, [
        ['搬移已選檔案（' + handlers.chosen().length + '）', 'file', 'btn-move-selected'],
        ['另選完整資料夾搬移', 'folder', 'btn-move-folders'],
        ['最近一次操作', 'history', history],
      ])
    );
    on('ft-list-options', (e) =>
      popup(e.currentTarget, [
        '選取範圍 · 包含跨頁項目',
        ['只選篩選結果', 'check', handlers.only, !handlers.files().length],
        ['反選篩選結果', 'refresh', handlers.invert],
        ['全選篩選結果', 'all', 'btn-select-all'],
        ['取消勾選篩選結果', 'minus', 'btn-select-none'],
        ['取消全部勾選', 'x', handlers.none],
        ['帶入整理規則', 'list', 'ft-send'],
        ['收藏已選項目', 'star', 'btn-favorite-selected'],
        ['匯出預覽 CSV', 'external', 'btn-export'],
        ['全部展開', 'expand', 'btn-file-groups-expand'],
        ['全部收合', 'minus', 'btn-file-groups-collapse'],
        ['管理來源', 'folder', 'ft-manage'],
        ['清空來源清單', 'trash', 'btn-clear'],
      ])
    );
    const block = $('rule-name-template').closest('.rule-group');
    const help = el('details', 'ft-date');
    help.append(
      el('summary', '', '日期與代碼說明'),
      block.querySelector('.field-duo'),
      block.querySelector('.rule-hint')
    );
    block.append(help);
    block.querySelector('.group-title').append(button('套用範本', 'preset', click('rule-tab-presets')));
    on('ft-more-tokens', (e) => {
      const x = e.currentTarget;
      x.setAttribute('aria-expanded', String(x.parentElement.classList.toggle('ft-show-tokens')));
    });
    for (const btn of block.querySelectorAll('[data-token]')) {
      btn.title = btn.textContent;
      btn.textContent = '{' + btn.dataset.token + '}';
    }
    $('btn-close-source').replaceChildren(icon('left'));
    $('btn-close-rules').replaceChildren(icon('x'));
    $('btn-close-source').addEventListener(
      'click',
      (e) => {
        if (compact()) {
          e.stopImmediatePropagation();
          closeSide();
        }
      },
      true
    );
    $('btn-reset').prepend(icon('refresh', 14));
  }
  function keyboard(e) {
    if (!root.dataset.ftView || e.defaultPrevented || e.isComposing || document.querySelector('dialog[open]')) return;
    const p = document.querySelector('.ft-pop:popover-open');
    const k = e.key,
      ctrl = e.ctrlKey || e.metaKey;
    if (p) {
      if (k === 'Escape') {
        e.preventDefault();
        const trigger = p.id === 'ft-menu' ? p.dataset.trigger : p.id + '-btn';
        closeMenus();
        $(trigger)?.focus({ preventScroll: true });
      }
      if (p.id === 'ft-menu' && ['ArrowDown', 'ArrowUp'].includes(k)) {
        e.preventDefault();
        const all = Array.from(p.querySelectorAll('button:not(:disabled)'));
        all[(all.indexOf(e.target) + (k === 'ArrowDown' ? 1 : -1) + all.length) % all.length]?.focus();
      }
      return;
    }
    if (ctrl && k.toLowerCase() === 'f' && view !== 'conditions') {
      e.preventDefault();
      const s = $({ rename: 'search', rules: 'rule-result-query', repair: 'ft-repair-search' }[view]);
      s.focus();
      s.select();
      return;
    }
    if (e.altKey || e.isComposing) return;
    if (ctrl && view === 'rules' && k.toLowerCase() === 'o') {
      e.preventDefault();
      $(e.shiftKey ? 'rule-add-folders' : 'rule-add-files').click();
      return;
    }
    if (k === 'Escape') {
      if (root.classList.contains('ft-max')) root.classList.remove('ft-max');
      else if (root.classList.contains('ft-drawer')) closeSide();
      else if (e.target.type === 'search' && e.target.value) return;
      else if (root.classList.contains('ft-right') && (view !== 'rename' || !layout.pinned)) detail();
      return;
    }
    if (e.target.closest('button,select,textarea,input:not([type=checkbox])')) return;
    if (view === 'rename' && ctrl && k.toLowerCase() === 'a' && !e.target.closest('#rules-panel,[aria-selected]')) {
      e.preventDefault();
      $('btn-select-all').click();
      return;
    }
    const row = e.target.closest('#preview-body tr[aria-selected], #rule-results tr, .ft-link');
    if (!row) return;

    if (k === 'Enter' && view === 'rules') {
      e.preventDefault();
      row.querySelector('button')?.click();
    }
    if (['ArrowDown', 'ArrowUp'].includes(k)) {
      const rows = Array.from(row.parentElement.children).filter((n) => n.tabIndex === 0 && !n.hidden);
      const next = rows[rows.indexOf(row) + (k === 'ArrowDown' ? 1 : -1)];
      e.preventDefault();
      next?.focus();
    }
  }
  function renamePlan(rows) {
    const folders = new Map();
    for (const r of rows) {
      if (!folders.has(r.dir)) folders.set(r.dir, []);
      folders.get(r.dir).push(r);
    }
    const fragment = document.createDocumentFragment();
    for (const [folder, items] of folders) {
      const group = el('section', 'ft-folder-plan');
      const head = el('h3');
      const path = el('span', '', folder || '根目錄');
      path.title = folder;
      head.append(icon('folder'), path, el('small', '', items.length + ' 項'));
      const table = el('table');
      table.setAttribute('aria-label', folder || '檔名變更');
      const labels = table.createTHead().insertRow();
      labels.append(el('th', '', '原始檔名'), el('th', '', ''), el('th', '', '新檔名'));
      const body = table.createTBody();
      for (const r of items) {
        const row = body.insertRow();
        const original = row.insertCell();
        original.textContent = r.name;
        original.title = r.source;
        row.insertCell().append(icon('next', 14));
        const next = row.insertCell();
        next.title = r.destination || r.targetName;
        next.append(difference(r.name, r.targetName));
      }
      group.append(head, table);
      fragment.append(group);
    }
    $('ft-plan').replaceChildren(fragment);
    $('ft-plan').hidden = false;
  }
  function movePlan(rows) {
    const list = $('move-preview-list');
    list.classList.add('ft-plan');
    const fragment = document.createDocumentFragment();
    for (const { source, destination, kind } of rows) {
      const row = el('div');
      row.setAttribute('role', 'listitem');
      const from = el('span', '', (kind === 'folder' ? '資料夾 · ' : '') + source),
        to = el('strong', '', destination);
      from.title = source;
      to.title = destination;
      row.append(from, icon('next'), to);
      fragment.append(row);
    }
    list.replaceChildren(fragment);
  }
  function init(config) {
    handlers = config;
    document.querySelectorAll('[data-ft-icon]').forEach((a) => {
      if (a.dataset.ftIcon) a.prepend(icon(a.dataset.ftIcon, a.classList.contains('ft-empty') ? 26 : 16));
    });
    bindRename();
    bindRules();
    bindRepair();
    $('ft-keep-panel').addEventListener('change', (e) => {
      layout.pinned = e.target.checked;
      updateLayout(true);
    });
    on('ft-source', side);
    on('ft-focus', focus);
    on('ft-detail', detail);
    on('ft-inspect-close', () => $('ft-inspector').close());
    on('ft-history', history);
    on('ft-repair-tab', () => window.productivityUI.openSection('repair'));
    on('ft-more', (e) =>
      popup(e.currentTarget, [
        view !== 'repair' && ['批次修復路徑', 'link', 'ft-repair-tab'],
        ['最近一次操作', 'history', history],
        view === 'rename' && ['副檔名整理', 'file', 'btn-extension'],
        view === 'rename' && ['匯出預覽 CSV', 'external', 'btn-export'],
        view === 'rename' && ['儲存為範本', 'preset', 'btn-save-preset'],
        view === 'rules' && ['新增規則', 'plus', 'rule-new'],
        view === 'rules' && ['比對與衝突', 'branch', 'ft-compare'],
        view === 'conditions' && ['返回整理規則', 'back', 'file-compare-rules-link'],
        view === 'repair' && ['檢視修復前備份', 'history', 'ft-backups'],
        view !== 'rename' && ['重新整理', 'refresh', 'productivity-refresh'],
        ['檔案工具設定', 'settings', settings],
        ['鍵盤快捷鍵', 'key', keys],
      ])
    );
    for (const a of document.querySelectorAll('[data-ft-action]'))
      a.addEventListener('click', a.dataset.ftAction === 'keys' ? keys : settings);
    for (const s of document.querySelectorAll('.ft-density'))
      s.onchange = () => {
        layout.density = s.value;
        updateLayout(true);
      };
    document.addEventListener('keydown', keyboard, true);
    window.addEventListener('resize', () => {
      closeMenus();
      if (root.dataset.ftView) closeSide();
    });
    repair(null);
    updateLayout();
  }
  window.fileTools = Object.freeze({
    init,
    resetPreferences() {
      layout.density = 'normal';
      layout.pinned = false;
      updateLayout(true);
    },
    preferredPage: () => (layout.lastTab === 'rules' ? 'rules' : 'rename'),
    movePlan,
    renamePlan,
    currentFile: () => focused,
    navigate,
    updateLayout,
    rename,
    repair,
    paintLinks,
    ruleState,
    rulesPanel,
    delivery,
    rowAction,
    groupActions,
    fileIcon,
    difference,
    getFilter,
    restoreFilter,
    matches,
    inspect,
    describe,
    focusFile: (p) => {
      focused = p;
    },
  });
})();
