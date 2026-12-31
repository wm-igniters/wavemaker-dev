// Minimal, dependency-free reader for the Spring controllers and entity classes that WaveMaker Studio
// generates under <project>/services/<service>/src. It understands only what those files use:
// annotations with (nested) arguments, class / method / field declarations, generics and string literals.
// It is NOT a Java parser – anything it cannot read is skipped and reported, never guessed.

/** Removes // and /* *\/ comments while keeping string and char literals intact. */
export function stripComments(src) {
  let out = '', i = 0;
  while (i < src.length) {
    const c = src[i], n = src[i + 1];
    if (c === '"' || c === "'") {
      const q = c; let j = i + 1;
      // text blocks """ ... """
      if (q === '"' && src.startsWith('"""', i)) { const e = src.indexOf('"""', i + 3); j = e < 0 ? src.length : e + 3; out += src.slice(i, j); i = j; continue; }
      while (j < src.length && src[j] !== q) { if (src[j] === '\\') j++; j++; }
      out += src.slice(i, j + 1); i = j + 1; continue;
    }
    if (c === '/' && n === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
    if (c === '/' && n === '*') { const e = src.indexOf('*/', i + 2); i = e < 0 ? src.length : e + 2; out += ' '; continue; }
    out += c; i++;
  }
  return out;
}

/** Index just after the bracket that closes the one at `i` (string-aware). Works for ( [ { <. */
export function skipBalanced(s, i) {
  const open = s[i], close = { '(': ')', '[': ']', '{': '}', '<': '>' }[open];
  let depth = 0;
  for (let j = i; j < s.length; j++) {
    const c = s[j];
    if (c === '"' || c === "'") { const q = c; j++; while (j < s.length && s[j] !== q) { if (s[j] === '\\') j++; j++; } continue; }
    if (c === open) depth++;
    else if (c === close) { depth--; if (depth === 0) return j + 1; }
  }
  return s.length;
}

/** Splits on `sep` at depth 0 (outside strings, (), [], {}, <>). */
export function splitTop(s, sep = ',') {
  const parts = []; let depth = 0, cur = '';
  for (let j = 0; j < s.length; j++) {
    const c = s[j];
    if (c === '"' || c === "'") { const q = c; let k = j + 1; while (k < s.length && s[k] !== q) { if (s[k] === '\\') k++; k++; } cur += s.slice(j, k + 1); j = k; continue; }
    if ('([{<'.includes(c)) depth++;
    else if (')]}>'.includes(c)) depth--;
    if (c === sep && depth === 0) { parts.push(cur.trim()); cur = ''; continue; }
    cur += c;
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

function unquote(v) {
  v = v.trim();
  if (/^"(.*)"$/s.test(v)) { try { return JSON.parse(v); } catch (e) { return v.slice(1, -1); } }
  if (v.startsWith('{') && v.endsWith('}')) return splitTop(v.slice(1, -1)).map(unquote);
  if (v === 'true') return true;
  if (v === 'false') return false;
  return v; // identifiers such as RequestMethod.GET, AccessSpecifier.APP_ONLY, User.class
}

/** "( \"x\" )" -> {value:"x"}; "(value = \"q\", required = false)" -> {value:"q", required:false} */
export function parseAnnotationArgs(args) {
  if (args == null) return {};
  const inner = args.trim().replace(/^\(/, '').replace(/\)$/, '').trim();
  if (!inner) return {};
  const parts = splitTop(inner);
  const out = {};
  for (const p of parts) {
    const m = p.match(/^([A-Za-z_]\w*)\s*=\s*([\s\S]*)$/);
    if (m && !/^"/.test(p)) out[m[1]] = unquote(m[2]);
    else out.value = unquote(p);
  }
  return out;
}

/** Reads consecutive annotations starting at i. Returns {annotations, i}. */
function readAnnotations(s, i) {
  const annotations = [];
  while (true) {
    while (i < s.length && /\s/.test(s[i])) i++;
    if (s[i] !== '@' || s.startsWith('@interface', i)) break;
    const m = s.slice(i + 1).match(/^[\w.]+/);
    if (!m) break;
    let j = i + 1 + m[0].length, args = null;
    let k = j; while (k < s.length && /\s/.test(s[k])) k++;
    if (s[k] === '(') { const e = skipBalanced(s, k); args = s.slice(k, e); j = e; }
    annotations.push({ name: m[0].split('.').pop(), args, values: parseAnnotationArgs(args) });
    i = j;
  }
  return { annotations, i };
}

const MODIFIERS = new Set(['public', 'protected', 'private', 'static', 'final', 'abstract', 'synchronized', 'native', 'default', 'transient', 'volatile', 'strictfp']);

function parseParam(p) {
  const { annotations, i } = readAnnotations(p, 0);
  const rest = p.slice(i).trim().replace(/\bfinal\s+/g, '');
  const m = rest.match(/^([\s\S]+?)\s*(\.\.\.)?\s+(\w+)$/);
  if (!m) return { annotations, type: rest, name: rest, unparsed: true };
  return { annotations, type: m[1].replace(/\s+/g, ' ').trim() + (m[2] ? '[]' : ''), name: m[3] };
}

/**
 * Parses one .java compilation unit. Returns
 * { package, imports: Map(simple->fqn), classes: [{ name, kind, annotations, methods:[...], fields:[...] }] }
 * Only top-level classes are returned; nested ones are skipped.
 */
export function parseJava(source) {
  const s = stripComments(source);
  const pkg = (s.match(/^\s*package\s+([\w.]+)\s*;/m) || [])[1] || '';
  const imports = new Map();
  for (const m of s.matchAll(/^\s*import\s+(static\s+)?([\w.]+)(\.\*)?\s*;/gm)) if (!m[1] && !m[3]) imports.set(m[2].split('.').pop(), m[2]);
  const classes = [];
  const re = /\b(class|interface|enum|record)\s+(\w+)/g;
  let m;
  let searchFrom = 0;
  while ((m = re.exec(s))) {
    if (m.index < searchFrom) continue;
    // annotations directly preceding the declaration (walk back over modifiers + annotations)
    const before = s.slice(searchFrom, m.index);
    // text after the last import / previous class; annotations there belong to this class
    const blanked = before.replace(/"(?:[^"\\]|\\.)*"/g, (q) => '"' + ' '.repeat(q.length - 2) + '"');
    const tail = before.slice(Math.max(blanked.lastIndexOf(';'), blanked.lastIndexOf('}')) + 1);
    const at = tail.indexOf('@');
    const annos = at >= 0 ? readAnnotations(tail, at).annotations : [];
    const braceAt = s.indexOf('{', m.index);
    if (braceAt < 0) break;
    const end = skipBalanced(s, braceAt);
    const header = s.slice(m.index, braceAt);
    const body = s.slice(braceAt + 1, end - 1);
    classes.push({ kind: m[1], name: m[2], annotations: annos, header, ...parseBody(body) });
    searchFrom = end;
    re.lastIndex = end;
  }
  return { package: pkg, imports, classes };
}

function parseBody(body) {
  const methods = [], fields = [];
  let i = 0;
  while (i < body.length) {
    const r = readAnnotations(body, i);
    i = r.i;
    while (i < body.length && /\s/.test(body[i])) i++;
    if (i >= body.length) break;
    // find the first of ( ; = { at depth 0
    let j = i, stop = -1;
    while (j < body.length) {
      const c = body[j];
      if (c === '"' || c === "'") { const q = c; j++; while (j < body.length && body[j] !== q) { if (body[j] === '\\') j++; j++; } j++; continue; }
      if (c === '<') { j = skipBalanced(body, j); continue; }
      if ('(;={'.includes(c)) { stop = j; break; }
      j++;
    }
    if (stop < 0) break;
    const head = body.slice(i, stop).trim();
    const c = body[stop];
    if (c === '(') {
      const pe = skipBalanced(body, stop);
      const paramsSrc = body.slice(stop + 1, pe - 1);
      // skip "throws ..." up to body or ';'
      let k = pe; while (k < body.length && body[k] !== '{' && body[k] !== ';') k++;
      const end = body[k] === '{' ? skipBalanced(body, k) : k + 1;
      const toks = head.split(/\s+/).filter(Boolean);
      const name = toks.pop();
      const typeToks = toks.filter((t) => !MODIFIERS.has(t));
      if (typeToks[0] && typeToks[0].startsWith('<')) typeToks.shift(); // generic method declaration <T>
      methods.push({ name, returnType: typeToks.join(' '), modifiers: toks.filter((t) => MODIFIERS.has(t)),
        annotations: r.annotations, params: paramsSrc.trim() ? splitTop(paramsSrc).map(parseParam) : [] });
      i = end;
    } else if (c === '{') {
      i = skipBalanced(body, stop); // nested class / initializer
    } else {
      // field (; or = initializer;)
      let k = stop; let depth = 0;
      while (k < body.length) {
        const ch = body[k];
        if (ch === '"' || ch === "'") { const q = ch; k++; while (k < body.length && body[k] !== q) { if (body[k] === '\\') k++; k++; } k++; continue; }
        if ('({['.includes(ch)) depth++; else if (')}]'.includes(ch)) depth--;
        if (ch === ';' && depth <= 0) break;
        k++;
      }
      const toks = head.split(/\s+/).filter(Boolean);
      const name = toks.pop();
      const mods = toks.filter((t) => MODIFIERS.has(t));
      fields.push({ name, type: toks.filter((t) => !MODIFIERS.has(t)).join(' '), modifiers: mods, annotations: r.annotations });
      i = k + 1;
    }
  }
  return { methods, fields };
}

export const anno = (list, name) => list.find((a) => a.name === name);
