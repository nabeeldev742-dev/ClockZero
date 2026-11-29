export function SiteFooter() {
  return (
    <footer className="border-t border-[#141A25]">
      <div className="cz-container flex flex-col gap-3 py-6 text-xs text-cz-muted sm:flex-row sm:items-start sm:justify-between sm:gap-6">
        <span>ClockZero — built for SSI Agent-A-Thon 2026</span>
        <p className="max-w-2xl sm:text-right">
          Nordwerk Heizsysteme GmbH and its fleet and incidents are fictional and
          labelled SIMULATED. Vulnerability data (OSV, CISA KEV, EPSS) is live and
          public. Drafts, not legal advice.
        </p>
      </div>
    </footer>
  );
}