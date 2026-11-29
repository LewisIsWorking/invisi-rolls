/**
 * Keeps module.json's compatibility.verified on the newest STABLE Foundry build of its major version,
 * so the setup screen never shows the "Compatibility Risk" badge. Reads foundryvtt.com/releases
 * (FOUNDRY_RELEASES_URL overrides it, for testing against a stub), writes the new build into
 * module.json plus a patch changeset, and prints `verified=<build>` to GITHUB_OUTPUT when it
 * changed anything. Fails loudly if the page no longer parses. The fetch has a 30 s timeout so
 * a hung page fails the run instead of burning Actions minutes.
 */
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { latestStableBuild, shouldBump, stableBuilds } from '../src/verified.ts';

const manifest = JSON.parse(readFileSync('module.json', 'utf8'));
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const major = String(manifest.compatibility.maximum ?? manifest.compatibility.minimum).split('.')[0]!;
const current = String(manifest.compatibility.verified);

const releasesUrl = process.env['FOUNDRY_RELEASES_URL'] ?? 'https://foundryvtt.com/releases/';
const html = await (await fetch(releasesUrl, { signal: AbortSignal.timeout(30_000) })).text();
const latest = latestStableBuild(stableBuilds(html), major);
if (!latest) {
  throw new Error(`No stable Foundry ${major} release found on foundryvtt.com/releases; the page may have changed.`);
}
// No process.exit: on Windows it can abort while fetch's handles are still closing.
if (!shouldBump(current, latest)) {
  console.log(`Already verified for ${current} (latest stable ${latest}).`);
} else {
  bump(latest);
}

function bump(latest: string): void {
  manifest.compatibility.verified = latest;
  writeFileSync('module.json', `${JSON.stringify(manifest, null, 2)}\n`);
  writeFileSync(`.changeset/verified-foundry-${latest.replace('.', '-')}.md`, `---\n'${pkg.name}': patch\n---\n\nVerified for Foundry ${latest}.\n`);
  if (process.env['GITHUB_OUTPUT']) appendFileSync(process.env['GITHUB_OUTPUT'], `verified=${latest}\n`);
  console.log(`Verified bumped from ${current} to ${latest}.`);
}
