# Page / partial / prefab / app scripts

Business logic lives in plain JavaScript files written in Studio's Script tab, emitted as ES modules:

```js
// src/app/pages/<Page>/<Page>.component.script.js
export const initScript = (Page, App, Utils) => {
    Page.onReady = function() { /* widgets + variables available */ };
    Page.button1Click = function($event, widget) { ... };          // referenced as click.event="button1Click($event, widget)"
    Page.svOrdersonSuccess = function(variable, data, options) { ... }; // referenced by a variable's onSuccess
    function helper() { ... }                                       // private helper – not callable from markup
};
```

- Partials: `initScript = (Partial, App, Utils)`; prefabs: `initScript = (Prefab, App, Utils)`;
  app: `src/app/app.component.script.js` → `initScript = (App, Utils, Injector)` and it ends with
  `App.registerExpressions(expressionData)` – keep that line.
- The file is **JavaScript** (no type checking; `strict: false`). Keep the wrapper; put everything inside it.
- `initScript` runs during component construction: it should only *define* functions/handlers. Touching
  `Page.Widgets`/`Page.Variables` at top level fails – do it in `Page.onReady` or in handlers.
- Anything markup or a variable references by name must be a property of `Page`/`Partial`/`Prefab`/`App`
  (`Page.fn = function…`). Local `function fn(){}` is only callable from the script itself.
- Globals available: `$`/`jQuery`, `_` (lodash), `moment` (set by the runtime), `window`, `document`.
  Avoid adding new globals; prefer `App.<fn>` for shared helpers (BrightBank `App.getCurrentMonth`).
- Do not convert scripts to Angular services/RxJS unless asked: markup, variables and Studio conventions call
  these functions by name.

## The objects

| Object | Members you use |
|---|---|
| `Page` / `Partial` / `Prefab` | `.Widgets.<name>`, `.Variables.<name>`, `.Actions.<name>`, `.pageParams` (URL query for pages; partial params for partials), `.App`, `.onReady`, `.onBeforePageLeave` (return false to block), any handler you define, prefab properties (`Prefab.custid`) and events (`Prefab.onSelectphone(...)`) |
| `App` | `.Variables`, `.Actions`, `.Widgets` (active page view incl. Common partial), `.activePage`, `.activePageName`, `.pageParams`, `.getDependency(name)`, `.notify(evt, ...data)`, `.subscribe(evt, fn)` (returns unsubscribe), `.changeLocale({datavalue:'ar'})`, `.getSelectedLocale()`, `.setTimezone(tz)`, `.notifyApp(message, type, title)`, `.clearPageCache(pageName)`, `.reload()`, app callbacks below |
| `Utils` | WaveMaker core utilities (`isMobile()`, `isIos()`, `getUrlParams()`, `getValidJSON()`, `triggerFn()`, `generateGUId()`, `isDefined()`, `formatDate`-style helpers, …) |

`App.getDependency(name)` – runtime services available by name (verified `injectorMap`):
`DialogService` (`open(name, scope, params)`, `close(name)`, `closeAllDialogs()`), `ToasterService`
(`success|error|info|warn(title, desc)`, `show(type,title,desc,opts)`), `SpinnerService` (`show(msg, id)`, `hide(id)`),
`i18nService`, `Utils`, `CONSTANTS` (e.g. `.VALIDATOR`), `Viewport`, `StatePersistenceService`, `PipeService`,
`FIELD_TYPE`, `FIELD_WIDGET`, `DynamicComponentService`, and `HttpService` (returns `$http`: `$http.get(url)` →
Promise of the body; `.post(url, data)`, `.put`, `.patch`, `.delete(url)`, `.send({url, method, data, headers})` →
Promise of the full response; goes through the app's interceptors/XSRF/`App.onBeforeServiceCall`).

## App-level callbacks (`app.component.script.js`, verified in runtime code)

| Callback | Signature | When |
|---|---|---|
| `App.onAppVariablesReady` | `()` | right after app `startUpdate` variables are invoked (first page) – not after their data arrives |
| `App.onPageReady` | `(activePageName, activePage)` | after every page's `onReady`. The generated comment mentions a third `$activePageEl` argument – this runtime passes only two. |
| `App.onBeforePageLeave` | `(activePageName, activePage, nextState)` | before route change; return `false` to cancel |
| `App.onBeforeServiceCall` | `(requestParams)` | before **every** HttpClient request (runtime `HttpCallInterceptor`: variables, HttpService, security calls); mutate `requestParams.headers.set(...)` and return `requestParams` (BrightBank adds auth/api-key headers) |
| `App.onServiceSuccess` | `(data, xhrObj)` | after every successful HttpClient response; returning a response object replaces it |
| `App.onServiceError` | `(errorMsg, xhrObj)` | after every failed HttpClient request (independent of a variable's own `onError`), and on access-denied; `xhrObj.status`, url, body – central 401 handling |
| `App.onSessionTimeout` | `()` | 401 while a user was logged in |

## Widget access

```js
Page.Widgets.username.datavalue                  // value of any input widget (also .displayValue for selects)
Page.Widgets.username.datavalue = 'x';           // set value
Page.Widgets.panel1.show = false;                // any widget property from the catalog is assignable
Page.Widgets.label1.caption = 'Done';
Page.Widgets.containerDashobaord.content = 'PartialNewUserDashboard';   // swap partial in a container
Page.Widgets.dialog1.open(); Page.Widgets.dialog1.close();
Page.Widgets.form1.dataoutput;  Page.Widgets.form1.formWidgets.email.datavalue;  Page.Widgets.form1.reset();
Page.Widgets.table1.selecteditem;  Page.Widgets.list1.selecteditem;  Page.Widgets.wizard1.next();
Page.Widgets.tabs1.goToTab(2);   /* 1-based */   Page.Widgets.input1.focus();
// per-item widgets inside a list template: use currentItemWidgets from the event, or
Page.Widgets.list1.getWidgets('labelName', index)
```
Setting a property triggers the widget's change handling; bound properties (`x.bind`) are re-evaluated by watchers on the
next digest and can overwrite manual assignments – change the bound data instead.

## Event handler signatures (from 1,100+ handlers in the reference apps)

| Event (markup) | Handler parameters |
|---|---|
| `click`, `dblclick`, `mouseenter`, `mouseleave`, `tap`, `focus`, `blur`, `keypress`… on any widget | `($event, widget)` |
| same events on a widget inside a list item | `($event, widget, item, currentItemWidgets)` |
| `change` (inputs, selects, switches, checkboxes…) | `($event, widget, newVal, oldVal)` |
| `select` (list) | `(widget, $data)` ; `select` (select/search) `($event, widget, selectedValue)` ; calendar `($start, $end, $view, $data)` |
| `rowselect`, `rowclick`, `rowdeselect` (table) | `($event, widget, row)` |
| `beforedatarender` (list/table) | `(widget, $data)` – may modify `$data` |
| `render` (list) | `(widget, $data)` |
| `submit` (form) | `($event, widget, $formData)` ; `beforesubmit` `($event, widget, $data)` ; `success`/`error` `($event, widget, $data)` |
| `next` (wizard step) | `(widget, currentStep, stepIndex)` ; `load` `(widget, stepIndex)` ; wizard `done`/`cancel` `(widget, steps)` |
| `opened`, `close` (dialog) | `($event, widget)` ; confirm dialog `ok`/`cancel` `($event, widget)` |
| `beforenavigate` (nav) | `(widget, $item)` |
| `beforerender` (chart) | `(widget, chartInstance)` |
| prefab custom events | `($event, $data)` |
| page root `destroy`/`attach`/`detach` | `($event, widget)` |

Studio names handlers `<widgetName><Event>` (`button1Click`, `wizard1Cancel`) and variable handlers
`<variableName>on<Event>` (`svOrdersonSuccess`). Follow the same naming for new code.

## Variables from script

```js
Page.Variables.svOrders.invoke();                                  // uses current inputs (dataBinding)
Page.Variables.svOrders.setInput('status', 'OPEN');                // change one input (dot paths ok), then invoke
Page.Variables.svOrders.invoke({ inputFields: { status: 'OPEN' } });   // one-off inputs (replaces all inputs for this call)
Page.Variables.svOrders.invoke({}, function(data) { … }, function(err) { … }).then(...).catch(...);
Page.Variables.crudOrders.listRecords({ filterFields: {...} }) / createRecord({row}) / updateRecord({row}) / deleteRecord({row})
Page.Variables.stvCart.dataSet = [...];                            // model variable: assign → bindings update
Page.Variables.stvCart.getData(); .setData(v); .addItem(item); .removeItem(index); .setValue('key', v); .getValue('key')
App.Actions.goToPage_Orders.invoke({ data: { orderId: 7 } });       // navigation with page params
App.Actions.appNotification.invoke({ message: 'Saved', class: 'Success', position: 'bottom right' });
Page.Actions.timerAction1.invoke(); Page.Actions.timerAction1.cancel();
```
Important timing facts (from the runtime source, see variable-events.md): the `success` callback passed to
`invoke()` runs **before** `onBeforeDatasetReady` and before `variable.dataSet` is updated – use its `data` argument;
`onSuccess` runs after `dataSet` is updated.

## Navigation, notifications, dialogs, spinner

```js
Page.Actions.goToPage_AccountActivity.invoke({ data: { accNumber: row.accountNumber } });  // → #/AccountActivity?accNumber=…
App.Actions.goToPage_Login.navigate();                                // navigate() == invoke()
var DialogService = App.getDependency('DialogService'); DialogService.open('CommonConfirmDialog');
App.Widgets.CommonAlertDialog.open();                                 // Common partial dialogs are global
var Toaster = App.getDependency('ToasterService'); Toaster.success('Saved', 'Order updated');
var Spinner = App.getDependency('SpinnerService'); var id = Spinner.show('Loading…'); … Spinner.hide(id);
```

## Async and error handling

- `invoke()` returns a Promise; reject value is `{error, details}`. Prefer the variable's `onError` for UI feedback
  (defining `onError` suppresses the default `appNotification` toast for that variable; `App.onServiceError` still runs because it is called by the HTTP interceptor).
- Chain dependent calls with `onSuccess` handlers (`onSuccess: "Variables.svB.invoke()"` is valid) or Promises.
- `inFlightBehavior` (`executeLast` default) queues rapid repeated invokes; don't add your own debouncing on top.
- Wrap DOM-dependent code in `Page.onReady` or a widget event; use `setTimeout(fn)` only to wait for the next render.
- Use `async/await` freely inside handlers (`Page.x = async function() { const r = await Page.Variables.v.invoke(); }`).

## App-level code

`app.component.script.js` holds cross-page logic: shared helpers (`App.getCurrentMonth = function…` used in bindings
as `App.getCurrentMonth()`), app variable handlers (`"onSuccess": "loginActiononSuccess(variable, data, options)"` →
`App.loginActiononSuccess`), header injection (`App.onBeforeServiceCall`), global error policy (`App.onServiceError`).
Keep the generated comments and the final `App.registerExpressions(expressionData);`.
