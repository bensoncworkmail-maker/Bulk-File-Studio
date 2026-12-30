# 桌面與草稿編輯 v1.222.2

2026-12-30 香港時間 · [Draft PR #202](https://github.com/bensoncworkmail-maker/Bulk-File-Studio/pull/202) · DS 方案 B

## 操作決策

- 草稿採方案 C。格式化文字的各段落共用一個可編輯區。拖過多行 SQL 時只選字，按「元件多選」才能整段搬移或建立畫布。編輯偏好仍可開啟從邊緣框選。表格、圖片、分隔線各自保留操作範圍。
- 改善版便條沿用連結方案 C。正文保留完整原文。在連結文字單擊定位，拖曳選字，雙擊開啟。按住 Ctrl 點擊或按 Ctrl + Enter 仍可開啟。可在便條設定關閉雙擊開啟。精簡閱讀、檔案及位置手勢沿用原設定。
- 改善版浮動工具列採方案 C。四個文字動作放得下時省去左側空位和「更多」。上下留白可拖曳，左右邊界可調寬。快捷動作放不下時按原先的選單或捲動方式處理。右鍵及 Shift + F10 隨時可進入完整選單。沒有動作可用時保留選單入口。
- 沿用原有草稿正文、段落標記、附件及版本。舊自訂行距及段距沿用字型設定，舊固定寬度保留。新增的選項不更動資料庫版本、資料工作區或既有介面選擇。

## RF01～RF180 對照

每行的十二項由左至右依序編號。這是操作與驗收範圍，單一測試可以覆蓋多項。自動驗收和實機複核分列於下方。

|範圍|逐項核對|主要位置|
|---|---|---|
|RF01～RF12|正文焦點、單擊定位、同段拖曳、跨段拖曳、連續反白、首段局部、末段局部、空白段、原有字型、選取工具列、元件入口、退出多選|draft-rich、draft-text-range|
|RF13～RF24|反向選取、Shift 左右、Shift 上下、滑鼠延伸、字元邊界、縮排、連續空格、空行、視覺換行、實際換行、純文字複製、格式化複製|draft-text-range、draft-controls|
|RF25～RF36|局部粗體、複製粗體、顏色及字級、格式復原、剪下、復原、重做、刪除、貼上取代、正文全選、Escape 收合、字數限制|draft-text-range、draft-rich|
|RF37～RF48|保留表格、元件獨立、原生輸入、組字取代、空稿輸入、分段、合併、復原焦點、圖片保留、分隔線保留、既有段落標記、剪貼簿例外|draft-text-range、draft-advanced|
|RF49～RF60|單擊定位、雙擊一次、Ctrl 點擊、Ctrl + Enter、右鍵、完整複製、編輯原文、停用雙擊、路徑確認、UNC 確認、過期拒絕、預覽隔離|sticker-editor、desktop-sticker-service|
|RF61～RF72|連結游標、防重複開啟、拖曳抑制、換行片段、行末留白、一般文字、拖曳游標、延遲提示、捲動收起、離開收起、焦點提示、高對比|sticker-editor.js 及 CSS|
|RF73～RF84|左側空間、首鍵、尾鍵、上下拖曳、左緣調寬、右緣調寬、按鍵點擊、快捷重排、鍵盤重排、保留順序、檔案拖放、收合還原|floating、floating-header|
|RF85～RF96|智慧顯示、鍵盤選單、右鍵選單、常駐、隱藏、溢出、捲動、焦點修復、全部工具、設定入口、置頂、主視窗入口|floating、main|
|RF97～RF108|精簡間距、空清單、手動調寬、標準間距、內容寬度、最小寬度、最大寬度、字型就緒、顯示模式、螢幕邊界、寬度去重、保留固定值|floating-window、floating、desktop-state|
|RF109～RF120|長篇反白、垂直捲動、手動高度、跨頁複製、元件框選、滾輪延伸、元件取消、邊緣偏好、精簡間距、標準間距、寬鬆間距、自訂段距|draft-pick-2144、draft-advanced|
|RF121～RF132|段落對齊、縮排、字型、底線、斜體、刪除線、底色、清除格式、清單、程式碼段、表格儲存格、單段連結限制|draft-rich、draft-text-range|
|RF133～RF144|舊版、v1.221.1、改善版、舊寬度、原有動作、原有手勢、設定重開、非法值回退、寬度來源限制、隔離資料、舊檔載入、偏好切換|desktop-state、settings-center、sticker-settings|
|RF145～RF156|首張貼圖、連續貼圖、第 24 張、第 25 張拒絕、拒絕後版本、畫布合計、附件總數、縮放、窄窗、取消釘選、衝突、重新載入|desktop-tools-electron、sticker-rich-electron|
|RF157～RF168|Windows 視窗控制代碼、DWM 結果、圓角、陰影狀態、100%、125%、150%、首開正文、逐幀高度、逐幀寬度、捲軸、儲存後位置|desktop-tools-electron、sticker-links-electron|
|RF169～RF180|版本、鎖定檔、沿革、說明、功能盤點、DS 狀態、驗收清單、草稿回歸、桌面回歸、預覽隔離、回退、Draft PR 證據|版本資料、使用指南、UI 文件、Windows Electron|

## 可重現驗收

1. 執行 `npm test`、`npm run check:app` 及 `node build/check-ui-docs.js`。在 Windows 執行 `node build/run-preview-ci.js` 及 `node build/run-draft-ci.js`。以同一個提交的 Windows Electron 成品核對結果。
2. 在格式化草稿從「SET DEFINE OFF」中的 D 起選到「SET AUTOCOMMIT OFF」的最後一個 T。中間含縮排及空白行。核對只反白所選字元，複製沒有多餘段落，剪下後剩「SET  OFF」，復原一次恢復全文。對照 `draft-*-range.png` 及草稿步驟紀錄。
3. 在窄便條拖過網址，單擊不同位置，雙擊同一片段。核對只開啟一次。測試會攔截外部開啟，核對目標和次數，不開瀏覽器。確認完整連結、狀態高度與 `desktop-tools-*-links-full.png`、`*-note-layout.json` 一致。
4. 在改善版設「紀錄、日曆、追蹤、便條」四項，選自動寬度及智慧顯示。核對 `*-toolbar-smart.png`、右鍵、Shift + F10、切換常駐、精簡、零動作及手動調窄的結果。
5. 比對每個比例的 `*-native-*.json`、`*-paste24.json`、`*-sticker-frames.json`。幀取樣覆蓋首次顯示期間的內容及幾何狀態。遠端環境未回報的系統陰影、實體中文輸入法候選窗、跨螢幕拖曳和實際外部程式啟動仍需實機複核。

## 回退

先儲存並複製工作區。可在設定還原固定寬度、常駐更多、Ctrl 點擊及邊緣框選。需整版回退時切回上一個 v1.222.1 提交及其相符快照。隔離預覽僅操作副本，原資料夾保留。
