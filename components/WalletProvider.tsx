"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { CHAIN_ID, CHAIN_NAME, connectWallet, ensureChain } from "@/lib/contract";

type WalletContextValue = {
  address: string | null;
  chainId: number | null;
  connecting: boolean;
  error: string | null;
  isCorrectChain: boolean;
  connect: () => Promise<void>;
  disconnect: () => void;
  switchNetwork: () => Promise<void>;
  clearError: () => void;
};

const WalletContext = createContext<WalletContextValue | null>(null);

const CONNECTED_KEY = "snapproof:wallet-connected";

function parseChainId(value: unknown): number | null {
  if (typeof value !== "string") return null;
  return Number.parseInt(value, 16);
}

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [address, setAddress] = useState<string | null>(null);
  const [chainId, setChainId] = useState<number | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const ethereum = window.ethereum;
    if (!ethereum) return;

    let active = true;

    const load = async () => {
      // Jangan menyentuh MetaMask sebelum pengguna pernah menghubungkan wallet.
      // Ini menghindari error 4100 "not authorized" di console pada kunjungan pertama.
      if (window.localStorage.getItem(CONNECTED_KEY) !== "1") return;
      try {
        const accounts = (await ethereum.request({ method: "eth_accounts" })) as string[];
        if (!active) return;
        setAddress(accounts[0] ?? null);
        if (!accounts.length) return;
        const currentChain = parseChainId(
          await ethereum.request({ method: "eth_chainId" })
        );
        if (!active) return;
        setChainId(currentChain);
      } catch {
        // Diamkan: wallet mungkin terkunci atau situs belum diizinkan.
      }
    };

    void load();

    const handleAccounts = (...args: unknown[]) => {
      const accounts = args[0] as string[];
      setAddress(accounts?.[0] ?? null);
      if (!accounts?.length) {
        window.localStorage.removeItem(CONNECTED_KEY);
      }
    };
    const handleChain = (...args: unknown[]) => {
      setChainId(parseChainId(args[0]));
    };

    ethereum.on("accountsChanged", handleAccounts);
    ethereum.on("chainChanged", handleChain);

    return () => {
      active = false;
      ethereum.removeListener("accountsChanged", handleAccounts);
      ethereum.removeListener("chainChanged", handleChain);
    };
  }, []);

  const connect = useCallback(async () => {
    setConnecting(true);
    setError(null);
    try {
      const { address: connectedAddress } = await connectWallet();
      window.localStorage.setItem(CONNECTED_KEY, "1");
      setAddress(connectedAddress);
      const currentChain = parseChainId(
        await window.ethereum?.request({ method: "eth_chainId" })
      );
      setChainId(currentChain);
      if (currentChain !== CHAIN_ID) {
        await ensureChain();
        setChainId(CHAIN_ID);
      }
    } catch (connectionError) {
      const message =
        connectionError instanceof Error
          ? connectionError.message
          : "Gagal menghubungkan wallet.";
      const normalized = message.toLowerCase();
      if (normalized.includes("4100") || normalized.includes("not been authorized")) {
        setError(
          "MetaMask belum mengizinkan situs ini. Buka ekstensi MetaMask, pilih Connect/ Hubungkan, lalu coba lagi."
        );
      } else {
        setError(message);
      }
    } finally {
      setConnecting(false);
    }
  }, []);

  const disconnect = useCallback(() => {
    setAddress(null);
    window.localStorage.removeItem(CONNECTED_KEY);
    setError(null);
  }, []);

  const switchNetwork = useCallback(async () => {
    setConnecting(true);
    setError(null);
    try {
      await ensureChain();
      setChainId(CHAIN_ID);
    } catch (switchError) {
      setError(
        switchError instanceof Error ? switchError.message : "Gagal berpindah jaringan."
      );
    } finally {
      setConnecting(false);
    }
  }, []);

  const value = useMemo<WalletContextValue>(
    () => ({
      address,
      chainId,
      connecting,
      error,
      isCorrectChain: chainId === CHAIN_ID,
      connect,
      disconnect,
      switchNetwork,
      clearError: () => setError(null),
    }),
    [address, chainId, connecting, error, connect, disconnect, switchNetwork]
  );

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet(): WalletContextValue {
  const context = useContext(WalletContext);
  if (!context) {
    throw new Error("useWallet harus dipakai di dalam WalletProvider.");
  }
  return context;
}

export { CHAIN_NAME };
