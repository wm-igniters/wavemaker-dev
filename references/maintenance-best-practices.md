# Maintenance rules and change checklist

## The 14 modification rules

1. **Inspect first.** `wm-inspect.mjs --app . [--component X]`, then read the six files of every component you touch and
   the variables/handlers they reference. Know the app's baseline warnings before you change anything.
2. **Map the relationships**: markup widget ↔ `Page.Widgets.name` ↔ script handlers ↔ variables (`bind:` inputs, `on*`
   events) ↔ servicedefs ↔ routes/registrations ↔ CSS scope.
3. **Reuse existing patterns**: copy the nearest existing widget/variable/handler of the same kind in the same app.
4. **Smallest possible change**: one prop, one binding, one handler, one variable.
5. **Preserve behaviour**: keep names, `startUpdate`/`autoUpdate` flags, event chains, guards.
6. **No unrequested refactoring** (no RxJS/services conversion, no reformatting of generated files, no import clean-ups).
7. **Never rename/remove without a reference search** across `src/app/**` (`Widgets.<n>`, `Variables.<n>`, `Actions.<n>`,
   `bind:…<n>`, `content="<n>"`, `.content = '<n>'`, `goToPage_<n>`, `pageName`).
8. **Generated framework files**: only add entries (routes, lazy registrations, imports, prefab configs). Never edit
   `node_modules`, `build-scripts/*`, `framework/services/*` logic, `main.ts`, `app.config.ts` providers (exception:
   adding a provider for a new library, if asked).
9. **No new dependencies** unless required; never bump WaveMaker/Angular as a side effect.
10. **Keep WaveMaker APIs** (variables, actions, `Page.Widgets`, `App.getDependency`) instead of re-implementing in Angular.
11. **Backward compatibility**: keep existing page names/URLs/params (bookmarks, deep links, navigation actions elsewhere).
12. **Explain every modified file** and why.
13. **Validate** (below) – including pages you didn't touch that share app variables/partials/CSS.
14. **Say what you could not verify** (backend calls, roles, mobile layouts) and how the user can check.

## Change checklist (copy into the answer for non-trivial changes)

```text
[ ] wm-inspect.mjs baseline captured (errors/warnings before the change)
[ ] markup via wm-transpile.mjs (+ --into for existing templates); widget names unique
[ ] wm-sync-imports.mjs for each touched component
[ ] scripts-to-load added for table/list/chart
[ ] handlers defined on Page/Partial/Prefab/App with the documented signatures
[ ] variables copied from a same-kind template; operationId exists in servicedefs
[ ] wm-expressions.mjs --component X --write
[ ] CSS scoped (.wm-app app-<kind>-<lowercase name>)
[ ] registrations: route / partialLazyModules / prefabLazyModules / prefab-config / nav action
[ ] wm-inspect.mjs: no NEW errors or warnings
[ ] npm run build -- --configuration=development passes (only baseline warnings)
[ ] runtime check: page renders, console clean (besides known noise), network calls as expected
```

## Version control hygiene

- Commit lock-file fixes separately from feature changes.
- Keep `dist/`, `node_modules/`, `.angular/` out of git.
- Keep `resources/<Prefab>/` (Studio copies) unchanged unless intentionally syncing prefab resources.
- Use small commits per feature (page + its registrations + nav entry together).

## Content-Security-Policy readiness

The runtime evaluates every binding/event through precompiled functions in `*.expressions.ts`; without an entry it
compiles at runtime with `new Function`, which a CSP without `'unsafe-eval'` blocks (validated: the label silently stays
empty). Always run `wm-expressions.mjs --write` after markup/variable edits. Pre-existing gaps from Studio can be filled
with `wm-expressions.mjs --app . --all --write`.

## When to stop and ask

- The change needs backend work (new DB entity/query, Java service, server-side REST proxy, security roles).
- The requested change conflicts with Studio-only metadata (themes LESS, prefab publishing).
- An upgrade of Angular/WaveMaker runtime is implied.
- A rename would break deep links or other apps.
