import { JsonRpcProvider, Contract } from "ethers";
const p = new JsonRpcProvider("http://127.0.0.1:8545", 31337, { staticNetwork: true });
const c = new Contract("0x5FbDB2315678afecb367f032d93F642f64180aa3", [
  "function totalProofs() view returns (uint256)",
  "function getProof(bytes32) view returns (tuple(bytes32 fileHash, uint64 dHash, address owner, uint64 registeredAt, string label))",
], p);
console.log("total", (await c.totalProofs()).toString());
const hp = "0x7ca7f781975f9b33e408ac198a97ea09058d377f7facbc561c61fb6c175ea45f";
console.log("proof", await c.getProof(hp));
