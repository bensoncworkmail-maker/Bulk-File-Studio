'use strict';
// Offline inventory. Only the application's source defaults and markup are read.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const catalog = require('../src/settings-catalog');
const ui = require('../src/settings-model');
const desktop = require('../src/desktop-state');
const { documentFromHTML } = require('../tests/helpers/dom');
const destination = path.join(__dirname, '../docs/ui/SETTINGS_VALUES.md');

// Non-scalar editors, local view state and settings controlled from individual tools.
const owners = {
  compareWorkspace: '檔案比較 ／ 版面及路徑配對範本',
  workspaceFavoriteSorts: '工作區收藏 ／ 各標籤排序',
  zipBatchTrackingId: 'ZIP 一般解壓 ／ 追蹤搜尋',
  zipBatchSelections: 'ZIP 一般解壓 ／ 來源勾選',
  zipBatchSourceSort: 'ZIP 一般解壓 ／ 來源排序',
  zipUpdateView: 'ZIP 更新 ／ 檢視及排序',
  textCompareView: '文字比較 ／ 結果顯示、來源與文字框',
  navigation: '導覽列與更多選單',
  dialogSizes: '可調整對話框 ／ 尺寸記憶',
  homeWidgetHeights: '首頁 ／ 各區塊高度',
  homeWidgetSpans: '首頁 ／ 各區塊跨欄',
  homeWidgets: '首頁 ／ 區塊顯示與順序',
  homeQuick: '首頁 ／ 快速入口',
  notesCollapsedGroups: '資料工作區 ／ 收合群組',
  notesExpandedGroups: '資料工作區 ／ 展開群組',
  notesCardFields: '卡片設定 ／ 顯示欄位',
  notesCardValuePositions: '卡片設定 ／ 值的位置',
  notesCardFieldPositions: '卡片設定 ／ 欄位位置',
  notesWorkspace: '工作區 ／ 介面與個別表格覆寫',
  notesTableViews: '工作區 ／ 個別表格檢視',
  notesStatusFilters: '工作區 ／ 狀態篩選',
  notesLongTextHeights: '工作區 ／ 長文字高度',
  settingsTab: '設定中心 ／ 上次分類',
  tagSort: '收藏標籤 ／ 排序',
  tagDirection: '收藏標籤 ／ 方向',
  favoriteLastKind: '我的收藏 ／ 上次分頁',
  everythingLastQuery: 'Everything 追蹤 ／ 上次查詢',
  everythingSelectedTag: 'Everything 追蹤 ／ 標籤',
  everythingSidebarWidth: 'Everything 追蹤 ／ 側欄寬度',
  everythingColumns: 'Everything 追蹤 ／ 顯示欄位',
  everythingSortStates: 'Everything 追蹤 ／ 排序',
  everythingSelections: 'Everything 追蹤 ／ 選取列',
  everythingToolsExpanded: 'Everything 追蹤 ／ 工具展開',
  everythingColumnWidths: 'Everything 追蹤 ／ 欄寬',
  favoriteColumns: '我的收藏 ／ 顯示欄位',
  desktopStickers: '桌面便條 ／ 外觀、釘選來源與附件',
  floatingToolLayout: '浮動工具 ／ 排列與置頂',
  floatingLogsPinned: '浮動紀錄 ／ 置頂',
  favoriteShortcuts: '收藏快捷鍵 ／ 自訂按鍵',
  draftListWidth: '草稿筆記 ／ 清單寬度',
  draftBodyHeight: '草稿筆記 ／ 本文高度',
  focusShortcutIds: '專注模式 ／ 快捷鍵清單',
  toolSplitWidths: '工具視窗 ／ 分隔寬度',
  toolWindowSizes: '獨立工具 ／ 各視窗尺寸',
  snippetPicker: '常用文字片段 ／ 外部選單',
  logView: '紀錄瀏覽 ／ 範圍與版面',
  calendarScope: '日曆 ／ 範圍',
  searchDisplay: '搜尋 ／ 顯示範圍與自訂來源',
  globalSearchCriteria: '全域搜尋 ／ 預設條件',
  floatingSearchDatePresets: '浮動搜尋 ／ 日期快捷',
  floatingSearchLastState: '浮動搜尋 ／ 上次狀態',
  floatingSearchTablePresets: '浮動搜尋 ／ 表格快捷',
  floatingDropActionId: '浮動工具 ／ 拖放目標動作',
  floatingQuickActions: '快捷動作、收藏快速面板與標籤順序',
};

function audit() {
  const doc = documentFromHTML(fs.readFileSync(path.join(__dirname, '../src/index.html'), 'utf8'));
  const groups = catalog.sections.flatMap(([, ...ids]) => ids);
  const sorted = (values) => [...values].sort();
  const bindings = { ...catalog.controls, ...catalog.nativeControls };
  const defaults = { ...desktop.DEFAULTS, ...ui.DEFAULTS };
  const keys = Object.keys(defaults);
  const direct = Object.keys(bindings);
  const shared = Object.keys(ui.DEFAULTS).filter((k) => Object.hasOwn(desktop.DEFAULTS, k));
  assert.deepEqual(sorted(groups), sorted(catalog.groups.map((g) => g.id)));
  assert.deepEqual(sorted(Object.keys(catalog.groupsByKey)), sorted(keys));
  assert.deepEqual(sorted(shared), sorted(catalog.sharedNativeKeys));
  assert.deepEqual(sorted(keys), sorted([...direct, ...Object.keys(owners)]));
  assert.equal(new Set(Object.values(bindings)).size, direct.length);
  assert.deepEqual(sorted(catalog.numericKeys), sorted(direct.filter((k) => typeof defaults[k] === 'number')));
  for (const model of [ui, desktop]) {
    assert.deepEqual(model.normalize({}), model.DEFAULTS);
    assert.deepEqual(model.normalize(JSON.parse(JSON.stringify(model.DEFAULTS))), model.DEFAULTS);
  }
  for (const key of shared) assert.deepEqual(ui.DEFAULTS[key], desktop.DEFAULTS[key], key);
  const counts = {
    checks: 0,
    visible: 0,
    direct: direct.length,
    shared: shared.length,
    keys: keys.length,
    tabs: 0,
  };
  const rows = [];
  const compound = [];
  const quote = (value) => '`' + JSON.stringify(value).replaceAll('|', '\\|') + '`';
  for (const [section, ...ids] of catalog.sections) {
    rows.push('## ' + section, '');
    for (const id of ids) {
      const panel = doc.getElementById('settings-panel-' + id);
      const cards = panel.querySelectorAll('.settings-card');
      const label = catalog.groups.find((g) => g.id === id).label;
      counts.tabs += cards.length;
      if (catalog.labels[id]) assert.equal(catalog.labels[id].length, cards.length, id);
      const fields = keys.filter((key) => catalog.groupsByKey[key] === id);
      rows.push(
        '### ' + label + '（' + fields.length + '）',
        '',
        '|位置與用途|設定鍵|儲存|預設值|選項或範圍|還原|',
        '|---|---|---|---|---|---|'
      );
      const lines = [];
      for (const key of fields) {
        const store = shared.includes(key) ? '同步' : Object.hasOwn(ui.DEFAULTS, key) ? '主窗' : '桌面';
        const model = store === '桌面' ? desktop : ui;
        let location = owners[key],
          range = '專用設定或檢視記憶',
          index = cards.length;
        const initial = defaults[key];
        let value = quote(initial);
        if (initial && typeof initial === 'object' && Object.keys(initial).length) {
          compound.push('#### `' + key + '`', '', '```json', JSON.stringify(initial, null, 2), '```', '');
          value = '[結構](#' + key.toLowerCase() + ')';
        }
        if (bindings[key]) {
          const element = doc.getElementById(bindings[key]);
          assert.equal(element.closest('.settings-tab-panel').id, panel.id, key);
          const field = element.closest('label');
          const card = element.closest('.settings-card');
          index = cards.indexOf(card);
          assert.ok(index >= 0, key);
          if (!field.hidden) counts.visible++;
          const title = catalog.labels[id]?.[index] || card.querySelector('h2').textContent;
          const name = (field.querySelector('span') || field).textContent
            .trim()
            .replace(/\s+/g, ' ')
            .replace(/\s*\d+\s*(px|%)$/, '');
          location = title + ' ／ ' + name + (field.hidden ? '（舊版隱藏）' : '');
          let samples = [initial];
          if (element.type === 'checkbox') {
            samples = [true, false];
            range = '開關';
          } else if (element.tagName === 'SELECT') {
            samples = element
              .querySelectorAll('option')
              .map((o) => (catalog.numericKeys.includes(key) ? Number(o.value) : o.value));
            range = ['everythingStartQuery', 'floatingDropTag'].includes(key)
              ? '依本機清單'
              : samples.map(quote).join('、');
          } else if (['number', 'range'].includes(element.type)) {
            const low = +element.getAttribute('min'),
              high = +element.getAttribute('max');
            assert.ok(+initial >= low && +initial <= high, key);
            samples = [low, high].map((n) => (typeof initial === 'number' ? n : String(n)));
            range = key === 'notesCardHeight' ? '0 或 120–600' : low + '–' + high;
            if (+element.getAttribute('step') > 1) range += '（步長 ' + element.getAttribute('step') + '）';
          } else {
            assert.ok(require('../src/global-shortcuts').KEYS.includes(key), key);
            range = '全域快捷鍵';
            samples = ['', 'Control+Shift+F10'].map(require('../src/global-shortcuts').normalize);
          }
          assert.ok(samples.length, key);
          if (element.tagName === 'SELECT') assert.ok(samples.includes(initial), key);
          for (const sample of samples) {
            const result = model.normalize({ ...model.DEFAULTS, [key]: sample });
            assert.equal(result[key], sample, key + ' ' + sample);
            if (store === '同步')
              assert.equal(desktop.normalize({ [key]: sample })[key], sample, key + ' desktop');
            counts.checks++;
          }
        }
        const reset =
          key === 'favoriteShortcuts'
            ? '獨立還原'
            : key === 'compareWorkspace'
              ? '範本須勾選'
              : catalog.protectedSettings.some((p) => p.key === key)
                ? '須勾選'
                : '隨分類';
        lines.push({
          index,
          line:
            '|' +
            [location.replaceAll('|', '\\|'), '`' + key + '`', store, value, range, reset].join('|') +
            '|',
        });
      }
      rows.push(...lines.sort((a, b) => a.index - b.index).map((r) => r.line), '');
    }
  }
  assert.ok(keys.every((key) => groups.includes(catalog.groupsByKey[key])));
  const panel = require('../src/favorites-panel-preferences');
  const prompt = require('../src/prompt-builder-model');
  const extra = {
    收藏快速面板的單一動作: { defaults: panel.defaults, limits: panel.limits },
    收藏快捷鍵: require('../src/shortcuts').DEFAULTS,
    'ZIP 工具內偏好': require('../src/zip-preferences').defaults,
    提示詞產生器初始表單及外觀: { form: prompt.defaultState(), appearance: prompt.normalizeAppearance({}) },
    便條配置: require('../src/desktop-sticker-model').desktopLayout(),
    工作流程初始狀態: require('../src/workflow-store').empty(),
  };
  assert.deepEqual(panel.normalize({}), panel.defaults);
  const text = [
    '# 設定值與還原範圍',
    '',
    '由 `node build/settings-audit.js --write` 依程式預設值及介面產生。這份清單不含使用者的實際設定。詳見[盤點說明與驗收](SETTINGS_AUDIT.md)。',
    '',
    '共 ' +
      catalog.sections.length +
      ' 組、' +
      groups.length +
      ' 個分類、' +
      counts.tabs +
      ' 個分頁。主視窗 ' +
      Object.keys(ui.DEFAULTS).length +
      ' 鍵、桌面端 ' +
      Object.keys(desktop.DEFAULTS).length +
      ' 鍵，扣除 ' +
      shared.length +
      ' 個同步鍵後共 ' +
      keys.length +
      ' 鍵。',
    '',
    '主窗存於 `brs-settings-v1`，桌面存於 `desktop-state.json` 的 `settings`，同步鍵由主視窗同步到桌面端。表中選項採儲存格式。字串數值保留引號。還原欄適用於分類或全部還原，須勾選的項目預設保留。',
    '',
    ...rows,
    '## 複合預設值',
    '',
    ...compound,
    '## 工具內設定與獨立儲存的初始狀態',
    '',
    '以下是工具的內部預設或個別物件結構，不重複計入上方的設定鍵數量。',
    '',
    ...Object.entries(extra).flatMap(([name, value]) => [
      '### ' + name,
      '',
      '```json',
      JSON.stringify(value, null, 2),
      '```',
      '',
    ]),
  ].join('\n');
  return { counts, text };
}
module.exports = { audit, destination };
if (require.main === module) {
  const { counts, text } = audit();
  if (process.argv.includes('--write')) fs.writeFileSync(destination, text);
  else
    assert.equal(
      fs.readFileSync(destination, 'utf8').replaceAll('\r\n', '\n'),
      text,
      'Update the inventory with --write'
    );
  console.log(counts);
}
