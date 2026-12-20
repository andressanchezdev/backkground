const { contextBridge, ipcRenderer } = require('electron');

const on = (channel) => (callback) => ipcRenderer.on(channel, (_event, value) => callback(value));

contextBridge.exposeInMainWorld('desktop', {
  restartAudio: () => ipcRenderer.send('restart-audio'),
  setAudio: (value) => ipcRenderer.send('set-audio', Boolean(value)),
  setWallpaper: (value) => ipcRenderer.send('set-wallpaper', Boolean(value)),
  getState: () => ipcRenderer.invoke('get-state'),
  audioState: (state) => ipcRenderer.send('audio-state', state),
  onState: on('state'),
  wallpaperReady: () => ipcRenderer.send('wallpaper-ready'),
  onSetPaused: on('set-paused'),
  onCursor: on('cursor'),
  onMouse: on('mouse'),
  onSelectTheme: on('select-theme')
});
