#!/usr/bin/env node
// Brings services of the WaveMaker *project source* into a generated Angular app.
//
// Studio writes an operation into src/servicedefs/app-servicedefs.json only when a variable uses it, so most
// operations of an imported / created service (DB CRUD, queries, Java services, imported APIs) are missing from
// the Angular export. Their definitions live in the project source: <project>/services/<service>/.
// Pure Node, no npm install needed.
//
// Usage:  node wm-services.mjs --app <angularAppRoot> [--project <folder|zip>] <command> [options]
//
//   locate                         find the project source next to the app (or say what to ask the user)
//   list [--service s] [--missing] list every operation; marks which have a servicedef and which variables use them
//   servicedefs (--used | --service s | --ops a,b | --all) [--write] [--force]
//                                  generate servicedef entries so ServiceVariables / CrudVariables can call them
//   client --service s [--ops a,b] [--write] [--force]
//                                  generate src/app/extensions/services/<s>.service.ts (Angular HttpClient, typed)
//   bind --component <page|partial> --service s [--op <method> --var <modelVar> [--args '<json array>']
//        [--widget <name> [--prop dataset]] [--no-autoload]] [--write]
//                                  inject the client into a page/partial and bind an operation's result to widgets
//
// Exit codes: 0 ok · 1 error · 3 project source not found (ask the user for its path) · 4 nothing to do.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { listComponents, appComponent, projectProperties, rel } from './lib/wm-project.mjs';
import { locateProjectSource, projectInfo, inventoryProject, parseType } from './lib/wm-source.mjs';
import { skipBalanced } from './lib/wm-java.mjs';

const args = process.argv.slice(2);
const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const flag = (n) => args.includes(n);
const COMMANDS = ['locate', 'list', 'servicedefs', 'client', 'bind'];
const cmd = args.find((a) => COMMANDS.includes(a));
if (!cmd || flag('--help')) {
  console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(1, 22).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
  process.exit(cmd ? 0 : 1);
}

function findRoot(d) {
  d = path.resolve(d);
  while (!(fs.existsSync(path.join(d, 'angular.json')) && fs.existsSync(path.join(d, 'src/app')))) {
    const p = path.dirname(d); if (p === d) { console.error('Not a WaveMaker Angular app (angular.json + src/app not found).'); process.exit(1); } d = p;
  }
  return d;
}
const appRoot = findRoot(opt('--app') || process.cwd());
const props = projectProperties(appRoot) || {};
const write = flag('--write'), force = flag('--force');

// ------------------------------------------------------------------------------------------ project source
const loc = locateProjectSource(appRoot, opt('--project'), props.displayName);
if (!loc.root) {
  const parent = path.dirname(appRoot);
  console.error(loc.explicitInvalid
    ? `PROJECT_SOURCE_NOT_FOUND: ${opt('--project')} is not a WaveMaker project (no .wmproject.properties at its root or one level below).`
    : `PROJECT_SOURCE_NOT_FOUND: no WaveMaker project source next to the app.\n  Looked for: ${loc.candidates.join(', ') || '(no name hint)'}` +
      (loc.ambiguous ? `\n  Several projects found, not choosing one: ${loc.ambiguous.join(', ')}` : '') +
      `\n  → Ask the user for the path of the project source folder or its .zip (the Studio project export that contains .wmproject.properties and services/),` +
      `\n    then re-run with --project <path>. Expected by convention: ${path.join(parent, (path.basename(appRoot).replace(/[-_]angular[-_]app.*$/i, '') || '<name>'))}[.zip]`);
  process.exit(3);
}
const project = projectInfo(loc.root);
if (cmd === 'locate') {
  console.log(`Project source: ${project.root}${loc.zip ? `  (extracted from ${loc.zip})` : ''}  [found via ${loc.via}]`);
  console.log(`Project name:   ${project.name}`);
  const services = fs.existsSync(path.join(project.root, 'services')) ? fs.readdirSync(path.join(project.root, 'services')).filter((n) => !n.startsWith('.')) : [];
  console.log(`Services:       ${services.join(', ') || '(none)'}`);
  if (props.displayName && project.name && props.displayName !== project.name) console.log(`WARN: app displayName "${props.displayName}" differs from project "${project.name}" – make sure this is the right project.`);
  process.exit(0);
}

const services = inventoryProject(project.root);

// ------------------------------------------------------------------------------------------ app side
const sdFile = path.join(appRoot, 'src/servicedefs/app-servicedefs.json');
const sdDoc = fs.existsSync(sdFile) ? JSON.parse(fs.readFileSync(sdFile, 'utf8')) : { serviceDefs: {}, securityDefinitions: null };
sdDoc.serviceDefs = sdDoc.serviceDefs || {};

/** Evaluates a generated *.variables.ts (plain object literal) without TypeScript. */
function loadVariables(file) {
  if (!fs.existsSync(file)) return {};
  const src = fs.readFileSync(file, 'utf8').replace(/export\s+const\s+getVariables[\s\S]*$/, '').replace(/export\s+const\s+variables\s*=/, 'variables =');
  try { const ctx = { variables: {} }; vm.runInNewContext(src, ctx, { timeout: 1000 }); return ctx.variables || {}; } catch (e) { return {}; }
}
const components = [...listComponents(appRoot), appComponent(appRoot)];
const varUses = []; // {component, name, operationId, service, operation, controller, category}
for (const c of components) {
  for (const v of Object.values(loadVariables(c.file('variables.ts')))) {
    if (v && (v.operationId || v.crudOperationId)) varUses.push({ component: c.name, name: v.name, operationId: v.operationId, crudOperationId: v.crudOperationId, service: v.service, operation: v.operation, controller: v.controller, category: v.category });
  }
}

const ctlShort = (c) => String(c || '').replace(/Controller$/, '');
/** operationId: the one a variable already uses wins; otherwise Studio's naming for the service kind. */
const allOps = services.flatMap((s) => s.operations);
const countByCtlName = {};
for (const op of allOps) { const k = `${op.controller}_${op.name}`; countByCtlName[k] = (countByCtlName[k] || 0) + 1; }
for (const op of allOps) {
  const used = varUses.find((v) => v.service === op.service && v.operation === op.name && (!v.controller || ctlShort(v.controller) === ctlShort(op.controller)) && v.operationId);
  if (used) op.id = used.operationId;
  else if (op.fromSpec) op.id = op.operationIdHint || `${op.service}_${op.name}`;
  // Spring-controller services (DB, Java) are named <Controller>_<method> by Studio (ngSkill hrdb, BrightBank Java services).
  else op.id = countByCtlName[`${op.controller}_${op.name}`] > 1 ? `${op.service}_${op.controller}_${op.name}` : `${op.controller}_${op.name}`;
  op.hasServicedef = !!sdDoc.serviceDefs[op.id];
  op.usedBy = varUses.filter((v) => v.operationId === op.id || (v.crudOperationId && v.crudOperationId === `${op.service}.${op.controller}`)).map((v) => `${v.component}.${v.name}`);
}

function selectOps() {
  const svc = opt('--service'), opsArg = opt('--ops');
  let ops = allOps;
  if (svc) {
    if (!services.find((s) => s.id === svc)) { console.error(`Service "${svc}" not found in ${project.root}/services (have: ${services.map((s) => s.id).join(', ')}).`); process.exit(1); }
    ops = ops.filter((o) => o.service === svc);
  }
  if (opsArg) {
    const want = opsArg.split(',').map((s) => s.trim()).filter(Boolean);
    ops = ops.filter((o) => want.includes(o.id) || want.includes(o.name) || want.includes(`${o.controller}_${o.name}`) || want.includes(`${o.controllerClass}.${o.name}`));
    const missing = want.filter((w) => !ops.some((o) => [o.id, o.name, `${o.controller}_${o.name}`, `${o.controllerClass}.${o.name}`].includes(w)));
    if (missing.length) { console.error(`Unknown operation(s): ${missing.join(', ')}. Run "list" to see the names.`); process.exit(1); }
  }
  return ops;
}

// ------------------------------------------------------------------------------------------ list
if (cmd === 'list') {
  const ops = selectOps().filter((o) => !flag('--missing') || !o.hasServicedef);
  if (flag('--json')) { console.log(JSON.stringify({ project: project.root, services: services.map((s) => ({ id: s.id, type: s.type, notes: s.notes })), operations: ops.map(({ source, ...o }) => o) }, null, 2)); process.exit(0); }
  console.log(`Project source ${project.root}${loc.zip ? ` (from ${loc.zip})` : ''}`);
  for (const s of services) {
    const sops = ops.filter((o) => o.service === s.id);
    console.log(`\n■ ${s.id}  (${s.type}) – ${s.operations.length} operation(s), ${s.operations.filter((o) => o.hasServicedef).length} in servicedefs`);
    for (const n of s.notes) console.log(`  note: ${n}`);
    for (const o of sops) {
      const ps = o.params.filter((p) => !p.pageable).map((p) => `${p.name}${p.required ? '' : '?'}:${p.parameterType}`).concat(o.params.some((p) => p.pageable) ? ['page/size/sort'] : []);
      console.log(`  ${o.hasServicedef ? '✓' : '·'} ${o.id.padEnd(48)} ${o.httpMethod.toUpperCase().padEnd(6)} ${o.path}  (${ps.join(', ')})${o.usedBy.length ? `  ← ${o.usedBy.join(', ')}` : ''}${o.deprecated ? '  [deprecated]' : ''}`);
    }
  }
  const dangling = varUses.filter((v) => v.operationId && !sdDoc.serviceDefs[v.operationId]);
  if (dangling.length) {
    console.log('\nVariables whose operation is missing from app-servicedefs.json:');
    for (const v of dangling) { const op = allOps.find((o) => o.id === v.operationId); console.log(`  ${v.component}.${v.name} → ${v.operationId}  ${op ? '(found in project source – fix: servicedefs --used --write)' : '(NOT in project source either)'}`); }
  }
  console.log('\n✓ = has a servicedef entry · = only in the project source');
  process.exit(0);
}

// ------------------------------------------------------------------------------------------ servicedefs
/** Jackson-like pretty print used by Studio ("key" : value, [ ], { }). */
function studioJson(obj) {
  return JSON.stringify(obj, null, 2)
    .replace(/^(\s*"(?:[^"\\]|\\.)*"): /gm, '$1 : ')
    .replace(/\[\]/g, '[ ]').replace(/\{\}/g, '{ }') + '\n';
}

function servicedefFor(op) {
  const proxied = op.proxy === false ? false : true; // project services are reached through the WaveMaker backend
  return {
    id: op.id,
    crudOperationId: `${op.service}.${op.controller}`,
    service: op.service,
    controller: op.controller,
    operationType: op.operationType,
    type: op.type,
    wmServiceOperationInfo: {
      name: op.id,
      methodType: op.httpMethod,
      relativePath: op.path,
      directPath: op.directPath || null,
      httpMethod: op.httpMethod,
      parameters: op.params.map((p) => ({ name: p.name, parameterType: p.parameterType, required: p.required, type: p.type, readOnly: false, contentType: null })),
      definitions: {},
      produces: op.produces,
      consumes: op.consumes,
      // the 11.x/12.x runtime decides proxying from proxySettings.mobile – keep web and mobile equal
      proxySettings: { web: proxied, mobile: proxied, withCredentials: false },
      securityDefinitions: [],
    },
  };
}

if (cmd === 'servicedefs') {
  let ops;
  if (flag('--used')) ops = allOps.filter((o) => o.usedBy.length);
  else if (flag('--all') || opt('--service') || opt('--ops')) ops = selectOps();
  else { console.error('Choose what to add: --used (operations referenced by variables), --service <id>, --ops <a,b> or --all.'); process.exit(1); }
  const added = [], skipped = [];
  for (const op of ops) {
    if (sdDoc.serviceDefs[op.id] && !force) { skipped.push(op.id); continue; }
    sdDoc.serviceDefs[op.id] = servicedefFor(op); added.push(op.id);
  }
  if (!write) {
    console.log(JSON.stringify(Object.fromEntries(added.map((id) => [id, sdDoc.serviceDefs[id]])), null, 2));
    console.log(`\n${added.length} entr${added.length === 1 ? 'y' : 'ies'} generated${skipped.length ? `, ${skipped.length} already present (use --force to replace)` : ''}. Dry run – add --write to update ${rel(appRoot, sdFile)}.`);
  } else {
    if (!added.length) { console.log(`Nothing to add (${skipped.length} already present).`); process.exit(4); }
    fs.writeFileSync(sdFile, studioJson(sdDoc));
    console.log(`Updated ${rel(appRoot, sdFile)}: +${added.length} (${added.join(', ')})${skipped.length ? `; kept ${skipped.length} existing` : ''}.`);
    console.log('servicedefs are static assets (angular.json copies src/servicedefs) – restart "ng serve" / rebuild to pick them up.');
  }
  process.exit(0);
}

// ------------------------------------------------------------------------------------------ client generation
const pascal = (s) => s.replace(/(^|[^A-Za-z0-9]+)([A-Za-z0-9])/g, (_, __, c) => c.toUpperCase());
const camel = (s) => { const p = pascal(s); return p[0].toLowerCase() + p.slice(1); };
const DATE_TYPES = /^(Date|LocalDate|LocalDateTime|LocalTime|Timestamp|Time|Instant|OffsetDateTime|ZonedDateTime|Calendar)$/;
const NUM_TYPES = /^(int|long|short|byte|double|float|Integer|Long|Short|Byte|Double|Float|BigDecimal|BigInteger|Number)$/;

function tsType(javaType, entities) {
  const t = parseType(javaType || '');
  const base = t.base.split('.').pop();
  let out;
  if (!base || base === 'void' || base === 'Void') out = 'void';
  else if (['String', 'char', 'Character', 'UUID'].includes(base)) out = 'string';
  else if (NUM_TYPES.test(base)) out = 'number';
  else if (['boolean', 'Boolean'].includes(base)) out = 'boolean';
  else if (DATE_TYPES.test(base)) out = 'string | number';
  else if (['List', 'Set', 'Collection', 'Iterable'].includes(base)) out = `${tsType(t.args[0] || 'Object', entities)}[]`;
  else if (base === 'Page') out = `WmPage<${tsType(t.args[0] || 'Object', entities)}>`;
  else if (base === 'Map') out = 'Record<string, any>';
  else if (base === 'Downloadable' || base === 'MultipartFile' || base === 'file') out = 'Blob';
  else if (entities.has(base)) out = entities.get(base).enum ? 'string' : base;
  else out = 'any';
  if (t.array && out !== 'void') out = /[|<]/.test(out) && !out.endsWith('>') ? `(${out})[]` : `${out}[]`;
  return out;
}

function generateClient(svc, ops) {
  const cls = `${pascal(svc.id)}Service`;
  const ents = svc.entities;
  const lines = [];
  lines.push(`/*`);
  lines.push(` * ${cls} – typed Angular HttpClient for the WaveMaker service "${svc.id}" (${svc.type}).`);
  lines.push(` * Generated by the Wavemaker Dev skill (scripts/wm-services.mjs) from the project source`);
  lines.push(` * ${path.relative(path.dirname(appRoot), svc.dir) || svc.dir}. Regenerate: node wm-services.mjs --app . client --service ${svc.id} --write --force`);
  lines.push(` * Calls go to the WaveMaker backend at ./services/<path> (same origin; "ng serve" forwards /services via proxy.conf.js),`);
  lines.push(` * through the app's HttpCallInterceptor (XSRF header, App.onBeforeServiceCall / onServiceSuccess / onServiceError).`);
  lines.push(` */`);
  lines.push(`import { Injectable, inject } from '@angular/core';`);
  lines.push(`import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';`);
  lines.push(`import { firstValueFrom } from 'rxjs';`);
  lines.push('');
  lines.push(`/** Spring Data page returned by WaveMaker list APIs. Request page numbers are 1-based (the runtime sends page=1 first). */`);
  lines.push(`export interface WmPage<T> { content: T[]; totalElements: number; totalPages: number; number: number; size: number; numberOfElements: number; first: boolean; last: boolean; sort?: any; empty?: boolean; }`);
  lines.push(`export interface WmPageRequest { page?: number; size?: number; /** "field asc, other desc" */ sort?: string; }`);
  lines.push('');
  const usedEntities = new Set();
  const collect = (t) => { const p = parseType(t || ''); [p.base, ...p.args].forEach((x) => { const b = parseType(x).base.split('.').pop(); if (ents.has(b)) usedEntities.add(b); }); };
  ops.forEach((o) => { collect(o.returnType); o.params.forEach((p) => collect(p.javaType || p.type)); });
  // pull in entities referenced by entity properties
  let grew = true;
  while (grew) { grew = false; for (const e of [...usedEntities]) for (const p of ents.get(e).props) { const before = usedEntities.size; collect(p.javaType); if (usedEntities.size > before) grew = true; } }
  for (const e of [...usedEntities].sort()) {
    const ent = ents.get(e);
    if (ent.enum) continue;
    lines.push(`/** ${ent.fqn} */`);
    lines.push(`export interface ${e} {`);
    for (const p of ent.props) lines.push(`  ${/^[A-Za-z_$][\w$]*$/.test(p.name) ? p.name : JSON.stringify(p.name)}?: ${tsType(p.javaType, ents)};${DATE_TYPES.test(parseType(p.javaType).base) ? ' // as serialised by the server' : ''}`);
    lines.push(`}`);
    lines.push('');
  }
  lines.push(`@Injectable({ providedIn: 'root' })`);
  lines.push(`export class ${cls} {`);
  lines.push(`  static readonly SERVICE_NAME = '${cls}';`);
  lines.push(`  private readonly http = inject(HttpClient);`);
  lines.push(`  /** Prefix for every call. Same-origin WaveMaker backend by default; change for another host (CORS applies). */`);
  lines.push(`  baseUrl = './services';`);
  lines.push('');
  lines.push(`  private url(path: string, pathParams: Record<string, unknown> = {}): string {`);
  lines.push(`    return this.baseUrl + path.replace(/\\{(\\w+)\\}/g, (_m, k) => encodeURIComponent(String(pathParams[k] ?? '')));`);
  lines.push(`  }`);
  lines.push('');
  lines.push(`  private params(values: object = {}): HttpParams {`);
  lines.push(`    let p = new HttpParams();`);
  lines.push(`    for (const [k, v] of Object.entries(values)) {`);
  lines.push(`      if (v === undefined || v === null || v === '') continue;`);
  lines.push(`      p = Array.isArray(v) ? v.reduce((acc: HttpParams, x: unknown) => acc.append(k, String(x)), p) : p.set(k, String(v));`);
  lines.push(`    }`);
  lines.push(`    return p;`);
  lines.push(`  }`);
  lines.push('');
  lines.push(`  private headers(values: object = {}): HttpHeaders {`);
  lines.push(`    let h = new HttpHeaders();`);
  lines.push(`    for (const [k, v] of Object.entries(values)) if (v !== undefined && v !== null) h = h.set(k, String(v));`);
  lines.push(`    return h;`);
  lines.push(`  }`);

  const nameCount = {};
  ops.forEach((o) => { nameCount[o.name] = (nameCount[o.name] || 0) + 1; });
  let lastCtl = null;
  for (const o of ops) {
    const mname = nameCount[o.name] > 1 ? camel(`${ctlShort(o.controller)}_${o.name}`) : o.name;
    o.clientMethod = mname;
    if (o.controller !== lastCtl) { lines.push(''); lines.push(`  // ---------------------------------------------------------------- ${o.controller}`); lastCtl = o.controller; }
    const pathPs = o.params.filter((p) => p.parameterType === 'path');
    const bodyP = o.params.find((p) => p.parameterType === 'body');
    const queryPs = o.params.filter((p) => p.parameterType === 'query');
    const headerPs = o.params.filter((p) => p.parameterType === 'header');
    const formPs = o.params.filter((p) => p.parameterType === 'formData');
    const sig = [];
    for (const p of pathPs) sig.push(`${camel(p.name)}: ${tsType(p.javaType || p.type, ents)}`);
    if (bodyP) {
      let bt = tsType(bodyP.javaType && !bodyP.partial ? bodyP.javaType : bodyP.type, ents);
      if (bodyP.partial) bt = `Partial<${bt}>`;
      if (bodyP.list && !bt.endsWith('[]')) bt += '[]';
      sig.push(`body: ${bt}`);
    }
    if (formPs.length) sig.push(`form: { ${formPs.map((p) => `${JSON.stringify(p.name)}${p.required ? '' : '?'}: ${p.type === 'file' ? 'Blob' + (p.list ? '[]' : '') : tsType(p.javaType || p.type, ents)}`).join('; ')} }`);
    if (queryPs.length) {
      const own = queryPs.filter((p) => !p.pageable);
      const page = queryPs.some((p) => p.pageable);
      const fields = own.map((p) => `${/^[A-Za-z_$][\w$]*$/.test(p.name) ? p.name : JSON.stringify(p.name)}${p.required ? '' : '?'}: ${tsType(p.javaType || p.type, ents)}${p.list ? '[]' : ''}`);
      const qt = fields.length ? `{ ${fields.join('; ')} }${page ? ' & WmPageRequest' : ''}` : (page ? 'WmPageRequest' : '{}');
      sig.push(`query: ${qt}${own.some((p) => p.required) ? '' : ' = {}'}`);
    }
    if (headerPs.length) sig.push(`headers: { ${headerPs.map((p) => `${JSON.stringify(p.name)}${p.required ? '' : '?'}: string`).join('; ')} }${headerPs.some((p) => p.required) ? '' : ' = {}'}`);
    const ret = o.binary ? 'Blob' : (o.returnType ? tsType(o.returnType, ents) : 'any');
    const urlExpr = pathPs.length ? `this.url('${o.path}', { ${pathPs.map((p) => `${JSON.stringify(p.name)}: ${camel(p.name)}`).join(', ')} })` : `this.url('${o.path}')`;
    const optsParts = [];
    const urlEncoded = (o.consumes || []).some((c) => /x-www-form-urlencoded/.test(c));
    if (queryPs.length && !(urlEncoded && !bodyP)) optsParts.push(`params: this.params(query)`);
    if (headerPs.length) optsParts.push(`headers: this.headers(headers)`);
    if (o.binary) optsParts.push(`responseType: 'blob' as const`);
    let bodyExpr = 'body';
    if (urlEncoded && !bodyP && queryPs.length) { bodyExpr = 'this.params(query).toString()'; optsParts.push(`headers: new HttpHeaders({ 'Content-Type': 'application/x-www-form-urlencoded' })`); }
    else if (formPs.length) bodyExpr = `(() => { const fd = new FormData(); for (const [k, v] of Object.entries(form)) { if (v === undefined || v === null) continue; (Array.isArray(v) ? v : [v]).forEach((x) => fd.append(k, x instanceof Blob ? x : String(x))); } return fd; })()`;
    else if (!bodyP) bodyExpr = 'null';
    const opts = optsParts.length ? `, { ${optsParts.join(', ')} }` : '';
    const generic = o.binary ? '' : `<${ret}>`;
    let call;
    if (['get', 'delete', 'head', 'options'].includes(o.httpMethod)) {
      call = o.httpMethod === 'delete' && bodyP
        ? `this.http.request${generic}('DELETE', ${urlExpr}, { body${optsParts.length ? ', ' + optsParts.join(', ') : ''} })`
        : `this.http.${o.httpMethod === 'options' ? 'options' : o.httpMethod === 'head' ? 'head' : o.httpMethod}${generic}(${urlExpr}${opts})`;
    } else call = `this.http.${o.httpMethod}${generic}(${urlExpr}, ${bodyExpr}${opts})`;
    lines.push(`  /** ${o.httpMethod.toUpperCase()} ${o.path}${o.summary ? ` – ${o.summary.replace(/\*\//g, '* /').replace(/\s+/g, ' ').slice(0, 160)}` : ''}${o.deprecated ? ' (deprecated)' : ''} · operationId ${o.id} */`);
    lines.push(`  ${mname}(${sig.join(', ')}): Promise<${ret}> {`);
    lines.push(`    return firstValueFrom(${call});`);
    lines.push(`  }`);
  }
  lines.push(`}`);
  return { cls, code: lines.join('\n') + '\n' };
}

const clientFile = (svcId) => path.join(appRoot, 'src/app/extensions/services', `${svcId}.service.ts`);

if (cmd === 'client') {
  const svcId = opt('--service');
  if (!svcId) { console.error('client needs --service <id>.'); process.exit(1); }
  const svc = services.find((s) => s.id === svcId);
  const ops = selectOps();
  if (!svc || !ops.length) { console.error(`No operations for service "${svcId}".${svc ? ' ' + svc.notes.join(' ') : ''}`); process.exit(4); }
  const { cls, code } = generateClient(svc, ops);
  const out = clientFile(svcId);
  if (!write) { console.log(code); console.log(`// Dry run – add --write to create ${rel(appRoot, out)}`); process.exit(0); }
  if (fs.existsSync(out) && !force) { console.error(`${rel(appRoot, out)} exists – use --force to overwrite (your edits in it would be lost).`); process.exit(1); }
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, code);
  console.log(`Wrote ${rel(appRoot, out)}: class ${cls} with ${ops.length} method(s).`);
  console.log(`Next: node wm-services.mjs --app . bind --component <page> --service ${svcId} [--op <method> --var <name>] --write`);
  process.exit(0);
}

// ------------------------------------------------------------------------------------------ bind
if (cmd === 'bind') {
  const svcId = opt('--service'), compName = opt('--component');
  if (!svcId || !compName) { console.error('bind needs --component <page|partial> and --service <id>.'); process.exit(1); }
  const svc = services.find((s) => s.id === svcId);
  if (!svc) { console.error(`Service "${svcId}" not found.`); process.exit(1); }
  const comp = listComponents(appRoot).find((c) => c.name === compName || c.dir === path.resolve(compName));
  if (!comp) { console.error(`Component "${compName}" not found.`); process.exit(1); }
  const cf = clientFile(svcId);
  if (!fs.existsSync(cf)) { console.error(`${rel(appRoot, cf)} does not exist – run "client --service ${svcId} --write" first.`); process.exit(1); }
  const clsName = `${pascal(svcId)}Service`, prop = `${camel(svcId)}Service`;
  const changes = [];
  const edits = new Map(); // file -> new content

  // 1. component .ts: import + inject()
  const tsFile = comp.file('ts');
  let ts = fs.readFileSync(tsFile, 'utf8');
  if (!new RegExp(`\\b${clsName}\\b`).test(ts)) {
    const relImport = path.relative(comp.dir, cf).replace(/\\/g, '/').replace(/\.ts$/, '');
    ts = ts.replace(/import\s*\{([^}]*)\}\s*from\s*'@angular\/core';/, (m, names) => names.split(',').map((s) => s.trim()).includes('inject') ? m : `import {${names.replace(/\s*$/, '')}, inject } from '@angular/core';`);
    const lastImport = [...ts.matchAll(/^import .*;$/gm)].pop();
    ts = ts.slice(0, lastImport.index + lastImport[0].length) + `\nimport { ${clsName} } from '${relImport.startsWith('.') ? relImport : './' + relImport}';` + ts.slice(lastImport.index + lastImport[0].length);
    const classOpen = ts.match(/export class \w+ extends \w+\s*\{/);
    if (!classOpen) { console.error(`Could not find the component class in ${rel(appRoot, tsFile)}.`); process.exit(1); }
    const at = classOpen.index + classOpen[0].length;
    ts = ts.slice(0, at) + `\n\n    /** HttpClient for the "${svcId}" service (src/app/extensions/services). Use it in the script as ${comp.kind === 'PAGE' ? 'Page' : 'Partial'}.${prop}. */\n    readonly ${prop} = inject(${clsName});` + ts.slice(at);
    edits.set(tsFile, ts);
    changes.push(`${rel(appRoot, tsFile)}: import + "readonly ${prop} = inject(${clsName})"`);
  } else changes.push(`${rel(appRoot, tsFile)}: already injects ${clsName}`);

  const opName = opt('--op'), varName = opt('--var');
  if (opName || varName) {
    if (!opName || !varName) { console.error('--op and --var go together.'); process.exit(1); }
    const op = svc.operations.find((o) => o.name === opName || o.id === opName);
    if (!op) { console.error(`Operation "${opName}" not found in ${svcId}. Run "list --service ${svcId}".`); process.exit(1); }
    // client method name (same collision rule as the generator)
    const sameName = svc.operations.filter((o) => o.name === op.name).length > 1;
    const method = sameName ? camel(`${ctlShort(op.controller)}_${op.name}`) : op.name;
    const clientSrc = fs.readFileSync(cf, 'utf8');
    if (!new RegExp(`\\n  ${method}\\(`).test(clientSrc)) { console.error(`${rel(appRoot, cf)} has no method ${method}() – regenerate the client with this operation.`); process.exit(1); }
    const isList = op.isPage || /^(List|Set|Collection)$/.test(op.returnBase || '') || /\[\]$/.test(op.returnType || '');

    // 2. model variable
    const vFile = comp.file('variables.ts');
    let vsrc = fs.readFileSync(vFile, 'utf8');
    if (new RegExp(`^\\s{4}${varName}\\s*:`, 'm').test(vsrc)) changes.push(`${rel(appRoot, vFile)}: variable ${varName} already exists – left as is`);
    else {
      const m = vsrc.match(/export const variables\s*=\s*\{/);
      const open = m.index + m[0].length - 1, close = skipBalanced(vsrc, open) - 1;
      const inner = vsrc.slice(open + 1, close);
      const decl = [
        `    ${varName}: {`,
        `        _id: "wm-${varName}-wm.Variable-${Date.now()}",`,
        `        name: "${varName}",`,
        `        owner: "Page",`,
        `        category: "wm.Variable",`,
        `        dataBinding: [],`,
        `        dataSet: ${isList ? '[]' : '{}'},`,
        `        type: "${op.type || 'entry'}",`,
        `        isList: ${isList},`,
        `        twoWayBinding: false,`,
        `        saveInPhonegap: false`,
        `    }`].join('\n');
      const newInner = inner.trim() ? inner.replace(/\s*$/, '') + ',\n' + decl + '\n' : '\n' + decl + '\n';
      vsrc = vsrc.slice(0, open + 1) + newInner + vsrc.slice(close);
      edits.set(vFile, vsrc);
      changes.push(`${rel(appRoot, vFile)}: model variable ${varName} (wm.Variable, isList ${isList}, type ${op.type})`);
    }

    // 3. script: loader function (+ call from onReady)
    const sFile = comp.file('script.js');
    let ssrc = fs.readFileSync(sFile, 'utf8');
    const ctxName = (ssrc.match(/initScript\s*=\s*\(\s*(\w+)/) || [])[1] || 'Page';
    const loader = `load${pascal(varName)}`;
    let defaultArgs = '[]';
    if (opt('--args')) { try { defaultArgs = JSON.stringify(JSON.parse(opt('--args'))); } catch (e) { console.error('--args must be a JSON array, e.g. \'[{"size":50}]\'.'); process.exit(1); } }
    const needsInput = op.params.some((p) => p.required && p.parameterType !== 'query') || op.params.some((p) => p.required && p.parameterType === 'query');
    if (new RegExp(`${ctxName}\\.${loader}\\s*=`).test(ssrc)) changes.push(`${rel(appRoot, sFile)}: ${ctxName}.${loader} already defined – left as is`);
    else {
      const block = [
        '',
        `    /* [wm-services] ${svcId}.${method}() -> Variables.${varName}  (Angular HttpClient via ${clsName}; edit freely)`,
        `     * Call again with other arguments, e.g. ${ctxName}.${loader}(${op.params.some((p) => p.pageable) ? '{ page: 2, size: 20 }' : '...'}) */`,
        `    ${ctxName}.${loader} = async function(...args) {`,
        `        try {`,
        `            const res = await ${ctxName}.${prop}.${method}(...(args.length ? args : ${defaultArgs}));`,
        isList
          ? `            ${ctxName}.Variables.${varName}.setData(res && Array.isArray(res.content) ? res.content : (res || []));`
          : `            ${ctxName}.Variables.${varName}.setData(res);`,
        `            return res;`,
        `        } catch (err) {`,
        `            console.error('${svcId}.${method} failed', err);`,
        `            if (App.Actions.appNotification) {`,
        `                App.Actions.appNotification.invoke({ message: 'Could not load ${varName}', class: 'Error' });`,
        `            }`,
        `            throw err;`,
        `        }`,
        `    };`,
      ].join('\n');
      const lastBrace = ssrc.lastIndexOf('}');
      ssrc = ssrc.slice(0, lastBrace).replace(/\s*$/, '\n') + block + '\n\n' + ssrc.slice(lastBrace);
      let autoload = !flag('--no-autoload');
      if (autoload && needsInput && defaultArgs === '[]') { autoload = false; changes.push(`${rel(appRoot, sFile)}: not auto-loading – ${method}() needs arguments (pass --args '[...]' or call ${ctxName}.${loader}(...) yourself)`); }
      if (autoload) {
        const onReady = ssrc.match(new RegExp(`${ctxName}\\.onReady\\s*=\\s*function\\s*\\([^)]*\\)\\s*\\{`));
        if (onReady) {
          const at = onReady.index + onReady[0].length;
          ssrc = ssrc.slice(0, at) + `\n        ${ctxName}.${loader}(); // [wm-services] initial load` + ssrc.slice(at);
        } else changes.push(`${rel(appRoot, sFile)}: no ${ctxName}.onReady found – call ${ctxName}.${loader}() where the data is needed`);
      }
      edits.set(sFile, ssrc);
      changes.push(`${rel(appRoot, sFile)}: ${ctxName}.${loader}()${autoload ? ' called from onReady' : ''}`);
    }

    // 4. optional widget binding in the (transpiled) markup
    const widget = opt('--widget');
    if (widget) {
      const prop2 = opt('--prop') || 'dataset';
      const hFile = comp.file('html');
      let html = fs.readFileSync(hFile, 'utf8');
      const tagRe = new RegExp(`<[a-zA-Z][^>]*\\sname="${widget.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*>`);
      const tag = html.match(tagRe);
      if (!tag) changes.push(`${rel(appRoot, hFile)}: widget name="${widget}" not found – bind by hand`);
      else {
        let t = tag[0];
        const expr = isList || prop2 !== 'dataset' ? `Variables.${varName}.dataSet` : `Variables.${varName}.dataSet`;
        const setAttr = (s, attr, val) => new RegExp(`\\s${attr.replace('.', '\\.')}="[^"]*"`).test(s) ? s.replace(new RegExp(`(\\s${attr.replace('.', '\\.')}=)"[^"]*"`), `$1"${val}"`) : s.replace(/(\s*\/?>)$/, ` ${attr}="${val}"$1`);
        t = setAttr(t, `${prop2}.bind`, expr);
        if (/\sdatasource\.bind="/.test(t)) t = setAttr(t, 'datasource.bind', `Variables.${varName}`);
        if (t === tag[0]) { changes.push(`${rel(appRoot, hFile)}: ${widget} already bound to Variables.${varName}`); }
        else {
        html = html.replace(tag[0], t);
        edits.set(hFile, html);
        changes.push(`${rel(appRoot, hFile)}: ${widget} ${prop2}.bind="${expr}"${/datasource\.bind/.test(t) ? `, datasource.bind="Variables.${varName}"` : ''}`);
        }
      }
    }
  }

  for (const c of changes) console.log(`  • ${c}`);
  if (!write) { console.log(`\nDry run – add --write to apply ${edits.size} file change(s).`); process.exit(0); }
  for (const [f, content] of edits) fs.writeFileSync(f, content);
  console.log(`\nApplied ${edits.size} file change(s).`);
  if (opt('--widget') || opt('--var')) console.log(`Next: node wm-expressions.mjs --app . --component ${compName} --write   (precompile the new binding expressions), then build.`);
  process.exit(0);
}
