# Variables, actions and data binding

Variables are WaveMaker's data layer: declarative objects that hold data (`dataSet`), know how to fetch/save it
(service, CRUD, DB), and are bound to widgets. Actions are variables that *do* something (navigate, notify, log in,
time). They are declared as JSON in `*.component.variables.ts` and instantiated by the runtime
`VariablesService` (`@wm/variables` + `@wavemaker/variables`).

## Where they live and who can see them

| File | `owner` | Visible as | Notes |
|---|---|---|---|
| `src/app/app.component.variables.ts` (quoted-key JSON, `export const variables = {...};`) | `"App"` | `App.Variables.x` / `App.Actions.x`; in pages and partials also `Variables.x` (prototype chain) | created at bootstrap; `startUpdate` ones fire when the first page is ready |
| `pages/P/P.component.variables.ts` (unquoted keys) | `"Page"` | `Page.Variables.x`, `Variables.x` in P's bindings | created with the page, destroyed with it (unless cached) |
| `partials/X/...variables.ts` | `"Page"` | `Partial.Variables.x` | partial-scoped |
| `prefabs/X/...variables.ts` | `"Page"` | `Prefab.Variables.x` | isolated – no App variables |

`getVariables()` deep-clones the definitions each time a component is created – never mutate the exported object.
Name collisions: a page variable shadows an app variable of the same name.

## Categories in the reference apps (171 model, 138 service, 38 navigation, 13 CRUD, 10 notification, 5 login, 3 timer, 3 logout, 1 live)

| `category` | Class | Purpose | Key fields |
|---|---|---|---|
| `wm.Variable` | ModelVariable | Static/in-memory data ("stv…") | `dataSet` (object or array), `isList`, `type` ("entry", "string", entity type), `twoWayBinding` |
| `wm.ServiceVariable` | ServiceVariable | Calls one API operation | `service`, `operation`, `operationId`, `serviceType` (`OpenAPIService` / `JavaService` / `RestService` / `SecurityServiceType`), `operationType`, `controller`, `dataBinding` (inputs), `isList`, `maxResults`, `startUpdate`, `autoUpdate`, `inFlightBehavior`, `on*` events |
| `wm.CrudVariable` | CrudVariable | Database CRUD over an OpenAPI DB service | `service`, `operation` (entity), `crudOperationId` (`<db>.<Entity>Controller`), `operationType` (`list`/…), `dataBinding: {}` |
| `wm.LiveVariable` | LiveVariable | Legacy DB variable (Studio "Live") | `liveSource`, `type` (entity), `operation` (`read`), `propertiesMap.columns`, `orderBy`, `matchMode` |
| `wm.NavigationAction` | NavigationAction | Go to page/view/tab/accordion/previous | `operation` (`gotoPage`, `goToPreviousPage`, `gotoView`, `gotoTab`, `gotoAccordion`), `pageName`, `dataSet` (page params), `pageTransitions` |
| `wm.NotificationAction` | NotificationAction | Toast or alert/confirm dialog | `operation` (`toast`, `alert`, `confirm`), `dataBinding` (`class`, `toasterPosition`, `text`, `title`, `duration`…) |
| `wm.LoginAction` / `wm.LogoutAction` | Login/LogoutAction | Spring security login/logout | `useDefaultSuccessHandler`, `redirectTo` (logout) |
| `wm.TimerAction` | TimerAction | setTimeout/setInterval | `delay` (ms), `repeating`, `startUpdate`, `onTimerFire` |
| (also supported by the runtime) `wm.WebSocketVariable`, device variables (mobile only) | | | not used in web references |

Studio naming conventions you should follow: `sv…` service variables, `stv…` static/model variables, `goToPage_<Page>`
navigation actions (App level), `appNotification` (the default error toaster – keep it), `loginAction`, `logoutAction`,
`loggedInUser` (model variable filled by security), `supportedLocale`.

## Definition templates

Page-level service variable (OpenAPI/DB service, POST body bound to a form):
```ts
svGetAccountDetail: {
    _id: "wm-svGetAccountDetail-wm.ServiceVariable-1728647700479",   // any unique id: "wm-<name>-<category>-<timestamp>"
    name: "svGetAccountDetail", owner: "Page", category: "wm.ServiceVariable",
    dataBinding: [
        { target: "CustomerSearchDTO", value: "bind:Widgets.customerSearchForm.dataoutput", type: "com.teller...CustomerSearchDTO", isList: false },
        { target: "CustomerSearchDTO.branchId", value: "bind:Widgets.customerSearchForm.formWidgets.CustomerSearchDTO_branchId.datavalue", type: "java.lang.Integer" },
        { target: "channel", value: "SMS" }                         // literal input
    ],
    type: "com.teller.customerAccountDetails.CustomerAccountDTO",
    service: "customerAccountDetails",
    operation: "customerAccountDetails_CustomerAccountController_getDetails",
    operationId: "customerAccountDetails_CustomerAccountController_getDetails",   // MUST exist in servicedefs
    operationType: "create", serviceType: "OpenAPIService", controller: "CustomerAccount",
    dataSet: [], isList: true, maxResults: 20,
    onSuccess: "svGetAccountDetailonSuccess(variable, data, options)",
    startUpdate: true, autoUpdate: false, inFlightBehavior: "executeLast",
    transformationRequired: false, saveInPhonegap: false
}
```
CRUD list variable (validated in the AccountActivity scenario):
```ts
svActivity: { _id: "wm-svActivity-wm.CrudVariable-1765270000002", name: "svActivity", owner: "Page", category: "wm.CrudVariable",
    type: "com.teller.teller_db.TransactionHistory", service: "teller_db", operation: "TransactionHistory", operationId: "TransactionHistory",
    crudOperationId: "teller_db.TransactionHistoryController", operationType: "list", serviceType: "OpenAPIService",
    dataSet: [], isList: true, maxResults: 100, startUpdate: true, autoUpdate: false, inFlightBehavior: "executeLast",
    onBeforeDatasetReady: "svActivityonBeforeDatasetReady(variable, data, options)",
    onSuccess: "svActivityonSuccess(variable, data, options)", onError: "svActivityonError(variable, data, options)",
    transformationRequired: false, saveInPhonegap: false, controller: "TransactionHistory", dataBinding: {} }
```
Model variable:
```ts
stvActivity: { _id: "wm-stvActivity-wm.Variable-1765270000001", name: "stvActivity", owner: "Page", category: "wm.Variable",
    dataBinding: [], dataSet: [], type: "entry", isList: true, twoWayBinding: false, saveInPhonegap: false }
```
App-level navigation action with params (`app.component.variables.ts`, quoted JSON):
```json
"goToPage_customerDetails" : { "_id" : "wm-goToPage_customerDetails-wm.NavigationAction-1728892551806",
  "name" : "goToPage_customerDetails", "owner" : "App", "category" : "wm.NavigationAction",
  "dataBinding" : [ { "target" : "pageName", "value" : "customerDetails", "type" : "string" } ],
  "operation" : "gotoPage", "pageName" : "customerDetails",
  "dataSet" : [ { "type" : "integer", "target" : "accNumber", "value" : "bind:Widgets.stvAccountDetailsTable1.selecteditem.accountNumber" } ],
  "pageTransitions" : "none" }
```
Notification (the default error handler every app has):
```json
"appNotification" : { "_id" : "wm-appErrorHandler-wm.NotificationAction-1454664620943", "name" : "appNotification", "owner" : "App",
  "category" : "wm.NotificationAction", "operation" : "toast",
  "dataBinding" : [ { "target" : "class", "value" : "Error", "type" : "list" }, { "target" : "toasterPosition", "value" : "bottom right", "type" : "list" } ] }
```
Timer: `{ name: "timerAction1", owner: "Page", category: "wm.TimerAction", startUpdate: false, repeating: false, delay: 3000, onTimerFire: "timerAction1onTimerFire(variable, data, options)" }`.

## Inputs and binding (`dataBinding`)

- In the definition, `dataBinding` is an **array** of `{target, value, type}` (service/model/actions) or an object
  (`{}` for CRUD). At runtime it becomes an object keyed by target; `setInput` writes into it.
- `value: "bind:<expr>"` is a live binding evaluated in the owning context (page/partial/prefab/App) – e.g.
  `bind:Widgets.form1.dataoutput`, `bind:pageParams.custID`, `bind:Variables.other.dataSet.id`. Other values are literals.
  Every `bind:` expression needs a precompiled entry (run `wm-expressions.mjs --write`; Studio sometimes skipped a few).
- Dotted targets (`CustomerSearchDTO.branchId`) set nested request-body fields.
- `autoUpdate: true` re-invokes the variable whenever a bound input changes (via a watch on each `bind:` input; no debounce in this runtime); `startUpdate: true` invokes
  it when the owner initialises. Both together = "fetch on load and whenever the filter changes".
- `inFlightBehavior`: `executeLast` (default – queue, run the latest), `executeAll`, `dontExecute` (ignore while busy).
- Request inputs are validated against the servicedef parameters (`required` params missing → error toast, no call).

## Binding widgets to variables

| Widget | Bind |
|---|---|
| list / table / select / radioset / checkboxset / chart / carousel | `dataset.bind="Variables.x.dataSet"` (+ generated `datasource.bind="Variables.x"`); for paged Spring responses the runtime already unwraps `content`; for custom wrappers bind `Variables.x.dataSet.content` (TurboMobiles does) |
| select display/value | `datafield="id"`, `displayfield="name"` or `displayexpression.bind="$[first] + ' ' + $[last]"` |
| form | `dataset.bind` (initial record), `datasource.bind` (variable to submit to) |
| label/text | `caption.bind="Variables.x.dataSet.name"`, `datavalue.bind=...` |
| any prop | `show.bind`, `disabled.bind`, `class` via `conditionalclass.bind="{'active': item.selected}"` |

Writing back: widgets never write into variables by themselves (except two-way bound model variables). Set inputs
with `setInput` / `dataBinding` binds or assign `Page.Variables.stv.dataSet = …` in handlers.

## Invoking (see javascript-and-typescript.md for the full API)

`invoke(options?, success?, error?) → Promise` on Service/CRUD/Live variables; `listRecords/createRecord/updateRecord/deleteRecord`
on CRUD & Live; `setInput(key|object, value)`; `cancel()`; model variables use `dataSet`/`setData`/`addItem`/`removeItem`/`setValue`;
actions use `invoke(options)` (`navigate()` alias, `notify()` for notifications), timers `invoke()`/`cancel()`.

Markup can call them directly: `click.event="Variables.svOrders.invoke()"`, `click.event="Actions.goToPage_X.invoke()"`.

## Relationship with service definitions

`operationId` → `src/servicedefs/app-servicedefs.json` (`<Prefab>-prefab-servicedefs.json` for prefab variables)
→ `wmServiceOperationInfo` {`relativePath`, `httpMethod`, `parameters[]` (`name`, `parameterType`: query/path/body/header/formData,
`required`), `consumes`, `produces`, `directPath`, `proxySettings`}. A variable whose `operationId` is missing logs
`Metadata missing for "<name>"` and never calls the server. See services-and-api-integration.md.

## Safe changes

- Adding a variable: copy the closest existing definition of the same category, change `_id`, `name`, inputs, events;
  run `wm-expressions.mjs --write` and `wm-inspect.mjs`.
- Renaming/deleting: search `Variables.<name>`, `Actions.<name>`, `bind:Variables.<name>` across markup, scripts and
  **other** variables (app variables are referenced from many pages). `wm-inspect.mjs` warns on dangling references.
- Don't change `type`, `operationId`, `crudOperationId`, `service`, `controller` unless pointing to another real
  servicedef operation.
