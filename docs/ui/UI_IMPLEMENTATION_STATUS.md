# 介面實作狀態

DG 1.0 · 2026-12-23 HKT · 方案 B · [PR #201](https://github.com/bensoncworkmail-maker/Bulk-File-Studio/pull/201)

[實作狀態](UI_IMPLEMENTATION_STATUS.md) · [UI 沿革](UI_CHANGELOG.md) · [設計規範](UI_DESIGN_SYSTEM.md) · [驗收矩陣](UI_ACCEPTANCE_CHECKLIST.md) · [元件目錄](UI_COMPONENT_CATALOG.html) · [歷史差距](UI_GAP_ANALYSIS.html) · [遷移計畫](UI_MIGRATION_PLAN.md)

應用版本 v1.222.5

本表是頁面進度的唯一登記處。版本欄只記錄已導入的設計基準。規劃中的版本放在下一步。批次沿用差距報告，0 代表凍結。待遷移的項目仍有既有功能，未取得新版驗收證據。各列的版本和提交只在該頁改動時更新。

|畫面 ID|名稱|批次|導入版本|狀態|對應規範|依據或阻塞|下一步|
|---|---|---|---|---|---|---|---|
|home|工作首頁|2|v1.219.0|待驗收|DS11、DS21、DS42、DS15、DS19、DS20、DS25、DS38、DS41、DS48、DS49、DS50、DS55、DS56、DS59、DS60、DS64、DS65、DS66、DS67、DS68|[工作首頁及功能導覽 v1.219.0](HOME_2190.md) · PR #201|Windows 核對舊設定、長路徑、拖曳、焦點及多螢幕。|
|rename|批次改名與搬移|1|v1.218.1|待驗收|DS14、DS17、DS18、DS19、DS21、DS24、DS25、DS34、DS38、DS40、DS43、DS45、DS46、DS49、DS50、DS59、DS60、DS65|[設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|Windows 驗證拖放、多螢幕、長路徑、鍵盤及原生選檔。|
|tracking|Everything 追蹤|1|v1.222.5|待驗收|DS09、DS12、DS15、DS16、DS18、DS24、DS45、DS64、DS68、DS101～165、DS321、DS336、DS346、DS400、DS301～320、DS401～420、DS60、DS65、DS14、DS43、DS46、DS59|[v1.222.5 驗收](STABILIZATION_2225.md) · [設定盤點](SETTINGS_AUDIT.md) · PR #202 · 共用預覽保留追蹤流程|PR #201 · 真實程式關聯與讀屏須實機確認|
|favorites|我的收藏|1|v1.222.5|待驗收|DS09、DS12、DS14、DS18、DS24、DS28、DS34、DS45、DS64、DS65、DS68、DS101～150、DS321、DS336、DS346、DS400、DS301～320、DS401～420、DS36、DS59、DS60、DS58|[v1.222.5 驗收](STABILIZATION_2225.md) · [剪貼簿驗收](STABILIZATION_2224.md) · PR #202 · [設定盤點](SETTINGS_AUDIT.md) · PR #202 · [我的收藏快速面板 C+](FAVORITES_QUICK_PANEL.md) · PR #202 · [文字及浮動工具 v1.221.1](TEXT_DESKTOP_2211.md) · PR #201 · 共用預覽保留收藏流程|面板定位收藏後沿用原編輯、連結及移除確認。674 × 454 小視窗檢查選取列可見及偏好保留。Windows 以隔離資料驗收。UX91～UX99 工作區收藏詳情以圖釘標示便條。|
|notes|資料工作區|0|v1.221.4|凍結|DS18、DS26、DS41、DS48、DS65、DS101～150、DS321、DS336、DS346、DS400、DS301～320、DS401～420、DS60、DS19、DS20、DS24、DS30、DS31|[桌面便條、浮動工具列與快捷操作 v1.221.4](TEXT_DESKTOP_2214.md) · PR #201|UD106～UD120 共用導覽只留草稿筆記。完整功能列移入自訂快捷導覽，資料工作區本身維持凍結。 待複核舊偏好、自訂捷徑與跨視窗狀態。|
|search|全域搜尋|1|v1.222.5|待驗收|DS15、DS16、DS17、DS45、DS50、DS58、DS59、DS64、DS65、DS60|[v1.222.5 驗收](STABILIZATION_2225.md) · [FS01～FS20 驗收矩陣](SEARCH_2153.md)|驗收不同工作區的實際欄位名稱、長文字與中文組字。|
|zip-update-mode-compare|ZIP 比較更新|1|v1.222.5|待驗收|DS16、DS46、DS58、DS59、DS101～300、DS321、DS336、DS346、DS400、DS301～320、DS55、DS56、DS60、DS65|[v1.222.5 驗收](STABILIZATION_2225.md) · [設定盤點](SETTINGS_AUDIT.md) · PR #202 · [v1.221.5 穩定性與回退](STABILIZATION_2215.md) · PR #201|SV56～SV95 分層選目錄、核對路徑、直接審查差異。進度在捲動區外，取消後明確顯示原比較結果是否保留。 核對 Windows 實機。|
|zip-update-mode-normal|ZIP 一般解壓|1|v1.222.3|待驗收|DS34、DS45、DS58、DS101～300、DS321、DS336、DS346、DS400、DS301～320、DS60、DS65|[設定盤點](SETTINGS_AUDIT.md) · PR #202 · 沿用原操作，共用選單樣式與鍵盤|PR #201 · Windows 實機、縮放及讀屏待驗|
|zip-update-mode-create|建立 ZIP|2|v1.222.3|待驗收|DS21、DS55、DS56、DS101～300、DS321、DS336、DS346、DS400、DS301～320、DS60、DS65|[設定盤點](SETTINGS_AUDIT.md) · PR #202 · 沿用原操作，共用選單樣式與鍵盤|PR #201 · Windows 實機、縮放及讀屏待驗|
|file-compare|檔案與資料夾比較|1|v1.222.3|待驗收|DS14、DS21、DS46、DS58、DS59、DS101、DS163、DS262、DS321、DS336、DS346、DS400、DS301～320、DS351～395、DS401～420、DS60、DS65|[設定盤點](SETTINGS_AUDIT.md) · PR #202 · 跨頁選取、簽章驗證、交接前複核|PR #201 · 真實程式關聯與讀屏須實機確認|
|text-compare|文字比較|1|v1.222.5|待驗收|DS14、DS20、DS46、DS64、DS101、DS163、DS262、DS321、DS336、DS346、DS400、DS301～320、DS351～395、DS421～450、DS60、DS65、DS58、DS59|[v1.222.5 驗收](STABILIZATION_2225.md) · [剪貼簿驗收](STABILIZATION_2224.md) · PR #202 · [設定盤點](SETTINGS_AUDIT.md) · PR #202 · 11 至 24 px 字級、鍵盤焦點與可讀面板高度|PR #201 · 真實程式關聯與讀屏須實機確認|
|planning-calendar-mode|日曆|2|v1.216.1|待驗收|DS14、DS15、DS16、DS17、DS18、DS19、DS20、DS25、DS26、DS27、DS33、DS38、DS43、DS45、DS50、DS54|[CA01～CA24 驗收矩陣](PLANNING_2161.md)|在 Windows 核對高縮放、鍵盤、主紀錄和跨螢幕浮窗。|
|planning-board-mode|看板|1|v1.216.1|待驗收|DS14、DS17、DS19、DS25、DS42、DS43、DS44、DS50|[CA01～CA24 驗收矩陣](PLANNING_2161.md)|核對原生拖曳、鍵盤移動及由卡片新增提醒。|
|logs|查看紀錄|1|v1.221.1|待驗收|DS15、DS16、DS17、DS20、DS45、DS58、DS59、DS65|[文字及浮動工具 v1.221.1](TEXT_DESKTOP_2211.md) · PR #201 · [FS01～FS20 驗收矩陣](SEARCH_2153.md)|Windows 以隔離資料驗收。UX91～UX99 分開便條、詳情固定與視窗置頂圖示。|
|snippets|常用文字片段|1|v1.222.4|待驗收|DS01～DS300、DS321、DS336、DS346、DS400、DS301～320、DS12、DS13、DS14、DS15、DS18、DS43、DS45、DS55、DS56、DS64、DS65、DS131、DS151、DS153、DS158、DS19、DS20、DS24、DS60|[剪貼簿驗收](STABILIZATION_2224.md) · PR #202 · [設定盤點](SETTINGS_AUDIT.md) · PR #202 · [v1.221.5 穩定性與回退](STABILIZATION_2215.md) · PR #201|SV96～SV110 對話框按鈕群組導覽，保留表單、組字與原快捷操作。 核對 Windows 實機。|
|prompt-builder|提示詞產生器|2|v1.222.4|待驗收|DS15、DS37、DS55、DS65、DS08、DS14、DS16、DS19、DS20、DS26、DS28、DS38、DS48、DS50、DS54、DS56、DS59、DS64、DS67、DS24、DS36|[剪貼簿驗收](STABILIZATION_2224.md) · PR #202 · [v1.221.5 穩定性與回退](STABILIZATION_2215.md) · PR #201|SV96～SV110 對話框按鈕群組導覽，保留表單、組字與原快捷操作。 核對 Windows 實機。|
|info|關於與更新紀錄|3|v1.222.5|待驗收|DS20、DS38、DS39、DS15、DS19、DS21、DS25、DS28、DS50、DS64、DS67、DS45、DS65|[v1.222.5 驗收](STABILIZATION_2225.md) · [工作首頁及功能導覽 v1.219.0](HOME_2190.md) · PR #201|Windows 高縮放核對歷史查閱、指南列印、讀屏與焦點返回。|
|repair|批次修復路徑|1|v1.218.1|待驗收|DS14、DS18、DS19、DS21、DS25、DS34、DS46、DS49、DS50、DS55、DS59、DS60、DS65|[設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|驗證 Windows 原生確認、網路位置與無法連線的來源。|
|rules|檔案整理規則|1|v1.218.1|待驗收|DS14、DS17、DS18、DS19、DS21、DS24、DS25、DS34、DS38、DS40、DS43、DS45、DS46、DS49、DS50、DS55、DS59、DS60、DS65|[設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|核對 Everything、舊釘選及跨視窗導覽，交接仍須二次確認。|
|settings-tab-home|設定 ／ 首頁|2|v1.222.5|待驗收|DS55、DS60、DS65、DS14、DS18、DS21、DS49、DS131、DS142、DS151、DS153、DS158、DS39、DS56、DS59、DS64、DS66、DS15|[v1.222.5 驗收](STABILIZATION_2225.md) · [設定盤點](SETTINGS_AUDIT.md) · PR #202 · [工作首頁及功能導覽 v1.219.0](HOME_2190.md) · PR #201|Windows 使用舊版快照測試取消、復原、重開及快捷導覽獨立性。|
|settings-tab-appearance|設定 ／ 外觀與版面|2|v1.222.5|待驗收|DS08、DS54、DS65、DS14、DS18、DS21、DS49、DS55、DS60、DS131、DS142、DS151、DS153、DS158、DS15|[v1.222.5 驗收](STABILIZATION_2225.md) · [設定盤點](SETTINGS_AUDIT.md) · PR #202 · [設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|切換主題後還原單一視窗尺寸。|
|settings-tab-workspace|設定 ／ 檔案工具|2|v1.222.5|待驗收|DS55、DS60、DS65、DS14、DS18、DS21、DS49、DS131、DS142、DS151、DS153、DS158、DS15|[v1.222.5 驗收](STABILIZATION_2225.md) · [設定盤點](SETTINGS_AUDIT.md) · PR #202 · [設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|以原偏好重啟 Windows，驗證設定匯入及不同螢幕的面板寬度。|
|settings-tab-text-compare|設定 ／ 文字比較|2|v1.222.5|待驗收|DS47、DS55、DS56、DS14、DS18、DS21、DS49、DS60、DS65、DS131、DS142、DS151、DS153、DS158、DS15|[v1.222.5 驗收](STABILIZATION_2225.md) · [設定盤點](SETTINGS_AUDIT.md) · PR #202 · [設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|最小寬度與分隔比例的邊界值。|
|settings-tab-favorites|設定 ／ 收藏與標籤|2|v1.222.5|待驗收|DS55、DS60、DS65、DS14、DS18、DS21、DS49、DS131、DS142、DS151、DS153、DS158、DS25、DS111、DS163、DS301～DS303、DS15|[v1.222.5 驗收](STABILIZATION_2225.md) · [v1.222.4 Stabilization](STABILIZATION_2224.md) · PR #202|原生選單釘選提示區分完整標籤與篩選結果，原有開關及全域停用設定保留。|
|settings-tab-notes|設定 ／ 資料工作區|2|v1.222.5|待驗收|DS09、DS17、DS65、DS14、DS18、DS21、DS49、DS55、DS60、DS131、DS142、DS151、DS153、DS158、DS15|[v1.222.5 驗收](STABILIZATION_2225.md) · [設定盤點](SETTINGS_AUDIT.md) · PR #202 · [設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|更改主表後確認明細偏好保持。|
|settings-tab-planning|設定 ／ 日曆與紀錄|2|v1.222.5|待驗收|DS18、DS33、DS54、DS55、DS60、DS65、DS14、DS21、DS49、DS131、DS142、DS151、DS153、DS158、DS15|[v1.222.5 驗收](STABILIZATION_2225.md) · [設定盤點](SETTINGS_AUDIT.md) · PR #202 · [設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|以既有設定檔重啟並核對指定範圍和數量模式。|
|settings-tab-sharing|設定 ／ 匯入與共享|1|v1.222.5|待驗收|DS36、DS56、DS59、DS14、DS18、DS21、DS49、DS55、DS60、DS65、DS131、DS142、DS151、DS153、DS158、DS15|[v1.222.5 驗收](STABILIZATION_2225.md) · [設定盤點](SETTINGS_AUDIT.md) · PR #202 · [設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|離線或權限不足時停用寫入。|
|settings-tab-reminders|設定 ／ 提醒排程|2|v1.222.5|待驗收|DS10、DS19、DS20、DS31、DS32、DS33、DS38、DS52、DS55、DS56、DS58、DS59、DS60、DS64、DS65、DS14、DS18、DS21、DS49、DS131、DS142、DS151、DS153、DS158、DS15|[v1.222.5 驗收](STABILIZATION_2225.md) · [設定盤點](SETTINGS_AUDIT.md) · PR #202 · [設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|以 Windows 實測通知權限、輸入法、跨日循環及強提醒焦點。|
|settings-tab-search|設定 ／ 搜尋|2|v1.222.5|待驗收|DS55、DS60、DS65、DS14、DS18、DS21、DS49、DS131、DS142、DS151、DS153、DS158、DS15|[v1.222.5 驗收](STABILIZATION_2225.md) · [設定盤點](SETTINGS_AUDIT.md) · PR #202 · [設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|只更新日期快捷，表格預設不變。|
|settings-tab-floating|設定 ／ 浮動工具|2|v1.222.5|待驗收|DS19、DS54、DS65、DS14、DS18、DS21、DS49、DS55、DS60、DS131、DS142、DS151、DS153、DS158、DS31、DS32、DS35、DS56、DS59、DS24、DS15、DS16、DS34、DS57、DS63、DS64、DS25、DS111、DS163、DS301～DS303|[v1.222.5 驗收](STABILIZATION_2225.md) · [v1.222.4 Stabilization](STABILIZATION_2224.md) · PR #202|浮動工具入口保留。收藏動作的原生選單提示說明釘選範圍，寬度切換後維持鍵盤焦點。|
|settings-tab-stickers|設定 ／ 桌面便條|2|v1.222.5|待驗收|DS55、DS60、DS65、DS14、DS18、DS21、DS49、DS131、DS142、DS151、DS153、DS158、DS19、DS31、DS32、DS35、DS56、DS59、DS15|[v1.222.5 驗收](STABILIZATION_2225.md) · [設定盤點](SETTINGS_AUDIT.md) · PR #202 · [桌面與草稿編輯 v1.222.2](EDITING_REFINEMENT_2222.md) · PR #202|連結的雙擊或 Ctrl 點擊偏好獨立於檔案及位置手勢。|
|settings-tab-snippets|設定 ／ 常用文字片段|2|v1.222.5|待驗收|DS55、DS60、DS65、DS14、DS18、DS21、DS49、DS131、DS142、DS151、DS153、DS158、DS08、DS31、DS32、DS35、DS56、DS59、DS15|[v1.222.5 驗收](STABILIZATION_2225.md) · [設定盤點](SETTINGS_AUDIT.md) · PR #202 · [文字工具及範本管理 v1.220.0](TEXT_TOOLS_2200.md) · PR #201|以舊版快照核對分類記憶、切換主題、取消及套用。|
|settings-tab-shortcuts|設定 ／ 快捷鍵|2|v1.222.5|待驗收|DS10、DS56、DS64、DS14、DS18、DS21、DS49、DS55、DS60、DS65、DS131、DS142、DS151、DS153、DS158、DS15|[v1.222.5 驗收](STABILIZATION_2225.md) · [設定盤點](SETTINGS_AUDIT.md) · PR #202 · [設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|設定衝突後取消，舊鍵仍可用。|
|settings-tab-prompt-builder|設定 ／ 提示詞產生器|2|v1.222.5|待驗收|DS55、DS60、DS65、DS14、DS18、DS21、DS49、DS131、DS142、DS151、DS153、DS158、DS30、DS53、DS54、DS64、DS15|[v1.222.5 驗收](STABILIZATION_2225.md) · [設定盤點](SETTINGS_AUDIT.md) · PR #202 · [文字工具及範本管理 v1.220.0](TEXT_TOOLS_2200.md) · PR #201|核對 Windows 全域快捷鍵衝突、啟動及位置記憶。|
|settings-tab-draft|設定 ／ 草稿筆記|2|v1.222.5|待驗收|DS55、DS60、DS65、DS14、DS18、DS21、DS49、DS131、DS142、DS151、DS153、DS158、DS15|[v1.222.5 驗收](STABILIZATION_2225.md) · [設定盤點](SETTINGS_AUDIT.md) · PR #202 · [設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|重開確認未丟失草稿。|
|settings-tab-system|設定 ／ 啟動與系統|2|v1.222.5|待驗收|DS55、DS60、DS65、DS14、DS18、DS21、DS49、DS131、DS142、DS151、DS153、DS158、DS15|[v1.222.5 驗收](STABILIZATION_2225.md) · [設定盤點](SETTINGS_AUDIT.md) · PR #202 · [設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|更換啟動頁後重開確認。|
|settings-tab-data|設定 ／ 資料與備份|1|v1.222.5|待驗收|DS36、DS59、DS65、DS14、DS18、DS21、DS49、DS55、DS60、DS56、DS131、DS142、DS151、DS153、DS158、DS19、DS24、DS48、DS15|[v1.222.5 驗收](STABILIZATION_2225.md) · [設定盤點](SETTINGS_AUDIT.md) · PR #202 · [v1.221.5 穩定性與回退](STABILIZATION_2215.md) · PR #201|SV01～SV15、SV126～SV140 升級快照、容量估算、略過項目與還原核對。 核對 Windows 實機。|
|draft-notes.html|草稿筆記|3|v1.222.5|待驗收|DS14、DS20、DS24、DS40、DS43、DS48、DS60、DS101～150、DS438、DS449、DS19、DS55、DS56、DS65、DS59、DS64、DS79|[v1.222.5 驗收](STABILIZATION_2225.md) · [v1.222.4 Stabilization](STABILIZATION_2224.md) · PR #202|快速釘選再取消保留附件。跨段取代依最終正文及舊稿長度判斷。格式往返及三種框選提示待 Windows 覆核。|
|floating-capture.html|浮動快捷表單|3|v1.222.4|待驗收|DS31、DS55、DS56、DS08、DS19、DS28、DS35、DS36、DS48、DS54、DS59、DS65|[剪貼簿驗收](STABILIZATION_2224.md) · PR #202 · [桌面便條及文字工具 v1.221.2](TEXT_DESKTOP_2212.md) · PR #201|UI36～UI45 右下角尺寸調整及鍵盤焦點。 Electron 隔離驗收，實體螢幕陰影另行複核。|
|floating-search.html|浮動搜尋|3|v1.222.5|待驗收|DS15、DS16、DS19、DS45、DS50、DS54、DS64、DS65、DS58、DS59、DS60|[v1.222.5 驗收](STABILIZATION_2225.md) · [FS01～FS20 驗收矩陣](SEARCH_2153.md)|實機驗收跨螢幕、Windows 高對比、輸入法及檔案操作。|
|floating-tool-panel.html|獨立工具面板|3|v1.222.5|待驗收|DS12、DS19、DS65、DS14、DS16、DS20、DS28、DS45、DS50、DS54、DS55、DS56、DS64、DS58、DS59、DS60|[v1.222.5 驗收](STABILIZATION_2225.md) · [桌面便條及文字工具 v1.221.2](TEXT_DESKTOP_2212.md) · PR #201|UI36～UI45 滑鼠調整尺寸保留輸入焦點。 Electron 隔離驗收，實體螢幕陰影另行複核。|
|floating.html|浮動工具列|3|v1.222.5|待驗收|DS07、DS24、DS30、DS08、DS10、DS45、DS50、DS54、DS55、DS56、DS64、DS65、DS12、DS14、DS15、DS16、DS19、DS20、DS36、DS49、DS53、DS59、DS60、DS63、DS25、DS111、DS163、DS301～DS303、DS58|[v1.222.5 驗收](STABILIZATION_2225.md) · [v1.222.4 Stabilization](STABILIZATION_2224.md) · PR #202|隱藏按鈕、調整寬度及重排後保留鍵盤導覽，背景視窗不搶焦點。|
|log-sticker.html|桌面便條|3|v1.222.4|待驗收|DS19、DS20、DS24、DS30、DS31、DS36、DS48、DS54、DS55、DS56、DS60、DS65、DS08、DS28、DS50、DS64|[v1.222.4 Stabilization](STABILIZATION_2224.md) · PR #202|首次載入時等候編輯器就緒，取消釘選與正常退出前等待儲存，保留衝突及副本操作，密集貼圖依序寫入，右鍵複製傳送 PNG。|
|reminder-attention.html|到期強提醒|3|v1.216.0|待驗收|DS26、DS33、DS59、DS64|[日曆及看板驗收矩陣](PLANNING_2160.md)|核對 Windows 工作列閃爍、提示音、重播與原生焦點。|
|snippet-capture.html|快速新增片段|3|v1.222.4|待驗收|DS31、DS35、DS56、DS08、DS19、DS51、DS52、DS59、DS64|[剪貼簿驗收](STABILIZATION_2224.md) · PR #202 · [文字工具及範本管理 v1.220.0](TEXT_TOOLS_2200.md) · PR #201|Windows 以輸入法、瀏覽器及快捷鍵確認上限、取消和錯誤重試。|
|snippet-picker.html|外部片段選取|3|v1.220.0|待驗收|DS15、DS37、DS64、DS08、DS16、DS19、DS20、DS26、DS27、DS38、DS43、DS50、DS56、DS65|[文字工具及範本管理 v1.220.0](TEXT_TOOLS_2200.md) · PR #201|Windows 切換目標、逾時、複製備援、鍵盤和多螢幕驗收。|
|tool-overlay.html|工具浮層|3|v1.221.2|待驗收|DS19、DS20、DS26、DS33、DS45、DS50、DS54、DS65、DS08、DS55、DS56|[桌面便條及文字工具 v1.221.2](TEXT_DESKTOP_2212.md) · PR #201|UI36～UI45 共用尺寸握把與收合行為。 Electron 隔離驗收，實體螢幕陰影另行複核。|
|tool/parameters|參數範本|2|v1.221.3|待驗收|DS31、DS35、DS56、DS19、DS32、DS33、DS37、DS38、DS48、DS59、DS64|[便條內容及文字工具 v1.221.3](TEXT_DESKTOP_2213.md) · PR #201|UC76～UC85 無參數提示與未儲存範例。 依檢查表驗證，實體顯示另行複核。|
|tool/ocr|文字辨識|2|v1.222.5|待遷移|DS36、DS58、DS60、DS31、DS55、DS56、DS59|[v1.222.5 驗收](STABILIZATION_2225.md) · 入口 · 舊基準|空圖、讀取失敗、完成後複製。|
|tool/conditions|條件與衝突|2|—|待遷移|DS28、DS34、DS59|入口 · 舊基準|兩條規則命中同一檔，取消後保留原設定。|
|tool/preview|整理預覽|2|—|待遷移|DS43、DS46、DS49、DS59|入口 · 舊基準|同名、略過及無變更各一筆。|
|tool/backup|備份入口|2|v1.221.5|待驗收|DS36、DS58、DS59、DS14、DS18、DS21、DS49、DS55、DS60、DS65、DS56、DS19、DS24、DS48|[v1.221.5 穩定性與回退](STABILIZATION_2215.md) · PR #201|SV01～SV15、SV126～SV140 升級快照、容量估算、略過項目與還原核對。 核對 Windows 實機。|

## 驗收依據

- [收藏基準提交](https://github.com/bensoncworkmail-maker/Bulk-File-Studio/commit/1a6d27228961732b63df15ad2d0c152a7e3d5cc6) · [離屏量測摘錄](favorites-2083-evidence.json) · [驗收矩陣](UI_ACCEPTANCE_CHECKLIST.md)
- 2026-12-22 的 31 組 Linux 對照使用調整後的 HTML 參考畫面。分頁 19／49 為模擬標籤，沒有驗證真實筆數。Windows DPI、原生檔案操作與正式升級仍未驗收。
- 更新時登記實作提交或可追溯 PR，記錄負責人、測試環境及證據。修改此表後同步更新差距報告內的進度資料。
