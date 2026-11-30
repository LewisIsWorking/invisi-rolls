import { readFileSync } from 'node:fs';
import { compare } from '../src/upstream.ts';
import { describe, expect, it } from 'vitest';

const baseline = JSON.parse(readFileSync('docs/upstream.json', 'utf8')) as {
  foundry: string; pf2e: string; sf2e: string; checked: string;
};
const doc = readFileSync('docs/LIVE-CHECK.md', 'utf8');
const match = doc.match(/^(\d{4}-\d{2}-\d{2}):.*Foundry (\d+\.\d+), PF2e (\d+\.\d+\.\d+) and SF2e (\d+\.\d+\.\d+)/m);
const mod = JSON.parse(readFileSync('module.json', 'utf8')) as { compatibility: { verified: string } };

describe('live-check doc and verified baseline', () => {
  it('has a parseable latest-verified line', () => {
    expect(match).not.toBeNull();
  });

  it('agrees with docs/upstream.json on versions and date', () => {
    expect(match?.[1]).toBe(baseline.checked);
    expect(match?.[2]).toBe(baseline.foundry);
    expect(match?.[3]).toBe(baseline.pf2e);
    expect(match?.[4]).toBe(baseline.sf2e);
  });

  it('keeps the compatibility badge at or ahead of the last live-checked Foundry', () => {
    expect(compare(mod.compatibility.verified, baseline.foundry)).toBeGreaterThanOrEqual(0);
  });
});