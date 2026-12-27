'use strict';
// Decorate only the page that will be returned. Membership, order and action indexes
// are determined by app-search-model, never by the text we choose for a row.
function create({ records, sheets, cell, criteria, fold, tokens, pathText, snippet }) {
  const compact = (value) =>
    String(value ?? '')
      .replace(/\s+/gu, ' ')
      .trim();
  function excerpt(parts) {
    for (const [label, raw] of parts) {
      if (!raw) continue;
      const text = compact(raw),
        normalized = fold(text);
      let i = Infinity;
      for (const t of tokens) {
        const pos = normalized.indexOf(t);
        if (pos !== -1) i = Math.min(i, pos);
      }
      if (!Number.isFinite(i)) continue;
      const start = Math.max(0, i - 18);
      return {
        label,
        text: (start ? '…' : '') + text.slice(start, start + snippet) + (start + snippet < text.length ? '…' : '')
      };
    }
  }
  return (item) => {
    if (item.kind !== 'record') return item;
    const r = records.get(item.id),
      s = sheets.get(r.sheetId),
      parts = [],
      fields = [];
    for (const f of s.fields) {
      const val = cell(f, r.values[f.id]);
      if (!val || (!criteria.includePaths && pathText(val))) continue;
      const value = String(val);
      if (fields.length < 24) fields.push({ label: f.label, value: value.slice(0, 400) });
      parts.push([f.label, value]);
    }
    const tags = criteria.includeTags ? r.tags : [];
    if (criteria.includeTags)
      for (const tag of [...tags, ...(r.favoriteTagLinks || []).map((a) => a.tag)]) parts.push(['標籤', tag]);
    if (criteria.includeNotes) parts.push(['筆記', r.notes]);
    if (criteria.includePaths) for (const link of r.fileLinks) parts.push(['位置', link.path], ['名稱', link.label]);
    const hit = item.match === '直接符合' ? excerpt(parts) : null;
    const notes = criteria.includeNotes ? r.notes : '';
    const summary = hit?.text || compact(notes || parts[0]?.[1] || item.context).slice(0, snippet);
    return {
      ...item,
      summary,
      matchedField: hit?.label || '',
      fields,
      notes: notes.slice(0, 4000),
      truncated: notes.length > 4000,
      tags: tags.slice(0, 30)
    };
  };
}
module.exports = { create };
