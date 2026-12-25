'use strict';

function inlinePhoto(f,r){
 let s=prev_inlinePhoto(f,r)
 return p.image43==='open'||isMDPreview?s:s.replace('class="imagefull" data-a="preview:'+f.id+'"','class="imagefull" data-a="choose43:'+r+'"')
}
function highlightPhoto(r){
 activeImg=r
 for(let el of figures()){
 el.classList.toggle('selected43',el.dataset.rid===r);q('.imagefull',el)?.setAttribute('aria-pressed',el.dataset.rid===r)
 }
}
function setSelect(on=true,ids=[]){
 resetLocal();selectMode=on;picks=new Set(ids);lead=ids.at(-1)??-1
 if(on){isMDPreview=false;hide('find')}
 render(true)
}
function paintPicks(){
 let b=$('body');if(!b||!selectMode)return
 for(let u of qa('[data-unit]',b)){let selected=picks.has(+u.dataset.unit);u.classList.toggle('sel43',selected);u.tabIndex=0;u.setAttribute('role','option');u.setAttribute('aria-selected',selected);u.querySelectorAll('button,input,textarea,[data-rc]').forEach(x=>x.tabIndex=-1)}
 const actions=[['up','ArrowUp','往前移動'],['down','ArrowDown','往後移動'],['copy','Copy','複製 Ctrl+C'],['dup','CopyPlus','建立副本 Ctrl+D'],['cut','Delete','剪下 Ctrl+X'],['paste','Clipboard','貼上 Ctrl+V'],['arrange','AlignLeft','對齊與排列'],['del','Trash2','從正文移除，保留附件']]
 let n=picks.size
 html('mdTools','<strong>'+(n?'已選取 '+n+' 項':'拖曳框選')+'</strong>'+B('bulk43:all','',n&&n===parts43.length?'取消全選':'全選','tiny')+sep+actions.map(([id,ic,t])=>B('bulk43:'+id,id==='paste'?'FileInput':ic,'','sm '+(id==='del'?'danger':''),t,(id==='paste'?!stash.length:!n)?'disabled':'')).join('')+'<span class="grow"></span>'+B('multi43','X','結束','sm'))
}
function bulk43(k,a){
 let ids=[...picks].sort((a,b)=>a-b),s=parts43.filter((z,i)=>picks.has(i)),out=parts43.filter((z,i)=>!picks.has(i)),at=ids[0]??out.length
 if(k==='all'){picks=new Set(ids.length===parts43.length?[]:parts43.map((_,i)=>i));paintPicks();return}
 if(k==='arrange')return menu(a,'套用至選取內容',[['bulk43:left','AlignLeft','靠左'],['bulk43:center','AlignCenter','置中'],['bulk43:right','AlignRight','靠右'],['bulk43:pair','Columns2','並排連續圖片'],['bulk43:fold','ChevronsDownUp','收合圖片'],['bulk43:unfold','UnfoldVertical','展開圖片']])
 if(['copy','cut'].includes(k)){stash=copy(s);if(k==='copy'){paintPicks();return toast('已複製 '+s.length+' 個元件，可在草稿內貼上。','Copy')}}
 if(!ids.length&&k!=='paste')return
 if(['up','down','drop'].includes(k)){at=k==='drop'?a:clamp(at+(k==='up'?-1:1),0,out.length);out.splice(at,0,...s)}
 else if(k==='dup'||k==='paste'){
 s=copy(k==='dup'?s:stash)
 if(s.some(z=>z.file&&!att(z.file)))return toast('此草稿沒有對應圖片，未貼上元件。','Info')
 out=parts43.slice();at=(ids.at(-1)??(out.length-1))+1;out.splice(at,0,...s)
 }else if(['del','cut'].includes(k)){s=[]}
 else{
 let group=uid()
 for(let z of s){
 if(z.kind==='img'){
 if(['fold','unfold'].includes(k))z.view.fold=k==='fold'
 else if(k==='pair')Object.assign(z.view,{w:48,even:2,group,x:null,solo:false})
 else Object.assign(z.view,{align:k,x:null,group:null,even:0,solo:true})
 }else if(['left','right','center'].includes(k)){
 if(z.kind==='table'){let data=unpackGrid(z);z.s=asPipe(data.rows,data.rows[0].map(()=>k))}
 else z.mark.align=k
 }}
 out=parts43
 }
 if(['up','down','drop','paste','dup','del','cut'].includes(k))picks=new Set(s.map((_,j)=>at+j))
 if(out.length===0)selectMode=false
 if(applyParts(out)){paintPicks();toast(['cut','del'].includes(k)?'已從正文移除 '+ids.length+' 項，附件仍保留。':'已更新 '+s.length+' 個元件','Check',B('undo','Undo2','復原','tiny'))}
}
function drawBox(e,items,cb,done){
 let box=document.createElement('div');box.className='marquee43';let x=e.clientX,y=e.clientY,moved=false
 function move(ev){
 if(!moved&&Math.hypot(x-ev.clientX,y-ev.clientY)<5)return
 if(!moved){moved=true;document.body.append(box)}
 let l=Math.min(x,ev.clientX),t=Math.min(y,ev.clientY),r=Math.max(x,ev.clientX),b=Math.max(y,ev.clientY)
 Object.assign(box.style,{left:l+'px',top:t+'px',width:r-l+'px',height:b-t+'px'})
 cb(items().flatMap((el,i)=>{let q=el.getBoundingClientRect();return q.right>=l&&q.left<=r&&q.bottom>=t&&q.top<=b?[i]:[]}))
 }
 function finish(ev){window.removeEventListener('pointermove',move,true);window.removeEventListener('pointerup',finish,true);window.removeEventListener('pointercancel',finish,true);box.remove();if(moved)suppressClick();done?.(moved,ev)}
 window.addEventListener('pointermove',move,true);window.addEventListener('pointerup',finish,true);window.addEventListener('pointercancel',finish,true)
}
function multiPick(e,i){
 if(e.shiftKey&&lead>=0){let start=Math.min(lead,i);picks=new Set(Array.from({length:Math.abs(i-lead)+1},(_,j)=>start+j))}
 else{picks.has(i)?picks.delete(i):picks.add(i);lead=i}
 paintPicks()
}
document.addEventListener('pointerdown',e=>{
 if(e.button||!$('veil').hidden||surface==='ws'||!doc||!$('body'))return
 let t=e.target,u=t.closest('#body>[data-unit]'),body=$('body').getBoundingClientRect()
 if(activeImg&&!t.closest('.inlinepic,#menu,#mdTools'))highlightPhoto('')
 let edge=t.closest('#sheet,#paper')&&!t.closest('input,button,textarea,select,#tasks,#meta,#mdTools')&&e.clientY>=body.top&&e.clientY<=body.bottom&&(e.clientX<body.left||e.clientX>body.right)
 if(!selectMode&&!edge||!edge&&!t.closest('#body'))return
 e.preventDefault();e.stopImmediatePropagation()
 let prev=e.ctrlKey||e.metaKey?[...picks]:[]
 if(u&&u.classList.contains('sel43')&&!e.ctrlKey&&!e.shiftKey){
 let i=+u.dataset.unit,x=e.clientX,y=e.clientY
 window.addEventListener('pointerup',ev=>{
 if(Math.hypot(x-ev.clientX,y-ev.clientY)<6)return multiPick(e,i)
 let others=qa('#body>[data-unit]:not(.sel43)'),at=others.findIndex(t=>{let r=t.getBoundingClientRect();return ev.clientY<r.top+r.height/2})
 bulk43('drop',at<0?others.length:at);suppressClick()
 },{once:true,capture:true});return
 }
 drawBox(e,()=>qa('#body>[data-unit]'),ids=>{
 if(!selectMode){setSelect();return}
 picks=new Set([...prev,...ids]);paintPicks()
 },(moved,ev)=>{
 if(moved&&selectMode){let r={x:Math.min(e.clientX,ev.clientX),y:Math.min(e.clientY,ev.clientY),x2:Math.max(e.clientX,ev.clientX),y2:Math.max(e.clientY,ev.clientY)};picks=new Set([...prev,...qa('#body>[data-unit]').flatMap((b,i)=>{let rect=b.getBoundingClientRect();return r.x2>=rect.left&&r.x<=rect.right&&r.y2>=rect.top&&r.y<=rect.bottom?[i]:[]})]);paintPicks()}
 else if(u)multiPick(e,+u.dataset.unit)
 })
},true)
document.addEventListener('click',e=>{
 if(selectMode&&e.target.closest('#body')){e.preventDefault();e.stopImmediatePropagation();return}
 let b=e.target.closest('#body .imagefull')
 if(b&&(e.shiftKey||e.ctrlKey||e.metaKey)){
 e.preventDefault();e.stopImmediatePropagation();let list=readParts(),i=list.findIndex(z=>z.rid===b.closest('figure').dataset.rid),j=list.findIndex(z=>z.rid===activeImg)
 setSelect(true,[...new Set([j,i].filter(n=>n>=0))]);return
 }
 if(b&&b.dataset.a?.startsWith('choose43:')&&e.detail>1){e.preventDefault();e.stopImmediatePropagation();preview(att(b.closest('figure').dataset.pic),'inline')}
},true)
function openBoard(f=null,demo=false){artMany.clear();prev_openBoard(f,demo);q('#dc .artbar')?.insertAdjacentHTML('beforeend',B('many43:all','SelectBox','全選','sm','從空白處框選，或 Ctrl 點選多個圖層'))}
function artRefresh(){prev_artRefresh();if(!$('artCanvas'))return;artMany=new Set([...artMany].filter(i=>boardState.items[i]));paintArt()}
function paintArt(){
 let a=qa('.artObj');a.forEach((el,i)=>{el.classList.toggle('multiArt',artMany.has(i));el.classList.toggle('picked',artMany.size?artMany.has(i):i===artPick)})
 $('group43')?.remove()
 for(let e of qa('#layers [data-a^="artPick:"]')){
 let i=+e.dataset.a.split(':')[1],sel=artMany.size?artMany.has(i):i===artPick
 e.classList.toggle('on',sel);e.setAttribute('aria-pressed',sel)
 let ck=q('svg:last-child',e);if(!sel)ck?.remove();else if(!ck)e.insertAdjacentHTML('beforeend',I('Check',13))
 }
 if(!artMany.size||!$('props'))return
 let grouped=[...artMany].some(i=>boardState.items[i]?.group43)
 $('props').insertAdjacentHTML('afterbegin','<div id="group43" class="artGroupBar"><strong>已選 '+artMany.size+' 層</strong>'+B('many43:none','X','','tiny','取消選取')+(artMany.size>1?B('many43:group','Layers',grouped?'解散群組':'建立群組','tiny on'):'')+B('many43:copy','CopyPlus','複製','tiny','複製所選圖層')+B('many43:delete','Trash2','刪除','tiny danger','刪除選取圖層')+B('many43:align','AlignLeft','靠左','tiny','靠左對齊')+B('many43:top','ArrowUp','靠上','tiny','靠上對齊')+B('many43:front','BringToFront','移到頂層','tiny','移到最上層')+'</div>')
}
function artBatch(k){
 let arr=boardState.items,all=new Set(arr.map((_,i)=>i))
 if(k==='all'||k==='none'){artMany=k==='all'?all:new Set;paintArt();return}
 let z=arr.filter((_,i)=>artMany.has(i));if(!z.length)return
 if(k==='copy'&&arr.length+z.length>32)return toast('畫布最多可放 32 個圖層。','Info')
 snapshotArt();let group=uid()
 if(k==='group'){let remove=z.some(o=>o.group43);for(let o of z)o.group43=remove?'':group}
 else if(k==='copy'){let temp=copy(z);artMany.clear();for(let o of temp){o.x+=20;o.y+=20;o.group43=group;artFit(o);artMany.add(arr.push(o)-1)}}
 else if(['delete','front'].includes(k)){boardState.items=arr.filter((_,i)=>!artMany.has(i));artMany.clear();if(k==='front')for(let o of z)artMany.add(boardState.items.push(o)-1)}
 else{for(let o of z){if(k==='align')o.x=Math.min(...z.map(u=>u.x));if(k==='top')o.y=Math.min(...z.map(u=>u.y));if(k.startsWith('Arrow')){o.x+=k.endsWith('Left')?-5:k.endsWith('Right')?5:0;o.y+=k.endsWith('Up')?-5:k.endsWith('Down')?5:0;artFit(o)}}}
 artPick=[...artMany].at(-1)??boardState.items.length-1;artRefresh()
}
document.addEventListener('pointerdown',e=>{
 if(!$('artCanvas')||!e.target.closest('#hitArea,#artSheet')||e.button)return
 let el=e.target.closest('.artObj'),items=boardState.items,i=qa('.artObj').indexOf(el)
 if(!el){e.preventDefault();e.stopImmediatePropagation();let prev=e.ctrlKey?[...artMany]:[];artMany.clear();paintArt();drawBox(e,()=>qa('.artObj'),ids=>{artMany=new Set([...prev,...ids]);paintArt()});return}
 if(e.ctrlKey||e.metaKey||e.shiftKey){e.preventDefault();e.stopImmediatePropagation();if(!artMany.size&&artPick>=0&&artPick!==i)artMany.add(artPick);artMany.has(i)?artMany.delete(i):artMany.add(i);paintArt();return}
 let g=items[i].group43
 if(g)artMany=new Set(items.flatMap((o,j)=>o.group43===g?[j]:[]))
 if(!artMany.has(i)||artMany.size<2){artMany.clear();paintArt();return}
 e.preventDefault();e.stopImmediatePropagation();paintArt()
 let r=$('artSheet').getBoundingClientRect(),pts=[...artMany].map(j=>({j,...items[j]})),started=false
 el.setPointerCapture(e.pointerId)
 el.onpointermove=x=>{
 let dx=(x.clientX-e.clientX)*1000/r.width,dy=(x.clientY-e.clientY)*560/r.height
 if(!started){if(Math.hypot(dx,dy)<3)return;started=true;snapshotArt()}
 let st=boardState.snap&&!x.altKey?10:1
 dx=clamp(Math.round(dx/st)*st,-Math.min(...pts.map(t=>t.x)),1000-Math.max(...pts.map(t=>t.x+t.w)))
 dy=clamp(Math.round(dy/st)*st,-Math.min(...pts.map(t=>t.y)),560-Math.max(...pts.map(t=>t.y+t.h)))
 for(let t of pts){let o=items[t.j];o.x=t.x+dx;o.y=t.y+dy;artStyle(qa('.artObj')[t.j],o)}boardPaint()
 }
 el.onlostpointercapture=()=>{el.onpointermove=null;artRefresh()}
},true)
window.addEventListener('keydown',e=>{
 if(e.isComposing||!$('menu').hidden||!p)return
 let k=e.key.toLowerCase(),cmd=e.ctrlKey||e.metaKey,run=fn=>{e.preventDefault();e.stopImmediatePropagation();fn()}
 if($('artCanvas')&&!$('exitGuard')&&!e.target.matches('textarea,input,select')){
 if(cmd&&k==='a')return run(()=>artBatch('all'))
 if(artMany.size){
 let op=({delete:'delete',escape:'none'})[k]||(cmd?({d:'copy',g:'group'})[k]:null)||(/^(Arrow)/.test(e.key)?e.key:'')
 if(op)return run(()=>artBatch(op))
 }}
 if(!$('veil').hidden)return
 if(surface==='ws'){if(e.target.matches('#lw43,#rw43')&&['arrowleft','arrowright','home','enter'].includes(k))return;if(k==='escape')return run(()=>act('nav43:draft'));if(k!=='f1'&&!(cmd&&k==='s'))e.stopPropagation();return}
 if(!doc)return
 if(selectMode&&!e.target.matches('input,textarea,select')){
 if(k==='escape')return run(()=>setSelect(false))
 if(e.target.dataset.unit&&[' ','enter'].includes(k))return run(()=>multiPick(e,+e.target.dataset.unit))
 let op=cmd?({a:'all',c:'copy',d:'dup',x:'cut',v:'paste'})[k]:({delete:'del',backspace:'del',arrowup:'up',arrowdown:'down'})[k]
 if(op)return run(()=>bulk43(op))
 }
 if(activeImg&&[' ','enter','escape','delete'].includes(k)&&e.target.closest('figure')){
 return run(()=>{if(k==='escape')highlightPhoto('');else if(k==='delete')act('singleRemove:'+activeImg);else preview(att(activeImg.split('_')[0]),'inline')})
 }
},true)
function selectAction(k,v,a){
 switch(k){
 case 'multi43':setSelect(!selectMode);break
 case 'choose43':highlightPhoto(v);byRid(v)?.querySelector('.imagefull')?.focus({preventScroll:true});break
 case 'bulk43':bulk43(v,a);break
 case 'many43':artBatch(v);break
 case 'artUndo':case 'artRedo':case 'artPick':case 'artDemo':case 'artAdd':artMany.clear();return false
 case 'artDel':case 'artClone':if(!artMany.size)return false;artBatch(k==='artDel'?'delete':'copy');break
 default:return false
 }return true
}
