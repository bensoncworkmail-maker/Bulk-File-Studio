'use strict';
(() => {
 function mount(root,{save,notice}){
  const M=window.promptBuilderModel,$=id=>root.querySelector('#pb-'+id);
  const controls=$('layout-controls'),picker=$('background');
  const handles=new Map(),activeSizes=new Map(),pending=[];
  let saved={sizes:{},background:null};
  function current(){
   return pending.reduce((layout,change)=>change.project(layout),saved);
  }
  function renderSize(key,offset){
   const {handle,target}=handles.get(key),dimension=M.viewSizes[key];
   const value=offset??dimension.initial;
   if(key==='split'){
    root.style.setProperty('--pb-edit-fr',value+'fr');
    root.style.setProperty('--pb-preview-fr',100-value+'fr');
   }else{
    target.toggleAttribute('data-pb-sized',offset!==undefined);
    if(offset===undefined)target.style.removeProperty('height');
    else target.style.height=offset+'px';
   }
   handle.setAttribute('aria-valuenow',value);
   handle.setAttribute('aria-valuetext',key==='split'?value+'%':offset===undefined?'自動高度':value+' 像素');
  }
  function render(){
   const layout=current();
   for(const key of handles.keys())renderSize(key,activeSizes.get(key)??layout.sizes[key]);
   if(layout.background)root.style.setProperty('--pb-custom-bg',layout.background);
   else root.style.removeProperty('--pb-custom-bg');
   picker.value=layout.background||'#6486d8';
   $('reset-background').disabled=!layout.background;
   $('reset-sizes').disabled=!Object.keys(layout.sizes).length;
  }
  async function update(type,value,project){
   const change={project};
   pending.push(change);
   render();
   try{await save(type,value);}
   catch(error){notice(String(error.message||error));}
   finally{pending.splice(pending.indexOf(change),1);render();}
  }
  function saveSize(key,size){
   return update('view-size',{key,size},layout=>{
    const sizes={...layout.sizes};
    if(size===null)delete sizes[key];else sizes[key]=size;
    return {...layout,sizes};
   });
  }
  function saveBackground(background){
   return update('view-background',{background},layout=>({...layout,background}));
  }
  function bind(key,target,handle,label){
   const split=key==='split',{min,max,initial}=M.viewSizes[key];
   const increase=split?'ArrowRight':'ArrowDown',decrease=split?'ArrowLeft':'ArrowUp';
   const coordinate=event=>split?event.clientX:event.clientY;
   let drag;
   function actualSize(){
    return current().sizes[key]??(split?initial:target.getBoundingClientRect().height||initial);
   }
   function finish(event,commit){
    if(drag?.pointerId!==event.pointerId)return;
    drag=null;
    const size=activeSizes.get(key);
    activeSizes.delete(key);
    if(commit&&size!==undefined)void saveSize(key,size);else render();
   }
   handle.className='pb-resize'+(split?' pb-resize-split':'');
   handle.dataset.resizeKey=key;
   handle.tabIndex=0;
   handle.setAttribute('role','separator');
   handle.setAttribute('aria-orientation',split?'vertical':'horizontal');
   handle.setAttribute('aria-label',label);
   handle.setAttribute('aria-controls',target.id);
   handle.setAttribute('aria-valuemin',min);
   handle.setAttribute('aria-valuemax',max);
   handles.set(key,{handle,target});
   handle.addEventListener('pointerdown',event=>{
    if(event.button!==0||drag)return;
    event.preventDefault();
    handle.focus();
    handle.setPointerCapture(event.pointerId);
    drag={pointerId:event.pointerId,start:coordinate(event),size:actualSize()};
   });
   handle.addEventListener('pointermove',event=>{
    if(drag?.pointerId!==event.pointerId)return;
    const delta=coordinate(event)-drag.start;
    if(delta===0&&!activeSizes.has(key))return;
    const ratio=split?100/Math.max(1,$('editor').offsetWidth+$('preview-pane').offsetWidth):1;
    const size=M.viewSize(key,drag.size+delta*ratio);
    activeSizes.set(key,size);
    renderSize(key,size);
   });
   handle.addEventListener('pointerup',event=>finish(event,true));
   for(const type of ['pointercancel','lostpointercapture'])handle.addEventListener(type,event=>finish(event,false));
   handle.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&drag){
     event.preventDefault();
     const {pointerId}=drag;
     finish({pointerId},false);
     if(handle.hasPointerCapture(pointerId))handle.releasePointerCapture(pointerId);
     return;
    }
    if(![increase,decrease,'Home','End','Enter'].includes(event.key)||event.ctrlKey||event.altKey||event.metaKey||event.shiftKey)return;
    event.preventDefault();
    const step=(event.key===increase?1:-1)*(split?2:16);
    const size=event.key==='Enter'?null:event.key==='Home'?min:event.key==='End'?max:M.viewSize(key,actualSize()+step);
    void saveSize(key,size);
   });
   handle.addEventListener('dblclick',()=>void saveSize(key,null));
  }
  bind('split',$('editor'),$('split'),'調整編輯與預覽欄寬');
  for(const target of root.querySelectorAll('[data-pb-size]')){
   const handle=root.ownerDocument.createElement('div');
   target.after(handle);
   bind(target.dataset.pbSize,target,handle,'調整'+target.dataset.sizeLabel+'高度');
  }
  function show(editing){
   controls.hidden=!editing;
   root.toggleAttribute('data-layout-edit',editing);
   $('layout-edit').setAttribute('aria-expanded',String(editing));
   (editing?picker:root.querySelector('.pb-toolbar-menu summary')).focus();
  }
  $('layout-edit').addEventListener('click',()=>show(controls.hidden));
  $('done-sizing').addEventListener('click',()=>show(false));
  for(const button of root.querySelectorAll('[data-resize-field]'))button.addEventListener('click',()=>{
   show(true);
   handles.get(button.dataset.resizeField).handle.focus();
  });
  picker.addEventListener('change',()=>void saveBackground(picker.value));
  $('reset-background').addEventListener('click',()=>void saveBackground(null));
  $('reset-sizes').addEventListener('click',()=>void update('view-reset-sizes',{},layout=>({...layout,sizes:{}})));
  render();
  return {set(value){saved=value;render();}};
 }
 window.promptBuilderLayout=Object.freeze({mount});
})();
