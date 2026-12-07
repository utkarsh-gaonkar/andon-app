// Verifies that every `handler:` path in manifest.yml resolves to a real export.
// Bundled with esbuild first (Forge's own bundler also resolves extensionless
// imports, so this mirrors production behaviour).
import fs from 'node:fs';
import * as yamlMod from 'js-yaml';
const yaml = yamlMod.default || yamlMod;

const manifest = yaml.load(fs.readFileSync(new URL('../manifest.yml', import.meta.url), 'utf8'));

const resolvers = await import('./build/resolvers.mjs');
const actions = await import('./build/actions.mjs');
const registry = { 'resolvers/index': resolvers, 'actions/index': actions };

let failures = 0;
for (const fn of manifest.modules.function) {
  const [file, exportName] = fn.handler.split('.');
  const mod = registry[file];
  const ok = mod && typeof mod[exportName] === 'function';
  console.log(`${ok ? 'OK  ' : 'FAIL'}  ${fn.key} -> ${fn.handler}`);
  if (!ok) failures++;
}

const fnKeys = new Set(manifest.modules.function.map((f) => f.key));
for (const a of manifest.modules.action) {
  const ok = fnKeys.has(a.function);
  console.log(`${ok ? 'OK  ' : 'FAIL'}  action ${a.key} -> function ${a.function}`);
  if (!ok) failures++;
}

for (const t of manifest.modules['rovo:mcp'][0].tools) {
  const ok = manifest.modules.action.some((a) => a.key === t);
  console.log(`${ok ? 'OK  ' : 'FAIL'}  mcp tool ${t}`);
  if (!ok) failures++;
}

console.log(failures === 0 ? '\nALL HANDLERS RESOLVE' : `\n${failures} FAILURES`);
process.exit(failures === 0 ? 0 : 1);
