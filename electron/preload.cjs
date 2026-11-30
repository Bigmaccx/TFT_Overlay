const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('tft', {
  liveGame: () => ipcRenderer.invoke('live-game'),
  version: () => ipcRenderer.invoke('app-version'),
  quit: () => ipcRenderer.send('quit'),
  resetLayout: () => ipcRenderer.send('reset-layout'),
  openDetail: (comp) => ipcRenderer.send('open-detail', comp),
  closeDetail: () => ipcRenderer.send('close-detail'),
  getDetailComp: () => ipcRenderer.invoke('get-detail-comp'),
  onDetailComp: (cb) => { const handler = (_event, comp) => cb(comp); ipcRenderer.on('detail-comp-changed', handler); return () => ipcRenderer.removeListener('detail-comp-changed', handler); },
  onLayoutReset: (cb) => {
    const handler = () => cb();
    ipcRenderer.on('layout-reset', handler);
    return () => ipcRenderer.removeListener('layout-reset', handler);
  },
  clickThrough: (enabled) => ipcRenderer.send('click-through', enabled)
});
