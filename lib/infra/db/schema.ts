import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const orgs = pgTable("orgs", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  kind: text("kind").notNull(),
});

export const products = pgTable("products", {
  id: text("id").primaryKey(),
  orgId: text("org_id")
    .notNull()
    .references(() => orgs.id),
  name: text("name").notNull(),
  type: text("type").notNull(),
  euMarkets: text("eu_markets").array().notNull(),
});

export const releases = pgTable("releases", {
  id: text("id").primaryKey(),
  orgId: text("org_id")
    .notNull()
    .references(() => orgs.id),
  productId: text("product_id").notNull(),
  version: text("version").notNull(),
  releasedAt: date("released_at").notNull(),
  supportUntil: date("support_until").notNull(),
});

export const components = pgTable(
  "components",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orgId: text("org_id")
      .notNull()
      .references(() => orgs.id),
    releaseId: text("release_id").notNull(),
    purl: text("purl").notNull(),
    name: text("name").notNull(),
    version: text("version").notNull(),
    ecosystem: text("ecosystem").notNull(),
  },
  (t) => [
    index("components_release_idx").on(t.orgId, t.releaseId),
    uniqueIndex("components_release_purl_unique").on(
      t.orgId,
      t.releaseId,
      t.purl,
    ),
  ],
);

export const fleet = pgTable(
  "fleet",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orgId: text("org_id")
      .notNull()
      .references(() => orgs.id),
    releaseId: text("release_id").notNull(),
    country: text("country").notNull(),
    units: integer("units").notNull(),
    unitType: text("unit_type").notNull(),
  },
  (t) => [
    index("fleet_release_idx").on(t.orgId, t.releaseId),
    uniqueIndex("fleet_release_country_unique").on(
      t.orgId,
      t.releaseId,
      t.country,
    ),
  ],
);

export const repoFiles = pgTable(
  "repo_files",
  {
    repo: text("repo").notNull(),
    sha: text("sha").notNull(),
    path: text("path").notNull(),
    content: text("content").notNull(),
  },
  (t) => [primaryKey({ columns: [t.repo, t.sha, t.path] })],
);

export const runs = pgTable("runs", {
  id: uuid("id").defaultRandom().primaryKey(),
  orgId: text("org_id")
    .notNull()
    .references(() => orgs.id),
  scenario: text("scenario").notNull(),
  cve: text("cve").notNull(),
  mode: text("mode").notNull(),
  status: text("status").notNull(),
  config: jsonb("config"),
  awarenessAt: timestamp("awareness_at", { withTimezone: true, mode: "string" }),
  awarenessConfirmedBy: text("awareness_confirmed_by"),
  awarenessConfirmedAt: timestamp("awareness_confirmed_at", {
    withTimezone: true,
    mode: "string",
  }),
  fixAvailableAt: timestamp("fix_available_at", {
    withTimezone: true,
    mode: "string",
  }),
  fixConfirmedBy: text("fix_confirmed_by"),
  plan: jsonb("plan"),
  triggers: jsonb("triggers"),
  replanCounts: jsonb("replan_counts"),
  stepCount: integer("step_count").notNull().default(0),
  spendUsd: numeric("spend_usd").notNull().default("0"),
  lockUntil: timestamp("lock_until", { withTimezone: true, mode: "string" }),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(),
});

export const events = pgTable(
  "events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orgId: text("org_id").notNull(),
    runId: uuid("run_id")
      .notNull()
      .references(() => runs.id),
    seq: integer("seq").notNull(),
    at: text("at").notNull(),
    agent: text("agent").notNull(),
    kind: text("kind").notNull(),
    payload: jsonb("payload").notNull(),
    prevHash: text("prev_hash").notNull(),
    hash: text("hash").notNull(),
  },
  (t) => [uniqueIndex("events_run_seq_unique").on(t.runId, t.seq)],
);

export const evidence = pgTable(
  "evidence",
  {
    runId: uuid("run_id")
      .notNull()
      .references(() => runs.id),
    id: text("id").notNull(),
    orgId: text("org_id").notNull(),
    kind: text("kind").notNull(),
    subject: jsonb("subject").notNull(),
    source: jsonb("source").notNull(),
    excerpt: text("excerpt").notNull(),
    location: jsonb("location"),
    sha256: text("sha256"),
    reliability: text("reliability").notNull(),
    simulated: boolean("simulated").notNull().default(false),
    fallbackUsed: boolean("fallback_used").notNull().default(false),
  },
  (t) => [
    primaryKey({ columns: [t.runId, t.id] }),
    index("evidence_run_idx").on(t.runId),
  ],
);

export const claims = pgTable(
  "claims",
  {
    runId: uuid("run_id")
      .notNull()
      .references(() => runs.id),
    id: text("id").notNull(),
    orgId: text("org_id").notNull(),
    agent: text("agent").notNull(),
    type: text("type").notNull(),
    cve: text("cve").notNull(),
    releaseId: text("release_id"),
    statement: text("statement").notNull(),
    vex: text("vex"),
    justification: text("justification"),
    evidenceIds: text("evidence_ids").array().notNull(),
    counterEvidenceIds: text("counter_evidence_ids")
      .array()
      .notNull()
      .default([]),
    openQuestions: text("open_questions").array().notNull().default([]),
    confidence: text("confidence").notNull(),
    status: text("status").notNull(),
    supersededBy: text("superseded_by"),
  },
  (t) => [
    primaryKey({ columns: [t.runId, t.id] }),
    index("claims_run_release_idx").on(t.runId, t.releaseId),
  ],
);

export const verdicts = pgTable("verdicts", {
  id: uuid("id").defaultRandom().primaryKey(),
  orgId: text("org_id").notNull(),
  runId: uuid("run_id")
    .notNull()
    .references(() => runs.id),
  targetId: text("target_id").notNull(),
  verdict: text("verdict").notNull(),
  reason: text("reason").notNull(),
  requiredEvidence: text("required_evidence"),
});

export const decisions = pgTable(
  "decisions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orgId: text("org_id").notNull(),
    runId: uuid("run_id")
      .notNull()
      .references(() => runs.id),
    releaseId: text("release_id").notNull(),
    decision: text("decision").notNull(),
    ruleRow: integer("rule_row").notNull(),
    rationale: text("rationale").notNull(),
    severeIncidentFlag: boolean("severe_incident_flag").notNull().default(false),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (t) => [uniqueIndex("decisions_run_release_unique").on(t.runId, t.releaseId)],
);

export const reports = pgTable("reports", {
  id: uuid("id").defaultRandom().primaryKey(),
  orgId: text("org_id").notNull(),
  runId: uuid("run_id")
    .notNull()
    .references(() => runs.id),
  kind: text("kind").notNull(),
  bodyMd: text("body_md").notNull(),
  sentences: jsonb("sentences").notNull(),
  status: text("status").notNull(),
  approvedBy: text("approved_by"),
  approvedAt: timestamp("approved_at", { withTimezone: true, mode: "string" }),
});

export const intelCache = pgTable("intel_cache", {
  key: text("key").primaryKey(),
  body: jsonb("body").notNull(),
  fetchedAt: timestamp("fetched_at", { withTimezone: true, mode: "string" })
    .notNull(),
});

export const usage = pgTable(
  "usage",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    day: date("day").notNull(),
    ipHash: text("ip_hash").notNull(),
    liveRuns: integer("live_runs").notNull().default(0),
    tokensIn: integer("tokens_in").notNull().default(0),
    tokensOut: integer("tokens_out").notNull().default(0),
    usdEst: numeric("usd_est").notNull().default("0"),
  },
  (t) => [uniqueIndex("usage_day_ip_unique").on(t.day, t.ipHash)],
);