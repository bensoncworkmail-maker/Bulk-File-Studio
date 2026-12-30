'use strict';
(() => {
  const api = window.favoritesQuickAPI,
    view = window.favoritesQuickView;
  const root = document.getElementById('surface');
  const panel = view.mount(root, { perform: api.perform });
  const theme = (prefs) => view.setTheme(document.documentElement, prefs);
  api
    .get()
    .then((data) => {
      theme(data);
      panel.update({ ...data, catalog: window.favoritesQuickModel.catalog(data.items) });
      api.onTheme((prefs) => {
        theme(prefs);
        panel.theme(prefs);
      });
      return api.perform({ op: 'ready', token: data.token });
    })
    .catch((error) => {
      root.replaceChildren(
        view.el('p', 'quick-status error', String(error.message || error)),
        view.button('關閉', 'btn', () => window.close(), '關閉')
      );
    });
})();
