import { BrowserProvider, Contract, JsonRpcProvider } from "ethers";

export const CONTRACT_ADDRESS = process.env.NEXT_PUBLIC_CONTRACT_ADDRESS ?? "";
export const CHAIN_ID = Number(process.env.NEXT_PUBLIC_CHAIN_ID ?? "31337");
export const CHAIN_NAME = process.env.NEXT_PUBLIC_CHAIN_NAME ?? "Hardhat Local";
export const RPC_URL = process.env.NEXT_PUBLIC_RPC_URL ?? "http://127.0.0.1:8545";
export const BLOCK_EXPLORER = process.env.NEXT_PUBLIC_BLOCK_EXPLORER ?? "";
export const CHAIN_SYMBOL = CHAIN_ID === 80002 ? "POL" : "ETH";

export const SNAPPROOF_ABI = [
  "function register(bytes32 fileHash, uint64 dHash, string label)",
  "function getProof(bytes32 fileHash) view returns (tuple(bytes32 fileHash, uint64 dHash, address owner, uint64 registeredAt, string label))",
  "function hasProof(bytes32 fileHash) view returns (bool)",
  "function totalProofs() view returns (uint256)",
  "function proofIdAt(uint256 index) view returns (bytes32)",
  "event ProofRegistered(bytes32 indexed fileHash, address indexed owner, uint64 registeredAt, uint64 dHash, string label)",
  "error EmptyHash()",
  "error ProofAlreadyExists(bytes32 fileHash)",
  "error LabelTooLong()",
] as const;

export type Proof = {
  fileHash: string;
  dHash: bigint;
  owner: string;
  registeredAt: number;
  label: string;
};

type RawProof = {
  fileHash: string;
  dHash: bigint;
  owner: string;
  registeredAt: bigint;
  label: string;
};

function normalizeProof(raw: RawProof): Proof {
  return {
    fileHash: raw.fileHash,
    dHash: BigInt(raw.dHash),
    owner: raw.owner,
    registeredAt: Number(raw.registeredAt),
    label: raw.label,
  };
}

export function getReadProvider(): JsonRpcProvider {
  return new JsonRpcProvider(RPC_URL, CHAIN_ID, { staticNetwork: true });
}

function getReadContract(): Contract {
  if (!CONTRACT_ADDRESS) {
    throw new Error(
      "Alamat kontrak belum diatur. Salin NEXT_PUBLIC_CONTRACT_ADDRESS dari hasil deploy ke .env.local."
    );
  }
  return new Contract(CONTRACT_ADDRESS, SNAPPROOF_ABI, getReadProvider());
}

export async function hasProof(fileHash: string): Promise<boolean> {
  const contract = getReadContract();
  return (await contract.hasProof(fileHash)) as boolean;
}

export async function readProof(fileHash: string): Promise<Proof | null> {
  const contract = getReadContract();
  const exists = (await contract.hasProof(fileHash)) as boolean;
  if (!exists) return null;
  const raw = (await contract.getProof(fileHash)) as unknown as RawProof;
  return normalizeProof(raw);
}

export async function countProofs(): Promise<number> {
  const contract = getReadContract();
  const total = (await contract.totalProofs()) as bigint;
  return Number(total);
}

export async function readAllProofs(): Promise<Proof[]> {
  const contract = getReadContract();
  const total = Number((await contract.totalProofs()) as bigint);
  if (total === 0) return [];

  const ids: string[] = [];
  for (let index = 0; index < total; index++) {
    ids.push((await contract.proofIdAt(index)) as string);
  }

  const proofs: Proof[] = [];
  const batchSize = 8;
  for (let index = 0; index < ids.length; index += batchSize) {
    const batch = ids.slice(index, index + batchSize);
    const results = await Promise.all(
      batch.map(async (id) => {
        const raw = (await contract.getProof(id)) as unknown as RawProof;
        return normalizeProof(raw);
      })
    );
    proofs.push(...results);
  }
  return proofs;
}

export async function connectWallet(): Promise<{ address: string; provider: BrowserProvider }> {
  if (!window.ethereum) {
    throw new Error(
      "MetaMask tidak ditemukan. Pasang ekstensi MetaMask terlebih dahulu, lalu muat ulang halaman."
    );
  }
  const provider = new BrowserProvider(window.ethereum);
  const accounts = (await provider.send("eth_requestAccounts", [])) as string[];
  if (!accounts.length) {
    throw new Error("Tidak ada akun wallet yang bisa diakses.");
  }
  return { address: accounts[0], provider };
}

export function getBrowserProvider(): BrowserProvider {
  if (!window.ethereum) {
    throw new Error("MetaMask tidak ditemukan.");
  }
  return new BrowserProvider(window.ethereum);
}

function readWalletError(error: unknown): { code?: number; message: string } {
  if (!error || typeof error !== "object") {
    return { message: String(error) };
  }
  const candidate = error as {
    code?: unknown;
    message?: unknown;
    error?: { code?: unknown; message?: unknown };
    cause?: { code?: unknown; message?: unknown };
    info?: { error?: { code?: unknown; message?: unknown } };
  };
  const inner = candidate.error ?? candidate.info?.error ?? candidate.cause;
  const code =
    typeof candidate.code === "number"
      ? candidate.code
      : typeof inner?.code === "number"
        ? inner.code
        : undefined;
  const message =
    typeof inner?.message === "string"
      ? inner.message
      : typeof candidate.message === "string"
        ? candidate.message
        : String(error);
  return { code, message };
}

export async function addChain(): Promise<void> {
  if (!window.ethereum) {
    throw new Error("MetaMask tidak ditemukan.");
  }
  const hexChainId = `0x${CHAIN_ID.toString(16)}`;
  await window.ethereum.request({
    method: "wallet_addEthereumChain",
    params: [
      {
        chainId: hexChainId,
        chainName: CHAIN_NAME,
        rpcUrls: [RPC_URL],
        nativeCurrency: { name: CHAIN_SYMBOL, symbol: CHAIN_SYMBOL, decimals: 18 },
        ...(BLOCK_EXPLORER ? { blockExplorerUrls: [BLOCK_EXPLORER] } : {}),
      },
    ],
  });
}

export async function ensureChain(): Promise<void> {
  if (!window.ethereum) {
    throw new Error("MetaMask tidak ditemukan.");
  }
  const hexChainId = `0x${CHAIN_ID.toString(16)}`;
  const currentChain = Number.parseInt(
    String(await window.ethereum.request({ method: "eth_chainId" })),
    16
  );
  if (currentChain === CHAIN_ID) return;

  try {
    await window.ethereum.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: hexChainId }],
    });
  } catch (error) {
    const { code, message } = readWalletError(error);
    const needsAdd =
      code === 4902 ||
      code === -32603 ||
      /unrecognized chain|not added|try adding the chain/i.test(message);
    if (!needsAdd) throw error;

    await addChain();
    // Setelah ditambahkan, MetaMask biasanya langsung berpindah. Percobaan
    // switch kedua dibuat opsional agar kegagalan kecil tidak menutupi sukses.
    try {
      await window.ethereum.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: hexChainId }],
      });
    } catch {
      // Abaikan: jaringan sudah ditambahkan pada langkah sebelumnya.
    }
  }
}

export function explorerTxUrl(txHash: string): string | null {
  if (!BLOCK_EXPLORER) return null;
  return `${BLOCK_EXPLORER.replace(/\/$/, "")}/tx/${txHash}`;
}

export function explorerAddressUrl(address: string): string | null {
  if (!BLOCK_EXPLORER) return null;
  return `${BLOCK_EXPLORER.replace(/\/$/, "")}/address/${address}`;
}

export function shortenAddress(address: string, size = 4): string {
  if (!address) return "";
  return `${address.slice(0, 2 + size)}…${address.slice(-size)}`;
}

export function formatTimestamp(timestamp: number): string {
  if (!timestamp) return "-";
  return new Date(timestamp * 1000).toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}
