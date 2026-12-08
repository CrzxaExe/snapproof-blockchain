/**
 * Menghitung SHA-256 dari ArrayBuffer atau Blob.
 * Hasil dikembalikan sebagai hex string berawalan 0x agar bisa
 * langsung dipakai sebagai bytes32 pada smart contract.
 */
export async function sha256Hex(input: ArrayBuffer | Blob): Promise<string> {
  const buffer = input instanceof Blob ? await input.arrayBuffer() : input;
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  const bytes = new Uint8Array(digest);
  let hex = "";
  for (const byte of bytes) {
    hex += byte.toString(16).padStart(2, "0");
  }
  return `0x${hex}`;
}
