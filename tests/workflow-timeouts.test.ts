import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const workflows = readdirSync('.github/workflows').filter((n) => n.endsWith('.yml')).sort();

describe('workflow timeouts', () => {
  it.each(workflows)('%s gives every job a timeout-minutes', (name) => {
    const text = readFileSync(`.github/workflows/${name}`, 'utf8');
    const runsOnCount = (text.match(/^\s+runs-on:/gm) ?? []).length;
    expect(runsOnCount).toBeGreaterThan(0);
    const timeoutCount = (text.match(/^\s+timeout-minutes:\s*\d+/gm) ?? []).length;
    expect(timeoutCount).toBeGreaterThanOrEqual(runsOnCount);
  });
});