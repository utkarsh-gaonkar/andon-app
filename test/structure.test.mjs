/**
 * Structural guard.
 *
 * The backend is bundled by Forge's babel config, which does NOT enable JSX —
 * only the UI resource does. Copying src/index.jsx over src/resolvers/index.js
 * therefore fails at deploy with "Support for the experimental syntax 'jsx'
 * isn't currently enabled", twenty minutes into a build.
 *
 * These invariants make that mistake visible in one second instead.
 */
import fs from 'node:fs';
import path from 'node:path';

const SRC = path.join(process.cwd(), 'src');
const BACKEND = ['lib/andon.js', 'lib/seeder.js', 'resolvers/index.js', 'resolvers/capa.js',
  'resolvers/quality-alert.js', 'actions/index.js'];

let fail = 0;

const JSX_TAG = /<\/?[A-Z][A-Za-z0-9]*[\s/>]/;

for (const rel of BACKEND) {
  const p = path.join(SRC, rel);
  if (!fs.existsSync(p)) { console.log(`FAIL  missing ${rel}`); fail++; continue; }
  const src = fs.readFileSync(p, 'utf8');
  const lines = src.split('\n');
  const jsxLine = lines.findIndex((l) => JSX_TAG.test(l) && !l.trim().startsWith('//') && !l.trim().startsWith('*'));
  if (jsxLine >= 0) {
    console.log(`FAIL  ${rel}:${jsxLine + 1} contains JSX — this file is bundled for the backend`);
    console.log(`        ${lines[jsxLine].trim().slice(0, 80)}`);
    console.log(`        UI code belongs in src/index.jsx`);
    fail++;
    continue;
  }
  // Plugin registration is not UI code; just make sure the size is sane.
  if (lines.length > 900) {
    console.log(`FAIL  ${rel} is ${lines.length} lines — looks like a UI file was pasted over it`);
    fail++;
    continue;
  }
  console.log(`OK    ${rel} (${lines.length} lines, no JSX)`);
}

// The UI entry must actually contain JSX and register a reconciler
const ui = fs.readFileSync(path.join(SRC, 'index.jsx'), 'utf8');
if (!JSX_TAG.test(ui)) { console.log('FAIL  src/index.jsx contains no JSX'); fail++; }
if (!/ForgeReconciler\.render/.test(ui)) { console.log('FAIL  src/index.jsx never calls ForgeReconciler.render'); fail++; }
if (fail === 0) console.log(`OK    src/index.jsx (${ui.split('\n').length} lines, JSX + reconciler)`);

// Demo data must reach Jira as real values. An unresolved template placeholder
// is valid YAML-adjacent noise that Jira accepts silently, so it has to be
// caught here: the exposure metric depends on these dates being real.
const seederSrc = fs.readFileSync(path.join(SRC, 'lib', 'seeder.js'), 'utf8');
const placeholderWrites = /labels:\s*spec\.labels\b/.test(seederSrc);
if (placeholderWrites) {
  console.log('FAIL  lib/seeder.js writes labels without resolveDates() — {{Dn}} placeholders would reach Jira');
  fail++;
} else if (/\{\{D\d+\}\}/.test(seederSrc) && !/resolveDates\(/.test(seederSrc)) {
  console.log('FAIL  lib/seeder.js has {{Dn}} placeholders but never calls resolveDates()');
  fail++;
} else {
  console.log('OK    seeder resolves date placeholders before writing labels');
}

// UI Kit 2's DynamicTable takes head={{ cells: [...] }} and rows=[{ key, cells }].
// Passing a plain column map renders nothing and throws on mount, which shows up
// as a blank tab rather than an error — so it is checked statically here.
const uiSrc = fs.readFileSync(path.join(SRC, 'index.jsx'), 'utf8');
const tableBlocks = uiSrc.split('<DynamicTable').slice(1);
let badTable = 0;
for (const block of tableBlocks) {
  const headMatch = block.match(/head=\{\{([\s\S]*?)\}\}\s*\n/);
  if (!headMatch || !/cells:\s*\[/.test(headMatch[1])) {
    badTable++;
  }
  const rowsMatch = block.match(/rows=\{[\s\S]*?map\(\([^)]*\)\s*=>\s*\(\{([\s\S]*?)\}\)\)/);
  if (rowsMatch && !/cells:\s*\[/.test(rowsMatch[1])) {
    badTable++;
  }
}
if (badTable) {
  console.log(`FAIL  ${badTable} DynamicTable usage(s) missing the { cells: [...] } shape`);
  fail++;
} else if (tableBlocks.length) {
  console.log(`OK    all ${tableBlocks.length} DynamicTable usages use the { cells: [...] } shape`);
}

if (fail) console.log(`\n${fail} structural problem(s). Backend files must contain no JSX.`);
process.exit(fail === 0 ? 0 : 1);
