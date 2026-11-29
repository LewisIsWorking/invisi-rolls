import { existsSync, readFileSync } from 'node:fs';

const mod = JSON.parse(readFileSync('module.json', 'utf8')) as { esmodules?: unknown; styles?: unknown };
const files = [...(Array.isArray(mod.esmodules) ? mod.esmodules : []), ...(Array.isArray(mod.styles) ? mod.styles : [])];
const missing = files.filter((f) => typeof f !== 'string' || !existsSync(f));
if (files.length === 0 || missing.length > 0) {
  console.error(`module.json files missing from dist: ${missing.join(', ') || '(none declared)'}`);
  process.exit(1);
}
console.log(`dist files present: ${files.join(', ')}`);
