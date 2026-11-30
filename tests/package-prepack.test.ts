import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as {
  scripts: Record<string, string>;
};

describe('package prepack', () => {
  it('builds the library before packing', () => {
    expect(pkg.scripts['prepack']).toBe('npm run build:lib');
  });
});