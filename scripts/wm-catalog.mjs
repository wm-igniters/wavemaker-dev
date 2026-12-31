#!/usr/bin/env node
// Regenerates the widget catalog (references/widget-catalog.md) and the selector→import map
// (scripts/data/selectors.json) from the app's INSTALLED @wavemaker/app-ng-runtime, so the skill stays
// accurate when an app runs a different runtime version than the one the skill was built against.
//
// Usage: node wm-catalog.mjs --app <appRoot> [--out-md <file>] [--out-json <file>]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadRuntime, resolveAppRoot } from './lib/wm-runtime.mjs';

const args = process.argv.slice(2);
const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const HERE = path.dirname(fileURLToPath(import.meta.url));
if (args.includes('--help')) { console.log('Usage: node wm-catalog.mjs --app <appRoot> [--out-md file] [--out-json file]'); process.exit(0); }
const appRoot = resolveAppRoot(opt('--app') || process.cwd());
const outMd = opt('--out-md') || path.join(HERE, '../references/widget-catalog.md');
const outJson = opt('--out-json') || path.join(HERE, 'data/selectors.json');
const { transpiler, version, runtimeDir: RT, pkg: rtPkg } = await loadRuntime(appRoot);

// tsconfig "paths" give the public alias of each runtime folder
const tsconfig = JSON.parse(fs.readFileSync(path.join(appRoot, 'tsconfig.json'), 'utf8').replace(/^\s*\/\/.*$/gm, ''));
const alias = {};
for (const [k, v] of Object.entries(tsconfig.compilerOptions.paths || {})) if (k.startsWith('@wm/') && !k.includes('*')) alias[v[0].replace(/\/$/, '').replace(/node_modules\/@wavemaker(-ai)?\/app-ng-runtime\//, '')] = k;
const modAlias = (d) => alias[d] || '@wm/' + d;

const bundles = [];
(function walk(d) {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) walk(p); else if (f === 'index.mjs' && d.endsWith('fesm2022')) bundles.push(p);
  }
})(RT);

// ---------------- selectors
const selectors = {};
const addSel = (key, e) => { (selectors[key] ||= []); if (!selectors[key].some(x => x.name === e.name && x.from === e.from)) selectors[key].push(e); };
const classInfo = {}; // class name -> {from, methods, src}
for (const f of bundles) {
  const relDir = path.relative(RT, path.dirname(path.dirname(f)));
  const from = modAlias(relDir);
  const s = fs.readFileSync(f, 'utf8');
  const pats = [
    /ɵɵngDeclare(?:Component|Directive)\(\{[\s\S]{0,400}?type: ([A-Za-z0-9_$]+),()[\s\S]{0,600}?selector: "((?:[^"\\]|\\.)+)"/g,
    /ngDeclareClassMetadata\(\{[\s\S]{0,200}?type: ([A-Za-z0-9_$]+),\s*decorators: \[\{\s*type: (Component|Directive),\s*args: \[\{[\s\S]{0,3000}?selector: "((?:[^"\\]|\\.)+)"/g,
    /ɵsetClassMetadata\(([A-Za-z0-9_$]+), \[\{\s*type: (Component|Directive),\s*args: \[\{[\s\S]{0,3000}?selector: "((?:[^"\\]|\\.)+)"/g,
  ];
  for (const re of pats) for (const m of s.matchAll(re)) {
    const cls = m[1].split('$')[0], sel = m[3].replace(/\\"/g, '"');
    const e = { name: cls, from, selector: sel };
    for (const part of sel.split(',')) {
      for (const a of part.matchAll(/\[([A-Za-z][A-Za-z0-9-]*)(?:=[^\]]*)?\]/g)) addSel(a[1], e);
      const el = part.trim().match(/^([a-z][a-z0-9]*-[a-z0-9-]*)(\[|:|$)/);
      if (el) addSel(`<${el[1]}>`, e);
    }
  }
  // public methods per class (heuristic: tab-indented method definitions inside "var X = class X")
  for (const m of s.matchAll(/(?:var|let) ([A-Z][A-Za-z0-9_]*) = class (?:[A-Za-z0-9_$]+ )?extends ([A-Za-z0-9_$.]+) \{([\s\S]*?)\n\};/g)) {
    const methods = [...m[3].matchAll(/^\t(?:async )?([a-zA-Z][A-Za-z0-9_]*)\([^)]*\) \{/gm)].map(x => x[1])
      .filter(n => !/^(ng[A-Z]|constructor$|onPropertyChange$|onStyleChange$|handleEvent$|registerReadOnlyProps$|init$)/.test(n));
    classInfo[m[1]] = { from, extends: m[2], methods: [...new Set(methods)] };
  }
}

// ---------------- props & events per Studio tag
const props = {}, events = {};
function mapBlock(s, i) { i = s.indexOf('[', i); let d = 0; for (let j = i; j < s.length; j++) { if (s[j] === '[') d++; else if (s[j] === ']' && --d === 0) return s.slice(i + 1, j); } return ''; }
for (const f of bundles.filter(b => b.includes('/components/'))) {
  const s = fs.readFileSync(f, 'utf8');
  const evs = [...new Set([...s.matchAll(/invokeEventCallback\("([a-zA-Z]+)"/g)].map(m => m[1]))];
  for (const m of s.matchAll(/register\("(wm-[a-z0-9-]+)",\s*(\/\* @__PURE__ \*\/\s*new Map\(|([A-Za-z0-9_$]+)\))/g)) {
    let block = '';
    if (m[3]) { const mm = s.match(new RegExp(`(?:const|let|var)\\s+${m[3].replace('$', '\\$')}\\s*=\\s*(?:/\\* @__PURE__ \\*/\\s*)?new Map\\(`)); if (mm) block = mapBlock(s, mm.index); }
    else block = mapBlock(s, m.index + m[0].length - 1);
    const names = [...block.matchAll(/\[\s*"([A-Za-z0-9_.-]+)"\s*,/g)].map(x => x[1]);
    for (const sp of block.matchAll(/\.\.\.([A-Za-z0-9_$]+)/g)) {
      const mm = s.match(new RegExp(`(?:const|let|var)\\s+${sp[1].replace('$', '\\$')}\\s*=\\s*(?:/\\* @__PURE__ \\*/\\s*)?new Map\\(`));
      if (mm) names.push(...[...mapBlock(s, mm.index).matchAll(/\[\s*"([A-Za-z0-9_.-]+)"\s*,/g)].map(x => x[1]));
    }
    for (const sm of s.matchAll(/\.set\("([a-z0-9_.-]+)"/g)) if (m[1] === 'wm-form' || m[1] === 'wm-liveform' || m[1] === 'wm-livefilter') names.push(sm[1]);
    props[m[1]] = [...new Set([...(props[m[1]] || []), ...names])].sort();
    events[m[1]] = evs;
  }
}
const PROP_ALIAS = { 'wm-text': 'wm-input-text', 'wm-gridrow': 'wm-layout-grid-row', 'wm-pagedialog': 'wm-partialdialog', 'wm-dialogactions': 'wm-dialogfooter' };

// ---------------- catalog rows
const rows = [];
for (const [tag, imports] of transpiler.WIDGET_IMPORTS) {
  if (!tag.startsWith('wm-') && tag !== 'spa-page-content') continue;
  let res = null; try { res = transpiler.transpile(`<${tag} name="${tag.replace(/^wm-/, '').replace(/-/g, '')}1"></${tag}>`); } catch (e) { /* ignore */ }
  const markup = res && res.markup ? res.markup.trim() : '';
  const first = markup.split('\n')[0];
  const sel = (first.match(/^<([a-z][a-z0-9-]*)((?:\s+[^\s=>]+(?:="[^"]*")?)*)/) || []);
  const wmAttr = sel[2] ? (sel[2].match(/\s(wm[A-Z][A-Za-z]*)/) || [])[1] : null;
  const mainImport = (imports || []).filter(i => !String(i.from).startsWith('@angular')).slice(-1)[0];
  const STOP = new Set(['BaseComponent', 'StylableComponent', 'BaseContainerComponent', 'FragmentMonitor']);
  const methodsOf = (cls, depth = 0) => {
    const c = classInfo[cls]; if (!c || depth > 6 || STOP.has(cls)) return [];
    const parent = (c.extends || '').split('.').pop();
    return [...c.methods, ...methodsOf(parent, depth + 1)];
  };
  const ci = mainImport && { methods: [...new Set(methodsOf(mainImport.name))] };
  rows.push({
    tag, element: sel[1] || '', directive: wmAttr || (sel[1] && sel[1].includes('-') ? `<${sel[1]}>` : ''),
    imports: [...new Map((imports || []).map(i => [`${i.as || 'WM_' + i.name}|${i.from}`, i])).values()],
    props: props[tag] || props[PROP_ALIAS[tag]] || [], events: events[tag] || events[PROP_ALIAS[tag]] || [],
    methods: ci ? ci.methods.filter(n => !n.startsWith('_')).slice(0, 40) : [],
    sample: first.length > 260 ? first.slice(0, 257) + '...' : first,
  });
}
fs.writeFileSync(outJson, JSON.stringify(Object.fromEntries(Object.entries(selectors).sort()), null, 1));
// Full import set the generator adds per Studio tag, keyed by the root element + wm attributes the tag
// transpiles to (used by wm-sync-imports.mjs to add companion modules exactly like the generator).
const widgetRoots = [];
for (const [tag, imports] of transpiler.WIDGET_IMPORTS) {
  if (!imports || !imports.length || !tag.startsWith('wm-')) continue;
  let res = null; try { res = transpiler.transpile(`<${tag} name="x1"></${tag}>`); } catch (e) { /* ignore */ }
  const first = res && res.markup ? res.markup.trim().split('\n')[0] : '';
  const m = first.match(/^<([a-z][a-z0-9-]*)((?:\s+[^\s=>]+(?:="[^"]*")?)*)/);
  if (!m) continue;
  const attrs = [...m[2].matchAll(/\s(wm[A-Z][A-Za-z]*|partialContainer)(?=[\s=>]|$)/g)].map(a => a[1]).filter(a => !['wmImageCache', 'wmSmoothscroll'].includes(a));
  widgetRoots.push({ tag, element: m[1], attrs, imports: [...new Map(imports.map(i => [`${i.as || 'WM_' + i.name}|${i.from}`, { name: i.name, from: i.from, as: i.as || null }])).values()] });
}
fs.writeFileSync(path.join(path.dirname(outJson), 'widget-imports.json'), JSON.stringify({ runtime: version, widgetRoots }, null, 1));

const GENERIC_EVENTS = 'click, dblclick, mouseenter, mouseleave, focus, blur, keydown, keyup, keypress, tap, swipeup/down/left/right (bound as `<event>.event="..."`)';
let md = `# WaveMaker widget catalog (generated)

Generated by \`scripts/wm-catalog.mjs\` from **${rtPkg} ${version}**. Regenerate it for another app with
\`node scripts/wm-catalog.mjs --app <appRoot>\` – runtime versions differ in props/events.

How to read a row:
- **Studio tag** – the WaveMaker markup name (what \`wm-transpile.mjs\` accepts, what Studio docs describe).
- **Angular markup** – the element + directive attribute the generated template uses (\`<button wmButton ...>\`).
- **Imports** – what the component \`.ts\` must import and list in \`requiredComponentModules\` (generated alias \`WM_<Class>\`; ngx/@angular modules keep their \`as\` alias).
- **Props** – attribute names accepted (static: \`caption="Save"\`; bound: \`caption.bind="Variables.x.dataSet.name"\`; also settable from script: \`Page.Widgets.<name>.caption = '...'\`).
- **Widget events** – events raised by the widget itself (\`<event>.event="handler(...)"\`). DOM events available on every widget: ${GENERIC_EVENTS}.
- **Methods** – callable from script as \`Page.Widgets.<name>.<method>()\` (heuristic list of public methods on the main class; check the class in node_modules before relying on a rarely used one).

`;
for (const r of rows.sort((a, b) => a.tag.localeCompare(b.tag))) {
  md += `## ${r.tag}\n\n`;
  md += `- **Angular markup:** \`${r.sample.replace(/`/g, "'")}\`\n`;
  md += `- **Imports:** ${r.imports.map(i => `\`${i.name}\` from \`${i.from}\`${i.as ? ` as \`${i.as}\`` : ''}`).join(', ') || '—'}\n`;
  if (r.props.length) md += `- **Props (${r.props.length}):** ${r.props.join(', ')}\n`;
  if (r.events.length) md += `- **Widget events:** ${r.events.join(', ')}\n`;
  if (r.methods.length) md += `- **Methods:** ${r.methods.join(', ')}\n`;
  md += '\n';
}
fs.writeFileSync(outMd, md);
console.log(`Wrote ${rows.length} widgets to ${path.relative(process.cwd(), outMd)} and ${Object.keys(selectors).length} selectors to ${path.relative(process.cwd(), outJson)} (runtime ${version}).`);
