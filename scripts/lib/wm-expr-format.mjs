// Formats a compiled expression ({fnArgs, fnBody, pipes}) the way the WaveMaker code generator
// writes entries in *.component.expressions.ts.

/** Splits a JS statement list on top-level ';' (ignores ';' inside strings/brackets). */
function splitStatements(body) {
  const out = [];
  let cur = '', q = null, depth = 0;
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    cur += c;
    if (q) {
      if (c === '\\') { cur += body[++i] || ''; continue; }
      if (c === q) q = null;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') { q = c; continue; }
    if (c === '(' || c === '[' || c === '{') depth++;
    else if (c === ')' || c === ']' || c === '}') depth--;
    else if ((c === ';' || c === '\n') && depth === 0) {
      const t = cur.trim();
      if (t && t !== ';') out.push(t.endsWith(';') ? t : t + ';');
      cur = '';
    }
  }
  if (cur.trim()) out.push(cur.trim().endsWith(';') ? cur.trim() : cur.trim() + ';');
  return out;
}

function prettyStmt(s) {
  // "var v0,v1,ctx;" -> "var v0, v1, ctx;" ; "a=b" -> "a = b" for simple assignments (cosmetic only)
  if (s.startsWith('var ')) return 'var ' + s.slice(4).split(',').map(x => x.trim()).join(', ');
  const m = s.match(/^([A-Za-z_$][\w$]*)\s*=\s*(.*)$/s);
  return m ? `${m[1]} = ${m[2].trim()}` : s;
}

export function formatEntry(key, compiled) {
  const args = compiled.fnArgs.split(',').map(a => a.trim()).join(', ');
  const stmts = splitStatements(compiled.fnBody).map(prettyStmt);
  const pipes = compiled.pipes && compiled.pipes.length
    ? `[\n${compiled.pipes.map(p => `            [${p.map(x => `'${x}'`).join(', ')}],`).join('\n')}\n        ]`
    : '[]';
  return `    ${JSON.stringify(key)}: [function(${args}) {\n`
    + stmts.map(s => `            ${s}`).join('\n')
    + `\n        },\n        ${pipes}\n    ],\n`;
}

/** Normalises a function body for comparison (whitespace-insensitive). */
export function normalise(src) { return src.replace(/\s+/g, ''); }
