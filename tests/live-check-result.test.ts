import { describe, expect, it } from 'vitest';
import { summarizeLiveCheck } from '../src/live-check-result.ts';

describe('summarizeLiveCheck', () => {
  it('is green when every recorded check passed', () => {
    expect(summarizeLiveCheck([['no player frame', true], ['GM received card', true]])).toEqual({
      passed: 2,
      total: 2,
      exitCode: 0,
    });
  });

  it('is red when any check failed', () => {
    expect(summarizeLiveCheck([['no player frame', true], ['GM received card', false]])).toEqual({
      passed: 1,
      total: 2,
      exitCode: 1,
    });
  });

  it('does not report an empty run as green', () => {
    expect(summarizeLiveCheck([])).toEqual({ passed: 0, total: 0, exitCode: 1 });
  });
});
