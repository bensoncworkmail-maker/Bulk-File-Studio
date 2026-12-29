'use strict';

// Each example starts with a disposable copy of the same sample set.
const useCoast=()=>coast43(doc),act43=s=>()=>act(s,q('[data-a="'+s+'"]')||$('bar')),openWork=()=>showWorkspace('trip1')
function suite43(key,prefix,name,rank,rows,setup){
 groups[key]='v4 · '+name
 rows.forEach(([title,desc,run,prepare,idx,level],i)=>{
 let entry={id:prefix+pad(i+1),group:key,index:idx??0,title,desc,setup:prepare??setup??(()=>{}),run:run||(()=>{}),rank:level||rank}
 guides.push(entry)
 })
}
const richTest=()=>{useCoast();doc.type='text';doc.items=[]}
function selectWords(n=1,l=2){locate(n,l);rememberRange(true)}
function openCtx(){selectWords(1,2);let el=q('.rt43'),r=el.getBoundingClientRect();textContext(el,{x:r.left+12,y:r.top+23})}
const openPicker=()=>{cursor=doc.body.length;tablePicker()}
const boardMany=()=>{openArtDemo();artMany=new Set([0,1]);paintArt()}
const richTable=()=>{doc.rich=true;doc.type='text';doc.items=[];doc.body='接駁車時刻表\n'+asPipe(tripRows)+'\n請於發車前十分鐘抵達。';doc.marks=[{s:'接駁車時刻表',block:'h2'}]}
const mdTable=()=>{richTable();doc.rich=false;doc.md=true}
const selectCells=(r,c)=>()=>focusCell(1,r,c)
function gridTest(action,r=1,c=0){return ()=>{focusCell(1,r,c);gridOp(action)}}
function wImg(n){return ()=>{openWork();wView(n)}}
const fmtExample=(k,src)=>()=>setCodeDoc(k,src)
const sqlShort=fmtExample('sql','select name, region from coast_stops where active=1 order by region,name;')
const setupTransfer=()=>{useCoast();doc.tags=['旅行','攝影'];doc.type='checklist'}
const stExample=()=>{doc.pin=true;separate()}
const preselected=ids=>()=>setSelect(true,ids)
suite43('nav43','NV','入口與視窗','P1',[
 ['主程式草稿筆記頁','切換至資料工作區，再回到這篇海岸散策，確認兩側面板保留。'],
 ['獨立視窗接續','試著編輯正文，再按右上的「移回主程式編輯」。兩個入口共用同一份內容。',act43('nav43:win')],
 ['快速返回草稿','在工作區按草稿筆記，檢查編輯位置。',()=>{locate(6);openWork()}],
 ['取消固定導覽','由更多選單重新固定草稿筆記，觀察導覽列。',()=>{openWork();act('nav43:more',q('.compact43'))},()=>{p.pin43=false}],
 ['保留搜尋與排序','保留「攝影」篩選，切換模組後返回。',openWork,()=>{query='攝影';p.sort='alpha'}],
 ['專注編輯','按 F9 進入或離開專注模式，檢查新工具列。',act43('focus')],
 ['同稿編輯衝突','桌面便條也有更新，選擇保留兩份後再切換頁面。',()=>startConflict('改從基隆出發，上午十點集合。'),stExample],
 ['新草稿預設格式','選擇格式化文字並套用，再按新增草稿。',()=>toolOptions()],
 ['工具列固定','捲動長稿，格式工具保留在頂端。',undefined,()=>{useCoast();p.bar43='pin';doc.body+='\n'+Array.from({length:22},(_,i)=>'第 '+(i+1)+' 段　海岸踏查與交通時間核對。').join('\n')}],
 ['純文字快速入口','切換為 Markdown 或格式化文字，檢查內容仍然保留。',undefined,()=>{doc.title='';doc.type='text';doc.body='把下一次出發的時間寫在這裡。';doc.items=[];doc.files=[]}]
],richTest)
suite43('rich43','RT','格式化文字','P0',[
 ['編輯選取文字','選取文字，調整粗體、斜體和底線。試用 Ctrl+Z 還原。',()=>selectWords(10,4)],
 ['局部字級與字重','將已選文字改為 20 px、半粗體，其餘內容保留原樣。',()=>{selectWords(1,5);richCommand('size43','20');richCommand('weight43','600')}],
 ['局部字型','選取正文，嘗試宋體、等寬與系統字型。',()=>{selectWords(7,5);richCommand('face43','serif')}],
 ['文字色彩','點選顏色，僅套用到目前文字。',()=>{selectWords(1,2);richCommand('fore','',q('.fore43'))}],
 ['螢光標記與移除','選取文字後使用標記或清除格式。',()=>{selectWords(7,7);richCommand('mark','#fff0a8')}],
 ['段落樣式與行距','切換標題、引用、清單、對齊及縮排。',()=>{selectWords(0,5);richCommand('align','',q('.align43'))}],
 ['清單與核取方塊','在清單按 Enter 繼續輸入，再點方塊標示完成。',()=>locate(0),()=>{richTest();doc.body='購票\n備妥水壺\n確認記憶卡\n行前筆記';doc.marks=doc.body.split('\n').map((s,i)=>({s,block:['task','task','task','quote'][i],done:i===0}))}],
 ['選取時浮動','常駐工具列已隱藏，重新選取一句文字，檢查浮動控制。',()=>selectWords(1,7),()=>{richTest();p.bar43='float'}],
 ['連結與程式碼段落','為已選文字加上參照網址。此原型不會載入外部網頁。',()=>{selectWords(1,2);richCommand('link')}],
 ['樣式轉換保護','查看純文字輸出並確認保留副本，或取消轉換。',act43('plain')]
],richTest)
suite43('tables43','TB','視覺表格','P0',[
 ['新增空白表格','移動滑鼠選擇欄列，按一下插入；表格直接顯示於正文。',openPicker,()=>{doc.md=true;doc.body='請填寫行程資料。';doc.items=[];doc.type='text'}],
 ['在游標位置插入','已將游標放在兩段文字之間，選擇尺寸或載入範例。',()=>{locate(6);tablePicker()},()=>{richTest();doc.body='本日接駁計畫\n備註與回程時間'}],
 ['直接編輯儲存格','在目前儲存格輸入內容，使用 Tab 與 Shift+Tab 移動。',selectCells(1,1)],
 ['新增列與欄','從最末格按 Tab 追加列，或按「＋欄」。',selectCells(3,2)],
 ['刪除與還原','用表格選單移除目前列或欄，再按 Ctrl+Z。',()=>{focusCell(1,2,1);gridMenu(1,q('[data-a^=gridMenu43]'))}],
 ['拖曳或輸入欄寬','輸入第一欄的寬度，或直接拖曳標題儲存格的右邊線。',gridTest('width',0,0)],
 ['儲存格對齊','時間欄已置中，從選單切換為靠左或靠右。',gridTest('center')],
 ['依時間排序','先查看降冪結果，再從表格工具切換升冪。',gridTest('reverse')],
 ['Excel 多格貼上','複製試算表的多列多欄後貼上，表格將向右及向下擴充。',selectCells(1,0),()=>{richTable();doc.body='交通資訊\n'+asPipe([['站名','班次'],['','']])}],
 ['Markdown 格線與語法','修改原始語法並按更新表格，再以格線、原始語法和預覽互相檢查。',gridTest('pipe'),mdTable]
],richTable)
suite43('multi43','MS','正文框選','P1',[
 ['從左右留白框選','從正文側邊拉出選取框，避免影響一般文字選取。'],
 ['多選模式','從段落拖過兩張圖，按 Ctrl 點選個別元件，或點空白處結束。',preselected([])],
 ['加選與連續選取','按 Ctrl 加選、Shift 連選，按 Esc 返回編輯。',preselected([1])],
 ['圖片與段落整組移動','拖曳已選區塊或按上下鍵，一次移動三個元件。',preselected([0,1,2])],
 ['跨類型複製貼上','複製表格和小標，再選取目的位置並按 Ctrl+V。',preselected([3,4])],
 ['複製圖片引用','按 Ctrl+D 建立兩份圖片引用，檢查附件計數。',preselected([1,2])],
 ['只刪除正文引用','用 Delete 移除引用並按 Ctrl+Z 還原。原附件保持可用。',preselected([1,2,4])],
 ['剪下及還原','已剪下小標和表格。可復原或將它們貼到新位置。',()=>{setSelect(true,[3,4]);bulk43('cut')}],
 ['多張圖片一起排列','用排列選單設定靠齊、等寬並排、展開或收合。',()=>{setSelect(true,[1,2]);bulk43('arrange',q('[data-a="bulk43:arrange"]'))}],
 ['程式區塊、分隔線與畫布','可以同時選取分隔線、程式碼區塊和畫布引用，並整組移動。',preselected([1,2,3]),()=>{let f=docs()[8].files[0];richTest();doc.files.push(f);doc.body='路線查詢\n---\n'+String.fromCharCode(96).repeat(3)+'sql\nselect * from route;\n'+String.fromCharCode(96).repeat(3)+marker(f.id)+'結果摘要'}]
],richTest)
suite43('canvas43','MG','圖片與畫布多選','P1',[
 ['單擊選取、雙擊預覽','按圖可選取，按兩下或空白鍵才開啟唯讀檢視。',()=>act('choose43:cape_1')],
 ['鍵盤圖片操作','圖片已取得焦點，試按空白鍵，再用 Esc 返回。',()=>{highlightPhoto('rail_1');q('[data-pic=rail] .imagefull').focus()}],
 ['拖動相對定位','拖曳第一張圖的水平位置，再拖曳右下角縮放。放開後不開啟預覽。',undefined,()=>{smaller();doc.views.cape_1.x=8}],
 ['保留單擊預覽偏好','本情境使用單擊預覽。可由編輯偏好切換回單擊選取。',undefined,()=>{p.image43='open';smaller()}],
 ['畫布框選','在畫布空白處拖曳，或按 Ctrl 點選多個圖層。',openArtDemo],
 ['多個圖層一起移動','兩張圖片已選取，拖動其中一張，或使用方向鍵微調。',boardMany],
 ['建立與解散群組','影像已成組。取消選取再按任一張圖，檢查連動。',()=>{boardMany();artBatch('group')}],
 ['畫布群組對齊','選取標題及副標，試用靠左或靠上對齊。',()=>{openArtDemo();artMany=new Set([2,3]);paintArt()}],
 ['複製群組與調整層次','複製多個圖層並移至最上層，原圖層保留。',()=>{openArtDemo();artMany=new Set([3,4]);artBatch('copy')}],
 ['畫布批次復原','已移除兩個圖層。按復原還原，再試用重做。',()=>{boardMany();artBatch('delete')}]
])
suite43('fmt43','FM','智慧格式化','P0',[
 ['一般 SQL 一鍵排版','按格式化直接排版，再查看差異或復原。'],
 ['選取範圍排版','只處理第一個查詢，核對後段原文不變。',()=>{let n=doc.body.indexOf(';')+1;locate(0,n)},fmtExample('sql','select id,name from stops where id=3;\nselect name from other_table;')],
 ['完整正文及選取範圍','由格式化選單指定全文，或只處理已選部分。',()=>{locate(0,doc.body.length);formatMenu(q('#formatNow'))}],
 ['每次比較','已設定每次預覽。先核對兩側內容，再按套用格式。',()=>fastFormat(),()=>{sqlShort();p.fmt43='review'}],
 ['直接格式化 JavaScript','套用後用 Ctrl+Z 還原程式原文。',()=>fastFormat(),()=>{setCodeDoc('js','function total(items){return items.map(x=>x.cost).reduce((s,n)=>s+n,0)}');p.fmt43='direct'}],
 ['Oracle PL/SQL 先預覽','智慧模式會讓你先檢查 PL/SQL 註解和縮排。',()=>fastFormat(),fmtExample('plsql')],
 ['不完整 SQL','查看語法提示，套用按鈕應停用。原文保持不變。',()=>fastFormat(),fmtExample('sql','select id, name from')],
 ['大量變更預覽','多段查詢觸發智慧預覽，取消後仍可修改。',()=>fastFormat(),fmtExample('sql',Array.from({length:160},(_,i)=>'select '+i+' as n from dual;').join('\n'))],
 ['JSON 排版記錄','按下格式化後，從提示或選單查看上次差異。',undefined,fmtExample('json','{"route":"海岸線","stops":["瑞芳","鼻頭角","南雅"]}')],
 ['CSS 與格式化偏好','切換三種模式，接著排版樣式表。',()=>formatMenu(q('#formatNow')),fmtExample('css','main{display:grid;gap:8px}.title{color:#563dae;font-weight:bold}')]
],sqlShort)
suite43('tags43','TG','標籤管理','P1',[
 ['全域及模組標籤','切換適用範圍，查看同名標籤各自的使用次數。',()=>tagLibrary()],
 ['草稿標籤候選','從全域或草稿標籤選取，再輸入專屬分類。',tagEditor],
 ['建立全域標籤','填寫名稱，選擇顏色及適用範圍。',()=>tagForm()],
 ['新增草稿專屬標籤','檢查草稿專屬分類不會出現在其他模組候選清單。',()=>{tagScope='draft';tagForm()}],
 ['重新命名與顏色','編輯全域攝影標籤，檢查已關聯的內容。',()=>tagForm(state.tags43[1])],
 ['跨模組搜尋','輸入標籤或關聯內容名稱，點使用次數查看來源。',()=>{t44.q=tagQuery='攝影';tagLibrary(false)}],
 ['從標籤開啟內容','查看草稿、工作區及其他模組的關聯。',()=>tagUses(state.tags43[1])],
 ['同名標籤合併','核對來源範圍，確認後才合併至全域標籤。',()=>{let row=state.library43[0];row.tagRefs=[state.tags43[7].id];mergeTags()}],
 ['不相容的範圍','將全域標籤合併至專屬標籤時會阻止確認。',()=>{mergeTags();$('from43').value=state.tags43[1].id;$('to43').value=state.tags43[3].id;checkMerge()}],
 ['工作區紀錄標籤','在紀錄上套用全域或工作區標籤，不影響原草稿。',()=>{openWork();act('wsTag43')}]
])
suite43('send43','WT','轉入與欄位','P0',[
 ['預設儲存位置摘要','選擇表格後先核對摘要，需要時再展開欄位對應。',()=>sendOpen('travel')],
 ['避免重複對應','標題已另存為行程名稱。打開正文欄位，查看已停用的欄位。',()=>sendOpen('travel',{expanded:true,title:'topic'})],
 ['多個額外欄位','修改日期或預算，新增另一個欄位。',()=>sendOpen('travel',{expanded:true,extra:'date',value:'2026-12-26',extra43:[['cost','1200']]})],
 ['標籤帶入選項','勾選帶入標籤，再核對預覽中的兩個標籤。',()=>sendOpen('travel',{carry:true})],
 ['程式碼目標核對','檢查提示並將程式碼移到紀錄筆記或長文字欄。',()=>sendOpen('project',{body:'owner',expanded:true}),sqlShort],
 ['工作流程對應','把清單對應至進度流程，檢查額外欄位與筆記。',()=>sendOpen('project',{expanded:true,items:'workflow',extra:'owner',value:'攝影組'}),()=>{},2],
 ['複製附件並保留原稿','確認附件路徑、標籤及建立後的草稿處理方式。',()=>{sendOpen('travel',{attachments:'copy',carry:true,after:'keep'});reviewSend()}],
 ['一鍵查看已建立紀錄','已建立原型紀錄。由提示開啟紀錄，或切換資料工作區。',()=>{sendOpen('travel',{attachments:'copy',carry:true,after:'keep'});reviewSend();commitSend()}],
 ['資料異動阻擋','原稿已變更，嘗試建立時必須回到最新預覽。',()=>{sendOpen('travel');reviewSend();doc.rev++}],
 ['明細主紀錄及提醒','選擇主紀錄，建立後繼續設定提醒。',()=>sendOpen('child',{remind:true,expanded:true,after:'keep'})]
],setupTransfer)
suite43('viewer43','WV','共用預覽','P0',[
 ['工作區整合附件','單擊卡片，檢查整合的附件區及三張圖片。',openWork],
 ['圖片與檔案分頁','切換圖片、檔案與資料夾、全部，檢查計數。',()=>{openWork();act('wtab43:img')}],
 ['可讀檔名與真實位置','清單使用易讀名稱。點更多查看完整 UUID 及複製路徑。',()=>{idPhotoWS();openWork();act('wlay43:list')}],
 ['跨模組共用圖片預覽','檢查相片名稱、像素、大小及縮圖，按左右鍵切換。',wImg(1)],
 ['縮放與平移','捲輪縮放後拖曳圖片，點原始大小或符合視窗。',wImg(0)],
 ['全螢幕與 Esc','按一次 Esc 返回一般預覽，再按一次關閉。',()=>{wImg(0)();act('full')}],
 ['只點外部才關閉','從圖片拖至遮罩放開應繼續瀏覽，直接點擊遮罩才會關閉。',wImg(2)],
 ['跨模組停用遮罩關閉','設定已停用，從遮罩點擊無法關閉，請使用 Esc 或關閉按鈕。',wImg(1),()=>p.readClose=false],
 ['工作區文字辨識','使用全圖與框選辨識，工作區可複製文字，原紀錄維持唯讀。',()=>{wImg(2)();act('ocr:wstime')}],
 ['文件預覽與分隔線','切換文件頁面，再回工作區調整兩側分隔線。',wImg(3)]
])
function idPhotoWS(){let f=state.library43[0].media[0];f.name='3d910f5c-4ae2-4a63-a686-c252301b1b8a-000001.png';f.path='工作區附件／旅行計畫／'+f.name}
suite43('details43','UX','閱讀、便條與細節','P2',[
 ['閱讀預設比較','比較精簡、標準、舒適、大字，自訂字級及行距。',()=>{reading();preset43(2)},richTest],
 ['相同便條收合同步預覽','內容相同時同步停用。試著新增一行。',()=>sticky(doc),stExample],
 ['便條差異與圖片位置','比較文字變更與相鄰圖片，再同步新增內容。',()=>showSticky('先到觀景台集合。\n帶上腳架，下午沿著海岸散步。'),stExample],
 ['拼字檢查跟隨偏好','取用草稿的拼字偏好，校對便條後保留原附件。',()=>sticky(doc),()=>{stExample();p.spell=false;doc.body='Ruifang / Jinshuiying '+marker('rail')}],
 ['工作流程焦點','逐一編輯工作流程，檢查柔和底色、焦點底線及鍵盤操作。',()=>$('item0').focus(),undefined,2],
 ['自訂常用提醒','修改常用分鐘數並套用，核對距離提醒時間。',()=>{reminder();act('setFast43')}],
 ['過期快捷選項','當晚的提示已過期，查看已停用的選項及明早提醒。',()=>{reminder();quickTime(3)},()=>{}],
 ['繁體中文右鍵選單','選取文字，從右鍵選單開啟字型設定或加入常用文字片段。',openCtx,richTest],
 ['深色下的文字與表格','檢查工具列、圖片選取、焦點、表格與分隔線。',()=>highlightPhoto('cape_1'),()=>{useCoast();p.theme='dark'}],
 ['大字與高對比','切換窄視窗，檢查換行、工具列收納與表格水平捲動。',undefined,()=>{useCoast();p.theme='contrast';p.font=16;p.size=20}]
])
