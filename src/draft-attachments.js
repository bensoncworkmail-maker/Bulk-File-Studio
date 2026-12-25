'use strict';

const isImg=f=>f?.kind==='image',imgs=()=>doc.files.filter(isImg),modeName=f=>({paste:'貼上圖片',link:'原始連結',copy:'草稿副本',move:'已移入草稿'})[f.mode],ext=f=>f.name.split('.').pop().toLowerCase(),fileinfo=f=>(f.kind==='folder'?'資料夾':mb(f.size))+' · '+(f.lost?'找不到來源':modeName(f)),folder=f=>f.kind==='folder',fmode=()=>mode||p.drop
function fileRow(f){
 let img=isImg(f),pdf=ext(f)==='pdf'
 return '<div class="file" data-file="'+f.id+'"><span class="fileicon tone'+(img?0:folder(f)?3:pdf?4:2)+'">'+(img?'<img alt="" src="'+getSrc(f)+'">':I(folder(f)?'Folder':'FileText',22)+(pdf?'<em>PDF</em>':''))+'</span><button class="grow" title="'+E(f.name)+'&#10;'+E(f.origin?'草稿儲存位置：'+f.path+'\n原位置：'+f.origin:f.path)+'" data-a="preview:'+f.id+'"><span class="ellipsis">'+E(f.name)+'</span><small class="'+(f.lost?'err':'')+'">'+fileinfo(f)+'</small></button>'+B('am:'+f.id,'Ellipsis','','btn','附件選單 · '+E(f.name))+'</div>'}
function rightPane(){
 if(!doc){html('right',empty('Paperclip','尚無草稿'));return}
 let images=imgs(),files=doc.files.filter(f=>!isImg(f)),dm=fmode(),all=attFilter==='all'
 html('right','<div class="panelTop"><h2>'+I('Paperclip',18)+'附件 <span class="badge">'+doc.files.length+'</span></h2>'+B('addFile','Plus','','','加入附件')+B('panelOptions','Ellipsis','','','附件顯示及設定')+X('right','收合附件面板')+'</div>'+tabs('atab',{all:'全部',image:'圖片 <small>'+images.length+'</small>',file:'檔案與資料夾 <small>'+files.length+'</small>'},attFilter)+'<div class="scroll" id="attachments">'+
 ((all||attFilter==='image')&&images.length?'<h4>圖片</h4>'+(p.thumb?'<div class="photos">'+images.map(f=>'<div class="photo" data-file="'+f.id+'"><button class="thumb" data-a="preview:'+f.id+'" title="預覽 '+E(f.name)+'"><img src="'+getSrc(f)+'" alt="'+E(f.name)+'">'+(doc.body.includes(marker(f.id))?'<span title="正文已引用" class="reficon">'+I('Link2',14)+'</span>':'')+'</button><div class="between"><span class="ellipsis" title="'+E(f.name)+'">'+E(f.name)+'</span>'+B('am:'+f.id,'Ellipsis','','tiny muted','圖片選單 · '+E(f.name))+'</div></div>').join('')+'</div>':images.map(fileRow).join('')):'')+
 ((all||attFilter==='file')&&files.length?'<h4 data-look="s2">檔案與資料夾</h4>'+files.map(fileRow).join(''):'')+
 (all&&!doc.files.length?empty('Paperclip','尚無附件','可直接在筆記中貼上 PNG 圖片。'):!all&&!(attFilter==='image'?images:files).length?empty('Filter','這個分類沒有附件','',B('atab:all','','顯示全部','on')):'')+
 B('addFile','',''+I('CloudUpload',24)+'<span>拖放檔案或資料夾至此</span><span class="accent">選擇附件</span>','dropbox')+
 '<div class="between small muted">拖入方式'+B('dropMode','',E(drops[dm])+I('ChevronDown',14),'sm '+(dm==='move'?'danger':'accent'))+'</div><div class="small muted" data-look="s3">'+({link:'只連結原始位置，原檔保留。',copy:'加入附件副本，並保留原檔。',move:'須確認並校驗後才移除原檔。'})[dm]+'</div><div class="small muted">'+B('dropHelp','CircleHelp','附件儲存方式','tiny')+'</div></div>'+
 '<div class="sidefoot">'+B('export','FileDown','另存與匯出 <span class="grow"></span>'+I('ChevronRight',15))+'</div>')
}

function attachMenu(f,a){if(!f)return;let id=f.id,im=isImg(f)
 menu(a,f.name,[
 ['preview:'+id,im?'Eye':folder(f)?'FolderOpen':'Eye',im?'預覽圖片':folder(f)?'檢視資料夾':'預覽檔案'],
 ['system:'+id,'ExternalLink','使用預設程式開啟'],['openDir:'+id,'FolderOpen','開啟所在資料夾'],'-',
 im&&['copyPic:'+id,'Copy','複製圖片'],['copyPath:'+id,'Link','複製路徑'],im&&['savePic:'+id,'Download','圖片另存為…'],
 im&&'-',im&&['ocr:'+id,'ScanText','文字辨識並複製'],im&&['ocrIn:'+id,'TextCursorInput','辨識並插入正文'],im&&'-',
 im&&['insert:'+id,'ImagePlus','在正文插入圖片引用'],im&&doc.body.includes(marker(id))&&['unref:'+id,'Link2Off','移除正文引用'],['rename:'+id,'Pencil','重新命名附件'],['info:'+id,'Info','附件資訊'],'-',['remove:'+id,'Link2Off','移除附件','','danger']])}
function chooseFiles(){
 if(!scene){
  dialog('加入附件','<div class="stack"><div class="pair">'+option('chooseFiles','FilePlus','選擇檔案','可多選圖片與文件')+option('chooseFolder','FolderPlus','選擇資料夾','加入整個資料夾',3)+'</div>'+F('加入方式',S('dropChoice',drops,fmode()))+'<div id="choiceHint"></div></div>',cancel(),540,'Paperclip')
  const update=()=>html('choiceHint',dropHint(val('dropChoice')))
  $('dropChoice').onchange=update;update();return
 }
 dialog('加入附件','<div class="stack"><div class="pair">'+option('chooseFiles','FilePlus','選擇檔案','可多選圖片與文件')+option('chooseFolder','FolderPlus','選擇資料夾','模擬加入整個資料夾',3)+'</div>'+F('加入方式',S('dropChoice',drops,fmode()))+'<div id="choiceHint"></div><hr><strong>試用範例附件</strong><div class="tiles">'+['time','rail'].map(k=>B('sample:'+k,'','<img data-look="s4" alt="" src="'+pics[k]+'"><span class="grow">'+imageNames[k]+'<small>'+(k==='time'?'可體驗 OCR':'插圖素材')+'</small></span>','option')).join('')+option('sample:file','FileText','海岸步道地圖','PDF 文件',4)+option('sample:folder','Folder','取景參考','範例資料夾',3)+'</div>'+hint('原型會在瀏覽器中儲存匯入內容以供預覽。連結、移動與資料夾操作皆為模擬，不改動原始檔案。')+'</div>',cancel(),540,'Paperclip')
 const hintMode=()=>html('choiceHint',dropHint(val('dropChoice')))
 $('dropChoice').onchange=hintMode;hintMode()
}
function dropHint(m){return hint(({link:'只記住原始路徑，原檔仍留在原處。',copy:'複製到本稿的附件資料夾，保留原位置，同名會自動編號。',move:'移動前需再次確認。會在完成複製、校驗和草稿儲存後才移除原檔。'})[m],m==='move'?'warn':'')}
function dropInfo(){dialog('附件儲存方式','<div class="stack">'+F('本份草稿接下來的拖入方式',S('dropChoice',drops,fmode()))+'<div id="choiceHint">'+dropHint(fmode())+'</div><p>變更只影響往後加入的附件，既有附件不會重新搬移。同一份草稿共用一個附件資料夾，保留原有的子目錄結構。</p><p>直接貼上的 PNG 會保存在草稿儲存區。每張上限 5 MB、寬高各 4,096 像素，最多 8 張。連同檔案與資料夾共 48 個附件。</p>'+hint('移除附件只解除連結。送往工作區時可另外選擇附件處理方式。')+'</div>',cancel()+primary('dropApply','套用'),480,'Paperclip');$('dropChoice').onchange=()=>html('choiceHint',dropHint(val('dropChoice')))}
const cleanName=n=>String(n||'草稿').trim().replace(/[\\/:*?"<>|\u0000-\u001f]/g,'_').replace(/^[. ]+|[. ]+$/g,'').slice(0,180)||'草稿'
function uniqueName(name,files){let n=cleanName(name),i=1,idx=n.lastIndexOf('.'),base=idx>0?n.slice(0,idx):n,tail=idx>0?n.slice(idx):'';while(files.some(f=>f.name.toLowerCase()===n.toLowerCase()))n=base+' ('+(++i)+')'+tail;return n}
function problem(head,description,action='',cb=null){dialog(E(head),'<div class="stack"><p>'+E(description)+'</p>'+hint('原草稿與來源檔案均保留。','warn')+'</div>',cancel('close','關閉')+action,454,'TriangleAlert','',cb)}
function addFiles(files,method=fmode(),pos=cursor){
 if(!doc||!files.length)return
 if(doc.files.length+files.length>48)return problem('附件數量超出上限','每份草稿最多 48 個附件，目前還可加入 '+(48-doc.files.length)+' 個。')
 if(method==='paste'&&doc.files.filter(f=>f.pasted).length+files.length>8)return problem('貼上圖片已達上限','每份草稿最多貼上 8 張圖片，請先移除部分圖片。')
 let target=doc.id
 function commit(){
 if(doc.id!==target)return
 let count=0,refs=''
 edit(d=>{for(const f of files){f.mode=method;f.pasted=method==='paste';if(!f.pasted&&method==='link'&&d.files.some(o=>o.path===f.path&&o.mode==='link'))continue
 f.name=uniqueName(f.name,d.files);if(method!=='link'){f.origin=f.path;f.path='草稿儲存區／'+f.name}
 d.files.push(f);count++;if(isImg(f)&&p.inline)refs+=marker(f.id)
 }pos=clamp(pos,0,d.body.length);d.body=d.body.slice(0,pos)+refs+d.body.slice(pos)},false)
 attFilter='all';if(refs)isMDPreview=false;render(true);if(refs)locate(pos+refs.length);else if(count)panel('right',true)
 toast(count?(method==='move'?'已模擬移動，原檔未變更。':'已加入 '+count+' 個附件'+(refs?'並插入正文。':'。')):'已略過重複連結','Paperclip')
 }
 if(method==='move')ask('移動附件到草稿？','<p>共 '+files.length+' 個項目，目的地為「'+E(title(doc))+'」的草稿儲存區。</p><pre class="diff">'+files.map(f=>E(f.name)).join('\n')+'</pre>'+hint('原型只模擬此步驟。正式版會在複製、校驗與儲存成功後移除原檔。','warn'),'模擬移動',commit,true)
 else commit()
}
function dataURL(file){return new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(file)})}
function loadImage(src){return new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=src})}
async function importFiles(set,pasted=false,dir='',method=fmode()){
 if(!scene)return importNative(set,pasted,method)
 if(!doc||!set.length&&!dir)return
 let id=doc.id,pos=cursor,m=pasted?'paste':method
 if(dir)return addFiles([{id:uid(),name:dir,kind:'folder',size:0,path:'選取位置／'+dir}],m)
 if(set.length+doc.files.length>48)return problem('附件數量超出上限','每份草稿最多 48 個附件，請減少選取數量。')
 let files=[]
 try{
 for(let file of set){
 if(file.isdir){files.push({id:uid(),name:file.name,kind:"folder",size:0,path:"選取位置／"+file.name});continue}
 if(pasted&&(file.type!=='image/png'||file.size>5242880))throw Error('請貼上 5 MB 以內的 PNG 圖片。')
 let im=/^image\/(png|jpe?g|webp|gif|bmp)$/.test(file.type),f={name:pasted?'貼上的圖片 '+(imgs().filter(f=>f.pasted).length+files.length+1)+'.png':file.name,id:uid(),size:file.size,kind:im?'image':'file',path:'選取位置／'+file.name}
 if(im){if(file.size>12582912)throw Error('此離線原型可載入 12 MB 以內的圖片。');f.src=await dataURL(file);let image=await loadImage(f.src);if(pasted&&(image.width>4096||image.height>4096))throw Error('貼上圖片的寬高各不得超過 4,096 像素。')}
 else if(file.size<=8*1024*1024){f.data=await dataURL(file);if(/\.(txt|csv|json|md|log|js|html|xml|css|sql|yaml|ini)$/i.test(f.name))f.text=await file.slice(0,64000).text()}
 files.push(f)
 }
 if(!doc||doc.id!==id||!$('veil').hidden)return toast('畫面已切換，請在目標草稿重新加入。','Info')
 addFiles(files,m,pos)
 }catch(e){problem('無法加入附件',e.message||'圖片無法解碼，請重新選擇。')}
}
let currentPic,zoom=1,previewFit=1,pdfPage=1
function systemOpen(f){
 if(f.lost)return missing(f)
 if(/\.(js|html?|vbs|py|bat|ps1|sh|cmd|reg|ts|css|sql|xml|java|c|cpp|cs|php|rb|svg|jsx|mjs|tsx)$/i.test(f.name))return preview(f,'window',true)
 if(!/\.(png|jpe?g|gif|webp|bmp|pdf|txt|md|csv|mp3|mp4|docx|xlsx|pptx|log)$/i.test(f.name)&&!folder(f))return problem('已阻擋外部開啟','此檔案類型無法安全地交給外部程式。請改用檔案資訊。',primary('info:'+f.id,'附件資訊'))
 dialog('使用預設程式開啟','<div class="stack"><strong>'+E(f.name)+'</strong>'+meta([['檔案位置',E(f.path)],['開啟方式',folder(f)?'檔案總管':'系統檔案關聯']])+hint('原型只示範交接流程，不會啟動外部程式。外部程式可能修改原始檔案。','warn')+'</div>',cancel()+(isImg(f)||f.text?B('inline:'+f.id,'Eye','內建預覽'):'')+primary('sysDone','模擬開啟','ExternalLink'),455,'ExternalLink')
}
function missing(f){problem('找不到來源檔案',f.path+' 已移動或無法存取。請檢查原始位置，或重新選取檔案。',B('remove:'+f.id,'','移除連結','danger')+primary('relink:'+f.id,'重新連結'))}
function preview(f,how=p.preview,restricted=false){
 if(!f)return
 if(f.lost)return missing(f)
 if(!scene&&how!=='ask'&&!restricted)return inspectNative(f,how)
 if(how==='system')return systemOpen(f)
 if(how==='ask')return dialog('選擇開啟方式','<div class="stack"><strong>'+E(f.name)+'</strong>'+option('inline:'+f.id,'Eye','視窗內預覽','在草稿筆記中檢視')+option('window:'+f.id,'Maximize2','獨立視窗','在獨立視窗檢視')+option('system:'+f.id,'ExternalLink','系統預設程式','由 Windows 選擇程式',2)+'</div>','',440,'Eye')
 if(folder(f))return fileInfo(f)
 if(!isImg(f)){
 if(f.demo==='file'){
  pdfPage=1
  dialog(E(f.name)+' · 文件預覽','<div class="previewArea" id="pdf"></div>',B('pdfPrev','ChevronLeft','','','上一頁')+'<span id="page"></span>'+B('pdfNext','ChevronRight','','','下一頁')+B('system:'+f.id,'ExternalLink','預設程式'),890,'FileText','viewer');drawPDF();return
 }
 if(f.text!==undefined)return dialog(E(f.name),'<div class="stack">'+(restricted?hint('此類原始碼僅限唯讀預覽，已阻擋系統開啟。','warn'):hint((how==='window'?'獨立視窗模擬 · ':'')+'唯讀文字預覽'+(f.size>64000?' · 前 64 KB':'')))+'<pre class="mono diff">'+E(f.text)+'</pre></div>',B('copyFile:'+f.id,'Copy','複製文字')+primary('close','完成'),770,'FileText')
 return problem('無法在原型內預覽','此格式僅顯示檔案資訊。範例 PDF 可操作分頁，匯入的 PDF 不會在本頁中執行。',B('info:'+f.id,'Info','附件資訊')+primary('system:'+f.id,'預設程式'))
 }
 currentPic=f
 const all=imgs(),index=all.indexOf(f),ctrl=(a,ic,t)=>B(a,ic,'','',t)
 dialog('<span class="ellipsis">'+E(f.name)+'</span><small data-look="s5">'+(how==='window'?'獨立視窗模擬 · ':'')+(index+1)+' / '+all.length+'　<span id="picDim"></span></small>',
 '<div class="previewArea" id="canvas"><img draggable="false" data-file="'+f.id+'" id="pic" alt="'+E(f.name)+'" src="'+getSrc(f)+'"></div>'+(all.length>1?'<div class="film">'+all.map(x=>B('inline:'+x.id,'','<img src="'+getSrc(x)+'" alt="'+E(x.name)+'">',x===f?'on':'',x.name)).join('')+'</div>':''),
 (all.length>1?ctrl('prevPic','ChevronLeft','上一張')+ctrl('nextPic','ChevronRight','下一張')+sep:'')+ctrl('zoomOut','Minus','縮小')+B('actual','','100%','sm','原始大小','id="scale"')+ctrl('zoomIn','Plus','放大')+B('fit','Scan','<span class="hideS">符合視窗</span>','','符合視窗')+ctrl('full','Maximize','切換全螢幕檢視')+B('ocr:'+f.id,'ScanText','<span class="hideXS">文字辨識</span>','on','文字辨識')+B('am:'+f.id,'Ellipsis','','','圖片操作'),1160,'Image','viewer')
 let area=$('canvas'),img=$('pic'),drag=null
 img.onload=()=>{if(img!==$('pic'))return;html('picDim',img.naturalWidth+' × '+img.naturalHeight+' px　'+mb(f.size));resizePic('fit')}
 area.onwheel=e=>{e.preventDefault();resizePic(e.deltaY>0?.85:1.18,e)}
 area.onpointerdown=e=>{if(e.button!==0)return;drag=[e.clientX,e.clientY,area.scrollLeft,area.scrollTop];area.setPointerCapture(e.pointerId)}
 area.onpointermove=e=>{if(drag){area.scrollLeft=drag[2]-e.clientX+drag[0];area.scrollTop=drag[3]-e.clientY+drag[1]}}
 area.onlostpointercapture=()=>drag=null;img.ondblclick=()=>resizePic(zoom===1?'fit':'actual')
}
function resizePic(z,event){let area=$('canvas'),img=$('pic');if(!img||!img.naturalWidth)return
 let b=img.getBoundingClientRect(),a=area.getBoundingClientRect(),x=event?event.clientX:a.left+a.width/2,y=event?event.clientY:a.top+a.height/2
 previewFit=Math.min(1,(area.clientWidth-24)/img.naturalWidth,(area.clientHeight-24)/img.naturalHeight)
 zoom=z==='fit'?Math.max(.01,previewFit):z==='actual'?1:clamp(zoom*z,.02,6)
 img.style.width=img.naturalWidth*zoom+'px';html('scale',Math.round(zoom*100)+'%')
 area.scrollLeft=(x-b.left)/b.width*img.clientWidth-(x-a.left);area.scrollTop=(y-b.top)/b.height*img.clientHeight-(y-a.top)
}
function drawPDF(){html('pdf','<div class="doc"><small>海岸散策　／　範例文件</small><h2>'+(pdfPage===1?'鼻頭角步道路線':'行前備忘')+'</h2><hr><img alt="海岸示意" width="100%" src="'+pics[pdfPage===1?'light':'rail']+'">'+(pdfPage===1?'瑞芳車站　→　鼻頭角　→　南雅　→　瑞芳車站':'準備飲用水、行動電源與離線地圖。')+'<p><small>第 '+pdfPage+' 頁 · 示意內容</small></p></div>');html('page',pdfPage+' / 2');q('[data-a=pdfPrev]').disabled=pdfPage===1;q('[data-a=pdfNext]').disabled=pdfPage===2}
function fileInfo(f){dialog('附件資訊','<div class="stack"><h3>'+E(f.name)+'</h3>'+meta([['類型',folder(f)?'資料夾':E(ext(f).toUpperCase())],['加入方式',modeName(f)],['位置',E(f.path)],...(f.origin?[['原始位置',E(f.origin)]]:[]),['狀態',f.lost?'來源遺失':doc.body.includes(marker(f.id))?'已在正文引用':'僅作附件']])+hint(scene?'原型中的位置為示意路徑。瀏覽器無法取得實際完整路徑。':'移除附件只會解除連結，檔案或資料夾仍保留。')+'</div>',B('copyPath:'+f.id,'Copy','複製路徑')+B('openDir:'+f.id,'FolderOpen','所在資料夾')+primary('close','完成'),500,'Info')}
function runOCR(f,toNote){
 if(!scene)return nativeOCR(f,toNote);
 if(!f)return;let value=ocrText[f.src]||''
 dialog('文字辨識 · OCR','<div class="stack"><img alt="'+E(f.name)+'" data-look="s6" src="'+getSrc(f)+'">'+hint('離線原型使用時刻表的預設辨識結果。其他圖片可手動輸入辨識文字，不會上傳圖片。')+(value?'':'<div class="row">這張圖片沒有預設結果。'+B('tryOCR','ScanText','試用時刻表範例','sm on')+'</div>')+F('核對辨識結果','<textarea id="ocrText" rows="5" placeholder="貼上或輸入辨識結果…">'+E(value)+'</textarea>')+'</div>',cancel()+B(toNote?'ocrCopy':'ocrInsert',toNote?'Copy':'TextCursorInput',toNote?'複製':'插入正文')+primary(toNote?'ocrInsert':'ocrCopy',toNote?'插入正文':'複製文字',toNote?'TextCursorInput':'Copy'),620,'ScanText','',()=>preview(f,'inline'))
}
function download(blob,name){if(scene)return toast('情境模擬不會寫入檔案。');let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=cleanName(name);document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}
function decode(src){let [mime,b64]=src.split(',');let u=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));return new Blob([u],{type:mime.split(';')[0].slice(5)})}
async function clipboard(s,pic=false){
 try{if(pic){let im=await loadImage(s),c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;c.getContext('2d').drawImage(im,0,0);let b=await new Promise(ok=>c.toBlob(ok));await navigator.clipboard.write([new ClipboardItem({'image/png':b})])}else await navigator.clipboard.writeText(s);toast(pic?'已複製圖片':'已複製至剪貼簿','CheckCheck')}
 catch{if(pic)return toast('此瀏覽器無法複製圖片，請改用另存圖片。','Info');dialog('複製內容',F('請使用 Ctrl+C 複製','<textarea id="manualCopy" rows="7" readonly>'+E(s)+'</textarea>'),primary('close','完成'));$('manualCopy').select()}
}
