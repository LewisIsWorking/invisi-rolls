import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const mod = JSON.parse(readFileSync('module.json', 'utf8')) as { esmodules: string[]; styles: string[] };

describe('dist files declared by module.json', () => {
  it('declares esmodules and styles in dist/', () => {
    expect(mod.esmodules.length).toBeGreaterThan(0);
    for (const file of [...mod.esmodules, ...mod.styles]) {
      expect(file.startsWith('dist/')).toBe(true);
    }
  });

  it('declared files exist in dist when dist is present', () => {
    if (!existsSync('dist')) return;
    for (const file of [...mod.esmodules, ...mod.styles]) {
      expect(existsSync(file), `${file} missing from dist`).toBe(true);
    }
  });
});
