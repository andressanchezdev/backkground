// Ventanas de fondo: una por monitor, ancladas detras de los iconos.
const { BrowserWindow, screen } = require('electron');
const { execFile } = require('child_process');
const path = require('path');

const SCRIPT = path.join(__dirname, 'attach.ps1').replace('app.asar', 'app.asar.unpacked');

function attach(window, display) {
  const handle = window.getNativeWindowHandle();
  const id = handle.length === 8 ? handle.readBigUInt64LE().toString() : String(handle.readUInt32LE());
  const area = screen.dipToScreenRect(null, display.bounds);
  const args = ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', SCRIPT,
    '-Handle', id, '-X', area.x, '-Y', area.y, '-Width', area.width, '-Height', area.height];
  return new Promise((resolve, reject) => {
    execFile('powershell.exe', args.map(String), { windowsHide: true, timeout: 20000 },
      (error, stdout, stderr) => (error ? reject(new Error(stderr || error.message)) : resolve(stdout.trim())));
  });
}

function createWallpapers({ url, preload, onError }) {
  let windows = [];

  const destroy = () => {
    const old = windows;
    windows = [];
    old.forEach((w) => !w.isDestroyed() && w.destroy());
  };

  const create = () => {
    destroy();
    windows = screen.getAllDisplays().map((display) => {
      const window = new BrowserWindow({
        ...display.bounds,
        show: false,
        frame: false,
        focusable: false,
        skipTaskbar: true,
        hasShadow: false,
        resizable: false,
        movable: false,
        enableLargerThanScreen: true,
        webPreferences: { preload, contextIsolation: true, sandbox: true, backgroundThrottling: false }
      });
      window.displayBounds = display.bounds;
      window.once('ready-to-show', async () => {
        window.showInactive();
        try {
          console.log('Fondo anclado:', await attach(window, display));
        } catch (error) {
          // Sin anclaje taparia el escritorio: mejor cerrarla y avisar.
          window.destroy();
          onError(error);
        }
      });
      window.loadURL(url);
      return window;
    });
  };

  const alive = () => windows.filter((w) => !w.isDestroyed());
  return { create, destroy, all: alive };
}

module.exports = { createWallpapers };
