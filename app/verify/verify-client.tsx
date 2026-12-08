"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Camera,
  FileWarning,
  Loader2,
  ScanSearch,
  Upload,
} from "lucide-react";
import { HashText } from "@/components/CopyButton";
import { Seal } from "@/components/Seal";
import { StatusCard, type VerificationStatus } from "@/components/StatusBadge";
import {
  DHASH_THRESHOLD,
  dHashFromBlob,
  formatDHash,
  hammingDistance,
  similarityFromDistance,
} from "@/lib/dhash";
import { sha256Hex } from "@/lib/hash";
import {
  formatTimestamp,
  readAllProofs,
  readProof,
  shortenAddress,
  type Proof,
} from "@/lib/contract";

type FileInfo = {
  file: File;
  previewUrl: string;
  sha256: string;
  dHash: bigint;
  width: number;
  height: number;
};

type MatchInfo = {
  proof: Proof;
  distance: number;
  similarity: number;
};

type VerificationResult = {
  status: VerificationStatus;
  proof: Proof | null;
  match: MatchInfo | null;
  expectedHash: string | null;
  note: string;
  checkedAt: number;
  totalProofs: number;
};

const HASH_PATTERN = /^0x[0-9a-fA-F]{64}$/;

async function readImageDimensions(file: File): Promise<{ width: number; height: number }> {
  const bitmap = await createImageBitmap(file);
  try {
    return { width: bitmap.width, height: bitmap.height };
  } finally {
    bitmap.close();
  }
}

export function VerifyClient() {
  const searchParams = useSearchParams();
  const requestedProof = searchParams.get("proof")?.trim() ?? "";
  const expectedHash = HASH_PATTERN.test(requestedProof) ? requestedProof.toLowerCase() : null;

  const [info, setInfo] = useState<FileInfo | null>(null);
  const [result, setResult] = useState<VerificationResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const previewUrlRef = useRef<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const requestIdRef = useRef(0);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, []);

  const reset = useCallback(() => {
    requestIdRef.current += 1;
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setInfo(null);
    setResult(null);
    setError(null);
    setBusy(false);
    if (inputRef.current) inputRef.current.value = "";
  }, []);

  const verifyFile = useCallback(
    async (file: File) => {
      if (!file.type.startsWith("image/")) {
        setError("File harus berupa gambar (PNG, JPEG, atau WebP).");
        return;
      }

      const requestId = ++requestIdRef.current;
      setBusy(true);
      setError(null);
      setResult(null);

      try {
        const [sha256, dHash, dimensions] = await Promise.all([
          sha256Hex(file),
          dHashFromBlob(file),
          readImageDimensions(file),
        ]);

        if (requestId !== requestIdRef.current) return;

        if (previewUrlRef.current) {
          URL.revokeObjectURL(previewUrlRef.current);
        }
        const previewUrl = URL.createObjectURL(file);
        previewUrlRef.current = previewUrl;
        setInfo({
          file,
          previewUrl,
          sha256,
          dHash,
          width: dimensions.width,
          height: dimensions.height,
        });

        const exact = await readProof(sha256);
        const all = await readAllProofs();
        const totalProofs = all.length;

        let expectedProof: Proof | null = null;
        if (expectedHash) {
          expectedProof = exact?.fileHash === expectedHash ? exact : await readProof(expectedHash);
        }

        if (exact) {
          if (expectedHash && exact.fileHash.toLowerCase() !== expectedHash) {
            setResult({
              status: "suspicious",
              proof: exact,
              match: null,
              expectedHash,
              note: "File ini memang terdaftar, tetapi bukan proof yang sedang diperiksa. Jangan gunakan file ini sebagai bukti untuk proof link tersebut.",
              checkedAt: Date.now(),
              totalProofs,
            });
            return;
          }
          setResult({
            status: "verified",
            proof: exact,
            match: {
              proof: exact,
              distance: 0,
              similarity: 100,
            },
            expectedHash,
            note: "SHA-256 file sama persis dengan hash yang tercatat di smart contract.",
            checkedAt: Date.now(),
            totalProofs,
          });
          return;
        }

        let best: MatchInfo | null = null;
        for (const proof of all) {
          const distance = hammingDistance(dHash, proof.dHash);
          if (!best || distance < best.distance) {
            best = {
              proof,
              distance,
              similarity: similarityFromDistance(distance),
            };
          }
        }

        if (expectedProof) {
          const distance = hammingDistance(dHash, expectedProof.dHash);
          const similarity = similarityFromDistance(distance);
          if (distance <= DHASH_THRESHOLD) {
            setResult({
              status: "modified",
              proof: expectedProof,
              match: { proof: expectedProof, distance, similarity },
              expectedHash,
              note: "File berbeda dari proof link, tetapi cukup mirip secara visual. Kemungkinan file telah diedit atau dikompresi ulang.",
              checkedAt: Date.now(),
              totalProofs,
            });
            return;
          }
          setResult({
            status: "suspicious",
            proof: expectedProof,
            match: best,
            expectedHash,
            note: "File tidak cocok dengan hash proof link, dan tidak cukup mirip secara visual untuk dianggap versi edit dari proof tersebut.",
            checkedAt: Date.now(),
            totalProofs,
          });
          return;
        }

        if (best && best.distance <= DHASH_THRESHOLD) {
          setResult({
            status: "modified",
            proof: best.proof,
            match: best,
            expectedHash: null,
            note: "Hash file berbeda, tetapi dHash menunjukkan kemiripan visual dengan proof yang terdaftar.",
            checkedAt: Date.now(),
            totalProofs,
          });
          return;
        }

        setResult({
          status: "unregistered",
          proof: null,
          match: best,
          expectedHash: null,
          note: "Tidak ada proof yang cocok. File mungkin belum pernah didaftarkan, atau berbeda cukup jauh dari semua proof yang ada.",
          checkedAt: Date.now(),
          totalProofs,
        });
      } catch (verificationError) {
        if (requestId !== requestIdRef.current) return;
        setError(
          verificationError instanceof Error
            ? verificationError.message
            : "Gagal memverifikasi file."
        );
      } finally {
        if (requestId === requestIdRef.current) {
          setBusy(false);
        }
      }
    },
    [expectedHash]
  );

  const handleFiles = useCallback(
    (files: FileList | null) => {
      const file = files?.[0];
      if (file) void verifyFile(file);
    },
    [verifyFile]
  );

  const similarityBar =
    result?.status === "modified"
      ? "bg-ochre"
      : result?.status === "suspicious"
        ? "bg-oxblood"
        : "bg-accent";

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      <div className="max-w-2xl">
        <p className="font-mono text-[11px] text-ink-muted">Verifikasi</p>
        <h1 className="mt-3 font-serif text-4xl font-normal tracking-tight text-ink sm:text-5xl">
          Periksa keaslian file
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-ink-soft sm:text-base">
          Tarik file screenshot untuk mencocokkan SHA-256 dengan registry on-chain. Tidak
          perlu wallet dan tidak ada file yang disimpan.
        </p>
      </div>

      {expectedHash ? (
        <div className="mt-8 border border-accent/25 bg-accent-soft px-4 py-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-sm font-medium text-ink">Memeriksa proof tertentu</p>
            <Link
              href={`/proof/${expectedHash}`}
              className="inline-flex items-center gap-1 text-xs text-accent-ink underline-offset-4 hover:underline"
            >
              Lihat data proof
              <ArrowRight className="h-3 w-3" strokeWidth={1.5} />
            </Link>
          </div>
          <p className="mt-1.5 break-all font-mono text-[11px] text-ink-soft">
            {expectedHash}
          </p>
        </div>
      ) : null}

      {error ? (
        <div className="mt-6 flex items-start gap-3 border border-oxblood/25 bg-oxblood-soft p-4 text-sm text-oxblood">
          <FileWarning className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
          <p className="break-words">{error}</p>
        </div>
      ) : null}

      <div className="mt-10 grid gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-10">
        <section className="space-y-6">
          <div className="border border-rule bg-sheet p-5 sm:p-6">
            {!info ? (
              <div
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(event) => {
                  event.preventDefault();
                  setDragging(false);
                  handleFiles(event.dataTransfer.files);
                }}
                className={`flex min-h-[340px] flex-col items-center justify-center border border-dashed px-6 py-14 text-center transition-colors ${
                  dragging
                    ? "border-accent bg-accent-soft"
                    : "border-rule-strong bg-paper"
                }`}
              >
                {busy ? (
                  <>
                    <Loader2
                      className="h-6 w-6 animate-spin text-accent"
                      strokeWidth={1.5}
                    />
                    <p className="mt-4 font-serif text-2xl text-ink">
                      Menghitung hash
                    </p>
                    <p className="mt-2 text-sm text-ink-soft">
                      Mencocokkan dengan registry on-chain…
                    </p>
                  </>
                ) : (
                  <>
                    <span className="flex h-12 w-12 items-center justify-center rounded-full border border-rule text-ink-muted">
                      <Upload className="h-5 w-5" strokeWidth={1.5} />
                    </span>
                    <p className="mt-5 font-serif text-3xl text-ink">
                      Tarik file ke sini
                    </p>
                    <p className="mt-2 text-sm text-ink-soft">
                      atau pilih screenshot dari perangkatmu
                    </p>
                    <button
                      type="button"
                      onClick={() => inputRef.current?.click()}
                      className="mt-6 inline-flex items-center gap-2 rounded-md bg-ink px-4 py-2.5 text-sm font-medium text-paper transition-colors hover:bg-ink/90"
                    >
                      <ScanSearch className="h-4 w-4" strokeWidth={1.5} />
                      Pilih screenshot
                    </button>
                    <p className="mt-4 font-mono text-[10px] text-ink-muted">
                      PNG · JPEG · WebP
                    </p>
                  </>
                )}
                <input
                  ref={inputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(event) => handleFiles(event.target.files)}
                />
              </div>
            ) : (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-mono text-[10px] text-ink-muted">
                      File yang diperiksa
                    </p>
                    <h2 className="mt-1 font-serif text-2xl text-ink">Pratinjau</h2>
                  </div>
                  <button
                    type="button"
                    onClick={reset}
                    className="rounded-md border border-rule px-2.5 py-1.5 text-xs text-ink-soft transition-colors hover:border-rule-strong hover:text-ink"
                  >
                    Verifikasi file lain
                  </button>
                </div>

                <div className="mt-4 border border-rule bg-paper p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={info.previewUrl}
                    alt="Pratinjau file yang diverifikasi"
                    className="mx-auto max-h-[360px] w-full object-contain"
                  />
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[10px] text-ink-muted">
                  <span className="max-w-full truncate text-ink-soft">
                    {info.file.name}
                  </span>
                  <span className="text-rule-strong">·</span>
                  <span>{info.width}×{info.height}</span>
                  <span className="text-rule-strong">·</span>
                  <span>{(info.file.size / 1024).toFixed(1)} KB</span>
                </div>

                <div className="mt-5 space-y-4 border-t border-rule pt-4">
                  <div>
                    <p className="text-[11px] text-ink-muted">SHA-256 file</p>
                    <div className="mt-1.5 border border-rule bg-paper p-2.5">
                      <HashText value={info.sha256} />
                    </div>
                  </div>
                  <div>
                    <p className="text-[11px] text-ink-muted">dHash file</p>
                    <div className="mt-1.5 border border-rule bg-paper p-2.5">
                      <HashText value={formatDHash(info.dHash)} />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {result ? (
            <StatusCard
              status={result.status}
              title={
                result.status === "verified"
                  ? "Screenshot terverifikasi"
                  : result.status === "modified"
                    ? "File mirip, tetapi tidak identik"
                    : result.status === "unregistered"
                      ? "Screenshot tidak terdaftar"
                      : "File tidak cocok dengan proof link"
              }
            >
              <p className="text-xs leading-relaxed">{result.note}</p>
              {result.match && result.status !== "verified" ? (
                <div className="mt-3 border border-rule bg-paper/60 p-3">
                  <div className="flex items-center justify-between text-xs font-medium">
                    <span>Kemiripan visual (dHash)</span>
                    <span className="font-mono tabular-nums">
                      {result.match.similarity}%
                    </span>
                  </div>
                  <div className="mt-2 h-1 overflow-hidden rounded-full bg-rule">
                    <div
                      className={`h-full rounded-full ${similarityBar}`}
                      style={{ width: `${result.match.similarity}%` }}
                    />
                  </div>
                  <p className="mt-2 text-[11px] text-ink-muted">
                    Jarak Hamming {result.match.distance} dari 64 bit. Semakin kecil,
                    semakin mirip.
                  </p>
                </div>
              ) : null}
              {result.status !== "verified" && result.match ? (
                <p className="mt-2 text-[11px] text-ink-muted">
                  Proof terdekat:{" "}
                  <Link
                    href={`/proof/${result.match.proof.fileHash}`}
                    className="font-mono text-accent-ink underline-offset-4 hover:underline"
                  >
                    {result.match.proof.fileHash.slice(0, 18)}…
                  </Link>
                </p>
              ) : null}
            </StatusCard>
          ) : null}
        </section>

        <aside className="space-y-6">
          {result?.proof ? (
            <div className="border border-rule bg-sheet p-5 sm:p-6">
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="font-serif text-xl text-ink">Data proof</h2>
                <Link
                  href={`/proof/${result.proof.fileHash}`}
                  className="text-xs text-accent-ink underline-offset-4 hover:underline"
                >
                  Buka halaman proof
                </Link>
              </div>
              <dl className="mt-4 space-y-3 text-xs">
                <div>
                  <dt className="text-ink-muted">Pemilik</dt>
                  <dd className="mt-0.5 font-mono text-ink-soft">
                    {shortenAddress(result.proof.owner, 8)}
                  </dd>
                </div>
                <div>
                  <dt className="text-ink-muted">Waktu registrasi</dt>
                  <dd className="mt-0.5 text-ink-soft">
                    {formatTimestamp(result.proof.registeredAt)}
                  </dd>
                </div>
                <div>
                  <dt className="text-ink-muted">Label</dt>
                  <dd className="mt-0.5 text-ink-soft">
                    {result.proof.label || (
                      <span className="text-ink-muted">Tanpa label</span>
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-ink-muted">Hash on-chain</dt>
                  <dd className="mt-0.5 break-all font-mono text-[11px] text-ink-soft">
                    {result.proof.fileHash}
                  </dd>
                </div>
              </dl>
            </div>
          ) : null}

          <div className="border border-rule bg-sheet p-5 sm:p-6">
            <h2 className="font-serif text-xl text-ink">Cara membaca hasil</h2>
            <dl className="mt-3 divide-y divide-rule border-t border-rule text-xs leading-relaxed">
              <div className="py-3">
                <dt className="flex items-center gap-2 font-medium text-ink">
                  <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                  Terverifikasi
                </dt>
                <dd className="mt-1 pl-3.5 text-ink-soft">
                  Hanya muncul jika SHA-256 file sama persis dengan hash on-chain.
                </dd>
              </div>
              <div className="py-3">
                <dt className="flex items-center gap-2 font-medium text-ink">
                  <span className="h-1.5 w-1.5 rounded-full bg-ochre" />
                  Modified / re-encoded
                </dt>
                <dd className="mt-1 pl-3.5 text-ink-soft">
                  Hash berbeda, tetapi dHash masih dekat. Ini indikasi, bukan bukti final.
                </dd>
              </div>
              <div className="py-3">
                <dt className="flex items-center gap-2 font-medium text-ink">
                  <span className="h-1.5 w-1.5 rounded-full bg-ink-muted" />
                  Tidak terdaftar
                </dt>
                <dd className="mt-1 pl-3.5 text-ink-soft">
                  Tidak ada kecocokan. File bisa saja asli tetapi belum pernah didaftarkan.
                </dd>
              </div>
              <div className="py-3">
                <dt className="flex items-center gap-2 font-medium text-ink">
                  <span className="h-1.5 w-1.5 rounded-full bg-oxblood" />
                  Suspicious
                </dt>
                <dd className="mt-1 pl-3.5 text-ink-soft">
                  File tidak cocok dengan proof link yang sedang diperiksa.
                </dd>
              </div>
            </dl>
            {result ? (
              <p className="mt-3 border-t border-rule pt-3 font-mono text-[10px] text-ink-muted">
                Diperiksa {new Date(result.checkedAt).toLocaleString("id-ID")} ·{" "}
                {result.totalProofs} proof di registry
              </p>
            ) : null}
          </div>

          <div className="border border-accent/25 bg-accent-soft p-5 sm:p-6">
            <Seal size={30} />
            <h2 className="mt-3 font-serif text-xl text-ink">Belum punya proof?</h2>
            <p className="mt-2 text-xs leading-relaxed text-ink-soft">
              Screenshot yang tidak dibuat melalui SnapProof tidak akan pernah berstatus
              terverifikasi. Mulai dari file yang ingin dibuktikan.
            </p>
            <Link
              href="/capture"
              className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-ink px-3 py-2 text-xs font-medium text-paper transition-colors hover:bg-ink/90"
            >
              <Camera className="h-3.5 w-3.5" strokeWidth={1.5} />
              Daftarkan screenshot
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
