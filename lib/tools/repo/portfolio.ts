import type { ExtractedFile } from "./types";
import { ClockzeroPortfolioSchema } from "./types";

export type Portfolio = {
  products: { id: string; name: string; type?: string }[];
  releases: {
    id: string;
    productId: string;
    version: string;
    path: string;
    releasedAt?: string;
  }[];
};

export function readPortfolio(
  files: ExtractedFile[],
  owner: string,
  repo: string,
  sha: string,
): Portfolio {
  const clock = files.find((f) => f.path === "clockzero.json");
  if (clock) {
    try {
      const parsed = ClockzeroPortfolioSchema.parse(JSON.parse(clock.content));
      return {
        products: parsed.products,
        releases: parsed.releases.map((r) => ({
          id: r.id,
          productId: r.productId,
          version: r.version,
          path: r.path ?? "",
          releasedAt: r.releasedAt,
        })),
      };
    } catch {
      /* fall through */
    }
  }
  const productId = `${owner}-${repo}`;
  const sha7 = sha.slice(0, 7);
  return {
    products: [{ id: productId, name: repo }],
    releases: [
      {
        id: `${repo}@${sha7}`,
        productId,
        version: sha7,
        path: "",
      },
    ],
  };
}

export function filesForRelease(
  files: ExtractedFile[],
  releasePath: string,
): ExtractedFile[] {
  if (!releasePath) return files;
  const prefix = releasePath.endsWith("/") ? releasePath : `${releasePath}/`;
  return files
    .filter((f) => f.path === releasePath || f.path.startsWith(prefix))
    .map((f) =>
      f.path.startsWith(prefix)
        ? { path: f.path.slice(prefix.length), content: f.content }
        : f,
    );
}