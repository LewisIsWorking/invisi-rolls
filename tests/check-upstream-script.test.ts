import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as {
  scripts: Record<string, string>;
};

describe('check-upstream script surface', () => {
  it('is wired to the upstream watch script and baseline file', () => {
    expect(pkg.scripts['check:upstream']).toBe('node scripts/check-upstream.ts');
    const source = readFileSync('scripts/check-upstream.ts', 'utf8');
    expect(source).toContain("docs/upstream.json");
  });
});