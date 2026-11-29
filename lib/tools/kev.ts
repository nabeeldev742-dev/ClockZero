import { z } from "zod";

import { fetchJson } from "@/lib/infra/http";

import type { ToolDeps } from "./deps";
import { readSnapshot } from "./snapshots";
import type { ToolResult } from "./types";

const KevFeedSchema = z.object({
  _trimmed: z.boolean().optional(),
  catalogVersion: z.string().optional(),
  dateReleased: z.string().optional(),
  count: z.number().optional(),
  title: z.string().optional(),
  vulnerabilities: z.array(
    z.object({
      cveID: z.string(),
      dateAdded: z.string().optional(),
      knownRansomwareCampaignUse: z.string().optional(),
    }),
  ),
});

export type KevEntry = {
  listed: boolean;
  dateAdded?: string;
  knownRansomware?: string;
};

const KEV_URL =
  "https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json";
const KEV_MAP_CACHE_KEY = "kev:cve-map";

type KevMap = Map<string, z.infer<typeof KevFeedSchema>["vulnerabilities"][0]>;

export async function loadKevMap(
  deps: Pick<ToolDeps, "offline" | "cache">,
): Promise<{ map: KevMap; fallbackUsed: boolean }> {
  if (deps.offline) {
    const feed = readSnapshot<z.infer<typeof KevFeedSchema>>("kev.json");
    return { map: buildMap(feed), fallbackUsed: true };
  }

  const cached = await deps.cache.get<Record<string, z.infer<typeof KevFeedSchema>["vulnerabilities"][0]>>(
    KEV_MAP_CACHE_KEY,
  );
  if (cached) {
    return { map: new Map(Object.entries(cached)), fallbackUsed: false };
  }

  const fetched = await fetchJson(KEV_URL, { schema: KevFeedSchema });
  if (fetched.ok) {
    const map = buildMap(fetched.data);
    await deps.cache.set(KEV_MAP_CACHE_KEY, Object.fromEntries(map));
    return { map, fallbackUsed: false };
  }

  const feed = readSnapshot<z.infer<typeof KevFeedSchema>>("kev.json");
  return { map: buildMap(feed), fallbackUsed: true };
}

function buildMap(
  feed: z.infer<typeof KevFeedSchema>,
): KevMap {
  const map = new Map<string, z.infer<typeof KevFeedSchema>["vulnerabilities"][0]>();
  for (const v of feed.vulnerabilities) {
    map.set(v.cveID, v);
  }
  return map;
}

export async function kevLookup(
  deps: ToolDeps,
  cve: string,
): Promise<ToolResult<KevEntry>> {
  const { map, fallbackUsed } = await loadKevMap(deps);
  const entry = map.get(cve);
  const data: KevEntry = {
    listed: Boolean(entry),
    dateAdded: entry?.dateAdded,
    knownRansomware: entry?.knownRansomwareCampaignUse,
  };

  const evidenceId = deps.sink.add({
    kind: "KEV",
    subject: { cve },
    source: {
      name: "CISA KEV catalog",
      url: KEV_URL,
      retrievedAt: new Date().toISOString(),
    },
    excerpt: JSON.stringify(data),
    reliability: "A",
    simulated: false,
    fallbackUsed: fallbackUsed || undefined,
  });

  return {
    ok: true,
    data,
    evidenceIds: [evidenceId],
    fallbackUsed: fallbackUsed || undefined,
  };
}