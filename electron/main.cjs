const { app, BrowserWindow, shell } = require('electron');
const path = require('path');
const http = require('http');
const { pathToFileURL } = require('url');

const PORT = 38517; // fijo, para que tu biblioteca no se pierda entre aperturas
let win;

const esperar = (listo) =>
  http.get(`http://127.0.0.1:${PORT}`, () => listo()).on('error', () => setTimeout(() => esperar(listo), 200));

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { win.restore(); win.focus(); } });
  app.whenReady().then(async () => {
    Object.assign(process.env, { NODE_ENV: 'production', PORT: String(PORT), HOST: '127.0.0.1' });
    await import(pathToFileURL(path.join(__dirname, '..', 'build', 'server.mjs')).href);
    win = new BrowserWindow({ width: 1280, height: 820, title: 'музыка', autoHideMenuBar: true });
    win.webContents.setWindowOpenHandler(({ url }) => {
      if (url.startsWith('https://')) shell.openExternal(url);
      return { action: 'deny' };
    });
    esperar(() => win.loadURL(`http://localhost:${PORT}`));
  });
  app.on('window-all-closed', () => app.quit());
}
