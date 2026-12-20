const { app, BrowserWindow, screen, Menu, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWindow;
let themes = {};

function createWindow() {
  // Get primary display dimensions
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width, height } = primaryDisplay.workAreaSize;
  
  // Calculate 1/4 of the screen size
  const windowWidth = Math.floor(width / 2);
  const windowHeight = Math.floor(height / 2);
  
  // Create the browser window
  mainWindow = new BrowserWindow({
    width: windowWidth,
    height: windowHeight,
    x: 0,
    y: 0,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: false,
      preload: path.join(__dirname, 'preload.js')
    },
    // Wallpaper mode settings
    frame: true,
    transparent: false,
    alwaysOnTop: false,
    skipTaskbar: false,
    resizable: true,
    movable: true,
    fullscreen: false,
    show: false // Start hidden for wallpaper mode
  });

  // Load the app
  mainWindow.loadFile('index.html');

  // Show window when ready
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  // Open DevTools in development
  if (process.env.NODE_ENV === 'development') {
    mainWindow.webContents.openDevTools();
  }

  // Load themes and create application menu
  loadThemesFromFile();
  createMenu();
}

function loadThemesFromFile() {
  try {
    const themesPath = path.join(__dirname, 'js', 'themes', 'themes.json');
    if (fs.existsSync(themesPath)) {
      const themeData = fs.readFileSync(themesPath, 'utf8');
      themes = JSON.parse(themeData);
      return themes;
    } else {
      console.warn('Archivo de temas no encontrado:', themesPath);
      return { default: {} };
    }
  } catch (error) {
    console.error('Error al cargar temas:', error);
    return { default: {} };
  }
}

function getThemesSubmenu() {
  const themeItems = [];
  
  // Agregar opción "Default"
  themeItems.push({
    label: 'Default',
    click: () => {
      mainWindow.webContents.send('select-theme', 'default');
    }
  });

  // Agregar separador
  if (Object.keys(themes).length > 1) {
    themeItems.push({ type: 'separator' });
    
    // Agregar todos los temas excepto 'default'
    Object.keys(themes).forEach(themeName => {
      if (themeName !== 'default') {
        themeItems.push({
          label: themeName.replace(/([A-Z])/g, ' $1').trim(),
          click: () => {
            mainWindow.webContents.send('select-theme', themeName);
          }
        });
      }
    });
  }

  return themeItems;
}

function createMenu() {
  const template = [
    {
      label: 'Archivo',
      submenu: [
        {
          label: 'Salir',
          accelerator: 'CmdOrCtrl+Q',
          click: () => {
            app.quit();
          }
        }
      ]
    },
    {
      label: 'Editar',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' }
      ]
    },
    {
      label: 'Temas',
      submenu: [
        {
          label: 'Seleccionar Tema',
          submenu: getThemesSubmenu()
        },
        { type: 'separator' },
        {
          label: 'Aplicar Tema',
          click: () => {
            mainWindow.webContents.send('apply-theme');
          }
        },
        {
          label: 'Restablecer Tema',
          click: () => {
            mainWindow.webContents.send('reset-theme');
          }
        }
      ]
    },
    {
      label: 'Audio',
      submenu: [
        {
          label: '🎵 Audio Reactivo',
          click: () => {
            mainWindow.webContents.send('toggle-audio-reactive');
          }
        }
      ]
    },
    {
      label: 'Ver',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' }
      ]
    },
    {
      label: 'Ayuda',
      submenu: [
        {
          label: 'Acerca de WALLPAPAR',
          click: () => {
            mainWindow.webContents.send('show-about');
          }
        }
      ]
    }
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

// This method will be called when Electron has finished initialization
app.whenReady().then(createWindow);

// IPC Handlers for window controls
ipcMain.handle('minimize-window', (event) => {
  const window = BrowserWindow.fromWebContents(event.sender);
  if (window) window.minimize();
});

ipcMain.handle('close-window', (event) => {
  const window = BrowserWindow.fromWebContents(event.sender);
  if (window) window.close();
});

// Quit when all windows are closed, except on macOS
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});