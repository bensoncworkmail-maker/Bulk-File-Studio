'use strict';
(()=>{
 // Only the full workspace has access to the local snippet library.
 function mount(root,append){
  const pane=root.querySelector('#pb-preview-pane');
  const preview=pane.querySelector('.pb-preview-card');
  const templates=pane.querySelector('[data-view-group="templates"]');
  const toolbar=document.createElement('div');
  toolbar.className='pb-actions pb-library-tabs';
  toolbar.setAttribute('role','group');
  toolbar.setAttribute('aria-label','右側面板');
  const snippets=document.createElement('section');
  snippets.className='pb-card pb-stack';
  const search=document.createElement('input'),list=document.createElement('div');
  search.type='search';
  search.placeholder='搜尋片段名稱或分類';
  search.setAttribute('aria-label',search.placeholder);
  list.className='pb-snippet-list';
  const info=document.createElement('small'),count=document.createElement('span'),row=document.createElement('div');
  info.textContent='選取片段即可附加至「具體需求」，參數標記會保留原樣。';
  count.setAttribute('role','status');
  row.className='pb-find-row';
  row.append(search,count);
  snippets.append(row,info,list);
  pane.prepend(toolbar);
  pane.append(snippets);
  let items=[],request=0;
  function filter(){
   const query=search.value.trim().toLocaleLowerCase();
   list.replaceChildren();
   for(const item of items){
    if(!(item.name+' '+item.category).toLocaleLowerCase().includes(query))continue;
    const add=document.createElement('button');
    add.type='button';
    add.className='btn btn-ghost';
    const title=document.createElement('span'),category=document.createElement('small');
    title.textContent=item.name;
    category.textContent=item.category||'未分類';
    add.append(title,category);
    add.title='將原文附加至具體需求，保留參數標記';
    add.addEventListener('click',()=>{if(append(item.body))select(0);});
    list.append(add);
   }
   count.textContent=list.children.length+' / '+items.length+' 項';
   if(!list.children.length)list.textContent=items.length?'沒有符合的片段，請變更搜尋條件。':'目前沒有已儲存的片段。';
  }
  search.addEventListener('input',filter);
  snippets.addEventListener('keydown',event=>{
   if(event.isComposing||event.keyCode===229||event.ctrlKey||event.metaKey||event.altKey)return;
   if(event.key==='Escape'&&search.value){
    event.preventDefault();search.value='';filter();search.focus();return;
   }
   const index=Array.from(list.children).indexOf(event.target);
   if(event.key==='ArrowDown'||event.key==='ArrowUp'){
    const target=event.key==='ArrowDown'?list.children[index+1]:index===0?search:list.children[index-1];
    if(target){event.preventDefault();target.focus();}
   }
  });
  const panels=[preview,templates,snippets];
  const controls=['即時預覽','常用範本','文字片段'].map((label,i)=>{
   const control=document.createElement('button');
   control.className='btn btn-ghost';
   control.type='button';
   control.textContent=label;
   control.addEventListener('click',()=>select(i));
   toolbar.append(control);
   return control;
  });
  toolbar.addEventListener('keydown',event=>{
   const i=controls.indexOf(event.target);
   if(i<0||event.altKey||event.ctrlKey||event.metaKey||event.isComposing)return;
   const target={ArrowRight:(i+1)%controls.length,ArrowLeft:(i+controls.length-1)%controls.length,Home:0,End:controls.length-1}[event.key];
   if(!Number.isInteger(target))return;
   event.preventDefault();select(target);controls[target].focus();
  });
  async function select(index){
   const current=++request;
   panels.forEach((panel,i)=>{
    panel.hidden=i!==index;
    controls[i].setAttribute('aria-pressed',String(i===index));
   });
   pane.scrollTop=0;
   count.textContent='';items=[];
   list.replaceChildren();
   if(index===1)templates.open=true;
   if(index!==2)return;
   search.focus({preventScroll:true});
   list.textContent='讀取片段中…';
   try{
    const result=await window.productivityAPI.get();
    if(current!==request)return;
    items=result.data.snippets;
    filter();
   }catch{if(current===request)list.textContent='讀取失敗，請重新選擇文字片段。';}
  }
  select(0);
  return ()=>select(0);
 }
 window.promptLibrary=Object.freeze({mount});
})();
