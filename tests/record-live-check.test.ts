import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';

const script = fileURLToPath(new URL('../scripts/record-live-check.ts', import.meta.url));
const dirs: string[] = [];

const fixture = (contents = '{"foundry":"14.370","pf2e":"8.7.1","sf2e":"1.7.1","checked":"2026-11-28","note":"old"}\n') => {
  const dir = mkdtempSync(join(tmpdir(), 'record-live-check-'));
  dirs.push(dir);
  mkdirSync(join(dir, 'docs'));
  const file = join(dir, 'docs', 'upstream.json');
  writeFileSync(file, contents);
  return file;
};

const record = (file: string, overrides: Record<string, string> = {}) => spawnSync(process.execPath, [script], {
  cwd: join(file, '..', '..'),
  encoding: 'utf8',
  env: {
    ...process.env,
    FOUNDRY_VERSION: '14.371',
    PF2E_VERSION: '8.7.2',
    SF2E_VERSION: '1.7.2',
    CHECKED: '2026-11-29',
    NOTE: 'C99 and C98 green with the release candidate.',
    ...overrides,
  },
});

afterEach(() => {
  while (dirs.length > 0) rmSync(dirs.pop() as string, { recursive: true, force: true });
});

describe('record-live-check', () => {
  it('writes a validated baseline in the repository JSON format', () => {
    const file = fixture();
    const run = record(file);

    expect(run.status).toBe(0);
    expect(run.stderr).toBe('');
    expect(run.stdout).toContain('Recorded green live check: Foundry 14.371, PF2e 8.7.2, SF2e 1.7.2, checked 2026-11-29.');
    expect(readFileSync(file, 'utf8')).toBe(`${JSON.stringify({
      foundry: '14.371',
      pf2e: '8.7.2',
      sf2e: '1.7.2',
      checked: '2026-11-29',
      note: 'C99 and C98 green with the release candidate.',
    }, null, 2)}\n`);
  });

  it('leaves the last known-good baseline untouched when a version is invalid', () => {
    const file = fixture();
    const before = readFileSync(file, 'utf8');
    const run = record(file, { FOUNDRY_VERSION: '14' });

    expect(run.status).toBe(1);
    expect(run.stderr).toContain('foundry must be a numeric dotted version');
    expect(readFileSync(file, 'utf8')).toBe(before);
  });

  it('fails loudly without rewriting malformed existing JSON', () => {
    const file = fixture('{not json}\n');
    const run = record(file);

    expect(run.status).toBe(1);
    expect(run.stderr).toContain('JSON');
    expect(readFileSync(file, 'utf8')).toBe('{not json}\n');
  });
});
