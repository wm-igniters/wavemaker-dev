# Data binding forms that were exercised

| Binding (transpiled markup) | Studio markup | Result in validation |
|---|---|---|
| `caption.bind="'Account activity for ' + (pageParams.accNumber \|\| 'all accounts')"` | `caption="bind:…"` | "Account activity for 1001" |
| `caption.bind="Variables.stvActivity.dataSet.length + ' transactions'"` | | "2 transactions" (empty under strict CSP when not precompiled) |
| `dataset.bind="Variables.stvActivity.dataSet"` + auto `datasource.bind="Variables.stvActivity"` | `dataset="bind:Variables.stvActivity.dataSet"` | table rows |
| `<div wmParam hidden name="accNumber" value.bind="pageParams.accNumber">` inside a partial container | `<wm-param name="accNumber" value="bind:pageParams.accNumber">` | partial's `pageParams.accNumber` = 1001 |
| `datavalue.bind="pageParams.accNumber"` on `<wm-textarea>` | `datavalue="bind:…"` | textarea shows 1001 |
| `caption.bind="'Thanks ' + Variables.stvFeedback.dataSet.email + ', we received your feedback.'"` in a dialog | | dialog text after submit |
| Angular input on a custom component `[values]="sparkValues()"` | (hand-written) | sparkline drawn |

Other forms from the reference apps:
```html
caption.bind="item.maturedAt | toDate: 'dd/MM/yyyy'"                       <!-- formatter (pipe) -->
caption.bind="Variables.x.dataSet.content[$i].price | toCurrency: '$': '2'" <!-- [$i] per-item, not precompiled -->
caption.bind="appLocale.LABEL_ACCOUNTS"                                    <!-- i18n -->
caption.bind="App.getCurrentMonth()"                                       <!-- App helper -->
show.bind="Variables.loggedInUser.dataSet.roles[0] === 'Admin'"
conditionalclass.bind="{'text-success': row.getProperty('balanceMovement') == 'Increased'}"
displayexpression.bind="$[activatedFrom].split('-')[0]"                    <!-- select option label; compiled as activatedFrom.split('-')[0] -->
caption.bind="item.name | custom: 'capString'"                             <!-- custom formatter from extensions/formatters.js -->
```
Variable inputs: `{ target: "id", value: "bind:Widgets.PhonesList1.selectedphone", type: "string" }`,
`{ target: "CustomerSearchDTO", value: "bind:Widgets.customerSearchForm.dataoutput" }`, `{ target: "custid", value: "bind:pageParams.custID" }`.
