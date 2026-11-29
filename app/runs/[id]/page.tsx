import type { Metadata } from "next";

import { InvestigationRoom } from "@/components/runs/InvestigationRoom";

export const metadata: Metadata = {
  title: "ClockZero — Investigation",
  description: "Live multi-agent investigation with cited evidence.",
};

export default async function RunPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <InvestigationRoom runId={id} />;
}