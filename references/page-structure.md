# Pages, partials and prefabs

## How a page is assembled

```text
pages/Orders/
  Orders.component.ts            class OrdersComponent extends BasePageComponent
    ├─ templateUrl  Orders.component.html
    ├─ styleUrls    Orders.component.css        (ViewEncapsulation.None → CSS is pre-scoped by hand/generator)
    ├─ getVariables()   → Orders.component.variables.ts   (deep clone of `variables`)
    ├─ evalUserScript() → Orders.component.script.js       initScript(Page, App, Utils)
    └─ getExpressions() → Orders.component.expressions.ts  expressionData (registered globally by expression text)
```

Generated component (`*.component.ts`) – keep this shape exactly:

```ts
const requiredComponentModules = [ WM_PageDirective, WM_ContentComponent, /* every widget directive used */ ];
const requiredCustomWidgetComponents = [];
const requiredPartialModules: any[] = [ PartialHeaderComponent, PartialLeftnavComponent ]; // static partials
@Component({
  changeDetection: ChangeDetectionStrategy.Eager,
  selector: 'app-page-Orders',                 // app-page-<Name> | app-partial-<Name> | app-prefab-<Name>
  templateUrl: './Orders.component.html', styleUrls: ['./Orders.component.css'],
  encapsulation: ViewEncapsulation.None,
  providers: [{ provide: UserDefinedExecutionContext, useExisting: OrdersComponent }],
  standalone: true,
  imports: [...requiredComponentModules, ...requiredPartialModules, ...requiredCustomWidgetComponents, CommonModule],
})
export class OrdersComponent extends BasePageComponent {
  override pageName = 'Orders';       // partialName / prefabName for the other kinds – must equal the folder name
  [key: string]: any;                 // lets the script add Page.anything
  constructor() { super(); super.init(); }
  getVariables() { return getVariables(); }
  evalUserScript(Page, App, Utils) { initScript(Page, App, Utils); }
  getExpressions() { return expressionData; }
}
```

Naming rules (verified in all three apps): class = folder name with first letter upper-cased + `Component`
(`depositList` → `DepositListComponent`, `Dashboard_Copy` → `Dashboard_CopyComponent`); selector
`app-page-<Name>` keeps the original case; CSS selectors use the lower-cased name (`app-page-customersearch`).
Names must be unique across pages, partials and prefabs, case-insensitively.

## Page template skeleton (transpiled)

```html
<div wmPage #wm_page1="wmPage" data-role="pageContainer" [attr.aria-label]="wm_page1.arialabel" name="page1" pagetitle="Orders"
     scripts-to-load="...lazy bundles, only when the page uses table/list/chart...">
  <header wmHeader partialContainer content="header" name="header1" ...></header>          <!-- optional -->
  <main wmContent data-role="page-content" role="main" name="content1">
    <aside wmLeftPanel partialContainer content="leftnav" columnwidth="2" name="left_panel1" ...></aside> <!-- optional -->
    <div wmPageContent wmSmoothscroll="false" columnwidth="10" name="page_content1"><ng-container >@if (compilePageContent) {
        ... page widgets ...
    {{onPageContentReady()}}}</ng-container></div>
  </main>
  <footer wmFooter partialContainer content="footer" name="footer1"></footer>             <!-- optional -->
</div>
```

The `@if (compilePageContent) { … {{onPageContentReady()}}}` wrapper is mandatory: the runtime sets
`compilePageContent` after lazy scripts load and the page transition ends, and `onPageContentReady()` starts variable
initialisation and `onReady`. Partials use `<section wmPartial ...>@if (compileContent) { … }`; prefabs use
`<div wmPrefabContainer ...>@if (compileContent) { … }`.

## Page lifecycle (runtime/base BasePageComponent, verified in code)

1. Constructor → `init()`: mute watchers, register expressions, **run the page script** (`initScript(Page, App, Utils)` –
   only *defines* functions; widgets/variables do not exist yet), register widgets, create variables
   (`Page.Variables = Object.create(App.Variables)` + page variables), set `App.activePage/activePageName`,
   subscribe `pageParams` to URL query params.
2. `ngAfterViewInit`: load `scripts-to-load` bundles → page transition → `compilePageContent = true`.
3. `onPageContentReady()` (from the template): unmute watchers; on the **first page only** the app variables with
   `startUpdate: true` are invoked and `App.onAppVariablesReady` fires immediately afterwards (it does **not** wait for
   their responses); then the page's own `startUpdate` variables are invoked (actions are initialised, not fired).
4. When all fragments (partials/prefabs on the page) are ready: `Page.onReady()` → `App.onPageReady(pageName, page)`.
   Note: `onReady` does **not** wait for `startUpdate` variables to return data – use the variable's `onSuccess` for that.
5. Leaving: `canDeactivate` → `Page.onBeforePageLeave()` then `App.onBeforePageLeave(activePageName, activePage, nextState)`;
   returning `false` from either cancels navigation.
6. `ngOnDestroy` (or detach when cached). Page widget events `destroy`, `attach`, `detach`, `resize`,
   `orientationchange` are bound on the root: `<div wmPage ... destroy.event="page1Destroy($event, widget)">`.

Page caching: `<div wmPage cache="true" refreshdataonattach="true">` keeps the page alive (route reuse,
`WmNgRouteReuseStrategy`); on re-attach `startUpdate` variables are re-invoked when `refreshdataonattach` is true.
`?_cache_page=true` in the URL forces caching for one navigation.

## Partials

- Folder `src/app/partials/<name>/` with the same six files; class extends `BasePartialComponent`; script signature
  `initScript(Partial, App, Utils)`; `Partial.onReady` fires when the partial content is ready.
- Shown by a **partial container**: any widget carrying `partialContainer` + `content="<name>"`
  (`wmContainer`, `wmHeader`, `wmLeftPanel`, `wmFooter`, `wmTopNav`, `wmRightPanel`, tab/accordion panes, dialogs).
  Switching content at runtime: `Page.Widgets.myContainer.content = 'otherPartial'` (BrightBank Dashboard does this).
- **Registration:** every partial must be in `partialLazyModules` (`src/framework/util/lazy-module-routes.ts`) –
  containers resolve partials by name through it. Missing entry = empty container + console
  `No lazy module found for <name>` (validated). Static `content="x"` pages also import it in `requiredPartialModules`.
- **Partial parameters:** inside a partial, `pageParams` means *the partial's params*, not the URL query.
  Pass them from the container with child `wm-param` widgets:
  ```html
  <div wmContainer partialContainer name="summaryContainer" content="activitySummary">
      <div wmParam hidden name="accNumber" value.bind="pageParams.accNumber" type="string"></div>
  </div>
  ```
  and read `pageParams.accNumber` / `Partial.pageParams.accNumber` in the partial (validated in Teller).
- Partial `Variables` inherit App variables (not the host page's). Partial widgets are also reachable from the host page
  (`Page.Widgets.<widgetInPartial>`), and the `Common` partial's widgets are reachable from every page – that is where
  app-wide dialogs live (`CommonLoginDialog`, `CommonAlertDialog`, `CommonConfirmDialog`, custom ones).

## Prefabs (packaged reusable components)

- `src/app/prefabs/<Prefab>/` (six files, class extends `BasePrefabComponent`, script `initScript(Prefab, App, Utils)`)
  + optional `partials/<Partial>/` registered as `prefabPartialLazyModules["<Prefab>_<Partial>"]`.
- Registered in three places: `prefabLazyModules` (lazy-module-routes.ts), `prefab-config.ts`
  (`registerPrefabConfig(name, {properties, events, methods, resources})`) and
  `src/servicedefs/<Prefab>-prefab-servicedefs.json` (its service variables).
- Used in a page as `<section wmPrefab redrawable data-role="prefab" prefabname="depositList" name="depositList1"
  custid.bind="pageParams.custID" selectphone.event="PhonesList1Selectphone($event, $data)">` with imports
  `PrefabDirective as WM_PrefabDirective` (`@wm/components/prefab`) and `PrefabDirective as PrefabLoader`
  (`@wm/runtime/base`).
- **In-bound** properties (prefab-config `bindable: "in-bound"`) are set as attributes; inside the prefab they are plain
  context properties (`bind:custid`, `Prefab.custid`). **Out-bound** properties are read from outside
  (`Widgets.PhonesList1.selectphonedetails`). **Events** declared as `onSelectphone` are fired from the prefab script
  with `Prefab.onSelectphone(...args)` and handled by `selectphone.event="..."`. **Methods** are functions defined on
  `Prefab` and called from the page: `Page.Widgets.PhonesList1.getselectphonedetails()`.
- Prefab variables are isolated (`Prefab.Variables` does not inherit App variables); prefab service calls go to
  `/prefabs/<Prefab>/...` (see TurboMobiles proxy.conf.js) using `<Prefab>-prefab-servicedefs.json`.
- Creating a brand-new prefab is possible by copying an existing one and registering it in the three places, but the
  prefab's **backend** (its Java services / DB) is built and deployed by Studio – treat new prefabs as UI-only.

## Page-to-page communication

| Need | Mechanism |
|---|---|
| Pass values on navigation | Navigation action `dataSet` params → URL query → `Page.pageParams.x` / `pageParams.x` in bindings |
| Share state across pages | App-level model variable (`App.Variables.stvX.dataSet`) – survives navigation |
| Parent page ↔ partial | partial params (`wm-param`), shared App variables, or `Page.Widgets.<partialWidget>` |
| Page ↔ prefab | in/out-bound properties, prefab events, prefab methods |
| Broadcast | `App.notify('event-name', data)` / `const unsubscribe = App.subscribe('event-name', fn)` (unsubscribe in `onBeforePageLeave` / destroy) |
