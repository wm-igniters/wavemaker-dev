# Runtime and framework dependencies

All versions are pinned exactly in `package.json` (reference apps: WaveMaker `11.16.2-rc.271`, Angular `22.2.0`).
The WaveMaker runtime is compiled against these exact versions – treat the set as one unit.

## WaveMaker packages

| Package | Role | Used for | Runtime? | If missing / mismatched |
|---|---|---|---|---|
| `@wavemaker/app-ng-runtime` | The framework. Exposed through tsconfig aliases `@wm/core`, `@wm/components/*`, `@wm/runtime/base`, `@wm/runtime/dynamic`, `@wm/variables`, `@wm/http`, `@wm/security`, `@wm/oAuth`, `@wm/transpiler`, `@wm/build-task`, `@swipey`; also ships `scripts/` (datatable, swipey, touch-punch, tree keyboard nav) and `locales/` (Angular + moment-timezone) | App root, page/partial/prefab base classes, ~100 widgets, expression engine, HTTP + interceptors, security, i18n, dialogs, toasts, spinner, navigation, prefab loader | yes | Nothing compiles. Never edit files inside it; never replace with "generic Angular". |
| `@wavemaker/variables` | Variable engine (managers for Service/CRUD/Live/Model variables, actions, queue, pagination, servicedef request building) | every variable | yes | variables fail |
| `@wavemaker/nvd3` | NVD3 fork | `wmChart` (lazy bundle `node_modules-wavemaker-nvd3-build-nv.d3.min.js` + d3) | yes, lazy | charts blank |
| `@wavemaker/focus-trap` | accessibility focus trap | dialogs (`@wm/components/base`) | yes | dialog a11y broken |
| `@wavemaker/custom-widgets-m3` | custom widget collection | `@wm/runtime/dynamic` (custom widgets) | only if custom widgets are used | — |
| `@wavemaker/foundation-css` | CSS foundation for custom widgets | not referenced by angular.json or runtime bundles of these apps | no (kept for parity) | — |

## Angular and third-party libraries (who needs them)

| Library | Needed by | Notes |
|---|---|---|
| `@angular/*` 22.2.0, `rxjs` 7.8.2, `zone.js` 0.15.1, `tslib` | everything | zone-based change detection (`provideZoneChangeDetection`), standalone components, `ChangeDetectionStrategy.Eager` in generated components |
| `ngx-bootstrap` 22.0.0 | modal (dialogs), datepicker, dropdown (menus), pagination (list/table), popover, tooltip, typeahead (search), carousel | **patched at build time** by `build-scripts/ngx-bootstrap-patch.mjs` (positioning, modal class, typeahead styles). Upgrading it breaks the patch. |
| `ngx-toastr` 20 | toasts (`appNotification`, ToasterService) | `ToastNoAnimationModule.forRoot({maxOpened: 1, autoDismiss: true})` in app.config |
| `ng-circle-progress` 1.7.1 | progress circle widget | patched by `build-scripts/ng-circle-progress-patch.mjs` |
| `ngx-color-picker`, `angular-imask` | color picker, input masks | |
| `@fullcalendar/*` 6.1.18 | calendar widget | |
| `jquery` 3.7.1 + `jquery-ui` 1.14.1 | runtime DOM utilities; draggable/droppable/sortable/resizable for lists, tables, dialogs | global scripts in angular.json (some lazy) |
| `lodash` (UMD global `_`) + `lodash-es` | runtime + app scripts | angular.json loads `node_modules/lodash/lodash.min.js` (transitive dependency) |
| `moment` 2.31 + `moment-timezone` | date widgets, formatters; runtime sets `window.moment` | locales trimmed by `MomentLocalesPlugin` when `languageBundleSources` is STATIC |
| `d3` 7.8.5 | charts (lazy) | |
| `summernote` 0.9.1 | rich text editor (lazy bundle) | |
| `iscroll` 5.2 | smooth scroll on mobile layouts (lazy) | |
| `@ztree/ztree_v3` | tree widget | global script |
| `x2js` | XML → JSON for XML responses (`@wm/core`) | |
| `jssha` | OAuth PKCE SHA-256 (`@wm/oAuth`) | global script |
| `angular2-websocket` | WebSocket variables | |
| `@metrichor/jmespath` | variable data transformations (`@wm/variables`) | |
| `acorn` | no reference found in runtime bundles | keep (pinned by WaveMaker) |

Dev/build only: `@angular-builders/custom-webpack` (builder: `@angular-builders/custom-webpack:browser` – the Webpack
builder is deprecated by Angular but required by `wm-custom-webpack.config.js`), `@angular-devkit/build-angular`,
`@angular/cli`, `@angular/compiler-cli`, `typescript` 6.0.3, `cheerio` + `fs-extra` (post-build), `compression-webpack-plugin`,
`moment-locales-webpack-plugin`, jest + jest-preset-angular (tests), eslint family (lint), `ng-packagr`, rollup plugins,
`terser`, `gulp` via `optimize-css` script (gulp itself is not in devDependencies), `license-checker`, `sonarqube-scanner`.

## Global scripts and lazy bundles (angular.json `scripts`)

Always loaded: jquery, lodash, jquery-ui core/widget/mouse/draggable, swipey plugin, touch-punch, jssha, ztree, tree keyboard
navigation, `src/app/extensions/formatters.js`. **Lazy** (`inject: false`, loaded by `scripts-to-load` on a page/partial/prefab root):

| Bundle file | Needed when the component contains |
|---|---|
| `node_modules-wavemaker-app-ng-runtime-scripts-datatable-datatable.js`, `node_modules-jquery-ui-ui-widgets-resizable.js` | `wmTable` |
| `node_modules-jquery-ui-ui-widgets-droppable.js`, `node_modules-jquery-ui-ui-widgets-sortable.js` | `wmList` (also needed by reorderable widgets) |
| `node_modules-d3-dist-d3.min.js`, `node_modules-wavemaker-nvd3-build-nv.d3.min.js` | `wmChart` |
| `node_modules-summernote-dist-summernote-lite.min.js` | rich text editor (inferred from bundle name; no reference page uses it) |
| `node_modules-iscroll-build-iscroll.js` | mobile smooth scroll (inferred) |

These rules were derived from all 32 components that carry `scripts-to-load` in the references (every `wmTable`, `wmList`
and `wmChart` user has the matching bundles). `wm-inspect.mjs` checks them.

## Build-time machinery (do not remove)

- `build-scripts/build.js` → runs the ngx-bootstrap patch, `ng build <args>`, then `post-build.js`.
- `post-build.js` → moves `index.html` out of `ng-bundle`, adds `<link>`/`<script>` for `wm-styles` (theme + app.css) and
  `print.css`, rewrites hashed names, handles `--deploy-url`.
- `wm-custom-webpack.config.js` → gzip + brotli copies, moment locales, vendor chunk splitting, `themes` alias.
- `index-html-transform*.js/ts` → inject vendor scripts / `deployUrl` meta for `ng serve`.

## Runtime capabilities that have no generic-Angular equivalent

Expression/watch engine (`.bind`/`.event`, `$watch`, `$appDigest`), variables & actions, `Page/Partial/Prefab` contexts,
partial & prefab loading by name, WaveMaker widgets and their `Widgets` API, servicedef-driven HTTP, security
integration (`/services/security/info`, login action, AuthGuard/RoleGuard), i18n bundles (`appLocale`), page caching
strategy. Replacing any of these with plain Angular code changes behaviour app-wide – only do it when explicitly asked,
and then for an isolated feature.
