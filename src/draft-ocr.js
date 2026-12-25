'use strict';
let ocrSession,scanWorker,scanTimer,ocrModels={}
const ocrLanguages={auto:'自動',chi_tra:'繁體中文',chi_sim:'簡體中文',eng:'英文'}
const boxAll=()=>({x:0,y:0,w:1,h:1}),timeRows={x:.052,y:.286,w:.883,h:.592},timeOne={x:.067,y:.441,w:.853,h:.128}
function pickScan(){
 if(!pics.time&&!scene)return prepareSamples().then(pickScan).catch(nativeFailure)
 let files=imgs()
 dialog('選擇圖片','<div class="stack tight"><strong>這份草稿</strong>'+(files.map(f=>B('ocr:'+f.id,'','<img src="'+getSrc(f)+'" alt=""><span class="grow ellipsis">'+E(photoName(f))+'<small>'+extSafe(f)+' · '+mb(f.size)+'</small></span>'+I('ChevronRight'),'option pickpic')).join('')||'<small>目前沒有圖片。</small>')+'<hr>'+B('tryOCR','','<img src="'+pics.time+'" alt=""><span class="grow">接駁車時刻表<small>試用範例 · 拖曳框選站名與時間</small></span>'+I('ScanText'),'option pickpic')+hint('英文及數字可使用內嵌引擎離線辨識。中文時刻表內建示範結果。自選中文圖片可使用 Windows OCR 或載入本機語言檔。')+'</div>',cancel(),462,'ScanText')
}
function stopScan(){
 clearTimeout(scanTimer)
 if(scanWorker){scanWorker.terminate();scanWorker=null}
 if(ocrSession){ocrSession.busy=false;ocrSession.gen++}
}
function ocrAlive(o){return o===ocrSession&&!!$('ocrText')&&o.input===$('ocrText')}
function scanSource(o){
 let lang=val('scanLang')
 if(useWindows(o,lang))return 'Windows · '+ocrLanguages[lang]
 if(o.demo)return lang==='eng'?'範例 · 英文與數字':'範例 · 時刻表文字'
 if(lang==='auto')return '離線 · '+[...Object.keys(ocrModels).map(k=>ocrLanguages[k]),'英文'].join('、')
 return '離線 · '+ocrLanguages[lang]
}
function useWindows(o,lang){
 return o.native&&lang!=='eng'&&!(lang==='auto'?Object.keys(ocrModels).length:ocrModels[lang])
}
function runOCR(f,toNote=false,opts={}){
 if(!f)return
 if(!scene&&!opts.source&&!opts.sample)return nativeOCR(f,toNote)
 let fromViewer=!!$('pic'),demo=f.src==='time'&&!opts.real
 stopScan()
 let o=ocrSession={f,doc,revision:doc.rev,cursor,native:!!opts.source,source:opts.source||getSrc(f),box:{...opts.box||boxAll()},zoom:1,dirty:false,raw:'',last:'',demo,manual:false,gen:0,busy:false,language:opts.lang||'auto',fail:!!opts.failed,blank:!!opts.blank}
 let controls=B('cropPreset:all','Scan','全圖','sm','還原整張圖片')+B('cropPreset:box','Crop','框選','sm','拖曳選取文字範圍')+(demo?B('cropPreset:rows','Rows3','班次','sm','選取班次表'):'')
 let source='<div class="sourceColumn"><div class="scanActions">'+controls+'<span class="grow"></span>'+B('cropZoom:out','Minus','','tiny','縮小原圖')+B('cropZoom:fit','','100%','tiny','符合視窗','id="scanZoom"')+B('cropZoom:in','Plus','','tiny','放大原圖')+'</div>'+
 '<div id="scanStage"><div id="scanSurface"><img id="scanImage" alt="'+E(photoName(f))+'" src="'+o.source+'" draggable="false"><div id="cropBox" tabindex="0" aria-label="辨識範圍。方向鍵移動，Shift 加方向鍵調整大小">'+['nw','ne','sw','se'].map(k=>'<i data-corner="'+k+'"></i>').join('')+'</div></div></div>'+
 '<div class="scanFoot"><span id="regionInfo"></span><span class="grow"></span>'+B('cropPreset:all','RotateCcw','重設範圍','tiny muted')+'</div><small>在圖片上拖曳框選，拖動選框或四角微調。方向鍵移動，按住 Shift 調整大小。</small></div>'
 let result='<div class="resultColumn"><div class="scanActions">'+S('scanLang',ocrLanguages,o.language,'aria-label="辨識語言"')+'<span class="grow"></span>'+B('readAgain','RefreshCw','重新辨識','sm outline')+'</div>'+
 '<div id="engineState" role="status"></div><div class="scanActions"><strong>辨識結果</strong><span class="grow"></span><small id="scanCount"></small>'+B('rawResult','RotateCcw','','tiny','還原最初辨識文字')+'</div>'+
 '<textarea id="ocrText" placeholder="可直接輸入或貼上文字校對" aria-label="核對辨識結果" spellcheck="false"></textarea><div class="resultOpts">'+C('cleanCJK','整理中文字間空格',!opts.raw)+C('keepLines','保留換行',true)+'</div>'+
 '<div class="row" id="moreScan">'+(demo?B('realScan','ScanText','改用離線引擎','tiny accent'):'')+B('scanData','Languages','語言檔','tiny muted')+'</div><div id="trainInfo" hidden><small>可載入 Tesseract 的 chi_tra.traineddata 或 chi_sim.traineddata，僅於本次開啟期間使用。</small><input type="file" id="trainFile" aria-label="載入本機中文語言檔" accept=".traineddata"></div></div>'
 dialog('文字辨識 <small> · OCR</small>','<div class="scanInfo"><span class="ellipsis">'+I('Image')+' '+E(photoName(f))+'</span><span id="engineLabel" class="badge"></span></div><div class="ocrColumns">'+source+result+'</div>',
 '<small class="grow hideS">'+I('LockKeyhole',14)+' 圖片只在本機處理</small>'+cancel()+B(toNote?'ocrCopy':'ocrInsert',toNote?'Copy':'TextCursorInput',toNote?'複製文字':'插入正文','outline')+primary(toNote?'ocrInsert':'ocrCopy',toNote?'插入正文':'複製文字',toNote?'TextCursorInput':'Copy'),1090,'ScanText','scanDialog',fromViewer?()=>preview(f,'inline'):null)
 o.input=$('ocrText');o.input.oninput=()=>{o.dirty=true;o.stale=false;o.edited=o.input.value;ocrCount()}
 for(let k of ['keepLines','cleanCJK'])$(k).onchange=()=>{o.input.value=cleanScan(o.dirty?o.edited:o.raw);ocrCount()}
 $('scanLang').onchange=()=>{let prev=o.language;replaceOCR(()=>{o.language=val('scanLang');readSelection(o)},()=>{$('scanLang').value=prev})}
 $('trainFile').onchange=async e=>{
  let file=e.target.files[0];if(!file||!ocrAlive(o))return
  let lang=file.name.match(/^(chi_tra|chi_sim)\.traineddata$/i)?.[1].toLowerCase()
  if(!lang||file.size>32*1024*1024||file.size<1024)return scanMessage('請選擇 32 MB 以內的中文語言檔。','warn')
  try{let bytes=new Uint8Array(await file.arrayBuffer());if(!ocrAlive(o))return
   ocrModels[lang]=bytes;hide('trainInfo');replaceOCR(()=>{o.demo=false;o.language=lang;$('scanLang').value=lang;readSelection(o)})}
  catch{scanMessage('語言檔無法讀取，請重新選擇。','warn')}
 }
 upgradeOCR(o);wireCrop(o)
 let image=$('scanImage')
 image.onload=()=>{if(ocrAlive(o))drawCrop(o)}
 image.onerror=()=>{if(ocrAlive(o))scanMessage('讀取圖片失敗，請確認原始附件。','warn')}
 drawCrop(o);readSelection(o)
}
function scanMessage(s,style=''){if($('engineState'))html('engineState',hint(E(s),style))}
function ocrCount(){
 let o=ocrSession;if(!o||!ocrAlive(o))return
 let txt=o.input.value
 html('scanCount',(o.dirty?'已編輯 · ':'')+fmt(txt.length)+' 字')
 qa('#df [data-a^="ocr"]').forEach(b=>b.disabled=!txt.trim()||o.busy||o.stale)
 q('[data-a=rawResult]').disabled=o.busy||!o.raw
 o.input.readOnly=o.busy||!!o.showRaw
 q('[data-a=readAgain]').innerHTML=I(o.busy?'X':'RefreshCw')+(o.busy?'停止':'重新辨識')
}
function cleanScan(s){
 if(checked('cleanCJK'))s=s.replace(/([\p{Script=Han}])[ \t]+(?=[\p{Script=Han}])/gu,'$1')
 if(checked('cleanNum'))s=s.replace(/(\d)\s+([%％])/g,'$1$2').replace(/([+＋])\s+(?=\d)/g,'$1');if(!checked('keepLines'))s=s.replace(/\r?\n+/g,' ')
 return s
}
function replaceOCR(fn,cancelFn){
 let o=ocrSession
 if(!o.dirty||!o.input.value.trim())return fn()
 o.proceed=fn;o.cancelFn=cancelFn
 html('engineState','<div class="hint warn">保留已校對的文字，或取代為新辨識結果？<div class="row">'+B('keepOCR','','保留文字','sm outline')+B('replaceOCR','','取代結果','sm on')+'</div></div>')
}
function sampleReading(box,lang){
 let blocks=[
 [0,60,46,580,110,'海岸線　週末接駁車'],[0,905,68,967,100,'A02'],
 ...['瑞芳車站','鼻頭角','南雅','瑞芳車站'].flatMap((name,i)=>[[i+1,155,212+i*100,155+42*name.length,256+i*100,name],[i+1,808,212+i*100,922,256+i*100,['08:40','09:20','16:30','17:15'][i]]]),
 [5,64,610,317,636,'行程草案　／　示意班次']]
 let lines={}
 for(let [r,x,y,end,bottom,t] of blocks){
  if((y+bottom)/2<box.y*660||(y+bottom)/2>(box.y+box.h)*660)continue
  if(lang==='eng'&&/\p{Script=Han}/u.test(t))continue
  let result=Array.from(t).filter((_,i)=>{let u=x+(i+.5)*(end-x)/t.length;return u>=box.x*1080&&u<=(box.x+box.w)*1080}).join('').trim()
  if(lang==='chi_sim')result=result.replace(/線/g,'线').replace(/週/g,'周').replace(/車/g,'车').replace(/頭/g,'头')
  if(result)(lines[r]??=[]).push(result.replace(/([\p{Script=Han}])(?=[\p{Script=Han}])/gu,'$1 '))
 }
 return Object.values(lines).map(a=>a.join('　')).join('\n')
}
function drawCrop(o){
 if(!ocrAlive(o))return
 let b=o.box,el=$('cropBox'),surface=$('scanSurface'),im=$('scanImage')
 surface.style.width=(100*o.zoom)+'%';html('scanZoom',Math.round(o.zoom*100)+'%')
 Object.assign(el.style,{top:b.y*100+'%',left:b.x*100+'%',width:b.w*100+'%',height:b.h*100+'%'})
 el.classList.toggle('whole',b.w>=.999&&b.h>=.999)
 html('regionInfo',(b.w>=.999&&b.h>=.999?'全圖':'選取')+' · '+(im.naturalWidth?Math.round(b.w*im.naturalWidth)+' × '+Math.round(b.h*im.naturalHeight)+' px':'載入中'))
 qa('.scanActions [data-a^="cropPreset"]').forEach(x=>x.classList.toggle('on',x.dataset.a===(b.w>=.999&&b.h>=.999?'cropPreset:all':Math.abs(b.y-timeRows.y)<.0001&&b.w===timeRows.w?'cropPreset:rows':'cropPreset:box')))
}
function regionChanged(o){
 drawCrop(o)
 if(o.dirty&&o.input.value.trim()){scanMessage('已保留校對內容。按「重新辨識」可讀取新範圍。','warn');return}
 if(o.demo)readSelection(o)
 else{stopScan();o.gen++;o.stale=true;ocrCount();scanMessage('已更新辨識範圍，按「重新辨識」套用。')}
}
function wireCrop(o){
 let stage=$('scanSurface'),target=$('cropBox'),drag
 const point=e=>{let r=stage.getBoundingClientRect();return{x:clamp((e.clientX-r.left)/r.width,0,1),y:clamp((e.clientY-r.top)/r.height,0,1)}}
 stage.onpointerdown=e=>{
  if(e.button!==0)return;e.preventDefault()
  let mode=e.target.dataset.corner||(e.target===target&&!target.classList.contains('whole')?'move':'draw')
  target.focus({preventScroll:true});stage.setPointerCapture(e.pointerId);drag={...point(e),orig:{...o.box},mode};stage.classList.add('drawing')
 }
 stage.onpointermove=e=>{
  if(!drag)return
  const s=drag,mode=s.mode,b=s.orig,c=point(e)
  if(mode==='move')o.box={...b,x:clamp(b.x+c.x-s.x,0,1-b.w),y:clamp(b.y+c.y-s.y,0,1-b.h)}
  else{let x=mode==='draw'?s.x:mode.includes('w')?b.x+b.w:b.x,y=mode==='draw'?s.y:mode.includes('n')?b.y+b.h:b.y
   o.box={x:Math.min(c.x,x),y:Math.min(c.y,y),w:Math.abs(x-c.x),h:Math.abs(y-c.y)}}
  drawCrop(o)
 }
 function stop(cancel){
  if(!drag)return
  let b=o.box,s=drag;drag=null;stage.classList.remove('drawing')
  if(cancel||b.w<.015||b.h<.02){o.box=s.orig;drawCrop(o);return}
  if(JSON.stringify(b)!==JSON.stringify(s.orig))regionChanged(o)
 }
 stage.onpointerup=()=>stop(false);stage.onlostpointercapture=stage.onpointercancel=()=>stop(true)
 target.onkeydown=e=>{
  if(drag&&e.key==='Escape'){e.preventDefault();stop(true);return}
  if(!e.key.startsWith('Arrow'))return
  e.preventDefault();let b=o.box,d=e.key==='ArrowRight'||e.key==='ArrowDown'?.015:-.015
  if(['ArrowLeft','ArrowRight'].includes(e.key)){if(e.shiftKey)b.w=clamp(b.w+d,.02,1-b.x);else b.x=clamp(b.x+d,0,1-b.w)}
  else{if(e.shiftKey)b.h=clamp(b.h+d,.02,1-b.y);else b.y=clamp(b.y+d,0,1-b.h)}
  regionChanged(o)
 }
}
async function readSelection(o){
 if(!ocrAlive(o))return
 stopScan();o.dirty=false;o.stale=false;o.raw='';o.showRaw=false;if($('scanMode'))$('scanMode').textContent='原始';o.input.value='';o.gen++
 const n=o.gen,alive=()=>ocrAlive(o)&&o.gen===n
 let lang=val('scanLang')
 html('engineLabel',scanSource(o));ocrCount()
 function finish(s,msg,kind=''){
  if(!alive())return
  stopScan();o.raw=s;o.input.value=cleanScan(s)
  scanMessage(msg,kind);ocrCount()
 }
 if(o.fail){o.fail=false;return finish('','模擬辨識中斷。原圖保留，可重試或手動輸入。','warn')}
 if(o.demo){
  let result=sampleReading(o.box,lang)
  return finish(result,result?'依框選範圍顯示時刻表示範文字，可在下方校對。':'範圍內沒有文字。請改選站名、時間或全圖。',result?'':'warn')
 }
 if(o.blank||['light','rail'].includes(o.f.src)&&!o.manual)return finish('','這張插圖沒有可辨識文字。可試用時刻表或手動輸入。')
 if(!useWindows(o,lang)&&lang!=='auto'&&lang!=='eng'&&!ocrModels[lang]){hide('trainInfo',false);return finish('','尚未載入'+ocrLanguages[lang]+'語言檔。可手動輸入，或試用時刻表範例。','warn')}
 o.busy=true;ocrCount();scanMessage('正在載入本機辨識引擎…')
 try{
  const img=await loadImage(o.source);if(!alive())return
  let b=o.box,sx=b.x*img.width,sy=b.y*img.height,w=b.w*img.width,h=b.h*img.height
  let scale=Math.min(2,3000/Math.max(w,h),Math.sqrt(5200000/Math.max(w*h,1)))
  let c=document.createElement('canvas');c.width=Math.max(1,Math.round(w*scale));c.height=Math.max(1,Math.round(h*scale))
  let ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.filter=scanFilter();ctx.drawImage(img,sx,sy,w,h,0,0,c.width,c.height)
  if(useWindows(o,lang)){
   scanMessage('正在使用本機 Windows OCR 辨識選取範圍…')
   try{
    const result=api.gallery?await api.recognize(lang,c.toDataURL('image/png')):await api.inspect(o.doc.id,versionOf(o.doc),o.doc.files.indexOf(o.f),'ocr',{lang,data:c.toDataURL('image/png')})
    if(!alive())return
    html('engineLabel','Windows · '+E(result.language||ocrLanguages[lang]))
    return finish(result.text,result.text.trim()?'本機辨識完成。請核對專有名詞和數字。':'找不到文字，請調整選取範圍。',result.text.trim()?'':'warn')
   }catch{
    if(!alive())return
    if(lang!=='auto'){
     hide('trainInfo',false)
     return finish('','Windows 無法完成辨識。請檢查本機語言套件、載入中文語言檔或手動輸入。','warn')
    }
    html('engineLabel','離線 · 英文')
   }
  }
  const [{wasm,model},source]=await Promise.all([api.scanAssets(),new Promise(res=>c.toBlob(res,'image/png')).then(x=>x.arrayBuffer()).then(x=>new Uint8Array(x))])
  if(!alive())return
  scanWorker=new Worker('draft-ocr-worker.js')
  const err=()=>finish('','本機暫時無法完成離線辨識。可重試、手動輸入或使用範例。','warn')
  scanWorker.onmessage=e=>{
   if(!alive())return
   if(e.data.error)return err()
   if(e.data.state)return scanMessage('正在辨識選取的影像…')
   const t=e.data.text
   if(typeof t!=='string'||t.length>100000)return err()
   finish(t,!t?'找不到可用文字。請重新框選或手動輸入。':(lang==='eng'||lang==='auto'&&!Object.keys(ocrModels).length?'本機辨識英文與數字。中文圖片請另載入語言檔。':'本機辨識完成。請核對專有名詞和數字。'),t?'':'warn')
  }
  scanWorker.onerror=e=>{e.preventDefault();err()}
  scanTimer=setTimeout(err,35000)
  scanWorker.postMessage({lang:lang==='auto'?[...Object.keys(ocrModels),'eng'].join('+'):lang,wasm,model,source,extras:ocrModels},[wasm.buffer,model.buffer,source.buffer])
 }catch{finish('','離線引擎不可用，仍可手動輸入或試用範例。','warn')}
}
function scanAction(k,v){
 let o=ocrSession
 switch(k){
 case 'pickScan':pickScan();break
 case 'cropZoom':o.zoom=v==='fit'?1:clamp(o.zoom+(v==='in'?.25:-.25),1,4);drawCrop(o);break
 case 'cropPreset':o.box=v==='all'?boxAll():v==='rows'?{...timeRows}:{x:.15,y:.21,w:.7,h:.55};regionChanged(o);break
 case 'readAgain':
 if(o.busy){stopScan();o.gen++;scanMessage('已停止。可重新框選或再次辨識。');ocrCount()}
 else replaceOCR(()=>{o.manual=true;o.blank=false;readSelection(o)})
 break
 case 'rawResult':o.input.value=o.raw;$('cleanCJK').checked=false;$('keepLines').checked=true;o.dirty=false;ocrCount();break
 case 'realScan':replaceOCR(()=>{o.demo=false;o.language='eng';$('scanLang').value='eng';q('[data-a=realScan]').hidden=true;readSelection(o)});break
 case 'scanData':hide('trainInfo',!$('trainInfo').hidden);if(!$('trainInfo').hidden)$('trainInfo').scrollIntoView({block:'nearest'});break
 case 'keepOCR':o.cancelFn?.();o.proceed=null;o.cancelFn=null;scanMessage('已保留校對文字。');break
 case 'replaceOCR':o.proceed?.();o.proceed=null;o.cancelFn=null;break
 default:return false
 }
 return true
}
