# Teller – button + caption change on the existing `CustomerSearch` page

1. Caption change: `caption="Customers"` → `caption="Customers &amp; Accounts"` (static prop, no expression needed).
2. Button: `<wm-button name="activityBtn" caption="View activity" class="btn-default" iconclass="wi wi-history" on-click="activityBtnClick($event, widget)">`
   transpiled with `--into CustomerSearch.component.html` (no reference collisions), pasted after the heading label.
3. Handler in the script navigates with a page param:
   `Page.Actions.goToPage_AccountActivity.invoke({ data: { accNumber: selected ? selected.accountNumber : '' } })`.
4. `wm-sync-imports.mjs` → nothing to add (ButtonComponent already imported); `wm-expressions.mjs --write` → 1 event added.
Runtime: heading shows "Customers & Accounts", clicking "View activity" routes to `#/AccountActivity`, Back returns.
