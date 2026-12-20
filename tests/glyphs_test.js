// Every string the game can draw must exist in the game's own lettering (a missing glyph draws as "?").
const fs = require('fs'); globalThis.window = {};
for (const f of ['theory', 'arp', 'gfx', 'lab']) require('../js/' + f + '.js');
const A = window.ARP, T = A.theory, R = A.arp, rd = f => fs.readFileSync(__dirname + '/../' + f, 'utf8');
const keys = new Set(Object.keys(A.gfx.GLYPH));   // (Build 67 audit) the lettering itself, not a pattern over its source (the pattern missed the apostrophe)
const strs = [], count = {}, add = (s, what) => { strs.push(String(s)); count[what] = (count[what] || 0) + 1 };
const code = (rd('js/main.js') + rd('js/audio.js') + rd('js/scenes.js') + rd('js/arp.js'))
  .replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"])\/\/.*$/gm, '$1');   // comments out, so apostrophes there can't pair quotes wrongly
for (const m of code.matchAll(/(?:text\(|toast\(|name:\s*|short:\s*|k:\s*)'([^']{1,60})'/g)) add(m[1], 'code');
for (const m of code.matchAll(/'((?:[^'\\\n]|\\.)*)'/g)) if (/[A-Z]/.test(m[1]) && !/[a-z]/.test(m[1])) add(m[1], 'code');   // every all-caps string literal is screen copy
for (const m of code.matchAll(/toast\(([^;]{1,200})\)/g)) for (const q of m[1].matchAll(/'([^']*)'/g)) add(q[1], 'code');
/* (Build 67 audit) what the list above never read: names written in double quotes (the 99 TESTs, their technique tags), the 99 LAB sounds, every
   progression with its numerals, every chord and note name in every key, and the website's own words, which wear the same letters (js/retro.js) */
for (const m of code.matchAll(/\bname:\s*"([^"\\\n]{1,60})"(?:,\s*tech:\s*"([^"\\\n]{1,60})")?/g)) { add(m[1], 'names in double quotes'); if (m[2]) add(m[2], 'technique tags') }
for (const m of code.matchAll(/\btech:\s*'([^'\\\n]{1,60})'/g)) add(m[1], 'technique tags');
for (const m of code.matchAll(/"((?:[^"\\\n]|\\.)*)"/g)) if (/[A-Z]/.test(m[1]) && !/[a-z]/.test(m[1]) && m[1].length <= 60) add(m[1], 'code');
(A.LAB || []).forEach(p => add(p.name, 'LAB sounds'));
T.QUALITIES.forEach(q => { add(T.NOTE[11] + q.sym, 'chords'); add(q.name.toUpperCase(), 'chords') }); R.DIRECTIONS.forEach(d => add(d.name, 'code')); R.PATTERNS.forEach(d => add(d.name, 'code')); R.LEVEL_NAMES.forEach(n => add(n, 'code'));
(T.FAMILIES || []).forEach(f => add(String(f.name).toUpperCase(), 'chords'));
for (let r = 0; r < 12; r++) { add(T.fullName(36 + r), 'notes'); add(T.fullName(84), 'notes'); T.QUALITIES.forEach(q => { add(T.rootName(r, q) + q.sym, 'chords'); add(T.spell(r, q).join(' '), 'notes') }); for (const m of [0, 1]) add(T.keyName(r, m).toUpperCase(), 'keys') }
for (const p of T.PROGRESSIONS) { add(p.name, 'progressions'); add(p.roman, 'numerals'); for (let k = 0; k < 12; k++) for (const c of T.buildProgression(k, p)) { const cx = {key: k, mode: p.mode}; add(T.nameChord(c, cx).name, 'chords'); add(T.nameChord(c).name, 'chords'); add(T.romanOf(c, k, p.mode), 'numerals'); add(T.spellNotes(c, cx).join(' '), 'notes') } }
{ const map = eval('(' + rd('js/retro.js').match(/const MAP = (\{[^}]*\})/)[1] + ')'), ent = {amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ', middot: '·', rsaquo: '›', mdash: '—', ndash: '–', hellip: '…', times: '×', larr: '←', rarr: '→', uarr: '↑', darr: '↓'};
  const body = rd('index.html').replace(/^[\s\S]*<body[^>]*>/i, '').replace(/<(script|style|noscript)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&([a-z]+);/gi, (m, n) => ent[n] !== undefined ? ent[n] : m);
  for (const w of body.toUpperCase().replace(/./gu, c => map[c] !== undefined ? map[c] : c).split(/\s+/).filter(Boolean)) add(w, 'website words') }
let bad = 0; const seen = new Set(); for (const s of strs) for (const ch of s) if (!keys.has(ch) && !seen.has(ch + s)) { seen.add(ch + s); bad++; console.log('MISSING', JSON.stringify(ch), 'in', JSON.stringify(s)) }
for (const [what, least] of [['names in double quotes', 99], ['technique tags', 99], ['LAB sounds', 99], ['progressions', 20], ['numerals', 20], ['website words', 100]]) if (!(count[what] >= least)) { bad++; console.log('MISSING the test found', count[what] || 0, what, '(at least', least, 'expected): it is no longer reading them') }
console.log('strings checked', strs.length, bad ? 'FAIL' : 'all glyphs present'); if (bad) process.exitCode = 1;
