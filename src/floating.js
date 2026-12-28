'use strict';
(() => {
  const api = window.desktopAPI;
  const $ = id => document.getElementById(id);
  const header = $('mini-header');
  const actions = $('mini-quick-actions');
  const focus = $('mini-focus');
  const status = $('mini-status');
  let statusTimer,quickSignature;
  let opacity = 1, opaqueOnFocus = true;

  function renderOpacity() {
    header.style.opacity = opaqueOnFocus && document.hasFocus() ? '1' : String(opacity);
  }
  window.addEventListener('focus', renderOpacity);
  window.addEventListener('blur', renderOpacity);

  function notify(message, timeout = 2500) {
    clearTimeout(statusTimer);
    status.textContent = message;
    status.hidden = !message;
    if (timeout) statusTimer = setTimeout(() => notify(''), timeout);
  }
  function report(error) {
    notify(String(error.message || error), 5000);
  }
  async function run(action) {
    try {
      const result = await action();
      if (result?.settings) render(result.settings);
      if (result?.notice) notify(result.notice);
      return result;
    } catch (error) { report(error); }
  }
  const anchor = button => {
    const bounds = button.getBoundingClientRect();
    return { x: bounds.left, y: bounds.bottom };
  };

  const rail = $('mini-rail'), previous = $('mini-prev'), nextStep = $('mini-next'), menu = $('mini-menu');
  const pending = new Set();
  function edges() {
    previous.disabled = rail.scrollLeft < 1;
    nextStep.disabled = rail.scrollWidth - rail.scrollLeft - rail.clientWidth < 1;
  }
  function measure() {
    // Always compare the intrinsic strip with the full available width, including the step buttons.
    const width = header.clientWidth - 2 * parseFloat(getComputedStyle(header).paddingLeft);
    const overflow = rail.scrollWidth > width + 0.5;
    previous.hidden = nextStep.hidden = !overflow;
    edges();
  }
  const observer = new ResizeObserver(measure);
  for (const target of [header, actions, focus, menu]) observer.observe(target);
  rail.addEventListener('scroll', edges);
  header.addEventListener('wheel', event => {
    if (rail.scrollWidth <= rail.clientWidth || event.ctrlKey) return;
    event.preventDefault();
    rail.scrollLeft += event.deltaX || event.deltaY;
  }, { passive: false });
  for (const [control, sign] of [[previous,-1], [nextStep,1]]) {
    control.addEventListener('click', () => { rail.scrollLeft += sign * Math.max(24, rail.clientWidth * .8); });
  }
  rail.addEventListener('keydown', event => {
    if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey || event.isComposing) return;
    const buttons = [...rail.querySelectorAll('button:not([hidden])')];
    const index = buttons.indexOf(event.target);
    const target = { ArrowLeft: index-1, ArrowRight: index+1, Home: 0, End: buttons.length-1 }[event.key];
    if (!buttons[target] || index < 0) return;
    event.preventDefault();
    buttons[target].focus();
  });
  rail.addEventListener('focusin', event => event.target.scrollIntoView({ inline:'nearest', block:'nearest' }));
  menu.addEventListener('click', () => void run(() => api.openFloatingHeaderMenu(anchor(menu))));

  function render(next) {
    document.documentElement.dataset.theme = next.theme;
    opacity = (next.floatingOpacity ?? 100) / 100;
    opaqueOnFocus = next.floatingOpaqueOnFocus;
    renderOpacity();
    focus.hidden = next.floatingShowFocusButton === false;
    focus.setAttribute('aria-pressed', String(next.focusMode));
    focus.textContent = next.focusMode ? '專注：開' : '專注：關';
    focus.title = next.focusMode ? '關閉專注模式' : '開啟專注模式';
    focus.setAttribute('aria-label',focus.title);
    const itemsToRender = next.floatingShowQuickActions ? next.floatingQuickActions.filter(item => item.enabled) : [];
    menu.hidden = !focus.hidden || itemsToRender.length !== 0;
    actions.hidden = !itemsToRender.length;
    const signature = JSON.stringify(itemsToRender);
    if (signature === quickSignature) return;
    quickSignature = signature;
    const focusedId = document.activeElement?.dataset.actionId;
    const priorScroll = rail.scrollLeft;
    actions.replaceChildren();
    for (const item of itemsToRender) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.actionId = item.id;
      button.textContent = item.buttonDisplay === 'icon' ? item.icon || item.label
        : item.buttonDisplay === 'text' ? item.label : [item.icon, item.label].filter(Boolean).join(' ');
      button.title = item.label;
      button.setAttribute('aria-label', item.label);
      button.addEventListener('click', async () => {
        if (pending.has(item.id)) return;
        pending.add(item.id);
        button.setAttribute('aria-busy','true');
        try { await run(() => api.runQuickAction(item.id, anchor(button))); }
        finally { pending.delete(item.id); button.removeAttribute('aria-busy'); }
      });
      actions.append(button);
    }
    rail.scrollLeft = priorScroll;
    if (focusedId) {
      const prior = Array.from(actions.children).find(b => b.dataset.actionId === focusedId);
      (prior || rail.querySelector('button:not([hidden])'))?.focus();
    }
  }

  focus.addEventListener('click', () => void run(() => api.toggleFocusMode()));
  window.floatingHeader.init({ header, api, onError: report });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') void run(() => api.hideFloating());
  });

  function isFileDrag(event) { return Array.from(event.dataTransfer?.types || []).includes('Files'); }
  document.addEventListener('dragover', event => {
    event.preventDefault();
    if (!isFileDrag(event)) return;
    event.dataTransfer.dropEffect = 'copy';
    notify('放開以處理檔案或資料夾', 0);
  });
  document.addEventListener('dragleave', event => { if (!event.relatedTarget) notify(''); });
  document.addEventListener('drop', event => {
    event.preventDefault();
    notify('');
    if (!isFileDrag(event)) return;
    void run(async () => {
      const paths = [...event.dataTransfer.files].map(file => window.renameAPI.pathForFile(file)).filter(Boolean);
      if (!paths.length) return;
      const result = await api.dropFiles(paths);
      if (result?.added !== undefined) {
        notify([`新增 ${result.added} 項收藏`, ...(result.issues || [])].join(' · '));
      }
    });
  });
  api.onChanged(result => {
    if (result.settings) render(result.settings);
    if (result.error || result.notice) notify(result.error || result.notice, result.error ? 5000 : 2500);
  });
  void run(() => api.get().then(render));
})();
