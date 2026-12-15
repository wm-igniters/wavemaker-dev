# Event handling examples (all from the reference apps or the validation run)

```html
<button wmButton name="refreshBtn" click.event="refreshBtnClick($event, widget)">                 <!-- AccountActivity -->
<div wmTable name="activityTable" rowselect.event="activityTableRowselect($event, widget, row)">  <!-- AccountActivity -->
<form wmForm name="feedbackForm" submit.event="feedbackFormSubmit($event, widget, $formData)">    <!-- Feedback -->
<div wmTable … rowselect.event="stvAccountDetailsTable1Rowselect($event, widget, row);Actions.goToPage_customerDetails.invoke()">  <!-- two statements -->
<div wmSwitch … change.event="switch1Change($event, widget, newVal, oldVal)">
<div wmList … click.event="list1Click($event, widget, item, currentItemWidgets)">
<div wmWizardStep … next.event="wizardstepPricePlanNext(widget, currentStep, stepIndex)">
<div wmWizard … cancel.event="wizard1Cancel(widget, steps)" done.event="Widgets.dialogConfirmOrder.open()">
<section wmPrefab prefabname="PhonesList" … selectphone.event="PhonesList1Selectphone($event, $data)">
<div wmPage … destroy.event="page1Destroy($event, widget)">
```
```js
Page.refreshBtnClick = function($event, widget) { Page.Variables.svActivity.invoke(); };
Page.activityTableRowselect = function($event, widget, row) {
    App.Actions.appNotification.invoke({ message: 'Transaction of ' + row.amount + ' selected', class: 'Info' });
};
Page.feedbackFormSubmit = function($event, widget, $formData) {
    Page.Variables.stvFeedback.dataSet = Object.assign({}, $formData);
    Page.Widgets.thanksDialog.open();
    widget.reset();
};
Page.switch1Change = function($event, widget, newVal, oldVal) { … };
Prefab.wizardstepPricePlanNext = function(widget, currentStep, stepIndex) { if (!ok) { return false; } };
```
Variable events: `onSuccess: "svActivityonSuccess(variable, data, options)"` → `Page.svActivityonSuccess = function(variable, data, options) {…}`.
After adding any `*.event` / `on*` string: `node scripts/wm-expressions.mjs --app . --component <Name> --write`.
