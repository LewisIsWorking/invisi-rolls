/**
 * Daily watch: has Foundry, PF2e or SF2e moved past what the last live check ran against? Reads
 * docs/upstream.json as the baseline, asks foundryvtt.com and GitHub, and prints what changed plus
 * the two commands to re-run. Exit 0 means up to date, 1 means a live check is owed, 2 means the
 * watch itself could not run (the page or the API changed).
 */
import { readFileSync } from 'node:fs';
import { drift, newest, stableBuilds, tagVersion, type Baseline } from '../src/upstream.ts';

const baseline = JSON.parse(readFileSync('docs/upstream.json', 'utf8')) as Baseline;

const foundryUrl = process.env['UPSTREAM_FOUNDRY_URL'] ?? 'https://foundryvtt.com/releases/';
const releasesUrl = process.env['UPSTREAM_RELEASES_URL'] ?? 'https://api.github.com/repos/foundryvtt/pf2e/releases?per_page=100';
const timeoutMs = Number(process.env['UPSTREAM_TIMEOUT_MS'] ?? 30_000);

async function fetchOrNull(url: string, init: RequestInit = {}): Promise<Response | null> {
  try {
    return await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
  } catch (error) {
    const host = new URL(url).host;
    const message = error instanceof Error ? error.message : String(error);
    console.error(`Could not reach ${host}: ${message}; the watch cannot tell what shipped.`);
    return null;
  }
}

async function readTextOrNull(response: Response): Promise<string | null> {
  try {
    return await response.text();
  } catch (error) {
    const host = new URL(response.url || foundryUrl).host;
    const message = error instanceof Error ? error.message : String(error);
    console.error(`Could not reach ${host}: ${message}; the watch cannot tell what shipped.`);
    return null;
  }
}

async function readJsonOrNull(response: Response): Promise<unknown | null> {
  try {
    return await response.json();
  } catch (error) {
    const host = new URL(response.url || releasesUrl).host;
    const message = error instanceof Error ? error.message : String(error);
    console.error(`Could not reach ${host}: ${message}; the watch cannot tell what shipped.`);
    return null;
  }
}

const page = await fetchOrNull(foundryUrl);
if (!page) {
  process.exitCode = 2;
} else if (!page.ok) {
  console.error(`foundryvtt.com/releases answered ${page.status}; the watch cannot tell what shipped.`);
  process.exitCode = 2;
} else {
  const html = await readTextOrNull(page);
  if (html === null) {
    process.exitCode = 2;
  } else {
    const foundry = newest(stableBuilds(html));
    if (!foundry) {
      console.error('No stable release found on foundryvtt.com/releases; the page may have changed.');
      process.exitCode = 2;
    } else {
      const response = await fetchOrNull(releasesUrl, {
        headers: { accept: 'application/vnd.github+json', 'user-agent': 'invisi-rolls-upstream-watch' },
      });
      if (!response) {
        process.exitCode = 2;
      } else if (!response.ok) {
        console.error(`GitHub releases answered ${response.status}; the watch cannot tell what shipped.`);
        process.exitCode = 2;
      } else {
        const json = await readJsonOrNull(response);
        if (json === null) {
          process.exitCode = 2;
        } else {
          const tags = ((json as { tag_name: string }[]) ?? []).map((release) => release.tag_name);
          const pf2e = tagVersion(tags, 'pf2e');
          const sf2e = tagVersion(tags, 'sf2e');
          if (!pf2e || !sf2e) {
            console.error('No pf2e or sf2e release tag in the GitHub releases; the tag format may have changed.');
            process.exitCode = 2;
          } else {
            const steps = drift(baseline, { foundry, pf2e, sf2e });
            if (steps.length === 0) {
              console.log(`Up to date: Foundry ${foundry}, PF2e ${pf2e}, SF2e ${sf2e}.`);
            } else {
              console.log('Upstream moved past the last live check:\n');
              for (const step of steps) console.log(`  ${step.name}: ${step.was} -> ${step.now}`);
              console.log('\nRun both worlds, then record the green stack in the same PR as the log:\n');
              console.log('  W=c99 DSN=1 bash ~/.claude/scripts/foundry-c99-live/run-c99.sh');
              console.log('  W=c98 DSN=1 bash ~/.claude/scripts/foundry-c99-live/run-c99.sh');
              console.log(`  FOUNDRY_VERSION=${foundry} PF2E_VERSION=${pf2e} SF2E_VERSION=${sf2e} NOTE="C99 and C98 green." npm run record:live-check`);
              process.exitCode = 1;
            }
          }
        }
      }
    }
  }
}
