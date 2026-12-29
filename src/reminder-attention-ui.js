'use strict';
(() => {
  const $ = (id) => document.getElementById(id),
    api = window.attentionAPI;
  let busy = false,
    request = 0;
  const node = (tag, text) => {
    const item = document.createElement(tag);
    if (text !== undefined) item.textContent = text;
    return item;
  };
  function lock(value) {
    busy = value;
    document.body.setAttribute('aria-busy', String(value));
    for (const button of document.querySelectorAll('button')) button.disabled = value;
  }
  function fail(error) {
    $('attention-status').textContent = String(error.message || error);
    window.studioDiagnostics?.report('reminder-attention', String(error.message || error));
  }
  function render(data) {
    document.documentElement.dataset.theme = data.theme;
    document.documentElement.style.fontSize = (data.fontSize || '13') + 'px';
    $('attention-summary').textContent = data.items.length
      ? '有 ' + data.items.length + ' 筆紀錄需要處理'
      : '本次提醒已處理。';
    $('attention-sound').textContent = data.sound
      ? data.repeatMinutes
        ? '提示音每 ' + data.repeatMinutes + ' 分鐘重播，直到完成、延後或關閉。'
        : '提示音只播放一次。'
      : '提示音已關閉。';
    const root = $('attention-list');
    root.replaceChildren();
    for (const item of data.items) {
      const card = node('article');
      card.append(
        node('small', item.sheet),
        node('h2', item.title),
        node('p', '到期：' + new Date(item.at).toLocaleString())
      );
      if (item.messageContent) card.append(node('p', item.messageContent));
      const actions = node('div');
      actions.className = 'attention-actions';
      for (const [label, method] of [
        ['延後 ' + data.snoozeMinutes + ' 分鐘', 'snooze'],
        ['完成', 'complete']
      ]) {
        const button = node('button', label);
        button.type = 'button';
        if (method === 'complete') button.className = 'attention-complete';
        button.addEventListener('click', async () => {
          if (busy) return;
          lock(true);
          ++request;
          try {
            render(await api[method](item.id));
            $('attention-status').textContent = '';
          } catch (error) {
            fail(error);
          } finally {
            lock(false);
          }
        });
        actions.append(button);
      }
      card.append(actions);
      root.append(card);
    }
    lock(busy);
  }
  document.addEventListener?.('keydown', (e) => {
    if (e.key === 'Escape' && !e.isComposing && !busy) {
      e.preventDefault();
      $('attention-dismiss').click();
    }
  });
  api.onChanged((data) => {
    ++request;
    render(data);
  });
  $('attention-dismiss').addEventListener('click', async () => {
    if (busy) return;
    lock(true);
    try {
      await api.dismiss();
    } catch (error) {
      fail(error);
    } finally {
      lock(false);
    }
  });
  const initial = ++request;
  api
    .get()
    .then((data) => {
      if (initial === request) render(data);
    })
    .catch(fail);
})();
