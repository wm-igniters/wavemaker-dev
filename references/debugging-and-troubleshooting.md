# Debugging and troubleshooting

Start every investigation with:

```bash
node scripts/wm-inspect.mjs --app .                  # structural problems (routes, registrations, imports, handlers, servicedefs, CSS scope)
node scripts/wm-expressions.mjs --app . --all        # bindings/events missing a precompiled function
npm run build -- --configuration=development 2>&1 | grep -E "error|Error:" | grep -v NG8113
```
Then reproduce in the browser with DevTools open (console + network). "✓ validated" marks issues reproduced and fixed
during skill validation on the reference apps.

---

### 1. `npm ci` fails: lock file out of sync ✓ validated
- **Symptoms:** `npm error code EUSAGE … package.json and package-lock.json or npm-shrinkwrap.json are not in sync … Missing: @html-eslint/eslint-plugin@0.41.0 from lock file`.
- **Cause:** generated lock files lag behind package.json devDependencies.
- **Fix:** `npm install` (keeps pinned versions, updates the lock). Commit both lock files. **Validate:** `npm ci` now succeeds.

### 2. npm refuses to install / odd native-binary errors
- **Symptoms:** `EBADENGINE`/`Unsupported engine` (engineStrict), or `esbuild`/`lmdb`/`@rollup/rollup-*` "cannot find module" after copying `node_modules`.
- **Cause:** Node ≠ `^22.23.4`; node_modules built on another OS/arch.
- **Fix:** use Node 22 LTS matching `engines`; delete `node_modules` and reinstall on the target machine.

### 3. Build error: wrong import / missing export ✓ validated
- **Symptoms:** `TS2724: '"@wm/components/input/textarea"' has no exported member named 'TextAreaComponent'. Did you mean 'TextareaComponent'?` followed by `NG1010: 'imports' must be an array of components…`.
- **Cause:** hand-typed import class name/path in `<Name>.component.ts`.
- **Inspect:** the file/line in the error; `references/widget-catalog.md` for the exact class and module.
- **Fix:** delete the hand-written import and list entry, run `node scripts/wm-sync-imports.mjs --app . --component <Name>`. **Validate:** build passes, widget renders.

### 4. Build error: `Cannot find module` / `TS2307`
- **Causes:** a route (`app.routes.ts`) or `lazy-module-routes.ts` entry points to a page/partial/prefab folder that was
  renamed/deleted; `@wm/...` path not in tsconfig `paths`; dependencies not installed.
- **Fix:** keep folder name = file prefix = route path = registry key. `wm-inspect.mjs` lists stale routes/registrations.
  Never remove the `@wm/*` aliases from tsconfig.json.

### 5. Template parse errors
- **Symptoms:** `NG5002: Incomplete block` / `Unexpected character "EOF"` / `Unexpected closing tag`.
- **Causes:** unbalanced tags after manual edits; literal `@`, `{`, `}` in text (Angular control-flow syntax) – e.g. an
  email address typed into a label's inner HTML; a removed `@if (compilePageContent) {` wrapper half.
- **Fix:** put text in widget props (`caption="support@x.com"` attribute values are fine) or escape as `&#64;`, `&#123;`,
  `&#125;`; re-transpile snippets with `wm-transpile.mjs` instead of hand-writing markup.
- **Also:** `Reference "#wm_button1" is defined more than once` → duplicate template refs; `wm-inspect.mjs` reports
  them; use `wm-transpile.mjs --into <file>` which renumbers.

### 6. Widget does not render, no error at build ✓ validated
- **Symptoms:** element missing or an empty tag in the DOM (`<wm-textarea>` with no inner textarea), bindings dead.
- **Cause:** directive not in `requiredComponentModules`. Templates are not type-checked (`fullTemplateTypeCheck:false`),
  so Angular does not complain.
- **Fix:** `node scripts/wm-sync-imports.mjs --app . --component <Name>`; `wm-inspect.mjs` shows `ERROR … not imported`.

### 7. A form crashes the page: `NG0201: No provider found for FormComponent` ✓ validated
- **Cause:** `wmFormField`/`wmFormAction` present but `FormComponent` (and its companions) not imported. Same family:
  `No provider for TableComponent`, `ListComponent`, `WizardComponent`, `TabsComponent`, `AccordionDirective`.
- **Fix:** `wm-sync-imports.mjs` (adds the whole widget family as the generator does).

### 8. Partial area stays empty ✓ validated
- **Symptoms:** container renders nothing; console `No lazy module found for <partial>`.
- **Cause:** partial not in `partialLazyModules` (`src/framework/util/lazy-module-routes.ts`) – required even if the page
  imports the partial statically. Prefab partials: `prefabPartialLazyModules["<Prefab>_<Partial>"]`.
- **Fix:** add the entry (or create partials with `wm-scaffold.mjs --partial`). **Validate:** inspect 0 errors, partial visible.

### 9. Table / list / chart broken or partially rendered
- **Symptoms:** grid without columns or sorting/resizing, `$(...).datatable is not a function`, list reorder errors, chart area blank, `nv is not defined`.
- **Cause:** missing lazy bundles in `scripts-to-load` on the page/partial/prefab root.
- **Fix:** add the bundles listed in runtime-dependencies.md; `wm-inspect.mjs` warns.

### 10. Binding shows nothing / stale value
- **Checks in order:** (1) typo in the expression (variable/widget name, `dataSet` vs variable) – `wm-inspect.mjs` warns
  on unknown `Variables.x`; (2) the expression is not precompiled and the page is served with a CSP without
  `'unsafe-eval'` → only simple paths/calls evaluate, everything else is blank ✓ validated (count label empty under CSP,
  fine without) → `wm-expressions.mjs --write`; (3) data shape: paged APIs need `dataSet.content` unless the response is
  an exact Spring Page ✓ validated; (4) in a partial, `pageParams` are partial params, not URL params ✓ validated;
  (5) `[$i]` expressions are per-item – only valid inside list/table templates.
- **Debug (development builds):** in DevTools select the element → `ng.getOwningComponent($0)` → inspect `.Variables.x.dataSet`, `.Widgets.y`, `.pageParams`.

### 11. Event handler does nothing
- **Causes:** function not defined on the context (`Page.fn` vs local `function fn`), name mismatch with the
  `x.event`/variable `onSuccess` string, script error during `initScript` (console: `Error in evaluating page (X) script`
  – all later definitions are lost), handler defined in another page/partial (contexts are separate).
- **Fix:** define `Page.<name> = function(...)` exactly as referenced; `wm-inspect.mjs` lists undefined handlers.

### 12. Variable call fails or never happens
| Symptom (console/network) | Cause | Fix |
|---|---|---|
| `Metadata missing for "<name>" … You did not Preview the app …`, no request sent ✓ validated (ngSkill) | `operationId` not in servicedefs – Studio exports only operations that a variable used, and sometimes not even those | `wm-services.mjs --app . list` then `servicedefs --used --write` (operation taken from the project source, services-from-project-source.md); restart `ng serve` |
| no request at all | `startUpdate:false` and nobody invokes; `onBeforeUpdate` returned `false`; required input missing (toast "required field missing"); `inFlightBehavior: dontExecute` while busy | check the definition/handlers |
| request to `https://<other-host>/services/...` blocked (CORS) | servicedef `proxySettings.mobile:false` + `directPath` (direct call) | enable CORS on that host or switch to proxied (`proxySettings` true + backend route) |
| 401 → login page/dialog | not authenticated / session timeout | log in; check `App.onServiceError` 401 logic |
| 403 on POST/PUT | missing XSRF header/cookie (`wm_xsrf_token` / `X-WM-XSRF-TOKEN`) – e.g. calling a backend on another origin | same-origin deploy or dev proxy with `cookieDomainRewrite` |
| 404 `services/...` on `ng serve` | `proxy.conf.js` target placeholder `<your-deployed-app-url>` not replaced | set the target URL |
| `Service Call Failed` toast with no detail | error handled by default `appNotification` | define `onError` to show context |

### 13. `onBeforeDatasetReady`/`onSuccess` see unexpected data ✓ validated
- `data.map is not a function` → the response was not unwrapped (non-Spring page object). Handle
  `Array.isArray(data) ? data : data.content`.
- Reading `variable.dataSet` inside the `invoke()` success callback returns the previous data (callback fires before the dataSet update).

### 14. App does not start locally / blank page
- **Built app blank, network shows `services/servicedefs` 404** ✓ validated (ngSkill, 12.x): the built `index.html` has
  no `<meta name="deployUrl">`, so the runtime is in preview mode and fetches servicedefs from the backend. Serve it
  behind the WaveMaker backend, use `npm start`, or add the `deployUrl` meta (services-from-project-source.md).
- **Symptoms:** console `Error bootstrapping app: {error: Requested resource not found …}` and 404 on `services/security/info` ✓ validated.
- **Cause:** security-enabled apps load security config during bootstrap → backend required.
- **Fix:** `ng serve` with `proxy.conf.js` targeting the deployed backend; for UI-only testing stub `/services/security/info`
  (shape: `{securityEnabled, authenticated, loginConfig:{type,pageName}, userInfo:{userId,userName,userRoles,userAttributes}}`).
- 404 on `services/application/wmProperties.js` alone is harmless.

### 15. Navigation problems
| Symptom | Cause / fix |
|---|---|
| toast "The page you are trying to reach is not available" | no route (case-sensitive path) – add route (`wm-scaffold.mjs` / inspect) |
| redirected to login | route has `AuthGuard`; or `RoleGuard` roles mismatch |
| target page has no params | params not in the action `dataSet`/`invoke({data})`; params are strings; partials need `wm-param` |
| page shows old state when coming back | page cached (`cache="true"`) → use `refreshdataonattach` / page `attach` event / `App.clearPageCache` |
| navigation silently cancelled | `onBeforePageLeave` (page or App) returned `false` |

### 16. Lifecycle / async mistakes
- Accessing `Page.Widgets`/`Page.Variables` at script top level → undefined (script runs in the constructor) → move into `Page.onReady`.
- Logic in `onReady` that needs `startUpdate` data → runs before the response → move into the variable's `onSuccess`.
- `App.onAppVariablesReady` does not wait for app variable responses → use the app variable's `onSuccess`.
- Double requests → `invoke()` in `onReady` on a `startUpdate:true` variable.
- Cached pages don't re-run `onReady` → use the page `attach` event.

### 17. CSS conflicts and responsive issues
- Style leaks to other pages after visiting one page → unscoped selector in a component CSS (ViewEncapsulation None) ✓ validated detection → prefix `.wm-app app-page-<name> `.
- Theme wins over your rule → app.css loads after the theme; increase specificity (`.wm-app …`) rather than `!important`; check the theme's CSS variables first.
- Inline style props (`width="300px"`, `margin*`) beat stylesheet rules → change the prop in markup.
- Mobile/desktop duplicates both visible/hidden → check `*wmShowInDevice` values and the import of `ShowInDeviceDirective`.
- Columns wrap unexpectedly → `columnwidth` values in a row exceed 12.

### 18. Third-party library issues
- `Cannot find ngx-bootstrap-patch.mjs` / patch messages missing → `build-scripts/` damaged; restore from git.
- After upgrading ngx-bootstrap the patch silently stops matching → revert to the pinned version.
- Dates in wrong locale/timezone → `supportedLanguages[*].moment`, `App.setTimezone`, MomentLocalesPlugin only keeps configured locales.

### 19. Problems caused by editing generated files
| Edit | Effect |
|---|---|
| renamed class/selector/`pageName` | route/lazy import breaks (TS2339/TS2307) or CSS scope stops matching; `wm-inspect.mjs` checks conventions |
| removed `[key: string]: any;` | TS errors on `Page.x` usage in templates |
| deleted entries from `*.expressions.ts` | works until a CSP is enabled; regenerate with `wm-expressions.mjs --write` |
| edited `resources/<Prefab>/pages/**` | no effect – edit `src/app/prefabs/<Prefab>/*` |
| edited theme `.less` | no effect – override CSS variables in `src/assets/app.css` |
| changed `homePage` in one file only | inconsistent landing page – change `wm-project-properties.ts` **and** `wmProperties.js` |

### 20. Console noise you can ignore
`NG0100 ExpressionChangedAfterItHasBeenChecked` (dev builds, generated aria/alt bindings), `NG8113 … is not used`
build warnings, Webpack builder deprecation, budget warnings, preload warnings for the CDN brand logo.
