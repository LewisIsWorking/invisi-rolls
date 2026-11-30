import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('live-check docs', () => {
  it('documents the record:live-check command', () => {
    expect(readFileSync('README.md', 'utf8')).toContain('record:live-check');
    expect(readFileSync('docs/LIVE-CHECK.md', 'utf8')).toContain('record:live-check');
  });
});