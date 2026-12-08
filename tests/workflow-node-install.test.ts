import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * Every workflow runs repository scripts. They must use the Node major package.json supports and
 * install the locked dependency tree before the first build, test or release command.
 */
const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { engines: { node: string } };
const major = /^>=(\d+)/.exec(pkg.engines.node)?.[1];
// opencode-auto-merge.yml runs no repository scripts (only GitHub API calls), so it needs no Node or install.
const NO_REPO_SCRIPTS = new Set(['opencode-auto-merge.yml']);
const workflows = readdirSync('.github/workflows')
  .filter((name) => name.endsWith('.yml') && !NO_REPO_SCRIPTS.has(name))
  .sort();

describe('workflow Node and install order', () => {
  it('reads a supported Node major from package.json', () => {
    expect(major).toBe('22');
  });

  it.each(workflows)('%s pins the package Node major and installs before project commands', (name) => {
    const workflow = readFileSync(`.github/workflows/${name}`, 'utf8');
    expect(workflow).toContain('uses: actions/setup-node@');
    expect(workflow).toContain(`node-version: '${major}'`);

    const install = workflow.indexOf('- run: npm ci');
    const firstCommand = workflow.search(/\b(?:node\s+(?:scripts\/|-p)|npm\s+(?:run|test|pack)\b)/);
    expect(install).toBeGreaterThanOrEqual(0);
    expect(firstCommand).toBeGreaterThan(install);
  });
});
