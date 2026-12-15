#!/usr/bin/env node
// Inventory + consistency checker for WaveMaker-generated Angular apps. Pure Node (no npm install needed).
//
// Usage:
//   node wm-inspect.mjs --app <appRoot>                 full report (errors, warnings, info)
//   node wm-inspect.mjs --app <appRoot> --summary       inventory only
//   node wm-inspect.mjs --app <appRoot> --component X   checks for one page/partial/prefab only
//   node wm-inspect.mjs --app <appRoot> --json          machine-readable output
// Exit code 1 when any ERROR is found.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { listComponents, appComponent, read, decodeEntities, markupExpressions, variableExpressions,
  existingExpressionKeys, projectProperties, rel } from './lib/wm-project.mjs';

const args = process.argv.slice(2);
const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
if (args.includes('--help')) { console.log('Usage: node wm-inspect.mjs --app <appRoot> [--summary] [--component <name>] [--json]'); process.exit(0); }

function findRoot(d) {
  d = path.resolve(d);
  while (!(fs.existsSync(path.join(d, 'angular.json')) && fs.existsSync(path.join(d, 'src/app')))) {
    const p = path.dirname(d); if (p === d) { console.error('Not a WaveMaker Angular app (angular.json + src/app not found).'); process.exit(1); } d = p;
  }
  return d;
}
const appRoot = findRoot(opt('--app') || process.cwd());
const HERE = path.dirname(fileURLToPath(import.meta.url));
const SELECTORS = JSON.parse(fs.readFileSync(path.join(HERE, 'data/selectors.json'), 'utf8'));
// Attributes that need no import of their own: read by a parent widget, matched through the element
// selector, or (wmLiveActions / wmFormWidget inside lists & table templates) optional – Studio omits them too.
const ATTR_ONLY = new Set(['wmImageCache', 'wmSmoothscroll', 'wmPopover', 'wmLiveActions', 'wmFormWidget']);

const findings = [];
const add = (level, where, msg, fix) => findings.push({ level, where, msg, fix });

// ---------------------------------------------------------------- project facts
const pkg = JSON.parse(read(path.join(appRoot, 'package.json')) || '{}');
const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
const props = projectProperties(appRoot);
const installedRt = (() => { try { return JSON.parse(read(path.join(appRoot, 'node_modules/@wavemaker/app-ng-runtime/package.json'))).version; } catch (e) { return null; } })();
const facts = {
  app: props.displayName, type: props.type, platform: props.platformType, homePage: props.homePage,
  securityEnabled: props.securityEnabled, defaultLanguage: props.defaultLanguage,
  supportedLanguages: Object.keys(props.supportedLanguages || {}),
  wmRuntime: deps['@wavemaker/app-ng-runtime'], wmRuntimeInstalled: installedRt,
  angular: deps['@angular/core'], typescript: deps['typescript'], node: pkg.engines && pkg.engines.node, npm: pkg.engines && pkg.engines.npm,
  serviceDefSources: props.serviceDefSources,
};
if (installedRt && deps['@wavemaker/app-ng-runtime'] && installedRt !== deps['@wavemaker/app-ng-runtime'].replace(/^[\^~]/, '')) {
  add('ERROR', 'node_modules', `Installed @wavemaker/app-ng-runtime ${installedRt} differs from package.json ${deps['@wavemaker/app-ng-runtime']}`, 'Run "npm install" (do not upgrade the runtime independently of @wavemaker/variables / foundation-css).');
}
for (const p of ['@wavemaker/variables', '@wavemaker/foundation-css', '@wavemaker/custom-widgets-m3']) {
  if (deps[p] && deps['@wavemaker/app-ng-runtime'] && deps[p] !== deps['@wavemaker/app-ng-runtime']) add('WARN', 'package.json', `${p} ${deps[p]} != @wavemaker/app-ng-runtime ${deps['@wavemaker/app-ng-runtime']}`, 'WaveMaker packages are released together; keep them on the same version.');
}

// ---------------------------------------------------------------- components
const comps = listComponents(appRoot);
const pages = comps.filter(c => c.kind === 'PAGE'), partials = comps.filter(c => c.kind === 'PARTIAL'),
  prefabs = comps.filter(c => c.kind === 'PREFAB'), prefabPartials = comps.filter(c => c.kind === 'PREFAB_PARTIAL');
const pageNames = new Set(pages.map(c => c.name)), partialNames = new Set(partials.map(c => c.name)), prefabNames = new Set(prefabs.map(c => c.name));

// ---------------------------------------------------------------- routes
const routesSrc = read(path.join(appRoot, 'src/app/app.routes.ts')) || '';
const routes = new Map();
for (const m of routesSrc.matchAll(/path:\s*"([^"]+)",\s*pathMatch:\s*"full",\s*loadComponent:\s*\(\)\s*=>\s*import\(\s*"([^"]+)"\s*\)\.then\(\s*m\s*=>\s*m\.(\w+)\s*\),([\s\S]*?)data:\s*\{\s*pageName:\s*"([^"]+)"/g)) {
  routes.set(m[1], { importPath: m[2], cls: m[3], guards: m[4], pageName: m[5] });
}
const usesAuthGuard = /AuthGuard\)\.canActivate/.test(routesSrc);
for (const p of pages) {
  const r = routes.get(p.name);
  if (!r) { add('ERROR', `pages/${p.name}`, 'Page folder has no route in src/app/app.routes.ts – it can never be navigated to.', `Add a route block (copy an existing one) with path "${p.name}", data.pageName "${p.name}". See references/routing-and-navigation.md.`); continue; }
  if (r.importPath !== `./pages/${p.name}/${p.name}.component`) add('ERROR', 'app.routes.ts', `Route "${p.name}" imports ${r.importPath}`, `Expected "./pages/${p.name}/${p.name}.component".`);
  if (r.pageName !== p.name) add('ERROR', 'app.routes.ts', `Route "${p.name}" has data.pageName "${r.pageName}"`, 'path and data.pageName must both equal the page folder name.');
}
for (const [name] of routes) if (!pageNames.has(name)) add('ERROR', 'app.routes.ts', `Route "${name}" points to a page folder that does not exist.`, 'Remove the route or restore the page.');
if (props.homePage && !pageNames.has(props.homePage)) add('ERROR', 'wm-project-properties.ts', `homePage "${props.homePage}" does not exist.`, 'Update homePage in BOTH src/app/wm-project-properties.ts and src/app/wmProperties.js.');
if (props.securityEnabled && !usesAuthGuard) add('WARN', 'app.routes.ts', 'securityEnabled=true but no route uses AuthGuard.', 'Secured pages normally carry canActivate: [route => inject(AuthGuard).canActivate(route)].');

// ---------------------------------------------------------------- lazy modules / prefab config
const lazySrc = read(path.join(appRoot, 'src/framework/util/lazy-module-routes.ts')) || '';
const blockKeys = (name) => {
  const m = lazySrc.match(new RegExp(`export const ${name} = \\{([\\s\\S]*?)\\n\\}`));
  return new Set(m ? [...m[1].matchAll(/^ {4}"?([\w$]+)"?:\s*\{/gm)].map(x => x[1]) : []);
};
const lazyPartials = blockKeys('partialLazyModules'), lazyPrefabs = blockKeys('prefabLazyModules'), lazyPrefabPartials = blockKeys('prefabPartialLazyModules');
for (const p of partials) if (!lazyPartials.has(p.name)) add('ERROR', `partials/${p.name}`, 'Partial is not registered in partialLazyModules (src/framework/util/lazy-module-routes.ts). Partials are ALWAYS loaded through this map at runtime, so it will render empty.', 'Add an entry like the existing ones.');
for (const k of lazyPartials) if (!partialNames.has(k)) add('ERROR', 'lazy-module-routes.ts', `partialLazyModules.${k} has no folder src/app/partials/${k}.`, 'Remove the entry or restore the partial (build will fail on the dynamic import).');
for (const p of prefabs) if (!lazyPrefabs.has(p.name)) add('ERROR', `prefabs/${p.name}`, 'Prefab is not registered in prefabLazyModules.', 'Add an entry in src/framework/util/lazy-module-routes.ts.');
for (const p of prefabPartials) if (!lazyPrefabPartials.has(`${p.prefab}_${p.name}`)) add('ERROR', `prefabs/${p.prefab}/partials/${p.name}`, `Prefab partial missing from prefabPartialLazyModules ("${p.prefab}_${p.name}").`, 'Add an entry in src/framework/util/lazy-module-routes.ts.');
const prefabCfg = read(path.join(appRoot, 'src/app/prefabs/prefab-config.ts')) || '';
const registeredPrefabs = new Set([...prefabCfg.matchAll(/registerPrefabConfig\('([^']+)'/g)].map(m => m[1]));
for (const p of prefabs) {
  if (!registeredPrefabs.has(p.name)) add('ERROR', `prefabs/${p.name}`, 'Prefab not registered in src/app/prefabs/prefab-config.ts.', 'registerPrefabConfig(name, config) is required for properties/events.');
  if (!fs.existsSync(path.join(appRoot, `src/servicedefs/${p.name}-prefab-servicedefs.json`))) add('WARN', `prefabs/${p.name}`, `src/servicedefs/${p.name}-prefab-servicedefs.json not found.`, 'Prefab service variables need their service definitions at runtime.');
}

// ---------------------------------------------------------------- app-level data
const appVarsSrc = read(path.join(appRoot, 'src/app/app.component.variables.ts')) || '';
const varNames = (src) => new Set([...(src || '').matchAll(/^ {2,4}"?([A-Za-z_$][\w$]*)"?\s*:\s*\{\s*\n\s*"?_id"?\s*:/gm)].map(m => m[1]));
const appVars = varNames(appVarsSrc);
const appScript = read(path.join(appRoot, 'src/app/app.component.script.js')) || '';
const definedFns = (src, objName) => new Set([...(src || '').matchAll(new RegExp(`\\b${objName}\\.([A-Za-z_$][\\w$]*)\\s*=\\s*(?:async\\s+)?(?:function|\\(|[A-Za-z_$][\\w$]*\\s*=>)`, 'g'))].map(m => m[1]));
const appFns = definedFns(appScript, 'App');
for (const m of appVarsSrc.matchAll(/"pageName"\s*:\s*"([^"]+)"/g)) if (!pageNames.has(m[1])) add('WARN', 'app.component.variables.ts', `Navigation action targets missing page "${m[1]}" (fails only when invoked).`, 'Fix pageName, create the page, or remove the unused action.');

// angular.json lazy script bundles
let lazyBundles = new Set();
try {
  const aj = JSON.parse(read(path.join(appRoot, 'angular.json')));
  const proj = Object.values(aj.projects)[0];
  for (const s of proj.architect.build.options.scripts || []) if (typeof s === 'object' && s.inject === false) lazyBundles.add(s.bundleName + '.js');
} catch (e) { /* ignore */ }
const NEEDS_SCRIPTS = {
  wmTable: ['node_modules-wavemaker-app-ng-runtime-scripts-datatable-datatable.js', 'node_modules-jquery-ui-ui-widgets-resizable.js'],
  wmList: ['node_modules-jquery-ui-ui-widgets-droppable.js', 'node_modules-jquery-ui-ui-widgets-sortable.js'],
  wmChart: ['node_modules-d3-dist-d3.min.js', 'node_modules-wavemaker-nvd3-build-nv.d3.min.js'],
};

// ---------------------------------------------------------------- per component checks
const onlyComp = opt('--component');
const BUILTIN_CTX = new Set(['Variables', 'Actions', 'Widgets', 'App', 'pageParams', 'partialParams', 'appLocale', 'item', 'row', '$event', 'widget', 'Math', 'Date', 'JSON', 'parseInt', 'parseFloat', 'isNaN', 'Number', 'String', 'Boolean', 'Object', 'Array', 'undefined', 'null', 'true', 'false', 'this', 'Prefab', 'Page', 'Partial', 'Viewport', 'activePageName',
  // methods provided by the widget's own context (wizard actions, dialogs, login form)
  'skip', 'cancel', 'previous', 'next', 'done', 'doLogin', 'closeDialog', 'onOk', 'onCancel', 'onClose', 'onOpen', 'onEscape']);
const stats = { pages: pages.length, partials: partials.length, prefabs: prefabs.length, prefabPartials: prefabPartials.length, variables: 0, missingExpressions: 0 };

for (const c of comps) {
  if (onlyComp && c.name !== onlyComp) continue;
  const where = rel(appRoot, c.dir);
  const files = Object.fromEntries(['ts', 'html', 'css', 'script.js', 'variables.ts', 'expressions.ts'].map(e => [e, read(c.file(e))]));
  for (const [e, v] of Object.entries(files)) if (v === null) add('ERROR', where, `Missing ${c.name}.component.${e}`, 'Every page/partial/prefab needs all six files (see references/page-structure.md).');
  const ts = files.ts || '', html = files.html || '', script = files['script.js'] || '', vars = files['variables.ts'] || '';

  // class / selector / name conventions
  const kindWord = { PAGE: 'page', PARTIAL: 'partial', PREFAB: 'prefab', PREFAB_PARTIAL: 'partial' }[c.kind];
  const nameProp = { PAGE: 'pageName', PARTIAL: 'partialName', PREFAB: 'prefabName', PREFAB_PARTIAL: 'partialName' }[c.kind];
  const sel = ts.match(/selector:\s*'([^']+)'/);
  if (sel && sel[1] !== `app-${kindWord}-${c.name}`) add('ERROR', where, `selector is '${sel[1]}', expected 'app-${kindWord}-${c.name}'`, 'Page CSS and the runtime rely on this selector.');
  const np = ts.match(new RegExp(`${nameProp}\\s*=\\s*'([^']+)'`));
  if (np && np[1] !== c.name) add('ERROR', where, `${nameProp} is '${np[1]}', expected '${c.name}'`, 'Must equal the folder name.');
  if (ts && !/useExisting:\s*\w+Component/.test(ts)) add('WARN', where, 'UserDefinedExecutionContext provider missing.', 'Keep the generated providers block.');

  // widget imports
  const used = new Set();
  for (const m of html.matchAll(/<([a-z][a-z0-9-]*)((?:\s+[^\s=>]+(?:=(?:"[^"]*"|\'[^\']*\'|[^\s>"\']+))?)*)\s*\/?>/g)) {
    if (m[1].includes('-') && SELECTORS[`<${m[1]}>`]) used.add(`<${m[1]}>`);
    for (const a of m[2].matchAll(/\s\*?(wm[A-Z][A-Za-z]*|partialContainer|accessroles|lazyLoad)(?=[\s=>]|$)/g)) used.add(a[1]);
  }
  const missingImports = [];
  for (const u of used) {
    if (ATTR_ONLY.has(u)) continue;
    const cands = SELECTORS[u];
    if (!cands) { add('WARN', where, `Unknown widget selector "${u}" – not found in the runtime catalog.`, 'Check spelling against references/widget-catalog.md.'); continue; }
    if (!cands.some(x => new RegExp(`\\b${x.name}\\b`).test(ts))) missingImports.push(`${cands[0].name} (${cands[0].from})`);
  }
  if (missingImports.length) add('ERROR', where, `Markup uses widgets whose directive is not imported: ${[...new Set(missingImports)].join(', ')}`, 'The build does NOT catch this (fullTemplateTypeCheck/strictTemplates are off): the widget silently fails to render. Run: node scripts/wm-sync-imports.mjs --app . --component ' + c.name);

  // lazy scripts
  const root = html.match(/^\s*<[^>]+>/);
  const loadAttr = root && root[0].match(/scripts-to-load="([^"]*)"/);
  const loaded = new Set(loadAttr ? loadAttr[1].split(',') : []);
  for (const [w, need] of Object.entries(NEEDS_SCRIPTS)) {
    if (new RegExp(`\\s${w}[\\s=>]`).test(html)) {
      const miss = need.filter(n => !loaded.has(n) && (lazyBundles.size === 0 || lazyBundles.has(n)));
      if (miss.length && c.kind !== 'PREFAB_PARTIAL') add('WARN', where, `${w} used but root element lacks scripts-to-load: ${miss.join(',')}`, 'Add them to the scripts-to-load attribute of the root wmPage/wmPartial/wmPrefabContainer element (comma separated).');
    }
  }

  // partial references
  for (const m of html.matchAll(/\spartialContainer\b[^>]*?\scontent="([A-Za-z_][\w]*)"/g)) {
    const pn = m[1];
    const ok = c.kind === 'PREFAB' || c.kind === 'PREFAB_PARTIAL' ? (lazyPrefabPartials.has(`${c.prefab || c.name}_${pn}`) || partialNames.has(pn)) : partialNames.has(pn);
    if (!ok) add('ERROR', where, `content="${pn}" refers to a partial that does not exist.`, 'Create the partial or fix the name.');
  }
  for (const m of script.matchAll(/\.content\s*=\s*['"]([A-Za-z_]\w*)['"]/g)) {
    if (!partialNames.has(m[1]) && !lazyPrefabPartials.has(`${c.prefab || c.name}_${m[1]}`)) add('ERROR', where, `Script sets .content = "${m[1]}" but no such partial is registered.`, 'Register the partial in lazy-module-routes.ts.');
  }
  for (const m of html.matchAll(/\sprefabname="([^"]+)"/g)) if (!prefabNames.has(m[1])) add('ERROR', where, `Prefab "${m[1]}" used but src/app/prefabs/${m[1]} does not exist.`, '');

  // variables, handlers, expressions
  const ownVars = varNames(vars);
  stats.variables += ownVars.size;
  const mk = markupExpressions(html), vr = variableExpressions(vars);
  const exprs = [...mk.binds, ...mk.events, ...vr.binds, ...vr.events];
  const scope = c.kind === 'PAGE' ? 'Page' : c.kind === 'PREFAB' ? 'Prefab' : 'Partial';
  const fns = definedFns(script, scope);
  // Prefab partials can also call functions of their prefab
  if (c.kind === 'PREFAB_PARTIAL') { const ps = read(path.join(appRoot, 'src/app/prefabs', c.prefab, `${c.prefab}.component.script.js`)); for (const f of definedFns(ps, 'Prefab')) fns.add(f); }
  const prefabVars = c.kind === 'PREFAB_PARTIAL' ? varNames(read(path.join(appRoot, 'src/app/prefabs', c.prefab, `${c.prefab}.component.variables.ts`))) : new Set();
  for (const e of exprs) {
    for (const m of e.matchAll(/\b(Variables|Actions)\.([A-Za-z_$][\w$]*)/g)) {
      const n = m[2];
      if (!ownVars.has(n) && !(c.kind !== 'PREFAB' && appVars.has(n)) && !prefabVars.has(n)) add('WARN', where, `${m[1]}.${n} is referenced but not defined in this component${c.kind !== 'PREFAB' ? ' or the app' : ''}.`, 'Binding resolves to undefined. Check the name or define the variable.');
    }
  }
  for (const e of [...mk.events, ...vr.events]) {
    for (const stmt of e.split(';')) {
      const m = stmt.trim().match(/^([A-Za-z_$][\w$]*)\s*\(/);
      if (!m || BUILTIN_CTX.has(m[1])) continue;
      if (!fns.has(m[1])) add('WARN', where, `Handler ${m[1]}() is referenced in markup/variables but ${scope}.${m[1]} is not defined in ${c.name}.component.script.js.`, `Define ${scope}.${m[1]} = function (...) {...} in the script (signature: see references/javascript-and-typescript.md).`);
    }
  }
  const existing = existingExpressionKeys(files['expressions.ts']);
  const miss = [...new Set(exprs)].filter(e => !existing.has(e));
  if (miss.length) { stats.missingExpressions += miss.length; add('INFO', where, `${miss.length} binding/event expression(s) not precompiled in ${c.name}.component.expressions.ts.`, 'Works via runtime JIT unless a CSP blocks eval. Run: node scripts/wm-expressions.mjs --app . --component ' + c.name + ' --write'); }

  // duplicate template refs (Angular compile error)
  const refs = [...html.matchAll(/#([A-Za-z_]\w*\d+)\b/g)].map(m => m[1]);
  const dups = [...new Set(refs.filter((r, i) => refs.indexOf(r) !== i))];
  if (dups.length) add('ERROR', where, `Duplicate template reference variable(s): ${dups.join(', ')}`, 'Rename the copies (wm-transpile.mjs --into does this automatically).');

  // css scoping
  const css = (files.css || '').replace(/\/\*[\s\S]*?\*\//g, '');
  if (!(files.css || '').trim().startsWith('/*DISABLE_SCOPING*/')) {
    const prefix = `.wm-app app-${kindWord}-${c.name.toLowerCase()}`;
    for (const m of css.matchAll(/(^|\})\s*([^{}@][^{}]*?)\{/g)) {
      for (const part of m[2].split(',')) {
        const p = part.trim();
        if (!p || /^(from|to|\d+%)$/.test(p)) continue;
        if (!p.toLowerCase().startsWith(prefix)) { add('WARN', where, `CSS selector "${p.slice(0, 70)}" is not scoped with "${prefix}" – it applies to the whole app (styles use ViewEncapsulation.None).`, `Prefix it with "${prefix} ".`); break; }
      }
    }
  }
}

// ---------------------------------------------------------------- variables ↔ service definitions
const defsCache = {};
const serviceDefs = (ctx) => {
  if (defsCache[ctx]) return defsCache[ctx];
  const f = path.join(appRoot, 'src/servicedefs', ctx === '__app__' ? 'app-servicedefs.json' : `${ctx}-prefab-servicedefs.json`);
  let d = {}; try { d = JSON.parse(read(f) || '{}').serviceDefs || {}; } catch (e) { /* ignore */ }
  return (defsCache[ctx] = { ops: new Set(Object.keys(d)), crud: new Set(Object.values(d).map(v => v.crudOperationId).filter(Boolean)) });
};
for (const c of [appComponent(appRoot), ...comps]) {
  if (onlyComp && c.name !== onlyComp) continue;
  const src = read(c.file('variables.ts')); if (!src) continue;
  const ctx = c.kind === 'PREFAB' ? c.name : c.kind === 'PREFAB_PARTIAL' ? c.prefab : '__app__';
  const defs = serviceDefs(ctx);
  for (const m of src.matchAll(/"?category"?\s*:\s*"wm\.(ServiceVariable|CrudVariable)"/g)) {
    let body = src.slice(m.index, m.index + 3000); const end = body.search(/\n\s{2,4}\}/); if (end > 0) body = body.slice(0, end);
    const names = [...src.slice(Math.max(0, m.index - 400), m.index).matchAll(/\bname"?\s*:\s*"([^"]+)"/g)];
    const vname = names.length ? names[names.length - 1][1] : '?';
    if (/serviceType"?\s*:\s*"SecurityServiceType"/.test(body)) continue;
    if (m[1] === 'CrudVariable') {
      const cid = (body.match(/crudOperationId"?\s*:\s*"([^"]+)"/) || [])[1];
      if (cid && !defs.crud.has(cid)) add('WARN', rel(appRoot, c.file('variables.ts')), `CRUD variable ${vname}: crudOperationId "${cid}" not found in ${ctx === '__app__' ? 'app' : ctx + '-prefab'}-servicedefs.json – the call will fail ("Metadata missing").`, 'Point it at an existing controller or add the service definitions (services-and-api-integration.md).');
    } else {
      const oid = (body.match(/operationId"?\s*:\s*"([^"]+)"/) || [])[1];
      if (oid && !defs.ops.has(oid)) add('WARN', rel(appRoot, c.file('variables.ts')), `Service variable ${vname}: operationId "${oid}" not found in ${ctx === '__app__' ? 'app' : ctx + '-prefab'}-servicedefs.json – the call will fail ("Metadata missing").`, 'Point it at an existing operation or add the operation to the servicedefs file (services-and-api-integration.md).');
    }
  }
}

// ---------------------------------------------------------------- app-level handler check
for (const e of variableExpressions(appVarsSrc).events) {
  const m = e.trim().match(/^([A-Za-z_$][\w$]*)\s*\(/);
  if (m && !BUILTIN_CTX.has(m[1]) && !appFns.has(m[1])) add('WARN', 'src/app/app.component.variables.ts', `App variable handler ${m[1]}() is not defined as App.${m[1]} in app.component.script.js.`, '');
}

// ---------------------------------------------------------------- output
if (args.includes('--json')) { console.log(JSON.stringify({ appRoot, facts, stats, routes: [...routes.keys()], findings }, null, 2)); process.exit(findings.some(f => f.level === 'ERROR') ? 1 : 0); }
console.log(`WaveMaker Angular app: ${facts.app}  (${appRoot})`);
console.log(`  runtime ${facts.wmRuntime}${facts.wmRuntimeInstalled ? ` (installed ${facts.wmRuntimeInstalled})` : ' (node_modules not installed)'} | Angular ${facts.angular} | TypeScript ${facts.typescript} | node ${facts.node} npm ${facts.npm}`);
console.log(`  homePage ${facts.homePage} | security ${facts.securityEnabled ? 'ON' : 'OFF'} | languages ${facts.supportedLanguages.join(', ')} | serviceDefSources ${facts.serviceDefSources}`);
console.log(`  ${stats.pages} pages, ${stats.partials} partials, ${stats.prefabs} prefabs (+${stats.prefabPartials} prefab partials), ${appVars.size} app variables/actions, ${stats.variables} component variables`);
if (args.includes('--summary')) {
  for (const k of ['PAGE', 'PARTIAL', 'PREFAB']) console.log(`  ${k.padEnd(8)} ${comps.filter(c => c.kind === k).map(c => c.name).join(', ')}`);
  process.exit(0);
}
const order = { ERROR: 0, WARN: 1, INFO: 2 };
findings.sort((a, b) => order[a.level] - order[b.level]);
for (const f of findings) console.log(`\n${f.level.padEnd(5)} ${f.where}\n      ${f.msg}${f.fix ? `\n      → ${f.fix}` : ''}`);
const n = (l) => findings.filter(f => f.level === l).length;
console.log(`\n${n('ERROR')} error(s), ${n('WARN')} warning(s), ${n('INFO')} info.`);
process.exit(n('ERROR') ? 1 : 0);
