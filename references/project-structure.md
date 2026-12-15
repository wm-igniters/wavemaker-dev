# Project structure

Verified against three generated apps (BrightBank, Teller, TurboMobiles), all generated with
`@wavemaker/app-ng-runtime 11.16.2-rc.271`, Angular 22.2.0, TypeScript 6.0.3, Node ^22.23.4 / npm ^10.9.9.
The layout below was identical in all three; only the pages, partials, prefabs, themes and variables differ.

```text
<app>/
├── angular.json                  build/serve configs (production, development, local, ng-serve), assets, styles, lazy scripts
├── package.json                  exact-pinned deps; engines + engineStrict; "build" = node build-scripts/build.js
├── package-lock.json / npm-shrinkwrap.json   identical copies (may be out of sync with package.json – see angular-compatibility.md)
├── .npmrc                        legacy-peer-deps = true  (required)
├── tsconfig.json                 "@wm/*" path aliases → node_modules/@wavemaker/app-ng-runtime/*, strict: false
├── proxy.conf.js                 ng serve proxy for /services and /j_spring_security_check → deployed WaveMaker backend
├── wm-custom-webpack.config.js   gzip/brotli, moment locale pruning, vendor chunking, "themes" alias
├── build-scripts/                build.js (patch → ng build → post-build), post-build.js, ngx-bootstrap & ng-circle-progress patches,
│                                 index-html transforms, optimize-css gulpfile, update-version.js
├── resources/                    copied to /resources/ – images, i18n/<lang>.json, files, audio, video,
│                                 and one folder per prefab (Studio source copy + prefab extra resources)
└── src/
    ├── main.ts                   bootstraps runtime AppComponent with app.config
    ├── index.html                meta cdnUrl/apiUrl, loads services/application/wmProperties.js
    ├── polyfills.ts, styles.css, font.config.js, favicon.png, setup-jest.js, tsconfig.app.json, tslint.json
    ├── environments/             environment.ts / .dev.ts / .prod.ts (only `production` flag)
    ├── servicedefs/              app-servicedefs.json + <Prefab>-prefab-servicedefs.json (REST metadata for variables)
    ├── assets/
    │   ├── app.css               application-wide CSS (Studio "app.css")
    │   ├── print.css
    │   ├── styles/css/           wm-style.css, wm-responsive.css (WaveMaker base styles), fonts, images
    │   └── themes/<Theme>/       compiled theme style.css (+ .less sources that are NOT compiled by this build)
    ├── framework/                runtime ↔ app glue (generated; change only when registering partials/prefabs)
    │   ├── services/             AppJSProvider, AppVariablesProvider, ComponentRefProvider, LazyComponentRefProvider,
    │   │                         PrefabConfigProvider, CustomwidgetConfigProvider, AppExtensionProvider
    │   └── util/                 lazy-module-routes.ts (partial/prefab registry), page-util.ts (config maps)
    └── app/
        ├── app.config.ts         Angular providers: router, http (XSRF), runtime services, APP_INITIALIZER
        ├── app.routes.ts         one lazy route per page + EmptyPage + PageNotFound
        ├── app.component.script.js       App-level JS (App.onAppVariablesReady, onServiceError, shared functions)
        ├── app.component.variables.ts    App-level variables & actions (JSON with quoted keys)
        ├── app.component.expressions.ts  precompiled expressions for app variables + runtime AppComponent
        ├── app.component.css             (usually empty)
        ├── wm-project-properties.ts      project properties (homePage, security, languages…) → setWmProjectProperties
        ├── wmProperties.js               same properties for main.ts/_WM_APP_PROPERTIES and webpack config
        ├── lazy-load-scripts.resolve.ts  hook to load extra scripts before routing (empty by default)
        ├── extensions/formatters.js      custom formatters (pipes) – WM_CUSTOM_FORMATTERS, loaded as a global script
        ├── pages/<Page>/                 six files per page (see page-structure.md)
        ├── partials/<Partial>/           six files per partial (Common, header, footer, leftnav, topnav, rightnav, …)
        └── prefabs/
            ├── prefab-config.ts          registerPrefabConfig(name, {properties, events, methods, resources})
            └── <Prefab>/                 six files + optional partials/<Partial>/ (prefab-owned partials)
```

## The six files of every page / partial / prefab

| File | Content | Who owns it |
|---|---|---|
| `<N>.component.html` | Transpiled Angular template (WaveMaker widgets as `wmX` directives) | generated – edit with care |
| `<N>.component.ts` | Standalone component; imports widget directives; extends `BasePageComponent`/`BasePartialComponent`/`BasePrefabComponent` | generated boilerplate – edit only imports |
| `<N>.component.script.js` | `initScript(Page|Partial|Prefab, App, Utils)` – the Studio "Script" tab, **your business logic** | application code |
| `<N>.component.variables.ts` | Variables & actions definitions (Studio "Variables" dialog) | application config |
| `<N>.component.expressions.ts` | Precompiled binding/event functions keyed by expression text | generated – regenerate with `wm-expressions.mjs` |
| `<N>.component.css` | Component CSS, already **scoped** with `.wm-app app-page-<n>` | application code |

## Classifying code (who wrote it, what you may change)

| Category | Where | Rule |
|---|---|---|
| 1. WaveMaker-generated boilerplate | `*.component.ts`, `app.config.ts`, `main.ts`, `framework/**`, `build-scripts/**`, `angular.json`, `tsconfig.json`, `*.expressions.ts`, `app.routes.ts`, `lazy-module-routes.ts`, `prefab-config.ts`, `wm-project-properties.ts`, `wmProperties.js` | Keep the generated shape. Only add entries (routes, imports, registrations) following existing patterns. |
| 2. WaveMaker runtime / framework | `node_modules/@wavemaker/*` (`@wm/*` aliases), `src/assets/styles/css/wm-*.css`, theme CSS | Never edit. Use their APIs. Pinned versions. |
| 3. Application-specific code | `*.component.script.js`, `*.component.variables.ts`, `*.component.css`, `*.component.html` content, `app.component.script.js`, `app.component.variables.ts`, `assets/app.css`, `extensions/formatters.js`, `resources/**`, `proxy.conf.js` | This is where maintenance happens. |
| 4. Third-party libraries | `node_modules/{@angular,ngx-bootstrap,jquery,lodash,moment,d3,…}` | Versions pinned to what the runtime was built against. |

How to tell generated markup from hand-made markup: generated templates use `wmX` directives with
`#wm_<type><n>="wmX"` template references, `prop.bind="..."` / `event.event="..."` attributes and
`name="..."` on every widget. Plain Angular syntax (`(click)`, `[prop]`, `*ngFor`) is rare and usually hand-written.

## Things that look editable but are not used by the build

- `resources/<Prefab>/pages/**/Main.html|.js|.css`, `app.variables.json`, `config.json` – copies of the prefab's
  **Studio source**. The running app uses `src/app/prefabs/<Prefab>/*`. Only extra styles/scripts listed in
  `prefab-config.ts → resources` (other than `/pages/Main/Main.css`) are loaded from `resources/<Prefab>/` at runtime.
- `src/assets/themes/<Theme>/*.less` – the build only bundles `style.css` (angular.json `styles`); there is no LESS step.
- `dependency-report.html`, `generate-dependency-report.js` – reporting only.

## Version facts of the reference projects

| | BrightBank | Teller | TurboMobiles |
|---|---|---|---|
| Pages / partials / prefabs | 18 / 13 / 21 (+ prefab partials) | 9 / 8 / 2 | 10 / 6 / 9 |
| Security (`securityEnabled`) | false | true (AuthGuard on routes) | true |
| Languages | en, ar, ar-om | en | en |
| Service types used | OpenAPIService, JavaService, RestService, SecurityServiceType, LiveVariable (DB) | OpenAPIService (DB CRUD + custom) | OpenAPIService, RestService |
| Active theme (angular.json `styles`) | Banking_Theme | Infido (FISMBPTheme folder present but unused) | SlateBlue |

Differences between projects are **project-specific** (content, security, themes), not version-specific:
the runtime packages, build scripts, framework services and generated boilerplate are byte-identical except for
security-related imports (`AuthGuard, RoleGuard` appear in `app.config.ts`/`app.routes.ts` only when security is on).
When working on an app generated by another runtime version, run `scripts/wm-inspect.mjs` first and compare.
