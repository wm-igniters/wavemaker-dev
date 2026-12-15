# Adding and changing components

Priority order when the user asks for "a new component":
1. **An existing WaveMaker widget** (99 in widget-catalog.md) configured through props/bindings – default.
2. **A partial** – a reusable piece of WaveMaker UI with its own variables/script (page-creation-guide.md).
3. **A prefab** – encapsulated, parameterised component with in/out properties, events and methods.
4. **A custom formatter** – reusable display logic for bindings (`extensions/formatters.js`).
5. **A plain Angular standalone component** – only when no widget can do it (a third-party visualisation, a canvas…).

## 1. Adding widgets (validated workflow)

See markup-and-widgets.md → "Adding widgets". Summary: Studio markup → `wm-transpile.mjs --into` → paste →
`wm-sync-imports.mjs` → handlers/variables → `wm-expressions.mjs --write` → `wm-inspect.mjs` → build.

Validated examples (examples/component-development/):
- Table + buttons + labels + partial container on a new page (Teller).
- Form with email/select/textarea fields, required validation, submit handler and a confirmation dialog (BrightBank).
- Button inserted into the header row of an existing page (Teller CustomerSearch) – existing template refs untouched,
  `#wm_button1` collision avoided by `--into`.
- Nav item appended to an existing nav partial (BrightBank leftnav).
- Textarea bound to a page param (Teller).

## 2. Forms and tables quick reference

| Need | Markup (Studio) | Script |
|---|---|---|
| Form posting to a service variable | `<wm-form name="f" datasource="bind:Variables.svCreate" dataset="bind:Variables.svCreate.dataSet">` + fields + `<wm-form-action key="save" type="submit">` | `success.event`/`error.event` or variable events |
| Form handled in script | `<wm-form name="f" on-submit="fSubmit($event, widget, $formData)">` | `Page.fSubmit = function($event, widget, $formData){…; widget.reset();}` |
| Pre-filled edit form | `dataset="bind:Widgets.table1.selecteditem"` | — |
| Dependent select | field `dataset="bind:Variables.svCities.dataSet"` + variable input `bind:Widgets.f.formWidgets.country.datavalue` with `autoUpdate:true` | — |
| Table from variable | `<wm-table dataset="bind:Variables.sv.dataSet">` + `<wm-table-column binding=…>` | `Page.Widgets.table1.selecteditem` |
| Row action button | `<wm-table-row-action key="edit" display-name="Edit" iconclass="wi wi-pencil" action="editOrder(row)">` → `<div wmTableRowAction … action="editOrder(row)">` | `Page.editOrder = function(row){…}` |
| Custom cell content | column with `customExpression` → generated `#customExprTmpl` using `row.getProperty('x')` | — |

## 3. Prefabs as components

Use an existing prefab on a page: `<wm-prefab prefabname="depositList" name="depositList1" custid="bind:pageParams.custID"
on-selectphone="…($event, $data)">` → transpiles to `<section wmPrefab redrawable data-role="prefab" …>`; imports
`PrefabDirective` (prefab) + `PrefabDirective as PrefabLoader` (runtime/base). The transpiler's import list only names the
first; generated pages always carry both and `wm-sync-imports.mjs` adds both.

## 4. Custom formatters (pipes) – `src/app/extensions/formatters.js`

```js
var WM_CUSTOM_FORMATTERS = (function() {
    return {
        capString: {
            formatter: function(data) { return data ? data.charAt(0).toUpperCase() + data.slice(1) : data; },
            config: {}
        }
    };
})();
```
Use in bindings: `caption.bind="item.name | custom: 'capString'"` (TurboMobiles uses `capString`). The file is a global
script (angular.json `scripts`) – plain ES5-compatible JS, no imports.

## 5. Plain Angular component inside a WaveMaker page (last resort) – validated

Works because pages are standalone Angular components. Keep it isolated and talk to the page through inputs/outputs.
Full files: `examples/component-development/custom-angular-component/`.

```ts
// src/app/extensions/components/sparkline.component.ts   (custom code folder, outside generated folders)
@Component({ selector: 'app-sparkline', standalone: true,
  template: `<svg class="app-sparkline" [attr.width]="w" height="24" (click)="pick.emit(values.length)">
               <polyline [attr.points]="points" fill="none" stroke="currentColor" stroke-width="2"/></svg>` })
export class SparklineComponent {
  @Input() values: number[] = []; @Input() w = 120; @Output() pick = new EventEmitter<number>();
  get points() { … }
}
```
Page `.ts`: `import { SparklineComponent } from '../../extensions/components/sparkline.component';` and
`const requiredCustomWidgetComponents = [ SparklineComponent ];` (the generated, normally empty array).
Page `.html` (inside the content block): `<app-sparkline class="activity-sparkline" [values]="sparkValues()" (pick)="onSparkPick($event)"></app-sparkline>`
Page script: `Page.sparkValues = function() { return Page.Variables.stvActivity.dataSet.map(t => Number(t.amount)); };`
`Page.onSparkPick = function(count) { … };`

Notes: Angular bindings (`[x]`, `(y)`) evaluate against the page component itself – `Page.fn` functions and component
properties like `Variables`, `Widgets`, `pageParams` are reachable; no `*.expressions.ts` entry is needed. It is not a
WaveMaker widget: no `Page.Widgets` entry, no theme styling, no Studio round-trip – scope its CSS like any page CSS
and document it as custom code.

## 6. Modifying existing components safely

1. Read the component's six files and the variables/handlers it references (`wm-inspect.mjs --component X`).
2. Change the smallest unit: a prop, a binding, a handler body, one variable.
3. Keep names stable; when renaming, update every reference (markup, script, variables in all components, app variables).
4. Regenerate expressions, re-sync imports, re-inspect, build.
