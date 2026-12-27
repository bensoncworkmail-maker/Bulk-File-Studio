'use strict';
(() => {
  const $ = (id) => document.getElementById(id),
    api = window.remindersAPI;
  if (!api) return;
  let saving = false,
    opening = false,
    requestedRecord = null,
    value = { items: [] },
    records = [],
    editing = null,
    queued = false,
    preferences = { reminderSnoozeMinutes: 10 },
    workspace = { sheets: [], records: [] },
    fieldChecks = [];
  const node = (tag, text) => {
      const item = document.createElement(tag);
      if (text !== undefined) item.textContent = text;
      return item;
    },
    local = (value) => {
      const date = new Date(value);
      return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    };
  function fail(error) {
    $('record-reminder-status').textContent = String(error.message || error);
  }
  function pick(selected = $('record-reminder-record').value) {
    const query = $('record-reminder-search').value.toLocaleLowerCase(),
      root = $('record-reminder-record');
    root.replaceChildren();
    for (const item of [
      ...records.filter((item) => item.id === selected),
      ...records.filter(
        (item) => item.id !== selected && (item.title + ' ' + item.sheet).toLocaleLowerCase().includes(query)
      )
    ].slice(0, 500)) {
      const option = node('option', item.sheet + ' ／ ' + item.title);
      option.value = item.id;
      root.append(option);
    }
    if (selected) root.value = selected;
  }
  function messageFields(selected = []) {
    const record = workspace.records.find((item) => item.id === $('record-reminder-record').value),
      sheet = workspace.sheets.find((item) => item.id === record?.sheetId),
      root = $('record-reminder-fields');
    root.replaceChildren();
    fieldChecks = [];
    for (const field of sheet?.fields || []) {
      const label = node('label'),
        check = node('input');
      check.type = 'checkbox';
      check.checked = selected.includes(field.id);
      label.className = 'check-row';
      label.append(check, node('span', field.label));
      root.append(label);
      fieldChecks.push({ id: field.id, check });
    }
    if (!fieldChecks.length) root.append(node('p', '此表格沒有自訂欄位。'));
    previewMessage();
  }
  function previewMessage() {
    const record = workspace.records.find((item) => item.id === $('record-reminder-record').value),
      sheet = workspace.sheets.find((item) => item.id === record?.sheetId),
      parts = [$('record-reminder-message').value, original?.standalone?.body];
    if (record && $('record-reminder-include-notes').checked && record.notes) parts.push('筆記：' + record.notes);
    for (const item of fieldChecks.filter((item) => item.check.checked)) {
      const field = sheet.fields.find((field) => field.id === item.id),
        value = window.notesModel.cell(workspace, field, record.values?.[field.id]);
      if (value) parts.push(field.label + '：' + value);
    }
    $('record-reminder-message-preview').textContent =
      parts.filter(Boolean).join('\n').slice(0, 4000) || '未填自訂內容；到期時顯示紀錄名稱與表格。';
  }
  function editMessage(item = {}) {
    $('record-reminder-message').value = item.message || '';
    $('record-reminder-include-notes').checked = item.includeNotes === true;
    messageFields(item.fieldIds || []);
  }
  function reset(recordId) {
    editing = null;
    $('record-reminder-search').value = '';
    pick(recordId);
    $('record-reminder-at').value = local(Date.now() + 3600000);
    $('record-reminder-repeat').value = 'none';
    $('record-reminder-delivery').value = 'default';
    $('record-reminder-status').textContent = '';
    editMessage();
  }
  function button(text, action) {
    const item = node('button', text);
    item.type = 'button';
    item.className = 'btn btn-ghost';
    item.addEventListener('click', () => Promise.resolve().then(action).catch(fail));
    return item;
  }

  const modal = $('record-reminders-dialog'),
    editor = $('record-reminder-editor'),
    form = $('record-reminder-form'),
    detail = $('cr-detail');
  const repeat = { none: '一次', daily: '每天', weekly: '每週' },
    delivery = {
      default: '依設定頁',
      notification: '系統通知',
      overlay: '程式內彈窗',
      both: '通知與彈窗',
      attention: '強提醒'
    };
  const format = (t) => local(t).replace('T', ' ').replaceAll('-', '/');
  const field = (tag, cls, text) => {
    const x = node(tag, text);
    x.className = cls;
    return x;
  };
  const mark = (el, name) => {
    if (window.searchStudio) el.prepend(window.searchStudio.ic(name, 16));
    return el;
  };
  function action(text, fn, cls, icon) {
    const b = button(text, fn);
    b.className = cls;
    b.title = text;
    b.setAttribute('aria-label', text);
    if (icon) {
      if (cls.includes('cp-icon') && window.searchStudio) b.textContent = '';
      mark(b, icon);
    }
    return b;
  }
  const status = (x) =>
    field(
      'span',
      'cp-pill ' + (!x.available ? '' : x.status === 'fired' ? 'cr-fired' : 'cr-pending'),
      !x.available ? '已回收／不存在' : x.status === 'fired' ? '待處理' : '尚未到期'
    );
  let selected = '',
    dirty = false,
    original = null;
  function idle() {
    return window.notesUI?.canLeave?.() !== false && !document.querySelector('dialog[open]');
  }
  function mayDiscard() {
    return !saving && (!dirty || window.confirm('尚有未儲存的提醒內容，確定捨棄變更？'));
  }
  function mode(on) {
    dirty = false;
    editor.open = on;
    editor.hidden = !on;
    detail.hidden = on;
    $('record-reminder-status').textContent = '';
  }
  function startEditor(item, recordId, date) {
    if (!mayDiscard()) return;
    mode(true);
    detail.replaceChildren();
    original = item || null;
    reset(recordId || item?.recordId || '');
    $('record-reminder-new').hidden = !item;
    $('cr-heading').textContent = item ? '編輯提醒' : '新增提醒';
    const standalone = Boolean(item?.standalone);
    for (const id of ['record-reminder-record', 'record-reminder-search', 'record-reminder-include-notes'])
      $(id).disabled = standalone;
    if (item) {
      editing = item.id;
      if (standalone) {
        const option = node('option', '草稿提醒 ／ ' + item.title);
        option.value = '';
        $('record-reminder-record').prepend(option);
        $('record-reminder-record').value = '';
      }
      $('record-reminder-at').value = local(item.at);
      $('record-reminder-repeat').value = item.repeat;
      $('record-reminder-delivery').value = item.delivery;
      editMessage(item);
    } else if (date && date > local(Date.now()).slice(0, 10)) $('record-reminder-at').value = date + 'T09:00';
    $('record-reminder-at').min = local(Date.now());
    $('record-reminder-message-preview').parentElement?.setAttribute('open', '');
    $(item || recordId ? 'record-reminder-at' : 'record-reminder-search').focus();
  }
  function inspect(item) {
    detail.replaceChildren();
    if (!item) {
      detail.append(field('p', 'cr-help', '選取提醒查看訊息，或新增提醒。'));
      return;
    }
    const head = field('div', 'cp-line'),
      meta = field('span', 'cp-grow', item.sheet),
      messages = field('div', 'cr-message'),
      lines = node('dl'),
      commands = field('div', 'cr-tools'),
      bottom = field('div', 'cr-bottom');
    const edit = () => startEditor(item);
    head.append(
      status(item),
      meta,
      action('編輯提醒', edit, 'cp-icon', 'edit'),
      action('移除提醒', () => perform(item, 'remove'), 'cp-icon cr-danger', 'trash')
    );
    for (const [k, v] of [
      ['提醒時間', format(item.at)],
      ['重複', repeat[item.repeat]],
      [
        '提醒方式',
        item.delivery === 'default'
          ? '依設定頁 · ' + (delivery[preferences.reminderDelivery] || '預設')
          : delivery[item.delivery]
      ],
      ['所屬', item.sheet]
    ]) {
      lines.append(node('dt', k), node('dd', v));
    }
    messages.append(
      node('strong', '提醒訊息'),
      node('p', item.messageContent || '未填自訂訊息，提醒時會顯示名稱與表格。')
    );
    const mins = preferences.reminderSnoozeMinutes || 10,
      more = node('select');
    more.setAttribute('aria-label', '選擇延後時間');
    for (const m of [0, 5, 10, 15, 30, 60]) {
      const o = node('option', m ? '延後 ' + m + ' 分鐘' : '更多');
      o.value = String(m);
      more.append(o);
    }
    more.addEventListener('change', () => {
      const n = Number(more.value);
      more.value = '0';
      if (n) void perform(item, 'snooze', n);
    });
    commands.append(
      action('完成', () => perform(item, 'ack'), 'cp-soft', 'check'),
      action('延後 ' + mins + ' 分鐘', () => perform(item, 'snooze', mins), 'cp-button', 'clock'),
      more
    );
    bottom.append(action('編輯提醒', edit, 'cp-button', 'edit'));
    if (!item.standalone) {
      const jump = action(
        '開啟紀錄',
        async () => {
          if (saving || !item.available) return;
          modal.close();
          await window.notesUI.openSearchTarget('record', item.recordId);
        },
        'cp-soft',
        'external'
      );
      jump.disabled = !item.available;
      bottom.append(jump);
    }
    detail.append(
      head,
      node('h3', item.title),
      lines,
      messages,
      commands,
      field('p', 'cr-help', item.repeat === 'none' ? '單次提醒完成後會移除。' : '完成後會依循環規則排定下一次提醒。'),
      bottom
    );
  }
  function render(next) {
    value = next;
    const due = next.items.filter((item) => item.status === 'fired' && item.available);
    if (!due.length) queued = false;
    $('record-reminder-banner').hidden = !due.length;
    $('record-reminder-count').textContent = '有 ' + due.length + ' 筆紀錄提醒待處理';
    const root = $('record-reminders-list'),
      query = $('record-reminders-query').value.trim().toLocaleLowerCase(),
      filter = $('record-reminders-filter').value || 'all',
      ordered = next.items.slice().sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
    const upcoming = ordered.find((i) => i.available && i.status === 'pending');
    $('cr-overview').textContent =
      next.error ||
      [
        preferences.remindersEnabled === false ? '已停用通知' : '已啟用通知',
        '待處理 ' + due.length + ' 筆',
        upcoming ? '下次提醒 ' + format(upcoming.at) : '沒有待排程提醒'
      ].join('　·　');
    const shown = ordered.filter(
      (item) =>
        (!query || (item.title + ' ' + item.sheet).toLocaleLowerCase().includes(query)) &&
        (filter === 'all' ||
          (filter === 'unavailable' && !item.available) ||
          (item.available && item.status === filter))
    );
    $('record-reminders-summary').textContent =
      '共 ' + next.items.length + ' 筆　·　待處理 ' + due.length + ' 筆　·　顯示 ' + shown.length + ' 筆';
    const chosen = shown.find((i) => i.id === selected) || shown[0];
    selected = chosen?.id || '';
    root.replaceChildren();
    for (const item of shown) {
      const row = button('', () => {
        if (!mayDiscard()) return;
        selected = item.id;
        mode(false);
        render(value);
        root.querySelector('[aria-pressed="true"]')?.focus();
      });
      row.className = 'cr-row';
      row.setAttribute('aria-pressed', String(item === chosen));
      const tag = node('strong', item.title);
      tag.title = item.title;
      row.append(tag, status(item), node('small', [format(item.at), item.sheet, repeat[item.repeat]].join(' · ')));
      root.append(row);
    }
    if (!shown.length)
      root.append(
        field(
          'p',
          'cr-help',
          next.error || (next.items.length ? '沒有符合篩選的提醒。' : '尚無提醒，按「新增提醒」開始。')
        )
      );
    if (!editor.open) inspect(chosen);
  }
  function lock(on) {
    saving = on;
    form.setAttribute('aria-busy', String(on));
    modal.setAttribute('aria-busy', String(on));
    form.inert = on;
  }
  async function perform(item, method, minutes, notify = fail) {
    if (saving || !item || !['ack', 'remove', 'snooze'].includes(method)) return;
    if (method === 'remove' && !window.confirm('確定移除「' + item.title + '」的提醒排程？紀錄本身會保留。')) return;
    lock(true);
    try {
      if (api.canPresent && !(await api.canPresent(false))) throw Error('目前有操作進行中，請稍後再試。');
      const fresh = await api.list(),
        current = fresh.items.find((i) => i.id === item.id);
      if (!current || current.at !== item.at || current.repeat !== item.repeat || current.status !== item.status) {
        render(fresh);
        throw Error('提醒已變更，請重新選取。');
      }
      render(await api[method](item.id, minutes));
      notify(
        method === 'ack'
          ? item.repeat === 'none'
            ? '已完成提醒。'
            : '已完成並排定下次提醒。'
          : method === 'remove'
            ? '已移除提醒。'
            : '已延後 ' + minutes + ' 分鐘。'
      );
    } catch (error) {
      notify(error.message || String(error));
    } finally {
      lock(false);
    }
  }
  async function open(recordId, automatic = false, params = {}) {
    if (opening || saving || modal.open) {
      if (recordId) requestedRecord = recordId;
      return;
    }
    opening = true;
    try {
      const defer = () => {
        if (automatic) queued = true;
        if (recordId) requestedRecord = recordId;
      };
      if ((api.canPresent && !(await api.canPresent(automatic))) || !idle()) {
        defer();
        return;
      }
      const [data, prefs, list] = await Promise.all([window.workspaceAPI.get(), window.desktopAPI.get(), api.list()]);
      if (!idle() || (api.canPresent && !(await api.canPresent(automatic))) || !idle()) {
        defer();
        return;
      }
      preferences = prefs;
      workspace = data.document;
      records = workspace.records
        .filter((record) => window.notesModel.live(workspace, record))
        .map((record) => ({
          id: record.id,
          title: record.title,
          sheet: workspace.sheets.find((sheet) => sheet.id === record.sheetId).name
        }));
      const target = records.some((record) => record.id === recordId) ? recordId : undefined;
      $('record-reminders-query').value = '';
      $('record-reminders-filter').value = automatic || params.filter === 'fired' ? 'fired' : 'all';
      selected = params.id || '';
      mode(false);
      render(list);
      modal.showModal();
      if (target || (params.newItem && !recordId)) startEditor(null, target, params.date);
      else $('record-reminders-list').querySelector('[aria-pressed="true"]')?.scrollIntoView?.({ block: 'nearest' });
      if (recordId && !target) fail('要設定提醒的紀錄已移除。');
      if (params.id && params.id !== selected) fail('此提醒已變更或移除。');
      if (requestedRecord === recordId) requestedRecord = null;
      queued = false;
    } catch (error) {
      fail(error);
    } finally {
      opening = false;
    }
  }
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (saving) return;
    lock(true);
    try {
      if (original && !value.items.some((i) => i.id === original.id && i.at === original.at))
        throw Error('提醒已變更，請取消後再重新選取。');
      const again = event.submitter?.id === 'cr-save-more';
      const result = await api.save({
        id: editing || undefined,
        recordId: original?.standalone ? null : $('record-reminder-record').value,
        ...(original?.standalone ? { standalone: original.standalone } : {}),
        at: new Date($('record-reminder-at').value).toISOString(),
        repeat: $('record-reminder-repeat').value,
        delivery: $('record-reminder-delivery').value,
        message: $('record-reminder-message').value,
        includeNotes: $('record-reminder-include-notes').checked,
        fieldIds: fieldChecks.filter((item) => item.check.checked).map((item) => item.id)
      });
      selected = editing = result.savedId || editing;
      original = result.items.find((i) => i.id === editing);
      $('record-reminders-filter').value = 'all';
      $('record-reminders-query').value = '';
      mode(false);
      render(result);
      if (again) {
        lock(false);
        startEditor();
      }
      fail('提醒已儲存。');
      $('record-reminders-list').querySelector('[aria-pressed="true"]')?.scrollIntoView?.({ block: 'nearest' });
    } catch (error) {
      fail(error);
    } finally {
      lock(false);
    }
  });
  for (const [name, n] of [
    ['10 分鐘後', 10],
    ['30 分鐘後', 30],
    ['1 小時後', 60],
    ['明天 09:00', 0]
  ]) {
    $('cr-time').append(
      action(
        name,
        () => {
          const d = new Date();
          if (n) d.setMinutes(d.getMinutes() + n);
          else {
            d.setDate(d.getDate() + 1);
            d.setHours(9, 0);
          }
          $('record-reminder-at').value = local(d);
          dirty = true;
        },
        'cp-button'
      )
    );
  }
  for (const [id, name] of [
    ['record-reminders-title', 'bell'],
    ['record-reminders-add', 'plus'],
    ['cr-settings', 'settings'],
    ['record-reminders-close', 'x']
  ])
    mark($(id), name);
  $('cr-heading').addEventListener('click', (e) => e.preventDefault());
  form.addEventListener('input', () => (dirty = true));
  form.addEventListener('change', () => (dirty = true));
  $('cr-back').addEventListener('click', () => {
    if (mayDiscard()) {
      mode(false);
      render(value);
    }
  });
  $('cr-settings').addEventListener('click', () => {
    if (mayDiscard()) {
      modal.close();
      window.settingsUI.openCategory('reminders');
    }
  });
  modal.addEventListener('cancel', (e) => {
    if (!mayDiscard()) e.preventDefault();
  });
  $('record-reminder-search').addEventListener('input', () => {
    pick('');
    messageFields();
  });
  for (const id of ['record-reminder-new', 'record-reminders-add'])
    $(id).addEventListener('click', () => startEditor());
  $('record-reminders-query').addEventListener('input', () => render(value));
  $('record-reminders-filter').addEventListener('change', () => render(value));
  $('record-reminders-close').addEventListener('click', () => {
    if (mayDiscard()) modal.close();
  });
  for (const id of ['notes-reminders-open', 'settings-reminders-open', 'record-reminder-review'])
    $(id).addEventListener('click', () => open());
  $('record-reminder-record').addEventListener('change', () => messageFields());
  $('record-reminder-message').addEventListener('input', previewMessage);
  $('record-reminder-include-notes').addEventListener('change', previewMessage);
  $('record-reminder-fields').addEventListener('change', previewMessage);
  window.desktopAPI.onChanged?.((payload) => {
    if (payload.settings) {
      preferences = payload.settings;
      if (!preferences.remindersEnabled) queued = false;
      render(value);
    }
  });
  api.onOpen?.((id, reminderId, date) => {
    if (!id) {
      void open(undefined, false, { id: reminderId, date, newItem: !!date });
      return;
    }
    requestedRecord = id;
    if (idle()) void open(id);
  });
  api.onChanged((next) => {
    render(next);
    if (next.popup) {
      queued = !$('record-reminders-dialog').open;
      if (queued && !requestedRecord && idle()) open(undefined, true);
    }
  });
  setInterval(() => {
    if (!idle()) return;
    if (requestedRecord) void open(requestedRecord);
    else if (queued) void open(undefined, true);
  }, 5000);
  Promise.all([api.list(), window.desktopAPI.get()])
    .then(([next, prefs]) => {
      preferences = prefs;
      render(next);
      queued =
        prefs.remindersEnabled !== false &&
        next.items.some(
          (item) =>
            item.status === 'fired' &&
            item.available &&
            ['overlay', 'both'].includes(item.delivery === 'default' ? prefs.reminderDelivery : item.delivery)
        );
    })
    .catch(fail);
  window.recordRemindersUI = Object.freeze({ open, perform });
})();
