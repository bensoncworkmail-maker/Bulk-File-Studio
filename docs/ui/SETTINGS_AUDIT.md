# 設定中心盤點與分類

2026-12-31 HKT · [Draft PR #202](https://github.com/bensoncworkmail-maker/Bulk-File-Studio/pull/202) · v1.222.3 開發版 · DS 方案 B

[設定值、選項與還原範圍](SETTINGS_VALUES.md)逐鍵列出主視窗與桌面端的預設值、歸屬、數值範圍及複合結構。盤點依據為程式碼與隔離測試資料，未讀取使用者電腦上的正式資料。

## 如何找設定

在設定中心按 Ctrl+F，可用欄位名稱、功能、分頁或設定鍵搜尋。例如輸入「草稿 字數」、`draftBodyLimit`、「收藏 側欄 順序」或「Everything 單位」。結果顯示實際分頁名稱。上下鍵選擇、Enter 定位、Esc 關閉。定位只移動焦點，不執行按鈕。中文輸入法選字期間保留 Enter 與方向鍵。

按「與預設值不同」可查看直接綁定欄位的目前值和預設值，再依關鍵字或目前分類縮小範圍。比較讀取已套用的值。標籤與查詢只顯示是否已指定。專用表單、個別工具內的版面記憶和待套用草稿不列入數字。搜尋內容不儲存。

|群組|分類|常用設定與操作|
|---|---|---|
|一般|外觀與版面、首頁、啟動與系統|三種工具介面、字級、密度、導覽、首頁排列、開機啟動、右鍵與 Everything 本機連線|
|工作區與搜尋|資料工作區、收藏與標籤、搜尋|卡片大小與內容、紀錄總覽、收藏快速面板、Everything 追蹤顯示、全域與浮動搜尋|
|檔案與比較|檔案工具、文字比較|ZIP、重新命名、檔案比較版面、文字差異與編輯尺寸|
|快捷鍵與桌面|快捷鍵、浮動工具、桌面便條|全域及收藏按鍵、專注模式、工具列、快捷動作、釘選與便條管理|
|日曆與提醒|日曆與紀錄、提醒排程|日曆範圍、紀錄瀏覽、提醒方式與間隔|
|文字工具|常用文字片段、草稿筆記、提示詞產生器|片段選單、字數上限、附件、快捷面板|
|資料管理|匯入與共享、資料與備份|接收模式、授權、備份、診斷、設定匯出及還原|

原有 18 個分類、55 個分頁的索引、舊路由、工具列與原生選單入口保留。原本收合「工作區與檔案」時，拆分後兩個群組繼承收合狀態，下一次操作起可各自設定。未變更資料工作區凍結基準。

## 發現與處理

|優先度|原有風險|本次處理與確認方法|
|---|---|---|
|P1|還原浮動工具會覆寫已存的動作與收藏面板。還原全部也可能清除搜尋快捷、檔案比較範本及停用定時備份|五項分別勾選，預設保留。取消後重開會清空勾選。收藏快捷鍵仍只可獨立還原。含待套用內容時提供提醒|
|P1|清空數字可能被轉成 0，草稿因此變成不設上限。卡片 1～119 也可能被悄悄改成 120|無效、空白、小數或超出範圍時還原原值並提示。明確輸入的 0 仍可表示不限字數或卡片自動高度|
|P1|部分工具讀取到合法 JSON 的錯誤資料類型時，可能在存取集合或屬性時中斷|檢查版面物件及指定集合形狀，只捨棄無效欄位。讀取函式不寫入。此檢查不修復損壞的文件或工作內容|
|P2|ZIP 版面歸在外觀、檔案比較歸在文字比較、Everything 選取歸在檔案工具，重設範圍偏離實際用途|前兩項歸檔案工具，追蹤選取歸收藏與標籤。工具介面歸外觀，浮動工具與便條同步同一值|
|P2|工具列選項藏在快捷動作中。卡片大小及紀錄按鈕混入工作區版面|間距、更多按鈕和寬度不足的行為集中於「工具列」。卡片大小移至「卡片顯示」，紀錄按鈕及預覽行數移至「顯示項目」|
|P2|舊搜尋最多顯示 60 項，未包在 span 的勾選說明可能無法命中。輸入法候選按鍵可能誤跳頁|搜尋所有符合項目，原始名稱及完整設定鍵優先。從相關設定直達收藏面板、追蹤顯示及本機搜尋|
|P3|各工具有獨立版面及暫存資料，部分寫入失敗時缺少一致的提示|下表記錄擁有者。後續可統一寫入失敗提示，維持資料、授權與偏好各自的備份邊界|

## 儲存、匯出與重設界線

主視窗使用 `brs-settings-v1`，桌面工具使用 `desktop-state.json` 的 `settings`。主視窗 158 鍵、桌面 102 鍵，9 鍵雙端同步，共 251 個不同的鍵。197 個欄位直接綁定，其中 193 個可搜尋。`notesSidebarMode`、`notesSidebarCompact`、`notesSidebarShowDetails`、`notesSidebarSections` 用於舊版相容。其餘 54 鍵由專用表單、個別工具或檢視記憶管理。

「匯出設定 JSON」包含兩個主要設定物件、收藏快捷鍵、使用中命名規則及範本，可能含自訂路徑。操作前如要保留工作內容，另用資料備份及各工具的匯出功能。[匯出結構](../../src/settings-export.js)及[完整備份](../../src/profile-service.js)各有範圍。下列獨立儲存項目不計入 251 鍵。一般還原不會清空所有本機儲存空間。

|範圍|儲存鍵或檔案|管理及保留方式|
|---|---|---|
|設定中心、主題|`bfs-settings-layout-v1`、`brs-theme`、`brs-font-size`|側欄 224～360 px、折疊、上次分頁與摘要顯示隨外觀還原。後兩項為舊值相容|
|檔案及命名|`bfs-file-tools-layout-v1`、`bfs-file-group-mode`、`bfs-file-collapsed-groups`、`brs-rules-v1`、`brs-presets-v1`|檔案工具還原密度與固定面板，保留工作來源。記住規則與命名範本各自管理|
|收藏與追蹤|`bfs.favorites.layout.208`、`bfs.tracking.layout.209`、`bfs-everything-folders-v1`、`bfs-shortcuts-v1`|各頁記住分類、釘選與版面。自訂按鍵有獨立還原。收藏資料與程式授權分開|
|快速面板|`floatingQuickActions` 內的動作 ID、`favoritePanel` 和標籤清單|預設點擊、側欄 222 px，允許 140～360 px。面板偏好與順序按動作保存，沿用原有開啟權限|
|資料工作區與草稿|`draft-view-214`、`bfs-tag-library`、`bfs-tag-refs-2144`、`draft-notes.json`、`workspace.sqlite`|個別表格版面優先。編輯手勢、標籤、正文與附件由原工具管理。一般重設不刪除正文|
|搜尋與日曆|`bfs-search-layout-v1`、`bfs-floating-search-layout-v1`、`bfs-record-layout-v1`、`bfs-record-mini-layout-v1`、`bfs-planning-layout-v1`|各自保存欄寬、檢視等。日期及表格快捷在搜尋頁另行套用|
|ZIP|`bfs.zip.workspace.1`、`bfs.zip.activity.1`|[ZIP 專用偏好](../../src/zip-preferences.js)管理工作、篩選、側欄及活動。工作資料不納入一般重設|
|比較與預覽|`bfs.compare.layout.213`、`bfs-compare-settings-undo-v1`、`bfs-text-workspace-212`、`bfs-text-compare-sources-v1`、`bfs.smart.preview.1`|版面、工作、來源記憶、撤回與預覽各自保留。比較範本在 `compareWorkspace.profiles`|
|文字工具|`bfs.snippets.layout.211`、`bfs-last-snippet-id`、`bfs.prompt.sidebar`、`prompt-builder.json`|片段與提示詞的偏好和內容分開處理。原有 `development-prompt-builder.draft.v1` 與 `development-prompt-builder.templates.v1` 沿用舊讀取流程|
|桌面視窗|`desktop-state.json` 的 `windows`、`logFilters`、`snippetPickerGroups`、`stickerLayout`|實際位置、紀錄篩選、片段展開和桌面排列獨立保存。重設預設尺寸不等同清空已記住的位置|
|連線與授權|`everything-config.json`、`workspace-share.json`、Windows 登入及右鍵登記|Everything 初始停用且未指定程式。分享初始停用、間隔 5 分鐘、自動發佈關閉。既有授權與路徑驗證保留|
|日常工作與說明|`workspace-tools.json`、`productivity.json`、`workflow-state.json`、`record-reminders.json`、`bfs-guide-checklist-v1`|資料、工作流程、提醒及指南進度由各功能擁有。備份排程間隔與已存在的備份檔分開處理|

## 驗收

|項目|實測範圍與結果|
|---|---|
|預設值與欄位|`node build/settings-audit.js` 比對歸屬、型別、預設值、選項、上下限、雙端同步及 471 組測試值。變更設定後可用 `node build/settings-audit.js --write` 更新清單|
|儲存與重新載入|在 DOM 測試逐一改動 197 個欄位並重讀序列化值。動態標籤、追蹤及 OS 快捷鍵使用測試替身|
|Linux Electron 45.1.0|100%、125%、150% 各 46 項，涵蓋三種主題及密度組合、18 個分類、55 個分頁、搜尋定位、中文輸入、分頁記憶、三種工具介面、保護選項、備份預覽與窄窗。未發現分頁水平溢出或渲染錯誤|
|隔離重啟|兩次啟動同一暫存設定檔，讀回主題、卡片高度、收藏檢視、草稿上限、工具介面及工具列寬度，確認 292 px 側欄、原有收合、分頁記憶。混入錯誤版面型別後逐頁開啟收藏、追蹤、片段、檔案比較、文字比較與 ZIP，確認原有收藏密度仍保留|
|Windows|自動化入口 `node build/run-settings-ci.js` 已接入 Windows Electron 流程。仍須在隔離副本人工驗證真實快捷鍵衝突、系統整合、不同 DPI 跨螢幕與輸入法候選視窗。此輪未對正式資料執行還原|

本次不更改資料格式版本與系統授權。回退前備份偏好及資料，可切回 `d8cfe04`。舊版不提供本次新增的勾選保護，回退後應避免直接還原含個人範本的分類。
