// Loads the application's own WaveMaker runtime (transpiler, build tasks, expression compiler)
// inside Node so the helper scripts produce exactly what the installed runtime version expects.
// Requirements: `npm install` has been run in the app (node_modules present). jsdom is taken from
// the app's devDependencies (jest-environment-jsdom brings it in every generated project).
import { register, createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import { runtimeInfo } from './wm-project.mjs';

export function resolveAppRoot(dir) {
  let d = path.resolve(dir || process.cwd());
  while (true) {
    if (fs.existsSync(path.join(d, 'angular.json')) && fs.existsSync(path.join(d, 'src/app'))) return d;
    const p = path.dirname(d);
    if (p === d) throw new Error(`Could not find a WaveMaker Angular app (angular.json + src/app) at or above ${dir}`);
    d = p;
  }
}

let loaded = null;
export async function loadRuntime(appRoot) {
  if (loaded) return loaded;
  const info = runtimeInfo(appRoot);
  const rt = info.dir;
  if (!fs.existsSync(rt)) {
    throw new Error(`${info.pkg} is not installed in ${appRoot}. Run "npm install" in the app first.`);
  }
  process.env.WM_APP_ROOT = appRoot;
  process.env.WM_RT_DIR = rt;
  register(pathToFileURL(path.join(path.dirname(new URL(import.meta.url).pathname), 'wm-loader.mjs')));
  const req = createRequire(path.join(appRoot, 'package.json'));
  let JSDOM;
  try { ({ JSDOM } = req('jsdom')); } catch (e) {
    throw new Error('jsdom not found in the app node_modules (it normally comes with jest-environment-jsdom). Run "npm install".');
  }
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' });
  for (const k of ['window', 'document', 'navigator', 'location', 'HTMLElement', 'Node', 'Element', 'getComputedStyle', 'localStorage', 'sessionStorage']) {
    try { globalThis[k] = dom.window[k]; } catch (e) { /* read-only globals (e.g. navigator on newer Node) */ }
  }
  globalThis.$ = globalThis.jQuery = req('jquery')(dom.window);
  dom.window.$ = dom.window.jQuery = globalThis.$;
  try { globalThis._ = req('lodash'); } catch (e) { /* optional */ }
  // silence noisy runtime logs during module init
  const origWarn = console.warn; console.warn = () => {};
  try {
    await import('@wm/build-task');            // registers every widget's markup builder with the transpiler
    const transpiler = await import('@wm/transpiler');
    const core = await import('@wm/core');
    // Same pure-pipe table the runtime PipeProvider reports; only names/purity matter for code generation.
    // Pipe purity table copied from the runtime PipeProvider (runtime/base). Only names + purity matter here.
    const PIPES = { async: false, slice: false, keyvalue: false, json: false, percent: true, i18nPlural: true, i18nSelect: true,
      fileIconClass: true, fileExtensionFromMime: true, stateClass: true, filesize: true, filter: true, uppercase: true,
      lowercase: true, number: true, titlecase: true, currency: true, date: true, toDate: true, toNumber: true,
      toCurrency: true, prefix: true, suffix: true, timeFromNow: true, numberToString: true, stringToNumber: true,
      custom: true, trustAs: true, sanitize: true, templateReplace: true };
    core.setPipeProvider({
      getPipeNameVsIsPureMap: () => new Map(Object.entries(PIPES)),
      meta: () => null, getInstance: () => null,
    });
    const version = JSON.parse(fs.readFileSync(path.join(rt, 'package.json'), 'utf8')).version;
    loaded = { transpiler, core, version, runtimeDir: rt, pkg: info.pkg };
    return loaded;
  } finally {
    console.warn = origWarn;
  }
}
