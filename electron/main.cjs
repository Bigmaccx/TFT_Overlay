const { app, BrowserWindow, globalShortcut, ipcMain, screen } = require('electron');
const path = require('path');
const https = require('https');

let win;

function createWindow() {
  const { width } = screen.getPrimaryDisplay().workAreaSize;
  win = new BrowserWindow({
    width: 380,
    height: 640,
    x: width - 400,
    y: 80,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    hasShadow: false,
    icon: path.join(__dirname, '..', 'assets', 'icon.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  win.setAlwaysOnTop(true, 'screen-saver');

  if (process.env.NODE_ENV === 'development') {
    win.loadURL('http://localhost:5173');
  } else {
    win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }
}

// Riot Live Client Data API (lokal, selbstsigniertes Zertifikat)
function fetchLiveGame() {
  return new Promise((resolve) => {
    const req = https.get(
      'https://127.0.0.1:2999/liveclientdata/allgamedata',
      { rejectUnauthorized: false, timeout: 1500 },
      (res) => {
        let data = '';
        res.on('data', (c) => (data += c));
        res.on('end', () => {
          try { resolve(JSON.parse(data)); } catch { resolve(null); }
        });
      }
    );
    req.on('error', () => resolve(null));
    req.on('timeout', () => { req.destroy(); resolve(null); });
  });
}

ipcMain.handle('live-game', fetchLiveGame);
ipcMain.on('quit', () => app.quit());
ipcMain.on('click-through', (_e, enabled) => {
  if (win) win.setIgnoreMouseEvents(!!enabled, { forward: true });
});

app.whenReady().then(() => {
  createWindow();
  globalShortcut.register('F2', () => {
    if (!win) return;
    win.isVisible() ? win.hide() : win.show();
  });
});

app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('window-all-closed', () => app.quit());
