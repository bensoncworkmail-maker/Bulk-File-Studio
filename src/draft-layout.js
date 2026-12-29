'use strict';

const figures=()=>qa('#body > figure'),byRid=id=>q('#body [data-rid="'+id+'"]')
function prev_inlinePhoto(f,r){
 let grip=B('moveHelp:'+r,'GripVertical','','tiny movePic','拖曳移動或並排 · Alt + 方向鍵移動，按一下開啟排版')
 let code=inlineImageFrame(f,r),v=viewStyle(r)
 if(folded.has(r))return code.replace('<button',grip+'<button')
 if(f.board)code=code.replace('class="inlinepic','class="inlinepic assembled45');return code.replace('<figcaption>'+I('Image',14),'<figcaption>'+grip+(f.board?B('editBoard:'+f.id,'Pencil','編輯畫布','tiny accent','編輯這幅畫布'):'')).replace('</figcaption>',B('imageOpts:'+r,'Ellipsis','','tiny extraPhoto','移動、靠齊與排版')+'</figcaption>').replace('title="'+E(f.name)+'"','title="'+E(f.name)+'"')
}
function reflow(){
 const body=$('body');if(!body||!doc)return
 const w=body.clientWidth||680,gap=Math.ceil(1000*(doc.gap??14)/w),thumb=doc.picMode==='thumb',fl=figures()
 let row=0,slots=[],used=0
 function place(n,l,len,line){n.style.gridArea=line+' / '+(l+1)+' / '+(line+1)+' / '+(Math.min(1000,l+len)+1)}
 function finish(){
 if(!slots.length)return
 let fixed=slots.some(o=>o.fixed),first=slots[0]
 let offset=(first.fold||fixed||first.v.align==='left')?0:first.v.align==='right'?1000-used:Math.floor((1000-used)/2)
 row++
 for(let o of slots)place(o.n,offset+o.start,o.width,row)
 slots=[];used=0
 }
 for(let n of body.children){
 if(n.matches('[hidden],.codeSource'))continue
 if(!n.dataset.rid){
 let empty=n.matches('.text')?!n.value&&!n.dataset.editing:n.matches('.md')&&!n.textContent.trim()&&!n.innerHTML
 let skip=empty&&fl.length&&(n.nextElementSibling||n.matches('.md'))
 n.classList.toggle('blankGap',!!skip)
 if(skip)continue
 finish();place(n,0,1000,++row);continue
 }
 let key=n.dataset.rid,v=n._v||viewStyle(key),fold=n.classList.contains('fold')
 n.classList.toggle('thumbMode',thumb&&!fold)
 let maxCols=clamp(Math.floor((w+(doc.gap??14))/(174+(doc.gap??14))),1,3)
 let per=fold?0:thumb?maxCols:Math.min(maxCols,v.even||0)
 let width=fold?Math.min(1000,Math.max(180,Math.ceil(215000/w))):per?Math.floor((1000-(per-1)*gap)/per):v.w>0?10*v.w:1000
 width=clamp(width,1,1000)
 let fixed=!fold&&!thumb&&v.x!=null&&!per, start=fixed?clamp(Math.round(v.x*10),0,1000-width):0
 let pre=slots.at(-1),join=pre&&(fold&&pre.fold||!fold&&!pre.fold&&w>=362&&(thumb||!v.solo&&!pre.v.solo&&doc.packing!=='single'&&(!pre.v.group&&!v.group||pre.v.group===v.group)))
 if(pre&&(!join||(fixed?start<used+gap:used+gap+width>1000)))finish()
 if(slots.length&&!fixed)start=used+gap
 slots.push({n,v,fold,fixed,start,width});used=start+width
 n.classList.toggle('compactImage',width*w/1000<282);n.classList.toggle('miniImage',width*w/1000<188)
 n.classList.toggle('micro',width*w/1000<127)
 n.classList.toggle('pinnedX',fixed)
 if(!fold){
 let box=q('.picbox',n);box.style.width=v.w===-1&&!thumb?'max-content':'100%'
 n.dataset.align=v.align||'center';n.dataset.sz=v.w===0&&!per?'auto':v.w===-1?'natural':'set'
 q('.wLabel',n).textContent=thumb?'縮圖':v.even?'等寬':showWidth(v.w);q('.rValue',n).textContent=showWidth(v.w)
 let h=q('.resizeGrip',n);h.ariaValueNow=v.w>0&&!per?v.w:Math.round(width/10);h.ariaValueText=h.ariaValueNow+'%';h.hidden=thumb
 }
 }
 finish()
}
function paintPhoto(n,s){n._v=s;if(n.classList.contains('adjusting'))reflow()}
function setView(r,patch){
 const n=byRid(r);if(!n)return
 let current=viewStyle(r)
 if('align'in patch&&!('x'in patch))patch={...patch,x:null}
 if('w'in patch)patch={...patch,even:0,group:null};if(patch.w<=0)patch.x=null
 if(patch.w===current.w&&patch.align===undefined&&Object.keys(patch).length<=3&&!current.even){n._v=null;reflow();return}
 edit(d=>{if(current.group&&'w'in patch)breakGroup(current.group);d.views[r]={...current,...patch};if(d.views[r].x!=null)d.views[r].x=clamp(d.views[r].x,0,100-(d.views[r].w||100))},false)
 for(let x of figures())x._v=null;reflow()
}
function breakGroup(key){if(!key)return;for(let z of Object.values(doc.views))if(z.group===key)Object.assign(z,{w:Math.floor(96/(z.even||2)),group:null,even:0})}
function togglePhoto(r){
 let key=r.includes('_')?r:r+'_1',f=byRid(key),y=f?.getBoundingClientRect().top
 doc.views[key]={...viewStyle(key),fold:!folded.has(key)};delete doc.beforeFold;changed();bodyView()
 let n=byRid(key);if(n&&y!=null){$('paper').scrollTop+=n.getBoundingClientRect().top-y;q('[data-a^="fold:"]',n)?.focus({preventScroll:true})}
}
function allPics(mode){
 if(!figures().length)return toast('尚未插入圖片，可從附件加入。','Info')
 if(mode==='restore'){if(doc.beforeFold){for(let [k,b] of Object.entries(doc.beforeFold))doc.views[k]={...viewStyle(k),fold:b}}delete doc.beforeFold;doc.picMode='auto'}
 else{if(!doc.beforeFold)doc.beforeFold=Object.fromEntries(figures().map(n=>[n.dataset.rid,folded.has(n.dataset.rid)]))
 for(let n of figures()){let k=n.dataset.rid;doc.views[k]={...viewStyle(k),fold:mode==='fold'}}
 doc.picMode=mode}
 bodyView();changed()
}
function refs42(){let seen={};return [...doc.body.matchAll(refsFor(doc))].map(m=>{let key=refKey(m[1],seen);return {id:m[1],key,start:m.index,end:m.index+m[0].length,view:viewStyle(key)}})}
function clusters(){let list=[];for(let r of refs42()){if(list.at(-1)?.at(-1).end===r.start)list.at(-1).push(r);else list.push([r])}return list}
function groupPhotos(which,k){
 let sets=clusters().filter(c=>c.some(x=>x.key===which)||!which)
 if(!sets.length)return toast('尚無圖片引用。','Info')
 if(k>1&&!sets.some(c=>c.length>1))return toast('這些圖片之間有文字或空行，請先拖到另一張圖旁邊。','Info')
 edit(d=>{d.picMode='auto';d.packing=which?'auto':k===-1?'single':'auto'
 for(let group of sets){let ref=uid();group.forEach((r,i)=>{let v=r.view;let same=k>1&&group.length>1,even=same?Math.min(k,group.length):0
 d.views[r.key]={...v,align:same?'left':'center',w:same?Math.floor(96/even):v.w||0,x:null,even,group:same?ref+Math.floor(i/k):null,solo:k===-1,fold:false}})}})
}
function jump42(n){if(!n)return;n.scrollIntoView({block:'center',behavior:'instant'});n.classList.remove('blink');void n.offsetHeight;n.classList.add('blink');setTimeout(()=>n.classList.remove('blink'),1400)}
function moveTo(r,pos,sideKey,edge){
 let all=refs42(),z=all.find(x=>x.key===r);if(!z)return
 let target=all.find(x=>x.key===sideKey)
 if(pos>=z.start&&pos<=z.end&&!target)return
 let str=marker(z.id),base=doc.body.slice(0,z.start)+doc.body.slice(z.end)
 let tail=all.filter(x=>x!==z),to=pos>=z.end?pos-str.length:pos
 to=clamp(to,0,base.length);let idx=tail.filter(x=>x.start<pos).length;tail.splice(idx,0,z)
 let key
 edit(d=>{
 d.body=base.slice(0,to)+str+base.slice(to);d.views={};let seen={}
 if(z.view.group){for(let o of tail)if(o.view.group===z.view.group)Object.assign(o.view,{group:null,even:0,align:'center'})}
 Object.assign(z.view,{solo:!target,x:null})
 if(target){let group=uid(),was=target.view.group
 for(let o of tail)if(was&&o.view.group===was)Object.assign(o.view,{group:null,even:0})
 for(let o of [target,z])Object.assign(o.view,{even:2,group,x:null,fold:false,align:'left',solo:false,w:48})
 d.packing='auto';d.picMode='auto'}
 for(let o of tail){let k=refKey(o.id,seen);d.views[k]=o.view;if(o===z)key=k}
 delete d.beforeFold
 })
 cursor=to+str.length;let n=byRid(key);jump42(n);q('.movePic',n)?.focus({preventScroll:true})
}
function moveStep(r,step,side=false){
 let a=refs42(),idx=a.findIndex(x=>x.key===r),z=a[idx],o=a[idx+step]
 if(!z)return
 if(!o&&side)return toast('此方向沒有其他圖片。','Info')
 let pos=o?step<0?o.start:o.end:step<0?0:doc.body.length
 moveTo(r,pos,side?o.key:null)
}
function pictureEntries(r){
 const v=viewStyle(r),id=r.split('_')[0]
 return [['position:'+r,'Move','相對自由定位…',v.x!=null?v.x+'%':''],['perPhoto:'+r,'Columns2','群組與並排','›'],['pStep:'+r+':-1','ArrowUp','往前移動','Alt+↑'],['pStep:'+r+':1','ArrowDown','往後移動','Alt+↓'],['afterPic:'+r,'TextCursorInput','在圖後輸入'],['atFile:'+id,'Locate','定位附件'],['singleRemove:'+r,'Unlink','移除此處引用']]
}
function imageOptions(a,r){openImageOptions(a,r)}
function picMenu(a){
 let n=figures().length
 menu(a,'正文圖片 · '+n+' 處引用',[
 ['addFile','ImagePlus','加入圖片或檔案'],['board','PanelsTopLeft','新增自由畫布'],n&&['arrange','LayoutGrid','排列方式與間距…'],n&&['position:'+figures()[0]?.dataset.rid,'Move','相對自由定位…'],'-',
 ['showPics:expand','UnfoldVertical','全部展開','','',!n],['showPics:fold','ListCollapse','全部收合','','',!n],['showPics:thumb','Grid2x2','縮圖模式','','',!n],['showPics:restore','RotateCcw','還原個別狀態','','',!doc.beforeFold],'-',['batch','SquareCheck','批次處理圖片']].filter(Boolean))
}
function layoutDialog(){
 dialog('圖片排列','<div class="stack">'+F('相鄰圖片',S('picPacking',{0:'自動並排',2:'每排兩張・等寬',3:'每排三張・等寬','-1':'各自獨立一行'},doc.packing==='single'?-1:0))+'<div class="layoutDemo" id="miniPics">'+figures().slice(0,3).map(n=>'<img alt="" src="'+getSrc(att(n.dataset.pic))+'">').join('')+'</div>'+rangeCtrl('picGap','圖片間距',6,32,doc.gap??14,2,' px')+hint('只排列連續圖片，保留正文與手動分段。空間不足會換行，拉寬視窗後恢復排列。')+'</div>',cancel()+primary('usePack','套用排列','Check'),468,'LayoutGrid')
 let test=()=>{updateRanges();$('miniPics').style.gap=val('picGap')+'px';$('miniPics').style.gridTemplateColumns='repeat('+Math.max(1,+val('picPacking')||2)+',minmax(0,1fr))'}
 $('dc').oninput=test;test()
}
function positionDialog(key){
 let v=viewStyle(key),z=att(key.split('_')[0]);if(!z)return
 let wid=v.w>0?v.w:55,x=v.x??(v.align==='right'?100-wid:v.align==='left'?0:Math.round((100-wid)/2))
 dialog('相對自由定位','<div class="stack">'+F('正文圖片',S('posPhoto',Object.fromEntries(refs42().map((o,i)=>[o.key,(i+1)+' · '+photoName(att(o.id))])),key))+'<div class="posSim" id="sim"><img draggable="false" tabindex="0" aria-label="左右拖曳調整位置" id="simPhoto" alt="" src="'+getSrc(z)+'"></div><div class="readgrid">'+rangeCtrl('posX','左側起點',0,100,x,1,'%')+rangeCtrl('posW','圖片寬度',15,100,wid,1,'%')+'</div><div class="row">'+B('snapX:0','AlignLeft','靠左','sm outline')+B('snapX:1','AlignCenter','置中','sm outline')+B('snapX:2','AlignRight','靠右','sm outline')+'<span class="grow"></span>'+C('snapCheck','吸附對齊線',p.snap)+'</div>'+hint('拖動圖片調整水平位置。正文以段落為錨點，垂直位置可用圖片下方的六點把手移動。需要重疊或標註時可插入自由畫布。')+'</div>',cancel()+primary('placeIt:'+key,'套用位置','Check'),556,'Move')
 let el=$('simPhoto'),sync=()=>{let width=+val('posW'),xx=clamp(+val('posX'),0,100-width);$('posX').value=xx;updateRanges();el.style.left=xx+'%';el.style.width=width+'%'}
 $('posPhoto').onchange=()=>positionDialog(val('posPhoto'));$('dc').oninput=sync;sync()
 el.onpointerdown=e=>{e.preventDefault();let a=e.clientX,b=+val('posX');el.setPointerCapture(e.pointerId);el.onpointermove=e=>{let x=Math.round(b+(e.clientX-a)*100/$('sim').clientWidth);$('posX').value=snapNum(x,+val('posW'),checked('snapCheck'));sync();modeGuard=true};el.onlostpointercapture=()=>el.onpointermove=null}
 el.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();$('posX').value=+val('posX')+(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?10:1);sync();modeGuard=true}}
}
function snapNum(x,w,on){let marks=[0,25,50,75,100-w,50-w/2];return on?Math.round(marks.find(k=>Math.abs(k-x)<1.6)??x):x}
function dropTarget(e,el){
 let x=e.clientX,y=e.clientY,n=document.elementFromPoint(x,y)?.closest('#body>figure,#body>.text,#body>.md,#body>.codeHost')
 if(n===el)return null
 if(!n){n=[...$('body').children].filter(k=>k.offsetHeight&&k!==el).sort((a,b)=>Math.abs(a.getBoundingClientRect().top-y)-Math.abs(b.getBoundingClientRect().top-y))[0];if(!n)return null}
 let b=n.getBoundingClientRect(),row=y-b.top,left=x<b.left+b.width/2,upper=row<b.height/2,pos,sideKey,top=b.top
 if(n.dataset.rid){
 let r=refs42().find(r=>r.key===n.dataset.rid)
 if(row>b.height*.2&&row<b.height*.8){sideKey=r.key;pos=left?r.start:r.end;return{pos,sideKey,l:(left?b.left:b.right)-2,t:b.top,w:4,h:b.height,msg:left?'並排在左側':'並排在右側'}}
 pos=upper?r.start:r.end;top=upper?b.top:b.bottom
 }else{
 let t=n.matches('.text')?n:n.previousElementSibling?.matches('.text')?n.previousElementSibling:null
 if(t){let lines=t.value.split('\n'),lh=parseFloat(getComputedStyle(t).lineHeight),index=clamp(Math.round(row/Math.max(1,lh)),0,lines.length)
 pos=+t.dataset.off+(index===0?0:lines.slice(0,index).join('\n').length+(index<lines.length?1:0));top=index===lines.length?b.bottom:b.top+index*lh}
 else{pos=upper?0:doc.body.length;top=upper?b.top:b.bottom}
 }
 let bb=$('body').getBoundingClientRect();return {pos,l:bb.left,t:top-2,w:bb.width,h:3,msg:'插入此處'}
}
function bindPhotos(){
 bindPhotoResizers()
 for(let n of figures()){
 n._v=null
 let r=n.dataset.rid,h=q('.movePic',n),im=q('.imagefull',n),drag
 const begin=(e,kind)=>{
 if(e.button!==0)return
 let node=e.currentTarget,b=n.getBoundingClientRect(),bb=$('body').getBoundingClientRect(),v=viewStyle(r)
 if(kind==='x'&&v.x==null&&!e.altKey)return
 e.preventDefault();node.focus({preventScroll:true});node.setPointerCapture(e.pointerId)
 let ghost;let clean=()=>{if(cancelDrag44===abort44)cancelDrag44=null;ghost?.remove();n.classList.remove('moving');drag?.line.remove();drag=null;node.onpointermove=node.onpointerup=node.onpointercancel=null}
 let line=document.createElement('div');line.className='dropLine';line.hidden=true;document.body.append(line)
 drag={line};const abort44=()=>{n.style.transform='';clean()};node.onpointercancel=abort44;cancelDrag44=abort44
 node.onpointermove=ev=>{
 let dx=ev.clientX-e.clientX,dy=ev.clientY-e.clientY
 if(!drag||!drag.moved&&Math.hypot(dx,dy)<5)return
 drag.moved=true;n.classList.add('moving')
 if(kind==='x'){
 let w=Math.min(100,Math.round(b.width/bb.width*100)),x=clamp(snapNum(Math.round((b.left-bb.left+dx)*100/bb.width),w,p.snap),0,100-w)
 drag.view={x,w,even:0,group:null,solo:false,align:'left'}
 n.style.transform='translateX('+(bb.left+x*bb.width/100-b.left)+'px)'
 drag.target={l:bb.left+x*bb.width/100,t:b.top-8,w:2,h:b.height+12,msg:x+'%'}
 }else{let paper=$('paper'),rect=paper.getBoundingClientRect();if(ev.clientY<rect.top+30)paper.scrollTop-=15;if(ev.clientY>rect.bottom-30)paper.scrollTop+=15;drag.target=dropTarget(ev,n)}
 let z=drag.target;
 if(kind==='order'){
 if(!ghost){ghost=document.createElement('div');ghost.className='dragGhost44';ghost.innerHTML=I('GripVertical',15)+I('Image',16)+'<span class="grow ellipsis">'+E(n.querySelector('figcaption .ellipsis')?.textContent||'圖片')+'</span><small></small>';document.body.append(ghost)}
 q('small',ghost).textContent=z?.msg||'移動圖片'
 Object.assign(ghost.style,{left:clamp(ev.clientX+12,6,innerWidth-ghost.offsetWidth-8)+'px',top:(ev.clientY+78<innerHeight?ev.clientY+18:ev.clientY-71)+'px'})
 }
 line.hidden=!z;if(z){Object.assign(line.style,{left:z.l+'px',top:z.t+'px',width:z.w+'px',height:z.h+'px'});line.dataset.info=z.msg}}
 node.onpointerup=ev=>{let z=drag.target,moved=drag.moved,t=drag.view;clean();n.style.transform='';if(!moved)return;ev.preventDefault();suppressClick();if(t)setView(r,t);else if(z)moveTo(r,z.pos,z.sideKey)}
 node.onlostpointercapture=()=>{if(drag){n.style.transform='';clean()}}
 }
 h.onpointerdown=e=>begin(e,'order')
 if(im)im.onpointerdown=e=>begin(e,'x')
 h.onkeydown=e=>{if(!e.altKey||!e.key.startsWith('Arrow'))return;e.preventDefault();e.stopPropagation();let step=['ArrowLeft','ArrowUp'].includes(e.key)?-1:1;moveStep(r,step,['ArrowLeft','ArrowRight'].includes(e.key))}
 }
}
function suppressClick(){let f=e=>{e.preventDefault();e.stopImmediatePropagation()};document.addEventListener('click',f,{capture:true,once:true});setTimeout(()=>document.removeEventListener('click',f,true),110)}
function picAction(k,v,a,f){
 let [r,m]=v.split(':')
 switch(k){
 case 'picMenu':picMenu(a);break
 case 'arrange':layoutDialog();break
 case 'usePack':{let gap=+val('picGap'),nn=+val('picPacking');closeDialog();groupPhotos('',nn);doc.gap=gap;reflow();save();break}
 case 'showPics':allPics(v);break
 case 'allFold':allPics(folded.size?'expand':'fold');break
 case 'resetImage':setView(r,{w:0,align:'center',group:null,even:0,solo:false,x:null});break
 case 'moveHelp':imageOptions(a,r);break
 case 'perPhoto':menu(a,'排列連續圖片',[['makeSet:'+r+':2','Columns2','群組為兩欄'],['makeSet:'+r+':3','Columns3','群組為三欄'],['makeSet:'+r+':0','Images','解除群組並自動換行'],['oneRow:'+r,'Rows2','此圖獨立一行']]);break
 case 'oneRow':setView(r,{solo:true,w:viewStyle(r).w||100,x:null,group:null,even:0});break
 case 'makeSet':groupPhotos(r,+m);break
 case 'position':positionDialog(r);break
 case 'placeIt':{let x=+val('posX'),w=+val('posW');p.snap=checked('snapCheck');closeDialog();doc.packing='auto';if(folded.has(r))togglePhoto(r);setView(r,{x,w,solo:false,align:'left',group:null,even:0});jump42(byRid(r));break}
 case 'snapX':$('posX').value=(100-val('posW'))*(+v/2);$('posX').dispatchEvent(new Event('input',{bubbles:true}));break
 case 'pStep':moveStep(r,+m);break
 case 'afterPic':{let z=refs42().find(z=>z.key===r);if(z){isMDPreview=false;bodyView();locate(z.end)}break}
 case 'singleRemove':{
 let refs=refs42(),z=refs.find(z=>z.key===r);if(!z)break
 edit(d=>{
 d.body=d.body.slice(0,z.start)+d.body.slice(z.end)
 let rest=refs.filter(a=>a.id===z.id&&a.start>=z.start)
 for(let store of [d.views,d.beforeFold]){
 if(!store)continue
 for(let i=0;i<rest.length;i++){
 let current=rest[i].key,next=rest[i+1]?.key
 if(next&&Object.hasOwn(store,next))store[current]=store[next];else delete store[current]
 }
 }
 })
 break}
 default:return false
 }return true
}
