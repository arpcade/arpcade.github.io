// Evaluate expressions in an already-running page over CDP (e.g. the Nova app via adb forward). Usage: node remote.mjs <port> "<expr>" ...
const [,, port, ...exprs] = process.argv;
const tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
const ws = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const pend = new Map(); ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id) } };
const cmd = (method, params) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({id: i, method, params})) });
for (const ex of exprs) { const r = await cmd('Runtime.evaluate', {expression: ex, returnByValue: true, awaitPromise: true}); console.log(JSON.stringify(r.result?.result?.value ?? r.result?.exceptionDetails?.exception?.description ?? r)) }
process.exit(0);
