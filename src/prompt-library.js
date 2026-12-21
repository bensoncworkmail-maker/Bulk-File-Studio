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
  snippets.append(search,list);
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
    add.textContent='＋ '+item.name+(item.category?' · '+item.category:'');
    add.title='將原文附加至具體需求，保留參數標記';
    add.addEventListener('click',()=>{if(append(item.body))select(0);});
    list.append(add);
   }
   if(!list.children.length)list.textContent='沒有符合的已儲存片段';
  }
  search.addEventListener('input',filter);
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
  async function select(index){
   const current=++request;
   panels.forEach((panel,i)=>{
    panel.hidden=i!==index;
    controls[i].setAttribute('aria-pressed',String(i===index));
   });
   pane.scrollTop=0;
   items=[];
   list.replaceChildren();
   if(index===1)templates.open=true;
   if(index!==2)return;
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
