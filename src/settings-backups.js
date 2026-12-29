'use strict';
(() => {
  const $ = (id) => document.getElementById(id);
  const names = {
    records: '工作區紀錄',
    favorites: '我的收藏',
    reminders: '提醒排程',
    views: '儲存檢視',
    rules: '整理規則',
    worksets: '工作集',
    snippets: '文字片段',
    drafts: '草稿',
    history: '紀錄歷史',
    assets: '封裝檔案',
  };
  const symbols = ['ws', 'star', 'bell', 'view', 'list', 'layers', 'file', 'pen', 'history', 'folder'];
  const date = (n) =>
    n
      ? new Date(n).toLocaleString('zh-TW', {
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        })
      : '時間未明';
  const size = (n) => (n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : (n / 1024).toFixed(1) + ' KB');
  function stamp(name) {
    const m = name.match(/^(\d{4}-\d\d-\d\dT\d\d)-(\d\d)-(\d\d)-(\d\d\d)Z/);
    return m ? Date.parse(m[1] + ':' + m[2] + ':' + m[3] + '.' + m[4] + 'Z') || 0 : 0;
  }
  let activate = () => {};
  function mount({ selection, run, preview, deleteBackups, api, isBusy }) {
    const { el, icon, btn, menu } = window.settingsCenter;
    const on = (id, fn) => $(id).addEventListener('click', fn),
      text = (id, t) => ($(id).textContent = t);
    const matrix = $('sb-matrix'),
      pane = $('sb-inspector'),
      body = $('sb-details'),
      grip = $('sb-grip'),
      root = $('backup-list'),
      dialog = $('sb-restore');
    const query = $('sb-query'),
      selectAll = $('backup-select-all'),
      schedule = $('settings-backupIntervalHours');
    const small = matchMedia('(max-width: 1110px)'),
      pageSize = 10;
    let list = [],
      rows = [],
      page = 0,
      key = 'time',
      asc = false,
      filter = 'all',
      active = null,
      pinned = false,
      shown = true,
      loaded = false;
    let seq = 0,
      reading = false,
      next = null,
      wait = 0,
      timer,
      expires = 0,
      width = 348;
    const visible = () => matrix.getClientRects().length > 0;
    const expanded = el('dialog', 'modal sc-dialog sb-enlarged');
    expanded.id = 'sb-enlarged';
    expanded.setAttribute('aria-label', '備份詳情');
    $('productivity-backup').append(expanded);
    for (const n of document.querySelectorAll('[data-sc-icon]')) n.append(icon(n.dataset.scIcon));
    for (const n of document.querySelectorAll('[data-sc-close]'))
      n.addEventListener('click', () => n.closest('dialog').close());
    for (const [id, ic] of [
      ['sb-filter', 'filter'],
      ['sb-trial', 'panel'],
      ['sb-preview', 'history'],
      ['backup-export-selected', 'download'],
      ['backup-delete-selected', 'trash'],
    ])
      $(id).prepend(icon(ic));
    function period() {
      text(
        'sb-period',
        (schedule.selectedOptions[0]?.textContent || '未設定') + (Number(schedule.value) ? ' · 程式執行時' : '')
      );
    }
    schedule.addEventListener('change', period);
    on('sb-edit', () => $('sb-schedule').showModal());
    let estimateId=0;
    async function estimate(){
      const id=++estimateId;
      text('sb-estimate','正在估算附件容量…');
      try{
        const {bytes,packed,omitted}=await api.backupEstimate($('backup-include-files').checked);
        if(id!==estimateId)return;
        text('sb-estimate','預計封裝 '+packed+' 個檔案，'+(bytes/1048576).toFixed(1)+' / 24 MiB。單檔最多 8 MiB。'+
          (omitted?'另有 '+omitted+' 項只保留連結，還原時需保留原始檔案。':''));
      }catch{if(id===estimateId)text('sb-estimate','無法估算，請在建立後核對略過項目。');}
    }
    $('backup-include-files').addEventListener('change',estimate);
    on('sc-create', () => {
      if (!isBusy()) { $('sb-options').showModal();estimate(); }
    });
    on('backup-create', () => {
      if (!isBusy()) $('sb-options').close();
    });
    function closePreview() {
      clearInterval(timer);
      expires = 0;
      if (dialog.open) dialog.close();
      text('sb-test-result', '');
    }
    dialog.addEventListener('close', () => {
      if (!dialog.open && !$('backup-preview').hidden) $('backup-cancel').click();
    });
    dialog.addEventListener('cancel', (e) => {
      if (isBusy()) e.preventDefault();
    });
    const expired = () => !!expires && expires <= Date.now();
    function showPreview(value, labels) {
      if (expanded.open) expanded.close();
      text('sb-from', value.label + ' · ' + date(value.createdAt));
      text('sb-test-result', value.coverage?.omittedCount?'有 '+value.coverage.omittedCount+' 項只保留連結，請確認原檔仍可讀取。':'');
      const table = el('table', 'sb-diff'),
        row = table.insertRow();
      for (const label of ['備份內容', '本機', '還原後', '差異']) row.append(el('th', '', label));
      for (const [id, [before, after]] of Object.entries(value.counts)) {
        const r = table.insertRow(),
          diff = after - before;
        for (const v of [labels[id], before, after, (diff > 0 ? '+' : '') + diff]) r.insertCell().textContent = v;
        if (diff) r.lastChild.className = diff < 0 ? 'sc-danger' : 'sc-good';
      }
      $('backup-counts').replaceChildren(table);
      const omitted=value.coverage?.omitted;
      if(Array.isArray(omitted)&&omitted.length){
        const detail=el('details','sc-note'),items=el('ul','');
        detail.append(el('summary','','檢視只保留連結的項目及原因'),items);
        for(const item of omitted.slice(0,100))items.append(el('li','',item.path+' · '+item.reason));
        if(omitted.length>100)items.append(el('li','','另有 '+(omitted.length-100)+' 項。'));
        $('backup-counts').append(detail);
      }
      clearInterval(timer);
      expires = Date.now() + 600000;
      $('sb-expiry').setAttribute('aria-live', 'off');
      const tick = () => {
        const n = Math.max(0, Math.ceil((expires - Date.now()) / 1000));
        if (!n) $('sb-expiry').setAttribute('aria-live', 'polite');
        text(
          'sb-expiry',
          n
            ? `預覽剩餘 ${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')} · 資料變更時需重新預覽`
            : '預覽已過期，請取消後重新預覽。'
        );
        if (!n) {
          clearInterval(timer);
          $('backup-restore').disabled = $('backup-trial-preview').disabled = true;
        }
      };
      $('backup-trial-preview').disabled = false;
      tick();
      timer = setInterval(tick, 1000);
      dialog.showModal();
      $('backup-preview').scrollTop = 0;
    }
    const trialResult = (v) => text('sb-test-result', v);
    function selectionChanged(busy) {
      const n = selection.size,
        num = rows.reduce((a, b) => a + Number(selection.has(b.name)), 0);
      $('sb-batch').hidden = !n;
      text(
        'backup-selection-count',
        '已選 ' +
          n +
          ' 份' +
          (n > num ? ' · 另有 ' + (n - num) + ' 份在篩選外' : '') +
          (n > 500 ? ' · 每次上限 500 份' : '')
      );
      selectAll.checked = num > 0 && num === rows.length;
      selectAll.indeterminate = num > 0 && num !== rows.length;
      selectAll.disabled = busy || !rows.length;
      $('sb-filter').disabled = busy || scanning;
      $('sc-create').disabled = $('backup-import').disabled = busy;
      $('backup-export-selected').disabled = $('backup-delete-selected').disabled = busy || !n || n > 500;
      $('sb-prev').disabled = busy || !page;
      $('sb-next').disabled = busy || (page + 1) * pageSize >= rows.length;
      $('sb-trial').disabled = $('sb-preview').disabled = busy || !active || !!active.error;
      $('sb-pin').disabled = busy || !active;
      if (dialog.open) $('backup-trial-preview').disabled = busy || expired();
      for (const box of root.querySelectorAll('input')) box.checked = selection.has(box.value);
    }
    function toggleAll() {
      for (const b of rows) selectAll.checked ? selection.add(b.name) : selection.delete(b.name);
      if (filter === 'selected') draw();
      else selectionChanged(false);
    }
    on('sb-clear', () => {
      selection.clear();
      if (filter === 'selected') {
        filter = 'all';
        draw();
      } else selectionChanged(false);
    });
    function pin(value) {
      pinned = value;
      $('sb-pin').setAttribute('aria-pressed', String(pinned));
      $('sb-pin').title = pinned ? '取消釘選備份' : '釘選備份';
    }
    function resize(v) {
      width = Math.max(300, Math.min(560, Math.round(v)));
      matrix.style.setProperty('--sb-width', width + 'px');
      grip.setAttribute('aria-valuenow', width);
    }
    resize(width);
    grip.setAttribute('aria-valuemin', 300);
    grip.setAttribute('aria-valuemax', 560);
    grip.addEventListener('pointerdown', (e) => {
      if (e.button === 0) grip.setPointerCapture(e.pointerId);
    });
    grip.addEventListener('pointermove', (e) => {
      if (grip.hasPointerCapture(e.pointerId)) resize(matrix.getBoundingClientRect().right - e.clientX);
    });
    grip.addEventListener('dblclick', () => resize(348));
    grip.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        resize(width + (e.key === 'ArrowLeft' ? 16 : -16));
      } else if (e.key === 'Home') resize(348);
    });
    function layout() {
      const side = shown && !small.matches && !expanded.open;
      matrix.classList.toggle('sb-solo', !side);
      pane.hidden = !(side || expanded.open);
      $('sb-toggle').setAttribute('aria-pressed', String(!pane.hidden));
      $('sb-expand').title = expanded.open ? '還原大小' : '放大詳情';
      $('sb-expand').setAttribute('aria-label', $('sb-expand').title);
    }
    function enlarge() {
      if (expanded.open) {
        expanded.close();
        return;
      }
      expanded.append(pane);
      pane.hidden = false;
      expanded.showModal();
      layout();
      inspect();
    }
    expanded.addEventListener('close', () => {
      matrix.append(pane);
      layout();
    });
    small.addEventListener('change', layout);
    on('sb-expand', enlarge);
    on('sb-pin', () => pin(!pinned));
    on('sb-close', () => {
      pin(false);
      shown = false;
      if (expanded.open) expanded.close();
      layout();
      $('sb-toggle').focus();
    });
    on('sb-toggle', () => {
      if (small.matches) return enlarge();
      shown = !shown;
      layout();
      inspect();
    });
    function trial(b) {
      if (!b) return;
      return run(
        () => api.backupTrial(b.name),
        (value) => {
          if (active === b) {
            body.querySelector('.sb-result')?.remove();
            body.prepend(el('p', 'sc-note sb-result', value.message));
            body.scrollTop = 0;
          }
          return value.message;
        }
      );
    }
    function restore(b) {
      if (!b || isBusy()) return;
      return preview(b.name);
    }
    on('sb-trial', () => trial(active));
    on('sb-preview', () => restore(active));
    function more(b, button) {
      menu(button, [
        ['檢視詳情', 'view', () => choose(b, true)],
        ['試還原並比對', 'panel', () => trial(b)],
        ['還原預覽', 'history', () => restore(b)],
        [
          '匯出備份',
          'download',
          () =>
            run(
              () => api.backupExport(b.name),
              (r) => (r?.canceled ? '已取消' : '備份已匯出')
            ),
        ],
        ['複製檔名', 'copy', () => copy(b)],
        ['刪除這份備份', 'trash', () => deleteBackups([b.name])],
      ]);
    }
    function copy(b) {
      navigator.clipboard
        .writeText(b.name)
        .then(() => text('backup-status', '已複製備份檔名。'))
        .catch(() => text('backup-status', '無法複製，請選取檔名後手動複製。'));
    }
    const label = (b) => b.data?.label || '完整備份';
    const tile = (b) => {
      const kind = label(b),
        clock = kind.includes('定時'),
        before = kind.includes('還原');
      const n = el('span', 'sc-tile' + (clock ? ' sc-blue' : before ? ' sc-good' : ''));
      n.append(icon(clock ? 'clock' : before ? 'shield' : 'db', 19));
      return n;
    };
    function badge(b) {
      if (b.error) return el('span', 'sc-pill sc-warn', '請檢查');
      if (!b.data) return el('span', 'sc-pill idle', '未核對');
      const omitted = b.data.coverage?.omittedCount;
      return el('span', 'sc-pill ' + (omitted ? 'sc-warn' : 'sc-good'), omitted ? '部分略過' : '已核對');
    }
    function details(b) {
      body.replaceChildren();
      body.scrollTop = 0;
      if (!b) {
        body.append(el('p', 'sc-empty', '選取一份備份查看內容。'));
        return;
      }
      const d = b.data,
        top = el('div', 'sb-detail-head'),
        title = el('div'),
        name = el('div', 'sb-file');
      title.append(
        el('strong', '', label(b)),
        badge(b),
        el('small', '', date(d?.createdAt || b.time) + '　·　' + size(b.size))
      );
      top.append(tile(b), title);
      name.append(
        icon('file'),
        el('span', '', b.name),
        btn('複製檔名', 'copy', () => copy(b), 'sc-icon')
      );
      name.title = b.name;
      body.append(top, name);
      if (b.error) {
        body.append(
          el('p', 'sc-note sc-warn', b.error),
          btn('重新讀取', 'refresh', () => {
            b.error = null;
            inspect();
          })
        );
        return;
      }
      if (!d) {
        body.append(el('p', 'sc-empty', '正在核對備份內容…'));
        return;
      }
      const grid = el('div', 'sb-grid');
      body.append(el('h4', '', '備份內容'), grid);
      Object.entries(names).forEach(([k, v], i) => {
        if (d.counts[k] === undefined) return;
        const n = el('div');
        n.append(icon(symbols[i], 15), el('span', '', v), el('b', '', d.counts[k].toLocaleString()));
        grid.append(n);
      });
      const c = d.coverage,
        list = el('dl', 'sc-list');
      if (c) {
        for (const [key, val] of [
          ['紀錄歷史', c.historyIncluded ? '已包含' : '未包含'],
          ['連結文件', c.documentsIncluded ? '已要求封裝' : '未包含'],
          ['草稿檔案', '自動嘗試封裝'],
          ['略過項目', c.omittedCount + ' 項'],
        ])
          list.append(el('dt', '', key), el('dd', '', val));
        body.append(list);
      } else body.append(el('p', 'sc-note', '舊版備份未包含草稿與紀錄歷史。'));
      const note = el('div', 'sc-note');
      note.append(icon('shield'), el('span', '', '還原前會自動備份目前的本機資料。'));
      body.append(note);
    }

    // Only the visible selection is inspected. Coalesce rapid navigation and
    // discard stale replies without creating or replacing a restore token.
    async function drain() {
      if (reading || !next) return;
      const { b, version } = next;
      next = null;
      reading = true;
      try {
        b.data = await api.backupInspect(b.name);
      } catch (e) {
        b.error = e.message;
      } finally {
        reading = false;
      }
      if (version === seq && active === b) {
        details(b);
        selectionChanged(isBusy());
        const row = [...root.children].find((r) => r.dataset.name === b.name);
        if (row) {
          row.querySelector('.sb-label').textContent = label(b);
          row.querySelector('.sc-tile').replaceWith(tile(b));
          row.querySelector('.sb-state').replaceChildren(badge(b));
        }
      }
      if (next) void drain();
    }
    function inspect() {
      clearTimeout(wait);
      next = null;
      const version = ++seq;
      if (pane.hidden || !visible()) return;
      details(active);
      if (active && !active.data && !active.error)
        wait = setTimeout(() => {
          if (version === seq && visible()) {
            next = { b: active, version };
            void drain();
          }
        }, 140);
    }
    function choose(b, force = false) {
      if (pinned && !force && active !== b) {
        text('backup-status', '備份詳情已釘選，請取消釘選後再切換。');
        return;
      }
      if (force) pin(false);
      active = b;
      shown = true;
      layout();
      for (const r of root.children) r.classList.toggle('chosen', r.dataset.name === b.name);
      selectionChanged(isBusy());
      if (small.matches && !expanded.open) enlarge();
      else inspect();
    }
    function row(b) {
      const r = el('div', 'sb-row' + (active === b ? ' chosen' : '')),
        box = el('input');
      r.dataset.name = b.name;
      box.type = 'checkbox';
      box.value = b.name;
      box.checked = selection.has(b.name);
      box.setAttribute('aria-label', '選取備份 ' + b.name);
      box.addEventListener('change', () => {
        box.checked ? selection.add(b.name) : selection.delete(b.name);
        if (filter === 'selected') draw();
        else selectionChanged(false);
      });
      const open = btn('檢視 ' + b.name, null, () => choose(b), 'sb-open'),
        info = el('span'),
        status = el('div', 'sb-state');
      info.append(el('strong', 'sb-label', label(b)), el('small', '', b.name));
      open.replaceChildren(tile(b), info);
      status.append(badge(b));
      const actions = btn('更多操作 · ' + b.name, 'more', () => more(b, actions), 'sc-icon');
      r.append(box, open, el('span', 'sb-date', date(b.time)), el('span', 'sb-size', size(b.size)), status, actions);
      r.addEventListener('click', (e) => {
        if (!e.target.closest('button,input')) choose(b);
      });
      open.addEventListener('keydown', (e) => {
        if (!['ArrowDown', 'ArrowUp'].includes(e.key)) return;
        e.preventDefault();
        const i = rows.indexOf(b) + (e.key === 'ArrowDown' ? 1 : -1);
        if (!rows[i]) return;
        if (Math.floor(i / pageSize) !== page) {
          page = Math.floor(i / pageSize);
          draw();
        }
        const t = root.children[i % pageSize].querySelector('.sb-open');
        t.focus();
        if (!small.matches && !pinned) choose(rows[i]);
      });
      return r;
    }
    // Existing .bfsbackup filenames do not encode their type. Reading the entire
    // archive is opt-in, serial, cancellable, and never stores the payload.
    const kinds = { manual: '手動備份', scheduled: '定時備份', restore: '還原前備份', import: '匯入前備份' };
    const kind = (b) => Object.keys(kinds).find((k) => b.data?.label?.includes(kinds[k].replace('備份', '')));
    let scanning = false;
    const progress = el('div', 'sc-toolbar sb-progress'),
      progressText = el('span');
    progress.hidden = true;
    progressText.setAttribute('role', 'status');
    progress.append(
      progressText,
      btn(
        '取消',
        'x',
        () => {
          scanning = false;
          progress.hidden = true;
          draw();
        },
        'sc-plain'
      )
    );
    $('sb-batch').before(progress);
    async function filterBy(k) {
      if (scanning) return;
      if (kinds[k] && list.some((b) => !b.data)) {
        const pass = list;
        scanning = true;
        progress.hidden = false;
        $('sb-filter').disabled = true;
        let errors = 0;
        for (const [i, b] of pass.entries()) {
          if (!scanning || !visible() || pass !== list || isBusy()) break;
          if (b.data) continue;
          progressText.textContent = '正在核對備份類型　' + (i + 1) + ' / ' + pass.length;
          while (reading) await new Promise((resolve) => setTimeout(resolve, 40));
          if (!scanning || !visible() || pass !== list || isBusy()) break;
          reading = true;
          try {
            b.data = await api.backupInspect(b.name);
            b.error = null;
          } catch (e) {
            b.error = e.message;
            errors++;
          } finally {
            reading = false;
            if (next) void drain();
          }
        }
        progress.hidden = true;
        $('sb-filter').disabled = isBusy();
        const completed = scanning && pass === list && visible() && !isBusy();
        scanning = false;
        if (!completed) return;
        if (errors) text('backup-status', errors + ' 份無法核對類型，可切回全部備份查看。');
      }
      filter = k;
      page = 0;
      draw();
    }
    function draw() {
      const q = query.value.toLowerCase().trim();
      rows = list
        .filter((b) => {
          const matches =
            filter === 'all' ||
            (kinds[filter]
              ? kind(b) === filter
              : filter === 'selected'
                ? selection.has(b.name)
                : filter === 'large'
                  ? b.size >= 10485760
                  : b.time > Date.now() - Number(filter) * 86400000);
          return matches && [b.name, date(b.time), size(b.size), label(b)].some((t) => t.toLowerCase().includes(q));
        })
        .sort(
          (a, b) =>
            (asc ? 1 : -1) *
            (key === 'name' ? a.name.localeCompare(b.name) : a[key] - b[key] || a.name.localeCompare(b.name))
        );
      const pages = Math.max(1, Math.ceil(rows.length / pageSize));
      page = Math.min(pages - 1, Math.max(0, page));
      const start = page * pageSize,
        shownRows = rows.slice(start, start + pageSize);
      if (!pinned && !shownRows.includes(active)) active = shownRows[0];
      root.replaceChildren(...shownRows.map(row));
      root.parentElement.scrollTop = 0;
      if (!rows.length) {
        const empty = el('div', 'sc-empty');
        empty.append(icon('db', 30), el('strong', '', list.length ? '找不到符合條件的備份' : '尚未建立完整備份'));
        empty.append(
          list.length
            ? btn('清除篩選', 'refresh', () => {
                filter = 'all';
                query.value = '';
                draw();
              })
            : btn('建立第一份備份', 'plus', () => $('sc-create').click(), 'sc-plain')
        );
        root.append(empty);
      }
      for (const n of matrix.querySelectorAll('[data-sb-sort]')) {
        n.querySelector('svg')?.remove();
        if (n.dataset.sbSort === key) n.append(icon(asc ? 'up' : 'down', 14));
      }
      text('sb-count', rows.length);
      text('sb-pages', page + 1 + ' / ' + pages);
      text(
        'sb-total',
        (rows.length ? start + 1 : 0) +
          '–' +
          (start + shownRows.length) +
          ' / ' +
          rows.length +
          ' 項　·　' +
          size(rows.reduce((a, v) => a + v.size, 0))
      );
      $('sb-filter').classList.toggle('local', filter !== 'all');
      $('sb-filter').title = options.find((o) => o[0] === filter)?.[1] || '篩選';
      selectionChanged(isBusy());
      layout();
      inspect();
    }
    function sort(k) {
      asc = k === key ? !asc : k === 'name';
      key = k;
      page = 0;
      draw();
    }
    for (const n of matrix.querySelectorAll('[data-sb-sort]'))
      n.addEventListener('click', () => sort(n.dataset.sbSort));
    on('sb-sort', () =>
      menu(
        $('sb-sort'),
        [
          ['time', '建立時間'],
          ['name', '備份名稱'],
          ['size', '檔案大小'],
        ].map(([k, v]) => [v + (key === k ? (asc ? ' ↑' : ' ↓') : ''), 'sort', () => sort(k), key === k])
      )
    );
    const options = [
      ['all', '全部備份'],
      ['7', '最近 7 天'],
      ['30', '最近 30 天'],
      ['large', '10 MB 或以上'],
      ['selected', '僅顯示已選'],
      ...Object.entries(kinds),
    ];
    on('sb-filter', () =>
      menu(
        $('sb-filter'),
        options.map(([k, v]) => [v, kinds[k] ? 'db' : 'filter', () => filterBy(k), filter === k, scanning])
      )
    );
    on('sb-prev', () => {
      page--;
      draw();
    });
    on('sb-next', () => {
      page++;
      draw();
    });
    query.addEventListener('input', () => {
      page = 0;
      draw();
    });
    function render(state) {
      const was = active?.name;
      if (kinds[filter]) filter = 'all';
      list = state.backups.map((b) => ({ ...b, time: stamp(b.name) }));
      active = list.find((b) => b.name === was);
      if (!active) pin(false);
      text('backup-location', state.backupFolder || '本機資料夾下的 profile-backups');
      $('backup-location').title = $('backup-location').textContent;
      text(
        'sb-last',
        state.backupScheduleLast ? '最近排程備份　' + date(state.backupScheduleLast) : '尚無排程備份紀錄'
      );
      const latest = list.reduce((max, item) => Math.max(max, item.time), 0);
      text('sb-latest', list.length ? '最近的備份' : '尚無備份');
      text('sb-time', list.length ? date(latest) : '可隨時手動建立');
      loaded = true;
      period();
      draw();
    }
    activate = () => {
      period();
      if (loaded) {
        layout();
        inspect();
      }
    };
    return { activate, render, selectionChanged, toggleAll, expired, showPreview, trialResult, closePreview };
  }
  window.settingsBackups = Object.freeze({ mount, activate: () => activate() });
})();
