import { InvestigationRoom } from "@/components/runs/InvestigationRoom";

export default async function RunPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <InvestigationRoom runId={id} />;
}