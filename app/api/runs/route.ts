import { NextResponse } from "next/server";

import { apiCreateRun } from "@/lib/engine/api";
import { CreateRunBody } from "@/lib/shared/api";

export const runtime = "nodejs";
export const maxDuration = 60;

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

  const body = parsed.data;
  const result =
    "repoUrl" in body
      ? await apiCreateRun({
          mode: "live",
          repoUrl: body.repoUrl,
          cve: body.cve,
          ref: body.ref,
          clientIp: ip,
        })
      : await apiCreateRun({
          scenario: body.scenario,
          mode: body.mode,
          clientIp: ip,
        });

  if ("error" in result) {
    return NextResponse.json(result, { status: result.status });
  }
  return NextResponse.json(
    {
      runId: result.runId,
      ...(result.cached !== undefined ? { cached: result.cached } : {}),
    },
    { status: result.status },
  );
}