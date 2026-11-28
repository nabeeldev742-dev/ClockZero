const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function formatEvidenceId(n: number): string {
  return `EV-${String(n).padStart(4, "0")}`;
}

export function formatClaimId(n: number): string {
  return `CL-${String(n).padStart(4, "0")}`;
}

export function parseEvidenceId(id: string): number | null {
  const m = /^EV-(\d{4})$/.exec(id);
  if (!m) return null;
  return Number.parseInt(m[1] ?? "", 10);
}

export function parseClaimId(id: string): number | null {
  const m = /^CL-(\d{4})$/.exec(id);
  if (!m) return null;
  return Number.parseInt(m[1] ?? "", 10);
}

export function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}