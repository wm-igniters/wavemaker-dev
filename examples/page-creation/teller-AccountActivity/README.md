# Teller – new page `AccountActivity` + partial `activitySummary`

Commands that produced these files (app root = Teller copy):

```bash
node scripts/wm-scaffold.mjs --app . --page AccountActivity --title "Account Activity" --public --nav-action
node scripts/wm-scaffold.mjs --app . --partial activitySummary
node scripts/wm-transpile.mjs --app . --in content.studio-markup.html --into src/app/pages/AccountActivity/AccountActivity.component.html --json
#   → markup pasted inside @if (compilePageContent) { … }; scripts-to-load for the table added on the wmPage root
#   → variables.ts / script.js / css written by hand (see files)
node scripts/wm-sync-imports.mjs --app . --component AccountActivity
node scripts/wm-sync-imports.mjs --app . --component activitySummary
node scripts/wm-expressions.mjs --app . --component AccountActivity --write
node scripts/wm-expressions.mjs --app . --component activitySummary --write
node scripts/wm-inspect.mjs --app .            # 0 errors (2 pre-existing warnings)
npm run build -- --configuration=development   # exit 0
```

Verified at runtime (`#/AccountActivity?accNumber=1001`, stubbed backend):
- title binding with `pageParams` → "Account activity for 1001"
- partial receives `accNumber` through `wm-param` → "Showing account 1001"
- `svActivity` (CRUD list, `startUpdate`) fires on load; `onBeforeDatasetReady` upper-cases `transactionType`;
  `onSuccess` filters to the account → 2 rows; count label "2 transactions"
- Refresh button re-invokes the variable; row select raises an `appNotification` toast
- sparkline (plain Angular component) renders from `Page.sparkValues()` and its output calls `Page.onSparkPick`
- scoped CSS applied (`font-weight: 600` on `.activity-count`)

`--public` was used so the page could be opened without the backend's login; real secured pages omit it (AuthGuard added).
