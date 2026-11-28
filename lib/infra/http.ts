import type { z } from "zod";

export type HttpFetchError = "timeout" | "upstream";

export type HttpFetchResult<T> =
  | { ok: true; data: T; status: number }
  | { ok: false; error: HttpFetchError; message: string; status?: number };

export type FetchJsonOptions<T> = {
  schema: z.ZodType<T>;
  timeoutMs?: number;
  retries?: number;
  init?: RequestInit;
};

const DEFAULT_TIMEOUT_MS = 8000;

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

export async function fetchJson<T>(
  url: string,
  options: FetchJsonOptions<T>,
): Promise<HttpFetchResult<T>> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const retries = options.retries ?? 1;
  let lastMessage = "Request failed";

  for (let attempt = 0; attempt <= retries; attempt++) {
    if (attempt > 0) {
      await sleep(250 * 2 ** attempt);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const res = await fetch(url, {
        ...options.init,
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (!res.ok) {
        lastMessage = `HTTP ${res.status}`;
        if (attempt < retries) continue;
        return {
          ok: false,
          error: "upstream",
          message: lastMessage,
          status: res.status,
        };
      }

      let body: unknown;
      try {
        body = await res.json();
      } catch {
        lastMessage = "Invalid JSON response";
        if (attempt < retries) continue;
        return { ok: false, error: "upstream", message: lastMessage, status: res.status };
      }

      const parsed = options.schema.safeParse(body);
      if (!parsed.success) {
        lastMessage = "Response failed schema validation";
        if (attempt < retries) continue;
        return { ok: false, error: "upstream", message: lastMessage, status: res.status };
      }

      return { ok: true, data: parsed.data, status: res.status };
    } catch (err) {
      clearTimeout(timer);
      if (err instanceof Error && err.name === "AbortError") {
        lastMessage = "Request timed out";
        if (attempt < retries) continue;
        return { ok: false, error: "timeout", message: lastMessage };
      }
      lastMessage =
        err instanceof Error ? err.message : "Unknown network error";
      if (attempt < retries) continue;
      return { ok: false, error: "upstream", message: lastMessage };
    }
  }

  return { ok: false, error: "upstream", message: lastMessage };
}