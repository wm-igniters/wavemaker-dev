# Markup and widgets

Studio stores pages as WaveMaker markup (`<wm-button name="b1" caption="Go" on-click="...">`). The code generator
**transpiles** it into the Angular template you see in `*.component.html`. The transpiler ships inside the runtime
(`@wm/transpiler` + `@wm/build-task`), so the skill can reproduce the generator exactly:
`node scripts/wm-transpile.mjs --app . --in snippet.html` (see "Adding widgets" below).

## Anatomy of a transpiled widget

```html
<button wmButton #wm_button79="wmButton"
        [attr.aria-label]="wm_button79.arialabel || (wm_button79.badgevalue ? wm_button79.caption + ' ' + wm_button79.badgevalue : wm_button79.caption) || null"
        name="loginButton" caption="Login" class="app-login-button btn-primary" width="100%"
        click.event="loginButtonClick($event, widget)"
        disabled.bind="!Widgets.form1.valid"></button>
```

| Part | Meaning | Rules |
|---|---|---|
| element + `wmButton` | the widget directive (selector `button[wmButton]`) | The directive class must be imported by the component (`ButtonComponent as WM_ButtonComponent`). |
| `#wm_button79="wmButton"` | template reference used by the generated aria bindings | Must be unique within the template. `wm-transpile.mjs --into <file>` renumbers. |
| `name="loginButton"` | widget name → `Page.Widgets.loginButton` | Unique per page (duplicates exist in old pages; the last one wins). Never rename without searching scripts/variables/markup. |
| `caption="Login"` | static property (string) | Any prop from references/widget-catalog.md. Booleans/numbers are strings (`show="false"`). |
| `caption.bind="expr"` | **bound** property – WaveMaker expression evaluated against the page context, re-evaluated by watchers | Studio form: `caption="bind:expr"`. Expression must have a precompiled entry in `*.expressions.ts` (run `wm-expressions.mjs`). |
| `click.event="handler(...)"` | event → expression executed against the page context | Studio form: `on-click="..."`. Handler signature per event: javascript-and-typescript.md. Several statements may be chained with `;`. |
| `class`, `width`, `height`, `margin*`, `padding*`, `color`, `backgroundcolor`, `fontsize`, `horizontalalign`, … | style props converted to inline styles by the widget | Prefer `class` + CSS for anything reusable. |
| `[attr.aria-label]`, `[alt]`, `[formGroup]`, `@if(...)` | plain Angular produced by the transpiler | Keep as generated; do not hand-edit. |

Attribute values are HTML-entity encoded (`&quot;`, `&apos;`, `&amp;`). The expression **key** in
`*.expressions.ts` is the decoded text (`caption.bind="&apos;Hi &apos; + x"` → key `"'Hi ' + x"`).

Expression context (what a binding can reference): `Variables`, `Actions`, `Widgets`, `pageParams`, `appLocale`
(i18n), `App` (e.g. `caption.bind="App.getCurrentMonth()"` in BrightBank), functions defined on `Page/Partial/Prefab`, prefab properties (inside
a prefab), and template locals: `item`, `$index`, `itemRef`, `currentItemWidgets` (lists), `row` (tables),
`$event`, `widget`, `$data`, `newVal`, `oldVal` (events). Formatters (pipes): `| toDate:'dd/MM/yyyy'`,
`| toCurrency:'$':2`, `| prefix:'x'`, `| suffix:'x'`, `| custom:'myFormatter'` (extensions/formatters.js), Angular pipes.

## Structural and responsive attributes

| Studio attribute | Transpiled | Import |
|---|---|---|
| `showindevice="md,lg"` | `*wmShowInDevice="'md,lg'"` (xs, sm, md, lg, all) | `ShowInDeviceDirective` (`@wm/components/base`) |
| `accessroles="Everyone"` / role list | `*accessroles="'manager'"` | `AccessrolesDirective` (`@wm/runtime/base`) |
| `deferload="true"` (containers) | lazy content | `LazyLoadDirective` (`@wm/components/base`) |
| `show="false"` / `show.bind` | hides via widget (still rendered) | – |
| `columnwidth="6"` on grid columns/panels | Bootstrap columns `col-md-6`; also `xscolumnwidth` etc. where supported | – |

## Layout widgets

```html
<div wmLayoutGrid name="layoutgrid1">                         <!-- wm-layoutgrid -->
  <div wmLayoutGridRow name="gridrow1">                       <!-- wm-gridrow -->
    <div wmLayoutGridColumn columnwidth="8" name="gridcolumn1"> ... </div>   <!-- wm-gridcolumn, 12-col grid -->
  </div>
</div>
<div wmContainer partialContainer wmSmoothscroll="false" name="container1" class="..."> ... </div>   <!-- wm-container -->
<div wmLinearLayout direction="row" spacing="8" name="ll1"><div wmLinearLayoutItem name="li1">...</div></div>
```
Also: `wmPanel`, `wmTabs`/`wmTabPane`, `wmAccordion`/`wmAccordionPane`, `wmWizard`/`wmWizardStep`, `wmTile`, `wmCard`
(+ `wmCardContent`, `wmCardFooter`). Panes/steps/containers accept `content="partialName"` (they are partial containers).

## Lists (repeated data)

```html
<div wmList wmLiveActions name="list1" listclass="list-group" itemclass="list-group-item" navigation="Scroll"
     dataset.bind="Variables.svOrders.dataSet" datasource.bind="Variables.svOrders"
     click.event="list1Click($event, widget, item, currentItemWidgets)" nodatamessage="No orders">
  <ng-template #listTemplate let-item="item" let-$index="$index" let-itemRef="itemRef" let-$first="$first"
               let-$last="$last" let-currentItemWidgets="currentItemWidgets">
     <p wmLabel #wm_label5="wmLabel" name="orderNo" caption.bind="item.orderId"></p>
  </ng-template>
</div>
```
- `dataset.bind` supplies the items; `datasource.bind` (the variable itself) enables server-side paging/filtering.
  The transpiler adds `datasource.bind` automatically when `dataset` is bound to `Variables.x.dataSet`.
- Inside the template use `item.<field>`; widgets inside the template are per item – reach them through
  `currentItemWidgets.<name>` in event handlers (e.g. `currentItemWidgets.icon3.show = false`, TurboMobiles).
- Pages with a list need `scripts-to-load="node_modules-jquery-ui-ui-widgets-droppable.js,node_modules-jquery-ui-ui-widgets-sortable.js"`.

## Tables (data grid)

```html
<div wmTable="table_1" wmTableFilterSort wmTableCUD #table_1 data-identifier="table" name="ordersTable"
     dataset.bind="Variables.svOrders.dataSet" datasource.bind="Variables.svOrders" navigation="Basic" pagesize="10"
     rowselect.event="ordersTableRowselect($event, widget, row)" isdynamictable="false" table_reference="table_1">
  <div wmTableColumn binding="orderId" caption="Order #" index="0" headerIndex="0" [formGroup]="table_1.ngform">
     <ng-template #inlineWidgetTmpl ...> (generated inline-edit widget) </ng-template>
     <ng-template #customExprTmpl let-row="row" ...>   <!-- only for custom-expression columns -->
        <p wmLabel caption.bind="row.getProperty('firstName') + ' ' + row.getProperty('lastName')"></p>
     </ng-template>
  </div>
</div>
```
- Generate columns with the transpiler (`<wm-table-column binding="x" caption="X" type="number">` inside `<wm-table>`) –
  the inline-edit and custom-expression templates are long and easy to break by hand.
- `Page.Widgets.ordersTable.selecteditem` is the selected row object; `row.getProperty('field')` inside templates.
- Pages with a table need `scripts-to-load="node_modules-wavemaker-app-ng-runtime-scripts-datatable-datatable.js,node_modules-jquery-ui-ui-widgets-resizable.js"`
  (the transpiler/`wm-inspect.mjs` tell you; missing it breaks the grid at runtime).

## Forms

```html
<form wmForm data-role="" #form_6 ngNativeValidate [formGroup]="form_6.ngform" ... name="customerSearchForm"
      dataset.bind="Variables.svX.dataSet" datasource.bind="Variables.svX" captionposition="top"
      submit.event="customerSearchFormSubmit($event, widget, $formData)">
  <div data-role="form-field" [formGroup]="form_6.ngform" wmFormField wmCaptionPosition #formfield_43="wmFormField"
       widgettype="text" name="CustomerSearchDTO_firstName" key="CustomerSearchDTO.firstName" displayname="First name" type="string" ...>
       ... generated label / <wm-input formControlName="CustomerSearchDTO.firstName" ...> / validation messages ...
  </div>
  <div wmFormAction name="save" key="save" display-name="Search" class="form-save btn-primary" type="submit"
       action="customerSearchForm_saveAction($event)"></div>
</form>
```
- Write fields as Studio markup and transpile: `<wm-form-field name="email" key="email" displayname="Email" type="string"
  widget="text" required="true">` (widget: text, number, textarea, select, date, datetime, checkbox, switch, radioset, …).
- Values: `Page.Widgets.form1.dataoutput` (object keyed by field `key`), single field
  `Page.Widgets.form1.formWidgets.email.datavalue`, `Page.Widgets.form1.formfields`. Methods: `submit()`, `reset()`,
  `new()`, `edit()`; live forms also `cancel()`, `delete()` (see catalog).
- A form whose `datasource` is a service/CRUD variable submits to that variable (insert/update by `method`/operation);
  with a model variable (or none) handle `submit.event` yourself. Validation: `required`, `regexp`, `maxchars`,
  `validationmessage` on fields; an invalid form does not fire `submit` (validated).
- Login forms: `<div wmLogin eventsource.bind="Actions.loginAction">` wrapping a form with `j_username`/`j_password`.

## Dialogs

```html
<div wmDialog name="thanksDialog" title="Thank you" iconclass="wi wi-check" modal="true" aria-modal="true" role="dialog" wm-navigable-element="true">
  <ng-template #dialogBody>
    <p wmLabel name="thanksLabel" caption.bind="'Thanks ' + Variables.stvFeedback.dataSet.email"></p>
    <ng-template #dialogFooter><div wmDialogFooter data-identfier="actions" name="thanksActions">
        <button wmButton ... name="thanksOk" caption="OK" click.event="Widgets.thanksDialog.close()"></button>
    </div></ng-template>
  </ng-template>
</div>
```
(the footer template nested in the body template is what the generator emits – keep it).
Open/close: `Page.Widgets.thanksDialog.open()` / `.close()`, or in markup `Widgets.thanksDialog.open()`.
Other dialog widgets: `wmAlertDialog`, `wmConfirmDialog` (`ok.event`, `cancel.event`), `wmDialog wmPartialDialog`
(`content="partial"`), `wmIframeDialog`, `wmLoginDialog`. App-wide dialogs live in the `Common` partial and are opened
from any page (`App.Widgets.CommonConfirmDialog.open()` or `DialogService.open('name')`).

## i18n in markup

`caption.bind="appLocale.LABEL_ACCOUNTS"` reads `resources/i18n/<locale>.json → messages.LABEL_ACCOUNTS`.
Add the key to every locale file listed in `supportedLanguages`. Switch locale with `App.changeLocale({datavalue:'ar'})`
(BrightBank Localization page).

## Adding widgets to an existing page (validated workflow)

1. Write the widget(s) as Studio markup in a scratch file (names unique on the page; bindings as `bind:`, events as `on-<event>`).
2. `node scripts/wm-transpile.mjs --app . --in snippet.html --into src/app/pages/P/P.component.html`
3. Paste the output **inside** the `@if (compilePageContent) { … }` block at the right place (Edit tool).
4. `node scripts/wm-sync-imports.mjs --app . --component P` – adds the directive imports (+ companion modules).
5. Add `scripts-to-load` bundles on the root if you added a table/list/chart (the inspector reports it).
6. Add handler functions to `P.component.script.js` and any variables to `P.component.variables.ts`.
7. `node scripts/wm-expressions.mjs --app . --component P --write`
8. `node scripts/wm-inspect.mjs --app . --component P` → 0 errors, then build.

Why the import step matters: these apps compile with `fullTemplateTypeCheck: false` / `strictTemplates: false`, so a
widget whose directive is not imported is **not** a build error – it silently renders nothing (validated with
`<wm-textarea>`). `wm-inspect.mjs` is the safety net.

## Modifying widgets

- Change a static prop in place (`caption="Customers"` → `caption="Customers &amp; Accounts"`).
- Turn static into bound: replace `x="..."` with `x.bind="expr"` and run `wm-expressions.mjs --write`.
- Add an event: add `click.event="fn($event, widget)"`, define `Page.fn` in the script, run `wm-expressions.mjs --write`.
- Remove a widget: delete the element, then search for `Widgets.<name>` in scripts, variables (`bind:Widgets.<name>`)
  and other bindings first. Leave unused imports alone (harmless, Angular warns NG8113).
- Replace a widget type (e.g. text → select): transpile the new widget; keep the same `name` only if scripts expect the
  same API (`datavalue` is common to all inputs).

Do not replace WaveMaker widgets with raw HTML/Angular Material/etc.: bindings, `Page.Widgets`, form integration,
theming, i18n, accessibility and variable binding depend on the widget layer. Use plain Angular only for a capability
no widget offers (component-development.md).
