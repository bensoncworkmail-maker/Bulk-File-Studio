'use strict';
// Only move focus within one action group. Native dialogs, popups and editors
// keep their own keyboard handling. No synthetic click or default submit.
(()=>{
 const modal='dialog[open],[role="dialog"],[role="alertdialog"]';
 const group='footer,.modal-buttons,[data-dialog-actions],.dialog-actions,[role="group"]';
 const ownsArrows='[role="menu"],[role="grid"],[role="tree"],[role="listbox"],[role="radiogroup"],[role="tablist"],[role="toolbar"],[contenteditable="true"]';
 function button(el,dialog){
  return el.closest(modal)===dialog&&!el.disabled&&!el.matches(':disabled,[aria-haspopup],[aria-expanded],[role]:not([role=button])')&&
   !el.closest('[hidden],[inert],[aria-hidden="true"],[aria-disabled="true"],'+ownsArrows)&&
   el.getClientRects().length&&getComputedStyle(el).visibility==='visible';
 }
 function navigate(e){
  if(e.defaultPrevented||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||
     !['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
  const current=e.composedPath()[0];
  if(!current?.matches?.('button')||current!==current.getRootNode().activeElement)return;
  const dialog=current.closest(modal);
  if(!dialog||!button(current,dialog))return;
  const owner=current.closest(group);
  const row=owner&&dialog.contains(owner)?owner:current.parentElement;
  if(!row||row===dialog&&current.closest('header'))return;
  const buttons=[...row.querySelectorAll('button')].filter(b=>button(b,dialog)&&
   (row===owner?b.closest(group)===row:b.parentElement===row));
  if(buttons.length<2||!buttons.includes(current))return;
  const vertical=e.key==='ArrowUp'||e.key==='ArrowDown';
  const sign=e.key==='ArrowRight'||e.key==='ArrowDown'?1:-1;
  const r=current.getBoundingClientRect();
  let best,score=Infinity,singleRow=true;
  for(const b of buttons){
   if(b===current)continue;
   const t=b.getBoundingClientRect(),dx=t.left+t.width/2-r.left-r.width/2,dy=t.top+t.height/2-r.top-r.height/2;
   const same=t.bottom>r.top&&t.top<r.bottom;
   if(!same)singleRow=false;
   if(vertical?same||dy*sign<=0:!same||dx*sign<=0)continue;
   const distance=vertical?Math.hypot(dx,dy):Math.abs(dx);
   if(distance<score){best=b;score=distance;}
  }
  if(singleRow&&vertical)best=buttons[buttons.indexOf(current)+sign];
  e.preventDefault();
  e.stopPropagation();
  best?.focus();
 }
 if(typeof document!=='undefined')document.addEventListener?.('keydown',navigate,true);
})();
