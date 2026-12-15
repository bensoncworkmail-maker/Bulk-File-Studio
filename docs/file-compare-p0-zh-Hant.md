# 檔案比較 v1.193.0 — P0 實作與驗收

## 基準及範圍

附件《Bulk File Studio Integration Plan v1.0》基準 `945dc94cdef07a862456f938d0aa2d876b36c381`（main、PR #171、v1.192.0）。實作前確認遠端 main 與該基準一致；本機提交的原始碼樹與上一輪已驗證的遠端相同。Electron 45.1.0 內含 Node 24.22.1、Chromium 156；開發殼 Node 24.24.0。無需新增依賴；Repository 未追蹤 lockfile，不執行 npm ci（不能在沒有 lockfile 時執行）。

| 研究缺口 | 實作 |
| --- | --- |
| Folder ↔ Folder / File ↔ File | 雙側本機掃描、SHA-256 內容驗證、單檔不同名稱、狀態配對、分頁／搜尋／排序／樹狀瀏覽 |
| ZIP → Folder | 從檔案比較進入原有 ZIP 更新模式，保留根目錄、比較最新 ZIP、密碼、預覽、套用及還原；新增唯讀目標獨有檔案（不改原有預設勾選） |
| 文字模式 | 連到既有文字 UI；一般比較差異使用原有 Worker、compose、編碼處理及審查畫面；暫存返回不直接允許寫原檔 |
| 安全寫入及還原 | 更新透過既有 ZipUpdate 的共用備份、逐項事件日誌、同磁碟暫存、驗證、替換／排他建立及 undo；原有 ZIP 與文字獨立操作歷程不遷移 |
| 來源及範本 | 本機選擇器、明確完整路徑、拖放；收藏 ID、Everything 追蹤快照 ID 帶入；讀取及保存 ZIP 共用常用位置；比較範本與最近比較不保存決定、token、密碼和合併內容 |
| 導覽 | 原文字比較導覽位置保留，顯示「檔案比較」；`--open-page file-compare` 開啟主頁，`text-compare` 保留文字模式，`zip` 保留 ZIP 工具；檔案工具增加整理規則快捷入口，未重寫規則業務 |

P1（ZIP↔ZIP、Folder↔ZIP、差異 ZIP 匯出）未納入。資料夾條目（包括空資料夾）列出，不自動建立或刪除空資料夾；檔案輸出必要的父層由原寫入服務建立，還原只處理有校驗紀錄的檔案。既有 ZIP／文字專屬頁面作為同一主要入口的模式保留，不另建第二份文字差異引擎。一般比較的表格使用現有主題、table-selection、分頁規格、相對路徑樹狀瀏覽；ZIP／文字原版面偏好不變。此版並未將所有頁面的 UI 或資料儲存強行合併。

## 操作規則

1. 選擇資料夾或檔案模式、左右來源，以及一致排除的相對路徑規則。掃描只讀；所有比較列初始跳過。相同內容或類型衝突、連結、特殊檔案與未知結果不可寫入。
2. 查閱結果；列選取與保留決定獨立。搜尋副檔名、狀態篩選、本頁選取、Ctrl／Shift／跨頁及篩選結果批量決定均不直接寫入。樹狀模式只瀏覽目前目錄，搜尋可查子層；狀態篩選保留內含符合條件檔案的上層資料夾，仍以目前目錄為批次決定範圍。兩側文字差異可暫存合併。右鍵可用既有文件預覽服務（PDF、圖片和受支援文字格式）或檔案總管定位；其他二進位檔可比較指紋及整份保留，不宣稱支援 Excel／Word 語意預覽。
3. 選擇單一輸出方向：左側、右側，或新／現有獨立資料夾的差異輸出。新位置已有同名檔案或與來源重疊時拒絕，原有資料不被默默覆寫。單檔比較保留所選輸出側的檔名；新位置採選定來源檔名。重新選擇來源、交換左右、重新比較、決定或輸出變更使舊操作預覽失效。
4. 預覽逐項新增／覆寫、目的路徑、預計備份及寫入大小；再由 Main 原生確認框核准。使用應用程式全域檔案操作鎖；外部變更以檔案身分、內容、目標根目錄身分再次檢查。拒絕唯讀目標、連結、硬連結、大小寫／保留名稱衝突、受保護 userData 和直接 UNC／裝置路徑。備份與暫存空間檢查在預覽階段完成；寫入失敗不當作成功。
5. 更新可取消，逐項記錄可跨重啟還原；外部後續編輯或損毀備份保留並報錯。檔案替換使用共用既有安全機制：不能保證消除所有 Windows 外部競態，亦不保證保留所有 ACL、時間戳等 metadata。Windows 映射磁碟／junction／hardlink 實機政策仍需驗收，未放寬目前離線政策。

## 設定、部署與維護

- `file-compare-updates/history.json` 為新增本機比較範本／最近比較／一般檔案更新歷程；`runs/<uuid>` 為共用格式的備份與逐項事件。既有 `zip-updates`、`text-compare-backups`、rename/move journal 及使用者資料不批量遷移或重寫，ZIP 常用位置僅在使用者明確儲存時沿用原服務。App 的設定匯出／分類還原仍保留既有導覽與文字、ZIP 偏好；此新增操作歷程屬檔案工具本機記錄，不宣稱已併入全 App 匯出／還原格式。
- 導覽配置持續使用原 `text-compare` 固定位置鍵，不重新排列使用者選單；新 `file-compare` 路由及舊路由共存於同一導覽按鈕。無手動資料遷移、不新增網路服務或權限。
- 掃描限制每側 20,000 項（含資料夾）、一般單檔 512 MiB、每側內容總量 4 GiB，整體比較 120 秒；超限標示不完整或取消，禁止套用。每次最多 5,000 個寫入檔案；暫存文字合併總量最多 64 MiB；輸出路徑每一層以有界目錄掃描驗證大小寫；操作預覽及比較 token 有效期 30 分鐘。文字差異仍 8 MiB/側、50,000 行及 6 秒 Worker 逾時。ZIP 原上限不變。新 UI 每次取 100 筆摘要、文字內容按需讀取。
- 升級沿用 `npm run check:deps`、`npm run check:app`、`npm test`；Windows 再執行 `npm run dist:portable`、`npm run dist:setup` 並實測原生選檔、Everything、IPC 與還原。Linux dir 封裝不等同 Windows 驗收。

## 效能實測（合成資料，不是 Windows 效能承諾）

本機 Linux、兩個平面目錄、每個內容約數十 bytes 的一般檔案，5% 內容不同，逐檔 SHA-256、無並行讀取。RSS 為該 Node 程序累計峰值（含測試資料建立）。

| 每側檔案 | 比較耗時 | 結果 | 累計峰值 RSS |
| --- | --- | --- | --- |
| 1,000 | 1,171 ms | 1,000 列完整 | 73 MiB |
| 5,000 | 4,029 ms | 5,000 列完整 | 96 MiB |
| 20,000 | 14,313 ms | 20,000 列完整 | 155 MiB |

仍須在 Windows HDD/SSD、深層目錄及大檔案測量吞吐、取消延遲和實際峰值記憶體。

## 官方參考

- [Electron 安全與 IPC sender 驗證](https://www.electronjs.org/docs/latest/tutorial/security) · [Context Isolation](https://www.electronjs.org/docs/latest/tutorial/context-isolation) · [Dialog API](https://www.electronjs.org/docs/latest/api/dialog)
- [Node.js 24.22.1 File System](https://nodejs.org/download/release/v24.22.1/docs/api/fs.html) · [Crypto](https://nodejs.org/download/release/v24.22.1/docs/api/crypto.html) · [Worker threads](https://nodejs.org/download/release/v24.22.1/docs/api/worker_threads.html)

## 實際驗證及 T01–T20 對照

- 初次 Draft PR 完整 `npm test`：**1,337 項通過、0 失敗、0 跳過**（v1.192.0 基準 1,323；新增 14 項一般比較／IPC 測試）。`check:app` 驗證 280 個來源檔、17 個頁面、7 個工具、31 個功能目錄及 250 個既有偏好；`check:deps`、CHANGELOG／離線指南一致性與 `git diff --check` 均通過。
- Electron 45.1.0 內建 Node 24.22.1 另外執行 14 項新測試，全數通過。Linux x64 dir 封裝成功；app.asar 版本 1.193.0 及 23 個新增／修改的 src 檔案位元組一致；用封裝後 EXE 等效 Linux 執行檔實際載入 ASAR 的 FileCompare、unpacked Worker、文字合併、寫入及還原成功。
- Chromium 1500×850、1050×640、800×600 以本機測試資料夾實際 IPC 後端（原生對話框替身）完成雙側比較、樹狀瀏覽、文字差異暫存、預覽及確認寫入、保留額外檔案、還原與固定底部控制列檢查。Windows 原生 UI 尚未驗證。

| ID | 驗證情況 |
| --- | --- |
| T01–T03 | 通過：相同內容、同大小同時間不同指紋、左右獨有與空資料夾列出；不自動刪除。 |
| T04 | 通過：原有 ZIP 根目錄映射回歸、新增目標獨有唯讀清單。 |
| T05 | 通過：原有 CRLF／LF、UTF-8／BOM UTF-16 回歸；一般比較實測 UTF-16 合併、暫存及還原。 |
| T06 | 通過一般二進位內容指紋及不同檔名整份保留。PDF／Excel 語意 Diff 不在範圍；PDF 等由原文件預覽服務支援，未實測 Windows 原生 PDF。 |
| T07 | 通過阻斷備份目錄失敗、唯讀目標；可用空間以 statfs 驗證。未實際填滿磁碟測試 ENOSPC。 |
| T08–T09 | 通過來源／目標外部修改、更新後修改及備份損毀，保留不受控內容。 |
| T10 | 通過受保護資料、直接 UNC／裝置、連結、hardlink、大小寫衝突及原 ZIP 名稱／穿越回歸；Windows junction／mapped drive 實機未驗。 |
| T11 | 通過部分完成／停止、重啟後還原及原 ZIP 事件重播回歸。未刻意終止 Windows 進程。 |
| T12 | 既有 ZIP 一般解壓、建立 ZIP、密碼及常用範本回歸通過。 |
| T13 | 本次篩選跨頁批次決定單元測試、Chromium 樹狀瀏覽及原表格選取測試通過；Windows 鍵盤實機未驗。 |
| T14 | 原設定／導覽、文字備份和 ZIP 歷程既有回歸通過；新範本跨重啟、舊頁面路由保留。操作歷程仍分屬原服務，不作全 App 備份格式遷移。 |
| T15 | Linux ASAR 及實際 Worker 通過；Windows Portable／Setup、原生選擇器及 Everything 尚未驗。 |
| T16–T18 | 通過超限／不完整掃描、類型與重疊根目錄、唯讀／衝突、過期 token、交換方向、revision 及外部修改。 |
| T19 | IPC 證實確認後才進入共用 fileOperation 鎖；沿用原改名／搬移／回收互斥。未進行 Windows 多進程同步碰撞壓力測試。 |
| T20 | 新位置只輸出核准差異且拒絕覆寫既有檔案；P1 差異 ZIP 及刪除候選報告未實作。 |

### PR #172 審查修正

- 修正差異／狀態篩選隱藏相同父資料夾，令深層差異無法瀏覽的問題；保留父資料夾原始狀態及唯讀性，不遞迴擴大批次決定範圍。
- 新增巢狀差異、左右獨有狀態、搜尋、平面模式與批次範圍回歸測試。修正後完整回歸 1,338 項全部通過（0 失敗、0 跳過）；15 項 FileCompare／IPC 專項測試在開發 Node 與 Electron 45.1.0 內建 Node 皆全部通過。check:deps、check:app、git diff --check 通過。
