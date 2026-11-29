import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };

describe('verify script order', () => {
  it('runs lint, typecheck, coverage, build and build:lib in order', () => {
    expect(pkg.scripts['verify']).toBe(
      'npm run lint:prose && npm run typecheck && npm run test:coverage && npm run build && node scripts/check-dist.ts && npm run build:lib',
    );
  });
});
