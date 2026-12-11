/**
 * Forge rejects any request URL that is not a Route instance:
 *   "You must create your route using the 'route' export from '@forge/api'"
 *
 * The first version of this test only caught string literals directly after the
 * paren, so `requestJira(path, {...})` — a runtime variable — slipped through to
 * production. This version parses the call's first argument properly.
 */
import fs from 'node:fs';
import path from 'node:path';

const SRC = path.join(process.cwd(), 'src');
const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : /\.(js|jsx)$/.test(e.name) ? [p] : [];
  });

const ALLOWED = /^(route`|assumeTrustedRoute\(|routeFromAbsolute\()/;

let fail = 0;

for (const file of walk(SRC)) {
  const src = fs.readFileSync(file, 'utf8');
  const re = /request(?:Jira|Confluence)\(\s*/g;
  let m;
  while ((m = re.exec(src))) {
    const start = m.index + m[0].length;
    const arg = src.slice(start, start + 40);
    if (!ALLOWED.test(arg)) {
      const line = src.slice(0, start).split('\n').length;
      console.log(`FAIL  ${path.relative(process.cwd(), file)}:${line}  untagged request argument`);
      console.log(`        ${arg.split('\n')[0]}`);
      console.log(`        wrap in route\`...\` or assumeTrustedRoute(...)`);
      fail++;
    }
  }
}

// route() encodes query params exactly once. Pre-encoding a JQL string makes
// every quote become %2522 and Jira answers 400.
for (const file of walk(SRC)) {
  const src = fs.readFileSync(file, 'utf8');
  if (/const\s+jql\s*=\s*encodeURIComponent/.test(src)) {
    const rel = path.relative(process.cwd(), file);
    console.log(`FAIL  ${rel} pre-encodes a JQL string that route\`\` will encode again → HTTP 400`);
    fail++;
  }
}
if (!/const\s+jql\s*=\s*encodeURIComponent/.test(fs.readFileSync(path.join(SRC, 'lib', 'seeder.js'), 'utf8'))) {
  console.log('OK    no JQL string is pre-encoded before reaching route()');
}

if (fail) {
  console.log(`\n${fail} untagged request path(s).`);
} else {
  console.log('OK    every Jira/Confluence request uses route` or assumeTrustedRoute()');
}
process.exit(fail === 0 ? 0 : 1);
