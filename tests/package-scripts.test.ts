import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as {
  scripts: Record<string, string>;
};

describe('package scripts', () => {
  it('exposes the documented check scripts', () => {
    expect(pkg.scripts['check:upstream']).toBe('node scripts/check-upstream.ts');
    expect(pkg.scripts['check:live']).toBe('node scripts/live-check.ts');
    expect(pkg.scripts['check:live:pf2e']).toBe('node scripts/live-check-pf2e.ts');
    expect(pkg.scripts['check:live:dsn']).toBe('node scripts/live-check-dsn.ts');
  });
});
