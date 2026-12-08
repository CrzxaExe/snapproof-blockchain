import { network } from "hardhat";

const { ethers } = await network.create();
const [deployer] = await ethers.getSigners();

console.log("Deploying SnapProofRegistry with:", deployer.address);

const contract = await ethers.deployContract("SnapProofRegistry");
await contract.waitForDeployment();

const address = await contract.getAddress();

console.log("");
console.log("SnapProofRegistry deployed to:", address);
console.log("");
console.log("Add this to .env.local:");
console.log(`NEXT_PUBLIC_CONTRACT_ADDRESS=${address}`);
