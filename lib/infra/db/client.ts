import { Pool, neonConfig } from "@neondatabase/serverless";
import { drizzle, type NeonDatabase } from "drizzle-orm/neon-serverless";
import ws from "ws";

neonConfig.webSocketConstructor = ws;

let pool: Pool | undefined;
let db: NeonDatabase | undefined;

function getPool(): Pool {
  if (!pool) {
    const url = process.env.DATABASE_URL;
    if (!url) {
      throw new Error("DATABASE_URL is not set");
    }
    // Discard idle connections quickly so a connection the network or server dropped (e.g. during a long LLM
    // call) is not reused; log idle-client errors instead of crashing (unstable network, 28 Nov).
    // Hard limits (live run 29 Nov: after a dropped connection one query hung ~15 min before failing; the engine
    // retry then worked). A failed query is safe to retry: the run lock means half-done steps are never persisted.
    pool = new Pool({
      connectionString: url,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 10_000,
      query_timeout: 20_000,
    });
    pool.on("error", (err: Error) => {
      console.error(`DB pool: idle connection error (${err.message}); a new connection will be opened`);
    });
  }
  return pool;
}

export function getDb(): NeonDatabase {
  if (!db) {
    db = drizzle(getPool());
  }
  return db;
}