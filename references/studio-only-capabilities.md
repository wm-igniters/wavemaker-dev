# What can and cannot be maintained without WaveMaker Studio

## Fully maintainable in the generated Angular code

| Capability | How |
|---|---|
| Pages, partials, layouts, navigation, page params | six-file components + routes + lazy registry (page-creation-guide.md) |
| Widgets, their props, bindings and events | transpiled markup + `wm-transpile.mjs` + `wm-sync-imports.mjs` |
| Page/partial/prefab/app business logic | `*.component.script.js`, `app.component.script.js` |
| Variables & actions that use **existing** backend operations | `*.variables.ts` + `wm-expressions.mjs` |
| Calling backend operations that exist but are not yet described | hand-written servicedef entry (services-and-api-integration.md) |
| Direct browser calls to CORS-enabled APIs | `directPath` servicedef or `HttpService` from script |
| Styles, theme overrides, responsive behaviour | component CSS, `assets/app.css`, CSS variables |
| i18n texts | `resources/i18n/<lang>.json` (+ `supportedLanguages`) |
| Custom formatters | `extensions/formatters.js` |
| Security UX (which pages need login, role routes, login page) | route guards, `RoleGuard` + `allowedRoles`, login page/actions |
| Build, deploy of the UI | `npm run build`, serve `dist/` with the backend |

## Needs the WaveMaker backend / Studio (not in this repository)

| Capability | Why | Options outside Studio |
|---|---|---|
| New DB tables/entities/queries/procedures (CRUD controllers) | generated Java + Spring in the backend WAR | change the backend project if you have its source/export; otherwise a separate API |
| Java services | backend code | same |
| Importing a new REST/OpenAPI service with server-side proxying, OAuth providers | backend config + generated controllers | call CORS-enabled APIs directly; put a gateway in front |
| Security providers, roles, intercept URLs, landing page per role | backend security config (`/services/security/info`) | client guards only hide UI – real enforcement stays server-side |
| `serviceDefSources: DYNAMIC` servicedefs | served by the backend | keep STATIC and edit `src/servicedefs` |
| Theme builder (LESS → CSS) | Studio tooling | override CSS variables / edit compiled `style.css` |
| Publishing prefabs to the Studio marketplace, prefab backends | Studio | copy prefab folders between apps (UI only) |
| Regenerating the whole app for a new runtime version | WaveMaker code generator | manual upgrades are high-risk (angular-compatibility.md) |
| Studio design-time features (canvas, property panel, binding dialog) | Studio | this skill's scripts replace transpile/expression generation |

When a request needs one of these, say so explicitly, separate the UI part you can do from the backend part, and
describe what the backend must expose (method, path, payload) so the UI work can be completed against it.
