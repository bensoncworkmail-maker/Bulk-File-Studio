'use strict';
// The Favorites manager and the legacy toolbar editor refer to the same IDs.
// The settings service, not the renderer, applies each operation against the latest list.
(() => {
  const { el, button, icon, setTheme } = window.favoritesQuickView;
  const api = window.desktopAPI,
    Q = window.favoritesQuickModel;
  const get = (id) => document.getElementById(id);
  const profiles = (settings) => settings.floatingQuickActions.filter((a) => a.type === 'open-tag-menu');
  let manager,
    opening = false,
    report;
  function summary(settings) {
    const list = profiles(settings);
    get('favorite-panels-summary').textContent =
      '共 ' +
      list.length +
      ' 個面板 · 工具列按鈕 ' +
      list.filter((a) => a.enabled).length +
      ' 個' +
      (settings.floatingShowQuickActions ? '' : '（工具列快捷按鈕總開關已關閉）');
  }
  async function open() {
    if (manager?.dialog.open) {
      manager.dialog.focus();
      return;
    }
    if (opening) return;
    opening = true;
    const dialog = el('dialog'),
      host = el('div'),
      root = host.attachShadow({ mode: 'open' });
    const $ = (id) => root.getElementById(id);
    const style = el('link');
    style.rel = 'stylesheet';
    style.href = 'favorites-quick.css';
    dialog.id = 'favorites-quick-manager';
    dialog.setAttribute('aria-label', '我的收藏快速面板管理');
    const controls = window.favoritePanelControls.menus(root);
    const status = (s, error = false) => {
      $('localStatus').textContent = s;
      $('localStatus').classList.toggle('error', error);
    };
    let settings,
      labels,
      busy = false;
    function close() {
      controls.close();
      dialog.close();
      dialog.remove();
      if (manager?.dialog === dialog) manager = null;
    }
    function edit(previous = null, source = null) {
      if (busy) return;
      controls.close();
      window.favoritesQuickSettings
        .open({
          previous,
          source,
          complete: (result, error, launch) => {
            if (error) {
              report('試用面板未完成', error);
              return;
            }
            $('manageSearch').value = '';
            $('manageFilter').value = '';
            refresh(result.settings);
            status(result.warning || '面板已儲存。');
            if (launch) close();
          },
        })
        .catch((e) => status(e.message, true));
    }
    async function apply(job, target, op = 'more') {
      if (busy) return;
      busy = true;
      $('manage').inert = true;
      try {
        const result = await job();
        refresh(result.settings);
        status(result.warning || '已儲存變更。');
      } catch (e) {
        refresh(await api.get());
        status(e.message, true);
      } finally {
        busy = false;
        $('manage').inert = false;
        (
          (target && root.querySelector('[data-profile="' + target + '"] [data-op="' + op + '"]')) ||
          $('manageSearch')
        ).focus({ preventScroll: true });
      }
    }
    function change(previous, op, neighbor) {
      if (
        op === 'remove' &&
        !window.confirm('移除「' + previous.label + '」的面板、快捷鍵和工具列按鈕？原有收藏及檔案會保留。')
      )
        return;
      return apply(
        () => api.manageFavoriteAction({ previous, op, neighbor: neighbor?.id }),
        previous.id,
        op === 'visible' ? 'visible' : 'more'
      );
    }
    async function launch(action) {
      try {
        await api.runQuickAction(action.id);
        close();
      } catch (e) {
        status(e.message, true);
      }
    }
    function more(action, b, point) {
      const rows = profiles(settings),
        i = rows.indexOf(action);
      const move = (direction, near, text, icon) => ({
        label: text,
        icon,
        run: () => change(action, direction, near),
        disabled: !near,
      });
      controls.open(
        b,
        action.label,
        [
          { label: '試用面板', icon: 'play', run: () => launch(action) },
          { label: '編輯設定', icon: 'pen', run: () => edit(action) },
          { label: '複製面板…', icon: 'copy', run: () => edit(null, action), disabled: $('create').disabled },
          null,
          move('up', rows[i - 1], '上移', 'up'),
          move('down', rows[i + 1], '下移', 'lower'),
          null,
          { label: '移除面板…', icon: 'trash', run: () => change(action, 'remove'), danger: true },
        ],
        point
      );
    }
    function tags(action) {
      return Q.keys(action)
        .map((key) =>
          key === null ? '全部收藏' : key === '' ? '未分類' : labels.get(Q.keyOf(key)) || key + '（已失效）'
        )
        .join('、');
    }
    function row(a) {
      const native = a.favoriteView !== 'panel',
        names = tags(a),
        label = el('strong', 'trunc', a.label),
        scope = el('small', 'trunc', names);
      label.title = a.label;
      scope.title = names;
      const summary = el(
        'div',
        'summary',
        el('span', 'square' + (native ? ' slate' : ''), a.icon || icon('star')),
        el('div', 'grow', el('div', 'flex', label), scope)
      );
      const kind = el(
        'div',
        'pro-mode',
        icon(native ? 'menu' : 'panes', 's'),
        native ? '原生選單' : '獨立快速面板'
      );
      const key = el(
        'div',
        'pkeys',
        a.shortcut
          ? el(
              'span',
              'caps',
              ...window.globalShortcutModel
                .display(a.shortcut)
                .split('+')
                .map((k) => el('kbd', '', k))
            )
          : el('small', '', '未設定')
      );
      const toggle = button(
        '在浮動工具列顯示 ' + a.label,
        'ss show-on-bar',
        () => {
          if (a.enabled && !a.shortcut) {
            if (window.confirm('請先設定快捷鍵，保留直接開啟的入口。要編輯此面板嗎？')) edit(a);
          } else change(a, 'visible');
        },
        el('span', 'switch'),
        el('small', '', '工具列')
      );
      toggle.setAttribute('role', 'switch');
      toggle.setAttribute('aria-checked', String(a.enabled));
      toggle.dataset.op = 'visible';
      const extra = button(a.label + ' 的更多操作', 'icon', () => more(a, extra), icon('more'));
      extra.setAttribute('aria-haspopup', 'menu');
      extra.dataset.op = 'more';
      const editBtn = button('編輯 ' + a.label, 'btn', () => edit(a), '編輯');
      editBtn.dataset.op = 'edit';
      const trial = button('試用 ' + a.label, 'try', () => launch(a), icon('play', 's'), '試用');
      trial.dataset.op = 'try';
      const article = el(
        'article',
        'profile-grid entry',
        summary,
        kind,
        key,
        toggle,
        el('div', 'actrow', trial, editBtn, extra)
      );
      article.dataset.profile = a.id;
      article.oncontextmenu = (e) => {
        e.preventDefault();
        more(a, extra, { x: e.clientX, y: e.clientY });
      };
      article.onkeydown = (e) => {
        if (e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)) {
          e.preventDefault();
          more(a, e.target);
        }
      };
      return article;
    }
    function render() {
      controls.close();
      const q = $('manageSearch').value.toLocaleLowerCase().trim(),
        mode = $('manageFilter').value,
        all = profiles(settings);
      const rows = all.filter(
        (a) =>
          (!mode || mode === (a.favoriteView || 'native')) &&
          [a.label, tags(a), a.shortcut && window.globalShortcutModel.display(a.shortcut)]
            .join(' ')
            .toLocaleLowerCase()
            .includes(q)
      );
      $('managerSummary').textContent =
        (mode || q ? '符合 ' + rows.length + ' / ' : '共 ') +
        all.length +
        ' 個面板 · 工具列顯示 ' +
        all.filter((a) => a.enabled).length +
        ' 個';
      const empty = () =>
        el(
          'div',
          'empty',
          icon('panes'),
          el('strong', '', all.length ? '沒有符合的面板' : '尚未建立快速面板'),
          all.length
            ? button(
                '清除篩選',
                'link',
                () => {
                  $('manageSearch').value = '';
                  $('manageFilter').value = '';
                  render();
                },
                '清除篩選'
              )
            : el('small', '', '按「新增快速面板」選取收藏標籤。')
        );
      $('profileRows').replaceChildren(...(rows.length ? rows.map(row) : [empty()]));
    }
    function refresh(next) {
      settings = next;
      setTheme(host, settings);
      $('pinSource').setAttribute('aria-checked', String(next.desktopStickers.sources.favorites));
      $('barStyle').value = next.toolDesign;
      $('create').disabled = settings.floatingQuickActions.length >= window.quickActionsModel.LIMIT;
      status(
        $('create').disabled
          ? '已達快捷動作數量上限。'
          : next.floatingShowQuickActions
            ? '面板與快捷鍵可獨立使用。'
            : '自訂快捷按鈕已關閉，快捷鍵仍可使用。'
      );
      render();
    }
    try {
      const ready = new Promise((ok, fail) => {
        style.onload = ok;
        style.onerror = () => fail(Error('無法載入面板管理樣式。'));
      });
      root.append(style, get('favorites-manager-template').content.cloneNode(true));
      root.querySelectorAll('[data-ref]').forEach((n) => (n.id = n.dataset.ref));
      root.querySelectorAll('[data-ico]').forEach((n) => n.append(icon(n.dataset.ico)));
      dialog.append(host);
      document.body.append(dialog);
      const [snapshot, entries] = await Promise.all([api.get(), api.favoritesQuickTags(), ready]);
      labels = new Map(entries);
      $('create').onclick = () => edit();
      $('managerDone').onclick = $('closeManager').onclick = close;
      $('manageSearch').oninput = $('manageFilter').onchange = render;
      $('barStyle').onchange = (e) => {
        const toolDesign = e.target.value;
        apply(() => api.configure({ toolDesign }));
      };
      $('pinSource').onclick = () =>
        apply(async () => {
          const { desktopStickers: p } = await api.get();
          return api.configure({
            desktopStickers: { ...p, sources: { ...p.sources, favorites: !p.sources.favorites } },
          });
        });
      dialog.oncancel = (e) => {
        e.preventDefault();
        if (!busy) close();
      };
      dialog.onkeydown = (e) => {
        e.stopPropagation();
        if (e.key === 'Escape' && ($('manageSearch').value || $('manageFilter').value)) {
          e.preventDefault();
          $('manageSearch').value = '';
          $('manageFilter').value = '';
          render();
        }
        if (e.ctrlKey && e.key.toLowerCase() === 'f') {
          e.preventDefault();
          $('manageSearch').select();
          $('manageSearch').focus();
        }
      };
      manager = { dialog, refresh };
      refresh(snapshot);
      dialog.showModal();
      $('manageSearch').focus();
    } catch (e) {
      close();
      report('開啟快速面板設定', e);
    } finally {
      opening = false;
    }
  }
  function init({ showFailure }) {
    report = showFailure;
    get('favorite-panels-manage').onclick = get('floating-panels-manage').onclick = open;
    get('favorite-panels-add').onclick = () => window.quickActionsSettingsUI.openFavorite(null);
    const update = (settings) => {
      summary(settings);
      get('favorite-panels-add').disabled =
        settings.floatingQuickActions.length >= window.quickActionsModel.LIMIT;
      manager?.refresh(settings);
    };
    api.onChanged((payload) => {
      if (payload.settings) update(payload.settings);
    });
    api
      .get()
      .then(update)
      .catch((e) => report('讀取快速面板設定', e));
  }
  window.favoritePanelsManager = { open, init };
})();
