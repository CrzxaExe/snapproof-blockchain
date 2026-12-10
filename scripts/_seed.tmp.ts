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

const proofs = [
  {
    hash: "0x7ca7f781975f9b33e408ac198a97ea09058d377f7facbc561c61fb6c175ea45f",
    dHash: 0x6098989859493180n,
    label: "Bukti transfer Bank Nusantara",
  },
];

for (const [index, proof] of proofs.entries()) {
  const start = performance.now();
  const tx = await contract.register(proof.hash, proof.dHash, proof.label);
  const sent = performance.now();
  const receipt = await tx.wait();
  const done = performance.now();
  console.log("seed", index, {
    sendMs: (sent - start).toFixed(1),
    confirmMs: (done - sent).toFixed(1),
    totalMs: (done - start).toFixed(1),
    gas: receipt?.gasUsed.toString(),
    block: receipt?.blockNumber,
    tx: tx.hash,
  });
}

console.log("total", (await contract.totalProofs()).toString());
