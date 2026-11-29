/**
 * Records a green C99/C98 live-check stack in docs/upstream.json. Reads FOUNDRY_VERSION,
 * PF2E_VERSION, SF2E_VERSION, NOTE and optionally CHECKED (YYYY-MM-DD, default today UTC).
 * Validation happens before the write, so a typo cannot replace the last known-good baseline.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { mergeLiveCheckRecord, type LiveCheckRecord } from '../src/live-check-record.ts';

const path = 'docs/upstream.json';
const today = new Date().toISOString().slice(0, 10);
const record: LiveCheckRecord = {
  foundry: process.env['FOUNDRY_VERSION'] ?? '',
  pf2e: process.env['PF2E_VERSION'] ?? '',
  sf2e: process.env['SF2E_VERSION'] ?? '',
  checked: process.env['CHECKED'] ?? today,
  note: process.env['NOTE'] ?? '',
};

try {
  const current = JSON.parse(readFileSync(path, 'utf8')) as unknown;
  const next = mergeLiveCheckRecord(current, record, today);
  writeFileSync(path, `${JSON.stringify(next, null, 2)}\n`);
  console.log(`Recorded green live check: Foundry ${record.foundry}, PF2e ${record.pf2e}, SF2e ${record.sf2e}, checked ${record.checked}.`);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
