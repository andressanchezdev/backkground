const { app, BrowserWindow, Menu, Tray, dialog, ipcMain, nativeImage, net, powerMonitor, protocol, screen, session, desktopCapturer } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const { createWallpapers } = require('./desktop/wallpaper');
const { watchDesktopClicks } = require('./desktop/mouse');

const ORIGIN = 'app://wallpapar';
const PRELOAD = path.join(__dirname, 'preload.js');
let panel = null;
let tray = null;
let wallpapers = null;
let prefs = { wallpaper: false, audio: false };
let lastError = '';

// Protocolo propio: permite modulos, fetch y CSP sin usar file://
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }
]);
// Una ventana detras del escritorio parece "tapada": no debe dejar de dibujar.
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');

const prefsFile = () => path.join(app.getPath('userData'), 'desktop.json');

function loadPrefs() {
  try {
    prefs = { ...prefs, ...JSON.parse(fs.readFileSync(prefsFile(), 'utf8')) };
  } catch {
    // Primera ejecucion.
  }
}

function savePrefs(changes) {
  Object.assign(prefs, changes);
  fs.writeFileSync(prefsFile(), JSON.stringify(prefs));
}

function serveAppFiles() {
  protocol.handle('app', (request) => {
    const relative = decodeURIComponent(new URL(request.url).pathname).replace(/^\/+/, '');
    const file = path.resolve(__dirname, relative);
    const inside = path.relative(__dirname, file);
    if (inside.startsWith('..') || path.isAbsolute(inside)) {
      return new Response('Prohibido', { status: 403 });
    }
    return net.fetch(pathToFileURL(file).toString());
  });
}

// Solo la salida de audio del equipo (loopback). El microfono queda bloqueado.
function restrictPermissions() {
  // La captura de pantalla/salida llega como "media" sin tipos; microfono y camara
  // llegan con mediaTypes, y se rechazan.
  const allowed = (permission, details) =>
    permission === 'display-capture' || (permission === 'media' && details?.mediaTypes?.length === 0);
  session.defaultSession.setPermissionRequestHandler((contents, permission, callback, details) => callback(allowed(permission, details)));
  session.defaultSession.setPermissionCheckHandler((contents, permission) => permission === 'display-capture');
  session.defaultSession.setDisplayMediaRequestHandler((request, callback) => {
    desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } })
      .then((sources) => callback({ video: sources[0], audio: 'loopback' }))
      .catch(() => callback({}));
  });
}

// El segundo argumento (true) cuenta como gesto del usuario: no aparece ningun dialogo.
function applyAudio(window) {
  window.webContents.executeJavaScript(`window.wallpaper?.setAudio(${Boolean(prefs.audio)})`, true)
    .catch((error) => console.error(error));
}

const state = () => ({ ...prefs, error: lastError });

// Mantiene al dia el panel y el menu de la bandeja.
function publish() {
  if (panel) panel.webContents.send('state', state());
  createMenus();
}

function setAudio(on) {
  lastError = '';
  savePrefs({ audio: Boolean(on) });
  wallpapers.all().forEach(applyAudio);
  publish();
}

function setWallpaper(on) {
  lastError = '';
  savePrefs({ wallpaper: Boolean(on) });
  if (on) wallpapers.create();
  else wallpapers.destroy();
  publish();
}

// Se pausa con la sesion bloqueada o cuando una ventana tapa ese monitor.
let locked = false;
let covered = null;

const contains = (bounds, point) => point.x >= bounds.x && point.y >= bounds.y
  && point.x < bounds.x + bounds.width && point.y < bounds.y + bounds.height;

function updatePause() {
  for (const w of wallpapers.all()) {
    w.webContents.send('set-paused', locked || (covered !== null && contains(w.displayBounds, covered)));
  }
}

function setPaused(paused) {
  locked = paused;
  updatePause();
}

// Detras de los iconos no llega el raton: solo se envia su posicion (no los clics).
function followCursor() {
  let last = '';
  setInterval(() => {
    const point = screen.getCursorScreenPoint();
    const key = `${point.x},${point.y}`;
    if (key === last) return;
    last = key;
    for (const window of wallpapers.all()) {
      const { x, y, width, height } = window.displayBounds;
      const inside = point.x >= x && point.y >= y && point.x < x + width && point.y < y + height;
      window.webContents.send('cursor', inside ? { x: point.x - x, y: point.y - y } : null);
    }
  }, 33);
}

// Los clics sobre el escritorio se entregan a la ventana de fondo de ese monitor.
function forwardClicks() {
  const stop = watchDesktopClicks(({ down, x, y }) => {
    const point = screen.screenToDipPoint({ x, y });
    for (const window of wallpapers.all()) {
      const bounds = window.displayBounds;
      if (contains(bounds, point) || !down) window.webContents.send('mouse', { down, x: point.x - bounds.x, y: point.y - bounds.y });
    }
  }, (center) => {
    covered = center && screen.screenToDipPoint(center);
    updatePause();
  });
  app.on('will-quit', stop);
}

function showPanel() {
  if (panel) {
    if (panel.isMinimized()) panel.restore();
    panel.show();
    panel.focus();
    return;
  }
  panel = new BrowserWindow({
    width: 1120,
    height: 720,
    minWidth: 760,
    minHeight: 520,
    backgroundColor: '#0b0d14',
    autoHideMenuBar: true,
    title: 'WALLPAPAR · Panel de control',
    webPreferences: { preload: PRELOAD, contextIsolation: true, sandbox: true }
  });
  panel.on('closed', () => { panel = null; });
  panel.loadURL(`${ORIGIN}/index.html`);
}

function themeItems() {
  const themes = JSON.parse(fs.readFileSync(path.join(__dirname, 'js', 'themes', 'themes.json'), 'utf8'));
  return Object.keys(themes).map((name) => ({
    label: name.replace(/([A-Z])/g, ' $1').trim(),
    click: () => {
      showPanel();
      const pick = () => panel.webContents.send('select-theme', name);
      if (panel.webContents.isLoading()) panel.webContents.once('did-finish-load', () => setTimeout(pick, 300));
      else pick();
    }
  }));
}

function createMenus() {
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Panel de control', click: showPanel },
    { label: 'Fondo activado', type: 'checkbox', checked: prefs.wallpaper, click: (item) => setWallpaper(item.checked) },
    { label: 'Reaccionar a la música', type: 'checkbox', checked: prefs.audio, click: (item) => setAudio(item.checked) },
    { label: 'Temas', submenu: themeItems() },
    { type: 'separator' },
    {
      label: 'Iniciar con Windows',
      type: 'checkbox',
      enabled: app.isPackaged,
      checked: app.getLoginItemSettings({ args: ['--hidden'] }).openAtLogin,
      click: (item) => app.setLoginItemSettings({ openAtLogin: item.checked, args: ['--hidden'] })
    },
    { label: 'Salir', click: () => app.quit() }
  ]));
}

ipcMain.on('set-audio', (event, on) => setAudio(on));
ipcMain.on('set-wallpaper', (event, on) => setWallpaper(on));
ipcMain.handle('get-state', () => state());
// Cambio la salida de audio: se vuelve a enganchar a la nueva.
ipcMain.on('restart-audio', (event) => {
  const window = BrowserWindow.fromWebContents(event.sender);
  if (!prefs.audio || !window) return;
  window.webContents.executeJavaScript('window.wallpaper?.setAudio(false).then(() => window.wallpaper.setAudio(true))', true)
    .catch((error) => console.error(error));
});
ipcMain.on('audio-state', (event, { error }) => {
  if (!error) return;
  lastError = error;
  savePrefs({ audio: false });
  publish();
});
ipcMain.on('wallpaper-ready', (event) => {
  const window = BrowserWindow.fromWebContents(event.sender);
  if (window && prefs.audio) applyAudio(window);
  updatePause();
});

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => showPanel());

  app.whenReady().then(() => {
    loadPrefs();
    serveAppFiles();
    restrictPermissions();
    wallpapers = createWallpapers({
      url: `${ORIGIN}/wallpaper.html`,
      preload: PRELOAD,
      onError: (error) => {
        console.error('No se pudo anclar el fondo:', error.message);
        savePrefs({ wallpaper: false });
        lastError = 'No se pudo aplicar el fondo en este equipo';
        publish();
        dialog.showErrorBox('WALLPAPAR no pudo ponerse de fondo', error.message);
      }
    });
    tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'assets', 'icon.png')).resize({ width: 16, height: 16 }));
    tray.setToolTip('WALLPAPAR');
    tray.on('click', showPanel);
    createMenus();
    followCursor();
    forwardClicks();
    if (prefs.wallpaper) wallpapers.create();
    if (!process.argv.includes('--hidden')) showPanel();

    const rebuild = () => prefs.wallpaper && wallpapers.create();
    screen.on('display-added', rebuild);
    screen.on('display-removed', rebuild);
    screen.on('display-metrics-changed', rebuild);
    powerMonitor.on('lock-screen', () => setPaused(true));
    powerMonitor.on('suspend', () => setPaused(true));
    powerMonitor.on('unlock-screen', () => setPaused(false));
    powerMonitor.on('resume', () => setPaused(false));
  });
}

app.on('window-all-closed', () => {
  // Sigue en la bandeja; se cierra con "Salir".
});
