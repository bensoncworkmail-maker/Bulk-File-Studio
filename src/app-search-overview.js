'use strict';

function sorter(order) {
  if (order === 'recent') return (a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '');
  if (order !== 'az' && order !== 'za') return null;
  const names = new Intl.Collator('zh-Hant', { numeric: true });
  return (a, b) => names.compare(a.title, b.title) * (order === 'az' ? 1 : -1);
}

// Only enrich the current page. The floating window receives read-only descriptions
// of related items. Nested items never grant an extra action target.
function create({
  live,
  records,
  sheets,
  catalog,
  owners,
  allowedRecords,
  paths,
  tags,
  tools,
  criteria,
  cell,
  pathKey,
  pathText,
  floating
}) {
  const showRecords = !floating || criteria.sources.includes('records');
  const showFiles = criteria.includePaths && (!floating || criteria.sources.includes('paths'));
  const details = new Map(),
    recent = new Map();
  const push = (map, key, value) => {
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(value);
  };
  const ref = (r) => ({ ...(floating ? {} : { id: r.id }), title: r.title, sheet: sheets.get(r.sheetId).name });
  const file = (f) => ({
    path: f.path,
    favoriteId: f.id,
    type: f.type,
    title: f.label && f.label !== f.path ? f.label : f.path.split(/[\\/]/).filter(Boolean).at(-1) || f.path,
    kind: 'path'
  });
  const links = (ids) =>
    Array.from(ids)
      .slice(0, 30)
      .map((id) => ref(records.get(id)));
  for (const r of live) {
    if (!floating) for (const id of owners(r)) if (r.id !== id && allowedRecords.has(id)) push(details, id, r.id);
    if (showRecords && criteria.sources.includes('structure')) push(recent, r.sheetId, r);
  }
  function record(item) {
    const r = records.get(item.id),
      s = sheets.get(r.sheetId),
      children = details.get(r.id) || [];
    const fields = [];
    for (const field of s.fields) {
      if (field.type === 'relation' && !floating) continue;
      const value = cell(field, r.values[field.id]);
      if (value && (criteria.includePaths || !pathText(value)))
        fields.push({ label: field.label, value: String(value).slice(0, 400) });
      if (fields.length === 24) break;
    }
    if (floating) {
      return {
        ...item,
        fields,
        tags: criteria.includeTags ? r.tags.slice(0, 30) : [],
        notes: criteria.includeNotes ? r.notes.slice(0, 4000) : '',
        truncated: criteria.includeNotes && r.notes.length > 4000,
        files: showFiles ? r.fileLinks.slice(0, 30).map((f) => ({ title: f.label, path: f.path })) : [],
        fileCount: showFiles ? r.fileLinks.length : 0
      };
    }
    return {
      ...item,
      fields,
      parents: [...owners(r)]
        .filter((id) => id !== r.id)
        .slice(0, 30)
        .map((id) => (allowedRecords.has(id) ? ref(records.get(id)) : null))
        .filter(Boolean),
      children: links(children),
      childCount: children.length,
      tags: criteria.includeTags ? r.tags : [],
      notes: criteria.includeNotes ? r.notes.slice(0, 4000) : '',
      truncated: criteria.includeNotes && r.notes.length > 4000,
      fileCount: showFiles ? r.fileLinks.length : 0,
      files: criteria.includePaths
        ? r.fileLinks.slice(0, 30).map((link) => {
            const favorite = catalog.get(link.favoriteId);
            return favorite
              ? file(favorite)
              : { kind: 'path', path: link.path, type: link.type, title: link.label || link.path, pending: true };
          })
        : []
    };
  }
  return (item) => {
    switch (item.kind) {
      case 'record':
        return record(item);
      case 'path':
        return showRecords ? item : { ...item, records: [], masters: [] };
      case 'favorite': {
        const refs = paths.get(pathKey(item.path))?.records || [];
        return {
          ...item,
          tags: criteria.includeTags ? item.tags : [],
          records: showRecords ? links(refs) : [],
          recordCount: showRecords ? refs.size || 0 : 0
        };
      }
      case 'tag':
        return {
          ...item,
          ...(!showRecords ? { records: [] } : {}),
          files:
            floating && !criteria.sources.includes('favorites')
              ? []
              : tags
                  .get(item.id)
                  .favorites.slice(0, 30)
                  .map((id) => {
                    const f = catalog.get(id);
                    return floating
                      ? {
                          title:
                            f.label && f.label !== f.path && (criteria.includePaths || !pathText(f.label))
                              ? f.label
                              : criteria.includePaths
                                ? file(f).title
                                : '未命名收藏'
                        }
                      : file(f);
                  })
        };
      case 'sheet':
        return {
          ...item,
          fields: sheets.get(item.id).fields.map((f) => ({ label: f.label, value: f.type })),
          records: (recent.get(item.id) || [])
            .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
            .slice(0, 5)
            .map(ref)
        };
      case 'template':
        return {
          ...item,
          fields: (tools.templates || [])
            .find((t) => t.id === item.id)
            ?.document.sheets.map((s) => ({
              label: s.name,
              value: s.fields
                .map((f) => f.label)
                .join('、')
                .slice(0, 400)
            }))
        };
      case 'view': {
        const view = (tools.views || []).find((v) => v.id === item.id);
        return {
          ...item,
          fields: [
            { label: '關鍵字', value: view.state.query },
            { label: '標籤', value: view.state.tag }
          ]
        };
      }
      default:
        return item;
    }
  };
}
module.exports = { create, sorter };
