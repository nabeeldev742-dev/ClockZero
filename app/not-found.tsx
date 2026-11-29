import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { SiteFooter } from "@/components/ui/SiteFooter";
import { SiteHeader } from "@/components/ui/SiteHeader";

export default function NotFound() {
  return (
    <div className="cz-shell min-h-screen">
      <SiteHeader />
      <main className="cz-container cz-section flex flex-col items-start gap-6">
        <h1 className="cz-h1">Page not found</h1>
        <p className="cz-prose text-cz-body-lg text-cz-secondary">
          That URL is not part of ClockZero. Head back to scan a repo or watch a
          recorded drill.
        </p>
        <Link href="/" className="cz-btn-primary">
          <ArrowLeft className="h-5 w-5" strokeWidth={1.75} aria-hidden />
          Back to home
        </Link>
      </main>
      <SiteFooter />
    </div>
  );
}