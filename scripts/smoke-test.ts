import assert from "node:assert/strict";
import { network } from "hardhat";

/**
 * Smoke test kontrak pada jaringan Hardhat in-memory.
 * Jalankan: npx hardhat run scripts/smoke-test.ts
 *
 * Script ini tidak menyentuh node lokal maupun testnet. Tujuannya
 * memvalidasi logika register, baca proof, dan penolakan duplikat.
 */
const { ethers } = await network.create();
const [owner, other] = await ethers.getSigners();

type TransactionLike = {
  wait(): Promise<{ gasUsed: bigint } | null>;
};

type RegistryContract = {
  waitForDeployment(): Promise<void>;
  getAddress(): Promise<string>;
  register(fileHash: string, dHash: bigint, label: string): Promise<TransactionLike>;
  hasProof(fileHash: string): Promise<boolean>;
  totalProofs(): Promise<bigint>;
  getProof(fileHash: string): Promise<{
    fileHash: string;
    dHash: bigint;
    owner: string;
    registeredAt: bigint;
    label: string;
  }>;
  proofIdAt(index: number): Promise<string>;
  connect(signer: unknown): RegistryContract;
};

// Hardhat 3 tidak menghasilkan tipe kontrak otomatis untuk script mandiri,
// jadi kontrak dideklarasikan dengan bentuk fungsi yang dipakai di sini.
const registry = (await ethers.deployContract(
  "SnapProofRegistry"
)) as unknown as RegistryContract;
await registry.waitForDeployment();

const fileHash1 = ethers.sha256(ethers.toUtf8Bytes("snapproof-demo-1"));
const fileHash2 = ethers.sha256(ethers.toUtf8Bytes("snapproof-demo-2"));
const dHash1 = 0x9f2c41d7a8b3e5f1n;
const dHash2 = 0x0f1e2d3c4b5a6978n;

console.log("Kontrak:", await registry.getAddress());

const tx1 = await registry.connect(owner).register(fileHash1, dHash1, "Bukti transfer");
const receipt1 = await tx1.wait();
console.log("register #1 gas:", receipt1?.gasUsed.toString());

const tx2 = await registry
  .connect(other)
  .register(fileHash2, dHash2, "Percakapan customer service");
const receipt2 = await tx2.wait();
console.log("register #2 gas:", receipt2?.gasUsed.toString());

assert.equal(await registry.hasProof(fileHash1), true);
assert.equal(await registry.hasProof(fileHash2), true);
assert.equal(await registry.totalProofs(), 2n);

const proof1 = await registry.getProof(fileHash1);
assert.equal(proof1.fileHash, fileHash1);
assert.equal(proof1.owner, owner.address);
assert.equal(proof1.dHash, dHash1);
assert.equal(proof1.label, "Bukti transfer");
assert.ok(proof1.registeredAt > 0n);

const proof2 = await registry.getProof(fileHash2);
assert.equal(proof2.owner, other.address);
assert.equal(proof2.label, "Percakapan customer service");

assert.equal(await registry.proofIdAt(0), fileHash1);
assert.equal(await registry.proofIdAt(1), fileHash2);

let duplicateRejected = false;
try {
  await registry.connect(other).register(fileHash1, dHash2, "Duplikat");
} catch (error) {
  duplicateRejected = true;
  const message = error instanceof Error ? error.message : String(error);
  assert.ok(
    message.includes("ProofAlreadyExists"),
    `Error duplikat tidak sesuai: ${message}`
  );
}
assert.equal(duplicateRejected, true);
assert.equal((await registry.getProof(fileHash1)).owner, owner.address);
assert.equal(await registry.totalProofs(), 2n);

let labelRejected = false;
try {
  await registry
    .connect(owner)
    .register(ethers.sha256(ethers.toUtf8Bytes("snapproof-label-test")), 1n, "x".repeat(121));
} catch (error) {
  labelRejected = true;
  const message = error instanceof Error ? error.message : String(error);
  assert.ok(message.includes("LabelTooLong"), `Error label tidak sesuai: ${message}`);
}
assert.equal(labelRejected, true);
assert.equal(await registry.totalProofs(), 2n);

let emptyHashRejected = false;
try {
  await registry
    .connect(owner)
    .register("0x0000000000000000000000000000000000000000000000000000000000000000", 0n, "");
} catch (error) {
  emptyHashRejected = true;
  const message = error instanceof Error ? error.message : String(error);
  assert.ok(message.includes("EmptyHash"), `Error empty hash tidak sesuai: ${message}`);
}
assert.equal(emptyHashRejected, true);

console.log("");
console.log("Semua pemeriksaan lulus:");
console.log("- register dua proof berbeda");
console.log("- getProof mengembalikan data yang benar");
console.log("- totalProofs dan proofIdAt konsisten");
console.log("- registrasi duplikat ditolak tanpa mengubah pemilik");
console.log("- label lebih dari 120 karakter ditolak");
console.log("- hash kosong ditolak");
