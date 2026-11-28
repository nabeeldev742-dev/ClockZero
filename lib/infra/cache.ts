import { and, eq, gt } from "drizzle-orm";

import { getDb } from "@/lib/infra/db/client";
import { intelCache } from "@/lib/infra/db/schema";

const TTL_MS = 6 * 60 * 60 * 1000;

export interface IntelCacheStore {
  get<T>(key: string): Promise<T | null>;
  set(key: string, body: unknown): Promise<void>;
}

export class DbIntelCache implements IntelCacheStore {
  async get<T>(key: string): Promise<T | null> {
    const db = getDb();
    const cutoff = new Date(Date.now() - TTL_MS).toISOString();
    const rows = await db
      .select()
      .from(intelCache)
      .where(and(eq(intelCache.key, key), gt(intelCache.fetchedAt, cutoff)))
      .limit(1);
    const row = rows[0];
    if (!row) return null;
    return row.body as T;
  }

  async set(key: string, body: unknown): Promise<void> {
    const db = getDb();
    await db
      .insert(intelCache)
      .values({
        key,
        body,
        fetchedAt: new Date().toISOString(),
      })
      .onConflictDoUpdate({
        target: intelCache.key,
        set: {
          body,
          fetchedAt: new Date().toISOString(),
        },
      });
  }
}

export class MemoryIntelCache implements IntelCacheStore {
  private store = new Map<string, { body: unknown; fetchedAt: number }>();

  constructor(private ttlMs: number = TTL_MS) {}

  async get<T>(key: string): Promise<T | null> {
    const row = this.store.get(key);
    if (!row) return null;
    if (Date.now() - row.fetchedAt > this.ttlMs) {
      this.store.delete(key);
      return null;
    }
    return row.body as T;
  }

  async set(key: string, body: unknown): Promise<void> {
    this.store.set(key, { body, fetchedAt: Date.now() });
  }

  clear(): void {
    this.store.clear();
  }
}

let defaultCache: IntelCacheStore | undefined;

export function getIntelCache(): IntelCacheStore {
  if (!defaultCache) {
    defaultCache = new DbIntelCache();
  }
  return defaultCache;
}

export function setIntelCacheForTests(cache: IntelCacheStore): void {
  defaultCache = cache;
}