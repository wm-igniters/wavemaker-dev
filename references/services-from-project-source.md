# Services from the WaveMaker project source

## Why the Angular export is incomplete

Studio writes an operation into `src/servicedefs/app-servicedefs.json` **only when a variable uses it**. When you import
an API, create a database service or write a Java service, most of its operations never reach the Angular export:

- ngSkill: the `hrdb` DB service exposes 52 operations; the Angular export's `app-servicedefs.json` is `{ "serviceDefs" : { } }`.
  Even the one operation a variable uses (`UserController_getUser`) is missing, so that variable fails at runtime with
  `Metadata missing for "getUsers"` and sends no request (validated).
- Teller, TurboMobiles, BrightBank: servicedefs hold only the operations their variables call.

The complete service definitions live in the **WaveMaker project source** (the Studio project export):

```text
<project>/                       e.g. ~/Downloads/ngSkill   (Angular export alongside it: ~/Downloads/ngSkill-angular-app)
├── .wmproject.properties        ← marks a project root (displayName, …)
├── services/
│   ├── <db>/                    DataService (database)
│   │   ├── designtime/          service-info.json {id, type:"DataService", packageNames}, <db>_published_dataModel.json,
│   │   │                        <db>_query.json, <db>_procedure.json, db-connection-settings.json …
│   │   └── src/<package>/       <Entity>.java, controller/<Entity>Controller.java, QueryExecutionController.java,
│   │                            ProcedureExecutionController.java, service/…, *.spring.xml   (Studio-managed, generated)
│   ├── <javaService>/           JavaService: src/<package>/<Service>.java (+ generated controller once built in Studio)
│   ├── <importedApi>/           RestService / OpenAPIService: designtime/*.json (OpenAPI/Swagger document)
│   └── securityService/         security configuration only (roles, intercept-urls, …) – no operations
└── src/main/webapp/             Studio page sources (pages/<p>/<p>.html|.js|.variables.json) – not used by the Angular app
```

Every operation becomes `<deployed app>/services/<relativePath>`. For the Spring controllers the relative path is the
class `@RequestMapping` + the method mapping, e.g. `UserController` `@RequestMapping("/hrdb/User")` +
`@GetMapping("/{userId:.+}")` → `GET services/hrdb/User/{userId}`.

## Workflow

**1. Find the project source** (only when the task needs a service or an operation that isn't in servicedefs):

```bash
node <skill>/scripts/wm-services.mjs --app <angularApp> locate
```
It looks next to the app: for `<parent>/<name>-angular-app` it tries `<parent>/<name>/` and `<parent>/<name>.zip`, then
any single sibling folder with `.wmproject.properties`. Zips are extracted to a temp cache (`$TMPDIR/wm-project-source/`),
never into the user's folders. Exit code **3** = not found → **ask the user** for the path to the project source folder or
zip, then pass it on every command with `--project <path>`. Never guess between several candidate projects (the script
refuses when more than one sibling project exists). Read-only: nothing is written to the project source.

**2. See what exists and what is missing:**

```bash
node <skill>/scripts/wm-services.mjs --app . list [--service hrdb] [--missing] [--json]
```
`✓` = already in servicedefs, `·` = only in the project source, `← page.variable` = used by a variable. The end of the
report lists variables whose operation is missing from servicedefs (and whether the project source has it).

**3a. Fix variables that point at missing operations** (WaveMaker-native, no code change):

```bash
node <skill>/scripts/wm-services.mjs --app . servicedefs --used --write      # or --ops a,b / --service hrdb / --all
```
Merges entries into `src/servicedefs/app-servicedefs.json` (existing ids are kept unless `--force`; Studio's JSON style).
Restart `ng serve` / rebuild – servicedefs are static assets.

**3b. Use services from code with Angular HttpClient and bind the results to widgets** (the default when the user asks for
"HttpClient", for operations no variable uses yet, or for logic a variable can't express):

```bash
node <skill>/scripts/wm-services.mjs --app . client --service hrdb --write   # [--ops a,b] [--force]
node <skill>/scripts/wm-services.mjs --app . bind --component employee --service hrdb \
     --op findEmployees --var employeeList --args '[{"size":50,"sort":"firstname asc"}]' \
     --widget getUserList1 --write                                           # dry run without --write
node <skill>/scripts/wm-expressions.mjs --app . --component employee --write # new bindings → expressions.ts
node <skill>/scripts/wm-inspect.mjs --app .                                  # then build
```

What they produce:

| File | Change |
|---|---|
| `src/app/extensions/services/hrdb.service.ts` (new) | `@Injectable({providedIn:'root'}) class HrdbService` – one typed method per operation (Promise API), interfaces for the entities (from the entity getters, as Jackson serialises them), `WmPage<T>`, `WmPageRequest`. Uses `inject(HttpClient)` → requests go through the app's `HttpCallInterceptor` (XSRF header, `App.onBeforeServiceCall`, `onServiceSuccess/Error`). Base URL `./services` = same origin, proxied by `proxy.conf.js` under `ng serve`. |
| `<page>.component.ts` | `inject` added to the `@angular/core` import, `import { HrdbService } …`, field `readonly hrdbService = inject(HrdbService);` – the page instance is the script's `Page`, so scripts use `Page.hrdbService`. |
| `<page>.component.variables.ts` | model variable (`wm.Variable`, `isList` from the return type, `type` = entity class) to hold the result. |
| `<page>.component.script.js` | `Page.load<Var>(...args)` calls the client, `setData()` on the model variable (`content` of a Page response), shows `appNotification` on error; called from `Page.onReady` unless the operation needs arguments and `--args` wasn't given (`--no-autoload` to skip). |
| `<page>.component.html` (with `--widget`) | `dataset.bind="Variables.<var>.dataSet"` (or `--prop <p>`), and `datasource.bind="Variables.<var>"` when the widget had one. |

The scripts never remove anything and are idempotent (re-running reports "already …"). Partials work the same
(`--component <partial>`; the script context is then `Partial`).

### Client method shapes

```ts
getEmployee(empId: number): Promise<Employee>                                   // path params first
editEmployee(empId: number, body: Employee): Promise<Employee>                  // then the body
patchEmployee(empId: number, body: Partial<Employee>): Promise<Employee>        // @MapTo patch bodies are Partial
findEmployees(query: { q?: string } & WmPageRequest = {}): Promise<WmPage<Employee>>  // query params as one object
filterEmployees(query)            // POST x-www-form-urlencoded: query sent as form body (consumes honoured)
exportEmployees(exportType, query): Promise<Blob>                               // octet-stream → responseType 'blob'
countEmployees(query): Promise<number>
```
Duplicate method names across controllers get the controller prefix (`departmentFindAssociatedEmployees`).
Headers become a `headers` object, `MultipartFile`/`@RequestPart` a `form` object sent as `FormData`.
Page numbers are **1-based** in WaveMaker requests (the runtime itself sends `page=1` first). `q` uses WaveMaker's
query syntax (`role = 'user'`, `firstname like 'A%'`).

### Using the client yourself

```js
// page script – any handler
Page.saveEmployee = async function() {
    const saved = await Page.hrdbService.createEmployee(Page.Widgets.employeeForm.dataoutput);
    await Page.loadEmployeeList();                       // refresh the bound list
    App.Actions.appNotification.invoke({ message: 'Saved ' + saved.firstname, class: 'Success' });
};
```
```ts
// custom Angular component (src/app/extensions/components) – inject directly
private readonly hrdb = inject(HrdbService);
employees = signal<Employee[]>([]);
async ngOnInit() { this.employees.set((await this.hrdb.findEmployees({ size: 10 })).content); }
```
Other pages: run `bind --component <page> --service <s>` without `--op` to just inject the client.

## Which route when

| Need | Route |
|---|---|
| A variable exists but its operation is missing (`Metadata missing`, `wm-inspect` WARN) | 3a `servicedefs --used` |
| Widgets should keep Studio-style data binding (live list/table/form, pagination, CRUD variable events) | 3a + a ServiceVariable/CrudVariable copied from an existing one of the same service (`crudOperationId` = `<service>.<Controller>`, `operationType` create/update/delete/list is set for entity controllers) |
| User asks for HttpClient / typed service code, several calls combined, custom component | 3b `client` + `bind` |
| Operation not in the project source either | backend work (Studio); see studio-only-capabilities.md |

## Generated servicedef entry (shape mirrors the Studio exports)

```json
"UserController_getUser" : {
  "id" : "UserController_getUser", "crudOperationId" : "hrdb.UserController", "service" : "hrdb",
  "controller" : "UserController", "operationType" : null, "type" : "com.wavemaker.ngskill.hrdb.User",
  "wmServiceOperationInfo" : {
    "name" : "UserController_getUser", "methodType" : "get", "httpMethod" : "get",
    "relativePath" : "/hrdb/User/{userId}", "directPath" : null,
    "parameters" : [ { "name" : "userId", "parameterType" : "path", "required" : true, "type" : "java.lang.Integer", "readOnly" : false, "contentType" : null } ],
    "definitions" : { }, "produces" : null, "consumes" : null,
    "proxySettings" : { "web" : true, "mobile" : true, "withCredentials" : false }, "securityDefinitions" : [ ]
  }
}
```
- **operationId**: an id a variable already uses always wins. Otherwise Spring-controller services (DB, Java) use
  `<Controller>_<method>` (ngSkill hrdb, BrightBank Java services); `<service>_` is prefixed only when two services
  have the same controller+method. OpenAPI-document services use `<service>_<operationId>`.
- Parameters: `@PathVariable` → path, `@RequestParam` → query, `@RequestBody` → body named after the class
  (`@MapTo(X.class)` → `X`), `@RequestHeader` → header, `MultipartFile`/`@RequestPart` → formData, `Pageable` →
  `page`/`size`/`sort` query (as in Teller's exports). `HttpServletRequest` & co. are skipped.
- `proxySettings.mobile` decides proxying in the 11.x and 12.x runtimes → both `true`: the call goes to
  `./services<relativePath>` on the same backend. `@WMAccessVisibility(UNAVAILABLE)` methods are skipped.

## Where the app loads servicedefs from (12.x and 11.x runtime source)

`MetadataService.load()`: `isPreview || serviceDefSources === "DYNAMIC"` → `./services/servicedefs` (the **backend**
generates them – a deployed WaveMaker backend knows every operation); otherwise `<cdnUrl>servicedefs/app-servicedefs.json`
(the static file you edit). `isPreview` is true when index.html has **no** `<meta name="deployUrl">`:
- `npm start` (`ng serve`): `build-scripts/index-html-transform-ng-serve.ts` injects `deployUrl` → static file.
- plain `ng build` output: none of the four exports' `src/index.html` has `deployUrl` (only `cdnUrl`), so the built
  `index.html` loads servicedefs from the backend; with `/services/servicedefs` unreachable the page stays **blank**
  (validated on ngSkill). To serve a build with the static file locally, add
  `<meta name="deployUrl" content="./ng-bundle/<hash>/">` to `dist/index.html` (what `ng serve` does; used in validation).
So the static file matters for local development (`npm start`) and any hosting that sets `deployUrl`; the HttpClient
route works in both modes because it does not use servicedefs.

## Limits (say them when relevant)

- The parser reads Studio-generated Spring code (annotations, generics, string literals); hand-written controllers with
  unusual constructs may be skipped – `list` prints a note for anything it leaves out, never a guess.
- Java services without a generated `@RestController` in `src/`: paths cannot be derived → build once in Studio or take
  them from the deployed app's API docs.
- Imported REST/OpenAPI services: operations are read from the OpenAPI/Swagger JSON in `designtime/` (x-WM-* fields used
  when present). No such service exists in the reference projects – **unvalidated**: check one generated call against the
  backend before relying on it.
- The backend must actually be deployed with these services; the Angular app can only call what the WaveMaker backend
  serves. Saved queries/procedures appear only after they exist in `QueryExecutionController`/`ProcedureExecutionController`.
