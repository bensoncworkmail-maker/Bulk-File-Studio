
'use strict';
(()=>{
 const grip=document.createElement('button');
 grip.type='button';grip.className='window-size-grip';
 grip.title='拖曳或用方向鍵調整尺寸，按住 Shift 加大幅度';
 grip.setAttribute('aria-label',grip.title);
 document.body.append(grip);
 // Use the OS cursor's screen position, independent of window content scrolling.
 let drag,frame,dx=0,dy=0;
 function flush(){
  frame=0;
  const x=Math.round(dx),y=Math.round(dy);
  dx-=x;dy-=y;
  if(x||y)window.studioResize.adjust(x,y).catch(error=>{grip.title=error.message;});
 }
 function adjust(x,y){
  dx+=x;dy+=y;
  if(!frame)frame=requestAnimationFrame(flush);
 }
 grip.addEventListener('pointerdown',event=>{
  if(event.button!==0||!event.isPrimary)return;
  event.preventDefault();grip.focus();
  drag={id:event.pointerId,x:event.screenX,y:event.screenY};
  grip.setPointerCapture(event.pointerId);
 });
 function move(event){
  if(drag?.id!==event.pointerId)return;
  adjust(event.screenX-drag.x,event.screenY-drag.y);
  drag.x=event.screenX;drag.y=event.screenY;
 }
 grip.addEventListener('pointermove',move);
 grip.addEventListener('pointerup',move);
 grip.addEventListener('lostpointercapture',()=>{drag=null;});
 grip.addEventListener('keydown',event=>{
  if(event.altKey||event.metaKey||event.ctrlKey||event.isComposing)return;
  const step=event.shiftKey?40:8;
  const delta={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,-step],ArrowDown:[0,step]}[event.key];
  if(!delta)return;
  event.preventDefault();event.stopPropagation();
  adjust(...delta);
 });
})();
