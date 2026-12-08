"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, ChevronDown, LogOut, RefreshCw, Wallet } from "lucide-react";
import { useWallet } from "@/components/WalletProvider";
import { CHAIN_ID, CHAIN_NAME, shortenAddress } from "@/lib/contract";

export function WalletButton() {
  const {
    address,
    chainId,
    connecting,
    error,
    isCorrectChain,
    connect,
    disconnect,
    switchNetwork,
    clearError,
  } = useWallet();
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  if (!address) {
    return (
      <div className="relative" ref={wrapperRef}>
        <button
          type="button"
          onClick={() => void connect()}
          disabled={connecting}
          className="inline-flex items-center gap-2 rounded-md bg-ink px-3.5 py-2 text-sm font-medium text-paper transition-colors hover:bg-ink/90 disabled:opacity-60"
        >
          <Wallet className="h-3.5 w-3.5" strokeWidth={1.5} />
          {connecting ? "Menghubungkan…" : "Hubungkan wallet"}
        </button>
        {error ? (
          <div className="absolute right-0 top-11 z-50 w-72 rounded-md border border-oxblood/25 bg-sheet p-3 text-xs leading-relaxed text-oxblood shadow-sm">
            {error}
            <button
              type="button"
              onClick={clearError}
              className="ml-2 font-medium underline underline-offset-2"
            >
              tutup
            </button>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="relative" ref={wrapperRef}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="inline-flex items-center gap-2 rounded-md border border-rule bg-sheet px-3 py-2 text-sm text-ink transition-colors hover:border-rule-strong"
      >
        <span
          className={`h-1.5 w-1.5 rounded-full ${
            isCorrectChain ? "bg-accent" : "bg-ochre"
          }`}
        />
        <span className="font-mono text-xs">{shortenAddress(address)}</span>
        <ChevronDown className="h-3.5 w-3.5 text-ink-muted" strokeWidth={1.5} />
      </button>

      {open ? (
        <div className="absolute right-0 top-11 z-50 w-72 overflow-hidden rounded-md border border-rule bg-sheet shadow-sm">
          <div className="border-b border-rule p-3">
            <p className="text-[11px] text-ink-muted">Wallet terhubung</p>
            <p className="mt-1 break-all font-mono text-xs text-ink-soft">{address}</p>
            <p className="mt-2 text-[11px] text-ink-muted">
              Jaringan: {isCorrectChain ? CHAIN_NAME : `Chain ID ${chainId ?? "?"}`}
            </p>
          </div>
          <div className="p-1.5">
            {!isCorrectChain ? (
              <button
                type="button"
                onClick={() => {
                  void switchNetwork();
                  setOpen(false);
                }}
                className="flex w-full items-center gap-2 rounded-sm px-2.5 py-2 text-left text-sm text-ochre transition-colors hover:bg-ochre-soft"
              >
                <AlertTriangle className="h-4 w-4" strokeWidth={1.5} />
                Pindah ke {CHAIN_NAME}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  void switchNetwork();
                  setOpen(false);
                }}
                className="flex w-full items-center gap-2 rounded-sm px-2.5 py-2 text-left text-sm text-ink-soft transition-colors hover:bg-paper"
              >
                <RefreshCw className="h-4 w-4" strokeWidth={1.5} />
                Segarkan jaringan
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                disconnect();
                setOpen(false);
              }}
              className="flex w-full items-center gap-2 rounded-sm px-2.5 py-2 text-left text-sm text-ink-soft transition-colors hover:bg-paper"
            >
              <LogOut className="h-4 w-4" strokeWidth={1.5} />
              Putuskan tampilan
            </button>
            <p className="px-2.5 pb-1.5 pt-1 text-[10px] leading-relaxed text-ink-muted">
              Target jaringan: chain {CHAIN_ID}. Putuskan hanya melepas tampilan; MetaMask
              tetap terhubung.
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
