"use client";

import { CountUp } from "@/components/motion/CountUp";

type Props = {
  mode: string;
  spendUsd: number;
};

export function InvestigationFooter({ mode, spendUsd }: Props) {
  return (
    <footer className="mt-6 border-t border-white/10 pt-4 text-xs text-slate-400">
      <p>
        Mode: <strong className="text-slate-200">{mode.toUpperCase()}</strong> ·
        Estimated spend this run:{" "}
        <CountUp value={spendUsd} prefix="$" className="text-slate-200" />
      </p>
      <p className="mt-1">
        Drafts, not legal advice. Approvals on this public demo are for demonstration
        only.
      </p>
    </footer>
  );
}