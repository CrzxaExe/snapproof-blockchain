import { Suspense } from "react";
import { VerifyClient } from "./verify-client";

export default function VerifyPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-6xl px-4 py-16 text-sm text-ink-muted sm:px-6">
          Memuat halaman verifikasi…
        </div>
      }
    >
      <VerifyClient />
    </Suspense>
  );
}
