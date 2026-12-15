# Variable invocation

## From markup (expression strings; run wm-expressions.mjs --write afterwards)
```html
<button wmButton … click.event="Variables.svOrders.invoke()"></button>
<button wmButton … click.event="Actions.goToPage_Orders.invoke()"></button>
<div wmDialog … opened.event="Variables.svDetails.invoke()"></div>
```

## From script (validated in AccountActivity)
```js
Page.refreshBtnClick = function($event, widget) {
    Page.Variables.svActivity.invoke();                         // re-runs with current inputs; returns a Promise
};
```

## Inputs
```js
Page.Variables.svOrders.setInput('status', 'OPEN');            // persistent input change (dot paths allowed: 'Order.status')
Page.Variables.svOrders.setInput({ status: 'OPEN', page: 1 }); // several at once
Page.Variables.svOrders.invoke();

Page.Variables.svOrders.invoke({ inputFields: { status: 'OPEN' } });   // one call with these inputs only
```
In the definition, bind inputs to widgets/params so they stay in sync:
```ts
dataBinding: [ { target: "status", value: "bind:Widgets.statusSelect.datavalue", type: "string" } ], autoUpdate: true
```

## Callbacks vs events
```js
Page.Variables.svOrders.invoke({},
    function(data) { /* runs BEFORE svOrders.dataSet is updated – use data */ },
    function(error) { /* error message */ }
).then(function(response) { … }).catch(function(e) { /* {error, details} */ });
```
Prefer variable events (`onSuccess`, `onError`, `onBeforeDatasetReady`) declared in the definition for anything
that must happen every time – see references/variable-events.md.

## CRUD variables
```js
Page.Variables.svActivity.listRecords();                                      // = invoke() for list
Page.Variables.svOrdersCrud.createRecord({ row: { name: 'x', amount: 3 } });
Page.Variables.svOrdersCrud.updateRecord({ row: Page.Widgets.table1.selecteditem });
Page.Variables.svOrdersCrud.deleteRecord({ row: Page.Widgets.table1.selecteditem });
```

## Model variables and actions
```js
Page.Variables.stvActivity.dataSet = filtered;          // validated: table + count label update
Page.Variables.stvCart.addItem({ id: 7 });  Page.Variables.stvCart.removeItem(0);
App.Actions.appNotification.invoke({ message: 'Saved', class: 'Success' });    // validated (class: Success|Error|Info|Warning)
Page.Actions.goToPage_AccountActivity.invoke({ data: { accNumber: 1001 } });  // validated
Prefab.Actions.timerAction1.invoke();                    // Teller addDeposit
```

## Chaining without script
```json
"onSuccess" : "Variables.consumerRootUserMobileVerify.invoke()"
```
