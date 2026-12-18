/* ARPCADE · the game: screens, controls, the sequencer clock, and the on-screen UI. */
(function (A) {
'use strict';
const T = A.theory, R = A.arp, AU = A.audio, G = A.gfx, SC = A.scenes;
const RAMP = G.RAMP, EMB = G.EMBER, W = G.W, H = G.H, VERSION = '65';   // THE BUILD NUMBER (Zac 12-16: plain numbers from Build 46, after 2.45.1 — one more every LOCK IN ARP) · keep in step with sw.js and the Android / iOS version
/* THE GAME LOG (Zac 12-15: "are there game logs or anything?"). A short diary kept on the device itself — never sent anywhere: errors, the
   sound system stopping or starting, the audio clock falling behind, every roll, tempo change, effect setting and RESET, and a health line
   every 30 s while playing. The last 400 lines survive a reload. CONTROLS › GAME LOG shows it, with COPY, so it can be pasted to us. */
const LOG_KEY = 'arpcade.log'; let logBuf = []; try { logBuf = JSON.parse(localStorage.getItem(LOG_KEY) || '[]') || [] } catch (e) { logBuf = [] }
let logDirty = false; const logFlush = () => { if (!logDirty) return; logDirty = false; try { localStorage.setItem(LOG_KEY, JSON.stringify(logBuf)) } catch (e) {} };
A.log = (k, d) => { const t = new Date(), p = n => String(n).padStart(2, '0'); logBuf.push(`${p(t.getMonth() + 1)}-${p(t.getDate())} ${p(t.getHours())}:${p(t.getMinutes())}:${p(t.getSeconds())} ${VERSION} ${k}${d == null ? '' : ' ' + (typeof d === 'string' ? d : JSON.stringify(d))}`);
  if (logBuf.length > 400) logBuf.splice(0, logBuf.length - 400); logDirty = true };
A.logText = () => logBuf.join('\n'); A.logClear = () => { logBuf = []; logDirty = true; logFlush() };
setInterval(logFlush, 2000); addEventListener('pagehide', logFlush); addEventListener('visibilitychange', () => { A.log(document.hidden ? 'hidden' : 'shown'); logFlush() });
addEventListener('error', e => { A.log('ERROR', (e.message || '') + ' @' + (e.filename || '').split('/').pop() + ':' + (e.lineno || '')); logFlush() });
addEventListener('unhandledrejection', e => { A.log('ERROR promise', String(e.reason && (e.reason.stack || e.reason)).slice(0, 300)); logFlush() });
const WHITE = [242, 242, 242], LIGHT = [154, 154, 154], MID = [122, 122, 122], DIM = [74, 74, 74], INK = RAMP[0];   // (Build 62) THE MENU LAW (Claude Design 12-17): text · label · muted · mark

const hiCv = document.getElementById('hi');
const hi = new G.Hi(hiCv), vec = new G.Vec(document.getElementById('world')), au = new AU.Audio();
/* every effect's level as the picture sees it (0..1): present() bends the worlds with these, and the worlds read them too */
const fxPost = {crush: 0, fold: 0, drive: 0, lp: 0, hp: 0, wah: 0, flang: 0, phase: 0, chor: 0, trem: 0, delay: 0, ping: 0, verb: 0, t: 0, beat: 0};
addEventListener('resize', () => { vec.fit(); hi.fit() });
const worlds = [new SC.Saturn(), new SC.Ocean(), new SC.Sculpture()], boot = new SC.Boot(), sky = new SC.Sky();

/* ───────── state ───────── */
const NSOUND = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];   // thirteen sounds in every engine (nine from 2.26, thirteen from Build 65)
function monoDefaults() { return AU.ENGINES.map(en => en.sounds.map(sd => sd.mono ? 1 : 0)) }
const monoNow = () => S.mono[S.engine][S.sound[S.engine]] === 1;
const S = {
  screen: 'boot', bootT0: performance.now() / 1000,
  engine: 0, sound: [0, 0, 0], pattern: 0, dir: 0, cx: 1, range: 2, bpm: 112, playing: false,
  slots: [[57, 60, 64], [53, 57, 60, 64], [48, 52, 55, 59], [55, 59, 62]], orders: [[], [], [], []], slot: 0,
  octs: [0, 1, null], octSel: 0,
  rack: 'a', rackSel: {a: 0, b: 0, x: 0, y: 0}, swirl: {a: false, b: false, x: false, y: false}, tapT: {}, pressT: 0, held: null, heldUsed: false, heldWasOn: false, centerUntil: 0,
  toast: '', toastUntil: 0, mlv: 0, ctl: 0, key: 9, mode: 1, progIdx: -1, progSig: '', ownChords: null, auto: false, prog: 1, drums: 0, drumLv: 1, dfx: [0, 0, 0, 0], exportBars: 2, exporting: false, exportMsg: '', exportMsgUntil: 0, lockT: 0, saveSel: 0, bank: 1, facSel: 0, facTop: 0, saveMsg: '', saveMsgUntil: 0, replaceUntil: 0, undo: null, menuIdx: 1, cursor: 60, libRoot: 9, libQ: 1, libCol: 0, layout: 'right',
  glitchT0: -9, glitchLen: 0, I: 0,
  shape: [0, 1, 2].map(() => NSOUND.map(() => [5, 5, 5, 5])),   // per sound: TONE, PUNCH, ATTACK, TAIL (2.25.1) (0..10, 5 = as designed)
  rate: 1, gate: 5, swing: 0, poly: 0, chance: 0, ghost: 0, drift: 0, machSeed: 1, dirSimple: 0, level: 0, recipe: false, recSel: 0, presetName: '', cbars: [], cbSel: 0, field: 0,
  src: 0, notes: [], ncur: 12, ncRoot: 9, ncType: 0, lab: -1, labEng: 0, labSel: [0, 0, 0], labTop: 0,
  mono: monoDefaults(),   // VOICE (2.40.2, Zac 12-16: per INSTRUMENT, "yes please"): [engine][sound] 1 MONO (one note at a time, each cuts the last) or 0 POLY (notes ring over each other) — every BASS and the gliding LEADs (PRISM, SPIRAL, MOBIUS) start MONO, the rest POLY   // NOTES (2.39): what the arp plays — 0 the chords, 1 your own notes (in the order you lit them) · ncur: the NOTES keyboard's cursor
};
const RACKKEYS = ['a', 'b', 'x', 'y'], NOTE_LO = 36, NOTE_HI = 84, MAX_NOTES = 8, NOTES_LO = 60, MAX_LIT = 12;   // NOTES: two octaves from middle C, up to twelve lit   // chords live on the editor's four octaves; RANGE moves them anywhere
/* settings survive between visits (this browser only); a blocked or empty store just means defaults */
const DRUM_KNOBS = ['FILTER', 'DRIVE', 'SMASH', 'RANDOM'];   // (2.25.1: REPEAT → RANDOM, a chance per bar of a musical variation)   // the DRUMS page's four knobs (2.23)
const SAVE_KEY = 'arpcade.v1', SAVED = ['view', 'padLay', 'dfx', 'engine', 'sound', 'pattern', 'dir', 'cx', 'octs', 'bpm', 'slots', 'orders', 'slot', 'layout', 'rackSel', 'rack', 'shape', 'rate', 'gate', 'swing', 'prog', 'drums', 'drumLv', 'key', 'mode', 'progIdx', 'progSig', 'auto', 'ownChords', 'src', 'notes', 'mono', 'poly', 'chance', 'ghost', 'drift', 'machSeed', 'presetName', 'cbars', 'level'];
/* every saved value is checked on the way in: a damaged or older save can change a setting back to its default, never break the game */
const int = (v, lo, hi, d) => { if (typeof v !== 'number' && (typeof v !== 'string' || v.trim() === '')) return d; v = Math.round(+v); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d };
/* a list of chords as it comes out of storage, made safe: real notes only, each chord brought home by whole octaves (an older version let a chord
   be shifted anywhere — this keeps it the same chord), at most 8 chords of 8 notes, the drawn order only if it still matches. null = nothing usable */
function cleanChords(slots, orders) { if (!Array.isArray(slots)) return null; const ok = [], real = n => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < 1000;
  slots.forEach((c, i) => { if (!Array.isArray(c) || ok.length >= 8) return; const raw = c.filter(real).map(Math.round); if (!raw.length) return;
    let sh = 0; while (Math.max(...raw) + sh > NOTE_HI) sh -= 12; while (Math.min(...raw) + sh < NOTE_LO) sh += 12;
    const note = n => real(n) && Math.round(n) + sh >= NOTE_LO && Math.round(n) + sh <= NOTE_HI ? Math.round(n) + sh : null;
    const ns = [...new Set(raw.map(note).filter(n => n !== null))].sort((x, y) => x - y).slice(0, MAX_NOTES); if (!ns.length) return;
    const od = Array.isArray(orders) && Array.isArray(orders[i]) ? [...new Set(orders[i].map(note))].filter(n => ns.includes(n)) : []; ok.push([ns, od.length === ns.length ? od : []]) });
  return ok.length ? {slots: ok.map(x => x[0]), orders: ok.map(x => x[1])} : null }
function loadSettings() { try { const o = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (o && typeof o === 'object') applySettings(o, false) } catch (e) {} }
/* live = the instrument is running (loading one of the SAVES): effect levels and tempo go through the audio engine, not just into the tables */
function applySettings(o, live) {
    S.engine = int(o.engine, 0, 2, 0);
    if (Array.isArray(o.sound)) S.sound = [0, 1, 2].map(i => int(o.sound[i], 0, 8, 0));
    // direction and groove are saved by name, so adding a new one to the list can never shift an old save (older saves stored the position)
    const di = R.DIRECTIONS.findIndex(d => d.id === o.dirId), pi = R.PATTERNS.findIndex(d => d.id === o.patId);
    S.dir = di >= 0 ? di : int(o.dir, 0, R.DIRECTIONS.length - 1, 0); S.pattern = pi >= 0 ? pi : int(o.pattern, 0, R.PATTERNS.length - 1, 0);
    S.cx = int(o.cx, 1, 8, 1); S.bpm = int(o.bpm, 40, 240, 112); S.rate = int(o.rate, 0, 2, 1); S.gate = int(o.gate, 0, 10, 5); S.swing = int(o.swing, 0, 7, 0); S.poly = int(o.poly, 0, 3, 0); S.chance = int(o.chance, 0, 10, 0); S.ghost = int(o.ghost, 0, 9, 0); S.drift = int(o.drift, 0, 10, 0); S.machSeed = int(o.machSeed, 1, 2e9, 1); S.level = int(o.level, -12, 6, 0); au.setLevel(S.level); S.presetName = String(o.presetName || '').toUpperCase().replace(/[^A-Z0-9 \-]/g, '').slice(0, 20).trim();
    { const cc = cleanChords(o.slots, o.orders); if (cc) { S.slots = cc.slots; S.orders = cc.orders } }
    if (o.ownChords !== undefined) S.ownChords = o.ownChords && typeof o.ownChords === 'object' ? cleanChords(o.ownChords.slots, o.ownChords.orders) : null;   // (a SAVE carries no tucked-away chords: loading one leaves yours where they are)
    S.slot = int(o.slot, 0, S.slots.length - 1, 0);
    if (Array.isArray(o.notes)) S.notes = [...new Set(o.notes.map(v => int(v, NOTES_LO, NOTES_LO + 23, -1)).filter(v => v >= 0))].slice(0, MAX_LIT);
    if (o.src !== undefined) S.src = int(o.src, 0, 1, 0);
    { const D = monoDefaults(); if (Array.isArray(o.mono) && o.mono.length === 3 && o.mono.every(Array.isArray)) S.mono = D.map((row, e) => row.map((d, k) => int(o.mono[e][k], 0, 1, d))) }   // (a 2.40.0 save held one switch per engine: it starts from the defaults)
    if (Array.isArray(o.octs) && o.octs.length === 3) S.octs = o.octs.map(v => v === null ? null : int(v, -3, 3, 0));
    else if (o.range !== undefined) S.octs = [0, 1, 2].map((v, k) => k < int(o.range, 1, 3, 2) ? v : null);   // older saves had '1, 2 or 3 octaves up'
    if (S.octs.every(v => v === null)) S.octs = [0, 1, null];
    if (o.layout === 'bottom' || o.layout === 'right') S.layout = o.layout;
    if (o.view === 'hand' || o.view === 'full') S.view = o.view;   // VISUAL (Build 61)
    if (o.padLay && typeof o.padLay === 'object' && !Array.isArray(o.padLay)) { S.padLay = {}; for (const k in o.padLay) if (o.padLay[k] === 'right' || o.padLay[k] === 'bottom') S.padLay[String(k).slice(0, 200)] = o.padLay[k] }   // (Build 62) LAYOUT per controller
    if (o.rackSel && typeof o.rackSel === 'object') for (const r of RACKKEYS) S.rackSel[r] = int(o.rackSel[r], 0, 2, 0);
    if (RACKKEYS.includes(o.rack)) S.rack = o.rack;
    if (Array.isArray(o.shape)) S.shape = [0, 1, 2].map(e => NSOUND.map(n => [0, 1, 2, 3].map(k => int(((o.shape[e] || [])[n] || [])[k], 0, 10, 5))));
    if (o.wets && typeof o.wets === 'object') { const ws = Object.assign({}, o.wets);
      if (ws.djf === undefined && (ws.lp || ws.hp)) ws.djf = (ws.hp || 0) > (ws.lp || 0) ? +ws.hp : -ws.lp;   // saves from before 2.22: their LOW PASS / HIGH PASS become the one centre-zero FILTER
      for (const id in au.wets) { const bi = id === 'djf', w = int(ws[id], bi ? -100 : 0, 100, 0); if (live) au.setWet(id, w); else au.wets[id] = w } }
    if (o.swirl && typeof o.swirl === 'object') for (const r of RACKKEYS) S.swirl[r] = o.swirl[r] === true;
    if (o.prog !== undefined) S.prog = [1, 2, 4, 8].includes(o.prog) ? o.prog : 1;
    S.cbars = Array.isArray(o.cbars) ? o.cbars.slice(0, 8).map(v => int(v, 1, 8, 1)) : [];   // (Build 54) each chord's own bars   // AUTO steps the chords every 1, 2, 4 or 8 bars
    S.auto = o.auto !== undefined ? o.auto === true : [1, 2, 4, 8].includes(o.prog);      // (saves from 2.6–2.9 kept AUTO off as prog 0)
    S.key = int(o.key, 0, 11, S.key); S.mode = int(o.mode, 0, 1, S.mode); S.progIdx = int(o.progIdx, -1, T.progsFor(S.mode).length - 1, -1); S.progSig = typeof o.progSig === 'string' ? o.progSig : '';
    if (o.drums !== undefined) S.drums = int(o.drums, 0, BEATS.length - 1, 0);                       // which beat plays underneath (0 = none)
    if (o.drumLv !== undefined) S.drumLv = int(o.drumLv, 0, 2, 1);                    // and how much of it: simple, layered or full
    S.dfx = [0, 1, 2, 3].map(i => int(Array.isArray(o.dfx) ? o.dfx[i] : 0, i ? 0 : -10, 10, 0)); S.dfx.forEach((v, i) => { if (live) au.setDrumFx(i, v); else au.dfx[i] = v });   // the drum knobs (2.23)
    if (live) au.setTempo(S.bpm); else au.bpm = S.bpm;
}
let lastSaved = '';
function saveSettings() { try { const o = {}; SAVED.forEach(k => o[k] = S[k]); o.dirId = R.DIRECTIONS[S.dir].id; o.patId = R.PATTERNS[S.pattern].id; o.wets = au.wets; const j = JSON.stringify(o); if (j !== lastSaved) { localStorage.setItem(SAVE_KEY, j); lastSaved = j } } catch (e) {} }
/* VISUAL (Build 61, Zac 12-17: "i always want to see the gameboy ... a VISUAL button somewhere in the menu that allows you to take it 4:3 full
   screen"): THE HANDHELD or 4:3 FULL SCREEN, picked on the VISUAL page (or F on a keyboard) and kept. A controller no longer switches it. Until
   one is picked, the Nova and an installed app on a landscape screen start full screen (they are the handheld); everything else shows the handheld. */
const viewDefault = () => /[?&](nova|full)(&|=|$)/.test(location.search) || (/[?&]app(&|=|$)/.test(location.search) && innerWidth > innerHeight) ? 'full' : 'hand';
/* (Build 65, Zac 12-18: "No tilt/change on the handheld ... I don't want it so if you tilt your screen, it's just tilting your instrument. It should
   have to be like something you select, because I really want people on the phone to just default to the Game Boy and just play it like a Game Boy")
   ON A PHONE THE VIEW IS PICKED, NEVER TILTED. THE HANDHELD stays upright however the phone is held: held sideways, the page turns the whole
   handheld a quarter back (body.turn), so to the hands nothing moves. VISUAL's 4:3 FULL SCREEN is the horizontal mode: the screen as big as the
   phone allows, with the handheld's controls drawn either side of it (body.tpads, until a controller is connected) — held upright, it is drawn
   on its side, waiting to be turned. The apps are told which view is showing, so they hold the phone upright for the handheld and on its side
   for the full screen. */
let appPad = false, padSeen = false, toldView = null;   // appPad: the apps say a real controller is connected · padSeen: the browser sees one
const NATIVE = /[?&]native(&|=|$)/.test(location.search);
const viewNow = () => S.view || (appPad ? 'full' : viewDefault());   // (Build 62) in the apps a controller = the screen alone, unless VISUAL was picked by hand
const turnAngle = () => { const o = typeof window.orientation === 'number' ? window.orientation : screen.orientation && typeof screen.orientation.angle === 'number' ? screen.orientation.angle : 90; return ((o % 360) + 360) % 360 };   // 90: the phone's top went to the left · 270: to the right
function applyView() { document.body.classList.toggle('full', viewNow() === 'full'); applyLayout() }
/* how the chosen view sits on this screen (a resize, a turn of the phone or a controller coming or going changes only this, never the view) */
/* EACH VIEW HOLDS ITS OWN ANGLE ON THE PHONE (Build 65, Zac 12-18: "when I click 4:3 full screen, you need to lock it in that horizontal angle at
   that point ... I don't really want this to be something where it's like slipping and sliding around"). THE HANDHELD stands upright on the phone;
   the FULL SCREEN lies on its side, at the angle it had the moment it was picked (on its side already: as it is; upright: top to the right, so it
   reads with the phone turned to the left, as most phones are). From then on nothing moves: whichever way the phone is turned and the page with it,
   the page turns itself back the other way (a quarter, or a half) so the game stays exactly where it was in the hands. Apps that can hold the
   phone themselves (iPhone and Android from Build 65) are asked to, and the page then never turns at all. */
let fullP = null;   // the full screen's angle on the phone, fixed when it is picked
const appTurns = () => !!((window.webkit && webkit.messageHandlers && webkit.messageHandlers.arpView) || (window.ArpNative && ArpNative.view));
function applyLayout() { const b = document.body.classList, full = b.contains('full'), phone = b.contains('phone') || b.contains('appmode'), wide = innerWidth > innerHeight;
  const pads = full && phone && !(appPad || (!NATIVE && padSeen)); b.toggle('tpads', pads);
  const ang = turnAngle(), A = wide ? (ang === 270 ? 270 : 90) : (ang === 180 ? 180 : 0);   // which way the page sits on the phone now: 0 upright · 90 turned left · 270 turned right
  if (!pads) fullP = null; else if (fullP === null) fullP = wide ? A : 90;
  const P = !phone ? null : !full ? (Math.min(screen.width, screen.height) < 600 ? 0 : null) : pads && !appTurns() ? fullP : null;   // the angle the view keeps (an iPad's handheld, a controller's screen and the apps' full screen follow the page)
  const R = P === null ? 0 : (((P - A) % 360) + 360) % 360, side = R === 90 || R === 270;
  b.toggle('turn', R !== 0); b.toggle('turnR', R === 90); b.toggle('turnU', R === 180); b.toggle('turnL', R === 270);
  { const st = document.body.style, de = document.documentElement, iw = de.clientWidth || innerWidth, ih = de.clientHeight || innerHeight;   // (Build 65) the page's real size, measured — never the browser's viewport units, which an app's web view can misreport
    if (phone) { st.setProperty('--vw', (side ? ih : iw) + 'px'); st.setProperty('--vh', (side ? iw : ih) + 'px') } else { st.removeProperty('--vw'); st.removeProperty('--vh') } }
  const v = full ? 'full' : 'hand'; if (v !== toldView) { toldView = v;
    try { if (window.ArpNative && ArpNative.view) ArpNative.view(v) } catch (e) {}
    try { const h = window.webkit && webkit.messageHandlers && webkit.messageHandlers.arpView; if (h) h.postMessage(v) } catch (e) {} }
  vec.fit(); hi.fit() }
function setView(v) { S.view = v; applyView() }
addEventListener('resize', applyLayout); addEventListener('orientationchange', () => { applyLayout(); setTimeout(applyLayout, 80); setTimeout(applyLayout, 400) });   // (at once, so the page turns back with the phone's own turn; again once the phone has settled its size)
loadSettings(); applyView();
/* EVERY OPEN IS A FRESH START (Zac 12-15: "every time I open the app, aren't I supposed to start with a fresh level 1 base engine? No effects?"):
   BASS, level 1, every effect and drum knob off, no drums. What you wrote stays — the chords, the key, the tempo, your sounds and their dials —
   and the SAVES hold everything else. (Tests that reload on purpose pass ?keep.) */
if (!/[?&]keep(&|=|$)/.test(location.search)) { S.engine = 0; S.cx = 1; for (const id in au.wets) au.wets[id] = 0; for (const r of RACKKEYS) S.swirl[r] = false; S.dfx = [0, 0, 0, 0]; au.dfx = [0, 0, 0, 0]; S.drums = 0 }
setInterval(saveSettings, 2000); addEventListener('pagehide', saveSettings); addEventListener('pagehide', e => { try { if (e.persisted) au.hush(true, true); else au.silence() } catch (x) {} });   // (closing the page: silent at once — Build 61, Zac 12-17 on the artifact: "when i close the app ... it makes a loud high buzz": a 20 ms fade never got to play before the page was gone)
/* PRESETS: USER (the slots below) | FACTORY (js: FACTORY, by name). */
/* (Build 58, Zac 12-17: "All presets should load at their saved BPM - I don't like the ranges, pick a BPM") every FACTORY preset carries ONE tempo and loads at it */   // how far your tempo (or half / double it) is from a preset's range
function loadFactory(i) { const f = FACTORY[i]; if (!f) return;   // chosen by hand: a KNOWN GOOD outcome, so a tempo that doesn't suit it moves to its own
  applyFactory(f); lastRecipe = i; A.log && A.log('factory', {preset: f.name, bpm: S.bpm}); if (!S.playing) preview(); saveSettings() }
/* SAVES (Zac 12-15): eight slots that each keep a whole sound exactly as it was when it was saved — engine, sound and its four dials, groove, rate,
   gate, swing, direction, level, range, tempo, every chord and every effect level. They live in their own store, apart from the settings, and every
   value is checked again on the way back in, so a damaged slot can never break the instrument. */
const SAVES_KEY = 'arpcade.saves.v1', NSAVES = 99, SAVE_ROWS = 9, SAVE_Y = 77.5, SAVE_ROW = 10, PATCH = ['rackSel', 'dfx', 'engine', 'sound', 'pattern', 'dir', 'cx', 'octs', 'bpm', 'slots', 'orders', 'slot', 'shape', 'rate', 'gate', 'swing', 'prog', 'drums', 'drumLv', 'key', 'mode', 'progIdx', 'progSig', 'auto', 'mono', 'src', 'notes', 'poly', 'chance', 'ghost', 'drift', 'machSeed', 'presetName', 'cbars', 'level'];   // (2.42.2: a save keeps each sound's MONO / POLY, and the NOTES you lit)
function capture() { const o = {}; PATCH.forEach(k => o[k] = S[k]); o.dirId = R.DIRECTIONS[S.dir].id; o.patId = R.PATTERNS[S.pattern].id; o.wets = au.wets; o.swirl = S.swirl; if (machOn() && mst.key && mst.r) o.mach = {key: mst.key, r: mst.r}; return JSON.parse(JSON.stringify(o)) }   // (Build 60) a machine's grown loop is part of the save
/* what a slot's card and row show, worked out once when the slot is read or written */
function patchInfo(p) { try { const e = int(p.engine, 0, 2, 0), sn = int((p.sound || [])[e], 0, 8, 0), pat = R.PATTERNS.find(d => d.id === p.patId), dir = R.DIRECTIONS.find(d => d.id === p.dirId), cx = int(p.cx, 1, 8, 1);
    const chords = (Array.isArray(p.slots) ? p.slots : []).filter(c => Array.isArray(c) && c.length).slice(0, 8).map(c => T.nameChord(c, {key: int(p.key, 0, 11, 9), mode: int(p.mode, 0, 1, 1)}).name), fx = [];
    for (const r of RACKKEYS) AU.RACKS[r].fx.forEach(f => { if (p.wets && p.wets[f.id]) fx.push(f.short) });
    const kr = int(p.key, 0, 11, 9), km = int(p.mode, 0, 1, 1), keyS = T.keyName(kr, km).split(' ')[0] + (km ? 'm' : '');
    return {e, key: keyS, engine: AU.ENGINES[e].name, sound: AU.ENGINES[e].sounds[sn].name, bpm: int(p.bpm, 40, 240, 112), chords, feel: (pat ? pat.name : 'STRAIGHT') + ' · ' + (dir ? dir.name : 'UP'), level: 'CX' + cx + ' ' + R.LEVEL_NAMES[cx - 1], fx} } catch (e) { return null } }
const NAME_CH = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-', NAME_LEN = 10, cleanName = n => String(n || '').toUpperCase().split('').filter(ch => NAME_CH.includes(ch)).join('').slice(0, NAME_LEN).trim();
const slotOf = x => { if (!x || typeof x !== 'object' || !x.patch || typeof x.patch !== 'object') return null; const info = patchInfo(x.patch); return info ? {patch: x.patch, info, name: cleanName(x.name) || info.sound} : null };
let saves = (() => { try { const a = JSON.parse(localStorage.getItem(SAVES_KEY) || 'null'); if (Array.isArray(a)) return Array.from({length: NSAVES}, (_, i) => slotOf(a[i])) } catch (e) {} return Array(NSAVES).fill(null) })();
function storeSaves() { try { localStorage.setItem(SAVES_KEY, JSON.stringify(saves.map(x => x && {patch: x.patch, name: x.name}))); return true } catch (e) { return false } }
function loadPatch(p) { try { applySettings(p, true) } catch (e) {} if (p && p.mach && p.mach.key && p.mach.r) { for (const k in mst) delete mst[k]; mst.key = p.mach.key; mst.r = JSON.parse(JSON.stringify(p.mach.r)) } if (p && p.src === undefined) S.src = 0; S.lab = -1; S.field = 0; S.octSel = 0; while (S.octSel < 2 && S.octs[S.octSel] === null) S.octSel++; if (!S.playing) preview() }   // the loop exactly as it was when saved, not regrown from its pattern number
/* A on a kept slot loads it — and what you had is held for one step back (X), so a slip can never cost a sound. A on an empty slot, or Y on any
   slot, saves what is playing now; replacing a kept slot asks for Y twice. */
const FAC_ROWS = 8;   // (Build 65, Zac 12-18: the rating bar "looks crammed. Put it under the synth box") FACTORY shows eight rows; its RATE bar takes the ninth's place, level with ENGINE's
function facView() { S.facTop = clamp(clamp(S.facTop || 0, S.facSel - FAC_ROWS + 1, S.facSel), 0, Math.max(0, FACTORY.length - FAC_ROWS)) }
function saveView() { S.saveTop = clamp(clamp(S.saveTop || 0, S.saveSel - SAVE_ROWS + 1, S.saveSel), 0, NSAVES - SAVE_ROWS) }   // the selected slot always in the nine rows shown
function saveAct(k) { const i = S.saveSel, has = !!saves[i], t = nowS(), say = text => { S.saveMsg = text; S.saveMsgUntil = t + 1.8 };
  if (k === 'y') { if (S.bank && !S.recipe && !(lastRecipe === S.facSel && S.playing)) { S.undo = capture(); loadFactory(S.facSel); say('HEAR'); play(true); return } play(!S.playing); return }   // (Build 63, Zac 12-17: "X recipe and Y is play ... I like Y as mute or play") (Build 65, Zac 12-18: "Y to hear is not an option in my factory presets. I would like that") — on FACTORY, Y plays the preset you are on; Y again stops it
  if (S.bank) { if (k === 'a') { S.undo = capture(); loadFactory(S.facSel); say('LOADED') } else if (k === 'x') { S.recipe = true; S.recSel = 0 } return }   // Y: OPEN RECIPE   // FACTORY: A loads it (X takes you back); nothing here can be written over
  if (k === 'a' && has) { S.undo = capture(); loadPatch(saves[i].patch); S.presetName = saves[i].name; S.replaceUntil = 0; say('LOADED'); return }
  if (has && t > S.replaceUntil) { S.replaceUntil = t + 2.5; return }
  const was = saves[i]; saves[i] = slotOf({patch: capture(), name: was && was.name}); S.replaceUntil = 0;
  if (saves[i] && storeSaves()) { S.presetName = saves[i].name; say('SAVED'); startNaming(i) } else { saves[i] = was; say('COULD NOT SAVE') } }
/* NAMING A SAVE (Zac 12-15: "when you click a slot to save you should be able to name it"). Arcade high-score style, so it works on a handheld
   with no keyboard: ▲▼ the letter, ◀▶ the place, X deletes, A done, B keeps the name it had. A keyboard can simply type. The sound is already saved
   before the name is asked for, so nothing is ever lost by leaving it. */
function startNaming(i) { const nm = (saves[i] && saves[i].name || '').padEnd(NAME_LEN, ' ').slice(0, NAME_LEN).split(''); S.naming = {slot: i, ch: nm, pos: Math.max(0, Math.min(NAME_LEN - 1, (saves[i] && saves[i].name || '').length)), was: saves[i] && saves[i].name} }
function nameDone(keep) { const N = S.naming; if (!N) return; if (keep && saves[N.slot]) { const nm = cleanName(N.ch.join('')); if (nm) { saves[N.slot].name = nm; storeSaves(); S.presetName = nm } } S.naming = null }
function nameKey(k, rep) { const N = S.naming, i = NAME_CH.indexOf(N.ch[N.pos]);
  if (k === 'up' || k === 'down') N.ch[N.pos] = NAME_CH[(Math.max(0, i) + (k === 'up' ? 1 : -1) + NAME_CH.length) % NAME_CH.length];
  else if ((k === 'left' || k === 'right') && !rep) N.pos = Math.max(0, Math.min(NAME_LEN - 1, N.pos + (k === 'right' ? 1 : -1)));
  else if (k === 'x') { N.pos = Math.max(0, N.pos - (N.ch[N.pos] === ' ' ? 1 : 0)); N.ch[N.pos] = ' ' }   // X DELETES (Zac 12-16: "so i dont have to scroll through every letter and number to find the blank"): this letter, then the ones before it — hold it to wipe the name
  else if ((k === 'a' || k === 'start') && !rep) nameDone(true); else if (k === 'b' && !rep) nameDone(false) }
addEventListener('keydown', e => { const N = S.naming; if (!N || e.metaKey || e.ctrlKey || e.altKey) return; const ch = e.key.length === 1 ? e.key.toUpperCase() : '';   // a keyboard just types
  if (ch && NAME_CH.includes(ch)) { N.ch[N.pos] = ch; N.pos = Math.min(NAME_LEN - 1, N.pos + 1) } else if (e.key === 'Backspace') { N.pos = Math.max(0, N.pos - (N.ch[N.pos] === ' ' ? 1 : 0)); N.ch[N.pos] = ' ' }
  else if (e.key === 'Enter') nameDone(true); else if (e.key === 'Escape') nameDone(false); else return;
  e.preventDefault(); e.stopImmediatePropagation() }, true);
/* leaving the page pauses the music; coming back picks it up where it was */
let hiddenWasPlaying = false;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { releaseAll(); hiddenWasPlaying = hiddenWasPlaying || S.playing; S.playing = false; au.hush(true, true); const ac0 = au.ac; if (ac0) setTimeout(() => { if (document.hidden) ac0.suspend() }, 24) }   // (Build 65, Zac 12-18: "closing the app still ends with a big square tone buzz": the phone froze the sound before the 20 ms fade and the 60 ms wait were through, and its last slice kept looping — now silent in 4 ms, stopped at 24)   // (Build 59, Zac 12-17: "when I close the artifact, sometimes there's a ding, little buzz") fade to silence, then suspend   // (a second hide before the first return has finished must not forget that the music was playing)
  else if (au.ac) au.ac.resume().then(() => { au.hush(false); if (hiddenWasPlaying && !document.hidden) { hiddenWasPlaying = false; play(true) } });
});
const nowS = () => performance.now() / 1000;
/* ───────── the intro: Zac's 81/81 sounds, the Big Bang drawn to them (see scenes.js Boot) ───────── */
const INTRO = {erupt: .2, bang: 2.6, title: 4.8};   // straight into the inhale, then the bang
S.boot = {phase: /[?&]skipintro/.test(location.search) ? 'title' : 'wait', t0: 0, wall0: 0, waitT0: performance.now() / 1000, handles: []};
function bootTime() {
  if (S.boot.phase === 'wait' || S.boot.phase === 'loading') return nowS() - S.boot.waitT0;
  return au.ac && au.ac.state === 'running' && S.boot.t0 ? au.heard() - S.boot.t0 : nowS() - S.boot.wall0;
}
function startIntro() {
  if (S.boot.phase !== 'wait') return;
  S.boot.shimNext = null; S.boot.bedNow = false;
  if (!au.unlock()) { atTitle(); return }   // no sound on this device: straight to the title
  S.boot.phase = 'loading';
  /* THE LAUNCH SFX START WITH THE PICTURE, ON THE PRESS (Zac 12-15: on his phone the bang came late, after he'd gone into the game).
     A phone only switches sound on when a finger LIFTS, so the bang waits for the sound to be truly running — and the picture waits
     with it, so the two never part. The mix itself was made while the page loaded (prepIntro). */
  let mix = au.introBuf || null, ok = !!mix;
  const go = force => { if (S.boot.phase !== 'loading') return; if (!force && (!ok || !au.ready())) return;
    const T0 = au.now() + .06; S.boot.t0 = T0; S.boot.wall0 = nowS() + .06;
    S.boot.handles = [au.ready() && mix ? au.playBuffer(mix, T0) : null]; S.boot.phase = 'intro' };
  const tick = () => { if (S.boot.phase !== 'loading') return; go(); if (S.boot.phase === 'loading') requestAnimationFrame(tick) };
  if (!ok) prepIntro().then(b => { mix = b; ok = true }, () => { ok = true });
  tick(); setTimeout(() => go(true), 3500);   // never hang: a device that never lets sound on still gets the picture
}
const INTRO_CUES = [['erupt', INTRO.erupt - .04], ['impact', INTRO.bang - .02], ['impact_boom', INTRO.bang]];
function prepIntro() { return Promise.resolve(au.loadSfx()).then(() => au.renderIntro(INTRO_CUES, 9.5)) }
function atTitle() { stopTitleSound(.3); S.boot.bedNow = true; S.boot.shimNext = null; S.boot.phase = 'title'; S.boot.t0 = au.ac ? au.heard() - INTRO.title : 0; S.boot.wall0 = nowS() - INTRO.title }
/* the title's sound, kept in time with the picture: the 81/81 energy bed comes in 0.6 s after the impact (as it does after the 81's impact) and
   stays under the title; each orange run of ARPCADE — the type-on, then every shimmer — rings the prismatic twinkle */
function titleSound(t) { if (!au.ready() || (S.boot.phase !== 'intro' && S.boot.phase !== 'title')) return; const HT = SC.HOME_T, ac = x => au.now() + (x - t);
  if (!S.boot.bed && (t >= HT.hit + .3 || S.boot.bedNow)) { S.boot.bed = au.titleBed(S.boot.bedNow ? au.now() : ac(HT.hit + .6)); S.boot.bedNow = false }
  if (S.boot.shimNext == null) S.boot.shimNext = HT.title;
  const on = au.twinkleOnset();   // the shimmer starts this early, so its swell meets the orange sweep (measured from the sound itself)
  while (S.boot.shimNext - on - t < .3) { const at = S.boot.shimNext, first = at === HT.title;
    if (t - (at - on) < .25) au.twinkle(ac(Math.max(t, at - on)), !first);
    S.boot.shimNext = first ? HT.shimmer : at + 3.5 } }
function stopTitleSound(secs) { if (S.boot.bed) au.fadeSfx(S.boot.bed, secs || .6); S.boot.bed = null }
function nextEngine() { S.lab = -1; S.engine = (S.engine + 1) % 3; loadRange(); soundSwitch(); glitch(.7); if (!S.playing) preview() }   // (no pop-up: the corner already says it — Zac 12-15 "NO REDUNDANCY")
/* THE RANDOMIZER (Zac 12-15: "anything with that extra middle button, that's a randomizer ... a chord progression, a sound, it shapes it, some
   sprinkling of effects ... measured, calculated" · then: "should change BPMs too. all the ones I randomized did sound bad. we gotta make that
   way better"). It no longer throws dice at every setting separately — that is what sounded bad. It rolls a RECIPE: a whole idea built
   by hand around the music Zac named (deep minimal, drum and bass, Fred again.. house, ambient), where the tempo, the sound, the progressions,
   the complexity, the direction, the groove and the two effects were chosen to go together. Within a recipe only small things vary (a few
   BPM, one of two sounds, one of three progressions, the effect levels a little), so every roll is a finished idea and no two are the same.
   Every sound plays as designed (its dials at home). It never changes the key, the keyboards or the drums. */
const RECIPES = [
  {name: 'DEEP MINIMAL',  bpm: [120, 124], eng: 0, snd: [0, 4], cx: [2, 3], dir: ['up', 'updown'], pat: ['straight', 'sync'], maj: ['LUSH', 'ROYAL ROAD'], min: ['DEEP', 'DORIAN', 'AEOLIAN'], fx: [['djf', -25, -15], ['delay', 15, 20]]},
  {name: 'DRUM AND BASS', bpm: [172, 174], eng: 0, snd: [2, 3], rate: 0, cx: [2, 3], dir: ['up', 'down', 'updown'], pat: ['straight', 'sync'], maj: ['SENSITIVE', 'LUSH'], min: ['DEEP', 'EPIC', 'RISE'], fx: [['verb', 10, 15]]},
  {name: 'NIGHT DRIVE',   bpm: [128, 132], eng: 1, snd: [0, 3], cx: [2, 3], dir: ['updown', 'converge'], pat: ['straight'], maj: ['SENSITIVE', 'ANTHEM', 'POP'], min: ['EPIC', 'CADENCE', 'RISE'], fx: [['verb', 25, 35], ['delay', 15, 25]]},
  {name: 'HAZE',          bpm: [72, 84], eng: 1, snd: [6, 3, 0], cx: [2, 2], dir: ['updown', 'diverge'], pat: ['straight'], maj: ['LUSH', 'ROYAL ROAD'], min: ['DEEP', 'AEOLIAN'], fx: [['verb', 35, 40], ['djf', -20, -10]]},
  {name: 'GARAGE',        bpm: [130, 134], eng: 2, snd: [1, 5], cx: [3, 3], dir: ['up', 'pinky'], pat: ['swing'], maj: ['ROYAL ROAD', 'TWO FIVE ONE'], min: ['DORIAN', 'MINOR TWO FIVE'], fx: [['delay', 20, 30]]},
  {name: 'FUTURE GARAGE', bpm: [134, 140], eng: 2, snd: [2], cx: [2, 3], dir: ['updown', 'up'], pat: ['swing', 'sync'], maj: ['LUSH', 'SENSITIVE'], min: ['DEEP', 'AEOLIAN'], fx: [['verb', 25, 35], ['delay', 15, 20]]},   // (2.29: was TRANCE — Zac: no EDM)
  {name: 'CITY POP',      bpm: [100, 108], eng: 2, snd: [1, 4], cx: [3, 4], dir: ['up', 'thumb'], pat: ['straight', 'dotted'], maj: ['ROYAL ROAD', 'TURNAROUND', 'TWO FIVE ONE'], min: ['MINOR TWO FIVE', 'DORIAN'], fx: [['ping', 15, 25], ['phase', 10, 15]]},
  {name: 'HALF TIME',     bpm: [140, 140], eng: 0, snd: [2, 3], rate: 0, cx: [2, 3], dir: ['up', 'updown'], pat: ['dotted', 'straight'], maj: ['ROCK', 'SENSITIVE'], min: ['DRAMA', 'NATURAL'], fx: [['delay', 15, 20], ['djf', -25, -15]]},
  {name: 'LO FI',         bpm: [82, 90], eng: 1, snd: [7, 4, 1], cx: [2, 3], dir: ['up', 'updown'], pat: ['swing'], maj: ['TWO FIVE ONE', 'LUSH'], min: ['DORIAN', 'DEEP'], fx: [['djf', -30, -20], ['verb', 20, 25]]},
  {name: 'SYNTHWAVE',     bpm: [104, 112], eng: 2, snd: [0, 3], cx: [3, 4], dir: ['up', 'updown'], pat: ['straight'], maj: ['ANTHEM', 'POP'], min: ['EPIC', 'ANDALUSIAN'], fx: [['ping', 15, 20], ['verb', 15, 20]]},
  // 2.21: three more, built around the new sounds
  {name: 'DEEP HOUSE',    bpm: [118, 124], eng: 1, snd: [5], cx: [2, 3], dir: ['up', 'updown'], pat: ['straight', 'sync'], maj: ['LUSH', 'ROYAL ROAD'], min: ['DEEP', 'DORIAN'], fx: [['djf', -25, -15], ['delay', 15, 20]]},
  {name: 'FUNK',          bpm: [98, 112], eng: 0, snd: [5, 1], cx: [3, 4], dir: ['up', 'pinky'], pat: ['swing', 'sync'], maj: ['TWO FIVE ONE', 'TURNAROUND'], min: ['DORIAN', 'MINOR TWO FIVE'], fx: [['phase', 10, 15]]},
  {name: 'PIANO HOUSE',   bpm: [122, 128], eng: 2, snd: [5], cx: [2, 3], dir: ['up', 'updown'], pat: ['straight', 'sync'], maj: ['POP', 'ANTHEM', 'SENSITIVE'], min: ['EPIC', 'CADENCE'], fx: [['verb', 15, 25], ['delay', 10, 20]]},
  // 2.26: built around the nine-sound engines (Zac's loves: neo-soul, James Blake, Bon Iver, Dntel, The Postal Service, desert house)
  {name: 'NEO SOUL',      bpm: [84, 96], eng: 1, snd: [4], cx: [2, 3], dir: ['up', 'thumb'], pat: ['swing'], maj: ['TWO FIVE ONE', 'LUSH'], min: ['DORIAN', 'MINOR TWO FIVE'], fx: [['phase', 10, 15], ['verb', 15, 20]]},
  {name: 'SOUL LEAD',     bpm: [86, 100], eng: 2, snd: [8], cx: [2, 3], dir: ['up', 'updown'], pat: ['swing', 'dotted'], maj: ['TWO FIVE ONE', 'TURNAROUND'], min: ['DORIAN', 'MINOR TWO FIVE'], fx: [['verb', 20, 25], ['delay', 10, 15]]},
  {name: 'SOUL BASS',     bpm: [88, 100], eng: 0, snd: [8], cx: [2, 3], dir: ['up', 'pinky'], pat: ['swing'], maj: ['TWO FIVE ONE'], min: ['DORIAN', 'MINOR TWO FIVE'], fx: [['phase', 8, 12], ['verb', 10, 15]]},
  {name: 'PLAYA',         bpm: [118, 124], eng: 0, snd: [7, 6], cx: [2, 3], dir: ['up', 'updown'], pat: ['straight', 'sync'], maj: ['LUSH', 'SENSITIVE'], min: ['DEEP', 'AEOLIAN', 'RISE'], fx: [['delay', 15, 20], ['verb', 10, 15]]},
  {name: 'FOLKTRONICA',   bpm: [100, 112], eng: 1, snd: [8, 7], cx: [3, 4], dir: ['up', 'updown'], pat: ['straight'], maj: ['SENSITIVE', 'POP'], min: ['AEOLIAN', 'NATURAL'], fx: [['ping', 15, 20], ['verb', 15, 20]]},
  {name: 'FALSETTO',      bpm: [70, 84], eng: 2, snd: [6, 7], cx: [2, 2], dir: ['updown', 'diverge'], pat: ['straight'], maj: ['LUSH', 'SENSITIVE'], min: ['DEEP', 'AEOLIAN'], fx: [['verb', 30, 40], ['delay', 15, 20]]},
];
let lastRecipe = -1;
// force: a recipe's index (tests and the listening pass render every style on purpose)
/* THE FACTORY (Build 56, Zac 12-16: "randomizer should only take us to SUPER SOPHISTICATED CUSTOM stuff. no slop. every random roll and every
   factory preset needs to be a seriously calculated and deliberate researched arpeggiator"): 36 presets, 12 per engine, every one built on a named
   technique (its `why`) and checked note by note in a dry run — no ranges, no dice: the same preset always sounds the same. The randomizer (the middle
   button, the Nova's M1 / M2) and every boot deal only these: one that suits your tempo, never the one before; your key and drums stay. */
const FACTORY = [
  // ───────── BASS (engine 0) ─────────
  {name: 'NIGHT FREIGHT', tech: 'BERLIN SCHOOL CHUG', why: "Berlin-school chug in the manner of 1974's Phaedra: a root–fifth–root row in eighth notes with a breath every half bar on dark detuned saws, a filter tide over sixteen bars, and one step switch flipped at a time (DRIFT 2), as Franke and Hoenig worked the Moog 960 live.",
    bpm: 116, eng: 0, snd: 2, shape: [4, 6, 5, 5], mono: true, octs: [0], dir: 'berlin', drift: 2, seed: 2, cx: 3, pat: 'straight', rate: 1, gate: 4, swing: 0, maj: 'CANON', min: 'EPIC', poly: 0, chance: 0, ghost: 0, lv: 0, fx: [['verb', 12], ['delay', 12]]},
  {name: 'GLITTER ENGINE', tech: 'ECHO-DOUBLED 8THS', why: "The Munich pulse of 1977: dry eighth notes of root and fifth, octave up and down, every one answered a sixteenth later, quieter, darker and from the other side. That is the famous delay trick, written into the sequence itself, at Moroder's tempo, with one note flipped now and then (DRIFT 1).",
    bpm: 126, eng: 0, snd: 1, shape: [5, 4, 5, 3], mono: true, octs: [0], dir: 'munich', drift: 1, seed: 5, cx: 3, pat: 'straight', rate: 1, gate: 3, swing: 0, maj: 'POP', min: 'AEOLIAN', poly: 0, chance: 0, ghost: 0, lv: 0, fx: [['verb', 8]]},
  {name: 'COPPER COIL', tech: '303 SLIDE + ACCENT', why: "TB-303 practice: a 16-step root/octave/fifth line whose accents open the filter and whose slides tie into the next note, normal notes held 7/12 of a step, on a shuffled broken-beat skeleton, one step re-rolled now and then like a pattern tweaked as it plays.",
    bpm: 125, eng: 0, snd: 0, shape: [4, 7, 5, 4], mono: true, octs: [0], dir: 'acid', drift: 1, seed: 8, cx: 5, pat: 'broken', rate: 1, gate: 3, swing: 0, maj: 'ROCK', min: 'NATURAL', poly: 0, chance: 0, ghost: 0, lv: -1, fx: [['djf', -30], ['delay', 15]]},
  {name: 'COLD MAGMA', tech: 'REESE BASS', why: "Drum-and-bass Reese: two saws detuned against each other, held half notes stepping at random to a neighbouring chord tone, a slow phaser turning through the beating, the 1990s darkside bass at 174.",
    bpm: 174, eng: 0, snd: 2, shape: [4, 4, 6, 8], mono: true, octs: [0], dir: 'walk', drift: 0, seed: 1, cx: 2, pat: 'straight', rate: 0, gate: 10, swing: 0, maj: 'SENSITIVE', min: 'DEEP', poly: 0, chance: 0, ghost: 0, lv: -3, fx: [['phase', 15]]},
  {name: 'CLAVE BOOM', tech: 'EUCLID 5 OVER 16', why: "Euclidean 808: Toussaint's E(5,16), five hits spread over sixteen steps (gaps 4-3-3-3-3, a turn of the bossa-nova necklace that also underlies modern half-time 808 lines), the accented root on the downbeat, each hit skipping to the next chord tone but one, the sine sliding into close notes with a touch of drive so it reads on phone speakers.",
    bpm: 140, eng: 0, snd: 3, shape: [5, 6, 5, 6], mono: true, octs: [0], dir: 'euclid', drift: 1, seed: 96, cx: 3, pat: 'straight', rate: 1, gate: 6, swing: 0, maj: 'DOO-WOP', min: 'DRAMA', poly: 0, chance: 0, ghost: 0, lv: -2, fx: [['dist', 8]]},
  {name: 'LOW TIDE DUB', tech: 'DUB SUB + ECHO', why: "Kingston dub sub-bass: a root–fifth–third riff on the 3-3-2 dotted placement that leaves half the bar empty, a pure sine with a hint of its octave, and a tape echo that darkens every repeat, as on 1970s dub records where the space is the instrument.",
    bpm: 72, eng: 0, snd: 4, shape: [6, 4, 5, 6], mono: true, octs: [0], dir: 'converge', drift: 0, seed: 1, cx: 2, pat: 'dotted', rate: 1, gate: 6, swing: 0, maj: 'ROCK', min: 'AEOLIAN', poly: 0, chance: 0, ghost: 0, lv: -1, fx: [['delay', 28]]},
  {name: 'VELVET STRUT', tech: 'DISCO OCTAVES', why: "Disco octave bass: chord tones on the beat with the root on one and three (THUMB), each answered by its octave on the off-beat (ghost ECHO), a plucked bass-guitar tone through a gentle auto-wah, the late-1970s dance-floor figure.",
    bpm: 118, eng: 0, snd: 5, shape: [5, 6, 5, 4], mono: true, octs: [0], dir: 'thumb', drift: 0, seed: 1, cx: 2, pat: 'straight', rate: 1, gate: 8, swing: 0, maj: 'TURNAROUND', min: 'DORIAN', poly: 0, chance: 0, ghost: 1, lv: -1, fx: [['wah', 15]]},
  {name: 'WAREHOUSE GLOW', tech: 'STAGE SEQUENCER', why: "Built the way a Metropolix bass line is: eight stages, each one note with its own length (quick taps, a tied hold, a drum-roll), adding up to one bar, so the riff locks to the kick while DRIFT 2 changes one stage at a time. A deep-house organ bass at 122.",
    bpm: 122, eng: 0, snd: 6, shape: [5, 5, 5, 5], mono: true, octs: [0], dir: 'stages', drift: 2, seed: 40, cx: 3, pat: 'straight', rate: 1, gate: 5, swing: 0, maj: 'ROYAL ROAD', min: 'DEEP', poly: 0, chance: 0, ghost: 0, lv: 0, fx: [['verb', 8]]},
  {name: 'SANDSTONE CLIMB', tech: 'ACCUMULATOR CLIMB', why: "Accumulator bass in the Metropolix manner: a galloping turn figure that starts one chord tone higher every bar and folds home after four, so the line writes itself, on the rolling FM pluck and lightly swung gallop of desert/organic house.",
    bpm: 116, eng: 0, snd: 7, shape: [5, 5, 5, 6], mono: true, octs: [0], dir: 'climb', drift: 3, seed: 1, cx: 3, pat: 'gallop', rate: 1, gate: 5, swing: 2, maj: 'SENSITIVE', min: 'ANDALUSIAN', poly: 0, chance: 0, ghost: 0, lv: 0, fx: [['delay', 15]]},
  {name: 'BENT WIRES', tech: 'CHAOS THAT SETTLES', why: "After Rob Hordijk's Benjolin: a short loop of bits fed by a wobbling clock that the loop itself bends. It settles into a little riff, gets pushed out, and finds the next, with the filter talking along. LOCKED, it holds one riff; DRIFT 3 lets it wander and come back.",
    bpm: 118, eng: 0, snd: 8, shape: [5, 5, 5, 5], mono: true, octs: [0, 1], dir: 'tangle', drift: 3, seed: 8, cx: 3, pat: 'straight', rate: 1, gate: 4, swing: 0, maj: 'ROCK', min: 'NATURAL', poly: 0, chance: 0, ghost: 0, lv: 3, fx: [['flang', 12]]},
  {name: 'LOCKED ORBIT', tech: '12 OVER 16 LOOP', why: "Tangerine Dream ran sequencers of different lengths against each other. Here a sixteen-step figure on the low chord tones and a twelve-step one an octave up take turns (a hocket), lining up again only every 48 steps, three bars of orbit before the loop closes. DRIFT 1 slips the short one a step now and then.",
    bpm: 128, eng: 0, snd: 7, shape: [5, 5, 5, 5], mono: true, octs: [0, 1], dir: 'interlock', drift: 1, seed: 12, cx: 3, pat: 'straight', rate: 1, gate: 4, swing: 0, maj: 'CANON', min: 'EPIC', poly: 0, chance: 0, ghost: 0, lv: -1, fx: [['flang', 10]]},
  {name: 'CHASE IN FIVE', tech: 'OSTINATO IN FIVE', why: "Horror-film ostinato in the John Carpenter manner: an eighth-note square figure five beats long (METER 5/8 at half rate) pivoting on the top chord tone with an octave leap, sliding against the 4/4 bar and coming home every five bars, its notes left ringing like a piano's.",
    bpm: 110, eng: 0, snd: 1, shape: [4, 6, 5, 5], mono: false, octs: [0], dir: 'pinky', drift: 0, seed: 1, cx: 5, pat: 'straight', rate: 0, gate: 5, swing: 0, maj: 'SENSITIVE', min: 'DRAMA', poly: 2, chance: 0, ghost: 0, lv: -2, fx: [['verb', 18]]},
  // ───────── BEDS (engine 1) ─────────
  {name: 'TERMINAL HYMN', tech: 'UNEQUAL TAPE LOOPS', why: "Music for Airports 2/1 practice: each sung chord tone on its own tape-like loop of a different length (7, 9, 11, 13 or 17 steps, the root on the shortest), sparse and slow, so the voices meet in combinations that take hours to repeat.",
    bpm: 66, eng: 1, snd: 2, shape: [4, 3, 7, 7], mono: false, octs: [0, 1], dir: 'loops', drift: 1, seed: 22, cx: 3, pat: 'straight', rate: 0, gate: 8, swing: 0, maj: 'LUSH', min: 'DEEP', poly: 0, chance: 0, ghost: 0, lv: 3, fx: [['verb', 42]]},
  {name: 'GROWING ORGAN', tech: 'ADDITIVE PROCESS', why: "Philip Glass's additive process: an electric-organ figure in steady eighths that grows one note at a time (1-2, 1-2-3, up to five) and shrinks back, each stage repeated eight times, as in his 1969 organ pieces Music in Fifths and Two Pages.",
    bpm: 120, eng: 1, snd: 5, shape: [5, 5, 5, 4], mono: false, octs: [0], dir: 'glass', drift: 3, seed: 1, cx: 4, pat: 'straight', rate: 1, gate: 2, swing: 0, maj: 'ROYAL ROAD', min: 'AEOLIAN', poly: 0, chance: 0, ghost: 0, lv: 4, fx: [['verb', 18]]},
  {name: 'CELL GARDEN', tech: 'REPEATED CELLS', why: "Terry Riley's In C (1964) practice: a chain of short cells on struck glass, each repeated nine times before the next, a second voice one cell behind on the other side, and the top chord tone pulsing on every beat like the piece's high-C pulse.",
    bpm: 116, eng: 1, snd: 1, shape: [5, 5, 5, 5], mono: false, octs: [1], dir: 'cells', drift: 3, seed: 1, cx: 4, pat: 'straight', rate: 1, gate: 3, swing: 0, maj: 'TURNAROUND', min: 'CADENCE', poly: 0, chance: 0, ghost: 0, lv: -2, fx: [['ping', 14], ['verb', 20]]},
  {name: 'SIX CORNERS', tech: 'EDGE-LENGTH NOTES', why: "After Kaitlyn Aurelia Smith's EUCLID, where notes sit on the corners of a shape and each edge is a length of time: six chord tones on an octahedron, and a walk that crosses every edge once and comes home, each note held as long as the road to the next. Long sea-glass tones at 84.",
    bpm: 84, eng: 1, snd: 1, shape: [5, 5, 5, 5], octs: [0, 1], dir: 'shapes', drift: 2, seed: 60, cx: 3, pat: 'straight', rate: 1, gate: 6, swing: 0, maj: 'LUSH', min: 'DEEP', poly: 0, chance: 0, ghost: 0, lv: 3, fx: [['verb', 32], ['delay', 10]]},
  {name: 'HAND OF GLASS', tech: 'VOICE-LED HAND', why: "Neo-Riemannian voice leading: three fingers on a seventh chord that only ever move to the nearest note, holding the notes two chords share, so the arpeggio never jumps. An Alberti figure from a pianist's left hand. DRIFT 3 moves one finger at a time; turn on AUTO and every chord change glides.",
    bpm: 88, eng: 1, snd: 4, shape: [5, 5, 5, 5], octs: [0, 1], dir: 'tonnetz', drift: 3, seed: 1, cx: 3, pat: 'straight', rate: 1, gate: 6, swing: 0, maj: 'LUSH', min: 'DEEP', poly: 0, chance: 0, ghost: 0, lv: 2, fx: [['verb', 24], ['ping', 10]]},
  {name: 'OZONE STRINGS', tech: 'STRING MACHINE', why: "Mid-1970s French synth strings: an ensemble string machine climbing and falling through the chord in half notes (ends repeated, so it lingers at each turn), a soft cascade of lower chord tones after each (RIPPLE), through a deep phaser as on Oxygène (1976).",
    bpm: 98, eng: 1, snd: 3, shape: [5, 3, 7, 7], mono: false, octs: [0, 1], dir: 'updownin', drift: 1, seed: 1, cx: 2, pat: 'straight', rate: 0, gate: 8, swing: 0, maj: 'ANTHEM', min: 'AEOLIAN', poly: 0, chance: 0, ghost: 7, lv: 2, fx: [['phase', 24], ['verb', 28]]},
  {name: 'SUNDAY TINES', tech: 'SWUNG RHODES ROLLS', why: "Neo-soul electric piano: chord tones rolled from the outside in and back out (CON DIVERGE) in 62%-swung sixteenths over a ii–V–I or a Dorian vamp, through a gentle phaser, the tine-piano-into-phase-shifter sound of late-1990s neo-soul.",
    bpm: 86, eng: 1, snd: 4, shape: [5, 5, 5, 5], mono: false, octs: [0, 1], dir: 'condiv', drift: 0, seed: 1, cx: 3, pat: 'swing', rate: 2, gate: 4, swing: 0, maj: 'TWO FIVE ONE', min: 'DORIAN', poly: 0, chance: 0, ghost: 0, lv: 2, fx: [['phase', 10], ['verb', 15]]},
  {name: 'FADED SNAPSHOT', tech: 'WORN TAPE PAD', why: "Boards of Canada-style nostalgia: an old-tape pad with wow and flutter, low-passed near 1.7 kHz around 80 BPM (after Attack Magazine's recreation), its figure three beats long so it lands differently each bar, lazily swung, with one tape drop-out and a note slipping now and then.",
    bpm: 82, eng: 1, snd: 7, shape: [5, 4, 5, 6], mono: false, octs: [0, 1], dir: 'updown', drift: 1, seed: 1, cx: 3, pat: 'straight', rate: 1, gate: 5, swing: 3, maj: 'CANON', min: 'EPIC', poly: 1, chance: 1, ghost: 0, lv: 2, fx: [['djf', -60], ['verb', 18]]},
  {name: 'CONCRETE MIST', tech: 'DUB TECHNO STAB', why: "Dub-techno chord stab: a minor-seventh chord struck on the last sixteenth before beats two and four, thrown into a quarter-note ping-pong echo and a closing low-pass filter, the mid-1990s Berlin dub-techno sound.",
    bpm: 122, eng: 1, snd: 0, shape: [4, 7, 0, 4], mono: false, octs: [0], dir: 'chord', drift: 0, seed: 1, cx: 1, pat: 'sync', rate: 1, gate: 1, swing: 0, maj: 'TWO FIVE ONE', min: 'DEEP', poly: 0, chance: 0, ghost: 0, lv: 4, fx: [['ping', 30], ['djf', -40]]},
  {name: 'SLOW MIRAGE', tech: 'SLOW PHASING', why: "Tape-loop phasing slowed to a breath: Reich's two-voice process (one copy starts half a figure away and slips a note further every eight rounds) on the airy MORNING FOG pad at half speed, with a tape-flange sweep and a glint two octaves up, so the resulting patterns surface as drifting harmony.",
    bpm: 72, eng: 1, snd: 6, shape: [5, 4, 5, 7], mono: false, octs: [0, 1], dir: 'phase', drift: 3, seed: 1, cx: 3, pat: 'straight', rate: 0, gate: 6, swing: 0, maj: 'ROYAL ROAD', min: 'RISE', poly: 0, chance: 0, ghost: 8, lv: -1, fx: [['verb', 35], ['flang', 10]]},
  {name: 'WOVEN AIR', tech: 'PERMUTATIONS', why: "After Caterina Barbieri's permutations of a few notes: five chord tones whose order changes by plain hunt, the change-ringing method, where neighbours swap in pairs and the order comes home after ten changes, read through a fixed score of gates that leaves gaps. MORNING FOG through ping-pong and a large room.",
    bpm: 112, eng: 1, snd: 6, shape: [5, 4, 5, 6], mono: false, octs: [0, 1], dir: 'permute', drift: 4, seed: 38, cx: 3, pat: 'straight', rate: 1, gate: 9, swing: 0, maj: 'SENSITIVE', min: 'NATURAL', poly: 0, chance: 0, ghost: 0, lv: -2, fx: [['ping', 20], ['verb', 35]]},
  {name: 'PEBBLE RAIN', tech: 'COIN TOSS MEMORY', why: "After Mutable Instruments' Marbles: for every note a coin chooses a low hand or a high hand, and the machine remembers every toss, so the tune it made comes round again. DRIFT 2 redraws one remembered toss now and then, the deja vu idea. Driftwood at 96.",
    bpm: 96, eng: 1, snd: 8, shape: [5, 5, 5, 5], octs: [0, 1], dir: 'dejavu', drift: 2, seed: 80, cx: 4, pat: 'straight', rate: 1, gate: 5, swing: 0, maj: 'CANON', min: 'AEOLIAN', poly: 0, chance: 0, ghost: 0, lv: 0, fx: [['verb', 22], ['ping', 12]]},
  // ───────── LEAD (engine 2) ─────────
  {name: 'STAR SERIES', tech: 'INFINITY SERIES', why: "Per Nørgård's infinity series (0, 1, -1, 2, 1, 0, -2, 3 …), the melody he built symphonies on: a tune made of itself, every fourth note singing the whole line again, slower. Each bar is the next bar of the series and DRIFT 3 walks on through it. Crystal bell through a delay.",
    bpm: 104, eng: 2, snd: 4, shape: [5, 5, 5, 5], octs: [0, 1], dir: 'infinity', drift: 3, seed: 65, cx: 4, pat: 'straight', rate: 1, gate: 4, swing: 0, maj: 'POP', min: 'EPIC', poly: 0, chance: 0, ghost: 0, lv: -1, fx: [['delay', 16], ['verb', 18]]},
  {name: 'COIN OP CHORDS', tech: 'CHIPTUNE CHORDS', why: "Chiptune fake chord: one square-wave channel cycling the chord tones in thirty-second notes so fast the ear hears the whole chord, with trills and octave flicks, a hint of bit-crush and a quieter copy a beat behind, the 8-bit console echo-channel trick.",
    bpm: 136, eng: 2, snd: 3, shape: [5, 6, 5, 3], mono: true, octs: [0], dir: 'up', drift: 0, seed: 1, cx: 8, pat: 'straight', rate: 2, gate: 5, swing: 0, maj: 'POP', min: 'EPIC', poly: 0, chance: 0, ghost: 0, lv: -2, fx: [['crush', 5], ['ping', 18]]},
  {name: 'VERSE MACHINE', tech: 'TRIG CONDITIONS', why: "Elektron's trig conditions: one bar of steps, each with a rule for when it plays (every time, the first of two, the third of four, only on the last pass as a fill, a steady fifty-fifty), so one bar becomes an eight-bar phrase with no randomness at all, the same song every time. DRIFT 2 swaps one rule now and then.",
    bpm: 120, eng: 2, snd: 0, shape: [5, 5, 5, 5], octs: [0, 1], dir: 'trigs', drift: 2, seed: 42, cx: 3, pat: 'straight', rate: 1, gate: 3, swing: 0, maj: 'TURNAROUND', min: 'CADENCE', poly: 0, chance: 0, ghost: 0, lv: 2, fx: [['delay', 14]]},
  {name: 'LAMPLIGHTER', tech: 'SUMMED LAMPS', why: "After the Klee sequencer: a ring of sixteen lamps with a few lit, marching round. Each lit lamp adds its knob to the note and a second row adds a harmony on top, so moving one knob moves every note that lamp lights: a motif shifting, never a wrong note. Sepia piano at 108.",
    bpm: 108, eng: 2, snd: 1, shape: [5, 5, 5, 5], octs: [0, 1], dir: 'lights', drift: 2, seed: 4, cx: 3, pat: 'straight', rate: 1, gate: 5, swing: 0, maj: 'DOO-WOP', min: 'AEOLIAN', poly: 0, chance: 0, ghost: 0, lv: -2, fx: [['verb', 18]]},
  {name: 'CITY BLOCKS', tech: 'TWO-CLOCK WALK', why: "After Make Noise's René: sixteen notes on a four-by-four map walked by two clocks, one across every step and one down every fifth, so sixteen notes make a walk twenty steps long that slides against the bar. Two doors are shut. DRIFT 3 changes one cell, one door or one clock at a time.",
    bpm: 116, eng: 2, snd: 3, shape: [5, 5, 5, 5], octs: [0, 1], dir: 'grid', drift: 3, seed: 6, cx: 3, pat: 'straight', rate: 1, gate: 4, swing: 0, maj: 'ANTHEM', min: 'DRAMA', poly: 0, chance: 0, ghost: 0, lv: 1, fx: [['ping', 16]]},
  {name: 'STREET CANON', tech: 'AUGMENTED CANON', why: "The old counterpoint tricks, as Fugue Machine plays them: one short subject read by two players at once, one at full speed and one at half speed, upside down and a step higher, so the line answers itself. DRIFT 2 changes the second player: where it starts, which way it reads, how fast.",
    bpm: 96, eng: 2, snd: 7, shape: [5, 5, 5, 5], octs: [0, 1], dir: 'fugue', drift: 2, seed: 1, cx: 3, pat: 'straight', rate: 0, gate: 5, swing: 0, maj: 'CANON', min: 'EPIC', poly: 0, chance: 0, ghost: 0, lv: -1, fx: [['verb', 22]]},
  {name: 'SLIPPING HANDS', tech: 'PIANO PHASING', why: "Steve Reich's Piano Phase (1967) on a soft felt piano: one twelve-note figure in two voices, the second a note ahead and slipping one more every seven rounds until they line up again, the overlaps making 'resulting patterns' nobody plays.",
    bpm: 112, eng: 2, snd: 1, shape: [5, 5, 5, 5], mono: false, octs: [0, 1], dir: 'phase', drift: 4, seed: 1, cx: 5, pat: 'straight', rate: 1, gate: 5, swing: 0, maj: 'TWO FIVE ONE', min: 'DORIAN', poly: 0, chance: 0, ghost: 0, lv: -4, fx: [['verb', 12]]},
  {name: 'CANDLE VOICES', tech: 'STACKED VOICES', why: "Stacked-voice harmony of 2010s indie electronica: one sung vowel line falling and rising in slow legato quarter notes, every note doubled by two chord tones stacked above it (ghost CHOIR), in a long reverb with a half-note echo.",
    bpm: 74, eng: 2, snd: 2, shape: [4, 3, 6, 6], mono: true, octs: [0], dir: 'downup', drift: 1, seed: 1, cx: 3, pat: 'straight', rate: 0, gate: 10, swing: 0, maj: 'ANTHEM', min: 'CADENCE', poly: 0, chance: 0, ghost: 9, lv: -1, fx: [['verb', 35], ['delay', 18]]},
  {name: 'MERCURY THREAD', tech: 'SHIFT REGISTER', why: "Music Thing's Turing Machine, the real one: a sixteen-bit loop where each step the bit leaving comes back in. LOCKED, the phrase repeats exactly; at DRIFT 3 a bit is flipped now and then and the flip ripples through a few neighbouring notes as it travels, so the motif shifts instead of a wrong note landing. Mobius through a delay.",
    bpm: 108, eng: 2, snd: 8, shape: [5, 5, 5, 6], mono: true, octs: [0, 1], dir: 'turing', drift: 3, seed: 32, cx: 3, pat: 'straight', rate: 1, gate: 7, swing: 0, maj: 'TURNAROUND', min: 'DRAMA', poly: 3, chance: 0, ghost: 0, lv: 3, fx: [['delay', 18], ['verb', 20]]},
  {name: 'QUIET RULE', tech: 'RULE 110', why: "Wolfram's rule 110: a row of sixteen lights that switches itself by one simple rule, each light looking at its neighbours. Every run of lit lights is a rising arpeggio, and DRIFT 2 lets the row grow toward its next generation a few lights at a time. The melody of a rule, learnable by ear.",
    bpm: 116, eng: 2, snd: 5, shape: [5, 5, 5, 5], octs: [0, 1], dir: 'rule', drift: 2, seed: 20, cx: 3, pat: 'straight', rate: 1, gate: 4, swing: 0, maj: 'POP', min: 'NATURAL', poly: 0, chance: 0, ghost: 0, lv: 2, fx: [['ping', 14], ['verb', 12]]},
  {name: 'ROOFTOP PIANO', tech: 'HOUSE STABS 3-3-2', why: "Early-1990s house piano: bright, short chord stabs on the 3-3-2 tresillo twice a bar with a light 54% swing, the riff shape that carried Italo house and garage-house records.",
    bpm: 124, eng: 2, snd: 5, shape: [6, 7, 5, 4], mono: false, octs: [0], dir: 'chord', drift: 0, seed: 1, cx: 3, pat: 'dotted', rate: 1, gate: 3, swing: 2, maj: 'SENSITIVE', min: 'EPIC', poly: 0, chance: 0, ghost: 0, lv: 1, fx: [['verb', 18]]},
  {name: 'RUBBER MOON', tech: 'BOUNCING BALL', why: "A ball dropped on the beat (the OP-1's Tombola and Bitwig's Dribble play with the same physics) lands on steps 0, 8, 12, 14 and 15, closer together and softer each time, stepping down the chord, while a second ball rises from below. DRIFT 2 changes one ball's height or bounce.",
    bpm: 108, eng: 2, snd: 6, shape: [5, 5, 5, 5], octs: [0, 1], dir: 'bounce', drift: 2, seed: 39, cx: 3, pat: 'straight', rate: 1, gate: 5, swing: 0, maj: 'POP', min: 'EPIC', poly: 0, chance: 0, ghost: 0, lv: 5, fx: [['delay', 20], ['verb', 16]]}
];
/* a FACTORY preset, exactly (keepTempo: a roll keeps your tempo; a preset loaded by hand later brings its own) */
const lvTxt = v => (v > 0 ? '+' : '') + v + ' DB';
function applyFactory(f) { S.src = 0; S.lab = -1; S.presetName = f.name; setBpm(f.bpm); S.level = f.lv || 0; au.setLevel(S.level);   // its own tempo (Build 58)
  const ps = T.progsFor(S.mode), nm = S.mode ? f.min : f.maj,   /* (your key and scale stay: the preset names a progression for each) */ pi = ps.findIndex(p => p.name === nm); stashOwn(); S.progIdx = pi >= 0 ? pi : 0; applyProg();
  S.engine = f.eng; S.sound[S.engine] = f.snd; S.shape[S.engine][S.sound[S.engine]] = (f.shape || [5, 5, 5, 5]).slice(); S.cx = f.cx; S.rate = f.rate; S.gate = f.gate; S.swing = f.swing || 0;
  S.dir = Math.max(0, R.DIRECTIONS.findIndex(d => d.id === f.dir)); S.pattern = Math.max(0, R.PATTERNS.findIndex(p => p.id === f.pat));
  S.drift = f.drift || 0; S.machSeed = f.seed || 1; mst.key = ''; S.poly = f.poly || 0; S.chance = f.chance || 0; S.ghost = f.ghost || 0;
  if (f.mono !== undefined) S.mono[f.eng][f.snd] = f.mono ? 1 : 0;   // (Build 56) its voice and its keyboards, as designed
  if (f.octs) { S.octs = [0, 1, 2].map(q => f.octs[q] === undefined ? null : f.octs[q]); S.octSel = 0; S.octMem = [0, 1, 2].map(q => f.octs[q] === undefined ? f.octs[0] + q : f.octs[q]) } else loadRange(); soundSwitch();
  for (const r in AU.RACKS) { S.swirl[r] = false; AU.RACKS[r].fx.forEach(x => { if (au.wets[x.id] !== 0) au.setWet(x.id, 0) }) }   // what was on rings out
  for (const [id, v] of f.fx) { au.setWet(id, v); const r = Object.keys(AU.RACKS).find(k => AU.RACKS[k].fx.some(x => x.id === id)); S.rackSel[r] = AU.RACKS[r].fx.findIndex(x => x.id === id) }
  S.auto = false; S.slot = 0 }   // ONE chord (Zac 12-16: "dont AUTOMATICALLY do chord progressions unless people choose that"); AUTO is yours to turn on
/* SUMMON (the randomizer): a FACTORY preset that suits your tempo (within 12% of its range, or of half or double it — drum and bass lives at 86 as well
   as 172; if nothing fits, the three nearest), never the one before, the machine scenes twice as likely. No glitch, no name: the new world arrives */
function roll(rnd, force) { rnd = rnd || Math.random; try { if (S.screen === 'play' || S.screen === 'menu') S.undo = capture() } catch (e) {}   // (Build 62) a roll can be taken back: PRESETS › X UNDO
  const order = FACTORY.map((f, i) => [0, i]).filter(([, i]) => i !== lastRecipe);   // (Build 58) any preset but the one before; it brings its own tempo
  const fit = order.filter(([d]) => d <= .12), cand = (fit.length ? fit : order.slice(0, 3)).map(([, i]) => i), bag = cand.flatMap(i => FACTORY[i].scene ? [i, i] : [i]);
  const fi = force != null ? force : bag[Math.floor(rnd() * bag.length)]; lastRecipe = fi; applyFactory(FACTORY[fi]);
  A.log && A.log('roll', {preset: FACTORY[fi].name, bpm: S.bpm, engine: S.engine, sound: S.sound[S.engine]});
  if (!S.playing) preview(); saveSettings();
  return {recipe: FACTORY[fi].name, engine: S.engine, sound: S.sound[S.engine], cx: S.cx, bpm: S.bpm, prog: S.progIdx, fx: FACTORY[fi].fx.map(([id]) => [id, au.wets[id]])} }
function enterPlay() { stopTitleSound(.6); au.unlock(); au.playSfx('click'); au.playSfx('ko_chime'); S.screen = 'play'; glitch(.9) }
function toast(s) { S.toast = s; S.toastUntil = nowS() + 1.4 }
function glitch(len) { S.glitchT0 = nowS(); S.glitchLen = len }
const fxOf = r => AU.RACKS[r].fx[S.rackSel[r]];
const keyCtx = () => ({key: S.key, mode: S.mode});   // the key every chord is spelled in (D♯m in B major, G♭ in D♭ major)
const chordName = i => i == null && notesOn() ? 'CUSTOM' : T.nameChord(S.slots[i == null ? S.slot : i], keyCtx()).name;
const tierOf = cx => cx <= 3 ? 0 : cx <= 6 ? 1 : 2;

/* ───────── sequencer: one clock drives sound, MIDI-ready events, and the picture ───────── */
/* DRUMS (Zac 12-16): eleven beats to play against (ABSTRACT + CINEMATIC added 12-15), each at three levels — SIMPLE, LAYERED, FULL — where every level keeps what the one before it
   plays and adds to it. Plain sixteenth-note grids of well-worn rhythms, played by five drum voices made in the sound engine (no samples):
   k kick · s snare · g ghost snare (quiet) · h closed hat · o open hat · y ride */
const DRUM_KEYS = 'ksghoytwfuvjrc', E8 = [0, 2, 4, 6, 8, 10, 12, 14], OFFS = [2, 6, 10, 14], FLOOR = [0, 4, 8, 12];
const beat = (name, ...parts) => { const soft = typeof parts[0] === 'string' ? parts.shift() === 'soft' : false; const lv = [], first = {}; let acc = {}; parts.forEach((part, pi) => { const cur = {}; for (const key of DRUM_KEYS) { cur[key] = [...new Set([...(acc[key] || []), ...(part[key] || [])])].sort((a, b) => a - b); for (const q of part[key] || []) { first[key] = first[key] || {}; if (first[key][q] === undefined) first[key][q] = pi } } lv.push(cur); acc = cur }); return {name, lv, soft, first} };   // first: the level each hit comes in at (Build 56: the later kicks play softer)
/* (Build 55) TRUE TO FORM, audited beat by beat against genre sources: GARAGE's second kick on the 'and' of 3 (2-step) with shuffled hats ·
   MINIMAL's snare on 2 and 4 · HOUSE's open hat on every off-beat · DNB's FULL ride on the off-beats. The other eight already matched. */
const BEATS = [{name: 'OFF', lv: []},
  /* HOUSE: kick on every beat, clap on 2 and 4, then the OPEN hat on every off-beat (the house sound), then closed hats on the beat, the ride,
     and a quiet snare just before the bar line */
  beat('HOUSE',     {k: FLOOR, c: [4, 12]},            {o: OFFS},                     {h: FLOOR, y: E8, g: [15]}),
  /* GARAGE (2-step): the kick skips beat 3 and lands on the "and" of 3 (step 10, not 9) · open hats on the off-beats from the start · closed hats
     on the "a" of every beat, where the swing lives · quiet snares on the "a" of 2 and the "e" of 3 · then the double kick */
  beat('GARAGE',    {k: [0, 10], s: [4, 12], o: OFFS}, {h: [3, 7, 11, 15], g: [7, 9]}, {k: [2]}),
  /* DNB (two-step): the ride on the off-beats, where it rides over the snares instead of doubling them */
  beat('DNB',       {k: [0, 10], s: [4, 12]},          {h: E8, g: [7, 9]},            {k: [2], g: [15], y: OFFS}),
  beat('HALF TIME', {k: [0], s: [8]},                  {h: E8, k: [11]},              {h: [13, 15], g: [6, 14], o: [4], k: [7]}),
  beat('TECHNO',    {k: FLOOR},                        {h: OFFS},                     {c: [4, 12], y: E8}),
  /* MINIMAL: a hat on every off-beat from the start, the clap on 2 AND 4 (it was on 4 alone), then ghost snares in the gaps
     between the kicks */
  beat('MINIMAL',   {k: FLOOR, h: OFFS},               {c: [4, 12]},                  {g: [7, 15]}),
  beat('JUNGLE',    {k: [0, 2, 10], s: [4, 12]},       {h: E8, g: [7, 9]},            {s: [14], k: [11], g: [13, 15], o: [6], h: [3, 11]}),
  beat('BOOM BAP',  {k: [0, 7, 8], s: [4, 12]},        {h: E8, g: [15]},              {k: [10], o: [14], g: [9]}),
  beat('HIP HOP',   {k: [0, 6, 10], s: [4, 12]},       {h: E8},                       {h: [13, 15], k: [3], g: [11], o: [14]}),
  /* 2.23 (Zac 12-15: "an abstract and ambient drum ... cinematic, kinda DNTEL inspired"): t TICK · w SWELL (rises over a beat) · f FELT KICK */
  /* the SOFT KIT beats (2.25): every hit eased in, rounded and darker. u v j = low, mid, high TOM · r = REVERSE (rises over the two steps before it)
     2.26 (Zac 12-15: "no lil electronic pitched wood blocks ... DRUM KIT"): these three are a drum kit and nothing else — kick, brushed snare,
     ghost notes, hats, an open hat, toms — and less is more */
  beat('ABSTRACT',  'soft', {f: [0, 10], s: [8]},              {h: [2, 6, 10, 14], g: [15]}, {g: [5, 13], o: [6], f: [7]}),
  beat('CINEMATIC', 'soft', {f: [0, 3], s: [8]},               {u: [10], v: [14], h: [4, 12]}, {u: [11], g: [7, 15], o: [4]}),
  beat('DRIFT',     'soft', {f: [0, 9], h: [4, 12]},           {s: [8], h: [2, 6, 10, 14]}, {g: [5, 14], o: [14], v: [11]})];
/* (Build 56, Zac 12-17) HOUSE, TECHNO and MINIMAL clap on 2 and 4 (a real clap now, not the snare) · the beats that SWING swing whatever the groove: GARAGE
   at 62% (the 2-step shuffle), BOOM BAP at 58% (the MPC swing), HIP HOP at 54% — the arp swings with them, on the one shared grid, unless you set
   SWING yourself · a kick that comes in at LAYERED plays at 86%, at FULL at 72% (the extra kicks a drummer plays lighter) */
const BEAT_SWING = {GARAGE: .62, 'BOOM BAP': .58, 'HIP HOP': .54}; BEATS.forEach(b => { b.sw = BEAT_SWING[b.name] || 0 });
const KICK_V = [1, .86, .72], kickVel = q => { const b = BEATS[S.drums], f = b && b.first && b.first.k; return KICK_V[(f && f[q]) || 0] };
const LEVELS = ['SIMPLE', 'LAYERED', 'FULL'];
const barsOf = i => Math.max(1, Math.min(8, (S.cbars && S.cbars[i]) || S.prog || 1)), cbFill = () => { S.cbars = S.slots.map((_, i) => barsOf(i)) };   // (Build 54) a chord's own BARS PER CHORD (none set = the progression's); chordBars: bars played on the chord that is on
let drumT = 0, drumNo = 0, barNo = 0, heardBars = 0, seenBar = 0, chordBars = 0;   // heardBars: the bar lines heard since SELECT (the corner's BAR reading)
/* ONE GRID FOR EVERYTHING (2.45, Zac 12-16: "drums … out of sync with the synth. make sure everything … runs on a shared clock. no ability to be
   out of rhythm anywhere"). The master clock ticks in the GROOVE'S OWN STEPS — sixteenths, or triplet eighths on TRIPLET — and its bar is the
   groove's bar (14 steps on ODD METER's 7/8). The drums' sixteen-step beats are laid onto that grid: on TRIPLET a beat's first three sixteenths
   land on its three triplets (its fourth rests); on ODD METER the bar plays its first fourteen and starts again on the arp's bar line. Swing is ONE
   amount for both, pushed onto the same odd ticks at every RATE (none on triplets: they are swung already). They used to keep their own straight
   sixteenths: against TRIPLET and ODD METER they drifted apart every bar. */
const tickSec = grid => 60 / S.bpm / (grid === 12 ? 3 : 4) / au.tapeSpeed();
const swingNow = (L, grid) => grid === 12 ? .5 : (S.swing ? R.SWINGS[S.swing] : Math.max(L.swing || .5, (S.drums && BEATS[S.drums].sw) || 0));   // (Build 56) a beat that swings swings the grid
function swingAt(pos, sw, tick) { if (sw <= .5) return 0; const amt = (sw - .5) * 2 * tick, n = Math.floor(pos + 1e-9), f = pos - n, o = k => k % 2 ? amt : 0; return f > 1e-6 ? o(n) * (1 - f) + o(n + 1) * f : o(n) }
const drumStep = (grid, q) => grid === 12 ? 4 * Math.floor(q / 3) + q % 3 : q;   // a tick of the grid → the step of the sixteen-step beat played on it
let clockTick = 0, clockGrid = 16;
let stepNo = 0, nextT = 0, clockKey = ''; const picker = new R.Picker(); const events = []; const barTimes = []; const stepLog = [];
const SHIFT = [-12, 0, 12];   // bass sits an octave down, lead an octave up
/* NOTES (2.39, Zac 12-16: "a CUSTOM ARP ... just a keyboard. you just click A on all the notes you want it to cycle through" · "no progression for
   a custom arp" · "you would either have CHORDS or NOTES selected"): the arp plays ONE source. NOTES = only the notes you lit, no progression;
   CHORDS = the chords. Whichever page you changed last is the one you hear, and both are kept. */
const notesOn = () => S.src === 1 && S.notes.length > 0;
/* (Build 48) NOTES lights its keys from middle C; the arp plays them an octave down, where a progression's chords sit (roots G2–F♯3) — so a RANGE
   means the same register whichever source plays */
const chordNow = () => notesOn() ? S.notes.slice().sort((a, b) => a - b).map(n => n - 12) : (S.slots[S.slot] || S.slots[0] || []);   // (never nothing: a slot out of range falls back to the first chord)
function pool() { return octPool(chordNow(), SHIFT[S.engine]) }
const regAdd = () => SHIFT[S.engine] + 12 * Math.min(...S.octs.filter(o => o !== null));   // where a preview plays: the engine's shift and the lowest keyboard on
/* RECOMMENDED RANGE (Zac 12-16: "all lab presets should be loaded with their recommended RANGE. that goes for all synths in the game … every bass
   engine needs to load as bass. every pad should load in an acceptable range, same with leads"): each sound's own keyboards, loaded whenever the
   sound is chosen — by hand, by engine, from the LAB, by the randomizer, by RESET (a save keeps the range it was saved with). With the engine's
   shift: BASS 1 octave at 0 ≈ G1–A♭3 · BEDS at 0 ≈ G2–A♭4, at +1 ≈ G3–A♭5 · LEAD at 0 ≈ G3–A♭5, 2 octaves up to A♭6 */
const REC_RANGE = [[[0], [0], [0], [0], [0], [0], [0], [0], [0], [0], [0], [0], [0]],   // every bass: one octave at 0
  [[0, 1], [1], [0, 1], [0, 1], [0, 1], [0], [0, 1], [0, 1], [1], [0, 1], [0, 1], [0, 1], [0, 1]],      // TIDAL PAD · SEA GLASS · CHOIR HAZE · NORTHERN LIGHTS · RAIN KEYS · WIND ORGAN · MORNING FOG · FIREFLIES · DRIFTWOOD · MOSS · AMBER · CANOPY · UNDERTOW
  [[0, 1], [0, 1], [0], [0], [0, 1], [0], [0], [0], [0], [0, 1], [0], [0, 1], [0]]];             // WINGBEAT · SEPIA PIANO · PRISM · SQUARE ROOT · CRYSTAL BELL · KALEIDOSCOPE · CIRCLE · SPIRAL · MOBIUS · HELIX · VERTEX · SPHERE · TORUS
const recRange = () => { const L = labNow(); if (L && L.rng) { const o = labTweak(L).oct; return L.rng.map(v => v + o) } return REC_RANGE[S.engine][S.sound[S.engine]] || [0] };   // (a LAB patch: its range, moved by the octave tested on it)
/* A NEW SOUND AT ONCE (Build 49, Zac 12-16: "when i click between sounds on instruments or lab - make the change instant, no hangover"): the old
   sound's notes fade in ~12 ms; the steps already handed to the sound engine but not yet heard are taken back and played again with the new sound
   (the drums run on untouched) */
function soundSwitch() { if (!au.ready()) return; const now = au.now() - .002; S.switchAt = now; au.cutSynth(); if (!S.playing) return;   // (switchAt: the exact moment it switched — the checks measure from it)
  const i = stepLog.findIndex(e => e.t > now && e.nt !== undefined); if (i < 0) return; const e = stepLog[i];
  nextT = e.nt; stepNo = e.n; picker.i = e.pi; picker.walk = e.pw; picker.seed = e.ps; barNo = e.bar; chordBars = e.cb || 0; S.slot = clamp(e.slot, 0, S.slots.length - 1); stepLog.length = i;   // (the chords may have changed since: the slot is clamped)
  for (let k = events.length - 1; k >= 0; k--) if (events[k].t > now) events.splice(k, 1);
  for (let k = barTimes.length - 1; k >= 0; k--) if (barTimes[k] > now) barTimes.splice(k, 1);
  queueMicrotask(() => { try { if (S.playing) schedule() } catch (e) {} }) }   // (Build 51) the new sound's notes go out the moment this press is done — never a scheduler tick later, when a step due in the next few ms would already be past (and skipped)
function loadRange() { const r = recRange(); S.octs = [0, 1, 2].map(k => r[k] === undefined ? null : r[k]); S.octSel = 0; S.octMem = [0, 1, 2].map(k => r[k] === undefined ? r[0] + k : r[k]) }
const shapeNow = () => S.shape[S.engine][S.sound[S.engine]];
/* one step of the arp, in seconds: the tempo, the groove's grid (16ths, or 8th-note triplets), and the RATE setting */
function stepSeconds(grid, nominal) { return 60 / S.bpm / (grid === 12 ? 3 : 4) * R.RATES[S.rate].mul / (nominal ? 1 : au.tapeSpeed()) }   // TAPE STOP slows the clock itself (EXPORT renders at the real tempo)
/* where a note sits between the speakers: bass dead centre; pads alternate left and right; leads fan out low to high;
   the extra rhythm lanes answer from the far sides */
function panFor(lane, idx, n) { if (S.engine === 0) return 0; if (lane) return lane === 1 ? -.6 : .6;
  return S.engine === 1 ? (idx % 2 ? .5 : -.5) : (n > 1 ? (idx / (n - 1) - .5) * .8 : 0) }
/* one step of the pattern: which notes sound, how hard and for how long. The live sequencer and the EXPORT render both call this, so an exported
   loop is note for note what you hear. */
/* CHANCE (Build 50): a hit may rest, or ratchet into 2–4 quick strikes — decided by a steady number per step (the same step always decides the same
   way, so a loop you like comes round again), and the lane's first step never rests (the figure keeps its anchor).
   GHOSTS (Build 50): quieter echoes INSIDE the chord, so they can never clash — ECHO: the note an octave up, two steps later · CANON: two chord tones
   up, three steps later · HALO: both, and one more a chord tone up five steps later; on the other side of the stereo field, and never choking MONO */
/* (Build 60) the game's dice: an INTEGER hash (Math.sin may differ in its last digits between the iPhone's and the Nova's engines, and the old
   hash magnified that), so a pattern number plays exactly the same on every device */
const hashI = (a, b, c) => { let h = Math.imul(a | 0, 0x9E3779B1) ^ Math.imul((b | 0) + 0x632BE5AB, 0x85EBCA77) ^ Math.imul((c | 0) + 0x1B873593, 0xC2B2AE3D);
  h = Math.imul(h ^ (h >>> 16), 0x7FEB352D); h = Math.imul(h ^ (h >>> 15), 0x846CA68B); h ^= h >>> 16; return (h >>> 0) / 4294967296 };
const hashU = k => hashI(Math.round(k * 4096), 7, 0);
/* THE MACHINES (Build 51): three sequencer brains in the DIRECTION list — each plays your chords its own way, on the groove's hits, and each answers
   one big knob, DRIFT: 0 = LOCKED (the loop comes round exactly), up = it leaks and evolves, one small change at a time (the Turing Machine and
   Marbles idea: a loop you can lock, that slowly slips).
   TURING — a loop of notes as long as the figure; each pass a step may be nudged to a nearby chord tone; its lowest values rest.
   BERLIN — octave-pumping rows (root · octave · fifth · third) that move with every chord, accents on the strong steps, a filter tide over 16 bars;
            DRIFT switches steps between play / rest / accent (the Tangerine Dream · Klaus Schulze sequencer practice).
   PHASE  — one twelve-note figure in two voices, left and right; the second moves a note ahead every few rounds until they meet again (Reich).
   Plain directions take DRIFT too: their figure slowly morphs, one step a chord tone up or down, now and then. */
/* SIX MORE (Build 54, Zac 12-16: "these are big - we need like 6 more like this"):
   ACID   — the TB-303 way: sixteen steps of root, octave and fifth with accents (they open the tone), slides (the note holds into the next, so a MONO
            sound glides) and rests; DRIFT re-rolls one step at a time.
   EUCLID — Euclidean rhythm (Toussaint; the Bjorklund spread modular players love): k hits spread as evenly as possible over the figure — tresillo,
            cinquillo and the bell patterns of West Africa fall out of it — each hit the next chord tone but one; DRIFT rotates it or adds / drops a hit.
   GLASS  — Philip Glass's additive process: the figure grows a note at a time, 1-2, 1-2-3, 1-2-3-4 … then shrinks back; DRIFT = how soon it moves
            on (0 holds where it is).
   CELLS  — the practice of Terry Riley's In C: a chain of short cells, each played over and over before the next; a second voice, on the other side,
            stays one cell behind; DRIFT = how soon a cell gives way (0 holds).
   LOOPS  — Brian Eno's tape-loop system (Music for Airports): every chord tone on its own loop — 7, 9, 11, 13, 17 steps — so they meet in ever new
            groupings and only line up again after a very long time; DRIFT slowly stretches one loop.
   CLIMB  — the accumulator (Berlin school, the Metropolix's ACCUM): the figure starts one chord tone higher every pass, then folds home; DRIFT =
            how far it climbs (0 stays put). */
/* ═══ THE MACHINES, ENGINE 2 (Build 60; the 12-17 research "Generative sequencer machines for ARPCADE") ═══
   Every machine is a small clocked state machine: init() sets it up from its PATTERN number, tick() clocks it one step — EVERY step of the figure,
   heard or not, so a register keeps time with the bar (DRIFT's changes happen here too) — and out() says what that step plays. advance() keeps the
   clock honest: a step played again (a new sound mid-bar) starts over from the last bar line's copy, so the same step always plays the same note.
   DRIFT means the same on every machine (driftP): the expected changes per pass — 1 ≈ one every ten passes, 3 ≈ one every five, 5 ≈ one every two or
   three, 10 = two a pass — and at DRIFT 3 or less about half the changes put back something the loop had at the start (HOME PULL: the loop orbits
   its own identity instead of wandering off; Chris Franke would drop a note and later bring it back). DRIFT 0 = LOCKED: the loop comes round exactly.
   The names are ours; the ideas are the craft of the people who came before (Music Thing's Turing Machine, the Moog 960, Intellijel's Metropolix,
   Mutable's Marbles, Elektron's trig conditions, Moroder, René, Klee, Fugue Machine, Nørgård, Wolfram, Kaitlyn Aurelia Smith, Rob Hordijk). */
const MM = {}, MACH = new Proxy({}, {get: (o, k) => MM[k] ? 1 : undefined, has: (o, k) => k in MM});
const deep = o => JSON.parse(JSON.stringify(o));
const driftP = d => d <= 0 ? 0 : .1 * Math.pow(20, (d - 1) / 9);
const coin = (t, salt) => hashI(t, salt, S.machSeed);
const nChg = (d, t, salt) => { const p = driftP(d), w = Math.floor(p); return d > 0 ? w + (coin(t, salt) < p - w ? 1 : 0) : 0 };
const homeChance = d => d > 0 && d <= 3 ? .5 - .03 * d : 0;
/* HOME PULL: put back one element that differs from the loop's starting copy (false if nothing differs) */
function homeBack(a, h, t) { const diff = []; for (let i = 0; i < a.length; i++) if (JSON.stringify(a[i]) !== JSON.stringify(h[i])) diff.push(i); if (!diff.length) return false;
  const i = diff[Math.floor(coin(t, 991) * diff.length)]; a[i] = deep(h[i]); return true }
const pcOf = m => ((m % 12) + 12) % 12;
/* the chord's ladder: chord tone j, climbing on through the chord's own notes above the top of the pool (and below its bottom) — so a climb never
   drops back an octave halfway up (the old wrap bug the research found) */
function ladder(P, j) { const n = P.length; if (!n) return 60; if (j >= 0 && j < n) return P[j]; const pc = new Set(P.map(pcOf)), s = j < 0 ? -1 : 1; let m = j < 0 ? P[0] : P[n - 1], k = j < 0 ? -j : j - n + 1;
  for (let g = 0; k > 0 && g < 400; g++) { m += s; if (pc.has(pcOf(m))) k-- } return fold(m) }
const at = (P, j) => { const n = P.length; if (n < 2) return P[0]; const p = 2 * (n - 1), k = ((j % p) + p) % p; return P[k < n ? k : p - k] };   // a walking line bounces off both ends of the pool
const lowOf = (P, span) => S.engine === 0 ? 0 : Math.max(0, Math.floor((P.length - Math.min(P.length, span)) / 2));   // where a machine's handful of chord tones starts: the bottom for a BASS, the middle otherwise
const bassFloor = m => m < 28 ? m + 12 : m;   // nothing under E1: below it a bass is felt, not heard
const evenHits = (len, k, rot) => Array.from({length: len}, (_, p) => { const q = (p + rot) % len; return q === 0 || Math.floor(q * k / len) !== Math.floor((q - 1) * k / len) ? 1 : 0 });   // k hits spread evenly (the Euclidean spread)
const popc = x => { let c = 0; while (x) { c += x & 1; x >>>= 1 } return c }, rev8 = v => { let o = 0; for (let i = 0; i < 8; i++) o |= ((v >> i) & 1) << (7 - i); return o };
/* the clock: every step up to n, once. A new run (PLAY, an EXPORT) carries on from where the machine is; a step played again goes back to the bar line */
function advance(st, n, L, tick) { const keep = () => { st.sn = [[n, JSON.stringify(st.r)]]; st.clk = n - 1 };
  if (st.clk === undefined || !st.sn || n - st.clk > 2048) keep();
  else if (n <= st.clk) { const s = st.sn.filter(x => x[0] <= n).pop(); if (s) { st.r = JSON.parse(s[1]); st.clk = s[0] - 1; st.sn = st.sn.filter(x => x[0] <= s[0]) } else keep() }   // (the copies of the last two bar lines: a step played again goes back to one)
  while (st.clk < n) { const t = ++st.clk, last = st.sn[st.sn.length - 1]; if (t % L === 0 && (!last || last[0] !== t)) { st.sn.push([t, JSON.stringify(st.r)]); if (st.sn.length > 2) st.sn.shift() } tick(st.r, t) } }
const mst = {key: ''};   // the running machine's memory (plain numbers and arrays only: an EXPORT and a USER save copy it as JSON)
function machState(id, L) { L = L || 16; const key = id + ':' + S.machSeed + ':' + L;
  if (mst.key !== key) { for (const k in mst) delete mst[k]; mst.key = key; mst.r = {}; MM[id].init(mst.r, S.machSeed, L) } return mst }
const machOwn = (id, L) => { const M = MM[id]; if (!M) return false; return typeof M.own === 'function' ? !!M.own(machState(id, L).r) : !!M.own };   // makes its own rhythm: plays every step, chooses its own rests
function machStep(id, n, pos, P, L, heard, heardAt) { const M = MM[id]; if (!M || !P.length) return null; const st = machState(id, L), d = S.drift || 0;
  advance(st, n, L, (r, t) => M.tick(r, t, L, d, heardAt ? heardAt(t) : true, P));
  if (heard === false) return null; const o = M.out(st.r, n, pos, P, L, d); if (!o) return null;
  o.idx = clamp(o.idx === undefined ? P.indexOf(o.notes[0]) : o.idx, 0, P.length - 1); if (o.second !== undefined && o.notes.includes(o.second)) o.second = undefined; return o }

/* TURING — the true Turing Machine: a 16-bit loop as long as the figure; each step the bit leaving the loop comes back in. LOCKED it comes back as
   it was; DRIFT now and then flips it, and one flip ripples through a few neighbouring notes as it travels (a motif shifting, not a wrong note).
   Eight bits make the note (3, 4, 5 or 7 chord tones, contour kept), one bit the accent, three the brightness. Pattern numbers also bring PULSES
   (the rhythm comes from the same bits, so rhythm and melody move together) and DOUBLE LOCK (the phrase, then its upside-down answer). */
const TM_MASKS = [2, 4, 16, 128, 6, 20, 144, 150];
const subPer = (x, len) => { for (let p = 1; p < len; p++) if (len % p === 0) { let ok = true; for (let i = p; i < len && ok; i++) if (((x >> i) & 1) !== ((x >> (i - p)) & 1)) ok = false; if (ok) return true } return false };
MM.turing = {own: r => r.v === 1,
  init(r, sd, L) { const v = sd % 8 < 5 ? 0 : sd % 8 < 7 ? 1 : 2, len = v === 2 ? Math.max(2, Math.min(8, L >> 1)) : Math.max(2, Math.min(16, L)), mask = len >= 16 ? 0xFFFF : (1 << len) - 1;
    let reg = 0; for (let k = 0; k < 500; k++) { reg = Math.floor(hashI(sd, 1000 + k, 3) * 65536); const b = popc(reg & mask); if (b >= .35 * len && b <= .65 * len && !subPer(reg & mask, len)) break }
    Object.assign(r, {reg, len, v, dn: sd % 2, want: [3, 4, 5, 7][(sd >> 1) % 4], gm: TM_MASKS[(sd >> 3) % 8], home: reg & mask, ph: 0}) },
  tick(r, t, L, d) { const len = r.len; let b = (r.reg >> (len - 1)) & 1;
    if (r.v === 2) { if (!(d && coin(t, 9) < driftP(d) / len)) b ^= 1 }   // DOUBLE LOCK: always flipped (with DRIFT, now and then not)
    else if (d && coin(t, 2) < Math.min(.5, driftP(d) / len)) b = coin(t, 3) < homeChance(d) ? (r.home >> ((len - 1 - r.ph + len) % len)) & 1 : b ^ 1;   // a SLIP (or HOME PULL: the bit the loop had at the start)
    r.reg = ((r.reg << 1) | b) & 0xFFFF; r.ph = (r.ph + 1) % len },
  out(r, n, pos, P) { if (r.v === 1 && !(r.reg & r.gm)) return null; let v = r.reg & 0xFF; if (r.dn) v = rev8(v);
    const span = Math.min(P.length, r.want), i = lowOf(P, span) + Math.min(span - 1, Math.floor(v / 256 * span));
    return {notes: [P[i]], idx: i, vel: (r.reg >> 8) & 1 ? 1 : .74, tide: (((r.reg >> 9) & 7) / 7 - .5) * 1.4} } };

/* BERLIN — octave-pumping rows (root · octave · fifth · third) on the lowest chord tones, the Moog 960 way: each stage plays, rests or accents, an
   accent row of eight levels (Franke used eight) and a cutoff row, a filter tide over 16 bars; DRIFT switches one stage at a time */
const BERLIN_ROWS = [[[0, 0], [0, 1], [2, 0], [0, 1], [1, 0], [0, 1], [2, 0], [1, 1]], [[0, 0], [2, 0], [1, 1], [2, 0], [0, 1], [2, 0], [1, 1], [2, 0]], [[0, 0], [1, 0], [2, 0], [0, 1], [2, 0], [1, 0], [0, 0], [2, -1]],
  [[0, 0], [0, 0], [2, 0], [0, 1], [0, 0], [1, 1], [2, 0], [0, 1]], [[0, 0], [0, 1], [0, 0], [2, 0], [0, 1], [0, 0], [1, 0], [0, 1]], [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0], [2, 1], [1, 0], [0, 1]]];
MM.berlin = {
  init(r, sd) { const sw = Array.from({length: 8}, (_, i) => i && hashI(sd, 101 + i, 5) < .12 ? 1 : 0); let k = 0; sw.forEach((v, i) => { if (v && ++k > 2) sw[i] = 0 });
    Object.assign(r, {row: sd % BERLIN_ROWS.length, cnt: 0, k: 0, sw, home: sw.slice(), acc: Array.from({length: 8}, (_, i) => i % 4 === 0 ? 7 : Math.floor(hashI(sd, 201 + i, 5) * 6)), cut: Array.from({length: 8}, (_, i) => (hashI(sd, 301 + i, 5) - .5) * .8)}) },
  tick(r, t, L, d, hd) { if (t % L === 0) r.cnt = 0; r.k = r.cnt % 8; if (hd) r.cnt++;   // (Build 60) clocked by the notes the groove plays, as a Moog 960 is by its triggers: every stage is heard, the octave pump on any groove
    if (t % L || !t || !d) return; for (let c = nChg(d, t, 13); c > 0; c--) { if (coin(t + c, 14) < homeChance(d) && homeBack(r.sw, r.home, t + c)) continue;
      const j = 1 + Math.floor(coin(t + c, 15) * 7); r.sw[j] = (r.sw[j] + 1 + Math.floor(coin(t + c, 16) * 2)) % 3; if (r.sw.filter(v => v === 1).length > 3) r.sw[j] = 2 } },
  out(r, n, pos, P, L, d) { const row = BERLIN_ROWS[r.row], k = r.k; if (r.sw[k] === 1) return null; const [t, o] = row[k], base = P.slice(0, Math.max(1, Math.min(P.length, 3))), m = bassFloor(fold(base[t % base.length] + 12 * o));
    return {notes: [m], vel: r.sw[k] === 2 ? 1 : .62 + .055 * r.acc[k], tide: Math.sin(2 * Math.PI * n / 256) * (1 + d * .25) + r.cut[k]} } };

/* PHASE — Steve Reich: one twelve-note figure in two voices, the second slipping a note ahead now and then until they meet again */
const PHASE_FIG = [0, 2, 4, 0, 2, 4, 1, 3, 0, 2, 4, 1];
MM.phase = {init(r, sd) { r.off = 1 + Math.floor(hashI(sd, 9, 5) * 11) },
  tick(r, t, L, d) { if (t % 12 || !t || !d) return; if (nChg(d, t, 17)) r.off = (r.off + 1) % 12 },
  out(r, n, pos, P) { const a = PHASE_FIG[n % 12] % P.length, b = PHASE_FIG[(n + r.off) % 12] % P.length; return {notes: [P[a]], idx: a, vel: .9, second: P[b]} } };

/* ACID — the TB-303 way: sixteen steps of root, octave and fifth with accents (they open the tone), slides (a MONO sound glides) and rests */
const acidStep = (j, sd) => { const r = q => hashI(j * 7 + q, sd, 55), a = r(1), b = r(2);
  return {t: a < .55 ? 0 : a < .75 ? 2 : a < .9 ? 1 : 3, o: b < .62 ? 0 : b < .9 ? 1 : -1, acc: r(3) < (j % 4 === 0 ? .45 : .2) ? 1 : 0, sl: r(4) < .22 ? 1 : 0, rest: j > 0 && r(5) < .16 ? 1 : 0} };
MM.acid = {own: true, init(r, sd) { r.s = Array.from({length: 16}, (_, j) => acidStep(j, sd)); r.home = deep(r.s) },
  tick(r, t, L, d) { if (t % 16 || !t || !d) return; for (let c = nChg(d, t, 37); c > 0; c--) { if (coin(t + c, 38) < homeChance(d) && homeBack(r.s, r.home, t + c)) continue; const j = Math.floor(coin(t + c, 41) * 16); r.s[j] = acidStep(j, t * 7 + 3 + c) } },
  out(r, n, pos, P) { const k = pos % 16, s = r.s[k], nx = r.s[(k + 1) % 16]; if (s.rest && k) return null; const base = P.slice(0, Math.max(1, Math.min(P.length, 4))), m = bassFloor(fold(base[s.t % base.length] + 12 * s.o));
    return {notes: [m], vel: s.acc ? 1 : .66, tide: s.acc ? 1.6 : -.6, hold: !!(nx && nx.sl && !nx.rest)} } };

/* EUCLID — k hits spread as evenly as possible (Toussaint; tresillo, cinquillo and the West African bells fall out of it); some pattern numbers
   roll every fourth hit (the Torso T-1's repeats); DRIFT turns it or adds / drops a hit */
MM.euclid = {own: true, init(r, sd, L) { Object.assign(r, {kf: [.31, .44, .56, .69][sd % 4], kd: 0, rot: sd % L, rat: sd % 5 === 4 ? 1 : 0, h: [sd % L, 0]}) },
  tick(r, t, L, d) { if (t % L || !t || !d) return; for (let c = nChg(d, t, 43); c > 0; c--) { if (coin(t + c, 44) < homeChance(d) && (r.rot !== r.h[0] || r.kd !== r.h[1])) { if (r.rot !== r.h[0]) r.rot = r.h[0]; else r.kd = r.h[1]; continue }
      if (coin(t + c, 45) < .6) r.rot = (r.rot + 1) % L; else r.kd = clamp(r.kd + (coin(t + c, 47) < .5 ? -1 : 1), -3, 3) } },
  out(r, n, pos, P, L) { const k = clamp(Math.round(L * r.kf) + r.kd, 2, L - 1), p = (pos + r.rot) % L; if (!(p === 0 || Math.floor(p * k / L) !== Math.floor((p - 1) * k / L))) return null;
    const c = Math.floor(p * k / L), i = (c * 2) % P.length; return {notes: [P[i]], idx: i, vel: c === 0 ? 1 : .8, ratchet: r.rat && c % 4 === 3 ? 2 : 0} } };

/* GLASS — Philip Glass's additive process: 1-2, 1-2-3, 1-2-3-4 … then back; DRIFT = how soon it moves on (0 holds). It counts only the notes you hear. */
const GLASS_FIG = [0, 1, 2, 3, 4, 5];
MM.glass = {init(r) { Object.assign(r, {gs: 2, gd: 1, gi: 0, rep: 0, cur: 0, first: 1}) },
  tick(r, t, L, d, hd, P) { if (!hd) return; const N = Math.min(GLASS_FIG.length, Math.max(3, P.length + 1)), R = Math.max(1, 11 - d); r.cur = GLASS_FIG[r.gi % GLASS_FIG.length]; r.first = r.gi === 0 ? 1 : 0;
    if (++r.gi >= r.gs) { r.gi = 0; if (d && ++r.rep >= R) { r.rep = 0; r.gs += r.gd; if (r.gs >= N) { r.gs = N; r.gd = -1 } else if (r.gs <= 2) { r.gs = 2; r.gd = 1 } } } },
  out(r, n, pos, P) { return {notes: [ladder(P, r.cur)], idx: r.cur, vel: r.first ? 1 : .8} } };

/* CELLS — Terry Riley's In C: a chain of short cells, each played over and over; a second voice stays one cell behind */
const CELLS = [[0, 2], [0, 1, 2], [2, 1, 0, 1], [0, 0, 2, 3], [1, 2, 3, 2], [3, 2, 1, 0], [0, 4], [2, 3, 4, 3, 2], [4, 3, 2], [0, 2, 4, 2]];
MM.cells = {init(r) { Object.assign(r, {ca: 0, ci: 0, rep: 0, cur: 0, cb: -1, first: 1}) },
  tick(r, t, L, d, hd) { if (!hd) return; const R = Math.max(1, 12 - d), ca = r.ca % CELLS.length, cell = CELLS[ca], cb = CELLS[(ca + CELLS.length - 1) % CELLS.length];
    r.cur = cell[r.ci % cell.length]; r.cb = r.ca > 0 ? cb[r.ci % cb.length] : -1; r.first = r.ci === 0 ? 1 : 0;
    if (++r.ci >= cell.length) { r.ci = 0; if (d && ++r.rep >= R) { r.rep = 0; r.ca++ } } },
  out(r, n, pos, P) { return {notes: [ladder(P, r.cur)], idx: r.cur, vel: r.first ? .95 : .8, second: r.cb >= 0 ? ladder(P, r.cb) : undefined} } };

/* LOOPS — Brian Eno's tape loops (Music for Airports): every chord tone on its own loop; the lengths are primes, so they never fall into step
   (Max Cooper: prime loops "never meet"); DRIFT moves one loop to a neighbouring prime no other loop has */
const PRIMES = [5, 7, 11, 13, 17, 19, 23, 29];
MM.loops = {own: true, init(r, sd) { r.lens = [7, 11, 13, 17, 19].map((v, i) => [v, hashI(sd, 201 + i, 5)]).sort((x, y) => x[1] - y[1]).map(x => x[0]); r.ph = [0, 1, 2, 3, 4].map(i => Math.floor(hashI(sd, 301 + i, 5) * 17)); r.home = r.lens.slice() },
  tick(r, t, L, d) { if (t % L || !t || !d) return; for (let c = nChg(d, t, 53); c > 0; c--) { if (coin(t + c, 54) < homeChance(d) && homeBack(r.lens, r.home, t + c)) continue;
      const q = Math.floor(coin(t + c, 59) * 5), i = PRIMES.indexOf(r.lens[q]), dir = coin(t + c, 61) < .5 ? -1 : 1; for (let s = 1; s < PRIMES.length; s++) { const v = PRIMES[i + dir * s]; if (v === undefined) break; if (!r.lens.includes(v)) { r.lens[q] = v; break } } } },
  out(r, n, pos, P) { const out = []; for (let i = 0; i < Math.min(P.length, 5); i++) if ((n + r.ph[i]) % r.lens[i] === 0) out.push(P[i]); return out.length ? {notes: out, vel: .82} : null } };

/* CLIMB — the accumulator (Berlin school, the Metropolix ACCUM): each pass the figure starts a chord tone higher, then folds home (or, on some
   pattern numbers, climbs back down); DRIFT = how far it climbs (0 stays put) */
const CLIMB_FIG = [0, 1, 2, 1];
MM.climb = {init(r, sd) { Object.assign(r, {c: 0, dir: 1, pend: sd % 2 ? 0 : 1, cnt: 0, k: 0}) },
  tick(r, t, L, d, hd) { if (t % L === 0) r.cnt = 0; r.k = r.cnt; if (hd) r.cnt++;   // (the figure steps on the notes the groove plays)
    if (t % L || !t) return; if (!d) { r.c = 0; return } if (r.pend) { r.c += r.dir; if (r.c >= d) { r.c = d; r.dir = -1 } else if (r.c <= 0) { r.c = 0; r.dir = 1 } } else r.c = (r.c + 1) % (d + 1) },
  out(r, n, pos, P) { const j = CLIMB_FIG[r.k % 4] + r.c; return {notes: [ladder(P, j)], idx: j, vel: r.k % 4 === 0 ? 1 : .78} } };

/* STAGES — after the Metropolix: eight stages, each one note that lasts 1–8 steps and fires its own way — HOLD (one long tied note), MULTI (every
   step, some as drum-rolls), SINGLE (once), REST — in an order (forward, pendulum, hopscotch, converge, odd/even, pedal). Pulses that add up to 16
   lock to the bar; the odd-13 pattern drifts against it and meets it again every 13 bars. */
const ST_ORD = [n => [...Array(n).keys()], n => [...Array(n).keys(), ...Array.from({length: n - 2}, (_, i) => n - 2 - i)], n => { const o = []; for (let i = 0; i + 1 < n; i++) o.push(i, i + 2 < n ? i + 2 : i + 1); return o },
  n => { const o = []; for (let i = 0; i < n >> 1; i++) o.push(i, n - 1 - i); return o }, n => [...Array(n).keys()].filter(i => i % 2 === 0).concat([...Array(n).keys()].filter(i => i % 2)), n => { const o = []; for (let i = 1; i < n; i++) o.push(0, i); return o }];
const ST_PULSES = [[2, 1, 1, 2, 1, 1, 4, 4], [1, 2, 1, 1, 3, 1, 2, 2], [2, 2, 2, 2, 2, 2, 2, 2], [1, 1, 2, 1, 1, 2, 4, 4]];
const stTable = r => { const tb = []; for (const s of ST_ORD[r.ord](8)) for (let k = 0; k < r.st[s].p; k++) tb.push([s, k]); return tb };
MM.stages = {own: true,
  init(r, sd) { const tp = sd % 4, pul = ST_PULSES[tp]; let rests = 0; const st = pul.map((p, s) => { const u = hashI(sd, 1400 + s, 5); let g = s === 0 ? (u < .5 ? 2 : 1) : u < .4 ? 2 : u < .7 ? 1 : u < .85 ? 0 : 3;
      if (g === 3 && ++rests > 2) g = 2; if (g === 0 && s % 4 && hashI(sd, 1420 + s, 5) < .5) g = 2;
      return {deg: s === 0 ? 0 : Math.floor(hashI(sd, 1440 + s, 5) * 5), p, g, rat: g === 1 && hashI(sd, 1460 + s, 5) < .25 ? 2 : 1, sl: hashI(sd, 1480 + s, 5) < .15 ? 1 : 0} });
    Object.assign(r, {st, ord: [0, 0, 5, 2][tp], ptr: -1, cur: null, home: deep(st)}) },
  tick(r, t, L, d) { r.ptr = (r.ptr + 1) % stTable(r).length;
    if (r.ptr === 0 && t > 0 && d) for (let c = nChg(d, t, 141); c > 0; c--) { if (coin(t + c, 142) < homeChance(d) && homeBack(r.st, r.home, t + c)) continue;
      const q = coin(t + c, 143), s = Math.floor(coin(t + c, 144) * 8), g = r.st[s];
      if (q < .35 || (q < .7 && d < 2) || (q < .9 && d < 3)) g.deg = clamp(g.deg + (coin(t + c, 145) < .5 ? -1 : 1), 0, 4);
      else if (q < .55) { const nb = r.st[(s + 1) % 8]; if (g.p > 1 && nb.p < 8) { g.p--; nb.p++ } }
      else if (q < .7) { const sounding = r.st.filter(x => x.g !== 3).length; g.g = g.g === 2 ? [1, 0, 3][Math.floor(coin(t + c, 146) * 3)] : 2; if ((g.g === 3 && (s === 0 || sounding <= 5))) g.g = 2 }
      else if (q < .8) g.rat = g.rat > 1 ? 1 : 2;
      else if (q < .9) g.sl ^= 1;
      else if (d >= 7) r.ord = (r.ord + 1) % ST_ORD.length }
    r.cur = stTable(r)[r.ptr] || null },
  out(r, n, pos, P) { if (!r.cur) return null; const [s, k] = r.cur, g = r.st[s], lo = lowOf(P, 5), m = P[Math.min(P.length - 1, lo + g.deg)];
    if (g.g === 3) return null; if (g.g === 2) return k ? null : {notes: [m], vel: .92, hold: !!g.sl};
    if (g.g === 1) return {notes: [m], vel: k ? .7 : .92, ratchet: g.rat > 1 ? g.rat : 0, hold: !!(g.sl && k === g.p - 1)};
    return k ? null : {notes: [m], vel: .92, gate: g.p, hold: !!g.sl} } };

/* DEJA VU — after Mutable Instruments' Marbles: a low hand and a high hand, chosen by a coin for every note, and a memory of every decision, so the
   tune comes round again. DRIFT redraws one remembered note or coin now and then (some pattern numbers only reorder what is there: the same notes,
   a new order). The pattern number also sets the spread (bell · narrow · flat · edges) and the lean (low ↔ high). */
MM.dejavu = {init(r, sd, L) { const len = Math.max(4, Math.min(16, L)); Object.assign(r, {len, T: Array.from({length: len}, (_, i) => hashI(sd, 1200 + i, 5)), X: Array.from({length: len}, (_, i) => [0, 1, 2].map(q => hashI(sd, 1300 + i * 3 + q, 5))), sp: sd % 4, bias: ((sd >> 2) % 5 - 2) * .2, shuf: sd % 7 === 6 ? 1 : 0}); r.home = {T: r.T.slice(), X: deep(r.X)} },
  tick(r, t, L, d) { const j = t % r.len; if (!d || coin(t, 121) >= driftP(d) / r.len) return; if (coin(t, 128) < homeChance(d) && (homeBack(r.X, r.home.X, t) || homeBack(r.T, r.home.T, t))) return;
    if (r.shuf) { const k = Math.floor(coin(t, 122) * r.len), a = r.X[j]; r.X[j] = r.X[k]; r.X[k] = a } else if (coin(t, 123) < .5) r.T[j] = coin(t, 124); else r.X[j] = [coin(t, 125), coin(t, 126), coin(t, 127)] },
  out(r, n, pos, P) { const p = n % r.len, low = r.T[p] < .5 + .4 * r.bias, [a, b, c] = r.X[p];
    let x = r.sp === 0 ? (a + b + c) / 3 : r.sp === 1 ? .5 + (a - .5) * .35 : r.sp === 2 ? a : (a < .5 ? .3 * a : 1 - .3 * (1 - a)); x = Math.pow(clamp(x, 0, .999), Math.pow(2, -2 * r.bias));
    const half = Math.max(1, Math.ceil(P.length / 2)), pl = low ? P.slice(0, half) : P.slice(P.length - half), m = pl[Math.min(pl.length - 1, Math.floor(x * pl.length))];
    return {notes: [m], vel: low ? .9 : .78} } };

/* TRIGS — Elektron's trig conditions: one bar of steps, each with a rule for WHEN it plays — every time, 1:2 (the first of every two passes),
   2:4, 3:4, 4:4, FIRST, NOT FIRST, FILL (the last pass of the phrase), a steady 50% (the same dice every 8 bars), PRE (if the step before played),
   NEI (if the other track did) — and some steps carry a note that changes only on its pass. One bar becomes an 8-bar phrase with no randomness. */
const TG = (d, c, o) => Object.assign({d, c, dd: 0}, o || {});
const TRIGS0 = () => { const a = Array(16).fill(null); a[0] = TG(0, 'ALL', {v: .95}); a[2] = TG(2, 'ALL'); a[3] = TG(1, 'ALL', {kc: '2:2', kd: 1}); a[4] = TG(0, 'ALL'); a[6] = TG(3, 'P50'); a[7] = TG(4, '!PRE'); a[8] = TG(0, 'ALL');
  a[10] = TG(2, '2:4', {rat: 2}); a[11] = TG(1, 'ALL'); a[12] = TG(3, '1:2'); a[13] = TG(2, '!1ST'); a[14] = TG(5, 'FILL', {rat: 3}); a[15] = TG(0, '4:4', {dd: 2, hold: 1}); return a };
const TRIGS1 = () => { const a = Array(16).fill(null); a[0] = TG(0, '1:4'); a[6] = TG(1, 'NEI'); a[8] = TG(2, '3:4'); return a };
const TRIG_FAM = {'1:2': '2:2', '2:2': '1:2', '2:4': '3:4', '3:4': '4:4', '4:4': '2:4', '1:4': '2:4', 'P50': 'P75', 'P75': 'P50', 'ALL': 'P75'};
function trigOK(c, it, r, tr, k) { if (c === 'ALL') return true; if (c === '1ST') return it === 1; if (c === '!1ST') return it !== 1; if (c === 'FILL') return it % r.ph === 0;
  if (c === 'PRE') return r.pre[tr]; if (c === '!PRE') return !r.pre[tr]; if (c === 'NEI') return r.pre[1 - tr];
  if (c[0] === 'P') return hashI(it % 8 * 131 + k * 2 + tr, 97 + r.salt, S.machSeed) < +c.slice(1) / 100;
  const [a, b] = c.split(':').map(Number); return (it - 1) % b === a - 1 }
MM.trigs = {own: true,
  init(r, sd) { const t0 = TRIGS0(), t1 = TRIGS1(); if (sd % 3 === 1) [t0, t1].forEach(a => a.forEach(g => { if (g) g.d = 4 - g.d }));
    Object.assign(r, {t0, t1, ph: sd % 3 === 2 ? 8 : 4, salt: sd % 13, pre: [true, true], cur: null, home: deep(t0)}) },
  tick(r, t, L, d) { const k = t % L % 16, it = Math.floor(t / L) + 1;
    if (t % L === 0 && t && d) for (let c = nChg(d, t, 151); c > 0; c--) { if (coin(t + c, 152) < homeChance(d) && homeBack(r.t0, r.home, t + c)) continue;
      const q = coin(t + c, 153), live = r.t0.map((g, i) => g ? i : -1).filter(i => i > 0), g = r.t0[live[Math.floor(coin(t + c, 154) * live.length)]];
      if (q < .3 && g) { if (TRIG_FAM[g.c]) g.c = TRIG_FAM[g.c] } else if (q < .6 && g) g.dd = clamp(g.dd + (coin(t + c, 155) < .5 ? -1 : 1), -2, 2);
      else if (q < .75 && d >= 3) r.salt = (r.salt + 1) % 97;
      else if (q < .9 && d >= 5) { if (live.length >= 9 && coin(t + c, 156) < .5) r.t0[live[Math.floor(coin(t + c, 157) * live.length)]] = null; else { const free = r.t0.map((x, i) => x ? -1 : i).filter(i => i > 0); if (free.length && live.length < 12) r.t0[free[Math.floor(coin(t + c, 158) * free.length)]] = TG(Math.floor(coin(t + c, 159) * 5), ['ALL', '1:2', '2:4', 'P50'][Math.floor(coin(t + c, 160) * 4)]) } }
      else if (d >= 7) r.ph = r.ph === 4 ? 8 : 4 }
    const ev1 = (tr, g) => { if (!g) return null; const ok = trigOK(g.c, it, r, tr, k); if (!/PRE|NEI/.test(g.c)) r.pre[tr] = ok; return ok ? g.d + g.dd + (g.kc && trigOK(g.kc, it, r, tr, k) ? g.kd : 0) : null };
    const a = ev1(0, r.t0[k]), b = ev1(1, r.t1[k]), g = r.t0[k] || {}; r.cur = {a, b, v: g.v || .8, rat: g.rat || 0, hold: g.hold || 0} },
  out(r, n, pos, P) { const c = r.cur; if (!c) return null; const base = lowOf(P, 6), nt = x => at(P, base + x);
    if (c.a !== null) return {notes: [nt(c.a)], vel: c.v, ratchet: c.rat, hold: !!c.hold, second: c.b !== null ? nt(c.b) : undefined};
    return c.b !== null ? {notes: [nt(c.b)], vel: .75} : null } };

/* MUNICH — the "I Feel Love" pulse: dry eighths of root and fifth, octave up or down, and every one comes back a sixteenth later — quieter,
   darker, from the other side (a delay trick on the record; here, written into the sequence) */
const MUN_ROWS = [[[0, 0], [0, 1], [0, 0], [0, 1], [0, 0], [0, 1], [0, 0], [0, 1]], [[0, 0], [0, 1], [1, 0], [0, 1], [0, 0], [0, 1], [1, 0], [1, 1]],
  [[0, 0], [0, 0], [0, 1], [0, 0], [1, 0], [0, 0], [0, 1], [1, 0]], [[0, 0], [0, 1], [0, 1], [1, 0], [0, 0], [0, 1], [1, 1], [1, 0]]];
MM.munich = {own: true, init(r, sd) { r.row = deep(MUN_ROWS[sd % 4]); r.home = deep(r.row) },
  tick(r, t, L, d) { if (t % L || !t || !d) return; for (let c = nChg(d, t, 71); c > 0; c--) { if (coin(t + c, 72) < homeChance(d) && homeBack(r.row, r.home, t + c)) continue; const s = r.row[1 + Math.floor(coin(t + c, 73) * 7)]; if (coin(t + c, 74) < .6) s[1] = s[1] ? 0 : 1; else s[0] = s[0] ? 0 : 1 } },
  out(r, n, pos, P, L, d) { const k = pos % 16, [tn, o] = r.row[(k >> 1) % 8], root = P[0], fifth = P.find(m => m - root === 7) ?? P[Math.min(2, P.length - 1)], m = bassFloor(fold((tn ? fifth : root) + 12 * o)), w = S.engine === 0 ? .2 : .35;
    return k % 2 === 0 ? {notes: [m], vel: (k >> 1) % 2 ? .86 : 1, tide: o ? .3 : -.2, pan: -w} : {notes: [m], vel: d >= 8 ? .5 + .15 * Math.sin(2 * Math.PI * n / 128) : .58, tide: -.8, pan: w} } };

/* TONNETZ — voice leading (neo-Riemannian): three fingers on the chord that slide to the NEAREST notes of the next chord, holding the notes the
   two chords share — a pianist's hand that never jumps. DRIFT moves one finger to a neighbouring chord tone (inside a 7th chord that is one triad
   turning into its neighbour); from DRIFT 6 a finger now and then crosses the octave. */
const TZ_FIGS = [[0, 1, 2, 1], [0, 2, 1, 2], [2, 1, 0, 1], [0, 1, 0, 2], [0, 1, 2, 1, 2, 1, 0, 1]];
const mid3 = P => { const i = S.engine === 0 ? 0 : Math.max(0, Math.floor((P.length - 3) / 2)), o = [P[i]]; for (let j = i + 1; j < P.length && o.length < 3; j++) if (P[j] - o[o.length - 1] >= 3) o.push(P[j]); while (o.length < 3) o.push(fold(o[o.length - 1] + 12)); return o };   // an open hand: no two fingers a step apart
const vLead = (v, P) => { const used = new Set(); return v.map(x => { const c = P.slice().sort((a, b) => Math.abs(a - x) - Math.abs(b - x) || a - b).find(m => !used.has(m)) ?? x; used.add(c); return c }).sort((a, b) => a - b) };
MM.tonnetz = {init(r, sd) { Object.assign(r, {fig: sd % 5, v: null, sig: '', cnt: 0, k: 0}) },
  tick(r, t, L, d, hd, P) { if (t % L === 0) r.cnt = 0; r.k = r.cnt; if (hd) r.cnt++;   // (the figure steps on the notes the groove plays, so every finger is heard on any groove)
    const sig = P.join(','); if (r.sig !== sig) { r.v = r.v && !(d === 0 && S.slot === 0) ? vLead(r.v, P) : mid3(P); r.sig = sig }
    if (t % L || !t || !d) return; for (let c = nChg(d, t, 161); c > 0; c--) { const h = mid3(P);
      if (coin(t + c, 162) < homeChance(d)) { const i = r.v.findIndex((x, i) => x !== h[i]); if (i >= 0) { r.v[i] = h[i]; r.v.sort((a, b) => a - b); continue } }
      if (d >= 6 && coin(t + c, 163) < .25) { if (coin(t + c, 164) < .5) r.v[0] = fold(r.v[0] + 12); else r.v[2] = fold(r.v[2] - 12) }
      else { const i = Math.floor(coin(t + c, 165) * 3), j = P.indexOf(r.v[i]) + (coin(t + c, 166) < .5 ? -1 : 1), m = P[j]; if (m !== undefined && !r.v.includes(m)) { const nv = r.v.slice(); nv[i] = m; if (Math.max(...nv) - Math.min(...nv) <= 19) r.v = nv } }
      r.v.sort((a, b) => a - b) } },
  out(r, n, pos, P, L, d) { if (!r.v) r.v = mid3(P); const f = TZ_FIGS[r.fig], m = r.v[f[r.k % f.length]]; return {notes: [m], vel: pos % 4 ? .8 : 1, second: pos === 0 && d >= 3 ? P[0] : undefined} } };

/* PERMUTE — after Caterina Barbieri's permutations of a few notes: five chord tones whose ORDER changes by plain hunt (change ringing: neighbours
   swap in pairs, so every change is small, and the order comes home after exactly ten changes), read through a fixed score of gates */
MM.permute = {own: true, init(r, sd) { const k = sd % 4 === 3 ? 4 : 5, G = k === 4 ? 16 : 24; Object.assign(r, {k, perm: [...Array(k).keys()], hunt: 0, reps: 0, g: Array.from({length: G}, (_, i) => i === 0 || hashI(sd, 400 + i, 5) < .68 ? 1 : 0), goff: 0}) },
  tick(r, t, L, d) { if (t % r.k === 0 && t > 0 && d && ++r.reps >= Math.max(1, Math.round(32 / d))) { r.reps = 0; for (let s = r.hunt; s + 1 < r.k; s += 2) { const x = r.perm[s]; r.perm[s] = r.perm[s + 1]; r.perm[s + 1] = x } r.hunt ^= 1;
    if (d >= 6 && coin(t, 41) < (d - 5) * .15) r.goff = (r.goff + 1) % r.g.length } },
  out(r, n, pos, P, L, d) { if (!r.g[(n + r.goff) % r.g.length]) return null; if (d >= 9 && n % [4, 3, 2, 1, 1, 2, 3, 4][Math.floor(n / 64) % 8]) return null;
    const i = n % r.k, j = r.perm[i], lo = lowOf(P, r.k); return {notes: [ladder(P, lo + j)], idx: lo + j, vel: i ? .8 : 1, tide: (j - (r.k - 1) / 2) * .25} } };

/* INFINITY — Per Nørgård's infinity series (0, 1, −1, 2, 1, 0, −2, 3 …): a tune built from itself, every fourth note singing the whole tune again
   a step lower down the scale of time. DRIFT walks on to the next bar of the series. */
const NOR = (() => { const a = new Int8Array(4096); for (let i = 1; i < 4096; i++) a[i] = i % 2 ? a[i >> 1] + 1 : -a[i >> 1]; return a })();
MM.infinity = {init(r, sd) { Object.assign(r, {m: [0, 1, 5, 10, 17, 21][sd % 6], st: sd % 7 === 6 ? 2 : 1}) },
  tick(r, t, L, d) { if (t % L || !t || !d) return; r.m = (r.m + nChg(d, t, 17)) % 120 },
  out(r, n, pos, P, L) { const Lp = L <= 8 ? 8 : L <= 16 ? 16 : 32; let v = NOR[((r.m * Lp + pos) * r.st) % 4096]; if (S.engine !== 1) v = Math.sign(v) * Math.min(Math.abs(v), 3);
    return {notes: [at(P, Math.floor((P.length - 1) / 2) + v)], vel: pos % 2 ? .78 : .95} } };

/* GRID — after Make Noise's René: sixteen notes on a 4 × 4 map, walked by two clocks, one across and one down (every step across, every 5th
   down: a walk 20 steps long from 16 notes). Two doors are shut: the walker skips them, or (on some pattern numbers) rests there. */
const CNT = [t => t % 4, t => 3 - t % 4, t => [0, 1, 2, 3, 2, 1][t % 6]];
MM.grid = {own: true,
  init(r, sd) { const sp = 1 + (sd % 2), cells = []; for (let y = 0; y < 4; y++) { const b = [0, 2, 1, 3][y] + Math.floor(hashI(sd, 500 + y, 5) * 2); for (let x = 0; x < 4; x++) cells.push(clamp(b + x * sp, 0, 8)) }
    const acc = Array(16).fill(1); for (let c = 0; c < 2; c++) acc[1 + Math.floor(hashI(sd, 510 + c, 5) * 15)] = 0;
    Object.assign(r, {cells, acc, home: {cells: cells.slice(), acc: acc.slice()}, ye: [5, 3, 7, 4][(sd >> 1) % 4], xm: 0, ym: 0, seek: sd % 3 ? 1 : 0, tx: -1, ty: -1, cur: 0}) },
  tick(r, t, L, d) { if (t % L === 0 && t && d) for (let c = nChg(d, t, 171); c > 0; c--) { if (coin(t + c, 172) < homeChance(d) && (homeBack(r.cells, r.home.cells, t + c) || homeBack(r.acc, r.home.acc, t + c))) continue;
      const q = coin(t + c, 173), i = Math.floor(coin(t + c, 174) * 16);
      if (q < .4 || (q < .55 && d < 2)) r.cells[i] = clamp(r.cells[i] + (coin(t + c, 175) < .5 ? -1 : 1), 0, 8);
      else if (q < .55) { const j = i % 4 < 3 ? i + 1 : i - 1, x = r.cells[i]; r.cells[i] = r.cells[j]; r.cells[j] = x }
      else if (q < .7 && d >= 3 && i) { if (!r.acc[i] || r.acc.filter(Boolean).length > 11) r.acc[i] ^= 1 }
      else if (q < .85 && d >= 5) r.ye = [3, 4, 5, 7][([3, 4, 5, 7].indexOf(r.ye) + (coin(t + c, 176) < .5 ? 3 : 1)) % 4];
      else if (q < .9 && d >= 5) r.seek ^= 1;
      else if (d >= 7) { r.xm = Math.floor(coin(t + c, 177) * 3); r.ym = Math.floor(coin(t + c, 178) * 3) } }
    r.tx++; if (t % r.ye === 0) r.ty++; let loc = CNT[r.xm](r.tx) + 4 * CNT[r.ym](r.ty);
    if (!r.acc[loc]) { if (r.seek) { while (!r.acc[loc]) loc = (loc + 1) % 16 } else loc = -1 } r.cur = loc },
  out(r, n, pos, P) { if (r.cur < 0) return null; return {notes: [at(P, lowOf(P, 9) + r.cells[r.cur])], vel: n % r.ye === 0 ? .95 : .72, tide: ((r.cur >> 2) / 3 - .5) * 1.6} } };

/* FUGUE — after Fugue Machine: one short subject, read by two players at once — one at full speed, one at half speed, upside down and a step
   higher (augmentation and inversion, the old counterpoint tricks); from DRIFT 8 a third player runs backwards at double speed. DRIFT changes the
   second player: where it starts, upside down or not, how high, which way, how fast. */
const FUGUE_SUBS = [[0, 2, 1, 3, 2, 4, 3, 1], [0, 1, 2, 4, 3, 2, 1, 2], [0, 2, 4, 3, 1, 2, 0, 1], [0, 3, 2, 1, 2, 4, 3, 2]];
MM.fugue = {own: true, init(r, sd) { Object.assign(r, {S: FUGUE_SUBS[sd % 4], B: {sp: .5, sty: 0, st: 0, inv: 1, tr: 2}}); r.home = deep(r.B) },
  tick(r, t, L, d) { if (t % L || !t || !d) return; for (let c = nChg(d, t, 81); c > 0; c--) { const B = r.B;
      if (coin(t + c, 82) < homeChance(d)) { const ks = Object.keys(B).filter(k => B[k] !== r.home[k]); if (ks.length) { const k = ks[Math.floor(coin(t + c, 83) * ks.length)]; B[k] = r.home[k]; continue } }
      const q = Math.floor(coin(t + c, 84) * 5); if (q === 0) B.st = (B.st + (coin(t + c, 85) < .5 ? 7 : 1)) % 8; else if (q === 1) B.inv ^= 1; else if (q === 2) B.tr = clamp(B.tr + (coin(t + c, 86) < .5 ? -1 : 1), -2, 4); else if (q === 3) B.sty = (B.sty + 1) % 3; else B.sp = [.5, 1, 1.5, 2][Math.floor(coin(t + c, 87) * 4)] } },
  out(r, n, pos, P, L, d) { const base = lowOf(P, 6), hd = h => { const a = Math.floor(n * h.sp); if (n > 0 && a === Math.floor((n - 1) * h.sp)) return null; const k = a + h.st, i = h.sty === 0 ? k % 8 : h.sty === 1 ? 7 - k % 8 : [0, 1, 2, 3, 4, 5, 6, 7, 6, 5, 4, 3, 2, 1][k % 14]; return at(P, base + (h.inv ? -r.S[i] : r.S[i]) + h.tr) };
    const a = hd({sp: 1, sty: 0, st: 0, inv: 0, tr: 0}), b = hd(r.B), c = d >= 8 ? hd({sp: 2, sty: 1, st: 3, inv: 0, tr: 4}) : null;
    return {notes: c !== null && c !== a ? [a, c] : [a], vel: n % 4 ? .82 : 1, second: b !== null && b !== a ? b : undefined} } };

/* BOUNCE — a bouncing ball (the OP-1's Tombola, Bitwig's Dribble): dropped from 8 steps it lands on 0, 8, 12, 14, 15 — closer together and softer
   each time, stepping down the chord; odd pattern numbers add a second ball rising from below. DRIFT changes one ball's height, bounce, drop or note. */
const bounceHits = (b, L) => { const h = {}; let t = b.drop, g = b.G, k = 0; while (t < L && k < 12) { if (h[t] === undefined) h[t] = k; k++; if (g < .75) break; t += Math.max(1, Math.round(g)); g *= b.e } return h };
MM.bounce = {own: true, init(r, sd) { r.A = {drop: 0, G: 8, e: .5, j: 0}; r.B = sd % 2 ? {drop: 8, G: 6, e: .618, j: 0} : null; r.home = deep([r.A, r.B]) },
  tick(r, t, L, d) { if (t % L || !t || !d) return; for (let c = nChg(d, t, 181); c > 0; c--) { const balls = r.B ? [r.A, r.B] : [r.A], bi = Math.floor(coin(t + c, 182) * balls.length), b = balls[bi], h = r.home[bi];
      if (coin(t + c, 183) < homeChance(d)) { const ks = Object.keys(b).filter(k => b[k] !== h[k]); if (ks.length) { b[ks[0]] = h[ks[0]]; continue } }
      const q = Math.floor(coin(t + c, 184) * 4), s = coin(t + c, 185) < .5 ? -1 : 1;
      if (q === 0) b.G = clamp(b.G + s, 3, L - 1); else if (q === 1) b.e = clamp(Math.round((b.e + .05 * s) * 100) / 100, .4, .85); else if (q === 2) b.drop = clamp(b.drop + s, 0, L >> 1); else b.j = clamp(b.j + s, -3, 3) } },
  out(r, n, pos, P, L) { const ka = bounceHits(r.A, L)[pos], kb = r.B ? bounceHits(r.B, L)[pos] : undefined, lo = lowOf(P, 5), na = k => at(P, P.length - 1 + r.A.j - k), nb = k => at(P, lo + 2 + r.B.j + k);
    if (ka !== undefined) return {notes: [na(ka)], vel: Math.max(.35, Math.pow(r.A.e, ka)), tide: 1.2 * Math.pow(r.A.e, ka) - .3, second: kb !== undefined ? nb(kb) : undefined};
    return kb !== undefined ? {notes: [nb(kb)], vel: Math.max(.35, Math.pow(r.B.e, kb)) * .9} : null } };

/* INTERLOCK — Tangerine Dream's "one sequencer for four bars, another for eight": two DIFFERENT figures of different lengths (16 against 12, 20,
   24 or 32 steps) — taking turns (HOCKET), answering bar by bar (ANSWER) or stacked; they meet again only after the two lengths line up */
MM.interlock = {own: true,
  init(r, sd) { const bl = [12, 20, 24, 32][sd % 4], ka = 5 + Math.floor(hashI(sd, 600, 5) * 4), kb = Math.max(3, Math.round(bl * .45));
    Object.assign(r, {bl, ma: evenHits(16, ka, 0), mb: evenHits(bl, kb, Math.floor(hashI(sd, 601, 5) * bl)), na: Array.from({length: 16}, (_, i) => Math.floor(hashI(sd, 610 + i, 5) * 3)), nb: Array.from({length: bl}, (_, i) => Math.floor(hashI(sd, 650 + i, 5) * 3)), mode: Math.floor(sd / 4) % 3, boff: 0}); r.home = r.nb.slice() },
  tick(r, t, L, d) { if (t % 16 || !t || !d) return; for (let c = nChg(d, t, 91); c > 0; c--) { if (coin(t + c, 92) < homeChance(d)) { if (r.boff) { r.boff = 0; continue } if (homeBack(r.nb, r.home, t + c)) continue }
      if (coin(t + c, 93) < .6) r.boff = (r.boff + 1) % r.bl; else r.nb[Math.floor(coin(t + c, 94) * r.bl)] = Math.floor(coin(t + c, 95) * 3) } },
  out(r, n, pos, P) { const a = n % 16, b = (n + r.boff) % r.bl, half = Math.max(1, P.length >> 1), lo = P.slice(0, half), hi = P.slice(P.length - half);
    let ah = r.ma[a], bh = r.mb[b]; if (r.mode === 0) bh = bh && !ah; else if (r.mode === 1) { if (Math.floor(n / 16) % 2) ah = ah && a % 8 === 0; else bh = 0 }
    if (ah) return {notes: [lo[r.na[a] % lo.length]], vel: a ? .82 : 1, second: bh ? hi[r.nb[b] % hi.length] : undefined};
    return bh ? {notes: [hi[r.nb[b] % hi.length]], vel: .74, tide: .5} : null } };

/* LIGHTS — after the Klee sequencer: a ring of sixteen lamps, a few of them lit, marching round; every lit lamp in the first half adds its knob to
   the note (in chord tones), the second half adds a second note on top. One knob moved moves every note that lamp lights — a motif shifting. */
const rotl16 = x => ((x << 1) | (x >>> 15)) & 0xFFFF;
MM.lights = {own: true,
  init(r, sd) { let pat = 1; const k = 2 + (sd % 2), gap = [3, 5][(sd >> 1) % 2]; for (let i = 1; i < k; i++) pat |= 1 << ((i * gap) % 16);
    const pots = q => Array.from({length: 8}, (_, i) => { const u = hashI(sd, q + i, 5); return u < .45 ? 0 : u < .85 ? 1 : u < .96 ? 2 : 3 });
    Object.assign(r, {pat, pa: pots(700), pb: pots(720)}); r.home = {pa: r.pa.slice(), pb: r.pb.slice()} },
  tick(r, t, L, d) { r.pat = rotl16(r.pat); if (t % 16 || !t || !d) return; for (let c = nChg(d, t, 101); c > 0; c--) { if (coin(t + c, 102) < homeChance(d) && (homeBack(r.pa, r.home.pa, t + c) || homeBack(r.pb, r.home.pb, t + c))) continue;
      if (coin(t + c, 103) < .55) { const ar = coin(t + c, 104) < .6 ? r.pa : r.pb, j = Math.floor(coin(t + c, 105) * 8); ar[j] = clamp(ar[j] + (coin(t + c, 106) < .5 ? -1 : 1), 0, 4) }
      else { const np = r.pat ^ (1 << Math.floor(coin(t + c, 107) * 16)), k = popc(np); if (k >= 1 && k <= 5) r.pat = np } } },
  out(r, n, pos, P) { const A = [], B = []; for (let i = 0; i < 16; i++) if ((r.pat >> i) & 1) (i < 8 ? A : B).push(i); if (!A.length) return null;
    const a = A.reduce((s, i) => s + r.pa[i], 0), b = B.reduce((s, j) => s + r.pb[j - 8], 0), base = lowOf(P, 5);
    return {notes: [ladder(P, base + a)], vel: A.includes(0) ? 1 : .8, second: B.length ? ladder(P, base + a + b) : undefined} } };

/* RULE — a row of lights that switches itself by one simple rule (Wolfram's elementary cellular automata: rule 110 by default, which wanders a
   while and then finds its tune). Each run of lit cells is a rising arpeggio. LOCKED the row holds; with DRIFT it morphs toward its next
   generation a few cells at a time, so the change is gradual and the rule's real path is kept. */
const RULES = [110, 30, 54, 73, 150, 184, 62, 106, 41, 169];
const eca = (row, rule, W) => { let o = 0; for (let i = 0; i < W; i++) { const l = (row >> ((i + 1) % W)) & 1, c = (row >> i) & 1, rr = (row >> ((i - 1 + W) % W)) & 1; if ((rule >> (l << 2 | c << 1 | rr)) & 1) o |= 1 << i } return o };
MM.rule = {own: true,
  init(r, sd, L) { const W = Math.max(4, Math.min(16, L)); let row = 1; for (let i = 1; i < W; i++) if (hashI(sd, 800 + i, 5) < .4) row |= 1 << i; Object.assign(r, {W, rule: RULES[sd % RULES.length], row, tgt: 0, h1: -1, h2: -1}); r.tgt = eca(row, r.rule, W) },
  tick(r, t, L, d) { if (t % L || !t || !d || coin(t, 7) >= .25 + .075 * d) return; const W = r.W, full = (1 << W) - 1, diff = r.row ^ r.tgt, s0 = Math.floor(coin(t, 8) * W); let k = d >= 10 ? W : 1 + Math.floor(d / 4);
    for (let q = 0; q < W && k > 0; q++) { const i = (s0 + q) % W; if ((diff >> i) & 1) { r.row ^= 1 << i; k-- } }
    if (r.row === r.tgt) r.tgt = eca(r.row, r.rule, W);
    if (r.row === 0 || r.row === full || r.row === r.h1 || r.row === r.h2) { r.row ^= 1 << Math.floor(coin(t, 9) * W); if (!r.row) r.row = 1; r.tgt = eca(r.row, r.rule, W) }   // dead, solid or frozen: one spark (never on a longer cycle: rule 110's tune must survive)
    r.h2 = r.h1; r.h1 = r.row },
  out(r, n, pos, P) { const p = pos % r.W; if (!((r.row >> p) & 1)) return null; let run = 0; for (let q = p - 1; q >= 0 && ((r.row >> q) & 1); q--) run++;
    return {notes: [at(P, Math.floor(P.length / 3) + run)], vel: run ? .76 : 1, tide: (popc(r.row) / r.W - .5) * 2} } };

/* SHAPES — after Kaitlyn Aurelia Smith's EUCLID: the notes sit on the six corners of a shape (an octahedron), and walking an edge takes 1 to 4 steps,
   so a note lasts as long as the road to the next one. The walk takes every edge once and comes home; DRIFT now and then takes another road. */
const OCTA_E = []; for (let a = 0; a < 6; a++) for (let b = a + 1; b < 6; b++) if (a + b !== 5) OCTA_E.push([a, b]);   // every pair of corners but the three opposite ones
function euler(sd) { const adj = Array.from({length: 6}, () => []); OCTA_E.forEach(([a, b], i) => { adj[a].push([b, i]); adj[b].push([a, i]) });
  adj.forEach((l, v) => l.sort((x, y) => hashI(sd, 900 + v * 16 + x[0], 5) - hashI(sd, 900 + v * 16 + y[0], 5)));
  const used = new Set(), stack = [0], path = []; while (stack.length) { const v = stack[stack.length - 1], e = adj[v].find(([, i]) => !used.has(i)); if (e) { used.add(e[1]); stack.push(e[0]) } else path.push(stack.pop()) }
  return path.reverse().slice(0, -1) }   // twelve corners; the walk closes back on the first
MM.shapes = {own: true,
  init(r, sd) { const DUR = [1, 2, 2, 3, 4]; Object.assign(r, {route: euler(sd), dur: OCTA_E.map((_, i) => DUR[Math.floor(hashI(sd, 950 + i, 5) * 5)]), ri: 0, until: -1, cur: -1, len: 1, first: 0}) },
  tick(r, t, L, d) { if (r.until - t > 8) r.until = t; if (t < r.until) { r.cur = -1; return }
    const R = r.route, here = R[r.ri % 12]; let ni = (r.ri + 1) % 12;
    if (d && coin(t, 107) < driftP(d) / 12) { const nb = OCTA_E.filter(([a, b]) => a === here || b === here).map(([a, b]) => a === here ? b : a), alt = nb[Math.floor(coin(t, 108) * nb.length)], occ = []; R.forEach((v, i) => { if (v === alt) occ.push(i) }); if (occ.length) ni = occ[Math.floor(coin(t, 109) * occ.length)] }
    const nx = R[ni], ei = OCTA_E.findIndex(([a, b]) => (a === here && b === nx) || (b === here && a === nx)), len = r.dur[ei] || 2;
    r.cur = here; r.len = len; r.first = r.ri % 12 === 0 ? 1 : 0; r.until = t + len; r.ri = ni },
  out(r, n, pos, P) { if (r.cur < 0) return null; return {notes: [ladder(P, lowOf(P, 6) + r.cur)], vel: r.first ? 1 : .8, gate: r.len} } };

/* TANGLE — after Rob Hordijk's Rungler (the Benjolin): a short loop of bits fed by a wobbling clock that the loop itself bends — it settles into a
   little pattern, gets pushed out, and searches for the next one. Three bits make the note (the lowest level rests) and the filter talks with it.
   LOCKED it only recirculates; from DRIFT 9 it is all new data, pure chaos. */
MM.tangle = {init(r, sd, L) { const len = L >= 16 ? 8 : Math.max(4, Math.min(L, 16)), mask = (1 << len) - 1; let reg = 0; for (let k = 0; k < 200; k++) { reg = Math.floor(hashI(sd, 1100 + k, 5) * 65536) & mask; const b = popc(reg); if (b > 1 && b < len - 1) break }
    let f = .17 + hashI(sd, 1150, 5) * .66; for (const bad of [1 / 4, 1 / 3, 1 / 2, 2 / 3, 3 / 4]) if (Math.abs(f - bad) < .03) f += .06;
    Object.assign(r, {reg, len, ph: hashI(sd, 1151, 5), f, duo: sd % 2}) },
  tick(r, t, L, d) { const len = r.len, D = ((r.reg >> (len - 3)) & 7) / 7; r.ph = (r.ph + r.f * (1 + .35 * (D - .5))) % 1; const data = r.ph < .5 ? 1 : 0, last = (r.reg >> (len - 1)) & 1, rg = d >= 9 || (d && coin(t, 4) < driftP(d) / len);
    r.reg = ((r.reg << 1) | (rg ? data ^ last : last)) & ((1 << len) - 1) },
  out(r, n, pos, P) { const len = r.len, D = (r.reg >> (len - 3)) & 7; if (!D) return null; const span = Math.min(6, P.length), lo = lowOf(P, span), i = lo + Math.floor(D * span / 8);
    return {notes: [P[i]], idx: i, vel: .72 + .28 * ((r.reg >> 1) & 1), tide: (D / 7 - .5) * 2, second: r.duo ? P[lo + Math.floor((r.reg & 7) * span / 8)] : undefined} } };

/* PATTERN → COMPLEX: the machines in the order they are offered (families together), and what each one does in a line */
const MACH_IDS = ['turing', 'dejavu', 'tangle', 'lights', 'berlin', 'stages', 'trigs', 'munich', 'acid', 'euclid', 'bounce', 'grid', 'rule', 'phase', 'fugue', 'interlock', 'cells', 'loops', 'glass', 'climb', 'permute', 'infinity', 'tonnetz', 'shapes'];
const MACH_INFO = {turing: 'A LOOP THAT SLIPS', dejavu: 'TWO HANDS ONE MEMORY', tangle: 'CHAOS THAT SETTLES', lights: 'LIT LAMPS ADD UP', berlin: 'OCTAVE PUMP ROWS', stages: 'TAPS HOLDS + ROLLS',
  trigs: 'EVERY BAR A VERSE', munich: 'EVERY NOTE ECHOES', acid: '303 SLIDES + ACCENTS', euclid: 'HITS SPREAD EVENLY', bounce: 'A BOUNCING BALL', grid: 'TWO CLOCKS ONE MAP', rule: 'LIGHTS FOLLOW A RULE',
  phase: 'TWO VOICES DRIFT APART', fugue: 'ONE TUNE TWO SPEEDS', interlock: 'TWO TUNES INTERLOCK', cells: 'SHORT CELLS IN A ROUND', loops: 'UNEQUAL TAPE LOOPS', glass: 'GROWS NOTE BY NOTE',
  climb: 'CLIMBS EACH PASS', permute: 'SAME NOTES NEW ORDER', infinity: 'A TUNE MADE OF ITSELF', tonnetz: 'SMOOTH VOICE LEADING', shapes: 'NOTES ON A SHAPE'};
const machOn = () => { const id = R.DIRECTIONS[S.dir] && R.DIRECTIONS[S.dir].id; return MM[id] ? id : '' };   // the machine driving the notes ('' = SIMPLE)
const nSimple = () => R.DIRECTIONS.findIndex(d => MM[d.id]);   // the simple directions come first in the list
const machName = id => (R.DIRECTIONS.find(d => d.id === id) || {}).name || '';
/* ◀▶ on the play screen: the machines while one is driving, else the simple directions */
const cornerTxt = () => { const m = machOn(); return m ? machName(m) + ' · ' + (S.drift ? 'DRIFT ' + S.drift : 'LOCKED') : R.PATTERNS[S.pattern].name + ' · ' + R.DIRECTIONS[S.dir].name };
function stepDir(d) { const m = machOn(); if (m) { const L = MACH_IDS.length, j = (MACH_IDS.indexOf(m) + d + L) % L; S.dir = R.DIRECTIONS.findIndex(x => x.id === MACH_IDS[j]) } else { const L = nSimple(); S.dir = (S.dir + d + L) % L; S.dirSimple = S.dir } mst.key = '' }
/* a machine's figure as it stands now, for the staff: one pass played on a copy of its memory, LOCKED */
function machFigure(id) { const P = pool(), ln = R.lanesFor(S.pattern, S.cx, S.poly).lanes[0], Ln = ln.n, M = MM[id]; if (!P.length) return {seq: [0]};
  const st = deep(machState(id, Ln)), own = machOwn(id, Ln), ms = []; delete st.clk;
  for (let k = 0; k < Ln; k++) { advance(st, k, Ln, (r, t) => M.tick(r, t, Ln, 0, own || !!ln.hits[t % Ln], P)); if (!own && !ln.hits[k]) continue; const o = M.out(st.r, k, k, P, Ln, 0); if (o && o.notes.length) ms.push(o.notes[0]) }
  if (!ms.length) return {seq: [0]}; const u = [...new Set(ms)].sort((a, b) => a - b); return {seq: ms.map(m => u.indexOf(m)), lines: Math.max(2, u.length), notes: u, scatter: id === 'loops' || id === 'tangle' || id === 'dejavu'} }   // (Build 62) notes: the pitch on each line, so the page can name it

/* DRIFT on a plain direction: the figure slowly morphs, one step a chord tone up or down, now and then */
const LEAK = {seed: -1, leak: []}, leakOf = () => { if (LEAK.seed !== S.machSeed) { LEAK.seed = S.machSeed; LEAK.leak = Array(64).fill(0) } return LEAK };
/* (Build 53, Zac 12-16: "ghosts are cool can you do more variations in there?") nine ghosts, every one of them still a chord tone, on the other side:
   ECHO an octave up 2 steps later · CANON 2 chord tones up 3 later · HALO both + one more · SHADOW an octave below, on the note · MIRROR the figure
   upside down, a step later · ROUND the same melody coming in again 4 and 8 steps later (a round, like a choir in a hall) · RIPPLE a falling cascade
   of the chord tones below · SPARKLE a glint two octaves up, 4 steps later · CHOIR two chord tones stacked on each note */
const GHOSTS = ['OFF', 'ECHO', 'CANON', 'HALO', 'SHADOW', 'MIRROR', 'ROUND', 'RIPPLE', 'SPARKLE', 'CHOIR'], GHOST_PLAN = [[], [[2, 'oct', .42]], [[3, 'up2', .44]], [[2, 'oct', .3], [3, 'up2', .34], [5, 'up1', .26]],
  [[0, 'dn', .4]], [[1, 'mir', .38]], [[4, 'same', .36], [8, 'same', .26]], [[1, 'dn1', .34], [2, 'dn2', .27], [3, 'dn3', .21]], [[4, 'oct2', .28]], [[0, 'up1', .26], [0, 'up2', .22]]];
const ghostNote = (m, P, how) => { if (how === 'oct') return fold(m + 12); if (how === 'oct2') return fold(m + 24); if (how === 'dn') return fold(m - 12); if (how === 'same') return m;
  const i = P.indexOf(m); if (i < 0) return fold(m + 12); if (how === 'mir') return P[P.length - 1 - i];
  if (how[0] === 'd') { const j = i - +how.slice(2); return j >= 0 ? P[j] : fold(P[j + P.length] - 12) }   // dn1 · dn2 · dn3: the chord tones below
  const j = i + (how === 'up2' ? 2 : 1); return j < P.length ? P[j] : fold(P[j - P.length] + 12) };
function emitStep(n, t0, step, L, P, order, shape, pk, note, event, tAt) { const grid = L.grid, ch = S.chance || 0;
  const did0 = R.DIRECTIONS[S.dir].id, own = MM[did0] ? machOwn(did0, L.lanes[0].n) : false, lineMono = MM[did0] && (labNow() ? labTweak(labNow()).mono : monoNow());   // (a MONO line under a machine: no extra lanes cutting into it)
  L.lanes.forEach((ln, li) => { const pos = n % ln.n; if (li > 0 && lineMono) return; const isM = li === 0 && !!MM[did0], rest = p => !!(ch && p !== 0 && hashU(p * 3 + 1 + S.machSeed % 997) < ch * .035), heard = !!((ln.hits[pos] || (li === 0 && own)) && !(li === 0 && rest(pos)));
    if (!heard && !isM) return;   // (Build 60) a machine is clocked on every step, heard or not, so its register keeps time with the bar   // (Build 51: by the step's place in the figure — so the loop you like comes round again)
    const accent = R.accent(grid, n % grid); let notes, idx, pi = -1;
    let mv = 1, tide = 0, second, hold = false, mgate = 0, mpan, mrat = 0; const did = li === 0 ? R.DIRECTIONS[S.dir].id : '';
    if (isM) { const r = machStep(did, n, pos, P, ln.n, heard, t => { const p = t % ln.n; return !!((ln.hits[p] || own) && !rest(p)) }); if (!r || !heard) return; notes = r.notes; second = r.second;
      if (!notes.length) { if (second === undefined) return; notes = [second]; second = undefined } idx = r.idx; pi = pos; mv = r.vel; tide = r.tide || 0; hold = !!r.hold; mgate = r.gate || 0; mpan = r.pan; mrat = r.ratchet || 0 }   // a MACHINE plays this step (gate = a tie in steps · pan · ratchet = a drum-roll)   // a MACHINE plays this hit
    else if (li === 0) { notes = pk.next(did, P, order); pi = pk.i - 1; idx = P.indexOf(notes[0]); if (ln.leap && pos % 6 === 2) notes = notes.map(m => fold(m + 12));
      if (S.drift && notes.length === 1 && idx >= 0) { const st = leakOf(); if (pos === 0 && n > 0 && hashU(n * 23 + 9) < driftP(S.drift)) { const j = Math.floor(hashU(n * 29 + 2) * ln.n); st.leak[j % 64] = clamp(st.leak[j % 64] + (hashU(n * 31) < .5 ? -1 : 1), -2, 2) }   // DRIFT on a plain direction: the figure slowly morphs
        const lk = st.leak[pos % 64]; if (lk) { idx = clamp(idx + lk, 0, P.length - 1); notes = [P[idx]] } } }
    else { idx = li === 1 ? P.length - 1 : 0; notes = [fold(P[idx] + (li === 2 ? 12 : 0))] }
    const gate0 = [.85, 2.6, .7][S.engine] * step * R.GATES[S.gate], gate = mgate ? Math.max(gate0, mgate * step * .96) : gate0, rat = ch && li === 0 && hashU(pos * 3 + 2 + S.machSeed % 997) < ch * .045 ? 2 + Math.floor(hashU(pos * 3 + 3 + S.machSeed % 997) * Math.min(3, 1 + ch / 4)) : 0, reps = Math.max(ln.ratchet && pos % ln.ratchet === 1 ? 2 : 1, Math.min(4, rat), Math.min(4, mrat));
    const shp = tide ? [clamp(shape[0] + tide, 0, 10), shape[1], shape[2], shape[3]] : shape;   // (BERLIN's filter tide)
    for (let r = 0; r < reps; r++) { const t = t0 + r * step / reps, vel = (li ? .58 : accent * mv) * (r ? .72 : 1);
      notes.forEach(m => { const k = notes.length > 1 ? P.indexOf(m) : idx; note(t, m, vel, (hold ? Math.max(gate, step * 1.08) : gate) / reps, {shape: shp, pan: mpan !== undefined ? mpan : panFor(li, Math.max(0, k), P.length)}) });   // (a slide holds into the next note)
      if (second !== undefined) note(t, second, vel * .86, gate / reps, {shape: shp, pan: mpan !== undefined ? -mpan : (-panFor(li, Math.max(0, idx), P.length) || .5), ghost: true});   // PHASE's second voice, on the other side
      if (event) event({t, lane: li, idx: Math.max(0, idx), vel, midi: notes[0], pi, slot: S.slot, pos, n: P.length}) }
    if (li === 0 && S.ghost && tAt) { const gp = -panFor(li, Math.max(0, idx), P.length) || .4; for (const [ds, how, lv] of GHOST_PLAN[S.ghost]) { const tg = tAt(n + ds); notes.forEach(m => note(tg, ghostNote(m, P, how), lv * accent, gate * .9, {shape, pan: gp, ghost: true})) } } }) }
/* EXPORT (Zac 12-16): the loop that is playing, as files for a DAW — a perfectly cut audio loop and the same notes as MIDI. The loop is rendered
   twice over and the second time is kept, so the echoes and tails of its end already lie under its start and it loops without a seam. Only the
   instrument's own sound engine is in the render: the intro and menu sound effects never pass through here. */
const EXPORT_BARS = [1, 2, 4, 8];
function loopPlan() { const L = R.lanesFor(S.pattern, S.cx, S.poly), grid = L.grid, step = stepSeconds(grid, true), perBar = Math.round(grid / R.RATES[S.rate].mul), bars = EXPORT_BARS[S.exportBars], barSec = perBar * step; return {L, grid, step, perBar, bars, barSec, secs: bars * barSec} }
function exportName() { const b = EXPORT_BARS[S.exportBars], safe = x => x.replace(/×/g, 'x').replace(/♯/g, '#').replace(/♭/g, 'b').replace(/[^A-Za-z0-9#]+/g, '-').replace(/^-|-$/g, '');
  const tonal = S.auto && S.slots.length > 1 ? T.keyName(S.key, S.mode).split(' ')[0] + (S.mode ? 'm' : '') : chordName();   // chords that step on by themselves: the file is named by the key; one chord: by the chord
  return 'ARPCADE_' + safe(labNow() ? labNow().name : AU.ENGINES[S.engine].sounds[S.sound[S.engine]].name) + '_' + safe(tonal) + '_' + S.bpm + 'bpm_' + b + (b > 1 ? 'bars' : 'bar') }
/* (Build 60) the notes a setting plays over some bars, without a sound — for the audits that choose and check the FACTORY's pattern numbers.
   The machine starts fresh from its pattern number (as when a preset loads) and plays on a copy of its memory. */
function simNotes(bars) { const L = R.lanesFor(S.pattern, S.cx, S.poly), perBar = Math.round(L.grid / R.RATES[S.rate].mul), keepM = JSON.stringify(mst), slot0 = S.slot, out = [], P = pool(), order = drawnOrder(), pk = new R.Picker(), shape = shapeNow();
  mst.key = ''; for (let k = 0; k < bars * perBar; k++) emitStep(k, k, 1, L, P, order, shape, pk, (t, m, v, d, o) => out.push({k, t, m, v, d, g: o && o.ghost ? 1 : 0}), null, j => j);
  const o = JSON.parse(keepM); for (const q in mst) delete mst[q]; Object.assign(mst, o); S.slot = slot0; return {notes: out, perBar, P} }
let renderHold = null; const renderRelease = () => { if (!renderHold) return; S.drift = renderHold.d; renderHold = null };
async function renderLoop() { const keepM = JSON.stringify(mst); try { return await renderLoop1() } finally { renderRelease(); const o = JSON.parse(keepM); for (const k in mst) delete mst[k]; Object.assign(mst, o) } }   // (an EXPORT plays the machine on a copy of its memory; the live one picks up exactly where it was)   // (an EXPORT plays the machine on a copy of its memory)
async function renderLoop1() { const {L, grid, step, perBar, bars, barSec} = loopPlan(), sr = 48000, n = Math.round(bars * barSec * sr), lead = .02, swing = swingNow(L, grid), mul = R.RATES[S.rate].mul, tick0 = 60 / S.bpm / (grid === 12 ? 3 : 4);
  const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext, oc = new OC(2, Math.round(lead * sr) + n * 2 + Math.round(.013 * sr), sr), oa = new AU.Audio(); oa.levelDb = S.level || 0; oa.tapeSpeed = () => 1; oa.build(oc); await oa.enableSynth(); if (au.limOn) await oa.enableLimiter(); oa.groove(grid === 12 ? 3 : 4, swing > .5); oa.setTempo(S.bpm); oa.drumsMuted = !!S.drumMute; for (const id in au.wets) oa.setWet(id, au.wets[id]);
  const slot0 = S.slot, shape = shapeNow(), notes = [], eng = S.engine, snd = S.sound[eng]; let P = pool(), order = drawnOrder();
  renderHold = {d: S.drift}; S.drift = 0;   // (Build 60) an EXPORT is the loop as it stands: DRIFT holds still, the machine plays a copy of its memory
  for (let pass = 0; pass < 2; pass++) { const pk = new R.Picker(), base = lead + pass * bars * barSec; let es = slot0, ecb = 0;
    for (let k = 0; k < bars * perBar; k++) { const sw = swingAt(k * mul, swing, tick0), t0 = base + k * step + sw;
      if (k % perBar === 0) { if (S.auto && S.slots.length > 1) { if (k > 0 && ++ecb >= barsOf(es)) { ecb = 0; es = (es + 1) % S.slots.length } S.slot = es; P = pool(); order = drawnOrder() } oa.bar(t0, barSec, step, 60 / S.bpm / (grid === 12 ? 3 : 2), swing > .5, tick0) }
      emitStep(k, t0, step, L, P, order, shape, pk, (t, m, v, d, o) => { oa.note(t, m, v, d, eng, snd, soundOpt(Object.assign({t0: base, bar: barSec}, o))); if (pass) notes.push({t: t - base, m, v, d: AU.holdFor(d, shape, 440 * Math.pow(2, (m - 69) / 12))}) }, null, j => base + j * step + swingAt(j * mul, swing, tick0)) } }
  S.slot = slot0; renderRelease();   // (the render walked the chords; the instrument is back on the one it was on)
  /* the loop is cut where the sound actually comes OUT (the limiter's look-ahead holds it back a couple of ms): the file starts exactly on its first note, in step with its MIDI */
  const buf = await oc.startRendering(), off = Math.round(lead * sr) + n + Math.round(oa.pathDelay() * sr), F = Math.min(960, n >> 3), ch = [0, 1].map(c => { const d = buf.getChannelData(c), out = d.slice(off, off + n);
    for (let i = 0; i < F; i++) { const w = (i + 1) / F; out[n - F + i] = out[n - F + i] * (1 - w) + d[off - F + i] * w } return out });   // the last 20 ms lean over onto the first time through, which is what the loop's first sample follows: the loop point is one unbroken wave
  return {sr, n, ch, notes, secs: bars * barSec} }
/* a 24-bit stereo WAV, written a slice at a time so the music that is playing never stumbles */
async function wav24(ch, sr) { const n = ch[0].length, out = new Uint8Array(44 + n * 6), v = new DataView(out.buffer), tag = (o, t) => { for (let i = 0; i < 4; i++) out[o + i] = t.charCodeAt(i) };
  tag(0, 'RIFF'); v.setUint32(4, 36 + n * 6, true); tag(8, 'WAVE'); tag(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 6, true); v.setUint16(32, 6, true); v.setUint16(34, 24, true); tag(36, 'data'); v.setUint32(40, n * 6, true);
  for (let i = 0, o = 44; i < n; i++) { for (let c = 0; c < 2; c++) { const x = Math.round(Math.max(-1, Math.min(1, ch[c][i])) * 8388607); out[o++] = x & 255; out[o++] = (x >> 8) & 255; out[o++] = (x >> 16) & 255 } if (i % 50000 === 49999) await new Promise(r => setTimeout(r, 0)) }
  return out }
/* the same notes as a standard MIDI file (one track, tempo included). A note that is struck again before it has ended is cut at the new strike, as a
   keyboard would send it. */
function midiFile(notes, secs, sig, ks) { const PPQ = 480, tick = t => Math.max(0, Math.round(t / (60 / S.bpm) * PPQ)), end = Math.max(1, tick(secs)), ev = [], open = {};
  [...notes].sort((a, b) => a.t - b.t).forEach(q => { const a = Math.min(end - 1, tick(q.t)), e = {a, b: Math.min(end, Math.max(a + 1, tick(q.t + q.d))), m: q.m, v: Math.max(1, Math.min(127, Math.round(q.v * 127)))};
    if (open[q.m] && open[q.m].b > a) open[q.m].b = a; if (open[q.m] && open[q.m].a === a) return; open[q.m] = e; ev.push(e) });
  const list = []; for (const e of ev) { if (e.b <= e.a) continue; list.push([e.a, 1, 0x90, e.m, e.v], [e.b, 0, 0x80, e.m, 0]) } list.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  const vlq = k => { const b = [k & 127]; while (k >>= 7) b.unshift((k & 127) | 128); return b }, us = Math.round(60e6 / S.bpm), trk = [0, 0xFF, 0x03, 7, 65, 82, 80, 67, 65, 68, 69, 0, 0xFF, 0x51, 3, us >> 16 & 255, us >> 8 & 255, us & 255, 0, 0xFF, 0x58, 4, (sig || [4, 2])[0], (sig || [4, 2])[1], 24, 8].concat(ks ? [0, 0xFF, 0x59, 2, ks[0] & 255, ks[1] ? 1 : 0] : []);
  let last = 0; for (const e of list) { trk.push(...vlq(e[0] - last), e[2], e[3], e[4]); last = e[0] } trk.push(...vlq(Math.max(0, end - last)), 0xFF, 0x2F, 0);
  const L4 = k => [k >>> 24 & 255, k >>> 16 & 255, k >>> 8 & 255, k & 255]; return new Uint8Array([0x4D, 0x54, 0x68, 0x64, ...L4(6), 0, 0, 0, 1, PPQ >> 8, PPQ & 255, 0x4D, 0x54, 0x72, 0x6B, ...L4(trk.length), ...trk]) }
/* hand the files over: the Android app saves them to Downloads/ARPCADE, the iPhone app opens the share sheet, a phone's browser shares them, and a
   computer's browser downloads them */
async function deliver(files) { const b64 = async f => { let out = ''; for (let i = 0; i < f.bytes.length; i += 24000) { out += btoa(String.fromCharCode.apply(null, f.bytes.subarray(i, i + 24000))); if ((i / 24000) % 8 === 7) await new Promise(r => setTimeout(r, 0)) } return out };
  if (window.ArpNative && ArpNative.save) { let ok = true; for (const f of files) ok = ArpNative.save(f.name, f.type, await b64(f)) === 'ok' && ok; return ok ? 'SAVED TO DOWNLOADS' : 'COULD NOT SAVE' }
  const ios = window.webkit && webkit.messageHandlers && webkit.messageHandlers.arpExport; if (ios) { const list = []; for (const f of files) list.push({name: f.name, b64: await b64(f)}); ios.postMessage({files: list}); return 'CHOOSE WHERE TO SEND IT' }
  const fl = files.map(f => new File([f.bytes], f.name, {type: f.type}));
  if (window.matchMedia && matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({files: fl})) { try { await navigator.share({files: fl}); return 'SHARED' } catch (e) { if (e && e.name === 'AbortError') return 'CANCELLED' } }
  for (const f of fl) { const a = document.createElement('a'), u = URL.createObjectURL(f); a.href = u; a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 30000); await new Promise(r => setTimeout(r, 400)) }
  return 'SAVED TO DOWNLOADS' }
/* the bar as a time signature [beats, 2^n note]: every groove is 4/4 except ODD METER, whose 14-step bar is 7/8 — at every RATE (2.45.1: a bar is
   a bar; RATE only changes how many arp notes fall in it). TRIPLET is 4/4 played in triplets (the tempo counts quarter notes) */
const timeSig = () => R.PATTERNS[S.pattern].grid === 14 ? [7, 3] : [4, 2];
async function exportLoop() { const r = await renderLoop(), name = exportName(); return {name, secs: r.secs, sr: r.sr, n: r.n, ch: r.ch, notes: r.notes, wav: await wav24(r.ch, r.sr), mid: midiFile(r.notes, r.secs, timeSig(), notesOn() ? null : [T.keySig(S.key, S.mode), S.mode])} }   // (the key signature when the chords are in a key; NOTES has a root, not a key)
async function exportNow() { if (S.exporting) return; S.exporting = true; S.exportMsg = 'RENDERING'; S.exportMsgUntil = Infinity;
  try { const x = await exportLoop(); S.exportMsg = await deliver([{name: x.name + '.wav', type: 'audio/wav', bytes: x.wav}, {name: x.name + '.mid', type: 'audio/midi', bytes: x.mid}]) } catch (e) { S.exportMsg = 'COULD NOT EXPORT'; A.exportError = String(e && e.message || e) }
  S.exporting = false; S.exportMsgUntil = nowS() + 4 }
function schedule() {
  // the echoes are counted in the groove's own steps (a note you try with Y while stopped echoes in time too)
  { const G = R.lanesFor(S.pattern, S.cx, S.poly); au.groove(G.grid === 12 ? 3 : 4, swingNow(G, G.grid) > .5) }
  if (!S.playing) return;
  const L = R.lanesFor(S.pattern, S.cx, S.poly), grid = L.grid, step = stepSeconds(grid), swing = swingNow(L, grid), tick = tickSec(grid), mul = R.RATES[S.rate].mul, perBar = Math.round(grid / mul);   // perBar: the arp's steps in one bar of the groove (HALF half as many, DOUBLE twice)
  const now = au.now(), horizon = now + .2;   // 200 ms ahead: handheld timers can stall ~100 ms
  diag.calls++; const gap = performance.now() - diag.lastCall; if (diag.lastCall) diag.maxGap = Math.max(diag.maxGap, gap); diag.lastCall = performance.now();
  // a stall (device busy) must never be "caught up" by firing every missed note at once — skip ahead cleanly instead
  if (nextT < now - .03) { const missed = Math.ceil((now - nextT) / step); diag.skipped += missed; stepNo += missed; nextT += missed * step }
  /* ONE CLOCK (2.26.1, Zac 12-15: "I switch RATE to HALF mid beat, and now the beat sounds off BPM"): the drums' sixteenths are the master clock
     (it runs even with the drums off). When RATE, the groove's grid or the tempo changes, the arp's next step is moved onto that clock: the
     first step of the new length that falls on the master grid counted from the current bar line — so the two can never drift apart. */
  { const key = S.rate + '/' + grid + '/' + S.bpm; if (clockKey && key !== clockKey && drumT > 0) { const [r0, g0, b0] = clockKey.split('/').map(Number);
      /* a new TEMPO keeps the place in the bar (2.45.1 — the re-count below, used for a tempo too, dropped a step on nearly every BPM press and a held
         BPM arrow silenced the arp): the next tick stays where it is, the arp keeps its distance from it in ticks, everything after runs at the new speed */
      if (b0 !== S.bpm) { const nt = 60 / S.bpm / (g0 === 12 ? 3 : 4), k = nt / clockTick, T0 = Math.min(nextT, drumT); nextT = T0 + (nextT - T0) * k; drumT = T0 + (drumT - T0) * k; clockTick = nt }   // (the pivot is whichever comes first, the arp's next step or the next tick: all before it at the old speed, all after at the new)
      /* a new GRID or RATE: both re-counted from the bar line the drums are in (an arp step that falls just before it stays in the old bar) */
      if (r0 !== S.rate || g0 !== grid) { const bar = drumT - (drumNo % clockGrid) * clockTick, nd = Math.ceil((drumT - bar) / tick - 1e-6); drumNo = nd; drumT = bar + nd * tick;
        let n = Math.ceil((nextT - bar) / step - 1e-6); nextT = bar + n * step; while (n < 0) n += perBar; stepNo = n } }
    clockKey = key; clockTick = tick; clockGrid = grid }
  let P = pool(), order = drawnOrder(); const shape = shapeNow();
  while (nextT < horizon) {
    const snap = {nt: nextT, pi: picker.i, pw: picker.walk, ps: picker.seed, bar: barNo, slot: S.slot, cb: chordBars};   // (Build 49) where this step began: a new sound can play it again
    const sw = swingAt(stepNo * mul, swing, tick), t0 = nextT + sw;   // the arp's swing, read off the shared grid
    if (stepNo % perBar === 0) { if (S.auto && S.slots.length > 1 && barNo > 0 && ++chordBars >= barsOf(S.slot)) { chordBars = 0; S.slot = (S.slot + 1) % S.slots.length; P = pool(); order = drawnOrder() }   // the chords step on by themselves
      barNo++; barTimes.push(t0); au.bar(t0, perBar * step, step, 60 / S.bpm / au.tapeSpeed() / (grid === 12 ? 3 : 2), swing > .5, tick) }   // each bar line: REPEAT and TREMOLO are planned for this bar, on its grid
    stepLog.push(Object.assign({t: t0, n: stepNo, grid, dur: step}, snap));
    emitStep(stepNo, t0, step, L, P, order, shape, picker, (t, m, v, d, o) => au.note(t, m, v, d, S.engine, S.sound[S.engine], soundOpt(o)), e => events.push(e), k => nextT + (k - stepNo) * step + swingAt(k * mul, swing, tick));
    nextT += step; stepNo++;
  }
  { const ds = 60 / S.bpm / 4 / au.tapeSpeed(), B = S.drums ? BEATS[S.drums].lv[S.drumLv] : null;   // (ds: a sixteenth — how long a swell or a reverse lasts)   // the drums keep the tempo's own sixteenths, whatever RATE the arp is at (and with the drums off this clock still runs, silently)
    if (drumT < now - .03) { let b0 = nextT - (stepNo % perBar) * step; while (b0 > now) b0 -= perBar * step; drumNo = Math.max(0, Math.ceil((now - b0) / tick - 1e-6)); drumT = b0 + drumNo * tick }   // (re)joined on the arp's bar line, on the arp's grid
    const sk = !!(S.drums && BEATS[S.drums].soft);   // the soft kit
    if (!!au.drumsMuted !== !!S.drumMute) au.muteDrums(!!S.drumMute);
    while (drumT < horizon) { const qi = drumNo % grid, q = drumStep(grid, qi), t = drumT + swingAt(qi, swing, tick); if (!B) { drumT += tick; drumNo++; continue } if (B.k.includes(q)) au.drum(t, 0, kickVel(q), 0, sk); if (B.c.includes(q)) au.drum(t, 12, 1, 0, sk); if (B.s.includes(q)) au.drum(t, 1, 1, 0, sk); if (B.g.includes(q)) au.drum(t, 1, .28, 0, sk); if (B.h.includes(q) && !B.o.includes(q)) au.drum(t, 2, q % 4 === 2 ? 1 : q % 2 === 0 ? .7 : .4, 0, sk);   // (Build 55: on one step the open hat wins)
      if (B.o.includes(q)) au.drum(t, 3, .8, 0, sk); if (B.y.includes(q)) au.drum(t, 4, q % 4 === 0 ? .9 : .65, 0, sk);
      if (B.t.includes(q)) au.drum(t, 5, .55 + .45 * ((drumNo * 7919) % 13) / 13, 0, sk); if (B.w.includes(q)) au.drum(t, 6, 1, ds * 4, sk); if (B.f.includes(q)) au.drum(t, 7, 1, 0, sk);
      if (B.u.includes(q)) au.drum(t, 8, .9, 0, sk); if (B.v.includes(q)) au.drum(t, 9, .85, 0, sk); if (B.j.includes(q)) au.drum(t, 10, .8, 0, sk); if (B.r.includes((q + 2) % 16)) au.drum(t, 11, 1, ds * 2, sk);   // a reverse written on step q starts two steps before it and is cut right on q
      drumT += tick; drumNo++ } }
  while (events.length && events[0].t < au.now() - 2) events.shift();
  while (barTimes.length > 8) barTimes.shift();
  while (stepLog.length && stepLog[0].t < au.now() - 2) stepLog.shift();
}
let schedErr = ''; setInterval(() => { try { schedule() } catch (e) { const m = String(e && e.stack || e).slice(0, 300); if (m !== schedErr) { schedErr = m; A.log('ERROR schedule', m); logFlush() } } }, 25);
/* diagnostics: in the Android app, every 5 s the device logs how the clock, sound and drawing are keeping up (read with adb logcat) */
const diag = {calls: 0, lastCall: 0, maxGap: 0, skipped: 0};
/* the audio clock should move as fast as the wall clock. If it crawls while the sound system says it is running, the device's sound thread is
   choking — the "stuck broken loop" kind of trouble — and that goes in the log, with what was playing. */
let hw = {wall: 0, ct: 0, n: 0, skip: 0, gap: 0, slow: 0};
setInterval(() => { const ac = au.ac; if (!ac) return; const w = performance.now() / 1000, ct = ac.currentTime;
  if (hw.wall && ac.state === 'running' && !document.hidden) { const rate = (ct - hw.ct) / (w - hw.wall);
    if (rate < .85 || rate > 1.15) { hw.slow++; A.log('audio-clock', {rate: +rate.toFixed(2), state: ac.state, playing: S.playing, fx: Object.keys(au.wets).filter(k => au.wets[k] !== 0), voices: au.voices ? au.voices.length : 0}) } }
  hw.wall = w; hw.ct = ct; hw.skip += diag.skipped; hw.gap = Math.max(hw.gap, diag.maxGap); diag.skipped = 0; diag.maxGap = 0;
  if (S.playing && ++hw.n % 6 === 0) { const p = A.perf || {n: 0, sum: 0, max: 0};
    A.log('health', {state: ac.state, sr: ac.sampleRate, out: Math.round((ac.outputLatency || ac.baseLatency || 0) * 1000), bpm: S.bpm, eng: S.engine, snd: S.sound[S.engine], cx: S.cx, skipped: hw.skip, timerGap: Math.round(hw.gap), frameMs: p.n ? +(p.sum / p.n).toFixed(1) : 0, voices: au.voices ? au.voices.length : 0, fx: Object.keys(au.wets).filter(k => au.wets[k] !== 0).map(k => k + ' ' + au.wets[k]), slowClock: hw.slow}); hw.skip = 0; hw.gap = 0; hw.slow = 0 } }, 5000);
if (/[?&]native/.test(location.search)) setInterval(() => {
  const ac = au.ac, p = A.perf || {n: 0, sum: 0, max: 0};
  console.log('ARPDIAG ' + JSON.stringify({playing: S.playing, engine: S.engine, sound: S.sound[S.engine], cx: S.cx, fxOn: Object.keys(au.wets).filter(k => au.wets[k] !== 0),
    audio: ac ? ac.state : 'none', sr: ac && ac.sampleRate, baseMs: ac && Math.round((ac.baseLatency || 0) * 1000), outMs: ac && Math.round((ac.outputLatency || 0) * 1000),
    voices: au.voices ? au.voices.length : 0, skippedSteps: diag.skipped, timerMaxGapMs: Math.round(diag.maxGap), frameAvgMs: p.n ? +(p.sum / p.n).toFixed(1) : 0, artMs: +artMs.toFixed(1), artHalf, frameMaxMs: Math.round(p.max), frames: p.n}));
  diag.maxGap = 0; diag.skipped = 0; if (A.perf) { A.perf.n = 0; A.perf.sum = 0; A.perf.max = 0 }
}, 5000);
/* RANGE: three keyboards, each set to any octave (-3 … +3) or OFF. The arp plays the chord in every octave that's on. */
const OCT_MIN = -3, OCT_MAX = 3;
const fold = n => { while (n < 21) n += 12; while (n > 108) n -= 12; return n };   // every note stays on the piano (A0–C8): nothing sub-audible, nothing past hearing
/* the keyboards the arp plays through (a RANGE change is set, and heard, the moment it is made) */
function octPool(chord, shift) { const out = []; for (const o of S.octs) if (o !== null) for (const n of chord) out.push(fold(n + 12 * o + (shift || 0)));
  return [...new Set(out)].sort((a, b) => a - b) }
/* AS DRAWN: the chord in the order its notes were placed, through every keyboard that's on (keyboard 1's octave first) */
function drawnOrder() { const ord = notesOn() ? S.notes.map(n => n - 12) : S.orders[S.slot]; if (!ord.length) return []; const out = [];   // (NOTES an octave down, like chordNow)
  for (const o of S.octs) if (o !== null) for (const n of ord) out.push(fold(n + 12 * o + SHIFT[S.engine])); return out }
const octName = o => o === null ? 'OFF' : (o > 0 ? '+' + o : String(o));
function octStep(d) { const i = S.octSel, cur = S.octs[i]; let nx;
  if (cur === null) nx = d > 0 ? OCT_MIN : null; else nx = cur + d < OCT_MIN ? null : Math.min(OCT_MAX, cur + d);
  if (nx === null && S.octs.filter((o, k) => k !== i && o !== null).length === 0) return;   // at least one keyboard stays on
  S.octs[i] = nx }
/* ───────── THE MENU'S CONTROLS (the two-level menu law, 2.36 — see press()) ─────────
   Every page is a list of controls, in reading order. pick: a choice (n options) · value: something that turns · act: a button · saves: the slots.
   box = where it sits on the page [x, y, w, h], from the page's corner — the white frame, and what a finger or the mouse hits. */
const macro = (n, k) => ({n, get: () => shapeNow()[k], step: d => { const sh = shapeNow(), v = clamp(sh[k] + d, 0, 10); if (v === sh[k]) return; sh[k] = v }, repeat: true});
const OCTS = [-3, -2, -1, 0, 1, 2, 3, null];
/* ENGINE page (Build 62, Zac 12-17: "line up the engines screen left. then a list of all 9 engine sounds top to bottom. MONO/POLY on the bottom"):
   the three worlds stacked down the left, the nine sounds in one column beside them, MONO | POLY across the bottom */
const ENG_X = 6.5, ENG_Y = 18.9, ENG_W = 56, ENG_H = 42.6, ENG_GAP = 4.6, SND_X = 69.75, SND_W = 123.5, SND_Y = 18.9, SND_ROW = 9.4, VOICE_Y = 144.6, VOICE_H = 11.3, ERATE_Y = 161, ERATE_P = (123.5 + 1.3) / 10;   // (ERATE_P: one rating box and its gap, ten across the sounds' column)   // (Build 62, the menu law · 03-Engine) (Build 65: thirteen sounds — the rows 9.4 apart, the three engine cards ending level with VOICE, the RATE bar under both)
const pickOf = (n, count, get, put, box, more) => Object.assign({n, k: 'pick', count, get, put, box}, more || {});
const CTL = {
  RESET: [{n: 'RESET', k: 'act', act: () => resetAll(), box: () => [48, 0, 104, 106], noFrame: true}],   // (Build 62, the menu law · 01-Reset) the radar
  LAB: [pickOf('ENGINE', () => 3, () => S.labEng, i => { S.labEng = i; labPick(S.labSel[i]) }, () => [2, -2, PW - 4, 15]),
        {n: 'PATCHES', k: 'lab', box: () => [4.5, 25, PW - 9, 98.5], hit: (x, y) => { const r = Math.floor((y - 27.1) / 10.5); return r < 0 || r >= 9 ? -1 : S.labTop + r }},
        {n: 'RATE', k: 'rate', box: () => [4.5, 152, PW - 9, 12], hit: (x, y) => clamp(Math.ceil((x - 28.9) / 16.4), 0, 10)}],
  ENGINE: [pickOf('ENGINE', () => 3, () => S.engine, i => { S.engine = i }, () => [ENG_X - 2, ENG_Y - 2, ENG_W + 4, 3 * ENG_H + 2 * ENG_GAP + 4], {done: () => glitch(.7), grid: {rows: 3}, hit: (x, y) => x > ENG_X + ENG_W + 2 ? -1 : clamp(Math.floor((y - ENG_Y) / (ENG_H + ENG_GAP)), 0, 2)}),
           /* VOICE (Zac 12-16): MONO or POLY for this engine, right under the engine cards (12-16: "bad use of space" — the sounds then fill
              the rest of the page) — ▼ from the engines, ◀▶ flips it, a click on a half picks it */
           pickOf('VOICE', () => 2, () => monoNow() ? 0 : 1, i => { S.mono[S.engine][S.sound[S.engine]] = 1 - i }, () => [SND_X, VOICE_Y, SND_W, VOICE_H], {stop: true, hit: (x, y) => y < VOICE_Y || y > VOICE_Y + VOICE_H || x < SND_X ? -1 : x < SND_X + SND_W / 2 ? 0 : 1}),
           pickOf('SOUND', () => NSOUND.length, () => S.sound[S.engine], i => { S.sound[S.engine] = i }, () => [SND_X, SND_Y, SND_W, NSOUND.length * SND_ROW], {grid: {rows: NSOUND.length}, rateOf: () => ['snd', sndNow()], hit: (x, y) => { if (x < SND_X) return -1; const r = Math.floor((y - SND_Y) / SND_ROW); return r < 0 || r >= NSOUND.length ? -1 : r }}),
           {n: 'RATE', k: 'rate', box: () => [SND_X, ERATE_Y - 2.5, SND_W, 11.5], hit: (x, y) => clamp(Math.ceil((x - SND_X) / ERATE_P), 0, 10), by: d => rateBy('snd', sndNow(), d), set: v => rateSet('snd', sndNow(), v)}],   // (Build 65) the sound's rating

  SOUND: [pickOf('SOUND', () => NSOUND.length, () => S.sound[S.engine], i => { S.sound[S.engine] = i }, () => [6.5, 82.9, 186.75, 19.7], {word: () => AU.ENGINES[S.engine].sounds[S.sound[S.engine]].name}),
          ...['TONE', 'PUNCH', 'ATTACK', 'TAIL'].map((n, k) => Object.assign(macro(n, k), {k: 'value', box: () => [[19.5, 50, 146.5, 180][k] - 15, 108, 30, 44]})),   // (Build 62) mirrored round LEVEL
          /* (Build 60) LEVEL: how loud this preset sits, -12 … +6 dB — the FACTORY presets use it to sit at one loudness, and it is saved with yours */
          pickOf('LEVEL', () => 19, () => S.level + 12, i => { S.level = i - 12; au.setLevel(S.level) }, () => [83, 108, 34, 44], {word: () => lvTxt(S.level), stop: true})],
  PATTERN: [pickOf('GROOVE', () => R.PATTERNS.length, () => S.pattern, i => { S.pattern = i }, () => [2, -2, PW - 4, 15]),   // SIMPLE (the header)
            pickOf('COMPLEX', () => MACH_IDS.length + 1, () => { const m = machOn(); return m ? MACH_IDS.indexOf(m) + 1 : 0 }, i => { const m = machOn(); if (i === 0) { if (m) S.dir = S.dirSimple || 0 } else { if (!m) S.dirSimple = S.dir; S.dir = R.DIRECTIONS.findIndex(d => d.id === MACH_IDS[i - 1]) } mst.key = '' }, () => [6.5, 36, 122.5, 17.5]),
            pickOf('PATTERN', () => 99, () => (S.machSeed - 1) % 99, i => { S.machSeed = i + 1; mst.key = '' },   /* (Build 62, Zac 12-17: "1 to 9999 is way too many numbers. do 1-99") */ () => [134.5, 36, 58.5, 17.5]),   // (Build 60) the machine's pattern number: no hidden ingredient
            ...[['RATE', 3, 'rate'], ['GATE', 11, 'gate'], ['SWING', 8, 'swing']].map(([n, c, key], i) => pickOf(n, () => c, () => S[key], v => { S[key] = v }, () => [6.5 + i * 64, 79, 58.5, 38.5])),
            /* COMPLEXITY 1–8 (Zac 12-16: "i should be able to click on complexity too ... on a device ... click complexity as a box and change the dial 1-8"):
               a click or a finger on a bar sets that level; on a controller ▲▼ reach it and ◀▶ step it, stopping at 1 and 8 */
            pickOf('COMPLEXITY', () => 8, () => S.cx - 1, i => { S.cx = i + 1 }, () => [4.5, 121, PW - 9, 57], {stop: true, hit: (x, y) => y < 150 ? -1 : clamp(Math.floor((x - 6.5) / 23.6), 0, 7)})],   // (Build 62) the value under its name, the bars below (Zac 12-17)
  DIRECTION: [pickOf('DIRECTION', () => nSimple(), () => machOn() ? (S.dirSimple || 0) : S.dir, i => { S.dir = i; S.dirSimple = i; mst.key = '' }, () => [6.5, 137, 122.5, 18], {word: () => R.DIRECTIONS[machOn() ? (S.dirSimple || 0) : S.dir].name}),   // (Build 60) a choice here hands the notes back to SIMPLE
              /* (Build 50) how the figure lives over time: POLYMETER · CHANCE · GHOSTS, the same three boxes as RATE · GATE · SWING */
              pickOf('POLYMETER', () => 4, () => S.poly, i => { S.poly = i }, () => [6.5, 92, 58.5, 37.5]),
              pickOf('CHANCE', () => 11, () => S.chance, i => { S.chance = i }, () => [70.5, 92, 58.5, 37.5]),
              pickOf('GHOSTS', () => GHOSTS.length, () => S.ghost, i => { S.ghost = i }, () => [134.5, 92, 58.5, 37.5]),
              /* (Build 51) DRIFT, the one big knob: 0 = LOCKED, up = it evolves */
              pickOf('DRIFT', () => 11, () => S.drift, i => { S.drift = i }, () => [134.5, 137, 58.5, 18])],
  RANGE: [0, 1, 2].map(r => pickOf('KEYBOARD ' + (r + 1), () => 8, () => OCTS.indexOf(S.octs[r]), i => { S.octs[r] = S.octs[r] === null && OCTS[i] !== null ? 0 : OCTS[i] }, () => [6.5, 12.25 + r * 31, 186.5, 26.6],   // (Build 62, the menu law · 09-Range)   // (Build 53) a keyboard switched on comes in at 0
          {ok: i => OCTS[i] !== null || S.octs.some((o, k) => k !== r && o !== null), upIsMore: true})),   // at least one keyboard stays on · ▲ = an octave up (Zac 12-15: they were the wrong way round)
  TEMPO: [Object.assign({n: 'BPM', k: 'value', get: () => S.bpm, step: (d, rep) => setBpm(rep === false ? (d > 0 ? Math.floor(S.bpm / 10) * 10 + 10 : Math.ceil(S.bpm / 10) * 10 - 10) : S.bpm + d), repeat: true},   /* (Build 50, Zac 12-16: "clicks on the DPAD for tempo changes should move in intervals of 10") a click jumps to the next ten, a held arrow glides one at a time */ {box: () => [6.5, 24, 187, 86]}), {n: 'TAP', k: 'act', act: () => tapTempo(), box: () => [81, 133.2, 37.7, 16]}],
  DRUMS: [pickOf('BEAT', () => BEATS.length, () => S.drums, i => { S.drums = i }, () => [6.5, 86, 90.5, 17.5]), pickOf('LEVEL', () => 3, () => S.drumLv, i => { S.drumLv = i }, () => [103, 86, 90.5, 17.5]),   // (Build 62, the menu law · 11-Drums)
          ...DRUM_KNOBS.map((n, k) => ({n, k: 'value', repeat: true, get: () => S.dfx[k], step: d => { const v = clamp(S.dfx[k] + d, k ? 0 : -10, 10); if (v !== S.dfx[k]) { S.dfx[k] = v; au.setDrumFx(k, v) } }, box: () => [100 + (k - 1.5) * 46 - 15, 108, 30, 44]}))],
  /* a new key: everything moves with it — a progression is built again in the new key, your own chords shift by the same distance (and so do the
     ones tucked away). A new scale: a progression becomes the one in the same place of the other list (POP ↔ EPIC); your own chords stay as written. */
  CHORDS: [pickOf('KEY', () => 12, () => S.key, i => { S.key = i }, () => [6.5, 26, 87, 36], {done: old => { if (S.key === old) return; const dk = ((S.key - old + 18) % 12) - 6;
              if (S.ownChords) S.ownChords = moveChords(S.ownChords.slots, S.ownChords.orders, dk);
              if (progActive()) applyProg(true); else { const mv = moveChords(S.slots, S.orders, dk); S.slots = mv.slots; S.orders = mv.orders } }}),
           pickOf('MODE', () => 2, () => S.mode, i => { S.mode = i }, () => [106.5, 26, 87, 36], {done: old => { if (S.mode === old) return;
              if (progActive()) { const au0 = S.auto; S.progIdx = Math.min(S.progIdx, T.progsFor(S.mode).length - 1); applyProg(); S.auto = au0 } else S.progIdx = -1 }}),
           /* PROGRESSION (2.36): the first entry is YOUR OWN CHORDS. Turning onto a preset tucks your own chords away; turning back to the first
              entry brings them back exactly — so browsing presets can never lose what you wrote */
           pickOf('PROGRESSION', () => T.progsFor(S.mode).length + 1, () => progActive() ? S.progIdx + 1 : 0, i => {
             if (i === 0) { S.cbars = []; if (S.ownChords) { S.slots = S.ownChords.slots.map(c => c.slice()); S.orders = S.ownChords.orders.map(o => o.slice()); S.slot = 0; S.ownChords = null } S.progIdx = -1 }
             else { stashOwn(); S.progIdx = i - 1; applyProg() } }, () => [6.5, 78, 187, 20]),
           {n: 'EDIT', k: 'act', act: () => { S.screen = 'chords'; S.cursor = S.slots[S.slot][0] || 60 }, box: () => { const a = chordRect(0), b = chordRect(S.slots.length - 1); return [6.5, a[1] - 2, 187, b[1] + b[3] - a[1] + 4] },
            tap: (x, y) => { if (!cbShown) return false; for (let i = 0; i < S.slots.length; i++) { const [cx, cy, w] = chordRect(i);
              if (x >= cx + w - 12 && x <= cx + w && y >= cy && y <= cy + 9) { cbFill(); S.cbars[i] = S.auto ? S.cbars[i] % 8 + 1 : S.cbars[i]; S.auto = true; chordBars = 0; S.ctl = CTL.CHORDS.findIndex(q => q.k === 'cbars'); return true } } return false }},
           {n: 'BARS PER CHORD', k: 'cbars', get: () => JSON.stringify([S.auto, S.cbars]), box: () => [6.5, 143, 187, 26], hit: (x, y) => { const u = x - 45.75; return u < 0 || u >= 108.5 || y < 152 ? -1 : Math.floor(u / 21.7) },
            put: h => { chordBars = 0; if (h === 0) S.auto = false; else { const v = [1, 2, 4, 8][h - 1]; S.auto = true; S.prog = v; S.cbars = S.slots.map(() => v) } }}],   // (Build 54) the chips: every chord at once · grabbed: ◀▶ a chord, ▲▼ its bars   // BARS PER CHORD (Zac 12-15: "a BARS TO TRANSITION box"): OFF · 1 · 2 · 4 · 8
  NOTES: [pickOf('ARP PLAYS', () => 2, () => S.src, i => { S.src = i; if (i && !S.notes.length) toast('LIGHT SOME NOTES') }, () => [2, -2, PW - 4, 15]),
          {n: 'KEYS', k: 'keys', box: () => [4.5, 24, PW - 9, 66], step: d => { S.ncur = clamp(S.ncur + d, 0, 23) }, hit: (x, y) => notesKeyAt(x, y),
           toggle: i => { const m = NOTES_LO + i, j = S.notes.indexOf(m); if (j >= 0) S.notes.splice(j, 1); else if (S.notes.length < MAX_LIT) { S.notes.push(m); S.src = 1 } else return toast('TWELVE NOTES AT MOST');
             S.ncur = i; if (!S.notes.length) S.src = 0; au.note(au.now() + .02, fold(m - 12 + regAdd()), .7, .35, S.engine, S.sound[S.engine], soundOpt({shape: shapeNow(), pan: 0})) }},
          /* KEY · CHORD (Zac 12-16: "pure music theory … every single variation of the A chord … so I can pick very specific variations of chords
             to just have a meditative arpeggiator rolling"): the key, then any of the theory library's 42 chords on it; choosing one lights its
             notes inside the two octaves and the arp plays them (single notes can still be changed by hand after) */
          pickOf('KEY', () => 12, () => S.ncRoot, i => { S.ncRoot = i; applyNC() }, () => [6.5, 104, 91, 18.5]),
          pickOf('CHORD', () => NC_Q.length, () => S.ncType, i => { S.ncType = i; applyNC() }, () => [103.5, 104, 90, 18.5]),
          {n: 'CLEAR', k: 'act', act: () => { S.notes = []; S.src = 0 }, box: () => [70, 150, 60, 14.5]}],
  /* 99 SLOTS (2.42, Zac 12-16: "9 save slots but you should be able to … do up to 99 … it just keeps scrolling down, if you hold the button or [the]
     joystick down it should go very fast"): nine rows on the page, the list scrolling under them; a held ▲▼ (or the stick) runs faster and faster,
     and stops at either end (a single press still wraps round) */
  SAVES: [{n: 'SLOT', k: 'saves', step: (d, rep) => { if (S.bank) { const N = FACTORY.length, m = S.facSel + d; S.facSel = rep ? clamp(m, 0, N - 1) : (m + N) % N; facView(); return } const n = S.saveSel + d; S.saveSel = rep ? clamp(n, 0, NSAVES - 1) : (n + NSAVES) % NSAVES; S.replaceUntil = 0; saveView() },
           box: () => S.bank && !S.recipe ? [4.5, 73, PW - 9, 84] : [4.5, 73, PW - 9, 94], tapBox: () => S.bank && !S.recipe ? [4.5, 73, PW - 9, 97] : null, hit: (x, y) => { const r = Math.floor((y - SAVE_Y + 2.5) / SAVE_ROW);   // (Build 65: on FACTORY eight rows, and a finger also reaches the RATE bar under them)
 return r < 0 || r >= (S.bank && !S.recipe ? FAC_ROWS : SAVE_ROWS) ? -1 : (S.bank ? S.facTop : S.saveTop) + r }},
          pickOf('BANK', () => 2, () => 1 - S.bank, i => { S.bank = 1 - i; S.replaceUntil = 0 }, () => [2, -2, PW - 4, 15])],   // ◀ FACTORY ▶ / ◀ USER ▶ (S.bank 1 = FACTORY)
  EXPORT: [{n: 'EXPORT', k: 'act', act: () => exportNow(), box: () => [82.2, 24.4, 35.6, 36]}, pickOf('BARS', () => EXPORT_BARS.length, () => S.exportBars, i => { S.exportBars = i }, () => [45.3, 86.8, 109.4, 19.7])],   // in reading order: ▼ goes down the page
  BUTTONS: [pickOf('LAYOUT', () => 2, () => layNow() === 'bottom' ? 1 : 0, i => setLay(i ? 'bottom' : 'right'), () => [48, 12, 104, 69])],   // (Build 62) for the controller in hand
  VISUAL: [pickOf('VIEW', () => 2, () => viewNow() === 'full' ? 1 : 0, i => setView(i ? 'full' : 'hand'), () => [35, 126, 130, 20])],   // (Build 62) the selector under the picture   // (Build 61) ◀ THE HANDHELD ▶ / ◀ 4:3 FULL SCREEN ▶
  QUIT: [{n: 'QUIT', k: 'act', act: () => quit(), box: () => [40, 46, 120, 78], noFrame: true}],   // (Build 62) the icon and both lines are one big button; the icon's frame lights instead
};
/* a change on the CHORDS page means you want to hear the chords: the source turns back to CHORDS (your notes are kept) */
CTL.CHORDS.forEach(c => { for (const f of ['put', 'act']) if (c[f]) { const g = c[f]; c[f] = (...a) => { S.src = 0; return g(...a) } } });
CTL.CHORDS.unshift(CTL.NOTES[0]);
for (const pg of ['ENGINE', 'SOUND']) for (const c of CTL[pg]) if (c.n === 'ENGINE' || c.n === 'SOUND') { const g = c.put; c.put = i => { S.lab = -1; g(i); loadRange(); soundSwitch() } }   // (and it loads in its own RANGE)   // a sound or an engine chosen by hand ends a LAB sound   // ARP PLAYS — CHORDS | NOTES — on top of CHORDS too, the very same switch as on NOTES (Zac 12-16)
const ctlsOf = it => CTL[it.k] || [];
/* which control of the open page lies under a point of the screen (-1 = none) */
const ctlAt = (x, y) => { const px = x - PX, py = y - PY; return ctlsOf(MENU[S.menuIdx]).findIndex(c => { const [bx, by, bw, bh] = (c.tapBox && c.tapBox()) || c.box(); return px >= bx && px <= bx + bw && py >= by && py <= by + bh }) };
function enterPage() { const cs = ctlsOf(MENU[S.menuIdx]); if (!cs.length) { const it = MENU[S.menuIdx]; if (it.open) it.open(); return } S.ctl = 0; S.mlv = 1; S.editing = false; S.recipe = false; if (MENU[S.menuIdx].k === 'SAVES') S.bank = 1 }   // (Build 59, Zac 12-17: "make the factory preset the default page when you open presets")   // (2.36) a page opens with its first control in focus; nothing happens until you turn something or press A
function menuBack() { S.editing = false; if (S.mlv > 0) S.mlv = 0; else resume() }
/* L / R (Zac 12-16): one chord at a time, and one step past the last chord is AUTO — the chords then step on by themselves */
/* BARS PER CHORD grabbed (Build 54): ◀▶ walk the chords, ▲▼ the one you are on — 1 to 8 bars; below 1 is OFF (the chords stay until L / R) */
let cbShown = false;
function cbarsKey(k) { const n = S.slots.length; if (k === 'left' || k === 'right') { S.cbSel = (S.cbSel + (k === 'right' ? 1 : -1) + n) % n; return }
  cbFill(); chordBars = 0; const i = Math.min(S.cbSel, n - 1), v = S.auto ? S.cbars[i] : 0, nv = Math.max(0, Math.min(8, v + (k === 'up' ? 1 : -1)));
  if (nv === 0) S.auto = false; else { S.auto = true; S.cbars[i] = nv } }
function chordStep(d) { const n = S.slots.length + 1, cur = S.auto ? n - 1 : S.slot, nx = (cur + d + n) % n; chordBars = 0;
  if (nx === n - 1) S.auto = true; else { S.auto = false; S.slot = nx }
  if (!S.playing && !S.auto) preview() }
const progActive = () => S.progIdx >= 0 && S.progSig === JSON.stringify(S.slots);
/* a progression goes in: its chords replace the chord list, and AUTO plays them at the progression's own pace.
   rekey: the same progression moved to a new key — the chord you are on, AUTO and its pace stay exactly as you set them */
function applyProg(rekey) { const p = T.progsFor(S.mode)[S.progIdx]; if (!p) return; S.slots = T.buildProgression(S.key, p); S.orders = S.slots.map(() => []); S.progSig = JSON.stringify(S.slots); if (!rekey) S.cbars = S.slots.map(() => p.rate);
  if (rekey) S.slot = Math.min(S.slot, S.slots.length - 1); else { S.slot = 0; S.prog = p.rate; S.auto = true } }
/* YOUR OWN CHORDS are tucked away whenever a known progression takes their place (the PROGRESSION list, the randomizer), and its first entry
   brings them back. Chords count as your own unless they are exactly what a progression last put there. */
function stashOwn() { if (JSON.stringify(S.slots) !== S.progSig) S.ownChords = {slots: S.slots.map(c => c.slice()), orders: S.orders.map(o => o.slice())} }
/* chords moved by dk semitones, each brought home by whole octaves so it stays on the editor's keyboard; the drawn order moves with its chord */
function moveChords(slots, orders, dk) { const out = {slots: [], orders: []}, home = n => { while (n > NOTE_HI) n -= 12; while (n < NOTE_LO) n += 12; return n };
  slots.forEach((c, k) => { const m = c.map(n => n + dk); let sh = 0; while (Math.max(...m) + sh > NOTE_HI) sh -= 12; while (Math.min(...m) + sh < NOTE_LO) sh += 12;
    out.slots.push([...new Set(m.map(n => home(n + sh)))].sort((a, b) => a - b)); out.orders.push([...new Set((orders[k] || []).map(n => home(n + dk + sh)))]) }); return out }
function play(on) {
  if (on && !au.ready()) { try { au.unlock() } catch (e) {} }
  if (S.playing !== on) A.log(on ? 'play' : 'stop', on ? {bpm: S.bpm, eng: S.engine, snd: S.sound[S.engine], cx: S.cx, fx: Object.keys(au.wets).filter(k => au.wets[k] !== 0).map(k => k + ' ' + au.wets[k])} : null);
  S.playing = on; if (!on) { au.plan = null; au.repeatOff(); au.drumRepeatOff(); au.trem() }
  /* a step planned more than half a second ahead can only belong to an older sound clock (the sound system was rebuilt and its clock began again
     at 0): the arp would sit silent until the new clock caught up. Start from now, and drop the old clock's notes from the picture */
  if (on && nextT > au.now() + .5) { nextT = 0; for (let i = events.length - 1; i >= 0; i--) if (events[i].t > au.now() + .5) events.splice(i, 1) }
  if (on) { nextT = Math.max(nextT, au.now() + .06); picker.i = 0; barNo = 0; chordBars = 0; stepNo = 0; clockKey = ''; drumT = nextT; drumNo = 0; barTimes.length = 0; heardBars = 0; seenBar = 0 }   // (stepNo from 0: the arp's bar lines start on the drums' bar line)   // notes already handed to the sound engine are not scheduled a second time
  if (on && !au.ready()) toast('TAP THE SCREEN FOR SOUND');   // ▶ / ❚❚ in the corner already says play or stop
}
/* Y TO HEAR, held (Zac 12-15: "a press and hold should also work, when I release the hold it would untrigger"): Y starts the sound and it
   keeps sounding while Y is down; letting go fades it out. A quick tap still gives a short stab. */
let heldVoices = null, heldSynth = null, holdId = 0;
// Y held: the whole chord only on CHORDS, for BEDS and LEAD (Zac 12-16); one note everywhere else, and always for BASS
/* RANGE: Y turns the keyboard in focus ON or OFF (Zac 12-16) — back on, it returns to the octave it had; the last keyboard that is on stays on */
/* Y IN THE MENU = MUTE OR SAMPLE (Build 63, Zac 12-17: "lean in Y for muting and sampling in the MENU"): on DRUMS it mutes the drums, on RANGE the keyboard
   you are on; on the sound pages (and their rows on the list) holding it lets you hear the sound */
const Y_HEAR = ['ENGINE', 'SOUND', 'CHORDS', 'NOTES', 'LAB'];
function drumMute() { S.drumMute = !S.drumMute; au.muteDrums(S.drumMute); toast(S.drumMute ? 'DRUMS MUTED' : 'DRUMS BACK') }
function yPage(it) { if (it.k === 'RANGE') octToggle(S.ctl); else if (it.k === 'DRUMS') drumMute(); else previewHold() }
const yHint = it => it.k === 'DRUMS' ? ' · Y ' + (S.drumMute ? 'UNMUTE' : 'MUTE') : it.k === 'RANGE' ? ' · Y ' + (S.octs[S.ctl] === null ? 'UNMUTE' : 'MUTE') : Y_HEAR.includes(it.k) ? ' · Y HEAR' : '';
function octToggle(r) { if (r < 0 || r > 2) return; S.octMem = S.octMem || [0, 1, 2];
  if (S.octs[r] !== null) { if (!S.octs.some((o, k) => k !== r && o !== null)) return toast('ONE KEYBOARD STAYS ON'); S.octMem[r] = S.octs[r]; S.octs[r] = null }
  else S.octs[r] = 0; S.octSel = r; if (!S.playing) preview() }   // (Build 53, Zac 12-16: "when you first activate to turn on another RANGE synth, bring it in at 0")
/* ── THE SOUND LAB (2.45) ── 99 experiments (js/lab.js), 33 per engine. Choosing one makes it the sound its engine plays (any other sound choice
   ends it); ◀▶ rates it 0–10; the ratings stay on the device (and Stella reads them to pick the keepers). */
const LAB_KEY = 'arpcade.lab.ratings';
let labRate = (() => { try { const o = JSON.parse(localStorage.getItem(LAB_KEY) || '{}'); return o && typeof o === 'object' ? o : {} } catch (e) { return {} } })();
const labStore = () => { try { localStorage.setItem(LAB_KEY, JSON.stringify(labRate)) } catch (e) {} try { dispatchEvent(new CustomEvent('arp-rate')) } catch (e) {} };
/* RATING EVERYTHING (Build 65, Zac 12-18: "A rating system would be really useful just right there in the app ... I do like it in the lab ... then
   basically we just consolidate everything ... trim all the fat, and then we laser in on the 39 engine sounds"): every ENGINE sound and every FACTORY
   preset takes a rating 0–10 the way a LAB patch does — ◀▶ on it — kept by NAME (so it survives a sound being moved or cut). On the artifact the
   ratings are also written to its own small database, where Stella reads them; on any device they stay in the browser too. */
const RATE_KEY = 'arpcade.ratings';
let rates = (() => { try { const o = JSON.parse(localStorage.getItem(RATE_KEY) || '{}'); return {snd: (o && o.snd) || {}, fac: (o && o.fac) || {}} } catch (e) { return {snd: {}, fac: {}} } })();
const rateStore = () => { try { localStorage.setItem(RATE_KEY, JSON.stringify(rates)) } catch (e) {} try { dispatchEvent(new CustomEvent('arp-rate')) } catch (e) {} };
const sndKey = (e, s) => AU.ENGINES[e].name + ' · ' + AU.ENGINES[e].sounds[s].name, sndNow = () => sndKey(S.engine, S.sound[S.engine]), facNow = () => (FACTORY[S.facSel] || {}).name || '';
function rateBy(kind, key, d) { if (!key) return; const r = rates[kind][key]; rates[kind][key] = clamp((r == null ? (d > 0 ? 0 : 1) : r) + d, 0, 10); rateStore() }
function rateSet(kind, key, v) { if (!key) return; rates[kind][key] = clamp(v, 0, 10); rateStore() }
A.ratings = () => { const lab = {}; for (const id in labRate) { const L = (A.LAB || [])[id]; lab[L ? AU.ENGINES[L.eng].name + ' · ' + L.name : id] = labRate[id] } return {sounds: Object.assign({}, rates.snd), factory: Object.assign({}, rates.fac), lab} };
/* (the artifact) ratings kept in its database come back to a browser that does not have them (a new phone, cleared storage) — the browser's own win */
A.ratingsMerge = d => { if (!d) return; let ch = false; for (const [kind, from] of [['snd', d.sounds], ['fac', d.factory]]) for (const k in from || {}) if (rates[kind][k] == null && typeof from[k] === 'number') { rates[kind][k] = from[k]; ch = true }
  const byName = {}; (A.LAB || []).forEach((L, id) => { if (L) byName[AU.ENGINES[L.eng].name + ' · ' + L.name] = id }); for (const k in d.lab || {}) { const id = byName[k]; if (id !== undefined && labRate[id] == null && typeof d.lab[k] === 'number') { labRate[id] = d.lab[k]; ch = true } }
  if (ch) { try { localStorage.setItem(RATE_KEY, JSON.stringify(rates)); localStorage.setItem(LAB_KEY, JSON.stringify(labRate)) } catch (e) {} } };
const labList = e => (A.LAB || []).filter(x => x.eng === e);
const labNow = () => S.lab >= 0 && A.LAB && A.LAB[S.lab] && A.LAB[S.lab].eng === S.engine ? A.LAB[S.lab] : null;
const soundOpt = o => { const L = labNow(), r = Object.assign({}, o, L ? {lab: L, mono: labTweak(L).mono} : {mono: monoNow()}); if (o && o.ghost) { if (r.mono) r.strike = true }   // (Build 65, Zac 12-18: "Is this monophonic?") a ghost follows the sound's VOICE: on a MONO sound it takes over from the note before it — struck afresh, as a bass player plays the octave — never ringing over it
 if (L && (L.wob || L.chop) && r.t0 === undefined && S.playing && drumT > 0) { r.t0 = drumT - (drumNo % clockGrid) * clockTick; r.bar = clockGrid * clockTick } return r };
function labView() { S.labTop = clamp(clamp(S.labTop || 0, S.labSel[S.labEng] - 8, S.labSel[S.labEng]), 0, Math.max(0, labList(S.labEng).length - 9)) }
function labPick(i) { const list = labList(S.labEng); if (!list.length) return; i = clamp(i, 0, list.length - 1); S.labSel[S.labEng] = i; S.lab = list[i].id; S.engine = list[i].eng; loadRange(); soundSwitch(); labView(); if (!S.playing) previewNote() }
if (!/[?&]keep(&|=|$)/.test(location.search)) loadRange();   // a fresh start: the sound it opens on (BASS) in its own range
/* EVERY OPEN STARTS ON A FACTORY PRESET (Build 52, Zac 12-16: "every time you boot up the game a FACTORY PRESET should already be loaded at random"): it replaces the
   12-15 fresh start's BASS / level 1 / no effects. Any preset (the machine scenes twice as likely), exactly as made; your key stays, your own chords wait in
   CHANGES, the drums start off, nothing plays until you press PLAY; a tempo that doesn't suit it moves to its own. PRESETS › FACTORY opens on it.
   Tests keep the plain fresh start: ?skipintro, ?keep or ?nopreset. */
function bootPreset() { const bag = FACTORY.flatMap((f, i) => f.scene ? [i, i] : [i]), i = bag[Math.floor(Math.random() * bag.length)], f = FACTORY[i];
  applyFactory(f); lastRecipe = i; S.facSel = i; facView() }
function labRateBy(d) { const x = labList(S.labEng)[S.labSel[S.labEng]]; if (!x) return; const r = labRate[x.id]; labRate[x.id] = clamp((r == null ? (d > 0 ? 0 : 1) : r) + d, 0, 10); labStore(); labKeep(x.id) }
/* TESTING IN THE LAB (Zac 12-16: "in lab only. LB and RB change octave. L and R change MONO/POLY just for testing. if something is rated. those
   determinations should stick to the instrument"): on the LAB page the shoulders test the chosen patch — LB / RB its octave, L MONO, R POLY. The
   test lasts the session; once the patch is RATED its octave and voice are kept with it (and every later change to a rated patch is kept too) */
const LAB_TW_KEY = 'arpcade.lab.tweaks', labTwNow = {};
let labTwKept = (() => { try { const o = JSON.parse(localStorage.getItem(LAB_TW_KEY) || '{}'); return o && typeof o === 'object' ? o : {} } catch (e) { return {} } })();
const labTwStore = () => { try { localStorage.setItem(LAB_TW_KEY, JSON.stringify(labTwKept)) } catch (e) {} };
function labTweak(L) { const t = labTwNow[L.id] || labTwKept[L.id] || {}; return {oct: t.oct || 0, mono: t.mono === undefined ? !!L.mono : !!t.mono} }
function labKeep(id) { const L = (A.LAB || [])[id]; if (!L || labRate[id] == null) return; labTwKept[id] = labTweak(L); labTwStore() }
function labShoulder(k) { const x = labList(S.labEng)[S.labSel[S.labEng]]; if (!x) return; if (S.lab !== x.id) labPick(S.labSel[S.labEng]);
  const t = labTweak(x), lo = Math.min(...x.rng), hi = Math.max(...x.rng);
  if (k === 'l2' || k === 'r2') t.oct = clamp(t.oct + (k === 'r2' ? 1 : -1), -3 - lo, 3 - hi); else t.mono = k === 'l';
  labTwNow[x.id] = t; labKeep(x.id); loadRange(); if (!S.playing) previewNote() }
function previewHold() { previewLetGo(); const before = new Set(au.voices || []); heldSynth = {eng: S.engine, id: ++holdId};
  if (S.screen === 'menu' && MENU[S.menuIdx].k === 'NOTES') { if (au.ready()) au.note(au.now() + .02, fold(NOTES_LO + S.ncur - 12 + regAdd()), .7, 12, S.engine, S.sound[S.engine], soundOpt({shape: shapeNow(), pan: 0, hold: heldSynth.id})) }   // (Build 53, Zac 12-16: "on the notes page I would like to press Y and test a tone out") the key under the cursor, lit or not, for as long as Y is held
  else if (S.screen === 'menu' && MENU[S.menuIdx].k === 'CHORDS' && S.engine !== 0) preview(12, heldSynth.id); else previewNote(12, heldSynth.id); heldVoices = (au.voices || []).filter(v => !before.has(v)) }
function previewLetGo() { if (heldSynth) { au.releaseHeld(heldSynth.eng, heldSynth.id); heldSynth = null }   // the synth engine's notes (they carry the hold); below, the older voices of a device without it
  if (!heldVoices) return; const now = au.now(); heldVoices.forEach(v => { const p = v.amp.gain; if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(now); else p.cancelScheduledValues(now);
  p.setTargetAtTime(0, now, .05); v.oscs.forEach(x => { try { x.stop(now + .5) } catch (e) {} }) }); heldVoices = null }
/* Y TO HEAR plays ONE note (Zac 12-16: "it sounds like 2 ranges are happening at once, it should be single notes for ANY sound test"): the chord's
   root, in the engine's own register — the sound itself, nothing else. (A chord change still sounds the whole chord: that is what changed.) */
function previewNote(dur, hold) { if (!au.ready()) return; const n = Math.min(...chordNow());
  au.note(au.now() + .02, fold(n + regAdd()), .7, dur || .45, S.engine, S.sound[S.engine], soundOpt({shape: shapeNow(), pan: 0, hold})) }
function preview(dur, hold) { // a short stab of the current chord, even while paused (dur: how long it holds; Y held asks for a long one, and tags it so it can be let go)
  if (!au.ready()) return; const t = au.now() + .02;
  const c = chordNow(); c.forEach((n, i) => au.note(t, fold(n + regAdd()), .7, dur || .45, S.engine, S.sound[S.engine], soundOpt({shape: shapeNow(), pan: panFor(0, i, c.length), hold})));
}

/* ───────── controls ───────── */
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
/* the menu's rows, top to bottom. What each page holds is in CTL; RESUME has no page — A on it goes straight back to the music. */
const MENU_NAME = {CHORDS: 'CHANGES', SAVES: 'PRESETS'};   // (Build 62, Zac 12-17: "do CHANGES instead please" — the musician's word for a chord progression)   // (Build 52, Zac 12-16: "SAVES becomes presets? with the same icon? USER vs. FACTORY?")   // (2.44, Zac 12-16: "instead of CHORDS we call that category in the MENU PROGRESSIONS")
/* (2.45, Zac 12-16: "remove RESUME of MENUS and add LAB" — B or START already go back to playing) */
const MENU = ['RESET', 'SAVES', 'ENGINE', 'CHORDS', 'NOTES', 'SOUND', 'PATTERN', 'DIRECTION', 'RANGE', 'TEMPO', 'DRUMS', 'EXPORT', 'BUTTONS', 'VISUAL', 'LAB', 'ABOUT', 'QUIT'].map(k => ({k}));   // (Build 62, the menu law) ABOUT before QUIT   // (Build 57, Zac 12-17: "move PRESETS top below RESET")
/* (2.36, Zac 12-15: "a clean line all the way down the side ... even length as this bar next to it") one even column, its first row level with the
   top of the workstation's frame and its last with the bottom: left = the menu, right = the workstation */
/* (Build 62, the menu law) THE RAIL: every page one even row from the top of the panel to its foot (188 units ÷ 17 rows) */
const RAIL = {x: 12, w: 80, y: 26, h: 188}, railP = () => RAIL.h / MENU.length, menuY = i => RAIL.y + i * railP() + (railP() - 5) / 2, inRow = (i, y) => y >= RAIL.y + i * railP() && y < RAIL.y + (i + 1) * railP();
const hintOf = it => { const cs = ctlsOf(it), c = cs[S.ctl];
  if (S.mlv === 0 || !c) return cs.length ? '▲▼ CHOOSE · A OPEN' + (it.k === 'DRUMS' || Y_HEAR.includes(it.k) ? yHint(it) : '') : it.k === 'ABOUT' ? '▲▼ CHOOSE' : '▲▼ CHOOSE · A PLAY';
  if (c.k === 'saves' && S.naming) return '▲▼ LETTER · ◀▶ MOVE · X DELETE · A DONE';
  /* (Build 62, Zac 12-17: "if Y is a HEAR at that on the bottom please" · "do we need UNDO and BACK here? maybe just BACK" · "that knowledge could be
     applied to other screens") the bottom line names the essential buttons only — X still takes a load back, unspoken */
  const yP = ' · Y ' + (S.playing ? 'STOP' : 'PLAY');   // (Build 63) Y plays on PRESETS
  if (c.k === 'saves' && S.bank && S.recipe) return '▲▼ LINE · A OPEN' + yP + ' · B CLOSE';
  if (c.k === 'saves' && S.bank) return '▲▼ PRESET · Y HEAR · ◀▶ RATE · A LOAD · X RECIPE';
  if (c.k === 'saves') return '▲▼ SLOT · A ' + (saves[S.saveSel] ? 'LOAD · X SAVE' : 'SAVE') + yP + ' · LB FACTORY';
  /* (2.43) moving: the arrows go from box to box and change nothing · A grabs the box (orange) · then the arrows change it · A sets it · B puts it back */
  const hear = yHint(it);
  if (S.editing && c.k === 'cbars') return '◀▶ CHORD · ▲▼ BARS · A SET · B CANCEL';
  if (S.editing) { if (c.k === 'keys') return '◀▶ KEY · ▲▼ OCTAVE · A ON / OFF · Y HEAR · B DONE'; if (c.k === 'lab') return '▲▼ PATCH · ◀▶ RATE · A DONE · Y HEAR'; if (c.k === 'rate') return '◀▶ RATE · A DONE'; if (c.rateOf) return '▲▼ SOUND · ◀▶ RATE · A DONE · Y HEAR'; return '▲▼◀▶ CHANGE · A SET · B CANCEL' + hear }
  const mv = cs.length > 1 ? '▲▼◀▶ MOVE · ' : '';
  if (c.k === 'act') return mv + 'A ' + c.n + ' · B BACK';
  return mv + 'A EDIT' + hear + ' · B BACK' };   // the same words on every page
/* RESET (Zac 12-15: "takes everything back to 0 baseline"): every effect and stick blend off, the drum knobs to 0, the drums OFF, complexity 1, the
   groove, direction, rate, gate and swing to default, every sound's dials home (5), RANGE to its default keyboards. What you WROTE stays: the
   chords, the key, the tempo and the sound you are on. */
function resetAll() { A.log('RESET'); S.resetFrom = resetAngles(); S.cx = 1; for (const r in AU.RACKS) { S.swirl[r] = false; AU.RACKS[r].fx.forEach(f => au.setWet(f.id, 0)) }
  S.dfx = [0, 0, 0, 0]; S.dfx.forEach((v, i) => au.setDrumFx(i, v)); S.drums = 0; S.drumLv = 1; S.drumMute = false; S.pattern = 0; S.dir = 0; S.rate = 1; S.gate = 5; S.swing = 0;
  S.shape = [0, 1, 2].map(() => NSOUND.map(() => [5, 5, 5, 5])); loadRange(); S.rackSel = {a: 0, b: 0, x: 0, y: 0}; S.mono = monoDefaults();
  S.resetFlash = nowS(); glitch(.35); saveSettings() }
function setBpm(b) { S.bpm = Math.max(40, Math.min(240, Math.round(b))); au.setTempo(S.bpm); A.log('tempo', S.bpm) }
let taps = [];
function tapTempo() { const t = nowS(); taps = taps.filter(x => t - x < 2.5); taps.push(t); S.tapFlash = t;
  if (taps.length >= 2) { const iv = []; for (let i = 1; i < taps.length; i++) iv.push(taps[i] - taps[i - 1]); setBpm(60 / (iv.reduce((a, b) => a + b, 0) / iv.length)) } }
/* START opens the menu; the music keeps playing underneath. */
function resume() { S.screen = 'play'; S.editing = false; S.editOld = null }
function pause() { unlatch(); S.held = null; au.rptLive(false); S.centerUntil = 0; S.screen = 'menu'; S.mlv = 0; S.editing = false; S.editOld = null }
function quit() { play(false); S.held = null; au.rptLive(false); S.screen = 'boot'; atTitle(); S.menuIdx = MENU.findIndex(m => m.k === 'ENGINE'); saveSettings();
  try { if (window.ArpNative) window.ArpNative.quit() } catch (e) {} }   // in the Android app, QUIT closes it

function press(k, rep) {
  if (!rep && au.ac && au.ac.state !== 'running') { try { au.ac.resume() } catch (e) {} }
  const s = S.screen;
  if (k === 'home' && !rep && s !== 'boot') { if (s === 'play') { if (S.held) S.heldUsed = true; roll() } return }   // the middle button = THE RANDOMIZER (Zac 12-15)
  if (s === 'boot') { if (rep) return; const ph = S.boot.phase;
    if (ph === 'wait') startIntro();
    else if (ph === 'intro' || ph === 'loading') return;   // the launch always plays whole (Zac 12-16: no skipping the animation and its sound)
    else if (k === 'a' || k === 'start' || k === 'home') enterPlay();
    return }
  if (s === 'play') {
    /* holding a rack (Zac 12-15): it always opens on the MIDDLE slider, the rack's main effect, and nothing switches on by itself — every level
       starts at zero and only moves when you move it. A plain tap on a rack that has anything on switches that whole rack off. */
    if (RACKKEYS.includes(k)) { if (rep) return; S.held = k; au.rptLive(AU.RACKS[k].fx.some(f => f.id === 'rpt')); S.rack = k; S.heldUsed = false; S.rackSel[k] = 1; S.pressT = nowS();
      S.heldWasOn = S.swirl[k] || AU.RACKS[k].fx.some(f => au.wets[f.id] !== 0); S.centerUntil = Infinity; return }
    if (S.held && ['up', 'down', 'left', 'right'].includes(k)) { const r = S.held, f = fxOf(r);   // only the d-pad belongs to a held rack
      if (S.swirl[r]) S.swirl[r] = false;   // the d-pad takes the rack back from the stick
      if (k === 'up' || k === 'down') { const w0 = au.wets[f.id], up = k === 'up', nx = rep ? w0 + (up ? 1 : -1) : (up ? Math.floor(w0 / 10) * 10 + 10 : Math.ceil(w0 / 10) * 10 - 10); au.setWet(f.id, Math.max(f.bi ? -100 : 0, Math.min(100, nx)), !rep); S.heldUsed = true }   // a press snaps to the next 10; held, it glides 1% at a time · the FILTER runs through 0: down = low pass, up = high pass
      if ((k === 'left' || k === 'right') && !rep) { S.rackSel[r] = (S.rackSel[r] + (k === 'right' ? 1 : 2)) % 3; S.heldUsed = true }
      return }
    if (S.held && !rep) S.heldUsed = true;   // a rack held while another button is pressed is being HELD, not tapped: letting go of it leaves its effects as they are
    if (k === 'up' || k === 'down') { if (rep) return; const was = tierOf(S.cx); S.cx = Math.max(1, Math.min(8, S.cx + (k === 'up' ? 1 : -1))) }   // (the corner shows it: no pop-up, and no glitch — Zac 12-16: "looks glitchy and accidental, delete that")
    else if (k === 'left' || k === 'right') { if (rep) return; stepDir(k === 'right' ? 1 : -1) }
    else if ((k === 'l' || k === 'r') && !rep) chordStep(k === 'r' ? 1 : -1);
    else if ((k === 'l2' || k === 'r2') && !rep) { S.pattern = (S.pattern + (k === 'r2' ? 1 : R.PATTERNS.length - 1)) % R.PATTERNS.length }   // back triggers: the groove
    else if (k === 'select') play(!S.playing);
    else if (k === 'start') pause();
    return;
  }
  if (s === 'menu') {
    if (S.naming) { nameKey(k, rep); return }
    if (S.recipe) { recipeKey(k, rep); return }   // (Build 60) OPEN RECIPE: ▲▼ a line · A opens its page · B or Y closes   // naming a save: every button belongs to the name
    if (k === 'esc') { if (rep) return; S.editing = false; if (S.mlv > 0) S.mlv = 0; else resume(); return }   // Esc on a keyboard: straight out to the list, then back to playing
    const it = MENU[S.menuIdx], cs = ctlsOf(it), c = cs[S.ctl], arrow = k === 'up' || k === 'down' || k === 'left' || k === 'right', d = k === 'right' || k === 'down' ? 1 : -1;
    if (k === 'select' && !rep) play(!S.playing);
    else if (['l', 'r', 'l2', 'r2'].includes(k) && S.mlv === 1 && it.k === 'LAB') { if (!rep) labShoulder(k) }   // the LAB page: the shoulders test the patch
    else if ((k === 'l2' || k === 'r2') && S.mlv === 1 && it.k === 'SAVES' && !S.naming) { if (!rep) { S.bank = 1 - S.bank; S.replaceUntil = 0 } }   // (Build 65) PRESETS: LB · RB are the tabs, FACTORY | USER (◀▶ rate a FACTORY preset)
    else if ((k === 'l' || k === 'r') && !rep) chordStep(k === 'r' ? 1 : -1);   // the shoulders do the same job on every screen
    else if ((k === 'l2' || k === 'r2') && !rep) S.pattern = (S.pattern + (k === 'r2' ? 1 : R.PATTERNS.length - 1)) % R.PATTERNS.length;
    else if (k === 'start' && !rep) resume();
    else if (k === 'b' && !rep) { if (S.editing && c) editEnd(c, c.k !== 'keys'); else menuBack() }   // editing: B puts the box back as it was (the keyboard: B is done)
    /* THE MENU, TWO LEVELS, ONE MEANING PER BUTTON (2.36, Zac 12-15: "no switching meanings mid menu"). On the list and on every page alike:
       ▲▼ = move between things (rows, or the controls on a page) · ◀▶ = change the thing you are on, at once (you hear it) · A = the page's
       action (TAP, EXPORT, LOAD / SAVE, EDIT, RESET, QUIT) or, on a sound, hear it · Y = hear it · B = back. Nothing opens, nothing needs a second
       press to be set, and nothing jumps you to another control.
       ONLY A OPENS A PAGE (2.38.1, Zac 12-16: "you should have to press A to open the SUBMENU"): on the list ◀▶ do nothing — they change
       things, and the list has nothing to change. */
    else if (S.mlv === 0) {   // the list
      if ((k === 'up' || k === 'down') && !rep) S.menuIdx = (S.menuIdx + d + MENU.length) % MENU.length;
      else if (k === 'a' && !rep) enterPage();
      else if (k === 'y' && !rep) { const ik = MENU[S.menuIdx].k; if (ik === 'DRUMS') drumMute(); else if (Y_HEAR.includes(ik)) previewHold() } }   // (Build 63) Y on the list too
    else if (c && c.k === 'saves') {   // SAVES: the slots are the rows
      if ((k === 'left' || k === 'right') && !rep) { if (S.bank) rateBy('fac', facNow(), k === 'right' ? 1 : -1); else { S.bank = 1 - S.bank; S.replaceUntil = 0 } }   // ◀▶ on FACTORY: its rating (Build 65) · on USER: over to FACTORY
      else if (k === 'up' || k === 'down') c.step(d, rep); else if (k === 'a' && !rep) saveAct('a'); else if ((k === 'y' || k === 'x') && !rep) saveAct(k) }
    else if (c) {   // a page
      /* MOVE, THEN EDIT (2.43, Zac 12-16: "you can press up/down/left/right everywhere within a submenu with no changes. then you press A and the box
         HIGHLIGHTS ORANGE - now you can change parameters. LOCK the change in and return to navigation with A"). Moving: every arrow goes to the
         nearest box that way, as the page is drawn, and changes nothing. A grabs the box you are on (a button just fires); then all four arrows
         change it (▲ / ▶ up, ▼ / ◀ down); A sets it and you are moving again; B puts it back as it was. A list (ENGINE's sounds) moves through its
         rows and columns; the NOTES keyboard: ◀▶ a key, ▲▼ an octave, A lights or darkens it, B is done. */
      const dir = k === 'up' || k === 'down' || k === 'left' || k === 'right', dd = k === 'up' || k === 'right' ? 1 : -1;
      if (!S.editing) {
        if (dir && !rep) { const nx = boxNext(cs, S.ctl, k); if (nx >= 0) S.ctl = nx }
        else if (k === 'a' && !rep) { if (c.k === 'act') c.act(); else { if (c.k === 'cbars') S.cbSel = Math.max(0, Math.min(S.slot, S.slots.length - 1)); editStart(c) } }
        else if (k === 'y' && !rep) yPage(it) }
      else {
        if (c.k === 'lab' && dir) { if (k === 'up' || k === 'down') labPick(S.labSel[S.labEng] + (k === 'down' ? 1 : -1)); else if (!rep) labRateBy(k === 'right' ? 1 : -1) }   // LAB: ▲▼ the patches (each plays), ◀▶ its rating
        else if (c.k === 'rate' && dir) { if (!rep) (c.by || labRateBy)(k === 'right' || k === 'up' ? 1 : -1) }
        else if (c.rateOf && (k === 'left' || k === 'right')) { if (!rep) { const [kind, key] = c.rateOf(); rateBy(kind, key, k === 'right' ? 1 : -1) } }   // (Build 65) a list of sounds: ▲▼ the sound (you hear it), ◀▶ its rating — as in the LAB
        else if (c.k === 'cbars' && dir) { if (!rep) cbarsKey(k) }
        else if (c.grid && dir) { if (!rep) gridMove(c, k) }
        else if (dir && c.k === 'pick' && (!rep || c.count() > 4)) applyStep(c, dd)
        else if (dir && c.k === 'value' && (!rep || c.repeat)) c.step(dd, !!rep)
        else if (dir && c.k === 'keys') c.step(k === 'up' || k === 'down' ? 12 * dd : dd)
        else if (k === 'a' && !rep) { if (c.k === 'keys') c.toggle(S.ncur); else editEnd(c, false) }
        else if (k === 'y' && !rep) yPage(it) } }
    return;
  }
  if (s === 'chords') {
    const notes = S.slots[S.slot], ord = S.orders[S.slot];
    if (k === 'left' || k === 'right') S.cursor = Math.max(NOTE_LO, Math.min(NOTE_HI, S.cursor + (k === 'right' ? 1 : -1)));
    else if ((k === 'up' || k === 'down') && !rep) { const d = k === 'up' ? 1 : -1;
      if (Math.min(...notes) + d >= NOTE_LO && Math.max(...notes) + d <= NOTE_HI) { S.slots[S.slot] = notes.map(n => n + d); S.orders[S.slot] = ord.map(n => n + d); S.cursor = Math.max(NOTE_LO, Math.min(NOTE_HI, S.cursor + d)); preview() } }
    else if (k === 'a' && !rep) { const i = notes.indexOf(S.cursor);
      if (i >= 0) { if (notes.length > 1) { notes.splice(i, 1); const j = ord.indexOf(S.cursor); if (j >= 0) ord.splice(j, 1) } }
      else if (notes.length < MAX_NOTES) { if (!ord.length) ord.push(...notes); notes.push(S.cursor); notes.sort((a, b) => a - b); ord.push(S.cursor) }   // the drawn order always holds the whole chord
      preview() }
    else if (k === 'x' && !rep) { S.libBackup = {notes: notes.slice(), ord: ord.slice()}; const nm = T.nameChord(notes); S.libRoot = nm.root == null ? 0 : nm.root; const qi = T.QUALITIES.findIndex(q => q.sym === nm.quality); S.libQ = qi < 0 ? 0 : qi; S.libCol = 0; S.screen = 'lib' }
    else if (k === 'y' && !rep) S.yDeleted = false;   // tap Y = add a copy (on release) · hold Y = delete (see holds())
    else if (k === 'select' && !rep) play(!S.playing);
    else if ((k === 'l' || k === 'r') && !rep) { S.slot = (S.slot + (k === 'r' ? 1 : S.slots.length - 1)) % S.slots.length; preview() }
    else if (k === 'b' && !rep) S.screen = 'menu';
    else if (k === 'start' && !rep) resume();
    return;
  }
  if (s === 'lib') {
    const F = T.FAMILIES, fi = Math.max(0, F.findIndex(f => f.q.includes(S.libQ))), pos = Math.max(0, F[fi].q.indexOf(S.libQ));
    if ((k === 'left' || k === 'right') && !rep) S.libCol = clamp(S.libCol + (k === 'right' ? 1 : -1), 0, 2);
    else if (k === 'up' || k === 'down') { const d = k === 'down' ? 1 : -1;
      if (S.libCol === 0) S.libRoot = (S.libRoot + d + 12) % 12;                                    // the root, in keyboard order
      else if (S.libCol === 1) S.libQ = F[(fi + d + F.length) % F.length].q[0];                     // the family: it opens on its plainest chord
      else S.libQ = F[fi].q[(pos + d + F[fi].q.length) % F[fi].q.length];                           // the chord inside the family
      libApply() }
    else if (k === 'a' && !rep) { libApply(); S.screen = 'chords' }
    else if (k === 'b' && !rep) { if (S.libBackup) { S.slots[S.slot] = S.libBackup.notes; S.orders[S.slot] = S.libBackup.ord; S.cursor = S.libBackup.notes[0] } S.screen = 'chords' }
    else if (k === 'select' && !rep) play(!S.playing);
    else if (k === 'start' && !rep) resume();
    return;
  }
}
/* the library chord replaces the current one, voiced so its root sits between G2 and F#3 */
function libApply() {
  const notes = T.buildChord(S.libRoot, S.libQ, S.libRoot > 6 ? 36 : 48);
  S.slots[S.slot] = notes; S.orders[S.slot] = []; S.cursor = notes[0]; preview();
}
function release(k) {
  if (k === 'y') { previewLetGo(); if (S.screen === 'chords' && S.yDeleted === false && S.slots.length < 8) { cbFill(); S.slots.splice(S.slot + 1, 0, S.slots[S.slot].slice()); S.orders.splice(S.slot + 1, 0, S.orders[S.slot].slice()); S.cbars.splice(S.slot + 1, 0, S.cbars[S.slot]); S.slot++ }
    S.yDeleted = true }   // every release of Y closes the question, on any screen
  if (S.screen === 'play' && S.held === k) {
    /* CLEARING A RACK (2.41.1, Zac 12-16: "my FX get wiped too often on accident. only a quick double click should clear an effects channel"): a
       single tap only opens and closes the rack — nothing changes. A QUICK DOUBLE TAP of the same rack button (the second press within 0.4 s of
       the first, nothing touched in between) clears it: all three of its effects to zero, a stick blend too. */
    if (!S.heldUsed) { const t = nowS(), dbl = S.latchRel ? t - S.pressT < .4 : S.tapT[k] && t - S.tapT[k] < .45;   // (a mouse latches a rack: there the second click of a quick double click is the let-go itself)
      if (dbl && S.heldWasOn) { clearRack(k); S.tapT[k] = 0 } else S.tapT[k] = S.pressT }
    if (S.heldUsed) A.log('rack ' + AU.RACKS[k].name, AU.RACKS[k].fx.map(f => f.id + ' ' + au.wets[f.id]).join(', ') + (S.swirl[k] ? ' (stick)' : ''));
    S.held = null; au.rptLive(false); S.centerUntil = nowS() + 1.2;
  }
}

/* inputs: keyboard (desktop testing), gamepad (Nova / controllers), the drawn buttons, and touch */
/* THE KEYBOARD (2.25.1, Zac 12-15: "instead of ABXY on keyboard it should be ZSXD because it's the same shape"): the face buttons are the diamond
   S (top = X) · Z (left = Y) · D (right = A) · X (bottom = B), and the four shoulders are the top row in order: Q W E R = LB L R RB. */
const KEYS = {ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', s: 'x', z: 'y', d: 'a', x: 'b', q: 'l2', w: 'l', e: 'r', r: 'r2', h: 'home', ' ': 'select', Enter: 'start', Escape: 'start'};
/* (Build 62) by the key's PLACE first (e.code), so the diamond and the shoulders sit in the same spots on a German, French, Russian or Greek
   keyboard; the letter is the fallback */
const CODES = {ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyS: 'x', KeyZ: 'y', KeyD: 'a', KeyX: 'b', KeyQ: 'l2', KeyW: 'l', KeyE: 'r', KeyR: 'r2', KeyH: 'home', Space: 'select', Enter: 'start', NumpadEnter: 'start', Escape: 'start'};
const keyHeld = new Map();   // the button each physical key pressed, so its release lets go of that same button even if the screen changed in between
const down = new Map(), padPrev = {}; let latched = null;
const nativePad = {connected: false, id: 'native', index: 0, mapping: 'standard', buttons: Array.from({length: 17}, () => ({pressed: false, value: 0})), axes: [0, 0, 0, 0]};
/* let go of everything: the window lost focus, the page was hidden, or the controller vanished (a key-up that never arrives must not leave a rack open or an arrow repeating) */
function releaseAll() { S.yDeleted = true; S.heldUsed = true;   // losing the window is not a tap: it never switches a rack off
  for (const k of [...down.keys()]) { down.delete(k); release(k) } for (const k in padPrev) padPrev[k] = false; keyHeld.clear();
  nativePad.buttons.forEach(b => { b.pressed = false; b.value = 0; b.pending = false }); nativePad.axes = [0, 0, 0, 0]; padKey = null;   // (padKey: a controller button still physically down is treated as 'held at connect', not pressed again)
  unlatch(); if (S.held) release(S.held) }
addEventListener('blur', releaseAll);
/* (Build 65, Zac 12-18: "when I just swipe up to close out of the app, there's still a quick buzz, a quick note") on a phone the page first hears it is
   leaving when it loses focus — the swipe up has only just begun — long before it is told it is hidden: silent at once (4 ms), back when it returns */
addEventListener('blur', () => { const b = document.body.classList; if (b.contains('phone') || b.contains('appmode')) au.hush(true, true) });
addEventListener('focus', () => { if (!document.hidden) au.hush(false) });
/* in the menus a keyboard works like a keyboard (Zac 12-15: "clicking through everything on a mouse and keyboard feels kinda unusable"): Enter = A (open,
   set), Esc or Backspace = B (back; from the menu list, back to playing). On the play screen Enter and Esc still open the menu. */
function keyFor(e) { const c = e.code || '', k = e.key || ''; if (S.screen === 'menu' || S.screen === 'chords' || S.screen === 'lib') { if (k === 'Enter' || c === 'NumpadEnter') return 'a'; if (k === 'Escape') return S.screen === 'menu' ? 'esc' : 'b'; if (k === 'Backspace') return 'b' }
  return CODES[c] || KEYS[k] || KEYS[k.length === 1 ? k.toLowerCase() : ''] }
/* COMPUTER SHORTCUTS (Zac 12-15), on top of the handheld's buttons: 1–8 complexity · (H = the centre button = randomize) · Tab next engine · − / = tempo (Shift: by 5) ·
   T tap tempo · M menu. (Naming a save, or the CONTROLS sheet being open, takes the keys first.) */
addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey || e.repeat && !['-', '=', '_', '+'].includes(e.key) || S.naming || S.screen === 'boot') return;
  const play = S.screen === 'play', k = e.key, c = e.code || '', dig = /^(Digit|Numpad)([1-8])$/.exec(c); let did = true;   // (Build 62) by place: the number row and the keypad, on any keyboard
  if ((dig || /^[1-8]$/.test(k)) && play) S.cx = dig ? +dig[2] : +k;
  else if (k === 'Tab') { if (play) nextEngine() }
  else if (c === 'Minus' || c === 'Equal' || c === 'NumpadSubtract' || c === 'NumpadAdd' || k === '-' || k === '_' || k === '=' || k === '+') { setBpm(S.bpm + (c === 'Minus' || c === 'NumpadSubtract' || k === '-' || k === '_' ? -1 : 1) * (e.shiftKey ? 5 : 1)) }
  else if (c === 'KeyT' || k === 't' || k === 'T') { tapTempo() }
  else if ((c === 'KeyM' || k === 'm' || k === 'M') && !e.repeat) { if (play) pause(); else if (S.screen === 'menu') resume() }
  else did = false;
  if (did) { e.preventDefault(); e.stopImmediatePropagation() } });
addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return; const k = keyFor(e); if (!k) return; e.preventDefault();
  if (e.repeat) return;   // (Build 62) a held key is one press — the game repeats held arrows itself; a held Esc no longer reopens the menu
  au.unlock(); keyHeld.set(e.code || e.key, k);
  if (down.has(k)) return; down.set(k, {t: nowS(), last: nowS()}); press(k) });
addEventListener('keyup', e => { const id = e.code || e.key, k = keyHeld.has(id) ? keyHeld.get(id) : keyFor(e); keyHeld.delete(id); if (!k) return; down.delete(k); release(k) });   // (Build 62) let go of the button this key pressed
/* (Build 65, Zac 12-18: "when I hold certain buttons ... it zooms in on them on my phone ... I don't want it to zoom ever") a finger on a button
   belongs to the game alone: the phone gets no long-press magnifier, no callout and no double-tap zoom from it (the presses themselves are pointer
   events, which this never stops) — and on a phone a pinch never zooms the page. (The glass keeps its ordinary tap: it has nothing to magnify, it
   cannot zoom (touch-action), and its first tap is the one whose click may be what lets a phone's sound start.) */
const gameTouch = el => el.addEventListener('touchstart', e => { if (e.cancelable) e.preventDefault() }, {passive: false});
for (const ev of ['gesturestart', 'gesturechange']) document.addEventListener(ev, e => { const b = document.body.classList; if (b.contains('phone') || b.contains('appmode')) e.preventDefault() }, {passive: false});
document.querySelectorAll('[data-k]').forEach(b => { gameTouch(b);
  const k = b.dataset.k;
  b.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button !== 0) return; e.preventDefault(); try { b.setPointerCapture(e.pointerId) } catch (x) {} au.unlock();   // (Build 62) right and middle clicks press nothing
    if (RACKKEYS.includes(k) && S.screen === 'play' && e.pointerType === 'mouse') {   // a mouse can't hold a rack and press the arrows at once, so with a mouse a rack button latches — click = held down, click again = let go. A FINGER holds it, like the real button (Zac 12-16: "HOLD A or HOLD B and do sound effects, not toggle them")
      const was = latched; if (was) unlatch(was === k); if (was === k) return;
      latched = k; b.classList.add('down'); press(k); return }
    b.classList.add('down'); down.set(k, {t: nowS(), last: nowS()}); press(k) });
  const up = () => { if (latched === k || !down.has(k)) return; b.classList.remove('down'); down.delete(k); release(k) };
  b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
});
function clearRack(k) { S.swirl[k] = false; AU.RACKS[k].fx.forEach(f => au.setWet(f.id, 0)); toast(AU.RACKS[k].name + ' CLEARED'); A.log('rack ' + AU.RACKS[k].name + ' cleared (double tap)') }
function unlatch(same) { if (!latched) return; const k = latched; latched = null; document.querySelectorAll('[data-k="' + k + '"]').forEach(el => el.classList.remove('down')); S.latchRel = !!same; release(k); S.latchRel = false }   // same = the same rack clicked again (a double click can clear it); a click anywhere else only closes it
const hear = document.getElementById('hear');
if (hear) hear.addEventListener('click', () => { au.unlock(); hear.classList.add('on'); hear.querySelector('span').textContent = 'Sound on';
  if (S.screen === 'boot') { if (S.boot.phase === 'wait') startIntro() } else if (!S.playing) play(true) });
/* THE MOUSE (and a finger on the glass): everything on the screen that looks like it can be clicked, can be (Zac 12-15).
   title: click starts · playing: click = play / stop · a held rack: click or drag a slider to set it, click outside to let go
   menu: click a row to go to it (again = A); on the page, the left third is ◀, the right third ▶, the middle A; a SAVES row picks that slot
   library: click a root, a family or a chord (a chosen chord again = use it) · chord editor: click the keys */
const tapKey = k => { press(k); release(k) }, screenPoint = e => { const r = hiCv.getBoundingClientRect(), b = document.body.classList;
  if (b.contains('turnL')) return [(r.bottom - e.clientY) / r.height * W, (e.clientX - r.left) / r.width * H];   // (Build 65) the handheld turned a quarter left on the page: the glass's x runs up, its y to the right
  if (b.contains('turnR')) return [(e.clientY - r.top) / r.height * W, (r.right - e.clientX) / r.width * H];
  if (b.contains('turnU')) return [(r.right - e.clientX) / r.width * W, (r.bottom - e.clientY) / r.height * H];   // turned a half
  return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H] };
function sliderAt(x, y, isDown) { const r = S.held, cx = W / 2; if (!r) return;
  if (x < cx - 90 || x > cx + 90 || y < 36 || y > 202) { if (isDown) { if (latched) unlatch(); else if (y < 20 && x > 110 && x < 210) latchRack(RACKKEYS[Math.max(0, Math.min(3, Math.round((x - (W / 2 - 15)) / 10)))]) } return }
  const i = Math.round((x - cx) / 44) + 1; if (i < 0 || i > 2 || Math.abs(x - (cx + (i - 1) * 44)) > 16 || y < 52 || y > 152) return;
  const fi = AU.RACKS[r].fx[i]; S.swirl[r] = false; S.rackSel[r] = i; S.heldUsed = true; au.setWet(fi.id, fi.bi ? clamp(Math.round((102 - y) / .4), -100, 100) : clamp(Math.round((142 - y) / .8), 0, 100)) }   // a mouse or finger on a slider moves it smoothly, 1% at a time (Zac 12-15)   // the FILTER's slider is centre-zero
/* a rack opened from the screen stays open until it is tapped again or the screen is tapped outside its panel */
function latchRack(k) { const was = latched; if (was) unlatch(was === k); else if (S.held) release(S.held); if (was === k) return; latched = k; document.querySelectorAll('[data-k="' + k + '"]').forEach(el => el.classList.add('down')); press(k) }
/* a click or tap on the BPM opens the TEMPO page (Zac 12-15: "if I click on the BPM ... it should just open the TEMPO") */
function openTempo() { if (S.screen === 'play') tapKey('start'); if (S.screen !== 'menu') return; S.menuIdx = MENU.findIndex(m => m.k === 'TEMPO'); S.mlv = 0; enterPage() }
function screenClick(e) { const [x, y] = screenPoint(e), s = S.screen, now = nowS();
  if (s === 'boot') return tapKey('a');
  if (s !== 'play' && hintTap(x, y)) return;
  if (s === 'chords') { if (y < 22 && x >= 74) { const i = Math.floor((x - 74) / 24);   // the numbered tabs: that chord · the + after them: one more (a copy of this one, as Y gives)
      if (i < S.slots.length) { if (i !== S.slot) { S.slot = i; S.cursor = S.slots[i][0]; preview() } } else if (i === S.slots.length && S.slots.length < 8) { press('y'); release('y') } return }
    return pianoClick(e) }
  if (s === 'play') { if (S.held) return sliderAt(x, y, true);
    if (y < 20) { if (x < 112) return nextEngine(); if (x > 232) return openTempo(); const i = Math.round((x - (W / 2 - 15)) / 10); if (i >= 0 && i < 4) latchRack(RACKKEYS[i]); return }   // top bar: the engine's name = next engine · A B X Y = that rack · the tempo = the menu
    if (y > 208) { if (x < 110) return tapKey('r'); if (x > 190) { if (y < 220) tapKey('right'); else S.cx = S.cx % 8 + 1 } return }   // (Build 62) the direction on top, the level under it   // bottom strip: the chord = next chord · the level = one more (round again after 8) · the direction = next
    return tapKey('select') }
  if (s === 'menu' && y < 18 && x > W - 70) return openTempo();   // the BPM in the corner opens TEMPO, wherever you are
  if (s === 'menu') { const it = MENU[S.menuIdx];
    if (x < LISTW) { if (S.naming) nameDone(true); for (let i = 0; i < MENU.length; i++) { if (inRow(i, y)) { S.menuIdx = i; S.mlv = 0; enterPage(); return } } return }   // one click opens a row
    if (y > 216) return;
    const cs = ctlsOf(it); if (!cs.length) return tapKey('a');
    if (S.mlv === 0) enterPage();
    const px = x - PX, py = y - PY, j = ctlAt(x, y); if (j < 0) return;
    /* (2.36) touch and mouse follow the same rules as the buttons: a touch puts a control in focus; its left or right side changes it at once;
       a choice with its own targets (engine cards, sound rows, keys) is set by touching the target; an action box does its action */
    const c = cs[j], [bx, , bw] = c.box(), u = (px - bx) / bw; S.ctl = j; S.mlv = 1; S.editing = false;   // (a mouse or a finger changes things directly: no grab)
    if (c.k === 'act') { if (c.tap && c.tap(px, py)) return; return c.act() }
    if (c.k === 'cbars') { const h = c.hit(px, py); if (h >= 0) c.put(h); return }
    if (c.k === 'keys') { const h = c.hit(px, py); if (h >= 0) c.toggle(h); return }
    if (c.k === 'pick') { const h = c.hit ? c.hit(px, py) : -1; if (h >= 0 && h < c.count()) { if (c.ok && !c.ok(h)) { toast('ONE KEYBOARD STAYS ON'); return } const old = c.get(); c.put(h); if (c.done) c.done(old); return }
      if (c.word) { const cx0 = bx + bw / 2, hw0 = hi.textW(c.word()) / 2; if (px < cx0 - hw0 - 2) return applyStep(c, -1); if (px > cx0 + hw0 + 2) return applyStep(c, 1); return }   // a word in its own box (DIRECTION beside DRIFT)
      const hw = c.hit ? undefined : c.box()[1] < 0 ? chipHalf.hdr : chipHalf[Math.round(c.box()[1] + 4)];   // (Build 62) a header's box sits at y -2
      if (hw !== undefined) { if (px < PW / 2 - hw - 2) return applyStep(c, -1); if (px > PW / 2 + hw + 2) return applyStep(c, 1); return }
      if (u < .35) return applyStep(c, -1); if (u > .65) return applyStep(c, 1); return }
    if (c.k === 'lab') { const r = c.hit(px, py); if (r >= 0 && r < labList(S.labEng).length) labPick(r); return }
    if (c.k === 'rate') { if (c.set) { c.set(c.hit(px, py)); return } const x = labList(S.labEng)[S.labSel[S.labEng]]; if (x) { labRate[x.id] = c.hit(px, py); labStore(); labKeep(x.id) } return }
    if (c.k === 'saves' && S.recipe) { const n = recipeLines(S.facSel).length, q = Math.floor((py - SAVE_Y + 2.5) / SAVE_ROW), r = q < 0 || q >= SAVE_ROWS ? -1 : recTop(n) + q; if (r >= 0 && r < n) { if (r === S.recSel) recipeGo(); else S.recSel = r } return }
    if (c.k === 'saves' && S.bank && !S.recipe && py >= ERATE_Y - 2.5 && px >= 20) { rateSet('fac', facNow(), clamp(Math.ceil((px - 28.9) / 16.4), 0, 10)); return }   // (Build 65) a finger on the RATE bar
    if (c.k === 'saves') { const r = c.hit(px, py), sk = S.bank ? 'facSel' : 'saveSel'; if (r >= 0 && r < (S.bank ? FACTORY.length : NSAVES)) { if (r === S[sk]) saveAct('a'); else { S[sk] = r; S.replaceUntil = 0 } } return }
    if (c.k === 'value') { dragCtl = {c, y, acc: 0, moved: false, side: u < .5 ? -1 : 1}; return } }   // a dial or the tempo: let go where you pressed = one step that way; drag up or down = turn it
  if (s === 'lib') { const r = Math.floor((y - 36) / 14.5), F = T.FAMILIES, fi = Math.max(0, F.findIndex(f => f.q.includes(S.libQ))); if (y > 216 || r < 0) return;
    if (x < 82) { if (r < 12) { S.libCol = 0; S.libRoot = r; libApply() } }
    else if (x < 176) { if (r < F.length) { S.libCol = 1; if (r !== fi) S.libQ = F[r].q[0]; libApply() } }
    else if (r < F[fi].q.length) { const q = F[fi].q[r]; if (S.libCol === 2 && q === S.libQ) tapKey('a'); else { S.libCol = 2; S.libQ = q; libApply() } }
    else if (y >= 161) tapKey('a') } }
/* a choice stepped by ◀▶, the mouse or the wheel is set at once — no confirming. Nothing in the menu sounds by itself: Y hears it (Zac 12-15) */
const EDIT_KEEP = ['notes', 'src', 'slots', 'orders', 'ownChords', 'prog', 'cbars', 'auto', 'progIdx', 'progSig', 'lab', 'engine', 'octs', 'octSel', 'octMem'];   // what a box can change besides its own value (B restores all of it)
function editStart(c) { S.editing = true; S.editOld = c.get ? c.get() : null; S.editCtl = c; S.editSnap = JSON.stringify(EDIT_KEEP.map(k => S[k])) }
function editEnd(c, back) { if (back && c === S.editCtl && S.editOld != null && c.get) { const now = c.get(); if (now !== S.editOld) { if (c.k === 'pick') { c.put(S.editOld); if (c.done) c.done(now) } else if (c.k === 'value') c.step(S.editOld - now) }
    if (S.editSnap) { JSON.parse(S.editSnap).forEach((v, i) => { S[EDIT_KEEP[i]] = v }); S.slot = clamp(S.slot, 0, S.slots.length - 1) } }
  S.editing = false; S.editOld = null; S.editCtl = null; S.editSnap = null }
/* the nearest box that way: its centre must lie that way, past this box's middle; the score is the distance along the arrow plus twice the gap
   across it (none when the two overlap across), so a box straight ahead wins over a nearer one off to the side */
function boxNext(cs, i, k) { const b = cs[i].box(), cx = b[0] + b[2] / 2, cy = b[1] + b[3] / 2; let best = -1, bs = Infinity;
  cs.forEach((c, j) => { if (j === i) return; const o = c.box(), ox = o[0] + o[2] / 2, oy = o[1] + o[3] / 2, vert = k === 'up' || k === 'down';
    const ahead = k === 'down' ? oy - cy : k === 'up' ? cy - oy : k === 'right' ? ox - cx : cx - ox; if (ahead <= 1) return;
    if (k === 'right' ? o[0] < cx : k === 'left' ? o[0] + o[2] > cx : k === 'down' ? o[1] < cy : o[1] + o[3] > cy) return;   // it must really lie that way: start past this box's middle (a full-width box above is not 'to the right')
    const gap = vert ? Math.max(0, Math.max(o[0], b[0]) - Math.min(o[0] + o[2], b[0] + b[2])) : Math.max(0, Math.max(o[1], b[1]) - Math.min(o[1] + o[3], b[1] + b[3]));
    const sc = (gap > 0 ? 1000 : 0) + ahead + 2 * gap + .01 * Math.abs(vert ? ox - cx : oy - cy); if (sc < bs) { bs = sc; best = j } });   // (Build 51) a box in the same row / column wins first (RIGHT from DIRECTION = DRIFT beside it, not CHANCE up a row)
  return best }
function gridMove(c, k) { const g = c.grid, i = c.get(), col = i < g.rows ? 0 : 1, row = col ? i - g.rows : i, last = c.count() - 1; let nx = i;
  if (last < g.rows && (k === 'left' || k === 'right')) k = k === 'right' ? 'down' : 'up';   // (Build 62) one column: ▼ / ▶ the next, ▲ / ◀ the one before (every arrow changes a grabbed box, 2.43)
  if (k === 'down') nx = Math.min(col ? last : g.rows - 1, i + 1); else if (k === 'up') nx = row === 0 ? i : i - 1; else nx = k === 'right' ? (col ? i : Math.min(last, g.rows + row)) : (col ? row : i);
  if (nx !== i) { c.put(nx); if (c.done) c.done(i) } }
function applyStep(c, d) { const n = c.count(), old = c.get(), nx = c.stop ? clamp(old + d, 0, n - 1) : ((old < 0 ? 0 : old) + d + n) % n; if (nx === old && c.stop) return; if (c.ok && !c.ok(nx)) { toast('ONE KEYBOARD STAYS ON'); return }
  c.put(nx); if (c.done) c.done(old) }
/* THE MOUSE, COMPUTER-STYLE (2.25.1): hover a menu row to see its page, one click opens it · the scroll wheel moves through the menu list, turns
   the control under it (or the one that is open), and changes the complexity on the play screen · a dial can be dragged up and down */
let dragCtl = null;
hiCv.addEventListener('contextmenu', e => e.preventDefault());   // (Build 62) no "Save image as" over the game
hiCv.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button !== 0) return; au.unlock(); dragCtl = null; screenClick(e); if (dragCtl) { try { hiCv.setPointerCapture(e.pointerId) } catch (x) {} } });
addEventListener('pointerup', () => { const g = dragCtl; dragCtl = null; if (g && !g.moved && S.screen === 'menu') g.c.step(g.side) });
addEventListener('pointercancel', () => { dragCtl = null });
hiCv.addEventListener('pointermove', e => { const [x, y] = screenPoint(e);
  if (dragCtl && (e.buttons & 1)) { dragCtl.acc += dragCtl.y - y; dragCtl.y = y; while (Math.abs(dragCtl.acc) >= 4) { const d = Math.sign(dragCtl.acc); dragCtl.c.step(d); dragCtl.acc -= d * 4; dragCtl.moved = true } return }
  if (e.pointerType === 'mouse' && !e.buttons && S.screen === 'menu' && S.mlv === 0 && x < LISTW && !S.naming) for (let i = 0; i < MENU.length; i++) { if (inRow(i, y) && S.menuIdx !== i) { S.menuIdx = i; break } } });
hiCv.addEventListener('wheel', e => { e.preventDefault(); const [x, y] = screenPoint(e), d = e.deltaY < 0 ? 1 : -1; if (Math.abs(e.deltaY) < 2 || S.naming) return;
  const tw = nowS(); if (tw - (hiCv._w || 0) < .06) return; hiCv._w = tw;   // one step per notch, even on a fast trackpad
  if (S.screen === 'play') { if (S.held) { const f = fxOf(S.held); au.setWet(f.id, Math.max(f.bi ? -100 : 0, Math.min(100, au.wets[f.id] + d * 2))); S.heldUsed = true } else S.cx = clamp(S.cx + d, 1, 8); return }
  if (S.screen !== 'menu') return;
  S.editing = false; S.editOld = null;   // (the wheel changes things directly, like a click: no grab survives it)
  if (x < LISTW) { S.menuIdx = clamp(S.menuIdx - d, 0, MENU.length - 1); S.mlv = 0; return }
  /* over the page: the wheel turns the control under it (or the one in focus) at once, exactly as ◀▶ would. It never PRESSES anything: an action
     (RESET, QUIT, EXPORT, TAP, EDIT) answers only to A or a click — a scroll over the RESET page used to reset the instrument */
  const cs = ctlsOf(MENU[S.menuIdx]); if (!cs.length) return; if (S.mlv === 0) enterPage();
  const j = ctlAt(x, y), k = j >= 0 ? j : S.ctl, c = cs[k]; if (!c) return; S.ctl = k;
  if (c.k === 'value' || c.k === 'keys') c.step(d); else if (c.k === 'pick') applyStep(c, c.upIsMore ? d : -d); else if (c.k === 'saves') c.step(-d); else if (c.k === 'lab') labPick(S.labSel[S.labEng] - d); else if (c.k === 'rate') (c.by || labRateBy)(d) }, {passive: false});
hiCv.addEventListener('pointermove', e => { if ((e.buttons & 1) && S.screen === 'play' && S.held) { const [x, y] = screenPoint(e); sliderAt(x, y, false) } });
/* gamepad: standard mapping. "A right" layout puts A on the right-hand face button; "A bottom" puts it on the bottom one. */
let padKey = null;
/* the Android app (android/) hands us its buttons and sticks here; they become one virtual standard pad */
A.native = {
  button(i, on) { nativePad.connected = true; const b = nativePad.buttons[i]; if (b) { b.pressed = on; b.value = on ? 1 : 0; if (on) b.pending = true }   // pending: a tap shorter than a frame still counts once
    if (on) { au.unlock() } },
  axes(x, y, z, rz) { nativePad.connected = true; nativePad.axes = [+x || 0, +y || 0, +z || 0, +rz || 0] },
  reset() { releaseAll() },   // the app went to the background
  /* (Build 65, Zac 12-18: "closing the app still ends with a big square tone buzz") the app says the moment it starts to leave the screen — the swipe
     home, the app switcher, a call — before the page itself hears it: silent at once (the music carries on underneath; the page going away stops it) */
  away() { releaseAll(); au.hush(true, true) },
  back() { if (!document.hidden) au.hush(false) },
  pad(print, name) { nativePad.print = print === 'right' || print === 'bottom' ? print : null; nativePad.name = String(name || '').slice(0, 60); padTold = {} },   // (Build 62) the app names the device and where its A is printed
};
/* EVERY CONTROLLER BY ITS OWN LETTERS (Build 61, Zac 12-17: "youve got my xbox controllers backways"; Build 62: the deep dive into every controller,
   browser and handheld — Arpcade-private/research_notes/ARPCADE controller mapping). Which button is A, in this order:
   1. the player's own choice for THIS controller (BUTTONS → LAYOUT while it is plugged in), kept per controller — a guess never overwrites it;
   2. how the browser numbers the face buttons: Chrome, Edge and Firefox by PLACE (0 = the bottom button), Safari and every iPhone / iPad browser
      (and the iPhone app) by LETTER (0 = the button printed A, whatever the brand);
   3. who made it: Xbox and PlayStation print A at the bottom; Nintendo, SNES-style pads and most 8BitDo pads on the right; a Retroid or AYN
      handheld names itself "Xbox Wireless Controller" in its Xbox mode but is printed like a Nintendo pad, and in its own mode it sends by letter;
   4. anything else: LAYOUT on BUTTONS.
   A controller with no standard layout (mapping '') is read through its maker's raw table, its d-pad from the hat axis. The pad that plays is the
   one touched last (Steam and DS4Windows add copies of a pad). The randomizer: the middle buttons (16, 17 — not 17 on Windows Xbox pads, where
   it is an Elite paddle), and with no rack held either stick click. */
const UA = navigator.userAgent || '', WEBKIT_GC = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && /Apple/.test(navigator.vendor || '') && !/Chrome|Chromium|Edg|Firefox/.test(UA));
const IOS_APP = /[?&]ios(&|=|$)/.test(location.search) && !/[?&]native(&|=|$)/.test(location.search);   // the iPhone app (the Android app on a phone also says ?ios, with ?native)
const RAW = {   // printed letters → raw button numbers, for pads the browser does not recognise (mapping '')
  sony: {a: 1, b: 2, x: 0, y: 3, l: 4, r: 5, l2: 6, r2: 7, select: 8, start: 9, l3: 10, r3: 11, home: [12, 13]},
  nintendo: {a: 1, b: 0, x: 3, y: 2, l: 4, r: 5, l2: 6, r2: 7, select: 8, start: 9, l3: 10, r3: 11, home: [12, 13]},
  '8bitdo': {a: 0, b: 1, x: 3, y: 4, l: 6, r: 7, l2: 8, r2: 9, select: 10, start: 11, l3: 13, r3: 14, home: [12]},
  snes: {a: 1, b: 2, x: 0, y: 3, l: 4, r: 5, l2: 6, r2: 7, select: 8, start: 9, home: []}};
const hexIn = (id, re) => { const m = id.match(re); return m ? parseInt(m[1], 16) : null };
function padProfile(id, mapping, native) { id = id || ''; const low = id.toLowerCase();
  let vid = hexIn(id, /vendor:\s*([0-9a-f]{1,4})/i), pid = hexIn(id, /product:\s*([0-9a-f]{1,4})/i);
  { const m = id.match(/^([0-9a-f]{1,4})-([0-9a-f]{1,4})-/i); if (m && vid === null) { vid = parseInt(m[1], 16); pid = parseInt(m[2], 16) } }
  const hh = vid === 0x2022 || vid === 0x2020 || vid === 0x484b || /retroid|odin controller|retrogame_joypad/.test(low);
  const fam = hh ? 'handheld' : vid === 0x057e || /pro controller|joy-?con|nintendo|switch/.test(low) ? 'nintendo' : vid === 0x2dc8 || /8bitdo/.test(low) ? '8bitdo'
    : vid === 0x054c || /dualsense|dualshock|playstation|^wireless controller/.test(low) ? 'sony' : vid === 0x045e || /xinput|xbox|x-box|microsoft/.test(low) ? 'xbox'
    : vid === 0x0079 || /snes|usb gamepad/.test(low) ? 'snes' : 'other';
  const print = fam === 'xbox' || fam === 'sony' ? 'bottom' : fam === '8bitdo' ? (/ultimate c|ultimate 2c|xbox/.test(low) ? 'bottom' : 'right') : fam === 'other' ? null : 'right';
  const xboxMode = /xbox/.test(low) || pid === 0x3002 || pid === 0x0112;   // a handheld in its Xbox mode sends by place; in its own mode, by letter
  const codes = native ? (IOS_APP ? 'letters' : 'place') : WEBKIT_GC && mapping === 'standard' ? 'letters' : fam === 'handheld' && mapping === 'standard' && !xboxMode ? 'letters' : mapping === 'standard' ? 'place' : 'raw';
  const name = id.replace(/\s*\((?:xinput )?standard gamepad[^)]*\)|\s*\(vendor:[^)]*\)/ig, '').replace(/^[0-9a-f]{1,4}-[0-9a-f]{1,4}-/i, '').replace(/ (extended )?gamepad$/i, '').trim() || 'CONTROLLER';
  return {fam, print, codes, raw: codes === 'raw' ? RAW[fam] || null : null, name, xinput: /xinput/.test(low)} }
const padKeyOf = p => (p === nativePad ? 'app|' + (nativePad.name || '') : p.id || '');
/* where A is on the controller in hand: the player's own choice for it, else what its maker prints, else LAYOUT */
function layOf(p, pr) { const own = (S.padLay || {})[padKeyOf(p)]; if (own) return own; if (p === nativePad && nativePad.print) return nativePad.print; return pr.print || S.layout }
function faceOf(p, pr) { const lay = layOf(p, pr);
  if (pr.raw) return {a: pr.raw.a, b: pr.raw.b, x: pr.raw.x, y: pr.raw.y};
  if (pr.codes === 'letters') { const swap = (S.padLay || {})[padKeyOf(p)] && lay !== (pr.print || 'bottom'); return swap ? {a: 1, b: 0, x: 3, y: 2} : {a: 0, b: 1, x: 2, y: 3} }
  return lay === 'bottom' ? {a: 0, b: 1, x: 2, y: 3} : {a: 1, b: 0, x: 3, y: 2} }
let padActive = null, padTold = {}; const padLast = {};
const padTouched = p => p.buttons.some(b => b && (b.pressed || b.value > .5)) || [0, 1, 2, 3].some(k => Math.abs(p.axes[k] || 0) > .5 && Math.abs(p.axes[k] || 0) <= 1.01);
function pickPad() { let pads = []; try { pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(x => x && x.connected) : [] } catch (e) { pads = [] }   // (a browser that forbids the controller here simply has none)
  const t = nowS(); for (const x of pads) if (padTouched(x)) padLast[x.index] = t;
  if (!pads.length) return null;
  return pads.slice().sort((a, b) => (padLast[b.index] || 0) - (padLast[a.index] || 0) || (b.mapping === 'standard') - (a.mapping === 'standard') || a.index - b.index)[0] }
const hatDirs = v => { if (!(Math.abs(v) <= 1.05)) return []; const i = ((Math.round((v + 1) * 3.5) % 8) + 8) % 8; return [['up'], ['up', 'right'], ['right'], ['down', 'right'], ['down'], ['down', 'left'], ['left'], ['up', 'left']][i] };
let stickDir = null;
function pollPad() {
  const p = nativePad.connected ? nativePad : pickPad();   // inside the apps: their buttons, not the browser's gamepad list
  padHere = !!p; padActive = p; if (!nativePad.connected && padSeen !== padHere) { padSeen = padHere; applyLayout() }
  const key = p ? (p === nativePad ? 'app' : p.index + ':' + (p.id || '')) : null;
  if (padKey !== null && key !== padKey) { for (const k in padPrev) if (padPrev[k]) { padPrev[k] = false; down.delete(k); release(k) } }   // the controller dropped out or another took over: its buttons are let go
  if (!p) { padKey = null; return }
  const fresh = padKey !== key && p !== nativePad; padKey = key;   // (the apps send real press/release edges, so nothing to guard)
  const pr = padProfile(p.id, p.mapping, p === nativePad), F = faceOf(p, pr), R = pr.raw;
  if (fresh && !padTold[padKeyOf(p)]) { padTold[padKeyOf(p)] = true; const lay = layOf(p, pr); if (pr.print || (S.padLay || {})[padKeyOf(p)]) toast(lay === 'bottom' ? 'A ON THE BOTTOM, LIKE YOUR CONTROLLER' : 'A ON THE RIGHT, LIKE YOUR CONTROLLER') }
  const map = {}; map[F.a] = 'a'; map[F.b] = 'b'; map[F.x] = 'x'; map[F.y] = 'y';
  const sh = R || {l: 4, r: 5, l2: 6, r2: 7, select: 8, start: 9, l3: 10, r3: 11};
  for (const k of ['l', 'r', 'l2', 'r2', 'select', 'start']) if (sh[k] != null) map[sh[k]] = k;
  const homes = R ? R.home : [16].concat(pr.xinput ? [] : [17]);   // the middle buttons (Build 61, Zac 12-17: Share = the randomizer)
  for (const h of homes) map[h] = 'home';
  if (!S.held && sh.l3 != null) { map[sh.l3] = 'home'; map[sh.r3] = 'home' }   // a stick click rolls too — never while a rack is held (the sticks are swirling it)
  if (!R) { map[12] = 'up'; map[13] = 'down'; map[14] = 'left'; map[15] = 'right' }
  const axes = p.axes || [];
  swirlSticks(axes.length > 9 && R ? [axes[0], axes[1], axes[2], axes[5]] : axes);
  /* the left stick is arrows too while no rack is held: one direction at a time (the stronger one), pressed past 0.6 and let go under 0.4 */
  const sx = axes[0] || 0, sy = axes[1] || 0, free = !S.held && !stickLock, big = Math.max(Math.abs(sx), Math.abs(sy));
  stickDir = !free || big < (stickDir ? .4 : .6) ? null : Math.abs(sx) > Math.abs(sy) ? (sx < 0 ? 'left' : 'right') : (sy < 0 ? 'up' : 'down');
  const state = {};
  for (const i in map) { const b = p.buttons[i]; if (b && (b.pressed || b.value > .5 || b.pending)) { state[map[i]] = true; b.pending = false } }
  if (stickDir) state[stickDir] = true;
  if (R) { const h = axes.length > 9 ? axes[9] : null; if (h != null) for (const d of hatDirs(h)) state[d] = true }   // a raw pad's d-pad is its hat
  for (const k of ['up', 'down', 'left', 'right', 'a', 'b', 'x', 'y', 'l', 'r', 'l2', 'r2', 'select', 'start', 'home']) {
    if (fresh) { padPrev[k] = !!state[k]; continue }   // just connected: whatever is already held must be released first
    if (state[k] && !padPrev[k]) { down.set(k, {t: nowS(), last: nowS()}); press(k) }
    if (!state[k] && padPrev[k]) { down.delete(k); release(k) }
    padPrev[k] = !!state[k];
  }
}
/* LAYOUT on BUTTONS: with a controller in hand it is set for that controller (and becomes the default for unknown ones) */
const layNow = () => padActive ? layOf(padActive, padProfile(padActive.id, padActive.mapping, padActive === nativePad)) : S.layout;
function setLay(v) { if (padActive) { S.padLay = Object.assign({}, S.padLay || {}, {[padKeyOf(padActive)]: v}) } S.layout = v }
/* ── SWIRL: hold a rack button and move either stick. The first move wipes that rack's three levels and hands them to the stick.
   Direction blends the three effects (left = 1st, up or down = 2nd, right = 3rd, equal-power in between); distance = how wet.
   The stick springs to center = all three back to zero. Let go of the rack button first and the blend stays. D-pad = back to buttons. */
const DEAD = .18; let stickLock = false;
function swirlSticks(axes) {
  const st = [[axes[0] || 0, axes[1] || 0], [axes[2] || 0, axes[3] || 0]].sort((a, b) => Math.hypot(b[0], b[1]) - Math.hypot(a[0], a[1]))[0];
  const mag = Math.min(1, Math.max(0, (Math.hypot(st[0], st[1]) - DEAD) / (1 - DEAD - .05)));
  if (mag === 0 && !S.held) stickLock = false;
  if (S.screen !== 'play' || !S.held) return;
  const r = S.held, fx = AU.RACKS[r].fx;
  if (!S.swirl[r]) { if (mag === 0) return; S.swirl[r] = true; fx.forEach(f => au.setWet(f.id, 0)) }   // (the rack's own title already reads SWIRL)
  S.heldUsed = true; stickLock = true;
  const th = Math.atan2(Math.abs(st[1]), st[0]), aims = [Math.PI, Math.PI / 2, 0];   // 0 = right, π/2 = up (or down), π = left
  fx.forEach((f, i) => { const d = Math.min(Math.PI / 2, Math.abs(th - aims[i])), w = Math.round(100 * mag * Math.cos(d)) * (f.bi && st[1] > 0 ? -1 : 1);   // the FILTER: stick up = high pass, stick down = low pass
    if (w !== au.wets[f.id]) au.setWet(f.id, w) });
}
/* held up/down/left/right repeat: after 0.33 s, every 0.08 s */
function holds() { // hold Y for 0.6 s in the chord editor = delete this chord
  const d = down.get('y'); if (S.screen === 'chords' && d && S.yDeleted === false && nowS() - d.t > .6) { S.yDeleted = true;
    if (S.slots.length > 1) { cbFill(); S.slots.splice(S.slot, 1); S.orders.splice(S.slot, 1); S.cbars.splice(S.slot, 1); S.slot = Math.min(S.slot, S.slots.length - 1); preview() } } }
/* a held arrow repeats after a third of a second — precise at first, then (held past 1.4 s) more than twice as fast, the way a controller's d-pad
   should feel on long runs (BPM 40 → 240, an effect from 0 to 100) */
function repeats() { holds(); const t = nowS(), slots = S.screen === 'menu' && S.mlv === 1 && MENU[S.menuIdx].k === 'SAVES' && !S.naming;
  for (const [k, d] of down) { if (!['up', 'down', 'left', 'right'].includes(k)) continue; const held = t - d.t, roll = S.screen === 'menu' && (k === 'up' || k === 'down'), gap = slots ? (held > 1.6 ? .014 : held > .8 ? .03 : .07) : roll ? (held > 1.3 ? .02 : held > .7 ? .04 : .07) : (held > 1.4 ? .035 : .08);   // (Build 49, Zac 12-16: "holding up or down on DPAD or joystick should roll through menu options faster") ▲▼ in the menu: ~15, then 25, then 50 a second   // (on the 99 slots: about 70 a second after a second and a half)
    if (held > .33 && t - d.last > gap) { d.last = t; press(k, true) } } }

/* piano hit-testing for touch / mouse in the chord editor */
const PIANO = {x: 20, y: 140, ww: 280 / 15, wh: 56, bw: 11.2, bh: 34, lo: 48};   // two octaves and the closing C: 15 white keys across 280 units
function pianoKeys() { const out = []; let wi = 0; for (let m = PIANO.lo; m <= PIANO.lo + 24; m++) { const black = [1, 3, 6, 8, 10].includes(m % 12);
  if (!black) { out.push({m, black, x: PIANO.x + wi * PIANO.ww, w: PIANO.ww, h: PIANO.wh}); wi++ } else out.push({m, black, x: PIANO.x + wi * PIANO.ww - PIANO.bw / 2, w: PIANO.bw, h: PIANO.bh}) } return out }
function pianoClick(e) {
  const [x, y] = screenPoint(e), ks = pianoKeys();
  const hit = ks.filter(k => k.black).find(k => x >= k.x && x < k.x + k.w && y >= PIANO.y && y < PIANO.y + k.h) || ks.filter(k => !k.black).find(k => x >= k.x && x < k.x + k.w && y >= PIANO.y && y < PIANO.y + k.h);
  if (hit) { S.cursor = hit.m; press('a') }
}

/* ───────── drawing ───────── */
function drawPlay(t, c) {
  // top bar
  /* (Build 62, the Claude Design layout) TOP LEFT: the sound, big; under it its engine and the level, small. TOP RIGHT: the preset, big; under it ▶ and the tempo. */
  const BIG = 1.05, big = (str, xx, yy, al, room) => { const k = Math.min(BIG, room / (hi.textW(str) + (str.length - 1) * .45)); hi.text(str, xx, yy + 3.6 * (BIG - k), {c: WHITE, sc: k, track: .45, align: al, shadow: INK}) };
  big(labNow() ? 'LAB · ' + labNow().name : AU.ENGINES[S.engine].sounds[S.sound[S.engine]].name, 8, 6, undefined, 120);
  { const ew = hi.text(AU.ENGINES[S.engine].name, 8, 17.5, {c: LIGHT, sc: .5, track: .6, shadow: INK}), lit = Math.round(Math.min(1, ((c && c.m && c.m.rms) || 0) * 1.6) * 16);
    for (let i = 0; i < 16; i++) hi.rect(12 + ew + i * 2, 17.6, 1.2, 3.4, i < lit ? (i < 13 ? LIGHT : EMB) : HD) }   // the level, sixteen cells
  { const bw = hi.text('BPM', W - 8, 18.2, {c: MID, sc: .45, track: .4, align: 'r'}), nw = hi.text(String(S.bpm), W - 10.5 - bw, 17.5, {c: WHITE, sc: .55, track: .4, align: 'r'});
    hi.text(S.playing ? '▶' : '❚', W - 14 - bw - nw, 17.9, {c: S.playing ? EMB : MID, sc: .45, align: 'r'}) }
  if (S.presetName) big(S.presetName, W - 8, 6, 'r', 120);   // (Build 52, Zac 12-16: "top right is reserved for a PRESET NAME DESIGN and BPM") the preset's name; its tempo sits under it (js/scenes.js hudMini), NOTE moved to the bottom right
  // which racks are on: four small lights, centered in the top bar
  ['a', 'b', 'x', 'y'].forEach((k, i) => { const on = AU.RACKS[k].fx.some(f => au.wets[f.id] !== 0), held = k === S.held, x = W / 2 - 15 + i * 10, c = held ? EMB : on ? WHITE : DIM;   // (Build 62, the menu law) the menu's button glyphs
    const R = btnR(); hi.udisc(x, 9.5, R, held ? EMB : INK); if (!held) hi.ucirc(x, 9.5, R, c); hi.text(k.toUpperCase(), x + .1, 7.75, {c: held ? INK : c, sc: .5, align: 'c'}) });
  // holding A / B / X / Y: one panel, dead center, perfectly symmetrical. Let go and it's straight back to the art.
  const r = S.rack, RK = AU.RACKS[r];
  if (S.held) {
    const cx = W / 2, x0 = cx - 90, y0 = 36, sw = S.swirl[r], sel = S.rackSel[r];
    hi.veil(x0, y0, 180, 166, true); hi.frame(x0, y0, 180, 166, HD);   // (Build 62, the menu law) the menu's panel: a border and its corner brackets
    for (const [bx, by, dx, dy] of [[x0 - 2, y0 - 2, 1, 1], [x0 + 182, y0 - 2, -1, 1], [x0 - 2, y0 + 168, 1, -1], [x0 + 182, y0 + 168, -1, -1]]) { hi.uline(bx, by, bx + dx * 4.5, by, BRK); hi.uline(bx, by, bx, by + dy * 4.5, BRK) }
    const name = sw ? 'SWIRL' : RK.name, L1 = r.toUpperCase() + ' · ', tw = hi.textW(L1 + name, .714) + (L1.length + name.length - 1) * 1.1;
    hi.text(L1, cx - tw / 2, y0 + 7, TX(EMB, {track: 1.1})); hi.text(name, cx + tw / 2, y0 + 7, TX(WHITE, {track: 1.1, align: 'r'}));
    hi.rect(cx - 5, y0 + 15, 10, 1, EMB); hi.uline(x0 + 6.5, y0 + 19.5, x0 + 173.5, y0 + 19.5, HAIR);
    RK.fx.forEach((f, i) => {
      const bx = cx - 7 + (i - 1) * 44, by = y0 + 26, bh = 80, w = au.wets[f.id], on = sw || i === sel;
      hi.frame(bx, by, 14, bh, HD);
      for (let k = 1; k < 10; k++) { const ty = by + bh * k / 10, l = k === 5 ? 2.5 : 1.5; hi.uline(bx - 1.5 - l, ty, bx - 1.5, ty, DIM); hi.uline(bx + 15.5, ty, bx + 15.5 + l, ty, DIM) }
      if (f.bi) { const mid = by + bh / 2, fh = bh / 2 * Math.abs(w) / 100; hi.uline(bx - 1, mid, bx + 15, mid, MID); if (fh > .2) hi.rect(bx + 2, w > 0 ? mid - fh : mid, 10, fh, on ? WHITE : LIGHT) }   // centre-zero: up from the middle = high pass, down = low pass
      else { const fh = (bh - 4) * w / 100; if (fh > .2) hi.rect(bx + 2, by + bh - 2 - fh, 10, fh, on ? WHITE : LIGHT) }
      if (on) hi.frame(bx - 5, by - 3, 24, bh + 6, sw ? MID : EMB);   // (outside the tick marks, not through them)
      hi.text(f.short, bx + 7, by + bh + 6, TX(on ? WHITE : LIGHT, {align: 'c', track: .45}));
      if (sw) hi.text(w ? (f.bi ? (w > 0 ? 'HI ' : 'LO ') + Math.abs(w) : w + '%') : '0', bx + 7, by + bh + 16, TX(w ? EMB : DIM, {align: 'c', track: .45}));
    });
    if (sw) hi.text('STICK BLENDS · D-PAD: BUTTONS', cx, y0 + 150, {c: MID, sc: .55, track: .6, align: 'c'});
    else { const f = fxOf(r), w = au.wets[f.id];
      hi.text(f.bi ? (w > 0 ? 'HI PASS' : w < 0 ? 'LO PASS' : 'FILTER') : f.name, cx, y0 + 124, {c: LIGHT, sc: .61, track: .9, align: 'c'});
      hi.text(w ? Math.abs(w) + '%' : 'OFF', cx, y0 + 134, {c: w ? EMB : MID, sc: 1.93, track: .8, align: 'c'});
      hi.text('◀', x0 + 10, y0 + 63, {c: EMB, sc: .6}); hi.text('▶', x0 + 170, y0 + 63, {c: EMB, sc: .6, align: 'r'}) }
  } else if (!S.playing && Math.floor(t * 2) % 2 === 0) { const s = 'SELECT ▶ PLAY';   // (Build 63, Zac 12-17: "I miss our old VHS looking SELECT - PLAY") outlined in black all round, so it reads over the lit planet, the sun and the solid alike
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) hi.text(s, W / 2 + dx, 110 + dy * .5, {c: [0, 0, 0], sc: 1, align: 'c', track: 1});
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) hi.text(s, W / 2 + dx * .5, 110 + dy, {c: [0, 0, 0], sc: 1, align: 'c', track: 1});
    hi.text(s, W / 2, 110, {c: WHITE, sc: 1, align: 'c', shadow: INK, track: 1}) }
  // bottom strip
  hi.veil(0, 210, W, 30);
  /* (Build 62, the Claude Design layout) BOTTOM LEFT: the chord's dots and AUTO small, the chord big under them (Zac 12-17: switch them). BOTTOM RIGHT: the
     direction small, the level big under it. BOTTOM CENTRE: the step and the note over the bar in eight cells — the one sounding orange, the ones played grey. */
  if (notesOn()) hi.text(T.spellNotes(chordNow()).join(' '), 8, 213.6, {c: EMB, sc: .55, track: .5});   // your own NOTES playing: the notes themselves take the dots' place
  else { for (let i = 0; i < S.slots.length; i++) hi.text(i === S.slot ? '●' : '○', 8 + i * 5.5, 213.2, {c: i === S.slot ? EMB : MID, sc: .6});
    hi.text('AUTO', 10.5 + S.slots.length * 5.5, 213.8, {c: S.auto ? EMB : DIM, sc: .5, track: .5}) }
  big(chordName(), 8, 222.5, undefined, 100);
  { const LN = R.lanesFor(S.pattern, S.cx, S.poly), g = LN.grid, on = !!c && c.stepF >= 0, c8 = on ? Math.min(7, Math.floor((c.stepF % g) / g * 8)) : -1, x0 = W / 2 - 46.2;
    hi.text('STEP ' + String(c8 + 1).padStart(2, '0') + '/08', x0, 213.8, {c: on ? LIGHT : DIM, sc: .5, track: .5});
    hi.text('NOTE ' + ((c && c.note) || '--'), W / 2 + 46.2, 213.8, {c: c && c.note ? LIGHT : DIM, sc: .5, track: .5, align: 'r'});
    for (let i = 0; i < 8; i++) { const h = i % 2 ? 2.5 : 4; hi.rect(x0 + i * 11.7, 229.5 - h, 10.5, h, i === c8 ? EMB : i < c8 ? [90, 87, 80] : [42, 42, 42]) } }
  hi.text(cornerTxt(), W - 8, 213.8, {c: machOn() ? EMB : LIGHT, sc: .55, track: .5, align: 'r'});   // (Build 60) a machine driving says so, in orange
  big('CX' + S.cx + ' · ' + R.LEVEL_NAMES[S.cx - 1], W - 8, 222.5, 'r', 92);   // (Zac 12-17: CX8 with no space, clear of the step meter)   // (Build 62) as the PATTERN page writes it
}
/* ───────── the menu: the list on the left, a live drawing on the right for whatever row you're on — every line a hairline ───────── */
const PX = 104, PY = 30, PW = 200, PH = 180, PC = PX + PW / 2, LISTW = 96;   // (Build 62, the menu law) panel frame x 100–308 × y 26–214, content 4 inside it; the rail left of LISTW   // the list lives left of LISTW, the workstation right of it; both keep an 8-unit margin to the screen's edge
const HL = [242, 242, 242], HG = [122, 122, 122], HD = [46, 46, 46];   // bright line · muted line · border (the menu law)
const SURF = [12, 12, 12], SELF = [22, 22, 22], HAIR = [29, 29, 29], BRK = [154, 154, 154], TINT = [26, 13, 7], GLOW = [15, 9, 6], BG = [5, 5, 5];   // surface · selected row · hairline · corner brackets · active segment · focused tile · ground
function live() {
  const at = au.heard(); let st = null; for (let i = stepLog.length - 1; i >= 0; i--) if (stepLog[i].t <= at) { st = stepLog[i]; break }
  let ev = null; for (let i = events.length - 1; i >= 0; i--) if (events[i].t <= at && events[i].lane === 0) { ev = events[i]; break }
  const beatDur = 60 / S.bpm;
  if (!S.playing || !st) { const ph = (nowS() / beatDur) % 1; return {step: -1, beat: Math.floor(nowS() / beatDur) % 4, ph, ev: null, on: false} }
  const per = st.grid === 12 ? 3 : 4, pos = st.n % st.grid, stepDur = st.dur || beatDur / per;
  return {step: st.n, beat: Math.floor(pos / per), ph: Math.min(.999, ((pos % per) + (at - st.t) / stepDur) / per), ev: ev && at - ev.t < 1 ? ev : null, on: true, beats: Math.ceil(st.grid / per)};
}
function drawMenu(t) {
  hi.rect(0, 0, W, H, BG);   // (Build 62, the menu law) a clean ground: no world behind the menu
  const L = live(), it = S.menuIdx;
  const cs = ctlsOf(MENU[it]), cc = cs[S.ctl], inPage = S.mlv > 0 && !!cc;
  /* THE TOP BAR (40 high in the design): MENU lined up with the rail's words · the four beats in the middle · play state and tempo at the right */
  hi.text('MENU', 28.75, 6.5, {c: WHITE, track: 1.6});
  for (let b = 0; b < 4; b++) { const x = 160 - 10.25 + b * 6; if (b === L.beat % 4) hi.rect(x, 8.75, 2.5, 2.5, L.on ? EMB : MID); else hi.frame(x, 8.75, 2.5, 2.5, DIM) }
  { const bw = hi.text('BPM', 308, 7.4, {c: LIGHT, sc: .6, track: .65, align: 'r'}), nx = 308 - bw - 4, nw = hi.text(String(S.bpm), nx, 6.6, {c: WHITE, sc: .96, track: .4, align: 'r'}), px = nx - nw - 6;
    if (S.playing) { const g = hi.pen(WHITE); g.fillStyle = g.strokeStyle; g.beginPath(); g.moveTo(px - 3, 6.8); g.lineTo(px + .5, 10); g.lineTo(px - 3, 13.2); g.closePath(); g.fill() }
    else { hi.rect(px - 3.2, 7, 1.2, 6, WHITE); hi.rect(px - .8, 7, 1.2, 6, WHITE) } }
  hi.uline(0, 20, W, 20, HAIR);
  /* THE RAIL: 17 even rows, a line icon and a word; the chosen row a dark band with an orange edge, its icon orange */
  MENU.forEach((m, i) => { const top = RAIL.y + i * railP(), cy = top + railP() / 2, sel = i === it, nm = MENU_NAME[m.k] || m.k;
    if (sel) { hi.rect(RAIL.x, top, RAIL.w, railP(), SELF); hi.rect(RAIL.x, top, 1, railP(), EMB) }
    const c = sel ? WHITE : (m.k === 'DIRECTION' && machOn()) ? MID : LIGHT;
    menuIcon(m.k, 20.5, cy, sel ? EMB : c); hi.text(nm, 28.75, menuY(i), {c, sc: .714, track: .45});
    /* CHORDS and NOTES compete: the one the arp is playing wears the now-playing mark at the row's end (Zac 12-16) */
    if ((m.k === 'CHORDS' && !notesOn()) || (m.k === 'NOTES' && notesOn())) hi.text('▶', RAIL.x + RAIL.w - 4, cy - 1.7, {c: EMB, sc: .5, align: 'r'}) });
  /* THE PANEL: a 1-unit border and fine corner brackets; it never moves, only its inside changes */
  { const x0 = PX - 4, y0 = PY - 4, x1 = PX + PW + 4, y1 = PY + PH + 4, k = 4.5;
    hi.frame(x0, y0, x1 - x0, y1 - y0, HD);
    for (const [x, y, dx, dy] of [[x0, y0, 1, 1], [x1 - .5, y0, -1, 1], [x0, y1 - .5, 1, -1], [x1 - .5, y1 - .5, -1, -1]]) { hi.uline(x, y, x + dx * k, y, BRK); hi.uline(x, y, x, y + dy * k, BRK) } }
  S.field = inPage && cc ? S.ctl : -1; if (MENU[it].k === 'RANGE' && inPage) S.octSel = S.ctl;
  if (MENU[it].k === 'SAVES' && !inPage) { S.bank = 1; S.recipe = false }   // (Build 61, Zac 12-17: "when you hover over presets [it] should always show and lead with FACTORY, not USER")
  for (const q in chipHalf) delete chipHalf[q]; legends.length = 0;
  ({RESET: pgReset, ENGINE: pgEngine, CHORDS: pgChords, NOTES: pgNotes, SOUND: pgSound, PATTERN: pgPattern, DIRECTION: pgDirection, RANGE: pgRange, TEMPO: pgTempo, DRUMS: pgDrums, SAVES: pgSaves, EXPORT: pgExport, BUTTONS: pgButtons, VISUAL: pgVisual, LAB: pgLab, ABOUT: pgAbout, QUIT: pgQuit})[MENU[it].k](L, t);
  /* the control you are on: a white frame (BOX GLOW); a chooser box wears ◀ ▶ at its ends (see chips); the hint below says what ◀▶ and A do */
  if (inPage && cc && !cc.noFrame) { const [bx, by, bw, bh] = cc.box(); hi.frame(PX + bx, PY + by, bw, bh, S.editing ? EMB : WHITE); const lg = legends.find(q => Math.abs(q.x - PX - bx) < .5 && Math.abs(q.y - PY - by) < .5); if (lg) lg.draw(true) }   // (Build 62) a legend keeps its gap in the focus frame   // (Zac 12-16: one neat line — white while moving, orange while grabbed)   // (2.43) moving = white · grabbed = orange
  hi.uline(0, 220, W, 220, HAIR);
  { const say = t < S.toastUntil && !!S.toast; if (say) hi.text(S.toast, 160, 227.6, {c: EMB, sc: .67, track: .5, align: 'c'}); else hintBar(hintOf(MENU[it]), 230) }
}
/* THE MENU ICONS (2.22, Zac 12-15: "make every icon TE level"). One system: every icon sits in the same 8 × 8 box, drawn with the same
   single stroke, plain geometry only, and each carries ONE solid accent — the part that says what it is (an arrowhead, a key, a weight). */
function menuIcon(k, x, y, c) { const g = hi.pen(c, 255, hi.lw * 1.2), P = Math.PI, F = [];   // F: the solid accents, filled after the strokes
  const dot = (px, py, r) => { g.moveTo(px + r, py); g.arc(px, py, r, 0, P * 2) }, fdot = (px, py, r) => F.push(f => { f.moveTo(px + r, py); f.arc(px, py, r, 0, P * 2) });
  const tri = (ax, ay, bx, by, cx2, cy2) => F.push(f => { f.moveTo(ax, ay); f.lineTo(bx, by); f.lineTo(cx2, cy2); f.closePath() }), box = (bx, by, w, h) => F.push(f => f.rect(bx, by, w, h));
  const head = (px, py, ang, len, wid) => { const ux = Math.cos(ang), uy = Math.sin(ang); tri(px, py, px - ux * len - uy * wid, py - uy * len + ux * wid, px - ux * len + uy * wid, py - uy * len - ux * wid) };   // a solid arrowhead pointing along ang
  g.beginPath();
  if (k === 'RESET') { const e = -P * .5; g.arc(x, y, 3.3, -P * .12, e + P * 2 - .05); head(x + 1.6, y - 3.3, 0, 1.8, 1.25) }                                    // ↻ round, its head solid at the top, pointing on
  else if (k === 'ENGINE') { const tl = -.28, rx = 4, ry = 1.3, at = a => [x + Math.cos(tl) * rx * Math.cos(a) - Math.sin(tl) * ry * Math.sin(a), y + Math.sin(tl) * rx * Math.cos(a) + Math.cos(tl) * ry * Math.sin(a)];
    const ring = (a0, a1) => { const [px, py] = at(a0); g.moveTo(px, py); g.ellipse(x, y, rx, ry, tl, a0, a1) };
    ring(P, P * 1.5 - .62); ring(P * 1.5 + .62, P * 2); ring(0, P); dot(x, y, 2.3); const [mx, my] = at(-.35); fdot(mx, my, .62) }   // a ringed world (the far ring hidden behind it), a solid moon on the ring
  else if (k === 'CHORDS') { g.rect(x - 4, y - 3, 8, 6); for (const kx of [-2, 0, 2]) { g.moveTo(x + kx, y); g.lineTo(x + kx, y + 3) } for (const kx of [-2, 0, 2]) box(x + kx - .55, y - 3, 1.1, 3.2) }   // four white keys, three black (solid)
  else if (k === 'NOTES') { g.moveTo(x + .2, y + 2.4); g.lineTo(x + .2, y - 4); g.quadraticCurveTo(x + 1, y - 1.4, x + 3.4, y - 1); F.push(f => f.ellipse(x - 1.3, y + 2.4, 1.75, 1.3, -.35, 0, P * 2)) }   // a note: its stem and flag, a solid head
  else if (k === 'SOUND') { g.moveTo(x - 4, y); g.bezierCurveTo(x - 2.9, y - 4, x - 1.1, y - 4, x, y); g.bezierCurveTo(x + 1.1, y + 4, x + 2.9, y + 4, x + 4, y); fdot(x - 2, y - 3, .6) }   // one wave, a solid dot on its crest
  else if (k === 'PATTERN') { for (let i = 0; i < 4; i++) g.rect(x - 3.5 + (i % 2) * 4, y - 3.5 + (i >> 1) * 4, 3, 3); box(x - 3.5, y - 3.5, 3, 3); box(x + .5, y + .5, 3, 3) }   // four steps, 2 × 2, two of them played (solid)
  else if (k === 'DIRECTION') { g.moveTo(x - 4, y + 3.5); g.lineTo(x - 1.5, y + 3.5); g.lineTo(x - 1.5, y + .9); g.lineTo(x + 1.1, y + .9); g.lineTo(x + 1.1, y - 1.7); g.lineTo(x + 2.4, y - 1.7); head(x + 4, y - 1.7, 0, 1.7, 1.25) }   // stairs climbing, ending in a solid arrowhead
  else if (k === 'RANGE') { g.moveTo(x, y - 2.3); g.lineTo(x, y + 2.3); head(x, y - 4, -P / 2, 1.8, 1.4); head(x, y + 4, P / 2, 1.8, 1.4) }   // how high and how low: two solid heads (Zac 12-15: just the arrows)
  else if (k === 'TEMPO') { g.moveTo(x - 3.3, y + 4); g.lineTo(x - 1.2, y - 4); g.lineTo(x + 1.2, y - 4); g.lineTo(x + 3.3, y + 4); g.closePath(); g.moveTo(x - 1.6, y + 2.4); g.lineTo(x + 1.6, y + 2.4); g.moveTo(x, y + 2.4); g.lineTo(x + 1.9, y - 2.4); fdot(x + 1.1, y - .4, .75) }   // a metronome, its pendulum carrying a solid weight
  else if (k === 'DRUMS') { g.moveTo(x - 3.8, y - 1.8); g.lineTo(x - 3.8, y + 2.4); g.ellipse(x, y + 2.4, 3.8, 1.2, 0, P, 0, true); g.lineTo(x + 3.8, y - 1.8); g.moveTo(x - 1.5, y - .2); g.lineTo(x - 1.5, y + 3.5); g.moveTo(x + 1.5, y - .2); g.lineTo(x + 1.5, y + 3.5);
    F.push(f => { f.moveTo(x + 3.8, y - 1.8); f.ellipse(x, y - 1.8, 3.8, 1.2, 0, 0, P * 2) }) }   // a drum: its head solid, the shell strapped
  else if (k === 'SAVES') { g.moveTo(x - 3.6, y - 3.8); g.lineTo(x + 2.2, y - 3.8); g.lineTo(x + 3.6, y - 2.4); g.lineTo(x + 3.6, y + 3.8); g.lineTo(x - 3.6, y + 3.8); g.closePath(); g.rect(x - 2.1, y + .7, 4.2, 3.1); box(x - 1.6, y - 3.8, 2.6, 2.2) }   // a disk, its shutter solid
  else if (k === 'EXPORT') { g.moveTo(x - 3.8, y + .6); g.lineTo(x - 3.8, y + 3.8); g.lineTo(x + 3.8, y + 3.8); g.lineTo(x + 3.8, y + .6); g.moveTo(x, y + 1.8); g.lineTo(x, y - 2.1); head(x, y - 4, -P / 2, 1.9, 1.5) }   // out of the tray, a solid head
  else if (k === 'BUTTONS') { for (const [dx, dy] of [[0, -2.8], [0, 2.8], [-2.8, 0]]) dot(x + dx, y + dy, 1.2); fdot(x + 2.8, y, 1.2) }   // the four buttons, A (right) solid
  else if (k === 'VISUAL') { for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.moveTo(x + sx * 4, y + sy * 1.2); g.lineTo(x + sx * 4, y + sy * 3.2); g.lineTo(x + sx * 1.8, y + sy * 3.2) } box(x - 1.6, y - 1.2, 3.2, 2.4) }   // four corners round a solid picture (Build 61)
  else if (k === 'ABOUT') { g.arc(x, y, 3.6, 0, P * 2); g.moveTo(x, y - .2); g.lineTo(x, y + 2.2); fdot(x, y - 2, .55) }   // (Build 62) an i in a circle
  else if (k === 'LAB') { g.moveTo(x - 1.4, y - 4); g.lineTo(x - 1.4, y - 1); g.lineTo(x - 4, y + 3.6); g.lineTo(x + 4, y + 3.6); g.lineTo(x + 1.4, y - 1); g.lineTo(x + 1.4, y - 4); g.moveTo(x - 2.4, y - 4); g.lineTo(x + 2.4, y - 4) }   // a flask
  else if (k === 'QUIT') { g.arc(x, y + .4, 3.3, -P * .3, P * 1.3); box(x - .55, y - 4, 1.1, 3.9) }   // the power mark, its stem solid
  g.stroke();
  if (F.length) { g.fillStyle = g.strokeStyle; g.beginPath(); F.forEach(fn => fn(g)); g.fill() } }
/* a hint line is drawn AND remembered, so a finger or the mouse can press what it says: "A LOAD" is a button, "◀▶ SLOT" is two (Zac 12-16:
   everything on the screen answers to touch) */
const hints = [];
function hint(s, x, y, o) { const w = hi.text(s, x, y, o); hints.push({s, y, x0: o && o.align === 'c' ? x - w / 2 : o && o.align === 'r' ? x - w : x}) }
/* (Build 62, the menu law) THE HINT BAR: "A LOAD · B BACK" drawn as buttons and words — arrows as a d-pad, A a filled orange disc, B X Y
   outlined discs, the rest as small keys — centred, 11 apart; every hint stays a button for a finger or the mouse */
const btnR = () => hi.scOf(.5) > .5 ? 4.15 : 3.75;   // (Build 64) a button's ring: a little roomier where the letter is drawn bigger (a small screen), so the letter sits centred with air round it
function btnGlyph(k, x, cy) {   // draws the button for key word k with its left edge at x; returns its width
  if (/^[▲▼◀▶]+$/.test(k)) { const g = hi.pen(LIGHT), r = 4.2, a = 1.35; g.beginPath(); g.moveTo(x + r - a, cy - r); g.lineTo(x + r + a, cy - r); g.lineTo(x + r + a, cy - a); g.lineTo(x + 2 * r, cy - a); g.lineTo(x + 2 * r, cy + a); g.lineTo(x + r + a, cy + a); g.lineTo(x + r + a, cy + r); g.lineTo(x + r - a, cy + r); g.lineTo(x + r - a, cy + a); g.lineTo(x, cy + a); g.lineTo(x, cy - a); g.lineTo(x + r - a, cy - a); g.closePath(); g.stroke(); return 2 * r }
  if (k === 'A' || k === 'B' || k === 'X' || k === 'Y') { const r = btnR(); if (k === 'A') hi.udisc(x + r, cy, r, EMB); else hi.ucirc(x + r, cy, r, LIGHT); hi.text(k, x + r + .1, cy - 1.75, {c: k === 'A' ? INK : LIGHT, sc: .5, align: 'c'}); return 2 * r }
  const w = hi.textW(k, .5) + 5; hi.frame(x, cy - 3.5, w, 7, LIGHT); hi.text(k, x + w / 2, cy - 1.75, {c: LIGHT, sc: .5, align: 'c'}); return w }
function hintBar(s, cy) { const segs = s.split(' · ').map(seg => { const sp = seg.indexOf(' '), k = sp > 0 ? seg.slice(0, sp) : seg, w = sp > 0 ? seg.slice(sp + 1) : ''; return {k, w} }), keyed = q => /^([▲▼◀▶]+|A|B|X|Y|L|R|LB|RB|START|SELECT)$/.test(q.k);
  const tw = q => hi.textW(q.w, .67) + (q.w.length - 1) * .5, gw = q => keyed(q) ? (/^[▲▼◀▶]+$/.test(q.k) ? 8.4 : /^[ABXY]$/.test(q.k) ? 2 * btnR() : hi.textW(q.k, .5) + 5) : hi.textW(q.k, .67) + (q.k.length - 1) * .5;
  const wid = q => keyed(q) ? gw(q) + (q.w ? 4 + tw(q) : 0) : gw(q) + (q.w ? 3 + tw(q) : 0), total = segs.reduce((a, q) => a + wid(q), 0) + 11 * (segs.length - 1);
  let x = Math.max(6, 160 - total / 2); const h = {s, y: cy - 4, segs: []};
  for (const q of segs) { const x0 = x; if (keyed(q)) { x += btnGlyph(q.k, x, cy); if (q.w) { x += 4; x += hi.text(q.w, x, cy - 2.35, {c: LIGHT, sc: .67, track: .5}) } }
    else { x += hi.text(q.k + (q.w ? ' ' + q.w : ''), x, cy - 2.35, {c: LIGHT, sc: .67, track: .5}) }
    h.segs.push({x0, x1: x, k: q.k}); x += 11 }
  hints.push(h) }
function hintTap(x, y) { for (const h of hints) { if (h.segs) { if (y < h.y - 4 || y > h.y + 12) continue; for (const g of h.segs) { if (x < g.x0 - 3 || x > g.x1 + 3) continue; const k = g.k, mid = (g.x0 + g.x1) / 2;
        if (k === '◀▶') tapKey(x < mid ? 'left' : 'right'); else if (k === '▲▼' || k === '▲▼◀▶') tapKey(y < h.y + 4 ? 'up' : 'down'); else { const key = {A: 'a', B: 'b', X: 'x', Y: 'y', SELECT: 'select', START: 'start'}[k]; if (key) tapKey(key) } return true } continue }
    if (y < h.y - 4 || y > h.y + 11) continue; let at = 0;
    for (const seg of h.s.split(' · ')) { const x0 = h.x0 + at * 6, wd = seg.length * 6; at += seg.length + 3; if (x < x0 - 3 || x > x0 + wd + 3) continue; const k = seg.split(' ')[0];
      if (k === '◀▶') tapKey(x < x0 + wd / 2 ? 'left' : 'right'); else if (k === '▲▼') tapKey(x < x0 + wd / 2 ? 'up' : 'down'); else { const key = {A: 'a', B: 'b', X: 'x', Y: 'y', SELECT: 'select', START: 'start'}[k]; if (key) tapKey(key) }
      return true } } return false }
function label(s, y, c) { hi.text(s, PC, y, {c: c || WHITE, align: 'c', track: 1}) }
/* the current choice between its two neighbours; `on` = this is what ◀▶ turns right now (it wears the orange mark) */
/* A TRIANGLE AT EACH END (2.38.2, Zac 12-16: "boxes like this SYNCOPATE BOX should have a orange triangle far left and far right. you can click
   those (or just left or right of the word generally)" · "arrows only appear when the box is open. UNLESS YOU ARE ON PC, they stay visible
   because you can just click them from any position" · "MOBILE might be fine to keep the arrows up too ... GAMEBOY style you gotta click to
   open the submenus obviously"). ◀ and ▶ are the hint line's own marks, always orange.
   GAME BOY STYLE — buttons only: a device with its own buttons (the Nova), or the screen alone with a controller — only the open box wears
   them (the one ◀▶ turn right now). ON A COMPUTER OR A PHONE the glass itself can be clicked or touched, so every box that can be changed
   wears them, open or not. (The screen alone — body.full — is VISUAL's FULL SCREEN since Build 61; a controller no longer switches it;
   a phone's Back key also arrives as a button, which is why a button alone does not make it Game Boy style.)
   chipHalf remembers how wide the word is, so a click or a finger anywhere left of the word steps back and anywhere right of it steps on. */
const OWN_BUTTONS = /[?&]nova(&|=|$)/.test(location.search), IN_APP = /[?&]native(&|=|$)/.test(location.search);
let padHere = false, pointForce = null;
A.game_pad = {padProfile, faceOf, layOf, hatDirs, screenPoint};   // (tests)
const pointing = () => pointForce !== null ? pointForce : !(OWN_BUTTONS || (document.body.classList.contains('full') && !document.body.classList.contains('tpads') && (padHere || IN_APP)));   // (Build 65) the full screen with the copied controls is touched like the handheld
const chipHalf = {};
function sideArrows(x0, x1, y, on) { if (!(on && S.editing) && !pointing()) return; hi.text('◀', x0, y, {c: EMB}); hi.text('▶', x1, y, {c: EMB, align: 'r'}) }
/* (Build 62, the menu law) THE SHARED PIECES. Sizes: UI words sc .714 (cap 10 in the design), field labels .61, big names .96.
   TX: the one text style for a card's name and its value (Zac 12-17: "they should be the same text, the same color, the same boldness, text size") */
const TX = (c, more) => Object.assign({c: c || WHITE, sc: .714, track: .65}, more || {});
/* a panel header: the page's top chooser, centred, ◀ ▶ close beside it, a short orange underline, a hairline under the whole header */
function header(names, sel, on, dim) { const nm = names[sel], y = PY + 2.5, w = hi.text(nm, PC, y, TX(dim ? DIM : WHITE, {align: 'c', track: 1.1}));
  if (!dim) hi.rect(PC - 5, y + 8, 10, 1, EMB);
  if ((on && S.editing) || pointing()) { hi.text('◀', PC - w / 2 - 8, y + .5, {c: EMB, sc: .6, align: 'r'}); hi.text('▶', PC + w / 2 + 8, y + .5, {c: EMB, sc: .6}) }
  hi.uline(PX + 6.5, PY + 14, PX + PW - 6.5, PY + 14, HAIR); chipHalf.hdr = w / 2 }
/* a box whose name sits in a gap in its top border (the PATTERN number, the knobs) */
const legends = [];   // this frame's legend boxes, so the focus frame can leave their gaps open
function legendBox(x, y, w, h, name, c) { hi.frame(x, y, w, h, HD); const tw = hi.textW(name, .61) + (name.length - 1) * .65, draw = on => { hi.rect(x + w / 2 - tw / 2 - 2.5, y - 1, tw + 5, 2, BG); hi.text(name, x + w / 2, y - 1.8, {c: on ? WHITE : c || LIGHT, sc: .61, track: .65, align: 'c'}) }; draw(); legends.push({x, y, draw}) }
/* a card: a hairline box, its name on top, a small picture in the middle (drawn by the caller), its value underneath — name and value one style */
function card(x, y, w, h, name, val, on, valC) { hi.frame(x, y, w, h, HD); hi.text(name, x + w / 2, y + 5.5, TX(WHITE, {align: 'c'})); hi.text(val, x + w / 2, y + h - 10.5, TX(valC || WHITE, {align: 'c'})); sideArrows(x + 4, x + w - 4, y + 5.5, on) }
/* (Build 62, the menu law · 02-Presets) a ruled list's pieces: the chosen row, its number, a tempo on the right, the scroll track */
function rowSel(y, sel) { if (sel) { hi.rect(PX + 6.5, y - 2.5, 181.5, SAVE_ROW, SELF); hi.rect(PX + 6.5, y - 2.5, 1, SAVE_ROW, EMB) } }
function rowNum(y, s, c) { hi.text(s, PX + 25, y + .6, {c, sc: .55, track: .3, align: 'r'}) }
function rowBpm(y, bpm, sel, pre) { const w = hi.text(String(bpm), PX + 171.5, y, TX(sel ? WHITE : LIGHT, {align: 'r', track: .45})); hi.text('BPM', PX + 173, y + 1.5, {c: MID, sc: .5, track: .3}); if (pre) hi.text(pre, PX + 166 - w, y, TX(MID, {align: 'r', track: .45})); return w + (pre ? hi.textW(pre, .714) + pre.length * .45 + 5 : 0) }
function scrollBar(top, n, rows) { rows = rows || SAVE_ROWS; const ty = PY + SAVE_Y - 2.5, th = rows * SAVE_ROW, bh = Math.max(6, th * rows / Math.max(n, rows)), by = ty + (th - bh) * top / Math.max(1, n - rows); hi.uline(PX + 193, ty, PX + 193, ty + th, HAIR); hi.rect(PX + 192.5, by, 1, bh, LIGHT) }
const fitW = (s, w, sc, tr) => { sc = sc || .714; tr = tr == null ? .45 : tr; while (s.length > 1 && hi.textW(s, sc) + (s.length - 1) * tr > w) s = s.slice(0, -1); return s };
function chips(names, sel, y, on, dim) { const n = names.length, w = hi.textW(names[sel]) + names[sel].length - 1; label(names[sel], y, dim ? DIM : on === false ? LIGHT : WHITE);
  if (on !== false && !dim) { hi.uline(PC - w / 2, y + 9.5, PC + w / 2, y + 9.5, EMB) }
  sideArrows(PX + 7, PX + PW - 7, y, on !== false && !dim);
  chipHalf[Math.round(y - PY)] = w / 2;
 }   // (2.36: no neighbours either side — just the choice)
/* a dial: a 270° sweep, 5 straight up (the detent tick), the value in orange when it's the one being turned */
// shown: what to print under it (the drum FILTER prints LO 4 / HI 3 / 0)
function dial(x, y, r, v10, name, on, shown, mode) { const a0 = Math.PI * .75, a1 = a0 + Math.PI * 1.5, av = a0 + (a1 - a0) * v10 / 10, top = Math.PI * 1.5;
  hi.ucirc(x, y, r, HD, 255, a0, a1); if (mode === 'bi') { if (Math.abs(av - top) > .01) hi.ucirc(x, y, r, EMB, 255, Math.min(top, av), Math.max(top, av)) } else if (av > a0 + .01) hi.ucirc(x, y, r, EMB, 255, a0, av);   // the value arc: the one accent (the design)
  if (mode) hi.uline(x, y - r - 2.5, x, y - r - 1, MID);
  hi.uline(x, y, x + Math.cos(av) * (r - 2), y + Math.sin(av) * (r - 2), WHITE);
  hi.text(name, x, y + r + 6.5, TX(on ? WHITE : LIGHT, {align: 'c'})); hi.text(shown != null ? String(shown) : String(v10), x, y + r + 16.5, TX(on && S.editing ? EMB : WHITE, {align: 'c'})) }   // (Build 62) name and value one style
/* small hairline pictures of the three worlds */
/* the dodecahedron's twenty corners and thirty edges (the LEAD icon, Build 62) */
const DODECA_V = (() => { const f = (1 + Math.sqrt(5)) / 2, g = 1 / f, v = []; for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) v.push([x, y, z]);
  for (const a of [-1, 1]) for (const b of [-1, 1]) { v.push([0, a * g, b * f]); v.push([a * g, b * f, 0]); v.push([a * f, 0, b * g]) } return v })();
const DODECA_E = (() => { const e = [], d = 2 / ((1 + Math.sqrt(5)) / 2); for (let i = 0; i < 20; i++) for (let j = i + 1; j < 20; j++) if (Math.abs(Math.hypot(DODECA_V[i][0] - DODECA_V[j][0], DODECA_V[i][1] - DODECA_V[j][1], DODECA_V[i][2] - DODECA_V[j][2]) - d) < 1e-6) e.push([i, j]); return e })();
/* (Build 65, Zac 12-18: "the lead has the appropriate logo size. But the icon for like base is too small ... bulk up that art size for beds and base")
   BASS's planet and BEDS's sun are flat, wide drawings: in a card they are drawn half as large again, so all three fill their boxes alike */
const ICON_BULK = [1.5, 1.5, 1];
function iconWorld(e, cx, cy, t, L, lit, k) { k = k || 1;   // k: smaller in a tight spot (the ENGINE page's stacked cards)
  const c1 = lit ? HL : HG, c2 = lit ? HG : HD;
  if (e === 0) { hi.uellipse(cx, cy, 19, 5, c2, 'back'); hi.udisc(cx, cy, 9, [0, 0, 0]); hi.ucirc(cx, cy, 9, c1);
    for (const dy of [-4, 0, 4]) { const hw = Math.sqrt(81 - dy * dy) - 1; hi.uline(cx - hw, cy + dy, cx + hw, cy + dy, c2) }
    hi.uellipse(cx, cy, 19, 5, c1, 'front'); const a = t * 1.4; hi.udisc(cx + Math.cos(a) * 24, cy + Math.sin(a) * 7, .9, lit ? EMB : c2) }
  else if (e === 1) { const R = 9, Y = cy + 6;   // the sun on the sea, the flock wheeling around it
    hi.ucirc(cx, Y, R, lit ? EMB : c1, 255, Math.PI, Math.PI * 2); for (const k of [2, 5]) { const hw = Math.sqrt(R * R - k * k); hi.uline(cx - hw, Y - k, cx + hw, Y - k, lit ? EMB : c2) }
    hi.uline(cx - 22, Y + .5, cx + 22, Y + .5, c1); for (const k of [3, 6]) hi.dash(cx - 14 + k, Y + k, cx + 14 - k, Y + k, c2, 255, 3, 3);
    for (let k = 0; k < 9; k++) { const a = t * .7 + k * .7 + Math.sin(k * 2.1) * .3, r = 15 + Math.sin(k * 1.7 + t) * 3, bx = cx + Math.cos(a) * r * 1.2, by = Y - 6 + Math.sin(a) * r * .55, w = Math.sin(t * 9 + k) > 0 ? -1 : 0;
      if (Math.sin(a) > 0 && Math.abs(bx - cx) < R) continue;   // behind the sun
      hi.uline(bx - 2, by + w, bx, by + 1, lit ? HL : c2); hi.uline(bx, by + 1, bx + 2, by + w, lit ? HL : c2) } }
  else { const r = 20 * k; hi.ucirc(cx, cy, r, lit ? HL : c2); hi.rect(cx - .25, cy - r - 3, .5, 3, lit ? EMB : c2);
    /* THE DODECAHEDRON (Build 62, Zac 12-17 on the artifact: "maybe more like a dodecahedron or something simpler octahedron" — the tesseract
       came first and did not land): twelve pentagons turning in the ring, the edges facing you orange, the far ones dim, so it reads as a solid */
    const a = t * .5, ca = Math.cos(a), sa = Math.sin(a), ct = Math.cos(.5), st = Math.sin(.5), s = 8 * k;
    const V = DODECA_V.map(([x, y, z]) => { const x1 = x * ca + z * sa, z1 = -x * sa + z * ca, y1 = y * ct - z1 * st, z2 = y * st + z1 * ct; return [cx + x1 * s, cy + y1 * s, z2] });
    for (const back of [true, false]) for (const [i0, i1] of DODECA_E) { const far = V[i0][2] + V[i1][2] < 0; if (far === back) hi.uline(V[i0][0], V[i0][1], V[i1][0], V[i1][1], far ? (lit ? HG : c2) : (lit ? EMB : c1)) } }
}
/* a ledger row: label ········· value */
function ledger(k, v, y, hot) { hi.text(k, PX + 8, y, {c: MID}); const lw = hi.textW(k) + 4, vw = hi.textW(v) + 4; hi.dash(PX + 8 + lw, y + 5, PX + PW - 8 - vw, y + 5, HD, 255, 1, 3); hi.text(v, PX + PW - 8, y, {c: hot ? WHITE : DIM, align: 'r'}) }
/* (Build 62, the menu law · 01-Reset) how far each thing RESET touches is from home, as an angle from 12 o'clock */
const grooveDirty = () => S.pattern !== 0 || S.dir !== 0 || S.rate !== 1 || S.gate !== 5 || S.swing !== 0 || S.shape.some(en => en.some(sh => sh.some(v => v !== 5)));
const fxCount = () => Object.values(au.wets).filter(w => w !== 0).length + S.dfx.filter(v => v).length;
function resetAngles() { const far = f => f > 0 ? (.12 + .7 * Math.min(1, f)) * Math.PI * 2 : 0, gd = [S.pattern !== 0, S.dir !== 0, S.rate !== 1, S.gate !== 5, S.swing !== 0, S.shape.some(en => en.some(sh => sh.some(v => v !== 5)))].filter(Boolean).length;
  return {fx: far(fxCount() / 8), cx: far((S.cx - 1) / 7), gr: far(gd / 6), dr: S.drums ? far((S.drumLv + 1) / 3) : 0} }
function pgReset() {
  const now = nowS(), u = Math.min(1, (now - (S.resetFlash || -9)) / .6), sweep = u < 1 && S.resetFrom, ease = 1 - Math.pow(1 - u, 3), a = resetAngles(), cx = PC, cy = PY + 54.8;
  const ang = k => sweep ? S.resetFrom[k] * (1 - ease) : a[k], dirty = a.fx || a.cx || a.gr || a.dr, ring = dirty ? [96, 38, 16] : HD;
  /* the dial: rings, a tick every 6°, longer every 30°, the home mark on top */
  for (const r of [10.8, 19, 27.2, 35.4, 43.6]) hi.ucirc(cx, cy, r, ring);
  for (let k = 0; k < 60; k++) { const t = k / 60 * Math.PI * 2 - Math.PI / 2, mj = k % 5 === 0, r0 = mj ? 47 : 48; hi.uline(cx + Math.cos(t) * r0, cy + Math.sin(t) * r0, cx + Math.cos(t) * 49.8, cy + Math.sin(t) * 49.8, mj ? (dirty ? EMB : LIGHT) : DIM) }
  { const g = hi.pen(dirty ? EMB : WHITE); g.fillStyle = g.strokeStyle; g.beginPath(); g.moveTo(cx - 2, PY + 1.2); g.lineTo(cx + 2, PY + 1.2); g.lineTo(cx, PY + 4); g.closePath(); g.fill() }
  /* the needles, each to its symbol: ● effects · ■ complexity · ◆ groove · ○ the key (stays) · ▲ drums */
  const sym = (k, x, y, c) => { const g = hi.pen(c); g.fillStyle = g.strokeStyle; g.beginPath();
    if (k === 'fx') { g.arc(x + .25, y + .25, 1.5, 0, Math.PI * 2); g.fill() } else if (k === 'cx') { g.rect(x - 1.4, y - 1.4, 2.8, 2.8); g.fill() } else if (k === 'gr') { g.moveTo(x, y - 1.9); g.lineTo(x + 1.9, y); g.lineTo(x, y + 1.9); g.lineTo(x - 1.9, y); g.closePath(); g.fill() }
    else if (k === 'dr') { g.moveTo(x, y - 1.8); g.lineTo(x + 1.8, y + 1.4); g.lineTo(x - 1.8, y + 1.4); g.closePath(); g.fill() } else { hi.udisc(x, y, 1.5, BG); hi.ucirc(x, y, 1.5, c) } };
  const keyA = S.key / 12 * Math.PI * 2, at = (t, r) => [cx + Math.sin(t) * r, cy - Math.cos(t) * r];
  { const [x, y] = at(keyA, 19); hi.dash(cx, cy, x, y, MID, 255, 1, 1.5); sym('key', x, y, MID) }
  [['dr', 10.8], ['gr', 27.2], ['cx', 35.4], ['fx', 43.6]].forEach(([k, r]) => { const t = ang(k), [x, y] = at(t, r), c = a[k] && !sweep ? EMB : t > .01 ? EMB : sweep || !dirty ? WHITE : MID; hi.uline(cx, cy, x, y, c); sym(k, x, y, c) });
  hi.udisc(cx, cy, 2, BG); hi.ucirc(cx, cy, 2, WHITE);
  /* the legend: what each symbol is, where it is now ▶ where RESET takes it */
  const rows = [['fx', 'EFFECTS + KNOBS', a.fx ? fxCount() + ' ▶' : '', '0'], ['cx', 'COMPLEXITY', a.cx ? S.cx + ' ▶' : '', '1'], ['gr', 'GROOVE + DIALS', '', 'DEFAULT'], ['key', 'CHORDS KEY TEMPO', '', 'STAY'], ['dr', 'DRUMS', a.dr ? fitW(BEATS[S.drums].name, 50) + ' ▶' : '', 'OFF']];
  rows.forEach(([k, nm, from, to], i) => { const y = PY + 116.4 + i * 11.5, hot = k !== 'key' && a[k] > 0, stay = k === 'key', nc = stay ? LIGHT : hot || !dirty ? WHITE : LIGHT;
    sym(k, PX + 28.5, y, stay ? MID : hot ? EMB : nc); hi.text(nm, PX + 34, y - 2.5, TX(nc, {track: .45}));
    if (from) hi.text(from, PX + 133, y - 2.5, TX(LIGHT, {align: 'r', track: .45}));
    hi.text(to, PX + 175, y - 2.5, TX(stay ? MID : hot ? EMB : nc, {align: 'r', track: .45})); hi.uline(PX + 25, y + 5.75, PX + 175, y + 5.75, HAIR) });
  hi.uline(PX + 25, PY + 110.65, PX + 175, PY + 110.65, HAIR);

}
/* ENGINE: three worlds on top, the chosen one's nine sounds below. Choosing: the engine you are on wears a white frame. A locks it in — the
   frame turns orange — and the white frame drops to the sounds; A again locks the sound in and both show orange for a moment. */
function pgEngine(L, t) {
  /* (Build 62, the menu law · 03-Engine) the engine you are on: an orange outline and a warm ground; the others asleep */
  for (let e = 0; e < 3; e++) { const x = PX + ENG_X, y = PY + ENG_Y + e * (ENG_H + ENG_GAP), sel = e === S.engine;
    if (sel) hi.rect(x, y, ENG_W, ENG_H, GLOW); hi.frame(x, y, ENG_W, ENG_H, sel ? EMB : HD);
    { const g = hi.ctx, cx = x + ENG_W / 2, cy = y + 15.5, k = .5 * ICON_BULK[e], lw = hi.lw; g.save(); g.translate(cx, cy); g.scale(k, k); g.translate(-cx, -cy); hi.lw = lw / k; iconWorld(e, cx, cy, t, L, sel); hi.lw = lw; g.restore() }   /* the world's icon, small (the design) */ hi.text(AU.ENGINES[e].name, x + ENG_W / 2, y + 30.5, TX(sel ? WHITE : LIGHT, {align: 'c', track: .9})) }
  /* the nine sounds, a ruled list: the chosen one lit with an orange edge and dot; a sound you have shaped wears a white dot */
  AU.ENGINES[S.engine].sounds.forEach((sd, i) => { const y = PY + SND_Y + i * SND_ROW, x = PX + SND_X, sel = i === S.sound[S.engine], shaped = S.shape[S.engine][i].some(v => v !== 5);
    if (sel) { hi.rect(x, y, SND_W, SND_ROW, SELF); hi.rect(x, y, 1, SND_ROW, EMB) }
    hi.uline(x, y + SND_ROW, x + SND_W, y + SND_ROW, HAIR);
    hi.udisc(x + 6, y + SND_ROW / 2, .9, sel ? EMB : shaped ? WHITE : MID);
    const tw = hi.textW(sd.name, .714) + (sd.name.length - 1) * .45, avail = SND_W - 26, k = tw > avail ? .714 * avail / tw : .714; hi.text(sd.name, x + 12, y + SND_ROW / 2 - 2.5 * k / .714, TX(sel ? WHITE : LIGHT, {sc: k, track: .45}));
    const r = rates.snd[sndKey(S.engine, i)]; hi.text(r == null ? '-' : String(r), x + SND_W - 3, y + SND_ROW / 2 - 2.5, TX(r == null ? DIM : r >= 7 ? EMB : sel ? WHITE : MID, {align: 'r'})) });   // (Build 65) its rating, as in the LAB
  { const r = rates.snd[sndNow()], on = S.mlv === 1 && S.ctl === 3;   // (Build 65) RATE: the chosen sound's rating, ten boxes, as in the LAB
    hi.text('RATE', PX + ENG_X + ENG_W, PY + ERATE_Y + 1.3, {c: on ? WHITE : LIGHT, sc: .61, track: .65, align: 'r'});   // (under the sounds' column, so ▼ from the engines still reaches VOICE)
    for (let k = 1; k <= 10; k++) { const xx = PX + SND_X + (k - 1) * ERATE_P; if (r != null && k <= r) hi.rect(xx, PY + ERATE_Y, ERATE_P - 1.3, 6.8, k === r ? EMB : LIGHT); else hi.frame(xx, PY + ERATE_Y, ERATE_P - 1.3, 6.8, HD) } }
  /* VOICE: MONO | POLY for this sound — the one in use lit orange */
  const mo = monoNow(), y = PY + VOICE_Y, h = VOICE_H, x = PX + SND_X, w = SND_W / 2;
  [['MONO', mo], ['POLY', !mo]].forEach(([nm, on], k) => { const xx = x + k * (w - .5); if (on) hi.rect(xx, y, w + .5, h, TINT); hi.frame(xx, y, w + .5, h, on ? EMB : HD); hi.text(nm, xx + w / 2, y + h / 2 - 2.5, TX(on ? EMB : LIGHT, {align: 'c'})) });
}
/* DRUMS: the beat as four rows of sixteen steps, its name between its neighbours, and its level: simple, layered, full */
function pgDrums(L) { const B = S.drums ? BEATS[S.drums].lv[S.drumLv] : null, sx = i => PX + 42 + Math.floor(i / 4) * 38.4 + (i % 4) * 8, cw = 7.2, has = (a, i) => !!B && a.includes(i);   // (Build 62, the menu law · 11-Drums) steps in fours
  /* the playhead (Zac 12-15: "you gotta have them light up as the pattern moves across L to R"): the step you are hearing — the master clock, read at
     the moment the sound leaves the speaker — lights its column; its hits flash orange */
  const dg = R.lanesFor(S.pattern, S.cx, S.poly).grid, ds = tickSec(dg), hd = au.heard(), dsw = swingNow(R.lanesFor(S.pattern, S.cx, S.poly), dg); let qn = S.playing && B ? drumNo - Math.ceil((drumT - hd) / ds - 1e-6) : -1; if (qn >= 0 && drumT - (drumNo - qn) * ds + swingAt(qn % dg, dsw, ds) > hd) qn--; const q = qn < 0 ? -1 : drumStep(dg, qn % dg);   // (the step lit is the one the shared grid is playing)
  hi.frame(PX + 6.5, PY + 19, 186.5, 56.4, HD); if (S.drumMute) hi.text('MUTED', PX + 189, PY + 21.5, {c: EMB, sc: .55, track: .6, align: 'r'});   // (Build 63) Y mutes them
  ['KICK', 'SNARE', 'HAT', 'PERC'].forEach((nm, r) => { const y = PY + 26.5 + r * 11.4; hi.text(nm, PX + 11.9, y + 1.5, {c: B ? LIGHT : DIM, sc: .61, track: .65});
    for (let i = 0; i < 16; i++) { const x = sx(i), w = cw, beatC = i % 4 === 0 ? WHITE : LIGHT;
      const full = B && (has([B.k, B.s, B.h, B.y][r], i) || (r === 1 && has(B.c, i)) || (r === 0 && has(B.f, i)) || (r === 3 && (has(B.u, i) || has(B.v, i) || has(B.j, i)))), small = B && ((r === 1 && has(B.g, i)) || (r === 2 && has(B.t, i))), open = r === 2 && B && has(B.o, i), swell = r === 3 && B && has(B.w, i), rev = r === 1 && B && has(B.r, i);
      const on = i === q && !S.drumMute; if (full) hi.rect(x, y, w, w, on ? EMB : S.drumMute ? DIM : beatC); else if (small) hi.rect(x, y + 4.5, w, 2.7, on ? EMB : MID); else hi.frame(x, y, w, w, on ? LIGHT : i % 4 === 0 ? DIM : HD);
      if (open) hi.rect(x, y - 1.7, w, 1, EMB); if (swell) hi.rect(x, y + 2.6, sx(Math.min(15, i + 3)) + w - x, 2, EMB); if (rev && i >= 2) hi.rect(sx(i - 2), y + 2.6, sx(i - 1) + w - sx(i - 2), 2, EMB) } });   // a reverse: an orange bar over the two steps it rises through · the PERC row holds the ride and the toms   // a swell: an orange bar across the beat it rises over · ticks show as small blocks on the hat row, felt kicks as kicks   // an open hat wears a mark above its step; small blocks are ghost snares
  [['BEAT', BEATS[S.drums].name, 6.5], ['LEVEL', LEVELS[S.drumLv], 103]].forEach(([nm, v, x], k) => { const bx = PX + x, on = S.field === k, sc = Math.min(.714, 68 / (hi.textW(v) + (v.length - 1) * .65));
    legendBox(bx, PY + 86, 90.5, 17.5, nm, on ? WHITE : LIGHT); hi.text(v, bx + 45.25, PY + 94.75 - 3.5 * sc, TX(k && !B ? DIM : on && S.editing ? EMB : WHITE, {align: 'c', sc})); sideArrows(bx + 5, bx + 85.5, PY + 92, on) });
  /* the four drum knobs (Zac 12-15): FILTER is centre-zero (− low pass, + high pass), the others 0..10 */
  DRUM_KNOBS.forEach((nm, k) => { const v = S.dfx[k], on = S.field === k + 2, v10 = k ? v : (v + 10) / 2, shown = k === 0 ? (v ? (v < 0 ? 'LO ' : 'HI ') + Math.abs(v) : '0') : v;
    dial(PX + 100 + (k - 1.5) * 46, PY + 119.5, 7.5, v10, nm, on, shown, k ? '' : 'bi') }) }
/* EXPORT: what will be written, how long it is, and the one thing to choose — how many bars */
function pgExport() {   // (Build 62, the menu law · 12-Export)
  const p = loopPlan(), now = nowS(), busy = S.exporting, said = busy || now < S.exportMsgUntil, c = said ? EMB : WHITE, g = hi.pen(c, 255, hi.lw * 1.15), x = PC, y = PY + 42.4, lift = busy ? (now * 2 % 1) * 3 : 0;
  hi.frame(PX + 82.2, PY + 24.4, 35.6, 36, LIGHT);
  g.beginPath(); g.moveTo(x - 6.5, y + 1.5); g.lineTo(x - 6.5, y + 6.5); g.lineTo(x + 6.5, y + 6.5); g.lineTo(x + 6.5, y + 1.5); g.moveTo(x, y + 3 - lift); g.lineTo(x, y - 7 - lift); g.moveTo(x - 4, y - 3 - lift); g.lineTo(x, y - 7 - lift); g.lineTo(x + 4, y - 3 - lift); g.stroke();   // a tray, and an arrow rising out of it
  hi.text(said ? S.exportMsg : 'THE LOOP YOU HEAR', PC, PY + 68.3, TX(c, {align: 'c', track: 1.6}));
  { const v = EXPORT_BARS[S.exportBars] + (EXPORT_BARS[S.exportBars] > 1 ? ' BARS' : ' BAR'), on = S.field === 1; hi.frame(PX + 45.3, PY + 86.8, 109.4, 19.7, HD); hi.text(v, PC, PY + 93.3, TX(on && S.editing ? EMB : WHITE, {align: 'c', sc: .96, track: 1})); sideArrows(PX + 51, PX + 148.7, PY + 94, on) }
  hi.uline(PX + 6.5, PY + 119.5, PX + PW - 6.5, PY + 119.5, HAIR);
  /* what will be written: three columns, mirrored about the centre */
  [['LENGTH', p.secs.toFixed(2) + ' S', 37.7], ['AUDIO', 'WAV · 24 BIT', 100], ['NOTES', 'MIDI', 162.3]].forEach(([k, v, cx]) => { hi.text(k, PX + cx, PY + 129.5, {c: LIGHT, sc: .61, track: .65, align: 'c'}); hi.text(v, PX + cx, PY + 140.2, TX(WHITE, {align: 'c', track: .45})) });   // (no TEMPO row, no file name: the corner shows the tempo — Zac 12-15 "NO REDUNDANCY")
  for (const dx of [68.9, 131.1]) hi.uline(PX + dx, PY + 128, PX + dx, PY + 147, HAIR);
}
/* SOUND: two instruments and four dials. Every dial has a home on the page, and its home lights orange while that dial is the one in focus:
   TONE the wave on the scope · PUNCH the peak of the envelope · ATTACK its rise · TAIL its fall.
   (Zac 12-15: "the SCOPE and ENVELOPE boxes in SOUNDS could have a good deal more sophistication and fine design") */
let scopeBuf = null, scopePk = 0;   // the scope reads the output into scopeBuf; scopePk = the level reading, held a moment so the number is calm
const fmtT = x => x < .0995 ? Math.round(x * 1000) + ' MS' : (x < .995 ? x.toFixed(2).replace(/^0/, '') : x.toFixed(1)) + ' S';
function pgSound(L) {   // (Build 62, the menu law · 06-Sound)
  const e = S.engine, sd = S.sound[e], sh = shapeNow(), fd = S.field, bx = PX + 6.5, by = PY + 22.5, bw = 90.5, bh = 53, g = hi.ctx;
  const dots = (x, y, w, h) => { for (let gx = x + 6; gx < x + w - 2; gx += 6) for (let gy = y + 6; gy < y + h - 2; gy += 6) hi.rect(gx, gy, .4, .4, DIM) };
  /* THE SCOPE. A bench oscilloscope's glass: a centre cross ruled with fine ticks. The time base follows the note — two whole waves across the
     glass, locked to a rising edge — so the wave stands still and you see its SHAPE (what TONE turns). Two readings: its pitch and its level. */
  const my = by + bh / 2, mx = bx + bw / 2;
  hi.frame(bx, by, bw, bh, HD); dots(bx, by, bw, bh); hi.uline(bx, my, bx + bw - .5, my, HAIR); hi.uline(mx, by, mx, by + bh - .5, HAIR);
  let hz = 0;
  if (au.analyser && au.ac) { const N = au.analyser.fftSize, sr = au.ac.sampleRate; if (!scopeBuf || scopeBuf.length !== N) scopeBuf = new Float32Array(N); au.analyser.getFloatTimeDomainData(scopeBuf);
    let peak = 0, z = 0, z2 = 0; for (let i = 0; i < N; i++) { const a = Math.abs(scopeBuf[i]); if (a > peak) peak = a } scopePk = Math.max(peak, scopePk * .94);
    for (let i = 1; i < N / 2; i++) if (scopeBuf[i - 1] < 0 && scopeBuf[i] >= 0) { if (!z) z = i; else if (i - z > 8) { z2 = i; break } }
    hz = L.ev ? 440 * Math.pow(2, (L.ev.midi - 69) / 12) * au.tapeSpeed() : (peak > .004 && z2 ? sr / (z2 - z) : 0);
    const per = hz ? sr / hz : 0, room = N - z - 2, span = per ? (per * 2 <= room ? per * 2 : per <= room ? per : room) : Math.min(room, 528);
    const p = hi.pen(fd === 1 ? EMB : HL, 255, hi.lw * 1.15); g.save(); g.beginPath(); g.rect(bx + .5, by + .5, bw - 1, bh - 1); g.clip(); p.beginPath();
    for (let q = 0; q <= 176; q++) { const f = z + q / 176 * span, i0 = Math.floor(f), v = scopeBuf[i0] + (scopeBuf[Math.min(N - 1, i0 + 1)] - scopeBuf[i0]) * (f - i0), x = bx + .25 + q / 176 * bw, y = my + .25 - Math.max(-1, Math.min(1, v * 2.2)) * (bh / 2 - 5); if (q) p.lineTo(x, y); else p.moveTo(x, y) }
    p.stroke(); g.restore() }
  hi.text(hz ? Math.round(hz) + ' HZ' : '-- HZ', bx + 4, by + 3.5, {c: hz ? HG : HD, sc: .5, track: .5}); hi.text(scopePk > .0015 ? Math.round(20 * Math.log10(scopePk)) + ' DB' : '-- DB', bx + bw - 4, by + 3.5, {c: scopePk > .0015 ? HG : HD, sc: .5, track: .5, align: 'r'});
  /* THE ENVELOPE. Its four stages — attack, decay, sustain, release — each drawn in its true shape (a straight rise, then curves that settle), each
     as wide as its time allows on a gentle scale, so a 4 ms attack and a 2 s tail share one drawing. The dashed line is the peak as designed:
     PUNCH lifts the peak above it or eases it below. A dot rides the curve with every note that plays. */
  const E = AU.shaped(e, sd, sh), ex = PX + 102.5, ew = 90.75, ey = by, eh = bh, x0 = ex + 5, x1 = ex + ew - 5, base = ey + eh - 11, topY = ey + 11, pk = 1 + .18 * (sh[1] - 5) / 5, yOf = v => base - v / 1.18 * (base - topY);
  /* the note's real length on this pattern (TAIL below 5 shortens the note itself) · an attack longer than the note is fitted inside it and blooms late */
  const gate0 = [.85, 2.6, .7][e] * stepSeconds(R.PATTERNS[S.pattern].grid) * R.GATES[S.gate], gate = AU.holdFor(gate0, sh, hz || 220), ea = Math.min(E.a, gate), aw = E.a > gate ? Math.min(1, (E.a / gate - 1) / 3) : 0;
  const wr = x => Math.pow(Math.max(.002, x), .45), ws = [wr(E.a), wr(E.d), wr(.25 * gate / gate0), wr(E.r)], wt = ws[0] + ws[1] + ws[2] + ws[3], W4 = ws.map(w => w / wt * (x1 - x0)), X = [x0, x0 + W4[0], x0 + W4[0] + W4[1], x0 + W4[0] + W4[1] + W4[2], x1];
  const dk = u => (Math.exp(-4 * u) - Math.exp(-4)) / (1 - Math.exp(-4)), lev = [u => pk * u * (1 - aw + aw * u * u), u => E.s + (pk - E.s) * dk(u), () => E.s, u => E.s * dk(u)];
  hi.frame(ex, ey, ew, eh, HD); dots(ex, ey, ew, eh); hi.uline(x0, base, x1, base, HD); hi.dash(x0, yOf(E.s), x1, yOf(E.s), MID, 255, 1, 2);
  for (let k = 0; k < 4; k++) { const p = hi.pen((k === 0 && fd === 3) || (k === 3 && fd === 4) ? EMB : HL, 255, hi.lw * 1.15); p.beginPath();
    for (let q = 0; q <= 24; q++) { const u = q / 24, x = X[k] + u * W4[k] + .25, y = yOf(lev[k](u)) + .25; if (q) p.lineTo(x, y); else p.moveTo(x, y) } p.stroke();
    if (k) hi.uline(X[k], base, X[k], base + 2, HG);
    hi.text('ADSR'[k], (X[k] + X[k + 1]) / 2, base + 4, {c: (k === 0 && fd === 3) || (k === 3 && fd === 4) ? EMB : HG, sc: .5, align: 'c'}) }
  const node = (x, y, c) => { hi.rect(x - 1.1, y - 1.1, 2.2, 2.2, BG); hi.frame(x - 1.1, y - 1.1, 2.2, 2.2, c) }   // square nodes, the attack's orange
  node(X[1], yOf(pk), EMB); node(X[2], yOf(E.s), fd === 2 ? EMB : HL); node(X[3], yOf(E.s), HL); node(X[4], base, HL);
  hi.text('A ' + fmtT(E.a), ex + 4, ey + 3.5, {c: fd === 3 ? EMB : LIGHT, sc: .55, track: .5}); hi.text('R ' + fmtT(E.r), ex + ew - 4, ey + 3.5, {c: fd === 4 ? EMB : LIGHT, sc: .55, track: .5, align: 'r'});
  if (L.ev) { const el = au.heard() - L.ev.t, td = E.d * 3; let st = -1, u = 0;
    if (el < 0) st = -1; else if (el < ea) { st = 0; u = el / ea } else if (el < gate) { if (el - ea < td) { st = 1; u = (el - ea) / td } else { st = 2; u = Math.min(1, (el - ea - td) / Math.max(.001, gate - ea - td)) } } else if (el - gate < E.r) { st = 3; u = (el - gate) / E.r }
    if (st >= 0) hi.udisc(X[st] + u * W4[st], yOf(lev[st](u)), 1.5, EMB) }
  /* the sound's name across the width; under it TONE · PUNCH | LEVEL | ATTACK · TAIL, mirrored round LEVEL */
  { const nm = AU.ENGINES[e].sounds[sd].name, on0 = fd === 0, x = PX + 6.5, y = PY + 82.9, w = 186.75, h = 19.7; hi.frame(x, y, w, h, HD); hi.text(nm, x + w / 2, y + h / 2 - 3.4, TX(WHITE, {align: 'c', sc: .96, track: .8})); sideArrows(x + 6, x + w - 6, y + 7.4, on0) }
  [19.5, 50, 146.5, 180].forEach((cx, k) => dial(PX + cx, PY + 119.5, 7.5, sh[k], ['TONE', 'PUNCH', 'ATTACK', 'TAIL'][k], fd === k + 1, null, 'detent'));
  for (const sx of [82, 118]) hi.uline(PX + sx, PY + 110, PX + sx, PY + 151, HAIR);
  { const on = fd === 5, cx = PX + 100; hi.text((S.level > 0 ? '+' : '') + S.level, cx, PY + 116, TX(on && S.editing ? EMB : WHITE, {align: 'c', sc: .96})); sideArrows(cx - 11, cx + 11, PY + 117, on);
    hi.text('LEVEL', cx, PY + 133.5, TX(on ? WHITE : LIGHT, {align: 'c'})); hi.text('DB', cx, PY + 143.5, TX(MID, {align: 'c'})) }
}
function pgPattern(L) {
  const LF = R.lanesFor(S.pattern, S.cx, S.poly), swing = S.swing ? R.SWINGS[S.swing] : (LF.swing || .5), fd = S.field, mo = machOn(), own = mo && machOwn(mo, LF.lanes[0].n);
  /* (Build 62, the menu law · 07-Pattern) the groove on top as the header; the machine and its PATTERN number; the steps in fours; RATE ·
     GATE · SWING; COMPLEXITY across the foot. Whatever a machine takes over dims (Build 60). */
  header(R.PATTERNS.map(p => p.name), S.pattern, fd === 0, own);
  { const x = PX + 6.5, y = PY + 36, w = 122.5, h = 17.5; hi.frame(x, y, w, h, HD); hi.text(mo ? machName(mo) : 'OFF', x + w / 2, y + 6.3, TX(mo ? WHITE : LIGHT, {align: 'c'})); sideArrows(x + 5, x + w - 5, y + 6.3, fd === 1) }
  { const x = PX + 134.5, y = PY + 36, w = 58.5, h = 17.5; legendBox(x, y, w, h, 'PATTERN'); hi.text(String(S.machSeed), x + w / 2, y + 6.3, TX(mo ? (fd === 2 && S.editing ? EMB : WHITE) : MID, {align: 'c'})); sideArrows(x + 5, x + w - 5, y + 6.3, fd === 2) }
  /* the steps: the first lane full size, in groups of four where the bar divides that way; any other lanes as fine strips under it */
  LF.lanes.forEach((ln, li) => { const n = ln.n, grp = n % 4 === 0 && n <= 32 ? 4 : n, ng = Math.ceil(n / grp), gap = ng > 1 ? 5.25 : 0, cw = (186.5 - 2 - gap * (ng - 1)) / n,
      x0 = PX + 7.5, y = PY + (li ? 71.5 + li * 2.5 : 62), h = li ? 1.5 : 8.75, cur = L.step >= 0 ? L.step % n : -1;
    for (let k = 0; k < n; k++) { const x = x0 + k * cw + Math.floor(k / grp) * gap + (k % 2 && li === 0 ? (swing - .5) * 2 * cw * .6 : 0), w = cw - (li ? 1 : 2.25), on = ln.hits[k];
      if (k === cur && !own) hi.rect(x, y, w, h, on ? EMB : HD); else if (on) hi.rect(x, y, w, h, own ? HD : li ? LIGHT : WHITE); else if (!li) hi.frame(x, y, w, h, DIM) } });
  /* RATE · GATE · SWING: name, a small picture, the value — name and value in one style */
  [['RATE', R.RATES[S.rate].name], ['GATE', Math.round(R.GATES[S.gate] * 100) + '%'], ['SWING', S.swing ? Math.round(R.SWINGS[S.swing] * 100) + '%' : 'GROOVE']].forEach(([nm, val], i) => {
    const x = PX + 6.5 + i * 64, y = PY + 79, w = 58.5, h = 38.5, on = fd === i + 3, gy = y + 18.5; card(x, y, w, h, nm, val, on, on && S.editing ? EMB : WHITE);
    if (i === 0) [[16, 0], [8, 20], [4, 32]].forEach(([bw, off], r) => hi.rect(x + 9.5 + off, gy, bw, 2.5, r === S.rate ? (on ? EMB : WHITE) : DIM));
    else if (i === 1) { const L1 = w - 16, f = Math.min(1, R.GATES[S.gate] / 3); hi.rect(x + 8, gy, L1, 2.5, DIM); hi.rect(x + 8, gy, L1 * f, 2.5, on ? EMB : WHITE); hi.rect(x + 8 + L1 / 3 - .5, gy - 1.5, .6, 1.5, MID) }
    else for (let k = 0; k < 4; k++) { const hh = k % 2 ? 2.5 : 5; hi.rect(x + 16 + k * 8 + (k % 2 ? (swing - .5) * 2 * 6 : 0), gy + 2.5 - hh, 1.6, hh, k % 2 ? (on ? EMB : LIGHT) : WHITE) } });
  /* COMPLEXITY: its name, its value under it (Zac 12-17), then eight bars rising across the whole width */
  const cxOn = fd === 6; hi.text('COMPLEXITY', PX + 6.5, PY + 124, TX(cxOn ? WHITE : LIGHT)); hi.text(S.cx + ' · ' + R.LEVEL_NAMES[S.cx - 1], PX + 6.5, PY + 134.5, TX(cxOn && S.editing ? EMB : WHITE));
  for (let k = 0; k < 8; k++) { const hgt = 4 + k * 2.6, x = PX + 6.5 + k * 23.6, w = 21.1, y = PY + 176 - hgt;
    if (k < S.cx) hi.rect(x, y, w, hgt, k === S.cx - 1 ? EMB : LIGHT); else hi.frame(x, y, w, hgt, HD) }
}
/* one cycle of a direction, as steps on the note ladder. Random kinds show a sample; RANDOM ONCE shows the very pattern that's looping. */
function dirSequence(id, n) {
  if (MM[id]) return machFigure(id);   // a MACHINE: its own figure, as it stands now
  const sample = (kind, len) => { const p = new R.Picker(), pl = [...Array(n).keys()], o = []; for (let i = 0; i < len; i++) o.push(p.next(kind, pl, [])[0]); return o };
  if (id === 'chord') return {seq: [-1]};
  if (id === 'once') return {seq: picker.onceP && picker.onceN === n ? picker.onceP.map(v => v % n) : sample('once', 8)};
  if (id === 'random' || id === 'shuffle') return {seq: sample(id, id === 'shuffle' ? n : 16), free: true, scatter: true};
  if (id === 'walk') return {seq: sample('walk', 16), free: true};
  if (id === 'order') { const ord = drawnOrder(); if (ord.length) { const P = pool(); return {seq: ord.map(m => Math.max(0, P.indexOf(m)))} } }
  return {seq: R.cycle(id, n)};
}
const figMem = {key: '', seq: [], at: []};   // (Build 62) the figure as last drawn: a note that changes flares
function pgDirection(L) {
  const id = R.DIRECTIONS[S.dir].id, D = dirSequence(id, pool().length), n = D.lines || pool().length, every = Math.ceil(D.seq.length / 24), seq = D.seq.filter((_, i) => i % every === 0), len = seq.length;
  /* THE FIGURE (Build 62, Zac 12-17: "love this page, can we somehow make the visual 10x more sophisticated yet simple"), drawn like a sequencer's
     own screen: the chord's notes named on their lines (spelled by the key), every step standing on a stem from the floor to its note with a faint
     thread through them, the beats ticked along the floor, the step being heard lit orange from floor to note, the steps already played this
     round brighter than the ones to come — and a note the machine has just changed (DRIFT) flares orange for a moment, so you watch it evolve. */
  const P = pool(), LN = D.notes || P, named = id !== 'chord' && n <= 12 && (!D.lines || (D.notes && D.notes.length === n)), gw = named ? 18.5 : 0;
  const names = named ? T.spellNotes(LN, keyCtx()).map((nm, k) => { const al = nm.includes('×') ? 2 : nm.includes('♭♭') ? -2 : nm.includes('♯') ? 1 : nm.includes('♭') ? -1 : 0; return nm + (Math.floor((LN[k] - al) / 12) - 1) }) : [];   // spelled by the key, with the octave the LETTER sits in (B♯3 = the C4 key)
  const bx = PX + 9, by = PY + 14, bw = PW - 21, bh = 72, rh = Math.min(16, (bh - 14) / Math.max(1, n - 1)), sx0 = bx + gw, sw = bw - gw, cw = sw / Math.max(len, 4), x0 = sx0 + (sw - cw * len) / 2 + cw / 2;   // (Build 62, the menu law) no box: the staff stands on its own
  const pad = (bh - (n - 1) * rh) / 2 + 2, yOf = k => by + bh - pad - k * rh, floor = by + bh - 3;
  for (let k = 0; k < n; k++) { hi.uline(sx0, yOf(k), bx + bw, yOf(k), HAIR); if (named && rh >= 5.5) hi.text(names[k] || '', bx, yOf(k) - 1.9, {c: MID, sc: .55, track: .3}) }   // the staff: one hairline per note, named
  const cur = !D.free && L.ev && L.ev.pi >= 0 ? Math.floor(L.ev.pi % D.seq.length / every) : -1, now = L.ev && !D.lines ? Math.min(n - 1, L.ev.idx) : -1;
  if (id === 'chord') { for (let k = 0; k < n; k++) { const y = yOf(k); hi.rect(PC - 6, y - 1.5, 12, 3, L.ev && L.ph < .4 ? EMB : HL) } }
  else {
    const t = nowS(), fk = id + ':' + S.machSeed + ':' + len + ':' + n;   // a changed note: remembered against the same figure only
    if (figMem.key !== fk) { figMem.key = fk; figMem.seq = seq.slice(); figMem.at = seq.map(() => -9) } else seq.forEach((k, i) => { if (figMem.seq[i] !== k) { figMem.seq[i] = k; figMem.at[i] = t } });
    for (let i = 0; i < len; i++) { const x = x0 + i * cw, beat = (i * every) % 4 === 0; hi.uline(x, floor + 1, x, floor + (beat ? 3 : 2), beat ? HG : HD) }   // the beats along the floor
    if (!D.scatter) for (let i = 1; i < len; i++) hi.uline(x0 + (i - 1) * cw, yOf(seq[i - 1]), x0 + i * cw, yOf(seq[i]), HD);   // the thread (loose dots for chance)
    if (cur >= 0) hi.uline(x0 + cur * cw, by + 1, x0 + cur * cw, floor, [96, 36, 8]);   // the playhead, a faint orange hairline
    seq.forEach((k, i) => { const x = x0 + i * cw, y = yOf(k), past = cur < 0 || i < cur, c = i === cur ? EMB : past ? HL : HG;
      hi.uline(x, floor, x, y + 1.6, i === cur ? EMB : past ? HG : HD);   // the stem
      if (i === cur) { hi.udisc(x, y, 1.8, EMB); hi.ucirc(x, y, 3.6, EMB) } else hi.udisc(x, y, 1.3, D.scatter ? HG : c);
      const fl = t - figMem.at[i]; if (fl < .7) hi.ucirc(x, y, 2 + fl * 6, EMB, Math.round(255 * (1 - fl / .7))) });   // just changed by the machine
    if (now >= 0) { hi.rect(sx0 - 2, yOf(now) - 1, 3, 2, EMB); if (D.free) hi.uline(sx0 + 3, yOf(now), bx + bw, yOf(now), [120, 44, 8]) } }   // the note sounding now, on its line
  /* (Build 62, the menu law) METER · CHANCE · GHOSTS as cards (name and value one style), the direction across two columns, DRIFT in the third */
  [['METER', ['OFF', '3/4', '5/8', '7/8'][S.poly]], ['CHANCE', S.chance ? String(S.chance) : 'OFF'], ['GHOSTS', GHOSTS[S.ghost]]].forEach(([nm, val], i) => {
    const x = PX + 6.5 + i * 64, y = PY + 92, w = 58.5, h = 37.5, on = S.field === i + 1, gy = y + 17, act = i === 0 ? S.poly : i === 1 ? S.chance : S.ghost;
    card(x, y, w, h, nm, val, on, act ? (on && S.editing ? EMB : WHITE) : MID);
    if (i === 0) { const m = R.lanesFor(S.pattern, S.cx, S.poly).lanes[0].n, g = R.lanesFor(S.pattern, S.cx, S.poly).grid; for (let j = 0; j < 3; j++) { const ww = 38 * (j === 2 && S.poly ? m / g : 1); hi.rect(x + 10.25, gy - 2 + j * 2, Math.min(38, ww), .7, j === 2 && S.poly ? (on ? EMB : WHITE) : DIM) } }   // the bar, and the figure's own length under it
    else if (i === 1) for (let j = 0; j < 8; j++) { const lit = j === 0 || hashU(j * 3 + 1 + S.machSeed % 997) >= S.chance * .035; hi.rect(x + 9.5 + j * 5, gy - 2.5, 2.2, 5, lit ? (S.chance ? WHITE : DIM) : HD) }   // eight steps, the ones that rest dark
    /* (Build 63, Zac 12-17: "i cant tell if the 4 dots on ghosts work ... can it share the number of dots?") a little score of the setting: the white dot is
       your note, and each ghost is one more dot — as far right as it is steps later, higher or lower as it sounds, as big as it is loud. OFF is one dot. */
    else { const plan = GHOST_PLAN[S.ghost] || [], x0 = x + 12, y0 = gy + 1.5, DY = {oct: -4.6, oct2: -6, up1: -3.3, up2: -6, same: 0, mir: -3.3, dn: 4.4, dn1: 2.4, dn2: 3.8, dn3: 5.2};
      hi.udisc(x0, y0, 1.9, WHITE); plan.forEach(([d, how, lv]) => { const gx = x0 + d * 4, g2 = y0 + (DY[how] || 0), r = .8 + lv * 2; if (d) hi.uline(x0 + 2.3, y0, gx - r - .8, g2, HD); hi.udisc(gx, g2, r, on ? EMB : LIGHT) }) } });   // a note and its ghosts
  { const on0 = S.field === 0, on4 = S.field === 4, mo = machOn(), nm = R.DIRECTIONS[mo ? (S.dirSimple || 0) : S.dir].name, x = PX + 6.5, y = PY + 137, w = 122.5, h = 18;
    hi.frame(x, y, w, h, HD); const k = Math.min(.85, (w - 26) / hi.textW(nm)); hi.text(nm, x + w / 2, y + 9 - 3.5 * k, TX(mo ? DIM : WHITE, {align: 'c', sc: k})); sideArrows(x + 5, x + w - 5, y + 6.3, on0);   // (Build 60) taken over by a machine: dimmed, never broken
    const x4 = PX + 134.5, w4 = 58.5, val = S.drift ? 'DRIFT ' + S.drift : 'LOCKED'; hi.frame(x4, y, w4, h, HD);
    const k4 = Math.min(.714, (w4 - 22) / hi.textW(val)); hi.text(val, x4 + w4 / 2, y + 9 - 3.5 * k4, TX(S.drift ? (on4 && S.editing ? EMB : WHITE) : MID, {align: 'c', sc: k4})); sideArrows(x4 + 4, x4 + w4 - 4, y + 6.3, on4) }
}
function keyboard(x, y, wk, hgt, lo, on, play, act, octs) {   // a hairline keyboard, 7 white keys to the octave, every edge between two keys ONE line (Zac 12-15: "don't have 2 lines competing")
  const span = 12 * (octs || 1), BLK = [1, 3, 6, 8, 10], c = act ? DIM : HD, bw = wk * .64, bh = hgt * .6, yb = y + hgt, whites = [], blacks = []; let wi = 0;
  for (let m = lo; m < lo + span; m++) { if (BLK.includes(m % 12)) blacks.push([m, x + wi * wk - bw / 2]); else { whites.push([m, x + wi * wk]); wi++ } }
  const X1 = x + wi * wk;
  for (const [, kx] of blacks) hi.rect(kx, y, bw, bh, act ? SELF : [10, 9, 9]);
  hi.uline(x, y, X1, y, c); hi.uline(x, yb, X1, yb, c);
  for (let i = 0; i <= wi; i++) { const xx = x + i * wk, b = blacks.find(q => q[1] < xx && q[1] + bw > xx); hi.uline(xx, b ? y + bh : y, xx, yb, c) }
  for (const [, kx] of blacks) { hi.uline(kx, y, kx, y + bh, c); hi.uline(kx + bw, y, kx + bw, y + bh, c); hi.uline(kx, y + bh, kx + bw, y + bh, c) }
  for (const [m, kx] of whites) if (on.has(m)) hi.udisc(kx + wk / 2, yb - 3.2, .95, m === play ? EMB : (act ? WHITE : HG));   // (Build 62) dots, the one sounding orange
  for (const [m, kx] of blacks) if (on.has(m)) hi.udisc(kx + bw / 2, y + bh - 2.8, .85, m === play ? EMB : (act ? WHITE : HG));
}
function pgRange(L) {   // (Build 62, the menu law · 09-Range) three keyboards in rows; each names its octave (the menu frames the one in focus)
  const chord = chordNow(), lo = 12 * Math.floor(Math.min(...chord) / 12), playing = L.ev ? L.ev.midi - SHIFT[S.engine] : -1;
  for (let r = 0; r < 3; r++) { const y = PY + 12.25 + r * 31, o = S.octs[r], act = o !== null, grab = S.field === r && S.editing;
    hi.frame(PX + 6.5, y, 186.5, 26.6, HD);
    hi.text('OCT', PX + 13.5, y + 6, {c: act ? LIGHT : DIM, sc: .61, track: .65}); hi.text(octName(o), PX + 13.5, y + 14.3, {c: act ? (grab ? EMB : WHITE) : DIM, sc: .96, track: .6});
    keyboard(PX + 46, y + 3.6, 9.32, 19.4, lo + (act ? o : 0) * 12, new Set(act ? chord.map(m => m + o * 12) : []), playing, act, 2) }
  /* how many notes the chord has | how many the arp is playing across the keyboards, mirrored about a hairline */
  const P = pool(), nc = String(new Set(chord.map(m => m % 12)).size), np = String(P.length), cy = PY + 122.5;
  hi.uline(PC, cy - 8.5, PC, cy + 8.5, HAIR);
  { const w = hi.text(nc, PC - 7, cy - 5.75, {c: WHITE, sc: 1.64, align: 'r'}); hi.text('IN THE CHORD', PC - 12 - w, cy - 2.1, {c: LIGHT, sc: .61, track: .65, align: 'r'}) }
  { const w = hi.text(np, PC + 7, cy - 5.75, {c: EMB, sc: 1.64}); hi.text('IN PLAY', PC + 12 + w, cy - 2.1, {c: LIGHT, sc: .61, track: .65}) }
  /* the whole piano, C1 to C7: a tick at every other key, a taller one at every C, and a line for every note the arp lives on */
  const x0 = PX + 6.5, wx = 186.5 / 72, sy = PY + 150.7, xOf = m => x0 + (m - 24) * wx, cur = L.ev ? L.ev.midi : -1;
  hi.uline(x0, sy, x0 + 186.5, sy, MID);
  for (let m = 24; m <= 96; m += 2) { const c = m % 12 === 0; hi.uline(xOf(m), sy - (c ? 3 : 1.5), xOf(m), sy, c ? LIGHT : DIM) }
  [[24, 'C1', 'l'], [60, 'C4', 'c'], [96, 'C7', 'r']].forEach(([m, t, al]) => hi.text(t, xOf(m), sy + 2.5, {c: MID, sc: .55, track: .3, align: al === 'l' ? undefined : al}));
  for (const n of P) if (n >= 24 && n <= 96) hi.uline(xOf(n), sy - (n === cur ? 8.5 : 6.5), xOf(n), sy, n === cur ? EMB : WHITE)
}
function pgTempo(L) {   // (Build 62, the menu law · 10-Tempo)
  const cx = PC, cy = PY + 96.7, R0 = 64.5, ang = b => Math.PI * (1 + (b - 40) / 200), a = ang(S.bpm), tap = nowS() - (S.tapFlash || 0) < .15, grab = S.field === 0 && S.editing;
  /* a tick every 5, longer every 10, longest every 40 with its number inside; everything up to the tempo lit orange */
  hi.ucirc(cx, cy, R0 - 1.2, EMB, 255, Math.PI, a);
  for (let b = 40; b <= 240; b += 5) { const t = ang(b), major = b % 40 === 0, r0 = major ? R0 - 5 : b % 10 === 0 ? R0 - 2.8 : R0 - 1.4, lit = b <= S.bpm;
    hi.uline(cx + Math.cos(t) * r0, cy + Math.sin(t) * r0, cx + Math.cos(t) * R0, cy + Math.sin(t) * R0, lit ? EMB : major ? LIGHT : DIM);
    if (major) hi.text(String(b), cx + Math.cos(t) * (R0 - 13.5), cy + Math.sin(t) * (R0 - 13.5) - 1.9, {c: LIGHT, sc: .55, track: .3, align: 'c'}) }
  hi.uline(cx, cy, cx + Math.cos(a) * (R0 - 2), cy + Math.sin(a) * (R0 - 2), EMB);
  /* the tempo itself: its backing cuts the needle where they cross */
  { const v = String(S.bpm), w = hi.textW(v, 2.57) + (v.length - 1); hi.rect(cx - w / 2 - 2, PY + 53, w + 4, 32, BG);
    hi.text(v, cx, PY + 54.8, {c: grab ? EMB : WHITE, sc: 2.57, track: 1, align: 'c'}); hi.text('BPM', cx, PY + 79, {c: LIGHT, sc: .61, track: .9, align: 'c'}) }
  hi.udisc(cx, cy, 2.3, BG); hi.ucirc(cx, cy, 2.3, tap ? EMB : WHITE);
  hi.uline(PX + 6.5, PY + 113.8, PX + PW - 6.5, PY + 113.8, HAIR);
  for (let b = 0; b < 4; b++) { const x = cx + (b - 1.5) * 6 - 1.5; if (b === L.beat % 4) hi.rect(x, PY + 125.2, 3, 3, L.ph < .5 ? EMB : LIGHT); else hi.frame(x, PY + 125.2, 3, 3, DIM) }
  /* the numbers a producer wants for delays and samples, mirrored either side of TAP */
  const g = R.PATTERNS[S.pattern].grid, st = stepSeconds(g);
  hi.text('ONE STEP', PX + 9, PY + 135.4, {c: LIGHT, sc: .61, track: .65}); { const w = hi.text(String(Math.round(st * 1000)), PX + 9, PY + 143.5, {c: WHITE, sc: .96, track: .6}); hi.text('MS', PX + 11 + w, PY + 145.5, {c: LIGHT, sc: .5, track: .3}) }
  hi.text('ONE BAR', PX + 191, PY + 135.4, {c: LIGHT, sc: .61, track: .65, align: 'r'}); { const w = hi.text('S', PX + 191, PY + 145.5, {c: LIGHT, sc: .5, align: 'r'}); hi.text((st * g).toFixed(2), PX + 189 - w, PY + 143.5, {c: WHITE, sc: .96, track: .6, align: 'r'}) }
  hi.frame(PX + 81, PY + 133.2, 37.7, 16, tap ? EMB : LIGHT); hi.text('TAP', PC, PY + 138.7, TX(tap ? EMB : WHITE, {align: 'c', track: .9}));

}
/* CHORDS: the key on top (KEY and MAJOR / MINOR), the progressions that belong to it, the chords themselves as cards — each with its Roman
   numeral in the key — and AUTO at the foot. While a choice is open the cards show what it would give. */
/* (Build 62) where chord i's card sits: one row of up to four centred under PROGRESSION, or two rows (five to eight chords), each row centred */
const chordRect = i => { const n = S.slots.length, rows = n > 4 ? 2 : 1, per = Math.ceil(n / rows), r = Math.floor(i / per), c = i % per, inRow = Math.min(per, n - r * per), gap = 9, w = Math.min(41.5, (187 - gap * (per - 1)) / per), h = rows > 1 ? 17 : 25.5, x0 = 100 - (inRow * w + (inRow - 1) * gap) / 2;
  return [x0 + c * (w + gap), rows > 1 ? 101.5 + r * 20.5 : 108.5, w, h] };
function pgChords(L) { const ps = T.progsFor(S.mode), pv = S.progIdx >= 0 && ps[S.progIdx], playing = L.ev ? L.ev.slot : -1, fd = S.field;
  header(['CHANGES', 'NOTES'], S.src, fd === 0);   // ARP PLAYS, the same switch as on NOTES
  /* (Build 62, the menu law · 04-Changes) KEY | SCALE, mirrored about a hairline */
  [['KEY', T.keyName(S.key, S.mode).split(' ')[0], 53.5, 1], ['SCALE', T.MODES[S.mode], 146.5, 2]].forEach(([nm, v, cx, f]) => { const k = Math.min(1.93, 84 / (hi.textW(v) + (v.length - 1) * .6));
    hi.text(nm, PX + cx, PY + 29.5, {c: LIGHT, sc: .61, track: .65, align: 'c'}); hi.text(v, PX + cx, PY + 40.5 + 6.75 * (1 - k / 1.93), {c: WHITE, sc: k, track: .6, align: 'c'}); sideArrows(PX + cx - 40, PX + cx + 40, PY + 44.5, fd === f) });
  hi.uline(PX + 100, PY + 30, PX + 100, PY + 60, HAIR); hi.uline(PX + 6.5, PY + 72, PX + PW - 6.5, PY + 72, HAIR);
  hi.text('PROGRESSION', PC, PY + 81, {c: LIGHT, sc: .61, track: .65, align: 'c'});
  { const nm = pv && progActive() ? pv.name : 'YOUR OWN CHORDS'; hi.text(nm, PC, PY + 89.5, TX(pv && progActive() ? WHITE : LIGHT, {align: 'c', sc: .96, track: .8})); sideArrows(PX + 14, PX + PW - 14, PY + 90.5, fd === 3) }   // (its numerals are on the cards below, each under its own chord)
  const cbi = CTL.CHORDS.findIndex(q => q.k === 'cbars'), grab = S.editing && S.ctl === cbi; cbShown = fd === cbi;   // (Build 54) the BARS box is the one you are on: every card wears its number top right
  S.slots.forEach((c, i) => { const [rx, ry, w, h] = chordRect(i), x = PX + rx, y = PY + ry, sel = i === S.slot, mine = grab && i === S.cbSel, two = h < 20;
    if (i && chordRect(i - 1)[1] === ry) hi.text('▶', x - 4.5, y + h / 2 - 1.2, {c: MID, sc: .4, align: 'c'});
    hi.frame(x, y, w, h, mine ? EMB : sel && fd === 4 ? LIGHT : HD); if (i === playing) hi.uline(x + 4, y + h - 1.5, x + w - 4, y + h - 1.5, EMB);
    if (cbShown) hi.text(S.auto ? String(barsOf(i)) : '-', x + w - 2.5, y + 2, {c: mine ? EMB : S.auto ? WHITE : DIM, sc: .55, align: 'r'});
    const nm = T.nameChord(c, keyCtx()).name.split('/')[0].split(' +')[0], k = Math.min(.96, (w - (cbShown ? 14 : 5)) / hi.textW(nm)), rn = T.romanOf(c, S.key, S.mode);   // (the root chord: a bass note or an added note is shown in the editor)
    hi.text(nm, x + w / 2, y + (two ? 2.8 : 5.5) + 3.4 * (1 - k / .96), {c: sel ? WHITE : LIGHT, sc: k, align: 'c'}); if (rn !== '—' && hi.textW(rn, .55) <= w - 3) hi.text(rn, x + w / 2, y + (two ? 11.2 : 16.5), {c: MID, sc: .55, align: 'c'}) });
  /* BARS PER CHORD: how many bars each chord lasts before the next (AUTO); OFF = the chords stay until L / R */
  { const all = S.slots.map((_, i) => barsOf(i)), same = all.every(v => v === all[0]), cur = S.auto ? (same ? [1, 2, 4, 8].indexOf(all[0]) + 1 : -1) : 0, on = fd === cbi;   // (a chip lights when every chord has that many bars)
    hi.text('BARS PER CHORD', PC, PY + 145.3, {c: on ? WHITE : LIGHT, sc: .61, track: .65, align: 'c'});
    const order = [0, 1, 2, 3, 4].filter(q => q !== cur).concat(cur >= 0 ? [cur] : []);
    order.forEach(q => { const x = PX + 45.75 + q * 21.7, y = PY + 153.6, lit = q === cur; if (lit) hi.rect(x, y, 21.7, 13.8, TINT); hi.frame(x, y, 21.7, 13.8, lit ? EMB : HD); hi.text(['OFF', '1', '2', '4', '8'][q], x + 10.85, y + 4.4, TX(lit ? EMB : LIGHT, {align: 'c', track: .45})) }) }
}
/* NOTES: the source switch on top, then two octaves of keys from middle C — lit keys are orange, the cursor is the white frame (on a
   controller ◀▶ walk it, A lights or darkens the key; a click or a finger does the same on the key itself) — then the lit notes in the order
   they play (AS DRAWN follows it; UP, DOWN and the rest sort them) */
/* THE CHORD PICKER (Zac 12-16: "real music theory … what is every single variation of the A chord? … none of this made up goofy stuff. Super
   tight"): every chord of the theory library (theory.js QUALITIES, 42 of them) in chord-book order — triads, sus and power, sixths and adds,
   sevenths, ninths, elevenths, thirteenths, altered — on any of the 12 keys */
const NC_Q = T.FAMILIES.flatMap(f => f.q);
/* the chosen big chord, voiced inside the NOTES keyboard's two octaves (anything above folds down an octave), lit in rising order */
const ncQ = () => T.QUALITIES[NC_Q[S.ncType]] || T.QUALITIES[0];
const ncVoice = () => { const root = NOTES_LO + S.ncRoot; return [...new Set(ncQ().iv.map(x => { let m = root + x; while (m > NOTES_LO + 23) m -= 12; return m }))].sort((a, b) => a - b).slice(0, MAX_LIT) };
function applyNC() { S.notes = ncVoice(); S.src = 1; ncPreview() }
/* a big chord is heard as it is chosen — at most every .12 s while ◀▶ is held (the last one always plays), so a held arrow never piles up voices */
let ncT = 0, ncPend = 0;
function ncPreview() { if (S.playing || !au.ready()) return; const now = nowS(); if (now - ncT < .12) { if (!ncPend) ncPend = setTimeout(() => { ncPend = 0; ncPreview() }, (.12 - (now - ncT)) * 1000 + 5); return }
  ncT = now; const t = au.now() + .02; S.notes.forEach((m, i) => au.note(t + i * .03, fold(m - 12 + regAdd()), .6, .6, S.engine, S.sound[S.engine], Object.assign(soundOpt({shape: shapeNow(), pan: panFor(0, i, S.notes.length)}), {mono: false}))) }
const NK = {x: 6.5, y: 26, ww: 187 / 14, wh: 62, bw: 8, bh: 37};   // (Build 62, the menu law · 05-Notes)
function notesKeys() { const out = []; let wi = 0; for (let i = 0; i < 24; i++) { const black = [1, 3, 6, 8, 10].includes(i % 12);
  if (!black) { out.push({i, black, x: NK.x + wi * NK.ww, w: NK.ww, h: NK.wh}); wi++ } else out.push({i, black, x: NK.x + wi * NK.ww - NK.bw / 2, w: NK.bw, h: NK.bh}) } return out }
function notesKeyAt(x, y) { const ks = notesKeys(), inK = k => x >= k.x && x < k.x + k.w && y >= NK.y && y < NK.y + k.h;
  const k = ks.filter(k => k.black).find(inK) || ks.filter(k => !k.black).find(inK); return k ? k.i : -1 }
function pgNotes(L) { const fd = S.field, lit = new Set(S.notes), playing = L.ev && notesOn() ? L.ev.midi - SHIFT[S.engine] : -1;
  header(['CHANGES', 'NOTES'], S.src, fd === 0);
  /* drawn as the chord editor draws its keys (one line per edge, Zac 12-15): dark black keys, a dot on every lit note (orange = lit; the note
     sounding right now flashes white), the cursor key's own edges in orange while the keyboard is in focus */
  const ks = notesKeys().map(k => Object.assign({}, k, {x: PX + k.x})), y = PY + NK.y, wk = ks.filter(k => !k.black), bk = ks.filter(k => k.black);
  const X0 = wk[0].x, X1 = wk[wk.length - 1].x + NK.ww, yb = y + NK.wh, yk = y + NK.bh, blackAt = xx => bk.find(b => b.x < xx && b.x + b.w > xx);
  bk.forEach(b => hi.rect(b.x, y, b.w, b.h, SELF));
  hi.uline(X0, y, X1, y, DIM); hi.uline(X0, yb, X1, yb, DIM);
  for (let i = 0; i <= wk.length; i++) { const xx = X0 + i * NK.ww; hi.uline(xx, blackAt(xx) ? yk : y, xx, yb, DIM) }
  bk.forEach(b => { hi.uline(b.x, y, b.x, yk, DIM); hi.uline(b.x + b.w, y, b.x + b.w, yk, DIM); hi.uline(b.x, yk, b.x + b.w, yk, DIM) });
  const back = new Set(playing >= 0 ? S.octs.filter(o => o !== null).map(o => playing + 12 - 12 * o) : []), dotC = m => back.has(m) ? WHITE : EMB;   // (the key a sounding note came from, whichever RANGE keyboard played it)
  wk.forEach(k => { const m = NOTES_LO + k.i; if (lit.has(m)) hi.udisc(k.x + k.w / 2, yb - 7.5, 2.4, dotC(m)) });
  bk.forEach(b => { const m = NOTES_LO + b.i; if (lit.has(m)) hi.udisc(b.x + b.w / 2, yk - 6, 2, dotC(m)) });
  const ck = ks.find(k => k.i === S.ncur);
  if (fd === 1 && ck) {
    if (ck.black) { hi.uline(ck.x, y, ck.x + ck.w, y, EMB); hi.uline(ck.x, y, ck.x, yk, EMB); hi.uline(ck.x + ck.w, y, ck.x + ck.w, yk, EMB); hi.uline(ck.x, yk, ck.x + ck.w, yk, EMB) }
    else { const x0 = ck.x, x1 = ck.x + NK.ww, Lb = blackAt(x0), Rb = blackAt(x1);
      hi.uline(Lb ? Lb.x + Lb.w : x0, y, Rb ? Rb.x : x1, y, EMB); hi.uline(x0, yb, x1, yb, EMB);
      hi.uline(x0, Lb ? yk : y, x0, yb, EMB); hi.uline(x1, Rb ? yk : y, x1, yb, EMB);
      if (Lb) { hi.uline(Lb.x + Lb.w, y, Lb.x + Lb.w, yk, EMB); hi.uline(x0, yk, Lb.x + Lb.w, yk, EMB) }
      if (Rb) { hi.uline(Rb.x, y, Rb.x, yk, EMB); hi.uline(Rb.x, yk, x1, yk, EMB) } } }
  hi.text('C4', X0, yb + 4, {c: MID, sc: .55, track: .3}); hi.text('C5', X0 + 7 * NK.ww, yb + 4, {c: MID, sc: .55, track: .3, align: 'c'}); hi.text('C6', X1, yb + 4, {c: MID, sc: .55, track: .3, align: 'r'});
  /* KEY · CHORD — the chord written the way chord charts write it (C♯m7, D♭maj7, Am7♭5), its root spelled for its quality */
  const ncq = ncQ(), rn = T.rootName(S.ncRoot, ncq);
  [[rn, 6.5, 91], [rn + ncq.sym, 103.5, 90]].forEach(([txt, x, w], q) => { const on = fd === 2 + q, bx = PX + x, k = Math.min(.96, (w - 22) / hi.textW(txt));
    hi.frame(bx, PY + 104, w, 18.5, HD); hi.text(txt, bx + w / 2, PY + 113.25 - 3.5 * k, {c: WHITE, sc: k, track: .6, align: 'c'}); sideArrows(bx + 5, bx + w - 5, PY + 110.5, on) });
  /* the lit notes ARE the picked chord: its name and formula, then its notes spelled the way the chord is written (A♭7 = A♭ C E♭ G♭) */
  if (S.notes.length && S.notes.join() === ncVoice().join()) { const info = ncq.name.toUpperCase() + '   ' + ncq.deg.join(' '), nm = S.notes.map(m => T.withOctave(T.toneName(S.ncRoot, ncq, m), m)).join('  ');
    hi.text(info, PC, PY + 127.5, {c: MID, sc: Math.min(.55, (PW - 12) / hi.textW(info)), track: .3, align: 'c'}); hi.text(nm, PC, PY + 135, {c: notesOn() ? WHITE : MID, sc: Math.min(.714, (PW - 12) / hi.textW(nm)), align: 'c'}) }
  else if (S.notes.length) { const order = S.notes.map(m => T.fullName(m)).join('  '), k = Math.min(.714, (PW - 12) / hi.textW(order)); hi.text(order, PC, PY + 131, {c: notesOn() ? WHITE : MID, sc: k, align: 'c'}) }
  hi.frame(PX + 70, PY + 150, 60, 14.5, fd === 4 && S.notes.length ? LIGHT : HD); hi.text('CLEAR', PC, PY + 154.75, TX(S.notes.length ? LIGHT : DIM, {align: 'c', track: .9}));
}
/* SAVES: the chosen slot's card on top (its world, sound, chords, feel, effects), the eight slots as a ledger below */
function pgSaves(L, t) {
  const i = S.saveSel, sv = saves[i], now = nowS(), tx = PX + 56, tw = PW - 62;
  const msg = now < S.saveMsgUntil ? S.saveMsg : now < S.replaceUntil ? 'X AGAIN TO REPLACE' : '';   // a message takes the header's place for a moment, so the two never collide
  if (S.naming) { const N = S.naming, bw = 15, x0 = PC - NAME_LEN * bw / 2;   // the name, letter by letter, the place being set in orange
    hi.text('NAME THIS PRESET', PC, PY + 2.5, TX(EMB, {align: 'c', track: 1.1})); hi.uline(PX + 6.5, PY + 14, PX + PW - 6.5, PY + 14, HAIR);
    for (let q = 0; q < NAME_LEN; q++) { const x = x0 + q * bw, on = q === N.pos; hi.frame(x + 1, PY + 30, bw - 2, 20, on ? EMB : HD); if (N.ch[q] !== ' ') hi.text(N.ch[q], x + bw / 2, PY + 34, {c: on ? WHITE : LIGHT, sc: 1.6, align: 'c'});
      if (on) { hi.text('▲', x + bw / 2, PY + 22, {c: EMB, sc: .7, align: 'c'}); hi.text('▼', x + bw / 2, PY + 54, {c: EMB, sc: .7, align: 'c'}) } }
    hi.text('SLOT ' + (N.slot + 1) + ' IS SAVED · A KEEPS THIS NAME', PC, PY + 62, TX(MID, {align: 'c', sc: .61})) }
  else if (msg || (S.recipe && S.bank)) { hi.text(msg || 'THE RECIPE', PC, PY + 2.5, TX(EMB, {align: 'c', track: 1.1})); hi.uline(PX + 6.5, PY + 14, PX + PW - 6.5, PY + 14, HAIR) }
  else header(['FACTORY', 'USER'], 1 - S.bank, S.field >= 0);   // (Build 61, Zac 12-17: "lead with FACTORY, not USER")
  /* the card: the world's picture in a square, then five lines — name · engine and sound · key · how it moves · its technique (or its effects) */
  const card = S.bank ? facCard(S.facSel) : sv, line = (str, y, c, sc0) => { sc0 = sc0 || .714; const tr = sc0 > .8 ? .8 : .45, w = hi.textW(str, sc0) + (str.length - 1) * tr, k = Math.max(.8, Math.min(1, tw / w)); hi.text(fitW(str, tw / k, sc0, tr), tx, y + 2.5 * (1 - k), {c, sc: sc0 * k, track: tr * k}) };
  if (card && !S.naming) { const f = card.info, bx = PX + 6.5, by = PY + 23.5; hi.frame(bx, by, 41.5, 41.5, HD);
    { const g = hi.ctx, cx = bx + 20.75, cy = by + 20.75, k = .6 * ICON_BULK[f.e], lw = hi.lw; g.save(); g.translate(cx, cy); g.scale(k, k); g.translate(-cx, -cy); hi.lw = lw / k; iconWorld(f.e, cx, cy, t, L, true); hi.lw = lw; g.restore() }
    line(card.name || f.sound, PY + 24, WHITE, .96); line(f.engine + ' · ' + f.sound, PY + 35.5, LIGHT);
    if (f.fac) line(f.key, PY + 43.5, WHITE); else { let str = f.key + ' · ' + f.bpm + ' BPM', q = 0; for (; q < f.chords.length; q++) { const nx = str + (q ? ' ' : ' · ') + f.chords[q].split('/')[0]; if (hi.textW(nx + (q < f.chords.length - 1 ? ' +9' : ''), .714) + nx.length * .45 > tw / .8) break; str = nx } line(q === f.chords.length ? str : q ? str + ' +' + (f.chords.length - q) : str + ' · ' + f.chords.length + ' CHORDS', PY + 43.5, WHITE) }
    line(f.feel, PY + 51.5, LIGHT);
    let last = f.level, k = 0; for (; k < f.fx.length; k++) { const nx = last + (k ? ' ' : ' · ') + f.fx[k]; if (hi.textW(nx + (k < f.fx.length - 1 ? ' +9' : ''), .714) + nx.length * .45 > tw) break; last = nx }   // the effects that are on; if they don't all fit, the rest are counted, never cut mid-word
    if (card.tech) line(card.tech, PY + 60, EMB); else line(k < f.fx.length ? last + ' +' + (f.fx.length - k) : last, PY + 60, MID) }   // (Build 56) a FACTORY card ends on its technique
  else if (!S.naming) { hi.frame(PX + 6.5, PY + 23.5, 41.5, 41.5, HD); hi.dash(PX + 14, PY + 44.25, PX + 40.5, PY + 44.25, HD, 255, 2, 3); line('EMPTY', PY + 24, LIGHT, .96) }
  hi.uline(PX + 6.5, PY + 72.5, PX + PW - 6.5, PY + 72.5, HAIR);
  if (S.bank) return S.recipe ? recipeRows() : facRows();
  saveView(); scrollBar(S.saveTop, NSAVES);
  for (let q = 0; q < SAVE_ROWS; q++) { const r = S.saveTop + q, y = PY + SAVE_Y + q * SAVE_ROW, s = saves[r], sel = r === i;
    rowSel(y, sel); rowNum(y, String(r + 1), sel ? EMB : DIM);
    if (!s) { hi.dash(PX + 28, y + 2.5, PX + 186, y + 2.5, HD, 255, 1, 3); continue }
    const rw = rowBpm(y, s.info.bpm, sel, s.info.key || ''), nm = S.naming && S.naming.slot === r ? cleanName(S.naming.ch.join('')) || '-' : s.name || s.info.sound;   // its name on the left, its key and tempo on the right (Zac 12-15)
    hi.text(fitW(nm, 140 - rw), PX + 28, y, TX(sel ? WHITE : LIGHT, {track: .45})) }
}
/* a FACTORY preset's card, in the slot card's words: your key (a preset never changes it), its tempo range, its progression, groove · direction · DRIFT, level, effects */
function facCard(i) { const f = FACTORY[i]; if (!f) return null; const pat = R.PATTERNS.find(p => p.id === f.pat), dir = R.DIRECTIONS.find(d => d.id === f.dir), fx = [];
  for (const r of RACKKEYS) AU.RACKS[r].fx.forEach(x => { if (f.fx.some(([id]) => id === x.id)) fx.push(x.short) });
  return {name: f.name, tech: f.tech, info: {fac: true, e: f.eng, engine: AU.ENGINES[f.eng].name, sound: AU.ENGINES[f.eng].sounds[f.snd].name, key: T.keyName(S.key, S.mode).split(' ')[0] + (S.mode ? 'm' : '') + ' · ' + (S.mode ? f.min : f.maj),
    chords: [], feel: [dir ? dir.name : 'UP', f.drift ? 'DRIFT ' + f.drift : '', pat && pat.id !== 'straight' ? pat.name : ''].filter(Boolean).join(' · '), level: 'CX' + f.cx + ' ' + R.LEVEL_NAMES[f.cx - 1], fx}} }
/* (Build 60) lv: the preset's LEVEL in dB, set from a K-weighted loudness audit so the 36 sit within a few dB of -14 LUFS (visible on SOUND, listed in its RECIPE) */
/* the FACTORY ledger: its number (▶ = the one the randomizer dealt last, or you loaded), its name, its tempo range */
/* OPEN RECIPE (Build 60, Zac 12-17: "here are all the tools visible that created them. And now you can make your own and save them right here"):
   every ingredient of a FACTORY preset, one line each, named by the page where it lives. A on a line loads the preset (if it isn't playing) and
   opens that page, so you can see the tool and turn it. Nothing is hidden: these lines are everything the preset sets. */
function recipeLines(i) { const f = FACTORY[i]; if (!f) return []; const dir = R.DIRECTIONS.find(d => d.id === f.dir), pat = R.PATTERNS.find(p => p.id === f.pat), mach = !!MM[f.dir], fx = [], sh = f.shape || [5, 5, 5, 5];
  for (const r of RACKKEYS) AU.RACKS[r].fx.forEach(x => { const w = f.fx.find(([id]) => id === x.id); if (w) fx.push(x.short + ' ' + w[1]) });
  const L = [['ENGINE', AU.ENGINES[f.eng].name + ' · ' + AU.ENGINES[f.eng].sounds[f.snd].name], ['ENGINE', f.mono ? 'VOICE MONO' : 'VOICE POLY'],
    ['SOUND', 'LEVEL ' + lvTxt(f.lv || 0)], ['SOUND', 'TONE ' + sh[0] + ' · PUNCH ' + sh[1]], ['SOUND', 'ATTACK ' + sh[2] + ' · TAIL ' + sh[3]], ['CHORDS', S.mode ? f.min : f.maj],
    ['PATTERN', (pat ? pat.name : 'STRAIGHT') + ' · CX ' + f.cx], ['PATTERN', R.RATES[f.rate].name + ' · GATE ' + Math.round(R.GATES[f.gate] * 100) + '%'],
    ['PATTERN', mach ? dir.name + ' · NO ' + (f.seed || 1) + ' · ' + (f.drift ? 'DRIFT ' + f.drift : 'LOCKED') : 'COMPLEX OFF']];
  if (!mach) L.push(['DIRECTION', (dir ? dir.name : 'UP') + (f.drift ? ' · DRIFT ' + f.drift : '')]);
  L.push(['DIRECTION', 'METER ' + ['OFF', '3/4', '5/8', '7/8'][f.poly || 0] + ' · CHANCE ' + (f.chance || 'OFF')], ['DIRECTION', 'GHOSTS ' + GHOSTS[f.ghost || 0]],
    ['RANGE', 'OCTAVES ' + (f.octs || [0]).map(o => (o > 0 ? '+' : '') + o).join(' ')], ['TEMPO', f.bpm + ' BPM' + (f.swing ? ' · SWING ' + Math.round(R.SWINGS[f.swing] * 100) + '%' : '')],
    ['PLAY', fx.length ? fx.join(' · ') : 'NO EFFECTS']); return L }
const RECIPE_PAGE = {ENGINE: 'ENGINE', SOUND: 'SOUND', CHORDS: 'CHORDS', PATTERN: 'PATTERN', DIRECTION: 'DIRECTION', RANGE: 'RANGE', TEMPO: 'TEMPO', PLAY: 'EFFECTS'};
const recTop = n => clamp(S.recSel - 4, 0, Math.max(0, n - SAVE_ROWS));   // the recipe scrolls: its line stays in view
function recipeKey(k, rep) { const n = recipeLines(S.facSel).length;
  if ((k === 'up' || k === 'down') && !rep) S.recSel = clamp(S.recSel + (k === 'down' ? 1 : -1), 0, n - 1); else if (k === 'a' && !rep) recipeGo(); else if ((k === 'b' || k === 'x') && !rep) S.recipe = false; else if (k === 'y' && !rep) play(!S.playing) }
function recipeGo() { const ln = recipeLines(S.facSel)[S.recSel]; if (!ln) return; if (lastRecipe !== S.facSel || S.presetName !== FACTORY[S.facSel].name) { S.undo = capture(); loadFactory(S.facSel) } S.recipe = false;
  if (ln[0] === 'PLAY') { S.mlv = 0; S.screen = 'play'; return } const mi = MENU.findIndex(m => m.k === ln[0]); if (mi >= 0) { S.menuIdx = mi; S.mlv = 0; enterPage(); if (ln[0] === 'PATTERN' && /· NO \d|COMPLEX/.test(ln[1])) { S.ctl = 1; S.field = 1 } } }
function recipeRows() { const L = recipeLines(S.facSel), top = recTop(L.length); scrollBar(top, L.length);
  for (let q = 0; q < SAVE_ROWS && top + q < L.length; q++) { const r = top + q, [pg, txt] = L[r], y = PY + SAVE_Y + q * SAVE_ROW, sel = r === S.recSel, nm = RECIPE_PAGE[pg] || pg;
    rowSel(y, sel); hi.text(nm, PX + 11, y + .6, {c: sel ? EMB : DIM, sc: .55, track: .3}); hi.text(fitW(txt, 132), PX + 54, y, TX(sel ? WHITE : LIGHT, {track: .45})) } }
function facRows() { facView(); const N = FACTORY.length, i = S.facSel; scrollBar(S.facTop, N, FAC_ROWS);
  for (let q = 0; q < FAC_ROWS && S.facTop + q < N; q++) { const r = S.facTop + q, y = PY + SAVE_Y + q * SAVE_ROW, f = FACTORY[r], sel = r === i, cur = r === lastRecipe;
    rowSel(y, sel); if (cur) hi.text('▶', PX + 11, y + .9, {c: EMB, sc: .5});   // ▶ = the one the randomizer dealt last, or you loaded
    rowNum(y, String(r + 1), cur || sel ? EMB : DIM);
    const rw = rowBpm(y, f.bpm, sel); hi.text(fitW(f.name, 140 - rw), PX + 28, y, TX(sel || cur ? WHITE : LIGHT, {track: .45}));
    const rt = rates.fac[f.name]; hi.text(rt == null ? '-' : String(rt), PX + 190.5, y + .6, {c: rt == null ? DIM : rt >= 7 ? EMB : sel ? WHITE : MID, sc: .61, track: .3, align: 'r'}) }   // (Build 65) its rating
  { const rt = rates.fac[facNow()]; hi.text('RATE', PX + 6.5, PY + ERATE_Y + 1.3, {c: LIGHT, sc: .61, track: .65});   // (Build 65) the chosen preset's rating: ten boxes at the foot of the page, as on ENGINE (a finger sets it)
    for (let k = 1; k <= 10; k++) { const xx = PX + 28.9 + (k - 1) * 16.4; if (rt != null && k <= rt) hi.rect(xx, PY + ERATE_Y, 14.8, 6.8, k === rt ? EMB : LIGHT); else hi.frame(xx, PY + ERATE_Y, 14.8, 6.8, HD) } } }
function pgButtons() {   // (Build 62, the menu law · 13-Buttons)
  const cx = PC, cy = PY + 41.1, d = 17.9, bottom = layNow() === 'bottom';
  const pos = bottom ? {y: [0, -1], b: [1, 0], a: [0, 1], x: [-1, 0]} : {x: [0, -1], a: [1, 0], b: [0, 1], y: [-1, 0]};
  for (const k in pos) { const x = cx + pos[k][0] * d, y = cy + pos[k][1] * d, isA = k === 'a';
    if (isA) hi.udisc(x, y, 7.6, EMB); else hi.ucirc(x, y, 7.6, LIGHT); hi.text(k.toUpperCase(), x + .3, y - 2.1, {c: isA ? INK : WHITE, sc: .61, align: 'c'}) }
  hi.text(bottom ? 'A ON THE BOTTOM' : 'A ON THE RIGHT', PC, PY + 72.8, TX(LIGHT, {align: 'c', track: 1.4}));
  { const nm = padActive ? padProfile(padActive.id, padActive.mapping, padActive === nativePad).name.toUpperCase() : ''; if (nm) hi.text(fitW(nm, PW - 20, .55, .3), PC, PY + 81.5, {c: MID, sc: .55, track: .3, align: 'c'}) }   // (Build 62) the controller in hand, by name — only while one is in hand
  hi.uline(PX + 6.5, PY + 89, PX + PW - 6.5, PY + 89, HAIR);
  /* the whole instrument on one card, in two columns */
  const tri = (x, y, dir) => { const g = hi.pen(WHITE); g.fillStyle = g.strokeStyle; g.beginPath(); if (dir === 'u') { g.moveTo(x, y - 1.6); g.lineTo(x + 1.9, y + 1.2); g.lineTo(x - 1.9, y + 1.2) } else if (dir === 'd') { g.moveTo(x, y + 1.6); g.lineTo(x + 1.9, y - 1.2); g.lineTo(x - 1.9, y - 1.2) } else if (dir === 'l') { g.moveTo(x - 1.6, y); g.lineTo(x + 1.2, y - 1.9); g.lineTo(x + 1.2, y + 1.9) } else { g.moveTo(x + 1.6, y); g.lineTo(x - 1.2, y - 1.9); g.lineTo(x - 1.2, y + 1.9) } g.closePath(); g.fill() };
  [[['▲▼', 'COMPLEXITY'], ['L · R', 'CHORD'], ['HOLD ABXY', 'EFFECTS'], ['START', 'MENU']], [['◀▶', 'DIRECTION'], ['LB · RB', 'GROOVE'], ['SELECT', 'PLAY · STOP'], ['●', 'RANDOMIZE']]].forEach((col, ci) => {
    const x0 = PX + (ci ? 104.5 : 6.5), x1 = x0 + 88.5, vx = x0 + (ci ? 36.5 : 40.7);
    col.forEach(([k, v], r) => { const y = PY + 97 + r * 16.5;
      if (k === '▲▼') { tri(x0 + 2.5, y - 2.4, 'u'); tri(x0 + 2.5, y + 2.4, 'd') } else if (k === '◀▶') { tri(x0 + 2, y, 'l'); tri(x0 + 7, y, 'r') } else if (k === '●') hi.udisc(x0 + 2, y, 1.4, WHITE);
      else hi.text(k, x0, y - 2.1, {c: WHITE, sc: .61, track: .4});
      hi.text(fitW(v, x1 - vx, .714, .45), vx, y - 2.5, TX(LIGHT, {track: .45})); hi.uline(x0, y + 8.25, x1, y + 8.25, HAIR) }) });
}
function pgResume(L) {
  const cx = PC, cy = PY + 78, c = L.on && L.ph < .2 ? EMB : HL;
  hi.uline(cx - 10, cy - 18, cx - 10, cy + 18, c); hi.uline(cx - 10, cy - 18, cx + 20, cy, c); hi.uline(cx - 10, cy + 18, cx + 20, cy, c);
  hi.ucirc(cx, cy, 30, HD);
  label('BACK TO THE MUSIC', PY + 128, WHITE);
}
/* LAB: ACTIVE EXPERIMENTS FOR NEW PRESETS — BASS | BEDS | LEAD, the engine's 33 patches (each plays as you land on it), and its rating */
function pgLab(L) { const fd = S.field, list = labList(S.labEng), sel = S.labSel[S.labEng]; labView();   // (Build 62, the menu law · 15-Lab)
  header(['BASS', 'BEDS', 'LEAD'], S.labEng, fd === 0);
  { const ty = PY + 27.1, th = 9 * 10.5, bh = Math.max(6, th * 9 / Math.max(9, list.length)), by = ty + (th - bh) * S.labTop / Math.max(1, list.length - 9);
    hi.uline(PX + 193, ty, PX + 193, ty + th, HAIR); hi.rect(PX + 192.5, by, 1, bh, LIGHT) }
  for (let q = 0; q < 9; q++) { const i = S.labTop + q, x = list[i]; if (!x) break; const y = PY + 27.1 + q * 10.5, on = i === sel && S.lab === x.id, r = labRate[x.id], cs = i === sel;
    if (cs) { hi.rect(PX + 6.5, y, 181.5, 10.5, SELF); hi.rect(PX + 6.5, y, 1, 10.5, EMB) }
    hi.text(String(i + 1).padStart(2, '0'), PX + 11, y + 3.4, {c: cs ? EMB : DIM, sc: .55, track: .3});
    hi.text(fitW(x.name, 140), PX + 25.2, y + 2.75, TX(on || cs ? WHITE : LIGHT, {track: .45}));
    hi.text(r == null ? '-' : String(r), PX + 184, y + 2.75, TX(r == null ? DIM : r >= 7 ? EMB : cs ? WHITE : MID, {align: 'r'})) }
  /* the chosen patch as it is being tested, and the buttons that test it */
  const cur = list[sel], r = cur ? labRate[cur.id] : null;
  if (cur) { const t = labTweak(cur); [[t.mono ? 'MONO' : 'POLY', 'L · R', 6.5], ['OCTAVE ' + (t.oct > 0 ? '+' + t.oct : t.oct), 'LB · RB', 103]].forEach(([v, k, x]) => {
    hi.frame(PX + x, PY + 126.7, 90.5, 22.4, HD); hi.text(v, PX + x + 45.25, PY + 131, TX(WHITE, {align: 'c', track: .6})); hi.text(k, PX + x + 45.25, PY + 140.8, {c: LIGHT, sc: .55, track: .3, align: 'c'}) }) }
  hi.text('RATE', PX + 6.5, PY + 155.9, {c: fd === 2 ? WHITE : LIGHT, sc: .61, track: .65});
  for (let k = 1; k <= 10; k++) { const x = PX + 28.9 + (k - 1) * 16.4; if (r != null && k <= r) hi.rect(x, PY + 154.6, 14.8, 6.8, k === r ? EMB : LIGHT); else hi.frame(x, PY + 154.6, 14.8, 6.8, HD) }

}
/* VISUAL (Build 61): the two ways to see ARPCADE, each drawn — the handheld around its screen, or the screen alone at 4:3 */
function pgVisual() {
  /* (Build 62, the menu law · 14-Visual) the handheld in line art — its screen shows the ARPCADE mark (Zac 12-17: "it should be the logo. The 4
     blocks are logo") — or the screen alone; the choice in a selector under it */
  const full = viewNow() === 'full', on = S.field === 0, cx = PC;
  if (!full) { const x0 = PX + 70.5, y0 = PY + 25, w = 59, h = 87, r = 3, g = hi.pen(HL);
    g.beginPath(); g.moveTo(x0 + r, y0); g.lineTo(x0 + w - r, y0); g.arcTo(x0 + w, y0, x0 + w, y0 + r, r); g.lineTo(x0 + w, y0 + h - r * 2.4); g.arcTo(x0 + w, y0 + h, x0 + w - r * 2.4, y0 + h, r * 2.4);
    g.lineTo(x0 + r, y0 + h); g.arcTo(x0, y0 + h, x0, y0 + h - r, r); g.lineTo(x0, y0 + r); g.arcTo(x0, y0, x0 + r, y0, r); g.closePath(); g.stroke();
    hi.frame(x0 + 6.5, y0 + 6, 46, 35, HG); hi.frame(x0 + 9, y0 + 8.5, 41, 30, LIGHT); logoMark(cx, y0 + 23.5, 3.6);
    btnGlyph('▲▼◀▶', x0 + 13, y0 + 57.5); hi.ucirc(x0 + 43.5, y0 + 56, 2.4, LIGHT); hi.udisc(x0 + 49.5, y0 + 50.5, 2.6, EMB);
    hi.uline(x0 + 21.5, y0 + 73, x0 + 26.5, y0 + 71, LIGHT); hi.uline(x0 + 29.5, y0 + 73, x0 + 34.5, y0 + 71, LIGHT) }
  else { const w = 76, h = 57, x0 = cx - w / 2, y0 = PY + 40; hi.frame(x0, y0, w, h, LIGHT); logoMark(cx, y0 + h / 2, 4.4);
    for (const [x, y, dx, dy] of [[x0 - 3, y0 - 3, 1, 1], [x0 + w + 2.5, y0 - 3, -1, 1], [x0 - 3, y0 + h + 2.5, 1, -1], [x0 + w + 2.5, y0 + h + 2.5, -1, -1]]) { hi.uline(x, y, x + dx * 4, y, BRK); hi.uline(x, y, x, y + dy * 4, BRK) } }
  { const x = PX + 35, y = PY + 126, w = 130, h = 20, nm = full ? '4:3 FULL SCREEN' : 'THE HANDHELD'; hi.frame(x, y, w, h, HD); hi.text(nm, x + w / 2, y + 10 - 3.4, TX(WHITE, {align: 'c', sc: .96, track: .8})); sideArrows(x + 6, x + w - 6, y + 7.6, on) }
}
/* ABOUT (Build 62, the menu law): the mark, the name and the build; the credits and the legal lines come from Zac (his words, never invented) */
/* ABOUT (Build 62, Zac 12-17: "this is where any legal or license or privacy stuff needs to be mentioned ... people who make stuff on this,
   it's theirs. I own none of it ... it is an instrument. So play it as you want, use it as you want"). Centred lines, so nothing runs off a phone,
   where the small words draw larger. Nothing third-party ships: every instrument sound is synthesized in code; the title sounds are Zac's own. */
function pgAbout() {
  const ctr = (t, y, c, sc, tr) => hi.text(t, PC, PY + y, {c, sc: sc || .61, track: tr == null ? .35 : tr, align: 'c'}), rule = y => hi.uline(PX + 6.5, PY + y, PX + PW - 6.5, PY + y, HAIR);
  logoMark(PC, PY + 10, 2.4);
  ctr('ARPCADE', 19.5, WHITE, 1, 1.8); ctr('BUILD ' + VERSION, 29.5, LIGHT, .55, .9);
  ctr('CREATED + COMPOSED BY', 38, LIGHT, .55, .6); ctr('BAZOOKA ZAC', 45, WHITE, .714, .6);
  rule(56);   // (Zac 12-17: no heading and no "NOT MINE" — it said "yours" twice)
  ctr('ARPCADE IS AN INSTRUMENT. WHAT YOU', 63, WHITE); ctr('MAKE WITH IT IS YOURS.', 71, WHITE); ctr('PLAY IT AND USE IT HOWEVER YOU WANT.', 79, WHITE);
  rule(89);
  ctr('PRIVACY', 95, LIGHT, .55, .9);
  ctr('NOTHING YOU DO IS COLLECTED.', 103, WHITE); ctr('NO ACCOUNTS, NO ADS, NO TRACKING.', 111, WHITE); ctr('ARPCADE.GITHUB.IO/PRIVACY', 119, EMB);
  rule(129);
  ctr('CONTACT', 135, LIGHT, .55, .9); ctr('BAZOOKAZAC@GMAIL.COM', 142.5, WHITE);
  ctr('COPYRIGHT 2026 BAZOOKA ZAC', 155, MID, .55, .6) }
/* the ARPCADE mark: three white blocks climbing to an orange one (the logo), u = one block */
function logoMark(cx, cy, u) { const x0 = cx - 2 * u, y0 = cy + u; hi.rect(x0, y0, u, u, WHITE); hi.rect(x0 + u, y0 - u, u, u, WHITE); hi.rect(x0 + 2 * u, y0 - 2 * u, u, u, WHITE); hi.rect(x0 + 3 * u, y0 - 3 * u, u, u, EMB) }
function pgQuit() {   // (Build 62, the menu law · 17-Quit)
  const cx = PC, cy = PY + 70.6; hi.frame(PX + 81.2, PY + 51.8, 37.6, 37.6, S.mlv === 1 ? WHITE : LIGHT); hi.ucirc(cx, cy + .8, 6.8, WHITE, 255, -Math.PI * .3, Math.PI * 1.3); hi.uline(cx, cy - 8, cx, cy, WHITE);   // the power mark
  hi.text('STOP THE MUSIC', PC, PY + 100.9, {c: WHITE, sc: .96, track: 1.2, align: 'c'}); hi.text('BACK TO THE TITLE', PC, PY + 114, {c: LIGHT, sc: .61, track: .9, align: 'c'});

}
function drawChords(t) {
  hi.veil(0, 0, W, H, true);
  hi.text('CHORDS', 12, 9, {c: WHITE, track: 2});
  for (let i = 0; i < S.slots.length; i++) { const x = 76 + i * 24, sel = i === S.slot;
    hi.frame(x, 6, 20, 13, sel ? HL : HD); if (sel) hi.uline(x + 4, 18.5, x + 16, 18.5, EMB); hi.text(String(i + 1), x + 10.5, 9, {c: sel ? WHITE : MID, align: 'c'}) }
  if (S.slots.length < 8) hi.text('+', 76 + S.slots.length * 24 + 8, 9, {c: DIM});
  hi.uline(8, 21, W - 8, 21, HD);
  const nm = T.nameChord(S.slots[S.slot], keyCtx());
  hi.text(nm.name, W / 2, 42, {c: WHITE, sc: 3, align: 'c'});
  hi.text(T.spellNotes(S.slots[S.slot], keyCtx()).join('  '), W / 2, 76, {c: LIGHT, align: 'c', track: 1});
  const q = T.QUALITIES.find(x => x.sym === nm.quality); if (q) hi.text(q.name.toUpperCase(), W / 2, 92, {c: MID, align: 'c'});
  // the keyboard: two octaves around the cursor, hairline keys, chord notes dotted, the cursor framed in orange
  PIANO.lo = Math.max(36, Math.min(60, 12 * Math.floor((S.cursor - 6) / 12)));
  const ks = pianoKeys(), on = new Set(S.slots[S.slot]), ck = ks.find(k => k.m === S.cursor);
  hi.text(T.fullName(S.cursor), ck ? ck.x + ck.w / 2 : W / 2, PIANO.y - 15, {c: EMB, align: 'c'});
  /* THE KEYBOARD AS ONE SET OF LINES (2.26.3, Zac 12-15: "don't have 2 lines competing"): every edge between two keys is ONE line, drawn once.
     The cursor then recolours exactly the edges that enclose its key — orange lands on the grey line's own pixels, never beside it. */
  const y = PIANO.y, wk = ks.filter(k => !k.black), bk = ks.filter(k => k.black), X0 = wk[0].x, X1 = wk[wk.length - 1].x + PIANO.ww, yb = y + PIANO.wh, yk = y + PIANO.bh;
  const blackAt = xx => bk.find(b => b.x < xx && b.x + b.w > xx);
  bk.forEach(b => hi.rect(b.x, y, b.w, b.h, [8, 7, 7]));
  const edges = c => {   // every line of the keyboard once; c(edge) picks its colour
    hi.uline(X0, y, X1, y, c('top')); hi.uline(X0, yb, X1, yb, c('bottom'));
    for (let i = 0; i <= wk.length; i++) { const xx = X0 + i * PIANO.ww; hi.uline(xx, blackAt(xx) ? yk : y, xx, yb, c('v' + i)) }
    bk.forEach(b => { hi.uline(b.x, y, b.x, yk, c('bl' + b.m)); hi.uline(b.x + b.w, y, b.x + b.w, yk, c('br' + b.m)); hi.uline(b.x, yk, b.x + b.w, yk, c('bb' + b.m)) }) };
  edges(() => HG);
  wk.forEach(k => { if (on.has(k.m)) hi.udisc(k.x + k.w / 2, yb - 8, 2.2, k.m === S.cursor ? EMB : HL); if (k.m % 12 === 0) hi.text('C' + (k.m / 12 - 1), k.x + 3, yb + 4, {c: DIM}) });
  bk.forEach(b => { if (on.has(b.m)) hi.udisc(b.x + b.w / 2, yk - 7, 2, b.m === S.cursor ? EMB : HL) });
  if (ck) {   // the cursor key's own edges, in orange, on top of the same lines
    if (ck.black) { hi.uline(ck.x, y, ck.x + ck.w, y, EMB); hi.uline(ck.x, y, ck.x, yk, EMB); hi.uline(ck.x + ck.w, y, ck.x + ck.w, yk, EMB); hi.uline(ck.x, yk, ck.x + ck.w, yk, EMB) }
    else { const i = wk.indexOf(ck), x0 = ck.x, x1 = ck.x + PIANO.ww, L = blackAt(x0), Rb = blackAt(x1);
      hi.uline(L ? L.x + L.w : x0, y, Rb ? Rb.x : x1, y, EMB); hi.uline(x0, yb, x1, yb, EMB);
      hi.uline(x0, L ? yk : y, x0, yb, EMB); hi.uline(x1, Rb ? yk : y, x1, yb, EMB);
      if (L) { hi.uline(L.x + L.w, y, L.x + L.w, yk, EMB); hi.uline(x0, yk, L.x + L.w, yk, EMB) }
      if (Rb) { hi.uline(Rb.x, y, Rb.x, yk, EMB); hi.uline(Rb.x, yk, x1, yk, EMB) } }
    hi.uline(ck.x + ck.w / 2, y - 8, ck.x + ck.w / 2, y - 3, EMB) }
  hint('A NOTE · ▲▼ KEY · X LIBRARY', W / 2, 215, {c: MID, align: 'c'});
  hint('Y ADD · HOLD Y DELETE · B BACK', W / 2, 227, {c: DIM, align: 'c'});
}
/* THE CHORD LIBRARY, laid out the way chord books are: ROOT (the twelve keys in keyboard order, a black key under both of its names), FAMILY
   (triads → suspended → sixths and added notes → sevenths → ninths → elevenths → thirteenths → altered), CHORD (major first, then dominant,
   then minor). Under the chord: its full name, its formula in scale degrees, and its notes, properly spelled. */
function drawLib() {
  hi.veil(0, 0, W, H, true);
  const F = T.FAMILIES, fi = Math.max(0, F.findIndex(f => f.q.includes(S.libQ))), fam = F[fi], q = T.QUALITIES[S.libQ], col = S.libCol, fit = (s, w) => { while (hi.textW(s) > w && s.length > 1) s = s.slice(0, -1); return s };
  hi.text('CHORD LIBRARY', 12, 9, {c: WHITE, track: 2}); hi.text(T.rootName(S.libRoot, q) + q.sym, W - 12, 9, {c: EMB, align: 'r'}); hi.uline(8, 21, W - 8, 21, HD);
  const row = (c, x0, w, y, sel) => { if (!sel) return; hi.rect(x0, y - 3, w, 13, col === c ? [36, 33, 31] : [20, 19, 18]); if (col === c) hi.rect(x0, y - 3, .5, 13, EMB) };
  [['ROOT', 14], ['FAMILY', 92], ['CHORD', 186]].forEach(([s, x], c) => hi.text(s, x, 27, {c: col === c ? WHITE : MID, sc: .5, track: 1}));
  for (let r = 0; r < 12; r++) { const y = 39 + r * 14.5, sel = r === S.libRoot, black = T.BOTH[r].length > 1; row(0, 8, 72, y, sel); hi.text(T.BOTH[r], 14, y, {c: sel ? WHITE : black ? DIM : LIGHT}) }   // white keys bright, black keys quiet: the column reads like a keyboard
  F.forEach((f, k) => { const y = 39 + k * 14.5, sel = k === fi; row(1, 86, 88, y, sel); hi.text(f.name, 92, y, {c: sel ? WHITE : MID}) });
  fam.q.forEach((qi, k) => { const y = 39 + k * 14.5, sel = qi === S.libQ; row(2, 180, 132, y, sel); hi.text(T.rootName(S.libRoot, T.QUALITIES[qi]) + T.QUALITIES[qi].sym, 186, y, {c: sel ? WHITE : LIGHT}) });
  hi.uline(180, 161, 312, 161, HD);
  hi.text(fit(q.name.toUpperCase(), 126), 186, 168, {c: LIGHT});
  hi.text(fit(q.deg.join(q.deg.length > 5 ? ' ' : '  '), 126), 186, 182, {c: MID});
  hi.text(fit(T.spell(S.libRoot, q).join(q.iv.length > 5 ? ' ' : '  '), 126), 186, 196, {c: WHITE});
  hint('◀▶ COLUMN · ▲▼ CHOOSE · A USE · B CANCEL', W / 2, 226, {c: MID, align: 'c'});
}
function drawBoot(t) {
  const ph = S.boot.phase;
  if (ph === 'wait' || ph === 'loading') { if (ph === 'wait' && Math.floor(t * 1.4) % 2 === 0) hi.text('PRESS ANY BUTTON', W / 2, H / 2 - 3.5, {c: MID, align: 'c', track: 2}); return }   // dead centre of the screen (Zac 12-15)
  if (t >= INTRO.title && ph === 'intro') S.boot.phase = 'title';   // the title, the tagline, PRESS START and the byline are all part of the home screen's own drawing (scenes.js HOME)
  // the build number, small, bottom centre under PRESS START, once the title has settled (Zac 12-15)
  if (t >= SC.HOME_T.start) { hi.text('BUILD ' + VERSION, W / 2, 230, {c: MID, sc: .6, align: 'c', track: 1}) }
}

/* THE WAVE the BASS world floats (Build 63): two cycles of what you hear, locked to a rising edge so it stands still; flat while nothing sounds */
let waveBuf = null; const WAVE = new Float32Array(96);
function waveShot() { const an = au.analyser; if (!an || !au.ac || !S.playing) { WAVE.fill(0); return WAVE } const N = an.fftSize; if (!waveBuf || waveBuf.length !== N) waveBuf = new Float32Array(N); an.getFloatTimeDomainData(waveBuf);
  let z = 0, z2 = 0; for (let i = 1; i < N / 2; i++) if (waveBuf[i - 1] < 0 && waveBuf[i] >= 0) { if (!z) z = i; else if (i - z > 8) { z2 = i; break } }
  const per = z2 ? z2 - z : 0, span = per ? Math.min(N - z - 2, per * 2) : Math.min(N - z - 2, 512);
  for (let q = 0; q < 96; q++) { const f = z + q / 95 * span, i0 = Math.floor(f), a = waveBuf[i0] || 0, b = waveBuf[Math.min(N - 1, i0 + 1)] || 0; WAVE[q] = a + (b - a) * (f - i0) } return WAVE }
/* ───────── the loop ───────── */
let barsAcc = 4, lastStepF = -1;   // starts on a phrase line: the flock a full rosette, the moons on the centre line, the solid square-on
let lastT = nowS(), seen = 0, seenArt = 0, lastBar = 0, chordKey = '', chordPcs = [0], chordRoot = 0;
let artMs = 0, artHalf = false, artFresh = true, frameNo = 0, poolN = 6; const stepMem = [[], [], []];
const perf = {n: 0, sum: 0, max: 0}; A.perf = perf;
let frameErr = '';
function frame() { try { drawFrame() } catch (e) { const m = String(e && e.stack || e); if (m !== frameErr) { frameErr = m; A.log('ERROR frame', m.slice(0, 300)); console.error('ARPCADE frame: ' + m) } } requestAnimationFrame(frame) }   // one bad frame is skipped, never the end of the picture
function drawFrame() {
  const f0 = performance.now();
  pollPad(); repeats();
  const t = nowS(), at = au.heard();   // visuals follow what you hear, not what's scheduled
  S.I += ((S.cx - 1) / 7 - S.I) * .04;
  // what just played, per lane
  const hits = [{h: 0, idx: 0, vel: 0}, {h: 0, idx: 0, vel: 0}, {h: 0, idx: 0, vel: 0}];
  for (const e of events) if (e.t > seen && e.t <= at) { const m = stepMem[e.lane]; if (m) m[e.pos] = {idx: e.idx, t, vel: e.vel}; poolN = e.n }   // what each step last played: the gulls fly it
  for (let i = events.length - 1; i >= 0; i--) { const e = events[i]; if (e.t > at) continue; const o = hits[e.lane]; if (o && o.h === 0) { o.h = Math.max(.0001, 1 - (at - e.t) / .25); o.idx = e.idx; o.vel = e.vel; o.fresh = e.t > seenArt } }
  let barFresh = false; for (const b of barTimes) if (b <= at && b > seenArt) barFresh = true;
  for (const b of barTimes) if (b <= at && b > seenBar) { heardBars++; seenBar = b }   // the bars heard since SELECT: the corner's BAR reading (it used to start again at 001 whenever the tempo or RATE changed)
  seen = at;
  const m = au.meter(), beat = S.bpm / 60, ph = (at * beat) % 1, LN = R.lanesFor(S.pattern, S.cx, S.poly), barLen = LN.grid * stepSeconds(LN.grid), bar = barTimes.length ? Math.max(0, (at - barTimes.filter(b => b <= at).slice(-1)[0] || 0) / barLen) : (at / barLen) % 1;
  let stepNow = -1, stepF = -1;   // the step being heard, and the same thing as a smooth number (step + how far through it): one source, so nothing that rides the steps can jump
  if (S.playing) for (let k = stepLog.length - 1; k >= 0; k--) if (stepLog[k].t <= at) { const st = stepLog[k]; stepNow = st.n; stepF = st.n + Math.min(.999, Math.max(0, (at - st.t) / (st.dur || .1))); break }
  // the chord as the LEAD world sees it: its notes around the circle of twelve, counted from the root; and which of them each lane just played
  const cNow = chordNow(), ck = S.src + ':' + S.slot + ':' + cNow.join(',');
  if (ck !== chordKey) { chordKey = ck; const r = T.nameChord(cNow).root; chordRoot = r == null ? T.pc(cNow[0]) : r; chordPcs = [...new Set(cNow.map(n => T.pc(n - chordRoot)))] }
  const rootPc = chordRoot, pcs = chordPcs;
  let noteNow = ''; for (let i = events.length - 1; i >= 0; i--) { const e = events[i]; if (e.t > at) continue; if (at - e.t > .6) break; const o = hits[e.lane]; if (o && o.pc == null) o.pc = T.pc(e.midi - rootPc); if (e.lane === 0 && !noteNow && at - e.t < .6) noteNow = T.fullName(e.midi); if (hits.every(h => h.pc != null)) break }
  /* bars: how many bars have gone by, as a smooth number whose whole part turns over exactly on the bar line. Everything that moves in
     step with the bar (the harmonic moons, the flock's voices, the turning solid) reads this one clock. It only moves while the music plays. */
  if (stepF >= 0) { const frac = (stepF % LN.grid) / LN.grid, est = barsAcc + (lastStepF >= 0 && stepF > lastStepF && stepF - lastStepF < 8 ? (stepF - lastStepF) / LN.grid : 0), base = Math.floor(est);
    let best = base + frac; for (const cand of [base - 1 + frac, base + 1 + frac]) if (Math.abs(cand - est) < Math.abs(best - est)) best = cand; barsAcc = Math.max(0, est + (best - est) * .2); lastStepF = stepF }   // (a change of groove length glides, it never jumps)
  else { lastStepF = -1; barsAcc += (Math.round(barsAcc) - barsAcc) * .06 }   // stopped: everything glides to rest on the nearest bar line, where the figures are symmetric
  const ctx = {hi, vx: vec, wave: S.engine === 0 ? waveShot() : null, held: S.screen === 'play' ? S.held : null, bars: barsAcc, barN: heardBars, hud: S.screen === 'play', bpmTxt: (S.playing ? '▶ ' : '❚ ') + S.bpm, playingNow: S.playing, stepMem, poolN, stepNow, stepF, stepDur: stepSeconds(LN.grid), slot: S.slot, dir: S.dir, pcs, note: S.playing ? noteNow : '', bpm: S.bpm, t, beat, phase: ph, bar: bar % 1, cx: S.cx, I: S.I, tier: tierOf(S.cx), hits, m, barFresh, lanes: LN.lanes};
  const P = fxPost; P.t = t; P.beat = beat; P.bars = barsAcc; P.play = S.playing; ctx.fx = P;   // the worlds see the effects too (WAH breathes elements inside them)
  const wet = id => au.wets[id] / 100;
  const live = S.screen === 'play' || S.screen === 'menu' || S.screen === 'chords' || S.screen === 'lib';
  P.drive = live ? wet('dist') : 0; P.crush = live ? wet('crush') : 0; P.fold = live ? wet('fold') : 0;
  P.lp = live ? Math.max(0, -wet('djf')) : 0; P.hp = live ? Math.max(0, wet('djf')) : 0; P.wah = live ? wet('wah') : 0; P.flang = live ? wet('flang') : 0;
  P.phase = live ? wet('phase') : 0; P.chor = 0; P.trem = live ? wet('trem') : 0;
  P.delay = live ? wet('delay') : 0; P.ping = live ? wet('ping') : 0; P.verb = live ? wet('verb') : 0;
  const gl = t - S.glitchT0 < S.glitchLen ? Math.sin((t - S.glitchT0) / S.glitchLen * Math.PI) : 0;
  if (S.screen === 'boot') { hi.clear(); if (frameNo++ % 60 === 0) { vec.fit(); hi.fit() } vec.begin(0); const bt = bootTime(), w = S.boot.phase === 'wait' || S.boot.phase === 'loading'; boot.draw(vec, {t: w ? bt : Math.max(0, bt), wait: w}); vec.present({}, null, t, 1); drawBoot(bt); titleSound(bt) }   // the intro and the title are line drawings too: nothing is drawn in pixels any more
  else {
    /* the picture costs what it costs. If it's heavy for this device (or a menu covers it), the world and the effects' bending of it
       are redrawn every other frame, while the panels, the controls and the music stay at full speed. A held frame costs almost nothing:
       the art canvas is simply left as it is, and only the fine layer's lines are put back under the panels. */
    const half = S.screen !== 'play' || artMs > (artHalf ? 8 : 10); artHalf = half; frameNo++;
    hi.clear(); hints.length = 0; if (frameNo % 60 === 0) { vec.fit(); hi.fit() }
    if (!half || frameNo % 2 === 0 || !vec.shown) { const a0 = performance.now();
      vec.begin(0);   // (Build 53: the echoes show as shooting stars now, not as trails smeared behind everything)
      { const rp0 = au.fx && au.fx.rpt; ctx.stutter = !!(live && rp0 && rp0.fbk.gain.value > .5) }
      ctx.steps = half ? 2 : 1; ctx.echo = au.echoTimes(); ctx.playing = S.playing; if (live) sky.back(vec, ctx); worlds[S.engine].draw(null, ctx); if (live) sky.front(vec, ctx); seenArt = at; if (gl > 0) vec.glitch(gl, t);
      artMs = artMs * .9 + (performance.now() - a0) * .1 }   // a held frame simply leaves the world's canvas as it is
    const rp = au.fx && au.fx.rpt, stutter = !!(live && rp && rp.fbk.gain.value > .5);   // REPEAT is stuttering right now
    vec.present(live ? P : {}, m, t, beat, false); ctx.stutter = stutter;   // (Build 56) REPEAT no longer glitches the picture: the sky's rings pulse with it   // REPEAT: the worlds keep moving; the stutter shows as a quick clean glitch in time with it (2.25.1)
    if (ctx.hud) { SC.hudMini(hi, ctx); if (gl > 0) hi.glitch(gl, t) }
    if (S.screen === 'play') drawPlay(t, ctx); else if (S.screen === 'menu') drawMenu(t); else if (S.screen === 'chords') drawChords(t); else if (S.screen === 'lib') drawLib() }   // (distortion never touches the text, only the artwork — Zac 12-15)
  if (t < S.toastUntil && S.screen === 'play' && !S.held) { const w = hi.textW(S.toast) + 12; hi.veil(W / 2 - w / 2, 20, w, 13, true); hi.text(S.toast, W / 2, 23, {c: WHITE, align: 'c'}) }
  const ft = performance.now() - f0; perf.n++; perf.sum += ft; perf.max = Math.max(perf.max, ft);
}
requestAnimationFrame(frame);
/* timing probe for tests: draw n frames of one world straight through, return ms per frame */
A.bench = (eng, cx, n) => { const hits = [{h: .8, idx: 1, vel: 1, fresh: true}, {h: .5, idx: 2, vel: .6, fresh: true}, {h: .3, idx: 0, vel: .6}];
  const ctx = {hi, vx: vec, t: 0, beat: 2, phase: 0, bar: 0, cx, I: (cx - 1) / 7, tier: tierOf(cx), hits, m: {rms: .4, low: .4, mid: .3, high: .2}, barFresh: true, lanes: R.lanesFor(0, cx).lanes};
  const t0 = performance.now(); for (let i = 0; i < n; i++) { ctx.t = i / 60; hi.clear(); vec.begin(0); worlds[eng].draw(null, ctx); drawPlay(ctx.t, ctx) } return (performance.now() - t0) / n };
A.benchMenu = (n) => { S.screen = 'menu'; const t0 = performance.now(); for (let i = 0; i < n; i++) { S.menuIdx = i % MENU.length; hi.clear(); hints.length = 0; vec.begin(0); worlds[S.engine].draw(null, {vx: vec, t: i / 60, beat: 2, phase: 0, bar: 0, cx: 8, I: 1, tier: 2, hits: [{h: 0}, {h: 0}, {h: 0}], m: {rms: 0, low: 0, mid: 0, high: 0}, barFresh: false, lanes: R.lanesFor(0, 8).lanes}); vec.present({}, null, i / 60, 2); drawMenu(i / 60) } S.screen = 'play'; return (performance.now() - t0) / n };
A.benchPanels = (n) => { const o = [S.screen, S.menuIdx], out = []; S.screen = 'menu';
  for (let k = 0; k < MENU.length; k++) { S.menuIdx = k; const t0 = performance.now(); for (let i = 0; i < n; i++) drawMenu(i / 60); out.push(MENU[k].k + ' ' + ((performance.now() - t0) / n).toFixed(1)) }
  const t1 = performance.now(); for (let i = 0; i < n; i++) hi.veil(0, 0, W, H, true); out.push('VEIL ' + ((performance.now() - t1) / n).toFixed(1));
  const t2 = performance.now(); for (let i = 0; i < n; i++) hi.text('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123', 10, 10, {c: WHITE}); out.push('TEXT30 ' + ((performance.now() - t2) / n).toFixed(2));
  [S.screen, S.menuIdx] = o; return out.join(' · ') };
A.snap = (eng, cx, t, hud) => { const hits = [{h: .9, idx: 1, vel: 1, fresh: true}, {h: .5, idx: 2, vel: .6}, {h: .3, idx: 0, vel: .6}];   // a still of one world at one level (previews, the link picture)
  const ctx = {hi, vx: vec, t: 0, beat: 2, phase: 0, bar: 0, bars: 4, cx, I: (cx - 1) / 7, tier: tierOf(cx), hits, m: {rms: .4, low: .4, mid: .3, high: .2}, barFresh: false, lanes: R.lanesFor(0, cx).lanes, stepNow: -1, stepF: -1};
  for (let i = 0; i <= 90; i++) { ctx.t = t + i / 60; hits[0].fresh = i % 15 === 0; hi.clear(); hints.length = 0; vec.begin(0); worlds[eng].draw(null, ctx) }
  vec.present({}, null, ctx.t, 2); if (hud) { const k = [S.cx, S.playing, S.engine]; S.cx = cx; S.playing = true; S.engine = eng; drawPlay(ctx.t, ctx); [S.cx, S.playing, S.engine] = k }
  const o = document.createElement('canvas'); o.width = 1280; o.height = 960; const x = o.getContext('2d'); x.drawImage(vec.out, 0, 0, 1280, 960); x.drawImage(hiCv, 0, 0, 1280, 960); return o.toDataURL('image/png') };
/* start straight away when sound is allowed (the Android app); browsers wait for the first press */
if (!/[?&](keep|skipintro|nopreset)(&|=|$)/.test(location.search)) try { bootPreset() } catch (e) { A.log && A.log('ERROR bootPreset', String(e && e.stack || e).slice(0, 300)) }   // (here: everything it needs is defined; a fault can never stop the boot)
if (S.boot.phase === 'title') atTitle();   // ?skipintro (tests): land on the finished title
/* a phone turns sound on only inside a finger LIFT or a click (not a touch-down): unlock on those too, everywhere on the page.
   If an earlier tap already asked and the sound still is not running, that sound system is broken: a fresh one is built right here,
   inside this tap, where a phone allows it to start. */
let wakeTry = 0;
for (const ev of ['touchend', 'pointerup', 'click', 'keydown']) addEventListener(ev, () => { if (au.ready() || au.dead) return;   // (Build 65: + pointerup — a held button no longer makes a click on a phone)
 const t = performance.now();
  if (wakeTry && t - wakeTry > 400 && t - wakeTry < 20000 && au.ac) { rebuildAudio('a tap did not wake the sound'); wakeTry = 0 } else wakeTry = t;
  au.unlock() }, {capture: true, passive: true});
/* the sound system's own state, in the log; when it comes back after the phone took it away, no stutter or chop is left half-way */
function watchAc(ac) { if (!ac) return; A.log('audio ' + ac.state, {sr: ac.sampleRate});
  ac.addEventListener('statechange', () => { if (ac !== au.ac) return; A.log('audio ' + ac.state); if (ac.state === 'running') { wakeTry = 0; au.plan = null; au.repeatOff(); au.trem() } }) }
/* THE WATCHDOG: while playing, once a second, the audio clock must have moved. Frozen twice in a row while it claims to be running =
   a broken sound system: build a fresh one (the music carries on from the same place; a phone may need one tap to let it start). */
function rebuildAudio(why) { const was = au.ac && au.ac.state; A.log('SOUND REBUILT', {why, was}); logFlush();
  try { au.rebuild() } catch (e) { A.log('ERROR rebuild', String(e)); return }
  /* the music comes back ON A BAR LINE: the arp jumps to the start of its next bar and the drums rejoin on that same line, so the two can never
     come back out of step with each other (Zac 12-15: "my clock just got OFF on the nova") */
  const pb = Math.round(R.lanesFor(S.pattern, S.cx, S.poly).grid / R.RATES[S.rate].mul); stepNo = Math.ceil(stepNo / pb) * pb; nextT = au.now() + .1; drumT = nextT; drumNo = 0; au.rptLive(false);
  barTimes.length = 0; events.length = 0; stepLog.length = 0; watchAc(au.ac);
  if (!au.ready()) toast('TAP TO WAKE THE SOUND') }
let wd = {wall: 0, ct: 0, frozen: 0};
setInterval(() => { const ac = au.ac, w = performance.now() / 1000; if (!ac) return; const ct = ac.currentTime;
  if (S.playing && !document.hidden && wd.wall && ac.state === 'running') { wd.frozen = (ct - wd.ct) < (w - wd.wall) * .25 ? wd.frozen + 1 : 0;
    if (wd.frozen >= 2) { wd.frozen = 0; rebuildAudio('the audio clock stood still') } } else wd.frozen = 0;
  wd.wall = w; wd.ct = au.ac ? au.ac.currentTime : 0 }, 1000);
try { if (navigator.audioSession) navigator.audioSession.type = 'playback' } catch (e) {}   // an iPhone's silent switch mutes web sound; an instrument plays like a music app does
try { au.build(); prepIntro().catch(() => {}); const ac = au.ac; A.log('load', {ua: navigator.userAgent.replace(/^Mozilla\/5\.0 /, '').slice(0, 140), sr: ac && ac.sampleRate, screen: innerWidth + 'x' + innerHeight + '@' + (devicePixelRatio || 1)});
  // sound back after the phone took it away (a call, the lock screen): no stutter or chop is left half-way; both rejoin on the next bar line
  watchAc(au.ac) } catch (e) {}   // the launch waits for a press on every device (Zac 12-15: "it needs to launch right on PRESS ANY BUTTON"); it never starts by itself because the browser happens to allow sound
A.game = {worlds, sky, setView, viewNow, toggleView: () => setView(viewNow() === 'full' ? 'hand' : 'full'), padView: has => { appPad = !!has; applyView() },   // (Build 62) the apps: a controller = the screen alone, unless VISUAL was picked by hand (Build 65: and the copied controls step aside)
   capture, loadPatch, simNotes, applyFactory, recipeLines, recipeGo, machIds: MACH_IDS, machOn, nSimple, barsOf, kickVel, swingNow: () => swingNow(R.lanesFor(S.pattern, S.cx, S.poly), R.lanesFor(S.pattern, S.cx, S.poly).grid), factory: FACTORY, loadFactory, lastPreset: () => lastRecipe, mach: {step: machStep, state: () => mst, seq: dirSequence}, recRange: () => recRange().slice(), loadRange, rebuild: why => rebuildAudio(why || 'test'), ctls: k => CTL[k] || [], pointing: v => { pointForce = v === undefined ? null : !!v; return pointing() }, S, press, release, au, enterPlay, roll, clock: () => ({steps: stepLog.slice(), drumT, drumNo}), played: () => events.slice(), recipes: RECIPES, bars: () => barsAcc, menu: MENU, menuY, beats: BEATS, bootT: () => bootTime(), saves: () => saves, exportLoop, exportName};
})(window.ARP = window.ARP || {});
