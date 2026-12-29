'use strict';
const originalIDs=new Set(guides.map(s=>s.id))
function prepSticky(){
 let im=newImage('time','bus')
 doc.body='甲'+marker(im.id)+'乙';doc.title='行程補充';doc.files=[im];doc.pin=true;doc.views={bus_1:{w:50,align:'left'}}
}
function showSticky(v){sticky(doc);$('stBody').value=v;anchorPreview()}
function reviewDefault(){sendOpen('simple',{after:'keep'});reviewSend()}
function samePhoto(){
 doc.title='沿岸觀景筆記';doc.body='出發前的取景參考'+marker('cape')+'第二段採用較小的靠右圖片'+marker('cape')
 doc.views={cape_1:{w:75,align:'center'},cape_2:{w:35,align:'right'}};doc.type='text';doc.items=[]
}
function idPhoto(n){
 const f=newImage(n===1?'time':n===2?'light':'rail')
 f.name='3d910f5c-4ae2-4a63-a686-c252301b1b8a-'+String(n).padStart(6,'0')+'.png';f.path='草稿儲存區／'+f.name
 return f
}
function openBackups(){
 let before=addBackup(doc);before.created-=61000;before.title='轉換前 · 待辦清單 · '+dt(before.created).slice(-5)
 doc.type='workflow';addBackup(doc);doc.type='timeline';render();backups()
}
function timeScan(opts){runOCR(doc.files[0],true,opts)}
const audit=(...arg)=>sceneDef('audit',...arg),imageCase=(...arg)=>sceneDef('smart',...arg),scanCase=(...arg)=>sceneDef('scan',...arg),uxCase=(...arg)=>sceneDef('ux',...arg)
def('DN07','便條同步與圖片位置','在「甲」前加字，核對同步後的圖片仍位於甲、乙之間。',1,()=>showSticky('新甲乙'),prepSticky)
def('DN08','工作區預覽與寫入一致','核對圖片草稿的自動標題和附件，建立後查看紀錄。',3,reviewDefault)
def('DN09','提醒文字邊界','保留起首空白，檢查第 4,000 字「界」與被截去的末字。',1,()=>reminder(),()=>{doc.body=' '+'甲'.repeat(3998)+'界乙';doc.title='換班備忘'})
def('DN10','資料可靠性檢查','以獨立樣本讀寫SQLite 暫存，確認草稿與圖片參照的儲存結果。',0,diagnostics)
def('DN11','拖曳正文圖片','拖曳圖片右下角等比縮放。按兩下把手還原，按圖片開啟預覽。',0,()=>q('.resizeGrip')?.focus({preventScroll:true}),()=>{p.image43='open';doc.views.cape_1={w:75,align:'center'}})
def('DN12','個別記住大小與對齊','同一張圖引用兩次。調整其中一張再切換草稿回來核對。',0,()=>{},samePhoto)
def('DN13','OCR 框選辨識','拖曳四角或移動選框，僅辨識框內站名與班次。',3,()=>timeScan({box:timeOne}))
def('DN14','OCR 語言與文字整理','切換繁中、簡中或英文，試用保留換行與移除中文字間空格。',3,()=>timeScan({raw:true,lang:'chi_tra'}))
def('DN15','並排校對與插入','對照原圖修正文字。核對後複製，或插入原游標位置。',3,()=>timeScan({}))
def('DN16','圖片友善名稱','三張圖片以編號辨識，透過圖片選單修改顯示名稱或查看原檔。',3,openPane,()=>{doc.files=[1,2,3].map(idPhoto);doc.body=marker(doc.files[1].id)})
def('DN17','只有附件的圖片草稿','在正文直接預覽未引用的圖片，選擇其中一張插入。',3,()=>{},()=>doc.files.push(newImage('rail')))
def('DN18','兩側新增圖示','比較草稿與附件面板的加號。滑入查看說明，試用 Ctrl+N。',0,()=>{if($('left').hidden)openRail();q('#left [data-a=new]').focus()})
def('DN19','柔和選取與鍵盤焦點','用 Tab 移動焦點。淺色底與單側標記會保留在目前草稿。',0,()=>{openRail();q('.note.active').focus()})
def('DN20','時間與更多操作','在窄清單滑入有釘選與提醒的長標題，觀察時間和更多按鈕。',1,()=>{openRail();q('.note.active').focus()},()=>{p.lw=228;doc.title='行前會議與集合地點的最後確認'})
def('DN21','Markdown 編輯工具列','選取文字套用粗體、標題或清單，再切換預覽或查看語法。',5,()=>locate(doc.body.indexOf('好的編排'),4))
def('DN22','轉換備份管理','依原稿、類型與時間辨識備份，還原成新稿以保留目前版本。',0,openBackups)
def('DN23','說明與情境入口','按工具列問號、底部導覽或 F1。結束情境後還原原有筆記。',0,()=>act('helpMenu',q('[data-a=helpMenu]')))
def('DN24','更多選單分類','開啟編輯、提醒與附件、備份與紀錄子選單，按左方向鍵返回。',0,()=>more(q('#bar [data-a=more]')))
def('DN25','提醒時間防呆','模擬 21:39，今晚 20:00 已停用。試選明早或輸入過去時間。',0,()=>reminder())
def('DN26','兩側欄密度與尺寸','試用精簡、標準和詳細配置，再調整字級或單獨重設分隔線。',0,()=>settings('layout'))
audit('Q01','多圖與多段便條','同步兩段文字，確認圖片順序、位置與原始引用都保留。',1,()=>showSticky('先到瑞芳出發，抵達海岸，再看夕陽。'),()=>{doc.body='瑞芳出發'+marker('p1')+'，抵達海岸'+marker('p2')+'，看夕陽。';doc.files=[newImage('rail','p1'),newImage('light','p2')];doc.pin=true})
audit('Q02','圖片與衝突副本','兩邊都有異動。選擇保留兩份，比對圖片引用和大小。',1,()=>startConflict('新甲乙'),prepSticky)
audit('Q03','Markdown 自動標題','空白標題取第一行，保留正文 Markdown，預覽後查看已建紀錄。',5,reviewDefault,()=>{doc.title='';doc.body='## 會議紀錄\n  交通與**集合時間**\n'})
audit('Q04','寫入失敗與安全重試','按建立模擬一次寫入失敗。重試後會保留原稿並只建立一筆。',0,()=>{sendOpen('travel',{failed:true,after:'keep'});reviewSend()})
audit('Q05','恰好 4,000 字','未超過上限時顯示完整內容，保留最後一個字。',1,()=>reminder(),()=>doc.body='起'+'海'.repeat(3998)+'終')
audit('Q06','表情符號跨越邊界','第 4,000 個位置遇到雙碼元表情符號時，避免留下半個字。',1,()=>reminder(),()=>doc.body='讀'.repeat(3999)+'🌅明早出發')
audit('Q07','取消送出與表單重開','取消後再送往工作區，確認上次選擇的主紀錄和欄位不會沿用。',0,()=>sendOpen('child',{master:'p1',title:'topic',expanded:true,attachments:'copy',remind:true}))
imageCase('I01','鍵盤精調圖片','聚焦把手，方向鍵調 1%，Shift 加速，Home 或 End 調至邊界。',0,()=>q('.resizeGrip').focus(),()=>doc.views.cape_1={w:60,align:'left'})
imageCase('I02','自訂百分比','輸入 15 至 100 的整數或使用滑桿，檢查越界提示。',0,()=>customWidth('cape_1'))
imageCase('I03','重複引用分開收合','第一個引用已收合，展開時保留原來設定，第二個引用不受影響。',0,()=>togglePhoto('cape_1'),samePhoto)
imageCase('I04','還原圖片調整','第二張圖已改為靠左。試用復原與重做，檢查第一張圖。',0,()=>setView('cape_2',{w:45,align:'left'}),samePhoto)
imageCase('I05','原圖尺寸與匯出','正文只顯示 25%，另存單張圖片，檢查輸出仍為原始尺寸。',0,()=>exportsUI('pic'),()=>doc.views.cape_1={w:25,align:'center'})
imageCase('I06','圖片顯示名稱與路徑','自訂不重複的名稱，保留副檔名。可從資訊核對原始路徑。',3,()=>act('rename:'+doc.files[0].id),()=>{doc.files=[idPhoto(1),idPhoto(2)]})
imageCase('I07','只保留附件','解除最後一處正文引用，檢查圖片摘要和復原選項。',3,()=>act('unref:timetable'),()=>doc.body=marker('timetable'))
scanCase('O01','全圖與班次範圍','在全圖與班次間切換，對照標頭和下方備註是否排除。',3,()=>timeScan({box:timeRows}))
scanCase('O02','移動選框與縮放','放大圖片，再拖曳選框或按方向鍵，框選範圍保持對應原圖。',3,()=>{timeScan({box:timeOne});act('cropZoom:in')})
scanCase('O03','空白區域','空結果停用複製及插入。改選全圖、重新框選或手動輸入。',3,()=>timeScan({box:{x:.36,y:.298,w:.26,h:.488}}))
scanCase('O04','只取英文與數字','檢查時刻表的線別編號、數字與冒號。',3,()=>timeScan({lang:'eng'}))
scanCase('O05','保留人工校對內容','已有校對文字時再按重新辨識，選擇保留或取代結果。',3,()=>{timeScan({box:timeOne});$('ocrText').value+='　集合';$('ocrText').dispatchEvent(new Event('input'))})
scanCase('O06','辨識中斷與重試','辨識中斷後原圖不變，重新辨識即可繼續校對。',3,()=>timeScan({failed:true}))
scanCase('O07','缺少中文語言檔','檢視離線辨識的語言檔提示，改用示範時刻表或手動輸入。',3,()=>timeScan({real:true,lang:'chi_tra'}))
scanCase('O08','內嵌引擎實測','實際以離線英文模型讀取時間欄，核對數字後再插入。',3,()=>timeScan({box:{x:.693,y:.278,w:.235,h:.60},real:true,lang:'eng'}))
uxCase('U01','深色選取與更多操作','深色下檢查記事列、右鍵操作與時間，保留清楚的鍵盤焦點。',1,()=>{openRail();q('.note.active').focus()},()=>{p.theme='dark';p.lw=252})
uxCase('U02','Markdown 夾帶圖片','編輯、預覽和純文字之間切換，對照引用大小與清單。',5,()=>{isMDPreview=true;render()},()=>{doc.files=[newImage('light','test')];doc.body='## 日落\n**拍攝計畫**'+marker('test')+'\n- 暖色調\n- 藍調時刻';doc.views.test_1={w:60,align:'left'}})
uxCase('U03','同分鐘多份備份','多次轉換保留不同備份。篩選後逐一檢視或另建新稿。',0,()=>{addBackup(doc);addBackup(doc);filter='backup';render();openRail()})
uxCase('U04','過去時間攔截','建立按鈕停用，改用 15 分鐘後或輸入明天時間再建立。',0,()=>{reminder();$('at').value=dateInput(remNow()-60000);validTime()})
uxCase('U05','精簡側欄與分隔線','在小寬度試用排序和新增，拖曳分隔線，雙擊還原。',0,()=>{if($('left').hidden)openRail()},()=>{p.density='compact';p.lw=184;p.rw=282;p.im=72})
function rankGuide(s){return s.id.startsWith('DN')?Number(s.id.slice(2)):s.id==='UI16'?27:originalIDs.has(s.id)?100:50}
guides.sort((a,b)=>rankGuide(a)-rankGuide(b))
function basePriority(s){let n=Number(s.id.slice(2));return s.id.startsWith('DN')&&n>=7?(n<=10?'P0':n<=20?'P1':'P2'):''}
function prev_guide(restore=false){
 if(!restore){guideTab='index';guideQuery='';guideType='all'}
 const choices={...Object.fromEntries(Object.entries(groups).sort(([a],[b])=>Number(b.startsWith('N'))-Number(a.startsWith('N')))),all:'所有分類',P0:'P0 · 優先',P1:'P1 · 重要',P2:'P2 · 延伸'}
 const cnt=prior45.size,total=guides.length
 dialog('情境導覽 <small> · v6 · 方案 C+ 延伸設計 · DS 方案 B</small>','<div class="guides"><div class="guideSearch"><div class="searchbox grow">'+I('Search')+T('guideQ',guideQuery,'搜尋改善項目或情境，例如 標籤、DN01、UI16','aria-label="搜尋情境"')+'</div>'+S('guideType',choices,guideType,'aria-label="篩選情境分類"')+'</div>'+tabs('group',{all:'全部 '+total,index:'25 項改善',fresh:'本版新增 '+(total-cnt),original:'原有 '+cnt,art:'自由畫布',core:'DN01–60',divider:'UI16'},guideTab)+'<div class="guideList" id="guideList"></div></div>','<small class="grow" id="guideCount"></small>'+(scene?B('leave','Reply','結束模擬','on'):'')+B('about','Info','功能說明','sm')+primary('close','返回'),906,'Compass','guideDialog')
 $('guideQ').oninput=()=>{guideQuery=val('guideQ');populateGuide()}
 $('guideType').onchange=()=>{guideType=val('guideType');populateGuide()};populateGuide()
 if(!restore)$('guideQ').focus({preventScroll:true})
}
function populateGuide(){if(guideTab==="index")return index44();
 let choices=guides.filter(s=>({all:true,fresh:!prior45.has(s.id),original:prior45.has(s.id),art:/^N(13|14|15|17|18|19)$/.test(s.group)||['canvas43','art','G07','G08'].includes(s.group),core:s.id.startsWith('DN'),divider:s.id==='UI16'}[guideTab])&&(guideType==='all'||guideType===s.group||guideType===priority(s))&&guideQuery.trim().toLowerCase().split(/\s+/).every(w=>[s.id,s.title,s.desc,groups[s.group],priority(s),s.id==='UI16'?'分隔線 16':''].join(' ').toLowerCase().includes(w)))
 html('guideList',choices.map(s=>B('go:'+s.id,'','<span class="code badge tone'+(s.group==='core'?0:['file','smart'].includes(s.group)?2:['task','audit','scan'].includes(s.group)?1:3)+'">'+s.id+'</span><span class="grow">'+s.title+(priority(s)?'<span class="guidePriority">'+priority(s)+'</span>':'')+'<small>'+s.desc+'</small></span>'+I(visited.has(s.id)?'History':'ChevronRight',15),'option'+(scene===s?' on':''))).join('')||empty('SearchX','找不到相符情境','試試其他關鍵字或清除條件。',B('guide','RotateCcw','清除篩選','sm on')))
 html('guideCount',choices.length+' / '+guides.length+' 項 <span class="hideS">· 範例獨立操作，結束後還原</span>')
}
function v2Action(k,v,i,a,f){
 let [key,data]=v.split(':')
 switch(k){
 case 'sceneGuide':guide(true);break
 case 'helpMenu':menu(a,'草稿筆記',[['guide','Compass','情境導覽','F1'],['keys','Keyboard','快捷鍵'],['mdHelp','FileCode','Markdown 語法'],['tryOCR','ScanText','試用時刻表辨識'],['diagnostics','FileCheck2','草稿資料檢查'],'-',['about','Info','關於草稿筆記']]);break
 case 'prevScene':go(guides[(guides.indexOf(scene)-1+guides.length)%guides.length]);break
 case 'imageOpts':imageOptions(a,v);break
 case 'setWidth':setView(key,{w:+data});break
 case 'setAlign':setView(key,{align:data});break
 case 'resetImage':setView(v,{w:0,align:'center'});break
 case 'customWidth':customWidth(v);break
 case 'applyWidth':{let n=+val('customValue');if(!Number.isInteger(n)||n<15||n>100)return toast('請輸入 15 至 100 的整數。','Info')||true;closeDialog();setView(v,{w:n});break}
 case 'moreSub':moreSub(a,v);break
 case 'mdFormat':mdAction(v);break
 case 'mdHelp':mdHelp();break
 case 'diagnostics':diagnostics();break
 case 'backups':backups();break
 case 'recover':{let d=docs().find(b=>b.id===v);if(!d)break;if(!scene){makeCopy(d,'還原');break}let r=cloneNote(d);r.title=(d.originTitle||title(d))+' · 還原';closeDialog();addDoc(r);break}
 case 'layoutChoice':{
  if(!captureSettings())break
  let [lw,rw,font,im]={compact:[220,284,14,74],normal:[282,322,14,96],detail:[325,366,16,112]}[v]
  Object.assign(tmpPrefs,{lw,rw,font,im,density:v});settings('layout',true);break}
 default:return scanAction(k,v)
 }
 return true
}
