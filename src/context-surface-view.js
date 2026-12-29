'use strict';
function showActions({items,x,y,caption,colors}){
 const root=document.getElementById('actions');
 const styles=['--panel','--line','--muted','--text','--accent','--surface-2','--tint'];
 styles.forEach((key,i)=>{if(colors[i])root.style.setProperty(key,colors[i]);});
 const make=(parent,name,text)=>{
  const node=document.createElement(name);
  if(text)node.textContent=text;
  parent.append(node);return node;
 };
 const icons=[
  [/複製/,'M8 8h12v13H8zM4 16H2V3h12v2'],
  [/搜尋/,'M18 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M16 15l6 6'],
  [/上一/,'M5 15l7-7 7 7'],[/下一/,'M5 9l7 7 7-7'],
  [/跳至/,'M3 5v8h16m-6-6 6 6-6 6'],
  [/左側/,'M20 12H4m6-6-6 6 6 6'],[/右側/,'M4 12h16m-6-6 6 6-6 6'],
  [/新增/,'M3 12h18M12 3v18'],[/移至回收/,'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15'],
  [/編輯|欄位/,'M4 16 17 3l4 4L8 20l-5 1z'],
  [/./,'M3 4h18v16H3zM3 9h18M10 9v11']
 ];
 const ns='http://www.w3.org/2000/svg';
 root.setAttribute('aria-label',caption);
 make(root,'div',caption).className='sc-caption';
 return new Promise(resolve=>{
  const buttons=[];
  items.forEach((item,i)=>{
   if(!item){make(root,'hr');return;}
   const button=make(root,'button'),check=typeof item.checked==='boolean';
   button.disabled=item.disabled;button.tabIndex=-1;
   button.setAttribute('role',check?'menuitemcheckbox':'menuitem');
   if(check)button.setAttribute('aria-checked',String(item.checked));
   if(item.label==='移至回收筒')button.dataset.danger='';
   const svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
   svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
   path.setAttribute('d',check?(item.checked?'M4 12l5 5 11-11':'M5 5h14v14H5z'):icons.find(([pattern])=>pattern.test(item.label))[1]);
   svg.append(path);button.append(svg);make(button,'span',item.label);
   if(item.shortcut)make(button,'kbd',item.shortcut);
   if(!item.disabled)buttons.push(button);
   button.onclick=e=>{if(e.isTrusted&&!item.disabled)resolve(i);};
  });
  const place=(p,n,total)=>Math.max(8,Math.min(total-n-8,p+n+8>total&&p>=n+8?p-n:p));
  root.style.left=place(x,root.offsetWidth,innerWidth)+'px';
  root.style.top=place(y,root.offsetHeight,innerHeight)+'px';
  root.style.visibility='visible';
  buttons[0]?.focus({preventScroll:true});
  document.onpointerdown=e=>{if(!root.contains(e.target))resolve(-1);};
  document.oncontextmenu=e=>{e.preventDefault();resolve(-1);};
  document.onkeydown=e=>{
   const n=buttons.length,i=buttons.indexOf(document.activeElement);
   if(['Escape','Tab'].includes(e.key)){e.preventDefault();resolve(-1);return;}
   const next={ArrowUp:(i+n-1)%n,ArrowDown:(i+1)%n,Home:0,End:n-1}[e.key];
   if(Number.isInteger(next)){e.preventDefault();buttons[next].focus();}
  };
 });
}
