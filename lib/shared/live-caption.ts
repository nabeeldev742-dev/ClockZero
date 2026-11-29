import type { ChainEvent } from "./events";
import type { ClaimView } from "./ui-types";

export function deriveLiveCaption(
  events: ChainEvent[],
  claims: ClaimView[],
  agentFallback: string,
): string {
  for (let i = events.length - 1; i >= 0; i--) {
    const ev = events[i]!;
    if (ev.kind === "tool.called") {
      const tool = String((ev.payload as { tool?: string }).tool ?? "");
      const args = (ev.payload as { args?: Record<string, unknown> }).args;
      if (tool === "read_file" && args?.path) {
        const path = String(args.path);
        const file = path.split("/").pop() ?? path;
        return `The Investigator is reading ${file} to see if attacker input reaches the vulnerable code.`;
      }
      if (tool === "fetch_kev" || tool === "fetch_osv") {
        return "Intel is checking public vulnerability lists for this CVE.";
      }
      if (tool.includes("code") || tool === "grep_repo") {
        return "The Investigator is tracing how this code uses the dependency.";
      }
    }
    if (ev.kind === "claim.proposed") {
      const id = (ev.payload as { claimId?: string }).claimId;
      const c = claims.find((x) => x.id === id);
      if (c?.statement) {
        return c.statement.slice(0, 200);
      }
    }
  }
  return agentFallback;
}