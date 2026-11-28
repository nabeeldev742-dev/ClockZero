import { NextResponse } from "next/server";

import { apiCreateRun } from "@/lib/engine/api";
import { CreateRunBody } from "@/lib/shared/api";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const parsed = CreateRunBody.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "invalid_input", message: parsed.error.message } },
      { status: 400 },
    );
  }
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    req.headers.get("x-real-ip") ??
    "127.0.0.1";

  const result = await apiCreateRun({
    scenario: parsed.data.scenario,
    mode: parsed.data.mode,
    clientIp: ip,
  });
  if ("error" in result) {
    return NextResponse.json(result, { status: result.status });
  }
  return NextResponse.json({ runId: result.runId }, { status: result.status });
}