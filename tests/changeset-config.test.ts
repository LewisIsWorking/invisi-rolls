import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const config = JSON.parse(readFileSync('.changeset/config.json', 'utf8')) as {
  baseBranch: string;
  changelog: [string, { repo: string }];
};

describe('changeset config', () => {
  it('targets main with the GitHub changelog repo', () => {
    expect(config.baseBranch).toBe('main');
    expect(config.changelog[0]).toBe('@changesets/changelog-github');
    expect(config.changelog[1].repo).toBe('LewisIsWorking/invisi-rolls');
  });
});