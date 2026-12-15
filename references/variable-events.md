# Variable event lifecycle (verified in @wavemaker/variables 11.16.2-rc.271 source)

## Declaring a handler

In the variable definition the event is a **string expression** evaluated in the owner context with fixed local names:

```ts
onBeforeUpdate:       "svOrdersonBeforeUpdate(variable, inputData, options)",   // Live read variables: (variable, dataFilter, options)
onResult:             "svOrdersonResult(variable, data, options)",
onBeforeDatasetReady: "svOrdersonBeforeDatasetReady(variable, data, options)",
onSuccess:            "svOrdersonSuccess(variable, data, options)",
onError:              "svOrdersonError(variable, data, options)",
onCanUpdate:          "svOrdersonCanUpdate(variable, data, options)",
```
and the function on the owner: `Page.svOrdersonSuccess = function(variable, data, options) { … }`
(App variables → `App.x`, prefab → `Prefab.x`). The expression may also call another variable directly:
`onSuccess: "Variables.consumerRootUserMobileVerify.invoke()"` (BrightBank) – handy for chains.
After adding/changing an event string run `wm-expressions.mjs --write` (each string is a precompiled expression).

## Order of execution – ServiceVariable / CrudVariable `invoke()`

```text
invoke(options, successCb, errorCb)
 1. queue (inFlightBehavior)
 2. onBeforeUpdate(variable, inputData, options)     return false → call cancelled (errorCb fires)
                                                     return an object → used as the request inputs
                                                     or mutate inputData in place (TurboMobiles sets dates / ids)
 3. request built from servicedefs; App.onBeforeServiceCall(requestParams)  (HTTP interceptor)
 4. HTTP …  App.onServiceSuccess / App.onServiceError (interceptor, for every request)
 ── success ──────────────────────────────────────────────
 5. onResult(variable, response, options)             raw parsed response (also fires on error, see below)
 6. successCb(response, pagination)                   ← the callback passed to invoke(): BEFORE dataSet is updated
 7. onBeforeDatasetReady(variable, data, options)     data = response.content for Spring Page responses, else the response;
                                                       primitive responses are wrapped as {value: x};
                                                       return a value → it becomes the dataSet
 8. variable.dataSet = data; pagination updated; bound widgets refresh
 9. (setTimeout) onSuccess(variable, dataSet, options) dataSet is final here
10. onCanUpdate(variable, dataSet, options)           queue released – next queued invoke may run
 ── error ────────────────────────────────────────────────
 5'. onError(variable, errorMessage, options)          if NOT defined → App.Actions.appNotification shows the message
 6'. errorCb(errorMessage)
 7'. onCanUpdate(variable, errorMessage, options)
```
`options` (advancedOptions) carries `xhrObj` and, on success, `pagination` and `rawData`.

LiveVariable (`wm.LiveVariable`): `onBeforeUpdate(variable, dataFilter, options)` for reads → request →
`onResult` → `onBeforeDatasetReady` → set dataSet → `onSuccess` → `onCanUpdate`; errors: `onResult` → `onError` → `onCanUpdate`.

NotificationAction: `onOk`, `onCancel`, `onClose` (dialogs), `onClick`, `onHide` (toasts). TimerAction: `onTimerFire`.
Navigation/Login/Logout actions: `onSuccess`/`onError` (login), `useDefaultSuccessHandler` decides whether the built-in
redirect still happens.

## Where the official docs differ from this runtime

| Topic | docs.wavemaker.ai (Variable Events page) | Runtime 11.16.2 code | Use |
|---|---|---|---|
| `onCanUpdate` timing | "runs right before the service call; return false prevents execution" | fires **after** the call completes (success or error) when the queue is released; its return value is ignored | Do not use `onCanUpdate` as a guard. Use `onBeforeUpdate` returning `false`. |
| CRUD before-event names | `onBeforeListRecords`, `onBeforeUpdateRecord`, `onBeforeInsertRecord`, `onBeforeDeleteRecord` | CRUD variables call `onBeforeUpdate` for every operation | Put `onBeforeUpdate` in the definition. |
| `onResult` vs `onBeforeDatasetReady` | order not stated | `onResult` first | — |
| `App.onPageReady` | `(activePageName, activePageScope, $activePageEl)` | called with `(pageName, page)` only | don't rely on the 3rd argument |

When docs and code disagree, the generated app runs the code: follow the table and say so when explaining.

## Common patterns (from the reference apps)

```js
// transform before widgets see the data (TurboMobiles: group plan features)
Prefab.wsPricePlansListonBeforeDatasetReady = function(variable, data) {
    data.forEach(item => { item.features = groupBy(item.phonePricePlanFeatureses); });
    return data;
};
// enrich request just before sending (TurboMobiles)
Prefab.svCreateOrderonBeforeUpdate = function(variable, inputData, options) {
    inputData.Orders.createdAt = moment().toDate();
    inputData.Orders.orderId = getRandomUniqueNumber();
};
// derive a second (model) variable after success (Teller CustomerSearch)
Page.svGetAccountDetailonSuccess = function(variable, data) {
    data.forEach(item => item.balanceMovement = …);
    Page.Variables.stvAccountDetails.dataSet = data;
};
// guard: cancel the call
Page.svSearchonBeforeUpdate = function(variable, inputData) {
    if (!inputData.q) { return false; }
};
```

## Pitfalls

- Reading `variable.dataSet` inside the `invoke()` success callback gives the **old** data – use the callback argument.
- `onBeforeDatasetReady` must handle both arrays and objects if the API may return either (a non-Spring page object is
  passed through unchanged – validated).
- Defining `onError` silences the automatic error toast for that variable – show your own message.
- `startUpdate` variables fire automatically; calling `invoke()` again in `onReady` doubles the request.
- Handler names in the variable must exactly match the function on `Page`/`Partial`/`Prefab`/`App`, otherwise the event
  silently does nothing (`wm-inspect.mjs` reports "Handler … is not defined").
