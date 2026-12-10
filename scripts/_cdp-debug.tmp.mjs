const BASE = "http://localhost:3000";
const DIR = "C:/Users/LENOVO/AppData/Local/Temp/opencode/snapproof-dataset";
const res = await fetch(
  `http://127.0.0.1:9222/json/new?${encodeURIComponent(BASE + "/verify")}`,
  { method: "PUT" }
);
const target = await res.json();
const ws = new WebSocket(target.webSocketDebuggerUrl);
const pending = new Map();
let id = 0;
ws.addEventListener("message", (event) => {
  const msg = JSON.parse(event.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(JSON.stringify(msg.error)));
    else resolve(msg.result);
  }
});
await new Promise((r) => ws.addEventListener("open", r));
function send(method, params = {}) {
  const rid = ++id;
  return new Promise((resolve, reject) => {
    pending.set(rid, { resolve, reject });
    ws.send(JSON.stringify({ id: rid, method, params }));
  });
}
async function evaluate(expression) {
  const r = await send("Runtime.evaluate", {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });
  if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails));
  return r.result.value;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await send("Page.enable");
await send("DOM.enable");
await send("Page.navigate", { url: BASE + "/verify" });
for (let i = 0; i < 100; i++) {
  try {
    if (await evaluate("document.readyState === 'complete' && !!document.querySelector('input[type=file]')")) break;
  } catch {}
  await sleep(200);
}
console.log("input before", await evaluate("(() => { const i = document.querySelector('input[type=file]'); return i ? {files: i.files.length, accept: i.accept, outer: i.outerHTML.slice(0,200)} : null })()"));
const { root } = await send("DOM.getDocument", { depth: -1 });
const { nodeId } = await send("DOM.querySelector", { nodeId: root.nodeId, selector: "input[type=file]" });
console.log("nodeId", nodeId);
await send("DOM.setFileInputFiles", { nodeId, files: [DIR + "/01-original.png"] });
await sleep(4000);
console.log("input after", await evaluate("(() => { const i = document.querySelector('input[type=file]'); return i ? {files: i.files.length, name: i.files[0] && i.files[0].name} : null })()"));
console.log("text tail", await evaluate("document.body.innerText.slice(-1200)"));
ws.close();
