'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld(
  'favoritesQuickAPI',
  Object.freeze({
    get: () => ipcRenderer.invoke('favorites-quick-get'),
    perform: (request) => ipcRenderer.invoke('favorites-quick-perform', request),
    onTheme: (callback) => ipcRenderer.on('favorites-quick-theme', (_, value) => callback(value)),
  })
);
