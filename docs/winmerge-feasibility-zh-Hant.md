# Bulk File Studio 的 WinMerge 功能可行性

評估日期為 2026-12-09。Bulk File Studio 以 `main` 的 v1.177.0（`87add20a406e0e285c035dc4ea52963a37b8c5c1`）為基準，Electron 鎖定 45.1.0，內含 Node.js 24.22.1。WinMerge 以官方 2026-11-27 發行的穩定版 2.16.60.2 為基準。[Bulk File Studio 基準提交](https://github.com/bensoncworkmail-maker/Bulk-File-Studio/commit/87add20a406e0e285c035dc4ea52963a37b8c5c1) · [套件設定](../package.json) · [Electron 45.1.0](https://releases.electronjs.org/release/v45.1.0) · [WinMerge 官方下載](https://winmerge.org/downloads/)

## 結論

**可以用現有架構做出常用的 WinMerge 功能。** 建議首版內建「文字比較」獨立頁，讓使用者直接選擇兩份本機檔案做唯讀逐行比較。ZIP 更新助手也可把包內文字和對應本機檔案帶入同一頁。後續再加入資料夾遞迴比較和逐段合併。三方合併、圖片、表格、二進位檢視及封存檔外掛可依需求排期。若現在就需要這些能力，可由使用者自備 WinMerge，並選配外部開啟入口。

## 功能對照

| 能力 | WinMerge 2.16.60.2 | Bulk File Studio v1.177.0 | 建議 |
| --- | --- | --- | --- |
| 二方文字比較、逐段合併 | 並排、行內差異、差異導覽、整段複製；提供空白、換行等比較選項 | 有單檔文字預覽。ZIP 比較只回傳整檔狀態，沒有通用差異畫面 | 首版從「更多 → 文字比較」直接選兩份本機檔案，先做唯讀差異，後加選段與寫入。[WinMerge 開啟檔案](https://manual.winmerge.org/en/Open_paths.html) · [文字比較手冊](https://manual.winmerge.org/en/Compare_files.html) · [預覽程式](../src/document-preview.js#L6-L33) |
| 二方資料夾比較、同步 | 遞迴比對、樹狀檢視、過濾、左端／右端獨有及複製等操作 | ZIP 助手從包內相對路徑查目標，未掃描目標獨有項目。現有檔案搬移提供另一套預覽和復原流程 | 獨立做左右根目錄的唯讀比較，之後才加入指定方向複製。[資料夾比較手冊](https://manual.winmerge.org/en/Compare_dirs.html) · [ZIP 比較程式](../src/zip-update.js#L295-L319) · [搬移流程](../src/move-core.js) |
| 封存檔比較 | 可透過 7-Zip 支援處理封存檔 | 可比較 ZIP 與本機目標並備份套用，另有一般解壓與建立 ZIP。缺少 ZIP 對 ZIP 的明細比較及內容差異 | ZIP 的「內容不同」結果列可帶入兩份內容，重用文字比較頁。ZIP 來源根目錄及套用確認沿用原流程。[WinMerge 封存檔支援](https://manual.winmerge.org/en/Compare_dirs.html) · [ZIP 更新助手](zip-update-assistant-zh-Hant.md) |
| 三方比較、衝突解決 | 文字及資料夾可選三個輸入。三方文字合併可使用共同基底 | 共享資料有欄位層級的三方差異和衝突選擇。其資料模型依紀錄欄位運作 | 通用三方文字需另做基底、衝突區段與輸出；有 Git 合併需求時再排期。[WinMerge 產品資料](https://winmerge.org/) · [共享資料合併程式](../src/notes-shared-merge.js#L55-L85) |
| 圖片、表格、二進位、報告 | 圖片像素差異和疊圖、CSV／TSV 表格、二進位檢視、差異報告與修補檔 | 有單檔圖片與文件預覽、CSV／Excel 匯入；ZIP 雜湊可辨識同路徑二進位檔整檔有無差異 | 先清楚顯示二進位檔相同／不同。有需要才加格式專用檢視。[圖片](https://manual.winmerge.org/en/Compare_images.html) · [表格](https://manual.winmerge.org/en/Compare_table.html) · [二進位](https://manual.winmerge.org/en/Introduction.html) · [命令列及報告](https://manual.winmerge.org/en/Command_line.html) |

## 目前行為與影響範圍

- 專案在 v1.130.0 移除了通用「檔案比較」，以及入口、preload／IPC 和分析服務。其後的 ZIP 更新助手處理局部更新包。服務會驗證 ZIP、建立暫存快照，並以大小及 SHA-256 判斷 `added`、`changed`、`same`、`blocked`。只有選中的新增或不同檔案會寫入，寫入前會核對目前檔案和快照。還原遇到後續修改會保留該修改並回報衝突。這個流程適合套用只含修改檔案的 ZIP。[v1.130.0 移除紀錄](function-review-v1.130.0-zh-Hant.md) · [ZIP 更新與還原](../src/zip-update.js#L309-L348)
- 現有 `document-preview.js` 每次載入一份文件，文字上限 2 MiB，按 BOM 識別 UTF-16，其他輸入以嚴格 UTF-8 解碼，檔案類型由副檔名判定。比較可重用 `bounded-file-read.js` 的限量與檔案身分檢查，另定可辨識的程式碼檔型、編碼和二進位判斷規則。初版可支援 UTF-8 和帶 BOM 的 UTF-16。Big5 等舊編碼可在確認有需求後加入明確選項。[文件預覽](../src/document-preview.js#L5-L33) · [穩定讀取](../src/bounded-file-read.js#L22-L48)
- 應用程式導覽可新增「更多 → 文字比較」，沿用現有檔案選擇器。獨立頁內共用一套差異運算及顯示。ZIP 結果列可傳入目前已驗證的包內快照與目標檔案，回到 ZIP 頁時保留原先的篩選、捲動與勾選。Everything 追蹤可之後從已驗證的兩個選取項目帶入比較。首版建議使用本機路徑，UNC、Windows junction、磁碟代號映射等另做 Windows 驗證。[導覽](../src/app-navigation.js#L7-L23) · [ZIP IPC](../src/zip-update-ipc.js) · [離線路徑政策](../src/offline-policy.js)

## 建議實作順序

| 階段 | 使用流程 | 需要新增的能力 |
| --- | --- | --- |
| 1. 獨立文字比較頁 | 從「更多」開啟，選取或拖入兩份本機文字檔。可更換任一側或交換左右並重新比較。ZIP 清單的「查看文字差異」可預填該列兩側的內容並進入同一頁 | 主視窗內的全頁檢視顯示來源、行號、逐行差異及上一處／下一處差異。比較結果唯讀。現有相依性沒有文字差異引擎，可評估 jsdiff 的 `diffLines`，保留 Electron 現有隔離式 IPC，將耗時運算放到 worker，並設大小／時間上限。[WinMerge 開啟流程](https://manual.winmerge.org/en/Open_paths.html) · [現有相依性](../package.json) · [jsdiff API](https://github.com/kpdecker/jsdiff#readme) · [Electron 程序模型](https://www.electronjs.org/docs/latest/tutorial/process-model) |
| 2. 資料夾比較 | 選兩個本機資料夾，點選有差異的文字檔時開啟同一個比較頁 | 依兩側相對路徑的聯集建立結果，顯示相同、不同、僅左、僅右、型別衝突及無法讀取。大小不同可直接判定，大小相同需讀取內容。提供取消、進度及分頁。[WinMerge 資料夾比較](https://manual.winmerge.org/en/Compare_dirs.html) |
| 3. 受控合併與複製 | 先支援逐段加入結果及另存新檔，再加入確認後覆寫和資料夾指定方向複製 | 寫前重驗輸入及寫入目標，保留編碼、BOM 與換行策略，備份後用同目錄暫存檔提交並記錄結果。遇到鎖定、空間不足、取消或預覽過期時回報逐項狀態，留存可復原的操作紀錄。ZIP 的備份與重驗設計可作參考。[ZIP 更新與還原](../src/zip-update.js#L319-L348) |
| 選配：外部 WinMerge | 原生選擇兩份本機檔案或兩個資料夾，再按「用 WinMerge 開啟」。若主要需求是完整比較與合併，這條路最快 | 主程序驗證由使用者選定的 `WinMergeU.exe` 與輸入，固定傳遞參數陣列，以 `spawn` 關閉 shell 啟動。首輪預設雙側唯讀（`/wl /wr`），資料夾需要遞迴時加 `/r`。處理未安裝、失效路徑與啟動失敗。可參照現有 `everything-bridge.js` 的外部工具呼叫方式。[WinMerge CLI](https://manual.winmerge.org/en/Command_line.html) · [Node.js 24 程序 API](https://nodejs.org/download/release/latest-v24.x/docs/api/child_process.html) · [現有橋接](../src/everything-bridge.js) |

外部方案建議由使用者自備 WinMerge，減少 Windows EXE 打包及更新成本。Bulk File Studio 使用 MIT，WinMerge 原始碼附 GPL v2 授權文字。日後若要散布 WinMerge 或重用其程式碼，應另外檢查版本與元件的授權義務。[Bulk File Studio 授權](../LICENSE) · [WinMerge 授權](https://github.com/WinMerge/winmerge/blob/master/LICENSE.md)

以更新包為例，若 ZIP 的 `els1104/form.dart` 和本機版本各有修改，目前助手會標為「內容不同」，勾選套用會用 ZIP 的完整檔案更新目標。加入唯讀差異後可先核對兩邊改動。待逐段合併功能完成後，才可在結果中同時保留本機改動及 ZIP 新增的段落。

## 已執行驗證

| 項目 | 結果 |
| --- | --- |
| 乾淨 `main` 上的 `npm test`，Linux／Node.js 24.22.3 | 1,284 通過，0 失敗，0 跳過。包含 ZIP 內容比對、UI 與 IPC、路徑驗證、備份與還原、搬移及共享合併既有測試。 |
| `npm run check:app`、`node build/update-changelog.js --check` | 兩項均通過。應用契約涵蓋 268 個原始檔、20 頁、8 個工具、30 個目錄項目與 247 項設定。 |
| 臨時 ZIP 與資料夾實測 | 同大小且不同內容標為不同。同內容標為相同，包內獨有標為新增，路徑型別衝突標為無法處理。目標端獨有檔未列入比較，套用指定項目時仍保留。選定檔案整份套用後可還原。 |
| Windows 實機、WinMerge 啟動、EXE 打包 | 未執行。此回合以 Linux 上既有行為及官方文件驗證。上述新功能未實作，因此比較輸出、Windows 長路徑／鎖定、真實大目錄、WinMerge 參數與應用視窗互動，留待實作後驗收。 |

首版驗收應能直接從「更多」開啟、選兩份本機文字檔、單獨更換任一側、交換左右並跳至差異。從 ZIP 結果進入時，應可以返回原列並保留比較狀態。檔案案例包括相同大小內容不同、不可讀、二進位、超大檔，以及 UTF-8／UTF-16、CRLF／LF、無末行換行。資料夾階段再加入雙側獨有、大小寫衝突、連結及大目錄取消。開始支援寫入後，再加入檔案比對後被替換、Windows 鎖定、暫存檔清理、寫入後再次編輯及復原的測例。

本次交付為這一份研究文件。應用程式目前仍是 v1.177.0，沒有新增設定、相依性、遷移或部署步驟。
