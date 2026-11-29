import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const pkg = JSON.parse(readFileSync("package.json", "utf8")) as {
  name: string;
  repository?: { url?: string };
};
const mod = JSON.parse(readFileSync("module.json", "utf8")) as {
  id: string;
  esmodules: string[];
  styles: string[];
  socket: boolean;
  compatibility: { minimum: string; verified: string; maximum: string };
  url: string;
  manifest: string;
  download: string;
  readme: string;
  bugs: string;
};

describe("package/module metadata consistency", () => {
  it("shares the module id with package name", () => {
    expect(mod.id).toBe(pkg.name);
  });

  it("declares built entrypoints and socket", () => {
    expect(mod.esmodules).toEqual(["dist/invisi-rolls.js"]);
    expect(mod.styles).toEqual(["dist/invisi-rolls.css"]);
    expect(mod.socket).toBe(true);
  });

  it("declares compatibility fields", () => {
    expect(mod.compatibility.minimum).toMatch(/^\d+$/);
    expect(mod.compatibility.verified).toMatch(/^\d+/);
    expect(mod.compatibility.maximum).toMatch(/^\d+$/);
  });

  it("points package and module at the same repository", () => {
    const repo = "https://github.com/LewisIsWorking/invisi-rolls";
    expect(pkg.repository?.url).toContain(repo);
    expect(mod.url).toBe(repo);
    expect(mod.manifest).toBe(`${repo}/releases/latest/download/module.json`);
    expect(mod.download).toBe(`${repo}/releases/latest/download/module.zip`);
    expect(mod.readme).toBe(`${repo}/blob/main/README.md`);
    expect(mod.bugs).toBe(`${repo}/issues`);
  });
});
