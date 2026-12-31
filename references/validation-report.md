# Validation report

Skill built and validated on 2026-12-09 against three WaveMaker-generated apps (BrightBank, Teller, TurboMobiles;
`@wavemaker/app-ng-runtime 11.16.2-rc.271`, Angular 22.2.0, Node 22.23.5). Changes were made to copies; builds used
`npm run build -- --configuration=development`; runtime checks ran in headless Chrome with `/services/**` stubbed.

## Tool validation

| Check | Result |
|---|---|
| `wm-expressions.mjs --all --verify` regenerates every Studio-generated expression | **1,875 / 1,875 identical** (Teller 236, BrightBank 1,159, TurboMobiles 480) |
| `wm-sync-imports.mjs --check` on every untouched component (107 pages, partials, prefabs and prefab partials) | matches generator except 3 components where Studio omitted the optional `FormWidgetDirective` |
| `wm-inspect.mjs` on untouched apps | 0 errors; warnings are genuine pre-existing issues (deleted handlers/variables still referenced, dead navigation actions, 3 variables without servicedef operations) |
| `wm-transpile.mjs` output vs generated markup | identical structure for button/label/table/form/dialog/nav/prefab/param/textarea |
| `wm-scaffold.mjs` page/partial | compiles; route/registry/nav-action insertions verified by diff |
| Baseline build (Teller, untouched) | passes in 73 s, 84 NG8113 warnings + budget warning (expected) |

## Scenario matrix

| Scenario | Expected outcome | Status | Evidence |
|---|---|---|---|
| Understand an existing page | identify markup, scripts, styles, widgets, variables | ✅ validated | `wm-inspect.mjs --component CustomerSearch`; docs derived from all 107 components |
| Modify existing page markup | WaveMaker conventions preserved | ✅ validated | CustomerSearch caption change + new button; build + runtime |
| Add a new component | integrated correctly | ✅ validated | table, buttons, labels, form, dialog, textarea, nav item, partial container; plain Angular component |
| Create a new page | follows app structure | ✅ validated (2 apps) | Teller `AccountActivity`, BrightBank `Feedback` |
| Add a page-level function | JS patterns preserved | ✅ validated | `Page.refreshBtnClick`, `Page.feedbackFormSubmit`, `Page.activityBtnClick` |
| Invoke a variable | correct mechanism | ✅ validated | `startUpdate` on load + `invoke()` from button (2 requests observed) |
| Handle variable events | lifecycle preserved | ✅ validated | `onBeforeDatasetReady` transform, `onSuccess` filter, `onError` handler; runtime order read from source |
| Integrate a REST API | follows service/variable patterns | ✅ validated (DB service) | new CRUD variable on an existing servicedef operation (Teller); servicedef entry generated from the project source makes a failing ServiceVariable work, and a generated HttpClient service bound to a list (ngSkill, below). Imported REST/OpenAPI services: parser written, no sample project → unvalidated |
| Use services missing from servicedefs (project source) | operations found, called with HttpClient, bound to widgets | ✅ validated | ngSkill, see below |
| Modify component styling | no global leakage | ✅ validated | scoped CSS applied; unscoped selector flagged |
| Debug a runtime issue | root cause found | ✅ validated | unregistered partial, missing import, CSP + missing expression, NG0201 form provider |
| Fix an Angular build error | compatibility preserved | ✅ validated | TS2724/NG1010 from a wrong import fixed with `wm-sync-imports.mjs` |
| Modify navigation | routing + params intact | ✅ validated | nav action with `data` params, back navigation, new left-nav entry (BrightBank) |

## Project-source services and Studio 12.x (2026-12-31, ngSkill)

Inputs: `ngSkill-angular-app` (`@wavemaker-ai/app-ng-runtime 12.1.3-rc.354`, Angular 22.2.1) and its project source
`ngSkill` (sibling folder; also tested as a sibling `.zip`, as an explicit `--project`, and missing → exit 3 with the
ask-the-user message). Changes made to a copy; production build; headless Chrome against a mock `/services/hrdb/**`.

| Check | Result |
|---|---|
| Existing scripts on a 12.x (`@wavemaker-ai`) app | inspect 0 errors, `wm-expressions --all --verify` 33/33 identical, sync-imports matches all 7 components, transpile + catalog run; the same scripts still pass on Teller (11.x, 236/236) |
| `wm-services list` | 52 `hrdb` operations from 6 Spring controllers (paths, methods, params, Pageable, entity types), security service reported as config-only; flags `employee.getUsers → UserController_getUser` missing from servicedefs |
| `servicedefs --used --write` | entry in Studio's format; without it the runtime logs `Metadata missing for "getUsers"` and sends nothing, with it `GET /services/hrdb/User/1` is sent and bound |
| `client --service hrdb` | 52 typed methods + 4 entity interfaces; compiles in the production build (first version failed TS2345 on the param helper type – fixed) |
| `bind … --op findEmployees --var employeeList --widget getUserList1` | page `.ts` inject, model variable, `Page.loadEmployeeList()` from `onReady`, list rebound; request `GET /services/hrdb/Employee?size=50&sort=firstname%20asc`, 3 rows rendered (screenshot in the example) |
| Other generated methods called from the page | count (GET + query), create (POST JSON), filter (POST form-urlencoded), patch (PATCH JSON) – correct method, URL, content type and body |
| Idempotency | re-running `bind` / `servicedefs` changes nothing and says so |
| Built `index.html` without `deployUrl` meta | servicedefs requested from `/services/servicedefs`; blank page when it 404s (documented) |

## Documented but not executed

- Imported REST/OpenAPI services and Java services in `wm-services.mjs` (no such service in the reference projects),
  calls against a real WaveMaker backend (XSRF cookie, auth) for the generated HttpClient service.
- Prefab creation/copy, RoleGuard routes, page caching attributes, LiveVariable writes, file upload, WebSocket variables,
  i18n key additions, production build + deployment to a real WaveMaker backend, mobile layouts on devices,
  `npm start` against a live backend (no backend credentials available), runtime-version upgrades.
- Behaviour of other runtime versions: scripts read the app's own installed runtime, and `wm-catalog.mjs` regenerates
  the catalog/selector map – rerun `wm-expressions.mjs --all --verify` on a new version before relying on generation.
