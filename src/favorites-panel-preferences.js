'use strict';
// One record per stable shortcut ID.  Positions are transient, in Electron screen coordinates.
// Only the dimensions and presentation are preferences. Scope/permissions are configured separately.
(() => {
  const defaults = Object.freeze({
    interaction: 'click',
    density: 'normal',
    descending: false,
    compact: false,
    onTop: false,
    remember: true,
    side: 222,
    width: 790,
    height: 508,
    customSize: false,
  });
  const choices = { interaction: ['click', 'hover'], density: ['normal', 'dense', 'relaxed'] };
  const limits = { side: [140, 360], width: [320, 2560], height: [275, 1800] };
  function validate(patch) {
    if (!patch || typeof patch !== 'object' || Array.isArray(patch)) throw Error('收藏面板偏好無效');
    for (const [key, value] of Object.entries(patch)) {
      if (!Object.hasOwn(defaults, key)) throw Error('未知的收藏面板偏好');
      if (
        choices[key]
          ? !choices[key].includes(value)
          : limits[key]
            ? !Number.isInteger(value) || value < limits[key][0] || value > limits[key][1]
            : typeof value !== 'boolean'
      )
        throw Error('收藏面板偏好無效：' + key);
    }
    return patch;
  }
  function normalize(input) {
    const prefs = { ...defaults, ...validate(input) };
    if (!prefs.remember) for (const k of ['side', 'width', 'height', 'customSize']) prefs[k] = defaults[k];
    return prefs;
  }
  function read(action) {
    return normalize(action.favoritePanel ?? {});
  }
  // Never interpret a partial order as a change of scope. '' is deliberately a valid key.
  function reorder(current, next) {
    if (
      !Array.isArray(current) ||
      current.length < 2 ||
      !Array.isArray(next) ||
      next.length !== current.length ||
      new Set(next).size !== next.length ||
      !current.every((k) => typeof k === 'string' && next.includes(k))
    )
      throw Error('標籤順序無效，請重新開啟面板。');
    return [...next];
  }
  function move(items, from, to) {
    if (![from, to].every((i) => Number.isInteger(i) && i >= 0 && i < items.length)) return items;
    const next = items.slice();
    next.splice(to, 0, ...next.splice(from, 1));
    return next;
  }
  const api = Object.freeze({ defaults, limits, normalize, read, validate, reorder, move });
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else globalThis.favoritesPanelPreferences = api;
})();
