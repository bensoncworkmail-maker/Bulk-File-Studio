'use strict';

let prefsTab='editor',tmpPrefs
function prev_settings(which='editor',keep=false){
 if(!keep)tmpPrefs={...p};let a=tmpPrefs;prefsTab=which
 const num=(key,label,low,high,cap='')=>F(label,'<input type="number" id="pref-'+key+'" min="'+low+'" max="'+high+'" step="1" value="'+a[key]+'">',cap)
 const sel=(key,label,items,cap='')=>F(label,S('pref-'+key,items,a[key]),cap),ck=(key,label)=>C('pref-'+key,label,a[key])
 let content={
 editor:sel('theme','主題',themes)+sel('density','清單密度',densities)+sel('font','字級',Object.fromEntries([13,14,15,16,17,18].map(x=>[x,x+' px'])))+num('limit','正文字數上限',0,10000000,'0 表示不設上限。調低上限不會裁切原有內容。')+ck('mono','使用等寬字體')+ck('wrap','自動換行')+ck('md','新草稿使用 Markdown')+ck('manual','固定正文高度，可拖曳調整')+num('height','手動高度（px）',140,2000),
 files:sel('drop','拖入附件的預設方式',drops,'只影響往後拖入的檔案與資料夾。')+sel('preview','圖片與檔案預覽',previews,'程式原始碼維持唯讀。')+num('im','縮圖高度（px）',48,360)+ck('thumb','以縮圖顯示圖片')+ck('inline','加入圖片後在游標位置插入引用')+sel('after','建立工作區紀錄後',after)+hint('從正文移除圖片引用，仍會保留附件。從附件面板移除只解除連結，不刪除來源。'),
 layout:'<div class="quick">'+B('layoutChoice:compact','','精簡','sm outline')+B('layoutChoice:normal','','標準','sm outline')+B('layoutChoice:detail','','詳細','sm outline')+'</div>'+sel('density','清單密度',densities)+sel('font','顯示字級',Object.fromEntries([13,14,15,16,17,18].map(x=>[x,x+' px'])))+num('lw','草稿清單寬度（px）',156,600)+num('rw','附件面板寬度（px）',275,640)+ck('left','展開草稿清單')+ck('right','展開附件面板')+ck('remember','記住上次視窗大小與位置')+'<div class="pair">'+num('ww','啟動寬度',460,3000)+num('wh','啟動高度',460,3000)+'</div>'+hint('窄視窗將清單與附件切換為覆蓋面板。')+B('resetLayout','RotateCcw','重設分隔線與編輯高度','outline'),
 behavior:ck('rem','允許草稿直接建立提醒')+ck('stickers','可將草稿釘選為桌面便條')+ck('shortcuts','啟用面板快捷鍵')+F('快速開啟草稿的全域快捷鍵',T('pref-hot',a.hot,'Ctrl+Alt+D'),'請使用未被其他功能佔用的快捷鍵。')+B('keys','Keyboard','查看快捷鍵','outline')+hint('Ctrl+S 儲存和 Esc 關閉不受面板快捷鍵設定影響。')+(scene?B('resetAll','RotateCcw','重設原型範例與偏好…','danger outline'):'')
 }[which]
 dialog('草稿設定','<div class="stack">'+tabs('prefsTab',{editor:'編輯',files:'附件與轉入',layout:'版面',behavior:'其他'},which)+content+'</div>',B('defaults','RotateCcw','預設值','sm')+'<span class="grow"></span>'+cancel()+primary('applyPrefs','套用','Check'),460,'SlidersHorizontal','drawer')
}
function captureSettings(){for(let x of qa('[id^="pref-"]')){let k=x.id.slice(5);if(x.type==='number'&&(!x.value||!x.checkValidity())){x.focus();toast('請輸入 '+x.min+' 至 '+x.max+' 之間的整數。','CircleAlert');return false}
 if(k==='pick43'){setPickMode43(tmpPrefs,x.value);continue}
 tmpPrefs[k]=x.type==='checkbox'?x.checked:typeof defaults[k]==='number'?Number(x.value):x.value}
 return true}
function prev_keys(){dialog('快捷鍵', '<div class="stack">'+meta([['新增草稿','Ctrl+N'],['立即儲存','Ctrl+S'],['另存與匯出','Ctrl+Shift+S'],['搜尋草稿','Ctrl+K'],['搜尋及取代正文','Ctrl+F'],['顯示或收合清單','Ctrl+B'],['附件面板','Alt+A'],['建立或編輯提醒','Alt+R'],['復原與重做','Ctrl+Z / Ctrl+Y'],['刪除清單中的草稿','Delete'],['開啟操作選單','Shift+F10'],['專注模式','F9'],['情境導覽','F1'],['圖片把手縮放','方向鍵 · Shift 加速'],['還原圖片','Enter 或按兩下把手'],['移動圖片引用','六點把手 · Alt + ↑ / ↓'],['並排圖片','六點把手 · Alt + ← / →'],['相對自由定位','Alt + 水平拖動圖片'],['移動畫布物件','方向鍵 · Shift 加速'],['複製畫布物件','Ctrl+D'],['格式化程式碼','Ctrl+Shift+F'],['OCR 框選','拖曳 · 方向鍵微調'],['分隔線調整','← / → · Home / End'],['還原分隔線','Enter 或按兩下'],['圖片切換與縮放','← / → · − / + · 0'],['返回或關閉','Esc']].map(([t,k])=>[t,'<kbd>'+k+'</kbd>']))+hint('瀏覽器可能優先攔截部分組合鍵。停用面板快捷鍵時，仍能使用畫面按鈕。')+'</div>',primary('close','完成'),480,'Keyboard')}
function aboutDrafts(){
 dialog('跨模組導覽、首次載入及自由畫布體驗改善',
  '<div class="stack"><strong>Bulk File Studio '+E(draftVersionLabel)+'</strong><div class="row">'+tag('設計基準 · Prototype v6')+tag('方案 C+ 延伸設計',2)+tag('DS 方案 B',1)+'</div>'+
  '<p>本版加快草稿與標籤管理切換，保留 25 項改善。按 F1 可操作 '+guides.length+' 個情境，包含 v5 原有 450 項（DN01～DN60 及 UI16 雙側單線分隔）與 100 項新增情境。</p>'+
  hint('草稿由本機資料庫自動儲存。情境導覽使用獨立範例，離開後還原草稿。示範操作不會移動原始檔案、變更桌面便條、發出排程通知或轉入工作區。')+
  '<p>從主程式的「更多」選單開啟草稿筆記及標籤管理。可在自訂快捷導覽中固定常用頁面。主程式與獨立視窗共用同一份草稿。批次合併或移除標籤前，請核對作用範圍與關聯項目。</p>'+
  '<p>附件預設保留原始路徑。正文圖片可等比縮放，也可選取多張圖片放到自由畫布。OCR 在本機進行，請核對辨識結果，特別是姓名和數字。</p>'+
  '<small>圖示採用 Lucide。編輯、排版與離線辨識使用的開源元件請參閱第三方授權。</small></div>',
  B('guide','Compass','情境導覽','on')+primary('close','完成'),560,'Info')
}
let guideTab='all',guideQuery='',guideType='all';const visited=new Set()
const guides=[],groups={all:'全部',core:'重點改善',note:'草稿與編輯',file:'圖片及附件',task:'提醒與工作區',system:'版面與例外',audit:'可靠性',smart:'智慧圖片',scan:'文字辨識 OCR',ux:'操作與顯示'}
function sceneDef(group,id,title,desc,index=0,run=()=>{},setup=()=>{}){guides.push({group,id,title,desc,index,run,setup})}
const def=(...a)=>sceneDef('core',...a),note=(...a)=>sceneDef('note',...a),file=(...a)=>sceneDef('file',...a),task=(...a)=>sceneDef('task',...a),sys=(...a)=>sceneDef('system',...a)
const openPane=()=>panel('right',true),openRail=()=>panel('left',true),view1=()=>preview(doc.files[0],'inline')
def('DN01','純圖片匯出','無文字時，提供另存圖片及完整草稿 ZIP。',3,()=>exportsUI())
def('DN02','附件路徑與副本','在兩種附件處理方式間切換，核對說明與紀錄預覽。',0,()=>sendOpen('travel'))
def('DN03','轉換清單類型','比對轉換預覽，保留原稿副本，完成後可復原。',0,()=>typePick('timeline'))
def('DN04','切換草稿的設定隔離','本稿已選複製，關閉後切換草稿，再開啟轉入表單。',0,()=>{mode='copy';rightPane();sendOpen('child',{master:'p2',attachments:'copy',remind:true})})
def('DN05','桌面便條衝突','比較兩份文字，選擇保留其中一份或同時保存。',1,()=>startConflict())
def('DN06','長提醒快照','檢查 4,000 字截斷提示，建立後可在排程中查看。',1,()=>reminder(),()=>{doc.body='本週會議摘要與後續追蹤\n'+Array.from({length:135},(_,i)=>'第 '+(i+1)+' 項　檢查草稿視窗、附件預覽與小視窗的操作，保留原有備份與記錄。\n').join('')})
def('UI16','第 16 項 · 單線分隔','寬視窗拖曳兩側邊界，或用方向鍵調整、按兩下重設。',0,()=>{if(!$('sl').hidden)$('sl').focus();else toast('窄視窗使用覆蓋面板，請放大視窗查看分隔線。','Info')})
note('N01','新草稿與自動儲存','輸入文字、等待 350 ms，再切換草稿。',0,()=>addDoc())
note('N02','草稿清單與搜尋','搜尋文字、檔名或標籤，切換排序及密度。',0,()=>{openRail();$('search').focus()})
note('N03','沒有搜尋結果','檢視空狀態，清除條件後恢復清單。',0,openRail,()=>{query='查無此筆'})
note('N04','只有圖片的草稿','無標題也可從時間及縮圖辨識筆記。',3,openPane)
note('N05','待辦清單','勾選、排序或新增項目，檢查進度。',0,()=>$('tasks').scrollIntoView({block:'nearest'}))
note('N06','工作流程','變更各步驟狀態並調整順序。',2)
note('N07','時間軸','修改事件日期，匯出時自動依日期排列。',4)
note('N08','Markdown 預覽','切換編輯與預覽，查看標題、引用、清單和粗體。',5,()=>{isMDPreview=true;render()})
note('N09','搜尋與取代','搜尋「海」並選擇單次或全部取代。',0,()=>{findOpen();$('needle').value='海';scan();hide('replaceBox',false)})
note('N10','標籤管理','新增或移除標籤，再從清單篩選。',0,()=>act('tags'))
note('N11','草稿右鍵選單','可釘選、複製、重新命名及刪除。',1,()=>{openRail();act('noteMenu:'+doc.id,q('.note.active'))})
note('N12','桌面便條同步','編輯便條，模擬同步或取消釘選。',1,()=>sticky(doc))
note('N13','刪除草稿確認','確認移除範圍並檢查獨立提醒。',1,()=>askDelete(doc))
note('N14','空白清單','從沒有草稿的狀態開始記錄。',0,()=>{},()=>{state.docs=[];state.rem=[];live()})
note('N15','標題與長文','檢查長標題、省略提示與獨立捲動。',1,()=>{},()=>{doc.title='跨部門文件檢查與專案交付清單 '.repeat(10);doc.body='測試段落，加上英文文字與多語系內容。 Quick draft — メモ\n'.repeat(150)})
note('N16','純文字與自訂副檔名','選擇文字輸出格式或自訂副檔名。',1,()=>exportsUI())
note('N17','清單項目上限','第 30 個項目後停用新增，仍可排序或移除。',0,()=>{$('tasks').scrollIntoView({block:'start'});addItem()},()=>{while(doc.items.length<30)doc.items.push(rowItem('核對第 '+(doc.items.length+1)+' 個行前項目'))})
note('N18','工作流程轉文字','預覽逐項狀態，選擇另留副本或復原。',2,()=>typePick('text'))
note('N19','複製與重新命名','建立未釘選的副本，修改標題後保留原稿。',1,()=>{addDoc(cloneNote(doc));renameNote(doc)})
file('A01','正文圖文混排','點圖片放大；選擇附件選單把圖片插入游標位置。',0,openPane)
file('A02','加入附件','試用範例或從裝置選取檔案。',0,chooseFiles)
file('A03','拖入連結','只記錄示意路徑，既有附件維持原狀。',0,dropInfo)
file('A04','同名附件副本','同名檔案自動編號，原始位置保留。',0,()=>{addFiles([sample('file')],'copy');openPane()})
file('A05','移動附件確認','取消不會加入；確認只模擬移動。',0,()=>addFiles([sample('txt')],'move'))
file('A06','圖片右鍵選單','查看圖片、OCR、複製、正文引用及解除連結。',0,()=>{openPane();attachMenu(doc.files[0],q('.thumb'))})
file('A07','圖片放大與導覽','滾輪縮放、拖曳平移、切換圖片及全螢幕。',0,view1)
file('A08','OCR 辨識並插入','核對示範文字後複製或插入正文。',3,()=>runOCR(doc.files[0],true))
file('A09','沒有可辨識文字','可改用時刻表範例，或手動輸入結果。',0,()=>runOCR(doc.files[0]))
file('A10','PDF 文件預覽','在範例文件內切換頁面。',0,()=>preview(doc.files[2]))
file('A11','純文字附件','唯讀預覽及複製文字。',6,view1)
file('A12','系統預設程式','查看交接說明，不啟動外部程式。',0,()=>systemOpen(doc.files[0]))
file('A13','每次詢問預覽方式','在內建、獨立及系統程式之間選擇。',0,()=>preview(doc.files[0],'ask'))
file('A14','受限格式保護','原始碼只會在內建預覽顯示。',7,()=>systemOpen(doc.files[0]))
file('A15','來源遺失','可重新連結或解除已中斷的附件。',0,()=>missing(doc.files.at(-1)),()=>doc.files.push(sample('lost')))
file('A16','移除使用中的圖片','確認一併移除引用，保留來源，之後可復原。',0,()=>act('remove:'+doc.files[0].id))
file('A17','附件 ZIP','預覽哪些檔案可打包，哪些只能記錄路徑。',0,()=>exportsUI('zip'))
file('A18','獨立圖片預覽','試用獨立視窗的操作。',0,()=>preview(doc.files[1],'window'))
file('A19','資料夾資訊','檢視來源、方式和路徑。',0,()=>fileInfo(doc.files[3]))
file('A20','解除正文引用','移除正文中的圖片引用，仍保留附件。',0,()=>act('unref:'+doc.files[0].id))
file('A21','附件清單與縮圖切換','在附件面板的更多操作中改回縮圖。',0,openPane,()=>p.thumb=false)
file('A22','限制外部開啟','未允許的檔案類型只能檢視資訊。',7,()=>systemOpen(doc.files[0]),()=>{doc.files[0]={id:uid(),kind:'file',name:'安裝檔.exe',path:'範例／安裝檔.exe',mode:'link',size:356900}})
file('A23','重新命名附件','保留原位置、引用及副檔名，只變更顯示名稱。',0,()=>act('rename:'+doc.files[0].id))
task('R01','快速設定提醒','從常用時間選擇一次、每日或每週提醒。',0,()=>reminder())
task('R02','提醒清單與編輯','查看、編輯、預覽和取消提醒。',1,reminderList)
task('R03','到期通知','預覽通知中的快照。',1,()=>act('fire:'+state.rem[0].id))
task('R04','草稿已刪除','仍可查看與管理原有獨立提醒。',0,reminderList,()=>state.docs.splice(1,1))
task('R05','過期時間','嘗試儲存過去的時間，檢查欄位提示。',0,()=>{reminder();$('at').value=dateInput(Date.now()-36e5);saveReminder()})
task('W01','建立工作區紀錄','選取表格、預覽結果並選擇保留或刪除草稿。',0,()=>sendOpen())
task('W02','明細與主紀錄','請先選擇主紀錄，再檢查欄位對應。',2,()=>sendOpen('child',{expanded:true}))
task('W03','自訂欄位對應','逐項指定正文、流程與額外欄位。',2,()=>sendOpen('project',{expanded:true}))
task('W04','相同欄位衝突','正文與標題不可使用同一欄位。',0,()=>{sendOpen('travel',{expanded:true,title:'topic',body:'topic'});reviewSend()})
task('W05','工作區提醒','建立後保留草稿並前往紀錄提醒。',0,()=>{sendOpen('travel',{after:'keep',remind:true});reviewSend()})
task('W06','轉入後刪除原稿','預覽中明示原稿處理方式。',0,()=>{sendOpen('simple',{after:'delete'});reviewSend()})
task('W07','空白草稿送出','不建立空白紀錄，先提示補充內容。',0,()=>{addDoc();sendOpen()})
task('W08','沒有可用表格','按更新表格模擬載入，原有草稿不變。',0,()=>sendOpen('',{offline:true}))
task('W09','欄位已變更','更新表格後重新確認對應。',2,()=>{sendOpen('project',{expanded:true,stale:true});reviewSend()})
task('W10','欄位長度限制','一般文字超過 2,000 字，改用行程說明或保留在紀錄筆記。',1,()=>{sendOpen('travel',{expanded:true,body:'topic'});reviewSend()},()=>doc.body='確認文件與圖表版本，再與同事核對更新日期。\n'.repeat(120))
task('W11','資料夾包含目標位置','阻擋將資料夾複製到自身內部，保留原附件。',0,()=>{sendOpen('travel',{attachments:'copy'});reviewSend()},()=>{let f=doc.files[3];f.overlap=true;f.name='資料工作區';f.path='D:\\資料工作區'})
task('W12','預覽後草稿已變更','版本不同時停止建立，返回後可再次預覽。',1,()=>{sendOpen('travel');reviewSend();doc.body+='\n新補充：確認下次會議時間。';doc.rev++;render(true);commitSend()})
sys('S01','專注模式','隱藏兩側面板；按 F9 或 Esc 返回。',0,()=>act('focus'))
sys('S02','深色主題','檢查深色表面、選取和工具列。',0,()=>{},()=>p.theme='dark')
sys('S03','石墨色與精簡清單','切換主題及清單密度。',2,()=>{},()=>{p.theme='graphite';p.density='compact'})
sys('S04','詳細清單及大字級','檢查折行、捲動及較大的字級。',0,()=>{},()=>{p.font=17;p.density='detail'})
sys('S05','草稿與附件設定','檢視偏好及預覽方式。',0,()=>settings('files'))
sys('S06','手動編輯高度','拖曳正文右下角，或切換自動高度。',0,()=>{},()=>{p.manual=true;p.height=280})
sys('S07','草稿上限','已有 50 份時，不再自動建立新稿。',0,()=>addDoc(),()=>{while(docs().length<50)state.docs.push(blank({title:'本機草稿 '+(docs().length+1)}))})
sys('S08','附件上限','第 49 個附件不會加入。',1,()=>addFiles([sample('txt')]),()=>{doc.files=Array.from({length:48},(_,i)=>({...sample('txt'),name:'參考文件 '+(i+1)+'.txt'}))})
sys('S09','貼上圖片上限','第 9 張剪貼簿圖片不會加入。',1,()=>addFiles([newImage('rail')],'paste'),()=>{doc.files=Array.from({length:8},(_,i)=>({...newImage(i%2?'light':'rail'),name:'圖片 '+(i+1)+'.png'}))})
sys('S10','圖片格式或大小','貼上時顯示限制，保留目前內容。',0,()=>problem('無法貼上圖片','請貼上 5 MB 以內、寬高各不超過 4,096 像素的 PNG 圖片。'))
sys('S11','儲存失敗','保留編輯內容，可重試或另存備份。',1,()=>{forceError=true;render()})
sys('S12','字數超出上限','保留現有長文，縮短內容或調整偏好後再輸入。',1,()=>toast('已保留超出新上限的內容。','Info'),()=>p.limit=18)
sys('S13','檔案校驗失敗','移動遇到校驗錯誤時不刪除來源。',0,()=>problem('無法完成移動','附件內容校驗失敗，已取消移動。請核對來源後重試。'))
sys('S14','窄視窗','試用側欄收合與切換，縮窄瀏覽器會自動改為覆蓋。',0,()=>{},()=>{p.left=p.right=false})
sys('S15','停用提醒與快捷鍵','驗證停用偏好，並可在其他設定中還原。',0,()=>settings('behavior'),()=>{p.rem=p.stickers=p.shortcuts=false})
sys('S16','結束與重開','Esc 先關閉子視窗與選單，再關閉面板。',0,()=>closeApp())
sys('S17','還原版面與偏好','分別重設欄寬與編輯高度，按套用後生效。',0,()=>settings('layout'),()=>{p.lw=213;p.rw=385;p.manual=true;p.height=210})
function baseEnterScene(sc){
 batchSet=null;
 stopScan();if(sc)visited.add(sc.id)
 floatM?.remove();fmtJob=null;closeDialog();closeMenu();hide('toast');hide('find');if(!scene&&saveStatus==='waiting')flush();clearTimeout(saveTimer);epoch++
 if(!scene){orig={state,forceError,overlay,focus,query,filter,undoMap,conflict,mode,attFilter,isMDPreview,cursor,folded,scroll:$('paper').scrollTop,listScroll:$('list')?.scrollTop||0,fileScroll:$('attachments')?.scrollTop||0}}
 scene=sc;forceError=false;closed=false;overlay='';typing='';sendData=null
 if(sc){
  state=seed();state.id=state.docs[sc.index].id;focus=isMDPreview=false;query=mode='';filter=attFilter='all';undoMap=new Map;conflict=null;folded=new Set;saveStatus='demo';live();cursor=doc?.body.length||0;sc.setup();cursor=doc?.body.length||0;render();sc.run()
 }else if(orig){
  let {scroll,listScroll,fileScroll}=orig;({state,forceError,overlay,focus,query,filter,undoMap,conflict,mode,attFilter,isMDPreview,cursor,folded}=orig);orig=null;live();render();$('paper').scrollTop=scroll;if($('list'))$('list').scrollTop=listScroll;if($('attachments'))$('attachments').scrollTop=fileScroll;flush()
 }
}
