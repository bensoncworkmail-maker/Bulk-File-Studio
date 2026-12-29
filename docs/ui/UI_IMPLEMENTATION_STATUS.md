# 介面實作狀態

DG 1.0 · 2026-12-23 HKT · 方案 B · [PR #201](https://github.com/bensoncworkmail-maker/Bulk-File-Studio/pull/201)

[實作狀態](UI_IMPLEMENTATION_STATUS.md) · [UI 沿革](UI_CHANGELOG.md) · [設計規範](UI_DESIGN_SYSTEM.md) · [驗收矩陣](UI_ACCEPTANCE_CHECKLIST.md) · [元件目錄](UI_COMPONENT_CATALOG.html) · [歷史差距](UI_GAP_ANALYSIS.html) · [遷移計畫](UI_MIGRATION_PLAN.md)

應用版本 v1.221.1

本表是頁面進度的唯一登記處。版本欄只記錄已導入的設計基準。規劃中的版本放在下一步。批次沿用差距報告，0 代表凍結。待遷移的項目仍有既有功能，未取得新版驗收證據。各列的版本和提交只在該頁改動時更新。

|畫面 ID|名稱|批次|導入版本|狀態|對應規範|依據或阻塞|下一步|
|---|---|---|---|---|---|---|---|
|home|工作首頁|2|v1.219.0|待驗收|DS11、DS21、DS42、DS15、DS19、DS20、DS25、DS38、DS41、DS48、DS49、DS50、DS55、DS56、DS59、DS60、DS64、DS65、DS66、DS67、DS68|[工作首頁及功能導覽 v1.219.0](HOME_2190.md) · PR #201|Windows 核對舊設定、長路徑、拖曳、焦點及多螢幕。|
|rename|批次改名與搬移|1|v1.218.1|待驗收|DS14、DS17、DS18、DS19、DS21、DS24、DS25、DS34、DS38、DS40、DS43、DS45、DS46、DS49、DS50、DS59、DS60、DS65|[設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|Windows 驗證拖放、多螢幕、長路徑、鍵盤及原生選檔。|
|tracking|Everything 追蹤|1|v1.213.4|待驗收|DS09、DS12、DS15、DS16、DS18、DS24、DS45、DS64、DS68、DS101～165、DS321、DS336、DS346、DS400、DS301～320、DS401～420|共用預覽保留追蹤流程|PR #201 · 真實程式關聯與讀屏須實機確認|
|favorites|我的收藏|1|v1.221.1|待驗收|DS09、DS12、DS14、DS18、DS24、DS28、DS34、DS45、DS64、DS65、DS68、DS101～150、DS321、DS336、DS346、DS400、DS301～320、DS401～420|[文字及浮動工具 v1.221.1](TEXT_DESKTOP_2211.md) · PR #201 · 共用預覽保留收藏流程|Windows 以隔離資料驗收。UX91～UX99 工作區收藏詳情以圖釘標示便條。|
|notes|資料工作區|0|v1.221.1|凍結|DS18、DS26、DS41、DS48、DS65、DS101～150、DS321、DS336、DS346、DS400、DS301～320、DS401～420、DS60|[文字及浮動工具 v1.221.1](TEXT_DESKTOP_2211.md) · PR #201 · 凍結，沿用共用導覽與分類選單。DS58、DS59 目標頁就緒後切換，慢速可取消，失敗可重試 · [設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|PR #201 · 真實程式關聯與讀屏須實機確認|
|search|全域搜尋|1|v1.215.3|待驗收|DS15、DS16、DS17、DS45、DS50、DS58、DS59、DS64、DS65|[FS01～FS20 驗收矩陣](SEARCH_2153.md)|驗收不同工作區的實際欄位名稱、長文字與中文組字。|
|zip-update-mode-compare|ZIP 比較更新|1|v1.213.2|待驗收|DS16、DS46、DS58、DS59、DS101～300、DS321、DS336、DS346、DS400、DS301～320|沿用原操作，共用選單樣式與鍵盤|PR #201 · Windows 實機、縮放及讀屏待驗|
|zip-update-mode-normal|ZIP 一般解壓|1|v1.213.2|待驗收|DS34、DS45、DS58、DS101～300、DS321、DS336、DS346、DS400、DS301～320|沿用原操作，共用選單樣式與鍵盤|PR #201 · Windows 實機、縮放及讀屏待驗|
|zip-update-mode-create|建立 ZIP|2|v1.213.2|待驗收|DS21、DS55、DS56、DS101～300、DS321、DS336、DS346、DS400、DS301～320|沿用原操作，共用選單樣式與鍵盤|PR #201 · Windows 實機、縮放及讀屏待驗|
|file-compare|檔案與資料夾比較|1|v1.213.4|待驗收|DS14、DS21、DS46、DS58、DS59、DS101、DS163、DS262、DS321、DS336、DS346、DS400、DS301～320、DS351～395、DS401～420|跨頁選取、簽章驗證、交接前複核|PR #201 · 真實程式關聯與讀屏須實機確認|
|text-compare|文字比較|1|v1.213.4|待驗收|DS14、DS20、DS46、DS64、DS101、DS163、DS262、DS321、DS336、DS346、DS400、DS301～320、DS351～395、DS421～450|11 至 24 px 字級、鍵盤焦點與可讀面板高度|PR #201 · 真實程式關聯與讀屏須實機確認|
|planning-calendar-mode|日曆|2|v1.216.1|待驗收|DS14、DS15、DS16、DS17、DS18、DS19、DS20、DS25、DS26、DS27、DS33、DS38、DS43、DS45、DS50、DS54|[CA01～CA24 驗收矩陣](PLANNING_2161.md)|在 Windows 核對高縮放、鍵盤、主紀錄和跨螢幕浮窗。|
|planning-board-mode|看板|1|v1.216.1|待驗收|DS14、DS17、DS19、DS25、DS42、DS43、DS44、DS50|[CA01～CA24 驗收矩陣](PLANNING_2161.md)|核對原生拖曳、鍵盤移動及由卡片新增提醒。|
|logs|查看紀錄|1|v1.221.1|待驗收|DS15、DS16、DS17、DS20、DS45、DS58、DS59、DS65|[文字及浮動工具 v1.221.1](TEXT_DESKTOP_2211.md) · PR #201 · [FS01～FS20 驗收矩陣](SEARCH_2153.md)|Windows 以隔離資料驗收。UX91～UX99 分開便條、詳情固定與視窗置頂圖示。|
|snippets|常用文字片段|1|v1.221.1|待驗收|DS01～DS300、DS321、DS336、DS346、DS400、DS301～320、DS12、DS13、DS14、DS15、DS18、DS43、DS45、DS55、DS56、DS64、DS65、DS131、DS151、DS153、DS158|[文字及浮動工具 v1.221.1](TEXT_DESKTOP_2211.md) · PR #201|Windows 以隔離資料驗收。UX01～UX18 片段新增選項、工具分組及參數對話框。|
|prompt-builder|提示詞產生器|2|v1.221.1|待驗收|DS15、DS37、DS55、DS65、DS08、DS14、DS16、DS19、DS20、DS26、DS28、DS38、DS48、DS50、DS54、DS56、DS59、DS64、DS67|[文字及浮動工具 v1.221.1](TEXT_DESKTOP_2211.md) · PR #201|Windows 以隔離資料驗收。UX19～UX35 任務優先，兩欄固定導覽、窄幅預覽與匯出選單。|
|info|關於與更新紀錄|3|v1.219.0|待驗收|DS20、DS38、DS39、DS15、DS19、DS21、DS25、DS28、DS50、DS64、DS67|[工作首頁及功能導覽 v1.219.0](HOME_2190.md) · PR #201|Windows 高縮放核對歷史查閱、指南列印、讀屏與焦點返回。|
|repair|批次修復路徑|1|v1.218.1|待驗收|DS14、DS18、DS19、DS21、DS25、DS34、DS46、DS49、DS50、DS55、DS59、DS60、DS65|[設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|驗證 Windows 原生確認、網路位置與無法連線的來源。|
|rules|檔案整理規則|1|v1.218.1|待驗收|DS14、DS17、DS18、DS19、DS21、DS24、DS25、DS34、DS38、DS40、DS43、DS45、DS46、DS49、DS50、DS55、DS59、DS60、DS65|[設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|核對 Everything、舊釘選及跨視窗導覽，交接仍須二次確認。|
|settings-tab-home|設定 ／ 首頁|2|v1.219.0|待驗收|DS55、DS60、DS65、DS14、DS18、DS21、DS49、DS131、DS142、DS151、DS153、DS158、DS39、DS56、DS59、DS64、DS66|[工作首頁及功能導覽 v1.219.0](HOME_2190.md) · PR #201|Windows 使用舊版快照測試取消、復原、重開及快捷導覽獨立性。|
|settings-tab-appearance|設定 ／ 外觀與版面|2|v1.218.1|待驗收|DS08、DS54、DS65、DS14、DS18、DS21、DS49、DS55、DS60、DS131、DS142、DS151、DS153、DS158|[設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|切換主題後還原單一視窗尺寸。|
|settings-tab-workspace|設定 ／ 檔案工具|2|v1.218.1|待驗收|DS55、DS60、DS65、DS14、DS18、DS21、DS49、DS131、DS142、DS151、DS153、DS158|[設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|以原偏好重啟 Windows，驗證設定匯入及不同螢幕的面板寬度。|
|settings-tab-text-compare|設定 ／ 文字比較|2|v1.218.1|待驗收|DS47、DS55、DS56、DS14、DS18、DS21、DS49、DS60、DS65、DS131、DS142、DS151、DS153、DS158|[設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|最小寬度與分隔比例的邊界值。|
|settings-tab-favorites|設定 ／ 收藏與標籤|2|v1.218.1|待驗收|DS55、DS60、DS65、DS14、DS18、DS21、DS49、DS131、DS142、DS151、DS153、DS158|[設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|重開收藏後核對檢視偏好。|
|settings-tab-notes|設定 ／ 資料工作區|2|v1.218.1|待驗收|DS09、DS17、DS65、DS14、DS18、DS21、DS49、DS55、DS60、DS131、DS142、DS151、DS153、DS158|[設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|更改主表後確認明細偏好保持。|
|settings-tab-planning|設定 ／ 日曆與紀錄|2|v1.218.1|待驗收|DS18、DS33、DS54、DS55、DS60、DS65、DS14、DS21、DS49、DS131、DS142、DS151、DS153、DS158|[設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|以既有設定檔重啟並核對指定範圍和數量模式。|
|settings-tab-sharing|設定 ／ 匯入與共享|1|v1.218.1|待驗收|DS36、DS56、DS59、DS14、DS18、DS21、DS49、DS55、DS60、DS65、DS131、DS142、DS151、DS153、DS158|[設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|離線或權限不足時停用寫入。|
|settings-tab-reminders|設定 ／ 提醒排程|2|v1.218.1|待驗收|DS10、DS19、DS20、DS31、DS32、DS33、DS38、DS52、DS55、DS56、DS58、DS59、DS60、DS64、DS65、DS14、DS18、DS21、DS49、DS131、DS142、DS151、DS153、DS158|[設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|以 Windows 實測通知權限、輸入法、跨日循環及強提醒焦點。|
|settings-tab-search|設定 ／ 搜尋|2|v1.218.1|待驗收|DS55、DS60、DS65、DS14、DS18、DS21、DS49、DS131、DS142、DS151、DS153、DS158|[設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|只更新日期快捷，表格預設不變。|
|settings-tab-floating|設定 ／ 浮動工具|2|v1.221.1|待驗收|DS19、DS54、DS65、DS14、DS18、DS21、DS49、DS55、DS60、DS131、DS142、DS151、DS153、DS158、DS31、DS32、DS35、DS56、DS59|[文字及浮動工具 v1.221.1](TEXT_DESKTOP_2211.md) · PR #201|Windows 以隔離資料驗收。UX101～UX125 工具列顯示方式及自訂快捷動作。|
|settings-tab-stickers|設定 ／ 桌面便條|2|v1.221.1|待驗收|DS55、DS60、DS65、DS14、DS18、DS21、DS49、DS131、DS142、DS151、DS153、DS158、DS19、DS31、DS32、DS35、DS56、DS59|[文字及浮動工具 v1.221.1](TEXT_DESKTOP_2211.md) · PR #201|Windows 以隔離資料驗收。UX73～UX90 圓角比較、標題位置與字數設定。|
|settings-tab-snippets|設定 ／ 常用文字片段|2|v1.220.0|待驗收|DS55、DS60、DS65、DS14、DS18、DS21、DS49、DS131、DS142、DS151、DS153、DS158、DS08、DS31、DS32、DS35、DS56、DS59|[文字工具及範本管理 v1.220.0](TEXT_TOOLS_2200.md) · PR #201|以舊版快照核對分類記憶、切換主題、取消及套用。|
|settings-tab-shortcuts|設定 ／ 快捷鍵|2|v1.218.1|待驗收|DS10、DS56、DS64、DS14、DS18、DS21、DS49、DS55、DS60、DS65、DS131、DS142、DS151、DS153、DS158|[設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|設定衝突後取消，舊鍵仍可用。|
|settings-tab-prompt-builder|設定 ／ 提示詞產生器|2|v1.220.0|待驗收|DS55、DS60、DS65、DS14、DS18、DS21、DS49、DS131、DS142、DS151、DS153、DS158、DS30、DS53、DS54、DS64|[文字工具及範本管理 v1.220.0](TEXT_TOOLS_2200.md) · PR #201|核對 Windows 全域快捷鍵衝突、啟動及位置記憶。|
|settings-tab-draft|設定 ／ 草稿筆記|2|v1.218.1|待驗收|DS55、DS60、DS65、DS14、DS18、DS21、DS49、DS131、DS142、DS151、DS153、DS158|[設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|重開確認未丟失草稿。|
|settings-tab-system|設定 ／ 啟動與系統|2|v1.218.1|待驗收|DS55、DS60、DS65、DS14、DS18、DS21、DS49、DS131、DS142、DS151、DS153、DS158|[設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|更換啟動頁後重開確認。|
|settings-tab-data|設定 ／ 資料與備份|1|v1.218.1|待驗收|DS36、DS59、DS65、DS14、DS18、DS21、DS49、DS55、DS60、DS56、DS131、DS142、DS151、DS153、DS158|[設定中心一致性及設定生效 v1.218.1](SETTINGS_2181.md) · PR #201|隔離副本測無效備份及取消。|
|draft-notes.html|草稿筆記|3|v1.221.1|待驗收|DS14、DS20、DS24、DS40、DS43、DS48、DS60、DS101～150、DS438、DS449|[文字及浮動工具 v1.221.1](TEXT_DESKTOP_2211.md) · PR #201 · [切換驗收](DRAFT_2146.md) · [草稿驗收](DRAFT_2145.md) · DN01～DN60、UI16、550 情境、首幀、版本說明及畫布輸出 · [檔案工具 v1.217.1](FILE_TOOLS_2171.md) FT33～FT36|Windows 以隔離資料驗收。UX91～UX93 實心圖釘及取消釘選提示。|
|floating-capture.html|浮動快捷表單|3|v1.221.1|待驗收|DS31、DS55、DS56、DS08、DS19、DS28、DS35、DS36、DS48、DS54、DS59、DS65|[文字及浮動工具 v1.221.1](TEXT_DESKTOP_2211.md) · PR #201|Windows 以隔離資料驗收。UX62～UX72 快捷表單共用尺寸握把，保留預覽及寫入界線。 複核不同 DPI 下的拖曳、方向鍵步幅及反向還原。|
|floating-search.html|浮動搜尋|3|v1.215.3|待驗收|DS15、DS16、DS19、DS45、DS50、DS54、DS64、DS65|[FS01～FS20 驗收矩陣](SEARCH_2153.md)|實機驗收跨螢幕、Windows 高對比、輸入法及檔案操作。|
|floating-tool-panel.html|獨立工具面板|3|v1.221.1|待驗收|DS12、DS19、DS65、DS14、DS16、DS20、DS28、DS45、DS50、DS54、DS55、DS56、DS64|[文字及浮動工具 v1.221.1](TEXT_DESKTOP_2211.md) · PR #201|Windows 以隔離資料驗收。UX36～UX61 收藏、草稿、剪貼簿清單及共用握把。 複核不同 DPI 下的拖曳、方向鍵步幅及反向還原。|
|floating.html|浮動工具列|3|v1.221.1|待驗收|DS07、DS24、DS30、DS08、DS10、DS45、DS50、DS54、DS55、DS56、DS64、DS65|[文字及浮動工具 v1.221.1](TEXT_DESKTOP_2211.md) · PR #201|Windows 以隔離資料驗收。UX101～UX115 自動收納、可搜尋的全部工具及水平捲動。|
|log-sticker.html|桌面便條|3|v1.221.1|待驗收|DS20、DS36、DS65、DS08、DS28、DS50、DS55、DS56、DS64|[文字及浮動工具 v1.221.1](TEXT_DESKTOP_2211.md) · PR #201|Windows 以隔離資料驗收。UX73～UX90 標題、圓角與動態資訊，衝突可保留正文副本。 複核不同 DPI 下的拖曳、方向鍵步幅及反向還原。|
|reminder-attention.html|到期強提醒|3|v1.216.0|待驗收|DS26、DS33、DS59、DS64|[日曆及看板驗收矩陣](PLANNING_2160.md)|核對 Windows 工作列閃爍、提示音、重播與原生焦點。|
|snippet-capture.html|快速新增片段|3|v1.220.0|待驗收|DS31、DS35、DS56、DS08、DS19、DS51、DS52、DS59、DS64|[文字工具及範本管理 v1.220.0](TEXT_TOOLS_2200.md) · PR #201|Windows 以輸入法、瀏覽器及快捷鍵確認上限、取消和錯誤重試。|
|snippet-picker.html|外部片段選取|3|v1.220.0|待驗收|DS15、DS37、DS64、DS08、DS16、DS19、DS20、DS26、DS27、DS38、DS43、DS50、DS56、DS65|[文字工具及範本管理 v1.220.0](TEXT_TOOLS_2200.md) · PR #201|Windows 切換目標、逾時、複製備援、鍵盤和多螢幕驗收。|
|tool-overlay.html|工具浮層|3|v1.221.1|待驗收|DS19、DS20、DS26、DS33、DS45、DS50、DS54、DS65、DS08、DS55、DS56|[文字及浮動工具 v1.221.1](TEXT_DESKTOP_2211.md) · PR #201|Windows 以隔離資料驗收。UX62～UX72、UX94～UX100 固定與置頂分開，保護收合前尺寸。 複核不同 DPI 下的拖曳、方向鍵步幅及反向還原。|
|tool/parameters|參數範本|2|v1.221.1|待驗收|DS31、DS35、DS56、DS19、DS32、DS33、DS37、DS38、DS48、DS59、DS64|[文字及浮動工具 v1.221.1](TEXT_DESKTOP_2211.md) · PR #201|Windows 以隔離資料驗收。UX01～UX08 保留各範本輸入與選取紀錄，舊預覽失效。|
|tool/ocr|文字辨識|2|—|待遷移|DS36、DS58、DS60|入口 · 舊基準|空圖、讀取失敗、完成後複製。|
|tool/conditions|條件與衝突|2|—|待遷移|DS28、DS34、DS59|入口 · 舊基準|兩條規則命中同一檔，取消後保留原設定。|
|tool/preview|整理預覽|2|—|待遷移|DS43、DS46、DS49、DS59|入口 · 舊基準|同名、略過及無變更各一筆。|
|tool/backup|備份入口|2|v1.218.0|待驗收|DS36、DS58、DS59、DS14、DS18、DS21、DS49、DS55、DS60、DS65、DS56|[設定中心及資料管理 v1.218.0](SETTINGS_2180.md) · PR #201|在隔離資料取消還原，確認檔案不變。|

## 驗收依據

- [收藏基準提交](https://github.com/bensoncworkmail-maker/Bulk-File-Studio/commit/1a6d27228961732b63df15ad2d0c152a7e3d5cc6) · [離屏量測摘錄](favorites-2083-evidence.json) · [驗收矩陣](UI_ACCEPTANCE_CHECKLIST.md)
- 2026-12-22 的 31 組 Linux 對照使用調整後的 HTML 參考畫面。分頁 19／49 為模擬標籤，沒有驗證真實筆數。Windows DPI、原生檔案操作與正式升級仍未驗收。
- 更新時登記實作提交或可追溯 PR，記錄負責人、測試環境及證據。修改此表後同步更新差距報告內的進度資料。
