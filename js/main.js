/* ARPCADE · the game: screens, controls, the sequencer clock, and the on-screen UI. */
(function (A) {
'use strict';
const T = A.theory, R = A.arp, AU = A.audio, G = A.gfx, SC = A.scenes;
const RAMP = G.RAMP, EMB = G.EMBER, W = G.W, H = G.H, VERSION = '81';   // THE BUILD NUMBER (Zac 12-16: plain numbers from Build 46, after 2.45.1 — one more every LOCK IN ARP) · keep in step with sw.js and the Android / iOS version
/* THE GAME LOG (Zac 12-15: "are there game logs or anything?"). A short diary kept on the device itself — never sent anywhere: errors, the
   sound system stopping or starting, the audio clock falling behind, every roll, tempo change, effect setting and RESET, and a health line
   every 30 s while playing. The last 400 lines survive a reload. CONTROLS › GAME LOG shows it, with COPY, so it can be pasted to us. */
const LOG_KEY = 'arpcade.log'; let logBuf = []; try { logBuf = JSON.parse(localStorage.getItem(LOG_KEY) || '[]') || [] } catch (e) { logBuf = [] }
if (!Array.isArray(logBuf)) logBuf = []; else if (logBuf.length > 400) logBuf = logBuf.slice(-400);   // (Build 67 audit) a damaged store can hold anything: the log is a list of at most 400 lines, or it starts empty
let logDirty = false; const logFlush = () => { if (!logDirty) return; logDirty = false; try { localStorage.setItem(LOG_KEY, JSON.stringify(logBuf)) } catch (e) {} };
A.log = (k, d) => { const t = new Date(), p = n => String(n).padStart(2, '0'); logBuf.push(`${p(t.getMonth() + 1)}-${p(t.getDate())} ${p(t.getHours())}:${p(t.getMinutes())}:${p(t.getSeconds())} ${VERSION} ${k}${d == null ? '' : ' ' + (typeof d === 'string' ? d : JSON.stringify(d))}`);
  if (logBuf.length > 400) logBuf.splice(0, logBuf.length - 400); logDirty = true };
A.logText = () => logBuf.join('\n'); A.logClear = () => { logBuf = []; logDirty = true; logFlush() };
setInterval(logFlush, 2000); addEventListener('pagehide', logFlush); addEventListener('visibilitychange', () => { A.log(document.hidden ? 'hidden' : 'shown'); logFlush() });
addEventListener('error', e => { A.log('ERROR', (e.message || '') + ' @' + (e.filename || '').split('/').pop() + ':' + (e.lineno || '')); logFlush() });
addEventListener('unhandledrejection', e => { A.log('ERROR promise', String(e.reason && (e.reason.stack || e.reason)).slice(0, 300)); logFlush() });
/* (Build 69) OWNER: the owner's tools (ratings, TEST, saving FACTORY and TEST edits) are on only where the app's shell or the staged preview says so, never by the page's address */
const OWNER = (() => { try { return window.ARP_OWNER === true || !!(window.ArpNative && typeof window.ArpNative.owner === 'function' && window.ArpNative.owner() === true) } catch (e) { return false } })(); A.owner = OWNER;
/* (Build 78, Zac 12-25) the build on the title and ABOUT says whose copy it is: D.78 is the developer's (his ratings, TEST and songs), B.78 every player's */
const BUILD_TAG = (OWNER ? 'D.' : 'B.') + VERSION;
const WHITE = [242, 242, 242], LIGHT = [154, 154, 154], MID = [122, 122, 122], DIM = [74, 74, 74], INK = RAMP[0];   // (Build 62) THE MENU LAW (Claude Design 12-17): text · label · muted · mark

const hiCv = document.getElementById('hi');
const hi = new G.Hi(hiCv), vec = new G.Vec(document.getElementById('world')), au = new AU.Audio();
// (Build 68) the output buffer: 'balanced' until the sound has broken up on this device (the runaway watch), then a longer one, remembered for every later launch — more delay, the same sound
const LAT_KEY = 'arpcade.latency', LAT_STEPS = ['balanced', .04, .06, .1];
let latStep = (() => { try { const k = LAT_STEPS.indexOf(JSON.parse(localStorage.getItem(LAT_KEY) || '"balanced"')); return k > 0 ? k : 0 } catch (e) { return 0 } })();
/* (Build 72) A FAIR SECOND LOOK AT THE BUFFER. A longer one was for good, whatever had caused it (his Mangmi went 40 → 60 ms while the store was updating itself behind the
   game). Now a buffer that has kept perfect time for twenty minutes of play is tried one step shorter at the next launch; if the clock runs away on that shorter
   one, the longer comes straight back and is not questioned again for thirty launches */
const LAT_TRY = 'arpcade.latency.try'; let latTry = {good: 0, wait: 0, trial: false};
try { const o = JSON.parse(localStorage.getItem(LAT_TRY) || 'null'); if (o && typeof o === 'object') latTry = {good: +o.good || 0, wait: Math.max(0, (+o.wait || 0) - 1), trial: !!o.trial} } catch (e) {}
const latKeep = () => { try { localStorage.setItem(LAT_KEY, JSON.stringify(LAT_STEPS[latStep])); localStorage.setItem(LAT_TRY, JSON.stringify(latTry)) } catch (e) {} };
if (latStep > 0 && latTry.good >= 1200 && !latTry.wait) { latStep--; latTry = {good: 0, wait: 0, trial: true}; latKeep() } else if (latStep > 0 || latTry.wait) latKeep();
au.latency = LAT_STEPS[latStep];
/* every effect's level as the picture sees it (0..1): present() bends the worlds with these, and the worlds read them too */
const fxPost = {crush: 0, fold: 0, drive: 0, lp: 0, hp: 0, wah: 0, flang: 0, phase: 0, chor: 0, trem: 0, delay: 0, ping: 0, verb: 0, t: 0, beat: 0};
addEventListener('resize', () => { vec.fit(); hi.fit() });
let artOpen = true, artAt = '';   // (Build 76) see S.I in the frame loop
const worlds = [new SC.Saturn(), new SC.Ocean(), new SC.Sculpture()], boot = new SC.Boot(), sky = new SC.Sky();

/* ───────── state ───────── */
/* THE ENGINE'S 33 (Build 66, Zac 12-18: "Let's combine lab into engine, 33 different synthesizers in each different engine, and it's all my highest
   rated ones ... make sure that we cover all the different bases in terms of important instruments for that category" · ties: "optimize for diversity
   and selecting important categories of synthesizers"). Each engine is a list of 33: a number is one of its own sounds (AU.ENGINES[e].sounds), 'L17' a
   SOUND LAB patch (js/lab.js) played through the engine. Its own kept sounds come first in their old order, then the LAB's, best rated first.
   Left out — rated lowest, or a near-copy of a kept sound: BASS COMET (measured ≈ LIQUID ROLL), MAGNETAR and eleven LAB patches · BEDS thirteen LAB
   patches · LEAD MOBIUS (≈ LASER), TORUS and eleven LAB patches. Rescued below the line for its family: SUB ORBIT (the acid bass; Build 72: PICKED BASS took its place, and QUASAR plays its saves), SOLAR WIND (≈ DUB WEIGHT; SOLAR FLARE sits there), TAPE THUMP (≈ LIQUID ROLL; CASSETTE BASS), STARDUST RIDE (≈ FAT ANALOG; THUMB SLAP), WIND ORGAN (the organ; Build 72: LANTERN KEYS took its place).
   (12-21) The slow beds, L120–L130, took the places of the eleven lowest-rated BEDS: TIDAL PAD, CHOIR HAZE, UNDERTOW, VOCAL CHOP, KALIMBA RAIN, DESERT HAZE,
   DEEP STAB, SUNRISE PAD, DUB CHORD, NEON CHOIR, DREAM SWELL.
   (Build 73, Zac 12-22: "these are all sounding crazy similar … take some big psychedelic shots") the overtone bank's six, L136–L141, took the places of
   PINE WIND, BOWED GLASS, RED DUNES, SLOW VOLTAGE, CAVERN ORGAN and NORTH SKY. And the first five made of real recordings (js/samples.js; "maybe like a vocal that is
   like chopped into pieces", "Koto, harp, nylon guitar, sitar all cool options"), L131–L135, took the places of CLAVINET, CHOPPED VOX, RESONANT DROP, SOFT SQUARE and CLARINET. */
const SLOTS = [['L105', 2, 3, 4, 5, 6, 7, 8, 9, 'L107', 12, 'L17', 'L18', 'L20', 'L30', 'L0', 'L4', 'L12', 'L21', 'L26', 'L28', 'L2', 'L14', 'L16', 'L106', 'L25', 'L32', 'L7', 'L9', 'L11', 'L23', 'L29', 'L108'],
  ['L120', 1, 'L121', 'L99', 4, 5, 6, 7, 8, 9, 10, 11, 'L122', 'L60', 'L34', 'L136', 'L41', 'L53', 'L63', 'L39', 'L47', 'L50', 'L137', 'L138', 'L64', 'L65', 'L139', 'L127', 'L42', 'L140', 'L141', 'L37', 'L130'],
  ['L132', 1, 2, 3, 'L101', 'L100', 6, 7, 9, 10, 11, 'L98', 'L72', 'L74', 'L85', 'L92', 'L93', 'L71', 'L75', 'L78', 'L79', 'L131', 'L91', 'L68', 'L70', 'L81', 'L133', 'L135', 'L94', 'L95', 'L84', 'L134', 'L104']];
/* (Build 79) A SOUND THAT GIVES ITS SEAT TO A NEW ONE IS NEVER TAKEN FROM A SAVE: SWAP79 names, per engine, the seat and the sound that takes it. The sound
   that sat there goes on to a seat past the 33 the list shows: a save made before Build 79 opens on it there (SEAT_STEPS), exactly as it was */
const NVIS = 33, SWAP79 = [
  {0: 'L166', 2: 'L174', 7: 'L142', 9: 'L173', 10: 'L147', 17: 'L145', 18: 'L152', 19: 'L144', 20: 'L189', 22: 'L143', 23: 'L175', 24: 'L149', 26: 'L186', 27: 'L188', 32: 'L148'},
  {3: 'L160', 4: 'L178', 6: 'L170', 17: 'L179', 19: 'L177', 21: 'L185', 23: 'L184', 26: 'L176'},
  {0: 'L164', 5: 'L161', 9: 'L182', 12: 'L171', 15: 'L181', 20: 'L180', 26: 'L165', 27: 'L162', 28: 'L167', 30: 'L183', 31: 'L163', 32: 'L172'}];
const STEP79 = SWAP79.map((M, e) => { const to = {}; for (const s in M) { to[s] = SLOTS[e].length; SLOTS[e].push(SLOTS[e][s]); SLOTS[e][s] = M[s] } return to });
const CLOUD79 = SLOTS[0].push('L190') - 1;   // (Build 79) LOW CLOUD's own clean 808 (ORBITAL 808 since Build 82), past the 33 the list shows
{ const n = Math.max(...SLOTS.map(o => o.length)); SLOTS.forEach(o => { while (o.length < n) o.push(o[0]) }) }   // (one length in every engine)
/* (Build 81, Zac 12-26, on the 33 of the listening lounge, sound and pattern out of ten each: "please add the high scores ... 14 or higher seems ready for the game") THE TWENTY THAT MADE IT (eleven in round one, nine of the reworked ones in round two: "take the good. integrate. leave the bad"):
   new seats after every older one, so nothing saved moves and nothing gives up its place; LISTED names the seats the lists show (39 BASS, 41 PADS, 39 LEAD) */
const LISTED = [['L209', 'L204', 'L205', 'L200', 'L201', 'L302'], ['L220', 'L313', 'L309', 'L217', 'L219', 'L311', 'L307', 'L308'], ['L231', 'L315', 'L317', 'L227', 'L230', 'L316']].map((r, e) => [...Array(NVIS).keys(), ...r.map(b => SLOTS[e].push(b) - 1)]), nvis = e => LISTED[e].length;
{ const n = Math.max(...SLOTS.map(o => o.length)); SLOTS.forEach(o => { while (o.length < n) o.push(o[0]) }) }
const SLOT_NAME = {L64: 'LICHEN'};   // (the LAB's MOSS: BEDS has a MOSS of its own)
const SLOT_OCT = {L25: -1, L98: -2};   // Zac's own LAB tweaks, kept (COSMIC HARP: "rated at a 3 ... I adjusted the octave to -2 ... now I give it an 8")
const B_GONE = {'0:0': 8, '0:1': 'L4', '0:10': 'L30', '0:11': 'L16', '2:8': 'L95', '2:12': 10, '2:5': 'L79', '1:3': 'L50', '2:0': 3, '2:4': 'L101', '1:0': 'L120', '1:2': 'L121', '1:12': 'L122'};   // a sound left out → its nearest kept one (COMET → LIQUID ROLL, MAGNETAR → DARK TECH, MOBIUS → LASER, TORUS → VERTEX)
const LAB_TWIN = [2, 0, 2, 6, 1, 7, 11, 1, 2, 1, 7, 11, 0, 6, 6, 1, 11, 1, 2, 6, 2, 2, 2, 2, 1, 6, 6, 2, 5, 2, 12, 0, 1, 11, 1, 12, 10, 11, 6, 10, 11, 8, 1, 9, 10, 11, 1, 6, 4, 9, 2, 12, 1, 6, 8, 1, 11, 3, 4, 11, 6, 11, 5, 1, 6, 0, 9, 5, 9, 1, 1, 11, 7, 8, 0, 0, 11, 9, 11, 5, 1, 11, 8, 11, 1, 0, 1, 11, 11, 9, 10, 1, 0, 11, 9, 8, 9, 1, 9, 4, 1, 4, 9, 7, 8, 12, 0, 10, 12];
[0, 2, 12, 6, 11, 0, 4, 3, 5, 11, 3].forEach((b, i) => { LAB_TWIN[120 + i] = b });   // the slow beds
[11, 6, 0, 0, 4, 8, 6, 2, 3, 11, 11].forEach((b, i) => { LAB_TWIN[131 + i] = b });   // (Build 73) the five sampled sounds, then the overtone bank's six
[9, 9, 11, 4, 3, 6, 2, 4, 9, 8, 7].forEach((b, i) => { LAB_TWIN[142 + i] = b });   // (Build 79) the deep eleven, L142 to L152 (js/lab.js): SWAP79 seats them, each with a trim of its own
[6, 'L72', 'L104', 'L107', 3, 'L16', 'L139', 4, 1, 'L53'].forEach((b, i) => { LAB_TWIN[170 + i] = typeof b === 'string' ? LAB_TWIN[+b.slice(1)] : b });   // (Build 79) the seven repaired sounds as the ones they come from, and three new BEDS
for (const [i, b] of [[209, 'L166'], [204, 'L142'], [205, 'L106'], [200, 'L142'], [201, 'L142'], [220, 'L163'], [217, 'L177'], [219, 1], [231, 'L75'], [227, 5], [230, 1], [302, 'L142'], [313, 1], [309, 'L163'], [311, 'L177'], [307, 'L163'], [308, 1], [315, 'L163'], [317, 'L163'], [316, 1]]) LAB_TWIN[i] = typeof b === 'string' ? LAB_TWIN[+b.slice(1)] || 0 : b;   // (Build 81)
[4, 1, 4, 0, 6, 0, 12, 1].forEach((b, i) => { LAB_TWIN[160 + i] = b }); [11, 5, 4, 1, 5, 11, 9, 7].forEach((b, i) => { LAB_TWIN[180 + i] = b });   // (Build 79) the real instruments, on a device without the audio thread
const NSOUND = [...Array(SLOTS[0].length).keys()];   // every seat: the 33 the list shows (NVIS), then the ones only older saves open
/* (Build 78, Zac 12-25: "they need to have some uniform strength and output") ONE STRENGTH, as the greats ship a factory library (Nord, Serum: every sound
   trimmed, every patch its own output level). LV78_TRIM: each of the 99 sounds' trim in dB, so every one at its default settings sits at -12.5 LUFS (measured
   through EXPORT, BS.1770; inside half a dB left alone) · LV78_FAC / LV78_TEST: the dB that brings each FACTORY preset and TEST to -14 LUFS, LEVEL reading as
   it was kept · LV78_BASS_UP: the BASS row under BEDS and LEAD, lifted to sit just under the arp (bassOpt). Both are heard at the master beside LEVEL
   (js/audio.js setHid), the drums keeping theirs. A patch carries lvl78: [its own dB beside its sound's trim, the BASS row's dB against its new level]; a save,
   a song or the state kept before Build 78 has none and takes [minus its sound's trim, minus the lift]: it is heard exactly as it was kept */
const LV78_TRIM = [[0.7, 0, -1.4, 0, -0.5, 0, -0.7, 0, 0, -0.6, 0, 0, -1.7, -0.9, -1.1, -1.1, -1.3, 0.8, -0.9, 0, 0.6, 1, -1.1, 0, -0.5, 0.8, -1.6, -0.9, -0.6, -0.7, -1.2, -0.6, 0], [-2.8, -0.8, -2.9, -0.6, 1.7, 1.3, -1.1, 1.5, 0, -0.9, 1.4, 0, -2.3, -2.6, 0, -3.2, 1.1, -2.2, 0, 0.6, -4.5, 1.3, -8.5, -5.6, 0, 0.8, -5.7, -3.5, -0.5, -7.1, -7.3, -2.2, -1.4], [1.3, 0.8, 0.8, 2.8, -0.7, 0.9, 0, 1.7, 0.8, 2.2, -1.4, -1.7, 1.2, 1.9, 1.7, 1.6, 0, 1.9, 0, 3.7, 0, 1.3, 0, 0.5, 0, 1.3, 1.6, 2, -0.6, 0.6, -0.8, 1.5, 1.6]], LV78_BASS_UP = 5.3;
STEP79.forEach((to, e) => { for (const s in to) { LV78_TRIM[e][to[s]] = LV78_TRIM[e][s]; LV78_TRIM[e][s] = 0 } });   // (Build 79: a sound's trim goes with it to its kept seat; a new sound comes trimmed, js/lab.js)
LV78_TRIM[0][CLOUD79] = 0;
const LV78_FAC = {'GRAPHITE': 5.5, 'BINARY STAR': 2.2, 'CUT TINES': -3.6, 'PRISM LADDER': -1.0, 'TIDAL LOCK': -3.9, 'SPECTRAL LINE': -5.4, 'ODD LIGHT': -3.7, 'NYLON AND SNOW': -1.2, 'LAMP HOUSE': -2.4, 'LOOM': -3.2, 'RAIN ON STEEL': 2.2, 'OLD POSTCARD': 1.5, 'TALKING GLASS': -5.6, 'SULFUR MOON': 4.2, 'SALT FLATS': -3.9, 'HOLLOW DROP': 1.2, 'SPLIT ATOM': -5.8, 'HARP AND HAZE': -1.2, 'SODIUM LIGHT': 1.5, 'MIDNIGHT SEQUENCE': -2.8, 'LOW CLOUD': 2, 'COPPER COIL': 1.4, 'SOLAR NOON': -0.3, 'LOCKED ORBIT': 2, 'DEEP SAND': 1, 'PRIME SILENCE': 3.7, 'THIRTEEN STEPS': 1.6, 'FALLING GONG': -9.5, 'EVENING STATION': -4.3, 'SKY CHAPEL': -2.8, 'CELL GARDEN': 1.3, 'HOMEWARD': 1, 'OZONE STRINGS': -4.1, 'SATIN SKY': -0.9, 'SUNKEN LIGHT': -1.8, 'SLIPPING HANDS': 1.6, 'DUST AND STRINGS': 1.3, 'LIQUID HOURS': -1.2, 'TERRACE DUSK': 2.6, 'STREET CANON': 1.2, 'PLAIN HUNT': 2.4, 'ROOFTOP PIANO': 1.8, 'RUBBER MOON': 0.8, 'STITCHWORK': -0.7, 'COIN OP CHORDS': 1.5, 'SHIFTING SAND': 1.6, 'GLITTER ENGINE': 1.1, 'COLD MAGMA': 2.9, 'KING TIDE': 4.6, 'HARMATTAN': -2.7};
const LV78_TEST = {'DOORSTEP': 1.5, 'NIGHT FREIGHT': -0.9, 'SLOW WEIGHT': -5.1, 'BENEDICTION': -1.3, 'SILVER OCTAVES': 1.9, 'CHASE IN FIVE': -1.6, 'COLD ROLLER': -4.5, 'AFTERGLOW': 3.1, 'SIDE STREET': 1.5, 'DISTANT RING': -7.3, 'DROP ON THREE': -2.5, 'QUARTAL ROLL': -1.3, 'SLOW CURRENT': -1.1, 'THUMB AND POP': -0.2, 'SIDE SLIP': 2.4, 'SMOKE ROOM': -0.3, 'HALFTIME DREAD': -3.2, 'NIGHT SHIFT': 4.6, 'PENCIL REWIND': -2.8, 'BLACK ICE': -0.8, 'LEFT UNSAID': 0.5, 'STORM DRAIN': 4.8, 'CALL AND ANSWER': 4.8, 'BELL TRAIL': 5.3, 'PORCH LIGHT': 5.7, 'KNUCKLE WALK': -1.2, 'LAST FERRY': -2.1, 'HAND OF GLASS': -2.2, 'LETTERS UNSENT': 3.1, 'SHORE DRIVE': 3.2, 'PAPER LANTERN': -2.5, 'POLAR NIGHT': -2.6, 'FOUND TAPE': 0.5, 'NITRATE REEL': -0.8, 'SUNDAY TINES': -0.9, 'TREETOP WALK': 1.4, 'NINE FATHOMS': -2.1, 'SLEEPING WHALE': -1.3, 'PAGER CODE': 5.6, 'TALL GRASS': -1.6, 'DUST JACKET': 1.3, 'WOVEN AIR': -2.4, 'HALF SPEED': -1.9, 'OPENING TITLES': -0.1, 'BEFORE DAWN': -4.1, 'HIGH WATER': -3, 'SLOW COLONY': -0.7, 'TERMINAL HYMN': -1.7, 'ROSE WINDOW': -2.9, 'HOME BY DARK': -4.6, 'DRY SEASON': 4, 'LIGHTHOUSE STAIRS': -1.7, 'NO SUMMIT': -1, 'SLOW MIRAGE': -2.8, 'MOONLESS TIDE': -0.7, 'VERANDA RAIN': 1.1, 'LAMPLIGHTER': 1.4, 'CANDLE VOICES': 3.3, 'CITY BLOCKS': 2, 'MUSIC BOX DREAD': 2.6, 'FRONT ROOM': 3.9, 'PAPER KITE': -2, 'BREATH TRAILS': -3.6, 'HUSHED BRASS': 0.2, 'VENETIAN BLINDS': 1.1, 'SNOW STATIC': 5, 'CELLULAR FROST': 7.6, 'SOFT LANDING': 4.4, 'PARALLAX': -1.3, 'COAT CHECK': 5.7, 'UPSTREAM': -0.5, 'LONG SHADOWS': -4.6, 'ANSWERING MACHINE': 0.7, 'CLEAR NIGHT': 1.5, 'STEPPING STONES': 1.4, 'SPUN SUGAR': 1.4, 'SPLINTERS': 3.3, 'FIRST SNOW': 1.2, 'OLIVE TREES': 2.7, 'SHOEBOX REELS': 3, 'MERCURY THREAD': -1.1, 'SUNBLEACHED': 6.6, 'SMOULDER': 0.2, 'WAREHOUSE GLOW': 2.4, 'RED EARTH': 1.4, 'TANGLED LIGHT': -0.9, 'OUT OF STEP': -3, 'BROKEN SEVEN': -5.1, 'TOP FLOOR': -0.9, 'GRAVEL ROAD': 1.2, 'CHROME BOOGIE': -0.5, 'DUSK GLIDE': -0.9, 'SHUTTER STEP': 1.5, 'SPRING TIDE': 4.6, 'HILLSIDE CALL': -0.8, 'MOTH WINGS': 1.4};
/* Y on ENGINE hears the sound under the cursor, not the one that is loaded: until another is heard, the music starts or ENGINE is left, the hidden level is that sound's (hovHid, see hoverHold), as it will be once loaded */
let hovHid = null; const hidNow = () => hovHid && !S.playing && S.screen === 'menu' && MENU[S.menuIdx].k === 'ENGINE' && S.engine === hovHid.e && S.sound[S.engine] === hovHid.own ? lvTrim(hovHid.e, hovHid.s) + S.lvl78[0] : hidOwn();
const lvTrim = (e, s) => (LV78_TRIM[e] && LV78_TRIM[e][s]) || 0, hidOwn = () => lvTrim(S.engine, S.sound[S.engine]) + S.lvl78[0], lvlKept = (e, s) => [-lvTrim(e, s), -LV78_BASS_UP], lvlOk = v => Array.isArray(v) && v.length === 2 && v.every(x => typeof x === 'number' && Number.isFinite(x) && Math.abs(x) <= 24) ? v.slice() : null, lvlPre = (f, db) => [Math.round(((db || 0) - lvTrim(f.eng, f.snd)) * 100) / 100, 0];
/* (Build 72, Zac 12-21: "sort them from high to low, only inside of the engines") the order the lists SHOW, best rated first; a sound keeps its place number
   in SLOTS, so nothing saved moves. Set once per round of ratings, never while rating. (Build 80, Zac 12-26: "order all these synths from highest to lowest for ratings") from the top down, the ones not rated yet last; the owner's copy sorts itself so at every start (sortRated). Before, round 3, 12-22 · BASS: all 33 rated, from the top down · BEDS and LEAD: the new sounds, not rated yet, stand first, then the ratings from the top down */
const SND_ORDER = [[12,14,15,16,21,11,13,2,23,4,6,1,5,8,25,28,29,30,31,3,9,17,26,27,10,19,20,22,7,0,18,32,24],
  [13,18,31,27,12,1,8,11,16,20,6,9,24,25,14,0,32,7,15,22,2,28,10,3,5,26,29,30,23,17,4,19,21],
  [11,7,4,32,21,12,29,22,23,24,6,10,14,8,16,17,19,1,2,13,18,25,3,0,27,26,31,28,20,9,15,30,5]], SND_POS = SND_ORDER.map((o, e) => { o.unshift(...LISTED[e].slice(NVIS)); /* (Build 81) the lounge's first */ const P = o.reduce((p, s, i) => { p[s] = i; return p }, []); for (const s in STEP79[e]) P[STEP79[e][s]] = P[s]; if (!e) P[CLOUD79] = P[2]; return P });   // (Build 79: a kept older sound stands where the one that took its seat does)

const slotLab = (e, s) => { const r = SLOTS[e] && SLOTS[e][s]; return typeof r === 'string' && A.LAB ? A.LAB[+r.slice(1)] : null };
const slotB = (e, s) => { const r = SLOTS[e] && SLOTS[e][s]; return typeof r === 'number' ? r : typeof r === 'string' ? (LAB_TWIN[+r.slice(1)] || 0) : 0 };   // the engine's own sound to hand the audio (a LAB slot: its nearest; the patch decides the sound)
const slotName = (e, s) => { const r = SLOTS[e] && SLOTS[e][s]; if (typeof r === 'number') return AU.ENGINES[e].sounds[r].name; if (typeof r === 'string') return SLOT_NAME[r] || (A.LAB[+r.slice(1)] || {}).name || '?'; return '?' };
/* (Build 72) SEATS THAT CHANGED HANDS: a save since Build 66 (sv 2) holds seat numbers, so one made before a sound left its seat would open on the new
   sound. One step for each build that moved some: seat → the seat of the nearest sound still here (by measurement). A save says how many steps it has
   behind it (st), and goes through the rest.
   Build 72: SUB ORBIT → QUASAR · SOLAR WIND → DUB WEIGHT · TAPE THUMP → LIQUID ROLL · STARDUST RIDE → FAT ANALOG.
   Build 73: PINE WIND → CANOPY · BOWED GLASS → SHIMMER CLOUD · RED DUNES → LATE SUN · SLOW VOLTAGE → HARBOR DUSK · CAVERN ORGAN → GLACIER · NORTH SKY → STONE
   CHAPEL · CLAVINET → SQUARE ROOT · RESONANT DROP → HOUSE STAB · SOFT SQUARE → ROBOT ARP · CLARINET → VERTEX (CHOPPED VOX stays where it was: GHOST CHOIR). */
const SEAT_STEPS = [[{0: 7, 9: 14, 24: 16, 32: 17}, {}, {}], [{}, {15: 11, 22: 31, 23: 27, 26: 0, 29: 32, 30: 2}, {0: 3, 26: 18, 27: 15, 31: 9}], STEP79], ST = SEAT_STEPS.length;
const stOf = o => Number.isInteger(o.st) ? Math.max(0, Math.min(ST, o.st)) : 0, seatNow = (e, s, st) => SEAT_STEPS.slice(st).reduce((x, M) => M[e][x] === undefined ? x : M[e][x], s);
const slotOfB = (e, b) => { let s = SLOTS[e].indexOf(b); if (s >= 0) return s; const to = B_GONE[e + ':' + b]; s = to === undefined ? -1 : SLOTS[e].indexOf(to); return s >= 0 ? s : 0 };
const sndB = () => slotB(S.engine, S.sound[S.engine]);
/* a save from before the 33 holds the engine's own sound numbers (0–12): move its sounds, dials and voices to their new places */
function slotsFrom(o) { if (!o || (o.sv === 2 && stOf(o) === ST) || !Array.isArray(o.sound)) return o; const q = Object.assign({}, o); q.st = ST;
  if (o.sv === 2) { for (const M of SEAT_STEPS.slice(stOf(o))) { if (M[0] && M[0][q.bassSnd] !== undefined) q.bassSnd = M[0][q.bassSnd]; const at = q.sound; q.sound = at.map((s, e) => M[e] && M[e][s] !== undefined ? M[e][s] : s);   // the sound it was saved on moves with its dials and its voice; the seat it left starts fresh
      for (const [k, dflt] of [['shape', () => [5, 5, 5, 5]], ['mono', (e, s) => monoDef(e, s)]]) if (Array.isArray(q[k])) q[k] = q[k].map((row, e) => { if (!Array.isArray(row) || !M[e]) return row; const w = row.slice(), a = at[e], b = q.sound[e]; if (b !== a && row[a] !== undefined) w[b] = row[a]; for (const g in M[e]) if (row[g] !== undefined) w[g] = dflt(e, +g); return w }) }
    return q }
  q.sound = [0, 1, 2].map(e => slotOfB(e, o.sound[e] | 0));
  if (Array.isArray(o.shape)) q.shape = [0, 1, 2].map(e => NSOUND.map(s => { const r = SLOTS[e][s]; return typeof r === 'number' && o.shape[e] && o.shape[e][r] ? o.shape[e][r] : [5, 5, 5, 5] }));
  if (Array.isArray(o.mono) && o.mono.every(Array.isArray)) { const D = monoDefaults(); q.mono = [0, 1, 2].map(e => NSOUND.map(s => { const r = SLOTS[e][s]; return typeof r === 'number' && o.mono[e] && o.mono[e][r] !== undefined ? o.mono[e][r] : D[e][s] })) }
  q.sv = 2; return q }
let MONO_DEF = null; const monoDef = (e, s) => { if (!MONO_DEF) MONO_DEF = monoDefaults(); return (MONO_DEF[e] && MONO_DEF[e][s]) || 0 };
function monoDefaults() { return [0, 1, 2].map(e => NSOUND.map(s => { const r = SLOTS[e][s]; if (typeof r === 'number') return AU.ENGINES[e].sounds[r].mono ? 1 : 0; const L = slotLab(e, s); return L && L.mono ? 1 : 0 })) }
const monoNow = () => S.mono[S.engine][S.sound[S.engine]] === 1;
const S = {
  screen: 'boot', bootT0: performance.now() / 1000,
  chNew: true, bass: 0, bassSnd: 11, bmv: 2, bln: 0, bdry: true,   // (Build 73) RANGE's BASS under BEDS and LEAD: 0 OFF, 1 PAD (HOLD), 2 ARP, 3 DRONE, 4 FOLLOW (Build 82: OFF, DRONE and FOLLOW are offered) · bdry: it goes round the effects · bmv: how often PAD moves (BASS_MV) · bln: which line ARP plays (BASS_LINES) · which of the 33 BASS sounds plays it (WARM ROUND)
  engine: 0, sound: [0, 0, 0], pattern: 0, user: false, ustep: null, ubase: 0, scur: 0, dir: 0, cx: 1, range: 2, bpm: 112, playing: false,
  step78: true,   // (Build 78) a step you lit where a machine has no note sounds (userFill): off on steps kept before Build 78, until a step is turned or COMPLEXITY leaves their level · ucx: the level your steps were written at (userAt)
  slots: [[57, 60, 64], [53, 57, 60, 64], [48, 52, 55, 59], [55, 59, 62]], orders: [[], [], [], []], slot: 0,
  octs: [0, 1, null], octSel: 0, kb78: true, dial78sound: true,   // (Build 78) kb78: see kbTurn · dial78sound: see shPut
  rack: 'a', rackSel: {a: 0, b: 0, x: 0, y: 0}, punch: {}, punchMap: {a: 'octave', b: 'echo', x: 'repeat', y: 'filter', up: 'freeze', down: 'tape', left: 'gate', right: 'wash'}, punchF: {}, fxCat: 0, pressT: 0, held: null,   // (Build 69; Build 70: eight punches, A B X Y and the d-pad) punch: which of A B X Y a hand holds on the play screen · punchMap: the punch each plays (EFFECTS) · held: the last of them pressed
  toast: '', toastUntil: 0, mlv: 0, ctl: 0, key: 9, mode: 1, progIdx: -1, progSig: '', ownChords: null, auto: false, prog: 1, drums: 0, drumLv: 1, dfx: [0, 0, 0, 0], exportBars: 2, exporting: false, exportMsg: '', exportMsgUntil: 0, lockT: 0, saveSel: 0, bank: 1, facSel: 0, facTop: 0, saveMsg: '', saveMsgUntil: 0, replaceUntil: 0, undo: null, menuIdx: 1, cursor: 60, libRoot: 9, libQ: 1, libCol: 0, layout: 'right',
  glitchT0: -9, glitchLen: 0, I: 0,
  shape: [0, 1, 2].map(() => NSOUND.map(() => [5, 5, 5, 5])),   // per sound: TONE, PUNCH, ATTACK, TAIL (2.25.1) (0..10, 5 = as designed)
  rate: 1, gate: 5, swing: 0, poly: 0, chance: 0, ghost: 0, ghAmt: 10, ghRate: 1, ghost2: 0, ghAmt2: 10, ghRate2: 1, ghSel: 0, dyn: 0, drift: 0, machSeed: 1, line: '', dirSimple: 0, evo: 0, life: 0, take: 1, was: 0, wasD: 0, wasE: 0, wasW: 0, plen: 1, level: 0, recipe: false, recSel: 0, presetName: '', cbars: [], cbSel: 0, field: 0,
  keys78: true,   // (Build 78) every key you light on NOTES is heard on a machine (keyFill): off on a save kept before Build 78, until NOTES is touched
  lvl78: [0, 0],   // (Build 78) the patch's hidden level and the BASS row's (LV78_TRIM): a fresh start is on the new scale
  var78: 1,   // (Build 78) the VARIATION number that plays a machine of few patterns as written (varTurn): anything kept before Build 78 is settled at its own number
  one78: true,   // (Build 78) CHORD's own ways with a chord of one note (chordVoice): off on anything kept before Build 78, until VARIATION is turned on CHORD
  src: 0, notes: [], ncur: 12, ncRoot: 9, ncType: 0, lab: -1, labEng: 0, labSel: [0, 0, 0], labTop: 0,
  mono: monoDefaults(),   // VOICE (2.40.2, Zac 12-16: per INSTRUMENT, "yes please"): [engine][sound] 1 MONO (one note at a time, each cuts the last) or 0 POLY (notes ring over each other) — every BASS and the gliding LEADs (PRISM, SPIRAL, MOBIUS) start MONO, the rest POLY   // NOTES (2.39): what the arp plays — 0 the chords, 1 your own notes (in the order you lit them) · ncur: the NOTES keyboard's cursor
};
/* (Build 78) EVOLUTION as it was drawn before Build 78 (evoAt78, js/audio.js), a kind each: the kinds listed here keep it, because they were kept up on it (no evo79),
   until that kind's knob is turned. The audio reads the list (au.evo78); a save writes it as evo79 (evoStamp) */
S.evo78 = []; Object.defineProperty(au, 'evo78', {get: () => S.evo78, set: v => { S.evo78 = v }, configurable: true});
/* (Build 81) and once more: EVOLUTION is a hand on the desk now (evoAt81); what was kept on Builds 78 to 80 (evo79, and no evo81) plays as it was made (evoAt79) until that kind's knob is turned. S.evo80 lists those kinds; a save writes them as evo81 */
S.evo80 = []; Object.defineProperty(au, 'evo80', {get: () => S.evo80, set: v => { S.evo80 = v }, configurable: true});
const evo80Of = o => o.evo81 === 1 ? [] : Object.keys(au.evo).filter(u => Array.isArray(o.evo81) ? o.evo81.includes(u) : !!o.fxe && o.fxe[u] > 0 && !evoOldOf(o).includes(u)), evo81Stamp = E => { const o = S.evo80.filter(u => E[u] > 0); return o.length ? o : 1 };
const evoOldOf = o => o.evo79 === 1 ? [] : Object.keys(au.evo).filter(u => Array.isArray(o.evo79) ? o.evo79.includes(u) : !!o.fxe && o.fxe[u] > 0), evoStamp = E => { const o = S.evo78.filter(u => E[u] > 0); return o.length ? o : 1 };   // a save: 1, or the kinds that keep the old maths
/* (Build 72, Zac 12-21, approved: "DRIFT + EVOLUTION merge into one control named LIFE") DRIFT and EVOLUTION are LIFE's other names: whatever reads or writes either —
   an older save, a preset, a test — reads and writes LIFE (see drf) */
Object.defineProperties(S, {drift: {get: () => S.life, set: v => { S.life = v }, enumerable: true, configurable: true}, evo: {get: () => S.life, set: v => { S.life = v }, enumerable: true, configurable: true}});
/* (Build 73, Zac 12-22: a preset or TEST he rated two points lower than before goes back to the way it was) was: 71 on a row of FACTORY or TESTS plays that pattern by
   Build 71's rules: LENGTH's answers (phraseWas), EVOLUTION's picks and DRIFT's pace, each with its own number again (wasD, wasE: the row's DRIFT and EVOLUTION, while LIFE
   stands where the row put it), CHANCE's old rests, no root forced on a BASS, and RANDOM WALK where the row names it (wasW). It stays until another preset, a save or RESET */
const PUNCH_NAME = {repeat: 'REPEAT', filter: 'FILTER', echo: 'ECHO THROW', octave: 'OCTAVE JUMP', gate: 'GATE', wash: 'WASH', freeze: 'FREEZE', tape: 'TAPE STOP'};   // (Build 70) the eight punches
/* (Build 76, Zac 12-24: "every single effect in the menu, you're capable of locking that into one of your punch-in zones") and every dial of the EFFECTS page: each effect
   by its own name (FILTER and REPEAT are among the eight already), each shaping dial by the page's name, with its kind where two would read alike. In the alphabet's order */
for (const r in AU.RACKS) for (const f of AU.RACKS[r].fx) if (AU.canHold(f.id)) PUNCH_NAME[f.id] = f.name;
Object.assign(PUNCH_NAME, {dtone: 'DRIVE TONE', fres: 'RESONANCE', wspd: 'WAH SPEED', mspd: 'MOTION SPEED', slice: 'SLICE', fade: 'FADE', every: 'EVERY', etime: 'DELAY TIME', efb: 'FEEDBACK', vsize: 'REVERB SIZE', vtone: 'REVERB TONE', vpre: 'PRE-DELAY'});
const PK_FLAV = Object.keys(PUNCH_NAME).sort((a, b) => PUNCH_NAME[a] < PUNCH_NAME[b] ? -1 : 1);
const PUNCHKEYS = ['a', 'b', 'x', 'y', 'up', 'down', 'left', 'right'], PK_DEF = {a: 'octave', b: 'echo', x: 'repeat', y: 'filter', up: 'freeze', down: 'tape', left: 'gate', right: 'wash'}, PK_GLYPH = {a: 'A', b: 'B', x: 'X', y: 'Y', up: '▲', down: '▼', left: '◀', right: '▶'};   // (Build 70) on the play screen the front of the handheld is all punches
/* (Build 70) THE SHOULDERS ON THE PLAY SCREEN, in one table (flip it here): the bumpers step the complexity, the triggers the chords */
const SHOULDERS = {l: ['cx', -1], r: ['cx', 1], l2: ['chord', -1], r2: ['chord', 1]}, SH_WORD = {cx: 'COMPLEXITY', chord: 'CHORD'}; A.shoulders = SHOULDERS;   // (BUTTONS reads its words from here too)   // (Build 77) for the tests
const RACKKEYS = ['a', 'b', 'x', 'y'], NOTE_LO = 36, NOTE_HI = 84, MAX_NOTES = 8, NOTES_LO = 60, MAX_LIT = 12;   // NOTES: two octaves from middle C, up to twelve lit   // chords live on the editor's four octaves; RANGE moves them anywhere
/* settings survive between visits (this browser only); a blocked or empty store just means defaults */
/* (Build 67 audit) the drum beats' data sits above the settings loader, which checks a stored beat against this list (it once sat below it, and the loader stopped there on every start) */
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
const DRUM_KNOBS = ['FILTER', 'DRIVE', 'SMASH', 'RANDOM', 'REVERB', 'DELAY', 'VOLUME', 'TUNE'];   // (Build 66, Zac 12-18: "room for 4 more effects on the drum page. reverb. delay. volume") VOLUME and TUNE centre-zero like FILTER
const DRUM_MIN = [-10, 0, 0, 0, 0, 0, -10, -10];
/* (Build 66, Zac 12-18: "you've also got room for like 5 more parameters on the SOUND PAGE") a sound's dials: TONE PUNCH ATTACK TAIL, then DECAY SUSTAIN
   WIDTH VIBRATO DRIVE. 5 = as designed (VIBRATO and DRIVE: 0 = none). A sound saved before them has only the first four: the rest read as designed. */
const SHAPE_DEF = [5, 5, 5, 5, 5, 5, 5, 0, 0, 5], SHAPE_NAMES = ['TONE', 'PUNCH', 'ATTACK', 'TAIL', 'DECAY', 'SUSTAIN', 'WIDTH', 'VIBRATO', 'DRIVE', 'CHOPS'];   // (Build 73) CHOPS: the sampled sounds' own dial
const shv = (sh, k) => sh && Number.isFinite(sh[k]) ? sh[k] : SHAPE_DEF[k];
/* (Build 78) ATTACK, SUSTAIN and WIDTH on a sound designed at one end of the dial step in halves across the half that is heard (js/audio.js dialSide): there a
   number may be a half (shHalf); on every other dial it stays whole. A number kept from the half that makes no sound (ATTACK 4 on a sound that starts at once) is
   the very sound of 5, where that dial rests: it stays as kept (it sounds as it did), and "has it changed?" reads it as 5 (shSame), so a click up and back is no change */
const shHalf = (e, n, k) => (k === 2 || k === 5 || k === 6) && Number.isInteger(e) && Number.isInteger(n) && !!AU.dialSide(e, slotB(e, n), k, slotLab(e, n));
const shSame = (e, n, sh) => { if (Array.isArray(sh) && Number.isInteger(e) && Number.isInteger(n)) for (const k of [2, 5, 6]) { const sd = Number.isFinite(sh[k]) ? AU.dialSide(e, slotB(e, n), k, slotLab(e, n)) : 0; if (sd > 0 ? sh[k] < 5 : sd < 0 && sh[k] > 5) sh[k] = 5 } return sh };
const SND2_X = q => 6.5 + 186.75 / 5 * (q + .5);   // the SOUND page's dials, five across
const SND_ROWS = [0, 1, 'LEVEL', 6, 8, 2, 4, 5, 3, 7];   // (Build 66) TONE PUNCH LEVEL WIDTH DRIVE · ATTACK DECAY SUSTAIN TAIL VIBRATO (a number = the sound's dial)   // (2.25.1: REPEAT → RANDOM, a chance per bar of a musical variation)   // the DRUMS page's four knobs (2.23)
const SAVE_KEY = 'arpcade.v1', SAVED = ['lvl78', 'chNew', 'accLock', 'swLock', 'swOld', 'chLock', 'gtLock', 'lnLock', 'octLock', 'pedal', 'view', 'padLay', 'exportBars', 'dfx', 'engine', 'sound', 'pattern', 'dir', 'cx', 'octs', 'bpm', 'slots', 'orders', 'slot', 'layout', 'rackSel', 'rack', 'punchMap', 'shape', 'rate', 'gate', 'swing', 'prog', 'drums', 'drumLv', 'key', 'mode', 'progIdx', 'progSig', 'auto', 'ownChords', 'src', 'notes', 'mono', 'poly', 'chance', 'ghost', 'ghAmt', 'ghRate', 'ghost2', 'ghAmt2', 'ghRate2', 'dyn', 'drift', 'machSeed', 'line', 'presetName', 'cbars', 'level', 'evo', 'plen', 'user', 'ustep', 'ucx', 'step78', 'var78', 'one78', 'keys78', 'kb78', 'dial78sound', 'foldOld', 'resOld', 'life', 'take', 'was', 'wasD', 'wasE', 'wasW', 'bass', 'bassSnd', 'bmv', 'bln', 'bdry'];
/* every saved value is checked on the way in: a damaged or older save can change a setting back to its default, never break the game */
const int = (v, lo, hi, d) => { if (typeof v !== 'number' && (typeof v !== 'string' || v.trim() === '')) return d; v = Math.round(+v); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d };
/* (Build 78) WAVEFOLD'S NEW CURVE (foldAt in js/audio.js): its old 0 to 100 now goes by in the first three clicks. A level kept before this build (a save, the private pack's, a FACTORY
   or TEST edit: whatever carries no dial78fxdials) is read, to a tenth as it always was, onto the place in the new one that sounds exactly as it did; the FACTORY and TEST data in this file hold the new numbers */
const foldSettle = v => typeof v === 'number' || typeof v === 'string' && v.trim() ? Math.round(AU.foldNew(Math.min(100, Math.round(+v * 10) / 10)) * 1000) / 1000 : v;
/* (Build 78) ...and what EVOLUTION and a punch do with it plays as it was kept too (foldOld, js/audio.js fxW), until WAVEFOLD or DRIVE EVOLUTION is turned (old78); and VOWEL, TOUCH and STRINGS
   stay at RESONANCE 5, as they were, until RESONANCE is turned (resOld). fx78: the sound engine takes both · fxEdit: a FACTORY or TEST edit kept before, read the same way */
function fx78() { au.setOld(!!S.foldOld, !!S.resOld) }
const old78 = k => { if (S[k]) { S[k] = false; fx78() } }, fxEdit = e => e.dial78fxdials ? e : Object.assign({}, e, {foldOld: true, resOld: true}, Array.isArray(e.fx) ? {fx: e.fx.map(x => Array.isArray(x) && x[0] === 'fold' ? [x[0], foldSettle(x[1])] : x)} : null);
/* a list of chords as it comes out of storage, made safe: real notes only, each chord brought home by whole octaves (an older version let a chord
   be shifted anywhere — this keeps it the same chord), at most 8 chords of 8 notes, the drawn order only if it still matches. null = nothing usable */
function cleanChords(slots, orders) { if (!Array.isArray(slots)) return null; const ok = [], real = n => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < 1000;
  slots.forEach((c, i) => { if (!Array.isArray(c) || ok.length >= 8) return; const raw = c.slice(0, 64).filter(real).map(Math.round); if (!raw.length) return;   // (Build 67 audit) at most 64 values are read: a damaged chord of thousands overflowed the spread below and took every later setting with it
    let sh = 0; while (Math.max(...raw) + sh > NOTE_HI) sh -= 12; while (Math.min(...raw) + sh < NOTE_LO) sh += 12;
    const note = n => real(n) && Math.round(n) + sh >= NOTE_LO && Math.round(n) + sh <= NOTE_HI ? Math.round(n) + sh : null;
    const ns = [...new Set(raw.map(note).filter(n => n !== null))].sort((x, y) => x - y).slice(0, MAX_NOTES); if (!ns.length) return;
    const od = Array.isArray(orders) && Array.isArray(orders[i]) ? [...new Set(orders[i].map(note))].filter(n => ns.includes(n)) : []; ok.push([ns, od.length === ns.length ? od : []]) });
  return ok.length ? {slots: ok.map(x => x[0]), orders: ok.map(x => x[1])} : null }
let bridge = null;   // the B SECTION waiting for its bar line: named here because applySettings lets go of it, and the settings load before the rest of this file has run (declared further down it threw at launch, and nothing saved came back)
function loadSettings() { try { const o = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (o && typeof o === 'object') applySettings(o, false) } catch (e) {} }
/* live = the instrument is running (loading one of the SAVES): effect levels and tempo go through the audio engine, not just into the tables */
/* (Build 66) a saved progression is found again by its NAME (older saves: by where it stood in the list they were saved with), so new progressions
   added to CHANGES never shift anyone's saves onto another one */
const OLD_PROGS = [['POP', 'DOO-WOP', 'SENSITIVE', 'ANTHEM', 'ROCK', 'TURNAROUND', 'TWO FIVE ONE', 'ROYAL ROAD', 'CANON', 'LUSH'], ['EPIC', 'AEOLIAN', 'RISE', 'CADENCE', 'NATURAL', 'ANDALUSIAN', 'DRAMA', 'MINOR TWO FIVE', 'DEEP', 'DORIAN']];
const savedProg = (o, mode) => typeof o.progName === 'string' ? o.progName : (o.progIdx >= 0 ? (OLD_PROGS[mode] || [])[o.progIdx] : null);
function progFrom(o, mode) { const nm = savedProg(o, mode); return nm ? T.progIndex(mode, nm) : -1 }   // (Build 69) a name the list no longer has finds the kept one it maps to (theory.js PROG_ALIAS)
/* (Build 69) a save made on a progression the list no longer has (its chords still the ones that progression put there): the kept one it maps to, built in the saved key — LOAD plays it and the save's card names it */
function progBack(o, key, mode) { const nm = savedProg(o, mode), p = nm ? T.progsFor(mode)[T.progIndex(mode, nm)] : null; if (!p || p.name === nm || !Array.isArray(o.slots) || o.progSig !== JSON.stringify(o.slots)) return null;
  const slots = T.buildProgression(key, p); return JSON.stringify(slots) === o.progSig ? null : {slots, bars: slots.map((_, i) => p.bars ? p.bars[i] : p.rate)} }
/* (Build 69) the same place in the other scale's list: the two lists are written in pairs (I V vi IV ↔ i VI III VII, ii V I ↔ ii V i) */
function sameProgPlace(from, to, idx) { return Math.min(Math.max(0, idx), T.progsFor(to).length - 1) }
const progNow = () => { const p = S.progIdx >= 0 && T.progsFor(S.mode)[S.progIdx]; return p ? p.name : null };
function applySettings(o, live) { bridge = null; o = slotsFrom(o);
    S.engine = int(o.engine, 0, 2, 0);
    if (Array.isArray(o.sound)) S.sound = [0, 1, 2].map(i => int(o.sound[i], 0, NSOUND.length - 1, 0));   // (Build 66: all 33 — it once stopped at 8, so a new sound came back as the ninth after a restart, a USER load, HEAR or TEST)
    // direction and groove are saved by name, so adding a new one to the list can never shift an old save (older saves stored the position)
    const di = R.dirIndex(o.dirId), pi = R.PATTERNS.findIndex(d => d.id === o.patId), od = Number.isInteger(o.dir) ? R.dirIndex(R.OLD_DIR_IDS[o.dir]) : -1;   // (Build 72) a retired direction comes back as its nearest (DIR_ALIAS); a save that kept only a position is read against the list it was saved with
    S.dir = di >= 0 ? di : od >= 0 ? od : 0; S.pattern = pi >= 0 ? pi : int(o.pattern, 0, R.PATTERNS.length - 1, 0);
    { const ub = R.PATTERNS.findIndex(d => d.id === o.ubaseId), ok = ub >= 0 && Array.isArray(o.ustep) && o.ustep.length === R.PATTERNS[ub].grid; S.ubase = ok ? ub : 0; S.ustep = ok ? o.ustep.map(v => v ? 1 : 0) : null; S.user = ok && o.user === true; S.ucx = int(o.ucx, 1, 8, int(o.cx, 1, 8, 1)); S.step78 = o.step78 === true; S.var78 = int(o.var78, 1, 2e9, int(o.machSeed, 1, 2e9, 1)); S.one78 = o.one78 === true; S.keys78 = o.keys78 === true; if (S.user) S.pattern = ub }   // (Build 72) USER, its steps and its groove's clock · (Build 78) ucx: the level they were written at (kept before Build 78: the level kept, as it sounded) · step78: kept before Build 78, a lit step the machine has no note for stays silent, as it did
    S.cx = int(o.cx, 1, 8, 1); S.cxOld = !(o.cxv >= 75); S.clkOld = o.dial78clock !== 1; S.chOld = o.dial78rhythm !== 1; S.chLock = o.chLock === true; S.gtLock = o.dial78rhythm === 1 ? o.gtLock === true : int(o.gate, 0, 10, 5) !== 5; S.lnLock = o.dial78rhythm === 1 ? o.lnLock === true : [2, 4, 8].includes(o.plen); S.accLock = o.accLock === true; S.chNew = typeof o.chNew === 'boolean' ? o.chNew : !(o.take > 1 || o.evo > 0 || o.life > 0); /* (Build 77) an off that was kept stays off (it came back on: other notes, and an untouched preset offered A SAVE); only a save with none is read from its LIFE and VARIATION */ S.bpm = int(o.bpm, 40, 240, 112); S.rate = int(o.rate, 0, 2, 1); S.gate = int(o.gate, 0, 10, 5); S.swing = int(o.swing, 0, 7, 0); S.poly = int(o.poly, 0, 3, 0); S.pedal = int(o.pedal, 0, 1, 0); S.chance = int(o.chance, 0, 10, 0); S.ghost = int(o.ghost, 0, 9, 0); S.ghAmt = int(o.ghAmt, 1, 10, 10); S.ghRate = int(o.ghRate, 1, 4, 1); S.ghost2 = int(o.ghost2, 0, 9, 0); S.ghAmt2 = int(o.ghAmt2, 1, 10, 10); S.ghRate2 = int(o.ghRate2, 1, 4, 1); /* (Build 81) an older save: one ghost, every bar */ S.dyn = int(o.dyn, 0, 10, 0); /* (Build 79) kept before Build 79 (no dyn): 0, played as it was */ S.life = o.life !== undefined ? int(o.life, 0, 10, 0) : lifeOf({drift: int(o.drift, 0, 10, 0), evo: int(o.evo, 0, 10, 0)}, R.DIRECTIONS[S.dir].id); S.machSeed = int(o.machSeed, 1, 2e9, 1); S.line = lineOk(o.line); S.take = int(o.take, 1, 99, 1); S.was = o.was === 71 ? 71 : 0; S.wasD = int(o.wasD, 0, 10, 0); S.wasE = int(o.wasE, 0, 10, 0); S.wasW = o.wasW ? 1 : 0; S.plen = [2, 4, 8].includes(o.plen) ? o.plen : 1; S.level = int(o.level, -12, 6, 0); au.setLevel(S.level); S.bass = int(o.bass, 0, 4, 0); S.bdry = !S.bass || o.bdry === true; /* (Build 82) a song kept with a bass before Build 82 keeps it in the effects, as it was made */ S.bmv = int(o.bmv, 0, 5, S.bass === 1 ? 0 : 2); S.bln = int(o.bln, 0, 4, 0); S.bassSnd = int(o.bassSnd, 0, NSOUND.length - 1, 11); S.presetName = String(o.presetName || '').toUpperCase().replace(/[^A-Z0-9 \-!?.,'&*+#]/g, '').slice(0, 22).trim();
    { const cc = cleanChords(o.slots, o.orders); if (cc) { S.slots = cc.slots; S.orders = cc.orders } }
    if (o.ownChords !== undefined) { const oc = o.ownChords && typeof o.ownChords === 'object' ? o.ownChords : null; S.ownChords = oc ? cleanChords(oc.slots, oc.orders) : null;   // (a SAVE carries no tucked-away chords: loading one leaves yours where they are)
      if (S.ownChords && Array.isArray(oc.bars) && oc.bars.length === S.ownChords.slots.length) Object.assign(S.ownChords, {bars: oc.bars.map(v => int(v, 1, 16, 1)), auto: oc.auto === true, prog: [1, 2, 4, 8].includes(oc.prog) ? oc.prog : 1}) }   // (Build 77) their bars per chord, AUTO and pace (see stashOwn), as many bars as chords or none
    S.slot = int(o.slot, 0, S.slots.length - 1, 0);
    if (Array.isArray(o.notes)) S.notes = [...new Set(o.notes.map(v => int(v, NOTES_LO, NOTES_LO + 23, -1)).filter(v => v >= 0))].slice(0, MAX_LIT);
    if (o.src !== undefined) S.src = int(o.src, 0, 1, 0);
    { const D = monoDefaults(); if (Array.isArray(o.mono) && o.mono.length === 3 && o.mono.every(Array.isArray)) S.mono = D.map((row, e) => row.map((d, k) => int(o.mono[e][k], 0, 1, d))) }   // (a 2.40.0 save held one switch per engine: it starts from the defaults)
    if (Array.isArray(o.octs) && o.octs.length === 3) S.octs = o.octs.map(v => v === null ? null : int(v, -3, 3, 0));
    else if (o.range !== undefined) S.octs = [0, 1, 2].map((v, k) => k < int(o.range, 1, 3, 2) ? v : null);   // older saves had '1, 2 or 3 octaves up'
    if (S.octs.every(v => v === null)) S.octs = [0, 1, null];
    S.kb78 = o.kb78 === true;   // (Build 78) kept before Build 78 (no kb78): its keyboards are read as they always were (kbTurn)
    S.dial78sound = o.dial78sound === true;   // (Build 78) and its ATTACK rises as it did (shPut)
    S.lvl78 = lvlOk(o.lvl78) || lvlKept(S.engine, S.sound[S.engine]); au.setHid(hidNow());   // (Build 78) kept before Build 78 (no lvl78): its sound's trim and the BASS row's lift taken back off, so it is heard exactly as it was kept
    S.octLock = [0, 1, 2].map(k => Array.isArray(o.octLock) && Number.isInteger(o.octLock[k]) && o.octLock[k] === S.octs[k] && S.octs[k] < 0 ? o.octLock[k] : null);   // (Build 75) see octSettle
    if (o.layout === 'bottom' || o.layout === 'right') S.layout = o.layout;
    if (o.view === 'hand' || o.view === 'full') S.view = o.view;   // VISUAL (Build 61)
    if (!live && o.exportBars !== undefined) S.exportBars = int(o.exportBars, 0, 5, S.exportBars);   // (Build 78, Zac 12-25: "Keep BARS between sessions") EXPORT BARS, one of its five lengths (or ROUND), kept like LAYOUT and VIEW: no save holds it, so a LOAD never moves it
    if (o.padLay && typeof o.padLay === 'object' && !Array.isArray(o.padLay)) { S.padLay = {}; for (const k in o.padLay) if (o.padLay[k] === 'right' || o.padLay[k] === 'bottom') S.padLay[String(k).slice(0, 200)] = o.padLay[k] }   // (Build 62) LAYOUT per controller
    if (o.rackSel && typeof o.rackSel === 'object') for (const r of RACKKEYS) S.rackSel[r] = int(o.rackSel[r], 0, 2, 0);
    if (RACKKEYS.includes(o.rack)) S.rack = o.rack;
    if (!live && o.punchMap && typeof o.punchMap === 'object') S.punchMap = pkMapOf(o.punchMap);   // (Build 70) an old map of four keeps what it can, and the rest are as designed · (Build 76) any effect on any button · (Build 78, Zac 12-25: "Buttons stay yours whatever you load") only your own settings bring them back: a save made before carries a map, and LOAD passes over it
    if (Array.isArray(o.shape)) S.shape = [0, 1, 2].map(e => NSOUND.map(n => { const a = (o.shape[e] || [])[n] || []; return Array.from({length: Math.max(4, Math.min(SHAPE_DEF.length, Array.isArray(a) ? a.length : 4))}, (_, k) => typeof a[k] === 'number' && shHalf(e, n, k) ? int(a[k] * 2, 0, 20, SHAPE_DEF[k] * 2) / 2 : int(a[k], 0, 10, SHAPE_DEF[k])) }));   /* (no clamp here: this runs at load, before clamp is defined) · (Build 78) to a half where the dial steps in halves (shHalf) */
    if (o.wets && typeof o.wets === 'object') { const ws = Object.assign({}, o.wets);
      if (ws.djf === undefined && (ws.lp || ws.hp)) ws.djf = (ws.hp || 0) > (ws.lp || 0) ? +ws.hp : -ws.lp;   // saves from before 2.22: their LOW PASS / HIGH PASS become the one centre-zero FILTER
      if (!o.dial78fxdials) ws.fold = foldSettle(ws.fold); S.foldOld = !o.dial78fxdials || o.foldOld === true; S.resOld = !o.dial78fxdials || o.resOld === true; fx78();   // (Build 78) a WAVEFOLD kept before its new curve, and how it is lifted
      for (const id in au.wets) { const bi = id === 'djf', q = id === 'fold' ? 1000 : 10, w = int(typeof ws[id] === 'number' || typeof ws[id] === 'string' && ws[id].trim() ? ws[id] * q : undefined, bi ? -100 * q : 0, 100 * q, 0) / q;   /* (Build 78: WAVEFOLD to a thousandth, for a level kept before its new curve) */   /* (Build 72: to a tenth — the dial's own scale lands between whole numbers, see FX10) */ if (live) au.setWet(id, w); else au.wets[id] = w } }
    S.evo78 = evoOldOf(o); S.evo80 = evo80Of(o);   // (Build 78) before EVOLUTION is set: kept without evo79, each kind plays as it was made
    { const D = AU.FXP_DEF, F = o.fxp && typeof o.fxp === 'object' ? o.fxp : {}; for (const k in D) { const v = int(F[k], 0, AU.FXP_MAX[k] || 10, D[k]); if (!live) au.fxp[k] = v; else if (v !== au.fxp[k]) au.setFx(k, v) }
      const E = o.fxe && typeof o.fxe === 'object' ? o.fxe : {}; for (const u in au.evo) { const v = int(E[u], 0, 100, 0); if (live) au.setEvo(u, v); else au.evo[u] = v } }   // (Build 69) the EFFECTS page's other dials (a save from before them: as designed)
    if (o.prog !== undefined) S.prog = [1, 2, 4, 8].includes(o.prog) ? o.prog : 1;
    S.cbars = Array.isArray(o.cbars) ? o.cbars.slice(0, 8).map(v => int(v, 1, 16, 1)) : [];   // (Build 74) up to 16 bars a chord   // (Build 54) each chord's own bars   // AUTO steps the chords every 1, 2, 4 or 8 bars
    S.auto = o.auto !== undefined ? o.auto === true : [1, 2, 4, 8].includes(o.prog);      // (saves from 2.6–2.9 kept AUTO off as prog 0)
    S.key = int(o.key, 0, 11, S.key); S.mode = int(o.mode, 0, 1, S.mode); S.progIdx = progFrom(o, S.mode); S.progSig = typeof o.progSig === 'string' ? o.progSig : '';
    { const b = progBack(o, S.key, S.mode); if (b) { S.slots = b.slots; S.orders = b.slots.map(() => []); S.progSig = JSON.stringify(b.slots); S.cbars = b.bars; S.slot = Math.min(S.slot, b.slots.length - 1) } }   // (Build 69) a removed progression comes back as its kept one
    if (o.drums !== undefined) S.drums = int(o.drums, 0, BEATS.length - 1, 0);                       // which beat plays underneath (0 = none)
    if (o.drumLv !== undefined) S.drumLv = int(o.drumLv, 0, 2, 1);                    // and how much of it: simple, layered or full
    S.swOld = o.dial79beat === 1 ? o.swOld === true : !!(live && S.drums && BEATS[S.drums].sw);   // (Build 79) a SAVE from before keeps the lean its beat had on eighths (beatOwn) until BEAT or SWING is turned
    S.swLock = o.dial78swing === 1 ? int(o.swLock, 0, BEATS.length - 1, 0) : S.drums;   // (Build 78) kept with a beat before Build 78 (no dial78swing): the arp stays on that beat's sixteenth pairs, as it sounded, until SWING is turned or another beat is picked
    S.dfx = Array.from({length: Array.isArray(o.dfx) ? Math.max(4, Math.min(8, o.dfx.length)) : 4}, (_, i) => int(Array.isArray(o.dfx) ? o.dfx[i] : 0, DRUM_MIN[i], 10, 0)); DRUM_KNOBS.forEach((n, i) => { const v = S.dfx[i] || 0; if (live) au.setDrumFx(i, v); else au.dfx[i] = v });   // the drum knobs (2.23)
    if (live) au.setTempo(S.bpm); else au.bpm = S.bpm;
}
let lastSaved = '';
function saveSettings() { try { const o = {sv: 2, st: ST, cxv: 75, dial78clock: 1, dial78swing: 1, dial79beat: 1, dial78fxdials: 1, dial78rhythm: 1}, pv = S.test || S.hear || null, own = (pv && pv.p) || null; SAVED.forEach(k => o[k] = own && PATCH.includes(k) && own[k] !== undefined ? own[k] : S[k]);   /* (Build 66 audit) during HEAR or TEST your own sound is the one kept */ o.progName = progNow(); o.dirId = R.DIRECTIONS[S.dir].id; o.patId = R.PATTERNS[S.pattern].id; o.ubaseId = R.PATTERNS[S.ubase] ? R.PATTERNS[S.ubase].id : ''; o.wets = au.wets; o.fxp = au.fxp; o.fxe = au.evo; o.evo79 = evoStamp(au.evo); o.evo81 = evo81Stamp(au.evo); if (own) { for (const k of ['progName', 'dirId', 'patId', 'ubaseId', 'wets', 'fxp', 'fxe', 'evo79', 'evo81']) if (own[k] !== undefined) o[k] = own[k]; if (pv.own !== undefined) o.ownChords = pv.own }   /* (Build 67 audit) and its direction, groove, progression and effects, which are stored by name beside the list above, and the chords tucked away in CHANGES */ const j = JSON.stringify(o); if (j !== lastSaved) { localStorage.setItem(SAVE_KEY, j); lastSaved = j } } catch (e) {} }
/* VISUAL (Build 61: the drawn handheld always stays in view unless full screen is picked, on its own page of the menu):
   THE HANDHELD or 4:3 FULL SCREEN, picked on the VISUAL page (or F on a keyboard) and kept. A controller no longer switches it. Until
   one is picked, a handheld with its own buttons and an installed app on a landscape screen start full screen (they are the handheld); everything else shows the handheld. */
const viewDefault = () => /[?&](nova|full)(&|=|$)/.test(location.search) || (/[?&]app(&|=|$)/.test(location.search) && innerWidth > innerHeight) ? 'full' : 'hand';
/* (Build 65: tilting the phone must never tilt the instrument; the view is something you select, and a phone starts on the drawn handheld)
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
  { const st = document.body.style, de = document.documentElement, iw = de.clientWidth || innerWidth || screen.width, ih = de.clientHeight || innerHeight || screen.height;   // (Build 65) the page's real size, measured — never the browser's viewport units, which an app's web view can misreport
    if (phone) { st.setProperty('--vw', (side ? ih : iw) + 'px'); st.setProperty('--vh', (side ? iw : ih) + 'px') } else { st.removeProperty('--vw'); st.removeProperty('--vh') } }
  const v = full ? 'full' : 'hand'; if (v !== toldView) { toldView = v;
    try { if (window.ArpNative && ArpNative.view) ArpNative.view(v) } catch (e) {}
    try { const h = window.webkit && webkit.messageHandlers && webkit.messageHandlers.arpView; if (h) h.postMessage(v) } catch (e) {} }
  vec.fit(); hi.fit() }
function setView(v) { S.view = v; applyView() }
addEventListener('resize', applyLayout); addEventListener('orientationchange', () => { applyLayout(); setTimeout(applyLayout, 80); setTimeout(applyLayout, 400) });   // (at once, so the page turns back with the phone's own turn; again once the phone has settled its size)
/* (Build 72) A LAUNCH WITH THE SCREEN ASLEEP: the page starts at 0 × 0 and the app's web view does not always say when it gets its size, so the view stayed fitted to nothing: a
   black title. The page's size is looked at twice a second; one that moved without a word is laid out again */
const sizeKey = () => innerWidth && innerHeight ? innerWidth + 'x' + innerHeight + '@' + (window.devicePixelRatio || 1) : '';
let seenSize = sizeKey(); setInterval(() => { const z = sizeKey(); if (z === seenSize) return; seenSize = z; if (!z) return; dispatchEvent(new Event('resize')); applyView() }, 500);
loadSettings(); applyView();
/* EVERY OPEN IS A FRESH START (Zac 12-15: "every time I open the app, aren't I supposed to start with a fresh level 1 base engine? No effects?"):
   BASS, level 1, every effect and drum knob off, no drums. What you wrote stays — the chords, the key, the tempo, your sounds and their dials —
   and the SAVES hold everything else. (Tests that reload on purpose pass ?keep.)
   (Build 67 audit) Since Build 52 a FACTORY preset is then loaded over this start (bootPreset, at the foot of the file): it brings its own engine,
   level, effects and tempo, and the chords you wrote wait in CHANGES. */
if (!/[?&]keep(&|=|$)/.test(location.search)) { S.engine = 0; S.bass = 0; S.cx = 1; S.ucx = 1; /* (Build 78) your own steps as lit, at the level the start puts COMPLEXITY on (userAt) */ for (const id in au.wets) au.wets[id] = 0; Object.assign(au.fxp, AU.FXP_DEF); for (const u in au.evo) au.evo[u] = 0; S.dfx = [0, 0, 0, 0]; au.dfx = [0, 0, 0, 0, 0, 0, 0, 0]; S.drums = 0 }   // (Build 67 audit: all eight drum knobs, as the sound engine keeps them)
if (!/[?&]keep(&|=|$)/.test(location.search)) S.lvl78 = [S.lvl78[1] === -LV78_BASS_UP ? -lvTrim(0, S.sound[0]) : 0, S.lvl78[1]];   // (Build 78) the hidden level starts with the start: on BASS, no preset of its own; a state kept before Build 78 (the BASS row's lift taken off) starts as it always did
setInterval(saveSettings, 2000); addEventListener('pagehide', saveSettings); addEventListener('pagehide', () => { if (arc.dirty) arSave() }); /* (Build 66 audit) ARCADE's scores too */ addEventListener('pagehide', e => { try { if (e.persisted) au.hush(true, true); else au.silence() } catch (x) {} });   // (closing the page: silent at once — Build 61, Zac 12-17 on the artifact: "when i close the app ... it makes a loud high buzz": a 20 ms fade never got to play before the page was gone)
/* PRESETS: USER (the slots below) | FACTORY (js: FACTORY, by name). */
/* (Build 58, Zac 12-17: "All presets should load at their saved BPM - I don't like the ranges, pick a BPM") every FACTORY preset carries ONE tempo and loads at it */
function loadFactory(i) { const f = FACTORY[i]; if (!f) return;   // chosen by hand: a KNOWN GOOD outcome, at its own tempo
  applyFactory(f); lastRecipe = i; A.log && A.log('factory', {preset: f.name, key: S.key, mode: S.mode, bpm: S.bpm}); if (!S.playing) preview(); saveSettings() }
/* SAVES (Zac 12-15): 99 slots (Build 67 audit: the count and the dials had grown) that each keep a whole sound exactly as it was when it was saved — engine, sound and its dials, groove, rate,
   gate, swing, direction, level, range, tempo, every chord and every effect level. They live in their own store, apart from the settings, and every
   value is checked again on the way back in, so a damaged slot can never break the instrument. */
const SAVES_KEY = 'arpcade.saves.v1', NSAVES = 99, SAVE_ROWS = 9, SAVE_Y = 77.5, SAVE_ROW = 10, PATCH = ['lvl78', 'chNew', 'accLock', 'swLock', 'swOld', 'chLock', 'gtLock', 'lnLock', 'octLock', 'pedal', 'rackSel', 'dfx', 'engine', 'sound', 'pattern', 'dir', 'cx', 'octs', 'bpm', 'slots', 'orders', 'slot', 'shape', 'rate', 'gate', 'swing', 'prog', 'drums', 'drumLv', 'key', 'mode', 'progIdx', 'progSig', 'auto', 'mono', 'src', 'notes', 'poly', 'chance', 'ghost', 'ghAmt', 'ghRate', 'ghost2', 'ghAmt2', 'ghRate2', 'dyn', 'drift', 'machSeed', 'line', 'presetName', 'cbars', 'level', 'evo', 'plen', 'user', 'ustep', 'ucx', 'step78', 'var78', 'one78', 'keys78', 'kb78', 'dial78sound', 'foldOld', 'resOld', 'life', 'take', 'was', 'wasD', 'wasE', 'wasW', 'bass', 'bassSnd', 'bmv', 'bln', 'bdry'];   // (2.42.2: a save keeps each sound's MONO / POLY, and the NOTES you lit) · (Build 78) not the eight punch buttons: they are yours, set on EFFECTS alone
function capture() { const o = {sv: 2, st: ST, cxv: 75, dial78clock: 1, dial78swing: 1, dial79beat: 1, dial78fxdials: 1, dial78rhythm: 1}; PATCH.forEach(k => o[k] = S[k]); o.progName = progNow(); o.dirId = R.DIRECTIONS[S.dir].id; o.patId = R.PATTERNS[S.pattern].id; o.ubaseId = R.PATTERNS[S.ubase] ? R.PATTERNS[S.ubase].id : ''; o.wets = au.wets; o.fxp = au.fxp; o.fxe = au.evo; o.evo79 = evoStamp(au.evo); o.evo81 = evo81Stamp(au.evo); if (machOn() && mst.key && mst.r) o.mach = {key: mst.key, e: mst.e, r: mst.r, h: mst.sn && mst.sn.length ? JSON.parse(mst.sn[mst.sn.length - 1][1]) : mst.h ? JSON.parse(mst.h) : mst.r}; return JSON.parse(JSON.stringify(o)) }   // (Build 60) a machine's grown loop is part of the save · (Build 72) h: that loop as it stood on its last bar line, where a load starts it · (Build 77) e: the engine the loop played on (see machState: another engine starts its own tune)
/* what a slot's card and row show, worked out once when the slot is read or written */
function patchInfo(p) { try { p = slotsFrom(p); const e = int(p.engine, 0, 2, 0), sn = int((p.sound || [])[e], 0, NSOUND.length - 1, 0), pat = R.PATTERNS.find(d => d.id === p.patId), dir = R.DIRECTIONS.find(d => d.id === p.dirId), cx = int(p.cx, 1, 8, 1);
    const back = progBack(p, int(p.key, 0, 11, 9), int(p.mode, 0, 1, 1)), chords = /* (Build 67 audit) only chords made safe are named, as LOAD will make them: a slot holding things that are not notes froze this page */ ((back || cleanChords(p.slots) || {}).slots || []).map(c => T.nameChord(c, {key: int(p.key, 0, 11, 9), mode: int(p.mode, 0, 1, 1)}).name), fx = [];
    for (const r of RACKKEYS) AU.RACKS[r].fx.forEach(f => { if (p.wets && p.wets[f.id]) fx.push(f.short) });
    const kr = int(p.key, 0, 11, 9), km = int(p.mode, 0, 1, 1), keyS = T.keyName(kr, km).split(' ')[0] + (km ? 'm' : '');
    return {e, key: keyS, engine: engLabel(e), sound: slotName(e, sn), bpm: int(p.bpm, 40, 240, 112), chords, feel: (pat ? pat.name : 'STRAIGHT') + ' · ' + (dir ? dir.name : 'UP'), level: 'CX' + cx + ' ' + R.LEVEL_NAMES[cx - 1], fx} } catch (e) { return null } }
/* (Build 76, Zac 12-24: "expand that text portfolio ... maybe add 9 new symbols, like important ones"): a name is 22 places long, and holds ! ? . , ' & * + # too */
const NAME_CH = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-!?.,'&*+#", NAME_LEN = 22, cleanName = n => String(n || '').toUpperCase().split('').filter(ch => NAME_CH.includes(ch)).join('').slice(0, NAME_LEN).trim();
const slotOf = x => { if (!x || typeof x !== 'object' || !x.patch || typeof x.patch !== 'object') return null; const info = patchInfo(x.patch) || {e: 0, key: '-', engine: '-', sound: 'SAVE', bpm: 112, chords: [], feel: '-', level: '-', fx: []};   /* (Build 81) a save whose card cannot be worked out is still a save: it used to read as EMPTY, and the next SAVE then wrote the whole list without it */
  return {patch: x.patch, info, name: cleanName(x.name) || info.sound} };
let saves = (() => { try { const a = JSON.parse(localStorage.getItem(SAVES_KEY) || 'null'); if (Array.isArray(a)) return Array.from({length: NSAVES}, (_, i) => slotOf(a[i])) } catch (e) {} return Array(NSAVES).fill(null) })();
/* (Build 81) THE LIST BEFORE THE LAST CHANGE IS KEPT: when a write would leave two or more fewer saves than the store holds (a delete takes one), the store as it was goes to arpcade.saves.kept first, so no fault of ours can ever take songs away for good */
function storeSaves() { try { const next = JSON.stringify(saves.map(x => x && {patch: x.patch, name: x.name})), had = localStorage.getItem(SAVES_KEY); try { const n = a => Array.isArray(a) ? a.filter(Boolean).length : 0; if (had && n(saves) < n(JSON.parse(had)) - 1) localStorage.setItem('arpcade.saves.kept', had) } catch (e) {} localStorage.setItem(SAVES_KEY, next); return true } catch (e) { return false } }
/* (Build 76) A PACK OF SAVES FOR THE OWNER'S OWN COPIES. The owner's app and the private preview may carry a file of saves next to the game (js/pack.js, never in this
   repo, on the website or in a store build). Each pack goes in ONCE, only into slots that are EMPTY, in its own order; nothing kept is ever replaced or moved, and a
   save deleted later stays deleted. If the slots cannot be written it leaves no trace and tries again next time. */
const PACKS_KEY = 'arpcade.packs.v1';
function packIn(P) { try { if (!OWNER || !P || typeof P.id !== 'string' || !Array.isArray(P.saves)) return 0;
  let done = JSON.parse(localStorage.getItem(PACKS_KEY) || '[]'); if (!Array.isArray(done)) done = []; if (done.includes(P.id)) return 0;
  const add = P.saves.map(slotOf).filter(Boolean), free = saves.map((x, i) => x ? -1 : i).filter(i => i >= 0); if (!add.length || add.length > free.length) return 0;
  const was = saves.slice(); let at = free.find(i => saves.slice(i, i + add.length).every(x => !x) && i + add.length <= NSAVES); /* side by side where there is room for them all */
  add.forEach((x, k) => { saves[at === undefined ? free[k] : at + k] = x });
  if (!storeSaves()) { saves = was; return 0 } localStorage.setItem(PACKS_KEY, JSON.stringify([...done, P.id])); return add.length } catch (e) { return 0 } }
packIn(window.ARP_PACK);
/* (Build 67 audit) A SAVE'S MACHINE MEMORY IS CHECKED LIKE EVERY OTHER SAVED VALUE. It is taken only if it has the shape a fresh machine of that kind, pattern
   number and bar length starts with: every field there and of the same kind, every list the same length, every entry of a list of things holding what
   they all hold (measured on the 24 machines before TUNE, every bar length, with DRIFT on, over 120 bars: a memory never changes shape as it plays; a field a fresh
   machine leaves empty can hold anything). Any other memory — a damaged store, one kept by a build whose machine held other fields — and a save made
   before its machine ever played start the machine fresh from its pattern number; unchecked, such a memory made every step fail, and a save with none
   went on with whatever the machine held at the time. */
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const memFits = (f, g) => { if (f === null) return true; if (g === null || g === undefined) return g === null && isObj(f);
  if (Array.isArray(f)) { if (!Array.isArray(g) || g.length !== f.length) return false; const os = f.filter(isObj), T = os.length ? Object.fromEntries(Object.keys(os[0]).filter(k => os.every(o => k in o && typeof o[k] === typeof os[0][k])).map(k => [k, os[0][k]])) : null;
    return g.every((x, i) => memFits(T && (isObj(f[i]) || f[i] === null) ? (x === null ? null : T) : f[i], x)) }
  if (typeof f === 'object') return isObj(g) && Object.keys(f).every(k => k in g && memFits(f[k], g[k]));
  return typeof g === typeof f && (typeof g !== 'number' || Number.isFinite(g)) };
function machFits(m) { try { const [id, sd, L] = String(m.key).split(':'), M = MM[id], f = {}; if (!M || m.key !== id + ':' + +sd + ':' + +L || !(Number.isInteger(+sd) && +sd >= 1 && +sd <= 2e9) || !(Number.isInteger(+L) && +L >= 1 && +L <= 64) || !isObj(m.r)) return false;
  M.init(f, +sd, +L); return memFits(JSON.parse(JSON.stringify(f)), m.r) } catch (e) { return false } }
function loadPatch(p) { S.octOut = null; artOpen = true; homeOn = null; try { applySettings(p, true) } catch (e) {} { const m = p && p.mach, ok = !!m && machFits(m); for (const k in mst) delete mst[k]; mst.key = ok ? m.key : ''; if (ok) { mst.r = JSON.parse(JSON.stringify(m.r)); mst.h = JSON.stringify(m.h && machFits({key: m.key, r: m.h}) ? m.h : m.r); mst.e = int(m.e, 0, 2, S.engine) /* (Build 77) the loop's engine comes back with it (a save without one: its own engine): ENGINE turned while stopped, before the save or after the load, left TUNE on the other engine's melody, the pages blank on BASS */ } } figRestart(); cxSettle(); chSettle(); if (p && p.src === undefined) S.src = 0; S.lab = -1; S.field = 0; S.octSel = 0; while (S.octSel < 2 && S.octs[S.octSel] === null) S.octSel++; { const sl = S.slot; soundSwitch(); S.slot = sl; chordBars = 0 } if (!S.playing) preview() }   // the loop exactly as it was when saved, not regrown from its pattern number   // (Build 78, his handheld: a USER load that distorted) the sound that was playing fades in 12 ms and the steps not yet heard are planned again in the new one, as a FACTORY preset, a new sound and the pickers do (soundSwitch): the old notes rang on under the new sound, at its LEVEL and into its DELAY, and slammed the limiter
/* (Build 67 audit) A on a kept slot loads it. A on an empty slot, or X on any slot, saves what is playing now; replacing a kept slot asks for
   X twice. Y plays or stops (on FACTORY, and on a kept slot since Build 78: hears the preset). */
const FAC_ROWS = OWNER ? 8 : 9;   // (Build 69) nine rows when the owner's RATE bar is not there   // (Build 65, Zac 12-18: the rating bar "looks crammed. Put it under the synth box") FACTORY shows eight rows; its RATE bar takes the ninth's place, level with ENGINE's
function facView() { S.facTop = clamp(clamp(S.facTop || 0, S.facSel - FAC_ROWS + 1, S.facSel), 0, Math.max(0, FACTORY.length - FAC_ROWS)) }
function saveView() { S.saveTop = clamp(clamp(S.saveTop || 0, S.saveSel - SAVE_ROWS + 1, S.saveSel), 0, NSAVES - SAVE_ROWS) }   // the selected slot always in the nine rows shown
/* HEAR IS A PREVIEW (Build 66, Zac 12-18: "Is hear effectively the same thing as load in the presets page? ... If you're hearing something and then
   you leave the menu, does it change?"): Y plays a FACTORY preset to try it — as many as you like — and A LOAD keeps the one you want. Leave PRESETS
   without A and your own sound comes back exactly as it was, playing or not (Build 78: also after Y STOP on the preset heard). Saving what you hear into a USER slot keeps it too. */
function hearDone() { const h = S.hear; if (!h) return; S.hear = null; loadPatch(h.p); S.presetName = h.name; lastRecipe = h.last; if (h.own !== undefined) S.ownChords = h.own; /* (Build 67 audit) the chords tucked away in CHANGES come back too: hearing a preset had replaced them */ if (h.ul !== undefined) S.userLoaded = h.ul; /* (Build 78) and the USER slot you had loaded, if any */ if (!h.playing && S.playing) play(false); else if (h.playing && !S.playing) { play(true, true); figRestart() } /* (Build 78) a resume: your chord, your figure from its beginning on the next bar line, as when HEAR ends while playing · (Build 78, Zac 12-25: "Start your music again") playing if it was playing, whatever was done with HEAR: Y STOP on the preset heard left it stopped */ }   // (lastRecipe too: the preset only heard is not the one you are on, so A can never SAVE your own sound over it)
/* (Build 78, Zac 12-25: "Accept it, with a short notice") what was kept before Build 75 and cannot sound as it did (S.cxLost, see cxSettle) says so as it loads: a USER save,
   and a FACTORY row or a TEST that carries your edit from then (an edit from Build 75 on holds cxv). A row as written never does: it sounds as it always has since */
const CX_LOST = 'MADE ON AN OLDER BUILD: COMPLEXITY MOVED', cxSay = old => { if (old && S.cxLost) toast(CX_LOST, 3) };
const edOld = (f, o) => !!f && !!o && !(f.cxv >= 75) && facNorm(f) !== facNorm(o), facOld = i => edOld(FACTORY[i], FAC_ORIG[i]);
function hearWatch() { if (S.hear && !(S.screen === 'menu' && S.mlv >= 1 && MENU[S.menuIdx] && MENU[S.menuIdx].k === 'SAVES')) hearDone() }
function saveAct(k) { const i = S.saveSel, has = !!saves[i], t = nowS(), say = text => { S.saveMsg = text; S.saveMsgUntil = t + 1.8 };
  if (k === 'y') { if (S.bank && !S.recipe && !(lastRecipe === S.facSel && S.playing)) { if (!S.hear) testAside(); if (!S.hear) S.hear = {p: capture(), name: S.presetName, playing: S.playing, last: lastRecipe, own: S.ownChords, ul: S.userLoaded}; loadFactory(S.facSel); say('HEAR'); cxSay(facOld(S.facSel)); if (!S.playing) play(true); return }   // (Build 78, the clock law, Zac 12-25: "yes, the running grid") playing, the preset heard comes in on the running grid, as A LOAD does (Y started the music again from bar 1 wherever the beat was)
    if (!S.bank && has && !(S.userLoaded === i && S.playing)) { if (!S.hear) testAside(); if (!S.hear) S.hear = {p: capture(), name: S.presetName, playing: S.playing, last: lastRecipe, own: S.ownChords, ul: S.userLoaded}; lastRecipe = -1; loadPatch(saves[i].patch); S.presetName = saves[i].name; S.userLoaded = i; say('HEAR'); cxSay(true); if (!S.playing) play(true); return }   // (Build 78, Zac 12-25: "Yes, Y HEARs USER presets too") as on FACTORY: B brings your own sound back, A keeps the slot
    play(!S.playing); return }   // (Build 63, Zac 12-17: "X recipe and Y is play ... I like Y as mute or play") (Build 65, Zac 12-18: "Y to hear is not an option in my factory presets. I would like that") — on FACTORY, Y plays the preset you are on; Y again stops it
  if (S.bank && k === 'a' && facChanged()) { if (t > (S.facSaveUntil || 0)) { S.facSaveUntil = t + 2.5; say('A AGAIN TO SAVE'); return } S.facSaveUntil = 0; say(facSave(S.facSel) ? 'SAVED' : 'COULD NOT SAVE'); return }   // (Build 66, developer) A twice writes your changes over this FACTORY preset
  if (S.bank) { if (k === 'a') { S.undo = S.hear ? S.hear.p : capture(); testDrop(); S.hear = null; loadFactory(S.facSel); say('LOADED'); cxSay(facOld(S.facSel)) } else if (k === 'x') { S.recipe = true; S.recSel = 0 } return }   // X: OPEN RECIPE   // FACTORY: A loads it; nothing here can be written over
  if (has && t <= S.replaceUntil && S.slotAsk === i && (k === 'x' || k === 'a')) { S.replaceUntil = 0; S.slotAsk = -1; if (k === 'a') { startNaming(i); S.naming.rename = true; return }   /* (Build 78, Zac 12-25: "Delete with hold X; rename freely") X held asked: A renames the slot (its sound stays as it was), X again deletes it */
    const was = saves[i]; saves[i] = null; if (storeSaves()) { if (S.userLoaded === i) S.userLoaded = -1; if (S.hear && S.hear.ul === i) S.hear.ul = -1; say('DELETED') } else { saves[i] = was; say('COULD NOT SAVE') } return }
  if (k === 'a' && has) { S.undo = S.hear ? S.hear.p : capture(); testDrop(); S.hear = null; lastRecipe = -1; loadPatch(saves[i].patch); S.presetName = saves[i].name; S.replaceUntil = 0; S.userLoaded = i; say('LOADED'); cxSay(true); return }
  if (has && t > S.replaceUntil) { S.replaceUntil = t + 2.5; S.saveMsgUntil = 0; S.slotAsk = -1; return }   // (Build 77) the question takes the place of a SAVED or LOADED still showing (it stayed hidden behind it, and X looked like a save)
  const was = saves[i]; saves[i] = slotOf({patch: capture(), name: was && was.name}); S.replaceUntil = 0; S.hear = null;   // saving what you hear keeps it
  if (saves[i] && storeSaves()) { S.presetName = saves[i].name; const same = S.userLoaded === i && !!was; S.userLoaded = i; say('SAVED'); if (!same) startNaming(i) } else { saves[i] = was; say('COULD NOT SAVE') } }
/* NAMING A SAVE (Zac 12-15: "when you click a slot to save you should be able to name it"). Arcade high-score style, so it works on a handheld
   with no keyboard: ▲▼ the letter, ◀▶ the place, X deletes, A done, B keeps the name it had. A keyboard can simply type. The sound is already saved
   before the name is asked for, so nothing is ever lost by leaving it. */
function startNaming(i) { const nm = (saves[i] && saves[i].name || '').padEnd(NAME_LEN, ' ').slice(0, NAME_LEN).split(''); S.naming = {slot: i, ch: nm, pos: Math.max(0, Math.min(NAME_LEN - 1, (saves[i] && saves[i].name || '').length)), was: saves[i] && saves[i].name, ch0: nm.join('')} }   // ch0: the letters as they were put up (Build 67 audit)
function nameDone(keep) { const N = S.naming; if (!N) return; if (keep && saves[N.slot] && N.ch.join('') !== N.ch0) { /* (Build 67 audit) letters left as they were shown keep the name the slot has: a sound's name longer than the ten places was being cut to them */ const nm = cleanName(N.ch.join('')), old = saves[N.slot].name; if (nm) { saves[N.slot].name = nm; if (storeSaves()) { if (!N.rename || S.userLoaded === N.slot) S.presetName = nm /* (Build 78) a slot renamed is not the sound you have, unless it is the one you loaded */ } else { saves[N.slot].name = old; S.saveMsg = 'COULD NOT SAVE'; S.saveMsgUntil = nowS() + 1.8 } /* (Build 77) a name the store refused is not shown as kept, and the page says so, as a save does */ } } S.naming = null }
function nameKey(k, rep) { const N = S.naming, i = NAME_CH.indexOf(N.ch[N.pos]);
  if (k === 'up' || k === 'down') N.ch[N.pos] = NAME_CH[(Math.max(0, i) + (k === 'up' ? 1 : -1) + NAME_CH.length) % NAME_CH.length];
  else if (k === 'left' || k === 'right') N.pos = Math.max(0, Math.min(NAME_LEN - 1, N.pos + (k === 'right' ? 1 : -1)));   // (Build 77) held, ◀▶ repeat as ▲▼ do: a name is 22 places long now
  else if (k === 'x') { N.pos = Math.max(0, N.pos - (N.ch[N.pos] === ' ' ? 1 : 0)); N.ch[N.pos] = ' ' }   // X DELETES (Zac 12-16: "so i dont have to scroll through every letter and number to find the blank"): this letter, then on each further press the one before it (Build 67 audit: a held X deletes once — only the arrows repeat)
  else if ((k === 'a' || k === 'start') && !rep) nameDone(true); else if (k === 'b' && !rep) nameDone(false) }
addEventListener('keydown', e => { const N = S.naming; if (!N || e.metaKey || e.ctrlKey || e.altKey || (e.repeat && e.key !== 'Backspace')) return; /* (Build 67 audit) a key still held from the press that saved must not type itself, and a held Enter must not close the name at once; a held Backspace still wipes */ const ch = e.key.length === 1 ? e.key.toUpperCase() : '';   // a keyboard just types
  if (ch && NAME_CH.includes(ch)) { N.ch[N.pos] = ch; N.pos = Math.min(NAME_LEN - 1, N.pos + 1) } else if (e.key === 'Backspace') { N.pos = Math.max(0, N.pos - (N.ch[N.pos] === ' ' ? 1 : 0)); N.ch[N.pos] = ' ' }
  else if (e.key === 'Enter') nameDone(true); else if (e.key === 'Escape') nameDone(false); else return;
  e.preventDefault(); e.stopImmediatePropagation() }, true);
/* leaving the page pauses the music; coming back picks it up where it was */
let hiddenWasPlaying = false;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (arc.on && !arc.settings) arSettings(true); arDuck(false); releaseAll(); joinGrid = joinGrid || gridOnWall(); if (S.playing) stepHeard(); /* (Build 78, the clock law) the bar line it was on, kept on the wall, and the sequencer back to the first step not heard: coming back, the music goes on from there on that grid (it started again from bar 1, wherever it woke) */ hiddenWasPlaying = hiddenWasPlaying || S.playing; S.playing = false; au.cutSynth(); au.cutDrums(); guard.c = 0; /* (Build 67 audit) what was planned is taken back: it used to sound on the return, before the bar began again */ au.hush(true, true); const ac0 = au.ac; if (ac0) setTimeout(() => { if (document.hidden) ac0.suspend() }, 24) }   // (Build 65, Zac 12-18: "closing the app still ends with a big square tone buzz": the phone froze the sound before the 20 ms fade and the 60 ms wait were through, and its last slice kept looping — now silent in 4 ms, stopped at 24)   // (Build 59, Zac 12-17: "when I close the artifact, sometimes there's a ding, little buzz") fade to silence, then suspend   // (a second hide before the first return has finished must not forget that the music was playing)
  else comeBack();
});
/* (Build 73) COMING BACK IN SILENCE (Zac 12-22: "i just plugged in my [handheld] and it emmediately did some big crunchy glitch sounds"). The cable woke his handheld with the music on, and
   the music started again in the very second the device was busiest: its sound system ran at 0.62 of real time. So the sound stays shut after a wake until its clock has kept time with
   the wall three looks running (about a third of a second when all is well, three seconds at most), and only then does the music begin again, on a bar line. When the app says
   it was a CABLE that woke the device (ARP.native.back('cable')), the music stays stopped: a charger is not a play button */
let waking = null, wakeNo = 0, cableAt = -1e9;
function comeBack() { const ac = au.ac; if (!ac) return; const id = ++wakeNo; waking = ac;
  const mine = () => id === wakeNo && au.ac === ac, over = () => { if (id === wakeNo) waking = null };
  ac.resume().then(() => { let w0 = 0, c0 = 0, ok = 0, bad = 0; const from = performance.now(), room = .012 + 1.2 * (ac.baseLatency || .01);   // (the clock moves on a buffer at a time)
    const look = () => { if (!mine() || document.hidden) return over();   // (Build 67 audit) hidden again before the sound was back: nothing is switched on behind the page
      const w = performance.now() / 1000, c = ac.currentTime; if (w0) { if (Math.abs((c - c0) - (w - w0)) < room && c > c0) ok++; else { ok = 0; bad++ } } w0 = w; c0 = c;
      if (ok < 3 && performance.now() - from < 3000) return void setTimeout(look, 90);
      over(); guard.c = 0; if (bad) A.log('woke', {ms: Math.round(performance.now() - from), late: bad}); au.hush(false); const cable = performance.now() - cableAt < 6000; if (hiddenWasPlaying) { hiddenWasPlaying = false; if (cable) { joinGrid = null; if (typeof toast === 'function') toast('PAUSED') } else play(true, true) } };
    look() }).catch(over) }
const unhush = () => { if (!document.hidden && waking !== au.ac) au.hush(false) };   // (never while a wake is still listening to its clock)
const nowS = () => performance.now() / 1000;
/* ───────── the intro: Zac's 81/81 sounds, the Big Bang drawn to them (see scenes.js Boot) ───────── */
const INTRO = {erupt: .2, bang: 2.6, title: 4.8};   // straight into the inhale, then the bang
S.boot = {phase: /[?&]skipintro/.test(location.search) ? 'title' : 'wait', t0: 0, wall0: 0, waitT0: performance.now() / 1000, handles: []};
function bootTime() {
  if (S.boot.phase === 'wait' || S.boot.phase === 'loading') return nowS() - S.boot.waitT0;
  /* (Build 67 audit) the film rides the launch sound's own clock. If that clock is paused while the sound is still to come (the phone took the sound away),
     the film waits with it — it used to run on by the wall clock, reach the title, and let the bang land later, inside the game. After five seconds on
     screen with the sound still away the launch sound is let go and the film carries on from where it stood, silent */
  const B = S.boot, run = !!au.ac && au.ac.state === 'running', h0 = B.handles && B.handles[0];
  if (au.ac && B.t0 && !run && h0 && au.heard() - B.t0 < h0.src.buffer.duration) { const n = nowS(); B.stall = (B.stall || 0) + Math.min(.1, Math.max(0, n - (B.stallT || n))); B.stallT = n;
    if (B.stall < 5) return au.heard() - B.t0;
    B.wall0 = n - (au.heard() - B.t0); B.t0 = 0; B.handles = []; au.fadeSfx(h0, .05) }
  else B.stallT = 0;
  return run && B.t0 ? au.heard() - B.t0 : nowS() - B.wall0;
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
    const T0 = au.now() + .06; S.boot.t0 = au.ready() ? T0 : 0; S.boot.stall = 0; S.boot.wall0 = nowS() + .06;   // (Build 67 audit) a launch forced without sound stays on the wall clock: when the sound woke later the film used to jump back to its start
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
/* (Build 79, Zac 12-26, of the pianos, the sitar and the guitar: "needs reverb cooked in to any preset or engine synth") THE ROOM A SOUND COMES WITH: a LAB sound may name its effects (fx: [[id, level]]).
   Picked by hand it turns up those that are at 0, on their own dials, yours to change or save; the next sound picked takes back what was left as it came */
let homeOn = null; function homeFx() { if (homeOn) for (const id in homeOn) if (au.wets[id] === homeOn[id]) au.setWet(id, 0); homeOn = null; const L = slotLab(S.engine, S.sound[S.engine]); if (L && L.fx) { homeOn = {}; for (const [id, v] of L.fx) if (!au.wets[id]) { au.setWet(id, v); homeOn[id] = v } } }
function nextEngine() { S.lab = -1; S.engine = (S.engine + 1) % 3; loadRange(); soundSwitch(); homeFx(); glitch(.7); if (!S.playing) preview() }   // (no pop-up: the corner already says it — Zac 12-15 "NO REDUNDANCY")
/* THE RANDOMIZER (Zac 12-15: "anything with that extra middle button, that's a randomizer ... a chord progression, a sound, it shapes it, some
   sprinkling of effects ... measured, calculated" · then: "should change BPMs too. all the ones I randomized did sound bad. we gotta make that
   way better"). It no longer throws dice at every setting separately — that is what sounded bad. It rolls a RECIPE: a whole idea built
   by hand around the music Zac named (deep minimal, drum and bass, Fred again.. house, ambient), where the tempo, the sound, the progressions,
   the complexity, the direction, the groove and the two effects were chosen to go together. Within a recipe only small things vary (a few
   BPM, one of two sounds, one of three progressions, the effect levels a little), so every roll is a finished idea and no two are the same.
   Every sound plays as designed (its dials at home). It never changes the key, the keyboards or the drums.
   (Build 67 audit) These recipes are no longer dealt: since Build 56 the randomizer deals THE FACTORY below. The list is kept for the listening tests. */
const RECIPES = [
  {name: 'DEEP MINIMAL',  bpm: [120, 124], eng: 0, snd: [8, 4], cx: [2, 3], dir: ['up', 'updown'], pat: ['straight', 'sync'], maj: ['Imaj7 IVmaj7', 'ROYAL ROAD'], min: ['DORIAN VAMP', 'ANDALUSIAN'], fx: [['djf', -25, -15], ['delay', 15, 20]]},
  {name: 'DRUM AND BASS', bpm: [172, 174], eng: 0, snd: [2, 3], rate: 0, cx: [2, 3], dir: ['up', 'down', 'updown'], pat: ['straight', 'sync'], maj: ['I V vi IV', 'Imaj7 IVmaj7'], min: ['DORIAN VAMP', 'i VI III VII', 'AEOLIAN CADENCE'], fx: [['verb', 10, 15]]},
  {name: 'NIGHT DRIVE',   bpm: [128, 132], eng: 1, snd: [0, 3], cx: [2, 3], dir: ['updown', 'converge'], pat: ['straight'], maj: ['I V vi IV', 'ROYAL ROAD'], min: ['i VI III VII', 'AEOLIAN CADENCE'], fx: [['verb', 25, 35], ['delay', 15, 25]]},
  {name: 'HAZE',          bpm: [72, 84], eng: 1, snd: [6, 3, 0], cx: [2, 2], dir: ['updown', 'up'], pat: ['straight'], maj: ['Imaj7 IVmaj7', 'ROYAL ROAD'], min: ['DORIAN VAMP', 'ANDALUSIAN'], fx: [['verb', 35, 40], ['djf', -20, -10]]},
  {name: 'GARAGE',        bpm: [130, 134], eng: 2, snd: [1, 5], cx: [3, 3], dir: ['up', 'pinky'], pat: ['swing'], maj: ['ROYAL ROAD', 'ii V I'], min: ['DORIAN VAMP', 'ii V i'], fx: [['delay', 20, 30]]},
  {name: 'FUTURE GARAGE', bpm: [134, 140], eng: 2, snd: [2], cx: [2, 3], dir: ['updown', 'up'], pat: ['swing', 'sync'], maj: ['Imaj7 IVmaj7', 'I V vi IV'], min: ['DORIAN VAMP', 'ANDALUSIAN'], fx: [['verb', 25, 35], ['delay', 15, 20]]},   // (2.29: was TRANCE — Zac: no EDM)
  {name: 'CITY POP',      bpm: [100, 108], eng: 2, snd: [1, 4], cx: [3, 4], dir: ['up', 'thumb'], pat: ['straight', 'dotted'], maj: ['ROYAL ROAD', 'DOO-WOP', 'ii V I'], min: ['ii V i', 'DORIAN VAMP'], fx: [['ping', 15, 25], ['phase', 10, 15]]},
  {name: 'HALF TIME',     bpm: [140, 140], eng: 0, snd: [2, 3], rate: 0, cx: [2, 3], dir: ['up', 'updown'], pat: ['dotted', 'straight'], maj: ['I IV V IV', 'I V vi IV'], min: ['ANDALUSIAN', 'i iv v i'], fx: [['delay', 15, 20], ['djf', -25, -15]]},
  {name: 'LO FI',         bpm: [82, 90], eng: 1, snd: [7, 4, 1], cx: [2, 3], dir: ['up', 'updown'], pat: ['swing'], maj: ['ii V I', 'Imaj7 IVmaj7'], min: ['DORIAN VAMP'], fx: [['djf', -30, -20], ['verb', 20, 25]]},
  {name: 'SYNTHWAVE',     bpm: [104, 112], eng: 2, snd: [0, 3], cx: [3, 4], dir: ['up', 'updown'], pat: ['straight'], maj: ['ROYAL ROAD', 'I V vi IV'], min: ['i VI III VII', 'ANDALUSIAN'], fx: [['ping', 15, 20], ['verb', 15, 20]]},
  // 2.21: three more, built around the new sounds
  {name: 'DEEP HOUSE',    bpm: [118, 124], eng: 1, snd: [5], cx: [2, 3], dir: ['up', 'updown'], pat: ['straight', 'sync'], maj: ['Imaj7 IVmaj7', 'ROYAL ROAD'], min: ['DORIAN VAMP'], fx: [['djf', -25, -15], ['delay', 15, 20]]},
  {name: 'FUNK',          bpm: [98, 112], eng: 0, snd: [5, 1], cx: [3, 4], dir: ['up', 'pinky'], pat: ['swing', 'sync'], maj: ['ii V I', 'DOO-WOP'], min: ['DORIAN VAMP', 'ii V i'], fx: [['phase', 10, 15]]},
  {name: 'PIANO HOUSE',   bpm: [122, 128], eng: 2, snd: [5], cx: [2, 3], dir: ['up', 'updown'], pat: ['straight', 'sync'], maj: ['I V vi IV', 'ROYAL ROAD'], min: ['i VI III VII'], fx: [['verb', 15, 25], ['delay', 10, 20]]},
  // 2.26: built around the nine-sound engines (Zac's loves: neo-soul, James Blake, Bon Iver, Dntel, The Postal Service, desert house)
  {name: 'NEO SOUL',      bpm: [84, 96], eng: 1, snd: [4], cx: [2, 3], dir: ['up', 'thumb'], pat: ['swing'], maj: ['ii V I', 'Imaj7 IVmaj7'], min: ['DORIAN VAMP', 'ii V i'], fx: [['phase', 10, 15], ['verb', 15, 20]]},
  {name: 'SOUL LEAD',     bpm: [86, 100], eng: 2, snd: [8], cx: [2, 3], dir: ['up', 'updown'], pat: ['swing', 'dotted'], maj: ['ii V I', 'DOO-WOP'], min: ['DORIAN VAMP', 'ii V i'], fx: [['verb', 20, 25], ['delay', 10, 15]]},
  {name: 'SOUL BASS',     bpm: [88, 100], eng: 0, snd: [8], cx: [2, 3], dir: ['up', 'pinky'], pat: ['swing'], maj: ['ii V I'], min: ['DORIAN VAMP', 'ii V i'], fx: [['phase', 8, 12], ['verb', 10, 15]]},
  {name: 'PLAYA',         bpm: [118, 124], eng: 0, snd: [7, 6], cx: [2, 3], dir: ['up', 'updown'], pat: ['straight', 'sync'], maj: ['Imaj7 IVmaj7', 'I V vi IV'], min: ['DORIAN VAMP', 'ANDALUSIAN', 'AEOLIAN CADENCE'], fx: [['delay', 15, 20], ['verb', 10, 15]]},
  {name: 'FOLKTRONICA',   bpm: [100, 112], eng: 1, snd: [8, 7], cx: [3, 4], dir: ['up', 'updown'], pat: ['straight'], maj: ['I V vi IV'], min: ['ANDALUSIAN', 'i iv v i'], fx: [['ping', 15, 20], ['verb', 15, 20]]},
  {name: 'FALSETTO',      bpm: [70, 84], eng: 2, snd: [6, 7], cx: [2, 2], dir: ['updown', 'up'], pat: ['straight'], maj: ['Imaj7 IVmaj7', 'I V vi IV'], min: ['DORIAN VAMP', 'ANDALUSIAN'], fx: [['verb', 30, 40], ['delay', 15, 20]]},
];
let lastRecipe = -1;
// force: a recipe's index (tests and the listening pass render every style on purpose)
/* THE FACTORY (Build 56, Zac 12-16: "randomizer should only take us to SUPER SOPHISTICATED CUSTOM stuff. no slop. every random roll and every
   factory preset needs to be a seriously calculated and deliberate researched arpeggiator"): 39 presets (12-22: 13 an engine, the best rated of them all), every one built on a named
   technique (its `why`) and checked note by note in a dry run — no ranges, no dice: the same preset always sounds the same. The randomizer (the middle
   button, the Nova's M1 / M2) and every boot deal only these: each at its own tempo, never the one you are on, in its own key; the drums go off (Build 67 audit: both rules had changed since this was written). */
const FACTORY = [
  // ───────── BASS (engine 0) ─────────
  {name: 'COPPER COIL', tech: 'SLIDE + ACCENT', why: "Classic acid-bass practice: a 16-step root/octave/fifth line whose accents open the filter and whose slides tie into the next note, normal notes held 7/12 of a step, on a shuffled broken-beat skeleton, one step re-rolled now and then like a pattern tweaked as it plays.",
    bpm: 125, key: 9, mode: 1, eng: 0, snd: 8, shape: [4, 7, 5, 4], mono: true, octs: [0], dir: 'acid', drift: 1, seed: 8, cx: 5, pat: 'broken', rate: 1, gate: 3, swing: 0, maj: 'I IV V IV', min: 'i iv v i', plen: 4, evo: 3, poly: 0, chance: 0, ghost: 0, lv: -1, fx: [['djf', -30], ['delay', 15]]},
  {name: 'LOCKED ORBIT', tech: '12 OVER 16 LOOP', why: "The old Berlin-school players ran sequencers of different lengths against each other. Here a sixteen-step figure on the low chord tones and a twelve-step one an octave up take turns (a hocket), lining up again only every 48 steps, three bars of orbit before the loop closes. DRIFT 1 slips the short one a step now and then.",
    bpm: 128, key: 9, mode: 1, eng: 0, snd: 7, shape: [5, 5, 5, 5], mono: true, octs: [-1, 0], dir: 'interlock', drift: 1, seed: 12, cx: 3, pat: 'straight', rate: 1, gate: 4, swing: 0, maj: 'CANON', min: 'i VI III VII', plen: 8, evo: 1, poly: 0, chance: 0, ghost: 0, lv: -1, fx: [['flang', 10]]},
  {name: 'LOW TIDE DUB', tech: 'DUB SUB + ECHO', why: "Kingston dub sub-bass: a root–fifth–third riff on the 3-3-2 dotted placement that leaves half the bar empty, a pure sine with a hint of its octave, and a tape echo that darkens every repeat, as on 1970s dub records where the space is the instrument.",
    bpm: 72, key: 9, mode: 1, eng: 0, snd: 4, shape: [6, 4, 5, 6], mono: true, octs: [0], dir: 'converge', drift: 0, seed: 1, cx: 2, pat: 'dotted', rate: 1, gate: 6, swing: 0, maj: 'I IV V IV', min: 'ANDALUSIAN', plen: 4, evo: 1, poly: 0, chance: 0, ghost: 0, lv: -1, fx: [['delay', 28]]},
  {name: 'GLITTER ENGINE', tech: 'RUBBER PLUCK', why: "House octave bass at 126: the root on the same seven places every bar with one octave jump, as disco and house bass lines have done since the 1970s. Only the last note of the fourth bar moves, to the flat seventh that leads back home. The chords do the rest, with AUTO.",
    bpm: 126, key: 9, mode: 1, eng: 0, snd: 'L152', shape: [5, 5, 5, 5], mono: true, octs: [0], dir: 'tune', drift: 0, cx: 4, cxv: 75, pat: 'straight', rate: 1, gate: 5, swing: 0, maj: 'I V vi IV', min: 'ANDALUSIAN', plen: 1, evo: 0, poly: 0, chance: 0, ghost: 0, line: '0.~0.1.9 3.~0.1.8 6.~0.1.8 8.~0.1.7 10.~0.1.9 11.~12.1.7 14.~0.1.8|0.~0.1.9 3.~0.1.8 6.~0.1.8 8.~0.1.7 10.~0.1.9 11.~12.1.7 14.~0.1.8|0.~0.1.9 3.~0.1.8 6.~0.1.8 8.~0.1.7 10.~0.1.9 11.~12.1.7 14.~0.1.8|0.~0.1.9 3.~0.1.8 6.~0.1.8 8.~0.1.7 10.~0.1.9 11.~12.1.7 14.~-2.1.8', lv: 2, fx: [['verb', 8]]},
  {name: 'COLD MAGMA', tech: 'MODULAR PULSE', why: "A modular bass at 126: eight notes a bar, each with its own echo right behind it, so the line runs in sixteenths. The root never moves; the last notes of each bar do.",
    bpm: 126, key: 9, mode: 1, eng: 0, snd: 'L175', shape: [10, 8, 5, 5], mono: true, octs: [0], dir: 'tune', drift: 1, cx: 8, cxv: 75, pat: 'straight', rate: 1, gate: 6, swing: 0, maj: 'I V vi IV', min: 'DORIAN VAMP', plen: 1, evo: 0, poly: 0, chance: 0, ghost: 0, line: '0.~0.1.9 1.~0.1.4 2.~0.1.8 3.~0.1.4 4.~12.1.8 5.~12.1.4 6.~0.1.8 7.~0.1.4 8.~7.1.9 9.~7.1.4 10.~0.1.8 11.~0.1.4 12.~10.1.8 13.~10.1.4 14.~7.1.8 15.~7.1.4|0.~0.1.9 1.~0.1.4 2.~0.1.8 3.~0.1.4 4.~12.1.8 5.~12.1.4 6.~0.1.8 7.~0.1.4 8.~7.1.9 9.~7.1.4 10.~0.1.8 11.~0.1.4 12.~3.1.8 13.~3.1.4 14.~5.1.8 15.~5.1.4|0.~0.1.9 1.~0.1.4 2.~0.1.8 3.~0.1.4 4.~12.1.8 5.~12.1.4 6.~0.1.8 7.~0.1.4 8.~7.1.9 9.~7.1.4 10.~0.1.8 11.~0.1.4 12.~10.1.8 13.~10.1.4 14.~7.1.8 15.~7.1.4|0.~0.1.9 1.~0.1.4 2.~0.1.8 3.~0.1.4 4.~12.1.8 5.~12.1.4 6.~0.1.8 7.~0.1.4 8.~10.1.9 9.~10.1.4 10.~0.1.8 11.~0.1.4 12.~7.1.8 13.~7.1.4 14.~3.1.8 15.~3.1.4|0.~0.1.9 1.~0.1.4 2.~0.1.8 3.~0.1.4 4.~12.1.8 5.~12.1.4 6.~0.1.8 7.~0.1.4 8.~7.1.9 9.~7.1.4 10.~0.1.8 11.~0.1.4 12.~10.1.8 13.~10.1.4 14.~7.1.8 15.~7.1.4|0.~0.1.9 1.~0.1.4 2.~0.1.8 3.~0.1.4 4.~12.1.8 5.~12.1.4 6.~0.1.8 7.~0.1.4 8.~7.1.9 9.~7.1.4 10.~0.1.8 11.~0.1.4 12.~3.1.8 13.~3.1.4 14.~5.1.8 15.~5.1.4|0.~0.1.9 1.~0.1.4 2.~0.1.8 3.~0.1.4 4.~12.1.8 5.~12.1.4 6.~0.1.8 7.~0.1.4 8.~7.1.9 9.~7.1.4 10.~0.1.8 11.~0.1.4 12.~10.1.8 13.~10.1.4 14.~7.1.8 15.~7.1.4|0.~0.1.9 1.~0.1.4 2.~0.1.8 3.~0.1.4 4.~12.1.8 5.~12.1.4 6.~10.1.8 7.~10.1.4 8.~7.1.9 9.~7.1.4 10.~5.1.8 11.~5.1.4 12.~3.1.8 13.~3.1.4 14.~-2.1.8 15.~-2.1.4', dyn: 8, lv: -3, fx: [['phase', 15]]},
  {name: 'MIDNIGHT SEQUENCE', tech: 'ROLLING SEQUENCE', why: "Eight steady notes climb and fall like a hill, the same shape over every chord. The fourth bar slows to two long ones before it starts again.",
    bpm: 104, key: 2, mode: 1, eng: 0, snd: 2, shape: [4, 7, 5, 5], mono: true, octs: [0], dir: 'tune', drift: 1, seed: 20, cx: 3, pat: 'straight', rate: 1, gate: 5, swing: 0, maj: 'I IV V IV', min: 'i VI III VII', plen: 1, evo: 0, poly: 0, chance: 0, ghost: 0, lv: 0, fx: [['delay', 12], ['verb', 14], ['djf', -10]]},
  {name: 'LOW CLOUD', tech: 'SLOW 808 HOOK', why: "A slow 808 hook at 74: the root held long, two quick notes that jump the octave, then a fall. Every note at full weight, and the last bar left to ring.",
    bpm: 74, key: 5, mode: 1, eng: 0, snd: 'L190', shape: [5, 5, 5, 5], mono: true, octs: [0], dir: 'tune', drift: 1, cx: 2, cxv: 75, pat: 'straight', rate: 1, gate: 9, swing: 0, maj: 'Imaj7 IVmaj7', min: 'i VI III VII', plen: 1, evo: 0, poly: 0, chance: 0, ghost: 0, dyn: 0, line: '0.~0.7.9 10.~0.1.8 11.~12.1.8 12.~10.4.8|0.~3.7.9 11.~-2.1.8 12.~-5.4.9|0.~0.7.9 10.~0.1.8 11.~12.1.8 12.~10.4.8|0.~-4.7.9 10.~-2.1.8 12.~0.4.8|0.~0.7.9 10.~0.1.8 11.~15.1.8 12.~12.4.8|0.~3.7.9 11.~-2.1.8 12.~-5.4.9|0.~0.5.9 6.~12.1.8 7.~10.1.8 8.~7.7.8|0.~-2.13.9', lv: 0, fx: [['dist', 6], ['verb', 10]]},
  {name: 'THIRTEEN STEPS', tech: '13 AGAINST 16', why: "One phrase of thirteen sixteenths against the bar's sixteen: it starts in a new place every time round, and meets the downbeat again after thirteen bars.",
    bpm: 122, key: 8, mode: 1, eng: 0, snd: 7, shape: [5, 7, 5, 6], mono: true, octs: [0], dir: 'tune', drift: 1, cx: 5, cxv: 75, pat: 'straight', rate: 1, gate: 5, swing: 0, maj: 'ii V I', min: 'i iv v i', plen: 1, evo: 0, poly: 0, chance: 0, ghost: 0, line: '0.1.1.9 2.1.1.4 3.1.1.6 5.8.1.8 7.1.1.4 9.7.1.4 10.1.1.5 12.-7.1.6 13.1.1.9 15.1.1.4|0.1.1.6 2.8.1.8 4.1.1.4 6.7.1.4 7.1.1.5 9.-7.1.6 10.1.1.9 12.1.1.4 13.1.1.6 15.8.1.8|1.1.1.4 3.7.1.4 4.1.1.5 6.-7.1.6 7.1.1.9 9.1.1.4 10.1.1.6 12.10.1.8 14.1.1.4|0.7.1.4 1.1.1.5 3.-7.1.6 4.1.1.9 6.1.1.4 7.1.1.6 9.8.1.8 11.1.1.4 13.7.1.4 14.1.1.5|0.-7.1.6 1.1.1.9 3.1.1.4 4.1.1.6 6.8.1.8 8.1.1.4 10.7.1.4 11.1.1.5 13.-7.1.6 14.1.1.9|0.1.1.4 1.1.1.6 3.8.1.8 5.1.1.4 7.7.1.4 8.1.1.5 10.-7.1.6 11.1.1.9 13.1.1.4 14.1.1.6|0.10.1.8 2.1.1.4 4.7.1.4 5.1.1.5 7.-7.1.6 8.1.1.9 10.1.1.4 11.1.1.6 13.8.1.8 15.1.1.4|1.7.1.4 2.1.1.5 4.-7.1.6 5.1.1.9 7.1.1.4 8.1.1.6 10.8.1.8 12.1.1.4 14.7.1.4 15.1.1.5|1.-7.1.6 2.1.1.9 4.1.1.4 5.1.1.6 7.8.1.8 9.1.1.4 11.7.1.4 12.1.1.5 14.-7.1.6 15.1.1.9|1.1.1.4 2.1.1.6 4.10.1.8 6.1.1.4 8.7.1.4 9.1.1.5 11.-7.1.6 12.1.1.9 14.1.1.4 15.1.1.6|1.8.1.8 3.1.1.4 5.7.1.4 6.1.1.5 8.-7.1.6 9.1.1.9 11.1.1.4 12.1.1.6 14.8.1.8|0.1.1.4 2.7.1.4 3.1.1.5 5.-7.1.6 6.1.1.9 8.1.1.4 9.1.1.6 11.8.1.8 13.1.1.4 15.7.1.4|0.1.1.5 2.-7.1.6 3.1.1.9 5.1.1.4 6.1.1.6 8.10.1.8 10.1.1.4 12.7.1.4 13.1.1.5 15.-7.1.6', lv: 0, fx: [['delay', 14], ['verb', 12], ['djf', -8]]},
  {name: 'SOLAR NOON', tech: 'SLOW GLOWING TUNE', why: "A slow glowing tune over four chords. Every bar is the same figure: the root, its fifth, a high note that holds, and two soft steps back down, so the high notes sing the tune.",
    bpm: 66, key: 9, mode: 1, eng: 0, snd: 'L173', shape: [5, 5, 5, 5], mono: true, octs: [0], dir: 'tune', drift: 1, cx: 3, cxv: 75, pat: 'straight', rate: 1, gate: 9, swing: 0, maj: 'Imaj7 IVmaj7', min: 'i VI III VII', plen: 1, evo: 0, poly: 0, chance: 0, ghost: 0, line: '0.~0.6.9 6.~7.2.6 8.~12.4.8 12.~10.2.6 14.~7.2.6|0.~-4.6.9 6.~3.2.6 8.~12.4.8 12.~8.2.6 14.~7.2.6|0.~3.6.9 6.~10.2.6 8.~14.4.8 12.~12.2.6 14.~10.2.6|0.~-2.6.9 6.~5.2.6 8.~10.4.8 12.~7.2.6 14.~5.2.6|0.~0.6.9 6.~7.2.6 8.~15.4.8 12.~14.2.6 14.~12.2.6|0.~-4.6.9 6.~3.2.6 8.~12.4.8 12.~15.2.6 14.~12.2.6|0.~-7.6.9 6.~5.2.6 8.~8.4.8 12.~7.2.6 14.~5.2.6|0.~-5.6.9 6.~2.2.6 8.~7.4.8 12.~5.2.6 14.~2.2.6', lv: -4, fx: [['verb', 16]]},
  {name: 'DEEP SAND', tech: 'SHIFT LOOP BASS', why: "SHIFTING SAND's own loop on a round, warm bass: seven eighths long against the bar, one note changing now and then and often coming back, with a ghost answering two chord tones up a dotted eighth later.",
    bpm: 118, key: 5, mode: 1, eng: 0, snd: 'L17', shape: [5, 5, 5, 5], mono: true, octs: [0], dir: 'turing', drift: 1, seed: 20, cx: 3, pat: 'straight', rate: 1, gate: 4, swing: 0, maj: 'BLUES VAMP', min: 'MINOR VAMP', plen: 8, evo: 1, poly: 3, chance: 0, ghost: 2, lv: 0, fx: [['ping', 10], ['verb', 18]]},   // (Build 80, Zac 12-26: "Warm round is the best … that pattern could replace another … Noir staircase, maybe")
  {name: 'FALLING GONG', tech: 'BELL BASS MELODY', why: "The same rhythm every bar: a low bell, then a line that falls from the octave. Once, halfway, it starts from higher up.",
    bpm: 76, key: 2, mode: 1, eng: 0, snd: 'L20', shape: [5, 3, 6, 8], mono: true, octs: [0], dir: 'tune', drift: 1, cx: 3, cxv: 75, pat: 'straight', rate: 1, gate: 10, swing: 0, maj: 'Imaj7 IVmaj7', min: 'i VI III VII', plen: 1, evo: 0, poly: 0, chance: 0, ghost: 0, line: '0.~0.3.9 3.~12.3.8 6.~10.4.8 10.~7.2.7 12.~8.4.8|0.~0.3.9 3.~12.3.8 6.~10.4.8 10.~7.2.7 12.~3.4.8|0.~0.3.9 3.~12.3.8 6.~10.4.8 10.~7.2.7 12.~8.4.8|0.~0.3.9 3.~12.3.8 6.~10.4.8 10.~7.2.7 12.~5.4.8|0.~0.3.9 3.~15.3.8 6.~14.4.8 10.~12.2.7 12.~10.4.8|0.~0.3.9 3.~12.3.8 6.~10.4.8 10.~7.2.7 12.~8.4.8|0.~0.3.9 3.~12.3.8 6.~10.4.8 10.~7.2.7 12.~8.4.8|0.~0.3.9 3.~12.3.8 6.~10.4.8 10.~7.2.7 12.~3.4.8', lv: 2, fx: [['verb', 36], ['phase', 8]]},
  {name: 'FULL CIRCLE', tech: 'ECHOED OCTAVES', why: "The hi-energy sequencer pump: dry eighths of root, octave and fifth, each repeated a sixteenth later quieter and darker, so a simple octave figure gallops in continuous sixteenths. It rides the full minor circle of fifths (Bm9 down through Em9, A13, Dmaj9, Gmaj9, C♯ø7 and F♯7♭13 home), the harmony octave-pump basses were built to drive.",
    bpm: 132, key: 11, mode: 1, eng: 0, snd: 'L16', shape: [5, 7, 4, 3], mono: true, octs: [0], dir: 'munich', drift: 1, seed: 2, cx: 2, pat: 'straight', rate: 1, gate: 3, swing: 0, maj: 'ii V I', min: 'MINOR BLUES', plen: 4, evo: 2, poly: 0, chance: 0, ghost: 0, lv: 0, fx: [['dist', 6], ['djf', -8]]},
  {name: 'PRIME SILENCE', tech: 'UNEQUAL TAPE LOOPS', why: "Each chord tone gets its own loop of a prime length, so the notes meet in ever-new constellations and the pattern takes hundreds of steps to repeat; silence is half the material. The slow chromatic mediants (Emaj9, Cmaj7♯11, Emaj9, Gmaj7♯11) share common tones, so whatever the loops line up stays consonant, and an octave echo answers each note a beat later.",
    bpm: 60, key: 4, mode: 0, eng: 0, snd: 'L32', shape: [4, 3, 7, 9], mono: true, octs: [0], dir: 'loops', drift: 1, seed: 33, cx: 3, pat: 'straight', rate: 0, gate: 10, swing: 0, maj: 'Imaj7 IVmaj7', min: 'i VI III VII', plen: 8, evo: 0, poly: 0, chance: 0, ghost: 1, lv: -1, fx: [['verb', 40], ['delay', 14]]},
  // ───────── BEDS (engine 1) ─────────
  {name: 'EVENING STATION', tech: 'SLOW MELODY', why: "A written melody, very slow: one or two long notes a bar over a held root, four bars that call, answer, call again and close, about half a minute round. Strings warm and cool beneath it. Made for one chord.",
    bpm: 60, key: 9, mode: 1, eng: 1, snd: 'L127', shape: [5, 5, 5, 6], mono: false, octs: [0, 1], dir: 'tune', drift: 1, seed: 34, cx: 2, pat: 'straight', rate: 0, gate: 10, swing: 0, maj: 'Imaj7 IVmaj7', min: 'i VI III VII', plen: 1, evo: 0, poly: 0, chance: 0, ghost: 0, lv: 0, fx: [['verb', 34]]},
  {name: 'SIX CORNERS', tech: 'EDGE-LENGTH NOTES', why: "After shape-based sequencing, where notes sit on the corners of a shape and each edge is a length of time: six chord tones on an octahedron, and a walk that crosses every edge once and comes home, each note held as long as the road to the next. Long sea-glass tones at 84.",
    bpm: 84, key: 9, mode: 1, eng: 1, snd: 1, shape: [5, 5, 5, 5], octs: [0, 1], dir: 'shapes', drift: 2, seed: 60, cx: 3, pat: 'straight', rate: 1, gate: 6, swing: 0, maj: 'Imaj7 IVmaj7', min: 'DORIAN VAMP', plen: 8, evo: 1, poly: 0, chance: 0, ghost: 0, lv: 3, fx: [['verb', 32], ['delay', 10]]},
  {name: 'CELL GARDEN', tech: 'REPEATED CELLS', why: "Classic minimalist practice: a chain of short cells on struck glass, each repeated nine times before the next, a second voice one cell behind on the other side, and the top chord tone as a steady high pulse on every beat.",
    bpm: 116, key: 9, mode: 1, eng: 1, snd: 1, shape: [5, 5, 5, 5], mono: false, octs: [1], dir: 'cells', drift: 3, seed: 1, cx: 4, pat: 'straight', rate: 1, gate: 3, swing: 0, maj: 'DOO-WOP', min: 'i VI III VII', plen: 8, evo: 1, poly: 0, chance: 0, ghost: 0, lv: -2, fx: [['ping', 14], ['verb', 20]]},
  {name: 'OZONE STRINGS', tech: 'STRING MACHINE', why: "Mid-1970s French synth strings: an ensemble string machine climbing and falling through the chord in half notes (ends repeated, so it lingers at each turn), a soft cascade of lower chord tones after each (RIPPLE), through a deep phaser, as on the big synth records of the day.",
    bpm: 98, key: 9, mode: 1, eng: 1, snd: 21, shape: [5, 3, 7, 7], mono: false, octs: [0, 1], dir: 'updownin', drift: 1, seed: 1, cx: 2, pat: 'straight', rate: 0, gate: 8, swing: 0, maj: 'ROYAL ROAD', min: 'ANDALUSIAN', plen: 8, evo: 1, poly: 0, chance: 0, ghost: 7, lv: 2, fx: [['phase', 24], ['verb', 28]]},
  {name: 'SUN ON WATER', tech: 'SHIMMER-RATE ARP', why: "Played fast enough, an arpeggio stops reading as a tune and turns into a trembling, glittering chord. Struck glass in quick 32nds over a slow 72 pulse, with short strikes, octave leaps, little rolls and a long reverb, fuses a Lydian vamp (Imaj7 sharp eleven to a major six-nine on II, two bars each) into one shimmering sonority that still pulses.",
    bpm: 72, key: 11, mode: 0, eng: 1, snd: 1, shape: [5, 4, 3, 7], mono: false, octs: [1], dir: 'shuffle', drift: 0, seed: 1, cx: 5, pat: 'straight', rate: 2, gate: 2, swing: 0, maj: 'Imaj7 IVmaj7', min: 'i VI III VII', plen: 4, evo: 3, poly: 0, chance: 0, ghost: 0, lv: -5, fx: [['verb', 36], ['ping', 12]]},
  {name: 'HARMATTAN', tech: 'TWELVE-PULSE BELL', why: "Seven strokes spread as evenly as possible over a twelve-pulse wheel give the standard bell timeline of West and Central African drumming, a steady three-against-two pull, its rhythm locked so it never changes, voiced on root and fifth like a double bell and answered on the other chord tones across an eight-bar phrase. A wooden mallet plays it over a warm minor loop whose roots fall by fourths from the relative major (i7, IIImaj7, VII6, iv9).",
    bpm: 120, key: 0, mode: 1, eng: 1, snd: 8, shape: [5, 6, 1, 5], mono: false, octs: [1], dir: 'euclid', drift: 0, seed: 2, cx: 3, pat: 'triplet', rate: 1, gate: 3, swing: 0, maj: 'I IV V IV', min: 'i VI III VII', plen: 8, evo: 0, poly: 0, chance: 0, ghost: 0, lv: 2, bass: 1, bmv: 2, bsnd: 11, fx: [['delay', 10], ['verb', 16]]},
  {name: 'BACK BOOTH', tech: 'LATE NIGHT TUNE', why: "A small dip and a slow rise, twice, each time ending differently. A tune to hum over the last drink.",
    bpm: 84, key: 8, mode: 0, eng: 1, snd: 10, shape: [5, 6, 4, 5, 5, 5, 5, 0, 2], mono: false, octs: [0, 1], dir: 'tune', drift: 1, life: 1, seed: 6, cx: 8, pat: 'straight', rate: 1, gate: 5, swing: 0, maj: 'ROYAL ROAD', min: 'DORIAN VAMP', plen: 1, evo: 1, auto: true, cbars: [4, 4, 4, 4], poly: 0, chance: 0, ghost: 0, lv: 3, fx: [['djf', -8], ['trem', 14], ['verb', 14]]},
  {name: 'DAPPLED', tech: 'SLOW PHASE DRIFT', why: "The phase process began with two copies of one tape loop running a hair apart: here two copies of one twelve-note line play at once and one slips a note further ahead every few rounds, so the pad's pure partials overlap in shifting interference, like light moving through leaves, until the lines meet again. Under them ninth chords fall by fifths (B♭m9, E♭9sus4, A♭maj9, D♭maj9) and never touch the tonic, so nothing ever settles.",
    bpm: 64, key: 5, mode: 1, eng: 1, snd: 11, shape: [4, 3, 7, 8], mono: false, octs: [0, 1], dir: 'phase', drift: 3, seed: 1, cx: 3, pat: 'straight', rate: 1, gate: 9, swing: 0, maj: 'Imaj7 IVmaj7', min: 'i VI III VII', plen: 8, evo: 1, poly: 0, chance: 0, ghost: 0, lv: -4, fx: [['verb', 34], ['ping', 8]]},
  {name: 'SUNKEN LIGHT', tech: 'VOICE-LED DRIFT', why: "Three fingers hold the notes each chord shares and slide the rest to the nearest tone, a pianist's hand that never jumps, while one major-ninth shape planes down by whole steps (I, flat-VII, flat-VI) and leans home on a suspended flat-VII. A deep drone's slow swells overlap into one shifting body of color.",
    bpm: 62, key: 7, mode: 0, eng: 1, snd: 'L60', shape: [5, 3, 5, 8], mono: false, octs: [0], dir: 'tonnetz', drift: 3, seed: 2, cx: 2, pat: 'straight', rate: 0, gate: 9, swing: 0, maj: 'Imaj7 IVmaj7', min: 'MINOR BLUES', plen: 4, evo: 2, poly: 0, chance: 0, ghost: 0, lv: -3, fx: [['verb', 32], ['phase', 6]]},
  {name: 'KING TIDE', tech: 'RISING SEQUENCE', why: "The figure starts one chord tone higher each time and falls back to where it began, on a pad that rolls in like a wave every two bars, in time with the song.",
    bpm: 96, key: 11, mode: 1, eng: 1, snd: 'L179', shape: [5, 3, 4, 7], mono: false, octs: [0], dir: 'tune', drift: 1, seed: 60, cx: 2, pat: 'straight', rate: 0, gate: 9, swing: 0, maj: 'CANON', min: 'DORIAN VAMP', plen: 1, evo: 0, poly: 0, chance: 0, ghost: 0, cxv: 75, lv: -4, fx: [['verb', 28], ['djf', -8]]},
  {name: 'SATIN SKY', tech: 'HOLDS AND REPEATS', why: "The dreamy side of half-time rap, built on R&B chords, clocked at 150 and felt at 75: a stage sequencer plays a two-bar crystal melody whose notes are struck once, repeated on neighbouring steps or held long so the sound's own sixteenth-note chop pulses through them. Both dominants of a jazz turnaround are tritone-substituted (Imaj9, flat-III9, ii9, flat-II7 sharp eleven), so after the first lift the bass drips down by half steps.",
    bpm: 150, key: 3, mode: 0, eng: 1, snd: 'L63', shape: [6, 5, 1, 6], mono: false, octs: [1], dir: 'stages', drift: 2, seed: 12, cx: 3, pat: 'straight', rate: 0, gate: 5, swing: 0, maj: 'DOO-WOP', min: 'ANDALUSIAN', plen: 8, evo: 2, poly: 0, chance: 0, ghost: 0, lv: 2, fx: [['verb', 28], ['ping', 14]]},
  {name: 'HOMEWARD', tech: 'EDGE-LENGTH MELODY', why: "Six chord tones sit on the corners of a shape and each note lasts as long as the road to the next, so a big saw stack sings long and short notes that walk every edge once and come home. A canon voice answers two chord tones higher over the full circle of fifths, the roots falling by fifths from vii back home (Imaj9, half-diminished vii, III7 flat nine, vi9, ii9, V13).",
    bpm: 104, key: 6, mode: 0, eng: 1, snd: 'L65', shape: [5, 4, 3, 7], mono: false, octs: [0, 1], dir: 'shapes', drift: 1, seed: 9, cx: 3, pat: 'straight', rate: 0, gate: 5, swing: 0, maj: 'CANON', min: 'i iv v i', plen: 8, evo: 2, poly: 0, chance: 0, ghost: 2, lv: 0, fx: [['verb', 28], ['delay', 14]]},
  {name: 'MALLET WHEEL', tech: 'SUMMED LAMP DYADS', why: "Two-mallet marimba writing from an old analog sequencer idea: a ring of sixteen lamps, a few lit, marches round; lamps in the front half add up to the note and lamps in the back half add a second mallet above, so the line moves in dyads and one nudged lamp shifts every note it lights. The harmony is one static minor eleventh that side-slips a half step for one bar and returns.",
    bpm: 108, key: 3, mode: 1, eng: 1, snd: 'L42', shape: [6, 5, 1, 5], mono: false, octs: [1], dir: 'lights', drift: 3, seed: 9, cx: 3, pat: 'straight', rate: 1, gate: 3, swing: 0, maj: 'DOO-WOP', min: 'DORIAN VAMP', plen: 4, evo: 3, poly: 0, chance: 0, ghost: 0, lv: -2, fx: [['verb', 16], ['ping', 8]]},
  {name: 'SKY CHAPEL', tech: 'LYDIAN SHIMMER', why: "Ambient pop's sense of wonder: slow chord tones move from the outside in and back out, each haloed by quieter copies an octave and a chord tone or two above, under a huge reverb so the chord hangs in light. The tonic's ninth is the sharp eleven of the chromatic-mediant flat-VI, so as the chord turns from I to flat-VI and back the top note holds still while the color changes beneath.",
    bpm: 58, key: 4, mode: 0, eng: 1, snd: 'L37', shape: [6, 2, 8, 9], mono: false, octs: [-1, 0], dir: 'pinky', drift: 0, seed: 1, cx: 2, pat: 'straight', rate: 1, gate: 10, swing: 0, maj: 'Imaj7 IVmaj7', min: 'i VI III VII', plen: 4, evo: 2, poly: 0, chance: 0, ghost: 3, lv: -5, fx: [['verb', 42], ['phase', 6]]},
  // ───────── LEAD (engine 2) ─────────
  {name: 'SLIPPING HANDS', tech: 'PIANO PHASING', why: "Classic piano phasing on a soft felt piano: one twelve-note figure in two voices, the second a note ahead and slipping one more every seven rounds until they line up again, the overlaps making 'resulting patterns' nobody plays.",
    bpm: 112, key: 9, mode: 1, eng: 2, snd: 1, shape: [5, 5, 5, 5], mono: false, octs: [0, 1], dir: 'phase', drift: 4, seed: 1, cx: 5, pat: 'straight', rate: 1, gate: 5, swing: 0, maj: 'ii V I', min: 'DORIAN VAMP', plen: 8, evo: 0, poly: 0, chance: 0, ghost: 0, lv: -4, fx: [['verb', 12]]},
  {name: 'ROOFTOP PIANO', tech: 'HOUSE STABS 3-3-2', why: "Early-1990s house piano: bright, short chord stabs on the 3-3-2 tresillo twice a bar with a light 54% swing, the riff shape that carried Italo house and garage-house records.",
    bpm: 124, key: 9, mode: 1, eng: 2, snd: 5, shape: [6, 7, 5, 4], mono: false, octs: [0], dir: 'chord', drift: 0, seed: 1, cx: 3, pat: 'dotted', rate: 1, gate: 3, swing: 2, maj: 'I V vi IV', min: 'i VI III VII', plen: 4, evo: 3, poly: 0, chance: 0, ghost: 0, lv: 1, fx: [['verb', 18]]},
  {name: 'STREET CANON', tech: 'AUGMENTATION CANON', why: "The old counterpoint tricks, as a fugue sequencer plays them: one short subject read by two players at once, one at full speed and one at half speed, upside down and a step higher, so the line answers itself. DRIFT 2 changes the second player: where it starts, which way it reads, how fast.",
    bpm: 96, key: 9, mode: 1, eng: 2, snd: 7, shape: [5, 5, 5, 5], octs: [0, 1], dir: 'fugue', drift: 2, seed: 1, cx: 3, pat: 'straight', rate: 0, gate: 5, swing: 0, maj: 'CANON', min: 'i VI III VII', plen: 8, evo: 1, poly: 0, chance: 0, ghost: 0, lv: -1, fx: [['verb', 22]]},
  {name: 'RUBBER MOON', tech: 'BOUNCING BALL', why: "A ball dropped on the beat lands on steps 0, 8, 12, 14 and 15, closer together and softer each time, stepping down the chord, while a second ball rises from below. DRIFT 2 changes one ball's height or bounce.",
    bpm: 108, key: 9, mode: 1, eng: 2, snd: 6, shape: [5, 5, 5, 5], octs: [0, 1], dir: 'bounce', drift: 2, seed: 39, cx: 3, pat: 'straight', rate: 1, gate: 5, swing: 0, maj: 'I V vi IV', min: 'i VI III VII', plen: 4, evo: 2, poly: 0, chance: 0, ghost: 0, lv: 5, fx: [['delay', 20], ['verb', 16]]},
  {name: 'COIN OP CHORDS', tech: 'CHIPTUNE CHORDS', why: "Chiptune fake chord: one square-wave channel cycling the chord tones in thirty-second notes so fast the ear hears the whole chord, with octave flicks, a hint of bit-crush and a quieter copy a beat behind, the 8-bit console echo-channel trick.",
    bpm: 136, key: 9, mode: 1, eng: 2, snd: 3, shape: [5, 6, 5, 3], mono: true, octs: [0], dir: 'up', drift: 0, seed: 1, cx: 6, pat: 'straight', rate: 2, gate: 5, swing: 0, maj: 'I V vi IV', min: 'i VI III VII', plen: 4, evo: 3, poly: 0, chance: 0, ghost: 0, lv: -2, fx: [['crush', 5], ['ping', 18]]},
  {name: 'MIRROR SERIES', tech: 'INFINITY SERIES', why: "A melody grown from a recursive rule in which every fourth note sings the whole line again, locked here into an eight-bar tune (a bar of the series, the same bar a chord tone higher, a lift, an upside-down answer and a run home) in 7/8 felt 2+2+3 with a sixteenth pickup into each bar. Two keyboards an octave apart lace the chord tones into a near-scale, so the line moves mostly by step. One minor-eleventh shape side-slips a half step up for a bar and comes home, and the eighth-note pace gives the sine time to ease in and sway on every note.",
    bpm: 88, key: 6, mode: 1, eng: 2, snd: 6, shape: [5, 4, 7, 6], mono: true, octs: [-1, 0], dir: 'infinity', drift: 0, seed: 3, cx: 5, pat: 'odd', rate: 1, gate: 9, swing: 0, maj: '12-BAR BLUES', min: 'DORIAN VAMP', plen: 8, evo: 2, poly: 0, chance: 0, ghost: 0, lv: 0, fx: [['verb', 22], ['delay', 10]]},
  {name: 'DUST AND STRINGS', tech: 'TWO THUMB HARP', why: "Two hands on a recorded harp: the thumb keeps the low strings, the fingers walk the top, played as softly and as firmly as a hand would.",
    bpm: 100, key: 1, mode: 1, eng: 2, snd: 'L163', shape: [5, 5, 5, 5], mono: false, octs: [-1], dir: 'tune', drift: 1, cx: 5, cxv: 75, pat: 'straight', rate: 1, gate: 10, swing: 2, maj: 'I IV V IV', min: 'i VI III VII', plen: 1, evo: 0, poly: 0, chance: 0, ghost: 0, dyn: 5, line: '0.1.1.7 2.8.1.6 4.5.1.4 5.8.1.7 7.10.1.8 9.8.1.5 10.5.1.4 12.8.1.6 14.7.1.5|0.1.1.7 2.8.1.6 4.5.1.4 5.8.1.7 7.10.1.8 9.12.1.5 10.10.1.4 12.8.1.6 14.7.1.5|0.1.1.7 2.8.1.6 4.5.1.4 5.8.1.7 7.10.1.8 9.8.1.5 10.5.1.4 12.8.1.6 14.7.1.5|0.-7.1.7 2.7.1.6 4.5.1.4 5.7.1.7 7.9.1.8 9.7.1.5 10.5.1.4 12.7.1.6 14.5.1.5|0.1.1.7 2.8.1.6 4.5.1.4 5.8.1.7 7.10.1.8 9.8.1.5 10.5.1.4 12.12.1.6 14.10.1.5|0.1.1.7 2.8.1.6 4.5.1.4 5.8.1.7 7.10.1.8 9.12.1.5 10.10.1.4 12.8.1.6 14.7.1.5|0.1.1.7 2.8.1.6 4.5.1.4 5.8.1.7 7.14.1.8 9.12.1.5 10.10.1.4 12.8.1.6 14.7.1.5|0.-7.1.7 2.7.1.6 4.5.1.4 5.7.1.7 7.8.6.8', lv: 0, fx: [['verb', 28], ['delay', 8]]},
  {name: 'TERRACE DUSK', tech: 'SHAPE WALK', why: "A flute that phrases like a player: its notes sit on the corners of a shape and each lasts as long as the road to the next, one to four steps, so long and short notes fall like breath over a light 58% swing. Under it is the Balearic sunset float, a major seven sharp-eleven moving to a six-nine on the major second degree, two bars each: pure Lydian, bright but never resolving.",
    bpm: 108, key: 6, mode: 0, eng: 2, snd: 'L72', shape: [4, 3, 6, 6], mono: true, octs: [-1, 0], dir: 'shapes', drift: 2, seed: 7, cx: 3, pat: 'swing', rate: 1, gate: 5, swing: 3, maj: 'Imaj7 IVmaj7', min: 'i VI III VII', plen: 8, evo: 2, poly: 0, chance: 0, ghost: 0, lv: 0, fx: [['ping', 16], ['verb', 22]]},
  {name: 'SHIFTING SAND', tech: 'SHIFT REGISTER', why: "A shift-register loop that recirculates its bits: the found melody repeats, and at a slip setting of 1 one note changes now and then and often comes back. Seven eighths long against the 4/4 bar, with a CANON ghost answering two chord tones up a dotted eighth later, it floats over a minor seventh on the tonic, and with AUTO on it rocks to the minor seventh a fourth above and back, four bars each.",
    bpm: 118, key: 5, mode: 1, eng: 2, snd: 'L93', shape: [5, 5, 4, 5], mono: false, octs: [-1, 0], dir: 'turing', drift: 1, seed: 20, cx: 3, pat: 'straight', rate: 1, gate: 4, swing: 0, maj: 'BLUES VAMP', min: 'MINOR VAMP', plen: 8, evo: 1, poly: 3, chance: 0, ghost: 2, lv: 0, fx: [['ping', 10], ['verb', 18]]},
  {name: 'PLAIN HUNT', tech: 'CHANGE RINGING', why: "The bell ringers' plain hunt: four bells swap places in neighbouring pairs, change after change, so every note passes through every position before the rounds return, always changing yet never random. Rung in steady eighths over chromatic-mediant shifts of light (Imaj9 to flat-VI and flat-III major sevenths with a sharp eleven, all keeping the tonic's ninth), the long glassy decays overlap like a tower ringing.",
    bpm: 100, key: 6, mode: 0, eng: 2, snd: 'L91', shape: [5, 5, 5, 7], mono: false, octs: [0, 1], dir: 'permute', drift: 5, seed: 3, cx: 3, pat: 'straight', rate: 0, gate: 5, swing: 0, maj: 'Imaj7 IVmaj7', min: 'ANDALUSIAN', plen: 8, evo: 1, poly: 0, chance: 0, ghost: 0, lv: -1, fx: [['verb', 28], ['ping', 8]]},
  {name: 'STITCHWORK', tech: 'HOCKET', why: "The hocket, the old trick of splitting one line between two players who sound only in each other's gaps, turned organic house: two figures 16 and 12 steps long share the line, so it only realigns every three bars and the ear hears melodies neither part plays. A light 58% swing and a warm backdoor loop (Imaj9, flat-VI major seven, the borrowed iv9 and flat-VII13 slipping home) keep the tiny sine pings human.",
    bpm: 120, key: 5, mode: 0, eng: 2, snd: 'L68', shape: [5, 6, 1, 4], mono: false, octs: [0, 1], dir: 'interlock', drift: 1, seed: 12, cx: 3, pat: 'straight', rate: 1, gate: 3, swing: 3, maj: 'Imaj7 IVmaj7', min: 'i VI III VII', plen: 8, evo: 2, poly: 0, chance: 0, ghost: 0, bass: 1, bmv: 2, bsnd: 13, lv: 0, fx: [['verb', 15], ['ping', 10]]},
  {name: 'LIQUID HOURS', tech: 'LIQUID ARP', why: "Liquid drum and bass: jazz-soul harmony over a 174 BPM pulse that changes chord only once a bar, so the surface races while the harmony barely moves. The glass plays three eighths and a breath, twice a bar, in an outside-in order that leaps between the top and bottom of two octaves, and a half-note echo lays each group softly under the next, over a fifths chain that never lands on i.",
    bpm: 174, key: 4, mode: 1, eng: 2, snd: 'L70', shape: [5, 4, 2, 7], mono: false, octs: [0, 1], dir: 'converge', drift: 0, seed: 1, cx: 3, pat: 'straight', rate: 1, gate: 4, swing: 0, maj: 'Imaj7 IVmaj7', min: 'i VI III VII', plen: 8, evo: 2, poly: 0, chance: 0, ghost: 0, lv: 0, fx: [['delay', 16], ['verb', 24]]},
  {name: 'SEARCHLIGHT', tech: 'LAMP RING RIFF', why: "A summing sequencer of the analog era: sixteen lamps march round a ring and the lit ones add up to each pitch, a second voice joining above when the back half lights, so here the line comes out as a burst of seven zaps, a five-step breath and a four-note pickup. The riff keeps its shape on every chord of a dark Neapolitan loop (Dm(add9), B♭maj7, E♭maj7, A7♭9), so the flat second and the leading tone C♯ carry the drama, and a lamp nudged now and then shifts every note it lights.",
    bpm: 128, key: 2, mode: 1, eng: 2, snd: 'L95', shape: [4, 7, 4, 3], mono: false, octs: [0], dir: 'lights', drift: 2, seed: 12, cx: 3, pat: 'straight', rate: 1, gate: 3, swing: 0, maj: 'Imaj7 IVmaj7', min: 'ANDALUSIAN', plen: 4, evo: 3, was: 71, poly: 0, chance: 0, ghost: 0, lv: 0, fx: [['ping', 10], ['phase', 8], ['verb', 12]]},
  /* (Build 81) the eleven of the listening lounge with the patterns they were scored with */
  {name: 'GRAPHITE', tech: 'MUTED STRING RIFF', why: "Thick muted strings through a warm amp, tight and dark, with a sub locked underneath.",
    bpm: 104, key: 4, mode: 1, eng: 0, snd: 'L209', shape: [5, 5, 5, 5], mono: true, octs: [0], dir: 'tune', drift: 0, cx: 8, cxv: 75, pat: 'straight', rate: 1, gate: 6, swing: 0, maj: 'Imaj7 IVmaj7', min: 'i VI III VII', plen: 1, evo: 0, poly: 0, chance: 0, ghost: 0, dyn: 5, line: '0.~0.1.9 1.~0.1.7 2.~12.1.9 3.~0.1.7 4.~0.1.7 5.~10.1.9 6.~0.1.9 7.~0.1.7 8.~7.1.9 9.~0.1.7 10.~0.1.7 11.~8.1.9 12.~0.1.9 13.~0.1.7 14.~7.1.9 15.~0.1.7|0.~0.1.9 1.~0.1.7 2.~12.1.9 3.~0.1.7 4.~0.1.7 5.~10.1.9 6.~0.1.9 7.~0.1.7 8.~7.1.9 9.~0.1.7 10.~0.1.7 11.~8.1.9 12.~0.1.9 13.~0.1.7 14.~3.1.9 15.~0.1.7|0.~0.1.9 1.~0.1.7 2.~12.1.9 3.~0.1.7 4.~0.1.7 5.~10.1.9 6.~0.1.9 7.~0.1.7 8.~7.1.9 9.~0.1.7 10.~0.1.7 11.~8.1.9 12.~0.1.9 13.~0.1.7 14.~7.1.9 15.~0.1.7|0.~0.1.9 1.~0.1.7 2.~15.1.9 3.~0.1.7 4.~0.1.7 5.~14.1.9 6.~0.1.9 7.~0.1.7 8.~10.1.9 9.~0.1.7 10.~0.1.7 11.~8.1.9 12.~0.1.9 13.~0.1.7 14.~7.1.9 15.~0.1.7|0.~0.1.9 1.~0.1.7 2.~12.1.9 3.~0.1.7 4.~0.1.7 5.~10.1.9 6.~0.1.9 7.~0.1.7 8.~7.1.9 9.~0.1.7 10.~0.1.7 11.~8.1.9 12.~0.1.9 13.~0.1.7 14.~7.1.9 15.~0.1.7|0.~0.1.9 1.~0.1.7 2.~12.1.9 3.~0.1.7 4.~0.1.7 5.~10.1.9 6.~0.1.9 7.~0.1.7 8.~7.1.9 9.~0.1.7 10.~0.1.7 11.~8.1.9 12.~0.1.9 13.~0.1.7 14.~3.1.9 15.~0.1.7|0.~0.1.9 1.~0.1.7 2.~12.1.9 3.~0.1.7 4.~0.1.7 5.~10.1.9 6.~0.1.9 7.~0.1.7 8.~7.1.9 9.~0.1.7 10.~0.1.7 11.~8.1.9 12.~0.1.9 13.~0.1.7 14.~7.1.9 15.~0.1.7|0.~0.1.9 1.~0.1.7 2.~15.1.9 3.~0.1.7 4.~0.1.7 5.~14.1.9 6.~0.1.9 7.~0.1.7 8.~10.1.9 9.~0.1.7 10.~0.1.7 11.~8.1.9 12.~0.1.9 13.~0.1.7 14.~7.1.9 15.~0.1.7', lv: 0, fx: []},
  {name: 'TIDAL LOCK', tech: 'BACKWARD BASS', why: "Every note plays backwards: it swells up out of nothing and lands exactly on the beat. Leaves the kick all its room.",
    bpm: 122, key: 7, mode: 1, eng: 0, snd: 'L204', shape: [5, 5, 5, 5], mono: true, octs: [0], dir: 'tune', drift: 0, cx: 2, cxv: 75, pat: 'straight', rate: 1, gate: 10, swing: 0, maj: 'Imaj7 IVmaj7', min: 'i VI III VII', plen: 1, evo: 0, poly: 0, chance: 0, ghost: 0, dyn: 2, line: '1.~0.3.9 5.~0.3.8 9.~0.3.9 13.~0.3.8|1.~0.3.9 5.~0.3.8 9.~0.3.9 13.~3.3.8|1.~0.3.9 5.~0.3.8 9.~0.3.9 13.~0.3.8|1.~0.3.9 5.~0.3.8 9.~5.3.9 13.~3.3.8|1.~0.3.9 5.~0.3.8 9.~0.3.9 13.~0.3.8|1.~0.3.9 5.~0.3.8 9.~0.3.9 13.~3.3.8|1.~0.3.9 5.~0.3.8 9.~0.3.9 13.~7.3.8|1.~5.3.9 5.~5.3.8 9.~3.3.9 13.~-2.3.8', lv: 0, fx: []},
  {name: 'SPLIT ATOM', tech: 'CHOPPED SUB HOOK', why: "A heavy bass cut up like a record on a sampler. The chops themselves play the hook, the same way every bar.",
    bpm: 88, key: 6, mode: 1, eng: 0, snd: 'L205', shape: [5, 5, 5, 5], mono: true, octs: [0], dir: 'tune', drift: 0, cx: 1, cxv: 75, pat: 'straight', rate: 1, gate: 10, swing: 0, maj: 'Imaj7 IVmaj7', min: 'i VI III VII', plen: 1, evo: 0, poly: 0, chance: 0, ghost: 0, dyn: 0, line: '0.~0.16.9|0.~0.16.9|0.~0.16.9|0.~0.8.9 8.~-2.8.9|0.~0.16.9|0.~0.16.9|0.~0.16.9|0.~0.8.9 8.~-2.8.9', lv: 0, fx: []},
  {name: 'BINARY STAR', tech: 'TWO VOICE LINE', why: "One line that sounds like two players: the low notes are pure weight, the high ones open up and shine.",
    bpm: 112, key: 2, mode: 1, eng: 0, snd: 'L200', shape: [5, 5, 5, 5], mono: true, octs: [0], dir: 'tune', drift: 0, cx: 5, cxv: 75, pat: 'straight', rate: 1, gate: 6, swing: 0, maj: 'Imaj7 IVmaj7', min: 'i VI III VII', plen: 1, evo: 0, poly: 0, chance: 0, ghost: 0, dyn: 4, line: '0.~0.1.9 2.~12.1.7 3.~0.1.8 5.~15.1.7 6.~0.1.8 8.~12.1.7 9.~0.1.8 11.~10.1.7 12.~0.1.8 14.~7.1.7|0.~0.1.9 2.~12.1.7 3.~0.1.8 5.~15.1.7 6.~0.1.8 8.~12.1.7 9.~0.1.8 11.~10.1.7 12.~0.1.8 14.~7.1.7|0.~0.1.9 2.~12.1.7 3.~0.1.8 5.~15.1.7 6.~0.1.8 8.~19.1.7 9.~0.1.8 11.~15.1.7 12.~0.1.8 14.~12.1.7|0.~0.1.9 2.~12.1.7 3.~0.1.8 5.~15.1.7 6.~0.1.8 8.~12.1.7 9.~0.1.8 11.~10.1.7 12.~0.1.8 14.~5.1.7|0.~0.1.9 2.~12.1.7 3.~0.1.8 5.~17.1.7 6.~0.1.8 8.~15.1.7 9.~0.1.8 11.~12.1.7 12.~0.1.8 14.~10.1.7|0.~0.1.9 2.~12.1.7 3.~0.1.8 5.~17.1.7 6.~0.1.8 8.~15.1.7 9.~0.1.8 11.~12.1.7 12.~0.1.8 14.~7.1.7|0.~0.1.9 2.~12.1.7 3.~0.1.8 5.~15.1.7 6.~0.1.8 8.~19.1.7 9.~0.1.8 11.~15.1.7 12.~0.1.8 14.~12.1.7|0.~0.1.9 2.~10.1.7 3.~0.1.8 5.~15.1.7 6.~0.1.8 8.~14.1.7 9.~0.1.8 11.~10.1.7 12.~0.1.8 14.~7.1.7', lv: 0, fx: []},
  {name: 'SULFUR MOON', tech: 'DARK ACID LINE', why: "Acid house, but dark. The squelch opens and closes slowly while a clean sub holds the floor. No slides.",
    bpm: 126, key: 9, mode: 1, eng: 0, snd: 'L201', shape: [5, 5, 5, 5], mono: true, octs: [0], dir: 'tune', drift: 0, cx: 6, cxv: 75, pat: 'straight', rate: 1, gate: 6, swing: 0, maj: 'Imaj7 IVmaj7', min: 'i VI III VII', plen: 1, evo: 0, poly: 0, chance: 0, ghost: 0, dyn: 6, line: '0.~0.1.9 2.~0.1.7 3.~12.1.9 4.~0.1.8 6.~3.1.8 7.~0.1.7 9.~0.1.9 10.~10.1.8 12.~0.1.8 13.~12.1.9 15.~-2.1.8|0.~0.1.9 2.~0.1.7 3.~12.1.9 4.~0.1.8 6.~3.1.8 7.~0.1.7 9.~0.1.9 10.~10.1.8 12.~0.1.8 13.~12.1.9 15.~3.1.8|0.~0.1.9 2.~0.1.7 3.~12.1.9 4.~0.1.8 6.~3.1.8 7.~0.1.7 9.~0.1.9 10.~10.1.8 12.~0.1.8 13.~12.1.9 15.~-2.1.8|0.~0.1.9 2.~0.1.7 3.~12.1.9 4.~0.1.8 6.~5.1.8 7.~0.1.7 9.~0.1.9 10.~3.1.8 12.~0.1.8 13.~12.1.9 15.~1.1.8|0.~0.1.9 2.~0.1.7 3.~12.1.9 4.~0.1.8 6.~3.1.8 7.~0.1.7 9.~0.1.9 10.~10.1.8 12.~0.1.8 13.~12.1.9 15.~-2.1.8|0.~0.1.9 2.~0.1.7 3.~12.1.9 4.~0.1.8 6.~3.1.8 7.~0.1.7 9.~0.1.9 10.~10.1.8 12.~0.1.8 13.~12.1.9 15.~3.1.8|0.~0.1.9 2.~0.1.7 3.~12.1.9 4.~0.1.8 6.~3.1.8 7.~0.1.7 9.~0.1.9 10.~12.1.8 12.~0.1.8 13.~12.1.9 15.~10.1.8|0.~0.1.9 2.~0.1.7 3.~12.1.9 4.~0.1.8 6.~5.1.8 7.~0.1.7 9.~0.1.9 10.~3.1.8 12.~0.1.8 13.~12.1.9 15.~1.1.8', lv: 0, fx: []},
  {name: 'HARP AND HAZE', tech: 'HARP OVER A PAD', why: "A real harp, and behind every string a soft pad that blooms after the pluck.",
    bpm: 88, key: 7, mode: 1, eng: 1, snd: 'L220', shape: [5, 5, 5, 5], mono: false, octs: [0], dir: 'tune', drift: 0, cx: 4, cxv: 75, pat: 'straight', rate: 1, gate: 10, swing: 0, maj: 'Imaj7 IVmaj7', min: 'i VI III VII', plen: 1, evo: 0, poly: 0, chance: 0, ghost: 0, dyn: 6, line: '0.~0.2.9 2.~7.2.7 4.~14.2.8 6.~19.2.7 8.~7.2.8 10.~14.2.7 12.~19.2.8 14.~14.2.7|0.~-4.2.9 2.~3.2.7 4.~14.2.8 6.~19.2.7 8.~3.2.8 10.~14.2.7 12.~19.2.8 14.~14.2.7|0.~-5.2.9 2.~3.2.7 4.~14.2.8 6.~19.2.7 8.~3.2.8 10.~14.2.7 12.~19.2.8 14.~14.2.7|0.~-2.2.9 2.~5.2.7 4.~14.2.8 6.~17.2.7 8.~5.2.8 10.~14.2.7 12.~17.2.8 14.~14.2.7|0.~0.2.9 2.~7.2.7 4.~15.2.8 6.~19.2.7 8.~7.2.8 10.~15.2.7 12.~19.2.8 14.~15.2.7|0.~-4.2.9 2.~3.2.7 4.~15.2.8 6.~19.2.7 8.~3.2.8 10.~15.2.7 12.~19.2.8 14.~15.2.7|0.~-7.2.9 2.~5.2.7 4.~12.2.8 6.~20.2.7 8.~5.2.8 10.~12.2.7 12.~20.2.8 14.~12.2.7|0.~-2.2.9 2.~5.2.7 4.~14.2.8 6.~17.2.7 8.~5.2.8 10.~14.2.7 12.~17.2.8 14.~14.2.7', lv: 0, fx: [['verb', 30]]},
  {name: 'CUT TINES', tech: 'CHOPPED TINES', why: "Electric piano chords chopped for a hip hop beat. Same cuts every bar, so you can nod to it.",
    bpm: 86, key: 10, mode: 1, eng: 1, snd: 'L217', shape: [5, 5, 5, 5], mono: false, octs: [0], dir: 'tune', drift: 0, cx: 1, cxv: 75, pat: 'straight', rate: 1, gate: 10, swing: 0, maj: 'Imaj7 IVmaj7', min: 'i VI III VII', plen: 1, evo: 0, poly: 0, chance: 0, ghost: 0, dyn: 3, line: '0.~0~7~10~15.16.8|0.~0~7~10~15.16.8', lv: 0, fx: [['verb', 16]]},
  {name: 'SALT FLATS', tech: 'REED ORGAN CHORDS', why: "An old reed organ on a porch. You can hear the bellows breathe.",
    bpm: 72, key: 2, mode: 1, eng: 1, snd: 'L219', shape: [5, 5, 5, 5], mono: false, octs: [0], dir: 'tune', drift: 0, cx: 1, cxv: 75, pat: 'straight', rate: 1, gate: 10, swing: 0, maj: 'Imaj7 IVmaj7', min: 'i VI III VII', plen: 1, evo: 0, poly: 0, chance: 0, ghost: 0, dyn: 0, line: '0.~0~7~15.8.8 8.~0~7~14.8.8|0.~-4~3~12.8.8 8.~-4~3~14.8.8|0.~-5~3~7.8.8 8.~-5~3~10.8.8|0.~-2~5~10.8.8 8.~-2~5~14.8.8|0.~0~7~15.8.8 8.~0~7~17.8.8|0.~-4~3~15.8.8 8.~-4~3~14.8.8|0.~-7~5~12.8.8 8.~-7~5~8.8.8|0.~-2~5~14.8.8 8.~-2~5~10.8.8', lv: 0, fx: [['verb', 22]]},
  {name: 'SODIUM LIGHT', tech: 'DETROIT STABS', why: "A dark Detroit stab, warm instead of sharp. Offbeat hits with the harmony shifting under one held note.",
    bpm: 126, key: 0, mode: 1, eng: 2, snd: 'L231', shape: [5, 5, 5, 5], mono: false, octs: [0], dir: 'tune', drift: 0, cx: 3, cxv: 75, pat: 'straight', rate: 1, gate: 6, swing: 0, maj: 'Imaj7 IVmaj7', min: 'i VI III VII', plen: 1, evo: 0, poly: 0, chance: 0, ghost: 0, dyn: 5, line: '0.~0~10~15.1.9 3.~0~10~15.1.8 7.~0~10~15.2.8 10.~0~10~15.1.8 13.~0~10~15.2.8|0.~0~10~15.1.9 3.~0~10~15.1.8 7.~0~10~15.2.8 10.~-2~10~14.1.8 13.~-2~10~14.2.8|0.~-4~10~15.1.9 3.~-4~10~15.1.8 7.~-4~10~15.2.8 10.~-4~10~15.1.8 13.~-4~10~15.2.8|0.~-4~10~15.1.9 3.~-4~10~15.1.8 7.~-4~10~15.2.8 10.~-2~10~14.1.8 13.~-2~10~14.2.8|0.~0~10~15.1.9 3.~0~10~15.1.8 7.~0~10~15.2.8 10.~0~10~15.1.8 13.~0~10~15.2.8|0.~0~10~15.1.9 3.~0~10~15.1.8 7.~0~10~15.2.8 10.~-2~10~14.1.8 13.~-2~10~14.2.8|0.~-4~10~15.1.9 3.~-4~10~15.1.8 7.~-4~10~15.2.8 10.~-4~10~15.1.8 13.~-4~10~15.2.8|0.~-4~10~15.1.9 3.~-4~10~15.1.8 7.~-4~10~15.2.8 10.~-2~10~14.1.8 13.~-2~10~14.2.8', lv: 0, fx: [['verb', 18], ['ping', 16]]},
  {name: 'HOLLOW DROP', tech: 'DRIP IN FIVES', why: "A hollow, rubbery drip where the brightness and the loudness die together. A figure of five over two chords that go back and forth.",
    bpm: 110, key: 1, mode: 1, eng: 2, snd: 'L227', shape: [5, 5, 5, 5], mono: false, octs: [0], dir: 'tune', drift: 0, cx: 5, cxv: 75, pat: 'straight', rate: 1, gate: 4, swing: 0, maj: 'Imaj7 IVmaj7', min: 'i VI III VII', plen: 1, evo: 0, poly: 0, chance: 0, ghost: 0, dyn: 6, line: '0.~0.1.9 2.~12.1.7 3.~7.1.7 5.~0.1.9 7.~12.1.7 8.~7.1.7 10.~0.1.9 12.~12.1.7 13.~7.1.7 15.~0.1.9|1.~12.1.7 2.~7.1.7 4.~0.1.9 6.~12.1.7 7.~7.1.7 9.~0.1.9 11.~12.1.7 12.~7.1.7 14.~0.1.9|0.~12.1.7 1.~8.1.7 3.~-4.1.9 5.~12.1.7 6.~8.1.7 8.~-4.1.9 10.~12.1.7 11.~8.1.7 13.~-4.1.9 15.~12.1.7|0.~8.1.7 2.~-4.1.9 4.~12.1.7 5.~8.1.7 7.~-4.1.9 9.~12.1.7 10.~8.1.7 12.~-4.1.9 14.~12.1.7 15.~8.1.7', lv: 0, fx: [['ping', 16], ['verb', 20]]},
  {name: 'PRISM LADDER', tech: 'SELF PLAYING CHORD', why: "Press one key and it plays its own arpeggio, built from the overtones already inside the note.",
    bpm: 100, key: 6, mode: 1, eng: 2, snd: 'L230', shape: [5, 5, 5, 5], mono: false, octs: [0], dir: 'tune', drift: 0, cx: 1, cxv: 75, pat: 'straight', rate: 1, gate: 10, swing: 0, maj: 'Imaj7 IVmaj7', min: 'i VI III VII', plen: 1, evo: 0, poly: 0, chance: 0, ghost: 0, dyn: 2, line: '0.~0~7.8.9 8.~0~10.8.8|0.~-4~7.8.9 8.~-4~12.8.8|0.~-5~7.8.9 8.~-5~10.8.8|0.~-2~5.8.9 8.~-2~14.8.8|0.~0~7.8.9 8.~0~15.8.8|0.~-4~7.8.9 8.~-4~12.8.8|0.~-7~8.8.9 8.~-7~12.8.8|0.~-2~5.8.9 8.~-2~14.8.8', lv: 0, fx: [['verb', 26], ['ping', 10]]},
  /* (Build 81) the nine of round two */
  {name: 'SPECTRAL LINE', tech: 'SUB IN THREES', why: "One held sub with a rhythm drawn on top of it in threes: one clear figure.",
    bpm: 140, key: 4, mode: 1, eng: 0, snd: 'L302', shape: [5, 5, 5, 5], mono: true, octs: [0], dir: 'tune', drift: 0, cx: 1, cxv: 75, pat: 'straight', rate: 1, gate: 10, swing: 0, maj: 'Imaj7 IVmaj7', min: 'i VI III VII', plen: 1, evo: 0, poly: 0, chance: 0, ghost: 0, dyn: 0, line: '0.~0.16.9|0.~0.16.9|0.~-4.16.9|0.~-2.16.9|0.~0.16.9|0.~0.16.9|0.~-4.16.9|0.~-2.16.9', lv: 0, fx: []},
  {name: 'ODD LIGHT', tech: 'SLOW HOLLOW DRONE', why: "A calmer drone: a hollow side and an open side that change places so slowly you only notice when it is over.",
    bpm: 60, key: 4, mode: 1, eng: 1, snd: 'L313', shape: [5, 5, 5, 5], mono: false, octs: [0], dir: 'tune', drift: 0, cx: 1, cxv: 75, pat: 'straight', rate: 1, gate: 10, swing: 0, maj: 'Imaj7 IVmaj7', min: 'i VI III VII', plen: 1, evo: 0, poly: 0, chance: 0, ghost: 0, dyn: 0, line: '0.~0~7~14.16.8|0.~0~7~14.16.8|0.~0~7~14.16.8|0.~0~7~14.16.8|0.~-4~7~14.16.8|0.~-4~7~14.16.8|0.~-4~7~14.16.8|0.~-4~7~14.16.8', lv: 0, fx: [['verb', 30]]},
  {name: 'NYLON AND SNOW', tech: 'GUITAR OVER A PAD', why: "A real nylon guitar, and a soft glow that rises with every string. A sister for HARP AND HAZE.",
    bpm: 80, key: 2, mode: 1, eng: 1, snd: 'L309', shape: [5, 5, 5, 5], mono: false, octs: [0], dir: 'tune', drift: 0, cx: 4, cxv: 75, pat: 'straight', rate: 1, gate: 10, swing: 0, maj: 'Imaj7 IVmaj7', min: 'i VI III VII', plen: 1, evo: 0, poly: 0, chance: 0, ghost: 0, dyn: 6, line: '0.~0.2.9 2.~7.2.7 4.~12.2.8 6.~15.2.7 8.~12.2.8 10.~15.2.7 12.~7.2.8 14.~12.2.7|0.~0.2.9 2.~7.2.7 4.~14.2.8 6.~15.2.7 8.~14.2.8 10.~15.2.7 12.~7.2.8 14.~14.2.7|0.~-4.2.9 2.~8.2.7 4.~12.2.8 6.~15.2.7 8.~12.2.8 10.~15.2.7 12.~8.2.8 14.~12.2.7|0.~-4.2.9 2.~8.2.7 4.~14.2.8 6.~15.2.7 8.~14.2.8 10.~15.2.7 12.~8.2.8 14.~14.2.7|0.~0.2.9 2.~7.2.7 4.~12.2.8 6.~15.2.7 8.~12.2.8 10.~15.2.7 12.~7.2.8 14.~12.2.7|0.~0.2.9 2.~7.2.7 4.~14.2.8 6.~15.2.7 8.~14.2.8 10.~15.2.7 12.~7.2.8 14.~14.2.7|0.~-4.2.9 2.~8.2.7 4.~12.2.8 6.~15.2.7 8.~12.2.8 10.~15.2.7 12.~8.2.8 14.~12.2.7|0.~-4.2.9 2.~8.2.7 4.~14.2.8 6.~15.2.7 8.~14.2.8 10.~15.2.7 12.~8.2.8 14.~14.2.7', lv: 0, fx: [['verb', 32]]},
  {name: 'LAMP HOUSE', tech: 'LATE NIGHT KEYS', why: "A dark, steady electric piano with no wobble in it. Two chords, late at night.",
    bpm: 78, key: 0, mode: 1, eng: 1, snd: 'L311', shape: [5, 5, 5, 5], mono: false, octs: [0], dir: 'tune', drift: 0, cx: 2, cxv: 75, pat: 'straight', rate: 1, gate: 9, swing: 2, maj: 'Imaj7 IVmaj7', min: 'i VI III VII', plen: 1, evo: 0, poly: 0, chance: 0, ghost: 0, dyn: 5, line: '0.~0~7~14~15.6.9 7.~0~7~14~15.3.7 11.~7~14~15.4.7|0.~0~7~14~15.6.9 7.~0~7~14~15.3.7 12.~7~12~15.4.8|0.~-4~3~7~14.6.9 7.~-4~3~7~14.3.7 11.~3~7~14.4.7|0.~-4~3~7~14.6.9 7.~-4~3~7~14.3.7 12.~3~7~12.4.8|0.~0~7~14~15.6.9 7.~0~7~14~15.3.7 11.~7~14~15.4.7|0.~0~7~14~15.6.9 7.~0~7~14~15.3.7 12.~7~12~15.4.8|0.~-4~3~7~14.6.9 7.~-4~3~7~14.3.7 11.~3~7~14.4.7|0.~-4~3~7~14.6.9 7.~-4~3~7~14.3.7 12.~3~7~12.4.8', lv: 0, fx: [['verb', 24]]},
  {name: 'BACKWARD ROOMS', tech: 'PIANO, THEN BACK', why: "The felt piano lands and rings, then two short breaths backwards pull you into the next bar.",
    bpm: 76, key: 9, mode: 1, eng: 1, snd: 'L307', shape: [5, 5, 5, 5], mono: false, octs: [0], dir: 'tune', drift: 0, cx: 1, cxv: 75, pat: 'straight', rate: 1, gate: 10, swing: 0, maj: 'Imaj7 IVmaj7', min: 'i VI III VII', plen: 1, evo: 0, poly: 0, chance: 0, ghost: 0, dyn: 0, line: '0.~0~7~14~15.16.8|0.~0~7~14~15.16.8|0.~-4~3~7~14.16.8|0.~-4~3~7~14.16.8|0.~0~7~14~15.16.8|0.~0~7~14~15.16.8|0.~-4~3~7~14.16.8|0.~-4~3~7~14.16.8', lv: 0, fx: [['verb', 34]]},
  {name: 'LOOM', tech: 'WOVEN CHORD', why: "A weave made only of octaves of the chord you hold, so nothing rubs. One chord, two hidden players.",
    bpm: 112, key: 2, mode: 1, eng: 1, snd: 'L308', shape: [5, 5, 5, 5], mono: false, octs: [0], dir: 'tune', drift: 0, cx: 1, cxv: 75, pat: 'straight', rate: 1, gate: 10, swing: 0, maj: 'Imaj7 IVmaj7', min: 'i VI III VII', plen: 1, evo: 0, poly: 0, chance: 0, ghost: 0, dyn: 0, line: '0.~0~7~15.16.8|0.~0~7~15.16.8|0.~0~7~15.16.8|0.~0~7~15.16.8|0.~-4~3~12.16.8|0.~-4~3~12.16.8|0.~-4~3~12.16.8|0.~-4~3~12.16.8', lv: 0, fx: [['verb', 24], ['ping', 8]]},
  {name: 'RAIN ON STEEL', tech: 'ZITHER ROLL', why: "A real dan tranh, a Vietnamese zither with steel strings, over two chords.",
    bpm: 92, key: 9, mode: 1, eng: 2, snd: 'L315', shape: [5, 5, 5, 5], mono: false, octs: [0], dir: 'tune', drift: 0, cx: 3, cxv: 75, pat: 'straight', rate: 1, gate: 9, swing: 0, maj: 'Imaj7 IVmaj7', min: 'i VI III VII', plen: 1, evo: 0, poly: 0, chance: 0, ghost: 0, dyn: 6, line: '0.~0.2.9 3.~7.2.8 6.~12.2.8 10.~15.2.9 12.~14.2.7 14.~7.2.7|0.~0.2.9 3.~7.2.8 6.~12.2.8 10.~19.2.9 12.~15.2.7 14.~14.2.7|0.~-4.2.9 3.~8.2.8 6.~12.2.8 10.~15.2.9 12.~14.2.7 14.~8.2.7|0.~-4.2.9 3.~8.2.8 6.~12.2.8 10.~19.2.9 12.~15.2.7 14.~14.2.7|0.~0.2.9 3.~7.2.8 6.~12.2.8 10.~15.2.9 12.~14.2.7 14.~7.2.7|0.~0.2.9 3.~7.2.8 6.~12.2.8 10.~19.2.9 12.~15.2.7 14.~14.2.7|0.~-4.2.9 3.~8.2.8 6.~12.2.8 10.~15.2.9 12.~14.2.7 14.~8.2.7|0.~-4.2.9 3.~8.2.8 6.~12.2.8 10.~19.2.9 12.~15.2.7 14.~14.2.7', lv: 0, fx: [['verb', 30], ['ping', 8]]},
  {name: 'OLD POSTCARD', tech: 'FINGERPICKED TUNE', why: "A real nylon guitar, played whole: a small fingerpicked tune.",
    bpm: 82, key: 4, mode: 1, eng: 2, snd: 'L317', shape: [5, 5, 5, 5], mono: false, octs: [0], dir: 'tune', drift: 0, cx: 3, cxv: 75, pat: 'straight', rate: 1, gate: 10, swing: 0, maj: 'Imaj7 IVmaj7', min: 'i VI III VII', plen: 1, evo: 0, poly: 0, chance: 0, ghost: 0, dyn: 6, line: '0.~0~12.3.9 3.~7.2.7 5.~15.3.8 8.~19.3.9 11.~12.2.7 13.~7.3.7|0.~0~12.3.9 3.~7.2.7 5.~15.3.8 8.~14.3.9 11.~12.2.7 13.~7.3.7|0.~-4~12.3.9 3.~3.2.7 5.~15.3.8 8.~19.3.9 11.~12.2.7 13.~3.3.7|0.~-4~12.3.9 3.~3.2.7 5.~14.3.8 8.~10.3.9 11.~12.2.7 13.~3.3.7|0.~0~12.3.9 3.~7.2.7 5.~15.3.8 8.~19.3.9 11.~12.2.7 13.~7.3.7|0.~0~12.3.9 3.~7.2.7 5.~15.3.8 8.~14.3.9 11.~12.2.7 13.~7.3.7|0.~-4~12.3.9 3.~3.2.7 5.~15.3.8 8.~19.3.9 11.~12.2.7 13.~3.3.7|0.~-4~12.3.9 3.~3.2.7 5.~14.3.8 8.~10.3.9 11.~12.2.7 13.~3.3.7', lv: 0, fx: [['verb', 26]]},
  {name: 'TALKING GLASS', tech: 'CHOPPED VOWELS', why: "One held note, chopped into vowels. Every slice stays on its own note, so nothing leaves the chord.",
    bpm: 94, key: 3, mode: 1, eng: 2, snd: 'L316', shape: [5, 5, 5, 5], mono: false, octs: [0], dir: 'tune', drift: 0, cx: 1, cxv: 75, pat: 'straight', rate: 1, gate: 10, swing: 0, maj: 'Imaj7 IVmaj7', min: 'i VI III VII', plen: 1, evo: 0, poly: 0, chance: 0, ghost: 0, dyn: 0, line: '0.~0~7.16.8|0.~0~7.16.8|0.~-4~3.16.8|0.~-4~3.16.8|0.~0~7.16.8|0.~0~7.16.8|0.~-4~3.16.8|0.~-4~3.16.8', lv: 0, fx: [['verb', 22], ['ping', 10]]}
];
/* (Build 72) shown best rated first within each engine, as the ENGINE's sounds are. Round 2, 12-21 */
const FAC_ORDER = ['GRAPHITE', 'TIDAL LOCK', 'SPLIT ATOM', 'BINARY STAR', 'SULFUR MOON', 'SPECTRAL LINE', 'MIDNIGHT SEQUENCE', 'LOW CLOUD', 'COPPER COIL', 'SOLAR NOON', 'LOCKED ORBIT', 'DEEP SAND', 'LOW TIDE DUB', 'FULL CIRCLE', 'PRIME SILENCE', 'THIRTEEN STEPS', 'GLITTER ENGINE', 'COLD MAGMA', 'FALLING GONG',
  'HARP AND HAZE', 'ODD LIGHT', 'NYLON AND SNOW', 'CUT TINES', 'SALT FLATS', 'LAMP HOUSE', 'BACKWARD ROOMS', 'LOOM', 'SIX CORNERS', 'EVENING STATION', 'HARMATTAN', 'SKY CHAPEL', 'KING TIDE', 'BACK BOOTH', 'CELL GARDEN', 'SUN ON WATER', 'HOMEWARD', 'MALLET WHEEL', 'DAPPLED', 'OZONE STRINGS', 'SATIN SKY', 'SUNKEN LIGHT',
  'SODIUM LIGHT', 'RAIN ON STEEL', 'OLD POSTCARD', 'PRISM LADDER', 'HOLLOW DROP', 'TALKING GLASS', 'SLIPPING HANDS', 'DUST AND STRINGS', 'MIRROR SERIES', 'LIQUID HOURS', 'TERRACE DUSK', 'SEARCHLIGHT', 'STREET CANON', 'PLAIN HUNT', 'ROOFTOP PIANO', 'RUBBER MOON', 'STITCHWORK', 'COIN OP CHORDS', 'SHIFTING SAND'];
FACTORY.sort((a, b) => FAC_ORDER.indexOf(a.name) - FAC_ORDER.indexOf(b.name));
FACTORY.forEach(f => { f.snd = slotOfB(f.eng, f.snd) });   // (Build 66) to the ENGINE's 33 (GLITTER ENGINE and CHASE IN FIVE: COMET → LIQUID ROLL · MERCURY THREAD: MOBIUS → LASER)
/* THE TEST SEQUENCES (Build 66, Zac 12-18: "In the engine, there needs to be a test button ... X to be test. And what that should do, test, you should
   create the absolute best in the universe example of this arpeggio in a badass or beautiful setting. Make its dream sequence possible with that test
   button. And that will show me the true strength of these assets" · "more sauce on it. Personality, teenage engineering, hip-hop, drum and bass"):
   one dream sequence for every sound, [engine][sound], written like a FACTORY preset — and no drums (Zac 12-18: "no DRUMS ON MY TEST grooves": TEST turns
   the drums off while it plays, and gives yours back after). First pass, before the ratings: each one is a guess at that sound's best setting, to be tuned by ear. */
const SHOWCASE = [
  [ // ───────── BASS ─────────
    {name: 'ACID HOUSE ROLLER', tech: 'ACID LINE OVER HOUSE', bpm: 126, octs: [0], dir: 'acid', drift: 1, seed: 3, cx: 5, pat: 'straight', rate: 1, gate: 3, swing: 2, maj: 'I IV V IV', min: 'DORIAN VAMP', lv: -1, fx: [['delay', 14], ['dist', 6]]},
    {name: 'MIRROR BALL', tech: 'OCTAVE BOOGIE', bpm: 114, octs: [0], dir: 'munich', drift: 1, seed: 2, cx: 3, pat: 'sync', rate: 1, gate: 4, swing: 3, maj: 'DOO-WOP', min: 'DORIAN VAMP', lv: -1, fx: [['wah', 10]]},
    {name: 'WAREHOUSE MACHINE', tech: 'BERLIN TECHNO', bpm: 132, octs: [0], dir: 'berlin', drift: 2, seed: 7, cx: 3, pat: 'straight', rate: 1, gate: 4, swing: 0, maj: 'CANON', min: 'i VI III VII', lv: -1, fx: [['phase', 12], ['verb', 10]]},
    {name: 'SLOW 808', tech: 'HIP HOP 808', bpm: 84, octs: [0], dir: 'updown', drift: 0, seed: 1, cx: 1, pat: 'dotted', rate: 0, gate: 9, swing: 4, maj: 'I V vi IV', min: 'DORIAN VAMP', lv: -2, fx: [['dist', 6]]},
    {name: 'LIQUID SUB', tech: 'DNB SUB', bpm: 172, octs: [0], dir: 'updown', drift: 0, seed: 1, cx: 2, pat: 'straight', rate: 0, gate: 8, swing: 0, maj: 'Imaj7 IVmaj7', min: 'DORIAN VAMP', lv: -1, fx: [['verb', 6]]},
    {name: 'SUNDAY THUMB', tech: 'NEO-SOUL BASS', bpm: 92, octs: [0], dir: 'thumb', drift: 0, seed: 1, cx: 2, pat: 'swing', rate: 1, gate: 6, swing: 3, maj: 'ii V I', min: 'DORIAN VAMP', ghost: 1, lv: -1, fx: [['wah', 8]]},
    {name: 'DEEP ORGAN', tech: 'DEEP HOUSE ORGAN BASS', bpm: 121, octs: [0], dir: 'stages', drift: 1, seed: 40, cx: 3, pat: 'sync', rate: 1, gate: 5, swing: 2, maj: 'ROYAL ROAD', min: 'DORIAN VAMP', lv: 0, fx: [['verb', 8]]},
    {name: 'DESERT DAWN', tech: 'ORGANIC HOUSE ROLL', bpm: 120, octs: [0], dir: 'climb', drift: 2, seed: 1, cx: 3, pat: 'gallop', rate: 1, gate: 5, swing: 2, maj: 'I V vi IV', min: 'ANDALUSIAN', lv: 0, fx: [['delay', 18], ['verb', 10]]},
    {name: 'G-FUNK GLIDE', tech: 'SOUL GLIDE', bpm: 94, octs: [0], dir: 'updown', drift: 0, seed: 1, cx: 2, pat: 'swing', rate: 1, gate: 7, swing: 4, maj: 'ii V I', min: 'ii V i', lv: -1, fx: [['verb', 6]]},
    {name: 'REESE TUNNEL', tech: 'DNB REESE', bpm: 174, octs: [0], dir: 'converge', drift: 0, seed: 1, cx: 2, pat: 'straight', rate: 0, gate: 10, swing: 0, maj: 'I V vi IV', min: 'DORIAN VAMP', lv: -3, fx: [['phase', 18]]},
    {name: 'DUB CHAMBER', tech: 'DUB TECHNO SUB', bpm: 118, octs: [0], dir: 'phase', drift: 2, seed: 1, cx: 2, pat: 'straight', rate: 1, gate: 6, swing: 0, maj: 'Imaj7 IVmaj7', min: 'DORIAN VAMP', lv: -1, fx: [['delay', 20], ['verb', 14]]},
    {name: 'HALFTIME GROWL', tech: 'NEURO HALF TIME', bpm: 170, octs: [0], dir: 'acid', drift: 1, seed: 11, cx: 4, pat: 'straight', rate: 1, gate: 4, swing: 0, maj: 'I IV V IV', min: 'ANDALUSIAN', lv: -2, fx: [['dist', 10]]},
    {name: 'BASEMENT WALK', tech: 'UPRIGHT WALKING BASS', bpm: 90, octs: [0], dir: 'updown', drift: 0, seed: 1, cx: 1, pat: 'swing', rate: 1, gate: 8, swing: 4, maj: 'ii V I', min: 'ii V i', lv: 0, fx: [['verb', 10]]},
  ],
  [ // ───────── BEDS ─────────
    {name: 'CHORD MEMORY', tech: 'DUB TECHNO CHORD', bpm: 120, octs: [0], dir: 'chord', drift: 0, seed: 1, cx: 1, pat: 'sync', rate: 1, gate: 1, swing: 0, maj: 'ii V I', min: 'DORIAN VAMP', lv: 3, fx: [['ping', 30], ['djf', -40], ['verb', 20]]},
    {name: 'GLASS GARAGE', tech: '2-STEP GLASS', bpm: 132, octs: [0, 1], dir: 'euclid', drift: 1, seed: 13, cx: 3, pat: 'swing', rate: 1, gate: 4, swing: 3, maj: 'Imaj7 IVmaj7', min: 'DORIAN VAMP', lv: 1, fx: [['ping', 18], ['verb', 20]]},
    {name: 'CATHEDRAL', tech: 'CINEMATIC CHOIR', bpm: 80, octs: [0, 1], dir: 'updownin', drift: 1, seed: 1, cx: 2, pat: 'straight', rate: 0, gate: 9, swing: 0, maj: 'ROYAL ROAD', min: 'i VI III VII', ghost: 6, lv: 2, fx: [['verb', 40]]},
    {name: 'NEON HORIZON', tech: 'SYNTHWAVE STRINGS', bpm: 92, octs: [0, 1], dir: 'updown', drift: 1, seed: 1, cx: 3, pat: 'straight', rate: 1, gate: 7, swing: 0, maj: 'ROYAL ROAD', min: 'ANDALUSIAN', lv: 2, fx: [['phase', 20], ['verb', 26]]},
    {name: 'RAINY WINDOW', tech: 'LO-FI TINE PIANO', bpm: 84, octs: [0, 1], dir: 'pinky', drift: 0, seed: 1, cx: 3, pat: 'swing', rate: 1, gate: 5, swing: 5, maj: 'ii V I', min: 'DORIAN VAMP', chance: 1, lv: 2, fx: [['trem', 12], ['verb', 14]]},
    {name: 'NIGHT TRAIN', tech: 'ROLLED ANALOG KEYS', bpm: 84, octs: [0, 1], dir: 'updown', drift: 0, seed: 1, cx: 4, pat: 'straight', rate: 1, gate: 8, swing: 0, maj: 'ROYAL ROAD', min: 'i VI III VII', lv: 1, fx: [['verb', 22], ['ping', 8]]},
    {name: 'FIRST LIGHT', tech: 'AMBIENT DRIFT', bpm: 70, octs: [0, 1], dir: 'phase', drift: 3, seed: 1, cx: 3, pat: 'straight', rate: 0, gate: 7, swing: 0, maj: 'ROYAL ROAD', min: 'AEOLIAN CADENCE', ghost: 8, lv: 0, fx: [['verb', 40]]},
    {name: 'BEDROOM TAPE', tech: 'LO-FI HIP HOP PAD', bpm: 78, octs: [0, 1], dir: 'updown', drift: 1, seed: 1, cx: 3, pat: 'swing', rate: 1, gate: 5, swing: 4, maj: 'CANON', min: 'i VI III VII', chance: 1, lv: 2, fx: [['djf', -50], ['verb', 18], ['crush', 4]]},
    {name: 'RIVER STONES', tech: 'ORGANIC DOWNTEMPO', bpm: 98, octs: [0, 1], dir: 'euclid', drift: 1, seed: 30, cx: 4, pat: 'broken', rate: 1, gate: 5, swing: 2, maj: 'Imaj7 IVmaj7', min: 'DORIAN VAMP', lv: 1, fx: [['ping', 16], ['verb', 18]]},
    {name: 'PAISLEY TAPE', tech: 'TAPE FLUTE PSYCH', bpm: 88, octs: [0, 1], dir: 'updown', drift: 1, seed: 1, cx: 3, pat: 'straight', rate: 1, gate: 6, swing: 2, maj: 'ROYAL ROAD', min: 'ANDALUSIAN', lv: 2, fx: [['flang', 8], ['verb', 24]]},
    {name: 'LATE SET', tech: 'NEO-SOUL KEYS', bpm: 90, octs: [0], dir: 'chord', drift: 0, seed: 1, cx: 2, pat: 'dotted', rate: 1, gate: 4, swing: 4, maj: 'ii V I', min: 'DORIAN VAMP', lv: 2, fx: [['trem', 14], ['verb', 12]]},
    {name: 'GREEN CATHEDRAL', tech: 'LUSH DOWNTEMPO', bpm: 90, octs: [0, 1], dir: 'loops', drift: 2, seed: 22, cx: 3, pat: 'straight', rate: 0, gate: 8, swing: 0, maj: 'Imaj7 IVmaj7', min: 'DORIAN VAMP', lv: 2, fx: [['verb', 34], ['ping', 12]]},
    {name: 'BACKWARDS RAIN', tech: 'REVERSED LIQUID DNB', bpm: 170, octs: [0], dir: 'chord', drift: 0, seed: 1, cx: 1, pat: 'straight', rate: 0, gate: 6, swing: 0, maj: 'Imaj7 IVmaj7', min: 'DORIAN VAMP', lv: 2, fx: [['verb', 20]]},
  ],
  [ // ───────── LEAD ─────────
    {name: 'POCKET CHIP', tech: 'CHIP TRIG MACHINE', bpm: 128, octs: [0, 1], dir: 'trigs', drift: 2, seed: 9, cx: 3, pat: 'sync', rate: 1, gate: 3, swing: 0, maj: 'I V vi IV', min: 'i VI III VII', lv: 0, fx: [['crush', 6], ['ping', 14]]},
    {name: 'DUSTY KEYS', tech: 'LO-FI FELT PIANO', bpm: 80, octs: [0, 1], dir: 'cells', drift: 2, seed: 1, cx: 3, pat: 'swing', rate: 1, gate: 5, swing: 4, maj: 'Imaj7 IVmaj7', min: 'DORIAN VAMP', chance: 1, lv: 0, fx: [['djf', -30], ['verb', 18]]},
    {name: 'TALKING GARAGE', tech: 'GARAGE VOWELS', bpm: 122, octs: [0, 1], dir: 'euclid', drift: 1, seed: 21, cx: 3, pat: 'sync', rate: 1, gate: 3, swing: 2, maj: 'I V vi IV', min: 'ANDALUSIAN', lv: 0, fx: [['ping', 16], ['verb', 12]]},
    {name: '8-BIT CYPHER', tech: 'CHIPTUNE HIP HOP', bpm: 96, octs: [0, 1], dir: 'grid', drift: 2, seed: 6, cx: 4, pat: 'swing', rate: 1, gate: 4, swing: 4, maj: 'I V vi IV', min: 'ANDALUSIAN', lv: -1, fx: [['crush', 4], ['ping', 12]]},
    {name: 'BELL GARDEN', tech: 'GARAGE BELLS', bpm: 132, octs: [0, 1], dir: 'infinity', drift: 3, seed: 65, cx: 4, pat: 'swing', rate: 1, gate: 4, swing: 3, maj: 'I V vi IV', min: 'i VI III VII', lv: -1, fx: [['ping', 16], ['verb', 18]]},
    {name: 'ROOFTOP ANTHEM', tech: 'PIANO HOUSE', bpm: 124, octs: [0], dir: 'chord', drift: 0, seed: 1, cx: 3, pat: 'dotted', rate: 1, gate: 3, swing: 2, maj: 'ROYAL ROAD', min: 'i VI III VII', lv: 1, fx: [['verb', 14]]},
    {name: 'SPAGHETTI WHISTLE', tech: 'WHISTLE MEMORY', bpm: 100, octs: [0, 1], dir: 'dejavu', drift: 2, seed: 11, cx: 3, pat: 'gallop', rate: 1, gate: 6, swing: 0, maj: 'CANON', min: 'ANDALUSIAN', lv: 0, fx: [['delay', 18], ['verb', 16]]},
    {name: 'FLUTE LOOP', tech: 'HALF TIME FLUTE', bpm: 140, octs: [0, 1], dir: 'updown', drift: 1, seed: 1, cx: 3, pat: 'straight', rate: 1, gate: 6, swing: 0, maj: 'I V vi IV', min: 'ANDALUSIAN', lv: 0, fx: [['verb', 18], ['delay', 12]]},
    {name: 'WEST COAST', tech: 'G-FUNK LEAD', bpm: 94, octs: [0, 1], dir: 'turing', drift: 2, seed: 5, cx: 3, pat: 'swing', rate: 1, gate: 6, swing: 4, maj: 'ii V I', min: 'ii V i', lv: -1, fx: [['verb', 10], ['delay', 10]]},
    {name: 'NYLON SUNRISE', tech: 'ORGANIC NYLON', bpm: 96, octs: [0, 1], dir: 'cells', drift: 2, seed: 1, cx: 4, pat: 'broken', rate: 1, gate: 5, swing: 2, maj: 'Imaj7 IVmaj7', min: 'DORIAN VAMP', lv: 0, fx: [['verb', 18], ['ping', 10]]},
    {name: 'MIDNIGHT HORN', tech: 'LO-FI FLUGELHORN', bpm: 86, octs: [0, 1], dir: 'updown', drift: 1, seed: 1, cx: 2, pat: 'swing', rate: 1, gate: 7, swing: 4, maj: 'ii V I', min: 'DORIAN VAMP', lv: 0, fx: [['verb', 16]]},
    {name: 'JUNGLE VIBES', tech: 'LIQUID JUNGLE VIBRAPHONE', bpm: 172, octs: [0, 1], dir: 'pinky', drift: 1, seed: 1, cx: 3, pat: 'straight', rate: 1, gate: 5, swing: 0, maj: 'Imaj7 IVmaj7', min: 'DORIAN VAMP', lv: 0, fx: [['crush', 3], ['verb', 18], ['ping', 10]]},
    {name: 'LAST LIGHT', tech: 'CINEMATIC CELLO', bpm: 84, octs: [0], dir: 'updown', drift: 1, seed: 1, cx: 2, pat: 'straight', rate: 0, gate: 10, swing: 0, maj: 'ROYAL ROAD', min: 'ANDALUSIAN', lv: 0, fx: [['verb', 26]]},
  ]].map((row, e) => row.map((f, s) => Object.assign({eng: e, snd: s, poly: 0, chance: 0, ghost: 0, test: true}, f)));

/* a FACTORY preset, exactly, at its own tempo (Build 67 audit: a roll no longer keeps yours) */
const lvTxt = v => (v > 0 ? '+' : '') + v + ' DB';
/* (Build 72, Zac 12-21: "all the keys that I just rated, I want those keys to stay") a preset plays in ITS OWN key and scale, whatever was played before: a TEST kept with A used to leave its key behind for every preset after it */
function applyFactory(f) { S.octOut = null; bridge = null; artOpen = true; homeOn = null; if (Number.isInteger(f.key)) S.key = f.key; if (f.mode === 0 || f.mode === 1) S.mode = f.mode; S.src = 0; S.lab = -1; S.drums = 0; S.presetName = f.name; S.userLoaded = -1;   // (Build 66, Zac 12-18: "I don't want drums on any of this stuff" — FACTORY, RANDOM and TEST play with the drums off)
  setBpm(f.bpm); S.level = f.lv || 0; au.setLevel(S.level);   // its own tempo (Build 58)
  S.lvl78 = lvlOk(f.lvl78) || [0, 0];   // (Build 78) a FACTORY preset's or TEST's own level (LV78_FAC); anything else dealt as a preset is on the new scale
  const ps = T.progsFor(S.mode), nm = S.mode ? f.min : f.maj,   pi = T.progIndex(S.mode, nm); stashOwn(); S.progIdx = pi >= 0 ? pi : 0; applyProg();
  S.engine = f.eng; S.sound[S.engine] = f.snd; S.shape[S.engine][S.sound[S.engine]] = (f.shape || [5, 5, 5, 5]).slice(); S.cx = f.cx; S.cxOld = !(f.cxv >= 75); S.clkOld = f.dial78clock !== 1; S.swLock = 0; S.swOld = false; S.chOld = f.dial78rhythm !== 1; S.chLock = f.chLock === true; S.gtLock = f.dial78rhythm === 1 ? f.gtLock === true : f.gate !== undefined && f.gate !== 5; S.lnLock = f.dial78rhythm === 1 ? f.lnLock === true : [2, 4, 8].includes(f.plen); S.accLock = f.accLock === true; S.chNew = f.chNew === true || !((f.take || 1) > 1 || f.evo || f.life); S.rate = f.rate; S.gate = f.gate; S.swing = f.swing || 0;
  S.dir = Math.max(0, R.dirIndex(f.dir)); S.pattern = Math.max(0, R.PATTERNS.findIndex(p => p.id === f.pat));
  { const st = typeof f.steps === 'string' && /^[01]+$/.test(f.steps) && f.steps.length === R.PATTERNS[S.pattern].grid ? f.steps : ''; S.user = !!st; if (st) { S.ustep = [...st].map(Number); S.ubase = S.pattern; S.ucx = int(f.ucx, 1, 8, S.cx) } S.step78 = f.step78 === true }   // (Build 72) a preset with its own steps · (Build 78) and the level they were written at, and their step tones (as a save's)
  S.life = lifeOf(f); S.line = lineOk(f.line); S.machSeed = f.seed || (S.line ? lineSeed(S.line) : 1); /* (Build 79) a preset or a TEST may carry the phrase it plays on TUNE (lineOk); no seed written: that phrase */ S.var78 = Number.isInteger(f.var78) ? f.var78 : S.machSeed; S.one78 = f.one78 === true; S.take = f.take || 1; S.was = f.was === 71 ? 71 : 0; S.wasD = S.was ? f.drift || 0 : 0; S.wasE = S.was ? f.evo || 0 : 0; S.wasW = S.was && f.dir === 'walk' ? 1 : 0; mst.key = ''; pickNew(); figRestart(); S.plen = [2, 4, 8].includes(f.plen) ? f.plen : 1; S.poly = f.poly || 0; S.chance = f.chance || 0; S.ghost = f.ghost || 0; S.ghAmt = f.ghAmt || 10; S.ghRate = f.ghRate || 1; S.ghost2 = f.ghost2 || 0; S.ghAmt2 = f.ghAmt2 || 10; S.ghRate2 = f.ghRate2 || 1; S.dyn = f.dyn || 0; S.pedal = f.pedal ? 1 : 0;
  S.mono[f.eng][f.snd] = (f.mono === undefined ? monoDef(f.eng, f.snd) : f.mono) ? 1 : 0;   // (Build 66 audit) no voice written: the sound's own   // (Build 56) its voice and its keyboards, as designed
  S.bass = f.bass || 0; S.bdry = !S.bass || f.bdry === true; /* (Build 82) */ S.bmv = f.bmv !== undefined ? f.bmv : f.bass === 1 ? 0 : 2; S.bln = f.bln || 0; if (Number.isInteger(f.bsnd)) S.bassSnd = f.bsnd; if (S.engine && S.bass && f.bshape) S.shape[0][S.bassSnd] = f.bshape.slice();   // (Build 73) · (Build 77) the bass sound's dials as the preset was kept (they stayed wherever they stood: the same preset, another bass); a preset kept before names none and leaves them, as it always played
  S.octLock = [0, 1, 2].map(q => Array.isArray(f.octLock) && Number.isInteger(f.octLock[q]) && f.octs && f.octLock[q] === f.octs[q] ? f.octLock[q] : null);   // (Build 75) see octSettle
  if (f.octs) { S.octs = [0, 1, 2].map(q => f.octs[q] === undefined ? null : f.octs[q]); S.octSel = 0; S.octMem = [0, 1, 2].map(q => f.octs[q] === undefined ? f.octs[0] + q : f.octs[q]) } else loadRange(); S.kb78 = f.kb78 === true; S.dial78sound = f.dial78sound !== false; soundSwitch();   /* (Build 78) every FACTORY preset and TEST reads its keyboards as it was rated (kbTurn) · its ATTACK as rated (an edit kept before Build 78 is marked so: facApplyEdits) */
  S.evo78 = evoOldOf(f); S.evo80 = evo80Of(f);   // (Build 78) an edit kept with EVOLUTION before Build 78 (no evo79) plays it as it was made
  for (const r in AU.RACKS) AU.RACKS[r].fx.forEach(x => { if (au.wets[x.id] !== 0) au.setWet(x.id, 0) }); fxDefaults(f);   // what was on rings out · (Build 69) every dial of EFFECTS as designed
  if (f.fxd) for (const k in f.fxd) au.setFx(k, f.fxd[k]); if (f.fxe) for (const u in f.fxe) au.setEvo(u, f.fxe[u]);   // (Build 76) but for the ones it was kept with, and EVOLUTION
  for (const [id, v] of f.fx) au.setWet(id, v);   // (Build 77) rackSel is no longer written here: nothing reads it, and an effect past its rack's third place left it outside the range a save is read with
  S.slot = 0; S.auto = f.auto === true && S.slots.length > 1; chordBars = 0; if (S.auto && Array.isArray(f.cbars)) S.cbars = S.slots.map((_, i) => Number.isInteger(f.cbars[i]) ? Math.max(1, Math.min(16, f.cbars[i])) : barsOf(i)); cxSettle(); chSettle(); facBecame[facNorm(f)] = facNorm(presetOf(f)) }   // ONE chord (Zac 12-16: "dont AUTOMATICALLY do chord progressions unless people choose that"); AUTO is yours to turn on · (Build 74, Zac 12-23) unless the preset was kept with AUTO: then its chords step on, each for the bars it was given (the randomizer deals it that way too)
/* FACTORY EDITS — a DEVELOPER tool (Build 66: a preset tuned by ear can be saved where it stands, so every deal of the randomizer ends up
   fully dialled in; the tool may be taken away before release). Load a FACTORY preset, change it, come back to it on PRESETS › FACTORY: A reads SAVE,
   and A twice writes what you hear over that preset — its tempo, engine, sound and dials, voice, keyboards, level, direction, groove, rate, gate,
   swing, drift, the progression for the scale you are in, poly, chance, ghost and every effect level its key and scale (the other scale's progression
   stays as it was). The randomizer then uses it too. Kept in the browser; on the artifact they are also written to its database,
   and on a handheld to its log (ARPCADE FACTORY SAVE); they are read back and written into the game for good. */
FACTORY.forEach(f => { f.lvl78 = lvlPre(f, LV78_FAC[f.name]) });   // (Build 78) each preset's own level, written into it (an edit kept before Build 78 holds none, and plays as loud as it was kept: facApplyEdits)
const FAC_EDIT_KEY = 'arpcade.factory.edits.v1', FAC_ORIG = JSON.parse(JSON.stringify(FACTORY));
const FAC_FIELDS = ['lvl78', 'bpm', 'key', 'mode', 'eng', 'snd', 'shape', 'mono', 'octs', 'dir', 'drift', 'seed', 'cx', 'pat', 'rate', 'gate', 'swing', 'maj', 'min', 'poly', 'chance', 'ghost', 'ghAmt', 'ghRate', 'ghost2', 'ghAmt2', 'ghRate2', 'dyn', 'evo', 'plen', 'lv', 'fx', 'steps', 'take', 'was', 'bass', 'bsnd', 'bshape', 'bmv', 'bln', 'bdry', 'auto', 'cbars', 'cxv', 'octLock', 'accLock', 'chNew', 'fxd', 'fxe', 'dial78clock', 'ucx', 'step78', 'var78', 'one78', 'kb78', 'dial78sound', 'foldOld', 'resOld', 'evo79', 'evo81', 'dial78rhythm', 'chLock', 'gtLock', 'lnLock', 'line'];
let facEdits = (() => { try { const o = JSON.parse(localStorage.getItem(FAC_EDIT_KEY) || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {} } catch (e) { return {} } })();
/* (Build 66 audit) an edit read back from storage or the artifact's shared copy is checked field by field before it can reach the instrument: a value
   out of range or of the wrong kind is left as designed, and an effect the game no longer has is dropped */
function edSafe(e, k) { const v = e[k], n = x => typeof x === 'number' && Number.isFinite(x), inr = (x, a, b) => n(x) && x >= a && x <= b;
  switch (k) { case 'eng': return Number.isInteger(v) && inr(v, 0, 2); case 'snd': case 'bsnd': return Number.isInteger(v) && inr(v, 0, NSOUND.length - 1); case 'bass': return Number.isInteger(v) && inr(v, 0, 4); case 'bdry': return v === true; case 'bmv': return Number.isInteger(v) && inr(v, 0, 5); case 'bln': return Number.isInteger(v) && inr(v, 0, 4); case 'bpm': return inr(v, 30, 300); case 'key': return Number.isInteger(v) && inr(v, 0, 11); case 'mode': return v === 0 || v === 1; case 'cx': return Number.isInteger(v) && inr(v, 1, 8);
    case 'shape': case 'bshape': return Array.isArray(v) && v.length >= 4 && v.length <= SHAPE_DEF.length && v.every((x, q) => inr(x, 0, 10) && (Number.isInteger(x) || Number.isInteger(x * 2) && shHalf(k === 'shape' ? e.eng : 0, k === 'shape' ? e.snd : e.bsnd, q)));   /* (Build 78) a half only where that sound's dial steps in halves (shHalf) */ case 'fx': return Array.isArray(v) && v.every(x => Array.isArray(x) && typeof x[0] === 'string' && x[0] in au.wets && inr(x[1], x[0] === 'djf' ? -100 : 0, 100));
    case 'octs': return Array.isArray(v) && v.length >= 1 && v.length <= 3 && v.every(x => x === null || (Number.isInteger(x) && inr(x, -3, 3))) && v.some(x => x !== null);
    case 'ghAmt': case 'ghAmt2': return Number.isInteger(v) && inr(v, 1, 10); case 'ghRate': case 'ghRate2': return Number.isInteger(v) && inr(v, 1, 4); case 'ghost2': return Number.isInteger(v) && inr(v, 0, 9);
    case 'lv': return inr(v, -12, 6); case 'rate': case 'gate': case 'swing': case 'poly': case 'chance': case 'ghost': case 'dyn': case 'drift': case 'seed': { const top = {rate: R.RATES.length - 1, gate: R.GATES.length - 1, swing: R.SWINGS.length - 1, poly: 3, chance: 10, ghost: 9, dyn: 10, drift: 10, seed: 2e9}; return Number.isInteger(v) && inr(v, k === 'seed' ? 1 : 0, top[k]) }   /* (Build 67 audit) each inside its own control's range (they were all let through up to 999: a RATE of 7 stopped the picture and the sound), a whole-number engine, at least one keyboard on, no effect below zero but the FILTER, a progression the game has */
    case 'fxd': case 'fxe': { const top = k === 'fxe' ? null : AU.FXP_DEF; return isObj(v) && Object.keys(v).every(q => Number.isInteger(v[q]) && (top ? q in top && inr(v[q], 0, AU.FXP_MAX[q] || 10) : q in au.evo && inr(v[q], 0, 100))) }   /* (Build 76) the effects' shaping dials away from home, and EVOLUTION */
    case 'auto': return v === true || v === false; case 'cbars': return Array.isArray(v) && v.length >= 1 && v.length <= 8 && v.every(x => Number.isInteger(x) && inr(x, 1, 16));   /* (Build 74) AUTO and each chord's bars, kept with the preset */
    case 'evo': return Number.isInteger(v) && inr(v, 0, 10); case 'ucx': return Number.isInteger(v) && inr(v, 1, 8); case 'step78': case 'one78': case 'kb78': case 'dial78sound': case 'foldOld': case 'resOld': case 'chLock': case 'gtLock': case 'lnLock': return v === true || v === false; case 'var78': return Number.isInteger(v) && inr(v, 1, 2e9); case 'take': return Number.isInteger(v) && inr(v, 1, 99); case 'was': return v === 0 || v === 71; case 'plen': return [1, 2, 4, 8].includes(v); case 'steps': return typeof v === 'string' && /^[01]{0,16}$/.test(v);   /* (Build 69) EVOLUTION a whole number 0-10, LENGTH 1, 2, 4 or 8 bars */
    case 'dir': return R.DIRECTIONS.some(d => d.id === v) || (v === 'walk' && e.was === 71); case 'pat': return R.PATTERNS.some(p => p.id === v); case 'maj': case 'min': return T.progIndex(k === 'maj' ? 0 : 1, v) >= 0; case 'mono': return typeof v === 'boolean' || v === 0 || v === 1;
    case 'evo79': case 'evo81': return v === 1 || (Array.isArray(v) && v.every(q => q in au.evo));   // (Build 78) 1, or the kinds that keep EVOLUTION's old maths
    case 'line': return !!lineOk(v);   /* (Build 79) a preset's or a TEST's own written phrase */
    case 'lvl78': return !!lvlOk(v);   /* (Build 78) two dB values, within 24 */
    default: return v !== null && typeof v !== 'function' } }
/* (Build 80, Zac 12-26: "I'm gonna go through every single factory save and add bass where I think it should be … make that the new standard for the factory presets") THE PRESETS AS HE KEPT THEM: his own
   FACTORY SAVE of each, read in exactly as his copy reads it, so everyone hears what he saved. A newer save of his on his own copy still comes first */
const FAC_KEPT = {
  "BACK BOOTH": {"bpm":84,"key":8,"mode":0,"eng":1,"snd":10,"shape":[5,6,4,5,5,5,5,0,2],"mono":false,"octs":[0,1],"dir":"tune","cxv":75,"dial78clock":1,"dial78swing":1,"dial79beat":1,"dial78rhythm":1,"dial78fxdials":1,"foldOld":true,"resOld":true,"dial78sound":false,"octLock":[null,null,null],"accLock":false,"drift":1,"life":1,"seed":6,"take":1,"was":0,"cx":5,"pat":"straight","rate":1,"gate":5,"swing":0,"maj":"ROYAL ROAD","min":"DORIAN VAMP","poly":0,"chance":0,"ghost":0,"evo":1,"plen":1,"lv":3,"steps":"","bass":0,"auto":false,"lvl78":[-1.4,-5.3],"fx":[["djf",-8],["trem",14],["verb",14]],"sv":2,"st":3},
  "CELL GARDEN": {"bpm":116,"key":9,"mode":1,"eng":1,"snd":1,"shape":[5,5,5,5],"mono":false,"octs":[1],"dir":"cells","cxv":75,"dial78clock":1,"dial78swing":1,"dial79beat":1,"dial78rhythm":1,"gtLock":true,"lnLock":true,"dial78fxdials":1,"dial78sound":true,"octLock":[null,null,null],"accLock":false,"drift":3,"life":3,"seed":1,"take":1,"was":0,"cx":4,"pat":"straight","rate":1,"gate":3,"swing":0,"maj":"DOO-WOP","min":"i VI III VII","poly":0,"chance":0,"ghost":0,"evo":3,"plen":8,"lv":-2,"steps":"","bass":1,"bsnd":16,"bshape":[5,5,5,5],"bmv":2,"auto":false,"lvl78":[2.1,0],"fx":[["ping",14],["verb",20]],"sv":2,"st":3},
  "SUN ON WATER": {"bpm":72,"key":11,"mode":0,"eng":1,"snd":1,"shape":[5,4,3,7],"mono":false,"octs":[1],"dir":"shuffle","cxv":75,"dial78clock":1,"dial78swing":1,"dial79beat":1,"dial78rhythm":1,"gtLock":true,"lnLock":true,"dial78fxdials":1,"dial78sound":true,"octLock":[null,null,null],"accLock":false,"drift":3,"life":3,"seed":1,"take":1,"was":0,"cx":4,"pat":"straight","rate":2,"gate":2,"swing":0,"maj":"Imaj7 IVmaj7","min":"i VI III VII","poly":0,"chance":0,"ghost":7,"evo":3,"plen":4,"lv":-5,"steps":"","bass":1,"bsnd":16,"bshape":[5,5,5,5],"bmv":3,"auto":false,"lvl78":[0.8,0],"fx":[["ping",50],["verb",36]],"sv":2,"st":3},
  "MALLET WHEEL": {"bpm":108,"key":3,"mode":1,"eng":1,"snd":28,"shape":[6,5,1,5],"mono":false,"octs":[1,0],"dir":"lights","cxv":75,"dial78clock":1,"dial78swing":1,"dial79beat":1,"dial78rhythm":1,"gtLock":true,"lnLock":true,"dial78fxdials":1,"kb78":true,"dial78sound":true,"octLock":[null,null,null],"accLock":false,"drift":3,"life":3,"seed":9,"take":1,"was":0,"cx":4,"pat":"straight","rate":1,"gate":3,"swing":0,"maj":"DOO-WOP","min":"DORIAN VAMP","poly":0,"chance":0,"ghost":3,"evo":3,"plen":4,"lv":-2,"steps":"","bass":0,"auto":true,"cbars":[8,2],"lvl78":[0.5,0],"fx":[["ping",8],["verb",16]],"sv":2,"st":3}};
function facApplyEdits() { FACTORY.forEach((f, i) => { let e = facEdits[f.name] || FAC_KEPT[f.name]; FAC_FIELDS.forEach(k => { if (!(k in FAC_ORIG[i])) delete f[k] }); /* (Build 69) an edit taken back leaves none of its values behind (EVOLUTION, LENGTH) */ Object.assign(f, JSON.parse(JSON.stringify(FAC_ORIG[i]))); if (e && typeof e === 'object' && edSafe(e, 'eng') && e.sv !== 2 && e.snd !== undefined) e = Object.assign({}, e, {snd: Number.isInteger(e.snd) && e.snd >= 0 && e.snd <= 12 ? slotOfB(e.eng, e.snd) : undefined}); else if (e && typeof e === 'object' && e.sv === 2 && stOf(e) < ST && edSafe(e, 'eng') && Number.isInteger(e.snd)) e = Object.assign({}, e, {snd: seatNow(e.eng, e.snd, stOf(e))}, Number.isInteger(e.bsnd) ? {bsnd: seatNow(0, e.bsnd, stOf(e))} : null);   /* (Build 67 audit) an edit kept before the ENGINE's 33 (no sv) holds the engine's own sound number: moved to its place, as a save's is */
  if (e && typeof e === 'object' && edSafe(e, 'eng')) { e = fxEdit(wasEdit(f, e)); FAC_FIELDS.forEach(k => { if (e[k] !== undefined && edSafe(e, k)) f[k] = edVal(e, k) }); if (e.dial78sound !== true) f.dial78sound = false /* (Build 78) kept before Build 78: its ATTACK rises as it did (shPut) */; if (!lvlOk(e.lvl78)) f.lvl78 = lvlKept(f.eng, f.snd) /* and it is as loud as it was kept: a loudness already put right with LEVEL is not put right twice */ } }) }
/* (Build 73) an edit of a was: 71 row saved in Build 72 holds one LIFE and the direction RANDOM WALK had become: where both are still the row's, the row's own stand */
function wasEdit(f, e) { if (f.was !== 71 || e.was !== undefined || e.life === undefined || R.dirIndex(e.dir) !== R.dirIndex(f.dir)) return e; const o = Object.assign({}, e); delete o.dir; if (lifeOf(e) === lifeOf(f)) { delete o.drift; delete o.evo } return o }
function edVal(e, k) { return k === 'maj' || k === 'min' ? T.progAlias(e[k]) : JSON.parse(JSON.stringify(e[k])) }   // (Build 69) an edit's progression by its kept name
facApplyEdits();
function factoryOf(i) { return presetOf(FACTORY[i]) }
function testOf(t) { const o = presetOf(t); delete o.auto; delete o.cbars; return o }   // (Build 74) a TEST holds one chord (Zac 12-21): AUTO and the bars per chord are a preset's, never a TEST's
const fxAway = (o, d) => { const k = Object.keys(o).filter(q => o[q] !== (d[q] || 0)); return k.length ? Object.fromEntries(k.map(q => [q, o[q]])) : undefined };
function presetOf(f) { const e = S.engine, s = S.sound[e], ps = T.progsFor(S.mode), pn = (ps[S.progIdx] && ps[S.progIdx].name) || (S.mode ? f.min : f.maj), octs = S.octs.slice(); while (octs.length > 1 && octs[octs.length - 1] === null) octs.pop();
  return {bpm: S.bpm, key: S.key, mode: S.mode, eng: e, snd: s, shape: S.shape[e][s].slice(), mono: !!S.mono[e][s], octs, dir: dirId(), cxv: 75, dial78clock: 1, dial78swing: 1, dial79beat: 1, dial78rhythm: 1, chLock: S.chLock ? true : undefined, gtLock: S.gtLock ? true : undefined, lnLock: S.lnLock ? true : undefined, dial78fxdials: 1, foldOld: S.foldOld ? true : undefined, resOld: S.resOld ? true : undefined, kb78: S.kb78 && machOn() && octs.filter(o => o !== null).length > 1 ? true : undefined, dial78sound: !!S.dial78sound, octLock: (S.octLock || []).slice(), accLock: !!S.accLock, chNew: dirId() === 'chord' && evoOn() ? !!S.chNew : undefined, drift: S.was ? drf() : S.drift || 0, life: S.life || 0, seed: S.machSeed || 1, line: S.line || undefined, var78: VARX.has(dirId()) && S.var78 !== (S.machSeed || 1) ? S.var78 : undefined, one78: dirId() === 'chord' && S.one78 ? true : undefined, take: S.take || 1, was: S.was || 0, cx: S.cx, pat: R.PATTERNS[S.pattern].id,
    rate: S.rate, gate: S.gate, swing: S.swing || 0, maj: S.mode ? f.maj : pn, min: S.mode ? pn : f.min, poly: S.poly || 0, chance: S.chance || 0, ghost: S.ghost || 0, ghAmt: S.ghost && S.ghAmt < 10 ? S.ghAmt : undefined, ghRate: S.ghost && S.ghRate > 1 ? S.ghRate : undefined, ghost2: S.ghost2 || undefined, ghAmt2: S.ghost2 && S.ghAmt2 < 10 ? S.ghAmt2 : undefined, ghRate2: S.ghost2 && S.ghRate2 > 1 ? S.ghRate2 : undefined, dyn: S.dyn || 0, evo: S.was ? evv() : S.evo || 0, plen: S.plen || 1, lv: S.level || 0, steps: S.user && S.ustep ? S.ustep.join('') : '', ucx: S.user && S.ustep && S.ucx !== S.cx ? S.ucx : undefined, step78: S.user && S.step78 ? true : undefined, bass: e ? S.bass : 0, bsnd: e && S.bass ? S.bassSnd : undefined, bshape: e && S.bass ? S.shape[0][S.bassSnd].slice() : undefined, /* (Build 77) the bass sound's own dials are kept with it */ bmv: e && (S.bass === 1 || S.bass === 4) ? S.bmv : undefined, bdry: e && S.bass && S.bdry ? true : undefined, bln: e && S.bass === 2 && S.bln ? S.bln : undefined, auto: !!(S.auto && S.slots.length > 1), cbars: S.auto && S.slots.length > 1 ? S.slots.map((_, i) => barsOf(i)) : undefined,   /* (Build 74, Zac 12-23: "all of that information should be saved into the presets, baked in, so when people hit the randomizer, all of that stuff is happening") */
    lvl78: S.lvl78.slice(), fxd: fxAway(au.fxp, AU.FXP_DEF), fxe: fxAway(au.evo, {}), evo79: fxAway(au.evo, {}) ? evoStamp(au.evo) : undefined, evo81: fxAway(au.evo, {}) ? evo81Stamp(au.evo) : undefined,   /* (Build 76) the shaping dials turned away from home, and EVOLUTION: none, nothing written */
    fx: Object.keys(au.wets).filter(id => au.wets[id] !== 0).sort().map(id => [id, au.wets[id]])} }   // (Build 66 audit: !== 0 — a low-pass FILTER is negative)
function facNorm(f) { const o = {}; FAC_FIELDS.forEach(k => o[k] = f[k]); o.shape = shSame(o.eng, o.snd, SHAPE_DEF.map((d, k) => shv(o.shape || [5, 5, 5, 5], k))); /* (Build 66) four dials or nine, read the same · (Build 78) a number from a dial's unheard half as the 5 it sounds as */ o.mono = o.mono === undefined ? !!monoDef(o.eng, o.snd) : !!o.mono; ['swing', 'poly', 'chance', 'ghost', 'dyn', 'lv'].forEach(k => o[k] = o[k] || 0); { const lf = lifeOf(f); o.drift = lf; o.evo = lf; const di = R.dirIndex(o.dir); if (di >= 0) o.dir = R.DIRECTIONS[di].id }   /* (Build 72) DRIFT and EVOLUTION read as the one LIFE they load as, a retired direction as the one it plays */ o.plen = o.plen || 1; o.ghAmt = o.ghost && o.ghAmt < 10 ? o.ghAmt : null; o.ghRate = o.ghost && o.ghRate > 1 ? o.ghRate : null; o.ghost2 = o.ghost2 || 0; o.ghAmt2 = o.ghost2 && o.ghAmt2 < 10 ? o.ghAmt2 : null; o.ghRate2 = o.ghost2 && o.ghRate2 > 1 ? o.ghRate2 : null; /* (Build 80) none kept: every note, as before */ o.line = lineOk(o.line); o.seed = o.seed || (o.line ? lineSeed(o.line) : 1); o.take = o.take || 1; o.chNew = o.dir === 'chord' && (o.take > 1 || o.evo || o.life) ? !!o.chNew : null; o.was = o.was || 0; o.bass = o.eng ? o.bass || 0 : 0; o.bsnd = o.bass ? o.bsnd : null; o.bshape = o.bass && o.bshape ? shSame(0, o.bsnd, SHAPE_DEF.map((d, k) => shv(o.bshape, k))) : null; o.bmv = o.bass === 1 ? o.bmv || 0 : null; o.bln = o.bass === 2 ? o.bln || 0 : null; o.steps = o.steps || ''; o.ucx = o.steps && o.ucx && o.ucx !== o.cx ? o.ucx : null; o.step78 = o.steps && MM[o.dir] ? !!o.step78 : null; o.var78 = VARX.has(o.dir) && Number.isInteger(o.var78) && o.var78 !== o.seed ? o.var78 : null; o.one78 = o.dir === 'chord' ? !!o.one78 : null; o.kb78 = MM[o.dir] && Array.isArray(o.octs) && o.octs.filter(x => x !== null && x !== undefined).length > 1 ? !!o.kb78 : null;   /* (Build 78) the level your steps were written at, and their step tones on a machine: only where they are heard */ o.auto = !!o.auto; o.cbars = o.auto && Array.isArray(o.cbars) ? o.cbars.slice() : null;   /* (Build 74) the bars count only while AUTO steps the chords */ o.fx = (o.fx || []).filter(x => x[1] !== 0).map(x => x.slice()).sort((a, b) => a[0] < b[0] ? -1 : 1); o.dial78sound = o.shape[2] > 5 || o.bshape && o.bshape[2] > 5 ? o.dial78sound !== false : null;   /* (Build 78) the rise ATTACK is heard with (shPut), only where ATTACK is above as designed: below it no note has another */ return JSON.stringify(o) }
/* the preset on the cursor is the one you loaded, you are not just hearing it, and it has changed since */
/* (Build 75) a recipe kept by an older build settles a little as it loads (cxSettle: its COMPLEXITY reads as its machine's HOME, an unheard swing as none …):
   what it became is remembered, and "did you change it?" is asked against that — an untouched preset never offers A SAVE, and saving it untouched never clears its rating */
const facBecame = {};
const facBase = f => { const raw = facNorm(f); return facBecame[raw] || raw };
const facChanged = () => OWNER && S.bank && !S.hear && lastRecipe === S.facSel && !!FACTORY[S.facSel] && facNorm(factoryOf(S.facSel)) !== facBase(FACTORY[S.facSel]);
function facSave(i) { const f = FACTORY[i]; if (!f) return false; const was = facBase(f), e = Object.assign(factoryOf(i), {at: new Date().toISOString(), sv: 2, st: ST}); facEdits[f.name] = e;   // (sv 2: its sound is a place among the 33)
  facApplyEdits();
  try { localStorage.setItem(FAC_EDIT_KEY, JSON.stringify(facEdits)) } catch (er) { return false }
  if (facNorm(FACTORY[i]) !== was) rateClear('fac', f.name);   // (Build 74, Zac 12-23: "make sure that I can tweak things, save them, and re-rate the ones that I've modified") the dash: rate it as it is now
  try { console.log('ARPCADE FACTORY SAVE ' + JSON.stringify(Object.assign({name: f.name}, e))) } catch (er) {} A.log('factory save', f.name); try { dispatchEvent(new CustomEvent('arp-facsave')) } catch (er) {} return true }
A.factoryEdits = () => JSON.parse(JSON.stringify(facEdits));
A.factoryEditsMerge = d => { if (!d || typeof d !== 'object') return; let ch = false; for (const k in d) { const e = d[k]; if (e && typeof e === 'object' && FACTORY.some(f => f.name === k) && (!facEdits[k] || String(e.at || '') > String(facEdits[k].at || ''))) { facEdits[k] = e; ch = true } }
  if (ch) { const i = lastRecipe, clean = i >= 0 && !!FACTORY[i] && !S.hear && !S.test && facNorm(factoryOf(i)) === facBase(FACTORY[i]); facApplyEdits();
    if (clean && facNorm(factoryOf(i)) !== facBase(FACTORY[i])) { if (S.playing) lastRecipe = -1; else { applyFactory(FACTORY[i]); lastRecipe = i } }   /* (Build 67 audit) the preset you are on, untouched, was changed by a newer shared edit: stopped, it becomes that edit; playing, it is no longer counted as that preset — so PRESETS never offers to SAVE the older values over the newer ones */ try { localStorage.setItem(FAC_EDIT_KEY, JSON.stringify(facEdits)) } catch (er) {} } };
A.factoryRevert = name => { delete facEdits[name]; facApplyEdits(); try { localStorage.setItem(FAC_EDIT_KEY, JSON.stringify(facEdits)) } catch (er) {} try { dispatchEvent(new CustomEvent('arp-facsave')) } catch (er) {} };   // (Build 66 audit: the artifact's copy follows)
/* TEST (Build 66, Zac 12-18: "X to be test ... the absolute best in the universe example of this arpeggio in a badass or beautiful setting"): on
   ENGINE, X plays the sound you are on in its dream sequence (TESTS — SHOWCASE below is the older set, now only behind the unreached LAB page), drums off (Build 67 audit). While TEST is on, stepping to another sound or engine plays
   that one's, drums off; X again brings back exactly what you had, drums and all, playing or not. (Build 69) It stays on across pages to be sharpened, and the owner's ◀▶ rates the TEST. */
function applyShowcase(f) { applyFactory(f) }   // (Build 66, Zac 12-18: a TEST "sets its own key and scale. Absolutely, 100%" — and no drums)
function testFollow() { const T = S.test; if (!T) return; const inLab = MENU[S.menuIdx] && MENU[S.menuIdx].k === 'LAB', L = inLab ? labPage() : null, lab = S.lab;
  const key = L ? 'L' + lab : S.engine + ':' + hovNow(); if (T.key === key) return; testAside(); T.key = key;
  const f = L ? SHOWCASE[L.eng][LAB_TWIN[lab] || 0] : TESTS[S.engine] && TESTS[S.engine][hovNow()]; if (!f) { toast('NO TEST: PLAY ITS PRESET'); return }
  const was = L ? null : testAsides[key] || null;   // (Build 73) your unsaved changes to this sound's TEST, put aside when you moved on
  applyShowcase(L ? Object.assign({}, f, {snd: slotOfB(L.eng, f.snd)}) : f); if (was) { T.e = f.eng; T.s = f.snd; T.sig = testSig(); applyShowcase(testWith(f, was)) } S.drums = 0; if (L) { S.lab = lab; S.engine = L.eng } /* (Build 66 audit: the twin's own-sound number → its slot) */ lastRecipe = -1; T.cur = f.name; T.e = f.eng; T.s = f.snd; S.auto = false; S.slot = 0;   /* (Zac 12-21) a TEST holds one chord: the sound is what is rated, not the progression */ A.log('test', {name: f.name, key: S.key, mode: S.mode}); S.tsUntil = 0; T.skip = null; testCut(); play(true); if (!was) T.sig = testSig(); toast(was ? 'TEST · YOUR CHANGES ARE BACK' : 'TEST · ' + (L ? L.name + ' · ' : '') + f.name); if (!L) cxSay(edOld(f, TEST_ORIG[f.eng] && TEST_ORIG[f.eng][f.snd])) }   // (a LAB patch: the twin's sequence, the patch playing it)
function testOn() { if (S.test) return; if (S.lab < 0 && !TESTS[S.engine][hovNow()]) { toast('NO TEST: PLAY ITS PRESET'); return } /* (Build 81) the lounge's sounds come with a preset, not a TEST */ S.test = {p: capture(), name: S.presetName, playing: S.playing, last: lastRecipe, lab: S.lab, key: '', own: S.ownChords}; testFollow() }
function testOff() { const T = S.test; if (!T) return; testAside(); S.test = null; S.tsSkip = null; S.tsUntil = 0; testCut(); loadPatch(T.p); S.presetName = T.name; lastRecipe = T.last; if (T.own !== undefined) S.ownChords = T.own; /* (Build 67 audit) as HEAR: the tucked-away chords come back */ if (MENU[S.menuIdx] && MENU[S.menuIdx].k === 'LAB' && S.screen === 'menu') S.lab = T.lab; if (S.playing) play(!!T.playing) }   // (Build 69) your own setup comes back clean from its first bar, playing or stopped as it was
function testWatch() { if (!S.test) return; const pg = MENU[S.menuIdx] && MENU[S.menuIdx].k; if (S.screen === 'menu' && pg === 'LAB') testFollow() }   // (Build 69) a TEST stays on across the menu's pages and the play screen, so it can be sharpened anywhere
/* (Build 69) a TEST switched on, changed or ended: the notes already planned are taken back, so what comes next starts clean */
function testCut() { if (!au.ready()) return; const now = au.now(); au.cutSynth(); au.cutDrums(); nextT = 0; for (let i = events.length - 1; i >= 0; i--) if (events[i].t > now) events.splice(i, 1); for (let i = barTimes.length - 1; i >= 0; i--) if (barTimes[i] > now) barTimes.splice(i, 1); const k = stepLog.findIndex(x => x.t > now); if (k >= 0) stepLog.length = k }
/* (Build 69) the TEST as written, and whether what you hear has changed since (on its own sound): then X on ENGINE saves it as that sound's TEST (X twice) */
const testSig = () => { const T = S.test, t = T && TESTS[T.e] && TESTS[T.e][T.s]; return t ? facNorm(testOf(t)) : '' };
function testDirty() { const T = S.test; if (!T || S.engine !== T.e || S.sound[S.engine] !== T.s) return false; const g = testSig(); return !S.hear && g !== T.sig && g !== T.skip }   // (Build 73) the offer to save stays until you save or say no (B)
/* (Build 73) NOTHING YOU CHANGE ON A TEST IS LOST: moving to another sound, or TEST OFF, puts unsaved changes aside with their sound; its TEST comes back with them, and X still saves them. B (no) lets them go. */
const testAsides = {}; A.testAsides = testAsides;
function testAside() { const T = S.test, e0 = S.engine; if (!T || T.e == null || S.hear || S.sound[T.e] !== T.s || S.lab >= 0) return; const k = T.e + ':' + T.s; S.engine = T.e; /* (another engine picked already: what you had is still that engine's) */ try { if (testDirty()) testAsides[k] = testOf(TESTS[T.e][T.s]); else delete testAsides[k] } finally { S.engine = e0 } }
function testWith(f, x) { const o = Object.assign({}, f); x = fxEdit(wasEdit(f, x)); FAC_FIELDS.forEach(k => { if (x[k] !== undefined && edSafe(x, k)) o[k] = edVal(x, k) }); return o }   // (as a saved TEST is read back)
function testDrop() { if (S.test) { testAside(); S.test = null } S.testKept = null; S.tsSkip = null; S.tsUntil = 0 }   // (Build 73) another whole setup is loaded, or RESET: the TEST is over (it used to stay on underneath)
/* X SAVE TEST on every page of the menu (Zac 12-22): while a TEST plays, or after KEEP, once something has changed; not where X has a job of its own (PRESETS, DIRECTION's list) nor while a box is held */
const testAsk = () => nowS() < (S.tsUntil || 0), testCan = () => OWNER && S.screen === 'menu' && (testDirty() || testChanged()), testX = it => !bassBox(it) && (!S.editing || it.k === 'ENGINE') && (it.k !== 'ENGINE' || S.mlv === 0 || !!S.test || hovNow() === S.sound[S.engine]) && !S.naming && !S.pickList && !S.recipe && !(S.mlv === 1 && (it.k === 'SAVES' || it.k === 'DIRECTION' || it.k === 'LAB')) && !(S.mlv === 1 && it.k === 'CHORDS' && S.slots.length > 1 && (ctlsOf(it)[S.ctl] || {}).n === 'EDIT') && testCan();   // (Build 77) nor on the chord cards, whose X is BARS (Build 74): the line named X twice and X BARS could not be reached
function testAskSave() { if (!testAsk()) { S.tsUntil = nowS() + 6; toast('X AGAIN TO SAVE · B NO', 6); return } S.tsUntil = 0; const T = S.test, K = T || S.testKept, ok = testSave(K.e, K.s); if (ok) { delete testAsides[K.e + ':' + K.s]; if (T) { T.sig = testSig(); T.skip = null } } toast(ok ? 'TEST SAVED · ' + slotName(K.e, K.s) : 'COULD NOT SAVE') }
function testNo() { S.tsUntil = 0; const T = S.test; if (T) { T.skip = testSig(); delete testAsides[T.e + ':' + T.s] } else S.tsSkip = S.testKept ? facNorm(testOf(TESTS[S.testKept.e][S.testKept.s])) : null; toast('NOT SAVED') }
/* THE 99 TESTS (Build 66, Zac 12-18: "create that test situation. So those are going to be our 99 synths in the entire thing"): one per sound in
   the ENGINE's 33. An engine's own sound keeps its dream sequence; a LAB sound takes the one of its nearest own sound (measured) in its own register
   (and Zac's octave where he set one) — a first pass, to be tuned by his ratings. */
/* THE 99 TESTS (Build 66, Zac 12-18: "a predetermined example of that synth in an incredible arpeggio pattern ... deep researched, like fan out" · "A test
   sets its own key and scale ... each test changed the BPM, the pattern, every single parameter" · "don't use other artist names at all"): one per sound,
   designed by research agents from the history of great arpeggio and sequencer music, reviewed per engine and by a critic across all three (near-clones
   reworked), every field checked against the game's own data. No drums (applyFactory plays them with the drums off). why = the idea behind each. */
const TESTS_DATA = [
  [   // BASS — one TEST per sound, in its place among the 33
   {name: "DOORSTEP", tech: "LATE NIGHT NEO SOUL", bpm: 84, key: 4, mode: 1, maj: "I IV V IV", min: "i VI III VII", octs: [0], shape: [5, 5, 5, 5], mono: true, dir: "tune", drift: 1, cx: 2, cxv: 75, pat: "straight", rate: 1, gate: 6, swing: 3, poly: 0, chance: 0, ghost: 0, dyn: 4, lv: 0, plen: 1, evo: 0, line: "2.1.3.9 5.1.1.4 6.8.3.7 11.7.1.4 12.5.3.8|2.1.5.9 9.-7.1.4 10.1.5.8|0.1.2.9 3.1.1.4 6.10.2.7 8.8.3.6 12.7.3.8|2.4.3.8 7.4.1.4 8.5.3.7 13.-7.2.7|2.1.3.9 5.1.1.4 6.8.3.7 11.10.1.5 12.7.3.8|2.1.5.9 10.5.1.4 11.7.4.7|0.1.2.9 3.1.1.4 6.8.2.7 9.7.1.4 10.5.4.8|2.-5.4.8 8.-7.4.8 14.-7.1.4 15.-7.1.6", fx: [["verb", 8]]},
   {name: "NIGHT FREIGHT", tech: "SLIDING NIGHT CHUG", bpm: 116, key: 9, mode: 1, maj: "CANON", min: "i VI III VII", octs: [0], shape: [4, 6, 5, 5], mono: true, dir: "acid", drift: 2, seed: 2, cx: 3, pat: "straight", rate: 1, gate: 4, swing: 0, poly: 0, chance: 0, ghost: 1, lv: 0, plen: 8, evo: 5, fx: [["delay", 12], ["verb", 12]], why: "A sixteen-step bass line with slides and accents on dark detuned saws, a quiet copy trailing it, and one step re-rolled now and then so the train keeps moving. The tide of the filter runs over eight bars."},
   {name: "SLOW WEIGHT", tech: "TORN 808", bpm: 82, key: 5, mode: 1, maj: "Imaj7 IVmaj7", min: "i iv v i", octs: [0], shape: [5, 5, 5, 5], mono: true, dir: "tune", drift: 1, cx: 1, cxv: 75, pat: "straight", rate: 1, gate: 10, swing: 0, poly: 0, chance: 0, ghost: 0, dyn: 0, lv: 0, plen: 1, evo: 0, line: "0.~0.16.9|0.~0.12.9 12.~-2.4.8|0.~0.16.9|0.~0.12.9 12.~3.4.8|0.~0.16.9|0.~0.12.9 12.~-2.4.8|0.~0.16.9|0.~0.12.9 12.~5.4.8", fx: [["verb", 12]]},
   {name: "BENEDICTION", tech: "HALF TIME PRESSURE", bpm: 140, key: 1, mode: 1, maj: "Imaj7 IVmaj7", min: "LINE CLICHE", octs: [0], shape: [4, 4, 4, 8], mono: true, dir: "tune", drift: 1, cx: 1, cxv: 75, pat: "straight", rate: 1, gate: 7, swing: 0, poly: 0, chance: 0, ghost: 0, dyn: 4, lv: 0, plen: 1, evo: 0, line: "0.1.10.9 11.1.1.4 14.b2.2.7|0.1.6.9 8.-5.6.8|3.1.7.9 11.8.1.5 12.7.3.6|0.-7.8.8 10.-7.1.4 12.1.4.7|0.1.10.9 11.1.1.4 14.b2.2.7|0.1.4.9 6.1.1.4 8.-5.7.8|3.1.5.9 9.8.1.5 11.7.1.5 12.5.4.7|0.b2.6.8 8.-7.7.8", fx: [["verb", 12], ["djf", -12]]},
   {name: "SILVER OCTAVES", tech: "DARK OCTAVE MOTOR", bpm: 122, key: 9, mode: 1, maj: "ROYAL ROAD", min: "i VI III VII", octs: [0], shape: [6, 6, 4, 4], mono: true, dir: "tune", drift: 1, cx: 5, cxv: 75, pat: "straight", rate: 1, gate: 4, swing: 0, poly: 0, chance: 0, ghost: 0, dyn: 4, lv: 0, plen: 1, evo: 0, line: "0.1.1.9 2.8.1.6 3.1.1.5 5.1.1.4 6.8.1.8 8.1.1.9 10.8.1.6 11.1.1.5 13.1.1.4 14.7.1.8|0.1.1.9 2.8.1.6 3.1.1.5 5.1.1.4 6.8.1.8 8.1.1.9 10.8.1.6 11.1.1.5 12.-7.1.4 14.-7.1.8|0.1.1.9 2.8.1.6 3.1.1.5 5.1.1.4 6.8.1.8 8.1.1.9 10.10.1.6 11.1.1.5 13.1.1.4 14.8.1.8|0.-5.1.9 2.5.1.6 3.-5.1.5 5.-5.1.4 6.5.1.8 8.-7.1.9 10.7.1.6 11.-7.1.5 13.-7.1.4 14.8.1.8|0.1.1.9 2.8.1.6 3.1.1.5 5.1.1.4 6.8.1.8 8.1.1.9 10.8.1.6 11.1.1.5 13.1.1.4 14.7.1.8|0.1.1.9 2.8.1.6 3.1.1.5 5.1.1.4 6.10.1.8 8.1.1.9 10.8.1.6 11.1.1.5 12.-7.1.4 14.-7.1.8|0.1.1.9 2.8.1.6 3.1.1.5 5.1.1.4 6.8.1.8 8.5.1.9 10.8.1.6 11.1.1.5 13.1.1.4 14.8.1.8|0.-5.1.9 2.5.1.6 3.-5.1.5 5.-5.1.4 6.5.1.8 8.-7.1.9 10.-7.1.6 11.-7.1.5 14.-7.1.8", fx: [["phase", 8], ["verb", 6]]},
   {name: "WAREHOUSE GLOW", tech: "STAGE RIFF IN MINOR", bpm: 122, key: 9, mode: 1, maj: "ROYAL ROAD", min: "DORIAN VAMP", octs: [0], shape: [5, 5, 5, 5], mono: true, dir: "tune", drift: 1, cx: 4, cxv: 75, pat: "straight", rate: 1, gate: 5, swing: 0, poly: 0, chance: 0, ghost: 0, dyn: 4, lv: 0, plen: 1, evo: 0, line: "0.1.1.9 3.1.1.5 4.8.1.8 6.1.1.4 9.7.1.7 11.1.1.5 12.5.1.7|0.1.1.9 3.1.1.5 4.8.1.8 6.1.1.4 9.7.1.7 11.1.1.5 12.10.1.7 14.8.1.6|0.1.1.9 3.1.1.5 4.8.1.8 6.1.1.4 9.7.1.7 11.1.1.5 12.5.1.7|0.-7.1.9 3.-7.1.5 4.7.1.8 6.-7.1.4 9.5.1.7 11.-7.1.5 12.-5.3.7|0.1.1.9 3.1.1.5 4.8.1.8 6.1.1.4 9.7.1.7 11.1.1.5 12.5.1.7|0.1.1.9 3.1.1.5 4.12.1.8 6.1.1.4 9.10.1.7 11.1.1.5 12.8.1.7 14.7.1.6|0.1.1.9 3.1.1.5 4.8.1.8 6.1.1.4 9.7.1.7 11.1.1.5 12.5.1.7|0.-5.1.9 3.-5.1.5 4.5.1.8 6.-5.1.4 8.-7.4.4", fx: [["verb", 8]]},
   {name: "CHASE IN FIVE", tech: "PIVOTING OSTINATO", bpm: 110, key: 9, mode: 1, maj: "I V vi IV", min: "ANDALUSIAN", octs: [0], shape: [4, 6, 5, 5], mono: false, dir: "pinky", drift: 0, seed: 1, cx: 7, pat: "straight", rate: 0, gate: 5, swing: 0, poly: 2, chance: 0, ghost: 0, lv: -2, plen: 8, evo: 1, fx: [["verb", 18]], why: "An eighth-note figure that keeps coming back to the top note of the chord, longer than the bar it sits in, so every bar catches it at a new place. Short rolling plucks, two turns at once."},
   {name: "DUSK GLIDE", tech: "LIQUID ROLLER", bpm: 174, key: 9, mode: 1, maj: "ROYAL ROAD", min: "i VI III VII", octs: [0], shape: [5, 5, 5, 5], mono: true, dir: "tune", drift: 1, cx: 3, cxv: 75, pat: "straight", rate: 1, gate: 8, swing: 0, poly: 0, chance: 0, ghost: 0, dyn: 2, lv: 0, plen: 1, evo: 0, line: "0.~0.3.9 3.~0.1.7 6.~3.2.8 8.~0.1.7 10.~-2.2.9 13.~0.1.7 14.~7.1.7|0.~0.3.9 3.~0.1.7 6.~3.2.8 8.~0.1.7 10.~-2.2.9 13.~0.1.7 14.~7.1.7|0.~0.3.9 3.~0.1.7 6.~3.2.8 8.~0.1.7 10.~-2.2.9 13.~0.1.7 14.~7.1.7|0.~0.3.9 3.~0.1.7 6.~3.2.8 8.~0.1.7 10.~-4.3.9 13.~-2.3.8|0.~0.3.9 3.~0.1.7 6.~3.2.8 8.~0.1.7 10.~-2.2.9 13.~0.1.7 14.~7.1.7|0.~0.3.9 3.~0.1.7 6.~3.2.8 8.~0.1.7 10.~-2.2.9 13.~0.1.7 14.~7.1.7|0.~0.3.9 3.~0.1.7 6.~3.2.8 8.~5.1.7 10.~3.2.9 13.~-2.1.7 14.~0.1.7|0.~-5.6.9 8.~-2.6.8", fx: [["verb", 8]]},
   {name: "COLD ROLLER", tech: "SLOW ROLLER RIFF", bpm: 87, key: 3, mode: 1, maj: "Imaj7 IVmaj7", min: "MINOR BLUES", octs: [0], shape: [4, 5, 5, 6], mono: true, dir: "tune", drift: 1, seed: 38, cx: 3, pat: "straight", rate: 1, gate: 6, swing: 0, poly: 0, chance: 0, ghost: 0, lv: -1, plen: 1, evo: 0, fx: [["phase", 12], ["djf", -14], ["dist", 4]], why: "A long root, a quick octave, and the root again: a riff in three notes. The second bar turns it on the seventh, the fourth climbs back up."},
   {name: "AFTERGLOW", tech: "THREES AGAINST THE FLOOR", bpm: 126, key: 10, mode: 1, maj: "Imaj7 IVmaj7", min: "DORIAN VAMP", octs: [0], shape: [4, 6, 5, 6], mono: true, dir: "tune", drift: 1, cx: 3, cxv: 75, pat: "straight", rate: 1, gate: 4, swing: 0, poly: 0, chance: 0, ghost: 0, dyn: 4, lv: 0, plen: 1, evo: 0, line: "2.1.1.9 3.1.1.5 5.1.1.8 8.1.1.9 11.1.1.8 14.-7.1.6|2.1.1.9 3.1.1.5 5.1.1.8 8.1.1.9 11.8.1.8 13.1.1.7|2.1.1.9 3.1.1.5 5.1.1.8 8.1.1.9 11.1.1.8 14.-7.1.6|2.-5.1.9 3.-5.1.5 5.-5.1.8 8.-7.1.9 11.-7.1.8 13.b2.2.7|2.1.1.9 3.1.1.5 5.1.1.8 8.1.1.9 11.1.1.8 13.8.1.7|2.1.1.9 3.1.1.5 5.1.1.8 8.5.1.9 11.8.1.8 13.1.1.7|2.1.1.9 3.1.1.5 5.1.1.8 8.1.1.9 11.1.1.8 14.-7.1.6|2.-5.1.9 3.-5.1.5 5.-5.1.8 8.-7.4.9", fx: [["ping", 12], ["verb", 16]]},
   {name: "SIDE STREET", tech: "OFFBEAT HOUSE LINE", bpm: 122, key: 9, mode: 1, maj: "ii V I", min: "i iv v i", octs: [0], shape: [5, 5, 5, 5], mono: true, dir: "tune", drift: 1, cx: 3, cxv: 75, pat: "straight", rate: 1, gate: 6, swing: 1, poly: 0, chance: 0, ghost: 0, dyn: 2, lv: 0, plen: 1, evo: 0, line: "2.~0.1.9 4.~0.1.7 6.~0.1.9 9.~3.1.7 10.~5.2.8 13.~0.1.7 14.~-2.2.9|2.~0.1.9 4.~0.1.7 6.~0.1.9 9.~7.1.7 10.~5.2.8 13.~3.1.7 14.~0.1.8|2.~0.1.9 4.~0.1.7 6.~0.1.9 9.~3.1.7 10.~5.2.8 13.~0.1.7 14.~-2.2.9|2.~-4.1.9 4.~-4.1.7 6.~-4.1.9 9.~-2.1.7 10.~-2.2.8 14.~0.1.8|2.~0.1.9 4.~0.1.7 6.~0.1.9 9.~3.1.7 10.~5.2.8 13.~0.1.7 14.~-2.2.9|2.~0.1.9 4.~0.1.7 6.~0.1.9 9.~7.1.7 10.~5.2.8 13.~3.1.7 14.~0.1.8|2.~0.1.9 4.~0.1.7 6.~0.1.9 9.~3.1.7 10.~5.2.8 13.~0.1.7 14.~-2.2.9|2.~3.1.9 6.~1.1.9 10.~0.2.8", fx: [["verb", 8]]},
   {name: "RED EARTH", tech: "SHIFTING SAND, DEEP", bpm: 118, key: 5, mode: 1, maj: "BLUES VAMP", min: "MINOR VAMP", octs: [0], shape: [4, 7, 5, 4], mono: false, dir: "turing", drift: 1, seed: 20, cx: 3, pat: "straight", rate: 1, gate: 4, swing: 0, poly: 3, chance: 0, ghost: 2, lv: 0, plen: 8, evo: 1, fx: [["ping", 10], ["verb", 18]]},
   {name: "SHUTTER STEP", tech: "SKIPPING SUB", bpm: 67, key: 8, mode: 0, maj: "ii V I", min: "DORIAN VAMP", octs: [0], shape: [4, 6, 5, 4], mono: true, dir: "tune", drift: 0, cx: 2, cxv: 75, pat: "straight", rate: 1, gate: 6, swing: 0, poly: 0, chance: 0, ghost: 0, dyn: 4, lv: 0, plen: 1, evo: 0, line: "0.1.3 3.1.1.5 7.1.2 10.3.4|0.1.3 3.3.1.5 7.1.2 10.-7.4|0.1.3 3.1.1.5 7.1.2 10.3.4|0.1.3 3.1.1.5 6.5.3 10.3.2 12.1.4", fx: [["djf", -10], ["ping", 8]]},
   {name: "DISTANT RING", tech: "ONE NOTE A BAR", bpm: 58, key: 0, mode: 1, maj: "Imaj7 IVmaj7", min: "i VI III VII", octs: [0], shape: [5, 3, 6, 8], mono: true, dir: "tune", drift: 1, seed: 43, cx: 3, pat: "straight", rate: 1, gate: 10, swing: 0, poly: 0, chance: 0, ghost: 0, lv: -1, plen: 1, evo: 0, fx: [["verb", 32], ["phase", 6]], why: "One low note a bar: root, fifth, octave, and a fifth that leans back toward the start. Everything else happens inside the sound."},
   {name: "DROP ON THREE", tech: "ONE DROP DUB LINE", bpm: 72, key: 7, mode: 1, maj: "Imaj7 IVmaj7", min: "DORIAN VAMP", octs: [0], shape: [3, 5, 5, 6], mono: true, dir: "tune", drift: 1, seed: 44, cx: 3, pat: "straight", rate: 1, gate: 7, swing: 0, poly: 0, chance: 0, ghost: 0, lv: 0, plen: 1, evo: 0, fx: [["djf", -14], ["delay", 12], ["verb", 8]], why: "Beat one is left empty and the weight falls on three. A small high note at the end of each bar calls the next one in."},
   {name: "QUARTAL ROLL", tech: "ROLLING RIFF", bpm: 108, key: 9, mode: 1, maj: "I IV V IV", min: "DORIAN VAMP", octs: [0], shape: [5, 6, 4, 3], mono: true, dir: "tune", drift: 1, seed: 45, cx: 3, pat: "straight", rate: 1, gate: 4, swing: 0, poly: 0, chance: 0, ghost: 0, lv: 0, plen: 1, evo: 0, fx: [["djf", -12], ["delay", 8]], why: "Two quick low notes and a climb, the same every other bar. The bars between leave a gap where you expect the climb to finish."},
   {name: "SLOW CURRENT", tech: "GLIDING LONG LINE", bpm: 86, key: 1, mode: 1, maj: "DOO-WOP", min: "i VI III VII", octs: [0], shape: [5, 4, 5, 6], mono: true, dir: "tune", drift: 1, seed: 46, cx: 3, pat: "straight", rate: 1, gate: 8, swing: 0, poly: 0, chance: 0, ghost: 0, lv: 0, plen: 1, evo: 0, fx: [["verb", 14], ["phase", 6]], why: "A half bar on the root, then the line rises into the next one. Long notes, so the glide has somewhere to go."},
   {name: "THUMB AND POP", tech: "SOUL PHRASE", bpm: 84, key: 9, mode: 1, maj: "12-BAR BLUES", min: "DORIAN VAMP", octs: [0], shape: [5, 5, 5, 5], mono: true, dir: "tune", drift: 1, cx: 3, cxv: 75, pat: "straight", rate: 1, gate: 8, swing: 2, poly: 0, chance: 0, ghost: 0, dyn: 2, lv: 0, plen: 1, evo: 0, line: "0.~0.3.9 3.~0.1.6 4.~10.1.7 6.~7.2.8 8.~5.3.9 11.~3.1.7 12.~5.1.7 14.~7.2.8|0.~3.4.9 4.~-2.2.7 6.~0.8.8|0.~5.3.9 3.~5.1.6 4.~8.1.7 6.~7.2.8 8.~3.3.9 11.~0.1.7 12.~-2.3.8|0.~0.9.8 12.~-5.1.7 14.~-2.2.8|0.~0.3.9 3.~0.1.6 4.~10.1.7 6.~7.2.8 8.~5.3.9 11.~3.1.7 12.~5.1.7 14.~7.2.8|0.~3.4.9 4.~-2.2.7 6.~0.8.8|0.~5.3.9 3.~5.1.6 4.~8.1.7 6.~7.2.8 8.~3.3.9 11.~0.1.7 12.~-2.3.8|0.~-4.5.9 6.~-2.5.8 12.~0.4.8", fx: [["verb", 8]]},
   {name: "SIDE SLIP", tech: "RUBBER PLUCK", bpm: 126, key: 9, mode: 1, maj: "Imaj7 IVmaj7", min: "DORIAN VAMP", octs: [0], shape: [5, 5, 5, 5], mono: true, dir: "tune", drift: 1, cx: 4, cxv: 75, pat: "straight", rate: 1, gate: 5, swing: 0, poly: 0, chance: 0, ghost: 0, dyn: 2, lv: 0, plen: 1, evo: 0, line: "0.~0.1.9 3.~0.1.8 6.~3.1.8 8.~0.1.7 10.~0.1.9 11.~12.1.7 14.~-2.1.8|0.~0.1.9 3.~0.1.8 6.~3.1.8 8.~0.1.7 10.~0.1.9 11.~12.1.7 14.~-2.1.8|0.~0.1.9 3.~0.1.8 6.~3.1.8 8.~0.1.7 10.~0.1.9 11.~12.1.7 14.~-2.1.8|0.~0.1.9 3.~0.1.8 6.~3.1.8 8.~0.1.7 10.~0.1.9 11.~10.1.7 14.~7.1.8|0.~-4.1.9 3.~-4.1.8 6.~0.1.8 8.~-4.1.7 10.~-4.1.9 11.~8.1.7 14.~-2.1.8|0.~-4.1.9 3.~-4.1.8 6.~0.1.8 8.~-4.1.7 10.~-4.1.9 11.~8.1.7 14.~-2.1.8|0.~0.1.9 3.~0.1.8 6.~3.1.8 8.~0.1.7 10.~0.1.9 11.~12.1.7 14.~-2.1.8|0.~-2.1.9 3.~-2.1.8 6.~1.1.8 8.~-2.1.7 10.~1.1.9 12.~3.1.8 14.~1.1.8", fx: [["verb", 8], ["ping", 8]]},
   {name: "TANGLED LIGHT", tech: "NEURO CONVERSATION", bpm: 172, key: 4, mode: 1, maj: "Imaj7 IVmaj7", min: "MINOR BLUES", octs: [0], shape: [5, 5, 5, 5], mono: true, dir: "tune", drift: 1, cx: 5, cxv: 75, pat: "straight", rate: 1, gate: 7, swing: 0, poly: 0, chance: 0, ghost: 0, dyn: 2, lv: 1, plen: 1, evo: 0, line: "0.~0.2.9 2.~0.1.7 3.~0.1.8 5.~12.1.7 6.~0.2.8 8.~3.2.9 10.~0.1.7 11.~0.2.8 14.~-2.2.8|0.~0.2.9 2.~0.1.7 3.~0.1.8 5.~12.1.7 6.~0.2.8 8.~3.2.9 10.~0.1.7 11.~0.2.8 14.~-2.2.8|0.~0.2.9 2.~0.1.7 3.~0.1.8 5.~12.1.7 6.~0.2.8 8.~3.2.9 10.~0.1.7 11.~0.2.8 14.~-2.2.8|0.~0.2.9 2.~0.1.7 3.~0.1.8 5.~12.1.7 6.~0.2.8 8.~5.2.9 10.~3.1.7 11.~3.2.8 14.~1.2.8|0.~0.2.9 2.~0.1.7 3.~0.1.8 5.~12.1.7 6.~0.2.8 8.~3.2.9 10.~0.1.7 11.~0.2.8 14.~-2.2.8|0.~0.2.9 2.~0.1.7 3.~0.1.8 5.~12.1.7 6.~0.2.8 8.~3.2.9 10.~0.1.7 11.~0.2.8 14.~-2.2.8|0.~0.2.9 2.~0.1.7 3.~0.1.8 5.~12.1.7 6.~0.2.8 8.~-4.3.9 11.~-4.2.8 14.~-2.2.8|0.~0.2.9 2.~0.1.7 3.~0.1.8 5.~12.1.7 6.~0.2.8 8.~1.6.9", fx: [["verb", 8]]},
   {name: "SMOKE ROOM", tech: "FUZZ RIFF", bpm: 104, key: 5, mode: 1, maj: "Imaj7 IVmaj7", min: "ANDALUSIAN", octs: [0], shape: [5, 5, 5, 5], mono: true, dir: "tune", drift: 1, cx: 5, cxv: 75, pat: "straight", rate: 1, gate: 8, swing: 0, poly: 0, chance: 0, ghost: 0, dyn: 2, lv: 0, plen: 1, evo: 0, line: "0.~0.2.9 2.~0.2.8 4.~3.1.8 5.~0.1.7 6.~-2.2.8 8.~0.2.9 11.~5.1.8 12.~6.1.8 13.~5.1.7 14.~3.2.8|0.~0.2.9 2.~0.2.8 4.~3.1.8 5.~0.1.7 6.~-2.2.8 8.~0.2.9 11.~3.1.8 12.~1.2.8 14.~-2.2.8|0.~0.2.9 2.~0.2.8 4.~3.1.8 5.~0.1.7 6.~-2.2.8 8.~0.2.9 11.~5.1.8 12.~6.1.8 13.~5.1.7 14.~3.2.8|0.~0.2.9 2.~0.2.8 4.~3.1.8 5.~0.1.7 6.~-2.2.8 8.~0.2.9 11.~3.1.8 12.~1.2.8 14.~-2.2.8|0.~0.2.9 2.~0.2.8 4.~3.1.8 5.~0.1.7 6.~-2.2.8 8.~0.2.9 11.~5.1.8 12.~6.1.8 13.~5.1.7 14.~3.2.8|0.~0.2.9 2.~0.2.8 4.~3.1.8 5.~0.1.7 6.~-2.2.8 8.~0.2.9 11.~3.1.8 12.~1.2.8 14.~-2.2.8|0.~0.2.9 2.~0.2.8 4.~3.1.8 5.~0.1.7 6.~-2.2.8 8.~0.2.9 11.~5.1.8 12.~6.1.8 13.~5.1.7 14.~3.2.8|0.~0.4.9 4.~0.1.7 6.~3.4.9 10.~0.1.7 12.~-2.4.8", fx: [["verb", 12]]},
   {name: "HALFTIME DREAD", tech: "HALF TIME LURCH", bpm: 69, key: 0, mode: 1, maj: "DOO-WOP", min: "ANDALUSIAN", octs: [0], shape: [4, 5, 5, 6], mono: true, dir: "tune", drift: 1, seed: 51, cx: 3, pat: "straight", rate: 1, gate: 8, swing: 0, poly: 0, chance: 0, ghost: 0, lv: -1, plen: 1, evo: 0, fx: [["flang", 8], ["djf", -12], ["dist", 5]], why: "A root held for three beats and a drop to the fifth below. Every other bar it rises instead."},
   {name: "OUT OF STEP", tech: "HALF TIME WEIGHT", bpm: 140, key: 4, mode: 1, maj: "Imaj7 IVmaj7", min: "DORIAN VAMP", octs: [0], shape: [5, 5, 5, 5], mono: true, dir: "tune", drift: 1, cx: 3, cxv: 75, pat: "straight", rate: 1, gate: 9, swing: 0, poly: 0, chance: 0, ghost: 0, dyn: 2, lv: 0, plen: 1, evo: 0, line: "0.~0.6.9 6.~0.1.7 7.~3.2.8 10.~-2.4.9 14.~1.2.7|0.~0.6.9 6.~0.1.7 7.~3.2.8 10.~-2.4.9 14.~1.2.7|0.~0.6.9 6.~0.1.7 7.~3.2.8 10.~-2.4.9 14.~1.2.7|0.~0.6.9 6.~0.1.7 7.~3.3.8 10.~5.3.8 13.~3.3.8|0.~0.6.9 6.~0.1.7 7.~3.2.8 10.~-2.4.9 14.~1.2.7|0.~0.6.9 6.~0.1.7 7.~3.2.8 10.~-2.4.9 14.~1.2.7|0.~0.10.9 12.~-4.4.8|0.~-2.8.8 8.~1.6.8", fx: [["verb", 8]]},
   {name: "NIGHT SHIFT", tech: "LOW CLUB ENGINE", bpm: 126, key: 11, mode: 1, maj: "I IV V IV", min: "i iv v i", octs: [0], shape: [5, 7, 4, 3], mono: true, dir: "tune", drift: 1, cx: 5, cxv: 75, pat: "straight", rate: 1, gate: 3, swing: 0, poly: 0, chance: 0, ghost: 0, dyn: 4, lv: 0, plen: 1, evo: 0, line: "0.1.1.9 2.1.1.4 3.1.1.5 5.1.1.7 7.1.1.4 8.1.1.8 10.8.1.8 12.1.1.6 13.1.1.4 15.-7.1.6|0.1.1.9 2.1.1.4 3.1.1.5 5.1.1.7 7.1.1.4 8.1.1.8 10.8.1.8 12.1.1.6 13.1.1.4 15.-7.1.6|0.1.1.9 2.1.1.4 3.1.1.5 5.1.1.7 7.1.1.4 8.1.1.8 10.10.1.8 12.1.1.6 13.8.1.4 15.-7.1.6|0.-5.1.9 2.-5.1.4 3.-5.1.5 5.-5.1.7 7.-5.1.4 8.-7.1.8 10.7.1.8 12.-7.1.6 13.-7.1.4 15.1.1.6|0.1.1.9 2.1.1.4 3.1.1.5 5.1.1.7 7.1.1.4 8.1.1.8 10.8.1.8 12.1.1.6 13.1.1.4 15.-7.1.6|0.1.1.9 2.1.1.4 3.1.1.5 5.5.1.7 7.1.1.4 8.1.1.8 10.8.1.8 12.7.1.6 13.1.1.4 15.-7.1.6|0.1.1.9 2.1.1.4 3.1.1.5 5.1.1.7 7.1.1.4 8.1.1.8 10.10.1.8 12.1.1.6 13.8.1.4 15.7.1.6|0.b2.1.9 2.b2.1.4 3.b2.1.5 5.b2.1.7 7.b2.1.4 8.-7.1.8 12.-7.1.6 13.-7.1.4 15.-7.1.6", fx: [["dist", 5], ["delay", 10], ["djf", -8]]},
   {name: "PENCIL REWIND", tech: "SLOW WIDE LINE", bpm: 92, key: 9, mode: 1, maj: "DOO-WOP", min: "LINE CLICHE", octs: [0], shape: [5, 5, 5, 5], mono: true, dir: "tune", drift: 1, cx: 2, cxv: 75, pat: "straight", rate: 1, gate: 9, swing: 0, poly: 0, chance: 0, ghost: 0, dyn: 2, lv: 0, plen: 1, evo: 0, line: "0.~0.6.9 6.~3.2.8 8.~7.4.8 12.~5.4.8|0.~0.6.9 6.~-2.8.8|0.~0.6.9 6.~3.2.8 8.~8.4.8 12.~7.4.8|0.~5.6.9 6.~3.8.8|0.~0.6.9 6.~3.2.8 8.~7.4.8 12.~5.4.8|0.~-4.6.9 6.~-2.8.8|0.~-5.8.9 8.~-1.6.8|0.~0.14.9", fx: [["verb", 14]]},
   {name: "BLACK ICE", tech: "LONG SLIDE LINE", bpm: 72, key: 6, mode: 1, maj: "I V vi IV", min: "ANDALUSIAN", octs: [-1], shape: [4, 6, 5, 7], mono: true, dir: "tune", drift: 1, seed: 55, cx: 3, pat: "straight", rate: 1, gate: 8, swing: 0, poly: 0, chance: 0, ghost: 0, lv: 0, plen: 1, evo: 0, fx: [["dist", 6], ["verb", 10]], why: "Half a bar low, then two quick notes high for the slide to catch. The second bar starts on the fifth to darken it."},
   {name: "LEFT UNSAID", tech: "A HEART THAT RACES", bpm: 88, key: 4, mode: 1, maj: "Imaj7 IVmaj7", min: "DORIAN VAMP", octs: [0], shape: [5, 5, 5, 5], mono: true, dir: "tune", drift: 1, cx: 2, cxv: 75, pat: "straight", rate: 1, gate: 5, swing: 0, poly: 0, chance: 0, ghost: 0, dyn: 0, lv: -1, plen: 1, evo: 0, line: "0.~0.8.9 8.~0.5.8 13.~3.3.8|0.~0.8.9 8.~3.5.8 13.~-2.3.8|0.~0.8.9 8.~0.5.8 13.~3.3.8|0.~0.8.9 8.~5.5.8 13.~3.3.8|0.~0.8.9 8.~0.5.8 13.~3.3.8|0.~0.8.9 8.~3.5.8 13.~-2.3.8|0.~0.8.9 8.~7.5.8 13.~5.3.8|0.~0.8.9 8.~3.5.8 13.~-2.3.8", fx: [["verb", 12]]},
   {name: "BROKEN SEVEN", tech: "CHOPPED LIKE A RECORD", bpm: 90, key: 9, mode: 1, maj: "Imaj7 IVmaj7", min: "DORIAN VAMP", octs: [0], shape: [5, 5, 5, 5], mono: true, dir: "tune", drift: 1, cx: 1, cxv: 75, pat: "straight", rate: 1, gate: 10, swing: 0, poly: 0, chance: 0, ghost: 0, dyn: 0, lv: 0, plen: 1, evo: 0, line: "0.~0.16.9|0.~0.12.9 12.~3.4.8|0.~0.16.9|0.~0.12.9 12.~-2.4.8|0.~0.16.9|0.~0.12.9 12.~3.4.8|0.~0.16.9|0.~0.8.9 8.~3.4.8 12.~5.4.8", fx: [["verb", 8]]},
   {name: "STORM DRAIN", tech: "WIDE DRUM AND BASS ROLLER", bpm: 172, key: 5, mode: 1, maj: "I V vi IV", min: "DORIAN VAMP", octs: [0], shape: [4, 5, 5, 5], mono: true, dir: "tune", drift: 1, cx: 2, cxv: 75, pat: "straight", rate: 1, gate: 8, swing: 0, poly: 0, chance: 0, ghost: 0, dyn: 4, lv: -1, plen: 1, evo: 0, line: "0.1.5.9 6.1.1.4 7.1.3.7 10.8.1.8 11.1.5.8|0.1.3.9 6.-7.6.8 14.1.1.5 15.1.1.6|0.1.5.9 6.1.1.4 7.1.3.7 10.10.1.8 11.8.5.7|2.1.2.8 6.b2.2.7 10.1.1.5 11.-7.5.8|0.1.9.9 10.8.1.8 11.7.5.7|0.1.3.9 6.-7.6.8 14.1.1.5 15.1.1.6|0.1.5.9 6.1.1.4 7.5.3.7 10.8.1.8 11.1.5.8|0.-5.7.8 8.-7.7.8", fx: [["wah", 16], ["trem", 14], ["djf", -10]]},
   {name: "CALL AND ANSWER", tech: "ORGAN BASS AFTER HOURS", bpm: 122, key: 10, mode: 1, maj: "ROYAL ROAD", min: "i iv v i", octs: [0], shape: [5, 6, 4, 3], mono: true, dir: "tune", drift: 1, cx: 3, cxv: 75, pat: "straight", rate: 1, gate: 4, swing: 2, poly: 0, chance: 0, ghost: 0, dyn: 4, lv: 0, plen: 1, evo: 0, line: "2.1.1.8 3.1.1.5 6.8.1.9 9.1.1.5 11.7.1.7 14.5.2.8|2.1.1.8 3.1.1.5 6.8.1.9 10.10.1.7 11.8.3.8|2.1.1.8 3.1.1.5 6.8.1.9 9.1.1.5 11.7.1.7 14.-7.2.8|2.-7.1.8 3.-7.1.5 6.7.1.9 11.-5.1.7 12.-5.3.8|2.1.1.8 3.1.1.5 6.8.1.9 9.1.1.5 11.7.1.7 14.5.2.8|2.1.1.8 3.1.1.5 6.8.1.9 10.12.1.7 11.10.3.8|2.4.1.8 3.4.1.5 6.8.1.9 9.4.1.5 11.7.1.7 14.8.2.8|2.5.1.8 3.5.1.5 6.8.1.9 11.-7.4.8", fx: [["trem", 10], ["verb", 8]]},
   {name: "BELL TRAIL", tech: "BELLS UNDER WATER", bpm: 90, key: 1, mode: 1, maj: "Imaj7 IVmaj7", min: "i iv v i", octs: [0], shape: [5, 6, 4, 5], mono: true, dir: "tune", drift: 1, cx: 1, cxv: 75, pat: "straight", rate: 1, gate: 9, swing: 0, poly: 0, chance: 0, ghost: 0, dyn: 4, lv: -1, plen: 1, evo: 0, line: "0.1.6.9 6.8.3.6 11.5.5.7|3.1.5.8 10.-7.6.7|0.1.6.9 6.8.3.6 11.10.2.6 14.7.2.5|3.5.3.7 8.-5.8.8|0.1.6.9 6.8.3.6 11.5.5.7|3.1.3.8 6.7.2.5 10.-7.6.7|0.b2.6.8 6.8.3.6 11.7.5.6|3.-5.3.7 8.-7.8.8", fx: [["ping", 10], ["verb", 14]]},
   {name: "PORCH LIGHT", tech: "PLUCKS IN GROUPS OF THREE", bpm: 120, key: 3, mode: 1, maj: "Imaj7 IVmaj7", min: "ANDALUSIAN", octs: [0], shape: [6, 7, 4, 3], mono: true, dir: "tune", drift: 1, cx: 5, cxv: 75, pat: "straight", rate: 1, gate: 4, swing: 0, poly: 0, chance: 0, ghost: 0, dyn: 4, lv: 0, plen: 1, evo: 0, line: "0.1.1.9 2.8.1.8 3.1.1.4 5.7.1.6 6.1.1.4 8.8.1.4 9.1.1.4 11.10.1.8 12.1.1.4 14.8.1.7|0.1.1.9 2.8.1.8 3.1.1.4 5.7.1.6 6.1.1.4 8.8.1.4 9.1.1.4 11.5.1.8 12.1.1.4 14.7.1.7|0.1.1.9 2.8.1.8 3.1.1.4 5.7.1.6 6.1.1.4 8.8.1.4 9.1.1.4 11.10.1.8 12.1.1.4 14.12.1.7|0.-7.1.9 2.7.1.8 3.-7.1.4 5.5.1.6 6.-7.1.4 8.7.1.4 9.-7.1.4 11.4.1.8 12.-7.1.4 14.5.1.7|0.1.1.9 2.8.1.8 3.1.1.4 5.7.1.6 6.1.1.4 8.8.1.4 9.1.1.4 11.10.1.8 12.1.1.4 14.8.1.7|0.1.1.9 2.8.1.8 3.1.1.4 4.1.1.4 5.7.1.6 6.1.1.4 8.8.1.4 9.1.1.4 11.5.1.8 12.1.1.4 13.-7.1.4 15.-7.1.4|0.-5.1.9 2.7.1.8 3.-5.1.4 5.5.1.6 6.-5.1.4 8.7.1.4 9.-5.1.4 11.8.1.8 12.-5.1.4 14.7.1.7|0.-7.1.9 2.7.1.8 3.-7.1.4 5.5.1.6 6.-7.1.4 9.-7.1.4 11.-7.3.8", fx: [["verb", 10], ["crush", 3]]},
   {name: "KNUCKLE WALK", tech: "SIXTEENTHS THAT CLIMB", bpm: 174, key: 9, mode: 1, maj: "I IV V IV", min: "DORIAN VAMP", octs: [0], shape: [5, 5, 5, 5], mono: true, dir: "tune", drift: 1, cx: 8, cxv: 75, pat: "straight", rate: 1, gate: 5, swing: 0, poly: 0, chance: 0, ghost: 0, dyn: 2, lv: 0, plen: 1, evo: 0, line: "0.~0.1.9 1.~0.1.5 2.~12.1.7 3.~0.1.6 4.~0.1.9 5.~7.1.5 6.~0.1.8 7.~0.1.6 8.~3.1.9 9.~0.1.5 10.~0.1.7 11.~10.1.6 12.~0.1.9 13.~0.1.5 14.~-2.1.8 15.~0.1.6|0.~0.1.9 1.~0.1.5 2.~12.1.7 3.~0.1.6 4.~0.1.9 5.~7.1.5 6.~0.1.8 7.~0.1.6 8.~3.1.9 9.~0.1.5 10.~0.1.7 11.~10.1.6 12.~0.1.9 13.~0.1.5 14.~-2.1.8 15.~0.1.6|0.~0.1.9 1.~0.1.5 2.~12.1.7 3.~0.1.6 4.~0.1.9 5.~7.1.5 6.~0.1.8 7.~0.1.6 8.~3.1.9 9.~0.1.5 10.~0.1.7 11.~10.1.6 12.~0.1.9 13.~0.1.5 14.~-2.1.8 15.~0.1.6|0.~0.1.9 1.~0.1.5 2.~12.1.7 3.~0.1.6 4.~0.1.9 5.~7.1.5 6.~0.1.8 7.~0.1.6 8.~5.1.9 9.~0.1.5 10.~0.1.7 11.~3.1.6 12.~0.1.9 13.~0.1.5 14.~1.1.8 15.~0.1.6|0.~0.1.9 1.~0.1.5 2.~12.1.7 3.~0.1.6 4.~0.1.9 5.~7.1.5 6.~0.1.8 7.~0.1.6 8.~3.1.9 9.~0.1.5 10.~0.1.7 11.~10.1.6 12.~0.1.9 13.~0.1.5 14.~-2.1.8 15.~0.1.6|0.~0.1.9 1.~0.1.5 2.~12.1.7 3.~0.1.6 4.~0.1.9 5.~7.1.5 6.~0.1.8 7.~0.1.6 8.~3.1.9 9.~0.1.5 10.~0.1.7 11.~10.1.6 12.~0.1.9 13.~0.1.5 14.~-2.1.8 15.~0.1.6|0.~-4.1.9 1.~-4.1.5 2.~8.1.7 3.~-4.1.6 4.~-4.1.9 5.~3.1.5 6.~-4.1.8 7.~-4.1.6 8.~0.1.9 9.~-4.1.5 10.~-4.1.7 11.~7.1.6 12.~-4.1.9 13.~-4.1.5 14.~3.1.8 15.~-4.1.6|0.~-2.1.9 1.~-2.1.5 2.~10.1.7 3.~-2.1.6 4.~-2.1.9 5.~5.1.5 6.~-2.1.8 7.~-2.1.6 8.~1.1.9 9.~-2.1.5 10.~-2.1.7 11.~8.1.6 12.~-2.1.9 13.~-2.1.5 14.~-5.1.8 15.~-2.1.6", fx: [["verb", 6]]}],
  [   // BEDS — one TEST per sound, in its place among the 33
   {name: "LAST FERRY", tech: "SLOW TWO-NOTE CALL", bpm: 60, key: 9, mode: 1, maj: "Imaj7 IVmaj7", min: "i VI III VII", octs: [0, 1], shape: [5, 5, 5, 6], mono: false, dir: "tune", drift: 1, seed: 34, cx: 2, pat: "straight", rate: 0, gate: 10, swing: 0, poly: 0, chance: 0, ghost: 0, lv: 0, plen: 1, evo: 0, fx: [["verb", 34]], why: "Two long notes go up, one answers from higher, and the phrase settles on the third. One chord, half a minute round, over a pad that keeps turning in the dark."},
   {name: "HAND OF GLASS", tech: "VOICE-LED HAND", bpm: 88, key: 9, mode: 1, maj: "Imaj7 IVmaj7", min: "DORIAN VAMP", octs: [0, 1], shape: [5, 5, 5, 5], mono: false, dir: "tonnetz", drift: 3, seed: 1, cx: 3, pat: "straight", rate: 1, gate: 6, swing: 0, poly: 0, chance: 0, ghost: 0, lv: 2, plen: 4, evo: 2, fx: [["verb", 24], ["ping", 10]], why: "Neo-Riemannian voice leading: three fingers on a seventh chord that only ever move to the nearest note, holding the notes two chords share, so the arpeggio never jumps. An Alberti figure from a pianist's left hand. DRIFT 3 moves one finger at a time; turn on AUTO and every chord change glides."},
   {name: "CANDLE HOUR", tech: "SUNG LONG LINE", bpm: 56, key: 9, mode: 1, maj: "Imaj7 IVmaj7", min: "i VI III VII", octs: [0, 1], shape: [5, 5, 5, 6], mono: false, dir: "tune", drift: 1, seed: 37, cx: 2, pat: "straight", rate: 0, gate: 10, swing: 0, poly: 0, chance: 0, ghost: 0, lv: 0, plen: 1, evo: 0, fx: [["verb", 40]], why: "A dark choir steps down from the third to the keynote and rests on the fifth. The vowel opens and closes so slowly that no two rounds are sung alike."},
   {name: "LETTERS UNSENT", tech: "SLOW PIANO TUNE", bpm: 66, key: 9, mode: 1, maj: "Imaj7 IVmaj7", min: "i VI III VII", octs: [0], shape: [5, 5, 5, 5], mono: false, dir: "tune", drift: 1, seed: 46, cx: 3, pat: "straight", rate: 1, gate: 8, swing: 0, poly: 0, chance: 0, ghost: 0, dyn: 5, lv: 0, plen: 1, evo: 0, fx: [["verb", 26]], why: "Three notes a bar: two steps and a long one that is left to ring. The third bar reaches higher, the fourth comes home."},
   {name: "SHORE DRIVE", tech: "RAIN IN TWO HANDS", bpm: 92, key: 6, mode: 1, maj: "ROYAL ROAD", min: "LINE CLICHE", octs: [0, 1], shape: [5, 5, 4, 6], mono: false, dir: "tune", drift: 2, cx: 5, cxv: 75, pat: "straight", rate: 1, gate: 8, swing: 0, poly: 0, chance: 0, ghost: 0, dyn: 4, lv: 0, plen: 1, evo: 0, line: "0.1.2.9 2.5.2.5 3.9.2.6 5.12.2.7 6.5.2.3 8.9.2.4 10.14.2.3 11.5.2.8 13.12.2.6 14.9.2.5|0.1.2.8 2.5.2.5 3.9.2.5 5.12.2.6 6.5.2.3 8.9.2.4 10.16.2.3 11.5.2.8 13.12.2.5 14.9.2.5|0.-6.2.9 2.5.2.5 3.8.2.6 5.12.2.7 6.5.2.3 8.8.2.4 10.14.2.3 11.5.2.8 13.12.2.6 14.8.2.5|0.-6.2.8 2.5.2.5 3.8.2.5 5.10.2.6 6.5.2.3 8.8.2.4 10.12.6.3|0.-4.2.9 2.4.2.5 3.8.2.6 5.11.2.7 6.4.2.3 8.8.2.4 10.13.2.3 11.4.2.8 13.11.2.6 14.8.2.5|0.-4.2.8 2.4.2.5 3.8.2.5 5.11.2.6 6.4.2.3 8.8.2.4 10.15.2.3 11.4.2.8 13.11.2.5 14.8.2.5|0.-7.2.9 2.4.2.5 3.9.2.6 5.11.2.7 6.4.2.3 8.9.2.4 10.14.2.3 11.4.2.8 13.11.2.6 14.9.2.5|0.-7.2.8 2.4.2.5 3.9.2.5 5.11.2.6 6.4.5.3 10.12.7.3", fx: [["trem", 10], ["phase", 8], ["verb", 18]]},
   {name: "PAPER LANTERN", tech: "DOUBLED KEYS", bpm: 96, key: 9, mode: 1, maj: "ROYAL ROAD", min: "i VI III VII", octs: [1], shape: [5, 5, 5, 6], mono: false, dir: "pinky", drift: 0, seed: 1, cx: 4, pat: "straight", rate: 1, gate: 8, swing: 0, poly: 0, chance: 0, ghost: 0, lv: 1, plen: 8, evo: 2, fx: [["verb", 20], ["ping", 8]], why: "Turn-of-the-century art-rock keys: a dark analog polysynth played like an electric piano, one plain saw as if recorded twice, the filter blinking open at each strike. The chord is rolled with its top note coming back between the others (PINKY UP), so one steady tone hangs over a slow eight-bar turn while the harmony moves underneath it."},
   {name: "POLAR NIGHT", tech: "WIDE SKY LINE", bpm: 58, key: 9, mode: 1, maj: "Imaj7 IVmaj7", min: "i VI III VII", octs: [0, 1], shape: [5, 5, 5, 6], mono: false, dir: "tune", drift: 1, seed: 41, cx: 2, pat: "straight", rate: 0, gate: 10, swing: 0, poly: 0, chance: 0, ghost: 0, lv: 0, plen: 1, evo: 0, fx: [["verb", 40]], why: "Three notes open upward and hang there. The second time they climb one further, then come down to the keynote."},
   {name: "FOUND TAPE", tech: "LOCKED LOOP SLIPS", bpm: 84, key: 10, mode: 0, maj: "Imaj7 IVmaj7", min: "ANDALUSIAN", octs: [0, 1], shape: [4, 4, 4, 6], mono: false, dir: "turing", drift: 1, seed: 12, cx: 3, pat: "straight", rate: 1, gate: 5, swing: 0, poly: 3, chance: 1, ghost: 0, lv: 3, plen: 8, evo: 2, fx: [["djf", -24], ["crush", 3], ["verb", 12]], why: "A shift-register loop plays a found phrase that repeats like a sampled record and slips one note now and then, the way a producer re-flips a chop, and its seven-eighths length only lines up with the bar again in bar eight, where the eight-bar phrase turns round. Tape-worn tones behind a dark low-pass carry a backdoor progression (Imaj9, flat-VImaj7, the borrowed iv9, flat-VII13) that comes home sideways."},
   {name: "PEBBLE RAIN", tech: "COIN TOSS MEMORY", bpm: 96, key: 9, mode: 1, maj: "CANON", min: "ANDALUSIAN", octs: [0, 1], shape: [5, 5, 5, 5], mono: false, dir: "dejavu", drift: 2, seed: 80, cx: 4, pat: "straight", rate: 1, gate: 5, swing: 0, poly: 0, chance: 0, ghost: 0, lv: 0, plen: 4, evo: 2, pedal: 1, steps: "1010101010101000", fx: [["verb", 22], ["ping", 12]], why: "A coin-toss memory: for every note a coin chooses a low hand or a high hand, and the machine remembers every toss, so the tune it made comes round again. DRIFT 2 redraws one remembered toss now and then, the deja vu idea. Driftwood at 96."},
   {name: "NITRATE REEL", tech: "CHROMATIC INNER LINE", bpm: 76, key: 6, mode: 1, maj: "I V vi IV", min: "LINE CLICHE", octs: [1], shape: [4, 4, 5, 6], mono: false, dir: "tune", drift: 1, seed: 52, cx: 3, pat: "straight", rate: 1, gate: 8, swing: 0, poly: 0, chance: 0, ghost: 0, lv: 0, plen: 1, evo: 0, fx: [["verb", 24], ["delay", 10]], why: "On a minor chord that keeps its root, one voice falls by half steps (add9, minor-major ninth, minor ninth, minor six-nine) and carries on through iv9 to the root of the dominant: the noir line of old film scores. Each chord falls through its notes in a 3+3+2 lilt, so the sinking line is heard in every bar, on wobbling tape strings."},
   {name: "SUNDAY TINES", tech: "SWUNG TINE ROLLS", bpm: 86, key: 9, mode: 1, maj: "ii V I", min: "DORIAN VAMP", octs: [0, 1], shape: [5, 5, 5, 5], mono: false, dir: "pinky", drift: 0, seed: 1, cx: 3, pat: "swing", rate: 2, gate: 4, swing: 0, poly: 0, chance: 0, ghost: 0, lv: 2, plen: 4, evo: 3, fx: [["phase", 10], ["verb", 15]], why: "Neo-soul keys: chord tones rolled under a top note that keeps coming back in swung sixteenths over a Dorian vamp, through a gentle phaser."},
   {name: "TREETOP WALK", tech: "RISE AND LEAN", bpm: 64, key: 7, mode: 1, maj: "Imaj7 IVmaj7", min: "DORIAN VAMP", octs: [0, 1], shape: [4, 3, 7, 8], mono: false, dir: "tune", drift: 1, seed: 54, cx: 3, pat: "straight", rate: 1, gate: 9, swing: 0, poly: 0, chance: 0, ghost: 0, lv: -3, plen: 1, evo: 0, fx: [["verb", 32], ["ping", 8]], why: "A long note, a small dip, and a rise that hangs. Each bar rises a little further than you expect, and the last one settles back on the keynote."},
   {name: "NINE FATHOMS", tech: "DEEP TAPE LOOPS", bpm: 50, key: 9, mode: 1, maj: "Imaj7 IVmaj7", min: "i VI III VII", octs: [0, 1], shape: [5, 5, 5, 6], mono: false, dir: "loops", drift: 1, seed: 2, cx: 1, pat: "straight", rate: 0, gate: 10, swing: 0, poly: 0, chance: 0, ghost: 0, lv: 0, plen: 1, evo: 0, fx: [["verb", 38]], why: "One held chord, twenty minutes: each of its notes returns on a loop of its own length, the way ambient tape pieces were made, through a pad whose layers, wind and stereo place each move on a slow clock of their own. Nothing repeats and nothing hurries."},
   {name: "SLEEPING WHALE", tech: "ONE LONG BREATH A BAR", bpm: 52, key: 2, mode: 0, maj: "Imaj7 IVmaj7", min: "i VI III VII", octs: [0], shape: [5, 3, 5, 8], mono: false, dir: "tune", drift: 1, seed: 56, cx: 3, pat: "straight", rate: 1, gate: 10, swing: 0, poly: 0, chance: 0, ghost: 0, lv: -3, plen: 1, evo: 0, fx: [["verb", 32], ["phase", 6]], why: "Four notes in four bars, each one a slow breath in and out: the seventh, the fifth, the sixth, the third. It never touches the keynote, so it never quite wakes."},
   {name: "PAGER CODE", tech: "SHORT KEYS HOOK", bpm: 92, key: 7, mode: 1, maj: "ROYAL ROAD", min: "DORIAN VAMP", octs: [1], shape: [6, 6, 2, 4], mono: false, dir: "tune", drift: 1, seed: 3, cx: 3, pat: "straight", rate: 1, gate: 4, swing: 0, poly: 0, chance: 0, ghost: 0, lv: -1, plen: 1, evo: 0, fx: [["ping", 12], ["verb", 14]], why: "A small hook from the keynote down to the fifth. The second time it leaps up instead, and the fourth bar brings it home."},
   {name: "TALL GRASS", tech: "LOW CHANT, HIGH WHISTLE", bpm: 72, key: 2, mode: 1, maj: "Imaj7 IVmaj7", min: "DORIAN VAMP", octs: [-1, 0], shape: [5, 5, 5, 6], mono: false, dir: "tune", drift: 1, seed: 58, cx: 2, pat: "straight", rate: 0, gate: 10, swing: 0, poly: 0, chance: 0, ghost: 0, lv: 0, plen: 1, evo: 0, fx: [["verb", 30]], why: "A chant that hardly leaves its first note, four long breaths and home. Above it one overtone at a time is whistled out of the voice itself, a second tune nobody has to play."},
   {name: "DUST JACKET", tech: "CALL AND MEMORY", bpm: 90, key: 8, mode: 1, maj: "DOO-WOP", min: "MINOR BLUES", octs: [0, 1], shape: [4, 4, 4, 6], mono: false, dir: "dejavu", drift: 2, seed: 23, cx: 3, pat: "swing", rate: 2, gate: 6, swing: 0, poly: 0, chance: 1, ghost: 5, lv: 0, plen: 4, evo: 3, fx: [["trem", 10], ["djf", -16], ["verb", 14]], why: "Like a keys player who states a lick, repeats it, bends the ending and brings it back, a coin-toss memory replays its own past with small changes, while a second hand answers upside down a 32nd late. Swung sixteenths on worn tones ride the minor circle of fifths through all seven degrees (i9, iv9, VII13, IIImaj9, VImaj9, a half-diminished ii, V7 flat thirteen), the turnaround jazz-rap loves to loop."},
   {name: "SPRING TIDE", tech: "RISING TIDE SEQUENCE", bpm: 96, key: 11, mode: 1, maj: "CANON", min: "DORIAN VAMP", octs: [0], shape: [5, 3, 4, 7], mono: false, dir: "tune", drift: 1, seed: 60, cx: 3, pat: "straight", rate: 0, gate: 9, swing: 0, poly: 0, chance: 0, ghost: 0, lv: -4, plen: 1, evo: 0, fx: [["verb", 28], ["djf", -8]], why: "Each pass the figure starts one chord tone higher and then drops back to where it began, the old melodic sequence run by an accumulator, so the line keeps rising while the harmony sinks: one minor-ninth shape planed down a whole step and back, two bars each. The drone's slow attacks let every note swell in like water, and a round restates the line a half note and a bar later."},
   {name: "WOVEN AIR", tech: "PERMUTATIONS", bpm: 112, key: 9, mode: 1, maj: "I V vi IV", min: "i iv v i", octs: [0, 1], shape: [5, 4, 5, 6], mono: false, dir: "permute", drift: 4, seed: 38, cx: 3, pat: "straight", rate: 1, gate: 9, swing: 0, poly: 0, chance: 0, ghost: 0, lv: -2, plen: 8, evo: 1, fx: [["ping", 20], ["verb", 35]], why: "Permutations of a few notes: five chord tones whose order changes by plain hunt, the change-ringing method, where neighbours swap in pairs and the order comes home after ten changes, read through a fixed score of gates that leaves gaps. Crystal through ping-pong and a large room."},
   {name: "TOP FLOOR", tech: "TWO CHORDS AND THE ROOM", bpm: 78, key: 1, mode: 1, maj: "12-BAR BLUES", min: "DORIAN VAMP", octs: [1], shape: [7, 7, 1, 3], mono: false, dir: "tune", drift: 1, cx: 1, cxv: 75, pat: "straight", rate: 1, gate: 8, swing: 2, poly: 0, chance: 0, ghost: 0, dyn: 4, lv: 5, plen: 1, evo: 0, line: "0.~0~7~15~22.5.8 7.~10~15~22.1.4 10.~10~17~22~26.5.7|3.~10~15~22.1.5 6.~7~14~19~22.8.7|0.~5~12~20~24.5.8 7.~12~20~24.1.4 10.~12~19~24~27.5.6|2.~-2~8~14~17.6.7 11.~5~14~17.1.4 12.~5~10~15.4.6|0.~0~7~15~22.5.8 7.~10~15~22.1.4 10.~10~17~22~26.5.7|3.~10~15~22.1.5 6.~7~14~19~27.9.7|0.~-4~8~15~19.7.8 8.~3~10~15~19.7.6|0.~-2~8~14~17.12.7", fx: [["wah", 14], ["phase", 6]]},
   {name: "HALF SPEED", tech: "SLOWED HAZE", bpm: 68, key: 8, mode: 0, maj: "ii V I", min: "i VI III VII", octs: [1], shape: [3, 3, 6, 8], mono: false, dir: "updown", drift: 0, seed: 1, cx: 2, pat: "straight", rate: 1, gate: 9, swing: 0, poly: 0, chance: 0, ghost: 4, lv: -3, plen: 4, evo: 2, fx: [["verb", 36], ["delay", 12], ["djf", -20]], why: "Slowing a record down lowers and stretches it into something heavier and dreamier: a crawling tempo, long overlapping notes and a pitched-down twin an octave below, through a long reverb and a darkening filter. The chords climb the scale (ii9, iii7, IVmaj9) to a suspended dominant that relaxes back instead of resolving, so it never touches home."},
   {name: "OPENING TITLES", tech: "STRINGS THROUGH A SHUTTER", bpm: 110, key: 0, mode: 1, maj: "ii V I", min: "MINOR BLUES", octs: [0], shape: [5, 5, 5, 5], mono: false, dir: "tune", drift: 1, cx: 1, cxv: 75, pat: "straight", rate: 1, gate: 5, swing: 0, poly: 0, chance: 0, ghost: 0, dyn: 2, lv: 0, plen: 1, evo: 0, line: "0.~0~7~14~15.16.8|0.~0~7~14~15.16.8|0.~-4~8~12~19.16.8|0.~-4~8~12~19.16.8|0.~-9~3~10~14.16.8|0.~-9~3~10~14.16.8|0.~-7~5~12~15.16.8|0.~-5~7~11~14.16.8", fx: [["verb", 22], ["ping", 8]]},
   {name: "BEFORE DAWN", tech: "BOWLS ON UNEQUAL LOOPS", bpm: 60, key: 5, mode: 0, maj: "Imaj7 IVmaj7", min: "i VI III VII", octs: [0, 1], shape: [5, 5, 5, 7], mono: false, dir: "loops", drift: 1, seed: 70, cx: 1, pat: "straight", rate: 0, gate: 10, swing: 0, poly: 0, chance: 0, ghost: 0, lv: 0, plen: 1, evo: 0, fx: [["verb", 30]], why: "Each bowl keeps a circle of its own, seven, eleven, thirteen steps, so the same bowls never line up twice the same way. Between strikes the rims go on singing."},
   {name: "HIGH WATER", tech: "VOICES CUT TO A PATTERN", bpm: 92, key: 2, mode: 1, maj: "Imaj7 IVmaj7", min: "DORIAN VAMP", octs: [0], shape: [5, 5, 5, 5], mono: false, dir: "tune", drift: 1, cx: 1, cxv: 75, pat: "straight", rate: 1, gate: 5, swing: 0, poly: 0, chance: 0, ghost: 0, dyn: 2, lv: 0, plen: 1, evo: 0, line: "0.~0~7~12~15.16.8|0.~0~7~12~15.16.8|0.~-4~3~12~15.16.8|0.~-4~3~12~14.16.8|0.~0~7~12~15.16.8|0.~0~7~12~19.16.8|0.~-5~5~12~14.16.8|0.~-5~2~11~14.16.8", fx: [["verb", 24]]},
   {name: "SLOW COLONY", tech: "MODULAR CELLS", bpm: 112, key: 11, mode: 0, maj: "Imaj7 IVmaj7", min: "DORIAN VAMP", octs: [1], shape: [5, 5, 3, 6], mono: false, dir: "tune", drift: 1, seed: 67, cx: 3, pat: "straight", rate: 1, gate: 4, swing: 0, poly: 0, chance: 0, ghost: 0, lv: 0, plen: 1, evo: 0, fx: [["verb", 14], ["ping", 8]], why: "Short cells repeat many times before giving way to the next while a second voice trails one cell behind, over a steady quarter-note pulse on the chord's top note: the open-score method of early minimalism. One major-seventh shape moves through chromatic rooms (I, flat-III, flat-VI, flat-II), so the same small cells keep finding new light."},
   {name: "TERMINAL HYMN", tech: "UNEQUAL TAPE LOOPS", bpm: 66, key: 9, mode: 1, maj: "Imaj7 IVmaj7", min: "DORIAN VAMP", octs: [0, 1], shape: [4, 3, 7, 7], mono: false, dir: "loops", drift: 1, seed: 22, cx: 3, pat: "straight", rate: 0, gate: 8, swing: 0, poly: 0, chance: 0, ghost: 0, lv: 3, plen: 8, evo: 1, fx: [["verb", 42]], why: "Classic ambient tape-loop practice: each chord tone on its own tape-like loop of a different length (7, 9, 11, 13 or 17 steps, the root on the shortest), sparse and slow, so the voices meet in combinations that take hours to repeat."},
   {name: "ROSE WINDOW", tech: "ONE CHORD, TORN AND HEALED", bpm: 60, key: 4, mode: 1, maj: "Imaj7 IVmaj7", min: "DORIAN VAMP", octs: [0], shape: [5, 5, 5, 6], mono: false, dir: "chord", drift: 0, seed: 1, cx: 1, pat: "straight", rate: 0, gate: 10, swing: 0, poly: 0, chance: 0, ghost: 0, lv: 0, plen: 1, evo: 0, fx: [["verb", 26], ["ping", 8]], why: "One chord and nothing else. The sound holds it whole, tears it into slices on the beat, scatters them left and right, then lets it close again."},
   {name: "HOME BY DARK", tech: "SLOW STRING MELODY", bpm: 60, key: 9, mode: 1, maj: "Imaj7 IVmaj7", min: "i VI III VII", octs: [0, 1], shape: [5, 5, 5, 6], mono: false, dir: "tune", drift: 1, seed: 40, cx: 2, pat: "straight", rate: 0, gate: 10, swing: 0, poly: 0, chance: 0, ghost: 0, lv: 0, plen: 1, evo: 0, fx: [["verb", 34]], why: "A long note, a small lean upward and back, then the fifth. The strings warm and cool underneath as if a cloud were passing."},
   {name: "DRY SEASON", tech: "MALLET TUNE", bpm: 100, key: 9, mode: 1, maj: "Imaj7 IVmaj7", min: "DORIAN VAMP", octs: [1], shape: [6, 5, 1, 5], mono: false, dir: "tune", drift: 1, seed: 71, cx: 3, pat: "straight", rate: 1, gate: 3, swing: 0, poly: 0, chance: 0, ghost: 0, lv: -2, plen: 1, evo: 0, fx: [["verb", 16], ["ping", 8]], why: "Up in three hops and back by two small steps. The second bar answers low, the third jumps one note higher, and the fourth rocks home."},
   {name: "LIGHTHOUSE STAIRS", tech: "SLOW STEPS DOWN", bpm: 66, key: 8, mode: 0, maj: "Imaj7 IVmaj7", min: "MINOR BLUES", octs: [0, 1], shape: [5, 5, 5, 6], mono: false, dir: "tune", drift: 1, seed: 72, cx: 2, pat: "straight", rate: 0, gate: 10, swing: 0, poly: 0, chance: 0, ghost: 0, lv: 0, plen: 1, evo: 0, fx: [["verb", 26], ["ping", 8]], why: "Two notes a bar, always walking down. The light in the sound falls with them, overtone by overtone, and there is always another step."},
   {name: "NO SUMMIT", tech: "STEPS THAT KEEP CLIMBING", bpm: 58, key: 10, mode: 1, maj: "Imaj7 IVmaj7", min: "LINE CLICHE", octs: [-1, 0], shape: [5, 5, 5, 6], mono: false, dir: "tune", drift: 0, seed: 73, cx: 2, pat: "straight", rate: 0, gate: 10, swing: 0, poly: 0, chance: 0, ghost: 0, lv: 0, plen: 1, evo: 0, fx: [["verb", 28], ["phase", 5]], why: "Two steps up, two more, one back to climb again. Under the line the whole sound rises too, and by the time it should have reached the top it is starting from below."},
   {name: "SLOW MIRAGE", tech: "SLOW PHASING", bpm: 72, key: 9, mode: 1, maj: "ROYAL ROAD", min: "AEOLIAN CADENCE", octs: [0, 1], shape: [5, 4, 5, 7], mono: false, dir: "phase", drift: 3, seed: 1, cx: 3, pat: "straight", rate: 0, gate: 6, swing: 0, poly: 0, chance: 0, ghost: 8, lv: -1, plen: 8, evo: 0, fx: [["verb", 35], ["flang", 10]], why: "Tape-loop phasing slowed to a breath: the classic two-voice phasing process (one copy starts half a figure away and slips a note further every eight rounds) on a shimmering pad at half speed, with a tape-flange sweep and a glint two octaves up, so the resulting patterns surface as drifting harmony."},
   {name: "MOONLESS TIDE", tech: "ONE NOTE A BAR", bpm: 54, key: 9, mode: 1, maj: "Imaj7 IVmaj7", min: "i VI III VII", octs: [0, 1], shape: [5, 5, 5, 6], mono: false, dir: "tune", drift: 1, seed: 38, cx: 2, pat: "straight", rate: 0, gate: 10, swing: 0, poly: 0, chance: 0, ghost: 0, lv: 2, plen: 1, evo: 0, fx: [["verb", 42]], why: "Dark ambient practice: a drone, one long high note a bar, and all the change inside the sound. Two filters breathe at unrelated speeds, one about every forty seconds and one every hundred, so the light on the water is never the same twice."}],
  [   // LEAD — one TEST per sound, in its place among the 33
   {name: "VERANDA RAIN", tech: "SITAR TUNE, OPEN STRING", bpm: 88, key: 1, mode: 1, maj: "Imaj7 IVmaj7", min: "DORIAN VAMP", octs: [0], shape: [5, 5, 5, 5], mono: false, dir: "tune", drift: 1, seed: 78, cx: 3, pat: "straight", rate: 1, gate: 9, swing: 0, poly: 0, chance: 0, ghost: 0, dyn: 4, lv: 0, plen: 1, evo: 0, fx: [["verb", 28], ["delay", 12]], why: "A small turn around the keynote. In every bar one or two strings run backwards into the next note, and the last bar settles under the note it began on."},
   {name: "LAMPLIGHTER", tech: "SUMMED LAMPS", bpm: 108, key: 9, mode: 1, maj: "DOO-WOP", min: "ANDALUSIAN", octs: [0, 1], shape: [5, 5, 5, 5], mono: false, dir: "lights", drift: 2, seed: 4, cx: 3, pat: "straight", rate: 1, gate: 5, swing: 0, poly: 0, chance: 0, ghost: 0, lv: -2, plen: 4, evo: 2, fx: [["verb", 18]], why: "A lamp sequencer: a ring of sixteen lamps with a few lit, marching round. Each lit lamp adds its knob to the note and a second row adds a harmony on top, so moving one knob moves every note that lamp lights: a motif shifting, never a wrong note. Sepia piano at 108."},
   {name: "CANDLE VOICES", tech: "PRISM IN THREES", bpm: 112, key: 4, mode: 1, maj: "ROYAL ROAD", min: "i VI III VII", octs: [0], shape: [4, 3, 6, 6], mono: false, dir: "shapes", drift: 1, seed: 13, cx: 5, pat: "straight", rate: 1, gate: 5, swing: 0, poly: 0, chance: 0, ghost: 0, dyn: 4, lv: -1, plen: 4, evo: 0, fx: [["verb", 35], ["delay", 18]]},
   {name: "CITY BLOCKS", tech: "TWO-CLOCK WALK", bpm: 116, key: 9, mode: 1, maj: "ROYAL ROAD", min: "ANDALUSIAN", octs: [-1, 0], shape: [5, 5, 5, 5], mono: false, dir: "grid", drift: 3, seed: 6, cx: 3, pat: "straight", rate: 1, gate: 4, swing: 0, poly: 0, chance: 0, ghost: 0, lv: 1, plen: 8, evo: 1, fx: [["crush", 50], ["delay", 50], ["fold", 2.5], ["ping", 16], ["trem", 80]], why: "A two-clock map: sixteen notes on a four-by-four map walked by two clocks, one across every step and one down every fifth, so sixteen notes make a walk twenty steps long that slides against the bar. Two doors are shut. Low, folded and crushed, with a hard tremolo and a long echo."},
   {name: "MUSIC BOX DREAD", tech: "DARK MUSIC BOX", bpm: 71, key: 0, mode: 1, maj: "Imaj7 IVmaj7", min: "ANDALUSIAN", octs: [1], shape: [5, 5, 5, 5], mono: false, dir: "tune", drift: 1, seed: 47, cx: 3, pat: "straight", rate: 1, gate: 6, swing: 0, poly: 0, chance: 0, ghost: 0, lv: -1, plen: 1, evo: 0, fx: [["verb", 30], ["ping", 14]], why: "A high note, a lower one, and the high note again. The one between is what makes it uneasy."},
   {name: "FRONT ROOM", tech: "NIGHT PIANO, TWO HANDS", bpm: 76, key: 8, mode: 1, maj: "ROYAL ROAD", min: "i iv v i", octs: [0], shape: [5, 5, 5, 5], mono: false, dir: "tune", drift: 1, cx: 3, cxv: 75, pat: "straight", rate: 1, gate: 9, swing: 0, poly: 0, chance: 0, ghost: 0, dyn: 5, lv: 0, plen: 1, evo: 0, line: "0.1.4.8 2.5.2.4 4.10.3.7 7.9.1.4 8.5.2.5 11.8.1.4 12.12.4.8|0.-7.4.7 2.5.2.4 4.9.3.6 8.5.2.4 10.10.6.7|0.-6.4.8 2.5.2.4 4.10.2.6 6.12.2.7 8.8.2.4 11.12.1.5 12.14.4.9|0.-6.4.6 3.8.1.4 4.12.6.7 11.5.1.3 12.8.4.5|0.-4.4.7 2.4.2.4 4.8.2.5 7.11.1.5 8.13.6.8|0.-4.4.6 2.4.2.4 6.11.2.5 8.8.2.4 11.11.1.5 12.10.4.6|0.-5.4.7 2.5.2.4 4.9.2.5 6.11.2.6 8.14.2.8 11.11.1.4 12.9.4.6|0.-5.6.6 3.5.1.3 6.9.2.4 9.7.7.5", fx: [["verb", 26]]},
   {name: "PAPER KITE", tech: "RINGS THAT ADD UP", bpm: 104, key: 11, mode: 1, maj: "I V vi IV", min: "MINOR BLUES", octs: [0], shape: [5, 4, 6, 6], mono: false, dir: "lights", drift: 1, seed: 25, cx: 4, pat: "straight", rate: 1, gate: 6, swing: 0, poly: 0, chance: 0, ghost: 0, dyn: 4, lv: 0, plen: 4, evo: 0, fx: [["verb", 18], ["delay", 10]]},
   {name: "BREATH TRAILS", tech: "STEPPED BREATH MELISMA", bpm: 82, key: 2, mode: 1, maj: "ii V I", min: "ANDALUSIAN", octs: [0], shape: [4, 3, 5, 6], mono: true, dir: "tune", drift: 1, seed: 50, cx: 3, pat: "straight", rate: 1, gate: 9, swing: 0, poly: 0, chance: 0, ghost: 0, lv: 0, plen: 1, evo: 0, fx: [["delay", 14], ["verb", 22]], why: "A singer's melisma on a breath flute: a random walk to the neighbouring chord tone that starts again every eight bars, so the melisma becomes a phrase you can learn, on a lopsided broken groove, with the gate set so just one note a bar overlaps and slides into the next. Underneath, the descending minor tetrachord in soul extensions ends on a sharp-nine dominant whose sharp nine is the same pitch as the key's flat seventh, rubbing against its own leading tone."},
   {name: "GRAVEL ROAD", tech: "TWO STRANDS", bpm: 124, key: 2, mode: 1, maj: "I IV V IV", min: "i VI III VII", octs: [0], shape: [5, 5, 5, 6], mono: false, dir: "tune", drift: 1, cx: 8, cxv: 75, pat: "straight", rate: 1, gate: 4, swing: 0, poly: 0, chance: 0, ghost: 0, dyn: 4, lv: 0, plen: 1, evo: 0, line: "0.1.1.8 1.12.1.4 2.5.1.5 3.1.1.9 4.12.1.4 5.8.1.5 6.5.1.7 7.12.1.4 8.1.1.8 9.5.1.4 10.12.1.5 11.8.1.7 12.1.1.4 13.12.1.5 14.5.1.6 15.8.1.4|0.1.1.8 1.12.1.4 2.5.1.5 3.1.1.9 4.12.1.4 5.8.1.5 6.5.1.7 7.14.1.5 8.1.1.8 9.5.1.4 10.12.1.5 11.8.1.7 12.1.1.4 13.12.1.6 14.5.1.4 15.8.1.5|0.1.1.8 1.12.1.4 2.5.1.5 3.1.1.9 4.12.1.4 5.8.1.5 6.5.1.7 7.12.1.4 8.1.1.8 9.5.1.4 10.10.1.5 11.8.1.7 12.1.1.4 13.12.1.5 14.5.1.6 15.8.1.4|0.1.1.8 1.11.1.4 2.5.1.5 3.1.1.9 4.11.1.4 5.8.1.5 6.5.1.7 7.11.1.5 8.1.1.8 9.5.1.4 10.10.1.5 11.8.1.7 12.1.1.4 13.11.1.6 14.5.1.4 15.8.1.5|0.1.1.8 1.12.1.4 2.7.1.5 3.1.1.9 4.12.1.4 5.8.1.5 6.7.1.7 7.12.1.4 8.1.1.8 9.7.1.4 10.12.1.5 11.8.1.7 12.1.1.4 13.14.1.5 14.7.1.6 15.8.1.4|0.1.1.8 1.12.1.4 2.7.1.5 3.1.1.9 4.12.1.4 5.8.1.5 6.7.1.7 7.15.1.5 8.1.1.8 9.7.1.4 10.14.1.5 11.8.1.7 12.1.1.4 13.12.1.6 14.7.1.4 15.8.1.5|0.b2.1.8 1.11.1.4 2.6.1.5 3.b2.1.9 4.11.1.4 5.8.1.5 6.6.1.7 7.11.1.4 8.b2.1.8 9.6.1.4 10.11.1.5 11.8.1.7 12.b2.1.4 13.11.1.5 14.6.1.6 15.8.1.4|0.1.1.8 1.12.1.4 2.5.1.5 3.1.1.9 4.12.1.4 5.8.1.5 6.5.1.7 7.12.1.5 8.1.1.8 9.5.1.4 10.10.1.5 11.8.1.7 12.5.4.4", fx: [["verb", 14], ["ping", 8]]},
   {name: "HUSHED BRASS", tech: "BELLS ON CUT TAPE", bpm: 100, key: 1, mode: 1, maj: "ii V I", min: "MINOR BLUES", octs: [0], shape: [5, 5, 5, 5], mono: false, dir: "tune", drift: 1, cx: 1, cxv: 75, pat: "straight", rate: 1, gate: 5, swing: 0, poly: 0, chance: 0, ghost: 0, dyn: 2, lv: 0, plen: 1, evo: 0, line: "0.~0~7~14.16.8|0.~0~7~14.16.8|0.~0~8~15.16.8|0.~0~8~15.16.8|0.~3~10~17.16.8|0.~3~10~17.16.8|0.~-2~5~14.16.8|0.~-2~5~12.16.8", fx: [["verb", 22], ["ping", 10]]},
   {name: "VENETIAN BLINDS", tech: "SLATS OF LIGHT", bpm: 88, key: 9, mode: 1, maj: "Imaj7 IVmaj7", min: "LINE CLICHE", octs: [0], shape: [5, 4, 5, 7], mono: false, dir: "tune", drift: 1, cx: 5, cxv: 75, pat: "straight", rate: 1, gate: 6, swing: 0, poly: 0, chance: 0, ghost: 0, dyn: 4, lv: 0, plen: 1, evo: 0, line: "0.1.1.9 2.8.1.5 3.10.1.7 5.12.1.8 6.8.1.4 8.10.1.5 9.1.1.7 11.12.1.7 12.8.1.4 14.10.1.5|0.1.1.8 2.7.1.5 3.10.1.7 5.12.1.8 6.7.1.5 8.10.1.4 9.1.1.7 11.14.1.7 12.7.1.4 14.10.1.5|0.1.1.9 2.6.1.5 3.10.1.7 5.12.1.8 6.6.1.4 8.10.1.5 9.1.1.7 11.12.1.7 12.6.1.4 14.10.1.5|0.1.1.8 2.5.1.5 3.9.1.7 5.12.1.8 6.5.1.5 8.9.1.4 9.1.1.7 11.11.1.7 12.5.1.4 14.9.1.5|0.1.1.9 2.8.1.5 3.10.1.7 5.12.1.8 6.8.1.4 8.10.1.5 9.1.1.7 11.15.1.7 12.8.1.4 14.12.1.5|0.1.1.8 2.7.1.5 3.10.1.7 5.14.1.8 6.7.1.5 8.10.1.4 9.1.1.7 11.12.1.7 12.7.1.4 14.10.1.5|0.1.1.9 2.6.1.5 3.10.1.7 5.13.1.8 6.6.1.4 8.10.1.5 9.1.1.7 11.12.1.7 12.6.1.4 14.10.1.5|0.1.1.8 2.5.1.5 3.9.1.7 5.11.1.8 6.5.1.5 8.9.3.4 11.7.4.7", fx: [["verb", 24], ["djf", -8]]},
   {name: "ORCHARD GATE", tech: "HARP PHRASE", bpm: 92, key: 1, mode: 1, maj: "Imaj7 IVmaj7", min: "i VI III VII", octs: [-2, -1], shape: [5, 6, 5, 6], mono: true, dir: "tune", drift: 1, seed: 54, cx: 3, cxv: 75, pat: "straight", rate: 1, gate: 6, swing: 0, poly: 0, chance: 0, ghost: 0, lv: 0, plen: 1, evo: 0, fx: [["verb", 18], ["delay", 8]], why: "Octave, fifth, ninth, octave: a small turn on the strings with a gap in the middle for them to ring. Every second bar comes to rest."},
   {name: "HILLSIDE CALL", tech: "BREATH AND ANSWER", bpm: 78, key: 10, mode: 1, maj: "CANON", min: "DORIAN VAMP", octs: [0], shape: [4, 3, 6, 6], mono: true, dir: "tune", drift: 1, seed: 55, cx: 3, pat: "straight", rate: 1, gate: 9, swing: 0, poly: 0, chance: 0, ghost: 0, lv: 0, plen: 1, evo: 0, fx: [["ping", 14], ["verb", 24]], why: "A quick climb to a long high note, then a fall that takes the whole next bar. The third bar calls higher, and the last one walks home."},
   {name: "SNOW STATIC", tech: "CHIP CHORD FLICKER", bpm: 140, key: 6, mode: 1, maj: "DOO-WOP", min: "i VI III VII", octs: [0, 1], shape: [5, 4, 1, 4], mono: false, dir: "tune", drift: 1, cx: 8, cxv: 75, pat: "straight", rate: 1, gate: 3, swing: 0, poly: 0, chance: 0, ghost: 0, dyn: 4, lv: -2, plen: 1, evo: 0, line: "0.1.1.9 1.8.1.5 2.12.1.5 3.1.1.9 4.8.1.5 5.12.1.5 6.1.1.9 7.8.1.5 8.10.1.5 9.1.1.9 10.8.1.5 11.10.1.5 12.1.1.9 13.8.1.5 14.12.1.6 15.8.1.4|0.1.1.9 1.8.1.5 2.12.1.5 3.1.1.9 4.8.1.5 5.12.1.5 6.1.1.9 7.8.1.5 8.14.1.5 9.1.1.9 10.8.1.5 11.14.1.5 12.1.1.9 13.8.1.5 14.12.1.6 15.8.1.4|0.3.1.9 1.7.1.5 2.12.1.5 3.3.1.9 4.7.1.5 5.12.1.5 6.3.1.9 7.7.1.5 8.10.1.5 9.3.1.9 10.7.1.5 11.10.1.5 12.3.1.9 13.7.1.5 14.12.1.6 15.7.1.4|0.3.1.9 1.7.1.5 2.12.1.5 3.3.1.9 4.7.1.5 5.12.1.5 6.3.1.9 7.7.1.5 8.14.1.5 9.3.1.9 10.7.1.5 11.14.1.5 12.3.1.9 13.7.1.5 14.10.1.6 15.7.1.4|0.4.1.9 1.8.1.5 2.#13.1.5 3.4.1.9 4.8.1.5 5.#13.1.5 6.4.1.9 7.8.1.5 8.11.1.5 9.4.1.9 10.8.1.5 11.11.1.5 12.4.1.9 13.8.1.5 14.#13.1.6 15.8.1.4|0.4.1.9 1.8.1.5 2.#13.1.5 3.4.1.9 4.8.1.5 5.#13.1.5 6.4.1.9 7.8.1.5 8.15.1.5 9.4.1.9 10.8.1.5 11.15.1.5 12.4.1.9 13.8.1.5 14.#13.1.6 15.8.1.4|0.1.1.9 1.8.1.5 2.12.1.5 3.1.1.9 4.8.1.5 5.12.1.5 6.1.1.9 7.8.1.5 8.10.1.5 9.1.1.9 10.8.1.5 11.10.1.5 12.1.1.9 13.8.1.5 14.12.1.6 15.8.1.4|0.-7.1.9 1.7.1.5 2.11.1.5 3.-7.1.9 4.7.1.5 5.11.1.5 6.-7.1.9 7.7.1.5 8.9.1.5 11.-7.1.5 12.-7.1.9 14.-7.1.6", fx: [["verb", 16], ["djf", -8]]},
   {name: "CELLULAR FROST", tech: "BLIPS ON TWO CLOCKS", bpm: 126, key: 3, mode: 1, maj: "I V vi IV", min: "DORIAN VAMP", octs: [0, 1], shape: [6, 7, 4, 3], mono: false, dir: "interlock", drift: 1, seed: 2, cx: 4, pat: "straight", rate: 1, gate: 2, swing: 0, poly: 0, chance: 0, ghost: 0, dyn: 4, lv: -1, plen: 8, evo: 0, fx: [["crush", 6], ["ping", 14], ["verb", 10]]},
   {name: "CHROME BOOGIE", tech: "A VOICE UNDER INTERFERENCE", bpm: 96, key: 9, mode: 1, maj: "12-BAR BLUES", min: "DORIAN VAMP", octs: [0], shape: [5, 5, 5, 5], mono: false, dir: "tune", drift: 1, cx: 1, cxv: 75, pat: "straight", rate: 1, gate: 5, swing: 0, poly: 0, chance: 0, ghost: 0, dyn: 2, lv: 0, plen: 1, evo: 0, line: "0.~0~7~12.16.8|0.~0~7~12.16.8|0.~-2~7~10.16.8|0.~-2~7~10.16.8|0.~-4~3~12.16.8|0.~-4~3~12.16.8|0.~-5~2~11.16.8|0.~-5~2~14.16.8", fx: [["verb", 18]]},
   {name: "SOFT LANDING", tech: "SINES AT TWO SPEEDS", bpm: 84, key: 5, mode: 1, maj: "Imaj7 IVmaj7", min: "DORIAN VAMP", octs: [0], shape: [5, 5, 4, 5], mono: false, dir: "tune", drift: 1, cx: 5, cxv: 75, pat: "straight", rate: 1, gate: 8, swing: 0, poly: 0, chance: 0, ghost: 0, dyn: 4, lv: 0, plen: 1, evo: 0, line: "0.1.1.8 2.12.1.5 3.8.1.6 5.12.1.4 6.10.1.4 8.12.1.5 9.1.1.4 11.12.1.4 12.8.1.4 14.14.1.4|0.10.1.8 2.12.1.5 3.1.1.6 5.12.1.4 6.8.1.4 8.12.1.5 9.10.1.4 11.14.1.4 12.1.1.4 14.12.1.4|0.8.1.8 2.12.1.5 3.10.1.6 5.12.1.4 6.1.1.4 8.15.1.5 9.8.1.4 11.14.1.4 12.10.1.4 14.12.1.4|0.1.1.8 2.11.1.5 3.7.1.6 5.11.1.4 6.10.1.4 8.11.1.5 9.1.1.4 11.11.1.4 12.7.1.4 14.9.1.4|0.1.1.8 2.12.1.5 3.8.1.6 5.12.1.4 6.10.1.4 8.12.1.5 9.1.1.4 11.12.1.4 12.8.1.4 14.14.1.4|0.10.1.8 2.12.1.5 3.1.1.6 5.12.1.4 6.8.1.4 8.12.1.5 9.10.1.4 11.17.1.4 12.1.1.4 14.15.1.4|0.6.1.8 2.13.1.5 3.8.1.6 5.13.1.4 6.1.1.4 8.13.1.5 9.6.1.4 11.15.1.4 12.8.1.4 14.13.1.4|0.5.1.8 2.11.1.5 3.7.1.6 5.11.1.4 6.9.3.4 9.5.6.4", fx: [["ping", 10], ["verb", 20]]},
   {name: "PARALLAX", tech: "MALLETS SLIPPING APART", bpm: 118, key: 2, mode: 1, maj: "ROYAL ROAD", min: "DORIAN VAMP", octs: [0, 1], shape: [6, 5, 5, 5], mono: false, dir: "phase", drift: 1, seed: 1, cx: 6, pat: "straight", rate: 1, gate: 4, swing: 0, poly: 0, chance: 0, ghost: 0, dyn: 4, lv: 0, plen: 8, evo: 0, fx: [["verb", 14]]},
   {name: "COAT CHECK", tech: "STABS IN THE DARK", bpm: 124, key: 7, mode: 1, maj: "Imaj7 IVmaj7", min: "DORIAN VAMP", octs: [0], shape: [6, 6, 1, 4], mono: false, dir: "tune", drift: 1, cx: 2, cxv: 75, pat: "straight", rate: 1, gate: 3, swing: 0, poly: 0, chance: 0, ghost: 0, dyn: 4, lv: -1, plen: 1, evo: 0, line: "0.~3~7~10~14.1.9 3.~3~7~10~14.1.6 7.~3~7~10~14.1.8 14.~2~5~10~14.1.6|3.~3~7~10~14.1.8 6.~3~7~10~14.1.5 11.~3~7~10~15.2.8|0.~3~7~10~14.1.9 3.~3~7~10~14.1.6 7.~3~7~10~14.1.8 10.~3~7~10~17.1.6|3.~2~5~10~14.1.8 6.~2~5~10~14.1.5 9.~2~5~9~14.3.7|0.~3~7~10~14.1.9 3.~3~7~10~14.1.6 7.~3~7~10~14.1.8 14.~2~5~10~14.1.6|3.~3~7~10~14.1.8 6.~3~7~10~14.1.5 11.~3~7~10~19.2.8|0.~0~3~8~15.1.9 3.~0~3~8~15.1.6 7.~0~3~8~15.1.8 10.~0~3~8~12.1.5|3.~2~5~10~14.1.8 11.~2~5~10~17.4.7", fx: [["ping", 12], ["verb", 16]]},
   {name: "UPSTREAM", tech: "ACCUMULATOR CLIMB", bpm: 92, key: 5, mode: 1, maj: "CANON", min: "MINOR BLUES", octs: [0], shape: [5, 4, 5, 6], mono: true, dir: "tune", drift: 1, seed: 62, cx: 3, pat: "straight", rate: 1, gate: 10, swing: 0, poly: 0, chance: 0, ghost: 0, lv: 0, plen: 1, evo: 0, fx: [["delay", 12], ["verb", 20]], why: "An accumulator lifts the figure one chord tone higher every bar for four bars and then walks it back down, while the bass falls through the whole minor circle of fifths: the baroque melodic sequence, automated, the melody climbing as the roots descend. The gate lets the whistle slide from the short last note of each 3+3+2 group into the next downbeat, so it bends twice a bar and sings the rest straight."},
   {name: "LONG SHADOWS", tech: "A MIRROR THAT PLAYS ITSELF BACKWARDS", bpm: 76, key: 6, mode: 1, maj: "Imaj7 IVmaj7", min: "i iv v i", octs: [0], shape: [5, 5, 5, 5], mono: false, dir: "tune", drift: 1, cx: 1, cxv: 75, pat: "straight", rate: 1, gate: 5, swing: 0, poly: 0, chance: 0, ghost: 0, dyn: 2, lv: 0, plen: 1, evo: 0, line: "0.~0~7~14~15.16.8|0.~-2~7~12~15.16.8|0.~-4~3~7~12.16.8|0.~-5~3~7~10.16.8|0.~-7~5~8~12.16.8|0.~-9~0~7~14.16.8|0.~-5~2~12~14.16.8|0.~-5~2~11~14.16.8", fx: [["verb", 30], ["ping", 8]]},
   {name: "ANSWERING MACHINE", tech: "ONE VOICE IN PIECES", bpm: 72, key: 5, mode: 1, maj: "Imaj7 IVmaj7", min: "DORIAN VAMP", octs: [-1], shape: [4, 5, 5, 7], mono: false, dir: "tune", drift: 1, seed: 77, cx: 3, pat: "straight", rate: 1, gate: 9, swing: 0, poly: 0, chance: 0, ghost: 0, lv: 0, plen: 1, evo: 0, fx: [["delay", 16], ["verb", 34]], why: "One sung voice, low and slow, two long words to a bar. Between them a small piece of the same voice runs backwards and leads into the next word."},
   {name: "CLEAR NIGHT", tech: "SLOW BELL TUNE", bpm: 72, key: 8, mode: 0, maj: "Imaj7 IVmaj7", min: "i VI III VII", octs: [0, 1], shape: [5, 5, 5, 7], mono: false, dir: "tune", drift: 1, seed: 65, cx: 3, pat: "straight", rate: 1, gate: 8, swing: 0, poly: 0, chance: 0, ghost: 0, lv: -1, plen: 1, evo: 0, fx: [["verb", 28], ["ping", 8]], why: "Two bell notes and a long one, climbing, then the same coming down from higher. The last bar drops to the fifth and lets it ring out."},
   {name: "STEPPING STONES", tech: "THREE HOPS AND A HOLD", bpm: 112, key: 7, mode: 1, maj: "Imaj7 IVmaj7", min: "DORIAN VAMP", octs: [0, 1], shape: [5, 6, 1, 4], mono: false, dir: "tune", drift: 1, seed: 66, cx: 3, pat: "straight", rate: 1, gate: 3, swing: 0, poly: 0, chance: 0, ghost: 0, lv: 0, plen: 1, evo: 0, fx: [["delay", 12], ["verb", 14]], why: "Three notes, each a little late, then one that lands. The next bar hops back down. In the fourth the first stone moves and the rest stay put."},
   {name: "SPUN SUGAR", tech: "GLASS OVER A PEDAL", bpm: 98, key: 9, mode: 1, maj: "I V vi IV", min: "ANDALUSIAN", octs: [0, 1], shape: [5, 4, 2, 7], mono: false, dir: "tune", drift: 1, cx: 8, cxv: 75, pat: "straight", rate: 1, gate: 7, swing: 0, poly: 0, chance: 0, ghost: 0, dyn: 4, lv: 0, plen: 1, evo: 0, line: "0.1.1.8 1.8.1.4 2.12.1.7 3.8.1.3 4.10.1.6 5.8.1.4 6.1.1.9 7.8.1.4 8.12.1.7 9.8.1.3 10.10.1.6 11.8.1.2 12.12.1.5 13.8.1.4 14.10.1.6 15.8.1.3|0.1.1.8 1.8.1.4 2.12.1.7 3.8.1.3 4.10.1.6 5.8.1.4 6.1.1.9 7.8.1.4 8.14.1.7 9.8.1.3 10.12.1.6 11.8.1.2 12.10.1.5 13.8.1.4 14.12.1.6 15.8.1.3|0.1.1.8 1.8.1.4 2.12.1.7 3.8.1.3 4.10.1.6 5.8.1.4 6.1.1.9 7.8.1.4 8.15.1.7 9.8.1.3 10.14.1.6 11.8.1.2 12.12.1.5 13.8.1.4 14.10.1.6 15.8.1.3|0.1.1.8 1.8.1.4 2.11.1.7 3.8.1.3 4.10.1.6 5.8.1.4 6.1.1.9 7.8.1.4 8.11.1.7 9.8.1.3 10.10.1.6 11.8.3.2 14.11.1.6 15.8.1.3|0.1.1.8 1.7.1.4 2.12.1.7 3.7.1.3 4.10.1.6 5.7.1.4 6.1.1.9 7.7.1.4 8.12.1.7 9.7.1.3 10.10.1.6 11.7.1.2 12.12.1.5 13.7.1.4 14.10.1.6 15.7.1.3|0.1.1.8 1.7.1.4 2.12.1.7 3.7.1.3 4.10.1.6 5.7.1.4 6.1.1.9 7.7.1.4 8.14.1.7 9.7.1.3 10.12.1.6 11.7.1.2 12.10.1.5 13.7.1.4 14.12.1.6 15.7.1.3|0.1.1.8 1.5.1.4 2.12.1.7 3.5.1.3 4.10.1.6 5.5.1.4 6.1.1.9 7.5.1.4 8.17.1.7 9.5.1.3 10.15.1.6 11.5.1.2 12.14.1.5 13.5.1.4 14.12.1.6 15.5.1.3|0.1.1.8 1.5.1.4 2.10.1.7 3.5.1.3 4.8.1.6 5.5.1.4 6.1.1.9 7.5.1.4 8.12.8.7", fx: [["verb", 18], ["ping", 10]]},
   {name: "SPLINTERS", tech: "CLICKS THAT LOCK", bpm: 128, key: 1, mode: 1, maj: "ROYAL ROAD", min: "DORIAN VAMP", octs: [0], shape: [4, 7, 0, 3], mono: false, dir: "grid", drift: 1, seed: 36, cx: 5, pat: "straight", rate: 1, gate: 2, swing: 0, poly: 0, chance: 0, ghost: 0, dyn: 4, lv: -1, plen: 8, evo: 0, fx: [["delay", 12], ["djf", -14]]},
   {name: "FIRST SNOW", tech: "PLUCKED, SOME STRINGS BACKWARDS", bpm: 92, key: 9, mode: 1, maj: "Imaj7 IVmaj7", min: "DORIAN VAMP", octs: [0], shape: [5, 5, 5, 5], mono: false, dir: "tune", drift: 1, seed: 79, cx: 3, pat: "straight", rate: 1, gate: 8, swing: 0, poly: 0, chance: 0, ghost: 0, dyn: 4, lv: 0, plen: 1, evo: 0, fx: [["verb", 26], ["ping", 12]], why: "It falls down the scale and lands, then climbs back up. Twice in a bar a string is played backwards and draws you into the next note."},
   {name: "OLIVE TREES", tech: "FINGERPICKED, BASS WALKING DOWN", bpm: 84, key: 6, mode: 1, maj: "Imaj7 IVmaj7", min: "DORIAN VAMP", octs: [-1], shape: [5, 5, 5, 5], mono: false, dir: "tune", drift: 1, seed: 81, cx: 3, pat: "straight", rate: 1, gate: 9, swing: 0, poly: 0, chance: 0, ghost: 0, dyn: 4, lv: 0, plen: 1, evo: 0, fx: [["verb", 26], ["delay", 14]], why: "The thumb walks down four bass notes, one for each bar. The tune on top leans across the beat, and in every bar two of its strings run backwards."},
   {name: "SHOEBOX REELS", tech: "TWO HANDS, ROOM TO BREATHE", bpm: 68, key: 1, mode: 1, maj: "DOO-WOP", min: "LINE CLICHE", octs: [0], shape: [5, 5, 5, 5], mono: false, dir: "tune", drift: 1, cx: 2, cxv: 75, pat: "straight", rate: 1, gate: 10, swing: 0, poly: 0, chance: 0, ghost: 0, dyn: 5, lv: 0, plen: 1, evo: 0, line: "0.~0~7~15.6.8 6.~10.2.5 8.~14.4.7 12.~15.4.6|0.~-4~3~12.6.7 6.~7.2.5 8.~14.6.7 14.~12.2.5|0.~-7~5~8.6.7 6.~12.2.5 8.~17.4.8 12.~15.4.6|0.~-2~5~14.8.7 8.~10.2.5 10.~12.2.5 12.~14.4.6|0.~0~7~15.6.8 6.~10.2.5 8.~19.4.8 12.~17.4.6|0.~-4~3~15.6.7 6.~12.2.5 8.~14.6.7 14.~10.2.5|0.~-5~5~12.8.7 8.~-5~2~11.8.6|0.~0~7~14.12.7 12.~7.4.4", fx: [["verb", 28]]},
   {name: "MERCURY THREAD", tech: "SHIFT REGISTER", bpm: 108, key: 9, mode: 1, maj: "DOO-WOP", min: "ANDALUSIAN", octs: [0, 1], shape: [5, 5, 5, 6], mono: true, dir: "turing", drift: 3, seed: 32, cx: 3, pat: "straight", rate: 1, gate: 7, swing: 0, poly: 3, chance: 0, ghost: 0, lv: 3, plen: 8, evo: 1, fx: [["delay", 18], ["verb", 20]], why: "A true shift-register loop: a sixteen-bit loop where each step the bit leaving comes back in. LOCKED, the phrase repeats exactly; at DRIFT 3 a bit is flipped now and then and the flip ripples through a few neighbouring notes as it travels, so the motif shifts instead of a wrong note landing. Laser through a delay."},
   {name: "SUNBLEACHED", tech: "A PIANO IN PIECES", bpm: 88, key: 5, mode: 1, maj: "Imaj7 IVmaj7", min: "i VI III VII", octs: [0], shape: [5, 5, 5, 5], mono: false, dir: "tune", drift: 1, cx: 1, cxv: 75, pat: "straight", rate: 1, gate: 5, swing: 0, poly: 0, chance: 0, ghost: 0, dyn: 2, lv: 0, plen: 1, evo: 0, line: "0.~0~7~10~15.8.8 8.~0~7~12~14.8.7|0.~0~7~10~15.8.8 8.~0~7~12~19.8.7|0.~-4~3~7~12.8.8 8.~-4~3~10~14.8.7|0.~-4~3~7~12.8.8 8.~-4~3~7~15.8.7|0.~-7~5~8~12.8.8 8.~-7~5~8~15.8.7|0.~-7~5~8~12.8.8 8.~-7~5~10~14.8.7|0.~-5~2~5~11.8.8 8.~-5~2~7~12.8.7|0.~-5~2~7~11.8.8 8.~-5~2~5~14.8.7", fx: [["verb", 20]]},
   {name: "MOTH WINGS", tech: "TORN HARP TUNE", bpm: 94, key: 4, mode: 1, maj: "Imaj7 IVmaj7", min: "DORIAN VAMP", octs: [-1], shape: [5, 5, 5, 5], mono: false, dir: "tune", drift: 1, seed: 80, cx: 3, pat: "straight", rate: 1, gate: 8, swing: 3, poly: 0, chance: 0, ghost: 0, dyn: 5, lv: 0, plen: 1, evo: 0, fx: [["verb", 28]], why: "A harp tune with small answers between its notes. Each answer is the middle of a string, never its start, and strings running backwards open and close the second half of every bar."},
   {name: "SMOULDER", tech: "SLOW BURNING LEAD", bpm: 96, key: 9, mode: 1, maj: "12-BAR BLUES", min: "DORIAN VAMP", octs: [0], shape: [5, 5, 5, 5], mono: true, dir: "tune", drift: 1, seed: 75, cx: 3, pat: "straight", rate: 1, gate: 6, swing: 0, poly: 0, chance: 0, ghost: 0, lv: -1, plen: 1, evo: 0, fx: [["delay", 14], ["verb", 14]], why: "A climb up the chord that lands on the octave and curls back. The second bar answers low; the fourth comes down from above."}]];
const TESTS = TESTS_DATA.map((row, e) => row.map((t, s) => Object.assign({}, t, {eng: e, snd: s, octs: t.octs.slice(), shape: t.shape.slice(), fx: t.fx.map(x => x.slice())})));
TESTS.forEach(row => row.forEach(t => { t.lvl78 = lvlPre(t, LV78_TEST[t.name]) }));   // (Build 78) each TEST's own level (LV78_TEST)
A.showcase = TESTS;
A.slots = {list: SLOTS, seen: LISTED, oct: SLOT_OCT, name: slotName, lab: slotLab, args: (e, s) => { const L = slotLab(e, s), opt = {mono: monoDef(e, s) === 1}; if (L) opt.lab = L; return {snd: slotB(e, s), opt, rng: (L ? (L.rng || [0]).map(v => v + (SLOT_OCT[SLOTS[e][s]] || 0)) : REC_RANGE[e][slotB(e, s)] || [0]).slice(), shift: SHIFT[e]} }};   // (Build 67 audit) args: what the game hands the sound engine for a slot at its defaults (sound number, LAB patch, MONO / POLY) and its recommended keyboards, so the sound gates render all 33 as they are played   // (for the tests)
/* MAKE A TEST YOUR OWN, AND SAVE IT (Build 66, developer: tinker with any of the 99 sounds, find the pattern that suits it and save that as
   the sound's new TEST — everything a FACTORY preset holds). On ENGINE: X plays a sound's TEST · (Build 69) change it on any page while it plays,
   then X SAVE (X twice) writes what you hear as its new TEST; A KEEPS it as your own setup. Kept in the browser; on the artifact also in its database,
   on a handheld in its log (ARPCADE TEST SAVE) — they are read back and written into the game. */
const TEST_KEY = 'arpcade.test.edits.v1', TEST_ORIG = JSON.parse(JSON.stringify(TESTS));
let testEdits = (() => { try { const o = JSON.parse(localStorage.getItem(TEST_KEY) || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {} } catch (e) { return {} } })();
/* a function on purpose, not a const: the saves are read before this line runs (patchInfo). As a const it threw there, and in Build 80 every save read as EMPTY */ function engLabel(e) { return AU.ENGINES[e].label || AU.ENGINES[e].name }   // (Build 80, Zac 12-26: BEDS is PADS on screen; ratings, TESTS and saves stay filed under the old word)
const testKey = (e, s) => AU.ENGINES[e].name + ' · ' + slotName(e, s);
/* (Build 73) a saved TEST belongs to the TEST it was made from: when a sound gets another one, the old save no longer lands on it (saves from before kept no name: ignored on the 32 seats that changed) */
const TEST_NEW = new Set(['NIGHT FREIGHT', 'WAREHOUSE GLOW', 'CHASE IN FIVE', 'SLOW WEIGHT', 'AFTERGLOW', 'SIDE STREET', 'DISTANT RING', 'NIGHT SHIFT', 'LEFT UNSAID', 'PEBBLE RAIN', 'PAPER LANTERN', 'NINE FATHOMS', 'MOONLESS TIDE', 'HAND OF GLASS', 'SUNDAY TINES', 'WOVEN AIR', 'SLOW MIRAGE', 'TERMINAL HYMN', 'TREETOP WALK', 'SLEEPING WHALE', 'DRY SEASON', 'LAMPLIGHTER', 'CITY BLOCKS', 'MERCURY THREAD', 'CANDLE VOICES', 'PAPER KITE', 'ORCHARD GATE', 'HILLSIDE CALL', 'SOFT LANDING', 'CLEAR NIGHT', 'STEPPING STONES', 'SPUN SUGAR']);
function testApplyEdits() { TESTS.forEach((row, e) => row.forEach((t, s) => { FAC_FIELDS.forEach(k => { if (!(k in TEST_ORIG[e][s])) delete t[k] }); Object.assign(t, JSON.parse(JSON.stringify(TEST_ORIG[e][s]))); let x = testEdits[testKey(e, s)]; if (x && (x.test ? x.test !== t.name : TEST_NEW.has(t.name))) x = null; if (x && x.eng === e) x = fxEdit(wasEdit(t, x)); if (x && x.eng === e) FAC_FIELDS.forEach(k => { if (x[k] !== undefined && edSafe(x, k)) t[k] = edVal(x, k) }); if (x && x.eng === e && x.dial78sound !== true) t.dial78sound = false; if (x && x.eng === e && !lvlOk(x.lvl78)) t.lvl78 = lvlKept(e, s); /* (Build 78) as a FACTORY edit (facApplyEdits) */ t.snd = s })) }
testApplyEdits();
function testKeep() { const T = S.test; if (!T) return; S.undo = T.p; S.testKept = {e: S.engine, s: S.sound[S.engine]}; S.tsSkip = T.skip || null; delete testAsides[T.e + ':' + T.s]; S.test = null; S.tsUntil = 0; A.log('test kept', {test: T.cur, key: S.key, mode: S.mode}); toast('KEPT · ' + slotName(S.engine, S.sound[S.engine])) }
const testChanged = () => { const K = S.testKept; if (!K || S.test || K.e !== S.engine || K.s !== S.sound[S.engine]) return false; const t = TESTS[K.e][K.s], sig = facNorm(testOf(t)); return sig !== facBase(t) && sig !== S.tsSkip };   // (Build 73) a TEST you kept and went on changing can still be saved as that sound's TEST
function testSave(e0, s0) { const e = e0 == null ? S.engine : e0, s = s0 == null ? S.sound[e] : s0, t = TESTS[e][s];   // (Build 69) the TEST of a given sound (the one playing)
  const was = facBase(t), x = Object.assign(testOf(t), {at: new Date().toISOString(), sv: 2, st: ST, test: t.name}); testEdits[testKey(e, s)] = x; testApplyEdits(); if (facNorm(TESTS[e][s]) !== was) rateClear('tst', TESTS[e][s].name);   /* (Build 74) a TEST you changed and kept: the dash asks for its new rating */
  try { localStorage.setItem(TEST_KEY, JSON.stringify(testEdits)) } catch (er) { return false }
  try { console.log('ARPCADE TEST SAVE ' + JSON.stringify(Object.assign({sound: testKey(e, s)}, x))) } catch (er) {} A.log('test save', testKey(e, s)); try { dispatchEvent(new CustomEvent('arp-testsave')) } catch (er) {} return true }
A.testEdits = () => JSON.parse(JSON.stringify(testEdits));
A.testEditsMerge = d => { if (!d || typeof d !== 'object') return; let ch = false; for (const k in d) { const x = d[k]; if (x && typeof x === 'object' && (!testEdits[k] || String(x.at || '') > String(testEdits[k].at || ''))) { testEdits[k] = x; ch = true } } if (ch) { testApplyEdits(); try { localStorage.setItem(TEST_KEY, JSON.stringify(testEdits)) } catch (er) {} } };
A.testRevert = k => { delete testEdits[k]; testApplyEdits(); try { localStorage.setItem(TEST_KEY, JSON.stringify(testEdits)) } catch (er) {} try { dispatchEvent(new CustomEvent('arp-testsave')) } catch (er) {} };
/* each LAB patch's nearest ENGINE sound, by measurement (Build 66: the overtones and the envelope of one note, compared): in the LAB, X plays the patch inside
   that sound's dream sequence (Zac 12-18: "create that test capacity for every single sound in lab and every single sound in engines") */
/* (LAB_TWIN moved to the top: the ENGINE's 33 need it from the first moment) */
/* RANDOM DEALS THE WHOLE DECK (Build 66, Zac 12-18: "when you press random, it should go through all of these, every single one, which is what? 78
   total"): every FACTORY preset and every sound's TEST sequence, shuffled, each dealt once before any comes round again (never the same one twice
   in a row across a reshuffle). Each brings its own tempo. */
/* (Build 66, Zac 12-18: "randomizer should only do FACTORY PRESETS until i've tested and confirmed all your unique 99 tests in the menu") the TESTS join the deck when he says so */
const DECK_TESTS = false; A.deckTests = DECK_TESTS;
let deck = [], lastCard = -1;
A.dealReset = () => { deck = []; lastCard = -1 };   // (for the tests: a fresh deck)
/* SUMMON (the randomizer) (Build 67 audit: the tempo rule and the weighting described here had gone): the next card of the deck above — any FACTORY
   preset, each as likely as the next and at its own tempo, never the one you are on. No glitch, no name: the new world arrives */
function roll(rnd, force) { artOpen = true; rnd = rnd || Math.random; hearDone(); testOff(); S.testKept = null; /* (Build 67 audit) a preview still on when the deal arrives ends first: it used to end a frame later and take the deal back with it */ try { if (S.screen === 'play' || S.screen === 'menu') S.undo = capture() } catch (e) {}   // (Build 67 audit) what you had before the roll is kept in S.undo; no screen reads it back (X on PRESETS opens THE RECIPE)
  const NF = FACTORY.length, cards = NF + (DECK_TESTS ? TESTS.reduce((a, r) => a + r.length, 0) : 0);
  let ci = force != null ? force : -1;
  if (ci < 0) { if (!deck.length) { deck = [...Array(cards).keys()]; for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]] } if (deck.length > 1 && deck[deck.length - 1] === lastCard) [deck[0], deck[deck.length - 1]] = [deck[deck.length - 1], deck[0]] } ci = deck.pop();
    if (ci < NF && ci === lastRecipe && cards > 1) { if (deck.length) { const j = Math.floor(rnd() * deck.length); [ci, deck[j]] = [deck[j], ci] } else { lastCard = ci; return roll(rnd) } } }   // (Build 67 audit) never the preset you are on — the one an open or a LOAD put there is still in the deck: it goes back in for later (1 press in 36 used to deal it, and nothing changed)
  lastCard = ci; let f;
  if (ci < NF) { f = FACTORY[ci]; lastRecipe = ci; S.facSel = ci; facView(); /* (Build 67 audit) PRESETS › FACTORY opens on the preset that was dealt, as it does on the one an open loads */ applyFactory(f) } else { let k = ci - NF, e = 0; while (k >= TESTS[e].length) { k -= TESTS[e].length; e++ } f = TESTS[e][k]; lastRecipe = -1; applyShowcase(f) }
  if (S.auto) { S.auto = false; lastRecipe = -1 }   // (Zac 12-16: a roll is always ONE chord) a preset kept with AUTO on (BACK BOOTH) is dealt holding its first chord; loaded from PRESETS it steps them
  A.log && A.log('roll', {preset: f.name, test: !!f.test, key: S.key, mode: S.mode, bpm: S.bpm, engine: S.engine, sound: S.sound[S.engine]});
  if (!S.playing) preview(); saveSettings();
  return {recipe: f.name, test: !!f.test, engine: S.engine, sound: S.sound[S.engine], cx: S.cx, bpm: S.bpm, prog: S.progIdx, fx: f.fx.map(([id]) => [id, au.wets[id]])} }
function enterPlay() { stopTitleSound(.6); au.unlock(); au.playSfx('click'); au.playSfx('ko_chime'); S.screen = 'play' }   // (Build 72, Zac 12-21: "I also don't love the VHS glitching at the beginning of the game. It feels like an accident") the play screen simply arrives
function toast(s, len) { S.toast = s; S.toastUntil = nowS() + (len || 1.4) }
function glitch(len) { S.glitchT0 = nowS(); S.glitchLen = len }
const keyCtx = () => ({key: S.key, mode: S.mode});   // the key every chord is spelled in (D♯m in B major, G♭ in D♭ major)
const chordName = i => i == null && notesOn() ? 'CUSTOM' : T.nameChord(S.slots[i == null ? S.slot : i], keyCtx()).name;
const tierOf = cx => cx <= 3 ? 0 : cx <= 6 ? 1 : 2;

/* ───────── sequencer: one clock drives sound, MIDI-ready events, and the picture ───────── */
/* (Build 67 audit) the beats themselves (BEATS) are defined above the settings loader, beside DRUM_KNOBS */
/* (Build 56, Zac 12-17) HOUSE, TECHNO and MINIMAL clap on 2 and 4 (a real clap now, not the snare) · the beats that SWING swing whatever the groove: GARAGE
   at 62% (the 2-step shuffle), BOOM BAP at 58% (the MPC swing), HIP HOP at 54% — the arp swings with them, on the one shared grid, unless you set
   SWING yourself · a kick that comes in at LAYERED plays at 86%, at FULL at 72% (the extra kicks a drummer plays lighter) */
const BEAT_SWING = {GARAGE: .62, 'BOOM BAP': .58, 'HIP HOP': .54}; BEATS.forEach(b => { b.sw = BEAT_SWING[b.name] || 0 });
const KICK_V = [1, .86, .72], kickVel = q => { const b = BEATS[S.drums], f = b && b.first && b.first.k; return KICK_V[(f && f[q]) || 0] };
const LEVELS = ['SIMPLE', 'LAYERED', 'FULL'];
const BARS_MAX = 16, barsOf = i => Math.max(1, Math.min(BARS_MAX, (S.cbars && S.cbars[i]) || S.prog || 1)), cbFill = () => { S.cbars = S.slots.map((_, i) => barsOf(i)) };   // (Build 54) a chord's own BARS PER CHORD (none set = the progression's); chordBars: bars played on the chord that is on
const autoRun = () => S.auto && S.slots.length > 1 && S.screen !== 'chords' && S.screen !== 'lib';   // (Build 77) are the chords stepping on by themselves: not while the chord editor or its library is open — AUTO waits on the chord that is open (it stepped on under the editor, and notes, library picks and B CANCEL landed on whichever chord it had reached)
let drumBack = null; const drumLog = [];   // (Build 78) the last ticks of the beat handed over, where each one really stands (swung)
let drumT = 0, drumNo = 0, barNo = 0, heardBars = 0, seenBar = 0, chordBars = 0;   // heardBars: the bar lines heard since SELECT (the corner's BAR reading)
/* ONE GRID FOR EVERYTHING (2.45, Zac 12-16: "drums … out of sync with the synth. make sure everything … runs on a shared clock. no ability to be
   out of rhythm anywhere"). The master clock ticks in the GROOVE'S OWN STEPS — sixteenths, or triplet eighths on TRIPLET — and its bar is the
   groove's bar (14 steps on ODD METER's 7/8). The drums' sixteen-step beats are laid onto that grid: on TRIPLET a beat's first three sixteenths
   land on its three triplets (its fourth rests); on ODD METER the bar plays its first fourteen and starts again on the arp's bar line. Swing is ONE
   amount for both, pushed onto the same odd ticks at every RATE (none on triplets: they are swung already). They used to keep their own straight
   sixteenths: against TRIPLET and ODD METER they drifted apart every bar. */
const tickSec = grid => 60 / S.bpm / (grid === 12 ? 3 : 4) / au.tapeSpeed();
/* (Build 56) a beat that swings swings the grid · (Build 75) THE DIAL AND THE GROOVE SWING TOGETHER: on a groove (or beat) with a swing of its own, the dial adds to it —
   the two amounts blended, a = 1 − (1 − groove)(1 − dial), never past full — and 50% still straightens it. The dial used to replace the groove's own swing, so
   with the dial up, STRAIGHT and SWING sounded the same */
/* (Build 79, Zac 12-26: "I've got an amazing ARP going right now, and then I turned on the drums, and the drums were crazy offbeat. That shouldn't happen") A BEAT'S OWN SWING IS A SIXTEENTH SWING.
   GARAGE, BOOM BAP and HIP HOP shuffle the hats between the eighths. Under an arp that moves in eighths that lean was put on the eighths themselves (Build 78): the kick on the "and", the off-beat
   hats and the arp all came 40 to 120 ms late, with SWING off. Now it stays where a drummer puts it, on the odd sixteenths, and an arp of eighths stays where it was before the beat came in; only
   the SWING dial leans the eighths. True here: the beat's swing is kept to its own sixteenths, beside whatever the dial does */
const beatOwn = L => !!(S.drums && BEATS[S.drums].sw && !S.swOld && L.grid !== 12 && swingUnit(L) > 1);
const swingNow = (L, grid) => { if (grid === 12) return S.swing ? R.SWINGS[S.swing] : .5; const g = Math.max(L.swing || .5, beatOwn(L) ? 0 : (S.drums && BEATS[S.drums].sw) || 0); if (!S.swing) return g; if (S.swing === 1) return .5;
  const a = 1 - (1 - (g - .5) * 4) * (1 - (R.SWINGS[S.swing] - .5) * 4); return .5 + Math.min(1, a) / 4 };
/* (Build 75, Zac 12-24: "any kind of change in any kind of menu should be modular. It should all work under any condition") SWING SWINGS WHAT IS PLAYING. Swing is
   long-short pairs at the finest subdivision the figure plays (u, swingUnit): sixteenths when it plays sixteenths (exactly as before), eighths when its notes move
   in eighths (the lower levels, RATE HALF), and a slower figure's off-beats laid back by no more than an eighth's swing. With a drum beat on, the arp keeps the
   beat's own sixteenth swing, so the two never drift apart. On TRIPLET (tri) the dial leans each beat's later triplets late, the last the most: a deeper shuffle (it was
   locked straight there). It used to move the odd sixteenths only: on a figure of eighths the whole dial changed nothing (20 of the 39 presets) */
function swingAt(pos, sw, tick, u, tri) { if (sw <= .5) return 0; u = u || 1;
  if (tri) { const amt = (sw - .5) * tick, n = Math.floor(pos + 1e-9), f = pos - n, o = k => (((k % 3) + 3) % 3) / 2 * amt; return f > 1e-6 ? o(n) * (1 - f) + o(n + 1) * f : o(n) }
  const amt = (sw - .5) * 2 * tick * Math.min(u, 2), p = pos / u, n = Math.floor(p + 1e-9), f = p - n, o = k => k % 2 ? amt : 0; return f > 1e-6 ? o(n) * (1 - f) + o(n + 1) * f : o(n) }
/* the finest pairing the figure strikes, in ticks: 1 (sixteenths), 2 (eighths), 4, 8 — from the groove's own steps at this level, or (a machine that writes its own
   rhythm) from what it writes in four bars, LOCKED · (Build 78) with a drum beat on, sounding or muted, sixteenths or eighths, as an MPC swings (a beat used to hold
   it at 1 only while it sounded: Y MUTE moved the arp to another swing); a save kept with a beat before Build 78 stays at 1 (swLock) until SWING is turned · (Build 78)
   where the arp strikes no pair of its own, the beat's hits pick them (TECHNO's off-beat hats over a figure in quarters swing, as an MPC's 8th swing swings them), and
   NOTHING TO SWING is asked of what is heard, the beat's hits with the arp's: a beat sounding never offered it, so a dial over a beat with nothing off its beat lines
   turned and changed nothing · kept with a beat, the lock is asked what it covers (u0, the pairs without it): muted, the arp alone is heard, and the dial turned unheard */
const beatHits = L => { const B = S.drums && BEATS[S.drums] && BEATS[S.drums].lv[S.drumLv], t = []; if (B) for (let i = 0; i < L.grid; i++) { const q = drumStep(L.grid, i); if (DRUM_KEYS.split('').some(k => (B[k] || []).includes(q))) t.push(i) } return t };   // (Build 78) the ticks of the bar the beat strikes at its LEVEL
const swUnder = (L, at, mul) => { const t = S.ghost || S.ghost2 ? at.flatMap(x => GHOST_PLAN[S.ghost].concat(GHOST_PLAN[S.ghost2]).map(g => (x + g[0] * mul) % L.grid)) : [], pb = Math.round(L.grid / mul), tri = L.grid === 12;
  if (bassOn() && S.bass === 2) for (let b = 0; b < 4; b++) if (S.bln) for (const x of BASS_WRIT[S.bln][b]) { const k = tri ? (x.e >> 1) * 3 + (x.e & 1 ? 2 : 0) : x.e * 2; if (k < L.grid) t.push(k) } else for (const k of bassHits(L, mul, pb, b)) t.push(k * mul); return t };   // (Build 78) the ticks of the bar the arp's GHOSTS and the BASS on ARP strike: they swing with the arp, so with a beat on they pick the pairs, and count as something to swing, where the arp's own steps have none
const swUnitMemo = {k: '', v: 1};
function swingUnit(L, was) { if (S.drums && S.swLock) { const k = S.swLock; S.swLock = 0; try { swUnitMemo.u0 = swingUnit(L, was) } finally { S.swLock = k } return 1 } const mul = R.RATES[S.rate].mul, ln = L.lanes[0], pb = barSteps(L), did = R.DIRECTIONS[S.dir].id, own = !!MM[did] && machOwn(did, ln.n),
    key = [S.pattern, S.cx, S.poly, S.rate, S.user ? (S.ustep || []).join('') : '', MM[did] && !S.user ? did + ':' + S.machSeed + ':' + S.engine + ':' + ln.n + ':' + (own ? 1 : 0) : '', S.plen, S.accLock ? 1 : 0, was ? 'w' : '', S.drums ? S.drums + ':' + S.drumLv + (S.drumMute ? 'm' : 'd') + (S.ghost || 0) + ',' + (S.ghost2 || 0) + (bassOn() && S.bass === 2 ? 'b' + S.bln : '') : ''].join('|');   // (Build 77) every machine is named, with its variation: one that rests on some of the groove's steps (TANGLE, BERLIN, TURING) shared its key with the plain directions, and the swing of what played before stayed
  if (swUnitMemo.k === key) return swUnitMemo.v; const at = [], wr = [];
  if (MM[did] && !S.user) { const M = MM[did], P = [48, 52, 55, 59, 60, 64, 67, 71].map(m => m + SHIFT[S.engine]), keep = JSON.stringify(mst);   // a MACHINE: where it really strikes (it may rest on the groove's steps)
    try { const r = {}; M.init(r, S.machSeed, ln.n); for (let t = 0; t < 4 * pb; t++) { const hd = own || !!ln.hits[t % ln.n]; M.tick(r, t, ln.n, 0, hd, P); if (!hd) continue; const o = M.out(r, t, t % ln.n, P, ln.n, 0); if (o && (o.notes.length || o.second !== undefined)) { at.push((t % pb) * mul); wr[t] = o } } } catch (e) {}
    finally { const o = JSON.parse(keep); for (const q in mst) delete mst[q]; Object.assign(mst, o) }
    if (own && S.cx > cxHome(did, ln.n, pb)) { const lf = R.lanesFor(S.pattern, S.cx, 0).lanes[0]; for (let i = 0; i < lf.n; i++) if (lf.hits[i]) at.push(i * mul) }   // (its diminution's notes too)
    const h = own && !was ? cxHome(did, ln.n, pb) : 0, fig = h ? figSteps(figAll(figOn(own), L.grid), L, pb) : null; if (h && (S.cx !== h || fig)) { const lo = [], fin = a => { if (L.grid === 12 && a.some(x => Math.abs(x % 3) > 1e-6 && Math.abs(x % 3 - 3) > 1e-6)) return 1; for (const u of L.grid === 12 ? [3, 6] : [1, 2, 4, 8]) if (a.some(x => Math.abs(x % (2 * u) - u) < 1e-6)) return u; return 0 };
      for (let b = 0; b < 4; b++) cxShape(Array.from({length: pb}, (_, i) => wr[b * pb + i] || null), Array(pb).fill(false), pb, L.grid, S.cx, h, b, P, fig).forEach((q, i) => { if (q) lo.push(i * mul) });
      { const u = fin(at) || 1; if (fin(lo) && !lo.some(x => swingAt(x, .75, 1, u, L.grid === 12 && u === 1) > 1e-9)) at.splice(0, at.length, ...lo) } } }   /* (Build 78) ...and where that reading swings none of the notes COMPLEXITY really plays (below its HOME what the reduction keeps, above it the diminution's own steps, with the groove's lead-ins), those notes are read: the dial turned and changed nothing there (FULL CIRCLE at 1 to 4), where the eighths and quarters that are left swing now. Wherever the old reading moved a played note it stands, so what swung swings as it did; where the four bars on one chord leave every note on a beat line it stands too (on the real chords a note may still fall off it: read alone, they said NOTHING TO SWING over notes that were swinging) */
  else for (let q = 0; q < 4 * pb; q++) if (ln.hits[q % ln.n]) at.push((q % pb) * mul);
  const ex = S.drums ? swUnder(L, at, mul) : [];
  if (L.grid === 12) { const off = at.some(x => Math.abs(x % 3) > 1e-6 && Math.abs(x % 3 - 3) > 1e-6), bp = off || was || S.drums ? 0 : [3, 6].find(u => at.some(x => Math.abs(x % (2 * u) - u) < 1e-6)) || 0; swUnitMemo.none = !off && !bp && !ex.some(x => Math.abs(x % 3) > 1e-6 && Math.abs(x % 3 - 3) > 1e-6) && !(S.drums && !S.drumMute && beatHits(L).some(x => x % 3)); swUnitMemo.k = key; return swUnitMemo.v = bp || 1 }   // (Build 78) on TRIPLET a figure on the beats swings its beats in pairs, the second and fourth laid back (bp: 3 ticks, or 6 for halves) — it said NOTHING TO SWING there
  let v = 0; for (const u of S.drums ? [1, 2] : [1, 2, 4, 8]) if (at.some(x => Math.abs(x % (2 * u) - u) < 1e-6)) { v = u; break } if (!v && S.drums) { const bh = beatHits(L); for (const hs of [ex, bh]) for (const u of v ? [] : [1, 2]) if (hs.some(x => Math.abs(x % (2 * u) - u) < 1e-6)) { v = u; break } const mv = x => swingAt(x, .75, 1, v || 1) > 1e-9; swUnitMemo.none = !at.some(mv) && !ex.some(mv) && (!!S.drumMute || !bh.some(mv)) } else swUnitMemo.none = !v;   // (none: every note on a beat line — nothing to swing; with a beat sounding, every hit of it too) · (Build 78) under a beat no pairs longer than eighths: its kick and clap on 2 and 4 never move
  swUnitMemo.k = key; swUnitMemo.at = at.concat(ex); return swUnitMemo.v = v || 1 }
const grooveFeel = () => { const L = lanesNow(); return L.grid === 12 ? .5 : Math.max(L.swing || .5, beatOwn(L) ? 0 : (S.drums && BEATS[S.drums].sw) || 0) };   // the swing the groove (or its beat) has of its own
/* (Build 78) kept with a beat (swLock), the arp plays on the beat's sixteenth pairs; where its own pairs are eighths and nothing heard strikes an odd sixteenth (the beat
   muted, or a LEVEL with none: nothing the sixteenth pairs move), every SWING plays straight there, and the first turn leaves the lock: a value straight on the
   eighths too (50%, or OFF on a straight groove) sounds as it stands, so it is passed over, as REPEAT passes over a length heard like the one it stands on; where
   nothing further that way sounds different, the dial stays and says why */
const shuffles = () => { const L = lanesNow(); return beatOwn(L) && !S.drumMute && beatHits(L).some(x => x % 2) };   // (Build 79) the beat shuffles its hats under a straight arp: SWING at 50% straightens them, so it is a stop of its own
const swKept = v => { if (S.drums && !S.swLock && v === 0 && S.swing === 1 && beatOwn(lanesNow()) && grooveFeel() <= .5 && !shuffles()) return true; /* (Build 79) straight by hand, the shuffling hats muted: OFF sounds the same */ if (!S.drums || !S.swLock) return false; const L = lanesNow(), mv = x => swingAt(x, .75, 1, 1) > 1e-9; if (L.grid === 12 || (swingUnit(L), swUnitMemo.u0) === 1 || (swUnitMemo.at || []).some(mv) || !S.drumMute && beatHits(L).some(mv)) return false; return v === 1 || v === 0 && (L.swing || .5) <= .5 };   // (Build 79) the first turn leaves the lock, and a beat's own swing is then on its hats alone (beatOwn): not counted here
const arpSwing = (pos, sw, tick, L) => { const u = swingUnit(L); return swingAt(pos % L.grid, sw, tick, u, L.grid === 12 && u === 1) + (S.swing !== 1 && beatOwn(L) ? swingAt(pos % L.grid, BEATS[S.drums].sw, tick, 1) : 0) };   // (Build 77) by the place in the bar: on ODD METER (seven eighths a bar) the pairs ran on across the bar line, and every second bar began on the late half — its ONE late, its bar handed to the effects too long, the next too short (a 16- or 12-step bar holds whole pairs: nothing changes there)
const drumStep = (grid, q) => grid === 12 ? 4 * Math.floor(q / 3) + q % 3 : q;   // a tick of the grid → the step of the sixteen-step beat played on it
let clockTick = 0, clockGrid = 16;
/* (Build 78, the clock law: "nothing but the player moves the grid") THE GRID OUTLIVES ITS SOUND CLOCK: the bar line the drum clock is in, as a time on the wall (au.clockPair: the sound clock and
   the wall read at one moment), so a new sound clock (a rebuild) picks the same grid up on its next bar line, as a synth slaved to a running clock does. A device that slept is caught by the
   date, which runs on through a sleep. A grid kept and not yet joined is never replaced by one read off the clock waiting for it */
let joinGrid = null, joinLead = .1;
const gridOnWall = () => { if (!S.playing || !(drumT > 0) || !clockKey) return null; const [c, w] = au.clockPair(); return {wall: w + (drumT - (drumNo % clockGrid) * clockTick - c) * 1000, len: clockGrid * clockTick, key: clockKey, d: Date.now(), p: performance.now()} };
function gridJoin(lead) { const g = joinGrid; joinGrid = null; if (!g || g.key !== S.rate + '/' + lanesNow().grid + '/' + S.bpm) return false;   // (a new tempo, groove or RATE since: the player moved it, a grid of its own)
  const slept = (Date.now() - g.d) - (performance.now() - g.p), [c, w] = au.clockPair(), lim = au.now() + lead; let t = c + (g.wall + (slept > 50 ? slept : 0) - w) / 1000;
  if (t < lim) t += Math.ceil((lim - t) / g.len - 1e-9) * g.len; nextT = drumT = t; drumNo = 0; return true }
let stepNo = 0, nextT = 0, clockKey = '', redo = []; const picker = new R.Picker(), pickNew = () => { Object.assign(picker, new R.Picker()); picker.bag = null; picker.onceKey = null }; /* (Build 67 audit) the dice as they are on a fresh start: a preset on a RANDOM direction plays the same notes every time it is loaded */ const events = []; const barTimes = []; const stepLog = [];   // (Build 78) redo: the times of the steps a replan takes back, kept so each is planned again at its own place (see stepBack)
/* (Build 72, Zac 12-21: "I get in and I start clicking changes, but I'm not hearing them, or they're not moving in a way that I would anticipate"):
   EVERY FIGURE STARTS ON THE BAR LINE. A machine chosen, a preset or a save loaded, a new VARIATION or LENGTH while the music plays: on the next bar line
   the figure starts again from its beginning — the step count, the note picker, the machine and DRIFT's morphs, as PLAY starts them — so what you hear
   is the preset as it was made, and as it exports. It used to start on whatever step it was chosen: GLASS came in half a bar out, and a FACTORY preset
   loaded while the music played matched its own design 0–30% of the time (figHome, below the machines) */
let figPend = false; picker.keep = true;
const figRestart = () => { if (S.playing) figPend = true };
/* (Build 72) A PATTERN CHANGE IS HEARD AT ONCE: the clock plans 0.2 s ahead, and the steps it had planned used to play out with the old setting. When
   anything that decides the notes changes (groove, steps, rate, gate, swing, meter, chance, ghosts, length, evolution, complexity, direction, drift,
   variation, range, the notes or chords, MONO / POLY), the steps not yet heard are taken back and planned again from 30 ms on — the way a new sound is */
let patKey = '';
const patSig = () => JSON.stringify([S.pattern, S.user ? S.ustep : 0, S.rate, S.dir, S.cx, S.gate, S.swing, S.poly, S.chance, S.ghost, S.ghAmt, S.ghRate, S.ghost2, S.ghAmt2, S.ghRate2, S.dyn, S.plen, S.evo, S.drift, S.life, S.machSeed, S.take, S.was, S.wasD, S.wasE, S.wasW, S.octs, S.src, S.notes, S.slots, S.orders, autoRun() ? -1 : S.slot, monoNow(), S.bass, S.bassSnd, S.bmv, S.bln, S.bdry]);
const chordSig = () => notesOn() ? 'n' + S.notes.join() : (S.slots[S.slot] || []).join();   // (Build 72) which chord a step was planned on: a new one restarts a BASS line on its root
const SHIFT = [-12, 0, 12];   // bass sits an octave down, lead an octave up
/* NOTES (2.39, Zac 12-16: "a CUSTOM ARP ... just a keyboard. you just click A on all the notes you want it to cycle through" · "no progression for
   a custom arp" · "you would either have CHORDS or NOTES selected"): the arp plays ONE source. NOTES = only the notes you lit, no progression;
   CHORDS = the chords. Whichever page you changed last is the one you hear, and both are kept. */
const notesOn = () => S.src === 1 && S.notes.length > 0;
/* (Build 69) NOTES · CHANGES is one page: the title chosen is the source; NOTES cleared of every note rests (the chords never stand in for it) */
const notesRest = () => S.src === 1 && !S.notes.length;
/* choosing NOTES with nothing lit lights the tones of the chord sounding now (as it sounds, inside the keyboard's two octaves): the music carries on, and you edit from there */
const chordTones = () => { const c = S.slots[S.slot] || S.slots[0] || [], o = (S.orders[S.slot] || []).length ? S.orders[S.slot] : c, out = []; for (const n of o) { let m = n + 12; while (m < NOTES_LO) m += 12; while (m > NOTES_LO + 23) m -= 12; if (!out.includes(m)) out.push(m) } return out.slice(0, MAX_LIT) };
function srcSet(v) { if (S.src === v) return; S.src = v; S.keys78 = true; if (v && !S.notes.length) S.notes = chordTones() }
/* (Build 48) NOTES lights its keys from middle C; the arp plays them an octave down, where a progression's chords sit (roots G2–F♯3) — so a RANGE
   means the same register whichever source plays */
/* (Build 76) what STRINGS' five strings are tuned to: the chord there is, spread as a drone is — its lowest note between C3 and B3, its fifth, the octave, its third above that, its seventh (or the note nearest) */
const strNotes = () => { const c = chordNow(), lo = c.length ? Math.min(...c) : 48 + S.key, q = [...new Set(c.map(n => ((n - lo) % 12 + 12) % 12))].sort((a, b) => a - b), b = 48 + (lo % 12 + 12) % 12, fif = q.includes(7) ? 7 : q[q.length - 1] || 0, third = q.find(x => x === 3 || x === 4), sev = q.find(x => x > 7);
  return [0, fif || 12, 12, 12 + (third === undefined ? q[1] || 0 : third), sev === undefined ? 12 + fif : sev].map(d => 440 * Math.pow(2, (b + d - 69) / 12)) };
let strAt = '', strAu = null;
function tuneStr(t) { strAt = chordSig(); strAu = au.ac; au.strings(strNotes(), t) }
const chordNow = () => notesOn() ? S.notes.slice().sort((a, b) => a - b).map(n => n - 12) : (S.slots[S.slot] || S.slots[0] || []);   // (never nothing: a slot out of range falls back to the first chord)
function pool() { return octPool(chordNow(), SHIFT[S.engine]) }
const regAdd = () => SHIFT[S.engine] + 12 * Math.min(...S.octs.filter(o => o !== null));   // where a preview plays: the engine's shift and the lowest keyboard on
/* RECOMMENDED RANGE (Zac 12-16: "all lab presets should be loaded with their recommended RANGE. that goes for all synths in the game … every bass
   engine needs to load as bass. every pad should load in an acceptable range, same with leads"): each sound's own keyboards, loaded whenever the
   sound is chosen — by hand, by engine, from the LAB, by the randomizer, by RESET (a save keeps the range it was saved with). With the engine's
   shift: BASS 1 octave at 0 ≈ G1–A♭3 · BEDS at 0 ≈ G2–A♭4, at +1 ≈ G3–A♭5 · LEAD at 0 ≈ G3–A♭5, 2 octaves up to A♭6 */
const REC_RANGE = [[[0], [0], [0], [0], [0], [0], [0], [0], [0], [0], [0], [0], [0]],   // every bass: one octave at 0
  [[0, 1], [1], [0, 1], [0, 1], [0, 1], [0, 1], [0, 1], [0, 1], [1], [0, 1], [0, 1], [0, 1], [0, 1]],      // TIDAL PAD · SEA GLASS · CHOIR HAZE · NORTHERN LIGHTS · RAIN KEYS · LANTERN KEYS · MORNING FOG · FIREFLIES · DRIFTWOOD · MOSS · AMBER · CANOPY · UNDERTOW
  [[0, 1], [0, 1], [0], [0], [0, 1], [0], [0], [0], [0], [0, 1], [0], [0, 1], [0]]];             // the engine's own sounds, in their own order (a seat held by a LAB patch has its range in the patch: rng)
const recRange = () => { const LP = labPage(); if (LP && LP.rng) { const o = labTweak(LP).oct; return LP.rng.map(v => v + o) } const L = slotLab(S.engine, S.sound[S.engine]); if (L) { const o = SLOT_OCT[SLOTS[S.engine][S.sound[S.engine]]] || 0; return (L.rng || [0]).map(v => v + o) } return REC_RANGE[S.engine][sndB()] || [0] };   // (a LAB patch: its range, moved by the octave tested on it)
/* A NEW SOUND AT ONCE (Build 49, Zac 12-16: "when i click between sounds on instruments or lab - make the change instant, no hangover"): the old
   sound's notes fade in ~12 ms; the steps already handed to the sound engine but not yet heard are taken back and played again with the new sound
   (the drums run on untouched) */
function soundSwitch() { if (!au.ready()) return; const now = au.now() - .002, hb = S.playing && bassOn() && !!bassSt && !!bassSt.id && bassSt.c === au.cutsN; S.switchAt = now; au.cutSynth(hb ? 0 : undefined); {   /* (Build 77) hb: a DRONE or PAD is sounding under it: only the arp's sound is cut (the held bass was cut too and struck again on every change) */ const Lb = labPage() || slotLab(S.engine, S.sound[S.engine]); if (Lb) au.smpReady(Lb, S.engine) }   // (Build 73) a sampled sound's recording is unpacked and handed over here, never on its first note
  if (!S.playing) return;   // (switchAt: the exact moment it switched — the checks measure from it)
  const i = stepLog.findIndex(e => e.t > now && e.nt !== undefined); if (i < 0) return; const e = stepLog[i]; if (hb) au.dropFrom(e.t - 1e-4);   // (Build 77) the bass's own notes that were planned from this step on are taken back, as the arp's are: the steps are planned again
  stepBack(i); if (autoRun()) S.slot = clamp(e.slot, 0, S.slots.length - 1);   // (the chords may have changed since: the slot is clamped) · (Build 72) a chord you chose yourself stays chosen
  for (let k = events.length - 1; k >= 0; k--) if (events[k].t > now) events.splice(k, 1);
  for (let k = barTimes.length - 1; k >= 0; k--) if (barTimes[k] > now) barTimes.splice(k, 1);
  queueMicrotask(() => { try { if (S.playing) schedule() } catch (e) {} }) }   // (Build 51) the new sound's notes go out the moment this press is done — never a scheduler tick later, when a step due in the next few ms would already be past (and skipped)
function loadRange() { const r = recRange(); S.octLock = [null, null, null]; S.octs = [0, 1, 2].map(k => r[k] === undefined ? null : r[k]); S.octSel = 0; S.octMem = [0, 1, 2].map(k => r[k] === undefined ? r[0] + k : r[k]) }
const shapeNow = () => S.shape[S.engine][S.sound[S.engine]];
/* one step of the arp, in seconds: the tempo, the groove's grid (16ths, or 8th-note triplets), and the RATE setting */
function stepSeconds(grid, nominal) { return 60 / S.bpm / (grid === 12 ? 3 : 4) * R.RATES[S.rate].mul / (nominal ? 1 : au.tapeSpeed()) }   // TAPE STOP slows the clock itself (EXPORT renders at the real tempo)
/* where a note sits between the speakers: bass dead centre; pads alternate left and right; leads fan out low to high;
   the extra rhythm lanes answer from the far sides */
function panFor(lane, idx, n) { if (S.engine === 0) return 0; if (lane) return lane === 1 ? -.6 : .6;
  return S.engine === 1 ? (idx % 2 ? .5 : -.5) : (n > 1 ? (idx / (n - 1) - .5) * .8 : 0) }
/* one step of the pattern: which notes sound, how hard and for how long. The live sequencer and the EXPORT render both call this, so an exported
   loop is note for note what you hear. */
/* CHANCE (Build 50): a hit may rest (Build 71: it no longer ratchets into quick strikes) — decided by a steady number per step (the same step always decides the same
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
   LOOPS  — Brian Eno's tape-loop system (Music for Airports): the five lowest notes in play each on their own loop — 7, 11, 13, 17, 19 steps, prime lengths (Build 67 audit: the list here said 7, 9, 11, 13, 17, and "every chord tone") — so they meet in ever new
            groupings and only line up again after a very long time; DRIFT slowly stretches one loop.
   CLIMB  — the accumulator (Berlin school, the Metropolix's ACCUM): the figure starts one chord tone higher every pass, then folds home; DRIFT =
            how far it climbs (0 stays put). */
/* ═══ THE MACHINES, ENGINE 2 (Build 60; the 12-17 research "Generative sequencer machines for ARPCADE") ═══
   Every machine is a small clocked state machine: init() sets it up from its PATTERN number, tick() clocks it one step — EVERY step of the figure,
   heard or not, so a register keeps time with the bar (DRIFT's changes happen here too) — and out() says what that step plays. advance() keeps the
   clock honest: a step played again (a new sound mid-bar) starts over from the last bar line's copy, so the same step always plays the same note.
   DRIFT means the same on every machine (driftP): the changes per pass — 1 = one every four passes, 5 = nearly one every two, (Build 73) 8 = more than one a pass, 10 = two
   — each notch a step more, at an even pace (the first change within the first two or three passes) — and at DRIFT 3 or less about half the changes put back something the loop had at the start (HOME PULL: the loop orbits
   its own identity instead of wandering off; Chris Franke would drop a note and later bring it back). DRIFT 0 = LOCKED: the loop comes round exactly.
   The names are ours; the ideas are the craft of the people who came before (Music Thing's Turing Machine, the Moog 960, Intellijel's Metropolix,
   Mutable's Marbles, Elektron's trig conditions, Moroder, René, Klee, Fugue Machine, Nørgård, Wolfram, Kaitlyn Aurelia Smith, Rob Hordijk). */
const MM = {}, MACH = new Proxy({}, {get: (o, k) => MM[k] ? 1 : undefined, has: (o, k) => k in MM});
const deep = o => JSON.parse(JSON.stringify(o));
/* (Build 72, Zac 12-21: "I'm clicking changes but I'm not hearing them") DRIFT 1 used to mean a change every ten passes, left to a coin: on TURING or BERLIN
   nothing changed for half a minute or more, and 1, 2 and 3 often sounded the same. Now the changes come at an even pace, from a pattern-number phase
   (evenN: k = which pass, q = changes a pass) — still one small change at a time */
/* (Build 73, Zac 12-22: "I took life up to 10 ... I don't hear any difference from life 1 to 10. That might be a deeper problem") the top half of LIFE opens up:
   1 to 5 as they were (.25 to .44 changes a pass), then .65, .9, 1.2, 1.55 and, at 10, two changes every pass */
const DRIFT_HI = [.65, .9, 1.2, 1.55, 2], driftP = d => d <= 0 ? 0 : d < 6 ? .25 * Math.pow(3.5, (d - 1) / 9) : DRIFT_HI[Math.min(4, d - 6)];
const coin = (t, salt) => hashI(t, salt, S.machSeed);
const evenN = (q, k, ph) => k < 0 ? 0 : Math.floor((k + 1) * q + ph) - Math.floor(k * q + ph);   // the changes due in pass k
const dPh = salt => .5 + .5 * hashI(salt, 0xD1F7, S.machSeed);   // (from a half, so the first change is never more than a pass late)
const nChgWas = (d, t, salt) => { const p = d <= 0 ? 0 : .1 * Math.pow(20, (d - 1) / 9), w = Math.floor(p); return d > 0 ? w + (coin(t, salt) < p - w ? 1 : 0) : 0 };   // (Build 73) was: 71 — DRIFT's old pace, left to a coin on each pass
const nChg = (d, t, salt, per) => S.was ? nChgWas(d, t, salt) : d > 0 ? evenN(driftP(d), Math.round(t / (per || 16)) - 1, dPh(salt)) : 0;   // on a pass line t, the pass per steps long
const bump = (v, s, lo, hi) => v + s < lo || v + s > hi ? clamp(v - s, lo, hi) : v + s;   // (Build 72) a step of DRIFT at a limit goes the other way (it used to stand still, a change nobody heard)
const drN = (d, len) => Math.max(1, Math.round(4.5 / driftP(d) / len));   // (Build 72) how many times a figure of len notes plays before a process machine moves on: about 18 notes at DRIFT 1 (three bars), 2 at 10 — it was 10 to 32 times, whatever its length
const slip = (d, t, salt, len, cap) => d > 0 && evenN(Math.min(cap || 1, driftP(d) / len), t, dPh(salt)) > 0;   // a change on step t, for the machines that change a step at a time (len steps a pass)
const homeChance = d => d > 0 && d <= 3 ? .5 - .03 * d : 0;
/* HOME PULL: put back one element that differs from the loop's starting copy (false if nothing differs) */
function homeBack(a, h, t) { const diff = []; for (let i = 0; i < a.length; i++) if (JSON.stringify(a[i]) !== JSON.stringify(h[i])) diff.push(i); if (!diff.length) return false;
  const i = diff[Math.floor(coin(t, 991) * diff.length)]; a[i] = deep(h[i]); return true }
const pcOf = m => ((m % 12) + 12) % 12;
/* the chord's ladder: chord tone j, climbing on through the chord's own notes above the top of the pool (and below its bottom) — so a climb never
   drops back an octave halfway up (the old wrap bug the research found) */
function ladder(P, j) { const n = P.length; if (!n) return 60; if (j >= 0 && j < n) return P[j]; const pc = new Set(P.map(pcOf)), s = j < 0 ? -1 : 1; let m = j < 0 ? P[0] : P[n - 1], k = j < 0 ? -j : j - n + 1;
  for (let g = 0; k > 0 && g < 400; g++) { m += s; if (pc.has(pcOf(m))) k-- } m = fold(m);
  while (m > P[n - 1] + 24) m -= 12; while (m < P[0] - 24) m += 12; return m }   // (Build 67 audit) no further than two octaves past the pool: on a pool of one or two notes every rung is an octave or a fifth, and the line ran three to five octaves away from the keyboards that are on
const at = (P, j) => { const n = P.length; if (n < 2) return P[0]; const p = 2 * (n - 1), k = ((j % p) + p) % p; return P[k < n ? k : p - k] };   // a walking line bounces off both ends of the pool
const lowOf = (P, span) => S.engine === 0 ? 0 : Math.max(0, Math.floor((P.length - Math.min(P.length, span)) / 2));   // where a machine's handful of chord tones starts: the bottom for a BASS, the middle otherwise
const bassFl = () => S.engine === 0 ? kbFloor() : 28, bassFloor = m => m < bassFl() ? m + 12 : m;   // nothing under E1 (below it a bass is felt more than heard) — (Build 75) unless the BASS engine's keyboard is turned down: the floor goes with it
const evenHits = (len, k, rot) => Array.from({length: len}, (_, p) => { const q = (p + rot) % len; return q === 0 || Math.floor(q * k / len) !== Math.floor((q - 1) * k / len) ? 1 : 0 });   // k hits spread evenly (the Euclidean spread)
const popc = x => { let c = 0; while (x) { c += x & 1; x >>>= 1 } return c }, rev8 = v => { let o = 0; for (let i = 0; i < 8; i++) o |= ((v >> i) & 1) << (7 - i); return o };
/* the clock: every step up to n, once. A new run (PLAY, an EXPORT) carries on from where the machine is; a step played again goes back to the bar line */
function advance(st, n, L, tick) { const keep = () => { st.sn = [[n, JSON.stringify(st.r)]]; st.clk = n - 1 };
  if (st.clk === undefined && st.sn === undefined) { const b0 = n - ((n % L) + L) % L; st.sn = [[b0, JSON.stringify(st.r)]]; st.clk = b0 - 1 }   // (Build 72) a machine begun mid-bar begins on the line it is in (the steps before are counted, unheard): its loop keeps its place in the bar
  else if (st.clk === undefined || !st.sn || n - st.clk > 2048) keep();
  else if (n <= st.clk) { const s = st.sn.filter(x => x[0] <= n).pop(); if (s) { st.r = JSON.parse(s[1]); st.clk = s[0] - 1; st.sn = st.sn.filter(x => x[0] <= s[0]) } else keep() }   // (the copies of the last two bar lines: a step played again goes back to one)
  while (st.clk < n) { const t = ++st.clk, last = st.sn[st.sn.length - 1]; if (t % L === 0 && (!last || last[0] !== t)) { st.sn.push([t, JSON.stringify(st.r)]); if (st.sn.length > (S.plen > 1 ? 2 + 2 * S.plen : 2 + Math.max(0, Math.ceil(barSteps(lanesNow()) / L) - 1))) st.sn.shift() } tick(st.r, t) } }   // (Build 69) with LENGTH, copies reach back to the phrase line
const mst = {key: ''};   // the running machine's memory (plain numbers and arrays only: an EXPORT and a USER save copy it as JSON)
function machState(id, L) { L = L || 16; const key = id + ':' + S.machSeed + ':' + L;
  if (mst.key !== key || (MM[id].byEng && mst.e !== undefined && mst.e !== S.engine)) { for (const k in mst) delete mst[k]; mst.key = key; mst.r = {}; MM[id].init(mst.r, S.machSeed, L); mst.h = JSON.stringify(mst.r) } mst.e = S.engine; return mst }   // (Build 73) byEng: BASS has tunes of its own, so another engine starts its own tune (a step was lost, and the old engine's tune went on)
    // (Build 72) h: the loop it starts from, for a restart on the bar line
/* (Build 72, Zac 12-21: "You've got the 16 squares on the pattern page when notes play, but I'm not capable of clicking those on or off. Shouldn't
   that be possible?" · "instead of the word mine, can it just say custom or user?") USER: the steps drawn by hand. A tap (or A) on a step copies the
   steps you see into USER and turns that one; USER then plays exactly those steps on its groove's clock (ubase: its grid and its swing). COMPLEXITY
   keeps its other jobs (the extra lanes, the octave leaps, the ratchets) but no longer rewrites them, and a machine plays its notes on them instead of
   choosing its own steps. Any groove picked from the list goes back to the generated ones; USER, picked again, brings your steps back. */
const userSig = () => S.user && S.ustep ? S.ustep.join('') : '', userMemo = {k: '', L: null};
/* (Build 72) a preset's own PEDAL: the chord's top note, quietly, on every beat, under the figure. COMPLEXITY used to add it to everything from 4 up; it stays
   where it IS the preset — PEBBLE RAIN (Zac 12-21, holding GATE and moving the stick: "that sounded so good and was so fun to play") */
const PEDAL = {n: 12, hits: R.euclid(3, 12, 0), lane: 1}, PEDAL_L = new Map();
const pedalOn = (L, c) => { if (!S.pedal || c < 4 || c >= 7 || L.grid !== 16) return L; let o = PEDAL_L.get(L); if (!o) PEDAL_L.set(L, o = Object.assign({}, L, {lanes: L.lanes.concat(PEDAL)})); return o };
function lanesNow(cx) { const c = cx == null ? S.cx : cx, L = pedalOn(R.lanesFor(S.pattern, c, S.poly), c); if (!S.user || !S.ustep) return L;
  const h = Math.min(8, Math.max(1, S.ucx || c)), k = S.pattern + '|' + c + '|' + h + '|' + (S.poly | 0) + '|' + (S.pedal | 0) + '|' + userSig(); if (userMemo.k === k) return userMemo.L;
  const l0 = L.lanes[0], ua = userAt(l0.n, c, h), U = {grid: L.grid, swing: L.swing, lanes: [Object.assign({}, l0, ua, ua.soft && l0.soft ? {soft: ua.soft.map((v, i) => v || l0.soft[i] ? 1 : 0)} : null, {user: true})].concat(L.lanes.slice(1))};
  userMemo.k = k; userMemo.L = U; return U }
/* (Build 78, Zac 12-25: "all dials need to do something and be heard right when you start turning. just like any hardware") COMPLEXITY WITH YOUR OWN STEPS: the level
   they were written at (ucx) plays them exactly as lit; each level below rests the weakest of them (the groove's own order: the steps it adds last go first, the
   strongest always stays), each level above adds the groove's next steps on the dark ones, at least one a level. Every level used to play the lit steps alone,
   so on BASS 1 to 8 were one sound. A save kept before Build 78 was written at its own level, so it sounds as it did. (Build 78) ...and where the steps run out, the
   levels go on being heard: below a single step left, the note that stays holds on longer at each level, to the whole bar at the bottom (the skeleton, as a
   machine's reduction holds); above a full bar, the steps the groove brings in last turn to ghost notes, the last-born first, a level of them a level, so its
   accents stand out. One step lit at 6 used to play 1 to 6 as one sound, sixteen lit at 3 played 3 to 8 as one (ucx_edges) */
function userAt(n, c, h) { const u = Array.from({length: n}, (_, i) => S.ustep[i] ? 1 : 0); if (c === h) return {hits: u};
  const Ls = [1, 2, 3, 4, 5, 6, 7, 8].map(lv => R.lanesFor(S.pattern, lv, S.poly).lanes[0].hits), K = Ls.map(x => x.reduce((a, b) => a + b, 0)), met = R.restOrder(n).slice().reverse(),
    born = i => { const lv = Ls.findIndex(x => x[i]); return (lv < 0 ? 8 : lv) * 64 + met.indexOf(i) }, by = (a, b) => born(a) - born(b), lit = [], dark = [];
  u.forEach((v, i) => (v ? lit : dark).push(i)); lit.sort(by); dark.sort(by); const w = lit.length; if (!w) return {hits: u};
  const dn = c < h, go = (lv, t) => dn ? Math.max(1, Math.min(t - 1, Math.round(w * K[lv - 1] / K[h - 1]))) : Math.min(n, Math.max(t + 1, w + Math.round((n - w) * (K[lv - 1] - K[h - 1]) / Math.max(1, K[7] - K[h - 1]))));   /* (the dark steps spread over the levels up to SUPERNOVA, where every step plays) */
  let t = w, D = 0, tc = w, jc = 0; for (let lv = dn ? h - 1 : h + 1; dn ? lv >= 1 : lv <= 8; lv += dn ? -1 : 1) { const t1 = go(lv, t); if (t1 === t) D++; t = t1; if (lv === c) { tc = t; jc = D } }   // jc: the levels past where the steps ran out, D: all of them to the end of the dial
  if (dn) { const o = new Array(n).fill(0), kept = lit.slice(0, tc); kept.forEach(i => { o[i] = 1 }); return jc ? {hits: o, tie: o.map(v => v ? jc / D : 0)} : {hits: o} }
  dark.slice(0, tc - w).forEach(i => { u[i] = 1 }); if (!jc) return {hits: u};
  const lvOf = i => { const lv = Ls.findIndex(x => x[i]); return lv < 0 ? 7 : lv }, all = u.map((v, i) => v ? i : -1).filter(i => i >= 0).sort(by), soft = new Array(n).fill(0); let s = 0; for (let j = 1; j <= jc; j++) s = Math.max(s + 1, all.filter(i => lvOf(i) >= 8 - j).length); s = Math.min(all.length - 1, s);   // (at least one more a level: under a METER two levels can bring in the same steps)
  all.slice(all.length - s).forEach(i => { soft[i] = 1 }); return {hits: u, soft} }
/* the steps as you see them now (a machine's own, or this bar's with LENGTH or EVOLUTION), the whole bar long (under a METER the rest of it from the groove) */
function userSeed() { const l0 = R.lanesFor(S.pattern, S.cx, S.poly).lanes[0], full = R.lanesFor(S.pattern, S.cx, 0).lanes[0].hits, mo = machOn(), mh = mo ? machSteps(mo) : S.plen > 1 || evoOn() ? (heardPass() || {}).hits || null : null;
  return Array.from({length: R.PATTERNS[S.pattern].grid}, (_, k) => (k < l0.n ? (mh ? mh[k] : l0.hits[k]) : full[k]) ? 1 : 0) }
function userOn() { if (S.user) return; if (!(S.ustep && R.PATTERNS[S.ubase] && S.ustep.length === R.PATTERNS[S.ubase].grid)) { S.ubase = S.pattern; S.ustep = userSeed(); S.ucx = S.cx; S.step78 = true } S.pattern = S.ubase; S.user = true }
function userStep(i) { if (!S.user) { S.ubase = S.pattern; S.ustep = userSeed(); S.user = true; S.ucx = S.cx }
  S.step78 = true;   // (Build 78) a step turned: from now on a lit step the machine has no note for sounds (userFill)
  const n = lanesNow().lanes[0].n; if (!(i >= 0 && i < n)) return; if (S.ucx !== S.cx) { const h = lanesNow().lanes[0].hits; for (let k = 0; k < n; k++) S.ustep[k] = h[k] ? 1 : 0; S.ucx = S.cx }   /* (Build 78) a step turned away from the level they were written at: what is heard becomes the writing, so only that step changes */ S.ustep[i] = S.ustep[i] ? 0 : 1; S.scur = i; if (!S.ustep.slice(0, n).some(v => v)) toast('LIGHT SOME STEPS') }
/* which step is under a click or a finger on PATTERN (the cells as pgPattern draws them; between two, the nearer) */
function stepAt(x, y) { if (y < 21 || y > 38) return -1; const n = lanesNow().lanes[0].n, grp = n % 4 === 0 && n <= 32 ? 4 : n, ng = Math.ceil(n / grp), gap = ng > 1 ? 5.25 : 0, cw = (186.5 - 2 - gap * (ng - 1)) / n;
  let best = -1, bd = 1e9; for (let k = 0; k < n; k++) { const c = 7.5 + k * cw + Math.floor(k / grp) * gap + cw / 2, d = Math.abs(x - c); if (d < bd) { bd = d; best = k } } return bd <= cw / 2 + gap / 2 + .5 ? best : -1 }
const machOwn = (id, L) => { const M = MM[id]; if (!M || S.user) return false; return typeof M.own === 'function' ? !!M.own(machState(id, L).r) : !!M.own };   // makes its own rhythm: plays every step, chooses its own rests
function machFresh(st, id, L, ph) { const z0 = st.r && st.r.z, mute = ph !== undefined && st.ph === ph - 1 && typeof z0 === 'number' && z0 >= phraseSteps(lanesNow()) - 1; st.r = {}; MM[id].init(st.r, S.machSeed, L); if (mute) st.r.z = L;   /* (Build 77) TANGLE's count of silent steps outlives the phrase line: after a phrase with nothing of its own heard, the next one's first resting hit plays the lowest note (a 2-bar phrase at RATE HALF is one pass long, and the count was thrown away just before it got there: silent for good) */ if (ph === undefined) { delete st.ph; delete st.clk; delete st.sn } else { st.ph = ph; st.clk = -1; st.sn = [[0, JSON.stringify(st.r)]] } }   // (Build 69) a machine from its pattern number, on the phrase's clock (ph) or the bar's
/* (Build 78, Zac 12-25: "all dials need to do something and be heard right when you start turning. just like any hardware") VARIATION ON A MACHINE OF FEW PATTERNS:
   BOUNCE has two, MUNICH, FUGUE, CLIMB and INFINITY four, TONNETZ five, GLASS nine, CELLS ten, PHASE eleven, EUCLID sixteen, so most of the 99 numbers repeated one
   (on BOUNCE every second number; PHASE, INFINITY and TONNETZ often next door). Each number now also places the figure: as written, a chord tone up, one down,
   two up, two down, in a turn that moves on with every number, so the few patterns become ten to eighty (as an arpeggiator's transpose in key, Ableton's
   Arpeggiator). Every second number round the dial from the kept one takes its place in the turn as it falls; each number between two of those is placed where
   it sounds unlike both of them, as written first (a figure a chord tone up can be the next number's pattern exactly: INFINITY at COMPLEXITY 1 played 1 and 2
   alike), so every click is heard, as on a hardware dial. var78: the number that plays as written, the turn counted from it round the dial's 99; a preset or
   save kept before Build 78 is settled at its own number, so it sounds as kept, and turning away and back comes home to it */
const VARX = new Set(['bounce', 'climb', 'munich', 'fugue', 'infinity', 'tonnetz', 'glass', 'cells', 'phase', 'euclid']), VAR_K = [0, 1, -1, 2, -2];
const varDef = v => VAR_K[(v + Math.floor(v / 5)) % 5], varMemo = new Map();   // v: how far round the dial from the kept number (0 to 98)
const varShift = (o, k, P) => { if (!o || !k) return o; const sh = m => { const x = fold(toneStep(m, k, P)); return S.engine === 0 ? bassFloor(x) : x }; return Object.assign({}, o, {notes: o.notes.map(sh), second: o.second === undefined ? undefined : sh(o.second), idx: undefined}) };   // (a copy: the machine's own memory is untouched)
/* a number's first two bars as they are heard, placed k chord tones away: what tells two numbers apart (a dry run, nothing of the running machine touched). The
   machine's notes on the steps it is heard on, shaped by COMPLEXITY away from its HOME (cxShape) and rested by CHANCE as cxBar does it, each as long as GATE lets
   it ring (heldGate), then LENGTH's turn (phraseXf) and a BASS landing on its root, as emitStep plays them: at RATE HALF a 2-bar phrase of a note a bar has its
   second note turned, and two numbers apart in that note alone were one sound */
function varSig(id, sd, k, P) { const M = MM[id], L = lanesNow(), ln = L.lanes[0], Ln = ln.n, pb = barSteps(L), ph = phraseSteps(L), n0 = pb * Math.max(2, Math.ceil(2 * Ln / pb)), n = ph && !drf() ? Math.min(ph, n0) : n0, keep = JSON.stringify(mst), s0 = S.machSeed, hk = homeMemo.k, hv = homeMemo.v, wr = [];   // (a locked machine starts afresh on the phrase line: past it nothing new is heard)
  try { S.machSeed = sd; const r = {}; M.init(r, sd, Ln); const own = !S.user && (typeof M.own === 'function' ? !!M.own(r) : !!M.own), h = own ? cxHome(id, Ln, pb) : 0, fig = figOn(own), rest = chanceRests(ln, own, id), thin = h && S.cx < h && !S.chLock, no = [];
    for (let t = 0; t < n; t++) { const z = ph ? t % ph : t; no.push(!!rest(z % Ln, z)); const hd = !!(ln.hits[z % Ln] || own) && (thin || !no[t]), Pk = kbTurn(P, t, Ln, M, r); M.tick(r, t, Ln, 0, hd, Pk); if (!hd) { wr.push(null); continue } const o = varShift(M.out(r, t, z % Ln, Pk, Ln, 0), k, Pk), sc = o && o.second !== undefined && !o.notes.includes(o.second) ? o.second : undefined, ns = o ? o.notes.length ? o.notes : sc !== undefined ? [sc] : [] : [];   // (as machStep and the step play it: a second note on the first is one note)
      wr.push(ns.length ? Object.assign({}, o, {notes: ns, second: o.notes.length ? sc : undefined, idx: undefined, tide: undefined, pan: undefined, cut: undefined}) : null) }   // (the notes themselves: a number told apart by its colour alone is not told apart)
    const q = []; for (let b = 0; b < n; b += pb) q.push(...(h && (S.cx !== h || fig) ? cxShape(wr.slice(b, b + pb), no.slice(b, b + pb), pb, L.grid, S.cx, h, barOf(b, pb, ph), P, figSteps(figAll(fig, L.grid), L, pb)) : wr.slice(b, b + pb).map(o => o ? {o} : null)));
    if (thin) no.forEach((x, t) => { if (x) q[t] = null });
    const low = S.engine === 0 || (labPage() ? labTweak(labPage()).mono : monoNow()), g0 = [.85, 2.6, .7][S.engine] * R.GATES[S.gate], pk = {}; let root = bassRoot();
    return q.map((x, t) => { if (ph && !(t % ph)) root = bassRoot(); if (!x) return ''; const b0 = t - t % pb, tail = () => { const a = []; for (let u = t; u < b0 + pb; u++) if (q[u]) a.push(u % pb); return a }; let ns = x.o.notes;
      if (ph && !S.was) { pk.tb = b0; ns = phraseXf(ns, barOf(b0, pb, ph), t % pb, pb, P, tail, v => low && (S.engine === 0 || v.every(m => m < P[0] + 12)) && !q.slice(b0, t).some(y => y), pk) }
      if (root) { root = false; const rt = ns.length === 1 ? rootIn(P) : null; if (rt !== null && pcOf(rt) !== pcOf(ns[0])) ns = [rt] }
      const g = x.o.fill || !x.hold ? x.o.gate || 0 : heldGate(x.o, x.hold); return JSON.stringify(Object.assign({}, x.o, {notes: ns, gate: +Math.max(g0, g * .96).toFixed(3)})) }).join('|') }
  catch (e) { return 'x' + sd + ':' + k } finally { S.machSeed = s0; homeMemo.k = hk; homeMemo.v = hv; const o = JSON.parse(keep); for (const q in mst) delete mst[q]; Object.assign(mst, o) } }
function varTurn(id, P) { if (!VARX.has(id)) return 0; const s = S.machSeed | 0, a = Number.isInteger(S.var78) ? S.var78 : s, ps = (s - 1) % 99, v = ((ps - (a - 1) % 99) % 99 + 99) % 99; if (!v) return 0; if (!(v % 2) && v !== 98) return varDef(v);
  const L = lanesNow(), key = [id, s, a, P.join(), L.lanes[0].n, L.lanes[0].hits.join(''), barSteps(L), S.engine, S.cx, S.pattern, S.rate, S.chance, S.chLock ? 1 : 0, S.gate, S.gtLock ? 1 : 0, S.plen, S.lnLock ? 1 : 0, drf() ? 1 : 0, S.engine === 0 ? chordNow().join() : monoNow() ? 1 : 0, S.was, S.accLock ? 1 : 0, S.user ? 1 : 0, S.kb78 ? 1 : 0, S.octs.join()].join('|'); if (varMemo.has(key)) return varMemo.get(key);
  const sd = d => (ps + d + 99) % 99 + 1, pick = (sc, w, lo, hi) => { const i0 = VAR_K.indexOf(varDef(w)); for (let j = 0; j < 5; j++) { const k = VAR_K[(i0 + j) % 5], g = varSig(id, sc, k, P); if (g !== lo && g !== hi) return k } return varDef(w) };
  const k = v % 2 ? pick(s, v, varSig(id, sd(-1), varDef(v - 1), P), varSig(id, sd(1), varDef(v + 1), P))
    : pick(s, 98, varSig(id, sd(-1), pick(sd(-1), 97, varSig(id, sd(-2), varDef(96), P), varSig(id, s, varDef(98), P)), P), varSig(id, sd(1), 0, P));   // (98 stands between 97 and the kept number itself)
  if (varMemo.size > 64) varMemo.clear(); varMemo.set(key, k); return k }
const varOut = (id, o, Pk, P) => o ? varShift(o, varTurn(id, P), Pk) : o;   // machStep and the PATTERN page's pass both read it (Pk: the keyboard this bar plays, kbTurn)
function machStep(id, n, pos, P, L, heard, heardAt, ph) { const M = MM[id]; if (!M || !P.length) return null; const st = machState(id, L), d = drf(), g = ph !== undefined && S.kb78 ? ph * phraseSteps(lanesNow()) : 0;   // (Build 78) g: the phrase line's step, so the keyboards' turns run on through LENGTH's phrases (kbTurn)
  if (ph !== undefined ? st.ph !== ph || st.clk === undefined || (n <= st.clk && !(st.sn || []).some(x => x[0] <= n)) : st.ph !== undefined) machFresh(st, id, L, ph);   // (Build 69) LENGTH: afresh on every phrase line (n counts from it)
  advance(st, n, L, (r, t) => M.tick(r, t, L, ph === undefined && renderHold && t > renderHold.clk ? 0 : d, heardAt ? heardAt(t) : true, kbTurn(P, g + t, L, M, r)));   // (Build 67 audit) an EXPORT: DRIFT's changes hold still past the live clock's last step
  if (heard === false) return null; const Pk = kbTurn(P, g + n, L, M, st.r), o = varOut(id, M.out(st.r, n, pos, Pk, L, d), Pk, P); if (!o) return null;
  o.idx = clamp(Pk !== P ? (o.notes.length ? idxNear(o.notes[0], P) : 0) : o.idx === undefined ? P.indexOf(o.notes[0]) : o.idx, 0, P.length - 1); if (o.second !== undefined && o.notes.includes(o.second)) o.second = undefined; return o }

/* (Build 75, Zac 12-24: "find the most elegant and sophisticated musical solutions to these problems so that the dials, when changed, actually do the thing
   they say they're doing" · "any kind of change in any kind of menu should be modular. It should all work under any condition") COMPLEXITY ON A MACHINE
   THAT WRITES ITS OWN RHYTHM (machOwn: TUNE, MUNICH, ACID, LOOPS, STAGES, INTERLOCK, BOUNCE, SHAPES, FUGUE …). It used to skip the ladder altogether: 12 of
   the 39 FACTORY presets sounded the same from 1 to 8. Now the machine's phrase stands on the same ladder as every direction, at its HOME: the level whose
   notes a bar come nearest the phrase as written (a slow two-note line is PULSE, a running sixteenth bass SUPERNOVA). At HOME it plays exactly as written.
   BELOW it, a REDUCTION: the bar's weakest beats fall silent first (its strongest note always stays) and every note that stays holds on to the next, so
   what is left is the phrase's skeleton. ABOVE it, a DIMINUTION, the old art of dividing long notes into many: the written notes keep their places and the
   gaps fill, strongest beat first (quarters, then 8ths, then 16ths), with softer chord tones that arch from one written note to the next and never strike
   the same note twice running. Anything kept before Build 75 that plays such a machine comes back at its HOME (cxv), so it sounds as it always has. */
const CX_K = {16: [2, 4, 6, 8, 10, 12, 14, 16], 14: [2, 4, 5, 7, 9, 10, 12, 14], 12: [2, 3, 5, 6, 8, 9, 11, 12]};   // a bar's notes at each level (arp.js buildLanes)
const cxK = (grid, pb, lv) => (CX_K[grid] || CX_K[16])[lv - 1] * pb / grid;
const homeMemo = {k: '', v: 1};
/* HOME: the machine fresh from its pattern number, LOCKED, four bars on one fixed chord (a major seventh over two octaves in the engine's register: a home that
   moved with every chord of a progression would switch the shaping on and off from chord to chord) — how many notes a bar it writes, and the level nearest that
   (a tie: the higher) */
function cxHome(id, L, pb) { const M = MM[id]; if (!M) return S.cx; const grid = lanesNow().grid, key = [id, S.machSeed, L, pb, grid, S.engine].join('|'), P = [48, 52, 55, 59, 60, 64, 67, 71].map(m => m + SHIFT[S.engine]);
  if (homeMemo.k === key) return homeMemo.v;
  const keep = JSON.stringify(mst); let hits = 0;
  try { const r = {}; M.init(r, S.machSeed, L); for (let t = 0; t < 4 * pb; t++) { M.tick(r, t, L, 0, true, P); const o = M.out(r, t, t % L, P, L, 0); if (o && (o.notes.length || o.second !== undefined)) hits++ } }
  catch (e) { hits = 0 } finally { const o = JSON.parse(keep); for (const q in mst) delete mst[q]; Object.assign(mst, o) }   // (nothing of the running machine is touched)
  const w = hits / 4; let h = 1; for (let lv = 2; lv <= 8; lv++) if (Math.abs(cxK(grid, pb, lv) - w) <= Math.abs(cxK(grid, pb, h) - w)) h = lv;
  homeMemo.k = key; return homeMemo.v = h }
/* a bar as written, shaped by COMPLEXITY: wr[p] = the machine's note on step p of the bar or null, no[p] = a step CHANCE rests (never filled). Returns, per step,
   null (silent) or {o, hold} (hold: steps it rings on to the next note that stays) — a filled step's o is a new note, marked fill */
function cxShape(wr, no, pb, grid, lv, h, bi, P, fig) { const out = cxLevel(wr, no, pb, grid, lv, h, bi, P); if (fig) leadIns(out, no, pb, fig, P); return out }
function cxLevel(wr, no, pb, grid, lv, h, bi, P) { const out = wr.map(o => o ? {o} : null); if (lv === h) return out;
  const ord = R.restOrder(pb).slice().reverse(), rank = []; ord.forEach((p, i) => { rank[p] = i }); const strong = (a, b) => rank[a] - rank[b];
  const on = []; wr.forEach((o, p) => { if (o) on.push(p) }); const w = on.length, Kl = cxK(grid, pb, lv), Kh = cxK(grid, pb, h);
  if (lv < h) { if (!w) return out; const c = Math.max(1, Math.min(w, Math.round(w * Kl / Kh + (S.plen === 2 ? [-.25, .25][bi & 1] : [-.375, .125, -.125, .375][bi & 3]))));   // (an ordered dither over four bars, or over a 2-bar phrase's two: the counts never all round the same way)
    const kept = new Set(on.slice().sort(strong).slice(0, c)), ks = on.filter(p => kept.has(p)); on.forEach(p => { if (!kept.has(p)) out[p] = null });
    ks.forEach((p, i) => { out[p].hold = (i + 1 < ks.length ? ks[i + 1] : pb) - p }); return out }
  const free = []; for (let p = 0; p < pb; p++) if (!wr[p] && !no[p]) free.push(p);
  const fill = new Set(free.sort(strong).slice(0, Math.max(0, Math.min(free.length, Math.round(Kl - Kh))))); if (!fill.size) return out;
  const Ps = P.slice(), pit = o => o.notes.length ? o.notes[0] : o.second, mid = (Ps.length - 1) / 2;
  let prev = null; for (let p = 0; p < pb; p++) { if (wr[p]) { prev = p; continue } if (!fill.has(p)) continue;
    let nx = null; for (let q = p + 1; q < pb; q++) if (wr[q]) { nx = q; break }
    const run = []; for (let q = (prev === null ? 0 : prev + 1); q < (nx === null ? pb : nx); q++) if (fill.has(q)) run.push(q);   // the fills between the same two written notes
    const a = prev !== null ? pit(wr[prev]) : nx !== null ? pit(wr[nx]) : Ps[S.engine === 0 ? 0 : Math.round(mid)], b = nx !== null ? pit(wr[nx]) : a;
    const ia = idxNear(a, Ps), ib = idxNear(b, Ps), m = run.length, d = ib - ia, A = m >= Math.abs(d) ? (m + 1 - Math.abs(d)) / 2 : 0, s = (ia + ib) / 2 <= mid ? 1 : -1;   // the arch leans toward the middle of the register
    let last = a; run.forEach((q, j0) => { const j = j0 + 1; let ix = Math.round(ia + d * j / (m + 1) + s * A * Math.sin(Math.PI * j / (m + 1))), x = ladder(Ps, ix);
      if (x === last || (j === m && nx !== null && x === b)) { ix += x === last ? s : -Math.sign(d || s); x = ladder(Ps, ix) } if (x === last) x = ladder(Ps, ix + s);   // never the same note twice running, never the written note just before it lands
      if (S.engine === 0) x = bassFloor(x); out[q] = {o: {notes: [x], idx: idxNear(x, P), vel: .62, fill: true}}; last = x });
    p = run[run.length - 1]; }
  return out }
/* (Build 75, Zac 12-24: GROOVE had to be heard on a machine whose phrase sits on the strong beats) THE GROOVE LEADS INTO THE PHRASE: before a note the machine
   writes, the groove's own figure plays its way in — DOTTED's tresillo pickup, GALLOP's two sixteenths (da-da-DUM), BROKEN's and SYNCOPATE's off-beat steps — at
   most the two figure steps just before it, in its empty stretch, as soft chord tones rising into it. The phrase itself is untouched; STRAIGHT and SWING add nothing */
function leadIns(out, no, pb, fig, P) { let prev = -1;
  for (let p = 0; p < pb; p++) { const q = out[p]; if (!q || q.o.fill) { if (q) prev = p; continue }
    const lead = []; for (let f = p - 1; f > prev && f >= p - 3 && lead.length < 2; f--) if (fig[f] && !out[f] && !no[f]) lead.push(f);
    const m0 = q.o.notes.length ? q.o.notes[0] : q.o.second, it = idxNear(m0, P);
    lead.forEach((f, j) => { let x = ladder(P, it - 1 - j); if (x === m0) x = ladder(P, it - 2 - j); if (S.engine === 0) x = bassFloor(x); out[f] = {o: {notes: [x], idx: idxNear(x, P), vel: .5, fill: true}} }); prev = p }
  /* a phrase that begins on the bar line (most do, bar after bar) is led into from the end of this bar: the pickup into the next downbeat */
  const d0 = out[0]; if (d0 && !d0.o.fill) { const m0 = d0.o.notes.length ? d0.o.notes[0] : d0.o.second, it = idxNear(m0, P), lead = [];
    for (let f = pb - 1; f > prev && f >= pb - 3 && lead.length < 2; f--) if (fig[f] && !out[f] && !no[f]) lead.push(f);
    lead.forEach((f, j) => { let x = ladder(P, it - 1 - j); if (x === m0) x = ladder(P, it - 2 - j); if (S.engine === 0) x = bassFloor(x); out[f] = {o: {notes: [x], idx: idxNear(x, P), vel: .5, fill: true}} }) } }
const cxMemo = {k: '', b0: -1, out: null};
const heldGate = (o, hold) => Math.max(o.gate || 0, S.gtLock || S.gate === 5 ? hold : S.gate < 5 ? hold * R.GATES[S.gate] : hold + [.85, 2.6, .7][S.engine] * (R.GATES[S.gate] - 1));   // (Build 78) how long GATE lets a note COMPLEXITY holds on ring, in steps: emitStep plays it, VARIATION tells two numbers apart by it (varSig)
/* (Build 75) ...and its SWING: kept where it could not be heard (a figure with no odd sixteenths, or on TRIPLET, where it was locked straight), the dial now says
   what was heard — straight — so the sound stays as it was now that swing swings whatever the figure plays */
function swSettle() { const L = lanesNow(); if (L.grid === 12) { if (S.swing) S.swing = 0; return } if (S.swing >= 2 && !S.user && R.PATTERNS[S.pattern].id === 'swing') S.pattern = R.PATTERNS.findIndex(p => p.id === 'straight');   /* (the dial replaced the SWING groove's own swing: in effect it was STRAIGHT) */ { const L2 = lanesNow(); if (swingNow(L2, L2.grid) > .5 && !(S.drums && !S.drumMute) && swingUnit(L2) > 1) S.swing = 1 } }
/* (Build 75) ...and its keyboards: one kept at an octave that folded back on every chord (the floor then never moved: LOCKED ORBIT's -1 sounded as 0) now
   says where it really sounded, so it sounds the same now that a lowered BASS keyboard takes its floor down with it */
function octSettle() { const sh = SHIFT[S.engine], fl = S.engine === 0 ? 28 : 21, cs = octChords(true); S.octLock = [null, null, null]; if (!cs.length) return;
  S.octs = S.octs.map((o, r) => { if (o === null || o === 0) return o; const e = new Set(cs.map(c => (foldBy(c, 12 * o + sh, fl) - sh) / 12)); if (e.size === 1) return [...e][0];
    if (S.engine === 0 && o < 0) S.octLock[r] = o; return o }) }   // folded on some chords only (LOCKED ORBIT's -1): this keyboard keeps the E1 floor until it is turned
/* the bar holding step n, as the machine will write it (a dry run from the bar line, the running machine put back after) and as COMPLEXITY shapes it */
const barOf = (b0, pb, ph) => Math.floor((ph ? b0 % ph : b0) / pb);   // which bar this is, counted from the phrase line with LENGTH (so a phrase comes round exactly)
const figOn = own => { const PT = R.PATTERNS[S.pattern]; return own && !S.user && !S.accLock && (PT.motif || PT.rot) ? R.lanesFor(S.pattern, 3, 0).lanes[0].hits : null };   // the figure a groove lends a machine that writes its own rhythm
const figAll = (figA, grid) => { const PT = R.PATTERNS[S.pattern]; return figA && PT.motif ? Array.from({length: grid}, (_, i) => PT.motif[i % PT.motif.length]) : figA };   // (the lead-ins: the groove's whole figure)
const figSteps = (fig, L, pb) => { const mul = R.RATES[S.rate].mul; return fig ? Array.from({length: pb}, (_, i) => { const tk = i * mul; return Math.abs(tk - Math.round(tk)) < 1e-6 ? fig[Math.round(tk) % L.grid] : 0 }) : null };   // (the figure at any RATE: each step where it falls on the groove's own grid)
function cxBar(id, n, P, ln, L, ph, rest, h, fig) { const pb = barSteps(L), b0 = n - n % pb, lk = ph && !drf(),
    key = [id, b0, S.cx, h, S.machSeed, P.join(), S.pattern, S.rate, S.chance, S.chLock ? 1 : 0, drf(), S.plen, S.engine, mst.key, S.was, S.wasD, fig ? 1 : 0, S.var78, S.kb78].join('|');
  if (cxMemo.k === key) return cxMemo;
  const keep = JSON.stringify(mst), wr = [], no = [], thin = S.cx < h && !S.chLock;   // (thin: below HOME the bar is shaped as written and CHANCE rests it after, so no other note takes the rested one's place)
  try { for (let t = b0; t < b0 + pb; t++) { const nl = ph ? t % ph : t, pos = nl % ln.n, hd = !rest(pos, nl); no.push(!hd);
      const o = machStep(id, lk ? nl : t, pos, P, ln.n, hd || thin, q => { if (thin) return true; const z = ph ? q % ph : q; return !rest(z % ln.n, z) }, lk ? Math.floor(t / ph) : undefined);
      wr.push(o && (hd || thin) && (o.notes.length || o.second !== undefined) ? o : null) } }
  finally { const o = JSON.parse(keep); for (const q in mst) delete mst[q]; Object.assign(mst, o) }
  cxMemo.k = key; cxMemo.b0 = b0;
  cxMemo.out = cxShape(wr, no, pb, L.grid, S.cx, h, barOf(b0, pb, ph), P, figSteps(fig, L, pb)); if (thin) no.forEach((x, p) => { if (x) cxMemo.out[p] = null }); return cxMemo }
/* (Build 75) something kept before COMPLEXITY reached these machines (no cxv): if it plays one, its COMPLEXITY becomes the machine's HOME — exactly what it
   played then. Asked for once the instrument is up (a save read at start-up is read before the machines exist) */
function cxSettle() { S.cxLost = false; if (!S.cxOld) return swLow(); S.cxOld = false; octSettle(); const id = dirId(), cx0 = S.cx; S.cxLost = cx0 === 8 && !S.user && !!(R.PATTERNS[S.pattern].motif || R.PATTERNS[S.pattern].rot) || id === 'tangle' && cx0 > 1 && tanMoved(); if (!MM[id] || S.user) { swSettle(); return swLow() } const still = !mst.key, L = lanesNow(), ln = L.lanes[0], P = pool(), PT = R.PATTERNS[S.pattern];
  if (machOwn(id, ln.n) && (PT.motif || PT.rot)) S.accLock = true;   // (its groove lent the machine no accents then)
  if (P.length && machOwn(id, ln.n)) { S.cx = cxHome(id, ln.n, barSteps(L)); S.cxLost = cx0 >= 7 && !monoNow() } swSettle();   // (Build 78) its swing is settled at its HOME, the phrase as it played then (it was asked at the kept level: MIDNIGHT SEQUENCE kept at 5 with a swing that was not heard came back swung)
  /* (Build 78, Zac 12-25: "Accept it, with a short notice") what no setting plays any more: 7 and 8 here gave a POLY sound two more voices, level 8 on a groove with a figure
     of its own (SYNCOPATE, DOTTED, GALLOP, BROKEN) was redrawn in Build 75, and so were TANGLE's rests above 1 (tanMoved). Such a save cannot come back as it sounded, and its LOAD says so */
  if (still) for (const k in mst) if (k === 'key') mst.key = ''; else delete mst[k]; swLow() }   // (a machine not played yet still has no memory: asking what it is does not start it)
/* (Build 78) ...and anything kept before Build 78 (no dial78clock): where SWING now reads the notes COMPLEXITY really plays (or a TRIPLET figure's beats) it reads
   them only where the old reading swung none of them, so a swing kept there was not heard: it is put straight, and the save sounds as it did */
function swLow() { if (!S.clkOld) return; S.clkOld = false; if (S.swing === 1) return; const L = lanesNow(); if (swingNow(L, L.grid) > .5 && swingUnit(L) !== swingUnit(L, true)) S.swing = 1 }
/* (Build 77) THE COMPLEXITY A FACTORY ROW LOADS AT, for its card and THE RECIPE: a row kept before Build 75 on a machine that writes its own rhythm comes back
   at the machine's HOME (cxSettle), and 19 of the 39 cards named the number kept instead (FULL CIRCLE said CX2 and plays at CX8). Found as cxSettle finds it,
   on the row's own settings, and nothing of the running game stays changed */
const facMemo = new Map();
function facCx(f) { const di = R.DIRECTIONS[Math.max(0, R.dirIndex(f.dir))].id, id = f.was === 71 && f.dir === 'walk' && di === 'updown' ? 'walk' : di; if (f.cxv >= 75 || f.steps || !MM[id]) return f.cx;
  const key = [id, f.seed, f.pat, f.rate, f.poly, f.pedal, f.eng, f.cx].join('|'); if (facMemo.has(key)) return facMemo.get(key);
  const keep = {pattern: S.pattern, cx: S.cx, poly: S.poly, rate: S.rate, machSeed: S.machSeed, engine: S.engine, user: S.user, pedal: S.pedal}, km = JSON.stringify(mst), hk = homeMemo.k, hv = homeMemo.v; let v = f.cx;
  try { Object.assign(S, {pattern: Math.max(0, R.PATTERNS.findIndex(p => p.id === f.pat)), cx: f.cx, poly: f.poly || 0, rate: f.rate, machSeed: f.seed || 1, engine: f.eng, user: false, pedal: f.pedal ? 1 : 0}); const L = lanesNow(), ln = L.lanes[0]; if (machOwn(id, ln.n)) v = cxHome(id, ln.n, barSteps(L)) }
  catch (e) {} finally { Object.assign(S, keep); const o = JSON.parse(km); for (const q in mst) delete mst[q]; Object.assign(mst, o); homeMemo.k = hk; homeMemo.v = hv }
  facMemo.set(key, v); return v }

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
    if (r.v === 2) { if (!slip(d, t, 9, len)) b ^= 1 }   // DOUBLE LOCK: always flipped (with DRIFT, now and then not)
    else if (slip(d, t, 2, len, .5)) b = coin(t, 3) < homeChance(d) ? (r.home >> ((len - 1 - r.ph + len) % len)) & 1 : b ^ 1;   // a SLIP (or HOME PULL: the bit the loop had at the start)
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
  tick(r, t, L, d, hd) { if (t % L === 0) { if (t) r.lc = r.cnt; r.cnt = 0 } r.k = r.cnt % 8; if (hd) r.cnt++;   // (Build 72) lc: the stages the last bar reached   // (Build 60) clocked by the notes the groove plays, as a Moog 960 is by its triggers: every stage is heard, the octave pump on any groove
    if (t % L || !t || !d) return; for (let c = nChg(d, t, 13, L); c > 0; c--) { if (coin(t + c, 14) < homeChance(d) && homeBack(r.sw, r.home, t + c)) continue;
      const j = 1 + Math.floor(coin(t + c, 15) * Math.max(1, Math.min(7, (r.lc || 8) - 1))); r.sw[j] = (r.sw[j] + 1 + Math.floor(coin(t + c, 16) * 2)) % 3; if (r.sw.filter(v => v === 1).length > 3) r.sw[j] = 2 } },
  out(r, n, pos, P, L, d) { const row = BERLIN_ROWS[r.row], k = r.k; if (r.sw[k] === 1) return null; const [t, o] = row[k], base = P.slice(0, Math.max(1, Math.min(P.length, 3))), m = bassFloor(fold(base[t % base.length] + 12 * o));
    return {notes: [m], vel: r.sw[k] === 2 ? 1 : .62 + .055 * r.acc[k], tide: Math.sin(2 * Math.PI * n / 256) * (1 + d * .25) + r.cut[k]} } };

/* PHASE — Steve Reich: one twelve-note figure in two voices, the second slipping a note ahead now and then until they meet again */
const PHASE_FIG = [0, 2, 4, 0, 2, 4, 1, 3, 0, 2, 4, 1];
MM.phase = {init(r, sd) { r.off = 1 + Math.floor(hashI(sd, 9, 5) * 11) },
  tick(r, t, L, d) { if (t % 12 || !t || !d) return; if (nChg(d, t, 17, 12)) r.off = (r.off + 1) % 12 },
  out(r, n, pos, P) { const a = PHASE_FIG[n % 12] % P.length, b = PHASE_FIG[(n + r.off) % 12] % P.length; return {notes: [P[a]], idx: a, vel: .9, second: P[b]} } };

/* ACID — the TB-303 way: sixteen steps of root, octave and fifth with accents (they open the tone), slides (a MONO sound glides) and rests */
const acidStep = (j, sd) => { const r = q => hashI(j * 7 + q, sd, 55), a = r(1), b = r(2);
  return {t: a < .55 ? 0 : a < .75 ? 2 : a < .9 ? 1 : 3, o: b < .62 ? 0 : b < .9 ? 1 : -1, acc: r(3) < (j % 4 === 0 ? .45 : .2) ? 1 : 0, sl: r(4) < .22 ? 1 : 0, rest: j > 0 && r(5) < .16 ? 1 : 0} };
MM.acid = {own: true, init(r, sd) { r.s = Array.from({length: 16}, (_, j) => acidStep(j, sd)); r.home = deep(r.s) },
  tick(r, t, L, d) { if (t % 16 || !t || !d) return; for (let c = nChg(d, t, 37, 16); c > 0; c--) { if (coin(t + c, 38) < homeChance(d) && homeBack(r.s, r.home, t + c)) continue; const j = Math.floor(coin(t + c, 41) * 16); r.s[j] = acidStep(j, t * 7 + 3 + c) } },
  out(r, n, pos, P) { const k = pos % 16, s = r.s[k], nx = r.s[(k + 1) % 16]; if (s.rest && k) return null; const base = P.slice(0, Math.max(1, Math.min(P.length, 4))), m = bassFloor(fold(base[s.t % base.length] + 12 * s.o));
    return {notes: [m], vel: s.acc ? 1 : .66, tide: s.acc ? 1.6 : -.6, hold: !!(nx && nx.sl && !nx.rest)} } };

/* EUCLID — k hits spread as evenly as possible (Toussaint; tresillo, cinquillo and the West African bells fall out of it); some pattern numbers
   roll every fourth hit (the Torso T-1's repeats); DRIFT turns it or adds / drops a hit */
/* (Build 67 audit) which patterns, exactly: LOCKED on sixteen steps it is 5, 7, 9 or 11 hits; the 3-3-2 and 2-1-2-1-2 figures doubled (6 and 10 hits) come only
   when DRIFT adds or drops a hit; on TRIPLET's twelve steps it is 4, 5, 7 (the bell) or 8 */
MM.euclid = {own: true, init(r, sd, L) { Object.assign(r, {kf: [.31, .44, .56, .69][sd % 4], kd: 0, rot: sd % L, rat: sd % 5 === 4 ? 1 : 0, h: [sd % L, 0]}) },
  tick(r, t, L, d) { if (t % L || !t || !d) return; for (let c = nChg(d, t, 43, L); c > 0; c--) { if (coin(t + c, 44) < homeChance(d) && (r.rot !== r.h[0] || r.kd !== r.h[1])) { if (r.rot !== r.h[0]) r.rot = r.h[0]; else r.kd = r.h[1]; continue }
      if (coin(t + c, 45) < .6) r.rot = (r.rot + 1) % L; else r.kd = clamp(r.kd + (coin(t + c, 47) < .5 ? -1 : 1), -3, 3) } },
  steps(r, L) { const k = clamp(Math.round(L * r.kf) + r.kd, 2, L - 1); return Array.from({length: L}, (_, pos) => { const p = (pos + r.rot) % L; return p === 0 || Math.floor(p * k / L) !== Math.floor((p - 1) * k / L) ? 1 : 0 }) },   // (Build 67 audit) its hits as a list: CHANCE must know them, so it can never rest them all
  out(r, n, pos, P, L) { const k = clamp(Math.round(L * r.kf) + r.kd, 2, L - 1), p = (pos + r.rot) % L; if (!(p === 0 || Math.floor(p * k / L) !== Math.floor((p - 1) * k / L))) return null;
    const c = Math.floor(p * k / L), i = (c * 2) % P.length; return {notes: [P[i]], idx: i, vel: c === 0 ? 1 : .8, ratchet: r.rat && c % 4 === 3 ? 2 : 0} } };

/* GLASS — Philip Glass's additive process: 1-2, 1-2-3, 1-2-3-4 … then back; DRIFT = how soon it moves on (0 holds). It counts only the notes you hear. */
const GLASS_FIG = [0, 1, 2, 3, 4, 5];
/* (Build 72, Zac 12-21) VARIATION on GLASS, CELLS and CLIMB: their pattern number picks where they start (1 as before) — it used to change nothing on these three.
   The four TESTS that named another number (NYLON SUNRISE, DUST AND STRINGS, NOIR STAIRCASE, UPSTREAM) now name the one that plays the figure they were made with */
MM.glass = {init(r, sd) { const v = (sd - 1) % 9; Object.assign(r, {gs: 2 + v % 3, gd: 1, gi: 0, rep: 0, cur: 0, first: 1, off: Math.floor(v / 3)}) },   // gs: the figure's first length (2–4 notes) · off: the chord tone it starts on
  tick(r, t, L, d, hd, P) { if (!hd) return; const N = Math.min(GLASS_FIG.length, Math.max(3, P.length + 1)); r.cur = GLASS_FIG[r.gi % GLASS_FIG.length]; r.first = r.gi === 0 ? 1 : 0;
    if (++r.gi >= r.gs) { r.gi = 0; if (d && evenN(driftP(d) * r.gs / 4.5, r.rep++, .5) > 0) { /* (Build 72) it grows at LIFE's pace: about every 18 notes at 1, each notch sooner */ r.gs += r.gd; if (r.gs >= N) { r.gs = N; r.gd = -1 } else if (r.gs <= 2) { r.gs = 2; r.gd = 1 } } } },
  out(r, n, pos, P) { const j = r.cur + (r.off || 0); return {notes: [ladder(P, j)], idx: j, vel: r.first ? 1 : .8} } };

/* CELLS — Terry Riley's In C: a chain of short cells, each played over and over; a second voice stays one cell behind */
const CELLS = [[0, 2], [0, 1, 2], [2, 1, 0, 1], [0, 0, 2, 3], [1, 2, 3, 2], [3, 2, 1, 0], [0, 4], [2, 3, 4, 3, 2], [4, 3, 2], [0, 2, 4, 2]];
MM.cells = {init(r, sd) { const c0 = (sd - 1) % CELLS.length; Object.assign(r, {ca: c0, c0, ci: 0, rep: 0, cur: 0, cb: -1, first: 1}) },   // (Build 72) c0: the cell the chain starts on
  tick(r, t, L, d, hd) { if (!hd) return; const ca = r.ca % CELLS.length, cell = CELLS[ca], cb = CELLS[(ca + CELLS.length - 1) % CELLS.length];
    r.cur = cell[r.ci % cell.length]; r.cb = r.ca > (r.c0 || 0) ? cb[r.ci % cb.length] : -1; r.first = r.ci === 0 ? 1 : 0;
    if (++r.ci >= cell.length) { r.ci = 0; if (d && evenN(driftP(d) * cell.length / 4.5, r.rep++, .5) > 0) r.ca++ } },   // (Build 72) the next cell at LIFE's pace
  out(r, n, pos, P) { return {notes: [ladder(P, r.cur)], idx: r.cur, vel: r.first ? .95 : .8, second: r.cb >= 0 ? ladder(P, r.cb) : undefined} } };

/* LOOPS — Brian Eno's tape loops (Music for Airports): the five lowest notes in play each on their own loop (Build 67 audit: not every chord tone — a pool of more than five leaves its upper notes out); the lengths are primes, so they never fall into step
   (Max Cooper: prime loops "never meet"); DRIFT moves one loop to a neighbouring prime no other loop has */
const PRIMES = [5, 7, 11, 13, 17, 19, 23, 29];
MM.loops = {own: true, init(r, sd) { r.lens = [7, 11, 13, 17, 19].map((v, i) => [v, hashI(sd, 201 + i, 5)]).sort((x, y) => x[1] - y[1]).map(x => x[0]); r.ph = [0, 1, 2, 3, 4].map(i => Math.floor(hashI(sd, 301 + i, 5) * 17)); r.home = r.lens.slice() },
  tick(r, t, L, d) { if (t % L || !t || !d) return; for (let c = nChg(d, t, 53, L); c > 0; c--) { if (coin(t + c, 54) < homeChance(d) && homeBack(r.lens, r.home, t + c)) continue;
      const q = Math.floor(coin(t + c, 59) * 5), i = PRIMES.indexOf(r.lens[q]), dir = coin(t + c, 61) < .5 ? -1 : 1; for (let s = 1; s < PRIMES.length; s++) { const v = PRIMES[i + dir * s]; if (v === undefined) break; if (!r.lens.includes(v)) { r.lens[q] = v; break } } } },
  out(r, n, pos, P) { const out = []; for (let i = 0; i < Math.min(P.length, 5); i++) if ((n + r.ph[i]) % r.lens[i] === 0) out.push(P[i]); return out.length ? {notes: out, vel: .82} : null } };

/* CLIMB — the accumulator (Berlin school, the Metropolix ACCUM): each pass the figure starts a chord tone higher, then folds home (or, on some
   pattern numbers, climbs back down); DRIFT = how far it climbs (0 stays put) */
const CLIMB_FIG = [0, 1, 2, 1], CLIMB_FIGS = [CLIMB_FIG, [0, 2, 1, 2], [0, 1, 0, 2], [0, 2, 1, 0]];   // (Build 72) every figure begins on the note the pass climbs to
MM.climb = {init(r, sd) { Object.assign(r, {c: 0, dir: 1, pend: sd % 2 ? 0 : 1, cnt: 0, k: 0, f: (((sd - 1) >> 1) + sd - 1) % CLIMB_FIGS.length}) },   // (Build 72) f: which figure climbs, from the pattern number (1 as before; the old even numbers' climb is number 4) · pend: fold home, or climb back down, as before
  tick(r, t, L, d, hd) { if (t % L === 0) r.cnt = 0; r.k = r.cnt; if (hd) r.cnt++;   // (the figure steps on the notes the groove plays)
    if (t % L || !t) return; if (!d) { r.c = 0; return } if (r.pend) { r.c += r.dir; if (r.c >= d) { r.c = d; r.dir = -1 } else if (r.c <= 0) { r.c = 0; r.dir = 1 } } else r.c = (r.c + 1) % (d + 1) },
  out(r, n, pos, P) { const j = CLIMB_FIGS[r.f || 0][r.k % 4] + r.c; return {notes: [ladder(P, j)], idx: j, vel: r.k % 4 === 0 ? 1 : .78} } };

/* STAGES — after the Metropolix: eight stages, each one note that lasts 1–8 steps and fires its own way — HOLD (one long tied note), MULTI (every
   step, some as drum-rolls), SINGLE (once), REST — in an order (forward, pendulum, hopscotch, converge, odd/even, pedal). One pattern number in four
   plays 16 pulses straight through and locks to the bar; the others cycle in 13, 28 or 30 steps and drift against it (Build 67 audit: an order that plays a stage
   more than once makes a 16-pulse set longer than the bar). */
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
    if (r.ptr === 0 && t > 0 && d) for (let c = S.was ? nChgWas(d, t, 141) : evenN(driftP(d), (r.np = (r.np || 0) + 1) - 1, dPh(141)); c > 0; c--) { if (coin(t + c, 142) < homeChance(d) && homeBack(r.st, r.home, t + c)) continue;
      const live = S.was ? [] : r.st.map((x, i) => x.g === 3 ? -1 : i).filter(i => i >= 0), q = coin(t + c, 143), s = live.length ? live[Math.floor(coin(t + c, 144) * live.length)] : Math.floor(coin(t + c, 144) * 8), g = r.st[s];   // (Build 72) a stage that sounds: a change you can hear (was: any of the eight)
      if (q < .35 || (q < .7 && d < 2) || (q < .9 && d < 3)) g.deg = (S.was ? (v, x) => clamp(v + x, 0, 4) : bump)(g.deg, coin(t + c, 145) < .5 ? -1 : 1, 0, 4);
      else if (q < .55) { const nb = r.st[(s + 1) % 8]; if (g.p > 1 && nb.p < 8) { g.p--; nb.p++ } }
      else if (q < .7) { const sounding = r.st.filter(x => x.g !== 3).length; g.g = g.g === 2 ? [1, 0, 3][Math.floor(coin(t + c, 146) * 3)] : 2; if ((g.g === 3 && (s === 0 || sounding <= 5))) g.g = 2 }
      else if (q < .8 && S.was) g.rat = g.rat > 1 ? 1 : 2;   // (Build 73) was: 71 — unheard, but the way home counts it
      else if (q < .8) g.deg = bump(g.deg, coin(t + c, 147) < .5 ? -1 : 1, 0, 4);   // (Build 72: a roll toggled here; Build 71 took the rolls away, so it changed nothing you could hear)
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
  tick(r, t, L, d, hd) { const j = t % r.len; if (!hd || !slip(d, r.hn = (r.hn || 0) + 1, 121, Math.max(2, Math.round(r.len * .4)))) return;   /* (Build 72) only on a step that plays (hn: the steps heard) */ if (coin(t, 128) < homeChance(d) && (homeBack(r.X, r.home.X, t) || homeBack(r.T, r.home.T, t))) return;
    if (r.shuf) { const k = Math.floor(coin(t, 122) * r.len), a = r.X[j]; r.X[j] = r.X[k]; r.X[k] = a } else if (coin(t, 123) < .5) { const th = .5 + .4 * r.bias; r.T[j] = r.T[j] < th ? th + (1 - th) * coin(t, 124) : th * coin(t, 124) } else r.X[j] = [coin(t, 125), coin(t, 126), coin(t, 127)] },   // (Build 72) a hand chosen again is the other hand: a change you hear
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
    if (t % L === 0 && t && d) for (let c = nChg(d, t, 151, L); c > 0; c--) { if (coin(t + c, 152) < homeChance(d) && homeBack(r.t0, r.home, t + c)) continue;
      const q = coin(t + c, 153), live = r.t0.map((g, i) => g ? i : -1).filter(i => i > 0), every = live.filter(i => r.t0[i].c === 'ALL'), g = r.t0[live[Math.floor(coin(t + c, 154) * live.length)]];
      if (d < 3 && every.length) { const h = r.t0[every[Math.floor(coin(t + c, 154) * every.length)]]; h.dd = bump(h.dd, coin(t + c, 155) < .5 ? -1 : 1, -2, 2); continue }   // (Build 72) at DRIFT 1 and 2 a trig that plays every pass moves a note (a rare trig's new rule could go unheard for bars)
      if (q < .3 && g) { if (TRIG_FAM[g.c]) g.c = TRIG_FAM[g.c] } else if (q < .6 && g) g.dd = bump(g.dd, coin(t + c, 155) < .5 ? -1 : 1, -2, 2);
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
  tick(r, t, L, d) { if (t % L || !t || !d) return; for (let c = nChg(d, t, 71, L); c > 0; c--) { if (coin(t + c, 72) < homeChance(d) && homeBack(r.row, r.home, t + c)) continue; const s = r.row[1 + Math.floor(coin(t + c, 73) * 7)]; if (coin(t + c, 74) < .6) s[1] = s[1] ? 0 : 1; else s[0] = s[0] ? 0 : 1 } },
  out(r, n, pos, P, L, d) { const k = pos % 16, [tn, o] = r.row[(k >> 1) % 8], root = P[0], fifth = P.find(m => m - root === 7) ?? P[Math.min(2, P.length - 1)], m = bassFloor(fold((tn ? fifth : root) + 12 * o)), w = S.engine === 0 ? .2 : .35;
    return k % 2 === 0 ? {notes: [m], vel: (k >> 1) % 2 ? .86 : 1, tide: o ? .3 : -.2, pan: -w} : {notes: [m], vel: d >= 8 ? .5 + .15 * Math.sin(2 * Math.PI * n / 128) : .58, tide: -.8, pan: w} } };

/* TONNETZ — voice leading (neo-Riemannian): three fingers on the chord that slide to the NEAREST notes of the next chord, holding the notes the
   two chords share — a pianist's hand that never jumps. DRIFT moves one finger to a neighbouring chord tone (inside a 7th chord that is one triad
   turning into its neighbour); from DRIFT 6 a finger now and then crosses the octave. */
const TZ_FIGS = [[0, 1, 2, 1], [0, 2, 1, 2], [2, 1, 0, 1], [0, 1, 0, 2], [0, 1, 2, 1, 2, 1, 0, 1]];
const mid3 = P => { const i = S.engine === 0 ? 0 : Math.max(0, Math.floor((P.length - 3) / 2)), o = [P[i]]; for (let j = i + 1; j < P.length && o.length < 3; j++) if (P[j] - o[o.length - 1] >= 3) o.push(P[j]); while (o.length < 3) o.push(fold(o[o.length - 1] + 12)); return o };   // an open hand: no two fingers a step apart
const vLead = (v, P) => { const used = new Set(); return v.map(x => { const c = P.slice().sort((a, b) => Math.abs(a - x) - Math.abs(b - x) || a - b).find(m => !used.has(m)) ?? P.slice().sort((a, b) => Math.abs(a - x) - Math.abs(b - x) || a - b)[0] ?? x; used.add(c); return c }).sort((a, b) => a - b) };   // (Build 67 audit) a chord with fewer notes than fingers: the spare finger doubles the nearest chord tone (it used to stay on the old chord's note)
MM.tonnetz = {init(r, sd) { Object.assign(r, {fig: sd % 5, v: null, sig: '', cnt: 0, k: 0}) },
  tick(r, t, L, d, hd, P) { if (t % L === 0) r.cnt = 0; r.k = r.cnt; if (hd) r.cnt++;   // (the figure steps on the notes the groove plays, so every finger is heard on any groove)
    const sig = P.join(','); if (r.sig !== sig) { r.v = r.v && !(d === 0 && S.slot === 0) ? vLead(r.v, P) : mid3(P); r.sig = sig }
    if (t % L || !t || !d) return; for (let c = nChg(d, t, 161, L); c > 0; c--) { const h = mid3(P);
      if (coin(t + c, 162) < homeChance(d)) { const i = r.v.findIndex((x, i) => x !== h[i]); if (i >= 0) { r.v[i] = h[i]; r.v.sort((a, b) => a - b); continue } }
      if (d >= 6 && coin(t + c, 163) < .25) { const up = coin(t + c, 164) < .5, x = fold(up ? r.v[0] + 12 : r.v[2] - 12); if (x <= P[P.length - 1] + 12 && x >= P[0] - 12 && (S.engine !== 0 || x >= bassFl())) r.v[up ? 0 : 2] = x }   // (Build 67 audit) a finger crosses the octave only while it stays within an octave of the pool: the hand used to wander off, octave by octave   // (Build 77) and, on BASS, on or above its floor: it used to drop to D1 and C1 as soon as LIFE was on
      else { const i0 = Math.floor(coin(t + c, 165) * 3), s0 = coin(t + c, 166) < .5 ? -1 : 1;
        let moved = false; for (let g = 0; g < 6 && !moved; g++) { const i = (i0 + (g >> 1)) % 3, j = P.indexOf(r.v[i]) + (g & 1 ? -s0 : s0), m = P[j]; if (m !== undefined && !r.v.includes(m)) { const nv = r.v.slice(); nv[i] = m; if (Math.max(...nv) - Math.min(...nv) <= 19) { r.v = nv; moved = true } } }
        if (!moved) { const up = s0 > 0, x = fold(up ? r.v[0] + 12 : r.v[2] - 12); if (x <= P[P.length - 1] + 12 && x >= P[0] - 12 && !r.v.includes(x) && (S.engine !== 0 || x >= bassFl())) r.v[up ? 0 : 2] = x } }   // (with nowhere to slide — a three-note chord — a finger crosses the octave)   // (Build 72) a finger that cannot move lets the next one (it used to change nothing)
      r.v.sort((a, b) => a - b) } },
  out(r, n, pos, P, L, d) { if (!r.v) r.v = mid3(P); const f = TZ_FIGS[r.fig], m = r.v[f[r.k % f.length]]; return {notes: [m], vel: pos % 4 ? .8 : 1, second: pos === 0 && d >= 3 ? P[0] : undefined} } };

/* PERMUTE — after Caterina Barbieri's permutations of a few notes: five chord tones whose ORDER changes by plain hunt (change ringing: neighbours
   swap in pairs, so every change is small, and the order comes home after exactly ten changes — eight on the pattern numbers that ring four notes (Build 67 audit)), read through a fixed score of gates */
MM.permute = {own: true, init(r, sd) { const k = sd % 4 === 3 ? 4 : 5, G = k === 4 ? 16 : 24; Object.assign(r, {k, perm: [...Array(k).keys()], hunt: 0, reps: 0, g: Array.from({length: G}, (_, i) => i === 0 || hashI(sd, 400 + i, 5) < .68 ? 1 : 0), goff: 0}) },
  tick(r, t, L, d) { if (t % r.k === 0 && t > 0 && d && ++r.reps >= drN(d, r.k)) { r.reps = 0; for (let s = r.hunt; s + 1 < r.k; s += 2) { const x = r.perm[s]; r.perm[s] = r.perm[s + 1]; r.perm[s + 1] = x } r.hunt ^= 1;
    if (d >= 6 && coin(t, 41) < (d - 5) * .15) r.goff = (r.goff + 1) % r.g.length } },
  out(r, n, pos, P, L, d) { if (!r.g[(n + r.goff) % r.g.length]) return null; if (d >= 9 && n % [4, 3, 2, 1, 1, 2, 3, 4][Math.floor(n / 64) % 8]) return null;
    const i = n % r.k, j = r.perm[i], lo = lowOf(P, r.k); return {notes: [ladder(P, lo + j)], idx: lo + j, vel: i ? .8 : 1, tide: (j - (r.k - 1) / 2) * .25} } };

/* INFINITY — Per Nørgård's infinity series (0, 1, −1, 2, 1, 0, −2, 3 …): a tune built from itself, every fourth note singing the whole tune again
   a step lower down the scale of time. DRIFT walks on to the next bar of the series. */
const NOR = (() => { const a = new Int8Array(4096); for (let i = 1; i < 4096; i++) a[i] = i % 2 ? a[i >> 1] + 1 : -a[i >> 1]; return a })();
MM.infinity = {init(r, sd) { Object.assign(r, {m: [0, 1, 5, 10, 17, 21][sd % 6], st: sd % 7 === 6 ? 2 : 1}) },
  tick(r, t, L, d) { if (t % L || !t || !d) return; r.m = (r.m + nChg(d, t, 17, L)) % 120 },
  out(r, n, pos, P, L) { const Lp = L <= 8 ? 8 : L <= 16 ? 16 : 32; let v = NOR[((r.m * Lp + pos) * r.st) % 4096]; if (S.engine !== 1) v = Math.sign(v) * Math.min(Math.abs(v), 3);
    return {notes: [at(P, Math.floor((P.length - 1) / 2) + v)], vel: pos % 2 ? .78 : .95} } };

/* GRID — after Make Noise's René: sixteen notes on a 4 × 4 map, walked by two clocks, one across and one down (every step across, every 3rd, 4th, 5th or 7th
   down by the pattern number — Build 67 audit; with every 5th: a walk 20 steps long from 16 notes). Two doors are shut: the walker skips them, or (on some pattern numbers) rests there. */
const CNT = [t => t % 4, t => 3 - t % 4, t => [0, 1, 2, 3, 2, 1][t % 6]];
MM.grid = {own: true,
  init(r, sd) { const sp = 1 + (sd % 2), cells = []; for (let y = 0; y < 4; y++) { const b = [0, 2, 1, 3][y] + Math.floor(hashI(sd, 500 + y, 5) * 2); for (let x = 0; x < 4; x++) cells.push(clamp(b + x * sp, 0, 8)) }
    const acc = Array(16).fill(1); for (let c = 0; c < 2; c++) acc[1 + Math.floor(hashI(sd, 510 + c, 5) * 15)] = 0;
    Object.assign(r, {cells, acc, home: {cells: cells.slice(), acc: acc.slice()}, ye: [5, 3, 7, 4][(sd >> 1) % 4], xm: 0, ym: 0, seek: sd % 3 ? 1 : 0, tx: -1, ty: -1, cur: 0}) },
  tick(r, t, L, d) { if (t % L === 0 && t && d) for (let c = nChg(d, t, 171, L); c > 0; c--) { if (coin(t + c, 172) < homeChance(d) && (homeBack(r.cells, r.home.cells, t + c) || homeBack(r.acc, r.home.acc, t + c))) continue;
      const vis = [...Array(16).keys()].filter(k => (r.vm || 0xFFFF) >> k & 1), q = coin(t + c, 173), i = vis[Math.floor(coin(t + c, 174) * vis.length)];   // (Build 72) a cell the last pass walked through: a change you hear
      if (q < .4 || d < 3) r.cells[i] = bump(r.cells[i], coin(t + c, 175) < .5 ? -1 : 1, 0, 8);   // (Build 72) below 3 every change moves a cell (45 in 100 changed nothing at DRIFT 1)
      else if (q < .55) { const j = i % 4 < 3 ? i + 1 : i - 1, x = r.cells[i]; r.cells[i] = r.cells[j]; r.cells[j] = x }
      else if (q < .7 && d >= 3 && i) { if (!r.acc[i] || r.acc.filter(Boolean).length > 11) r.acc[i] ^= 1 }
      else if (q < .85 && d >= 5) r.ye = [3, 4, 5, 7][([3, 4, 5, 7].indexOf(r.ye) + (coin(t + c, 176) < .5 ? 3 : 1)) % 4];
      else if (q < .9 && d >= 5) r.seek ^= 1;
      else if (d >= 7) { r.xm = Math.floor(coin(t + c, 177) * 3); r.ym = Math.floor(coin(t + c, 178) * 3) } }
    r.tx++; if (t % r.ye === 0) r.ty++; let loc = CNT[r.xm](r.tx) + 4 * CNT[r.ym](Math.max(0, r.ty));   // (Build 67 audit) a machine started mid-bar has not ticked its down-clock yet: it reads the first row (it read no row at all, and the search below never ended)
    if (!r.acc[loc]) { if (r.seek) { for (let g = 0; g < 16 && !r.acc[loc]; g++) loc = (loc + 1) % 16; if (!r.acc[loc]) loc = -1 } else loc = -1 } r.cur = loc;
    if (t % L === 0) r.vm = 0; if (loc >= 0) r.vm = (r.vm || 0) | 1 << loc },   // (Build 72) vm: the cells this pass has walked through   // (the search for an open door is bounded)
  out(r, n, pos, P) { if (r.cur < 0) return null; return {notes: [at(P, lowOf(P, 9) + r.cells[r.cur])], vel: n % r.ye === 0 ? .95 : .72, tide: ((r.cur >> 2) / 3 - .5) * 1.6} } };

/* FUGUE — after Fugue Machine: one short subject, read by two players at once — one at full speed, one at half speed, upside down and a step
   higher (augmentation and inversion, the old counterpoint tricks); from DRIFT 8 a third player runs backwards at double speed. DRIFT changes the
   second player: where it starts, upside down or not, how high, which way, how fast. */
const FUGUE_SUBS = [[0, 2, 1, 3, 2, 4, 3, 1], [0, 1, 2, 4, 3, 2, 1, 2], [0, 2, 4, 3, 1, 2, 0, 1], [0, 3, 2, 1, 2, 4, 3, 2]];
MM.fugue = {own: true, init(r, sd) { Object.assign(r, {S: FUGUE_SUBS[sd % 4], B: {sp: .5, sty: 0, st: 0, inv: 1, tr: 2}}); r.home = deep(r.B) },
  tick(r, t, L, d) { if (t % L || !t || !d) return; for (let c = nChg(d, t, 81, L); c > 0; c--) { const B = r.B;
      if (coin(t + c, 82) < homeChance(d)) { const ks = Object.keys(B).filter(k => B[k] !== r.home[k]); if (ks.length) { const k = ks[Math.floor(coin(t + c, 83) * ks.length)]; B[k] = r.home[k]; continue } }
      const q = Math.floor(coin(t + c, 84) * 5); if (q === 0) B.st = (B.st + (coin(t + c, 85) < .5 ? 7 : 1)) % 8; else if (q === 1) B.inv ^= 1; else if (q === 2) B.tr = clamp(B.tr + (coin(t + c, 86) < .5 ? -1 : 1), -2, 4); else if (q === 3) B.sty = (B.sty + 1) % 3; else B.sp = [.5, 1, 1.5, 2][Math.floor(coin(t + c, 87) * 4)] } },
  out(r, n, pos, P, L, d) { const base = lowOf(P, 6), hd = h => { const a = Math.floor(n * h.sp); if (n > 0 && a === Math.floor((n - 1) * h.sp)) return null; const k = a + h.st, i = h.sty === 0 ? k % 8 : h.sty === 1 ? 7 - k % 8 : [0, 1, 2, 3, 4, 5, 6, 7, 6, 5, 4, 3, 2, 1][k % 14]; return at(P, base + (h.inv ? -r.S[i] : r.S[i]) + h.tr) };
    const a = hd({sp: 1, sty: 0, st: 0, inv: 0, tr: 0}), b = hd(r.B), c = d >= 8 ? hd({sp: 2, sty: 1, st: 3, inv: 0, tr: 4}) : null;
    return {notes: c !== null && c !== a ? [a, c] : [a], vel: n % 4 ? .82 : 1, second: b !== null && b !== a ? b : undefined} } };

/* BOUNCE — a bouncing ball (the OP-1's Tombola, Bitwig's Dribble): dropped from 8 steps it lands on 0, 8, 12, 14, 15 — closer together and softer
   each time, stepping down the chord; odd pattern numbers add a second ball rising from below. DRIFT changes one ball's height, bounce, drop or note. */
const bounceHits = (b, L) => { const h = {}; let t = b.drop, g = b.G, k = 0; while (t < L && k < 12) { if (h[t] === undefined) h[t] = k; k++; if (g < .75) break; t += Math.max(1, Math.round(g)); g *= b.e } return h };
MM.bounce = {own: true, init(r, sd) { r.A = {drop: 0, G: 8, e: .5, j: 0}; r.B = sd % 2 ? {drop: 8, G: 6, e: .618, j: 0} : null; r.home = deep([r.A, r.B]) },
  tick(r, t, L, d) { if (t % L || !t || !d) return; for (let c = nChg(d, t, 181, L); c > 0; c--) { const balls = r.B ? [r.A, r.B] : [r.A], bi = Math.floor(coin(t + c, 182) * balls.length), b = balls[bi], h = r.home[bi];
      if (coin(t + c, 183) < homeChance(d)) { const ks = Object.keys(b).filter(k => b[k] !== h[k]); if (ks.length) { b[ks[0]] = h[ks[0]]; continue } }
      const q = Math.floor(coin(t + c, 184) * 4), s0 = coin(t + c, 185) < .5 ? -1 : 1;
      const hit0 = JSON.stringify(bounceHits(b, L)) + b.j; for (let g = 0; g < 8; g++) { const qq = (q + (g >> 1)) % 4, s = g & 1 ? -s0 : s0, keep = JSON.stringify(b);
        if (qq === 0) b.G = clamp(b.G + s, 3, L - 1); else if (qq === 1) b.e = clamp(Math.round((b.e + .05 * s) * 100) / 100, .4, .85); else if (qq === 2) b.drop = clamp(b.drop + s, 0, L >> 1); else b.j = clamp(b.j + s, -3, 3);
        if (S.was || JSON.stringify(bounceHits(b, L)) + b.j !== hit0) break; Object.assign(b, JSON.parse(keep)) } } },   // (Build 72) a change that would move no bounce (a limit, a rounding) tries the next one: DRIFT 1 used to go unheard for 18 bars
  out(r, n, pos, P, L) { const ka = bounceHits(r.A, L)[pos], kb = r.B ? bounceHits(r.B, L)[pos] : undefined, lo = lowOf(P, 5), na = k => at(P, P.length - 1 + r.A.j - k), nb = k => at(P, lo + 2 + r.B.j + k);
    if (ka !== undefined) return {notes: [na(ka)], vel: Math.max(.35, Math.pow(r.A.e, ka)), tide: 1.2 * Math.pow(r.A.e, ka) - .3, second: kb !== undefined ? nb(kb) : undefined};
    return kb !== undefined ? {notes: [nb(kb)], vel: Math.max(.35, Math.pow(r.B.e, kb)) * .9} : null } };

/* INTERLOCK — Tangerine Dream's "one sequencer for four bars, another for eight": two DIFFERENT figures of different lengths (16 against 12, 20,
   24 or 32 steps) — taking turns (HOCKET), answering bar by bar (ANSWER) or stacked; they meet again only after the two lengths line up */
MM.interlock = {own: true,
  init(r, sd) { const bl = [12, 20, 24, 32][sd % 4], ka = 5 + Math.floor(hashI(sd, 600, 5) * 4), kb = Math.max(3, Math.round(bl * .45));
    Object.assign(r, {bl, ma: evenHits(16, ka, 0), mb: evenHits(bl, kb, Math.floor(hashI(sd, 601, 5) * bl)), na: Array.from({length: 16}, (_, i) => Math.floor(hashI(sd, 610 + i, 5) * 3)), nb: Array.from({length: bl}, (_, i) => Math.floor(hashI(sd, 650 + i, 5) * 3)), mode: Math.floor(sd / 4) % 3, boff: 0}); r.home = r.nb.slice() },
  tick(r, t, L, d) { if (t % 16 || !t || !d) return; for (let c = nChg(d, t, 91, 16); c > 0; c--) { if (coin(t + c, 92) < homeChance(d)) { if (r.boff) { r.boff = 0; continue } if (homeBack(r.nb, r.home, t + c)) continue }
      if (coin(t + c, 93) < .6) r.boff = (r.boff + 1) % r.bl; else { const hs = r.mb.map((h, i) => h ? i : -1).filter(i => i >= 0), k = hs.length ? hs[Math.floor(coin(t + c, 94) * hs.length)] : Math.floor(coin(t + c, 94) * r.bl); r.nb[k] = (r.nb[k] + 1 + Math.floor(coin(t + c, 95) * 2)) % 3 } } },   // (Build 72) a note the second figure plays, and another one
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
  tick(r, t, L, d) { r.pat = rotl16(r.pat); if (t % 16 || !t || !d) return; for (let c = nChg(d, t, 101, 16); c > 0; c--) { if (coin(t + c, 102) < homeChance(d) && (homeBack(r.pa, r.home.pa, t + c) || homeBack(r.pb, r.home.pb, t + c))) continue;
      if (coin(t + c, 103) < .55) { const ar = coin(t + c, 104) < .6 ? r.pa : r.pb, j = Math.floor(coin(t + c, 105) * 8); ar[j] = clamp(ar[j] + (coin(t + c, 106) < .5 ? -1 : 1), 0, 4) }
      else { const np = r.pat ^ (1 << Math.floor(coin(t + c, 107) * 16)), k = popc(np); if (k >= 1 && k <= 5) r.pat = np } } },
  out(r, n, pos, P) { const A = [], B = []; for (let i = 0; i < 16; i++) if ((r.pat >> i) & 1) (i < 8 ? A : B).push(i); if (!A.length) return null;
    const a = A.reduce((s, i) => s + r.pa[i], 0), b = B.reduce((s, j) => s + r.pb[j - 8], 0), base = lowOf(P, 5);
    return {notes: [ladder(P, base + a)], vel: A.includes(0) ? 1 : .8, second: B.length ? ladder(P, base + a + b) : undefined} } };

/* RULE — a row of lights that switches itself by one simple rule (Wolfram's elementary cellular automata: rule 110 on every tenth pattern number (Build 67 audit: 10, 20 … — number 1 is rule 30 — read with the bar's first step as the right-hand light, the mirror image of the textbook picture), which wanders a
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
    const ek = r.ne || 0; r.ne = ek + 1;   // (Build 72) the roads walked: DRIFT takes another one at its even pace
    if (d > 0 && evenN(driftP(d) / 12, ek, dPh(107)) > 0) { const nb = OCTA_E.filter(([a, b]) => a === here || b === here).map(([a, b]) => a === here ? b : a), alt = nb[Math.floor(coin(t, 108) * nb.length)], occ = []; R.forEach((v, i) => { if (v === alt) occ.push(i) }); if (occ.length) ni = occ[Math.floor(coin(t, 109) * occ.length)] }
    const nx = R[ni], ei = OCTA_E.findIndex(([a, b]) => (a === here && b === nx) || (b === here && a === nx)), len = r.dur[ei] || 2;
    r.cur = here; r.len = len; r.first = r.ri % 12 === 0 ? 1 : 0; r.until = t + len; r.ri = ni },
  out(r, n, pos, P) { if (r.cur < 0) return null; return {notes: [ladder(P, lowOf(P, 6) + r.cur)], vel: r.first ? 1 : .8, gate: r.len} } };

/* TANGLE — after Rob Hordijk's Rungler (the Benjolin): a short loop of bits fed by a wobbling clock that the loop itself bends — it settles into a
   little pattern, gets pushed out, and searches for the next one. Three bits make the note (the lowest level rests) and the filter talks with it.
   LOCKED it only recirculates; from DRIFT 9 it is all new data, pure chaos. */
/* (Build 78) TANGLE AS BUILD 74 PLAYED IT, for the older-build notice alone (cxSettle): every hit that met the resting level rested, at any COMPLEXITY. A save kept then on
   TANGLE above 1 is played both ways in a dry run of 64 bars (simNotes: no sound, nothing left changed), and where the notes differ it no longer sounds as it did */
let tan74 = false;
function tanMoved(bars) { const n = bars || 64, now = JSON.stringify(simNotes(n).notes); tan74 = true; try { return JSON.stringify(simNotes(n).notes) !== now } finally { tan74 = false } }
A.tanMoved = tanMoved;   // (for the tests)
MM.tangle = {init(r, sd, L) { const len = L >= 16 ? 8 : Math.max(4, Math.min(L, 16)), mask = (1 << len) - 1; let reg = 0; for (let k = 0; k < 200; k++) { reg = Math.floor(hashI(sd, 1100 + k, 5) * 65536) & mask; const b = popc(reg); if (b > 1 && b < len - 1) break }
    let f = .17 + hashI(sd, 1150, 5) * .66; for (const bad of [1 / 4, 1 / 3, 1 / 2, 2 / 3, 3 / 4]) if (Math.abs(f - bad) < .03) f += .06;
    Object.assign(r, {reg, len, ph: hashI(sd, 1151, 5), f, duo: sd % 2}) },
  tick(r, t, L, d, hd) { const len = r.len, D = ((r.reg >> (len - 3)) & 7) / 7; r.ph = (r.ph + r.f * (1 + .35 * (D - .5))) % 1; const data = r.ph < .5 ? 1 : 0, last = (r.reg >> (len - 1)) & 1, rg = d >= 9 || slip(d, t, 4, len);
    r.reg = ((r.reg << 1) | (rg ? data ^ last : last)) & ((1 << len) - 1);
    /* (Build 67 audit) NEVER A SILENT LOOP: on a sparse groove every hit can meet the resting level, pass after pass. When a whole pass has gone by with nothing heard,
       a hit that would rest plays the lowest note instead (a loop that sounds at least once a pass is untouched) */
    { const D1 = (r.reg >> (len - 3)) & 7, z = r.z || 0; r.wake = hd && !D1 && z >= L - 1 ? 1 : 0; r.z = hd && (D1 || r.wake) ? 0 : z + 1 } },
  /* (Build 75, Zac 12-24: "complexity changes ... should all work under any condition") COMPLEXITY reaches the resting level too: at 1 it is TANGLE as it was, every rest
     its own. Every hit a level adds to the groove's PULSE sounds: where it meets the resting level it plays the loop's lowest note, softly; and the PULSE's own
     hits that meet it come in one by one as the level climbs (each at a fixed point on its own die, so a level only ever adds to the one below) until at 8 every
     hit the groove asks for sounds. The groove's new hits used to land on its rests: a step up could change nothing */
  out(r, n, pos, P, L) { const len = r.len, D = (r.reg >> (len - 3)) & 7, span = Math.min(6, P.length), lo = lowOf(P, span);
    if (!D && !r.wake) { const ln1 = R.lanesFor(S.pattern, 1, S.poly).lanes[0], base = !!ln1.hits[pos % ln1.n]; return S.cx > 1 && !tan74 && (!base || hashU(n * 3 + 17 + S.machSeed) < (S.cx - 1) / 7) ? {notes: [P[lo]], idx: lo, vel: .5, tide: -1} : null }
    const i = lo + Math.floor(D * span / 8);
    return {notes: [P[i]], idx: i, vel: .72 + .28 * ((r.reg >> 1) & 1), tide: (D / 7 - .5) * 2, second: r.duo ? P[lo + Math.floor((r.reg & 7) * span / 8)] : undefined} } };

/* TUNE (Build 72, Zac 12-21: singable phrases that come round every four bars, with a little variation) — the phrases are written by hand, not dealt by dice, and
   every one is our own. VARIATION picks the phrase. A phrase is four bars; a note is place.degree.length in sixteenths.
   BASS_TUNES count from the ROOT OF THE CHORD (1 root · 3 · 5 · 7 · 8 the octave · -5 the fifth below): the line moves with every chord.
   TUNES count along the KEY'S SCALE (1 the keynote · 8 its octave) and each note lands on the nearest note of the chord sounding: the melody keeps its shape
   while the harmony moves under it, and is never a wrong note. LIFE moves one note of a bar to its neighbour; the bar after, it is home. */
const BASS_TUNES = [
  '0.1.5 6.5.2 8.8.4 12.7.4|0.1.5 6.5.2 8.7.8|0.1.5 6.5.2 8.8.4 12.7.4|0.1.5 6.3.2 8.5.4 12.-5.4',
  '2.1.2 6.1.2 10.5.3 14.1.2|2.1.2 6.1.2 10.7.3 14.5.2|2.1.2 6.1.2 10.5.3 14.1.2|2.1.2 6.5.2 10.8.5',
  '0.1.10 12.5.4|0.1.10 12.7.4|0.1.10 12.5.4|0.1.6 8.8.4 12.5.4',
  '0.1.2 3.1.2 6.5.3 10.8.2|0.8.2 3.7.2 6.5.6|0.1.2 3.1.2 6.5.3 10.8.2|0.7.2 3.5.2 6.1.6',
  '0.1.6 6.5.6 12.8.4|0.7.6 6.5.10|0.1.6 6.5.6 12.8.4|0.7.6 6.3.6 12.5.4',
  '0.1.4 6.1.2 8.5.6|0.1.4 6.1.2 8.7.4 12.5.4|0.1.4 6.1.2 8.5.6|0.1.4 6.5.2 8.8.4 12.7.2 14.5.2',
  '0.1.2 4.8.2 8.1.2 10.5.2 12.7.4|0.1.2 4.8.2 8.1.2 10.5.6|0.1.2 4.8.2 8.1.2 10.5.2 12.7.4|0.1.2 4.8.2 8.7.2 10.5.2 12.3.4',
  '0.1.16|0.5.16|0.1.16|0.1.8 8.-5.8',
  '0.1.3 4.8.2 7.7.3 12.5.3|0.1.3 4.8.2 7.5.6|0.1.3 4.8.2 7.7.3 12.5.3|0.1.3 4.5.2 7.3.3 12.-5.3',
  '0.1.6 6.8.2 8.1.6|0.1.6 6.7.2 8.5.6|0.1.6 6.8.2 8.1.6|0.1.4 4.5.4 8.7.4 12.8.4',
  '0.1.2 2.1.2 6.5.2 8.8.2 10.5.2 14.7.2|0.1.2 2.1.2 6.5.2 8.8.6|0.1.2 2.1.2 6.5.2 8.8.2 10.5.2 14.7.2|0.1.2 2.1.2 6.7.2 8.5.2 10.3.4',
  '0.1.8 8.5.6 14.7.2|0.1.8 8.8.8|0.1.8 8.5.6 14.7.2|0.1.8 8.3.4 12.5.4',
  '0.1.2 3.1.1 6.8.2 10.7.2 12.5.3|0.1.2 3.1.1 6.8.6|0.1.2 3.1.1 6.8.2 10.7.2 12.5.3|0.1.2 3.1.1 6.5.2 8.7.2 10.8.4',
  '0.1.4 6.7.2 8.8.6|0.1.4 6.7.2 8.5.8|0.1.4 6.7.2 8.8.6|0.1.4 6.5.2 8.3.4 12.1.4',
  '0.1.6 8.5.3 12.7.4|0.8.8 10.7.2 12.5.4|0.1.6 8.5.3 12.7.4|0.8.4 4.7.4 8.5.8',
  '0.1.12 12.-5.4|0.1.8 8.7.8|0.1.12 12.-5.4|0.1.8 8.5.4 12.7.4',
  '0.1.2 4.1.2 6.5.2 8.1.2 12.8.2|0.1.2 4.1.2 6.7.2 8.5.4|0.1.2 4.1.2 6.5.2 8.1.2 12.8.2|0.1.2 4.1.2 6.7.2 8.8.2 12.5.4',
  '0.1.4 6.1.2 10.3.2 12.5.4|0.1.4 6.5.2 10.8.6|0.1.4 6.1.2 10.3.2 12.5.4|0.8.4 6.7.2 8.5.4 12.3.4',
  '0.1.8 12.8.2 14.7.2|0.5.8 12.5.2 14.7.2|0.1.8 12.8.2 14.7.2|0.5.4 4.3.4 8.1.8',
  '0.1.2 2.5.2 4.8.2 6.5.2 8.10.2 10.5.2 12.8.2 14.5.2|0.1.2 2.5.2 4.8.2 6.5.2 8.10.4 12.8.4|0.1.2 2.5.2 4.8.2 6.5.2 8.10.2 10.5.2 12.8.2 14.5.2|0.1.2 2.5.2 4.8.2 6.5.2 8.3.4 12.5.4',
  '0.1.4 4.3.4 8.5.4 12.7.4|0.8.4 4.7.4 8.5.8|0.1.4 4.3.4 8.5.4 12.7.4|0.8.4 4.5.4 8.3.4 12.-5.4',
  '0.1.3 6.5.2 8.5.2 12.1.3|0.1.3 6.5.2 8.8.6|0.1.3 6.5.2 8.5.2 12.1.3|0.1.3 6.7.2 8.5.2 12.3.3',
  '0.1.3 4.1.3 10.5.2 12.8.3|0.1.3 4.1.3 10.7.2 12.5.3|0.1.3 4.1.3 10.5.2 12.8.3|0.1.3 4.5.3 8.7.3 12.8.3',
  '4.1.3 8.1.4 14.5.2|4.7.3 8.5.6|4.1.3 8.1.4 14.5.2|4.7.3 8.5.2 10.3.2 12.1.4',
  '0.1.3 3.1.1 4.5.2 6.8.4 12.5.2 14.3.2|0.1.3 3.1.1 4.5.2 6.8.6|0.1.3 3.1.1 4.5.2 6.8.4 12.5.2 14.3.2|0.1.3 3.1.1 4.3.2 6.5.4 12.-5.4',
  '0.1.2 3.8.2 6.5.2 8.1.2 11.3.2 14.5.2|0.1.2 3.8.2 6.5.2 8.3.6|0.1.2 3.8.2 6.5.2 8.1.2 11.3.2 14.5.2|0.1.2 3.8.2 6.10.2 8.8.2 11.5.2 14.3.2',
  '0.1.4 6.3.2 8.5.3 12.1.4|0.1.4 6.3.2 8.5.2 10.8.5|0.1.4 6.3.2 8.5.3 12.1.4|0.5.4 6.3.2 8.-5.3 12.1.4',
  '0.1.10 10.5.6|0.3.8 8.5.8|0.1.10 10.8.6|0.5.8 8.1.8',
  '0.1.2 3.1.1 4.8.2 7.5.1 8.1.2 11.3.1 12.5.3|0.1.2 3.1.1 4.8.2 7.10.1 8.8.5|0.1.2 3.1.1 4.8.2 7.5.1 8.1.2 11.3.1 12.5.3|0.1.2 3.1.1 4.8.2 8.5.2 10.3.2 12.1.4'];
const TUNES = [
  '0.5.2 3.6.2 6.8.4 12.6.3|0.5.2 3.6.2 6.5.7|0.5.2 3.6.2 6.8.4 12.9.3|0.8.2 3.6.2 6.5.3 10.3.5',
  '0.5.10 12.6.4|0.8.12|0.5.10 12.6.4|0.3.8 8.2.8',
  '0.8.3 4.8.2 7.6.2 10.5.4|0.8.3 4.8.2 7.10.7|0.8.3 4.8.2 7.6.2 10.5.4|0.6.3 4.5.2 7.3.7',
  '0.3.4 4.5.4 8.8.6 14.7.2|0.6.4 4.5.8|0.3.4 4.5.4 8.8.6 14.9.2|0.10.4 4.8.10',
  '0.1.2 3.1.2 6.3.2 8.5.6|0.4.2 3.4.2 6.3.2 8.1.6|0.1.2 3.1.2 6.3.2 8.5.6|0.6.2 3.5.2 6.3.2 8.1.8',
  '0.5.3 4.3.2 6.5.2 8.6.6|0.5.3 4.3.2 6.2.2 8.1.6|0.5.3 4.3.2 6.5.2 8.8.6|0.6.3 4.5.2 6.3.2 8.1.8',
  '0.1.4 4.5.4 8.8.8|0.7.4 4.5.4 8.4.8|0.1.4 4.5.4 8.8.4 12.10.4|0.9.4 4.8.4 8.5.8',
  '0.5.2 2.3.2 4.1.2 6.3.2 8.5.4 12.8.4|0.6.2 2.5.2 4.3.2 6.5.2 8.2.8|0.5.2 2.3.2 4.1.2 6.3.2 8.5.4 12.8.4|0.7.2 2.5.2 4.4.2 6.2.2 8.1.8',
  '0.5.6 6.6.2 8.8.8|0.7.6 6.5.2 8.3.8|0.5.6 6.6.2 8.10.8|0.9.4 4.7.4 8.8.8',
  '0.8.2 4.5.2 8.6.2 12.3.2|0.5.2 4.3.2 8.1.6|0.8.2 4.5.2 8.6.2 12.10.2|0.9.2 4.7.2 8.8.6',
  '0.1.2 3.3.2 6.5.4 12.5.2 14.6.2|0.5.2 3.3.2 6.1.8|0.1.2 3.3.2 6.5.4 12.5.2 14.6.2|0.8.2 3.6.2 6.5.8',
  '0.8.2 3.8.2 6.10.4 12.8.3|0.8.2 3.8.2 6.7.8|0.8.2 3.8.2 6.10.4 12.8.3|0.6.2 3.6.2 6.5.8',
  '0.1.2 3.5.2 6.3.2 10.5.2 12.1.3|0.1.2 3.5.2 6.6.2 10.5.5|0.1.2 3.5.2 6.3.2 10.5.2 12.1.3|0.8.2 3.6.2 6.5.2 10.3.5',
  '0.10.4 4.8.4 8.6.4 12.5.4|0.6.4 4.5.4 8.3.8|0.10.4 4.8.4 8.6.4 12.5.4|0.3.4 4.5.4 8.8.8',
  '0.1.4 4.2.4 8.3.4 12.5.4|0.3.4 4.2.4 8.1.8|0.1.4 4.2.4 8.3.4 12.8.4|0.7.4 4.5.4 8.6.8',
  '0.3.6 6.5.2 8.8.6 14.6.2|0.5.8 8.3.6|0.3.6 6.5.2 8.8.6 14.9.2|0.10.8 8.8.8',
  '0.1.3 4.3.2 6.4.2 8.5.6 14.4.2|0.3.3 4.1.2 6.3.8|0.1.3 4.3.2 6.4.2 8.5.6 14.7.2|0.8.3 4.7.2 6.5.8',
  '0.5.4 6.8.2 8.9.6|0.8.4 6.5.2 8.6.8|0.5.4 6.8.2 8.10.6|0.9.4 6.8.2 8.5.8',
  '0.8.4 4.5.2 6.6.2 8.5.8|0.4.4 4.3.2 6.4.2 8.5.8|0.8.4 4.5.2 6.6.2 8.10.8|0.9.4 4.8.2 6.7.2 8.8.8',
  '0.5.2 3.5.2 6.8.4 10.6.2 12.5.4|0.3.2 3.3.2 6.5.10|0.5.2 3.5.2 6.8.4 10.6.2 12.5.4|0.3.2 3.2.2 6.1.10',
  '0.1.6 8.4.6|0.5.6 8.8.8|0.1.6 8.4.6|0.7.6 8.5.8',
  '0.8.6 6.7.2 8.8.8|0.5.6 6.6.2 8.5.8|0.8.6 6.7.2 8.8.8|0.6.4 4.5.4 8.3.8',
  '0.5.2 3.8.2 6.5.2 8.6.2 11.8.2 14.6.2|0.5.2 3.8.2 6.5.2 8.3.6|0.5.2 3.8.2 6.5.2 8.6.2 11.8.2 14.6.2|0.7.2 3.8.2 6.9.2 8.8.6',
  '0.8.4 4.5.4 8.3.8|0.8.4 4.6.4 8.4.8|0.8.4 4.5.4 8.3.8|0.2.4 4.5.4 8.8.8',
  '0.3.2 3.5.2 6.6.6|0.8.2 3.6.2 6.5.8|0.3.2 3.5.2 6.6.6|0.5.2 3.3.2 6.1.8',
  '0.5.8 8.8.8|0.10.8 8.9.4 12.8.4|0.5.8 8.8.8|0.6.8 8.5.8',
  '0.3.4 4.8.4 8.7.8|0.5.4 4.6.4 8.3.8|0.3.4 4.8.4 8.10.8|0.9.4 4.7.4 8.8.8',
  '0.1.3 4.3.2 6.5.2 8.8.6 14.5.2|0.3.3 4.5.2 6.1.8|0.1.3 4.3.2 6.5.2 8.8.6 14.10.2|0.8.3 4.5.2 6.3.2 8.1.8',
  '0.10.4 4.8.4 8.5.4 12.3.4|0.5.4 4.3.4 8.1.8|0.10.4 4.8.4 8.5.4 12.3.4|0.3.4 4.5.4 8.8.8',
  '0.5.6 6.8.2 8.10.8|0.8.4 4.5.4 8.3.8|0.5.6 6.8.2 8.12.8|0.10.4 4.8.4 8.5.8',
  '0.8.2 2.5.2 4.10.4 8.8.2 10.5.2 12.3.4|0.8.2 2.5.2 4.10.4 8.12.6|0.8.2 2.5.2 4.10.4 8.8.2 10.5.2 12.3.4|0.5.2 2.3.2 4.5.4 8.8.8',
  '0.1.2 3.3.1 4.5.2 8.5.2 11.3.1 12.1.3|0.1.2 3.3.1 4.5.2 8.8.5|0.1.2 3.3.1 4.5.2 8.5.2 11.3.1 12.1.3|0.8.2 3.5.1 4.3.2 8.1.5',
  '0.5.4 6.3.2 8.1.6|0.5.4 6.3.2 8.8.6|0.5.4 6.3.2 8.1.6|0.3.4 6.5.2 8.3.2 10.1.6',
  /* 34–42: for the slow beds, at HALF: one or two long notes a bar, a lone note struck twice so the bed never thins out between notes, a whole phrase in about half a minute; each says its line, answers it, says it again and ends it another way */
  '0.5.8 8.8.8|0.10.8 8.10.8|0.5.8 8.8.8|0.3.8 8.3.8',
  '0.8.8 8.8.8|8.5.8|0.10.8 8.10.8|8.5.4 12.3.4',
  '0.3.8 8.5.8|8.8.8|0.3.8 8.5.8|8.10.8',
  '0.10.8 8.8.8|0.5.8 8.5.8|0.10.8 8.8.8|0.3.8 8.3.8',
  '0.5.8 8.5.8|8.8.8|0.5.8 8.5.8|8.3.8',
  '0.1.8 8.5.8|0.8.8 8.8.8|0.1.8 8.5.8|0.10.8 8.8.8',
  '0.8.6 6.10.2 8.8.8|0.5.8 8.5.8|0.8.6 6.10.2 8.8.8|0.7.8 8.5.8',
  '0.5.4 4.8.4 8.10.8|0.8.8 8.8.8|0.5.4 4.8.4 8.12.8|0.10.8 8.8.8',
  '0.12.8 8.12.8|0.10.8 8.8.8|0.12.8 8.12.8|0.8.8 8.5.8'];
/* (Build 73, Zac 12-22: "if this thing's playing like a bass line, it needs to make sense") THE WRITTEN LINES: one for each sound, in its place among the
   33 — VARIATION goes on from the phrases above into them. place.degree.length, sometimes a loudness (6 = quiet): the degrees are the key's scale counted
   from the chord's root (a BASS from the chord it is on, a melody from the first chord, and it stays in its key while the harmony moves), 8 is the
   octave, -7 -6 -5 the notes just under the root, # and b a half step. After a colon, for a sampled sound: the piece of the recording this note plays
   (7 the eighth piece, 7r backwards, 7/3 begun three tenths in, 7+ 7- an octave up or down). So a line may walk between the chord's notes. Four bars: say it, answer it, say it
   again, turn round. */
const LINES = [
  [   // BASS
  '0.1.2 2.1.2 4.1.2 6.3.2 8.4.4 12.3.2 14.1.2|0.1.2 2.1.2 4.1.2 6.3.2 8.5.6 14.4.2|0.1.2 2.1.2 4.1.2 6.3.2 8.4.4 12.3.2 14.1.2|0.1.2 2.1.2 4.1.2 6.-7.2 8.-5.4 12.-7.4',
  '0.1.2 2.1.2 4.8.2 6.1.2 8.7.2 10.1.2 12.5.2 14.7.2|0.1.2 2.1.2 4.8.2 6.1.2 8.7.2 10.1.2 12.5.2 14.4.2|0.1.2 2.1.2 4.8.2 6.1.2 8.7.2 10.1.2 12.5.2 14.7.2|0.1.2 2.1.2 4.8.2 6.1.2 8.3.2 10.1.2 12.4.2 14.5.2',
  '0.1.2 2.3.2 4.5.2 6.8.10|8.7.4 12.5.4|0.6.2 2.5.2 4.3.2 6.4.10|8.-7.4 12.2.4',
  '0.1.14|0.1.6 8.-5.6|0.1.14|0.-6.7 8.-5.7',
  '0.1.2 2.8.2 4.1.2 6.8.2 8.1.2 10.8.2 12.1.2 14.8.2|0.1.2 2.8.2 4.1.2 6.8.2 8.3.2 10.10.2 12.4.2 14.11.2|0.1.2 2.8.2 4.1.2 6.8.2 8.1.2 10.8.2 12.1.2 14.8.2|0.1.2 2.8.2 4.1.2 6.8.2 8.-7.2 10.7.2 12.-5.2 14.5.2',
  '0.1.3 3.1.1.6 6.3.2 8.4.3 12.1.2 14.-7.2|0.1.3 3.1.1.6 6.3.2 8.5.5 14.4.2|0.1.3 3.1.1.6 6.3.2 8.4.3 12.1.2 14.-7.2|0.1.3 3.1.1.6 6.3.2 8.4.2 10.3.2 12.1.2 14.-7.2',
  '0.1.2 3.1.1.6 6.8.2 8.7.2 11.5.3|0.1.2 3.1.1.6 6.8.2 8.7.2 11.4.3|0.1.2 3.1.1.6 6.8.2 8.7.2 11.5.3|0.1.2 3.1.1.6 6.5.2 8.4.2 10.3.2 12.-7.4',
  '0.1.5 6.5.2 8.7.2 10.8.4 15.7.1|0.5.6 8.4.2 10.3.2 12.1.4|0.1.5 6.5.2 8.7.2 10.8.4 15.7.1|0.10.3 4.8.2 6.7.4 12.3.2 14.2.2',
  '0.1.3 3.1.3 6.1.4 10.3.2 12.1.4|0.1.3 3.1.3 6.1.4 10.-7.6|0.1.3 3.1.3 6.1.4 10.3.2 12.1.4|0.1.3 3.1.3 6.4.4 10.3.2 12.-7.4',
  '0.1.6 6.5.4 10.8.6|0.7.6 6.5.4 10.3.6|0.4.6 6.5.4 10.8.6|0.6.6 6.5.4 10.2.6',
  '0.1.2 3.1.1 6.5.2 10.3.2 13.4.2|0.5.2 3.5.1 6.8.2 10.7.2 13.5.2|0.4.2 3.4.1 6.8.2 10.6.2 13.5.2|0.1.2 3.1.1 6.-6.2 10.-7.2 13.1.2',
  '0.1.3 4.1.2.6 6.5.2 8.8.3 12.5.2 14.7.2|0.1.3 4.1.2.6 6.5.2 8.4.6|0.1.3 4.1.2.6 6.5.2 8.8.3 12.5.2 14.7.2|0.1.3 4.1.2.6 6.5.2 8.4.2 10.3.2 12.-7.4',
  '0.1.3 3.1.1.5 7.1.2 10.3.4|0.1.3 3.1.1.5 7.1.2 10.-7.4|0.1.3 3.1.1.5 7.1.2 10.3.4|0.1.3 3.1.1.5 6.4.3 10.3.2 12.1.4',
  '0.1.16|0.5.16|0.8.16|0.5.8 8.2.8',
  '0.1.3 4.1.2 6.3.2 8.4.4|2.5.2 4.5.2 6.4.2 8.3.4 14.-7.2|0.1.3 4.1.2 6.3.2 8.4.4|2.5.2 4.5.2 6.7.2 8.8.6',
  '0.1.2 2.1.2.6 4.1.2 6.1.2.6 8.1.2 10.3.2 12.1.2 14.-7.2|0.1.2 2.1.2.6 4.1.2 6.1.2.6 8.1.2 10.3.2 12.4.2 14.3.2|0.1.2 2.1.2.6 4.1.2 6.1.2.6 8.1.2 10.3.2 12.1.2 14.-7.2|0.1.2 2.1.2.6 4.1.2 6.1.2.6 8.5.2 10.4.2 12.3.2 14.-7.2',
  '0.1.6 6.5.6 12.7.4|0.8.10 10.7.2 12.5.4|0.-6.6 6.3.6 12.5.4|0.-7.6 6.2.6 12.4.4',
  '0.1.2 3.1.1.6 6.7.1 7.8.2 10.5.2 13.7.1 14.8.2|0.1.2 3.1.1.6 6.7.1 7.8.4 12.b3.1 13.3.3|0.1.2 3.1.1.6 6.7.1 7.8.2 10.5.2 13.7.1 14.8.2|0.1.2 3.1.1.6 8.4.2 10.b3.1 11.3.2 14.-7.2',
  '0.1.2 2.1.1.5 4.5.2 6.7.2 8.8.3 12.7.2 14.5.2|0.1.2 2.1.1.5 4.5.2 6.4.2 8.3.6|0.1.2 2.1.1.5 4.5.2 6.7.2 8.8.3 12.7.2 14.5.2|0.4.2 2.4.1.5 4.5.2 6.4.2 8.3.3 12.2.2 14.-7.2',
  '0.1.3 6.1.2 8.2.6|0.1.3 6.1.2 8.5.3 12.3.4|0.1.3 6.1.2 8.2.6|0.-6.3 6.-6.2 8.-7.6',
  '0.1.6 10.5.2 12.7.2 14.5.2|0.4.6 10.3.2 12.1.4|0.1.6 10.5.2 12.7.2 14.5.2|0.4.4 4.3.4 8.2.4 12.-7.4',
  '0.1.10 10.3.2 12.2.4|0.1.10 10.-7.2 12.-5.4|0.1.10 10.3.2 12.2.4|0.-6.8 8.-5.8',
  '0.1.2 2.1.1.6 4.1.2 6.1.1.6 8.5.2 10.5.1.6 12.6.2 14.5.2|0.1.2 2.1.1.6 4.1.2 6.1.1.6 8.3.2 10.3.1.6 12.2.4|0.1.2 2.1.1.6 4.1.2 6.1.1.6 8.5.2 10.5.1.6 12.6.2 14.5.2|0.4.2 2.4.1.6 4.4.2 6.4.1.6 8.5.2 10.5.1.6 12.-7.4',
  '0.1.1 2.1.1.7 4.1.1 6.8.1 8.1.1 10.1.1.7 12.3.1 14.1.1.7|0.1.1 2.1.1.7 4.1.1 6.8.1 8.1.1 10.1.1.7 12.4.1 14.3.1|0.1.1 2.1.1.7 4.1.1 6.8.1 8.1.1 10.1.1.7 12.3.1 14.1.1.7|0.1.1 2.1.1.7 4.1.1 6.8.1 8.7.1 10.5.1 12.4.1 14.-7.1',
  '0.1.4 6.3.2 8.5.4 14.4.2|0.3.4 6.1.2 8.-7.6|0.1.4 6.3.2 8.5.4 14.4.2|0.-6.4 6.-7.2 8.1.6',
  '0.1.8 8.5.8|0.4.8 8.b5.2 10.5.6|0.1.8 8.7.8|0.5.6 6.4.2 8.3.4 12.-7.4',
  '0.1.12|8.5.8|0.1.12|8.-7.8',
  '0.1.3 4.5.3 8.8.2 10.6.2 12.5.2|0.1.3 4.5.3 8.6.2 10.5.2 12.3.2|0.1.3 4.5.3 8.8.2 10.6.2 12.5.2|0.4.3 4.5.3 8.6.2 10.5.2 12.2.2',
  '0.1.12 12.3.4|0.1.8 8.-5.8|0.1.12 12.4.4|0.-6.8 8.-7.8',
  '0.1.2 3.1.2 6.5.2 8.7.2|2.8.2 4.7.2 7.5.3 12.4.2 14.3.2|0.1.2 3.1.2 6.5.2 8.7.2|2.8.2 4.7.2 7.5.2 10.4.2 12.3.2 14.-7.2',
  '0.1.4 4.3.4 8.5.6 14.6.2|0.5.8 8.3.8|0.1.4 4.3.4 8.6.6 14.5.2|0.4.4 4.3.4 8.2.4 12.-7.4',
  '0.1.2 3.1.2 6.5.2 8.3.4 14.2.2|0.1.2 3.1.2 6.5.2 8.6.6|0.1.2 3.1.2 6.5.2 8.3.4 14.2.2|0.-6.2 3.-6.2 6.3.2 8.2.4 12.-7.4',
  '0.1.2 3.1.1.3 4.8.1 6.1.1.3 7.1.2 10.7.1 11.8.2 14.3.1 15.4.1|0.1.2 3.1.1.3 4.8.1 6.1.1.3 7.1.2 10.5.2 12.4.2 14.3.2|0.1.2 3.1.1.3 4.8.1 6.1.1.3 7.1.2 10.7.1 11.8.2 14.3.1 15.4.1|0.1.2 3.1.1.3 4.8.1 6.1.1.3 8.5.1 9.b5.1 10.4.2 12.3.2 14.-7.2'],
  [   // BEDS
  '0.5.8 8.8.8|0.7.12 12.5.4|0.5.8 8.8.8|0.9.6 6.8.10',
  '0.5.4 4.8.4 8.9.8|0.8.4 4.6.4 8.5.8|0.5.4 4.8.4 8.9.8|0.10.4 4.9.4 8.8.8',
  '0.5.4 4.6.2 6.5.2 8.4.4 12.5.4|0.8.6 6.7.2 8.5.8|0.5.4 4.6.2 6.5.2 8.4.4 12.3.4|0.2.4 4.3.4 8.1.8',
  '0.5.4 4.8.4 8.7.2 10.8.2 12.9.4|0.10.6 6.9.2 8.8.8|0.5.4 4.8.4 8.7.2 10.8.2 12.9.4|0.7.6 6.6.2 8.5.8',
  '0.5.2 2.6.2 4.8.4 10.9.2 12.10.4|0.9.4 6.8.2 8.6.8|0.5.2 2.6.2 4.8.4 10.9.2 12.12.4|0.10.2 2.9.2 4.8.4 8.9.8',
  '0.1.4 4.5.4 8.8.4 12.9.4|0.10.8 8.9.4 12.8.4|0.1.4 4.5.4 8.8.4 12.9.4|0.7.8 8.5.8',
  '0.5.10 10.6.6|0.5.16|0.5.10 10.6.6|0.8.8 8.7.8',
  '0.3.4 4.5.4 8.6.8|0.5.6 6.3.2 8.2.8|0.3.4 4.5.4 8.8.8|0.7.4 4.6.4 8.5.8',
  '0.8.4 4.10.4 8.9.8|0.7.4 4.9.4 8.8.8|0.8.4 4.10.4 8.9.8|0.5.4 4.7.4 8.8.8',
  '0.8.6 6.7.2 8.5.8|0.6.6 6.5.2 8.3.8|0.8.6 6.7.2 8.10.8|0.9.6 6.7.2 8.8.8',
  '0.3.2 2.5.2 4.9.6 12.8.4|0.7.2 2.5.2 4.6.10|0.3.2 2.5.2 4.9.6 12.10.4|0.8.2 2.6.2 4.5.10',
  '0.5.6 6.3.2 8.8.8|0.7.6 6.5.2 8.6.8|0.5.6 6.3.2 8.10.8|0.9.6 6.7.2 8.8.8',
  '0.5.16|0.4.8 8.3.8|0.5.16|0.7.8 8.8.8',
  '0.7.16|0.5.16|0.6.16|0.3.16',
  '0.5.2 3.7.2 6.8.4 12.7.2 14.5.2|0.4.2 3.5.2 6.3.8|0.5.2 3.7.2 6.8.4 12.9.2 14.10.2|0.9.2 3.7.2 6.8.8',
  '0.1.10 10.2.2 12.3.4|0.2.12 12.-7.4|0.1.10 10.2.2 12.5.4|0.4.6 6.2.2 8.1.8',
  '0.8.6 6.5.2 8.7.8|0.6.6 6.5.2 8.4.8|0.8.6 6.5.2 8.9.8|0.10.6 6.9.2 8.8.8',
  '0.1.4 4.2.4 8.3.8|0.5.4 4.4.4 8.3.8|0.1.4 4.2.4 8.5.8|0.#6.4 4.5.4 8.4.8',
  '0.8.4 4.9.4 8.12.8|0.10.4 4.9.4 8.8.8|0.8.4 4.9.4 8.12.8|0.6.4 4.8.4 8.9.8',
  '0.5.2 3.b7.1 4.8.3 10.8.1 11.b7.1 12.5.3|0.4.2 3.b3.1 4.3.3 8.1.6|0.5.2 3.b7.1 4.8.3 10.8.1 11.b7.1 12.5.3|0.10.2 3.8.1 4.b7.3 8.5.2 10.4.2 12.3.4',
  '0.10.8 8.8.8|0.9.8 8.5.8|0.10.8 8.12.8|0.9.8 8.8.8',
  '0.5.8 8.6.4 12.7.4|0.8.12 12.7.4|0.6.8 8.5.4 12.4.4|0.5.16',
  '0.12.6 8.9.8|4.8.12|0.12.6 8.10.8|6.7.10',
  '0.1.16|0.5.16|0.8.16|0.10.8 8.9.8',
  '0.1.2 2.5.2 4.8.2 6.5.2 8.9.2 10.5.2 12.8.2 14.5.2|0.1.2 2.5.2 4.8.2 6.5.2 8.7.2 10.5.2 12.6.2 14.5.2|0.1.2 2.5.2 4.8.2 6.5.2 8.9.2 10.5.2 12.8.2 14.5.2|0.1.2 2.5.2 4.10.2 6.5.2 8.9.2 10.5.2 12.7.2 14.5.2',
  '0.3.4 4.5.4 8.8.8|0.7.8 8.5.8|0.3.4 4.5.4 8.9.8|0.8.16',
  '0.8.8 8.7.8|0.5.16|0.8.8 8.7.8|0.4.8 8.5.8',
  '0.8.6 6.9.2 8.10.8|0.9.6 6.7.2 8.8.8|0.8.6 6.9.2 8.12.8|0.11.4 4.10.4 8.9.8',
  '0.8.2 3.10.2 6.12.4 12.10.2 14.9.2|0.8.2 3.7.2 6.5.8|0.8.2 3.10.2 6.12.4 12.13.2 14.12.2|0.10.2 3.9.2 6.8.8',
  '0.12.8 8.10.8|0.9.8 8.8.8|0.12.8 8.10.8|0.7.8 8.5.8',
  '0.1.8 8.2.8|0.3.8 8.5.8|0.2.8 8.3.8|0.5.8 8.8.8',
  '0.10.8 8.9.8|0.8.8 8.5.8|0.10.8 8.12.8|0.11.8 8.9.8',
  '0.3.16|0.2.16|0.1.16|0.-7.8 8.2.8'],
  [   // LEAD
  '0.1.1 2.1.1.5 3.3.2 6.4.1 7.5.2 10.7.2 12.5.2 14.4.1|0.1.1 2.1.1.5 3.3.2 6.4.1 7.3.2 10.1.4|0.1.1 2.1.1.5 3.3.2 6.4.1 7.5.2 10.7.2 12.5.2 14.4.1|0.8.1 2.7.1.6 3.5.2 6.4.1 7.3.2 10.-7.2 12.1.3',
  '0.1.4 4.2.4 8.3.6 14.4.2|0.5.6 6.4.2 8.3.8|0.6.4 4.5.4 8.3.6 14.1.2|0.2.4 4.3.2 6.2.2 8.1.8',
  '0.5.2 3.5.2 6.8.4 12.5.2 14.4.2|0.3.4 6.4.2 8.5.6|0.5.2 3.5.2 6.8.4 12.5.2 14.4.2|0.8.2 3.7.2 6.5.4 12.4.2 14.3.2',
  '0.1.6 6.5.6 12.7.4|0.#6.8 8.5.6|0.1.6 6.5.6 12.8.4|0.9.6 6.7.2 8.8.8',
  '0.8.2 2.10.2 4.12.2 6.10.2 8.9.4 12.8.4|0.7.2 2.9.2 4.11.2 6.9.2 8.10.8|0.8.2 2.10.2 4.12.2 6.10.2 8.13.4 12.12.4|0.11.2 2.9.2 4.#7.2 6.9.2 8.8.8',
  '0.1.2 2.3.2 4.5.2 7.8.3 12.7.2 14.5.2|0.6.2 2.5.2 4.3.2 7.5.5|0.1.2 2.3.2 4.5.2 7.8.3 12.7.2 14.5.2|0.6.2 2.5.2 4.4.2 7.2.3 12.-7.4',
  '0.1.2 2.2.2 4.3.2 6.5.2 8.7.4 12.5.2|0.4.4 4.3.4 8.2.4 12.-7.2|0.1.2 2.2.2 4.3.2 6.5.2 8.7.4 12.5.2|0.8.4 4.7.4 8.5.4 12.4.2',
  '0.5.8 8.6.2 10.5.2 12.4.4|0.5.12 12.3.2 14.4.2|0.5.8 8.7.2 10.6.2 12.5.4|0.4.4 4.3.4 8.2.4 12.1.4',
  '0.1.2 2.5.2 4.8.2 6.5.2 8.3.2 10.5.2 12.9.2 14.5.2|0.1.2 2.5.2 4.10.2 6.5.2 8.3.2 10.5.2 12.9.2 14.8.2|0.1.2 2.5.2 4.8.2 6.5.2 8.3.2 10.5.2 12.9.2 14.5.2|0.4.2 2.6.2 4.8.2 6.6.2 8.5.2 10.7.2 12.9.2 14.7.2',
  '0.5.6 6.6.2 8.8.8|0.7.4 4.6.4 8.5.8|0.5.6 6.6.2 8.10.8|0.9.4 4.7.4 8.8.8',
  '0.8.4 4.10.4 8.12.6 14.10.2|0.#7.4 4.10.4 8.12.6 14.10.2|0.7.4 4.10.4 8.12.6 14.10.2|0.#6.4 4.8.4 8.9.4 12.8.4',
  '0.8.2 4.5.2 8.9.2 12.8.2|0.10.2 4.9.2 8.5.6|0.8.2 4.5.2 8.12.2 12.10.2|0.9.2 4.7.2 8.8.6',
  '0.5.3 4.8.2 6.9.2 8.10.6|0.9.3 4.8.2 6.6.2 8.5.8|0.5.3 4.8.2 6.9.2 8.12.6|0.10.3 4.9.2 6.7.2 8.8.8',
  '0.1.2 2.5.2 4.8.2 6.9.2 8.10.4 12.9.2 14.8.2|0.9.2 2.8.2 4.6.2 6.5.2 8.6.6|0.1.2 2.5.2 4.8.2 6.9.2 8.10.4 12.9.2 14.8.2|0.12.2 2.10.2 4.9.2 6.7.2 8.8.6',
  '0.1.1 2.5.1 3.8.1 6.9.1 8.8.1 10.5.1 11.6.2 14.5.1|0.1.1 2.5.1 3.8.1 6.9.1 8.10.1 10.9.1 11.8.2|0.1.1 2.5.1 3.8.1 6.9.1 8.8.1 10.5.1 11.6.2 14.5.1|0.4.1 2.6.1 3.8.1 6.9.1 8.8.1 10.6.1 11.5.2 14.3.1',
  '0.1.2 2.1.1.6 4.b3.1 5.3.2 8.5.2 10.6.2 12.b7.2 14.6.2|0.5.2 2.3.2 4.1.4 10.-5.2 12.-6.2 14.1.2|0.1.2 2.1.1.6 4.b3.1 5.3.2 8.5.2 10.6.2 12.b7.2 14.6.2|0.5.2 2.b5.2 4.4.2 6.b3.2 8.1.6',
  '0.5.4 4.8.4 8.7.4 12.5.4|0.4.4 4.7.4 8.5.8|0.5.4 4.8.4 8.7.4 12.10.4|0.9.4 4.7.4 8.8.8',
  '0.1.2 2.3.2 4.5.2 6.3.2 8.6.2 10.5.2 12.3.2 14.2.2|0.1.2 2.3.2 4.5.2 6.8.2 8.7.2 10.5.2 12.6.4|0.1.2 2.3.2 4.5.2 6.3.2 8.6.2 10.5.2 12.3.2 14.2.2|0.4.2 2.6.2 4.8.2 6.6.2 8.5.2 10.3.2 12.2.4',
  '0.1.1 3.5.1 6.3.2 10.5.1 12.7.2|0.1.1 3.5.1 6.3.2 10.4.1 12.3.2|0.1.1 3.5.1 6.3.2 10.5.1 12.7.2|0.8.1 3.7.1 6.5.2 10.4.1 12.3.2 14.2.1',
  '0.5.6 6.4.2 8.3.4 12.5.4|0.8.12 14.7.2|0.5.6 6.4.2 8.3.4 12.2.4|0.1.14',
  '0.10.3 3.9.3 6.8.2 8.5.6|2.6.2 4.8.2 6.9.2 8.8.6|0.10.3 3.9.3 6.8.2 8.12.6|2.10.2 4.9.2 6.7.2 8.8.6',
  '0.3.2 3.5.1 4.6.4 10.5.2 12.3.3|0.2.2 3.3.1 4.5.6|0.3.2 3.5.1 4.6.4 10.5.2 12.3.3|0.6.2 3.5.1 4.3.4 10.2.2 12.1.4',
  '0.8.4 4.9.4 8.10.8|0.12.4 4.10.4 8.9.8|0.8.4 4.9.4 8.10.8|0.8.4 4.6.4 8.5.8',
  '0.5.2 3.8.2 6.9.2 8.12.4|0.10.2 3.9.2 6.8.2 8.5.6|0.5.2 3.8.2 6.9.2 8.12.4|0.6.2 3.8.2 6.9.2 8.8.6',
  '0.1.2 2.3.2 4.5.2 6.9.2 8.8.4 12.5.4|0.1.2 2.3.2 4.5.2 6.7.2 8.6.4 12.5.4|0.1.2 2.3.2 4.5.2 6.9.2 8.8.4 12.5.4|0.-6.2 2.1.2 4.3.2 6.5.2 8.4.4 12.2.4',
  '0.5.1 3.5.1 4.6.1 7.8.1 10.6.1 12.5.1|0.5.1 3.5.1 4.3.1 7.2.1 10.3.1|0.5.1 3.5.1 4.6.1 7.8.1 10.6.1 12.5.1|0.9.1 3.8.1 4.6.1 7.5.1 10.6.1 12.8.1',
  '0.8.3 3.7.3 6.5.2 8.4.2 10.3.6|0.4.3 3.5.3 6.3.2 8.1.8|0.8.3 3.7.3 6.5.2 8.7.2 10.8.6|0.6.3 3.5.3 6.4.2 8.5.8',
  '0.1.4 4.2.2 6.3.2 8.4.4 12.3.4|0.2.4 4.3.2 6.2.2 8.-7.8|0.1.4 4.2.2 6.3.2 8.5.4 12.4.4|0.3.2 2.4.2 4.2.4 8.1.8',
  '0.8.2 2.9.2 4.10.4 8.12.6|0.10.2 2.9.2 4.8.4 8.6.8|0.8.2 2.9.2 4.10.4 8.13.6|0.12.2 2.10.2 4.9.4 8.8.8',
  '0.1.2 3.5.2 6.8.2 8.7.2 11.5.2 14.4.2|0.3.2 3.4.2 6.5.6|0.1.2 3.5.2 6.8.2 8.10.2 11.9.2 14.7.2|0.8.2 3.5.2 6.8.6',
  '0.3.2 2.5.2 4.6.4 10.5.2 12.3.4|0.2.2 2.3.2 4.5.8|0.3.2 2.5.2 4.6.4 10.8.2 12.9.4|0.8.2 2.6.2 4.5.2 6.3.2 8.2.6',
  '0.1.6 6.3.2 8.5.6 14.8.2|0.7.6 6.6.2 8.5.8|0.1.6 6.3.2 8.5.6 14.9.2|0.8.4 4.6.2 6.5.2 8.3.8',
  '0.1.2 2.3.2 4.4.2 6.5.6 14.7.2|0.8.6 6.7.2 8.5.8|0.1.2 2.3.2 4.4.2 6.b5.1 7.4.1 8.3.6 14.4.2|0.3.2 2.1.2 4.-7.4 8.1.8',
   /* past the 33: phrases written for the sampled sounds, each note naming its piece of the recording */
  '0.5.6:1 6.4.2:8 8.3.4:7 12.4.2:5 14.8.2:13r|0.8.6:13 6.7.2:6 8.5.4:7 12.4.2:8 14.5.2:0r|0.5.6:1 6.4.2:8 8.3.4:7 12.5.2:5 14.10.2:1r|0.10.4:13 4.9.2:9 6.8.2:7 8.5.6:0 14.5.2:7r',
  '0.5.6:0 6.4.2:5r 8.3.6:7 14.1.2:9r|0.5.8:0 8.7.4:4 12.5.4:7r|0.5.6:0 6.4.2:5r 8.3.4:7 12.8.4:10|0.7.4:9 4.5.4:0 8.4.6:7 14.5.2:0r',
  '0.1.3:0 3.2.1:0 4.3.4:0r 8.8.2.4:0 10.4.2:0/2 12.3.2:0 14.2.2:0r|0.1.3:0 3.2.1:0 4.3.2:0r 6.5.4:0 10.5.2:0/2 12.8.2.4:0r 14.6.2:0r|0.7.3:0 3.6.1:0 4.5.4:0r 8.8.2.4:0 10.4.2:0/2 12.3.2:0r 14.5.2:0|0.4.2:0 2.3.2:0/2 4.2.2:0r 6.1.6:0 12.8.2.4:0r 14.-7.2:0r',
  '0.8.2:0 2.6.2:0/2 4.5.4:0r 8.3.2:0 10.2.2:0/2 12.1.2:0 14.2.2:0r|0.1.2:0 2.2.2:0/2 4.3.4:0r 8.5.2:0 10.6.2:0 12.5.2:0r 14.7.2:0r|0.8.2:0 2.6.2:0/2 4.5.4:0r 8.10.2:0 10.9.2:0/2 12.8.2:0 14.7.2:0r|0.6.3:0 3.5.1:0 4.3.2:0r 6.2.2:0 8.1.6:0 14.7.2:0r',
  '0.1.1:0 1.5.1.6:0/2 2.9.2:0/2 4.10.1:0r 5.9.1.6:0/2 6.5.2:0/2 8.3.1:0 9.5.1.6:0/2 10.8.2:0/2 12.10.2:0r 14.9.2:0r|0.1.1:0 1.5.1.6:0/2 2.9.2:0/2 4.12.1:0r 5.10.1.6:0/2 6.9.2:0/2 8.5.1:0 9.3.1.6:0/2 10.5.2:0+ 12.2.4:0r|0.1.1:0 1.5.1.6:0/2 2.9.2:0/2 4.10.1:0r 5.9.1.6:0/2 6.5.2:0/2 8.3.1:0 9.5.1.6:0/2 10.8.2:0/2 12.10.2:0r 14.12.2:0r|0.-6.1:0 1.3.1.6:0/2 2.8.2:0/2 4.10.1:0r 5.8.1.6:0/2 6.6.2:0/2 8.5.2:0r 10.3.2:0+ 12.2.4:0r',
  '0.1.3:0 3.10.3:0 6.5.2.5:0 8.9.3:0r 11.8.3:0 14.9.2:0r|0.-7.3:0 3.9.3:0 6.5.2.5:0 8.8.3:0r 11.7.3:0 14.8.2:0r|0.-6.3:0 3.8.3:0 6.3.2.5:0 8.12.3:0r 11.10.3:0 14.8.2:0r|0.-5.3:0 3.7.3:0 6.2.2.5:0 8.5.3:0r 11.3.3:0 14.2.2:0r']];
const lineBars = s => s.split('|').map(b => b.split(' ').map(x => { const [y, c] = x.split(':'), [a, d, l, v] = y.split('.'), q = /^(-?)([#b]?)(\d+)$/.exec(d); if (!q) { const s = d.split('~').slice(1).map(Number); return [+a, s[0], +l, v ? +v : 0, 0, c, s] } return [+a, (q[1] ? -1 : 1) * q[3], +l, v ? +v : 0, q[2] === '#' ? 1 : q[2] ? -1 : 0, c] }));
/* (Build 76) A LINE OF YOUR OWN: a save can carry the melody it plays on TUNE, written as the lines above are, one to sixteen bars long. A degree may also be ~n:
   that many semitones from the root, exactly (~0~7~12: a chord, struck together). It has a pattern number of its own, worked out from its notes, so everything
   that goes by the number knows it from every other line; VARIATION calls it YOURS and keeps it one step past 99 */
function lineOk(s) { return typeof s === 'string' && s.length < 4000 && s.split('|').length <= 16 && s.split('|').every(b => b.split(' ').every(x => /^([0-9]|1[0-5])\.(-?[#b]?([1-9]|1\d|2[0-4])|(~-?([0-9]|[1-3]\d)){1,6})\.(\d{1,3})(\.[1-9])?(:[0-9+r/.]*)?$/.test(x) || (x === '-' && b === '-'))) ? s : '' }
function lineSeed(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0; return 1000 + h % 1000000000 }
const lineOn = () => !!S.line && dirId() === 'tune' && S.machSeed === lineSeed(S.line);
/* (Build 77) A LINE OF YOUR OWN AWAY FROM TUNE: its pattern number is far past 99, another machine played that number, VARIATION printed all of its digits, and one touch
   lost it for good. Turned away from TUNE on YOURS, the number becomes the one VARIATION counts it as (1 to 99); back on TUNE that number is YOURS again */
const lineNo = () => 1 + (lineSeed(S.line) - 1) % 99;
function lineTurn() { if (!S.line) return; if (dirId() !== 'tune') { if (S.machSeed === lineSeed(S.line)) S.machSeed = lineNo() } else if (S.machSeed === lineNo()) S.machSeed = lineSeed(S.line) }
const rootOf = c => { let r = null; try { r = T.nameChord(c, keyCtx()).root } catch (e) {} return r == null ? pcOf(Math.min(...c)) : r };
/* a written line's note: in the key; over another chord than the first, a note that is leaned on (on a beat, or held) goes to the nearest note of that chord */
function lineNote([pos, deg, len, , acc, , semi], P) { const c = chordNow().length ? chordNow() : P, pcs = new Set(c.map(pcOf)), bass = S.engine === 0, now = rootOf(c), first = notesOn() || !S.slots[0] || !S.slots[0].length ? now : rootOf(S.slots[0]), rt = bass ? now : first;
  let sc = S.mode ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11], i0 = sc.indexOf(pcOf(rt - S.key)); if (i0 < 0) { sc = pcs.has(pcOf(rt + 3)) ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 10]; i0 = 0 }
  const a = Math.abs(deg), at = i0 + a - 1; let iv = sc[at % 7] - sc[i0] + 12 * Math.floor(at / 7);
  if (bass && !acc) { const oct = 12 * Math.floor((a - 1) / 7), own = {3: [3, 4], 5: [7, 6, 8], 7: [10, 11, 9]}[(a - 1) % 7 + 1]; if (own && !pcs.has(pcOf(rt + iv))) { const o = own.find(x => pcs.has(pcOf(rt + x))); if (o !== undefined) iv = o + oct } }
  if (semi) { iv = deg;   // an exact bass line over another chord: its third, fifth and seventh are that chord's own, its other notes the key's; quick passing notes stay
    if (bass && now !== first && len > 1 && !pcs.has(pcOf(rt + iv))) { const w = pcOf(iv), own = {3: [4], 4: [3], 6: [7], 7: [6, 8], 8: [7], 10: [11, 9], 11: [10, 9]}[w], o = own && own.find(x => pcs.has(pcOf(rt + x)));
      if (o !== undefined) iv += o - w; else if (w && !sc.includes(pcOf(rt + iv - S.key))) iv += sc.includes(pcOf(rt + iv + 1 - S.key)) ? 1 : -1 } }
  else iv += acc - (deg < 0 ? 12 : 0);
  const on = P.kb !== undefined ? [P.kb] : S.octs.filter(o => o !== null), lo = 43 + SHIFT[S.engine] + 12 * (S.engine === 1 ? Math.max(...on) : Math.min(...on)), m = (bass ? rootIn(P) ?? P[0] : lo + pcOf(rt - lo)) + iv, held = pos % 4 === 0 || len > 2;
  const lean = notesOn() || (held && !acc && !(semi && bass) && (bass ? [1, 6].includes(pcOf(iv)) : now !== first)); let k = 0; if (lean) while (k < 7 && !pcs.has(pcOf(m - k)) && !pcs.has(pcOf(m + k))) k++;
  const n = fold(!k || k > 6 ? m : pcs.has(pcOf(m - k)) ? m - k : m + k); return bass ? bassFloor(n) : n }
const tuneBars = s => s.split('|').map(b => b.split(' ').map(x => x.split('.').map(Number)));
/* VARIATION 1–99: the phrases as written; then (Build 73) the 33 written lines; then each rhythm singing another phrase's notes, and those from their second half */
function tuneOf(sd) { if (S.line && sd === lineSeed(S.line)) return S.line.split('|').map(b => b === '-' ? [] : lineBars(b)[0]); const B = S.engine === 0 ? BASS_TUNES : TUNES, N = B.length, i = (sd - 1) % N, v = Math.floor((sd - 1) / N) % 4; if (sd > N && sd <= N + LINES[S.engine].length) return lineBars(LINES[S.engine][sd - N - 1]); let b = tuneBars(B[i]);
  if (v >= 2) { const o = tuneBars(B[(i + 7) % N]); b = b.map((bar, k) => bar.map(([a, , l], j) => [a, o[k][j % o[k].length][1], l])) }
  return v % 2 ? [b[2], b[3], b[0], b[1]] : b }
const BASS_DEG = {1: [0], 3: [3, 4, 5, 2], 5: [7, 6, 8], 7: [10, 11, 9, 12], 8: [12], 10: [15, 16, 14, 17], '-5': [-5, -6, -4]};
function tuneNote(deg, P) { const c = chordNow(), pcs = new Set((c.length ? c : P).map(pcOf));
  if (S.engine === 0) { const rt = rootIn(P) ?? P[0], iv = BASS_DEG[deg].find(x => pcs.has(pcOf(rt + x))); return bassFloor(fold(rt + (iv === undefined ? (deg > 5 ? 12 : 0) : iv))) }
  const sc = S.mode ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11], on = P.kb !== undefined ? [P.kb] : S.octs.filter(o => o !== null), lo = 43 + SHIFT[S.engine] + 12 * (S.engine === 1 ? Math.max(...on) : Math.min(...on)), home = lo + pcOf(S.key - lo), want = home + sc[(deg - 1) % 7] + 12 * Math.floor((deg - 1) / 7);
  for (let k = 0; k < 7; k++) { if (pcs.has(pcOf(want - k))) return fold(want - k); if (pcs.has(pcOf(want + k))) return fold(want + k) } return fold(want) }
/* two notes written apart stay apart: where both land on one note of the chord, the second goes on to the next chord note, the way the tune was going */
function tuneLine(b, i, P) { const pcs = new Set((chordNow().length ? chordNow() : P).map(pcOf)); let m = tuneNote(b[0][1], P), last = m;
  for (let k = 1; k <= i; k++) { m = tuneNote(b[k][1], P); const dir = Math.sign(b[k][1] - b[k - 1][1]); if (dir && m === last && S.engine) for (let q = 1; q < 13; q++) if (pcs.has(pcOf(m + q * dir))) { m = fold(m + q * dir); break } last = m } return m }
MM.tune = {own: true, byEng: true, init(r, sd) { r.bars = tuneOf(sd); r.mod = null },
  tick(r, t, L, d) { if (t % L) return; r.mod = null; if (!t || nChg(d, t, 181, L) < 1) return; const b = r.bars[Math.floor(t / L) % r.bars.length]; if (b.length < 2) return; if (d < 5) { r.mod = [1 + Math.floor(coin(t, 182) * (b.length - 1)), coin(t, 183) < .5 ? -1 : 1]; return }   // (LIFE: never a bar's first note)
    if (Math.floor(t / L) % (2 * r.bars.length)) r.mod = b.map((_, i) => i).slice(1).sort((i, j) => coin(t + i, 184) - coin(t + j, 184)).slice(0, [2, 2, 2, 3, 3, 4][d - 5]).flatMap(i => [i, coin(t + i, 185) < .5 ? -1 : 1]) },   // (Build 73) from LIFE 5 two to four of a bar's notes move, and every other time round the tune starts as written
  out(r, n, pos, P, L, d) { const b = r.bars[Math.floor(n / L) % r.bars.length], sq = L === 12 ? .75 : 1, i = b.findIndex(x => Math.floor(x[0] * sq) === pos), low = S.engine === 1 && pos === 0 && !monoNow() && !lineOn() ? rootIn(P) ?? undefined : undefined;   // (BEDS: the chord's root under every bar)
    if (i < 0) return low === undefined ? null : {notes: [low], idx: P.indexOf(low), vel: .7, gate: L, pan: 0};
    const pb = barSteps(lanesNow()), x = b[i], line = x.length > 3, len = Math.min(x[2] * sq, line && !S.auto ? (lineOn() ? 512 : L - pos) : pb - pos % pb); let m = line ? lineNote(x, P) : tuneLine(b, i, P);   // (a note ends with its bar: it never hangs over the next chord — a written line on one held chord may hold on) · (Build 78) GATE past 6 lets the note ring on into the next one, a percentage of its written length as an arpeggiator's Gate is (it stopped at 110%: 7 to 10 were one sound); a save kept before Build 78 off GATE 5 keeps the old stop (gtLock) until GATE is turned
    const mi = r.mod ? r.mod.findIndex((x, q) => q % 2 === 0 && x === i) : -1, md = mi < 0 ? 0 : r.mod[mi + 1]; if (md) { const pcs = new Set(P.map(pcOf)); for (let k = 1; k < 13; k++) if (pcs.has(pcOf(m + k * md))) { m = bassFloor(fold(m + k * md)); break } }
    const more = x[6] && x[6].length > 1 && !monoNow() ? [...new Set(x[6].slice(1).map(s => lineNote([x[0], s, x[2], 0, 0, , true], P)).filter(q => q !== m))] : [];   // (Build 76) a chord written in a line of your own   // (Build 77) each pitch once: two of its notes can lean onto the same chord tone, and that tone was struck twice
    return {notes: [m, ...more], idx: idxNear(m, P), vel: x[3] ? x[3] / 10 : pos ? (pos % 4 ? .8 : .9) : 1, cut: x[5], gate: Math.max(.4, len * (S.gtLock ? Math.min(1.1, .55 + .09 * S.gate) : .55 + .09 * S.gate)), pan: S.engine === 0 ? 0 : S.engine === 1 ? .12 : 0, second: low === m ? undefined : low} } };

/* PATTERN → COMPLEX: the machines in the order they are offered (families together), and what each one does in a line */
const MACH_IDS = ['tune', 'turing', 'dejavu', 'tangle', 'lights', 'berlin', 'stages', 'trigs', 'munich', 'acid', 'euclid', 'bounce', 'grid', 'rule', 'phase', 'fugue', 'interlock', 'cells', 'loops', 'glass', 'climb', 'permute', 'infinity', 'tonnetz', 'shapes'];
const MACH_INFO = {tune: 'A WRITTEN MELODY', turing: 'A LOOP THAT SLIPS', dejavu: 'TWO HANDS ONE MEMORY', tangle: 'CHAOS THAT SETTLES', lights: 'LIT LAMPS ADD UP', berlin: 'OCTAVE PUMP ROWS', stages: 'TAPS HOLDS + ROLLS',
  trigs: 'EVERY BAR A VERSE', munich: 'EVERY NOTE ECHOES', acid: 'SLIDES + ACCENTS', euclid: 'HITS SPREAD EVENLY', bounce: 'A BOUNCING BALL', grid: 'TWO CLOCKS ONE MAP', rule: 'LIGHTS FOLLOW A RULE',
  phase: 'TWO VOICES DRIFT APART', fugue: 'ONE TUNE TWO SPEEDS', interlock: 'TWO TUNES INTERLOCK', cells: 'SHORT CELLS IN A ROUND', loops: 'UNEQUAL TAPE LOOPS', glass: 'GROWS NOTE BY NOTE',
  climb: 'CLIMBS EACH PASS', permute: 'SAME NOTES NEW ORDER', infinity: 'A TUNE MADE OF ITSELF', tonnetz: 'SMOOTH VOICE LEADING', shapes: 'NOTES ON A SHAPE'};
const machOn = () => { const id = R.DIRECTIONS[S.dir] && R.DIRECTIONS[S.dir].id; return MM[id] ? id : '' };   // the machine driving the notes ('' = SIMPLE)
/* (Build 72, Zac 12-21, approved: "DRIFT + EVOLUTION merge into one control named LIFE"): how the loop lives, 0–10, the same pace on every direction and machine —
   0 never changes, 1 one change about every four bars (the first within four), 10 about one a bar, each notch a step more, every change one note or one accent.
   A direction lives by EVOLUTION's touches (a note moved, added or accented for a bar, then home again); a machine by its own way of changing (DRIFT: a TURING
   loop slips a bit, GLASS grows, CELLS moves on). drf / evv: LIFE as the machines' DRIFT and the directions' EVOLUTION */
const drf = () => machOn() ? wasLife() ? S.wasD : S.life || 0 : 0, evv = () => wasLife() ? S.wasE : machOn() && !S.was ? 0 : S.life || 0;
/* (Build 73) was: 71 — a machine has DRIFT and EVOLUTION's touches both, each at the row's own number while LIFE stands where the row put it; LIFE moved by hand is both */
const wasLife = () => !!S.was && !chordHands() && S.life === lifeOf({drift: S.wasD, evo: S.wasE}, R.DIRECTIONS[S.dir].id);
const dirId = () => { const id = R.DIRECTIONS[S.dir].id; return S.was && S.wasW && id === 'updown' ? 'walk' : id };   // (Build 73) was: 71 — RANDOM WALK, gone from the list, plays where a row names it (its place there is UP DOWN's)
const bassRoot = () => S.engine === 0 && !S.was && !lineOn();   // (a line of your own lands where it was written) (Build 73) a BASS starts on its chord's root (see emitStep), but not where was: 71 plays
/* (Build 73) VARIATION on a plain direction: 1 = the figure as it is, 2 to 99 = takes of it (see eighths). On a machine VARIATION is its pattern number */
const takeN = () => machOn() ? 1 : S.take || 1, evoOn = () => !!evv() || takeN() > 1;
/* a preset or save written before LIFE: a machine keeps its DRIFT (the pace it was tuned to; a LOCKED loop that had EVOLUTION's touches lives at 1, the gentlest), a direction
   its EVOLUTION (or its DRIFT, if it had only that) — so each keeps the life it was made with */
function lifeOf(f, id) { const c = v => Math.max(0, Math.min(10, v | 0)); if (f.life != null) return c(f.life); const d = c(f.drift), e = c(f.evo), i = R.dirIndex(id !== undefined ? id : f.dir);   // (a declaration with nothing declared later in it: the settings are read with it before the machines exist)
  return i >= 0 && i >= R.dirIndex('turing') ? (d || (e ? 1 : 0)) : Math.max(d, e) }   // a preset written before LIFE: its DRIFT or EVOLUTION, the larger
const nSimple = () => R.DIRECTIONS.findIndex(d => MM[d.id]);   // the simple directions come first in the list
const machName = id => (R.DIRECTIONS.find(d => d.id === id) || {}).name || '';
/* ◀▶ on the play screen: the machines while one is driving, else the simple directions */
function stepDir(d) { const L = R.DIRECTIONS.length, was = machOn(); S.dir = (S.dir + d + L) % L; lineTurn(); S.chNew = true; if (!machOn()) S.dirSimple = S.dir; else if (!was) S.machLast = machOn(); mst.key = ''; figRestart() }   // (Build 66, Zac 12-18: combined) ◀▶ walks them all — the directions, then the machines — and round again
/* (Build 67 audit) THE PASS THAT IS SOUNDING, as the machine really plays it: from the machine's own copy at that pass's first step, with the true step numbers, the
   groove's hits, CHANCE's rests and DRIFT as it falls. One truth for the PATTERN page's steps and the DIRECTION page's figure — both used to play "a pass" from
   wherever the machine stood, numbered from 0, so the picture slid along with the playhead and showed neither a machine's own rests nor CHANCE's.
   Stopped, it is the pass PLAY will start. hits[k]: step k sounds · notes[k]: the note it plays, or null. */
const passMemo = {k: '', v: null};
function machPass(id) { if (S.plen > 1 && !drf()) return MM[id] ? heardPass() : null; const v = machPass1(id); return v && (evv() || S.plen > 1) ? evoPass(v) : v }   // (Build 69) with LENGTH or EVOLUTION: the pass as heard
function machPass1(id) { const P = pool(), ln = lanesNow().lanes[0], Ln = ln.n, M = MM[id]; if (!M || !P.length) return null;
  const lm = machState(id, Ln), own = machOwn(id, Ln), rest = chanceRests(ln, own, id), ph = phraseSteps(lanesNow()), hd = t => { const z = ph ? t % ph : t, p = z % Ln; return !!((ln.hits[p] || own) && !rest(p, z)) }, d = drf();
  const go = S.playing && lm.clk !== undefined && lm.sn && lm.sn.length, hs = go ? live().step : -1, f0 = go ? Math.max(0, hs < 0 ? lm.clk : Math.min(hs, lm.clk)) : 0, p0 = f0 - f0 % Ln;   // the pass that holds the step being heard
  const s = go ? lm.sn.filter(x => x[0] <= p0 - p0 % barSteps(lanesNow())).pop() || lm.sn[0] : null, key = [id, S.machSeed, Ln, p0, S.rate, S.accLock ? 1 : 0, S.plen, d, S.chance, S.chLock ? 1 : 0, S.pattern, userSig(), S.ucx, S.var78, S.kb78, S.cx, S.poly, S.engine, S.slot, P.join(), S.was, go ? s[0] + s[1] : lm.clk + JSON.stringify(lm.r)].join('|');
  if (passMemo.k === key) return passMemo.v;
  const st = go ? {r: JSON.parse(s[1]), clk: s[0] - 1, sn: [[s[0], s[1]]]} : deep(lm), hits = Array(Ln).fill(false), notes = Array(Ln).fill(null);
  /* (Build 75) with COMPLEXITY away from the machine's HOME, or a groove leading into its phrase, the bars are shaped exactly as they are played (cxShape) */
  const L = lanesNow(), pb = barSteps(L), h = own && !S.user ? cxHome(id, Ln, pb) : 0, figA = figOn(own), shaped = !!h && (S.cx !== h || !!figA), q0 = shaped ? p0 - p0 % pb : p0, q1 = shaped ? Math.ceil((p0 + Ln) / pb) * pb : p0 + Ln, wr = Array(q1 - q0).fill(null), no = Array(q1 - q0).fill(true);
  for (let t = go ? s[0] : 0; t < q1; t++) { advance(st, t, Ln, (r, tt) => M.tick(r, tt, Ln, d, hd(tt), kbTurn(P, tt, Ln, M, r))); if (t < q0) continue; no[t - q0] = !hd(t); if (!hd(t)) continue;   // (a machine begun after this pass's first step: the steps before it stay dark)
    const Pk = kbTurn(P, t, Ln, M, st.r), o = varOut(id, M.out(st.r, t, (ph ? t % ph : t) % Ln, Pk, Ln, d), Pk, P); if (o && (o.notes.length || o.second !== undefined)) wr[t - q0] = o }   // (Build 78) as VARIATION places it
  if (shaped) { const fs = figSteps(figAll(figA, L.grid), L, pb); for (let b = q0; b < q1; b += pb) cxShape(wr.slice(b - q0, b - q0 + pb), no.slice(b - q0, b - q0 + pb), pb, L.grid, S.cx, h, barOf(b, pb, ph), P, fs).forEach((q, i) => { wr[b - q0 + i] = q ? q.o : null }) }
  for (let t = p0; t < p0 + Ln; t++) { const o = wr[t - q0]; if (o) { hits[t - p0] = true; notes[t - p0] = o.notes.length ? o.notes[0] : o.second } }
  passMemo.k = key; return passMemo.v = {hits, notes, len: Ln, n0: p0} }
/* a machine's figure, for the staff: the notes of the pass that is sounding, and (at) the step each one stands on */
function machFigure(id, pass, P) { const v = pass || machPass(id), ms = [], at = []; if (v) v.notes.forEach((m, k) => { if (m !== null) { ms.push(m); at.push(k) } }); if (!ms.length) return {seq: [0]};
  const u = [...new Set(P && P.length ? ms.concat([...Array(P.length + 4).keys()].map(j => ladder(P, j - 2))) : ms)].sort((a, b) => a - b); /* (Build 73) P: the lines stay where they are while LIFE moves notes to two chord tones above and below them */ return {seq: ms.map(m => u.indexOf(m)), lines: Math.max(2, u.length), notes: u, at, len: v.len, scatter: id === 'loops' || id === 'tangle' || id === 'dejavu'} }   // (Build 62) notes: the pitch on each line, so the page can name it

/* which steps the machine sounds in the pass that is being heard — the PATTERN page shows exactly that (Build 66 · Build 67 audit: for every machine, see machPass) */
function machSteps(id) { const v = machPass(id); return v && v.hits }
/* (Build 69) the pass as heard with LENGTH or EVOLUTION on: the lane's pass holding the step being heard, played dry (from the phrase line with LENGTH) on copies of the memories */
const dryMemo = {k: '', h: [], m: []};
function dryPass(from, s0, Ln, pk0) { const L = lanesNow(), P = pool(), order = drawnOrder(); if (!P.length) return null; const span = (phraseSteps(L) || s0 - from) + Ln;   // (Build 69) with LENGTH the whole phrase is played once, its passes read from it
  const key = [from, span, S.dir, S.machSeed, drf(), S.chance, S.chLock ? 1 : 0, S.pattern, userSig(), S.ucx, S.step78, S.var78, S.one78, S.keys78, S.kb78, S.cx, S.poly, S.rate, S.engine, evv(), takeN(), S.chNew, S.was, S.wasW, S.plen, S.lnLock ? 1 : 0, P.join(), order.join(), mst.key, pk0 ? [pk0.i, pk0.walk, pk0.seed, pk0.bag] : ''].join('|');
  if (dryMemo.k !== key) { const keepM = JSON.stringify(mst), keepL = JSON.stringify(LEAK), rh = renderHold, h = Array(span).fill(false), m = Array(span).fill(null), pk = Object.assign(new R.Picker(), pk0 && {i: pk0.i, walk: pk0.walk, seed: pk0.seed, bag: pk0.bag && pk0.bag.slice(), bagN: picker.bagN}), shape = shapeNow(); renderHold = {clk: -1};   // (DRIFT's morph as it stands: nothing new is morphed by a dry run)
    try { for (let k = from; k < from + span; k++) emitStep(k, k, 1, L, P, order, shape, pk, () => {}, e => { if (e.lane === 0 && e.t === k && !h[k - from]) { h[k - from] = true; m[k - from] = e.midi } }, null) }
    finally { renderHold = rh; const o = JSON.parse(keepM); for (const q in mst) delete mst[q]; Object.assign(mst, o); Object.assign(LEAK, JSON.parse(keepL)) }
    Object.assign(dryMemo, {k: key, h, m}) }
  const o = s0 - from; return {hits: dryMemo.h.slice(o, o + Ln), notes: dryMemo.m.slice(o, o + Ln), len: Ln, n0: s0} }
function heardPass() { const L = lanesNow(), Ln = L.lanes[0].n, ph = phraseSteps(L), a = S.playing ? Math.max(0, live().step) : 0, s0 = a - (ph ? a % ph : a) % Ln; if (ph) return dryPass(a - a % ph, s0, Ln);
  const e = S.playing ? stepLog.find(x => x.n === s0) : null; if (e) heardPk = {n: s0, i: e.pi, walk: e.pw, seed: e.ps, bag: e.pb}; return dryPass(s0, s0, Ln, S.playing && heardPk && heardPk.n === s0 ? heardPk : null) }
let heardPk = null;   // (Build 73) the note picker as it stood where the pass being heard began: without LENGTH a figure walks on over the bar line
/* (Build 69) a machine's pass with LENGTH's answers and EVOLUTION's touches laid on (a LOCKED machine on a phrase is played dry instead) */
function evoPass(v) { const L = lanesNow(), P = pool(), pb = barSteps(L), ph = phraseSteps(L), hits = v.hits.slice(), notes = v.notes.slice(), evoPk = {};
  for (let k = 0; k < v.len; k++) { const n = v.n0 + k; if (ph && hits[k] && P.length) evoPk.tb = n - n % pb; if (ph && hits[k] && P.length) notes[k] = (S.was ? phraseWas([notes[k]], n, L, P) : phraseXf([notes[k]], Math.floor(n % ph / pb), n % pb, pb, P, () => { const o = []; for (let j = k; j < v.len && Math.floor((v.n0 + j) / pb) === Math.floor(n / pb); j++) if (hits[j]) o.push((v.n0 + j) % pb); return o }, bassLow(n, L, P), evoPk))[0]; const e = evoAt(n, L), tc = e && e.t; if (!tc) continue;
    if (hits[k]) { if (tc.hop) notes[k] = hopOf([notes[k]], tc.hop, P)[0]; if (tc.nb) notes[k] = toneStep(notes[k], tc.nb, P) } else if (tc.add && P.length) { hits[k] = true; notes[k] = evoNote(tc, v.n0 + k, P) } }
  return Object.assign({}, v, {hits, notes}) }
/* DRIFT on a plain direction: the figure slowly morphs, one step a chord tone up or down, now and then */
const LEAK = {seed: -1, leak: []}, leakOf = () => { if (LEAK.seed !== S.machSeed) { LEAK.seed = S.machSeed; LEAK.leak = Array(64).fill(0); LEAK.at = -1 } return LEAK };
/* (Build 53, Zac 12-16: "ghosts are cool can you do more variations in there?") nine ghosts, every one of them still a chord tone, on the other side:
   ECHO an octave up 2 steps later · CANON 2 chord tones up 3 later · HALO both + one more · SHADOW an octave below, on the note · MIRROR the figure
   upside down, a step later · ROUND the same melody coming in again 4 and 8 steps later (a round, like a choir in a hall) · RIPPLE a falling cascade
   of the chord tones below · SPARKLE a glint two octaves up, 4 steps later · CHOIR two chord tones stacked on each note */
/* (Build 80, Zac 12-26, SPARKLE on: "it's absolutely incredible ... but it's happening too often. How do we engage this aspect of the pattern with a rate or a wetness or something to change ... how often it's appearing in the beat") AMOUNT, 1 to 10, ◀▶ on the grabbed box: of every sixteen
   notes struck, how many send their ghosts. 10 = every one (as every preset and save before it). Fewer are spread evenly, never by chance, and the count starts again every four bars, on its first note: the phrase repeats */
const GH_OF = [0, 1, 2, 3, 4, 6, 8, 10, 12, 14, 16], GH_RANK = [0, 8, 4, 12, 2, 10, 6, 14, 1, 9, 5, 13, 3, 11, 7, 15] /* which of the sixteen come in first: each step up keeps every ghost of the one below and adds more */, ghLess = () => !!S.ghost && S.ghAmt < 10;
/* (Build 81, Zac 12-26: "Should ghost notes have amount but also rate? ... is it happening every bar, every 2 bars, 3, 4? ... what if you had a couple set?") TWO GHOSTS, each with its own
   TYPE, AMOUNT and RATE. RATE 1 to 4 BARS: the ghosts sound in one bar of that many, the last one, as a fill does. The second is OFF in every preset and save before it */
const ghLay = () => [[S.ghost, S.ghAmt, S.ghRate], [S.ghost2, S.ghAmt2, S.ghRate2]], ghCyc = () => ghLay().reduce((c, [g, a, r]) => { const w = !g ? 1 : r > 1 ? r : a < 10 ? 4 : 1; let x = c; while (x % w) x += c; return x }, 1);   // ghCyc: the bars until both begin again together
const GHOSTS = ['OFF', 'ECHO', 'CANON', 'HALO', 'SHADOW', 'MIRROR', 'ROUND', 'RIPPLE', 'SPARKLE', 'CHOIR'], GHOST_PLAN = [[], [[2, 'oct', .42]], [[3, 'up2', .44]], [[2, 'oct', .3], [3, 'up2', .34], [5, 'up1', .26]],
  [[0, 'dn', .4]], [[1, 'mir', .38]], [[4, 'same', .36], [8, 'same', .26]], [[1, 'dn1', .34], [2, 'dn2', .27], [3, 'dn3', .21]], [[4, 'oct2', .28]], [[0, 'up1', .26], [0, 'up2', .22]]];
const ghostNote = (m, P, how) => { if (how === 'oct') return fold(m + 12); if (how === 'oct2') return fold(m + 24); if (how === 'dn') return fold(m - 12); if (how === 'same') return m;
  const i = P.indexOf(m); if (i < 0) { for (const d of [12, -12, 24, -24, 36, -36]) if (P.includes(m - d)) return fold(ghostNote(m - d, P, how) + d); return fold(m + 12) }   /* (Build 69) a note an octave or two from the pool (a lifted or hopped note, a leap): its ghost is found from the pool note and moved by the same octaves */ if (how === 'mir') return P[P.length - 1 - i];
  /* (Build 69) any number of chord tones past either end of the pool, stepping on through the chord's own notes (one octave per lap fell below the note on a pool of two octaves); a one- or two-note pool never reads past its end */
  const j = how[0] === 'd' ? i - +how.slice(2) : i + (how === 'up2' ? 2 : 1); return ladder(P, j) };   // dn1 · dn2 · dn3 below · up · up2 above
/* (Build 67 audit) CHANCE's rests for a lane, as one rule for the sound and the pictures: a steady yes or no per step, and the first step never rests.
   Where that would still leave a pass with nothing at all, its first hit plays.
   (Build 72, Zac 12-21: "I'm clicking changes but I'm not hearing them") CHANCE, evenly: each notch rests one more hit in every two passes of the figure (about
   half a rest a bar), the weakest places first (arp.js restOrder) and the beats only from CHANCE 8 — on every groove and every pattern number. rest(p, s):
   step s of the figure, at place p (s tells the two passes apart). It used to be a hash per place: CHANCE 3 to 6 changed nothing, TRIPLET could rest
   nothing at any setting, and some pattern numbers rested beats 2 and 3 first */
const restMemo = {k: '', set: null}, noRest = () => false;
/* (Build 73) was: 71 — CHANCE as it was: each place left to its own coin, the same places every pass, a pass that would rest all its hits keeping its first */
const wasMemo = {k: '', a: -1};
function chanceWas(ln, own, id) { const ch = S.chance || 0, sd = S.machSeed % 997, r0 = p => p !== 0 && hashU(p * 3 + 1 + sd) < ch * .035, hits = !own ? ln.hits : MM[id] && MM[id].steps ? MM[id].steps(machState(id, ln.n).r, ln.n) : null; if (!hits || hits[0]) return r0;
  const k = ch + ':' + sd + ':' + hits.join(''); if (wasMemo.k !== k) { wasMemo.k = k; wasMemo.a = hits.every((h, p) => !h || r0(p)) ? hits.indexOf(1) : -1 } const a = wasMemo.a; return p => p !== a && r0(p) }
/* (Build 78) CHANCE as Build 72 to 77 counted it (a CHANCE kept then that no new number matches plays it until CHANCE is turned, see chSettle): notches 1 to 7 rested the weak places alone, so a figure of beats rested nothing below 8 */
const rest72 = {k: '', set: null};
function chance72(ln, own, id) { const ch = S.chance || 0; if (!ch) return noRest; if (S.was) return chanceWas(ln, own, id);
  const n = ln.n, grid = R.PATTERNS[S.pattern].grid, hits = !own ? ln.hits : MM[id] && MM[id].steps ? MM[id].steps(machState(id, n).r, n) : null, k = ch + ':' + n + ':' + grid + ':' + (ln.poly ? 1 : 0) + ':' + (hits ? hits.join('') : '*');   // (a machine that picks its own steps: only one that can list them rests its hits; the rest rest places)
  if (rest72.k !== k) { const beat = p => !ln.poly && n === grid ? R.accent(grid, p) >= .9 : p % 4 === 0, weak = [], strong = [];
    for (const p of R.restOrder(n)) if (p && (!hits || hits[p])) (beat(p) ? strong : weak).push(p);
    const order = []; for (const p of weak) order.push(n + p, p); for (const p of strong) order.push(n + p, p);   // the second pass first: CHANCE 1 rests one hit in every other pass
    const w = Math.min(ch, order.length, 2 * weak.length), set = new Set(order.slice(0, ch < 8 ? w : Math.min(order.length, Math.min(7, 2 * weak.length) + ch - 7)));
    if (hits) for (const b of [0, n]) if (hits.every((h, p) => !h || set.has(b + p))) set.delete(b + hits.indexOf(1));   // (from 8 one more a notch, a beat once the weak places are all resting · a pass never rests all its hits)
    rest72.k = k; rest72.set = set }
  const set = rest72.set; return (p, s) => set.has((Math.floor((s === undefined ? p : s) / n) & 1 ? n : 0) + p) }
/* (Build 78, Zac 12-25: "all dials need to do something and be heard right when you start turning. just like any hardware") CHANCE rests the hits that
   really sound: each notch one more, the weakest places first and then the beats, with no wait for CHANCE 8 (a figure of beats, COMPLEXITY 1 and 2, rested
   nothing from 1 to 7). The hits are the groove's, a machine's that lists them, or, for every other machine that writes its own rhythm, the places a fresh
   copy of it sounds pass by pass (TUNE's notes sat on places the old order never reached, so no notch rested one); away from a machine's HOME, the places of
   the bar COMPLEXITY really plays (a rest on a note it leaves out was not heard: BOUNCE at COMPLEXITY 2, MUNICH, GRID and FUGUE below HOME).
   A figure with fewer than ten hits to rest in two passes counts its rests over four, eight or sixteen passes (as many as sixteen bars and its phrase hold:
   a phrase of nine passes takes eight, and starts the count again on its line), so every
   notch still rests one more; on a figure of one or two notes a pass's first note rests last of all, never on the first pass (the way a trig condition
   plays a step on some passes of a cycle and not others) */
const hitMemo = new Map();   // (one fresh copy per figure and count, kept: asked anew on every step it cost a whole machine's run)
function chanceHits(ln, own, id, P) { const n = ln.n; if (!own) return Array(P).fill(ln.hits); const M = MM[id]; if (!M) return null; const L = lanesNow(), pb = barSteps(L), h = S.user ? 0 : cxHome(id, n, pb), figA = figOn(own), shaped = !!h && (S.cx !== h || !!figA);
  if (M.steps && !shaped) return Array(P).fill(M.steps(machState(id, n).r, n));
  const Pl = pool(), d = drf(), phl = phraseSteps(L), m = phl && !d ? Math.max(P, Math.floor(phl / n)) : Math.max(8, P), k = [id, S.machSeed, n, d, S.engine, S.rate, S.pattern, S.cx, h, figA ? 1 : 0, S.plen, S.kb78, S.line, Pl.join()].join('|'); if (!Pl.length) return null;
  let e = hitMemo.get(k); if (!e || e.m < m) { const r = {}, T = Math.ceil(m * n / pb) * pb, wr = Array(T).fill(null); M.init(r, S.machSeed, n);   // (one run of the copy serves every count: sixteen passes only where sixteen are asked)
    for (let t = 0; t < T; t++) { const Pk = kbTurn(Pl, t, n, M, r); M.tick(r, t, n, d, true, Pk); const q = M.out(r, t, t % n, Pk, n, d); if (q && (q.notes.length || q.second !== undefined)) wr[t] = q }
    if (shaped) { const fs = figSteps(figAll(figA, L.grid), L, pb), no = Array(pb).fill(false); for (let b = 0; b < T; b += pb) cxShape(wr.slice(b, b + pb), no, pb, L.grid, S.cx, h, barOf(b, pb, phraseSteps(L)), Pl, fs).forEach((x, j) => { wr[b + j] = x ? x.o : null }) }   // (away from HOME: the bar COMPLEXITY really plays, cxShape, as emitStep shapes it — a rest on a note it leaves out was not heard)
    if (hitMemo.size > 64) hitMemo.clear(); e = {m, by: {}, pass: Array.from({length: m}, (_, q) => Array.from({length: n}, (_, p) => wr[q * n + p] ? 1 : 0))}; hitMemo.set(k, e) }
  if (e.by[P]) return e.by[P];
  const lo = shaped && S.cx < h; return e.by[P] = Array.from({length: P}, (_, b) => Array.from({length: n}, (_, p) => { let a = lo ? 1 : 0; for (let q = b; q < m; q += P) a = lo ? a & e.pass[q][p] : a | e.pass[q][p]; return a })) }   // (below HOME, the places every pass of a count keeps: a rest on a note one pass leaves out only thinned that bar, and another note fell silent in its place)
const passOrder = P => [1, 0].flatMap(o => [...Array(P / 2).keys()].map(k => [2 * k + o, P > 2 ? parseInt(k.toString(2).padStart(Math.log2(P / 2), '0').split('').reverse().join(''), 2) : 0]).sort((x, y) => x[1] - y[1]).map(x => x[0]));   // the passes a place rests on, one more each notch: the second pass first (heard in the first two bars), the other odd ones, then the even (P 2: 1 0 · P 4: 1 3 0 2 · P 8: 1 5 3 7 0 4 2 6)
function chanceRests(ln, own, id) { const ch = S.chance || 0; if (!ch) return noRest; if (S.chLock) return chance72(ln, own, id);   // (a was: 71 row kept its per-place coin, chanceWas, only until CHANCE is turned)
  const n = ln.n, grid = R.PATTERNS[S.pattern].grid, ph = phraseSteps(lanesNow()), m = ph ? Math.max(1, Math.round(ph / n)) : 0, win = Math.max(2, Math.floor(16 * barSteps(lanesNow()) / n)), top = Math.min(16, m ? Math.max(2, 2 ** Math.floor(Math.log2(m))) : 16, 2 ** Math.floor(Math.log2(win))), beat = p => !ln.poly && n === grid ? R.accent(grid, p) >= .9 : p % 4 === 0;
  let P = 2, hits = chanceHits(ln, own, id, P); const count = H => H ? H.reduce((a, h) => a + Math.max(0, h.reduce((c, x) => c + (x ? 1 : 0), 0) - 1), 0) : 2 * (n - 1);
  while (P < top && count(hits) < 10) { P *= 2; hits = chanceHits(ln, own, id, P) }
  const k = ch + ':' + n + ':' + grid + ':' + (ln.poly ? 1 : 0) + ':' + P + ':' + (hits ? hits.map(h => h.join('')).join('/') : '*');
  if (restMemo.k !== k) { const weak = [], strong = [], po = passOrder(P), f = hits ? hits.map(h => h.findIndex(x => x)) : null, can = (b, p) => !hits || (!!hits[b][p] && p !== f[b]);
    for (const p of R.restOrder(n)) if (p && po.some(b => can(b, p))) (beat(p) ? strong : weak).push(p);
    const order = []; for (const p of weak.concat(strong)) for (const b of po) if (can(b, p)) order.push(b * n + p);
    if (hits && order.length < 10) for (const b of po) if (b && f[b] >= 0) order.push(b * n + f[b]);   // (a pass's first note, last of all)
    // (never the very first: SELECT always sounds, and a short LENGTH phrase never falls silent)
    const set = new Set(order.slice(0, ch));   // (a pass's first note rests only there: a pass never rests all its hits before that, a single step lit off step 1 too, which never rested at all)
    restMemo.k = k; restMemo.set = set; restMemo.P = P }
  const set = restMemo.set, Q = restMemo.P; return (p, s) => set.has((((Math.floor((s === undefined ? p : s) / n)) % Q + Q) % Q) * n + p) }
/* (Build 78) a CHANCE kept before Build 78 (no dial78rhythm on it) comes back at the number that rests the very same places on the new count, pass for pass
   (on most figures the same number; where the old count waited for 8, a lower one, OFF where it rested nothing), or else at the number that plays the very
   same notes over 64 bars (a rest the old count put where nothing sounds was never heard). Where no number does (a figure of beats kept
   at 9 rested its second note every bar), or where the hits move as it plays (EUCLID with LIFE), it keeps the old count (chLock) until CHANCE is turned; so does
   a was: 71 row with CHANCE on (its coin per place: LOW CLOUD 2 rested the same places at 1 to 10), which turned plays the count every other preset plays */
function chSettle() { if (!S.chOld) return; S.chOld = false; S.chLock = false; const ch = S.chance || 0; if (!ch) return; if (S.was) { S.chLock = true; return } const L = lanesNow(), ln = L.lanes[0], n = ln.n, id = R.DIRECTIONS[S.dir].id, own = MM[id] ? machOwn(id, n) : false, still = !mst.key, vs = [ch, ...Array.from({length: 11}, (_, i) => i).filter(x => x !== ch)];
  try { const was = chance72(ln, own, id); let best = -1; const low = own && S.cx < cxHome(id, n, barSteps(L));   // (low: below HOME the same places are not yet the same notes, cxBar's thin: only the notes tell)
    if (!low && !(own && MM[id].steps && drf() > 0)) for (const v of vs) { S.chance = v; const now = chanceRests(ln, own, id); let d = 0;
      for (let s = 0; s < 16 * n && !d; s++) if (was(s % n, s) !== now(s % n, s)) d++;   // (every place of sixteen passes first: the same places, the same notes)
      if (!d) { best = v; break } }
    if (best < 0) { const sig = b => JSON.stringify(simNotes(b).notes); S.chance = ch; S.chLock = true; const w8 = sig(8), w64 = sig(64); S.chLock = false;   // (else the notes heard: a place rested where nothing sounds is not heard, so an old 3 that rests the new 2's notes loads at 2 — over 64 bars, a dry run as tanMoved's)
      for (const v of vs) { S.chance = v; if (sig(8) === w8 && sig(64) === w64) { best = v; break } } }
    S.chance = best < 0 ? ch : best; S.chLock = best < 0 } catch (e) { S.chance = ch; S.chLock = true }
  if (still) for (const k in mst) if (k === 'key') mst.key = ''; else delete mst[k] }
/* (Build 69) LENGTH: a phrase of 1, 2, 4 or 8 bars — above 1 the lanes, the note picker and a LOCKED machine start again on the phrase line, so it comes round exactly (DRIFT up still evolves it); at 1 none of this runs.
   (Build 72, Zac 12-21, approved: "LENGTH = a turnaround"): the bars repeat as they are, and only the phrase's last bar turns round — its last one or two weak notes step home */
const PLENS = [1, 2, 4, 8];
/* (Build 81) the GHOSTS panel: ▲▼ the line, ◀▶ its value (TYPE goes round, AMOUNT and RATE stop at their ends). A finger: a line's left or right half, or AMOUNT's own steps */
const GH_KEYS = ['ghost', 'ghAmt', 'ghRate', 'ghost2', 'ghAmt2', 'ghRate2'], GH_Y = [90, 101, 112, 136, 147, 158], GH_X = 78, GH_W = 113.5;
function ghTurn(i, d) { const k = GH_KEYS[i], t = i % 3, on = S[GH_KEYS[i - t]]; if (t === 0) { S[k] = (S[k] + d + GHOSTS.length) % GHOSTS.length; return } if (!on) { toast('PICK A GHOST FIRST'); return }
  const top = t === 1 ? 10 : 4, v = clamp(S[k] + d, 1, top); if (v === S[k]) toast(t === 1 ? d > 0 ? 'EVERY NOTE' : 'LEAST' : d > 0 ? 'ONE BAR IN 4' : 'EVERY BAR'); S[k] = v }
function ghKey(k, rep) { if (k === 'up' || k === 'down') { const v = S.ghSel + (k === 'down' ? 1 : -1); S.ghSel = rep ? clamp(v, 0, 5) : (v + 6) % 6 } else if (!rep || S.ghSel % 3) ghTurn(S.ghSel, k === 'right' ? 1 : -1) }
function ghTap(px, py) { if (py < 78 || py > 178) return false; const i = GH_Y.findIndex(y => py >= y - 1.5 && py < y + 9.5); if (i < 0 || px < GH_X) return true; S.ghSel = i; const x0 = GH_X + 46; if (px < x0 - 6) return true;
  if (i % 3 === 1 && S[GH_KEYS[i - 1]] && px >= x0 && px <= x0 + 60) { S[GH_KEYS[i]] = clamp(Math.ceil((px - x0) / 6), 1, 10); return true } ghTurn(i, px > x0 + 30 ? 1 : -1); return true }
const barSteps = L => Math.round(L.grid / R.RATES[S.rate].mul), phraseSteps = L => S.plen > 1 ? barSteps(L) * S.plen : 0;   // (Build 69) the arp's steps in a bar, in a phrase (0: no phrase)
const stepIn = (s, len) => { const ph = phraseSteps(lanesNow()); return (ph ? s % ph : s) % len };   // (Build 69) where step s stands in a figure of len steps
const phraseHome = pk => { pk.i = 0; pk.walk = 0; pk.seed = 1234567; pk.bag = null; pk.onceKey = null; pk.tw = undefined };   // (Build 69) the note picker as on a fresh start · (Build 77) the turn's mark too (see phraseXf): the last run's stayed, and the first phrase after it could lose its turn
/* (Build 72) THE FIGURE FROM ITS BEGINNING (see figPend): the note picker as PLAY starts it, DRIFT's morphs of a plain direction undone, the machine back to
   the loop it started from — its pattern number's, or the loop a save brought back */
function figHome() { phraseHome(picker); picker.root = bassRoot(); LEAK.leak = Array(64).fill(0); LEAK.at = -1;
  if (mst.key && mst.h) { mst.r = JSON.parse(mst.h); delete mst.clk; delete mst.sn; delete mst.ph } else mst.key = '' }
/* (Build 72) steps planned but not yet heard, taken back to be planned again (a new sound, the OCTAVE JUMP, a pattern change, ARCADE's far road): the
   clock and the note picker as they stood on step i; a restart planned among them is planned again; the ghosts those steps sent are taken back, and the
   ghosts of earlier steps that fall among them sound again */
function stepBack(i) { const e = stepLog[i]; redo = stepLog.slice(i).map(x => x.nt).concat([nextT]);   /* (Build 78, the clock law: "nothing but the player moves the grid") A STEP PLANNED AGAIN KEEPS ITS PLACE: a step planned before a new tempo took over keeps its own length (it was planned on from at the new one: the arp sat up to 40 ms off the drums until STOP) */ nextT = e.nt; stepNo = e.rs ? e.rs.n : e.n;   /* (Build 78) a step that started the figure again: from the step it was, as the first time (the PAD held on its old count was measured on the new one, and lost a move) */ picker.i = e.pi; picker.walk = e.pw; picker.seed = e.ps; picker.bag = e.pb ? e.pb.slice() : null; picker.root = !!e.pr; picker.gc = e.gc || null; barNo = e.bar; chordBars = e.cb || 0; bassSt = e.bh || null; bassLog = bassLog.filter(q => q.t < e.t - 1e-4);
  const r = stepLog.slice(i).find(x => x.rs); if (r) { const o = JSON.parse(r.rs.m); for (const q in mst) delete mst[q]; Object.assign(mst, o); Object.assign(LEAK, JSON.parse(r.rs.l)); figPend = true }
  if (picker.gq) { const t = e.t - 1e-4; picker.gq = picker.gq.filter(g => g.src < t); for (const g of picker.gq) if (g.at >= t) g.done = false }
  stepLog.length = i }
/* (Build 78) the sequencer back to the first step not yet heard, when what was planned is taken back and not planned again at once (a stop with ARCADE's long plan, the page hidden): a resume goes
   on from the music as it was heard, its chord and its bar */
function stepHeard() { const now = au.now(), k = stepLog.findIndex(x => x.t > now && x.nt !== undefined); if (k < 0) return; const e = stepLog[k]; stepBack(k); if (autoRun()) S.slot = clamp(e.slot, 0, S.slots.length - 1) }
/* (Build 69) a phrase's bars: the first states the figure · T: its last one or two notes step toward home. (Build 72) Every other bar plays the figure as it is: the
   answers that moved a whole bar a chord tone up (A), turned it upside down (B) or lifted half of it an octave (L) are gone — a bass sounded a chord that was not there */
const PHRASE = {2: ['', 'T'], 4: ['', '', '', 'T'], 8: ['', '', '', '', '', '', '', 'T']};
const toneStep = (m, s, P) => { const pc = new Set(P.map(pcOf)); let x = m, k = Math.abs(s); for (let g = 0; k > 0 && g < 96; g++) { x += Math.sign(s); if (pc.has(pcOf(x))) k-- }
  while (x > P[P.length - 1] + 24) x -= 12; while (x < P[0] - 12) x += 12; x = fold(x); return S.engine === 0 ? bassFloor(x) : x };   // (Build 69) s chord tones up (or down) from m
const runNote = (k, P) => { const id = dirId(), n = P.length, t = /^(random|shuffle|once|walk|chord)$/.test(id) ? lowOf(P, 4) : MM[id] || id === 'order' ? 0 : R.cycle(id, n)[0], m = t < n / 2 ? ladder(P, t + 1 + k) : ladder(P, t - 1 - k); return S.engine === 0 ? bassFloor(m) : m };   // (Build 69) a run of chord tones k notes from its end, which lands beside the note the figure starts on
const bassLow = (n, L, P) => ns => (S.engine === 0 || ((labPage() ? labTweak(labPage()).mono : monoNow()) && ns.every(m => m < P[0] + 12))) && remHits(n, L, true) === 0;   // (Build 69) the bar's first hit on a bass, or on a MONO line in its lowest octave
const remHits = (n, L, before) => { const ln = L.lanes[0], pb = barSteps(L), ph = phraseSteps(L), did = R.DIRECTIONS[S.dir].id, own = !!MM[did] && machOwn(did, ln.n), mh = own && MM[did].steps ? MM[did].steps(machState(did, ln.n).r, ln.n) : null, rest = chanceRests(ln, own, did); let c = 0; for (let k = before ? n - n % pb : n + 1; k < (before ? n : n - n % pb + pb); k++) { const z = ph ? k % ph : k, p = z % ln.n; if ((mh ? mh[p] : ln.hits[p] || own) && !rest(p, z)) c++ } return c };   // (Build 69) the hits still to come in step n's bar
const idxNear = (m, P) => { let b = 0; for (let i = 1; i < P.length; i++) if (Math.abs(P[i] - m) < Math.abs(P[b] - m)) b = i; return b };
function phraseXf(ns, b, q, pb, P, tail, low, pk) { const w = (PHRASE[S.plen] || [])[b]; if (!w || !P.length || (q <= 0 && (S.lnLock || tail().length !== 1)) || (low && low(ns))) return ns;   // (Build 69) low: a bass line's downbeat keeps the pitch the figure gave it (an answer must not sound like a new chord) · (Build 78) a bar of one note on the bar line turns that note, as a turnaround does (it had nothing to turn: on EVENING STATION LENGTH 1, 2, 4 and 8 were one sound); a save kept before Build 78 with LENGTH on keeps the old turn (lnLock) until LENGTH is turned
  /* (Build 72) the turn: the bar's last one or two notes that sound, the weak ones (a beat keeps its note) — or, where both are beats, the very last; tail: the places
     in the bar still to sound, this one first. A note that would turn into itself steps a chord tone down: the turn is always heard */
  const tl = tail(); if (!(w.includes('T') && tl.length <= 2)) return ns;
  const bt = y => { const x = y * R.RATES[S.rate].mul, g = R.PATTERNS[S.pattern].grid; return Math.abs(x - Math.round(x)) < 1e-9 && R.accent(g, Math.round(x) % g) >= .9 }, bar = pk ? pk.tb : null;
  if (bt(q) && !(tl.length === 1 && !(pk && pk.tw === bar))) return ns; if (pk && !bt(q)) pk.tw = bar;
  const r = ns.length === 1 ? [runNote(tl.length - 1, P)] : ns.map(m => toneStep(m, -1, P)); return r.length === 1 && r[0] === ns[0] ? [toneStep(ns[0], -1, P)] : r }
/* (Build 73) was: 71 — LENGTH's answers as they were, for the rows that were loved with them: A the bar a chord tone up · B upside down · L its second half an octave up · T its last
   two notes step home. n: the step · a bass line's downbeat keeps its pitch (bassLow) */
const PHRASE_WAS = {2: ['', 'AT'], 4: ['', 'A', 'L', 'AT'], 8: ['', 'A', '', 'AL', '', 'B', 'L', 'AT']};
function phraseWas(ns, n, L, P) { const pb = barSteps(L), q = n % pb, w = (PHRASE_WAS[S.plen] || [])[Math.floor(n % phraseSteps(L) / pb)]; if (!w || !P.length || bassLow(n, L, P)(ns)) return ns;
  const ns0 = ns, up = w.includes('A'); if (up || w.includes('B')) ns = ns.map(m => { const i = up ? -1 : P.indexOf(m); return i >= 0 ? P[P.length - 1 - i] : toneStep(m, up ? 1 : -1, P) });
  if (w.includes('L') && q >= pb / 2) ns = ns.map(m => m + 12 <= Math.min(108, P[P.length - 1] + 12) ? m + 12 : m);
  if (w.includes('T') && q > 0) { const k = remHits(n, L); if (k < 2) ns = ns.length === 1 ? [runNote(k, P)] : ns0.map(m => toneStep(m, -1, P)) }
  return ns }
/* (Build 72) the places of step n's bar that still sound, from n on: the groove's hits CHANCE leaves — or what a machine that picks its own steps plays, run ahead on a copy of its memory */
function barTail(n, L, P) { const ln = L.lanes[0], pb = barSteps(L), ph = phraseSteps(L), end = n - n % pb + pb, did = R.DIRECTIONS[S.dir].id, own = !!MM[did] && machOwn(did, ln.n), rest = chanceRests(ln, own, did), out = [];
  if (!own) { for (let k = n; k < end; k++) { const z = ph ? k % ph : k, p = z % ln.n; if (ln.hits[p] && !rest(p, z)) out.push(k % pb) } return out }
  const cxH = S.user ? 0 : cxHome(did, ln.n, pb), figA = figOn(own);
  if (cxH && (S.cx !== cxH || figA)) { const c = cxBar(did, n, P, ln, L, ph, rest, cxH, figAll(figA, L.grid)).out; for (let k = n; k < end; k++) { const z = ph ? k % ph : k; if (k === n || (c[k % pb] && !rest(z % ln.n, z))) out.push(k % pb) } return out }   // (Build 75) COMPLEXITY rests or adds notes: the turn falls on the last ones that really sound
  const lk = ph && !drf(), M = MM[did], d = drf(), st = deep(machState(did, ln.n)), hd = t => { const z = ph ? t % ph : t; return !rest(z % ln.n, z) }; out.push(n % pb);
  for (let k = n + 1; k < end; k++) { const t = lk ? k % ph : k; advance(st, t, ln.n, (r, tt) => M.tick(r, tt, ln.n, d, hd(tt), kbTurn(P, tt + k - t, ln.n, M, r))); const z = ph ? k % ph : k; if (hd(k) && M.out(st.r, t, z % ln.n, kbTurn(P, k, ln.n, M, st.r), ln.n, d)) out.push(k % pb) } return out }
/* (Build 71) EVOLUTION 0–10, the subtle way: once you know the pattern, one thing in a bar is different — a note moved to the neighbouring chord tone or its octave, one quiet chord tone on an empty weak step, an accent moved, one note a little shorter or longer — and the bar after is home again. Never a stutter, a roll, a fill or a new rhythm. EVO_Q bars in 16 vary; the downbeat is never touched; the integer hash of bar, step and VARIATION decides */
/* (Build 72, Zac 12-21: "I'm clicking changes but I'm not hearing them") EVOLUTION 1 is four bars in sixteen, each notch one bar more (14 at 10), and those bars
   are spread evenly over the sixteen — so its first touch comes within the first four bars. EVOLUTION 1 used to touch one bar in sixteen, first heard after
   twelve; 1, 2 and 3 all waited that long */
const EVO_Q = [0, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14];
const EVO_WAS = [0, 1, 1.5, 2, 4, 5, 6, 8, 10, 12, 14];   // (Build 73) was: 71 — the bars in 16 EVOLUTION touched then (1.5: one, then two), picked over the whole sixteen
const evoMemo = {k: '', bars: {}, blocks: {}};
/* (Build 76, Zac 12-24: "I'm on chord, and I have variation highlighted. I'm selecting all types of numbers, and I don't really know what's changing") CHORD plays every note at once, so a touch that
   steps the notes to the next chord tone only stacked the same chord another way. On CHORD, VARIATION is how a player's hands take the chord, the same every bar or two:
   seven ways of voicing it, one after the other (CH_HOW: the whole chord under a moving top note · low note, then the chord · lower half, upper half · the chord, answered by single notes ·
   inversions · outer notes, inner notes · one long, the rest short and soft), each with seven top lines (CH_TOP, steps of the scale; 0 = the chord's own top note), and from 51 on again with
   the accents between the beats. A bar with one or two chords in it gets seven other ways (CH_FEW) and its line runs over up to four bars.
   LIFE, in the bars it picks: a chord's top note steps to its neighbour, a chord plays its upper half alone, or a single high note answers in a gap.
   chNew: off on a preset kept before Build 76 with LIFE or VARIATION on, until one of the two is turned */
const CH_HOW = ['all', 'stride', 'split', 'call', 'inv', 'shell', 'long'], CH_FEW = ['all', 'open', 'inv', 'dbl', 'deep', 'shell', 'mid'], CH_TOP = [[0, 1, 2, 1], [0, -1, 0, 1], [0, 2, 1, -1], [1, 0, -1, 0], [2, 1, 0, 0], [0, 0, 1, 2], [-1, 0, 1, 0]];
const chordHands = () => S.chNew && dirId() === 'chord';
function chordBar(bar, L, tk, on, v) { const pb = barSteps(L), ph = phraseSteps(L), ln = L.lanes[0], rest = chanceRests(ln, false, ''), at = {}, mul = R.RATES[S.rate].mul, beat = q => { const x = q * mul; return Math.abs(x - Math.round(x)) < 1e-9 && R.accent(L.grid, Math.round(x) % L.grid) >= .9 };
  const at0 = q => { const z = ph ? (bar * pb + q) % ph : bar * pb + q, p = z % ln.n; return !ln.hits[p] ? 0 : rest(p, z) ? -1 : 1 }, all = [...Array(pb).keys()], hs = all.filter(q => at0(q) === 1), few = hs.length < 3;
  if (tk > 1) { const i = tk - 2, how = (few ? CH_FEW : CH_HOW)[i % 7], line = CH_TOP[Math.floor(i / 7) % 7], off = i >= 49, first = hs.map((q, j) => !j || (q >= pb / 2 && hs[j - 1] < pb / 2)), sings = (j) => how === 'stride' || how === 'call' ? !first[j] : how === 'split' || how === 'shell' ? j % 2 === 1 : true;
    const nS = Math.max(1, hs.filter((q, j) => sings(j)).length), b0 = (bar % Math.max(1, Math.min(4, Math.ceil(4 / nS)))) * nS; let k = 0;
    hs.forEach((q, j) => { const c = {}, m = sings(j) ? line[(b0 + k++) % 4] : 0; let gt = 1, vl = 1;
      if (how === 'inv') c.inv = m; else if (how === 'mid') c.mid = m || 1; else c.top = m;
      if (how === 'stride') { if (first[j]) { c.part = 'low1'; gt = 1.5 } else c.part = 'rest' } else if (how === 'split') c.part = j % 2 ? 'high' : 'low'; else if (how === 'call') { if (first[j]) gt = 1.6; else { c.part = 'top'; vl = 1.12 } }
      else if (how === 'shell') { c.part = few ? 'outer' : j % 2 ? 'outer' : 'inner'; if (few) c.top = line[(b0 + j) % 4] } else if (how === 'long') { if (first[j]) gt = 2.2; else { c.part = 'high'; vl = .62; gt = .6 } } else if (how === 'open' || how === 'dbl' || how === 'deep') c.part = how;
      if (off && !few) vl *= beat(q) ? .58 : 1.3; if (off && few) c.inv = (c.inv || 0) + 1;
      at[q] = {cv: c, gt, vl} }) }
  if (on) { const lq = LIFE_Q[v], cnt = lq ? lq[1] : 1, key = lq ? 1 + Math.floor(bar / 2) : bar, sd = S.machSeed + 1000 * (tk - 1), h = (q, s) => hashI(key * 64 + q, s, sd), sl = Math.max(1, Math.round((L.grid === 12 ? 1 : 2) / mul)), used = new Set();
    for (let g = 0; g < cnt; g++) { const r = h(g, 0xE81), gaps = all.filter(q => q && q % sl === 0 && at0(q) === 0 && !used.has(q)), c = hs.filter(q => (q || hs.length < 2) && !used.has(q));
      if ((g % 3 === 2 || !c.length) && gaps.length) { const q = gaps[Math.floor(r * gaps.length)]; used.add(q); at[q] = {add: .62, pick: .99, up: 1}; continue }
      if (!c.length) break; const q = c[Math.floor(r * c.length)], t = at[q] || {cv: {}, gt: 1, vl: 1}, d = h(g, 0xE85) < .5 ? 2 : 1; used.add(q);
      at[q] = g % 3 === 1 ? Object.assign({}, t, {cv: Object.assign({}, t.cv, {part: 'high', inv: (t.cv.inv || 0) + 1})}) : Object.assign({}, t, {cv: Object.assign({}, t.cv, {top: (t.cv.top || 0) + ((t.cv.top || 0) > 1 ? -d : d)})}) } }
  return {gate: 1, at, fill: false} }
/* a step of the scale from m, never onto a note a half step above one of the chord's */
function scaleStep(m, s, P) { const kp = new Set((S.mode ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11]).map(k => (k + S.key) % 12)), pc = new Set(P.map(pcOf)); let x = m, k = Math.abs(s); for (let g = 0; k > 0 && g < 24; g++) { x += Math.sign(s); const c = pcOf(x); if (pc.has(c) || (kp.has(c) && !pc.has((c + 11) % 12))) k-- } return x }
function chordVoice(ns, cv, P) { const top = Math.min(108, P[P.length - 1] + 12), bot = Math.max(S.engine === 0 ? 28 : 21, P[0] - 12); let a = ns.slice().sort((x, y) => x - y); const n = a.length, h = n >> 1;
  if (cv.inv) { const b = a.map(m => toneStep(m, cv.inv, P)); if (b.every(m => m >= bot && m <= top)) a = b }
  if (n === 1) { const m = scaleStep(a[0], cv.top || cv.mid || 0, P), p = S.one78 ? cv.part : '', up = m + 12 <= top, dn = m - 12 >= bot;
    /* (Build 78, Zac 12-25: "all dials need to do something and be heard right when you start turning") ONE NOTE TAKEN EACH WAY: open, doubled, deep and the
       outer notes all came down to the note an octave up, so on a chord of one note VARIATION 5, 6 and 7 played the same. Now open lays it an octave down,
       doubled adds the octave above, deep the octave below, the outer notes are the two octaves either side of it, as a chord's voicing spreads it (Orchid's and Ableton's voicings) · one78: kept before Build 78, as it was, until VARIATION is turned */
    if (p === 'open') return [dn ? m - 12 : up ? m + 12 : m]; if (p === 'dbl') return up ? [m, m + 12] : dn ? [m - 12, m] : [m]; if (p === 'deep') return dn ? (up || m - 24 < bot ? (up ? [m - 12, m] : [m - 12]) : [m - 24, m]) : up ? [m, m + 12, m + 24].filter(x => x <= top) : [m];
    if (p === 'outer' && up && dn) return [m - 12, m + 12];
    return [cv.part && cv.part !== 'low1' && cv.part !== 'low' && up ? m + 12 : m] }
  if (cv.top) { const m = scaleStep(a[n - 1], cv.top, P); if (m <= top) a[n - 1] = m } if (cv.mid) { const i = n === 2 ? 0 : h, m = scaleStep(a[i], cv.mid, P); a[i] = m }
  const p = cv.part; if (p === 'low1') a = [a[0]]; else if (p === 'rest') a = a.slice(1); else if (p === 'low') a = a.slice(0, Math.max(1, h)); else if (p === 'high') a = a.slice(Math.max(1, h)); else if (p === 'top') a = [a[n - 1]]; else if (p === 'outer') a = [a[0], a[n - 1]]; else if (p === 'inner') a = n > 2 ? a.slice(1, -1) : [a[0]];
  else if (p === 'open') { const m = a[n - 2] - 12; a[n - 2] = m >= bot ? m : a[n - 2] + 12 } else if (p === 'dbl') { const m = a[n - 1] + 12; if (m <= 108) a.push(m) } else if (p === 'deep') { const m = a[0] - 12; if (m >= bot) a.push(m); else a[0] += 12 }
  return [...new Set(a)].sort((x, y) => x - y) }
/* (Build 73, Zac 12-22: "I took life up to 10 and variation up to 40. I'm moving up and up and up. I don't hear any difference") On a direction one note in one bar
   was all LIFE ever changed, and VARIATION only moved which one. Now:
   LIFE 1 to 4 is that same gentle touch. From 5 the bars go in twos: the first two of every sixteen are the figure as it is, and LIFE_Q[life] of the other seven pairs
   (the first number) carry that many touches (the second), each an eighth long and the same in both bars, so every change is heard, and heard again.
   VARIATION 2 to 99 are takes: three such touches that stay, in every bar — another version of the figure, with LIFE's on top.
   A touch: the notes of one eighth step two chord tones up or down, or hop an octave, or are played stronger; or an empty eighth gets a quiet chord tone.
   The first (on a take the first two) always moves the pitch. The downbeat is never touched; never a stutter, a roll or a new note length */
const LIFE_Q = {5: [4, 2], 6: [5, 2], 7: [5, 3], 8: [6, 3], 9: [6, 4], 10: [7, 4]};
function eighths(at, bar, L, count, key, sd, moves) { const pb = barSteps(L), ph = phraseSteps(L), ln = L.lanes[0], mul = R.RATES[S.rate].mul, sl = Math.max(1, Math.round((L.grid === 12 ? 1 : 2) / mul)), rest = chanceRests(ln, false, ''), h = (k, s) => hashI(key * 64 + k, s, sd);
  const at0 = q => { const z = ph ? (bar * pb + q) % ph : bar * pb + q, p = z % ln.n; return !ln.hits[p] ? 0 : rest(p, z) ? -1 : 1 }, beat = k => R.accent(L.grid, Math.round(k * sl * mul) % L.grid) >= .9;   // 1: sounds · 0: empty · -1: CHANCE rests it (never filled)
  const slots = [...Array(Math.ceil(pb / sl)).keys()].slice(1).map(k => [k, h(k, 0xE73) * (beat(k) ? 1.6 : 1)]).sort((a, b) => a[1] - b[1]); let g = 0;
  for (const [k] of slots) { if (g >= count) break; const qs = [...Array(sl).keys()].map(j => k * sl + j).filter(q => q < pb); if (qs.some(q => at[q])) continue;
    const hs = qs.filter(q => at0(q) === 1), es = qs.filter(q => at0(q) === 0), r = h(k, 0xE75), kind = g < moves || r < .65 ? 'move' : es.length ? 'add' : beat(k) ? 'move' : 'acc';
    if (!hs.length && !(es.length && g >= moves)) continue; g++;
    if (kind === 'add' || !hs.length) at[es[0]] = {add: .6, pick: h(k, 0xE77)}; else if (kind === 'acc') at[hs[0]] = {acc: 1};
    else { const up = h(k, 0xE79) < .5 ? 1 : -1, t = h(k, 0xE7B) < .24 ? {hop: 12 * up} : {nb: 2 * up}; hs.forEach(q => { at[q] = t }) } }
  return at }
/* a take never sounds like the one before or after it: a slow figure has few eighths to touch, so an odd number tries again until it differs from both its neighbours.
   Where a bar holds only a few notes the take is a phrase of two or four bars */
function takeAt(at, bar, L, tk) { const pb = barSteps(L), ln = L.lanes[0], ph = phraseSteps(L), few = [...Array(pb).keys()].filter(q => q && ln.hits[(ph ? (bar * pb + q) % ph : bar * pb + q) % ln.n]).length, key = bar % (few < 3 ? 4 : few < 5 ? 2 : 1);
  const mk = (v, j) => eighths({}, bar, L, 3, key, 7919 + v + 100 * j, 2), sig = o => JSON.stringify(o, (k, v) => k === 'pick' ? Math.floor(v * 4) : v), q = tk % 2 ? [sig(mk(tk - 1, 0)), sig(mk(tk + 1, 0))] : [];
  let o = mk(tk, 0); for (let j = 1; j < 9 && q.includes(sig(o)); j++) o = mk(tk, j); return Object.assign(at, o) }
const lifeQ = () => wasLife() || machOn() ? null : LIFE_Q[evv()];   // (Build 73) LIFE 5 and up on a direction, moved there by hand on a was: 71 row too
function evoBlock(B) { const k = [evv(), takeN(), S.machSeed, S.plen, S.lnLock ? 1 : 0, S.pattern, userSig(), S.cx, S.poly, S.rate, S.chance, S.chLock ? 1 : 0, S.dir, S.was, S.chNew].join(); if (evoMemo.k !== k || Object.keys(evoMemo.bars).length > 512) { evoMemo.k = k; evoMemo.bars = {}; evoMemo.blocks = {} }
  if (evoMemo.blocks[B]) return evoMemo.blocks[B]; const v = evv(), sd = S.machSeed, Lp = S.plen, pick = [], w = b => Lp > 1 ? (b % Lp === Lp - 1 ? 3 : b % Lp ? 2 : 1) : b % 4 === 3 ? 3 : b % 2 ? 2 : 1;
  if (lifeQ()) { const vary = new Set(), c = LIFE_Q[v][0]; for (let g = 0; g < c; g++) { const lo = 1 + Math.floor(g * 7 / c), hi = 1 + Math.floor((g + 1) * 7 / c); let b = lo; for (let x = lo; x < hi; x++) if (hashI(8 * B + x, 0xE71, sd) < hashI(8 * B + b, 0xE71, sd)) b = x; vary.add(16 * B + 2 * b).add(16 * B + 2 * b + 1) }
    return evoMemo.blocks[B] = {fill: new Set(), vary} }   // (Build 73) from LIFE 5: pairs of bars, one from each stretch of the seven
  for (let b = 16 * B; b < 16 * B + 16; b++) if (b % 8) pick.push(b);
  if (S.was && !chordHands()) { const c = Math.floor(EVO_WAS[v]) + (EVO_WAS[v] % 1 && B % 2 ? 1 : 0); pick.sort((a, b) => hashI(a, 0xE70, sd) / w(a) - hashI(b, 0xE70, sd) / w(b)); return evoMemo.blocks[B] = {fill: new Set(), vary: new Set(pick.slice(0, c))} }
  const want = EVO_Q[v] || 0, vary = new Set(); for (let g = 0; g < want; g++) { const grp = pick.slice(Math.floor(g * pick.length / want), Math.floor((g + 1) * pick.length / want)).sort((a, b) => hashI(a, 0xE70, sd) / w(a) - hashI(b, 0xE70, sd) / w(b)); if (grp.length) vary.add(grp[0]) }   // one bar from each stretch, the phrase's ends liked best
  return evoMemo.blocks[B] = {fill: new Set(), vary} }
function evoBar(bar, L) { const bk = evoBlock(Math.floor(bar / 16)), tk = takeN(), on = bk.vary.has(bar), at = {}; if (!on && tk < 2) return null; if (evoMemo.bars[bar]) return evoMemo.bars[bar]; if (chordHands()) return evoMemo.bars[bar] = chordBar(bar, L, tk, on, evv());
  if (tk > 1) takeAt(at, bar, L, tk);   // (Build 73) the take first, LIFE where it left room
  if (on && lifeQ()) eighths(at, bar, L, lifeQ()[1], 1 + Math.floor(bar / 2), S.machSeed + 1000 * (tk - 1), 1);
  if (!on || lifeQ()) return evoMemo.bars[bar] = {gate: 1, at, fill: false};
  const sd = S.machSeed, pb = barSteps(L), ph = phraseSteps(L), ln = L.lanes[0], mul = R.RATES[S.rate].mul, did = R.DIRECTIONS[S.dir].id, own = !!MM[did] && machOwn(did, ln.n), rest = chanceRests(ln, false, '');
  const acc = q => { const x = q * mul; return Math.abs(x - Math.round(x)) > 1e-9 ? .6 : R.accent(L.grid, Math.round(x) % L.grid) }, h = (q, s) => hashI(bar * 97 + q, s, sd), free = q => q > 0 && !at[q];
  const hit = Array.from({length: pb}, (_, q) => { const z = ph ? (bar * pb + q) % ph : bar * pb + q, p = z % ln.n; return !!((own || ln.hits[p]) && !rest(p, z)) }), hs = hit.flatMap((x, q) => x ? [q] : []), rested = q => { const z = ph ? (bar * pb + q) % ph : bar * pb + q; return !own && !!ln.hits[z % ln.n] && !hit[q] };   // (Build 72) rested: a hit CHANCE rests — EVOLUTION never fills it (CHANCE only ever takes notes away)   // (Build 69) a machine that picks its own steps: any step may sound
  const KIND = ['nb', 'nb', 'nb', 'add', 'add', 'acc', 'acc', 'hop', 'gt'], pickQ = (c, s) => { const wk = c.filter(q => acc(q) < .8), f = wk.length ? wk : c; return f[Math.floor(h(s, 7) * f.length)] };   // (Build 69) weak steps first
  for (let g = 0; g < 16; g++) { const kind = KIND[Math.floor(h(g, 11) * KIND.length)];
    const c = kind === 'add' ? hit.flatMap((x, q) => (own || !x) && free(q) && (S.was || !rested(q)) ? [q] : []) : kind === 'acc' ? hs.filter(q => free(q) && acc(q) < .8) : hs.filter(free);
    if (!c.length) continue; const q = pickQ(c, 13 + g);
    if (kind === 'nb') at[q] = {nb: h(q, 31) < .5 ? 1 : -1}; else if (kind === 'add') at[q] = {add: .38}; else if (kind === 'hop') at[q] = {hop: h(q, 29) < .5 ? 12 : -12}; else if (kind === 'gt') at[q] = {gt: h(q, 19) < .5 ? .85 : 1.15};
    else { at[q] = {acc: 1}; const sb = hs.find(x => x > q && acc(x) >= .9 && free(x)); if (sb !== undefined) at[sb] = {acc: .7} }   // (Build 69) an accent moved: the weak step played full, the next beat softened
    break }   // (Build 71) one touch a bar
  if (MM[did]) for (const q in at) { const t = at[q]; if (!t.add) t.add = .38; if (!t.hop && !t.acc && !t.nb && !t.gt) t.nb = 1 }   // (Build 71) under a machine a touch always lands: a silent step gets the quiet note, a sounding one moves to the next chord tone
  return evoMemo.bars[bar] = {gate: 1, at, fill: false} }

const evoAt = (n, L) => { if (!evoOn()) return null; const pb = barSteps(L), b = Math.floor(n / pb), p = evoBar(b, L); return p ? {t: p.at[n - b * pb] || null, g: p.gate} : null };   // (Build 69) EVOLUTION's touch on step n, and its bar's gate
const evoNote = (tc, n, P) => tc.run !== undefined ? runNote(tc.span - 1 - tc.run, P) : P[lowOf(P, 4) + Math.floor((tc.pick !== undefined ? tc.pick : hashI(n, 23, S.machSeed)) * Math.min(4, P.length))];   // (Build 69) the chord tone an added step plays
const hopOf = (ns, d, P) => { const top = Math.min(108, P[P.length - 1] + 12), bot = Math.max(S.engine === 0 ? 28 : 21, P[0] - 12), ok = s => ns.every(m => m + s >= bot && m + s <= top); return ok(d) ? ns.map(m => m + d) : ok(-d) ? ns.map(m => m - d) : ns };   // (Build 69) an octave hop that stays in reach
/* (Build 79, Zac 12-26: "I really wish that there was like some velocity changes ... Every attack is hitting at 100, and I just think that's super boring and it's not musical") DYNAMICS,
   0 to 10: how far the strikes of a pattern stand apart, in decibels, an even step wider at each click (the first the largest, so 1 is heard). What is accented is what the pattern itself accents:
     the written touch, spread wider (Ableton's Velocity device: Compand; the accents of the machine, the GROOVE's soft steps, GHOSTS) · the metre: the bar's one, its middle, the other beats, then
     what lies between (a drummer's accents and ghosts, Linn's MPC: the feel is swing and velocity, never lateness) · a weak step held over a gap is struck, not ghosted (3-3-2) · a phrase that rises
     to its third quarter and falls back (the KTH performance rules: phrase arch), over LENGTH, or four bars · higher notes a little harder (KTH: high loud) · in a chord the top note sings, the
     inner ones stand back, as a pianist voices it · and a small unevenness, the same every time round (Ableton's Random, but written down).
   Never a random pass, never a moved note. dyNorm brings the whole phrase back to the loudness it had. 0, and every save, song, preset and TEST without it, is Build 78 exactly */
const dyBeat = (g, x) => { const w = Math.abs(x - Math.round(x)) > 1e-6, k = ((Math.round(x) % g) + g) % g; if (w) return -8; if (!k) return 3;
  return g === 12 ? (k === 6 ? 1.5 : k % 3 === 0 ? 1 : k % 3 === 2 ? -3 : -6.5) : g === 14 ? (k === 4 || k === 8 ? 1.5 : k % 2 ? -6.5 : -3) : k === 8 ? 1.5 : k % 4 === 0 ? 1 : k % 2 ? -7 : -3.5 };
const dyBars = () => S.plen > 1 ? S.plen : 4;   // the phrase: LENGTH, or four bars
function dyRaw(m, v, o, n, L, P) { const mul = R.RATES[S.rate].mul, pb = barSteps(L), N = pb * dyBars(), z = ((n % N) + N) % N, x = (z % pb) * mul, ln = L.lanes[0]; let b = dyBeat(L.grid, x);
  if (b < -1 && !MM[dirId()] && !(o && o.ghost) && v > .6) { let gap = 1; while (gap < 8 && !ln.hits[(n + gap) % ln.n]) gap++; if (gap * mul >= 3) b = -1 }
  const u = z / N, arch = u < .625 ? Math.sin(Math.PI / 2 * u / .625) : Math.cos(Math.PI / 2 * (u - .625) / .375), lo = P[0], hi = P[P.length - 1], up = hi > lo ? clamp((m - lo) / (hi - lo), 0, 1) : .5, vr = o && o.vr;
  return (.15 + .085 * S.dyn) * (Math.max(-6, .8 * 20 * Math.log10(Math.max(.05, v))) + b + 6 * arch - 3 + 2.4 * up - 1.2 + (vr === 1 ? 1 : vr === 2 ? -1 : vr === 3 ? -4 : 0) + 4 * hashI(z, 0xD79, S.machSeed) - 2) }
/* what the phrase gained or lost in all, measured on a dry run of it from its beginning (simNotes: no sound, nothing changed) and taken back; worked out once for each pattern, before its steps are planned.
   (The mean leans a little to the hard strikes, as a loudness meter and the ear do: 1.1 on the energy, fitted on 138 patterns.) */
const dyMemo = {k: '', g: 0}; let dyRun = null;
function dyNorm() { if (!S.dyn) return 0; const k = patSig() + S.engine + sndB() + (S.accLock ? 1 : 0) + S.key + S.mode; if (dyMemo.k === k) return dyMemo.g; if (dyRun) return 0;
  const s0 = S.slot, rh = renderHold; let g = 0; renderHold = null; dyRun = {a: 0, b: 0, n: barSteps(lanesNow()) * dyBars()}; try { if (autoRun()) S.slot = 0; simNotes(dyBars()); if (dyRun.a > 0 && dyRun.b > 0) g = 10 / 1.1 * Math.log10(dyRun.a / dyRun.b) } finally { dyRun = null; renderHold = rh; S.slot = s0 }
  dyMemo.k = k; return dyMemo.g = g }
function dyWrap(note, n0, L, P) { const norm = dyNorm(); return (t, m, v, d, o) => { const db = dyRaw(m, v, o, o && o.dn !== undefined ? o.dn : n0, L, P); if (dyRun) { if (n0 < dyRun.n) { dyRun.a += Math.pow(v, 2.2); dyRun.b += Math.pow(v * Math.pow(10, db / 20), 2.2) } return note(t, m, v, d, o) }
  const g = clamp(db + norm, -18, 8); note(t, m, v * Math.pow(10, g / 20), d, Object.assign({}, o, {v0: v, hd: clamp(g / 8, -1, 1)})) } }   // hd: how hard, -1 to 1, for the tone (js/synth.js) · v0: the written touch (which of two MONO notes on one instant is the line's)
function emitStep(n, t0, step, L, P, order, shape, pk, note, event, tAt) { const ghBar = Math.round(L.grid / R.RATES[S.rate].mul), ghCy = ghBar * 4, ghNow = () => { const bar = Math.floor(n / ghBar), gc = pk.gc ? pk.gc.slice() : [], out = []; ghLay().forEach(([g, a, r], i) => { if (!g || r > 1 && bar % r !== r - 1) return;
    if (a < 10) { const cy = r > 1 ? bar : Math.floor(n / ghCy), k = gc[i] && gc[i][0] === cy ? gc[i][1] : 0; gc[i] = [cy, k + 1]; if (GH_RANK[k % 16] >= GH_OF[a]) return } out.push(...GHOST_PLAN[g]) }); pk.gc = gc; return S.ghost && S.ghost2 ? out.sort((x, y) => x[0] - y[0]) : out }; if (n % ghCy === 0) pk.gc = null;   // (Build 80) AMOUNT
  if (S.dyn) note = dyWrap(note, n, L, P); const grid = L.grid, ch = S.chance || 0, ph = phraseSteps(L), nl = ph ? n % ph : n, ev = evoAt(n, L);   // (Build 69) nl: the step counted from the phrase line · ev: EVOLUTION on this step
  if (ph && !nl) { phraseHome(pk); pk.root = bassRoot() }   // (Build 69) LENGTH: the note picker starts the phrase again (Build 72: a BASS on its root, as on the first)
  const did0 = R.DIRECTIONS[S.dir].id, own = MM[did0] ? machOwn(did0, L.lanes[0].n) : false, lineMono = labPage() ? labTweak(labPage()).mono : monoNow(), struck = new Set();   // (a MONO line: no extra lanes cutting into it — (Build 72) under a direction too: they struck on top of the line and cut it) · struck: the pitches this step has struck
  const cxH = own && !S.user ? cxHome(did0, L.lanes[0].n, barSteps(L)) : 0;   // (Build 75) an own-rhythm machine's HOME on the ladder
  /* (Build 75) GROOVE ON A MACHINE THAT WRITES ITS OWN RHYTHM: the groove's figure (SYNCOPATE's push, DOTTED's long-short, GALLOP's gallop, BROKEN's break) lends
     the machine its accents — notes on the figure as written, the rest a little softer — so the groove is heard (STRAIGHT, SYNCOPATE, DOTTED and GALLOP used to play
     a machine identically). accLock: a preset kept before Build 75 keeps its old even accents until GROOVE is turned */
  const PT = R.PATTERNS[S.pattern], figA = figOn(own);
  L.lanes.forEach((ln, li) => { const pos = nl % ln.n; if (li > 0 && (lineMono || (cxH && S.cx <= cxH))) return; const isM = li === 0 && !!MM[did0], rest = li === 0 ? chanceRests(ln, own, did0) : noRest, heard = !!((ln.hits[pos] || (li === 0 && own)) && !(li === 0 && rest(pos, nl)));
    const tc = li === 0 && ev ? ev.t : null, add = !!(tc && tc.add);   // (Build 69) add: a quiet chord tone may sound here if nothing else does
    if (li === 0 && !isM && !own && ln.hits[pos] && !heard && !S.was) pk.next(did0, P, order);   // (Build 72) a hit CHANCE rests still moves the figure on: the notes around it keep their places (one rest used to shift every note after it)
    if (!heard && !isM && !add) return;   // (Build 60) a machine is clocked on every step, heard or not, so its register keeps time with the bar   // (Build 51: by the step's place in the figure — so the loop you like comes round again)
    const accent = R.accent(grid, n % grid); let notes, idx, pi = -1;
    let mv = 1, tide = 0, second, hold = false, mgate = 0, mpan, mrat = 0, mcut, kw = false; const did = li === 0 ? dirId() : '';   // (Build 78) kw: an empty step that may carry a lit note the machine leaves out (keyFill)
    if (isM) { const lk = ph && !drf(); let r = machStep(did, lk ? nl : n, pos, P, ln.n, heard, t => { const q = ph ? t % ph : t, p = q % ln.n; return !!((ln.hits[p] || own) && !rest(p, q)) }, lk ? Math.floor(n / ph) : undefined);
      if (own && cxH && (S.cx !== cxH || figA)) { const q = cxBar(did, n, P, ln, L, ph, rest, cxH, figAll(figA, grid)).out[n - cxMemo.b0];   /* (the lead-ins: the groove's whole figure) */ r = !q || !heard ? null : q.o.fill ? q.o : q.hold ? Object.assign({}, r || q.o, {gate: heldGate(r || q.o, q.hold)}) : r || q.o }   /* (Build 75) COMPLEXITY away from the machine's HOME: the bar reduced or divided (cxShape) · (Build 78) GATE sets the length of a note held on to the next one kept, as of every other note (below HOME the tie was longer than any GATE, and the whole dial was one sound); a save kept before Build 78 off GATE 5 keeps its full ties (gtLock) until GATE is turned */
      /* (Build 69) lk: a LOCKED machine on a phrase starts afresh on every phrase line */ if (!r || !heard || (!r.notes.length && r.second === undefined)) { if (heard && ln.user && (S.step78 !== false || (S.ucx || S.cx) !== S.cx)) { notes = [userFill(pk, P)]; idx = idxNear(notes[0], P); pi = pos; mv = .62 } else { kw = !add && heard && keyOn(); if (!add && !kw) return; notes = [] } } else { notes = r.notes; second = r.second;   /* (Build 78) a step you lit where the machine writes no note plays a soft chord tone (userFill): it used to stay silent */
      if (!notes.length) { notes = [second]; second = undefined } idx = r.idx; pi = pos; mv = r.vel; tide = r.tide || 0; hold = !!r.hold; mgate = r.gate || 0; mpan = r.pan; mrat = r.ratchet || 0; mcut = r.cut; pk.ul = notes[0] } }   // a MACHINE plays this step (gate = a tie in steps · pan · ratchet = a drum-roll)   // a MACHINE plays this hit
    else if (li === 0 && !heard) notes = [];   // (Build 69) an empty step EVOLUTION fills: the figure does not move on
    else if (li === 0) { notes = pk.next(did, P, order); pi = pk.i - 1; idx = P.indexOf(notes[0]) }   // (Build 72) no octave leap on steps 2, 8 and 14 (arp.js), and no slow DRIFT morph: LIFE moves a direction by EVOLUTION's touches, each home again the bar after
    else { idx = li === 1 ? P.length - 1 : 0; notes = [fold(P[idx] + (li === 2 ? 12 : 0))] }
    let orn = false;   // (Build 69) orn: a step EVOLUTION filled (no GHOSTS on it)
    if (li === 0 && notes.length) { const pb = barSteps(L); if (ph) { pk.tb = n - n % pb; const xf = S.was ? phraseWas(notes, n, L, P) : phraseXf(notes, Math.floor(nl / pb), n % pb, pb, P, () => barTail(n, L, P), bassLow(n, L, P), pk); if (xf !== notes) { notes = xf; idx = idxNear(notes[0], P) } }   // (Build 69) LENGTH: this bar's answer to the phrase's first
      if (tc && tc.hop) notes = hopOf(notes, tc.hop, P); if (tc && tc.nb) notes = notes.map(m => toneStep(m, tc.nb, P)); if (tc && tc.cv) { notes = chordVoice(notes, tc.cv, P); mv = tc.vl; idx = idxNear(notes[0], P) }   // (Build 69) EVOLUTION: a rest where a hit was, an octave hop
      if (pk.root && S.engine === 0) { pk.root = false; const rt = notes.length === 1 ? rootIn(P) : null; if (rt !== null && pcOf(rt) !== pcOf(notes[0])) { notes = [rt]; idx = idxNear(rt, P) } } }   // (Build 72) A BASS THAT LANDS: the first note of a new chord is its root (a machine that lands one already plays on)
    else if (li === 0 && add && P.length) { notes = [tc.up ? Math.min(108, scaleStep(P[P.length - 1], 1 + (n >> 2) % 2, P)) : evoNote(tc, n, P)]; idx = idxNear(notes[0], P); pi = -1; orn = true }   // (Build 69) EVOLUTION: a quiet chord tone on an empty step, or a fill's run
    if (kw || (li === 0 && (isM || ph) && notes.length && !orn)) { const kf = keyFill(pk, n, L, P, t0, !kw); if (kf !== null) { if (kw) { notes = [kf]; idx = idxNear(kf, P); pi = pos; mv = .5 } else { const hi = Math.max(...notes); notes = [...new Set(notes.map(m => m === hi ? kf : m))]; idx = idxNear(notes[0], P) } } else if (kw) return }   // (Build 78) after LENGTH's answer and EVOLUTION, so the note is the one lit
    if (!notes.length && !heard) return;
    if (li > 0) { notes = notes.filter(m => !struck.has(m)); if (!notes.length) return }   // (Build 72) an extra lane never strikes a pitch the line struck on this step
    const gate0 = [.85, 2.6, .7][S.engine] * step * R.GATES[S.gate], utie = li === 0 && ln.tie ? ln.tie[pos] || 0 : 0, g1 = mgate ? Math.max(gate0, mgate * step * .96) : gate0, gate = (utie ? g1 + utie * Math.max(0, ln.n * step * .96 - g1) : g1) * (tc && tc.gt && !orn ? tc.gt : 1), reps = 1;   // (Build 78) utie: your own steps below where they ran out hold on (userAt)   // (Build 71) no automatic rolls: every step is struck once (COMPLEXITY, CHANCE and the machines used to ratchet; a stutter is the player's REPEAT now)
    if (li === 0 && (isM || ph)) keySeen(pk, n, L, P, t0, notes, hold ? Math.max(gate, step * 1.08) : gate);   // (Build 78) what the machine struck, and until when it rings (keyFill)
    const shp = tide ? Object.assign(shape.slice(), {0: clamp(shape[0] + tide, 0, 10)}) : shape;   // (BERLIN's filter tide · Build 67 audit: the sound's other dials all go with it — the copy held the first four only)
    for (let r = 0; r < reps; r++) { const t = t0 + r * step / reps, vel = (li ? .58 : (tc && tc.cv ? Math.min(1, accent * mv) : (tc && tc.acc ? tc.acc : accent) * mv) * (orn ? tc.add : 1) * (ln.soft && ln.soft[pos] && !own ? .55 : 1) /* (Build 77) the groove's ghost steps are the groove's own notes: a machine that writes its own rhythm holds its written notes there, and two a bar dropped to 55% at COMPLEXITY 8 */ * (figA && !figA[n % grid] ? .74 : 1)) * (r ? .72 : 1);
      notes.forEach(m => { const k = notes.length > 1 ? (tc && tc.cv ? idxNear(m, P) : P.indexOf(m)) : idx; struck.add(m); note(t, m, vel, (hold ? Math.max(gate, step * 1.08) : gate) / reps, {shape: shp, st: nl, cut: mcut, pan: mpan !== undefined ? mpan : panFor(li, Math.max(0, k), P.length), vr: notes.length < 2 ? 0 : m === Math.max(...notes) ? 1 : m === Math.min(...notes) ? 2 : 3}) });   // (a slide holds into the next note)
      if (second !== undefined) { struck.add(second); note(t, second, vel * .86, gate / reps, {shape: shp, pan: mpan !== undefined ? -mpan : (-panFor(li, Math.max(0, idx), P.length) || .5), st: nl, cut: mcut, ghost: true}) }   // PHASE's second voice, on the other side
      if (event) event({t, lane: li, idx: Math.max(0, idx), vel, midi: notes[0], pi, slot: S.slot, pos, n: P.length, all: notes.length > 1 ? notes.map(m => tc && tc.cv ? idxNear(m, P) : P.indexOf(m)) : undefined}) }   // (all: a chord's notes, for ARCADE's fingers)
    if (li === 0 && (S.ghost || S.ghost2) && tAt && !orn) { const plan = ghNow(); if (plan.length) { const gp = -panFor(li, Math.max(0, idx), P.length) || .4, q = pk.gq || (pk.gq = []); let held = monoNow() ? t0 + gate : 0; for (const [ds, how, lv] of plan) { const tg = tAt(n + ds), cut = tg > t0 + 1e-4 && tg < held - .01; if (cut) held = Math.max(held, tg + gate * .9); notes.forEach(m => { const g0 = ghostNote(m, P, how), gm = S.engine === 0 ? bassFloor(g0) : g0; if (gm !== g0 && gm === m) return; q.push({src: t0, sk: n, dn: n + ds, st: nl, cut: mcut, at: tg, m: gm, v: (cut && tg - t0 < .6 ? .5 + .75 * lv : lv) * accent, d: gate * .9, pan: gp}) }) } } } });   /* (Build 78) on the BASS engine a ghost keeps the bass's floor (bassFloor): one under E1 comes up an octave, as the line does, and one that then lands on its own note is not sent (SHADOW, MIRROR and RIPPLE sat under what a handheld sounds) */   // (Build 73, Zac 12-22: "cold magma seems cool, but it's way too quiet") cut: on a MONO sound a ghost that takes over from a note (or a ghost) still held carries the line on, so it keeps most of that note's level; it used to drop to an echo's level and the held note was gone. A ghost in a gap stays quiet, and so does one that comes after the note has sounded for .6 s (PRIME SILENCE, a 7 as it was)
  /* (Build 72, Zac 12-21) GHOSTS NEVER DOUBLE A NOTE: a ghost waits until the step it falls on is planned, and sounds only if that pitch is not struck there
     already (ECHO used to land on top of the next note, the same pitch twice) — the louder of two ghosts on one pitch sounds */
  const gq = pk.gq; if (gq && gq.length) { for (const g of gq.filter(g => !g.done && g.at <= t0 + 1e-4).sort((a, b) => b.v - a.v)) { g.done = true; if (g.at > t0 - 1e-4) { if (struck.has(g.m)) continue; struck.add(g.m) } note(g.at, g.m, g.v, g.d, {shape, pan: g.pan, ghost: true, sk: g.sk, dn: g.dn, st: g.st, cut: g.cut}) } if (!pk.keep) pk.gq = gq.filter(g => !g.done) } }
/* (Build 78, Zac 12-25: "all dials need to do something and be heard right when you start turning. just like any hardware") A STEP YOU LIGHT ON A MACHINE SOUNDS:
   where its phrase writes no note, a soft chord tone next to the last note it played, leaning toward the middle of the register (never the same note twice
   running), as COMPLEXITY's fills do. Lighting such a step used to change nothing */
function userFill(pk, P) { const n = P.length, last = pk.ul !== undefined ? pk.ul : P[S.engine === 0 ? 0 : Math.round((n - 1) / 2)], i = idxNear(last, P), s = i <= (n - 1) / 2 ? 1 : -1;
  let x = ladder(P, i + s); if (x === last) x = ladder(P, i - s); if (S.engine === 0) x = bassFloor(x); pk.ul = x; return x }
/* (Build 78, Zac 12-25: "all dials need to do something and be heard right when you start turning. just like any hardware") EVERY KEY YOU LIGHT IS HEARD: a machine
   reads its own handful of the notes (TUNE the nearest chord tone, MUNICH the root, its fifth and octave, INTERLOCK and LIGHTS the bottom), so lighting a key it never
   reaches, or picking the next chord in NOTES that differs only in a tone it never reaches, changed nothing (12 FACTORY presets, up to 13 keys). Now, once a bar, one
   of the lit notes the line has not struck since they were lit is played, the highest first, the next one the bar after: from the bar's second half (from its second
   step after a bar that had no room), in place of the note struck there (the top one of a chord), or in a gap of a machine's line (on a MONO sound only where nothing
   rings). One subtle note, never a burst, and only after a whole phrase of LENGTH has been heard; on a machine, or on a direction whose phrase of LENGTH never reaches
   a note (COLD MAGMA's walk). Only while the arp plays your NOTES. keys78: a save kept before Build 78 plays as kept until NOTES is touched */
const keyOn = () => S.keys78 !== false && notesOn();
function keyBar(pk, n, L, P) { const pb = barSteps(L), b = Math.floor(n / pb), k = P.join(); if (pk.kP !== k || b < pk.kfrom) { pk.kP = k; pk.kseen = new Set(); pk.kfrom = b; pk.kuntil = undefined } if (pk.kbar !== b) { pk.kowe = pk.kbar === b - 1 && b - 1 > pk.kfrom && !pk.kdone; pk.kbar = b; pk.kdone = false } return pb }   // (kseen: what the machine itself has struck on these notes)
function keySeen(pk, n, L, P, t0, notes, len) { if (!keyOn()) return; keyBar(pk, n, L, P); notes.forEach(m => { if (!(pk.kfillN === n && m === pk.kfill)) pk.kseen.add(m) }); pk.kuntil = Math.max(pk.kuntil === undefined ? -1e9 : pk.kuntil, t0 + len) }
function keyFill(pk, n, L, P, t0, hit) { if (!keyOn()) return null; const pb = keyBar(pk, n, L, P); if (pk.kdone || pk.kbar < pk.kfrom + Math.max(1, S.plen | 0) || n % pb < (pk.kowe ? 1 : pb / 2) || (!hit && monoNow() && t0 < (pk.kuntil === undefined ? -1e9 : pk.kuntil) - 1e-6)) return null;
  const miss = P.filter(m => !pk.kseen.has(m)).sort((a, b) => b - a); if (!miss.length) return null; const x = miss[(pk.kturn = (pk.kturn || 0) + 1, (pk.kturn - 1) % miss.length)]; pk.kdone = true; pk.kfill = x; pk.kfillN = n; return x }
/* (Build 72) the ghosts still waiting when a run of steps ends (the last steps of a planned loop): they sound where they fall */
function ghostRest(pk, note, shape) { if (S.dyn) note = dyWrap(note, 0, lanesNow(), pool()); const seen = new Set(); for (const g of (pk.gq || []).filter(g => !g.done).sort((a, b) => b.v - a.v)) { g.done = true; const k = g.at.toFixed(5) + '|' + g.m; if (seen.has(k)) continue; seen.add(k); note(g.at, g.m, g.v, g.d, {shape, pan: g.pan, ghost: true, sk: g.sk, dn: g.dn, st: g.st, cut: g.cut}) } pk.gq = [] }
/* (Build 72) the root of the chord sounding now, in the pool (its lowest), as theory.js names the chord — the note a BASS lands on when the chord changes */
const rootIn = P => { const c = chordNow(); let r = null; try { r = T.nameChord(c, keyCtx()).root } catch (e) {} if (r == null && c.length) r = pcOf(Math.min(...c)); const m = P.find(x => pcOf(x) === r); return m === undefined ? null : m };
/* EXPORT (Zac 12-16): the loop that is playing, as files for a DAW — a perfectly cut audio loop and the same notes as MIDI. The loop is rendered
   twice over and the second time is kept, so the echoes and tails of its end already lie under its start and it loops without a seam. Only the
   instrument's own sound engine is in the render: the intro and menu sound effects never pass through here. */
const EXPORT_BARS = [1, 2, 4, 8, 16];
/* (Build 78, Zac 12-25: "offer the chords' own round") while AUTO walks the chords, BARS has one more choice after 16: ROUND, every chord once at its BARS PER CHORD (12-BAR BLUES
   as twelve bars), so the file loops on the end of the progression, as a DAW renders a clip's whole loop. With LENGTH (a line of your own, the whole bass, a STUTTER round) it is their
   smallest common length. It is offered while that is 16 bars or less (the handheld's longest file) and no other choice gives the same file: a ROUND of four one-bar chords is BARS 4.
   same: the choice that gives the file ROUND would (16 where there is no round), which BARS stands on while ROUND is not offered */
const EX_ROUND = 5, roundOf = () => { const w = wholeBars(), r = S.auto && S.slots.length > 1 ? S.slots.reduce((t, c, i) => t + barsOf(i), 0) : 0; let b = r; while (b && b % w && b <= 16) b += r; if (!b || b > 16) return {b: 0, same: 4}; const j = EXPORT_BARS.findIndex(L => L >= b && L < b + w); return j < 0 ? {b, same: -1} : {b: 0, same: j} };
/* (Build 77) the bars a line of your own takes at the RATE: a written bar is one pass of the lane, so four written bars are 8 at HALF and 2 at DOUBLE (EXPORT counted the written ones: at HALF its shortest file was half the line) */
const wholeBars = () => { const L = lanesNow(); let w = Math.max(S.plen || 1, lineOn() ? Math.ceil(S.line.split('|').length * L.lanes[0].n / barSteps(L)) : 1); const r = au.sttRound(), bb = !bassOn() ? 1 : S.bass === 2 ? 4 : S.bass === 1 ? BASS_MV[S.bmv] || 1 : S.bass === 4 ? fowBars() : 1; while (w % bb && w * 2 <= 16) w *= 2; /* (Build 78) and the whole bass under it: a BASS ARP line is four bars, a PAD moves every MOVES bars (a 1 or 2 bar file held the first bars of the line, a PAD that never moved) */ while (w % r && w * 2 <= 16) w *= 2; /* (Build 79) and the whole phrase of DYNAMICS */ if (S.dyn) while (w % dyBars() && w * 2 <= 16) w *= 2; { const c = ghCyc(); let x = w; while (x % c) x += w; if (x <= 16) w = x } /* (Build 80) and the ghosts' four bars */ /* (Build 77) and a whole round of STUTTER, where one is up: REVERSE, HALF TIME and GLITCH take their places from a round of two or four bars and EVERY waits for its bar, so a shorter file never reached the bars where they play (REVERSE at 10 % was not in a one-bar file at all) */ return w }, exFits = i => i === EX_ROUND ? roundOf().b > 0 : EXPORT_BARS[i] >= Math.min(16, wholeBars()), exIdx = () => { const q = S.exportBars === EX_ROUND ? roundOf() : null; return Math.max(q && !q.b ? q.same : S.exportBars, EXPORT_BARS.findIndex((b, i) => exFits(i))) };   // (Build 76) a file holds a whole phrase of LENGTH, or a whole line of your own: the lengths too short for it are passed over, so every step of BARS is another file
function loopPlan() { const L = lanesNow(), grid = L.grid, step = stepSeconds(grid, true), perBar = Math.round(grid / R.RATES[S.rate].mul), bars = exIdx() === EX_ROUND ? roundOf().b : Math.max(wholeBars(), Math.floor(EXPORT_BARS[exIdx()] / wholeBars()) * wholeBars()), barSec = perBar * step; return {L, grid, step, perBar, bars, barSec, secs: bars * barSec} }   // (Build 69) at least one whole phrase of LENGTH   // (Build 77) as many whole phrases as fit in the length chosen, one at least: a line of 12 bars is a file of 12 (it was rounded up to two, 24 bars), a line of 3 gives 3, 6 and 15
/* (Build 78, Zac 12-25: "name it after the preset") a preset loaded and untouched names its EXPORT (ARPCADE_AEGON-S-DREAM-LEAD_...): two presets on one sound
   no longer give one file name. What it was as it loaded is taken a moment after the load (never while HEAR or TEST has it); any change since, and the sound names it */
const pnSig = () => JSON.stringify([facNorm(presetOf({})), S.slots, S.orders, S.src, S.notes, S.line, S.drums, S.drumLv, S.dfx, S.lab]), pnKey = () => [S.presetName, S.userLoaded, lastRecipe, S.userLoaded >= 0 ? saves[S.userLoaded] : null];
let pnAt = [], pnWas = ''; setInterval(() => { try { if (S.hear || S.test || S.exporting) return; const k = pnKey(); if (k.every((v, i) => v === pnAt[i])) return; pnAt = k; pnWas = S.presetName ? pnSig() : '' } catch (e) {} }, 100);
const pnNow = () => S.presetName && !S.hear && !S.test && pnKey().every((v, i) => v === pnAt[i]) && pnWas === pnSig() ? S.presetName : '';
function exportName() { const b = loopPlan().bars, safe = x => x.replace(/×/g, 'x').replace(/♯/g, '#').replace(/♭/g, 'b').replace(/[^A-Za-z0-9#]+/g, '-').replace(/^-|-$/g, '');
  const tonal = S.auto && S.slots.length > 1 && b > barsOf(S.slot) ? T.keyName(S.key, S.mode).split(' ')[0] + (S.mode ? 'm' : '') : chordName();   // chords that step on by themselves: the file is named by the key; one chord: by the chord · (Build 78) a file that holds only the chord sounding (the file starts on it and is no longer than its BARS PER CHORD): by that chord
  return 'ARPCADE_' + (safe(pnNow()) || safe(labPage() ? labPage().name : slotName(S.engine, S.sound[S.engine]))) + '_' + safe(tonal) + '_' + S.bpm + 'bpm_' + b + (b > 1 ? 'bars' : 'bar') }
/* (Build 60) the notes a setting plays over some bars, without a sound — for the audits that choose and check the FACTORY's pattern numbers.
   The machine starts fresh from its pattern number (as when a preset loads) and plays on a copy of its memory. */
function simNotes(bars, ev) { const L = lanesNow(), perBar = Math.round(L.grid / R.RATES[S.rate].mul), keepM = JSON.stringify(mst), keepL = JSON.stringify(LEAK), slot0 = S.slot, out = [], P = pool(), order = drawnOrder(), pk = new R.Picker(), shape = shapeNow();
  mst.key = ''; LEAK.leak = Array(64).fill(0); LEAK.at = -1; let kk = 0; const put = (t, m, v, d, o) => out.push({k: o && o.sk !== undefined ? o.sk : kk, t, m, v, d, g: o && o.ghost ? 1 : 0});   // (k: the step that sent the note — a ghost's own note's; t: where it sounds)   // (Build 72) DRIFT's morphs as on a fresh start too (put back below)
  const end = bars * perBar, keep = (t, m, v, d, o) => { if ((o && o.sk !== undefined ? o.sk : kk) < end) put(t, m, v, d, o) };   // (Build 72) the run goes on 8 steps unheard, so the last steps' ghosts meet what they fall on, as in a longer run
  pk.root = bassRoot(); for (; kk < end + 8; kk++) emitStep(kk, kk, 1, L, P, order, shape, pk, keep, ev ? e => { if (e.t < end) ev(e) } : null, j => j); ghostRest(pk, keep, shape);   // (Build 69) ev: the events too, for the tests
  const o = JSON.parse(keepM); for (const q in mst) delete mst[q]; Object.assign(mst, o); Object.assign(LEAK, JSON.parse(keepL)); S.slot = slot0; return {notes: out, perBar, P} }   // (Build 67 audit) the plain directions' DRIFT memory is put back too: a dry run leaves no trace
let renderHold = null, barPk = null; const renderRelease = () => { renderHold = null };   // (Build 67 audit) renderHold {clk}: while an EXPORT is planned, DRIFT changes nothing after the live clock's last step (it used to be switched off for the whole file, which then lost what DRIFT had made of the loop) · barPk: the note picker as it stood on the last bar line
async function renderLoop() { try { return await renderLoop1() } finally { renderRelease() } }   // (Build 67 audit) the machine's memory is copied and put back inside renderLoop1, around the planning alone: it used to stay changed for as long as the file rendered, and the music that was playing changed with it
async function renderLoop1() { const {L, grid, step, perBar, bars, barSec} = loopPlan(), sr = 48000, n = Math.round(bars * barSec * sr), lead = .02, swing = swingNow(L, grid), mul = R.RATES[S.rate].mul, tick0 = 60 / S.bpm / (grid === 12 ? 3 : 4);
  const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext, oc = new OC(2, Math.round(lead * sr) + n * 2 + Math.round(.013 * sr), sr), oa = new AU.Audio(); oa.setOld(au.foldOld, au.resOld); oa.levelDb = S.level || 0; oa.tapeSpeed = () => 1; oa.build(oc); await oa.enableSynth(); oa.evoLoop = bars; for (const u in au.evo) oa.setEvo(u, au.evo[u]); for (const k in au.fxp) oa.setFx(k, au.fxp[k]); /* (Build 72) every dial of EFFECTS as you set it: an export used to take only the levels */ if (!au.limError) await oa.enableLimiter(); /* (Build 76) the look-ahead limiter always, unless this device could not start it: a file written in the moment before the live one was in place came out 3.5 dB quieter */ oa.groove(grid === 12 ? 3 : 4, swing > .5); oa.setTempo(S.bpm); oa.drumsMuted = !!S.drumMute; S.dfx.forEach((v, i) => oa.setDrumFx(i, v || 0));   /* (Build 67 audit) the drums' own dials, for the drums in the file */ for (const id in au.wets) oa.setWet(id, au.wets[id]);
  oa.setHid(hidOwn());   // (Build 78) the hidden level, as the live sound has it
  const slot0 = S.slot, shape = shapeNow(), notes = [], eng = S.engine, snd = slotB(eng, S.sound[eng]); let P = pool(), order = drawnOrder();
  /* (Build 67 audit) THE LOOP YOU HEAR. While it plays, the file starts on the bar line of the bar that is sounding, with the true step numbers: the machine is
     taken back to that line (as a re-planned step is) and the note picker stands as it stood there — the file used to start wherever the machine happened to
     be, a loop turned against the bar. Stopped, it is the bar that PLAY will start. Both passes begin from the same memory, so the tail folded under the start
     belongs to the same notes; and the live memory is put back before the long wait for the audio, so the music that is playing no longer changes while a file
     renders. DRIFT changes nothing after the live clock's last step (the loop as it stands); what it has already done is in the file. Drums that are on and
     not muted are in the file too. */
  const keepM = JSON.stringify(mst), liveN = S.playing && stepNo > 0 ? stepNo - 1 : -1, back = () => { const o = JSON.parse(keepM); for (const q in mst) delete mst[q]; Object.assign(mst, o) }; const phx = phraseSteps(L) || perBar; let n0 = liveN < 0 ? 0 : Math.floor(liveN / phx) * phx;   // (Build 69) with LENGTH the file starts on the phrase line
  if (liveN >= 0 && (phx === perBar || drf()) && MM[R.DIRECTIONS[S.dir].id] && mst.sn && mst.sn.length && !mst.sn.some(x => x[0] <= n0)) n0 = Math.min(liveN, mst.sn[0][0]);   // (no copy of that bar line — METER is on, or the machine began after it: from its oldest copy, an exact excerpt)
  const pk0 = liveN >= 0 && barPk && barPk.n === n0 ? barPk : {i: 0, walk: picker.walk, seed: picker.seed, bag: picker.bag};
  oa.evo78 = au.evo78.slice(); oa.evo80 = au.evo80.slice(); oa.evoFrom = Math.floor(n0 / perBar);   // (Build 78) EVOLUTION as you hear it: the kinds on the old maths, and the bars the file is cut from (evoWhere, js/audio.js)
  renderHold = {clk: liveN}; const drumJobs = [];
  let bst = null, bq = null;   // (Build 73) the BASS under it: a PAD that is still on the same root runs on across the loop point
  let carry = [];   // (Build 72) the ghosts the first time through sends past its end: they fall on the second's first steps (the loop's start), where they are heard
  try { for (let pass = 0; pass < 2; pass++) { const pk = Object.assign(new R.Picker(), {i: pk0.i, walk: pk0.walk, seed: pk0.seed, bag: pk0.bag && pk0.bag.slice(), bagN: picker.bagN, gc: pk0.gc || null, onceKey: picker.onceKey, onceN: picker.onceN, onceP: picker.onceP && picker.onceP.slice(), gq: carry, root: bassRoot() && n0 === 0}), base = lead + pass * bars * barSec; let es = slot0, ecb = 0, pes = slot0; back(); if (bst && bst.id) bst = Object.assign({}, bst, {kk: ''});   // (Build 77) the PAD's round starts the kept pass from its beginning too, as the machine does (back): the file holds the bars PLAY starts with. The note it holds is kept, so one that is unchanged still runs on across the loop point
    const put = (t, m, v, d, o) => { if (notesRest()) return; oa.note(t, m, v, d, eng, snd, soundOpt(Object.assign({t0: base, bar: barSec}, o))); if (pass) notes.push({t: t - base, m, v, d: AU.holdFor(d, shape, 440 * Math.pow(2, (m - 69) / 12))}) };
    for (let k = 0; k < bars * perBar; k++) { const sw = arpSwing(k * mul, swing, tick0, L), t0 = base + k * step + sw;
      if (k % perBar === 0) { if (S.auto && S.slots.length > 1) { if (k > 0 && ++ecb >= barsOf(es)) { ecb = 0; es = (es + 1) % S.slots.length } S.slot = es; P = pool(); order = drawnOrder(); if (bassRoot() && es !== pes) { pk.i = 0; pk.walk = 0; pk.bag = null; pk.root = true } pes = es } oa.strings(strNotes(), t0); oa.bar(t0, barSec, step, 60 / S.bpm / (grid === 12 ? 3 : 2), swing > .5, tick0, Math.floor((n0 + k) / perBar)) }
      emitStep(n0 + k, t0, step, L, P, order, shape, pk, put, null, j => base + (j - n0) * step + arpSwing((j - n0) * mul, swing, tick0, L));
      if (bassOn() && !notesRest()) { const was = bst, full = bars * barSec; bst = bassStep(n0 + k, t0, L, mul, perBar, tick0, bst, () => true, (m, v, d, hold, dt) => { oa.note(t0 + (dt || 0), m, v, hold ? 2 * full + lead - t0 + .5 : d, 0, slotB(0, S.bassSnd), bassOpt(hold, base, barSec)); if (pass) { const t = t0 + (dt || 0) - base; if (bq) bq.d = Math.min(bq.d, t - bq.t); notes.push(bq = {t, m, v, d: hold ? full - t : d, ch: 1}) } }, S.auto && S.slots.length > 1 ? barsOf(es) - ecb : undefined);
        if (pass && !k && bst && bst.id && was && bst.id === was.id) notes.push(bq = {t: 0, m: bst.m, v: .62, d: full, ch: 1}) } }   // (Build 77) the same held note by its id: a move that lands on the note already held hands back a copy with new bookkeeping, and the MIDI file lost the bass
    carry = (pk.gq || []).filter(g => !g.done); if (pass) ghostRest(pk, put, shape);   // (past the second time through: written past the loop's end, which the MIDI file folds onto its start, where the first time through's already sound)
    if (S.drums && !S.drumMute) { const B = BEATS[S.drums].lv[S.drumLv], sk = !!BEATS[S.drums].soft, kv = [...Array(16).keys()].map(kickVel), ds = 60 / S.bpm / 4; for (let b = 0; b < bars; b++) drumJobs.push([base + b * barSec, () => { for (let i = b * grid; i < (b + 1) * grid; i++) drumTick(oa, B, drumStep(grid, i % grid), base + i * tick0 + arpSwing(i % grid, swing, tick0, L), i, ds, sk, kv) }]) } }
  } finally { back(); S.slot = slot0; renderRelease() }   // (the render walked the chords and the machine; the instrument is back where it was)
  /* the loop is cut where the sound actually comes OUT (the limiter's look-ahead holds it back a couple of ms): the file starts exactly on its first note, in step with its MIDI */
  /* (Build 67 audit) the drums are handed over a bar at a time while the file renders, each bar just before it sounds: every hit is a handful of sound nodes, and
     with all of them waiting in the graph from the start the render ran at half its speed. (A browser that cannot pause a render takes them all at once.) */
  for (const [at, run] of drumJobs) { let held = false; if (at > .08 && oc.suspend) { try { oc.suspend(at - .06).then(() => { try { run() } finally { oc.resume() } }); held = true } catch (e) {} } if (!held) run() }
  if (S.dyn) { const top = Math.max(1, ...notes.map(q => q.v)); notes.forEach(q => { q.v /= top }) }   // (Build 79) the hardest strike is velocity 127 in the MIDI file, the others below it as they are heard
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
function midiFile(notes, secs, sig, ks, bpm = S.bpm) { const PPQ = 480, tick = t => Math.max(0, Math.round(t / (60 / bpm) * PPQ)), end = Math.max(1, tick(secs)), ev = [], open = {};
  /* (Build 67 audit) a note that starts past the loop's end (a ghost of the last steps) is written where the audio has it — wrapped to the start;
     two notes of one pitch on one tick (the line and a side lane, a ghost on a played note) become ONE note, the louder and the longer — they
     used to cancel each other, and about a tenth of the notes were missing from the file */
  notes.filter(q => q.t < 2 * secs - 1e-9).map(q => q.t >= secs - 1e-9 ? Object.assign({}, q, {t: q.t - secs}) : q).sort((a, b) => a.t - b.t).forEach(q => { const a = Math.min(end - 1, tick(q.t)), e = {a, b: Math.min(end, Math.max(a + 1, tick(q.t + q.d))), m: q.m, c: q.ch || 0, v: Math.max(1, Math.min(127, Math.round(q.v * 127)))}, o = e.c * 128 + q.m;   // (Build 73) c: the BASS under it is on MIDI channel 2
    if (open[o] && open[o].a === a) { open[o].v = Math.max(open[o].v, e.v); open[o].b = Math.max(open[o].b, e.b); return } if (open[o] && open[o].b > a) open[o].b = a; open[o] = e; ev.push(e) });
  const list = []; for (const e of ev) { if (e.b <= e.a) continue; list.push([e.a, 1, 0x90 | e.c, e.m, e.v], [e.b, 0, 0x80 | e.c, e.m, 0]) } list.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  const vlq = k => { const b = [k & 127]; while (k >>= 7) b.unshift((k & 127) | 128); return b }, us = Math.round(60e6 / bpm), trk = [0, 0xFF, 0x03, 7, 65, 82, 80, 67, 65, 68, 69, 0, 0xFF, 0x51, 3, us >> 16 & 255, us >> 8 & 255, us & 255, 0, 0xFF, 0x58, 4, (sig || [4, 2])[0], (sig || [4, 2])[1], 24, 8].concat(ks ? [0, 0xFF, 0x59, 2, ks[0] & 255, ks[1] ? 1 : 0] : []);
  let last = 0; for (const e of list) { trk.push(...vlq(e[0] - last), e[2], e[3], e[4]); last = e[0] } trk.push(...vlq(Math.max(0, end - last)), 0xFF, 0x2F, 0);
  const L4 = k => [k >>> 24 & 255, k >>> 16 & 255, k >>> 8 & 255, k & 255]; return new Uint8Array([0x4D, 0x54, 0x68, 0x64, ...L4(6), 0, 0, 0, 1, PPQ >> 8, PPQ & 255, 0x4D, 0x54, 0x72, 0x6B, ...L4(trk.length), ...trk]) }
/* hand the files over: the Android app saves them to Downloads/ARPCADE, the iPhone app opens the share sheet, a phone's browser shares them, and a
   computer's browser downloads them */
async function deliver(files) { const b64 = async f => { let out = ''; for (let i = 0; i < f.bytes.length; i += 24000) { out += btoa(String.fromCharCode.apply(null, f.bytes.subarray(i, i + 24000))); if ((i / 24000) % 8 === 7) await new Promise(r => setTimeout(r, 0)) } return out };
  if (window.ArpNative && ArpNative.save) { let ok = true, app = false; for (const f of files) { const r = ArpNative.save(f.name, f.type, await b64(f)); app = app || r === 'ok-app'; ok = (r === 'ok' || r === 'ok-app') && ok } return !ok ? 'COULD NOT SAVE' : app ? 'SAVED IN THE APP FOLDER' : 'SAVED TO DOWNLOADS' }   // (Build 67 audit) before Android 10 the app may only write to its own folder (Android/data/io.github.arpcade/files/exports): the screen says so
  const ios = window.webkit && webkit.messageHandlers && webkit.messageHandlers.arpExport; if (ios) { const list = []; for (const f of files) list.push({name: f.name, b64: await b64(f)}); ios.postMessage({files: list}); return 'CHOOSE WHERE TO SEND IT' }
  const fl = files.map(f => new File([f.bytes], f.name, {type: f.type}));
  if (window.matchMedia && matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({files: fl})) { try { await navigator.share({files: fl}); return 'SHARED' } catch (e) { if (e && e.name === 'AbortError') return 'CANCELLED' } }
  for (const f of fl) { const a = document.createElement('a'), u = URL.createObjectURL(f); a.href = u; a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 30000); await new Promise(r => setTimeout(r, 400)) }
  return 'SAVED TO DOWNLOADS' }
/* the bar as a time signature [beats, 2^n note]: every groove is 4/4 except ODD METER, whose 14-step bar is 7/8 — at every RATE (2.45.1: a bar is
   a bar; RATE only changes how many arp notes fall in it). TRIPLET is 4/4 played in triplets (the tempo counts quarter notes) */
const timeSig = () => R.PATTERNS[S.pattern].grid === 14 ? [7, 3] : [4, 2];
async function exportLoop() { const name = exportName(), bpm = S.bpm, sig = timeSig(), ks = notesOn() ? null : [T.keySig(S.key, S.mode), S.mode], r = await renderLoop(); /* (Build 77) the name and the MIDI's tempo, bar and key are read at the press, with the loop: read after the render they described whatever had been turned meanwhile, not the audio */ return {name, secs: r.secs, sr: r.sr, n: r.n, ch: r.ch, notes: r.notes, wav: await wav24(r.ch, r.sr), mid: midiFile(r.notes, r.secs, sig, ks, bpm)} }   // (the key signature when the chords are in a key; NOTES has a root, not a key)
async function exportNow() { if (S.exporting) return; S.exporting = true; S.exportMsg = 'RENDERING'; S.exportMsgUntil = Infinity;
  try { const x = await exportLoop(); S.exportMsg = await deliver([{name: x.name + '.wav', type: 'audio/wav', bytes: x.wav}, {name: x.name + '.mid', type: 'audio/midi', bytes: x.mid}]) } catch (e) { S.exportMsg = 'COULD NOT EXPORT'; A.exportError = String(e && e.message || e) }
  S.exporting = false; S.exportMsgUntil = nowS() + 4 }
/* one tick of the beat (Build 67 audit: one list for the instrument and for an EXPORT, whose file used to hold no drums at all) */
function drumTick(a, B, q, t, no, ds, sk, kv) { if (B.k.includes(q)) a.drum(t, 0, kv ? kv[q] : kickVel(q), 0, sk); if (B.c.includes(q)) a.drum(t, 12, B.k.includes(q) ? .6 : 1, 0, sk); if (B.s.includes(q)) a.drum(t, 1, 1, 0, sk); if (B.g.includes(q)) a.drum(t, 1, .28, 0, sk); if (B.h.includes(q) && !B.o.includes(q)) a.drum(t, 2, q % 4 === 2 ? 1 : q % 2 === 0 ? .7 : .4, 0, sk);   // (Build 78, Zac 12-25: "clap a bit softer on the kick") on a kick the clap plays 4.4 dB softer: together they drove the mix's ceiling 9 to 10 dB on 2 and 4, against 4 on 1 and 3   // (Build 55: on one step the open hat wins)
  if (B.o.includes(q)) a.drum(t, 3, .8, 0, sk); if (B.y.includes(q)) a.drum(t, 4, q % 4 === 0 ? .9 : .65, 0, sk);
  if (B.t.includes(q)) a.drum(t, 5, .55 + .45 * ((no * 7919) % 13) / 13, 0, sk); if (B.w.includes(q)) a.drum(t, 6, 1, ds * 4, sk); if (B.f.includes(q)) a.drum(t, 7, 1, 0, sk);
  if (B.u.includes(q)) a.drum(t, 8, .9, 0, sk); if (B.v.includes(q)) a.drum(t, 9, .85, 0, sk); if (B.j.includes(q)) a.drum(t, 10, .8, 0, sk); if (B.r.includes((q + 2) % 16)) a.drum(t, 11, 1, ds * 2, sk) }   // a reverse written on step q starts two steps before it and is cut right on q
/* ── THE BASS UNDER BEDS AND LEAD (Build 73, Zac 12-22: "a box on RANGE, BEDS + LEAD only: BASS: OFF · PAD · ARP, X = choose which of the 33 bass sounds") ──
   One of the BASS engine's own sounds, with its own dials, always one note at a time, under whatever BEDS or LEAD plays.
   (Build 76, Zac 12-24: "Drone, call it drone. So drone is just one root note that just hangs forever. Pad is going to have the opportunity to change notes every 1, 2, 4, 8, 16 bars")
   DRONE holds one note for good: the root of the first chord, whatever the chords above it do (a sound that dies away is struck again on each bar line).
   PAD  holds a note and moves it every 1, 2, 4, 8 or 16 bars. (Build 80) Every note it holds is one of the chord sounding right then: one chord held, it walks that
        chord's own root, fifth, root, seventh or third; a new chord on its line is met on the root; a chord that comes between is followed at once if the held note is not in it. With CHORDS it only moves when the chord does.
   ARP  plays one of five written lines (bln): FIFTHS, OCTAVES, WALK, DUB, PULSE. FIFTHS is a written line that breathes with the groove: it takes the arp's own hits, never closer than a dotted eighth (straight sixteenths become a rolling 3-3-3-3-4) — root, fifth, octave,
        fifth — over a phrase of four bars: in the first and third the root rings on before the answer comes; the second ends on the chord's seventh when it has one, the fourth on its tenth. Never a roll, never chance.
   OCTAVE JUMP leaves it where it is: the floor stays while the figure leaps. The same steps give the same notes, live and in an EXPORT. */
const BASS_MODES = ['OFF', 'HOLD', 'ARP', 'DRONE', 'FOLLOW'] /* (Build 80) PAD reads HOLD, now that an engine is called PADS */, BASS_ORD = () => S.bass === 1 || S.bass === 2 ? [0, 3, 4, S.bass] : [0, 3, 4] /* (Build 82, Zac 12-27: "Bass has 2 modes. 1, drone ... 2, intelligently select") OFF, DRONE, FOLLOW; HOLD and ARP are gone from the list, and a song kept with one still plays it and shows it until you move off it */, bassDial = () => S.bass === 1 || S.bass === 2 || S.bass === 4, BASS_MV = [0, 1, 2, 4, 8, 16], BASS_MOVES = ['CHORDS', '1 BAR', '2 BARS', '4 BARS', '8 BARS', '16 BARS'], BASS_LINES = ['FIFTHS', 'OCTAVES', 'WALK', 'DUB', 'PULSE'], bassOn = () => S.engine !== 0 && S.bass > 0;
const bassMemo = {k: '', v: null, all: new Map()};   // (Build 78) all: the chords met lately, each worked out once (RANGE looks a PAD's round far ahead, padRound: on a handheld every press of MOVES worked out every bar's chord again)
function bassCh() { const walk = S.auto && S.slots.length > 1 && !notesOn(), key = chordSig() + '|' + S.key + '|' + S.mode + (walk ? '|' + S.slots.join('/') : ''); if (bassMemo.k === key) return bassMemo.v; if (bassMemo.all.has(key)) { bassMemo.k = key; return bassMemo.v = bassMemo.all.get(key) }
  const c = chordNow(); let r = null; try { r = T.nameChord(c, keyCtx()).root } catch (e) {} if (r == null) r = c.length ? pcOf(Math.min(...c)) : 0;
  const at = (...ks) => ks.find(k => c.some(m => pcOf(m - r) === k)); bassMemo.k = key;   // the chord's own fifth, seventh and third (a sus chord: its fourth or second)
  const kp = new Set((S.mode ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11]).map(k => (k + S.key) % 12)), has = k => c.some(m => pcOf(m - r) === k), fits = k => (kp.has(pcOf(r + k)) || has(k)) && !has((k + 1) % 12), one = (...ks) => ks.find(fits);
  /* (Build 80, Zac 12-26, on DUST AND STRINGS, C# E G#, a PAD every two bars: "the notes it's selecting sound out of key to me ... no matter what's happening sonically, this should match, this should follow it, this should support it") THE PAD MOVES ON THE CHORD'S OWN NOTES ALONE:
     root, fifth, root, seventh or third ... never the note a half step under another of them. It walked the KEY's notes before (A and B under that C#m), another chord under an arp that had not moved */
  const own = k => has(k) && !has((k + 1) % 12), mv = []; for (const ks of [[0], [7, 6, 8, 5], [0], [10, 9, 3, 4, 2, 5], [0], [7, 6, 8, 5], [3, 4, 2, 5, 10, 9], [7, 10, 9, 6, 8]]) { const last = mv[mv.length - 1], k = ks.find(q => (q === 0 || own(q)) && q !== last); mv.push(k === undefined ? (last === 12 ? 0 : 12) : k) } if (!mv[7]) { mv[6] = 0; mv[7] = 12 }   // (Build 77) never ending on the root it begins on
  if (bassMemo.all.size > 63) bassMemo.all.clear(); bassMemo.all.set(key, bassMemo.v = {root: 31 + pcOf(r - 31), five: at(7, 6, 8) || 12, sev: at(10, 11), ten: (at(4, 3, 5, 2) || 0) + 12, two: one(2, 1), six: one(9, 8), mv}); return bassMemo.v }
/* a PAD's note: the interval under the root when that is still a note a bass speaks clearly (E1 and up), over it otherwise */
const bassAt = (C, k) => k > 4 && k < 12 && C.root + k - 12 >= 28 ? C.root + k - 12 : C.root + k;
/* (Build 78) a root held on while AUTO walks to other chords (DRONE, a PAD slower than its chord): the key's home note in its place where the root sits a half step under a note of a later chord it is held under,
   and the home note under none of the chords it is held under (ii V i: D under C minor for half the bars). later / all: those chords (DRONE: every chord of the progression). A root that rubs under no chord it is held under is kept */
const bassRub = (p, cs) => cs.some(q => q.some(m => pcOf(m - p) === 1)), bassHeld = (r, later, all) => S.auto && S.slots.length > 1 && !notesOn() && bassRub(r, later) && !bassRub(S.key, all) ? 31 + pcOf(S.key - 31) : 31 + pcOf(r - 31);
const bassHome = () => { const c = notesOn() ? chordNow() : S.slots[0] || chordNow(); let r = null; try { r = T.nameChord(c, keyCtx()).root } catch (e) {} if (r == null) r = c.length ? pcOf(Math.min(...c)) : 0; return bassHeld(r, S.slots, S.slots) };
function bassHits(L, mul, perBar, bar) { const ln = L.lanes[0], ph = phraseSteps(L), c = [], out = [];
  for (let k = 0; k < perBar; k++) { const n = bar * perBar + k, nl = ph ? n % ph : n; if (Number.isInteger(k * mul) && (!k || ln.hits[nl % ln.n])) c.push(k) }
  const gap = (L.grid === 12 ? 2 : 3) / mul, walk = from => { out.length = 0; for (const k of c) if (!out.length || (k >= from && k - out[out.length - 1] >= gap)) out.push(k) }; walk(bar % 2 ? 0 : perBar * .36); if (out.length < 2) walk(0);
  while (out.length > 1 && perBar - out[out.length - 1] < gap) out.pop(); if (out.length < 2) out.push(Math.floor(perBar / 2));   // (Build 77) a bar in which the groove leaves the bass no hit of its own (complexity 1 at HALF, SYNCOPATE at DOUBLE): the answer is written on the middle of the bar, as the other four lines are written (it played the root alone, bar after bar)
  return out }
function bassLine(n, L, mul, perBar, fresh) { const bar = Math.floor(n / perBar), k = n % perBar, h = bassHits(L, mul, perBar, bar), i = h.indexOf(k); if (i < 0) { if (!fresh) return null; const nx = h.find(q => q > k); return {m: bassCh().root, v: .8, len: Math.min(((nx === undefined ? perBar : nx) - k) * mul * .86, L.grid === 12 ? 5.25 : 7)} }   // (Build 77) a chord changed by hand between two hits is met on its root at once, as PAD meets it (the old chord's note rang on under the new one)
  const C = bassCh(), end = i > 0 && i === h.length - 1, len = ((i + 1 < h.length ? h[i + 1] : perBar) - k) * mul; let iv = i === 0 || fresh ? 0 : i % 2 ? C.five : 12;   // (fresh: a new chord is met on its root, wherever in the bar it falls)
  if (end && !fresh) { if (bar % 4 === 1 && C.sev !== undefined) iv = C.sev; else if (bar % 4 === 3) iv = C.ten }
  return {m: C.root + iv, v: i === 0 || fresh ? .84 : iv === 12 ? .66 : .72, len: Math.min(len * .86, L.grid === 12 ? 5.25 : 7)} }
/* (Build 76) the other four lines, written: four bars each, [eighth it falls on, which note, how many eighths it holds, how hard]. r root · l the fifth under it · f fifth · o octave · s seventh · t tenth ·
   3 third · 6 sixth · 2 second. OCTAVES is the house and disco bass; WALK steps in quarters through the chord and back to its root; DUB says little and leaves room; PULSE leans on one note, three, three, two */
const BASS_WRIT = [null,
  ['0r1.84 1o1.6 2r1.76 3o1.62 4r1.8 5o1.6 6r1.76 7o1.62', '0r1.84 1o1.6 2r1.76 3o1.62 4r1.8 5o1.6 6f1.74 7s1.66', '0r1.84 1o1.6 2r1.76 3o1.62 4r1.8 5o1.6 6r1.76 7o1.62', '0r1.84 1o1.6 2r1.76 3o1.62 4f1.78 5o1.62 6l1.74 7f1.64'],
  ['0r2.84 232.7 4f2.76 662.7', '0o2.8 2s2.7 462.74 6f2.7', '0r2.84 222.7 432.76 6f2.7', '062.8 2f2.7 432.74 622.68'],
  ['0r3.86 3r1.6 6l2.74', '0r2.84 5s1.6 6l2.72', '0r3.86 3r1.6 6l2.74', '0r3.84 331.62 4f2.72'],
  ['0r1.86 1r1.52 2r1.56 3r1.78 4r1.52 5r1.56 6r1.76 7r1.54', '0r1.86 1r1.52 2r1.56 3r1.78 4r1.52 5r1.56 6s1.76 7s1.54', '0r1.86 1r1.52 2r1.56 3r1.78 4r1.52 5r1.56 6r1.76 7r1.54', '0r1.86 1r1.52 2r1.56 3r1.78 4r1.52 5l1.6 6l1.76 7f1.6']
].map(L => L && L.map(b => b.split(' ').map(q => ({e: +q[0], w: q[1], n: +q[2], v: +q.slice(3)}))));
function bassWrit(n, L, mul, perBar, fresh) { const bar = Math.floor(n / perBar), k = n % perBar, tri = L.grid === 12, q = BASS_WRIT[S.bln][bar % 4].find(x => (tri ? (x.e >> 1) * 3 + (x.e & 1 ? 2 : 0) : x.e * 2) === k * mul); if (!q) return fresh ? {m: bassCh().root, v: .8, len: 2} : null;   // (Build 77) fresh on any step, not only the bar line: a chord changed by hand is met at once
  const C = bassCh(), third = C.ten - 12, low = C.root + (C.five > 11 ? 0 : C.five) - 12, w = q.w, iv = fresh || w === 'r' ? 0 : w === 'o' ? 12 : w === 'f' ? C.five : w === 'l' ? (low >= 28 ? low - C.root : C.five) : w === 's' ? (C.sev !== undefined ? C.sev : C.five === 12 ? 0 : C.five) : w === 't' ? C.ten : w === '3' ? third || C.five : w === '6' ? (C.six !== undefined ? C.six : C.five) : C.two !== undefined ? C.two : third || C.five;
  return {m: C.root + iv, v: q.v, len: q.n * (tri ? 1.5 : 2) * (q.n > 1 ? .92 : .8)} }
const bassFades = () => { const lab = slotLab(0, S.bassSnd); return AU.shaped(0, slotB(0, S.bassSnd), S.shape[0][S.bassSnd], lab && lab.env).s < .3 };
function bassOpt(hold, t0, bar) { const lab = slotLab(0, S.bassSnd), o = {shape: S.shape[0][S.bassSnd], pan: 0, mono: true, strike: true, under: true, amp: .4 * (S.bassSnd === 13 ? .7 : 1) * Math.pow(10, (LV78_BASS_UP + S.lvl78[1]) / 20)};   // (amp: measured so it sits at or just under a BEDS or LEAD arp and the two together stay clear of the limiter, the note's own touch kept; SATURN DRONE is held fuller than the rest)
  if (hold) o.hold = hold;
  if (lab) { o.lab = lab; if (lab.wob || lab.chop || (lab.gl && hold)) /* (Build 80, Zac 12-26: "when I turn on the bass pad, there was a really glitchy sound right when I turned it on when my beat was playing") a held, chopped bass brought in mid-bar counted its cuts from that moment, against the beat for as long as it was held: they are counted from the bar line */ { o.t0 = t0; o.bar = bar } } if (S.bdry) o.dry = true; /* (Build 82) round the effects */ if (!S.dial78sound) o.fit77 = true; /* (Build 78) shPut */ return o }
/* one step of it. st: what it last struck (a new object every time, so a planned step can be taken back) · alive(st): is that held note still sounding · send(m, v, d, hold) ·
   (Build 77) left: with AUTO walking the chords, how many bars the sounding chord still has, this one counted (a PAD floor that outlasts them is chosen against every chord) */
/* (Build 82, Zac 12-27: "Bass has 2 modes. 1, drone. Just drone the root node. 2, intelligently select ... can you make it intelligently select the movement of the base?") FOLLOW reads what the arp is about to play, bar by bar,
   and writes one long, held line under all of it, as a player would who knows the tune. HOLD walked one round written for the chord, and never heard the arp: under a tune whose harmony moves it stood a half step under
   the arp in about a bar of every four. Every note from E1 to G2 is weighed under every bar: how well it carries what sounds there (as its root best, then its third or fifth), never a half step under any of it, in the key.
   Then the cheapest way through the whole phrase is taken: home on its first bar, short ways between notes, a move where MOVES comes round, off that line only where staying would clash, and back round to where it began.
   Nothing is drawn by chance: a song has the one line. AUTO: the chords are what is read, a move falls with a chord, and only a chord's own notes are held under it */
const fowMemo = new Map(), FOW_LO = 28, FOW_HI = 43;
const fowWalk = () => S.auto && S.slots.length > 1 && !notesOn(), fowKey = () => patSig() + '|' + S.slot + '|' + S.line + '|' + S.key + S.mode + (fowWalk() ? 'w' + S.slots.map((_, i) => barsOf(i)).join() : '');
const fowLine = i => fowPlan(i).m.join(), fowBars = () => { const p = fowPlan(), w = p.m.length; return !p.walk && w <= 16 && !(w & (w - 1)) ? w : BASS_MV[S.bmv] || 1 };
function fowPlan(i = S.bmv, walk = fowWalk()) { const N = BASS_MV[i] || 2, key = N + (walk ? 'w' : 'c') + fowKey(); if (fowMemo.has(key)) return fowMemo.get(key);
  const L = lanesNow(), pb = barSteps(L), line = lineOn(), bars = [], slot0 = S.slot, scale = new Set((S.mode ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11]).map(k => (k + S.key) % 12));
  const read = (count, own) => { const c = chordNow().map(pcOf), home = bassCh().root, W = Array.from({length: count}, () => ({w: Array(12).fill(0), lo: -1, low: 999, home, c: new Set(c), slot: S.slot, first: false}));
    if (line) for (const q of simNotes(count).notes) { const b = W[Math.floor(q.k / pb)]; if (!b) continue; b.w[pcOf(q.m)] += q.v * (q.g ? .4 : 1) * (q.k % pb ? 1 : 1.5); if (!q.g && q.m < b.low) { b.low = q.m; b.lo = pcOf(q.m) } }
    for (const b of W) { const sum = b.w.reduce((a, x) => a + x, 0); if (own || !sum) for (const p of b.c) b.w[p] += (sum || 1) / b.c.size * (p === pcOf(home) ? 1.4 : 1); const all = b.w.reduce((a, x) => a + x, 0) || 1; b.w = b.w.map(x => x / all) } W[0].first = true; return W };
  try { if (walk) for (let q = 0; q < S.slots.length; q++) { S.slot = q; bars.push(...read(barsOf(q), true)) }
    else { const P = line ? clamp(Math.ceil(S.line.split('|').length * L.lanes[0].n / pb), 1, 16) : 1, one = read(P, !line), gcd = (a, b) => b ? gcd(b, a % b) : a, lcm = (a, b) => a / gcd(a, b) * b; let len = lcm(P, 4 * N); if (len > 64) len = lcm(P, N); for (let b = 0; b < len; b++) bars.push(Object.assign({}, one[b % P], {first: !b})) }
  } finally { S.slot = slot0 }
  const T = bars.length, ms = []; for (let m = FOW_LO; m <= FOW_HI; m++) ms.push(m); const rub = (b, m) => b.w[pcOf(m + 1)] > .03, home = bars[0].home;
  const at = (b, k) => b.w[((k % 12) + 12) % 12];
  const fit = bars.map((b, j) => ms.map(m => { const p = pcOf(m); if (!scale.has(p) && !b.c.has(p) && !b.w[p]) return 99; let c = -(at(b, p) + .8 * at(b, p + 7) + .6 * Math.max(at(b, p + 3), at(b, p + 4)) + .1 * at(b, p + 10) + (b.lo === p ? .2 : 0)) + .5 * at(b, p + 5) + .8 * at(b, p + 6) + .2 * at(b, p + 11);
    if (rub(b, m)) c += 3 + 6 * at(b, p + 1); if (!b.w[p]) c += walk || !line ? 4 : .3; if (walk && p === pcOf(b.home)) c -= .3; return c + .02 * Math.abs(m - 35) }));
  const still = !walk && new Set(fit.map(r => pcOf(ms[r.indexOf(Math.min(...r))]))).size < 2, seg = b => Math.floor(b / N) % 4, C5 = pcOf(home + bassCh().five), lead = [10, 11, 3, 4, 2, 5].map(k => pcOf(home + k)).find(p => fit.every((r, b) => bars[b].w[p] && !rub(bars[b], p)));
  /* still: one harmony all through, so the bass gives the shape itself, in four moves: home, its fifth, home, and a note that leads back (the seventh a step away, or the third). Where the harmony moves by itself, it needs no other reason */
  fit.forEach((r, b) => ms.forEach((m, x) => { const p = pcOf(m), g = seg(b); if (m === home) r[x] -= .15; /* home is one note, not one in every octave */ if (still) { if (p === (g === 1 ? C5 : g === 3 && lead !== undefined ? lead : pcOf(home))) r[x] -= 2 } else if (!walk && p === pcOf(home)) r[x] -= g ? .1 : .4 }));
  const way = d => d < 3 ? .04 * d : d === 5 || d === 7 ? .15 : d === 6 ? .5 : d < 6 ? .2 : .4 + .05 * d;
  const go = (b, x, y) => { const d = Math.abs(x - y), turn = b % N === 0, chord = walk && bars[b].first; const held = turn && !walk && (seg(b) & 1) ? .3 * N : 0; if (!d) return held; return way(d) + (d === 12 ? 1 + held : 0) /* an octave is no move */ + (turn ? 0 : chord ? .3 * N : 1.6) };
  let best = null; const h = ms.map((m, x) => x).filter(x => ms[x] === home), starts = h.length && fit[0][h[0]] < 1.5 ? h : ms.map((m, x) => x);
  for (const s of starts) { let cost = ms.map((_, x) => x === s ? fit[0][x] : 1e9); const from = []; for (let b = 1; b < T; b++) { const nx = [], fr = []; for (let y = 0; y < ms.length; y++) { let v = 1e12, k = 0; for (let x = 0; x < ms.length; x++) { const q = cost[x] + go(b, x, y); if (q < v - 1e-9) { v = q; k = x } } nx.push(v + fit[b][y]); fr.push(k) } cost = nx; from.push(fr) }
    let e = 0, v = 1e12; cost.forEach((q, x) => { const z = q + (x === s ? 0 : way(Math.abs(x - s))); if (z < v - 1e-9) { v = z; e = x } }); if (!best || v < best.v - 1e-9) { const m = [e]; for (let b = T - 2; b >= 0; b--) m.unshift(e = from[b][e]); best = {v, m: m.map(x => ms[x])} } }
  const out = {m: best.m, walk, N, slot: bars.map(b => b.slot), rub: bars.map(b => ms.filter(m => rub(b, m)).map(pcOf)), home}; if (fowMemo.size > 47) fowMemo.clear(); fowMemo.set(key, out); return out }
/* FOLLOW, a step at a time: the plan's note for this bar. A chord or a key changed by hand is met at once, on its root where that is clear of the arp, and held to the next line of MOVES */
function fowStep(n, t, perBar, st, alive, send, left, ck) { const bar = Math.floor(n / perBar), kk = 'f' + S.mode + '|' + S.bmv, same = st && st.id && st.kk === kk, turn = same && st.mk !== ck && left === undefined; if (same && !turn && st.mb === bar && st.sl === S.slot && st.snd === S.bassSnd && alive(st)) return st;
  const p = fowPlan(S.bmv, left !== undefined && fowWalk()); let q = bar % p.m.length; if (p.walk) { q = 0; for (let k = 0; k < S.slot; k++) q += barsOf(k); q += Math.max(0, barsOf(S.slot) - left) }
  const clear = m => !p.rub[q].includes(pcOf(m)); let keep = same && st.keep && !turn && bar % p.N !== 0, m = p.m[q]; if (turn && n % (perBar * p.N) && clear(p.home)) { m = p.home; keep = true } else if (keep && clear(st.m)) m = st.m; else keep = false;
  const now = {kk, mb: bar, mk: ck, lc: ck, sl: S.slot, keep, ck, j: 0}; if (st && st.id && st.m === m && st.snd === S.bassSnd && alive(st) && !(n % perBar === 0 && (bassFades() || t - st.t > 400))) return Object.assign({}, st, now);
  const id = ++holdId; send(m, .62, 600, id); return Object.assign({id, t, m, snd: S.bassSnd, c: au.cutsN, fb: !au.synthOn}, now) }
function bassStep(n, t, L, mul, perBar, tick, st, alive, send, left) { const ck = chordSig() + '|' + S.key + S.mode; if (S.bass === 4) return fowStep(n, t, perBar, st, alive, send, left, ck);
  if (S.bass === 2) { const q = (S.bln ? bassWrit : bassLine)(n, L, mul, perBar, !st || st.ck !== ck), q2 = S.bln && L.grid === 12 && mul === 2 ? bassWrit(n + .5, L, mul, perBar, false) : null, sw = q2 ? swingNow(L, 12) : 0;   // (Build 77) q2: TRIPLET at HALF, the arp steps past every second swung eighth of a written line: that note is struck from the step before it, one tick on (OCTAVES, WALK, DUB and PULSE lost half their notes there)
    if (q) send(q.m, q.v, q.len * tick); if (q2) send(q2.m, q2.v, q2.len * tick, 0, tick + arpSwing(n * mul + 1, sw, tick, L) - arpSwing(n * mul, sw, tick, L)); return q || q2 ? {ck, m: (q2 || q).m} : st }
  /* which note is held: DRONE its one; PAD the root while the chord sets the pace, else the note of its written round. It moves only on a bar line that is a multiple of its bars (S.bmv) —
     except when the chord, the key or the scale is changed by hand, which it answers at once */
  const C = bassCh(), N = S.bass === 1 ? BASS_MV[S.bmv] : 0, kk = S.key + '|' + S.mode + '|' + S.bass + '|' + S.bmv, bar = Math.floor(n / perBar), same = st && st.id && st.kk === kk; let lc = same && st.lc || ck;
  let j = same ? st.j : 0, mb = same ? st.mb : bar, mk = same ? st.mk : ck, m;
  /* (Build 80) under chords that walk, a slow PAD holds its note on for as long as it belongs to the chord that is sounding (and sits a half step under none of it); a chord it does not belong to takes it along, to its root, on that chord's own bar line */
  const pcs = S.bass === 1 ? (S.slots[S.slot] && !notesOn() ? S.slots[S.slot] : chordNow()).map(pcOf) : null, fits = m => pcs.includes(pcOf(m)) && !pcs.includes(pcOf(m + 1));
  if (S.bass === 3) m = bassHome(); else if (!N || !same) m = C.root;
  else { m = st.m; const turn = st.mk !== ck; if (turn && (!(autoRun() && !notesOn()) || !fits(m))) { j = 0; m = C.root; mk = ck; if (!(autoRun() && !notesOn())) mb = bar } else if (turn) { mk = ck; j = 0 }
    if (bar > mb && (bar >= (Math.floor(mb / N) + 1) * N) /* (Build 77) its line is due or already passed: a stall across the bar line does not cost the move */ || n % perBar === 0 && bar % N === 0 && bar !== mb) { mb = bar; lc = ck; if (turn && !(st.m === C.root && st.lc === ck)) { j = 0; m = C.root } /* a new chord on the line: its root (a loop come round to the chord of the last line, the PAD still on that root: it moves on, or it would be a DRONE) */ else { j = (j + 1) % 8; m = bassAt(C, C.mv[j]); for (let q = 0; q < 7 && m === st.m; q++) { j = (j + 1) % 8; m = bassAt(C, C.mv[j]) } } } }
  if (st && st.id && st.m === m && st.snd === S.bassSnd && alive(st) && !(n % perBar === 0 && (bassFades() || t - st.t > 400))) return same && st.mb === mb && st.mk === mk && st.lc === lc ? st : Object.assign({}, st, {kk, j, mb, mk, lc});
  const id = ++holdId; send(m, .62, 600, id); return {id, t, m, snd: S.bassSnd, c: au.cutsN, ck, kk, j, mb, mk, lc, fb: !au.synthOn} }   // (Build 77) fb: struck while the synth engine was away
let bassSt = null, bassLog = [];   // bassLog: what it struck lately, for the lit key on RANGE
/* (Build 78) what the PAD holds bar after bar with MOVES at i while AUTO walks the chords, far enough to hear every turn of it (nine times the bars after which chords and moves meet again). RANGE passes over a MOVES value that
   plays what the one you are on plays: 1 BAR is CHORDS while every chord lasts a bar, and so on (a dead step) */
const padMemo = {k: '', v: {}, s: [], u: {}};   // s: which chord sounds in each of those bars · u: the notes held under one chord (what RANGE lights)
let padFrom = 0;   // (Build 78) the chord PLAY started on: the PAD's round is walked from there (stopped, from the chord PLAY will start on: with AUTO on, the first)
function padRound(i) { const f = clamp(S.playing ? padFrom : autoRun() ? 0 : S.slot, 0, S.slots.length - 1), key = S.slots.join('/') + '|' + S.slots.map((_, q) => barsOf(q)).join() + '|' + S.key + '|' + S.mode + '|' + f; if (padMemo.k !== key) { padMemo.k = key; padMemo.v = {}; padMemo.u = {} } if (padMemo.v[i] !== undefined) return padMemo.v[i]; padMemo.s = [];
  const m0 = S.bmv, s0 = S.slot, len = S.slots.reduce((a, _, q) => a + barsOf(q), 0), o = []; let st = null, cb = 0, g = 16; while (g % len) g += 16; S.bmv = i; S.slot = f;
  try { for (let n = 0; n < Math.min(1024, g * 9); n++) { if (n > 0 && ++cb >= barsOf(S.slot)) { cb = 0; S.slot = (S.slot + 1) % S.slots.length } st = bassStep(n, 0, null, 1, 1, 0, st, () => true, () => {}, barsOf(S.slot) - cb); o.push(st.m); padMemo.s.push(S.slot) } } finally { S.bmv = m0; S.slot = s0 }
  return padMemo.v[i] = o.join() }
const bassRest = () => { if (bassSt && bassSt.id && bassSt.c === au.cutsN) au.releaseHeld(0, bassSt.id); bassSt = null };
/* (Build 78) the bars are counted afresh (a new DIRECTION or VARIATION starts the figure on a bar line, a new RATE or groove counts from the bar it falls in): the PAD's last move is
   counted on the new count. ob: this bar on the old count, b: on the new · line: on its bar line. A move that was due comes on the new count's first line of MOVES at or after it: never lost, and never before its bars (it moved early) */
function padAgain(ob, b, line) { const N = BASS_MV[S.bmv]; if (!bassSt || !bassSt.id || S.bass !== 1 || !N) return; const d = (Math.floor(bassSt.mb / N) + 1) * N - ob + b; bassSt = Object.assign({}, bassSt, {mb: Math.ceil(Math.max(d, line ? b : b + 1) / N) * N - N}) }
const bassHear = () => { if (!S.playing || !bassOn()) return -1; const t = au.heard(); let m = -1; for (const q of bassLog) { if (q.t > t) break; m = t < q.t + q.d ? q.m : -1 } return m };
function schedule() {
  if (S.dyn && S.playing) dyNorm();   // (Build 79) worked out before the clock is read: a new pattern never makes a step late
  // the echoes are counted in the groove's own steps (a note you try with Y while stopped echoes in time too)
  { const G = lanesNow(); au.groove(G.grid === 12 ? 3 : 4, swingNow(G, G.grid) > .5) }
  if (!S.playing) { diag.lastCall = 0; return }   // (Build 68) the time the music stands stopped is not a gap in the clock: the next call measures afresh
  if (joinGrid) { if (!au.ready()) return; gridJoin(joinLead) }   // (Build 78) a rebuilt sound system: the music comes back on the old grid's next bar line, once its clock runs
  const L = lanesNow(), grid = L.grid, step = stepSeconds(grid), swing = swingNow(L, grid), tick = tickSec(grid), mul = R.RATES[S.rate].mul, perBar = Math.round(grid / mul);   // perBar: the arp's steps in one bar of the groove (HALF half as many, DOUBLE twice)
  const now = au.now(), horizon = now + (arc.on && S.screen === 'arcade' && !arc.settings ? (arc.lead = Math.min(AR.LEAD, (arc.lead || .2) + .1)) : (arFar(), arc.lead = .2));   // 200 ms ahead: handheld timers can stall ~100 ms · (Build 66) ARCADE: 1.85 s, so every note is on the road before it sounds
  diag.calls++; const gap = performance.now() - diag.lastCall; if (diag.lastCall) diag.maxGap = Math.max(diag.maxGap, gap); diag.lastCall = performance.now();
  { const sg = patSig(), was = patKey; if (sg !== was) { patKey = sg; if (was && !(arc.on && S.screen === 'arcade') && clockKey && +clockKey.split('/')[2] === S.bpm) { const i = stepLog.findIndex(e => e.t >= now + .03 && e.nt !== undefined);   // (Build 72) see patSig (a new TEMPO keeps its own pivot, below)
    if (i >= 0) { const e = stepLog[i]; au.dropFrom(e.t - 1e-4); stepBack(i); if (autoRun()) S.slot = clamp(e.slot, 0, S.slots.length - 1);
      for (let k = events.length - 1; k >= 0; k--) if (events[k].t >= e.t - 1e-4) events.splice(k, 1); for (let k = barTimes.length - 1; k >= 0; k--) if (barTimes[k] >= e.t - 1e-4) barTimes.splice(k, 1) } } } }
  /* ONE CLOCK (2.26.1, Zac 12-15: "I switch RATE to HALF mid beat, and now the beat sounds off BPM"): the drums' sixteenths are the master clock
     (it runs even with the drums off). When RATE, the groove's grid or the tempo changes, the arp's next step is moved onto that clock: the
     first step of the new length that falls on the master grid counted from the current bar line — so the two can never drift apart. */
  { const key = S.rate + '/' + grid + '/' + S.bpm; if (clockKey && key !== clockKey && drumT > 0) { const [r0, g0, b0] = clockKey.split('/').map(Number);
      /* a new TEMPO keeps the place in the bar (2.45.1 — the re-count below, used for a tempo too, dropped a step on nearly every BPM press and a held
         BPM arrow silenced the arp): the next tick stays where it is, the arp keeps its distance from it in ticks, everything after runs at the new speed */
      redo = [];   // (Build 78) the clock re-times: what a replan kept is planned on the new count
      if (b0 !== S.bpm) { { let back = drumT > nextT + 1e-6 ? Math.min(drumNo, Math.floor((drumT - nextT) / clockTick + 1e-6)) : 0; while (back > 0 && drumT - back * clockTick - (au.dLag || 0) - .003 <= au.now()) back--; if (back > 0) { drumT -= back * clockTick; drumNo -= back; const c = drumT - (au.dLag || 0) - .003, h = drumLog.slice().reverse().find(x => x.n === drumNo - 1); au.cutDrumsFrom(c); if (h && drumNo > 0 && h.t - (au.dLag || 0) >= c && h.t < drumT + clockTick) drumBack = h } }   /* (the tick before, swung so late (75% in eighths) that it stood on the cut, went with it: it is handed over again where it stood) */   /* (Build 78) NOTHING PLANNED PAST THE TURN STAYS AT THE OLD TEMPO: the arp planned again from an earlier step (a FACTORY preset sets its tempo, then its sound) left drums already handed over after it at the old tempo, up to 108 ms off; they are taken back and the drum clock steps back to the first of them */
        const nt = 60 / S.bpm / (g0 === 12 ? 3 : 4), k = nt / clockTick, T0 = Math.min(nextT, drumT); nextT = T0 + (nextT - T0) * k; drumT = T0 + (drumT - T0) * k; clockTick = nt }   // (the pivot is whichever comes first, the arp's next step or the next tick: all before it at the old speed, all after at the new)
      /* a new GRID or RATE: both re-counted from the bar line the drums are in (an arp step that falls just before it stays in the old bar) */
      if (r0 !== S.rate || g0 !== grid) { const bar = drumT - (drumNo % clockGrid) * clockTick, nd = Math.ceil((drumT - bar) / tick - 1e-6); drumNo = nd; drumT = bar + nd * tick;
        let n = Math.ceil((nextT - bar) / step - 1e-6); const n0 = stepNo, t0 = nextT, po = Math.round(g0 / R.RATES[r0].mul), bs = perBar * step; nextT = bar + n * step; while (n < 0) n += perBar; stepNo = n; padAgain(Math.floor(n0 / po) + Math.round((nextT - (n % perBar) * step - t0 + (n0 % po) * bs / po) / bs), Math.floor(n / perBar), n % perBar === 0) } }   // (Build 78) and the PAD's last move with them
    clockKey = key; clockTick = tick; clockGrid = grid }
  // a stall (device busy) must never be "caught up" by firing every missed note at once — skip ahead cleanly instead
  /* (Build 77) judged by when the step SOUNDS, its swing counted (a press that planned a swung note again put it back at its straight place, already past: taken for a stall, the note was skipped) — and after ONE CLOCK above, so a late pass that also sees a new tempo, grid or RATE skips on the new grid (it skipped on the old one with the new step length: arp and drums stayed a fraction of a step apart until the next STOP) */
  if (nextT + arpSwing(stepNo * mul, swing, tick, L) < now - .03) { const missed = Math.ceil((now - nextT) / step); diag.skipped += missed; let lineT = -1;
    /* (Build 67 audit) a bar line among the skipped steps still counts — the chords step on, the bar is numbered and planned (it was passed over, and the chords ran a bar late from then on) */
    for (let s = stepNo; s < stepNo + missed; s++) if (s % perBar === 0) { if (autoRun() && barNo > 0 && ++chordBars >= barsOf(S.slot)) { chordBars = 0; S.slot = (S.slot + 1) % S.slots.length } lineT = nextT + (s - stepNo) * step; barNo++; barTimes.push(lineT); barPk = {n: s, i: picker.i, walk: picker.walk, seed: picker.seed, bag: picker.bag && picker.bag.slice(), gc: picker.gc}; if (arc.on) arc.bars.push({t: lineT, len: perBar * step, n: barNo}) }
    if (lineT >= 0) au.bar(lineT, perBar * step, step, 60 / S.bpm / au.tapeSpeed() / (grid === 12 ? 3 : 2), swing > .5, tick, barNo - 1);
    stepNo += missed; nextT += missed * step }
  let P = pool(), order = drawnOrder(); const shape = shapeNow();
  if (strAt !== chordSig() || strAu !== au.ac) tuneStr(au.now());   // (Build 76) STRINGS rings the chord there is
  au.earSet(PUNCHKEYS.some(k => { const f = S.punchMap[k]; return f !== 'rpt' && AU.KIND[f] === 'stt' }));   // (Build 76) a button that turns the last beats round has to have heard them
  const bassNow = bassOn() && !notesRest(); if (bassSt && (!bassNow || (bassSt.id && (S.bass === 2 || (bassSt.fb && au.synthOn))))) bassRest();   // (Build 73) switched off, or PAD to ARP: the held note is let go · (Build 77) or struck while the synth engine was away (a rebuilt sound system): let go, and struck again in its own sound
  if (picker.gq) for (const g of picker.gq) if (!g.done && g.at < now - .03) g.done = true;   // (Build 77) a ghost whose moment has passed is let go, as a stalled step is (after a stall, or a preset loaded while playing, the next step planned sent every waiting ghost at once, late)
  while (nextT < horizon) {
    const snap = {nt: nextT, pi: picker.i, pw: picker.walk, ps: picker.seed, pb: picker.bag && picker.bag.slice(), pr: picker.root, bar: barNo, slot: S.slot, cb: chordBars, bh: bassSt, gc: picker.gc};   // (Build 49) where this step began: a new sound can play it again
    let sl = step; if (redo.length > 1 && Math.abs(redo[0] - nextT) < 1e-6) { sl = redo[1] - redo[0]; redo.shift() } else if (redo.length) redo = [];   // (Build 78) a step planned again: its own length, to the next step already planned
    const sw = arpSwing(stepNo * mul, swing, tick, L), t0 = nextT + sw;   // the arp's swing, read off the shared grid
    let rs = null;
    if (stepNo % perBar === 0) { if (autoRun() && barNo > 0 && ++chordBars >= barsOf(S.slot)) { chordBars = 0; S.slot = (S.slot + 1) % S.slots.length; P = pool(); order = drawnOrder() }   // the chords step on by themselves
      if (bridge) { bridgeLand(); P = pool(); order = drawnOrder(); figPend = true }   // (Build 79) THE B SECTION lands here
      if (figPend) { figPend = false; rs = {m: JSON.stringify(mst), l: JSON.stringify(LEAK), n: stepNo}; padAgain(Math.floor(stepNo / perBar), 0, true); stepNo = 0; figHome() }   // (Build 72) the figure from its beginning, on this bar line (rs: what it was, should this step be planned again) · (Build 78) n: the step it was, so a step planned again starts the figure again from the same place
      barNo++; barTimes.push(t0); barPk = {n: stepNo, i: picker.i, walk: picker.walk, seed: picker.seed, bag: picker.bag && picker.bag.slice(), gc: picker.gc}; if (arc.on) arc.bars.push({t: t0, len: perBar * step, n: barNo}); au.bar(t0, perBar * step, step, 60 / S.bpm / au.tapeSpeed() / (grid === 12 ? 3 : 2), swing > .5, tick, barNo - 1) }   // each bar line: REPEAT and TREMOLO are planned for this bar, on its grid
    const ck = chordSig(); if (ck !== strAt) tuneStr(t0); if (bassRoot() && stepLog.length && stepLog[stepLog.length - 1].ck !== ck) { picker.i = 0; picker.walk = 0; picker.bag = null; picker.root = true }   // (Build 72) A BASS THAT LANDS: a new chord starts the line again, its first note the chord's root (emitStep)
    stepLog.push(Object.assign({t: t0, n: stepNo, grid, dur: sl, ck}, snap, rs ? {rs} : null));
    inStep = sl; emitStep(stepNo, t0, sl, L, P, order, shape, picker, (t, m, v, d, o) => { if (!notesRest()) au.note(t, m + octAt(t, stepNo, m), v, d, S.engine, sndB(), octOpt(t, soundOpt(o))) }, e => { if (notesRest()) return; events.push(e); if (arc.on && S.screen === 'arcade') arFeed(e) }, k => (k > stepNo && redo.length ? (k - stepNo <= redo.length ? redo[k - stepNo - 1] : redo[redo.length - 1] + (k - stepNo - redo.length) * step) : nextT + (k - stepNo) * step) + arpSwing(k * mul, swing, tick, L));   // (Build 78) a ghost among steps planned again: at that step's own place · (Build 77) the ghosts on the notes' own swing, as an EXPORT has them (they kept the old sixteenth swing: on swung eighths or TRIPLET an echo sounded before its step, and doubled the note there)
    if (bassNow) bassSt = bassStep(stepNo, t0, L, mul, perBar, tick, bassSt, q => q.c === au.cutsN, (m, v, d, hold, dt) => { au.note(t0 + (dt || 0), m, v, d, 0, slotB(0, S.bassSnd), bassOpt(hold, nextT - (stepNo % perBar) * step, perBar * step)); bassLog.push({t: t0 + (dt || 0), m, d}); if (bassLog.length > 96) bassLog.splice(0, 32) }, autoRun() ? barsOf(S.slot) - chordBars : undefined);   // (Build 73) the BASS underneath
    inStep = 0; nextT += sl; stepNo++;
  }
  { const ds = 60 / S.bpm / 4 / au.tapeSpeed(), B = S.drums ? BEATS[S.drums].lv[S.drumLv] : null;   // (ds: a sixteenth — how long a swell or a reverse lasts)   // the drums keep the tempo's own sixteenths, whatever RATE the arp is at (and with the drums off this clock still runs, silently)
    if (drumT < now - .03) { let b0 = nextT - (stepNo % perBar) * step; while (b0 > now) b0 -= perBar * step; drumNo = Math.max(0, Math.ceil((now - b0) / tick - 1e-6)); drumT = b0 + drumNo * tick }   // (re)joined on the arp's bar line, on the arp's grid
    const sk = !!(S.drums && BEATS[S.drums].soft);   // the soft kit
    if (!!au.drumsMuted !== !!S.drumMute) au.muteDrums(!!S.drumMute);
    if (drumBack) { const h = drumBack; drumBack = null; if (B && S.playing) drumTick(au, B, drumStep(grid, h.n % grid), h.t, h.n, ds, sk) }
    while (drumT < Math.min(horizon, now + .2)) { const qi = drumNo % grid, q = drumStep(grid, qi), t = drumT + arpSwing(qi, swing, tick, L); if (!B) { drumT += tick; drumNo++; continue } drumLog.push({n: drumNo, t}); if (drumLog.length > 24) drumLog.shift(); drumTick(au, B, q, t, drumNo, ds, sk);   // (Build 78) the beat on the arp's own swing: in eighths the off-beat eighths move together, the odd sixteenths keep the sixteenth swing they had
      drumT += tick; drumNo++ } }
  while (events.length && events[0].t < au.now() - 2) events.shift();
  while (barTimes.length > 8) barTimes.shift();
  while (stepLog.length && stepLog[0].t < au.now() - 2) stepLog.shift();
  if (picker.gq && picker.gq.length) picker.gq = picker.gq.filter(g => !g.done || g.at > au.now() - .5);   // (Build 72) ghosts long heard are let go
}
/* THE KEEP-UP GUARD (Build 66, Zac 12-18: "I just selected beds and driftwood and my game like totally crashed ... super slow, chipped up and broken" ·
   "crazy warbled terrible slow down sounds when I rate beds prog keys in the LAB"). Measured on the Nova: a BEDS sound costs a third of its chip on its
   own, and with long pad tails up to 24 notes can ring at once — more than it can compute, so the sound falls behind real time (that IS the slow-down
   and the warble). Every second the game checks that the sound kept real time; when it fell behind, fewer notes may ring at once (the oldest tails fade
   in 10 ms, no click); after twelve healthy seconds they come back two at a time. A device that keeps up never trips it. */
const guard = {c: 0, p: 0, cap: 24, ok: 0, trips: 0, bad: 99, snd: ''};   // (Build 67 audit) bad: the fewest voices that have fallen behind on this sound — the count does not climb back to that (it used to try again every twelve seconds, and fall behind again every time)
setInterval(() => { const ac = au.ac, wn = performance.now() / 1000; if (!ac || ac.state !== 'running' || document.hidden || !S.playing) { guard.c = 0; guard.since = wn; return } if (guard.since === undefined) guard.since = wn; if (wn - guard.since < WARM) { guard.c = 0; return }   /* (Build 71) a sound that has just started, woken or been rebuilt reports stale times for a few seconds: not a lag (it cut his voices to 12 after every wake) */ if (guard.ac !== ac) { guard.ac = ac; guard.c = 0; guard.since = wn; try { ac.addEventListener('statechange', () => { guard.c = 0 }) } catch (e) {} }   /* (Build 66 audit) a rebuilt sound clock starts at 0 · (Build 67 audit) and a sound clock that was stopped and started again within the second (a short leave and return) is measured afresh: its time away used to be read as the sound falling behind */
  { const sn = S.engine + ':' + S.sound[S.engine] + ':' + S.lab; if (sn !== guard.snd) { guard.snd = sn; guard.bad = 99 } }   // (another sound: what it can carry is found out anew)
  const ts = ac.getOutputTimestamp ? ac.getOutputTimestamp() : null, c = ts && ts.contextTime ? ts.contextTime : ac.currentTime, p = ts && ts.performanceTime ? ts.performanceTime / 1000 : performance.now() / 1000;
  if (guard.c) { const lag = (p - guard.p) - (c - guard.c);   // how far the sound fell behind the clock on the wall in this second
    if (lag > .05 + 2.5 * Math.max(0, (ac.baseLatency || 0) - .025) && ((ac.baseLatency || 0) <= .025 || rw.rate < .985)) { guard.ok = 0; guard.trips++;   // (Build 68) with a longer buffer than the usual the output clock moves in long steps: more is allowed, and the sound clock itself must be running slow
      guard.bad = Math.min(guard.bad, guard.cap); const n = Math.max(6, guard.cap - 4); if (n !== guard.cap) { guard.cap = n; au.voiceCap(n); A.log('keep-up', {cap: n, lag: Math.round(lag * 1000)}) } }
    else if (guard.cap < Math.min(24, guard.bad - 2) && ++guard.ok >= 12) { guard.ok = 0; guard.cap = Math.min(24, guard.cap + 2); au.voiceCap(guard.cap) } }
  guard.c = c; guard.p = p }, 1000);
A.guard = () => Object.assign({}, guard);
/* (Build 71) THE LOAD GUARD (Zac 12-20 on the Mangmi: punch-ins mashed, and the sound "glitched and failed"). The keep-up guard hears the sound fall behind
   only once it has — and on a handheld every block the device waits for in vain makes its browser hold a longer buffer for good, until it runs away. The
   limiter measures how busy the audio thread is (js/audio.js); past LOAD_HI of it, four fewer notes may ring on each engine but the bass, and only notes
   already letting go fade (the quietest, in 10 ms: never one still sounding, the newest, a held or a MONO note). Below LOAD_OK for three seconds they come
   back two at a time. Where the load is fine, or not measured (a computer), it never acts.
   (Build 78) It lets go as the keep-up guard does. Measured on the Mangmi: seven BEDS presets play at 0.60 to 0.66, so they never read below LOAD_OK and stayed
   thinned until STOP, also on the next preset. Now a reading under LOAD_UP is a calm one; another sound or another preset starts with every note and EVOLUTION
   in full; and the easing of EVOLUTION ends after eight calm seconds, once per sound (eased again, it stays eased: it does not flap). (Build 77's
   held try also kept the count that last tripped the guard and never climbed back to it; that memory learned from counts the guard itself had just cut, and
   left the thinning for good in ordinary play: it is not kept) */
const LOAD_HI = .75, LOAD_EVO = .84, LOAD_OK = .62, LOAD_UP = .69, LOAD_SETTLE = 2.5, shed = {ok: 0, trips: 0, last: -99, peak: 0, t0: 0, n: 0, said: -99, snd: '', calm: 0, eases: 0, ups: 0, evo0: -99, hot: -99};   // (LOAD_SETTLE: the first seconds of play are not read — measured on the Mangmi, a first play reads 0.77 for a moment while the audio thread readies its code, then 0.55)
au.onLoad = ld => { const w = performance.now() / 1000; shed.peak = Math.max(shed.peak, ld);
  const fresh = keep => { shed.ok = 0; shed.calm = 0; shed.eases = 0; shed.ups = 0; shed.hot = -99; if (!keep) au.evoEase(false); if (au.voiceSoft() < 24) au.voiceUnshed(24) };
  if (!S.playing || document.hidden) { shed.t0 = w; au.lite = false; const n = Object.values(au.evo).filter(v => v).length, busy = n > 1 && ld > .52 - .02 * (n - 1); fresh(busy); if (busy) au.evoEase(true); return }   // (Build 78) a device busy even at rest (the Mangmi reads 0.59, a computer next to nothing) keeps several EVOLUTIONs in turns for the next play: PLAY with all six up stopped the sound if (w - shed.t0 < LOAD_SETTLE) return;
  { const sn = S.engine + ':' + S.sound[S.engine] + ':' + S.lab + ':' + S.presetName; if (sn !== shed.snd) { shed.snd = sn; const n = Object.values(au.evo).filter(v => v).length; fresh(n > 1 && ld > LOAD_OK - .02 * (n - 1)) } }   // (Build 78) another sound, or another preset on the same one: what it can carry is found out anew
  if (ld > LOAD_OK) shed.hot = w;   // (Build 78) near the limit: the BEDS world draws at 30 a second for the next eight seconds (drawFrame)
  au.lite = ld > LOAD_HI || (!!au.lite && !(ld < LOAD_OK));   // and while it is that busy, a punch let go rings out sooner (ECHO THROW, WASH: js/audio.js)
  /* (Build 78) a heavy preset starts EVOLUTION eased: over LOAD_OK in the first four seconds after EVOLUTION comes up, it starts one effect at a time. Measured on the
     Mangmi: SUN ON WATER (0.60) with all six at 50 overran the audio thread at once (one dropout), and the easing came only after the first reading over LOAD_EVO */
  { const up = Object.values(au.evo).filter(v => v).length; if (up > shed.ups) shed.evo0 = w; shed.ups = up }   // (Build 78) when EVOLUTION comes up (or more of it, or on another sound)
  const more = .02 * Math.max(0, shed.ups - 1);   // (Build 78) every kind up after the first asks for more of the thread than the reading shows yet: six on SUN ON WATER (0.58) went past the end before a reading over LOAD_EVO came
  if (shed.ups && !au.ease && (ld > LOAD_EVO - more || (ld > LOAD_OK - more && w - shed.evo0 < 4))) { shed.eases++; shed.calm = 0; au.evoEase(true); A.log('ease', {load: +ld.toFixed(2)}) }
  else if (au.ease && shed.eases < 2) { if (ld < LOAD_OK - more) { if (++shed.calm >= 32) { shed.calm = 0; au.evoEase(false) } } else shed.calm = 0 }   // (Build 78) calm again for eight seconds: EVOLUTION plays in full again (it used to stay eased for every later preset until STOP)
  if (ld > LOAD_HI) { shed.ok = 0; shed.trips++; shed.last = w; au.voiceShed(4); shed.n++; if (w - shed.said >= 5) { shed.said = w; A.log('shed', {load: +ld.toFixed(2), soft: au.voiceSoft(), n: shed.n}); shed.n = 0 } }   // (Build 78) one line in five seconds at the most, n = the readings it stands for: a line for every reading, four a second, wiped the 400-line diary in under two minutes of a busy spell
  else if (ld < LOAD_UP && au.voiceSoft() < 24) { if (++shed.ok >= 12) { shed.ok = 0; au.voiceUnshed(2) } }
  else shed.ok = 0 };
A.shed = () => Object.assign({soft: au.voiceSoft(), load: au.loadNow()}, shed);
// (Build 68) the runaway watch: once its audio thread falls behind, the browser makes up to 70 % more sound than plays and never catches up, so a sound clock 10 % off over four seconds, twice running, rebuilds with the next longer buffer
const rw = {hist: [], bad: 0, trips: 0, last: -99, rate: 1, ac: null, since: 0, tick: 0, late: -99, first: -999, held: 0}, WARM = 5;   // (Build 71) WARM: seconds a new, started or woken sound system is left to settle before either watch reads it
/* (Build 71) a JUMP is not a runaway: the output restarting (a cable, a route change, a wake) moves the sound clock on once, by a fraction of a second, and it then keeps
   time — read over four seconds that showed as 1.17 of real time and stepped his buffer up for good (40 → 60 ms), and the rebuild's own start-up then read 1.33
   (→ 100 ms). Now a runaway must be off in at least three of the four seconds; one second far off with the rest on time starts the count afresh */
/* (Build 72, the Mangmi's volume glitch: volume presses while the store compiled an update starved the sound's thread; two rebuilds in a row made it worse and left a longer
   buffer) THE DEVICE IS SWAMPED when this page's own once-a-second and 25 ms timers come late: something else has the processor. A rebuild then only adds work, so both
   watches wait until it has been calm for three seconds (at most twenty: a clock still wrong by then is rebuilt once regardless) */
const swamped = (w = performance.now() / 1000) => w - rw.late < 3;
setInterval(() => { const ac = au.ac, w = performance.now() / 1000; if (!document.hidden && rw.tick && (w - rw.tick > 1.35 || diag.maxGap > 220)) rw.late = w; rw.tick = document.hidden ? 0 : w; if (!ac || ac.state !== 'running' || document.hidden) { rw.hist.length = 0; rw.bad = 0; rw.since = w; return }
  if (rw.ac !== ac) { rw.ac = ac; rw.hist.length = 0; rw.bad = 0; rw.since = w } if (w - rw.since < WARM) return;
  rw.hist.push([w, ac.currentTime]); if (rw.hist.length > 5) rw.hist.shift(); if (rw.hist.length < 5) return;
  const rate = (ac.currentTime - rw.hist[0][1]) / (w - rw.hist[0][0]), per = rw.hist.slice(1).map((h, i) => (h[1] - rw.hist[i][1]) / (h[0] - rw.hist[i][0])), off = per.filter(r => r > 1.05 || r < .95).length; rw.rate = rate;
  if (off <= 1 && per.some(r => Math.abs(r - 1) > .3)) { rw.hist = [rw.hist[rw.hist.length - 1]]; rw.bad = 0; return }   // a jump: start the count afresh
  rw.bad = (rate > 1.1 || rate < .9) && off >= 3 ? rw.bad + 1 : 0;
  const held = PUNCHKEYS.some(k => S.punch[k]); if (held || Object.keys(au.pkS).some(k => k !== 'octave' && au.punchLive(k))) rw.pk = w;
  /* (Build 71) a runaway that comes while punches are being played (or the load guard is at work) is the audio thread being full, not a buffer too short
     for the device: it is cleared by the rebuild — and never while a punch is held, only once it is let go — but the buffer is not made longer for it */
  /* (Build 72) one late spell is cleared by one rebuild with the SAME buffer; only a clock that runs away again within two minutes of that, with nothing else to blame
     (no punches, no load guard, no swamped device), gets the longer one */
  if (rw.bad < 2) { rw.held = 0; if (S.playing && Math.abs(rate - 1) < .02) { latTry.good++; if (latTry.good === 300) latTry.trial = false; if (latStep > 0 && latTry.good % 60 === 0) latKeep() } return }
  if (S.playing && w - rw.last > 15 && !held) { if (!rw.held) rw.held = w; const sw = swamped(w); if (sw && w - rw.held < 20) return;
    const busy = sw || w - (rw.pk || -99) < 8 || w - shed.last < 8, again = w - rw.first < 120, was = au.latency; rw.bad = 0; rw.held = 0; rw.last = w; rw.trips++;
    if (!busy) { if ((again || latTry.trial) && latStep < LAT_STEPS.length - 1) { latStep++; latTry = {good: 0, wait: latTry.trial ? 30 : 0, trial: false}; latKeep() } rw.first = w }
    au.latency = LAT_STEPS[latStep]; A.log('runaway', {rate: +rate.toFixed(2), from: was, to: au.latency, busy, swamped: sw}); console.log('ARPCADE runaway: sound clock at ' + rate.toFixed(2) + ' of real time, rebuilt with buffer ' + au.latency); rebuildAudio('the sound clock ran away from real time', 1) } }, 1000);   // (the music rejoins a second later: the new sound system starts up in silence, not under a full arp)
A.runaway = () => ({trips: rw.trips, rate: rw.rate, latency: au.latency, step: latStep, swamped: swamped(), try: latTry});
/* (Build 67 audit) a step that throws: the clock still moves past it (the same step used to be handed over again every 25 ms), the machine's memory is built afresh (a damaged one would throw on every step), and each distinct error goes to the console once, where a test can see it */
let schedErr = '', inStep = 0; const schedSeen = {}; setInterval(() => { try { schedule() } catch (e) { const m = String(e && e.stack || e).slice(0, 300); if (inStep) { nextT += inStep; stepNo++; inStep = 0 } mst.key = ''; if (m !== schedErr) { schedErr = m; A.log('ERROR schedule', m); logFlush() } if (!schedSeen[m]) { schedSeen[m] = 1; console.error('ARPCADE schedule: ' + m) } } }, 25);
/* diagnostics: in the Android app, every 5 s the device logs how the clock, sound and drawing are keeping up (read with adb logcat) */
const diag = {calls: 0, lastCall: 0, maxGap: 0, skipped: 0};
/* the audio clock should move as fast as the wall clock. If it crawls while the sound system says it is running, the device's sound thread is
   choking — the "stuck broken loop" kind of trouble — and that goes in the log, with what was playing. */
let hw = {wall: 0, ct: 0, n: 0, skip: 0, gap: 0, slow: 0, s5: 0, g5: 0};
setInterval(() => { const ac = au.ac; if (!ac) return; const w = performance.now() / 1000, ct = ac.currentTime;
  if (hw.wall && ac.state === 'running' && !document.hidden) { const rate = (ct - hw.ct) / (w - hw.wall);
    if (rate < .85 || rate > 1.15) { hw.slow++; A.log('audio-clock', {rate: +rate.toFixed(2), state: ac.state, playing: S.playing, fx: Object.keys(au.wets).filter(k => au.wets[k] !== 0), voices: au.voices ? au.voices.length : 0}) } }
  hw.wall = w; hw.ct = ct; hw.skip += diag.skipped; hw.gap = Math.max(hw.gap, diag.maxGap); hw.s5 += diag.skipped; hw.g5 = Math.max(hw.g5, diag.maxGap); diag.skipped = 0; diag.maxGap = 0;   // (Build 67 audit) s5 · g5: the same two counts kept for the device's five-second line, which read them just after they were zeroed here and always said 0
  if (S.playing && ++hw.n % 6 === 0) { const p = A.perf || {n: 0, sum: 0, max: 0};
    A.log('health', {state: ac.state, sr: ac.sampleRate, out: Math.round((ac.outputLatency || ac.baseLatency || 0) * 1000), bpm: S.bpm, eng: S.engine, snd: S.sound[S.engine], cx: S.cx, skipped: hw.skip, timerGap: Math.round(hw.gap), frameMs: p.n ? +(p.sum / p.n).toFixed(1) : 0, voices: au.voices ? au.voices.length : 0, fx: Object.keys(au.wets).filter(k => au.wets[k] !== 0).map(k => k + ' ' + au.wets[k]), slowClock: hw.slow}); hw.skip = 0; hw.gap = 0; hw.slow = 0 } }, 5000);
const dg = {w: 0, ct: 0, ac: null};   // (Build 68) the sound clock against the wall clock over each five seconds, for the device's line
if (/[?&]native/.test(location.search)) setInterval(() => {
  const ac = au.ac, p = A.perf || {n: 0, sum: 0, max: 0}, w = performance.now() / 1000, ct = ac ? ac.currentTime : 0, clock = ac && dg.ac === ac && dg.w && ac.state === 'running' ? +((ct - dg.ct) / (w - dg.w)).toFixed(3) : null; dg.w = w; dg.ct = ct; dg.ac = ac;
  // (Build 68) clock: the sound clock against the wall (1.000 keeps time; 1.004 or more, a dropout) · lat: the buffer asked for · cap, keepUp: the keep-up guard · runaways: its rebuilds · voices: notes ringing on the audio thread
  console.log('ARPDIAG ' + JSON.stringify({playing: S.playing, engine: S.engine, sound: S.sound[S.engine], cx: S.cx, fxOn: Object.keys(au.wets).filter(k => au.wets[k] !== 0),
    audio: ac ? ac.state : 'none', sr: ac && ac.sampleRate, baseMs: ac && Math.round((ac.baseLatency || 0) * 1000), outMs: ac && Math.round((ac.outputLatency || 0) * 1000),
    clock, lat: au.latency, cap: guard.cap, keepUp: guard.trips, load: au.loadNow() == null ? null : +au.loadNow().toFixed(2), loadPeak: +shed.peak.toFixed(2), soft: au.voiceSoft(), sheds: shed.trips, runaways: rw.trips, voices: (au.voices ? au.voices.length : 0) + au.synthVoices(), skippedSteps: diag.skipped + hw.s5, timerMaxGapMs: Math.round(Math.max(diag.maxGap, hw.g5)), frameAvgMs: p.n ? +(p.sum / p.n).toFixed(1) : 0, artMs: +artMs.toFixed(1), artHalf, frameMaxMs: Math.round(p.max), frames: p.n}));
  hw.skip += diag.skipped; hw.gap = Math.max(hw.gap, diag.maxGap); diag.maxGap = 0; diag.skipped = 0; hw.s5 = 0; hw.g5 = 0; shed.peak = 0; if (A.perf) { A.perf.n = 0; A.perf.sum = 0; A.perf.max = 0 }
}, 5000);
/* RANGE: three keyboards, each set to any octave (-3 … +3) or OFF. The arp plays the chord in every octave that's on. */
const OCT_MIN = -3, OCT_MAX = 3;
const fold = n => { if (!Number.isFinite(n)) return 60; while (n < 21) n += 12; while (n > 108) n -= 12; return n };   // (Build 67 audit) not a number: middle C, never NaN and never an endless loop   // every note stays on the piano (A0–C8): nothing sub-audible, nothing past hearing
/* the keyboards the arp plays through (a RANGE change is set, and heard, the moment it is made) */
/* (Build 67 audit) a keyboard set past the end of the piano comes back by whole octaves AS A CHORD — every note by the same amount, so the root stays the lowest note
   (each note used to come back on its own, and a low keyboard turned the chord inside out) */
const foldBy = (ns, add, floor) => { let lo = Infinity, hi = -Infinity; for (const n of ns) { if (n + add < lo) lo = n + add; if (n + add > hi) hi = n + add } let sh = 0; while (lo + sh < (floor || 21)) sh += 12; while (hi + sh > 108) sh -= 12; return add + sh };
/* (Build 72) a BASS keyboard never reaches under E1 (bassFloor): below it a bass is felt, not heard — LOCKED ORBIT's low keyboard played A0 and C1. It comes back an octave, as a chord */
/* (Build 75, Zac 12-24: "I go into range and I drop it down octaves, and I don't hear any difference" · "octave changes ... should all work under any condition")
   THE FLOOR FOLLOWS THE KEYBOARD: on the BASS engine a keyboard at 0 or above keeps the E1 floor (Build 60: below it a bass is felt more than heard), and one
   turned down takes its floor down with it, an octave each time, to the piano's own bottom (A0): FULL CIRCLE at -1 is really an octave down (every lower
   setting used to fold back up onto 0). A keyboard can only be turned to an octave where some chord can really sit (octReach); past that it says LOWEST or
   HIGHEST. The BASS under BEDS and LEAD keeps its own register (bassFl). */
const kbFloorOf = (o, r) => S.engine !== 0 ? 21 : r !== undefined && S.octLock && S.octLock[r] === o ? 28 : Math.max(21, 28 + 12 * Math.min(0, o || 0)),
  kbFloor = () => { let lo = 0, lr; S.octs.forEach((o, r) => { if (o !== null && o < lo) { lo = o; lr = r } }); return kbFloorOf(lo, lr) };   // (octLock: see octSettle)
const octChords = all => notesOn() ? [S.notes.map(n => n - 12)] : (all || S.auto ? S.slots : [S.slots[S.slot]]).filter(c => c && c.length);   // the chords that will play: the one held, or every one AUTO walks (all: every chord kept)
const octTaken = (r, o) => S.octs.some((q, k) => k !== r && q === o);   // (Build 75) two keyboards on one octave are one keyboard: the notes are the same notes
const octFree = r => { for (const o of [0, 1, -1, 2, -2, 3, -3]) if (!octTaken(r, o) && octReach(o)) return o; return 0 };   // a keyboard switched on: the free octave nearest 0
/* (Build 78, Zac 12-25: "RANGE says HIGHEST where it fades") a BASS sound whose filter settles where it likes fades out at the top of the piano (DARK TECH: held
   notes silent from A6 up). A keyboard is offered there only while the chord's top note is heard: the highest note before a held note falls more than 24 dB under
   the sound's own range (measured at TONE 5, every BASS sound, a held note on every key from A3 to C8; TONE turned up opens the filter: 18 notes higher at 10).
   The sounds themselves are as they were */
const BASS_TOP = {'BLACK HOLE': 106, 'EVENT HORIZON': 97, 'ECLIPSE': 107, 'WARM ROUND': 107, 'CHOPPED SUB': 106, 'DUB WEIGHT': 94, 'ROLLING SUB': 92, 'FAT ANALOG': 101, 'QUANTUM BUZZ': 106,
  'GRAVITY WELL': 99, 'REESE ORBIT': 90, 'SUB PULSE': 101, 'DARK TECH': 85, 'COMET TAIL': 102, 'VOID': 99, 'HOLLOW SQUARE': 97, 'WIDE WOBBLE': 106};
const topHeard = () => { const t = S.engine === 0 && !labPage() ? BASS_TOP[slotName(0, S.sound[0])] : 0; return t ? t + 3.6 * Math.max(0, shv(shapeNow(), 0) - 5) : 108 };
const octReach = o => o === 0 || octChords().some(c => foldBy(c, 12 * o + SHIFT[S.engine], kbFloorOf(o)) === 12 * o + SHIFT[S.engine] && Math.max(...c) + 12 * o + SHIFT[S.engine] <= topHeard());   // some chord sits at this octave as it is (not folded back) · (Build 78) and is heard there
function octPool(chord, shift) { const out = []; S.octs.forEach((o, r) => { if (o === null) return; const a = foldBy(chord, 12 * o + (shift || 0), kbFloorOf(o, r)); for (const n of chord) out.push(fold(n + a)) })
  return [...new Set(out)].sort((a, b) => a - b) }
/* (Build 78, Zac 12-25: "all dials need to do something and be heard right when you start turning. just like any hardware") THE KEYBOARDS TAKE TURNS ON A MACHINE:
   it plays its figure on keyboard 1, the next bar on keyboard 2, then on 3, and round again (TUNE: its whole tune on each), the way a hardware arp's octave range
   plays its pattern again an octave up. A machine reads a handful of chord tones from the bottom or the middle of the notes in play, so on most of them a second or
   third keyboard lit or moved on RANGE was never heard (TUNE, MUNICH, BERLIN, ACID, GLASS, CELLS, CLIMB …: 13 of the 39 FACTORY presets, 46 of the 99 TESTs).
   kb78: anything kept before Build 78 (no kb78) reads its keyboards as it always did until a keyboard is turned, so every preset, TEST and save sounds as it was kept */
function kbTurn(P, t, L, M, r) { if (!S.kb78) return P; const on = []; S.octs.forEach((o, k) => { if (o !== null) on.push(k) }); if (on.length < 2) return P;
  const per = M === MM.tune && r && r.bars ? Math.max(1, r.bars.length) : 1, k = on[Math.floor(Math.max(0, t) / (L * per)) % on.length], c = chordNow(), o = S.octs[k], a = foldBy(c, 12 * o + SHIFT[S.engine], kbFloorOf(o, k));
  const q = [...new Set(c.map(n => fold(n + a)))].sort((x, y) => x - y), all = octPool(c, SHIFT[S.engine]); if (!q.length || all.length !== P.length || all.some((m, i) => m !== P[i])) return P; q.kb = o; return q }   // (a pool that is not the keyboards' own, as a check hands one: as it is)
/* AS DRAWN: the chord in the order its notes were placed, through every keyboard that's on (keyboard 1's octave first) */
function drawnOrder() { const ord = notesOn() ? S.notes.map(n => n - 12) : S.orders[S.slot]; if (!ord.length) return []; const out = [];   // (NOTES an octave down, like chordNow)
  S.octs.forEach((o, r) => { if (o === null) return; const a = foldBy(ord, 12 * o + SHIFT[S.engine], kbFloorOf(o, r)); for (const n of ord) out.push(fold(n + a)) }); return out }
const octName = o => o === null ? 'OFF' : (o > 0 ? '+' + o : String(o));
function octStep(d) { const i = S.octSel, cur = S.octs[i]; let nx;
  if (cur === null) nx = d > 0 ? OCT_MIN : null; else nx = cur + d < OCT_MIN ? null : Math.min(OCT_MAX, cur + d);
  if (nx === null && S.octs.filter((o, k) => k !== i && o !== null).length === 0) return;   // at least one keyboard stays on
  S.octs[i] = nx }
/* ───────── THE MENU'S CONTROLS (the two-level menu law, 2.36 — see press()) ─────────
   Every page is a list of controls, in reading order. pick: a choice (n options) · value: something that turns · act: a button · saves: the slots.
   box = where it sits on the page [x, y, w, h], from the page's corner — the white frame, and what a finger or the mouse hits. */
const macro = (n, k) => ({n, get: () => AU.dialPos(shSide(k), shv(shapeNow(), k)), raw: () => shv(shapeNow(), k), put0: v => shPut(k, v), step: d => { const sd = shSide(k), p0 = AU.dialPos(sd, shv(shapeNow(), k)), p = clamp(p0 + d, 0, 10); if (p !== p0) shPut(k, AU.dialVal(sd, p)) }, repeat: true});   // (Build 68) every step of a dial reaches the notes that ring now, not only the next ones
/* (Build 78) dial78sound: ATTACK above as designed on a note too short for it now stops short of the top, as on any ADSR (Nord, Serum: js/synth.js ap).
   Anything kept before Build 78 (no dial78sound: a USER save, your settings, the songs, a FACTORY or TEST edit) rises as it was heard then, the whole note
   to the top (fit77), until an ATTACK is turned; FACTORY SAVE, TEST SAVE and every save keep which. The presets and TESTs as written sound the same either way */
const shSide = k => AU.dialSide(S.engine, sndB(), k, labNow()), shPut = (k, v) => { const sh = shapeNow(); while (sh.length <= k) sh.push(SHAPE_DEF[sh.length]); sh[k] = v; if (k === 2) S.dial78sound = true; au.liveShape(S.engine, sndB(), sh, soundOpt({})) };   // (Build 78) a dial with one heard half stands where it is heard, from the first click (js/audio.js dialSide); B puts its own number back
const OCTS = [-3, -2, -1, 0, 1, 2, 3, null];
/* ENGINE page (Build 62, Zac 12-17: "line up the engines screen left. then a list of all 9 engine sounds top to bottom. MONO/POLY on the bottom"):
   the three worlds stacked down the left, the nine sounds in one column beside them, MONO | POLY across the bottom */
const ENG_X = 6.5, ENG_Y = 18.9, ENG_W = 56, ENG_H = OWNER ? 42.6 : 45.73, ENG_GAP = 4.6, SND_X = 69.75, SND_W = 123.5, SND_Y = 33.7, SND_ROW = 9.4, VOICE_Y = 18.9 /* (Build 80, Zac 12-26: "mono, poly should be at the top of the engine list") */, VOICE_H = 11.3, ERATE_Y = 161, TSTRIP_Y = 3, TSTRIP_H = 11.3, ERATE_P = (123.5 + 1.3) / 10;   // (ERATE_P: one rating box and its gap, ten across the sounds' column)   // (Build 62, the menu law · 03-Engine) (Build 65: thirteen sounds — the rows 9.4 apart, the three engine cards ending level with VOICE, the RATE bar under both)
/* (Build 78, Zac 12-25: a change that is not heard says why) MONO | POLY where no two notes of the line ever overlap, their tails counted until they are 26 dB down
   (one release: the voice falls by a third of it, js/synth.js): MONO has nothing to cut, so the flip says so (FULL CIRCLE's short sixteenths). A MONO bass under an echo ducks it, so that flip is
   heard and says nothing. The sound is as it was */
const voiceSet = i => { const was = monoNow() ? 0 : 1; S.mono[S.engine][S.sound[S.engine]] = 1 - i; if (i !== was && !notesMeet()) toast('NOTES NEVER OVERLAP: SAME SOUND', 2) };
function notesMeet() { try { if (S.engine === 0 && (au.wets.delay || au.wets.ping)) return true; const E = AU.shaped(S.engine, sndB(), shapeNow(), ((labPage() || slotLab(S.engine, S.sound[S.engine])) || {}).env), L = lanesNow(), tl = E.r / (60 / S.bpm / (L.grid === 12 ? 3 : 4) * R.RATES[S.rate].mul);
  const q = simNotes(8).notes.slice().sort((a, b) => a.t - b.t); let end = -1; for (const x of q) { if (x.t < end - 1e-6) return true; end = Math.max(end, x.t + x.d + tl) } return false } catch (e) { return true } }
const pickOf = (n, count, get, put, box, more) => Object.assign({n, k: 'pick', count, get, put, box}, more || {});
const LOHI = ['LOWEST', 'HIGHEST'], SHLO = ['SHORTEST', 'LONGEST'];   // (Build 78, Zac 12-25) end: what an amount that stops says at its two ends (applyStep)
/* WHICH NOTE, ONE CHOOSER (Build 66, Zac 12-18: "please combine MACHINE and DIRECTION" · "so you open pattern. scroll over to GROOVE. select your
   groove. then down to MACHINE these are DIRECTION and MACHINE options"): all 34, the 9 directions then the 25 machines, (Build 69) on DIRECTION
   alone, as its header; a machine's VARIATION (1–99) beside DRIFT. */
function pickDir(i) { S.chNew = true; if (i < nSimple()) { S.dir = i; S.dirSimple = i } else { if (!machOn()) S.dirSimple = S.dir; S.dir = i } lineTurn(); mst.key = ''; figRestart() }   // (Build 72) a new direction or machine starts on the next bar line
const noteCtl = box => pickOf('DIRECTION', () => R.DIRECTIONS.length, () => S.dir, pickDir, box, {word: () => R.DIRECTIONS[S.dir].name});
const varNow = () => machOn() ? S.machSeed : takeN();   // (Build 73) VARIATION plays on everything: a machine's pattern number, a direction's take
const varCtl = box => pickOf('VARIATION', () => S.line && dirId() === 'tune' ? 100 : 99, () => lineOn() ? 99 : (varNow() - 1) % 99, i => { if (machOn()) S.machSeed = i === 99 ? lineSeed(S.line) : i + 1; else S.take = i + 1; S.chNew = true; if (dirId() === 'chord') S.one78 = true; mst.key = ''; figRestart() }, box, {upIsMore: true});   // (Build 77) upIsMore: an amount, so the mouse wheel rolled up turns it up, as on the dials, RANGE, the tempo and the play screen (it turned COMPLEXITY, GATE, SWING, CHANCE, LENGTH, LIFE and VARIATION down; lists such as GROOVE keep their order)
/* EFFECTS (Build 69): six kinds of effect, a row of dials each — the levels of the twelve effects (in %, as before) and how they play (at 5, or the middle, as designed) — and below them which punch each of A B X Y plays */
/* (Build 76, Zac 12-24) EVERY KIND HAS EIGHT DIALS, two rows of four: the seven, then EVOLUTION, which moves them (Build 81, Zac 12-26: "make it number 8 instead of number 1"). u: the kind's name in the sound engine */
const FXC = [{n: 'DRIVE', u: 'drv', pk: [], d: ['dist', 'fuzz', 'tube', 'crush', 'smpl', 'fold', 'dtone']}, {n: 'FILTER', u: 'flt', pk: ['filter'], d: ['djf', 'fres', 'vowel', 'touch', 'wah', 'wspd', 'strng']},
  {n: 'MOTION', u: 'mot', pk: ['gate'], d: ['chor', 'phase', 'flang', 'rotor', 'trem', 'pump', 'mspd']}, {n: 'STUTTER', u: 'stt', pk: ['repeat'], d: ['rpt', 'rvrs', 'half', 'glit', 'slice', 'fade', 'every']},
  {n: 'DELAY', u: 'dly', pk: ['echo'], d: ['delay', 'ping', 'techo', 'back', 'cloud', 'etime', 'efb']}, {n: 'REVERB', u: 'rvb', pk: ['wash', 'freeze'], d: ['verb', 'shim', 'sprng', 'bloom', 'vsize', 'vtone', 'vpre']}];   // (Build 70) pk: the punches that belong with each kind
for (const c of FXC) c.pk.push(...c.d.filter(id => PUNCH_NAME[id]));
const FX_LV = {}; for (const r in AU.RACKS) AU.RACKS[r].fx.forEach(f => { FX_LV[f.id] = f });   // the levels, by their ids
const SPD_T = ['1/4', '1/2', '1', '2', '4'], FXD = {dtone: {n: 'TONE'}, fres: {n: 'RESONANCE'}, wspd: {n: 'WAH SPEED', t: SPD_T}, mspd: {n: 'SPEED', t: SPD_T}, slice: {n: 'SLICE', t: ['AUTO', '1/16', '1/8', '1/4']}, fade: {n: 'FADE'}, every: {n: 'EVERY', t: ['1 BAR', '2 BARS', '4 BARS', '8 BARS']},
  etime: {n: 'TIME', t: ['1/8', '1/4', '1/2', '3/4', '1/1']}, efb: {n: 'FEEDBACK'}, vsize: {n: 'SIZE'}, vtone: {n: 'TONE'}, vpre: {n: 'PRE-DELAY', t: [...Array(11).keys()].map(v => Math.round(v <= 5 ? 4.2 * v : 21 + 12.8 * (v - 5)) + ' MS')}};
const fxGeo = () => fxTab2() ? {y: [39, 77.5], r: 8} : {y: [31.5, 72.5], r: 9}, FXD_W = 186.75 / 4, fxTxt = (f, w) => !w ? 'OFF' : f.bi ? (w < 0 ? 'LO ' : 'HI ') + Math.abs(w) : w + '%', fxMax = id => AU.FXP_MAX[id] || 10;
/* (Build 72, the effects audit) THE DIAL'S OWN SCALE. On most effects the first tenth of the dial changed nothing you could hear (BITCRUSH: the first four). The engine's
   levels stay what they always were — every preset, save and TEST keeps its numbers and sounds as it did — and only the dial reads them on another scale:
   10 on the dial is the first level that is clearly heard (FX10 in js/audio.js, measured), then a straight line to 100. FILTER has one for each side, [low pass, high pass] */
const {fxToWet, fxToDial} = AU;   // (Build 76) the sound engine reads the same scale, for EVOLUTION and the punches
/* (Build 72) a dial that shapes an effect does nothing while that effect is at 0: turned then, it says what to turn up. It still turns, and is there when the effect comes in */
const FX_OF = {dtone: ['DRIVE', 'dist', 'crush', 'fold', 'fuzz', 'tube', 'smpl'], fres: ['FILTER', 'djf', 'vowel', 'touch', 'strng'] /* (Build 78) RESONANCE shapes them all */, wspd: ['WAH', 'wah'], mspd: ['MOTION', 'phase', 'flang', 'trem', 'chor', 'rotor', 'pump'], slice: ['STUTTER', 'rpt', 'rvrs', 'half', 'glit'], fade: ['STUTTER', 'rpt', 'rvrs', 'half', 'glit'], every: ['STUTTER', 'rpt', 'rvrs', 'half', 'glit'],
  etime: ['DELAY', 'delay', 'ping', 'techo', 'back', 'cloud'], efb: ['DELAY', 'delay', 'ping', 'techo', 'back', 'cloud'], vsize: ['REVERB', 'verb', 'shim', 'sprng', 'bloom'], vtone: ['REVERB', 'verb', 'shim', 'sprng', 'bloom'], vpre: ['REVERB', 'verb', 'shim', 'sprng', 'bloom']};
const drumNeeds = () => S.drums ? '' : 'PICK A BEAT';   // (Build 77) DRUMS with BEAT OFF: LEVEL and the knobs still turn (they are kept for when a beat comes in) and say what to do, as an EFFECTS dial says TURN UP
const fxNeeds = id => FX_OF[id] && !(au.evo[AU.KIND[id]] > 0) && FX_OF[id].slice(1).every(k => au.wets[k] === 0) ? FX_OF[id][0] : '';
/* the slice AUTO takes, in steps: REPEAT's by its level, REVERSE a beat, HALF TIME two, GLITCH one step. Where that is what every one of them that is on would do anyway, SLICE steps over it: every step is heard (Build 72) */
const SL_AUTO = {rpt: () => au.rptAuto(), rvrs: () => 4, half: () => 8, glit: () => 1}, rptBarNow = () => { const L = lanesNow(), grid = L.grid, step = stepSeconds(grid, true); return {t0: 0, len: Math.round(grid / R.RATES[S.rate].mul) * step, unit: step, tick: 60 / S.bpm / (grid === 12 ? 3 : 4), swing: swingNow(L, grid) > .5} }, rptAs = (w, v) => au.rptHeard(w, rptBarNow(), AU.SLICE[v]),
  slHeard = (k, v) => k === 'rpt' ? rptAs(au.wets.rpt, v) : AU.SLICE[v] || SL_AUTO[k](), sliceLike = (v, v1) => { const on = Object.keys(SL_AUTO).filter(k => au.wets[k] > 0); return on.length > 0 && !(au.evo.stt > 0) && on.every(k => slHeard(k, v) === slHeard(k, v1)) }, sliceDull = (v, v0) => sliceLike(v, 0) || sliceLike(v, v0);   // (Build 78, Zac 12-25: "every press heard") as heard on the groove playing: a swung groove rounds REPEAT's slices to whole pairs, so AUTO, 1/16 and 1/8 were one sound there
/* (Build 72) TIME's label says what is heard: PING plays its echoes at half the time DELAY does */
/* (Build 78) and with DELAY and PING both off, TAPE ECHO's heads are a quarter of DELAY's time apart, BACKWARD's pieces half of it (as PING's echoes): TIME names that. CLOUDS has no one echo time */
const PING_T = ['1/16', '1/8', '1/4', '3/8', '1/2'], TAPE_T = ['1/32', '1/16', '1/8', '3/16', '1/4'], fxdTxt = (id, v, w = au.wets) => { const t = FXD[id].t; return !t ? v : id === 'etime' && w.ping ? (w.delay ? t[v] + '+' + PING_T[v] : PING_T[v]) : id === 'etime' && !w.delay && (w.techo || w.back) ? (w.techo && w.back ? TAPE_T[v] + '+' + PING_T[v] : w.techo ? TAPE_T[v] : PING_T[v]) : t[v] };   // (Build 78) w: the effects a preset keeps, for THE RECIPE
const fxCatOn = i => i >= 0 && (au.evo[FXC[i].u] > 0 || FXC[i].d.some(id => FX_LV[id] && au.wets[id] !== 0));   // (Build 69) a kind of effect is on when one of its levels is
function fxDefaults(f) { for (const k in AU.FXP_DEF) if (au.fxp[k] !== AU.FXP_DEF[k]) au.setFx(k, AU.FXP_DEF[k]); for (const u in au.evo) au.setEvo(u, 0); S.foldOld = !!f && f.foldOld === true; S.resOld = !!f && f.resOld === true; fx78() }   // (Build 78) f: a preset, as it was kept (foldOld, resOld)
/* a dial: a level (a press of an arrow goes to the next 10, held it glides 1 at a time; the FILTER runs through 0, down = low pass, up = high pass) or one of the other dials (a step a press) — heard at once */
const fxXY = p => { const G = fxGeo(); return [6.5 + FXD_W * (p % 4 + .5), G.y[p >> 2], G.r] }, fxBox = p => () => { const [x, y, r] = fxXY(p); return [x - 22, y - r - 3.8, 44, 2 * r + 21.6] };
const fxTen = (v, d, rep) => rep === false ? (d > 0 ? Math.floor(v / 10) * 10 + 10 : Math.ceil(v / 10) * 10 - 10) : v + d;
const fxDial = (id, p) => { const L = FX_LV[id], box = fxBox(p);
  if (L) return {n: L.name, k: 'value', repeat: true, fx: id, get: () => fxToDial(id, au.wets[id]), raw: () => au.wets[id], put0: w => au.setWet(id, w, id === 'rpt' ? 'dial' : undefined), box, step: (d, rep) => { const w0 = fxToDial(id, au.wets[id]), rp = id === 'rpt'; let w = Math.max(L.bi ? -100 : 0, Math.min(100, fxTen(w0, d, rp ? false : rep)));
    if (rp && !(au.evo.stt > 0)) { const h0 = rptAs(w0, au.fxp.slice); while (w > 0 && w < 100 && rptAs(w, au.fxp.slice) === h0) w = fxTen(w, d, false); if (w > 0 && rptAs(w, au.fxp.slice) === h0) w = w0 }   // (Build 78, Zac 12-25: "every press heard") REPEAT plays ten lengths: it moves a ten at a time, held or pressed, and passes over a ten heard like the one it stands on
    if (w !== w0) { if (id === 'fold') old78('foldOld'); au.setWet(id, fxToWet(id, w), id === 'rpt' ? 'dial' : undefined) } }};
  return {n: FXD[id].n, k: 'value', repeat: fxMax(id) > 4, fx: id, get: () => au.fxp[id], raw: () => au.fxp[id], put0: v => au.setFx(id, v) /* (Build 77) B puts the number itself back: walking back through step() skipped SLICE's dull value again and said TURN UP */, box, step: d => { const v0 = au.fxp[id]; let v = Math.max(0, Math.min(fxMax(id), v0 + d));
    if (id === 'slice') { while (v > 0 && v < fxMax(id) && sliceDull(v, v0)) v += d; if (v > 0 ? sliceDull(v, v0) : sliceLike(0, v0)) v = v0 }   // (Build 78) past every value heard like AUTO or like the one it stands on; where nothing further that way is heard apart (AUTO itself the same, as 1/8 on a swung groove) it stays
    if (v !== v0) { if (id === 'fres') old78('resOld'); au.setFx(id, v) } const up = fxNeeds(id); if (up) toast('TURN UP ' + up) }} };
/* EVOLUTION: how much the other seven move by themselves. The dials stay where you set them; what moves is what you hear, and a white mark on each dial shows it */
/* (Build 78) turning a kind's EVOLUTION takes it onto the new maths for good (S.evo78); B puts the knob back, and the maths it was on with it (keep) */
const evoBack = () => { const c = S.editCtl, K = c && c.keep ? EDIT_KEEP.concat(c.keep) : null, v = K && S.editSnap ? JSON.parse(S.editSnap)[K.indexOf('evo78')] : null; if (Array.isArray(v)) S.evo78 = v; const w = K && S.editSnap ? JSON.parse(S.editSnap)[K.indexOf('evo80')] : null; if (Array.isArray(w)) S.evo80 = w };
const evoDial = u => ({n: 'EVOLUTION', k: 'value', repeat: true, fx: 'evo-' + u, keep: ['evo78', 'evo80'], get: () => au.evo[u], put0: v => { evoBack(); au.setEvo(u, v) }, raw: () => au.evo[u], box: fxBox(7), step: (d, rep) => { if (S.evo78.includes(u)) S.evo78 = S.evo78.filter(q => q !== u); if (S.evo80.includes(u)) S.evo80 = S.evo80.filter(q => q !== u); const v = Math.max(0, Math.min(100, fxTen(au.evo[u], d, rep))); if (u === 'drv' && v !== au.evo[u]) old78('foldOld'); au.setEvo(u, v) }});
/* the six kinds as a row of tabs (◀▶ walk them, each shown as you land), and A B X Y's punches (A grabs one, ◀▶ pick its punch; one taken by another button swaps with it) */
const fxTab2 = () => hi.scOf(.55) > .6, fxTabR = i => fxTab2() ? [6.5 + (i % 3) * 62.25, 2 + Math.floor(i / 3) * 13, 62.25, 12] : [6.5 + i * 186.75 / 6, 3, 186.75 / 6, 14];   // (where the letters are drawn larger, two rows of three)
const FX_TAB = pickOf('KIND', () => FXC.length, () => S.fxCat, i => { S.fxCat = i }, () => fxTab2() ? [6.5, 2, 186.75, 25] : [6.5, 3, 186.75, 14], {stop: true, hit: (x, y) => FXC.findIndex((c, i) => { const r = fxTabR(i); return x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3] }),
  row: {n: () => FXC.length, at: () => S.fxCat, go: i => { S.fxCat = i }, rect: fxTabR, line: true, hint: '◀▶ EFFECT · ▲▼ MOVE'}});   // (Build 77) line: the six are ONE line however they are drawn. In two rows ▼ from DRIVE, FILTER or MOTION landed on the tab underneath and changed the kind: their dials could never be reached with the arrows
const pkBox = i => [6.5 + (i % 4) * 47.69, 114 + Math.floor(i / 4) * 26, 43.69, 24];   // (Build 70) the eight in two rows: A B X Y, then the d-pad
/* (Build 76, Zac 12-24: "if I move one, it changes and swaps with another. I don't want that at all") each button's punch is its own; two buttons may have the same one. "click over one at a time alphabetically, or ... hold it down and fly through" */
const FX_PUNCH = PUNCHKEYS.map((k, i) => Object.assign(pickOf('PUNCH ' + PK_GLYPH[k], () => PK_FLAV.length, () => PK_FLAV.indexOf(S.punchMap[k]), j => { S.punchMap = Object.assign({}, S.punchMap, {[k]: PK_FLAV[j]}) }, () => pkBox(i), {keep: ['punchMap'], word: () => PUNCH_NAME[S.punchMap[k]], tap: px => { applyStep(FX_PUNCH[i], px < pkBox(i)[0] + pkBox(i)[2] / 2 ? -1 : 1); return true }}), {pk: k}));   // (Build 77) tap: a finger or the mouse on the right half = the next one, on the left half = the one before. The names are drawn small on two lines, so the rule of a word in its box (touch beside the word) left no place to touch for 25 of the 48
const fxCache = [];
const cbDead = () => S.slots.length < 2 ? 'ONE CHORD · NOTHING TO STEP' : '';   // (Build 78) one chord: no step of BARS PER CHORD can be heard, so a step up is an honest stop in words; OFF always goes through, and AUTO goes off on every road to one chord (it is never on unseen)
const cbarsPut = h => { if (h && cbDead()) { S.auto = false; return toast(cbDead()) } chordBars = 0; if (h === 0) S.auto = false; else if (!S.auto) { cbFill(); S.auto = true } /* (Build 78) the first step turns AUTO on at the bars the cards show, as HOLD RT does (12-BAR BLUES stays twelve bars); the next one sets them */ else { const v = [1, 2, 4, 8][h - 1]; S.auto = true; S.prog = v; S.cbars = S.slots.map(() => v) } };   // BARS PER CHORD: OFF · 1 · 2 · 4 · 8, every chord at once
const CTL = {
  RESET: [{n: 'RESET', k: 'act', act: () => resetAll(), box: () => [100 - 52 * RS_Z, RS_CY - 52 * RS_Z, 104 * RS_Z, 104 * RS_Z], noFrame: true}],   // (Build 69) the map's middle is the button   // (Build 62, the menu law · 01-Reset) the radar
  LAB: [pickOf('ENGINE', () => 3, () => S.labEng, i => { S.labEng = i; labPick(S.labSel[i]) }, () => [2, -2, PW - 4, 15]),
        {n: 'PATCHES', k: 'lab', box: () => [4.5, 25, PW - 9, 98.5], hit: (x, y) => { const r = Math.floor((y - 27.1) / 10.5); return r < 0 || r >= 9 ? -1 : S.labTop + r }},
        {n: 'RATE', k: 'rate', box: () => [4.5, 152, PW - 9, 12], hit: (x, y) => clamp(Math.ceil((x - 28.9) / 16.4), 0, 10), row: {n: () => 10, zero: true, at: () => { const x = labList(S.labEng)[S.labSel[S.labEng]], r = x ? labRate[x.id] : null; return r ? r - 1 : -1 }, go: i => { const x = labList(S.labEng)[S.labSel[S.labEng]]; if (x) { labRate[x.id] = i + 1; labStore(); labKeep(x.id) } }, rect: i => [28.9 + i * 16.4, 153, 15, 9], hint: '◀▶ RATE · ▲▼ MOVE'}}],
  ENGINE: [pickOf('ENGINE', () => 3, () => S.engine, i => { S.engine = i }, () => [ENG_X - 2, ENG_Y - 2, ENG_W + 4, 3 * ENG_H + 2 * ENG_GAP + 4], {done: () => glitch(.7), grid: {rows: 3}, cell: i => [ENG_X, ENG_Y + i * (ENG_H + ENG_GAP), ENG_W, ENG_H], hit: (x, y) => x > ENG_X + ENG_W + 2 ? -1 : clamp(Math.floor((y - ENG_Y) / (ENG_H + ENG_GAP)), 0, 2)}),
           /* VOICE (Zac 12-16): MONO or POLY for this engine, right under the engine cards (12-16: "bad use of space" — the sounds then fill
              the rest of the page) — ▼ from the engines, ◀▶ flips it, a click on a half picks it */
           pickOf('VOICE', () => 2, () => monoNow() ? 0 : 1, i => voiceSet(i), () => [SND_X, VOICE_Y, SND_W, VOICE_H], {row: {n: () => 2, at: () => monoNow() ? 0 : 1, go: i => voiceSet(i), rect: i => [SND_X + i * SND_W / 2, VOICE_Y, SND_W / 2, VOICE_H], hint: '◀▶ MONO · POLY · ▼ SOUNDS'}, stop: true, hit: (x, y) => y < VOICE_Y || y > VOICE_Y + VOICE_H || x < SND_X ? -1 : x < SND_X + SND_W / 2 ? 0 : 1}),
           pickOf('SOUND', () => nvis(S.engine), () => SND_POS[S.engine][hovNow()], i => { S.hov = S.hov || S.sound.slice(); S.hov[S.engine] = SND_ORDER[S.engine][i]; if (S.test) testFollow() }, () => [SND_X, SND_Y, SND_W, SND_VIS * SND_ROW], {grid: {get rows() { return nvis(S.engine) }}, cell: i => [SND_X, SND_Y + (i - sndTop()) * SND_ROW, SND_W, SND_ROW], again: () => engineA(), hit: (x, y) => { if (x < SND_X) return -1; const r = Math.floor((y - SND_Y) / SND_ROW); return r < 0 || r >= SND_VIS ? -1 : sndTop() + r }}),
           ...(OWNER ? [{n: 'RATE', k: 'rate', box: () => [SND_X, ERATE_Y - 2.5, SND_W, 11.5], hit: (x, y) => clamp(Math.ceil((x - SND_X) / ERATE_P), 0, 10), by: d => rateBy(...rateTgt(), d), set: v => rateSet(...rateTgt(), v), row: {n: () => 10, zero: true, at: () => { const [kd, ky] = rateTgt(), r = rates[kd][ky]; return r ? r - 1 : -1 }, go: i => rateSet(...rateTgt(), i + 1), rect: i => [SND_X + i * ERATE_P, ERATE_Y, ERATE_P - 1.3, 6.8], hint: '◀▶ RATE · ▲▼ MOVE'}}] : [])],   // (Build 69) the RATE bar is the owner's: it rates the sound you are on, or its TEST while TEST is on   // (Build 65) the sound's rating

  SOUND: [pickOf('SOUND', () => nvis(S.engine), () => SND_POS[S.engine][S.sound[S.engine]], i => { S.sound[S.engine] = SND_ORDER[S.engine][i] }, () => [6.5, 82.9, 186.75, 19.7], {word: () => slotName(S.engine, S.sound[S.engine])}),
          /* (Build 66, Zac 12-18: "just make level a knob too, so this whole page can be just uniform and linear") two rows of five dials, evenly spaced: the
             sound's character on top — TONE PUNCH LEVEL WIDTH DRIVE — and under it the envelope in the order it is drawn above (ATTACK DECAY SUSTAIN
             TAIL) with VIBRATO. LEVEL is a dial like the rest: -12 … +6 dB, saved with the sound (the FACTORY presets use it to sit level) */
          ...SND_ROWS.map((k, p) => k === 'LEVEL' ? {n: 'LEVEL', k: 'value', repeat: true, get: () => S.level, step: d => { const v = clamp(S.level + d, -12, 6); if (v !== S.level) { S.level = v; au.setLevel(v) } }, put: i => { S.level = clamp(i - 12, -12, 6); au.setLevel(S.level) }, box: () => [SND2_X(p % 5) - 17.5, p < 5 ? 106 : 141, 35, 36]}
            : Object.assign(macro(SHAPE_NAMES[k], k), {k: 'value', box: () => [SND2_X(p % 5) - 17.5, p < 5 ? 106 : 141, 35, 36]}))],
  PATTERN: [pickOf('GROOVE', () => R.PATTERNS.length + 1, () => S.user ? R.PATTERNS.length : S.pattern, i => { S.accLock = false; if (i >= R.PATTERNS.length) userOn(); else { S.user = false; S.pattern = i } }, () => [2, -2, PW - 4, 15],
              {skip: i => { if (!R.PATTERNS[i] || R.PATTERNS[i].id !== 'swing') return false; const p = S.pattern, u = S.user; S.pattern = i; S.user = false; try { return (swingUnit(lanesNow()), swUnitMemo.none) } finally { S.pattern = p; S.user = u } }, skipWhy: () => 'NOTHING TO SWING: EVERY NOTE IS ON A BEAT LINE'}),   // (Build 75) SWING is STRAIGHT where every note is on a beat line: passed over · (Build 77) asked of SWING itself, not of the groove you are on (from SYNCOPATE, whose off-beat note swings, one press left landed on a SWING that played as STRAIGHT)   // SIMPLE (the header)
            ...[['RATE', 3, 'rate'], ['GATE', 11, 'gate'], ['SWING', 8, 'swing']].map(([n, c, key], i) => pickOf(n, () => c, () => S[key], v => { S[key] = v; if (key === 'gate') S.gtLock = false; if (key === 'swing') { S.swLock = 0; S.swOld = false } }, () => [6.5 + i * 64, 43, 58.5, 33],
              key === 'swing' ? {upIsMore: true, stop: true, end: LOHI, skip: v => v === 1 && grooveFeel() <= .5 && !shuffles() || swKept(v), skipWhy: () => 'THE GROOVE IS STRAIGHT ALREADY', ok: v => !swKept(v), okWhy: () => 'THE GROOVE IS STRAIGHT ALREADY', dead: () => (swingUnit(lanesNow()), swUnitMemo.none) ? 'NOTHING TO SWING: EVERY NOTE IS ON A BEAT LINE' : ''} : key === 'gate' ? {upIsMore: true, stop: true, end: SHLO} : undefined)),   // (Build 78, Zac 12-25: "they're amounts like the dials") GATE, SWING and CHANCE stop at their ends   // (Build 75) 50% (straight) is the groove's own feel on a straight groove: passed over there
            /* (Build 69) how the rhythm lives over time: POLYMETER · CHANCE · GHOSTS, under RATE · GATE · SWING (they decide when, not which note) */
            pickOf('POLYMETER', () => 4, () => S.poly, i => { S.poly = i }, () => [6.5, 79, 58.5, 33]),
            pickOf('CHANCE', () => 11, () => S.chance, i => { S.chance = i; S.chLock = false }, () => [70.5, 79, 58.5, 33], {upIsMore: true, stop: true, end: LOHI}),
            /* (Build 69) LENGTH: the pattern as a phrase of 1, 2, 4 or 8 bars · EVOLUTION 0–10: how often its rhythm and feel vary (see EVO_Q) — both stop at their ends */
            pickOf('LENGTH', () => PLENS.length, () => Math.max(0, PLENS.indexOf(S.plen)), i => { S.plen = PLENS[i]; S.lnLock = false; mst.key = ''; figRestart() }, () => [134.5, 79, 58.5, 33], {stop: true, end: SHLO, upIsMore: true}),   // (Build 72: EVOLUTION is part of LIFE, on DIRECTION)
            /* (Build 81) GHOSTS in the wide box: A opens its own panel over the page, six lines (ghPanel) */
            pickOf('GHOSTS', () => GHOSTS.length, () => S.ghost, i => { S.ghost = i }, () => [6.5, 115, 90.5, 33], {keep: ['ghAmt', 'ghRate', 'ghost2', 'ghAmt2', 'ghRate2'], upIsMore: true, panel: ghKey, panelTap: ghTap}),
            /* (Build 79, Zac 12-26: "every attack is hitting at 100") DYNAMICS 0-10, beside it: how hard each note is struck (dyRaw) */
            pickOf('DYNAMICS', () => 11, () => S.dyn, i => { S.dyn = i }, () => [103, 115, 90.5, 33], {upIsMore: true, stop: true, end: LOHI}),
            /* COMPLEXITY 1–8 (Zac 12-16: "i should be able to click on complexity too ... on a device ... click complexity as a box and change the dial 1-8"):
               a click or a finger on a bar sets that level; on a controller ▲▼ reach it and ◀▶ step it, stopping at 1 and 8 */
            pickOf('COMPLEXITY', () => 8, () => S.cx - 1, i => { S.cx = i + 1 }, () => [4.5, 151, PW - 9, 27.5], {row: {n: () => 8, at: () => S.cx - 1, go: i => { S.cx = i + 1 }, rect: i => [6.5 + i * 23.6, 160, 21.1, 18], hint: '◀▶ LEVEL · ▲▼ MOVE'}, stop: true, end: LOHI, upIsMore: true, hit: (x, y) => y < 160 || (y < 167 && x < 64) ? -1 : clamp(Math.floor((x - 6.5) / 23.6), 0, 7)}),
            /* (Build 72) STEPS: a click or a finger turns a step on or off at once; on a controller A grabs the row, ◀▶ walk it, A turns a step, B is done */
            {n: 'STEPS', k: 'keys', box: () => [4.5, 23, PW - 9, 17], cur: () => S.scur | 0, ehint: '◀▶ STEP · A ON/OFF · B DONE', hit: (x, y) => stepAt(x, y), toggle: i => userStep(i),
             step: d => { if (Math.abs(d) > 1) return; const n = lanesNow().lanes[0].n; S.scur = (((S.scur | 0) + d) % n + n) % n }}],   // (Build 62) the value under its name, the bars below (Zac 12-17)
  /* WHICH NOTE: DIRECTION AND MACHINE IN ONE LIST (Build 66, Zac 12-18: "okay so please combine MACHINE and DIRECTION" — the GROOVE decides WHEN,
     and exactly one of the 9 directions or the 25 machines decides WHICH NOTE). The box steps through all 34, the directions first, then the
     machines; its label says which kind is playing. A machine's VARIATION (1–99, which version of its melody) sits under DRIFT. */
  DIRECTION: [Object.assign(noteCtl(() => [2, -2, PW - 4, 15]), {word: null}),   // (Build 69) a click left or right of the drawn name steps it, as on GROOVE · DIRECTION = which note next: the 40 as its header, then DRIFT | VARIATION under the figure
              /* (Build 51) DRIFT, the one big knob: 0 = LOCKED, up = it evolves */
              pickOf('LIFE', () => 11, () => S.life, i => { S.life = i; S.chNew = true }, () => [6.5, 152, 90.5, 18], {stop: true, end: LOHI, upIsMore: true}),   // (Build 72) LIFE: DRIFT and EVOLUTION in one (see drf)
              varCtl(() => [103, 152, 90.5, 18])],   // (Build 60/62: a machine's number, 1–99)
  RANGE: [0, 1, 2].map(r => pickOf('KEYBOARD ' + (r + 1), () => 8, () => OCTS.indexOf(S.octs[r]), i => { S.octs[r] = OCTS[i]; if (S.octLock) S.octLock[r] = null; S.kb78 = true }, () => rngBox(r),   // (Build 80, Zac 12-26: "octaves left from -3 and right from +3 would also turn that octave off") see turn
   // (Build 62, the menu law · 09-Range)   // (Build 53) a keyboard switched on comes in at 0   // (Build 78, Zac 12-25) the arrows stop at -3 and +3 and say so (OFF was the eighth place, one press on, and the next came back near 0: down went up). OFF is Y alone; an arrow on an OFF keyboard brings it in
          {turn: (d, rep) => { const o = S.octs[r]; if (rep) { const i = OCTS.indexOf(o) + d; if (o === null || i < 0 || i > 6) return } octClick(r, d); if (o !== null && S.octs[r] === null) toast('OFF') } /* as the - and + do: past either end is OFF, and one more comes back in at that end; a held arrow stops at the end */, ok: i => OCTS[i] !== null ? S.octs[r] === null || (octReach(OCTS[i]) && !octTaken(r, OCTS[i])) : S.octs.some((o, k) => k !== r && o !== null), skip: i => OCTS[i] !== null && S.octs[r] !== null && octTaken(r, OCTS[i]) && octReach(OCTS[i]),
           tap: px => { const d = px >= 33.5 && px < 46 ? -1 : px >= 177 ? 1 : 0; if (d) octClick(r, d); return !!d },
           okWhy: i => OCTS[i] === null ? 'ONE KEYBOARD STAYS ON' : octTaken(r, OCTS[i]) && octReach(OCTS[i]) ? 'KEYBOARD ' + (S.octs.findIndex((o, k) => k !== r && o === OCTS[i]) + 1) + ' IS THERE' : OCTS[i] < 0 ? 'LOWEST' : 'HIGHEST', upIsMore: true, stop: true, end: LOHI})).concat(pickOf('BASS', () => BASS_ORD().length, () => BASS_ORD().indexOf(S.bass), i => { const was = S.bass; S.bass = BASS_ORD()[i]; if (S.bass !== was) S.bdry = true; if (S.bass === 4 && !(S.bmv > 0 && S.bmv < 5)) S.bmv = 2; if (S.bass === 1 && !S.bmv && (!S.auto || S.slots.length < 2 || notesOn())) S.bmv = 1 /* (Build 78) MOVES left on CHORDS while the chords do not walk by themselves (one chord, or AUTO off as every preset loads): a PAD that never moves is the DRONE again, so it comes in at 1 BAR */ }, () => rngBox(3), {upIsMore: true, keep: ['bmv', 'bdry'] /* (Build 78) B CANCEL puts MOVES back too */, navBox: k => k === 'down' ? [6.5, 90.25, 186.5, 22.4] : null /* (Build 77) down from the third keyboard lands on BASS, the row's first box, with PAD or ARP on too (it landed on MOVES / LINE, the box nearest the middle) */, tap: px => { if (px < 49) applyStep(CTL.RANGE[3], 1); else blOpen(); return true }, tapBox: () => S.bass === 1 || S.bass === 2 ? rngBox(3) : [6.5, 90.25, 186.5, 22.4]}),
          pickOf('BASS MOVES', () => S.bass === 1 ? 6 : S.bass === 4 ? 4 : 5, () => S.bass === 1 ? S.bmv : S.bass === 4 ? clamp(S.bmv, 1, 4) - 1 : S.bln, i => { if (S.bass === 1) S.bmv = i; else if (S.bass === 4) S.bmv = i + 1; else S.bln = i }, () => rngBox(4), {upIsMore: true, tapBox: () => [48.5, 90.25, 144.5, 22.4], tap: px => { if (px < 91) applyStep(CTL.RANGE[4], 1); else blOpen(); return true },
            skip: i => S.bass === 4 ? i + 1 !== S.bmv && fowLine(i + 1) === fowLine(S.bmv) /* (Build 82) a pace that would play the very same line is passed over */ : S.bass === 1 && ((!i && S.bmv > 0 && (S.slots.length < 2 || notesOn())) || (i !== S.bmv && S.auto && S.slots.length > 1 && !notesOn() && padRound(i) === padRound(S.bmv)))}),
          {n: 'BASS SOUND', k: 'act', act: () => { blOpen(); S.pickList.snd = true }, box: () => { const x = bassDial() ? 93.5 : 48.5; return [x, 90.25, 193 - x, 22.4] }}   /* (Build 80, Zac 12-26: "I need to click right and be over at the sound for the bass") the row's last box: ▶ reaches it, A opens the 33 (X does so from anywhere on the row, as before) */
          ),   // (Build 76) how often PAD moves, or which line ARP plays: there only while one of them is on · CHORDS is passed over while there is only one · (Build 78) and with AUTO on, a value that plays what the one you are on plays (padRound)   // (Build 73) BASS, under BEDS and LEAD only (ctlsOf): a finger on its left half steps OFF, PAD, ARP; on the sound's name it opens the list   // at least one keyboard stays on · ▲ = an octave up (Zac 12-15: they were the wrong way round)
  TEMPO: [Object.assign({n: 'BPM', k: 'value', get: () => S.bpm, step: (d, rep) => { const b0 = S.bpm; setBpm(rep === false ? (d > 0 ? Math.floor(S.bpm / 10) * 10 + 10 : Math.ceil(S.bpm / 10) * 10 - 10) : S.bpm + d); if (S.bpm === b0 && (d > 0 ? b0 >= 240 : b0 <= 40)) toast(d > 0 ? 'FASTEST' : 'SLOWEST') }, repeat: true},   /* (Build 78) the end said */   /* (Build 50, Zac 12-16: "clicks on the DPAD for tempo changes should move in intervals of 10") a click jumps to the next ten, a held arrow glides one at a time */ {box: () => [6.5, 24, 187, 86]}), {n: 'TAP', k: 'act', act: () => tapTempo(), box: () => [81, 133.2, 37.7, 16]}],
  DRUMS: [pickOf('BEAT', () => BEATS.length, () => S.drums, i => { S.drums = i; S.swLock = 0; S.swOld = false }, () => [6.5, 86, 90.5, 17.5]), pickOf('LEVEL', () => 3, () => S.drumLv, i => { S.drumLv = i }, () => [103, 86, 90.5, 17.5], {done: () => { const up = drumNeeds(); if (up) toast(up) }}),   // (Build 62, the menu law · 11-Drums)
          ...DRUM_KNOBS.map((n, k) => ({n, k: 'value', repeat: true, get: () => S.dfx[k] || 0, step: d => { const v0 = S.dfx[k] || 0, v = clamp(v0 + d, DRUM_MIN[k], 10); if (v !== v0) { while (S.dfx.length <= k) S.dfx.push(0); S.dfx[k] = v; au.setDrumFx(k, v) } const up = drumNeeds(); if (up) toast(up) }, box: () => [100 + (k % 4 - 1.5) * 46 - 15, k < 4 ? 106 : 141, 30, 36]}))],   // (Build 66) two rows of four
  /* a new key: everything moves with it — a progression is built again in the new key, your own chords shift by the same distance (and so do the
     ones tucked away). A new scale: a progression becomes the one in the same place of the other list (I V vi IV ↔ i VI III VII); your own chords stay as written. */
  CHORDS: [pickOf('KEY', () => 12, () => S.key, i => { S.key = i }, () => [6.5, 26, 87, 36], {done: old => keyMoved(old)}),
           pickOf('MODE', () => 2, () => S.mode, i => { S.mode = i }, () => [106.5, 26, 87, 36], {done: old => { if (S.mode === old) return;
              if (progActive()) { const au0 = S.auto, cb = S.cbars, pr = S.prog, sl = S.slot; S.progIdx = sameProgPlace(old, S.mode, S.progIdx); applyProg(); S.auto = au0; if (!cb.length || cb.length === S.slots.length) { S.cbars = cb; S.prog = pr } S.slot = Math.min(sl, S.slots.length - 1) } else S.progIdx = -1 }}),   // (Build 77) as with KEY: the bars you set and the chord you are on stay (it took the partner's own pace and jumped back to the first chord); a partner with another count of chords brings its own bars
           /* PROGRESSION (2.36): the first entry is YOUR OWN CHORDS. Turning onto a preset tucks your own chords away; turning back to the first
              entry brings them back exactly — so browsing presets can never lose what you wrote */
           pickOf('PROGRESSION', () => T.progsFor(S.mode).length + 1, () => progActive() ? S.progIdx + 1 : 0, i => {
             if (i === 0) { S.cbars = []; if (S.ownChords) { const oc = S.ownChords; S.slots = oc.slots.map(c => c.slice()); S.orders = oc.orders.map(o => o.slice()); S.slot = 0; if (Array.isArray(oc.bars) && oc.bars.length === S.slots.length) { S.cbars = oc.bars.slice(); S.auto = oc.auto === true && S.slots.length > 1; if ([1, 2, 4, 8].includes(oc.prog)) S.prog = oc.prog } /* (Build 77) their BARS PER CHORD and AUTO come back with them (see stashOwn) */ S.ownChords = null } if (S.slots.length < 2) S.auto = false; /* (Build 78) one chord: nothing to step (an older save kept no AUTO with them, and it stayed on unseen) */ S.progIdx = -1 }
             else { stashOwn(); S.progIdx = i - 1; applyProg() } }, () => [6.5, 78, 187, 20]),
           {n: 'EDIT', k: 'act', act: () => { if (S.cfocus != null) S.slot = clamp(S.cfocus, 0, S.slots.length - 1); S.screen = 'chords'; S.cursor = S.slots[S.slot][0] || 60 }, row: {n: () => S.slots.length, at: () => clamp(S.cfocus == null ? S.slot : S.cfocus, 0, S.slots.length - 1), go: i => { S.cfocus = i }, rect: i => chordRect(i), get hint() { return '◀▶ CHORD · A EDIT · ' + (S.slots.length > 1 ? 'X BARS · ' : '') + 'Y HEAR · ▲▼ MOVE' }}, box: () => { const a = chordRect(0), b = chordRect(S.slots.length - 1); return [6.5, a[1] - 2, 187, b[1] + b[3] - a[1] + 4] },
            tap: (x, y) => { if (!cbShown || cbDead()) return false; for (let i = 0; i < S.slots.length; i++) { const [cx, cy, w] = chordRect(i);
              if (x >= cx + w - 12 && x <= cx + w && y >= cy && y <= cy + 9) { cbFill(); { const L = [1, 2, 4, 8, 16], j = L.findIndex(q => q > S.cbars[i]); S.cbars[i] = S.auto ? L[j < 0 ? 0 : j] : S.cbars[i] } S.auto = true; chordBars = 0; S.ctl = CTL.CHORDS.findIndex(q => q.k === 'cbars'); return true } } return false }},
           {n: 'BARS PER CHORD', k: 'cbars', get: () => JSON.stringify([S.auto, S.cbars]), box: () => [6.5, 143, 187, 26], hit: (x, y) => { const u = x - 45.75; return u < 0 || u >= 108.5 || y < 152 ? -1 : Math.floor(u / 21.7) },
            put: h => cbarsPut(h), row: {n: () => 5, at: () => { if (!S.auto) return 0; const v = S.cbars.length && S.cbars.every(b => b === S.cbars[0]) ? S.cbars[0] : S.prog; let q = 0; [1, 2, 4, 8].forEach((c, j) => { if (Math.abs(Math.log2(c / v)) < Math.abs(Math.log2([1, 2, 4, 8][q] / v))) q = j }); return q + 1 }, go: h => cbarsPut(h), rect: h => [45.75 + h * 21.7, 153.6, 21.7, 13.8], hint: '◀▶ BARS · A EACH CHORD · ▲▼ MOVE'}}],   // (Build 54) the chips: every chord at once · grabbed: ◀▶ a chord, ▲▼ its bars   // BARS PER CHORD (Zac 12-15: "a BARS TO TRANSITION box"): OFF · 1 · 2 · 4 · 8
  NOTES: [pickOf('ARP PLAYS', () => 2, () => 1 - S.src, i => srcSet(1 - i), () => [2, -2, PW - 4, 15], {stop: true, hdr: true, noFrame: true, hit: (x, y) => y > 13 ? -1 : x < PW / 2 ? 0 : 1, row: {n: () => 2, at: () => 1 - S.src, go: i => srcSet(1 - i), rect: i => SRC_T[i], hint: '◀▶ NOTES · CHANGES · Y HEAR · ▲▼ MOVE'}}),   // (Build 69) the two titles, NOTES | CHANGES: landing on one chooses it
          {n: 'KEYS', k: 'keys', box: () => [4.5, 24, PW - 9, 66], step: d => { const n = S.ncur + d; if (Math.abs(d) > 1 && (n < 0 || n > 23)) return; /* (Build 67 audit) no octave that way: the cursor stays on its note */ S.ncur = clamp(n, 0, 23) }, hit: (x, y) => notesKeyAt(x, y),
           toggle: i => { const m = NOTES_LO + i, j = S.notes.indexOf(m); S.keys78 = true; if (j >= 0) S.notes.splice(j, 1); else if (S.notes.length < MAX_LIT) { S.notes.push(m); S.src = 1 } else return toast('TWELVE NOTES AT MOST');
             S.ncur = i; if (!S.notes.length) toast('LIGHT SOME NOTES'); au.note(au.now() + .02, fold(m - 12 + regAdd()), .7, .35, S.engine, sndB(), soundOpt({shape: shapeNow(), pan: 0})) }},
          /* KEY · CHORD (Zac 12-16: "pure music theory … every single variation of the A chord … so I can pick very specific variations of chords
             to just have a meditative arpeggiator rolling"): the key, then any of the theory library's 42 chords on it; choosing one lights its
             notes inside the two octaves and the arp plays them (single notes can still be changed by hand after) */
          pickOf('KEY', () => 12, () => S.ncRoot, i => { S.ncRoot = i; applyNC() }, () => [6.5, 104, 91, 18.5]),
          pickOf('CHORD', () => NC_Q.length, () => S.ncType, i => { S.ncType = i; applyNC() }, () => [103.5, 104, 90, 18.5]),
          {n: 'CLEAR', k: 'act', act: () => { S.notes = []; S.keys78 = true; toast('LIGHT SOME NOTES') }, box: () => [70, 150, 60, 14.5]}],
  /* 99 SLOTS (2.42, Zac 12-16: "9 save slots but you should be able to … do up to 99 … it just keeps scrolling down, if you hold the button or [the]
     joystick down it should go very fast"): nine rows on the page, the list scrolling under them; a held ▲▼ (or the stick) runs faster and faster,
     and stops at either end (a single press still wraps round) */
  SAVES: [{n: 'SLOT', k: 'saves', step: (d, rep) => { if (S.bank) { const N = FACTORY.length, m = S.facSel + d; S.facSel = rep ? clamp(m, 0, N - 1) : (m + N) % N; facView(); return } const n = S.saveSel + d; S.saveSel = rep ? clamp(n, 0, NSAVES - 1) : (n + NSAVES) % NSAVES; S.replaceUntil = 0; saveView() },
           box: () => OWNER && S.bank && !S.recipe ? [4.5, 73, PW - 9, 84] : [4.5, 73, PW - 9, 94], tapBox: () => OWNER && S.bank && !S.recipe ? [4.5, 73, PW - 9, 97] : null, hit: (x, y) => { const r = Math.floor((y - SAVE_Y + 2.5) / SAVE_ROW);   // (Build 65: on FACTORY eight rows, and a finger also reaches the RATE bar under them)
 return r < 0 || r >= (S.bank && !S.recipe ? FAC_ROWS : SAVE_ROWS) ? -1 : (S.bank ? S.facTop : S.saveTop) + r }},
          pickOf('BANK', () => 2, () => 1 - S.bank, i => { S.bank = 1 - i; S.replaceUntil = 0 }, () => [2, -2, PW - 4, 15])],   // ◀ FACTORY ▶ / ◀ USER ▶ (S.bank 1 = FACTORY)
  EXPORT: [{n: 'EXPORT', k: 'act', act: () => exportNow(), box: () => [82.2, 24.4, 35.6, 36], noFrame: true}, pickOf('BARS', () => EXPORT_BARS.length + 1, exIdx, i => { S.exportBars = i }, () => [45.3, 86.8, 109.4, 19.7], {skip: i => !exFits(i), skipWhy: () => 'ONE WHOLE PHRASE IS ' + wholeBars() + ' BARS'})],   // in reading order: ▼ goes down the page
  BUTTONS: [pickOf('LAYOUT', () => 2, () => layNow() === 'bottom' ? 1 : 0, i => setLay(i ? 'bottom' : 'right'), () => [48, 12, 104, 69], {keep: ['padLay', 'layout']})],   // (Build 62) for the controller in hand
  VISUAL: [pickOf('VIEW', () => 2, () => viewNow() === 'full' ? 1 : 0, i => setView(i ? 'full' : 'hand'), () => [35, 126, 130, 20], {keep: ['view']})],   // (Build 62) the selector under the picture   // (Build 61) ◀ THE HANDHELD ▶ / ◀ 4:3 FULL SCREEN ▶
  ARCADE: [{n: 'PLAY', k: 'act', act: () => arcOpen(), box: () => [20, 4, 160, 76], noFrame: true}],   // (Build 66) the picture and its lines are one big button
  QUIT: [{n: 'QUIT', k: 'act', act: () => quit(), box: () => [40, 46, 120, 78], noFrame: true}],   // (Build 62) the icon and both lines are one big button; the icon's frame lights instead
};
Object.defineProperty(CTL, 'EFFECTS', {enumerable: true, get: () => fxCache[S.fxCat] || (fxCache[S.fxCat] = [FX_TAB, ...FXC[S.fxCat].d.map((id, p) => fxDial(id, p)), evoDial(FXC[S.fxCat].u), ...FX_PUNCH])});   // (Build 69) the tabs, the shown kind's dials, the punches
/* a change on the CHORDS page means you want to hear the chords: the source turns back to CHORDS (your notes are kept) */
CTL.CHORDS.forEach(c => { for (const f of ['put', 'act']) if (c[f]) { const g = c[f]; c[f] = (...a) => { S.src = 0; return g(...a) } } });
CTL.CHORDS.unshift(CTL.NOTES[0]);
for (const pg of ['ENGINE', 'SOUND']) for (const c of CTL[pg]) if (c.n === 'ENGINE' || (c.n === 'SOUND' && pg === 'SOUND')) { const g = c.put; c.put = i => { S.lab = -1; g(i); if (S.hov) S.hov[S.engine] = S.sound[S.engine]; if (S.test && pg === 'ENGINE') { testFollow(); return } loadRange(); soundSwitch(); homeFx(); if (pg === 'SOUND' && !ctlsOf(MENU[S.menuIdx])[S.ctl]) S.ctl = 0 } }   // (Build 69) the ENGINE's sounds are a cursor (A loads); a new engine puts the cursor on its sound, and with TEST on plays its TEST   // (and it loads in its own RANGE)   // a sound or an engine chosen by hand ends a LAB sound   // ARP PLAYS — CHORDS | NOTES — on top of CHORDS too, the very same switch as on NOTES (Zac 12-16)
/* CHOPS (Build 73, Zac 12-22: "maybe like a vocal that is like chopped into pieces and the arpeggiator is sampling from different sections of the sample" · "the most advanced yet simple
   and elegant tool"): on a sampled sound the SOUND page's first glass IS the control. It shows the recording in its pieces, lights the one sounding, and ◀▶ turns it from whole (0) through
   the written order (5) to torn apart (10). On every other sound the glass is the scope, and there is nothing to land on */
const cutLab = () => { const L = labPage() || slotLab(S.engine, S.sound[S.engine]); return L && L.cuts && !au.synthError ? L : null }   // (no audio thread, no recordings: the older voice plays, and the scope shows it);
CTL.CHOPS = [...CTL.SOUND, Object.assign(macro('CHOPS', 9), {k: 'value', box: () => [6.5, 22.5, 90.5, 53]})];
const RANGE3 = CTL.RANGE.slice(0, 3), RANGE5 = CTL.RANGE.filter((_, k) => k !== 4) /* no MOVES or LINE while the bass is off or a DRONE */, bassBox = it => it.k === 'RANGE' && S.engine !== 0 && S.mlv === 1 && S.ctl > 2;   // (Build 73) three keyboards under BASS; BEDS and LEAD have the BASS box too
const ctlsOf = it => (it.k === 'CHORDS' && S.src ? CTL.NOTES : it.k === 'SOUND' && cutLab() ? CTL.CHOPS : it.k === 'RANGE' && !S.engine ? RANGE3 : it.k === 'RANGE' && !bassDial() ? RANGE5 : CTL[it.k]) || [];   // (Build 69) NOTES · CHANGES: the window under the titles is the chosen one
/* which control of the open page lies under a point of the screen (-1 = none) */
const ctlAt = (x, y) => { const px = x - PX, py = y - PY; return ctlsOf(MENU[S.menuIdx]).findIndex(c => { const [bx, by, bw, bh] = (c.tapBox && c.tapBox()) || c.box(); return px >= bx && px <= bx + bw && py >= by && py <= by + bh }) };
function enterPage() { if (MENU[S.menuIdx] && MENU[S.menuIdx].k === 'ARCADE') { arcOpen(); return }   // (Build 66, Zac 12-18) ARCADE has no page to open: A starts the game
  const cs = ctlsOf(MENU[S.menuIdx]); if (!cs.length) { const it = MENU[S.menuIdx]; if (it.open) it.open(); return } S.ctl = 0; S.mlv = 1; S.editing = false; S.recipe = false; if (MENU[S.menuIdx].k === 'SAVES') S.bank = 1; if (MENU[S.menuIdx].k === 'ENGINE') S.hov = S.sound.slice() }   // (Build 69) the ENGINE's cursor starts on the sounds you have   // (Build 59, Zac 12-17: "make the factory preset the default page when you open presets")   // (2.36) a page opens with its first control in focus; nothing happens until you turn something or press A
function menuBack() { S.editing = false; if (S.mlv > 0) S.mlv = 0; else resume() }   // (Build 69) a TEST stays on when you go back to the list: X ends it
/* LT · RT (Zac 12-21: "keeping a key in one chord ... is where I like most of the vibes", "toggle to the next chord ... maybe you only go to it for the bridge"): by hand round the
   chords, the last back to the first, and a chord you pick stays. LT or RT HELD (half a second) = AUTO, the chords stepping on by themselves ("keep auto on the performance page too"); the next tap of LT or RT takes
   them back by hand. It used to sit one step past the last chord, where you ran into it without meaning to. The CHORDS page (BARS PER CHORD) and a tap on the word AUTO turn it on and off too */
let autoT = 0, autoK = '';   // autoK: the trigger being held
const autoHold = k => { clearTimeout(autoT); autoK = k; autoT = setTimeout(() => { autoT = 0; if (S.screen === 'play' && S.slots.length > 1) { S.auto = true; chordBars = 0 } }, 500) }, autoHoldEnd = () => { clearTimeout(autoT); autoT = 0 };
/* BARS PER CHORD grabbed (Build 54): ◀▶ walk the chords, ▲▼ the one you are on — 1 to 16 bars (Build 74); below 1 is OFF (the chords stay until LT · RT) */
let cbShown = false;
function cbGrab(i) { const cs = CTL.CHORDS, j = cs.findIndex(q => q.k === 'cbars'); if (j < 0) return; S.ctl = j; S.cbSel = clamp(i, 0, S.slots.length - 1); editStart(cs[j]) }   // (Build 74) X on a chord card: straight to its BARS, the card already chosen
function cbarsKey(k) { const n = S.slots.length; if (k === 'left' || k === 'right') { S.cbSel = (S.cbSel + (k === 'right' ? 1 : -1) + n) % n; return }
  cbFill(); chordBars = 0; if (cbDead()) { S.auto = false; if (k === 'up') toast(cbDead()); return } if (!S.auto) { if (k === 'up') S.auto = true; return }   /* (Build 78) AUTO off: UP turns it on at the number the card shows (as a finger on it does), the next UP or DOWN changes that chord */
  const i = Math.min(S.cbSel, n - 1), v = S.cbars[i], nv = Math.max(0, Math.min(BARS_MAX, v + (k === 'up' ? 1 : -1)));
  if (nv === 0) S.auto = false; else { S.auto = true; S.cbars[i] = nv } }
/* the chords follow a new KEY (old: the key they were in) */
function keyMoved(old) { if (S.key === old) return; const dk = ((S.key - old + 18) % 12) - 6;
  if (S.ownChords) S.ownChords = Object.assign({}, S.ownChords, moveChords(S.ownChords.slots, S.ownChords.orders, dk));   // (Build 77) their bars and AUTO stay with them
  if (progActive()) applyProg(true); else { const mv = moveChords(S.slots, S.orders, dk); S.slots = mv.slots; S.orders = mv.orders } }
/* THE B SECTION (Build 79, Zac 12-26: "let's call it the B section ... if it's not on auto, it stays off auto. If it is on auto, it stays on auto": "every time I press LB and RB at the same time ... change the key to the next related key and change the pattern ... basically like bridge section button ... a related pattern ... make it the best
   possible choice"). THE KEY goes one place round the circle of fifths, a fourth up (A minor to D minor): the nearest key there is, one note of the scale changed, and the old home chord is the new key's fifth, which falls into it
   by itself; it is where a song's bridge goes, and twelve presses come home. THE PATTERN is another VARIATION of the one playing, chosen by a dry run of two bars each (simNotes: nothing is heard): the one that keeps the rhythm, the
   number of notes and the height, with other notes in it, and none of the last eight. Groove, sound, tempo, effects and drums stay. It lands on the next bar line, from the figure's beginning. YOUR CHORDS are the same ones in the new key, major stays major and minor minor, and AUTO is never touched: on, the progression starts from its top; off, the chord you hold stays the one you hold */
const brDown = {k: '', t: -9, cx: 1};   // LB + RB: the first of the two, when, and COMPLEXITY before it
function brPair(k) { const o = k === 'l' ? 'r' : 'l'; if (brDown.k === o && down.has(o) && nowS() - brDown.t < .35) { S.cx = brDown.cx; brDown.k = ''; bridgeGo(); return true } brDown.k = k; brDown.t = nowS(); brDown.cx = S.cx; return false } const brSeen = [];
const brVar = () => machOn() ? S.machSeed : takeN(), brSet = v => { if (machOn()) S.machSeed = v; else S.take = v; mst.key = '' };
const brNotes = () => simNotes(2).notes.filter(q => !q.g), brLine = ns => { const m = new Map(); for (const q of ns) { const k = Math.round(q.t * 4), a = m.get(k); if (a) a.push(q.m); else m.set(k, [q.m]) } return m };
function brScore(a, b) { if (!b.size) return -9; let same = 0, moved = 0; for (const [k, v] of b) if (a.has(k)) { same++; if (a.get(k).join() !== v.join()) moved++ } const all = a.size + b.size - same, J = same / all, dens = Math.min(a.size, b.size) / Math.max(a.size, b.size),
  mid = m => { let t = 0, n = 0; for (const v of m.values()) for (const x of v) { t += x; n++ } return t / n }, other = same ? moved / same : 1; if (other * J + (1 - J) < .15) return -9; return 1.2 * J + .8 * dens - .06 * Math.abs(mid(a) - mid(b)) - .6 * Math.abs(other - .6) }
function brLook(B, n) { const v0 = brVar(); try { if (!B.a) B.a = brLine(brNotes()); for (; n > 0 && B.at < 20; n--) { const v = (v0 - 1 + ++B.at * 7) % 99 + 1; if (v === v0 || brSeen.includes(v)) continue; brSet(v); const q = brScore(B.a, brLine(brNotes())); if (q > B.q) { B.q = q; B.v = v } } } finally { brSet(v0) } }
function bridgeGo() { if (bridge) { bridge.n++ } else { const B = bridge = {n: 1, at: 0, q: -5, v: 0, a: null, from: brVar(), id: dirId()}; brLook(B, 3); const more = () => { if (bridge !== B || B.at >= 20 || brVar() !== B.from || dirId() !== B.id) return; brLook(B, 2); setTimeout(more, 12) }; setTimeout(more, 12) }
  toast('B SECTION · ' + T.keyName((S.key + 5 * bridge.n) % 12, S.mode).toUpperCase(), 1.8); if (!S.playing) { brLook(bridge, 17); bridgeLand(); preview() } }
function bridgeLand() { const B = bridge; bridge = null; if (!B) return; const old = S.key; S.key = (S.key + 5 * B.n) % 12; if (S.notes.length && old !== S.key) S.notes = [...new Set(S.notes.map(m => NOTES_LO + (m - NOTES_LO + 5 * B.n) % 12 + 12 * Math.floor((m - NOTES_LO) / 12)))].sort((a, b) => a - b); keyMoved(old); if (autoRun()) S.slot = 0; chordBars = 0;
  if (B.v && dirId() === B.id && brVar() === B.from) { brSeen.push(B.from); if (brSeen.length > 8) brSeen.shift(); if (dirId() === 'chord') S.one78 = true; S.chNew = true; brSet(B.v) } mst.key = '' }
function chordStep(d) { const n = S.slots.length; chordBars = 0; S.auto = false; S.slot = (S.slot + d + n) % n; if (!S.playing) preview() }
const progActive = () => S.progIdx >= 0 && S.progSig === JSON.stringify(S.slots);
/* a progression goes in: its chords replace the chord list and it waits on the first (Zac 12-21) until LT · RT, or AUTO, moves on; its own pace is kept for AUTO.
   rekey: the same progression moved to a new key — the chord you are on, AUTO and its pace stay exactly as you set them */
function applyProg(rekey) { const p = T.progsFor(S.mode)[S.progIdx]; if (!p) return; S.slots = T.buildProgression(S.key, p); S.orders = S.slots.map(() => []); S.progSig = JSON.stringify(S.slots); if (!rekey) S.cbars = S.slots.map((_, i) => p.bars ? p.bars[i] : p.rate);   // (Build 69) a twelve-bar form sets each chord's bars
  if (rekey) S.slot = Math.min(S.slot, S.slots.length - 1); else { S.slot = 0; S.prog = p.rate; S.auto = false } }
/* YOUR OWN CHORDS are tucked away whenever a known progression takes their place (the PROGRESSION list, the randomizer), and its first entry
   brings them back. Chords count as your own unless they are exactly what a progression last put there. */
function stashOwn() { if (JSON.stringify(S.slots) !== S.progSig) S.ownChords = {slots: S.slots.map(c => c.slice()), orders: S.orders.map(o => o.slice()), bars: S.slots.map((_, i) => barsOf(i)), auto: !!S.auto, prog: S.prog} }   // (Build 77) with each chord's bars, AUTO and the pace: they came back at the last progression's pace, AUTO off
/* chords moved by dk semitones, each brought home by whole octaves so it stays on the editor's keyboard; the drawn order moves with its chord */
function moveChords(slots, orders, dk) { const out = {slots: [], orders: []}, home = n => { while (n > NOTE_HI) n -= 12; while (n < NOTE_LO) n += 12; return n };
  { const all = [].concat(...slots), f = slots.find(c => c.length); if (f) { const lo = Math.min(...f), lowB = NOTE_LO + lo - Math.min(...all), highB = NOTE_HI - 11 - (Math.max(...all) - lo), r = (highB - lowB) % 12; let a = lowB; for (let s = lowB; s <= highB; s++) if ((s - lowB) % 12 <= r && Math.abs(s - 43) < Math.abs(a - 43)) a = s; const w = a + 12 * Math.floor((lo - a) / 12); if (lowB <= highB && w >= lowB && w <= highB) dk = w + (((lo + dk - w) % 12) + 12) % 12 - lo } }   // (Build 78) the whole list by whole octaves: the first chord's lowest note keeps to one octave of twelve places, counted from G as a progression's roots are (or from as near G as lets the whole list stay on the keyboard in all twelve keys), so the key alone decides where the chords sit: short hops, the tritone and whole rounds all come home. Chords written so near an end of the keyboard that no such octave holds them move as before
  slots.forEach((c, k) => { const m = c.map(n => n + dk); let sh = 0; while (Math.max(...m) + sh > NOTE_HI) sh -= 12; while (Math.min(...m) + sh < NOTE_LO) sh += 12;
    out.slots.push([...new Set(m.map(n => home(n + sh)))].sort((a, b) => a - b)); out.orders.push([...new Set((orders[k] || []).map(n => home(n + dk + sh)))]) }); return out }
function play(on, again) { if (!again) { joinGrid = null; hiddenWasPlaying = false }   // (Build 78) a start or a stop is the player's: a grid kept for a rebuild is let go · again: a RESUME (woken, ARCADE's SETTINGS closed, HEAR ended), not a start
  if (on && !au.ready()) { try { au.unlock() } catch (e) {} }
  if (S.playing !== on) A.log(on ? 'play' : 'stop', on ? {bpm: S.bpm, eng: S.engine, snd: S.sound[S.engine], cx: S.cx, fx: Object.keys(au.wets).filter(k => au.wets[k] !== 0).map(k => k + ' ' + au.wets[k])} : null);
  S.playing = on; bassRest(); bassLog.length = 0; if (!on) { au.plan = null; au.fxDrop(); au.repeatOff(); au.drumRepeatOff(); au.trem(); { const lp = stepLog.length ? stepLog[stepLog.length - 1].nt : 0; if (lp > au.now() + .3) { au.cutSynth(); au.cutDrums(); const now = au.now(); stepHeard(); for (let i = events.length - 1; i >= 0; i--) if (events[i].t > now) events.splice(i, 1); for (let i = barTimes.length - 1; i >= 0; i--) if (barTimes[i] > now) barTimes.splice(i, 1) } } }   // (Build 66 audit) more than the usual 0.2 s planned (ARCADE): those notes and hits are taken back (Build 67 audit: judged by the last step really planned — the next, unplanned one is that far away at any slow tempo, so an ordinary stop cut its notes short on some presses and let them ring on others) · (Build 77) and the cancelled steps leave the step log, the picture and the bar lines, as testCut does it (they stayed: a start and a change within the next 1.8 s planned the arp again from one of them, off the drums' grid)
  /* a step planned more than half a second ahead can only belong to an older sound clock (the sound system was rebuilt and its clock began again
     at 0): the arp would sit silent until the new clock caught up. Start from now, and drop the old clock's notes from the picture */
  /* (Build 78, the clock law) A RESUME KEEPS ITS PLACE: the chord and the bar it was on, from its next bar line, as the music comes back from a rebuilt sound system (the woken page on the grid it left).
     Only a start (SELECT, PLAY after STOP) goes to the very top (resumed as a start, AUTO's chords went back to the first) */
  if (on && again) { const now = au.now(); { const k = stepLog.findIndex(x => x.t > now); if (k >= 0) { au.dropFrom(now); au.cutDrums(); stepLog.length = k } } /* (what a plain stop left ringing ahead; a hide or SETTINGS took theirs back already) */ for (let i = events.length - 1; i >= 0; i--) if (events[i].t > now) events.splice(i, 1); for (let i = barTimes.length - 1; i >= 0; i--) if (barTimes[i] > now) barTimes.splice(i, 1);
    const pb = Math.round(lanesNow().grid / R.RATES[S.rate].mul); stepNo = Math.ceil(stepNo / pb) * pb; nextT = now + .06; drumT = nextT; drumNo = 0; clockKey = ''; patKey = ''; picker.gq = []; bassSt = null; redo = []; gridJoin(.06) }
  if (on && !again && nextT > au.now() + .5) { nextT = 0; for (let i = events.length - 1; i >= 0; i--) if (events[i].t > au.now() + .5) events.splice(i, 1) }
  if (on && !again && nextT > au.now() + .06) { const c = au.now() + .03; au.dropFrom(c); au.cutDrums(); const k = stepLog.findIndex(x => x.t > c); if (k >= 0) stepLog.length = k; for (let i = events.length - 1; i >= 0; i--) if (events[i].t > c) events.splice(i, 1); nextT = 0 }   // (Build 78) started again before the stopped run's last notes had sounded: those are taken back and bar 1 comes right on the press (it waited for the old beat, up to half a second late); a plain stop still rings out
  if (on && !again && autoRun()) S.slot = 0;   // (Build 78, Zac 12-25: "Select should perfectly launch it on beat from the start") SELECT STARTS AT THE VERY TOP: AUTO's chords from the first, as a sequencer's PLAY starts its song from bar 1 (they went on from wherever the last run stopped); a chord held by hand, AUTO off, stays
  if (on && !again) { padFrom = S.slot; figHome(); figPend = false; patKey = ''; picker.gq = []; nextT = Math.max(nextT, au.now() + .06); picker.i = 0; barNo = 0; chordBars = 0; stepNo = 0; clockKey = ''; drumT = nextT; drumNo = 0; barTimes.length = 0; heardBars = 0; seenBar = 0 }   // (stepNo from 0: the arp's bar lines start on the drums' bar line)   // notes already handed to the sound engine are not scheduled a second time
  if (on && !au.ready()) toast(au.dead ? 'COULD NOT START THE SOUND' : 'PRESS ANY BUTTON FOR SOUND');   // (Build 67 audit) any button wakes the sound; when it could not be started at all, the line says that instead   // ▶ / ❚❚ in the corner already says play or stop
}
/* Y TO HEAR, held (Zac 12-15: "a press and hold should also work, when I release the hold it would untrigger"): Y starts the sound and it
   keeps sounding while Y is down; letting go fades it out. A quick tap still gives a short stab. */
let heldVoices = null, heldSynth = null, holdId = 0;
// Y held: the whole chord only on CHORDS, for BEDS and LEAD (Zac 12-16); one note everywhere else, and always for BASS
/* RANGE: Y turns the keyboard in focus ON or OFF (Zac 12-16) — back on, it returns to the octave it had; the last keyboard that is on stays on */
/* Y IN THE MENU = MUTE OR SAMPLE (Build 63, Zac 12-17: "lean in Y for muting and sampling in the MENU"): on DRUMS it mutes the drums, on RANGE the keyboard
   you are on; on the sound pages (and their rows on the list) holding it lets you hear the sound */
const Y_HEAR = ['ENGINE', 'SOUND', 'EFFECTS', 'CHORDS', 'LAB'];   // (Build 69) on EFFECTS, Y hears a note through them
function drumMute() { S.drumMute = !S.drumMute; au.muteDrums(S.drumMute); toast(S.drumMute ? 'DRUMS MUTED' : 'DRUMS BACK') }
/* (Build 69) A on an ENGINE sound: LOAD it on whatever is playing; with the owner's TEST on, KEEP the TEST as your own setup (TEST off) */
function engineA() { const T = S.test, h = hovNow();
  if (T) { testKeep(); return }
  if (h === S.sound[S.engine]) return; S.lab = -1; S.sound[S.engine] = h; loadRange(); soundSwitch(); homeFx() }
/* (Build 69) Y on ENGINE: one tone of the sound you are on, in its own register — only while the music is stopped */
function hoverHold() { const e = S.engine, s0 = S.sound[e], o0 = S.octs, h = hovNow(); if (h !== s0) { S.sound[e] = h; S.octs = recRange() } try { previewHold(h !== s0 ? {e, s: h, own: s0} : null) } finally { S.sound[e] = s0; S.octs = o0 } }
function yPage(it) { if (it.k === 'ENGINE') { if (!S.playing) hoverHold() } else if (it.k === 'RANGE') octToggle(S.ctl); else if (it.k === 'DRUMS') drumMute(); else if (Y_HEAR.includes(it.k)) previewHold() }   // (Build 67 audit) Y hears on the sound pages only — where the bottom line says so, and as on their rows of the list
const yHint = it => it.k === 'DRUMS' ? ' · Y ' + (S.drumMute ? 'UNMUTE' : 'MUTE') : it.k === 'RANGE' ? S.ctl > 2 ? (S.bass ? ' · Y OFF' : ' · Y ON') : (S.octs[S.ctl] === null ? ' · Y ON' : S.octs.some((o, q) => q !== S.ctl && o !== null) ? ' · Y OFF' : '') /* (Build 67 audit) the keyboard goes OFF and ON; the last one that is on cannot go, so nothing is offered */ : it.k === 'ENGINE' ? (S.playing ? '' : ' · Y HEAR') : Y_HEAR.includes(it.k) ? ' · Y HEAR' : '';
/* (Build 79, Zac 12-26: "a little orange plus … a little orange minus. You click those to go up or down") the - and + beside a RANGE keyboard: an octave down or up, past the octaves the
   other keyboards are on; one past the highest, or below the lowest, is OFF, and one more comes in at the other end */
function octClick(r, d) { const o0 = S.octs[r], L = OCTS.filter(o => o !== null && (o === o0 || (octReach(o) && !octTaken(r, o)))), out = S.octOut = S.octOut || [0, 0, 0], i = o0 === null ? (out[r] ? (d > 0 ? 0 : L.length - 1) : Math.max(0, L.indexOf(octFree(r)))) /* (Build 80) pushed off an end, it comes back in at that end; one that was simply off comes in at 0 (Zac 12-16) */ : L.indexOf(o0) + d, off = i < 0 || i >= L.length;
  if (off && (o0 === null || !S.octs.some((o, k) => k !== r && o !== null))) return toast('ONE KEYBOARD STAYS ON');
  if (S.octLock) S.octLock[r] = null; S.kb78 = true; S.octMem = S.octMem || [0, 1, 2]; if (off) S.octMem[r] = o0; out[r] = off ? 1 : 0; S.octs[r] = off ? null : L[i]; S.octSel = r; S.ctl = r; if (!S.playing) preview() }
function octToggle(r) { if (S.octLock && r >= 0 && r < 3) S.octLock[r] = null; if (r >= 0 && r < 3) S.kb78 = true; if (r > 2 && S.engine) { if (S.bass) { S.bassMem = S.bass; S.bass = 0; S.ctl = 3 } else { if (!S.bassMem) S.bdry = true; S.bass = S.bassMem || 3; S.ctl = 3 } return } if (r < 0 || r > 2) return; S.octMem = S.octMem || [0, 1, 2];
  if (S.octs[r] !== null) { if (!S.octs.some((o, k) => k !== r && o !== null)) return toast('ONE KEYBOARD STAYS ON'); S.octMem[r] = S.octs[r]; S.octs[r] = null; if (S.octOut) S.octOut[r] = 0 }
  else S.octs[r] = octFree(r); S.octSel = r; if (!S.playing) preview() }   // (Build 53, Zac 12-16: "when you first activate to turn on another RANGE synth, bring it in at 0")
/* ── THE SOUND LAB (2.45) ── 99 experiments (js/lab.js), 33 per engine. Choosing one makes it the sound its engine plays (any other sound choice
   ends it); ◀▶ rates it 0–10; the ratings stay on the device (they are read back to pick the keepers). */
const LAB_KEY = 'arpcade.lab.ratings';
let labRate = (() => { try { const o = JSON.parse(localStorage.getItem(LAB_KEY) || '{}'), r = {}; if (o && typeof o === 'object' && !Array.isArray(o)) for (const k in o) if (/^\d+$/.test(k) && typeof o[k] === 'number' && Number.isFinite(o[k])) r[k] = Math.max(0, Math.min(10, o[k])); return r } catch (e) { return {} } })();   // (Build 77) checked as the ratings below are: only a table of patch numbers with ratings 0–10 (a list was copied onto the sounds, a key that is no number could stop ARP.ratings)
const labStore = () => { try { localStorage.setItem(LAB_KEY, JSON.stringify(labRate)) } catch (e) {} try { dispatchEvent(new CustomEvent('arp-rate')) } catch (e) {} };
/* RATING EVERYTHING (Build 65: a rating right there in the app, as in the LAB, so that everything can be weighed, the fat trimmed and the
   engine sounds chosen): every ENGINE sound and every FACTORY
   preset takes a rating 0–10 the way a LAB patch does — ◀▶ on it — kept by NAME (so it survives a sound being moved or cut). On the artifact the
   ratings are also written to its own small database, to be read back; on any device they stay in the browser too. */
/* (Build 82, Zac 12-27: "why does randomizer say OLD POSTCARD. OLD POSTCARD") A SOUND AND A PRESET NEVER SHARE A NAME: the 22 sounds that came with a preset of the same name have
   names of their own (his "nebula nylon"); the presets keep theirs. Ratings are filed by name, so a sound's rating moves to its new name wherever an old one comes in: this
   device's store, a copy brought back, the history */
const SND82 = (() => { const r = {}, M = {BASS: {'GRAPHITE': 'METEOR MUTE', 'TIDAL LOCK': 'WARP SWELL', 'SPLIT ATOM': 'ASTEROID CHOP', 'BINARY STAR': 'TWIN SUNS', 'SULFUR MOON': 'VENUS ACID', 'SPECTRAL LINE': 'TRINARY SUB', 'LOW CLOUD': 'ORBITAL 808'}, BEDS: {'HARP AND HAZE': 'STARLIGHT HARP', 'ODD LIGHT': 'DEEP SPACE DRONE', 'NYLON AND SNOW': 'WINTER NYLON', 'CUT TINES': 'SCISSOR TINES', 'SALT FLATS': 'PORCH ORGAN', 'LAMP HOUSE': 'AFTER HOURS KEYS', 'BACKWARD ROOMS': 'WORMHOLE PIANO', 'LOOM': 'CONSTELLATION', 'KING TIDE': 'LUNAR SURF'}, LEAD: {'SODIUM LIGHT': 'RED DWARF STAB', 'RAIN ON STEEL': 'SILVER ZITHER', 'OLD POSTCARD': 'NEBULA NYLON', 'PRISM LADDER': 'CLOCKWORK ORBIT', 'HOLLOW DROP': 'CAVE DRIP', 'TALKING GLASS': 'ALIEN VOWELS'}}; for (const e in M) for (const o in M[e]) r[e + ' · ' + o] = e + ' · ' + M[e][o]; return r })();
const sndRen = o => { const r = Object.assign({}, o); for (const k in SND82) if (r[k] != null) { if (r[SND82[k]] == null) r[SND82[k]] = r[k]; delete r[k] } return r };
const RATE_KEY = 'arpcade.ratings';
let rates = (() => { try { const o = JSON.parse(localStorage.getItem(RATE_KEY) || '{}'); const ok = v => { const r = {}; if (v && typeof v === 'object' && !Array.isArray(v)) for (const k in v) if (typeof v[k] === 'number' && Number.isFinite(v[k])) r[k] = Math.max(0, Math.min(10, v[k])); return r }; return {snd: sndRen(ok(o && o.snd)), fac: ok(o && o.fac), tst: ok(o && o.tst)} } catch (e) { return {snd: {}, fac: {}, tst: {}} } })();   // (Build 69) tst: the owner's ratings of the TEST patterns, by the TEST's name   // (Build 67 audit) only a list of names with ratings 0–10 is taken: anything else kept there stopped the game at start
const rateTgt = () => { const h = hovNow(), t = TESTS[S.engine] && TESTS[S.engine][h]; return S.test && t ? ['tst', t.name] : ['snd', sndKey(S.engine, h)] };   // (Build 69) what the owner's rating rates: the TEST of the sound you are on while TEST is on, else that sound
const rateStore = () => { try { localStorage.setItem(RATE_KEY, JSON.stringify(rates)) } catch (e) { toast('COULD NOT SAVE') } try { dispatchEvent(new CustomEvent('arp-rate')) } catch (e) {} };   // (Build 77) a rating the store refused is said, as a save is: nothing told that it would be gone at the next start
/* (Build 66) the ENGINE shows 13 of its 33 at a time: the window follows the chosen sound (Build 69: 14 without the owner's RATE bar; it follows the cursor) */
const hovNow = () => S.hov && S.mlv >= 1 && MENU[S.menuIdx] && MENU[S.menuIdx].k === 'ENGINE' ? clamp(S.hov[S.engine], 0, NSOUND.length - 1) : S.sound[S.engine];   // (Build 69) the sound the ENGINE's cursor is on (A loads it)
const SND_VIS = OWNER ? 13 : 14, sndTopA = [0, 0, 0], sndTop = () => { const e = S.engine, s = SND_POS[e][hovNow()]; sndTopA[e] = clamp(clamp(sndTopA[e], s - SND_VIS + 1, s), 0, Math.max(0, nvis(e) - SND_VIS)); return sndTopA[e] };
/* (Build 80) the owner's lists run from the highest rating down, by the ratings on this device, not rated last: put in order as the app opens, never under his hands while he rates */
function sortRated() { SND_ORDER.forEach((o, e) => { const v = s => { const q = rates.snd[sndKey(e, s)]; return typeof q === 'number' ? q : -1 }; if (!o.some(s => v(s) >= 0)) return; const was = SND_POS[e].slice(), old = o.slice(); o.map((s, i) => [s, i]).sort((a, b) => v(b[0]) - v(a[0]) || a[1] - b[1]).forEach((q, i) => { o[i] = q[0] }); was.forEach((at, s) => { SND_POS[e][s] = o.indexOf(old[at]) }) }) }
const sndKey = (e, s) => AU.ENGINES[e].name + ' · ' + slotName(e, s), sndNow = () => sndKey(S.engine, S.sound[S.engine]), facNow = () => (FACTORY[S.facSel] || {}).name || '';
/* (Build 66) a LAB sound now in the ENGINE keeps the rating Zac gave it in the LAB */
(() => { let ch = false; SLOTS.forEach((row, e) => row.forEach((r, s) => { if (typeof r !== 'string') return; const k = sndKey(e, s), v = labRate[+r.slice(1)]; if (rates.snd[k] == null && typeof v === 'number') { rates.snd[k] = v; ch = true } })); if (ch) try { localStorage.setItem(RATE_KEY, JSON.stringify(rates)) } catch (e) {} })();
/* (Build 74) NO RATING IS EVER COPIED FROM ONE THING TO ANOTHER (Zac 12-23: MIRROR SERIES "has a rating already on the handheld the first time I ever heard it"). Build 73 copied the
   ratings of 25 TESTs onto the presets made from them, and of ten presets onto their TESTs, and copied them again at every start: a new thing now starts with a dash */
/* THE DASHES OF BUILD 74 (Zac 12-23: "error on the side of more dashes ... if some things really haven't changed at all, leave the numbers"). Once on every device, the first
   time Build 74 starts: what plays differently from the build it was rated on (Build 72: 48 TESTs with new notes, tempo, key, progression, sound or effects; GLITTER ENGINE and
   COLD MAGMA back as they were in Build 71) and the numbers Build 73 copied (the 25 presets made from TESTs, the ten TESTs made from presets) lose their rating, so each shows a
   dash. Only a number still standing as it was is taken: one given since is kept. Every rating the device held before is kept beside it (arpcade.ratings.before74).
   DASH74[kind][name] = [the number it carried on Build 72, the kind whose same-named number is the copy it came from]. Worked out by ratings/dash-1224 (private) */
const DASH74 = {fac: {"GLITTER ENGINE": [5], "COLD MAGMA": [5], "MIDNIGHT SEQUENCE": [8, "tst"], "LOW CLOUD": [5, "tst"], "THIRTEEN STEPS": [7, "tst"], "SOLAR NOON": [7, "tst"], "NOIR STAIRCASE": [7, "tst"], "FALLING GONG": [5, "tst"], "FULL CIRCLE": [7, "tst"], "PRIME SILENCE": [7, "tst"], "SUN ON WATER": [8, "tst"], "HARMATTAN": [8, "tst"], "BACK BOOTH": [8, "tst"], "DAPPLED": [8, "tst"], "SUNKEN LIGHT": [7, "tst"], "SATIN SKY": [7, "tst"], "HOMEWARD": [8, "tst"], "MALLET WHEEL": [8, "tst"], "SKY CHAPEL": [8, "tst"], "MIRROR SERIES": [8, "tst"], "DUST AND STRINGS": [8, "tst"], "TERRACE DUSK": [8, "tst"], "SHIFTING SAND": [7, "tst"], "PLAIN HUNT": [7, "tst"], "STITCHWORK": [7, "tst"], "LIQUID HOURS": [8, "tst"], "SEARCHLIGHT": [6, "tst"]},
  tst: {"DOORSTEP": [6], "BENEDICTION": [2], "SILVER OCTAVES": [3], "DUSK GLIDE": [3], "COLD ROLLER": [4], "RED EARTH": [4], "SHUTTER STEP": [3], "DROP ON THREE": [4], "QUARTAL ROLL": [3], "SLOW CURRENT": [6], "THUMB AND POP": [4], "SIDE SLIP": [2], "TANGLED LIGHT": [6], "SMOKE ROOM": [4], "HALFTIME DREAD": [5], "OUT OF STEP": [2], "PENCIL REWIND": [2], "BLACK ICE": [3], "BROKEN SEVEN": [3], "STORM DRAIN": [4], "CALL AND ANSWER": [3], "BELL TRAIL": [5], "KNUCKLE WALK": [2], "LETTERS UNSENT": [5], "SHORE DRIVE": [6], "NITRATE REEL": [5], "SPRING TIDE": [6], "TOP FLOOR": [2], "OPENING TITLES": [5], "SLOW COLONY": [6], "POLAR NIGHT": [7], "MUSIC BOX DREAD": [2], "FRONT ROOM": [2], "BREATH TRAILS": [5], "GRAVEL ROAD": [2], "HUSHED BRASS": [3], "VENETIAN BLINDS": [5], "SNOW STATIC": [2], "CELLULAR FROST": [2], "CHROME BOOGIE": [2], "PARALLAX": [6], "COAT CHECK": [2], "UPSTREAM": [6], "LONG SHADOWS": [2], "SPLINTERS": [2], "SHOEBOX REELS": [3], "SUNBLEACHED": [2], "SMOULDER": [2], "NIGHT FREIGHT": [7, "fac"], "WAREHOUSE GLOW": [6, "fac"], "PAPER LANTERN": [7, "fac"], "PEBBLE RAIN": [7, "fac"], "NINE FATHOMS": [7, "fac"], "MOONLESS TIDE": [7, "fac"], "LAMPLIGHTER": [7, "fac"], "CANDLE VOICES": [6, "fac"], "CITY BLOCKS": [7, "fac"], "MERCURY THREAD": [7, "fac"]}};
const dash74Stale = (kind, k, v, R) => { const e = DASH74[kind][k]; return !!e && v != null && (v === e[0] || (!!e[1] && R[e[1]][k] === v)) };
(() => { try { if (localStorage.getItem('arpcade.dash74')) return; const R = JSON.parse(JSON.stringify(rates)), gone = [];
  for (const kind of ['fac', 'tst']) for (const k in DASH74[kind]) if (dash74Stale(kind, k, R[kind][k], R)) gone.push([kind, k]);
  const before = localStorage.getItem(RATE_KEY); if (before && !localStorage.getItem('arpcade.ratings.before74')) localStorage.setItem('arpcade.ratings.before74', before);   // (a full store throws here: nothing is cleared, and the next start tries again) · (Build 77) the copy is written once: a start that had lost the mark wrote today's ratings over it
  for (const [kind, k] of gone) delete rates[kind][k]; localStorage.setItem(RATE_KEY, JSON.stringify(rates)); localStorage.setItem('arpcade.dash74', JSON.stringify({at: new Date().toISOString(), n: gone.length, gone}));
  try { console.log('ARPCADE DASH74 ' + gone.length + ' ' + JSON.stringify(gone)) } catch (e) {} } catch (e) {} })();
/* THE DASHES OF BUILD 79 (Zac 12-26: new sounds and patterns, then one final round of ratings). Once on every device: what sounds different from Build 78 loses the number it carried there
   (DASH79, read off his handheld on 12-26), a number given since is kept, and all of them are kept beside it first (arpcade.ratings.before79) */
const DASH79 = {"fac": {"LOW CLOUD": 5, "SOLAR NOON": 5, "NOIR STAIRCASE": 5, "THIRTEEN STEPS": 5, "GLITTER ENGINE": 5, "COLD MAGMA": 4, "FALLING GONG": 5, "DUST AND STRINGS": 4}, "tst": {"DOORSTEP": 3, "SLOW WEIGHT": 7, "BENEDICTION": 4, "SILVER OCTAVES": 3, "WAREHOUSE GLOW": 6, "DUSK GLIDE": 3, "AFTERGLOW": 4, "SIDE STREET": 2, "RED EARTH": 3, "SHUTTER STEP": 7, "THUMB AND POP": 2, "SIDE SLIP": 5, "TANGLED LIGHT": 3, "SMOKE ROOM": 3, "OUT OF STEP": 3, "NIGHT SHIFT": 5, "PENCIL REWIND": 3, "LEFT UNSAID": 5, "BROKEN SEVEN": 3, "STORM DRAIN": 3, "CALL AND ANSWER": 3, "BELL TRAIL": 3, "PORCH LIGHT": 3, "KNUCKLE WALK": 3, "LETTERS UNSENT": 5, "SHORE DRIVE": 3, "POLAR NIGHT": 6, "SPRING TIDE": 7, "TOP FLOOR": 3, "OPENING TITLES": 5, "HIGH WATER": 3, "ROSE WINDOW": 7, "VERANDA RAIN": 5, "CANDLE VOICES": 4, "FRONT ROOM": 1, "PAPER KITE": 4, "GRAVEL ROAD": 3, "HUSHED BRASS": 3, "VENETIAN BLINDS": 6, "ORCHARD GATE": 5, "HILLSIDE CALL": 5, "SNOW STATIC": 1, "CELLULAR FROST": 2, "CHROME BOOGIE": 1, "SOFT LANDING": 5, "PARALLAX": 5, "COAT CHECK": 1, "LONG SHADOWS": 3, "SPUN SUGAR": 4, "SPLINTERS": 1, "FIRST SNOW": 5, "OLIVE TREES": 5, "SHOEBOX REELS": 3, "SUNBLEACHED": 1, "MOTH WINGS": 5, "SMOULDER": 5}, "snd": {"BASS · BLACK HOLE": 7, "BASS · SOLAR FLARE": 6, "BASS · DARK TECH": 7, "BEDS · MUTED PIANO": 6, "BEDS · MORNING FOG": 7, "BEDS · TORN CATHEDRAL": 5, "LEAD · DREAM FLUTE": 6, "LEAD · NIGHT SOLO": 7}};
(() => { try { if (localStorage.getItem('arpcade.dash79')) return; const gone = []; for (const kind in DASH79) for (const k in DASH79[kind]) if (rates[kind][k] === DASH79[kind][k]) gone.push([kind, k]);
  const before = localStorage.getItem(RATE_KEY); if (before && !localStorage.getItem('arpcade.ratings.before79')) localStorage.setItem('arpcade.ratings.before79', before);
  for (const [kind, k] of gone) delete rates[kind][k]; localStorage.setItem(RATE_KEY, JSON.stringify(rates)); localStorage.setItem('arpcade.dash79', JSON.stringify({at: new Date().toISOString(), n: gone.length, gone})) } catch (e) {} })();
/* (Build 81) his scores in the listening lounge, once on his own copy, where nothing newer stands. The five changed at his word since (SULFUR MOON, CUT TINES, HOLLOW DROP, LOOM, NYLON AND SNOW) wait for new ones */
if (OWNER) (() => { try { if (localStorage.getItem('arpcade.lounge81')) return; for (const [e, n, a, b] of [['BASS', 'GRAPHITE', 9, 9], ['BASS', 'TIDAL LOCK', 8, 8], ['BASS', 'SPLIT ATOM', 8, 8], ['BASS', 'BINARY STAR', 7, 8], ['BEDS', 'HARP AND HAZE', 9, 9], ['BEDS', 'SALT FLATS', 7, 7], ['LEAD', 'SODIUM LIGHT', 8, 8], ['LEAD', 'PRISM LADDER', 6, 8], ['BASS', 'SPECTRAL LINE', 7, 7], ['BEDS', 'ODD LIGHT', 8, 8], ['BEDS', 'LAMP HOUSE', 7, 7], ['BEDS', 'BACKWARD ROOMS', 7, 7], ['LEAD', 'RAIN ON STEEL', 8, 8], ['LEAD', 'OLD POSTCARD', 8, 7], ['LEAD', 'TALKING GLASS', 7, 7]]) { const k = SND82[e + ' · ' + n] || e + ' · ' + n; if (rates.snd[k] == null) rates.snd[k] = a; if (rates.fac[n] == null) rates.fac[n] = b }
  localStorage.setItem(RATE_KEY, JSON.stringify(rates)); localStorage.setItem('arpcade.lounge81', '1') } catch (e) {} })();
/* (Build 78, Zac 12-25: "One press, a message, a history") EVERY CHANGE OF A RATING IS SAID AND KEPT. What changed shows over the hint bar for a moment (CIRCLE 7 > 8, a dash
   as -), and goes into a hidden history (arpcade.ratings.journal, the last 300 changes: when, what, from, to) from which ARP.ratingsBack(n) puts the n-th latest change back,
   a dash included: a stray press, by hand or by a script, can always be undone. Nothing about how a rating is given has changed */
const RATE_LOG = 'arpcade.ratings.journal', rateWord = v => v == null ? '-' : String(v);
function rateLog(kind, key, from, to, nm) { if (from === to) return; try { const a = JSON.parse(localStorage.getItem(RATE_LOG) || '[]'), j = Array.isArray(a) ? a : []; j.push([new Date().toISOString(), kind, key, from == null ? null : from, to == null ? null : to, nm || String(key)]); localStorage.setItem(RATE_LOG, JSON.stringify(j.slice(-300))) } catch (e) {} toast((nm || String(key).split(' · ').pop()) + ' ' + rateWord(from) + ' > ' + rateWord(to)) }   // (a sound by its own name, as the list shows it)
function rateBy(kind, key, d) { if (!key) return; const r = rates[kind][key]; if (r == null && d < 0) return;   /* (Build 72) ◀ on something not rated yet does nothing: one stray press used to make it a 0 */ rates[kind][key] = clamp((r == null ? (d > 0 ? 0 : 1) : r) + d, 0, 10); rateLog(kind, key, r, rates[kind][key]); rateStore() }
function rateSet(kind, key, v) { if (!key) return; const r = rates[kind][key]; rates[kind][key] = clamp(v, 0, 10); rateLog(kind, key, r, rates[kind][key]); rateStore() }
function rateClear(kind, key) { if (!key || rates[kind][key] == null) return; const r = rates[kind][key]; delete rates[kind][key]; rateLog(kind, key, r, null); rateStore() }   // (Build 74) a dash: something changed, rate it again
A.ratingsLog = () => { try { const a = JSON.parse(localStorage.getItem(RATE_LOG) || '[]'); return Array.isArray(a) ? a : [] } catch (e) { return [] } };
A.ratingsBack = n => { const j = A.ratingsLog(), e = j[j.length - (n || 1)]; if (!e) return null; const [, kind, key0, from, , nm] = e, key = kind === 'snd' && SND82[key0] || key0, T = kind === 'lab' ? labRate : rates[kind]; if (!T) return null; const r = T[key];
  if (from == null) delete T[key]; else T[key] = from; rateLog(kind, key, r, from, kind === 'lab' ? nm : ''); if (kind === 'lab') labStore(); else rateStore(); return e };   // (Build 78) the change is put back as a change of its own, so the history keeps that too
A.ratings = () => { const lab = {}; for (const id in labRate) { const L = (A.LAB || [])[id]; lab[L ? AU.ENGINES[L.eng].name + ' · ' + L.name : id] = labRate[id] } return {sounds: Object.assign({}, rates.snd), factory: Object.assign({}, rates.fac), tests: Object.assign({}, rates.tst), lab} };
/* (the artifact) ratings kept in its database come back to a browser that does not have them (a new phone, cleared storage) — the browser's own win */
A.ratingsMerge = d => { if (!d) return; d = Object.assign({}, d, {sounds: sndRen(d.sounds), lab: sndRen(d.lab)}); let ch = false; const D = {snd: d.sounds || {}, fac: d.factory || {}, tst: d.tests || {}};   // (Build 74) a copy kept before the dashes (no dash74 mark) never brings back a number the dashes took
  for (const [kind, from] of [['snd', d.sounds], ['fac', d.factory], ['tst', d.tests]]) for (const k in from || {}) if (rates[kind][k] == null && typeof from[k] === 'number' && (d.dash74 === true || kind === 'snd' || !dash74Stale(kind, k, from[k], D))) { rates[kind][k] = from[k]; ch = true }
  const byName = {}; (A.LAB || []).forEach((L, id) => { const k = L && AU.ENGINES[L.eng].name + ' · ' + L.name; if (L && byName[k] === undefined) byName[k] = id }); for (const k in d.lab || {}) { const id = byName[k]; if (id !== undefined && labRate[id] == null && typeof d.lab[k] === 'number') { labRate[id] = d.lab[k]; ch = true } }
  if (ch) { try { localStorage.setItem(RATE_KEY, JSON.stringify(rates)); localStorage.setItem(LAB_KEY, JSON.stringify(labRate)) } catch (e) {} } };
const labList = e => (A.LAB || []).filter(x => x.eng === e);
const labPage = () => S.lab >= 0 && A.LAB && A.LAB[S.lab] && A.LAB[S.lab].eng === S.engine ? A.LAB[S.lab] : null;
const labNow = () => labPage() || slotLab(S.engine, S.sound[S.engine]);   // (Build 66) the LAB page's patch, or a LAB sound chosen in the ENGINE
const soundOpt = o => { const LP = labPage(), L = labNow(), r = Object.assign({}, o, L ? {lab: L, mono: LP ? labTweak(LP).mono : monoNow()} : {mono: monoNow()}); if (o && o.ghost) { if (r.mono) r.strike = true }   // (Build 65, Zac 12-18: "Is this monophonic?") a ghost follows the sound's VOICE: on a MONO sound it takes over from the note before it — struck afresh, as a bass player plays the octave — never ringing over it
 if (L && (L.wob || L.chop) && r.t0 === undefined && S.playing && drumT > 0) { r.t0 = drumT - (drumNo % clockGrid) * clockTick; r.bar = clockGrid * clockTick } if (!S.dial78sound) r.fit77 = true; return r };   // (Build 78) fit77: shPut
function labView() { S.labTop = clamp(clamp(S.labTop || 0, S.labSel[S.labEng] - 8, S.labSel[S.labEng]), 0, Math.max(0, labList(S.labEng).length - 9)) }
function labPick(i) { const list = labList(S.labEng); if (!list.length) return; i = clamp(i, 0, list.length - 1); S.labSel[S.labEng] = i; S.lab = list[i].id; S.engine = list[i].eng; loadRange(); soundSwitch(); labView(); if (!S.playing) previewNote() }
if (!/[?&]keep(&|=|$)/.test(location.search)) loadRange();   // a fresh start: the sound it opens on (BASS) in its own range
/* EVERY OPEN STARTS ON A PRESET (Build 52, Zac 12-16: "every time you boot up the game a FACTORY PRESET should already be loaded at random"): it replaces the
   12-15 fresh start's BASS / level 1 / no effects. Any preset, each as likely as the next (Build 67 audit: none is weighted), exactly as made and in its own key; your own chords wait in
   CHANGES, the drums start off, nothing plays until you press PLAY; it brings its own tempo. PRESETS › FACTORY opens on it.
   Tests keep the plain fresh start: ?skipintro, ?keep or ?nopreset. */
/* (Build 80, Zac 12-26: "Every time you turn this on, something is randomly selected from the presets menu. And that is factory and user") the USER presets are dealt too, each as likely as a FACTORY one.
   A save comes back as it was made, holding one chord. PRESETS › USER opens on it. Chords you wrote and never saved still wait in CHANGES */
function bootUser(i) { const sig = JSON.stringify(S.slots); if (!saves.some(q => q && q.patch && JSON.stringify(q.patch.slots) === sig)) stashOwn(); const own = S.ownChords, J = o => JSON.parse(JSON.stringify(o === undefined ? null : o)), k = {shape: J(S.shape), mono: J(S.mono), sound: S.sound.slice(), notes: J(S.notes), bassSnd: S.bassSnd, st: ['ustep', 'ubase', 'ucx', 'step78'].map(q => [q, J(S[q])])};
  loadPatch(saves[i].patch); { const e = S.engine, sn = S.sound[e]; k.shape.forEach((row, x) => row.forEach((v, y) => { if (!(x === e && y === sn) && !(S.bass && x === 0 && y === S.bassSnd)) { S.shape[x][y] = v; if (k.mono[x]) S.mono[x][y] = k.mono[x][y] } })); k.sound.forEach((v, x) => { if (x !== e) S.sound[x] = v }); if (!S.src) S.notes = k.notes; if (!S.user) for (const [q, v] of k.st) S[q] = v; if (!S.bass) S.bassSnd = k.bassSnd } /* (Build 80 audit) nobody asked for this save: the dials of every sound it does not play, the NOTES you lit and your own STEPS stay as you left them */
  S.presetName = saves[i].name; lastRecipe = -1; S.userLoaded = i;
  if (own) { if (!progActive()) S.progIdx = -1; S.ownChords = own; S.progSig = JSON.stringify(S.slots) } /* (the save's own chords are safe in the save: turning to a progression must not tuck them away over yours) */ if (S.auto) { S.auto = false; S.userLoaded = -1 } /* (as with FACTORY: no longer quite that save, so SAVE never writes AUTO off over it unasked) */ S.bank = 0; S.saveSel = i; saveView() }
function bootPreset(rnd) { rnd = rnd || Math.random; const bag = FACTORY.flatMap((f, i) => f.scene ? [i, i] : [i]), mine = saves.map((q, i) => q && q.patch ? i : -1).filter(i => i >= 0), k = Math.floor(rnd() * (bag.length + mine.length)); if (k >= bag.length) return bootUser(mine[k - bag.length]); const i = bag[k], f = FACTORY[i];
  applyFactory(f); lastRecipe = i; if (S.auto) { S.auto = false; lastRecipe = -1 }   // (one chord first: an open holds one, as a roll does)
  S.bank = 1; S.facSel = i; facView() }
function labRateBy(d) { const x = labList(S.labEng)[S.labSel[S.labEng]]; if (!x) return; const r = labRate[x.id]; labRate[x.id] = clamp((r == null ? (d > 0 ? 0 : 1) : r) + d, 0, 10); rateLog('lab', x.id, r, labRate[x.id], x.name); labStore(); labKeep(x.id) }   // (Build 78) said and kept, as every rating is
/* TESTING IN THE LAB (Zac 12-16: "in lab only. LB and RB change octave. L and R change MONO/POLY just for testing. if something is rated. those
   determinations should stick to the instrument"): on the LAB page the shoulders test the chosen patch — LB / RB (the snappy bumpers) its octave, LT MONO,
   RT POLY (Build 66: Zac 12-18 "I would expect LB and RB to be the opposites of what you have mapped" — the names now follow the controller's). The
   test lasts the session; once the patch is RATED its octave and voice are kept with it (and every later change to a rated patch is kept too) */
const LAB_TW_KEY = 'arpcade.lab.tweaks', labTwNow = {};
let labTwKept = (() => { try { const o = JSON.parse(localStorage.getItem(LAB_TW_KEY) || '{}'); return o && typeof o === 'object' ? o : {} } catch (e) { return {} } })();
const labTwStore = () => { try { localStorage.setItem(LAB_TW_KEY, JSON.stringify(labTwKept)) } catch (e) {} };
function labTweak(L) { const t = labTwNow[L.id] || labTwKept[L.id] || {}; return {oct: t.oct || 0, mono: t.mono === undefined ? !!L.mono : !!t.mono} }
function labKeep(id) { const L = (A.LAB || [])[id]; if (!L || labRate[id] == null) return; labTwKept[id] = labTweak(L); labTwStore() }
function labShoulder(k) { const x = labList(S.labEng)[S.labSel[S.labEng]]; if (!x) return; if (S.lab !== x.id) labPick(S.labSel[S.labEng]);
  const t = labTweak(x), lo = Math.min(...x.rng), hi = Math.max(...x.rng);
  if (k === 'l' || k === 'r') t.oct = clamp(t.oct + (k === 'r' ? 1 : -1), -3 - lo, 3 - hi); else t.mono = k === 'l2';   // (Build 66, Zac 12-18: the octave on the snappy bumpers LB · RB, MONO · POLY on the deep triggers LT · RT)
  labTwNow[x.id] = t; labKeep(x.id); loadRange(); if (!S.playing) previewNote() }
function previewHold(hov) { hovHid = hov || null; au.setHid(hidNow(), true); previewLetGo(); const before = new Set(au.voices || []); heldSynth = {eng: S.engine, id: ++holdId};
  if (S.screen === 'menu' && MENU[S.menuIdx].k === 'CHORDS' && S.src) { if (au.ready()) au.note(au.now() + .02, fold(NOTES_LO + S.ncur - 12 + regAdd()), .7, 12, S.engine, sndB(), soundOpt({shape: shapeNow(), pan: 0, hold: heldSynth.id})) }   // (Build 53, Zac 12-16: "on the notes page I would like to press Y and test a tone out") the key under the cursor, lit or not, for as long as Y is held
  else { const pg = S.screen === 'menu' && MENU[S.menuIdx].k === 'CHORDS', q = pg && S.mlv === 1 && (ctlsOf(MENU[S.menuIdx])[S.ctl] || {}).n === 'EDIT' && S.cfocus != null ? S.slots[clamp(S.cfocus, 0, S.slots.length - 1)] : null;   // (Build 67 audit) on a chord card Y hears THAT chord, not the one playing
    if (pg && S.engine !== 0) preview(12, heldSynth.id, q); else previewNote(12, heldSynth.id, q) } heldVoices = (au.voices || []).filter(v => !before.has(v)) }
function previewLetGo() { if (heldSynth) { au.releaseHeld(heldSynth.eng, heldSynth.id); heldSynth = null }   // the synth engine's notes (they carry the hold); below, the older voices of a device without it
  if (!heldVoices) return; const now = au.now(); heldVoices.forEach(v => { const p = v.amp.gain; if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(now); else p.cancelScheduledValues(now);
  p.setTargetAtTime(0, now, .05); v.oscs.forEach(x => { try { x.stop(now + .5) } catch (e) {} }) }); heldVoices = null }
/* Y TO HEAR plays ONE note (Zac 12-16: "it sounds like 2 ranges are happening at once, it should be single notes for ANY sound test"): the chord's
   root, in the engine's own register — the sound itself, nothing else. (A chord change still sounds the whole chord: that is what changed.) */
function previewNote(dur, hold, ch) { if (!au.ready()) return; const n = Math.min(...(ch || chordNow()));
  au.note(au.now() + .02, fold(n + regAdd()), .7, dur || .45, S.engine, sndB(), soundOpt({shape: shapeNow(), pan: 0, hold})) }
function preview(dur, hold, ch) { // a short stab of the current chord, even while paused (dur: how long it holds; Y held asks for a long one, and tags it so it can be let go)
  if (!au.ready()) return; const t = au.now() + .02;
  const c = ch || chordNow(); c.forEach((n, i) => au.note(t, fold(n + regAdd()), .7, dur || .45, S.engine, sndB(), soundOpt({shape: shapeNow(), pan: panFor(0, i, c.length), hold})));
}

/* ───────── controls ───────── */
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
/* the menu's rows, top to bottom. What each page holds is in CTL; RESUME has no page — A on it goes straight back to the music. */
const MENU_NAME = {CHORDS: 'NOTES', SAVES: 'PRESETS'};   // (Build 72, Zac 12-21: "instead of notes+changes would the text 'notes' work?")   // (Build 69) NOTES and CHANGES, one page   // (Build 62, Zac 12-17: "do CHANGES instead please" — the musician's word for a chord progression)   // (Build 52, Zac 12-16: "SAVES becomes presets? with the same icon? USER vs. FACTORY?")   // (2.44, Zac 12-16: "instead of CHORDS we call that category in the MENU PROGRESSIONS")
/* (2.45, Zac 12-16: "remove RESUME of MENUS and add LAB" — B or START already go back to playing) */
const MENU = ['RESET', 'SAVES', 'ENGINE', 'CHORDS', 'SOUND', 'EFFECTS', 'PATTERN', 'DIRECTION', 'RANGE', 'TEMPO', 'DRUMS', 'ARCADE', 'EXPORT', 'BUTTONS', 'VISUAL', 'ABOUT', 'QUIT'].map(k => ({k}));   // (Build 66, Zac 12-18: "now that we've merged lab into engines, you can delete the lab tab" — every LAB sound worth keeping is in ENGINE's 33; its page code stays, unreached)   // (Build 66) ARCADE: play along with the arp (Zac 12-18: "right under drums")   // (Build 62, the menu law) ABOUT before QUIT   // (Build 57, Zac 12-17: "move PRESETS top below RESET")
/* (2.36, Zac 12-15: "a clean line all the way down the side ... even length as this bar next to it") one even column, its first row level with the
   top of the workstation's frame and its last with the bottom: left = the menu, right = the workstation */
/* (Build 62, the menu law) THE RAIL: every page one even row from the top of the panel to its foot (188 units ÷ 17 rows) */
const RAIL = {x: 12, w: 80, y: 26, h: 188}, railP = () => RAIL.h / MENU.length, menuY = i => RAIL.y + i * railP() + (railP() - 5) / 2, inRow = (i, y) => y >= RAIL.y + i * railP() && y < RAIL.y + (i + 1) * railP();
/* (Build 73) SAVE TEST is told on the bottom line of every page where X does it, right after A */
const hintOf = it => { const s = hintWords(it); if (!testX(it) || s.includes('X SAVE TEST')) return s; const q = s.split(' · '), i = q.findIndex(w => w.startsWith('A ')); q.splice(i < 0 ? 1 : i + 1, 0, 'X SAVE TEST'); return q.join(' · ') };
const hintWords = it => { const cs = ctlsOf(it), c = cs[S.ctl];
  /* (Build 66, Zac 12-18: "when you're on the initial menu screen where you're just selecting your category ... choose and open should be your only real two
     options on that screen") — Y still hears and mutes on the list, unspoken */
  if (S.mlv === 0 || !c) return cs.length && it.k !== 'ARCADE' ? '▲▼ CHOOSE · A OPEN' : it.k === 'ABOUT' ? '▲▼ CHOOSE' : '▲▼ CHOOSE · A PLAY';
  if (S.pickList) return S.pickList.bass ? '▲▼ BASS · ◀▶ JUMP · A ' + (blOn() ? 'KEEP' : 'SELECT') + ' · B BACK' : '▲▼ CHOOSE · A PICK · ◀▶ JUMP · B CLOSE';   // (Build 66) the whole list
  if (c.k === 'saves' && S.naming) return '▲▼ LETTER · ◀▶ MOVE · X DELETE · A DONE';
  /* (Build 62) the bottom line names the essential buttons only: Y HEAR, and BACK with no UNDO beside it — the same on every screen */
  const yP = ' · Y ' + (S.playing ? 'STOP' : 'PLAY');   // (Build 63) Y plays on PRESETS
  if (c.k === 'saves' && S.bank && S.recipe) return '▲▼ LINE · A OPEN' + yP + ' · B CLOSE';
  if (c.n === 'BANK' && it.k === 'SAVES' && !S.editing) return '◀▶ TO ' + (S.bank ? 'USER' : 'FACTORY') + ' · ▼ THE LIST';
  if (c.k === 'saves' && S.bank) return '▲▼ PRESET · Y ' + (lastRecipe === S.facSel && S.playing ? 'STOP' : 'HEAR') + (OWNER ? ' · ◀▶ RATE · ' : ' · ') + (S.hear && lastRecipe === S.facSel ? 'A KEEP' : facChanged() ? 'A SAVE' : 'A LOAD') + ' · X RECIPE';   // (Build 67 audit) Y and A say what they will do on THIS preset, and X is told (a sixth word does not fit: the bumpers still go to USER, as the header does)
  if (c.k === 'saves' && S.slotAsk === S.saveSel && nowS() < S.replaceUntil && saves[S.saveSel]) return '▲▼ SLOT · X DELETE · A RENAME';   // (Build 78) while X held asks
  if (c.k === 'saves') { const on = S.userLoaded === S.saveSel; return '▲▼ SLOT · A ' + (saves[S.saveSel] ? (S.hear && on ? 'KEEP' : 'LOAD') + ' · X SAVE · Y ' + (on && S.playing ? 'STOP' : 'HEAR') : 'SAVE' + yP) }   // (Build 78) Y HEAR and A KEEP on a kept slot, as on FACTORY
  /* (2.43) moving: the arrows go from box to box and change nothing · A grabs the box (orange) · then the arrows change it · A sets it · B puts it back */
  const hear = yHint(it);
  if (S.editing && c.panel) return '▲▼ LINE · ◀▶ CHANGE · A SET · B CANCEL';
  if (S.editing && c.k === 'cbars') return '◀▶ CHORD · ▲▼ BARS · A SET · B CANCEL';
  if (S.editing && it.k === 'ENGINE' && c.n === 'ENGINE') return '▲▼ ENGINE · A SOUNDS · B CANCEL' + hear;
  if (S.editing) { if (c.k === 'keys') return c.ehint || '◀▶ KEY · ▲▼ OCTAVE · A ON/OFF · Y HEAR · B DONE'; if (c.k === 'lab') return '▲▼ PATCH · ◀▶ RATE · X ' + (S.test ? 'END TEST' : 'TEST') + ' · A DONE'; if (c.k === 'rate') return '◀▶ RATE · A DONE'; if (c.rateOf) return '▲▼ SOUND · ◀▶ RATE · X ' + (S.test ? 'END TEST' : 'TEST') + ' · A DONE'; return '▲▼◀▶ CHANGE · A SET · B CANCEL' + hear }
  const mv = cs.length > 1 ? '▲▼◀▶ MOVE · ' : '';
  if (c.row && !S.editing && c.row.hint) return c.row.hint + (it.k === 'ENGINE' ? (S.playing ? '' : ' · Y HEAR') : c.k === 'cbars' || it.k === 'EFFECTS' ? ' · Y HEAR' : '');   // (Build 66) a row of pieces (Build 67 audit: asked first, so the chord cards' own line shows)
  if (c.k === 'act') return mv + 'A ' + c.n + hear + ' · B BACK';
  if (it.k === 'ENGINE' && (c.n === 'SOUND' || c.n === 'ENGINE')) { const y = S.playing ? '' : ' · Y HEAR', x = OWNER ? ' · X ' + (testX(it) ? 'SAVE TEST' : S.test ? 'TEST OFF' : 'TEST') : '';   // (Build 69) the ENGINE's words, as its buttons work: A LOAD, Y HEAR while stopped; the owner's ◀▶ RATE, X TEST (X SAVE when changed), A KEEP while TEST is on
    if (c.n === 'ENGINE') return '▲▼ ENGINE · A SOUNDS' + x + y;
    return OWNER ? '▲▼ ' + (S.test ? 'TEST' : 'SOUND') + ' · ◀▶ RATE · A ' + (S.test ? 'KEEP' : 'LOAD') + x + y : '▲▼ SOUND · A LOAD' + y }
  if (it.k === 'ENGINE') return mv + 'A EDIT · B BACK';
  if (it.k === 'DIRECTION' && !S.editing) return mv + (c.dead && c.dead() ? '' : 'A EDIT · ') + 'X LIST · B BACK';   // (Build 66) X opens the whole list
  if (bassBox(it) && ctlsOf(it)[S.ctl] && ctlsOf(it)[S.ctl].n === 'BASS SOUND') return 'A SOUND' + hear + ' · B BACK';   // (Build 80)
  if (bassBox(it)) return 'A EDIT · X SOUND' + hear + ' · B BACK';   // (Build 73)
  if (c.dead && c.dead()) return [mv.slice(0, -3), hear.slice(3), 'B BACK'].filter(Boolean).join(' · ');   // (Build 77) a box that cannot be turned here (SWING with nothing to swing) offers no A EDIT, as DIRECTION's line does
  return mv + 'A EDIT' + hear + ' · B BACK' };   // the same words on every page
/* RESET (Zac 12-15: "takes everything back to 0 baseline"): every effect and stick blend off, the drum knobs to 0, the drums OFF, complexity 1, the
   groove, direction, rate, gate and swing to default, every sound's dials home (5), RANGE to its default keyboards — and (Build 67 audit) METER, CHANCE, GHOSTS, DRIFT, VARIATION and LEVEL home, every sound's VOICE as designed. What you WROTE stays: the
   chords, the key, the tempo and the sound you are on. */
function resetAll() { artOpen = true; A.log('RESET'); testDrop(); S.resetFrom = resetAngles(); S.cx = 1; for (const r in AU.RACKS) AU.RACKS[r].fx.forEach(f => au.setWet(f.id, 0)); fxDefaults();
  S.dfx = [0, 0, 0, 0]; DRUM_KNOBS.forEach((n, i) => au.setDrumFx(i, 0)); S.drums = 0; S.drumLv = 1; S.drumMute = false; S.pattern = 0; S.user = false; S.ustep = null; S.ubase = 0; S.dir = 0; S.rate = 1; S.gate = 5; S.swing = 0;
  S.bass = 0; delete S.bassMem; /* (Build 77) Y on the BASS box brings DRONE again, not the mode from before the RESET */ S.bassSnd = 11; S.bmv = 2; S.bln = 0; S.bdry = true; S.pedal = 0; S.accLock = false; S.swLock = 0; S.swOld = false; S.chLock = false; S.gtLock = false; S.lnLock = false; /* (Build 77) a preset's hidden pedal lane and its older-accents lock go home too: the lane went on sounding at COMPLEXITY 4 to 6 */ S.poly = 0; S.chance = 0; S.ghost = 0; S.ghAmt = 10; S.ghRate = 1; S.ghost2 = 0; S.ghAmt2 = 10; S.ghRate2 = 1; S.dyn = 0; S.drift = 0; S.life = 0; S.chNew = true; S.var78 = 1; S.one78 = true; S.keys78 = true; S.kb78 = true; S.dial78sound = true; S.machSeed = 1; S.line = ''; S.take = 1; S.was = 0; S.wasD = 0; S.wasE = 0; S.wasW = 0; mst.key = ''; S.evo = 0; S.plen = 1; S.level = 0; au.setLevel(0);   // (Build 67 audit) METER, CHANCE, GHOSTS, DRIFT, VARIATION and LEVEL go home too: RESET is everything back to the baseline
  S.lvl78 = [0, 0];   // (Build 78) and the hidden level: the new scale
  S.shape = [0, 1, 2].map(() => NSOUND.map(() => [5, 5, 5, 5])); loadRange(); S.rackSel = {a: 0, b: 0, x: 0, y: 0}; S.mono = monoDefaults();
  S.resetFlash = nowS(); glitch(.35); saveSettings() }
function setBpm(b) { S.bpm = Math.max(40, Math.min(240, Math.round(b))); au.setTempo(S.bpm); A.log('tempo', S.bpm) }
let taps = [];
function tapTempo() { const t = nowS(); taps = taps.filter(x => t - x < 2.5); taps.push(t); S.tapFlash = t;
  if (taps.length >= 2) { const iv = []; for (let i = 1; i < taps.length; i++) iv.push(taps[i] - taps[i - 1]); setBpm(60 / (iv.reduce((a, b) => a + b, 0) / iv.length)) } }
/* START opens the menu; the music keeps playing underneath. */
function resume() { S.screen = 'play'; S.editing = false; S.editOld = null }
function pause() { autoHoldEnd(); punchesOff(); S.screen = 'menu'; S.mlv = 0; S.editing = false; S.editOld = null }
function quit() { play(false); punchesOff(); S.screen = 'boot'; atTitle(); S.menuIdx = MENU.findIndex(m => m.k === 'ENGINE'); saveSettings();
  try { if (window.ArpNative) window.ArpNative.quit() } catch (e) {} }   // in the Android app, QUIT closes it

function press(k, rep) { inN++;   // (Build 71) a press is answered on the very next frame (see drawFrame's rest)
  if (!rep && au.ac && au.ac.state !== 'running') { try { const p = au.ac.resume(); if (p && p.catch) p.catch(() => {}) } catch (e) {} }   // (Build 67 audit) a sound clock that cannot wake (closed) says so in a promise: it is answered, never left unhandled
  const s = S.screen;
  if (k === 'home' && !rep && s !== 'boot') { if (s === 'play') roll(); return }   // the middle button = THE RANDOMIZER (Zac 12-15)
  if (s === 'boot') { if (rep) return; const ph = S.boot.phase;
    if (ph === 'wait') startIntro();
    else if (ph === 'intro' || ph === 'loading') return;   // the launch always plays whole (Zac 12-16: no skipping the animation and its sound)
    else if (k === 'a' || k === 'start' || k === 'home') enterPlay();
    return }
  if (s === 'arcade') { arcPress(k, rep); return }   // (Build 66) every button belongs to the game: START quits, SELECT is SETTINGS
  if (s === 'play') {
    if (PUNCHKEYS.includes(k)) { if (!rep) punchOn(k); return }   // (Build 70) A B X Y and the d-pad punch in; the direction and the groove are the menu's
    const sh = SHOULDERS[k]; if (sh) { if (!rep) { if (sh[0] === 'cx' && brPair(k)) return; if (sh[0] === 'cx') S.cx = Math.max(1, Math.min(8, S.cx + sh[1])); else if (notesOn() || notesRest()) { if (!S.playing) preview() } else { chordStep(sh[1]); autoHold(k) } } return }   // (the corner shows the complexity, the bottom left the chord: no pop-up)   // (Build 78) while the arp plays your NOTES there is no chord to step: the chords under them and AUTO stay as they are (they moved unseen, and a hold turned AUTO on); stopped, the press still sounds your NOTES
    if (k === 'select') play(!S.playing);
    else if (k === 'start') pause();
    return;
  }
  if (s === 'menu') {
    if (S.naming) { nameKey(k, rep); return }
    if (S.pickList) { plKey(k === 'esc' ? 'b' : k, rep); return }   // (Build 66) THE WHOLE LIST: every button belongs to it
    if (S.recipe) { recipeKey(k === 'esc' ? 'b' : k, rep); return }   // (Build 67 audit) Esc closes the whole list and the recipe, as B does   // (Build 60) OPEN RECIPE: ▲▼ a line · A opens its page · B or Y closes   // naming a save: every button belongs to the name
    if ((k === 'b' || k === 'esc') && !rep && testAsk()) { testNo(); return }   // (Build 73) asked whether to save the TEST: B says no, and stays on the page
    if (testAsk() && k !== 'x' && !rep) { S.tsUntil = 0; S.toastUntil = 0 }   // any other button takes the question away; the offer stays
    if (k === 'esc') { if (rep) return; menuBack(); return }   // Esc on a keyboard: straight out to the list, then back to playing
    const it = MENU[S.menuIdx], cs = ctlsOf(it), c = cs[S.ctl], arrow = k === 'up' || k === 'down' || k === 'left' || k === 'right', d = k === 'right' || k === 'down' ? 1 : -1;
    if (k === 'select' && !rep) play(!S.playing);
    else if (['l', 'r', 'l2', 'r2'].includes(k) && S.mlv === 1 && it.k === 'LAB') { if (!rep) labShoulder(k) }   // the LAB page: the shoulders test the patch
    else if (['l', 'r', 'l2', 'r2'].includes(k)) { if (!rep && !S.naming) menuBumper(k, it) }   // (Build 66) in the menu the four bumpers pick on the page — never the chord or the groove
    else if (k === 'start' && !rep) resume()   // (Build 67 audit) START closes the menu on every row: ARCADE starts with A alone
    else if (k === 'b' && !rep) { if (S.editing && c) editEnd(c, c.k !== 'keys'); else menuBack() }   // editing: B puts the box back as it was (the keyboard: B is done)
    /* THE MENU, TWO LEVELS, ONE MEANING PER BUTTON (2.36, Zac 12-15: "no switching meanings mid menu"). On the list and on every page alike:
       ▲▼ = move between things (rows, or the controls on a page) · ◀▶ = change the thing you are on, at once (you hear it) · A = the page's
       action (TAP, EXPORT, LOAD / SAVE, EDIT, RESET, QUIT) or, on a sound, hear it · Y = hear it · B = back. Nothing opens, nothing needs a second
       press to be set, and nothing jumps you to another control.
       ONLY A OPENS A PAGE (2.38.1, Zac 12-16: "you should have to press A to open the SUBMENU"): on the list ◀▶ do nothing — they change
       things, and the list has nothing to change. */
    else if (S.mlv === 0) {   // the list
      if (k === 'up' || k === 'down') { if (!rep) S.menuIdx = (S.menuIdx + d + MENU.length) % MENU.length; else S.menuIdx = clamp(S.menuIdx + d, 0, MENU.length - 1) }   // (Build 66) held, it steps on and stops at the ends
      else if (k === 'right' && !rep) { if (ctlsOf(MENU[S.menuIdx]).length && MENU[S.menuIdx].k !== 'ARCADE') enterPage() }   // (Build 66, Zac 12-18: "If I hover over Engine and I press right, that should take me to base") ▶ opens the page (A still does)
      else if (k === 'a' && !rep) enterPage();
      else if (k === 'y' && !rep) { const ik = MENU[S.menuIdx].k; if (ik === 'DRUMS') drumMute(); else if (Y_HEAR.includes(ik)) previewHold() } }   // (Build 63) Y on the list too
    else if (c && c.k === 'saves') {   // SAVES: the slots are the rows
      if ((k === 'left' || k === 'right') && !rep) { if (S.bank && OWNER) rateBy('fac', facNow(), k === 'right' ? 1 : -1); else { S.bank = 1 - S.bank; S.replaceUntil = 0 } }   // ◀▶ on FACTORY: its rating (Build 65; Build 69: the owner's only, else over to USER) · on USER: over to FACTORY
      else if (k === 'up' && !rep && !S.recipe && (S.bank ? S.facSel : S.saveSel) === 0) S.ctl = cs.findIndex(q => q.n === 'BANK')   // (Build 66, Zac 12-18: "I can't go up and switch it to user") ▲ from the first row goes UP to FACTORY | USER
      else if (k === 'up' || k === 'down') c.step(d, rep); else if (k === 'a' && !rep) saveAct('a'); else if ((k === 'y' || k === 'x') && !rep) saveAct(k) }
    else if (c && c.n === 'BANK' && it.k === 'SAVES' && !S.editing && (k === 'left' || k === 'right' || k === 'down')) {   // (Build 66) the FACTORY | USER header: ◀▶ switch at once, ▼ back down to the list
      if (k === 'down') S.ctl = cs.findIndex(q => q.k === 'saves'); else if (!rep) { S.bank = 1 - S.bank; S.replaceUntil = 0 } }
    else if (k === 'x' && !rep && it.k === 'DIRECTION' && S.mlv === 1 && !S.editing) plOpen()   // (Build 66) X: the whole list
    else if (k === 'x' && !rep && bassBox(it)) { if (S.editing && c) editEnd(c, false); blOpen() }   // (Build 73) X on the BASS box: which of the 33 plays it
    else if (k === 'x' && !rep && testX(it)) testAskSave()   // (Build 69) your changes become the playing TEST, which plays on   // (Build 73) from any page
    else if (k === 'x' && !rep && it.k === 'CHORDS' && S.mlv === 1 && !S.editing && c && c.n === 'EDIT' && S.slots.length > 1) cbGrab(S.cfocus == null ? S.slot : S.cfocus)   // (Build 74, Zac 12-23: "you click the chord and then you click the number")
    else if (k === 'x' && !rep && OWNER && (it.k === 'ENGINE' || it.k === 'LAB') && S.mlv === 1) { if (S.test) testOff(); else testOn(); if (S.editing && c) editStart(c) /* (Build 67 audit) a box held meanwhile starts over from here: B never puts your chords under a TEST */ }   // (Build 66) X: TEST, and back — rating as you go
    else if (c) {   // a page
      /* MOVE, THEN EDIT (2.43, Zac 12-16: "you can press up/down/left/right everywhere within a submenu with no changes. then you press A and the box
         HIGHLIGHTS ORANGE - now you can change parameters. LOCK the change in and return to navigation with A"). Moving: every arrow goes to the
         nearest box that way, as the page is drawn, and changes nothing. A grabs the box you are on (a button just fires); then all four arrows
         change it (▲ / ▶ up, ▼ / ◀ down); A sets it and you are moving again; B puts it back as it was. A list (ENGINE's sounds) moves through its
         rows and columns; the NOTES keyboard: ◀▶ a key, ▲▼ an octave, A lights or darkens it, B is done. */
      const dir = k === 'up' || k === 'down' || k === 'left' || k === 'right', dd = k === 'up' || k === 'right' ? 1 : -1;
      if (!S.editing) {
        if (dir && OWNER && it.k === 'ENGINE' && c.n === 'SOUND' && (k === 'left' || k === 'right')) { if (!rep) rateBy(...rateTgt(), k === 'right' ? 1 : -1) }   // (Build 69) the owner's: ◀▶ on a sound rates it, or its TEST while TEST is on
        else if (dir) navMove(cs, c, k, rep)   // (Build 66) RELATIVE POSITIONS
        else if (k === 'a' && !rep) { if (it.k === 'ENGINE' && c.n === 'SOUND') engineA(); else if (it.k === 'ENGINE' && c.n === 'ENGINE') toSounds(cs, false); /* (Build 80) one A, not two */ else if (c.k === 'act') c.act(); else if (c.dead && c.dead()) toast(c.dead()); else { if (c.k === 'cbars') S.cbSel = Math.max(0, Math.min(S.slot, S.slots.length - 1)); editStart(c) } }
        else if (k === 'y' && !rep) yPage(it) }
      else {
        if (it.k === 'ENGINE' && c.n === 'ENGINE' && (k === 'a' || k === 'left' || k === 'right')) { if (!rep && k !== 'left') { editEnd(c, false); toSounds(cs, k === 'right') } }   // (Build 73, Zac 12-22: "I go to beds. I press A. From there, up or down should immediately allow me to select the synthesizer") the engine is picked with ▲▼; A or ▶ keeps it and goes over to its sounds
        else if (bassBox(it) && (k === 'left' || k === 'right')) { if (!rep) { editEnd(c, false); if (k === 'right' || S.ctl > 3) navMove(ctlsOf(it), c, k, rep) } }   // (Build 80) BASS, MOVES and LINE are turned with ▲▼; ◀▶ keep what is there and go along the row, as ▶ does from the ENGINE
        else if (c.turn && dir) c.turn(dd, !!rep)
        else if (c.panel && dir) c.panel(k, !!rep)   // (Build 81) GHOSTS: ▲▼ the line, ◀▶ its value
        else if (c.k === 'lab' && dir) { if (k === 'up' || k === 'down') labPick(S.labSel[S.labEng] + (k === 'down' ? 1 : -1)); else if (!rep) labRateBy(k === 'right' ? 1 : -1) }   // LAB: ▲▼ the patches (each plays), ◀▶ its rating
        else if (c.k === 'rate' && dir) { if (!rep) (c.by || labRateBy)(k === 'right' || k === 'up' ? 1 : -1) }
        else if (c.rateOf && (k === 'left' || k === 'right')) { if (!rep) { const [kind, key] = c.rateOf(); rateBy(kind, key, k === 'right' ? 1 : -1) } }   // (Build 65) a list of sounds: ▲▼ the sound (you hear it), ◀▶ its rating — as in the LAB
        else if (c.k === 'cbars' && dir) { if (!rep) cbarsKey(k) }
        else if (c.grid && dir) { if (!rep || k === 'up' || k === 'down') gridMove(c, k) }   // (Build 66) holding ▲▼ steps on
        else if (dir && c.k === 'pick' && (!rep || c.count() > 4)) { let q = c.get() + dd; if (rep && c.skip) while (q >= 0 && q < c.count() && c.skip(q)) q += dd; /* (Build 77) the end of what is offered: with its first values passed over (EXPORT BARS, BASS MOVES) a held arrow went round after all */ if (!rep || q >= 0 && q < c.count()) applyStep(c, dd) }   // (Build 72) held, a choice stops at the end of its list, as the menu does: it never goes round and round
        else if (dir && c.k === 'value' && (!rep || c.repeat)) c.step(dd, !!rep)
        else if (dir && c.k === 'keys') c.step(k === 'up' || k === 'down' ? 12 * dd : dd)
        else if (k === 'a' && !rep) { if (c.k === 'keys') c.toggle(c.cur ? c.cur() : S.ncur); else editEnd(c, false) }
        else if (k === 'y' && !rep) { if (bassBox(it)) editEnd(c, false); /* (Build 77) Y on the BASS row ends the grab first, as X does there: with the bass off the MOVES / LINE box is gone, and the grab stayed on with nothing for B to put back */ yPage(it) } } }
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
  S.slots[S.slot] = notes; S.orders[S.slot] = []; S.cursor = notes[0]; libPreview();
}
/* (Build 67 audit) the library's chord is heard as it is chosen — at most every .12 s while ▲▼ is held (the last one always plays), as the NOTES
   picker does: a held arrow never piles up chords */
let libT = 0, libPend = 0;
function libPreview() { const now = nowS(); if (now - libT < .12) { if (!libPend) libPend = setTimeout(() => { libPend = 0; libPreview() }, (.12 - (now - libT)) * 1000 + 5); return } libT = now; preview() }
function release(k) { inN++; if (k === autoK) autoHoldEnd();
  if (S.screen === 'arcade') { if (k === 'y') previewLetGo(); return }
  if (k === 'y') { previewLetGo(); if (S.screen === 'chords' && S.yDeleted === false && S.slots.length < 8) { cbFill(); S.slots.splice(S.slot + 1, 0, S.slots[S.slot].slice()); S.orders.splice(S.slot + 1, 0, S.orders[S.slot].slice()); S.cbars.splice(S.slot + 1, 0, S.cbars[S.slot]); S.slot++ }
    S.yDeleted = true }   // every release of Y closes the question, on any screen
  if (PUNCHKEYS.includes(k)) punchOff(k);   // (Build 69) a punch lets go with its button, on any screen
}
/* THE PUNCH-IN EFFECTS (Build 69; Build 70: eight): on the play screen A OCTAVE JUMP · B ECHO THROW · X REPEAT · Y FILTER · ▲ FREEZE (Build 71: was FLANGER JET) · ▼ TAPE STOP · ◀ GATE · ▶ WASH hit while held and let go on the grid (a tap = one beat) */
const pkOf = k => S.punchF[k] || S.punchMap[k];   // (Build 69) the punch this button plays (the one it began, while it is held)
/* (Build 70) a saved map made whole: each button keeps its punch if it is still one (SWEEP is FILTER now, and FLANGER JET's button gets FREEZE), or gets its own · (Build 76) the same one may be on two */
function pkMapOf(o) { const m = {}, four = !('up' in o);   // a map of four is from Build 69: its CRUSH was replaced by OCTAVE JUMP in Build 70, and stays so
  for (const k of PUNCHKEYS) { const f = o[k] === 'sweep' ? 'filter' : o[k] === 'jet' ? 'freeze' : four && o[k] === 'crush' ? '' : o[k]; m[k] = PK_FLAV.includes(f) ? f : PK_DEF[k] } return m }
const pkTwin = (k, f) => PUNCHKEYS.some(q => q !== k && S.punch[q] && pkOf(q) === f);   // (Build 76) another button holding the same punch: the two are one, from the first pressed to the last let go
function punchOn(k) { const f = S.punchMap[k]; S.punch[k] = true; S.punchF[k] = f; S.held = k; S.pressT = nowS(); pkLatch[k] = stickNow.map(a => Math.hypot(a[0], a[1]) > DEAD); if (pkTwin(k, f)) return; if (f === 'octave') octOn(); else au.punchOn(f) }   // (Build 70) a stick already leaning waits until it is let go to the middle
function punchOff(k) { if (!S.punch[k]) return; S.punch[k] = false; const f = pkOf(k); if (!pkTwin(k, f)) { pkTail[f] = k; if (f === 'octave') octOff(); else au.punchOff(f) } delete S.punchF[k]; if (S.held === k) S.held = PUNCHKEYS.find(q => S.punch[q]) || null }   // (Build 69) another still held takes over the sticks
const pkLive = f => au.punchLive(f);   // (Build 70) held, or still sounding its let-go (OCTAVE JUMP keeps its own times there too)
/* (Build 77) the punch list shows the BUTTON held, not every button that carries the punch ("if B is being held down, show a B"): a button is shown while it is down, and the one that let a punch go keeps its place while the let-go still sounds, unless another button holds that punch now */
const pkTail = {}, pkShown = k => !!S.punch[k] || (pkTail[pkOf(k)] === k && pkLive(pkOf(k)) && !PUNCHKEYS.some(q => S.punch[q] && pkOf(q) === pkOf(k)));
/* (Build 70) OCTAVE JUMP: while it is held the arp's notes leap an octave, from the first step not yet heard to the step it lets go on. The notes after it
   are the same notes as ever. (Build 71) The stick is a pad: y the leap, on a ladder (up two octaves, the middle one, down every other note, further down an
   octave below) · x the leaping notes' tone, gliding (left darker, right brighter), for every note handed over from then on */
const OCT_MAP = [[24], [12], [0, 12], [-12]];
let octP = null;
function octOn() { const t = au.now(), from = t + .03; octP = {held: true, t0: t, to: Infinity, x: 0, segs: [{from, ri: AU.OCT_EDGES.length >> 1}]}; au.pkS.octave = {t0: t, held: true, end: Infinity}; replanFrom(from) }
function octOff() { if (!octP || !octP.held) return; octP.held = false; const t = au.now(); octP.to = au.pkEnd(octP.t0, t); au.pkS.octave = {t0: octP.t0, held: false, end: octP.to}; replanFrom(octP.to) }
function octShape(x, y) { if (!octP || !octP.held) return; octP.x = Number.isFinite(x) ? Math.max(-1, Math.min(1, x)) : 0; const sg = octP.segs[octP.segs.length - 1], ri = AU.pkRung(Number.isFinite(y) ? y : 0, AU.OCT_EDGES, sg.ri); if (sg.ri === ri) return; const from = au.now() + .03; octP.segs = octP.segs.filter(q => q.from < from - 1e-4); octP.segs.push({from, ri}); replanFrom(from) }
function octAt(t, n, m) { if (!octP || t < octP.segs[0].from - 1e-4 || t >= octP.to - 1e-4) return 0; let sg = octP.segs[0]; for (const q of octP.segs) if (q.from <= t + 1e-4) sg = q;
  const L = OCT_MAP[sg.ri] || OCT_MAP[1]; let d = L[((n % L.length) + L.length) % L.length]; while (m + d > 108 && d > -12) d -= 12; while (m + d < 24) d += 12; return d }   // (kept where the engines sound: a leap past the top comes down an octave)
const octOpt = (t, o) => { if (!octP || !octP.held || !octP.x || t < octP.segs[0].from - 1e-4 || t >= octP.to - 1e-4) return o; const sh = (o.shape || []).slice(); sh[0] = Math.max(0, Math.min(10, (Number.isFinite(sh[0]) ? sh[0] : 5) + 4 * octP.x)); return Object.assign({}, o, {shape: sh}) };   // (Build 71) its x: the leaping notes' TONE, four steps either way
/* (Build 70) the steps handed over to start at `from` or later are taken back and played again (the notes already sounding ring on) — as a new sound does, without cutting it */
function replanFrom(from) { if (!au.ready() || !S.playing) return; const i = stepLog.findIndex(e => e.t >= from - 1e-4 && e.nt !== undefined); if (i < 0) return; const e = stepLog[i]; au.dropFrom(e.t - 1e-4);
  stepBack(i); if (autoRun()) S.slot = clamp(e.slot, 0, S.slots.length - 1);
  for (let k = events.length - 1; k >= 0; k--) if (events[k].t >= e.t - 1e-4) events.splice(k, 1);
  for (let k = barTimes.length - 1; k >= 0; k--) if (barTimes[k] >= e.t - 1e-4) barTimes.splice(k, 1);
  queueMicrotask(() => { try { if (S.playing) schedule() } catch (x) {} }) }
function punchesOff() { for (const k of PUNCHKEYS) punchOff(k); S.held = null }

/* inputs: keyboard (desktop testing), gamepad (Nova / controllers), the drawn buttons, and touch */
/* THE KEYBOARD (Build 79, Zac 12-26: "all of the expressive clicks are that top row of a keyboard"): 1 2 3 4 = the d-pad, left up down right · 5 6 7 8 = Y X B A ·
   9 0 - = are LT LB RB RT · ESC = SELECT, S = START (swapped the same evening, Zac: "escape to start and stop the music, and I want S to be our start menu") · R = the randomizer. The mouse is free for the joystick while a number is held. (Arrows, Enter, Space and Backspace stay as they were; the old
   letters Q W E Z X D H are gone.) By the key's PLACE first (e.code), so the row is the same row on a German or French keyboard; what it types is the fallback */
const KEYS = {ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', 1: 'left', 2: 'up', 3: 'down', 4: 'right', 5: 'y', 6: 'x', 7: 'b', 8: 'a', 9: 'l2', 0: 'l', '-': 'r', '=': 'r2', s: 'start', r: 'home', ' ': 'select', Enter: 'start', Escape: 'select'};
const CODES = {ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Digit1: 'left', Digit2: 'up', Digit3: 'down', Digit4: 'right', Digit5: 'y', Digit6: 'x', Digit7: 'b', Digit8: 'a', Digit9: 'l2', Digit0: 'l', Minus: 'r', Equal: 'r2', KeyS: 'start', KeyR: 'home', Space: 'select', Enter: 'start', NumpadEnter: 'start', Escape: 'select'};
/* WHICH NAMES THE BUTTONS WEAR (Build 79): on a computer the keys that play them, everywhere else and as soon as a controller is used the letters */
const KEYCAP = {A: '8', B: '7', X: '6', Y: '5', LT: '9', LB: '0', RB: '-', RT: '=', START: 'S', SELECT: 'ESC'}; let keysOn = false;
const deskHere = () => { const b = document.body.classList; try { return !b.contains('inapp') && !b.contains('phone') && matchMedia('(any-hover:hover) and (any-pointer:fine)').matches } catch (e) { return false } };
function keyNames(on) { on = !!on && deskHere(); if (on === keysOn) return; keysOn = on; document.body.classList.toggle('keysOn', on); document.querySelectorAll('.lbl').forEach(l => { const t = l.dataset.t = l.dataset.t || l.textContent; l.textContent = on ? KEYCAP[t] || t : t }) }
const wordsOf = t => keysOn ? t.replace(/ABXY/, '5 - 8').replace(/\b(LT|RT|LB|RB|START|SELECT)\b/g, m => KEYCAP[m]) : t;   // the same in a written line
const capOf = k => keysOn && KEYCAP[k] || k; A.keyNames = keyNames;
/* THE JOYSTICK ON THE DRAWN HANDHELD (Build 79): held with the mouse or a finger and moved; let go, it springs back. No key moves it. It is read as the one stick of a small handheld is */
let mstick = null, mstWas = false;
function stickUp() { if (!mstick) return; mstick = null; for (const st of document.querySelectorAll('#stick, #stick2')) { st.classList.remove('held') } stickCap(0, 0) }
/* (Build 79) where the drawn joystick stands, minus one to one each way (index.html draws it): dip = its click */
function stickCap(x, y, dip) { for (const st of document.querySelectorAll('#stick, #stick2')) { const c = st.style; c.setProperty('--sx', x.toFixed(3)); c.setProperty('--sy', y.toFixed(3)); c.setProperty('--far', Math.hypot(x, y).toFixed(3)); c.setProperty('--dip', dip ? .93 : 1) } }
const keyHeld = new Map();   // the button each physical key pressed, so its release lets go of that same button even if the screen changed in between
const down = new Map(), padPrev = {};
const nativePad = {connected: false, id: 'native', index: 0, mapping: 'standard', buttons: Array.from({length: 17}, () => ({pressed: false, value: 0})), axes: [0, 0, 0, 0]};
/* let go of everything: the window lost focus, the page was hidden, or the controller vanished (a key-up that never arrives must not leave a rack open or an arrow repeating) */
function releaseAll() { autoHoldEnd(); stickUp(); S.yDeleted = true; for (const f of [...fingers.values()]) f.up(); if (S.swirlXY) swirlStick(0, 0);
  for (const k of [...down.keys()]) { down.delete(k); release(k) } for (const k in padPrev) padPrev[k] = false; keyHeld.clear();
  nativePad.buttons.forEach(b => { b.pressed = false; b.value = 0; b.pending = false }); nativePad.axes = [0, 0, 0, 0]; padKey = null;   // (padKey: a controller button still physically down is treated as 'held at connect', not pressed again)
  punchesOff() }
addEventListener('blur', releaseAll);
/* (Build 65, Zac 12-18: "when I just swipe up to close out of the app, there's still a quick buzz, a quick note") on a phone the page first hears it is
   leaving when it loses focus — the swipe up has only just begun — long before it is told it is hidden: silent at once (4 ms), back when it returns */
addEventListener('blur', () => { const b = document.body.classList; if (b.contains('phone') || b.contains('appmode')) au.hush(true, true) });
addEventListener('focus', unhush);
/* in the menus a keyboard works like a keyboard (Zac 12-15: "clicking through everything on a mouse and keyboard feels kinda unusable"): Enter = A (open,
   set), Esc or Backspace = B (back; from the menu list, back to playing). On the play screen Enter and Esc still open the menu. */
function keyFor(e) { const c = e.code || '', k = e.key || ''; if (S.screen === 'menu' || S.screen === 'chords' || S.screen === 'lib') { if (k === 'Enter' || c === 'NumpadEnter') return 'a'; if (k === 'Backspace') return 'b' }
  return CODES[c] || (/^Key[A-Z]$/.test(c) ? undefined : KEYS[k] || KEYS[k.length === 1 ? k.toLowerCase() : '']) }   // (Build 67 audit) a letter key answers by its PLACE alone: on a keyboard laid out another way no stray key becomes a button (the letter still serves a key that names no place)
/* COMPUTER SHORTCUTS (Zac 12-15), beside the handheld's buttons: Tab next engine · [ ] tempo (Shift: by 5) · T tap tempo · M menu. (Naming a save, or the CONTROLS sheet being open, takes the keys first.)
   (Build 79) the numbers and - = are the buttons now: the tempo moved to [ ], the complexity is on LB RB as on the handheld */
addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey || e.repeat && !['BracketLeft', 'BracketRight'].includes(e.code) || S.naming || S.screen === 'boot' || S.screen === 'arcade') return;   // (Build 67 audit) inside ARCADE no shortcut touches the tempo or the music
  const play = S.screen === 'play', k = e.key, c = e.code || ''; let did = true;
  if (k === 'Tab') { if (play) nextEngine() }
  else if (c === 'BracketLeft' || c === 'BracketRight') { setBpm(S.bpm + (c === 'BracketLeft' ? -1 : 1) * (e.shiftKey ? 5 : 1)) }
  else if (c === 'KeyT' || k === 't' || k === 'T') { tapTempo() }
  else if ((c === 'KeyM' || k === 'm' || k === 'M') && !e.repeat) { if (play) pause(); else if (S.screen === 'menu') resume() }
  else did = false;
  if (did) { e.preventDefault(); e.stopImmediatePropagation() } });
addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return; const k = keyFor(e);
  if (!k) { if (S.screen === 'boot' && S.boot.phase === 'wait' && !e.repeat && !/^(Shift|Control|Alt|Meta|CapsLock|Tab|F\d*|f)$/.test(e.key || '')) { au.unlock(); startIntro() } return }   // (Build 77) PRESS ANY BUTTON: every key of a keyboard starts the launch, as the SOUND button does (only the seventeen keys that are buttons did; F keeps its own job, the view)
  e.preventDefault(); keyNames(true);
  if (e.repeat) return;   // (Build 62) a held key is one press — the game repeats held arrows itself; a held Esc no longer reopens the menu
  au.unlock(); keyHeld.set(e.code || e.key, k);
  if (down.has(k)) return; down.set(k, {t: nowS(), last: nowS(), scr: S.screen}); padAge = evAge(e); press(k); padAge = 0 });
addEventListener('keyup', e => { const id = e.code || e.key, k = keyHeld.has(id) ? keyHeld.get(id) : keyFor(e); keyHeld.delete(id); if (!k) return; down.delete(k); release(k) });   // (Build 62) let go of the button this key pressed
/* (Build 65, Zac 12-18: "when I hold certain buttons ... it zooms in on them on my phone ... I don't want it to zoom ever") a finger on a button
   belongs to the game alone: the phone gets no long-press magnifier, no callout and no double-tap zoom from it (the presses themselves are pointer
   events, which this never stops) — and on a phone a pinch never zooms the page. (The glass keeps its ordinary tap: it has nothing to magnify, it
   cannot zoom (touch-action), and its first tap is the one whose click may be what lets a phone's sound start.) */
/* (Build 72, Zac 12-21, on his phone: "I just clicked pattern and then ... it started blasting through every single option super fast") a drawn arrow repeats
   while it is held, and only its own button heard the finger lift: when the phone never told it, the arrow stayed held for good. Now the whole page
   listens for that finger, and every touch that starts or ends says which fingers are really on the glass: a button without one is let go at once. */
const fingers = new Map();   // the drawn buttons held now → their finger
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) addEventListener(ev, e => { for (const f of [...fingers.values()]) if (f.id === e.pointerId) f.up() }, true);
for (const ev of ['touchstart', 'touchend', 'touchcancel']) addEventListener(ev, e => { const on = [...e.touches].map(t => t.target); for (const [b, f] of [...fingers]) if (f.touch && !on.some(t => b.contains(t))) f.up() }, {capture: true, passive: true});
const gameTouch = el => el.addEventListener('touchstart', e => { if (e.cancelable) e.preventDefault() }, {passive: false});
for (const ev of ['gesturestart', 'gesturechange']) document.addEventListener(ev, e => { const b = document.body.classList; if (b.contains('phone') || b.contains('appmode')) e.preventDefault() }, {passive: false});
document.querySelectorAll('[data-k]').forEach(b => { gameTouch(b);
  const k = b.dataset.k;
  b.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button !== 0) return; e.preventDefault(); try { b.setPointerCapture(e.pointerId) } catch (x) {} au.unlock();   // (Build 62) right and middle clicks press nothing
    b.classList.add('down'); fingers.set(b, {id: e.pointerId, touch: e.pointerType === 'touch', up}); down.set(k, {t: nowS(), last: nowS(), scr: S.screen}); padAge = evAge(e); press(k); padAge = 0 });   // (Build 69) a mouse holds a punch as a finger does: down = on, up = off
  const up = () => { fingers.delete(b); b.classList.remove('down'); if (!down.has(k)) return; down.delete(k); release(k) };
  b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
});
for (const st of document.querySelectorAll('#stick, #stick2')) { { gameTouch(st); let id = null, x0 = 0, y0 = 0, R = 1;
  st.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button !== 0) return; e.preventDefault(); try { st.setPointerCapture(e.pointerId) } catch (x) {} au.unlock(); const b = st.getBoundingClientRect(); id = e.pointerId; x0 = e.clientX; y0 = e.clientY; R = Math.max(14, b.width * (st.id === 'stick' ? .2664 : .288));   /* the cap's own way to the end: it stays under the thumb */ mstick = [0, 0]; st.classList.add('held') });
  st.addEventListener('pointermove', e => { if (e.pointerId !== id || !mstick) return; let x = (e.clientX - x0) / R, y = (e.clientY - y0) / R; { const b = document.body.classList; if (b.contains('turn')) [x, y] = b.contains('turnU') ? [-x, -y] : b.contains('turnR') ? [y, -x] : [-y, x] }   /* the page turned with the phone: up stays up for the player */ const h = Math.hypot(x, y); if (h > 1) { x /= h; y /= h } mstick = [x, y]; stickCap(x, y) });
  const end = e => { if (e.pointerId === id) { id = null; stickUp() } }; for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) st.addEventListener(ev, end) } }
addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') keyNames(true); else if (e.pointerType === 'touch') keyNames(false) }, true); keyNames(true);   // (a finger: the letters; the mouse or a key: the keys)
const hear = document.getElementById('hear');
if (hear) hear.addEventListener('click', () => { au.unlock(); hear.classList.add('on'); hear.querySelector('span').textContent = 'Sound on';
  if (S.screen === 'boot') { if (S.boot.phase === 'wait') startIntro() } else if (!S.playing) play(true) });
/* THE MOUSE (and a finger on the glass): everything on the screen that looks like it can be clicked, can be (Zac 12-15).
   title: click starts · playing: click = play / stop · the A B X Y lights: that rack on EFFECTS
   menu: click a row to go to it (again = A); on the page, the left third is ◀, the right third ▶, the middle A; a SAVES row picks that slot
   library: click a root, a family or a chord (a chosen chord again = use it) · chord editor: click the keys */
const tapKey = k => { press(k); release(k) }, screenPoint = e => { const r = hiCv.getBoundingClientRect(), b = document.body.classList;
  if (b.contains('turnL')) return [(r.bottom - e.clientY) / r.height * W, (e.clientX - r.left) / r.width * H];   // (Build 65) the handheld turned a quarter left on the page: the glass's x runs up, its y to the right
  if (b.contains('turnR')) return [(e.clientY - r.top) / r.height * W, (r.right - e.clientX) / r.width * H];
  if (b.contains('turnU')) return [(r.right - e.clientX) / r.width * W, (r.bottom - e.clientY) / r.height * H];   // turned a half
  return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H] };
/* a click or tap on the BPM opens the TEMPO page (Zac 12-15: "if I click on the BPM ... it should just open the TEMPO") */
function openTempo(k) { if (S.screen === 'play') tapKey('start'); if (S.screen !== 'menu') return; if (S.naming) nameDone(true); /* (Build 67 audit) a name being typed is kept, not left behind unseen */ S.menuIdx = MENU.findIndex(m => m.k === (k || 'TEMPO')); S.mlv = 0; enterPage() }
function screenClick(e) { const [x, y] = screenPoint(e), s = S.screen, now = nowS();
  if (s === 'boot') return tapKey('a');
  if (s === 'arcade') { padAge = evAge(e); arTap(x, y); padAge = 0; return }
  if (s !== 'play' && hintTap(x, y)) return;
  if (s === 'chords') { if (y < 22 && x >= 74) { const i = Math.floor((x - 74) / 24);   // the numbered tabs: that chord · the + after them: one more (a copy of this one, as Y gives)
      if (i < S.slots.length) { if (i !== S.slot) { S.slot = i; S.cursor = S.slots[i][0]; preview() } } else if (i === S.slots.length && S.slots.length < 8) { press('y'); release('y') } return }
    return pianoClick(e) }
  if (s === 'play') {
    if (y < 20 || (y < LIVE[1] + LIVE[3] && x > LIVE[0] && x < LIVE[0] + LIVE[2])) { if (x < 112) return nextEngine(); if (x > 232 || (x > LIVE[0] + LIVE[2] + 4 && y < 13 && S.presetName)) /* (Build 77) the whole wave box, down to its bottom edge (below y 20 it started and stopped the music), and the whole of a long name (22 letters begin at x 192) */ return openTempo(y < 13 && S.presetName ? 'SAVES' : 'TEMPO'); /* (Build 67 audit) the preset's name opens PRESETS, the tempo under it TEMPO */ if (x > LIVE[0] - 4 && x < LIVE[0] + LIVE[2] + 4) openTempo('SOUND'); return }   // top bar: the engine's name = next engine · the wave = SOUND (Build 76) · the tempo = the menu
    if (y > 208) { if (x < 110) { if (notesOn() || notesRest()) { if (!S.playing) preview(); return } /* (Build 78) your NOTES: no chord to step, by finger as by LT · RT */ if (y < 220 && S.slots.length > 1) { S.auto = !S.auto; chordBars = 0; return } return chordStep(1) }   // the small line = AUTO, the chord under it = the next chord
      if (x > 190) { if (y < 220) { stepDir(1); S.cfD = nowS() } else S.cx = S.cx % 8 + 1 } return }   // (Build 70: by themselves — the shoulders and the d-pad do other things on this screen now)   // (Build 62) the direction on top, the level under it   // bottom strip: the chord = next chord · the level = one more (round again after 8) · the direction = next
    return tapKey('select') }
  if (s === 'menu' && y < 18 && x > W - 70) return openTempo();   // the BPM in the corner opens TEMPO, wherever you are
  if (s === 'menu') { const it = MENU[S.menuIdx];
    if (x < LISTW) { if (S.naming) nameDone(true); for (let i = 0; i < MENU.length; i++) { if (inRow(i, y)) { S.menuIdx = i; S.mlv = 0; if (MENU[i].k !== 'ARCADE') enterPage(); return } } return }   // one click opens a row (Build 67: ARCADE starts with A alone — a click or a finger on its row only shows its page, as hovering does)
    if (y > 216) return;
    if (S.naming) { nameDone(true); return }   // (Build 67 audit) a click on the page ends the name entry and keeps the name, as a click on the list does
    if (it.k === 'ARCADE') return;   // (Build 67) its page and its picture are not buttons: A on the bottom line is
    if (S.pickList && S.mlv === 1) return plTap(x - PX, y - PY);   // (Build 66) a finger picks a row of the whole list
    const cs = ctlsOf(it); if (!cs.length) return tapKey('a');
    if (S.mlv === 0) enterPage();
    if (OWNER && it.k === 'ENGINE' && y - PY > TSTRIP_Y - 2 && y - PY < TSTRIP_Y + TSTRIP_H + 1.5 && x - PX > ENG_X && x - PX < SND_X + SND_W) { if (S.test) testOff(); else testOn(); return }   // (Build 73) a finger on the TEST strip turns the TEST on or off (what you changed is put aside, not lost)
    if (S.editing && S.editCtl && S.editCtl.panel && cs[S.ctl] === S.editCtl) { if (S.editCtl.panelTap(x - PX, y - PY)) return; editEnd(S.editCtl, false); return }   // (Build 81) the open GHOSTS panel takes the finger; a touch outside it sets it
    const px = x - PX, py = y - PY, j = ctlAt(x, y); if (j < 0) return;
    /* (2.36) touch and mouse follow the same rules as the buttons: a touch puts a control in focus; its left or right side changes it at once;
       a choice with its own targets (engine cards, sound rows, keys) is set by touching the target; an action box does its action */
    const c = cs[j], [bx, , bw] = c.box(), u = (px - bx) / bw; S.ctl = j; S.mlv = 1; S.editing = false;   // (a mouse or a finger changes things directly: no grab)
    if (c.k === 'act') { if (c.tap && c.tap(px, py)) return;
      if (c.row) { const q = [...Array(c.row.n()).keys()].find(i => { const r = c.row.rect(i); return px >= r[0] && px <= r[0] + r[2] && py >= r[1] && py <= r[1] + r[3] }); c.row.go(q === undefined ? clamp(S.slot, 0, c.row.n() - 1) : q) }   // (Build 67 audit) the chord card under the finger is the chord that opens — never where the d-pad last stood; between two cards, the chord that is on
      return c.act() }
    if (c.k === 'cbars') { const h = c.hit(px, py); if (h >= 0) c.put(h); return }
    if (c.k === 'keys') { const h = c.hit(px, py); if (h >= 0) c.toggle(h); return }
    if (c.k === 'pick') { if (c.panel && !(py < c.box()[1] + 11 && (u < .15 || u > .85))) { editStart(c); return } /* (its little arrows change GHOST 1 at once) */ if (c.tap && c.tap(px, py)) return; const h = c.hit ? c.hit(px, py) : -1; if (h >= 0 && h < c.count()) { if (c.again && h === c.get()) { c.again(); return }   // (Build 69) a touch on the sound you are on is A
      if (c.skip && c.skip(h)) { toast(c.skipWhy ? c.skipWhy(h) : c.okWhy ? c.okWhy(h) : ''); return } if (c.ok && !c.ok(h)) { toast(c.okWhy ? c.okWhy(h) : 'ONE KEYBOARD STAYS ON'); return } const old = c.get(); c.put(h); if (c.done) c.done(old); return }
      if (c.word) { const cx0 = bx + bw / 2, hw0 = hi.textW(c.word()) / 2; if (px < cx0 - hw0 - 2) return applyStep(c, -1); if (px > cx0 + hw0 + 2) return applyStep(c, 1); return }   // a word in its own box (DIRECTION beside DRIFT)
      const hw = c.hit ? undefined : c.box()[1] < 0 ? chipHalf.hdr : chipHalf[Math.round(c.box()[1] + 4)];   // (Build 62) a header's box sits at y -2
      if (hw !== undefined) { if (px < PW / 2 - hw - 2) return applyStep(c, -1); if (px > PW / 2 + hw + 2) return applyStep(c, 1); return }
      if (u < .35) return applyStep(c, -1); if (u > .65) return applyStep(c, 1); return }
    if (c.k === 'lab') { const r = c.hit(px, py); if (r >= 0 && r < labList(S.labEng).length) labPick(r); return }
    if (c.k === 'rate') { if (c.set) { c.set(c.hit(px, py)); return } const x = labList(S.labEng)[S.labSel[S.labEng]]; if (x) { labRate[x.id] = c.hit(px, py); labStore(); labKeep(x.id) } return }
    if (c.k === 'saves' && S.recipe) { const n = recipeLines(S.facSel).length, q = Math.floor((py - SAVE_Y + 2.5) / SAVE_ROW), r = q < 0 || q >= SAVE_ROWS ? -1 : recTop(n) + q; if (r >= 0 && r < n) { if (r === S.recSel) recipeGo(); else S.recSel = r } return }
    if (OWNER && c.k === 'saves' && S.bank && !S.recipe && py >= ERATE_Y - 2.5 && px >= 20) { rateSet('fac', facNow(), clamp(Math.ceil((px - 28.9) / 16.4), 0, 10)); return }   // (Build 65) a finger on the RATE bar
    if (c.k === 'saves') { const r = c.hit(px, py), sk = S.bank ? 'facSel' : 'saveSel'; if (r >= 0 && r < (S.bank ? FACTORY.length : NSAVES)) { if (r === S[sk]) saveAct('a'); else { S[sk] = r; S.replaceUntil = 0 } } return }
    if (c.k === 'value') { dragCtl = {c, y, acc: 0, moved: false, side: u < .5 ? -1 : 1}; return } }   // a dial or the tempo: let go where you pressed = one step that way; drag up or down = turn it
  if (s === 'lib') { const r = Math.floor((y - 36) / 14.5), F = T.FAMILIES, fi = Math.max(0, F.findIndex(f => f.q.includes(S.libQ))); if (y > 216 || r < 0) return;
    if (x < 82) { if (r < 12) { S.libCol = 0; S.libRoot = r; libApply() } }
    else if (x < 176) { if (r < F.length) { S.libCol = 1; if (r !== fi) S.libQ = F[r].q[0]; libApply() } }
    else if (r < F[fi].q.length) { const q = F[fi].q[r]; if (S.libCol === 2 && q === S.libQ) tapKey('a'); else { S.libCol = 2; S.libQ = q; libApply() } }
    else if (y >= 161) tapKey('a') } }
/* a choice stepped by ◀▶, the mouse or the wheel is set at once — no confirming. Nothing in the menu sounds by itself: Y hears it (Zac 12-15) */
const EDIT_KEEP = ['notes', 'src', 'slots', 'orders', 'ownChords', 'prog', 'cbars', 'auto', 'progIdx', 'progSig', 'lab', 'engine', 'octs', 'octSel', 'octMem', 'octLock', 'accLock', 'swLock', 'swOld', 'chLock', 'gtLock', 'lnLock', 'chNew', 'machSeed', 'ucx', 'step78', 'var78', 'one78', 'keys78', 'kb78', 'dial78sound', 'foldOld', 'resOld'];   // what a box can change besides its own value (B restores all of it) · (Build 77) the three settle flags too: a box turned and cancelled left a preset on other notes; and the pattern number, which DIRECTION turns for a line of your own
function editStart(c) { S.editing = true; S.editOld = c.get ? c.get() : null; S.editRaw = c.raw ? c.raw() : null; S.editCtl = c; S.editSnap = JSON.stringify(EDIT_KEEP.concat(c.keep || []).map(k => S[k])); if (c.panel) S.ghSel = 0 }   // (Build 67 audit) keep: what this one box changes besides (B puts that back too)
function editEnd(c, back) { if (back && c === S.editCtl && S.editOld != null && c.get) { const now = c.get(); if (c.k === 'value' && c.put0 && c.raw) { if (c.raw() !== S.editRaw) c.put0(S.editRaw) /* (Build 77) by its own number: a level nudged there and back reads the same on the dial and is not the same level */ } else if (now !== S.editOld) { if (c.k === 'pick') { c.put(S.editOld); if (c.done) c.done(now) } else if (c.k === 'value') c.step(S.editOld - now) }
    if (S.editSnap) { const K = EDIT_KEEP.concat(c.keep || []); JSON.parse(S.editSnap).forEach((v, i) => { S[K[i]] = i >= EDIT_KEEP.length && v === null ? undefined : v }); S.slot = clamp(S.slot, 0, S.slots.length - 1); fx78() } }
  S.editing = false; S.editOld = null; S.editCtl = null; S.editSnap = null }
/* the nearest box that way: its centre must lie that way, past this box's middle; the score is the distance along the arrow plus twice the gap
   across it (none when the two overlap across), so a box straight ahead wins over a nearer one off to the side */
function boxNext(cs, i, k, from) { const b = from || cs[i].box(), cx = b[0] + b[2] / 2, cy = b[1] + b[3] / 2; let best = -1, bs = Infinity;
  cs.forEach((c, j) => { if (j === i) return; const o = (c.navBox && c.navBox(k)) || c.box() /* (Build 77) navBox: a row's first box may stand for its whole row when the row is entered */, ox = o[0] + o[2] / 2, oy = o[1] + o[3] / 2, vert = k === 'up' || k === 'down';
    const ahead = k === 'down' ? oy - cy : k === 'up' ? cy - oy : k === 'right' ? ox - cx : cx - ox; if (ahead <= 1) return;
    if (k === 'right' ? o[0] < b[0] + b[2] - 1 : k === 'left' ? o[0] + o[2] > b[0] + 1 : k === 'down' ? o[1] < cy : o[1] + o[3] > cy) return;   // it must really lie that way: ▲▼ start past this box's middle (a full-width box above is not 'to the right'), ◀▶ past its EDGE (Build 67 audit: a box as wide as the page has nothing beside it — ◀ from it goes back to the list)
    const gap = vert ? Math.max(0, Math.max(o[0], b[0]) - Math.min(o[0] + o[2], b[0] + b[2])) : Math.max(0, Math.max(o[1], b[1]) - Math.min(o[1] + o[3], b[1] + b[3]));
    if (!vert && gap > 0 && ahead < Math.abs(oy - cy)) return;   // (Build 66 audit) ◀▶: out of line and more up/down than across is not that way (▲▼ keep reaching a box below and beside)
    const sc = (gap > 0 ? 1000 : 0) + ahead + 2 * gap + .01 * (vert ? Math.max(0, o[0] - cx, cx - o[0] - o[2]) : Math.max(0, o[1] - cy, cy - o[1] - o[3])); /* (Build 67 audit) of two boxes equally far, the one this box's middle points INTO wins (▶ from the third engine = its sounds) */ if (sc < bs) { bs = sc; best = j } });   // (Build 51) a box in the same row / column wins first (RIGHT from DIRECTION = DRIFT beside it, not CHANCE up a row)
  return best }
/* RELATIVE POSITIONS (Build 66, Zac 12-18: "If I hover over Engine and I press right, that should take me to base. And if I press right from base,
   that should take me to suborbit ... if I'm on Eclipse and I press down, that takes me to mono ... Left from Eclipse would land on base ... If I'm
   on base and I press down, it should go to beds. And if I press right from beds, it should take me into tidal pad ... this theme, this rule, this
   law, this feeling has to be populated throughout every single menu page" · "holding up and down ... should keep ticking"). Every arrow goes to
   what lies that way on the screen: ▶ from a category opens its page; ◀ from the leftmost thing on a page goes back to the categories; inside a
   list (the engines, the sounds) the arrows step row by row and the row you land on is the one picked — BASS ▼ BEDS shows the BEDS sounds — and
   at a list's edge the arrow carries on to whatever is next to that row; coming into a list lands on its picked row, so ◀ from any sound, from MONO
   or from RATE lands on the engine they belong to. Holding ▲▼ keeps stepping through a list (it stops at the ends). */
const cellBox = (c, i) => { if (c.cell) return c.cell(i); const b = c.box(), g = c.grid, cols = Math.max(1, Math.ceil(c.count() / g.rows)), w = b[2] / cols, h = b[3] / g.rows; return [b[0] + Math.floor(i / g.rows) * w, b[1] + (i % g.rows) * h, w, h] };
/* ROWS OF PIECES (Build 66, Zac 12-18: "if I'm hovering over bars per chord ... right should work and to take you over to 2, and left should work to
   take you over to off. Same with the progression sequence above ... the first E minor should be highlighted, and then I can click right from there and
   it takes you over to C ... a new menu rule book ... do more and go deeper"): a box drawn as a row of pieces — the chord cards, BARS PER CHORD,
   MONO | POLY, the RATE bars, COMPLEXITY — is walked piece by piece, and the arrows leave it only past its edge. A choice is picked as you land on it
   (BARS PER CHORD, MONO | POLY, COMPLEXITY); the chord cards only show which one A will edit; a RATE bar never rates by being arrived on — ◀▶ rate,
   ◀ past 1 gives a 0, then leaves. */
function nearIn(rects, b, k) { const cx = b[0] + b[2] / 2, cy = b[1] + b[3] / 2, vert = k === 'up' || k === 'down'; let best = -1, bs = Infinity;
  rects.forEach((o, j) => { const ox = o[0] + o[2] / 2, oy = o[1] + o[3] / 2, ahead = k === 'down' ? oy - cy : k === 'up' ? cy - oy : k === 'right' ? ox - cx : cx - ox; if (ahead <= 1) return;
    const gap = vert ? Math.max(0, Math.max(o[0], b[0]) - Math.min(o[0] + o[2], b[0] + b[2])) : Math.max(0, Math.max(o[1], b[1]) - Math.min(o[1] + o[3], b[1] + b[3])); if (gap > 0) return; if (ahead < bs) { bs = ahead; best = j } });
  return best }
/* over to the list of sounds: on its first one (▶), or on the one that engine plays (A) */
function toSounds(cs, first) { const j = cs.findIndex(q => q.n === 'SOUND'); if (j < 0) return false; S.ctl = j; if (first) cs[j].put(0); return true }
function navMove(cs, c, k, rep) { const vert = k === 'up' || k === 'down';
  /* (Build 80, Zac 12-26: "up and down should only move between bass, beds, and lead until you press A on one of them ... mono, poly is a subfolder of bass, beds, and lead, and it's at the top. But you only get there if you press up from the top instrument") */
  if (MENU[S.menuIdx].k === 'ENGINE' && (c.n === 'ENGINE' && vert && (k === 'down' ? S.engine === 2 : S.engine === 0) || c.n === 'VOICE' && k === 'up')) return;
  if (MENU[S.menuIdx].k === 'ENGINE' && c.n === 'VOICE' && k === 'down') { if (!rep) toSounds(cs, true); return }
  if (k === 'right' && !rep && c.n === 'ENGINE' && MENU[S.menuIdx].k === 'ENGINE' && toSounds(cs, true)) return;   // (Build 72, Zac 12-21: "if I'm at bass and I click over to the right, it should go over to suborbit") ▶ from an engine: the first sound of its list
  if (c.row) { const R = c.row, n = R.n(), i = R.at(), rects = [...Array(n).keys()].map(R.rect), from = i >= 0 && i < n ? rects[i] : c.box();
    if (R.zero && k === 'left' && i === 0) { R.go(-1); return } if (R.zero && k === 'right' && i < 0) { R.go(0); return }
    const j = i < 0 ? -1 : R.line ? (vert ? -1 : k === 'right' ? (i + 1 < n ? i + 1 : -1) : i - 1) : nearIn(rects, from, k); if (j >= 0) { R.go(j); return }   // (Build 77) a row marked `line` is walked in its own order by ◀▶ alone: ▲▼ always leave it
    if (rep) return; const b = boxNext(cs, S.ctl, k, c.hdr ? c.box() : from); if (b >= 0) { S.ctl = b; return } if (k === 'left') menuBack(); else if (k === 'right' && c.end) toast(c.end[1]); return }   // (Build 78) COMPLEXITY's row at 8: HIGHEST   // (Build 69) a header row is left from the whole header, as its frame is drawn
  if (c.grid && c.k === 'pick') { const g = c.grid, n = c.count(), i = Math.max(0, c.get()), col = Math.floor(i / g.rows), row = i % g.rows, cols = Math.ceil(n / g.rows); let nx = -1;
    if (k === 'down' && row < g.rows - 1 && i + 1 < n) nx = i + 1; else if (k === 'up' && row > 0) nx = i - 1;
    else if (k === 'right' && col < cols - 1 && i + g.rows < n) nx = i + g.rows; else if (k === 'left' && col > 0) nx = i - g.rows;
    if (nx >= 0) { if (rep && !vert) return; c.put(nx); if (c.done) c.done(i); return }
    if (rep) return;   // a held arrow stops at the end of the list
    const j = boxNext(cs, S.ctl, k, cellBox(c, i)); if (j >= 0) { S.ctl = j; return } }
  else { if (rep) return; const j = boxNext(cs, S.ctl, k); if (j >= 0) { S.ctl = j; return } }
  if (k === 'left') menuBack() }   // nothing further left: back to the categories
function gridMove(c, k) { const g = c.grid, i = c.get(), col = i < g.rows ? 0 : 1, row = col ? i - g.rows : i, last = c.count() - 1; let nx = i;
  if (last < g.rows && (k === 'left' || k === 'right')) k = k === 'right' ? 'down' : 'up';   // (Build 62) one column: ▼ / ▶ the next, ▲ / ◀ the one before (every arrow changes a grabbed box, 2.43)
  if (k === 'down') nx = Math.min(col ? last : g.rows - 1, i + 1); else if (k === 'up') nx = row === 0 ? i : i - 1; else nx = k === 'right' ? (col ? i : Math.min(last, g.rows + row)) : (col ? row : i);
  if (nx !== i) { c.put(nx); if (c.done) c.done(i) } }
/* THE BUMPERS IN THE MENU (Build 66, Zac 12-18: "what if all 4 bumpers in the menu screen do bumper menu things? But then the only button that changes
   the music while you're in the menu screen is just the play button ... everything else in the start menu help you navigate the start menu, not the
   music itself playing in the loop" · "Left would be key, scale would be right" · his pick: LEFT HAND, RIGHT HAND). In the menu no bumper steps the
   chord or the groove any more (on the play screen they still do). (Build 80) The left pair goes left and the right pair goes right: see menuBumper. (The LAB keeps its own: the shoulders test the patch.) */
/* THE WHOLE LIST (Build 66, Zac 12-18: "there should also be an option to press X or Y on the MACHINE and the whole list opens up. exact same size screen
   as the rightside box. it just clicked into all the options to scroll down and select" · "you might not want to press over 30 times to find the one
   you want"): X on PATTERN or DIRECTION opens all 34 in the page's own frame — the 9 directions, then the 25 machines. ▲▼ move (hold to fly), ◀▶
   jump between the two, A picks (you hear it at once, and the list stays open to try another), B or X closes. A finger picks a row. */
const PL_ROW = 10.4, PL_TOP = 6, PL_VIS = 16, plRow = i => i < nSimple() ? i + 1 : i + 2;   // display rows: a heading, the 16, a heading, the 24
function plOpen() { S.pickList = {sel: S.dir, top: 0}; plView() }
/* (Build 73) THE BASS LIST: the 33 BASS sounds in the ENGINE page's order. ▲▼ only moves the cursor.
   (Build 80, Zac 12-26: "if I hover over a sub and then press A, it shouldn't be keep, it should be select. And then once you select it, you'll hear it in the beat … if you continue to stay over it, then it becomes keep, and that backs you out") A takes the one under the cursor: it plays
   under the music at once (stopped, one note of it); A again on it, or B, goes back to RANGE. Hovering changes nothing, as on the ENGINE page */
const blOn = () => S.bass > 0 && SND_ORDER[0][S.pickList.sel] === S.bassSnd;   // the cursor is on the one that plays
function blOpen() { S.pickList = {bass: true, sel: Math.max(0, SND_POS[0][S.bassSnd]), top: 0}; plView() }
function blMove(i) { S.pickList.sel = clamp(i, 0, SND_ORDER[0].length - 1); plView() }
function blTake() { const s = SND_ORDER[0][S.pickList.sel]; S.bassSnd = s; if (!S.bass) { if (!S.bassMem) S.bdry = true; S.bass = S.bassMem || 3 }
  if (!S.playing && au.ready()) au.note(au.now() + .02, bassCh().root, .8, .6, 0, slotB(0, s), bassOpt(0, au.now() + .02, 60 / S.bpm * 4)) }
function blKey(k, rep) { const P = S.pickList, end = () => { S.pickList = null; if (P.snd) S.ctl = ctlsOf(MENU[S.menuIdx]).length - 1 };   // (Build 80) opened from the SOUND box, it closes back onto it, whether or not MOVES came or went
  if (k === 'up' || k === 'down') blMove(P.sel + (k === 'down' ? 1 : -1)); else if (rep) return; else if (k === 'left' || k === 'right') blMove(P.sel + (k === 'right' ? 11 : -11));
  else if (k === 'a') { if (blOn()) end(); else blTake() } else if (k === 'b' || k === 'x') end(); else if (k === 'select') play(!S.playing); else if (k === 'start') { end(); resume() } }
function plView() { const P = S.pickList; if (!P) return; const r = P.bass ? P.sel + 1 : plRow(P.sel), n = P.bass ? SND_ORDER[0].length + 1 : R.DIRECTIONS.length + 2; P.top = clamp(clamp(P.top, r - PL_VIS + 2, r - 1), 0, Math.max(0, n - PL_VIS)) }
function plKey(k, rep) { const P = S.pickList, N = R.DIRECTIONS.length; if (P.bass) return blKey(k, rep);
  if (k === 'up' || k === 'down') { P.sel = clamp(P.sel + (k === 'down' ? 1 : -1), 0, N - 1); plView() }
  else if ((k === 'left' || k === 'right') && !rep) { P.sel = k === 'right' ? nSimple() : 0; plView() }
  else if (k === 'a' && !rep) pickDir(P.sel);
  else if ((k === 'b' || k === 'x') && !rep) S.pickList = null;
  else if (k === 'select' && !rep) play(!S.playing);
  else if (k === 'start' && !rep) { S.pickList = null; resume() } }
function plTap(px, py) { if (py < PL_TOP || py >= PL_TOP + PL_VIS * PL_ROW) return; const P = S.pickList, r = P.top + Math.floor((py - PL_TOP) / PL_ROW); if (P.bass) { if (r > 0 && r <= SND_ORDER[0].length) { blMove(r - 1); blKey('a') } return } const ns = nSimple(), i = r >= 1 && r <= ns ? r - 1 : r >= ns + 2 ? r - 2 : -1; if (i >= 0 && i < R.DIRECTIONS.length) { P.sel = i; pickDir(i) } }
function pgPickList() { const P = S.pickList, ns = P.bass ? SND_ORDER[0].length : nSimple(), N = R.DIRECTIONS.length, n = P.bass ? ns + 1 : N + 2;
  for (let r = P.top; r < Math.min(n, P.top + PL_VIS); r++) { const y = PY + PL_TOP + (r - P.top) * PL_ROW;
    if (r === 0 || r === ns + 1) { const hd = P.bass ? 'BASS SOUND' : r ? 'MACHINE' : 'DIRECTION'; hi.text(hd, PX + 8, y + 2.2, {c: MID, sc: .55, track: 1.2}); hi.uline(PX + 8 + hi.textW(hd, .55) + 12, y + 4, PX + PW - 8, y + 4, HAIR); continue }
    const i = r <= ns ? r - 1 : r - 2, on = P.bass ? SND_ORDER[0][i] === S.bassSnd : i === S.dir, cur = i === P.sel;
    if (cur) hi.frame(PX + 4, y - .5, PW - 12, PL_ROW - 1, WHITE);
    if (on) hi.udisc(PX + 11, y + 4.4, 1.5, EMB);
    hi.text(P.bass ? slotName(0, SND_ORDER[0][i]) : R.DIRECTIONS[i].name, PX + 17, y + 2, {c: on ? EMB : cur ? WHITE : LIGHT, sc: .62, track: .5}) }
  const th = Math.max(8, (PH - 12) * PL_VIS / n), ty = PY + PL_TOP + (PH - 12 - th) * (P.top / Math.max(1, n - PL_VIS)); hi.rect(PX + PW - 5, ty, 1.2, th, HG) }   // where you are in the list
function plWatch() { if (S.pickList && !(S.screen === 'menu' && S.mlv === 1 && MENU[S.menuIdx] && (S.pickList.bass ? MENU[S.menuIdx].k === 'RANGE' && S.engine !== 0 : MENU[S.menuIdx].k === 'DIRECTION'))) S.pickList = null }
/* (Build 80, Zac 12-26: "Both L's should move you left, and both R's should move you right when you're within a sub-menu and there's an obvious ... category over") LB and LT go left, RB and RT go right, on every page:
   PRESETS FACTORY | USER · EFFECTS its six kinds · ENGINE MONO | POLY · DRUMS BEAT | LEVEL · CHANGES KEY | MODE, from anywhere on the page · elsewhere over to the box beside. A box being turned keeps what it has */
function menuBumper(k, it) { const d = k === 'l' || k === 'l2' ? -1 : 1, to = d < 0 ? 0 : 1;
  if (it.k === 'SAVES') { const b = 1 - to; if (S.bank !== b) { S.bank = b; S.replaceUntil = 0 } return }
  if (S.editing) editEnd(ctlsOf(it)[S.ctl], false); const cs = ctlsOf(it), at = n => cs.findIndex(q => q.n === n);
  if (it.k === 'EFFECTS') return applyStep(FX_TAB, d);
  if (it.k === 'ENGINE') { const c = cs[at('VOICE')]; if (c && c.get() !== to) applyStep(c, to - c.get()); return }
  if (S.mlv !== 1) return;
  const pair = it.k === 'DRUMS' ? ['BEAT', 'LEVEL'] : it.k === 'CHORDS' ? ['KEY', 'MODE'] : null, j = pair ? at(pair[to]) : cs[S.ctl] ? boxNext(cs, S.ctl, d < 0 ? 'left' : 'right') : -1; if (j >= 0) S.ctl = j }
function applyStep(c, d) { if (c.dead && c.dead()) { toast(c.dead()); return } const n = c.count(), old = c.get(); let nx = c.stop ? clamp(old + d, 0, n - 1) : ((old < 0 ? 0 : old) + d + n) % n; if (nx === old && c.stop) { if (c.end) toast(c.end[d > 0 ? 1 : 0]); return } let q = nx; for (let g = 0; c.skip && c.skip(q) && g < n; g++) { const z = c.stop ? clamp(q + d, 0, n - 1) : (q + d + n) % n; if (z === q) break; q = z } if (c.skip && q !== nx && !c.skip(q) && (!c.ok || c.ok(q))) nx = q;   // (Build 75) passed over: an octave another keyboard holds
  if (c.skip && c.skipWhy && nx === old) { toast(c.skipWhy(nx)); return }   // (Build 77) every other value is passed over: the chooser stays and says why (EXPORT BARS with one length left)
  if (c.ok && !c.ok(nx)) { toast(c.okWhy ? c.okWhy(nx) : 'ONE KEYBOARD STAYS ON'); return }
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
  if (S.screen === 'play') { S.cx = clamp(S.cx + d, 1, 8); return }
  if (S.screen !== 'menu') return;
  if (S.pickList) { plKey(d > 0 ? 'up' : 'down'); return } if (S.recipe) { recipeKey(d > 0 ? 'up' : 'down'); return }   // (Build 66 audit) the open list / recipe takes the wheel
  if (S.editing && S.editCtl && S.editCtl.panel && x >= LISTW) { ghTurn(S.ghSel, d); return }   // (Build 81) over the open GHOSTS panel it turns the line you are on
  S.editing = false; S.editOld = null;   // (the wheel changes things directly, like a click: no grab survives it)
  if (x < LISTW) { S.menuIdx = clamp(S.menuIdx - d, 0, MENU.length - 1); S.mlv = 0; return }
  /* over the page: the wheel turns the control under it (or the one in focus) at once, exactly as ◀▶ would. It never PRESSES anything: an action
     (RESET, QUIT, EXPORT, TAP, EDIT) answers only to A or a click — a scroll over the RESET page used to reset the instrument */
  const cs = ctlsOf(MENU[S.menuIdx]); if (!cs.length || MENU[S.menuIdx].k === 'ARCADE') return; if (S.mlv === 0) enterPage();
  const j = ctlAt(x, y), k = j >= 0 ? j : S.ctl, c = cs[k]; if (!c) return; S.ctl = k;
  if (c.k === 'value' || c.k === 'keys') c.step(d); else if (c.k === 'pick') { if (c.grid) gridMove(c, d > 0 ? 'up' : 'down'); else applyStep(c, c.upIsMore ? d : -d) } else if (c.k === 'saves') c.step(-d, true); /* (Build 67 audit) the wheel stops at the ends of a list, as a held arrow does */ else if (c.k === 'lab') labPick(S.labSel[S.labEng] - d); else if (c.k === 'rate') (c.by || labRateBy)(d) }, {passive: false});
/* gamepad: standard mapping. "A right" layout puts A on the right-hand face button; "A bottom" puts it on the bottom one. */
let padKey = null;
/* the Android app (android/) hands us its buttons and sticks here; they become one virtual standard pad */
A.native = {
  volume(p) { toast('VOLUME ' + Math.round(+p || 0)) },   // (Build 72) the app moved the device's volume itself (no system panel over the game)
  button(i, on) { nativePad.connected = true; const b = nativePad.buttons[i]; if (b) { b.pressed = on; b.value = on ? 1 : 0; if (on) { b.pending = true; nativePad.timestamp = performance.now() /* (Build 67 audit) and when: ARCADE judges a press from this moment, not from the frame that reads it */ } }   // pending: a tap shorter than a frame still counts once
    if (on) { au.unlock() } },
  axes(x, y, z, rz) { nativePad.connected = true; nativePad.axes = [+x || 0, +y || 0, +z || 0, +rz || 0]; nativePad.timestamp = performance.now() },
  reset() { releaseAll() },   // the app went to the background
  /* (Build 65, Zac 12-18: "closing the app still ends with a big square tone buzz") the app says the moment it starts to leave the screen — the swipe
     home, the app switcher, a call — before the page itself hears it: silent at once (the music carries on underneath; the page going away stops it) */
  away() { arAway(); releaseAll(); au.hush(true, true) },
  back(why) { if (why === 'cable') cableAt = performance.now(); unhush() },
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
  const hh = vid === 0x4001 || /^air [a-z] controller|mangmi/.test(low) || vid === 0x2022 || vid === 0x2020 || vid === 0x484b || /retroid|odin controller|retrogame_joypad/.test(low);
  const fam = hh ? 'handheld' : vid === 0x057e || /pro controller|joy-?con|nintendo|switch/.test(low) ? 'nintendo' : vid === 0x2dc8 || /8bitdo/.test(low) ? '8bitdo'
    : vid === 0x054c || /dualsense|dualshock|playstation|^wireless controller/.test(low) ? 'sony' : vid === 0x045e || /xinput|xbox|x-box|microsoft|^controller \(standard gamepad\)$/.test(low) ? 'xbox'
    : vid === 0x0079 || /snes|usb gamepad/.test(low) ? 'snes' : 'other';
  /* (Build 79, Zac 12-26: "whatever it is, it needs to match it") makers that print A at the bottom: Logitech, Valve (the Steam Deck and Steam's own copies), Google Stadia, Amazon Luna, Razer, Backbone, GameSir, ASUS,
     SteelSeries, and PDP, PowerA, Hori, Mad Catz, Turtle Beach, whose Switch pads carry Nintendo's name and are caught above */
  const low1 = [0x046d, 0x28de, 0x18d1, 0x1949, 0x1532, 0x27f8, 0x358a, 0x3537, 0x0b05, 0x1038, 0x0e6f, 0x20d6, 0x24c6, 0x0f0d, 0x0738, 0x10f5].includes(vid) || /logitech|stadia|steam|valve|luna|razer|backbone|gamesir|rog |steelseries|powera|\bpdp\b/.test(low);
  const print = fam === 'xbox' || fam === 'sony' || fam === 'other' && low1 ? 'bottom' : fam === '8bitdo' ? (/ultimate c|ultimate 2c|xbox/.test(low) ? 'bottom' : 'right') : fam === 'other' ? null : 'right';
  const xboxMode = /xbox/.test(low) || pid === 0x3002 || pid === 0x0112;   // a handheld in its Xbox mode sends by place; in its own mode, by letter
  const codes = native ? (IOS_APP ? 'letters' : 'place') : WEBKIT_GC && mapping === 'standard' ? 'letters' : fam === 'handheld' && mapping === 'standard' && !xboxMode ? 'letters' : mapping === 'standard' ? 'place' : 'raw';
  const name = id.replace(/\s*\((?:xinput )?standard gamepad[^)]*\)|\s*\(vendor:[^)]*\)/ig, '').replace(/^[0-9a-f]{1,4}-[0-9a-f]{1,4}-/i, '').replace(/ (extended )?gamepad$/i, '').trim() || 'CONTROLLER';
  return {fam, print, codes, raw: codes === 'raw' ? RAW[fam] || null : null, name, xinput: /xinput/.test(low)} }
const padKeyOf = p => (p === nativePad ? 'app|' + (nativePad.name || '') : p.id || '');
/* where A is on the controller in hand: the player's own choice for it, else what its maker prints, else LAYOUT */
function layOf(p, pr) { const own = (S.padLay || {})[padKeyOf(p)]; if (own) return own; if (p === nativePad && nativePad.print) return nativePad.print; return pr.print || (pr.codes === 'letters' ? 'bottom' : S.layout) }   // (Build 78) a pad read by its letters with no known print starts from A ON THE BOTTOM, the letters as they come (it said A ON THE RIGHT, and the first step did nothing)
function faceOf(p, pr) { const lay = layOf(p, pr);
  if (pr.raw) { const sw = (S.padLay || {})[padKeyOf(p)] && lay !== (pr.print || 'right'); return sw ? {a: pr.raw.b, b: pr.raw.a, x: pr.raw.y, y: pr.raw.x} : {a: pr.raw.a, b: pr.raw.b, x: pr.raw.x, y: pr.raw.y} }   // (Build 67 audit) the player's own LAYOUT for this pad swaps a raw table's letters too
  if (pr.codes === 'letters') { const swap = (S.padLay || {})[padKeyOf(p)] && lay !== ((p === nativePad && nativePad.print) || pr.print || 'bottom'); return swap ? {a: 1, b: 0, x: 3, y: 2} : {a: 0, b: 1, x: 2, y: 3} }   // (Build 78) measured from where the app says A is printed, as layOf is (in the iPhone app a Switch Pro or Joy-Con had its first LAYOUT step dead and then A and B swapped under A ON THE RIGHT)
  return lay === 'bottom' ? {a: 0, b: 1, x: 2, y: 3} : {a: 1, b: 0, x: 3, y: 2} }
let padActive = null, padTold = {}, padRest = {}, padRest0 = {}; const padLast = {}, padKnown = {};   // (Build 67 audit) padKnown: seen on this page before · padRest0: in view a frame ago with nothing down
const padTouched = p => p.buttons.some(b => b && (b.pressed || b.value > .5)) || [0, 1, 2, 3].some(k => Math.abs(p.axes[k] || 0) > .5 && Math.abs(p.axes[k] || 0) <= 1.01);
function pickPad() { let pads = []; try { pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(x => x && x.connected) : [] } catch (e) { pads = [] }   // (a browser that forbids the controller here simply has none)
  const t = nowS(); padRest0 = padRest; padRest = {}; for (const x of pads) { if (padTouched(x)) padLast[x.index] = t; else padRest[x.index + ':' + (x.id || '')] = true }
  if (!pads.length) return null;
  return pads.slice().sort((a, b) => (padLast[b.index] || 0) - (padLast[a.index] || 0) || (b.mapping === 'standard') - (a.mapping === 'standard') || a.index - b.index)[0] }
const hatDirs = v => { if (!(Math.abs(v) <= 1.05) || Math.abs((v + 1) * 3.5 - Math.round((v + 1) * 3.5)) > .15) return []; /* (Build 67 audit) only one of the hat's eight steps counts: an axis resting at 0 is not "down" */ const i = ((Math.round((v + 1) * 3.5) % 8) + 8) % 8; return [['up'], ['up', 'right'], ['right'], ['down', 'right'], ['down'], ['down', 'left'], ['left'], ['up', 'left']][i] };
let stickDir = null;
const duo = {on: false, t: -9, scr: '', was: false};   // SELECT + START: held as the randomizer · the first of the two: when, on which screen, playing or not
let padAge = 0;   // (Build 66 audit) how long ago, in s, the press being handled really happened (a controller is read once a frame)
const evAge = e => S.screen === 'arcade' && e && e.timeStamp > 0 ? clamp((performance.now() - e.timeStamp) / 1000, 0, .06) : 0;   // (Build 66) a key or a touch: its own time stamp
let trig = {};   // (Build 77) the analog triggers as last judged
const clickT = [-9, -9], clickOn = [false, false], clickBad = [false, false];   // (Build 72) per stick: when it was last played, its click as last read, and whether that click is spent
function pollPad() {
  const p = nativePad.connected ? nativePad : pickPad();   // inside the apps: their buttons, not the browser's gamepad list
  padHere = !!p; padActive = p; if (!nativePad.connected && padSeen !== padHere) { padSeen = padHere; applyLayout() }
  const key = p ? (p === nativePad ? 'app' : p.index + ':' + (p.id || '')) : null;
  if (padKey !== null && key !== padKey) { for (const k in padPrev) if (padPrev[k]) { padPrev[k] = false; down.delete(k); release(k) } }   // the controller dropped out or another took over: its buttons are let go
  if (p && p !== nativePad && padTouched(p)) keyNames(false);
  if (!p) { padKey = null; if (mstick) { mstWas = true; padSticks = 1; punchSticks(mstick, 1); return } if (mstWas) { mstWas = false; punchSticks([0, 0], 1) } stickNow = []; if (S.swirlXY) swirlStick(0, 0); return }   // (Build 69) a controller gone: SWIRL goes home
  const fresh = padKey !== key && p !== nativePad, first = fresh && !padKnown[key], held0 = fresh && !!padKnown[key] && !padRest0[key]; padKey = key; padKnown[key] = true;   // (the apps send real press/release edges, so nothing to guard)   // (Build 67 audit) held0: a pad that comes back, or takes over, with buttons already down — a browser shows a pad at its first press, and that press counts
  const pr = padProfile(p.id, p.mapping, p === nativePad), F = faceOf(p, pr), R = pr.raw;
  if (fresh && !padTold[padKeyOf(p)]) { padTold[padKeyOf(p)] = true; const lay = layOf(p, pr); if (pr.print || (S.padLay || {})[padKeyOf(p)]) toast(lay === 'bottom' ? 'A ON THE BOTTOM, LIKE YOUR CONTROLLER' : 'A ON THE RIGHT, LIKE YOUR CONTROLLER') }
  const map = {}; map[F.a] = 'a'; map[F.b] = 'b'; map[F.x] = 'x'; map[F.y] = 'y';
  const sh = R || {l: 4, r: 5, l2: 6, r2: 7, select: 8, start: 9, l3: 10, r3: 11};
  for (const k of ['l', 'r', 'l2', 'r2', 'select', 'start']) if (sh[k] != null) map[sh[k]] = k;
  const homes = R ? R.home.slice() : [16].concat(pr.xinput ? [] : [17]);   // the middle buttons (Build 61, Zac 12-17: Share = the randomizer)
  /* (Build 79, Zac 12-26) "If there's any like Z button or anything weird like this PlayStation or this Xbox extra button, that's where the randomizer should be": every button that is none of the known ones (not on
     Windows Xbox pads, where they are an Elite's paddles; 12 to 15 on a pad read by a table may be its d-pad) */
  if (!pr.xinput) { const known = new Set(R ? [...Object.values(sh).filter(n => typeof n === 'number'), F.a, F.b, F.x, F.y, 12, 13, 14, 15] : [...Array(16).keys()]); for (let i = 0; i < p.buttons.length; i++) if (!known.has(i) && !homes.includes(i)) homes.push(i) }
  for (const h of homes) map[h] = 'home';
  padSticks = R && R.l3 == null ? 0 : (p.axes || []).length >= 4 ? 2 : (p.axes || []).length >= 2 ? 1 : 0;   // (Build 69) how many sticks it has: four axes are two (a raw pad without stick clicks has none — its axes are its d-pad)
  /* a stick click rolls too — only a click made on purpose: the stick near its middle, nothing held, and not within half a second of a punch or a lean.
     (Build 72, Zac 12-21: holding GATE and moving the stick, "suddenly it switched engines unprompted") a click made while playing the stick used to be
     kept and rolled the dice as soon as the punch was let go; now it is spent where it happens, until the stick is let up */
  if (sh.l3 != null) { const ax = p.axes || [], now = nowS();
    [[sh.l3, 0], [sh.r3, padSticks === 2 ? 2 : 0]].forEach(([i, a], n) => { const b = p.buttons[i]; if (!b) return; const on = !!(b.pressed || b.value > .5 || b.pending), lean = Math.hypot(ax[a] || 0, ax[a + 1] || 0) > .3;
      if (S.held || lean) clickT[n] = now;
      if (on && !clickOn[n] && now - clickT[n] < .5) clickBad[n] = true;
      if (on && clickBad[n]) b.pending = false; else map[i] = 'home';
      if (!on) clickBad[n] = false; clickOn[n] = on }) }
  if (!R) { map[12] = 'up'; map[13] = 'down'; map[14] = 'left'; map[15] = 'right' }
  const axes = p.axes || [];
  if (mstick) punchSticks(mstick, 1); else punchSticks(axes.length > 9 && R ? [axes[0], axes[1], axes[2], axes[5]] : axes, padSticks);
  /* the left stick is the d-pad too (Build 70: everywhere but the play screen, where the d-pad punches and the sticks are SWIRL and shape the punches; a pad whose axes ARE its d-pad keeps them): one direction at a time (the stronger one), pressed past 0.6 and let go under 0.4 */
  const sx = axes[0] || 0, sy = axes[1] || 0, free = !stickLock && (padSticks === 0 || S.screen !== 'play'), big = Math.max(Math.abs(sx), Math.abs(sy));
  const wide = stickDir === 'left' || stickDir === 'right' ? Math.abs(sx) * 1.25 > Math.abs(sy) : stickDir ? Math.abs(sx) > Math.abs(sy) * 1.25 : Math.abs(sx) > Math.abs(sy);   // (Build 67 audit) the arrow it is on keeps the stick until the other axis leads by a quarter: no flutter on a diagonal
  stickDir = !free || big < (stickDir ? .4 : .6) ? null : wide ? (sx < 0 ? 'left' : 'right') : (sy < 0 ? 'up' : 'down');
  const state = {};
  if (fresh) trig = {};
  for (const i in map) { const b = p.buttons[i]; if (!b) continue; const an = (map[i] === 'l2' || map[i] === 'r2') && b.value > 0 && b.value < 1, on = an ? b.value > (trig[i] ? .3 : .6) : !!(b.pressed || b.value > .5 || b.pending); if (map[i] === 'l2' || map[i] === 'r2') trig[i] = on;   // (Build 77) an analog trigger is pressed past 0.6 and let go under 0.3, as in the Android app: resting part way it fluttered, and every flutter was a new press (a chord step, AUTO switched off)
    if (on) { state[map[i]] = true; b.pending = false } }
  if (stickDir) state[stickDir] = true;
  if (pr.codes === 'raw') { const h = axes.length > 9 ? axes[9] : null; if (h != null) for (const d of hatDirs(h)) state[d] = true }   // a raw pad's d-pad is its hat (Build 67 audit: whoever made it)
  /* (Build 79, Zac 12-26: "that randomizer is an incredibly important button, and we need to make sure there's something on every controller") SELECT + START TOGETHER = the randomizer, on every controller there is: a
     small one has no middle button and no stick to click. Whichever came first has already done its own thing (each acts on the press): that is put back, then the dice roll. Only from the play screen, both within .6 s */
  { const a = !!state.select, b = !!state.start;
    if (duo.on) { state.home = a && b; state.select = state.start = false; if (!a && !b) duo.on = false }
    else if (a && b && !(padPrev.select && padPrev.start)) { const f = padPrev.select || padPrev.start ? duo : {t: nowS(), scr: S.screen, was: S.playing};
      if (!held0 && f.scr === 'play' && nowS() - f.t < .6 && (S.screen === 'play' || S.screen === 'menu')) { if (S.screen !== 'play') resume(); if (S.playing !== f.was) play(f.was); duo.on = true; state.home = true; state.select = state.start = false } }
    else if ((a || b) && !padPrev.select && !padPrev.start) { duo.t = nowS(); duo.scr = S.screen; duo.was = S.playing } }
  for (const k of ['up', 'down', 'left', 'right', 'a', 'b', 'x', 'y', 'l', 'r', 'l2', 'r2', 'select', 'start', 'home']) {
    if (held0 || first && k === 'home') { padPrev[k] = !!state[k]; continue }   // back in view with buttons down: whatever is already held must be released first   // (Build 77) and a controller never seen before that arrives with its middle button down (it was switched on with it) does not roll the randomizer: every other first press counts
    if (state[k] && !padPrev[k]) { down.set(k, {t: nowS(), last: nowS(), scr: S.screen}); padAge = S.screen === 'arcade' && p.timestamp ? clamp((performance.now() - p.timestamp) / 1000, 0, .04) : 0; press(k); padAge = 0 }
    if (!state[k] && padPrev[k]) { down.delete(k); release(k) }
    padPrev[k] = !!state[k];
  }
}
/* (Build 79) the drawn A B X Y stand where the controller in hand has them; with none, the handheld's own places: Nintendo's, unless LAYOUT on BUTTONS says otherwise. The sideways full screen's buttons follow too */
let faceWas = false; function faceLay() { const b = layNow() === 'bottom'; if (b !== faceWas) { faceWas = b; document.body.classList.toggle('abxy', b) } }
/* LAYOUT on BUTTONS: with a controller in hand it is set for that controller (Build 79: and for that one alone; with none in hand it is the drawn handheld's own) */
const layNow = () => padActive ? layOf(padActive, padProfile(padActive.id, padActive.mapping, padActive === nativePad)) : S.layout;
function setLay(v) { if (padActive) { S.padLay = Object.assign({}, S.padLay || {}, {[padKeyOf(padActive)]: v}) } else S.layout = v }
/* THE STICKS (Build 70): on the play screen, with no punch held, the RIGHT stick is SWIRL (with one stick, that one); while a punch is held SWIRL pauses where it is
   and every stick shapes the punch — the one leaned furthest. A stick already leaning when the punch began counts once it has been let go to the middle */
const DEAD = .18; let stickScr = null, stickLock = false, padSticks = 2, stickNow = [], pkLatch = {}, swLatch = false;   // (Build 69) a brush of the thumb or a worn stick changes nothing · (Build 70) stickNow: the sticks as last read · pkLatch: per punch, the sticks that wait for the middle
function punchSticks(axes, n) { const st = n === 2 ? [[axes[0] || 0, axes[1] || 0], [axes[2] || 0, axes[3] || 0]] : n === 1 ? [[axes[0] || 0, axes[1] || 0]] : []; stickNow = st;
  if (stickScr !== S.screen) { if (stickScr !== null && st.length && Math.hypot(st[0][0], st[0][1]) > DEAD) stickLock = true; stickScr = S.screen }   // (Build 77) a left stick already leaning when the screen changes waits for the middle too, as after a punch: it stepped the menu the moment START opened it
  const lean = a => Math.min(1, Math.max(0, (Math.hypot(a[0], a[1]) - DEAD) / (1 - DEAD - .05)));
  if (!S.held && (!st.length || lean(st[0]) === 0)) stickLock = false;   // (the left stick turns back into the d-pad once it is let go)
  if (S.screen !== 'play' || !S.held) { const a = st.length ? st[st.length - 1] : [0, 0]; if (swLatch && (S.screen !== 'play' || lean(a) === 0)) swLatch = false; if (!swLatch) swirlStick(a[0], a[1]); return }   // (Build 78) swLatch: see below
  /* (Build 78) a punch let go while the SWIRL stick still leans from shaping it: SWIRL waits where it paused until that stick has been to the middle, as a punch waits for a stick
     leaning when it begins (it jumped to the lean the moment the button was let go: a tone change nobody asked for) */
  if (st.length && lean(st[st.length - 1]) > 0) swLatch = true;
  stickLock = true; const lean1 = {};   // (Build 76) two buttons with one punch: the stick leaning the most for either shapes it
  for (const k of PUNCHKEYS) if (S.punch[k]) { const L = pkLatch[k] || []; let best = null, bm = 0;
    st.forEach((a, i) => { const m = lean(a); if (m === 0) L[i] = false; if (!L[i] && m > bm) { bm = m; best = a } }); pkLatch[k] = L;
    const h = best ? Math.hypot(best[0], best[1]) : 1, x = best ? best[0] / h * bm : 0, y = best ? best[1] / h * bm : 0, f = pkOf(k);
    if (!lean1[f] || bm > lean1[f][2]) lean1[f] = [x, y, bm] }
  for (const f in lean1) { const [x, y] = lean1[f]; A.punchArt.stick(f, x, y); if (f === 'octave') octShape(x, y); else au.punchShape(f, x, y) } }
/* (Build 69) SWIRL from the right stick: its lean past the dead zone, on the play screen only (anywhere else it goes home) */
function swirlStick(x, y) { const h = Math.hypot(x, y), mg = S.screen === 'play' ? Math.min(1, Math.max(0, (h - DEAD) / (1 - DEAD - .05))) : 0, k = mg ? mg / h : 0;
  S.swirlXY = mg ? [x * k, y * k] : null; au.swirlTo(x * k, y * k) }
/* held up/down/left/right repeat: after 0.33 s, every 0.08 s */
function holds() { // hold Y for 0.6 s in the chord editor = delete this chord
  { const x = down.get('x'), t = nowS(), it = MENU[S.menuIdx]; if (x && !x.ask && t - x.t > .6 && S.screen === 'menu' && S.mlv === 1 && it.k === 'SAVES' && !S.bank && !S.naming && (ctlsOf(it)[S.ctl] || {}).k === 'saves' && saves[S.saveSel] && t < S.replaceUntil && S.slotAsk !== S.saveSel) { x.ask = true; S.slotAsk = S.saveSel; S.replaceUntil = t + 2.5; S.saveMsgUntil = 0 } }   // (Build 78) X held on a kept USER slot: the question turns to X AGAIN TO DELETE · A RENAME
  const d = down.get('y'); if (S.screen === 'chords' && d && S.yDeleted === false && nowS() - d.t > .6) { S.yDeleted = true;
    if (S.slots.length > 1) { cbFill(); S.slots.splice(S.slot, 1); S.orders.splice(S.slot, 1); S.cbars.splice(S.slot, 1); S.slot = Math.min(S.slot, S.slots.length - 1); if (S.slots.length < 2) S.auto = false; /* (Build 78) one chord left: nothing to step */ preview() } } }
/* a held arrow repeats after a third of a second — precise at first, then (held past 1.4 s) more than twice as fast, the way a controller's d-pad
   should feel on long runs (BPM 40 → 240, an effect from 0 to 100) */
function repeats() { holds(); const t = nowS(), slots = S.screen === 'menu' && S.mlv === 1 && MENU[S.menuIdx].k === 'SAVES' && !S.naming;
  for (const [k, d] of down) { if (!['up', 'down', 'left', 'right'].includes(k)) continue; if (d.scr !== S.screen) { d.scr = 0; continue } /* (Build 77) an arrow held since another screen is spent until it is let go: a d-pad punch held through START rolled the menu to QUIT */ const held = t - d.t, roll = S.screen === 'menu' && (k === 'up' || k === 'down'), gap = S.editing && S.editCtl && S.editCtl.pk ? (held > .8 ? .025 : .055) /* (Build 76) flying through the punches */ : slots ? (held > 1.6 ? .014 : held > .8 ? .03 : .07) : roll ? (held > 1.3 ? .02 : held > .7 ? .04 : .07) : (held > 1.4 ? .035 : .08);   // (Build 49, Zac 12-16: "holding up or down on DPAD or joystick should roll through menu options faster") ▲▼ in the menu: ~15, then 25, then 50 a second   // (on the 99 slots: about 70 a second after a second and a half)
    if (held > .33 && t - d.last > gap) { d.last = t; press(k, true) } } }

/* piano hit-testing for touch / mouse in the chord editor */
const PIANO = {x: 20, y: 140, ww: 280 / 15, wh: 56, bw: 11.2, bh: 34, lo: 48};   // two octaves and the closing C: 15 white keys across 280 units
function pianoKeys() { const out = []; let wi = 0; for (let m = PIANO.lo; m <= PIANO.lo + 24; m++) { const black = [1, 3, 6, 8, 10].includes(m % 12);
  if (!black) { out.push({m, black, x: PIANO.x + wi * PIANO.ww, w: PIANO.ww, h: PIANO.wh}); wi++ } else out.push({m, black, x: PIANO.x + wi * PIANO.ww - PIANO.bw / 2, w: PIANO.bw, h: PIANO.bh}) } return out }
function pianoClick(e) {
  const [x, y] = screenPoint(e), ks = pianoKeys();
  const hit = ks.filter(k => k.black).find(k => x >= k.x && x < k.x + k.w && y >= PIANO.y && y < PIANO.y + k.h) || ks.filter(k => !k.black).find(k => x >= k.x && x < k.x + k.w && y >= PIANO.y && y < PIANO.y + k.h);
  if (hit) { S.cursor = PIANO.pin = hit.m; press('a') }   // (Build 67 audit) pin: the key just touched — the view does not move under the finger
}

/* ───────── drawing ───────── */
/* THE SOUND ON THE PLAY SCREENS (Build 76, Zac 12-24: "At the very top of the screen, center, you have the A, B, X, Y ... delete that ... in that same location,
   in a perfect little white rectangle, is have the actual sound ... that top left sound wave visually is so reactive and perfect. That's the one I want on all 4
   screens, just top center in the middle"): the SOUND page's own wave (scopeWave), as tall as the two lines of words either side of it. A tap opens SOUND. */
const LIVE = [133.5, 5.5, 53, 16], STEPS_BOX = [115, 210, 90, 23.5], CORNER_W = 103;   // the frame at the foot, and how wide the words either side of it may run (they keep 4 clear of it)
/* the note the wave locks to: the line's newest, for as long as it can still ring (a BEDS note lasts for bars, and live() lets go of it after a second) */
let waveEv = null; const waveNote = () => { if (!S.playing) return waveEv = null; const at = au.heard(); for (let i = events.length - 1; i >= 0; i--) { const e = events[i]; if (e.t <= at && e.lane === 0) { waveEv = e; break } } return waveEv && at - waveEv.t < 16 ? waveEv : null };   // kept here: events forgets a note after two seconds
function liveGlass() { const [x, y, w, h] = LIVE; hi.rect(x, y, w, h, INK); scopeWave(x, y, w, h, waveNote(), EMB, 1.6, true); hi.frame(x, y, w, h, WHITE) }   // (Zac 12-24: "make the one sound wave inside that new top center box orange, please, inside a white box")
function drawPlay(t, c) {
  // top bar
  /* (Build 62, the Claude Design layout) TOP LEFT: the sound, big; under it its engine and the level, small. TOP RIGHT: the preset, big; under it ▶ and the tempo. */
  const BIG = 1.05, big = (str, xx, yy, al, room) => { const k = Math.min(BIG, room / (hi.textW(str) + (str.length - 1) * .45)); hi.text(str, xx, yy + 3.6 * (BIG - k), {c: WHITE, sc: k, track: .45, align: al, shadow: INK}) };
  big(labPage() ? 'LAB · ' + labPage().name : slotName(S.engine, S.sound[S.engine]), 8, 6, undefined, 120);
  { const ew = hi.text(engLabel(S.engine), 8, 17.5, {c: LIGHT, sc: .5, track: .6, shadow: INK}), lit = Math.round(Math.min(1, ((c && c.m && c.m.rms) || 0) * 1.6) * 16);
    for (let i = 0; i < 16; i++) hi.rect(12 + ew + i * 2, 17.6, 1.2, 3.4, i < lit ? (i < 13 ? LIGHT : EMB) : HD) }   // the level, sixteen cells
  { const bw = hi.text('BPM', W - 8, 18.2, {c: MID, sc: .45, track: .4, align: 'r'}), nw = hi.text(String(S.bpm), W - 10.5 - bw, 17.5, {c: WHITE, sc: .55, track: .4, align: 'r'});
    hi.text(S.playing ? '▶' : '❚', W - 14 - bw - nw, 17.9, {c: S.playing ? EMB : MID, sc: .45, align: 'r'}) }
  if (S.presetName) big(S.presetName, W - 8, 6, 'r', 120);   // (Build 52, Zac 12-16: "top right is reserved for a PRESET NAME DESIGN and BPM") the preset's name; its tempo sits under it (js/scenes.js hudMini), NOTE moved to the bottom right
  liveGlass();   // TOP CENTRE: the sound itself
  /* (Build 75, Zac 12-24: "underneath that base dial showing the volume, whatever punch in is happening should just display there, but no like placeholder stuff.
     Just if B is being held down, show a B. If up on the D-pad is being also pressed, show up on the D-pad and B ... max it out at 3 ... a D-pad with an orange
     light up on whichever direction is being pressed") THE PUNCHES SOUNDING, under the sound's name and its level: a lit button for each of A B X Y, ONE small
     D-pad with its pressed arms lit for the four directions (a diagonal lights two), at most three of them, each with its punch's name beside it while the
     names fit; nothing at all while none sounds. They used to float over the middle of the picture (his 12-24 note: "that text is interfering with the artwork") */
  { const face = ['a', 'b', 'x', 'y'].filter(pkShown), pad = ['up', 'down', 'left', 'right'].filter(pkShown), items = face.map(k => ({k: [k]}));
    if (pad.length) items.push({k: pad, pad: true});
    const show = items.slice(0, 3), sw = S.swirlXY, sc = .5, tr = .6, R = btnR(), y = 28.5, u = 2.3, nameOf = it => it.k.map(k => PUNCH_NAME[pkOf(k)] || '--').join(' · '),
      wOf = s => hi.textW(s, sc) + Math.max(0, s.length - 1) * tr, named = show.reduce((a, it) => a + (it.pad ? 3 * u : 2 * R) + 2.5 + wOf(nameOf(it)) + 5, 0) <= 190;   // three long names: the buttons alone
    let x = 8;
    for (const it of show) {
      if (it.pad) { const cx = x + 1.5 * u; [['', 0, 0], ['up', 0, -1], ['down', 0, 1], ['left', -1, 0], ['right', 1, 0]].forEach(([d, dx, dy]) => { const px = cx + dx * u - u / 2, py = y + dy * u - u / 2;
          hi.rect(px - .4, py - .4, u + .8, u + .8, INK); hi.rect(px, py, u, u, d && it.k.includes(d) ? EMB : d ? MID : DIM) }); x += 3 * u }   // the cross: its middle dark, an arm orange while held
      else { hi.udisc(x + R, y, R, EMB); hi.text(capOf(it.k[0].toUpperCase()), x + R + .1, y - 1.75, {c: INK, sc: .5, align: 'c'}); x += 2 * R }   // a lit button, as on the EFFECTS page
      if (named) x += 2.5 + hi.text(nameOf(it), x + 2.5, y - 1.6, {c: WHITE, sc, track: tr, shadow: INK}); x += 5 }
    if (sw) { x += hi.text('SWIRL', x, y - 1.6, {c: WHITE, sc, track: tr, shadow: INK}) + 2; const cx = x + 3.2; hi.ucirc(cx, y, 3.2, INK, 255); hi.ucirc(cx, y, 2.6, LIGHT); hi.udisc(cx + sw[0] * 2.6, y + sw[1] * 2.6, .9, EMB) } }   // (Build 69) the right stick leaning: SWIRL, and where it leans in a small ring
  if (!S.playing && Math.floor(t * 2) % 2 === 0) { const s = 'SELECT ▶ PLAY';   // (Build 63, Zac 12-17: "I miss our old VHS looking SELECT - PLAY") outlined in black all round, so it reads over the lit planet, the sun and the solid alike
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) hi.text(s, W / 2 + dx, 110 + dy * .5, {c: [0, 0, 0], sc: 1, align: 'c', track: 1});
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) hi.text(s, W / 2 + dx * .5, 110 + dy, {c: [0, 0, 0], sc: 1, align: 'c', track: 1});
    hi.text(s, W / 2, 110, {c: WHITE, sc: 1, align: 'c', shadow: INK, track: 1}) }
  // bottom strip
  hi.veil(0, 210, W, 30);
  /* (Build 62, the Claude Design layout) BOTTOM LEFT: the chord's dots and AUTO small, the chord big under them (Zac 12-17: switch them). BOTTOM RIGHT: the
     direction small, the level big under it. BOTTOM CENTRE: the step and the note over the bar in eight cells — the one sounding orange, the ones played grey. */
  if (notesOn()) { const nn = T.spellNotes(chordNow()), wOf = (s, sc) => hi.textW(s, sc) + Math.max(0, s.length - 1) * .5; let s = nn.join(' '), sc = .55, q = nn.length;
    /* (Build 67 audit) ten or more notes ran into STEP: the list keeps to its corner — smaller letters first, then as many notes as fit and a count of the rest */
    while (sc > .42 && wOf(s, sc) > CORNER_W) sc -= .01; while (q > 1 && wOf(s, sc) > CORNER_W) s = nn.slice(0, --q).join(' ') + ' +' + (nn.length - q);
    hi.text(s, 8, 213.6 + 3.5 * (.55 - sc), {c: EMB, sc, track: .5}) }   // your own NOTES playing: the notes themselves take the dots' place
  else if (!notesRest()) { for (let i = 0; i < S.slots.length; i++) hi.text(i === S.slot ? '●' : '○', 8 + i * 5.5, 213.2, {c: i === S.slot ? EMB : MID, sc: .6});
    { const ax = 10.5 + S.slots.length * 5.5, aw = hi.text('AUTO', ax, 213.8, {c: S.auto ? EMB : DIM, sc: .5, track: .5});
      /* (Build 75, Zac 12-24: "after the word auto on the home screen, you'll need to say hold RT or whatever it is in parentheses next to it") how to turn it on, while it is off
         and there are chords to walk (on a phone the shoulders are the top corners of the screen, named the same) */
      if (!S.auto && S.slots.length > 1) { let hw = '(HOLD ' + capOf(SHOULDERS.r2[0] === 'chord' ? 'RT' : 'RB') + ')'; const tr = hi.scOf(.5) > .5 ? 0 : .5, fits = () => ax + aw + 2.5 + hi.textW(hw, .5) + (hw.length - 1) * tr <= 8 + CORNER_W; if (!fits()) hw = hw.replace('HOLD ', ''); /* (Build 77) eight chords and large letters left no room and the hint was dropped: there it is its short form, (RT) */ if (fits()) hi.text(hw, ax + aw + 2.5, 213.8, {c: DIM, sc: .5, track: tr}) } } }
  big(notesRest() ? '--' : chordName(), 8, 222.5, undefined, 100);   // (Build 69) NOTES with nothing lit rests: no chord is named
  /* (Build 76, Zac 12-24: "that whole thing should be in its own little white rectangle, just to visually separate it from its surrounding information") the step, the note
     and the eight cells in a frame of their own, the twin of the sound's at the top */
  { const LN = lanesNow(), g = LN.grid, on = !!c && c.stepF >= 0, c8 = on ? Math.min(7, Math.floor((c.stepF % g) / g * 8)) : -1, [bx, by, bw, bh] = STEPS_BOX, x0 = bx + 4, iw = bw - 8, st = String(c8 + 1).padStart(2, '0') + '/08', nt = (c && c.note) || '--';
    const tr = hi.scOf(.5) > .5 ? 0 : .5, wOf = q => hi.textW(q, .5) + Math.max(0, q.length - 1) * tr, full = wOf('STEP ' + st) + wOf('NOTE ' + nt) + 3 <= iw;   // where letters are drawn larger they close up; if they still can't fit, the two numbers speak for themselves
    hi.rect(bx, by, bw, bh, INK); hi.frame(bx, by, bw, bh, WHITE);
    hi.text((full ? 'STEP ' : '') + st, x0, by + 4, {c: on ? LIGHT : DIM, sc: .5, track: tr});
    hi.text((full ? 'NOTE ' : '') + nt, x0 + iw, by + 4, {c: c && c.note ? LIGHT : DIM, sc: .5, track: tr, align: 'r'});
    const pw = (iw + 1.2) / 8; for (let i = 0; i < 8; i++) { const h = i % 2 ? 2.5 : 4; hi.rect(x0 + i * pw, by + bh - 4 - h, pw - 1.2, h, i === c8 ? EMB : i < c8 ? [87, 87, 87] : [42, 42, 42]) } }
  /* THE CORNER SHOWS BOTH LAYERS (Build 66, Zac 12-18: "I'm pressing left and right bumper and I'm not seeing that happening. Are those competing
     things?"): they are not — the GROOVE is the rhythm (LT · RT) and the DIRECTION or MACHINE the notes (◀▶), and both always play. So the corner
     always names both, GROOVE · DIRECTION (a machine in orange, as since Build 60, with its DRIFT when there is room), and whichever you just changed
     flashes white */
  { const m = machOn(), tn = nowS(), fl = t0 => tn - (t0 || -9) < .8, gN = S.user ? 'USER' : R.PATTERNS[S.pattern].name, dN = m ? machName(m) : R.DIRECTIONS[S.dir].name, dr = S.life ? 'LIFE ' + S.life : m ? 'LOCKED' : '';
    let tr = .5; const sc = .55, wOf = s => hi.textW(s, sc) + Math.max(0, s.length - 1) * tr, parts = [[gN, fl(S.cfG) ? WHITE : LIGHT], [' · ', MID], [dN, fl(S.cfD) ? WHITE : m ? EMB : LIGHT]];
    if (dr && parts.reduce((a, [s]) => a + wOf(s) + tr, 0) + wOf(' · ' + dr) + tr <= CORNER_W) parts.push([' · ', MID], [dr, m ? EMB : LIGHT]);
    { const over = () => parts.reduce((a, [s]) => a + wOf(s) + tr, 0) - tr > CORNER_W; if (over()) tr = 0; if (over()) parts[1][0] = '·' }   // (Build 67 audit) where the letters are drawn larger the two names could reach NOTE: they close up first
    let x = W - 8 - parts.reduce((a, [s]) => a + wOf(s) + tr, 0) + tr; for (const [s, col] of parts) { hi.text(s, x, 213.8, {c: col, sc, track: tr}); x += wOf(s) + tr } }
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
  /* (Build 67 audit) the beat is counted in the tempo's own ticks, not in the arp's steps: on RATE HALF and DOUBLE the four lights ran at half and double speed */
  const per = st.grid === 12 ? 3 : 4, stepDur = st.dur || beatDur / per, mul = R.RATES[S.rate].mul, tk = (st.n * mul) % st.grid + Math.min(.999, (at - st.t) / stepDur) * mul;
  return {step: st.n, beat: Math.floor(tk / per), ph: Math.min(.999, (tk % per) / per), ev: ev && at - ev.t < 1 ? ev : null, on: true, beats: Math.ceil(st.grid / per)};
}
function drawMenu(t) {
  hi.rect(0, 0, W, H, BG);   // (Build 62, the menu law) a clean ground: no world behind the menu
  const L = live(), it = S.menuIdx;
  const cs = ctlsOf(MENU[it]); if (S.mlv > 0 && cs.length && S.ctl >= cs.length) { S.ctl = 0; S.editing = false }   // (Build 73) the control you were on is gone with its sound: the page's first one takes the focus
  const cc = cs[S.ctl], inPage = S.mlv > 0 && !!cc;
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
    const c = sel ? WHITE : LIGHT;   /* (Build 67 audit) DIRECTION no longer greys under a machine: the page holds that machine's DRIFT and VARIATION */
    menuIcon(m.k, 20.5, cy, sel ? EMB : c); hi.text(nm, 28.75, menuY(i), {c, sc: .714, track: .45}); });
  /* THE PANEL: a 1-unit border and fine corner brackets; it never moves, only its inside changes */
  { const x0 = PX - 4, y0 = PY - 4, x1 = PX + PW + 4, y1 = PY + PH + 4, k = 4.5, inP = S.mlv >= 1;   // (Build 68) the frame lights orange while you are inside the page (after ▶ or A from the list), so you always know whether the arrows move the list or the page
    hi.frame(x0, y0, x1 - x0, y1 - y0, inP ? EMB : HD);
    for (const [x, y, dx, dy] of [[x0, y0, 1, 1], [x1 - .5, y0, -1, 1], [x0, y1 - .5, 1, -1], [x1 - .5, y1 - .5, -1, -1]]) { hi.uline(x, y, x + dx * k, y, inP ? EMB : BRK); hi.uline(x, y, x, y + dy * k, inP ? EMB : BRK) } }
  S.field = inPage && cc ? S.ctl : -1; if (MENU[it].k === 'RANGE' && inPage) S.octSel = Math.min(2, S.ctl); if (!(inPage && MENU[it].k === 'ENGINE')) S.hov = null;   // (Build 69) away from the ENGINE page its cursor is let go: back on it, it starts on your sounds
  if (MENU[it].k === 'SAVES' && !inPage) { S.bank = 1; S.recipe = false }   // (Build 61, Zac 12-17: "when you hover over presets [it] should always show and lead with FACTORY, not USER")
  for (const q in chipHalf) delete chipHalf[q]; legends.length = 0;
  if (S.pickList) pgPickList(); else ({RESET: pgReset, ENGINE: pgEngine, CHORDS: pgNotesChanges, SOUND: pgSound, EFFECTS: pgEffects, PATTERN: pgPattern, DIRECTION: pgDirection, RANGE: pgRange, TEMPO: pgTempo, DRUMS: pgDrums, SAVES: pgSaves, EXPORT: pgExport, BUTTONS: pgButtons, VISUAL: pgVisual, ARCADE: pgArcade, LAB: pgLab, ABOUT: pgAbout, QUIT: pgQuit})[MENU[it].k](L, t);
  /* the control you are on: a white frame (BOX GLOW); a chooser box wears ◀ ▶ at its ends (see chips); the hint below says what ◀▶ and A do */
  /* (Build 66) on a list (the engines, the sounds) the frame sits on the picked row, not round the whole list */
  if (inPage && cc && !cc.noFrame && !S.pickList) { const [bx, by, bw, bh] = cc.box(), fb = S.editing && cc.panel ? [4.5, 79, PW - 9, 99] : cc.row && !(cc.k === 'cbars' && cbMixed) && cc.row.at() >= 0 && cc.row.at() < cc.row.n() ? cc.row.rect(cc.row.at()) : cc.grid && cc.k === 'pick' ? cellBox(cc, Math.max(0, cc.get())) : [bx, by, bw, bh]; hi.frame(PX + fb[0], PY + fb[1], fb[2], fb[3], S.editing ? EMB : WHITE); const lg = legends.find(q => Math.abs(q.x - PX - bx) < .5 && Math.abs(q.y - PY - by) < .5); if (lg) lg.draw(true) }   // (Build 62) a legend keeps its gap in the focus frame   // (Zac 12-16: one neat line — white while moving, orange while grabbed)   // (2.43) moving = white · grabbed = orange
  hi.uline(0, 220, W, 220, HAIR);
  { const say = t < S.toastUntil && !!S.toast; if (say) hi.text(S.toast, 160, 227.6, {c: EMB, sc: .67, track: .5, align: 'c'}); else hintBar(hintOf(MENU[it]), 230, inPage ? PX : 16.5, inPage ? PX + PW : PX - 6) }
}
/* THE MENU ICONS (2.22, Zac 12-15: "make every icon TE level"). One system: every icon sits in the same 8 × 8 box, drawn with the same
   single stroke, plain geometry only, and each carries ONE solid accent — the part that says what it is (an arrowhead, a key, a weight). */
function menuIcon(k, x, y, c) { const g = hi.pen(c, 255, hi.lw * 1.2), P = Math.PI, F = [];   // F: the solid accents, filled after the strokes
  const dot = (px, py, r) => { g.moveTo(px + r, py); g.arc(px, py, r, 0, P * 2) }, fdot = (px, py, r) => F.push(f => { f.moveTo(px + r, py); f.arc(px, py, r, 0, P * 2) });
  const tri = (ax, ay, bx, by, cx2, cy2) => F.push(f => { f.moveTo(ax, ay); f.lineTo(bx, by); f.lineTo(cx2, cy2); f.closePath() }), box = (bx, by, w, h) => F.push(f => f.rect(bx, by, w, h));
  const head = (px, py, ang, len, wid) => { const ux = Math.cos(ang), uy = Math.sin(ang); tri(px, py, px - ux * len - uy * wid, py - uy * len + ux * wid, px - ux * len + uy * wid, py - uy * len - ux * wid) };   // a solid arrowhead pointing along ang
  g.beginPath();
  if (k === 'RESET') { const e = -P * .5; g.arc(x, y, 3.3, -P * .12, e + P * 2 - .05); head(x + 1.6, y - 3.3, 0, 1.8, 1.25) }                                    // ↻ round, its head solid at the top, pointing on
  else if (k === 'WORLD' || k === 'EFFECTS') { const tl = -.28, rx = 4, ry = 1.3, at = a => [x + Math.cos(tl) * rx * Math.cos(a) - Math.sin(tl) * ry * Math.sin(a), y + Math.sin(tl) * rx * Math.cos(a) + Math.cos(tl) * ry * Math.sin(a)];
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
  else if (k === 'ENGINE' || k === 'LAB') { g.moveTo(x - 1.4, y - 4); g.lineTo(x - 1.4, y - 1); g.lineTo(x - 4, y + 3.6); g.lineTo(x + 4, y + 3.6); g.lineTo(x + 1.4, y - 1); g.lineTo(x + 1.4, y - 4); g.moveTo(x - 2.4, y - 4); g.lineTo(x + 2.4, y - 4) }   // a flask — ENGINE's now (Build 66, Zac 12-18: "maybe the beaker is cooler"); the ringed world above is kept, unused
  else if (k === 'ARCADE') { g.moveTo(x + 4.4, y + 1.4); g.ellipse(x, y + 1.4, 4.4, 1.7, 0, 0, P * 2); F.push(f => { f.moveTo(x + 2.3, y + .5); f.arc(x, y + .5, 2.3, 0, P, true); f.closePath() }) }   // a saucer, its dome solid
  else if (k === 'QUIT') { g.arc(x, y + .4, 3.3, -P * .3, P * 1.3); box(x - .55, y - 4, 1.1, 3.9) }   // the power mark, its stem solid
  g.stroke();
  if (F.length) { g.fillStyle = g.strokeStyle; g.beginPath(); F.forEach(fn => fn(g)); g.fill() } }
/* a hint line is drawn AND remembered, so a finger or the mouse can press what it says: "A LOAD" is a button, "◀▶ SLOT" is two (Zac 12-16:
   everything on the screen answers to touch) */
const hints = [];
A.hints = () => hints.map(h => ({s: h.s, cut: h.cut || 0}));   // (Build 66) for the tests: what the bottom line says, and how much of it had to go
function hint(s, x, y, o) { const w = hi.text(s, x, y, o); hints.push({s, y, x0: o && o.align === 'c' ? x - w / 2 : o && o.align === 'r' ? x - w : x}) }
/* (Build 62, the menu law) THE HINT BAR: "A LOAD · B BACK" drawn as buttons and words — arrows as a d-pad, A a filled orange disc, B X Y
   outlined discs, the rest as small keys — centred, 11 apart; every hint stays a button for a finger or the mouse */
const btnR = () => hi.scOf(.5) > .5 ? 4.15 : 3.75;   // (Build 64) a button's ring: a little roomier where the letter is drawn bigger (a small screen), so the letter sits centred with air round it
function btnGlyph(k, x, cy) {   // draws the button for key word k with its left edge at x; returns its width
  const kc = capOf(k);   // (Build 79) on a computer it wears the key that plays it
  if (/^[▲▼◀▶]+$/.test(k)) { const g = hi.pen(LIGHT), r = 4.2, a = 1.35; g.beginPath(); g.moveTo(x + r - a, cy - r); g.lineTo(x + r + a, cy - r); g.lineTo(x + r + a, cy - a); g.lineTo(x + 2 * r, cy - a); g.lineTo(x + 2 * r, cy + a); g.lineTo(x + r + a, cy + a); g.lineTo(x + r + a, cy + r); g.lineTo(x + r - a, cy + r); g.lineTo(x + r - a, cy + a); g.lineTo(x, cy + a); g.lineTo(x, cy - a); g.lineTo(x + r - a, cy - a); g.closePath(); g.stroke(); /* (Build 66, Zac 12-18: "MY D PAD on the sub menu screen fail to show which direction to click") the arms to press are filled */ if (k.includes('▲')) hi.rect(x + r - a, cy - r, 2 * a, r - a, LIGHT); if (k.includes('▼')) hi.rect(x + r - a, cy + a, 2 * a, r - a, LIGHT); if (k.includes('◀')) hi.rect(x, cy - a, r - a, 2 * a, LIGHT); if (k.includes('▶')) hi.rect(x + r + a, cy - a, r - a, 2 * a, LIGHT); return 2 * r }
  if (k === 'A' || k === 'B' || k === 'X' || k === 'Y') { const r = btnR(); if (k === 'A') hi.udisc(x + r, cy, r, EMB); else hi.ucirc(x + r, cy, r, LIGHT); hi.text(kc, x + r + .1, cy - 1.75, {c: k === 'A' ? INK : LIGHT, sc: .5, align: 'c'}); return 2 * r }
  const w = hi.textW(kc, .5) + 5; hi.frame(x, cy - 3.5, w, 7, LIGHT); hi.text(kc, x + w / 2, cy - 1.75, {c: LIGHT, sc: .5, align: 'c'}); return w }
/* WHERE THE BOTTOM LINE STANDS (Build 66, Zac 12-18: "they should probably be under the text ... choose and open all the way left. And then when you
   select a menu, put as many of the text options as you can with the right side of the page framing out its paragraph space"): it starts at x0 and
   stays inside x1 — on the list, under the list from its left edge; on a page, inside the page's frame from its left edge. When it is too long the gaps
   close up first, then MOVE goes (the arrows explain themselves), then the last words */
function hintBar(s, cy, x0 = 6, x1 = 314) { let segs = s.split(' · ').map(seg => { const sp = seg.indexOf(' '), k = sp > 0 ? seg.slice(0, sp) : seg, w = sp > 0 ? seg.slice(sp + 1) : ''; return {k, w} }), keyed = q => /^([▲▼◀▶]+|A|B|X|Y|L|R|LB|RB|LT|RT|START|SELECT)$/.test(q.k);
  segs.forEach(q => { const t = q.w.split(' '); if (t.length > 1 && keyed({k: t[0]})) { q.g2 = t[0]; q.w = t.slice(1).join(' ') } });   // (Build 78) a second button inside one hint, drawn as a button too: LB RB CHORD, HOLD Y DELETE (the chord editor's lines)
  const tw = q => hi.textW(q.w, .67) + (q.w.length - 1) * .5, gw = q => keyed(q) ? (/^[▲▼◀▶]+$/.test(q.k) ? 8.4 : /^[ABXY]$/.test(q.k) ? 2 * btnR() : hi.textW(capOf(q.k), .5) + 5) : hi.textW(q.k, .67) + (q.k.length - 1) * .5;
  const g2w = q => q.g2 ? (keyed(q) ? 2 : 3) + gw({k: q.g2}) : 0, wid = q => keyed(q) || q.g2 ? gw(q) + g2w(q) + (q.w ? 4 + tw(q) : 0) : gw(q) + (q.w ? 3 + tw(q) : 0); let gap = 11, cut = 0; const total = () => segs.reduce((a, q) => a + wid(q), 0) + gap * (segs.length - 1);
  while (total() > x1 - x0 && gap > 6) gap -= .5;
  while (total() > x1 - x0 && segs.length > 1) { const mv = segs.findIndex(q => q.k === '▲▼◀▶' && q.w === 'MOVE'); segs.splice(mv >= 0 ? mv : segs.length - 1, 1); cut++ }
  let x = x0; const h = {s, y: cy - 4, segs: [], cut};
  for (const q of segs) { const x0 = x; let xm; if (keyed(q) || q.g2) { x += keyed(q) ? btnGlyph(q.k, x, cy) : hi.text(q.k, x, cy - 2.35, {c: LIGHT, sc: .67, track: .5}); xm = x; if (q.g2) x += (keyed(q) ? 2 : 3) + btnGlyph(q.g2, x + (keyed(q) ? 2 : 3), cy); if (q.w) { x += 4; x += hi.text(q.w, x, cy - 2.35, {c: LIGHT, sc: .67, track: .5}) } }
    else { x += hi.text(q.k + (q.w ? ' ' + q.w : ''), x, cy - 2.35, {c: LIGHT, sc: .67, track: .5}) }
    h.segs.push({x0, x1: x, k: q.k, k2: keyed(q) && q.g2 ? q.g2 : undefined, xm}); x += gap }
  hints.push(h) }
function hintTap(x, y) { for (const h of hints) { if (h.segs) { if (y < h.y - 4 || y > h.y + 12) continue; for (const g of h.segs) { if (x < g.x0 - 3 || x > g.x1 + 3) continue; const k = g.k2 && x > g.xm + 1 ? g.k2 : g.k, mid = (g.x0 + g.x1) / 2;
        if (k === '◀▶') tapKey(x < mid ? 'left' : 'right'); else if (k === '▲▼' || k === '▲▼◀▶') tapKey(y < h.y + 4 ? 'up' : 'down'); else { const key = {A: 'a', B: 'b', X: 'x', Y: 'y', SELECT: 'select', START: 'start', LB: 'l', RB: 'r', LT: 'l2', RT: 'r2', '◀': 'left', '▶': 'right', '▲': 'up', '▼': 'down'}[k]; if (key) tapKey(key) } return true } continue }
    if (y < h.y - 4 || y > h.y + 11) continue; let at = 0;
    for (const seg of h.s.split(' · ')) { const x0 = h.x0 + at * 6, wd = seg.length * 6; at += seg.length + 3; if (x < x0 - 3 || x > x0 + wd + 3) continue; const k = seg.split(' ')[0];
      if (k === '◀▶') tapKey(x < x0 + wd / 2 ? 'left' : 'right'); else if (k === '▲▼') tapKey(x < x0 + wd / 2 ? 'up' : 'down'); else { const two = /^(LB RB|LT RT) /.test(seg + ' '), key = two ? (x < x0 + 15 ? 'l' : 'r') + (k === 'LT' ? '2' : '') : {A: 'a', B: 'b', X: 'x', Y: 'y', SELECT: 'select', START: 'start', LB: 'l', RB: 'r', LT: 'l2', RT: 'r2'}[k]; if (key) tapKey(key) }   // (Build 67 audit) the shoulders a plain line names are buttons too; of a pair, the one under the finger (the left one up to the gap between them)
      return true } } return false }
function label(s, y, c) { hi.text(s, PC, y, {c: c || WHITE, align: 'c', track: 1}) }
/* the current choice between its two neighbours; `on` = this is what ◀▶ turns right now (it wears the orange mark) */
/* A TRIANGLE AT EACH END (2.38.2): a box that can be changed wears an orange triangle at its far left and far right, and a click there (or anywhere
   left or right of the word) steps it. Where there are only buttons the arrows show on the open box alone; where the glass can be clicked or
   touched they always show. ◀ and ▶ are the hint line's own marks, always orange.
   BUTTONS ONLY — a device with its own buttons, or the screen alone with a controller — only the open box wears
   them (the one ◀▶ turn right now). ON A COMPUTER OR A PHONE the glass itself can be clicked or touched, so every box that can be changed
   wears them, open or not. (The screen alone — body.full — is VISUAL's FULL SCREEN since Build 61; a controller no longer switches it;
   a phone's Back key also arrives as a button, which is why a button alone does not make it buttons-only.)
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
function rowBpm(y, bpm, sel, pre, dx) { dx = dx || 0; const w = hi.text(String(bpm), PX + 171.5 - dx, y, TX(sel ? WHITE : LIGHT, {align: 'r', track: .45})); hi.text('BPM', PX + 173 - dx, y + 1.5, {c: MID, sc: .5, track: .3}); if (pre) hi.text(pre, PX + 166 - dx - w, y, TX(MID, {align: 'r', track: .45})); return w + (pre ? hi.textW(pre, .714) + pre.length * .45 + 5 : 0) }
function scrollBar(top, n, rows) { rows = rows || SAVE_ROWS; const ty = PY + SAVE_Y - 2.5, th = rows * SAVE_ROW, bh = Math.max(6, th * rows / Math.max(n, rows)), by = ty + (th - bh) * top / Math.max(1, n - rows); hi.uline(PX + 193, ty, PX + 193, ty + th, HAIR); hi.rect(PX + 192.5, by, 1, bh, LIGHT) }
const fitW = (s, w, sc, tr) => { sc = sc || .714; tr = tr == null ? .45 : tr; while (s.length > 1 && hi.textW(s, sc) + (s.length - 1) * tr > w) s = s.slice(0, -1); return s };
function chips(names, sel, y, on, dim) { const n = names.length, w = hi.textW(names[sel]) + names[sel].length - 1; label(names[sel], y, dim ? DIM : on === false ? LIGHT : WHITE);
  if (on !== false && !dim) { hi.uline(PC - w / 2, y + 9.5, PC + w / 2, y + 9.5, EMB) }
  sideArrows(PX + 7, PX + PW - 7, y, on !== false && !dim);
  chipHalf[Math.round(y - PY)] = w / 2;
 }   // (2.36: no neighbours either side — just the choice)
/* a dial: a 270° sweep, 5 straight up (the detent tick), the value in orange when it's the one being turned */
// shown: what to print under it (the drum FILTER prints LO 4 / HI 3 / 0)
function dial(x, y, r, v10, name, on, shown, mode, cmp) { const a0 = Math.PI * .75, a1 = a0 + Math.PI * 1.5, av = a0 + (a1 - a0) * v10 / 10, top = Math.PI * 1.5;
  hi.ucirc(x, y, r, HD, 255, a0, a1); if (mode === 'bi') { if (Math.abs(av - top) > .01) hi.ucirc(x, y, r, EMB, 255, Math.min(top, av), Math.max(top, av)) } else if (av > a0 + .01) hi.ucirc(x, y, r, EMB, 255, a0, av);   // the value arc: the one accent (the design)
  if (mode) hi.uline(x, y - r - 2.5, x, y - r - 1, MID);
  { const c = mode === 'bi' ? Math.abs(av - top) > .01 : av > a0 + .01; hi.udisc(x, y, r * .56, c ? EMB : HG); hi.udisc(x + Math.cos(av) * r, y + Math.sin(av) * r, 1.9, c ? EMB : HG) }   // (Build 81, Zac 12-26: "the Saturn orbital knob art that we use for evolution ... I like that instead of the dial artwork for everything") no needle: a planet, and its moon on the arc where the value is; at nothing, both are grey
  const dn = cmp ? 4.2 : 6.5, dv = cmp ? 11.6 : 16.5, ts = cmp ? {align: 'c', sc: .6, track: hi.scOf(.6) > .6 ? .2 : .55 /* (Build 67 audit) closer letters where they are drawn larger: SUSTAIN and VIBRATO stay inside their frame */} : {align: 'c'};   // (Build 66) compact: two rows of dials on one page
  hi.text(name, x, y + r + dn, TX(on ? WHITE : LIGHT, ts)); hi.text(shown != null ? String(shown) : String(v10), x, y + r + dv, TX(on && S.editing ? EMB : WHITE, ts)) }   // (Build 62) name and value one style
/* (Build 79) a dial moved by EVOLUTION glides to where the sound is, about a twentieth of a second behind it; at once when it is let go or taken in hand */
const GLIDES = {}; function dialGlide(id, to, snap) { const t = performance.now(), g = GLIDES[id]; if (snap || !g || t - g.t > 400) { GLIDES[id] = {v: to, t}; return to } g.v += (to - g.v) * (1 - Math.exp(-(t - g.t) / 50)); g.t = t; return g.v }
/* (Build 79, Zac 12-26: EVOLUTION must stand out from the other seven) the planet dial began here (Build 81: every dial has it); what sets EVOLUTION apart now is its name in orange, in the eighth place */
function evoKnob(x, y, r, v, on) { const a0 = Math.PI * .75, a1 = a0 + Math.PI * 1.5, av = a0 + (a1 - a0) * v / 100, ts = {align: 'c', sc: .6, track: hi.scOf(.6) > .6 ? .2 : .55};
  const R = r * .56; hi.ucirc(x, y, r, HD, 255, a0, a1); if (v) hi.ucirc(x, y, r, EMB, 255, a0, av); hi.udisc(x, y, R, v ? EMB : HG); hi.udisc(x + Math.cos(av) * r, y + Math.sin(av) * r, 1.9, v ? EMB : HG);
  hi.text('EVOLUTION', x, y + r + 4.2, TX(EMB, ts)); hi.text(v ? v + '%' : 'OFF', x, y + r + 11.6, TX(on && S.editing ? EMB : WHITE, ts)) }
/* small hairline pictures of the three worlds */
/* the dodecahedron's twenty corners and thirty edges (the LEAD icon, Build 62) */
const DODECA_V = (() => { const f = (1 + Math.sqrt(5)) / 2, g = 1 / f, v = []; for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) v.push([x, y, z]);
  for (const a of [-1, 1]) for (const b of [-1, 1]) { v.push([0, a * g, b * f]); v.push([a * g, b * f, 0]); v.push([a * f, 0, b * g]) } return v })();
const DODECA_E = (() => { const e = [], d = 2 / ((1 + Math.sqrt(5)) / 2); for (let i = 0; i < 20; i++) for (let j = i + 1; j < 20; j++) if (Math.abs(Math.hypot(DODECA_V[i][0] - DODECA_V[j][0], DODECA_V[i][1] - DODECA_V[j][1], DODECA_V[i][2] - DODECA_V[j][2]) - d) < 1e-6) e.push([i, j]); return e })();
/* (Build 65, Zac 12-18: "the lead has the appropriate logo size. But the icon for like base is too small ... bulk up that art size for beds and base")
   BASS's planet and BEDS's sun are flat, wide drawings: in a card they are drawn half as large again, so all three fill their boxes alike */
const ICON_BULK = [1.5, 1.5, 1];
/* (Build 73, Zac 12-22: "whatever box artwork is around the like sunset planet art, it's like glitchy and inconsistent, like the birds like glitch, and like the
   orbiting ring on Saturn goes outside of the box") drawn at its own size (k) straight on the screen's pixels, so its lines are as sharp as the box around it;
   everything stays inside 20 × k of the middle; what goes behind the planet is hidden by it, never switched off */
function iconWorld(e, cx, cy, t, L, lit, k) { k = k || 1; const c1 = lit ? HL : HG, c2 = lit ? HG : HD, TAU = Math.PI * 2;
  if (e === 0) { const R = 9 * k, a = t * 1.1, moon = () => hi.udisc(cx + Math.cos(a) * 19 * k, cy + Math.sin(a) * 4.2 * k, .9 * k, lit ? EMB : c2);   // its moon goes round outside the ring, on the ring's own tilt
    if (Math.sin(a) < 0) moon(); hi.uellipse(cx, cy, 15.5 * k, 3.4 * k, c2, 'back'); hi.udisc(cx, cy, R, [0, 0, 0]); hi.ucirc(cx, cy, R, c1);
    for (const dy of [-5.5, 5.5]) { const hw = Math.sqrt(81 - dy * dy) * k - .6; hi.uline(cx - hw, cy + dy * k, cx + hw, cy + dy * k, c2) }
    hi.uellipse(cx, cy, 15.5 * k, 3.4 * k, c1, 'front'); if (Math.sin(a) >= 0) moon() }
  else if (e === 1) { const R = 9 * k, Y = cy + 6 * k, oc = lit ? EMB : c1, od = lit ? EMB : c2;   // the sun on the sea, a small flock wheeling above it, never across it: the far birds small and dim, the near ones large and bright
    for (let q = 0; q < 6; q++) { const a = t * .5 + q * TAU / 6 + Math.sin(q * 2.1) * .12, d = (Math.sin(a) + 1) / 2, r = 1 + Math.sin(q * 1.7 + t * .5) * .05, w = (1.1 + .8 * d) * k, bx = cx + Math.cos(a) * 16 * r * k, by = Y - 14.6 * k + Math.sin(a) * 3.6 * r * k,
      up = w * (.3 + .6 * Math.sin(t * 5 + q * 1.9) * (.55 + .45 * Math.sin(t * .7 + q))), c = lit ? mixC(HG, HL, d) : c2; hi.uline(bx - w, by - up, bx, by, c); hi.uline(bx, by, bx + w, by - up, c) }   // each wingbeat a smooth wave
    hi.ucirc(cx, Y, R, oc, 255, Math.PI, TAU); for (const y of [2.5, 5.5]) { const hw = Math.sqrt(81 - y * y) * k - .4; hi.uline(cx - hw, Y - y * k, cx + hw, Y - y * k, od) }
    hi.uline(cx - 19 * k, Y + .25, cx + 19 * k, Y + .25, c1); for (const y of [3, 6]) hi.dash(cx - (14 - y) * k, Y + y * k, cx + (14 - y) * k, Y + y * k, c2, 255, 3, 3) }
  else { const r = 20 * k; hi.ucirc(cx, cy, r, lit ? HL : c2); hi.rect(cx, cy - r - 3 * k, .5, 3 * k, lit ? EMB : c2);
    /* THE DODECAHEDRON (Build 62, Zac 12-17 on the artifact: "maybe more like a dodecahedron or something simpler octahedron" — the tesseract
       came first and did not land): twelve pentagons turning in the ring, the edges facing you orange, the far ones dim, so it reads as a solid (Build 73: an edge turns from one to the other gradually) */
    const a = t * .5, ca = Math.cos(a), sa = Math.sin(a), ct = Math.cos(.5), st = Math.sin(.5), s = 8 * k, near = lit ? EMB : c1, back = lit ? HG : c2;
    const V = DODECA_V.map(([x, y, z]) => { const x1 = x * ca + z * sa, z1 = -x * sa + z * ca, y1 = y * ct - z1 * st, z2 = y * st + z1 * ct; return [cx + x1 * s, cy + y1 * s, z2] });
    for (const [i0, i1] of DODECA_E.slice().sort((p, q) => V[p[0]][2] + V[p[1]][2] - V[q[0]][2] - V[q[1]][2])) hi.uline(V[i0][0], V[i0][1], V[i1][0], V[i1][1], mixC(back, near, clamp(.5 + (V[i0][2] + V[i1][2]) * .8, 0, 1))) }
}
/* a ledger row: label ········· value */
function ledger(k, v, y, hot) { hi.text(k, PX + 8, y, {c: MID}); const lw = hi.textW(k) + 4, vw = hi.textW(v) + 4; hi.dash(PX + 8 + lw, y + 5, PX + PW - 8 - vw, y + 5, HD, 255, 1, 3); hi.text(v, PX + PW - 8, y, {c: hot ? WHITE : DIM, align: 'r'}) }
/* (Build 62, the menu law · 01-Reset) how far each thing RESET touches is from home, as an angle from 12 o'clock */
const grooveDirty = () => S.pattern !== 0 || S.user || S.dir !== 0 || S.rate !== 1 || S.gate !== 5 || S.swing !== 0 || S.shape.some(en => en.some(sh => sh.some((v, k) => v !== SHAPE_DEF[k])));
const fxCount = () => Object.values(au.wets).filter(w => w !== 0).length + S.dfx.filter(v => v).length + Object.keys(AU.FXP_DEF).filter(k => au.fxp[k] !== AU.FXP_DEF[k]).length + Object.values(au.evo).filter(v => v).length;   // (Build 69) the levels and dials EFFECTS sets, its six EVOLUTIONs and the drum knobs
/* (Build 66, the RESET handoff) each setting is a ship on an orbit notched once per value it can take; the ship sits as many notches clockwise of 12 o'clock
   as the setting is steps from home — θ = position / steps × 360° */
const rsSteps = () => ({fx: Object.keys(au.wets).length + Object.keys(AU.FXP_DEF).length + Object.keys(au.evo).length + DRUM_KNOBS.length + 1, cx: 8, gr: 7, key: 12, dr: 4});
function resetAngles() { const st = rsSteps(), rg = recRange(), /* (Build 67 audit) THE MAP COUNTS EVERYTHING RESET CHANGES, each on the ship that names it. GROOVE + DIALS, six things as before: the groove · the direction with its METER, CHANCE, GHOSTS, DRIFT and VARIATION · rate · gate · swing · the dials with LEVEL, VOICE and RANGE. DRUMS: off with its level or its mute away is one notch out. */
    gd = [S.pattern !== 0 || S.user || S.plen !== 1, S.dir !== 0 || !!S.poly || !!S.chance || !!S.ghost || !!S.ghost2 || !!S.dyn || !!S.life || S.machSeed !== 1 || S.take !== 1, S.rate !== 1, S.gate !== 5, S.swing !== 0, S.shape.some(en => en.some(sh => sh.some((v, k) => v !== SHAPE_DEF[k]))) || !!S.level || S.mono.some((row, e) => row.some((v, s) => v !== monoDef(e, s))) || [0, 1, 2].some(k => S.octs[k] !== (rg[k] === undefined ? null : rg[k])) || !!S.bass || S.bassSnd !== 11 || S.bmv !== 2 || !!S.bln /* (Build 77) RANGE's BASS with its sound, MOVES and LINE: RESET changed them and the map read 00 */].filter(Boolean).length,
    pos = {fx: Math.min(st.fx - 1, fxCount()), cx: clamp(S.cx - 1, 0, 7), gr: gd, key: 0, dr: S.drums ? clamp(S.drumLv + 1, 1, 3) : S.drumLv !== 1 || S.drumMute ? 1 : 0}, o = {};
  for (const k in pos) o[k] = pos[k] / st[k] * Math.PI * 2; return o }
/* RESET (Build 66, Zac 12-18: "do your best to integrate these visual systems into a new reset page ... reset is the only button. You just click A and it
   happens" · "box off and make sure the spacing is good on that whole bottom row" · "the orange lines with all the spaceships could be thinner so the
   spaceships stick out more"), after his Claude Design handoff (Claude Design/RESET/Reset Claude Design OG): a planetary map. The planet is the button
   and the only glow; each thing RESET touches is a ship on its own notched orbit — EFFECTS + KNOBS (manta), COMPLEXITY (ufo), GROOVE + DIALS (jet),
   CHORDS KEY TEMPO (satellite: reset never moves it, so it stays home, muted, in a dashed box) and DRUMS (probe). Home is 12 o'clock; a ship off
   home sits clockwise, orange, locked in brackets, with a fine trail. A flies every ship home counter-clockwise, each in time with its own arc
   (the longest ~0.6 s), the numbers counting down live; each turns white as it lands, then the glow fades. No words on the map: the corners hold
   numbers only (orbit size and angle · arc home · ships away · total arc), (Build 69) no key under it: the map alone. */
const RS_ORB = [['fx', 87], ['cx', 73], ['gr', 60], ['key', 48], ['dr', 37]], RS_DUR = .6, RS_Z = 1.25, RS_CY = 93, RS_K = .9, RS_R = 24.5;   // (Build 69) each orbit's half-width (spaced wider going out), the ships' and button's scale, the centre's height, the orbits' tilt (height ÷ width), the globe
const mixC = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
/* the five ships, exactly the handoff's shapes: nose up on a 20 × 20 box about 0,0, solid with BG cut-outs; s = logical units per box unit */
function rsShip(k, x, y, rot, c, s) { const g = hi.ctx, TAU = Math.PI * 2; g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s); g.lineCap = 'butt';
  const ink = col => { hi.pen(col); g.fillStyle = g.strokeStyle }, disc = (px, py, r) => { g.beginPath(); g.arc(px, py, r, 0, TAU); g.fill() },
    poly = p => { g.beginPath(); for (let i = 0; i < p.length; i += 2) if (i) g.lineTo(p[i], p[i + 1]); else g.moveTo(p[i], p[i + 1]); g.closePath(); g.fill() },
    seg = (w, ...p) => { g.lineWidth = w; g.beginPath(); for (let i = 0; i < p.length; i += 4) { g.moveTo(p[i], p[i + 1]); g.lineTo(p[i + 2], p[i + 3]) } g.stroke() };
  ink(c);
  if (k === 'fx') { g.beginPath(); g.moveTo(0, -6.8); g.bezierCurveTo(3.2, -6.8, 5.4, -2.4, 8.8, 3); g.lineTo(6.2, 3.8); g.bezierCurveTo(4.2, 1.8, 2.4, 1.6, 1.3, 2.6); g.lineTo(0, 7.6); g.lineTo(-1.3, 2.6);
    g.bezierCurveTo(-2.4, 1.6, -4.2, 1.8, -6.2, 3.8); g.lineTo(-8.8, 3); g.bezierCurveTo(-5.4, -2.4, -3.2, -6.8, 0, -6.8); g.closePath(); g.fill(); ink(BG); disc(0, -2.6, 1.2) }   // manta
  else if (k === 'cx') { disc(0, 0, 7); ink(BG); disc(0, 0, 3.6); for (let q = 0; q < 6; q++) disc(5.3 * Math.cos(q * Math.PI / 3), 5.3 * Math.sin(q * Math.PI / 3), .7); ink(c); disc(0, 0, 2.2) }   // ufo
  else if (k === 'gr') poly([0, -8.5, 1.3, -4.5, 1.3, -1.2, 7.8, 3.6, 7.8, 5.2, 1.3, 3.2, 1.1, 5.4, 3.8, 7.6, 3.8, 8.4, 0, 7.6, -3.8, 8.4, -3.8, 7.6, -1.1, 5.4, -1.3, 3.2, -7.8, 5.2, -7.8, 3.6, -1.3, -1.2, -1.3, -4.5]);   // jet
  else if (k === 'key') { g.fillRect(-2.6, -4.2, 5.2, 8.4); g.fillRect(-9.4, -2.8, 5, 5.6); g.fillRect(4.4, -2.8, 5, 5.6); seg(1.2, -4.4, 0, -2.6, 0, 2.6, 0, 4.4, 0); seg(1, 0, -4.2, 0, -7.8); disc(0, -8.3, 1.1);
    ink(BG); seg(.7, -6.9, -2.8, -6.9, 2.8, 6.9, -2.8, 6.9, 2.8); g.fillRect(-1.2, -1.6, 2.4, 2.4) }   // satellite
  else { poly([0, -8.4, 1.7, -1.7, 8.4, 0, 1.7, 1.7, 0, 8.4, -1.7, 1.7, -8.4, 0, -1.7, -1.7]); disc(0, 0, 3.2); ink(BG); disc(0, 0, 1.5) }   // probe
  g.restore() }
function pgReset() {
  /* (Build 69) a small planetary system, minimal and real: a turning globe (a few lines of latitude and longitude), five co-planar orbits seen a little from above,
     spaced wider going out, each ship parked as far round its orbit as its setting is from home; on A they fly home, the inner ones faster (Kepler). One orange. */
  const TAU = Math.PI * 2, now = nowS(), T = now - (S.resetFlash || -99), A0 = resetAngles(), F = S.resetFrom, z = RS_Z, cx = PC, cy = PY + RS_CY, R = RS_R, MX0 = PX + 6, MX1 = PX + 193, MY0 = PY - 2, MY1 = PY + 178;
  const ease = u => u < .5 ? 2 * u * u : 1 - Math.pow(2 - 2 * u, 2) / 2, ry = a => a * RS_K, pos = (a, t) => [cx + Math.sin(t) * a, cy - Math.cos(t) * ry(a)];
  const kep = (k, a) => (F ? F[k] || 0 : 0) * Math.pow(a, 1.5);   // the time to fly home: the angle to go at the orbit's own speed (slower the further out)
  let maxK = 0; if (F) for (const [k, a] of RS_ORB) if (k !== 'key') maxK = Math.max(maxK, kep(k, a));
  const sweep = !!F && maxK > 0 && T >= 0 && T < RS_DUR + .35;
  /* where each ship is now: its angle, and how white it has turned (1 = home) */
  const at = {}; for (const [k, a] of RS_ORB) { if (k === 'key') { at[k] = {t: 0, w: 1, back: false}; continue }
    if (sweep && F[k] > .001) { const d = Math.max(.12, RS_DUR * kep(k, a) / maxK), u = clamp(T / d, 0, 1); at[k] = {t: F[k] * (1 - ease(u)), w: clamp((T - d) / .12, 0, 1), back: u < 1} }
    else at[k] = {t: A0[k], w: A0[k] > .001 ? 0 : 1, back: false} }
  const away = RS_ORB.filter(([k]) => k !== 'key' && at[k].t > .001).length, hot = RS_ORB.some(([k]) => k !== 'key' && at[k].w < 1), out = RS_ORB[0][1];
  /* the stars, only beyond the outer orbit */
  for (let k = 0; k < 60; k++) { const sx = MX0 + hashU(k * 7 + 7) * (MX1 - MX0), sy = MY0 + hashU(k * 13 + 7) * (MY1 - MY0), ex = (sx - cx) / (out + 6), ey = (sy - cy) / (ry(out) + 6); if (ex * ex + ey * ey < 1) continue; hi.udisc(sx, sy, .25 + .15 * hashU(k * 3 + 1), WHITE, 26 + 76 * hashU(k * 5 + 2)) }
  /* home: one dashed line from the globe up through the ships' home places (Build 72, Zac 12-21: "there's like an arrow at the very top of the reset
     circle, and it's like touching one of my ships. Like, remove that arrow" — the white mark on top is gone) */
  hi.dash(cx, cy - R - 2, cx, cy - ry(out) - 3, away ? MID : LIGHT, 255, 1, 2.5);
  /* the orbits: smooth ellipses, no marks (the one that never moves dashed) · each trail home in orange, and its home slot */
  for (const [k, a] of RS_ORB) { const g = hi.pen(HD); if (k === 'key') g.setLineDash([1, 1.5]); g.beginPath(); g.ellipse(cx + .25, cy + .25, a, ry(a), 0, 0, TAU); g.stroke(); g.setLineDash([]) }
  for (const [k, a] of RS_ORB) { const t = at[k].t; if (t <= .001) continue;
    const g = hi.pen(EMB, 255, hi.lw * .7); g.beginPath(); g.ellipse(cx + .25, cy + .25, a, ry(a), 0, -Math.PI / 2, -Math.PI / 2 + t); g.stroke(); hi.udisc(cx, cy - ry(a), 1.4, BG); hi.ucirc(cx, cy - ry(a), 1.4, EMB) }
  /* the globe: dark, three parallels, three meridians turning slowly, a white rim */
  { const g = hi.ctx, spin = now * .15; hi.udisc(cx, cy, R, [11, 11, 11]); g.save(); g.beginPath(); g.arc(cx + .25, cy + .25, R, 0, TAU); g.clip();
    const p = hi.pen(HG, 255, hi.lw * .7); p.beginPath();
    for (const la of [-40, 0, 40]) { const s = Math.sin(la * Math.PI / 180), y = cy + R * s, hw = R * Math.sqrt(1 - s * s); p.moveTo(cx - hw, y + .25); p.lineTo(cx + hw, y + .25) }
    for (let q = 0; q < 3; q++) { const rx = R * Math.abs(Math.sin(spin + q * Math.PI / 3)); if (rx < .3) { p.moveTo(cx + .25, cy - R); p.lineTo(cx + .25, cy + R) } else { p.moveTo(cx + rx + .25, cy + .25); p.ellipse(cx + .25, cy + .25, rx, R, 0, 0, TAU) } }
    p.stroke(); g.restore(); const o = hi.pen(WHITE, 255, hi.lw * 1.1); o.beginPath(); o.arc(cx + .25, cy + .25, R, 0, TAU); o.stroke() }
  /* the ships: nose along the way it travels (clockwise out, counter-clockwise home), orange while away, white at home */
  for (const [k, a] of RS_ORB) { const {t, w, back} = at[k], [x, y] = pos(a, t), dx = Math.cos(t) * a, dy = Math.sin(t) * ry(a), c = k === 'key' ? MID : mixC(EMB, WHITE, w);
    rsShip(k, x, y, Math.atan2(dx, -dy) + (back ? Math.PI : 0), c, .44 * z) }
  /* the RESET button — the only glow: armed while anything is away; on A it flashes, holds while the ships fly, then fades to a white outline */
  { const gl = sweep ? (T < .08 ? 2 : T < RS_DUR ? 1 : clamp(1 - (T - RS_DUR) / .2, 0, 1)) : hot ? 1 : 0, f = Math.min(1, gl), bw = 29 * z, bh = 12 * z, bx = cx - bw / 2, by = cy - bh / 2, g = hi.ctx;
    const edge = mixC(WHITE, EMB, f), fill = mixC([11, 11, 11], [26, 11, 5], f);
    if (gl > 0) { g.save(); const glow = (blur, a) => { g.shadowColor = 'rgba(251,87,1,' + Math.min(1, a * gl).toFixed(3) + ')'; g.shadowBlur = blur * hi.k * (gl > 1 ? 1.5 : 1); hi.rect(bx, by, bw, bh, fill) };
      glow(7, .55); glow(1.5, .9); g.restore() }
    hi.rect(bx, by, bw, bh, fill);
    if (gl > 0) { g.save(); g.beginPath(); g.rect(bx, by, bw, bh); g.clip(); g.shadowColor = 'rgba(251,87,1,' + (.25 * f).toFixed(3) + ')'; g.shadowBlur = 4 * hi.k; const p = hi.pen(EMB, 255, 4); p.strokeRect(bx - 2, by - 2, bw + 4, bh + 4); g.restore() }
    hi.frame(bx, by, bw, bh, edge); hi.text('RESET', cx, cy - 3.5 * .68 * z, {c: edge, sc: .68 * z, track: .9, align: 'c'}) }
  /* the corners: numbers only. Top left: each orbit's size (across) and its ship's angle · top right: the way home along the orbit · bottom: ships away, and all the way home */
  /* (Build 67 audit) where letters are drawn larger than asked (a small screen) the corner columns printed over each other: there (web) rows and columns follow the letters as drawn */
  const web = hi.scOf(.46) > .46, np = web ? 7 * hi.scOf(.46) + 1 : 5.7, nx = web ? PX + 10.5 + hi.textW('000', .46) : PX + 19.3;
  const arcLen = (a, t) => { let s = 0, [px, py] = pos(a, 0); for (let i = 1; i <= 24; i++) { const [qx, qy] = pos(a, t * i / 24); s += Math.hypot(qx - px, qy - py); px = qx; py = qy } return s };
  let total = 0; RS_ORB.forEach(([k, a], i) => { const t = at[k].t, arc = arcLen(a, t), y = PY + i * np, on = t > .001; total += k === 'key' ? 0 : arc;
    hi.text(String(2 * a).padStart(3, '0'), PX + 8, y, {c: MID, sc: .46}); hi.text((t / TAU * 360).toFixed(1).padStart(5, '0'), nx, y, {c: on ? EMB : LIGHT, sc: .46});
    hi.text(arc.toFixed(1).padStart(5, '0'), PX + 186, y, {c: on ? EMB : LIGHT, sc: .46, align: 'r'}); rsShip(k, PX + 189, y + 1.6, 0, MID, .225) });
  hi.uline(PX + 8, PY + 166, PX + 36, PY + 166, DIM); hi.uline(PX + 163, PY + 166, PX + 191, PY + 166, DIM);
  hi.text(String(away).padStart(2, '0'), PX + 8, PY + 169.2, {c: away ? EMB : WHITE, sc: .9, track: .45}); hi.text(total.toFixed(1).padStart(5, '0'), PX + 191, PY + 169.2, {c: total > .05 ? EMB : WHITE, sc: .9, track: .45, align: 'r'});
}
/* ENGINE: three worlds on top, the chosen one's nine sounds below. Choosing: the engine you are on wears a white frame. A locks it in — the
   frame turns orange — and the white frame drops to the sounds; A again locks the sound in and both show orange for a moment. */
/* (Build 69) the owner's race for FACTORY: a TEST rated FACTORY_CAND or more is a candidate; the count of candidates against the FACTORY's presets */
const FACTORY_CAND = 8;
function candLine() { let n = 0; TESTS.forEach(row => row.forEach(t => { const r = rates.tst[t.name]; if (r != null && r >= FACTORY_CAND) n++ }));
  const y = PY + ERATE_Y + 11, xr = PX + SND_X + SND_W, w1 = hi.text(' / ' + FACTORY.length, xr, y, {c: MID, sc: .5, track: .4, align: 'r'}), w2 = hi.text(String(n), xr - w1, y, {c: n ? EMB : MID, sc: .5, track: .4, align: 'r'}); hi.text('FACTORY CANDIDATES ', xr - w1 - w2, y, {c: MID, sc: .5, track: .4, align: 'r'}) }
/* (Build 73, the owner's: TEST ON and OFF were hard to tell apart) one strip over both columns: a solid orange bar with the TEST's own name while a TEST plays,
   a quiet hairline while you hear the sound itself. A finger on it is X. */
function testStrip() { const x = PX + ENG_X, y = PY + TSTRIP_Y, w = SND_X + SND_W - ENG_X, h = TSTRIP_H, T = S.test && TESTS[S.engine] && TESTS[S.engine][S.sound[S.engine]], ty = y + h / 2 - 2.5;
  if (S.test) hi.rect(x, y, w, h, EMB); else hi.frame(x, y, w, h, HD);
  hi.text(S.test ? 'TEST ON' : 'TEST OFF', x + ENG_W / 2, ty, TX(S.test ? BG : MID, {align: 'c'}));
  if (T) { hi.text(T.name, PX + SND_X + 12, ty, TX(BG, {})); if (testDirty()) hi.text('CHANGED', PX + SND_X + SND_W - 3, ty + .4, {c: BG, sc: .61, track: .65, align: 'r'}) } }
function pgEngine(L, t) {
  if (OWNER) testStrip();
  /* (Build 62, the menu law · 03-Engine) the engine you are on: an orange outline and a warm ground; the others asleep */
  for (let e = 0; e < 3; e++) { const x = PX + ENG_X, y = PY + ENG_Y + e * (ENG_H + ENG_GAP), sel = e === S.engine;
    if (sel) hi.rect(x, y, ENG_W, ENG_H, GLOW); hi.frame(x, y, ENG_W, ENG_H, sel ? EMB : HD);
    iconWorld(e, x + ENG_W / 2 - .25, y + 15.5 + (ENG_H - 42.6) / 2, t, L, sel, .5 * ICON_BULK[e]);   /* the world's icon, small (the design) */ hi.text(engLabel(e), x + ENG_W / 2, y + 30.5 + (ENG_H - 42.6) / 2, TX(sel ? WHITE : LIGHT, {align: 'c', track: .9})) }
  /* the sounds, a ruled list (Build 66: 13 of the 33 at a time, a thin mark at the right showing where): the chosen one lit with an orange edge and dot;
     a sound you have shaped wears a white dot */
  { const top = sndTop(); SND_ORDER[S.engine].slice(top, top + SND_VIS).forEach((i, q) => { const sd = {name: slotName(S.engine, i)}, y = PY + SND_Y + q * SND_ROW, x = PX + SND_X, sel = i === S.sound[S.engine], shaped = S.shape[S.engine][i].some((v, k) => v !== SHAPE_DEF[k])   /* (Build 67 audit) each dial against its own rest: VIBRATO and DRIVE rest at 0, not 5 */;
    if (sel) { hi.rect(x, y, SND_W, SND_ROW, SELF); hi.rect(x, y, 1, SND_ROW, EMB) }
    hi.uline(x, y + SND_ROW, x + SND_W, y + SND_ROW, HAIR);
    hi.udisc(x + 6, y + SND_ROW / 2, .9, sel ? EMB : shaped ? WHITE : MID);
    const tw = hi.textW(sd.name, .714) + (sd.name.length - 1) * .45, avail = SND_W - (OWNER ? 26 : 16), k = tw > avail ? .714 * avail / tw : .714; hi.text(sd.name, x + 12, y + SND_ROW / 2 - 2.5 * k / .714, TX(sel ? WHITE : LIGHT, {sc: k, track: .45}));
    if (OWNER) { const t = TESTS[S.engine] && TESTS[S.engine][i], r = S.test ? (t ? rates.tst[t.name] : null) : rates.snd[sndKey(S.engine, i)], hot = r != null && r >= (S.test ? FACTORY_CAND : 7); hi.text(r == null ? '-' : String(r), x + SND_W - 3, y + SND_ROW / 2 - 2.5, TX(r == null ? DIM : hot ? EMB : sel ? WHITE : MID, {align: 'r'})) } });   // (Build 69) the owner's ratings: the sounds', or with TEST on the TESTS' (orange: a FACTORY candidate)   // (Build 65) its rating, as in the LAB
    const H = SND_VIS * SND_ROW; hi.rect(PX + SND_X + SND_W + 1.6, PY + SND_Y + H * top / nvis(S.engine), .8, H * SND_VIS / nvis(S.engine), HG) }
  if (OWNER) { const [kd, ky] = rateTgt(), r = rates[kd][ky], on = S.mlv === 1 && S.ctl === 3;   // (Build 65) RATE: the chosen sound's rating, ten boxes, as in the LAB
    hi.text(S.test ? 'RATE TEST' : 'RATE', PX + ENG_X + ENG_W, PY + ERATE_Y + 1.3, {c: on ? WHITE : LIGHT, sc: .61, track: .65, align: 'r'});   // (under the sounds' column, so ▼ from the engines still reaches VOICE)
    for (let k = 1; k <= 10; k++) { const xx = PX + SND_X + (k - 1) * ERATE_P; if (r != null && k <= r) hi.rect(xx, PY + ERATE_Y, ERATE_P - 1.3, 6.8, k === r ? EMB : LIGHT); else hi.frame(xx, PY + ERATE_Y, ERATE_P - 1.3, 6.8, HD) }
    if (S.test) candLine() }
  /* VOICE: MONO | POLY for this sound — the one in use lit orange */
  const mo = monoNow(), y = PY + VOICE_Y, h = VOICE_H, x = PX + SND_X, w = SND_W / 2;
  [['MONO', mo], ['POLY', !mo]].forEach(([nm, on], k) => { const xx = x + k * (w - .5); if (on) hi.rect(xx, y, w + .5, h, TINT); hi.frame(xx, y, w + .5, h, on ? EMB : HD); hi.text(nm, xx + w / 2, y + h / 2 - 2.5, TX(on ? EMB : LIGHT, {align: 'c'})); });   // (Build 80, Zac 12-26: "Does it need to say RB and RT? I don't think so")
}
/* DRUMS: the beat as four rows of sixteen steps, its name between its neighbours, and its level: simple, layered, full */
function pgDrums(L) { const B = S.drums ? BEATS[S.drums].lv[S.drumLv] : null, sx = i => PX + 42 + Math.floor(i / 4) * 38.4 + (i % 4) * 8, cw = 7.2, has = (a, i) => !!B && a.includes(i);   // (Build 62, the menu law · 11-Drums) steps in fours
  /* the playhead (Zac 12-15: "you gotta have them light up as the pattern moves across L to R"): the step you are hearing — the master clock, read at
     the moment the sound leaves the speaker — lights its column; its hits flash orange */
  const dg = lanesNow().grid, ds = tickSec(dg), hd = au.heard(), dsw = swingNow(lanesNow(), dg); let qn = S.playing && B ? drumNo - Math.ceil((drumT - hd) / ds - 1e-6) : -1; if (qn >= 0 && drumT - (drumNo - qn) * ds + arpSwing(qn % dg, dsw, ds, lanesNow()) > hd) qn--; const q = qn < 0 ? -1 : drumStep(dg, qn % dg);   // (the step lit is the one the shared grid is playing)
  hi.frame(PX + 6.5, PY + 19, 186.5, 56.4, HD); if (S.drumMute) hi.text('MUTED', PX + 189, PY + 21.5, {c: EMB, sc: .55, track: .6, align: 'r'});   // (Build 63) Y mutes them
  ['KICK', 'SNARE', 'HAT', 'PERC'].forEach((nm, r) => { const y = PY + 26.5 + r * 11.4; hi.text(nm, PX + 11.9, y + 1.5, {c: B ? LIGHT : DIM, sc: .61, track: .65});
    for (let i = 0; i < 16; i++) { const x = sx(i), w = cw, beatC = i % 4 === 0 ? WHITE : LIGHT;
      if (dg === 12 ? i % 4 === 3 : i >= dg) { hi.frame(x, y, w, w, HAIR); continue }   // (Build 67 audit) a step this groove's bar never reaches shows no hit — TRIPLET plays three of each beat's four, ODD METER the first fourteen
      const full = B && (has([B.k, B.s, B.h, B.y][r], i) || (r === 2 && has(B.o, i)) /* (Build 67 audit) an open hat is a hit: its step is filled as well as marked */ || (r === 1 && has(B.c, i)) || (r === 0 && has(B.f, i)) || (r === 3 && (has(B.u, i) || has(B.v, i) || has(B.j, i)))), small = B && ((r === 1 && has(B.g, i)) || (r === 2 && has(B.t, i))), open = r === 2 && B && has(B.o, i), swell = r === 3 && B && has(B.w, i), rev = r === 1 && B && has(B.r, i);
      const on = i === q && !S.drumMute; if (full) hi.rect(x, y, w, w, on ? EMB : S.drumMute ? DIM : beatC); else if (small) hi.rect(x, y + 4.5, w, 2.7, on ? EMB : S.drumMute ? HD : MID); else hi.frame(x, y, w, w, on ? LIGHT : i % 4 === 0 ? DIM : HD);
      const mk = S.drumMute ? DIM : EMB;   // (Build 67 audit) muted: the ghost notes and the marks go quiet with the hits
      if (open) hi.rect(x, y - 1.7, w, 1, mk); if (swell) hi.rect(x, y + 2.6, sx(Math.min(15, i + 3)) + w - x, 2, mk); if (rev && i >= 2) hi.rect(sx(i - 2), y + 2.6, sx(i - 1) + w - sx(i - 2), 2, mk) } });   // a reverse: an orange bar over the two steps it rises through · the PERC row holds the ride and the toms   // a swell: an orange bar across the beat it rises over · ticks show as small blocks on the hat row, felt kicks as kicks   // an open hat wears a mark above its step; small blocks are ghost snares
  [['BEAT', BEATS[S.drums].name, 6.5], ['LEVEL', LEVELS[S.drumLv], 103]].forEach(([nm, v, x], k) => { const bx = PX + x, on = S.field === k, sc = Math.min(.714, 68 / (hi.textW(v) + (v.length - 1) * .65));
    legendBox(bx, PY + 86, 90.5, 17.5, nm, on ? WHITE : LIGHT); hi.text(v, bx + 45.25, PY + 94.75 - 3.5 * sc, TX(k && !B ? DIM : on && S.editing ? EMB : WHITE, {align: 'c', sc})); sideArrows(bx + 5, bx + 85.5, PY + 92, on) });
  /* the four drum knobs (Zac 12-15): FILTER is centre-zero (− low pass, + high pass), the others 0..10 */
  DRUM_KNOBS.forEach((nm, k) => { const v = S.dfx[k] || 0, on = S.field === k + 2, bi = DRUM_MIN[k] < 0, v10 = bi ? (v + 10) / 2 : v,
      shown = k === 0 ? (v ? (v < 0 ? 'LO ' : 'HI ') + Math.abs(v) : '0') : k === 6 ? (v <= -10 ? 'OFF' : (v > 0 ? '+' : '') + (v * 1.2).toFixed(1).replace('.0', '') + ' DB') : k === 7 ? (v > 0 ? '+' : '') + (v / 2) : v;   // VOLUME in dB, TUNE in semitones   // (Build 77) all the way down VOLUME is silence: it reads OFF (it read -12 DB)
    dial(PX + 100 + (k % 4 - 1.5) * 46, PY + (k < 4 ? 117 : 152), 7, v10, nm, on, shown, bi ? 'bi' : '', true) }) }
/* EXPORT: what will be written, how long it is, and the one thing to choose — how many bars */
function pgExport() {   // (Build 62, the menu law · 12-Export)
  const p = loopPlan(), now = nowS(), busy = S.exporting, said = busy || now < S.exportMsgUntil, c = said ? EMB : WHITE, g = hi.pen(c, 255, hi.lw * 1.15), x = PC, y = PY + 42.4, lift = busy ? (now * 2 % 1) * 3 : 0;
  hi.frame(PX + 82.2, PY + 24.4, 35.6, 36, S.field === 0 ? EMB : LIGHT);   // (Build 68) the EXPORT button lights orange while you are on it, as QUIT's does
  g.beginPath(); g.moveTo(x - 6.5, y + 1.5); g.lineTo(x - 6.5, y + 6.5); g.lineTo(x + 6.5, y + 6.5); g.lineTo(x + 6.5, y + 1.5); g.moveTo(x, y + 3 - lift); g.lineTo(x, y - 7 - lift); g.moveTo(x - 4, y - 3 - lift); g.lineTo(x, y - 7 - lift); g.lineTo(x + 4, y - 3 - lift); g.stroke();   // a tray, and an arrow rising out of it
  hi.text(said ? S.exportMsg : 'THE LOOP YOU HEAR', PC, PY + 68.3, TX(c, {align: 'c', track: 1.6}));
  { const v = p.bars + (p.bars > 1 ? ' BARS' : ' BAR'), on = S.field === 1; hi.frame(PX + 45.3, PY + 86.8, 109.4, 19.7, HD); hi.text(v, PC, PY + 93.3, TX(on && S.editing ? EMB : WHITE, {align: 'c', sc: .96, track: 1})); sideArrows(PX + 51, PX + 148.7, PY + 94, on) }
  if (exIdx() === EX_ROUND || wholeBars() > 1 && p.bars === wholeBars()) hi.text(exIdx() === EX_ROUND ? 'ONE WHOLE ROUND' : 'ONE WHOLE PHRASE', PC, PY + 109.5, {c: MID, sc: .55, track: .45, align: 'c'});   // (Build 69) LENGTH rounds the file up to its phrase · (Build 78) ROUND: the chords once round
  hi.uline(PX + 6.5, PY + 119.5, PX + PW - 6.5, PY + 119.5, HAIR);
  /* what will be written: three columns, mirrored about the centre */
  [['LENGTH', p.secs.toFixed(2) + ' S', 37.7], ['AUDIO', 'WAV · 24 BIT', 100], ['NOTES', 'MIDI', 162.3]].forEach(([k, v, cx]) => { hi.text(k, PX + cx, PY + 129.5, {c: LIGHT, sc: .61, track: .65, align: 'c'}); hi.text(v, PX + cx, PY + 140.2, TX(WHITE, {align: 'c', track: .45})) });   // (no TEMPO row, no file name: the corner shows the tempo — Zac 12-15 "NO REDUNDANCY")
  for (const dx of [68.9, 131.1]) hi.uline(PX + dx, PY + 128, PX + dx, PY + 147, HAIR);
}
/* SOUND: two instruments and four dials. Every dial has a home on the page, and its home lights orange while that dial is the one in focus:
   TONE the wave on the scope · PUNCH the peak of the envelope · ATTACK its rise · TAIL its fall.
   (Zac 12-15: "the SCOPE and ENVELOPE boxes in SOUNDS could have a good deal more sophistication and fine design") */
let scopeBuf = null, scopePk = 0, glassPk = 0;   // the scope reads the output into scopeBuf; scopePk = the level reading, held a moment so the number is calm
const hzOf = ev => 440 * Math.pow(2, (ev.midi - 69) / 12) * au.tapeSpeed();
/* THE WAVE of what you hear, in the box given: two whole waves of the note sounding (ev), locked to a rising edge so it stands still; pad = the air above and below
   it. Drawn on the SOUND page and, since Build 76, at the top of every play screen. It hands back the pitch it is locked to (0 = none). */
function scopeWave(bx, by, bw, bh, ev, col, pad, fit) { const my = by + bh / 2, g = hi.ctx; if (!au.analyser || !au.ac) { hi.uline(bx, my, bx + bw - .5, my, col); return 0 }
  const N = au.analyser.fftSize, sr = au.ac.sampleRate; if (!scopeBuf || scopeBuf.length !== N) scopeBuf = new Float32Array(N); au.analyser.getFloatTimeDomainData(scopeBuf);
  let peak = 0, z = 0, z2 = 0; for (let i = 0; i < N; i++) { const a = Math.abs(scopeBuf[i]); if (a > peak) peak = a } scopePk = Math.max(peak, scopePk * .94);
  for (let i = 1; i < N / 2; i++) if (scopeBuf[i - 1] < 0 && scopeBuf[i] >= 0) { if (!z) z = i; else if (i - z > 8) { z2 = i; break } }
  const hz = ev ? hzOf(ev) : (peak > .004 && z2 ? sr / (z2 - z) : 0), per = hz ? sr / hz : 0, room = N - z - 2, span = per ? (per * 2 <= room ? per * 2 : per <= room ? per : room) : Math.min(room, 528);
  /* (Build 76, Zac 12-24: the wave "needs to work on every artwork") fit = the small glass over the pictures: a soft pad reached a fifth of its height and read as a flat line. There
     every sound fills at least two thirds of the glass and louder ones more, by the loudest of the last moments; silence is still a still line. The SOUND page keeps the true level */
  let amp = 2.2; if (fit) { glassPk = Math.max(peak, glassPk * .97); const lv = Math.min(1, glassPk / .4), on = Math.min(1, Math.max(0, (glassPk - .004) / .012)); amp = on * (.66 + .32 * Math.sqrt(lv)) / Math.max(glassPk, .0008) }   // (Build 77) the wave lies down where the level cells go dark (still under 48 dB down, whole from 36): after SELECT a tail nobody hears danced at near full height for 4 to 8 s (it came on at 62 dB down)
  const p = hi.pen(col, 255, hi.lw * 1.15); g.save(); g.beginPath(); g.rect(bx + .5, by + .5, bw - 1, bh - 1); g.clip(); p.beginPath();
  for (let q = 0; q <= 176; q++) { const f = z + q / 176 * span, i0 = Math.floor(f), v = scopeBuf[i0] + (scopeBuf[Math.min(N - 1, i0 + 1)] - scopeBuf[i0]) * (f - i0), x = bx + .25 + q / 176 * bw, y = my + .25 - Math.max(-1, Math.min(1, v * amp)) * (bh / 2 - pad); if (q) p.lineTo(x, y); else p.moveTo(x, y) }
  p.stroke(); g.restore(); return hz }
const fmtT = x => x < .0995 ? Math.round(x * 1000) + ' MS' : (x < .995 ? x.toFixed(2) : x.toFixed(1)) + ' S';
/* the recording on the glass: its pieces side by side, the one sounding lit, orange as far as it has come; under it the eleven settings of CHOPS */
function chopGlass(Lb, bx, by, bw, bh, on) { const W0 = AU.smpWave(Lb, 176); if (!W0) return; const n = W0.length, C = au.ac ? au.cutNow(Lb, au.heard()) : null, x0 = bx + 4, ww = bw - 8, cw = ww / n, my = by + 25.5, hh = 12.5, v = shv(shapeNow(), 9), g = hi.ctx;
  const shape = (P, x, w, c) => { const p = hi.pen(c, 255, hi.lw * .6), m = P.hi.length; p.fillStyle = p.strokeStyle; p.beginPath(); for (let q = 0; q < m; q++) { const X = x + q / (m - 1) * w, Y = my - Math.max(.25, P.hi[q] * hh); if (q) p.lineTo(X, Y); else p.moveTo(X, Y) } for (let q = m - 1; q >= 0; q--) p.lineTo(x + q / (m - 1) * w, my + Math.max(.25, -P.lo[q] * hh)); p.closePath(); p.fill(); p.stroke() };
  W0.forEach((P, i) => { const x = x0 + i * cw + (n > 1 ? .5 : 0), w = cw - (n > 1 ? 1 : 0), lit = C && C.i === i; shape(P, x, w, lit ? WHITE : HG);
    if (lit) { const a = Math.min(C.from, C.at), b = Math.max(C.from, C.at); g.save(); g.beginPath(); g.rect(x + a * w - .3, my - hh - 2, (b - a) * w + .6, 2 * hh + 4); g.clip(); shape(P, x, w, EMB); g.restore(); hi.uline(x + C.at * w, my - hh - 2, x + C.at * w, my + hh + 2, EMB) } });
  hi.text(n > 1 ? (C ? 'PIECE ' + (C.i + 1) : n + ' PIECES') : !C ? 'RECORDING' : C.back ? 'BACKWARDS' : C.from > .02 ? 'FROM ' + C.sec.toFixed(1) + ' S' : 'WHOLE', bx + 4, by + 3.5, {c: C ? LIGHT : HG, sc: .5, track: .5});
  if (n > 1 && C && C.back) hi.text('BACKWARDS', bx + bw - 4, by + 3.5, {c: LIGHT, sc: .5, track: .5, align: 'r'});
  const wx = hi.text('CHOPS', bx + 4, by + bh - 8.2, {c: on ? WHITE : LIGHT, sc: .6, track: .2}), a = bx + 9 + wx, z = bx + bw - 8 - hi.textW('10', .6), st = (z - a) / 10;   // (Build 77) the scale ends clear of a two-digit value: at 10 its last tick stood against the number, which read as 110
  for (let k = 0; k <= 10; k++) { const h = k <= v ? 3.4 : 1.6, X = a + k * st; hi.rect(X - .4, by + bh - 6.6 - h / 2, .8, h, k === v ? EMB : k < v ? HL : HD) }
  hi.text(String(v), bx + bw - 4, by + bh - 8.2, {c: on && S.editing ? EMB : WHITE, sc: .6, track: .2, align: 'r'}) }
function pgSound(L) {   // (Build 62, the menu law · 06-Sound)
  const e = S.engine, sd = S.sound[e], sh = shapeNow(), fd = S.field, bx = PX + 6.5, by = PY + 22.5, bw = 90.5, bh = 53, g = hi.ctx;
  const dots = (x, y, w, h) => { for (let gx = x + 6; gx < x + w - 2; gx += 6) for (let gy = y + 6; gy < y + h - 2; gy += 6) hi.rect(gx, gy, .4, .4, DIM) };
  /* THE SCOPE. A bench oscilloscope's glass: a centre cross ruled with fine ticks. The time base follows the note — two whole waves across the
     glass, locked to a rising edge — so the wave stands still and you see its SHAPE (what TONE turns). Two readings: its pitch and its level. */
  const my = by + bh / 2, mx = bx + bw / 2;
  const CL = cutLab(); hi.frame(bx, by, bw, bh, HD); dots(bx, by, bw, bh); if (CL) chopGlass(CL, bx, by, bw, bh, fd === SND_ROWS.length + 1); else { hi.uline(bx, my, bx + bw - .5, my, HAIR); hi.uline(mx, by, mx, by + bh - .5, HAIR) }
  const hz = CL ? L.ev ? hzOf(L.ev) : 0 : scopeWave(bx, by, bw, bh, L.ev, fd === 1 ? EMB : HL, 5);
  if (!CL) hi.text(hz ? Math.round(hz) + ' HZ' : '-- HZ', bx + 4, by + 3.5, {c: hz ? HG : HD, sc: .5, track: .5}); if (!CL) hi.text(scopePk > .0015 ? Math.round(20 * Math.log10(scopePk)) + ' DB' : '-- DB', bx + bw - 4, by + 3.5, {c: scopePk > .0015 ? HG : HD, sc: .5, track: .5, align: 'r'});
  /* THE ENVELOPE. Its four stages — attack, decay, sustain, release — each drawn in its true shape (a straight rise, then curves that settle), each
     as wide as its time allows on a gentle scale, so a 4 ms attack and a 2 s tail share one drawing. The dashed line is the level the note
     settles to (SUSTAIN); PUNCH lifts the peak or eases it. A dot rides the curve with every note that plays. */
  const E = AU.shaped(e, slotB(e, sd), sh, (slotLab(e, sd) || {}).env), ex = PX + 102.5, ew = 90.75, ey = by, eh = bh, x0 = ex + 5, x1 = ex + ew - 5, base = ey + eh - 11, topY = ey + 11, pk = 1 + .18 * (sh[1] - 5) / 5, yOf = v => base - v / 1.18 * (base - topY);
  /* the note's real length on this pattern (TAIL below 5 shortens the note itself) · an attack longer than the note is fitted inside it and blooms late */
  const gate0 = [.85, 2.6, .7][e] * stepSeconds(R.PATTERNS[S.pattern].grid) * R.GATES[S.gate], gate = AU.holdFor(gate0, sh, hz || 220), ea = Math.min(E.a, gate), aw = E.a > gate ? Math.min(1, (E.a / gate - 1) / 3) : 0;
  const wr = x => Math.pow(Math.max(.002, x), .45), ws = [wr(E.a), wr(E.d), wr(.25 * gate / gate0), wr(E.r)], wt = ws[0] + ws[1] + ws[2] + ws[3], W4 = ws.map(w => w / wt * (x1 - x0)), X = [x0, x0 + W4[0], x0 + W4[0] + W4[1], x0 + W4[0] + W4[1] + W4[2], x1];
  const dk = u => (Math.exp(-4 * u) - Math.exp(-4)) / (1 - Math.exp(-4)), lev = [u => pk * u * (1 - aw + aw * u * u), u => E.s + (pk - E.s) * dk(u), () => E.s, u => E.s * dk(u)];
  hi.frame(ex, ey, ew, eh, HD); dots(ex, ey, ew, eh); hi.uline(x0, base, x1, base, HD); hi.dash(x0, yOf(E.s), x1, yOf(E.s), MID, 255, 1, 2);
  const segOn = k => fd === 6 + k;   // (Build 66) ATTACK DECAY SUSTAIN TAIL light their parts of the curve   // (Build 66) DECAY and SUSTAIN light their parts of the curve
  for (let k = 0; k < 4; k++) { const p = hi.pen(segOn(k) ? EMB : HL, 255, hi.lw * 1.15); p.beginPath();
    for (let q = 0; q <= 24; q++) { const u = q / 24, x = X[k] + u * W4[k] + .25, y = yOf(lev[k](u)) + .25; if (q) p.lineTo(x, y); else p.moveTo(x, y) } p.stroke();
    if (k) hi.uline(X[k], base, X[k], base + 2, HG);
    hi.text('ADSR'[k], (X[k] + X[k + 1]) / 2, base + 4, {c: segOn(k) ? EMB : HG, sc: .5, align: 'c'}) }
  const node = (x, y, c) => { hi.rect(x - 1.1, y - 1.1, 2.2, 2.2, BG); hi.frame(x - 1.1, y - 1.1, 2.2, 2.2, c) }   // square nodes, the attack's orange
  node(X[1], yOf(pk), EMB); if (fd === 2) hi.rect(X[1] - 1.1, yOf(pk) - 1.1, 2.2, 2.2, EMB);   /* (Build 67 audit) PUNCH lights the peak, its home (it lit the node after it) */ node(X[2], yOf(E.s), HL); node(X[3], yOf(E.s), HL); node(X[4], base, HL);
  hi.text('A ' + fmtT(E.a), ex + 4, ey + 3.5, {c: fd === 6 ? EMB : LIGHT, sc: .55, track: .5}); hi.text('R ' + fmtT(E.r), ex + ew - 4, ey + 3.5, {c: fd === 9 ? EMB : LIGHT, sc: .55, track: .5, align: 'r'});
  if (L.ev) { const el = au.heard() - L.ev.t, td = E.d * 3; let st = -1, u = 0;
    if (el < 0) st = -1; else if (el < ea) { st = 0; u = el / ea } else if (el < gate) { if (el - ea < td) { st = 1; u = (el - ea) / td } else { st = 2; u = Math.min(1, (el - ea - td) / Math.max(.001, gate - ea - td)) } } else if (el - gate < E.r) { st = 3; u = (el - gate) / E.r }
    if (st >= 0) hi.udisc(X[st] + u * W4[st], yOf(lev[st](u)), 1.5, EMB) }
  /* the sound's name across the width; under it the ten dials */
  { const nm = slotName(e, sd), on0 = fd === 0, x = PX + 6.5, y = PY + 82.9, w = 186.75, h = 19.7; hi.frame(x, y, w, h, HD); hi.text(nm, x + w / 2, y + h / 2 - 3.4, TX(WHITE, {align: 'c', sc: .96, track: .8})); sideArrows(x + 6, x + w - 6, y + 7.4, on0) }
  /* two rows of five (Build 66): the sound's character, then its envelope — field 1 + the dial's place */
  SND_ROWS.forEach((k, p) => { const x = PX + SND2_X(p % 5), y = PY + (p < 5 ? 117 : 152), on = fd === p + 1;
    if (k === 'LEVEL') dial(x, y, 7, (S.level + 12) / 18 * 10, 'LEVEL', on, lvTxt(S.level), '', true);
    else { const sd = AU.dialSide(e, sndB(), k, labNow()); dial(x, y, 7, AU.dialPos(sd, shv(sh, k)), SHAPE_NAMES[k], on, null, SHAPE_DEF[k] === 5 && !sd ? 'detent' : '', true) } });   // (Build 78) a dial with one heard half rests at its end, no mark at 5
  hi.uline(PX + 10, PY + 141.5, PX + 190, PY + 141.5, HAIR);   // (Build 67 audit) the rule between the two rows lies where their focus frames meet (it crossed the lower frames)
}
/* EFFECTS (Build 69): the six kinds as tabs (the one shown orange, a kind with something on white); its dials as on SOUND; under them A B X Y and the punch each plays */
function pgEffects() { const C = FXC[S.fxCat], fd = S.field, n = C.d.length + 1, R0 = btnR();
  FXC.forEach((c, i) => { const [rx, ry, rw, rh] = fxTabR(i), x = PX + rx, y = PY + ry, sel = i === S.fxCat; if (sel) hi.rect(x, y, rw, rh, TINT); hi.frame(x, y, rw, rh, sel ? EMB : HD); hi.text(c.n, x + rw / 2, y + rh / 2 - 1.9, {c: sel ? EMB : fxCatOn(i) ? WHITE : MID, sc: .55, track: .4, align: 'c'}) });
  { const [x, y, r] = fxXY(C.d.length), v = au.evo[C.u]; evoKnob(PX + x, PY + y, r, v, fd === n) }
  C.d.forEach((id, i) => { const p = i, [x0, y0, r] = fxXY(p), x = PX + x0, y = PY + y0, on = fd === p + 1, L = FX_LV[id], mx = fxMax(id), v = L ? fxToDial(id, au.wets[id]) : au.fxp[id], v10 = q => !L ? q / mx * 10 : L.bi ? (q + 100) / 20 : q / 10, h = au.fxHeard(id);
    const mine = on && S.editing, set = v10(v), now = h === null ? set : Math.max(0, Math.min(10, v10(h))), live = dialGlide(id, now, h === null || mine), nd = mine ? set : live, bi = L ? L.bi ? 'bi' : '' : AU.FXP_DEF[id] * 2 === mx ? 'detent' : '';
    dial(x, y, r, nd, L ? L.name : FXD[id].n, on, L ? fxTxt(L, v) : fxdTxt(id, v), bi, true);
    /* (Build 79, Zac 12-26: the dials themselves move with EVOLUTION) the needle and its arc are where the sound is now; the white mark and the number are where you set it. The dial in your hand
       stays in your hand: its needle is your setting, and the white mark goes where the sound goes */
    if (h !== null && Math.abs(live - set) > .12) { const q = Math.PI * (.75 + .15 * (mine ? live : set)); hi.udisc(x + Math.cos(q) * (r + 2), y + Math.sin(q) * (r + 2), 1.2, WHITE) } });
  hi.uline(PX + 6.5, PY + 104, PX + PW - 6.5, PY + 104, HAIR); hi.text('PUNCH', PC, PY + 107.5, {c: LIGHT, sc: .61, track: .65, align: 'c'});
  /* (Build 70) the eight punch buttons, two rows: the button on the left of its box, its punch beside it (white: a punch of the kind shown) */
  PUNCHKEYS.forEach((k, i) => { const [bx, by, bw, bh] = FX_PUNCH[i].box(), x = PX + bx, y = PY + by, cx = x + bw / 2, gy = y + 6.5, f = S.punchMap[k], on = fd === n + 1 + i, nm = PUNCH_NAME[f] || '--', lc = C.pk.includes(f) ? WHITE : LIGHT;
    hi.frame(x, y, bw, bh, HD);
    if (k.length === 1) { if (k === 'a') hi.udisc(cx, gy, R0, EMB); else hi.ucirc(cx, gy, R0, lc); hi.text(capOf(PK_GLYPH[k]), cx + .1, gy - 1.75, {c: k === 'a' ? INK : lc, sc: .5, align: 'c'}) }
    else hi.text(PK_GLYPH[k], cx, gy - 3.5 * 1.4, {c: lc, sc: 1.4, align: 'c'});   // (Build 76, Zac 12-24: "those arrows are all too small") each arrow as big as the A B X Y rings above it
    const nc = on && S.editing ? EMB : lc, big = hi.scOf(.55) > .6, tk = big ? 0 : .4, aw = bw - 4, wOf = (q, sc) => hi.textW(q, sc) + Math.max(0, q.length - 1) * tk, ws = nm.split(' ');   // (Build 77) big: where the letters are drawn larger no name can shrink to fit, so the letters stand closer (as the dials' names do) and two lines sit lower and wider apart: PRE-DELAY and RESONANCE ran edge to edge, a second line sat in the button's ring
    let sc = .55; if (wOf(nm, sc) > aw && ws.length > 1) { while (sc > .42 && Math.max(...ws.map(q => wOf(q, sc))) > aw) sc -= .01; ws.forEach((q, r) => hi.text(q, cx, y + (big ? 12.2 + r * 6.1 : 11.6 + r * 6), TX(nc, {sc, track: tk, align: 'c'}))) }   // (a long name: on two lines)
    else { while (sc > .42 && wOf(nm, sc) > aw) sc -= .01; hi.text(nm, cx, y + 14.2, TX(nc, {sc, track: tk, align: 'c'})) }
    if (on) sideArrows(x + 4, x + bw - 4, gy - 2.2, on) });   // (the ◀ ▶ only on the box you are on, beside its button: eight boxes are too small for them all)
  hi.text(S.editing && S.editCtl && S.editCtl.pk ? '◀▶ ' + PK_FLAV.length + ' EFFECTS · HOLD TO FLY' : !padActive || padSticks === 0 ? '' : padSticks === 1 ? 'STICK · SWIRL, OR SHAPES A HELD PUNCH' : 'R STICK · SWIRL   STICKS · SHAPE PUNCH', PC, PY + 168, {c: MID, sc: .55, track: .4, align: 'c'}) }   // (Build 70) the sticks' own jobs: always there, nothing to set · (Build 78) and only where there are sticks: a phone or a pad without them leaves the line empty
/* (Build 72, Zac 12-21: "the ghost notes box, I wish all of those dots were presented in a cooler way. It feels like chaos ... can that whole dot
   structure ... be way more calibrated and intuitive?") one fixed little grid for every setting, a tiny piano roll: nine steps left to right (your
   note on the first), six rows of pitch — two octaves up, an octave up, two chord tones up, one chord tone up, your note, below. Every place is a
   faint point (your note's row a little brighter); your note is white, each ghost lights its own place, brighter the louder it is. OFF: your note alone. */
const GH_ROW = {oct2: 0, oct: 1, up2: 2, up1: 3, mir: 3, same: 4, dn1: 5, dn2: 5, dn3: 5, dn: 5};
function ghScore(cx, cy, g, c, k) { const cw = 4.75 * k, rh = 1.7 * k, P = (a, b) => [cx + (a - 4) * cw, cy + (b - 2.4) * rh];
  for (let a = 0; a < 9; a++) for (let b = 0; b < 6; b++) { const [x, y] = P(a, b); hi.udisc(x, y, .3 * k, b === 4 ? MID : HD) } { const [x, y] = P(0, 4); hi.udisc(x, y, .9 * k, g ? WHITE : MID) }
  (GHOST_PLAN[g] || []).forEach(([d, how, lv]) => { const [x, y] = P(d, GH_ROW[how] == null ? 4 : GH_ROW[how]); hi.udisc(x, y, .75 * k, c, Math.round(Math.min(255, 110 + lv * 330))) }) }
/* the closed box: one ghost, its score, name and AMOUNT; two, side by side. One ghost's RATE past every bar stands beside its name */
function ghCard(x, y, w, h, on) { const two = ghLay().filter(q => q[0]), n = two.length; card(x, y, w, h, 'GHOSTS', n ? '' : 'OFF', on, MID); if (!n) { ghScore(x + w / 2, y + 16, 0, WHITE, 1); return }
  two.forEach(([g, a, r], i) => { const cx = n > 1 ? x + w * (i ? .74 : .26) : x + w / 2; ghScore(cx, y + 15.7, g, on ? EMB : WHITE, n > 1 ? .9 : 1); hi.text(GHOSTS[g] + (r > 1 && n < 2 ? ' · ' + r + ' BARS' : ''), cx, y + h - 12, TX(WHITE, {align: 'c', sc: n > 1 ? .58 : .714, track: n > 1 ? .4 : .65}));
    for (let j = 0; j < 10; j++) hi.rect(cx - 19.6 + j * 4, y + h - 3.7, 3.2, 1.4, j < a ? WHITE : HD) }) }
/* (Build 81) THE OPEN PANEL, over the page under RATE · GATE · SWING: two ghosts, three lines each, the line you are on orange */
function ghPanel() { hi.rect(PX + 10, PY + 128.2, PW - 20, .5, HD);
  ghLay().forEach(([g, a, r], i) => { const y0 = PY + (i ? 131 : 85); hi.text('GHOST ' + (i + 1), PX + 39, y0 + 2, TX(g ? WHITE : MID, {align: 'c'})); ghScore(PX + 39, y0 + 24, g, WHITE, 1.35);
    ['TYPE', 'AMOUNT', 'RATE'].forEach((nm, t) => { const k = i * 3 + t, y = PY + GH_Y[k], sel = S.ghSel === k, c = !g && t ? DIM : sel ? EMB : WHITE, x0 = PX + GH_X + 46; hi.text(nm, PX + GH_X, y, TX(sel ? WHITE : !g && t ? DIM : LIGHT));
      if (t === 1) for (let j = 0; j < 10; j++) { if (g && j < a) hi.rect(x0 + j * 6, y + 1, 4.8, 4, c); else hi.frame(x0 + j * 6, y + 1, 4.8, 4, g ? DIM : HD) }
      else hi.text(t ? r > 1 ? r + ' BARS' : '1 BAR' : GHOSTS[g], x0 + 30, y, TX(c, {align: 'c'}));
      if (sel) { hi.text('◀', x0 - 7, y, {c: EMB}); hi.text('▶', x0 + 67, y, {c: EMB, align: 'r'}) } }) }) }
function pgPattern(L) {
  const LF = lanesNow(), swing = swingNow(LF, LF.grid) /* (Build 67 audit) the swing that is heard: none on TRIPLET, and a swinging drum beat's */, mul = R.RATES[S.rate].mul, swOf = k => arpSwing(k * mul, swing, 1, LF) / mul /* how late step k lands, in steps (HALF steps fall on the unswung ticks) */, fd = S.field, mo = machOn(), own = mo && machOwn(mo, LF.lanes[0].n), at = n => CTL.PATTERN.findIndex(c => c.n === n), stE = S.editing && fd === at('STEPS');   // (Build 72) the step under the cursor while the row is held
  /* (Build 62, the menu law · 07-Pattern) the groove on top as the header; the machine and its PATTERN number; the steps in fours; RATE ·
     GATE · SWING; COMPLEXITY across the foot.
     GROOVE AND MACHINE TOGETHER (Build 66, Zac 12-18: "I change it to triplet, and I do hear the triplet now happening, but it's grayed out like it's
     not working ... Are these two different methods of patterning where you're selecting one or the other? ... That relationship is confusing ...
     Find out the best way to communicate simply and clearly"). They are not one-or-the-other: the GROOVE is the clock (16 straight steps, 12 triplet,
     14 odd meter, its swing) and, with no machine, which steps play; a MACHINE writes the notes on that clock, and most also choose their own steps.
     So the groove never dims (it is always heard); the machine's box is labelled MACHINE, OFF or its name; one line between them says who does what;
     and the steps show what is heard — the machine's own steps when it chooses them. */
  header(R.PATTERNS.map(p => p.name).concat('USER'), S.user ? R.PATTERNS.length : S.pattern, fd === 0, false);
  hi.text('WHEN NOTES PLAY', PC, PY + 17.5, {c: MID, sc: .55, track: 1.2, align: 'c'});   // (Build 69) the page's rule, under the groove
  /* the steps: the first lane full size, in groups of four where the bar divides that way; any other lanes as fine strips under it */
  const mh = mo ? machSteps(mo) : S.plen > 1 || evoOn() ? (heardPass() || {}).hits || null : null, crest = mo ? null : chanceRests(LF.lanes[0], false, '');   // (Build 66) a machine that chooses its own steps: show its steps, lit, with the playhead · (Build 67 audit) every machine shows the steps it really sounds (its own rests too), and CHANCE's rests are dark under a direction as well
  LF.lanes.forEach((ln, li) => { const n = ln.n, grp = n % 4 === 0 && n <= 32 ? 4 : n, ng = Math.ceil(n / grp), gap = ng > 1 ? 5.25 : 0, cw = (186.5 - 2 - gap * (ng - 1)) / n,
      x0 = PX + 7.5, y = PY + (li ? 33.25 + li * 2.5 : 24.5), h = li ? 1.5 : 8.75, cur = L.step >= 0 ? stepIn(L.step, n) : -1;
    for (let k = 0; k < n; k++) { const x = x0 + k * cw + Math.floor(k / grp) * gap + (li === 0 ? swOf(k) * cw * .6 : 0), w = Math.min(cw - (li ? 1 : 2.25), li ? cw : cw + (swOf(k + 1) - swOf(k)) * cw * .6 - .7) /* (Build 67 audit) a late step ends where the next begins: at 70% and 75% the cells ran into each other */, on = li === 0 ? (mh ? !!mh[k] : !!ln.hits[k] && !crest(k, cur >= 0 ? stepIn(L.step, n * 2) - cur + k : k)) : !!ln.hits[k];
      if (k === cur) hi.rect(x, y, w, h, on ? EMB : HD); else if (on) hi.rect(x, y, w, h, li ? LIGHT : WHITE); else if (!li) hi.frame(x, y, w, h, DIM); if (!li && stE && k === (S.scur | 0)) hi.frame(x - 1, y - 1, w + 2, h + 2, EMB) } });
  if (S.plen > 1) { const pb = barSteps(LF), ib = L.step >= 0 ? Math.floor(L.step % (pb * S.plen) / pb) : 0; hi.text('BAR ' + (ib + 1) + '/' + S.plen, PX + PW - 6.5, PY + 17.5, {c: LIGHT, sc: .55, track: .45, align: 'r'}) }   // (Build 69) which bar of the phrase the steps show
  /* RATE · GATE · SWING: name, a small picture, the value — name and value in one style */
  [['RATE', R.RATES[S.rate].name], ['GATE', Math.round(R.GATES[S.gate] * 100) + '%'], ['SWING', S.swing ? Math.round(R.SWINGS[S.swing] * 100) + '%' : 'GROOVE']].forEach(([nm, val], i) => {
    const x = PX + 6.5 + i * 64, y = PY + 43, w = 58.5, h = 33, on = fd === at(nm), gy = y + 16; card(x, y, w, h, nm, val, on, i === 2 && S.swing && CTL.PATTERN[at('SWING')].dead() ? MID : on && S.editing ? EMB : WHITE);   // (Build 75) SWING is heard on every groove now, TRIPLET too · (Build 77) but a value left on the dial where nothing swings reads muted, as METER, CHANCE and GHOSTS do when off
    if (i === 0) [[16, 0], [8, 20], [4, 32]].forEach(([bw, off], r) => hi.rect(x + 9.5 + off, gy, bw, 2.5, r === S.rate ? (on ? EMB : WHITE) : DIM));
    else if (i === 1) { const L1 = w - 16, f = Math.min(1, R.GATES[S.gate] / 3); hi.rect(x + 8, gy, L1, 2.5, DIM); hi.rect(x + 8, gy, L1 * f, 2.5, on ? EMB : WHITE); hi.rect(x + 8 + L1 / 3 - .5, gy - 1.5, .6, 1.5, MID) }
    else for (let k = 0; k < 4; k++) { const hh = k % 2 ? 2.5 : 5; hi.rect(x + 16 + k * 8 + (k % 2 ? (swing - .5) * 2 * 6 : 0), gy + 2.5 - hh, 1.6, hh, k % 2 ? (on ? EMB : LIGHT) : WHITE) } });
  if (S.editing && fd === at('GHOSTS')) return ghPanel();
  /* (Build 62, the menu law) METER · CHANCE · GHOSTS as cards (name and value one style) — (Build 69) on PATTERN, the second row; the ghosts' little score drawn a little smaller to fit */
  [['METER', R.meterName(S.pattern, S.poly, S.rate), 'POLYMETER'], ['RESTS', S.chance ? String(S.chance) : 'OFF', 'CHANCE']].forEach(([nm, val, cn], i) => {
    const x = PX + 6.5 + i * 64, y = PY + 79, w = 58.5, h = 33, on = fd === at(cn), gy = y + 16, act = i === 0 ? S.poly : S.chance;
    card(x, y, w, h, nm, val, on, act ? (on && S.editing ? EMB : WHITE) : MID);
    if (i === 0) { const m = LF.lanes[0].n, g = LF.grid; for (let j = 0; j < 3; j++) { const ww = 38 * (j === 2 && S.poly ? m / g : 1); hi.rect(x + 10.25, gy - 2 + j * 2, Math.min(38, ww), .7, j === 2 && S.poly ? (on ? EMB : WHITE) : DIM) } }   // the bar, and the figure's own length under it
    else { const ln0 = LF.lanes[0], m1 = machOn(), crest = chanceRests(ln0, !!m1 && machOwn(m1, ln0.n), m1); /* (Build 67 audit) the rests as they are played: one rule for the sound and this picture */ for (let j = 0; j < 8; j++) { const lit = !crest(j); hi.rect(x + 9.5 + j * 5, gy - 2.5, 2.2, 5, lit ? (S.chance ? WHITE : DIM) : HD) } }   // eight steps, the ones that rest dark
  });
  /* (Build 69) LENGTH, a row of its own: the phrase's bars, the one heard orange (Build 72: EVOLUTION is part of LIFE, on DIRECTION) */
  { const pb = barSteps(LF), ph = phraseSteps(LF), hb = L.step >= 0 ? Math.floor(L.step / pb) : -1, y = PY + 115, w = 90.5, h = 33, gy = y + 16;
    { const x = PX + 134.5, y = PY + 79, w = 58.5, gy = y + 16, on = fd === at('LENGTH'), ib = hb >= 0 && ph ? Math.floor(L.step % ph / pb) : -1; card(x, y, w, h, 'LENGTH', S.plen + (S.plen > 1 ? ' BARS' : ' BAR'), on, on && S.editing ? EMB : S.plen > 1 ? WHITE : MID);
      for (let k = 0; k < 8; k++) { const bx = x + w / 2 - 21.6 + k * 5.6; if (k < S.plen) hi.rect(bx, gy - 1.25, 4, 2.5, k === ib ? EMB : WHITE); else hi.frame(bx, gy - 1.25, 4, 2.5, DIM) } }
    ghCard(PX + 6.5, y, w, h, fd === at('GHOSTS'));
    /* (Build 79) DYNAMICS: a bar of sixteen strikes, each as tall as it is hard (all one height at OFF) */
    { const x = PX + 103, on = fd === at('DYNAMICS'), n = LF.grid, cw = 62 / n; card(x, y, w, h, 'DYNAMICS', S.dyn ? String(S.dyn) : 'OFF', on, S.dyn ? on && S.editing ? EMB : WHITE : MID);
      for (let k = 0; k < n; k++) { const hh = Math.max(.8, 3.7 * Math.pow(10, dyBeat(LF.grid, k) * S.dyn / 200)); hi.rect(x + w / 2 - 31 + k * cw, gy + 2.5 - hh, cw * .55, hh, S.dyn ? (on ? EMB : WHITE) : DIM) } } }
  /* COMPLEXITY: its name, its value under it (Zac 12-17), then eight bars rising across the whole width (Build 69: lower, the short bars under the words) */
  const cxOn = fd === at('COMPLEXITY'); hi.text('COMPLEXITY', PX + 6.5, PY + 153, TX(cxOn ? WHITE : LIGHT)); hi.text(S.cx + ' · ' + R.LEVEL_NAMES[S.cx - 1], PX + 6.5, PY + 161.5, TX(cxOn && S.editing ? EMB : WHITE));
  for (let k = 0; k < 8; k++) { const hgt = 3 + k * 2, x = PX + 6.5 + k * 23.6, w = 21.1, y = PY + 177 - hgt;
    if (k < S.cx) hi.rect(x, y, w, hgt, k === S.cx - 1 ? EMB : LIGHT); else hi.frame(x, y, w, hgt, HD) }
}
/* one cycle of a direction, as steps on the note ladder. Random kinds show a sample; RANDOM ONCE shows the very pattern that's looping. */
function dirSequence(id, n) {
  if (MM[id]) return machFigure(id);   // a MACHINE: its own figure, as it stands now
  if ((S.plen > 1 || evoOn()) && id !== 'chord') { const f = machFigure(id, heardPass(), evoOn() ? pool() : null); if (f.at) return f }   // (Build 69) LENGTH: the figure of the pass being heard, answers and all · (Build 73) LIFE's and VARIATION's touches too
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
  header(R.DIRECTIONS.map(d => d.name), S.dir, S.field === 0, false); hi.text('WHICH NOTE NEXT', PC, PY + 17.5, {c: MID, sc: .55, track: 1.2, align: 'c'});   // (Build 69) the 40 as the header, the page's rule under it
  const id = R.DIRECTIONS[S.dir].id, D = dirSequence(id, pool().length), n = D.lines || pool().length, every = Math.ceil(D.seq.length / 24), seq = D.seq.filter((_, i) => i % every === 0), len = seq.length;
  /* THE FIGURE (Build 62, Zac 12-17: "love this page, can we somehow make the visual 10x more sophisticated yet simple"), drawn like a sequencer's
     own screen: the chord's notes named on their lines (spelled by the key), every step standing on a stem from the floor to its note with a faint
     thread through them, the beats ticked along the floor, the step being heard lit orange from floor to note, the steps already played this
     round brighter than the ones to come — and a note the machine has just changed (DRIFT) flares orange for a moment, so you watch it evolve. */
  const P = pool(), LN = D.notes || P, named = id !== 'chord' && n <= 12 && (!D.lines || (D.notes && D.notes.length === n)), gw = named ? 18.5 : 0;
  const names = named ? T.pitchNames(LN, chordNow(), notesOn() ? null : keyCtx()).map((nm, k) => { const al = nm.includes('×') ? 2 : nm.includes('♭♭') ? -2 : nm.includes('♯') ? 1 : nm.includes('♭') ? -1 : 0; return nm + (Math.floor((LN[k] - al) / 12) - 1) }) : [];   // spelled by the key, with the octave the LETTER sits in (B♯3 = the C4 key)
  const bx = PX + 9, by = PY + 24, bw = PW - 21, bh = 120, rh = Math.min(bh / 4.5, (bh - 14) / Math.max(1, n - 1)) /* (Build 69) the lines spread with the taller figure */, sx0 = bx + gw, sw = bw - gw, cw = sw / Math.max(len, 4), x0 = sx0 + (sw - cw * len) / 2 + cw / 2;   // (Build 62, the menu law) no box: the staff stands on its own
  const pad = (bh - (n - 1) * rh) / 2 + 2, yOf = k => by + bh - pad - k * rh, floor = by + bh - 3;
  for (let k = 0; k < n; k++) { hi.uline(sx0, yOf(k), bx + bw, yOf(k), HAIR); if (named && rh >= 5.5) hi.text(names[k] || '', bx, yOf(k) - 1.9, {c: MID, sc: .55, track: .3}) }   // the staff: one hairline per note, named
  const cur = D.at ? (L.ev && L.step >= 0 && L.ev.pos <= stepIn(L.step, D.len) ? Math.floor(D.at.indexOf(L.ev.pos) / every) : -1) /* (Build 67 audit) a machine's figure holds its sounding steps only: the orange one is the note standing on the step being heard (it was counted as if every step sounded) */ : !D.free && L.ev && L.ev.pi >= 0 ? Math.floor(L.ev.pi % D.seq.length / every) : -1, now = L.ev && !D.lines ? Math.min(n - 1, L.ev.idx) : -1;
  if (id === 'chord') { for (let k = 0; k < n; k++) { const y = yOf(k); hi.rect(PC - 6, y - 1.5, 12, 3, L.ev && L.ph < .4 ? EMB : HL) } }
  else {
    const t = nowS(), fk = id + ':' + varNow() + ':' + len + ':' + n;   // a changed note: remembered against the same figure only
    if (figMem.key !== fk) { figMem.key = fk; figMem.seq = seq.slice(); figMem.at = seq.map(() => -9) } else seq.forEach((k, i) => { if (figMem.seq[i] !== k) { figMem.seq[i] = k; figMem.at[i] = t } });
    for (let i = 0; i < len; i++) { const x = x0 + i * cw, beat = (i * every) % 4 === 0; hi.uline(x, floor + 1, x, floor + (beat ? 3 : 2), beat ? HG : HD) }   // the beats along the floor
    if (!D.scatter) for (let i = 1; i < len; i++) hi.uline(x0 + (i - 1) * cw, yOf(seq[i - 1]), x0 + i * cw, yOf(seq[i]), HD);   // the thread (loose dots for chance)
    if (cur >= 0) hi.uline(x0 + cur * cw, by + 1, x0 + cur * cw, floor, [96, 36, 8]);   // the playhead, a faint orange hairline
    seq.forEach((k, i) => { const x = x0 + i * cw, y = yOf(k), past = cur < 0 || i < cur, c = i === cur ? EMB : past ? HL : HG;
      hi.uline(x, floor, x, y + 1.6, i === cur ? EMB : past ? HG : HD);   // the stem
      if (i === cur) { hi.udisc(x, y, 1.8, EMB); hi.ucirc(x, y, 3.6, EMB) } else hi.udisc(x, y, 1.3, D.scatter ? HG : c);
      const fl = t - figMem.at[i]; if (fl < .7) hi.ucirc(x, y, 2 + fl * 6, EMB, Math.round(255 * (1 - fl / .7))) });   // just changed by the machine
    if (now >= 0) { hi.rect(sx0 - 2, yOf(now) - 1, 3, 2, EMB); if (D.free) hi.uline(sx0 + 3, yOf(now), bx + bw, yOf(now), [120, 44, 8]) } }   // the note sounding now, on its line
  /* (Build 69) DRIFT | VARIATION side by side under the figure, each its own look (Build 72: LIFE where DRIFT was) */
  { const at = n => CTL.DIRECTION.findIndex(c => c.n === n), on4 = S.field === at('LIFE'), on5 = S.field === at('VARIATION'), y = PY + 152, h = 18, x4 = PX + 6.5, w4 = 90.5, val = S.life ? 'LIFE ' + S.life : 'LOCKED';
    hi.frame(x4, y, w4, h, HD); const k4 = Math.min(.714, (w4 - 22) / hi.textW(val)); hi.text(val, x4 + w4 / 2, y + 9 - 3.5 * k4, TX(S.life ? (on4 && S.editing ? EMB : WHITE) : MID, {align: 'c', sc: k4})); sideArrows(x4 + 4, x4 + w4 - 4, y + 6.3, on4);
    const x5 = PX + 103, w5 = 90.5; legendBox(x5, y, w5, h, 'VARIATION'); hi.text(lineOn() ? 'YOURS' : String(varNow()), x5 + w5 / 2, y + 6.3, TX(on5 && S.editing ? EMB : WHITE, {align: 'c'})); sideArrows(x5 + 4, x5 + w5 - 4, y + 6.3, on5) }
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
const rngBox = r => S.engine ? r === 3 ? [6.5, 90.25, 39, 22.4] : r === 4 ? [48.5, 90.25, 42, 22.4] : [6.5, 12.25 + r * 26, 186.5, 22.4] : [6.5, 12.25 + r * 31, 186.5, 26.6];   // (Build 73) four rows for BEDS and LEAD (their BASS), three for BASS
/* the notes the BASS plays as it is set, counted from the root of the chord */
function bassNotes(C) { if (!S.bass) return []; if (S.bass === 3) return [bassHome() - C.root]; if (S.bass === 4) { const p = fowPlan(); return [...new Set(p.m.filter((_, b) => !p.walk || p.slot[b] === S.slot))].map(m => m - C.root) } if (S.bass === 1 && S.bmv && S.auto && S.slots.length > 1 && !notesOn()) { const r = padRound(S.bmv), k = S.bmv + '|' + S.slot; return (padMemo.u[k] || (padMemo.u[k] = [...new Set(r.split(',').filter((_, b) => padMemo.s[b] === S.slot))])).map(m => m - C.root) }   // (Build 78) AUTO walks the chords: the notes the PAD holds under this chord, as it will be played (it lit the chord's whole round, of which often only the root sounds)
  if (S.bass === 1) return S.bmv ? [...new Set(C.mv.map(k => bassAt(C, k) - C.root))] : [0]; if (!S.bln) { const L = lanesNow(), mul = R.RATES[S.rate].mul, pb = Math.round(L.grid / mul), o = new Set(); for (let b = 0; b < 8; b++) for (const k of bassHits(L, mul, pb, b)) { const q = bassLine(b * pb + k, L, mul, pb, false); if (q) o.add(q.m - C.root) } return [...o] }   // (Build 76) FIFTHS as it is played on this groove: it used to light every note the line may choose from, one of which might never sound
  const L = lanesNow(), o = new Set(), g = L.grid; /* (Build 78) the bar the groove has: ODD METER has no eighth eighth, and its note was lit */ for (let n = 0; n < 4 * g; n++) { const q = bassWrit(n, L, 1, g, false); if (q) o.add(q.m - C.root) } return [...o] }
A.bassShown = () => { const C = bassCh(); return bassNotes(C).map(k => C.root + k) };   // (Build 78) for the tests: the bass notes RANGE lights, read only
function pgRange(L) {   // (Build 62, the menu law · 09-Range) three keyboards in rows; each names its octave (the menu frames the one in focus)
  const chord = chordNow(), lo = 12 * Math.floor(Math.min(...chord) / 12), playing = L.ev ? L.ev.midi - SHIFT[S.engine] : -1, four = S.engine !== 0, h = four ? 22.4 : 26.6, ty = four ? 4.2 : 6, kh = four ? 16.4 : 19.4, ky = four ? 3 : 3.6, bm = bassHear();
  for (let r = 0; r < 3; r++) { const y = PY + rngBox(r)[1], o = S.octs[r], act = o !== null, grab = S.field === r && S.editing;
    hi.frame(PX + 6.5, y, 186.5, h, HD);
    hi.text('OCT', PX + 13.5, y + ty, {c: act ? LIGHT : DIM, sc: .61, track: .65}); hi.text(octName(o), PX + 13.5, y + ty + 8.3, {c: act ? (grab ? EMB : WHITE) : DIM, sc: .96, track: .6});
    keyboard(PX + 46, y + ky, 9.32, kh, lo + (act ? o : 0) * 12, new Set(act ? chord.map(m => m + o * 12) : []), playing, act, 2);
    { const cy = y + ky + kh / 2, xm = PX + 39.6, xp = PX + 184.8; hi.uline(xm - 2.6, cy, xm + 2.6, cy, EMB); hi.uline(xp - 2.6, cy, xp + 2.6, cy, EMB); hi.uline(xp, cy - 2.6, xp, cy + 2.6, EMB) } }   // (Build 79) octClick
  if (four) { const y = PY + rngBox(3)[1], on = S.bass > 0, dial = bassDial(), grab = S.field === 3 && S.editing, g2 = S.field === 4 && S.editing, C = bassCh(), pcs = bassNotes(C).map(k => C.root + k);   // (Build 73) the BASS underneath: how it plays, its notes on one octave, its sound · (Build 76) and how often it moves, or which line it plays
    hi.frame(PX + 6.5, y, 39, h, HD);
    hi.text('BASS', PX + 13.5, y + ty, {c: on ? LIGHT : DIM, sc: .61, track: .65}); hi.text(BASS_MODES[S.bass], PX + 13.5, y + ty + 8.3, {c: on ? (grab ? EMB : WHITE) : DIM, sc: S.bass === 4 ? .63 : S.bass === 3 ? .84 : .96, track: .5});
    if (dial) { const w = S.bass !== 2 ? BASS_MOVES[S.bmv] : BASS_LINES[S.bln]; hi.frame(PX + 48.5, y, 42, h, HD); hi.text(S.bass !== 2 ? 'MOVES' : 'LINE', PX + 54, y + ty, {c: LIGHT, sc: .61, track: .65}); hi.text(w, PX + 54, y + ty + 8.8, {c: g2 ? EMB : WHITE, sc: Math.min(.8, .8 * 32 / hi.textW(w, .8)), track: .3}) }
    const x0 = dial ? 93.5 : 48.5; hi.frame(PX + x0, y, 193 - x0, h, HD); keyboard(PX + x0 + 4.5, y + ky, dial ? 5 : 8, kh, 24, new Set(pcs.map(m => 24 + pcOf(m))), bm < 0 ? -1 : 24 + pcOf(bm), on, 1);
    const nm = slotName(0, S.bassSnd), sx = dial ? 138.5 : 116, fit = w => Math.min(.72, .72 * (189 - sx) / hi.textW(w, .72)), sc = fit(nm), sp = nm.split(' '); let k = 0;
    /* (Build 77) a name that does not fit its frame as it is really drawn (a small screen draws no caption under .74, and the letters' spacing counts) is written on two lines, in place of the word SOUND: eight of the 33 ran out of the frame beside MOVES or LINE */
    if (sp.length > 1 && nm.length * (6 * hi.scOf(sc) + .3) - hi.scOf(sc) > 191.5 - sx) { const lg = i => Math.max(sp.slice(0, i).join(' ').length, sp.slice(i).join(' ').length); k = 1; for (let i = 2; i < sp.length; i++) if (lg(i) < lg(k)) k = i }
    if (k) [sp.slice(0, k).join(' '), sp.slice(k).join(' ')].forEach((w, i) => hi.text(w, PX + sx, y + ty + i * 9, {c: on ? WHITE : DIM, sc: fit(w), track: .3}));
    else { hi.text('SOUND', PX + sx, y + ty, {c: on ? LIGHT : DIM, sc: .61, track: .65}); hi.text(nm, PX + sx, y + ty + 9, {c: on ? WHITE : DIM, sc, track: .3}) } }
  /* how many notes the chord has | how many the arp is playing across the keyboards, mirrored about a hairline */
  const P = pool(), nc = String(new Set(chord.map(m => m % 12)).size), np = String(P.length), cy = PY + (four ? 127.5 : 122.5);
  hi.uline(PC, cy - 8.5, PC, cy + 8.5, HAIR);
  { const w = hi.text(nc, PC - 7, cy - 5.75, {c: WHITE, sc: 1.64, align: 'r'}); hi.text('IN THE CHORD', PC - 12 - w, cy - 2.1, {c: LIGHT, sc: .61, track: .65, align: 'r'}) }
  { const w = hi.text(np, PC + 7, cy - 5.75, {c: EMB, sc: 1.64}); hi.text('IN PLAY', PC + 12 + w, cy - 2.1, {c: LIGHT, sc: .61, track: .65}) }
  /* the whole piano, A0 to C8: a tick at every other key, a taller one at every C, and a line for every note the arp lives on */
  /* (Build 67 audit) the strip ended at C1 and C7 while notes are kept on A0–C8: a keyboard at +3 or -3 could show no line at all */
  const x0 = PX + 6.5, wx = 186.5 / 87, sy = PY + (four ? 153 : 150.7), xOf = m => x0 + (m - 21) * wx, cur = L.ev ? L.ev.midi : -1;
  hi.uline(x0, sy, x0 + 186.5, sy, MID);
  for (let m = 22; m <= 108; m += 2) { const c = m % 12 === 0; hi.uline(xOf(m), sy - (c ? 3 : 1.5), xOf(m), sy, c ? LIGHT : DIM) }
  [[21, 'A0', 'l'], [60, 'C4', 'c'], [108, 'C8', 'r']].forEach(([m, t, al]) => hi.text(t, xOf(m), sy + 2.5, {c: MID, sc: .55, track: .3, align: al === 'l' ? undefined : al}));
  for (const n of P) if (n >= 21 && n <= 108) hi.uline(xOf(n), sy - (n === cur ? 8.5 : 6.5), xOf(n), sy, n === cur ? EMB : WHITE);
  if (bassOn()) { const C = bassCh(), B = bassNotes(C); for (const v of B) { const n = C.root + v; hi.uline(xOf(n), sy - (n === bm ? 8.5 : 6.5), xOf(n), sy, n === bm ? EMB : WHITE) } }   // (Build 73) the BASS's own notes, at the low end
}
function pgTempo(L) {   // (Build 62, the menu law · 10-Tempo)
  /* (Build 72, Zac 12-21: "spice up that tempo meter to really look like a speed cockpit indicator") a ship's speed indicator: a blade of segments that grows
     with the speed, a pointer riding its inner edge, the number held in a sight, a tape sliding on either side, and streaks past the glass while it plays */
  const cx = PC, cy = PY + 98, ang = b => Math.PI * (1 + (b - 40) / 200), v = clamp(S.bpm, 40, 240), a = ang(v), tap = nowS() - (S.tapFlash || 0) < .15, grab = S.field === 0 && S.editing, at = (r, t) => [cx + .25 + Math.cos(t) * r, cy + .25 + Math.sin(t) * r];
  const shape = (pts, c, al) => { const g0 = hi.pen(c, al); g0.fillStyle = g0.strokeStyle; g0.beginPath(); pts.forEach((q, i) => i ? g0.lineTo(q[0], q[1]) : g0.moveTo(q[0], q[1])); g0.closePath(); g0.fill() };
  /* the streaks, in the two upper corners: longer the faster it goes, moving with the beat, still when the music is */
  { const run = S.playing ? (L.beat % 4 + L.ph) / 4 : .35, len = 3 + (v - 40) / 200 * 13; for (let sd = -1; sd < 2; sd += 2) for (let i = 0; i < 6; i++) { const t = -Math.PI / 2 + sd * (.62 + i * .085), far = Math.min(66 / -Math.sin(t), 87 / Math.abs(Math.cos(t))) + 2, r0 = 73, q = (run * (i % 2 ? 2 : 1) + i * .37) % 1, m = r0 + (far - r0) * q, e = Math.min(far, m + len); if (e - m > .8) { const [x0, y0] = at(m, t), [x1, y1] = at(e, t); hi.uline(x0, y0, x1, y1, MID, 60 + 150 * q) } } }
  /* the blade: a segment every 5, those up to the tempo lit, the last one white */
  for (let b = 40; b < 240; b += 5) { const k = (b - 40) / 200, t0 = ang(b + .55), t1 = ang(b + 4.45), r0 = 56, r1 = 59.5 + k * 9, lit = b < v, head = lit && b + 5 >= v; shape([at(r0, t0), at(r1, t0), at(r1 + .2, t1), at(r0, t1)], head ? WHITE : lit ? EMB : HD) }
  hi.ucirc(cx, cy, 53.8, DIM, 255, Math.PI, Math.PI * 2);
  for (let b = 40; b <= 240; b += 10) { const t = ang(b), major = b % 40 === 0, [x0, y0] = at(major ? 50.6 : 52.4, t), [x1, y1] = at(53.8, t); hi.uline(x0 - .25, y0 - .25, x1 - .25, y1 - .25, major ? LIGHT : DIM);
    if (major) { const [lx, ly] = at(43, t); hi.text(String(b), lx, ly - (b === 40 || b === 240 ? 3.6 : 1.9), {c: b <= v ? WHITE : MID, sc: .5, track: .3, align: 'c'}) } }
  { const w = .045; shape([at(55.4, a), at(50.2, a - w), at(51.5, a), at(50.2, a + w)], WHITE) }   // the pointer
  /* the number, in a sight */
  { const y0 = PY + 62.5, y1 = PY + 85.5, h = 25.5, c = tap || grab ? EMB : LIGHT; for (let sd = -1; sd < 2; sd += 2) { const x = cx + sd * h; hi.uline(x, y0, x, y0 + 4.5, c); hi.uline(x, y1 - 4.5, x, y1, c); hi.uline(x, y0, x - sd * 4.5, y0, c); hi.uline(x, y1, x - sd * 4.5, y1, c); if (hi.scOf(.5) <= .5) hi.uline(x, (y0 + y1) / 2, x + sd * 2.4, (y0 + y1) / 2, c) }   /* (on a small glass the numbers beside it are drawn larger) */
    hi.text(String(S.bpm), cx, PY + 65.3, {c: grab ? EMB : WHITE, sc: 2.4, track: 1, align: 'c'}); hi.text('BPM', cx, PY + 89.5, {c: LIGHT, sc: .61, track: .9, align: 'c'}) }
  /* the tapes: a mark every 5, sliding as the tempo moves, a caret at the tempo itself */
  for (let sd = -1; sd < 2; sd += 2) { const x = cx + sd * 86, y = PY + 77, H = 19; hi.uline(x, y - H, x, y + H, DIM);
    for (let b = Math.ceil((v - 24) / 5) * 5; b <= v + 24; b += 5) { const yy = y - (b - v) * H / 25; if (b < 40 || b > 240) continue; const big = b % 10 === 0; hi.uline(x, yy, x - sd * (big ? 5 : 2.8), yy, big ? LIGHT : DIM) }
    shape([[x - sd * 7.4, y + .25], [x - sd * 10.6, y - 1.9], [x - sd * 10.6, y + 2.4]], EMB) }
  hi.uline(PX + 6.5, PY + 113.8, PX + PW - 6.5, PY + 113.8, HAIR);
  for (let b = 0; b < 4; b++) { const x = cx + (b - 1.5) * 6 - 1.5; if (b === L.beat % 4) hi.rect(x, PY + 125.2, 3, 3, L.ph < .5 ? EMB : LIGHT); else hi.frame(x, PY + 125.2, 3, 3, DIM) }
  /* the numbers a producer wants for delays and samples, mirrored either side of TAP */
  const g = R.PATTERNS[S.pattern].grid, st = stepSeconds(g);
  hi.text('ONE STEP', PX + 9, PY + 135.4, {c: LIGHT, sc: .61, track: .65}); { const w = hi.text(String(Math.round(st * 1000)), PX + 9, PY + 143.5, {c: WHITE, sc: .96, track: .6}); hi.text('MS', PX + 11 + w, PY + 145.5, {c: LIGHT, sc: .5, track: .3}) }
  hi.text('ONE BAR', PX + 191, PY + 135.4, {c: LIGHT, sc: .61, track: .65, align: 'r'}); { const w = hi.text('S', PX + 191, PY + 145.5, {c: LIGHT, sc: .5, align: 'r'}); hi.text((tickSec(g) * g).toFixed(2), PX + 189 - w, PY + 143.5, {c: WHITE, sc: .96, track: .6, align: 'r'}) }
  hi.frame(PX + 81, PY + 133.2, 37.7, 16, tap ? EMB : LIGHT); hi.text('TAP', PC, PY + 138.7, TX(tap ? EMB : WHITE, {align: 'c', track: .9}));

}
/* CHORDS: the key on top (KEY and MAJOR / MINOR), the progressions that belong to it, the chords themselves as cards — each with its Roman
   numeral in the key — and AUTO at the foot. While a choice is open the cards show what it would give. */
/* (Build 62) where chord i's card sits: one row of up to four centred under PROGRESSION, or two rows (five to eight chords), each row centred */
let cbMixed = false;   // (Build 67 audit) the chords have different BARS: no chip stands for them, so the focus frame goes round the whole box, not round one chip
const chordRect = i => { const n = S.slots.length, rows = n > 4 ? 2 : 1, per = Math.ceil(n / rows), r = Math.floor(i / per), c = i % per, inRow = Math.min(per, n - r * per), gap = 9, w = Math.min(41.5, (187 - gap * (per - 1)) / per), h = rows > 1 ? 17 : 25.5, x0 = 100 - (inRow * w + (inRow - 1) * gap) / 2;
  return [x0 + c * (w + gap), rows > 1 ? 101.5 + r * 20.5 : 108.5, w, h] };
/* (Build 69) NOTES · CHANGES: two plain titles, the chosen one white with the orange mark under it (it is what the arp plays), and that page's window under them */
const SRC_T = [[20, -2, 75, 15], [105, -2, 75, 15]];
function pgNotesChanges(L) { const fo = S.field === 0;   // the titles in focus: no frame, the chosen one orange and underlined whole (◀ ▶ beside it while grabbed)
  [['NOTES', 1], ['CHANGES', 0]].forEach(([nm, v], i) => { const r = SRC_T[i], x = PX + r[0] + r[2] / 2, y = PY + 2.5, on = S.src === v, w = hi.text(nm, x, y, TX(on ? (fo ? EMB : WHITE) : MID, {align: 'c', track: 1.1}));
    if (on) { const mw = fo ? w : 10; hi.rect(x - mw / 2, y + 8, mw, 1, EMB); if (fo && S.editing) { hi.text('◀', x - w / 2 - 8, y + .5, {c: EMB, sc: .6, align: 'r'}); hi.text('▶', x + w / 2 + 8, y + .5, {c: EMB, sc: .6}) } } });
  hi.uline(PX + 6.5, PY + 14, PX + PW - 6.5, PY + 14, HAIR); (S.src ? pgNotes : pgChords)(L) }
function pgChords(L) { const ps = T.progsFor(S.mode), pv = S.progIdx >= 0 && ps[S.progIdx], playing = L.ev && !notesOn() ? L.ev.slot : -1   /* (Build 67 audit) no card is the one sounding while the arp plays your NOTES */, fd = S.field;
  /* (Build 62, the menu law · 04-Changes) KEY | SCALE, mirrored about a hairline */
  [['KEY', T.keyName(S.key, S.mode).split(' ')[0], 50, 1], ['SCALE', T.MODES[S.mode], 150, 2] /* (Build 67 audit) each word centred in its own box (50 and 150): they sat 3.5 off, an arrow on the focus frame */].forEach(([nm, v, cx, f]) => { const k = Math.min(1.93, 84 / (hi.textW(v) + (v.length - 1) * .6));
    hi.text(nm, PX + cx, PY + 29.5, {c: LIGHT, sc: .61, track: .65, align: 'c'}); hi.text(v, PX + cx, PY + 40.5 + 6.75 * (1 - k / 1.93), {c: WHITE, sc: k, track: .6, align: 'c'}); sideArrows(PX + cx - 40, PX + cx + 40, PY + 44.5, fd === f) });
  hi.uline(PX + 100, PY + 30, PX + 100, PY + 60, HAIR); hi.uline(PX + 6.5, PY + 72, PX + PW - 6.5, PY + 72, HAIR);
  hi.text('PROGRESSION', PC, PY + 81, {c: LIGHT, sc: .61, track: .65, align: 'c'});
  { const nm = pv && progActive() ? pv.name : 'YOUR OWN CHORDS'; hi.text(nm, PC, PY + 89.5, TX(pv && progActive() ? WHITE : LIGHT, {align: 'c', sc: .96, track: .8})); sideArrows(PX + 14, PX + PW - 14, PY + 90.5, fd === 3) }   // (its numerals are on the cards below, each under its own chord)
  const cbi = CTL.CHORDS.findIndex(q => q.k === 'cbars'), grab = S.editing && S.ctl === cbi; cbShown = fd === cbi || S.slots.length > 1;   // (Build 54) every card wears its number top right · (Build 74, Zac 12-23: "a little orange number in the corner of each chord") whenever there is more than one chord, not only on the BARS box
  S.slots.forEach((c, i) => { const [rx, ry, w, h] = chordRect(i), x = PX + rx, y = PY + ry, sel = i === S.slot, mine = grab && i === S.cbSel, two = h < 20, wd = cbShown && barsOf(i) > 9 ? 3.5 : 0;   // wd: (Build 74) a two-figure number (up to 16) gets a wider tab
    if (i && chordRect(i - 1)[1] === ry) hi.text('▶', x - 4.5, y + h / 2 - 1.2, {c: MID, sc: .4, align: 'c'});
    hi.frame(x, y, w, h, mine ? EMB : sel && fd === 4 ? LIGHT : HD); if (i === playing) hi.uline(x + 4, y + h - 1.5, x + w - 4, y + h - 1.5, EMB);
    if (cbShown) { if (two) hi.frame(x + w - 8 - wd, y, 8 + wd, 7.5, mine ? EMB : HD);   /* (Build 67 audit) on the small cards the bars number sits in its own corner tab: beside the name it read as part of the chord (Cm11 7) */ hi.text(String(barsOf(i)), x + w - (two ? 4 + wd / 2 : 2.5), y + (two ? 1.8 : 2), {c: mine ? WHITE : S.auto ? EMB : DIM, sc: .55, align: two ? 'c' : 'r'})   /* (Build 74) orange while AUTO steps the chords, grey while they hold (the bars they would get); the grabbed one white in its orange frame */ }
    const nm = T.chordBase(c, keyCtx()), k = Math.min(.96, (w - (cbShown ? (two ? 18 + 2 * wd : 16 + wd) : 5)) / hi.textW(nm)), rn = T.romanOf(c, S.key, S.mode);   // (the root chord: a bass note or an added note is shown in the editor)   // (Build 77) on the small cards the name is centred, so a wider tab takes its extra width from both sides (a name ran into a two-figure tab)
    const av = w - (cbShown ? (two ? 18 + 2 * wd : 16 + wd) : 5), col = sel ? WHITE : LIGHT, num = yy => { if (rn !== '—' && hi.textW(rn, .55) <= w - 3) hi.text(rn, x + w / 2, y + yy, {c: MID, sc: .55, align: 'c'}) };
    if (k >= .45 && hi.textW(nm, k) <= av + .5) { hi.text(nm, x + w / 2, y + (two ? 2.8 : 5.5) + 3.4 * (1 - k / .96), {c: col, sc: k, align: 'c'}); num(two ? 11.2 : 16.5) }
    else {   // (Build 67 audit) a name too long to fit at a readable size (it would shrink below .45, or a small screen cannot draw it smaller) is written on two lines, its bracket under it — on the small cards the bracket takes the numeral's line, and beside the bars tab the name takes the lower line
      const cut = nm.indexOf('('), a = cut > 0 ? nm.slice(0, cut) : nm, b = cut > 0 ? nm.slice(cut) : '', fl = Math.max(.5, hi.scOf(.01)), ln = (s, yy) => hi.text(fitW(s, w - .3, fl, 0), x + w / 2, y + yy, {c: col, sc: fl, align: 'c'}), d = cbShown ? 4.7 : 0;
      if (two) { if (cbShown) ln(hi.textW(nm, fl) <= w - .3 ? nm : a, 9.4); else { ln(a, 1.8); if (b) ln(b, 9.4); else num(11.2) } }
      else { ln(a, 2.5 + d); if (b) ln(b, 8.8 + d); num(b && d ? 19.6 : 16.5) } } });
  /* BARS PER CHORD: how many bars each chord lasts before the next (AUTO); OFF = the chords stay until LT · RT */
  { const all = S.slots.map((_, i) => barsOf(i)), same = all.every(v => v === all[0]), cur = S.auto ? (same && [1, 2, 4, 8].includes(all[0]) ? [1, 2, 4, 8].indexOf(all[0]) + 1 : -1) : 0, on = fd === cbi; cbMixed = cur < 0;   // (a chip lights when every chord has that many bars)
    hi.text('BARS PER CHORD', PC, PY + 145.3, {c: on ? WHITE : LIGHT, sc: .61, track: .65, align: 'c'});
    const order = [0, 1, 2, 3, 4].filter(q => q !== cur).concat(cur >= 0 ? [cur] : []);
    order.forEach(q => { const x = PX + 45.75 + q * 21.7, y = PY + 153.6, lit = q === cur; if (lit) hi.rect(x, y, 21.7, 13.8, TINT); hi.frame(x, y, 21.7, 13.8, lit ? EMB : HD); hi.text(['OFF', '1', '2', '4', '8'][q], x + 10.85, y + 4.4, TX(lit ? EMB : LIGHT, {align: 'c', track: .45})) }) }
}
/* NOTES: the source switch on top, then two octaves of keys from middle C — lit keys are orange, the cursor is the white frame (on a
   controller ◀▶ walk it, A lights or darkens the key; a click or a finger does the same on the key itself) — then the lit notes in the order
   they play (AS DRAWN follows it; UP, DOWN and the rest sort them) */
/* THE CHORD PICKER (Zac 12-16: "real music theory … what is every single variation of the A chord? … none of this made up goofy stuff. Super
   tight"): every chord of the theory library (theory.js QUALITIES, 41 of them) in chord-book order — triads, sus and power, sixths and adds,
   sevenths, ninths, elevenths, thirteenths, altered — on any of the 12 keys */
const NC_Q = T.FAMILIES.flatMap(f => f.q);
/* the chosen big chord, voiced inside the NOTES keyboard's two octaves (anything above folds down an octave), lit in rising order */
const ncQ = () => T.QUALITIES[NC_Q[S.ncType]] || T.QUALITIES[0];
const ncVoice = () => { const root = NOTES_LO + S.ncRoot; return [...new Set(ncQ().iv.map(x => { let m = root + x; while (m > NOTES_LO + 23) m -= 12; return m }))].sort((a, b) => a - b).slice(0, MAX_LIT) };
function applyNC() { S.notes = ncVoice(); S.src = 1; S.keys78 = true; ncPreview() }
/* a big chord is heard as it is chosen — at most every .12 s while ◀▶ is held (the last one always plays), so a held arrow never piles up voices */
let ncT = 0, ncPend = 0;
function ncPreview() { if (S.playing || !au.ready()) return; const now = nowS(); if (now - ncT < .12) { if (!ncPend) ncPend = setTimeout(() => { ncPend = 0; ncPreview() }, (.12 - (now - ncT)) * 1000 + 5); return }
  ncT = now; const t = au.now() + .02; S.notes.forEach((m, i) => au.note(t + i * .03, fold(m - 12 + regAdd()), .6, .6, S.engine, sndB(), Object.assign(soundOpt({shape: shapeNow(), pan: panFor(0, i, S.notes.length)}), {mono: false}))) }
const NK = {x: 6.5, y: 26, ww: 187 / 14, wh: 62, bw: 8, bh: 37};   // (Build 62, the menu law · 05-Notes)
function notesKeys() { const out = []; let wi = 0; for (let i = 0; i < 24; i++) { const black = [1, 3, 6, 8, 10].includes(i % 12);
  if (!black) { out.push({i, black, x: NK.x + wi * NK.ww, w: NK.ww, h: NK.wh}); wi++ } else out.push({i, black, x: NK.x + wi * NK.ww - NK.bw / 2, w: NK.bw, h: NK.bh}) } return out }
function notesKeyAt(x, y) { const ks = notesKeys(), inK = k => x >= k.x && x < k.x + k.w && y >= NK.y && y < NK.y + k.h;
  const k = ks.filter(k => k.black).find(inK) || ks.filter(k => !k.black).find(inK); return k ? k.i : -1 }
function pgNotes(L) { const fd = S.field, lit = new Set(S.notes), playing = L.ev && notesOn() ? L.ev.midi - SHIFT[S.engine] : -1;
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
    legendBox(bx, PY + 104, w, 18.5, q ? 'CHORD' : 'KEY');   /* (Build 69) each box names itself */ hi.text(txt, bx + w / 2, PY + 113.25 - 3.5 * k, {c: WHITE, sc: k, track: .6, align: 'c'}); sideArrows(bx + 5, bx + w - 5, PY + 110.5, on) });
  /* the lit notes ARE the picked chord: its name and formula, then its notes spelled the way the chord is written (A♭7 = A♭ C E♭ G♭) */
  if (S.notes.length && S.notes.join() === ncVoice().join()) { const info = ncq.name.toUpperCase() + '   ' + ncq.deg.join(' '), nm = S.notes.map(m => T.withOctave(T.toneName(S.ncRoot, ncq, m), m)).join('  ');
    hi.text(info, PC, PY + 127.5, {c: MID, sc: Math.min(.55, (PW - 12) / hi.textW(info)), track: .3, align: 'c'}); hi.text(nm, PC, PY + 135, {c: notesOn() ? WHITE : MID, sc: Math.min(.714, (PW - 12) / hi.textW(nm)), align: 'c'}) }
  else if (S.notes.length) { const order = T.spellNotes(S.notes).map((nm, k) => T.withOctave(nm, S.notes[k])).join('  '), k = Math.min(.714, (PW - 12) / hi.textW(order)), c = notesOn() ? WHITE : MID, ns = order.split('  '), h = Math.ceil(ns.length / 2);
    /* (Build 67 audit) where the letters cannot be drawn small enough for one line (a small screen) the notes are written as two: they ran off both sides */
    if (hi.textW(order, k) <= PW - 8) hi.text(order, PC, PY + 131, {c, sc: k, align: 'c'}); else { hi.text(ns.slice(0, h).join('  '), PC, PY + 127.5, {c, sc: k, align: 'c'}); hi.text(ns.slice(h).join('  '), PC, PY + 135, {c, sc: k, align: 'c'}) } }
  hi.frame(PX + 70, PY + 150, 60, 14.5, fd === 4 && S.notes.length ? LIGHT : HD); hi.text('CLEAR', PC, PY + 154.75, TX(S.notes.length ? LIGHT : DIM, {align: 'c', track: .9}));
}
/* SAVES: the chosen slot's card on top (its world, sound, chords, feel, effects), nine of the 99 slots as a ledger below */
function pgSaves(L, t) {
  const i = S.saveSel, sv = saves[i], now = nowS(), tx = PX + 56, tw = PW - 62;
  const msg = now < S.saveMsgUntil ? S.saveMsg : now < S.replaceUntil ? (S.slotAsk === S.saveSel ? 'X AGAIN TO DELETE · A RENAME' : S.userLoaded === S.saveSel ? 'X AGAIN TO SAVE' : 'X AGAIN TO REPLACE') : '';   // a message takes the header's place for a moment, so the two never collide
  if (S.naming) { const N = S.naming, bw = 8.7, x0 = PC - NAME_LEN * bw / 2;   // the name, letter by letter, the place being set in orange
    hi.text('NAME THIS PRESET', PC, PY + 2.5, TX(EMB, {align: 'c', track: 1.1})); hi.uline(PX + 6.5, PY + 14, PX + PW - 6.5, PY + 14, HAIR);
    for (let q = 0; q < NAME_LEN; q++) { const x = x0 + q * bw, on = q === N.pos; hi.frame(x + .5, PY + 30, bw - 1, 16, on ? EMB : HD); if (N.ch[q] !== ' ') hi.text(N.ch[q], x + bw / 2, PY + 34, {c: on ? WHITE : LIGHT, sc: 1.14, align: 'c'});
      if (on) { hi.text('▲', x + bw / 2, PY + 22, {c: EMB, sc: .7, align: 'c'}); hi.text('▼', x + bw / 2, PY + 50, {c: EMB, sc: .7, align: 'c'}) } }
    hi.text('SLOT ' + (N.slot + 1) + ' IS SAVED · A KEEPS THIS NAME', PC, PY + 62, TX(MID, {align: 'c', sc: .61})) }
  else if (msg || (S.recipe && S.bank)) { hi.text(msg || 'THE RECIPE', PC, PY + 2.5, TX(EMB, {align: 'c', track: 1.1})); hi.uline(PX + 6.5, PY + 14, PX + PW - 6.5, PY + 14, HAIR) }
  else header(['FACTORY', 'USER'], 1 - S.bank, S.field >= 0);   // (Build 61, Zac 12-17: "lead with FACTORY, not USER")
  /* the card: the world's picture in a square, then five lines — name · engine and sound · key · how it moves · its level and effects */
  const card = S.bank ? facCard(S.facSel) : sv, kl = sc => Math.min(1, Math.max(.8, hi.scOf(.01) / hi.scOf(sc))) /* (Build 67 audit) how far a line may shrink: to 80%, but never below the smallest letter this screen draws — there it is fitted whole instead */, line = (str, y, c, sc0) => { sc0 = sc0 || .714; const tr = sc0 > .8 ? .8 : .45, w = hi.textW(str, sc0) + (str.length - 1) * tr, k = Math.max(kl(sc0), Math.min(1, tw / w)); hi.text(fitW(str, tw / k, sc0, tr), tx, y + 2.5 * (1 - k), {c, sc: sc0 * k, track: tr * k}) };
  if (card && !S.naming) { const f = card.info, bx = PX + 6.5, by = PY + 23.5; hi.frame(bx, by, 41.5, 41.5, HD);
    iconWorld(f.e, bx + 20.5, by + 20.5, t, L, true, .6 * ICON_BULK[f.e]);
    line(card.name || f.sound, PY + 24, WHITE, .96); line(f.engine + ' · ' + f.sound, PY + 35.5, LIGHT);
    if (f.fac) line(f.key, PY + 43.5, WHITE); else { let str = f.key + ' · ' + f.bpm + ' BPM', q = 0; for (; q < f.chords.length; q++) { const nx = str + (q ? ' ' : ' · ') + T.noBass(f.chords[q]); if (hi.textW(nx + (q < f.chords.length - 1 ? ' +9' : ''), .714) + nx.length * .45 > tw / kl(.714)) break; str = nx } line(q === f.chords.length ? str : q ? str + ' +' + (f.chords.length - q) : str + ' · ' + f.chords.length + ' CHORDS', PY + 43.5, WHITE) }
    line(f.feel, PY + 51.5, LIGHT);
    let last = f.level, k = 0; for (; k < f.fx.length; k++) { const nx = last + (k ? ' ' : ' · ') + f.fx[k]; if (hi.textW(nx + (k < f.fx.length - 1 ? ' +9' : ''), .714) + nx.length * .45 > tw) break; last = nx }   // the effects that are on; if they don't all fit, the rest are counted, never cut mid-word
    line(k < f.fx.length ? last + ' +' + (f.fx.length - k) : last, PY + 60, MID) }   // (Build 73, Zac 12-22: "all of the orange text like riff with a hook, accumulator climb, disco octaves. I don't really like those descriptor texts anywhere") every card ends on its level and effects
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
/* a FACTORY preset's card, in the slot card's words: its own key, its tempo range, its progression, groove · direction · DRIFT, level, effects */
function facCard(i) { const f = FACTORY[i]; if (!f) return null; const pat = R.PATTERNS.find(p => p.id === f.pat), dir = R.DIRECTIONS[R.dirIndex(f.dir)], fx = [];
  for (const r of RACKKEYS) AU.RACKS[r].fx.forEach(x => { if (f.fx.some(([id]) => id === x.id)) fx.push(x.short) });
  return {name: f.name, info: {fac: true, e: f.eng, engine: engLabel(f.eng), sound: slotName(f.eng, f.snd), key: T.keyName(f.key, f.mode).split(' ')[0] + (f.mode ? 'm' : '') + ' · ' + (f.mode ? f.min : f.maj),
    chords: [], feel: [dir ? dir.name : 'UP', lifeOf(f) ? 'LIFE ' + lifeOf(f) : '', pat && pat.id !== 'straight' ? pat.name : ''].filter(Boolean).join(' · '), level: 'CX' + facCx(f) + ' ' + R.LEVEL_NAMES[facCx(f) - 1], fx}} }
/* (Build 60) lv: the preset's LEVEL in dB, set from a K-weighted loudness audit so they sit within a few dB of -14 LUFS (visible on SOUND, listed in its RECIPE) */
/* the FACTORY ledger: its number (▶ = the one the randomizer dealt last, or you loaded), its name, its tempo range */
/* OPEN RECIPE (Build 60, Zac 12-17: "here are all the tools visible that created them. And now you can make your own and save them right here"):
   every ingredient of a FACTORY preset, one line each, named by the page where it lives. A on a line loads the preset (if it isn't playing) and
   opens that page, so you can see the tool and turn it. Nothing is hidden: these lines are everything the preset sets. */
function recipeLines(i) { const f = FACTORY[i]; if (!f) return []; const dir = R.DIRECTIONS[R.dirIndex(f.dir)], pat = R.PATTERNS.find(p => p.id === f.pat), mach = !!MM[f.dir], fx = [], sh = f.shape || [5, 5, 5, 5];
  for (const r of RACKKEYS) AU.RACKS[r].fx.forEach(x => { const w = f.fx.find(([id]) => id === x.id); if (w) fx.push(x.short + ' ' + fxToDial(x.id, w[1])) });
  const L = [['ENGINE', engLabel(f.eng) + ' · ' + slotName(f.eng, f.snd)], ['ENGINE', f.mono ? 'VOICE MONO' : 'VOICE POLY'],
    ['SOUND', 'LEVEL ' + lvTxt(f.lv || 0)], ['SOUND', 'TONE ' + sh[0] + ' · PUNCH ' + sh[1]], ['SOUND', 'ATTACK ' + AU.dialPos(AU.dialSide(f.eng, slotB(f.eng, f.snd), 2, slotLab(f.eng, f.snd)), sh[2]) /* (Build 78) where the dial stands */ + ' · TAIL ' + sh[3]], ['CHORDS', T.keyName(f.key, f.mode)], ['CHORDS', f.mode ? f.min : f.maj],
    ['PATTERN', (f.steps ? 'USER' : pat ? pat.name : 'STRAIGHT') + ' · CX' + facCx(f)], ['PATTERN', R.RATES[f.rate].name + ' · GATE ' + Math.round(R.GATES[f.gate] * 100) + '%'],
    ...(f.swing ? [['PATTERN', 'SWING ' + Math.round(R.SWINGS[f.swing] * 100) + '%']] : []),
    ...(f.plen > 1 ? [['PATTERN', 'LENGTH ' + f.plen + ' BARS']] : []), ...(f.dyn ? [['PATTERN', 'DYNAMICS ' + f.dyn]] : [])];   // (Build 69) only when they are on
  /* (Build 67 audit) each line is filed under the page that holds its tool and is short enough to be read whole: a machine's DRIFT under DIRECTION, SWING under PATTERN (the machine line was cut on 23 presets, losing its DRIFT; SWING sat under TEMPO) */
  L.push(['PATTERN', 'METER ' + R.meterName(R.PATTERNS.indexOf(pat), f.poly || 0, f.rate) + ' · RESTS ' + (f.chance || 'OFF')], ['PATTERN', 'GHOSTS ' + (f.ghost && f.ghost2 ? GHOSTS[f.ghost] + ' + ' + GHOSTS[f.ghost2] : GHOSTS[f.ghost || f.ghost2 || 0])]);   // (Build 69) the rhythm under PATTERN, which note under DIRECTION
  L.push(...(mach ? [['DIRECTION', dir.name + ' · VARIATION ' + (f.seed || 1)], ['DIRECTION', lifeOf(f) ? 'LIFE ' + lifeOf(f) : 'LOCKED']] : f.take > 1 ? [['DIRECTION', (dir ? dir.name : 'UP') + ' · VARIATION ' + f.take], ['DIRECTION', lifeOf(f) ? 'LIFE ' + lifeOf(f) : 'LOCKED']] : [['DIRECTION', (dir ? dir.name : 'UP') + (lifeOf(f) ? ' · LIFE ' + lifeOf(f) : '')]]),   // (Build 72) LIFE
    ['RANGE', 'OCTAVES ' + (f.octs || [0]).map(o => (o > 0 ? '+' : '') + o).join(' ')], ...(f.bass && f.eng ? [['RANGE', 'BASS ' + BASS_MODES[f.bass] + ((f.bass === 1 || f.bass === 4) && f.bmv ? ' ' + BASS_MOVES[f.bmv] : f.bass === 2 ? ' ' + BASS_LINES[f.bln || 0] : '')], ['RANGE', 'BASS · ' + slotName(0, f.bsnd === undefined ? 11 : f.bsnd)]] : []) /* (Build 77) how the bass plays and which sound plays it on a line each, the sound named as the ENGINE line names one: together they were cut ('BASS ARP OCTAVES · DEEP HO') */, ['TEMPO', f.bpm + ' BPM'],
    ['PLAY', fx.length ? fx.join(' · ') : 'NO EFFECTS'],
    ...FXC.filter(c => f.fxe && f.fxe[c.u]).map(c => ['PLAY', c.n + ' EVOLUTION ' + f.fxe[c.u] + '%']), ...Object.keys(AU.FXP_DEF).filter(k => f.fxd && f.fxd[k] !== undefined && f.fxd[k] !== AU.FXP_DEF[k]).map(k => ['PLAY', PUNCH_NAME[k] + ' ' + fxdTxt(k, f.fxd[k], Object.fromEntries((f.fx || []).filter(x => x[1])))])); return L }   // (Build 78) and the EVOLUTION and the effect dials it was kept with, one line each: nothing is hidden (a preset kept with them loaded them, but its recipe did not say so); a TIME as the EFFECTS page reads it for the preset's own effects (PING PONG plays its echoes at half the time)
const RECIPE_PAGE = {ENGINE: 'ENGINE', SOUND: 'SOUND', CHORDS: 'CHANGES', PATTERN: 'PATTERN', DIRECTION: 'DIRECTION', RANGE: 'RANGE', TEMPO: 'TEMPO', PLAY: 'EFFECTS'};
const recTop = n => clamp(S.recSel - 4, 0, Math.max(0, n - SAVE_ROWS));   // the recipe scrolls: its line stays in view
function recipeKey(k, rep) { const n = recipeLines(S.facSel).length;
  if (k === 'up' || k === 'down') S.recSel = clamp(S.recSel + (k === 'down' ? 1 : -1), 0, n - 1); else if (k === 'a' && !rep) recipeGo(); else if ((k === 'b' || k === 'x') && !rep) S.recipe = false; else if ((k === 'y' || k === 'select') && !rep) play(!S.playing); else if (k === 'start' && !rep) { S.recipe = false; resume() } }   // (Build 66 audit: START and SELECT keep their meaning here too)
function recipeGo() { const ln = recipeLines(S.facSel)[S.recSel]; if (!ln) return; const mine = S.hear ? S.hear.p : null; if (mine) testDrop(); S.hear = null; if (lastRecipe !== S.facSel || S.presetName !== FACTORY[S.facSel].name) { S.undo = mine || capture(); if (!mine) testDrop(); loadFactory(S.facSel) } else if (mine) S.undo = mine; S.recipe = false;
  if (ln[0] === 'PLAY') S.fxCat = Math.max(0, FXC.findIndex((c, i) => fxCatOn(i))); const mi = MENU.findIndex(m => m.k === (ln[0] === 'PLAY' ? 'EFFECTS' : ln[0])); if (mi >= 0) { S.menuIdx = mi; S.mlv = 0; enterPage();   /* (Build 69) the effects line opens EFFECTS, on the first kind the preset uses */ if (ln[0] === 'PATTERN' && /^LENGTH /.test(ln[1])) S.ctl = S.field = CTL.PATTERN.findIndex(c => c.n === 'LENGTH'); if (ln[0] === 'PATTERN' && /^DYNAMICS /.test(ln[1])) S.ctl = S.field = CTL.PATTERN.findIndex(c => c.n === 'DYNAMICS'); if (ln[0] === 'DIRECTION' && /(^| · )LIFE |^LOCKED$/.test(ln[1])) S.ctl = S.field = CTL.DIRECTION.findIndex(c => c.n === 'LIFE') } }   // (Build 72) the LIFE line opens on LIFE
function recipeRows() { const L = recipeLines(S.facSel), top = recTop(L.length); scrollBar(top, L.length);
  for (let q = 0; q < SAVE_ROWS && top + q < L.length; q++) { const r = top + q, [pg, txt] = L[r], y = PY + SAVE_Y + q * SAVE_ROW, sel = r === S.recSel, nm = RECIPE_PAGE[pg] || pg;
    const tx = Math.max(54, 19.4 + hi.textW('DIRECTION', .55));   // (Build 67 audit) the words start clear of the longest page name, at any letter size (on a small screen DIRECTION ran into them)
    rowSel(y, sel); hi.text(nm, PX + 11, y + .6, {c: sel ? EMB : DIM, sc: .55, track: .3}); hi.text(fitW(txt, 186 - tx), PX + tx, y, TX(sel ? WHITE : LIGHT, {track: .45})) } }
function facRows() { facView(); const N = FACTORY.length, i = S.facSel; scrollBar(S.facTop, N, FAC_ROWS);
  for (let q = 0; q < FAC_ROWS && S.facTop + q < N; q++) { const r = S.facTop + q, y = PY + SAVE_Y + q * SAVE_ROW, f = FACTORY[r], sel = r === i, cur = r === lastRecipe;
    rowSel(y, sel); if (cur) hi.text('▶', PX + 11, y + .9, {c: EMB, sc: .5});   // ▶ = the one the randomizer dealt last, or you loaded
    rowNum(y, String(r + 1), cur || sel ? EMB : DIM);
    const rw = rowBpm(y, f.bpm, sel, '', OWNER && hi.scOf(.5) > .5 ? 8 : 0) /* (Build 67 audit) where the letters are drawn larger the tempo steps left, clear of the rating */; hi.text(fitW(f.name, 140 - rw), PX + 28, y, TX(sel || cur ? WHITE : LIGHT, {track: .45}));
    if (OWNER) { const rt = rates.fac[f.name]; hi.text(rt == null ? '-' : String(rt), PX + 190.5, y + .6, {c: rt == null ? DIM : rt >= 7 ? EMB : sel ? WHITE : MID, sc: .61, track: .3, align: 'r'}) } }   // (Build 69) the owner's only   // (Build 65) its rating
  if (OWNER) { const rt = rates.fac[facNow()]; hi.text('RATE', PX + 6.5, PY + ERATE_Y + 1.3, {c: LIGHT, sc: .61, track: .65});   // (Build 65) the chosen preset's rating: ten boxes at the foot of the page, as on ENGINE (a finger sets it)
    for (let k = 1; k <= 10; k++) { const xx = PX + 28.9 + (k - 1) * 16.4; if (rt != null && k <= rt) hi.rect(xx, PY + ERATE_Y, 14.8, 6.8, k === rt ? EMB : LIGHT); else hi.frame(xx, PY + ERATE_Y, 14.8, 6.8, HD) } } }
function pgButtons() {   // (Build 62, the menu law · 13-Buttons)
  const cx = PC, cy = PY + 41.1, d = 17.9, bottom = layNow() === 'bottom';
  const pos = bottom ? {y: [0, -1], b: [1, 0], a: [0, 1], x: [-1, 0]} : {x: [0, -1], a: [1, 0], b: [0, 1], y: [-1, 0]};
  for (const k in pos) { const x = cx + pos[k][0] * d, y = cy + pos[k][1] * d, isA = k === 'a';
    if (isA) hi.udisc(x, y, 7.6, EMB); else hi.ucirc(x, y, 7.6, LIGHT); hi.text(k.toUpperCase(), x + .3, y - 2.1, {c: isA ? INK : WHITE, sc: .61, align: 'c'}) }
  hi.text(bottom ? 'A ON THE BOTTOM' : 'A ON THE RIGHT', PC, PY + 72.8, TX(LIGHT, {align: 'c', track: 1.4})); sideArrows(PX + 53, PX + 147, cy - 3.5, S.field === 0);   // (Build 67 audit) this chooser wears its ◀ ▶ like every other
  { const nm = padActive ? (padActive === nativePad ? nativePad.name || '' : padProfile(padActive.id, padActive.mapping, false).name).toUpperCase() : ''; if (nm) hi.text(fitW(nm, PW - 20, .55, .3), PC, PY + 81.5, {c: MID, sc: .55, track: .3, align: 'c'}) }   // (Build 62) the controller in hand, by name — only while one is in hand   // (Build 77) in the apps: the name the app gave (every app controller read NATIVE)
  hi.uline(PX + 6.5, PY + 89, PX + PW - 6.5, PY + 89, HAIR);
  /* the whole instrument on one card, in two columns */
  const tri = (x, y, dir) => { const g = hi.pen(WHITE); g.fillStyle = g.strokeStyle; g.beginPath(); if (dir === 'u') { g.moveTo(x, y - 1.6); g.lineTo(x + 1.9, y + 1.2); g.lineTo(x - 1.9, y + 1.2) } else if (dir === 'd') { g.moveTo(x, y + 1.6); g.lineTo(x + 1.9, y - 1.2); g.lineTo(x - 1.9, y - 1.2) } else if (dir === 'l') { g.moveTo(x - 1.6, y); g.lineTo(x + 1.2, y - 1.9); g.lineTo(x + 1.2, y + 1.9) } else { g.moveTo(x + 1.6, y); g.lineTo(x - 1.2, y - 1.9); g.lineTo(x - 1.2, y + 1.9) } g.closePath(); g.fill() };
  [[['HOLD ABXY', 'PUNCH FX'], ['LB · RB', SH_WORD[SHOULDERS.r[0]]], ['LT · RT', SH_WORD[SHOULDERS.r2[0]]], ['START', 'MENU'], [padSticks === 1 ? 'STICK' : 'R STICK', 'SWIRL']], [['HOLD DPAD', 'PUNCH FX'], ['SELECT', 'PLAY · STOP'], ['●', 'RANDOMIZE'], [padSticks === 1 ? 'STICK' : 'STICKS', 'SHAPE PUNCH'], ['HOLD ' + (SHOULDERS.r2[0] === 'chord' ? 'LT/RT' : 'LB/RB'), 'AUTO']]].forEach((col, ci) => {   // (Build 70) the front all punches: the bumpers the complexity, the triggers the chords; holding a punch, the sticks shape it   // (Build 77) AUTO's shoulders are read from the table too, as the two rows above and the play screen's hint are (it was written out: HOLD LT/RT)
    const x0 = PX + (ci ? 104.5 : 6.5), x1 = x0 + 88.5, vx = x0 + (ci ? 36.5 : 40.7);
    col.forEach(([k, v], r) => { const y = PY + 97 + r * 16.5;
      if (k === 'HOLD DPAD' && !keysOn) { const w = hi.text('HOLD', x0, y - 2.1, {c: WHITE, sc: .61, track: .4}), c0 = x0 + w + 6; tri(c0, y - 3.1, 'u'); tri(c0, y + 3.1, 'd'); tri(c0 - 3.1, y, 'l'); tri(c0 + 3.1, y, 'r') }   // (Build 70) the d-pad, drawn
      else if (k === '●' && !keysOn) hi.udisc(x0 + 2, y, 1.4, WHITE);
      else hi.text(k === 'HOLD DPAD' ? 'HOLD 1 - 4' : k === '●' ? 'R' : wordsOf(k), x0, y - 2.1, {c: WHITE, sc: .61, track: .4});
      /* (Build 67 audit) where the letters are drawn larger (a small screen) the words no longer fit a shared left edge — HOLD ABXY ran into EFFECTS and STOP lost its P — so there each word ends at its column's right edge */
      if (hi.scOf(.61) > .61 || v === 'AUTO') hi.text(v, x1, y - 2.5, TX(LIGHT, {track: .45, align: 'r'})); else hi.text(fitW(v, x1 - vx, .714, .45), vx, y - 2.5, TX(LIGHT, {track: .45})); hi.uline(x0, y + 8.25, x1, y + 8.25, HAIR) }) });
}
function pgResume(L) {
  const cx = PC, cy = PY + 78, c = L.on && L.ph < .2 ? EMB : HL;
  hi.uline(cx - 10, cy - 18, cx - 10, cy + 18, c); hi.uline(cx - 10, cy - 18, cx + 20, cy, c); hi.uline(cx - 10, cy + 18, cx + 20, cy, c);
  hi.ucirc(cx, cy, 30, HD);
  label('BACK TO THE MUSIC', PY + 128, WHITE);
}
/* LAB: ACTIVE EXPERIMENTS FOR NEW PRESETS — BASS | BEDS | LEAD, the engine's 33 patches (each plays as you land on it), and its rating */
function pgLab(L) { const fd = S.field, list = labList(S.labEng), sel = S.labSel[S.labEng]; labView();   // (Build 62, the menu law · 15-Lab)
  header(['BASS', 'PADS', 'LEAD'], S.labEng, fd === 0);
  { const ty = PY + 27.1, th = 9 * 10.5, bh = Math.max(6, th * 9 / Math.max(9, list.length)), by = ty + (th - bh) * S.labTop / Math.max(1, list.length - 9);
    hi.uline(PX + 193, ty, PX + 193, ty + th, HAIR); hi.rect(PX + 192.5, by, 1, bh, LIGHT) }
  for (let q = 0; q < 9; q++) { const i = S.labTop + q, x = list[i]; if (!x) break; const y = PY + 27.1 + q * 10.5, on = i === sel && S.lab === x.id, r = labRate[x.id], cs = i === sel;
    if (cs) { hi.rect(PX + 6.5, y, 181.5, 10.5, SELF); hi.rect(PX + 6.5, y, 1, 10.5, EMB) }
    hi.text(String(i + 1).padStart(2, '0'), PX + 11, y + 3.4, {c: cs ? EMB : DIM, sc: .55, track: .3});
    hi.text(fitW(x.name, 140), PX + 25.2, y + 2.75, TX(on || cs ? WHITE : LIGHT, {track: .45}));
    hi.text(r == null ? '-' : String(r), PX + 184, y + 2.75, TX(r == null ? DIM : r >= 7 ? EMB : cs ? WHITE : MID, {align: 'r'})) }
  /* the chosen patch as it is being tested, and the buttons that test it */
  const cur = list[sel], r = cur ? labRate[cur.id] : null;
  if (cur) { const t = labTweak(cur); [[t.mono ? 'MONO' : 'POLY', 'LT · RT', 6.5], ['OCTAVE ' + (t.oct > 0 ? '+' + t.oct : t.oct), 'LB · RB', 103]].forEach(([v, k, x]) => {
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
  ctr('ARPCADE', 19.5, WHITE, 1, 1.8); ctr(BUILD_TAG, 29.5, LIGHT, .55, .9);
  ctr('CREATED + COMPOSED BY', 38, LIGHT, .55, .6); ctr('BAZOOKA ZAC', 45, WHITE, .714, .6);
  rule(56);   // (Zac 12-17: no heading and no "NOT MINE" — it said "yours" twice)
  ctr('ARPCADE IS AN INSTRUMENT.', 63, WHITE); ctr('WHAT YOU MAKE WITH IT IS YOURS.', 71, WHITE); ctr('PLAY IT AND USE IT HOWEVER YOU WANT.', 79, WHITE);
  rule(89);
  ctr('PRIVACY', 95, LIGHT, .55, .9);
  ctr('NOTHING YOU DO IS COLLECTED.', 103, WHITE); ctr('NO ACCOUNTS, NO ADS, NO TRACKING.', 111, WHITE); ctr('ARPCADE.GITHUB.IO/PRIVACY', 119, EMB);
  rule(129);
  ctr('CONTACT', 135, LIGHT, .55, .9); ctr('BAZOOKAZAC@GMAIL.COM', 142.5, WHITE);
  ctr('COPYRIGHT 2026 BAZOOKA ZAC', 155, MID, .55, .6) }
/* the ARPCADE mark: three white blocks climbing to an orange one (the logo), u = one block */
function logoMark(cx, cy, u) { const x0 = cx - 2 * u, y0 = cy + u; hi.rect(x0, y0, u, u, WHITE); hi.rect(x0 + u, y0 - u, u, u, WHITE); hi.rect(x0 + 2 * u, y0 - 2 * u, u, u, WHITE); hi.rect(x0 + 3 * u, y0 - 3 * u, u, u, EMB) }
function pgQuit() {   // (Build 62, the menu law · 17-Quit)
  const cx = PC, cy = PY + 70.6; const lit = S.field === 0; hi.frame(PX + 81.2, PY + 51.8, 37.6, 37.6, lit ? EMB : LIGHT); hi.ucirc(cx, cy + .8, 6.8, lit ? EMB : WHITE, 255, -Math.PI * .3, Math.PI * 1.3); hi.uline(cx, cy - 8, cx, cy, lit ? EMB : WHITE);   // the power mark   // (Build 68) the button you are on lights orange, the colour of the A that presses it
  hi.text('STOP THE MUSIC', PC, PY + 100.9, {c: WHITE, sc: .96, track: 1.2, align: 'c'}); hi.text(window.ArpNative ? 'CLOSE ARPCADE' : 'BACK TO THE TITLE', PC, PY + 114, {c: LIGHT, sc: .61, track: .9, align: 'c'});   // (Build 67 audit) inside the Android app QUIT closes the app, so the line says so

}
/* ══ ARCADE (Build 66) ══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
   A true arcade game on every button of the handheld; A on the menu's ARCADE row is the only way in, START the only way out. SETTINGS (SELECT) starts and stops the music and opens the list of
   armed buttons. However many are armed, the chart is made to fit the arpeggio: it should feel like finger-drumming the beat. Hits in a row make a
   streak, and points multiply — more with more buttons armed, and more at a higher complexity. One big white pixel ship looms at the end of the road; the only rewards on screen are
   the small impact bursts and the judgements. The road, lanes, colours, gates and feel follow the design handoff — drawn in ARPCADE's own
   lettering, frames and lines, on ARPCADE's own clock.
   THE CHART IS THE ARP. While ARCADE is open the sequencer plans 1.85 s ahead instead of 0.2 s, so every note it is going to play is known before
   it sounds and flies down the road toward its gate, crossing it exactly when you hear it (the heard clock: the device's output delay counted).
   Each note takes the armed button that matches its place among the chord's notes — low on the left, high on the right — so the arpeggio's shape
   is the fingering, on as many buttons as you armed.
   SCORE (density over time: hits and armed buttons make a minute's score, so scores compare across engines, complexities and patterns):
   each hit earns PERFECT 100 / GREAT 60 / GOOD 30 × the
   BUTTONS multiplier (1 = ×0.5, 2 = ×1, 3 = ×1.5, 4 = ×2, 5 = ×3, 6 = ×4.5, 7 = ×7, 8 = ×10) × the STREAK multiplier (×1, then ×2 from 10 in a row,
   ×3 from 25, ×4 from 50, ×5 from 100, ×6 from 200) × the COMPLEXITY multiplier (complexity 1 = ×1, then ×1.2, ×1.4, ×1.6, ×1.8, ×2, ×2.5 and ×3 at 8:
   the complexity is the difficulty, so slow and simple never wins — Build 67 audit). A note let past, or a press with nothing to hit, ends the streak;
   the empty press also locks its button for a moment, and nothing counts before the first press. THE MINUTE: your first press
   starts a one-minute clock that runs round and round (SETTINGS pauses it); what you score inside one turn of it is that minute's score — the one
   number that compares any sound, groove and speed. Kept: this SESSION's total (the big number), best minute and best streak; and for ALL TIME the
   best minute, the best streak and the total of every hit ever. Arming other buttons starts a fresh minute and a fresh streak. */
const AR_RED = [255, 45, 58], AR_GREEN = [47, 209, 88], AR_BLUE = [61, 123, 255], AR_OFF = [74, 74, 74];   // (the one place the palette branches: Zac 12-18)
const AR_LANES = [{keys: ['l', 'l2'], sym: 'LB', c: AR_RED}, {keys: ['left'], sym: '<', c: AR_GREEN}, {keys: ['up', 'down'], sym: '^', c: EMB}, {keys: ['right'], sym: '>', c: AR_BLUE},
  {keys: ['y'], sym: 'Y', c: EMB}, {keys: ['x', 'b'], sym: 'X/B', c: AR_BLUE}, {keys: ['a'], sym: 'A', c: AR_GREEN}, {keys: ['r', 'r2'], sym: 'RB', c: AR_RED}];   // hand order, left to right: A is the rightmost face button
const AR = {VX: 160, VY: 50.7, HY: 181.3, APP: 1.8, LEAD: 1.85, GR: 10.7, SY: 216, P: .035, G: .07, OK: .11, T: .35, CAL0: -.09, CAL1: .35, LOCK: .15, WARN: .6, SAME: .15};   // vanishing point · strike line · approach · gate radius · ship · the timing windows (s)
const AR_BUTTONS_X = [0, .5, 1, 1.5, 2, 3, 4.5, 7, 10], AR_BASE = [100, 60, 30], AR_TAGS = ['PERFECT', 'GREAT', 'GOOD', 'MISS'], AR_KEY = 'arpcade.arcade.v1';
/* (Build 67 audit) AR's later numbers, in seconds: T how far from a note a press can still teach the timing · CAL0 … CAL1 the learned timing's bounds
   (the lower one inside the miss line, so an on-time press always lands on its note) · LOCK how long a button is dead after an empty press ·
   WARN the least warning a charted note gives · SAME on one button two quick notes may follow each other, a third must leave this much room.
   THE COMPLEXITY IS THE DIFFICULTY: every hit is worth ×AR_CX_X[complexity], and two charted notes are never closer than AR_FLOOR[complexity] s. */
const AR_CX_X = [0, 1, 1.2, 1.4, 1.6, 1.8, 2, 2.5, 3], AR_FLOOR = [0, .33, .33, .2, .17, .12, .115, .11, .11];
/* which complexity a step of this groove's main figure first appears at (a level only ever adds steps to the one below); 9 = a step the groove rests on */
const AR_BORN = {}, arBorn = pos => { if (S.user && S.ustep) return S.ustep[pos] ? 1 : 9; const k = S.pattern * 4 + (S.poly | 0); let b = AR_BORN[k]; if (!b) { b = AR_BORN[k] = []; for (let c = 8; c >= 1; c--) R.lanesFor(S.pattern, c, S.poly).lanes[0].hits.forEach((h, i) => { if (h) b[i] = c }) } return b[pos] || 9 }, arCx = () => clamp(S.cx | 0, 1, 8);
const AR_LEVELS = ['', 'DORMANT', 'STARDUST', 'METEOR', 'SOLAR FLARE', 'RED GIANT', 'STARQUAKE', 'GAMMA BURST', 'BIG BANG'];   // how many buttons are armed, as a sky growing more violent (Zac 12-18: "planetary escalations ... of intensity, of explosivity, of largeness")
const arStreakX = s => s >= 200 ? 6 : s >= 100 ? 5 : s >= 50 ? 4 : s >= 25 ? 3 : s >= 10 ? 2 : 1;
const arc = {on: false, settings: false, armed: [0, 0, 1, 1, 1, 1, 0, 0], notes: [], bars: [], fx: [], press: new Array(8).fill(-9), glow: new Array(8).fill(-9), lock: new Array(8).fill(-9),
  streak: 0, judged: 0, acc: 0, bank: 0, bankT: 0, bankAt: -9, shake: -9, toast: '', toastT: -9, wasPlaying: false, ui: {},
  min: {on: false, el: 0, t0: 0, score: 0, k: 0}, ses: {total: 0, bestMin: 0, bestStreak: 0}, all: {total: 0, bestMin: 0, bestStreak: 0}, saveT: 0, dirty: false,
  cal: 0, calS: [], calT: -9, ghosts: [], lastT: -9, dryT: -9, mp: -1, mt: -9, far: '', duck: false, duckT: -9};
{ const num = v => { v = Math.floor(+v || 0); return v > 0 && v < 1e15 ? v : 0 }; /* (Build 67 audit) a stored count that is not a sane number is 0 */ try { const o = JSON.parse(localStorage.getItem(AR_KEY) || 'null'); if (o) { if (Array.isArray(o.armed) && o.armed.length === 8 && o.armed.some(Boolean)) arc.armed = o.armed.map(v => v ? 1 : 0);
  const a = o.all || {}; arc.all = {total: num(a.total), bestMin: num(a.bestMin), bestStreak: Math.max(num(a.bestStreak), o.best ? num(o.best.streak) : 0)}; if (Number.isFinite(+o.cal) && +o.cal >= AR.CAL0 && +o.cal <= AR.CAL1) arc.cal = +o.cal /* (Build 67 audit) a stored timing outside the bounds is dropped, not pinned to them */ } } catch (e) {} }
const arSave = () => { arc.dirty = false; arc.saveT = nowS(); try { localStorage.setItem(AR_KEY, JSON.stringify({armed: arc.armed, all: arc.all, cal: +arc.cal.toFixed(4)})) } catch (e) {} };
/* ARCADE's clock (Build 66, Zac 12-18: "the timing for the arcade was off with the arpeggio hits ... It needs to be impeccable timing"): what you
   hear, less what this device's speaker path adds beyond what the browser reports (many phones under-report it). arc.cal is learned from your own
   presses — the median of eight, six tenths of it taken each time, and only when the presses agree (Build 67 audit) — and kept for this device; notes are drawn and judged on this one clock. */
const arNow = () => au.heard() - arc.cal;
/* (Build 67 audit) the timing is learned only when the presses AGREE: the median of eight, and six of them within 50 ms of it. A player who is
   early or late by a steady amount is learned; blind or stray presses, which fall anywhere, teach nothing. */
function arLearn(err) { arc.calS.push(err); if (arc.calS.length < 8) return; const s = arc.calS.slice().sort((a, b) => a - b), med = s[s.length >> 1]; arc.calS.length = 0;
  if (Math.abs(med) > .012 && s.filter(v => Math.abs(v - med) < .05).length >= 6) { arc.cal = Math.max(AR.CAL0, Math.min(AR.CAL1, arc.cal + med * .6)); arc.dirty = true } }
/* THE MISS (Zac 12-18: "in arcade mode only, maybe we can replicate the missing sound when you actually miss"): the instrument drops out — its voices
   fall to a whisper in 15 ms — until your next hit brings it back (or 1.2 s passes). Echoes and the drums ring on. ARCADE only. */
const arDuck = on => { if (arc.duck === on) return; arc.duck = on; arc.duckT = nowS(); au.arcDuck(on) };
const arDigits = (v, pad) => String(Math.floor(Math.min(Math.max(0, v), 999999999999))).padStart(pad || 1, '0');   // room for twelve digits
/* what a hit is worth now: the armed buttons, but never more buttons than the playing sound has notes (its pool, as last heard) */
const arReach = () => { const n = arOn().length, p = arc.on && arc.pool ? arc.pool : pool().length; return Math.min(n, p || n) }, arWorthS = () => { const n = arOn().length, r = arReach(), c = arCx(); return [n + (n === 1 ? ' BUTTON ×' : ' BUTTONS ×') + AR_BUTTONS_X[r], 'COMPLEXITY ' + c + ' ×' + AR_CX_X[c]].concat(r < n ? [r + (r === 1 ? ' NOTE' : ' NOTES')] : []) },   // (Build 67 audit) each multiplier beside what earns it   // (Build 77) outside a run the reach is read from the notes there are now: the page promised the full buttons multiplier before the first run (×10 where the game pays ×1.5), and kept the last run's afterwards
  arFit = (segs, w, sc, tr) => { let s = segs.join(' · '); while (segs.length > 1 && hi.textW(s, sc) + tr * (s.length - 1) > w) { segs = segs.slice(0, -1); s = segs.join(' · ') } return s }, arWorth = () => arWorthS().join(' · ');   // (arFit: as many of the parts as the place has room for)
const arMinEl = () => arc.min.on ? arc.min.el + (arc.settings ? 0 : nowS() - arc.min.t0) : 0;   // how far round the minute's clock is
const arOn = () => arc.armed.map((v, i) => v ? i : -1).filter(i => i >= 0), arLaneX = L => 62 + L * 28, arLaneOf = k => AR_LANES.findIndex(l => l.keys.includes(k));
const arQ = dt => (1 / (1 + 4 * dt / AR.APP) - .2) / .8, arY = q => AR.VY + (AR.HY - AR.VY) * q, arX = (lx, q) => AR.VX + (lx - AR.VX) * q;   // the road's perspective: q = 1 at the gates, 0 at the vanishing point
const arToast = s => { arc.toast = s; arc.toastT = nowS() };
function arFresh() { arc.min = {on: false, el: 0, t0: 0, score: 0, k: 0}; arc.streak = 0; arc.judged = 0; arc.acc = 0; arc.fx.length = 0; arc.ghosts.length = 0; arc.lastT = arc.dryT = -9; arc.mp = -1; arc.lock.fill(-9); arDuck(false) }   // a fresh minute and streak (the session's totals stay)
function arcOpen() { if (arc.on) return; arc.on = true; arc.settings = false; arc.far = ''; arc.wasPlaying = S.playing; arFresh(); arc.notes.length = 0; arc.bars.length = 0; S.screen = 'arcade'; S.held = null;
  { const LF = lanesNow(), len = Math.round(LF.grid / R.RATES[S.rate].mul) * stepSeconds(LF.grid); barTimes.forEach((t, i) => arc.bars.push({t, len, n: barNo - (barTimes.length - 1 - i)})) }   // the bar lines already planned: the chart knows the beat from the first note
  if (S.playing) { const now = arNow(); for (const e of events) if (e.t > now + .05) arFeed(e) }   // what is already planned flies in from where it is — (Build 67 audit) only while the music plays: after a stop those notes were taken back and would never sound
  if (!S.playing) play(true); A.log('arcade', {armed: arc.armed.join('')}) }
function arcQuit() { arDuck(false); arSave(); const was = arc.wasPlaying; arc.on = false; arc.settings = false; arc.notes.length = 0; arc.bars.length = 0;
  if (was && !S.playing) play(true, true); else if (!was && S.playing) play(false);   // (Build 78) out of SETTINGS' pause, a resume · (Build 67 audit) the music is left as it was found: playing goes on (SETTINGS' pause is ARCADE's own), stopped stays stopped
  arc.far = S.playing ? arSig() : '';
  S.screen = 'menu'; S.mlv = 0; A.log('arcade out', {total: arc.ses.total, bestMin: arc.ses.bestMin, bestStreak: arc.ses.bestStreak}) }
/* (Build 67 audit) START leaves up to 1.85 s of notes already handed to the sound engine. They are left to play out — unless something that shapes
   the notes is changed while they last: then they are taken back and played again from the next step, as a change of sound does, so the instrument
   answers at once (it used to be deaf to complexity, direction, groove, chord and tempo for that long, and a new tempo ran the arp against the drums) */
const arSig = () => JSON.stringify(['pattern', 'dir', 'cx', 'octs', 'bpm', 'slots', 'orders', 'slot', 'rate', 'gate', 'swing', 'auto', 'src', 'notes', 'poly', 'chance', 'ghost', 'ghAmt', 'ghRate', 'ghost2', 'ghAmt2', 'ghRate2', 'dyn', 'drift', 'machSeed', 'take', 'life', 'evo', 'plen', 'cbars', 'shape', 'mono', 'bass', 'bassSnd', 'bmv', 'bln', 'bdry'].map(k => S[k]));
function arFar() { if (!arc.far) return; const now = au.now(); if (nextT < now + .3) { arc.far = ''; return } if (arSig() === arc.far) return; arc.far = '';
  const i = stepLog.findIndex(e => e.t > now && e.nt !== undefined); if (i < 0) return; const e = stepLog[i]; au.cutSynth();
  stepBack(i); if (autoRun()) S.slot = clamp(e.slot, 0, S.slots.length - 1);
  for (let k = events.length - 1; k >= 0; k--) if (events[k].t > now) events.splice(k, 1);
  for (let k = barTimes.length - 1; k >= 0; k--) if (barTimes[k] > now) barTimes.splice(k, 1) }
/* SETTINGS (SELECT): the music stops — every planned note with it — the minute's clock waits, and the buttons become the menu: each press arms or
   disarms its own lane */
function arSettings(open) { if (open === arc.settings) return; const m = arc.min;
  if (open) { arDuck(false); if (m.on) m.el += nowS() - m.t0; arc.settings = true; arc.toastT = -9; play(false); au.cutSynth(); arc.notes.length = 0; arc.bars.length = 0; arSave() }
  else { arc.settings = false; m.t0 = nowS(); arc.dryT = -9; arc.mp = -1; play(true, true) } }   // (Build 78) a resume: the chord and the bar it paused on
/* (Build 67 audit) a phone that takes the focus away (a shade pulled down, a call, the app leaving the screen) silences the game: the run waits in
   SETTINGS instead of missing notes nobody can hear */
const arAway = () => { if (arc.on && !arc.settings) arSettings(true) };
addEventListener('blur', () => { const b = document.body.classList; if (b.contains('phone') || b.contains('appmode')) arAway() });
/* a note the arp has just planned (Zac 12-18: "we need to be like Guitar Hero in doing stripped down versions of everything ... strip it down to just
   the essentials and hit the big hits. It needs to be way, way, way simpler. Obviously on harder modes, like beyond 4 controls, the complexity will set
   in"). Every note still plays. (Build 67 audit) THE CHART FOLLOWS THE COMPLEXITY — the instrument's own 1 to 8 — not the number of buttons: the buttons
   decide how many lanes the notes spread over and what a hit is worth. A groove's figure grows by nesting (each level adds steps to the one below),
   so the chart at a level is the main line on that level's own steps:
     1–6          the main line on the groove's steps of that level (2, 4, 6, 7, 9, 10 of a straight bar's sixteen): a direction that follows the
                  groove is charted whole, a machine that fills every step is thinned to them · one finger up to 4, two at 5 and 6
     7            all of the main line, a ratchet's later strokes too where there is room · three fingers
     8            everything that sounds: the other layers as well
   And at every level: a note that would give less than 0.6 s of warning is left off (the first after opening or resuming) · two notes are never
   closer than the level's floor (0.33 s at 1–2 down to 0.11 s at 7–8), nor three quick ones in a row on one button · after two beats with
   nothing kept the next note is kept, so the road is never empty.
   It takes the armed button for its place among the chord's notes, low on the left; a sound with fewer notes than buttons spreads them end to end and
   pays only for the buttons it can reach. A note left off the chart can still be played along: a press on it never breaks the streak (once for each such note). Each note
   counts from when it is heard to strike — a slow attack later than its start. */
function arFeed(e) { if (arc.settings) return; const on = arOn(), N = on.length; if (!N) return; const n = Math.max(1, e.n || 1), c = arCx();
  const laneOf = idx => { idx = clamp(Math.max(0, idx), 0, n - 1); return n < N ? on[n > 1 ? Math.round(idx * (N - 1) / (n - 1)) : Math.floor((N - 1) / 2)] : on[Math.min(N - 1, Math.floor((n > 1 ? idx / (n - 1) : .5) * N))] };
  const E0 = AU.shaped(S.engine, sndB(), shapeNow(), ((labPage() || slotLab(S.engine, S.sound[S.engine])) || {}).env), t = e.t + Math.min(.07, E0.a * .4);   // (its strike: a pad's slow rise is heard later than it starts)
  const beat = 60 / S.bpm / au.tapeSpeed(), main = !e.lane; if (arc.dryT < 0) arc.dryT = t;   // (dryT: nothing has been kept since here)
  const rep = main && e.pos === arc.mp && e.t - arc.mt < stepSeconds(R.lanesFor(S.pattern, c, S.poly).grid) - .002; if (main && !rep) { arc.mp = e.pos; arc.mt = e.t }   // a ratchet's later strokes: the same step again inside its own length
  const keep = (main ? c >= 7 || (!rep && arBorn(e.pos) <= c) : c >= 8) || t - arc.dryT > 2 * beat - .01, fingers = c <= 4 ? 1 : c <= 6 ? 2 : 3;   // (… or nothing was kept for two beats: the road is never empty)
  const mono = labPage() ? labTweak(labPage()).mono : monoNow();   // a MONO sound plays one note at a time: only that one is on the road
  const lanes = [...new Set((mono || fingers === 1 ? [e.idx] : (e.all || [e.idx]).slice(0, fingers)).map(laneOf))], r = Math.min(N, n), chord = !mono && Math.abs(t - arc.lastT) < .003; arc.pool = n;   // (chord: the same moment as the note before — another finger, not a gap)
  if (!keep || t - arNow() < AR.WARN || (!chord && t - arc.lastT < AR_FLOOR[c] - .002) || (mono && arc.notes.some(q => Math.abs(q.t - t) < .003))) { for (const lane of lanes) arc.ghosts.push({t, lane}); return }
  let put = false; for (const lane of lanes) { let same = 0, p1 = -9, p2 = -9; for (const q of arc.notes) { if (q.lane === lane) { if (q.t > p1) { p2 = p1; p1 = q.t } else if (q.t > p2) p2 = q.t } else if (Math.abs(q.t - t) < .02) same++ }
    if (!(t - p1 < AR.OK - .002 || (t - p1 < AR.SAME - .002 && p1 - p2 < AR.SAME - .002)) && same < fingers) { arc.notes.push({t, lane, r, c, born: arNow(), done: 0}); put = true } else arc.ghosts.push({t, lane}) }   // (on one button: never two notes inside the hit window, never three quick ones in a row · a note that cannot go on the road is free to play along, like every other)
  if (put) arc.lastT = arc.dryT = t }
function arcPress(k, rep) { if (rep) return;
  if (k === 'start') { arcQuit(); return }
  if (k === 'select') { arSettings(!arc.settings); return }
  const L = arLaneOf(k); if (L < 0) return; arc.press[L] = nowS();
  if (arc.settings) { if (arc.armed[L] && arOn().length === 1) { arToast('ONE BUTTON STAYS ARMED'); return } arc.armed[L] = arc.armed[L] ? 0 : 1; arFresh(); arSave(); return }
  if (!arc.armed[L]) return;
  if (nowS() < arc.lock[L]) { arc.lock[L] = nowS() + AR.LOCK; return }   // (Build 67 audit) an empty press has just locked this button: pressing again only keeps it locked, so rolling every finger hits nothing
  if (!arc.min.on) arc.min = {on: true, el: 0, t0: nowS(), score: 0, k: 1};   // the first press starts the minute's clock
  const now = arNow() - padAge; padAge = 0; let hit = null, near = null, gh = null;
  for (const q of arc.notes) if (q.done !== 1 && q.lane === L) { const d = Math.abs(now - q.t); if (!q.done && d <= AR.OK && (!hit || d < Math.abs(now - hit.t))) hit = q; if (d <= AR.T && (!near || d < Math.abs(now - near.t))) near = q }   // (Build 67 audit) a note just let past teaches too: late presses count like early ones
  if (!hit) for (const g of arc.ghosts) if (!g.u && g.lane === L && Math.abs(now - g.t) < .07 && (!gh || Math.abs(now - g.t) < Math.abs(now - gh.t))) gh = g;
  { const aim = hit || gh || near; if (aim) arLearn(now - aim.t) }   // the note this press was for — hit, played along, or missed — teaches the timing
  if (!hit) { if (gh) { gh.u = 1; return } arMiss(L, false); arc.lock[L] = nowS() + AR.LOCK; return }   // played along with a note off the chart: free, once for each such note · else a press with nothing to hit: the streak ends and the button locks for a moment
  const err = Math.abs(now - hit.t), j = err <= AR.P ? 0 : err <= AR.G ? 1 : 2; hit.done = 1;
  arc.streak++; arc.judged++; arc.acc += 1 - err / AR.OK;
  const pts = Math.round(AR_BASE[j] * AR_BUTTONS_X[Math.min(arOn().length, hit.r || 8)] * AR_CX_X[hit.c || 1] * arStreakX(arc.streak)), ss = arc.ses, al = arc.all;
  ss.total += pts; al.total += pts; arc.min.score += pts; arc.dirty = true;
  ss.bestMin = Math.max(ss.bestMin, arc.min.score); al.bestMin = Math.max(al.bestMin, arc.min.score); ss.bestStreak = Math.max(ss.bestStreak, arc.streak); al.bestStreak = Math.max(al.bestStreak, arc.streak);
  arc.fx.push({t: nowS(), L, j}); arc.glow[L] = nowS(); arc.bankT = L < 4 ? -1 : 1; arc.bankAt = nowS(); arDuck(false) }
function arMiss(L, note) { arc.streak = 0; if (note) arc.judged++; arc.fx.push({t: nowS(), L, j: 3}); arc.shake = nowS(); arDuck(true) }
function arTick(now) {
  for (const q of arc.notes) if (!q.done && now - q.t > AR.OK) { q.done = 2; if (arc.min.on) arMiss(q.lane, true) }   // let past: grey, and the streak ends — (Build 67 audit) once the first press has started the run; before it nothing counts and nothing ducks
  for (let i = arc.notes.length - 1; i >= 0; i--) { const q = arc.notes[i]; if (q.done === 1 || now - q.t > .35) arc.notes.splice(i, 1) }
  const m = arc.min; if (m.on && !arc.settings && m.el + nowS() - m.t0 >= 120) { m.el = 0; m.t0 = nowS(); m.score = 0; m.k++ }   // (a stalled clock starts a fresh minute)
  if (m.on && !arc.settings && m.el + nowS() - m.t0 >= 60) { const sc = m.score;   // the minute comes round: its score is counted, and a new one begins
    arToast('MINUTE ' + m.k + ' · ' + arDigits(sc) + (sc > 0 && sc >= arc.all.bestMin ? ' · ALL-TIME BEST' : sc > 0 && sc >= arc.ses.bestMin ? ' · SESSION BEST' : ''));
    m.el += nowS() - m.t0 - 60; m.t0 = nowS(); m.score = 0; m.k++ }
  if (arc.dirty && nowS() - arc.saveT > 8) arSave();
  if (arc.duck && nowS() - arc.duckT > 1.2) arDuck(false);
  while (arc.ghosts.length && arc.ghosts[0].t < now - .3) arc.ghosts.shift();
  while (arc.bars.length && arc.bars[0].t < now - 4) arc.bars.shift() }
/* pixels — only for the ships, the UFOs, the score, the streak and the judgements (the handoff's rule); the letters are ARPCADE's own 5 × 7 */
const AR_PX = {'×': [0, 17, 10, 4, 10, 17, 0]};
function pxText(s, x, y, sz, c, align, a) { const w = s.length * 6 * sz - sz; if (align === 'c') x -= w / 2; else if (align === 'r') x -= w; if (a !== undefined && a < 1) return;
  for (let i = 0; i < s.length; i++) { const rows = AR_PX[s[i]] || G.GLYPH[s[i]]; if (!rows) continue;
    for (let r = 0; r < 7; r++) { let b = 0; while (b < 5) { if (!(rows[r] >> (4 - b) & 1)) { b++; continue } let e = b; while (e < 5 && rows[r] >> (4 - e) & 1) e++; hi.rect(x + (i * 6 + b) * sz, y + r * sz, (e - b) * sz, sz, c, a); b = e } } } }
function pxSprite(rows, cx, cy, s, cmap, a) { if (a !== undefined && a < 1) return; const h = rows.length, w = rows[0].length, x0 = cx - w * s / 2, y0 = cy - h * s / 2;
  for (let r = 0; r < h; r++) { const row = rows[r]; let i = 0; while (i < w) { const ch = row[i]; if (ch === '.') { i++; continue } let e = i; while (e < w && row[e] === ch) e++; hi.rect(x0 + i * s, y0 + r * s, (e - i) * s, s, cmap[ch] || WHITE, a); i = e } } }
const AR_UFO = [['..XXXXX..', '.XXXXXXX.', 'XWXXWXXWX', '.XXXXXXX.', '..X...X..'], ['..XXXXX..', '.XXXXXXX.', 'XXWXXXWXX', '.XXXXXXX.', '.X.....X.']];   // ours: a round saucer, two frames, white lights
const AR_SHIP = ['.....X.....', '....XXX....', '...XXXXX...', '.X.XXOXX.X.', 'XXXXXXXXXXX', 'XX..XXX..XX', 'X....X....X'];
const AR_MOTHER = ['.........XXXXX.........', '.......XXXXXXXXX.......', '.....XXXXXXXXXXXXX.....', '...XXXX.XX.X.XX.XXXX...', '.XXXXXXXXXXXXXXXXXXXXX.',
  'XXLXXXLXXXXLXXXXLXXXLXX', '..XXX..XXX...XXX..XXX..', '...X....X.....X....X...'];   // the mothership looming at the end of the road: the notes come out of her
/* the gate's symbol: letters in ARPCADE's lettering, the arrows solid */
function arSym(L, x, y, c, k) { k = k || 1; const s = AR_LANES[L].sym, g = hi.pen(c); g.fillStyle = g.strokeStyle;
  const poly = p => { g.beginPath(); for (let i = 0; i < p.length; i += 2) if (i) g.lineTo(x + p[i] * k, y + p[i + 1] * k); else g.moveTo(x + p[i] * k, y + p[i + 1] * k); g.closePath(); g.fill() };
  if (s === '<') poly([-5, 0, -1, -4, -1, -1.5, 4.5, -1.5, 4.5, 1.5, -1, 1.5, -1, 4]);
  else if (s === '>') poly([5, 0, 1, -4, 1, -1.5, -4.5, -1.5, -4.5, 1.5, 1, 1.5, 1, 4]);
  else if (s === '^') poly([0, -6, 3.8, -2.2, 1.4, -2.2, 1.4, 2.2, 3.8, 2.2, 0, 6, -3.8, 2.2, -1.4, 2.2, -1.4, -2.2, -3.8, -2.2]);
  else { const sc = (s.length > 1 ? .62 : 1.12) * k; hi.text(s, x + .3 * k, y - 3.3 * sc + .2, {c, sc, align: 'c', weight: .95, track: s.length > 1 ? .2 : 0}) } }
function drawArcade(t) { const now = arNow(), T = nowS(), g = hi.ctx, TAU = Math.PI * 2; arTick(now);
  const sh = T - arc.shake < .12 ? (1 - (T - arc.shake) / .12) * .5 : 0; g.save(); if (sh) g.translate(Math.sin(T * 91) * sh, Math.cos(T * 73) * sh * .6);   // a very small shake on a miss
  const lastHit = arc.fx.length ? arc.fx[arc.fx.length - 1] : null, kick = lastHit && lastHit.j < 3 ? Math.max(0, 1 - (T - lastHit.t) / .3) : 0, run = S.playing && !arc.settings;
  /* hyperspace: long thin streaks, the field mirrored about the centre line, quicker with the tempo, a little longer on each hit */
  { const sp = run ? S.bpm / 120 * .36 : .015; for (let k = 0; k < 60; k++) { const an = -Math.PI / 2 + Math.PI * hashU(k * 17 + 3), z = 1 - ((hashU(k * 29 + 5) + T * sp * (.7 + .6 * hashU(k * 7 + 2))) % 1);
      const r0 = 8 / (z + .05), r1 = 8 / (Math.max(.001, z - .1 * (1 + kick)) + .05), a = 30 + 130 * (1 - z), dx = Math.cos(an), dy = Math.sin(an);
      for (const m of [1, -1]) hi.uline(AR.VX + m * dx * r0, AR.VY + dy * r0, AR.VX + m * dx * Math.min(r1, 420), AR.VY + dy * Math.min(r1, 420), WHITE, a) } }
  for (const r of [arc.ui.tl, arc.ui.tr, arc.ui.bl, arc.ui.br, arc.ui.top, arc.ui.say]) if (r) hi.rect(r[0], r[1], r[2], r[3], BG, 0);   // (Build 67 audit) the streaks stop short of the words: each block of the HUD, where it was last drawn, is wiped clear of them
  /* the hoops you fly through: one on every bar line, orange every fourth; thin, a fine tick every 15° */
  for (const b of arc.bars) { const q = arQ(b.t - now); if (q <= .02 || q > 1.35) continue; const cy = AR.VY + (AR.HY - AR.VY) * q * .82, r = 125 * q, a = 255 * Math.min(.4, q * .55) * (q > 1 ? Math.max(0, 1 - (q - 1) / .35) : 1); if (a < 2) continue;
    const c = b.n % 4 === 1 ? EMB : WHITE; hi.ucirc(AR.VX, cy, r, c, a); for (let k = 0; k < 24; k++) { const an = k / 24 * TAU; hi.uline(AR.VX + Math.cos(an) * r, cy + Math.sin(an) * r, AR.VX + Math.cos(an) * (r - 2.6 * q), cy + Math.sin(an) * (r - 2.6 * q), c, a) } }
  /* the road: dark, a wash in each lane's colour (grey when it is not armed), thin dividers, white edges, the strike line, a fret on every beat */
  { const q1 = 1.17, yb = arY(q1); g.fillStyle = 'rgb(7,8,10)'; g.beginPath(); g.moveTo(AR.VX, AR.VY); g.lineTo(arX(272, q1), yb); g.lineTo(arX(48, q1), yb); g.closePath(); g.fill();
    for (let L = 0; L < 8; L++) { const on = arc.armed[L], c = on ? AR_LANES[L].c : [42, 42, 42], hb = Math.max(0, 1 - (T - arc.glow[L]) / .3), gr = g.createLinearGradient(0, AR.VY, 0, yb), a = on ? .2 + .25 * hb : .45;
      gr.addColorStop(0, 'rgba(' + c.join(',') + ',0)'); gr.addColorStop(.75, 'rgba(' + c.join(',') + ',' + a.toFixed(3) + ')'); gr.addColorStop(1, 'rgba(' + c.join(',') + ',' + (a * .6).toFixed(3) + ')'); g.fillStyle = gr;
      g.beginPath(); g.moveTo(AR.VX, AR.VY); g.lineTo(arX(48 + (L + 1) * 28, q1), yb); g.lineTo(arX(48 + L * 28, q1), yb); g.closePath(); g.fill() }
    { const bt = 60 / S.bpm / au.tapeSpeed(); for (const b of arc.bars) for (let k = 0; k * bt < b.len - .01; k++) { const q = arQ(b.t + k * bt - now); if (q <= .03 || q > 1) continue; hi.uline(arX(48, q), arY(q), arX(272, q), arY(q), k ? [34, 34, 36] : [64, 64, 68]) } }   // (Build 67 audit) on the real beats: a 7/8 bar is three and a half of them, not four equal parts
    for (let i = 0; i <= 8; i++) hi.uline(AR.VX, AR.VY, arX(48 + i * 28, q1), yb, i === 0 || i === 8 ? WHITE : i === 4 ? LIGHT : HD, i === 0 || i === 8 ? 150 : i === 4 ? 120 : 255);
    hi.uline(48, AR.HY, 272, AR.HY, WHITE, 60) }
  /* the mothership, looming where the road ends; her lights blink on the beat */
  { let bt = .5; for (const b of arc.bars) if (b.t <= now) bt = ((now - b.t) / (60 / S.bpm / au.tapeSpeed())) % 1; pxSprite(AR_MOTHER, AR.VX, AR.VY - 7.5, 1.25, {X: WHITE, L: bt < .18 ? EMB : WHITE}) }
  /* the notes: round saucers in their lane's colour, growing as they come; a missed one turns grey and is gone */
  { const fr = Math.floor(T * 4) & 1; for (const q of arc.notes) { if (q.done === 1) continue; const dt = q.t - now, qq = dt >= 0 ? arQ(dt) : 1 + (-dt) * 1.4, a = 255 * Math.min(1, (now - q.born) / .2 + (dt > 1.5 ? 0 : 1)) * (dt < 0 ? Math.max(0, 1 - (-dt) / .3) : 1);
      if (qq < .02 || a < 2) continue; const x = arX(arLaneX(q.lane), qq), y = arY(qq), s = 1.39 * Math.min(qq, 1.1); pxSprite(AR_UFO[fr], x, y, s, {X: q.done === 2 || dt < -AR.OK ? AR_OFF : AR_LANES[q.lane].c, W: WHITE}, a) } }
  /* the gates: a ring per lane on the strike line, outlined and tinted in its colour when armed, grey when not; a press lights it */
  for (let L = 0; L < 8; L++) { const x = arLaneX(L), y = AR.HY, on = !!arc.armed[L], c = on ? AR_LANES[L].c : AR_OFF, pr = Math.max(0, 1 - (T - arc.press[L]) / .12), hb = Math.max(0, 1 - (T - arc.glow[L]) / .25);
    hi.udisc(x, y, AR.GR, on ? mixC([6, 6, 8], c, .12 + .3 * pr + .3 * hb) : mixC([12, 12, 12], AR_OFF, .25 * pr));
    { const p = hi.pen(c, 255, hi.lw * (on ? 1.5 : 1)); p.beginPath(); p.arc(x + .25, y + .25, AR.GR, 0, TAU); p.stroke() }
    if (arc.settings) { const pu = .5 + .5 * Math.sin(T * 5 + L * .6); hi.ucirc(x, y, AR.GR + 2.2, c, 60 + 80 * pu) }
    arSym(L, x, y, on ? (hb > .5 ? WHITE : c) : AR_OFF) }
  /* the ship: white, banking toward the hand that just played; lasers from its nose to the gate hit */
  { const tg = T - arc.bankAt < .25 ? arc.bankT : 0; arc.bank += (tg - arc.bank) * .25; const sx = AR.VX + arc.bank * 4.8;
    for (const f of arc.fx) { const u = (T - f.t) / .14; if (f.j > 2 || u >= 1) continue; hi.pen(AR_LANES[f.L].c, 255 * (1 - u), hi.lw * 1.8); g.beginPath(); g.moveTo(sx, AR.SY - 8); g.lineTo(arLaneX(f.L), AR.HY + AR.GR * .4); g.stroke() }
    pxSprite(AR_SHIP, sx, AR.SY, 2.2, {X: WHITE, O: EMB}) }
  /* the impacts — kept modest: a flash and a white core, eight rays, two thin rings, twelve sparks, and the judgement rising off the gate */
  let said = 0; for (let i = arc.fx.length - 1; i >= 0; i--) { const f = arc.fx[i], u = (T - f.t) / .55; if (u >= 1) { arc.fx.splice(i, 1); continue }
    const x = arLaneX(f.L), y = AR.HY, k = 1 - u, e = 1 - Math.pow(1 - u, 3), c = f.j === 3 ? AR_OFF : AR_LANES[f.L].c;
    if (f.j < 3) { if (u < .25) { const v = 1 - u / .25; hi.udisc(x, y, AR.GR * (1 + .3 * e), c, 80 * v); hi.udisc(x, y, 3.4 * v, WHITE, 220 * v) }
      for (let r = 0; r < 8; r++) { const an = r / 8 * TAU + .39, r0 = AR.GR + 1.5 + 6 * e; hi.uline(x + Math.cos(an) * r0, y + Math.sin(an) * r0, x + Math.cos(an) * (r0 + 3.5 * k), y + Math.sin(an) * (r0 + 3.5 * k), c, 200 * k) }
      hi.ucirc(x, y, AR.GR + 2 + 13 * e, c, 150 * k); hi.ucirc(x, y, AR.GR + 1 + 7 * e, WHITE, 80 * k);
      for (let s = 0; s < 12; s++) { const an = hashU(f.t * 97 + s * 13) * TAU, d = AR.GR + 3 + 16 * e * (.5 + .5 * hashU(s * 7 + f.L)); hi.uline(x + Math.cos(an) * d, y + Math.sin(an) * d, x + Math.cos(an) * (d + 2.2 * k), y + Math.sin(an) * (d + 2.2 * k), c, 200 * k) } }
    if (!(said >> f.L & 1)) { said |= 1 << f.L; pxText(AR_TAGS[f.j], x, y - AR.GR - 8 - 6 * e, .5, f.j === 0 ? EMB : f.j === 3 ? AR_OFF : WHITE, 'c', 255 * Math.min(1, k * 1.6)) } }   // (Build 67 audit) one judgement over a gate at a time, the newest: two used to print over each other
  g.restore();
  /* the HUD. Top left: this session's total, the big chunky number, then the streak and the accuracy (pixels). Top centre: the live wave, START and SELECT under it. Top right:
     what is playing. Bottom left: the level — your buttons as a sky. Bottom right: the minute — its clock, its score, the best minute. Thin corner brackets. */
  for (const [cx0, cy0, sx, sy] of [[5, 5, 1, 1], [315, 5, -1, 1], [5, 235, 1, -1], [315, 235, -1, -1]]) { hi.uline(cx0, cy0, cx0 + 6 * sx, cy0, MID); hi.uline(cx0, cy0, cx0, cy0 + 6 * sy, MID) }
  { const s = arDigits(arc.ses.total, 8), sz = Math.min(1.15, 82 / (s.length * 6)); pxText(s, 14, 10 + (1.15 - sz) * 3.5, sz, WHITE);
    pxText('×' + arDigits(Math.min(999, arc.streak), 3), 14, 22.5, .8, arc.streak ? WHITE : LIGHT);
    pxText((arc.judged ? arc.acc / arc.judged * 100 : 100).toFixed(1) + '%', 14 + 4 * 4.8 + 6, 22.5, .8, LIGHT);
    const sx2 = arStreakX(arc.streak), y = 32.5; let x = 14; const seg = (s2, c) => { hi.text(s2, x, y, {c, sc: .42, track: .3}); x += hi.textW(s2, .42) + .3 * (s2.length - 1) + 2.2 };
    seg('STREAK', MID); seg('×' + sx2, sx2 > 1 ? EMB : LIGHT); seg('BEST', MID); seg(String(arc.ses.bestStreak), arc.streak && arc.streak >= arc.ses.bestStreak ? EMB : LIGHT); arc.ui.tl = [12, 8, Math.max(s.length * 6 * sz, 55, x - 14) + 4, 30] }
  { const tw = s => hi.textW(s, .45) + .3 * (s.length - 1), box = (lbl, act, x) => { const w = 8 + tw(lbl) + 4 + tw(act); hi.rect(x, 24, w, 11.5, BG, 200); hi.frame(x, 24, w, 11.5, LIGHT);
      hi.text(lbl, x + 4, 27.4, {c: MID, sc: .45, track: .3}); hi.text(act, x + w - 4, 27.4, {c: WHITE, sc: .45, track: .3, align: 'r'}); return [x, 24, w, 11.5] };
    const w1 = 8 + tw('START') + 4 + tw('QUIT'), w2 = 8 + tw('SELECT') + 4 + tw('BUTTONS'), x1 = 160 - (w1 + 4 + w2) / 2;
    arc.ui.start = box('START', 'QUIT', x1); arc.ui.set = box('SELECT', 'BUTTONS', x1 + w1 + 4);   // (Zac 12-18: no colours up here — it just says what SELECT does)
    arc.ui.top = [x1 - 1, 23, w1 + 4 + w2 + 2, 13.5]; liveGlass();   // (Build 76, Zac 12-24: the live wave "on all 4 screens, just top center in the middle") START and SELECT sit under it
    { const tw4 = s => hi.textW(s, .42) + .3 * (s.length - 1), msg = !arc.settings && T - arc.toastT < 2.6 && arc.toast, side = msg && 306 - tw4(msg) >= x1 + w1 + 4 + w2 + 5, say = msg && !side ? arFit(msg.split(' · '), 126, .42, .3) : msg, sw = say ? tw4(say) : 0, sy = side ? 28.2 : 38.2;   // (Build 67 audit) not under SETTINGS, which shows its own · under the sound's line at the right, clear of the boxes and of the streak
      /* (Build 77) where captions are drawn larger (a phone, a small window) the line no longer fits beside the two boxes and was written through them: there it takes its own row under them, right of the ship, with as many of its parts as fit */
      if (say) hi.text(say, 306, sy, {c: LIGHT, sc: .42, track: .3, align: 'r'}); arc.ui.say = say ? [303 - sw, sy - 2.2, sw + 6, 7.6] : null } }
  { const nm = slotName(S.engine, S.sound[S.engine]) || '', sc = Math.min(1.05, 80 / Math.max(1, hi.textW(nm, 1) + .9 * nm.length)); hi.text(nm, 306, 9.5, {c: WHITE, sc, track: .9, align: 'r'});
    const sub = arFit([S.bpm + ' BPM', A.theory.keyName(S.key, S.mode), engLabel(S.engine)], 301 - arc.ui.top[0] - arc.ui.top[2], .42, .3); /* (Build 77) it ends on the boxes' line: with larger captions it ran into SELECT BUTTONS, so it keeps the parts that fit beside them */ hi.text(sub, 306, 21.5, {c: LIGHT, sc: .42, track: .3, align: 'r'}); hi.text('▶', 306 - hi.textW(sub, .42) - .3 * (sub.length - 1) - 4, 21.5, {c: S.playing ? EMB : MID, sc: .42}); { const tw = Math.max(hi.textW(nm, sc) + .9 * nm.length, hi.textW(sub, .42) + .3 * sub.length + 9); arc.ui.tr = [304 - tw, 7, tw + 4, 20] } }
  { const n = arOn().length; { const P = arWorthS(), one = P.join(' · '), nm = AR_LEVELS[n], o = {c: MID, sc: .42, track: .3}, tw = s => hi.textW(s, .42) + .3 * s.length, fits = tw(one) <= 131, r1 = fits ? one : arFit([P[0]].concat(P.slice(2)), 131, .42, .3);   // (Build 67 audit) beside the ship, never under it: where captions are drawn bigger the worth takes two lines
      hi.text(nm, 14, fits ? 213 : 211, {c: WHITE, sc: .8, track: .8}); hi.text(r1, 14, fits ? 224 : 219.5, o); if (!fits) hi.text(P[1], 14, 226.5, o); arc.ui.bl = [12, 209, Math.max(hi.textW(nm, .8) + .8 * nm.length, tw(r1), fits ? 0 : tw(P[1])) + 4, 23] } }   // (the sound has fewer notes than buttons: it pays for the notes)   // (the sound has fewer notes than buttons: it pays for the notes)
  { const m = arc.min, el = Math.min(60, arMinEl()), x1 = 306, clk = m.on ? Math.floor(el / 60) + ':' + String(Math.floor(el) % 60).padStart(2, '0') : '0:00', best = arc.ses.bestMin, hot = m.score > 0 && m.score >= best;
    { const lbl = m.on ? 'MINUTE ' + m.k : 'FIRST PRESS STARTS THE MINUTE', bare = !m.on && hi.scOf(.42) > .42, cw = bare ? 0 : hi.textW(clk, .45) + .3 * (clk.length - 1) + 3, rw = Math.max(70, cw + hi.textW(lbl, .42) + .3 * lbl.length);   // (Build 67 audit) where captions are drawn bigger, the waiting clock's 0:00 gives its room to the words, which then stand clear of the ship
      if (!bare) hi.text(clk, x1, 205, {c: m.on ? WHITE : MID, sc: .45, track: .3, align: 'r'}); hi.text(lbl, x1 - cw, 205, {c: MID, sc: .42, track: .3, align: 'r'}); arc.ui.br = [x1 - rw - 2, 203.6, rw + 4, 27] }
    hi.uline(x1 - 70, 211.5, x1, 211.5, HD); if (m.on) hi.uline(x1 - 70, 211.5, x1 - 70 + 70 * el / 60, 211.5, EMB);
    { const s = arDigits(m.score, 7), sz = Math.min(.9, 70 / (s.length * 6)); pxText(s, x1, 214.5, sz, hot ? EMB : WHITE, 'r') }
    { const bs = 'BEST MINUTE ' + arDigits(best), bw = hi.textW(bs, .42) + .3 * bs.length + 4, r = arc.ui.br; hi.text(bs, x1, 225, {c: hot ? EMB : MID, sc: .42, track: .3, align: 'r'}); if (bw > r[2]) { r[0] = x1 + 2 - bw; r[2] = bw } } }
  if (arc.settings) arSettingsPanel(T) }
/* SETTINGS: paused; your buttons are the menu — press one to arm it or let it go. The more you arm, the more every hit is worth; the level names it. */
function arStats(x0, y0, w, sc) { const cs = x0 + w * .64, ca = x0 + w - 2, row = (lb, a, b, y, c) => { hi.text(lb, x0 + 2, y, {c: MID, sc, track: .3}); hi.text(a, cs, y, {c, sc, track: .3, align: 'r'}); hi.text(b, ca, y, {c, sc, track: .3, align: 'r'}) };
  row('', 'SESSION', 'ALL TIME', y0, LIGHT); hi.uline(x0, y0 + 6.2, x0 + w, y0 + 6.2, HD);
  row('BEST MINUTE', arDigits(arc.ses.bestMin), arDigits(arc.all.bestMin), y0 + 9, WHITE); row('BEST STREAK', arDigits(arc.ses.bestStreak), arDigits(arc.all.bestStreak), y0 + 17, WHITE); row('TOTAL', arDigits(arc.ses.total), arDigits(arc.all.total), y0 + 25, WHITE) }
function arSettingsPanel(T) { const x0 = 52, y0 = 44, w = 216, h = 126; hi.rect(0, 0, W, H, BG, 150); hi.rect(x0, y0, w, h, BG, 245); hi.frame(x0, y0, w, h, HL);
  pxText('SETTINGS', 160, y0 + (hi.scOf(.4) > .4 ? 5.5 : 7), .9, WHITE, 'c');
  { const a = 'ARMED BUTTONS', b = 'PRESS ANY BUTTON TO ARM OR DISARM IT', one = a + ' · ' + b, o = {c: LIGHT, sc: .4, track: .2, align: 'c'};   // (Build 67 audit) a word from SETTINGS takes its instruction's place for a moment · where captions are drawn bigger (a small screen) the instruction goes on two lines, inside the panel
    if (T - arc.toastT < 2.2 && arc.toast) hi.text(arc.toast, 160, y0 + 19, {c: EMB, sc: .45, track: .3, align: 'c'});
    else if (hi.textW(one, .4) + .2 * one.length <= w - 10) hi.text(one, 160, y0 + 19, o); else { hi.text(a, 160, y0 + 15.2, o); hi.text(b, 160, y0 + 21.8, o) } }
  for (let L = 0; L < 8; L++) { const x = 160 + (L - 3.5) * 22, y = y0 + 37, on = !!arc.armed[L], c = on ? AR_LANES[L].c : AR_OFF, pr = Math.max(0, 1 - (T - arc.press[L]) / .2);
    hi.udisc(x, y, 8, on ? mixC([6, 6, 8], c, .18 + .4 * pr) : [14, 14, 14]); { const p = hi.pen(c, 255, hi.lw * (on ? 1.4 : 1)); p.beginPath(); p.arc(x + .25, y + .25, 8, 0, Math.PI * 2); p.stroke() } arSym(L, x, y, c, .72) }
  const n = arOn().length; hi.text(AR_LEVELS[n], 160, y0 + 52, {c: WHITE, sc: .95, track: 1, align: 'c'});
  hi.text(arFit(arWorthS(), w - 10, .45, .3), 160, y0 + 63, {c: EMB, sc: .45, track: .3, align: 'c'});
  arStats(x0 + 30, y0 + 75, w - 60, .42);
  { const ms = Math.round(arc.cal * 1000), s = 'TIMING ' + (ms > 0 ? '+' : '') + ms + ' MS · LEARNED FROM YOUR PLAYING', bw = hi.textW(s, .38) + .25 * s.length + 8, fl = T - arc.calT < .3;   // (Build 67 audit) in a box, as START and SELECT are: a tap or a click on it sets the timing back to 0 · and clear of the TOTAL row above, which it used to print over
    hi.frame(160 - bw / 2, y0 + 105.3, bw, 9.6, fl ? WHITE : HD); hi.text(s, 160, y0 + 108.8, {c: fl ? WHITE : MID, sc: .38, track: .25, align: 'c'}); arc.ui.cal = [160 - bw / 2, y0 + 103.3, bw, 13.6] }
  hi.text('SELECT ▶ PLAY     START ▶ QUIT', 160, y0 + 117.5, {c: MID, sc: .45, track: .3, align: 'c'});
  }
/* a tap: the START and SELECT boxes, or a gate (or, in SETTINGS, a gate on the panel) */
function arTap(x, y) { const inB = r => r && x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3];
  if (inB(arc.ui.start)) return arcPress('start'); if (inB(arc.ui.set)) return arcPress('select');
  if (arc.settings && inB(arc.ui.cal)) { arc.cal = 0; arc.calS.length = 0; arc.calT = nowS(); arSave(); return }   // (Build 67 audit) the TIMING box: back to 0, to be learned afresh
  if (arc.settings && Math.abs(y - 81) < 11) { const L = Math.round((x - 160) / 22 + 3.5); if (L >= 0 && L < 8) arcPress(AR_LANES[L].keys[0]); return }
  if (Math.abs(y - AR.HY) < 18) { const L = Math.round((x - 62) / 28); if (L >= 0 && L < 8) arcPress(AR_LANES[L].keys[0]) } }
/* the menu page: the road in miniature with your armed buttons and level; the scores, this session and all time. A plays (START only ever closes the menu). */
function pgArcade() { const x0 = PX + 20, y0 = PY + 4, w = 160, h = 76, vx = PC, vy = y0 + 18, hy = y0 + h - 12;
  hi.frame(x0, y0, w, h, LIGHT);
  for (let i = 0; i <= 8; i++) hi.uline(vx, vy, vx + (i - 4) * 17, hy + 8, i === 0 || i === 8 ? LIGHT : HD);
  pxSprite(AR_MOTHER, vx, vy - 5.5, .7, {X: WHITE, L: EMB});
  for (let L = 0; L < 8; L++) { const x = vx + (L - 3.5) * 15.5, on = !!arc.armed[L], c = on ? AR_LANES[L].c : AR_OFF; hi.udisc(x, hy, 5.6, on ? mixC([6, 6, 8], c, .15) : [12, 12, 12]); hi.ucirc(x, hy, 5.6, c); arSym(L, x, hy, c, .48) }
  [[2, .45], [4, .7], [5, .3]].forEach(([L, q]) => { if (!arc.armed[L]) return; const lx = vx + (L - 3.5) * 15.5; pxSprite(AR_UFO[0], vx + (lx - vx) * q, vy + (hy - vy) * q, .9 * q + .2, {X: AR_LANES[L].c, W: WHITE}) });
  const n = arOn().length; hi.text('PLAY ALONG', PC, PY + 87, {c: WHITE, sc: .96, track: 1.2, align: 'c'});
  { const P = [AR_LEVELS[n]].concat(arWorthS()), o = {c: EMB, sc: .45, track: .4, align: 'c'}, one = P.join(' · '), fits = hi.textW(one, .45) + .4 * one.length <= PW - 8, dy = fits ? 0 : 6, bot = 'IN THE GAME · SELECT PICKS YOUR BUTTONS · START QUITS', ob = {c: MID, sc: .42, track: .3, align: 'c'};   // (Build 67 audit) where captions are drawn bigger (a small screen) the worth and the last line take two lines each, inside the page — they used to run off it
    if (fits) hi.text(one, PC, PY + 99, o); else { hi.text(arFit(P.slice(0, 2), PW - 8, .45, .4), PC, PY + 97, o); hi.text(arFit(P.slice(2), PW - 8, .45, .4), PC, PY + 104.5, o) }
    arStats(PX + 24, PY + 110 + dy, PW - 48, .45); hi.text('A TO PLAY', PC, PY + 144 + dy, {c: LIGHT, sc: .5, track: .5, align: 'c'});
    if (hi.textW(bot, .42) + .3 * bot.length <= PW - 4) hi.text(bot, PC, PY + 153 + dy, ob); else { hi.text(bot.slice(0, 11), PC, PY + 153 + dy, ob); hi.text(bot.slice(14), PC, PY + 160.3 + dy, ob) } } }
A.testsApi = {slotName, applyShowcase, tests: () => TESTS, renderLoop: () => renderLoop()};   // (for the tests: read only)
A.arcade = arc; A.arcadeRules = {buttons: AR_BUTTONS_X, base: AR_BASE, streak: arStreakX, lanes: AR_LANES.map(l => l.keys[0]), levels: AR_LEVELS, cx: AR_CX_X, floor: AR_FLOOR};   // (for the tests: the run and the rules, read only)
function drawChords(t) {
  hi.veil(0, 0, W, H, true);
  hi.text('CHORDS', 12, 9, {c: WHITE, track: 2});
  for (let i = 0; i < S.slots.length; i++) { const x = 76 + i * 24, sel = i === S.slot;
    hi.frame(x, 6, 20, 13, sel ? HL : HD); if (sel) hi.uline(x + 4, 18.5, x + 16, 18.5, EMB); hi.text(String(i + 1), x + 10.5, 9, {c: sel ? WHITE : MID, align: 'c'}) }
  if (S.slots.length < 8) hi.text('+', 76 + S.slots.length * 24 + 8, 9, {c: DIM});
  hi.uline(8, 21, W - 8, 21, HD);
  const nm = T.nameChord(S.slots[S.slot], keyCtx());
  { const k = Math.min(3, (W - 16) / hi.textW(nm.name)); hi.text(nm.name, W / 2, 42 + 3.5 * (3 - k), {c: WHITE, sc: k, align: 'c'}) }   // (Build 67 audit) a long name — C7♭9(no5) +A,D — shrinks to fit; every name that fitted is drawn exactly as before
  hi.text(T.spellNotes(S.slots[S.slot], keyCtx()).join('  '), W / 2, 76, {c: LIGHT, align: 'c', track: 1});
  const q = T.QUALITIES.find(x => x.sym === nm.quality); if (q) hi.text(q.name.toUpperCase(), W / 2, 92, {c: MID, align: 'c'});
  // the keyboard: two octaves around the cursor, hairline keys, chord notes dotted, the cursor framed in orange
  if (PIANO.pin !== S.cursor) { PIANO.pin = null; PIANO.lo = Math.max(36, Math.min(60, 12 * Math.floor((S.cursor - 6) / 12))) }   // (Build 67 audit) the view follows the cursor, except right after a key was touched: the same spot stays the same note
  const ks = pianoKeys(), on = new Set(S.slots[S.slot]), ck = ks.find(k => k.m === S.cursor);
  hi.text(T.withOctave(T.pitchName(S.cursor, S.slots[S.slot], keyCtx()), S.cursor), ck ? ck.x + ck.w / 2 : W / 2, PIANO.y - 15, {c: EMB, align: 'c'});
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
  hintBar('◀▶ KEY · A NOTE · ▲▼ TRANSPOSE · X LIBRARY', 218.5, 12, W - 12); hintBar('LB RB CHORD · Y ADD · HOLD Y DELETE · B BACK', 230.5, 12, W - 12);   // (Build 78, the menu law) the hint bar, as on every page: the same words, the buttons drawn
}
/* THE CHORD LIBRARY, laid out the way chord books are: ROOT (the twelve keys in keyboard order, a black key under both of its names), FAMILY
   (triads → suspended → sixths and added notes → sevenths → ninths → elevenths → thirteenths → altered), CHORD (major first, then dominant,
   then minor). Under the chord: its full name, its formula in scale degrees, and its notes, properly spelled. */
function drawLib() {
  hi.veil(0, 0, W, H, true);
  const F = T.FAMILIES, fi = Math.max(0, F.findIndex(f => f.q.includes(S.libQ))), fam = F[fi], q = T.QUALITIES[S.libQ], col = S.libCol, fit = (s, w) => { while (hi.textW(s) > w && s.length > 1) s = s.slice(0, -1); return s };
  const nmOf = qi => T.nameChord(T.buildChord(S.libRoot, qi, S.libRoot > 6 ? 36 : 48), keyCtx()).name;   // (Build 78) spelled by the key, as the editor spells it (B♭♭maj9 in E♭ minor): the name no longer changes after A USE. ROOT keeps both names
  hi.text('CHORD LIBRARY', 12, 9, {c: WHITE, track: 2}); hi.text(nmOf(S.libQ), W - 12, 9, {c: EMB, align: 'r'}); hi.uline(8, 21, W - 8, 21, HD);
  const row = (c, x0, w, y, sel) => { if (!sel) return; hi.rect(x0, y - 3, w, 13, col === c ? [36, 33, 31] : [20, 19, 18]); if (col === c) hi.rect(x0, y - 3, .5, 13, EMB) };
  [['ROOT', 14], ['FAMILY', 92], ['CHORD', 186]].forEach(([s, x], c) => hi.text(s, x, 27, {c: col === c ? WHITE : MID, sc: .5, track: 1}));
  for (let r = 0; r < 12; r++) { const y = 39 + r * 14.5, sel = r === S.libRoot, black = T.BOTH[r].length > 1; row(0, 8, 72, y, sel); hi.text(T.BOTH[r], 14, y, {c: sel ? WHITE : black ? DIM : LIGHT}) }   // white keys bright, black keys quiet: the column reads like a keyboard
  F.forEach((f, k) => { const y = 39 + k * 14.5, sel = k === fi; row(1, 86, 88, y, sel); hi.text(f.name, 92, y, {c: sel ? WHITE : MID}) });
  fam.q.forEach((qi, k) => { const y = 39 + k * 14.5, sel = qi === S.libQ; row(2, 180, 132, y, sel); hi.text(nmOf(qi), 186, y, {c: sel ? WHITE : LIGHT}) });
  hi.uline(180, 161, 312, 161, HD);
  hi.text(fit(q.name.toUpperCase(), 126), 186, 168, {c: LIGHT});
  hi.text(fit(q.deg.join(q.deg.length > 5 ? ' ' : '  '), 126), 186, 182, {c: MID});
  { const sp = T.spellNotes(T.buildChord(S.libRoot, S.libQ, S.libRoot > 6 ? 36 : 48), keyCtx()); let ln = sp.join(q.iv.length > 5 ? ' ' : '  '); if (hi.textW(ln) > 126) ln = sp.join(' '); hi.text(ln, 186, 196, {c: WHITE, sc: Math.min(1, 126 / hi.textW(ln))}) }   // (a key's double flats take more room: one space between them where two do not fit, then a little smaller, never a sign cut off)
  hintBar('◀▶ COLUMN · ▲▼ CHOOSE · A USE · B CANCEL', 229.5, 12, W - 12);   // (Build 78) the hint bar
}
function drawBoot(t) {
  const ph = S.boot.phase;
  if (ph === 'wait' || ph === 'loading') { if (ph === 'wait' && Math.floor(t * 1.4) % 2 === 0) hi.text('PRESS ANY BUTTON', W / 2, H / 2 - 3.5, {c: MID, align: 'c', track: 2}); return }   // dead centre of the screen (Zac 12-15)
  if (t >= INTRO.title && ph === 'intro') S.boot.phase = 'title';   // the title, the tagline, PRESS START and the byline are all part of the home screen's own drawing (scenes.js HOME)
  // the build number, small, bottom centre under PRESS START, once the title has settled (Zac 12-15)
  if (t >= SC.HOME_T.start) { hi.text(BUILD_TAG, W / 2, 230, {c: MID, sc: .6, align: 'c', track: 1}) }
}

/* ───────── the loop ───────── */
let barsAcc = 4, lastStepF = -1;   // starts on a phrase line: the flock a full rosette, the moons on the centre line, the solid square-on
let lastT = nowS(), seen = 0, seenArt = 0, lastBar = 0, chordKey = '', chordPcs = [0], chordRoot = 0, noteHeld = null;
let artMs = 0, artHalf = false, artCover = 0, frameNo = 0, poolN = 6, bootBl = '';
/* (Build 67 audit) how many sixtieths of a second since a moment, from the screen's own frame times, in quarter steps: exactly 1 on a 60 Hz screen (2 when the art runs
   at half rate), a half on a 120 Hz one, 2 on a phone saving power at 30 — so nothing that fades or settles runs at the screen's speed instead of the clock's */
let inN = 0, inSeen = -1, restN = 0, capTs = 0;   // (Build 71) presses so far, as of the last drawn frame · the rest's every-other count · when the next frame may be drawn (60 a second)
let frameTs = 0, ftLast = 0, artTs = 0; const stepsSince = t0 => t0 && frameTs > t0 ? Math.min(4, Math.max(.25, Math.round((frameTs - t0) * .24) / 4)) : 1; const stepMem = [[], [], []];
const perf = {n: 0, sum: 0, max: 0}; A.perf = perf;
let frameErr = '';
/* (Build 79) THE HANDHELD SHOWS EVERY PRESS: whatever holds a button (a finger, the mouse, a key, a controller), the drawn one goes down with it, and a quick tap is still seen (80 ms) · the d-pads rock
   (a controller's stick used as arrows moves the joystick, not the cross) · a click of a stick dips the joystick, not the middle button it stands for · the joystick goes where the controller's stick is */
const tiltPads = document.querySelectorAll('.dpad, .disc.dp'), PADK = ['a', 'b', 'x', 'y', 'home', 'select', 'start', 'l', 'r', 'l2', 'r2'], padEls = PADK.map(k => document.querySelectorAll('[data-p=' + k + ']')), padShown = {}, tiltTill = {}; let tiltWas = '';
const padHeld = k => duo.on && (k === 'select' || k === 'start') || down.has(k) && !(padPrev[k] && (k === stickDir || k === 'home' && (clickOn[0] || clickOn[1])));
function padTilt() { const t = performance.now(), on = k => { if (padHeld(k)) { if (!padShown[k]) tiltTill[k] = t + 80; return padShown[k] = true } return t < (tiltTill[k] || 0) || (padShown[k] = false) };
  PADK.forEach((k, i) => { const was = !!padEls[i].on, v = on(k); if (v !== was) { padEls[i].on = v; for (const el of padEls[i]) el.classList.toggle('on', v) } }); stickShow(); faceLay();
  const now = ['up', 'down', 'left', 'right'].filter(on).map(k => k[0]).join(''); if (now === tiltWas) return; tiltWas = now; const h = c => now.includes(c);
  for (const el of tiltPads) { for (const c of 'udlr') el.classList.toggle(c, h(c)); el.classList.toggle('on', !!now); el.style.setProperty('--ty', h('u') - h('d')); el.style.setProperty('--tx', h('r') - h('l')) } }
let capWas = '';
function stickShow() { if (mstick) { capWas = 'hand'; return } let x = 0, y = 0; for (const a of stickNow) if (Math.hypot(a[0], a[1]) > Math.hypot(x, y)) [x, y] = a; const h = Math.hypot(x, y); if (h < .06) x = y = 0; else if (h > 1) { x /= h; y /= h }
  const dip = !!(padActive && (clickOn[0] || clickOn[1])), v = [x.toFixed(3), y.toFixed(3), dip].join(); if (v === capWas) return; capWas = v; stickCap(x, y, dip) }
function frame(ts) { if (ts && ts < capTs - 4) { requestAnimationFrame(frame); return } capTs = ts > capTs + 1000 / 60 ? ts + 1000 / 60 : capTs + 1000 / 60;   // (Build 71) never more than 60 pictures a second, whatever the screen's rate (a 120 Hz screen draws every other refresh)
  frameTs = ts || 0; try { padTilt(); hearWatch(); testWatch(); plWatch(); if (arc.on && S.screen !== 'arcade') { arc.on = false; arc.settings = false } if (S.recipe && !(S.screen === 'menu' && S.mlv === 1 && MENU[S.menuIdx] && MENU[S.menuIdx].k === 'SAVES')) S.recipe = false; drawFrame() } catch (e) { const m = String(e && e.stack || e); if (m !== frameErr) { frameErr = m; A.log('ERROR frame', m.slice(0, 300)); console.error('ARPCADE frame: ' + m) } } requestAnimationFrame(frame) }   // one bad frame is skipped, never the end of the picture
function drawFrame() {
  au.setHid(hidNow());   // (Build 78) the hidden level follows the sound you are on, whichever way it was changed (it glides: js/audio.js setHid)
  const f0 = performance.now();
  pollPad(); repeats();
  const t = nowS(), at = au.heard();   // visuals follow what you hear, not what's scheduled
  const fs = stepsSince(ftLast); ftLast = frameTs;
  /* (Build 76, Zac 12-24: "when you press random, just have the sun already in whatever position it's going to be in. Whatever complexity any of the artwork is in, please
     make sure that it opens at that complexity") a picture that OPENS — the play screen entered, a preset, a save or a roll loaded, another engine — is drawn at its level from its
     first frame (artOpen, handed to the worlds as c.open). Only turning COMPLEXITY on the play screen glides */
  { const at0 = S.screen === 'play' ? 'p' + S.engine : ''; if (at0 !== artAt) { artAt = at0; artOpen = true } if (artOpen || !at0) S.I = (S.cx - 1) / 7; else S.I += ((S.cx - 1) / 7 - S.I) * (fs === 1 ? .04 : 1 - Math.pow(.96, fs)) }
  // what just played, per lane
  const hits = [{h: 0, idx: 0, vel: 0}, {h: 0, idx: 0, vel: 0}, {h: 0, idx: 0, vel: 0}];
  for (const e of events) if (e.t > seen && e.t <= at) { const m = stepMem[e.lane]; if (m) m[e.pos] = {idx: e.idx, t, vel: e.vel}; poolN = e.n }   // what each step last played: the gulls fly it
  for (let i = events.length - 1; i >= 0; i--) { const e = events[i]; if (e.t > at) continue; const o = hits[e.lane]; if (o && o.h === 0) { o.h = Math.max(.0001, 1 - (at - e.t) / .25); o.idx = e.idx; o.vel = e.vel; o.fresh = e.t > seenArt } }
  let barFresh = false; for (const b of barTimes) if (b <= at && b > seenArt) barFresh = true;
  for (const b of barTimes) if (b <= at && b > seenBar) { heardBars++; seenBar = b }   // the bars heard since SELECT: the corner's BAR reading (it used to start again at 001 whenever the tempo or RATE changed)
  seen = at;
  const m = au.meter(), beat = S.bpm / 60, ph = (at * beat) % 1, LN = lanesNow(), PB = Math.max(1, Math.round(LN.grid / R.RATES[S.rate].mul)), barLen = PB * stepSeconds(LN.grid);   // (Build 67 audit) PB: the arp's steps in one bar of the MUSIC, as the scheduler counts it (HALF half as many, DOUBLE twice) — the picture's bar was the arp's own 16 steps, so on HALF and DOUBLE its beat and its 'one' were not the music's
  let lb = NaN; for (let i = barTimes.length - 1; i >= 0; i--) if (barTimes[i] <= at) { lb = barTimes[i]; break } const bar = barTimes.length ? Math.max(0, (at - lb || 0) / barLen) : (at / barLen) % 1;
  let stepNow = -1, stepF = -1;   // the step being heard, and the same thing as a smooth number (step + how far through it): one source, so nothing that rides the steps can jump
  if (S.playing) for (let k = stepLog.length - 1; k >= 0; k--) if (stepLog[k].t <= at) { const st = stepLog[k]; stepNow = st.n; stepF = st.n + Math.min(.999, Math.max(0, (at - st.t) / (st.dur || .1))); break }
  // the chord as the LEAD world sees it: its notes around the circle of twelve, counted from the root; and which of them each lane just played
  const cNow = chordNow(), ck = S.src + ':' + S.slot + ':' + cNow.join(',');
  if (ck !== chordKey) { chordKey = ck; const r = T.nameChord(cNow).root; chordRoot = r == null ? T.pc(cNow[0]) : r; chordPcs = [...new Set(cNow.map(n => T.pc(n - chordRoot)))] }
  const rootPc = chordRoot, pcs = chordPcs;
  /* (Build 67 audit) NOTE names the arp's own note from the moment it is heard until the next one takes its place — a bar at the most (it used to go
     blank after 0.6 s, under a note still ringing) — and writes it as the chord it was played on spells it: the G♯ of E, never A♭ */
  if (!S.playing) noteHeld = null; else for (let i = events.length - 1; i >= 0; i--) { const e = events[i]; if (e.lane !== 0 || e.t > at) continue;
    if (!noteHeld || noteHeld.e !== e) noteHeld = {e, nm: T.withOctave(T.pitchName(e.midi, notesOn() ? cNow : S.slots[e.slot] || cNow, notesOn() ? null : keyCtx()), e.midi)}; break }
  let noteNow = noteHeld && at >= noteHeld.e.t && at - noteHeld.e.t < Math.round(LN.grid / R.RATES[S.rate].mul) * stepSeconds(LN.grid) ? noteHeld.nm : ''; for (let i = events.length - 1; i >= 0; i--) { const e = events[i]; if (e.t > at) continue; if (at - e.t > .6) break; const o = hits[e.lane]; if (o && o.pc == null) o.pc = T.pc(e.midi - rootPc); if (hits.every(h => h.pc != null)) break }
  /* bars: how many bars have gone by, as a smooth number whose whole part turns over exactly on the bar line. Everything that moves in
     step with the bar (the harmonic moons, the flock's voices, the turning solid) reads this one clock. It only moves while the music plays. */
  if (stepF >= 0) { const frac = (stepF % PB) / PB, est = barsAcc + (lastStepF >= 0 && stepF > lastStepF && stepF - lastStepF < 8 ? (stepF - lastStepF) / PB : 0), base = Math.floor(est);
    let best = base + frac; for (const cand of [base - 1 + frac, base + 1 + frac]) if (Math.abs(cand - est) < Math.abs(best - est)) best = cand; barsAcc = Math.max(0, est + (best - est) * (fs === 1 ? .2 : 1 - Math.pow(.8, fs))); lastStepF = stepF }   // (a change of groove length glides, it never jumps)
  else { lastStepF = -1; barsAcc += (Math.round(barsAcc) - barsAcc) * (fs === 1 ? .06 : 1 - Math.pow(.94, fs)) }   // stopped: everything glides to rest on the nearest bar line, where the figures are symmetric
  /* (Build 66, Zac 12-18: "The bird movement on Firefly's faded snapshot seems really aggressive for how tame the actual tonal wave is. Needs to match
     the intensity more") how hard the playing sound strikes, 0.35 (a slow swell) to 1 (a pluck), from its own attack — the worlds move as gently as it plays */
  /* (Build 71, the handheld's fan) where nothing moves fast — the PADS world playing, any world stopped — every other frame is not drawn at all (both layers keep
     their picture, so the screen has nothing new to show): 30 pictures a second. A note, a bar line, a press, a glitch or a message is drawn on its own frame,
     at once, so nothing that answers the music or a button ever waits. ARCADE, the menus and BASS and LEAD playing stay at 60 */
  /* (Build 76, Zac 12-24: the pads' waves "look a little bit stuttered or sluggish") not the PADS world any more: its sea never stops moving, and at 30 a second, with an extra picture on
     every note, it moved unevenly. It is drawn on every frame now. BASS and LEAD at rest keep to 30 */
  { const calm = S.screen === 'play' && S.engine !== 1 && !S.playing, now = hits[0].fresh || hits[1].fresh || hits[2].fresh || barFresh || inN !== inSeen || t - S.glitchT0 < S.glitchLen || t < S.toastUntil;
    restN ^= 1; if (calm && !now && restN && !A.punchArt.live(au, at)) return; inSeen = inN }
  const E0 = AU.shaped(S.engine, sndB(), shapeNow(), ((labPage() || slotLab(S.engine, S.sound[S.engine])) || {}).env), energy = clamp(1 - (E0.a - .01) / .3, .35, 1);
  const ctx = {energy, hi, vx: vec, ft: frameTs / 1000, held: S.screen === 'play' ? PUNCHKEYS.find(k => pkLive(pkOf(k))) || null : null, bars: barsAcc, barN: heardBars, hud: S.screen === 'play', bpmTxt: (S.playing ? '▶ ' : '❚ ') + S.bpm, playingNow: S.playing, stepMem, poolN, stepNow, stepF, stepDur: stepSeconds(LN.grid), slot: S.slot, dir: S.dir, pcs, note: S.playing ? noteNow : '', bpm: S.bpm, t, beat, phase: stepF >= 0 ? (barsAcc * 4) % 1 : ph, grid: LN.grid, bar: bar % 1, cx: S.cx, I: S.I, tier: tierOf(S.cx), hits, m, barFresh, lanes: LN.lanes};
  const P = fxPost; P.t = t; P.beat = beat; P.bars = barsAcc; P.play = S.playing; ctx.fx = P;   // the worlds see the effects too (WAH breathes elements inside them)
  const wet = id => au.wets[id] / 100;
  const live = S.screen === 'play' || S.screen === 'menu' || S.screen === 'chords' || S.screen === 'lib';
  P.drive = live ? wet('dist') : 0; P.crush = live ? wet('crush') : 0; P.fold = live ? AU.foldOld(au.wets.fold) / 100 : 0;   // the punches draw their own figures (js/punchart.js) · (Build 78) WAVEFOLD's old level: a kept sound draws as it did, and from 3 up the mirrors are all there
  { const sw = S.screen === 'play' && S.swirlXY; P.lp = live ? Math.max(0, -wet('djf'), sw ? Math.max(0, sw[1]) : 0) : 0; P.hp = live ? Math.max(0, wet('djf'), sw ? Math.max(0, -sw[1]) : 0) : 0 }   // (Build 69) SWIRL's lean shows as the FILTER does
    P.wah = live ? wet('wah') : 0; P.flang = live ? wet('flang') : 0;
  P.phase = live ? wet('phase') : 0; P.chor = 0; P.trem = live ? wet('trem') : 0;
  P.delay = live ? wet('delay') : 0; P.ping = live ? wet('ping') : 0; P.verb = live ? wet('verb') : 0;
  const gl = t - S.glitchT0 < S.glitchLen ? Math.sin((t - S.glitchT0) / S.glitchLen * Math.PI) : 0;
  if (S.screen === 'boot') { const fit = frameNo++ % 60 === 0; if (fit) { vec.fit(); hi.fit() } const bt = bootTime(), w = S.boot.phase === 'wait' || S.boot.phase === 'loading', bl = S.boot.phase === 'wait' ? Math.floor(bt * 1.4) % 2 + ' ' + vec.out.width + ' ' + hi.cv.width : '';
    if (!bl || fit || bl !== bootBl) { bootBl = bl; hi.clear(); vec.begin(0); boot.draw(vec, {t: w ? bt : Math.max(0, bt), wait: w}); vec.present({}, null, t, 1); drawBoot(bt); titleSound(bt) } }   // the intro and the title are line drawings too: nothing is drawn in pixels any more   // (Build 78) PRESS ANY BUTTON is two still pictures, the words on and off: drawn when they change, when the screen changes size (a new size clears both canvases: the words were gone for up to a second and a half after a resize) and once a second, not sixty times (measured on the Mangmi: one and a half cores busy for as long as it waited)
  else {
    /* the picture costs what it costs. If it's heavy for this device (or a menu covers it), the world and the effects' bending of it
       are redrawn every other frame, while the panels, the controls and the music stay at full speed. A held frame costs almost nothing:
       the art canvas is simply left as it is, and only the fine layer's lines are put back under the panels. */
    let half = S.screen !== 'play' || artMs > (artHalf ? 8 : 10); artHalf = half; frameNo++;
    /* (Build 78, Zac 12-25: "drop to 30 only near the limit") the BEDS world playing is drawn every other frame for eight seconds after the sound reads over LOAD_OK.
       Measured on the Mangmi: its picture at 60 a second costs the sound about 0.09 of its audio thread, the difference between the heaviest pads crossing LOAD_HI
       (and losing notes) and not. A punch's picture keeps it at 60 while it shows; the panels and the lettering stay at 60 */
    if (!half && S.engine === 1 && S.playing && performance.now() / 1000 - shed.hot < 8 && !A.punchArt.live(au, at)) half = true;
    if (frameNo % 60 === 0) { const w0 = vec.out.width; vec.fit(); hi.fit(); if (vec.out.width !== w0) artCover = -1 }   // (Build 67 audit) a new size is taken BEFORE the text layer is cleared: resizing a canvas resets it, and the frame that followed was drawn unscaled in a corner
    hi.clear(); hints.length = 0;
    /* (Build 67 audit) nothing is drawn where nothing can be seen. The MENU's own ground covers the whole screen and ARCADE plays on black: for both the art layer is
       blanked once and then left alone (it used to be drawn and copied all the while). Elsewhere a held frame, with BITCRUSH off, is not copied again either */
    const cover = S.screen === 'menu' ? 1 : S.screen === 'arcade' ? 2 : 0, draw = !cover && (!half || frameNo % 2 === 0 || !vec.shown || artCover !== 0);
    if (cover && artCover !== cover) { vec.begin(0); vec.present({}, m, t, beat, false); artCover = cover }
    if (draw) { const a0 = performance.now(); artCover = 0;
      vec.begin(0, P.crush > .004);   // (Build 53: the echoes show as shooting stars now, not as trails smeared behind everything) · (Build 71) straight onto the screen unless BITCRUSH is on
      { const rp0 = au.fx && au.fx.rpt; ctx.stutter = !!(live && rp0 && rp0.fbk.gain.value > .5 && !au.punchLive('repeat')) }
      ctx.steps = stepsSince(artTs); artTs = frameTs; ctx.echo = au.echoTimes(); ctx.playing = S.playing; ctx.open = artOpen; artOpen = false; if (live) sky.back(vec, ctx); const pa = S.screen === 'play'; if (pa) A.punchArt.back(vec, ctx, au, at, S.engine, worlds[S.engine]); else ctx.pres = null; if (S.screen !== 'arcade') worlds[S.engine].draw(null, ctx); if (pa) A.punchArt.front(vec, ctx, au, at, S.engine, worlds[S.engine]); if (live) sky.front(vec, ctx); seenArt = at; if (gl > 0) vec.glitch(gl, t);
      artMs = artMs * .9 + (performance.now() - a0) * .1 }   // a held frame simply leaves the world's canvas as it is
    const rp = au.fx && au.fx.rpt, stutter = !!(live && rp && rp.fbk.gain.value > .5);   // REPEAT is stuttering right now
    if (draw || (!cover && P.crush > .004)) { const p0 = performance.now(); vec.present(live ? P : {}, m, t, beat, false); if (draw) artMs += (performance.now() - p0) * .1 } /* (Build 77) the copy to the screen counts in the picture's cost: BITCRUSH's mosaic took 35 ms a frame there on the handheld, where the half-rate rule could not see it */ ctx.stutter = stutter;   // (Build 56) REPEAT no longer glitches the picture: the sky's rings pulse with it   // REPEAT: the worlds keep moving; the stutter shows as a quick clean glitch in time with it (2.25.1)
    if (ctx.hud) { SC.hudMini(hi, ctx); if (gl > 0) hi.glitch(gl, t) }
    if (S.screen === 'play') drawPlay(t, ctx); else if (S.screen === 'menu') drawMenu(t); else if (S.screen === 'chords') drawChords(t); else if (S.screen === 'lib') drawLib(); else if (S.screen === 'arcade') drawArcade(t) }   // (distortion never touches the text, only the artwork — Zac 12-15)
  if (t < S.toastUntil && S.screen === 'play') { const w = hi.textW(S.toast) + 12; hi.veil(W / 2 - w / 2, 34.5, w, 13, true); hi.text(S.toast, W / 2, 37.5, {c: WHITE, align: 'c'}) }   // (Build 77) one band lower, under the punch list: at y 20 it lay across the wave box's bottom line, the last level cells and the punch names (its place dated from before both)
  hi.commit();   // (Build 71) the lettering is painted only if it changed (gfx.js Rec)
  const ft = performance.now() - f0; perf.n++; perf.sum += ft; perf.max = Math.max(perf.max, ft);
}
try { cxSettle(); chSettle() } catch (e) {}   // (Build 75) the save read at start-up, settled now that the machines exist
requestAnimationFrame(frame);
/* timing probe for tests: draw n frames of one world straight through, return ms per frame */
A.bench = (eng, cx, n) => { const hits = [{h: .8, idx: 1, vel: 1, fresh: true}, {h: .5, idx: 2, vel: .6, fresh: true}, {h: .3, idx: 0, vel: .6}];
  const ctx = {hi, vx: vec, t: 0, beat: 2, phase: 0, bar: 0, cx, I: (cx - 1) / 7, tier: tierOf(cx), hits, m: {rms: .4, low: .4, mid: .3, high: .2}, barFresh: true, lanes: R.lanesFor(0, cx).lanes};
  const t0 = performance.now(); for (let i = 0; i < n; i++) { ctx.t = i / 60; hi.clear(); vec.begin(0); worlds[eng].draw(null, ctx); drawPlay(ctx.t, ctx); hi.commit() } return (performance.now() - t0) / n };
A.benchMenu = (n) => { S.screen = 'menu'; const t0 = performance.now(); for (let i = 0; i < n; i++) { S.menuIdx = i % MENU.length; hi.clear(); hints.length = 0; vec.begin(0); worlds[S.engine].draw(null, {vx: vec, t: i / 60, beat: 2, phase: 0, bar: 0, cx: 8, I: 1, tier: 2, hits: [{h: 0}, {h: 0}, {h: 0}], m: {rms: 0, low: 0, mid: 0, high: 0}, barFresh: false, lanes: R.lanesFor(0, 8).lanes}); vec.present({}, null, i / 60, 2); drawMenu(i / 60) } S.screen = 'play'; return (performance.now() - t0) / n };
A.benchPanels = (n) => { const o = [S.screen, S.menuIdx], out = []; S.screen = 'menu';
  for (let k = 0; k < MENU.length; k++) { S.menuIdx = k; const t0 = performance.now(); for (let i = 0; i < n; i++) drawMenu(i / 60); out.push(MENU[k].k + ' ' + ((performance.now() - t0) / n).toFixed(1)) }
  const t1 = performance.now(); for (let i = 0; i < n; i++) hi.veil(0, 0, W, H, true); out.push('VEIL ' + ((performance.now() - t1) / n).toFixed(1));
  const t2 = performance.now(); for (let i = 0; i < n; i++) hi.text('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123', 10, 10, {c: WHITE}); out.push('TEXT30 ' + ((performance.now() - t2) / n).toFixed(2));
  [S.screen, S.menuIdx] = o; return out.join(' · ') };
A.snap = (eng, cx, t, hud) => { const hits = [{h: .9, idx: 1, vel: 1, fresh: true}, {h: .5, idx: 2, vel: .6}, {h: .3, idx: 0, vel: .6}];   // a still of one world at one level (previews, the link picture)
  const ctx = {hi, vx: vec, t: 0, beat: 2, phase: 0, bar: 0, bars: 4, cx, I: (cx - 1) / 7, tier: tierOf(cx), hits, m: {rms: .4, low: .4, mid: .3, high: .2}, barFresh: false, lanes: R.lanesFor(0, cx).lanes, stepNow: -1, stepF: -1};
  const wd = new worlds[eng].constructor();   // (Build 67 audit) a world of its own: the live one kept the still's made-up time, and a second still threw
  for (let i = 0; i <= 90; i++) { ctx.t = t + i / 60; hits[0].fresh = i % 15 === 0; hi.clear(); hints.length = 0; vec.begin(0); wd.draw(null, ctx) }
  vec.present({}, null, ctx.t, 2); if (hud) { const k = [S.cx, S.playing, S.engine]; S.cx = cx; S.playing = true; S.engine = eng; drawPlay(ctx.t, ctx); [S.cx, S.playing, S.engine] = k }
  hi.commit(); const o = document.createElement('canvas'); o.width = 1280; o.height = 960; const x = o.getContext('2d'); x.drawImage(vec.out, 0, 0, 1280, 960); x.drawImage(hiCv, 0, 0, 1280, 960); return o.toDataURL('image/png') };
/* start straight away when sound is allowed (the Android app); browsers wait for the first press */
if (OWNER) try { sortRated() } catch (e) { console.error('ARPCADE sortRated: ' + e) }
if (!/[?&](keep|skipintro|nopreset)(&|=|$)/.test(location.search)) try { bootPreset() } catch (e) { A.log && A.log('ERROR bootPreset', String(e && e.stack || e).slice(0, 300)); console.error('ARPCADE bootPreset: ' + String(e && e.stack || e).slice(0, 300)) }   // (here: everything it needs is defined; a fault can never stop the boot)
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
  ac.addEventListener('statechange', () => { if (ac !== au.ac) return; A.log('audio ' + ac.state); if (ac.state === 'running') { wakeTry = 0; au.plan = null; au.fxDrop(); au.repeatOff(); au.trem() } }) }
/* THE WATCHDOG: while playing, once a second, the audio clock must have moved. Frozen twice in a row while it claims to be running =
   a broken sound system: build a fresh one (the music carries on from the same place; a phone may need one tap to let it start). */
let rebErr = '';
function rebuildAudio(why, lead) { const was = au.ac && au.ac.state; A.log('SOUND REBUILT', {why, was}); logFlush();
  const bt = S.screen === 'boot' && (S.boot.phase === 'intro' || S.boot.phase === 'title') ? bootTime() : null;   // (Build 67 audit) the title's own time, carried over to the new clock (it fell back to zero: a black title, then the whole launch again)
  const gw = joinGrid || gridOnWall(); punchesOff(); octP = null;   // (Build 78) gw: the grid it was on (see gridOnWall) · (Build 77) every punch is let go first, and OCTAVE JUMP's times go with the old clock: A stayed lit with no button down, and when the new clock reached the old press time the notes leapt an octave by themselves
  try { au.rebuild() } catch (e) { A.log('ERROR rebuild', String(e)); if (rebErr !== String(e)) { rebErr = String(e); console.error('ARPCADE rebuild: ' + rebErr) } if (!au.dead) toast('PRESS ANY BUTTON FOR SOUND'); return }
  if (bt !== null) { S.boot.handles = []; S.boot.bed = null; S.boot.t0 = au.ac ? au.heard() - bt : 0; S.boot.wall0 = nowS() - bt }
  arc.notes.length = 0; arc.bars.length = 0; arc.ghosts.length = 0; arc.lastT = arc.dryT = -9; arc.mp = -1; /* (Build 67 audit) and all it remembered on the old clock: the road stayed empty until the new clock caught the old one up */   // (Build 66 audit) ARCADE's chart belonged to the old clock
  /* the music comes back ON A BAR LINE: the arp jumps to the start of its next bar and the drums rejoin on that same line, so the two can never
     come back out of step with each other (Zac 12-15: "my clock just got OFF on the nova") */
  const pb = Math.round(lanesNow().grid / R.RATES[S.rate].mul); stepNo = Math.ceil(stepNo / pb) * pb; nextT = au.now() + (lead || .1); drumT = nextT; drumNo = 0; au.rptLive(false);
  barTimes.length = 0; events.length = 0; stepLog.length = 0; bassSt = null; bassLog.length = 0; watchAc(au.ac); joinGrid = gw; joinLead = lead || .1; redo = [];   // (Build 78) and on the old grid's next bar line, not one of its own (180 to 820 ms off the old one)
  if (!au.ready()) toast(au.dead ? 'COULD NOT START THE SOUND' : 'PRESS ANY BUTTON FOR SOUND') }
au.retry = () => rebuildAudio('asked again after a refusal');   // (Build 67 audit) the sound engine calls this on a press after a rebuild was refused
let wd = {wall: 0, ct: 0, frozen: 0};
setInterval(() => { const ac = au.ac, w = performance.now() / 1000; if (!ac) return; const ct = ac.currentTime;
  if (S.playing && !document.hidden && wd.wall && ac.state === 'running' && wd.ac === ac) { wd.frozen = (ct - wd.ct) < (w - wd.wall) * .25 ? wd.frozen + 1 : 0;
    if (wd.frozen >= (swamped(w) ? 8 : 2)) { wd.frozen = 0; rebuildAudio('the audio clock stood still') } } else wd.frozen = 0;
  wd.wall = w; wd.ct = au.ac ? au.ac.currentTime : 0; wd.ac = au.ac }, 1000);   // (Build 69) a sound system just rebuilt (the runaway watch) is measured from its own start: it was being rebuilt a second time at once
try { if (navigator.audioSession) navigator.audioSession.type = 'playback' } catch (e) {}   // an iPhone's silent switch mutes web sound; an instrument plays like a music app does
try { au.build(); prepIntro().catch(() => {}); const ac = au.ac; A.log('load', {ua: navigator.userAgent.replace(/^Mozilla\/5\.0 /, '').slice(0, 140), sr: ac && ac.sampleRate, screen: innerWidth + 'x' + innerHeight + '@' + (devicePixelRatio || 1)});
  // sound back after the phone took it away (a call, the lock screen): no stutter or chop is left half-way; both rejoin on the next bar line
  watchAc(au.ac) } catch (e) {}   // the launch waits for a press on every device (Zac 12-15: "it needs to launch right on PRESS ANY BUTTON"); it never starts by itself because the browser happens to allow sound
A.game = {worlds, sky, setView, viewNow, toggleView: () => setView(viewNow() === 'full' ? 'hand' : 'full'), padView: has => { appPad = !!has; if (!has) nativePad.connected = false; /* (Build 77) the app says its controller has left: it is no longer the one in hand (BUTTONS kept its name and its LAYOUT) */ applyView() },   // (Build 62) the apps: a controller = the screen alone, unless VISUAL was picked by hand (Build 65: and the copied controls step aside)
   bootPreset, capture, loadPatch, packIn, simNotes, applyFactory, recipeLines, recipeGo, machIds: MACH_IDS, tuneCount: [0, 1, 2].map(e => [(e ? TUNES : BASS_TUNES).length, LINES[e].length, LINES[e].map(l => (l.match(/[#b]\d/g) || []).length)]), machOn, nSimple, barsOf, kickVel, bass: {on: bassOn, lanes: lanesNow, step: bassStep, plan: i => fowPlan(i), chord: bassCh, home: bassHome, now: () => bassSt, log: () => bassLog.slice(), hits: b => { const L = lanesNow(), mul = R.RATES[S.rate].mul; return bassHits(L, mul, Math.round(L.grid / mul), b) }, line: bars => { const L = lanesNow(), mul = R.RATES[S.rate].mul, pb = Math.round(L.grid / mul), o = []; for (let n = 0; n < bars * pb; n++) { const q = bassLine(n, L, mul, pb, false); if (q) o.push([n, q.m, q.len]) } return o }, chord: () => Object.assign({}, bassCh())},   barTimes: () => barTimes.slice(), noteEvents: () => events.slice(), bridge: {go: bridgeGo, wait: () => !!bridge, score: () => bridge && {v: bridge.v, q: bridge.q, at: bridge.at}},   // (Build 79) for the tests
   /* (Build 73) for the tests: read only */ swingNow: () => swingNow(lanesNow(), lanesNow().grid), swingStep: k => { const L = lanesNow(); return arpSwing(k * R.RATES[S.rate].mul, swingNow(L, L.grid), 1, L) },   /* (Build 75) for the tests: step k's swing, in ticks */ tickSwing: q => { const L = lanesNow(); return arpSwing(q, swingNow(L, L.grid), 1, L) }, swingUnit: () => swingUnit(lanesNow()), lanes: () => lanesNow(), beats: BEATS, factory: FACTORY, sndOrder: SND_ORDER, fxToWet, fxToDial, loadFactory, lastPreset: () => lastRecipe, mach: {step: machStep, state: () => mst, seq: dirSequence, pass: id => machPass(id)}, evo: {at: b => evoBar(b, lanesNow()), block: B => { const o = evoBlock(B); return {fill: [...o.fill], vary: [...o.vary]} }, heard: () => heardPass()},   /* (Build 69) for the tests: read only */ recRange: () => recRange().slice(), loadRange, rebuild: why => rebuildAudio(why || 'test'), ctls: k => CTL[k] || [], pointing: v => { pointForce = v === undefined ? null : !!v; return pointing() }, S, press, release, au, enterPlay, roll, clock: () => ({steps: stepLog.slice(), drumT, drumNo}), played: () => events.slice(), recipes: RECIPES, bars: () => barsAcc, menu: MENU, menuY, beats: BEATS, bootT: () => bootTime(), saves: () => saves, exportLoop, exportName};
})(window.ARP = window.ARP || {});
