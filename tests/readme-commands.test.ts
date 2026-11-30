import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('README live-check commands', () => {
  it('documents check:upstream and check:live', () => {
    const readme = readFileSync('README.md', 'utf8');
    expect(readme).toContain('check:upstream');
    expect(readme).toContain('check:live');
  });
});