import { config as loadEnv } from "dotenv";
import { JsonRpcProvider, Contract } from "ethers";

/**
 * Diagnostik cepat: memastikan alamat kontrak, RPC, dan ABI cocok.
 * Jalankan: npx tsx scripts/status.ts
 */
loadEnv({ path: ".env.local" });

const address = process.env.NEXT_PUBLIC_CONTRACT_ADDRESS ?? "";
const rpcUrl = process.env.NEXT_PUBLIC_RPC_URL ?? "http://127.0.0.1:8545";
const chainId = Number(process.env.NEXT_PUBLIC_CHAIN_ID ?? "31337");

if (!address) {
  throw new Error("NEXT_PUBLIC_CONTRACT_ADDRESS belum diisi di .env.local");
}

const abi = [
  "function totalProofs() view returns (uint256)",
  "function proofIdAt(uint256 index) view returns (bytes32)",
];

const provider = new JsonRpcProvider(rpcUrl, chainId, { staticNetwork: true });
const contract = new Contract(address, abi, provider);

const networkInfo = await provider.getNetwork();
const total = Number((await contract.totalProofs()) as bigint);

console.log("RPC          :", rpcUrl);
console.log("Chain ID     :", networkInfo.chainId.toString());
console.log("Kontrak      :", address);
console.log("Kode kontrak :", ((await provider.getCode(address)) === "0x" ? "TIDAK ADA" : "ada"));
console.log("Total proof  :", total);

for (let index = 0; index < total; index++) {
  console.log(`- proof[${index}]:`, (await contract.proofIdAt(index)) as string);
}
