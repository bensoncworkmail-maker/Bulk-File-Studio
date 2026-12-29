'use strict';
// Renderers pass command labels only. No text, paths, roles or callbacks cross IPC.
const groups=[
 ['複製選取行','複製選取文字','複製本行','複製差異區塊','複製全部內容'],
 ['搜尋','搜尋選取文字','跳至行號','上一處差異','下一處差異'],
 ['保留兩者','就地編輯','採用左側','採用右側','套用至左側','套用至右側'],
 ['並排明細','查看完整行','顯示差異明細'],
 ['自動換行','顯示空白符號']
];
function template(entries,choose){
 if(!Array.isArray(entries)||!entries.length||entries.length>20)throw Error('無效的選單');
 let prev=-1;
 const items=[];
 entries.forEach(([label,disabled,checked],i)=>{
  const group=groups.findIndex(g=>g.includes(label));
  if(group<0||typeof disabled!=='boolean')throw Error('無效的操作');
  if(i&&group!==prev)items.push({type:'separator'});
  prev=group;
  const item={label,enabled:!disabled,click:()=>{if(!disabled)choose(i);}};
  if(typeof checked==='boolean')Object.assign(item,{type:'checkbox',checked});
  items.push(item);
 });
 return items;
}
function register(handle,Menu,parent,clipboard){
 let current,permit;
 // Only an isolated or native Copy selection can authorize one bounded clipboard write.
 handle('row-context-copy',async(event,text)=>{
  const granted=permit;
  permit=null;
  const win=parent();
  if(!granted||granted.sender!==event.sender||win?.webContents!==event.sender||
     granted.expires<Date.now()||!win.isFocused())throw Error('請重新開啟右鍵選單再複製。');
  if(typeof text!=='string'||Buffer.byteLength(text)>8*1024*1024)throw Error('複製文字最多 8 MiB。');
  await clipboard.writeText(text);
 });
 handle('row-context-menu',async(event,entries,point)=>{
  const win=parent();
  if(!win||win.isDestroyed()||event.sender!==win.webContents||!win.isFocused())return -1;
  return new Promise((resolve,reject)=>{
   permit=null;
   let menu;
   const items=template(entries,i=>{
    if(menu!==current)return;
    if(groups[0].includes(entries[i][0]))permit={sender:event.sender,expires:Date.now()+3000};
    resolve(i);
   });
   current?.closePopup(win);
   const done=()=>{
    win.removeListener('closed',done);
    if(current===menu)current=null;
    setImmediate(()=>resolve(null));
   };
   win.once('closed',done);
   try{
    if(point&&win.contentView){
     const surface=require('./context-surface');
     menu=surface.popup(Menu,items,win,point,surface.validCaption(point.caption),done);
     current=menu;
    }else{
     current=menu=Menu.buildFromTemplate(items);
     menu.popup({window:win,callback:done});
    }
   }catch(e){done();reject(e);}
  });
 });
}
module.exports={register,template};
