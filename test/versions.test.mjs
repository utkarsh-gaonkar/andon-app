/**
 * Version guard.
 *
 * `npm audit fix --force` downgraded @forge/react from 12.6.1 to 10.8.0 and
 * silently swapped UI Kit 2 components for their UI Kit 1 equivalents. That
 * failure is invisible at bundle time and only shows up as a broken panel in
 * front of a judge. This test makes it impossible to miss.
 */
import fs from 'node:fs';
import path from 'node:path';

const read = (p) => JSON.parse(fs.readFileSync(new URL(`../node_modules/${p}/package.json`, import.meta.url), 'utf8'));

const REQUIRED = {
  '@forge/react': '12.6.1',
  '@forge/bridge': '7.5.0',
  '@forge/api': '6.4.3',
  '@forge/resolver': '1.8.0',
};

let fail = 0;

for (const [pkg, expected] of Object.entries(REQUIRED)) {
  let actual;
  try {
    actual = read(pkg).version;
  } catch (e) {
    console.log(`FAIL  ${pkg} is not installed`);
    fail++;
    continue;
  }
  const ok = actual === expected;
  console.log(`${ok ? 'OK  ' : 'FAIL'}  ${pkg} ${actual}${ok ? '' : `  (expected ${expected})`}`);
  if (!ok) fail++;
}

// UI Kit 2 must be present. In @forge/react 10.x these components are either
// absent or are UI Kit 1 components with incompatible props.
const uiKit2 = path.join(process.cwd(), 'node_modules/@forge/react/out/components/ui-kit-components.d.ts');
const NEEDED = ['Text', 'Heading', 'Box', 'Stack', 'Inline', 'Button', 'Lozenge', 'Spinner',
  'SectionMessage', 'EmptyState', 'Tabs', 'TabList', 'Tab', 'TabPanel',
  'Textfield', 'Form', 'FormSection', 'FormFooter'];

if (!fs.existsSync(uiKit2)) {
  console.log('FAIL  @forge/react UI Kit 2 barrel not found — wrong version installed');
  fail++;
} else {
  const src = fs.readFileSync(uiKit2, 'utf8');
  const have = new Set([...src.matchAll(/export declare const ([A-Za-z0-9_]+)/g)].map((m) => m[1]));
  const missing = NEEDED.filter((c) => !have.has(c));
  if (missing.length) {
    console.log(`FAIL  missing UI Kit 2 components: ${missing.join(', ')}`);
    fail++;
  } else {
    console.log(`OK    all ${NEEDED.length} required UI Kit 2 components present`);
  }
}

if (fail) {
  console.log(`
${fail} version problem(s).

  DO NOT run "npm audit fix --force". It does not respect semver and it
  downgrades Atlassian's own packages to satisfy transitive advisories.

  Fix with:
      rm -rf node_modules package-lock.json   (PowerShell: Remove-Item -Recurse -Force node_modules, package-lock.json)
      npm install
`);
}
process.exit(fail === 0 ? 0 : 1);
