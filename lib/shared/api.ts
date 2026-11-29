import { z } from "zod";

const CveSchema = z.string().regex(/^CVE-\d{4}-\d{4,}$/);

export const CreateRunDemoBody = z.object({
  scenario: z.enum(["log4shell", "no-false-alarm"]),
  mode: z.enum(["live", "replay"]),
});

export const CreateRunRepoBody = z.object({
  mode: z.literal("live"),
  repoUrl: z.string().url(),
  cve: CveSchema,
  ref: z.string().optional(),
});

export const CreateRunBody = z.union([CreateRunDemoBody, CreateRunRepoBody]);

/** Free pre-scan (no AI): which actively exploited (CISA KEV) CVEs does this repo carry? */
export const RepoScanBody = z.object({ repoUrl: z.string().url().max(300) });

export type RepoScanFinding = {
  cve: string;
  kevDateAdded?: string;
  knownRansomware?: string;
  summary?: string;
  /** Where it was found: purl plus build-file location when known. */
  packages: { purl: string; file?: string; line?: number; via: string[] }[];
};

export type RepoScanResult = {
  owner: string;
  repo: string;
  sha: string;
  permalinkBase: string;
  components: number;
  /** Actively exploited CVEs (KEV), most recently added first. Investigate these. */
  exploited: RepoScanFinding[];
  /** Known CVEs present but NOT on KEV: normal patching, no CRA 24 h clock. */
  otherKnownCves: number;
  /** Dependencies whose version could not be resolved: a clean result is then not a proof. */
  resolutionGaps: number;
  warnings: string[];
};

export const EventsQuery = z.object({
  after: z.coerce.number().int().min(0).optional(),
});

export const ApproveBody = z.object({
  reportId: z.string().uuid(),
  approverName: z.string().min(2).max(60),
});

export const ConfirmBody = z.object({
  field: z.enum(["awareness", "fix_available"]),
  at: z.string().min(10),
  confirmedBy: z.string().min(2).max(60),
});

export const ExportQuery = z.object({
  type: z.enum(["csaf", "evidence-pack"]),
});

export const RunIdParam = z.string().uuid();