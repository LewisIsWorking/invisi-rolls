import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('package listing record', () => {
  it('exists and links to the foundryvtt.com package page', () => {
    const doc = readFileSync('docs/PACKAGE-LISTING.md', 'utf8');
    expect(doc).toContain('foundryvtt.com');
  });
});