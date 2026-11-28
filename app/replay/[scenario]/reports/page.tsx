import { notFound } from "next/navigation";

import { ReportsWorkspace } from "@/components/runs/ReportsWorkspace";
import { isReplayScenario } from "@/lib/shared/replay-types";

export default async function ReplayReportsPage({
  params,
  searchParams,
}: {
  params: Promise<{ scenario: string }>;
  searchParams: Promise<{ through?: string }>;
}) {
  const { scenario } = await params;
  if (!isReplayScenario(scenario)) notFound();
  const sp = await searchParams;
  const through =
    sp.through && /^\d+$/.test(sp.through)
      ? Number.parseInt(sp.through, 10)
      : undefined;
  return (
    <ReportsWorkspace
      variant="replay"
      scenario={scenario}
      through={through}
    />
  );
}