import { z } from "zod";

import { AgentId } from "./schemas";

export const EventKind = z.enum([
  "run.created",
  "plan.created",
  "agent.started",
  "tool.called",
  "tool.result",
  "claim.proposed",
  "guard.rejected",
  "audit.verdict",
  "replan.triggered",
  "evidence.injected",
  "decision.changed",
  "clock.started",
  "remediation.verified",
  "release.escalated",
  "report.drafted",
  "report.approved",
  "run.completed",
  "step.failed",
  "run.paused_budget",
]);
export type EventKind = z.infer<typeof EventKind>;

export type ChainEvent = {
  seq: number;
  at: string;
  agent: z.infer<typeof AgentId> | string;
  kind: EventKind;
  payload: Record<string, unknown>;
  prevHash?: string;
  hash?: string;
};

export const ChainEventSchema = z.object({
  seq: z.number().int().positive(),
  at: z.string(),
  agent: z.string(),
  kind: EventKind,
  payload: z.record(z.string(), z.unknown()),
  prevHash: z.string().optional(),
  hash: z.string().optional(),
});