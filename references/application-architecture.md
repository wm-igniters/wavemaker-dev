# Application architecture

A WaveMaker-generated Angular app is a **thin, generated shell around the WaveMaker runtime**
(`@wavemaker/app-ng-runtime`, imported through `@wm/*` aliases). The runtime provides the app root component,
page/partial/prefab base classes, ~100 widgets, the variable engine, the expression engine, security, i18n and
HTTP. The generated code supplies *content*: templates, variables, scripts, styles and registrations.

```text
Browser ──> index.html ──> main.ts ──bootstrapApplication(AppComponent from @wm/runtime/base, appConfig)
                                   │
            app.config.ts providers├─ Router(routes, hash location)      ← app.routes.ts (one lazy route per page)
                                   ├─ HttpClient + XSRF (cookie wm_xsrf_token → header X-WM-XSRF-TOKEN) + HttpCallInterceptor
                                   ├─ runtime services (App=AppRef, NavigationService, DialogService, Toaster, Spinner, I18n,
                                   │   Security, OAuth, Variables, Metadata, PrefabManager, pipes …)
                                   ├─ framework/services/* (bridges: app script, app variables, partial/prefab registries)
                                   └─ APP_INITIALIZER  InitializeApp():
                                         1. initializeProjectDetails()  (cdnUrl/apiUrl/isPreview from <meta>)
                                         2. AppJSResolve        → runs app.component.script.js initScript(App, Utils, Injector)
                                         3. AppVariablesResolve → registers app.component.variables.ts
                                         4. AppExtensionJSResolve → custom formatters (extensions/formatters.js)
                                         5. I18nService.loadDefaultLocale() → resources/i18n/<lang>.json
                                         6. AppBeforeLoadResolve
AppComponent (runtime) template:  <router-outlet>  +  hidden <div partialContainer content="Common">
                                  + global spinner + app confirm dialog + OAuth dialog
Route ""   → EmptyPageComponent → navigates to securityService.getPageByLoggedInUser() (homePage or role landing page)
Route "X"  → LazyLoadScriptsResolve → loadComponent(./pages/X/X.component) → canActivate (AuthGuard when secured)
Route "**" → PageNotFoundGuard (toast "page not available")
```

## Bootstrap files

| File | Responsibility |
|---|---|
| `src/main.ts` | Builds `Accept-Language`, sets `window._WM_APP_PROPERTIES` (from `wmProperties.js`), calls `initWmProjectProperties()`, bootstraps on `DOMContentLoaded`, reloads on bfcache restore. |
| `src/app/app.config.ts` | All providers (see diagram). `provideZoneChangeDetection({eventCoalescing, runCoalescing})`, `withHashLocation()` (URLs are `#/Page?param=v`), `WmNgRouteReuseStrategy` (page caching), `CanDeactivateNgPageGuard`. Security-enabled apps additionally provide `AuthGuard, RoleGuard`. |
| `src/app/wm-project-properties.ts` / `wmProperties.js` | Same properties twice: `displayName, homePage, securityEnabled, defaultLanguage, supportedLanguages, dateFormat, timeFormat, serviceDefSources, languageBundleSources, platformType, type`. **Change both together.** |
| `src/index.html` | `<meta name="cdnUrl">` (build output path), `<meta name="apiUrl" content="./">`, `<script src="services/application/wmProperties.js">` (served by the backend; 404 locally is harmless). Build transforms add `<meta name="deployUrl">`. |

## Runtime ↔ app glue (`src/framework`)

| Service | Provides | When you touch it |
|---|---|---|
| `AppJSProviderService` | `app.component.script.js` initScript | never |
| `AppVariablesProviderService` | `app.component.variables.ts` | never |
| `ComponentRefProviderService` + `LazyComponentRefProviderService` | resolves partials and prefabs **by name** through `util/lazy-module-routes.ts` | register every new partial / prefab partial / prefab |
| `PrefabConfigProviderService` | `prefab-config.ts` registrations | new prefab only |
| `AppExtensionProviderService` | global `WM_CUSTOM_FORMATTERS` | never |

Partials are always created dynamically by name (`content="header"` or `Widgets.c.content = "x"`) through
`partialLazyModules`; the static import of a partial in a page's `requiredPartialModules` only pre-bundles it.

## Execution contexts and object model

```text
App  (AppRef, one per app)          App.Variables, App.Actions, App.Widgets(view of active page), App.activePage,
                                    App.pageParams, App.getDependency(name), App.notify/subscribe, App.changeLocale …
 └─ Page component (BasePageComponent)   Page.Variables = Object.create(App.Variables) + page variables
     │                                   Page.Actions   = Object.create(App.Actions)   + page actions
     │                                   Page.Widgets   (widgets by name, incl. widgets of embedded partials)
     │                                   Page.pageParams (URL query params), Page.App
     ├─ Partial component (BasePartialComponent)   same shape: Partial.Variables/Actions/Widgets/pageParams
     │    (Common partial: its Widgets are shared by every page – global dialogs live there)
     └─ Prefab component (BasePrefabComponent)     isolated: Prefab.Variables (own only), Prefab.Widgets,
                                                   inbound/outbound properties, events, methods (prefab-config.ts)
```

Bindings and events in templates are evaluated **against the component instance** (the "context"): `Variables.x`,
`Widgets.y`, `pageParams.z`, `item`/`row` (list/table templates) and handler functions defined on
`Page`/`Partial`/`Prefab` in the script. Because `Variables`/`Actions` inherit from App, a page can bind to app
variables directly.

## Data path to the backend

Variables never call `fetch` directly. A service/CRUD variable looks up its operation in
`servicedefs/*.json` (`wmServiceOperationInfo.relativePath`, method, parameters) and the runtime HTTP service sends
`<apiUrl>services/<relativePath>`. The WaveMaker backend (Java/Spring, generated by Studio, **not part of this
repo**) serves `/services/**`, DB CRUD APIs, Java services, REST proxies, and the security endpoints
(`/j_spring_security_check`, `/services/security/info`). Locally, `proxy.conf.js` forwards these to a deployed
backend. See services-and-api-integration.md.

## Security model (client side)

When `securityEnabled` is true: secured routes carry `canActivate: [route => inject(AuthGuard).canActivate(route)]`
(Teller, TurboMobiles). `AuthGuard` asks `SecurityService.isAuthenticated()`; on failure the app shows the login page
or `CommonLoginDialog`. `RoleGuard` (available, unused in the references) checks `route.data.allowedRoles` against
the user's roles. Widget-level `accessroles="'Everyone'"` / `"'manager'"` is resolved at transpile time into
`*accessroles` structural wrappers. Client checks are UX only – the server enforces access (Studio-configured).

## Build & deployment layout

`npm run build -- --configuration=production` runs `build-scripts/build.js`: patch ngx-bootstrap → `ng build` →
`post-build.js` (moves `index.html` to `dist/`, injects `wm-styles` / print CSS links, rewrites hashed file names).
Output: `dist/index.html` + `dist/ng-bundle/<hash-folder>/…` (deployUrl from angular.json, e.g.
`./ng-bundle/nty8t39peowheprb8hzc/`). The WAR/backend serving `/services` must be deployed separately (Studio/WME
pipeline or the client's own). Gzip and Brotli copies of every asset are emitted.
