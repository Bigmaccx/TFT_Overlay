const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('tft', {
  liveGame: () => ipcRenderer.invoke('live-game'),
  quit: () => ipcRenderer.send('quit'),
  clickThrough: (enabled) => ipcRenderer.send('click-through', enabled)
});
