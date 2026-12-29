'use strict';
(() => {
  const api = window.toolOverlayAPI,
    root = document.getElementById('floating-extra-panel');
  const head = document.createElement('header'),
    content = document.createElement('section');
  head.className = 'workspace-panel-heading';
  const notice = document.createElement('p');
  notice.setAttribute('role', 'status');
  root.append(head, notice, content);
  let payload, view;
  const title = document.createElement('strong');
  head.append(title);
  const controls = {};
  const stateKeys = { pin: 'pinnedWindow', topmost: 'topmost', collapse: 'collapsed' };
  for (const [id, text, icon] of [
    ['pin', '固定', 'lock'],
    ['topmost', '置頂', 'layers'],
    ['collapse', '收合', 'up'],
    ['minimize', '最小化', 'minus'],
    ['close', '關閉', 'x'],
  ]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.action = id;
    button.title = text;
    button.setAttribute('aria-label', text);
    button.append(window.searchStudio.ic(icon, 16));
    button.addEventListener('click', async () => {
      if (!payload || button.hasAttribute('aria-busy')) return;
      notice.textContent = '';
      button.setAttribute('aria-busy', 'true');
      try {
        if (id === 'close' && view?.requestClose && !(await view.requestClose())) return;
        await api.control(id, stateKeys[id] ? !payload[stateKeys[id]] : undefined);
      } catch (error) {
        notice.textContent = error.message;
      } finally {
        button.removeAttribute('aria-busy');
      }
    });
    head.append(button);
    controls[id] = button;
  }
  let prior;
  function render(next) {
    const changed = payload?.collapsed !== next.collapsed;
    payload = next;
    document.documentElement.dataset.theme = next.theme;
    document.documentElement.dataset.fontSize = next.fontSize;
    document.title = title.textContent = window.floatingToolLayout.TOOLS[next.config.kind];
    const labels = {
      pin: next.pinnedWindow ? '取消固定，隨工具列關閉' : '固定面板，工具列隱藏時保留',
      topmost: next.topmost ? '取消置頂' : '置頂於其他視窗之上',
      collapse: next.collapsed ? '展開面板' : '收合面板',
    };
    for (const [key, prop] of Object.entries(stateKeys)) {
      const button = controls[key];
      button.title = labels[key];
      button.setAttribute('aria-label', labels[key]);
      button.setAttribute('aria-pressed', String(!!next[prop]));
    }
    controls.collapse.setAttribute('aria-expanded', String(!next.collapsed));
    if (changed) controls.collapse.replaceChildren(window.searchStudio.ic(next.collapsed ? 'down' : 'up', 16));
    if (changed && next.collapsed && content.contains(document.activeElement)) {
      prior = document.activeElement;
      controls.collapse.focus();
    }
    content.hidden = next.collapsed;
    root.dataset.collapsed = String(!!next.collapsed);
    if (!view)
      view = window.floatingToolViews.mount(
        content,
        { toolData: api.toolData, toolAction: api.toolAction },
        next.config.kind,
      );
    else if (!next.collapsed) view.refresh();
    if (changed && !next.collapsed && prior) {
      prior.focus();
      prior = null;
    }
  }
  document.addEventListener('keydown', (event) => {
    if (event.isComposing || event.defaultPrevented || event.repeat || event.key !== 'Escape') return;
    event.preventDefault();
    controls.close.click();
  });
  api.onRefresh(render);
  api
    .get()
    .then(render)
    .catch((error) => (notice.textContent = error.message));
})();
