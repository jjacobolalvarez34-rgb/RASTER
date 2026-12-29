const { contextBridge, ipcRenderer } = require('electron'); // eslint-disable-line @typescript-eslint/no-require-imports
contextBridge.exposeInMainWorld('directo', {
  pedir: (que, dato) => ipcRenderer.invoke('panel', que, dato),
  oir: (f) => { ipcRenderer.on('estado', (_, s) => f(s)); },
});
