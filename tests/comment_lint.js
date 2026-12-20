// Finds a `//` comment that has swallowed code: the comment text ends like a statement (a call or assignment followed by ; or }).
// This exact slip shipped once (2.24.2: the world drawn off-centre) and was caught three more times — publish.sh now refuses it.
const fs = require('fs'), path = require('path'), bad = [];
for (const f of fs.readdirSync(path.join(__dirname, '..', 'js')).filter(f => f.endsWith('.js') && f !== 'sfx.js')) {
  fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8').split('\n').forEach((ln, i) => {
    let q = null, at = -1; for (let k = 0; k < ln.length - 1; k++) { const c = ln[k]; if (q) { if (c === '\\') k++; else if (c === q) q = null; continue } if (c === '"' || c === "'" || c === '`') { q = c; continue } if (c === '/' && ln[k + 1] === '/' && ln[k - 1] !== ':') { at = k; break } }
    if (at < 0) return; const tail = ln.slice(at + 2);
    // (2.34) also a swallowed ASSIGNMENT: `this.x = …;` or `name = …;` inside the comment's text (an engine's filter went missing this way)
    if (/(^|[\s;])(this\.)?[a-zA-Z_$][\w$]*(\.[\w$]+)*\s*=\s*[^=\s][^;]*;/.test(tail.replace(/'[^']*'|"[^"]*"/g, '')) && /;\s*$|;\s*\/\//.test(tail)) { bad.push(f + ':' + (i + 1) + '  ' + tail.trim().slice(0, 90)); return }
    // (Build 65) also a swallowed PROPERTY: `name: value,` at the comment's end (the intro's orange went missing this way, 12-18)
    if (/(^|[\s,{])[a-zA-Z_$][\w$]*\s*:\s*('[^']*'|"[^"]*"|-?[\d.]+|true|false|null|[A-Z_$][\w$.]*)\s*,\s*$/.test(tail)) { bad.push(f + ':' + (i + 1) + '  ' + tail.trim().slice(0, 110)); return }
    if (/[\w$\])]\s*\([^)]*\)\s*;\s*\S[^]*[;}]\s*$/.test(tail) && /\b(const|let|if|else|for|return|[a-z]\w*\.[a-zA-Z]\w*\()/.test(tail.replace(/'[^']*'|"[^"]*"/g, ''))) bad.push(f + ':' + (i + 1) + '  ' + tail.trim().slice(0, 110));
  });
}
console.log(bad.length ? 'SWALLOWED CODE?\n' + bad.join('\n') : 'comments ok'); if (bad.length) process.exitCode = 1;   // (Build 67 audit) the exit code says what the line says
