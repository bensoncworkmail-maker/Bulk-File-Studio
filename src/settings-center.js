'use strict';
// The catalog and the owners of the original controls remain the sources of truth.
(() => {
  const $ = (id) => document.getElementById(id);
  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }
  const paths = {
    db: 'M4 6a8 3.5 0 1 0 16 0 8 3.5 0 1 0-16 0 M4 6v12a8 3.5 0 0 0 16 0V6M4 12a8 3.5 0 0 0 16 0',
    pen: 'M4 16 16 4l4 4L8 20l-5 1zM14 6l4 4',
    share: 'M3 7h17l-4-4M21 17H4l4 4',
    panel: 'M3 4h18v16H3zM15 4v16M7 9l3 3-3 3',
    upload: 'M12 15V3m-5 5 5-5 5 5M4 14v6h16v-6',
    download: 'M12 3v12m-5-5 5 5 5-5M4 14v6h16v-6',
    palette: 'M12 3a9 9 0 1 0 0 18c4 0 0-6 4-6h2c6 0 3-12-6-12zm-5 9h.3M9 8h.3M14 7h.3M17 10h.3',
  };
  function icon(name, size = 17) {
    if (!paths[name]) return window.searchStudio.ic(name, size);
    const ns = 'http://www.w3.org/2000/svg',
      svg = document.createElementNS(ns, 'svg'),
      path = document.createElementNS(ns, 'path');
    for (const [k, v] of Object.entries({
      viewBox: '0 0 24 24',
      width: size,
      height: size,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': 1.7,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': true,
    }))
      svg.setAttribute(k, v);
    path.setAttribute('d', paths[name]);
    svg.append(path);
    return svg;
  }
  function btn(label, name, click, cls = 'sc-line') {
    const b = el('button', cls);
    b.type = 'button';
    b.title = label;
    b.setAttribute('aria-label', label);
    if (name) b.append(icon(name));
    if (!cls.includes('sc-icon')) b.append(document.createTextNode(label));
    if (click) b.addEventListener('click', click);
    return b;
  }
  function menu(anchor, items) {
    const box = el('div', 'sc-menu');
    box.popover = 'auto';
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', anchor.title || anchor.textContent);
    for (const [title, ic, act, selected, disabled] of items) {
      const b = btn(
        title,
        ic,
        () => {
          box.hidePopover();
          act();
        },
        'sc-plain'
      );
      b.disabled = !!disabled;
      if (selected !== undefined) {
        b.setAttribute('aria-pressed', String(selected));
        if (selected) b.append(icon('check'));
      }
      box.append(b);
    }
    const closer = () => box.hidePopover();
    box.addEventListener('toggle', (e) => {
      if (e.newState === 'closed') {
        anchor.setAttribute('aria-expanded', 'false');
        box.remove();
        window.removeEventListener('resize', closer);
      }
    });
    box.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const list = [...box.querySelectorAll('button:enabled')];
        list.at((list.indexOf(document.activeElement) + (e.key === 'ArrowDown' ? 1 : -1)) % list.length)?.focus();
      }
    });
    (anchor.closest('dialog') || document.body).append(box);
    box.showPopover({ source: anchor });
    anchor.setAttribute('aria-expanded', 'true');
    const r = anchor.getBoundingClientRect();
    box.style.left = Math.max(6, Math.min(innerWidth - box.offsetWidth - 6, r.right - box.offsetWidth)) + 'px';
    box.style.top =
      Math.max(6, r.bottom + box.offsetHeight + 8 > innerHeight ? r.top - box.offsetHeight - 4 : r.bottom + 4) + 'px';
    box.querySelector('button:enabled')?.focus();
    window.addEventListener('resize', closer);
  }
  const { sections, labels } = window.studioSettingsCatalog;
  const icons = {
    data: 'db',
    sharing: 'share',
    appearance: 'palette',
    home: 'home',
    system: 'layout',
    notes: 'ws',
    favorites: 'star',
    search: 'search',
    workspace: 'folder',
    'text-compare': 'panel',
    planning: 'calendar',
    reminders: 'clock',
    snippets: 'file',
    draft: 'pen',
    'prompt-builder': 'draft',
    shortcuts: 'key',
    floating: 'float',
    stickers: 'book',
  };
  const related = {
    home: ['appearance', 'system'],
    appearance: ['home', 'floating'],
    workspace: ['text-compare', 'favorites', 'data'],
    notes: ['search', 'sharing', 'planning'],
    search: ['notes', 'floating', ['system', 'settings-everything-enabled'], ['favorites', 'settings-everything-size-unit']],
    system: ['floating', 'shortcuts', ['favorites', 'settings-everything-size-unit']],
    sharing: ['data', 'notes'],
    favorites: [['floating', 'settings-floating-quick-enabled'], 'shortcuts', ['system', 'settings-everything-enabled']],
    planning: ['reminders', 'notes'],
    reminders: ['planning', 'system'],
    snippets: ['shortcuts', 'floating'],
    floating: [['favorites', 'favorite-panels-manage', '收藏快速面板'], 'shortcuts', 'search'],
    stickers: ['floating', 'draft'],
    shortcuts: ['floating', 'prompt-builder', 'snippets'],
    draft: ['stickers', 'shortcuts'],
    'prompt-builder': ['shortcuts', 'floating'],
    'text-compare': ['workspace', 'appearance'],
  };
  const unapplied = new Set();
  let resetLayout = () => {},
    reveal = () => {},
    share = () => {},
    refresh = () => {},
    paintPending = () => {};
  // The form owners decide when edits are dirty or safely committed.
  function pending(id, dirty) {
    if (dirty) unapplied.add(id);
    else unapplied.delete(id);
    paintPending();
  }
  function mount({ isBusy }) {
    const page = $('settings-page'),
      find = (s) => page.querySelector(s),
      catalog = window.studioSettingsCatalog.groups;
    const meta = (id) => catalog.find((g) => g.id === id),
      tab = (id) => $('settings-tab-' + id),
      panel = (id) => $('settings-panel-' + id);
    const nav = find('.settings-tabs'),
      side = find('.settings-categories'),
      head = find('.settings-section-head'),
      main = find('.settings-content'),
      panels = $('settings-panels');
    const title = find('.settings-heading'),
      footer = find('.settings-save-state'),
      bar = find('.settings-findbar'),
      results = $('settings-query-results'),
      input = $('settings-query'),
      scope = $('settings-query-scope');
    const groups = new Map(),
      cards = new Map(),
      positions = new Map(),
      narrow = matchMedia('(max-width: 860px)');
    let current,
      active,
      frame,
      shareTicket = 0;
    page.classList.add('sc');
    page.append(footer);
    footer.prepend(icon('shield'));
    footer.append(el('span', 'sc-help', 'Ctrl + F　搜尋設定　　 Esc　關閉搜尋'));
    function drawer(open) {
      page.classList.toggle('sc-show', open);
      page.classList.remove('sc-fold');
      expand.setAttribute('aria-expanded', String(open || !narrow.matches));
    }
    const expand = btn(
      '展開設定分類',
      'menu',
      () => {
        drawer(true);
        input.focus();
      },
      'sc-icon sc-expand'
    );
    const collapse = btn(
      '收合設定分類',
      'panel',
      () => {
        drawer(false);
        if (!narrow.matches) page.classList.add('sc-fold');
        expand.setAttribute('aria-expanded', 'false');
        expand.focus();
      },
      'sc-icon'
    );
    const shade = btn(
      '關閉設定分類',
      null,
      () => {
        drawer(false);
        expand.focus();
      },
      'sc-icon sc-shade'
    );
    shade.tabIndex = -1;
    const indexButton = btn(
      '全部設定分類',
      null,
      () =>
        menu(
          indexButton,
          sections.flatMap(([, ...ids]) =>
            ids.map((id) => [meta(id).label, icons[id], () => tab(id).click(), id === current])
          )
        ),
      'sc-icon sc-index'
    );
    indexButton.append(String(catalog.length), icon('down', 13));
    indexButton.setAttribute('aria-haspopup', 'true');
    title.firstElementChild.append(indexButton);
    head.prepend(expand);
    title.append(collapse);
    side.prepend(title, bar);
    side.after(shade);
    narrow.addEventListener('change', () => drawer(false));
    const scopeBtn = btn(
      '搜尋範圍',
      'down',
      () =>
        menu(
          scopeBtn,
          [...scope.options].map((o) => [
            o.textContent,
            'search',
            () => {
              scope.value = o.value;
              scope.dispatchEvent(new Event('change'));
              input.focus();
            },
            o.selected,
          ])
        ),
      'sc-icon'
    );
    const hint = el('kbd', '', 'Ctrl F'),
      clear = $('settings-query-clear');
    clear.className = 'sc-icon';
    clear.setAttribute('aria-label', '清除搜尋');
    clear.replaceChildren(icon('x'));
    bar.prepend(icon('search'));
    bar.append(scopeBtn, hint, results);
    scope.hidden = true;
    $('settings-about').prepend(icon('info'));
    const layout = window.settingsLayout.mount({ side, head, main, footer, sections });
    for (const [category, ...ids] of sections) {
      const group = el('div', 'sc-category'),
        list = el('div');
      group.setAttribute('role', 'presentation');
      const heading = btn(
        category,
        null,
        () => {
          toggle(list.hidden);
          layout.fold(ids[0], list.hidden);
        },
        'sc-section'
      );
      heading.append(icon('down', 14));
      function toggle(open) {
        list.hidden = !open;
        heading.setAttribute('aria-expanded', String(open));
      }
      toggle(!layout.folded(ids[0]));
      group.append(heading, list);
      nav.append(group);
      for (const id of ids) {
        const t = tab(id);
        groups.set(id, toggle);
        list.append(t);
        t.title = meta(id).description;
        t.querySelector('.settings-category-icon')?.replaceChildren(icon(icons[id]));
        t.addEventListener('click', () => {
          if (!isBusy() && narrow.matches) {
            drawer(false);
            expand.focus();
          }
        });
        const items = [...panel(id).querySelectorAll('.settings-card')];
        cards.set(id, items);
        positions.set(id, layout.position(id, items.length));
        for (const [idx, card] of items.entries()) {
          card.classList.add('sc-paper');
          card.id ||= `sc-card-${id}-${idx}`;
          const manual = card.querySelector(
            '#settings-main-size-apply,#calendar-scope-save,#log-settings-save,#criteria-apply,#floating-date-save,#table-preset-save,#sticker-settings-save,#snippet-picker-save,#btn-everything-save,#quick-action-save'
          );
          if (manual) card.dataset.scApply = manual.id;
          if (!['data', 'sharing', 'shortcuts'].includes(id) && card.id !== 'workspace-appearance') {
            card.querySelector('h2').dataset.scMode = manual || card.dataset.scApply ? '部分需套用' : '一般設定自動儲存';
          }
        }
      }
    }
    nav.addEventListener(
      'keydown',
      (e) => {
        const buttons = [...nav.querySelectorAll('[role="tab"]')].filter((t) => !t.closest('[hidden]'));
        const i = buttons.indexOf(e.target);
        if (i < 0) return;
        const n = {
          ArrowDown: i + 1,
          ArrowRight: i + 1,
          ArrowUp: i - 1,
          ArrowLeft: i - 1,
          Home: 0,
          End: buttons.length - 1,
        }[e.key];
        if (n === undefined) return;
        e.preventDefault();
        e.stopPropagation();
        const t = buttons.at(n % buttons.length);
        t.click();
        if (!narrow.matches) t.focus();
      },
      true
    );
    const tabs = el('div', 'sc-tabs');
    tabs.setAttribute('role', 'tablist');
    tabs.setAttribute('aria-label', '分類內設定');
    head.after(tabs);
    const actions = el('div', 'sc-actions');
    head.querySelector('.sc-rail-toggle').before(actions);
    const reset = $('settings-reset-category'),
      backupActions = $('sc-backup-actions');
    $('backup-import').prepend(icon('upload'));
    $('sc-create').prepend(icon('plus'));
    reset.prepend(icon('history'));
    const rail = el('aside', 'sc-rail');
    panels.after(rail);
    const preview = el('div', 'sc-paper sc-summary'),
      links = el('div', 'sc-paper sc-links');
    rail.append(preview, links);
    resetLayout = (scope) => {
      if (scope !== 'all' && scope !== 'appearance') return;
      layout.reset();
      for (const [id, open] of groups) {
        open(true);
        positions.set(id, 0);
      }
      if (current) selectCard(0);
    };
    const groupName = $('settings-group-title'),
      desc = $('settings-group-description');
    const changes = btn(
      '待套用的設定',
      'pen',
      () => {
        const menuItems = Array.from(unapplied, (id) => {
          const button = $(id),
            card = button.closest('.settings-card'),
            group = card.closest('.settings-tab-panel').id.slice('settings-panel-'.length);
          return [
            meta(group).label + ' · ' + card.querySelector('h2').textContent,
            icons[group],
            () => {
              if (isBusy()) return;
              goto(group, cards.get(group).indexOf(card));
              reveal(button);
              button.scrollIntoView({ block: 'center' });
              button.focus({ preventScroll: true });
            },
          ];
        });
        if (menuItems.length) menu(changes, menuItems);
      },
      'sc-plain sc-pending'
    );
    $('settings-save-status').before(changes);
    paintPending = () => {
      schedule();
      changes.hidden = !unapplied.size;
      changes.replaceChildren(icon('pen', 14), document.createTextNode(unapplied.size + ' 項待套用'));
      for (const card of page.querySelectorAll('[data-sc-apply]')) {
        const h = card.querySelector('h2[data-sc-mode]');
        if (h) h.dataset.scMode = unapplied.has(card.dataset.scApply) ? '尚未套用' : '部分需套用';
      }
    };
    paintPending();
    const goto = (id, section = 0) => {
      if (isBusy()) return;
      positions.set(id, section);
      tab(id).click();
      sync(id);
    };
    function action(label, ic, id, cls) {
      return btn(label, ic, () => $(id).click(), cls);
    }
    function transfer(kind) {
      if (!isBusy()) void window.notesUI.openSettingsTransfer(kind);
    }
    function toolbars(id, idx) {
      $('productivity-backup').append(backupActions);
      backupActions.hidden = !(id === 'data' && idx === 0);
      actions.replaceChildren();
      head.append(reset);
      reset.hidden = id === 'data';
      if (id === 'data') {
        if (idx === 0) actions.append(backupActions);
        else if (idx === 1)
          actions.append(
            action('重新整理', 'refresh', 'diagnostics-refresh'),
            action('匯出診斷', 'download', 'diagnostics-export', 'sc-main')
          );
        else actions.append(action('匯出設定 JSON', 'download', 'btn-settings-export', 'sc-main'));
        const more = btn(
          '更多操作',
          'more',
          () =>
            menu(more, [
              ['開啟資料位置', 'folder', () => $('btn-settings-open-data').click()],
              ['錯誤紀錄與診斷', 'list', () => goto('data', 1)],
              ['設定匯出與重設', 'settings', () => goto('data', 2)],
            ]),
          'sc-icon'
        );
        actions.append(more);
      } else if (id === 'sharing') {
        actions.append(
          action('相容性檢查', 'shield', 'settings-notes-compat-check'),
          btn('匯入資料包', 'upload', () => transfer('import'), 'sc-main')
        );
        const more = btn(
          '更多操作',
          'more',
          () =>
            menu(more, [
              ['匯出資料包', 'download', () => transfer('export')],
              ['還原工作區備份', 'history', () => transfer('restore')],
              ['還原此分類', 'refresh', () => reset.click()],
            ]),
          'sc-icon'
        );
        actions.append(more);
        reset.hidden = true;
      } else actions.append(reset);
    }

    // These shortcuts enter the same guarded workflow as the workspace.
    $('sc-reset-data').addEventListener('click', () => reset.click());
    $('sc-goto-sharing').addEventListener('click', () => goto('sharing'));
    const [imports, sharing] = cards.get('sharing');
    const packages = el('div', 'sc-packages');
    for (const [kind, label, name, description] of [
      ['import', '匯入資料包', 'upload', '檢視差異及衝突後再確認'],
      ['export', '匯出資料包', 'download', '選擇範圍及關聯資料'],
      ['restore', '還原工作區備份', 'history', '選取本機備份並預覽'],
    ]) {
      const b = btn(label, name, () => transfer(kind), 'sc-launch');
      b.append(el('small', '', description));
      packages.append(b);
    }
    imports.querySelector('h2').after(packages);
    const sources = el('section', 'sc-paper sc-sources'),
      sourceHead = el('header', 'sc-toolbar'),
      rows = el('div', 'sc-source-list');
    const addSource = btn('新增主表來源', 'plus', null);
    addSource.disabled = true;
    const sourceActions = el('div', 'sc-actions');
    sourceActions.append(
      addSource,
      btn('管理共享來源', 'settings', () => window.notesUI.openShare(), 'sc-plain')
    );
    sourceHead.append(el('h3', '', '共享來源'), sourceActions);
    rows.textContent = '正在讀取共享來源…';
    sources.append(sourceHead, rows);
    sharing.prepend(sources);
    const updates = el('div', 'sc-toolbar'),
      sourceTitle = el('h3', '', '共享更新'),
      sharedActions = el('div', 'sc-actions');
    const check = action('立即檢查', 'refresh', 'notes-share-check'),
      publish = action('發布快照', 'upload', 'notes-share-publish', 'sc-main');
    check.disabled = publish.disabled = true;
    sharedActions.append(check, publish);
    updates.append(sourceTitle, sharedActions);
    const summary = el('dl', 'sc-list');
    sources.after(updates, summary);
    const scopeText = (s) => (s?.mode === 'masters' ? '指定主表 · ' + (s.masterIds?.length || 0) + ' 個' : '全部主表');
    const versions = el('section', 'sc-versions'),
      versionHead = el('div', 'sc-toolbar'),
      versionTitle = el('h3', '', '資料包與來源版本'),
      versionList = el('div');
    const view = $('notes-share-file-scope').cloneNode(true);
    view.id = 'sc-package-scope';
    view.setAttribute('aria-label', '資料包來源篩選');
    versionHead.append(versionTitle, view);
    versions.append(versionHead, versionList);
    sharing.append(versions);
    function files(value, id) {
      const entries = (value.files || [])
        .map((file) => ({
          name: file.name,
          info: window.shareViewModel.packageInfo(file, value.deviceId, value.followSource),
        }))
        .filter(({ info }) => (view.value === 'others' ? !info.own : view.value === 'followed' ? info.followed : true));
      versionTitle.textContent = '資料包與來源版本 · ' + entries.length;
      versionList.replaceChildren();
      if (!entries.length) versionList.append(el('p', 'sc-note', value.receiveStatus || '這個篩選範圍沒有資料包。'));
      for (const { name, info } of entries) {
        const row = el('div', 'sc-toolbar'),
          meta = el('div'),
          controls = el('div', 'sc-actions');
        meta.append(el('strong', '', info.title), el('small', '', info.time));
        meta.title = name;
        for (const [kind, label, ic] of [
          ['inspect', '版本資訊', 'info'],
          ['preview', '比較並匯入', 'panel'],
          ['clone', '複製到本機', 'copy'],
        ]) {
          const a = btn(
            label,
            ic,
            () => window.notesUI.openSettingsPackage(id, name, kind),
            kind === 'preview' ? 'sc-line' : 'sc-plain'
          );
          a.disabled = !value.enabled || !!value.busy;
          controls.append(a);
        }
        row.append(meta, controls);
        versionList.append(row);
      }
    }
    share = (value) => {
      shareTicket++;
      if (active !== sharing || page.classList.contains('hidden')) return;
      rows.replaceChildren();
      const profiles = value.profiles?.length
        ? value.profiles
        : [{ id: 'default', name: '預設來源', folder: value.folder, enabled: value.enabled, pending: !!value.notice }];
      const id = value.profileId || 'default',
        locked = Boolean(value.busy || profiles.some((p) => p.busy));
      const available = profiles.filter((p) => p.id !== 'default' && !p.folder);
      addSource.disabled = locked || !available.length;
      addSource.title = available.length ? '替現有主表指定共享資料夾' : '沒有尚未設定的主表，請先在工作區建立主表';
      addSource.onclick = () =>
        menu(
          addSource,
          available.map((p) => [p.name, 'folder', () => window.notesUI.openShare(p.id)])
        );
      view.onchange = () => files(value, id);
      files(value, id);
      for (const p of profiles) {
        const selected = p.id === id,
          row = el('div', 'sc-source'),
          b = btn(p.name, 'folder', () => window.notesUI.selectSettingsSource(p.id), 'sc-plain');
        const info = el('span');
        info.append(el('strong', '', p.name), el('small', '', p.folder || '尚未指定共享資料夾'));
        b.replaceChildren(icon('folder'), info);
        b.title = p.name + '　' + (p.folder || '');
        b.disabled = locked;
        b.setAttribute('aria-pressed', String(selected));
        const gear = btn('設定 ' + p.name, 'settings', () => window.notesUI.openShare(p.id), 'sc-icon');
        gear.disabled = locked;
        row.classList.toggle('chosen', selected);
        row.append(
          b,
          el(
            'span',
            'sc-pill ' + (p.error || p.pending ? 'sc-warn' : p.enabled ? 'sc-good' : ''),
            p.error ? '請檢查' : p.busy ? '處理中' : p.pending ? '待處理更新' : p.enabled ? '已啟用' : '已停用'
          ),
          gear
        );
        rows.append(row);
        if (selected) sourceTitle.textContent = p.name + ' · 共享更新';
      }
      check.disabled = publish.disabled = locked || !value.enabled;
      summary.replaceChildren();
      for (const [key, text] of [
        ['本機發布來源 ID', value.deviceId || '—'],
        ['檢查間隔', value.enabled ? '程式執行時每 ' + value.intervalMinutes + ' 分鐘' : '未啟用'],
        ['發布範圍', scopeText(value.publishScope)],
        ['接收範圍', scopeText(value.receiveScope)],
        ['跟隨的來源', value.followSource || '所有其他來源'],
        ['上次檢查', value.lastCheckAt ? new Date(value.lastCheckAt).toLocaleString() : '尚未檢查'],
        ['接收狀態', value.error || value.receiveStatus || '尚未檢查'],
      ]) {
        const detail = el('dd', '', text);
        if (key === '本機發布來源 ID' && value.deviceId) {
          const copy = btn(
            '複製 ID',
            'copy',
            async () => {
              try {
                await navigator.clipboard.writeText(value.deviceId);
                copy.textContent = '已複製';
              } catch {
                copy.textContent = '請手動複製';
              }
            },
            'sc-plain'
          );
          detail.append(copy);
        }
        summary.append(el('dt', '', key), detail);
      }
    };
    function fetchShare() {
      const key = ++shareTicket;
      window.workspaceAPI
        .shareStatus()
        .then((v) => {
          if (key === shareTicket) window.shareReceiveUI.render(v);
        })
        .catch((e) => {
          if (key === shareTicket) rows.textContent = e.message;
        });
    }
    // Read only the controls that contribute to this view. Never echo form drafts, user paths or filters.
    function summaryView() {
      if (!active || rail.hidden || page.classList.contains('hidden')) return;
      const p = window.settingsUI.get(),
        c = window.studioSettingsCatalog;
      const control = (k) => $(c.controls[k] || c.nativeControls[k]);
      const value = (k) => {
        const n = control(k);
        return n?.type === 'checkbox'
          ? n.checked
            ? '開啟'
            : '關閉'
          : n?.selectedOptions?.[0]?.textContent || n?.value || '—';
      };
      const block = el('div', 'sc-sample'),
        list = el('dl', 'sc-list');
      const row = (label, txt) => list.append(el('dt', '', label), el('dd', '', txt));
      const sample = (name, entries) => {
        block.append(icon(icons[current], 20), el('strong', '', name));
        const grid = el('div', 'sc-mini');
        for (const [label, txt] of entries) grid.append(el('span', '', label), el('span', '', txt));
        block.append(grid);
      };
      let title = '使用說明',
        hint = meta(current).description;
      if (current === 'appearance') {
        title = '外觀預覽';
        const cfg = p.notesWorkspace,
          modern = cfg.profile === 'new';
        const side = cfg[modern ? 'sideDensity' : 'legacyDensity'] ?? (modern ? 1 : 2);
        sample(modern ? '現代介面' : cfg.profile === 'classic' ? '經典介面' : '原有介面', [
          ['工作區', '客戶資料'],
          ['收藏', '文件位置'],
          ['搜尋', '合約'],
        ]);
        block.dataset.density = p.density;
        block.style.setProperty('--preview-side', [34, 40, 46][side] + 'px');
        block.style.fontSize = p.fontSize + 'px';
        row('主題', value('theme'));
        row('介面字級', p.fontSize + ' px');
        if (modern || cfg.profile === 'classic') row('側欄密度', ['精簡', '標準', '舒適'][side]);
        hint = '示意內容隨主題、字級與密度更新。兩種介面各自保留側欄偏好。';
      } else if (current === 'notes') {
        title = '工作區預覽';
        const mode = value('notesMasterView');
        sample(mode + ' · 主表', [
          ['客戶', '年度合約'],
          ['專案', p.notesCardShowDate ? '跟進日期' : '進行中'],
        ]);
        block.dataset.density = p.notesCompact ? 'compact' : 'standard';
        row('側欄', value('notesPanelView'));
        row('每頁筆數', p.notesPageSize + ' 筆');
        row('預設卡片寬度', p.notesCardMaxWidth + ' px');
        hint = '個別表格的顯示設定優先。可從卡片設定恢復全域排列與寬度。';
      } else if (current === 'shortcuts') {
        title = '快捷鍵狀態';
        const stats = $('shortcut-overview-count').dataset;
        row('已設定', (stats.assigned || 0) + ' / ' + (stats.total || 0));
        row('衝突', (stats.conflicts || 0) + ' 組');
        row('專注模式', value('focusMode'));
        row('專注時保留', (stats.kept || 0) + ' 個');
        hint = active.contains($('shortcut-settings'))
          ? '收藏快捷鍵只在收藏頁生效。按下組合鍵會自動儲存，Backspace 清除，Tab 移至下一項。'
          : '全域按鍵須保持程式執行。錄製時 Backspace 清除，Esc 取消，Tab 移至下一項。';
      } else if (current === 'search') {
        title = '搜尋預設';
        const sources = window.searchCriteriaModel.SOURCES.filter((k) => p['search' + k[0].toUpperCase() + k.slice(1)]);
        row('啟用來源', sources.length + ' / ' + window.searchCriteriaModel.SOURCES.length);
        row('每頁結果', p.searchPageSize + ' 筆');
        row('文字摘要', p.searchSnippetLength + ' 字');
        row('比對方式', value('searchMatch'));
        hint = '主視窗可暫時調整搜尋條件。浮動面板另有記憶與快捷設定。';
      } else if (current === 'floating') {
        title = '浮動工具預覽';
        block.classList.add('sc-float-demo');
        for (const [ic, label, key] of [
          ['search', '搜尋', 'floatingGlobalSearch'],
          ['star', '快捷', 'floatingShowQuickActions'],
          ['key', '專注', 'floatingShowFocusButton'],
        ]) {
          if (!control(key).checked) continue;
          const n = el('span');
          n.append(icon(ic), document.createTextNode(label));
          block.append(n);
        }
        row('置頂', value('floatingOnTop'));
        row('不透明度', value('floatingOpacity') + '%');
        row('工具列寬度', value('toolDesign')==='improved'&&value('floatingWidthMode')==='auto'?'自動適應內容':value('floatingCollapsedWidth') + ' px');
        hint = '啟用的功能示意。獨立視窗可分別調整尺寸。';
      } else if (current === 'planning') {
        title = '月曆預覽';
        const days = el('div', 'sc-week');
        const monday = control('calendarWeekStart').value === '1';
        for (const w of monday ? '一二三四五六日' : '日一二三四五六') days.append(el('small', '', w));
        for (let i = 1; i <= 7; i++) days.append(el('span', i === 3 ? 'sc-today' : '', String(i)));
        days.style.fontSize = value('calendarFontSize') + 'px';
        block.append(days);
        row('每日高度', value('calendarDayHeight') + ' px');
        row('行程數量', value('calendarShowCount'));
        hint = '日期僅供示意。表格範圍於儲存後套用。';
      } else {
        const hints = {
          home: '拖曳區塊可調整首頁順序，並分別決定每個區塊的大小。',
          workspace: '檔案工具可切換改名、整理規則和修復路徑。修復只改程式內的連結，執行前會先備份。',
          'text-compare': '調整來源與結果區域的預設比例。視窗較小時會配合可用空間。',
          favorites: '啟用「回到上次使用的收藏分頁」後，會優先開啟上次分頁。',
          reminders: '設定本機的提醒方式及稍後提醒間隔。程式執行期間才會派送。',
          system: 'Windows 整合及 Everything 需要分別設定。還原一般偏好不會變更系統註冊。',
          draft: '獨立草稿視窗若記住上次尺寸，會優先採用該尺寸。',
          snippets: '清單排序與常用門檻會同步至外部選單。外部選單版面需另行儲存。',
          stickers: '便條外觀與釘選來源可分開調整。儲存偏好不會刪除已建立的便條。',
          'prompt-builder': '快捷鍵可從全部快捷鍵查找。記住視窗尺寸時，上次尺寸優先。',
        };
        hint = hints[current] || hint;
      }
      preview.replaceChildren(el('h3', '', title));
      if (block.childElementCount) preview.append(block);
      if (list.childElementCount) preview.append(list);
      preview.append(el('p', 'sc-context-hint', hint));
      const manual = active.dataset.scApply ? $(active.dataset.scApply) : null;
      if (manual) {
        const dirty = unapplied.has(manual.id);
        preview.append(
          el(
            'small',
            'sc-note' + (dirty ? ' sc-warn' : ''),
            (dirty ? '尚有變更。' : '') + '此處部分選項需按「' + manual.textContent.trim() + '」確認。'
          )
        );
        preview.append(
          btn(
            '前往套用位置',
            'next',
            () => {
              for (let n = manual.parentElement; n && n !== active; n = n.parentElement)
                if (n.tagName === 'DETAILS') n.open = true;
              manual.scrollIntoView({ block: 'center' });
              manual.focus({ preventScroll: true });
            },
            'sc-plain'
          )
        );
      }
    }
    function schedule() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(summaryView);
    }
    function selectCard(idx, focus = false) {
      const items = cards.get(current),
        card = items[idx];
      if (!card) return;
      positions.set(current, idx);
      layout.remember(current, idx);
      active = card;
      for (const [i, c] of items.entries()) {
        c.classList.toggle('sc-off', i !== idx);
        const button = tabs.children[i];
        button.setAttribute('aria-selected', String(i === idx));
        button.tabIndex = i === idx ? 0 : -1;
      }
      if (focus) tabs.children[idx].focus();
      tabs.children[idx].scrollIntoView({ block: 'nearest', inline: 'nearest' });
      panels.scrollTop = main.scrollTop = 0;
      const backup = current === 'data' && idx === 0;
      main.classList.toggle('sc-vault', backup);
      const hasSummary = !['sharing', 'data'].includes(current);
      layout.rail(rail, hasSummary);
      toolbars(current, idx);
      // Rebuild hidden links too, so expanding after a category change shows the right destinations.
      if (hasSummary) {
        links.replaceChildren(el('h3', '', '相關設定'));
        for (const link of related[current] || ['appearance', 'shortcuts']) {
          const [id, target, label] = Array.isArray(link) ? link : [link];
          const card = target && $(target)?.closest('.settings-card');
          const index = card ? cards.get(id).indexOf(card) : 0;
          const name = label || card?.querySelector('h2')?.textContent || meta(id).label;
          links.append(btn(name, icons[id], () => {
            goto(id, index);
            if (!isBusy()) tabs.children[index]?.focus();
          }, 'sc-plain'));
        }
      }
      schedule();
      if (backup) window.settingsBackups?.activate();
      if (current === 'data' && idx === 1) $('diagnostics-recent').open = true;
      if (card === sharing && !page.classList.contains('hidden')) fetchShare();
    }
    function sync(id) {
      const comparing = $('settings-differences').getAttribute('aria-pressed') === 'true';
      clear.hidden = !input.value && !comparing;
      hint.hidden = !clear.hidden;
      scopeBtn.classList.toggle('local', scope.value === 'current');
      scopeBtn.title = '搜尋範圍 · ' + scope.selectedOptions[0].textContent;
      groupName.textContent = meta(id).label;
      desc.textContent = meta(id).description;
      if (id === current && active === cards.get(id)[positions.get(id)]) {
        reset.hidden = ['data', 'sharing'].includes(id);
        schedule();
        return;
      }
      current = id;
      groups.get(id)(true);
      tabs.replaceChildren();
      cards.get(id).forEach((c, i) => {
        const text = c.querySelector('h2').textContent,
          name = labels[id]?.[i] || text;
        const ic = { data: ['db', 'sliders', 'settings'], sharing: ['stack', 'share'] }[id]?.[i];
        const b = btn(name, ic, () => selectCard(i, true), 'sc-tab');
        b.title = text;
        b.id = 'sc-tab-' + id + '-' + i;
        b.setAttribute('role', 'tab');
        b.setAttribute('aria-controls', c.id);
        c.setAttribute('role', 'tabpanel');
        c.setAttribute('aria-labelledby', b.id);
        tabs.append(b);
      });
      selectCard(positions.get(id) || 0);
      tab(id).scrollIntoView({ block: 'nearest' });
    }
    tabs.addEventListener('keydown', (e) => {
      const i = positions.get(current),
        n = tabs.children.length,
        k = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: n - 1 }[e.key];
      if (k !== undefined) {
        e.preventDefault();
        selectCard((k + n) % n, true);
      }
    });
    reveal = (target) => {
      if (!target || isBusy()) return;
      const group = target.closest('.settings-tab-panel')?.id.slice('settings-panel-'.length);
      if (group && group !== current && cards.has(group)) goto(group);
      const card = target.closest('#sc-backup-actions') ? $('productivity-backup') : target.closest('.settings-card'),
        idx = cards.get(current).indexOf(card);
      if (idx >= 0 && active !== card) selectCard(idx);
      if (narrow.matches) drawer(false);
      for (let d = target.parentElement?.closest('details'); d; d = d.parentElement?.closest('details')) d.open = true;
      const d = target.closest('dialog');
      if (d && !d.open && d.id !== 'sb-restore') d.showModal();
    };
    refresh = () => {
      if (page.classList.contains('hidden')) return;
      schedule();
      if (active === sharing) fetchShare();
      if (active === $('productivity-backup')) window.settingsBackups?.activate();
    };
    const observer = new MutationObserver(refresh);
    observer.observe(page, { attributes: true, attributeFilter: ['class'] });
    window.desktopAPI.onChanged(() => schedule());
    panels.addEventListener('change', schedule);
    panels.addEventListener('click', schedule);
    panels.addEventListener('sc-shortcuts', schedule);
    panels.addEventListener('input', schedule);
    function focusSearch() {
      drawer(true);
      input.focus();
      input.select();
    }
    window.addEventListener(
      'keydown',
      (e) => {
        if (page.classList.contains('hidden') || document.querySelector('dialog[open],:popover-open')) return;
        if (
          e.isComposing ||
          e.keyCode === 229 ||
          e.target.closest?.('[data-shortcut-recorder],#shortcut-settings input,#shortcut-overview-list input')
        )
          return;
        if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'f') {
          e.preventDefault();
          e.stopPropagation();
          focusSearch();
        }
        if (e.key === 'Escape' && (!clear.hidden || page.classList.contains('sc-show'))) {
          e.preventDefault();
          e.stopPropagation();
          if (!clear.hidden) {
            clear.click();
          } else {
            drawer(false);
            expand.focus();
          }
        }
      },
      true
    );
    bar.addEventListener('keydown', (e) => {
      if (results.hidden || e.isComposing || e.keyCode === 229) return;
      const all = [...results.querySelectorAll('button')],
        i = all.indexOf(document.activeElement);
      if (!all.length) return;
      if (e.key === 'Enter' && e.target === input) {
        e.preventDefault();
        all[0].click();
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const j = i < 0 ? (e.key === 'ArrowDown' ? 0 : all.length - 1) : i + (e.key === 'ArrowDown' ? 1 : -1);
        all.at(j % all.length).focus();
      }
    });
    document.addEventListener(
      'pointerdown',
      (e) => {
        if (!results.hidden && !bar.contains(e.target) && !e.target.closest('.sc-menu, #settings-differences')) {
          if ($('settings-differences').getAttribute('aria-pressed') === 'true') {
            $('settings-differences').setAttribute('aria-pressed', 'false');
            input.dispatchEvent(new Event('input'));
          }
          results.hidden = true;
        }
      },
      true
    );
    input.addEventListener('focus', () => {
      if (!clear.hidden) results.hidden = false;
    });
    return { sync, reveal };
  }
  window.settingsCenter = Object.freeze({
    mount,
    el,
    btn,
    icon,
    menu,
    pending,
    hasPending: (scope) => [...unapplied].some(id => scope === 'all' || $(id)?.closest('.settings-tab-panel')?.id === 'settings-panel-' + scope),
    resetLayout: (scope) => resetLayout(scope),
    reveal: (target) => reveal(target),
    share: (v) => share(v),
    refresh: () => refresh(),
  });
})();
