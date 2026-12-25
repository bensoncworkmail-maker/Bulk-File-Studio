# 應用程式功能與模組盤點

版本：v1.214.1。以 `npm run audit:functions` 重新產生。

讀取 src 全部 339 個 JS／HTML／CSS 檔案；核對 17 個頁面、7 個工具入口、31 項功能導覽與 252 個介面／桌面偏好。

## 盤點與整合結果

- 工具箱同層列出各工具。檔案整理以來源、預覽和勾選結果串接現有改名、搬移及收藏。工作區、草稿、便條與文件圖片共用 Windows 辨識流程。
- 常用文字片段主頁、原生外部選單與快捷貼上選擇窗共用分組、排序與使用次數。片段清單偏好與選擇窗版面集中於常用文字片段設定。
- 收藏顯示名稱沿用收藏資料，釘選的單項及標籤便條可套用。收藏附件的名稱來源可在桌面便條設定切換。
- 工作集可從工具箱直接開啟，並可使用檔案和資料夾選擇器。情境包與桌面情境入口已移除，舊流程資料保留供相容讀取與備份。
- 查看紀錄浮窗保留失焦前的內容，每筆釘選對應獨立桌面便條。資料工作區、Everything 追蹤及我的收藏共用便條管理。背景色、展開／收合尺寸、標題握把、標題欄位及釘選來源可從設定調整。便條支援整條標題列拖曳及雙擊、具名標籤與草稿釘選、內文標題導航和附件表格的單擊／雙擊開啟與定位。浮動快捷列與設定共用全部顯示、隱藏、展開、收合；隱藏時保存位置及釘選。常用文字外部分類選擇窗支援方向鍵。ZIP 一般解壓可沿用 Everything 快照開啟或定位檔案。草稿移除附件只解除連結。
- Everything 排序由共用驗證模型管理，按追蹤 ID 保存欄位、方向與各欄位上次方向；欄位隱藏時暫用名稱排序，不刪除原偏好。
- 追蹤定時更新、選取與批次操作共用可收合工具列，啟動立即還原狀態並保留更新摘要、已選數量、所選項目選單、右鍵與快捷鍵，收合狀態納入偏好還原／匯出。
- 一般收藏既有排序由 favoriteSort／favoriteDirection 保存；工作區由 notes-table-state 管理表格版面與篩選；查看紀錄由 log-view-settings-model 管理各範圍篩選／排序歷史，沒有另建平行資料來源。
- Everything 僅建立可見結果欄的 DOM 與格式文字；局部偏好更新避免重複重建結果，隱藏欄資料仍保留於同一快取。
- 查看紀錄主視窗／浮窗共用標題與空白處展開／收合行為，提醒與前往工作區置於詳情內，保留文字選取；追蹤暫停沿用 trackingSave，表格複製沿用結果版本與檔案身分核對，不新增平行資料來源。
- 新手指南共用 18 章內容來源，六項學習進度獨立保存；Ctrl+K 功能搜尋沿用首頁功能導覽與原有入口，F1 開啟指南，兩個按鈕位於資訊頁以精簡頂端；紀錄瀏覽將搜尋、篩選與檢視分開，條件標籤及快速日期共用原查詢與記憶。check:app 同時驗證指南版本、目標及離線產物。
- check:app 檢查頁面與快捷入口、功能目錄、工具目標、設定預設／分類／控制項、主視窗與桌面偏好預設、DOM ID、aria-controls 與本機依賴，錯誤會令命令失敗。

## 界線與後續驗證

本表是全部來源檔案的模組／具名函式靜態索引；匿名回呼、動態產生的函式不一定列出，並不等同逐行安全審查。既有檔案寫入預覽、版本／身分核對、來源授權及備份流程繼續使用原服務。Windows Everything 索引、Explorer、通知、全域快捷鍵、SMB、DPI 與安裝包仍需實機驗證。main.js、notes.js 與 renderer.js 的職責較多，日後應按本表邊界逐步抽離，避免一次改寫造成檔案或共享流程回歸。

[使用者功能導覽與資料歸屬](function-map-zh-Hant.md) · [UI 與資料整理紀錄](ui-settings-and-data-audit.md)

## 完整來源索引

具名函式／箭頭函式／類別方法名稱由靜態掃描產生，供定位閱讀；以來源實際定義為準。

### 工作區與共享

| 原始檔 | 函式索引／用途 |
| --- | --- |
| [notes-audit.js](../src/notes-audit.js) | `add`、`describe`、`describeField`、`fieldValue`、`importRows`、`links`、`plain`、`preserveUnchanged`、`recordChanges`、`same`、`structureChanges`、`view` |
| [notes-bulk.js](../src/notes-bulk.js) | `copies`、`edit` |
| [notes-files.js](../src/notes-files.js) | `readPackageFile`、`writePackageFile`、`writeWorkspaceFile` |
| [notes-import-files.js](../src/notes-import-files.js) | `packageImportName`、`packageImportPath`、`readImportPackageFile` |
| [notes-location-links.js](../src/notes-location-links.js) | `assertOpenableLocation`、`inspectIntranetLocation`、`inspectLinks`、`inspectLocation`、`locationError`、`locationPath`、`locationType`、`openRecordLink`、`safeLocationOpen` |
| [notes-model.js](../src/notes-model.js) | `activeSheet`、`areaCategory`、`cell`、`clean`、`clipboardText`、`clone`、`createTabular`、`date`、`deletionPlan`、`detailSheets`、`exportPackage`、`fail`、`filterDue`、`fold`、`gridValue`、`id`、`isObject`、`linked`、`live`、`masterTableTree`、`matches`、`mergeDocument`、`meta`、`missingClientDetails`、`normalizeDocument`、`parentField`、`parseCSV`、`parseDelimited`、`parseTSV`、`push`、`readPackage`、`readTabularList`、`recordContext`、`scopedRecords`、`searchRecords`、`searchable`、`sheet`、`sheetDeletionPlan`、`sidebarGroups`、`sortRecords`、`strings`、`suggestMapping`、`tabularExport`、`tabularHeading`、`tabularRows`、`template`、`text`、`unique`、`value`、`writeTabularList` |
| [notes-reference-trash.js](../src/notes-reference-trash.js) | `cleanDraftFolders`、`draftPaths`、`fileKey`、`isLegacyDraftImage`、`managedAttachmentFolder`、`protectedPaths`、`snapshot`、`trashReferences`、`under` |
| [notes-share-commit.js](../src/notes-share-commit.js) | `canonical`、`commitId`、`create`、`hash`、`scopeKey`、`validHash`、`validHead`、`validate` |
| [notes-share-profiles.js](../src/notes-share-profiles.js) | `channel`、`check`、`choose`、`close`、`completeImport`、`configure`、`conflict`、`constructor`、`create`、`emit`、`file`、`folderKey`、`ignore`、`masters`、`name`、`pause`、`publish`、`read`、`reconcile`、`scopeError`、`select`、`status`、`tick` |
| [notes-share-worker.js](../src/notes-share-worker.js) | `handle`、`packageIdentity`、`perform`、`readBounded`、`reply`、`safeFolder`、`validateFolder` |
| [notes-share.js](../src/notes-share.js) | `accept`、`accepted`、`action`、`candidate`、`check`、`choose`、`close`、`completeImport`、`configure`、`emit`、`finish`、`ignore`、`isOlderRelease`、`locallyChanged`、`publish`、`read`、`receive`、`receiveStatus`、`run`、`save`、`start`、`status`、`stop`、`tick` |
| [notes-shared-merge.js](../src/notes-shared-merge.js) | `baseline`、`canonical`、`constructor`、`contentDigest`、`describe`、`digest`、`displayValue`、`fieldHashes`、`hashes`、`identity`、`index`、`indexObject`、`matches`、`merge`、`mergeFields`、`older`、`patch`、`remoteChanged`、`sameVersion`、`structure`、`valueKey` |
| [notes-sharing-model.js](../src/notes-sharing-model.js) | `managedSheets`、`merge`、`project`、`receivingScope`、`scope`、`shareSnapshot` |
| [notes-sharing.css](../src/notes-sharing.css) | 版面、主題與互動狀態樣式 |
| [notes-sheet-change.js](../src/notes-sheet-change.js) | `apply`、`populated`、`removedColumns` |
| [notes-store.js](../src/notes-store.js) | `addTemplate`、`applyCustomTemplate`、`backup`、`batchAreas`、`batchSheets`、`batchTrash`、`bulkCommit`、`bulkPreview`、`cancelPreview`、`close`、`completeClientDetails`、`constructor`、`createDraft`、`deleteDraft`、`draft`、`draftAttachmentPaths`、`draftList`、`duplicateRecord`、`exportPreview`、`get`、`hasSharedBase`、`history`、`importDetails`、`isUNC`、`key`、`planImport`、`removeArea`、`restoreCommit`、`restoreHistory`、`restorePreview`、`saveArea`、`saveCopies`、`saveDraft`、`saveSharedBase`、`saveSheet`、`sharedBase`、`sheetCommit`、`sheetPreview`、`tabularCommit`、`tabularFileLinks`、`tabularPaths`、`tabularPreview`、`tabularPreviewIntranet`、`takePreview`、`trash`、`updateCells` |
| [notes-table-state.js](../src/notes-table-state.js) | `attachmentLocation`、`attachmentName`、`autoTracks`、`cardNeighbor`、`choiceTone`、`compactExcerpt`、`filter`、`headerPins`、`normalizeFilter`、`normalizeFilters`、`normalizeViewModes`、`privateSummary`、`recordTags`、`selection`、`statusField`、`statusOptions`、`summaryKeys`、`toolbarExpanded`、`viewGroup`、`viewKey`、`workspaceLayout`、`workspaceProfile` |
| [notes-tools-store.js](../src/notes-tools-store.js) | `bookmarkKey`、`bookmarkTags`、`change`、`cleanTemplate`、`clearStickerPins`、`constructor`、`contactText`、`get`、`manageBookmarkTag`、`normalizeTools`、`pin`、`remove`、`renameView`、`saveTemplate`、`saveView`、`setBookmark`、`setBookmarkTags`、`setFileStickerPin`、`setLogPin`、`view`、`workspaceItems` |
| [notes-web-links.js](../src/notes-web-links.js) | `openRecordWebsite` |
| [notes-xlsx.js](../src/notes-xlsx.js) | `add`、`encodeExcelText`、`excelColumn`、`excelDate`、`parse`、`readSpreadsheetFile`、`readXlsx`、`relation`、`writeXlsx`、`xml` |
| [notes.css](../src/notes.css) | 版面、主題與互動狀態樣式 |
| [notes.js](../src/notes.js) | `$`、`accepted`、`action`、`activeSort`、`addDirect`、`addLocations`、`appendCardFooterFields`、`appendLocation`、`applySearchDefault`、`applyTransfer`、`applyView`、`area`、`arrangeCards`、`batchDelete`、`bindCardDragSource`、`bindCardDrop`、`bindRecordKeys`、`buildLinkPickers`、`bulkValue`、`button`、`cardFieldList`、`cardFooterFields`、`cardFooterValue`、`cardStatusField`、`changeBookmark`、`chooseRecord`、`chooseShareFolder`、`chooseSheet`、`clearBulkPreview`、`clearChecks`、`clearSearch`、`clearView`、`closeOnCommand`、`configureBulkTargets`、`configureRecordTargets`、`confirm`、`confirmDeleteEntries`、`confirmTrash`、`contextAction`、`copyRecordText`、`currentShareProfile`、`currentView`、`display`、`doc`、`drawCardFieldRows`、`dropPathKey`、`dropRecord`、`edit`、`editArea`、`editRecord`、`editSheet`、`el`、`emptyDetail`、`ensureCurrentSheet`、`finishCardDrag`、`finishRecord`、`finishSheetSave`、`focusGrid`、`forExistingSheets`、`formOnly`、`gridDestination`、`historyTime`、`importDefaultKey`、`inHeader`、`indexes`、`init`、`initBulk`、`initCardSettings`、`initSheetReview`、`inspectShareVersion`、`invalidateTable`、`invalidateTransfer`、`isDetail`、`list`、`loadImportFile`、`loadTableFile`、`masterSheet`、`navigate`、`navigationBlocked`、`openBulkEdit`、`openCard`、`openCardSettings`、`openContext`、`openDialogs`、`openGridOverview`、`openLinkPicker`、`openOrganize`、`openSearchTarget`、`openShare`、`openTabular`、`openTransfer`、`orderedCardFields`、`organizeCount`、`paint`、`paintChoices`、`paste`、`pickRecord`、`picker`、`prefs`、`previewShared`、`publishCurrentShare`、`publishShare`、`recordCheckbox`、`recordClick`、`recordDirectPaths`、`refresh`、`relatedBadge`、`rememberDetail`、`rememberLinkChoices`、`rememberLongTextSize`、`render`、`renderArea`、`renderAreaMasters`、`renderAudit`、`renderBookmark`、`renderCardFields`、`renderCardPreview`、`renderCards`、`renderColors`、`renderCurrent`、`renderCurrentShare`、`renderDetail`、`renderDropTransfer`、`renderFields`、`renderFlatSidebar`、`renderGrid`、`renderImportHelp`、`renderMasterContext`、`renderNotePreview`、`renderPanelSummary`、`renderPendingShare`、`renderRecordFiles`、`renderSelection`、`renderShare`、`renderShareScopes`、`renderSharedConflicts`、`renderSidebar`、`renderStatusControls`、`renderTable`、`renderTableMapping`、`renderToolControls`、`renderToolLists`、`renderTransfer`、`renderWebsiteField`、`requestTemplate`、`resetLongTextObserver`、`resetPastedTable`、`resumeDetail`、`returnToMaster`、`run`、`saveLongTextSizes`、`searchScope`、`select`、`selectArea`、`selectFilteredRecords`、`selectShareProfile`、`setFormTab`、`setLinkMode`、`setTableRows`、`setViewMode`、`shareSwitchBusy`、`showHistory`、`showRecordOverview`、`showShareProfile`、`showSharedUpdate`、`showSheetReview`、`sidebarGroupOpen`、`sidebarMasterResults`、`sidebarSheetButton`、`snippetCustomer`、`sortHeader`、`stageRecordPaths`、`statusPatch`、`statusState`、`update`、`updateBatchPreview`、`updateRecordTargetCount`、`values`、`viewMode`、`viewModePatch`、`viewSheet`、`viewState` |
| [share-receive-ui.js](../src/share-receive-ui.js) | `$`、`init`、`pendingSources`、`render` |
| [share-view-model.js](../src/share-view-model.js) | `changed`、`filterRecords`、`identity`、`packageInfo`、`short` |
| [structured-note-model.js](../src/structured-note-model.js) | `format`、`isType`、`normalize`、`ordered`、`summary` |
| [structured-note-ui.js](../src/structured-note-ui.js) | `button`、`editor`、`insert`、`move`、`node`、`notify`、`redraw`、`updateState`、`updateSummary`、`value`、`view` |
| [structured-note.css](../src/structured-note.css) | 版面、主題與互動狀態樣式 |
### 主視窗與共用基礎

| 原始檔 | 函式索引／用途 |
| --- | --- |
| [app-help.js](../src/app-help.js) | `$`、`blocked`、`close`、`init`、`navigate`、`open`、`render`、`showFinder`、`showGuide` |
| [app-layout.css](../src/app-layout.css) | 版面、主題與互動狀態樣式 |
| [app-navigation.js](../src/app-navigation.js) | `closeMore`、`configure`、`create`、`filterMore`、`show`、`updateMore` |
| [bounded-file-read.js](../src/bounded-file-read.js) | `readStableBytes`、`readStableBytesAsync`、`same` |
| [checkbox-migration.js](../src/checkbox-migration.js) | `convertCheckboxes` |
| [compare-archive.js](../src/compare-archive.js) | `add`、`inspect`、`mappings`、`scan`、`verify` |
| [compare-content-ui.js](../src/compare-content-ui.js) | `button`、`decode`、`describe`、`el`、`excel`、`filter`、`images`、`menu`、`move`、`pixels`、`render` |
| [compare-content.js](../src/compare-content.js) | `dimensions`、`finish`、`imageHeader`、`inspectPair`、`spreadsheets`、`verify` |
| [compare-delivery.js](../src/compare-delivery.js) | `apply`、`get`、`prepare` |
| [compare-duplicates.js](../src/compare-duplicates.js) | `check`、`collect`、`duplicates` |
| [compare-exclusions.js](../src/compare-exclusions.js) | `compile`、`fold`、`glob`、`matches`、`preview` |
| [compare-rules-ui.js](../src/compare-rules-ui.js) | `add`、`all`、`bar`、`check`、`drawQuick`、`exchange`、`library`、`lines`、`preview`、`primary`、`replace`、`run`、`safeName`、`save`、`saved`、`select`、`snapshot`、`table`、`update`、`valid`、`validate` |
| [compare-settings.js](../src/compare-settings.js) | `category`、`confirm`、`importer`、`preview`、`read`、`validateMappings` |
| [compare-workbook.js](../src/compare-workbook.js) | `compare`、`only`、`read`、`requireValid`、`rich`、`workbook` |
| [context-surface-view.js](../src/context-surface-view.js) | `make`、`place`、`showActions` |
| [context-surface.html](../src/context-surface.html) | 視窗／頁面結構及本機資源引用 |
| [context-surface.js](../src/context-surface.js) | `closePopup`、`coordinate`、`finish`、`native`、`popup`、`validCaption` |
| [diagnostic-log.js](../src/diagnostic-log.js) | `clear`、`entries`、`escape`、`exportData`、`files`、`masked`、`prepareFolder`、`prune`、`scrub`、`settings`、`status`、`text` |
| [diagnostics-runtime.js](../src/diagnostics-runtime.js) | `report` |
| [diagnostics-settings.js](../src/diagnostics-settings.js) | `$`、`init`、`refresh`、`render`、`run` |
| [document-preview.js](../src/document-preview.js) | `allowedPreviewRequest`、`close`、`decodePreview`、`escape`、`isPreviewImage`、`isSourcePreview`、`previewKind`、`previewLimit`、`previewType`、`readPreview`、`readSelectedPreview`、`show`、`showContent`、`showData` |
| [explorer-selection.js](../src/explorer-selection.js) | `restore`、`revealSelection` |
| [function-directory.js](../src/function-directory.js) | `search` |
| [graphite-theme.css](../src/graphite-theme.css) | 版面、主題與互動狀態樣式 |
| [home-model.js](../src/home-model.js) | `name`、`recordItem`、`snapshot` |
| [home.css](../src/home.css) | 版面、主題與互動狀態樣式 |
| [home.js](../src/home.js) | `$`、`button`、`changed`、`init`、`list`、`openCustomize`、`openFeature`、`prefs`、`refresh`、`render`、`renderDirectory`、`renderDraft`、`renderLayoutControls`、`target` |
| [image-ocr-menu.js](../src/image-ocr-menu.js) | `imageOcrMenu`、`install`、`item`、`message` |
| [image-ocr-preload.js](../src/image-ocr-preload.js) | 宣告、設定或共用模型 |
| [index.html](../src/index.html) | 視窗／頁面結構及本機資源引用 |
| [intranet-path.js](../src/intranet-path.js) | `assertIntranetPath`、`hostKey`、`isUNC`、`isValidated`、`privateAddress`、`run`、`uncServer`、`withIntranetPaths` |
| [ipc-sender.js](../src/ipc-sender.js) | `applicationRoots`、`key`、`matchesPage`、`ownsPage`、`pageURL`、`senderIssue` |
| [launch-navigation.js](../src/launch-navigation.js) | `itemArguments`、`launchArguments`、`launchTarget` |
| [list-pagination.js](../src/list-pagination.js) | `paginate` |
| [location-options.js](../src/location-options.js) | 宣告、設定或共用模型 |
| [main.js](../src/main.js) | `actOnTool`、`actionBinding`、`actionBindings`、`applyMainBounds`、`bounded`、`bytes`、`captureController`、`checkSnippetShortcuts`、`checkTool`、`closeFloatingMenu`、`closeSnippetPicker`、`completeShellHandoff`、`configureDesktop`、`configuredQuick`、`confirmBatch`、`confirmTrackedBatch`、`confirmTrackedTrash`、`confirmTrash`、`copyLaunchItem`、`createSnippetPicker`、`createWindow`、`deliverLaunch`、`draftNotes`、`dropCapture`、`endShortcutRecording`、`fileOperation`、`finishRenameJob`、`floatingAction`、`floatingSearchController`、`floatingTags`、`focusMain`、`go`、`handle`、`hideFloating`、`historyFile`、`invalidateNotesImport`、`invalidateSharedImport`、`isSnippetMenu`、`item`、`journal`、`keepFloatingAfterQuick`、`launchWithShell`、`log`、`logSnippetShortcutStatus`、`loggedInvocation`、`menuLabel`、`monitorException`、`move`、`navigateWorkspace`、`newWorkspaceMaster`、`notesChanged`、`notesStore`、`notifyFavorites`、`onError`、`openBrowserSnippet`、`openDrafts`、`openFavorite`、`openInMainWindow`、`openMainTool`、`openParameterPicker`、`openPromptBuilder`、`openQuickSearch`、`openQuickToolMenu`、`openSnippetSelection`、`openToolOverlay`、`outputDialog`、`overlayAction`、`parameterMenuLabel`、`performMovePlan`、`popupFloatingMenu`、`preparePasteWorker`、`quote`、`readHistory`、`receiveFavorites`、`recoverFloatingPins`、`refreshSnippetShortcuts`、`registerShortcut`、`rememberAuxSize`、`renameProgress`、`reportFloatingBatch`、`reportSnippetPasteFailure`、`resolve`、`resolveTrackingLaunch`、`restoreDesktopStickers`、`runShortcutQuickAction`、`saveHistory`、`saveToolLayout`、`saveWorkspaceRecord`、`searchLocalData`、`secureWindow`、`send`、`sendDraftSelection`、`shareIdle`、`shellHandoffActive`、`showCategories`、`showFloating`、`showMonth`、`showStickerMenu`、`showTagMenu`、`showToolRows`、`snippetInboxFolder`、`snippetMenuGroups`、`snippetPickerParameters`、`snippetPickerRow`、`startApp`、`stickerMenuItems`、`syncFavoriteMoves`、`toggle`、`toolsChanged`、`toolsStore`、`trackingChanged`、`undoJournalOperation`、`updateSharedNotification`、`validatedLinkPaths`、`workspaceAttachmentSheet`、`workspaceImages` |
| [menu-dismiss.js](../src/menu-dismiss.js) | `closeOutside` |
| [navigation-model.js](../src/navigation-model.js) | `known`、`normalize`、`normalizeTarget` |
| [navigation-settings.js](../src/navigation-settings.js) | `mount`、`render` |
| [offline-policy.js](../src/offline-policy.js) | `allowedRequest`、`assertLocalPath`、`assertSafeOpen`、`installOfflinePolicy` |
| [open-file-input.js](../src/open-file-input.js) | `openFileInput` |
| [operation-journal.js](../src/operation-journal.js) | `begin`、`complete`、`constructor`、`enqueue`、`list`、`markUndone`、`read`、`rebase`、`recover`、`undoable`、`update`、`write` |
| [operation-ui.css](../src/operation-ui.css) | 版面、主題與互動狀態樣式 |
| [operation-ui.js](../src/operation-ui.js) | `$`、`close`、`create`、`receive`、`render`、`show`、`visibilityChanged` |
| [organize-condition-editor.js](../src/organize-condition-editor.js) | `action`、`count`、`drawGroup`、`drawLeaf`、`element`、`insert`、`label`、`mark`、`mount`、`noValue`、`numeric`、`paint`、`preset`、`remove`、`renderValue`、`replace`、`reset`、`select`、`update`、`validate`、`value` |
| [packaged-check.js](../src/packaged-check.js) | `blocked`、`byId`、`isolate`、`reason`、`rejected`、`run`、`snapshot`、`state`、`verify`、`view`、`wait` |
| [paste-target-session.js](../src/paste-target-session.js) | `close`、`get`、`observe` |
| [physical-fs.js](../src/physical-fs.js) | 宣告、設定或共用模型 |
| [preload.js](../src/preload.js) | `invoke`、`listener`、`notifyOperation` |
| [prompt-builder-layout.js](../src/prompt-builder-layout.js) | `actualSize`、`bind`、`coordinate`、`current`、`finish`、`mount`、`render`、`renderSize`、`saveBackground`、`saveSize`、`show`、`update` |
| [prompt-builder-model.js](../src/prompt-builder-model.js) | `addDevelopmentChecklist`、`applyPreset`、`applyTemplate`、`backup`、`bullets`、`changeLanguage`、`defaultState`、`generate`、`gitBase`、`gitUrl`、`isGroupOpen`、`normalize`、`normalizeAppearance`、`normalizeGitUrl`、`normalizeLibrary`、`normalizeViewGroups`、`readBackup`、`rememberableGitUrl`、`selected`、`setupOnly`、`templateState`、`validBackground`、`viewSize` |
| [prompt-builder-preload.js](../src/prompt-builder-preload.js) | `invoke` |
| [prompt-builder-store.js](../src/prompt-builder-store.js) | `apply`、`create`、`flush`、`hydrate`、`persist`、`publish`、`replace`、`saveDraft`、`saveLocal` |
| [prompt-builder-ui.js](../src/prompt-builder-ui.js) | `$`、`appendField`、`applySelectedTemplate`、`button`、`chooseDelivery`、`chooseFile`、`closePanel`、`copy`、`describeTemplate`、`edit`、`editDelivery`、`focusEditor`、`legacyBackup`、`loadRules`、`mount`、`notice`、`pane`、`pasteRequirements`、`received`、`refresh`、`refreshGitMemory`、`refreshRules`、`renderDraft`、`renderLibrary`、`renderOptions`、`run`、`saveCurrentTemplate`、`saveGitMemory`、`selectedTemplate`、`switchEditorPreview`、`sync`、`syncGroups`、`toggleGroup`、`usePreset` |
| [prompt-builder-view.js](../src/prompt-builder-view.js) | 宣告、設定或共用模型 |
| [prompt-builder.css](../src/prompt-builder.css) | 版面、主題與互動狀態樣式 |
| [prompt-builder.html](../src/prompt-builder.html) | 視窗／頁面結構及本機資源引用 |
| [prompt-builder.js](../src/prompt-builder.js) | `broadcast`、`checkText`、`close`、`dataStore`、`defaults`、`open`、`readRule`、`register`、`renderPromptHtml`、`resetSize`、`rulesFor`、`send` |
| [prompt-library.js](../src/prompt-library.js) | `filter`、`mount`、`select` |
| [quick-actions-model.js](../src/quick-actions-model.js) | `displayOptions`、`entry`、`form`、`normalize` |
| [quick-actions-settings.js](../src/quick-actions-settings.js) | `$`、`actionButton`、`appendOptions`、`displayFields`、`dropOptions`、`edit`、`fields`、`formFields`、`init`、`masters`、`move`、`node`、`persist`、`refresh`、`render`、`renderTagChecks`、`sheet` |
| [record-browser.css](../src/record-browser.css) | 版面、主題與互動狀態樣式 |
| [release-history.js](../src/release-history.js) | 宣告、設定或共用模型 |
| [relocation-job-worker.js](../src/relocation-job-worker.js) | 宣告、設定或共用模型 |
| [relocation-job.js](../src/relocation-job.js) | `done`、`run` |
| [relocation-perform.js](../src/relocation-perform.js) | `perform` |
| [renderer.js](../src/renderer.js) | `$`、`addFromResult`、`append`、`applyFontSize`、`applyRules`、`applyTheme`、`basename`、`bind`、`bindFileSelection`、`choose`、`chooseFiles`、`chooseFolder`、`chosenFiles`、`clearFiles`、`confirmRename`、`describe`、`dirname`、`dragOver`、`dropTarget`、`element`、`enqueuePreview`、`executeRename`、`executeUndo`、`expandGroups`、`exportCSV`、`filterFiles`、`getRules`、`groupHeader`、`grouped`、`init`、`initPresets`、`isFileDrag`、`moveListedSelection`、`norm`、`openLaunchTarget`、`paintPreviewSort`、`previewOrder`、`render`、`renderFiles`、`renderSavedPresets`、`renderTable`、`renderWorkspaceControls`、`saveCollapsedLocations`、`saveRulePreferences`、`selectFiltered`、`setBusy`、`setRuleTab`、`shortDir`、`showDrop`、`showFailure`、`showToast`、`single`、`storeSavedPresets`、`undo`、`updatePreview`、`updateRuleControls`、`visibleGroupRows`、`wireEvents`、`withoutPrefix` |
| [row-context-menu.js](../src/row-context-menu.js) | `done`、`register`、`template` |
| [scheduled-backup.js](../src/scheduled-backup.js) | `tick` |
| [smart-preview-ui.js](../src/smart-preview-ui.js) | `btn`、`call`、`check`、`choose`、`draw`、`el`、`failure`、`find`、`jump`、`locate`、`modal`、`move`、`notice`、`open`、`paint`、`preferences`、`reader`、`route`、`row`、`save`、`select`、`settings`、`shell`、`shortcut`、`zoom` |
| [smart-preview.css](../src/smart-preview.css) | 版面、主題與互動狀態樣式 |
| [smart-preview.js](../src/smart-preview.js) | `candidate`、`classify`、`editorLocations`、`openEditor`、`readInline`、`request`、`route`、`signedCode`、`verifiedEditor` |
| [sticker-settings.js](../src/sticker-settings.js) | `$`、`choices`、`enabled`、`init`、`pin`、`pinTag`、`refresh`、`renderCounts`、`renderHeader`、`status`、`sync` |
| [studio-find.js](../src/studio-find.js) | `focus`、`schedule`、`target`、`update`、`visible` |
| [studio-layout.css](../src/studio-layout.css) | 版面、主題與互動狀態樣式 |
| [studio-ux.css](../src/studio-ux.css) | 版面、主題與互動狀態樣式 |
| [style.css](../src/style.css) | 版面、主題與互動狀態樣式 |
| [table-selection.js](../src/table-selection.js) | `add`、`begin`、`bind`、`choose`、`clear`、`control`、`create`、`editable`、`enhance`、`guard`、`modifier`、`paint`、`primary`、`range`、`reorder`、`selectAll`、`sort` |
| [text-compare-engine.js](../src/text-compare-engine.js) | `compare`、`decode`、`edits`、`encode`、`equalLines`、`gap`、`key`、`normalizeEol`、`orderedParts`、`prepareLines`、`preview`、`threeWay` |
| [text-compare-ipc.js](../src/text-compare-ipc.js) | `checkedText`、`chooserDirectory`、`compareInWorker`、`identity`、`issueComparisonPair`、`listFolder`、`outputPath`、`pick`、`readBytes`、`register`、`remember`、`removeTemp`、`slotValid`、`snapshot`、`verifySession`、`verifySnapshot`、`writeExclusive`、`writeMergedFile` |
| [text-compare-merge.js](../src/text-compare-merge.js) | `append`、`compose`、`ending`、`preferredEnding`、`strip`、`summary`、`valid`、`validate` |
| [text-compare-scroll.js](../src/text-compare-scroll.js) | `cancelPending`、`configure`、`create`、`estimate`、`fallback`、`headerHeight`、`height`、`jump`、`locate`、`refresh`、`remeasure`、`render`、`rowIndex`、`schedule`、`scroll`、`set`、`setSpacers`、`spacer`、`updateOffsets` |
| [text-compare-ui.js](../src/text-compare-ui.js) | `$`、`action`、`activate`、`alignPreview`、`append`、`appendLine`、`applyLayout`、`applyReading`、`applyWrap`、`ask`、`beginReview`、`both`、`button`、`byBlock`、`canDiscardReview`、`canLeave`、`canWrite`、`change`、`chooseAll`、`chooseBlock`、`chooseRow`、`clear`、`clearFolder`、`clearSide`、`clipboardSide`、`close`、`closeEditor`、`codeLayer`、`commitEdit`、`compare`、`conditions`、`confirmEmpty`、`context`、`coordinate`、`copy`、`copySide`、`deactivate`、`decisionKey`、`decorate`、`describe`、`detail`、`dismiss`、`dragMap`、`dropdown`、`editInputs`、`editNotice`、`element`、`endReview`、`ending`、`errorInEditor`、`field`、`fillLineDetail`、`findNext`、`fitDetail`、`focusMode`、`foldRow`、`fresh`、`goLive`、`goWord`、`gotoLine`、`grip`、`hasFiles`、`hasSource`、`highlight`、`historyStep`、`icon`、`inline`、`inspectDraft`、`installComparison`、`isStagedReview`、`isZipReview`、`jumpUnresolved`、`keyboard`、`label`、`langPicker`、`leaveZip`、`lineAt`、`lineTop`、`list`、`locateSources`、`location`、`longLineDifference`、`make`、`manage`、`mapRow`、`markActive`、`marks`、`menu`、`mergeOptions`、`metadata`、`modify`、`mountWorkspace`、`numberAt`、`onFilesSelected`、`open`、`openEditor`、`openJob`、`openReviewPreview`、`openRowMenu`、`openZip`、`outputReview`、`paintCode`、`paintPair`、`panel`、`paste`、`pendingPath`、`persist`、`positionLabel`、`positive`、`prepareDraft`、`print`、`protect`、`ratio`、`read`、`ready`、`record`、`redraw`、`refresh`、`rememberDecision`、`render`、`renderControls`、`renderFolder`、`renderPage`、`renderResults`、`renderReview`、`replaceText`、`resetResult`、`resetWidth`、`resize`、`resultRow`、`reveal`、`reviewBlock`、`reviewChanged`、`reviewCounts`、`reviewError`、`reviewLabels`、`reviewOutputStatus`、`reviewRange`、`reviewReady`、`rowAt`、`run`、`saveJob`、`saveLayout`、`saveSources`、`scanFind`、`schedulePreview`、`scroll`、`searchDetail`、`searchDraft`、`select`、`selectDifference`、`selectFolder`、`selectedPath`、`setError`、`setFile`、`setNotice`、`setupReading`、`shortcuts`、`showAudit`、`showFind`、`showLine`、`showLogDetail`、`showMapViewport`、`showPreferences`、`showSources`、`showSync`、`sideTitle`、`slot`、`startStandaloneReview`、`status`、`stepDecision`、`stopLive`、`storedLocation`、`stripEnding`、`sync`、`syncResult`、`syncReview`、`syncSettings`、`syncShell`、`targetSide`、`targets`、`toggle`、`transfer`、`update`、`updateDetail`、`updateFindCount`、`updateMoves`、`valid`、`validate`、`write`、`writeMemory` |
| [text-compare-view.js](../src/text-compare-view.js) | `addGap`、`contextRows`、`differenceMap`、`dimension`、`first`、`inlineDifference`、`logRecord`、`logSummary`、`nearestDifference`、`normalize`、`offsetsFor`、`rowAt`、`visibleRange` |
| [text-compare.css](../src/text-compare.css) | 版面、主題與互動狀態樣式 |
| [text-workspace.css](../src/text-workspace.css) | 版面、主題與互動狀態樣式 |
| [text-workspace.js](../src/text-workspace.js) | `add`、`align`、`describe`、`detect`、`displaySlot`、`features`、`metrics`、`moved`、`pattern`、`ranges`、`replaceBlock`、`scan`、`score`、`tokens` |
| [theme.js](../src/theme.js) | 宣告、設定或共用模型 |
| [themes.css](../src/themes.css) | 版面、主題與互動狀態樣式 |
| [toolbox-model.js](../src/toolbox-model.js) | `get` |
| [upgrades.css](../src/upgrades.css) | 版面、主題與互動狀態樣式 |
| [user-guide-model.js](../src/user-guide-model.js) | `progress`、`search` |
| [user-guide-ui.js](../src/user-guide-ui.js) | `button`、`filter`、`mount`、`persist`、`update` |
| [user-guide.css](../src/user-guide.css) | 版面、主題與互動狀態樣式 |
| [web-link-model.js](../src/web-link-model.js) | `links`、`normalize`、`valid` |
| [workflow-guide-model.js](../src/workflow-guide-model.js) | 宣告、設定或共用模型 |
| [workflow-hub.css](../src/workflow-hub.css) | 版面、主題與互動狀態樣式 |
| [workflow-hub.js](../src/workflow-hub.js) | `args`、`button`、`canLeave`、`chosen`、`detail`、`discardChanges`、`disclosure`、`doc`、`el`、`explanations`、`fields`、`filterRecords`、`go`、`input`、`invalidate`、`isVisible`、`message`、`mount`、`ocr`、`open`、`openModal`、`output`、`paint`、`render`、`renderGuide`、`requestClose`、`rules`、`run`、`scan`、`section`、`select`、`selectionContext`、`sheets`、`showDetails`、`snippets`、`sourceTools`、`syncRecord`、`trackEditor`、`watch` |
| [workflow-ipc.js](../src/workflow-ipc.js) | `ensure`、`registerWorkflow` |
| [workflow-model.js](../src/workflow-model.js) | `condition`、`definition`、`evaluate`、`evaluateNode`、`expand`、`id`、`ids`、`legacyRule`、`matches`、`needsParameterForm`、`parameters`、`prepare`、`text`、`values` |
| [workflow-service.js](../src/workflow-service.js) | `constructor`、`remember`、`select`、`selection`、`snippet`、`snippetFields`、`state`、`take`、`token` |
| [workflow-store.js](../src/workflow-store.js) | `change`、`constructor`、`empty`、`normalize`、`read` |
| [workspace-206.css](../src/workspace-206.css) | 版面、主題與互動狀態樣式 |
| [workspace-206.js](../src/workspace-206.js) | `$`、`active`、`activeViewChip`、`add`、`apply`、`attachment`、`button`、`change`、`colors`、`command`、`commit`、`copy`、`current`、`customize`、`decorate`、`detail`、`disclosure`、`draggable`、`editorField`、`editorFile`、`editorMode`、`editorTags`、`el`、`entry`、`fileName`、`fire`、`fitPins`、`foldedMenu`、`formSpan`、`group`、`header`、`hide`、`icon`、`iconOf`、`init`、`initAppearance`、`initEditor`、`initRecordTools`、`initToolbar`、`inlineClear`、`item`、`menu`、`migrate`、`modern`、`moreMenu`、`move`、`nav`、`open`、`openAppearance`、`page`、`pages`、`paint`、`pins`、`preference`、`prepareEditor`、`pressed`、`readButton`、`readText`、`refresh`、`render`、`renderPins`、`renderTags`、`reorder`、`resetEditor`、`savePins`、`saveTable`、`search`、`select`、`setSide`、`show`、`showPaths`、`side`、`submit`、`sync`、`syncAppearance`、`titleOf`、`unavailable`、`update`、`updateLinks`、`viewDialog`、`viewsMenu` |
| [workspace-images-ui.js](../src/workspace-images-ui.js) | `create`、`displayImage`、`figure`、`gallery`、`node`、`paste`、`render`、`reset`、`showFrame`、`step`、`zoom` |
| [workspace-images.js](../src/workspace-images.js) | `bytes`、`constructor`、`prepare`、`read`、`sheetFolder`、`withImages`、`workspaceFilesRoot` |
| [workspace.css](../src/workspace.css) | 版面、主題與互動狀態樣式 |
| [xlsx-parts.js](../src/xlsx-parts.js) | `content`、`decodeExcelText`、`lname`、`preflight` |
| [zip-batch-ui.js](../src/zip-batch-ui.js) | `$`、`addSources`、`appendOutputs`、`button`、`clearPasswords`、`columns`、`controls`、`create`、`describeMode`、`extend`、`fileCell`、`folderRows`、`folderSummary`、`invalidate`、`isZip`、`key`、`loadJob`、`loadSet`、`name`、`node`、`on`、`onTrackingKey`、`options`、`passwordFor`、`previewSources`、`query`、`recycle`、`rememberSelection`、`rememberSources`、`renderFolder`、`renderHeaders`、`renderPreview`、`renderResult`、`renderSources`、`renderTracking`、`resetSelection`、`restoreSelection`、`selectClick`、`selectRows`、`settings`、`sort`、`sourcePaths`、`sourceSort`、`syncFolder`、`syncSourceSets`、`syncTarget`、`syncTracking`、`toggle`、`trackingRows`、`trackingSummary`、`update` |
| [zip-create-ui.js](../src/zip-create-ui.js) | `$`、`activate`、`clearPreview`、`config`、`controls`、`create`、`filterPreview`、`filterSource`、`lines`、`loadSource`、`node`、`on`、`option`、`renderPaths`、`renderPreviewPage`、`renderProfiles`、`renderTargets`、`ruleName`、`select`、`syncChecks`、`useTarget` |
| [zip-create.js](../src/zip-create.js) | `addFile`、`checkSize`、`create`、`creationService`、`diskKey`、`escapeRegex`、`folder`、`format`、`identity`、`outputBase`、`pad`、`preview`、`publish`、`readUint8Array`、`reservedNames`、`rules`、`scan`、`settings`、`skip`、`sourceItems`、`transform`、`verifyLarge`、`walk`、`writeArchive` |
| [zip-history.js](../src/zip-history.js) | `act`、`add`、`all`、`badge`、`call`、`change`、`choose`、`detail`、`draw`、`exportRows`、`field`、`flash`、`hide`、`label`、`mount`、`notice`、`paint`、`safe`、`scopes`、`show`、`tone`、`width` |
| [zip-jobs.js](../src/zip-jobs.js) | `candidates`、`excluded`、`match`、`select` |
| [zip-preferences.js](../src/zip-preferences.js) | `field`、`filter`、`group`、`identify`、`key`、`policy`、`put`、`read`、`risk`、`settings`、`snapshots`、`stage`、`summary`、`update` |
| [zip-runner.js](../src/zip-runner.js) | `cell`、`click`、`commitJob`、`common`、`configure`、`context`、`copyFiles`、`directories`、`draftButtons`、`draw`、`effective`、`exportRows`、`filterBatch`、`find`、`group`、`hide`、`history`、`invoke`、`jobs`、`keys`、`mb`、`migrate`、`parent`、`pathFor`、`preview`、`progress`、`remember`、`renderGroup`、`report`、`revealDir`、`run`、`saveDraft`、`seconds`、`select`、`show`、`split`、`summary`、`validLocation`、`visible` |
| [zip-update-browser.js](../src/zip-update-browser.js) | `check`、`clear`、`inside`、`parent`、`read`、`resolve`、`snapshot` |
| [zip-update-ipc.js](../src/zip-update-ipc.js) | `batchDefaultPath`、`batchSources`、`batchTargetState`、`browseBatchFolder`、`choose`、`createProfiles`、`existing`、`index`、`loadZip`、`menuEntry`、`open`、`readLocation`、`refreshBatchFolder`、`refreshLocations`、`register`、`rememberedPaths`、`saveCreateProfiles`、`setBatchTarget`、`sourceSets`、`state`、`target`、`targetState`、`validateBatchTarget` |
| [zip-update-tree.js](../src/zip-update-tree.js) | `build`、`compare`、`compress`、`flatten`、`page`、`values` |
| [zip-update-ui.js](../src/zip-update-ui.js) | `$`、`action`、`activateMode`、`askPassword`、`bindEntryMenu`、`bindPanelResize`、`brief`、`browserRows`、`checkRows`、`chooseCompare`、`clear`、`compare`、`compareMembers`、`compareSelection`、`controls`、`coordinate`、`currentRows`、`currentSize`、`decide`、`expandMatching`、`flat`、`hideDrop`、`invalidate`、`isFileDrag`、`jump`、`label`、`load`、`loadOnly`、`makeTree`、`mark`、`members`、`name`、`node`、`on`、`options`、`persistView`、`readTargetOnly`、`redraw`、`refresh`、`refreshLocations`、`render`、`renderBrowser`、`renderComparison`、`renderHistory`、`renderPanelSize`、`renderResults`、`renderTargetOnly`、`renderTargetOptions`、`report`、`resize`、`restore`、`runTask`、`saveView`、`show`、`showMode`、`size`、`snapshot`、`stage`、`switchMode`、`switchTarget`、`sync`、`temporary`、`textCompareAction`、`update`、`useTarget` |
| [zip-update-view.js](../src/zip-update-view.js) | `browserRows`、`compare`、`dimension`、`normalize`、`text` |
| [zip-update.css](../src/zip-update.css) | 版面、主題與互動狀態樣式 |
| [zip-update.js](../src/zip-update.js) | `apply`、`archiveIdentity`、`auditBackup`、`cancel`、`check`、`compareStructure`、`completedBatch`、`destination`、`directoryIdentity`、`emit`、`entryPath`、`extractBatch`、`fingerprint`、`forgetTarget`、`guard`、`historyDestination`、`historyDiff`、`inspectArchive`、`logItem`、`openZip`、`output`、`passwordError`、`preview`、`previewBatch`、`readArchive`、`readJSON`、`readRun`、`readTextSource`、`recycleBatch`、`remember`、`rememberSource`、`removeReviewFile`、`reserveName`、`result`、`same`、`save`、`saveTarget`、`setTarget`、`stageTextReview`、`state`、`textReviewState`、`undo`、`undoPreview`、`within`、`writeJSON`、`zipNameKey` |
| [zip-workspace.css](../src/zip-workspace.css) | 版面、主題與互動狀態樣式 |
| [zip-workspace.js](../src/zip-workspace.js) | `allow`、`applyColumns`、`arrow`、`base`、`broad`、`busyControls`、`button`、`by`、`capture`、`captureDraft`、`captureReading`、`choose`、`collapse`、`command`、`commit`、`copy`、`current`、`decorate`、`dialog`、`draw`、`drop`、`edit`、`failure`、`field`、`find`、`go`、`group`、`ico`、`id`、`item`、`jobMenu`、`launch`、`layout`、`locations`、`make`、`mark`、`mismatch`、`mount`、`move`、`op`、`open`、`paint`、`progress`、`prompt`、`quick`、`refresh`、`rememberFilter`、`rememberTemporary`、`rename`、`reset`、`resize`、`reveal`、`save`、`scene`、`segment`、`setPath`、`settings`、`show`、`showCreate`、`showRule`、`startLoading`、`syncFilter`、`syncFold`、`syncQueue`、`syncSelection`、`syncSetup`、`temporary`、`tick`、`toggle`、`update`、`viewport`、`warn`、`width` |
### 收藏與 Everything

| 原始檔 | 函式索引／用途 |
| --- | --- |
| [everything-209.css](../src/everything-209.css) | 版面、主題與互動狀態樣式 |
| [everything-209.js](../src/everything-209.js) | `actions`、`applyDraft`、`btn`、`by`、`close`、`context`、`decorate`、`div`、`draw`、`drawTree`、`el`、`encodeNode`、`ext`、`field`、`fields`、`filterSide`、`fit`、`helpOpen`、`icon`、`inspect`、`install`、`invoke`、`item`、`kv`、`label`、`leaf`、`match`、`menu`、`narrow`、`option`、`pager`、`paintDetail`、`paintTags`、`reloadTree`、`resetPage`、`resize`、`retryActions`、`reveal`、`save`、`selection`、`setKind`、`showError`、`sideGroup`、`sidebar`、`slice`、`switchTab`、`sync`、`toggle`、`turn`、`types`、`undo`、`update`、`validateTree` |
| [everything-bridge.js](../src/everything-bridge.js) | `cancel`、`cancelTracking`、`choose`、`configure`、`fingerprint`、`instanceName`、`parseResults`、`save`、`selection`、`status` |
| [everything-file-icons.js](../src/everything-file-icons.js) | `constructor`、`icon`、`pump`、`read` |
| [everything-layout.js](../src/everything-layout.js) | `apply`、`autoSize`、`end`、`fit`、`init`、`measure`、`prefs`、`reset`、`set`、`shown`、`sync` |
| [everything-metadata.js](../src/everything-metadata.js) | `cell`、`date`、`parse`、`record` |
| [everything-query.js](../src/everything-query.js) | `buildQuery`、`folderToken`、`normalizeExtensions`、`normalizeQuery`、`searchExpression` |
| [everything-result-columns.js](../src/everything-result-columns.js) | `display`、`formatSize`、`location`、`normalizeColumns`、`normalizeSizeUnit`、`value`、`widths` |
| [everything-result-paths.js](../src/everything-result-paths.js) | `accessReason`、`directory`、`resultPath`、`sharedInspector` |
| [everything-tracking-actions.js](../src/everything-tracking-actions.js) | `cell`、`pathAPI`、`trackingAction`、`trackingBatchStore`、`trackingTrashStore` |
| [everything-tracking-ui.js](../src/everything-tracking-ui.js) | `$`、`action`、`activate`、`blocked`、`button`、`cancelInlineRename`、`changeSelection`、`changeSort`、`chooseColumns`、`columnMenu`、`copyQuery`、`current`、`editTag`、`editor`、`editorQuery`、`filtered`、`init`、`interval`、`keydown`、`load`、`loadIcons`、`menu`、`node`、`open`、`openQuery`、`openTag`、`ordered`、`paintIcons`、`paintSelection`、`previewEditor`、`ready`、`refresh`、`rememberQuery`、`rememberSelection`、`rememberTag`、`rememberedSort`、`remove`、`renameItem`、`renameMode`、`render`、`renderControls`、`renderExpression`、`restoreSelection`、`resultFilter`、`rowMenu`、`save`、`saveItemName`、`saveTag`、`schedule`、`selectPage`、`selectResults`、`selectTag`、`setColumns`、`showCopy`、`showHint`、`shownColumns`、`sizeUnit`、`sorting`、`syncStartQuery`、`tagMenu`、`tagNote`、`toggleTracking`、`updateView`、`visible` |
| [everything-tracking-view.js](../src/everything-tracking-view.js) | `filterRows`、`sortedRows`、`value` |
| [everything-tracking.js](../src/everything-tracking.js) | `apiFor`、`applyMoves`、`cancelRefresh`、`configure`、`entries`、`failed`、`invalidate`、`key`、`list`、`manageTag`、`normalizeRules`、`query`、`queryKey`、`read`、`refresh`、`remove`、`removeFileType`、`removePaths`、`runRefresh`、`save`、`saveFileType`、`selection`、`snapshot`、`validateEntry`、`versionList` |
| [everything-view-settings.js](../src/everything-view-settings.js) | `direction`、`effective`、`normalize`、`normalizeSelections`、`pathKey`、`select`、`sort` |
| [everything-workbench.js](../src/everything-workbench.js) | `$`、`addPaths`、`append`、`button`、`el`、`group`、`option`、`pathFragment`、`pathToken`、`paths`、`recentFolders`、`rememberFolders`、`setup`、`syncCustom`、`syncDates`、`syncProfiles`、`syncRecent`、`syncSizes`、`valid` |
| [everything.js](../src/everything.js) | `$`、`add`、`choose`、`clear`、`close`、`configure`、`controls`、`init`、`open`、`render`、`search`、`selectionUI`、`sync`、`track` |
| [favorites-208.css](../src/favorites-208.css) | 版面、主題與互動狀態樣式 |
| [favorites-208.js](../src/favorites-208.js) | `$`、`action`、`actionProxy`、`activate`、`apply`、`arrangement`、`asIcon`、`attachment`、`btn`、`by`、`calendarDate`、`cards`、`change`、`choice`、`confirmRemoval`、`context`、`density`、`detail`、`exportFiles`、`filter`、`findTags`、`fire`、`fitTags`、`fold`、`grid`、`group`、`help`、`icon`、`identity`、`install`、`latest`、`manageTags`、`newTag`、`node`、`panel`、`panelState`、`picker`、`popup`、`quickPrefs`、`resize`、`row`、`rows`、`save`、`sectionBox`、`selection`、`settings`、`shorten`、`show`、`sourceBadge`、`styleClose`、`sum`、`sync`、`tab`、`tagStrip`、`timestamp`、`toggleSide`、`update`、`used`、`width`、`workspace`、`workspaceDetails` |
| [favorites-batch.js](../src/favorites-batch.js) | `executeBatch`、`locationCount`、`parentPath`、`pathKey`、`prepareBatch`、`windowsPath` |
| [favorites-model.js](../src/favorites-model.js) | `basename`、`columns`、`headingMode`、`hiddenTagCount`、`recentUsage`、`shortenLabel`、`sizeLabel`、`sortItems`、`tagList`、`togglePageSelection`、`typeLabel`、`uniqueContext` |
| [favorites-network.js](../src/favorites-network.js) | `openFavorite` |
| [favorites-store.js](../src/favorites-store.js) | `absolute`、`addPaths`、`addTags`、`applyMoves`、`cleanTags`、`constructor`、`favoriteReference`、`get`、`identity`、`inspectPath`、`inspectPathSnapshot`、`inspectStat`、`list`、`pathKey`、`read`、`readyPaths`、`recordedPaths`、`remove`、`sameIdentity`、`selection`、`single`、`state`、`validateFavorites`、`write` |
| [favorites-trash.js](../src/favorites-trash.js) | `covers`、`executeTrash`、`executeTrashBatch`、`key`、`prepareTrash`、`same`、`snapshot`、`verify`、`within` |
| [favorites.css](../src/favorites.css) | 版面、主題與互動狀態樣式 |
| [favorites.js](../src/favorites.js) | `$`、`activate`、`addPaths`、`basename`、`batchFromMenu`、`busyReason`、`button`、`canNavigate`、`closeChild`、`closeMenu`、`edit`、`editDisplayLabel`、`expand`、`fileDrop`、`fileIcon`、`fillMenu`、`finishTagPrompt`、`groupActions`、`importSelected`、`init`、`loadIcons`、`manageTag`、`menuAt`、`menuKey`、`moveSelected`、`node`、`open`、`openColumns`、`place`、`queuePrompt`、`quickTag`、`refresh`、`render`、`renderColumnEditor`、`renderColumns`、`renderTags`、`reportAdded`、`reportTrash`、`requestBulkOpen`、`requestRemove`、`run`、`selectReplacement`、`selectRow`、`selectionUI`、`setView`、`showItemMenu`、`tagMenu`、`updateContextStatus`、`visibleItems` |
| [workspace-bookmark-model.js](../src/workspace-bookmark-model.js) | `bookmarkTarget`、`index`、`trackingBookmark`、`workspaceBookmarks` |
| [workspace-favorite-detail.js](../src/workspace-favorite-detail.js) | `$`、`button`、`close`、`key`、`node`、`recordBody`、`refresh`、`render`、`show`、`tableBody`、`tags`、`textValue`、`update` |
| [workspace-favorites.js](../src/workspace-favorites.js) | `$`、`action`、`activate`、`apply`、`applyManagedTag`、`bulk`、`choose`、`detail`、`edit`、`editBookmark`、`filterCategory`、`init`、`key`、`manageTag`、`node`、`open`、`openTag`、`positionDialog`、`refilter`、`refresh`、`remove`、`render`、`renderTags`、`restoreFocus`、`saveSort`、`selectRow`、`selectedItems`、`setDialogBusy`、`show`、`sortKey`、`tableRules`、`tagMenu`、`value` |
### 草稿與常用文字

| 原始檔 | 函式索引／用途 |
| --- | --- |
| [browser-snippet-extension/background.js](../src/browser-snippet-extension/background.js) | `showConnectionHelp` |
| [browser-snippet-extension/connection.html](../src/browser-snippet-extension/connection.html) | 視窗／頁面結構及本機資源引用 |
| [browser-snippet-extension/connection.js](../src/browser-snippet-extension/connection.js) | 宣告、設定或共用模型 |
| [draft-actions.js](../src/draft-actions.js) | `act`、`closeApp`、`context`、`handle`、`menuFor`、`noteMenu`、`renameNote`、`rm`、`tagEditor`、`tagInput`、`tokenRemove` |
| [draft-attachments.js](../src/draft-attachments.js) | `addFiles`、`attachMenu`、`chooseFiles`、`cleanName`、`clipboard`、`dataURL`、`decode`、`download`、`drawPDF`、`dropHint`、`dropInfo`、`fileInfo`、`fileRow`、`hintMode`、`importFiles`、`isImg`、`loadImage`、`missing`、`preview`、`problem`、`resizePic`、`rightPane`、`systemOpen`、`uniqueName`、`update` |
| [draft-content.js](../src/draft-content.js) | `caption`、`cut`、`positions` |
| [draft-editor.js](../src/draft-editor.js) | `addDoc`、`addItem`、`askDelete`、`autoHeight`、`block`、`bodyView`、`cloneNote`、`deleteDoc`、`findOpen`、`inputText`、`insert`、`lim`、`list`、`listMeta`、`locate`、`md`、`metaTags`、`paper`、`progress`、`rail`、`remindOf`、`render`、`reorder`、`room`、`scan`、`scopeOpts`、`structured`、`switchDraft`、`syncButtons`、`tasks`、`toolbar`、`tstamp`、`typePick`、`updateMetaTime`、`updateNotice` |
| [draft-export-types.js](../src/draft-export-types.js) | `extension`、`filters` |
| [draft-extra.js](../src/draft-extra.js) | `audit`、`guide`、`idPhoto`、`openBackups`、`populateGuide`、`prepSticky`、`priority`、`rankGuide`、`reviewDefault`、`samePhoto`、`showSticky`、`timeScan`、`v2Action` |
| [draft-file-transfer.js](../src/draft-file-transfer.js) | `copyFile`、`digest`、`inside`、`key`、`scan`、`stat`、`transfer` |
| [draft-flows.js](../src/draft-flows.js) | `bad`、`col`、`commitSend`、`exportNow`、`exportsUI`、`finishSend`、`openRecord`、`pin`、`raw`、`readSend`、`recordList`、`recordView`、`reminder`、`reminderList`、`resolveConflict`、`reviewSend`、`saveReminder`、`sendEdit`、`sendOpen`、`sheetSetup`、`showConflict`、`showExtra`、`startConflict`、`sticky`、`textExport`、`updateHint` |
| [draft-illustrations.js](../src/draft-illustrations.js) | `G`、`boat`、`cliff`、`cloud`、`drawCoast`、`hill`、`p`、`pine`、`rand`、`raster`、`scheduleArt`、`y` |
| [draft-notes-preload.js](../src/draft-notes-preload.js) | `invoke` |
| [draft-notes-ui.js](../src/draft-notes-ui.js) | `closeNative`、`compareRemote`、`defaultTarget`、`deleteNative`、`dirty`、`dispatchNative`、`fromStore`、`go`、`importNative`、`inspectNative`、`itemFields`、`leaf`、`loadParents`、`loadTables`、`loadThumbs`、`makeCopy`、`nativeExtra`、`nativeFailure`、`nativeOCR`、`nativeSend`、`newNative`、`outputNative`、`panelPrefs`、`persist`、`pinNative`、`prepareSamples`、`processEvents`、`readSchedule`、`realTables`、`resolveNative`、`runNative`、`safeMessage`、`scheduleNative`、`start`、`storePrefs`、`syncPins`、`toStore`、`versionOf`、`write` |
| [draft-notes.css](../src/draft-notes.css) | 版面、主題與互動狀態樣式 |
| [draft-notes.html](../src/draft-notes.html) | 視窗／頁面結構及本機資源引用 |
| [draft-notes.js](../src/draft-notes.js) | `attach`、`cancelClose`、`close`、`commit`、`configure`、`constructor`、`data`、`destroy`、`draftText`、`export`、`extraField`、`fileKey`、`image`、`masters`、`open`、`owns`、`paste`、`pngBytes`、`preview`、`remind`、`removeAttachment`、`requestClose`、`save`、`textField`、`updateSettings` |
| [draft-ocr-worker.js](../src/draft-ocr-worker.js) | 宣告、設定或共用模型 |
| [draft-ocr.js](../src/draft-ocr.js) | `boxAll`、`cleanScan`、`clearTimeout`、`drawCrop`、`err`、`finish`、`ocrAlive`、`ocrCount`、`pickScan`、`point`、`readSelection`、`regionChanged`、`replaceOCR`、`runOCR`、`sampleReading`、`scanAction`、`scanMessage`、`scanSource`、`stop`、`stopScan`、`useWindows`、`wireCrop` |
| [draft-scenarios.js](../src/draft-scenarios.js) | `about`、`captureSettings`、`def`、`enterScene`、`keys`、`num`、`openPane`、`sceneDef`、`sel`、`settings` |
| [draft-smart.js](../src/draft-smart.js) | `addBackup`、`anchorPreview`、`backupMeta`、`backupStrip`、`backups`、`bindPhotos`、`bodyPlain`、`customWidth`、`diagnostics`、`end`、`extSafe`、`finish`、`imageOptions`、`inlinePhoto`、`marks`、`mdAction`、`mdHelp`、`mdTools`、`measure`、`more`、`moreSub`、`nextAt`、`paintPhoto`、`photoName`、`pictureSummary`、`quickTime`、`reanchor`、`refKey`、`remNow`、`remoteBody`、`reset`、`setView`、`shiftStyles`、`show`、`showWidth`、`snapshotCut`、`snapshotText`、`sourceSignature`、`timeChoices`、`togglePhoto`、`validTime`、`viewStyle` |
| [draft-ui-base.js](../src/draft-ui-base.js) | `$`、`B`、`I`、`X`、`adjust`、`ask`、`blank`、`changed`、`checkpoint`、`closeDialog`、`closeMenu`、`dialog`、`edit`、`flush`、`hide`、`historyOf`、`layout`、`live`、`marker`、`menu`、`newImage`、`panel`、`rowItem`、`sample`、`save`、`seed`、`split`、`status`、`toast`、`topbar`、`undo` |
| [draft-workspace.js](../src/draft-workspace.js) | `archive`、`choose`、`clean`、`current`、`duplicate`、`expose`、`handlers`、`inspect`、`layout`、`markdown`、`output`、`patch`、`picture`、`probe`、`reconcile`、`recordReminder`、`savePanel`、`scanAssets`、`schedule`、`service`、`setPanel`、`uniqueNames`、`updateReminder` |
| [snippet-browser-host.js](../src/snippet-browser-host.js) | `deliverToApp` |
| [snippet-browser-setup.js](../src/snippet-browser-setup.js) | `installBrowserSnippetExtension`、`refreshBrowserSnippetExtension`、`writeBridge`、`writeBridgeFile` |
| [snippet-capture-preload.js](../src/snippet-capture-preload.js) | 宣告、設定或共用模型 |
| [snippet-capture-ui.js](../src/snippet-capture-ui.js) | `close`、`showError` |
| [snippet-capture.css](../src/snippet-capture.css) | 版面、主題與互動狀態樣式 |
| [snippet-capture.html](../src/snippet-capture.html) | 視窗／頁面結構及本機資源引用 |
| [snippet-capture.js](../src/snippet-capture.js) | `close`、`commit`、`constructor`、`data`、`open`、`openFromShortcut`、`owner`、`snippetContextMenu` |
| [snippet-import.js](../src/snippet-import.js) | `csv`、`key`、`preview` |
| [snippet-list-model.js](../src/snippet-list-model.js) | `categoryLabel`、`categoryOrder`、`group`、`nameOrder`、`preference`、`recentOrder`、`usageOrder` |
| [snippet-paste-worker.js](../src/snippet-paste-worker.js) | `fail`、`start`、`stop` |
| [snippet-paste.js](../src/snippet-paste.js) | `capture`、`close`、`isCurrentTarget`、`paste`、`warm`、`worker` |
| [snippet-picker-model.js](../src/snippet-picker-model.js) | `accentForeground`、`grouped`、`history`、`normalize`、`updateGroups` |
| [snippet-picker-preload.js](../src/snippet-picker-preload.js) | 宣告、設定或共用模型 |
| [snippet-picker-settings.js](../src/snippet-picker-settings.js) | `init`、`receive` |
| [snippet-picker-ui.js](../src/snippet-picker-ui.js) | `activate`、`editParameters`、`failure`、`invalidate`、`navigate`、`persist`、`records`、`selectRow`、`submit` |
| [snippet-picker.css](../src/snippet-picker.css) | 版面、主題與互動狀態樣式 |
| [snippet-picker.html](../src/snippet-picker.html) | 視窗／頁面結構及本機資源引用 |
| [snippet-picker.js](../src/snippet-picker.js) | `bind`、`captureForPicker`、`close`、`constructor`、`data`、`fail`、`fill`、`isLoading`、`owns`、`raise`、`ready`、`report`、`select`、`setGroups` |
| [snippet-selection-inbox.js](../src/snippet-selection-inbox.js) | `discard`、`inboxFile`、`isShown`、`markShown`、`receiveSelection`、`stageSelection` |
| [snippet-selection-message.js](../src/snippet-selection-message.js) | `encodeMessage`、`readMessage`、`selectionFromMessage`、`selectionText` |
| [snippet-selection-reader.js](../src/snippet-selection-reader.js) | `readFocusedText`、`readWindowSelection` |
| [snippet-workspace.css](../src/snippet-workspace.css) | 版面、主題與互動狀態樣式 |
| [snippet-workspace.js](../src/snippet-workspace.js) | `$`、`P`、`accept`、`action`、`activate`、`addVar`、`advanced`、`all`、`backup`、`batchMenu`、`blank`、`by`、`capture`、`categoryDialog`、`changeCat`、`changed`、`chosen`、`closeDlg`、`color`、`connectRecords`、`copyText`、`countUse`、`dbl`、`define`、`del`、`drawDetail`、`drawList`、`editInput`、`editMeta`、`editor`、`exportNow`、`exporting`、`fields`、`focusSearch`、`highlight`、`importUI`、`invalidate`、`joinItems`、`key`、`listVars`、`log`、`mapCols`、`markdown`、`menu`、`merge`、`modal`、`nav`、`parse`、`perform`、`persist`、`picker`、`pin`、`prepare`、`produce`、`pullPreferences`、`put`、`queuePosition`、`readFile`、`rememberPosition`、`render`、`resize`、`restorePosition`、`result`、`reviewImport`、`row`、`rowMenu`、`saveFile`、`saveItem`、`saveSettings`、`scoped`、`search`、`sensitive`、`serialize`、`settingsDialog`、`sidebar`、`stats`、`switchScope`、`sync`、`tableFor`、`toast`、`toggleCheck`、`updatePreview`、`use`、`variable`、`words` |
### 設定與桌面整合

| 原始檔 | 函式索引／用途 |
| --- | --- |
| [desktop-shell.js](../src/desktop-shell.js) | `constructor`、`destroy`、`ensureTray`、`hideFloatingForTray`、`hideToTray`、`loginOptions`、`loginStatus`、`loginSupported`、`matches`、`onClose`、`openLoginSettings`、`openTraySettings`、`refreshTrayMenu`、`registerShortcuts`、`setLogin`、`syncTray` |
| [desktop-state.js](../src/desktop-state.js) | `bounds`、`constructor`、`fitBounds`、`forgetWindow`、`logFilters`、`normalize`、`overlap`、`record`、`remembers`、`replaceSnippetPickerGroups`、`save`、`saveLogFilters`、`saveSnippetPickerGroups`、`saveStickerLayout`、`snippetPickerGroups`、`stickerLayout`、`update`、`validBounds`、`write` |
| [desktop-sticker-model.js](../src/desktop-sticker-model.js) | `appendUrls`、`attachmentLabel`、`attachmentRow`、`colorText`、`desktopLayout`、`draftDetail`、`fieldKey`、`fileKey`、`filePins`、`headingFields`、`headingValue`、`headline`、`locationDetail`、`object`、`pathName`、`recordDetail`、`requireValid`、`settings`、`tableOptions`、`tagDetail`、`tagName` |
| [desktop-sticker-service.js](../src/desktop-sticker-service.js) | `addDraftAttachment`、`attachmentAt`、`changeDraft`、`changeRecord`、`changedPins`、`config`、`control`、`counts`、`document`、`draftChanged`、`draftPins`、`editableDraft`、`filePinByKey`、`linkRef`、`matchingTag`、`openAttachment`、`openLink`、`openLocation`、`openPathAction`、`openRecordAttachment`、`openTitle`、`pinFile`、`pinTag`、`previewFavorite`、`previewImage`、`publishDraft`、`read`、`readDraftBody`、`recordFor`、`register`、`remove`、`resolveLink`、`saveDraftBody`、`showAttachmentMenu`、`showHeaderMenu`、`showMenu`、`sourceEnabled`、`tagItems`、`tagPreview`、`trackingRefreshed` |
| [dialog-sizes.js](../src/dialog-sizes.js) | `$`、`apply`、`bounded`、`finish`、`init`、`labelOf`、`read`、`refresh`、`remember`、`save` |
| [floating-capture-preload.js](../src/floating-capture-preload.js) | `listener` |
| [floating-capture-ui.js](../src/floating-capture-ui.js) | `$`、`collect`、`field`、`init`、`invalidate`、`lock`、`node`、`refreshChoices`、`renderAttachments`、`renderFavorites`、`renderTags`、`status` |
| [floating-capture.css](../src/floating-capture.css) | 版面、主題與互動狀態樣式 |
| [floating-capture.html](../src/floating-capture.html) | 視窗／頁面結構及本機資源引用 |
| [floating-capture.js](../src/floating-capture.js) | `addAttachments`、`assertAvailable`、`captureBounds`、`checkedPaths`、`choose`、`clearAttachments`、`close`、`commit`、`constructor`、`data`、`destroy`、`key`、`open`、`owns`、`pathsUnchanged`、`preview`、`save`、`target` |
| [floating-clipboard-ui.js](../src/floating-clipboard-ui.js) | `mount`、`node`、`refresh`、`render`、`run` |
| [floating-date-settings.js](../src/floating-date-settings.js) | `$`、`apply`、`changed`、`control`、`field`、`init`、`load`、`node`、`render`、`status` |
| [floating-displays.js](../src/floating-displays.js) | `close`、`recover` |
| [floating-header.js](../src/floating-header.js) | `control`、`finish`、`init`、`menu`、`move`、`queue` |
| [floating-main-tool.js](../src/floating-main-tool.js) | 宣告、設定或共用模型 |
| [floating-menu.js](../src/floating-menu.js) | `activeFor`、`bind`、`close`、`closeAndWait`、`done`、`release` |
| [floating-pin.js](../src/floating-pin.js) | `failed`、`refresh`、`reloadCrashedRenderer`、`rendererGone` |
| [floating-tag-menu.js](../src/floating-tag-menu.js) | `entry`、`escape`、`tagListMenu`、`tagMenu` |
| [floating-tool-layout.js](../src/floating-tool-layout.js) | `normalize` |
| [floating-tool-panel.css](../src/floating-tool-panel.css) | 版面、主題與互動狀態樣式 |
| [floating-tool-panel.html](../src/floating-tool-panel.html) | 視窗／頁面結構及本機資源引用 |
| [floating-tool-panel.js](../src/floating-tool-panel.js) | `render` |
| [floating-tool-views.js](../src/floating-tool-views.js) | `button`、`mount`、`node`、`refresh`、`render` |
| [floating-tools-settings.js](../src/floating-tools-settings.js) | `mount`、`node`、`save`、`select`、`sync`、`syncSizes` |
| [floating-window.js](../src/floating-window.js) | `apply`、`constructor`、`endDrag`、`ensureVisible`、`initialBounds`、`liveBounds`、`moveDrag`、`place`、`record`、`startDrag`、`windowDefaults` |
| [floating-workspace.css](../src/floating-workspace.css) | 版面、主題與互動狀態樣式 |
| [floating-workspace.js](../src/floating-workspace.js) | `createClipboardHistory` |
| [floating.css](../src/floating.css) | 版面、主題與互動狀態樣式 |
| [floating.html](../src/floating.html) | 視窗／頁面結構及本機資源引用 |
| [floating.js](../src/floating.js) | `$`、`anchor`、`isFileDrag`、`notify`、`render`、`renderOpacity`、`report`、`run` |
| [global-shortcuts.js](../src/global-shortcuts.js) | `fromEvent`、`normalize`、`validatePair` |
| [layout-editor.js](../src/layout-editor.js) | `bind`、`main` |
| [log-sticker-preload.js](../src/log-sticker-preload.js) | 宣告、設定或共用模型 |
| [log-sticker-ui.js](../src/log-sticker-ui.js) | `addDraftAttachment`、`adoptDraft`、`args`、`attachmentContext`、`attachmentGesture`、`attachmentIcon`、`draftCanAttach`、`draftDirty`、`draftStatus`、`error`、`fileCell`、`finishClose`、`finishDrag`、`flushDraft`、`imageArgs`、`isClose`、`linkButton`、`locate`、`moveDrag`、`normalizeLines`、`open`、`openHeaderMenu`、`queueDraft`、`render`、`renderAttachments`、`renderImages`、`report`、`show`、`text`、`toggle`、`toggleAt` |
| [log-sticker.css](../src/log-sticker.css) | 版面、主題與互動狀態樣式 |
| [log-sticker.html](../src/log-sticker.html) | 視窗／頁面結構及本機資源引用 |
| [log-stickers.js](../src/log-stickers.js) | `applyOpacity`、`bounds`、`checkpoint`、`clear`、`close`、`constructor`、`currentBounds`、`drag`、`loadLayout`、`open`、`owner`、`payload`、`persist`、`recover`、`refresh`、`remember`、`resize`、`restoreOnStartup`、`reveal`、`scheduleOpacity`、`setAllCollapsed`、`setCollapsed`、`setHidden`、`show`、`showAll`、`syncOpacity`、`syncTopmost`、`toggle`、`visibleCount` |
| [log-view-settings-model.js](../src/log-view-settings-model.js) | `allowedSheet`、`logFilterKey`、`normalize`、`normalizeFilters`、`normalizeHistory` |
| [log-view-settings.js](../src/log-view-settings.js) | `$`、`init`、`refreshTables`、`renderTables`、`sync` |
| [resizable-split.js](../src/resizable-split.js) | `attach`、`bounds`、`end`、`persist`、`set` |
| [settings-catalog.js](../src/settings-catalog.js) | `find`、`resetPatch` |
| [settings-export.js](../src/settings-export.js) | `createSettingsExport`、`writeSettingsExport` |
| [settings-model.js](../src/settings-model.js) | `applyRoot`、`comparisonPatch`、`entries`、`load`、`normalize`、`readLast`、`readLayout`、`readTables` |
| [settings-workbench.js](../src/settings-workbench.js) | `$`、`add`、`category`、`clear`、`create`、`inCategory`、`reveal`、`search` |
| [settings.js](../src/settings.js) | `$`、`checkPackage`、`compareField`、`init`、`loginMessage`、`readLogin`、`refreshInfo`、`refreshTagOptions`、`releaseCard`、`renderTags`、`requestReset`、`save`、`saveNative`、`showReleaseHistory`、`status`、`syncComparePreferences`、`syncControls`、`syncLogin`、`syncNative`、`update` |
| [shortcut-controls.js](../src/shortcut-controls.js) | `bind`、`capture`、`set` |
| [shortcut-inventory-model.js](../src/shortcut-inventory-model.js) | `assertGlobal`、`canonical`、`conflicts`、`overlap`、`rows` |
| [shortcut-menu-trigger.js](../src/shortcut-menu-trigger.js) | `abort`、`close`、`finish`、`input` |
| [shortcut-overview.js](../src/shortcut-overview.js) | `$`、`focusEntry`、`init`、`node`、`refresh`、`render`、`save`、`saveFocus`、`sourceSignature`、`status` |
| [shortcuts.js](../src/shortcuts.js) | `adopt`、`chord`、`configure`、`init`、`normalize`、`render`、`save`、`validate` |
| [sidebar-divider.css](../src/sidebar-divider.css) | 版面、主題與互動狀態樣式 |
| [sidebar-resize.js](../src/sidebar-resize.js) | `bind`、`clamp`、`direction`、`finish`、`show` |
| [startup-registration.js](../src/startup-registration.js) | `commandMatches`、`readRegistration` |
| [tool-overlay-preload.js](../src/tool-overlay-preload.js) | 宣告、設定或共用模型 |
| [tool-overlay.html](../src/tool-overlay.html) | 視窗／頁面結構及本機資源引用 |
| [tool-overlay.js](../src/tool-overlay.js) | `close`、`closeForParent`、`closeLogs`、`constructor`、`control`、`desiredTopmost`、`invalidate`、`layout`、`open`、`owner`、`payload`、`record`、`recover`、`refresh`、`restore`、`save`、`setPinned`、`switchTab`、`syncTopmost`、`updateSettings` |
| [tool-preferences.js](../src/tool-preferences.js) | `value` |
| [tool-views-model.js](../src/tool-views-model.js) | `configuration`、`dateValue`、`firstField`、`followUpField`、`logDay`、`logDetail`、`logRecord`、`logValue`、`paginate`、`pinnedRows`、`snippetRows`、`viewData` |
| [tool-views-ui.js](../src/tool-views-ui.js) | `act`、`applyPinnedOnly`、`arrow`、`button`、`card`、`choices`、`day`、`detailFields`、`field`、`go`、`hasLogFilters`、`label`、`load`、`logRow`、`mount`、`node`、`pinButton`、`reloadField`、`reminderButton`、`render`、`renderLogChips`、`renderLogDetail`、`renderMonth`、`renderPins`、`saveLogFilters`、`setWindowPin`、`showRows`、`toggle`、`updateFilterSummary` |
| [tool-views.css](../src/tool-views.css) | 版面、主題與互動狀態樣式 |
| [windows-context-menu.js](../src/windows-context-menu.js) | `command`、`favoriteArguments`、`invoke`、`setEnabled`、`status`、`supported`、`validFavoritePaths` |
| [windows-file-icons.js](../src/windows-file-icons.js) | `byExtension`、`close`、`copyArchives`、`fail`、`get`、`local`、`request`、`reveal`、`start` |
| [windows-ocr.js](../src/windows-ocr.js) | `Await`、`imageData`、`recognize`、`recognizeBytes`、`recognizeData` |
| [windows-trash.js](../src/windows-trash.js) | `finish`、`recycleWindowsBatch`、`runWindowsBatch` |
### 搜尋與規劃

| 原始檔 | 函式索引／用途 |
| --- | --- |
| [app-search-model.js](../src/app-search-model.js) | `addEdge`、`addPath`、`cell`、`displayName`、`owners`、`pathKey`、`recordItem`、`search`、`stringify` |
| [app-search.js](../src/app-search.js) | `$`、`changed`、`fileActions`、`init`、`open`、`prefs`、`recordLink`、`render`、`run` |
| [calendar-scope-settings.js](../src/calendar-scope-settings.js) | `$`、`init`、`refresh`、`render`、`sync` |
| [calendar-scope.js](../src/calendar-scope.js) | `allows`、`normalize` |
| [floating-search-preload.js](../src/floating-search-preload.js) | `listen`、`listener` |
| [floating-search-state.js](../src/floating-search-state.js) | `normalize`、`tablePresets` |
| [floating-search-ui.js](../src/floating-search-ui.js) | `$`、`act`、`button`、`changed`、`filterChanged`、`lock`、`node`、`persistConditions`、`readFilters`、`receiveSettings`、`render`、`renderDatePresets`、`renderFilters`、`renderTablePresets`、`run`、`state`、`updateFilterSummary` |
| [floating-search.css](../src/floating-search.css) | 版面、主題與互動狀態樣式 |
| [floating-search.html](../src/floating-search.html) | 視窗／頁面結構及本機資源引用 |
| [floating-search.js](../src/floating-search.js) | `action`、`anchoredBounds`、`close`、`constructor`、`data`、`destroy`、`invalidate`、`owns`、`saveState`、`targetOpened`、`updateSettings` |
| [planning-view.css](../src/planning-view.css) | 版面、主題與互動狀態樣式 |
| [planning-view.js](../src/planning-view.js) | `$`、`button`、`init`、`node`、`openEvent`、`render`、`renderBoard`、`renderCalendar`、`select`、`setFields`、`setOptions`、`setSheets`、`today`、`updateAgenda` |
| [record-reminders-ui.js](../src/record-reminders-ui.js) | `$`、`button`、`editMessage`、`fail`、`idle`、`messageFields`、`node`、`open`、`pick`、`previewMessage`、`render`、`reset` |
| [record-reminders.js](../src/record-reminders.js) | `ack`、`close`、`list`、`persist`、`reload`、`remove`、`save`、`snooze`、`tick`、`validate` |
| [reminder-attention-preload.js](../src/reminder-attention-preload.js) | `listener` |
| [reminder-attention-ui.js](../src/reminder-attention-ui.js) | `$`、`fail`、`lock`、`node`、`render` |
| [reminder-attention.css](../src/reminder-attention.css) | 版面、主題與互動狀態樣式 |
| [reminder-attention.html](../src/reminder-attention.html) | 視窗／頁面結構及本機資源引用 |
| [reminder-attention.js](../src/reminder-attention.js) | `action`、`close`、`data`、`destroyWindow`、`dismiss`、`due`、`key`、`owns`、`present`、`pulse`、`refresh`、`suppress`、`sync` |
| [search-criteria-settings.js](../src/search-criteria-settings.js) | `$`、`changed`、`init`、`node`、`refresh`、`render` |
| [search-criteria.js](../src/search-criteria.js) | `date`、`inRange`、`normalize`、`summary` |
| [search-date-presets.js](../src/search-date-presets.js) | `entry`、`fail`、`iso`、`normalize`、`range`、`validDate` |
| [search-table-presets-settings.js](../src/search-table-presets-settings.js) | `$`、`action`、`apply`、`init`、`node`、`render` |
### 檔案與工具箱

| 原始檔 | 函式索引／用途 |
| --- | --- |
| [file-compare-core.js](../src/file-compare-core.js) | `apply`、`applyTarget`、`assertIdle`、`cancel`、`check`、`checkSpace`、`compare`、`decide`、`documentPath`、`duplicates`、`get`、`guard`、`hash`、`invalidate`、`loadProfile`、`loadRecent`、`mergeBytes`、`mergePayload`、`pair`、`prepareTarget`、`preparedPlan`、`previewPage`、`profiles`、`readReview`、`recent`、`removeProfile`、`replaceSources`、`reserve`、`restore`、`result`、`rowData`、`saveProfile`、`scopeKey`、`setMode`、`setOutput`、`setPair`、`setSource`、`state`、`summarize`、`summary`、`swap`、`total`、`undo`、`value`、`verifyRoot`、`verifyRow`、`writable` |
| [file-compare-ipc.js](../src/file-compare-ipc.js) | `add`、`backups`、`checkPair`、`idle`、`location`、`locations`、`register`、`state` |
| [file-compare-quick.js](../src/file-compare-quick.js) | `compareQuick`、`equal`、`read`、`verify` |
| [file-compare-source.js](../src/file-compare-source.js) | `commit`、`directoryIdentity`、`failure`、`flush`、`identity`、`inspect`、`safePath`、`same`、`scan`、`scanFile`、`stop`、`verifiedFile`、`verifyDestination`、`verifyFile`、`walk` |
| [file-compare-ui.js](../src/file-compare-ui.js) | `act`、`activeIndex`、`add`、`adjustSplit`、`allowed`、`auditKey`、`back`、`binary`、`box`、`button`、`changedPaths`、`cleaned`、`clearDelivery`、`clearFilters`、`clearPreview`、`close`、`closeFor`、`command`、`compare`、`control`、`currentList`、`decide`、`decorate`、`describe`、`detailText`、`dirty`、`drawDelivery`、`drawJobs`、`dropFiles`、`expand`、`failed`、`field`、`filterRows`、`focusDifference`、`fold`、`fullPath`、`guardChange`、`guide`、`icon`、`inspectRow`、`installView`、`invalidateInput`、`invoke`、`jumpDifference`、`layout`、`loadLibrary`、`loadPreview`、`media`、`menuFor`、`more`、`node`、`on`、`open`、`openReview`、`operation`、`option`、`paint`、`paintCounts`、`panel`、`place`、`prefPage`、`preferredSide`、`prefs`、`prefsPanel`、`previewChanges`、`previewInline`、`previewLabel`、`previewSide`、`readDetail`、`reflectQuick`、`refresh`、`remember`、`render`、`renderCounts`、`renderHistory`、`renderPlaces`、`renderPreview`、`renderRows`、`replaceView`、`reset`、`restoreInput`、`restoreReview`、`reverse`、`rowStatus`、`savePrefs`、`scanning`、`selectPage`、`setDisplay`、`setFilters`、`showDetail`、`showDuplicates`、`showResult`、`size`、`smartFile`、`stage`、`start`、`status`、`summary`、`switchMode`、`sync`、`tagged`、`task`、`technical`、`updateAvailability`、`updateMatches`、`updateState`、`valid` |
| [file-compare-view.js](../src/file-compare-view.js) | `change`、`chosen`、`cmp`、`folder`、`key`、`match`、`parentOf`、`project`、`record`、`revert`、`sorted`、`totals`、`val`、`visit` |
| [file-compare.css](../src/file-compare.css) | 版面、主題與互動狀態樣式 |
| [file-content-hash.js](../src/file-content-hash.js) | `hashContents` |
| [file-location-groups.js](../src/file-location-groups.js) | `arrange`、`collapseKey`、`location`、`members`、`normalize`、`visibleRows` |
| [file-rules.js](../src/file-rules.js) | `add`、`calendarDay`、`collectRuleSources`、`destinationFor`、`explainRuleConflicts`、`fileFacts`、`invalidate`、`pathKey`、`prepareRule`、`preview`、`scanRuleConflicts`、`selected`、`tag` |
| [move-core.js](../src/move-core.js) | `add`、`assertExpected`、`assertSourceTrees`、`copyExclusive`、`depth`、`destinationFor`、`directories`、`directoryFingerprint`、`equal`、`executeRelocation`、`exists`、`fingerprint`、`inside`、`isFolder`、`key`、`planMove`、`planRename`、`prepareMoveUndo`、`resolveMoveSources`、`stageFile`、`validate` |
| [moving.js](../src/moving.js) | `$`、`choose`、`chooseSources`、`controls`、`execute`、`options`、`preview`、`refreshSources`、`sourceSummary`、`start` |
| [path-import-core.js](../src/path-import-core.js) | `importPathList`、`parsePathList`、`pathKey`、`previewPathImport` |
| [path-import.js](../src/path-import.js) | `$`、`attempt`、`check`、`commit`、`init`、`invalidate`、`lock`、`open`、`queue`、`showPreview`、`tags` |
| [path-repair.js](../src/path-repair.js) | `apply`、`constructor`、`flavor`、`key`、`localStat`、`locations`、`planRepair`、`preview`、`roots`、`suggestLocations`、`translate`、`windows` |
| [presets.js](../src/presets.js) | `presetRules`、`sanitizeSavedPresets`、`todayISO` |
| [productivity-ipc.js](../src/productivity-ipc.js) | `backupNames`、`copySnippet`、`ensure`、`pasteSnippet`、`previewFile`、`recent`、`recordSnippetUse`、`registerProductivity`、`remember`、`saveSnippet`、`snippetText`、`state`、`viewData` |
| [productivity-model.js](../src/productivity-model.js) | `agenda`、`board`、`entry`、`expandSnippet`、`ids`、`masterLabels`、`matches`、`normalize`、`snippetDetails`、`text` |
| [productivity-store.js](../src/productivity-store.js) | `constructor`、`get`、`recordSnippetUse`、`reload`、`remove`、`replace`、`save`、`writeJSON` |
| [productivity.css](../src/productivity.css) | 版面、主題與互動狀態樣式 |
| [productivity.js](../src/productivity.js) | `$`、`activate`、`activateBackup`、`addRuleSources`、`applyRestored`、`applyToolSplitWidths`、`attachSplit`、`backupVisible`、`basicFields`、`button`、`canSwitch`、`changed`、`choose`、`choosePreview`、`clearRepairFilters`、`clearRule`、`clearRuleSearch`、`clearSnippetFilters`、`configuration`、`copySnippet`、`copySnippetLaunch`、`deleteSnippet`、`discard`、`editRule`、`editSnippet`、`editSnippetCategory`、`empty`、`enableAdvanced`、`expand`、`filter`、`filterRuleRows`、`filtersChanged`、`hasSnippetFilter`、`importFile`、`init`、`insertSnippet`、`insertSnippetVariable`、`invalidateImport`、`leaveRules`、`liveRecords`、`load`、`loadSnippetVariables`、`makeSnippetGroup`、`markRuleEdited`、`moveCard`、`newSnippet`、`node`、`open`、`openFileRules`、`openLogs`、`openRecord`、`openRepairLocations`、`openSection`、`openSnippet`、`options`、`previewBackup`、`previewRules`、`queueRepairSearch`、`refreshRuleSearchStatus`、`remove`、`render`、`renderBackups`、`renderRepair`、`renderRuleSearch`、`renderRuleSources`、`renderRules`、`renderSnippetRow`、`renderSnippets`、`renderSuggestions`、`repairKeys`、`resetRepair`、`resetRulePreview`、`ruleAction`、`ruleSources`、`run`、`saveSnippetCategory`、`searchRepairLocations`、`searchRuleFiles`、`selectSnippets`、`setFolder`、`setRepairPath`、`setRulePreview`、`setSnippet`、`setSnippetGroupExpanded`、`setSnippetGroupsExpanded`、`setupToolSplits`、`show`、`showPreview`、`showSnippetVariable`、`snippetBulk`、`snippetCategory`、`snippetFolds`、`snippetMenu`、`snippetPicker`、`snippetQuery`、`snippetResults`、`snippetsOpen`、`status`、`toggle`、`updateActions`、`updateBackupSelection`、`updateRuleEditor`、`updateRuleResults`、`updateRuleSearchActions`、`updateSnippetActions`、`updateSnippetCategories`、`updateSnippetPreview`、`updateSnippetVariables` |
| [profile-extra.js](../src/profile-extra.js) | `exportAuxiliary`、`normalize`、`normalizeAssets`、`packAssets`、`replaceAuxiliary`、`sha`、`unpackAssets` |
| [profile-service.js](../src/profile-service.js) | `captureFiles`、`cleanUI`、`deleteHistory`、`hash`、`history`、`historyPath`、`normalizeBundle`、`preview`、`readJSON`、`recoverProfile`、`restore`、`restoreFiles`、`signature`、`take`、`trial` |
| [rename-core.js](../src/rename-core.js) | `assertFingerprint`、`createPreview`、`emit`、`executeMoves`、`fileIdentity`、`filenameProblem`、`fingerprintFile`、`formatDate`、`hashReporter`、`key`、`listPaths`、`localDate`、`normalizeOptions`、`pathExists`、`prepareUndo`、`renameOne`、`reportProgress`、`safe`、`sameIdentity`、`snapshotMoves`、`splitName`、`validateMoves`、`visit` |
| [rename-history.js](../src/rename-history.js) | `writeHistory` |
| [rename-job-worker.js](../src/rename-job-worker.js) | 宣告、設定或共用模型 |
| [rename-job.js](../src/rename-job.js) | `finish`、`perform`、`run`、`workerFilename` |
