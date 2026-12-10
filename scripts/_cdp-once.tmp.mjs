const BASE = "http://localhost:3000";
const ORIGINAL = "0x7ca7f781975f9b33e408ac198a97ea09058d377f7facbc561c61fb6c175ea45f";
const url = `${BASE}/proof/${ORIGINAL}`;
const res = await fetch(`http://127.0.0.1:9222/json/new?${encodeURIComponent(url)}`, { method: "PUT" });
const target = await res.json();
const ws = new WebSocket(target.webSocketDebuggerUrl);
const pending = new Map();
let id = 0;
ws.addEventListener("message", (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.reject(new Error(JSON.stringify(m.error))) : p.resolve(m.result); }
});
await new Promise((r) => ws.addEventListener("open", r));
const send = (method, params = {}) => new Promise((resolve, reject) => { const rid = ++id; pending.set(rid, { resolve, reject }); ws.send(JSON.stringify({ id: rid, method, params })); });
const evaluate = async (expression) => { const r = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails)); return r.result.value; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await send("Runtime.enable");
await sleep(5000);
console.log("TEXT>>>");
console.log(await evaluate("document.body.innerText"));
const raw = await evaluate(`fetch('http://127.0.0.1:8545', {method:'POST', headers:{'content-type':'application/json'}, body: JSON.stringify({jsonrpc:'2.0',id:1,method:'eth_call',params:[{to:'0x5FbDB2315678afecb367f032d93F642f64180aa3',data:'0x7ca7f781975f9b33e408ac198a97ea09058d377f7facbc561c61fb6c175ea45f'},'latest']})}).then(r=>r.text())`);
console.log("RAW>>>", raw);
ws.close();
