import Link from "next/link";
import { ArrowRight, ScanSearch, Upload } from "lucide-react";
import { Seal } from "@/components/Seal";

const STEPS = [
  {
    title: "Pilih file",
    description:
      "Tarik screenshot ke halaman registrasi, atau tangkap layar langsung dari browser. File dibaca di perangkatmu.",
  },
  {
    title: "Hitung hash",
    description:
      "SHA-256 menjadi identitas utama file. dHash 64-bit dihitung sebagai indikator kemiripan visual.",
  },
  {
    title: "Catat on-chain",
    description:
      "Hash dikirim ke smart contract. Kamu mendapat proof link dan QR code. Gambar tidak pernah diunggah.",
  },
  {
    title: "Verifikasi",
    description:
      "Penerima mengunggah file. Sistem mencocokkan hash dengan registry dan menampilkan status.",
  },
];

const STATUSES = [
  {
    label: "Terverifikasi",
    dot: "bg-accent",
    description: "File persis sama dengan hash yang terdaftar.",
  },
  {
    label: "Modified / re-encoded",
    dot: "bg-ochre",
    description: "File berbeda, tetapi mirip secara visual dengan proof terdaftar.",
  },
  {
    label: "Tidak terdaftar",
    dot: "bg-ink-muted",
    description: "Tidak ada proof yang cocok dengan file tersebut.",
  },
  {
    label: "Suspicious",
    dot: "bg-oxblood",
    description: "File tidak cocok dengan proof link yang sedang diperiksa.",
  },
];

function LedgerRow({ term, value }: { term: string; value: string }) {
  return (
    <div className="flex items-baseline gap-3">
      <dt className="shrink-0 text-ink-muted">{term}</dt>
      <span aria-hidden className="flex-1 border-b border-dotted border-rule" />
      <dd className="shrink-0 font-mono text-[11px] text-ink-soft">{value}</dd>
    </div>
  );
}

export default function HomePage() {
  return (
    <div>
      <section className="mx-auto grid w-full max-w-6xl gap-14 px-4 py-16 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-20 lg:py-24">
        <div>
          <p className="font-mono text-[11px] text-ink-muted">
            Registry publik <span className="mx-1.5 text-rule-strong">/</span> SHA-256
          </p>
          <h1 className="mt-5 max-w-2xl font-serif text-[2.6rem] font-normal leading-[1.04] tracking-[-0.02em] text-ink sm:text-5xl lg:text-[3.6rem]">
            Screenshot yang bisa dipertanggungjawabkan.
          </h1>
          <p className="mt-6 max-w-xl text-base leading-relaxed text-ink-soft">
            SnapProof menghitung SHA-256 di browser dan mencatat hash-nya ke
            blockchain. Gambar tetap di perangkatmu; yang publik hanya buktinya.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/capture"
              className="inline-flex items-center justify-center gap-2 rounded-md bg-ink px-5 py-3 text-sm font-medium text-paper transition-colors hover:bg-ink/90"
            >
              <Upload className="h-4 w-4" strokeWidth={1.5} />
              Daftarkan screenshot
            </Link>
            <Link
              href="/verify"
              className="inline-flex items-center justify-center gap-2 rounded-md border border-rule-strong px-5 py-3 text-sm font-medium text-ink transition-colors hover:bg-sheet"
            >
              <ScanSearch className="h-4 w-4" strokeWidth={1.5} />
              Verifikasi file
            </Link>
          </div>
          <p className="mt-5 text-xs text-ink-muted">
            Tanpa backend penyimpanan
            <span className="mx-2 text-rule-strong">·</span>
            Tanpa IPFS
            <span className="mx-2 text-rule-strong">·</span>
            Verifikasi tanpa wallet
          </p>
        </div>

        <div className="relative mx-auto w-full max-w-md lg:ml-auto">
          <div className="border border-rule bg-sheet p-2">
            <div className="relative border border-rule/70 p-6 sm:p-7">
              <span className="absolute right-5 top-5 rotate-[-3deg] border border-accent/50 px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.18em] text-accent">
                Terverifikasi
              </span>
              <div className="flex items-center gap-3 pr-24">
                <Seal size={38} />
                <div>
                  <p className="font-serif text-lg leading-none text-ink">SnapProof</p>
                  <p className="mt-1 font-mono text-[10px] text-ink-muted">
                    registry / publik
                  </p>
                </div>
              </div>

              <div className="mt-8 border-t border-rule pt-5">
                <p className="font-mono text-[10px] text-ink-muted">SHA-256</p>
                <p className="mt-2 break-all font-mono text-[11px] leading-relaxed text-ink-soft">
                  0x5c1e9d8b7a04f26e1b3d5a8c9f2c41d70a63be54c81d9f7204e5b8a1c6d3f9e2
                </p>
              </div>

              <dl className="mt-6 space-y-2.5 text-xs">
                <LedgerRow term="Pemilik" value="0x9a2f…7be1" />
                <LedgerRow term="Terdaftar" value="7 Des 2026, 16.42" />
                <LedgerRow term="Label" value="Bukti transfer" />
              </dl>

              <div className="mt-6 flex items-center justify-between border-t border-rule pt-4">
                <span className="font-mono text-[10px] text-ink-muted">
                  ±200 byte on-chain
                </span>
                <span className="font-mono text-[10px] text-ink-muted">
                  tanpa gambar
                </span>
              </div>
            </div>
          </div>
          <p className="mt-3 text-center font-mono text-[10px] text-ink-muted">
            Contoh tampilan proof publik
          </p>
        </div>
      </section>

      <section className="border-t border-rule">
        <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <div className="grid gap-6 lg:grid-cols-[0.85fr_1.15fr] lg:items-end lg:gap-16">
            <h2 className="max-w-md font-serif text-3xl font-normal leading-tight tracking-tight text-ink sm:text-4xl">
              Empat langkah, satu hash.
            </h2>
            <p className="max-w-xl text-sm leading-relaxed text-ink-soft lg:justify-self-end">
              Dari file sampai proof yang bisa dibagikan. Tidak ada gambar yang dikirim ke
              server mana pun.
            </p>
          </div>

          <ol className="mt-10 border-t border-rule">
            {STEPS.map((step, index) => (
              <li
                key={step.title}
                className="grid grid-cols-[32px_1fr] gap-x-4 gap-y-2 border-b border-rule py-6 sm:grid-cols-[64px_240px_1fr] sm:items-baseline sm:gap-8"
              >
                <span className="font-mono text-[11px] text-ink-muted">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <h3 className="font-serif text-xl text-ink">{step.title}</h3>
                <p className="col-start-2 max-w-xl text-sm leading-relaxed text-ink-soft sm:col-start-3">
                  {step.description}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="border-y border-rule bg-sheet">
        <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16 lg:py-20">
          <div>
            <h2 className="max-w-md font-serif text-3xl font-normal leading-tight tracking-tight text-ink sm:text-4xl">
              Empat kemungkinan hasil.
            </h2>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-ink-soft">
              SnapProof tidak hanya menjawab cocok atau tidak. Sistem juga memberi sinyal
              ketika file tampak mirip dengan proof terdaftar, atau tidak cocok dengan proof
              link yang sedang diperiksa.
            </p>
            <p className="mt-6 border-l-2 border-accent/40 pl-4 text-xs leading-relaxed text-ink-soft">
              SHA-256 adalah detektor utama. dHash hanya indikator kemiripan visual dan bisa
              meleset pada perubahan kecil.
            </p>
          </div>

          <dl className="border-t border-rule">
            {STATUSES.map((status) => (
              <div
                key={status.label}
                className="flex flex-col gap-1.5 border-b border-rule py-4 sm:flex-row sm:items-baseline sm:justify-between sm:gap-8"
              >
                <dt className="flex items-center gap-2.5 text-sm font-medium text-ink">
                  <span className={`h-1.5 w-1.5 rounded-full ${status.dot}`} />
                  {status.label}
                </dt>
                <dd className="text-xs leading-relaxed text-ink-soft sm:max-w-[60%] sm:text-right">
                  {status.description}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <div className="bg-ink px-6 py-10 text-paper sm:px-10 sm:py-12">
          <div className="flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-end">
            <div>
              <p className="font-mono text-[10px] text-paper/45">Mulai dari sini</p>
              <h2 className="mt-3 font-serif text-3xl font-normal leading-tight text-paper sm:text-4xl">
                Mulai dari satu file.
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-paper/65">
                Pilih screenshot, tambahkan label bila perlu, lalu catat hash-nya. Proof
                link bisa langsung dibagikan.
              </p>
            </div>
            <Link
              href="/capture"
              className="inline-flex shrink-0 items-center gap-2 rounded-md bg-paper px-5 py-3 text-sm font-medium text-ink transition-colors hover:bg-sheet"
            >
              Daftarkan screenshot
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
