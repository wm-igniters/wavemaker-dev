# Services and API integration

## The pieces

```text
widget ──bind──> Variable (ServiceVariable / CrudVariable / LiveVariable)
                    │ operationId / crudOperationId
                    ▼
        src/servicedefs/app-servicedefs.json  (or <Prefab>-prefab-servicedefs.json)
                    │ wmServiceOperationInfo: relativePath, directPath, httpMethod, parameters, proxySettings
                    ▼
        runtime HttpService (Angular HttpClient + HttpCallInterceptor: apiUrl prefix, XSRF, App.onBeforeServiceCall …)
                    ▼
   proxied:  <apiUrl>services/<relativePath>        → WaveMaker backend (Studio-built Java app: DB, Java services, REST proxy, security)
   prefab:   <apiUrl>prefabs/<Prefab>/<relativePath>
   direct:   <directPath>                           → any host (browser call, CORS applies)
```

The backend is **not** in this repository. Everything under `/services/**` (DB CRUD controllers, Java services,
imported REST/OpenAPI proxies, `/services/security/info`, `/j_spring_security_check`) is served by the WaveMaker
runtime WAR that Studio built and deployed. Without it, a security-enabled app does not even bootstrap (validated:
`Error bootstrapping app` when `/services/security/info` returns 404).

## Service types (`serviceType` on the variable)

| Type | What it calls | In references |
|---|---|---|
| `OpenAPIService` | Imported OpenAPI / WaveMaker DB APIs (CRUD controllers `<db>_<Entity>Controller_*`, custom controllers) | all three |
| `JavaService` | Java service classes in the backend (`<Service>Controller_<method>`) | BrightBank |
| `RestService` | REST endpoints imported in Studio, proxied by the backend (`<Name>_invoke`) | BrightBank, TurboMobiles |
| `SecurityServiceType` | `/services/security/info` (`getSecurityInfo`) | BrightBank |
| (`DataService`, `SOAP`, `WebSocket` – supported by the runtime, not used) | | |

## servicedefs entry anatomy

```json
"FlankerAPI_AddOnCategoryController_patchAddOnCategory" : {
  "id" : "FlankerAPI_AddOnCategoryController_patchAddOnCategory",          // = variable.operationId
  "crudOperationId" : "FlankerAPI.AddOnCategoryController",              // CRUD variables match on this
  "service" : "FlankerAPI", "controller" : "AddOnCategoryController", "operationType" : null,
  "type" : "com.wavemaker.turbomobiles.FlankerAPI.AddOnCategory",
  "wmServiceOperationInfo" : {
    "name" : "...", "methodType" : "patch", "httpMethod" : "patch",
    "relativePath" : "/FlankerAPI/flanker_db/AddOnCategory/{id}",           // used when proxied → services/FlankerAPI/...
    "directPath" : null,                                                   // used when not proxied
    "parameters" : [ { "name":"id", "parameterType":"path", "required":true, "type":"java.lang.Integer" },
                     { "name":"AddOnCategory", "parameterType":"body", "required":true, "type":"com.wavemaker...AddOnCategory" } ],
    "definitions" : { "<type>": [ {"name":"name","type":"java.lang.String"}, … ] },
    "produces" : null, "consumes" : null,
    "proxySettings" : { "web" : true, "mobile" : true, "withCredentials" : false },
    "securityDefinitions" : [ ]
  }
}
```
- `parameterType`: `path` (fills `{id}`), `query`, `header`, `body` (JSON body; the variable input named after it holds the object), `formData`.
- Proxy decision: in these runtimes (11.16.2, 12.1.3) the code reads **`proxySettings.mobile`** to decide even for web apps
  (`isProxyCall` returns `proxySettings.mobile` – the `web` branch is unreachable). Keep `web` and `mobile` equal.
  `true` → `services/<relativePath>` through the backend; `false` → browser calls `directPath` directly
  (Teller's 68 `teller_db` operations call `https://dev-tellerservices.onwavemaker.com/services/...` this way – validated).
- Pageable responses: when the JSON has exactly the Spring Page keys (`content, first, last, number, numberOfElements,
  size, sort, totalElements, totalPages` (+ optional `empty`)), the runtime stores `content` as `dataSet` and the rest as
  `pagination`. Any other wrapper (e.g. missing `sort`) is stored as-is → bind `dataSet.content` (validated).
- Where servicedefs are loaded from: `<cdnUrl>servicedefs/app-servicedefs.json` (copied from `src/servicedefs` by
  angular.json) when index.html has `<meta name="deployUrl">` (injected by `ng serve`) and `serviceDefSources` is
  `"STATIC"`; otherwise (`"DYNAMIC"`, or a plain `ng build` index.html without `deployUrl`) from the backend
  `./services/servicedefs`. Details: services-from-project-source.md.
- **Studio exports only the operations some variable uses.** Every other operation of a service is defined only in the
  WaveMaker project source (`<project>/services/<service>/`) – see services-from-project-source.md and `wm-services.mjs`.

## Integrating an API – pick the right route

| Situation | Approach |
|---|---|
| Operation exists in the WaveMaker project source but not in servicedefs (imported API / DB / Java service, no variable used it in Studio) | `wm-services.mjs`: `servicedefs --used\|--ops … --write` for variables, or `client` + `bind` for an Angular HttpClient service bound to widgets (services-from-project-source.md). If the project source isn't next to the app, ask the user for its path. |
| Endpoint already in servicedefs (any DB entity, existing controller) | New variable copying an existing variable of the same kind; only change name, inputs, events. **No backend change.** (AccountActivity scenario reused `teller_db.TransactionHistoryController`.) |
| New endpoint on the **existing WaveMaker backend** (e.g. a new DB query/Java method was deployed) | Add its operation to `app-servicedefs.json` (copy a sibling entry of the same service/controller, adjust id, name, relativePath, httpMethod, parameters, type), then add a variable with that `operationId`. Get the real path/params from the backend's OpenAPI/Swagger (`/services/<service>/v3/api-docs` style endpoints if exposed) or from Studio export. |
| Third-party REST API with CORS enabled | Either a servicedef entry with `directPath` + `proxySettings {web:false, mobile:false}` and a `RestService`/`OpenAPIService` variable, or call it from script with `App.getDependency('HttpService')` and store results in a model variable. |
| Third-party API without CORS / needs secrets | Needs a server-side proxy (WaveMaker backend REST import = Studio, or your own gateway). Do not put secrets in the Angular app. Locally you can proxy with `proxy.conf.js`. |
| One-off call not worth a variable | `const http = App.getDependency('HttpService'); const body = await http.get('services/myService/path');` (`get(url, options)` resolves to the body; `post(url, data)`, `put`, `patch`, `delete(url)`, `send({url, method, data, headers})` resolve to the full response). Relative `services/...` URLs get the `apiUrl` prefix, XSRF header and `App.onBeforeServiceCall`. Then `Page.Variables.stvResult.dataSet = body`. |

Script example (API signatures verified in `@wm/http` source; not exercised in the validation run):
```js
Page.loadRates = async function() {
    try {
        const http = App.getDependency('HttpService');
        const res = await http.send({ url: 'https://api.example.com/rates', method: 'GET' });
        Page.Variables.stvRates.dataSet = res.body.rates;
    } catch (e) {
        App.Actions.appNotification.invoke({ message: 'Rates unavailable', class: 'Error' });
    }
};
```

## Headers, auth and errors

- XSRF: cookie `wm_xsrf_token` → header `X-WM-XSRF-TOKEN` (app.config.ts). Keep it when proxying.
- Custom headers for all calls: `App.onBeforeServiceCall = function(req) { if (req.url.includes('/wvrCards/')) req.headers.set('api-key', …); return req; }` (BrightBank).
- Login: `wm.LoginAction` posts `j_username`/`j_password` to `j_spring_security_check`; logout `wm.LogoutAction`.
  `loggedInUser` model variable is filled from security info. Roles: `securityService` user roles.
- 401 → `App.onSessionTimeout` + login dialog/page; any error → variable `onError` or default `appNotification`,
  and always `App.onServiceError(errorMsg, xhrObj)`.

## Local development against a backend

`npm start` = `ng serve` with `proxy.conf.js`. Set the target to the deployed WaveMaker app URL:

```js
module.exports = {
  "/services": { target: "https://<your-deployed-app-url>/", secure: true, changeOrigin: true },
  "/j_spring_security_check": { target: "https://<your-deployed-app-url>/", secure: true, changeOrigin: true,
                                cookiePathRewrite: "/", cookieDomainRewrite: "localhost" }
};
```
Add `"/prefabs"` when prefabs call services (TurboMobiles rewrites `/prefabs/<P>/<Api>/…` to `/services/…`).
`services/application/wmProperties.js` (index.html) is also served by the backend – a 404 locally is harmless.

## What the Angular app cannot do by itself (Studio/backend-only)

Creating DB tables/entities, Java services, server-side REST proxies, OpenAPI imports that generate controllers,
security providers/roles/intercept URLs, scheduled jobs. The UI can call such things once they exist on the backend,
and you can describe them in servicedefs by hand – but the server code must be built and deployed outside this repo.
See studio-only-capabilities.md.
