'use strict';
(() => {
  function node(tag, text) {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    return el;
  }
  function mount(root, api, kind) {
    root.classList.add('desktop-deck');
    const view =
      kind === 'clipboard'
        ? window.floatingClipboardUI.mount(root, {
            workspace: (action, value) =>
              action === 'list' ? api.toolData('clipboard') : api.toolAction('clipboard', action, value),
          })
        : mountList(root, api, kind);
    const search = root.querySelector('input[type=search]');
    search.title = 'Ctrl + F 搜尋，↓ 選取第一項，Esc 清除搜尋';
    function keys(event) {
      if (
        event.isComposing ||
        event.defaultPrevented ||
        root.hidden ||
        event.altKey ||
        event.shiftKey ||
        !root.getClientRects().length
      )
        return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f') {
        event.preventDefault();
        event.stopPropagation();
        search.focus();
        search.select();
      } else if (event.key === 'Escape' && search.value && !root.querySelector('.workspace-confirm:not([hidden])')) {
        event.preventDefault();
        event.stopPropagation();
        search.value = '';
        search.dispatchEvent(new Event('input'));
        search.focus();
      } else if (event.target === search && event.key === 'ArrowDown') {
        event.preventDefault();
        root.querySelector('article button')?.focus();
      }
    }
    document.addEventListener('keydown', keys, true);
    return {
      ...view,
      dispose() {
        document.removeEventListener('keydown', keys, true);
        view.dispose();
      },
    };
  }
  function mountList(root, api, kind) {
    const drafts = kind === 'drafts',
      controls = node('div'),
      search = node('input'),
      status = node('p'),
      list = node('div');
    controls.className = 'workspace-actions';
    list.className = 'workspace-results';
    search.type = 'search';
    search.placeholder = drafts ? '搜尋草稿標題或內容…' : '搜尋收藏、路徑或標籤…';
    search.setAttribute('aria-label', search.placeholder);
    status.setAttribute('role', 'status');
    root.append(controls, search, status, list);
    const pageSize = 100;
    let rows = [],
      request = 0,
      busy = false,
      limit = pageSize,
      disposed = false;
    function button(label, task, parent) {
      const el = node('button', label);
      el.type = 'button';
      el.addEventListener('click', async () => {
        if (busy) return;
        busy = true;
        el.setAttribute('aria-busy', 'true');
        try {
          await task();
        } catch (error) {
          status.textContent = error.message;
        } finally {
          busy = false;
          el.removeAttribute('aria-busy');
        }
      });
      parent.append(el);
      return el;
    }
    button(drafts ? '＋ 新草稿' : 'Everything 追蹤', () => api.toolAction(kind, drafts ? 'new' : 'tracking'), controls);
    button('重新整理', refresh, controls);
    function render() {
      const focused = document.activeElement,
        prior = list.scrollTop;
      const active = list.contains(focused) ? focused.closest('article') : null;
      const moreFocused = focused?.parentElement === list;
      const action = active ? [...active.querySelectorAll('button')].indexOf(focused) : -1;
      const query = search.value.trim().toLocaleLowerCase();
      const filtered = query
        ? rows.filter((row) =>
            [row.title, row.summary, row.label, row.path, ...(row.tags || [])]
              .join(' ')
              .toLocaleLowerCase()
              .includes(query),
          )
        : rows;
      status.textContent =
        (query ? '符合 ' + filtered.length + ' / ' + rows.length : '共 ' + rows.length) +
        ' 項' +
        (filtered.length > limit ? ' · 已顯示 ' + limit + ' 項' : '');
      list.replaceChildren();
      if (!filtered.length) {
        list.append(
          node(
            'p',
            query
              ? '找不到符合的項目，請更改關鍵字。'
              : drafts
                ? '尚無草稿，可用「新草稿」開始記錄。'
                : '尚無檔案收藏，可從「我的收藏」加入。',
          ),
        );
        if (query)
          button(
            '清除搜尋',
            () => {
              search.value = '';
              search.dispatchEvent(new Event('input'));
              search.focus();
            },
            list,
          );
      }
      let restore;
      for (const row of filtered.slice(0, limit)) {
        const card = node('article'),
          actions = node('div');
        card.className = 'workspace-card';
        card.dataset.id = row.id;
        const title = row.title || row.label || row.path?.split(/[\\/]/).pop() || '未命名草稿';
        actions.className = 'workspace-actions';

        card.classList.add('tool-result');
        const details=node('div'),open=()=>api.toolAction(kind,'open',row.id);
        details.className='tool-info';
        const name=button(title,open,details);
        name.className='tool-name';name.title='開啟'+(drafts?'編輯':'')+' · '+title;
        card.append(details,actions);
        if(drafts){
          details.append(node('p',row.summary||'尚無文字'));
          const date=new Date(row.updatedAt);
          if(Number.isFinite(date.getTime())){
            const time=node('time',date.toLocaleString('zh-Hant',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}));
            time.title=date.toLocaleString();details.append(time);
          }
          const label=row.sticker?'取消釘選便條，保留草稿':'釘選為桌面便條';
          const pin=button('',async()=>{
            await api.toolAction(kind,'sticker',{id:row.id,version:row.version,pinned:!row.sticker});
            await refresh();
          },actions);
          pin.append(window.searchStudio.ic('pin',16));
          pin.className='note-pin';pin.title=label;pin.setAttribute('aria-label',label);
          pin.setAttribute('aria-pressed',String(row.sticker));
          pin.disabled=!row.sticker&&!row.canPin;
        }else{
          const file=row.path.split(/[\\/]/).pop()||row.path;
          const ext=file.match(/\.([\p{L}\d]{1,6})$/u)?.[1];
          const badge=node('small',row.type==='folder'?'資料夾':ext?.toUpperCase()||'檔案');
          badge.className='file-kind';card.prepend(badge);
          const reveal=()=>api.toolAction(kind,'show',row.id);
          const path=button(row.path,reveal,details);
          path.className='tool-location';path.title='所在位置 · '+row.path;
          const copy=async()=>{
            await api.toolAction(kind,'copy',row.id);
            status.textContent='路徑已複製';
          };
          const copyButton=button('',copy,actions);
          copyButton.append(window.searchStudio.ic('copy',16));
          copyButton.title='複製路徑';copyButton.setAttribute('aria-label',copyButton.title);
          const options=node('div');
          options.className='file-commands';options.setAttribute('popover','auto');
          function show(){
            if(options.matches(':popover-open'))return;
            options.showPopover();
            const rect=more.getBoundingClientRect();
            options.style.left=Math.max(4,rect.right-options.offsetWidth)+'px';
            options.style.top=Math.max(4,Math.min(rect.bottom,innerHeight-options.offsetHeight-4))+'px';
            options.firstElementChild.focus();
          }
          const more=button('',show,actions);
          more.append(window.searchStudio.ic('more',16));
          more.title='更多操作';more.setAttribute('aria-label',more.title+' · '+title);
          more.setAttribute('aria-haspopup','true');
          for(const [label,task] of [['開啟',open],['所在位置',reveal],['複製路徑',copy]]){
            button(label,()=>{options.hidePopover();more.focus();return task();},options);
          }
          card.append(options);
          card.addEventListener('contextmenu',event=>{event.preventDefault();show();});
          card.addEventListener('keydown',event=>{
            if(event.key==='ContextMenu'||event.shiftKey&&event.key==='F10'){event.preventDefault();show();}
            if(event.key==='Escape'&&options.matches(':popover-open')){
              event.preventDefault();event.stopPropagation();options.hidePopover();more.focus();
            }
          });
        }

        list.append(card);
        if (active?.dataset.id === card.dataset.id) restore = card.querySelectorAll("button")[action];
      }
      if (filtered.length > limit)
        button(
          '顯示更多（' + Math.min(pageSize, filtered.length - limit) + ' 項）',
          () => {
            const index = limit;
            limit += pageSize;
            render();
            list.children[index]?.querySelector('button')?.focus();
          },
          list,
        );
      list.scrollTop = prior;
      if (active) (restore || search).focus({ preventScroll: true });
      else if (moreFocused) (list.querySelector(':scope > button') || search).focus({ preventScroll: true });
    }
    async function refresh() {
      const id = ++request;
      status.textContent = '載入中…';
      root.setAttribute('aria-busy', 'true');
      try {
        const data = await api.toolData(kind);
        if (disposed || id !== request) return;
        rows = data.rows;
        render();
      } catch (error) {
        if (!disposed && id === request) status.textContent = error.message;
      } finally {
        if (!disposed && id === request) root.setAttribute('aria-busy', 'false');
      }
    }
    search.addEventListener('input', () => {
      limit = pageSize;
      list.scrollTop = 0;
      render();
    });
    void refresh();
    return {
      refresh,
      dispose() {
        disposed = true;
        request++;
      },
    };
  }
  window.floatingToolViews = { mount };
})();
