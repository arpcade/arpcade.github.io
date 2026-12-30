// the one door between the game and the app: quitting, saving an EXPORT, and whether this is the owner's build (the same names the Android app gives it)
'use strict';
const {contextBridge, ipcRenderer} = require('electron');
const arg = k => (process.argv.find(a => a.startsWith('--arp-' + k + '=')) || '').endsWith('=1');
const OWNER = arg('owner'), DESK = arg('deck'), UPD = arg('updates');
contextBridge.exposeInMainWorld('ArpNative', {quit: () => ipcRenderer.send('arp-quit'), owner: () => OWNER, updates: () => UPD, getUpdate: () => ipcRenderer.sendSync('arp-update'), save: (name, mime, b64) => ipcRenderer.sendSync('arp-save', name, b64)});

/* THE PICTURE ON WHOLE PIXELS: 4:3 in a 1280 × 800 screen is 1066.67 wide, and a picture two thirds of a pixel off is soft all over. It takes the largest 4:3 that is whole pixels on every side
   (1064 × 798 on a Steam Deck) and an even number left over, so the black strips are whole too */
const box = () => { const d = window.devicePixelRatio || 1, W = Math.round(innerWidth * d), H = Math.round(innerHeight * d); let u = Math.floor(Math.min(W / 4, H / 3)); while (u > 1 && ((W - 4 * u) % 2 || (H - 3 * u) % 2)) u--; if (u < 40 || !document.documentElement) return;
  const s = document.documentElement.style; s.setProperty('--arpw', 4 * u / d + 'px'); s.setProperty('--arph', 3 * u / d + 'px') };
addEventListener('resize', box, true);   /* (the page itself is not there yet while this runs: the first look is below) */
const CSS = 'body.full .dev{width:var(--arpw)!important;height:var(--arph)!important;aspect-ratio:auto!important;flex:none}html,body{overflow:hidden}html.arp-idle,html.arp-idle *{cursor:none!important}';
addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = CSS; document.head.append(s); document.body.classList.add('inapp'); box() });

// the pointer goes away when the mouse rests
let rest = 0; const still = () => document.documentElement.classList.add('arp-idle'), moved = () => { document.documentElement.classList.remove('arp-idle'); clearTimeout(rest); rest = setTimeout(still, 2000) };
addEventListener('mousemove', e => { if (e.movementX || e.movementY) moved() }, true); addEventListener('DOMContentLoaded', still);

/* THE DECK'S DESKTOP MODE types on a keyboard of its own for every button (the d-pad is the arrows, A is Enter, B is Escape) while the game reads the same button as a controller: one press, twice.
   Those keys are left out for a moment after the controller was last touched; a real keyboard with the controller at rest plays as ever */
if (DESK) { let last = -1e9; const KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'Escape', 'Tab', 'PageUp', 'PageDown', ' ']);
  const look = () => { for (const p of navigator.getGamepads()) if (p && (p.buttons.some(b => b.pressed || b.value > .3) || p.axes.some(a => Math.abs(a) > .5))) last = performance.now() };
  const loop = () => { look(); requestAnimationFrame(loop) }; requestAnimationFrame(loop);
  addEventListener('keydown', e => { if (!e.isTrusted || !KEYS.has(e.key)) return; look(); if (performance.now() - last < 1500) { e.preventDefault(); e.stopImmediatePropagation() } }, true) }
