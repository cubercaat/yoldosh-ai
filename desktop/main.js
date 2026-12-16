/* Chorraha — Windows ilovasi. chorrahaa.uz ni alohida oynada ochadi (sayt yangilansa ilova ham yangilanadi).
   Telegram (t.me) va boshqa tashqi havolalar tizim brauzeri / Telegram ilovasida ochiladi. */
const { app, BrowserWindow, shell, Menu, session } = require('electron');
const path = require('path');
const SITE = 'https://chorrahaa.uz/';
const OWN = (u) => { try { const h = new URL(u).hostname; return h === 'chorrahaa.uz' || h.endsWith('.chorrahaa.uz'); } catch (e) { return false; } };
let win = null;

if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

function create() {
  win = new BrowserWindow({
    width: 1280, height: 820, minWidth: 380, minHeight: 600, backgroundColor: '#06080C', title: 'Chorraha',
    icon: path.join(__dirname, 'build', 'icon.png'), autoHideMenuBar: true, show: false,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false },
  });
  Menu.setApplicationMenu(null);
  win.once('ready-to-show', () => win.show());
  win.webContents.setWindowOpenHandler(({ url }) => { if (OWN(url)) { win.loadURL(url); } else shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!OWN(url)) { e.preventDefault(); shell.openExternal(url); } });
  win.webContents.on('did-fail-load', (e, code, desc, url, isMain) => { if (isMain && code !== -3) win.loadFile(path.join(__dirname, 'offline.html')); });
  win.webContents.on('before-input-event', (e, inp) => {
    if (inp.type !== 'keyDown') return;
    if (inp.key === 'F5' && !inp.control) return;                       // F5 — testda javob tugmasi sifatida ishlatiladi
    if (inp.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
    if (inp.control && (inp.key === 'r' || inp.key === 'R')) { win.webContents.reloadIgnoringCache(); e.preventDefault(); }
    if (inp.control && (inp.key === '=' || inp.key === '+')) { win.webContents.setZoomLevel(win.webContents.getZoomLevel() + 0.5); e.preventDefault(); }
    if (inp.control && inp.key === '-') { win.webContents.setZoomLevel(win.webContents.getZoomLevel() - 0.5); e.preventDefault(); }
    if (inp.control && inp.key === '0') { win.webContents.setZoomLevel(0); e.preventDefault(); }
  });
  win.loadURL(SITE);
}

app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(['clipboard-sanitized-write', 'fullscreen', 'media'].includes(perm)));
  create();
});
app.on('window-all-closed', () => app.quit());
