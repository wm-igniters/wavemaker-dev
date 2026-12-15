#!/usr/bin/env node
// Keeps *.component.expressions.ts in sync with the markup and variables of a page/partial/prefab.
//
// WaveMaker pre-compiles every binding ("x.bind") and event ("x.event", variable on* handlers,
// "bind:" values in variables) into a function stored in <Name>.component.expressions.ts. At runtime
// a missing entry falls back to JIT compilation with `new Function` – which is blocked when the app
// is served with a Content-Security-Policy without 'unsafe-eval' (then only simple property paths
// and single function calls work). This script compiles the missing entries with the app's own
// runtime so behaviour is identical to Studio output.
//
// Usage:
//   node wm-expressions.mjs --app <appRoot> --component <dir|name|app> [--write]
//   node wm-expressions.mjs --app <appRoot> --all [--write]
//   node wm-expressions.mjs --app <appRoot> --all --verify     (recompiles existing entries and diffs them)
import fs from 'node:fs';
import path from 'node:path';
import { loadRuntime, resolveAppRoot } from './lib/wm-runtime.mjs';
import { listComponents, appComponent, read, markupExpressions, variableExpressions, existingExpressionKeys, rel } from './lib/wm-project.mjs';
import { formatEntry, normalise } from './lib/wm-expr-format.mjs';

const args = process.argv.slice(2);
const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true) : undefined; };
if (args.includes('--help') || (!opt('--component') && !args.includes('--all'))) {
  console.log('Usage: node wm-expressions.mjs --app <appRoot> (--component <dir|name|app> | --all) [--write] [--verify]');
  process.exit(args.includes('--help') ? 0 : 1);
}
const appRoot = resolveAppRoot(opt('--app') || process.cwd());
const write = args.includes('--write');
const verify = args.includes('--verify');

function pickComponents() {
  const all = [appComponent(appRoot), ...listComponents(appRoot)];
  if (args.includes('--all')) return all;
  const c = opt('--component');
  if (c === 'app') return [all[0]];
  const abs = path.resolve(c);
  const found = all.filter(x => x.dir === abs || x.name === c || x.dir === abs.replace(/\/$/, ''));
  if (!found.length) throw new Error(`Component "${c}" not found under src/app/{pages,partials,prefabs}`);
  return found;
}

/** Extract each existing entry's function source keyed by expression. */
function existingBodies(src) {
  const map = new Map();
  if (!src) return map;
  const re = /^ {4}("(?:[^"\\]|\\.)*"): \[function\(([^)]*)\) \{([\s\S]*?)\n {8}\},\n {8}(\[[\s\S]*?\])\n {4}\],?$/gm;
  for (const m of src.matchAll(re)) map.set(JSON.parse(m[1]), { args: m[2], body: m[3], pipes: m[4] });
  return map;
}

const { core, version } = await loadRuntime(appRoot);
let totalMissing = 0, totalMismatch = 0, totalChecked = 0, totalWritten = 0;

for (const comp of pickComponents()) {
  const exprFile = comp.file('expressions.ts');
  const exprSrc = read(exprFile);
  if (exprSrc === null) { console.log(`! ${rel(appRoot, exprFile)} does not exist – skipping`); continue; }
  const mk = markupExpressions(read(comp.file('html')));
  const vr = variableExpressions(read(comp.file('variables.ts')));
  const binds = new Set([...mk.binds, ...vr.binds]);
  const events = new Set([...mk.events, ...vr.events]);
  const existing = existingExpressionKeys(exprSrc);
  const missing = [];
  for (const e of binds) if (!existing.has(e)) missing.push([e, 'bind']);
  for (const e of events) if (!existing.has(e) && !binds.has(e)) missing.push([e, 'event']);

  const label = `${comp.kind.padEnd(14)} ${rel(appRoot, comp.dir)}`;
  if (verify) {
    const bodies = existingBodies(exprSrc);
    let mism = 0;
    for (const [key, ent] of bodies) {
      const isEvent = !ent.args.includes('getPPVal');
      let compiled;
      try { compiled = isEvent ? core.$parseEvent(key, true) : core.$parseExpr(key, true); } catch (e) { compiled = null; }
      totalChecked++;
      if (!compiled || !compiled.fnBody) { mism++; console.log(`  ✗ cannot compile ${JSON.stringify(key)}`); continue; }
      const regenerated = formatEntry(key, compiled);
      const m = regenerated.match(/\[function\(([^)]*)\) \{([\s\S]*?)\n {8}\},/);
      if (normalise(m[2]) !== normalise(ent.body) || normalise(m[1]) !== normalise(ent.args)) {
        mism++;
        if (mism <= 3) console.log(`  ✗ differs: ${JSON.stringify(key)}\n      existing: ${normalise(ent.body).slice(0, 160)}\n      generated: ${normalise(m[2]).slice(0, 160)}`);
      }
    }
    totalMismatch += mism;
    console.log(`${mism ? '✗' : '✓'} ${label}  verified ${bodies.size} entries${mism ? `, ${mism} differ` : ''}`);
    continue;
  }

  if (!missing.length) { console.log(`✓ ${label}  (${existing.size} entries, none missing)`); continue; }
  totalMissing += missing.length;
  console.log(`${write ? '+' : '!'} ${label}  ${missing.length} missing:`);
  let block = '';
  for (const [e, kind] of missing) {
    let compiled;
    try { compiled = kind === 'bind' ? core.$parseExpr(e, true) : core.$parseEvent(e, true); } catch (err) { compiled = null; }
    if (!compiled || typeof compiled !== 'object' || !compiled.fnBody) {
      console.log(`    ✗ ${kind.padEnd(5)} ${JSON.stringify(e)}  – does not parse as an Angular expression; fix the markup/variable`);
      continue;
    }
    console.log(`    ${kind.padEnd(5)} ${JSON.stringify(e)}`);
    block += formatEntry(e, compiled);
  }
  if (write && block) {
    const idx = exprSrc.lastIndexOf('};');
    const before = exprSrc.slice(0, idx).replace(/\s*$/, '\n');
    fs.writeFileSync(exprFile, before + block + exprSrc.slice(idx));
    totalWritten += block.split('[function(').length - 1;
  }
}
if (verify) console.log(`\nVerified ${totalChecked} existing expressions against @wavemaker/app-ng-runtime ${version}: ${totalMismatch} differ.`);
else console.log(`\n${totalMissing} missing expression(s)${write ? `, ${totalWritten} written` : ' (run with --write to add them)'}. Runtime ${version}.`);
process.exit(verify ? (totalMismatch ? 2 : 0) : 0);
