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