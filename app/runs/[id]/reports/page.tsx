import { ReportsWorkspace } from "@/components/runs/ReportsWorkspace";

export default async function ReportsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ReportsWorkspace variant="live" runId={id} />;
}