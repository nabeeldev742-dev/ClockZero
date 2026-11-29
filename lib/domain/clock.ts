export type ClockOutput = {
  earlyWarningDue: string;
  notificationDue: string;
  finalReportDue?: string;
};

const MS_HOUR = 60 * 60 * 1000;
const MS_DAY = 24 * MS_HOUR;

export function compute(
  awarenessAtISO: string,
  fixAvailableAtISO?: string,
): ClockOutput {
  const awareness = new Date(awarenessAtISO);
  const early = new Date(awareness.getTime() + 24 * MS_HOUR);
  const notification = new Date(awareness.getTime() + 72 * MS_HOUR);

  const out: ClockOutput = {
    earlyWarningDue: early.toISOString(),
    notificationDue: notification.toISOString(),
  };

  if (fixAvailableAtISO) {
    // 14 days after the fix is available, counted from awareness when the fix already existed before it
    // (e.g. a later release shipped the fix months earlier). Otherwise the deadline would lie in the past,
    // before the early warning (found by the Auditor in a live run, 28 Nov).
    const start = Math.max(
      new Date(fixAvailableAtISO).getTime(),
      awareness.getTime(),
    );
    out.finalReportDue = new Date(start + 14 * MS_DAY).toISOString();
  }

  return out;
}
