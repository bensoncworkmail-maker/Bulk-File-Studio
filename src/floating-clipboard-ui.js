'use strict';
(() => {
  function mount(root, api) {
    let rows = [],
      request = 0,
      busy = false,
      disposed = false;
    function node(tag, text) {
      const el = document.createElement(tag);
      if (text !== undefined) el.textContent = text;
      return el;
    }
    function button(label, task, parent) {
      const el = node('button', label);
      el.type = 'button';
      el.addEventListener('click', async () => {
        if (busy || disposed) return;
        busy = true;
        if (el === capture) confirm.hidden = true;
        el.setAttribute('aria-busy', 'true');
        try {
          await task();
        } catch (error) {
          status.textContent = String(error.message || error);
        } finally {
          busy = false;
          el.removeAttribute('aria-busy');
        }
      });
      parent.append(el);
      return el;
    }
    const intro = node('p', '只保留手動擷取的文字，最多 20 項。結束程式即清除。'),
      tools = node('div'),
      search = node('input'),
      status = node('p'),
      list = node('div');
    intro.className = 'workspace-hint';
    tools.className = 'workspace-actions';
    list.className = 'workspace-results';
    search.type = 'search';
    search.placeholder = '搜尋已擷取的文字…';
    search.setAttribute('aria-label', '搜尋剪貼簿項目');
    status.setAttribute('role', 'status');
    const confirm = node('div');
    confirm.className = 'workspace-actions workspace-confirm';
    confirm.hidden = true;
    root.append(tools, search, intro, confirm, status, list);
    const capture = button(
      '＋ 擷取目前文字',
      async () => {
        request++;
        rows = await api.workspace('capture');
        search.value = '';
        render();
        list.scrollTop = 0;
      },
      tools,
    );
    const clear = button(
      '清空',
      () => {
        confirm.hidden = false;
        cancel.focus();
      },
      tools,
    );
    confirm.append(node('span', '清空所有擷取項目？'));
    const cancel = button(
      '取消',
      () => {
        confirm.hidden = true;
        clear.focus();
      },
      confirm,
    );
    button(
      '確認清空',
      async () => {
        request++;
        rows = await api.workspace('clear');
        search.value = '';
        render('已清空');
        capture.focus();
      },
      confirm,
    );
    root.addEventListener('keydown', dismiss);
    function dismiss(event) {
      if (event.key === 'Escape' && !event.isComposing && !confirm.hidden) {
        event.preventDefault();
        event.stopPropagation();
        cancel.click();
      }
    }
    function render(message) {
      confirm.hidden = true;
      clear.disabled = !rows.length;
      const filter = search.value.trim().toLocaleLowerCase();
      const matches = rows.filter((row) => row.text.toLocaleLowerCase().includes(filter));
      const prior = list.scrollTop,
        focused = document.activeElement,
        active = focused?.closest('article');
      const action = active ? [...active.querySelectorAll('button')].indexOf(focused) : -1;
      list.replaceChildren();
      status.textContent = [
        message,
        filter ? '符合 ' + matches.length + ' / ' + rows.length + ' 項' : '共 ' + rows.length + ' / 20 項',
      ]
        .filter(Boolean)
        .join(' · ');
      for (const [index, row] of matches.entries()) {
        const card = node('article'),
          text = node('pre', row.text),
          actions = node('div');
        card.className = 'workspace-card';
        card.dataset.id = row.id;
        text.className = 'workspace-clip-text';
        actions.className = 'workspace-actions';
        card.append(text, node('small', new Date(row.createdAt).toLocaleString()), actions);
        button(
          '複製',
          async () => {
            await api.workspace('copy', row.id);
            status.textContent = '已複製，請在目標欄位貼上';
          },
          actions,
        );
        button('另存片段',()=>api.workspace('snippet',row.id),actions);
        button(
          '移除',
          async () => {
            request++;
            rows = await api.workspace('remove', row.id);
            render('已移除');
            (
              list.children[index]?.querySelector('button') ||
              list.lastElementChild?.querySelector('button') ||
              search
            ).focus();
          },
          actions,
        );
        if (row.text.length > 160 || row.text.split('\n', 6).length > 4) {
          const expand = button(
            '展開全文',
            () => {
              const open = text.classList.toggle('expanded');
              expand.textContent = open ? '收合全文' : '展開全文';
              expand.setAttribute('aria-expanded', String(open));
            },
            actions,
          );
          expand.setAttribute('aria-expanded', 'false');
        }
        list.append(card);
        if (active?.dataset.id === card.dataset.id) actions.children[action]?.focus({ preventScroll: true });
      }
      list.scrollTop = prior;
      if (!matches.length)
        list.append(node('p', filter ? '沒有符合的剪貼文字' : '尚未擷取文字。請先複製內容，再按「擷取目前文字」。'));
    }
    search.addEventListener('input', () => {
      list.scrollTop = 0;
      render();
    });
    async function refresh() {
      const id = ++request;
      try {
        const next = await api.workspace('list');
        if (!disposed && id === request) {
          rows = next;
          render();
        }
      } catch (error) {
        if (!disposed && id === request) status.textContent = String(error.message || error);
      }
    }
    void refresh();
    return {
      refresh,
      dispose() {
        disposed = true;
        request++;
        root.removeEventListener('keydown', dismiss);
      },
    };
  }
  window.floatingClipboardUI = { mount };
})();
