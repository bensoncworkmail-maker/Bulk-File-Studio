'use strict';

// Describe matches from the same permitted fields used by app-search-model.
// Sorting uses scores only. No field excerpt or detail is sent for off-page hits.
function create({ records, sheets, areas, criteria, cell, fold, tokens, pathText, snippet, query, category }) {
  const term = fold(query.trim());
  const compact = (v) =>
    String(v ?? '')
      .replace(/\s+/gu, ' ')
      .trim();
  const unique = [...new Set(tokens)];
  function best(item, explain) {
    if (!term) return { score: 0 };
    if (item.match && item.match !== '直接符合') return { score: 0, matchedField: item.match };
    let score = 1,
      matchedField = '',
      excerpt = '';
    function consider(weight, label, raw) {
      if (!raw || weight + 1 <= score) return;
      const original = String(raw),
        value = fold(original);
      let at = Infinity,
        hits = 0;
      for (const token of unique) {
        const i = value.indexOf(token);
        if (i < 0) continue;
        at = Math.min(i, at);
        hits++;
      }
      if (!hits) return;
      const next = weight + hits / unique.length;
      if (next <= score) return;
      score = next;
      if (explain) {
        const start = Math.max(0, at - 18),
          end = start + snippet;
        matchedField = label;
        excerpt = (start ? '…' : '') + compact(original.slice(start, end)) + (end < original.length ? '…' : '');
      }
    }
    const r = item.kind === 'record' && records.get(item.id);
    if (r) {
      const sheet = sheets.get(r.sheetId);
      consider(fold(item.title.trim()) === term ? 100 : 90, '標題', item.title);
      if (score < 90) {
        for (const f of sheet.fields) {
          const value = cell(f, r.values[f.id]);
          if (!value) continue;
          if (pathText(value)) {
            if (criteria.includePaths) consider(20, '路徑', value);
          } else consider(80, f.label, value);
        }
        if (criteria.includeTags) {
          for (const tag of r.tags) consider(62, '標籤', tag);
          for (const link of r.favoriteTagLinks || []) consider(62, '標籤', link.tag);
        }
        if (criteria.includeNotes) consider(60, '筆記', r.notes);
        const group = areas.get(sheet.areaId);
        consider(50, '表格', sheet.name);
        consider(50, '群組', group?.name || '未分組');
        if (group) consider(50, '主檔分類', category(group));
        if (criteria.includePaths)
          for (const link of r.fileLinks) {
            if (link.label !== link.path) consider(45, '檔案名稱', link.label);
            consider(45, '檔案名稱', link.path?.split(/[\\/]/).at(-1));
            consider(20, '路徑', link.path);
          }
      }
    } else if (item.path) {
      const name = item.path.split(/[\\/]/).filter(Boolean).at(-1);
      if (item.title !== item.path && (item.title !== name || item.kind === 'favorite'))
        consider(fold(item.title) === term ? 85 : 65, item.kind === 'favorite' ? '收藏名稱' : '名稱', item.title);
      if (criteria.includeTags) for (const tag of item.tags || []) consider(62, '標籤', tag);
      if (criteria.includePaths) {
        consider(fold(name) === term ? 77 : 55, '檔案名稱', name);
        consider(20, '路徑', item.path);
      }
    } else {
      consider(fold(item.title) === term ? 100 : 90, '名稱', item.title);
      if (item.kind === 'sheet') for (const f of sheets.get(item.id).fields) consider(70, '欄位', f.label);
      consider(42, '內容', item.summary);
    }
    return { score, matchedField, excerpt };
  }
  function order(items) {
    if (!term || items.length < 2) return;
    const scores = new Map(items.map((item) => [item, best(item, false).score]));
    // Stable ties preserve the normal category order.
    items.sort((a, b) => scores.get(b) - scores.get(a));
  }
  function decorate(item) {
    const { matchedField = '', excerpt = '' } = best(item, true);
    const hit = { matchedField, excerpt };
    if (item.kind !== 'record') return { ...item, ...hit };
    const fallback = compact(item.notes || item.fields?.[0]?.value || item.context).slice(0, snippet);
    return { ...item, ...hit, summary: matchedField === '標題' ? fallback : excerpt || fallback };
  }
  return { order, decorate };
}
module.exports = { create };
