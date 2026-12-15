# Creating pages and partials without Studio

Validated end-to-end on Teller (page `AccountActivity` + partial `activitySummary`, security on) and BrightBank
(page `Feedback`, security off): compiled, rendered in Chrome, variables fired, events and navigation worked.
Finished files: `examples/page-creation/`.

## Fast path (scripts)

```bash
APP=.   # app root
node scripts/wm-scaffold.mjs --app $APP --page AccountActivity --title "Account Activity" --nav-action   # [--like <Page>] [--public|--secure]
node scripts/wm-scaffold.mjs --app $APP --partial activitySummary                                         # optional
# write Studio-style markup for the content → transpile → paste inside @if (compilePageContent) { … }
node scripts/wm-transpile.mjs --app $APP --in content.html --into src/app/pages/AccountActivity/AccountActivity.component.html
node scripts/wm-sync-imports.mjs --app $APP --component AccountActivity
# edit variables.ts / script.js / css (see below), add scripts-to-load if table/list/chart
node scripts/wm-expressions.mjs --app $APP --component AccountActivity --write
node scripts/wm-inspect.mjs --app $APP                   # expect 0 errors
npm run build -- --configuration=development             # then open #/AccountActivity
```

What `wm-scaffold.mjs --page` does (and what to do by hand if you can't run it):

| Step | File | Content |
|---|---|---|
| 1 | `src/app/pages/<Name>/<Name>.component.html` | shell copied from `--like` page (default: homePage) – keeps header/left nav/footer partial containers; content = one empty container inside `@if (compilePageContent) { … {{onPageContentReady()}}}` |
| 2 | `<Name>.component.ts` | generated-style standalone component (see page-structure.md); imports computed from the shell markup; static partials in `requiredPartialModules` |
| 3 | `<Name>.component.css` | `\n` |
| 4 | `<Name>.component.script.js` | `export const initScript = (Page, App, Utils) => { Page.onReady = function() {}; }` |
| 5 | `<Name>.component.variables.ts` | `export const variables = {}` + `getVariables` |
| 6 | `<Name>.component.expressions.ts` | `export const expressionData = {\n\n};` |
| 7 | `src/app/app.routes.ts` | route block before the `"**"` route; `canActivate: AuthGuard` when the app has security (unless `--public`) |
| 8 | `src/app/app.component.variables.ts` (`--nav-action`) | `"goToPage_<Name>"` NavigationAction (`operation: "gotoPage"`) |

`--partial` creates the six files with `<section wmPartial … @if (compileContent) { … }` and registers it in
`partialLazyModules` (required!).

## Decisions to make per page

- **Layout**: reuse an existing page's shell (`--like`) so header/nav/footer match the app.
- **Access**: secured (AuthGuard) vs public (login/landing pages). Role restriction → `RoleGuard` + `data.allowedRoles`.
- **Entry point**: add a nav item in the `leftnav`/`topnav` partial (BrightBank example: `<wm-nav-item><wm-anchor
  caption="Feedback" on-click="Actions.goToPage_Feedback.invoke()">` transpiled into `leftnav.component.html`), a button
  with `Actions.goToPage_<Name>.invoke({data:{…}})`, or a direct link `#/<Name>?param=…`.
- **Data**: page-level variables in `<Name>.component.variables.ts`; reuse servicedef operations that already exist.
- **Params**: read `Page.pageParams.x` / `pageParams.x` (strings).
- **Home page?** change `homePage` in both property files.

## Content example (Studio markup you feed to wm-transpile.mjs)

```html
<wm-layoutgrid name="activityGrid">
  <wm-gridrow name="activityRow1">
    <wm-gridcolumn name="activityCol1" columnwidth="8">
      <wm-label name="activityTitle" type="h3" class="h3" caption="bind:'Account activity for ' + (pageParams.accNumber || 'all accounts')"></wm-label>
      <wm-label name="countLabel" class="activity-count" caption="bind:Variables.stvActivity.dataSet.length + ' transactions'"></wm-label>
    </wm-gridcolumn>
    <wm-gridcolumn name="activityCol2" columnwidth="4" horizontalalign="right">
      <wm-button name="refreshBtn" caption="Refresh" class="btn-primary" iconclass="wi wi-refresh" on-click="refreshBtnClick($event, widget)"></wm-button>
      <wm-button name="backBtn" caption="Back to customers" class="btn-default" on-click="Actions.goToPage_CustomerSearch.invoke()"></wm-button>
    </wm-gridcolumn>
  </wm-gridrow>
  <wm-gridrow name="activityRow2">
    <wm-gridcolumn name="activityCol3" columnwidth="12">
      <wm-container name="summaryContainer" content="activitySummary">
        <wm-param name="accNumber" value="bind:pageParams.accNumber" type="string"></wm-param>
      </wm-container>
      <wm-table name="activityTable" dataset="bind:Variables.stvActivity.dataSet" navigation="Basic" pagesize="10"
                nodatamessage="No transactions found." on-rowselect="activityTableRowselect($event, widget, row)">
        <wm-table-column binding="accountNumber" caption="Account"></wm-table-column>
        <wm-table-column binding="amount" caption="Amount" type="number"></wm-table-column>
      </wm-table>
    </wm-gridcolumn>
  </wm-gridrow>
</wm-layoutgrid>
```
Studio markup conventions: every widget has a unique `name`; bound values `prop="bind:expr"`; events `on-<event>="..."`;
partial params `<wm-param>` inside the container; table columns `<wm-table-column binding=… caption=…>`;
form fields `<wm-form-field key=… displayname=… type=… widget=…>`; dialog footer `<wm-dialogactions>`.
Because the page contains a table, add to the root `wmPage`:
`scripts-to-load="node_modules-wavemaker-app-ng-runtime-scripts-datatable-datatable.js,node_modules-jquery-ui-ui-widgets-resizable.js"`.

## Creating a prefab (advanced)

Copy an existing prefab folder, rename every `<Old>` occurrence (folder, files, class `<Old>Component`, selector
`app-prefab-<Old>`, `prefabName`), register in `prefabLazyModules`, add `registerPrefabConfig('<New>', {...})` with its
properties/events/methods, and add `src/servicedefs/<New>-prefab-servicedefs.json` (`{"serviceDefs":{}}` if it calls
no services). Its backend services must already exist. Prefer a partial unless you need prefab encapsulation.
