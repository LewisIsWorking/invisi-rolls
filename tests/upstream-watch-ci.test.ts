import { readFileSync, existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * Lightweight CI guard: docs/upstream.json is the live-check baseline the watch compares against,
 * and scripts/check-upstream.ts is the script the daily workflow runs. If either loses its shape,
 * the watch silently stops being useful.
 */

describe('upstream watch CI guard', () => {
  it('docs/upstream.json has the required baseline shape', () => {
    const baseline = JSON.parse(readFileSync('docs/upstream.json', 'utf8')) as Record<string, unknown>;
    for (const key of ['foundry', 'pf2e', 'sf2e', 'checked']) {
      expect(typeof baseline[key], key).toBe('string');
      expect((baseline[key] as string).length).toBeGreaterThan(0);
    }
    expect(String(baseline['foundry'])).toMatch(/^\d+\.\d+/);
    expect(String(baseline['pf2e'])).toMatch(/^\d+\.\d+/);
    expect(String(baseline['sf2e'])).toMatch(/^\d+\.\d+/);
    expect(String(baseline['checked'])).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('upstream watch script exists and wires the baseline to drift detection', () => {
    const script = 'scripts/check-upstream.ts';
    expect(existsSync(script)).toBe(true);
    const src = readFileSync(script, 'utf8');
    expect(src).toContain('docs/upstream.json');
    expect(src).toContain('drift(');
    expect(src).toContain('process.exitCode = 1');
    expect(src).toContain('process.exitCode = 2');
  });
});
