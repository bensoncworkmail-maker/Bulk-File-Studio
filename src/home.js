'use strict';
(() => {
  const $ = (id) => document.getElementById(id),
    labels = {
      overview: '資料概覽',
      quick: '快速入口',
      pinned: '釘選主檔',
      groups: '主表',
      recentRecords: '最近修改紀錄',
      recentFavorites: '最近收藏',
      views: '儲存檢視',
      tracking: 'Everything 追蹤摘要',
    };
  let callbacks,
    data = null,
    request = 0,
    draft = null,
    layoutKey = null;
  const saved = () => window.settingsUI.get(),
    node = (tag, text, cls) => {
      const element = document.createElement(tag);
      if (text !== undefined) element.textContent = text;
      if (cls) element.className = cls;
      return element;
    };
  function button(text, action, cls = 'btn btn-ghost') {
    const element = node('button', text, cls);
    element.type = 'button';
    element.addEventListener('click', () =>
      Promise.resolve()
        .then(() => {
          if (callbacks.isBusy()) return;
          return action();
        })
        .catch((error) => callbacks.showFailure('首頁操作未完成', error)),
    );
    return element;
  }
  const target = (kind, id) => window.notesUI.openSearchTarget(kind, id),
    page = (view) => {
      const previous = view === 'info' ? window.favoritesUI.navigationState?.().view : null;
      const ok = window.favoritesUI.show(view);
      if (ok && view === 'info' && previous && previous !== 'info' && previous !== 'unknown')
        $('info-page').dataset.returnView = previous;
      return ok;
    };
  function openFeature(item) {
    if (item.workflow) return window.workflowHub?.open(item.workflow);
    if (item.tracking) return window.everythingTrackingUI?.open();
    if (item.tool) return window.productivityUI.openSection(item.tool);
    if (item.settings) return window.settingsUI.openCategory(item.settings);
    if (item.draft) return window.workspaceAPI.openDrafts();
    if (item.reminders) return window.recordRemindersUI.open();
    const opened = page(item.page);
    if (opened && item.favorite)
      window.workspaceFavoritesUI?.[item.favorite === 'files' ? 'showFiles' : 'showWorkspace']?.();
    return opened;
  }
  function renderDirectory() {
    const directory = window.studioFunctionDirectory;
    if (!directory) return;
    const items = directory.search($('home-function-search').value),
      root = $('home-function-results');
    root.replaceChildren();
    $('home-function-count').textContent = items.length + ' 項功能';
    for (const item of items) {
      const row = node('article', undefined, 'home-function-entry');
      row.append(
        node('small', item.group),
        button(item.title, () => openFeature(item), 'home-entry-title'),
        node('span', item.description),
      );
      root.append(row);
    }
    if (!items.length) root.append(node('p', '沒有符合的功能，試試其他關鍵字。', 'home-empty'));
  }
  function renderLayoutControls(block, key) {
    const controls = node('div', undefined, 'home-widget-layout'),
      width = node('select'),
      height = node('input');
    width.setAttribute('aria-label', '區塊寬度');
    for (let i = 1; i <= prefs().homeColumns; i++) {
      const option = node('option', i === prefs().homeColumns ? '整列（' + i + ' 欄）' : i + ' 欄');
      option.value = String(i);
      width.append(option);
    }
    width.value = String(spanFor(prefs(), key));
    height.type = 'number';
    height.min = '120';
    height.max = '800';
    height.placeholder = '自動';
    height.value = String(prefs().homeWidgetHeights[key] || '');
    height.setAttribute('aria-label', '區塊高度 px，留空自動');
    const heightLabel = node('label', '高度 px ');
    heightLabel.append(height);
    controls.append(
      node('span', '寬度'),
      width,
      heightLabel,
      button('套用尺寸', () => {
        const value = Number(height.value);
        if (height.value && (!Number.isFinite(value) || value < 120 || value > 800)) {
          callbacks.showFailure('尺寸無效', '高度請填 120–800，或留空自動。');
          return;
        }
        const heights = { ...prefs().homeWidgetHeights };
        if (height.value) heights[key] = Math.round(value);
        else delete heights[key];
        change({
          homeWidgetSpans: { ...prefs().homeWidgetSpans, [key]: Number(width.value) },
          homeWidgetHeights: heights,
        });
      }),
      button('自動高度', () => {
        const heights = { ...prefs().homeWidgetHeights };
        delete heights[key];
        change({ homeWidgetHeights: heights });
      }),
    );
    for (const [label, delta] of [
      ['← 前移', -1],
      ['後移 →', 1],
    ]) {
      const control = button(label, () => {
        const order = [...prefs().homeWidgets],
          index = order.indexOf(key),
          next = index + delta;
        if (next < 0 || next >= order.length) return;
        [order[index], order[next]] = [order[next], order[index]];
        change({ homeWidgets: order });
      });
      control.disabled =
        prefs().homeWidgets.indexOf(key) + delta < 0 ||
        prefs().homeWidgets.indexOf(key) + delta >= prefs().homeWidgets.length;
      controls.append(control);
    }
    block.append(controls);
  }

  const model = window.studioSettingsModel,
    keys = model.HOME_WIDGETS,
    quickKeys = model.HOME_QUICK;
  const legacy = ['overview', 'quick', 'pinned', 'groups', 'recentRecords', 'recentFavorites', 'views', 'tracking'];
  const prefs = () => draft || saved(),
    widgets = {
      overview: 'all',
      quick: 'layout',
      pinned: 'pin',
      groups: 'sheet',
      recentRecords: 'clock',
      recentFavorites: 'star',
      views: 'view',
      tracking: 'search',
    };
  const quickNames = {
    float: '浮動工具',
    floatsetting: '自訂浮動快捷',
    logs: '查看紀錄',
    guide: '新手指南',
    find: '找功能',
    newdraft: '新草稿',
    info: '關於與更新紀錄',
  };
  const quickIcons = {
    ws: 'ws',
    fav: 'star',
    boardday: 'calendar',
    calendar: 'bell',
    snip: 'file',
    tools: 'folder',
    float: 'float',
    prompt: 'edit',
    track: 'search',
    search: 'search',
    floatsetting: 'sliders',
    draft: 'draft',
    tags: 'tag',
    zip: 'zip',
    compare: 'copy',
    rules: 'list',
    repair: 'link',
    home: 'home',
    prefs: 'settings',
    logs: 'history',
    guide: 'book',
    find: 'all',
    newdraft: 'plus',
    info: 'info',
  };
  const quickName = (k) => quickNames[k] || window.studioPages?.pages[k]?.[1] || k;
  const spanFor = (p, k) =>
    Math.min(p.homeColumns, p.homeWidgetSpans[k] || (['quick', 'overview'].includes(k) ? p.homeColumns : 1));
  const layout = (p) => ({
    homeWidgets: [...p.homeWidgets],
    homeQuick: [...p.homeQuick],
    homeWidgetSpans: { ...p.homeWidgetSpans },
    homeWidgetHeights: { ...p.homeWidgetHeights },
    homeColumns: p.homeColumns,
    homeItemLimit: p.homeItemLimit,
  });
  const icon = (name, n = 17) => window.searchStudio?.ic(name, n) || node('span');
  const tile = (name, color = 'accent') => {
    const x = node('span', undefined, 'hm-tile');
    x.dataset.ink = color;
    x.append(icon(name, 18));
    return x;
  };
  const tool = (name, label, fn) => {
    const b = button('', fn, 'hm-icon');
    b.title = label;
    b.setAttribute('aria-label', label);
    b.append(icon(name));
    return b;
  };
  const action = (id, fn) =>
    $(id).addEventListener('click', () => {
      if (callbacks.isBusy()) return;
      return Promise.resolve()
        .then(fn)
        .catch((e) => callbacks.showFailure('首頁操作未完成', e));
    });
  let editingKey = '',
    order = [],
    quickTab = false,
    undo = null,
    error = '',
    startLayout,
    menu;
  function quickAction(k) {
    const routes = {
      calendar: () => window.recordRemindersUI.open(),
      draft: () => $('draft-page-tab').click(),
      newdraft: () => window.desktopAPI.toolAction('drafts', 'new'),
      tags: () => $('tags-page-tab').click(),
      track: () => window.everythingTrackingUI.open(),
      float: () => window.desktopAPI.showFloating(),
      floatsetting: () => window.settingsUI.openCategory('floating'),
      find: () => $('app-function-finder').click(),
      guide: () => $('app-guide').click(),
      info: () => page('info'),
      logs: () => page('logs'),
      tools: () => page(window.fileTools?.preferredPage?.() || 'rename'),
    };
    if (routes[k]) return routes[k]();
    const dest = window.studioPages?.route(k);
    if (dest) return page(dest);
  }
  function closeMenu() {
    if (menu) {
      menu.hidePopover?.();
      menu = null;
    }
  }
  function more(label, actions) {
    const pop = node('div', undefined, 'hm-pop');
    pop.popover = 'auto';
    pop.setAttribute('role', 'group');
    pop.setAttribute('aria-label', label);
    const btn = tool('more', label, () => {
      if (menu === pop && pop.matches(':popover-open')) {
        closeMenu();
        return;
      }
      closeMenu();
      menu = pop;
      pop.showPopover();
      const box = btn.getBoundingClientRect();
      pop.style.left = Math.max(8, Math.min(innerWidth - pop.offsetWidth - 9, box.right - pop.offsetWidth)) + 'px';
      pop.style.top =
        Math.max(
          8,
          box.bottom + 6 + pop.offsetHeight > innerHeight - 9 ? box.top - pop.offsetHeight - 5 : box.bottom + 6,
        ) + 'px';
      btn.setAttribute('aria-expanded', 'true');
      pop.querySelector('button:not([hidden])')?.focus();
    });
    btn.setAttribute('aria-expanded', 'false');
    for (const [text, name, fn] of actions) {
      const b = button(
        text,
        () => {
          closeMenu();
          btn.focus();
          return fn();
        },
        'hm-pop-action',
      );
      b.prepend(icon(name));
      pop.append(b);
    }
    pop.addEventListener('toggle', (e) => {
      if (e.newState === 'closed' && !pop.matches(':popover-open')) {
        btn.setAttribute('aria-expanded', 'false');
        if (menu === pop) menu = null;
      }
    });
    pop.addEventListener('keydown', (e) => {
      const a = Array.from(pop.children).filter((b) => !b.hidden),
        i = a.indexOf(document.activeElement);
      if (e.key === 'Escape' || e.key === 'Tab') {
        e.preventDefault();
        e.stopPropagation();
        closeMenu();
        btn.focus();
        return;
      }
      if (['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) {
        e.preventDefault();
        a[
          e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? a.length - 1
              : (i + (e.key === 'ArrowUp' ? -1 : 1) + a.length) % a.length
        ].focus();
      }
    });
    return [btn, pop];
  }
  function quickBlock(body, p) {
    const line = node('div', undefined, 'hm-quick'),
      rail = node('div', undefined, 'hm-rail');
    if (!p.homeQuick.length) {
      body.append(
        blank(
          'quick',
          '尚未加入快速入口',
          button('編輯快速入口', () => openCustomize('quick')),
        ),
      );
      return;
    }
    p.homeQuick.forEach((k) => {
      const b = button(quickName(k), () => quickAction(k), 'hm-entry');
      b.dataset.entry = k;
      b.title = quickName(k);
      b.prepend(
        tile(
          quickIcons[k],
          { fav: 'gold', boardday: 'green', calendar: 'red', snip: 'blue', tools: 'gold', float: 'green' }[k],
        ),
      );
      rail.append(b);
    });
    const [other, pop] = more('其他快速入口', [
      ...p.homeQuick.map((k) => [quickName(k), quickIcons[k], () => quickAction(k)]),
      ['管理快速入口', 'edit', () => openCustomize('quick')],
    ]);
    other.classList.add('hm-more');
    line.append(
      rail,
      other,
      pop,
      tool('edit', '編輯快速入口', () => openCustomize('quick')),
    );
    body.append(line);
  }
  function fitQuick() {
    const host = draft ? $('home-preview') : $('home-widgets'),
      rail = host.querySelector('.hm-rail');
    if (!rail || !rail.clientWidth) return;
    const parent = rail.parentElement,
      moreBtn = parent.querySelector('.hm-more'),
      pop = parent.querySelector('.hm-pop') || menu;
    if (!pop) return;
    moreBtn.hidden = false;
    const a = Array.from(rail.children);
    for (const b of a) b.hidden = false;
    const widths = a.map((b) => b.offsetWidth),
      room = rail.clientWidth;
    let used = 0;
    for (let i = 0; i < a.length; i++) {
      used += widths[i] + (i ? 6 : 0);
      a[i].hidden = i > 0 && (used > room || i >= 8);
      pop.children[i].hidden = !a[i].hidden;
    }
    moreBtn.hidden = !a.at(-1).hidden;
  }
  function blank(key, msg, control) {
    const empty = node('div', undefined, 'hm-blank');
    empty.append(tile(widgets[key] || 'info'), node('span', msg));
    if (control) empty.append(control);
    return empty;
  }
  function relative(value) {
    if (!value) return '';
    const d = new Date(value);
    if (!Number.isFinite(+d)) return '';
    const now = new Date(),
      yes = new Date(now);
    yes.setDate(now.getDate() - 1);
    if (d.toDateString() === now.toDateString() || d.toDateString() === yes.toDateString())
      return (
        (d.toDateString() === now.toDateString() ? '' : '昨天 ') +
        d.toLocaleTimeString('zh-Hant', { hour: '2-digit', minute: '2-digit', hour12: false })
      );
    return d.toLocaleDateString('zh-Hant-HK', {
      day: '2-digit',
      month: '2-digit',
      year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric',
    });
  }
  function line(root, title, context, img, open, tail = '', ...actions) {
    const r = node('div', undefined, 'hm-line'),
      copy = node('div', undefined, 'hm-copy');
    const name = button(title, open, 'hm-name');
    name.title = [title, context].filter(Boolean).join('\n');
    copy.append(name);
    if (context) {
      const detail = node('span', context, 'hm-sub');
      detail.title = context;
      copy.append(detail);
    }
    r.append(img, copy);
    if (tail) r.append(node('span', tail, 'hm-meta'));
    r.append(...actions);
    root.append(r);
    return r;
  }
  function contents(body, k, p) {
    if (k === 'quick') {
      quickBlock(body, p);
      return;
    }
    if (!data) {
      if (error) body.append(blank(k, '暫時無法讀取', button('重試', refresh)));
      else if (draft) body.append(blank(k, '開啟首頁後顯示資料'));
      else for (let i = 0; i < 3; i++) body.append(node('div', undefined, 'hm-placeholder'));
      return;
    }
    if (k === 'overview') {
      const grid = node('div', undefined, 'hm-stats');
      for (const [label, id, ic, color] of [
        ['收藏', 'favorites', 'star', 'gold'],
        ['主表', 'groups', 'sheet', 'blue'],
        ['主檔', 'masters', 'stack', 'accent'],
        ['明細／其他', 'details', 'file', 'green'],
      ]) {
        const b = button(label, () => page(id === 'favorites' ? 'favorites' : 'notes'), 'hm-stat');
        b.prepend(tile(ic, color));
        b.append(node('strong', data.counts[id] ?? '—'));
        grid.append(b);
      }
      body.append(grid);
      return;
    }
    const tracking = data.tracking || { queries: [], engine: {} };
    if (k === 'tracking' && (!tracking.engine?.enabled || !tracking.engine?.configured))
      body.append(button('設定 Everything 本機索引', () => window.settingsUI.openCategory('system'), 'hm-link'));
    const arr = k === 'tracking' ? tracking.queries : data[k];
    const empty = {
      pinned: '在主檔按「釘選至浮動工具」，即可從這裡開啟。',
      recentRecords: '在資料工作區新增紀錄後就會顯示在這裡。',
      recentFavorites: '加入收藏後，即可從這裡開啟檔案或所在位置。',
      tracking: '尚未建立追蹤搜尋。',
      groups: '尚未建立主表，可從資料工作區的範本庫開始。',
      views: '在資料工作區儲存搜尋或日期條件後即可在這裡開啟。',
    };
    if (!arr?.length) {
      body.append(blank(k, empty[k]));
      return;
    }
    for (const [i, item] of arr.slice(0, p.homeItemLimit).entries()) {
      if (k === 'tracking') {
        const detail = !item.enabled
          ? '已暫停'
          : item.error
            ? '更新失敗 · ' + item.error
            : item.checkedAt
              ? '上次更新 ' + new Date(item.checkedAt).toLocaleString('zh-Hant')
              : '尚未更新';
        const copy = button(
          '複製搜尋條件',
          async () => {
            await window.everythingAPI.copyQuery(item.id);
            $('home-status').textContent = '已複製完整 Everything 搜尋式';
          },
          'hm-icon hm-copy-action',
        );
        copy.title = '複製搜尋條件 · ' + item.name;
        copy.setAttribute('aria-label', copy.title);
        copy.prepend(icon('copy'));
        line(
          body,
          item.name,
          detail,
          tile('search', 'blue'),
          () => window.everythingTrackingUI.open(item.id),
          item.checkedAt ? item.count + ' 項' : '',
          copy,
        );
      } else if (k === 'recentFavorites') {
        const folder = item.type === 'folder',
          ext = item.path.split('.').at(-1).toLowerCase(),
          art = tile(
            folder ? 'folder' : ext === 'pdf' ? 'pdf' : /^xlsx?$/.test(ext) ? 'sheet' : 'file',
            folder ? 'gold' : ext === 'pdf' ? 'red' : /^xlsx?$/.test(ext) ? 'green' : 'blue',
          );
        const open = () => window.favoritesAPI.open(item.id),
          locate = () => window.favoritesAPI.show(item.id),
          detail = () => window.favoritesUI.showItem(item.id);
        const where = button('所在位置', locate, 'hm-icon hm-copy-action');
        where.prepend(icon('folder'));
        where.title = '所在位置 · ' + item.title;
        where.setAttribute('aria-label', where.title);
        line(
          body,
          item.title,
          item.path,
          art,
          detail,
          '',
          where,
          ...more(item.title + ' 的更多操作', [
            ['檢視收藏', 'star', detail],
            [folder ? '開啟資料夾' : '開啟', 'external', open],
            ['所在位置', 'folder', locate],
          ]),
        );
      } else if (k === 'groups' || k === 'views') {
        line(
          body,
          item.title,
          k === 'groups' ? item.tables + ' 張表格' : { masters: '主檔', details: '明細' }[item.scope] || '工作區檢視',
          tile(widgets[k], k === 'groups' ? 'blue' : 'accent'),
          () => target(k === 'groups' ? 'sheet' : 'view', item.id),
          k === 'groups' ? item.masters + ' 筆主檔' : '',
          icon('next', 15),
        );
      } else {
        const open = () => target('record', item.id);
        const actions = [
          ['查看紀錄', 'view', open],
          ['前往工作區', 'ws', () => page('notes')],
        ];
        if (item.isMaster && window.workspaceAPI.pin) {
          const pinned = data.pinned.some((x) => x.id === item.id);
          actions.push([
            pinned ? '取消浮動工具釘選' : '釘選至浮動工具',
            'pin',
            async () => {
              await window.workspaceAPI.pin(item.id);
              await refresh();
            },
          ]);
        }
        const row = line(
          body,
          item.title,
          item.context,
          tile(item.isMaster ? 'building' : 'draft', ['accent', 'blue', 'green', 'red', 'gold'][i % 5]),
          open,
          relative(item.updatedAt),
          ...more(item.title + ' 的更多操作', actions),
        );
        if (item.updatedAt) row.title = new Date(item.updatedAt).toLocaleString('zh-Hant');
      }
    }
  }

  function change(patch) {
    if (!draft) {
      window.settingsUI.update(patch);
      return;
    }
    Object.assign(draft, patch);
    redrawEditor();
  }
  function move(list, from, to) {
    const updated = [...list],
      i = updated.indexOf(from),
      j = updated.indexOf(to);
    if (i < 0 || j < 0 || i === j) return updated;
    updated.splice(i, 1);
    updated.splice(j, 0, from);
    return updated;
  }
  function render() {
    closeMenu();
    const p = prefs(),
      editing = !!draft || p.layoutEditing,
      root = draft ? $('home-preview') : $('home-widgets');
    $('home-layout-edit').textContent = saved().layoutEditing ? '完成版面編輯' : '編輯版面';
    $('home-layout-edit').setAttribute('aria-pressed', String(saved().layoutEditing));
    $('home-layout-toolbar').hidden = !saved().layoutEditing;
    $('home-layout-columns').value = String(p.homeColumns);
    root.replaceChildren();
    root.style.setProperty('--hm-cols', p.homeColumns);
    root.dataset.columns = String(p.homeColumns);
    for (const k of p.homeWidgets) {
      const block = node('section', undefined, 'home-widget'),
        head = node('div', undefined, 'home-widget-head'),
        title = node('h2', labels[k]),
        body = node('div', undefined, 'hm-body');
      block.dataset.widget = k;
      block.setAttribute('aria-label', labels[k]);
      title.prepend(icon(widgets[k], 18));
      head.append(title);
      block.style.setProperty('--hm-span', spanFor(p, k));
      block.dataset.span = String(spanFor(p, k));
      const height = p.homeWidgetHeights[k];
      if (height) block.style.height = height + 'px';
      block.dataset.sized = String(!!height);
      if (editing) {
        head.draggable = true;
        head.prepend(icon('menu', 15));
        block.dataset.layoutEditing = 'true';
        block.classList.toggle('hm-active', !!draft && editingKey === k);
        window.studioLayoutEditor?.bind(head, k, {
          enabled: () => !!draft || saved().layoutEditing,
          drop: (from, to) => {
            if (!p.homeWidgets.includes(from) || !p.homeWidgets.includes(to)) return;
            if (draft) {
              if (!flushSize()) return;
              order = move(order, from, to);
              syncOrder();
            } else change({ homeWidgets: move(p.homeWidgets, from, to) });
          },
        });
        head.append(
          button(
            '尺寸／位置',
            () => {
              if (draft) return chooseSize(k);
              layoutKey = layoutKey === k ? null : k;
              render();
            },
            'hm-link',
          ),
        );
        if (draft) head.append(tool('minus', '隱藏' + labels[k], () => setVisible(k, false)));
        const onResize = () => {
          const h = parseFloat(block.style.height);
          if (!Number.isFinite(h) || h === p.homeWidgetHeights[k] || !root.contains(block)) return;
          const size = Math.round(Math.max(120, Math.min(800, h)));
          if (draft && editingKey === k && $('home-height')) $('home-height').value = String(size);
          change({ homeWidgetHeights: { ...p.homeWidgetHeights, [k]: size } });
        };
        block.addEventListener('pointerup', onResize);
        block.addEventListener('mouseup', onResize);
        body.inert = !!draft;
      } else if (k === 'quick') head.hidden = true;
      if (!draft && k !== 'quick' && k !== 'overview') {
        const b = button(
          k === 'recentFavorites' ? '全部收藏' : k === 'tracking' ? '全部追蹤' : '前往工作區',
          () => quickAction(k === 'recentFavorites' ? 'fav' : k === 'tracking' ? 'track' : 'ws'),
          'hm-link',
        );
        b.append(icon('next', 14));
        head.append(b);
      }
      block.append(head);
      if (!draft && editing && layoutKey === k) renderLayoutControls(block, k);
      contents(body, k, p);
      block.append(body);
      root.append(block);
    }
    if (!p.homeWidgets.length)
      root.append(
        blank(
          'quick',
          '目前沒有顯示區塊，按「自訂首頁」選擇要顯示的內容。',
          button(draft ? '全部顯示' : '自訂首頁', () => (draft ? showAll() : openCustomize())),
        ),
      );
    fitQuick();
  }
  function stamp() {
    const d = new Date(),
      s =
        d.getFullYear() +
        ' 年 ' +
        (d.getMonth() + 1) +
        ' 月 ' +
        d.getDate() +
        ' 日　' +
        d.toLocaleDateString('zh-Hant', { weekday: 'long' });
    $('home-today').textContent = s;
    $('home-live-date').textContent = s;
  }
  function status(message) {
    $('home-status').replaceChildren(icon('shield', 16), node('span', message));
  }
  async function refresh() {
    const seq = ++request;
    stamp();
    status('正在讀取本機資料…');
    $('home-widgets').setAttribute('aria-busy', 'true');
    if (!data) {
      error = '';
      render();
    }
    try {
      const next = await window.homeAPI.snapshot();
      if (seq !== request) return;
      data = next;
      error = '';
      $('home-tracking-count').textContent = (next.tracking?.queries.length || 0) + ' 個搜尋';
    } catch (e) {
      if (seq !== request) return;
      error = String(e.message || e);
    }
    if (seq !== request) return;
    const msg = error || data?.warnings?.join('；') || '';
    const bar = $('home-warning');
    bar.hidden = !msg;
    bar.querySelector('span').textContent = (error && data ? '讀取失敗，保留上次結果。' : '') + msg;
    status(msg || '本機資料概覽 · 不掃描原始檔案內容');
    $('home-widgets').setAttribute('aria-busy', 'false');
    render();
  }
  function syncOrder() {
    draft.homeWidgets = order.filter((k) => draft.homeWidgets.includes(k));
    redrawEditor();
  }
  function setVisible(k, on) {
    if (!flushSize()) {
      redrawVisibility();
      return;
    }
    draft.homeWidgets = order.filter((x) => (x === k ? on : draft.homeWidgets.includes(x)));
    redrawEditor();
    $('hm-toggle-' + k)?.focus();
  }
  function showAll() {
    if (!flushSize()) return;
    draft.homeWidgets = draft.homeWidgets.length === keys.length ? [] : [...order];
    redrawEditor();
  }
  function announce(text = '') {
    $('home-ed-status').textContent = text;
  }
  function flushSize() {
    if (!draft || !editingKey) return true;
    const height = $('home-height'),
      span = $('home-span');
    if (!height || !span) return true;
    const n = Number(height.value);
    if (height.validity?.badInput || (height.value !== '' && (!Number.isInteger(n) || n < 120 || n > 800))) {
      height.setAttribute('aria-invalid', 'true');
      announce('高度請輸入 120 至 800 的整數，或留空自動。');
      height.focus();
      return false;
    }
    height.removeAttribute('aria-invalid');
    if (height.value === '') delete draft.homeWidgetHeights[editingKey];
    else draft.homeWidgetHeights[editingKey] = n;
    if (span.dataset.changed === 'yes') draft.homeWidgetSpans[editingKey] = +span.value;
    announce();
    return true;
  }
  function chooseSize(k) {
    if (!flushSize()) return;
    quickTab = false;
    editingKey = k === editingKey ? '' : k;
    redrawEditor();
    if (!editingKey) return;
    $('home-height')?.focus();
    $('home-height')?.scrollIntoView({ block: 'nearest' });
    $('home-preview')
      .querySelector('[data-widget="' + k + '"]')
      ?.scrollIntoView({ block: 'nearest' });
  }
  function sizeBox(k) {
    const box = node('div', undefined, 'hm-sizing'),
      width = node('select'),
      height = node('input');
    width.id = 'home-span';
    height.id = 'home-height';
    for (let j = 1; j <= draft.homeColumns; j++) {
      const opt = node('option', j + ' 欄');
      opt.value = String(j);
      width.append(opt);
    }
    width.value = String(spanFor(draft, k));
    width.addEventListener('change', () => (width.dataset.changed = 'yes'));
    height.type = 'number';
    height.min = '120';
    height.max = '800';
    height.step = '1';
    height.placeholder = '自動';
    height.value = String(draft.homeWidgetHeights[k] || '');
    const apply = () => {
      if (flushSize()) {
        redrawEditor();
        announce('已預覽尺寸，按「套用」儲存。');
      }
    };
    height.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        apply();
      }
    });
    const w = node('label', '寬度'),
      h = node('label', '高度（px）');
    w.append(width);
    h.append(height);
    box.append(
      w,
      h,
      node('small', '120 至 800 px，留空自動。'),
      button(
        '自動高度',
        () => {
          height.value = '';
          apply();
        },
        'hm-link',
      ),
      button(
        '還原此區塊',
        () => {
          delete draft.homeWidgetHeights[k];
          delete draft.homeWidgetSpans[k];
          announce();
          redrawEditor();
        },
        'hm-link',
      ),
      button('預覽尺寸', apply, 'hm-outline'),
    );
    return box;
  }
  function sortable(list, k, isQuick) {
    const i = list.indexOf(k),
      title = isQuick ? quickName(k) : labels[k],
      row = node('div', undefined, 'hm-sort'),
      label = node('span', title, 'hm-grow');
    row.id = 'hm-sort-' + k;
    row.tabIndex = -1;
    function reorder(from, to) {
      if (!flushSize() || !list.includes(from) || !list.includes(to)) return;
      if (isQuick) {
        draft.homeQuick = move(list, from, to);
        redrawEditor();
      } else {
        order = move(list, from, to);
        syncOrder();
      }
      $('hm-sort-' + from)?.focus();
      announce(title + ' 已更新排列');
    }
    if (i >= 0) {
      row.draggable = true;
      row.append(icon('menu', 14));
      window.studioLayoutEditor?.bind(row, k, { enabled: () => !!draft, drop: reorder });
    }
    if (!isQuick) {
      const check = node('input');
      check.id = 'hm-toggle-' + k;
      check.type = 'checkbox';
      check.checked = draft.homeWidgets.includes(k);
      check.setAttribute('aria-label', '顯示' + title);
      check.addEventListener('change', () => setVisible(k, check.checked));
      const choose = button(title, () => chooseSize(k), 'hm-sort-title');
      choose.setAttribute('aria-expanded', String(editingKey === k));
      choose.append(
        node(
          'small',
          spanFor(draft, k) + ' 欄 · ' + (draft.homeWidgetHeights[k] ? draft.homeWidgetHeights[k] + ' px' : '自動高度'),
        ),
      );
      row.append(check, choose);
    } else row.append(tile(quickIcons[k]), label);
    if (i >= 0)
      for (const delta of [-1, 1]) {
        const b = tool(delta < 0 ? 'up' : 'down', (delta < 0 ? '上移' : '下移') + title, () =>
          reorder(k, list[i + delta]),
        );
        b.disabled = i + delta < 0 || i + delta >= list.length;
        row.append(b);
      }
    if (isQuick) {
      const toggle = () => {
        draft.homeQuick = i >= 0 ? list.filter((x) => x !== k) : [...list, k];
        redrawEditor();
        $('hm-sort-' + k)?.focus();
      };
      row.append(i >= 0 ? tool('minus', '移除' + title, toggle) : button('加入', toggle, 'hm-link'));
    } else row.append(tool('sliders', '調整' + title, () => chooseSize(k)));
    return row;
  }
  function redrawVisibility() {
    for (const k of keys) if ($('hm-toggle-' + k)) $('hm-toggle-' + k).checked = draft.homeWidgets.includes(k);
  }
  function redrawEditor() {
    if (!draft) return;
    $('home-ed-layout').setAttribute('aria-pressed', String(!quickTab));
    $('home-ed-quick').setAttribute('aria-pressed', String(quickTab));
    $('home-quick-section').hidden = !quickTab;
    $('home-layout-section').hidden = quickTab;
    $('home-reset-tab').textContent = quickTab ? '還原入口' : '還原版面';
    $('home-columns').value = String(draft.homeColumns);
    $('home-limit').value = String(draft.homeItemLimit);
    const quick = $('home-quick-options'),
      options = $('home-widget-options'),
      map = $('home-map');
    quick.replaceChildren();
    options.replaceChildren();
    map.replaceChildren();
    if (quickTab) {
      $('home-show-quick').hidden = draft.homeWidgets.includes('quick');
      quick.append(node('h3', '已加入 · ' + draft.homeQuick.length));
      for (const k of draft.homeQuick) quick.append(sortable(draft.homeQuick, k, true));
      const available = quickKeys.filter((k) => !draft.homeQuick.includes(k));
      if (available.length) quick.append(node('h3', '其他入口'));
      for (const k of available) quick.append(sortable(draft.homeQuick, k, true));
    } else {
      map.style.setProperty('--hm-cols', draft.homeColumns);
      for (const k of draft.homeWidgets) {
        const b = button(labels[k], () => chooseSize(k), 'hm-map-cell');
        b.style.gridColumn = 'span ' + spanFor(draft, k);
        b.title = labels[k];
        b.setAttribute('aria-pressed', String(k === editingKey));
        map.append(b);
      }
      if (!draft.homeWidgets.length) map.textContent = '未顯示任何區塊';
      $('home-visible-count').textContent = '顯示區塊 · ' + draft.homeWidgets.length + ' / ' + keys.length;
      $('home-select-all').textContent = draft.homeWidgets.length === keys.length ? '全部隱藏' : '全部顯示';
      for (const k of order) {
        const wrap = node('div', undefined, 'hm-option');
        wrap.append(sortable(order, k, false));
        if (editingKey === k) wrap.append(sizeBox(k));
        options.append(wrap);
      }
    }
    render();
  }
  function openCustomize(tab = 'widgets') {
    if (callbacks.isBusy() || !window.notesUI.canLeave() || document.querySelector('dialog[open]')) return;
    closeMenu();
    stamp();
    startLayout = layout(saved());
    draft = layout(saved());
    quickTab = tab === 'quick';
    editingKey = '';
    order = [...draft.homeWidgets, ...keys.filter((k) => !draft.homeWidgets.includes(k))];
    announce();
    $('home-custom-dialog').showModal();
    redrawEditor();
    $('home-custom-dialog').querySelector('.hm-drawer-body').scrollTop = 0;
    $(quickTab ? 'home-ed-quick' : 'home-ed-layout').focus();
  }
  function endEdit() {
    if (!draft) return;
    draft = null;
    editingKey = '';
    $('home-preview').replaceChildren();
    render();
    if (!$('home-page').classList.contains('hidden') && !data) void refresh();
  }
  function saveEditor() {
    if (!draft || !flushSize()) return;
    if (JSON.stringify(layout(saved())) !== JSON.stringify(startLayout)) {
      announce('首頁設定已在其他位置變更，請取消後重新開啟。');
      return;
    }
    draft.homeColumns = Number($('home-columns').value);
    draft.homeItemLimit = Number($('home-limit').value);
    try {
      window.settingsUI.update(layout(draft), { requireSave: true });
    } catch {
      announce('無法儲存版面，請檢查本機儲存空間再試。');
      return;
    }
    undo = startLayout;
    $('home-custom-dialog').close();
    endEdit();
    $('home-undo').hidden = false;
    callbacks.showToast?.('已儲存首頁版面');
  }
  function resetOrder(original, resetSize) {
    order = [...(original ? legacy : keys)];
    editingKey = '';
    draft.homeWidgets = [...order];
    if (!original) draft.homeColumns = 2;
    if (resetSize) {
      draft.homeWidgetSpans = original ? { quick: 1, overview: 1 } : {};
      if (!original) draft.homeWidgetHeights = {};
    } else draft.homeItemLimit = 5;
    announce('按「套用」儲存，或取消變更。');
    redrawEditor();
  }
  function initEditor() {
    const dlg = $('home-custom-dialog');
    dlg.addEventListener('close', () => {
      if (!dlg.open) endEdit();
    });
    for (const id of ['home-custom-cancel', 'home-custom-close'])
      $(id).addEventListener('click', () => {
        dlg.close();
        endEdit();
      });
    action('home-custom-save', saveEditor);
    for (const id of ['home-ed-layout', 'home-ed-quick'])
      action(id, () => {
        if (!flushSize()) return;
        quickTab = id === 'home-ed-quick';
        editingKey = '';
        redrawEditor();
        dlg.querySelector('.hm-drawer-body').scrollTop = 0;
      });
    for (const [id, k] of [
      ['home-columns', 'homeColumns'],
      ['home-limit', 'homeItemLimit'],
    ])
      $(id).addEventListener('change', () => {
        if (!flushSize()) {
          $(id).value = String(draft[k]);
          return;
        }
        draft[k] = Number($(id).value);
        redrawEditor();
      });
    action('home-select-all', showAll);
    action('home-show-quick', () => setVisible('quick', true));
    action('home-legacy', () => resetOrder(true, true));
    action('home-custom-reset', () => resetOrder(false, false));
    action('home-reset-size', () => resetOrder(false, true));
    action('home-reset-tab', () => {
      if (quickTab) {
        draft.homeQuick = [...model.DEFAULTS.homeQuick];
        redrawEditor();
      } else {
        draft.homeItemLimit = 5;
        resetOrder(false, true);
      }
    });
    action('home-undo', () => {
      if (!undo) return;
      const snapshot = undo;
      window.settingsUI.update(snapshot, { requireSave: true });
      undo = null;
      $('home-undo').hidden = true;
      callbacks.showToast?.('已復原首頁版面');
    });
  }

  function init(options) {
    callbacks = options;
    for (const el of document.querySelectorAll('[data-hm-icon]'))
      el.prepend(icon(el.getAttribute('data-hm-icon'), el.classList.contains('hn-logo') ? 33 : 17));
    renderDirectory();
    initEditor();
    stamp();
    $('home-function-search').addEventListener('input', renderDirectory);
    action('home-customize', () => openCustomize());
    action('home-settings', () => window.settingsUI.openCategory('home'));
    for (const [id, key] of Object.entries({
      'home-find': 'find',
      'home-guide': 'guide',
      'home-quick-settings': 'floatsetting',
      'home-everything': 'track',
      'home-new-draft': 'newdraft',
      'home-workspace': 'ws',
      'home-about': 'info',
      'home-info': 'info',
    }))
      action(id, () => quickAction(key));
    action('home-keys', () => window.settingsUI.openCategory('shortcuts'));
    action('home-layout-edit', () => {
      layoutKey = null;
      window.settingsUI.update({ layoutEditing: !saved().layoutEditing });
    });
    $('home-layout-columns').addEventListener('change', () =>
      window.settingsUI.update({ homeColumns: +$('home-layout-columns').value }),
    );
    action('home-layout-reset', () => {
      layoutKey = null;
      window.settingsUI.update({ homeWidgets: [...keys], homeColumns: 2, homeWidgetHeights: {}, homeWidgetSpans: {} });
    });
    action('tab-home', () => page('home'));
    action('home-refresh', refresh);
    action('home-retry', refresh);
    $('home-search-form').addEventListener('submit', (e) => {
      e.preventDefault();
      if (!callbacks.isBusy()) window.appSearchUI.searchFor($('home-search-query').value);
    });
    const changed = () => {
      if (!$('home-page').classList.contains('hidden')) void refresh();
    };
    window.everythingAPI?.onTrackingChanged(changed);
    window.favoritesAPI.onChanged(changed);
    window.workspaceAPI.onChanged(changed);
    window.workspaceAPI.onToolsChanged?.(changed);
    window.addEventListener?.('resize', () => {
      closeMenu();
      fitQuick();
    });
    $('home-page').addEventListener('keydown', (e) => {
      if (
        e.defaultPrevented ||
        e.isComposing ||
        e.altKey ||
        e.repeat ||
        e.shiftKey ||
        !(e.ctrlKey || e.metaKey) ||
        e.key.toLowerCase() !== 'f'
      )
        return;
      e.preventDefault();
      $('home-search-query').focus();
      $('home-search-query').select();
    });
  }
  window.homeUI = Object.freeze({
    init,
    activate: refresh,
    openCustomize,
    openFeature,
    settingsChanged: () => {
      undo = null;
      $('home-undo').hidden = true;
      render();
    },
  });
})();
