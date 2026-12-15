# Code patterns from the reference apps (generalised)

Each pattern: where it came from, the code, and why it works. Names are from the references; adapt them.

### 1. Choose a partial at runtime (BrightBank `Dashboard`)
```js
Page.onReady = function() {
    const n = App.Variables.svGetAllAccounts.dataSet?.accounts?.length || 0;
    if (n > 0) { Page.Widgets.containerDashobaord.content = "PartialExistingUserDashboardNew"; return; }
    App.Variables.svGetAllAccounts.invoke({}, function(data) {
        Page.Widgets.containerDashobaord.content = data.count > 0 ? "PartialExistingUserDashboardNew" : "PartialNewUserDashboard";
    });
};
```
Container widget with `partialContainer`; both partials must be in `partialLazyModules`. Uses the invoke callback's
`data` (not `dataSet`, which isn't updated yet at that point).

### 2. Derive a view model after a service call (Teller `CustomerSearch`)
```js
Page.svGetAccountDetailonSuccess = function(variable, data) {
    const history = App.Variables.svTransactionHistory.dataSet || [];
    data.forEach(item => { const t = latestFor(history, item.accountNumber);
        item.balanceMovement = t ? (t.transactionType === 'debit' ? 'Decreased' : 'Increased') : 'Increased'; });
    Page.Variables.stvAccountDetails.dataSet = data;        // table is bound to the model variable
};
```

### 3. Client-side filtering from form output (Teller `CustomerSearch`)
```js
Page.customerSearchForm_saveAction = function($event) {           // wmFormAction action="customerSearchForm_saveAction($event)"
    const c = Page.Widgets.customerSearchForm.dataoutput.CustomerSearchDTO;
    Page.Variables.stvAccountDetails.dataSet = Page.Variables.svGetAccountDetail.dataSet.filter(i =>
        (!c.firstName || i.firstName?.toLowerCase().includes(c.firstName.toLowerCase())) && (!c.type || i.accountType === c.type));
};
```

### 4. Inject headers for specific APIs (BrightBank `app.component.script.js`)
```js
App.onBeforeServiceCall = function(requestParams) {
    if (requestParams.url.includes('/wvrCards/managed_cards')) {
        requestParams.headers.set("authorization", App.Variables.loggedInUser.dataSet.userAttributes.authtoken);
    }
    return requestParams;
};
```

### 5. Central 401 handling (BrightBank)
```js
App.onServiceError = function(errorMsg, xhrObj) {
    if (xhrObj.status == '401') { App.Actions.goToPage_LoginOrSignup.navigate(); }
};
```
Guard JSON parsing of `xhrObj.error` – it is not always a JSON string.

### 6. Prefill from URL params (Teller `LoginPage`)
```js
Page.onReady = function() {
    switch (Page.pageParams.persona) {
        case 'user': Page.Widgets.j_username.datavalue = 'jane.smith@wm.com'; break;
    }
};
```

### 7. Prefab: emit an event, expose a method, react to properties (TurboMobiles `PhonesList`)
```js
Prefab.onPropertyChange = function(key, newVal, oldVal) { /* in-bound property changed */ };
Prefab.onReady = function() {
    if (Prefab.Widgets.PhoneslistList) { Prefab.Widgets.PhoneslistList.direction = Prefab.produclistdirection; }
};
Prefab.buttonSelectPhoneClick = function($event, widget, item, currentItemWidgets) { Prefab.onSelectphone(item); }; // event "onSelectphone" in prefab-config
Prefab.getselectphonedetails = function() { return Prefab.Widgets.PhoneslistList.selecteditem; };                  // method in prefab-config
```
Page side: `<section wmPrefab prefabname="PhonesList" name="PhonesList1" selectphone.event="PhonesList1Selectphone($event, $data)">`
and `Page.Widgets.PhonesList1.getselectphonedetails()`.

### 8. Per-item widget state in lists (TurboMobiles `ShopPhones`)
```js
Prefab.buttonSelectAddonCardClick = function($event, widget, item, currentItemWidgets) {
    Prefab.Variables.stvSelectedAddOns.dataSet.push(item);
    currentItemWidgets.buttonSelectAddonCard.show = false;
    currentItemWidgets.buttonRemoveAddoncard.show = true;
};
```

### 9. Enrich request payload (TurboMobiles)
```js
Prefab.svCreateOrderonBeforeUpdate = function(variable, inputData, options) {
    inputData.Orders.createdAt = moment().toDate();
    inputData.Orders.deliveryDate = moment().add(5, 'days').toDate();
};
```

### 10. Wizard step validation (TurboMobiles)
```js
Prefab.wizardstepPricePlanNext = function(widget, currentStep, stepIndex) {
    if (!Prefab.selectedPlan) { Prefab.Actions.nta_selectPlanWarn.invoke(); return false; }  // false (or a Promise resolving false) blocks "next"
};
```

### 11. Delayed redirect with a timer action (Teller `addDeposit`)
```js
// variable: { category: "wm.TimerAction", delay: 3000, repeating: false, onTimerFire: "timerAction1onTimerFire(variable, data, options)" }
Prefab.svAddDepositonSuccess = function() { Prefab.Actions.timerAction1.invoke(); };
Prefab.timerAction1onTimerFire = function() {
    const a = App.Actions["goToPage_" + Prefab.landingpage];          // dynamic navigation action lookup
    if (a) { a.invoke(); }
};
```

### 12. Runtime theming with CSS variables (BrightBank)
```js
App.svGetThemePropertyonSuccess = function(variable, data) {
    const vars = data.reduce((o, i) => (o[i.cssproperty.cssvariable] = i.cssvalue, o), {});
    Object.entries(vars).forEach(([k, v]) => document.documentElement.style.setProperty(k, v));
};
```

### 13. Language switch (BrightBank `Localization`)
```js
Page.switchLanguage = function(lang) { App.changeLocale({ datavalue: lang }); };   // 'en' | 'ar' | 'ar-om'
```

### 14. Shared helper used in bindings (BrightBank)
```js
App.getCurrentMonth = function() { const d = new Date(); return `${d.getMonth() + 1} - ${d.getFullYear()}`; };
```
Markup: `caption.bind="App.getCurrentMonth()"`.

### 15. Variable chaining in the definition (BrightBank)
```json
"consumerRootUserMobileVerificationCodeSend": { …, "onSuccess": "Variables.consumerRootUserMobileVerify.invoke()" }
```
No script needed; the expression is precompiled in `app.component.expressions.ts`.
