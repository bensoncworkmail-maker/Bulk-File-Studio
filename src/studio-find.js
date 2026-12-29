'use strict';
(()=>{
 const fields=['#notes-search','#favorite-search','#workspace-favorite-search','#everything-tracking-filter',
  '.zv-page input[type=search]','.zs-query','#zip-create-preview-query','#zip-create-source-query',
  '#zip-update-query','#zip-batch-folder-query','#zip-batch-filter','#zip-update-source-browser-query',
  '.zj-search input','#settings-query'];
 const visible=x=>x&&!x.disabled&&x.getClientRects().length&&x.checkVisibility({visibilityProperty:true});
 const target=()=>fields.flatMap(selector=>Array.from(document.querySelectorAll(selector))).find(visible);
 const focus=x=>{x.focus();x.select();};
 // Leave editor, modal and shadow-root bindings in charge of their own shortcuts.
 window.addEventListener('keydown',e=>{
  if(e.defaultPrevented||e.isComposing||e.altKey||e.shiftKey||!(e.ctrlKey||e.metaKey)||e.key.toLowerCase()!=='f')return;
  if(document.querySelector('dialog[open]')||e.target.isContentEditable||e.target.tagName==='TEXTAREA'||e.target.shadowRoot)return;
  const field=target();
  if(field){e.preventDefault();focus(field);return;}
  if(visible(document.querySelector('#w-fold'))){
   e.preventDefault();document.querySelector('#notes-panel-toggle').click();
   requestAnimationFrame(()=>{const f=target();if(f)focus(f);});
  }
 });
 // Position the hint without changing form structure or the available flex width.
 const hint=document.createElement('button');
 hint.type='button';hint.className='studio-find';hint.textContent='Ctrl F';hint.title='搜尋目前頁面';
 hint.hidden=true;document.body.append(hint);
 let frame,previous;
 const update=()=>{
  frame=0;
  const x=target();
  if(previous!==x){previous?.classList.remove('studio-search');previous=x;}
  hint.hidden=true;
  if(!x||document.querySelector('dialog[open]'))return;
  x.setAttribute('aria-keyshortcuts','Control+f');
  const r=x.getBoundingClientRect();
  x.classList.toggle('studio-search',r.width>=260);
  if(r.width<260||x===document.activeElement||x.value||!x.contains(document.elementFromPoint(r.right-42,r.top+r.height/2)))return;
  hint.style.left=(r.right-54)+'px';hint.style.top=(r.top+(r.height-22)/2)+'px';
  hint.hidden=false;
 };
 const schedule=()=>{if(!frame)frame=requestAnimationFrame(update);};
 hint.onclick=()=>{const x=target();if(x)focus(x);};
 for(const event of ['resize','scroll','input','focusin','focusout','transitionend'])window.addEventListener(event,schedule,true);
 const observer=new MutationObserver(records=>{if(records.some(r=>r.target!==hint))schedule();});
 observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','disabled','open','aria-pressed']});
 schedule();
})();
