"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type KeyboardEvent,
} from "react";
import Link from "next/link";
import QRCode from "react-qr-code";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Upload,
  Wallet,
} from "lucide-react";
import { CopyButton, HashText } from "@/components/CopyButton";
import { Seal } from "@/components/Seal";
import { useWallet } from "@/components/WalletProvider";
import { dHashFromBlob, formatDHash } from "@/lib/dhash";
import { sha256Hex } from "@/lib/hash";
import {
  CHAIN_NAME,
  CONTRACT_ADDRESS,
  SNAPPROOF_ABI,
  ensureChain,
  explorerTxUrl,
  getBrowserProvider,
  getReadProvider,
  hasProof,
} from "@/lib/contract";
import { Contract, formatEther } from "ethers";

type FileSource = "upload" | "capture";

type RegisterFile = {
  file: File;
  previewUrl: string;
  sha256: string;
  dHash: bigint;
  width: number;
  height: number;
  addedAt: number;
  source: FileSource;
};

type RegistrationResult = {
  proofUrl: string;
  txHash: string;
};

type Busy = "capture" | "file" | "register" | null;

const SUPPORTED_EXTENSION = /\.(png|jpe?g|webp)$/i;

function isSupportedImage(file: File) {
  const type = file.type.toLowerCase();
  return (
    type === "image/png" ||
    type === "image/jpeg" ||
    type === "image/webp" ||
    SUPPORTED_EXTENSION.test(file.name)
  );
}

async function readImageDimensions(file: File) {
  const bitmap = await createImageBitmap(file);
  try {
    return { width: bitmap.width, height: bitmap.height };
  } finally {
    bitmap.close();
  }
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function fileTypeLabel(file: File) {
  if (file.type === "image/png") return "PNG";
  if (file.type === "image/jpeg") return "JPEG";
  if (file.type === "image/webp") return "WebP";
  const extension = file.name.split(".").pop();
  return extension ? extension.toUpperCase() : "Gambar";
}

function describeError(error: unknown): string {
  if (!error || typeof error !== "object") {
    return "Terjadi kesalahan yang tidak diketahui.";
  }
  const candidate = error as {
    shortMessage?: string;
    reason?: string;
    message?: string;
    code?: number | string;
    info?: { error?: { message?: string; code?: number | string } };
    error?: { message?: string; code?: number | string };
    cause?: { message?: string; code?: number | string };
  };
  const nested = candidate.info?.error ?? candidate.error ?? candidate.cause;
  const code = candidate.code ?? nested?.code;
  if (code === 4001 || code === "ACTION_REJECTED") {
    return "Transaksi dibatalkan di wallet.";
  }
  if (code === 4100) {
    return "MetaMask belum mengizinkan situs ini. Buka ekstensi MetaMask, hubungkan situs ini, lalu muat ulang halaman.";
  }
  const message =
    nested?.message ||
    candidate.shortMessage ||
    candidate.reason ||
    candidate.message ||
    "Terjadi kesalahan.";
  if (message.includes("ProofAlreadyExists")) {
    return "Hash file ini sudah terdaftar. Screenshot yang sama tidak bisa didaftarkan dua kali.";
  }
  if (message.includes("LabelTooLong")) {
    return "Label terlalu panjang. Maksimal 120 karakter.";
  }
  if (message.includes("EmptyHash")) {
    return "Hash file tidak valid.";
  }
  if (message.includes("not been authorized") || message.includes("4100")) {
    return "MetaMask belum mengizinkan situs ini. Buka ekstensi MetaMask, hubungkan situs ini, lalu muat ulang halaman.";
  }
  if (message.includes("Unrecognized chain ID") || message.includes("4902")) {
    return "Jaringan Hardhat Local belum ditambahkan di MetaMask. Tambahkan jaringan dengan chain ID 31337 dan RPC http://127.0.0.1:8545.";
  }
  if (message.includes("could not coalesce error")) {
    return "Tidak dapat terhubung ke jaringan blockchain. Pastikan node Hardhat berjalan di http://127.0.0.1:8545 lalu coba lagi.";
  }
  const normalized = message.toLowerCase();
  if (
    normalized.includes("nonce too high") ||
    normalized.includes("nonce has already been used")
  ) {
    return "Nonce MetaMask tidak sinkron dengan node Hardhat yang baru di-restart. Buka MetaMask → Setelan → Lanjutan → Hapus data aktivitas tab, muat ulang halaman ini, lalu coba lagi.";
  }
  return message;
}

async function waitForFrame(video: HTMLVideoElement) {
  if (video.readyState < 2 || video.videoWidth === 0) {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error("Timeout menunggu frame dari sumber capture."));
      }, 12000);
      video.onloadeddata = () => {
        clearTimeout(timer);
        resolve();
      };
    });
  }
  await video.play();
  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });
  if (video.videoWidth === 0 || video.videoHeight === 0) {
    throw new Error("Sumber capture tidak memiliki dimensi gambar yang valid.");
  }
}

export default function CapturePage() {
  const wallet = useWallet();
  const [result, setResult] = useState<RegisterFile | null>(null);
  const [registration, setRegistration] = useState<RegistrationResult | null>(null);
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState<Busy>(null);
  const [error, setError] = useState<string | null>(null);
  const [balance, setBalance] = useState<bigint | null>(null);
  const [dragging, setDragging] = useState(false);
  const previewUrlRef = useRef<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dragDepthRef = useRef(0);

  useEffect(() => {
    if (!wallet.address) {
      setBalance(null);
      return;
    }
    let active = true;
    getReadProvider()
      .getBalance(wallet.address)
      .then((value) => {
        if (active) setBalance(value);
      })
      .catch(() => {
        if (active) setBalance(null);
      });
    return () => {
      active = false;
    };
  }, [wallet.address]);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, []);

  const reset = useCallback(() => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setResult(null);
    setRegistration(null);
    setLabel("");
    setError(null);
    dragDepthRef.current = 0;
    setDragging(false);
  }, []);

  const loadFile = useCallback(async (file: File, source: FileSource) => {
    if (!isSupportedImage(file)) {
      setError("File harus berupa gambar PNG, JPEG, atau WebP.");
      return;
    }

    setBusy("file");
    setError(null);
    setRegistration(null);

    try {
      const [sha256, dHash, dimensions] = await Promise.all([
        sha256Hex(file),
        dHashFromBlob(file),
        readImageDimensions(file),
      ]);

      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
      const previewUrl = URL.createObjectURL(file);
      previewUrlRef.current = previewUrl;

      setResult({
        file,
        previewUrl,
        sha256,
        dHash,
        width: dimensions.width,
        height: dimensions.height,
        addedAt: Date.now(),
        source,
      });
    } catch (fileError) {
      setError(
        fileError instanceof Error
          ? `Gagal membaca file: ${fileError.message}`
          : "Gagal membaca file."
      );
    } finally {
      setBusy(null);
    }
  }, []);

  const openPicker = useCallback(() => {
    if (busy) return;
    inputRef.current?.click();
  }, [busy]);

  const handleDragEnter = (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    dragDepthRef.current += 1;
    setDragging(true);
  };

  const handleDragOver = (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
  };

  const handleDragLeave = (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setDragging(false);
  };

  const handleDrop = (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    dragDepthRef.current = 0;
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) void loadFile(file, "upload");
  };

  const handleDropzoneKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openPicker();
    }
  };

  const handleCapture = useCallback(async () => {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setError(
        "Browser ini tidak mendukung tangkapan layar. Gunakan Chrome atau Edge, atau unggah file."
      );
      return;
    }

    setBusy("capture");
    setError(null);
    setRegistration(null);

    let stream: MediaStream | null = null;
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;

    try {
      stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 30 } },
        audio: false,
      });
      video.srcObject = stream;
      await waitForFrame(video);

      const width = video.videoWidth;
      const height = video.videoHeight;
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      if (!context) {
        throw new Error("Canvas 2D tidak tersedia.");
      }
      context.drawImage(video, 0, 0, width, height);

      const blob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob((value) => resolve(value), "image/png");
      });
      if (!blob) {
        throw new Error("Gagal mengekspor screenshot menjadi PNG.");
      }

      const file = new File([blob], `snapproof-${Date.now()}.png`, {
        type: "image/png",
      });
      await loadFile(file, "capture");
    } catch (captureError) {
      const message = describeError(captureError);
      if (/permission|denied/i.test(message)) {
        setError(
          "Izin tangkapan layar ditolak. Pilih sumber layar untuk melanjutkan, atau unggah file."
        );
      } else {
        setError(message);
      }
    } finally {
      stream?.getTracks().forEach((track) => track.stop());
      video.srcObject = null;
      setBusy(null);
    }
  }, [loadFile]);

  const handleRegister = useCallback(async () => {
    if (!result) return;
    if (!wallet.address) {
      setError("Hubungkan wallet terlebih dahulu sebelum mendaftarkan proof.");
      return;
    }
    if (!CONTRACT_ADDRESS) {
      setError(
        "Alamat kontrak belum diatur di .env.local. Jalankan deploy lalu muat ulang halaman."
      );
      return;
    }

    setBusy("register");
    setError(null);
    try {
      await ensureChain();

      const currentBalance = await getReadProvider().getBalance(wallet.address);
      if (currentBalance === 0n) {
        throw new Error(
          `Akun ${wallet.address.slice(0, 6)}…${wallet.address.slice(-4)} tidak punya ETH di ${CHAIN_NAME}. Impor akun Hardhat #0 (0xf39Fd6e5…fFb92266) ke MetaMask, lalu pastikan jaringan aktif Hardhat Local.`
        );
      }

      if (await hasProof(result.sha256)) {
        throw new Error(
          "Hash file ini sudah terdaftar. Screenshot yang sama tidak bisa didaftarkan dua kali."
        );
      }

      const provider = getBrowserProvider();
      const signer = await provider.getSigner();
      const contract = new Contract(CONTRACT_ADDRESS, SNAPPROOF_ABI, signer);

      const transaction = await contract.register(
        result.sha256,
        result.dHash,
        label.trim()
      );
      const receipt = await transaction.wait();
      if (!receipt) {
        throw new Error("Transaksi tidak mendapatkan receipt.");
      }

      setRegistration({
        proofUrl: `${window.location.origin}/proof/${result.sha256}`,
        txHash: transaction.hash,
      });
    } catch (registerError) {
      setError(describeError(registerError));
    } finally {
      setBusy(null);
    }
  }, [result, wallet.address, label]);

  const txUrl = registration ? explorerTxUrl(registration.txHash) : null;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      <div className="max-w-2xl">
        <p className="font-mono text-[11px] text-ink-muted">Registrasi</p>
        <h1 className="mt-3 font-serif text-4xl font-normal tracking-tight text-ink sm:text-5xl">
          Daftarkan screenshot
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-ink-soft sm:text-base">
          Tarik file ke area di bawah, atau pilih dari perangkatmu. Kamu juga bisa
          menangkap layar langsung dari browser. Hash dihitung lokal sebelum apa pun
          dikirim ke blockchain.
        </p>
      </div>

      {error ? (
        <div className="mt-8 flex items-start gap-3 border border-oxblood/25 bg-oxblood-soft p-4 text-sm text-oxblood">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
          <div className="min-w-0">
            <p className="font-medium">Terjadi kesalahan</p>
            <p className="mt-0.5 break-words text-xs leading-relaxed">{error}</p>
          </div>
        </div>
      ) : null}

      <div className="mt-10 grid gap-8 lg:grid-cols-[1.08fr_0.92fr] lg:gap-10">
        <section
          onDragEnter={handleDragEnter}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          {result ? (
            <div>
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="font-mono text-[10px] text-ink-muted">File terpilih</p>
                  <h2 className="mt-1 font-serif text-2xl text-ink">Pratinjau</h2>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={openPicker}
                    disabled={busy !== null}
                    className="inline-flex items-center gap-1.5 rounded-md border border-rule px-2.5 py-1.5 text-xs text-ink-soft transition-colors hover:border-rule-strong hover:text-ink disabled:opacity-60"
                  >
                    <Upload className="h-3.5 w-3.5" strokeWidth={1.5} />
                    Ganti file
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCapture()}
                    disabled={busy !== null}
                    className="inline-flex items-center gap-1.5 rounded-md border border-rule px-2.5 py-1.5 text-xs text-ink-soft transition-colors hover:border-rule-strong hover:text-ink disabled:opacity-60"
                  >
                    <Camera className="h-3.5 w-3.5" strokeWidth={1.5} />
                    Tangkap layar
                  </button>
                </div>
              </div>

              {dragging ? (
                <p className="mt-3 border border-accent/30 bg-accent-soft px-3 py-2 text-xs text-accent-ink">
                  Lepaskan file untuk mengganti screenshot ini.
                </p>
              ) : null}

              <div
                className={`mt-4 border bg-sheet p-2 transition-colors ${
                  dragging ? "border-accent" : "border-rule"
                }`}
              >
                <div className="bg-paper">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={result.previewUrl}
                    alt="Pratinjau screenshot"
                    className="mx-auto max-h-[440px] w-full object-contain"
                  />
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[10px] text-ink-muted">
                <span className="text-ink-soft">
                  {result.source === "upload" ? "diunggah" : "tangkapan layar"}
                </span>
                <span className="text-rule-strong">·</span>
                <span>{fileTypeLabel(result.file)}</span>
                <span className="text-rule-strong">·</span>
                <span>
                  {result.width}×{result.height}
                </span>
                <span className="text-rule-strong">·</span>
                <span>{formatBytes(result.file.size)}</span>
                <span className="text-rule-strong">·</span>
                <span>
                  {new Date(result.addedAt).toLocaleTimeString("id-ID", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>
            </div>
          ) : (
            <div>
              <div
                role="button"
                tabIndex={0}
                aria-label="Pilih atau tarik file screenshot"
                onClick={openPicker}
                onKeyDown={handleDropzoneKeyDown}
                className={`flex min-h-[420px] cursor-pointer flex-col items-center justify-center border border-dashed px-6 py-14 text-center transition-colors ${
                  dragging
                    ? "border-accent bg-accent-soft"
                    : "border-rule-strong bg-sheet hover:border-accent/60"
                }`}
              >
                {busy === "file" || busy === "capture" ? (
                  <>
                    <Loader2
                      className="h-6 w-6 animate-spin text-accent"
                      strokeWidth={1.5}
                    />
                    <p className="mt-4 font-serif text-2xl text-ink">
                      {busy === "capture" ? "Menunggu sumber layar" : "Membaca file"}
                    </p>
                    <p className="mt-2 max-w-xs text-sm leading-relaxed text-ink-soft">
                      {busy === "capture"
                        ? "Pilih tab atau jendela pada dialog browser."
                        : "SHA-256 dan dHash dihitung di perangkatmu."}
                    </p>
                  </>
                ) : (
                  <>
                    <span className="flex h-12 w-12 items-center justify-center rounded-full border border-rule text-ink-muted">
                      <Upload className="h-5 w-5" strokeWidth={1.5} />
                    </span>
                    <p className="mt-5 font-serif text-3xl text-ink">
                      Tarik screenshot ke sini
                    </p>
                    <p className="mt-2 text-sm text-ink-soft">
                      atau pilih file dari perangkatmu
                    </p>
                    <span className="mt-6 inline-flex items-center gap-2 rounded-md bg-ink px-4 py-2.5 text-sm font-medium text-paper">
                      <Upload className="h-3.5 w-3.5" strokeWidth={1.5} />
                      Pilih file
                    </span>
                    <p className="mt-4 font-mono text-[10px] text-ink-muted">
                      PNG · JPEG · WebP
                    </p>
                  </>
                )}
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-4">
                <p className="text-xs text-ink-muted">
                  File diproses di browser. Tidak ada unggahan ke server.
                </p>
                <button
                  type="button"
                  onClick={() => void handleCapture()}
                  disabled={busy !== null}
                  className="inline-flex items-center gap-1.5 rounded-md border border-rule px-2.5 py-1.5 text-xs text-ink-soft transition-colors hover:border-rule-strong hover:text-ink disabled:opacity-60"
                >
                  <Camera className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Tangkap layar
                </button>
              </div>
            </div>
          )}

          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void loadFile(file, "upload");
            }}
          />
        </section>

        <aside className="space-y-6">
          {result ? (
            <>
              <section className="border border-rule bg-sheet p-5 sm:p-6">
                <div className="flex items-baseline justify-between gap-3">
                  <h2 className="font-serif text-xl text-ink">Sidik file</h2>
                  <span className="font-mono text-[10px] text-ink-muted">
                    dihitung lokal
                  </span>
                </div>
                <div className="mt-4 space-y-4">
                  <div>
                    <p className="text-[11px] text-ink-muted">
                      SHA-256 <span className="text-ink-muted">/ identitas utama</span>
                    </p>
                    <div className="mt-1.5 border border-rule bg-paper p-2.5">
                      <HashText value={result.sha256} />
                    </div>
                  </div>
                  <div>
                    <p className="text-[11px] text-ink-muted">
                      dHash <span className="text-ink-muted">/ kemiripan visual</span>
                    </p>
                    <div className="mt-1.5 border border-rule bg-paper p-2.5">
                      <HashText value={formatDHash(result.dHash)} />
                    </div>
                  </div>
                </div>
                <dl className="mt-4 space-y-2 border-t border-rule pt-4 text-[11px]">
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink-muted">Nama file</dt>
                    <dd className="max-w-[65%] truncate font-mono text-ink-soft">
                      {result.file.name}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink-muted">Ukuran</dt>
                    <dd className="font-mono text-ink-soft">
                      {formatBytes(result.file.size)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink-muted">Dimensi</dt>
                    <dd className="font-mono text-ink-soft">
                      {result.width}×{result.height}
                    </dd>
                  </div>
                </dl>
              </section>

              {registration ? (
                <section className="border border-accent/30 bg-accent-soft p-5 sm:p-6">
                  <div className="flex items-start gap-3">
                    <CheckCircle2
                      className="mt-0.5 h-5 w-5 text-accent"
                      strokeWidth={1.5}
                    />
                    <div>
                      <p className="font-serif text-2xl text-ink">Proof tercatat</p>
                      <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                        Bagikan proof link atau QR code. Penerima bisa memverifikasi
                        file tanpa wallet.
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 border border-accent/20 bg-sheet p-3">
                    <p className="break-all font-mono text-[11px] leading-relaxed text-ink-soft">
                      {registration.proofUrl}
                    </p>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <CopyButton
                      value={registration.proofUrl}
                      label="Salin proof link"
                    />
                    <Link
                      href={`/proof/${result?.sha256 ?? ""}`}
                      className="inline-flex items-center gap-1.5 rounded-md border border-accent/30 bg-sheet px-2.5 py-1.5 text-xs text-accent-ink transition-colors hover:bg-paper"
                    >
                      <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} />
                      Buka proof
                    </Link>
                    {txUrl ? (
                      <a
                        href={txUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-md border border-accent/30 bg-sheet px-2.5 py-1.5 text-xs text-accent-ink transition-colors hover:bg-paper"
                      >
                        <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} />
                        Transaksi
                      </a>
                    ) : null}
                  </div>

                  <div className="mt-5 grid gap-4 border-t border-accent/20 pt-4 sm:grid-cols-[1fr_auto] sm:items-start">
                    <div>
                      <p className="text-[11px] text-ink-muted">Hash transaksi</p>
                      <p className="mt-1 break-all font-mono text-[10px] leading-relaxed text-ink-soft">
                        {registration.txHash}
                      </p>
                    </div>
                    <div className="w-fit rounded-sm bg-sheet p-2">
                      <QRCode
                        value={registration.proofUrl}
                        size={104}
                        fgColor="#1d1b17"
                        bgColor="#fbf9f3"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={reset}
                    className="mt-5 inline-flex items-center gap-1.5 rounded-md border border-accent/30 bg-sheet px-3 py-2 text-xs font-medium text-accent-ink transition-colors hover:bg-paper"
                  >
                    <Upload className="h-3.5 w-3.5" strokeWidth={1.5} />
                    Daftarkan file lain
                  </button>
                </section>
              ) : (
                <section className="border border-rule bg-sheet p-5 sm:p-6">
                  <div className="flex items-baseline justify-between gap-3">
                    <h2 className="font-serif text-xl text-ink">Registrasi on-chain</h2>
                    <span className="font-mono text-[10px] text-ink-muted">
                      {CHAIN_NAME}
                    </span>
                  </div>

                  <label
                    htmlFor="label"
                    className="mt-4 block text-xs text-ink-soft"
                  >
                    Label{" "}
                    <span className="text-ink-muted">
                      (opsional, maks. 120 karakter)
                    </span>
                  </label>
                  <input
                    id="label"
                    type="text"
                    maxLength={120}
                    value={label}
                    onChange={(event) => setLabel(event.target.value)}
                    placeholder="Contoh: Bukti transfer BCA 7 Des 2026"
                    className="mt-1.5 w-full rounded-md border border-rule bg-paper px-3 py-2 text-sm text-ink outline-none transition-colors placeholder:text-ink-muted focus:border-accent focus:ring-1 focus:ring-accent/20"
                  />

                  <div className="mt-4 border-t border-rule pt-4 text-xs">
                    {wallet.address ? (
                      <>
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-ink-muted">Akun</span>
                          <span className="font-mono text-ink-soft">
                            {wallet.address.slice(0, 6)}…{wallet.address.slice(-4)}
                          </span>
                        </div>
                        <div className="mt-1.5 flex items-center justify-between gap-3">
                          <span className="text-ink-muted">Saldo</span>
                          <span
                            className={`font-medium tabular-nums ${
                              balance === 0n ? "text-oxblood" : "text-ink"
                            }`}
                          >
                            {balance === null
                              ? "memuat…"
                              : `${Number(formatEther(balance)).toLocaleString("id-ID", {
                                  maximumFractionDigits: 4,
                                })} ETH`}
                          </span>
                        </div>
                        {balance === 0n ? (
                          <p className="mt-2 border-l-2 border-oxblood/40 pl-3 leading-relaxed text-oxblood">
                            Akun ini tidak punya ETH di jaringan lokal. Impor akun
                            Hardhat #0 (0xf39Fd6e5…fFb92266) ke MetaMask, lalu pastikan
                            jaringan aktif adalah Hardhat Local.
                          </p>
                        ) : null}
                      </>
                    ) : (
                      <p className="leading-relaxed text-ink-muted">
                        Wallet belum terhubung. Hubungkan wallet untuk membayar gas.
                      </p>
                    )}
                  </div>

                  {wallet.error ? (
                    <p className="mt-3 border-l-2 border-oxblood/40 pl-3 text-xs leading-relaxed text-oxblood">
                      {wallet.error}
                    </p>
                  ) : null}

                  {!wallet.address ? (
                    <button
                      type="button"
                      onClick={() => void wallet.connect()}
                      disabled={wallet.connecting}
                      className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-md bg-ink px-4 py-2.5 text-sm font-medium text-paper transition-colors hover:bg-ink/90 disabled:opacity-60"
                    >
                      <Wallet className="h-4 w-4" strokeWidth={1.5} />
                      {wallet.connecting
                        ? "Menghubungkan…"
                        : "Hubungkan wallet untuk mendaftar"}
                    </button>
                  ) : !wallet.isCorrectChain ? (
                    <button
                      type="button"
                      onClick={() => void wallet.switchNetwork()}
                      disabled={wallet.connecting}
                      className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-md border border-ochre/40 bg-ochre-soft px-4 py-2.5 text-sm font-medium text-ochre transition-colors hover:bg-ochre-soft/70 disabled:opacity-60"
                    >
                      <AlertTriangle className="h-4 w-4" strokeWidth={1.5} />
                      Pindah ke {CHAIN_NAME}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleRegister()}
                      disabled={!result || busy !== null}
                      className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-md bg-ink px-4 py-2.5 text-sm font-medium text-paper transition-colors hover:bg-ink/90 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {busy === "register" ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
                          Menunggu konfirmasi transaksi…
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-4 w-4" strokeWidth={1.5} />
                          Daftarkan ke blockchain
                        </>
                      )}
                    </button>
                  )}

                  <p className="mt-3 text-[11px] leading-relaxed text-ink-muted">
                    Transaksi akan meminta konfirmasi di MetaMask. Setelah berhasil, hash
                    tidak dapat diubah atau dihapus.
                  </p>
                </section>
              )}
            </>
          ) : (
            <>
              <section className="border border-rule bg-sheet p-5 sm:p-6">
                <Seal size={34} />
                <h2 className="mt-4 font-serif text-2xl text-ink">
                  Hanya sidik filenya.
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                  Isi gambar tidak pernah dikirim ke blockchain atau server. Yang dicatat
                  hanya hash dan metadata registrasi.
                </p>
                <dl className="mt-6 divide-y divide-rule border-y border-rule text-xs">
                  <div className="py-2.5">
                    <dt className="text-ink">SHA-256</dt>
                    <dd className="mt-0.5 text-ink-muted">32 byte, identitas utama file</dd>
                  </div>
                  <div className="py-2.5">
                    <dt className="text-ink">dHash</dt>
                    <dd className="mt-0.5 text-ink-muted">
                      64 bit, indikator kemiripan visual
                    </dd>
                  </div>
                  <div className="py-2.5">
                    <dt className="text-ink">Label</dt>
                    <dd className="mt-0.5 text-ink-muted">
                      Opsional, maksimal 120 karakter
                    </dd>
                  </div>
                </dl>
              </section>
              <p className="border-l-2 border-accent/40 pl-4 text-xs leading-relaxed text-ink-soft">
                Registrasi membutuhkan wallet dan saldo ETH di {CHAIN_NAME} untuk membayar
                gas. Verifikasi file tidak membutuhkan wallet.
              </p>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
