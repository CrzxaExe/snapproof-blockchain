"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import QRCode from "react-qr-code";
import {
  ArrowRight,
  Camera,
  Loader2,
  ScanSearch,
  ShieldAlert,
} from "lucide-react";
import { CopyButton, HashText } from "@/components/CopyButton";
import { Seal } from "@/components/Seal";
import {
  CONTRACT_ADDRESS,
  formatTimestamp,
  readProof,
  shortenAddress,
  type Proof,
} from "@/lib/contract";
import { formatDHash } from "@/lib/dhash";

const HASH_PATTERN = /^0x[0-9a-fA-F]{64}$/;

export function ProofClient({ hash: rawHash }: { hash: string }) {
  const hash = rawHash.toLowerCase();
  const isValidHash = HASH_PATTERN.test(hash);

  const [proof, setProof] = useState<Proof | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [proofUrl, setProofUrl] = useState("");

  useEffect(() => {
    setProofUrl(window.location.href);
  }, []);

  const load = useCallback(async () => {
    if (!isValidHash) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await readProof(hash);
      setProof(data);
    } catch (loadError) {
      setError(
        loadError instanceof Error ? loadError.message : "Gagal membaca data proof."
      );
    } finally {
      setLoading(false);
    }
  }, [hash, isValidHash]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-12 sm:px-6 sm:py-16">
      <div className="max-w-2xl">
        <p className="font-mono text-[11px] text-ink-muted">Proof publik</p>
        <h1 className="mt-3 font-serif text-4xl font-normal tracking-tight text-ink sm:text-5xl">
          Bukti registrasi screenshot
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-soft">
          Halaman ini membaca langsung dari smart contract. Untuk memastikan sebuah file
          adalah screenshot yang terdaftar, bandingkan hash-nya melalui halaman verifikasi.
        </p>
      </div>

      {!isValidHash ? (
        <div className="mt-8 flex items-start gap-3 border border-oxblood/25 bg-oxblood-soft p-5 text-sm text-oxblood">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" strokeWidth={1.5} />
          <div>
            <p className="font-medium">Hash tidak valid</p>
            <p className="mt-1 break-all font-mono text-xs">{rawHash || "(kosong)"}</p>
            <p className="mt-2 text-xs leading-relaxed">
              Proof link harus berisi hash SHA-256 berukuran 32 byte (64 karakter hex).
            </p>
          </div>
        </div>
      ) : loading ? (
        <div className="mt-8 flex items-center justify-center gap-2 border border-rule bg-sheet py-16 text-sm text-ink-muted">
          <Loader2 className="h-4 w-4 animate-spin text-accent" strokeWidth={1.5} />
          Membaca data dari blockchain…
        </div>
      ) : error ? (
        <div className="mt-8 flex items-start gap-3 border border-oxblood/25 bg-oxblood-soft p-5 text-sm text-oxblood">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" strokeWidth={1.5} />
          <div>
            <p className="font-medium">Gagal membaca proof</p>
            <p className="mt-1 break-words text-xs leading-relaxed">{error}</p>
            <p className="mt-2 text-xs leading-relaxed">
              Pastikan node blockchain berjalan dan alamat kontrak di .env.local sudah
              benar.
            </p>
          </div>
        </div>
      ) : !proof ? (
        <div className="mt-8 border border-rule bg-sheet p-8 text-center sm:p-10">
          <Seal size={44} className="mx-auto" />
          <h2 className="mt-4 font-serif text-2xl text-ink">Proof tidak ditemukan</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-soft">
            Hash ini tidak terdaftar pada kontrak SnapProof. Bisa jadi proof link salah,
            kontrak berbeda, atau screenshot belum pernah didaftarkan.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Link
              href="/verify"
              className="inline-flex items-center gap-2 rounded-md bg-ink px-4 py-2.5 text-sm font-medium text-paper transition-colors hover:bg-ink/90"
            >
              <ScanSearch className="h-4 w-4" strokeWidth={1.5} />
              Verifikasi file
            </Link>
            <Link
              href="/capture"
              className="inline-flex items-center gap-2 rounded-md border border-rule px-4 py-2.5 text-sm text-ink-soft transition-colors hover:border-rule-strong hover:text-ink"
            >
              <Camera className="h-4 w-4" strokeWidth={1.5} />
              Daftarkan screenshot
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-8 space-y-6">
          <div className="border border-rule bg-sheet p-2">
            <div className="border border-rule/70 p-6 sm:p-9">
              <div className="flex items-start justify-between gap-6">
                <div className="flex items-center gap-3">
                  <Seal size={42} />
                  <div>
                    <p className="font-serif text-xl leading-none text-ink">SnapProof</p>
                    <p className="mt-1.5 font-mono text-[10px] text-ink-muted">
                      registry / publik
                    </p>
                  </div>
                </div>
                <span className="rotate-[-2deg] border border-accent/50 px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.16em] text-accent">
                  Tercatat
                </span>
              </div>

              <div className="mt-8 border-t border-rule pt-5">
                <p className="font-mono text-[10px] text-ink-muted">
                  SHA-256 / hash file
                </p>
                <div className="mt-2 border border-rule bg-paper p-2.5">
                  <HashText value={proof.fileHash} />
                </div>
              </div>

              <dl className="mt-6 grid gap-x-10 gap-y-4 text-xs sm:grid-cols-2">
                <div>
                  <dt className="text-ink-muted">Pemilik</dt>
                  <dd className="mt-1 font-mono text-ink-soft">
                    {shortenAddress(proof.owner, 8)}
                  </dd>
                </div>
                <div>
                  <dt className="text-ink-muted">Waktu registrasi</dt>
                  <dd className="mt-1 text-ink-soft">
                    {formatTimestamp(proof.registeredAt)}
                  </dd>
                </div>
                <div>
                  <dt className="text-ink-muted">Label</dt>
                  <dd className="mt-1 text-ink-soft">
                    {proof.label || <span className="text-ink-muted">Tanpa label</span>}
                  </dd>
                </div>
                <div>
                  <dt className="text-ink-muted">dHash</dt>
                  <dd className="mt-1 font-mono text-ink-soft">
                    {formatDHash(proof.dHash)}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-ink-muted">Kontrak</dt>
                  <dd className="mt-1 break-all font-mono text-[11px] text-ink-soft">
                    {CONTRACT_ADDRESS || "Belum diatur"}
                  </dd>
                </div>
              </dl>

              <div className="mt-8 flex flex-col gap-5 border-t border-rule pt-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-serif text-lg text-ink">Bagikan proof</p>
                  <p className="mt-1 max-w-sm text-[11px] leading-relaxed text-ink-muted">
                    QR code menuju halaman ini. Penerima dapat memverifikasi file tanpa
                    wallet.
                  </p>
                  <CopyButton value={proofUrl} label="Salin link" className="mt-3" />
                </div>
                {proofUrl ? (
                  <div className="w-fit rounded-sm bg-paper p-2">
                    <QRCode
                      value={proofUrl}
                      size={124}
                      fgColor="#1d1b17"
                      bgColor="#f4f1e9"
                    />
                  </div>
                ) : null}
              </div>

              <p className="mt-6 border-t border-rule pt-4 text-[10px] leading-relaxed text-ink-muted">
                Registrasi membuktikan integritas file dan waktu pendaftaran. Bukan bukti
                bahwa isi halaman asli atau benar.
              </p>
            </div>
          </div>

          <div className="border border-rule bg-sheet p-5 sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-serif text-xl text-ink">
                  Cocokkan file dengan proof ini
                </h2>
                <p className="mt-1 max-w-xl text-xs leading-relaxed text-ink-soft">
                  Penerima cukup mengunggah screenshot. Jika hash cocok, statusnya
                  terverifikasi. Jika hanya mirip, sistem menandainya sebagai modified /
                  re-encoded.
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                <Link
                  href={`/verify?proof=${proof.fileHash}`}
                  className="inline-flex items-center gap-2 rounded-md bg-ink px-4 py-2.5 text-sm font-medium text-paper transition-colors hover:bg-ink/90"
                >
                  <ScanSearch className="h-4 w-4" strokeWidth={1.5} />
                  Verifikasi file
                  <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                </Link>
                <Link
                  href="/capture"
                  className="inline-flex items-center gap-2 rounded-md border border-rule px-4 py-2.5 text-sm text-ink-soft transition-colors hover:border-rule-strong hover:text-ink"
                >
                  <Camera className="h-4 w-4" strokeWidth={1.5} />
                  Daftar baru
                </Link>
              </div>
            </div>
          </div>

          <p className="text-center text-[11px] text-ink-muted">
            Data dibaca dari kontrak{" "}
            {CONTRACT_ADDRESS ? shortenAddress(CONTRACT_ADDRESS, 6) : "-"}. Segarkan
            browser jika baru saja mendaftarkan proof.
          </p>
        </div>
      )}
    </div>
  );
}
