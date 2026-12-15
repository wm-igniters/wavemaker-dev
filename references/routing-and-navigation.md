# Routing and navigation

## Route table (`src/app/app.routes.ts`)

Hash routing (`provideRouter(routes, withHashLocation(), withComponentInputBinding())`): URLs look like
`index.html#/customerDetails?accNumber=1001&custID=ID-5224`.

```ts
export const routes: Routes = [
  { path: "", pathMatch: "full", component: EmptyPageComponent, resolve: appDependenciesResolve },   // → landing page
  { path: "", resolve: appDependenciesResolve, children: [
      {   // one block per page, alphabetical in generated code (order does not matter)
          path: "CustomerSearch",
          pathMatch: "full",
          loadComponent: () => import("./pages/CustomerSearch/CustomerSearch.component").then(m => m.CustomerSearchComponent),
          canActivate: [route => inject(AuthGuard).canActivate(route)],     // only when the page requires login
          data: { pageName: "CustomerSearch" },                              // must equal path and folder name
          canDeactivate: [(component: CanComponentDeactivate, currentRoute: ActivatedRouteSnapshot,
                           currentState: RouterStateSnapshot, nextState: RouterStateSnapshot) =>
                           inject(CanDeactivateNgPageGuard).canDeactivate(component, currentRoute, currentState, nextState)]
      },
      … ] },
  { path: "**", canActivate: [route => inject(PageNotFoundGuard).canActivate(route)], component: EmptyPageComponent }
];
```
- `path` is the page name exactly (case-sensitive). Do not add nested paths or route params – WaveMaker passes data
  as **query params**.
- Generated non-secure routes have an empty line where `canActivate` would be – cosmetic.
- Role-restricted page (runtime supports it; references don't use it):
  `canActivate: [route => inject(RoleGuard).canActivate(route)], data: { pageName: "Admin", allowedRoles: ["admin"] }`
  (`RoleGuard` must be imported from `@wm/runtime/base`; it also checks authentication).
- Landing page: `""` → `EmptyPageComponent` → `securityService.getPageByLoggedInUser()` → `homePage` from
  `wm-project-properties.ts` (or the role-based landing page configured on the server). To change the home page edit
  `homePage` in **both** `src/app/wm-project-properties.ts` and `src/app/wmProperties.js` (and the server security
  config if security is on).
- Adding a page: `node scripts/wm-scaffold.mjs --app . --page Name` inserts the block before the `"**"` route.

## Navigating

| How | Code |
|---|---|
| Navigation action (preferred, Studio way) | markup `click.event="Actions.goToPage_Orders.invoke()"`; script `App.Actions.goToPage_Orders.invoke()` (`navigate()` is an alias) |
| With page params | define params in the action `dataSet` (`[{target:"orderId", value:"bind:Widgets.table1.selecteditem.id", type:"integer"}]`) **or** pass at call time: `Page.Actions.goToPage_Orders.invoke({ data: { orderId: 7 } })` (replaces the action's dataSet) |
| Previous page | action with `operation: "goToPreviousPage"` or `window.history.back()` |
| Tab / accordion / view on a page | actions with `gotoTab` (`tabName`), `gotoAccordion` (`accordionName`), `gotoView` (`viewName`) + `pageName` |
| Plain link | `wmAnchor` with `hyperlink="#/Orders?orderId=7"` |
| Page transition | action `pageTransitions`: `none`, `slide`, `pop`, `fade`, `flip` (CSS in wm-style.css) |

Reading params: `Page.pageParams.orderId` in script, `pageParams.orderId` in bindings and in variable inputs
(`value: "bind:pageParams.custID"`). Params are strings (URL). `App.pageParams` holds the active page's params too.
Partials read **their own** params via `pageParams` (pass with `wm-param`, see page-structure.md).

Validated: `Page.Actions.goToPage_AccountActivity.invoke({data:{accNumber: …}})` from CustomerSearch changes the hash to
`#/AccountActivity…`, the target page reads `pageParams.accNumber`; browser Back returns to `#/CustomerSearch`.

## Guards and leaving a page

- `Page.onBeforePageLeave = function() { if (dirty) { return false; } }` cancels navigation; app-wide
  `App.onBeforePageLeave(activePageName, activePage, nextState)` likewise. (Implemented by `CanDeactivateNgPageGuard`.)
- Unknown hash → `PageNotFoundGuard` shows the toast "The page you are trying to reach is not available".
- Secured page while logged out → `AuthGuard` → login page / `CommonLoginDialog` per security config; after login the
  user returns via `?redirectTo=`.

## Page caching

`cache="true"` on the root `wmPage` (or `?_cache_page=true`) keeps the page component when leaving (LRU,
`WmNgRouteReuseStrategy`). Coming back re-attaches without re-running `onReady`; `refreshdataonattach="true"`
re-invokes `startUpdate` variables. `App.clearPageCache('Orders')` drops it.
