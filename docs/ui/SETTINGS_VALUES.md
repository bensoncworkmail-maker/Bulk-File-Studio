# 設定值與還原範圍

由 `node build/settings-audit.js --write` 依程式預設值及介面產生。這份清單不含使用者的實際設定。詳見[盤點說明與驗收](SETTINGS_AUDIT.md)。

共 7 組、18 個分類、55 個分頁。主視窗 158 鍵、桌面端 102 鍵，扣除 9 個同步鍵後共 251 鍵。

主窗存於 `brs-settings-v1`，桌面存於 `desktop-state.json` 的 `settings`，同步鍵由主視窗同步到桌面端。表中選項採儲存格式。字串數值保留引號。還原欄適用於分類或全部還原，須勾選的項目預設保留。

## 一般

### 外觀與版面（13）

|位置與用途|設定鍵|儲存|預設值|選項或範圍|還原|
|---|---|---|---|---|---|
|視窗版面 ／ 啟用首頁區塊與檔案側欄的拖曳版面編輯|`layoutEditing`|主窗|`false`|開關|隨分類|
|視窗版面 ／ 檔案工具側欄位置|`filePanelSide`|主窗|`"source-left"`|`"source-left"`、`"rules-left"`|隨分類|
|外觀與閱讀 ／ 文字與浮動工具介面|`toolDesign`|桌面|`"improved"`|`"legacy"`、`"v2211"`、`"improved"`|隨分類|
|外觀與閱讀 ／ 外觀主題|`theme`|同步|`"dark"`|`"light"`、`"dark"`、`"graphite"`|隨分類|
|外觀與閱讀 ／ 字體大小|`fontSize`|同步|`"13"`|`"12"`、`"13"`、`"15"`、`"17"`、`"19"`|隨分類|
|外觀與閱讀 ／ 清單密度|`density`|主窗|`"compact"`|`"compact"`、`"standard"`、`"comfortable"`|隨分類|
|外觀與閱讀 ／ 顯示精簡操作提示|`showTips`|主窗|`true`|開關|隨分類|
|外觀與閱讀 ／ 在來源／改名預覽顯示路徑第二行（收藏固定分欄）|`showPaths`|主窗|`false`|開關|隨分類|
|工具視窗 ／ 分隔寬度|`toolSplitWidths`|桌面|[結構](#toolsplitwidths)|專用設定或檢視記憶|隨分類|
|獨立工具 ／ 各視窗尺寸|`toolWindowSizes`|桌面|`{}`|專用設定或檢視記憶|隨分類|
|導覽列與更多選單|`navigation`|主窗|[結構](#navigation)|專用設定或檢視記憶|隨分類|
|可調整對話框 ／ 尺寸記憶|`dialogSizes`|主窗|`{}`|專用設定或檢視記憶|隨分類|
|設定中心 ／ 上次分類|`settingsTab`|主窗|`"appearance"`|專用設定或檢視記憶|隨分類|

### 首頁（6）

|位置與用途|設定鍵|儲存|預設值|選項或範圍|還原|
|---|---|---|---|---|---|
|首頁工作台 ／ 首頁欄數|`homeColumns`|主窗|`2`|`1`、`2`、`3`|隨分類|
|首頁工作台 ／ 每個區塊最多項目|`homeItemLimit`|主窗|`5`|`5`、`10`、`20`|隨分類|
|首頁 ／ 各區塊高度|`homeWidgetHeights`|主窗|`{}`|專用設定或檢視記憶|隨分類|
|首頁 ／ 各區塊跨欄|`homeWidgetSpans`|主窗|`{}`|專用設定或檢視記憶|隨分類|
|首頁 ／ 區塊顯示與順序|`homeWidgets`|主窗|[結構](#homewidgets)|專用設定或檢視記憶|隨分類|
|首頁 ／ 快速入口|`homeQuick`|主窗|[結構](#homequick)|專用設定或檢視記憶|隨分類|

### 啟動與系統（6）

|位置與用途|設定鍵|儲存|預設值|選項或範圍|還原|
|---|---|---|---|---|---|
|啟動與系統匣 ／ 記住視窗大小、位置與最大化狀態|`rememberWindow`|桌面|`true`|開關|隨分類|
|啟動與系統匣 ／ 程式執行期間保留系統匣圖示|`trayAlwaysVisible`|桌面|`true`|開關|隨分類|
|啟動與系統匣 ／ 關閉主視窗時保留在系統匣|`closeToTray`|桌面|`false`|開關|隨分類|
|啟動與系統匣 ／ 啟動程式後隱藏至系統匣|`startHidden`|桌面|`false`|開關|隨分類|
|啟動與系統匣 ／ 啟動時開啟|`startPage`|主窗|`"home"`|`"home"`、`"file-compare"`、`"text-compare"`、`"rename"`、`"favorites"`、`"tracking"`、`"notes"`、`"search"`、`"more"`、`"planning"`、`"logs"`|隨分類|
|Windows 右鍵收藏 ／ 右鍵收藏後立即選標籤（保留原標籤）|`explorerTagPrompt`|桌面|`true`|開關|隨分類|

## 工作區與搜尋

### 資料工作區（66）

|位置與用途|設定鍵|儲存|預設值|選項或範圍|還原|
|---|---|---|---|---|---|
|文件預覽 ／ 工作區文件開啟方式|`workspacePreviewMode`|桌面|`"inline"`|`"inline"`、`"window"`、`"system"`|隨分類|
|文件預覽 ／ 在工作區標題列顯示「選檔預覽」|`notesShowFilePreview`|主窗|`false`|開關|隨分類|
|文件預覽 ／ 在工作區標題列顯示「離線 OCR」|`notesShowOfflineOcr`|主窗|`false`|開關|隨分類|
|鍵盤操作 ／ 編輯中按 Enter 後|`notesGridEnter`|主窗|`"next"`|`"next"`、`"down"`、`"stay"`|隨分類|
|鍵盤操作 ／ Tab 儲存並移到下一格，Shift+Tab 反向|`notesGridTab`|主窗|`true`|開關|隨分類|
|鍵盤操作 ／ 移動後直接編輯下一格|`notesGridEditNext`|主窗|`false`|開關|隨分類|
|鍵盤操作 ／ 選取工作區紀錄後按 Delete 開啟刪除確認|`notesDeleteKey`|主窗|`true`|開關|隨分類|
|工作區版面 ／ 側欄導覽方式（舊版隱藏）|`notesSidebarMode`|主窗|`"flat"`|`"flat"`、`"masters"`、`"groups"`|隨分類|
|工作區版面 ／ 精簡側欄間距與重複標題（舊版隱藏）|`notesSidebarCompact`|主窗|`true`|開關|隨分類|
|工作區版面 ／ 分類模式亦顯示明細表（平列主檔固定隱藏明細）（舊版隱藏）|`notesSidebarShowDetails`|主窗|`true`|開關|隨分類|
|工作區版面 ／ 側欄分區顯示主檔與明細表（舊版隱藏）|`notesSidebarSections`|主窗|`true`|開關|隨分類|
|工作區版面 ／ 左側表格導覽|`notesPanelView`|主窗|`"list"`|`"list"`、`"cards"`|隨分類|
|工作區版面 ／ 跨表混合搜尋檢視|`notesView`|主窗|`"list"`|`"list"`、`"cards"`、`"grid"`|隨分類|
|工作區版面 ／ 主表預設檢視|`notesMasterView`|主窗|`"list"`|`"list"`、`"cards"`、`"grid"`|隨分類|
|工作區版面 ／ 明細表預設檢視|`notesDetailView`|主窗|`"list"`|`"list"`、`"cards"`、`"grid"`|隨分類|
|工作區版面 ／ 展開主表的搜尋與操作（會記住切換）|`notesMasterToolsExpanded`|主窗|`true`|開關|隨分類|
|工作區版面 ／ 精簡工作區（摘要、目前紀錄與工具列）|`notesCompact`|主窗|`true`|開關|隨分類|
|工作區版面 ／ 預設展開檢視與日期篩選|`notesExpandFilters`|主窗|`false`|開關|隨分類|
|工作區版面 ／ 展開明細表的搜尋與操作（收合後保留摘要；會記住切換）|`notesDetailToolsExpanded`|主窗|`false`|開關|隨分類|
|工作區版面 ／ 主表側欄寬度|`notesPanelWidth`|主窗|`220`|160–480|隨分類|
|工作區版面 ／ 紀錄總覽寬度（也可拖曳總覽左緣）|`notesDetailWidth`|主窗|`400`|280–680|隨分類|
|工作區版面 ／ 工作區每頁紀錄數|`notesPageSize`|主窗|`100`|`25`、`50`、`100`、`250`|隨分類|
|工作區版面 ／ 最小列高|`notesRowHeight`|主窗|`36`|28–64|隨分類|
|卡片顯示 ／ 主表與明細卡片寬度|`notesCardWidthMode`|主窗|`"auto"`|`"auto"`、`"fixed"`、`"title"`、`"uniform"`|隨分類|
|卡片顯示 ／ 主表與明細卡片寬度（自動排列不套用，240–720 px）|`notesCardMaxWidth`|主窗|`420`|240–720|隨分類|
|卡片顯示 ／ 卡片高度（px；0 為自動）|`notesCardHeight`|主窗|`0`|0 或 120–600|隨分類|
|卡片顯示 ／ 紀錄類型（主檔／明細）|`notesCardShowType`|主窗|`true`|開關|隨分類|
|卡片顯示 ／ 自訂關聯欄位|`notesCardShowRelations`|主窗|`true`|開關|隨分類|
|卡片顯示 ／ 連結數為 0 時仍顯示|`notesCardShowEmptyLinks`|主窗|`false`|開關|隨分類|
|卡片顯示 ／ 表格脈絡|`notesCardShowContext`|主窗|`true`|開關|隨分類|
|卡片顯示 ／ 所屬主檔|`notesCardShowParent`|主窗|`true`|開關|隨分類|
|卡片顯示 ／ 筆記摘要|`notesCardShowNotes`|主窗|`true`|開關|隨分類|
|卡片顯示 ／ 分類標籤|`notesCardShowTags`|主窗|`true`|開關|隨分類|
|卡片顯示 ／ 修改日期|`notesCardShowDate`|主窗|`true`|開關|隨分類|
|卡片顯示 ／ 連結位置數量|`notesCardShowLinks`|主窗|`true`|開關|隨分類|
|卡片顯示 ／ 卡片大小|`notesCardSize`|主窗|`"medium"`|`"small"`、`"medium"`、`"large"`|隨分類|
|搜尋 ／ 輸入搜尋文字時的預設範圍|`notesSearchScope`|主窗|`"sheet"`|`"sheet"`、`"master"`、`"area"`、`"all"`、`"masters"`、`"details"`|隨分類|
|搜尋 ／ 多個關鍵字（以空格分隔）|`notesSearchMatch`|主窗|`"all"`|`"all"`、`"any"`|隨分類|
|搜尋 ／ 區分英文大小寫|`notesSearchCase`|主窗|`false`|開關|隨分類|
|搜尋 ／ 自訂欄位|`notesSearchFields`|主窗|`true`|開關|隨分類|
|搜尋 ／ 筆記|`notesSearchNotes`|主窗|`true`|開關|隨分類|
|搜尋 ／ 分類標籤|`notesSearchTags`|主窗|`true`|開關|隨分類|
|搜尋 ／ 檔案位置與收藏標籤連結|`notesSearchPaths`|主窗|`true`|開關|隨分類|
|搜尋 ／ 相關主檔內容|`notesSearchParent`|主窗|`true`|開關|隨分類|
|紀錄操作 ／ 新增紀錄時顯示建立份數（預設隱藏，每個主紀錄建立 1 筆）|`notesShowCopyCount`|主窗|`false`|開關|隨分類|
|紀錄操作 ／ 儲存新紀錄後自動開啟總覽（預設關閉）|`notesOpenAfterSave`|主窗|`false`|開關|隨分類|
|紀錄操作 ／ 清單：開啟主從明細／紀錄總覽|`notesOpenMode`|主窗|`"single"`|`"single"`、`"double"`|隨分類|
|紀錄操作 ／ 刪除主紀錄時預先勾選連同明細（仍須確認）|`notesCascadeDetails`|主窗|`false`|開關|隨分類|
|紀錄操作 ／ 開啟連結選擇器時顯示|`notesLinkMode`|主窗|`"paths"`|`"paths"`、`"tags"`|隨分類|
|顯示項目 ／ 顯示工作區的收藏標籤連結|`notesShowFavoriteTagLinks`|主窗|`false`|開關|隨分類|
|顯示項目 ／ 在紀錄總覽顯示檔案「開啟」與「定位」按鈕|`notesShowFileLinkButtons`|主窗|`true`|開關|隨分類|
|顯示項目 ／ 顯示紀錄總覽的剪貼簿操作（欄位、筆記、總覽、CSV、網址與路徑）|`notesShowDetailCopy`|主窗|`true`|開關|隨分類|
|顯示項目 ／ 另外顯示標題旁的複製圖示|`notesShowTitleCopy`|主窗|`false`|開關|隨分類|
|顯示項目 ／ 紀錄總覽筆記預覽行數（0 為完整顯示）|`notesDetailPreviewLines`|主窗|`6`|0–20|隨分類|
|顯示項目 ／ 顯示「複製與匯出」選單|`notesShowQuickBar`|主窗|`true`|開關|隨分類|
|顯示項目 ／ 顯示主從關係與未選主檔的操作說明|`notesShowContextHelp`|主窗|`true`|開關|隨分類|
|顯示項目 ／ 顯示側欄與明細分頁紀錄數量|`notesShowCounts`|主窗|`true`|開關|隨分類|
|資料工作區 ／ 收合群組|`notesCollapsedGroups`|主窗|`[]`|專用設定或檢視記憶|隨分類|
|資料工作區 ／ 展開群組|`notesExpandedGroups`|主窗|`[]`|專用設定或檢視記憶|隨分類|
|卡片設定 ／ 顯示欄位|`notesCardFields`|主窗|`{}`|專用設定或檢視記憶|隨分類|
|卡片設定 ／ 值的位置|`notesCardValuePositions`|主窗|`{}`|專用設定或檢視記憶|隨分類|
|卡片設定 ／ 欄位位置|`notesCardFieldPositions`|主窗|`{}`|專用設定或檢視記憶|隨分類|
|工作區 ／ 介面與個別表格覆寫|`notesWorkspace`|主窗|`{}`|專用設定或檢視記憶|隨分類|
|工作區 ／ 個別表格檢視|`notesTableViews`|主窗|`{}`|專用設定或檢視記憶|隨分類|
|工作區 ／ 狀態篩選|`notesStatusFilters`|主窗|`{}`|專用設定或檢視記憶|隨分類|
|工作區 ／ 長文字高度|`notesLongTextHeights`|主窗|`{}`|專用設定或檢視記憶|隨分類|

### 收藏與標籤（32）

|位置與用途|設定鍵|儲存|預設值|選項或範圍|還原|
|---|---|---|---|---|---|
|Everything 追蹤顯示 ／ 單項重新命名方式|`everythingRenameMode`|主窗|`"inline"`|`"inline"`、`"dialog"`|隨分類|
|Everything 追蹤顯示 ／ 顯示結果的複製操作欄|`everythingShowCopy`|主窗|`true`|開關|隨分類|
|Everything 追蹤顯示 ／ 檔案大小顯示單位|`everythingSizeUnit`|主窗|`"auto"`|`"auto"`、`"bytes"`、`"KB"`、`"MB"`、`"GB"`|隨分類|
|Everything 追蹤顯示 ／ 顯示 Windows 系統檔案圖示|`everythingFileIcons`|主窗|`true`|開關|隨分類|
|收藏類型與工作區 ／ 我的收藏預設分頁（停用記憶時使用）|`favoriteStartKind`|主窗|`"files"`|`"files"`、`"workspace"`、`"last"`|隨分類|
|收藏類型與工作區 ／ 重新啟動後回到上次使用的收藏分頁|`favoriteRememberLastTab`|主窗|`true`|開關|隨分類|
|收藏類型與工作區 ／ Everything 啟動時選取的追蹤搜尋|`everythingStartQuery`|主窗|`""`|依本機清單|隨分類|
|收藏類型與工作區 ／ 在工作區收藏顯示已釘選的紀錄便條|`favoriteIncludeLogPins`|主窗|`true`|開關|隨分類|
|收藏類型與工作區 ／ 新增表格收藏時，預設同步收藏整表紀錄|`favoriteTableDefaultFollow`|主窗|`false`|開關|隨分類|
|收藏類型與工作區 ／ 在工作區收藏顯示整表同步的紀錄|`favoriteShowTableRecords`|主窗|`true`|開關|隨分類|
|收藏類型與工作區 ／ 在工作區收藏清單顯示同步表格本身|`favoriteShowFollowedTables`|主窗|`true`|開關|隨分類|
|收藏類型與工作區 ／ 整表同步的紀錄繼承表格收藏標籤|`favoriteTableInheritTags`|主窗|`true`|開關|隨分類|
|收藏清單 ／ 檔案／資料夾開啟方式（收藏與浮動工具）|`favoriteOpenMode`|同步|`"double"`|`"double"`、`"single"`|隨分類|
|收藏清單 ／ 圖示模式尺寸|`favoriteIconSize`|主窗|`"medium"`|`"small"`、`"medium"`、`"large"`|隨分類|
|收藏清單 ／ 標籤面板寬度|`tagPanelWidth`|主窗|`220`|140–480|隨分類|
|收藏清單 ／ 檢視模式|`favoriteView`|主窗|`"list"`|`"list"`、`"icons"`|隨分類|
|收藏清單 ／ 收藏排序|`favoriteSort`|主窗|`"recent"`|`"recent"`、`"name"`、`"path"`、`"size"`、`"modified"`、`"type"`、`"tags"`、`"status"`|隨分類|
|收藏清單 ／ 排序方向|`favoriteDirection`|主窗|`"desc"`|`"asc"`、`"desc"`|隨分類|
|收藏清單 ／ 顯示檔案／資料夾圖示|`showFileIcons`|主窗|`true`|開關|隨分類|
|收藏標籤 ／ 排序|`tagSort`|同步|`"name"`|專用設定或檢視記憶|隨分類|
|收藏標籤 ／ 方向|`tagDirection`|同步|`"asc"`|專用設定或檢視記憶|隨分類|
|工作區收藏 ／ 各標籤排序|`workspaceFavoriteSorts`|主窗|`{}`|專用設定或檢視記憶|隨分類|
|我的收藏 ／ 上次分頁|`favoriteLastKind`|主窗|`"files"`|專用設定或檢視記憶|隨分類|
|Everything 追蹤 ／ 上次查詢|`everythingLastQuery`|主窗|`""`|專用設定或檢視記憶|隨分類|
|Everything 追蹤 ／ 標籤|`everythingSelectedTag`|主窗|`null`|專用設定或檢視記憶|隨分類|
|Everything 追蹤 ／ 側欄寬度|`everythingSidebarWidth`|主窗|`240`|專用設定或檢視記憶|隨分類|
|Everything 追蹤 ／ 顯示欄位|`everythingColumns`|主窗|[結構](#everythingcolumns)|專用設定或檢視記憶|隨分類|
|Everything 追蹤 ／ 排序|`everythingSortStates`|主窗|`{}`|專用設定或檢視記憶|隨分類|
|Everything 追蹤 ／ 選取列|`everythingSelections`|主窗|`{}`|專用設定或檢視記憶|隨分類|
|Everything 追蹤 ／ 工具展開|`everythingToolsExpanded`|主窗|`true`|專用設定或檢視記憶|隨分類|
|Everything 追蹤 ／ 欄寬|`everythingColumnWidths`|主窗|[結構](#everythingcolumnwidths)|專用設定或檢視記憶|隨分類|
|我的收藏 ／ 顯示欄位|`favoriteColumns`|主窗|[結構](#favoritecolumns)|專用設定或檢視記憶|隨分類|

### 搜尋（26）

|位置與用途|設定鍵|儲存|預設值|選項或範圍|還原|
|---|---|---|---|---|---|
|浮動搜尋 ／ 啟用浮動全域搜尋|`floatingGlobalSearch`|桌面|`true`|開關|隨分類|
|浮動搜尋 ／ 全域搜尋面板寬度|`floatingSearchWidth`|桌面|`1100`|360–1200|隨分類|
|浮動搜尋 ／ 全域搜尋面板高度|`floatingSearchHeight`|桌面|`720`|320–1200|隨分類|
|條件與日期 ／ 在主視窗成功查看結果後，自動關閉浮動搜尋|`floatingSearchCloseOnVisit`|桌面|`true`|開關|隨分類|
|條件與日期 ／ 新開啟的浮動搜尋面板預設展開進階條件（預設收合）|`floatingSearchFiltersExpanded`|桌面|`false`|開關|隨分類|
|條件與日期 ／ 記住上次的浮動搜尋條件（不儲存搜尋文字）|`floatingSearchRememberConditions`|桌面|`true`|開關|隨分類|
|搜尋來源 ／ 搜尋結果顯示開啟／所在位置按鈕|`searchFileActions`|主窗|`true`|開關|隨分類|
|搜尋來源 ／ 工作區紀錄|`searchRecords`|主窗|`true`|開關|隨分類|
|搜尋來源 ／ 檔案／資料夾位置與引用|`searchPaths`|主窗|`true`|開關|隨分類|
|搜尋來源 ／ 收藏|`searchFavorites`|主窗|`true`|開關|隨分類|
|搜尋來源 ／ 標籤|`searchTags`|主窗|`true`|開關|隨分類|
|搜尋來源 ／ 表格／欄位名稱|`searchStructure`|主窗|`true`|開關|隨分類|
|搜尋來源 ／ 儲存檢視與自訂範本|`searchTools`|主窗|`true`|開關|隨分類|
|搜尋來源 ／ 命名規則範本|`searchPresets`|主窗|`true`|開關|隨分類|
|搜尋來源 ／ 目前改名工作台清單|`searchSources`|主窗|`true`|開關|隨分類|
|關聯與比對 ／ 展開主從關聯資料|`searchIncludeRelated`|主窗|`true`|開關|隨分類|
|關聯與比對 ／ 區分英文大小寫|`searchCaseSensitive`|主窗|`false`|開關|隨分類|
|關聯與比對 ／ 未輸入文字時也顯示資料|`searchShowEmpty`|主窗|`false`|開關|隨分類|
|關聯與比對 ／ 多個關鍵字（空格分隔）|`searchMatch`|主窗|`"all"`|`"all"`、`"any"`|隨分類|
|關聯與比對 ／ 每類結果每頁筆數|`searchPageSize`|主窗|`50`|`25`、`50`、`100`、`200`|隨分類|
|關聯與比對 ／ 紀錄摘要字數|`searchSnippetLength`|主窗|`180`|80–400|隨分類|
|搜尋 ／ 顯示範圍與自訂來源|`searchDisplay`|桌面|[結構](#searchdisplay)|專用設定或檢視記憶|隨分類|
|全域搜尋 ／ 預設條件|`globalSearchCriteria`|桌面|[結構](#globalsearchcriteria)|專用設定或檢視記憶|隨分類|
|浮動搜尋 ／ 日期快捷|`floatingSearchDatePresets`|桌面|[結構](#floatingsearchdatepresets)|專用設定或檢視記憶|須勾選|
|浮動搜尋 ／ 上次狀態|`floatingSearchLastState`|桌面|`null`|專用設定或檢視記憶|隨分類|
|浮動搜尋 ／ 表格快捷|`floatingSearchTablePresets`|桌面|[結構](#floatingsearchtablepresets)|專用設定或檢視記憶|須勾選|

## 檔案與比較

### 檔案工具（20）

|位置與用途|設定鍵|儲存|預設值|選項或範圍|還原|
|---|---|---|---|---|---|
|ZIP 工具 ／ 開啟時的模式|`zipStartMode`|主窗|`"compare"`|`"compare"`、`"normal"`、`"create"`|隨分類|
|ZIP 工具 ／ 預設解壓方式|`zipDefaultExtractMode`|主窗|`"direct"`|`"direct"`、`"folder"`、`"flat"`|隨分類|
|ZIP 工具 ／ 記住一般解壓最後使用的方式|`zipRememberExtractMode`|主窗|`true`|開關|隨分類|
|ZIP 工具 ／ 解壓後詢問是否回收已完成的 ZIP|`zipAskRecycle`|主窗|`false`|開關|隨分類|
|改名校驗 ／ 重新命名校驗模式|`renameVerification`|桌面|`"fast"`|`"fast"`、`"full"`|隨分類|
|工作區與清單 ／ 每頁顯示筆數（來源、預覽與收藏共用）|`pageSize`|主窗|`100`|`100`、`250`、`500`|隨分類|
|工作區與清單 ／ 來源面板寬度|`sourcePanelWidth`|主窗|`220`|160–480|隨分類|
|工作區與清單 ／ 命名規則面板寬度|`rulesWidth`|主窗|`"420"`|280–720|隨分類|
|工作區與清單 ／ 顯示來源清單面板|`showSource`|主窗|`false`|開關|隨分類|
|工作區與清單 ／ 顯示命名規則面板|`showRules`|主窗|`true`|開關|隨分類|
|重新命名 ／ 加入資料夾時預設包含子資料夾檔案|`recursiveDefault`|主窗|`false`|開關|隨分類|
|重新命名 ／ 重開程式後保留上次命名規則|`rememberRules`|主窗|`true`|開關|隨分類|
|重新命名 ／ 完成改名／復原後重設命名規則|`resetRulesAfterRename`|主窗|`true`|開關|隨分類|
|重新命名 ／ 預設編號排序（下次重設規則時使用）|`defaultSortBy`|主窗|`"path"`|`"path"`、`"name"`、`"modified"`|隨分類|
|重新命名 ／ 預設排序方向|`defaultSortDirection`|主窗|`"asc"`|`"asc"`、`"desc"`|隨分類|
|檔案比較 ／ 版面及路徑配對範本|`compareWorkspace`|主窗|[結構](#compareworkspace)|專用設定或檢視記憶|範本須勾選|
|ZIP 一般解壓 ／ 追蹤搜尋|`zipBatchTrackingId`|主窗|`""`|專用設定或檢視記憶|隨分類|
|ZIP 一般解壓 ／ 來源勾選|`zipBatchSelections`|主窗|`{}`|專用設定或檢視記憶|隨分類|
|ZIP 一般解壓 ／ 來源排序|`zipBatchSourceSort`|主窗|[結構](#zipbatchsourcesort)|專用設定或檢視記憶|隨分類|
|ZIP 更新 ／ 檢視及排序|`zipUpdateView`|主窗|[結構](#zipupdateview)|專用設定或檢視記憶|隨分類|

### 文字比較（1）

|位置與用途|設定鍵|儲存|預設值|選項或範圍|還原|
|---|---|---|---|---|---|
|文字比較 ／ 結果顯示、來源與文字框|`textCompareView`|主窗|[結構](#textcompareview)|專用設定或檢視記憶|隨分類|

## 快捷鍵與桌面

### 快捷鍵（12）

|位置與用途|設定鍵|儲存|預設值|選項或範圍|還原|
|---|---|---|---|---|---|
|全部快捷鍵 ／ 啟用專注模式|`focusMode`|桌面|`false`|開關|隨分類|
|全域功能快捷鍵 ／ 開啟片段外部選擇窗（全域快捷鍵）|`snippetsShortcut`|桌面|`""`|全域快捷鍵|隨分類|
|全域功能快捷鍵 ／ 新增常用文字片段（全域快捷鍵）|`snippetNewShortcut`|桌面|`""`|全域快捷鍵|隨分類|
|全域功能快捷鍵 ／ 開啟小月曆（全域快捷鍵）|`calendarShortcut`|桌面|`""`|全域快捷鍵|隨分類|
|全域功能快捷鍵 ／ 開啟浮動搜尋面板的全域快捷鍵（預設停用）|`searchShortcut`|桌面|`""`|全域快捷鍵|隨分類|
|全域功能快捷鍵 ／ 啟用／關閉專注模式（全域快捷鍵）|`focusShortcut`|桌面|`"CommandOrControl+Alt+Shift+F"`|全域快捷鍵|隨分類|
|全域功能快捷鍵 ／ 開啟草稿筆記（程式執行期間）|`draftShortcut`|桌面|`"CommandOrControl+Alt+D"`|全域快捷鍵|隨分類|
|全域功能快捷鍵 ／ 浮動工具替代快捷鍵（預設停用）|`collapseShortcut`|桌面|`""`|全域快捷鍵|隨分類|
|全域功能快捷鍵 ／ 快速叫回主視窗（程式執行期間）|`mainShortcut`|桌面|`"CommandOrControl+Alt+S"`|全域快捷鍵|隨分類|
|全域功能快捷鍵 ／ 顯示／隱藏浮動工具（程式執行期間）|`floatingShortcut`|桌面|`"CommandOrControl+Alt+B"`|全域快捷鍵|隨分類|
|收藏快捷鍵 ／ 自訂按鍵|`favoriteShortcuts`|桌面|`null`|專用設定或檢視記憶|獨立還原|
|專注模式 ／ 快捷鍵清單|`focusShortcutIds`|桌面|`[]`|專用設定或檢視記憶|隨分類|

### 浮動工具（23）

|位置與用途|設定鍵|儲存|預設值|選項或範圍|還原|
|---|---|---|---|---|---|
|工具列 ／ 工具列寬度模式（改善版）|`floatingWidthMode`|桌面|`"auto"`|`"auto"`、`"fixed"`|隨分類|
|工具列 ／ 更多按鈕（改善版）|`floatingMoreMode`|桌面|`"smart"`|`"smart"`、`"always"`、`"hidden"`|隨分類|
|工具列 ／ 按鈕間距（改善版）|`floatingSpacing`|桌面|`"normal"`|`"normal"`、`"compact"`|隨分類|
|工具列 ／ 工具列寬度不足時|`floatingToolbarOverflow`|桌面|`"fit"`|`"fit"`、`"scroll"`|隨分類|
|工具列 ／ 拖到螢幕頂端後自動收合，移入頂端可展開|`floatingTopAutoHide`|桌面|`false`|開關|隨分類|
|工具列 ／ 顯示專注模式按鈕|`floatingShowFocusButton`|桌面|`true`|開關|隨分類|
|工具列 ／ 工具列寬度（80–800 px）|`floatingCollapsedWidth`|桌面|`560`|80–800|隨分類|
|視窗行為 ／ 主視窗隱藏至系統匣時，保留已置頂的浮動工具|`floatingKeepPinnedOnTray`|桌面|`true`|開關|隨分類|
|視窗行為 ／ 不透明度|`floatingOpacity`|桌面|`100`|40–100（步長 5）|隨分類|
|視窗行為 ／ 取得焦點時使用 100% 不透明度|`floatingOpaqueOnFocus`|桌面|`true`|開關|隨分類|
|視窗行為 ／ 保持置頂|`floatingOnTop`|桌面|`true`|開關|隨分類|
|視窗行為 ／ 啟動程式時顯示浮動工具|`floatingStartup`|桌面|`false`|開關|隨分類|
|快捷動作 ／ 快捷表單連續新增時，預設保留欄位與標籤（名稱與筆記清空）|`floatingCaptureKeepValues`|桌面|`true`|開關|隨分類|
|快捷動作 ／ 新增與匯入快捷動作的開啟位置|`floatingQuickMode`|桌面|`"popup"`|`"popup"`、`"main"`|隨分類|
|快捷動作 ／ 快捷動作轉到主視窗後，保留浮動工具（已置頂時一律保留）|`floatingKeepAfterQuick`|桌面|`true`|開關|隨分類|
|快捷動作 ／ 顯示自訂快捷按鈕|`floatingShowQuickActions`|桌面|`true`|開關|隨分類|
|拖放 ／ 拖放檔案／資料夾的用途|`floatingDropMode`|桌面|`"favorites"`|`"favorites"`、`"import"`、`"records"`、`"ask"`|隨分類|
|拖放 ／ 拖放收藏標籤|`floatingDropTag`|桌面|`""`|依本機清單|隨分類|
|獨立視窗 ／ 重新啟動時恢復上次顯示的獨立工具視窗|`floatingRestorePanels`|桌面|`false`|開關|隨分類|
|浮動工具 ／ 排列與置頂|`floatingToolLayout`|桌面|[結構](#floatingtoollayout)|專用設定或檢視記憶|隨分類|
|浮動紀錄 ／ 置頂|`floatingLogsPinned`|桌面|`false`|專用設定或檢視記憶|隨分類|
|浮動工具 ／ 拖放目標動作|`floatingDropActionId`|桌面|`""`|專用設定或檢視記憶|隨分類|
|快捷動作、收藏快速面板與標籤順序|`floatingQuickActions`|桌面|[結構](#floatingquickactions)|專用設定或檢視記憶|須勾選|

### 桌面便條（1）

|位置與用途|設定鍵|儲存|預設值|選項或範圍|還原|
|---|---|---|---|---|---|
|桌面便條 ／ 外觀、釘選來源與附件|`desktopStickers`|桌面|[結構](#desktopstickers)|專用設定或檢視記憶|隨分類|

## 日曆與提醒

### 日曆與紀錄（9）

|位置與用途|設定鍵|儲存|預設值|選項或範圍|還原|
|---|---|---|---|---|---|
|日曆／看板 ／ 顯示日期格行程數量|`calendarShowCount`|桌面|`true`|開關|隨分類|
|日曆／看板 ／ 每週起始日|`calendarWeekStart`|桌面|`0`|`0`、`1`|隨分類|
|日曆／看板 ／ 日期格最小高度（px）|`calendarDayHeight`|桌面|`88`|56–240|隨分類|
|日曆／看板 ／ 每格預覽行程數（0 僅顯示日期及數量）|`calendarEventLimit`|桌面|`2`|0–10|隨分類|
|日曆／看板 ／ 日期格字級（px）|`calendarFontSize`|桌面|`13`|11–22|隨分類|
|日曆／看板 ／ 顯示所選日期明細面板|`calendarShowAgenda`|桌面|`true`|開關|隨分類|
|日曆／看板 ／ 在月曆日期格顯示主紀錄名稱|`planningDayShowMaster`|主窗|`false`|開關|隨分類|
|紀錄瀏覽 ／ 範圍與版面|`logView`|桌面|[結構](#logview)|專用設定或檢視記憶|隨分類|
|日曆 ／ 範圍|`calendarScope`|桌面|[結構](#calendarscope)|專用設定或檢視記憶|隨分類|

### 提醒排程（6）

|位置與用途|設定鍵|儲存|預設值|選項或範圍|還原|
|---|---|---|---|---|---|
|紀錄提醒 ／ 啟用本機紀錄提醒（只在程式執行時）|`remindersEnabled`|桌面|`true`|開關|隨分類|
|紀錄提醒 ／ 預設提醒方式|`reminderDelivery`|桌面|`"notification"`|`"notification"`、`"overlay"`、`"both"`、`"attention"`|隨分類|
|紀錄提醒 ／ 到期時顯示並聚焦主視窗（不關閉未儲存表單）|`reminderBringToFront`|桌面|`false`|開關|隨分類|
|紀錄提醒 ／ 預設延後|`reminderSnoozeMinutes`|桌面|`10`|`5`、`10`、`15`、`30`、`60`|隨分類|
|紀錄提醒 ／ 強提醒播放系統提示音|`reminderAttentionSound`|桌面|`true`|開關|隨分類|
|紀錄提醒 ／ 強提醒提示音重播間隔|`reminderAttentionRepeatMinutes`|桌面|`5`|`0`、`1`、`5`、`10`、`15`|隨分類|

## 文字工具

### 常用文字片段（5）

|位置與用途|設定鍵|儲存|預設值|選項或範圍|還原|
|---|---|---|---|---|---|
|片段清單 ／ 片段排序|`snippetSort`|同步|`"name-asc"`|`"name-asc"`、`"name-desc"`、`"recent"`、`"frequent"`|隨分類|
|片段清單 ／ 顯示自動「常用」清單|`snippetFrequent`|同步|`true`|開關|隨分類|
|片段清單 ／ 常用清單最多顯示|`snippetFrequentLimit`|同步|`5`|`5`、`10`、`20`|隨分類|
|片段清單 ／ 加入常用清單的最少使用次數|`snippetFrequentMinUses`|同步|`2`|`1`、`2`、`3`、`5`|隨分類|
|常用文字片段 ／ 外部選單|`snippetPicker`|桌面|[結構](#snippetpicker)|專用設定或檢視記憶|隨分類|

### 草稿筆記（12）

|位置與用途|設定鍵|儲存|預設值|選項或範圍|還原|
|---|---|---|---|---|---|
|草稿筆記視窗 ／ 記住上次開啟位置、寬度與高度|`draftRememberWindow`|桌面|`true`|開關|隨分類|
|草稿筆記視窗 ／ 預設寬度（px）|`draftWindowWidth`|桌面|`700`|460–3000|隨分類|
|草稿筆記視窗 ／ 預設高度（px）|`draftWindowHeight`|桌面|`720`|460–3000|隨分類|
|草稿編輯與附件 ／ 允許草稿直接建立提醒|`draftReminders`|桌面|`true`|開關|隨分類|
|草稿編輯與附件 ／ 啟用面板快捷鍵（Ctrl+N 新增、Ctrl+Shift+S 另存、Alt+R 提醒、Delete 刪除）|`draftLocalShortcuts`|桌面|`true`|開關|隨分類|
|草稿編輯與附件 ／ 草稿字數上限（0 為不設字數上限）|`draftBodyLimit`|桌面|`100000`|0–10000000|隨分類|
|草稿編輯與附件 ／ 拖放附件開啟方式|`draftPreviewMode`|桌面|`"inline"`|`"inline"`、`"window"`、`"system"`|隨分類|
|草稿編輯與附件 ／ 拖入草稿的預設加入方式|`draftDropMode`|桌面|`"link"`|`"link"`、`"copy"`、`"move"`|隨分類|
|草稿編輯與附件 ／ 建立工作區紀錄後的草稿處理|`draftAfterTransfer`|桌面|`"ask"`|`"ask"`、`"keep"`、`"delete"`|隨分類|
|草稿編輯與附件 ／ 貼上圖片預覽高度上限（px）|`draftImageHeight`|桌面|`96`|48–360|隨分類|
|草稿筆記 ／ 清單寬度|`draftListWidth`|桌面|`170`|專用設定或檢視記憶|隨分類|
|草稿筆記 ／ 本文高度|`draftBodyHeight`|桌面|`280`|專用設定或檢視記憶|隨分類|

### 提示詞產生器（4）

|位置與用途|設定鍵|儲存|預設值|選項或範圍|還原|
|---|---|---|---|---|---|
|全域快捷鍵 ／ 開啟快捷面板|`promptBuilderShortcut`|桌面|`""`|全域快捷鍵|隨分類|
|快捷面板尺寸 ／ 記住拖曳後的大小與位置|`promptBuilderRememberWindow`|桌面|`true`|開關|隨分類|
|快捷面板尺寸 ／ 預設寬度（px）|`promptBuilderWindowWidth`|桌面|`760`|420–3000|隨分類|
|快捷面板尺寸 ／ 預設高度（px）|`promptBuilderWindowHeight`|桌面|`650`|360–3000|隨分類|

## 資料管理

### 匯入與共享（4）

|位置與用途|設定鍵|儲存|預設值|選項或範圍|還原|
|---|---|---|---|---|---|
|匯入預設與備份 ／ 匯入預覽預設只看有差異的紀錄|`notesImportChangesOnly`|主窗|`true`|開關|隨分類|
|匯入預設與備份 ／ 一般資料包預設匯入方式|`notesImportMode`|主窗|`"copy"`|`"copy"`、`"update"`、`"skip"`、`"clone"`|隨分類|
|匯入預設與備份 ／ 共享資料包預設匯入方式|`notesSharedImportMode`|主窗|`"merge"`|`"merge"`、`"update"`、`"skip"`、`"copy"`、`"clone"`|隨分類|
|共享資料包 ／ 在工作區標題列顯示共享快捷操作|`notesShareQuickActions`|主窗|`true`|開關|隨分類|

### 資料與備份（5）

|位置與用途|設定鍵|儲存|預設值|選項或範圍|還原|
|---|---|---|---|---|---|
|備份與還原 ／ 定時備份（程式執行時）|`backupIntervalHours`|桌面|`0`|`0`、`1`、`6`、`12`、`24`、`168`|須勾選|
|錯誤紀錄與診斷 ／ 保留本機診斷紀錄|`diagnosticsEnabled`|桌面|`true`|開關|隨分類|
|錯誤紀錄與診斷 ／ 包含程式堆疊，方便找出錯誤位置|`diagnosticsIncludeStack`|桌面|`true`|開關|隨分類|
|錯誤紀錄與診斷 ／ 包含錯誤訊息中的完整檔案路徑（可能含個人資料）|`diagnosticsIncludePaths`|桌面|`false`|開關|隨分類|
|錯誤紀錄與診斷 ／ 保留天數|`diagnosticsRetentionDays`|桌面|`7`|`3`、`7`、`14`、`30`|隨分類|

## 複合預設值

#### `toolSplitWidths`

```json
{
  "rules": 250,
  "worksets": 250,
  "snippets": 250
}
```

#### `navigation`

```json
{
  "order": [
    "home",
    "notes",
    "favorites",
    "tracking",
    "planning",
    "snippets",
    "prompt-builder",
    "zip",
    "text-compare",
    "rename",
    "search",
    "repair",
    "rules"
  ],
  "collapsed": [
    "prompt-builder",
    "zip",
    "text-compare",
    "rename",
    "search",
    "repair",
    "rules"
  ]
}
```

#### `homeWidgets`

```json
[
  "quick",
  "recentRecords",
  "recentFavorites",
  "pinned",
  "tracking",
  "groups",
  "views",
  "overview"
]
```

#### `homeQuick`

```json
[
  "ws",
  "fav",
  "boardday",
  "calendar",
  "snip",
  "tools",
  "float",
  "prompt",
  "track",
  "search",
  "floatsetting"
]
```

#### `everythingColumns`

```json
[
  "name",
  "location",
  "size",
  "modified"
]
```

#### `everythingColumnWidths`

```json
{
  "name": 280,
  "location": 400,
  "size": 120,
  "modified": 190,
  "extension": 100,
  "type": 100,
  "created": 190,
  "accessed": 190,
  "attributes": 120,
  "recentlyChanged": 190,
  "runCount": 100,
  "dateRun": 190,
  "fileList": 320,
  "fullPath": 440
}
```

#### `favoriteColumns`

```json
[
  "name",
  "location",
  "tags",
  "status"
]
```

#### `searchDisplay`

```json
{
  "tables": [],
  "custom": {
    "sources": [
      "records",
      "paths",
      "favorites",
      "tags",
      "structure"
    ],
    "tableMode": "all",
    "sheetIds": [],
    "period": "all",
    "sort": "relevance"
  }
}
```

#### `globalSearchCriteria`

```json
{
  "tableMode": "all",
  "sheetIds": [],
  "modifiedFrom": "",
  "modifiedTo": "",
  "includePaths": true,
  "includeTags": true,
  "includeNotes": true,
  "sources": [
    "records",
    "paths",
    "favorites",
    "tags",
    "structure",
    "tools",
    "presets",
    "sources"
  ]
}
```

#### `floatingSearchDatePresets`

```json
[
  {
    "id": "today",
    "label": "今天",
    "type": "today",
    "enabled": true
  },
  {
    "id": "last7",
    "label": "最近 7 天",
    "type": "last-days",
    "days": 7,
    "enabled": true
  },
  {
    "id": "last30",
    "label": "最近 30 天",
    "type": "last-days",
    "days": 30,
    "enabled": true
  },
  {
    "id": "month",
    "label": "本月",
    "type": "this-month",
    "enabled": true
  },
  {
    "id": "all",
    "label": "不限日期",
    "type": "all",
    "enabled": true
  }
]
```

#### `floatingSearchTablePresets`

```json
[
  {
    "id": "all",
    "label": "全部表格",
    "tableMode": "all",
    "sheetIds": [],
    "enabled": true
  }
]
```

#### `compareWorkspace`

```json
{
  "width": 34,
  "tree": false,
  "profiles": []
}
```

#### `zipBatchSourceSort`

```json
{
  "key": "name",
  "direction": "asc",
  "directions": {
    "name": "asc"
  }
}
```

#### `zipUpdateView`

```json
{
  "sorts": {
    "source": {
      "key": "modified",
      "direction": "desc"
    },
    "target": {
      "key": "name",
      "direction": "asc"
    },
    "compare": {
      "key": "name",
      "direction": "asc"
    }
  },
  "expanded": [],
  "expandAll": false,
  "layout": {
    "source": 180,
    "target": 180,
    "compare": 300,
    "split": 50,
    "batch-split": 64,
    "batch-paths": 60,
    "batch-tracking": 200,
    "batch-sources": 180,
    "batch-target": 355,
    "batch-preview": 240,
    "batch-result": 240,
    "create-profile": null,
    "create-split": 62,
    "create-source": 176,
    "create-rule-split": 50,
    "create-include": 104,
    "create-exclude": 104,
    "create-output": null,
    "create-preview": 290,
    "create-result": null
  }
}
```

#### `textCompareView`

```json
{
  "layout": {
    "sourceSplit": 50,
    "leftSourceHeight": 0,
    "rightSourceHeight": 0,
    "leftEditorHeight": 122,
    "rightEditorHeight": 122,
    "resultHeight": 540,
    "resultSplit": 50,
    "fontSize": 13
  },
  "wrap": true,
  "autoFocusResults": true
}
```

#### `floatingToolLayout`

```json
{
  "snippets": {
    "placement": "quick",
    "pinned": false,
    "topmost": true,
    "visible": false,
    "collapsed": false,
    "opacity": 100,
    "displayId": null,
    "bounds": null,
    "panelSize": null
  },
  "clipboard": {
    "placement": "quick",
    "pinned": false,
    "topmost": true,
    "visible": false,
    "collapsed": false,
    "opacity": 100,
    "displayId": null,
    "bounds": null,
    "panelSize": null
  },
  "files": {
    "placement": "quick",
    "pinned": false,
    "topmost": true,
    "visible": false,
    "collapsed": false,
    "opacity": 100,
    "displayId": null,
    "bounds": null,
    "panelSize": null
  },
  "planning": {
    "placement": "quick",
    "pinned": false,
    "topmost": true,
    "visible": false,
    "collapsed": false,
    "opacity": 100,
    "displayId": null,
    "bounds": null,
    "panelSize": null
  },
  "drafts": {
    "placement": "quick",
    "pinned": false,
    "topmost": true,
    "visible": false,
    "collapsed": false,
    "opacity": 100,
    "displayId": null,
    "bounds": null,
    "panelSize": null
  }
}
```

#### `floatingQuickActions`

```json
[
  {
    "id": "90a62fc0-e6ad-4353-a800-3633ce530000",
    "type": "open-floating-tool",
    "label": "文字片段",
    "enabled": true,
    "buttonDisplay": "text",
    "icon": "▤",
    "tool": "snippets"
  },
  {
    "id": "90a62fc0-e6ad-4353-a800-3633ce530001",
    "type": "open-drafts",
    "label": "草稿筆記",
    "enabled": true,
    "buttonDisplay": "text",
    "icon": "✎"
  },
  {
    "id": "90a62fc0-e6ad-4353-a800-3633ce530002",
    "type": "open-floating-tool",
    "label": "日曆",
    "enabled": true,
    "buttonDisplay": "text",
    "icon": "▦",
    "tool": "planning"
  },
  {
    "id": "90a62fc0-e6ad-4353-a800-3633ce530003",
    "type": "open-prompt-builder",
    "label": "提示詞",
    "enabled": true,
    "buttonDisplay": "text",
    "icon": "✎"
  }
]
```

#### `desktopStickers`

```json
{
  "radius": 8,
  "improvedRadius": 0,
  "statusMode": "auto",
  "linkGesture": "double",
  "showCount": true,
  "headerPosition": "auto",
  "background": "#ffffff",
  "headerBackground": "#d5eaf8",
  "opacity": 100,
  "openClick": "single",
  "locationClick": "single",
  "showGrip": false,
  "showAttachmentHint": false,
  "size": {
    "width": 280,
    "height": 245,
    "collapsedWidth": 280,
    "collapsedHeight": 36
  },
  "sources": {
    "workspace": true,
    "tracking": true,
    "favorites": true,
    "draft": true
  },
  "headers": {},
  "favorite": {
    "prefix": "none",
    "title": "label"
  },
  "tracking": {
    "prefix": "none",
    "title": "name"
  },
  "startupVisibility": "visible",
  "imageOpen": "external",
  "showStickerType": true,
  "favoriteAttachmentLabel": true,
  "showAttachmentName": true,
  "showAttachmentLocation": true,
  "attachmentView": "table",
  "attachmentMenu": {
    "open": true,
    "show": true,
    "copy-name": true,
    "copy-path": true,
    "copy-location": true
  }
}
```

#### `logView`

```json
{
  "scope": "all",
  "sheetIds": [],
  "layout": "list",
  "sort": "recent",
  "dateSource": "followUp",
  "previewLines": 1,
  "showCount": false,
  "showEmptyPins": false,
  "showWindowPin": true
}
```

#### `calendarScope`

```json
{
  "scope": "all",
  "sheetIds": [],
  "includeStandalone": true
}
```

#### `snippetPicker`

```json
{
  "width": 360,
  "height": 460,
  "fontSize": 13,
  "density": "compact",
  "groupTone": "accent",
  "accent": "",
  "previewLines": 0,
  "showCounts": true,
  "showHint": true,
  "rememberGroups": true,
  "defaultExpanded": true
}
```

## 工具內設定與獨立儲存的初始狀態

以下是工具的內部預設或個別物件結構，不重複計入上方的設定鍵數量。

### 收藏快速面板的單一動作

```json
{
  "defaults": {
    "interaction": "click",
    "density": "normal",
    "descending": false,
    "compact": false,
    "onTop": false,
    "remember": true,
    "side": 222,
    "width": 790,
    "height": 508,
    "customSize": false
  },
  "limits": {
    "side": [
      140,
      360
    ],
    "width": [
      320,
      2560
    ],
    "height": [
      275,
      1800
    ]
  }
}
```

### 收藏快捷鍵

```json
{
  "selectAll": "Ctrl+A",
  "clear": "Escape",
  "search": "Ctrl+F",
  "open": "Enter",
  "copy": "Ctrl+Shift+C",
  "edit": "F2",
  "remove": "Delete",
  "refresh": "F5",
  "add": "Ctrl+O",
  "rename": "Ctrl+R",
  "move": "Ctrl+M",
  "undo": "Ctrl+Z",
  "quickTag": "Ctrl+T",
  "importPaths": "Ctrl+Shift+I"
}
```

### ZIP 工具內偏好

```json
{
  "filter": "changes",
  "strategy": "fixed",
  "retain": true,
  "remember": true,
  "selectOutputs": true,
  "autoOpen": false,
  "delay": true,
  "cache": true,
  "limit": 5,
  "position": true,
  "auto": true,
  "collapse": true,
  "icons": true,
  "motion": "system",
  "rememberLayout": true,
  "rememberSort": true,
  "rememberColumns": true,
  "rememberSidebar": true,
  "rememberSetup": true
}
```

### 提示詞產生器初始表單及外觀

```json
{
  "form": {
    "objective": "",
    "context": "",
    "req": "",
    "constraints": "",
    "acceptance": "",
    "gitUrl": "",
    "gitBase": "main",
    "extra": "",
    "gitMerge": false,
    "language": "en",
    "format": "structured",
    "preset": "custom",
    "presetChoice": null,
    "principles": [
      "source",
      "architecture",
      "preserve"
    ],
    "validation": [
      "impact",
      "test",
      "honesty"
    ],
    "deliverables": [
      "zip",
      "summary"
    ]
  },
  "appearance": {
    "full": {
      "sizes": {},
      "background": null
    },
    "quick": {
      "sizes": {},
      "background": null
    }
  }
}
```

### 便條配置

```json
{
  "hidden": false,
  "layouts": {}
}
```

### 工作流程初始狀態

```json
{
  "version": 1,
  "revision": 0,
  "contexts": [],
  "formulas": [],
  "automations": [],
  "inbox": [],
  "runs": [],
  "recentFolders": [],
  "activeContextId": null
}
```
