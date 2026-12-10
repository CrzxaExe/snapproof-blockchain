import { network } from "hardhat";

const { ethers } = await network.create();
const [owner, other] = await ethers.getSigners();
const registry = await ethers.deployContract("SnapProofRegistry");
const deployTx = registry.deploymentTransaction();
const deployReceipt = await deployTx?.wait();
await registry.waitForDeployment();

const address = await registry.getAddress();
console.log("address", address);
console.log("deployGas", deployReceipt?.gasUsed.toString());
console.log("deployTx", deployTx?.hash);

const labels = [
  ["empty", ""],
  ["short-20", "Bukti transfer BCA"],
  ["medium-60", "Bukti transfer BCA 8 Desember 2026 untuk invoice INV-2026-004271"],
  ["max-120", "x".repeat(120)],
];

let index = 0;
for (const [name, label] of labels) {
  const fileHash = ethers.sha256(ethers.toUtf8Bytes(`proof-${index}-${name}`));
  const tx = await registry.connect(index % 2 === 0 ? owner : other).register(fileHash, BigInt(index + 1), label);
  const receipt = await tx.wait();
  console.log("register", name, "gas", receipt?.gasUsed.toString());
  index++;
}

console.log("total", (await registry.totalProofs()).toString());

const proof = await registry.getProof(ethers.sha256(ethers.toUtf8Bytes("proof-1-short-20")));
console.log("sampleLabel", proof.label);
console.log("sampleOwner", proof.owner);
console.log("registeredAt", proof.registeredAt.toString());
