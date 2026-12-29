'use strict';
// v6 • 25 groups × 4 prepared states in the existing isolated scenario runner.
function group45(n,name,rows){
 const key='N'+pad(n);groups[key]='v6 · '+pad(n)+' · '+name
 rows.forEach(([title,desc,run,prep],i)=>guides.push({group:key,id:'X'+pad(n)+'ABCD'[i],title,desc,index:0,rank:[1,2,3,6,7,9,13,14,16,18,25].includes(n)?'P0':'P1',setup:prep||richTest,run:run||(()=>{})}))
}
const open45=(k,mode='auto')=>()=>route45(k,mode)
function first45(target,how='slow',from='ws'){
 return ()=>{
 if(from==='ws')clients44()();else if(from==='tags')tagLibrary();else if(from==='zip')page45('zip')
 visit45=new Set([from]);route45(target,how)
 }
}
function fill45(){
 richTest()
 let now=Date.now()
 while(docs().length<50){let n=docs().length+1
 docs().push(blank({title:'勘景紀錄 '+pad(n)+' · '+['瑞芳','南雅','鼻頭角','龍洞'][n%4],body:'沿線地點 '+n+' 的拍攝備忘。'+(n===49?'潮汐觀測':'步道與交通'),updated:now-86400000*n,tags:[n%2?'攝影':'旅行'],files:n%3===0?[newImage('rail')]:[]}))
 }
}
function narrow45(){richTest();p.pinTags44=true;p.nav44=['ws','draft','fav','track','tags','search','snip','tools','rules','repair','home','zip']}
function full45(){richTest();p.right=p.left=false}
function plain45(){richTest();doc.rich=doc.md=doc.code=false;doc.body='明日行程\n08:40 瑞芳車站集合\n09:20 鼻頭角步道\n16:30 南雅奇岩';doc.marks=[]}
function install45(layers='pair',opts={}){
 const base=boardDemo(),[light,rail,headline,sub,arrow,note]=base.items
 let pair=[{...light,x:79,y:77,w:356,h:194,rot:-3},{...rail,x:270,y:198,w:358,h:185,rot:3}]
 let choices={pair,one:[pair[0]],small:[{...rail,x:70,y:64,w:280,h:136,rot:0}],rotate:[{...light,x:0,y:0,w:331,h:235,rot:-27}],arrow:[{...arrow,x:161,y:89,w:310,h:139,rot:10}],type:[{...headline,x:50,y:21,w:760,h:420}],note:[{...note,x:120,y:75}],wide:[{...light,x:70,y:162,w:821,h:215,rot:0}],tall:[{...rail,x:101,y:47,w:230,h:458,rot:0}],pile:[...pair,{...note,x:132,y:314,w:255,h:100,rot:-5}],all:base.items}
 return {...base,items:choices[layers],output45:{...opt45,...opts}}
}
function sceneArt45(kind,options={},display='out'){
 return ()=>{
 openBoard()
 if(kind!=='empty'){boardState=install45(kind,options);artPick=boardState.items.length-1;artRefresh()}
 if(display==='out')act('stage45:out')
 if(display==='fit')act('zoom45:fit')
 if(display==='plus')act('artZoom')
 renderOut45()
 }
}
function boardPage45(type,options={},w=0,old=false){
 return ()=>{richTest();let b=install45(type,options);if(old)delete b.output45
 let f=makeBoardFile(b,'海岸拼貼.png','composite45')
 doc.files.push(f);doc.body='海岸拼貼　／　週末的拍攝筆記'+marker(f.id)+'選擇「編輯畫布」即可再次調整圖層。';doc.views={[f.id+'_1']:{w,solo:true,align:'center'}};doc.marks=[]}
}
const editBoard45=()=>openBoard(att('composite45'))
function seePhoto45(n=0){let el=figures()[n];if(el){highlightPhoto(el.dataset.rid);el.scrollIntoView({block:'nearest'})}}
const closed45=()=>{richTest();p.left=p.right=true}
const fewPins45=()=>{richTest();p.pin43=p.pinTags44=false;p.nav44=['ws','fav']}
const dark45=()=>{richTest();p.theme='dark'}
const tagsFront45=()=>{richTest();p.pinTags44=true;p.nav44=['tags','ws','draft','zip','track','snip']}
group45(1,'草稿筆記首次開啟閃爍',[
 ['首次從工作區開啟','保留客戶頁面，待草稿準備好才切換。慢速提示可取消。',first45('draft')],
 ['快速開啟略過提示','模擬 80 毫秒載入，檢查是否直接顯示草稿。',first45('draft','fast')],
 ['首次失敗保留工作區','等待錯誤提示，按「重試」。原先選取的客戶仍可在返回後查看。',first45('draft','fail')],
 ['多次開啟保留輸入位置','草稿已有選取範圍。切到工作區再返回，檢查插入點、標題及圖文。',()=>{selectWords(1,6);visit45.add('ws')}]
])
group45(2,'標籤管理首次開啟閃爍',[
 ['工作區直達標籤','觀察載入過程，標籤清單與總覽應同時出現。',first45('tags')],
 ['從草稿前往標籤','可在提示出現時按「取消」，草稿應留在原位。',first45('tags','slow','draft')],
 ['失敗後重新取得標籤','按重試直接開啟標籤管理，再核對關聯資料。',first45('tags','fail','zip')],
 ['保留標籤篩選','已查詢「旅行」。從頂列切換至工作區，再由固定入口返回。',()=>{tagLibrary();visit45.add('tags');$('tagsQ').value='旅行';$('tagsQ').oninput()},tagsFront45]
])
group45(3,'直接載入指定目標頁面',[
 ['跨模組開啟草稿','從 ZIP 工具直接進入草稿，避免經過資料工作區。',first45('draft','slow','zip')],
 ['直達標籤關聯內容','開啟標籤管理後定位「攝影」，可檢視各來源。',featured44(1)],
 ['切換中改選另一頁','正在開啟標籤時按 ZIP 工具，遲到的載入結果不應覆蓋新頁。',first45('tags','slow','ws')],
 ['取消與再開啟','選擇目的頁和慢速載入，按 Esc 取消後再試。',loadingLab45]
])
group45(4,'延後載入非必要資源',[
 ['查看準備狀態','檢查已使用的模組與資源。從說明選單可再次開啟此視窗。',loadingLab45],
 ['程式碼按需載入','開啟 SQL 編輯器，調整縮排或執行格式化，再查看資源狀態。',null,()=>{richTest();doc.rich=false;doc.code=true;doc.lang='sql';doc.body='select place, arrival from coast_stops where day = 1 order by arrival;'}],
 ['需要匯出才啟動 ZIP','勾選要打包的草稿，再按「匯出 ZIP」。只有這次操作會要求下載。',()=>page45('zip')],
 ['選取圖片才辨識','從右側圖片附件選擇時刻表，開啟文字辨識。',()=>{act('atab:image');if($('right').hidden)act('right')}]
])
group45(5,'大量草稿的初始化',[
 ['分段顯示 50 份草稿','向下捲動草稿清單，接近尾端時自動載入下一批。',()=>{if($('left').hidden)act('left')},fill45],
 ['尚未顯示的草稿也能搜尋','搜尋命中第 49 份的「潮汐觀測」，清空後恢復分段清單。',()=>{query='潮汐觀測';rail();if($('left').hidden)act('left')},fill45],
 ['依附件篩選大量草稿','已篩選含圖片的草稿。切換排序和密度，核對結果。',()=>{filter='image';rail();if($('left').hidden)act('left')},fill45],
 ['重新進入保留進度','已展開第二批草稿，切換頁面再回來，檢查捲動位置。',()=>{moreRows45();$('list').scrollTop=460;if($('left').hidden)act('left')},fill45]
])
group45(6,'統一主程式頂部導覽列',[
 ['在資料工作區切換','查看共用的六個快捷入口、更多與右側工具，點草稿筆記。',clients44()],
 ['標籤管理保留主導覽','從標籤頁前往 ZIP 工具，再從相同位置開啟更多。',kit44(),tagsFront45],
 ['收藏與追蹤保持同列','切換我的收藏、Everything 追蹤與文字片段，確認位置一致。',()=>page45('fav')],
 ['獨立草稿精簡列','以獨立視窗模式編輯。按「移回主程式」恢復共用導覽。',win44]
])
group45(7,'統一「更多」選單',[
 ['隱藏已顯示的固定頁面','檢查分類。畫面上已有的快捷頁面不重複，未顯示的排在常用頁面。',toolbar44],
 ['工作區顯示相同分類','從資料工作區選擇標籤管理，再次開啟更多核對順序。',()=>{clients44()();toolbar44()}],
 ['未固定的入口依分類排列','只有兩頁固定，從「文字與檔案」開啟 ZIP 工具。',toolbar44,fewPins45],
 ['原有功能列仍可展開','已展開原有功能列，可橫向捲動切換各頁或按右側關閉。',()=>act('all45')]
])
group45(8,'統一快捷導覽設定及排序',[
 ['拖曳調整固定順序','使用把手把 ZIP 工具移至第二位，套用後切換頁面。',()=>customize44()],
 ['方向鍵按鈕調整','先固定標籤管理，再用上下箭頭將其移至草稿前。',()=>customize44(),fewPins45],
 ['取消不套用','暫時取消固定草稿。按取消，確認原來入口仍在。',()=>{customize44();act('navChange44:draft')}],
 ['重設與共用排序','已固定多個入口。選擇還原預設並套用，到標籤管理核對。',()=>customize44(),narrow45]
])
group45(9,'保留 ZIP 工具與全部入口',[
 ['ZIP 工作頁','選取草稿，檢查檔名及內容，再自行決定是否匯出。',()=>{page45('zip');act('chooseZip45:'+doc.id)}],
 ['被擠出的固定頁面','ZIP 工具排在最後，縮窄或打開更多，核對常用頁面。',toolbar44,narrow45],
 ['取消固定仍能開啟','已從導覽移除 ZIP 工具，在「文字與檔案」中重新找到。',toolbar44,()=>{richTest();p.nav44=p.nav44.filter(k=>k!=='zip')}],
 ['從首頁搜尋入口','輸入「檔案」或「ZIP」，從結果開啟對應模組。',()=>page45('home')]
])
group45(10,'選單展開位置與邊界',[
 ['靠齊觸發按鈕','一般視窗中更多選單靠按鈕右緣，檢查是否遮住觸發按鈕。',toolbar44],
 ['窄視窗改從左側開啟','縮窄視窗至 970 px 以內，按左上選單鍵檢查對齊。',null,narrow45],
 ['選單高度與捲動','固定頁面最少時，使用鍵盤走訪到最下方，確保項目可見。',toolbar44,fewPins45],
 ['Esc 還原焦點','在標籤管理按 Esc 收起更多，確認鍵盤可從原按鈕繼續。',()=>{tagLibrary();toolbar44()}]
])
group45(11,'跨頁圖示及按鈕狀態',[
 ['目前頁面標記','標籤頁已固定，觀察底色、圖示及鍵盤焦點。',kit44(),tagsFront45],
 ['未固定頁面標記','在未固定的檔案比較頁開啟更多，檢查「目前頁面」。',()=>{page45('compare');toolbar44()}],
 ['深色模式與操作提示','停留在公用圖示或用 Tab 切換，檢查狀態對比。',()=>q('#top .help45').focus(),dark45],
 ['跨頁最近開啟','從最近開啟清單回到前一個模組，檢查歷史順序。',()=>{history45=['zip','track','tags','ws'];historyMenu45(q('#top .wsClock44').offsetWidth?q('#top .wsClock44'):q('#top .help45'))}]
])
group45(12,'分開全域與草稿專屬操作',[
 ['全域設定','從設定進入草稿、畫布或工作區偏好。',prefs45],
 ['草稿次工具列','在次工具列使用提醒、附件、釘選或送往工作區。',()=>act('remind')],
 ['附件專屬選單','附件設定只影響附件檢視，不影響主導覽。',()=>{if($('right').hidden)act('right');act('panelOptions',q('[data-a=panelOptions]'))}],
 ['工作區操作留在表格旁','在客戶頁面開啟表格檢視設定，與頂部的全域設定比較。',clients44('wSettings44')]
])


group45(13,'自由畫布智慧適應內容',[
 ['兩張圖片偏向左側','比較「智慧適應」和「完整畫布」的邊界與尺寸，再插入正文。',sceneArt45('pair')],
 ['單張小圖自適應','切換至編輯，移動圖片再看預覽，位置不應改變圖片比例。',sceneArt45('small')],
 ['文字、便箋及相片合成','檢查便箋是否完整，再調整便箋位置與圖片疊放順序。',sceneArt45('pile')],
 ['從多選圖片建立畫布','選取兩張圖帶入畫布，改為堆疊或並排後檢查輸出。',art44([1,2]),photos44]
])
group45(14,'自動裁切多餘空白',[
 ['陰影與旋轉外緣','圖片靠近左上角並已旋轉。比較緊貼內容與完整畫布，檢查外緣。',sceneArt45('rotate',{mode:'trim',bg:'clear'})],
 ['箭頭端點與線寬','透明背景顯示為方格，檢查線條與箭頭末端。',sceneArt45('arrow',{mode:'trim',bg:'clear'})],
 ['文字的實際可見範圍','文字框很大。預覽應依實際字形裁切，切換編輯查看文字框。',sceneArt45('type',{mode:'trim',bg:'white'})],
 ['空畫布輸出保護','空畫布按插入時應保留編輯器。加入一張圖片再試。',sceneArt45('empty',{},'edit')]
])
group45(15,'自訂畫布輸出邊距',[
 ['預設四邊留白','智慧適應預設每邊 16 px，調成 32 px 比較尺寸。',sceneArt45('pair')],
 ['零邊距','由 0 改成 1 px，預覽寬高各增加 2 px。',sceneArt45('type',{pad:0,bg:'clear'})],
 ['大邊距與上限','嘗試輸入超過 160 或負數，離開欄位後檢查限制值。',sceneArt45('note',{pad:120,bg:'white'})],
 ['切換完整畫布','完整畫布停用邊距。切回智慧適應，恢復 36 px。',sceneArt45('small',{mode:'full',pad:36})]
])
group45(16,'保留雙側單線分隔改善',[
 ['左右各一條實線','拖曳草稿清單與附件側欄的分隔線，雙擊還原預設寬度。',null,closed45],
 ['鍵盤調整側欄','焦點在左側分隔線時，用左右方向鍵調寬，再以 Tab 移動。',()=>{if(!$('sl').hidden)$('sl').focus()},closed45],
 ['標籤管理雙側分隔','在寬視窗拖曳標籤範圍及總覽分隔線，檢查相鄰邊框。',featured44(0)],
 ['工作區收合與展開','查看紀錄總覽。切換面板時，每個交界應只有一條分隔線。',openWork]
])
group45(17,'畫布符合內容及符合視窗',[
 ['小物件放大檢視','已聚焦左上方圖片，切換符合視窗，檢查輸出尺寸維持不變。',sceneArt45('small',{},'fit')],
 ['橫向構圖符合視窗','寬圖置於畫布中央，切換兩種檢視並核對圖層座標。',sceneArt45('wide',{},'edit')],
 ['直向構圖符合內容','窄長圖應完整呈現，點放大再回到符合內容。',sceneArt45('tall',{},'fit')],
 ['還原放大視角','放大後可捲動，再按符合視窗看全圖。格線不會進入輸出。',sceneArt45('all',{},'plus')]
])
group45(18,'保留原始圖層及再次編輯',[
 ['調整既有圖層','編輯便箋文字，儲存後再按編輯畫布，核對內容及層次。',editBoard45,boardPage45('pile')],
 ['相容既有完整畫布','舊畫布沒有輸出偏好，先保留完整畫布。切換智慧適應後儲存。',editBoard45,boardPage45('pair',{},0,true)],
 ['正文自訂寬度不受影響','正文寬度為 58%。編輯邊距後儲存，確認原本寬度。',()=>seePhoto45(),boardPage45('pair',{pad:20},58)],
 ['取消時保留原稿','已移動圖層，按取消並確認捨棄，再次編輯檢查原始座標。',()=>{editBoard45();act('artCenter')},boardPage45('one')]
])
group45(19,'記住畫布輸出偏好',[
 ['新畫布沿用設定','已設定智慧適應、32 px 和白色背景。加入圖層，檢查預覽。',()=>openBoard(),()=>{richTest();p.canvas45={mode:'smart',pad:32,bg:'white'}}],
 ['本次變更不套用下一次','取消勾選記住設定，插入圖片後再開新畫布，恢復預設值。',sceneArt45('one',{pad:48,bg:'clear'})],
 ['從設定調整預設值','調整邊距及背景後套用。打開新畫布檢查結果。',canvasPrefs45],
 ['既有畫布保留個別設定','新畫布預設 16 px。這幅已儲存的畫布仍保留 40 px 與透明背景。',editBoard45,boardPage45('pair',{pad:40,bg:'clear'})]
])
group45(20,'圖片下方的操作列',[
 ['長檔名與完整提示','停留檢查完整檔名，確認拖曳與尺寸操作仍可使用。',()=>seePhoto45(),()=>{richTest();doc.files[0].name='東北角海岸散策－鼻頭角步道－燈塔觀景點與步道入口紀錄－原始圖片.png'}],
 ['三圖並排縮窄','每張圖保留寬度和進階操作，縮窄後可用更多選擇。',()=>seePhoto45(1),photos44],
 ['畫布編輯捷徑','使用圖下方的編輯畫布按鈕，回到原始圖層。',null,boardPage45('pile')],
 ['選取與預覽分開','按空白鍵開啟大圖，Esc 返回後仍可調整選取圖片。',()=>{seePhoto45();q('#body .imagefull')?.focus()}]
])
group45(21,'格式化文字工具列分組',[
 ['字型與段落','展開全寬工具列，調整字級、字重和段落樣式。',()=>selectWords(1,7),full45],
 ['常用格式與顏色','選取文字套用粗體、文字顏色及螢光標記。',()=>selectWords(6,13)],
 ['靠齊與清單','選一段文字，打開段落對齊、行距和縮排。',()=>{selectWords(1,5);let a=q('#mdTools .align43');act('rt43:align',a?.offsetWidth?a:q('#mdTools .more43'))},full45],
 ['次要功能收入更多','開啟最右側的更多格式，插入分隔線或程式碼區塊。',()=>act('rt43:more',q('#mdTools .more43'))]
])
group45(22,'簡化純文字工具列',[
 ['快速切換至格式化文字','先輸入一行，再切換至格式化文字。確認原文字保留。',null,plain45],
 ['次要工具與表格入口','從純文字的更多工具選擇表格或 Markdown。',()=>act('plainMore45',q('#mdTools [data-a=plainMore45]')),plain45],
 ['快速調整閱讀字級','修改閱讀偏好，檢查文字內容及輸出維持原樣。',()=>act('reading'),plain45],
 ['切換時保留圖片','同一份純文字草稿含有圖片。切換格式並查看圖片與附件。',null,()=>{richTest();doc.rich=false;doc.body='海邊行程'+marker('cape')+'回程從南雅出發。'}]
])
group45(23,'區分正文圖片與附件數量',[
 ['正文兩處、附件三張','對照標題右方的正文圖片與右側圖片附件頁籤，找出未引用的時刻表。',()=>{if($('right').hidden)act('right')}],
 ['同一圖片多處引用','同一張圖片出現兩次，仍只佔一份附件。點引用數定位。',null,()=>{richTest();doc.files=[doc.files[0]];doc.body='上午'+marker('cape')+'下午'+marker('cape');doc.views={}}],
 ['尚未插入正文','只有文字，但附件有三張圖片。從附件選一張插入。',()=>act('atab:image'),()=>{richTest();doc.body='挑一張照片作為封面。'}],
 ['畫布合成結果','合成圖只佔正文一處，原始圖片仍保留在附件中。',()=>act('atab:image'),boardPage45('pile')]
])
group45(24,'提升次要文字可讀性',[
 ['清單摘要與時間','比較選取列與一般列的標題、摘要和時間。',null,()=>{richTest();p.density='detail'}],
 ['附件大小、檔名及說明','查看右欄的照片檔案大小與拖入設定文字。',()=>{if($('right').hidden)act('right')}],
 ['標籤關聯資訊','深色模式檢查使用次數、範圍和日期。',featured44(0),dark45],
 ['石墨色紀錄總覽','查看主檔標籤、附件路徑與日期是否清楚。',openWork,()=>{richTest();p.theme='graphite'}]
])
group45(25,'窄視窗及不同 DPI 顯示',[
 ['窄視窗導覽','利用顯示比例控制縮窄內容，確認左上角選單可到達全部頁面。',()=>density45(1.5),narrow45],
 ['125% 編輯區','以 125% 預覽三欄配置，檢查圖片排列和編輯工具列。',()=>density45(1.25)],
 ['150% 標籤總覽','模擬較高顯示比例，檢查可收合的標籤範圍與總覽。',()=>{tagLibrary();density45(1.5)}],
 ['200% 工作區','提高顯示比例後切換卡片與清單，核對新增按鈕及更多選單。',()=>{clients44()();density45(2)}]
])
function density45(x=1){
 let actual=Math.min(x,Math.max(1,innerWidth/335))
 document.documentElement.style.setProperty('--mag45',actual)
 let a=$('app');a.dataset.target45=x;a.style.zoom=actual;a.style.height=(100/actual)+'dvh'
 a.classList.toggle('small45screen',a.clientWidth<970);a.classList.toggle('tiny45screen',a.clientWidth<620)
 if($('mag45')){
  let m=$('mag45')
  m.value=x
  for(let o of m.options)o.textContent=Math.round(100*Number(o.value))+'%'
  if(actual<x&&m.selectedOptions[0])m.selectedOptions[0].textContent=Math.floor(actual*100)+'%*'
  m.title=actual<x?'視窗太窄，暫時限制縮放以保留操作空間。加寬視窗後將回到 '+Math.round(x*100)+'%。':'顯示比例模擬'
 }
 layout();resize44();if(surface==='draft')reflow()
}
function mountDensity45(){
 let el=$('scenario');if(!scene?.id?.startsWith('X25')||!el||$('mag45'))return
 el.insertAdjacentHTML('afterbegin',S('mag45',{1:'100%',1.25:'125%',1.5:'150%',2:'200%'},Number($('app').dataset.target45)||1,'aria-label="模擬顯示比例"'))
 $('mag45').onchange=()=>density45(+val('mag45'))
}
