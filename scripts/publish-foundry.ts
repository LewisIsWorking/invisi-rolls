/**
 * Registers the release on foundryvtt.com, so the package page lists the new version without anyone
 * adding it by hand. Uses Foundry's Package Release API, reading the stamped module.json for the
 * version and compatibility. Reads FOUNDRY_RELEASE_TOKEN and REPO; DRY_RUN=true validates only.
 */
import { readFileSync } from 'node:fs';
import { isDryRun, releaseBody, validateRelease } from '../src/publish.ts';

const dryRun = isDryRun(process.env['DRY_RUN']);
const token = process.env['FOUNDRY_RELEASE_TOKEN'];
const repo = process.env['REPO'];
if (!token || !repo) {
  console.error('FOUNDRY_RELEASE_TOKEN and REPO must both be set.');
  process.exit(1);
}

const manifest = JSON.parse(readFileSync('module.json', 'utf8'));
const body = releaseBody(manifest, repo, dryRun);
const problems = validateRelease(manifest, repo, body);
if (problems.length > 0) {
  console.error(`Release body invalid:\n${problems.join('\n')}`);
  process.exit(1);
}

const response = await fetch('https://foundryvtt.com/_api/packages/release_version/', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: token },
  body: JSON.stringify(body),
});
const text = await response.text();
console.log(`foundryvtt.com answered ${response.status}: ${text}`);
if (!response.ok || !text.includes('"success"')) process.exit(1);
