'use strict';
// Stable preference keys and control bindings; defaults stay with their owning stores.
(() => {
// Keep category IDs and subtab indices stable for saved layouts and deep links.
  const sections = [
    ['一般', 'appearance', 'home', 'system'],
    ['工作區與搜尋', 'notes', 'favorites', 'search'],
    ['檔案與比較', 'workspace', 'text-compare'],
    ['快捷鍵與桌面', 'shortcuts', 'floating', 'stickers'],
    ['日曆與提醒', 'planning', 'reminders'],
    ['文字工具', 'snippets', 'draft', 'prompt-builder'],
    ['資料管理', 'sharing', 'data'],
  ];
  const labels = {
    appearance: ['介面樣式', '導覽列與更多', '視窗版面', '外觀與閱讀'],
    notes: ['文件預覽', '鍵盤操作', '工作區版面', '卡片顯示', '搜尋', '紀錄操作', '顯示項目'],
    search: ['浮動搜尋', '條件與日期', '表格快捷', '面板預設', '搜尋來源', '關聯與比對'],
    workspace: ['ZIP 工具', '改名校驗', '工作區與清單', '重新命名'],
    floating: ['工具列', '視窗行為', '快捷動作', '拖放', '獨立視窗'],
    planning: ['日曆／看板', '紀錄瀏覽'],
    stickers: ['管理便條', '外觀與釘選來源'],
    'prompt-builder': ['全域快捷鍵', '快捷面板尺寸'],
  };
const config={
  sections, labels,
  "groups": [
    {
      "id": "home",
      "label": "首頁",
      "description": "快速工作台、顯示區塊與排列",
      "keywords": "home dashboard overview widgets"
    },
    {
      "id": "appearance",
      "label": "外觀與版面",
      "description": "主題、字級、間距與操作提示",
      "keywords": "theme font density display"
    },
    {
      "id": "workspace",
      "label": "檔案工具",
      "description": "ZIP 更新、解壓、檔案清單與重新命名",
      "keywords": "rename file workspace"
    },
    {"id":"text-compare","label":"文字比較","description":"文字差異、換行、來源與結果尺寸","keywords":"text compare diff 文字差異 比對 字體 版面"},
    {
      "id": "favorites",
      "label": "收藏與標籤",
      "description": "收藏清單、標籤、獨立快速面板與 Everything 追蹤",
      "keywords": "favorites tags columns"
    },
    {
      "id": "notes",
      "label": "資料工作區",
      "description": "主檔明細、卡片、輸入與工作區搜尋",
      "keywords": "notes records cards master details"
    },
    {"id":"planning","label":"日曆與紀錄","description":"月曆日期格及查看紀錄的表格、版面與排序","keywords":"calendar planning logs record view 月曆 看板"},
    {"id":"sharing","label":"匯入與共享","description":"資料搬移、預覽預設與來源接收","keywords":"import export share source backup"},
    {"id":"reminders","label":"提醒排程","description":"全部提醒、通知方式與強提醒","keywords":"reminders schedule alarm notification"},
    {
      "id": "search",
      "label": "搜尋",
      "description": "全域與浮動搜尋、關聯比對、面板及搜尋預設",
      "keywords": "global search relation"
    },
    {
      "id": "floating",
      "label": "浮動工具",
      "description": "工具列、快捷按鈕、拖放與獨立視窗",
      "keywords": "floating mini window"
    },
    {"id":"stickers","label":"桌面便條","description":"背景色、標題欄位、釘選來源與批次管理","keywords":"sticker sticky notes pin desktop 便條 釘選 桌面"},
    {"id":"snippets","label":"常用文字片段","description":"片段排序、常用清單與外部選單","keywords":"snippet text frequently used 文字片段 排序 常用"},
    {"id":"shortcuts","label":"快捷鍵","description":"全部快捷鍵、使用情境與重複檢查","keywords":"shortcut hotkey keyboard 全域 收藏 草稿 快捷鍵 重複"},
    {"id":"prompt-builder","label":"提示詞產生器","description":"快捷面板、視窗尺寸與全域快捷鍵","keywords":"prompt builder window size 快捷鍵"},
    {"id":"draft","label":"草稿筆記","description":"自動儲存、編輯尺寸、獨立提醒與附件預覽","keywords":"draft notes 草稿 筆記 字數 提醒 預覽"},
    {
      "id": "system",
      "label": "啟動與系統",
      "description": "開機啟動、系統匣、Windows 右鍵與 Everything 本機搜尋",
      "keywords": "startup tray shortcuts windows"
    },
    {
      "id": "data",
      "label": "資料與備份",
      "description": "備份排程、錯誤診斷、資料位置、匯出與重設",
      "keywords": "data backup reset export"
    }
  ],
  "controls": {"zipStartMode":"settings-zip-start-mode","zipDefaultExtractMode":"settings-zip-extract-mode","zipRememberExtractMode":"settings-zip-remember-mode","zipAskRecycle":"settings-zip-ask-recycle","planningDayShowMaster":"settings-planning-day-show-master","notesCardWidthMode":"settings-notes-card-width-mode","notesCardMaxWidth":"settings-notes-card-max-width",
    "notesGridEnter":"settings-notes-grid-enter","notesGridTab":"settings-notes-grid-tab","notesGridEditNext":"settings-notes-grid-edit-next","notesDeleteKey":"settings-notes-delete-key","layoutEditing":"settings-layout-editing","filePanelSide":"settings-file-panel-side",
    "snippetSort":"settings-snippet-sort","snippetFrequent":"settings-snippet-frequent","snippetFrequentLimit":"settings-snippet-frequent-limit","snippetFrequentMinUses":"settings-snippet-frequent-min-uses",
    "notesShowFilePreview":"settings-notes-show-preview","notesShowOfflineOcr":"settings-notes-show-ocr","notesImportChangesOnly":"settings-notes-import-changes-only","notesShareQuickActions":"settings-notes-share-quick",
    "notesImportMode":"settings-notes-import-mode","notesSharedImportMode":"settings-notes-shared-import-mode",
    "notesExpandFilters": "settings-notes-expand-filters",
    "notesDetailToolsExpanded": "settings-notes-detail-tools-expanded",
    "searchRecords": "settings-search-records",
    "searchPaths": "settings-search-paths",
    "searchFavorites": "settings-search-favorites",
    "searchTags": "settings-search-tags",
    "searchStructure": "settings-search-structure",
    "searchTools": "settings-search-tools",
    "searchPresets": "settings-search-presets",
    "searchSources": "settings-search-sources",
    "searchIncludeRelated": "settings-search-related",
    "searchCaseSensitive": "settings-search-case",
    "searchShowEmpty": "settings-search-empty",
    "searchMatch": "settings-search-match",
    "searchPageSize": "settings-search-size",
    "searchSnippetLength": "settings-search-snippet",
    "notesCardHeight": "settings-notes-card-height",
    "notesCardShowType": "settings-notes-card-type",
    "notesCardShowRelations": "settings-notes-card-relations",
    "notesCardShowEmptyLinks": "settings-notes-card-empty-links",
    "notesPanelView": "settings-notes-panel-view",
    "notesCardShowContext": "settings-notes-card-context",
    "notesCardShowParent": "settings-notes-card-parent",
    "notesCardShowNotes": "settings-notes-card-notes",
    "notesCardShowTags": "settings-notes-card-tags",
    "notesCardShowDate": "settings-notes-card-date",
    "notesCardShowLinks": "settings-notes-card-links",
    "notesSearchScope": "settings-notes-search-scope",
    "notesSearchMatch": "settings-notes-search-match",
    "notesSearchCase": "settings-notes-search-case",
    "notesSearchFields": "settings-notes-search-fields",
    "notesSearchNotes": "settings-notes-search-notes",
    "notesSearchTags": "settings-notes-search-tags",
    "notesSearchPaths": "settings-notes-search-paths",
    "notesSearchParent": "settings-notes-search-parent",
    "notesView": "settings-notes-view",
    "notesMasterView":"settings-notes-master-view","notesDetailView":"settings-notes-detail-view","notesMasterToolsExpanded":"settings-notes-master-tools-expanded",
    "notesCompact": "settings-notes-compact",
    "notesCardSize": "settings-notes-card-size",
    "notesPanelWidth": "settings-notes-panel-width",
    "notesDetailWidth": "settings-notes-detail-width",
    "notesShowFavoriteTagLinks":"settings-notes-favorite-tag-links",
    "notesShowFileLinkButtons":"settings-notes-file-link-buttons",
    "notesShowDetailCopy":"settings-notes-detail-copy",
    "notesShowTitleCopy":"settings-notes-title-copy",
    "notesDetailPreviewLines":"settings-notes-preview-lines",
    "notesPageSize": "settings-notes-page-size",
    "notesRowHeight": "settings-notes-row-height",
    "notesShowCopyCount": "settings-notes-copy-count",
    "notesOpenAfterSave": "settings-notes-open-save",
    "notesOpenMode": "settings-notes-open-mode",
    "notesShowQuickBar": "settings-notes-quick",
    "notesShowContextHelp": "settings-notes-help",
    "notesShowCounts": "settings-notes-counts",
    "notesCascadeDetails": "settings-notes-cascade",
    "notesLinkMode": "settings-notes-link-mode",
    "theme": "theme-select",
    "fontSize": "font-size-select",
    "density": "settings-density",
    "pageSize": "settings-page-size",
    "sourcePanelWidth": "settings-source-panel-width",
    "favoriteIconSize": "settings-favorite-icon-size",
    "tagPanelWidth": "settings-tag-panel-width",
    "showTips": "settings-tips",
    "favoriteView": "settings-favorite-view",
    "favoriteStartKind":"settings-favorite-start-kind","favoriteRememberLastTab":"settings-favorite-remember-last-tab",
    "everythingStartQuery":"settings-everything-start-query","everythingSizeUnit":"settings-everything-size-unit","everythingRenameMode":"settings-everything-rename-mode","everythingFileIcons":"settings-everything-file-icons","everythingShowCopy":"settings-everything-show-copy",
    "favoriteIncludeLogPins":"settings-favorite-include-log-pins",
    "favoriteTableDefaultFollow":"settings-favorite-table-default-follow","favoriteShowTableRecords":"settings-favorite-show-table-records","favoriteShowFollowedTables":"settings-favorite-show-followed-tables","favoriteTableInheritTags":"settings-favorite-table-inherit-tags",
    "favoriteOpenMode": "settings-favorite-open",
    "showFileIcons": "settings-file-icons",
    "favoriteSort": "settings-favorite-sort",
    "favoriteDirection": "settings-favorite-direction",
    "rulesWidth": "settings-rules-width",
    "showSource": "settings-show-source",
    "showRules": "settings-show-rules",
    "showPaths": "settings-show-paths",
    "recursiveDefault": "settings-recursive",
    "startPage": "settings-start-page",
    "rememberRules": "settings-remember-rules",
    "resetRulesAfterRename": "settings-reset-rules",
    "defaultSortBy": "settings-sort-by",
    "defaultSortDirection": "settings-sort-direction",
    "homeColumns": "settings-home-columns",
    "homeItemLimit": "settings-home-limit",
    "notesSidebarMode": "settings-notes-sidebar-mode",
    "notesSidebarCompact": "settings-notes-sidebar-compact",
    "notesSidebarShowDetails": "settings-notes-sidebar-details",
    "notesSidebarSections": "settings-notes-sidebar-sections",
    "searchFileActions": "settings-search-file-actions"
  },
  "nativeControls": {"floatingRestorePanels":"settings-floating-restore-panels","draftDropMode":"settings-draftDropMode","snippetsShortcut":"settings-snippets-shortcut","snippetNewShortcut":"settings-snippetNew-shortcut","calendarShortcut":"settings-calendar-shortcut","draftReminders":"settings-draftReminders","draftLocalShortcuts":"settings-draftLocalShortcuts","draftBodyLimit":"settings-draftBodyLimit","draftPreviewMode":"settings-draftPreviewMode","draftAfterTransfer":"settings-draftAfterTransfer","draftImageHeight":"settings-draftImageHeight","focusMode":"settings-focus-mode","focusShortcut":"settings-focus-shortcut","workspacePreviewMode":"settings-workspacePreviewMode","calendarShowCount":"settings-calendarShowCount","calendarWeekStart":"settings-calendarWeekStart","calendarDayHeight":"settings-calendarDayHeight","calendarEventLimit":"settings-calendarEventLimit","calendarFontSize":"settings-calendarFontSize","calendarShowAgenda":"settings-calendarShowAgenda","backupIntervalHours":"settings-backupIntervalHours","draftRememberWindow":"settings-draft-remember-window","draftWindowWidth":"settings-draft-width","draftWindowHeight":"settings-draft-height","draftShortcut":"settings-draft-shortcut","promptBuilderShortcut":"settings-promptBuilder-shortcut","promptBuilderRememberWindow":"settings-prompt-builder-remember","promptBuilderWindowWidth":"settings-prompt-builder-width","promptBuilderWindowHeight":"settings-prompt-builder-height","searchShortcut":"settings-search-shortcut","floatingSearchRememberConditions":"settings-floating-search-remember",
    "floatingSearchCloseOnVisit":"settings-floating-search-close-on-visit","floatingSearchFiltersExpanded":"settings-floating-search-filters-expanded",

    "floatingGlobalSearch":"settings-floating-global-search","floatingSearchWidth":"settings-floating-search-width","floatingSearchHeight":"settings-floating-search-height",
    "reminderAttentionSound":"settings-reminder-attention-sound","reminderAttentionRepeatMinutes":"settings-reminder-attention-repeat","remindersEnabled":"settings-reminders-enabled","reminderDelivery":"settings-reminder-delivery","reminderBringToFront":"settings-reminder-focus","reminderSnoozeMinutes":"settings-reminder-snooze",

    "floatingCaptureKeepValues":"settings-capture-keep-values",
    "diagnosticsEnabled":"settings-diagnostics-enabled","diagnosticsIncludeStack":"settings-diagnostics-stack","diagnosticsIncludePaths":"settings-diagnostics-paths","diagnosticsRetentionDays":"settings-diagnostics-days",
    "renameVerification": "settings-rename-verification",
    "toolDesign": "settings-tool-design",
    "floatingTopAutoHide": "settings-floating-top-auto-hide",
    "floatingWidthMode": "settings-floating-width-mode",
    "floatingMoreMode": "settings-floating-more-mode",
    "floatingSpacing": "settings-floating-spacing",
    "floatingToolbarOverflow": "settings-floating-overflow",
    "floatingQuickMode": "settings-floating-quick-mode",
    "floatingKeepAfterQuick": "settings-floating-keep-quick",
    "floatingDropMode": "settings-floating-drop-mode",
    "floatingDropTag": "settings-floating-drop-tag",
    "floatingShowQuickActions": "settings-floating-quick-enabled",
    "floatingShowFocusButton": "settings-floating-show-focus-button",

    "floatingCollapsedWidth": "settings-floating-collapsed-width",

    "collapseShortcut": "settings-collapse-shortcut",
    "floatingKeepPinnedOnTray": "settings-floating-keep-tray",
    "floatingOpacity": "settings-floating-opacity",
    "floatingOpaqueOnFocus": "settings-floating-opaque-focus",

    "closeToTray": "settings-close-to-tray",
    "trayAlwaysVisible": "settings-tray-always-visible",
    "startHidden": "settings-start-hidden",
    "mainShortcut": "settings-main-shortcut",

    "rememberWindow": "settings-remember-window",
    "explorerTagPrompt": "settings-explorer-tag",

    "floatingOnTop": "settings-floating-top",
    "floatingStartup": "settings-floating-startup",
    "floatingShortcut": "settings-floating-shortcut"
  },
  "groupsByKey": {"settingsTab":"appearance","compareWorkspace":"workspace","desktopStickers":"stickers","workspaceFavoriteSorts":"favorites","zipBatchTrackingId":"workspace","zipBatchSelections":"workspace","zipBatchSourceSort":"workspace","zipStartMode":"workspace","zipDefaultExtractMode":"workspace","zipRememberExtractMode":"workspace","zipAskRecycle":"workspace","zipUpdateView":"workspace","textCompareView":"text-compare",
    "snippetSort":"snippets","snippetFrequent":"snippets","snippetFrequentLimit":"snippets","snippetFrequentMinUses":"snippets",
    "navigation":"appearance","draftDropMode":"draft","calendarScope":"planning","snippetPicker":"snippets","favoriteShortcuts":"shortcuts","snippetsShortcut":"shortcuts","snippetNewShortcut":"shortcuts","calendarShortcut":"shortcuts","draftReminders":"draft","draftLocalShortcuts":"draft","draftBodyLimit":"draft","draftPreviewMode":"draft","draftAfterTransfer":"draft","draftImageHeight":"draft","focusMode":"shortcuts","focusShortcut":"shortcuts","focusShortcutIds":"shortcuts","draftListWidth":"draft","draftBodyHeight":"draft","workspacePreviewMode":"notes","toolSplitWidths":"appearance","calendarShowCount":"planning","calendarWeekStart":"planning","calendarDayHeight":"planning","calendarEventLimit":"planning","calendarFontSize":"planning","calendarShowAgenda":"planning","backupIntervalHours":"data","draftRememberWindow":"draft","draftWindowWidth":"draft","draftWindowHeight":"draft","draftShortcut":"shortcuts","promptBuilderShortcut":"prompt-builder","promptBuilderRememberWindow":"prompt-builder","promptBuilderWindowWidth":"prompt-builder","promptBuilderWindowHeight":"prompt-builder","planningDayShowMaster":"planning","logView":"planning","toolWindowSizes":"appearance","dialogSizes":"appearance","notesCardWidthMode":"notes","notesCardMaxWidth":"notes","searchShortcut":"shortcuts","floatingSearchRememberConditions":"search","floatingSearchLastState":"search","floatingSearchTablePresets":"search",
    "searchDisplay":"search","globalSearchCriteria":"search","floatingSearchDatePresets":"search","floatingSearchCloseOnVisit":"search","floatingSearchFiltersExpanded":"search",

    "notesGridEnter":"notes","notesGridTab":"notes","notesGridEditNext":"notes","notesDeleteKey":"notes","layoutEditing":"appearance","filePanelSide":"appearance",

    "floatingGlobalSearch":"search","floatingSearchWidth":"search","floatingSearchHeight":"search",
    "reminderAttentionSound":"reminders","reminderAttentionRepeatMinutes":"reminders","remindersEnabled":"reminders","reminderDelivery":"reminders","reminderBringToFront":"reminders","reminderSnoozeMinutes":"reminders",

    "floatingCaptureKeepValues":"floating",
    "notesShowFilePreview":"notes","notesShowOfflineOcr":"notes","notesImportChangesOnly":"sharing","notesShareQuickActions":"sharing",
    "notesImportMode":"sharing","notesSharedImportMode":"sharing",
    "diagnosticsEnabled":"data","diagnosticsIncludeStack":"data","diagnosticsIncludePaths":"data","diagnosticsRetentionDays":"data",
    "renameVerification": "workspace",
    "toolDesign": "appearance",
    "floatingTopAutoHide": "floating",
    "floatingWidthMode": "floating",
    "floatingMoreMode": "floating",
    "floatingSpacing": "floating",
    "floatingToolbarOverflow": "floating",
    "floatingQuickMode": "floating",
    "floatingKeepAfterQuick": "floating",
    "floatingDropMode": "floating",
    "floatingDropTag": "floating",
    "floatingDropActionId": "floating",
    "floatingShowQuickActions": "floating",
    "floatingShowFocusButton": "floating",
    "floatingQuickActions": "floating",
    "notesExpandFilters": "notes",
    "notesDetailToolsExpanded": "notes",
    "searchRecords": "search",
    "searchPaths": "search",
    "searchFavorites": "search",
    "searchTags": "search",
    "searchStructure": "search",
    "searchTools": "search",
    "searchPresets": "search",
    "searchSources": "search",
    "searchIncludeRelated": "search",
    "searchCaseSensitive": "search",
    "searchShowEmpty": "search",
    "searchMatch": "search",
    "searchPageSize": "search",
    "searchSnippetLength": "search",
    "notesCardHeight": "notes",
    "notesCardShowType": "notes",
    "notesCardShowRelations": "notes",
    "notesCardShowEmptyLinks": "notes",
    "notesPanelView": "notes",
    "notesCardShowContext": "notes",
    "notesCardShowParent": "notes",
    "notesCardShowNotes": "notes",
    "notesCardShowTags": "notes",
    "notesCardShowDate": "notes",
    "notesCardShowLinks": "notes",
    "notesSearchScope": "notes",
    "notesSearchMatch": "notes",
    "notesSearchCase": "notes",
    "notesSearchFields": "notes",
    "notesSearchNotes": "notes",
    "notesSearchTags": "notes",
    "notesSearchPaths": "notes",
    "notesSearchParent": "notes",
    "notesView": "notes",
    "notesMasterView":"notes","notesDetailView":"notes","notesMasterToolsExpanded":"notes","notesStatusFilters":"notes","notesWorkspace":"notes","notesTableViews":"notes",
    "notesCompact": "notes",
    "notesCardSize": "notes",
    "notesPanelWidth": "notes",
    "notesDetailWidth": "notes",
    "notesLongTextHeights": "notes",
    "notesShowFavoriteTagLinks":"notes",
    "notesShowFileLinkButtons":"notes",
    "notesShowDetailCopy":"notes",
    "notesShowTitleCopy":"notes",
    "notesDetailPreviewLines":"notes",
    "notesPageSize": "notes",
    "notesRowHeight": "notes",
    "notesShowCopyCount": "notes",
    "notesOpenAfterSave": "notes",
    "notesOpenMode": "notes",
    "notesShowQuickBar": "notes",
    "notesShowContextHelp": "notes",
    "notesShowCounts": "notes",
    "notesCascadeDetails": "notes",
    "notesLinkMode": "notes",
    "theme": "appearance",
    "fontSize": "appearance",
    "density": "appearance",
    "pageSize": "workspace",
    "sourcePanelWidth": "workspace",
    "favoriteIconSize": "favorites",
    "tagPanelWidth": "favorites",
    "showTips": "appearance",
    "favoriteView": "favorites",
    "favoriteStartKind":"favorites","favoriteRememberLastTab":"favorites","everythingColumns":"favorites","everythingSizeUnit":"favorites","everythingRenameMode":"favorites","everythingSelectedTag":"favorites","everythingLastQuery":"favorites","everythingFileIcons":"favorites","everythingShowCopy":"favorites","everythingSelections":"favorites","everythingSortStates":"favorites","everythingToolsExpanded":"favorites","favoriteLastKind":"favorites","everythingStartQuery":"favorites","everythingSidebarWidth":"favorites","everythingColumnWidths":"favorites",
    "favoriteIncludeLogPins":"favorites",
    "favoriteTableDefaultFollow":"favorites","favoriteShowTableRecords":"favorites","favoriteShowFollowedTables":"favorites","favoriteTableInheritTags":"favorites",
    "favoriteOpenMode": "favorites",
    "showFileIcons": "favorites",
    "favoriteSort": "favorites",
    "favoriteDirection": "favorites",
    "rulesWidth": "workspace",
    "showSource": "workspace",
    "showRules": "workspace",
    "showPaths": "appearance",
    "recursiveDefault": "workspace",
    "startPage": "system",
    "rememberRules": "workspace",
    "resetRulesAfterRename": "workspace",
    "defaultSortBy": "workspace",
    "defaultSortDirection": "workspace",

    "floatingCollapsedWidth": "floating",

    "collapseShortcut": "shortcuts",
    "floatingKeepPinnedOnTray": "floating",
    "floatingOpacity": "floating",
    "floatingOpaqueOnFocus": "floating",

    "closeToTray": "system",
    "trayAlwaysVisible": "system",
    "startHidden": "system",
    "mainShortcut": "shortcuts",

    "rememberWindow": "system",
    "explorerTagPrompt": "system",

    "floatingToolLayout":"floating","floatingLogsPinned":"floating","floatingRestorePanels":"floating",
    "floatingOnTop": "floating",
    "floatingStartup": "floating",
    "floatingShortcut": "shortcuts",
    "notesCardFields": "notes",
    "notesCardValuePositions": "notes",
    "notesCardFieldPositions":"notes",
    "favoriteColumns": "favorites",
    "tagSort": "favorites",
    "tagDirection": "favorites",

    "homeColumns": "home",
    "homeItemLimit": "home",
    "notesSidebarMode": "notes",
    "notesSidebarCompact": "notes",
    "notesSidebarShowDetails": "notes",
    "notesSidebarSections": "notes",
    "searchFileActions": "search",
    "homeWidgets": "home","homeQuick":"home","homeWidgetHeights":"home","homeWidgetSpans":"home",

    "notesCollapsedGroups": "notes",
    "notesExpandedGroups": "notes"
  },
  "numericKeys": ["snippetFrequentLimit","snippetFrequentMinUses","notesDetailPreviewLines","draftImageHeight","draftBodyLimit","calendarWeekStart","calendarDayHeight","calendarEventLimit","calendarFontSize","backupIntervalHours","draftWindowWidth","draftWindowHeight","promptBuilderWindowWidth","promptBuilderWindowHeight","notesCardMaxWidth",

    "floatingSearchWidth","floatingSearchHeight",
    "reminderAttentionRepeatMinutes",
    "reminderSnoozeMinutes",

    "diagnosticsRetentionDays",
    "searchPageSize",
    "searchSnippetLength",
    "notesCardHeight",
    "pageSize",
    "tagPanelWidth",
    "sourcePanelWidth",
    "notesPanelWidth",
    "notesDetailWidth",
    "notesPageSize",
    "notesRowHeight",

    "floatingCollapsedWidth",
    "floatingOpacity",

    "homeColumns",
    "homeItemLimit"
  ],
  "sharedNativeKeys": [
    "snippetSort",
    "snippetFrequent",
    "snippetFrequentLimit",
    "snippetFrequentMinUses",
    "theme",
    "fontSize",
    "favoriteOpenMode",
    "tagSort",
    "tagDirection"
  ]
};
// Reusable collections and schedules need an explicit opt-in, even for a full reset.
// A favorite panel, its ordered tags and its hotkey all live inside floatingQuickActions.
const protectedSettings = [
  { key: 'floatingQuickActions', label: '快捷動作與收藏快速面板（包括標籤順序及快捷鍵）' },
  { key: 'floatingSearchDatePresets', label: '浮動搜尋的日期快捷' },
  { key: 'floatingSearchTablePresets', label: '浮動搜尋的表格快捷' },
  { key: 'compareWorkspace', label: '檔案比較的路徑配對範本' },
  { key: 'backupIntervalHours', label: '定時備份排程（還原後停用）' },
];
function resetPatch(store, group, defaults) {
  const belongs = (key) => Object.hasOwn(config.groupsByKey, key) &&
    (group === 'all' || config.groupsByKey[key] === group);
  return Object.fromEntries(Object.entries(defaults).filter(([key]) => belongs(key))
    .map(([key, value]) => [key, JSON.parse(JSON.stringify(value))]));
}
function resetPlan(scope, rendererDefaults, nativeDefaults, current, include = []) {
  const renderer = resetPatch('renderer', scope, rendererDefaults);
  const native = resetPatch('native', scope, nativeDefaults);
  delete native.favoriteShortcuts; // Dedicated shortcut editor only.
  for (const { key } of protectedSettings) {
    if (include.includes(key)) continue;
    if (key === 'compareWorkspace' && renderer.compareWorkspace) {
      renderer.compareWorkspace.profiles = current.compareWorkspace.profiles;
    } else {
      delete native[key];
    }
  }
  return { renderer, native };
}

// Scope aliases to one destination. Do not index paths, tag names or input values.
const aliases = {
  'favorite-panels-manage': '我的收藏獨立快速面板 標籤 側欄 寬度 順序 右鍵 外部選單 tags favorites quick panel hover click',
  'settings-floating-quick-enabled': '浮動工具列 快捷動作 toolbar quick actions',
  'settings-draftBodyLimit': '草稿筆記 字數限制 長度上限 character limit',
  'settings-tool-design': '三種介面 舊版 v1.221.1 改善版 工具外觀 interface',
  'settings-backupIntervalHours': '自動備份 排程 週期 schedule',
  'settings-zip-start-mode': '壓縮 解壓縮 zip',
  'settings-login-startup': '開機啟動 自動啟動 登入後執行 startup',
};
function find(entries, query) {
  const lower = value => String(value || '').normalize('NFKC').toLowerCase();
  const term = lower(query).trim();
  if (!term) return [];
  const tokens = term.split(/\s+/);
  const matches = [];
  for (const item of entries) {
    const label = lower(item.label), key = lower(item.key);
    const direct = lower([item.label, item.key, item.id, aliases[item.id]].join(' '));
    const context = lower([item.section, item.title, item.groupLabel, item.category, item.keywords].join(' '));
    if (!tokens.every(token => direct.includes(token) || context.includes(token))) continue;
    const score = key === term || label === term ? 0 : label.includes(term) ? 1 :
      tokens.every(token => direct.includes(token)) ? 2 : 3;
    matches.push({ item, score });
  }
  return matches.sort((a,b) => a.score - b.score).map(result => result.item);
}
const api={...config,protectedSettings,resetPatch,resetPlan,find};if(typeof module!=='undefined'&&module.exports)module.exports=api;else globalThis.studioSettingsCatalog=Object.freeze(api);
})();
