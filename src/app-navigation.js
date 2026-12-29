'use strict';
// One owner for page visibility and active navigation. Data stays with each feature.
(() => {
 const isNode=typeof module!=='undefined'&&module.exports;
 const {pages:toolPages}=isNode?require('./toolbox-model'):window.toolboxModel;
 const model=isNode?require('./navigation-model'):window.studioNavigationModel;
 const PAGES=Object.freeze({
  home:{tab:'tab-home',sections:['home-page']},
  rename:{tab:'tab-rename',sections:['file-tool-modes','rename-intro','rename-workspace','rename-footer']},
  tracking:{tab:'tab-tracking',sections:['tracking-page']},
  favorites:{tab:'tab-favorites',sections:['favorites-page']},
  notes:{tab:'tab-notes',sections:['notes-page']},
  search:{tab:'tab-search',sections:['search-page','search-content']},
  zip:{tab:'tab-zip',sections:['zip-update-page']},
  'file-compare':{tab:'tab-text-compare',sections:['file-compare-page']},
  'text-compare':{tab:'tab-text-compare',sections:['text-compare-page']},
  planning:{tab:'tab-planning',sections:['planning-page']},
  logs:{tab:'tab-search',sections:['search-page','logs-page']},
  snippets:{tab:'tab-snippets',sections:['snippets-page']},
  'prompt-builder':{tab:'tab-prompt-builder',sections:['prompt-builder-root']},
  settings:{tab:'tab-settings',sections:['settings-page']},
  info:{tab:'tab-settings',sections:['info-page']},
  ...Object.fromEntries(Object.keys(toolPages).map(key=>[key,{tab:'tab-'+key,sections:['rules','repair'].includes(key)?['file-tool-modes','productivity-page']:['productivity-page']}]))
 });
 const sectionIds=new Set(Object.values(PAGES).flatMap(page=>page.sections));
 const tabIds=new Set(Object.values(PAGES).map(page=>page.tab));

 function create({document,canNavigate=()=>true,onShow=()=>{}}){
  const bar=document.querySelector('.studio-tabs');
  const more=document.getElementById('nav-files'),toggle=more.querySelector('summary'),menu=more.querySelector('.app-nav-menu');
  const tabs=new Map(model.ORDER.map(key=>[key,document.getElementById(PAGES[key].tab)]));
  let current=null;

  for(const [key,tab] of tabs){
   const hint=document.createElement('small');
   hint.id='nav-hint-'+key;
   hint.className='app-nav-hint';
   hint.textContent=model.HINTS[key];
   hint.setAttribute('aria-hidden','true');
   tab.append(hint);
  }

  const filters=document.getElementById('more-filters'),empty=document.getElementById('more-filter-empty');
  const drafts=document.getElementById('draft-page-tab'),tags=document.getElementById('tags-page-tab');
  function arrangeDrafts(){
   if(!drafts||typeof localStorage==='undefined')return;
   let prefs={};
   try{prefs=JSON.parse(localStorage.getItem('draft-view-214')||'{}')||{};}catch{}
   for(const [tab,pinned,min] of [[drafts,prefs.pin43!==false,1150],[tags,prefs.pinTags44===true,1300]]){
    if(!tab)continue;
    if(pinned&&innerWidth>=min)bar.insertBefore(tab,more);
    else menu.append(tab);
   }
   more.hidden=![...menu.children].some(tab=>!tab.hidden);
  }
  if(drafts&&typeof window!=='undefined'&&window.addEventListener){
   window.addEventListener('bfs-pins',arrangeDrafts);window.addEventListener('storage',arrangeDrafts);window.addEventListener('resize',arrangeDrafts);
  }
  function filterMore(group='全部'){
   const keys=model.categories[group];let shown=0;
   for(const [key,tab] of tabs){
    tab.hidden=menu.contains(tab)&&(['rules','repair'].includes(key)||(Boolean(keys)&&!keys.includes(key)));
    if(menu.contains(tab)&&!tab.hidden)shown++;
   }
   for(const button of filters.children)button.setAttribute('aria-pressed',String(button.textContent===group));
   for(const entry of [drafts,tags])if(entry&&menu.contains(entry)){
    entry.hidden=false;shown++;
   }
   empty.hidden=shown>0;
  }
  for(const label of ['全部',...Object.keys(model.categories)]){
   const button=document.createElement('button');button.type='button';button.className='btn btn-ghost';button.textContent=label;
   button.addEventListener('click',()=>filterMore(label));filters.append(button);
  }
  more.addEventListener('toggle',()=>{if(!more.open)filterMore();});
  function closeMore(restoreFocus=false){
   if(!more.open)return;
   more.open=false;
   if(restoreFocus)toggle.focus();
  }
  more.addEventListener('keydown',event=>{
   if(event.key!=='Escape'||!more.open)return;
   event.preventDefault();
   event.stopPropagation();
   closeMore(true);
  });
  more.addEventListener('focusout',event=>{
   if(event.relatedTarget&&!more.contains(event.relatedTarget))closeMore();
  });
  document.addEventListener?.('click',event=>{
   if(!more.contains(event.target))closeMore(menu.contains(document.activeElement));
  });

  const menuTarget=view=>['rules','repair'].includes(view)&&menu.contains(tabs.get(view))?'rename':view;
  function updateActive(view){
   if(!view)return;
   const navTab=PAGES[menuTarget(view)].tab;
   for(const id of tabIds){
    const active=id===navTab,tab=document.getElementById(id);
    tab.classList.toggle('active',active);tab.setAttribute('aria-pressed',String(active));
    if(active)tab.setAttribute('aria-current','page');else tab.removeAttribute('aria-current');
   }
  }
  function updateMore(){
   const target=menuTarget(current);
   const active=menu.contains(tabs.get(target==='logs'?'search':target==='file-compare'?'text-compare':target));
   toggle.classList.toggle('active',active);
   const label=active?(current==='logs'?'紀錄瀏覽':current==='file-compare'?'檔案比較':model.PAGES[target]):'更多';
   const text=toggle.querySelector?.('.nav-label')||toggle;
   if(text.childNodes)for(const child of text.childNodes)if(child.nodeType===3&&child.textContent.trim()){child.textContent=label;break;}
   toggle.setAttribute('aria-label',active?'更多頁面，目前頁面：'+label+(current==='rules'?' · 整理規則':current==='repair'?' · 批次修復路徑':''):'更多頁面');
  }
  function configure(value){
   const {order,collapsed}=model.normalize(value);
   const overflow=new Set(collapsed),focused=document.activeElement;
   for(const key of order){
    const tab=tabs.get(key);
    if(overflow.has(key)){
     tab.setAttribute('aria-describedby','nav-hint-'+key);
     menu.append(tab);
    }else{
     tab.removeAttribute('aria-describedby');
     bar.insertBefore(tab,more);
    }
   }
   arrangeDrafts();filterMore();
   more.hidden=![...menu.children].some(tab=>!tab.hidden);
   if(more.hidden)closeMore();
   if(focused===toggle&&more.hidden)(tabs.get(current)||tabs.get('home')).focus();
   else if([...tabs.values()].includes(focused))(menu.contains(focused)&&!more.open?toggle:focused).focus();
   updateActive(current);
   updateMore();
  }
  let visit=0;
  function show(target,prepared=false){
   const ticket=++visit;
   const view=model.normalizeTarget(target);
   if(view===model.MORE){
    if(!current&&!show('home'))return false;
    if(more.hidden)return true;
    more.open=true;
    toggle.focus();
    return true;
   }
   if(!Object.hasOwn(PAGES,view)||!canNavigate(view))return false;
   // Prepare only on explicit navigation. Keep the previous page painted through
   // the cold IPC read. Recheck navigation guards and discard superseded visits.
   if(view==='prompt-builder'&&!prepared&&current&&typeof window!=='undefined'){
    const pending=window.promptBuilderUI?.prepare?.();
    if(pending){
     let deadline;
     const commit=()=>{
      clearTimeout(deadline);
      if(ticket===visit)show(view,true);
     };
     deadline=setTimeout(commit,180);
     pending.then(commit);
     return true;
    }
   }
   const page=PAGES[view];
   for(const id of sectionIds)document.getElementById(id)?.classList.toggle('hidden',!page.sections.includes(id));
   updateActive(view);
   document.getElementById('search-view-global')?.setAttribute('aria-pressed',String(view==='search'));
   document.getElementById('search-view-logs')?.setAttribute('aria-pressed',String(view==='logs'));
   document.getElementById('ft-repair-tab')?.setAttribute('aria-pressed',String(view==='repair'));
   document.getElementById('file-mode-rename')?.setAttribute('aria-pressed',String(view==='rename'));
   document.getElementById('file-compare-rules-link')?.setAttribute('aria-pressed',String(view==='rules'));
   if(current==='rules'&&view!=='rules')document.getElementById('file-tool-modes')?.dispatchEvent?.(new Event('leave-rules'));
   if(typeof window!=='undefined'&&!['rules','repair'].includes(view))window.fileTools?.navigate(view);
   current=view;
   updateMore();
   closeMore(more.contains(document.activeElement));
   for(const id of ['btn-undo','btn-export','btn-favorite-selected'])document.getElementById(id)?.classList.toggle('hidden',view!=='rename');
   onShow(view);
   return true;
  }
  return Object.freeze({current:()=>current,configure,show});
 }
 const api={PAGES,create};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else window.studioNavigation=Object.freeze(api);
})();
