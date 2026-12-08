import { Suspense } from "react";
import type { Metadata } from "next";
import { Geist, Geist_Mono, Newsreader } from "next/font/google";
import "./globals.css";
import { Header } from "@/components/Header";
import { WalletProvider } from "@/components/WalletProvider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const newsreader = Newsreader({
  variable: "--font-newsreader",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "SnapProof — Bukti keaslian screenshot",
  description:
    "SnapProof menghitung SHA-256 dari file screenshot dan mencatat hash-nya ke blockchain. Gambar tetap di perangkatmu; yang publik hanya buktinya.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      className={`${geistSans.variable} ${geistMono.variable} ${newsreader.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-paper text-ink">
        <WalletProvider>
          <div className="flex min-h-screen flex-col">
            <Suspense fallback={<div className="h-16 border-b border-rule bg-paper" />}>
              <Header />
            </Suspense>
            <main className="flex-1">{children}</main>
            <footer className="border-t border-rule">
              <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-6 text-xs text-ink-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <p>
                  <span className="font-serif text-sm text-ink">SnapProof</span>
                  <span className="mx-2 text-rule-strong">/</span>
                  hash on-chain, gambar tetap di perangkatmu
                </p>
                <p>Prototipe tugas akhir · Hardhat lokal / Polygon Amoy</p>
              </div>
            </footer>
          </div>
        </WalletProvider>
      </body>
    </html>
  );
}
