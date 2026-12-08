"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Camera,
  Loader2,
  RefreshCw,
  Search,
  Wallet,
} from "lucide-react";
import { CopyButton } from "@/components/CopyButton";
import { Seal } from "@/components/Seal";
import { useWallet } from "@/components/WalletProvider";
import {
  formatTimestamp,
  readAllProofs,
  shortenAddress,
  type Proof,
} from "@/lib/contract";

export default function MyProofsPage() {
  const wallet = useWallet();
  const [proofs, setProofs] = useState<Proof[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const all = await readAllProofs();
      setProofs(all);
    } catch (loadError) {
      setError(
        loadError instanceof Error ? loadError.message : "Gagal membaca daftar proof."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const mine = useMemo(() => {
    if (!proofs || !wallet.address) return [];
    const owner = wallet.address.toLowerCase();
    const filtered = proofs.filter((proof) => proof.owner.toLowerCase() === owner);
    return filtered.sort((a, b) => b.registeredAt - a.registeredAt);
  }, [proofs, wallet.address]);

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return mine;
    return mine.filter(
      (proof) =>
        proof.fileHash.toLowerCase().includes(term) ||
        proof.label.toLowerCase().includes(term)
    );
  }, [mine, query]);

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <p className="font-mono text-[11px] text-ink-muted">Arsip wallet</p>
          <h1 className="mt-3 font-serif text-4xl font-normal tracking-tight text-ink sm:text-5xl">
            Proof saya
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-ink-soft">
            Daftar hash yang didaftarkan oleh wallet yang sedang terhubung. Semua data
            dibaca dari smart contract; tidak ada gambar yang disimpan.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex items-center gap-2 self-start rounded-md border border-rule px-3 py-2 text-sm text-ink-soft transition-colors hover:border-rule-strong hover:text-ink disabled:opacity-60"
        >
          <RefreshCw
            className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
            strokeWidth={1.5}
          />
          Segarkan
        </button>
      </div>

      {!wallet.address ? (
        <div className="mt-10 border border-rule bg-sheet p-8 text-center sm:p-10">
          <Seal size={44} className="mx-auto" />
          <h2 className="mt-4 font-serif text-2xl text-ink">
            Hubungkan wallet untuk melihat proof-mu
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-soft">
            Proof difilter berdasarkan alamat pemilik on-chain. Operasi baca tidak
            memerlukan saldo, tetapi MetaMask tetap perlu terhubung agar alamatmu
            diketahui.
          </p>
          {wallet.error ? (
            <p className="mt-3 text-xs text-oxblood">{wallet.error}</p>
          ) : null}
          <button
            type="button"
            onClick={() => void wallet.connect()}
            disabled={wallet.connecting}
            className="mt-5 inline-flex items-center gap-2 rounded-md bg-ink px-4 py-2.5 text-sm font-medium text-paper transition-colors hover:bg-ink/90 disabled:opacity-60"
          >
            <Wallet className="h-4 w-4" strokeWidth={1.5} />
            {wallet.connecting ? "Menghubungkan…" : "Hubungkan wallet"}
          </button>
        </div>
      ) : (
        <div className="mt-10 space-y-6">
          <div className="grid grid-cols-1 divide-y divide-rule border border-rule bg-sheet sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <div className="p-4">
              <p className="text-[11px] text-ink-muted">Wallet</p>
              <p className="mt-1 font-mono text-sm text-ink">
                {shortenAddress(wallet.address, 6)}
              </p>
            </div>
            <div className="p-4">
              <p className="text-[11px] text-ink-muted">Proof milikmu</p>
              <p className="mt-1 font-serif text-2xl leading-none text-ink tabular-nums">
                {mine.length}
              </p>
            </div>
            <div className="p-4">
              <p className="text-[11px] text-ink-muted">Total di registry</p>
              <p className="mt-1 font-serif text-2xl leading-none text-ink tabular-nums">
                {proofs?.length ?? "—"}
              </p>
            </div>
          </div>

          {error ? (
            <div className="border border-oxblood/25 bg-oxblood-soft p-4 text-sm text-oxblood">
              <p className="font-medium">Gagal memuat data</p>
              <p className="mt-1 text-xs leading-relaxed">{error}</p>
            </div>
          ) : null}

          <div className="border border-rule bg-sheet">
            <div className="flex flex-col gap-3 border-b border-rule px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="font-serif text-lg text-ink">Daftar proof</h2>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
                  strokeWidth={1.5}
                />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Cari hash atau label"
                  className="w-full rounded-md border border-rule bg-paper py-1.5 pl-8 pr-3 text-xs text-ink outline-none transition-colors placeholder:text-ink-muted focus:border-accent focus:ring-1 focus:ring-accent/20 sm:w-64"
                />
              </div>
            </div>

            {loading && !proofs ? (
              <div className="flex items-center justify-center gap-2 py-16 text-sm text-ink-muted">
                <Loader2 className="h-4 w-4 animate-spin text-accent" strokeWidth={1.5} />
                Memuat proof…
              </div>
            ) : visible.length === 0 ? (
              <div className="px-6 py-16 text-center">
                <Seal size={38} className="mx-auto" />
                <p className="mt-4 font-serif text-xl text-ink">
                  {mine.length === 0 ? "Belum ada proof untuk wallet ini" : "Tidak ada hasil"}
                </p>
                <p className="mx-auto mt-2 max-w-sm text-xs leading-relaxed text-ink-soft">
                  {mine.length === 0
                    ? "Daftarkan screenshot pertamamu untuk mulai membangun arsip."
                    : "Coba kata kunci lain, atau hapus filter pencarian."}
                </p>
                {mine.length === 0 ? (
                  <Link
                    href="/capture"
                    className="mt-5 inline-flex items-center gap-2 rounded-md bg-ink px-4 py-2.5 text-sm font-medium text-paper transition-colors hover:bg-ink/90"
                  >
                    <Camera className="h-4 w-4" strokeWidth={1.5} />
                    Daftarkan screenshot
                  </Link>
                ) : null}
              </div>
            ) : (
              <ul className="divide-y divide-rule">
                {visible.map((proof) => (
                  <li
                    key={proof.fileHash}
                    className="px-4 py-4 transition-colors hover:bg-paper/60"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-ink">
                          {proof.label || "Tanpa label"}
                        </p>
                        <p className="mt-0.5 text-xs text-ink-muted">
                          {formatTimestamp(proof.registeredAt)}
                        </p>
                        <p className="mt-1 break-all font-mono text-[11px] text-ink-muted">
                          {proof.fileHash}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <CopyButton value={proof.fileHash} label="Hash" />
                        <Link
                          href={`/proof/${proof.fileHash}`}
                          className="inline-flex items-center gap-1 rounded-md border border-rule px-2.5 py-1.5 text-xs text-ink-soft transition-colors hover:border-rule-strong hover:text-ink"
                        >
                          Detail
                          <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </Link>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <p className="text-[11px] leading-relaxed text-ink-muted">
            Catatan prototipe: daftar dibaca dengan memindai seluruh registry (O(n)). Untuk
            jumlah proof yang besar, gunakan indeks event off-chain atau subgraph.
          </p>
        </div>
      )}
    </div>
  );
}
