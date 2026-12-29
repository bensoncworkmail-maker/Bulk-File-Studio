'use strict';
(() => {
  function mount(root, { openFeature, storage, reader = false } = {}) {
    try {
      storage ??= window.localStorage;
    } catch {}
    const M = window.userGuideModel,
      key = 'bfs-guide-checklist-v1',
      node = (tag, text, cls) => {
        const el = document.createElement(tag);
        if (text !== undefined) el.textContent = text;
        if (cls) el.className = cls;
        return el;
      };
    const button = (text, run) => {
      const el = node('button', text);
      el.type = 'button';
      el.addEventListener('click', run);
      return el;
    };
    const intro = node('header', undefined, 'guide-hero');
    intro.append(
      node('p', 'BULK FILE STUDIO · v' + M.version, 'guide-eyebrow'),
      node('h1', '從第一個收藏，開始整理你的工作'),
      node('p', '新手使用指南｜可搜尋、可列印、完全離線。先完成一個小任務，再逐步加入其他功能。'),
    );
    const toolbar = node('div', undefined, 'guide-toolbar'),
      label = node('label', '搜尋指南 '),
      search = node('input');
    search.type = 'search';
    search.maxLength = 160;
    search.placeholder = '例如：提醒、共享、排序、備份';
    search.setAttribute('aria-label', '搜尋指南');
    label.append(search);
    const count = node('span');
    count.setAttribute('role', 'status');
    toolbar.append(
      label,
      button('清除搜尋', () => {
        search.value = '';
        filter();
        search.focus();
      }),
      button('列印／另存 PDF', () => window.print()),
      count,
    );
    const checklist = node('section', undefined, 'guide-checklist');
    checklist.append(node('h2', '新手入門清單'));
    const progress = node('p');
    progress.setAttribute('role', 'status');
    let completed = [];
    try {
      completed = M.progress(JSON.parse(storage?.getItem(key) || '[]'));
    } catch {}
    const bar = node('progress');
    bar.max = M.checklist.length;
    bar.setAttribute('aria-label', '入門進度');
    const checks = [];
    const update = () => {
      bar.value = completed.length;
      progress.textContent = '已完成 ' + completed.length + '／' + M.checklist.length + ' 項（僅記錄學習進度）';
    };
    function persist() {
      try {
        if (!storage) throw Error('storage unavailable');
        storage.setItem(key, JSON.stringify(completed));
        update();
      } catch {
        update();
        progress.textContent += '；目前無法儲存，關閉後可能不會保留。';
      }
    }
    for (const [id, text, feature] of M.checklist) {
      const row = node('div', undefined, 'guide-check-row'),
        label = node('label'),
        check = node('input');
      check.type = 'checkbox';
      check.checked = completed.includes(id);
      check.setAttribute('aria-label', text);
      checks.push([id, check]);
      check.addEventListener('change', () => {
        completed = M.progress(checks.filter(([, el]) => el.checked).map(([id]) => id));
        persist();
      });
      label.append(check, node('span', text));
      row.append(label);
      if (openFeature) row.append(button('前往操作', () => openFeature(feature)));
      checklist.append(row);
    }
    checklist.append(
      progress,
      button('重設學習進度', () => {
        if (reader && !window.confirm('重設六項入門清單的學習進度？已建立的資料會保留。')) return;
        completed = [];
        for (const [, check] of checks) check.checked = false;
        persist();
      }),
    );
    update();
    const layout = node('div', undefined, 'guide-layout'),
      toc = node('nav', undefined, 'guide-toc'),
      content = node('div', undefined, 'guide-content');
    toc.setAttribute('aria-label', '指南章節');
    const cards = new Map(),
      links = new Map();
    for (const chapter of M.chapters) {
      const link = node('a', reader ? chapter.title.split('｜').at(-1) : chapter.title);
      if (reader) link.dataset.index = chapter.title.split('｜')[0];
      link.href = '#guide-' + chapter.id;
      link.addEventListener('click', (event) => {
        event.preventDefault();
        const card = cards.get(chapter.id);
        if (!card || card.hidden) return;
        if (reader) {
          select(chapter.id, true);
          return;
        }
        const heading = card.querySelector('h2');
        heading.setAttribute('tabindex', '-1');
        heading.focus({ preventScroll: true });
        card.scrollIntoView({ block: 'start' });
      });
      toc.append(link);
      links.set(chapter.id, link);
      const article = node('section', undefined, 'guide-chapter');
      article.id = 'guide-' + chapter.id;
      if (reader)
        article.append(node('small', chapter.title.split('｜')[0] + '　/　' + M.chapters.length, 'hn-number'));
      article.append(node('h2', reader ? chapter.title.split('｜').at(-1) : chapter.title));
      if (chapter.intro) article.append(node('p', chapter.intro));
      if (chapter.steps) {
        const list = node('ol');
        for (const step of chapter.steps) list.append(node('li', step));
        article.append(list);
      }
      if (chapter.table) {
        const wrap = node('div', undefined, 'guide-table-wrap'),
          table = node('table');
        table.setAttribute('aria-label', chapter.title);
        chapter.table.forEach((cells, index) => {
          const row = node('tr');
          for (const value of cells) {
            const cell = node(index === 0 ? 'th' : 'td', value);
            if (index === 0) cell.setAttribute('scope', 'col');
            row.append(cell);
          }
          table.append(row);
        });
        wrap.append(table);
        article.append(wrap);
      }
      if (chapter.example) article.append(node('pre', chapter.example));
      if (chapter.tip) article.append(node('p', chapter.tip, 'guide-tip'));
      if (openFeature && chapter.feature)
        article.append(button('前往' + chapter.feature, () => openFeature(chapter.feature)));
      cards.set(chapter.id, article);
      content.append(article);
    }
    const empty = node('p', '找不到符合的章節，請試試其他關鍵字或清除搜尋。', 'guide-empty');
    let active = M.chapters[0].id,
      ids = [];
    const previous = button('‹　上一章', () => select(ids[ids.indexOf(active) - 1], true));
    const next = button('下一章　›', () => select(ids[ids.indexOf(active) + 1], true));
    const footer = node('div', undefined, 'hn-steps');
    footer.append(previous, next);
    content.append(empty);
    if (reader) {
      const side = node('aside'),
        body = node('div', undefined, 'hn-reader');
      const fold = button('', () => {
        checklist.hidden = !checklist.hidden;
        fold.setAttribute('aria-expanded', String(!checklist.hidden));
      });
      fold.className = 'hn-fold';
      fold.append(node('strong', '新手入門清單'), bar, progress);
      fold.setAttribute('aria-expanded', 'false');
      const clear = toolbar.querySelector('button');
      clear.textContent = '清除';
      clear.setAttribute('aria-label', '清除搜尋');
      toolbar.replaceChildren(label, clear);
      checklist.hidden = true;
      side.append(toolbar, count, toc);
      content.append(footer);
      body.append(fold, checklist, content);
      layout.append(side, body);
      root.replaceChildren(layout);
    } else {
      layout.append(toc, content);
      root.replaceChildren(intro, toolbar, checklist, layout);
    }
    root.classList.add('user-guide');
    function select(id, focus = false) {
      active = id;
      for (const [key, card] of cards) {
        const cur = id === key;
        card.classList.toggle('hn-current', cur);
        if (cur) links.get(key).setAttribute('aria-current', 'page');
        else links.get(key).removeAttribute('aria-current');
      }
      previous.disabled = ids.indexOf(id) <= 0;
      next.disabled = ids.indexOf(id) >= ids.length - 1;
      footer.hidden = !id;
      content.scrollTop = 0;
      if (!id) return;
      if (focus) {
        const h = cards.get(id).querySelector('h2');
        h.setAttribute('tabindex', '-1');
        h.focus({ preventScroll: true });
      }
      links.get(id).scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    function filter() {
      ids = M.search(search.value).map((chapter) => chapter.id);
      for (const [id, card] of cards) {
        card.hidden = !ids.includes(id);
        links.get(id).hidden = card.hidden;
      }
      empty.hidden = ids.length > 0;
      count.textContent =
        (reader ? '指南章節　' : '') + ids.length + ' / ' + M.chapters.length + (reader ? '' : ' 個章節');
      if (reader) {
        select(ids.includes(active) ? active : ids[0]);
        $('user-guide-print').disabled = !ids.length;
      }
    }
    function $(id) {
      return document.getElementById(id);
    }
    search.addEventListener('input', filter);
    filter();
    return {
      focus: () => search.focus(),
      print: () => {
        if (ids.length) window.print();
      },
    };
  }
  window.userGuideUI = Object.freeze({ mount });
})();
