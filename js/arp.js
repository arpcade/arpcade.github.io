/* ARPCADE · the arpeggiator: directions, grooves (pattern), complexity. Pure logic, no audio, no drawing.
   Complexity = HOW MUCH happens: (Build 72, Zac 12-21) a clean ladder of notes, steady 8ths at 4 and steady 16ths at 8, extra lanes only at 7 and 8 (no octave leaps, no ratchets).
   Pattern    = WHICH GROOVE it happens in (straight, swing, triplet, gallop...). Two knobs, two jobs. */
(function (A) {
'use strict';

function euclid(k, n, rot) {
  const a = [];
  for (let i = 0; i < n; i++) {
    const j = (i + (rot || 0)) % n;
    a.push(k > 0 && (j === 0 || Math.floor(j * k / n) !== Math.floor(((j - 1 + n) % n) * k / n)) ? 1 : 0);   // (Build 66 audit: j = 0 always starts a cycle — euclid(1, 8) used to be empty)
  }
  return a;
}

/* ── directions ── */
/* (Build 72, Zac 12-21, approved: "DIRECTIONS 16 -> 9"): the nine that sound most different from one another, measured on one and two keyboards. The seven gone
   sounded like one of these (DIR_ALIAS: where each one goes — a save, a preset or a share that names one plays its nearest) */
const DIRECTIONS = [
  {id:'up',       name:'UP'},
  {id:'down',     name:'DOWN'},
  {id:'updown',   name:'UP DOWN'},
  {id:'updownin', name:'UP DOWN INCL'},
  {id:'converge', name:'CONVERGE'},
  {id:'pinky',    name:'PINKY UP'},
  {id:'thumb',    name:'THUMB UP'},
  {id:'shuffle',  name:'SHUFFLE'},       // every note once, in a new order each pass
  {id:'chord',    name:'CHORD'},
  {id:'turing',   name:'TURING'},    // (Build 51) the MACHINES: sequencer brains with one big knob, DRIFT (js/main.js machStep)
  {id:'berlin',   name:'BERLIN'},
  {id:'phase',    name:'PHASE'},
  {id:'acid',     name:'ACID'},      // (Build 54) six more machines
  {id:'euclid',   name:'EUCLID'},
  {id:'glass',    name:'GLASS'},
  {id:'cells',    name:'CELLS'},
  {id:'loops',    name:'LOOPS'},
  {id:'climb',    name:'CLIMB'},
  {id:'stages',   name:'STAGES'},    // (Build 60) fifteen more, from the 12-17 research — the names are ours, the ideas the craft of those before us
  {id:'dejavu',   name:'DEJA VU'},
  {id:'trigs',    name:'TRIGS'},
  {id:'munich',   name:'MUNICH'},
  {id:'tonnetz',  name:'TONNETZ'},
  {id:'permute',  name:'PERMUTE'},
  {id:'infinity', name:'INFINITY'},
  {id:'grid',     name:'GRID'},
  {id:'fugue',    name:'FUGUE'},
  {id:'bounce',   name:'BOUNCE'},
  {id:'interlock',name:'INTERLOCK'},
  {id:'lights',   name:'LIGHTS'},
  {id:'rule',     name:'RULE'},
  {id:'shapes',   name:'SHAPES'},
  {id:'tangle',   name:'TANGLE'},
  {id:'tune',     name:'TUNE'}       // (Build 72) phrases written by hand (js/main.js BASS_TUNES, TUNES)
];
/* (Build 72) the directions taken out, and the one each now plays: AS DRAWN = UP (on every chord a progression writes, note for note) · DOWN UP = UP DOWN (the
   same loop, begun at the top) · DIVERGE = UP and CON DIVERGE = PINKY UP (on a chord in one keyboard, note for note) · RANDOM, RANDOM ONCE = SHUFFLE · RANDOM WALK =
   UP DOWN (its nearest by ear: step by step) */
const DIR_ALIAS = {order: 'up', downup: 'updown', diverge: 'up', condiv: 'pinky', random: 'shuffle', once: 'shuffle', walk: 'updown'};
/* the list as Build 72 began it: a save that kept only a position (before saves named the direction) is read against this, never against the new list */
const OLD_DIR_IDS = ['up', 'down', 'updown', 'downup', 'updownin', 'converge', 'diverge', 'condiv', 'pinky', 'thumb', 'order', 'random', 'shuffle', 'once', 'walk', 'chord',
  'turing', 'berlin', 'phase', 'acid', 'euclid', 'glass', 'cells', 'loops', 'climb', 'stages', 'dejavu', 'trigs', 'munich', 'tonnetz', 'permute', 'infinity', 'grid', 'fugue', 'bounce', 'interlock', 'lights', 'rule', 'shapes', 'tangle'];
const dirIndex = id => { const a = DIR_ALIAS[id] || id; return DIRECTIONS.findIndex(d => d.id === a) };   // a direction's place by name, a retired name by its alias (-1: none)
/* One full cycle of note indices for n notes (stateless directions). */
function cycle(id, n) {
  const up = [...Array(n).keys()], down = up.slice().reverse();
  if (n === 1) return [0];
  switch (id) {
    case 'up': case 'order': return up;
    case 'down': return down;
    case 'updown': return up.concat(down.slice(1, -1));
    case 'downup': return down.concat(up.slice(1, -1));
    case 'updownin': return up.concat(down);
    case 'converge': { const o = []; let lo = 0, hi = n - 1; while (lo <= hi) { o.push(lo++); if (lo <= hi) o.push(hi--) } return o }
    case 'diverge': return cycle('converge', n).reverse();
    case 'condiv': { const c = cycle('converge', n); return c.concat(c.slice(1, -1).reverse()) }
    case 'pinky': { const o = []; for (let i = 0; i < n - 1; i++) o.push(i, n - 1); return o }
    case 'thumb': { const o = []; for (let i = 1; i < n; i++) o.push(0, i); return o }
    default: return up;
  }
}

/* ── grooves ── each returns the lanes for a complexity level 1..8 */
const PATTERNS = [
  {id:'straight', name:'STRAIGHT', grid:16, swing:0},
  {id:'swing',    name:'SWING',    grid:16, swing:.62},
  {id:'sync',     name:'SYNCOPATE',grid:16, swing:0, rot:3},
  {id:'triplet',  name:'TRIPLET',  grid:12, swing:0},
  {id:'dotted',   name:'DOTTED',   grid:16, swing:0, motif:[1,0,0,1,0,0,1,0]},
  {id:'gallop',   name:'GALLOP',   grid:16, swing:0, motif:[1,0,1,1]},
  {id:'broken',   name:'BROKEN',   grid:16, swing:.55, motif:[1,0,1,0,0,1,1,0,1,0,0,1,0,1,1,0]},
  {id:'odd',      name:'ODD METER',grid:14, swing:0, odd:true},   // 7/8: a 14-step bar
];
const LEVEL_NAMES = ['PULSE','DRIFT','ROLL','RUN','LEAP','STORM','SPIRAL','SUPERNOVA'];
/* how hard each step is played: the bar's first step, the beats, the off-beats, the notes in between (7/8 is felt 2+2+3) */
function accent(grid, pos) {
  if (grid === 12) return pos === 0 ? 1 : pos % 3 === 0 ? .9 : .7;
  if (grid === 14) return pos === 0 ? 1 : (pos === 4 || pos === 8) ? .9 : pos % 2 === 0 ? .78 : .68;
  return pos === 0 ? 1 : pos % 4 === 0 ? .92 : pos % 2 === 0 ? .78 : .7;
}
/* the three arp speeds, how long a note is held (GATE 0..10, 5 = as designed), and the swing amounts (0 = the groove's own feel) */
const RATES = [{name:'HALF', mul:2}, {name:'NORMAL', mul:1}, {name:'DOUBLE', mul:.5}];
const GATES = [.3, .42, .55, .7, .85, 1, 1.2, 1.5, 1.9, 2.4, 3];
const SWINGS = [0, .5, .54, .58, .62, .66, .7, .75];

/* metric weight, strongest first: bar, half, quarters, 8ths, 16ths (triplets: beats, 3rd partial, 2nd; 7/8 felt 2+2+3) */
const METRIC = {
  16: [0, 8, 4, 12, 2, 10, 6, 14, 1, 9, 5, 13, 3, 11, 7, 15],
  12: [0, 6, 3, 9, 2, 8, 5, 11, 1, 7, 4, 10],
  14: [0, 8, 4, 2, 6, 10, 12, 13, 7, 3, 11, 1, 5, 9],
  1: [0], 2: [0, 1], 4: [0, 2, 1, 3],
};
const LANES = {};   // worked out once per groove and level, then reused: the clock and every frame ask for this
/* nested order: the most even step first, then the next most even... so a level only ever ADDS hits to the one below */
const NESTED = {};
function nested(len) { return METRIC[len] || NESTED[len] || (NESTED[len] = (() => { const o = []; for (let kk = 1; kk <= len; kk++) euclid(kk, len, 0).forEach((h, i) => { if (h && !o.includes(i)) o.push(i) });
  for (let i = 0; i < len; i++) if (!o.includes(i)) o.push(i); return o })()) }
/* (Build 72, Zac 12-21: "I'm clicking changes but I'm not hearing them") the order CHANCE rests a figure's steps in: the weakest place first (the last of the
   nested order), the bar's strongest last — the same weights the grooves are built from */
const restOrder = len => nested(len).slice().reverse();
function lanesFor(patternIndex, level /*1..8*/, poly /*0..3*/) { poly = poly | 0; const key = (patternIndex * 16 + level) * 4 + poly; return LANES[key] || (LANES[key] = buildLanes(patternIndex, level, poly)) }
/* POLYMETER (Build 50, Zac 12-16): the main lane's figure cycles every 3/4, 5/8 or 7/8 of the bar while the bar, the drums and the chords keep
   theirs — the figure slides against the groove and only comes home after several bars (16 steps against 12: every 3 bars; against 10: every 5;
   against 14: every 7). The same density of hits, laid out the same most-even-first way, on the new length. */
const POLY_FRAC = [0, .75, .625, .875];
function buildLanes(patternIndex, level, poly) {
  const P = PATTERNS[patternIndex], n = P.grid;
  /* (Build 72, Zac 12-21: "I feel like I'm making these junk arpeggios" — approved: "each level adds notes evenly up to steady 8ths, then steady 16ths") the notes a
     bar holds at each level, the most even first: STRAIGHT and SWING reach steady 8ths at 4 and steady 16ths at 8 (7/8: its seven 8ths at 4, all fourteen at 8;
     TRIPLET: every other triplet at 4, all twelve at 8). A groove with a figure of its own (SYNCOPATE, DOTTED, GALLOP, BROKEN) keeps two of its rests at the
     top, so it stays itself. It used to stop short of both: 7 notes at RUN, a stray 16th at LEAP, never a steady stream */
  /* (Build 75, Zac 12-24: "any kind of change in any kind of menu should be modular. It should all work under any condition") ...and at SUPERNOVA those two rests
     come in too, as GHOSTS (soft): every step sounds, the groove's own shape still heard in its accents. 7 and 8 used to be the same notes on such a groove
     under a MONO line (whose extra lanes stay off). */
  const K = {16: [2,4,6,8,10,12,14,16], 14: [2,4,5,7,9,10,12,14], 12: [2,3,5,6,8,9,11,12]}[n], own = !!(P.motif || P.rot), k = Math.min(K[level - 1], own && level < 8 ? n - 2 : n);
  const order = nested(n);
  let pick;
  if (P.motif) { // a fixed groove: its own figure first, phrase by phrase (most even phrase first), then the fills
    const m = P.motif, L = m.length, groups = n / L, first = [];
    nested(groups).forEach(g => { for (let off = 0; off < L; off++) if (m[off]) first.push(g * L + off) });
    pick = first.concat(order.filter(i => !first.includes(i))).slice(0, k);
  } else pick = order.slice(0, k).map(i => (i + (P.rot || 0)) % n);
  const hits = Array.from({length: n}, (_, i) => pick.includes(i) ? 1 : 0), soft = own && level >= 8 ? Array.from({length: n}, (_, i) => pick.indexOf(i) >= n - 2 ? 1 : 0) : null;
  const lanes = [soft ? {n, hits, soft} : {n, hits}];   // (Build 72) no octave leaps: the lift on steps 2, 8 and 14 jumped an octave and back at fixed places (RANGE sets the octaves)
  /* (Build 75, Zac 12-24: "any kind of change in any kind of menu should be modular") THE POLYMETER CARRIES THE GROOVE: the shorter cycle is laid out with the groove's own
     figure — DOTTED's long-short, GALLOP's gallop, BROKEN's break, SYNCOPATE's push — so it is that figure that slides against the bar. It used to be laid out evenly
     whatever the groove: under POLYMETER every groove of sixteenths sounded the same. STRAIGHT and SWING lie as before */
  if (poly) { const m = Math.max(3, Math.round(n * POLY_FRAC[poly])), km = Math.max(2, Math.min(m - 1, Math.round(k * m / n))), ev = nested(m);
    let ord = ev; if (P.motif) { const mo = P.motif, Lm = mo.length, first = []; nested(Math.ceil(m / Lm)).forEach(g => { for (let off = 0; off < Lm; off++) if (mo[off] && g * Lm + off < m) first.push(g * Lm + off) }); ord = first.concat(ev.filter(i => !first.includes(i))) }   // its figure first, phrase by phrase, as on the full bar
    else if (P.rot) ord = ev.map(i => (i + P.rot) % m);
    const ph = ord.slice(0, km); lanes[0] = {n: m, hits: Array.from({length: m}, (_, i) => ph.includes(i) ? 1 : 0), poly: true} }
  if (level >= 7) { let n1 = P.odd ? 7 : (n === 12 ? 16 : 12); if (n1 === lanes[0].n) n1 += 4; lanes.push({n: n1, hits: euclid(4, n1, 0), lane: 1}) }   // (never the same length as the main lane: two cycles that drift) · (Build 72) only at the top two levels (it came in at 4, on every beat)
  if (level >= 8) lanes.push({n: 5, hits: euclid(2, 5, 1), lane: 2});
  return {grid: n, swing: P.swing, lanes};
}

/* ── the note picker: stateful across steps ── */
function Picker() { this.i = 0; this.walk = 0; this.seed = 1234567 }
Picker.prototype.rand = function () { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647 };
/* pool = the playable notes (chord spread over the range), ordered low→high, plus drawOrder for AS DRAWN. */
Picker.prototype.next = function (dirId, pool, drawOrder) {
  const n = pool.length; if (!n) return [];
  if (dirId === 'chord') return pool.slice();
  if (dirId === 'random') return [pool[Math.floor(this.rand() * n)]];
  if (dirId === 'shuffle') { if (!this.bag || !this.bag.length || this.bagN !== n) { this.bagN = n; this.bag = [...Array(n).keys()];
      for (let k = n - 1; k > 0; k--) { const j = Math.floor(this.rand() * (k + 1)); [this.bag[k], this.bag[j]] = [this.bag[j], this.bag[k]] } }
    return [pool[this.bag.pop()]] }
  if (dirId === 'once') { const key = pool.join(','); if (this.onceKey !== key) { this.onceKey = key; this.onceN = n; this.onceP = Array.from({length: 8}, () => Math.floor(this.rand() * n)) }
    return [pool[this.onceP[this.i++ % 8] % n]] }
  /* one step up or down each time; at the top or bottom note it turns round (it used to stand still there and repeat the note) */
  if (dirId === 'walk') { if (n === 1) return [pool[0]]; let w = Math.min(n - 1, this.walk) + (this.rand() < .5 ? -1 : 1); if (w < 0) w = 1; if (w > n - 1) w = n - 2; this.walk = w; return [pool[w]] }
  if (dirId === 'order') { const c = drawOrder.length ? drawOrder : pool; return [c[this.i++ % c.length]] }
  const c = CYCLES[dirId + n] || (CYCLES[dirId + n] = cycle(dirId, n)); return [pool[c[this.i++ % c.length]]];
};
// worked out once per direction and chord size: the clock asks on every step
const CYCLES = {};

/* The chord spread over 1–3 octaves, low → high, deduplicated. */
function spread(notes, octaves, shift) {
  const out = [];
  for (let o = 0; o < octaves; o++) notes.forEach(n => out.push(n + 12 * o + (shift || 0)));
  return [...new Set(out)].sort((a,b)=>a-b);
}

/* (Build 67 audit) WHAT A METER SETTING REALLY PLAYS, as a time signature. The figure is a share of the bar's steps (POLY_FRAC, rounded), so its true length follows
   the groove and the RATE: 3/4 · 5/8 · 7/8 on the six sixteenth grooves at NORMAL (3/2 · 5/4 · 7/4 at HALF, 3/8 · 5/16 · 7/16 at DOUBLE); on ODD METER 11/16 · 9/16 · 3/4;
   on TRIPLET 3/4, and where no signature fits (8 or 11 triplet steps) the figure's steps over the bar's. The box used to read 3/4 · 5/8 · 7/8 everywhere. */
function meterName(patternIndex, poly, rate) { if (!poly) return 'OFF'; const P = PATTERNS[patternIndex] || PATTERNS[0], n = lanesFor(PATTERNS.indexOf(P), 1, poly).lanes[0].n, mul = (RATES[rate == null ? 1 : rate] || RATES[1]).mul, g = (a, b) => b ? g(b, a % b) : a;
  let num = n * mul * 2, den = P.grid === 12 ? 24 : 32; const d = g(num, den); num /= d; den /= d;   // the figure in whole notes: a step is a sixteenth (a triplet eighth on TRIPLET), twice as long at HALF, half at DOUBLE
  return (den & (den - 1)) === 0 ? num + '/' + den : n + '/' + Math.round(P.grid / mul) }

A.arp = { euclid, DIRECTIONS, DIR_ALIAS, OLD_DIR_IDS, dirIndex, cycle, PATTERNS, LEVEL_NAMES, lanesFor, Picker, spread, accent, RATES, GATES, SWINGS, meterName, restOrder };
})(typeof window !== 'undefined' ? (window.ARP = window.ARP || {}) : (globalThis.ARP = globalThis.ARP || {}));
