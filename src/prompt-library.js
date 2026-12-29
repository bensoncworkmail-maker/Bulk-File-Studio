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
   const target=dock?{ArrowDown:1+(i%2),ArrowUp:1+(i%2),Home:1,End:2}[event.key]:
    {ArrowRight:(i+1)%controls.length,ArrowLeft:(i+controls.length-1)%controls.length,Home:0,End:controls.length-1}[event.key];
   if(!Number.isInteger(target))return;
   event.preventDefault();select(target);controls[target].focus();
  });
  const editor=root.querySelector('#pb-editor');
  const resources=document.createElement('div');
  resources.className='pb-resources';
  const back=document.createElement('button');
  back.type='button';back.className='btn btn-ghost';back.textContent='← 返回編輯';back.setAttribute('aria-label','返回編輯');
  back.addEventListener('click',()=>{select(0);editor.focus({preventScroll:true});});
  resources.append(back);
  let dock=false,indexNow=0,editorScroll=0;
  function display(){
   if(dock&&indexNow)root.dataset.resource=String(indexNow);
   else delete root.dataset.resource;
   resources.hidden=!dock||!indexNow;
   panels.forEach((panel,i)=>{
    panel.hidden=i!==indexNow&&!(dock&&i===0);
    controls[i].setAttribute('aria-pressed',String(i===indexNow));
   });
  }
  async function select(index){
   const current=++request;
   const prior=indexNow;
   if(dock&&!prior&&index)editorScroll=editor.scrollTop;
   indexNow=index;display();
   if(dock&&prior!==index)editor.scrollTop=index?0:editorScroll;
   if(!dock)pane.scrollTop=0;
   else root.dispatchEvent(new Event('pb-resource-change'));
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
  const reset=()=>select(0);
  reset.dock=enabled=>{
   if(dock===enabled)return;
   dock=enabled;
   if(dock){
    if(indexNow)editorScroll=editor.scrollTop;
    editor.prepend(resources);resources.append(templates,snippets);
   }else{
    pane.append(templates,snippets);
    resources.remove();
   }
   display();
   if(indexNow)editor.scrollTop=dock?0:editorScroll;
  };
  return reset;
 }
 window.promptLibrary=Object.freeze({mount});
})();

// Use one live set of inputs and actions. Switching presentation only moves controls.
window.promptWorkspace=(root,jumps,library,track)=>{
 const $=selector=>root.querySelector(selector);
 const make=(tag,cls,label)=>{
  const node=document.createElement(tag);
  node.className=cls;
  if(label)node.textContent=label;
  return node;
 };
 const icon=name=>window.searchStudio.ic(name,17);
 const editor=$('#pb-editor'),right=$('#pb-preview-pane'),header=$('.pb-header');
 const layout=$('.pb-layout'),nav=$('.pb-jump'),tabs=$('.pb-library-tabs');
 const frame=make('div','pb-frame'),content=make('div','pb-surface');
 const side=make('aside','pb-side'),scroll=make('div','pb-side-list');
 side.id='pb-side';side.setAttribute('aria-label','提示詞導覽');
 const top=make('div','pb-side-title'),toggle=make('button','pb-fold');
 top.append(make('strong','','編輯區段'),toggle);
 toggle.type='button';toggle.append(icon('layout'));toggle.setAttribute('aria-controls','pb-side-items');
 scroll.id='pb-side-items';
 const libraryTitle=make('div','pb-section-label','我的資源');
 const tools=make('button','pb-side-settings');
 tools.type='button';tools.title='提示詞設定';tools.setAttribute('aria-label',tools.title);
 tools.append(icon('settings'),make('span','',tools.title));
 tools.addEventListener('click',()=>$('#pb-settings').click());
 side.append(top,scroll,tools);
 header.before(frame);frame.append(side,content);
 content.append(header,$('.pb-layout-controls'),layout);
 const picker=make('label','pb-design-choice','工具介面');
 const select=make('select','');
 select.setAttribute('data-design-select','');
 select.setAttribute('aria-label','文字與浮動工具介面');
 for(const [value,name] of Object.entries({legacy:'舊版',v2211:'v1.221.1',improved:'改善版'})){
  select.append(new Option(name,value));
 }
 picker.append(select);$('.pb-menu-items').prepend(picker);
 const exportRow=make('div','pb-legacy-exports pb-actions');
 $('.pb-preview-card').append(exportRow);
 const exports=Array.from(root.querySelectorAll('[data-export]'));
 const names=['任務與需求','範本與格式','交付內容','背景與原則','分析與驗證','進階設定'];
 function decorate(button,name,graphic){
  const text=button.textContent;
  button.replaceChildren(icon(graphic),make('span','pb-short-label',text),make('span','pb-full-label',name));
  button.title=name;button.setAttribute('aria-label',name);
 }
 jumps.forEach(({button},i)=>decorate(button,names[i],['target','preset','zip','book','shield','sliders'][i]));
 Array.from(tabs.children).forEach((button,i)=>decorate(button,['即時預覽','常用範本','文字片段'][i],['view','stack','file'][i]));
 const labels=['standard','compact'];
 let previous='',fold=null;
 try{const stored=localStorage.getItem('bfs.prompt.sidebar');if(labels.includes(stored))fold=stored;}catch{}
 function update(){
  const mode=document.documentElement.dataset.toolDesign||'improved',w=root.clientWidth;
  const wide=w>=960&&mode==='improved';
  const compact=fold==='compact'||(w<1200&&fold!=='standard');
  const id=[mode,wide,compact].join('/');
  if(!w||previous===id)return;
  previous=id;select.value=mode;root.dataset.design=mode;
  root.toggleAttribute('data-side',wide);
  root.toggleAttribute('data-side-icons',compact&&wide);
  side.hidden=!wide;
  toggle.title=compact?'展開側欄':'收合側欄';
  toggle.setAttribute('aria-label',toggle.title);
  toggle.setAttribute('aria-expanded',String(!compact));
  if(mode==='improved'&&($('#pb-advanced').contains(document.activeElement)||document.activeElement===jumps.at(-1).button))
   $('.pb-toolbar-menu summary').focus();
  const legacy=mode==='legacy';
  if(legacy){
   jumps[0].card.before(jumps[1].card);
   jumps[0].button.before(jumps[1].button);
   exportRow.append(...exports);
  }else{
   jumps[1].card.before(jumps[0].card);
   jumps[1].button.before(jumps[0].button);
   $('.pb-menu-items').append(...exports);
  }
  exportRow.hidden=!legacy;$('.outLabel').hidden=legacy;
  if(wide)scroll.append(nav,libraryTitle,tabs);
  else{editor.prepend(nav);right.prepend(tabs);}
  library.dock(wide);
  requestAnimationFrame(track);
 }
 toggle.addEventListener('click',()=>{
  fold=root.hasAttribute('data-side-icons')?'standard':'compact';
  try{localStorage.setItem('bfs.prompt.sidebar',fold);}catch{}
  update();
 });
 new ResizeObserver(update).observe(root);
 document.addEventListener('tool-design-change',update);
 update();
 return update;
};
