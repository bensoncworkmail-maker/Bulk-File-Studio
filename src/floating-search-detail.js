'use strict';
// Layout is renderer-local. No text, record identifiers or action tokens are persisted.
(() => {
  const key = 'bfs-floating-search-layout-v1';
  function read() {
    let saved;
    try {
      saved = JSON.parse(localStorage.getItem(key));
    } catch {}
    return {
      width: Number.isInteger(saved?.width) ? Math.min(520, Math.max(320, saved.width)) : 360,
      wide: saved?.wide !== false,
      pin: saved?.pin === true
    };
  }
  function persist({ width, wide, pin }) {
    try {
      localStorage.setItem(key, JSON.stringify({ width, wide, pin }));
    } catch {}
  }
  window.createFloatingSearchDetail = ({ root, query, criteria }) => {
    const { ic, el, label, pressed, mark, tile, resizer, detailPairs } = window.searchStudio;
    const get = (id) => document.getElementById('q-' + id);
    const split = get('split'),
      pane = get('detail'),
      grip = get('grip'),
      view = get('detail-body'),
      toggle = get('preview'),
      pin = get('pin'),
      zoom = get('zoom'),
      close = get('dismiss');
    const prefs = read();
    const mode = () => (window.innerWidth >= 960 ? 'wide' : window.innerWidth >= 720 ? 'drawer' : 'inline');
    let layout = mode(),
      current = null,
      inline = false,
      drawer = prefs.pin,
      full = false,
      last = null;
    function control(b, name, action) {
      b.append(ic(name, 16));
      b.addEventListener('click', action);
    }
    const available = (entry) => !!entry?.facts.length;
    const visible = () =>
      available(current) && (full || (layout === 'inline' ? inline : layout === 'wide' ? prefs.wide : drawer));
    function restore() {
      (current?.card || query).focus({ preventScroll: true });
    }
    function size() {
      split.style.setProperty('--pane-width', prefs.width + 'px');
    }
    function render() {
      const has = available(current),
        open = visible(),
        side = open && (full || layout !== 'inline');
      split.dataset.layout = layout;
      split.dataset.full = String(full);
      grip.hidden = !side || full || layout !== 'wide';
      root.inert = full;
      pane.hidden = !side;
      toggle.hidden = layout === 'inline' && !full;
      toggle.disabled = !has;
      toggle.setAttribute('aria-expanded', String(side));
      pressed(toggle, side);
      pin.hidden = layout === 'inline' || full;
      pressed(pin, prefs.pin);
      label(pin, prefs.pin ? '取消釘選詳情' : '釘選詳情');
      pressed(zoom, full);
      label(zoom, full ? '還原詳情' : '放大閱讀');
      if (!open || !side) view.replaceChildren();
      if (!current) return;
      const { more, card, body, item, facts } = current;
      more.setAttribute('aria-expanded', String(open));
      label(more, (open ? '收合詳情' : '展開詳情') + ' · ' + item.title);
      body.hidden = !open || side;
      body.replaceChildren();
      if (!open) return;
      const destination = side ? view : body;
      const highlight = (text) => mark(text, query.value, false);
      if (side) {
        view.replaceChildren(
          el(
            'div',
            'line q-detail-heading',
            tile(item),
            el('div', '', el('h3', '', highlight(item.title)), el('small', '', item.context))
          )
        );
      }
      const fields = el('dl', 'q-facts');
      if (!side) fields.setAttribute('aria-label', '快速詳情');
      for (const [k, v] of facts) fields.append(el('dt', '', k), el('dd', '', highlight(v)));
      destination.append(fields);
      if (!side) {
        const enlarge = el('button', 'soft', ic('expand', 15), '放大閱讀');
        enlarge.type = 'button';
        enlarge.addEventListener('click', () => magnify(true));
        body.append(enlarge);
      }
      if (last !== card) view.scrollTop = 0;
      last = card;
    }
    function magnify(value) {
      full = value;
      render();
      if (full) zoom.focus();
      else if (pane.hidden) restore();
      else zoom.focus();
    }
    function set(open, save = false) {
      full = false;
      if (layout === 'inline') inline = open;
      else {
        if (layout === 'wide') prefs.wide = open;
        else drawer = open;
        if (!open && prefs.pin) {
          prefs.pin = false;
          save = true;
        }
        if (save) persist(prefs);
      }
      render();
      if (open && layout === 'inline') current.card.scrollIntoView({ block: 'nearest' });
    }
    function select(entry, explicit = false) {
      if (entry !== current) {
        if (current) {
          current.body.hidden = true;
          current.body.replaceChildren();
          current.more.setAttribute('aria-expanded', 'false');
          label(current.more, '展開詳情 · ' + current.item.title);
        }
        inline = full = false;
        current = entry;
        if (!entry) last = null;
      } else if (!explicit || layout !== 'drawer' || drawer) return;
      if (explicit && layout === 'drawer') drawer = true;
      render();
    }
    function dismiss() {
      if (full) magnify(false);
      else {
        set(false, true);
        restore();
      }
    }
    control(toggle, 'right', () => {
      if (visible()) dismiss();
      else {
        set(true, true);
        restore();
      }
    });
    control(pin, 'pin', () => {
      prefs.pin = !prefs.pin;
      if (prefs.pin) prefs.wide = true;
      pressed(pin, prefs.pin);
      label(pin, prefs.pin ? '取消釘選詳情' : '釘選詳情');
      persist(prefs);
    });
    control(zoom, 'expand', () => magnify(!full));
    control(close, 'x', () => {
      set(false, true);
      restore();
    });
    root.addEventListener('pointerdown', (e) => {
      if (!prefs.pin && layout === 'drawer' && drawer && !e.target.closest('article')) set(false);
    });
    window.addEventListener('resize', () => {
      const next = mode();
      if (next === layout) return;
      const wasVisible = visible(),
        scroll = root.scrollTop,
        focus = document.activeElement,
        hadFocus = pane.contains(focus) || focus === grip || current?.body.contains(focus);
      if (next === 'inline') inline = wasVisible;
      if (next === 'drawer') drawer = prefs.pin || wasVisible;
      if (next === 'wide' && wasVisible) prefs.wide = true;
      layout = next;
      render();
      root.scrollTop = scroll;
      if (hadFocus && (pane.hidden || focus === grip || (focus === pin && pin.hidden) || !focus?.isConnected))
        restore();
    });
    resizer(grip, prefs, 'width', 320, 520, 360, -1, size, { persist, step: 12, home: 320 });
    size();
    render();
    return {
      select,
      dismiss,
      visible,
      available,
      facts: (item) => detailPairs(item, criteria()),
      expand: (entry, open) => {
        if (available(entry)) set(open, true);
      }
    };
  };
})();
