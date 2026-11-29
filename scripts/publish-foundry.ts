/**
 * Registers the release on foundryvtt.com, so the package page lists the new version without anyone
 * adding it by hand. Uses Foundry's Package Release API, reading the stamped module.json for the
 * version and compatibility. Reads FOUNDRY_RELEASE_TOKEN and REPO; DRY_RUN=true validates only,
 * and needs no token: it checks the release body and the manifest's install URLs locally
 * and prints the body without sending anything.
 */
import { readFileSync } from 'node:fs';
import { isDryRun, releaseBody, validateRelease } from '../src/publish.ts';

const dryRun = isDryRun(process.env['DRY_RUN']);
const token = process.env['FOUNDRY_RELEASE_TOKEN'];
const repo = process.env['REPO'];
if (!repo || (!token && !dryRun)) {
  console.error('REPO must be set, and FOUNDRY_RELEASE_TOKEN is required unless DRY_RUN=true.');
  process.exit(1);
}

const manifest = JSON.parse(readFileSync('module.json', 'utf8'));
const body = releaseBody(manifest, repo as string, dryRun);
const problems = validateRelease(manifest, repo as string, body);
if (problems.length > 0) {
  console.error(`Release body invalid:\n${problems.join('\n')}`);
  process.exit(1);
}

// Without a token there is nothing to send to: the local validation above is the whole dry run.
if (dryRun && !token) {
  console.log(`Release body valid (no token, nothing sent):\n${JSON.stringify(body, null, 2)}`);
  process.exit(0);
}

const response = await fetch('https://foundryvtt.com/_api/packages/release_version/', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: token as string },
  body: JSON.stringify(body),
});
const text = await response.text();
console.log(`foundryvtt.com answered ${response.status}: ${text}`);
if (!response.ok || !text.includes('"success"')) process.exit(1);
