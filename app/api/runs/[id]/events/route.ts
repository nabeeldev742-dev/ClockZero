import { NextResponse } from "next/server";

import { apiEvents } from "@/lib/engine/api";
import { EventsQuery, RunIdParam } from "@/lib/shared/api";

export const runtime = "nodejs";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!RunIdParam.safeParse(id).success) {
    return NextResponse.json(
      { error: { code: "invalid_input", message: "Run id must be a UUID" } },
      { status: 400 },
    );
  }
  const url = new URL(req.url);
  const q = EventsQuery.safeParse({
    after: url.searchParams.get("after") ?? undefined,
  });
  if (!q.success) {
    return NextResponse.json(
      { error: { code: "invalid_input", message: q.error.message } },
      { status: 400 },
    );
  }
  const result = await apiEvents(id, q.data.after ?? 0);
  if ("error" in result) {
    return NextResponse.json(result, { status: result.status });
  }
  return NextResponse.json({
    events: result.events,
    run: result.run,
    claims: result.claims,
    evidence: result.evidence,
    verdicts: result.verdicts,
    decisions: result.decisions,
    reports: result.reports,
    plan: result.plan,
    cve: result.cve,
    scenario: result.scenario,
    mode: result.mode,
    matrix: result.matrix,
  });
}