# v1.222.5 · 方案 B 第一階段驗收

2026-12-31 HKT · [開發分支](https://github.com/bensoncworkmail-maker/Bulk-File-Studio/tree/codex/plan-b-phase1-12225) · 基準 [v1.222.4](https://github.com/bensoncworkmail-maker/Bulk-File-Studio/commit/bb21e734497fbffa588c3237fee778dde1942f1f)

維持 DS 方案 B、三種介面、原生選單、既有檔案驗證及偏好格式。工作區僅調整主程序的複製結果傳遞，視覺基準凍結。測試負責人為 Codex。測試使用合成資料及隔離設定檔。

|項目與適用規範|操作與預期|自動驗證及限制|
|---|---|---|
|FIX01 · DS31、DS55、DS56、DS58、DS59|工具箱辨識後更正金額和標題。取消取代、取消選檔或重試失敗時保留輸入。成功取代後仍保留標題。辨識或儲存期間再修改，不得將新輸入誤作已儲存。|[操作測試](../../tests/workflow-ui.test.js) 模擬 Windows 辨識回覆，涵蓋取消、拒絕、延遲及成功。|
|FIX02 · DS58～60|追蹤結果複製路徑、檔名、資料夾或表格。寫入未完成時不能顯示成功。失敗保留選取，重試仍檢查來源、試算表安全及大小。|[寫入與安全測試](../../tests/everything-tracking-actions.test.js) 以延遲及失敗回覆驗證。|
|FIX03 · DS19、DS20、DS59、DS79|草稿「甲、乙、丙」各一行。在便條開頭插入一行，只標記新增行。對齊重複行及空行，超過成本限制則保留雙欄全文及三種處理方式。|[文字測試](../../tests/draft-conflict.test.js) 及 [Electron 草稿視窗](../../build/draft-electron.cjs) 同時檢查兩欄、真假差異與保留兩份。|
|FIX04 · DS58～60|快速面板、浮動搜尋、文字合併、資料工作區連結、查詢及 ZIP 目標路徑複製。失敗不回報成功。|[IPC](../../tests/main.test.js)、[面板重試](../../tests/favorites-quick.test.js)、[浮動搜尋](../../tests/floating-search.test.js)、[合併](../../tests/text-compare.test.js)。系統剪貼簿被其他程式占用仍待實機測試。|
|FIX05 · DS14、DS43、DS45、DS46、DS64、DS65|反序輸入 503 項，依清單排序選 500 及 3 項，可回上批或還原。選取本身不觸發檔案操作。重新查詢或手動改選即結束分批，舊選單失效。|[選取測試](../../tests/everything-tracking-ui.test.js)。重新載入沿用原本最多 500 個記憶路徑，從未建立跨查詢的批次工作。|
|FIX06 · DS15、DS55、DS60、DS65|比較全部或目前分類，區分已比較欄位與差異筆數。專用表單、視窗記憶和未套用內容不計入。|[設定測試](../../tests/settings-workbench.test.js) 核對遮罩、搜尋、定位與無寫入。|
|FIX07 · DS36、DS58～60|工具箱 OCR 只修復編輯保護。新版布局、條件與衝突及整理預覽維持後續規劃。|本階段未遷移，維持待遷移狀態。|
|FIX08 · DS45|功能盤點跟隨新手指南的實際章節數。|[功能合約](../../tests/app-contracts.test.js) 比對產生器和已提交文件。|

## 驗收範圍與回退

自動驗證以本分支的 Node 測試、UI 文件檢查及 Windows Electron 工作流程結果為準。PR 記錄實際測試結果。待人工覆核的項目包括 Windows 已安裝語言、第一次開啟、鍵盤與中文組字、不同密度與高 DPI、跨螢幕焦點、真實 ES 查詢及剪貼簿占用。舊版、v1.221.1 及改善版均需用相同的隔離資料比對。

未新增設定鍵、資料庫遷移或共用設計例外。需要回退時回復本 PR 並重新建置，保留資料與使用者偏好，無須清除工作區。
