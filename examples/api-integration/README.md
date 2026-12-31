# API integration examples

## A. Reuse an operation that already exists (validated – Teller AccountActivity)
`src/servicedefs/app-servicedefs.json` already contains the `teller_db.TransactionHistoryController` operations, so a
page-level CRUD variable is enough (see `../page-creation/teller-AccountActivity/pages/AccountActivity/AccountActivity.component.variables.ts`).
The runtime issued `GET https://dev-tellerservices.onwavemaker.com/services/teller_db/TransactionHistory?page=1&size=100`
(maxResults → size) because Teller's servicedefs use `directPath` with `proxySettings.mobile:false`.

## B. Describe a backend operation that exists but is not in servicedefs
**Preferred:** take it from the WaveMaker project source – `wm-services.mjs servicedefs --ops <op> --write` (or `--used`)
writes the entry with the real path and parameters (validated, `project-source-ngskill/`). By hand, only when the
project source is unavailable and the user confirmed the path:
1. Copy a sibling entry of the same service in `app-servicedefs.json` (file `servicedef-entry.example.json`).
2. Change `id`/`name`, `relativePath`, `httpMethod`/`methodType`, `parameters`, `type`.
3. Add a variable whose `operationId` equals the new `id` (`service-variable.example.ts`).
4. `node scripts/wm-inspect.mjs --app .` → no "operationId not found" warning; `wm-expressions.mjs --write`.

## C. Call from script without a variable (`http-service.example.js`)
Uses `App.getDependency('HttpService')`; relative `services/...` URLs get the API prefix, XSRF header and
`App.onBeforeServiceCall`.

## D. Services from the project source with Angular HttpClient, bound to widgets (validated – `project-source-ngskill/`)
`wm-services.mjs locate → list → client --service <s> → bind --component <page> --op <m> --var <v> --widget <w>`:
typed `src/app/extensions/services/<s>.service.ts`, injected as `Page.<s>Service`, results in a model variable the widgets
bind to. See `../../references/services-from-project-source.md`.
