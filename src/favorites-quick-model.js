'use strict';
// The panel, its read-only preview and the main process share the same scope rules.
(() => {
  const F =
    typeof module !== 'undefined' && module.exports
      ? require('./favorites-model')
      : globalThis.favoritesModel;
  const lower = (s) => s.toLocaleLowerCase();
  const keys = (action) => action.tagKeys || [action.tag ?? null];
  const keyOf = (tag) => (tag === null ? null : lower(tag));
  function catalog(items) {
    const tags = new Map([
      [null, { key: null, name: '全部收藏', items }],
      ['', { key: '', name: '未分類', items: [] }],
    ]);
    for (const item of items) {
      if (!item.tags.length) tags.get('').items.push(item);
      for (const name of item.tags) {
        const key = lower(name);
        if (!tags.has(key)) tags.set(key, { key, name, items: [] });
        tags.get(key).items.push(item);
      }
    }
    return tags;
  }
  function groups(tags, action) {
    return Array.from(
      new Set(keys(action).map(keyOf)),
      (key) => tags.get(key) || { key, name: key, missing: true, items: [] }
    );
  }
  function matches(group, query) {
    const q = lower(query.trim());
    if (!q) return group.items;
    return group.items.filter((r) => [r.label || '', r.path, ...r.tags].some((s) => lower(s).includes(q)));
  }
  function results(group, query, descending = false) {
    return F.sortItems(matches(group, query), 'name', descending ? 'desc' : 'asc');
  }
  function allowed(action, group, pinEnabled) {
    if (group.missing) return [];
    return ['batchOpen', 'main', 'copy', 'batchLocations', 'pin'].filter(
      (k) => action.menuItems?.[k] !== false && (k !== 'pin' || (group.key && pinEnabled))
    );
  }
  function rowActions(action, row, pinEnabled) {
    const result = row.status === 'ready' ? ['open', 'show'] : [];
    if (action.singleCopy ?? action.menuItems?.copy !== false)
      result.push('copyName', 'copyPath', 'copyParent');
    if (action.menuItems?.main !== false) {
      result.push('mainRow', 'edit', 'remove');
      if (row.status !== 'ready') result.push('relink');
    }
    if (pinEnabled && row.status === 'ready' && action.menuItems?.pin !== false) result.push('pinItem');
    return result;
  }
  function counts(rows) {
    const ready = rows.filter((r) => r.status === 'ready');
    return {
      copy: new Set(rows.map((r) => r.pathKey)).size,
      batchOpen: ready.length,
      batchLocations: new Set(ready.map((r) => r.parentKey)).size,
    };
  }
  const api = Object.freeze({ catalog, groups, matches, results, allowed, rowActions, counts, keys, keyOf });
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else globalThis.favoritesQuickModel = api;
})();
