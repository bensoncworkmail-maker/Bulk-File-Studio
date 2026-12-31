'use strict';
// Only UI coordinates are local to this view. Never persist search terms, paths or form drafts here.
(() => {
  const KEY = 'bfs-settings-layout-v1';
  const clamp = (n) => Math.min(360, Math.max(224, Math.round(n)));
  function read(storage, sections) {
    const value = { folded: [], positions: {}, width: null, hideRail: false };
    try {
      const raw = JSON.parse(storage.getItem(KEY));
      if (raw && typeof raw === 'object') {
        if (Number.isFinite(raw.width)) value.width = clamp(raw.width);
        value.hideRail = raw.hideRail === true;
        for (const [, first, ...ids] of sections) {
          // Before the split, 'notes' also controlled the file and comparison group.
          if (Array.isArray(raw.folded)) {
            const inherited = first === 'workspace' && raw.grouping !== 2 && raw.folded.includes('notes');
            if (raw.folded.includes(first) || inherited) value.folded.push(first);
          }
          for (const id of [first, ...ids]) {
            const index = raw.positions?.[id];
            if (Number.isSafeInteger(index) && index >= 0) value.positions[id] = index;
          }
        }
      }
    } catch {}
    return value;
  }
  function mount({ side, head, main, footer, sections }) {
    const { el, btn } = window.settingsCenter;
    let prefs = read({ getItem: (k) => localStorage.getItem(k) }, sections);
    const save = () => {
      try {
        localStorage.setItem(KEY, JSON.stringify({...prefs, grouping: 2}));
      } catch {
        document.getElementById('settings-save-status').textContent = '無法儲存設定中心版面，僅本次生效';
      }
    };
    const grip = el('div', 'sc-resize');
    side.after(grip);
    grip.tabIndex = 0;
    for (const [k, v] of Object.entries({
      role: 'separator',
      'aria-orientation': 'vertical',
      'aria-label': '設定分類寬度',
      'aria-valuemin': 224,
      'aria-valuemax': 360,
      title: '拖曳或使用左右方向鍵調整，雙擊還原',
    }))
      grip.setAttribute(k, v);
    function width(n) {
      prefs.width = n === null ? null : clamp(n);
      if (prefs.width === null) side.style.removeProperty('--sc-width');
      else side.style.setProperty('--sc-width', prefs.width + 'px');
      grip.setAttribute('aria-valuenow', prefs.width ?? Math.min(250, clamp(window.innerWidth * 0.165)));
    }
    width(prefs.width);
    window.addEventListener('resize', () => {
      if (prefs.width === null) width(null);
    });
    let drag;
    grip.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || drag) return;
      drag = { id: e.pointerId, x: e.clientX, width: side.offsetWidth, old: prefs.width };
      grip.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    grip.addEventListener('pointermove', (e) => {
      if (drag?.id === e.pointerId) width(drag.width + e.clientX - drag.x);
    });
    grip.addEventListener('pointercancel', (e) => {
      if (drag?.id === e.pointerId) {
        width(drag.old);
        drag = null;
      }
    });
    grip.addEventListener('lostpointercapture', (e) => {
      if (drag?.id === e.pointerId) {
        drag = null;
        save();
      }
    });
    grip.addEventListener('dblclick', () => {
      width(null);
      save();
    });
    grip.addEventListener('keydown', (e) => {
      const next = {
        ArrowLeft: side.offsetWidth - 12,
        ArrowRight: side.offsetWidth + 12,
        Home: 224,
        End: 360,
        Enter: null,
      }[e.key];
      if (next === undefined) return;
      e.stopPropagation();
      e.preventDefault();
      width(next);
      save();
    });
    const toggle = btn(
      '收合設定摘要',
      'panel',
      () => {
        prefs.hideRail = !prefs.hideRail;
        paint();
        save();
      },
      'sc-icon sc-rail-toggle'
    );
    head.append(toggle);
    let railNode, available;
    function paint() {
      if (!railNode) return;
      const show = available && !prefs.hideRail;
      toggle.hidden = !available;
      railNode.hidden = !show;
      main.classList.toggle('sc-single', !show);
      toggle.setAttribute('aria-expanded', String(show));
      toggle.setAttribute('aria-label', (toggle.title = show ? '收合設定摘要' : '展開設定摘要'));
      toggle.setAttribute('aria-controls', railNode.id);
      if (show) window.settingsCenter.refresh();
    }
    // Leave the two owners intact, including their error messages. Combine routine acknowledgements.
    const local = document.getElementById('settings-save-status'),
      desktop = document.getElementById('desktop-settings-status');
    const ok = new Set([
      '設定會保留至下次啟動',
      '設定已自動儲存',
      '視窗與浮動工具設定已儲存',
      '設定已儲存',
      '全域快捷鍵已儲存',
      '',
    ]);
    function status() {
      const native = desktop.textContent.trim(),
        ui = local.textContent.trim();
      const showNative = !!native && (!ok.has(native) || ui === '設定會保留至下次啟動');
      desktop.hidden = !showNative;
      local.hidden = showNative && ok.has(ui);
      footer.classList.toggle('sc-attention', !ok.has(ui) || !ok.has(native));
    }
    const observer = new MutationObserver(status);
    for (const target of [local, desktop])
      observer.observe(target, { childList: true, subtree: true, characterData: true });
    status();
    return {
      folded: (id) => prefs.folded.includes(id),
      fold(id, closed) {
        prefs.folded = prefs.folded.filter((v) => v !== id);
        if (closed) prefs.folded.push(id);
        save();
      },
      position: (id, len) => (prefs.positions[id] < len ? prefs.positions[id] : 0),
      remember(id, index) {
        if (index === (prefs.positions[id] ?? 0)) return;
        prefs.positions[id] = index;
        save();
      },
      rail(node, enabled) {
        railNode = node;
        node.id = 'sc-rail';
        available = enabled;
        paint();
      },
      reset() {
        prefs = { folded: [], positions: {}, width: null, hideRail: false };
        width(null);
        paint();
        save();
      },
    };
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { read };
  else window.settingsLayout = Object.freeze({ mount });
})();
