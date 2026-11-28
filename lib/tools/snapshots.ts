import { readFileSync } from "node:fs";
import { join } from "node:path";

export function readSnapshot<T>(fileName: string): T {
  const path = join(process.cwd(), "data", "snapshots", fileName);
  return JSON.parse(readFileSync(path, "utf8")) as T;
}