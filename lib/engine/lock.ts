/** §12.2 step 1 — lock TTL aligned with API maxDuration. */
export const RUN_LOCK_SECONDS = 60;

export function lockExpiresAtIso(from = new Date()): string {
  const d = new Date(from.getTime() + RUN_LOCK_SECONDS * 1000);
  return d.toISOString();
}

export function isLockHeld(lockUntil: string | null, now = new Date()): boolean {
  if (!lockUntil) return false;
  return new Date(lockUntil).getTime() > now.getTime();
}