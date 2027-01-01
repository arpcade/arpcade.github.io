// ARPCADE for Linux and the Steam Deck: the same game as the website and the other apps, in a window of its own. Everything it needs is inside: it makes no connection at all.
'use strict';
const {app, shell, BrowserWindow, ipcMain, session, powerSaveBlocker, screen} = require('electron');
const fs = require('fs'), path = require('path');
const KIND = require('./package.json').arpcade || {}, OWNER = KIND.owner === true, STORE = KIND.store === true;
const has = f => process.argv.includes('--' + f), read = f => { try { return fs.readFileSync(f, 'utf8').trim() } catch (e) { return '' } };
// the Deck names itself (Jupiter is the first, Galileo the OLED); Gaming Mode runs everything inside gamescope
const DECK = process.env.SteamDeck === '1' || /^(Jupiter|Galileo)$/.test(read('/sys/devices/virtual/dmi/id/product_name')), GAMING = !!process.env.GAMESCOPE_WAYLAND_DISPLAY || process.env.XDG_CURRENT_DESKTOP === 'gamescope';
const WINDOWED = has('windowed');

app.setName('ARPCADE');
if (process.env.ARPCADE_DATA) app.setPath('userData', process.env.ARPCADE_DATA);   // (the tests keep their saves away from a player's)
const sw = (k, v) => app.commandLine.appendSwitch(k, v);
sw('autoplay-policy', 'no-user-gesture-required');   // a controller's press is not a gesture to a browser: the sound starts anyway
sw('audio-buffer-size', '256');   // (Build 83) hands on the drums: about 5 ms of sound at a time in place of the system's own choice
sw('disable-features', 'HardwareMediaKeyHandling,MediaSessionService');   // the media keys stay the system's
if (process.platform === 'linux' && (DECK || GAMING)) { sw('ozone-platform', 'x11'); sw('force-device-scale-factor', '1'); sw('ignore-gpu-blocklist') }   // gamescope hands windows over through X11 · one pixel is one pixel · the Deck's own graphics chip draws, always

if (!app.requestSingleInstanceLock()) app.quit();
else {
  let win = null, awake = -1;
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus() } });
  app.on('window-all-closed', () => app.quit());
  // nothing in here opens another page, another window or a connection
  app.on('web-contents-created', (e, c) => { c.setWindowOpenHandler(() => ({action: 'deny'})); c.on('will-navigate', ev => ev.preventDefault()); c.on('will-attach-webview', ev => ev.preventDefault()) });

  app.whenReady().then(() => {
    const ses = session.defaultSession;
    ses.webRequest.onBeforeRequest((d, cb) => cb({cancel: !/^(file|data|blob|devtools):/.test(d.url)}));
    ses.setPermissionRequestHandler((c, p, cb) => cb(false)); ses.setPermissionCheckHandler(() => false);
    const area = screen.getPrimaryDisplay().workAreaSize;
    win = new BrowserWindow({width: Math.min(1280, area.width), height: Math.min(800, area.height), minWidth: 640, minHeight: 480, fullscreen: !WINDOWED, backgroundColor: '#000000', autoHideMenuBar: true, show: false, title: 'ARPCADE', icon: path.join(__dirname, 'icon.png'),
      webPreferences: {preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, devTools: !STORE, spellcheck: false, additionalArguments: ['--arp-owner=' + (OWNER ? 1 : 0), '--arp-updates=' + (KIND.updates === true ? 1 : 0), '--arp-deck=' + (DECK && !GAMING ? 1 : 0)]}});
    win.setMenu(null);
    win.once('ready-to-show', () => win.show());
    // F11 or Alt + Enter: full screen on and off (Escape is the game's own)
    win.webContents.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && !i.isAutoRepeat && (i.key === 'F11' || (i.alt && i.key === 'Enter'))) { win.setFullScreen(!win.isFullScreen()); e.preventDefault() } });
    // playing with a controller is not "idle": the screen stays on while the game is in front
    win.on('focus', () => { if (awake < 0) awake = powerSaveBlocker.start('prevent-display-sleep') });
    win.on('blur', () => { if (awake >= 0) { powerSaveBlocker.stop(awake); awake = -1 } });
    win.webContents.on('render-process-gone', (e, d) => { if (d.reason !== 'clean-exit' && !win.isDestroyed()) win.reload() });
    if (DECK || GAMING) win.webContents.on('did-finish-load', () => win.webContents.executeJavaScript('window.ARP&&ARP.keyNames&&ARP.keyNames(false);0').catch(() => {}));   // the controller is part of the machine: its names from the first screen, not a keyboard's
    win.loadFile(path.join(__dirname, 'www', 'index.html'), {search: 'nova'});   // nova: the screen alone, 4:3, as on every handheld
  });

  const ours = e => win && !win.isDestroyed() && e.sender === win.webContents && e.senderFrame === win.webContents.mainFrame;
  ipcMain.on('arp-quit', e => { if (ours(e)) setTimeout(() => app.quit(), 60) });   // (its last settings are written first)
  // CHECK FOR UPDATES (never in the Steam build): the website's address goes to the player's own browser. The game makes no connection itself, and what follows the # stays in that browser
  ipcMain.on('arp-update', e => { const go = ours(e) && KIND.updates === true; e.returnValue = go; if (go) shell.openExternal('https://arpcade.github.io/#update=' + KIND.build).catch(er => console.error('ARPCADE could not open the browser: ' + er.message)) });
  /* EXPORT: a loop or a MIDI file into Downloads/ARPCADE. A name already there gets a number, as on Android: nothing of the player's is ever written over */
  let pair = null;   // (Build 88 audit) THE LOOP AND ITS MIDI FILE TAKE ONE NUMBER: each looked for a free name of its own, so with an older loop still in the folder and its MIDI file since deleted, an export came out as "name (2).wav" beside "name.mid". The first file of an export takes the first number free for both, and the other file follows it
  const save = (name, b64) => {   // (one answer, at the end: the first one given is the one the game hears)
    try { const n = path.basename(String(name)).replace(/[\x00-\x1f/\\:*?"<>|]/g, '_'), x = path.extname(n).toLowerCase(); if (!['.wav', '.mid'].includes(x)) return 'failed';
      const dl = app.getPath('downloads'), dir = path.join(dl === app.getPath('home') ? path.join(dl, 'Downloads') : dl, 'ARPCADE') /* (a system that never named its folders answers with the home folder) */, data = Buffer.from(String(b64), 'base64'); fs.mkdirSync(dir, {recursive: true});
      const stem = path.basename(n, path.extname(n)), at = (i, q) => path.join(dir, i ? stem + ' (' + i + ')' + q : q === x ? n : stem + q), put = i => { try { fs.writeFileSync(at(i, x), data, {flag: 'wx'}); return true } catch (er) { if (er.code !== 'EEXIST') throw er; return false } };
      if (pair && pair.stem === stem && pair.x !== x && Date.now() - pair.t < 60000 && put(pair.i)) { pair = null; return 'ok' }
      for (let i = 0; i < 1000; i++) if (!fs.existsSync(at(i, '.wav')) && !fs.existsSync(at(i, '.mid')) && put(i)) { pair = {stem, x, i, t: Date.now()}; return 'ok' }
    } catch (er) { console.error('ARPCADE could not save: ' + er.message) }
    return 'failed' };
  ipcMain.on('arp-save', (e, name, b64) => { e.returnValue = ours(e) ? save(name, b64) : 'failed' });
}
