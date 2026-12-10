import { config as loadEnv } from "dotenv";
import { Contract, JsonRpcProvider } from "ethers";

loadEnv({ path: ".env.local", quiet: true });

const RPC = process.env.NEXT_PUBLIC_RPC_URL ?? "http://127.0.0.1:8545";
const ADDRESS = "0x5FbDB2315678afecb367f032d93F642f64180aa3";
const ORIGINAL = "0x1158374e856aa85b91b9a5c0b61b62f1738986ecb0c1f5a2de0da16599b62440";
const ABI = [
  "function getProof(bytes32 fileHash) view returns (tuple(bytes32 fileHash, uint64 dHash, address owner, uint64 registeredAt, string label))",
  "function hasProof(bytes32 fileHash) view returns (bool)",
  "function totalProofs() view returns (uint256)",
  "function proofIdAt(uint256 index) view returns (bytes32)",
];

const provider = new JsonRpcProvider(RPC, 31337, { staticNetwork: true });
const contract = new Contract(ADDRESS, ABI, provider);

async function timeMany(label: string, count: number, fn: () => Promise<unknown>) {
  const times: number[] = [];
  for (let i = 0; i < count; i++) {
    const start = performance.now();
    await fn();
    times.push(performance.now() - start);
  }
  const min = Math.min(...times);
  const max = Math.max(...times);
  const avg = times.reduce((a, b) => a + b, 0) / times.length;
  console.log(label, { min: min.toFixed(1), avg: avg.toFixed(1), max: max.toFixed(1) });
}

await timeMany("hasProof", 30, () => contract.hasProof(ORIGINAL));
await timeMany("getProof", 30, () => contract.getProof(ORIGINAL));
await timeMany("totalProofs", 30, () => contract.totalProofs());

const startAll = performance.now();
const total = Number(await contract.totalProofs());
for (let i = 0; i < total; i++) {
  const id = await contract.proofIdAt(i);
  await contract.getProof(id);
}
console.log("readAllProofs", { total, ms: (performance.now() - startAll).toFixed(1) });

const latest = await provider.getBlock("latest");
console.log("block", {
  number: latest?.number,
  timestamp: latest?.timestamp,
  gasLimit: latest?.gasLimit.toString(),
  baseFee: latest?.baseFeePerGas?.toString(),
});
