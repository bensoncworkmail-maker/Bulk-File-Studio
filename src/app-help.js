'use strict';
(() => {
  const $ = (id) => document.getElementById(id);
  function init({ isBusy = () => false, showFailure = () => {} } = {}) {
    const finder = $('function-finder-dialog'),
      guide = $('user-guide-dialog'),
      search = $('function-finder-search'),
      results = $('function-finder-results'),
      tabs = $('function-finder-tabs');
    const directory = window.studioFunctionDirectory,
      categories = ['全部', ...new Set(directory.entries.map((x) => x.group))];
    let guideView,
      running = false,
      buttons = [],
      matches = [],
      group = '全部';
    const blocked = () => isBusy() || running;
    const hasDialog = () => document.querySelector('dialog[open]');
    const control = (title, action) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = title;
      b.addEventListener('click', action);
      return b;
    };
    function open(dialog) {
      if (blocked() || hasDialog()) return false;
      const trigger = document.activeElement;
      dialog.showModal();
      const restore = () => {
        dialog.removeEventListener?.('close', restore);
        if (
          !running &&
          !hasDialog() &&
          trigger?.isConnected !== false &&
          (!document.activeElement ||
            document.activeElement === document.body ||
            trigger === document.activeElement ||
            dialog.contains(document.activeElement))
        )
          trigger?.focus();
      };
      dialog.addEventListener('close', restore);
      return true;
    }
    async function navigate(item, dlg) {
      if (!item || blocked()) return;
      running = true;
      dlg.close();
      try {
        const result = await window.homeUI.openFeature(item);
        if (result === false && !hasDialog()) {
          dlg.showModal();
          if (dlg === finder) search.focus();
          else guideView.focus();
        }
      } catch (error) {
        showFailure('無法開啟功能', error);
      } finally {
        running = false;
      }
    }
    function render() {
      matches = directory.search(search.value).filter((x) => group === '全部' || x.group === group);
      buttons = [];
      results.replaceChildren();
      results.scrollTop = 0;
      for (const b of tabs.children) b.setAttribute('aria-pressed', String(b.textContent === group));
      $('function-finder-count').textContent =
        matches.length + ' 項功能' + (search.value.trim() && matches.length ? ' · Enter 開啟第一項' : '');
      for (const item of matches) {
        const b = control('', () => navigate(item, finder)),
          label = document.createElement('strong'),
          description = document.createElement('small'),
          kind = document.createElement('span');
        b.className = 'function-finder-result';
        kind.className = 'function-finder-group';
        kind.textContent = item.group;
        label.textContent = item.title;
        description.textContent = item.description;
        const ic = window.searchStudio?.ic(
          {
            favorites: 'star',
            rename: 'folder',
            planning: 'calendar',
            tracking: 'search',
            zip: 'zip',
            notes: 'sheet',
            snippets: 'file',
            info: 'info',
            'file-compare': 'copy',
            search: 'search',
          }[item.page] ||
            (item.draft
              ? 'draft'
              : item.reminders
                ? 'bell'
                : item.settings
                  ? 'settings'
                  : item.tracking
                    ? 'search'
                    : 'all'),
          19,
        );
        if (ic) kind.prepend(ic);
        b.append(kind, label, description);
        results.append(b);
        buttons.push(b);
      }
      if (!buttons.length) {
        const empty = document.createElement('div');
        empty.className = 'hn-nothing';
        const hint = document.createElement('p');
        hint.textContent = '找不到功能，請試試其他關鍵字。';
        empty.append(hint, control('清除搜尋及篩選', reset));
        results.append(empty);
      }
    }
    function reset() {
      group = '全部';
      search.value = '';
      render();
      search.focus();
    }
    for (const name of categories)
      tabs.append(
        control(name, () => {
          group = name;
          render();
          search.focus();
        }),
      );
    function showFinder() {
      if (open(finder)) reset();
    }
    function showGuide() {
      if (!open(guide)) return;
      if (!guideView) {
        const root = $('user-guide-root');
        guideView = window.userGuideUI.mount(root, {
          openFeature: (title) =>
            navigate(
              directory.entries.find((x) => x.title === title),
              guide,
            ),
          reader: true,
        });
        for (const table of root.querySelectorAll('table')) window.tableSelection?.enhance(table);
      }
      guideView.focus();
    }
    $('app-guide').addEventListener('click', showGuide);
    $('app-function-finder').addEventListener('click', showFinder);
    $('function-finder-close').addEventListener('click', () => finder.close());
    $('user-guide-close').addEventListener('click', () => guide.close());
    $('user-guide-print').addEventListener('click', () => guideView?.print?.());
    $('function-finder-guide').addEventListener('click', () => {
      if (!blocked()) {
        finder.close();
        showGuide();
      }
    });
    search.addEventListener('input', render);
    search.addEventListener('keydown', (e) => {
      if (e.isComposing || e.repeat || e.altKey || e.ctrlKey || e.metaKey || e.keyCode === 229) return;
      if (['ArrowUp', 'ArrowDown'].includes(e.key) && buttons.length) {
        e.preventDefault();
        buttons[e.key === 'ArrowDown' ? 0 : buttons.length - 1].focus();
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        if (search.value.trim()) void navigate(matches[0], finder);
      }
    });
    results.addEventListener('keydown', (e) => {
      if (
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.isComposing ||
        !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)
      )
        return;
      const i = buttons.indexOf(document.activeElement);
      if (i < 0) return;
      e.preventDefault();
      const j = e.key === 'Home' ? 0 : e.key === 'End' ? buttons.length - 1 : i + (e.key === 'ArrowDown' ? 1 : -1);
      if (j < 0) search.focus();
      else buttons[j % buttons.length].focus();
    });
    document.addEventListener('keydown', (e) => {
      if (e.defaultPrevented || e.isComposing || e.keyCode === 229 || e.repeat || e.altKey || e.shiftKey || blocked())
        return;
      const k = e.key.toLowerCase(),
        ctrl = e.ctrlKey || e.metaKey,
        dlg = hasDialog();
      if (ctrl && k === 'f') {
        const input =
          dlg === finder
            ? search
            : dlg === guide
              ? guide.querySelector('input[type="search"]')
              : !dlg && !$('info-page').classList.contains('hidden')
                ? $('info-history-search')
                : !dlg && !$('home-page').classList.contains('hidden')
                  ? $('home-search-query')
                  : null;
        if (input) {
          e.preventDefault();
          if (input.id === 'info-history-search') $('info-show-history').click();
          input.focus();
          input.select?.();
        }
        return;
      }
      if (
        !dlg &&
        k === 'escape' &&
        !$('info-page').classList.contains('hidden') &&
        !document.querySelector('input:focus')
      ) {
        $('info-close').click();
        return;
      }
      if (dlg) return;
      if (k === 'f1' && !ctrl) {
        e.preventDefault();
        showGuide();
      } else if (ctrl && k === 'k') {
        e.preventDefault();
        showFinder();
      }
    });
    return { showGuide, showFinder };
  }
  window.appHelpUI = Object.freeze({ init });
})();
