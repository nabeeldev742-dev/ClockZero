"use client";

import { useEffect, useState } from "react";

import type { ReplayRecording } from "@/lib/shared/replay-types";
import { InvestigationPageSkeleton } from "@/components/ui/Skeleton";

import { ReplayPlayer } from "./ReplayPlayer";

export function ReplayClient({ scenario }: { scenario: string }) {
  const [recording, setRecording] = useState<ReplayRecording | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetch(`/api/replays/${scenario}`)
      .then(async (r) => {
        if (!r.ok) {
          setError("Recording not found. Run scripts/record-replay.ts when a live run completes.");
          return;
        }
        setRecording((await r.json()) as ReplayRecording);
      })
      .catch(() => setError("Could not load replay file"));
  }, [scenario]);

  if (error) {
    return (
      <p className="p-8 text-sm" role="alert">
        {error}
      </p>
    );
  }
  if (!recording) return <InvestigationPageSkeleton />;
  return (
    <ReplayPlayer
      key={recording.sourceRunId}
      scenario={scenario}
      recording={recording}
    />
  );
}