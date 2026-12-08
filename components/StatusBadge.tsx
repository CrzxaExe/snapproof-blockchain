import {
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  SearchX,
} from "lucide-react";

export type VerificationStatus =
  | "verified"
  | "modified"
  | "unregistered"
  | "suspicious";

const CONFIG: Record<
  VerificationStatus,
  {
    label: string;
    description: string;
    stamp: string;
    dot: string;
    icon: React.ReactNode;
  }
> = {
  verified: {
    label: "Terverifikasi",
    description: "File persis sama dengan yang terdaftar on-chain.",
    stamp: "border-accent/35 bg-accent-soft text-accent-ink",
    dot: "bg-accent",
    icon: <CheckCircle2 className="h-4 w-4" strokeWidth={1.5} />,
  },
  modified: {
    label: "Modified / re-encoded",
    description: "File berbeda, tetapi mirip secara visual dengan proof terdaftar.",
    stamp: "border-ochre/30 bg-ochre-soft text-ochre",
    dot: "bg-ochre",
    icon: <AlertTriangle className="h-4 w-4" strokeWidth={1.5} />,
  },
  unregistered: {
    label: "Tidak terdaftar",
    description: "Tidak ada proof yang cocok dengan file ini.",
    stamp: "border-rule bg-paper text-ink-soft",
    dot: "bg-ink-muted",
    icon: <SearchX className="h-4 w-4" strokeWidth={1.5} />,
  },
  suspicious: {
    label: "Suspicious",
    description: "File tidak cocok dengan proof link yang sedang diperiksa.",
    stamp: "border-oxblood/30 bg-oxblood-soft text-oxblood",
    dot: "bg-oxblood",
    icon: <HelpCircle className="h-4 w-4" strokeWidth={1.5} />,
  },
};

export function StatusBadge({
  status,
  compact = false,
}: {
  status: VerificationStatus;
  compact?: boolean;
}) {
  const config = CONFIG[status];
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-sm border px-2.5 py-1 text-xs font-medium ${config.stamp}`}
    >
      {compact ? (
        <span className={`h-1.5 w-1.5 rounded-full ${config.dot}`} />
      ) : (
        config.icon
      )}
      {config.label}
    </span>
  );
}

export function StatusCard({
  status,
  title,
  children,
}: {
  status: VerificationStatus;
  title: string;
  children?: React.ReactNode;
}) {
  const config = CONFIG[status];
  return (
    <section className="border border-rule bg-sheet p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-xl">
          <p className="font-mono text-[10px] text-ink-muted">Hasil pemeriksaan</p>
          <h2 className="mt-1.5 font-serif text-2xl leading-tight text-ink">{title}</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">
            {config.description}
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-2 rounded-sm border px-2.5 py-1.5 text-xs font-medium ${config.stamp}`}
        >
          {config.icon}
          {config.label}
        </span>
      </div>
      {children ? (
        <div className="mt-5 border-t border-rule pt-4 text-ink-soft">{children}</div>
      ) : null}
    </section>
  );
}
