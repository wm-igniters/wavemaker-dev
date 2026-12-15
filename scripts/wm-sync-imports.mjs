#!/usr/bin/env node
// Adds the imports a component template needs to its <Name>.component.ts, the way the generator does:
//   import { XComponent as WM_XComponent } from '@wm/...';    + entry in requiredComponentModules
//   import { HeaderComponent as PartialHeaderComponent} from '../../partials/header/header.component'; + requiredPartialModules
// Only ADDS missing imports – never removes or reorders existing ones. Pure Node.
//
// Usage: node wm-sync-imports.mjs --app <appRoot> --component <name|dir> [--check]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { listComponents, read } from './lib/wm-project.mjs';

const args = process.argv.slice(2);
const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
if (args.includes('--help') || !opt('--component')) { console.log('Usage: node wm-sync-imports.mjs --app <appRoot> --component <name|dir> [--check]'); process.exit(args.includes('--help') ? 0 : 1); }
const appRoot = path.resolve(opt('--app') || process.cwd());
const HERE = path.dirname(fileURLToPath(import.meta.url));
const SELECTORS = JSON.parse(fs.readFileSync(path.join(HERE, 'data/selectors.json'), 'utf8'));
const { widgetRoots } = JSON.parse(fs.readFileSync(path.join(HERE, 'data/widget-imports.json'), 'utf8'));
const SKIP = new Set(['wmImageCache', 'wmSmoothscroll', 'wmLiveActions']);

const target = opt('--component');
const comp = listComponents(appRoot).find(c => c.name === target || c.dir === path.resolve(target));
if (!comp) { console.error(`Component ${target} not found.`); process.exit(1); }
const tsFile = comp.file('ts');
let ts = read(tsFile);
const html = read(comp.file('html')) || '';

// 1+2. For every element: find the Studio widget whose transpiled root matches (same element, superset of
//      its wm-attributes – most specific wins) and add that widget's full import list (main + companions,
//      exactly as the generator does). Anything else falls back to the selector map.
const need = new Map(); // local -> {name, from}
const addImp = (i) => { const local = i.as || `WM_${i.name}`; if (!need.has(local)) need.set(local, { name: i.name, from: i.from, local }); };
for (const m of html.matchAll(/<([a-z][a-z0-9-]*)((?:\s+[^\s=>]+(?:=(?:"[^"]*"|\'[^\']*\'|[^\s>"\']+))?)*)\s*\/?>/g)) {
  const el = m[1];
  const attrs = new Set([...m[2].matchAll(/\s\*?(wm[A-Z][A-Za-z]*|partialContainer|accessroles|lazyLoad)(?=[\s=>]|$)/g)].map(a => a[1]).filter(a => !SKIP.has(a)));
  if (!attrs.size && !SELECTORS[`<${el}>`]) continue;
  // rows without wm-attributes only identify custom elements (<wm-select>, <wm-input>, ...)
  const rows = widgetRoots.filter(r => r.attrs.length ? r.attrs.every(a => attrs.has(a)) && (r.element === el || !el.includes('-')) : (el.includes('-') && r.element === el));
  const best = rows.length ? Math.max(...rows.map(r => r.attrs.length + (r.element === el ? 0.5 : 0))) : -1;
  const chosen = rows.filter(r => r.attrs.length + (r.element === el ? 0.5 : 0) === best && best > 0);
  if (chosen.length) { chosen[0].imports.forEach(addImp); }
  // every attribute/element still needs its own directive (e.g. wmFormField inside a form)
  for (const u of [...attrs, ...(SELECTORS[`<${el}>`] ? [`<${el}>`] : [])]) {
    const cands = SELECTORS[u];
    if (!cands) { console.warn(`! unknown selector ${u}`); continue; }
    if (u === '<wm-input>') { cands.forEach(addImp); continue; }
    if (u === 'wmPrefab') { addImp({ name: 'PrefabDirective', from: '@wm/components/prefab' }); addImp({ name: 'PrefabDirective', from: '@wm/runtime/base', as: 'PrefabLoader' }); continue; }
    if (u === 'partialContainer') { addImp({ name: 'PartialParamHandlerDirective', from: '@wm/components/base' }); addImp({ name: 'PartialContainerDirective', from: '@wm/components/base' }); continue; }
    if (!cands.some(c => [...need.values()].some(n => n.name === c.name && n.from === c.from))) addImp(cands.find(c => !c.from.startsWith('@wm/runtime')) || cands[0]);
  }
}
// 3. static partial references
const partials = [...new Set([...html.matchAll(/\spartialContainer\b[^>]*?\scontent="([A-Za-z_]\w*)"/g)].map(m => m[1]))]
  .filter(p => fs.existsSync(path.join(appRoot, 'src/app/partials', p)) && p !== comp.name);
const relToPartials = path.relative(comp.dir, path.join(appRoot, 'src/app/partials')).split(path.sep).join('/');

const missing = [...need.values()].filter(i => !new RegExp(`\\bas ${i.local.replace('$', '\\$')}\\b`).test(ts) && !new RegExp(`import \\{ ${i.name} \\} from '${i.from}'`).test(ts));
const missingPartials = (comp.kind === 'PAGE' || comp.kind === 'PARTIAL') ? partials.filter(p => !ts.includes(`partials/${p}/${p}.component'`)) : [];
if (!missing.length && !missingPartials.length) { console.log(`✓ ${path.relative(appRoot, tsFile)} already imports everything its template uses.`); process.exit(0); }
for (const i of missing) console.log(`${args.includes('--check') ? 'missing' : 'add'}  ${i.local}  (${i.name} from ${i.from})`);
for (const p of missingPartials) console.log(`${args.includes('--check') ? 'missing' : 'add'}  partial ${p}`);
if (args.includes('--check')) process.exit(1);

// insert import lines after the last existing import statement
const importBlock = missing.map(i => `import { ${i.name} as ${i.local} } from '${i.from}';`).join('\n');
const pCls = (p) => p.charAt(0).toUpperCase() + p.slice(1) + 'Component';
const partialBlock = missingPartials.map(p => `import { ${pCls(p)} as Partial${pCls(p)}} from '${relToPartials}/${p}/${p}.component';`).join('\n');
const lastImport = [...ts.matchAll(/^import .*;$/gm)].pop();
const insertAt = lastImport.index + lastImport[0].length;
ts = ts.slice(0, insertAt) + '\n' + [importBlock, partialBlock].filter(Boolean).join('\n') + ts.slice(insertAt);

const addToArray = (src, arrName, items) => {
  if (!items.length) return src;
  const re = new RegExp(`(const ${arrName}(?:: any\\[\\])?\\s*=\\s*\\[)([\\s\\S]*?)(\\n\\];)`);
  const m = src.match(re);
  if (!m) { console.error(`Could not find "${arrName}" in ${tsFile}; add manually: ${items.join(', ')}`); process.exit(1); }
  const body = m[2].replace(/\s*$/, '');
  const sep = body.trim() ? ',\n\t' : '\n    ';
  return src.replace(re, `$1${body}${sep}${items.join(',\n\t')}$3`);
};
ts = addToArray(ts, 'requiredComponentModules', missing.map(i => i.local));
ts = addToArray(ts, 'requiredPartialModules', missingPartials.map(p => `Partial${pCls(p)}`));
fs.writeFileSync(tsFile, ts);
console.log(`Updated ${path.relative(appRoot, tsFile)}.`);
