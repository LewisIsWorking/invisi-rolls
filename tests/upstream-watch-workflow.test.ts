import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * Guards the upstream-watch workflow shape. If the schedule, script, issue policy or permissions
 * drift, the daily watch can silently stop opening/closing the live-check issue.
 */

const workflow = readFileSync('.github/workflows/upstream-watch.yml', 'utf8');

describe('upstream-watch workflow', () => {
  it('runs daily and can be dispatched manually', () => {
    expect(workflow).toContain("cron: '40 6 * * *'");
    expect(workflow).toContain('workflow_dispatch:');
  });

  it('runs the upstream check script and captures its status', () => {
    expect(workflow).toContain('node scripts/check-upstream.ts');
    expect(workflow).toContain('echo "status=$status" >> "$GITHUB_OUTPUT"');
  });

  it('opens at most one live-check issue and closes it when baseline catches up', () => {
    expect(workflow).toContain('Live check owed in:title');
    expect(workflow).toContain("gh issue create --title 'Live check owed: upstream shipped a new release'");
    expect(workflow).toContain('docs/upstream.json now matches upstream, so the live check is done. Closing.');
  });

  it('updates the open issue body instead of leaving it stale', () => {
    expect(workflow).toContain('gh issue edit');
    expect(workflow).toContain('--body-file upstream.txt');
  });

  it('still opens at most one issue', () => {
    expect(workflow).toContain('gh issue create');
    expect(workflow.match(/gh issue create/g)?.length).toBe(1);
  });

  it('has the permissions the watch needs', () => {
    expect(workflow).toContain('contents: read');
    expect(workflow).toContain('issues: write');
  });
});
