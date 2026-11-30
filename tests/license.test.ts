import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('LICENSE', () => {
  it('exists', () => {
    expect(existsSync('LICENSE')).toBe(true);
  });
});