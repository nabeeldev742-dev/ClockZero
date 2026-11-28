import { and, eq, sql } from "drizzle-orm";

import { getDb } from "./client";
import { repoFiles } from "./schema";

export function repoFilesKey(owner: string, repo: string): string {
  return `${owner}/${repo}`;
}

export async function countRepoFiles(
  repoKey: string,
  sha: string,
): Promise<number> {
  let db;
  try {
    db = getDb();
  } catch {
    return 0;
  }
  const rows = await db
    .select({ path: repoFiles.path })
    .from(repoFiles)
    .where(and(eq(repoFiles.repo, repoKey), eq(repoFiles.sha, sha)));
  return rows.length;
}

export async function upsertRepoFiles(
  repoKey: string,
  sha: string,
  files: { path: string; content: string }[],
): Promise<void> {
  if (files.length === 0) return;
  let db;
  try {
    db = getDb();
  } catch {
    return;
  }
  const chunk = 50;
  for (let i = 0; i < files.length; i += chunk) {
    const slice = files.slice(i, i + chunk);
    await db
      .insert(repoFiles)
      .values(
        slice.map((f) => ({
          repo: repoKey,
          sha,
          path: f.path,
          content: f.content,
        })),
      )
      .onConflictDoUpdate({
        target: [repoFiles.repo, repoFiles.sha, repoFiles.path],
        set: { content: sql`excluded.content` },
      });
  }
}

export async function listRepoFilePaths(
  repoKey: string,
  sha: string,
): Promise<string[]> {
  const db = getDb();
  const rows = await db
    .select({ path: repoFiles.path })
    .from(repoFiles)
    .where(and(eq(repoFiles.repo, repoKey), eq(repoFiles.sha, sha)));
  return rows.map((r) => r.path);
}

export async function readRepoFile(
  repoKey: string,
  sha: string,
  path: string,
): Promise<string | null> {
  const db = getDb();
  const rows = await db
    .select({ content: repoFiles.content })
    .from(repoFiles)
    .where(
      and(
        eq(repoFiles.repo, repoKey),
        eq(repoFiles.sha, sha),
        eq(repoFiles.path, path),
      ),
    )
    .limit(1);
  return rows[0]?.content ?? null;
}