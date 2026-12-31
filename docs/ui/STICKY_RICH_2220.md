# v1.222.0 桌面便條圖文編輯

2026-12-30 香港時間 · codex/sticky-rich-content-12220 · log-sticker.html

## 適用範圍

沿用 DS 方案 B。DS19、DS20、DS24、DS30、DS31、DS36、DS48、DS54、DS55、DS56、DS60、DS65。改善版草稿便條共用目前的圖片引用和段落格式。畫面有單一捲動區。選取文字時顯示格式列，Alt+F10 可用鍵盤進入，Esc 返回正文。舊版及 v1.221.1 沿用原文字與附件區。紀錄、標籤、收藏及追蹤維持來源權限。未變更共用元件或個人設定。

|優先|操作|應有結果|驗證位置|
|---|---|---|---|
|P0|在 Testing 第一字後貼 PNG|純文字仍為 Testing。引用 offset 為 1，後段格式位置包含圖片標記長度|sticker-content、desktop-tools-electron|
|P0|從檔案總管拖入圖片及普通檔案|只有圖片插入指定位置，普通檔案保留連結。儲存失敗不留下半筆貼圖|sticker-content|
|P0|儲存後重開、切換設計、另一視窗搶先儲存|版本保護、附件歸屬、備份與畫布中繼資料不變。衝突不自動覆寫|main、desktop-sticker-ui|
|P0|切換唯讀來源、取消釘選、偽造附件或過期連結|拒絕不符合來源、版本及附件清單的操作|main|
|P1|點圖、縮放、拖曳、雙擊、右鍵|等比顯示，原圖不改。保留預覽偏好、OCR 及位置操作|sticker-rich-electron、Windows 複核|
|P1|Delete、Ctrl+Z、Ctrl+Y|只移除引用，圖片回附件區。復原及重做不重複寫入原圖|sticker-rich-electron|
|P1|選取文字後設定粗體、字級、顏色、螢光標記或清除|僅改變選取範圍。回到草稿筆記可見相同標記|sticker-content、sticker-rich-electron|
|P1|Ctrl+點擊網址、磁碟或 UNC 完整路徑|主程序核對原文。位置先確認再存取，封鎖不安全的啟動目標|main、Windows 複核|
|P2|建立編號及項目清單、核取方塊、標題、引用與對齊|正文保留原文，完成狀態寫回段落|sticker-rich-electron|
|P2|24 張連貼、拒絕第 25 張、篩選與窄視窗|拒絕後版本不變，沒有重複縮圖。Ctrl+F 沿用原索引|desktop-tools-electron|
|P2|首次啟動、原生裁切及小視窗|記錄首個可見畫面、連續八個動畫幀的文字與幾何、已提交畫面的像素統計。Windows 量測 HWND、DWM 與區域|sticker-first-frames、sticker-native|

## 相容及回退

Markdown、程式碼、結構化草稿、特殊表格、無法精確還原的格式和過大文件使用原文字編輯器。正文內貼圖不會把路徑或 base64 寫進文字。圖片及畫布合計最多 24 張，附件最多 48 個。使用原有資料結構，沒有資料庫升級。回退可切換原設計或還原本次提交，保留工作區與附件資料。跨舊版資料庫回退請沿用 [v1.221.5 流程](STABILIZATION_2215.md)。

## 驗收

以隔離資料執行 `node build/run-desktop-tools-ci.js` 和 `npm test`。Windows CI 在 100%、125%、150% 產生原生量測、首幀統計、連貼結果、操作步驟及截圖，位於 dist/preview-evidence。實際執行結果以 PR 對應提交為準。實機另檢查中英輸入法、異 DPI 螢幕切換、使用者網絡共享、外部程式、檔案選擇器及陰影。
