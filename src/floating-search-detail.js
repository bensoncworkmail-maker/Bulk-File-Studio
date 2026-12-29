'use strict';
// Layout is renderer-local. No text, record identifiers or action tokens are persisted.
(() => {
  const key = 'bfs-floating-search-layout-v1';
  const defaults = {
    ratio: 0.42,
    wide: true,
    pin: false,
    mode: 'auto',
    immediate: true,
    rememberSize: true,
    rememberOpen: true
  };
  function read() {
    let saved;
    try {
      saved = JSON.parse(localStorage.getItem(key));
    } catch {}
    const rememberSize = saved?.rememberSize !== false,
      rememberOpen = saved?.rememberOpen !== false;
    const ratio =
      Number.isFinite(saved?.ratio) && saved.ratio > 0 && saved.ratio <= 0.65
        ? saved.ratio
        : Number.isInteger(saved?.width)
          ? Math.min(0.65, Math.min(520, Math.max(320, saved.width)) / Math.max(720, window.innerWidth))
          : 0.42;
    return {
      ratio: rememberSize ? ratio : 0.42,
      wide: rememberOpen ? saved?.wide !== false : saved?.immediate !== false,
      pin: rememberOpen && saved?.pin === true,
      mode: ['auto', 'side', 'inline', 'list'].includes(saved?.mode) ? saved.mode : 'auto',
      immediate: saved?.immediate !== false,
      rememberSize,
      rememberOpen
    };
  }
  function persist({ ratio, wide, pin, mode, immediate, rememberSize, rememberOpen }) {
    try {
      localStorage.setItem(
        key,
        JSON.stringify({
          mode,
          immediate,
          rememberSize,
          rememberOpen,
          ...(rememberSize ? { ratio } : {}),
          ...(rememberOpen ? { wide, pin } : {})
        })
      );
    } catch {}
  }
  window.createFloatingSearchDetail = ({ root, query, criteria }) => {
    const { ic, el, label, pressed, mark, tile, fieldCopy, locationInfo, shortName, detailPairs } = window.searchStudio;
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
    const mode = () =>
      prefs.mode === 'inline' || window.innerWidth < (prefs.mode === 'side' ? 610 : 720)
        ? 'inline'
        : window.innerWidth >= 960
          ? 'wide'
          : 'drawer';
    const auto = () => prefs.mode !== 'list' && (prefs.wide || prefs.pin);

    let layout = mode(),
      current = null,
      inline = false,
      opened = auto(),
      full = false,
      last = null;
    function control(b, name, action) {
      b.append(ic(name, 16));
      b.addEventListener('click', action);
    }
    const available = (entry) => !!(entry?.facts.length || entry?.locations.length);
    const visible = () => available(current) && (full || (layout === 'inline' ? inline : opened));
    function restore() {
      (current?.card || query).focus({ preventScroll: true });
    }
    function bounds() {
      const total = split.clientWidth || window.innerWidth || 720;
      const max = Math.max(280, Math.min(Math.floor(0.65 * total), total - 329));
      return { total, max, clamp: (v) => Math.min(max, Math.max(280, Math.round(v))) };
    }
    function size() {
      const { total, max, clamp } = bounds(),
        width = clamp(prefs.ratio * total);
      const percent = Math.round((100 * width) / total) + '%';
      split.style.setProperty('--pane-width', width + 'px');
      grip.setAttribute('aria-valuemin', '280');
      grip.setAttribute('aria-valuemax', String(max));
      grip.setAttribute('aria-valuenow', String(width));
      grip.setAttribute('aria-valuetext', percent + '（' + width + ' px）');
      grip.dataset.percent = percent;
      return width;
    }
    function locations(item) {
      if (criteria().includePaths === false) return [];
      if (item.kind === 'record') return item.files || [];
      if (['path', 'favorite'].includes(item.kind) && item.path) return [item];
      return [];
    }
    function showLocations(destination, entry, highlight) {
      const { item, locations, act } = entry;
      if (!locations.length) return;
      const section = el('div', 'q-locations', el('strong', '', item.kind === 'record' ? '相關位置' : '檔案位置'));
      locations.forEach((file, index) => {
        const { folder, name } = locationInfo(file.path);
        const info = el(
          'details',
          '',
          el('summary', '', el('span', '', highlight(shortName(name || file.title, 30))), el('small', '', folder)),
          el('div', 'q-path', highlight(file.path))
        );
        info.title = [file.title, file.path].filter(Boolean).join(' · ');
        const copy = label(el('button', 'fs-copy', ic('copy', 15)), '複製完整路徑 · ' + name);
        copy.type = 'button';
        copy.addEventListener('click', act(item.kind === 'record' ? { copy: 'files', index } : 'copy'));
        section.append(el('div', 'q-file', info, copy));
      });
      if (item.fileCount > locations.length)
        section.append(el('small', '', '僅顯示前 ' + locations.length + ' 項，請在主視窗查看全部位置。'));
      destination.append(section);
    }
    function render() {
      const has = available(current),
        open = visible(),
        side = open && (full || layout !== 'inline');
      split.dataset.layout = layout;
      split.dataset.full = String(full);
      grip.hidden = !side || full;
      size();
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
      const entry = current;
      const { more, card, body, item, facts } = entry;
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
      for (const [k, v, f] of facts)
        fields.append(
          el('dt', '', k),
          el(
            'dd',
            'fs-pair',
            el('span', '', highlight(v)),
            fieldCopy(f, (field) => entry.act({ copy: 'fields', index: item.fields.indexOf(field) })())
          )
        );
      if (facts.length) destination.append(fields);
      showLocations(destination, current, highlight);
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
        opened = open;
        if (save) prefs.wide = open;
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
        inline = !!entry && prefs.mode === 'inline' && prefs.immediate;
        full = false;
        current = entry;
        if (!entry) last = null;
      } else if (!explicit) return;
      if (explicit && prefs.immediate && prefs.mode !== 'list') {
        if (layout === 'inline') inline = true;
        else opened = true;
      }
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
    function adjust() {
      const next = mode();
      size();
      if (next === layout) return;
      const scroll = root.scrollTop,
        focus = document.activeElement;
      const hadFocus = pane.contains(focus) || focus === grip || current?.body.contains(focus);
      if (next === 'inline') inline = visible() || prefs.pin || (prefs.mode === 'inline' && prefs.immediate);
      else if (layout === 'inline') opened = auto();
      layout = next;
      render();
      root.scrollTop = scroll;
      if (hadFocus && (pane.hidden || focus === grip || !focus?.isConnected)) restore();
    }
    window.addEventListener('resize', adjust);
    let drag;
    const changeWidth = (value) => {
      const { total, clamp } = bounds();
      prefs.ratio = Math.min(0.65, clamp(value) / total);
      size();
    };
    grip.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || drag) return;
      drag = { id: e.pointerId, x: e.clientX, width: size(), ratio: prefs.ratio };
      grip.setPointerCapture(e.pointerId);
      grip.classList.add('active');
      grip.focus();
      e.preventDefault();
    });
    grip.addEventListener('pointermove', (e) => {
      if (drag && e.pointerId === drag.id) changeWidth(drag.width + drag.x - e.clientX);
    });
    function finish(e) {
      if (!drag || e.pointerId !== drag.id) return;
      if (e.type === 'pointercancel') prefs.ratio = drag.ratio;
      drag = null;
      grip.classList.remove('active');
      size();
      persist(prefs);
    }
    for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) grip.addEventListener(k, finish);
    grip.addEventListener('dblclick', () => {
      prefs.ratio = 0.42;
      size();
      persist(prefs);
    });
    grip.addEventListener('keydown', (e) => {
      const width = size(),
        step = e.shiftKey ? 32 : 12;
      const to = { ArrowLeft: width + step, ArrowRight: width - step, Home: 280, End: bounds().max }[e.key];
      if (!Number.isFinite(to)) return;
      e.stopPropagation();
      e.preventDefault();
      changeWidth(to);
      persist(prefs);
    });
    function settings() {
      get('mode').value = prefs.mode;
      get('immediate').checked = prefs.immediate;
      get('immediate').disabled = prefs.mode === 'list';
      get('remember-size').checked = prefs.rememberSize;
      get('remember-open').checked = prefs.rememberOpen;
    }
    function apply() {
      opened = auto();
      full = false;
      inline = prefs.mode === 'inline' && prefs.immediate;
      settings();
      persist(prefs);
      adjust();
      render();
    }
    settings();
    get('mode').addEventListener('change', () => {
      prefs.mode = get('mode').value;
      prefs.wide = prefs.mode !== 'list';
      prefs.pin = false;
      apply();
    });
    for (const [id, k] of [
      ['immediate', 'immediate'],
      ['remember-size', 'rememberSize'],
      ['remember-open', 'rememberOpen']
    ])
      get(id).addEventListener('change', () => {
        prefs[k] = get(id).checked;
        if (k === 'immediate') {
          prefs.wide = prefs.immediate;
          prefs.pin = false;
          apply();
        } else persist(prefs);
      });
    size();
    render();
    return {
      select,
      dismiss,
      visible,
      available,
      reset: () => {
        Object.assign(prefs, defaults);
        apply();
      },
      locations,
      facts: (item) => detailPairs(locations(item).length ? { ...item, files: [], path: '' } : item, criteria()),
      expand: (entry, open) => {
        if (available(entry)) set(open, true);
      }
    };
  };
})();
