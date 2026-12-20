const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // Window controls
  minimizeWindow: () => ipcRenderer.invoke('minimize-window'),
  closeWindow: () => ipcRenderer.invoke('close-window'),
  
  // Menu event listeners
  onOpenThemeSelector: (callback) => ipcRenderer.on('open-theme-selector', callback),
  onSelectTheme: (callback) => ipcRenderer.on('select-theme', (event, themeName) => callback(themeName)),
  onApplyTheme: (callback) => ipcRenderer.on('apply-theme', callback),
  onResetTheme: (callback) => ipcRenderer.on('reset-theme', callback),
  onToggleAudioReactive: (callback) => ipcRenderer.on('toggle-audio-reactive', callback),
  onShowAbout: (callback) => ipcRenderer.on('show-about', callback),
  
  // Wallpaper functionality
  setWallpaperMode: (enabled) => ipcRenderer.invoke('set-wallpaper-mode', enabled),
  getSystemInfo: () => ipcRenderer.invoke('get-system-info')
});

// Listen for messages from main process
ipcRenderer.on('wallpaper-update', (event, data) => {
  // Handle wallpaper updates
  window.dispatchEvent(new CustomEvent('wallpaperUpdate', { detail: data }));
});