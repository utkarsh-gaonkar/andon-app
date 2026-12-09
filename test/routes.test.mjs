/**
 * Forge rejects any request built from a plain string:
 *   "You must create your route using the 'route' export from '@forge/api'"
 * That failure only surfaces at runtime, in production, on a user's request —
 * which is exactly the kind of bug a static check should catch instead.
 */
import fs from 'node:fs';
import path from 'node:path';

const SRC = path.join(process.cwd(), 'src');
const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : /\.(js|jsx)$/.test(e.name) ? [p] : [];
  });

// requestJira(anythingThatIsNotATemplateLiteral)  or with a plain quote
const BAD = /request(?:Jira|Confluence)\(\s*['"`]/g;

let fail = 0;
for (const file of walk(SRC)) {
  const src = fs.readFileSync(file, 'utf8');
  const lines = src.split('\n');
  lines.forEach((line, i) => {
    if (BAD.test(line)) {
      console.log(`FAIL  ${path.relative(process.cwd(), file)}:${i + 1}  plain-string request`);
      console.log(`        ${line.trim()}`);
      fail++;
    }
    BAD.lastIndex = 0;
  });
  // if a file requests Jira/Confluence at all, it must import route
  if (/request(?:Jira|Confluence)\(/.test(src) && !/from '@forge\/api'/.test(src)) {
    console.log(`FAIL  ${path.relative(process.cwd(), file)} uses requests but does not import @forge/api`);
    fail++;
  }
}

if (fail) {
  console.log(`\n${fail} problem(s). Wrap every request path in route\`...\`.`);
} else {
  console.log('OK    every Jira/Confluence request is route-tagged');
}
process.exit(fail === 0 ? 0 : 1);
