type Props = {
  mode: string;
  spendUsd: number;
};

export function InvestigationFooter({ mode, spendUsd }: Props) {
  return (
    <footer className="mt-6 border-t border-neutral-200 pt-4 text-xs text-neutral-600 dark:border-neutral-700 dark:text-neutral-400">
      <p>
        Mode: <strong>{mode.toUpperCase()}</strong> · Estimated spend this run: $
        {spendUsd.toFixed(4)}
      </p>
      <p className="mt-1">
        Drafts, not legal advice. Approvals on this public demo are for demonstration
        only.
      </p>
    </footer>
  );
}