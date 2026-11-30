import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('.gitignore', () => {
  it('ignores generated build and dependency directories', () => {
    const text = readFileSync('.gitignore', 'utf8');
    expect(text).toMatch(/^node_modules\/?$/m);
    expect(text).toMatch(/^dist\/?$/m);
    expect(text).toMatch(/^coverage\/?$/m);
  });
});