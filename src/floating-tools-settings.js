'use strict';
(() => {
  function mount(root, api) {
    function node(tag, text) {
      const el = document.createElement(tag);
      if (text !== undefined) el.textContent = text;
      return el;
    }
    const controls = new Map(),
      dirty = new Set(),
      status = node('p');
    function markPending() {
      const card = root.closest?.('.settings-card');
      if (card) card.dataset.scApply = 'panel-size-' + (dirty.values().next().value || controls.keys().next().value);
      if (!card) return;
      // One pending-settings link per card. Focus the first unapplied tool, in edit order.
      const previous = card.dataset.pendingTool;
      const next = dirty.size ? card.dataset.scApply : '';
      if (previous && previous !== next) window.settingsCenter?.pending(previous, false);
      card.dataset.pendingTool = next;
      if (next) window.settingsCenter?.pending(next, true);
    }
    status.setAttribute('role', 'status');
    const note = node(
      'p',
      '獨立釘選會在工具列隱藏後保留視窗。置頂可讓視窗顯示在其他視窗之上。位置、置頂與不透明度會自動儲存，寬高請按「套用尺寸」。',
    );
    note.className = 'rule-hint';
    root.append(note, status);
    let settings,
      busy = false;
    function lock(value) {
      busy = value;
      root.setAttribute('aria-busy', String(value));
      for (const field of root.querySelectorAll('input,select,button')) field.disabled = value;
    }
    function sync(value) {
      settings = value;
      for (const [kind, row] of controls) {
        const prefs = value.floatingToolLayout?.[kind] || {};
        row.placement.value = prefs.placement || 'quick';
        row.topmost.checked = prefs.topmost !== false;
        const opacity = String(prefs.opacity || 100);
        if (!Array.from(row.opacity.options || row.opacity.children).some((option) => option.value === opacity)) {
          const option = node('option', opacity + '%');
          option.value = opacity;
          row.opacity.append(option);
        }
        row.opacity.value = opacity;
        if (!dirty.has(kind)) {
          for (const key of ['width', 'height']) row[key].value = prefs.panelSize?.[key] ?? '';
          row.message.textContent = prefs.panelSize
            ? prefs.panelSize.width + ' × ' + prefs.panelSize.height + ' px'
            : '自動尺寸';
        }
      }
    }
    async function save(kind, patch) {
      if (busy || !settings) return;
      const row = controls.get(kind);
      const focus = document.activeElement;
      lock(true);
      try {
        const result = await api.patchToolLayout(kind, patch);
        if (Object.hasOwn(patch, 'panelSize')) {
          dirty.delete(kind);
          markPending();
        }
        sync(result.settings);
        status.textContent = result.warning || row.title + '設定已儲存';
      } catch (error) {
        status.textContent = error.message;
        sync(settings);
        row.message.textContent = error.message;
      } finally {
        lock(false);
        if (focus && root.contains?.(focus) && document.activeElement === document.body) focus.focus();
      }
    }
    function select(group, label, values, change) {
      const row = node('label', label + ' '),
        field = node('select');
      for (const [value, text] of values) {
        const option = node('option', text);
        option.value = value;
        field.append(option);
      }
      field.setAttribute('aria-label', label);
      row.append(field);
      group.append(row);
      field.addEventListener('change', () => change(field.value));
      return field;
    }
    for (const [kind, title] of Object.entries(window.floatingToolLayout.TOOLS)) {
      if (kind === 'snippets') continue;
      const section = node('section'),
        heading = node('h3', title),
        config = node('div'),
        group = node('fieldset');
      section.className = 'desktop-tool-preferences';
      section.append(heading, config, group);
      root.append(section);
      const placement = select(
        config,
        title + '顯示位置',
        [
          ['quick', '獨立視窗'],
          ['pinned', '獨立釘選'],
          ['main', '只在主程式'],
        ],
        (value) => save(kind, { placement: value, pinned: value === 'pinned', visible: value === 'pinned' }),
      );
      const opacity = select(
        config,
        title + '不透明度',
        [
          [100, '100%'],
          [95, '95%'],
          [80, '80%'],
          [65, '65%'],
        ],
        (value) => save(kind, { opacity: Number(value) }),
      );
      const label = node('label'),
        topmost = node('input');
      topmost.type = 'checkbox';
      label.className = 'check-row';
      label.append(topmost, node('span', title + '獨立面板保持置頂'));
      config.append(label);
      topmost.addEventListener('change', () => save(kind, { topmost: topmost.checked }));
      const message = node('span'),
        fields = { title, placement, topmost, opacity, message };
      message.setAttribute('role', 'status');
      group.append(node('legend', title + '面板尺寸'));
      for (const [key, name, min, max] of [
        ['width', '寬度', 380, 1600],
        ['height', '高度', 360, 1200],
      ]) {
        const row = node('label', name + ' '),
          field = node('input');
        field.type = 'number';
        field.min = String(min);
        field.max = String(max);
        field.step = '1';
        field.placeholder = key === 'width' ? '420' : '520';
        field.setAttribute('aria-label', title + '面板' + name);
        field.addEventListener('input', () => {
          dirty.add(kind);
          markPending();
          message.textContent = '尺寸待套用';
        });
        row.append(field);
        group.append(row);
        fields[key] = field;
      }
      const apply = node('button', '套用尺寸'),
        reset = node('button', '還原自動尺寸');
      apply.id = 'panel-size-' + kind;
      apply.setAttribute('aria-label', title + '套用尺寸');
      reset.setAttribute('aria-label', title + '還原自動尺寸');
      apply.className = 'btn btn-secondary';
      reset.className = 'btn btn-ghost';
      apply.type = reset.type = 'button';
      group.append(apply, reset, message);
      controls.set(kind, fields);
      apply.addEventListener('click', () => {
        const width = Number(fields.width.value),
          height = Number(fields.height.value);
        const badWidth = !Number.isInteger(width) || width < 380 || width > 1600;
        if (badWidth || !Number.isInteger(height) || height < 360 || height > 1200) {
          message.textContent = '寬度請輸入 380–1600，高度請輸入 360–1200。';
          (badWidth ? fields.width : fields.height).focus?.();
          return;
        }
        return save(kind, { panelSize: { width, height } });
      });
      reset.addEventListener('click', () => save(kind, { panelSize: null }));
    }
    if (api.retryShortcuts) {
      const retry = node('button', '重新註冊快捷鍵');
      retry.type = 'button';
      retry.className = 'btn btn-secondary';
      retry.addEventListener('click', async () => {
        retry.disabled = true;
        try {
          const result = await api.retryShortcuts();
          status.textContent = result.warning || '快捷鍵已重新註冊';
        } catch (error) {
          status.textContent = error.message;
        } finally {
          retry.disabled = false;
        }
      });
      root.append(retry);
    }
    markPending();
    lock(true);
    api
      .get()
      .then((value) => {
        if (!settings) sync(value);
        lock(false);
      })
      .catch((error) => {
        status.textContent = error.message;
      });
    api.onChanged?.((payload) => {
      if (payload.settings) sync(payload.settings);
    });
    return { sync };
  }
  window.floatingToolsSettings = { mount };
  const root = document.getElementById('settings-floating-tool-layout');
  if (root) mount(root, window.desktopAPI);
})();
