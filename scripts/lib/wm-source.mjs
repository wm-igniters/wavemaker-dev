// Locates the WaveMaker *project source* (the Studio project export: .wmproject.properties, services/, src/main/webapp …)
// that belongs to a generated Angular app, and inventories the REST operations its services expose.
//
// Why: Studio writes an operation into src/servicedefs/app-servicedefs.json only when a variable uses it.
// Every other operation of an imported/created service exists only in the project source.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { parseJava, anno } from './wm-java.mjs';

export const PROJECT_MARKER = '.wmproject.properties';

const isProjectRoot = (d) => { try { return fs.statSync(path.join(d, PROJECT_MARKER)).isFile(); } catch (e) { return false; } };

/** Finds a project root at d or up to two levels below it (zips usually wrap the project in one folder). */
export function findProjectRootIn(d, depth = 2) {
  if (isProjectRoot(d)) return d;
  if (depth === 0) return null;
  let entries = [];
  try { entries = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { return null; }
  for (const e of entries) {
    if (!e.isDirectory() || e.name === 'node_modules' || e.name.startsWith('.') || e.name === '__MACOSX') continue;
    const r = findProjectRootIn(path.join(d, e.name), depth - 1);
    if (r) return r;
  }
  return null;
}

/** Extracts a .zip into a cache folder outside the app (never into the user's folders). Returns the folder. */
export function extractZip(zipPath) {
  const st = fs.statSync(zipPath);
  const key = crypto.createHash('sha1').update(path.resolve(zipPath) + ':' + st.size + ':' + st.mtimeMs).digest('hex').slice(0, 12);
  const dest = path.join(os.tmpdir(), 'wm-project-source', `${path.basename(zipPath, '.zip')}-${key}`);
  if (fs.existsSync(path.join(dest, '.extracted'))) return dest;
  fs.mkdirSync(dest, { recursive: true });
  const attempts = [['unzip', ['-q', '-o', zipPath, '-d', dest]], ['tar', ['-xf', zipPath, '-C', dest]]];
  let ok = false, lastErr;
  for (const [cmd, args] of attempts) {
    try { execFileSync(cmd, args, { stdio: 'pipe' }); ok = true; break; } catch (e) { lastErr = e; }
  }
  if (!ok) throw new Error(`Could not extract ${zipPath} (tried unzip and tar): ${lastErr && lastErr.message}`);
  fs.writeFileSync(path.join(dest, '.extracted'), new Date().toISOString());
  return dest;
}

function readProps(file) {
  const out = {};
  try {
    for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([^#!=:\s][^=:]*?)\s*[=:]\s*(.*)$/);
      if (m) out[m[1]] = m[2];
    }
  } catch (e) { /* ignore */ }
  return out;
}

/**
 * Resolves the project source for an Angular app.
 * explicit: a folder or .zip given by the user (--project). Otherwise looks next to the app:
 *   <parent>/<name>  or  <parent>/<name>.zip  where the app folder is <name>-angular-app (Studio's export name),
 *   then any sibling folder / .zip whose root (or first level) has .wmproject.properties.
 * Returns { root, via, zip?, candidates[] } or { root: null, candidates[] }.
 */
export function locateProjectSource(appRoot, explicit, displayName) {
  const candidates = [];
  const tryPath = (p, via) => {
    if (!p) return null;
    candidates.push(p);
    if (!fs.existsSync(p)) return null;
    if (fs.statSync(p).isDirectory()) { const r = findProjectRootIn(p); return r ? { root: r, via } : null; }
    if (/\.zip$/i.test(p)) { const d = extractZip(p); const r = findProjectRootIn(d); return r ? { root: r, via, zip: p } : null; }
    return null;
  };
  if (explicit) {
    const r = tryPath(path.resolve(explicit), 'argument');
    return r ? { ...r, candidates } : { root: null, candidates, explicitInvalid: true };
  }
  const appDir = path.resolve(appRoot), parent = path.dirname(appDir), base = path.basename(appDir);
  const names = new Set();
  const m = base.match(/^(.*?)[-_]angular[-_]app(?:[-_].*)?$/i);
  if (m) names.add(m[1]);
  if (displayName) names.add(displayName);
  for (const n of names) {
    for (const p of [path.join(parent, n), path.join(parent, `${n}.zip`)]) { const r = tryPath(p, 'sibling'); if (r) return { ...r, candidates }; }
  }
  // any sibling project (folder or zip) – only if exactly one is found, to avoid picking the wrong project
  const found = [];
  let entries = [];
  try { entries = fs.readdirSync(parent, { withFileTypes: true }); } catch (e) { /* ignore */ }
  for (const e of entries) {
    const p = path.join(parent, e.name);
    if (p === appDir || e.name.startsWith('.')) continue;
    if (e.isDirectory() && findProjectRootIn(p, 1)) found.push(p);
    else if (e.isFile() && /\.zip$/i.test(e.name) && names.size === 0) found.push(p); // zips are opened only if we have no name hint
  }
  if (found.length === 1) { const r = tryPath(found[0], 'only-sibling-project'); if (r) return { ...r, candidates }; }
  return { root: null, candidates, ambiguous: found.length > 1 ? found : undefined };
}

export function projectInfo(root) {
  const props = readProps(path.join(root, PROJECT_MARKER));
  return { root, name: props.displayName || props.name || path.basename(root), props };
}

// ------------------------------------------------------------------------------------------ inventory

const JAVA_LANG = new Set(['String', 'Integer', 'Long', 'Short', 'Byte', 'Double', 'Float', 'Boolean', 'Character', 'Object', 'Number', 'Void']);
const PRIMS = new Set(['int', 'long', 'short', 'byte', 'double', 'float', 'boolean', 'char', 'void']);
const SKIP_PARAM_TYPES = /^(HttpServletRequest|HttpServletResponse|HttpSession|Principal|Authentication|Model|BindingResult|Locale|WebRequest|ServletRequest|ServletResponse|MultipartHttpServletRequest)$/;
const MAPPINGS = { GetMapping: 'get', PostMapping: 'post', PutMapping: 'put', PatchMapping: 'patch', DeleteMapping: 'delete', RequestMapping: null };

function walk(dir, ext, out = []) {
  let entries = [];
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return out; }
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, ext, out); else if (e.name.endsWith(ext)) out.push(p);
  }
  return out;
}

const first = (v) => Array.isArray(v) ? v[0] : v;
const cleanPath = (p) => (p || '').replace(/\{(\w+):[^}]*\}/g, '{$1}');
const joinPath = (...parts) => ('/' + parts.filter(Boolean).map((p) => String(p).replace(/^\/+|\/+$/g, '')).filter(Boolean).join('/')).replace(/\/+/g, '/');

/** Strips generics / arrays: "Page<User>" -> {raw, base:"Page", args:["User"], array:false} */
export function parseType(t) {
  t = (t || '').trim();
  const array = /\[\]$/.test(t);
  if (array) t = t.replace(/\[\]$/, '').trim();
  const lt = t.indexOf('<');
  if (lt < 0) return { raw: t, base: t, args: [], array };
  const base = t.slice(0, lt).trim();
  const inner = t.slice(lt + 1, t.lastIndexOf('>'));
  const args = []; let depth = 0, cur = '';
  for (const c of inner) { if (c === '<') depth++; if (c === '>') depth--; if (c === ',' && depth === 0) { args.push(cur.trim()); cur = ''; } else cur += c; }
  if (cur.trim()) args.push(cur.trim());
  return { raw: t, base, args, array };
}

/**
 * Inventories one service folder: services/<id>/{designtime,src}.
 * Returns { id, type, packageNames, operations[], entities: Map(simple -> {fqn, props[]}), notes[] }.
 */
export function inventoryService(serviceDir) {
  const id = path.basename(serviceDir);
  let info = {};
  try { info = JSON.parse(fs.readFileSync(path.join(serviceDir, 'designtime/service-info.json'), 'utf8')); } catch (e) { /* missing */ }
  const svc = { id: info.id || id, type: info.type || 'unknown', packageNames: info.packageNames || [], operations: [], entities: new Map(), notes: [], dir: serviceDir };

  // ---- 1. Spring controllers (DB services, Java services, generated API controllers)
  const javaFiles = walk(path.join(serviceDir, 'src'), '.java');
  const units = javaFiles.map((f) => { try { return { file: f, unit: parseJava(fs.readFileSync(f, 'utf8')) }; } catch (e) { svc.notes.push(`Could not read ${f}: ${e.message}`); return null; } }).filter(Boolean);
  const classIndex = new Map(); // simple name -> {fqn, cls, unit}
  for (const { unit } of units) for (const cls of unit.classes) classIndex.set(cls.name, { fqn: unit.package ? `${unit.package}.${cls.name}` : cls.name, cls, unit });

  const resolve = (simple, unit) => {
    if (!simple) return simple;
    if (PRIMS.has(simple)) return simple;
    if (simple.includes('.')) return simple;
    if (JAVA_LANG.has(simple)) return `java.lang.${simple}`;
    if (unit.imports.has(simple)) return unit.imports.get(simple);
    if (classIndex.has(simple)) return classIndex.get(simple).fqn;
    return simple;
  };

  let controllers = 0;
  for (const { file, unit } of units) {
    for (const cls of unit.classes) {
      const isCtl = anno(cls.annotations, 'RestController') || anno(cls.annotations, 'Controller');
      if (!isCtl) continue;
      controllers++;
      const base = cleanPath(first(anno(cls.annotations, 'RequestMapping')?.values.value ?? anno(cls.annotations, 'RequestMapping')?.values.path));
      const ctlName = first(anno(cls.annotations, 'Api')?.values.value) || cls.name;
      // entity CRUD controllers are generated as /<service>/<Entity> with create<Entity>/edit<Entity>/... methods
      const entity = (base.match(/^\/[^/]+\/([A-Z]\w*)$/) || [])[1];
      for (const m of cls.methods) {
        const mapAnno = m.annotations.find((a) => a.name in MAPPINGS);
        if (!mapAnno) continue;
        const vis = first(anno(m.annotations, 'WMAccessVisibility')?.values.value) || '';
        if (/UNAVAILABLE/.test(vis)) { svc.notes.push(`${cls.name}.${m.name} is UNAVAILABLE (not exposed) – skipped`); continue; }
        let method = MAPPINGS[mapAnno.name];
        if (!method) {
          const rm = first(mapAnno.values.method);
          method = rm ? String(rm).split('.').pop().toLowerCase() : 'get';
          if (!rm) svc.notes.push(`${cls.name}.${m.name}: @RequestMapping without method – assumed GET`);
        }
        const sub = cleanPath(first(mapAnno.values.value ?? mapAnno.values.path) || '');
        const consumes = mapAnno.values.consumes ? [].concat(mapAnno.values.consumes) : null;
        const produces = mapAnno.values.produces ? [].concat(mapAnno.values.produces) : null;
        const params = [];
        for (const p of m.params) {
          const pt = parseType(p.type);
          const a = (n) => anno(p.annotations, n);
          if (SKIP_PARAM_TYPES.test(pt.base)) continue;
          if (pt.base === 'Pageable') {
            for (const n of ['page', 'size', 'sort']) params.push({ name: n, parameterType: 'query', required: false, type: 'String', readOnly: false, contentType: null, pageable: true });
            continue;
          }
          if (a('PathVariable')) {
            const v = a('PathVariable').values; params.push({ name: v.value || v.name || p.name, parameterType: 'path', required: v.required !== false, type: resolve(pt.base, unit), readOnly: false, contentType: null, javaType: p.type });
          } else if (a('RequestBody')) {
            const mapTo = a('MapTo') && String(a('MapTo').values.value || '').replace(/\.class$/, '');
            const simple = mapTo || (pt.base === 'List' || pt.base === 'Set' ? pt.args[0] : pt.base);
            params.push({ name: simple.split('.').pop(), parameterType: 'body', required: a('RequestBody').values.required !== false, type: resolve(simple, unit), readOnly: false, contentType: null, javaType: p.type, partial: !!mapTo, list: pt.array || pt.base === 'List' || pt.base === 'Set' });
          } else if (a('RequestHeader')) {
            const v = a('RequestHeader').values; params.push({ name: v.value || v.name || p.name, parameterType: 'header', required: v.required !== false && v.defaultValue === undefined, type: resolve(pt.base, unit), readOnly: false, contentType: null, javaType: p.type });
          } else if (a('RequestPart') || pt.base === 'MultipartFile') {
            const v = (a('RequestPart') || a('RequestParam') || { values: {} }).values; params.push({ name: v.value || v.name || p.name, parameterType: 'formData', required: v.required !== false, type: pt.base === 'MultipartFile' ? 'file' : resolve(pt.base, unit), readOnly: false, contentType: null, javaType: p.type, list: pt.array });
          } else if (a('RequestParam')) {
            const v = a('RequestParam').values; params.push({ name: v.value || v.name || p.name, parameterType: 'query', required: v.required !== false && v.defaultValue === undefined, type: resolve(pt.base, unit), readOnly: false, contentType: null, javaType: p.type, list: pt.array || pt.base === 'List' });
          } else if (PRIMS.has(pt.base) || JAVA_LANG.has(pt.base)) {
            params.push({ name: p.name, parameterType: 'query', required: false, type: resolve(pt.base, unit), readOnly: false, contentType: null, javaType: p.type });
          } else {
            svc.notes.push(`${cls.name}.${m.name}: parameter "${p.type} ${p.name}" has no Spring binding annotation – left out`);
          }
        }
        const rt = parseType(m.returnType);
        const element = ['Page', 'List', 'Set', 'Collection', 'Iterable'].includes(rt.base) ? rt.args[0] : (rt.array ? rt.base : null);
        let operationType = null;
        if (entity) {
          if (m.name === `create${entity}`) operationType = 'create';
          else if (m.name === `edit${entity}`) operationType = 'update';
          else if (m.name === `delete${entity}`) operationType = 'delete';
          else if (/^find\w+s$/.test(m.name) && !/^findAssociated/.test(m.name) && rt.base === 'Page' && rt.args[0] === entity && method === 'get') operationType = 'list';
        }
        svc.operations.push({
          service: svc.id, serviceType: svc.type, controller: ctlName, controllerClass: cls.name, entity: entity || null,
          name: m.name, httpMethod: method, path: joinPath(base, sub),
          summary: first(anno(m.annotations, 'ApiOperation')?.values.value) || null,
          deprecated: !!anno(m.annotations, 'Deprecated'), access: vis.split('.').pop() || null,
          params, consumes, produces, operationType,
          returnType: m.returnType, returnBase: rt.base, returnElement: element, isPage: rt.base === 'Page',
          type: element ? resolve(parseType(element).base, unit) : resolve(rt.base, unit),
          binary: (produces || []).some((p) => /octet-stream/.test(p)) || rt.base === 'Downloadable',
          source: file,
        });
      }
    }
  }

  // ---- 2. entity / DTO classes referenced by operations -> properties (from public getters, as Jackson serialises them)
  const wanted = new Set();
  const addType = (t) => { const pt = parseType(t); [pt.base, ...pt.args].forEach((x) => { const s = parseType(x).base; if (classIndex.has(s)) wanted.add(s); }); };
  for (const op of svc.operations) { addType(op.returnType); op.params.forEach((p) => p.javaType && addType(p.javaType)); if (op.params.some((p) => p.partial)) op.params.forEach((p) => p.partial && wanted.add(p.type.split('.').pop())); }
  const seen = new Set();
  const queue = [...wanted];
  while (queue.length) {
    const name = queue.shift();
    if (seen.has(name)) continue; seen.add(name);
    const ci = classIndex.get(name); if (!ci || ci.cls.kind === 'interface') continue;
    const props = [];
    for (const m of ci.cls.methods) {
      if (!m.modifiers.includes('public') || m.modifiers.includes('static') || m.params.length) continue;
      const g = m.name.match(/^(get|is)([A-Z]\w*)$/); if (!g || m.name === 'getClass') continue;
      if (anno(m.annotations, 'JsonIgnore')) continue;
      const jp = anno(m.annotations, 'JsonProperty');
      if (jp && /WRITE_ONLY/.test(String(jp.values.access || ''))) continue;
      const prop = (jp && typeof jp.values.value === 'string' && jp.values.value) || g[2][0].toLowerCase() + g[2].slice(1);
      props.push({ name: prop, javaType: m.returnType });
      const pt = parseType(m.returnType);
      [pt.base, ...pt.args].forEach((x) => { const s = parseType(x).base; if (classIndex.has(s) && !seen.has(s)) queue.push(s); });
    }
    svc.entities.set(name, ci.cls.kind === 'enum' ? { fqn: ci.fqn, enum: true, props: [] } : { fqn: ci.fqn, props });
  }

  // ---- 3. OpenAPI / Swagger documents kept in designtime (imported REST / OpenAPI services)
  for (const f of walk(path.join(serviceDir, 'designtime'), '.json')) {
    let doc; try { doc = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { continue; }
    if (!doc || typeof doc !== 'object' || !(doc.swagger || doc.openapi) || !doc.paths) continue;
    if (svc.operations.some((o) => !o.fromSpec)) { svc.notes.push(`${path.basename(f)}: OpenAPI document ignored – Spring controllers already describe this service`); continue; }
    svc.operations.push(...operationsFromSpec(svc, doc, f));
  }

  if (!svc.operations.length) {
    if (/^Security/i.test(svc.type) || svc.id === 'securityService') svc.notes.push('Security configuration only – its endpoints (/services/security/info, j_spring_security_check, logout) are built into the WaveMaker runtime; use the existing security variables/actions.');
    else if (/Java/i.test(svc.type)) svc.notes.push('Java service without a generated @RestController in src/ – its REST paths cannot be derived from the source. Build the project once in Studio (it generates the controller) or get the paths from the deployed app\'s API docs.');
    else if (!controllers) svc.notes.push('No Spring controller or OpenAPI document found in this service folder.');
    else svc.notes.push('Controllers found but they expose no operations (e.g. no saved queries / procedures).');
  }
  return svc;
}

const swaggerType = (s) => {
  if (!s) return 'java.lang.Object';
  if (s.$ref) return s.$ref.split('/').pop();
  return { integer: 'java.lang.Integer', number: 'java.lang.Double', boolean: 'java.lang.Boolean', string: 'java.lang.String', array: 'java.util.List', object: 'java.lang.Object' }[s.type] || 'java.lang.Object';
};

/**
 * Swagger 2 / OpenAPI 3 -> operations. WaveMaker extension fields (x-WM-*) are used when present.
 * NOTE: no imported REST/OpenAPI service exists in the reference projects, so this branch is unvalidated;
 * always confirm the generated relativePath against a working call (see services-from-project-source.md).
 */
function operationsFromSpec(svc, doc, file) {
  const ops = [];
  const basePath = doc.basePath || (doc.servers && doc.servers[0] && (() => { try { return new URL(doc.servers[0].url).pathname; } catch (e) { return doc.servers[0].url; } })()) || '';
  const host = doc.host ? `${(doc.schemes && doc.schemes[0]) || 'https'}://${doc.host}` : (doc.servers && /^https?:/.test(doc.servers[0]?.url || '') ? new URL(doc.servers[0].url).origin : '');
  for (const [p, item] of Object.entries(doc.paths)) {
    const relBase = item['x-WM-BASE_PATH'] || '';
    for (const [method, op] of Object.entries(item)) {
      if (!['get', 'post', 'put', 'patch', 'delete', 'head', 'options'].includes(method)) continue;
      const params = [];
      for (const prm of [...(item.parameters || []), ...(op.parameters || [])]) {
        const real = prm.$ref ? resolveRef(doc, prm.$ref) : prm;
        if (!real) continue;
        params.push({ name: real.name, parameterType: real.in === 'formData' ? 'formData' : real.in, required: !!real.required, type: swaggerType(real.schema || real), readOnly: false, contentType: null });
      }
      if (op.requestBody) params.push({ name: 'RequestBody', parameterType: 'body', required: !!op.requestBody.required, type: swaggerType(Object.values(op.requestBody.content || {})[0]?.schema), readOnly: false, contentType: null });
      const tag = op['x-WM-TAG'] || (op.tags && op.tags[0]) || 'Default';
      const name = op['x-WM-METHOD_NAME'] || op.operationId || `${method}${p.replace(/[^A-Za-z0-9]+/g, '_')}`;
      ops.push({
        service: svc.id, serviceType: svc.type, controller: tag, controllerClass: tag, entity: null,
        name, operationIdHint: op.operationId ? `${svc.id}_${op.operationId}` : null,
        httpMethod: method, path: joinPath(svc.id, relBase || '', p), directPath: host ? host + joinPath(basePath, p) : null,
        summary: op.summary || op.description || null, deprecated: !!op.deprecated, access: op['x-WM-ACCESS_SPECIFIER'] || null,
        params, consumes: op.consumes || (op.requestBody ? Object.keys(op.requestBody.content || {}) : null), produces: op.produces || null,
        operationType: null, returnType: null, isPage: false, type: null, binary: false, fromSpec: true, source: file,
        proxy: op['x-WM-USE_PROXY_FOR_WEB'] ?? item['x-WM-USE_PROXY_FOR_WEB'],
      });
    }
  }
  return ops;
}

function resolveRef(doc, ref) {
  return ref.replace(/^#\//, '').split('/').reduce((o, k) => (o ? o[k] : undefined), doc);
}

/** Inventories every service of a project. */
export function inventoryProject(root) {
  const servicesDir = path.join(root, 'services');
  const out = [];
  if (!fs.existsSync(servicesDir)) return out;
  for (const e of fs.readdirSync(servicesDir, { withFileTypes: true })) {
    if (e.isDirectory() && !e.name.startsWith('.')) out.push(inventoryService(path.join(servicesDir, e.name)));
  }
  return out.sort((a, b) => a.id.localeCompare(b.id));
}
