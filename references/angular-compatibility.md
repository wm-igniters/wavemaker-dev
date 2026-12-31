# Angular, Node and dependency management

## Identify the stack first

```bash
node scripts/wm-inspect.mjs --app . --summary        # runtime, Angular, TS, node/npm engines, installed runtime
node -v && npm -v
grep -E '"(@angular/core|@wavemaker(-ai)?/app-ng-runtime|typescript)"' package.json
```
Reference apps: `@wavemaker/app-ng-runtime 11.16.2-rc.271`, Angular `22.2.0`, TypeScript `6.0.3`, ngx-bootstrap `22.0.0`,
`engines: { node: "^22.23.4", npm: "^10.9.9" }` with `"engineStrict": true`, `.npmrc: legacy-peer-deps = true`.

**Studio 12.x exports use the `@wavemaker-ai` npm scope** (ngSkill: `@wavemaker-ai/app-ng-runtime 12.1.3-rc.354`,
`@wavemaker-ai/variables`, `@wavemaker-ai/foundation-css`, `@wavemaker-ai/custom-widgets-m3`, Angular `22.2.1`). The
`@wm/*` aliases, folder layout (`node_modules/@wavemaker-ai/app-ng-runtime/<module>/fesm2022/index.mjs`) and generated
code are the same; lazy bundle names change (`node_modules-wavemaker-ai-app-ng-runtime-scripts-datatable-datatable`).
`@wavemaker/nvd3` and `@wavemaker/focus-trap` keep the old scope. All skill scripts detect the scope (validated on both:
inspect, sync-imports, transpile, expressions --verify 33/33, catalog). 12.x adds the selectors `wm-app-icon`, `iconUrl`,
`wmWizardStepper`, `wm-tree-node-template-host` – run `wm-catalog.mjs --app .` to refresh the catalog for a 12.x app.
Wherever this skill says `node_modules/@wavemaker/app-ng-runtime`, read `@wavemaker-ai` for 12.x apps.

## Install

```bash
npm install          # NOT npm ci – see below
```
- The shipped `package-lock.json`/`npm-shrinkwrap.json` (identical) were **out of sync** with `package.json` in the
  reference apps (eslint-related devDependencies missing from the lock) → `npm ci` fails with
  `EUSAGE … package.json and package-lock.json or npm-shrinkwrap.json are not in sync`. `npm install` resolves it
  (validated: 1,621 packages in ~35 s). Commit the updated lock afterwards so CI can use `npm ci`.
- Keep `.npmrc` (`legacy-peer-deps`): Angular peer ranges of some libraries don't match exactly.
- Node outside `^22.23.4` → npm refuses because of `engineStrict`. Use nvm/volta to pin Node 22.
- `node_modules` copied from another OS (e.g. macOS → Linux CI) breaks native binaries (esbuild, lmdb, rollup). Reinstall per platform.

## Commands

| Task | Command | Notes |
|---|---|---|
| Dev server | `npm start` (= `ng serve`, config `ng-serve`, proxy `proxy.conf.js`) | needs a reachable backend for `/services` (security-enabled apps won't boot without `/services/security/info`) |
| Production build | `npm run build -- --configuration=production` | `build-scripts/build.js` → patch, `ng build`, post-build. Output `dist/index.html` + `dist/ng-bundle/<id>/` |
| Faster check build | `npm run build -- --configuration=development` | ~75–95 s for the references (4 vCPU) |
| Memory | `npm run build -- --configuration=production --max-old-space-size=8192` | last arg is turned into `NODE_OPTIONS` by build.js |
| Lint / tests | `npm run lint`, `npm test` (jest) | no tests ship with the references |

## Expected build output noise (baseline, not errors)

- `The "@angular-devkit/build-angular:browser" builder is deprecated …` – the WaveMaker build uses the Webpack builder on purpose.
- `NG8113: XComponent is not used within the template of YComponent` – generated components import whole widget
  families (Teller: 84 such warnings on a clean build).
- `bundle initial exceeded maximum budget` – budgets are warnings.
- Dev builds only: runtime console `NG0100: ExpressionChangedAfterItHasBeenCheckedError` from generated `aria-label`/`alt`
  bindings – appears on untouched pages too; production builds don't run that check.

## Template type checking is OFF

`tsconfig.json`: `"strict": false`, `angularCompilerOptions: { fullTemplateTypeCheck: false, strictTemplates: false }`.
Consequences (validated):
- A widget used in a template without its directive import **compiles fine** and silently does not render
  (`<wm-textarea>` test) → always run `wm-sync-imports.mjs` / `wm-inspect.mjs`.
- Wrong import names / paths **do** fail (`TS2724: has no exported member named 'TextAreaComponent'. Did you mean 'TextareaComponent'?`,
  plus `NG1010: 'imports' must be an array…`).
Do not switch these flags on in a maintenance task – generated templates are not written for strict checking.

## Upgrading – only when asked, and minimally

1. Inspect current versions (above) and why the upgrade is needed (CVE, browser bug, Node EOL).
2. WaveMaker packages (`@wavemaker/app-ng-runtime`, `@wavemaker/variables`, `@wavemaker/foundation-css`,
   `@wavemaker/custom-widgets-m3`) move **together**, and each runtime release targets one Angular major. Never bump
   Angular alone: the runtime's fesm bundles are compiled against Angular 22.2 (`ɵɵngDeclare… version: "22.2.0"`).
3. Third-party libs used by the runtime (ngx-bootstrap, ngx-toastr, ng-circle-progress, fullcalendar, moment, jquery-ui,
   summernote, d3) – keep at the pinned versions; ngx-bootstrap and ng-circle-progress are source-patched at build.
4. Security patches for transitive deps → prefer `overrides` in package.json (already used: adm-zip, rollup, undici, uuid, …).
5. After any change: `npm install`, development build, `wm-expressions.mjs --all --verify` (expression compiler unchanged?),
   `wm-catalog.mjs` (widget API changes), `wm-inspect.mjs`, then smoke-test key pages in a browser.
6. Explain impact: generated components, `framework/services/*` (e.g. the Angular-22 comment about
   `ComponentFactoryResolver` removal in `component-ref-provider.service.ts`) and build scripts may need regeneration by
   WaveMaker tooling for a new runtime – that is outside what can be safely hand-edited.

## Environments

`src/environments/environment*.ts` only carry `production`. Backend location is runtime config: `<meta name="apiUrl">`
in `index.html` (default `./` – same origin) and `cdnUrl`/`deployUrl` metas (asset base, set by build). To point a build at
a different API host, change `apiUrl` (CORS + cookies then apply) or serve the app behind the same origin as the backend.
