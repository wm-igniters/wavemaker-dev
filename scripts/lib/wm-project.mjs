// Pure-Node helpers for reading a WaveMaker-generated Angular project (no runtime needed).
import fs from 'node:fs';
import path from 'node:path';

export const COMPONENT_KINDS = { pages: 'PAGE', partials: 'PARTIAL', prefabs: 'PREFAB' };

export function read(p) { return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null; }

/** HTML attribute values in generated markup are entity-encoded. */
export function decodeEntities(s) {
  return s.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
}

/** Lists every page / partial / prefab (incl. prefab-owned partials) as {kind, name, dir, prefix}. */
export function listComponents(appRoot) {
  const app = path.join(appRoot, 'src/app');
  const out = [];
  for (const [folder, kind] of Object.entries(COMPONENT_KINDS)) {
    const base = path.join(app, folder);
    if (!fs.existsSync(base)) continue;
    for (const name of fs.readdirSync(base).sort()) {
      const dir = path.join(base, name);
      if (!fs.statSync(dir).isDirectory()) continue;
      out.push({ kind, name, dir, file: (ext) => path.join(dir, `${name}.component.${ext}`) });
      if (kind === 'PREFAB' && fs.existsSync(path.join(dir, 'partials'))) {
        for (const pn of fs.readdirSync(path.join(dir, 'partials')).sort()) {
          const pdir = path.join(dir, 'partials', pn);
          if (fs.statSync(pdir).isDirectory()) {
            out.push({ kind: 'PREFAB_PARTIAL', prefab: name, name: pn, dir: pdir, file: (ext) => path.join(pdir, `${pn}.component.${ext}`) });
          }
        }
      }
    }
  }
  return out;
}

export function appComponent(appRoot) {
  const dir = path.join(appRoot, 'src/app');
  return { kind: 'APP', name: 'app', dir, file: (ext) => path.join(dir, `app.component.${ext}`) };
}

/** Matches JS double-quoted string literals (handles escapes). */
const JS_STR = /"((?:[^"\\]|\\.)*)"/g;
export function unescapeJs(s) { try { return JSON.parse(`"${s}"`); } catch (e) { return s; } }

/**
 * Reads binding / event expressions declared in a *.variables.ts file.
 * - "bind:<expr>" values -> binding expressions
 * - on<Event>: "<handler(...)>" -> event (action) expressions
 */
/** "[$i]" list-index expressions are rewritten per item at runtime; Studio never precompiles them. */
export const RUNTIME_REWRITTEN = /\[\$i\]/;

export function variableExpressions(varsSrc) {
  const binds = new Set(), events = new Set();
  if (!varsSrc) return { binds, events };
  for (const m of varsSrc.matchAll(JS_STR)) {
    const v = unescapeJs(m[1]);
    if (v.startsWith('bind:') && !RUNTIME_REWRITTEN.test(v)) binds.add(v.slice(5));
  }
  for (const m of varsSrc.matchAll(/"?\b(on[A-Z][A-Za-z]*)"?\s*:\s*\n?\s*"((?:[^"\\]|\\.)*)"/g)) {
    events.add(unescapeJs(m[2]));
  }
  return { binds, events };
}

/** Widget-internal handlers the generator never precompiles. */
const SKIP_EVENTS = /^_on(Focus|Blur)Field\(/;

/**
 * Reads binding / event expressions used by the transpiled markup of a component.
 * - attr.bind="expr"  -> binding
 * - attr.event="expr" -> event
 * - wmFormAction action="expr" -> event
 * - "$[field]" (display expressions) is compiled as "field"
 */
export function markupExpressions(html) {
  const binds = new Set(), events = new Set();
  if (!html) return { binds, events };
  for (const m of html.matchAll(/\s([A-Za-z][\w-]*)\.(bind|event)="([^"]*)"/g)) {
    let v = decodeEntities(m[3]).trim();
    if (!v) continue;
    if (RUNTIME_REWRITTEN.test(v)) continue;
    if (m[2] === 'bind') binds.add(v.replace(/\$\[([^\]]+)\]/g, '$1'));
    else if (!SKIP_EVENTS.test(v)) events.add(v);
  }
  for (const m of html.matchAll(/<div wmFormAction\b[^>]*?\saction="([^"]+)"/g)) {
    events.add(decodeEntities(m[1]).trim());
  }
  return { binds, events };
}

/** Keys already present in a *.expressions.ts file. */
export function existingExpressionKeys(exprSrc) {
  const keys = new Set();
  if (!exprSrc) return keys;
  for (const m of exprSrc.matchAll(/^ {4}"((?:[^"\\]|\\.)*)": \[function/gm)) keys.add(unescapeJs(m[1]));
  for (const m of exprSrc.matchAll(/^ {4}'((?:[^'\\]|\\.)*)': \[function/gm)) keys.add(m[1].replace(/\\'/g, "'"));
  return keys;
}

export function readJsonLoose(file) {
  const s = read(file);
  if (!s) return null;
  try { return JSON.parse(s); } catch (e) { return null; }
}

/** Parses src/app/wm-project-properties.ts properties object. */
export function projectProperties(appRoot) {
  const s = read(path.join(appRoot, 'src/app/wm-project-properties.ts')) || '';
  const m = s.match(/const properties = (\{[\s\S]*?\n\})/);
  if (!m) return {};
  try { return JSON.parse(m[1]); } catch (e) { return {}; }
}

export function rel(appRoot, p) { return path.relative(appRoot, p); }

/**
 * Locates the installed WaveMaker runtime. Studio <= 11.x publishes it as "@wavemaker/app-ng-runtime",
 * 12.x as "@wavemaker-ai/app-ng-runtime" (sibling packages variables / foundation-css / custom-widgets-m3
 * move scope with it). Returns { scope, pkg, dir, declared, installed }.
 */
export function runtimeInfo(appRoot) {
  let deps = {};
  try { const pj = JSON.parse(fs.readFileSync(path.join(appRoot, 'package.json'), 'utf8')); deps = { ...pj.devDependencies, ...pj.dependencies }; } catch (e) { /* no package.json */ }
  const scopes = ['@wavemaker-ai', '@wavemaker'];
  let scope = scopes.find((s) => deps[`${s}/app-ng-runtime`]) ||
    scopes.find((s) => fs.existsSync(path.join(appRoot, 'node_modules', s, 'app-ng-runtime'))) || '@wavemaker';
  const pkg = `${scope}/app-ng-runtime`;
  const dir = path.join(appRoot, 'node_modules', scope, 'app-ng-runtime');
  let installed = null;
  try { installed = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')).version; } catch (e) { /* not installed */ }
  return { scope, pkg, dir, declared: deps[pkg] || null, installed, deps };
}
