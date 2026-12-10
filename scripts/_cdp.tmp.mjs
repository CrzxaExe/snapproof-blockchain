import { writeFile } from "node:fs/promises";

const BASE = "http://localhost:3000";
const DIR = "C:/Users/LENOVO/AppData/Local/Temp/opencode/snapproof-dataset";
const ORIGINAL =
  "0x7ca7f781975f9b33e408ac198a97ea09058d377f7facbc561c61fb6c175ea45f";

const NOTES = {
  verified:
    "SHA-256 file sama persis dengan hash yang tercatat di smart contract.",
  modified:
    "Hash file berbeda, tetapi dHash menunjukkan kemiripan visual dengan proof yang terdaftar.",
  modifiedLink:
    "File berbeda dari proof link, tetapi cukup mirip secara visual. Kemungkinan file telah diedit atau dikompresi ulang.",
  unregistered:
    "Tidak ada proof yang cocok. File mungkin belum pernah didaftarkan, atau berbeda cukup jauh dari semua proof yang ada.",
  suspicious:
    "File ini memang terdaftar, tetapi bukan proof yang sedang diperiksa. Jangan gunakan file ini sebagai bukti untuk proof link tersebut.",
  suspiciousLink:
    "File tidak cocok dengan hash proof link, dan tidak cukup mirip secara visual untuk dianggap versi edit dari proof tersebut.",
};

async function createTarget(url) {
  const res = await fetch(
    `http://127.0.0.1:9222/json/new?${encodeURIComponent(url)}`,
    { method: "PUT" }
  );
  return res.json();
}

class Cdp {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener("open", () => resolve());
      this.ws.addEventListener("error", (e) => reject(e));
    });
    this.ws.addEventListener("message", (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(JSON.stringify(msg.error)));
        else resolve(msg.result);
      }
    });
  }
  async send(method, params = {}) {
    await this.ready;
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  close() {
    this.ws.close();
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const target = await createTarget(`${BASE}/verify`);
const cdp = new Cdp(target.webSocketDebuggerUrl);
await cdp.send("Page.enable");
await cdp.send("Runtime.enable");
await cdp.send("DOM.enable");

async function evaluate(expression) {
  const result = await cdp.send("Runtime.evaluate", {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });
  if (result.exceptionDetails) {
    throw new Error(JSON.stringify(result.exceptionDetails));
  }
  return result.result.value;
}

async function waitFor(expression, timeoutMs = 30000, intervalMs = 100) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const value = await evaluate(expression);
      if (value) return value;
    } catch {
      // ignore during navigation
    }
    await sleep(intervalMs);
  }
  throw new Error(`Timeout menunggu: ${expression}`);
}

async function navigate(url) {
  await cdp.send("Page.navigate", { url });
  await waitFor("document.readyState === 'complete'");
  await waitFor("!!document.querySelector('input[type=file]')");
  await sleep(150);
}

async function setFile(filePath) {
  const { root } = await cdp.send("DOM.getDocument", { depth: -1 });
  const { nodeId } = await cdp.send("DOM.querySelector", {
    nodeId: root.nodeId,
    selector: "input[type=file]",
  });
  if (!nodeId) throw new Error("input file tidak ditemukan");
  await cdp.send("DOM.setFileInputFiles", { nodeId, files: [filePath] });
}

async function measureCase(name, file, expectedNote, url = `${BASE}/verify`) {
  await navigate(url);
  const note = expectedNote;
  await evaluate(`
    window.__t0 = performance.now();
    window.__resultAt = null;
    window.__note = ${JSON.stringify(note)};
    if (window.__obs) window.__obs.disconnect();
    window.__obs = new MutationObserver(() => {
      if (window.__resultAt === null && document.body && document.body.innerText.includes(window.__note)) {
        window.__resultAt = performance.now();
      }
    });
    window.__obs.observe(document.body, { subtree: true, childList: true, characterData: true });
    1;
  `);
  const t0 = Date.now();
  await setFile(`${DIR}/${file}`);
  try {
    await waitFor("typeof window.__resultAt === 'number' && window.__resultAt !== null", 20000, 20);
  } catch (error) {
    const text = await evaluate("document.body.innerText.slice(-1500)");
    console.log("GAGAL", name, JSON.stringify(text));
    throw error;
  }
  const pageMs = await evaluate("window.__resultAt - window.__t0");
  const wallMs = Date.now() - t0;
  const details = await evaluate(`(() => {
    const t = document.body.innerText;
    const order = [
      ["verified", ${JSON.stringify(NOTES.verified)}],
      ["modified", ${JSON.stringify(NOTES.modified)}],
      ["modified", ${JSON.stringify(NOTES.modifiedLink)}],
      ["unregistered", ${JSON.stringify(NOTES.unregistered)}],
      ["suspicious", ${JSON.stringify(NOTES.suspicious)}],
      ["suspicious", ${JSON.stringify(NOTES.suspiciousLink)}],
    ];
    let status = "unknown";
    for (const [s, n] of order) if (t.includes(n)) { status = s; break; }
    const sha = t.match(/SHA-256 file\\s*\\n\\s*(0x[0-9a-f]{64})/i);
    const dh = t.match(/dHash file\\s*\\n\\s*(0x[0-9a-f]{16})/i);
    const dist = t.match(/Jarak Hamming (\\d+) dari 64 bit/);
    const sim = t.match(/Kemiripan visual \\(dHash\\)\\s*\\n?\\s*(\\d+)%/);
    const dims = t.match(/(\\d+)Ã—(\\d+)/);
    return {
      status,
      sha256: sha ? sha[1] : null,
      dHash: dh ? dh[1] : null,
      distance: dist ? Number(dist[1]) : null,
      similarity: sim ? Number(sim[1]) : null,
      dims: dims ? dims[1] + "x" + dims[2] : null,
    };
  })()`);
  const row = { name, pageMs: Number(pageMs.toFixed(1)), wallMs, ...details };
  console.log(JSON.stringify(row));
  return row;
}

async function openProofPage() {
  const url = `${BASE}/proof/${ORIGINAL}`;
  const start = Date.now();
  const proofTarget = await createTarget(url);
  const proofCdp = new Cdp(proofTarget.webSocketDebuggerUrl);
  await proofCdp.send("Page.enable");
  await proofCdp.send("Runtime.enable");
  let visible = false;
  let navDuration = null;
  let polls = 0;
  const deadline = Date.now() + 120000;
  while (Date.now() < deadline) {
    try {
      const state = await proofCdp.send("Runtime.evaluate", {
        expression: `({
          text: document.body ? document.body.innerText : "",
          nav: performance.getEntriesByType('navigation')[0]?.duration ?? null,
        })`,
        returnByValue: true,
      });
      const value = state.result.value;
      polls += 1;
      if (value.text.includes("Bukti transfer Bank Nusantara")) {
        visible = true;
        navDuration = value.nav;
        break;
      }
    } catch (error) {
      if (polls === 0) console.log("proof-poll error", String(error).slice(0, 200));
    }
    await sleep(400);
  }
  const wall = Date.now() - start;
  proofCdp.close();
  await fetch(`http://127.0.0.1:9222/json/close/${proofTarget.id}`);
  if (!visible) throw new Error("Proof page tidak tampil");
  return { wall, navDuration };
}

async function measureProofLoad(iterations = 3) {
  const times = [];
  for (let i = 0; i < iterations; i++) {
    const start = Date.now();
    const result = await openProofPage();
    times.push({ wall: Date.now() - start, ...result });
    console.log(
      JSON.stringify({
        proofLoad: i,
        wallMs: Date.now() - start,
        navDurationMs: Math.round((result.navDuration ?? 0) * 10) / 10,
      })
    );
    await sleep(300);
  }
  return times;
}

// Warm up the proof page so Next.js dev compilation is not counted.
await openProofPage();
await sleep(300);
const proofLoad = await measureProofLoad(3);

await navigate(`${BASE}/verify`);

const cases = [];
cases.push(
  await measureCase("original", "01-original.png", NOTES.verified)
);
cases.push(
  await measureCase("edit-nominal", "02-edit-nominal.png", NOTES.modified)
);
cases.push(
  await measureCase("edit-small", "03-edit-small.png", NOTES.modified)
);
cases.push(
  await measureCase("reencode-jpeg", "04-reencode-jpeg.jpg", NOTES.modified)
);
cases.push(
  await measureCase("reencode-webp", "05-reencode-webp.webp", NOTES.modified)
);
cases.push(
  await measureCase("resize-75", "06-resize-75.png", NOTES.modified)
);
cases.push(
  await measureCase("brightness", "07-brightness.png", NOTES.modified)
);
cases.push(
  await measureCase("crop-2", "08-crop-2.png", NOTES.modified)
);
cases.push(
  await measureCase("png-recompress", "09-png-recompress.png", NOTES.modified)
);
cases.push(
  await measureCase("metadata", "09b-metadata.png", NOTES.modified)
);
cases.push(
  await measureCase("unrelated", "10-unrelated.png", NOTES.unregistered)
);
cases.push(
  await measureCase("abstract", "11-abstract.png", NOTES.unregistered)
);
cases.push(
  await measureCase("solid", "12-solid.png", NOTES.unregistered)
);
cases.push(
  await measureCase(
    "proof-link-edit",
    "03-edit-small.png",
    NOTES.modifiedLink,
    `${BASE}/verify?proof=${ORIGINAL}`
  )
);
cases.push(
  await measureCase(
    "proof-link-suspicious",
    "10-unrelated.png",
    NOTES.suspiciousLink,
    `${BASE}/verify?proof=${ORIGINAL}`
  )
);
cases.push(
  await measureCase(
    "proof-link-original",
    "01-original.png",
    NOTES.verified,
    `${BASE}/verify?proof=${ORIGINAL}`
  )
);

await writeFile(
  "C:/Users/LENOVO/AppData/Local/Temp/opencode/browser-timing.json",
  JSON.stringify({ cases, proofLoad }, null, 2)
);
cdp.close();

