import type { ChainEvent } from "./events";
import type { ApiEventsPayload } from "./ui-types";

export const REPLAY_SCENARIOS = ["log4shell", "no-false-alarm"] as const;
export type ReplayScenarioId = (typeof REPLAY_SCENARIOS)[number];

export function isReplayScenario(id: string): id is ReplayScenarioId {
  return (REPLAY_SCENARIOS as readonly string[]).includes(id);
}

/** Recorded from a finished live run; playback uses `snapshot` + progressive `events`. */
export type ReplayRecording = {
  version: 1;
  scenario: ReplayScenarioId;
  recordedAt: string;
  sourceRunId: string;
  events: ChainEvent[];
  snapshot: Omit<ApiEventsPayload, "events">;
  exports?: {
    csaf: unknown;
    evidencePack: unknown;
  };
};