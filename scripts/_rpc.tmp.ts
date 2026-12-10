import { config as loadEnv } from "dotenv";
import { Contract, JsonRpcProvider, NonceManager, Wallet } from "ethers";

loadEnv({ path: ".env.local", quiet: true });

const RPC = process.env.NEXT_PUBLIC_RPC_URL ?? "http://127.0.0.1:8545";
const ADDRESS = "0x5FbDB2315678afecb367f032d93F642f64180aa3";
const KEY = "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80";
const ABI = [
  "function register(bytes32 fileHash, uint64 dHash, string label)",
  "function getProof(bytes32 fileHash) view returns (tuple(bytes32 fileHash, uint64 dHash, address owner, uint64 registeredAt, string label))",
  "function hasProof(bytes32 fileHash) view returns (bool)",
  "function totalProofs() view returns (uint256)",
  "function proofIdAt(uint256 index) view returns (bytes32)",
];

const provider = new JsonRpcProvider(RPC, 31337, { staticNetwork: true });
const wallet = new NonceManager(new Wallet(KEY, provider));
const contract = new Contract(ADDRESS, ABI, wallet);

function now() {
  return performance.now();
}

async function timeMany(label: string, count: number, fn: () => Promise<unknown>) {
  const times: number[] = [];
  for (let i = 0; i < count; i++) {
    const start = now();
    await fn();
    times.push(now() - start);
  }
  const min = Math.min(...times);
  const max = Math.max(...times);
  const avg = times.reduce((a, b) => a + b, 0) / times.length;
  console.log(label, { min: min.toFixed(1), avg: avg.toFixed(1), max: max.toFixed(1) });
}

const labels = [
  "Bukti transfer BCA",
  "Percakapan customer service",
  "Pengumuman resmi",
  "Bukti pembayaran invoice",
  "Catatan rapat",
];

for (let i = 0; i < labels.length; i++) {
  const hash = `0x${(i + 1).toString(16).padStart(64, "0")}`;
  const start = now();
  const tx = await contract.register(hash, BigInt(0x5000000000000000n + BigInt(i)), labels[i]);
  const sent = now();
  const receipt = await tx.wait();
  const done = now();
  console.log("register", i, {
    sendMs: (sent - start).toFixed(1),
    confirmMs: (done - sent).toFixed(1),
    totalMs: (done - start).toFixed(1),
    gas: receipt?.gasUsed.toString(),
    block: receipt?.blockNumber,
  });
  console.log("tx", tx.hash);
}

const firstHash = `0x${"1".padStart(64, "0")}`;
await timeMany("hasProof", 30, () => contract.hasProof(firstHash));
await timeMany("getProof", 30, () => contract.getProof(firstHash));
await timeMany("totalProofs", 30, () => contract.totalProofs());

const startAll = now();
const total = Number(await contract.totalProofs());
for (let i = 0; i < total; i++) {
  const id = await contract.proofIdAt(i);
  await contract.getProof(id);
}
console.log("readAllProofs", {
  total,
  ms: (now() - startAll).toFixed(1),
});

const latest = await provider.getBlock("latest");
console.log("block", { number: latest?.number, timestamp: latest?.timestamp, gasLimit: latest?.gasLimit.toString(), baseFee: latest?.baseFeePerGas?.toString() });
