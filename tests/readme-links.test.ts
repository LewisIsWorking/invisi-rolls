import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const readme = readFileSync("README.md", "utf8");
const mod = JSON.parse(readFileSync("module.json", "utf8")) as {
  manifest: string;
  url: string;
};

describe("README links", () => {
  it("uses the latest manifest install URL", () => {
    expect(readme).toContain(mod.manifest);
    expect(readme).not.toMatch(/releases\/download\/v[^/]+\/module\.json/);
  });

  it("links to the module repository", () => {
    expect(readme).toContain(mod.url);
  });
});
