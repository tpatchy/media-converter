// Gives the converter page a small, fixed set of desktop abilities.
const { contextBridge, ipcRenderer, webUtils } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');

const listeners = new Map();
ipcRenderer.on('ff:log', (_e, id, line) => { const cb = listeners.get(id); if (cb) cb(line); });

const clean = (err) => new Error(String(err && err.message || err).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''));
const invoke = (...a) => ipcRenderer.invoke(...a).catch((e) => { throw clean(e); });

contextBridge.exposeInMainWorld('nativeFF', {
  pathFor: (file) => webUtils.getPathForFile(file),
  version: () => invoke('ff:version'),
  probe: (p) => invoke('ff:probe', p),
  run: async (id, args, opts, onLine) => {
    listeners.set(id, onLine);
    try { return await invoke('ff:run', id, args, opts || {}); } finally { listeners.delete(id); }
  },
  cancel: (id) => invoke('ff:cancel', id),
  defaultDir: () => invoke('fs:defaultDir'),
  chooseDir: () => invoke('fs:chooseDir'),
  exists: (p) => invoke('fs:exists', p),
  mkdir: (p) => invoke('fs:mkdir', p),
  dirname: async (p) => path.dirname(p),
  join: async (...parts) => path.join(...parts),
  toFileURL: (p) => pathToFileURL(p).href,
  showInFolder: (p) => invoke('shell:show', p),
  openPath: (p) => invoke('shell:open', p),
  setProgress: (f) => invoke('win:progress', f),
  notify: (body) => invoke('notify', body),
  platform: process.platform,
});
