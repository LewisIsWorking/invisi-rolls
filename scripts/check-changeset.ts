/**
 * Fails when a PR changes module-facing files but adds no changeset.
 */
import { execSync } from 'node:child_process';
import { missingChangeset } from '../src/changeset-needed.ts';

const output = execSync('git diff --name-only --diff-filter=AM origin/main...HEAD', { encoding: 'utf8' });
const changed = output.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);

if (missingChangeset(changed)) {
  console.error('This PR changes the module but adds no changeset. Add one with "npx changeset" (patch for a fix), saying in one sentence what a GM will notice.');
  process.exitCode = 1;
}
