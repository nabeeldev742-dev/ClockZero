import { NextResponse } from "next/server";

import { apiRunStep } from "@/lib/engine/api";
import { RunIdParam } from "@/lib/shared/api";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!RunIdParam.safeParse(id).success) {
    return NextResponse.json(
      { error: { code: "invalid_input", message: "Run id must be a UUID" } },
      { status: 400 },
    );
  }
  const result = await apiRunStep(id);
  if ("error" in result) {
    return NextResponse.json(result, { status: result.status });
  }
  return NextResponse.json({
    events: result.events,
    run: result.run,
    busy: result.busy,
  });
}