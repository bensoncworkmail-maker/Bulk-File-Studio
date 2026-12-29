'use strict';
(() => {
  const api = window.desktopAPI;
  const $ = id => document.getElementById(id);
  const header = $('mini-header');
  const actions = $('mini-quick-actions');
  const focus = $('mini-focus');
  const status = $('mini-status');
  let statusTimer,quickSignature;
  let opacity = 1, opaqueOnFocus = true;

  function renderOpacity() {
    header.style.opacity = opaqueOnFocus && document.hasFocus() ? '1' : String(opacity);
  }
  window.addEventListener('focus', renderOpacity);
  window.addEventListener('blur', renderOpacity);

  function notify(message, timeout = 2500) {
    clearTimeout(statusTimer);
    status.textContent = message;
    status.hidden = !message;
    if (timeout) statusTimer = setTimeout(() => notify(''), timeout);
  }
  function report(error) {
    notify(String(error.message || error), 5000);
  }
  async function run(action) {
    try {
      const result = await action();
      if (result?.settings) render(result.settings);
      if (result?.notice) notify(result.notice);
      return result;
    } catch (error) { report(error); }
  }
  const anchor = button => {
    const bounds = button.getBoundingClientRect();
    return { x: bounds.left, y: bounds.bottom };
  };

  const rail = $('mini-rail'), previous = $('mini-prev'), nextStep = $('mini-next'), menu = $('mini-menu');
  const pending = new Set();
  let dragged=null;
  function clearDrag(){
    dragged=null;
    for(const b of actions.children)b.classList.remove('move-target');
  }
  actions.addEventListener('dragend',clearDrag);
  actions.addEventListener('dragover',event=>{
    if(!dragged||isFileDrag(event))return;
    event.preventDefault();event.stopPropagation();event.dataTransfer.dropEffect='move';
    const target=event.target.closest('button');
    for(const b of actions.children)b.classList.toggle('move-target',b===target&&b!==dragged);
  });
  actions.addEventListener('drop',event=>{
    if(!dragged||isFileDrag(event))return;
    event.preventDefault();event.stopPropagation();
    const from=dragged,to=event.target.closest('button');
    clearDrag();
    if(to&&to!==from)void run(()=>api.reorderFloating(from.dataset.actionId,to.dataset.actionId));
  });
  function edges() {
    previous.disabled = rail.scrollLeft < 1;
    nextStep.disabled = rail.scrollWidth - rail.scrollLeft - rail.clientWidth < 1;
  }

  let overflowMode='fit', first=0;
  const shown = () => [...rail.querySelectorAll('button:not([hidden])')];
  function measure() {
    const scroll=overflowMode==='scroll'&&header.clientWidth>=160;
    const focused=document.activeElement;
    previous.hidden=nextStep.hidden=true;
    actions.hidden=!actions.children.length;
    const buttons=[focus,...actions.children].filter(b=>b.dataset.available!=='false');
    for(const button of buttons){
      button.hidden=false;
      button.classList.remove('condensed');
    }
    header.dataset.overflow=scroll?'scroll':'fit';
    if(scroll){
      previous.hidden=nextStep.hidden=rail.scrollWidth<=rail.clientWidth;
      edges();
      return;
    }
    rail.scrollLeft=0;
    if(rail.scrollWidth>rail.clientWidth){
      for(const b of buttons)if(b.dataset.symbol)b.classList.add('condensed');
    }else first=0;
    if(rail.scrollWidth<=rail.clientWidth)first=0;
    const start=Math.max(0,Math.min(first,buttons.length-1));
    const ordered=buttons.slice(start).concat(buttons.slice(0,start));
    let room=rail.clientWidth;
    for(const button of ordered){
      const width=button.getBoundingClientRect().width;
      button.hidden=width>room;
      if(!button.hidden)room-=width+4;
    }
    actions.hidden=![...actions.children].some(b=>!b.hidden);
    if(buttons.includes(focused)&&focused.hidden)menu.focus();
  }
  const observer = new ResizeObserver(()=>{first=0;measure();});
  observer.observe(header);
  rail.addEventListener('scroll',edges);
  header.addEventListener('wheel',event=>{
    if(event.ctrlKey||event.metaKey)return;
    const delta=event.deltaX||event.deltaY;
    if(!delta)return;
    if(header.dataset.overflow==='scroll'){
      rail.scrollLeft+=delta;
    }else{
      const count=actions.childElementCount+Number(focus.dataset.available==='true');
      if(!count||shown().length>=count)return;
      first=(first+Math.sign(delta)+count)%count;
      measure();
    }
    event.preventDefault();
  },{passive:false});

  for (const [control, sign] of [[previous,-1], [nextStep,1]]) {
    control.addEventListener('click', () => { rail.scrollLeft += sign * Math.max(24, rail.clientWidth * .8); });
  }
  header.addEventListener('keydown', event => {
    if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey || event.isComposing) return;
    const buttons = [...shown(),menu];
    const index = buttons.indexOf(event.target);
    const target = { ArrowLeft: index-1, ArrowRight: index+1, Home: 0, End: Math.max(0,buttons.length-2) }[event.key];
    if (!buttons[target] || index < 0) return;
    event.preventDefault();
    buttons[target].focus();
  });
  rail.addEventListener('focusin', event => event.target.scrollIntoView({ inline:'nearest', block:'nearest' }));
  menu.addEventListener('click', () => void run(() => api.openFloatingHeaderMenu({
    ...anchor(menu),visible:shown().map(b=>b===focus?'focus':b.dataset.actionId)
  })));

  function render(next) {
    document.documentElement.dataset.theme = next.theme;
    document.documentElement.dataset.design = next.toolDesign || 'improved';
    opacity = (next.floatingOpacity ?? 100) / 100;
    opaqueOnFocus = next.floatingOpaqueOnFocus;
    renderOpacity();
    overflowMode=next.floatingToolbarOverflow;
    focus.hidden = next.floatingShowFocusButton === false;
    focus.dataset.available=String(!focus.hidden);
    focus.dataset.symbol='◎';
    focus.setAttribute('aria-pressed', String(next.focusMode));
    focus.textContent = '專注';
    focus.title = next.focusMode ? '關閉專注模式' : '開啟專注模式';
    focus.setAttribute('aria-label',focus.title);
    const itemsToRender = next.floatingShowQuickActions ? next.floatingQuickActions.filter(item => item.enabled) : [];

    actions.hidden = !itemsToRender.length;
    const active = item => item.type==='open-floating-tool' && next.floatingToolLayout?.[item.tool]?.visible===true;
    const signature = JSON.stringify([next.toolDesign,itemsToRender,itemsToRender.map(active)]);
    if (signature === quickSignature) return measure();
    first=0;
    quickSignature = signature;
    const focusedId = document.activeElement?.dataset.actionId;
    clearDrag();
    const priorScroll = rail.scrollLeft;
    actions.replaceChildren();
    for (const item of itemsToRender) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.actionId = item.id;
      button.textContent = item.buttonDisplay === 'icon' ? item.icon || item.label
        : item.buttonDisplay === 'text' ? item.label : [item.icon, item.label].filter(Boolean).join(' ');
      if(item.icon&&item.buttonDisplay==='both')button.dataset.symbol=item.icon;
      if(active(item))button.dataset.open='true';
      button.title = active(item)&&next.toolDesign==='improved'?item.label+'（已開啟）':item.label;
      if(next.toolDesign==='improved'){
        const hint=item.shortcut?' · '+item.shortcut:'';
        button.title+=hint+' · 拖曳排序或按 Alt + ← / →';
        button.draggable=true;
        button.setAttribute('aria-keyshortcuts','Alt+ArrowLeft Alt+ArrowRight');
        button.addEventListener('dragstart',event=>{
          dragged=button;event.dataTransfer.effectAllowed='move';
          event.dataTransfer.setData('application/x-bfs-quick-order','move');
        });
        button.addEventListener('keydown',event=>{
          if(!event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||event.isComposing||!['ArrowLeft','ArrowRight'].includes(event.key))return;
          event.preventDefault();event.stopPropagation();
          const to=itemsToRender[itemsToRender.indexOf(item)+(event.key==='ArrowLeft'?-1:1)];
          if(to)void run(()=>api.reorderFloating(item.id,to.id));
        });
      }
      button.setAttribute('aria-label', item.label+(active(item)?'，已開啟':''));
      button.addEventListener('click', async () => {
        if (pending.has(item.id)) return;
        pending.add(item.id);
        button.setAttribute('aria-busy','true');
        try { await run(() => api.runQuickAction(item.id, anchor(button))); }
        finally { pending.delete(item.id); button.removeAttribute('aria-busy'); }
      });
      actions.append(button);
    }
    measure();
    rail.scrollLeft = priorScroll;
    if (focusedId) {
      const prior = Array.from(actions.children).find(b => b.dataset.actionId === focusedId);
      (prior&&!prior.hidden?prior:menu).focus();
    }
  }

  focus.addEventListener('click', () => void run(() => api.toggleFocusMode()));
  window.floatingHeader.init({ header, api, onError: report });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') void run(() => api.hideFloating());
  });

  function isFileDrag(event) { return Array.from(event.dataTransfer?.types || []).includes('Files'); }
  document.addEventListener('dragover', event => {
    event.preventDefault();
    if (!isFileDrag(event)) return;
    event.dataTransfer.dropEffect = 'copy';
    notify('放開以處理檔案或資料夾', 0);
  });
  document.addEventListener('dragleave', event => { if (!event.relatedTarget) notify(''); });
  document.addEventListener('drop', event => {
    event.preventDefault();
    notify('');
    if (!isFileDrag(event)) return;
    void run(async () => {
      const paths = [...event.dataTransfer.files].map(file => window.renameAPI.pathForFile(file)).filter(Boolean);
      if (!paths.length) return;
      const result = await api.dropFiles(paths);
      if (result?.added !== undefined) {
        notify([`新增 ${result.added} 項收藏`, ...(result.issues || [])].join(' · '));
      }
    });
  });
  api.onChanged(result => {
    if (result.settings) render(result.settings);
    if (result.error || result.notice) notify(result.error || result.notice, result.error ? 5000 : 2500);
  });
  void run(() => api.get().then(render));
})();
