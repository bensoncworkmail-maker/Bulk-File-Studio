'use strict';

// Shared, read-only viewer. Wait for a usable frame before switching.
let pending44=0,delay44=0,decoding44=null,viewerCache44=new Map(),gallerySerial44=0,aim44=null
function clearPreview44(){
 pending44++;delay44=0;aim44=null;decoding44=null;viewerCache44.clear();$('loading44')?.remove()
}
function closeDialog(back=false){
 if(!$('veil').hidden||decoding44){
 let reset=!!$('pic')||!!$('ocrText')||!!decoding44||!!$('pdf')
 clearPreview44();base44_closeDialog(back)
 if(reset&&!$('pic')&&!$('ocrText')){currentPic=null;wsFiles=null}
 }
}
function preview(f,how=p.preview,restricted=false){
 if(!scene&&!api.gallery&&!restricted)return base44_preview(f,how,restricted)
 if(!f||!isImg(f)||!['inline','window'].includes(how)||f.lost)return base44_preview(f,how,restricted)
 let key=++pending44,src=getSrc(f),old=!!$('pic'),full=old&&$('dialog').classList.contains('full'),frame=boardMedia[f.src]||viewerCache44.get(src)
 aim44=f;decoding44=f
 function show(im){
 if(key!==pending44||!decoding44)return
 decoding44=null;$('loading44')?.remove()
 if(!im?.naturalWidth){aim44=null;if(api.gallery&&!old)return api.dismiss();return toast('無法載入圖片，已保留目前畫面。','CircleAlert')}
 if(!boardMedia[f.src]){viewerCache44.set(src,im);while(viewerCache44.size>3)viewerCache44.delete(viewerCache44.keys().next().value)}
 if(old&&$('pic')&&currentPic){
 currentPic=f
 const list=imgs(),idx=list.indexOf(f),stage=$('canvas')
 let picture=$('pic')
 if(picture!==im){
 im.alt=photoName(f);im.id='pic';im.draggable=false;im.dataset.file=f.id;im.ondblclick=()=>resizePic(zoom===1?'fit':'actual');picture.replaceWith(im)
 }
 html('heading','<span class="ellipsis">'+E(photoName(f))+'</span><small class="dim44">'+(idx+1)+' / '+list.length+'　<span id="picDim"></span></small>')
 qa('.film button').forEach((b,i)=>{b.classList.toggle('on',i===idx);if(i===idx)b.scrollIntoView({inline:'nearest',block:'nearest'})})
 for(let btn of qa('#df [data-a^="ocr:"],#df [data-a^="am:"]'))btn.dataset.a=btn.dataset.a.split(':')[0]+':'+f.id
 stage.scrollLeft=stage.scrollTop=0
 }else{
 base44_preview(f,how,restricted)
 let pic=$('pic');if(!pic)return
 im.id='pic';im.draggable=false;im.alt=photoName(f);im.dataset.file=f.id;im.ondblclick=()=>resizePic(zoom===1?'fit':'actual');pic.replaceWith(im);gallerySerial44++
 }
 $('dialog').classList.toggle('full',full);html('picDim',im.naturalWidth+' × '+im.naturalHeight+' px　'+mb(f.size));resizePic('fit')
 $('canvas').setAttribute('aria-busy','false')
 }
 function loading(){
 if(key!==pending44||!decoding44)return
 $('loading44')?.remove();let el=document.createElement('div');el.id='loading44';el.setAttribute('role','status');el.innerHTML=I('RefreshCw',14)+'載入圖片中…'+X('cancelLoad44','取消載入');document.body.append(el)
 }
 if(frame?.naturalWidth&&!delay44)return show(frame)
 setTimeout(loading,145)
 const wait=delay44;delay44=0
 if(wait)setTimeout(()=>show(frame),wait)
 else return (async()=>{try{let pic=await loadImage(src);if(api.gallery&&!old){
 // The unattached Windows surface cannot rely on a compositor decode callback.
 const probe=document.createElement('canvas');probe.width=probe.height=1
 probe.getContext('2d',{willReadFrequently:true}).drawImage(pic,0,0,1,1)
 }else await pic.decode();
 show(pic)}catch{show(null)}})()
}
function cancelLoad44(){pending44++;decoding44=null;aim44=currentPic;$('loading44')?.remove();if(!$('pic')){wsFiles=null;if(api.gallery)api.dismiss()}}
window.addEventListener('keydown',e=>{if(decoding44&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();cancelLoad44()}},true)
function galleryAction44(k,v,a,f){
 if(k==='cancelLoad44'){cancelLoad44();return true}
 if(['prevPic','nextPic'].includes(k)&&$('pic')){
 let all=imgs(),ix=all.indexOf(aim44||currentPic)
 preview(all[(ix+(k==='nextPic'?1:-1)+all.length)%all.length],'inline');return true
 }
 if(decoding44&&!['inline','window'].includes(k))cancelLoad44()
 return false
}
window.addEventListener('resize',()=>{if($('pic'))resizePic('fit')})
