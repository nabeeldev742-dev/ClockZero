import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("demo data counts", () => {
  it("portfolio has 3 products, 6 releases", () => {
    const portfolio = JSON.parse(
      readFileSync(join(process.cwd(), "data", "portfolio.json"), "utf8"),
    ) as {
      products: unknown[];
      releases: unknown[];
    };
    expect(portfolio.products).toHaveLength(3);
    expect(portfolio.releases).toHaveLength(6);
  });

  it("14 SBOM components across 6 files", () => {
    const dir = join(process.cwd(), "data", "sbom");
    const files = readdirSync(dir).filter((f) => f.endsWith(".cdx.json"));
    expect(files).toHaveLength(6);
    let total = 0;
    for (const f of files) {
      const bom = JSON.parse(readFileSync(join(dir, f), "utf8")) as {
        components: unknown[];
      };
      total += bom.components.length;
    }
    expect(total).toBe(14);
  });

  it("fleet has 6 release totals", () => {
    const fleet = JSON.parse(
      readFileSync(join(process.cwd(), "data", "fleet.json"), "utf8"),
    ) as { releases: unknown[] };
    expect(fleet.releases).toHaveLength(6);
  });
});