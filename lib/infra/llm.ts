import "server-only";

import { createLlmClients, PRICE_PER_MTOK } from "./llm-core";

export { PRICE_PER_MTOK };

export const MODELS = createLlmClients({
  baseURL: process.env.LITELLM_BASE_URL!,
  apiKey: process.env.LITELLM_API_KEY!,
});