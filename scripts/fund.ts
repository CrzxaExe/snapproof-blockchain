import { config as loadEnv } from "dotenv";
import {
  JsonRpcProvider,
  Wallet,
  formatEther,
  getAddress,
  isAddress,
  parseEther,
} from "ethers";

/**
 * Mengisi saldo akun MetaMask baru pada node Hardhat lokal.
 *
 * Pemakaian:
 *   npm run fund -- 0xALAMAT [jumlahETH]
 *
 * Default 100 ETH dari Hardhat Account #0. Script menolak berjalan jika
 * jaringannya bukan chain 31337 agar tidak salah kirim di testnet/mainnet.
 */
loadEnv({ path: ".env.local", quiet: true });

const LOCAL_CHAIN_ID = 31337n;
const DEFAULT_AMOUNT = "100";

// Private key Hardhat Account #0. Hanya untuk jaringan lokal; jangan pernah
// dipakai di jaringan asli. Bisa diganti lewat HARDHAT_FUNDER_KEY di .env.local.
const HARDHAT_ACCOUNT_0_KEY =
  "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80";

function formatEth(value: bigint): string {
  return `${Number(formatEther(value)).toLocaleString("id-ID", {
    maximumFractionDigits: 4,
  })} ETH`;
}

function printUsage(): void {
  console.error("Pemakaian: npm run fund -- 0xALAMAT [jumlahETH]");
  console.error("Contoh   : npm run fund -- 0x1234...abcd 100");
}

async function main(): Promise<void> {
  const [, , recipientArg, amountArg = DEFAULT_AMOUNT] = process.argv;

  if (!recipientArg) {
    printUsage();
    process.exitCode = 1;
    return;
  }
  if (!isAddress(recipientArg)) {
    console.error(`Alamat tidak valid: ${recipientArg}`);
    printUsage();
    process.exitCode = 1;
    return;
  }

  let value: bigint;
  try {
    value = parseEther(amountArg);
  } catch {
    console.error(`Jumlah tidak valid: ${amountArg}`);
    process.exitCode = 1;
    return;
  }
  if (value <= 0n) {
    console.error("Jumlah harus lebih dari 0 ETH.");
    process.exitCode = 1;
    return;
  }

  const rpcUrl = process.env.NEXT_PUBLIC_RPC_URL ?? "http://127.0.0.1:8545";
  const provider = new JsonRpcProvider(rpcUrl, Number(LOCAL_CHAIN_ID), {
    staticNetwork: true,
  });

  let chainId: bigint;
  try {
    chainId = (await provider.getNetwork()).chainId;
  } catch {
    console.error(`Tidak bisa terhubung ke RPC ${rpcUrl}.`);
    console.error("Pastikan node Hardhat berjalan: npm run node:local");
    process.exitCode = 1;
    return;
  }

  if (chainId !== LOCAL_CHAIN_ID) {
    console.error(
      `Script ini hanya untuk Hardhat lokal (chain ${LOCAL_CHAIN_ID}), bukan chain ${chainId}.`
    );
    process.exitCode = 1;
    return;
  }

  const recipient = getAddress(recipientArg);
  const funderKey = process.env.HARDHAT_FUNDER_KEY ?? HARDHAT_ACCOUNT_0_KEY;
  const funder = new Wallet(funderKey, provider);

  const [funderBalance, recipientBefore] = await Promise.all([
    provider.getBalance(funder.address),
    provider.getBalance(recipient),
  ]);

  console.log("RPC          :", rpcUrl);
  console.log("Chain ID     :", chainId.toString());
  console.log("Pengirim     :", funder.address);
  console.log("Penerima     :", recipient);
  console.log("Jumlah       :", formatEth(value));
  console.log("Saldo kirim  :", formatEth(funderBalance));
  console.log("Saldo awal   :", formatEth(recipientBefore));
  console.log("");

  if (funderBalance < value) {
    console.error(
      `Saldo pengirim tidak cukup (${formatEth(funderBalance)}). Pastikan Account #0 belum habis.`
    );
    process.exitCode = 1;
    return;
  }

  const transaction = await funder.sendTransaction({ to: recipient, value });
  console.log("Transaksi    :", transaction.hash);
  console.log("Menunggu konfirmasi…");

  const receipt = await transaction.wait();
  const recipientAfter = await provider.getBalance(recipient);

  console.log("");
  console.log("Berhasil.");
  console.log("Blok         :", receipt?.blockNumber ?? "-");
  console.log("Gas terpakai :", receipt?.gasUsed.toString() ?? "-");
  console.log(
    "Saldo akhir  :",
    `${formatEth(recipientBefore)} -> ${formatEth(recipientAfter)}`
  );
}

main().catch((error) => {
  console.error("");
  console.error(
    "Gagal mengisi saldo:",
    error instanceof Error ? error.message : String(error)
  );
  process.exitCode = 1;
});
