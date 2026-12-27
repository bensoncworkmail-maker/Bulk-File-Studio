'use strict';
// The preview and the PNG encoder read the exact same composite. No layer or original attachment is cropped.
const opt45={mode:'smart',pad:16,bg:'board'},bg45={board:'畫布背景',white:'白色',clear:'透明'},modes45={smart:'智慧適應',trim:'緊貼內容',full:'完整畫布'}
let artTimer45,zoom45='window',preview45=false,remember45=true,artMemo45=null
function initCanvas45(f){
 clearTimeout(artTimer45);zoom45='window';preview45=false;artMemo45=null
 remember45=p.remember45!==false
 boardState.output45=copy(f?.board?.output45||(f?{...opt45,mode:'full'}:p.canvas45||opt45))
}
function normal45(v){
 return {mode:Object.hasOwn(modes45,v.mode)?v.mode:'smart',pad:clamp(Math.round(Number(v.pad)||0),0,160),bg:Object.hasOwn(bg45,v.bg)?v.bg:'board'}
}
function output45(b){
 const pref=normal45(b.output45||{...opt45,mode:'full'}),r=1.5
 if(artMemo45&&artMemo45.b===b&&artMemo45.key===JSON.stringify([pref,b.bg,b.items.map(({src,...z})=>z)])&&artMemo45.media.every((s,i)=>s===b.items[i]?.src&&(!s||boardMedia[s])))return artMemo45
 // Reserve overflow for rotated corners, outlines and diffuse shadows even at the four edges.
 let dx=0,dy=0
 if(pref.mode!=='full')for(let z of b.items){
 const t=(z.rot||0)*Math.PI/180,cs=Math.abs(Math.cos(t)),sn=Math.abs(Math.sin(t)),ex=(cs*z.w+sn*z.h)/2,ey=(sn*z.w+cs*z.h)/2,cx=z.x+z.w/2,cy=z.y+z.h/2
 dx=Math.max(dx,ex-cx,cx+ex-1000);dy=Math.max(dy,ey-cy,cy+ey-560)
 }
 const px=pref.mode==='full'?0:Math.ceil(dx*r)+46,py=pref.mode==='full'?0:Math.ceil(dy*r)+56
 const fg=document.createElement('canvas');boardDraw(b,fg,true,px,py)
 let W=fg.width,H=fg.height,l=0,t=0,end=W,bt=H,ink=!!b.items.length
 if(pref.mode!=='full'){
 l=W;t=H;end=bt=0
 let d=fg.getContext('2d').getImageData(0,0,W,H).data
 for(let y=0;y<H;y++){
 let left=0,right=W-1,at=y*W*4+3
 while(left<W&&!d[at+left*4])left++
 if(left===W)continue
 while(right>left&&!d[at+right*4])right--
 t=Math.min(t,y);bt=y+1;l=Math.min(l,left);end=Math.max(end,right+1)
 }
 if(end<=l||bt<=t){ink=false;l=px;t=py;end=px+1500;bt=py+840}
 }
 const padding=pref.mode==='smart'&&ink?pref.pad:0
 l-=padding;t-=padding;end+=padding;bt+=padding
 let canvas=document.createElement('canvas');canvas.width=end-l;canvas.height=bt-t
 const c=canvas.getContext('2d')
 if(pref.bg!=='clear'){c.fillStyle=pref.bg==='white'?'#ffffff':b.bg;c.fillRect(0,0,canvas.width,canvas.height)}
 c.drawImage(fg,-l,-t)
 let result={b,canvas,ink,x:(l-px)/r,y:(t-py)/r,w:canvas.width/r,h:canvas.height/r,media:b.items.map(z=>z.src),key:JSON.stringify([pref,b.bg,b.items.map(({src,...z})=>z)])}
 if(b===boardState&&b.items.every(z=>z.kind!=='image'||boardMedia[z.src]))artMemo45=result
 return result
}
function commitPref45(){
 p.remember45=remember45
 if(remember45)p.canvas45=copy(boardState.output45);else delete p.canvas45
 save()
}
function artOpts45(o,compact=false){
 return '<div class="opt45 '+(compact?'':'vertical45')+'">'+F('輸出範圍',S('mode45',modes45,o.mode))+
 F('邊距','<span class="pad45"><input id="pad45" aria-label="輸出邊距像素" type="number" step="1" min="0" max="160" value="'+o.pad+'"> px</span>')+
 F('背景',S('bg45',bg45,o.bg))+C('remember45','記住設定',compact?remember45:p.remember45!==false)+'</div>'
}
function reflect45(o){
 $('mode45').value=o.mode;$('pad45').value=o.mode==='smart'?o.pad:0;$('pad45').disabled=o.mode!=='smart'
 $('pad45').title=o.mode==='smart'?'四邊各加 0 至 160 像素':'選擇智慧適應可調整邊距'
 $('bg45').value=o.bg
}
function bindOpt45(get,change){
 const apply=e=>{
 const cur=get(),o=normal45({mode:val('mode45'),bg:val('bg45'),pad:cur.mode==='smart'?val('pad45'):cur.pad})
 if(e.target.id==='remember45')remember45=checked('remember45')
 change(o,e)
 if(e.type==='change')reflect45(o)
 }
 for(let id of ['pad45','mode45','bg45','remember45'])$(id).onchange=apply
 $('pad45').oninput=apply;reflect45(get())
}
function canvasControls45(){
 if(!$('artCanvas'))return
 if(!$('mode45')){
 q('.artColumns').insertAdjacentHTML('beforebegin','<div id="controls45"><div class="view45"><div class="seg45">'+B('stage45:edit','Pencil','編輯','sm on','排列與編輯圖層')+B('stage45:out','Eye','輸出預覽','sm','查看實際輸出範圍')+'</div>'+B('zoom45:fit','Scan','符合內容','sm','聚焦內容，不改變輸出範圍')+B('zoom45:window','Maximize','符合視窗','sm','顯示完整畫布')+'<span class="grow"></span><output id="size45" aria-live="polite"></output></div></div>')
 $('artWrap').insertAdjacentHTML('afterend','<div id="stageOut45" hidden><div class="checker45"><div id="outMedia45"></div></div><small id="outText45"></small></div>')
 q('#dc .artbar.bottom').insertAdjacentHTML('afterend',artOpts45(boardState.output45,true))
 bindOpt45(()=>boardState.output45,(o,e)=>{
 if(JSON.stringify(o)!==JSON.stringify(boardState.output45)){if(e.target.id!=='pad45'||!e.target.dataset.edit){snapshotArt();e.target.dataset.edit='1'}boardState.output45=o}
 if(e.type==='change')delete e.target.dataset.edit
 cue45();queuePreview45()
 })
 let a=q('[data-a=artZoom]');if(a)a.title='放大或縮小畫布'
 }
 reflect45(boardState.output45);cue45();queuePreview45()
}
function cue45(){
 if(!$('mode45')||!$('artCanvas'))return
 for(let el of qa('#controls45 [data-a]')){
 let [k,v]=el.dataset.a.split(':'),on=k==='stage45'?v===(preview45?'out':'edit'):!preview45&&zoom45===v
 el.classList.toggle('on',on);el.setAttribute('aria-pressed',on)
 }
 hide('artWrap',preview45);hide('stageOut45',!preview45)
}
function frame45(box){
 if(!$('artSheet')||preview45)return
 let area=$('artWrap'),sheet=$('artSheet'),available=area.clientWidth-36,ht=area.clientHeight-36
 if(available<10||ht<10)return
 let fit=zoom45==='fit'&&box?.ink
 let w=fit?box.w:1000,h=fit?box.h:560
 let scale=clamp(Math.min(available/w,ht/h)*(zoom45==='plus'?1.48:1),0.1,5)
 let width=1000*scale,height=560*scale
 let left=Math.max(18,(area.clientWidth-width)/2),top=Math.max(18,(area.clientHeight-height)/2)
 if(fit){
 left=Math.max(left,area.clientWidth*.5);top=Math.max(top,area.clientHeight*.5)
 }
 sheet.style.width=width+'px';sheet.style.margin=top+'px '+left+'px'
 let x=fit?box.x+w/2:500,y=fit?box.y+h/2:280
 area.scrollLeft=left+x*scale-area.clientWidth/2;area.scrollTop=top+y*scale-area.clientHeight/2
 artScale=scale
}
function queuePreview45(){clearTimeout(artTimer45);if($('artCanvas'))artTimer45=setTimeout(renderOut45,55)}
function renderOut45(){
 if(!$('artCanvas')||!$('size45'))return
 let o=boardState.output45,box=output45(boardState),{canvas}=box,dims=canvas.width+' × '+canvas.height+' px'
 let desc=o.mode==='full'?'完整畫布保留原本留白':o.mode==='trim'?'裁至可見內容邊緣，包含陰影':('四邊各留 '+o.pad+' px')
 $('size45').textContent=box.ink?'PNG · '+dims:'尚無內容'
 $('size45').title=desc+'。輸出不含格線與選取框。'
 if(preview45){
 $('outMedia45').replaceChildren(canvas);$('outMedia45').hidden=!box.ink
 $('outText45').textContent=box.ink?[modes45[o.mode],desc,bg45[o.bg],boardState.items.length+' 個圖層'].join('　·　'):'請先加入可見圖層'
 }else{
 let focusBox=box
 if(zoom45==='fit'&&o.mode==='full')focusBox=output45({...boardState,output45:{...o,mode:'smart',pad:20}})
 frame45(focusBox)
 }
}
let pickPreset45
function canvasPrefs45(){
 pickPreset45=copy(p.canvas45||opt45)
 dialog('自由畫布輸出','<div class="stack">'+artOpts45(pickPreset45)+hint('智慧適應會裁去內容以外的空白，四邊可各留 0 至 160 px。緊貼內容不加邊距。完整畫布保留 1500 × 840 px。新設定只影響新畫布，舊稿維持原本尺寸。')+'</div>',B('default45','RotateCcw','還原預設','sm')+'<span class="grow"></span>'+cancel()+primary('saveOpt45','套用','Check'),470,'PanelsTopLeft')
 bindOpt45(()=>pickPreset45,o=>pickPreset45=o)
}
function canvasAction45(k,v,a){
 switch(k){
 case 'canvasPref45':canvasPrefs45();break
 case 'default45':pickPreset45=copy(opt45);$('remember45').checked=true;reflect45(pickPreset45);break
 case 'saveOpt45':p.remember45=checked('remember45');if(p.remember45)p.canvas45=copy(pickPreset45);else delete p.canvas45;save();closeDialog();toast(p.remember45?'已儲存新畫布的輸出設定':'每次建立畫布都會使用預設值');break
 case 'stage45':preview45=v==='out';cue45();renderOut45();break
 case 'artZoom':case 'zoom45':preview45=false;zoom45=k==='artZoom'?(zoom45==='plus'?'window':'plus'):v;cue45();renderOut45();break
 default:if(preview45&&$('artCanvas')&&['artAdd','artDemo','artLayer','artClone','artPick','artDel','many43','artCenter','artUndo','artRedo','artPlace44'].includes(k)){preview45=false;cue45();queuePreview45()}return false
 }
 return true
}
