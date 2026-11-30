import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('LIVE-CHECK.md commands', () => {
  it('documents the system and DSN live-check scripts', () => {
    const doc = readFileSync('docs/LIVE-CHECK.md', 'utf8');
    expect(doc).toContain('check:live:pf2e');
    expect(doc).toContain('check:live:dsn');
  });
});