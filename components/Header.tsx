"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { useState } from "react";
import { Seal } from "@/components/Seal";
import { WalletButton } from "@/components/WalletButton";

const NAV_ITEMS = [
  { href: "/", label: "Beranda" },
  { href: "/capture", label: "Daftar" },
  { href: "/verify", label: "Verifikasi" },
  { href: "/my-proofs", label: "Proof saya" },
];

export function Header() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <header className="sticky top-0 z-40 border-b border-rule/80 bg-paper/90 backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-3">
          <Seal size={32} />
          <span className="flex items-baseline gap-2">
            <span className="font-serif text-xl leading-none tracking-tight text-ink">
              SnapProof
            </span>
            <span className="hidden font-mono text-[10px] text-ink-muted sm:inline">
              registry
            </span>
          </span>
        </Link>

        <nav className="hidden items-center gap-7 md:flex">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`relative py-2 text-sm transition-colors ${
                isActive(item.href)
                  ? "text-ink"
                  : "text-ink-soft hover:text-ink"
              }`}
            >
              {item.label}
              {isActive(item.href) ? (
                <span className="absolute inset-x-0 -bottom-0.5 h-px bg-accent" />
              ) : null}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <div className="hidden sm:block">
            <WalletButton />
          </div>
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-rule text-ink-soft transition-colors hover:border-rule-strong hover:text-ink md:hidden"
            aria-label="Buka menu"
          >
            {open ? (
              <X className="h-4 w-4" strokeWidth={1.5} />
            ) : (
              <Menu className="h-4 w-4" strokeWidth={1.5} />
            )}
          </button>
        </div>
      </div>

      {open ? (
        <div className="border-t border-rule bg-paper px-4 py-3 md:hidden">
          <div className="flex flex-col">
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className={`border-b border-rule/60 py-2.5 text-sm last:border-0 ${
                  isActive(item.href) ? "text-ink" : "text-ink-soft"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </div>
          <div className="mt-3 border-t border-rule pt-3 sm:hidden">
            <WalletButton />
          </div>
        </div>
      ) : null}
    </header>
  );
}
