'use strict';

let lastJump={}
function rightPane(){
 renderAttachments()
 if(!doc)return
 let picsArea=q('#attachments .photos'),head=q('#attachments .sectionHead'),area=$('attachments')
 if(!area)return
 if(batchSet?.id!==doc.id)batchSet=null
 if(picsArea){picsArea.style.gridTemplateColumns=p.thumbCols==='auto'?'repeat(auto-fit,minmax(min(119px,100%),1fr))':'repeat('+p.thumbCols+',minmax(0,1fr))';picsArea.classList.toggle('many',p.thumbCols==='3');for(let im of qa('img',picsArea))im.style.objectFit=p.fitThumb}
 if(head){
 head.insertAdjacentHTML('beforeend',B('batch',batchSet?'X':'SquareCheck',batchSet?'結束':'多選','tiny '+(batchSet?'on':'muted'),'批次處理圖片')+B('displayFiles','Settings2','','tiny muted','圖片顯示設定'))
 for(let n of qa('[data-file]',area)){
 let f=att(n.dataset.file);if(!f||!isImg(f))continue
 let count=doc.body.split(marker(f.id)).length-1
 if(n.matches('.photo')){q('.reficon',n)?.remove();if(count)n.insertAdjacentHTML('beforeend',B('atText:'+f.id,'Link2',String(count),'tiny linkNum','定位正文 · '+count+' 處引用'))}
 if(batchSet){let on=batchSet.has(f.id);n.classList.toggle('batchOn',on);n.insertAdjacentHTML('beforeend',B('pickOne:'+f.id,on?'Check':'Square','','tiny pickOne '+(on?'primary':''),'選取 '+photoName(f),'aria-pressed="'+on+'"'));let t=q('[data-a^="preview:"]',n);if(t)t.dataset.a='pickOne:'+f.id}
 }
 if(batchSet)head.insertAdjacentHTML('afterend','<div class="batchActions">'+B('batchAll','CheckCheck','全選','tiny accent')+'<small class="grow">已選 '+batchSet.size+'</small>'+B('batchInsert','ImagePlus','','tiny','依選擇順序插入正文')+B('batchZip','FileArchive','','tiny','下載所選 ZIP')+B('batchClear','Trash2','','tiny danger','解除所選附件連結')+'</div>')
 }
}
function beginBatch(){
 batchSet=new Set();batchSet.id=doc.id;attFilter='image';p.thumb=true;rightPane();panel('right',true);save()
}
async function batchRun(k){
 if(!batchSet?.size)return toast('請先選擇圖片。','Info')
 let files=[...batchSet].map(id=>att(id)).filter(Boolean),count=files.length
 if(k==='batchInsert'){batchSet=null;insert(files.map(x=>marker(x.id)).join(''));toast('已依選擇順序插入 '+count+' 張圖片','Check',B('undo','Undo2','復原','tiny on'))}
 else if(k==='batchClear'){let total=refs42().filter(x=>batchSet.has(x.id)).length
 ask('解除 '+count+' 個附件連結？','<p>將同時移除正文內的 '+total+' 處圖片引用。原始檔案會保留。</p><pre class="diff">'+files.map(x=>E(x.name)).join('\n')+'</pre>','解除連結',()=>{
 edit(d=>{for(let f of files){d.body=d.body.split(marker(f.id)).join('');for(let r in d.views)if(r.startsWith(f.id+'_'))delete d.views[r]}
 d.files=d.files.filter(x=>!files.includes(x));batchSet=null});toast('已解除附件連結','Check',B('undo','Undo2','復原','sm on'))},true)}
 else if(scene)toast('情境模擬不會寫入檔案。');else exportBatch(files)
}
function displayFiles(){dialog('圖片與預覽偏好','<div class="stack">'+F('附件顯示方式',S('ftView',{auto:'自動調整欄數',1:'大型 · 一欄',2:'標準 · 兩欄',3:'精簡 · 三欄',list:'清單'},p.thumb?p.thumbCols:'list'))+F('圖片縮圖',S('ftFit',{cover:'填滿並置中裁切',contain:'完整呈現原圖'},p.fitThumb))+'<div class="layoutDemo" id="ftEg"></div>'+C('readClose','點擊遮罩關閉唯讀預覽',p.readClose)+hint('適用於圖片、文件與程式碼唯讀預覽。編輯、OCR 和確認對話框需明確關閉。')+'</div>',cancel()+primary('ftApply','套用','Check'),445,'Settings2')
 let sync=()=>{let n=val('ftView'),eg=$('ftEg'),cols=Number(n)||2;eg.style.gridTemplateColumns='repeat('+cols+',1fr)';eg.innerHTML=n==='list'?imgs().slice(0,2).map(f=>'<small>'+E(f.name)+'</small>').join(''):['light','rail','time'].slice(0,cols).map(s=>'<img src="'+pics[s]+'" alt="">').join('');for(let img of qa('img',eg))img.style.objectFit=val('ftFit')}
 $('dc').oninput=sync;sync()
}
function scanFilter(){return 'grayscale('+(checked('scanGray')?1:0)+') contrast('+(checked('scanContrast')?1.65:1)+') invert('+(checked('scanInvert')?1:0)+')'}
function upgradeOCR(o){
 let group=q('.ocrColumns')
 q('.sourceColumn').insertAdjacentHTML('afterend','<div tabindex="0" role="separator" aria-label="調整 OCR 對照寬度" aria-orientation="vertical" aria-valuemin="35" aria-valuemax="68" id="scanSplit" title="拖曳或按方向鍵調整，按兩下復原"></div>')
 q('.scanFoot').insertAdjacentHTML('beforebegin','<div class="resultOpts preOCR">'+C('scanGray','灰階')+C('scanContrast','增強對比')+C('scanInvert','反相')+B('scanSuggest','ScanEye','建議範圍','tiny accent')+'</div>')
 q('.resultOpts:not(.preOCR)').insertAdjacentHTML('beforeend',C('cleanNum','數字符號',true))
 q('#scanCount').insertAdjacentHTML('beforebegin',B('toggleRaw','','原始','tiny accent','檢視原始辨識文字','id="scanMode"'))
 $('moreScan').insertAdjacentHTML('beforeend',B('insertSelection','TextSelect','插入選取文字','tiny accent'))
 let sep=$('scanSplit'),adjust=n=>{let h=clamp(Math.round(n),35,68);sep.setAttribute('aria-valuenow',h);group.style.setProperty('--share',h+'%');drawCrop(o)}
 adjust(p.splitOCR||54)
 sep.onpointerdown=e=>{e.preventDefault();sep.setPointerCapture(e.pointerId);sep.onpointermove=e=>adjust((e.clientX-group.getBoundingClientRect().left)/group.clientWidth*100);sep.onlostpointercapture=()=>{sep.onpointermove=null;p.splitOCR=+sep.ariaValueNow;save()}}
 sep.ondblclick=()=>{adjust(54);p.splitOCR=54;save()}
 sep.onkeydown=e=>{if(['ArrowLeft','ArrowRight','Home','End','Enter'].includes(e.key)){e.preventDefault();adjust(e.key==='Enter'?54:e.key==='Home'?35:e.key==='End'?68:(+sep.ariaValueNow+(e.key==='ArrowRight'?2:-2)));p.splitOCR=+sep.ariaValueNow;save()}}
 for(let n of qa('.preOCR input'))n.onchange=()=>{$('scanImage').style.filter=scanFilter();scanMessage(o.demo?'範例展示影像處理效果。可切換至離線引擎實際辨識。':'已更新預處理，按「重新辨識」套用。')}
 for(let k of ['cleanNum','keepLines','cleanCJK'])$(k).onchange=()=>{if(o.showRaw)toggleRaw(o);o.input.value=cleanScan(o.dirty?o.edited:o.raw);ocrCount()}
}
function toggleRaw(o){
 if(!o.raw||o.busy)return
 if(o.showRaw){o.input.value=o.previous??cleanScan(o.raw);o.showRaw=false}else{o.previous=o.input.value;o.input.value=o.raw;o.showRaw=true}
 $('scanMode').textContent=o.showRaw?'返回校對':'原始';ocrCount();o.input.readOnly=o.showRaw
}
function guessCrop(o){
 if(o.f.src==='time')o.box={...timeRows}
 else{
 let im=$('scanImage');if(!im.naturalWidth)return
 let c=document.createElement('canvas');c.width=300;c.height=Math.min(500,Math.max(60,Math.round(300*im.naturalHeight/im.naturalWidth)))
 let g=c.getContext('2d');g.drawImage(im,0,0,c.width,c.height)
 let d=g.getImageData(0,0,c.width,c.height).data,l=c.width,t=c.height,r=0,b=0
 for(let y=2;y<c.height-2;y++)for(let x=2;x<c.width-2;x++){
 let a=(x+c.width*y)*4;if(Math.abs(d[a]-d[a+4])+Math.abs(d[a+1]-d[a+5])+Math.abs(d[a+2]-d[a+6])>165){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)}}
 if(r-l<10||b-t<5)return scanMessage('找不到清楚的文字邊界，請改用框選。','warn')
 let x=Math.max(0,(l-6)/c.width),y=Math.max(0,(t-6)/c.height)
 o.box={x,y,w:Math.min(1-x,(r-l+12)/c.width),h:Math.min(1-y,(b-t+12)/c.height)}
 }
 regionChanged(o)
}
function fileAction(k,v,a,f){
 let o=ocrSession
 switch(k){
 case 'displayFiles':displayFiles();break
 case 'ftApply':p.thumb=val('ftView')!=='list';p.thumbCols=p.thumb?val('ftView'):'auto';p.fitThumb=val('ftFit');p.readClose=checked('readClose');closeDialog();rightPane();save();break
 case 'atFile':closeDialog();attFilter='image';rightPane();panel('right',true);jump42(q('#attachments [data-file="'+v+'"]'));break
 case 'atText':{closeDialog();let refs=qa('#body [data-pic="'+v+'"]');if(!refs.length){toast('尚未插入正文。','Info',B('insert:'+v,'ImagePlus','插入正文','sm on'));break}
 if(overlay){overlay='';layout()}let num=(lastJump[v]??-1)+1;lastJump[v]=num%refs.length;jump42(refs[lastJump[v]]);toast('正文引用 '+(lastJump[v]+1)+' / '+refs.length,'Locate',refs.length>1?B('atText:'+v,'ArrowRight','下一處','sm on'):'');break}
 case 'batch':if(batchSet){batchSet=null;rightPane()}else beginBatch();break
 case 'pickOne':if(batchSet){if(batchSet.has(v))batchSet.delete(v);else batchSet.add(v);let y=$('attachments').scrollTop;rightPane();$('attachments').scrollTop=y}break
 case 'batchAll':if(batchSet.size===imgs().length)batchSet.clear();else imgs().forEach(f=>batchSet.add(f.id));rightPane();break
 case 'batchInsert':case 'batchZip':case 'batchClear':batchRun(k);break
 case 'toggleRaw':toggleRaw(o);break
 case 'rawResult':replaceOCR(()=>{o.showRaw=false;$('scanMode').textContent='原始';o.dirty=false;o.stale=false;o.input.value=o.raw;$('cleanCJK').checked=$('cleanNum').checked=false;$('keepLines').checked=true;ocrCount()});break
 case 'scanSuggest':guessCrop(o);break
 case 'insertSelection':{let t=o.input,s=t.value.slice(t.selectionStart,t.selectionEnd);if(!s.trim()||o.busy||o.stale)return toast('請先在辨識結果中選取文字。','Info')||true
 if(lim(doc.body+s))return toast('超出字數上限，請縮短選取範圍。','Info')||true
 if(o.native&&(o.doc!==doc||o.revision!==doc.rev))return toast('草稿已變更，請先複製選取文字並重新核對。','Info')||true
 closeDialog();insert(s,o.native?o.cursor:cursor);break}
 default:return false
 }return true
}
