'use strict';

let boardState,boardMedia={},artHistory=[],artRedo=[],artPick=0,artId='',artScale=1
function boardDemo(){
 return {bg:'#e6f0ee',grid:true,snap:true,items:[
 {kind:'image',src:'light',x:55,y:81,w:529,h:353,rot:-4,color:'#ffffff',name:'鼻頭角燈塔'},
 {kind:'image',src:'rail',x:545,y:228,w:406,h:271,rot:5,color:'#ffffff',name:'海岸列車'},
 {kind:'text',text:'海風與慢車',x:592,y:34,w:344,h:72,rot:0,color:'#163f4b',size:46},
 {kind:'text',text:'瑞芳   /   鼻頭角   /   南雅',x:600,y:103,w:340,h:43,rot:0,color:'#226860',size:21},
 {kind:'arrow',x:656,y:153,w:135,h:52,rot:13,color:'#da613b'},
 {kind:'note',text:'17:15  回程\n記得預留轉車時間',x:240,y:391,w:279,h:106,rot:-6,color:'#ffdf8c',size:23}
 ]}
}
async function cacheMedia(){
 await Promise.all(['light','rail','time'].map(async k=>{boardMedia[k]=await loadImage(pics[k])}))
}
function boardDraw(b=boardState,canvas=null,raw=false,padX=0,padY=0){
 if(!canvas)return output45(b).canvas.toDataURL('image/png')
 const dest=canvas||document.createElement('canvas'),g=dest.getContext('2d')
 dest.width=1500+padX*2;dest.height=840+padY*2;g.translate(padX,padY);g.scale(1.5,1.5);if(!raw){g.fillStyle=b.bg;g.fillRect(0,0,1000,560)}
 if(!raw&&b.grid){g.fillStyle='#6a7a8f55';for(let y=0;y<560;y+=20)for(let x=0;x<1000;x+=20)g.fillRect(x,y,1.7,1.7)}
 for(let z of b.items){
 let {kind,x,y,w,h,color}=z
 g.save();g.translate(x+w/2,y+h/2);g.rotate((z.rot||0)*Math.PI/180);g.translate(-w/2,-h/2)
 g.fillStyle=color;g.strokeStyle=color;g.lineCap='round';g.lineJoin='round';g.lineWidth=5
 if(kind==='image'||kind==='note'){
 g.save();g.shadowBlur=18;g.shadowColor='#1d304138';g.shadowOffsetY=7;g.fillRect(0,0,w,h);g.restore()
 }
 if(kind==='image'){
 let media=boardMedia[z.src]
 if(media){let a=w-16,c=h-16,r=Math.max(a/media.width,c/media.height),cw=media.width*r,ch=media.height*r
 g.beginPath();g.rect(8,8,a,c);g.clip();g.drawImage(media,(w-cw)/2,(h-ch)/2,cw,ch)}
 }else if(kind==='arrow'){g.beginPath();g.moveTo(4,4);g.quadraticCurveTo(w*.4,-4,w-7,h-6);g.moveTo(w-29,h-6);g.lineTo(w-6,h-6);g.lineTo(w-11,h-25);g.stroke()}
 else if(kind==='ring'){g.beginPath();g.ellipse(w/2,h/2,w/2-4,h/2-4,0,0,Math.PI*2);g.stroke()}
 else if(kind==='box'){g.strokeRect(3,3,w-6,h-6)}
 else{let size=z.size||24;g.beginPath();g.rect(0,0,w,h);g.clip();g.font='600 '+size+'px '+fontCSS.ui;g.fillStyle=kind==='note'?'#24293b':color;g.textBaseline='middle';let m=kind==='note'?15:3,y=m+size*.62
 for(let line of (z.text||'').split('\n')){let part='';for(let ch of line){if(part&&g.measureText(part+ch).width>w-2*m){g.fillText(part,m,y);part='';y+=size*1.35}part+=ch}g.fillText(part,m,y);y+=size*1.35}}
 g.restore()
 }

}
function makeBoardFile(b,name,id=uid()){
 const data=boardDraw(b)
 return {id,kind:'image',board:copy(b),src:data,size:Math.floor(data.length*.75),name,mode:'paste',pasted:true,path:'草稿儲存區／'+name}
}
function prev_openBoard(f=null,demo=false){
 artId=f?.id||'';boardState=f?copy(f.board):demo?boardDemo():{bg:'#f5f6fa',snap:true,grid:true,items:[]}
 initCanvas45(f);artPick=boardState.items.length-1;artHistory=[];artRedo=[];artScale=1
 for(let o of boardState.items)if(o.kind==='image'&&!boardMedia[o.src]){let b=boardState;loadImage(pics[o.src]||o.src).then(i=>{boardMedia[o.src]=i;if(b===boardState&&$('artCanvas'))boardPaint()}).catch(()=>toast('無法載入畫布圖層。','Info'))}
 dialog('自由畫布 <small>· 1000 × 560</small>','<div class="artbar">'+B('artAdd:image','ImagePlus','圖片','sm outline')+B('artAdd:text','Type','文字','sm')+B('artAdd:note','StickyNote','便箋','sm')+B('artAdd:arrow','MoveUpRight','箭頭','sm')+B('artAdd:ring','Circle','','sm','圈選')+B('artAdd:box','Square','','sm','矩形')+sep+B('artUndo','Undo2','','sm','復原（Ctrl+Z）')+B('artRedo','Redo2','','sm','重做（Ctrl+Y）')+'<span class="grow"></span>'+B('artDemo','LayoutTemplate','載入範例','sm accent')+B('artZoom','ZoomIn','','sm','切換縮放')+B('artPNG','Download','','sm','匯出 PNG')+'</div><div class="artColumns"><div id="artWrap"><div id="artSheet"><canvas id="artCanvas"></canvas><div id="hitArea"></div><div id="artBlank">'+I('PanelsTopLeft',33)+'<strong>從一張圖開始</strong><div class="row">'+B('artAdd:image','ImagePlus','選擇圖片','on')+B('artDemo','LayoutTemplate','海岸範例','outline')+'</div></div></div></div><div id="props"></div></div><div class="artbar bottom">'+C('artGrid','格線',boardState.grid)+C('artSnap','吸附',boardState.snap)+'<label class="row">背景 <input type="color" id="artBG" value="'+boardState.bg+'"></label><span class="grow"></span><small>拖曳移動，右下角縮放。方向鍵微調，Shift 加速。</small></div><input type="file" accept="image/png,image/jpeg,image/webp" hidden id="artFile">','<small class="grow">畫布可重疊圖層，原始附件會保留。</small>'+cancel()+primary('artApply',f?'儲存畫布':'插入正文','Check'),1170,'PanelsTopLeft','artDialog')
 $('artGrid').onchange=$('artSnap').onchange=$('artBG').onchange=()=>{snapshotArt();Object.assign(boardState,{grid:checked('artGrid'),snap:checked('artSnap'),bg:val('artBG')});boardPaint()}
 $('artFile').onchange=async e=>{let f=e.target.files[0],b=boardState;if(!f)return;if(!/^image\/(png|jpeg|webp)$/.test(f.type)||f.size>12582912)return toast('請使用 12 MB 以內的 PNG、JPEG 或 WebP 圖片。','Info')
 try{let src=await dataURL(f);if($('artFile')&&boardState===b)await addArtPhoto(src,f.name)}catch{toast('無法讀取圖片。','Info')}}
 artRefresh()
}
function boardPaint(){if(!$('artCanvas'))return;queuePreview45();boardDraw(boardState,$('artCanvas'));hide('artBlank',!!boardState.items.length)
 q('[data-a=artUndo]').disabled=!artHistory.length;q('[data-a=artRedo]').disabled=!artRedo.length
 $('artGrid').checked=boardState.grid;$('artSnap').checked=boardState.snap;$('artBG').value=boardState.bg
}
function snapshotArt(){artHistory.push(copy(boardState));if(artHistory.length>30)artHistory.shift();artRedo=[];modeGuard=true}
const artNames={image:'圖片',note:'便箋',text:'文字',arrow:'箭頭',ring:'圓形',box:'矩形'}
function artFit(z){z.w=clamp(Math.round(z.w),44,1000);z.h=clamp(Math.round(z.h),32,560);z.x=clamp(Math.round(z.x),0,1000-z.w);z.y=clamp(Math.round(z.y),0,560-z.h)}
function artStyle(btn,z){Object.assign(btn.style,{left:z.x/10+'%',top:z.y/5.6+'%',width:z.w/10+'%',height:z.h/5.6+'%',transform:'rotate('+z.rot+'deg)'})}
function prev_artRefresh(){
 if(!$('artCanvas'))return
 boardPaint()
 let a=boardState.items;artPick=Math.min(artPick,a.length-1);let z=a[artPick]
 html('hitArea',a.map((o,i)=>'<button class="artObj '+(i===artPick?'picked':'')+'" aria-label="'+E(artNames[o.kind]+' '+(i+1))+'"><i></i></button>').join(''))
 qa('.artObj').forEach((el,i)=>{
 let obj=a[i];artStyle(el,obj)
 el.onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();el.focus({preventScroll:true});el.setPointerCapture(e.pointerId)
 artPick=i;qa('.artObj').forEach((x,j)=>x.classList.toggle('picked',j===i));let {x,y,w,h}=obj,rect=$('artSheet').getBoundingClientRect(),resize=e.target.tagName==='I',started=false
 el.onpointermove=ev=>{let dx=(ev.clientX-e.clientX)*1000/rect.width,dy=(ev.clientY-e.clientY)*560/rect.height
 if(!started){if(Math.hypot(dx,dy)<2)return;started=true;snapshotArt()}
 let step=boardState.snap&&!ev.altKey?10:1,j=n=>Math.round(n/step)*step
 if(resize){obj.w=j(w+dx);obj.h=obj.kind==='image'&&!ev.shiftKey?Math.round(obj.w*h/w):j(h+dy)}else{obj.x=j(x+dx);obj.y=j(y+dy)}
 artFit(obj);artStyle(el,obj);boardPaint()}
 el.onlostpointercapture=()=>{el.onpointermove=null;artRefresh();qa('.artObj')[i]?.focus({preventScroll:true})}}
 el.onclick=e=>{if(!e.detail){artPick=i;artRefresh()}}
 })
 html('props','<strong>圖層 <small>· '+a.length+'</small></strong><div id="layers">'+(a.map((o,i)=>B('artPick:'+i,o.kind==='image'?'Image':o.kind==='note'?'StickyNote':o.kind==='text'?'Type':'Shapes','<span class="ellipsis grow">'+E(o.text||o.name||artNames[o.kind])+'</span>'+(i===artPick?I('Check',13):''),'sm '+(i===artPick?'on':''))).reverse().join('')||'<small>新增物件後可調整順序。</small>')+'</div>'+(z?'<div class="artbar">'+B('artLayer:up','BringToFront','','tiny','上移一層')+B('artLayer:down','SendToBack','','tiny','下移一層')+B('artClone','CopyPlus','','tiny','複製圖層')+B('artDel','Trash2','','tiny danger','刪除圖層')+'</div>'+(z.text!=null?'<textarea id="artText" rows="2" aria-label="圖層文字" maxlength="230">'+E(z.text)+'</textarea>'+rangeCtrl('artSize','字級',12,84,z.size):'')+rangeCtrl('artRot','旋轉',-180,180,z.rot,1,'°')+'<div class="artbar"><label class="row">顏色 <input type="color" id="artColor" value="'+z.color+'"></label>'+B('artCenter','AlignCenter','置中','sm')+'</div><div class="artNums">'+['x','y','w','h'].map((k,j)=>F(['X','Y','寬','高'][j],'<input id="art'+k+'" type="number" step="1" value="'+z[k]+'">')).join('')+'</div>':''))
 if(q('.on',$('layers')))$('layers').scrollTop=q('.on',$('layers')).offsetTop-40
 if(z)for(let [field,k] of Object.entries({artSize:'size',artText:'text',artColor:'color',artRot:'rot',artx:'x',arty:'y',artw:'w',arth:'h'})){
 let e=$(field);if(e){let started=false;e.oninput=()=>{if(!started){snapshotArt();started=true}z[k]=['text','color'].includes(k)?e.value:+e.value;artFit(z);updateRanges();artStyle(q('.artObj.picked'),z);boardPaint();if(k==='text')q('#layers .on .grow').textContent=z[k]};e.onchange=()=>{started=false;if(k.length===1)e.value=z[k]}}}
}
function addArt(kind,more={}){
 if(boardState.items.length>=32)return toast('每幅畫布最多 32 個圖層。','Info')
 snapshotArt();let len=boardState.items.length,base={kind,x:180+len%6*30,y:120+len%6*26,w:280,h:96,color:'#194e62',rot:0}
 let opt=({note:{color:'#ffe3a2',text:'記得帶上相機',size:24,h:136},text:{text:'旅程筆記',size:36},image:{w:365,h:229,color:'#ffffff'},arrow:{w:190,h:80,color:'#e26638'},ring:{h:175,color:'#e26638'},box:{h:135,color:'#6441c4'}})[kind]
 let z={...base,...opt,...more};artFit(z);boardState.items.push(z);artPick=len;artRefresh();if($('artText'))$('artText').select()
}
async function addArtPhoto(src,name){
 let s=boardState,im=boardMedia[src]||await loadImage(pics[src]||src)
 if(s!==boardState||!$('artCanvas'))return
 if(!scene&&!['light','rail','time'].includes(src)){
  // Take a bounded, self-contained snapshot. No layer points to an external path.
  const ratio=Math.min(1,1500/im.width,840/im.height),c=document.createElement('canvas')
  c.width=Math.max(1,Math.round(im.width*ratio));c.height=Math.max(1,Math.round(im.height*ratio))
  c.getContext('2d').drawImage(im,0,0,c.width,c.height)
  src=c.toDataURL('image/webp',.95);im=await loadImage(src)
  if(s!==boardState||!$('artCanvas'))return
 }
 boardMedia[src]=im;let w=Math.min(425,350*im.width/im.height)
 addArt('image',{name,src,w,h:Math.min(355,w*im.height/im.width)})
}
function artAction(k,v,a,f){
 if(k==='board'||k==='editBoard'){openBoard(f);return true}
 if(!k.startsWith('art')||!$('artCanvas'))return false
 let ar=boardState.items,z=ar[artPick]
 switch(k){
 case 'artAdd':if(v!=='image')addArt(v);else menu(a,'加入圖片',[['artImport','FolderOpen','從本機選擇…'],'-',...imgs().filter(o=>!o.board).map(o=>['artFrom:'+o.id,'Image',photoName(o)]),['artSample:light','Camera','範例 · 燈塔'],['artSample:rail','Camera','範例 · 列車']]);break
 case 'artFrom':if(!scene)canvasAttachment(f);else addArtPhoto(f.src,f.name).catch(nativeFailure);break
 case 'artSample':addArtPhoto(v,imageNames[v]);break
 case 'artImport':$('artFile').click();break
 case 'artPick':artPick=+v;artRefresh();break
 case 'artLayer':{let next=artPick+(v==='up'?1:-1);if(!ar[next])break;snapshotArt();ar.splice(next,0,ar.splice(artPick,1)[0]);artPick=next;artRefresh();break}
 case 'artClone':if(z){let t=copy(z);t.x+=25;t.y+=20;addArt(z.kind,t)}break
 case 'artCenter':snapshotArt();z.x=Math.round((1000-z.w)/2);artRefresh();break
 case 'artDel':snapshotArt();ar.splice(artPick,1);artPick=ar.length-1;artRefresh();break
 case 'artDemo':{
 if(!boardMedia.light||!boardMedia.rail){
  const original=boardState;
  prepareSamples().then(()=>{if($('artCanvas')&&original===boardState)act('artDemo')},nativeFailure);return true
 }
 snapshotArt();boardState={...boardDemo(),output45:copy(boardState.output45)};artPick=boardState.items.length-1;artRefresh();break}
 case 'artUndo':case 'artRedo':{let [from,to]=k==='artUndo'?[artHistory,artRedo]:[artRedo,artHistory];if(!from.length)break;to.push(copy(boardState));boardState=from.pop();artPick=boardState.items.length-1;artRefresh();break}
 case 'artZoom':artScale=artScale===1?1.5:1;$('artSheet').style.width=artScale*100+'%';break
 case 'artPNG':if(!scene)exportCanvas();else toast('情境模擬不會寫入檔案。');break
 case 'artApply':{
 if(!ar.length)return toast('請先加入一個圖層。','Info')||true
 if(!artId&&doc.files.length>=48)return toast('附件數量已達上限。','Info')||true
 if(!scene){applyCanvas();break}
 let prior=att(artId),name=prior?.name||uniqueName('自由畫布.png',doc.files),file=makeBoardFile(boardState,name,prior?.id)
 closeDialog();isMDPreview=false;let pos=clamp(cursor,0,doc.body.length)
 edit(d=>{if(prior){Object.assign(prior,file);return}d.files.push(file);d.body=d.body.slice(0,pos)+marker(file.id)+d.body.slice(pos);cursor=pos+marker(file.id).length})
 jump42(q('#body [data-pic="'+file.id+'"]'));toast(prior?'畫布已更新':'已插入自由畫布','Check',B('undo','Undo2','復原','tiny'));break}
 default:return false
 }return true
}
document.addEventListener('keydown',e=>{
 if(!$('artCanvas')||$('exitGuard')||!$('menu').hidden||e.target.matches('input,textarea,select')||e.isComposing)return
 let z=boardState.items[artPick],k=e.key,step=e.shiftKey?10:1
 if((e.ctrlKey||e.metaKey)&&['z','y','d'].includes(k)){e.preventDefault();act(k==='d'?'artClone':k==='y'||e.shiftKey?'artRedo':'artUndo');return}
 if(!z)return
 if(k==='Delete'){e.preventDefault();act('artDel');return}
 if(!k.startsWith('Arrow'))return;e.preventDefault();snapshotArt();if(k==='ArrowLeft')z.x-=step;if(k==='ArrowRight')z.x+=step;if(k==='ArrowUp')z.y-=step;if(k==='ArrowDown')z.y+=step;artFit(z);artRefresh();q('.artObj.picked')?.focus({preventScroll:true})
},true)
