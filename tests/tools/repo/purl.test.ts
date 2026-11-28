import { describe, expect, it } from "vitest";

import { toPurl } from "@/lib/tools/repo/purl";

describe("toPurl", () => {
  it("encodes maven coordinates", () => {
    expect(
      toPurl(
        "maven",
        "org.apache.logging.log4j:log4j-core",
        "2.14.1",
      ),
    ).toBe("pkg:maven/org.apache.logging.log4j/log4j-core@2.14.1");
  });

  it("encodes scoped npm", () => {
    expect(toPurl("npm", "@scope/pkg", "1.0.0")).toBe(
      "pkg:npm/%40scope/pkg@1.0.0",
    );
  });

  it("encodes pypi lowercase", () => {
    expect(toPurl("pypi", "Django", "4.2")).toBe("pkg:pypi/django@4.2");
  });
});