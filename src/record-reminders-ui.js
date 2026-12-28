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
  const search = $('record-reminder-search'),
    recordKey = $('record-reminder-record'),
    choices = $('cr-choices');
  let active = -1,
    matches = [];
  function closePicker() {
    choices.hidden = true;
    choices.replaceChildren();
    search.setAttribute('aria-expanded', 'false');
    search.removeAttribute('aria-activedescendant');
    active = -1;
    matches = [];
  }
  function pick(record) {
    closePicker();
    recordKey.value = record?.id || '';
    search.value = record?.label || '';
    search.removeAttribute('aria-invalid');
  }
  function choose(record) {
    if (!record || saving || search.disabled) return;
    const changed = record.id !== recordKey.value;
    pick(record);
    if (changed) {
      dirty = true;
      $('record-reminder-include-notes').checked = false;
      messageFields();
    }
    $('record-reminder-status').textContent = '';
    search.focus();
  }
  function showPicker() {
    if (search.disabled || saving) return;
    closePicker();
    const query = recordKey.value ? '' : search.value.trim().toLocaleLowerCase();
    let selected;
    for (const record of records) {
      if (record.id === recordKey.value) selected = record;
      else if (matches.length < 500 && record.label.toLocaleLowerCase().includes(query)) matches.push(record);
    }
    if (selected) matches.unshift(selected);
    matches = matches.slice(0, 500);
    for (const [index, record] of matches.entries()) {
      const option = node('div', record.label);
      option.id = 'cr-option-' + index;
      option.setAttribute('role', 'option');
      option.setAttribute('aria-selected', String(record === selected));
      option.addEventListener('mousedown', (e) => e.preventDefault());
      option.addEventListener('click', () => choose(record));
      choices.append(option);
    }
    if (!matches.length)
      choices.append(
        node('p', records.length ? '找不到符合的紀錄，請修改關鍵字。' : '尚無可用紀錄，請先到工作區建立紀錄。')
      );
    else if (matches.length === 500) choices.append(node('p', '顯示前 500 筆，可輸入關鍵字縮小範圍。'));
    choices.hidden = false;
    search.setAttribute('aria-expanded', 'true');
    choices.scrollTop = 0;
  }
  search.addEventListener('click', () => {
    if (choices.hidden) showPicker();
    if (recordKey.value) search.select?.();
  });
  search.addEventListener('blur', closePicker);
  search.addEventListener('input', () => {
    if (recordKey.value) {
      recordKey.value = '';
      $('record-reminder-include-notes').checked = false;
      messageFields();
    }
    dirty = true;
    showPicker();
  });
  search.addEventListener('keydown', (event) => {
    if (event.isComposing || event.keyCode === 229) return;
    if (event.key === 'Escape' && !choices.hidden) {
      event.preventDefault();
      event.stopPropagation();
      closePicker();
    } else if (event.key === 'Enter' && !choices.hidden) {
      event.preventDefault();
      if (active >= 0) choose(matches[active]);
      else if (matches.length === 1) choose(matches[0]);
      else if (recordKey.value) closePicker();
      else fail('請從清單選取一筆紀錄。');
    } else if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
      event.preventDefault();
      if (choices.hidden) showPicker();
      if (!matches.length) return;
      const n = event.key === 'ArrowDown' ? 1 : -1;
      active = active === -1 ? (n === 1 ? 0 : matches.length - 1) : (active + n + matches.length) % matches.length;
      for (const [i, el] of [...choices.children].slice(0, matches.length).entries())
        el.setAttribute('aria-selected', String(i === active));
      const current = choices.children[active];
      search.setAttribute('aria-activedescendant', current.id);
      current.scrollIntoView({ block: 'nearest' });
    }
  });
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
    pick(records.find((r) => r.id === recordId));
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
    original = null,
    direct = false;
  function idle() {
    return window.notesUI?.canLeave?.() !== false && !document.querySelector('dialog[open]');
  }
  function mayDiscard() {
    return !saving && (!dirty || window.confirm('尚有未儲存的提醒內容，確定捨棄變更？'));
  }
  function mode(on) {
    closePicker();
    dirty = false;
    editor.open = on;
    editor.hidden = !on;
    detail.hidden = on;
    $('record-reminder-status').textContent = '';
  }
  function layout(creating) {
    modal.dataset.mode = creating ? 'new' : 'manage';
    const heading = $('record-reminders-title');
    heading.textContent = creating ? '新增提醒' : '全部提醒排程';
    mark(heading, 'bell');
    $('record-reminders-add').hidden = creating;
    $('cr-heading').hidden = creating;
    const grip = modal.querySelector('.dialog-size-grip');
    if (grip) grip.setAttribute('aria-label', '調整' + heading.textContent + '尺寸');
    $('cr-back').textContent = creating && !direct ? '返回排程' : '取消';
  }
  function startEditor(item, recordId, date) {
    if (!mayDiscard()) return;
    layout(!item);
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
        search.value = '草稿提醒 ／ ' + item.title;
        recordKey.value = '';
      }
      $('record-reminder-at').value = local(item.at);
      $('record-reminder-repeat').value = item.repeat;
      $('record-reminder-delivery').value = item.delivery;
      editMessage(item);
    }
    const now = local(Date.now()),
      today = now.slice(0, 10),
      hint = $('cr-date-hint');
    const day = !item && /^\d{4}-\d\d-\d\d$/.test(date) ? date : '';
    if (day && day > today) $('record-reminder-at').value = day + 'T09:00';
    hint.hidden = !day || day >= today;
    hint.textContent = hint.hidden ? '' : '所選日期 ' + day + ' 已過，預設改為從現在起 1 小時後。請確認提醒時間。';
    $('record-reminder-at').min = now;
    $('cr-preview').open = false;
    $('cr-fields').open = false;
    $('cr-fields').hidden = standalone;
    editor.scrollTop = 0;
    $(item || recordId ? 'record-reminder-at' : 'record-reminder-search').focus();
  }
  function inspect(item) {
    detail.replaceChildren();
    if (!item) {
      detail.append(
        field(
          'p',
          'cr-help',
          value.items.length ? '選取提醒查看訊息，或調整篩選條件。' : '新增提醒後，可以在這裡查看時間、內容及通知方式。'
        )
      );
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
    modal.querySelector('.cr-save').inert = on;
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
      const masterLabel = window.studioProductivity?.masterLabels(workspace);
      const tables = new Map(workspace.sheets.map((s) => [s.id, s.name]));
      const labels = new Map();
      records = workspace.records
        .filter((record) => window.notesModel.live(workspace, record))
        .map((record) => {
          const label = [record.title, tables.get(record.sheetId), masterLabel?.(record)].filter(Boolean).join(' ／ ');
          labels.set(label, (labels.get(label) || 0) + 1);
          return { id: record.id, label };
        });
      for (const record of records) if (labels.get(record.label) > 1) record.label += ' · ' + record.id.slice(0, 8);
      const target = records.some((record) => record.id === recordId) ? recordId : undefined;
      $('record-reminders-query').value = '';
      $('record-reminders-filter').value = automatic || params.filter === 'fired' ? 'fired' : 'all';
      selected = params.id || '';
      direct = Boolean(target || (params.newItem && !recordId));
      layout(direct);
      mode(false);
      render(list);
      modal.showModal();
      if (direct) startEditor(null, target, params.date);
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
    if (saving || !editor.open || !modal.open) return;
    if (!original?.standalone && !records.some((record) => record.id === recordKey.value)) {
      search.setAttribute('aria-invalid', 'true');
      editor.scrollTop = 0;
      search.focus();
      showPicker();
      fail('請從清單選取有效的關聯紀錄。');
      return;
    }
    closePicker();
    lock(true);
    try {
      if (
        original &&
        !value.items.some(
          (i) =>
            i.id === original.id &&
            i.at === original.at &&
            i.status === original.status &&
            i.repeat === original.repeat &&
            i.recordId === original.recordId &&
            i.message === original.message &&
            i.delivery === original.delivery &&
            i.includeNotes === original.includeNotes &&
            JSON.stringify(i.fieldIds) === JSON.stringify(original.fieldIds)
        )
      )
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
      if (!again && !direct) layout(false);
      mode(false);
      render(result);
      if (again) {
        lock(false);
        startEditor();
      } else if (direct) {
        modal.close();
        if ($('planning-status')) $('planning-status').textContent = '提醒已儲存。';
      } else {
        $('record-reminders-add').focus();
      }
      const filtered = !direct && !again && result.savedId && result.savedId !== selected;
      fail(filtered ? '提醒已儲存，但不在目前的篩選範圍。' : '提醒已儲存。');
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
          $('cr-date-hint').hidden = true;
          dirty = true;
        },
        'cp-button'
      )
    );
  }
  for (const [id, name] of [
    ['record-reminders-add', 'plus'],
    ['cr-settings', 'settings'],
    ['record-reminders-close', 'x']
  ])
    mark($(id), name);
  $('cr-heading').addEventListener('click', (e) => e.preventDefault());
  form.addEventListener('input', () => (dirty = true));
  form.addEventListener('change', () => (dirty = true));
  function back() {
    if (!mayDiscard()) return;
    mode(false);
    if (direct) {
      modal.close();
      return;
    }
    layout(false);
    render(value);
    $('record-reminders-add').focus();
  }
  $('cr-back').addEventListener('click', back);
  $('record-reminder-at').addEventListener('input', () => ($('cr-date-hint').hidden = true));
  $('cr-settings').addEventListener('click', () => {
    if (mayDiscard()) {
      modal.close();
      window.settingsUI.openCategory('reminders');
    }
  });
  modal.addEventListener('cancel', (e) => {
    e.preventDefault();
    if (!choices.hidden) closePicker();
    else if (editor.open) back();
    else if (mayDiscard()) modal.close();
  });
  modal.addEventListener('close', closePicker);
  for (const id of ['record-reminder-new', 'record-reminders-add'])
    $(id).addEventListener('click', () => startEditor());
  $('record-reminders-query').addEventListener('input', () => render(value));
  $('record-reminders-filter').addEventListener('change', () => render(value));
  $('record-reminders-close').addEventListener('click', () => {
    if (mayDiscard()) modal.close();
  });
  for (const id of ['notes-reminders-open', 'settings-reminders-open', 'record-reminder-review'])
    $(id).addEventListener('click', () => open());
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
