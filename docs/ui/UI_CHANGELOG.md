# UI 沿革

DG 1.0 · 2026-12-23 HKT · 方案 B · [PR #201](https://github.com/bensoncworkmail-maker/Bulk-File-Studio/pull/201)

[實作狀態](UI_IMPLEMENTATION_STATUS.md) · [UI 沿革](UI_CHANGELOG.md) · [設計規範](UI_DESIGN_SYSTEM.md) · [驗收矩陣](UI_ACCEPTANCE_CHECKLIST.md) · [元件目錄](UI_COMPONENT_CATALOG.html) · [歷史差距](UI_GAP_ANALYSIS.html) · [遷移計畫](UI_MIGRATION_PLAN.md)

按日期倒序記錄外觀、互動、影響頁面、DS 及證據。文件修訂獨立編號。發行紀錄仍由 [應用程式沿革](../../CHANGELOG.md) 管理。

|日期|版本|畫面 ID|規範|決策與限制|證據|
|---|---|---|---|---|---|
|2026-12-31|v1.222.5|tool/ocr|DS31、DS36、DS55、DS56、DS58、DS59、DS60|重新辨識前確認取代校正文字，保留標題和處理中輸入。版面仍待遷移。|[v1.222.5 驗收](STABILIZATION_2225.md)|
|2026-12-31|v1.222.5|tracking|DS14、DS43、DS45、DS46、DS59、DS60、DS64、DS65|超過 500 項可按排序分批選取並還原。每批獨立操作，沿用原有授權。|[v1.222.5 驗收](STABILIZATION_2225.md)|
|2026-12-31|v1.222.5|draft-notes.html|DS19、DS20、DS59、DS64、DS79|草稿與便條衝突對齊異動行。達比對上限並排全文，保留三種處理方式。|[v1.222.5 驗收](STABILIZATION_2225.md)|
|2026-12-31|v1.222.5|favorites|DS14、DS58、DS59、DS60|獨立面板等候單筆及整批複製完成。失敗可重試。|[v1.222.5 驗收](STABILIZATION_2225.md)|
|2026-12-31|v1.222.5|search、floating-search.html、floating.html、floating-tool-panel.html、text-compare、zip-update-mode-compare|DS58、DS59、DS60|搜尋、浮動工具、文字比較及 ZIP 目標路徑等候剪貼簿完成。沿用既有提示及權限。|[v1.222.5 驗收](STABILIZATION_2225.md)|
|2026-12-31|v1.222.5|settings-tab-home、settings-tab-appearance、settings-tab-workspace、settings-tab-text-compare、settings-tab-favorites、settings-tab-notes、settings-tab-planning、settings-tab-sharing、settings-tab-reminders、settings-tab-search、settings-tab-floating、settings-tab-stickers、settings-tab-snippets、settings-tab-shortcuts、settings-tab-prompt-builder、settings-tab-draft、settings-tab-system、settings-tab-data|DS15、DS55、DS60、DS65|各分類共用的差異查詢呈現實際比較欄位數和排除範圍，不列出敏感文字。|[v1.222.5 驗收](STABILIZATION_2225.md)|
|2026-12-31|v1.222.5|info|DS20、DS45、DS65|更新沿革及指南，盤點章節數取自同一來源。|[v1.222.5 驗收](STABILIZATION_2225.md)|
|2026-12-31|v1.222.4|log-sticker.html、draft-notes.html|DS14、DS19、DS20、DS55、DS56、DS60、DS65|剛釘選就取消時先等該便條編輯器就緒，再核對版本及儲存結果。重新釘選、逾時或視窗變更都停止舊要求。|[穩定性驗收](STABILIZATION_2224.md) · PR #202|
|2026-12-31|v1.222.4|favorites|DS14、DS19、DS20、DS31、DS55、DS56、DS60、DS65|從剪貼簿匯入時，主視窗再確認快捷動作、標籤及操作模式。保留原有確認畫面、授權與 2 MB 上限。|[穩定性驗收](STABILIZATION_2224.md) · PR #202|
|2026-12-31|v1.222.4|log-sticker.html、floating-capture.html、text-compare、prompt-builder、snippets、snippet-capture.html|DS14、DS19、DS20、DS31、DS55、DS56、DS60、DS65|修復右鍵複製圖片與非同步剪貼簿操作。匯入目標異動時停止舊請求，保留範本、提示詞與文字比較上限。|[穩定性驗收](STABILIZATION_2224.md) · PR #202|
|2026-12-31|v1.222.4|log-sticker.html、draft-notes.html、floating.html、settings-tab-favorites、settings-tab-floating|DS14、DS19、DS20、DS24、DS30、DS31、DS48、DS54～DS56、DS60、DS65、DS449|ST01～ST07 保護正文與批次取消，修正不限字數、跨段格式、貼圖佇列、焦點及框選提示。說明原生收藏選單的整組釘選。|[穩定性驗收](STABILIZATION_2224.md) · PR #202|
|2026-12-31|v1.222.3|settings-tab-home、settings-tab-appearance、settings-tab-workspace、settings-tab-text-compare、settings-tab-favorites、settings-tab-notes、settings-tab-planning、settings-tab-sharing、settings-tab-reminders、settings-tab-search、settings-tab-floating、settings-tab-stickers、settings-tab-snippets、settings-tab-shortcuts、settings-tab-prompt-builder、settings-tab-draft、settings-tab-system、settings-tab-data|DS14、DS18、DS19、DS21、DS24、DS36、DS49、DS54～DS57、DS59、DS60、DS65、DS131、DS142、DS151、DS153、DS158|依七組工作分類定位 18 個分類和 55 個分頁。可比較現值與預設值，保留舊路由及資料。還原時五項個人設定須另行勾選。|[設定中心盤點與驗收](SETTINGS_AUDIT.md) · PR #202|
|2026-12-31|v1.222.3|favorites、tracking、file-compare、text-compare、zip-update-mode-compare、zip-update-mode-normal、zip-update-mode-create、snippets|DS60、DS65|強化各工具版面設定的型別檢查，保留可讀欄位及操作流程。|[隔離重啟及型別測試](SETTINGS_AUDIT.md) · PR #202|
|2026-12-30|v1.222.3|favorites|DS12、DS14、DS19、DS21、DS34、DS45、DS65|重現 150% 縮放回到主視窗時的標題換行錯誤。改在下一幀調整標題，窄窗定位項目時暫收遮擋清單的側欄及搜尋列，保留顯示偏好。|[674 × 454 定位與取消測試](FAVORITES_QUICK_PANEL.md) · PR #202|
|2026-12-30|v1.222.3|settings-tab-favorites|DS18、DS21、DS54、DS65|「快速面板」追加在「收藏清單」後，保持前三個分頁及原有記憶位置。設定中心回歸涵蓋 18 個分類及 55 個分頁。|[快速面板設定](FAVORITES_QUICK_PANEL.md) · PR #202|
|2026-12-30|v1.222.3|favorites|DS14、DS24、DS25、DS36、DS59、DS60、DS111、DS301～DS303|從快速面板進入主視窗時，核對收藏 ID 及路徑再定位、編輯或移除。沿用既有確認流程，移除預設保留來源檔案。|[收藏單項操作](FAVORITES_QUICK_PANEL.md) · PR #202|
|2026-12-30|v1.222.3|settings-tab-favorites、settings-tab-floating、floating.html|DS07、DS12、DS14～DS16、DS19～DS21、DS24、DS25、DS30、DS31、DS34、DS36、DS40、DS45、DS49、DS53～DS57、DS59、DS60、DS63～DS65、DS111、DS163、DS301～DS303|收藏方案 C+。獨立管理、標籤拖曳與鍵盤調序、尺寸記憶、Click／Hover、分區右鍵及方向鍵。保留原生選單與舊動作 ID。跨程式焦點、系統熱鍵及 Windows 便攜版待驗。|[快速面板操作及驗收矩陣](FAVORITES_QUICK_PANEL.md) · PR #202|
|2026-12-30|v1.222.3|settings-tab-floating、floating.html|DS07、DS12、DS14、DS15、DS16、DS19、DS20、DS21、DS24、DS30、DS31、DS34、DS36、DS45、DS49、DS53～DS57、DS59、DS60、DS63～DS65|方案 C。收藏快捷動作可選獨立面板，支援工具列按鈕與快捷鍵分開使用、即時預覽、搜尋及按標籤操作。既有動作仍用原生選單，Windows 跨程式焦點待實測。|[我的收藏獨立快速面板](FAVORITES_QUICK_PANEL.md) · PR #202|
|2026-12-30|v1.222.3|draft-notes.html|DS14、DS19、DS20、DS24、DS43、DS48、DS55、DS56、DS60、DS65、DS449|方案 C+。預設從正文留白框選，行尾長按與選字分開，修正部分縮放比例下跨段拖曳只移動游標，元件多選改為圖示，保留原有手勢選項。|[草稿空白處框選 v1.222.3](DRAFT_SELECTION_2223.md) · PR #202|
|2026-12-30|v1.222.2|settings-tab-floating、settings-tab-stickers、draft-notes.html、floating.html、log-sticker.html|DS19、DS20、DS24、DS30、DS31、DS48、DS54、DS55、DS56、DS60、DS65|RF01～RF180。草稿跨段落選取與元件操作分開，改善版便條雙擊開啟連結，浮動工具列按內容調寬及顯示更多。|[桌面與草稿編輯 v1.222.2](EDITING_REFINEMENT_2222.md) · PR #202|
|2026-12-30|v1.222.1|log-sticker.html、settings-tab-stickers|DS19、DS20、DS24、DS30、DS31、DS36、DS48、DS54、DS55、DS56、DS60、DS65|正文採用連結方案 C，無框編輯、鍵盤焦點、動態狀態和精簡閱讀偏好分開處理。|[桌面便條介面微調 v1.222.1](STICKY_REFINEMENT_2221.md) · PR #202|
|2026-12-30|v1.222.0|log-sticker.html|DS19、DS20、DS24、DS30、DS31、DS36、DS48、DS54、DS55、DS56、DS60、DS65|改善版使用草稿圖文位置、標記與附件，原生視窗等候內容就緒。其他設計及唯讀來源維持原流程。|[桌面便條圖文編輯 v1.222.0](STICKY_RICH_2220.md) · codex/sticky-rich-content-12220|
|2026-12-29|v1.221.5|zip-update-mode-compare|DS16、DS46、DS55、DS56、DS58、DS59|SV56～SV95 分層選目錄、核對路徑、直接審查差異。進度在捲動區外，取消後明確顯示原比較結果是否保留。|[v1.221.5 穩定性與回退](STABILIZATION_2215.md) · PR #201|
|2026-12-29|v1.221.5|draft-notes.html|DS19、DS20、DS24、DS48、DS55、DS56、DS60、DS65|SV16～SV55、SV96～SV110 依位置保留段落格式，框選隨捲動延伸，對話框只移焦。|[v1.221.5 穩定性與回退](STABILIZATION_2215.md) · PR #201|
|2026-12-29|v1.221.5|snippets、prompt-builder|DS19、DS20、DS24、DS55、DS56|SV96～SV110 對話框按鈕群組導覽，保留表單、組字與原快捷操作。|[v1.221.5 穩定性與回退](STABILIZATION_2215.md) · PR #201|
|2026-12-29|v1.221.5|log-sticker.html|DS20、DS36、DS48、DS54、DS55、DS56|SV111～SV117 來源與附件篩選移至標題選單，保留 Ctrl+F 與權限檢查。|[v1.221.5 穩定性與回退](STABILIZATION_2215.md) · PR #201|
|2026-12-29|v1.221.5|floating.html|DS07、DS24、DS30、DS54、DS55、DS56|SV118～SV125 改善版移除點狀圖示，保留空白拖曳區與更多工具。|[v1.221.5 穩定性與回退](STABILIZATION_2215.md) · PR #201|
|2026-12-29|v1.221.5|settings-tab-data、tool/backup|DS19、DS24、DS36、DS48、DS55、DS60、DS65|SV01～SV15、SV126～SV140 升級快照、容量估算、略過項目與還原核對。|[v1.221.5 穩定性與回退](STABILIZATION_2215.md) · PR #201|
|2026-12-29|v1.221.4|notes|DS19、DS20、DS24、DS30、DS31、DS65|UD106～UD120 共用導覽只留草稿筆記。完整功能列移入自訂快捷導覽，資料工作區本身維持凍結。|[桌面便條、浮動工具列與快捷操作 v1.221.4](TEXT_DESKTOP_2214.md) · PR #201|
|2026-12-29|v1.221.4|draft-notes.html|DS19、DS20、DS24、DS48、DS55、DS56、DS60、DS65|UD01～UD15、UD56～UD75 直接釘選，管理與同步獨立。每份草稿貼圖與畫布合計 24 張，附件仍限 48 個。|[桌面便條、浮動工具列與快捷操作 v1.221.4](TEXT_DESKTOP_2214.md) · PR #201|
|2026-12-29|v1.221.4|log-sticker.html|DS20、DS36、DS48、DS54、DS55、DS56、DS65|UD16～UD55 空正文與自動檔名節省空間，依寬度排列圖片，按需開啟附件篩選。|[桌面便條、浮動工具列與快捷操作 v1.221.4](TEXT_DESKTOP_2214.md) · PR #201|
|2026-12-29|v1.221.4|floating.html|DS07、DS24、DS30、DS54、DS55、DS56、DS65|UD76～UD105 改善版可拖曳或以鍵盤排序，保留更多選單和檔案拖放。|[桌面便條、浮動工具列與快捷操作 v1.221.4](TEXT_DESKTOP_2214.md) · PR #201|
|2026-12-29|v1.221.4|settings-tab-floating|DS19、DS24、DS54、DS55、DS60、DS65|UD76～UD105 靠近頂端時自動收合採自願啟用，舊快捷動作維持原序。|[桌面便條、浮動工具列與快捷操作 v1.221.4](TEXT_DESKTOP_2214.md) · PR #201|
|2026-12-29|v1.221.4|prompt-builder|DS19、DS20、DS24、DS36、DS48、DS54、DS55、DS56、DS65|UD121～UD160 完整頁保留即時預覽，快捷面板可切換三個檢視，片段由原生選單挑選。|[桌面便條、浮動工具列與快捷操作 v1.221.4](TEXT_DESKTOP_2214.md) · PR #201|
|2026-12-29|v1.221.3|notes|DS19、DS20、DS24、DS30、DS31、DS36、DS55、DS56、DS65|UC116～UC125 共用主選單列出兩個草稿入口，資料工作區內頁維持凍結。|[便條內容及文字工具 v1.221.3](TEXT_DESKTOP_2213.md) · PR #201|
|2026-12-29|v1.221.3|snippets|DS19、DS20、DS24、DS30、DS31、DS36、DS55、DS56、DS65|UC61～UC75 分組與總覽獨立切換，整合新增入口。|[便條內容及文字工具 v1.221.3](TEXT_DESKTOP_2213.md) · PR #201|
|2026-12-29|v1.221.3|prompt-builder|DS19、DS20、DS24、DS30、DS31、DS36、DS55、DS56、DS65|UC86～UC115 修正首次過渡畫面、區段與資源選取狀態。|[便條內容及文字工具 v1.221.3](TEXT_DESKTOP_2213.md) · PR #201|
|2026-12-29|v1.221.3|draft-notes.html|DS19、DS20、DS24、DS30、DS31、DS36、DS55、DS56、DS65|UC51～UC60、UC116～UC125 同步預覽、內嵌頁面及獨立視窗入口。|[便條內容及文字工具 v1.221.3](TEXT_DESKTOP_2213.md) · PR #201|
|2026-12-29|v1.221.3|log-sticker.html|DS19、DS20、DS24、DS30、DS31、DS36、DS55、DS56、DS65|UC01～UC50、UC126～UC140 改善便條內容與逐幀驗證。|[便條內容及文字工具 v1.221.3](TEXT_DESKTOP_2213.md) · PR #201|
|2026-12-29|v1.221.3|tool/parameters|DS19、DS20、DS24、DS30、DS31、DS36、DS55、DS56、DS65|UC76～UC85 無參數提示與未儲存範例。|[便條內容及文字工具 v1.221.3](TEXT_DESKTOP_2213.md) · PR #201|
|2026-12-29|v1.221.2|snippets|DS19、DS20、DS24、DS30、DS31、DS36、DS55、DS56、DS65|UI101～UI103 工具按鈕、快速新增入口。|[桌面便條及文字工具 v1.221.2](TEXT_DESKTOP_2212.md) · PR #201|
|2026-12-29|v1.221.2|prompt-builder|DS19、DS20、DS24、DS30、DS31、DS36、DS55、DS56、DS65|UI46～UI85 首次載入、三種導覽和即時預覽。|[桌面便條及文字工具 v1.221.2](TEXT_DESKTOP_2212.md) · PR #201|
|2026-12-29|v1.221.2|settings-tab-floating|DS19、DS20、DS24、DS30、DS31、DS36、DS55、DS56、DS65|UI116～UI130 工具介面即時切換，保留快捷動作。|[桌面便條及文字工具 v1.221.2](TEXT_DESKTOP_2212.md) · PR #201|
|2026-12-29|v1.221.2|settings-tab-stickers|DS19、DS20、DS24、DS30、DS31、DS36、DS55、DS56、DS65|UI116～UI130 三種外觀及獨立圓角偏好。|[桌面便條及文字工具 v1.221.2](TEXT_DESKTOP_2212.md) · PR #201|
|2026-12-29|v1.221.2|floating-capture.html|DS19、DS20、DS24、DS30、DS31、DS36、DS55、DS56、DS65|UI36～UI45 右下角尺寸調整及鍵盤焦點。|[桌面便條及文字工具 v1.221.2](TEXT_DESKTOP_2212.md) · PR #201|
|2026-12-29|v1.221.2|floating-tool-panel.html|DS19、DS20、DS24、DS30、DS31、DS36、DS55、DS56、DS65|UI36～UI45 滑鼠調整尺寸保留輸入焦點。|[桌面便條及文字工具 v1.221.2](TEXT_DESKTOP_2212.md) · PR #201|
|2026-12-29|v1.221.2|floating.html|DS19、DS20、DS24、DS30、DS31、DS36、DS55、DS56、DS65|UI86～UI100 工具列狀態與原生選單分組。|[桌面便條及文字工具 v1.221.2](TEXT_DESKTOP_2212.md) · PR #201|
|2026-12-29|v1.221.2|log-sticker.html|DS19、DS20、DS24、DS30、DS31、DS36、DS55、DS56、DS65|UI01～UI45 便條標題、附件搜尋及原生裁切驗證。|[桌面便條及文字工具 v1.221.2](TEXT_DESKTOP_2212.md) · PR #201|
|2026-12-29|v1.221.2|tool-overlay.html|DS19、DS20、DS24、DS30、DS31、DS36、DS55、DS56、DS65|UI36～UI45 共用尺寸握把與收合行為。|[桌面便條及文字工具 v1.221.2](TEXT_DESKTOP_2212.md) · PR #201|
|2026-12-29|v1.221.2|tool/parameters|DS19、DS20、DS24、DS30、DS31、DS36、DS55、DS56、DS65|UI104～UI115 參數篩選、預覽及統一操作區。|[桌面便條及文字工具 v1.221.2](TEXT_DESKTOP_2212.md) · PR #201|
|2026-12-29|v1.221.1|floating-capture.html、floating-tool-panel.html、tool-overlay.html、log-sticker.html|DS19、DS20、DS36、DS55、DS56、DS65|UX66～UX69 修正 Windows 尺寸偏移。方向鍵與拖曳傳遞相對位移，由原生視窗依工作區及尺寸上下限調整，避免重複計算視窗外框。125% 縮放時保留每一軸的上次要求值，視窗尺寸或螢幕變動後再校準。|[文字及浮動工具驗收](TEXT_DESKTOP_2211.md) · PR #201|
|2026-12-29|v1.221.1|favorites|DS19、DS20、DS24、DS30、DS31、DS36、DS55、DS56、DS65|UX91～UX99 工作區收藏詳情以圖釘標示便條。|[文字及浮動工具 v1.221.1](TEXT_DESKTOP_2211.md) · PR #201|
|2026-12-29|v1.221.1|notes|DS19、DS20、DS24、DS30、DS31、DS36、DS55、DS56、DS65|UX91～UX99 只同步紀錄選單的便條圖示，保留凍結基準。|[文字及浮動工具 v1.221.1](TEXT_DESKTOP_2211.md) · PR #201|
|2026-12-29|v1.221.1|logs|DS19、DS20、DS24、DS30、DS31、DS36、DS55、DS56、DS65|UX91～UX99 分開便條、詳情固定與視窗置頂圖示。|[文字及浮動工具 v1.221.1](TEXT_DESKTOP_2211.md) · PR #201|
|2026-12-29|v1.221.1|snippets|DS19、DS20、DS24、DS30、DS31、DS36、DS55、DS56、DS65|UX01～UX18 片段新增選項、工具分組及參數對話框。|[文字及浮動工具 v1.221.1](TEXT_DESKTOP_2211.md) · PR #201|
|2026-12-29|v1.221.1|prompt-builder|DS19、DS20、DS24、DS30、DS31、DS36、DS55、DS56、DS65|UX19～UX35 任務優先，兩欄固定導覽、窄幅預覽與匯出選單。|[文字及浮動工具 v1.221.1](TEXT_DESKTOP_2211.md) · PR #201|
|2026-12-29|v1.221.1|settings-tab-floating|DS19、DS20、DS24、DS30、DS31、DS36、DS55、DS56、DS65|UX101～UX125 工具列顯示方式及自訂快捷動作。|[文字及浮動工具 v1.221.1](TEXT_DESKTOP_2211.md) · PR #201|
|2026-12-29|v1.221.1|settings-tab-stickers|DS19、DS20、DS24、DS30、DS31、DS36、DS55、DS56、DS65|UX73～UX90 圓角比較、標題位置與字數設定。|[文字及浮動工具 v1.221.1](TEXT_DESKTOP_2211.md) · PR #201|
|2026-12-29|v1.221.1|draft-notes.html|DS19、DS20、DS24、DS30、DS31、DS36、DS55、DS56、DS65|UX91～UX93 實心圖釘及取消釘選提示。|[文字及浮動工具 v1.221.1](TEXT_DESKTOP_2211.md) · PR #201|
|2026-12-29|v1.221.1|floating-capture.html|DS19、DS20、DS24、DS30、DS31、DS36、DS55、DS56、DS65|UX62～UX72 快捷表單共用尺寸握把，保留預覽及寫入界線。|[文字及浮動工具 v1.221.1](TEXT_DESKTOP_2211.md) · PR #201|
|2026-12-29|v1.221.1|floating-tool-panel.html|DS19、DS20、DS24、DS30、DS31、DS36、DS55、DS56、DS65|UX36～UX61 收藏、草稿、剪貼簿清單及共用握把。|[文字及浮動工具 v1.221.1](TEXT_DESKTOP_2211.md) · PR #201|
|2026-12-29|v1.221.1|floating.html|DS19、DS20、DS24、DS30、DS31、DS36、DS55、DS56、DS65|UX101～UX115 自動收納、可搜尋的全部工具及水平捲動。|[文字及浮動工具 v1.221.1](TEXT_DESKTOP_2211.md) · PR #201|
|2026-12-29|v1.221.1|log-sticker.html|DS19、DS20、DS24、DS30、DS31、DS36、DS55、DS56、DS65|UX73～UX90 標題、圓角與動態資訊，衝突可保留正文副本。|[文字及浮動工具 v1.221.1](TEXT_DESKTOP_2211.md) · PR #201|
|2026-12-29|v1.221.1|tool-overlay.html|DS19、DS20、DS24、DS30、DS31、DS36、DS55、DS56、DS65|UX62～UX72、UX94～UX100 固定與置頂分開，保護收合前尺寸。|[文字及浮動工具 v1.221.1](TEXT_DESKTOP_2211.md) · PR #201|
|2026-12-29|v1.221.1|tool/parameters|DS19、DS20、DS24、DS30、DS31、DS36、DS55、DS56、DS65|UX01～UX08 保留各範本輸入與選取紀錄，舊預覽失效。|[文字及浮動工具 v1.221.1](TEXT_DESKTOP_2211.md) · PR #201|
|2026-12-28|v1.221.0|floating.html|DS07、DS24、DS30、DS08、DS10、DS45、DS50、DS54、DS55、DS56、DS64、DS65|保留單列與左右調寬。加入溢出捲動鍵、Home／End、焦點返回與重複操作防護。|[浮動工具及桌面整合 v1.221.0](DESKTOP_TOOLS_2210.md) · PR #201|
|2026-12-28|v1.221.0|floating-capture.html|DS31、DS55、DS56、DS08、DS19、DS28、DS35、DS36、DS48、DS54、DS59、DS65|固定步驟與狀態，預覽定位。過濾選項不清除預覽，改值仍需重驗。|[浮動工具及桌面整合 v1.221.0](DESKTOP_TOOLS_2210.md) · PR #201|
|2026-12-28|v1.221.0|floating-tool-panel.html|DS12、DS19、DS65、DS14、DS16、DS20、DS28、DS45、DS50、DS54、DS55、DS56、DS64|統一獨立及主程式清單、搜尋與空狀態。加入分批顯示、清空確認、收合後位置記憶。|[浮動工具及桌面整合 v1.221.0](DESKTOP_TOOLS_2210.md) · PR #201|
|2026-12-28|v1.221.0|tool-overlay.html|DS19、DS20、DS26、DS33、DS45、DS50、DS54、DS65、DS08、DS55、DS56|說明固定和置頂差異，收合時保留展開尺寸與新位置。沿用原日曆、查看紀錄及專用控制。|[浮動工具及桌面整合 v1.221.0](DESKTOP_TOOLS_2210.md) · PR #201|
|2026-12-28|v1.221.0|log-sticker.html|DS20、DS36、DS65、DS08、DS28、DS50、DS55、DS56、DS64|桌面便條增加選單、草稿字元數與附件篩選。保留縮圖、附件原始索引、權限與單雙擊。|[浮動工具及桌面整合 v1.221.0](DESKTOP_TOOLS_2210.md) · PR #201|
|2026-12-28|v1.221.0|settings-tab-floating|DS19、DS54、DS65、DS14、DS18、DS21、DS49、DS55、DS60、DS131、DS142、DS151、DS153、DS158、DS31、DS32、DS35、DS56、DS59|快捷按鈕預覽與過濾。獨立視窗按工具分組，保留未套用尺寸，切回獨立視窗時解除固定。|[浮動工具及桌面整合 v1.221.0](DESKTOP_TOOLS_2210.md) · PR #201|
|2026-12-28|v1.221.0|settings-tab-stickers|DS55、DS60、DS65、DS14、DS18、DS21、DS49、DS131、DS142、DS151、DS153、DS158、DS19、DS31、DS32、DS35、DS56、DS59|便條設定可切換收合示意。顏色、尺寸、握把、透明度、附件依畫面輸入更新，仍須手動儲存。|[浮動工具及桌面整合 v1.221.0](DESKTOP_TOOLS_2210.md) · PR #201|
|2026-12-28|v1.220.0|prompt-builder|DS15、DS37、DS55、DS65、DS08、DS14、DS16、DS19、DS20、DS26、DS28、DS38、DS48、DS50、DS54、DS56、DS59、DS64、DS67|完整頁與快捷面板共用區段導覽、交付摘要及套用前差異。只在完整頁提供片段搜尋與原文附加。|[文字工具及範本管理 v1.220.0](TEXT_TOOLS_2200.md) · PR #201|
|2026-12-28|v1.220.0|snippets|DS01～DS300、DS321、DS336、DS346、DS400、DS301～320、DS12、DS13、DS14、DS15、DS18、DS43、DS45、DS55、DS56、DS64、DS65、DS131、DS151、DS153、DS158|保留專用分類、密度與批次操作。直接開啟快速新增和參數範本，提供必填進度及缺值定位。|[文字工具及範本管理 v1.220.0](TEXT_TOOLS_2200.md) · PR #201|
|2026-12-28|v1.220.0|tool/parameters|DS31、DS35、DS56、DS19、DS32、DS33、DS37、DS38、DS48、DS59、DS64|依已儲存的欄位定義顯示控制項，分開本次填值。修改輸入時清除舊預覽。|[文字工具及範本管理 v1.220.0](TEXT_TOOLS_2200.md) · PR #201|
|2026-12-28|v1.220.0|snippet-capture.html|DS31、DS35、DS56、DS08、DS19、DS51、DS52、DS59、DS64|輸入名稱及文字後才可儲存，顯示字元與行數，保留選取文字原有換行。|[文字工具及範本管理 v1.220.0](TEXT_TOOLS_2200.md) · PR #201|
|2026-12-28|v1.220.0|snippet-picker.html|DS15、DS37、DS64、DS08、DS16、DS19、DS20、DS26、DS27、DS38、DS43、DS50、DS56、DS65|外部選單不搶焦點。可篩選參數範本並跳過隱藏列，僅在已取得目標時提供貼回。|[文字工具及範本管理 v1.220.0](TEXT_TOOLS_2200.md) · PR #201|
|2026-12-28|v1.220.0|settings-tab-snippets|DS55、DS60、DS65、DS14、DS18、DS21、DS49、DS131、DS142、DS151、DS153、DS158、DS08、DS31、DS32、DS35、DS56、DS59|即時示範外部選單版面，按套用才儲存。工作區讀取常用清單顯示偏好。|[文字工具及範本管理 v1.220.0](TEXT_TOOLS_2200.md) · PR #201|
|2026-12-28|v1.220.0|settings-tab-prompt-builder|DS55、DS60、DS65、DS14、DS18、DS21、DS49、DS131、DS142、DS151、DS153、DS158、DS30、DS53、DS54、DS64|說明面板與主頁共用資料的範圍及獨立版面。沿用原有尺寸、重設與快捷鍵。|[文字工具及範本管理 v1.220.0](TEXT_TOOLS_2200.md) · PR #201|
|2026-12-28|v1.219.0|home|DS11、DS21、DS42、DS15、DS19、DS20、DS25、DS38、DS41、DS48、DS49、DS50、DS55、DS56、DS59、DS60、DS64、DS65、DS66、DS67、DS68|依原型分開全域搜尋與找功能，八個區塊支援草稿、尺寸、套用及復原。快速入口可單獨排序。|[工作首頁及功能導覽 v1.219.0](HOME_2190.md) · PR #201|
|2026-12-28|v1.219.0|info|DS20、DS38、DS39、DS15、DS19、DS21、DS25、DS28、DS50、DS64、DS67|版本搜尋、排序及展開，返回原分類。找功能可篩分類，新手指南可逐章閱讀及列印。|[工作首頁及功能導覽 v1.219.0](HOME_2190.md) · PR #201|
|2026-12-28|v1.219.0|settings-tab-home|DS55、DS60、DS65、DS14、DS18、DS21、DS49、DS131、DS142、DS151、DS153、DS158、DS39、DS56、DS59、DS64、DS66|由首頁設定直接編輯版面或快速入口，套用後更新摘要。保留原有偏好及還原操作。|[工作首頁及功能導覽 v1.219.0](HOME_2190.md) · PR #201|
|2026-12-28|v1.218.1|settings-tab-home|DS55、DS60、DS65、DS14、DS18、DS21、DS49、DS131、DS142、DS151、DS153、DS158|一般群組集中首頁區塊、排列和介面選項，保留既有起始頁。|[設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|
|2026-12-28|v1.218.1|settings-tab-appearance|DS08、DS54、DS65、DS14、DS18、DS21、DS49、DS55、DS60、DS131、DS142、DS151、DS153、DS158|分類捲軸貼右、標題與搜尋對齊。側欄可調寬，摘要可收合，還原分類會清除這些版面偏好。|[設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|
|2026-12-28|v1.218.1|settings-tab-workspace|DS55、DS60、DS65、DS14、DS18、DS21、DS49、DS131、DS142、DS151、DS153、DS158|副檔名說明併入重新命名，校驗及工作清單各自定位。還原包含預覽密度及面板固定。|[設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|
|2026-12-28|v1.218.1|settings-tab-text-compare|DS47、DS55、DS56、DS14、DS18、DS21、DS49、DS60、DS65、DS131、DS142、DS151、DS153、DS158|保留比較區域比例、閱讀和換行控制，修正相關設定連結。|[設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|
|2026-12-28|v1.218.1|settings-tab-favorites|DS55、DS60、DS65、DS14、DS18、DS21、DS49、DS131、DS142、DS151、DS153、DS158|保留收藏類型與上次分頁優先順序。收藏快捷鍵由專屬還原操作管理。|[設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|
|2026-12-28|v1.218.1|settings-tab-notes|DS09、DS17、DS65、DS14、DS18、DS21、DS49、DS55、DS60、DS131、DS142、DS151、DS153、DS158|預覽及顯示設定以實際偏好產生摘要。說明個別表格排列與寬度優先次序。|[設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|
|2026-12-28|v1.218.1|settings-tab-planning|DS18、DS33、DS54、DS55、DS60、DS65、DS14、DS21、DS49、DS131、DS142、DS151、DS153、DS158|以週首、行程數及字級示意月曆，保留範圍手動儲存。|[設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|
|2026-12-28|v1.218.1|settings-tab-sharing|DS36、DS56、DS59、DS14、DS18、DS21、DS49、DS55、DS60、DS65、DS131、DS142、DS151、DS153、DS158|資料管理群組先列匯入與共享，保留範圍與衝突預覽，不套用一般摘要。|[設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|
|2026-12-28|v1.218.1|settings-tab-reminders|DS10、DS19、DS20、DS31、DS32、DS33、DS38、DS52、DS55、DS56、DS58、DS59、DS60、DS64、DS65、DS14、DS18、DS21、DS49、DS131、DS142、DS151、DS153、DS158|說明提醒生效條件及本機排程。導覽沿用既有偏好。|[設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|
|2026-12-28|v1.218.1|settings-tab-search|DS55、DS60、DS65、DS14、DS18、DS21、DS49、DS131、DS142、DS151、DS153、DS158|日期及表格快捷編輯列支援搜尋及未套用提示。修正清除記憶與實際來源統計。|[設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|
|2026-12-28|v1.218.1|settings-tab-floating|DS19、DS54、DS65、DS14、DS18、DS21、DS49、DS55、DS60、DS131、DS142、DS151、DS153、DS158|摘要對照已啟用的工具及視窗選項，支援快捷動作編輯定位。|[設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|
|2026-12-28|v1.218.1|settings-tab-stickers|DS55、DS60、DS65、DS14、DS18、DS21、DS49、DS131、DS142、DS151、DS153、DS158|便條編輯連接待套用提示。桌面釘選與儲存偏好分開處理。|[設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|
|2026-12-28|v1.218.1|settings-tab-snippets|DS55、DS60、DS65、DS14、DS18、DS21、DS49、DS131、DS142、DS151、DS153、DS158|連結至快捷鍵與浮動工具，保留選擇窗的手動套用行為。|[設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|
|2026-12-28|v1.218.1|settings-tab-shortcuts|DS10、DS56、DS64、DS14、DS18、DS21、DS49、DS55、DS60、DS65、DS131、DS142、DS151、DS153、DS158|分開專注保留與操作欄，統一錄製及篩選。保留跨分類定位與收藏鍵。|[設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|
|2026-12-28|v1.218.1|settings-tab-prompt-builder|DS55、DS60、DS65、DS14、DS18、DS21、DS49、DS131、DS142、DS151、DS153、DS158|支援從快捷鍵總覽定位錄製欄，尺寸異動及錯誤在本分頁回報。|[設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|
|2026-12-28|v1.218.1|settings-tab-draft|DS55、DS60、DS65、DS14、DS18、DS21、DS49、DS131、DS142、DS151、DS153、DS158|補上浮動便條及快捷鍵相關設定，避免連回相同分類。|[設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|
|2026-12-28|v1.218.1|settings-tab-system|DS55、DS60、DS65、DS14、DS18、DS21、DS49、DS131、DS142、DS151、DS153、DS158|Everything 執行個體有待套用提示。保留 Windows 登記與權限確認。|[設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|
|2026-12-28|v1.218.1|settings-tab-data|DS36、DS59、DS65、DS14、DS18、DS21、DS49、DS55、DS60、DS56、DS131、DS142、DS151、DS153、DS158|固定關於入口，底部資料管理保留獨立備份詳情及原生確認。|[設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|
|2026-12-28|v1.218.1|rename|DS14、DS17、DS18、DS19、DS21、DS24、DS25、DS34、DS38、DS40、DS43、DS45、DS46、DS49、DS50、DS59、DS60、DS65|三分頁固定顯示，校驗及一般設定各自定位。保留復原與預覽。|[設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|
|2026-12-28|v1.218.1|rules|DS14、DS17、DS18、DS19、DS21、DS24、DS25、DS34、DS38、DS40、DS43、DS45、DS46、DS49、DS50、DS55、DS59、DS60、DS65|預設選單合併至檔案工具，直接釘選、操作草稿及交接確認保留。|[設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|
|2026-12-28|v1.218.1|repair|DS14、DS18、DS19、DS21、DS25、DS34、DS46、DS49、DS50、DS55、DS59、DS60、DS65|常駐修復分頁，兼容原路由。取消與重新預覽不改原檔，自訂釘選保留。|[設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|
|2026-12-28|v1.218.1|notes|DS18、DS26、DS41、DS48、DS65、DS101～150、DS321、DS336、DS346、DS400、DS301～320、DS401～420、DS60|沿用凍結設計，僅修正既有顯示、卡片寬度及清單開啟偏好。|[設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|
|2026-12-28|v1.218.0|settings-tab-home|DS55、DS60、DS65、DS14、DS18、DS21、DS49|保留首頁區塊及排列控制，從摘要可前往導覽及啟動偏好。|[設定中心及資料管理 v1.218.0](SETTINGS_2180.md) · PR #201|
|2026-12-28|v1.218.0|settings-tab-appearance|DS08、DS54、DS65、DS14、DS18、DS21、DS49、DS55、DS60|分開介面樣式、導覽、視窗及閱讀頁，右欄示意使用目前主題、字級及選項。|[設定中心及資料管理 v1.218.0](SETTINGS_2180.md) · PR #201|
|2026-12-28|v1.218.0|settings-tab-workspace|DS55、DS60、DS65、DS14、DS18、DS21、DS49|ZIP、快速或完整校驗、清單、命名和副檔名各有獨立定位，沿用舊設定鍵。|[設定中心及資料管理 v1.218.0](SETTINGS_2180.md) · PR #201|
|2026-12-28|v1.218.0|settings-tab-text-compare|DS47、DS55、DS56、DS14、DS18、DS21、DS49、DS60、DS65|結果顯示和來源編輯各用原有控制，保留換行、字級與焦點設定。|[設定中心及資料管理 v1.218.0](SETTINGS_2180.md) · PR #201|
|2026-12-28|v1.218.0|settings-tab-favorites|DS55、DS60、DS65、DS14、DS18、DS21、DS49|分開追蹤、收藏類型及清單，保留欄位選擇和原有排序。|[設定中心及資料管理 v1.218.0](SETTINGS_2180.md) · PR #201|
|2026-12-28|v1.218.0|settings-tab-notes|DS09、DS17、DS65、DS14、DS18、DS21、DS49、DS55、DS60|七個分頁保留文件顯示、鍵盤、卡片、搜尋及紀錄操作，未更動資料工作區版面。|[設定中心及資料管理 v1.218.0](SETTINGS_2180.md) · PR #201|
|2026-12-28|v1.218.0|settings-tab-planning|DS18、DS33、DS54、DS55、DS60、DS65、DS14、DS21、DS49|日曆和紀錄瀏覽分開，保留表格範圍及手動儲存入口。|[設定中心及資料管理 v1.218.0](SETTINGS_2180.md) · PR #201|
|2026-12-28|v1.218.0|settings-tab-sharing|DS36、DS56、DS59、DS14、DS18、DS21、DS49、DS55、DS60、DS65|資料包入口沿用匯入、匯出、還原及相容性檢查。按實際來源核對發布和接收範圍。|[設定中心及資料管理 v1.218.0](SETTINGS_2180.md) · PR #201|
|2026-12-28|v1.218.0|settings-tab-reminders|DS10、DS19、DS20、DS31、DS32、DS33、DS38、DS52、DS55、DS56、DS58、DS59、DS60、DS64、DS65、DS14、DS18、DS21、DS49|保留原生提醒和聲音設定，可從相關分類回到日曆。|[設定中心及資料管理 v1.218.0](SETTINGS_2180.md) · PR #201|
|2026-12-28|v1.218.0|settings-tab-search|DS55、DS60、DS65、DS14、DS18、DS21、DS49|六個分頁可直達浮動搜尋條件、日期和表格，保留來源設定和手動套用。|[設定中心及資料管理 v1.218.0](SETTINGS_2180.md) · PR #201|
|2026-12-28|v1.218.0|settings-tab-floating|DS19、DS54、DS65、DS14、DS18、DS21、DS49、DS55、DS60|保留工具列、視窗、快捷動作、拖放及獨立視窗設定。|[設定中心及資料管理 v1.218.0](SETTINGS_2180.md) · PR #201|
|2026-12-28|v1.218.0|settings-tab-stickers|DS55、DS60、DS65、DS14、DS18、DS21、DS49|管理便條與外觀分頁保留釘選來源及選單管理，提供手動儲存定位。|[設定中心及資料管理 v1.218.0](SETTINGS_2180.md) · PR #201|
|2026-12-28|v1.218.0|settings-tab-snippets|DS55、DS60、DS65、DS14、DS18、DS21、DS49|片段清單與外部選單分頁保留原有設定及套用流程。|[設定中心及資料管理 v1.218.0](SETTINGS_2180.md) · PR #201|
|2026-12-28|v1.218.0|settings-tab-shortcuts|DS10、DS56、DS64、DS14、DS18、DS21、DS49、DS55、DS60、DS65|總覽可定位全域及收藏快捷鍵控制，保留原有衝突檢查。|[設定中心及資料管理 v1.218.0](SETTINGS_2180.md) · PR #201|
|2026-12-28|v1.218.0|settings-tab-prompt-builder|DS55、DS60、DS65、DS14、DS18、DS21、DS49|全域快捷鍵和快捷面板尺寸分開顯示，保留原有快捷操作。|[設定中心及資料管理 v1.218.0](SETTINGS_2180.md) · PR #201|
|2026-12-28|v1.218.0|settings-tab-draft|DS55、DS60、DS65、DS14、DS18、DS21、DS49|草稿視窗和編輯附件設定分頁，保留原有行為及容量限制。|[設定中心及資料管理 v1.218.0](SETTINGS_2180.md) · PR #201|
|2026-12-28|v1.218.0|settings-tab-system|DS55、DS60、DS65、DS14、DS18、DS21、DS49|啟動、右鍵收藏及 Everything 分頁保留 Windows 設定權限和確認。|[設定中心及資料管理 v1.218.0](SETTINGS_2180.md) · PR #201|
|2026-12-28|v1.218.0|settings-tab-data|DS36、DS59、DS65、DS14、DS18、DS21、DS49、DS55、DS60、DS56|備份只讀摘要、篩選及試還原，保留還原確認。另設診斷與偏好管理分頁。|[設定中心及資料管理 v1.218.0](SETTINGS_2180.md) · PR #201|
|2026-12-28|v1.218.0|tool/backup|DS36、DS58、DS59、DS14、DS18、DS21、DS49、DS55、DS60、DS65、DS56|原備份入口定位至資料與備份首個分頁，保留歷史、匯入、試還原和取消。|[設定中心及資料管理 v1.218.0](SETTINGS_2180.md) · PR #201|
|2026-12-28|v1.217.1|rename|DS14、DS17、DS18、DS19、DS21、DS24、DS25、DS34、DS38、DS40、DS43、DS45、DS46、DS49、DS50、DS59、DS60、DS65|左欄只列來源及狀態，逐檔操作移至管理來源。區分勾選、查看與編號方式，確認時按資料夾核對差異。|[檔案工具 v1.217.1](FILE_TOOLS_2171.md) · PR #201|
|2026-12-28|v1.217.1|rules|DS14、DS17、DS18、DS19、DS21、DS24、DS25、DS34、DS38、DS40、DS43、DS45、DS46、DS49、DS50、DS55、DS59、DS60、DS65|App Menu 改用共用入口，保留釘選及直接路由。區分儲存規則與篩選，統一來源和交接視窗。|[檔案工具 v1.217.1](FILE_TOOLS_2171.md) · PR #201|
|2026-12-28|v1.217.1|repair|DS14、DS18、DS19、DS21、DS25、DS34、DS46、DS49、DS50、DS55、DS59|共用側欄樣式，保留獨立入口。核對部分修復及備份，不改變上次檔案工具分頁。|[檔案工具 v1.217.1](FILE_TOOLS_2171.md) · PR #201|
|2026-12-28|v1.217.1|draft-notes.html|DS14、DS20、DS24、DS40、DS43、DS48、DS60、DS101～150、DS438、DS449|草稿使用同一份 App Menu，隱藏重複整理規則，保留舊捷徑及釘選。|[檔案工具 v1.217.1](FILE_TOOLS_2171.md) · PR #201|
|2026-12-28|v1.217.0|rename|DS14、DS17、DS18、DS19、DS21、DS25、DS34、DS38、DS46、DS49、DS50、DS59、DS65|共用檔案工具入口。來源分組、勾選範圍、三種密度與差異預覽。確認前列出篩選外項目並核對變更。|[檔案工具驗收矩陣](FILE_TOOLS_2170.md) · PR #201|
|2026-12-28|v1.217.0|rules|DS14、DS17、DS18、DS19、DS21、DS25、DS34、DS38、DS46、DS49、DS50、DS55、DS59、DS65|保留獨立來源、進階條件及多規則比對，交接時另建改名預覽，返回重新核對勾選範圍。|[檔案工具驗收矩陣](FILE_TOOLS_2170.md) · PR #201|
|2026-12-28|v1.217.0|repair|DS14、DS18、DS19、DS21、DS25、DS34、DS46、DS49、DS50、DS55、DS59|仍有獨立入口。新舊位置並列，逐項勾選可修復的連結，保留原生確認及事前備份。|[檔案工具驗收矩陣](FILE_TOOLS_2170.md) · PR #201|
|2026-12-28|v1.217.0|settings-tab-workspace|DS55、DS60、DS65|整理檔案工具偏好，增加密度與固定面板控制，保留既有校驗、預設、位置及 ZIP 設定。|[檔案工具驗收矩陣](FILE_TOOLS_2170.md) · PR #201|
|2026-12-28|v1.216.1|planning-calendar-mode|DS14、DS15、DS16、DS17、DS18、DS19、DS20、DS25、DS26、DS27、DS33、DS38、DS43、DS45、DS50、DS54|精簡工具列，從更多開啟浮動日曆。整合行程選取、摘要、著色與即時檢視選項。|[CA01～CA24 驗收矩陣](PLANNING_2161.md) · PR #201|
|2026-12-28|v1.216.1|planning-board-mode|DS14、DS17、DS19、DS25、DS42、DS43、DS44、DS50|看板共用次要入口、密度和單欄新增提醒，原有欄位切換、移動與復原保持獨立。|[CA01～CA24 驗收矩陣](PLANNING_2161.md) · PR #201|
|2026-12-28|v1.216.1|settings-tab-planning|DS18、DS33、DS54、DS55、DS60、DS65|快速檢視選項直接使用現有主紀錄、每日數量及詳情偏好，保留完整設定頁。|[CA01～CA24 驗收矩陣](PLANNING_2161.md) · PR #201|
|2026-12-28|v1.216.1|settings-tab-reminders|DS10、DS19、DS20、DS31、DS32、DS33、DS38、DS52、DS55、DS56、DS58、DS59、DS60、DS64、DS65|分開單欄新增與雙欄管理，關聯紀錄須明確選取。保留通知設定、預覽、延後及循環。|[CA01～CA24 驗收矩陣](PLANNING_2161.md) · PR #201|
|2026-12-28|v1.216.0|planning-calendar-mode|DS15、DS16、DS19、DS20、DS26、DS33、DS45、DS50、DS54|整合月曆與行程清單。可切換來源、篩選、調寬詳情及處理提醒。|[日曆及看板驗收矩陣](PLANNING_2160.md) · PR #201|
|2026-12-28|v1.216.0|planning-board-mode|DS26、DS42、DS43、DS44、DS50|看板支援狀態專注、拖曳取消、鍵盤移動與版本保護復原。|[日曆及看板驗收矩陣](PLANNING_2160.md) · PR #201|
|2026-12-28|v1.216.0|tool-overlay.html|DS19、DS20、DS26、DS33、DS45、DS50、DS54、DS65|浮動日曆整合月曆、行程清單、看板、分頁和主視窗定位。|[日曆及看板驗收矩陣](PLANNING_2160.md) · PR #201|
|2026-12-28|v1.216.0|settings-tab-planning|DS55、DS60、DS65|串接日曆範圍、顯示選項和鍵盤說明，保留紀錄瀏覽設定。|[日曆及看板驗收矩陣](PLANNING_2160.md) · PR #201|
|2026-12-28|v1.216.0|settings-tab-reminders|DS33、DS55、DS58、DS59、DS60、DS64、DS65|加入提醒狀態與下次排程，排程管理可快速延後、編輯、預覽、另建及移除。|[日曆及看板驗收矩陣](PLANNING_2160.md) · PR #201|
|2026-12-28|v1.216.0|reminder-attention.html|DS26、DS33、DS59、DS64|強提醒保留通知、重播、完成與延後，Esc 關閉並保留待處理項目。|[日曆及看板驗收矩陣](PLANNING_2160.md) · PR #201|
|2026-12-28|v1.215.3|search|DS15、DS16、DS17、DS45、DS50、DS58、DS59、DS64、DS65|浮動搜尋移至頂部。搜尋設定新增逐表顯示欄位與自訂查詢。|[FS01～FS20 驗收矩陣](SEARCH_2153.md) · PR #201|
|2026-12-28|v1.215.3|logs|DS15、DS16、DS17、DS20、DS45、DS58、DS59、DS65|共用每表的摘要、欄位順序、詳情及複製設定。|[FS01～FS20 驗收矩陣](SEARCH_2153.md) · PR #201|
|2026-12-28|v1.215.3|floating-search.html|DS15、DS16、DS19、DS45、DS50、DS54、DS64、DS65|簡化浮窗，提供快速查詢及可記憶比例的自適應詳情。依結果授權複製。|[FS01～FS20 驗收矩陣](SEARCH_2153.md) · PR #201|
|2026-12-28|v1.215.3|tool-overlay.html|DS19、DS20、DS45、DS54、DS65|浮動紀錄沿用已授權資料並套用欄位設定，複製時重新檢查表格。|[FS01～FS20 驗收矩陣](SEARCH_2153.md) · PR #201|
|2026-12-28|v1.215.2|search|DS15、DS16、DS17、DS45、DS50、DS58、DS59、DS64、DS65|移除隱藏全域搜尋分頁的舊樣式。統一選取、摘要及詳情箭頭，提供分類內相關程度排序。|[GS01～GS14 驗收矩陣](SEARCH_2152.md) · PR #201|
|2026-12-28|v1.215.2|logs|DS15、DS16、DS17、DS20、DS45、DS58、DS59、DS65|兩個模式同時可見。統一紀錄圖示、快捷提示、展開及前往工作區操作。|[GS01～GS14 驗收矩陣](SEARCH_2152.md) · PR #201|
|2026-12-28|v1.215.2|floating-search.html|DS15、DS16、DS19、DS45、DS50、DS54、DS64、DS65|依內容寬度切換原地詳情、抽屜及可調寬雙欄。移除重複摘要，保留明確的安全操作。|[GS01～GS14 驗收矩陣](SEARCH_2152.md) · PR #201|
|2026-12-28|v1.215.2|tool-overlay.html|DS19、DS20、DS45、DS54、DS65|浮動紀錄共用紀錄圖示、詳情箭頭、鍵盤選取。維持提醒、便條與每個入口的篩選。|[GS01～GS14 驗收矩陣](SEARCH_2152.md) · PR #201|
|2026-12-28|v1.215.1|search|DS15、DS16、DS17、DS45、DS50、DS58、DS59、DS64、DS65|共用模式列，跨來源搜尋與紀錄瀏覽分別保留查詢、選取和閱讀位置。|[模式、操作與驗收](SEARCH_2151.md) · PR #201|
|2026-12-28|v1.215.1|logs|DS15、DS16、DS17、DS20、DS45、DS58、DS59、DS65|沿用 logs 入口，整合表格側欄、篩選與總覽。點標題原地展開，保留提醒及桌面便條。|[模式、操作與驗收](SEARCH_2151.md) · PR #201|
|2026-12-28|v1.215.1|floating-search.html|DS15、DS16、DS45、DS50、DS64、DS65|縮短控制區，顯示符合欄位或短句。選取後才提供可用動作，保留限時結果及主視窗確認。|[模式、操作與驗收](SEARCH_2151.md) · PR #201|
|2026-12-28|v1.215.1|tool-overlay.html|DS19、DS20、DS45、DS54、DS65|浮動紀錄共用清單與詳情，保留分開記憶的條件、釘選和批次操作。日曆與看板維持原流程。|[模式、操作與驗收](SEARCH_2151.md) · PR #201|
|2026-12-27|v1.215.0|search|DS15、DS16、DS17、DS45、DS50、DS58、DS59、DS64、DS65|依互動原型 v1 導入分類、分組結果與可調整總覽。分開本次篩選、共用預設與主視窗設定。保留查看紀錄、未儲存保護及收藏驗證。|[驗收與回退](SEARCH_2150.md) · PR #201|
|2026-12-27|v1.215.0|floating-search.html|DS15、DS45、DS50、DS64、DS65|沿用獨立小窗、五種來源、條件記憶與限時結果。從主視窗帶入查詢，可用方向鍵選取。|[隔離測試](SEARCH_2150.md) · PR #201|
|2026-12-27|v1.214.6|draft-notes.html|DS20、DS43、DS58、DS59、DS60、DS65、DS438、DS449|方案 C+ 延伸設計與 DS 方案 B。保留編輯器、捲動與選取，標籤管理重訪時在背景更新關聯。|Draft PR #201 · [切換驗收](DRAFT_2146.md)|
|2026-12-27|v1.214.6|notes|DS18、DS26、DS41、DS48、DS58、DS59、DS65|維持目前頁面，300 毫秒顯示頂部細線，1 秒才顯示取消。過期回應不切頁。|Draft PR #201 · [切換驗收](DRAFT_2146.md)|
|2026-12-27|v1.214.5|draft-notes.html|DS14、DS20、DS24、DS40、DS43、DS48、DS60、DS438、DS449|方案 C+ 延伸設計，保留 DS 方案 B。目標頁就緒後顯示、畫布三種輸出、圖片與文字工具列、UI16。版本說明沿用核准的 v6 標題。|Draft PR #201 · [550 個情境](DRAFT_2145.md)|
|2026-12-27|v1.214.5|notes|DS18、DS26、DS41、DS48、DS65、DS101～150|共用頁面清單、固定順序及分類選單，保留分開固定的提醒排程與日曆／看板，延遲顯示首次開啟提示並支援取消。|Draft PR #201 · 跨模組與窄窗|
|2026-12-26|v1.214.4|draft-notes.html|DS14、DS20、DS24、DS40、DS43、DS48、DS60、DS438、DS449|方案 C+ 延伸設計與 DS 方案 B。選取、拖曳、畫布及獨立標籤管理。保留 UI16 雙側單線。|Draft PR #201 · [450 項情境](DRAFT_2144.md)|
|2026-12-26|v1.214.4|notes|DS18、DS26、DS41、DS48、DS65、DS101～150|依核准 v5 調整導覽、主表與明細工具群組、收合鍵、卡片排列及唯讀預覽。|Draft PR #201 · Windows Electron|
|2026-12-26|v1.214.3|draft-notes.html|DS14、DS20、DS24、DS40、DS43、DS48、DS60、DS438、DS449|方案 C+ 延伸設計。單一編輯器、格式化文字、視覺表格、框選、智慧格式化、圖層群組、跨模組標籤及欄位摘要。|PR #201 · [DN01～DN60、UI16 與 330 情境](DRAFT_2143.md)|
|2026-12-26|v1.214.3|notes|DS18、DS26、DS41、DS48、DS65、DS101～150|依核准原型延伸資料工作區附件頁籤、預覽、OCR 及標籤候選。維持表格密度、設定與原存檔流程。|PR #201 · [WV01～WV10](DRAFT_2143.md)|
|2026-12-26|v1.214.2|draft-notes.html|DS14、DS20、DS24、DS40、DS43、DS48、DS60、DS438、DS449|方案 C+、DS 方案 B。正文圖組、相對定位、自由畫布、程式碼、閱讀設定、OCR 校對與單線分隔。同步檢查深色程式碼字級與圖片放大狀態。|PR #201 · [DN01～DN60、UI16 與 230 情境](DRAFT_2142.md)|
|2026-12-25|v1.214.1|draft-notes.html|DS14、DS20、DS24、DS40、DS43、DS48、DS60、DS438、DS449|方案 C、DS 方案 B。調整圖片引用、OCR、備份、工作區核對、提醒邊界、工具列與鍵盤焦點。保留雙側單線分隔。|PR #201 · [DN01～DN26、UI16 與 130 情境](DRAFT_2141.md)|
|2026-12-25|v1.214.0|draft-notes.html|DS14、DS20、DS48、DS60、DS438、DS449|草稿三欄、圖片與附件、清單轉換備份、桌面便條衝突、排程、工作區轉入及單線分隔。|PR #201 · [DN01～DN06 與 83 情境](DRAFT_2140.md)|
|2026-12-25|v1.213.4|text-compare|DS438、DS449|明細調整高度時同步更新可讀值與範圍，還原後不保留舊讀值。|PR #201 · FE149、FE151、FE194|
|2026-12-25|v1.213.4|favorites|DS401～420|收藏共用預覽字級及外開前來源核對，保留原開啟方式。|PR #201 · [共用預覽](PREVIEW_2134.md)|
|2026-12-25|v1.213.4|file-compare、text-compare、notes、tracking|DS01～450|方案 C、DS 方案 B。保留快照限制及原版面。跨頁定位、字級校正、個人編輯器與縮放。|PR #201 · [驗收方法](PREVIEW_2134.md)|
|2026-12-25|v1.213.3|favorites|DS401～420|提供共用智慧開啟，保留原收藏開啟及批次操作。|PR #201 · Windows 關聯程式待驗|
|2026-12-25|v1.213.3|file-compare、text-compare、notes、tracking|DS401～450|方案 C 及 DS 方案 B，智慧預覽、文字比較、明細及來源失效保護。|PR #201 · Node 24 與 Linux Electron，Windows 實機待驗|
|2026-12-25|v1.213.2|favorites|DS301～DS320、DS400|共用選單定位、鍵盤焦點與圖示，保留收藏設定。|PR #201 · S46，選單回歸與 Windows 待驗|
|2026-12-25|v1.213.2|file-compare、text-compare、notes、tracking、snippets、zip-update-mode-compare、zip-update-mode-normal、zip-update-mode-create|DS301～320、DS351～395、DS400|方案 C 與 DS 方案 B。文字及檔案選單、唯讀預覽、比較設定與工作分組、ZIP 摘要及完整行檢閱。|PR #201 · Node 24 及 Linux Electron，Windows 待驗|
|2026-12-25|v1.213.1|file-compare|DS56、DS385|FD15 · 拒絕相同及巢狀來源，同一 ZIP 可選不同根目錄。|PR #201 · S10，重試與失效檢查|
|2026-12-25|v1.213.1|file-compare、text-compare、tracking、zip-update-mode-compare、zip-update-mode-normal、zip-update-mode-create、snippets、notes|DS01～DS400|方案 C · FD01～FD250，排除預覽、實體 ASAR、共用選單、導覽、側欄底列與單線分隔。保留 DS 方案 B。|PR #201 · S01～S50，Windows 待驗|
|2026-12-25|v1.213.1|favorites|DS321～DS400|共用選單、導覽與側欄底列，設定入口完整顯示。|PR #201 · S46，Windows 待驗|
|2026-12-25|v1.213.0|file-compare|DS01～DS300|方案 C · 工作、篩選、右鍵、方向與預覽。保留 DS 方案 B。|PR #201 · FC01～FC300，Windows 待驗|
|2026-12-24|v1.212.6|text-compare|DS01～DS300|方案 C · 保留方案 A，加入原生右鍵選單、合併標記及來源定位。TH01～TH200。|PR #201 · TC01～TC200，Windows 待驗|
|2026-12-24|v1.212.5|text-compare|DS01～DS300|方案 C · 保留方案 A，加入相似行配對、右鍵選單、合併核對及過期結果保護。TG01～TG200。|PR #201 · TC01～TC200，Windows 待驗|
|2026-12-24|v1.212.4|text-compare|DS01～DS300|方案 A 差異定位、同步編輯、合併退出及明細調整。TF01～TF200。|PR #201 · TC01～TC200，Windows 待驗|
|2026-12-24|v1.212.3|text-compare|DS01～DS300|方案 A 雙欄即時編輯、逐段合併、差異明細及輸出預覽。TM01～TM200。|PR #201 · TC01～TC200，Windows 待驗|
|2026-12-24|v1.212.2|text-compare|DS01～DS300|雙欄結果、語法顏色、中央合併、差異導覽與來源分割。TR01～TR150。|PR #201 · TC01～TC200，Windows 待驗|
|2026-12-24|v1.212.1|text-compare|DS01～DS300|雙欄來源與空白引導、預覽、設定及 ZIP 顯示方向。TA01～100、NR01～20。|PR #201 · TC01～TC200，Windows 待驗|
|2026-12-24|v1.212.0|text-compare|DS01～DS300|工作側欄、逐段套用、搜尋、行內差異、比較條件、過濾後編輯保護及背景取消。|PR #201 · TC01～TC200，Windows 待驗|
|2026-12-24|v1.211.4|notes|DS01～DS300|標題、卡片與選取列同軸。|PR #201 · Windows 原生互動待驗|
|2026-12-24|v1.211.4|snippets|DS01～DS300|搜尋及分隔線。|PR #201 · Windows 原生互動待驗|
|2026-12-24|v1.211.4|zip-update-mode-create|DS01～DS300|搜尋框、原生多選定位及獨立提示。|PR #201 · Windows 原生互動待驗|
|2026-12-24|v1.211.4|zip-update-mode-normal|DS01～DS300|側欄與搜尋。|PR #201 · Windows 原生互動待驗|
|2026-12-24|v1.211.4|zip-update-mode-compare|DS01～DS300|側欄與搜尋。|PR #201 · Windows 原生互動待驗|
|2026-12-24|v1.211.4|favorites|DS01～DS300|側欄、結果、搜尋。|PR #201 · Windows 原生互動待驗|
|2026-12-24|v1.211.4|tracking|DS01～DS300|搜尋與側欄邊線。|PR #201 · Windows 原生互動待驗|
|2026-12-24|v1.211.3|notes|DS01～DS300|只統一工作區標題與搜尋入口，保留表格及密度。|PR #201 · Windows 原生互動待驗|
|2026-12-24|v1.211.3|snippets|DS01～DS300|標題、內容摘要與參數頁籤。|PR #201 · Windows 原生互動待驗|
|2026-12-24|v1.211.3|zip-update-mode-create|DS01～DS300|工作狀態、缺漏定位、結果搜尋與 Explorer。|PR #201 · Windows 原生互動待驗|
|2026-12-24|v1.211.3|zip-update-mode-normal|DS01～DS300|查找清單及歷史。|PR #201 · Windows 原生互動待驗|
|2026-12-24|v1.211.3|zip-update-mode-compare|DS01～DS300|查找比較結果及歷史。|PR #201 · Windows 原生互動待驗|
|2026-12-24|v1.211.3|favorites|DS01～DS300|收藏搜尋及標題。|PR #201 · Windows 原生互動待驗|
|2026-12-24|v1.211.3|tracking|DS01～DS300|搜尋狀態、退避、取消、標題。|PR #201 · Windows 原生互動待驗|
|2026-12-24|v1.211.3|settings-tab-home|DS01～DS300|設定搜尋快捷鍵。|PR #201 · Windows 原生互動待驗|
|2026-12-24|v1.211.2|snippets|DS01～DS300|快捷鍵、取消編輯、遮蔽與外部選擇窗。|PR #201 · Windows 原生互動待驗|
|2026-12-24|v1.211.2|zip-update-mode-create|DS01～DS300|打包容量、工作儲存、定位及批次歷史。|PR #201 · Windows 原生互動待驗|
|2026-12-24|v1.211.2|zip-update-mode-normal|DS01～DS300|臨時解壓與歷史。|PR #201 · Windows 原生互動待驗|
|2026-12-24|v1.211.2|zip-update-mode-compare|DS01～DS300|臨時比較與歷史。|PR #201 · Windows 原生互動待驗|
|2026-12-24|v1.211.2|favorites|DS01～DS300|側欄分隔線。|PR #201 · Windows 原生互動待驗|
|2026-12-24|v1.211.2|tracking|DS01～DS300|側欄分隔線。|PR #201 · Windows 原生互動待驗|
|2026-12-23|v1.211.1|snippets|DS01～DS300|共用面板寬度、編輯位置、長文字、F11 及 Markdown 預覽。|PR #201 · Linux Electron 抽驗，Windows 待驗|
|2026-12-23|v1.211.1|zip-update-mode-compare|DS01～DS300|更新成功訊息間距與重比引導。|PR #201 · Linux Electron 抽驗，Windows 待驗|
|2026-12-23|v1.211.1|zip-update-mode-create|DS01～DS300|批次定位、背景提示與狀態欄。|PR #201 · Linux Electron 抽驗，Windows 待驗|
|2026-12-23|v1.211.0|snippets|DS01～DS300|分類、總覽、草稿、參數與合併複製。|PR #201 · Linux Electron 抽驗，Windows 待驗|
|2026-12-23|v1.210.5|zip-update-mode-compare|DS01～DS300|歷史明細、還原預覽及表格重驗。|PR #201 · Linux Electron 抽驗，Windows 待驗|
|2026-12-23|v1.210.5|zip-update-mode-normal|DS01～DS300|解壓結果紀錄。|PR #201 · Linux Electron 抽驗，Windows 待驗|
|2026-12-23|v1.210.5|zip-update-mode-create|DS01～DS300|定位本次 ZIP 及分組目錄。|PR #201 · Linux Electron 抽驗，Windows 待驗|
|2026-12-23|v1.210.4|zip-update-mode-compare|DS01～DS300|預設篩選、延遲進度及唯讀快取。|PR #201 · Linux Electron 抽驗，Windows 待驗|
|2026-12-23|v1.210.4|zip-update-mode-normal|DS01～DS300|共用 ZIP 設定與圖示。|PR #201 · Linux Electron 抽驗，Windows 待驗|
|2026-12-23|v1.210.4|zip-update-mode-create|DS01～DS300|記住輸出、結果統計及分割按鈕。|PR #201 · Linux Electron 抽驗，Windows 待驗|
|2026-12-23|v1.210.3|zip-update-mode-compare|DS01～DS300|穩定切換與唯讀側欄。|PR #201 · Linux Electron 抽驗，Windows 待驗|
|2026-12-23|v1.210.3|zip-update-mode-normal|DS01～DS300|檔案圖示。|PR #201 · Linux Electron 抽驗，Windows 待驗|
|2026-12-23|v1.210.3|zip-update-mode-create|DS01～DS300|批次輸出及定位。|PR #201 · Linux Electron 抽驗，Windows 待驗|
|2026-12-23|v1.210.2|zip-update-mode-compare|DS01～DS240|最新檔案、選列與空白引導。|PR #201 · Linux Electron 抽驗，Windows 待驗|
|2026-12-23|v1.210.2|zip-update-mode-normal|DS01～DS240|清單引導。|PR #201 · Linux Electron 抽驗，Windows 待驗|
|2026-12-23|v1.210.2|zip-update-mode-create|DS01～DS240|批次工作、草稿及結果。|PR #201 · Linux Electron 抽驗，Windows 待驗|
|2026-12-23|v1.210.1|zip-update-mode-compare|DS01～DS200|最新 ZIP 分割按鈕、路徑折疊、勾選與焦點。|PR #201 · Linux Electron 抽驗，Windows 待驗|
|2026-12-23|v1.210.1|zip-update-mode-normal|DS01～DS200|加入來源選單及解壓清單搜尋。|PR #201 · Linux Electron 抽驗，Windows 待驗|
|2026-12-23|v1.210.1|zip-update-mode-create|DS01～DS200|分頁規則與獨立輸出摘要。|PR #201 · Linux Electron 抽驗，Windows 待驗|
|2026-12-23|v1.210.0|tracking|DS151～DS165|側欄捲動區延伸至容器右側，保留項目內距。|PR #201 · Windows DPI 待驗|
|2026-12-23|v1.210.0|zip-update-mode-compare|DS01～DS175|工作側欄、快速比較、樹狀清單、差異審查及套用前檢查。|PR #201 · Linux Electron 抽驗，Windows 待驗|
|2026-12-23|v1.210.0|zip-update-mode-normal|DS01～DS175|儲存工作及 ZIP 清單，來源、追蹤、密碼、停止及批次解壓。|PR #201 · Linux Electron 抽驗，Windows 待驗|
|2026-12-23|v1.210.0|zip-update-mode-create|DS01～DS175|工作與打包設定、來源規則及輸出位置分開處理。|PR #201 · Linux Electron 抽驗，Windows 待驗|
|2026-12-23|v1.209.2|tracking|DS101～DS150|搜尋框伸展、側欄對齊、右鍵子選單獨立展開。|PR #201 · Linux Electron 抽驗，Windows 待驗|
|2026-12-23|v1.209.2|favorites|DS101～DS150|側欄標題和搜尋框對齊，分類常用操作。|PR #201 · Linux Electron 抽驗，Windows 待驗|
|2026-12-23|v1.209.2|notes|DS101～DS150|核准調整搜尋列、側欄及選單樣式。EX03 保留原生及對話框操作。|PR #201 · Linux Electron 抽驗，Windows 待驗|
|2026-12-23|v1.209.2|snippets|DS131～DS150|EX04 僅調整片段清單標題和搜尋間距。|PR #201 · Linux Electron 抽驗，Windows 待驗|
|2026-12-23|v1.209.1|tracking、notes|DS01～DS100|方案 B 固定清單、跨頁篩選及條件群組。工作區依核准 DS95 僅移動更多按鈕，保留既有表格、設定和功能。|PR #201 · [EU01～142](TRACKING_209_1.md)|
|2026-12-23|v1.209.0|tracking|DS01～DS70|分離搜尋式與結果篩選，保留追蹤快照及既有設定。新增三密度、可固定總覽及分頁編輯。|PR #201 · [ET01～100](TRACKING_209.md)|
|2026-12-23|DG 1.0|治理|DS61～DS70|導入雙基準、例外、逐項矩陣與 DV01～10，維持應用版本|PR #201 · DG01～24|
|2026-12-22|v1.208.3|favorites|DS18、DS24、DS28、DS64|固定分頁錨點，無框固定及關閉操作，Esc 分層處理|1a6d2722 · Windows 待驗|
|2026-12-22|v1.208.2|favorites|DS03、DS35、DS45|名稱字重、標籤溢出及清單密度|17a69c29 · FB01～80|
|2026-12-22|v1.208.1|favorites|DS12、DS18、DS40|側欄分隔、總覽及頁尾|3eef322f · FA01～80|
|2026-12-22|v1.208.0|favorites|DS14、DS34|導入分類與批次操作|PR #201 · FAV01～80|
|2026-12-22|v1.207.5|notes|DS01～DS70|凍結資料工作區|bb5436645f · 工作區基準|
