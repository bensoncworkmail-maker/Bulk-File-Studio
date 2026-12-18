'use strict';
const fs=require('node:fs'),path=require('node:path');
module.exports=async(win,engine,root,read)=>{
 const run=script=>win.webContents.executeJavaScript('(async()=>{'+script+'})()');
 const samples=await run(`
  window.settingsUI={get:()=>({compareWorkspace:{width:34,tree:false,profiles:[]}})};
  window.fileCompareAPI={command:async(action,value)=>(await window.benchCommand(action,value)).result};
  ${read('table-selection.js')}
  ${read('compare-content-ui.js')}
  ${read('file-compare-ui.js')}
  const c=document.createElement('canvas'),ctx=c.getContext('2d');
  c.width=1200;c.height=2;
  const left=c.toDataURL();
  c.width=1201;ctx.fillStyle='red';ctx.fillRect(0,0,1,1);
  return [left,c.toDataURL(),c.toDataURL('image/jpeg')];
 `);
 const files=[];
 for(const [i,url] of samples.entries()){
  const target=path.join(root,i+(i===2?'.jpg':'.png'));
  fs.writeFileSync(target,Buffer.from(url.split(',')[1],'base64'));files.push(target);
 }
 for(const side of ['左','右']){
  const target=path.join(root,side+'.xlsx');
  fs.writeFileSync(target,await require('../src/notes-xlsx').writeXlsx([['地點'],[side+'<img>']]));files.push(target);
 }
 for(const pair of [[0,1],[1,2],[3,4]]){
  await engine.setPair(pair.map(i=>files[i]));
  await run(`
   await window.fileCompareUI.activate();
   const trigger=document.getElementById('file-compare-inspect');
   if(trigger.hidden||trigger.disabled)throw Error('Content action unavailable '+trigger.hidden+' '+trigger.disabled+' '+document.getElementById('file-compare-status').textContent);
   trigger.click();
   while(window.fileCompareUI.isBusy())await new Promise(resolve=>setTimeout(resolve,10));
   const d=document.querySelector('dialog.compare-content[open]');
   if(!d)throw Error(document.getElementById('file-compare-status').textContent);
   const select=d.querySelector('select'),text=d.textContent;
   if(${pair[0]}===3){
    if(!text.includes('左<img>')||!text.includes('右<img>')||d.querySelector('img')||!text.includes('A2'))throw Error('Worksheet mismatch');
   }else{
    if(${pair[0]}===0&&(!text.includes('差異 1 像素')||!text.includes('越界 2 像素')))throw Error(text);
    const [left,right]=d.querySelectorAll('.content-scroll');
    left.scrollLeft=70;left.dispatchEvent(new Event('scroll'));
    if(right.scrollLeft!==70)throw Error('Scroll mismatch');
    [...d.querySelectorAll('button')].find(b=>b.textContent==='放大').click();
    if(!d.textContent.includes('200%'))throw Error('Zoom mismatch');
    select.selectedIndex=1;select.onchange();
    const opacity=d.querySelector('input');opacity.value=25;opacity.oninput();
    if(d.querySelectorAll('canvas')[1].style.opacity!=='0.25')throw Error('Overlay failed');
    select.selectedIndex=2;select.onchange();
    if(!right.hidden||left.querySelectorAll('canvas').length!==2)throw Error('Mask failed');
   }
   d.close();d.remove();
  `);
 }
 return {transparentPng:true,unequalSize:true,jpeg:true,scroll:true,overlay:true,zoom:true,worksheet:true};
};
