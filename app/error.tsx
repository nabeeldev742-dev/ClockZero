"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ArrowLeft, RotateCcw } from "lucide-react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="cz-container cz-section flex min-h-[60vh] flex-col items-start gap-6">
      <h1 className="cz-h2">Something went wrong</h1>
      <p className="cz-prose text-cz-secondary">
        ClockZero hit an unexpected error. Try again, or return home.
      </p>
      <div className="flex flex-wrap gap-3">
        <button type="button" className="cz-btn-primary" onClick={() => reset()}>
          <RotateCcw className="h-5 w-5" strokeWidth={1.75} aria-hidden />
          Try again
        </button>
        <Link href="/" className="cz-btn-secondary">
          <ArrowLeft className="h-5 w-5" strokeWidth={1.75} aria-hidden />
          Back to home
        </Link>
      </div>
    </main>
  );
}