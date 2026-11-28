import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";

import { getDb } from "@/lib/infra/db/client";
import { reports } from "@/lib/infra/db/schema";
import { ApproveBody, RunIdParam } from "@/lib/shared/api";

export const runtime = "nodejs";

export async function POST(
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
  const body = ApproveBody.safeParse(await req.json());
  if (!body.success) {
    return NextResponse.json(
      { error: { code: "invalid_input", message: body.error.message } },
      { status: 400 },
    );
  }
  const db = getDb();
  const updated = await db
    .update(reports)
    .set({
      status: "approved",
      approvedBy: body.data.approverName,
      approvedAt: new Date().toISOString(),
    })
  .where(eq(reports.id, body.data.reportId))
    .returning();
  if (!updated[0]) {
    return NextResponse.json(
      { error: { code: "not_found", message: "Report not found" } },
      { status: 404 },
    );
  }
  return NextResponse.json({ ok: true });
}