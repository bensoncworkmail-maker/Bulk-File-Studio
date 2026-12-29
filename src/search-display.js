'use strict';
// Shared by the privileged data providers and settings editor. Preferences contain
// identifiers and presentation flags only. Labels and values come from the live sheet.
(() => {
  const idPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
  const sources = ['records', 'paths', 'favorites', 'tags', 'structure'];
  const contact = /電話|手機|電郵|信箱|郵件地址|phone|mobile|e[- ]?mail|tel\b/i;
  const useful = /代號|編號|狀態|職位|部門|客戶|位置|文件|類型|金額|到期|地址|contact|status|company|address/i;
  function normalize(raw = {}, strict = false) {
    function check(condition) {
      if (!condition && strict) throw Error('搜尋顯示設定無效，請重新選擇欄位或還原預設。');
      return !!condition;
    }
    const obj = (x) => x && typeof x === 'object' && !Array.isArray(x);
    if (!check(obj(raw))) raw = {};
    const array = (v, n) => (v == null ? [] : check(Array.isArray(v) && v.length <= n) ? v : []);
    const valid = (id) => typeof id === 'string' && idPattern.test(id);
    const ids = (v, n, allow = valid) => [...new Set(array(v, n).filter((x) => check(allow(x))))];
    const option = (allowed, v, d) => (v == null ? d : check(allowed.includes(v)) ? v : d);
    const tables = [],
      seen = new Set();
    for (const p of array(raw.tables, 100)) {
      if (!check(obj(p) && valid(p.id) && !seen.has(p.id))) continue;
      seen.add(p.id);
      const order = ids(p.order, 50),
        members = (id) => valid(id) && order.includes(id);
      tables.push({
        id: p.id,
        order,
        lines: option([1, 2, 3], p.lines, 2),
        hideEmpty: option([true, false], p.hideEmpty, true),
        summary: ids(p.summary, 50, members),
        details: ids(p.details, 50, members),
        copy: ids(p.copy, 50, members)
      });
    }
    const c = raw.custom && check(obj(raw.custom)) ? raw.custom : {};
    const custom = {
      sources: ids(c.sources ?? sources, 5, (k) => sources.includes(k)),
      tableMode: option(['all', 'selected'], c.tableMode, 'all'),
      sheetIds: ids(c.sheetIds, 100),
      period: option(['all', 'today', 'week', 'month'], c.period, 'all'),
      sort: option(['default', 'relevance', 'recent', 'az', 'za'], c.sort, 'relevance')
    };
    return { tables, custom };
  }
  function profile(sheet, prefs) {
    const fields = sheet.fields || [],
      ids = fields.map((f) => f.id);
    const p = prefs?.tables?.find((p) => p.id === sheet.id);
    const copy = fields.filter((f) => ['phone', 'email'].includes(f.type) || contact.test(f.label)).map((f) => f.id);
    const summary = [...new Set([...copy, ...fields.filter((f) => useful.test(f.label)).map((f) => f.id)])].slice(0, 3);
    if (!p)
      return {
        id: sheet.id,
        order: [...copy, ...ids.filter((id) => !copy.includes(id))],
        lines: 2,
        hideEmpty: true,
        summary,
        details: [...ids],
        copy
      };
    // Ignore removed fields. Newly added fields stay available in the detail view.
    const keep = (arr) => arr.filter((id) => ids.includes(id)),
      added = ids.filter((id) => !p.order.includes(id));
    return {
      ...p,
      order: [...keep(p.order), ...added],
      summary: keep(p.summary),
      details: [...keep(p.details), ...added],
      copy: keep(p.copy)
    };
  }
  function project(sheet, prefs, valueOf, { allow = () => true, limit = 400, main = false } = {}) {
    const p = profile(sheet, prefs),
      custom = prefs?.tables?.some((t) => t.id === sheet.id);
    const byId = new Map(sheet.fields.map((f) => [f.id, f])),
      fields = [],
      preview = [];
    for (const id of p.order) {
      const field = byId.get(id);
      if (!field || (!p.details.includes(id) && !p.summary.includes(id))) continue;
      const raw = valueOf(field),
        value = raw == null || !String(raw).trim() ? '' : String(raw);
      if (!allow(value, field)) continue;
      const entry = {
        id,
        label: field.label,
        value: value.length > limit ? value.slice(0, limit) + '…' : value,
        copy: !!value && value.length <= Math.min(limit, 4096) && p.copy.includes(id)
      };
      if (p.summary.includes(id) && (value || !p.hideEmpty)) preview.push(entry);
      if (p.details.includes(id) && (value || !p.hideEmpty) && !(main && !custom && field.type === 'relation'))
        fields.push(entry);
    }
    return { fields, preview, lines: p.lines, hideEmpty: p.hideEmpty, custom: !!custom };
  }
  function logRows(doc, result, prefs, read) {
    const records = new Map(doc.records.map((r) => [r.id, r])),
      sheets = new Map(doc.sheets.map((s) => [s.id, s]));
    // Only augment rows already authorised, filtered and paginated by viewData.
    for (const row of [...result.rows, ...(result.pinned || [])]) {
      const record = records.get(row.id),
        sheet = sheets.get(record?.sheetId);
      if (!sheet) continue;
      const { preview, lines, custom } = project(sheet, prefs, (f) => read(doc, record, f));
      Object.assign(row, { preview, lines, custom });
    }
    return result;
  }
  function period(name, now) {
    if (name === 'all') return { modifiedFrom: '', modifiedTo: '' };
    const stamp = (d) =>
      [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
    const start = new Date(now);
    if (name === 'week') start.setDate(start.getDate() - 6);
    if (name === 'month') start.setDate(1);
    return { modifiedFrom: stamp(start), modifiedTo: stamp(now) };
  }
  function quickMode(mode, base, tables, custom, now = new Date()) {
    if (mode === 'general') return base;
    const clients = mode === 'clients',
      docs = mode === 'docs',
      recent = mode === 'recent';
    const pattern = clients
      ? /客戶|客人|聯絡人|联系人|客戶資料|客户|client|customer|contact/i
      : /文件|檔案|文檔|文档|位置|合約|document|file|contract/i;
    const spec =
      mode === 'custom'
        ? custom
        : {
            sources: docs ? ['records', 'paths', 'favorites'] : ['records'],
            tableMode: recent ? 'all' : 'selected',
            sheetIds: recent ? [] : tables.filter((t) => pattern.test(t.name)).map((t) => t.id),
            period: recent ? 'week' : 'all',
            sort: recent ? 'recent' : 'relevance'
          };
    const c = base.criteria;
    const selected = c.tableMode === 'selected' || spec.tableMode === 'selected';
    const sheetIds =
      spec.tableMode === 'selected'
        ? spec.sheetIds.filter((id) => c.tableMode !== 'selected' || c.sheetIds.includes(id))
        : c.sheetIds;
    return {
      criteria: {
        ...c,
        ...period(spec.period, now),
        tableMode: selected ? 'selected' : 'all',
        sheetIds,
        sources: c.sources.filter((k) => spec.sources.includes(k))
      },
      sort: spec.sort,
      kind: 'all',
      datePresetId: '',
      includeRelated: base.includeRelated
    };
  }
  const api = Object.freeze({ normalize, profile, project, logRows, quickMode });
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.searchDisplay = api;
})();
