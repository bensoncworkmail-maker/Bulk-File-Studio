'use strict';
// Navigation is read-only. Values are read from the stores, never from unsaved form inputs.
(() => {
  const $ = (id) => document.getElementById(id),
    C = window.studioSettingsCatalog;
  const bindings = new Map(
    Object.entries({ ...C.controls, ...C.nativeControls }).map(([key, id]) => [id, key])
  );
  function create({ get, getNative, select, isBusy = () => false }) {
    const query = $('settings-query'),
      scope = $('settings-query-scope'),
      root = $('settings-query-results');
    const differences = $('settings-differences');
    const category = () => C.groups.find((item) => item.id === get().settingsTab) || C.groups[0];
    const inCategory = () => scope.value === 'current';
    const comparing = () => differences.getAttribute('aria-pressed') === 'true';
    const entries = [];
    for (const [category, ...ids] of C.sections)
      for (const id of ids) {
        const group = C.groups.find((g) => g.id === id);
        const panel = $('settings-panel-' + id);
        const cards = [...panel.querySelectorAll('.settings-card')];
        for (const [index, card] of cards.entries()) {
          const title = card.querySelector('h2')?.textContent || group.label;
          const section = C.labels[id]?.[index] || title;
          const add = (id, label) =>
            entries.push({
              id,
              key: bindings.get(id),
              label: label.trim(),
              section,
              title,
              category,
              group: group.id,
              groupLabel: group.label,
              keywords: group.keywords,
            });
          // These editors rebuild their rows. Resolve the live field only on activation.
          for (const [list, labels] of [
            ['floating-date-list', ['日期範圍類型', '按鈕名稱']],
            ['table-preset-list', ['表格快捷名稱', '表格快捷範圍']],
          ]) {
            if (card.querySelector('#' + list)) for (const label of labels) add(list, label);
          }
          if (card.querySelector('#settings-extension-info'))
            add('settings-extension-info', '副檔名與檔案格式');
          for (const label of card.querySelectorAll('label')) {
            if (label.hidden) continue;
            const control = label.querySelector('input[id],select[id],textarea[id]');
            if (!control) continue;
            // Omit live slider readouts so the first value isn't frozen in the search label.
            const span = label.querySelector('span');
            const name = span?.querySelector('[id]') ? span.firstChild?.textContent : span?.textContent;
            add(
              control.id,
              name ||
                control.getAttribute('aria-label') ||
                (control.type === 'checkbox' && label.textContent.trim()) ||
                section
            );
          }
          for (const control of card.querySelectorAll('button[id]')) {
            if (
              !control.id.startsWith('sb-') &&
              !control.id.startsWith('sc-') &&
              !['backup-trial-preview', 'backup-restore', 'backup-cancel'].includes(control.id)
            ) {
              add(control.id, control.textContent || control.getAttribute('aria-label') || section);
            }
          }
        }
      }
    const center = window.settingsCenter?.mount({ isBusy });
    differences.hidden = !center;
    function reveal(item) {
      if (isBusy()) return;
      clear();
      select(item.group);
      const container = $(item.id);
      const preset = ['floating-date-list', 'table-preset-list'].includes(item.id);
      const target = preset
        ? container?.querySelector('[aria-label="' + item.label + '"]') || $(item.id.replace('-list', '-add'))
        : container;
      if (!target) return;
      const field = target.closest('label') || target;
      for (let parent = target.parentElement; parent; parent = parent.parentElement)
        if (parent.tagName === 'DETAILS') parent.open = true;
      center?.reveal(target);
      field.classList.add('settings-target');
      target.scrollIntoView?.({ block: 'center', behavior: 'instant' });
      if (target.disabled) {
        field.tabIndex = -1;
        field.focus();
      } else target.focus();
      setTimeout(() => field.classList.remove('settings-target'), 1800);
    }

    function display(item, value) {
      if (typeof value === 'boolean') return value ? '開啟' : '關閉';
      // Never duplicate user-supplied names, saved queries or paths in the popover.
      if (['everythingStartQuery', 'floatingDropTag'].includes(item.key)) return value ? '已指定' : '未指定';
      const element = $(item.id);
      if (element?.tagName === 'SELECT') {
        const option = [...element.querySelectorAll('option')].find((o) => o.value === String(value));
        return option?.textContent || '自訂';
      }
      if (window.globalShortcutModel.KEYS.includes(item.key))
        return window.globalShortcutModel.display(value) || '未設定';
      return String(value);
    }

    function search(refreshOnly = false) {
      const term = query.value.trim(),
        group = category(),
        local = inCategory(),
        compare = comparing();
      const searching = Boolean(term || compare);
      const renderer = get(),
        native = getNative();
      const partial = !native.defaults || !Object.hasOwn(native.values, 'toolDesign');
      const values = new Map();
      const relevant = local ? entries.filter((item) => item.group === group.id) : entries;
      for (const item of relevant) {
        if (!item.key) continue;
        const k = item.key,
          ui = Object.hasOwn(C.controls, k);
        const original = ui ? window.studioSettingsModel.DEFAULTS[k] : native.defaults?.[k];
        const value = ui ? renderer[k] : native.values[k];
        if (original !== undefined && value !== undefined) values.set(item, { original, value });
      }
      const changed = relevant.filter((item) => {
        const pair = values.get(item);
        return pair && pair.original !== pair.value;
      });
      $('settings-differences-count').textContent = partial ? '…' : String(changed.length);
      if (refreshOnly === true && (root.hidden || root.contains(document.activeElement))) return;
      query.placeholder = compare
        ? '篩選差異'
        : local
          ? '搜尋「' + group.label + '」'
          : center
            ? '搜尋設定'
            : '搜尋設定，例如卡片高度或快捷鍵';
      root.replaceChildren();
      root.hidden = !searching;
      $('settings-panels').hidden = !center && searching;
      $('settings-reset-category').hidden = (!center && searching) || group.id === 'data';
      center?.sync(group.id);
      const title = $('settings-group-title'),
        description = $('settings-group-description');
      if (!searching) {
        title.textContent = group.label;
        description.textContent = group.description;
        return;
      }
      const pool = compare ? changed : relevant;
      const results = term ? C.find(pool, term) : pool;
      if (!center) title.textContent = local ? '搜尋「' + group.label + '」' : '搜尋全部設定';
      const total = results.length + ' 項符合';
      if (center) {
        const info = document.createElement('strong');
        info.textContent = (local ? group.label : '全部設定') + ' · ' + total;
        root.append(info);
      } else description.textContent = total;
      if (compare) {
        const note = document.createElement('small');
        note.textContent = (partial ? '桌面偏好尚未載入，目前只比較主視窗設定。' : '') +
          '已比較 ' + values.size + ' 個直接設定欄位。快捷動作等專用表單、視窗記憶及待套用內容未計入。';
        root.append(note);
      }
      for (const item of results) {
        const button = document.createElement('button'),
          name = document.createElement('strong'),
          context = document.createElement('small');
        button.type = 'button';
        button.className = 'settings-search-result';
        button.setAttribute('aria-controls', item.id);
        name.textContent = item.label;
        context.textContent = item.groupLabel + ' ／ ' + item.section;
        button.append(name, context);
        const pair = values.get(item);
        if (pair) {
          const line = document.createElement('small');
          line.className = 'sc-value';
          line.textContent =
            '目前 ' +
            display(item, pair.value) +
            (pair.original === pair.value ? '（預設）' : '　預設 ' + display(item, pair.original));
          button.append(line);
        }
        button.addEventListener('click', () => reveal(item));
        root.append(button);
      }
      if (!results.length) {
        const empty = document.createElement('p');
        empty.className = 'notes-empty';
        empty.textContent =
          compare && !term
            ? '目前可比較的欄位均使用預設值。'
            : local
              ? '此分類找不到符合的設定，可切換為「全部設定」。'
              : '找不到設定，請試用其他關鍵字。';
        root.append(empty);
      }
    }
    function clear() {
      differences.setAttribute('aria-pressed', 'false');
      query.value = '';
      search();
    }
    differences.addEventListener('click', () => {
      differences.setAttribute('aria-pressed', String(!comparing()));
      search();
      query.focus();
    });
    query.addEventListener('input', search);
    query.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !event.isComposing && event.keyCode !== 229) {
        clear();
        event.preventDefault();
      }
    });
    scope.addEventListener('change', search);
    $('settings-query-clear').addEventListener('click', () => {
      clear();
      query.focus();
    });
    search();
    return Object.freeze({
      sync: search,
      syncValues: () => search(true),
      clear,
      beforeTab: () => {
        if (!inCategory() || comparing()) clear();
      },
    });
  }
  window.studioSettingsWorkbench = Object.freeze({ create });
})();
