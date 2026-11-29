import type { Metadata } from "next";

import { ReportsWorkspace } from "@/components/runs/ReportsWorkspace";

export const metadata: Metadata = {
  title: "ClockZero — Regulatory drafts",
  description: "Review and approve CRA report drafts with linked proof.",
};

export default async function ReportsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ReportsWorkspace variant="live" runId={id} />;
}