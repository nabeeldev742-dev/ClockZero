CREATE TABLE "claims" (
	"run_id" uuid NOT NULL,
	"id" text NOT NULL,
	"org_id" text NOT NULL,
	"agent" text NOT NULL,
	"type" text NOT NULL,
	"cve" text NOT NULL,
	"release_id" text,
	"statement" text NOT NULL,
	"vex" text,
	"justification" text,
	"evidence_ids" text[] NOT NULL,
	"counter_evidence_ids" text[] DEFAULT '{}' NOT NULL,
	"open_questions" text[] DEFAULT '{}' NOT NULL,
	"confidence" text NOT NULL,
	"status" text NOT NULL,
	"superseded_by" text,
	CONSTRAINT "claims_run_id_id_pk" PRIMARY KEY("run_id","id")
);
--> statement-breakpoint
CREATE TABLE "components" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" text NOT NULL,
	"release_id" text NOT NULL,
	"purl" text NOT NULL,
	"name" text NOT NULL,
	"version" text NOT NULL,
	"ecosystem" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "decisions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" text NOT NULL,
	"run_id" uuid NOT NULL,
	"release_id" text NOT NULL,
	"decision" text NOT NULL,
	"rule_row" integer NOT NULL,
	"rationale" text NOT NULL,
	"severe_incident_flag" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" text NOT NULL,
	"run_id" uuid NOT NULL,
	"seq" integer NOT NULL,
	"at" text NOT NULL,
	"agent" text NOT NULL,
	"kind" text NOT NULL,
	"payload" jsonb NOT NULL,
	"prev_hash" text NOT NULL,
	"hash" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "evidence" (
	"run_id" uuid NOT NULL,
	"id" text NOT NULL,
	"org_id" text NOT NULL,
	"kind" text NOT NULL,
	"subject" jsonb NOT NULL,
	"source" jsonb NOT NULL,
	"excerpt" text NOT NULL,
	"location" jsonb,
	"sha256" text,
	"reliability" text NOT NULL,
	"simulated" boolean DEFAULT false NOT NULL,
	"fallback_used" boolean DEFAULT false NOT NULL,
	CONSTRAINT "evidence_run_id_id_pk" PRIMARY KEY("run_id","id")
);
--> statement-breakpoint
CREATE TABLE "fleet" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" text NOT NULL,
	"release_id" text NOT NULL,
	"country" text NOT NULL,
	"units" integer NOT NULL,
	"unit_type" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "intel_cache" (
	"key" text PRIMARY KEY NOT NULL,
	"body" jsonb NOT NULL,
	"fetched_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "orgs" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"kind" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "products" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text NOT NULL,
	"name" text NOT NULL,
	"type" text NOT NULL,
	"eu_markets" text[] NOT NULL
);
--> statement-breakpoint
CREATE TABLE "releases" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text NOT NULL,
	"product_id" text NOT NULL,
	"version" text NOT NULL,
	"released_at" date NOT NULL,
	"support_until" date NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" text NOT NULL,
	"run_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"body_md" text NOT NULL,
	"sentences" jsonb NOT NULL,
	"status" text NOT NULL,
	"approved_by" text,
	"approved_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" text NOT NULL,
	"scenario" text NOT NULL,
	"cve" text NOT NULL,
	"mode" text NOT NULL,
	"status" text NOT NULL,
	"awareness_at" timestamp with time zone,
	"awareness_confirmed_by" text,
	"awareness_confirmed_at" timestamp with time zone,
	"fix_available_at" timestamp with time zone,
	"fix_confirmed_by" text,
	"plan" jsonb,
	"triggers" jsonb,
	"replan_counts" jsonb,
	"step_count" integer DEFAULT 0 NOT NULL,
	"spend_usd" numeric DEFAULT '0' NOT NULL,
	"lock_until" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "usage" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"day" date NOT NULL,
	"ip_hash" text NOT NULL,
	"live_runs" integer DEFAULT 0 NOT NULL,
	"tokens_in" integer DEFAULT 0 NOT NULL,
	"tokens_out" integer DEFAULT 0 NOT NULL,
	"usd_est" numeric DEFAULT '0' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "verdicts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" text NOT NULL,
	"run_id" uuid NOT NULL,
	"target_id" text NOT NULL,
	"verdict" text NOT NULL,
	"reason" text NOT NULL,
	"required_evidence" text
);
--> statement-breakpoint
ALTER TABLE "claims" ADD CONSTRAINT "claims_run_id_runs_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."runs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "components" ADD CONSTRAINT "components_org_id_orgs_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."orgs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "decisions" ADD CONSTRAINT "decisions_run_id_runs_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."runs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_run_id_runs_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."runs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evidence" ADD CONSTRAINT "evidence_run_id_runs_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."runs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fleet" ADD CONSTRAINT "fleet_org_id_orgs_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."orgs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_org_id_orgs_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."orgs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "releases" ADD CONSTRAINT "releases_org_id_orgs_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."orgs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_run_id_runs_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."runs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "runs" ADD CONSTRAINT "runs_org_id_orgs_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."orgs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "verdicts" ADD CONSTRAINT "verdicts_run_id_runs_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."runs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "claims_run_release_idx" ON "claims" USING btree ("run_id","release_id");--> statement-breakpoint
CREATE INDEX "components_release_idx" ON "components" USING btree ("org_id","release_id");--> statement-breakpoint
CREATE UNIQUE INDEX "components_release_purl_unique" ON "components" USING btree ("org_id","release_id","purl");--> statement-breakpoint
CREATE UNIQUE INDEX "decisions_run_release_unique" ON "decisions" USING btree ("run_id","release_id");--> statement-breakpoint
CREATE UNIQUE INDEX "events_run_seq_unique" ON "events" USING btree ("run_id","seq");--> statement-breakpoint
CREATE INDEX "evidence_run_idx" ON "evidence" USING btree ("run_id");--> statement-breakpoint
CREATE INDEX "fleet_release_idx" ON "fleet" USING btree ("org_id","release_id");--> statement-breakpoint
CREATE UNIQUE INDEX "fleet_release_country_unique" ON "fleet" USING btree ("org_id","release_id","country");--> statement-breakpoint
CREATE UNIQUE INDEX "usage_day_ip_unique" ON "usage" USING btree ("day","ip_hash");