/**
 * dHash (difference hash) 64-bit.
 *
 * Gambar diperkecil menjadi 9x8 piksel grayscale, lalu setiap piksel
 * dibandingkan dengan piksel di sebelah kanannya. Hasilnya 8 baris x 8
 * perbandingan = 64 bit.
 *
 * dHash hanya indikator kemiripan visual, bukan pengganti SHA-256.
 */

const HASH_WIDTH = 9;
const HASH_HEIGHT = 8;

function grayscale(data: Uint8ClampedArray, index: number): number {
  return 0.299 * data[index] + 0.587 * data[index + 1] + 0.114 * data[index + 2];
}

function buildHash(data: Uint8ClampedArray): bigint {
  let hash = 0n;
  for (let y = 0; y < HASH_HEIGHT; y++) {
    for (let x = 0; x < HASH_WIDTH - 1; x++) {
      const left = (y * HASH_WIDTH + x) * 4;
      const right = left + 4;
      const leftGray = grayscale(data, left);
      const rightGray = grayscale(data, right);
      hash = (hash << 1n) | (leftGray > rightGray ? 1n : 0n);
    }
  }
  return hash;
}

function drawToHashCanvas(source: CanvasImageSource, width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = HASH_WIDTH;
  canvas.height = HASH_HEIGHT;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) {
    throw new Error("Canvas 2D tidak tersedia di browser ini.");
  }
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(source, 0, 0, width, height, 0, 0, HASH_WIDTH, HASH_HEIGHT);
  return context.getImageData(0, 0, HASH_WIDTH, HASH_HEIGHT);
}

/** dHash dari elemen canvas yang sudah berisi gambar. */
export function dHashFromCanvas(source: HTMLCanvasElement): bigint {
  const imageData = drawToHashCanvas(source, source.width, source.height);
  return buildHash(imageData.data);
}

/** dHash dari Blob/File gambar (misalnya hasil unggahan). */
export async function dHashFromBlob(blob: Blob): Promise<bigint> {
  const bitmap = await createImageBitmap(blob);
  try {
    const imageData = drawToHashCanvas(bitmap, bitmap.width, bitmap.height);
    return buildHash(imageData.data);
  } finally {
    bitmap.close();
  }
}

/** Jarak Hamming antara dua hash 64-bit. */
export function hammingDistance(a: bigint, b: bigint): number {
  let value = a ^ b;
  let distance = 0;
  while (value > 0n) {
    distance += Number(value & 1n);
    value >>= 1n;
  }
  return distance;
}

/** Persentase kemiripan kasar berdasarkan jarak Hamming. */
export function similarityFromDistance(distance: number, bits = 64): number {
  const clamped = Math.min(Math.max(distance, 0), bits);
  return Math.round(((bits - clamped) / bits) * 100);
}

/**
 * Ambang batas dHash. Di bawah atau sama dengan nilai ini, dua gambar
 * dianggap cukup mirip secara visual.
 */
export const DHASH_THRESHOLD = 12;

export function isSimilar(a: bigint, b: bigint): boolean {
  return hammingDistance(a, b) <= DHASH_THRESHOLD;
}

/** Format dHash menjadi hex 16 digit untuk ditampilkan. */
export function formatDHash(value: bigint): string {
  return `0x${value.toString(16).padStart(16, "0")}`;
}
