import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('README live-check entry point', () => {
  it('links to docs/LIVE-CHECK.md', () => {
    expect(readFileSync('README.md', 'utf8')).toContain('docs/LIVE-CHECK.md');
  });
});