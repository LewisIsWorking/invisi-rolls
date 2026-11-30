/**
 * Validates the live-check baseline written to docs/upstream.json. The daily upstream watch uses
 * those versions to decide whether another C99/C98 run is owed, so a malformed version or date
 * must fail before the file is replaced.
 */

export interface LiveCheckRecord {
  foundry: string;
  pf2e: string;
  sf2e: string;
  checked: string;
  note: string;
}

const VERSION = /^\d+(?:\.\d+)+$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Every problem with a proposed baseline, in the order a person should fix them. */
export function liveCheckProblems(record: LiveCheckRecord, today: string): string[] {
  const problems: string[] = [];
  for (const name of ['foundry', 'pf2e', 'sf2e'] as const) {
    if (!VERSION.test(record[name])) problems.push(`${name} must be a numeric dotted version (for example 14.371).`);
  }
  if (!DATE.test(record.checked)) {
    problems.push('checked must be a real UTC calendar date in YYYY-MM-DD format.');
  } else {
    const date = new Date(`${record.checked}T00:00:00.000Z`);
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== record.checked) {
      problems.push('checked must be a real UTC calendar date in YYYY-MM-DD format.');
    } else if (record.checked > today) {
      problems.push(`checked cannot be in the future (today is ${today}).`);
    }
  }
  if (!record.note.trim()) problems.push('note must describe the green live check.');
  return problems;
}

/** Replaces the baseline only after validation, preserving any future metadata fields. */
export function mergeLiveCheckRecord(current: unknown, record: LiveCheckRecord, today: string): LiveCheckRecord {
  const problems = liveCheckProblems(record, today);
  if (problems.length > 0) throw new Error(`Invalid live-check record:\n${problems.join('\n')}`);
  if (current === null || typeof current !== 'object' || Array.isArray(current)) {
    throw new Error('docs/upstream.json must contain a JSON object.');
  }
  return { ...current, ...record };
}


/** The versions one live-check world actually ran against. */
export interface RunStack {
  foundry?: string;
  system?: string;
  systemVersion?: string;
}

/**
 * Prints the stack a live-check world really ran, plus the record command with the versions already
 * filled in, so the baseline cannot be recorded from memory with the wrong numbers.
 */
export function stackReport(stack: RunStack): string {
  const foundry = stack.foundry ?? 'unknown';
  const system = stack.system ?? 'unknown';
  const systemVersion = stack.systemVersion ?? 'unknown';
  const pf2e = system === 'pf2e' ? systemVersion : '<from the PF2e world>';
  const sf2e = system === 'sf2e' ? systemVersion : '<from the SF2e world>';
  return [
    `Live-check stack: Foundry ${foundry}, ${system} ${systemVersion}.`,
    'Record it once every world is green, copying the versions from the world that reported them:',
    `  FOUNDRY_VERSION=${foundry} PF2E_VERSION=${pf2e} SF2E_VERSION=${sf2e} \\`,
    '    NOTE="<what the green run proved>" npm run record:live-check',
  ].join('\n');
}
