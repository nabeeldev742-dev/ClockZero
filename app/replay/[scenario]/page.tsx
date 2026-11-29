import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const metadata: Metadata = {
  title: "ClockZero — Recorded drill",
  description: "Watch a recorded multi-agent investigation with cited evidence.",
};

import { ReplayClient } from "@/components/runs/ReplayClient";
import { isReplayScenario } from "@/lib/shared/replay-types";

export default async function ReplayPage({
  params,
}: {
  params: Promise<{ scenario: string }>;
}) {
  const { scenario } = await params;
  if (!isReplayScenario(scenario)) notFound();
  return <ReplayClient scenario={scenario} />;
}