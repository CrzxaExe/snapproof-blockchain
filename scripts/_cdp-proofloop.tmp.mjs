const BASE = "http://localhost:3000";
const ORIGINAL = "0x7ca7f781975f9b33e408ac198a97ea09058d377f7facbc561c61fb6c175ea45f";
const url = `${BASE}/proof/${ORIGINAL}`;
const res = await fetch(`http://127.0.0.1:9222/json/new?${encodeURIComponent(url)}`, { method: "PUT" });
const target = await res.json();
console.log("target", target.id, target.url);
const ws = new WebSocket(target.webSocketDebuggerUrl);
const pending = new Map();
let id = 0;
ws.addEventListener("message", (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.reject(new Error(JSON.stringify(m.error))) : p.resolve(m.result); }
});
await new Promise((r) => ws.addEventListener("open", r));
const send = (method, params = {}) => new Promise((resolve, reject) => { const rid = ++id; pending.set(rid, { resolve, reject }); ws.send(JSON.stringify({ id: rid, method, params })); });
const evaluate = async (expression) => { const r = await send("Runtime.evaluate", { expression, returnByValue: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails)); return r.result.value; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await send("Page.enable");
await send("Runtime.enable");
for (let i = 0; i < 20; i++) {
  await sleep(1000);
  try {
    const v = await evaluate("({href: location.href, ready: document.readyState, len: document.body ? document.body.innerText.length : -1, tail: document.body ? document.body.innerText.slice(-200) : ''})");
    console.log(i, JSON.stringify(v));
    if (v.tail.includes("Bank Nusantara")) break;
  } catch (error) {
    console.log(i, "ERR", String(error).slice(0, 200));
  }
}
ws.close();
