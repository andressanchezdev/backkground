---
description: "Initialize a new Electron project with basic configuration for converting web apps to desktop apps"
name: "Electron Setup"
argument-hint: "App name (optional)"
---
Initialize an Electron project for desktop app development.

## Steps
1. Run `npm init -y` to create package.json
2. Install Electron: `npm install electron electron-builder --save-dev`
3. Create main.js with basic window setup
4. Update package.json scripts: "start": "electron .", "build": "electron-builder"
5. Test with `npm start`

## Main.js Template
```javascript
const { app, BrowserWindow } = require('electron');

function createWindow() {
  const win = new BrowserWindow({
    width: 800,
    height: 600,
    webPreferences: {
      nodeIntegration: true
    }
  });

  win.loadFile('index.html');
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
```

## Package.json Updates
Add to scripts:
```json
"scripts": {
  "start": "electron .",
  "build": "electron-builder"
}
```

Add build config for Windows and macOS.