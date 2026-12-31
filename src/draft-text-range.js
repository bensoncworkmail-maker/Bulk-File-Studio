'use strict';

// The document is one Chromium editing host. Content is still saved as the
// original ordered paragraph, picture and table records. DOM ranges never
// become persisted HTML. All offsets below use UTF-16, like the draft model.
const draftText=(()=>{
 let host,events,ime
 const rowFor=n=>(n?.nodeType===1?n:n?.parentElement)?.closest('.rt43')
 const index=el=>Number(el.parentElement.dataset.unit)
 const editor=i=>host?.children[i]?.querySelector('.rt43')
 const editable=z=>z?.kind==='para'||z?.kind==='pre'
 function point(el,n){
  const walk=document.createTreeWalker(el,NodeFilter.SHOW_TEXT)
  for(let node=walk.nextNode();node;node=walk.nextNode()){
   if(n<=node.length)return [node,Math.max(0,n)]
   n-=node.length
  }
  return [el,el.childNodes.length]
 }
 function endpoint(node,offset,end){
  if(!host||!host.contains(node))return
  const el=rowFor(node)
  if(el){
   const r=document.createRange()
   r.selectNodeContents(el);r.setEnd(node,offset)
   return {i:index(el),n:r.toString().length}
  }
  // Chromium may put a selection endpoint on the row or the document.
  const row=(node.nodeType===1?node:node.parentElement)?.closest('[data-unit]')
  if(row?.classList.contains('rtRow')){
   const i=+row.dataset.unit
   return {i,n:node===row&&offset===row.childNodes.length?parts43[i].s.length:0}
  }
  if(node!==host)return
  for(let i=end?offset-1:offset;i>=0&&i<parts43.length;i+=end?-1:1)
   if(editable(parts43[i]))return {i,n:end?parts43[i].s.length:0}
 }
 function describe(r){
  if(!host?.isConnected||!r||selectMode||!doc?.rich)return
  const start=endpoint(r.startContainer,r.startOffset,false)
  const end=r.collapsed?start:endpoint(r.endContainer,r.endOffset,true)
  if(!start||!end||start.i>end.i)return
  const rows=[]
  for(let i=start.i;i<=end.i;i++){
   const z=parts43[i]
   if(!editable(z))continue
   const a=i===start.i?start.n:0,b=i===end.i?end.n:z.s.length
   if(b<a||b>z.s.length)return
   rows.push({i,z,a,b})
  }
  return {start,end,rows,owner:host,version:doc.rev,get text(){return rows.map(({z,a,b})=>z.s.slice(a,b)).join('\n')}}
 }
 function current(){
  const s=getSelection()
  return s.rangeCount?describe(s.getRangeAt(0)):null
 }
 function focus(el){(host?.contains(el)&&el.matches('.rt43')?host:el).focus({preventScroll:true})}
 function select(a,b=a,back=false){
  const x=editor(a.i),y=editor(b.i)
  if(!x||!y)return
  focus(x)
  const l=point(x,a.n),r=point(y,b.n),s=getSelection()
  if(back)s.setBaseAndExtent(...r,...l)
  else s.setBaseAndExtent(...l,...r)
  cursor=parts43[a.i].from+a.n
  syncControls(parts43[a.i]);rememberRange()
 }
 function all(){
  const i=parts43.findIndex(editable),j=parts43.findLastIndex(editable)
  if(i>=0)select({i,n:0},{i:j,n:parts43[j].s.length})
 }
 // Trim a detached copy, retaining styling that began before the selection.
 function slice(i,a,b){
  const el=document.createElement('div')
  if(b<=a)return el
  const source=editor(i)
  for(const child of source.childNodes)el.append(child.cloneNode(true))
  const r=document.createRange()
  r.selectNodeContents(el);r.setStart(...point(el,b));r.deleteContents()
  r.selectNodeContents(el);r.setEnd(...point(el,a));r.deleteContents()
  for(const n of [...el.querySelectorAll('*')].reverse())if(!n.textContent)n.remove()
  return el
 }
 function compose(z,...pieces){
  const root=document.createElement('div')
  for(const part of pieces){
   if(typeof part==='string')root.append(part)
   else root.append(...Array.from(part.childNodes))
  }
  const mark={...z.mark}
  delete mark.html
  if(root.childElementCount)mark.html=cleanRT(root)
  return {...z,s:root.textContent,mark}
 }
 function commit(list,after){
  const inner=host.scrollTop
  if(!applyParts(list))return false
  if(host)host.scrollTop=inner
  after()
  return true
 }
 function valid(d){return !!d&&d.owner===host&&host?.isConnected&&d.version===doc.rev&&!selectMode}
 function replace(d,text){
  if(!valid(d))return
  const {start:a,end:b}=d,first=parts43[a.i],last=parts43[b.i]
  const raw=text.replace(/\r\n?/g,'\n')
  // Cheap lower bound before building DOM nodes. applyParts checks the final
  // document with lim(), including retained paragraphs and image references.
  if(p.limit&&raw.length>Math.max(p.limit,doc.body.length))return toast('操作會超過字數上限，已保留原稿。','Info')
  const lines=raw.split('\n'),kept=parts43.slice(a.i+1,b.i).filter(z=>!editable(z))
  const head=slice(a.i,0,a.n),tail=slice(b.i,b.n,last.s.length)
  const added=lines.map((s,k)=>{
   const base=k===0?first:{kind:'para',mark:k===lines.length-1&&first!==last?last.mark:
    {block:['li','task','num','pre'].includes(first.mark?.block)?first.mark.block:'p'}}
   return compose(base,...(k?[]:[head]),s,...(k===lines.length-1&&!kept.length?[tail]:[]))
  })
  const caret={i:a.i+added.length-1,n:lines.at(-1).length+(lines.length===1?a.n:0)}
  if(kept.length)added.push(...kept,compose(last,tail))
  const out=parts43.slice(0,a.i).concat(added,parts43.slice(b.i+1))
  commit(out,()=>{
   const n=out[caret.i].from+caret.n
   if(editor(caret.i)&&parts43[caret.i].from===out[caret.i].from)select(caret)
   else locate(n)
  })
 }
 const properties={size43:'fontSize',weight43:'fontWeight',face43:'fontFamily',fore:'color',mark:'backgroundColor'}
 const tags={bold:'b',italic:'i',underline:'u',strikeThrough:'s'}
 const selectors={b:'b,strong',i:'i,em',u:'u',s:'s,strike'}
 const decorations={u:'underline',s:'line-through'}
 function marked(node,root,tag){
  for(let el=node.parentElement;el&&el!==root;el=el.parentElement){
   const css=el.style
   if(tag==='b'&&css.fontWeight)return /^(bold|bolder)$/.test(css.fontWeight)||Number(css.fontWeight)>=600
   if(tag==='i'&&css.fontStyle)return /^(italic|oblique)/.test(css.fontStyle)
   if(decorations[tag]&&css.textDecorationLine.split(' ').includes(decorations[tag]))return true
   if(el.matches(selectors[tag]))return true
  }
  return false
 }
 function fullyMarked(el,tag){
  // Range.deleteContents may leave empty text nodes beside the selected runs.
  const walk=document.createTreeWalker(el,NodeFilter.SHOW_TEXT)
  for(let t=walk.nextNode();t;t=walk.nextNode())
   if(t.length&&!marked(t,el,tag))return false
  return true
 }
 function applyStyle(mid,k,v,tag,remove){
  if(k==='removeFormat'){mid.textContent=mid.textContent;return}
  const prop=properties[k]||({b:'fontWeight',i:'fontStyle'})[tag]
  for(const child of mid.querySelectorAll(tag?selectors[tag]+',[style]':'[style]')){
   // Strip only the property being toggled. A pasted span can contain
   // underline and strike together, colours, and a link title.
   const unwrap=tag&&child.matches(selectors[tag])
   if(prop)child.style[prop]=''
   if(decorations[tag]){
    const lines=child.style.textDecorationLine.split(' ')
    if(lines.includes(decorations[tag])){
     const rest=lines.filter(line=>line!==decorations[tag]).join(' ')
     child.style.textDecorationLine=rest||'none'
     if(!rest)child.style.textDecoration=''
    }
   }
   if(child.style.cssText||child.title){
    if(!unwrap)continue
    const span=document.createElement('span')
    span.style.cssText=child.style.cssText
    if(child.title)span.title=child.title
    span.append(...child.childNodes);child.replaceWith(span)
   }else if(unwrap||child.tagName==='SPAN')child.replaceWith(...child.childNodes)
  }
  if(remove)return
  const wrap=document.createElement(tag||'span')
  if(prop&&!tag)wrap.style[prop]=k==='size43'?v+'px':k==='face43'?fontCSS[v]:v
  wrap.append(...mid.childNodes);mid.append(wrap)
 }
 function format(k,v,r){
  if(!r||r.collapsed||!host||!host.contains(r.startContainer))return false
  const d=describe(r)
  if(!d||d.start.i===d.end.i)return false
  const block=['pa','block43','quote','task','num','li','pre'].includes(k)
  if(k==='link'){toast('請選取單一段落中的文字來建立連結。','Info');return true}
  if(!block&&!tags[k]&&k!=='removeFormat'&&!(properties[k]&&v))return false
  const list=parts43.slice(),s=getSelection()
  const back=s.anchorNode===r.endContainer&&s.anchorOffset===r.endOffset
  let part=0
  const segments=block?[]:d.rows.filter(({a,b})=>a<b).map(({i,a,b})=>slice(i,a,b))
  const tag=tags[k]
  const remove=tag&&segments.every(el=>fullyMarked(el,tag))
  for(const {i,z,a,b} of d.rows){
   if(block){
    if(i===d.end.i&&b===0)continue
    const m={...z.mark}
    if(k==='pa'){
     if(['in','out'].includes(v))m.indent=clamp((m.indent||0)+(v==='in'?1:-1),0,6)
     else if(+v)m.line=+v
     else m.align=v
    }else{const type=k==='block43'?v:k;m.block=m.block===type?'p':type}
    list[i]={...z,mark:m}
   }else if(a<b){
    const mid=segments[part++]
    applyStyle(mid,k,v,tag,remove)
    list[i]=compose(z,slice(i,0,a),mid,slice(i,b,z.s.length))
    if(k==='removeFormat'&&a===0&&b===z.s.length)list[i].mark={}
   }
  }
  commit(list,()=>select(d.start,d.end,back))
  return true
 }
 function markup(d){
  const root=document.createElement('div')
  for(const {i,a,b} of d.rows){
   const line=slice(i,a,b)
   line.style.whiteSpace='pre-wrap'
   if(!line.textContent)line.append(document.createElement('br'))
   root.append(line)
  }
  return root.innerHTML
 }
 async function context(op,d){
  try{
   if(op==='cut'||op==='copy'){
    if(navigator.clipboard.write&&window.ClipboardItem)
     await navigator.clipboard.write([new ClipboardItem({'text/plain':new Blob([d.text],{type:'text/plain'}),'text/html':new Blob([markup(d)],{type:'text/html'})})])
    else await navigator.clipboard.writeText(d.text)
    if(op==='cut')replace(d,'')
   }else if(op==='paste'||op==='pastePlain')replace(d,await navigator.clipboard.readText())
  }catch{toast('無法存取剪貼簿，請使用鍵盤快捷鍵。','Info')}
 }
 function detach(){
  events?.abort();ime=null
  if(host){
   for(const k of ['contenteditable','role','aria-multiline','aria-label','data-text-spacing'])host.removeAttribute(k)
   host=null
  }
 }
 function attach(node){
  host=node;events=new AbortController()
  host.contentEditable='true';host.setAttribute('role','textbox')
  host.setAttribute('aria-multiline','true');host.setAttribute('aria-label','草稿正文')
  host.dataset.textSpacing=p.spacing43||'normal'
  for(const row of host.children){
   if(!row.classList.contains('rtRow')){row.contentEditable='false';continue}
   const el=row.querySelector('.rt43')
   el.removeAttribute('contenteditable');el.removeAttribute('role')
   const bullet=row.querySelector('.bullet43')
   if(bullet)bullet.contentEditable='false'
  }
  const on=(type,fn)=>host.addEventListener(type,e=>{
   if(!e.defaultPrevented&&(e.target===node||rowFor(e.target)))fn(e)
  },{signal:events.signal})
  const stop=e=>{e.preventDefault();e.stopPropagation()}
  const active=()=>rowFor(getSelection().focusNode)
  // At fractional DPI a press close to the current caret can move it with
  // the mouse instead of extending the selection. Only recover a collapsed
  // drag between two text rows. Leave all normal native ranges untouched.
  let press
  const clearPress=()=>{press=null}
  const opts={signal:events.signal}
  for(const type of ['blur','dragstart','pointercancel','keydown'])node.addEventListener(type,clearPress,opts)
  window.addEventListener('blur',clearPress,opts)
  on('pointerdown',e=>{
   clearPress()
   const row=rowFor(e.target)
   if(!row||ime||e.button||e.pointerType!=='mouse'||cancelDrag44||e.shiftKey||e.ctrlKey||e.metaKey||e.altKey)return
   const hit=document.caretPositionFromPoint?.(e.clientX,e.clientY)
   if(hit&&row.contains(hit.offsetNode))press={row,hit,id:e.pointerId,version:doc.rev}
  })
  on('pointerup',e=>{
   const a=press;clearPress()
   if(!a||e.button||a.id!==e.pointerId||a.version!==doc.rev||ime||selectMode||document.activeElement!==host)return
   const s=getSelection(),end=rowFor(e.target)
   if(!s.isCollapsed||!end||a.row===end||end!==active()||!host.contains(a.hit.offsetNode))return
   s.setBaseAndExtent(a.hit.offsetNode,a.hit.offset,s.focusNode,s.focusOffset)
  })
  on('focus',()=>{active()?.onfocus?.()})
  on('keyup',()=>{if(!ime)active()?.onkeyup?.()})
  on('mouseup',e=>{if(e.target===node)active()?.onmouseup?.()})
  on('keydown',e=>{
   if(ime||e.isComposing||e.keyCode===229)return
   const cmd=e.ctrlKey||e.metaKey,k=e.key.toLowerCase(),d=current()
   if(cmd&&k==='a'){stop(e);all();return}
   if(!d)return
   const {start:a,end:b}=d
   if(k==='escape'&&!getSelection().isCollapsed){stop(e);select(b);floatM?.remove();return}
   if(cmd&&['b','i','u'].includes(k)){
    stop(e);rememberRange();richCommand(({b:'bold',i:'italic',u:'underline'})[k]);return
   }
   if(k==='enter'&&!cmd){stop(e);replace(d,'\n');return}
   if(k==='delete'||k==='backspace'){
    if(a.i!==b.i){stop(e);replace(d,'');return}
    if(!getSelection().isCollapsed)return
    if(k==='backspace'&&!a.n||k==='delete'&&b.n===parts43[b.i].s.length){
     stop(e)
     const i=k==='backspace'?a.i-1:a.i
     if(editor(i)&&editor(i+1)){
      select({i,n:parts43[i].s.length},{i:i+1,n:0});replace(current(),'')
     }
    }
   }
  })
  on('paste',e=>{
   if(e.clipboardData?.files.length){e.preventDefault();return}
   const d=current()
   stop(e)
   const value=e.clipboardData?.getData('text/plain')
   if(d&&value)replace(d,value)
  })
  for(const type of ['copy','cut'])on(type,e=>{
   const d=current()
   if(!d||getSelection().isCollapsed||!e.clipboardData)return
   stop(e);e.clipboardData.setData('text/plain',d.text);e.clipboardData.setData('text/html',markup(d))
   if(type==='cut')replace(d,'')
  })
  on('compositionstart',()=>{
   const d=current()
   if(d&&d.start.i!==d.end.i){ime=d;select(d.start)}
  })
  on('compositionend',e=>{
   if(!ime)return
   const d=ime;ime=null
   if(!valid(d))return
   // Rebuild the provisional DOM from the original draft before one commit.
   const {start,end}=d
   bodyView();select(start,end)
   if(e.data)replace(current(),e.data)
  })
  on('beforeinput',e=>{
   if(ime||e.isComposing||!e.cancelable)return
   const d=current(),k=e.inputType
   if(k==='historyUndo'||k==='historyRedo'){stop(e);undo(k==='historyRedo');return}
   if(k==='insertFromDrop'||k==='deleteByDrag'){stop(e);return}
   if(!d){stop(e);return}
   if(k==='insertParagraph'||k==='insertLineBreak'){stop(e);replace(d,'\n');return}
   if(d.start.i===d.end.i){
    if(k.startsWith('delete')&&e.getTargetRanges){
     const range=e.getTargetRanges()[0]
     if(range&&(!editor(d.start.i)?.contains(range.startContainer)||!editor(d.start.i)?.contains(range.endContainer)))stop(e)
    }
    return
   }
   stop(e)
   if(k.startsWith('delete'))replace(d,'')
   else if(k.startsWith('insert')&&typeof e.data==='string')replace(d,e.data)
  })
  on('input',e=>{
   if(ime||e.target!==host)return
   const el=active()
   if(!el||host.children.length!==parts43.length||!host.contains(el)){
    bodyView();toast('無法確認編輯位置，已保留原稿。','Info');return
   }
   el.oninput()
  })
 }
 return {attach,detach,describe,focus,all,format,context}
})()
