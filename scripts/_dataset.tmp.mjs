import sharp from "sharp";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const outDir = "C:\\Users\\LENOVO\\AppData\\Local\\Temp\\opencode\\snapproof-dataset";
await mkdir(outDir, { recursive: true });

const W = 1440;
const H = 900;

function baseSvg(amount = "Rp 1.250.000", note = "Transfer berhasil") {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="${W}" height="${H}" fill="#f4f1e9"/>
  <rect x="0" y="0" width="${W}" height="120" fill="#1d1b17"/>
  <text x="72" y="74" font-family="Arial, sans-serif" font-size="38" fill="#f4f1e9">Bank Nusantara</text>
  <text x="72" y="160" font-family="Arial, sans-serif" font-size="26" fill="#5b564c">Ringkasan transaksi</text>
  <rect x="72" y="200" width="620" height="520" fill="#fbf9f3" stroke="#d8d2c4" stroke-width="2"/>
  <text x="112" y="260" font-family="Arial, sans-serif" font-size="26" fill="#5b564c">Nominal transfer</text>
  <text x="112" y="330" font-family="Arial, sans-serif" font-size="54" fill="#1d1b17">${amount}</text>
  <text x="112" y="400" font-family="Arial, sans-serif" font-size="22" fill="#5b564c">${note}</text>
  <line x1="112" y1="440" x2="652" y2="440" stroke="#d8d2c4" stroke-width="2"/>
  <text x="112" y="490" font-family="Arial, sans-serif" font-size="22" fill="#5b564c">Penerima</text>
  <text x="370" y="490" font-family="Arial, sans-serif" font-size="22" fill="#1d1b17">Toko Maju Jaya</text>
  <text x="112" y="540" font-family="Arial, sans-serif" font-size="22" fill="#5b564c">Rekening</text>
  <text x="370" y="540" font-family="Arial, sans-serif" font-size="22" fill="#1d1b17">123-456-7890</text>
  <text x="112" y="590" font-family="Arial, sans-serif" font-size="22" fill="#5b564c">Waktu</text>
  <text x="370" y="590" font-family="Arial, sans-serif" font-size="22" fill="#1d1b17">08 Des 2026, 14.32 WIB</text>
  <text x="112" y="640" font-family="Arial, sans-serif" font-size="22" fill="#5b564c">Referensi</text>
  <text x="370" y="640" font-family="Arial, sans-serif" font-size="22" fill="#1d1b17">TRX-20261208-004271</text>
  <rect x="740" y="200" width="628" height="250" fill="#e8efe9" stroke="#9bb3a4" stroke-width="2"/>
  <text x="780" y="260" font-family="Arial, sans-serif" font-size="28" fill="#2f5d46">Status transaksi</text>
  <text x="780" y="320" font-family="Arial, sans-serif" font-size="46" fill="#2f5d46">Berhasil</text>
  <text x="780" y="370" font-family="Arial, sans-serif" font-size="20" fill="#3f5f4d">Dana telah diterima oleh penerima.</text>
  <rect x="740" y="490" width="628" height="230" fill="#fbf9f3" stroke="#d8d2c4" stroke-width="2"/>
  <text x="780" y="545" font-family="Arial, sans-serif" font-size="24" fill="#5b564c">Catatan</text>
  <text x="780" y="595" font-family="Arial, sans-serif" font-size="20" fill="#1d1b17">Simpan bukti ini untuk keperluan</text>
  <text x="780" y="630" font-family="Arial, sans-serif" font-size="20" fill="#1d1b17">verifikasi atau klaim.</text>
  <text x="72" y="820" font-family="Arial, sans-serif" font-size="18" fill="#8a8375">Dokumen contoh untuk pengujian SnapProof. Bukan transaksi nyata.</text>
  </svg>`;
}

function unrelatedSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="${W}" height="${H}" fill="#e9eef5"/>
  <rect x="0" y="0" width="${W}" height="170" fill="#1f3a5f"/>
  <text x="80" y="105" font-family="Georgia, serif" font-size="48" fill="#ffffff">Laporan Cuaca Mingguan</text>
  <circle cx="1080" cy="120" r="70" fill="#f2b544"/>
  <rect x="80" y="240" width="390" height="240" fill="#ffffff" stroke="#b9c6d8" stroke-width="2"/>
  <text x="120" y="305" font-family="Arial, sans-serif" font-size="30" fill="#1f3a5f">Senin</text>
  <text x="120" y="370" font-family="Arial, sans-serif" font-size="58" fill="#1f3a5f">28Â°C</text>
  <text x="120" y="425" font-family="Arial, sans-serif" font-size="22" fill="#5a6b80">Cerah berawan</text>
  <rect x="520" y="240" width="390" height="240" fill="#ffffff" stroke="#b9c6d8" stroke-width="2"/>
  <text x="560" y="305" font-family="Arial, sans-serif" font-size="30" fill="#1f3a5f">Selasa</text>
  <text x="560" y="370" font-family="Arial, sans-serif" font-size="58" fill="#1f3a5f">31Â°C</text>
  <text x="560" y="425" font-family="Arial, sans-serif" font-size="22" fill="#5a6b80">Hujan ringan</text>
  <rect x="960" y="240" width="390" height="240" fill="#ffffff" stroke="#b9c6d8" stroke-width="2"/>
  <text x="1000" y="305" font-family="Arial, sans-serif" font-size="30" fill="#1f3a5f">Rabu</text>
  <text x="1000" y="370" font-family="Arial, sans-serif" font-size="58" fill="#1f3a5f">27Â°C</text>
  <text x="1000" y="425" font-family="Arial, sans-serif" font-size="22" fill="#5a6b80">Berawan</text>
  <rect x="80" y="540" width="1270" height="220" fill="#ffffff" stroke="#b9c6d8" stroke-width="2"/>
  <text x="120" y="600" font-family="Arial, sans-serif" font-size="28" fill="#1f3a5f">Ringkasan</text>
  <text x="120" y="655" font-family="Arial, sans-serif" font-size="21" fill="#5a6b80">Suhu rata-rata minggu ini 28,7Â°C dengan curah hujan rendah.</text>
  <text x="120" y="695" font-family="Arial, sans-serif" font-size="21" fill="#5a6b80">Angin bertiup dari arah tenggara dengan kecepatan 12 km/jam.</text>
  </svg>`;
}

function abstractSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#14213d"/><stop offset="1" stop-color="#fca311"/>
  </linearGradient></defs>
  <rect width="${W}" height="${H}" fill="url(#g)"/>
  <circle cx="300" cy="300" r="180" fill="#ffffff" opacity="0.18"/>
  <circle cx="1100" cy="620" r="260" fill="#000000" opacity="0.16"/>
  <path d="M0 700 Q 360 520 720 700 T 1440 700 L1440 900 L0 900 Z" fill="#e5e5e5" opacity="0.25"/>
  </svg>`;
}

function dHashFromRaw(data, width = 9, height = 8) {
  let hash = 0n;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width - 1; x++) {
      const left = (y * width + x) * 4;
      const right = left + 4;
      const lg = 0.299 * data[left] + 0.587 * data[left + 1] + 0.114 * data[left + 2];
      const rg = 0.299 * data[right] + 0.587 * data[right + 1] + 0.114 * data[right + 2];
      hash = (hash << 1n) | (lg > rg ? 1n : 0n);
    }
  }
  return hash;
}

async function dHash(file) {
  const { data } = await sharp(file)
    .resize(9, 8, { fit: "fill", kernel: "lanczos3" })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return dHashFromRaw(data);
}

function hamming(a, b) {
  let v = a ^ b;
  let d = 0;
  while (v > 0n) {
    d += Number(v & 1n);
    v >>= 1n;
  }
  return d;
}

function hex64(v) {
  return `0x${v.toString(16).padStart(16, "0")}`;
}

async function save(name, buffer) {
  const file = path.join(outDir, name);
  await writeFile(file, buffer);
  return file;
}

const base = await sharp(Buffer.from(baseSvg())).png({ compressionLevel: 9 }).toBuffer();
const files = [];
files.push(["original", await save("01-original.png", base)]);
files.push([
  "edit-nominal",
  await save(
    "02-edit-nominal.png",
    await sharp(Buffer.from(baseSvg("Rp 12.500.000"))).png({ compressionLevel: 9 }).toBuffer()
  ),
]);
files.push([
  "edit-small",
  await save(
    "03-edit-small.png",
    await sharp(Buffer.from(baseSvg("Rp 1.250.001"))).png({ compressionLevel: 9 }).toBuffer()
  ),
]);
files.push([
  "reencode-jpeg",
  await save("04-reencode-jpeg.jpg", await sharp(base).jpeg({ quality: 80 }).toBuffer()),
]);
files.push([
  "reencode-webp",
  await save("05-reencode-webp.webp", await sharp(base).webp({ quality: 80 }).toBuffer()),
]);
files.push([
  "resize-75",
  await save("06-resize-75.png", await sharp(base).resize(1080, 675).png().toBuffer()),
]);
files.push([
  "brightness",
  await save(
    "07-brightness.png",
    await sharp(base).modulate({ brightness: 1.05 }).png().toBuffer()
  ),
]);
files.push([
  "crop-2",
  await save(
    "08-crop-2.png",
    await sharp(base)
      .extract({ left: 14, top: 9, width: 1412, height: 882 })
      .resize(W, H)
      .png()
      .toBuffer()
  ),
]);
files.push([
  "png-recompress",
  await save("09-png-recompress.png", await sharp(base).png({ compressionLevel: 1 }).toBuffer()),
]);
files.push([
  "metadata",
  await save(
    "09b-metadata.png",
    await sharp(base).withMetadata({ density: 144 }).png().toBuffer()
  ),
]);
files.push([
  "unrelated",
  await save(
    "10-unrelated.png",
    await sharp(Buffer.from(unrelatedSvg())).png({ compressionLevel: 9 }).toBuffer()
  ),
]);
files.push([
  "abstract",
  await save(
    "11-abstract.png",
    await sharp(Buffer.from(abstractSvg())).png({ compressionLevel: 9 }).toBuffer()
  ),
]);
files.push([
  "solid",
  await save(
    "12-solid.png",
    await sharp({ create: { width: W, height: H, channels: 3, background: "#808080" } })
      .png()
      .toBuffer()
  ),
]);

const rows = [];
for (const [label, file] of files) {
  const buf = await readFile(file);
  const meta = await sharp(file).metadata();
  const sha = createHash("sha256").update(buf).digest("hex");
  const dh = await dHash(file);
  const distance = label === "original" ? 0 : hamming(baseHash, dh);
  if (label === "original") var baseHash = dh;
  rows.push({
    label,
    file: path.basename(file),
    format: meta.format,
    width: meta.width,
    height: meta.height,
    bytes: buf.length,
    sha256: `0x${sha}`,
    sha256Prefix: `0x${sha.slice(0, 16)}â€¦`,
    dhash: hex64(dh),
    distance: label === "original" ? 0 : hamming(baseHash, dh),
  });
}

console.log(JSON.stringify({ outDir, rows }, null, 2));

