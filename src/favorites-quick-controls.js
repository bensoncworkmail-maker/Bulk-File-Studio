'use strict';
// Narrow UI primitives shared by the isolated BrowserWindow and the settings shadow roots.
(() => {
  const P = window.favoritesPanelPreferences;
  const clamp = (n, a, b) => Math.max(a, Math.min(n, b));
  const focus = (b) => b?.focus({ preventScroll: true });
  function menus(root) {
    let node, opener, stack;
    const scope = root.getRootNode();
    const outside = (e) => {
      if (node && !e.composedPath().includes(node)) close();
    };
    function close(restore = false) {
      if (!node) return;
      window.removeEventListener('pointerdown', outside, true);
      window.removeEventListener('focusin', outside, true);
      window.removeEventListener('resize', close);
      node.remove();
      node = null;
      if (opener.hasAttribute('aria-haspopup')) opener.setAttribute('aria-expanded', 'false');
      if (restore) focus(opener);
    }
    function open(origin, title, items, point) {
      close();
      const { el, icon, button } = window.favoritesQuickView;
      opener = origin;
      if (opener.hasAttribute('aria-haspopup')) opener.setAttribute('aria-expanded', 'true');
      stack = [];
      // Popovers stay above a clipped preview and inside the modal focus scope.
      node = el('div', 'favorite-context-menu popup');
      node.setAttribute('role', 'menu');
      node.popover = 'manual';
      node.tabIndex = -1;
      root.append(node);
      node.showPopover();
      const enabled = () => Array.from(node.querySelectorAll('[role^=menuitem]:enabled'));
      const back = () => {
        if (stack.length) {
          const previous = stack.pop();
          previous();
        } else close(true);
      };
      function show(label, entries, index = 0) {
        const frame = node;
        frame.setAttribute('aria-label', label);
        const caption = stack.length
          ? button('返回', 'sc-caption', back, icon('back', 's'), label)
          : el('div', 'sc-caption', label);
        caption.title = label;
        frame.replaceChildren(caption);
        let gap = false;
        for (const item of entries) {
          if (!item) {
            gap = frame.childElementCount > 1;
            continue;
          }
          if (gap) {
            frame.append(el('hr'));
            gap = false;
          }
          const b = button(
            item.label,
            '',
            () => {
              if (item.sub) {
                const at = enabled().indexOf(b);
                stack.push(() => show(label, entries, at));
                show(item.label, item.sub);
              } else {
                close(true);
                item.run();
              }
            },
            icon(item.icon, 's'),
            el('span', 'trunc', item.label)
          );
          b.tabIndex = -1;
          b.disabled = !!item.disabled;
          if (item.hint) b.title = item.hint;
          b.setAttribute(
            'role',
            item.checked === undefined ? 'menuitem' : item.radio ? 'menuitemradio' : 'menuitemcheckbox'
          );
          if (item.checked !== undefined) b.setAttribute('aria-checked', String(item.checked));
          if (item.danger) b.classList.add('f-remove');
          if (item.sub) {
            b.setAttribute('aria-haspopup', 'menu');
            b.append(icon('next', 's spacer'));
          } else if (item.key) b.append(el('kbd', '', item.key));
          else if (item.checked) b.append(icon('check', 's spacer'));
          frame.append(b);
        }
        const box = origin.getBoundingClientRect(),
          w = frame.offsetWidth,
          h = frame.offsetHeight;
        let x = point?.x ?? box.left,
          y = point?.y ?? box.bottom + 4;
        if (x + w > innerWidth - 8) x = (point?.x ?? box.right) - w;
        if (y + h > innerHeight - 8) y = (point?.y ?? box.top) - h - 5;
        frame.style.left = clamp(x, 8, innerWidth - w - 8) + 'px';
        frame.style.top = clamp(y, 8, innerHeight - h - 8) + 'px';
        frame.scrollTop = 0;
        const first = enabled()[index] || frame;
        focus(first);
        if (first !== frame) first.scrollIntoView({ block: 'nearest' });
      }
      node.onkeydown = (e) => {
        e.stopPropagation();
        const k = e.key,
          options = enabled(),
          i = options.indexOf(scope.activeElement),
          n = options.length;
        if (k === 'Tab') {
          close(true);
          return;
        }
        e.preventDefault();
        if (k === 'Escape' || k === 'ArrowLeft') return back();
        if (k === 'Enter' || k === ' ') return scope.activeElement?.closest('button')?.click();
        if (k === 'ArrowRight' && options[i]?.hasAttribute('aria-haspopup')) return options[i].click();
        if (n && ['Home', 'End', 'ArrowUp', 'ArrowDown'].includes(k)) {
          const at = k === 'Home' ? 0 : k === 'End' ? n - 1 : (i + n + (k === 'ArrowDown' ? 1 : -1)) % n;
          focus(options[at]);
          options[at].scrollIntoView({ block: 'nearest' });
        }
      };
      node.oncontextmenu = (e) => {
        e.stopPropagation();
        e.preventDefault();
      };
      show(title, items);
      window.addEventListener('pointerdown', outside, true);
      window.addEventListener('focusin', outside, true);
      window.addEventListener('resize', close);
    }
    return { open, close, visible: () => !!node };
  }

  function divider(pane, read, commit, preview) {
    const { el } = window.favoritesQuickView;
    const node = el('div', 'split');
    node.tabIndex = 0;
    node.setAttribute('role', 'separator');
    node.setAttribute('aria-label', '調整標籤側欄寬度');
    node.setAttribute('aria-orientation', 'vertical');
    node.setAttribute('aria-valuemin', '140');
    node.title = '拖曳調整寬度，雙擊或 Home 還原。左右鍵微調，Shift 加速。';
    const max = () => clamp(pane.clientWidth - (preview ? 210 : 320), 140, 360);
    const apply = (width) => {
      const n = clamp(Math.round(width), 140, max());
      pane.style.setProperty('--sw', n + 'px');
      node.setAttribute('aria-valuemax', max());
      node.setAttribute('aria-valuenow', n);
      node.setAttribute('aria-valuetext', n + ' 像素');
      node.dataset.size = n + ' px';
      return n;
    };
    let drag;
    const fit = () => {
      if (!drag) apply(read());
    };
    function end(save) {
      if (!drag) return;
      const old = drag;
      drag = null;
      if (node.hasPointerCapture(old.id)) node.releasePointerCapture(old.id);
      pane.classList.remove('adjusting');
      window.removeEventListener('blur', cancel);
      if (save && old.next !== old.start) commit(old.next);
      else fit();
    }
    const cancel = () => end(false);
    node.onpointerdown = (e) => {
      if (e.button !== 0 || !e.isPrimary || drag) return;
      e.preventDefault();
      focus(node);
      const start = apply(read());
      drag = { id: e.pointerId, x: e.clientX, start, next: start };
      node.setPointerCapture(drag.id);
      pane.classList.add('adjusting');
      window.addEventListener('blur', cancel);
    };
    node.onpointermove = (e) => {
      if (drag?.id === e.pointerId) drag.next = apply(drag.start + e.clientX - drag.x);
    };
    node.onpointerup = (e) => {
      if (drag?.id === e.pointerId) end(true);
    };
    node.onlostpointercapture = node.onpointercancel = cancel;
    node.ondblclick = () => {
      apply(P.defaults.side);
      commit(P.defaults.side);
    };
    node.onkeydown = (e) => {
      if (drag && e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        return cancel();
      }
      if (drag || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
      e.stopPropagation();
      e.preventDefault();
      const step = (e.shiftKey ? 50 : 10) * (e.key === 'ArrowLeft' ? -1 : 1);
      const n =
        e.key === 'Home'
          ? P.defaults.side
          : e.key === 'End'
            ? max()
            : clamp(+node.getAttribute('aria-valuenow') + step, 140, max());
      apply(n);
      commit(n);
    };
    return { node, fit, cancel };
  }

  // Local pointer reordering never participates in OS file drag/drop. It works with long, scrolled lists.
  function order(list, items, onMove) {
    let drag, frame;
    function clear() {
      for (const b of items) b.classList.remove('drop-before', 'drop-after', 'moving');
    }
    function finish(apply) {
      if (!drag) return;
      const { from, to, origin, active, id } = drag;
      drag = null;
      cancelAnimationFrame(frame);
      window.removeEventListener('blur', cancel);
      window.removeEventListener('keydown', escape, true);
      clear();
      list.classList.remove('ordering');
      if (origin.hasPointerCapture(id)) origin.releasePointerCapture(id);
      if (active) {
        // A click is synthesized on pointerup even after a cancelled drag.
        const block = (e) => {
          e.stopImmediatePropagation();
          e.preventDefault();
        };
        origin.addEventListener('click', block, { capture: true, once: true });
        setTimeout(() => origin.removeEventListener('click', block, true), 0);
        if (apply && from !== to) onMove(from, to);
      }
    }
    const cancel = () => finish(false);
    const escape = (e) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        e.preventDefault();
        cancel();
      }
    };
    function track() {
      if (!drag || !drag.active || !list.isConnected) return cancel();
      const area = list.getBoundingClientRect(),
        y = drag.y;
      const dy = y < area.top + 16 ? -9 : y > area.bottom - 16 ? 9 : 0;
      if (dy) list.scrollTop += dy;
      let at = items.findIndex((b) => {
        const r = b.getBoundingClientRect();
        return y < r.y + r.height / 2;
      });
      if (at === -1) at = items.length;
      const to = at > drag.from ? at - 1 : at;
      if (to !== drag.to) {
        clear();
        drag.to = to;
        drag.origin.classList.add('moving');
        if (to !== drag.from) items[to].classList.add(to < drag.from ? 'drop-before' : 'drop-after');
      }
      if (dy) frame = requestAnimationFrame(track);
    }
    if (items.length > 1)
      items.forEach((b, i) => {
        b.addEventListener('pointerdown', (e) => {
          if (
            drag ||
            e.button !== 0 ||
            !e.isPrimary ||
            e.pointerType === 'touch' ||
            e.target.closest('[data-order-button]')
          )
            return;
          drag = { from: i, to: i, start: e.clientY, id: e.pointerId, origin: b };
          b.setPointerCapture(e.pointerId);
          window.addEventListener('keydown', escape, true);
          window.addEventListener('blur', cancel);
        });
        b.addEventListener('pointermove', (e) => {
          if (drag?.id !== e.pointerId || !e.buttons) return;
          if (!drag.active && Math.abs(e.clientY - drag.start) < 5) return;
          drag.active = true;
          drag.y = e.clientY;
          list.classList.add('ordering');
          b.classList.add('moving');
          cancelAnimationFrame(frame);
          track();
        });
        b.addEventListener('pointerup', (e) => {
          if (drag?.id !== e.pointerId) return;
          const box = list.getBoundingClientRect();
          finish(
            e.clientX >= box.left &&
              e.clientX <= box.right &&
              e.clientY >= box.top - 5 &&
              e.clientY <= box.bottom + 5
          );
        });
        b.addEventListener('pointercancel', cancel);
        b.addEventListener('lostpointercapture', cancel);
        b.addEventListener('keydown', (e) => {
          if (e.altKey && ['ArrowUp', 'ArrowDown'].includes(e.key)) {
            e.preventDefault();
            e.stopPropagation();
            const to = i + (e.key === 'ArrowUp' ? -1 : 1);
            if (items[to]) onMove(i, to);
          }
        });
      });
    return cancel;
  }
  window.favoritePanelControls = Object.freeze({ menus, divider, order });
})();
