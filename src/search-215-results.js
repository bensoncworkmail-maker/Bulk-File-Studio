'use strict';
(() => {
  const {
    $,
    el,
    attr,
    ic,
    tile,
    detailPairs,
    matchLabel,
    grow,
    count,
    hint,
    label,
    btn,
    icon,
    pressed,
    mark,
    menu,
    modal
  } = window.searchStudio;
  const key = (item) => item.kind + '|' + (item.id ?? item.path);
  const fileId = (item) => (item.kind === 'favorite' ? item.id : item.favoriteId);
  const pathItem = (t) => t.kind === 'path' || t.kind === 'favorite';
  const category = {
    record: '工作區紀錄',
    path: '檔案／資料夾位置',
    favorite: '我的收藏',
    tag: '標籤',
    sheet: '工作區表格',
    area: '群組',
    view: '儲存檢視',
    template: '自訂範本',
    preset: '命名範本',
    source: '改名工作台'
  };
  const destination = (t) =>
    ({
      record: '前往資料工作區',
      path: t.favoriteId ? '在我的收藏中查看' : t.records?.length ? '查看引用紀錄' : '複製路徑',
      favorite: '在我的收藏中查看',
      tag: t.favoriteCount ? '查看標籤收藏' : '查看標籤紀錄',
      view: '開啟儲存檢視',
      template: '開啟範本庫',
      area: '開啟群組',
      sheet: '開啟表格',
      preset: '查看命名範本',
      source: '前往改名工作台'
    })[t.kind];
  const name = (t) => (t.kind === 'source' ? t.path.split(/[\\/]/).filter(Boolean).at(-1) || t.title : t.title);
  function stamp(value, full = false) {
    const d = new Date(value);
    if (!Number.isFinite(d.getTime())) return '';
    const pad = (n) => String(n).padStart(2, '0'),
      clock = pad(d.getHours()) + ':' + pad(d.getMinutes());
    const today = new Date(),
      yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);
    if (!full && d.toDateString() === today.toDateString()) return '今天 ' + clock;
    if (!full && d.toDateString() === yesterday.toDateString()) return '昨天 ' + clock;
    return [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join('/') + (full ? ' ' + clock : '');
  }
  function badge(t) {
    if (t.kind === 'path' && !t.favoriteId) return el('span', 'badge amber', '尚未連結');
    if (!t.match) return null;
    const direct = t.match === '直接符合';
    return el('span', 'badge ' + (direct ? 'green' : 'purple'), ic(direct ? 'target' : 'link', 13), t.match);
  }
  function subline(t) {
    switch (t.kind) {
      case 'record':
        return [t.context?.split(' ／ ').at(-1), t.masters?.join('、')].filter(Boolean).join(' · ');
      case 'path':
        return t.masterCount + ' 個主檔 · ' + t.recordCount + ' 筆引用';
      case 'favorite':
        return t.tags?.join(' · ');
      case 'preset':
        return t.id.startsWith('builtin:') ? '內建範本' : '自訂範本';
      case 'source':
        return '工作台來源';
      default:
        return '';
    }
  }
  function describe(t) {
    const reason = matchLabel(t);
    if (t.kind === 'record' && window.searchStudio.repeatsPreview(t, t.summary)) return reason;
    if (reason && t.excerpt && t.excerpt !== t.title) return reason + ' · ' + t.excerpt;
    return t.kind === 'tag'
      ? '收藏 ' + t.favoriteCount + ' 項 · 紀錄 ' + t.recordCount + ' 筆'
      : t.path || t.summary || '';
  }
  function create({ select, visit, file, search, close, pin, layout, query, options }) {
    const highlight = (text) => mark(text, query(), options().p.searchCaseSensitive);
    const canOpen = (t) => fileId(t) && options().p.searchFileActions !== false;
    function commands(t) {
      const actions = [];
      if (canOpen(t))
        actions.push(
          [t.type === 'folder' ? '開啟資料夾' : '開啟', 'external', () => file(t, 'open')],
          ['所在位置', 'folder', () => file(t, 'show')]
        );
      actions.push(['複製路徑', 'copy', () => file(t, 'copy')]);
      return actions;
    }
    function rowMenu(b, t, point) {
      select(t, false);
      const entries = [['查看總覽', 'right', () => select(t, true)]];
      if (t.kind !== 'path') entries.push([destination(t), 'external', () => visit(t)]);
      if (pathItem(t)) entries.push(null, ...commands(t));
      menu(b, t.title, entries, point);
    }
    function row(t) {
      const article = attr(el('article', 'row'), { role: 'listitem' });
      const title = btn(
        '',
        null,
        () => {
          select(t, t.kind === 'path');
          if (t.kind !== 'path') return visit(t);
        },
        'rowlink'
      );
      title.append(
        ['source', 'path', 'favorite'].includes(t.kind)
          ? window.searchStudio.fileName(name(t), highlight)
          : highlight(name(t))
      );
      title.title = t.title + ' · ' + (t.kind === 'path' ? '查看總覽' : destination(t));
      const sub = subline(t),
        info = describe(t);
      const line = el(
        'div',
        'sub',
        sub ? highlight(sub) : null,
        sub && info ? el('i') : null,
        info ? highlight(info) : null
      );
      line.title = [sub, info].filter(Boolean).join(' ｜ ');
      const more = attr(
        icon('更多操作 · ' + t.title, 'more', (b) => rowMenu(b, t)),
        { 'aria-haspopup': 'menu' }
      );
      const inline = el('div', 'gs-inline');
      inline.hidden = true;
      const facts = detailPairs(t, options().c);
      function collapse() {
        if (inline.hidden) return;
        inline.hidden = true;
        inline.replaceChildren();
        peek.setAttribute('aria-expanded', 'false');
      }
      function toggle() {
        if (!facts.length) return select(t, true);
        select(t);
        if (!inline.hidden) return collapse();
        inline.hidden = false;
        peek.setAttribute('aria-expanded', 'true');
        for (const [k, v, f] of facts)
          inline.append(el('span', '', k), el('div', '', highlight(v), window.searchStudio.fieldCopy(f)));
        article.scrollIntoView({ block: 'nearest' });
      }
      const peek = facts.length
        ? attr(icon('切換詳情 · ' + t.title, 'next', toggle, 'rowPeek'), { 'aria-expanded': false })
        : null;
      const end = el(
        'div',
        'endcell',
        t.updatedAt ? el('time', '', stamp(t.updatedAt)) : null,
        pathItem(t) ? icon('複製路徑', 'copy', () => file(t, 'copy'), 'inlineCopy') : null,
        peek,
        more
      );
      article.append(
        tile(t),
        el(
          'div',
          'rowText',
          el('div', 'rTitle', title, query().trim() || t.kind === 'path' ? badge(t) : null),
          line,
          window.searchStudio.previewLines(t, highlight),
          inline
        ),
        end
      );
      article.addEventListener('click', (e) => {
        if (!(e.detail > 1) && !e.target.closest('button,.gs-inline') && !window.getSelection()?.toString())
          select(t, true);
      });
      if (t.kind === 'record')
        article.addEventListener('dblclick', (e) => {
          if (!e.target.closest('button,.gs-inline') && !window.getSelection()?.toString()) visit(t);
        });
      article.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        rowMenu(more, t, e);
      });
      return {
        t,
        article,
        title,
        more,
        collapse,
        toggle,
        expanded: () => !inline.hidden,
        menu: () => rowMenu(more, t)
      };
    }
    function related(r) {
      const b = btn(
        (r.sheet ? r.sheet + '：' : '') + r.title,
        'file',
        () => visit({ kind: 'record', id: r.id }),
        'related'
      );
      b.lastElementChild.className = 'cut';
      b.title = r.title;
      b.append(ic('next', 14));
      return b;
    }
    const fact = (k, v) => el('div', 'kv', el('span', '', k), el('div', '', v));
    function details(t, full = false) {
      const body = el(
        'div',
        full ? 'detailFull' : 'detBody',
        el(
          'div',
          'detHeading',
          tile(t, true),
          el('div', '', el('h2', '', highlight(name(t))), el('div', 'crumb', t.context || category[t.kind]))
        )
      );
      function section(title, children, n) {
        const block = el('div', 'block', el('h3', '', title, n != null ? count(n) : null), children);
        body.append(block);
      }
      function references(title, list, total = list?.length) {
        if (!list?.length) return;
        const children = list.map(related);
        if (total > list.length)
          children.push(hint('僅列出前 ' + list.length + ' 筆，請縮小範圍或前往資料工作區查看。'));
        section(title, children, total);
      }
      function files(items, total = items?.length) {
        if (!items?.length) return;
        const children = items.map((f) => {
          const { name, folder } = window.searchStudio.locationInfo(f.path);
          const title = attr(el('strong', 'cut', window.searchStudio.fileName(name || f.title, highlight)), {
            title: f.title
          });
          const ref = el(
            'div',
            'fileRef',
            tile(f),
            el('div', 'fileName', title, attr(el('small', 'cut', folder || f.path), { title: f.path })),
            icon('複製路徑', 'copy', () => file(f, 'copy'), 'inlineCopy'),
            icon('位置操作 · ' + f.title, 'more', (b) => menu(b, f.title, commands(f)))
          );
          if (!fileId(f)) ref.append(el('small', 'textWarn', '文字位置尚未連結收藏，僅可複製。'));
          return ref;
        });
        if (total > items.length) children.push(hint('僅列前 ' + items.length + ' 項，請到原紀錄查看全部位置。'));
        section(t.kind === 'tag' ? '相關收藏' : '相關位置', children, total);
      }
      function tags() {
        if (!t.tags?.length) return;
        section(
          '標籤',
          el(
            'div',
            'tagrow',
            t.tags.map((v) => btn(v, 'tag', () => search(v), 'tag'))
          )
        );
      }
      function fields() {
        return (t.fields || [])
          .filter((f) => t.hideEmpty === false || (f.value !== '' && f.value != null))
          .map((f) =>
            fact(
              f.label,
              el('div', 'fs-pair', el('span', '', highlight(f.value || '—')), window.searchStudio.fieldCopy(f))
            )
          );
      }
      if (t.kind === 'record') {
        const facts = el('div', 'facts');
        if (t.masters?.length) {
          const remaining = [...(t.parents || [])];
          const parents = t.masters.map((value) => {
            const index = remaining.findIndex((m) => m.title === value);
            const r = index === -1 ? null : remaining.splice(index, 1)[0];
            if (!r) return el('span', '', value);
            const b = btn(value, null, () => visit({ kind: 'record', id: r.id }), 'txt link');
            b.append(ic('external', 13));
            return b;
          });
          facts.append(fact('所屬主檔', el('div', 'line wrap', parents)));
        }
        facts.append(...fields());
        if (t.updatedAt) facts.append(fact('最後修改', stamp(t.updatedAt, true)));
        body.append(facts);
        const text =
          full && t.notes
            ? t.notes
            : t.matchedField && !['標題', '筆記'].includes(t.matchedField) && t.notes
              ? t.notes.slice(0, 180)
              : t.summary;
        if (text && (t.notes || !t.fields?.some((f) => f.value?.startsWith(text))))
          section(
            full ? '紀錄內容' : '紀錄摘要',
            el('p', 'prose', highlight(text), t.notes?.length > text.length ? '…' : '')
          );
        if (full && t.truncated) body.append(hint('僅預覽前 4,000 字，完整內容請前往資料工作區。'));
        files(t.files, t.fileCount);
        tags();
        references('明細紀錄', t.children, t.childCount);
        if (t.match === '主紀錄欄位符合')
          body.append(hint('關鍵字符合所屬主檔的欄位，日期與表格範圍仍適用於這筆明細。'));
      } else if (pathItem(t)) {
        section('完整路徑', [
          el('p', 'path', highlight(t.path)),
          el(
            'div',
            'line wrap cmds',
            commands(t).map((args) => btn(...args))
          )
        ]);
        if (!fileId(t)) body.append(hint('文字位置尚未連結收藏，請先在紀錄中連結後再開啟。', 'lock'));
        else {
          if (!canOpen(t)) body.append(hint('檔案操作已隱藏，可至搜尋設定重新啟用。'));
          if (t.pending) body.append(hint('此位置含有待確認的引用。檔案操作只使用現有收藏。', 'shield'));
        }
        if (t.kind === 'path') {
          section(
            '引用摘要',
            el('p', '', t.masterCount + ' 個主檔（客戶 ' + t.clientCount + '） · ' + t.recordCount + ' 筆引用')
          );
          references('引用主檔', t.masters, t.masterCount);
        } else {
          section(
            '收藏資訊',
            el(
              'div',
              'facts',
              fact('類型', t.type === 'folder' ? '資料夾' : '檔案'),
              t.updatedAt ? fact('最後修改', stamp(t.updatedAt, true)) : null
            )
          );
          tags();
        }
        references('引用紀錄', t.records, t.recordCount);
      } else if (t.kind === 'tag') {
        section('使用情況', el('p', '', describe(t)));
        references('相關紀錄', t.records, t.recordCount);
        if (full) files(t.files, t.favoriteCount);
      } else {
        if (t.path) section('清單位置', el('p', 'path', highlight(t.path)));
        if (t.summary) section('說明', el('p', 'prose', highlight(t.summary)));
        if (t.fields?.length)
          section(
            t.kind === 'sheet' ? '表格欄位' : t.kind === 'template' ? '範本結構' : '檢視條件',
            el('div', 'facts', fields())
          );
        references('最近紀錄', t.records);
        if (['source', 'preset'].includes(t.kind))
          body.append(hint('只會前往改名工作台，不會執行重新命名。', 'shield'));
      }
      return body;
    }
    function zoom(t) {
      const panel = modal('結果總覽', 760);
      panel.body.append(details(t, true));
      panel.foot.append(
        btn('關閉', null, () => panel.d.close()),
        btn(
          destination(t),
          'external',
          () => {
            panel.d.close();
            return visit(t);
          },
          'primary'
        )
      );
      panel.show();
    }
    function preview(t) {
      const right = $('right');
      right.replaceChildren();
      if (!t) return;
      const pinBtn = pressed(
        icon(layout.pin ? '取消固定總覽' : '固定總覽', 'pin', (b) => {
          pin();
          pressed(b, layout.pin);
          label(b, layout.pin ? '取消固定總覽' : '固定總覽');
        }),
        layout.pin
      );
      const bar = el(
        'div',
        'line detBar',
        el('h2', '', '結果總覽'),
        grow(),
        pinBtn,
        icon('放大總覽', 'expand', () => zoom(t)),
        icon('關閉總覽', 'x', close)
      );
      right.append(
        bar,
        details(t),
        el(
          'div',
          'detFoot',
          btn(destination(t), 'external', () => visit(t), 'soft')
        )
      );
    }
    return { row, preview };
  }
  window.searchStudioResults = Object.freeze({ create, key, fileId });
})();
