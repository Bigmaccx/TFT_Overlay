const { app, BrowserWindow, globalShortcut, ipcMain, screen } = require('electron');
const path = require('path');
const https = require('https');

let win;
let detailWin;
let detailComp = null;

// Standardgröße: breit genug, damit bis zu 9 Champions in einer Reihe passen
function defaultBounds() {
  const { width, height } = screen.getPrimaryDisplay().workAreaSize;
  const w = Math.min(640, width - 40);
  return { width: w, height: Math.min(720, height - 100), x: width - w - 20, y: 60 };
}

function createWindow() {
  const b = defaultBounds();
  win = new BrowserWindow({
    ...b,
    minWidth: 420,
    minHeight: 300,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: false,
    resizable: true,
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

function detailBounds() {
  const area = screen.getPrimaryDisplay().workArea;
  const b = win && !win.isDestroyed() ? win.getBounds() : defaultBounds();
  const width = 420, height = 560;
  return { x: Math.max(area.x, Math.min(b.x - width - 12, area.x + area.width - width)), y: Math.max(area.y, Math.min(b.y, area.y + area.height - height)), width, height };
}

function openDetail(comp) {
  detailComp = comp;
  if (detailWin && !detailWin.isDestroyed()) {
    detailWin.webContents.send('detail-comp-changed', detailComp);
    detailWin.show(); detailWin.focus(); return;
  }
  detailWin = new BrowserWindow({ ...detailBounds(), minWidth: 340, minHeight: 420, transparent: true, frame: false, alwaysOnTop: true, resizable: true, hasShadow: false, webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false } });
  detailWin.setAlwaysOnTop(true, 'screen-saver');
  detailWin.on('closed', () => { detailWin = null; });
  detailWin.webContents.on('did-finish-load', () => { detailWin?.webContents.send('detail-comp-changed', detailComp); detailWin?.show(); });
  if (process.env.NODE_ENV === 'development') detailWin.loadURL('http://localhost:5173/#/detail');
  else detailWin.loadFile(path.join(__dirname, '..', 'dist', 'index.html'), { hash: '/detail' });
}

function resetLayout() {
  if (win) { win.setBounds(defaultBounds()); win.webContents.send('layout-reset'); }
  if (detailWin && !detailWin.isDestroyed()) detailWin.close();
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
ipcMain.handle('app-version', () => app.getVersion());
ipcMain.handle('get-detail-comp', () => detailComp);
ipcMain.on('open-detail', (_event, comp) => openDetail(comp));
ipcMain.on('close-detail', () => { if (detailWin && !detailWin.isDestroyed()) detailWin.close(); });
ipcMain.on('quit', () => app.quit());
ipcMain.on('reset-layout', resetLayout);
ipcMain.on('click-through', (_e, enabled) => {
  if (win) win.setIgnoreMouseEvents(!!enabled, { forward: true });
});

app.whenReady().then(() => {
  createWindow();
  globalShortcut.register('F2', () => {
    if (!win) return;
    const visible = win.isVisible();
    visible ? win.hide() : win.show();
    if (detailWin && !detailWin.isDestroyed()) visible ? detailWin.hide() : detailWin.show();
  });
  globalShortcut.register('F4', resetLayout);
});

app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('window-all-closed', () => app.quit());
