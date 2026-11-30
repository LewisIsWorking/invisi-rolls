import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const scripts = ['scripts/live-check.ts', 'scripts/live-check-pf2e.ts', 'scripts/live-check-dsn.ts'];

describe('live-check scripts exit through summarizeLiveCheck', () => {
  it.each(scripts)('%s imports summarizeLiveCheck and sets process.exitCode', (file) => {
    const source = readFileSync(file, 'utf8');
    expect(source).toMatch(/import\s*\{[^}]*\bsummarizeLiveCheck\b[^}]*\}\s*from\s*['"]\.\.\/src\/live-check-result\.ts['"]/);
    expect(source).toMatch(/summarizeLiveCheck\(/);
    expect(source).toMatch(/process\.exitCode\s*=\s*summary\.exitCode/);
  });
});