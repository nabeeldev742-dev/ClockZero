import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { isReplayScenario } from "@/lib/shared/replay-types";

export const runtime = "nodejs";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ scenario: string }> },
) {
  const { scenario } = await ctx.params;
  if (!isReplayScenario(scenario)) {
    return Response.json(
      { error: { code: "not_found", message: "Unknown scenario" } },
      { status: 404 },
    );
  }
  const file = join(process.cwd(), "data", "replays", `${scenario}.json`);
  try {
    const raw = await readFile(file, "utf8");
    return new Response(raw, {
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "public, max-age=60",
      },
    });
  } catch {
    return Response.json(
      { error: { code: "not_found", message: "Recording not found" } },
      { status: 404 },
    );
  }
}