const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('tft', {
  liveGame: () => ipcRenderer.invoke('live-game'),
  version: () => ipcRenderer.invoke('app-version'),
  quit: () => ipcRenderer.send('quit'),
  resetLayout: () => ipcRenderer.send('reset-layout'),
  onLayoutReset: (cb) => {
    const handler = () => cb();
    ipcRenderer.on('layout-reset', handler);
    return () => ipcRenderer.removeListener('layout-reset', handler);
  },
  clickThrough: (enabled) => ipcRenderer.send('click-through', enabled)
});
