// Desktop shell: starts the built Next.js server on this computer and shows it in a window.
const { app, BrowserWindow, Menu, Notification, dialog, shell, utilityProcess } = require('electron');
const fs = require('node:fs');
const net = require('node:net');
const path = require('node:path');

app.setName('Screenshot Cards');
app.setAppUserModelId('com.gab.screenshotcards'); // Windows needs this to show notifications
const SERVER = app.isPackaged ? path.join(process.resourcesPath, 'server') : path.join(__dirname, '..', '.next', 'standalone');
let win, server, quitting = false;

// Prefer one fixed port: saved style settings belong to the page address, so they would reset if it changed.
const freePort = (port = 47831) => new Promise((resolve, reject) => {
  const s = net.createServer();
  s.once('error', () => (port ? freePort(0).then(resolve, reject) : reject(new Error('No free port.'))));
  s.listen(port, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)); });
});

async function startServer() {
  const port = await freePort(), url = `http://127.0.0.1:${port}`;
  if (port !== 47831) dialog.showMessageBoxSync({ type: 'warning', message: 'Your library may look empty', detail: 'Another program is using the connection this app needs. Your saved screenshots are safe. Restart the computer, then open the app again to see them.' });
  let log = '', dead = false;
  server = utilityProcess.fork(path.join(SERVER, 'server.js'), [], {
    cwd: SERVER, stdio: 'pipe',
    env: { ...process.env, NODE_ENV: 'production', PORT: String(port), HOSTNAME: '127.0.0.1', CARDS_DATA: app.getPath('userData') },
  });
  for (const s of [server.stdout, server.stderr]) s.on('data', d => { log = (log + d).slice(-2000); });
  server.on('exit', () => {
    dead = true;
    if (win && !quitting) { dialog.showErrorBox('Screenshot Cards stopped', `Close the app and open it again.\n\n${log}`); app.quit(); }
  });
  for (let i = 0; i < 120 && !dead; i++) {
    try { if ((await fetch(url)).ok) return url; } catch {}
    await new Promise(r => setTimeout(r, 250));
  }
  throw new Error(log || 'The app did not start in time.');
}

// Save straight to Downloads, so "Download all" does not open one dialog per image.
function saveDownload(_e, item) {
  const dir = app.getPath('downloads'), { name, ext } = path.parse(path.basename(item.getFilename()));
  let file = path.join(dir, name + ext);
  for (let n = 1; fs.existsSync(file); n++) file = path.join(dir, `${name} (${n})${ext}`);
  item.setSavePath(file);
  item.once('done', (_ev, state) => {
    const n = new Notification(state === 'completed'
      ? { title: 'Saved to Downloads', body: path.basename(file) }
      : { title: 'Could not save the image', body: path.basename(file) });
    n.on('click', () => shell.showItemInFolder(file));
    n.show();
  });
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win?.isMinimized()) win.restore(); win?.focus(); });
  app.on('before-quit', () => { quitting = true; server?.kill(); });
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(async () => {
    Menu.setApplicationMenu(null);
    const url = await startServer();
    win = new BrowserWindow({ width: 1440, height: 900, minWidth: 700, minHeight: 500, backgroundColor: '#f3f5fa', title: 'Screenshot Cards' });
    win.webContents.setWindowOpenHandler(({ url }) => { if (url.startsWith('https://')) shell.openExternal(url); return { action: 'deny' }; });
    win.webContents.on('will-navigate', (e, to) => { if (new URL(to).origin !== url) e.preventDefault(); });
    win.webContents.session.on('will-download', saveDownload);
    await win.loadURL(url);
  }).catch(e => { dialog.showErrorBox('Screenshot Cards could not start', e.message); app.quit(); });
}
