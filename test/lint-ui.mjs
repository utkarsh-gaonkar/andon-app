/**
 * Syntax-check the UI entry without writing any output file.
 *
 * The previous approach was `esbuild --outfile=/dev/null`, which on Windows
 * creates a literal `dev/null` file in the repository instead of discarding
 * output. Using esbuild's transform API keeps the check and drops the artifact.
 */
import { readFileSync } from 'node:fs';
import { transform } from 'esbuild';

const src = readFileSync('src/index.jsx', 'utf8');

try {
  await transform(src, { loader: 'jsx', format: 'esm' });
  console.log('OK    src/index.jsx parses as JSX');
} catch (e) {
  console.error('FAIL  src/index.jsx has a syntax error');
  for (const err of e.errors || []) {
    console.error(`        ${err.location?.file || 'index.jsx'}:${err.location?.line}  ${err.text}`);
  }
  process.exit(1);
}
