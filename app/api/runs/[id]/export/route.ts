import { NextResponse } from "next/server";

import { apiExport } from "@/lib/engine/api";
import { ExportQuery, RunIdParam } from "@/lib/shared/api";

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
  const q = ExportQuery.safeParse({ type: url.searchParams.get("type") });
  if (!q.success) {
    return NextResponse.json(
      { error: { code: "invalid_input", message: q.error.message } },
      { status: 400 },
    );
  }
  const result = await apiExport(id, q.data.type);
  if ("error" in result) {
    return NextResponse.json(result, { status: result.status });
  }
  return NextResponse.json(result.json);
}