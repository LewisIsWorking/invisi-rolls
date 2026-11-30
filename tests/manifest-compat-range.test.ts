import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const mod = JSON.parse(readFileSync('module.json', 'utf8')) as {
  compatibility: { minimum: string; verified: string; maximum: string };
};

describe('manifest compatibility range', () => {
  it('targets a single Foundry major', () => {
    expect(mod.compatibility.minimum).toBe(mod.compatibility.maximum);
  });
});