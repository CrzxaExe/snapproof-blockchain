import { Suspense } from "react";
import { ProofClient } from "./proof-client";

async function ProofResolver({ params }: { params: Promise<{ hash: string }> }) {
  const { hash } = await params;
  return <ProofClient hash={hash} />;
}

export default function ProofPage({
  params,
}: {
  params: Promise<{ hash: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-4xl px-4 py-16 text-sm text-ink-muted sm:px-6">
          Memuat data proof…
        </div>
      }
    >
      <ProofResolver params={params} />
    </Suspense>
  );
}
