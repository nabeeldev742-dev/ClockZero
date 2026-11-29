CREATE TABLE "repo_files" (
	"repo" text NOT NULL,
	"sha" text NOT NULL,
	"path" text NOT NULL,
	"content" text NOT NULL,
	CONSTRAINT "repo_files_repo_sha_path_pk" PRIMARY KEY("repo","sha","path")
);
--> statement-breakpoint
ALTER TABLE "runs" ADD COLUMN "config" jsonb;