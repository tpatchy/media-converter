// Media Converter — desktop shell. Runs the bundled FFmpeg natively for full speed.
const { app, BrowserWindow, ipcMain, dialog, shell, Notification } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { spawn } = require('child_process');

// ffmpeg-static ships the FFmpeg program; inside a packaged app it lives outside the asar archive.
const ffmpegPath = require('ffmpeg-static').replace('app.asar' + path.sep, 'app.asar.unpacked' + path.sep);

const jobs = new Map();
let win = null;

function createWindow() {
  win = new BrowserWindow({
    width: 1200,
    height: 900,
    minWidth: 420,
    minHeight: 520,
    title: 'Media Converter',
    backgroundColor: '#efede7',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });
  win.loadFile(path.join(__dirname, 'ui', 'index.html'));
  // Links open in the normal browser; the window itself never navigates away.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.on('closed', () => { win = null; });
}

app.whenReady().then(createWindow);
app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
app.on('window-all-closed', () => {
  for (const p of jobs.values()) p.kill('SIGKILL');
  app.quit();
});

// Run FFmpeg, streaming each stderr line to onLine. Resolves with the exit code and the tail of the log.
function runFF(args, { cwd, onLine, jobId } = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(ffmpegPath, ['-nostdin', '-y', ...args], { cwd, windowsHide: true });
    if (jobId != null) jobs.set(jobId, p);
    let buf = '';
    const tail = [];
    p.stderr.setEncoding('utf8');
    p.stderr.on('data', (chunk) => {
      buf += chunk;
      const parts = buf.split(/\r\n|\r|\n/);
      buf = parts.pop();
      for (const line of parts) {
        tail.push(line); if (tail.length > 40) tail.shift();
        if (onLine) onLine(line);
      }
    });
    p.on('error', (err) => { if (jobId != null) jobs.delete(jobId); reject(err); });
    p.on('close', (code, signal) => {
      if (jobId != null) jobs.delete(jobId);
      if (buf) { tail.push(buf); if (onLine) onLine(buf); }
      resolve({ code, signal, tail, killed: p.killed });
    });
  });
}

ipcMain.handle('ff:version', () => new Promise((resolve, reject) => {
  const p = spawn(ffmpegPath, ['-version'], { windowsHide: true });
  let out = '';
  p.stdout.on('data', (d) => { out += d; });
  p.on('close', () => { const m = /ffmpeg version (\S+)/.exec(out); resolve(m ? m[1].replace(/-static$/, '') : 'ready'); });
  p.on('error', reject);
}));

ipcMain.handle('ff:probe', async (_e, file) => {
  const lines = [];
  await runFF(['-hide_banner', '-i', file], { onLine: (l) => lines.push(l) });
  return lines.join('\n');
});

ipcMain.handle('ff:run', async (e, jobId, args, opts) => {
  const send = (line) => { if (!e.sender.isDestroyed()) e.sender.send('ff:log', jobId, line); };
  const output = args[args.length - 1];
  let cwd;
  let tmp = null;
  try {
    if (opts && opts.burnInput != null) {
      // Burned-in subtitles: pull the chosen track out to a plain file in a temp folder,
      // then refer to it by a simple relative name so paths with colons or quotes can't break the filter.
      tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'media-converter-'));
      const ex = await runFF(['-hide_banner', '-i', opts.burnInput, '-map', '0:' + Number(opts.burnStream), 'subs.ass'], { cwd: tmp });
      if (ex.code !== 0) throw new Error('Could not read that subtitle track');
      args = args.map((a) => a.replace('__SUBFILE__', 'subs.ass'));
      cwd = tmp;
    }
    const r = await runFF(args, { cwd, onLine: send, jobId });
    if (r.killed || r.signal) {
      fs.rmSync(output, { force: true });
      throw new Error('Cancelled');
    }
    if (r.code !== 0) {
      fs.rmSync(output, { force: true });
      const why = r.tail.filter((l) => /error|invalid|not|unsupported|failed/i.test(l)).slice(-2).join(' ') || 'FFmpeg stopped with code ' + r.code;
      throw new Error(why);
    }
    return { ok: true };
  } finally {
    if (tmp) fs.rmSync(tmp, { recursive: true, force: true });
  }
});

ipcMain.handle('ff:cancel', (_e, jobId) => {
  const p = jobs.get(jobId);
  if (p) p.kill('SIGKILL');
  return true;
});

ipcMain.handle('fs:defaultDir', () => path.join(app.getPath('downloads'), 'Converted'));
ipcMain.handle('fs:chooseDir', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Save converted files to', properties: ['openDirectory', 'createDirectory'] });
  return r.canceled ? null : r.filePaths[0];
});
ipcMain.handle('fs:exists', (_e, p) => fs.existsSync(p));
ipcMain.handle('fs:mkdir', (_e, p) => { fs.mkdirSync(p, { recursive: true }); return true; });
ipcMain.handle('shell:show', (_e, p) => { shell.showItemInFolder(p); return true; });
ipcMain.handle('shell:open', (_e, p) => shell.openPath(p));
ipcMain.handle('win:progress', (_e, f) => { if (win) win.setProgressBar(f); return true; });
ipcMain.handle('notify', (_e, body) => {
  if (win && !win.isFocused() && Notification.isSupported()) new Notification({ title: 'Media Converter', body }).show();
  if (process.platform === 'darwin' && win && !win.isFocused()) app.dock.bounce('informational');
  return true;
});
