/** Decides whether a diff needs a changeset: module-facing changes do, build tooling and docs do not. */
export const TOOLING: readonly string[] = [
  'src/verified.ts',
  'src/upstream.ts',
  'src/publish.ts',
  'src/live-check-result.ts',
  'src/live-check-record.ts',
];

export function missingChangeset(changed: readonly string[]): boolean {
  const needs = changed.some((path) => {
    if (path === 'module.json') return true;
    if (path.startsWith('lang/')) return true;
    if (path.startsWith('src/') && !TOOLING.includes(path)) return true;
    return false;
  });
  const hasChangeset = changed.some((path) => path.startsWith('.changeset/') && path.endsWith('.md') && path !== '.changeset/README.md');
  return needs && !hasChangeset;
}
