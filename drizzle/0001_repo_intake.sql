ALTER TABLE "runs" ADD COLUMN IF NOT EXISTS "config" jsonb;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "repo_files" (
	"repo" text NOT NULL,
	"sha" text NOT NULL,
	"path" text NOT NULL,
	"content" text NOT NULL,
	CONSTRAINT "repo_files_repo_sha_path_pk" PRIMARY KEY("repo","sha","path")
);