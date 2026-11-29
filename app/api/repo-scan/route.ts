import { NextResponse } from "next/server";

import { apiScanRepo } from "@/lib/engine/api";
import { RepoScanBody } from "@/lib/shared/api";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  const parsed = RepoScanBody.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "invalid_input", message: "Send { repoUrl } with a public GitHub URL." } },
      { status: 400 },
    );
  }
  const out = await apiScanRepo(parsed.data.repoUrl);
  if ("error" in out) return NextResponse.json({ error: out.error }, { status: out.status });
  return NextResponse.json(out.result);
}
