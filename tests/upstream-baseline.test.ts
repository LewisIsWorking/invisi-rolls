import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const baseline = JSON.parse(readFileSync('docs/upstream.json', 'utf8')) as Record<string, unknown>;

describe('docs/upstream.json baseline', () => {
  it('records a valid checked baseline', () => {
    expect(baseline['foundry']).toMatch(/^\d+\.\d+$/);
    expect(baseline['pf2e']).toMatch(/^\d+\.\d+\.\d+$/);
    expect(baseline['sf2e']).toMatch(/^\d+\.\d+\.\d+$/);
    expect(baseline['checked']).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(typeof baseline['note']).toBe('string');
    expect((baseline['note'] as string).length).toBeGreaterThan(0);
  });
});