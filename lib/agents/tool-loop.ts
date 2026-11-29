import { generateText, isStepCount } from "ai";
import type { LanguageModel, ToolSet } from "ai";

import {
  MAX_OUTPUT_TOKENS,
  PRICE_PER_MTOK,
  type ModelSlot,
} from "@/lib/infra/llm-core";

export type ToolLoopTransport = (req: {
  agentId: string;
  promptHash: string;
}) => Promise<{
  text: string;
  steps: { toolCalls?: { toolName: string; input: unknown }[] }[];
  ledger?: LedgerEntry[];
  inputTokens: number;
  outputTokens: number;
}>;

export type RunToolLoopOptions = {
  agentId: string;
  model?: LanguageModel;
  modelSlot: ModelSlot;
  tools: ToolSet;
  system: string;
  prompt: string;
  maxSteps?: number;
  transport?: ToolLoopTransport;
  onStep?: (payload: {
    toolName: string;
    input: unknown;
    output: unknown;
  }) => void;
};

/** One evidence id produced by a tool call during the loop, with what produced it and what it showed. */
export type LedgerEntry = {
  id: string;
  tool: string;
  input: unknown;
  excerpt?: string;
};

const LEDGER_EXCERPT_CHARS = 1500;

/** The content a tool returned, so the final structured call can see what it cites (code lines verbatim). */
function excerptOf(output: unknown): string | undefined {
  const data = (output as { data?: unknown } | undefined)?.data;
  if (data === undefined) return undefined;
  const lines = (data as { lines?: unknown }).lines;
  const text = Array.isArray(lines) ? lines.join("\n") : JSON.stringify(data);
  return text.length > LEDGER_EXCERPT_CHARS
    ? `${text.slice(0, LEDGER_EXCERPT_CHARS)} …(truncated)`
    : text;
}

/**
 * Lines for the final structured prompt: the ONLY evidence ids the agent may cite.
 * Without this the final call sees just the loop's closing text and may cite ids that do not exist.
 */
export function formatEvidenceLedger(ledger: LedgerEntry[]): string {
  if (ledger.length === 0)
    return "No evidence was collected. Use vex `under_investigation` / low confidence.";
  return [
    "Evidence IDs collected by your tool calls. Cite only evidence ids listed in this prompt; never invent one:",
    // Live run 28 Nov: with ids only, the Investigator answered "I can't confirm those contents from my own tool
    // output" and returned under_investigation. Each id now carries what the tool returned.
    ...ledger.map(
      (e) =>
        `- ${e.id} ← ${e.tool} ${JSON.stringify(e.input)}` +
        (e.excerpt ? `\n<data>\n${e.excerpt}\n</data>` : ""),
    ),
  ].join("\n");
}

const LOOP_TIMEOUT_MS = 45_000; // hard stop: stay inside Vercel's 60 s step limit (§11.2)
/**
 * Soft budget: after any tool step past this point the loop ends gracefully and the agent writes its answer from
 * what it gathered (`under_investigation` if insufficient). Live run 29 Nov: on spring-petclinic (larger than the
 * demo apps) the Investigator hit the hard stop twice and lost all its reading.
 */
const LOOP_SOFT_BUDGET_MS = 25_000;

export async function runToolLoop(options: RunToolLoopOptions): Promise<{
  text: string;
  steps: { toolCalls?: { toolName: string; input: unknown }[] }[];
  ledger: LedgerEntry[];
  usage: { tokensIn: number; tokensOut: number; usd: number };
}> {
  const maxSteps = options.maxSteps ?? 8;

  if (options.transport) {
    const res = await options.transport({
      agentId: options.agentId,
      promptHash: options.prompt.slice(0, 64),
    });
    const tokensIn = res.inputTokens;
    const tokensOut = res.outputTokens;
    const price = PRICE_PER_MTOK[options.modelSlot];
    return {
      text: res.text,
      steps: res.steps,
      ledger: res.ledger ?? [],
      usage: {
        tokensIn,
        tokensOut,
        usd:
          (tokensIn / 1_000_000) * price.input +
          (tokensOut / 1_000_000) * price.output,
      },
    };
  }

  if (!options.model) {
    throw new Error("runToolLoop requires transport or model");
  }
  const loopStarted = Date.now();
  const { text, steps, usage } = await generateText({
    model: options.model,
    tools: options.tools,
    system: options.system,
    prompt: options.prompt,
    temperature: 0,
    maxOutputTokens: MAX_OUTPUT_TOKENS[options.modelSlot],
    stopWhen: [isStepCount(maxSteps), () => Date.now() - loopStarted > LOOP_SOFT_BUDGET_MS],
    abortSignal: AbortSignal.timeout(LOOP_TIMEOUT_MS),
  });

  const ledger: LedgerEntry[] = [];
  for (const step of steps) {
    for (const result of step.toolResults ?? []) {
      options.onStep?.({
        toolName: result.toolName,
        input: result.input,
        output: result.output,
      });
      const ids = (result.output as { evidenceIds?: unknown } | undefined)
        ?.evidenceIds;
      if (Array.isArray(ids)) {
        for (const id of ids) {
          if (typeof id === "string") {
            ledger.push({
              id,
              tool: result.toolName,
              input: result.input,
              excerpt: excerptOf(result.output),
            });
          }
        }
      }
    }
  }

  const tokensIn = usage?.inputTokens ?? 0;
  const tokensOut = usage?.outputTokens ?? 0;
  const price = PRICE_PER_MTOK[options.modelSlot];
  return {
    text,
    steps,
    ledger,
    usage: {
      tokensIn,
      tokensOut,
      usd:
        (tokensIn / 1_000_000) * price.input +
        (tokensOut / 1_000_000) * price.output,
    },
  };
}
