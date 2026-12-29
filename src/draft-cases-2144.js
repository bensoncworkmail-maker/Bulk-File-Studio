'use strict';

// Four reproducible examples for each of the 30 changes.
function improve44(n,name,rows){
 let key='G'+pad(n);groups[key]='v5 · '+pad(n)+' · '+name
 rows.forEach(([title,desc,run,prepare,index],j)=>guides.push({id:'V'+pad(n)+'ABCD'[j],group:key,title,desc,rank:n<=6||[16,22,23,26].includes(n)?'P0':n===30?'P2':'P1',setup:prepare||richTest,index:index??0,run:run||(()=>{})}))
}
const toolbar44=()=>{let a=q('#top .more44');more44(a?.offsetWidth?a:q('#top .navAll44'))}
const clients44=(...steps)=>()=>{showWorkspace();act('sheet43:client');for(let a of steps)act(a,q('[data-a="'+a+'"]'))}
const contact44=(...steps)=>clients44('child44:client0',...steps)
const kit44=(...steps)=>()=>{tagLibrary();for(let a of steps)act(a,q('[data-a="'+a+'"]'))}
const tagsPick44=(ids,action)=>()=>{tagLibrary();ids.forEach(i=>act('pickT44:'+state.tags43[i].id));if(action)act('tBatch44:'+action)}
const featured44=i=>()=>{tagLibrary();act('showTag44:'+state.tags43[i].id)}
const photos44=()=>{richTest();attach3()}
const art44=(ids,layout)=>()=>{setSelect(true,ids);act('take44');if(layout&&$('out44'))act('artPlace44:'+layout)}
const agenda44=type=>()=>{richTest();doc.type=type;doc.body='週末外拍，依序確認以下三項。';doc.items=['瑞芳車站集合','前往鼻頭角步道','回程取件'].map((name,i)=>({name,status:['done','active','pending'][i],date:i?'2026-12-2'+(6+i):'',id:uid()}))}
const onTask44=(i=0)=>()=>{let t=qa('#tasks .dragitem')[i];t?.scrollIntoView({block:'nearest'});t?.focus({preventScroll:true})}
const noPins44=()=>{richTest();p.pin43=false}
const spaces44=()=>{richTest();doc.body='\n\n'+doc.body.replace('沿途','\n\n沿途')+'\n\n'}
const selectAll44=()=>{setSelect(true,[]);bulk43('all')}
const quiet44=()=>{richTest();p.guide44=false}
const win44=()=>nav44('win')
const waitPic44=()=>{openWork();wView(0);delay44=2100;act('nextPic')}
improve44(1,'主程式的草稿筆記入口',[
 ['直接開啟草稿頁','在工作區按「草稿筆記」，確認清單與正文直接在主程式開啟。',clients44()],
 ['更多選單也能找到','已取消固定。從頁面選單開啟草稿筆記，再將它固定。',()=>{openWork();toolbar44()},noPins44],
 ['保留當前草稿','在海岸散策修改標題，切換至工作區再回來，核對文字與圖片。'],
 ['從工作區開獨立草稿','選擇「在獨立視窗開啟草稿」，以右上角的視窗按鈕切回主程式。',()=>{clients44()();toolbar44()}]
])
improve44(2,'快捷導覽與固定設定',[
 ['重新排列快捷頁面','拖曳左側把手，把草稿移到工作區上方，再按套用。',()=>customize44()],
 ['恢復固定草稿','在其他頁面按草稿筆記旁的固定，檢查頂部順序。',()=>customize44(),noPins44],
 ['取消變更','已從待套用清單移除草稿。按取消後，檢查頂部仍有草稿入口。',()=>{customize44();act('navChange44:draft')}],
 ['還原預設順序','試用還原預設，再套用並重新開啟設定查看順序。',()=>customize44(),()=>{richTest();p.nav44=['tags','fav','draft','ws'];p.pinTags44=true}]
])
improve44(3,'工作區預覽穩定顯示',[
 ['首次開啟工作區照片','從紀錄總覽點選縮圖，確認底圖和預覽框同時顯示。',openWork],
 ['不同長寬比連續切換','按左右鍵切換照片、時刻表。留意工具列與背景遮罩位置。',wImg(1)],
 ['慢速換圖保留前一張','模擬兩秒載入。等待時可切到第三張，較晚完成的請求會被忽略。',waitPic44],
 ['反覆關閉與開啟','點遮罩關閉，再開另一張縮圖，檢查背景捲動與目前圖號。',wImg(2)]
])
improve44(4,'點空白處取消多選',[
 ['空白處結束框選','已選兩張圖。點正文左右留白，檢查選取工具列收起。',preselected([1,2])],
 ['從選取回到輸入','按第一段其中一個字，直接在該處接續編輯。',preselected([0,1])],
 ['操作工具時保留選取','展開排列選單，再收合。兩張圖片應保持選取。',()=>{preselected([1,2])();act43('bulk43:arrange')()}],
 ['鍵盤退出多選','按 Esc 清除表格與段落的選取狀態，再繼續輸入。',preselected([3,4,5])]
])
improve44(5,'排除空白占位元件',[
 ['保留分段但略過空行','全選後只計算有效段落、圖和表格。檢查沒有重複的輸入提示。',selectAll44,spaces44],
 ['只有換行的草稿','按全選。空白內容不計數，也不提供刪除引用。',preselected([]),()=>{richTest();doc.body='\n\n   \n'}],
 ['保留有意義的分隔線','全選兩段文字和中間的分隔線。對照上下空行。',selectAll44,()=>{mdTable();doc.body='出發\n\n---\n\n抵達'}],
 ['空白表格保留結構','全選時，空白儲存格組成的表格仍是單一元件。',selectAll44,()=>{richTest();doc.body='\n'+asPipe([['日期','地點'],['',''],['','']])+'\n'}]
])
improve44(6,'拖曳預覽與插入位置',[
 ['時間軸插入線','拖曳集合行的把手到最後一行下方，核對日期和目的位置。',onTask44(),agenda44('timeline')],
 ['工作流程拖曳摘要','把第二個項目向上拖，移動時仍可看見狀態與項目名稱。',onTask44(1),agenda44('workflow')],
 ['整組移動圖片','拖動任一選取圖片，在段落之間放開，確認兩張圖一起移動。',preselected([1,2])],
 ['取消未完成的排序','拖動第一項，按 Esc 再放開，檢查原有次序未變。',onTask44(),agenda44('checklist')]
])
improve44(7,'選取圖片建立自由畫布',[
 ['單張圖片快速建立','圖片已選取。按建立自由畫布，拖曳圖層，再插入正文。',()=>highlightPhoto('cape_1')],
 ['保留原圖另加畫布','移動圖片後直接插入正文，原本兩張圖片仍在。',art44([1,2])],
 ['取代引用與復原','按取代圖片引用，再按 Ctrl+Z。核對附件和圖片位置。',()=>{art44([1,2])();if($('out44')){$('out44').value='replace';$('out44').onchange()}}],
 ['加入已有畫布','選擇一幅已有畫布，匯入後調整新增圖層的位置。',art44([1]),()=>{richTest();doc.files.push(docs()[8].files[0])}]
])
improve44(8,'多圖自動排列與圖層',[
 ['三張圖片智慧排列','獨立移動每張圖，確認長寬比與圖層順序。',art44([1,2,3]),photos44],
 ['切換水平與垂直排列','目前水平並排。按排列切換至垂直排列，試用畫布復原。',art44([1,2],'row')],
 ['三圖網格與層次','從圖層清單拖曳順序，再選擇網格排列。',art44([1,2,3],'grid'),photos44],
 ['跨類型加入畫布','保留文字圖層並將表格轉為快照。可在插入前取消。',art44([0,1,4])]
])
improve44(9,'預設格式化文字與個人偏好',[
 ['新草稿顯示編輯工具','直接輸入文字，再選取一段調整字級與粗體。',()=>addDoc()],
 ['明確選擇純文字','已指定純文字為新草稿格式。新增後不會自動轉為格式化文字。',()=>addDoc(),()=>{richTest();p.new43='plain'}],
 ['原稿保留 Markdown','在已有的 Markdown 草稿操作表格，再新增一篇檢查預設格式。',null,mdTable],
 ['工具列與新稿偏好','選擇工具列的顯示方式和新稿格式，再開新草稿試用。',act43('tool43')]
])
improve44(10,'簡化返回主程式按鈕',[
 ['主頁免返回按鈕','以導覽列切換頁面，確認沒有重複的返回按鈕。'],
 ['獨立視窗精簡圖示','停在右上移回主程式圖示閱讀提示，按一下移回。',win44],
 ['移回時續編同一篇','已開啟時刻表。先編輯儲存格，移回主程式後核對文字。',win44,richTable],
 ['獨立視窗的專注模式','按 F9 切換專注模式，結束後再移回主程式。',win44,sqlShort]
])
improve44(11,'整合情境導覽入口',[
 ['從說明選單進入','查看情境導覽、快捷鍵和原型說明的分工。',act43('helpMenu')],
 ['隱藏狀態列入口','狀態列已隱藏導覽，按 F1 仍能直接進入。',null,quiet44],
 ['跨頁使用 F1','在標籤頁按 F1，搜尋 V11C，再結束模擬。',kit44()],
 ['核對原型範圍','在說明檢查版本與情境數，再由導覽找到 UI16。',act43('about')]
])
improve44(12,'焦點、懸停及選取狀態',[
 ['比較焦點和已選格式','用上下方向鍵移動焦點，對照當前格式的勾號。',act43('format')],
 ['時間軸欄位焦點','在日期與名稱間按 Tab，確認欄位高度和分隔線維持穩定。',()=>qa('#tasks .itemtext').at(-1)?.focus(),agenda44('timeline')],
 ['深色模式鍵盤操作','按 Tab 走訪按鈕，注意焦點、停留與目前頁面的差異。',()=>q('#meta [data-a=format]')?.focus(),()=>{richTest();p.theme='dark'}],
 ['清單選取與點選反應','把指標移到別的標籤，確認目前選取與懸停容易分辨。',featured44(1)]
])
improve44(13,'多選外框與工具列',[
 ['圖文混合多選','勾號顯示選取狀態。按 Ctrl 點圖加選，留意已選數量。',preselected([0,2])],
 ['大表格選取可讀性','選取表格後仍可閱讀欄名和時間，使用上下鍵移動整張表格。',preselected([1]),richTable],
 ['多選操作與結束','使用全選、複製與刪除，按 Ctrl+Z 還原內容。',selectAll44],
 ['多選圖片排列選單','用工具列將圖片設為等寬，再點正文空白處離開。',preselected([1,2,3]),photos44]
])
improve44(14,'跨模組拖曳排序',[
 ['待辦鍵盤排序','拖曳把手已取得焦點，按 Alt＋↓ 移動，再按復原。',onTask44(),agenda44('checklist')],
 ['圖層拖曳及復原','由圖層清單調動照片前後順序，核對畫布後再復原。',openArtDemo],
 ['調整頁面順序','用拖曳把手或上下箭頭移動固定頁面，套用後查看位置。',()=>customize44()],
 ['長清單自動捲動','拖曳項目至底部邊緣，待清單捲動後選擇目的位置。',onTask44(),()=>{agenda44('workflow')();doc.items=Array.from({length:24},(_,i)=>({...doc.items[i%3],id:uid(),name:pad(i+1)+'　'+doc.items[i%3].name}))}]
])
improve44(15,'圖片檢視器載入與釋放',[
 ['取消等待中的圖片','在兩秒內按取消載入，確認留在第一張。',waitPic44],
 ['只顯示最後一次選圖','第二張模擬延遲。已接著選第三張，檢查稍後沒有跳回第二張。',()=>{waitPic44();act('nextPic')}],
 ['回到草稿附件','關閉工作區圖片後回到草稿再預覽，核對圖號與名稱。',()=>{openWork();wView(1);closeDialog();nav44('draft');preview(doc.files[0],'inline')}],
 ['停用點背景關閉','點預覽框外時維持顯示，按 Esc 或關閉按鈕退出。',wImg(0),()=>{richTest();p.readClose=false}]
])
improve44(16,'保留雙側單線分隔改善',[
 ['草稿兩側分隔線','左右各保留一條實線。停留時加深，拖曳調寬，雙擊還原。',null,()=>{richTest();p.left=true;p.right=true}],
 ['標籤三欄分隔','調整分類及關聯總覽寬度，再收起總覽，檢查沒有殘留分隔線。',featured44(1)],
 ['工作區雙側分隔','拖曳資料表與紀錄總覽的分隔線，檢查卡片欄數跟著調整。',openWork],
 ['鍵盤微調與還原','在寬視窗聚焦分隔線，按左右鍵調整，雙擊還原預設。',()=>{kit44()();$('tl44')?.focus()}]
])


improve44(17,'標籤管理獨立頁面',[
 ['瀏覽全部標籤','按名稱或使用次數排序，選一個標籤檢視關聯。',kit44()],
 ['常用標籤捷徑','取消固定一個常用標籤，再切回全部檢查它仍存在。',kit44('ts44:pinned')],
 ['找出未使用標籤','檢查未使用項目的關聯數，再編輯名稱及顏色。',kit44('ts44:unused')],
 ['檢視設定','設定預設排序、分類側欄及快捷導覽固定狀態。',()=>{tagLibrary();tagView44()}]
])
improve44(18,'標籤管理的選單與快捷導覽',[
 ['從更多選單進入','在頁面清單選擇標籤管理，檢查獨立頁面的分類。',toolbar44],
 ['直接使用固定頁面','標籤管理已排在最前面。按頂部頁籤從工作區直接切換。',clients44(),()=>{richTest();p.nav44=['tags','ws','draft'];p.pinTags44=true}],
 ['由草稿清單開啟','點草稿清單底部的標籤管理，再返回原稿。'],
 ['從標籤選擇器深入管理','從管理標籤開啟完整頁面，按返回後接續原先的選擇。',tagEditor]
])
improve44(19,'全域與模組專屬標籤',[
 ['同名不同範圍','搜尋已限定「旅行」。比較全域與工作區專屬的關聯。',()=>{tagLibrary();t44.q='旅行';showTags44()}],
 ['新增全域標籤','新增「外拍」，選擇顏色，再從草稿的快速選擇器使用。',()=>{tagLibrary();tagForm()}],
 ['新增草稿專屬標籤','範圍預設為草稿筆記，建立後檢查標籤分類。',()=>{kit44('ts44:draft')();tagForm()}],
 ['工作區標籤篩選','只顯示工作區專屬標籤，核對客戶標籤的使用紀錄。',kit44('ts44:workspace')]
])
improve44(20,'標籤跨模組關聯總覽',[
 ['攝影的四種來源','查看草稿、資料工作區、我的收藏與追蹤項目，按名稱開啟。',featured44(1)],
 ['由標籤定位至草稿','從右側開啟草稿，試用返回標籤，確認保留原先總覽。',featured44(0)],
 ['工作區關聯直達','開啟北岸影像工作室，核對客戶代號及附件。',featured44(5)],
 ['從追蹤回到管理頁','打開追蹤項目，檢視相關標籤，再關閉詳情。',featured44(6)]
])
improve44(21,'標籤多選與批次管理',[
 ['連續和不連續選取','按住 Shift 連選，Ctrl 點按另一個名稱加選，核對筆數。',tagsPick44([1])],
 ['批次套用顏色','選一種顏色，同時套用至三個標籤，再復原這次修改。',tagsPick44([2,5,9],'color')],
 ['批次固定至常用','按固定，切換至常用標籤檢查結果。',tagsPick44([3,9])],
 ['只全選過濾結果','已全選工作區專屬分類，核對選取數不包含其他模組。',kit44('ts44:workspace','allTag44')]
])
improve44(22,'保留各模組的快速標籤操作',[
 ['草稿就地加標籤','從常用或最近使用選擇，也可用逗號輸入新名稱。',tagEditor],
 ['紀錄快速套用','為工作區行程加入取景地，完成後回到同一筆總覽。',()=>{openWork();assignTag(wsCurrent(),'workspace')}],
 ['收藏項目的常用標籤','在取景參考資料夾加入全域標籤，或從收藏專屬項目選擇。',()=>{tagLibrary();assignTag(state.other43[0],'fav')}],
 ['Everything 追蹤項目','為近七日更新的圖片指定追蹤標籤，確認範圍。',()=>{tagLibrary();assignTag(state.other43[1],'track')}]
])
improve44(23,'合併、刪除與影響範圍確認',[
 ['合併至同名全域標籤','檢查來源與目的地。合併後在關聯總覽查看更新。',()=>{tagLibrary();mergeTags(state.tags43[7].id,state.tags43[0].id)}],
 ['阻擋不適用的範圍','全域攝影含有多種來源。確認無法合併至僅供草稿使用的標籤。',()=>{tagLibrary();mergeTags(state.tags43[1].id,state.tags43[3].id)}],
 ['批次移除前確認','核對影響筆數與關聯名稱。先取消，再檢查原關聯仍在。',tagsPick44([1,9],'delete')],
 ['清理與復原','移除未使用的已封存標籤，再用復原恢復標籤。',tagsPick44([11],'delete')]
])
improve44(24,'工作區圖示按鈕分組',[
 ['主表操作群組','確認表格設定及更多操作相鄰，新增紀錄有獨立文字按鈕。',clients44()],
 ['主檔釘選、總覽與編輯','在明細右上角的同一組圖示操作，核對對象都是主檔。',contact44()],
 ['表格次要操作','展開更多表格操作，檢查選單和新增紀錄互不干擾。',clients44('workMore44')],
 ['切換總覽後編輯主檔','明細已展開主檔總覽。按鉛筆，確認編輯的是北岸影像工作室。',contact44('viewMaster44')]
])
improve44(25,'主表與明細工具列一致化',[
 ['兩層級保持清單檢視','由客戶清單進入明細，再回主表，檢查檢視切換位置。',clients44('wsDisplay43:list')],
 ['明細新增與分類','在文件／位置新增一條路線，核對不同分頁的筆數。',contact44('childTab44:1','newRec44')],
 ['主表與明細套用篩選','先篩選已確認，再由卡片進明細並返回，核對原篩選。',clients44('wSetFilter44:已確認')],
 ['明細儲存格檢視','在三個分頁間切換，核對搜尋、檢視與新增位置一致。',contact44('wsDisplay43:grid')]
])
improve44(26,'搜尋工具列的收合位置',[
 ['從搜尋列末端收合','按搜尋列最右端箭頭，核對新增按鈕不會變成下拉選單。',clients44()],
 ['收合後快速展開','按搜尋圖示或 Ctrl+F，直接輸入客戶名稱。',clients44('fold44')],
 ['明細獨立收合','展開明細搜尋後回到主表，檢查兩層能分別設定。',contact44('fold44')],
 ['收合仍保留篩選','目前只顯示待跟進客戶。重新展開並清除篩選，檢查三筆紀錄。',clients44('wSetFilter44:待跟進','fold44')]
])
improve44(27,'區分快捷導覽與浮動工具釘選',[
 ['工具列設定圖示','按頂部自訂快捷導覽，調整頁面順序。明細釘選不受影響。',contact44()],
 ['浮動工具釘選','釘選已啟用。再點主檔圖釘，檢查快捷導覽位置未改變。',contact44('pinMaster44')],
 ['固定標籤管理入口','在快捷導覽套用新設定，觀察主檔圖釘仍維持原狀。',()=>{contact44('pinMaster44')();customize44();act('navChange44:tags')}],
 ['標籤常用與導覽固定','把單個標籤固定為常用，再檢查頁面導覽未被變更。',featured44(9)]
])
improve44(28,'統一圖示按鈕互動狀態',[
 ['圖示懸停提示','在釘選、總覽及編輯上停留，按 Tab 逐一檢查焦點框。',()=>{contact44()();q('[data-a=pinMaster44]')?.focus()}],
 ['啟用與停用並列','只選一個標籤，合併暫不可用。再選一個檢查按鈕狀態。',tagsPick44([5])],
 ['作用中的檢視按鈕','目前為儲存格檢視，滑過清單後再點選，觀察按鈕差異。',clients44('wsDisplay43:grid')],
 ['石墨色下的選取與焦點','觀察主檔釘選狀態，再以鍵盤切換其他按鈕。',contact44('pinMaster44'),()=>{richTest();p.theme='graphite'}]
])
improve44(29,'窄視窗與縮放適應',[
 ['導覽空間不足','縮窄視窗，從更多或左上選單開啟未顯示的頁面。',null,()=>{richTest();p.pinTags44=true;p.nav44=Object.keys(pages44)}],
 ['窄版標籤總覽','縮窄視窗後開啟標籤，關閉側欄再切換分類。',featured44(1)],
 ['明細工具列換行','調整視窗寬度或放大至 125%，檢查分頁和新增操作可用。',contact44('childTab44:1')],
 ['縮放圖片仍可操作','調整瀏覽器縮放或視窗尺寸，再切換圖片並使用符合視窗。',wImg(1)]
])
improve44(30,'卡片自動排列與空間分配',[
 ['三張卡片自動分欄','拖動資料表側欄，觀察卡片欄數和間距隨寬度調整。',clients44()],
 ['單筆結果限制寬度','只保留一張客戶卡，檢查文字保持易讀和靠左排列。',clients44('wSetFilter44:進行中')],
 ['等寬與詳細密度','已切換至整齊等寬及詳細密度，再試用精簡和標準。',clients44('placeCols44:uniform','dense44:detail')],
 ['固定寬度與總覽','打開一筆紀錄總覽，核對固定寬度卡片如何換行。',clients44('placeCols44:fixed','showRec44:client0')]
])
