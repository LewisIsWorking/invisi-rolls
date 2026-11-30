/** The live check's pass/fail rows and the exit status derived from them. */
export type LiveCheckResult = readonly [name: string, ok: boolean];

export interface LiveCheckSummary {
  readonly passed: number;
  readonly total: number;
  readonly exitCode: number;
}

/** A run is green only when it recorded at least one check and every check passed. */
export function summarizeLiveCheck(results: readonly LiveCheckResult[]): LiveCheckSummary {
  const passed = results.filter(([, ok]) => ok).length;
  return {
    passed,
    total: results.length,
    exitCode: results.length > 0 && passed === results.length ? 0 : 1,
  };
}
