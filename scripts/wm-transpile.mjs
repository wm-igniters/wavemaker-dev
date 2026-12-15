#!/usr/bin/env node
// Converts WaveMaker Studio markup (<wm-button ...>, <wm-form ...>, "bind:" values, on-click="...")
// into the Angular template markup that the generated app expects, using the app's own installed
// @wavemaker/app-ng-runtime transpiler. Also prints the component imports the markup needs.
//
// Usage:
//   node wm-transpile.mjs --app <appRoot> --in snippet.html [--into <Name>.component.html] [--json]
//   echo '<wm-button name="b1" caption="Go" on-click="b1Click($event, widget)"></wm-button>' | node wm-transpile.mjs --app .
//
// --into <file>  renames template reference variables (#wm_button1, #form_1, #formfield_3, ...) so they
//                do not collide with references that already exist in the target template.
import fs from 'node:fs';
import path from 'node:path';
import { loadRuntime, resolveAppRoot } from './lib/wm-runtime.mjs';

const args = process.argv.slice(2);
const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
if (args.includes('--help')) {
  console.log('Usage: node wm-transpile.mjs --app <appRoot> [--in file.html | < stdin] [--into target.component.html] [--json]');
  process.exit(0);
}
const appRoot = resolveAppRoot(opt('--app') || process.cwd());
const input = opt('--in') ? fs.readFileSync(opt('--in'), 'utf8') : fs.readFileSync(0, 'utf8');
const { transpiler, version } = await loadRuntime(appRoot);

const res = transpiler.transpile(input.trim());
if (!res) {
  console.error('✗ The markup could not be parsed (unbalanced tags or invalid HTML). Nothing was generated.');
  process.exit(1);
}
let markup = res.markup;

// Avoid duplicate template reference names when pasting into an existing template.
const into = opt('--into');
if (into) {
  const target = fs.readFileSync(into, 'utf8');
  const taken = new Set([...target.matchAll(/#([A-Za-z_][\w]*)/g)].map(m => m[1]));
  const refs = [...new Set([...markup.matchAll(/#([A-Za-z_][\w]*?)(\d+)\b/g)].map(m => [m[1], m[2]]).map(JSON.stringify))].map(JSON.parse);
  for (const [prefix, num] of refs) {
    const name = prefix + num;
    if (!taken.has(name)) { taken.add(name); continue; }
    let n = 1; while (taken.has(prefix + n) || markup.includes(prefix + n + '"') || new RegExp(`\\b${prefix}${n}\\b`).test(markup)) n++;
    const fresh = prefix + n;
    taken.add(fresh);
    markup = markup.replace(new RegExp(`\\b${name}\\b`, 'g'), fresh);
  }
}

// Import lines in the same style as generated *.component.ts files.
const imports = [];
const seen = new Set();
for (const i of res.requiredWMComponents) {
  const local = i.as || `WM_${i.name}`;
  const key = `${local}|${i.from}`;
  if (seen.has(key)) continue;
  seen.add(key);
  imports.push({ local, name: i.name, from: i.from, forRoot: !!i.forRoot });
}

if (args.includes('--json')) {
  console.log(JSON.stringify({ runtime: version, markup, imports }, null, 2));
} else {
  console.log(`<!-- transpiled with @wavemaker/app-ng-runtime ${version} -->`);
  console.log(markup);
  console.log('\n// ---- add to the component .ts (skip lines that already exist) ----');
  for (const i of imports) console.log(`import { ${i.name} as ${i.local} } from '${i.from}';`);
  console.log('\n// ---- add to the requiredComponentModules array ----');
  console.log(imports.map(i => `\t${i.local}${i.forRoot ? '.forRoot()' : ''},`).join('\n'));
  console.log('\n// Then run: node wm-expressions.mjs --app <appRoot> --component <dir> --write');
}
