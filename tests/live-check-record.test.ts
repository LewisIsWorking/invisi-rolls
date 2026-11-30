import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { liveCheckProblems, mergeLiveCheckRecord, stackReport, type LiveCheckRecord } from '../src/live-check-record.ts';

const record: LiveCheckRecord = {
  foundry: '14.371',
  pf2e: '8.7.2',
  sf2e: '1.7.2',
  checked: '2026-11-29',
  note: 'C99 and C98 green with the release candidate.',
};
const today = '2026-11-29';

describe('liveCheckProblems', () => {
  it('accepts the checked-in baseline and a complete new record', () => {
    const baseline = JSON.parse(readFileSync('docs/upstream.json', 'utf8')) as LiveCheckRecord;
    expect(liveCheckProblems(baseline, baseline.checked)).toEqual([]);
    expect(liveCheckProblems(record, today)).toEqual([]);
  });

  it.each([
    ['foundry', '14'],
    ['pf2e', '8.x.2'],
    ['sf2e', '1.7.2-beta'],
  ] as const)('rejects a malformed %s version', (name, value) => {
    expect(liveCheckProblems({ ...record, [name]: value }, today)).toContain(
      `${name} must be a numeric dotted version (for example 14.371).`,
    );
  });

  it.each([
    ['29-11-2026', 'format'],
    ['2026-13-01', 'month'],
    ['2026-02-30', 'day'],
  ])('rejects an invalid checked date: %s (%s)', (checked) => {
    expect(liveCheckProblems({ ...record, checked }, today)).toContain(
      'checked must be a real UTC calendar date in YYYY-MM-DD format.',
    );
  });

  it('rejects a future check date', () => {
    expect(liveCheckProblems({ ...record, checked: '2026-11-30' }, today)).toContain(
      'checked cannot be in the future (today is 2026-11-29).',
    );
  });

  it('requires a note that says what was checked', () => {
    expect(liveCheckProblems({ ...record, note: '   ' }, today)).toContain('note must describe the green live check.');
  });
});

describe('mergeLiveCheckRecord', () => {
  it('preserves future metadata fields and replaces the five baseline fields', () => {
    expect(mergeLiveCheckRecord({ foundry: '14.370', owner: 'foundry-modules' }, record, today)).toEqual({
      foundry: '14.371',
      pf2e: '8.7.2',
      sf2e: '1.7.2',
      checked: '2026-11-29',
      note: 'C99 and C98 green with the release candidate.',
      owner: 'foundry-modules',
    });
  });

  it.each([null, [], 'not an object'])('rejects a non-object baseline: %j', (current) => {
    expect(() => mergeLiveCheckRecord(current, record, today)).toThrow('docs/upstream.json must contain a JSON object.');
  });

  it('throws every validation problem before merging', () => {
    expect(() => mergeLiveCheckRecord({}, { ...record, foundry: '', note: '' }, today)).toThrow(
      'Invalid live-check record:\nfoundry must be a numeric dotted version (for example 14.371).\nnote must describe the green live check.',
    );
  });
});

describe('stackReport', () => {
  it('fills the PF2e version and leaves the SF2e world to report its own', () => {
    const report = stackReport({ foundry: '14.371', system: 'pf2e', systemVersion: '8.7.2' });
    expect(report).toContain('Live-check stack: Foundry 14.371, pf2e 8.7.2.');
    expect(report).toContain('FOUNDRY_VERSION=14.371 PF2E_VERSION=8.7.2 SF2E_VERSION=<from the SF2e world> \\');
  });

  it('fills the SF2e version and leaves the PF2e world to report its own', () => {
    const report = stackReport({ foundry: '14.371', system: 'sf2e', systemVersion: '1.7.2' });
    expect(report).toContain('Live-check stack: Foundry 14.371, sf2e 1.7.2.');
    expect(report).toContain('SF2E_VERSION=1.7.2');
    expect(report).toContain('PF2E_VERSION=<from the PF2e world>');
  });

  it('says unknown when the world did not report versions', () => {
    const report = stackReport({});
    expect(report).toContain('Live-check stack: Foundry unknown, unknown unknown.');
    expect(report).toContain('FOUNDRY_VERSION=unknown');
    expect(report).toContain('PF2E_VERSION=<from the PF2e world>');
    expect(report).toContain('SF2E_VERSION=<from the SF2e world>');
  });
});