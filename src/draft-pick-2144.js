'use strict';

let cancelDrag44=null,canvas44=null
const available44=z=>!!z&&(z.kind!=='para'||!!z.s.trim()||['task','li','num'].includes(z.mark?.block))
const valid44=()=>parts43.flatMap((z,i)=>available44(z)?[i]:[])
function highlightPhoto(r){base44_highlightPhoto(r);updateBoard44()}
function updateBoard44(){
 let a=q('#meta [data-a=board]');if(!a)return
 let sel=selectMode?picks.size:activeImg?1:0
 a.classList.toggle('accent',!!sel);a.title=sel?'以選取內容建立自由畫布':'新增自由畫布';a.setAttribute('aria-label',a.title)
 if(q('.showLarge',a))q('.showLarge',a).textContent=sel?'建立自由畫布':'自由畫布'
}
function paintPicks(){
 if(!selectMode||!$('body'))return
 picks=new Set([...picks].filter(i=>available44(parts43[i])))
 base44_paintPicks()
 for(let el of qa('#body>[data-unit]')){
 let i=+el.dataset.unit
 if(!available44(parts43[i])){el.classList.add('spacer44');el.tabIndex=-1;el.setAttribute('aria-hidden','true');continue}
 el.setAttribute('aria-label',(i+1)+' · '+(parts43[i].kind==='img'?'圖片 '+photoName(att(parts43[i].file)):parts43[i].s.slice(0,40)))
 }
 let n=picks.size,tools=$('mdTools')
 if(n&&tools)q('.grow',tools)?.insertAdjacentHTML('beforebegin',B('take44','PanelsTopLeft','<span>建立自由畫布</span>','sm on','以選取內容建立自由畫布'))
 let b=q('#meta [data-a=board]');if(b)b.hidden=!!n
}
function bulk43(k,a){
 if(k==='all'){picks=new Set(picks.size===valid44().length?[]:valid44());lead=[...picks][0]??-1;paintPicks();return}
 base44_bulk43(k,a)
 if(!selectMode)return
 if(['up','down','drop'].includes(k))pulse44(q('#body .sel43'))
}
// Classify the press once. Crossing a blank area later in a text drag must
// never turn a text range into a component selection.
function blankStart44(e,t,u,edge){
 const area=$('body'),mode=pickMode43(p)
 if(mode==='button'||!doc.body||e.altKey||e.shiftKey||isMDPreview||e.pointerType==='touch')return
 if(edge)return 'edge'
 if(mode!=='blank')return
 const box=area.getBoundingClientRect()
 if(e.clientY<box.top)return
 if(!u){
  if(t===area||t===$('tail'))return 'blank'
  if(t===$('sheet')||t===$('paper'))return 'blank'
  return
 }
 if(!doc.rich||!u.classList.contains('rtRow')||t.closest('.bullet43'))return
 const z=parts43[+u.dataset.unit]
 if(!available44(z))return 'empty'
 if(e.ctrlKey||e.metaKey)return 'toggle'
 const el=t.closest('.rt43')
 if(!el||!z.s)return
 const range=document.createRange()
 range.selectNodeContents(el)
 let end=-Infinity
 for(const rect of range.getClientRects()){
  if(rect.top<=e.clientY&&rect.bottom>=e.clientY)end=Math.max(end,rect.right)
 }
 if(Number.isFinite(end)&&e.clientX>end+3)return 'hold'
}
function pickDown44(e,t,u,edge){
 if(!t.closest('#paper')||t.closest('#mdTools,#meta,.line,button,input,select,textarea,#tasks,#pictureSummary,.cm-editor'))return
 if(!selectMode&&(t.closest('.grid43,figure,.rule43')||e.isPrimary===false))return
 // A scrollbar and the manual height grip belong to the viewport.
 if(t===$('paper')||t===$('body')){
  const box=t.getBoundingClientRect()
  if(e.clientX>=box.left+t.clientLeft+t.clientWidth||e.clientY>=box.top+t.clientTop+t.clientHeight||
   t.classList.contains('manual')&&e.clientX>box.right-18&&e.clientY>box.bottom-18)return
 }
 const mode=selectMode?'active':blankStart44(e,t,u,edge)
 if(!mode)return
 if(mode!=='hold'&&mode!=='empty'){e.preventDefault();e.stopImmediatePropagation()}
 const mod=e.shiftKey||e.ctrlKey||e.metaKey
 if(u&&!available44(parts43[+u.dataset.unit]))u=null
 let before=mod?[...picks]:[],i=u?+u.dataset.unit:-1
 if(u&&picks.has(i)&&!mod){
  let valid=qa('#body>[data-unit]'),selected=valid.filter(el=>el.classList.contains('sel43'))
  return startDrag44(e,valid,i,()=>['已選 '+selected.length+' 項',parts43[i].kind==='img'?photoName(att(parts43[i].file)):parts43[i].s],(_,to)=>bulk43('drop',to),$('paper'),selected,()=>pickClick44(e,u))
 }
 pickRange44(e,u,before,mode)
}
// Canvas selection uses drawBox. Document selection has a scrolling coordinate
// space, which can itself be nested inside the paper when height is manual.
function pickRange44(e,u,before,mode='active'){
 cancelDrag44?.()
 const owner=doc, paper=$('paper'),original=new Set(picks),initialLead=lead,wasSelecting=selectMode
 const box=document.createElement('div'),listeners=new AbortController()
 box.className='marquee43'
 const pos=()=>{const node=$('body'),r=node.getBoundingClientRect();return {x:r.left-node.scrollLeft,y:r.top-node.scrollTop}}
 const origin=pos(),anchor={x:e.clientX-origin.x,y:e.clientY-origin.y}
 // A vertical sweep entirely in a side margin still selects adjacent rows.
 if(mode==='edge')anchor.x=clamp(anchor.x,1,$('body').clientWidth-1)
 const source=$('body'),version=doc.rev,preview=doc.rich&&!wasSelecting
 let last=e,frame=0,started=false,closed=false,body,marked=new Set(),units
 let ready=mode!=='hold'
 const hold=ready?null:setTimeout(()=>{
  if(!valid())return finish()
  ready=true;paper.classList.add('pickReady44')
 },350)
 function enter(ids){
  const top=paper.scrollTop,inner=$('body').scrollTop
  setSelect(true,ids)
  paper.scrollTop=top;$('body').scrollTop=inner
 }
 function valid(){
  const expectedMode=wasSelecting||(started&&!preview)
  return doc===owner&&doc.rev===version&&$('veil').hidden&&surface==='draft'&&
   (started?body:source)===$('body')&&selectMode===expectedMode
 }
 function draw(){
  if(!started||closed)return
  if(!valid())return finish()
  const p=pos(),a=paper.getBoundingClientRect(),b=body.getBoundingClientRect()
  const left=Math.min(p.x+anchor.x,last.clientX),right=Math.max(p.x+anchor.x,last.clientX)
  const top=Math.min(p.y+anchor.y,last.clientY),bottom=Math.max(p.y+anchor.y,last.clientY)
  const x=Math.max(a.left,left),y=Math.max(a.top,b.top,top)
  Object.assign(box.style,{left:x+'px',top:y+'px',width:Math.max(0,Math.min(right,a.right)-x)+'px',height:Math.max(0,Math.min(bottom,a.bottom,b.bottom)-y)+'px'})
  const next=new Set(before)
  for(const node of units){
   const i=Number(node.dataset.unit)
   if(!available44(parts43[i]))continue
   const r=node.getBoundingClientRect()
   if(r.right>=left&&r.left<=right&&r.bottom>=top&&r.top<=bottom)next.add(i)
  }
  if(preview){
   // Keep original glyph positions, blank lines, scroll offsets and toolbar
   // height until release. Never mutate the rich document to preview a range.
   for(const i of marked)if(!next.has(i))units[i]?.classList.remove('sel43')
   for(const i of next)if(!marked.has(i))units[i]?.classList.add('sel43')
   marked=next
  }else if(next.size!==picks.size||[...next].some(i=>!picks.has(i))){picks=next;paintPicks()}
 }
 function schedule(){if(!frame&&started&&!closed)frame=requestAnimationFrame(tick)}
 function tick(){
  frame=0
  if(closed||body!==$('body'))return finish()
  const inner=body.classList.contains('manual')&&body.scrollHeight>body.clientHeight
  const a=paper.getBoundingClientRect(),b=inner?body.getBoundingClientRect():a
  const gap=Math.min(36,Math.min(a.height,b.height)/4)
  const y=last.clientY,dy=y<Math.max(a.top,b.top)+gap?-10:y>Math.min(a.bottom,b.bottom)-gap?10:0
  if(dy)for(const el of inner?[body,paper]:[paper]){
   let prev=el.scrollTop;el.scrollTop+=dy
   if(prev!==el.scrollTop){schedule();break}
  }
  draw()
 }
 function move(ev){
  if(ev.pointerId!==e.pointerId||closed)return
  if(!started){
   if(Math.hypot(e.clientX-ev.clientX,e.clientY-ev.clientY)<5)return
   if(!ready||!valid()||mode==='toggle')return finish()
   if(!selectMode&&!preview)enter([])
   started=true;body=$('body')
   units=qa('#body>[data-unit]')
   if(preview){
    floatM?.remove()
    getSelection().removeAllRanges()
    body.classList.add('picking44')
   }
   document.body.append(box)
   try{paper.setPointerCapture(e.pointerId)}catch{}
  }
  last=ev
  if(!preview)draw()
  schedule()
 }
 function finish(ev){
  if(closed||ev?.pointerId!=null&&ev.pointerId!==e.pointerId)return
  if(ev?.type==='keydown'){
   if(ev.key!=='Escape')return
   ev.preventDefault();ev.stopImmediatePropagation()
  }
  // A very quick drag can be released before Chromium delivers a move.
  if(ev?.type==='pointerup'&&!started){
   move(ev)
   if(closed)return
  }
  if(ev?.type==='pointerup'&&started&&body===$('body')){last=ev;draw();if(closed)return}
  closed=true;listeners.abort();clearTimeout(hold);cancelAnimationFrame(frame);box.remove();cancelDrag44=null
  paper.classList.remove('pickReady44')
  if(preview&&started){
   body.classList.remove('picking44')
   for(const i of marked)units[i]?.classList.remove('sel43')
  }
  if(paper.hasPointerCapture?.(e.pointerId))paper.releasePointerCapture(e.pointerId)
  if(!valid())return
  if(started)suppressClick()
  if(ev?.type==='pointerup'){
   if(!started&&mode==='toggle'){suppressClick();enter([+u.dataset.unit]);return}
   if(started&&preview){if(marked.size)enter([...marked]);return}
   if(started)lead=[...picks].at(-1)??-1
   else if(selectMode)pickClick44(e,u)
  }else if(started&&selectMode){
   if(!wasSelecting)setSelect(false)
   else{picks=original;lead=initialLead;paintPicks()}
  }
 }
 const opts={capture:true,signal:listeners.signal}
 cancelDrag44=finish
 window.addEventListener('pointermove',move,opts)
 paper.addEventListener('scroll',draw,opts)
 paper.addEventListener('selectstart',ev=>{if(started)ev.preventDefault()},opts)
 paper.addEventListener('lostpointercapture',finish,opts)
 for(const key of ['pointerup','pointercancel','keydown'])window.addEventListener(key,finish,opts)
 window.addEventListener('blur',finish,{signal:listeners.signal})
}
function pickClick44(e,u){
 suppressClick()
 if(!u){if(!e.shiftKey&&!e.ctrlKey&&!e.metaKey)setSelect(false);return}
 let i=+u.dataset.unit,z=parts43[i]
 if(e.shiftKey||e.ctrlKey||e.metaKey||!picks.size)return multiPick(e,i)
 if(z.kind==='para'||z.kind==='pre'){
 let pos=document.caretPositionFromPoint?.(e.clientX,e.clientY),at=0
 if(pos&&u.contains(pos.offsetNode)){let r=document.createRange();r.selectNodeContents(q('.rt43',u)||u);r.setEnd(pos.offsetNode,pos.offset);at=r.toString().length}
 let off=z.from+Math.min(at,z.s.length);setSelect(false);locate(off);return
 }
 picks=new Set([i]);lead=i;paintPicks()
}
const shuffle44=(list,from,to)=>{if(to>=0&&to<list.length)list.splice(to,0,...list.splice(from,1))}
const handle44=t=>'<button type="button" class="btn grip44" aria-label="拖曳排序 '+E(t)+'" title="拖曳排序，或按 Alt ＋ 上下方向鍵">'+I('GripVertical',15)+'</button>'
function pulse44(el){if(!el)return;el.scrollIntoView({block:'nearest'});el.classList.add('arrived44');setTimeout(()=>el.classList.remove('arrived44'),720)}
function drag44(el,get,i,label,drop,scroll){
 if(!el)return
 el.draggable=false;el.tabIndex=0;el.setAttribute('aria-keyshortcuts','Alt+ArrowUp Alt+ArrowDown')
 el.onkeydown=e=>{if(!e.altKey||!['ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();e.stopPropagation();let n=i+(e.key==='ArrowUp'?-1:1);if(n>=0&&n<get().length){drop(i,n);let x=get()[n];pulse44(x);(q('.grip44,.dragitem',x)||x).focus({preventScroll:true})}}
 el.onpointerdown=e=>{if(e.button||e.ctrlKey||e.shiftKey)return;e.preventDefault();e.stopPropagation();startDrag44(e,get(),i,label,drop,scroll)}
}
function startDrag44(e,all,from,label,drop,scroll,chosen=[all[from]],short=null){
 cancelDrag44?.();let ghost,bar,idx=-1,rest=all.filter(z=>!chosen.includes(z)),last,ani=0
 const track=ev=>{
 last=ev
 if(!ghost&&Math.hypot(ev.clientX-e.clientX,ev.clientY-e.clientY)<5)return
 if(!ghost){
 let [key,value]=label()
 ghost=document.createElement('div');ghost.className='dragGhost44';bar=document.createElement('div');bar.className='aim44'
 ghost.innerHTML=I('GripVertical',15)+tag(key,0)+'<span class="ellipsis grow">'+E(value||'未命名項目')+'</span><small></small>'
 document.body.append(ghost,bar);document.body.classList.add('sorting44');chosen.forEach(n=>n?.classList.add('source44'));ani=requestAnimationFrame(tick)
 }
 let x=ev.clientX,y=ev.clientY,top=scroll.getBoundingClientRect()
 idx=rest.findIndex(row=>{let r=row.getBoundingClientRect();return y<r.top+r.height/2})
 if(idx<0)idx=rest.length
 let r=(rest[idx]||rest.at(-1)||chosen[0]).getBoundingClientRect(),at=rest[idx]?r.top:r.bottom
 Object.assign(bar.style,{left:r.left+'px',top:clamp(at-1,top.top,top.bottom-2)+'px',width:r.width+'px'})
 Object.assign(ghost.style,{left:clamp(x+16,8,innerWidth-ghost.offsetWidth-9)+'px',top:(y+76<innerHeight?y+18:y-66)+'px'})
 q('small',ghost).textContent='第 '+(idx+1)+' 位'
 }
 function tick(){if(!ghost)return;let r=scroll.getBoundingClientRect(),y=last.clientY,dy=y<r.top+36?-9:y>r.bottom-36?9:0
 if(dy){scroll.scrollTop+=dy;track(last)}
 ani=requestAnimationFrame(tick)}
 function done(ev){
 if(ev?.type==='keydown'&&ev.key!=='Escape')return
 if(ev?.type==='keydown'){ev.preventDefault();ev.stopImmediatePropagation()}
 let moved=!!ghost;cancelAnimationFrame(ani)
 chosen.forEach(x=>x?.classList.remove('source44'));ghost?.remove();bar?.remove();ghost=null;document.body.classList.remove('sorting44')
 for(let k of ['pointerup','pointercancel','keydown','blur'])window.removeEventListener(k,done,true)
 window.removeEventListener('pointermove',track,true);cancelDrag44=null
 if(ev?.type==='pointerup'){if(moved){suppressClick();if(rest.length)drop(from,idx)}else short?.()}
 }
 cancelDrag44=done
 window.addEventListener('pointermove',track,true)
 for(let k of ['pointerup','pointercancel','keydown','blur'])window.addEventListener(k,done,true)
}
function tasks(){
 base44_tasks()
 qa('#tasks .dragitem').forEach((el,i)=>{
 let r=doc.items[i];el.setAttribute('role','button');el.setAttribute('aria-label','移動項目 '+(i+1));el.title='拖曳排序，或按 Alt ＋ 上下方向鍵'
 drag44(el,()=>qa('#tasks .task'),i,()=>[doc.type==='timeline'?r.date||'未排期':states[r.status]||'待處理',r.name],(i,j)=>{reorder(i,j);pulse44(qa('#tasks .task')[j]);if(i!==j)toast('已移到第 '+(j+1)+' 位','Check',B('undo','Undo2','復原','tiny'))},$('paper'))
 })
}
function artRefresh(){
 base44_artRefresh();canvasControls45()
 if(!$('layers'))return
 let rows=()=>qa('#layers [data-a^="artPick:"]')
 rows().forEach((x,i)=>{
 x.title='拖曳調整圖層，按 Alt ＋ 上下方向鍵移動'
 drag44(x,rows,i,()=>['圖層',x.textContent],(from,to)=>{let a=boardState.items;if(from===to)return;snapshotArt();shuffle44(a,a.length-1-from,a.length-1-to);artMany.clear();artPick=a.length-1-to;artRefresh();pulse44(rows()[to])},$('layers'))
 })
}
function chosenParts44(){
 let all=readParts()
 return all.flatMap((z,i)=>(selectMode?picks.has(i):activeImg&&z.rid===activeImg)&&available44(z)?[{...z,ix:i}]:[])
}
function take44(){
 let rows=chosenParts44()
 if(!rows.length)return openBoard()
 let only=rows.length===1&&rows[0].file&&att(rows[0].file),boards=imgs().filter(f=>f.board&&!rows.some(z=>z.file===f.id))
 if(only?.board)return openBoard(only)
 if(rows.length>32)return toast('一次最多建立 32 個圖層。','Info')
 let withTable=rows.some(z=>z.kind==='table'),mix=rows.some(z=>z.kind!=='img')
 if(withTable||boards.length||mix){
 dialog('建立自由畫布','<div class="stack">'+hint('已選取 '+rows.length+' 個元件。每張圖片與每段文字會成為可移動的圖層，原稿及附件都會保留。')+F('加入位置',S('boardTo44',{'new':'新增畫布',...Object.fromEntries(boards.map(f=>[f.id,photoName(f)]))},'new'))+(withTable?C('cells44','將表格轉為圖片圖層，原表格保留可編輯',true):'')+(mix?C('words44','包含文字與分隔線',true):'')+'</div>',cancel()+primary('takeApply44','開啟畫布','PanelsTopLeft'),480,'PanelsTopLeft')
 return
 }
 return import44(rows)
}
function cellImage44(z){
 let rows=unpackGrid(z).rows,c=document.createElement('canvas'),g=c.getContext('2d'),count=rows[0].length
 c.width=Math.min(2800,count*272);c.height=Math.min(3100,rows.length*64)
 g.font='23px "Microsoft JhengHei",sans-serif';g.textBaseline='middle'
 let w=c.width/count,h=c.height/rows.length
 rows.forEach((r,i)=>r.forEach((s,j)=>{g.fillStyle=i?'#ffffff':'#edf0fa';g.fillRect(j*w,i*h,w,h);g.strokeStyle='#cfd5e4';g.strokeRect(j*w,i*h,w,h);g.fillStyle='#24304a';g.fillText(s,j*w+14,i*h+h/2,w-28)}))
 let src=c.toDataURL('image/png');boardMedia[src]=c;return src
}
function import44(rows,target=null){
 if(scene)return importLayers44(rows,target)
 return runNative(()=>importLayers44(rows,target))
}
async function importLayers44(rows,target){
 if(!scene&&rows.some(z=>!z.file&&z.kind==='para'&&z.s.length>10000))return toast('單一文字圖層上限為 10,000 字。','Info')
 if(!rows.length)return toast('請選取要加入的圖層。','Info')
 let prior=target?.board?.items.length||0
 if(prior+rows.length>32)return toast('這幅畫布最多可放 32 個圖層。','Info')
 let layers=[],origin=doc,ctx=scene
 for(let z of rows){
 if(z.kind==='table'||z.file){
 let src=z.file?att(z.file)?.src:cellImage44(z)
 if(!scene){
  const data=z.file?(await api.inspect(origin.id,versionOf(origin),origin.files.indexOf(att(z.file)),'inline')).data:src
  const media=await loadImage(data),c=document.createElement('canvas'),scale=Math.min(1,1500/media.naturalWidth,840/media.naturalHeight)
  c.width=Math.max(1,Math.round(media.naturalWidth*scale));c.height=Math.max(1,Math.round(media.naturalHeight*scale))
  c.getContext('2d').drawImage(media,0,0,c.width,c.height)
  if(!z.file)delete boardMedia[src]
  src=c.toDataURL('image/webp',.9);boardMedia[src]=c
 }
 if(!src)return toast('此圖片無法讀取，已保留原稿。','Info')
 if(!boardMedia[src]){try{boardMedia[src]=await loadImage(pics[src]||src)}catch{return toast('無法讀取此圖片，已保留原稿。','Info')}}
 if(doc!==origin||scene!==ctx)return
 layers.push({kind:'image',src,name:z.file?photoName(att(z.file)):'表格快照',color:'#ffffff',rot:0})
 }else if(z.kind==='rule')layers.push({kind:'box',color:'#7866ba',name:'分隔線',rot:0,rule:true})
 else layers.push({kind:'text',text:z.s,rot:0,color:'#253952',size:25})
 }
 if($('boardTo44'))closeDialog()
 resetLocal();render(true);openBoard(target)
 if(target)snapshotArt()
 canvas44={rows,prior}
 boardState.items.push(...layers);artPick=prior;arrangeArt44('auto',false)
 q('#dc .artbar').insertAdjacentHTML('afterbegin',B('place44','LayoutGrid','排列'+I('ChevronDown',12),'sm on','自動排列所選圖層')+sep)
 let n=rows.filter(z=>z.file).length
 if(!target){
 html('df','<small class="grow">原附件保留。可復原正文變更。</small>'+S('out44',{add:'插入新畫布',...(n?{replace:'取代所選圖片引用 · '+n+' 張'}:{}),png:'另存 PNG'},'add','aria-label="完成方式"')+cancel()+primary('artApply','插入正文','Check'))
 $('out44').onchange=()=>{q('#df .primary').textContent=({png:'另存 PNG',replace:'取代圖片引用',add:'插入正文'})[val('out44')]}
 }
}
function arrangeArt44(mode,snap=true){
 let a=boardState.items;if(!a.length)return
 if(snap)snapshotArt()
 let from=snap?0:canvas44.prior,arr=a.slice(from),n=arr.length
 let wide=arr.filter(o=>o.kind==='image'&&boardMedia[o.src]?.width>boardMedia[o.src]?.height*2).length
 let cols=mode==='row'?n:mode==='column'?1:mode==='grid'?Math.ceil(Math.sqrt(n)):n===2&&wide===2?1:Math.ceil(Math.sqrt(n*1.08))
 cols=clamp(cols,Math.ceil(n/10),Math.min(n,10))
 let rows=Math.ceil(n/cols),cw=964/cols,ch=(from?280:524)/rows
 arr.forEach((o,j)=>{
 let x=j%cols,y=Math.floor(j/cols),w=cw-15,h=ch-13
 if(o.kind==='image'){let im=boardMedia[o.src],f=Math.min((w-16)/im.width,(h-16)/im.height);w=im.width*f+16;h=im.height*f+16}
 else if(o.rule)h=10
 else if(o.text){o.size=clamp(Math.floor(Math.sqrt(w*h/(o.text.length+3))*.69),12,30);h=Math.min(h,(Math.ceil(o.text.length*o.size/(w-10))+1)*o.size*1.4)}
 Object.assign(o,{x:18+x*cw+(cw-w)/2,y:18+(from?240:0)+y*ch+(ch-h)/2,w,h});artFit(o)
 })
 artRefresh()
}
function select44(k,v,a,f){
 if(k==='take44'||(k==='board'&&chosenParts44().length)){take44();return true}
 if(k==='takeApply44'){
 let list=chosenParts44().filter(z=>z.file||((z.kind==='table')?checked('cells44'):checked('words44')))
 import44(list,att(val('boardTo44')));return true
 }
 if(k==='place44'){menu(a,'排列所有圖層',[['artPlace44:auto','LayoutGrid','智慧排列'],['artPlace44:row','Columns2','水平排列'],['artPlace44:column','Rows2','垂直排列'],['artPlace44:grid','Grid2x2','網格排列']]);return true}
 if(k==='artPlace44'){arrangeArt44(v);return true}
 if(k==='artApply'&&canvas44&&!artId&&$('out44')){
 if(!boardState.items.length){toast('請先加入一個圖層。','Info');return true}
 if(!scene){if(val('out44')==='png')exportCanvas();else applyCanvas();return true}
 if(val('out44')==='png'){toast('範例不會寫入檔案。');modeGuard=false;closeDialog();return true}
 if(doc.files.length>=48){toast('附件數量已達上限。','Info');return true}
 let {rows}=canvas44,replace=val('out44')==='replace',ids=rows.filter(z=>z.file).map(z=>z.ix)
 let pos=replace?ids[0]:rows.at(-1).ix+1,parts=readParts().filter((z,i)=>!replace||!ids.includes(i))
 let file=makeBoardFile(boardState,uniqueName('自由畫布.png',doc.files))
 parts.splice(pos,0,{kind:'img',s:marker(file.id),file:file.id,view:{w:0,align:'center',solo:true}})
 let o={};writeParts(o,parts)
 if(lim(o.body)){toast('已超過字數上限，原稿仍保留。','Info');return true}
 closeDialog();edit(d=>{Object.assign(d,o);d.files.push(file)});jump42(q('#body [data-pic="'+file.id+'"]'));toast(replace?'已取代圖片引用，原附件仍保留。':'已插入自由畫布','Check',B('undo','Undo2','復原','tiny'));canvas44=null;return true
 }
 return false
}
