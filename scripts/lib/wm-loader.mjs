// ESM resolve hook: maps the "@wm/*" path aliases (normally resolved by tsconfig "paths")
// to the installed WaveMaker runtime package (@wavemaker/ or @wavemaker-ai/app-ng-runtime), and resolves bare packages from the
// application's node_modules. Used only by the offline helper scripts in this skill.
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.env.WM_APP_ROOT;
const RT = process.env.WM_RT_DIR || path.join(ROOT, 'node_modules/@wavemaker/app-ng-runtime');
// Same special cases as the generated tsconfig.json "paths"
const SPECIAL = {
  '@wm/components/input': 'components/input/default',
  '@wm/components/page': 'components/page/default',
  '@wm/components/dialogs': 'components/dialogs/default',
  '@swipey': 'swipey',
};

export async function resolve(spec, ctx, next) {
  if (spec.startsWith('@wm/') || spec === '@swipey') {
    const rel = SPECIAL[spec] || spec.replace(/^@wm\//, '');
    return next(pathToFileURL(path.join(RT, rel, 'fesm2022/index.mjs')).href, ctx);
  }
  const isBare = !spec.startsWith('.') && !spec.startsWith('/') && !spec.startsWith('node:') && !spec.startsWith('file:') && !spec.startsWith('data:');
  if (isBare) {
    const c = { ...ctx, parentURL: pathToFileURL(path.join(ROOT, 'package.json')).href };
    try { return await next(spec, c); } catch (e) { return next(spec + '.js', c); }
  }
  return next(spec, ctx);
}
