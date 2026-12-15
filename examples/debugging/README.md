# Fault-injection cases run during validation (Teller copy)

| # | Injected fault | Build | Runtime symptom | Detected by | Fix |
|---|---|---|---|---|---|
| 1 | `<wm-textarea>` added, import not added | **passes** | textarea absent (empty element) | `wm-inspect.mjs`: `ERROR … not imported: TextareaComponent` | `wm-sync-imports.mjs --component AccountActivity` |
| 2 | Hand-typed `import { TextAreaComponent as WM_TextAreaComponent } …` | **fails**: `TS2724 … has no exported member named 'TextAreaComponent'. Did you mean 'TextareaComponent'?` + `NG1010` | — | compiler | remove the lines, run `wm-sync-imports.mjs` → build passes, textarea shows bound value `1001` |
| 3 | `activitySummary` removed from `partialLazyModules` | passes | partial missing; console `No lazy module found for activitySummary` | `wm-inspect.mjs`: `ERROR partials/activitySummary … not registered in partialLazyModules` | restore the registry entry |
| 4 | precompiled entry for the count label deleted from `*.expressions.ts` | passes | without CSP: "2 transactions"; with `script-src 'self'` (no `unsafe-eval`): label empty | `wm-inspect.mjs`: `INFO … 1 binding/event expression(s) not precompiled` | `wm-expressions.mjs --component AccountActivity --write` |
| 5 | unscoped `.app-button {…}` in page CSS | passes | style leaks to all pages | `wm-inspect.mjs` WARN | prefix `.wm-app app-page-accountactivity` |

Also observed (not injected):
- BrightBank form page before the import-sync fix: `NG0201: No provider found for FormComponent` (form tag with unquoted attribute was skipped).
- Security-enabled app without backend: `Error bootstrapping app` after 404 on `services/security/info`.
- CRUD list `onBeforeDatasetReady`: `data.map is not a function` when the stubbed response lacked `sort` (not a Spring Page) – handler made defensive.
