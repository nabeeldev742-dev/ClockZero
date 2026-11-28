import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";

import { getDb } from "@/lib/infra/db/client";
import { runs } from "@/lib/infra/db/schema";
import { ConfirmBody, RunIdParam } from "@/lib/shared/api";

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
  const body = ConfirmBody.safeParse(await req.json());
  if (!body.success) {
    return NextResponse.json(
      { error: { code: "invalid_input", message: body.error.message } },
      { status: 400 },
    );
  }
  const db = getDb();
  const patch =
    body.data.field === "awareness"
      ? {
          awarenessAt: new Date(body.data.at).toISOString(),
          awarenessConfirmedBy: body.data.confirmedBy,
          awarenessConfirmedAt: new Date().toISOString(),
        }
      : {
          fixAvailableAt: new Date(body.data.at).toISOString(),
          fixConfirmedBy: body.data.confirmedBy,
        };
  const updated = await db.update(runs).set(patch).where(eq(runs.id, id)).returning();
  if (!updated[0]) {
    return NextResponse.json(
      { error: { code: "not_found", message: "Run not found" } },
      { status: 404 },
    );
  }
  return NextResponse.json({ ok: true });
}