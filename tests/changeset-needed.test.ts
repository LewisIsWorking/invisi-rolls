import { describe, expect, it } from 'vitest';
import { missingChangeset } from '../src/changeset-needed.ts';

describe('missingChangeset', () => {
  it('a template change with no changeset is missing one', () => {
    expect(missingChangeset(['src/start.ts'])).toBe(true);
  });

  it('a template change with a changeset is fine', () => {
    expect(missingChangeset(['src/start.ts', '.changeset/x.md'])).toBe(false);
  });

  it('the changeset README does not count', () => {
    expect(missingChangeset(['lang/en.json', '.changeset/README.md'])).toBe(true);
  });

  it('tests, docs and workflows need none', () => {
    expect(missingChangeset(['tests/a.test.ts', 'docs/ROADMAP.md', '.github/workflows/ci.yml'])).toBe(false);
  });

  it('build tooling in src needs none', () => {
    expect(missingChangeset(['src/live-check-record.ts'])).toBe(false);
  });

  it('a manifest change needs one', () => {
    expect(missingChangeset(['module.json'])).toBe(true);
  });

  it('an empty diff needs none', () => {
    expect(missingChangeset([])).toBe(false);
  });

  it('module styles need one', () => {
    expect(missingChangeset(['src/styles.css'])).toBe(true);
  });
});
