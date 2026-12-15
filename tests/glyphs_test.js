// Every string the game can draw must exist in the pixel font (a missing glyph draws as "?").
const fs = require('fs'); globalThis.window = {};
for (const f of ['theory', 'arp', 'gfx']) require('../js/' + f + '.js');
const A = window.ARP, T = A.theory, R = A.arp;
const keys = new Set([...fs.readFileSync(__dirname + '/../js/gfx.js', 'utf8').matchAll(/'(.)':'[01,]+'/g)].map(m => m[1]));
const strs = [];
const code = (fs.readFileSync(__dirname + '/../js/main.js', 'utf8') + fs.readFileSync(__dirname + '/../js/audio.js', 'utf8') + fs.readFileSync(__dirname + '/../js/scenes.js', 'utf8') + fs.readFileSync(__dirname + '/../js/arp.js', 'utf8'))
  .replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"])\/\/.*$/gm, '$1');   // comments out, so apostrophes there can't pair quotes wrongly
for (const m of code.matchAll(/(?:text\(|toast\(|name:\s*|short:\s*|k:\s*)'([^']{1,60})'/g)) strs.push(m[1]);
for (const m of code.matchAll(/'((?:[^'\\\n]|\\.)*)'/g)) if (/[A-Z]/.test(m[1]) && !/[a-z]/.test(m[1])) strs.push(m[1]);   // every all-caps string literal is screen copy
for (const m of code.matchAll(/toast\(([^;]{1,200})\)/g)) for (const q of m[1].matchAll(/'([^']*)'/g)) strs.push(q[1]);
T.QUALITIES.forEach(q => strs.push(T.NOTE[11] + q.sym, q.name.toUpperCase())); R.DIRECTIONS.forEach(d => strs.push(d.name)); R.PATTERNS.forEach(d => strs.push(d.name)); R.LEVEL_NAMES.forEach(n => strs.push(n));
for (let r = 0; r < 12; r++) strs.push(T.fullName(36 + r) , T.fullName(84));
let bad = 0; for (const s of strs) for (const ch of s) if (!keys.has(ch)) { bad++; console.log('MISSING', JSON.stringify(ch), 'in', JSON.stringify(s)) }
console.log('strings checked', strs.length, bad ? 'FAIL' : 'all glyphs present');
