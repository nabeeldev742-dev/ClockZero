import { config } from "dotenv";
import { generateText, isStepCount, Output, tool } from "ai";
import { z } from "zod";

import {
  createLlmClients,
  MODEL_IDS,
  type LlmEnv,
  type ModelSlot,
} from "../lib/infra/llm-core";

config({ path: ".env.local" });

type ResultRow = {
  test: string;
  model: string;
  pass: boolean;
  promptTokens: number;
  completionTokens: number;
  detail: string;
};

function loadLlmEnv(): LlmEnv {
  const baseURL = process.env.LITELLM_BASE_URL;
  const apiKey = process.env.LITELLM_API_KEY;
  if (!baseURL || !apiKey) {
    console.error(
      "FAIL: Set LITELLM_BASE_URL and LITELLM_API_KEY in .env.local (values are not printed).",
    );
    process.exit(1);
  }
  return { baseURL, apiKey };
}

async function fetchModelIds(env: LlmEnv): Promise<string[]> {
  const base = env.baseURL.replace(/\/$/, "");
  const res = await fetch(`${base}/models`, {
    headers: { Authorization: `Bearer ${env.apiKey}` },
  });
  if (!res.ok) {
    return [`(HTTP ${res.status})`];
  }
  const body: unknown = await res.json();
  if (
    typeof body === "object" &&
    body !== null &&
    "data" in body &&
    Array.isArray((body as { data: unknown }).data)
  ) {
    return (body as { data: { id?: string }[] }).data
      .map((m) => m.id)
      .filter((id): id is string => typeof id === "string");
  }
  return ["(unexpected /models shape)"];
}

const smokeSchema = z.object({
  answer: z.string(),
  confidence: z.enum(["high", "low"]),
});

async function runGenerateText(
  models: ReturnType<typeof createLlmClients>,
  slot: ModelSlot,
): Promise<ResultRow> {
  try {
    const { text, usage } = await generateText({
      model: models[slot],
      prompt: "Reply with the word OK",
      temperature: 0,
      maxOutputTokens: 20,
    });
    const pass = text.toUpperCase().includes("OK");
    return {
      test: "generateText",
      model: slot,
      pass,
      promptTokens: usage?.inputTokens ?? 0,
      completionTokens: usage?.outputTokens ?? 0,
      detail: pass ? "OK in reply" : `Reply: ${text.slice(0, 60)}`,
    };
  } catch (err) {
    return {
      test: "generateText",
      model: slot,
      pass: false,
      promptTokens: 0,
      completionTokens: 0,
      detail: err instanceof Error ? err.message : String(err),
    };
  }
}

async function runGenerateObject(
  models: ReturnType<typeof createLlmClients>,
  slot: ModelSlot,
): Promise<ResultRow> {
  try {
    const { output: object, usage } = await generateText({
      model: models[slot],
      output: Output.object({ schema: smokeSchema }),
      prompt:
        'Respond with answer "structured" and confidence "high" only.',
      temperature: 0,
      maxOutputTokens: 100,
    });
    const pass =
      object.answer.length > 0 &&
      (object.confidence === "high" || object.confidence === "low");
    return {
      test: "structured output",
      model: slot,
      pass,
      promptTokens: usage?.inputTokens ?? 0,
      completionTokens: usage?.outputTokens ?? 0,
      detail: pass ? JSON.stringify(object) : "Invalid object",
    };
  } catch (err) {
    return {
      test: "structured output",
      model: slot,
      pass: false,
      promptTokens: 0,
      completionTokens: 0,
      detail: err instanceof Error ? err.message : String(err),
    };
  }
}

/** Fallback for models where the gateway rejects JSON mode: ask for JSON in text, parse, validate with Zod. */
async function runJsonInText(
  models: ReturnType<typeof createLlmClients>,
  slot: ModelSlot,
): Promise<ResultRow> {
  try {
    const { text, usage } = await generateText({
      model: models[slot],
      system:
        'Return ONLY a JSON object, no prose, no code fences. Shape: {"answer": string, "confidence": "high" | "low"}',
      prompt: 'answer = "structured", confidence = "high"',
      temperature: 0,
      maxOutputTokens: 100,
    });
    const cleaned = text.trim().replace(/^```(?:json)?\s*|\s*```$/g, "");
    const parsed = smokeSchema.safeParse(JSON.parse(cleaned));
    return {
      test: "json-in-text",
      model: slot,
      pass: parsed.success,
      promptTokens: usage?.inputTokens ?? 0,
      completionTokens: usage?.outputTokens ?? 0,
      detail: parsed.success ? JSON.stringify(parsed.data) : `Invalid: ${text.slice(0, 60)}`,
    };
  } catch (err) {
    return {
      test: "json-in-text",
      model: slot,
      pass: false,
      promptTokens: 0,
      completionTokens: 0,
      detail: err instanceof Error ? err.message.slice(0, 120) : String(err),
    };
  }
}

async function runToolCall(
  models: ReturnType<typeof createLlmClients>,
): Promise<ResultRow> {
  const add = tool({
    description: "Add two integers.",
    inputSchema: z.object({ a: z.number(), b: z.number() }),
    execute: async ({ a, b }) => a + b,
  });

  try {
    const { text, steps, usage } = await generateText({
      model: models.reason,
      tools: { add },
      stopWhen: isStepCount(3),
      prompt: "What is 2+3? Use the tool.",
      temperature: 0,
      maxOutputTokens: 200,
    });
    const toolCalled = steps.some(
      (step) => (step.toolCalls?.length ?? 0) > 0,
    );
    const pass = toolCalled && text.includes("5");
    return {
      test: "tool calling",
      model: "reason",
      pass,
      promptTokens: usage?.inputTokens ?? 0,
      completionTokens: usage?.outputTokens ?? 0,
      detail: pass
        ? "add() called and answer mentions 5"
        : `toolCalled=${toolCalled} text=${text.slice(0, 80)}`,
    };
  } catch (err) {
    return {
      test: "tool calling",
      model: "reason",
      pass: false,
      promptTokens: 0,
      completionTokens: 0,
      detail: err instanceof Error ? err.message : String(err),
    };
  }
}

function printTable(rows: ResultRow[]) {
  console.log("");
  console.log("Smoke summary");
  console.log(
    "TEST".padEnd(18) +
      "MODEL".padEnd(10) +
      "PASS".padEnd(6) +
      "IN".padEnd(8) +
      "OUT".padEnd(8) +
      "DETAIL",
  );
  for (const row of rows) {
    console.log(
      row.test.padEnd(18) +
        row.model.padEnd(10) +
        (row.pass ? "PASS" : "FAIL").padEnd(6) +
        String(row.promptTokens).padEnd(8) +
        String(row.completionTokens).padEnd(8) +
        row.detail,
    );
  }
}

/** LiteLLM's own spend meter for this key. Prints numbers only, never the key. */
async function printBudget(env: LlmEnv) {
  const root = env.baseURL.replace(/\/v1\/?$/, "");
  try {
    const res = await fetch(`${root}/key/info`, {
      headers: { Authorization: `Bearer ${env.apiKey}` },
    });
    if (!res.ok) {
      console.log(`\nBudget: /key/info not available (HTTP ${res.status})`);
      return;
    }
    const body = (await res.json()) as { info?: { spend?: number; max_budget?: number | null } };
    const spend = body.info?.spend;
    const max = body.info?.max_budget;
    console.log(
      `\nBudget: spent $${spend?.toFixed(4) ?? "?"} of $${max ?? "?"}` +
        (typeof spend === "number" && typeof max === "number"
          ? ` (remaining $${(max - spend).toFixed(4)})`
          : ""),
    );
  } catch {
    console.log("\nBudget: /key/info request failed");
  }
}

async function main() {
  const env = loadLlmEnv();
  const models = createLlmClients(env);
  const rows: ResultRow[] = [];

  for (const slot of ["reason", "fast"] as const) {
    rows.push(await runGenerateText(models, slot));
  }
  for (const slot of ["reason", "fast"] as const) {
    rows.push(await runGenerateObject(models, slot));
  }
  rows.push(await runJsonInText(models, "reason"));
  rows.push(await runToolCall(models));

  const modelFailures = rows.some(
    (r) => !r.pass && /model|404|not found/i.test(r.detail),
  );
  if (modelFailures) {
    console.log("\nModel lookup failed — available ids from GET /models:");
    const ids = await fetchModelIds(env);
    for (const id of ids) {
      console.log(`  - ${id}`);
    }
    console.log(`\nConfigured: reason=${MODEL_IDS.reason} fast=${MODEL_IDS.fast}`);
  }

  printTable(rows);
  await printBudget(env);

  const allPass = rows.every((r) => r.pass);
  process.exit(allPass ? 0 : 1);
}

main();