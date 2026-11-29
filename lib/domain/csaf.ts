import type { Justification, VexStatus } from "@/lib/shared/schemas";

export type CsafReleaseEntry = {
  releaseId: string;
  productId: string;
  productName: string;
  version: string;
  vex: VexStatus;
  justification?: Justification;
};

export type CsafBuildInput = {
  documentId: string;
  publisherName: string;
  vendor: string;
  cve: string;
  title: string;
  currentRevisionDate: string;
  initialRevisionDate: string;
  releases: CsafReleaseEntry[];
};

type ProductStatusKey =
  | "known_affected"
  | "known_not_affected"
  | "fixed"
  | "under_investigation";

function bucketForVex(vex: VexStatus): ProductStatusKey {
  switch (vex) {
    case "affected":
      return "known_affected";
    case "not_affected":
      return "known_not_affected";
    case "fixed":
      return "fixed";
    case "under_investigation":
      return "under_investigation";
    default: {
      const _exhaustive: never = vex;
      return _exhaustive;
    }
  }
}

export type CsafVexDocument = {
  document: {
    category: "csaf_vex";
    title: string;
    tracking: {
      id: string;
      version: string;
      revision_history: { number: string; date: string; summary: string }[];
      status: "draft";
      current_release_date: string;
      initial_release_date: string;
      generator: { engine: { name: string; version: string } };
    };
    publisher: { category: string; name: string };
  };
  product_tree: {
    branches: {
      category: "vendor";
      name: string;
      branches: {
        category: "product";
        name: string;
        product: { product_id: string; name: string };
        branches: {
          category: "product_version";
          name: string;
          product: { product_id: string; name: string };
        }[];
      }[];
    }[];
  };
  vulnerabilities: {
    cve: string;
    product_status: Record<ProductStatusKey, string[]>;
    flags?: { label: string; product_ids: string[]; group_names?: string[] }[];
  }[];
};

export function buildCsafVex(input: CsafBuildInput): CsafVexDocument {
  const productIds = new Set(input.releases.map((r) => r.productId));
  const products = [...productIds].map((pid) => {
    const sample = input.releases.find((r) => r.productId === pid);
    return { id: pid, name: sample?.productName ?? pid };
  });

  const productBranches = products.map((p) => ({
    category: "product" as const,
    name: p.name,
    product: { product_id: `vendor:${input.vendor}/${p.id}`, name: p.name },
    branches: input.releases
      .filter((r) => r.productId === p.id)
      .map((r) => ({
        category: "product_version" as const,
        name: `${p.name} ${r.version}`,
        product: {
          product_id: `vendor:${input.vendor}/${r.productId}:${r.version}`,
          name: `${p.name} ${r.version}`,
        },
      })),
  }));

  const status: Record<ProductStatusKey, string[]> = {
    known_affected: [],
    known_not_affected: [],
    fixed: [],
    under_investigation: [],
  };

  const flags: CsafVexDocument["vulnerabilities"][0]["flags"] = [];

  for (const rel of input.releases) {
    const pid = `vendor:${input.vendor}/${rel.productId}:${rel.version}`;
    const bucket = bucketForVex(rel.vex);
    status[bucket].push(pid);
    if (rel.vex === "not_affected" && rel.justification) {
      flags.push({
        label: rel.justification,
        product_ids: [pid],
      });
    }
  }

  return {
    document: {
      category: "csaf_vex",
      title: input.title,
      tracking: {
        id: input.documentId,
        version: "1",
        revision_history: [
          {
            number: "1",
            date: input.initialRevisionDate,
            summary: "Initial VEX draft from ClockZero",
          },
        ],
        status: "draft",
        current_release_date: input.currentRevisionDate,
        initial_release_date: input.initialRevisionDate,
        generator: {
          engine: { name: "ClockZero", version: "0.1.0" },
        },
      },
      publisher: {
        category: "vendor",
        name: input.publisherName,
      },
    },
    product_tree: {
      branches: [
        {
          category: "vendor",
          name: input.vendor,
          branches: productBranches,
        },
      ],
    },
    vulnerabilities: [
      {
        cve: input.cve,
        product_status: status,
        ...(flags.length > 0 ? { flags } : {}),
      },
    ],
  };
}

export function allReleasesInExactlyOneBucket(
  doc: CsafVexDocument,
  releaseProductIds: string[],
): boolean {
  const counts = new Map<string, number>();
  const vuln = doc.vulnerabilities[0];
  if (!vuln) return false;
  for (const ids of Object.values(vuln.product_status)) {
    for (const id of ids) {
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  }
  for (const id of releaseProductIds) {
    if ((counts.get(id) ?? 0) !== 1) return false;
  }
  return true;
}